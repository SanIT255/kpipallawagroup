# Monitor KPI

Aplikasi web untuk mencatat pekerjaan Designer dan Admin Media Sosial, menghitung KPI bulanan, dan melaporkannya ke direktur.

React, Vite, TypeScript, Tailwind CSS, dan Recharts di frontend (GitHub Pages). Supabase untuk database PostgreSQL, login, dan pengelolaan akun.

## Memasang aplikasi

Ikuti urut dari 1 sampai 5.

### 1. Buat project Supabase

1. Daftar di [supabase.com](https://supabase.com), lalu buat project baru. Pilih region Singapore supaya cepat dari Indonesia.
2. Buka **SQL Editor**, tempel seluruh isi `supabase/migrations/20261228000000_init.sql`, lalu **Run**. Setelah itu lakukan hal yang sama dengan `20261231000000_multi_position.sql`. Kalau file pertama sudah pernah dijalankan, cukup jalankan file kedua, lalu pasang ulang Edge Function (langkah 3).
3. Buka pengaturan **Authentication**, cari opsi pendaftaran pengguna baru (**Allow new users to sign up**), lalu **matikan**. Akun hanya dibuat oleh direktur.

### 2. Buat akun direktur

1. **Authentication > Users > Add user > Create new user**. Isi email dan password, centang **Auto Confirm User**.
2. Buka `supabase/setup_director.sql`, ganti email dan nama, lalu jalankan di SQL Editor.

### 3. Pasang Edge Function

Fungsi `manage-employee` membuat akun, mengganti email, dan mereset password. Tanpa fungsi ini, menu Karyawan tidak bisa menambah akun.

Butuh Node.js 22 atau lebih baru. Jalankan dari folder project:

```bash
npx supabase login
npx supabase functions deploy manage-employee --project-ref KODE_PROJECT --use-api
```

`KODE_PROJECT` adalah bagian depan URL project: `https://KODE_PROJECT.supabase.co`.

Tidak perlu memasukkan secret key. Supabase menyediakannya untuk fungsi secara otomatis.

Setelah alamat website diketahui, sebaiknya batasi siapa yang boleh memanggil fungsi ini (hanya domain, tanpa nama repository dan tanpa garis miring di akhir):

```bash
npx supabase secrets set ALLOWED_ORIGIN=https://USERNAME.github.io --project-ref KODE_PROJECT
```

### 4. Upload ke GitHub

1. Buat repository kosong di GitHub, lalu dari folder project:

   ```bash
   git init -b main
   git add .
   git commit -m "Monitor KPI"
   git remote add origin https://github.com/USERNAME/NAMA-REPO.git
   ```

2. Di repository: **Settings > Pages > Source**, pilih **GitHub Actions**.
3. **Settings > Secrets and variables > Actions > tab Variables > New repository variable**, tambahkan dua nilai dari Supabase (**Settings > API Keys**):

   | Nama | Isi |
   |---|---|
   | `VITE_SUPABASE_URL` | `https://KODE_PROJECT.supabase.co` |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Publishable key (`sb_publishable_...`) atau anon key |

4. Upload kodenya:

   ```bash
   git push -u origin main
   ```

Setelah workflow di tab **Actions** selesai, aplikasi aktif di `https://USERNAME.github.io/NAMA-REPO/`. Setiap push ke `main` memperbaruinya.

GitHub Pages pada paket gratis membutuhkan repository publik. Kodenya boleh terlihat: tidak ada kunci rahasia di dalamnya, dan build otomatis gagal kalau secret key tidak sengaja dipasang.

### 5. Atur alamat website di Supabase

Di **Authentication > URL Configuration**, isi **Site URL** dan **Redirect URLs** dengan alamat website dari langkah 4. Ini dipakai link lupa password.

## Memeriksa keamanan di project Anda

Tempel isi `supabase/tests/rls_test.sql` ke SQL Editor lalu **Run**. Skrip ini menguji hak akses dan perhitungan KPI, lalu membatalkan semua data ujinya. Tidak ada pesan error berarti semua lulus.

## Menjalankan di komputer sendiri

```bash
npm install
cp .env.example .env.local   # isi URL dan publishable key
npm run dev
```

`npm test` menjalankan uji perhitungan, `npm run build` membuat versi produksi.

### Versi demo

```bash
npm install
npm run demo
```

Demo berjalan tanpa Supabase. Datanya contoh dan disimpan di browser. Setiap akun login dengan email dan password contoh (daftarnya ada di atas halaman login), tetapi pembatasan aksesnya hanya simulasi di browser. Yang benar-benar dijaga database adalah versi asli. `npm run build:demo` membuat satu file HTML di `dist-demo/`. Kode demo ada di `src/demo/` dan tidak ikut masuk ke versi produksi.

## Aturan KPI

- Persentase = realisasi / target x 100%. Sisa = target - realisasi, minimal 0.
- Satu data = satu KPI. Designer dihitung dari tanggal selesai, Admin Media Sosial dari tanggal posting.
- Tanggal memakai WIB. Tanggal yang belum terjadi ditolak.

| Status | Kapan | Warna |
|---|---|---|
| Target Belum Diatur | Belum ada target di bulan itu | Abu-abu |
| Proses | Di bawah 100%, bulan masih berjalan | Kuning |
| Belum Tercapai | Di bawah 100%, bulan sudah berakhir | Merah |
| Tercapai | Tepat 100% | Hijau |
| Melebihi Target | Di atas 100% | Hijau |

- Satu karyawan bisa memegang dua jabatan sekaligus. Target dan KPI setiap jabatan dihitung terpisah.
- Target diatur per karyawan, per jabatan, per bulan di menu Target KPI. Tombol **Salin dari** mengambil target bulan sebelumnya.
- Kalau sebuah jabatan dilepas, riwayat dan KPI yang sudah ada tetap tersimpan. Target bulan-bulan berikutnya untuk jabatan itu dihapus.
- Rata-rata pencapaian memakai persentase sebenarnya dari semua target yang sudah diatur. Karyawan dengan dua target dihitung dua kali, satu per jabatan.

## Hak akses

Semua aturan dijaga di database, bukan hanya di tampilan.

| | Direktur | Karyawan |
|---|---|---|
| Profil dan akun | Lihat dan kelola semua karyawan | Lihat milik sendiri |
| Target KPI | Lihat dan atur semua | Lihat milik sendiri |
| Pekerjaan dan posting | Lihat semua | Lihat, tambah, edit, hapus milik sendiri |

- Direktur tidak bisa mengubah catatan pekerjaan karyawan, supaya catatan tetap berasal dari yang mengerjakan.
- `employee_id` diisi database dari sesi login. Browser tidak punya izin mengirim atau mengubahnya.
- Akun yang dinonaktifkan langsung kehilangan akses data, walaupun masih login.
- Akun yang sudah punya riwayat pekerjaan tidak bisa dihapus, hanya dinonaktifkan.

## Batasan

- **Email lupa password.** Layanan email bawaan Supabase sangat dibatasi dan ditujukan untuk percobaan. Untuk pemakaian nyata, pasang SMTP sendiri di pengaturan Authentication. Sebelum itu, direktur bisa mereset password lewat menu Karyawan.
- **Project gratis Supabase** dihentikan sementara kalau lama tidak dipakai, dan bisa diaktifkan lagi dari dashboard Supabase.
- **CSV** memakai titik koma dan koma desimal, sesuai Excel dengan pengaturan Indonesia. Di pengaturan lain, gunakan file Excel.

## Struktur project

```
src/
  auth/                 sesi login dan profil
  demo/                 versi demo dengan data contoh
  components/           tampilan bersama, formulir, tabel, grafik
  lib/                  perhitungan KPI, tanggal, laporan, akses data
  pages/director/       dashboard, karyawan, target, laporan
  pages/employee/       dashboard dan riwayat pribadi
supabase/
  migrations/           tabel, constraint, index, trigger, RLS, fungsi KPI
  functions/            Edge Function pengelolaan akun
  setup_director.sql    akun direktur pertama
  tests/rls_test.sql    uji hak akses
.github/workflows/      deploy ke GitHub Pages
```

Alamat halaman memakai tanda `#` (`/#/direktur`), jadi refresh di halaman mana pun tidak menghasilkan 404 di GitHub Pages.
