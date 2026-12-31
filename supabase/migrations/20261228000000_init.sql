-- =====================================================================
-- KPI Monitoring: skema, constraint, index, trigger, RLS, fungsi KPI
-- Jalankan sekali di Supabase > SQL Editor, atau lewat `supabase db push`.
-- =====================================================================

-- Schema private tidak diekspos oleh Data API Supabase.
create schema if not exists private;

-- ---------------------------------------------------------------------
-- 1. TABEL
-- ---------------------------------------------------------------------

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (char_length(btrim(full_name)) between 2 and 100),
  email       text not null check (email = lower(email) and char_length(email) <= 254),
  role        text not null default 'employee' check (role in ('director', 'employee')),
  position    text check (position in ('designer', 'social_media_admin')),
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  constraint profiles_email_key unique (email),
  -- Role dan jabatan adalah dua hal berbeda: karyawan wajib punya jabatan, direktur tidak.
  constraint profiles_position_matches_role check (
    (role = 'employee' and position is not null) or
    (role = 'director' and position is null)
  )
);

create table public.kpi_targets (
  id            uuid primary key default gen_random_uuid(),
  employee_id   uuid not null references public.profiles (id) on delete cascade,
  target_month  smallint not null check (target_month between 1 and 12),
  target_year   smallint not null check (target_year between 2020 and 2100),
  target_value  integer not null check (target_value between 1 and 10000),
  -- Jabatan yang berlaku untuk bulan ini. Diisi otomatis oleh trigger, supaya KPI
  -- bulan lama tidak berubah ketika karyawan pindah jabatan.
  position      text not null check (position in ('designer', 'social_media_admin')),
  created_at    timestamptz not null default now(),
  constraint kpi_targets_one_per_month unique (employee_id, target_year, target_month)
);

