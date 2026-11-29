# Deploy

Gym World punya tiga bagian di internet. Dua di Cloudflare, satu di Supabase.

| Bagian | Apa | Alamat sekarang | Dipasang dari |
|---|---|---|---|
| Klien | Game (berkas statis hasil `npm run build`), disajikan Cloudflare sebagai Worker static assets | `https://gym-world.gym-world.workers.dev` | `klien/wrangler.toml` |
| Server ruang | Worker dan Durable Objects untuk multiplayer dan progres akun | `https://gym-world-ruang.gym-world.workers.dev` | `server/wrangler.toml` |
| Data dan login | Supabase (auth, Postgres, RLS) | proyek `gym-world` | `supabase/migrations/` (manual) |

Klien memakai Worker static assets, bukan Cloudflare Pages. Pages sedang digabung ke Workers, dan jalur Pages baru menolak proyek ini karena Vite 5. Satu alat (`wrangler`) untuk keduanya juga membuat alur deploy lebih sederhana.

## Alur otomatis (GitHub Actions)

Berkas: `.github/workflows/deploy.yml`.

- Setiap push dan pull request: periksa tipe klien dan server, lalu `npm test`.
- Push ke `main` yang lulus uji: deploy server ruang, lalu build dan deploy klien. Urutannya sengaja begitu, karena klien memakai protokol dari server. Kalau protokol berubah, server harus lebih dulu.
- Deploy memutus pemain yang sedang di dalam ruang beberapa detik; klien menyambung ulang sendiri.
- Kalau uji gagal, tidak ada yang dideploy.
- Migrasi database tidak dijalankan di sini (lihat bagian Migrasi).

## Penyiapan sekali

Di GitHub: repo > Settings > Secrets and variables > Actions.

**Secrets**
- `CLOUDFLARE_API_TOKEN`: buat di dash.cloudflare.com/profile/api-tokens > Create Token > templat **Edit Cloudflare Workers**, batasi ke akunmu. Kalau deploy ditolak karena izin, tambahkan izin yang disebut pesan galatnya.
- `CLOUDFLARE_ACCOUNT_ID`: ada di dashboard Cloudflare, halaman Workers & Pages (kolom kanan).

**Variables** (publik: nilainya memang tertanam di klien)
- `VITE_SUPABASE_URL`: URL proyek Supabase.
- `VITE_SUPABASE_ANON_KEY`: anon key (atau publishable key).
- `VITE_WS_URL`: `wss://gym-world-ruang.gym-world.workers.dev`.

Workflow berhenti dengan pesan jelas kalau salah satunya kosong. Itu disengaja: variabel kosong membuat klien diam-diam berjalan tanpa akun dan multiplayer.

**Kunci Supabase `service_role` / secret key tidak masuk GitHub.** Ia hanya ada sebagai rahasia Worker server (`wrangler secret put SUPABASE_SERVICE_KEY`) dan tidak tersentuh deploy.

Di Supabase: Authentication > URL Configuration. Tambahkan `https://gym-world.gym-world.workers.dev/**` ke *Redirect URLs*. Tanpa itu tautan masuk lewat email dari situs produksi ditolak. Saat domain sendiri dipasang, ubah juga *Site URL*.

## Deploy manual

Tanpa menunggu GitHub (misalnya darurat), dari komputer yang sudah `npx wrangler login`:

    npm run deploy:server
    npm run deploy:klien

`deploy:klien` membangun memakai `.env.local`, jadi pastikan `VITE_WS_URL` di sana mengarah ke server produksi.

## Migrasi database

Dipasang manual di SQL Editor Supabase (atau `supabase db push`), karena mengubah data nyata dan urutannya penting. Aturan urutan: perubahan yang mencabut hak klien dipasang sesudah server yang menggantikannya hidup (contoh: `20261129000000_progres_server.sql` sesudah server punya `SUPABASE_SERVICE_KEY`). Perubahan skema berikutnya = berkas migrasi baru, bukan mengedit yang lama.

## Pembatasan asal

`ORIGIN_DIIZINKAN` di `server/wrangler.toml` memuat alamat game yang boleh membuka WebSocket, dipisah koma. `*` berarti tepat satu label subdomain, misalnya `https://*-gym-world.gym-world.workers.dev` untuk alamat preview. Aturannya ada di `server/src/asal.ts` dan diuji di `test/asal.test.ts`. Asal lain mendapat 403. Daftar kosong berarti semua asal; jangan dikosongkan di produksi.

## Mundur (rollback)

Kalau deploy merusak sesuatu: Cloudflare dashboard > Workers & Pages > pilih Worker > Deployments > pilih versi sebelumnya > Rollback. Atau `npx wrangler rollback --config server/wrangler.toml` (dan `klien/wrangler.toml`). Rollback tidak mengembalikan migrasi database.

## Domain sendiri (belum)

Saat domain sudah ada: pasang `game.domainmu` ke Worker klien dan `ws.domainmu` ke Worker server (Custom Domains di dashboard Cloudflare, domain harus memakai nameserver Cloudflare). Lalu: ubah variabel GitHub `VITE_WS_URL`, tambahkan alamat game baru ke `ORIGIN_DIIZINKAN`, dan ubah Site URL serta Redirect URLs Supabase.

## Belum ada

- Alamat preview otomatis per pull request (pola asalnya sudah didukung server, tetapi workflow belum mengunggah versi preview).
- Deploy migrasi otomatis.
- Memasang versi action dengan SHA (sekarang memakai tag mayor milik GitHub).

## PWA (sejak 2026-11-30)

Game bisa dipasang ke layar utama HP sebagai aplikasi (layar penuh, landscape).

- `public/manifest.webmanifest`: nama, ikon (`public/ikon/`, dibuat dengan skrip PIL; versi maskable berisi gambar di zona aman 80%), `display: fullscreen`, `orientation: landscape`.
- `public/sw.js`: service worker tulisan tangan. Navigasi = jaringan dulu dengan cadangan cache (offline tetap terbuka); `/assets/*` dan `/ikon/*` = cache dulu (berhash, tidak basi); huruf Google = cache sambil diperbarui. Supabase, server ruang, dan WebSocket tidak disentuh.
- `public/_headers`: `sw.js` dan manifest `no-cache` supaya versi baru sampai ke HP; `/assets/*` disimpan setahun.
- Didaftarkan di akhir `src/main.ts`, hanya di build produksi.
- **Kalau mengubah `sw.js`, naikkan `VERSI`** (misalnya `gw-2`) supaya cache lama dibersihkan.
- Diuji di Chrome headless lewat protokol DevTools: service worker aktif dan mengendalikan halaman, cache terisi, dan muat ulang dalam mode offline tetap membuka game. Browser bawaan app Claude tidak mengizinkan service worker, jadi uji di sana selalu gagal; itu bukan galat game.
- Pemasangan butuh HTTPS yang tidak dibelokkan: di jaringan yang memblokir `*.workers.dev`, pasang dari Wi-Fi lain atau tunggu domain sendiri.
