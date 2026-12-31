-- Membuat akun direktur pertama.
--
-- 1. Supabase > Authentication > Users > Add user > Create new user.
--    Isi email dan password direktur, centang "Auto Confirm User".
-- 2. Ganti dua nilai di bawah, lalu jalankan skrip ini di SQL Editor.
--
-- Skrip ini juga dipakai kalau suatu saat perlu direktur tambahan.

do $$
declare
  v_email text := 'direktur@perusahaan.com';  -- GANTI: email yang dibuat pada langkah 1
  v_name  text := 'Nama Direktur';            -- GANTI: nama lengkap
  v_id    uuid;
begin
  select id into v_id from auth.users where email = lower(v_email);
  if v_id is null then
    raise exception 'Email % belum ada di Authentication > Users. Buat dulu di sana.', v_email;
  end if;

  insert into public.profiles (id, full_name, email, role)
  values (v_id, v_name, lower(v_email), 'director');
end;
$$;
