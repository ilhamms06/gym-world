# Multiplayer

Pemain di satu club berbagi ruang: saling melihat berjalan, berlari, dan memakai alat, dan satu alat hanya bisa dipakai satu orang. Status: terpasang di Cloudflare sejak 2026-11-29 (`https://gym-world-ruang.gym-world.workers.dev`, akun Cloudflare pemilik proyek), diuji dengan pemain skrip, dua tab browser, dan satu akun asli yang berlatih lewat server produksi. Game klien belum dihosting; belum ada domain sendiri. Sejak tahap 2, XP, stat, dan tubuh pemain akun dihitung dan disimpan server.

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
| Level, lemak, otot yang tampil | Pemain akun: server, dari progres yang ia pegang. Tamu: klien (kosmetik, dijepit 0..1) |
| XP, stat, energi, level, tubuh | Pemain akun: **server**. Ia menjalankan `selesaiPakai`, `pulih`, dan `metabolisme` dari `sim/state.ts` (kode yang sama dengan klien) dan menulis hasilnya ke Supabase dengan kunci service. Klien tidak punya hak tulis atas tabel `progres` dan `log_latihan`. Tamu: klien, hanya berlaku di perangkat itu. |
| Apakah latihan dihitung | Server, dari jam dinding: alat harus diklaim lebih dulu, pemain harus masih memegang klaimnya, dan `selesai` baru berhadiah setelah 80% durasi alat berlalu. `batal` dan klaim yang kedaluwarsa tidak berhadiah. Energi diperiksa server saat klaim. |

Batas pengaman: 40 pesan per detik per sambungan (lebih dari itu diputus), 12 pelanggaran (pesan rusak atau gerak mustahil) diputus, pesan di atas 8 KB diabaikan, klaim alat yang tidak diselesaikan dilepas setelah 1,5 kali durasi ditambah 5 detik, dan akun yang sama di dua tempat menggantikan sambungan lama.

## Progres akun

Saat pemain akun masuk, server membaca baris `progres`-nya (membuatnya dari bentuk tubuh pilihan kalau belum ada) dan mengirimkannya di pesan `masuk` (`saya`); klien memakainya menggantikan hitungan lokal. Saat latihan tuntas, server menghitung hadiah di atas salinan progres, menulisnya ke database, dan baru mengirim `selesaiOk` berisi `hasil` dan `saya`. Kalau penulisan gagal, latihan tidak dihitung dan keadaan tetap konsisten (`simpan: false`). Waktu berjalan (energi pulih, lemak naik, otot susut) ikut dihitung server dari jarak antar pesan posisi, dibatasi 30 detik per langkah.

Tulisan memakai kolom `rev` sebagai kunci optimistis. Akun yang terbuka di dua ruang (dua club, dua perangkat) tidak saling menimpa: server yang kalah menulis membaca ulang progres terbaru, menghitung hadiahnya di atasnya, dan mencoba lagi (maksimal 3 kali). Tanpa `SUPABASE_SERVICE_KEY`, server pengembangan (`IZINKAN_TAMU=1`) membiarkan klien menghitung sendiri dan progres akun tidak tersimpan ke cloud; server produksi menolak pemain akun (`konfigurasi`) daripada percaya klien. Catatan latihan (`log_latihan`) juga ditulis server.

## Pesan

Klien ke server: `hello` (token atau, hanya di pengembangan, nama dan penampilan tamu), `pos`, `pakai`, `selesai` (tuntas), `batal` (tanpa hadiah). Server ke klien: `masuk`, `datang`, `pergi`, `snap` (posisi ringkas tiap 100 ms, hanya pemain yang bergerak), `klaim`, `lepas`, `ditolak`, `selesaiOk`, `koreksi`, `galat`. Bentuk lengkap ada di `src/sim/protokol.ts`. Urutan `POSE_KODE` dipakai sebagai indeks di siaran, jadi jangan diubah urutannya.

## Menjalankan di komputer sendiri

