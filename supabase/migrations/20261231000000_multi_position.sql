-- =====================================================================
-- Satu karyawan bisa memegang lebih dari satu jabatan.
-- Jalankan setelah 20261228000000_init.sql. Aman untuk database yang sudah berisi data:
-- jabatan, target, dan riwayat lama tetap tersimpan.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1. profiles.position menjadi profiles.positions (daftar jabatan)
-- ---------------------------------------------------------------------

drop trigger profiles_sync_target_position on public.profiles;
drop trigger kpi_targets_set_position on public.kpi_targets;
drop function private.sync_target_position();
drop function private.set_target_position();
drop function public.kpi_monthly(integer, integer);

alter table public.profiles add column positions text[] not null default '{}';
update public.profiles set positions = array[position] where position is not null;
alter table public.profiles drop constraint profiles_position_matches_role;
alter table public.profiles drop column position;

alter table public.profiles
  add constraint profiles_positions_valid check (
    positions <@ array['designer', 'social_media_admin']
    and cardinality(positions) <= 2
    and (cardinality(positions) < 2 or positions[1] <> positions[2])
  ),
  add constraint profiles_positions_match_role check (
    (role = 'employee' and cardinality(positions) >= 1) or
    (role = 'director' and cardinality(positions) = 0)
  );

grant update (positions) on public.profiles to authenticated;

create or replace function private.has_position(p_position text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'employee' and is_active and p_position = any (positions)
  );
$$;

-- ---------------------------------------------------------------------
-- 2. Target per karyawan, per jabatan, per bulan
-- ---------------------------------------------------------------------

alter table public.kpi_targets drop constraint kpi_targets_one_per_month;
alter table public.kpi_targets
  add constraint kpi_targets_one_per_position unique (employee_id, target_year, target_month, position);

grant insert (position), update (position) on public.kpi_targets to authenticated;

create function private.check_target_position() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_positions text[];
begin
  select p.positions into v_positions
  from public.profiles p where p.id = new.employee_id and p.role = 'employee';
  if v_positions is null then
    raise exception 'Target KPI hanya untuk karyawan.' using errcode = '23514';
  end if;
  -- Bulan lama boleh diperbaiki walaupun jabatannya sudah dilepas.
  if not (new.position = any (v_positions))
     and make_date(new.target_year, new.target_month, 1) >= date_trunc('month', private.today())::date then
    raise exception 'Karyawan ini tidak memegang jabatan tersebut.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger kpi_targets_check_position before insert or update on public.kpi_targets
  for each row execute function private.check_target_position();

-- Jabatan dilepas: target bulan depan dan seterusnya dihapus. Target bulan berjalan
-- hanya dihapus kalau belum ada pekerjaan. Bulan lama tidak disentuh.
create function private.drop_unused_targets() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_month date := date_trunc('month', private.today())::date;
begin
  delete from public.kpi_targets t
  where t.employee_id = new.id
    and not (t.position = any (new.positions))
    and (
      make_date(t.target_year, t.target_month, 1) > v_month
      or (
        make_date(t.target_year, t.target_month, 1) = v_month
        and not exists (select 1 from public.design_entries d
                        where t.position = 'designer' and d.employee_id = new.id and d.completion_date >= v_month)
        and not exists (select 1 from public.social_media_entries s
                        where t.position = 'social_media_admin' and s.employee_id = new.id and s.posting_date >= v_month)
      )
    );
  return new;
end;
$$;

create trigger profiles_drop_unused_targets after update of positions on public.profiles
  for each row when (new.positions is distinct from old.positions)
  execute function private.drop_unused_targets();

revoke all on function private.check_target_position(), private.drop_unused_targets() from public;

-- ---------------------------------------------------------------------
-- 3. Perhitungan KPI: satu baris per karyawan, per jabatan, per bulan
--    security invoker: RLS tetap berlaku. p_month null = 12 bulan.
-- ---------------------------------------------------------------------

create function public.kpi_monthly(p_year integer, p_month integer default null)
returns table (
  employee_id   uuid,
  full_name     text,
  "position"    text,
  is_active     boolean,
  month         integer,
  target        integer,
  total         integer,
  breakdown     jsonb
)
language sql stable security invoker set search_path = '' as $$
  with base as (
    select
      p.id, p.full_name, k.pos, p.is_active, m.month, t.target_value, c.total, c.breakdown,
      (t.id is not null or c.total > 0) as has_data,
      (k.pos = any (p.positions) and p.is_active
        and (p.created_at at time zone 'Asia/Jakarta')::date < r.d_to) as is_held,
      r.d_to > private.today() as not_past
    from public.profiles p
    cross join generate_series(1, 12) as m(month)
    cross join (values ('designer'), ('social_media_admin')) as k(pos)
    cross join lateral (
      select make_date(p_year, m.month, 1) as d_from,
             (make_date(p_year, m.month, 1) + interval '1 month')::date as d_to
    ) r
    left join public.kpi_targets t
      on t.employee_id = p.id and t.target_year = p_year and t.target_month = m.month and t.position = k.pos
    cross join lateral (
      select coalesce(sum(g.n), 0)::int as total,
             coalesce(jsonb_object_agg(g.content_type, g.n), '{}'::jsonb) as breakdown
      from (
        select d.content_type, count(*)::int as n
        from public.design_entries d
        where k.pos = 'designer' and d.employee_id = p.id
          and d.completion_date >= r.d_from and d.completion_date < r.d_to
        group by d.content_type
        union all
        select s.content_type, count(*)::int
        from public.social_media_entries s
        where k.pos = 'social_media_admin' and s.employee_id = p.id
          and s.posting_date >= r.d_from and s.posting_date < r.d_to
        group by s.content_type
      ) g
    ) c
    where p.role = 'employee' and (p_month is null or m.month = p_month)
  ),
  marked as (
    select b.*, bool_or(b.has_data) over (partition by b.id, b.month) as any_data from base b
  )
  select x.id, x.full_name, x.pos, x.is_active, x.month, x.target_value, x.total, x.breakdown
  from marked x
  -- Jabatan yang baru ditambahkan tidak muncul di bulan lama yang sudah punya data jabatan lain.
  where x.has_data or (x.is_held and (x.not_past or not x.any_data))
  order by x.full_name, x.id, x.month, x.pos;
$$;

revoke all on function public.kpi_monthly(integer, integer) from public, anon;
grant execute on function public.kpi_monthly(integer, integer) to authenticated, service_role;

commit;