-- on delete restrict: akun yang sudah punya riwayat kerja tidak bisa dihapus,
-- hanya dinonaktifkan. Data bulan sebelumnya selalu tersimpan.
create table public.design_entries (
  id               uuid primary key default gen_random_uuid(),
  employee_id      uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  content_title    text not null check (char_length(btrim(content_title)) between 1 and 200),
  content_type     text not null check (content_type in ('design', 'video')),
  completion_date  date not null check (completion_date >= date '2020-01-01'),
  description      text check (char_length(description) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.social_media_entries (
  id               uuid primary key default gen_random_uuid(),
  employee_id      uuid not null default auth.uid() references public.profiles (id) on delete restrict,
  posting_date     date not null check (posting_date >= date '2020-01-01'),
  content_title    text not null check (char_length(btrim(content_title)) between 1 and 200),
  content_type     text not null check (content_type in ('feed', 'carousel', 'reels', 'story', 'video', 'other')),
  description      text check (char_length(description) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index design_entries_employee_date_idx on public.design_entries (employee_id, completion_date);
create index design_entries_date_idx          on public.design_entries (completion_date);
create index social_entries_employee_date_idx on public.social_media_entries (employee_id, posting_date);
create index social_entries_date_idx          on public.social_media_entries (posting_date);
create index kpi_targets_period_idx           on public.kpi_targets (target_year, target_month);

-- ---------------------------------------------------------------------
-- 2. FUNGSI PEMBANTU HAK AKSES
--    security definer supaya policy profiles tidak memanggil dirinya sendiri.
-- ---------------------------------------------------------------------

create function private.is_director() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'director' and is_active
  );
$$;

create function private.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_active);
$$;

create function private.has_position(p_position text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'employee' and is_active and position = p_position
  );
$$;

-- Seluruh perhitungan "hari ini" memakai waktu Jakarta (WIB).
create function private.today() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'Asia/Jakarta')::date;
$$;

-- ---------------------------------------------------------------------
-- 3. TRIGGER
-- ---------------------------------------------------------------------

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger design_entries_touch before update on public.design_entries
  for each row execute function private.touch_updated_at();
create trigger social_entries_touch before update on public.social_media_entries
  for each row execute function private.touch_updated_at();

-- Pekerjaan yang belum terjadi tidak boleh dihitung.
create function private.reject_future_date() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_date date := (to_jsonb(new) ->> tg_argv[0])::date;
begin
  if v_date > private.today() then
    raise exception 'Tanggal tidak boleh melebihi hari ini.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger design_entries_no_future before insert or update on public.design_entries
  for each row execute function private.reject_future_date('completion_date');
create trigger social_entries_no_future before insert or update on public.social_media_entries
  for each row execute function private.reject_future_date('posting_date');

-- Direktur tidak bisa mengunci dirinya sendiri.
create function private.guard_profile_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.id = auth.uid() and old.is_active and not new.is_active then
    raise exception 'Anda tidak dapat menonaktifkan akun sendiri.' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger profiles_guard before update on public.profiles
  for each row execute function private.guard_profile_update();

-- Jabatan pada target: kalau bulan itu hanya berisi pekerjaan jabatan lain
-- (karyawan pernah pindah), ikuti pekerjaannya. Selain itu ikuti jabatan sekarang.
create function private.set_target_position() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_role text;
  v_position text;
  v_from date := make_date(new.target_year, new.target_month, 1);
  v_to date := (v_from + interval '1 month')::date;
  v_design boolean;
  v_social boolean;
begin
  select p.role, p.position into v_role, v_position
  from public.profiles p where p.id = new.employee_id;

  if v_role is distinct from 'employee' then
    raise exception 'Target KPI hanya untuk karyawan.' using errcode = '23514';
  end if;

  select exists (select 1 from public.design_entries d
                 where d.employee_id = new.employee_id and d.completion_date >= v_from and d.completion_date < v_to),
         exists (select 1 from public.social_media_entries s
                 where s.employee_id = new.employee_id and s.posting_date >= v_from and s.posting_date < v_to)
  into v_design, v_social;

  if v_from < date_trunc('month', private.today())::date then
    if v_design and not v_social then v_position := 'designer'; end if;
    if v_social and not v_design then v_position := 'social_media_admin'; end if;
  end if;

  new.position := v_position;
  return new;
end;
$$;

create trigger kpi_targets_set_position before insert on public.kpi_targets
  for each row execute function private.set_target_position();

-- Pindah jabatan berlaku mulai bulan berjalan. Bulan lama tidak disentuh.
create function private.sync_target_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.kpi_targets t
  set position = new.position
  where t.employee_id = new.id
    and make_date(t.target_year, t.target_month, 1) >= date_trunc('month', private.today())::date;
  return new;
end;
$$;

create trigger profiles_sync_target_position after update of position on public.profiles
  for each row when (new.position is not null and new.position is distinct from old.position)
  execute function private.sync_target_position();

-- ---------------------------------------------------------------------
-- 4. PERHITUNGAN KPI
--    security invoker: RLS tetap berlaku, jadi karyawan hanya mendapat
--    barisnya sendiri dan direktur mendapat semua.
--    p_month null = 12 bulan sekaligus (untuk grafik).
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
  other_total   integer,
  breakdown     jsonb
)
language sql stable security invoker set search_path = '' as $$
  select
    p.id,
    p.full_name,
    e.pos,
    p.is_active,
    m.month,
    t.target_value,
    case e.pos when 'designer' then d.total else s.total end,
    case e.pos when 'designer' then s.total else d.total end,
    case e.pos
      when 'designer' then jsonb_build_object('design', d.design, 'video', d.video)
      else jsonb_build_object('feed', s.feed, 'carousel', s.carousel, 'reels', s.reels,
                              'story', s.story, 'video', s.video, 'other', s.other)
    end
  from public.profiles p
  cross join generate_series(1, 12) as m(month)
  cross join lateral (
    select make_date(p_year, m.month, 1) as d_from,
           (make_date(p_year, m.month, 1) + interval '1 month')::date as d_to
  ) r
  left join public.kpi_targets t
    on t.employee_id = p.id and t.target_year = p_year and t.target_month = m.month
  cross join lateral (
    select count(*)::int as total,
           (count(*) filter (where x.content_type = 'design'))::int as design,
           (count(*) filter (where x.content_type = 'video'))::int as video
    from public.design_entries x
    where x.employee_id = p.id and x.completion_date >= r.d_from and x.completion_date < r.d_to
  ) d
  cross join lateral (
    select count(*)::int as total,
           (count(*) filter (where x.content_type = 'feed'))::int as feed,
           (count(*) filter (where x.content_type = 'carousel'))::int as carousel,
           (count(*) filter (where x.content_type = 'reels'))::int as reels,
           (count(*) filter (where x.content_type = 'story'))::int as story,
           (count(*) filter (where x.content_type = 'video'))::int as video,
           (count(*) filter (where x.content_type = 'other'))::int as other
    from public.social_media_entries x
    where x.employee_id = p.id and x.posting_date >= r.d_from and x.posting_date < r.d_to
  ) s
  cross join lateral (
    select coalesce(
      t.position,
      case
        when p.position = 'designer' and d.total = 0 and s.total > 0 then 'social_media_admin'
        when p.position = 'social_media_admin' and s.total = 0 and d.total > 0 then 'designer'
        else p.position
      end
    ) as pos
  ) e
  where p.role = 'employee'
    and (p_month is null or m.month = p_month)
    -- Sembunyikan akun nonaktif / belum bergabung, kecuali ada data di bulan itu.
    and (
      (p.is_active and (p.created_at at time zone 'Asia/Jakarta')::date < r.d_to)
      or t.id is not null or d.total > 0 or s.total > 0
    )
  order by p.full_name, p.id, m.month;