1. `server/.dev.vars` berisi `SUPABASE_ANON_KEY=...` dan `IZINKAN_TAMU=1` (berkas ini diabaikan git; contoh di bawah). Untuk menguji progres akun yang dihitung server dengan Supabase sungguhan, tambahkan juga `SUPABASE_SERVICE_KEY=...` (kunci service dari Project Settings > API Keys). Kunci itu melewati semua RLS: hanya boleh ada di berkas ini dan di rahasia Worker, tidak di klien, `.env.local`, atau repo.
2. `.env.local` berisi `VITE_WS_URL=ws://localhost:8787` (sudah ada di `.env.example`).
3. Dua terminal: `npm run dev:server` (skrip ini mengosongkan `ORIGIN_DIIZINKAN` lewat `--var`, jadi asal mana pun boleh; tanpa itu server lokal memakai daftar produksi dari `wrangler.toml` dan menolak `localhost` dengan 403) dan `npm run dev` (restart `npm run dev` bila `.env.local` berubah).
4. Buka game di dua tab atau dua browser. Dengan `IZINKAN_TAMU=1`, pemain tamu boleh masuk; di produksi hanya pemain yang login yang diterima.
5. Uji server otomatis: `npm run test:server` (server harus berjalan; `PORT=8796 npm run test:server` bila servernya di port lain) memakai pemain tamu. Server harus berjalan dengan `--var NPC_NONAKTIF:1` supaya alat tidak dipakai NPC; `node server/test/uji-npc.mjs` menguji NPC pada server yang NPC-nya aktif (sekitar 90 detik). `npm run test:progres` menyalakan sendiri Supabase palsu dan server uji, lalu memeriksa progres akun: hadiah sama dengan aturan sim, tuntas terlalu cepat dan batal tanpa hadiah, energi habis ditolak, angka dari klien diabaikan, bentrok revisi, kunci yang dipakai, dan penolakan produksi tanpa kunci (sekitar 40 detik).

Isi `server/.dev.vars`:

    SUPABASE_ANON_KEY=<anon key>
    SUPABASE_SERVICE_KEY=<kunci service; opsional di lokal, wajib di produksi>
    IZINKAN_TAMU=1

## Memasang di Cloudflare

Sudah terpasang; alur deploy otomatis, rahasia GitHub, dan rollback ada di [DEPLOY.md](DEPLOY.md). Langkah awal di bawah dicatat untuk pemasangan dari nol.

Butuh akun Cloudflare (gratis cukup untuk mulai; Durable Objects memakai penyimpanan SQLite). Cek batas dan harga terbaru di dokumentasi Cloudflare sebelum memasang.

1. `npx wrangler login`
2. Isi dua rahasia: `npx wrangler secret put SUPABASE_ANON_KEY --config server/wrangler.toml` dan `npx wrangler secret put SUPABASE_SERVICE_KEY --config server/wrangler.toml`. Yang kedua adalah kunci service Supabase; ketik langsung di terminal, jangan ditempel di chat atau berkas.
3. Di `server/wrangler.toml`: biarkan `IZINKAN_TAMU = "0"`, isi `ORIGIN_DIIZINKAN` dengan alamat game (misalnya `https://gym-world.domainmu.com`), dan sesuaikan `SUPABASE_URL` bila proyek berganti.
4. `npm run deploy:server`
5. Pasang rute subdomain (misalnya `ws.domainmu.com`) ke Worker di dashboard Cloudflare, lalu isi `VITE_WS_URL=wss://ws.domainmu.com` di pengaturan build klien.
6. **Setelah** server hidup dengan kunci service, jalankan migrasi `20261129000000_progres_server.sql` di Supabase. Migrasi ini mencabut hak tulis klien atas `progres` dan `log_latihan`; kalau dijalankan sebelum server siap, progres tidak tersimpan sampai server siap.

## Sosial (Fase 6, tahap 1)

