-- Uji hak akses dan perhitungan KPI langsung di database.
-- Aman dijalankan di project production: semua data uji dibatalkan (rollback).
-- Tempel seluruh isi file ke SQL Editor lalu Run. Tidak ada error = semua lulus.

begin;

do $$
declare
  dir uuid := gen_random_uuid();
  herni uuid := gen_random_uuid();
  andi uuid := gen_random_uuid();
  budi uuid := gen_random_uuid();
  asing uuid := gen_random_uuid();
  t date := private.today();
  y int := extract(year from private.today());
  m int := extract(month from private.today());
  lalu date := (date_trunc('month', private.today()) - interval '1 day')::date;
  n int;
  r record;
  v_id uuid;
begin
  insert into auth.users (id, email) values
    (dir, 'uji-dir@contoh.test'), (herni, 'uji-herni@contoh.test'), (andi, 'uji-andi@contoh.test'),
    (budi, 'uji-budi@contoh.test'), (asing, 'uji-asing@contoh.test');
  insert into public.profiles (id, full_name, email, role, positions) values
    (dir, 'Uji Direktur', 'uji-dir@contoh.test', 'director', '{}'),
    (herni, 'Uji Herni', 'uji-herni@contoh.test', 'employee', '{designer,social_media_admin}'),
    (andi, 'Uji Andi', 'uji-andi@contoh.test', 'employee', '{designer}'),
    (budi, 'Uji Budi', 'uji-budi@contoh.test', 'employee', '{social_media_admin}');

  ----------------------------------------------------------------- direktur
  perform set_config('request.jwt.claims', json_build_object('sub', dir, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.kpi_targets (employee_id, target_month, target_year, position, target_value)
    values (herni, m, y, 'designer', 12), (herni, m, y, 'social_media_admin', 20), (budi, m, y, 'social_media_admin', 20);
  select count(*) into n from public.profiles where id in (dir, herni, andi, budi);
  assert n = 4, 'direktur harus melihat semua profil';

  begin
    insert into public.design_entries (content_title, content_type, completion_date) values ('x', 'design', t);
    assert false, 'direktur tidak boleh mengisi pekerjaan';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set is_active = false where id = dir;
    assert false, 'direktur tidak boleh menonaktifkan diri sendiri';
  exception when check_violation then null; end;
  begin
    update public.profiles set role = 'director', positions = '{}' where id = herni;
    assert false, 'role tidak boleh diubah dari browser';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.kpi_targets (employee_id, target_month, target_year, position, target_value) values (andi, m, y, 'designer', 0);
    assert false, 'target 0 harus ditolak';
  exception when check_violation then null; end;
  begin
    insert into public.kpi_targets (employee_id, target_month, target_year, position, target_value) values (andi, m, y, 'social_media_admin', 5);
    assert false, 'target untuk jabatan yang tidak dipegang harus ditolak';
  exception when check_violation then null; end;
  begin
    update public.profiles set positions = '{}' where id = andi;
    assert false, 'karyawan harus punya jabatan';
  exception when check_violation then null; end;
  begin
    update public.profiles set positions = '{designer,designer}' where id = andi;
    assert false, 'jabatan ganda yang sama harus ditolak';
  exception when check_violation then null; end;

  ----------------------------------------------------------------- karyawan dengan dua jabatan
  perform set_config('request.jwt.claims', json_build_object('sub', herni, 'role', 'authenticated')::text, true);
  insert into public.design_entries (content_title, content_type, completion_date)
    values ('A', 'design', t), ('B', 'design', t), ('C', 'design', t), ('D', 'video', t), ('Lama', 'design', lalu);
  insert into public.social_media_entries (content_title, content_type, posting_date)
    values ('P1', 'feed', t), ('P2', 'reels', t);
  select * into r from public.kpi_monthly(y, m) k where k.position = 'social_media_admin';
  assert r.target = 20 and r.total = 2 and (r.breakdown ->> 'reels')::int = 1, 'KPI posting dihitung terpisah: 2 dari 20';
  select * into r from public.kpi_monthly(y, m) k where k.position = 'designer';
  assert r.employee_id = herni and r.target = 12 and r.total = 4, 'KPI designer harus 4 dari 12';
  assert (r.breakdown ->> 'design')::int = 3 and (r.breakdown ->> 'video')::int = 1, 'rincian design/video salah';
  select count(*) into n from public.kpi_monthly(y, m);
  assert n = 2, 'karyawan hanya boleh melihat KPI sendiri, satu baris per jabatan';
  select count(*) * 10 + max(total) into n from public.kpi_monthly(extract(year from lalu)::int, extract(month from lalu)::int);
  assert n = 11, 'pekerjaan bulan lalu harus masuk bulan lalu, tanpa baris jabatan lain yang kosong';
  select count(*) into n from public.profiles;
  assert n = 1, 'karyawan hanya boleh melihat profil sendiri';
  select count(*) into n from public.kpi_targets;
  assert n = 2, 'karyawan hanya boleh melihat target sendiri';

  begin
    insert into public.design_entries (employee_id, content_title, content_type, completion_date) values (andi, 'x', 'design', t);
    assert false, 'employee_id tidak boleh dikirim';
  exception when insufficient_privilege then null; end;
  begin
    update public.design_entries set employee_id = andi;
    assert false, 'employee_id tidak boleh diubah';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.design_entries (content_title, content_type, completion_date) values ('x', 'design', t + 1);
    assert false, 'tanggal masa depan harus ditolak';
  exception when check_violation then null; end;
  begin
    insert into public.design_entries (content_title, content_type, completion_date) values ('   ', 'design', t);
    assert false, 'judul kosong harus ditolak';
  exception when check_violation then null; end;
  begin
    insert into public.kpi_targets (employee_id, target_month, target_year, position, target_value) values (herni, m, y + 1, 'designer', 1);
    assert false, 'karyawan tidak boleh membuat target';
  exception when insufficient_privilege then null; end;
  update public.kpi_targets set target_value = 1;
  get diagnostics n = row_count;
  assert n = 0, 'karyawan tidak boleh mengubah target';
  update public.profiles set full_name = 'Diretas';
  get diagnostics n = row_count;
  assert n = 0, 'karyawan tidak boleh mengubah profil';

  ------------------------------------------------------- karyawan lain
  perform set_config('request.jwt.claims', json_build_object('sub', andi, 'role', 'authenticated')::text, true);
  begin
    insert into public.social_media_entries (content_title, content_type, posting_date) values ('x', 'feed', t);
    assert false, 'designer saja tidak boleh mengisi posting';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set positions = '{designer,social_media_admin}';
    get diagnostics n = row_count;
    assert n = 0, 'karyawan tidak boleh menambah jabatannya sendiri';
  end;
  select (select count(*) from public.design_entries) + (select count(*) from public.social_media_entries) into n;
  assert n = 0, 'karyawan tidak boleh melihat pekerjaan orang lain';
  update public.design_entries set content_title = 'Diretas';
  get diagnostics n = row_count;
  assert n = 0, 'karyawan tidak boleh mengubah pekerjaan orang lain';
  delete from public.design_entries;
  get diagnostics n = row_count;
  assert n = 0, 'karyawan tidak boleh menghapus pekerjaan orang lain';
  select * into r from public.kpi_monthly(y, m);
  assert r.target is null and r.total = 0, 'target yang belum diatur harus null';

  ------------------------------------------------------- admin media sosial
  perform set_config('request.jwt.claims', json_build_object('sub', budi, 'role', 'authenticated')::text, true);
  insert into public.social_media_entries (content_title, content_type, posting_date)
    values ('A', 'feed', t), ('A', 'story', t), ('B', 'reels', t), ('C', 'carousel', t);
  select * into r from public.kpi_monthly(y, m);
  assert r.total = 4 and r.target = 20 and (r.breakdown ->> 'story')::int = 1, 'KPI posting harus 4 dari 20';

  ------------------------------------------------------- akun tanpa profil dan anon
  perform set_config('request.jwt.claims', json_build_object('sub', asing, 'role', 'authenticated')::text, true);
  select (select count(*) from public.profiles) + (select count(*) from public.design_entries)
       + (select count(*) from public.kpi_monthly(y, m)) into n;
  assert n = 0, 'akun tanpa profil tidak boleh melihat apa pun';
  reset role;
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin
    select count(*) into n from public.profiles;
    assert false, 'anon tidak boleh membaca';
  exception when insufficient_privilege then null; end;
  reset role;

  ------------------------------------------------------- melepas jabatan dan nonaktif
  perform set_config('request.jwt.claims', json_build_object('sub', dir, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.kpi_targets (employee_id, target_month, target_year, position, target_value)
    values (herni, m, y + 1, 'designer', 12), (andi, m, y, 'designer', 9);
  update public.profiles set positions = '{social_media_admin}' where id in (herni, andi);
  select count(*) into n from public.kpi_targets where employee_id = herni and position = 'designer';
  assert n = 1, 'target mendatang untuk jabatan yang dilepas harus terhapus, bulan ini tetap karena sudah ada pekerjaan';
  select count(*) into n from public.kpi_targets where employee_id = andi;
  assert n = 0, 'target bulan ini tanpa pekerjaan harus terhapus';
  select total into n from public.kpi_monthly(y, m) k where k.employee_id = herni and k.position = 'designer';
  assert n = 4, 'pekerjaan jabatan lama tetap tercatat';

  update public.profiles set is_active = false where id = budi;
  perform set_config('request.jwt.claims', json_build_object('sub', budi, 'role', 'authenticated')::text, true);
  select count(*) into n from public.social_media_entries;
  assert n = 0, 'akun nonaktif tidak boleh membaca data';
  begin
    insert into public.social_media_entries (content_title, content_type, posting_date) values ('x', 'feed', t);
    assert false, 'akun nonaktif tidak boleh mengisi';
  exception when insufficient_privilege then null; end;
  reset role;

  ------------------------------------------------------- riwayat tidak bisa hilang
  begin
    delete from auth.users where id = budi;
    assert false, 'akun dengan riwayat tidak boleh terhapus';
  exception when foreign_key_violation or restrict_violation then null; end;

  raise notice 'SEMUA UJI LULUS';
end;
$$;

rollback;