$$;

-- ---------------------------------------------------------------------
-- 5. HAK AKSES TABEL (GRANT)
--    Kolom employee_id pada pekerjaan sengaja tidak diberikan ke pengguna:
--    nilainya selalu diisi database dari sesi login, jadi tidak bisa dimanipulasi.
-- ---------------------------------------------------------------------

revoke all on public.profiles, public.kpi_targets, public.design_entries, public.social_media_entries
  from public, anon, authenticated;

grant select on public.profiles, public.kpi_targets, public.design_entries, public.social_media_entries
  to authenticated;

grant update (full_name, position, is_active) on public.profiles to authenticated;

grant insert (employee_id, target_month, target_year, target_value),
      update (employee_id, target_month, target_year, target_value),
      delete on public.kpi_targets to authenticated;

grant insert (content_title, content_type, completion_date, description),
      update (content_title, content_type, completion_date, description),
      delete on public.design_entries to authenticated;

grant insert (content_title, content_type, posting_date, description),
      update (content_title, content_type, posting_date, description),
      delete on public.social_media_entries to authenticated;

-- Dipakai hanya oleh Edge Function manage-employee di server.
grant all on public.profiles, public.kpi_targets, public.design_entries, public.social_media_entries
  to service_role;

revoke all on function public.kpi_monthly(integer, integer) from public, anon;
grant execute on function public.kpi_monthly(integer, integer) to authenticated, service_role;

revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;
revoke all on all functions in schema private from public, anon;
grant execute on function private.is_director(), private.is_active_user(),
  private.has_position(text), private.today() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY
-- ---------------------------------------------------------------------

alter table public.profiles             enable row level security;
alter table public.kpi_targets          enable row level security;
alter table public.design_entries       enable row level security;
alter table public.social_media_entries enable row level security;

-- profiles: pengguna melihat profilnya sendiri, direktur melihat semua.
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_director()));
create policy profiles_update_director on public.profiles for update to authenticated
  using ((select private.is_director()))
  with check ((select private.is_director()));

-- kpi_targets: karyawan hanya membaca targetnya, direktur mengelola.
create policy kpi_targets_select on public.kpi_targets for select to authenticated
  using ((employee_id = (select auth.uid()) and (select private.is_active_user()))
         or (select private.is_director()));
create policy kpi_targets_insert_director on public.kpi_targets for insert to authenticated
  with check ((select private.is_director()));
create policy kpi_targets_update_director on public.kpi_targets for update to authenticated
  using ((select private.is_director()))
  with check ((select private.is_director()));
create policy kpi_targets_delete_director on public.kpi_targets for delete to authenticated
  using ((select private.is_director()));

-- design_entries: direktur hanya membaca, karyawan mengelola miliknya.
create policy design_entries_select on public.design_entries for select to authenticated
  using ((employee_id = (select auth.uid()) and (select private.is_active_user()))
         or (select private.is_director()));
create policy design_entries_insert_own on public.design_entries for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select private.has_position('designer')));
create policy design_entries_update_own on public.design_entries for update to authenticated
  using (employee_id = (select auth.uid()) and (select private.is_active_user()))
  with check (employee_id = (select auth.uid()) and (select private.is_active_user()));
create policy design_entries_delete_own on public.design_entries for delete to authenticated
  using (employee_id = (select auth.uid()) and (select private.is_active_user()));

-- social_media_entries: aturan yang sama, untuk Admin Media Sosial.
create policy social_entries_select on public.social_media_entries for select to authenticated
  using ((employee_id = (select auth.uid()) and (select private.is_active_user()))
         or (select private.is_director()));
create policy social_entries_insert_own on public.social_media_entries for insert to authenticated
  with check (employee_id = (select auth.uid()) and (select private.has_position('social_media_admin')));
create policy social_entries_update_own on public.social_media_entries for update to authenticated
  using (employee_id = (select auth.uid()) and (select private.is_active_user()))
  with check (employee_id = (select auth.uid()) and (select private.is_active_user()));
create policy social_entries_delete_own on public.social_media_entries for delete to authenticated
  using (employee_id = (select auth.uid()) and (select private.is_active_user()));
