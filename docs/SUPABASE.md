# Menyiapkan Supabase

Tanpa langkah ini permainan tetap jalan dalam mode lokal (progres di perangkat saja). Langkah-langkah ini mengaktifkan akun online.

## 1. Proyek

1. Buat proyek di supabase.com (tier gratis cukup). Pilih wilayah Singapura untuk pemain di Indonesia.
2. Simpan password database di pengelola kata sandimu. Aplikasi ini tidak memakainya.

## 2. Skema dan RLS

Jalankan tiga berkas di `supabase/migrations/` berurutan di **SQL Editor** (atau `supabase db push`): `20261128000000_awal.sql` (tabel, RLS, pemicu), `20261128000100_hak_akses.sql` (hak akses role `authenticated`), lalu `20261129000000_progres_server.sql` (progres dan log hanya ditulis server). Berkas ketiga mencabut hak tulis klien atas `progres` dan `log_latihan`, jadi pasang server ruang dengan `SUPABASE_SERVICE_KEY` lebih dulu (lihat [MULTIPLAYER.md](MULTIPLAYER.md)). Proyek Supabase baru tidak lagi memberi hak otomatis pada tabel buatan SQL; tanpa berkas kedua, pemain yang login pun mendapat `permission denied for table ...`. Role `anon` sengaja tidak diberi hak apa pun.

Setelah itu, di **Table Editor** semua tabel (`profil`, `progres`, `log_latihan`, `blokir`, `laporan`) harus berlabel *RLS enabled*. Ketiga migrasi diuji otomatis di `test/rls.test.ts` (Postgres sungguhan lewat PGlite, hak akses hanya dari migrasi): pemain lain tidak bisa membaca progres, menulis atas nama orang lain, atau memalsukan laporan, dan pemain tidak bisa menulis progres atau log miliknya sendiri.

## 3. Login

**Authentication > Providers**
- **Email**: aktifkan. Permainan memakai tautan masuk sekali pakai (tanpa kata sandi); akun baru dibuat otomatis.
- **Google** (opsional): buat OAuth client di Google Cloud Console (tipe Web). Redirect URI yang didaftarkan di Google: `https://<ref-proyek>.supabase.co/auth/v1/callback`. Isi Client ID dan Secret di Supabase.

**Authentication > URL Configuration**
- *Site URL*: alamat produksi (domainmu).
- *Redirect URLs*: tambahkan `http://localhost:5174/**` untuk pengembangan dan `https://domainmu/**` untuk produksi. Tanpa ini tautan email ditolak.

**Email**: SMTP bawaan Supabase hanya mengirim beberapa email per jam. Untuk pemakaian nyata, atur SMTP sendiri (Authentication > SMTP Settings), dan sesuaikan templat *Magic Link*.

## 4. Menghubungkan klien

Dari **Project Settings > API** ambil *Project URL* dan *anon public key*. Salin `.env.example` menjadi `.env.local` dan isi:

    VITE_SUPABASE_URL=https://<ref-proyek>.supabase.co
    VITE_SUPABASE_ANON_KEY=<anon key>

Restart `npm run dev`. Layar masuk sekarang menampilkan "Kirim tautan masuk" dan "Masuk dengan Google". Untuk produksi, isi dua variabel yang sama di pengaturan environment hosting (Cloudflare Pages).

`.env.local` sudah diabaikan git. **Jangan pernah** memasukkan kunci `service_role` ke klien atau ke berkas `VITE_*`: semua variabel `VITE_*` ikut terkirim ke browser dan melewati RLS.

## 5. Cara kerja di klien

- Progres akun **hanya ditulis server ruang**. Klien menarik profil dan progres saat masuk, lalu server mengirim progres resminya begitu klien tersambung ke ruang dan setelah tiap latihan. Klien tidak pernah menulis `progres` atau `log_latihan`.
- Latihan saat tidak tersambung ke server (atau di server pengembangan tanpa kunci service) tetap jalan, tetapi hanya berlaku di perangkat itu dan diganti progres akun begitu tersambung lagi; klien memberi tahu lewat toast.
- Progres tamu tidak ikut naik ke akun: server membuat progres awal dari bentuk tubuh pilihan. Itu disengaja, karena progres tamu tidak bisa dipercaya. Aturan siapa menang saat masuk (`pilihProgres` di `src/sim/sinkron.ts`) hanya menentukan apa yang tampil sebelum tersambung ke ruang.
- Data dari cloud tidak dipercaya: diperiksa skema sebelum menyentuh permainan.
- Keluar dari akun mengosongkan data lokal supaya pengguna berikutnya di perangkat itu tidak melihat progres orang lain. Mode tamu tidak terpengaruh.
- Pustaka Supabase dimuat malas (chunk terpisah ±60 kB gzip) dan hanya kalau env diisi.

