# Arsitektur dan tech stack

Status: sebagian target, sebagian sudah ada. Bagian yang belum ada ditandai **(rencana)**.

## Klien

Three.js, TypeScript strict, Vite, Vitest. Tidak berpindah mesin: Unity dan Godot terlalu berat untuk HP kelas bawah dan tidak bisa dibuka lewat tautan. PWA dulu; pembungkus Capacitor hanya bila perlu masuk app store.

## Struktur repo **(rencana)**

Monorepo dengan npm workspaces:

    packages/sim    logika murni (sekarang src/sim dan src/data)
    apps/client     render, UI, masukan
    apps/server     ruang realtime

`packages/sim` tidak boleh mengimpor DOM, three, atau render, dan tidak boleh memakai `Math.random()`. Itu yang membuatnya bisa jalan di klien, di server, dan di uji headless.

## Backend **(rencana)**

Dua lapis dengan tugas berbeda.

**Supabase**: auth (tautan email dan Google dipasang; Apple belum), Postgres, storage (belum dipakai). Sudah ada di kode (Fase 4, belum diuji terhadap proyek nyata); lihat [SUPABASE.md](SUPABASE.md). Tabel: profil, progres pemain, log latihan, blokir, laporan. RLS aktif sejak awal. Domain kustom untuk login Supabase berbayar dan tidak perlu di MVP.

**Cloudflare Durable Objects**: satu objek per instance gym, memegang koneksi WebSocket. Library `partyserver` boleh dipakai untuk mempermudah. Subdomain seperti `ws.domainmu.com` diarahkan ke Worker. Klien dihosting di Cloudflare Pages. Cek harga dan batas tier gratis saat mulai, jangan mengandalkan angka lama.

Konsekuensi yang diterima: sinkron state ditulis sendiri (masuk, keluar, posisi, pose, klaim alat), dan ada ketergantungan ke Cloudflare.

## Pembagian wewenang

| Dipegang | Hal |
|---|---|
| Server | klaim alat, XP, stat, energi, dan tubuh pemain akun (dihitung dan disimpan; klien tidak bisa menulisnya), filter chat, pembatas laju |
| Klien | posisinya sendiri; server hanya memeriksa kecepatan dan batas area |

## Jaringan (tahap 1 berjalan lokal; lihat [MULTIPLAYER.md](MULTIPLAYER.md))

- Kirim posisi, arah, pose, dan alat yang dipakai sekitar 10 kali per detik.
- Penampilan avatar (profil, lemak, otot) dikirim sekali saat masuk dan saat berubah.
- Klien menginterpolasi pemain lain dengan jeda sekitar 100 ms.
- Satu instance sekitar 20 pemain. Chat berupa gelembung berjarak dekat, lewat server.

## Denah club berbasis data

Sudah ada (Fase 3). Satu club = satu berkas JSON di `src/data/club/`, divalidasi skema zod (`src/sim/denah.ts`, versi 1) dan pemeriksaan logis; tabrakan, alat, dan interaksi diturunkan dari data yang sama oleh fungsi murni di sim. `render/denah.ts` membangun gedung dari data (`render/perabot.ts` untuk perabot, `render/alat.ts` untuk alat). Menambah club tidak menyentuh kode render. Aturan lengkap ada di `CLAUDE.md`.

Belum ada: jalur Blender → glTF untuk struktur yang harus mirip aslinya (Blender belum tersedia), editor denah, dan pergantian club tanpa memuat ulang halaman.

## Avatar

Antarmuka tetap: `buatAvatar(profil)`, `terapkanTubuh(avatar, lemak, otot)`, `animasiAvatar(...)` di `src/render/avatar.ts`. Isinya boleh diganti (dari kode ke glTF) tanpa menyentuh bagian lain. Detail bentuk di [DESAIN.md](DESAIN.md).

## Performa

- Avatar sekarang: sekitar 17 draw call (5 `SkinnedMesh` dengan satu kerangka 20 tulang + garis tepi + 7 mesh wajah). Warna datang dari palet per avatar (atribut `slot` + uniform), jadi geometri gabungan dibagi semua avatar. Target per avatar: sekitar 3 sampai 5 ribu segitiga, tidak lebih dari sekitar 25 tulang kalau nanti pakai glTF.
- Cache geometri per ukuran, instancing untuk alat kembar, gabungkan geometri statis, kurangi lampu titik.
- Outline cangkang terbalik menggandakan draw call; untuk model bertulang pertimbangkan outline di shader.
- Avatar pemain jauh boleh memakai detail dan outline lebih rendah.
- Uji beban dengan klien bot headless. Bot yang sama bisa jadi NPC pengisi.
- Ukur dulu sebelum mengoptimasi; patokan awal diambil di akhir Fase 1.

## Keamanan dan moderasi **(rencana)**

Pengguna adalah member sungguhan. Perlu blokir, lapor, filter chat, pembatas laju, aturan nama tampilan, dan kebijakan privasi sebelum peluncuran. XP tidak boleh dihitung di klien.
