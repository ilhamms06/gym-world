# Multiplayer

Pemain di satu club berbagi ruang: saling melihat berjalan, berlari, dan memakai alat, dan satu alat hanya bisa dipakai satu orang. Status: berjalan di komputer sendiri (diuji dengan dua pemain skrip dan dua tab browser); belum dipasang di Cloudflare.

## Susunan

- **Klien** (`src/net/ruang.ts`, `src/render/kerumunan.ts`): menyambung lewat WebSocket, mengirim posisi sendiri paling sering 10 kali per detik, menampilkan pemain lain dengan jeda 150 ms (diinterpolasi supaya halus), nama dan level di atas kepala, dan pose memakai alat mengikuti klaim server. Penunjuk "N online" di tengah atas.
- **Server** (`server/`, Cloudflare Worker + Durable Objects): `Direktori` memilih ruang yang masih muat (maksimal 20 pemain per ruang, ruang berikutnya dibuka otomatis), `Ruang` memegang pemain, memeriksa pesan, memutuskan klaim alat, dan menyiarkan posisi. `index.ts` adalah pintu masuk: `GET /cari?club=...` dan `WebSocket /ruang/<club>~<n>`.
- **Aturan bersama** (`src/sim/protokol.ts`, `src/sim/tempat.ts`): skema pesan, pemeriksaan gerak, aturan klaim, tempat berdiri tiap alat. Klien dan server memakai kode yang sama.
- Struktur monorepo penuh (`packages/`, `apps/`) belum dikerjakan; server di `server/` mengimpor `../src/sim` dan `../src/data` langsung. Itu cukup selama hanya ada satu klien dan satu server.

## Siapa yang memutuskan apa

| Hal | Pemutus |
|---|---|
| Identitas, nama, dan penampilan akun | Server, dari token Supabase dan tabel `profil` (bukan dari klien) |
| Posisi pemain | Klien mengirim; server memeriksa batas gedung, laju, dan tinggi lantai, dan mengoreksi kalau salah |
| Alat dipakai siapa | Server (klaim satu orang; harus dekat dan di lantai yang sama) |
| Posisi pemain yang sedang memakai alat | Server (dikunci di tempat berdiri alat) |
| Level, lemak, otot yang tampil | Klien (kosmetik, dijepit 0..1) |
| XP dan stat | **Masih klien.** Server baru mencatat apakah latihan "sah" (berlangsung 80% durasi) dan memberi tahu klien, tetapi belum menghitung XP. Itu tahap berikutnya. |

Batas pengaman: 40 pesan per detik per sambungan (lebih dari itu diputus), 12 pelanggaran (pesan rusak atau gerak mustahil) diputus, pesan di atas 8 KB diabaikan, klaim alat yang tidak diselesaikan dilepas setelah 1,5 kali durasi ditambah 5 detik, dan akun yang sama di dua tempat menggantikan sambungan lama.

## Pesan

Klien ke server: `hello` (token atau, hanya di pengembangan, nama dan penampilan tamu), `pos`, `pakai`, `selesai`. Server ke klien: `masuk`, `datang`, `pergi`, `snap` (posisi ringkas tiap 100 ms, hanya pemain yang bergerak), `klaim`, `lepas`, `ditolak`, `selesaiOk`, `koreksi`, `galat`. Bentuk lengkap ada di `src/sim/protokol.ts`. Urutan `POSE_KODE` dipakai sebagai indeks di siaran, jadi jangan diubah urutannya.

## Menjalankan di komputer sendiri

1. `server/.dev.vars` berisi `SUPABASE_ANON_KEY=...` dan `IZINKAN_TAMU=1` (berkas ini diabaikan git; contoh di bawah).
2. `.env.local` berisi `VITE_WS_URL=ws://localhost:8787` (sudah ada di `.env.example`).
3. Dua terminal: `npm run dev:server` dan `npm run dev` (restart `npm run dev` bila `.env.local` berubah).
4. Buka game di dua tab atau dua browser. Dengan `IZINKAN_TAMU=1`, pemain tamu boleh masuk; di produksi hanya pemain yang login yang diterima.
5. Uji server otomatis (server harus berjalan): `npm run test:server`.

Isi `server/.dev.vars`:

    SUPABASE_ANON_KEY=<anon key>
    IZINKAN_TAMU=1

## Memasang di Cloudflare

Butuh akun Cloudflare (gratis cukup untuk mulai; Durable Objects memakai penyimpanan SQLite). Cek batas dan harga terbaru di dokumentasi Cloudflare sebelum memasang.

1. `npx wrangler login`
2. Isi anon key sebagai rahasia: `npx wrangler secret put SUPABASE_ANON_KEY --config server/wrangler.toml`
3. Di `server/wrangler.toml`: biarkan `IZINKAN_TAMU = "0"`, isi `ORIGIN_DIIZINKAN` dengan alamat game (misalnya `https://gym-world.domainmu.com`), dan sesuaikan `SUPABASE_URL` bila proyek berganti.
4. `npm run deploy:server`
5. Pasang rute subdomain (misalnya `ws.domainmu.com`) ke Worker di dashboard Cloudflare, lalu isi `VITE_WS_URL=wss://ws.domainmu.com` di pengaturan build klien.

## Belum ada

- XP dan stat dihitung server, dan catatan latihan dari server (sekarang `log_latihan` ditulis klien).
- Emote, obrolan gelembung, antre, spotter, blokir dan lapor (Fase 6).
- NPC member pengisi, supaya gym sepi tetap terasa ramai (Fase 7).
- Uji beban dengan banyak pemain dan uji di HP. Kapasitas 20 pemain adalah angka rancangan; belum diukur.
- Hibernasi Durable Object: ruang memegang pemain di memori dan tidak memakai API hibernasi, jadi ruang yang dikeluarkan Cloudflare memutus semua pemainnya (klien menyambung ulang sendiri).
- Pindah ruang ke instance lain saat penuh bagi pemain yang sudah di dalam; pemain baru diarahkan ke ruang yang masih muat.