## 6. Yang perlu diketahui

- **Anti-curang.** XP, level, stat, dan tubuh dihitung server dengan aturan `sim/state.ts` dan ditulis dengan kunci service; hak tulis klien atas `progres` dan `log_latihan` dicabut oleh migrasi ketiga, jadi level tinggi tidak bisa ditulis lewat API. Trigger `periksa_progres` tetap menjadi jaring terakhir (angka mustahil, progres mundur). Yang masih mungkin: melatih tanpa henti dengan klien yang dimodifikasi, karena tiap latihan tetap butuh alat, waktu nyata 80% durasi, dan energi. Kunci `service_role` melewati RLS: simpan hanya di rahasia Worker.
- **Siapa melihat apa.** Nama dan penampilan karakter terbaca semua pemain yang login (perlu untuk multiplayer). Progres, log latihan, dan daftar blokir hanya pemiliknya. Laporan hanya bisa dikirim, tidak bisa dibaca klien. Email hanya ada di tabel auth Supabase, tidak disalin ke tabel kita.
- **Nama tampil** unik tanpa memandang huruf besar, 2 sampai 20 karakter (huruf, angka, spasi, titik, garis bawah, strip). Pemain memakai nama samaran; nama asli tidak disimpan.
- **Menghapus akun** belum punya tombol di permainan. Menghapus pengguna di dashboard (Authentication > Users) menghapus semua datanya (cascade).
- Perubahan skema berikutnya = berkas migrasi baru di `supabase/migrations/`, bukan mengubah berkas lama.

## 7. Memeriksa bahwa berhasil

1. Buka permainan, kirim tautan ke emailmu, klik tautannya. Kamu kembali ke permainan dan masuk ke pembuatan karakter.
2. Buat karakter, main, latihan satu kali.
3. Di Table Editor: baris di `profil` dan `progres` untuk akunmu, dan satu baris di `log_latihan`.
4. Buka permainan di browser lain, masuk dengan email yang sama: karakter dan progres yang sama muncul.

## Masuk tanpa hambatan (sejak 2026-11-30)

Pemain baru menekan **Main sekarang** dan langsung bermain dengan akun anonim Supabase: akun sungguhan (`is_anonymous = true`), jadi progres dihitung dan disimpan server dan multiplayer jalan. Akun itu bisa disimpan kapan saja lewat Settings, dengan **Simpan dengan Google** (`linkIdentity`) atau **Simpan dengan email** (`updateUser` dan kode 6 digit), tanpa kehilangan progres. Pemain lama masuk dengan Google atau kode 6 digit dari email. Tautan email tidak dipakai lagi, karena tautan terbuka di browser biasa, bukan di PWA yang terpasang.

Pengaturan yang dibutuhkan:
Status 2026-11-30: langkah 1 dan 2 terpasang lewat Management API dan diuji (akun anonim dibuat, server ruang menerima tokennya). Langkah 3 sampai 5 belum.

1. Migrasi `20261130000000_akun_anonim.sql`: akun anonim tidak boleh menulis `laporan` (sekali pakai, mudah untuk membanjiri moderator). Pasang **sebelum** masuk anonim dinyalakan.
2. Authentication > Sign In / Providers: **Allow anonymous sign-ins** dan **Allow manual linking** dinyalakan.
3. Authentication > Emails: templat **Magic Link**, **Confirm signup**, dan **Change Email Address** memuat `{{ .Token }}` (kode 6 digit), bukan hanya tautan. **Belum bisa**: paket Free menolak perubahan templat selama memakai pengirim email bawaan (`entitlement_required`). Perlu SMTP sendiri dulu, misalnya Resend (gratis 3.000 email/bulan) dengan domain `hmtech.id` yang DNS-nya sudah di Cloudflare. Sampai itu terpasang, email masih berisi tautan, dan layar memberi tahu pemain untuk membukanya di browser yang sama. Panjang kode sudah 6.
4. Google: provider Google diaktifkan dengan OAuth client dari Google Cloud (redirect `https://bpehhgcecrggvoowrmxp.supabase.co/auth/v1/callback`).
5. Opsional, disarankan: Cloudflare Turnstile. Isi variabel GitHub `VITE_TURNSTILE_SITE_KEY` dan deploy dulu, baru nyalakan captcha di Supabase (Authentication > Attack Protection) dengan secret key-nya. Urutan ini penting: captcha yang diwajibkan sebelum klien mengirim token membuat semua pendaftaran gagal.