- **Emote** (`sapa`, `semangat`, `jempol`, `capek`, `tawa`) dan **chat** berupa gelembung di atas kepala (`render/gelembung.ts`). Tombol di bawah layar: chat, emote, daftar pemain; tampil hanya saat tersambung ke ruang.
- **Jangkauan**: chat dan emote hanya sampai ke pemain di lantai yang sama dalam 15 m (`dalamJangkauan` di `sim/protokol.ts`), termasuk pengirimnya sendiri. Server yang memutuskan; klien tidak pernah menyiarkan ke orang lain.
- **Penyaring** (`sim/saring.ts`, dijalankan server): maksimal 100 karakter, karakter kontrol dibuang, tautan dan nomor telepon ditolak, kata kasar disensor per kata (termasuk yang diakali dengan angka atau huruf berulang), kata kasar yang dieja huruf demi huruf ditolak.
- **Pembatas laju**: chat minimal 1,2 detik antar pesan dan 6 pesan per 20 detik; emote 0,8 detik. Chat yang ditolak dijawab `chatDitolak` dengan alasan; emote berlebih dibuang diam-diam.
- **Blokir dan lapor**: panel "Pemain di sini". Blokir disimpan di tabel `blokir` (akun) dan ditegakkan di sisi penerima: pemainnya tidak digambar dan chat serta emotenya dibuang. Karena penegakan ada di penerima, tidak butuh migrasi dan pemain yang diblokir tidak bisa mengakalinya. Tamu hanya bisa memblokir selama sesi dan tidak bisa melapor (tabel `laporan` membutuhkan akun). Laporan ditulis klien ke tabel `laporan` (RLS: boleh ditulis, tidak terbaca klien).

## Antre dan spotter (Fase 6, tahap 2)

Semuanya diputuskan server; klien hanya mencerminkan. Angka ada di `src/data/sosial.ts`.

- **Antre**: tekan E di alat yang sedang dipakai orang lain (jarak maksimal 6 m, lantai yang sama). Antrean per alat, maksimal 4 pemain, urutannya dikirim ke tiap yang antre (`antre`). Saat alat lepas, pemain pertama mendapat `giliran` dan alat **dicadangkan 12 detik** untuk dia: semua pemain diberi tahu (`dipesan`) dan server menolak yang menyerobot dengan alasan `dipesan`. Giliran yang lewat berpindah ke pemain berikutnya. Antrean batal sendiri kalau pemainnya menjauh lebih dari 9 m, memakai alat lain, berhenti, atau putus.
- **Spotter** (hanya bench): di alat yang sedang dipakai orang lain, E membuka pilihan "Jadi spotter" atau "Antre". Server menaruh spotter di belakang kepala pengangkat (`titikSpotter` di `sim/tempat.ts`) dan mengunci posisinya seperti pengangkat. Satu spotter per alat. Spotter berhenti kalau bergerak, menekan E, pengangkat selesai atau batal, atau putus.
- **Hadiah**: hanya kalau pengangkat menuntaskan latihan yang sah **dan** spotter sudah hadir setidaknya separuh durasi latihan (spotter yang datang di detik terakhir tidak dapat apa-apa). Pengangkat mendapat bonus 15% XP (`selesaiPakai(p, alat, bonusXp)`). Spotter akun mendapat XP sebesar 25% XP dasar alat dan membayar 5 energi (`hadiahSpotter`), tanpa stat dan tanpa perubahan tubuh. Spotter hanya boleh sekali jalan per sesi pengangkat dan tidak lebih menguntungkan per energi daripada mengangkat sendiri (diuji), supaya dua akun tidak bisa saling jadi mesin XP. Tulisan ke database memakai jalur yang sama dengan hadiah latihan (`tulisHadiah`, kunci revisi).
- **Tamu** boleh antre dan jadi spotter, tapi tidak mendapat hadiah (tidak punya progres di server).

## NPC pengisi (Fase 7)

Server menjalankan NPC supaya gym terasa ramai walau pemain sedikit. Logikanya di `src/sim/npc.ts` (murni dan deterministik) dan dipasang di `server/src/ruang.ts`; angkanya di `RAMAI` (`src/data/sosial.ts`).

- **Populasi**: target 6 orang. NPC = 6 dikurangi pemain sungguhan, paling banyak 5. Mereka muncul satu per 4 detik di dekat pintu. Saat pemain bertambah, kelebihan NPC berjalan pulang ke pintu dan dihapus. Saat pemain sungguhan terakhir keluar, semua NPC hilang dan alatnya dilepas, jadi pemain berikutnya mulai dari ruang bersih.
- **Jalan**: peta navigasi sel 0,4 m per lantai dari kotak tabrakan denah (gerbang dianggap terbuka), A* delapan arah tanpa menyerempet sudut, garis dihaluskan, dan tangga sebagai satu sambungan khusus. Kecepatan 1,7 m/s.
- **Perilaku**: pilih alat bebas (bukan yang baru dipakai) atau berkeliling, jalan ke sana, ambil lewat `klaim` yang sama dengan pemain, berlatih sepanjang durasi alat (plus sedikit), lepas, istirahat, ulangi 2 sampai 5 set, lalu pulang. Sesekali menyapa (`emote`) pemain sungguhan dalam 4,5 m.
- **Mengalah**: NPC tidak menyentuh alat yang sedang diantre atau dicadangkan, dan latihannya hanya 5 sampai 7 detik, jadi pemain yang antre tidak menunggu lama. Pemain sungguhan di antrean tetap dapat gilirannya seperti biasa.
- **Di klien**: NPC tampak seperti pemain (nama, level, penampilan) tetapi bertanda `npc` di `InfoPemain`: tidak dihitung di penunjuk online, tidak muncul di panel "Pemain di sini" (tidak bisa diblokir atau dilaporkan), tidak ada toast "masuk gym", dan tidak bisa di-spotter (server menolak dengan `npc kuat`; tanpa hadiah supaya tidak jadi sumber XP gratis).
- **Sakelar**: `NPC_NONAKTIF=1` mematikan NPC (variabel Worker atau `--var NPC_NONAKTIF:1`). Uji `test:server` memerlukannya (lihat kepala `server/test/uji-ruang.mjs`); `test:progres` sudah mengaturnya sendiri.

## Belum ada

- Spotter hanya di bench dan belum punya animasi sendiri (berdiri diam di belakang kepala pengangkat); spotter belum dicatat di `log_latihan`; antrean belum terlihat oleh pemain lain (hanya yang antre yang tahu urutannya, semua tahu alat sedang dicadangkan).
- Moderasi lanjutan: tinjauan laporan (moderator masih membaca tabel `laporan` lewat kunci service), pembisuan otomatis pemain yang sering dilaporkan, dan daftar kata yang bisa diubah tanpa deploy. Penyaring kata saat ini daftar pendek di `src/sim/saring.ts`: mudah dilewati, jadi bukan pagar terakhir.
- NPC member pengisi, supaya gym sepi tetap terasa ramai (Fase 7).
- Uji beban dengan banyak pemain dan uji di HP. Kapasitas 20 pemain adalah angka rancangan; belum diukur.
- Hibernasi Durable Object: ruang memegang pemain di memori dan tidak memakai API hibernasi, jadi ruang yang dikeluarkan Cloudflare memutus semua pemainnya (klien menyambung ulang sendiri).
- Energi dan tubuh tidak ikut berjalan selama pemain keluar (sama seperti sebelumnya); progres yang dibaca adalah keadaan akhir sesi terakhir.
- Level dan tubuh pemain lain di layarmu hanya diperbarui saat mereka datang; belum ada siaran saat mereka naik level.
- Kemajuan di tab yang sedang tertidur: klaim dilepas server setelah 1,5 kali durasi ditambah 5 detik, dan latihan itu tidak dihitung (klien diberi tahu lewat `lepas`).
- Pindah ruang ke instance lain saat penuh bagi pemain yang sudah di dalam; pemain baru diarahkan ke ruang yang masih muat.
