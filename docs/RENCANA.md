# Rencana kerja

Ukuran: S = hitungan hari, M = sekitar seminggu, L = lebih dari seminggu.
Status: `[ ]` belum, `[~]` berjalan, `[x]` selesai. Perbarui saat fase selesai.

## Kondisi awal (sudah ada)

Alur daftar (stub lokal) → karakter → pilih club → main. Model tubuh `lemak` dan `otot`. Tiga club (`ftl-mampang`, `ftl-gym`, `taman`) di dunia luar ruang. FTL Mampang dua lantai dengan gate Face ID, NPC FO, dan 21 alat di lantai 2. Simpanan v2 berversi. Uji: 13 lulus.

## Garis MVP

Fase 0 sampai 6, Fase A, Fase 8, dan Fase 7 hanya untuk FO dan NPC pengisi. Misi PT, Fase 9, dan Fase 10 masuk beta.

Urutan: 0 → 1. Fase A mulai paralel dengan Fase 1. Fase 2 dan 3 paralel setelah 1. Fase 4 selesai sebelum 5. Fase 8 berjalan sejajar dengan 5 sampai 7.

## Fase

**[ ] Fase 0: Persiapan (S)**
Monorepo `packages/sim`, `apps/client`, `apps/server`. Token desain (warna, ukuran). Selesai bila `npm test` dan `npm run build` tetap hijau.

**[x] Fase 1: Dunia interior saja (M)**
Selesai 2026-11-28. Kota, jalan, pohon, taman, lampu jalan, kunang-kunang, club `taman` dan `ftl-gym` dibuang. Gedung di pusat dunia di atas panggung, latar langit polos. Dinding yang membelakangi kamera turun ke lantai (bukan hilang mendadak). Kaca jendela bercat, pintu depan tertutup dan bertabrakan; diuji: berjalan ke pintu dan ke dinding timur berhenti di dinding. Spawn di lobi. Radar hanya menampilkan gedung dan alat di lantai yang sedang dipijak. Patokan performa (dev, desktop, di lobi, sebelum lalu sesudah): draw call 527 → 485, segitiga 82 ribu → 72 ribu, geometri 1128 → 350, program shader 34 → 24. Draw call masih tinggi karena gedung dibangun dari ratusan mesh terpisah; menggabungkan geometri statis dikerjakan di Fase 2 atau 3. Belum diukur di HP kelas bawah.
Hapus kota, jalan, pohon, plaza. Satu club satu adegan. Batas gerak di dalam bangunan. Dinding dekat kamera memudar, latar polos, jendela berisi gambar latar. Spawn di lobi. Hapus club `taman`; tunda `ftl-gym`. Ukur performa awal di HP kelas bawah. Selesai bila tidak ada titik tempat pemain bisa melihat atau menembus ke luar.

**[x] Fase 2: Gaya membulat dan palet (M)**
Selesai 2026-11-28. `kotak()` memakai `RoundedBoxGeometry` ber-cache; palet biru dari foto Mampang di `src/data/palet.ts`; lobi, lounge, loker, kamar mandi, lantai karet bergaris putih, kaca jendela bergaris biru, dua papan LED di lantai 2, alat berrangka arang dengan aksen biru dan jingga. Ukuran (dev, desktop): di lobi 497 draw call dan 104 ribu segitiga (sebelum Fase 2: 485 dan 72 ribu); di lantai 2 dengan semua alat terlihat 900 draw call dan 121 ribu segitiga. Pembulatan menambah sekitar 32 ribu segitiga, dan draw call lantai 2 terlalu tinggi untuk HP kelas bawah: menggabungkan geometri statis per bahan jadi target Fase 3 (builder berbasis data bisa merancangnya dari awal). Belum diukur di HP. Sisa kerapian: pinggiran dinding yang turun, tombol Keluar menimpa papan 3D di HP.
Helper `RoundedBox` dengan cache. Ganti di perabot, alat, meja, sofa, loker. Terapkan palet dan pencahayaan baru. Selesai bila tidak ada sudut tajam pada benda yang disentuh pemain dan FPS tidak turun dari ukuran awal.

**[x] Fase 3: Denah berbasis data (L)**
Selesai 2026-11-28 (tanpa jalur glTF; Blender belum ada). Skema zod `SkemaDenah` + `periksaDenah()` di `src/sim/denah.ts`; `src/data/club/ftl-mampang.json` menggantikan `data/mampang.ts` dan `render/mampang.ts`; builder `render/denah.ts` dan `render/perabot.ts`; tabrakan, alat, dan interaksi diturunkan dari denah; `sim/lantai.ts` kini menerima `Gedung`; katalog alat dan perabot per jenis; jenis alat `barPull` yang tak terpakai dibuang. Uji: 20 lulus (7 uji denah baru, termasuk penolakan denah salah). `gabungStatis()` menggabungkan mesh statis berbahan sama; tebal garis tepi disimpan per titik. Ukuran (dev, desktop), sebelum lalu sesudah penggabungan: lobi 497 → 201 draw call, 104 ribu → 114 ribu segitiga; lantai 2 dengan semua alat 900 → 223 draw call, 121 ribu → 163 ribu segitiga (segitiga naik karena frustum culling jadi kasar: mesh gabungan digambar utuh). Belum diukur di HP. Diuji manual: gate Face ID, lewat gate, tangga ke lantai 2, tembok dan pintu menahan pemain. Sisa: ganti club tanpa muat ulang, editor denah, jalur glTF.
Skema JSON + zod + versi. Tabrakan dari data. Ubah Mampang menjadi data. Uji jalur Blender → glTF bila Blender sudah ada. Selesai bila club baru cukup satu berkas data.

**[~] Fase A: Avatar chibi realistis (L, bergantung seni)**
Gerak memakai alat (2026-11-28): karakter kini memakai tubuhnya. Bench press: tiduran telentang di bench dengan kaki menapak lantai, palang naik turun mengikuti kedua tangan. Treadmill: berlari dengan lutut dan siku menekuk. Sepeda: duduk membungkuk, tangan di setang, kaki mengikuti pedal yang berputar. Elliptical: berdiri di dua pedal yang melonjong dan tangan di gagang yang berayun. Dumbbell: bicep curl bergantian dengan dumbbell di tangan. Cable: menarik dua gagang dengan tali yang memanjang. Smith machine: squat dengan palang di bahu. Teknik: siku dan lutut menekuk lewat morph (tanpa tulang, tanpa draw call tambahan), IK dua ruas, pinggul sebagai poros badan, bagian alat yang bergerak terpisah dari mesh statis. Berjalan dan berlari bebas ikut memakai tekukan lutut dan siku. Bench dirombak lebih rendah (0,36 m) dan sepeda dibuat ulang agar proporsinya cocok dengan kaki chibi. Belum: sabuk treadmill belum bergerak, kaki belum menyesuaikan arah tapak, tangan belum menggenggam palang (hanya menyentuh), kamera tidak menghindari dinding yang turun saat dipakai, dan belum dilihat di HP. Variasi (2026-11-28): 8 gaya rambut (jambul, mangkuk, poni, belah tengah, jabrik, cepak, kuncir, botak), 4 atasan (kaos FTL berlogo dan bergaris lengan, kaos polos, tanktop, lengan panjang), 4 bawahan (pendek bergaris, pendek, capri, panjang), 2 sepatu (sneaker, high-top), tiap bagian dengan pilihan warna; mata hitam polos seperti acuan. Wizard menampilkan kisi thumbnail 3D per tab. Profil lama di simpanan lokal dan cloud tetap terbaca (gaya bawaan). Belum: gaya wanita atau tubuh lain, aksesori (topi, kacamata), baju yang bisa dibuka dari misi. Sisa avatar:
Status: tahap 1 selesai di `src/render/avatar.ts` (2026-11-28): proporsi chibi, kepala berahang, leher, bahu, pinggang, lengan dan kaki meruncing, tangan berjempol, sepatu, wajah dengan ekspresi, rambut berumbai, lemak dan otot sebagai morph target, garis tepi ikut morph. Poles 2026-11-28: rambut belakang menutup kepala, jambul samping tidak lagi seperti telinga kucing, potret HUD disamakan (mata gelap berkilau, senyum kecil), alis dan jempol tanpa garis. Mesh digabung per sendi (2026-11-28): badan, dua lengan, dua kaki, satu bahan per avatar dengan palet warna lewat atribut `slot`; geometri dibagi semua avatar, sekitar 17 draw call per avatar (dari sekitar 50), termasuk garis tepi. Sisa: wajah (mata, kilau, mulut, pipi) masih 7 mesh terpisah, bisa disembunyikan untuk avatar jauh; rambut dan tangan masih kasar; belum ada gerbang penilaian pemilik.
Tahap 1 (dari kode): bentuk bukan kapsul, proporsi kepala sekitar 1/3 tinggi, kepala dengan rahang, leher dan bahu, torso berpinggang, lengan dan kaki meruncing, tangan berjempol, sepatu berbentuk, wajah bertekstur dengan ekspresi, rambut berupa gumpalan. Topologi tetap sehingga lemak dan otot jadi morph target. Gerbang keputusan: render kurus, normal, gemuk berdampingan dalam gaya toon dan outline; pemilik menilai sebelum variasi rambut dan baju. Tahap 2 (nanti, setelah Blender ada): ganti isi ke glTF buatan seniman lewat antarmuka yang sama.

**[~] Fase 4: Backend dasar (M)**
Kode selesai 2026-11-28; belum dicoba terhadap proyek Supabase sungguhan karena proyeknya belum dibuat (langkah ada di [SUPABASE.md](SUPABASE.md)). Ada: migrasi `supabase/migrations/20261128000000_awal.sql` (tabel `profil`, `progres`, `log_latihan`, `blokir`, `laporan`, RLS, pemicu validasi progres); aturan sinkron murni `sim/sinkron.ts` (skema data cloud, `pilihProgres`); lapisan `net/` (klien malas, masuk lewat tautan email dan Google, baca dan tulis cloud); layar masuk dan alur akun di `main.ts`; mode lokal tetap jalan tanpa env. Uji: 36 lulus, termasuk 10 uji RLS di Postgres sungguhan (PGlite) dan 6 uji aturan sinkron. Dicoba di browser dengan server tiruan: layar masuk mode cloud, galat saat jaringan gagal, pemulihan sesi lalu memuat karakter dan progres dari 'cloud', dorongan progres, dan keluar (data lokal dibersihkan). Proyek `gym-world` sudah dibuat (2026-11-28, Mumbai, tier gratis), migrasi dan URL auth terpasang, `.env.local` terisi. Diuji di proyek nyata dalam transaksi yang dibatalkan: pemain login bisa menulis profil dan progres, progres mundur ditolak pemicu, pemain lain melihat profil tapi tidak progres; anon ditolak. Temuan: proyek baru tidak memberi hak akses tabel otomatis, ditambah migrasi `20261128000100_hak_akses.sql`. Sisa: coba masuk lewat tautan email sungguhan dan dua perangkat; tautan harus dibuka di browser yang sama dengan yang meminta (PKCE). SMTP bawaan Supabase terbatas beberapa email per jam. Tombol hapus akun dan edit karakter belum ada.
Proyek Supabase, auth, tabel, RLS. Simpanan lokal dimigrasi ke cloud lewat `migrasi()`. Selesai bila ganti perangkat, login, progres tetap ada. Butuh jawaban keputusan A dan B.

**[~] Fase 5: Multiplayer inti (L)**
Tahap 1 selesai 2026-11-28 (lokal, belum di Cloudflare): ruang realtime di Durable Object (maksimal 20 pemain per ruang, direktori memilih ruang), identitas dari token Supabase, posisi diperiksa server (batas gedung, laju, tinggi), siaran 10 Hz dengan interpolasi di klien, avatar pemain lain bernama, klaim alat satu orang dengan posisi dikunci server, penunjuk online. Uji: 9 uji aturan di `test/protokol.test.ts`, uji server dengan dua pemain skrip (klaim bentrok, koreksi, pesan rusak, banjir), dan dua tab browser saling melihat serta satu mengklaim bench lewat tombol E. Rincian di [MULTIPLAYER.md](MULTIPLAYER.md). Tahap 2 selesai 2026-11-29 (XP berotoritas server): server menghitung dan menyimpan XP, stat, energi, dan tubuh pemain akun dengan aturan `sim/state.ts` dan kunci service; klien tidak lagi menulis `progres` atau `log_latihan` (migrasi `20261129000000`); `batal` tanpa hadiah; energi diperiksa server; kunci revisi untuk akun di dua ruang. Uji: `npm run test:progres` (13 pemeriksaan dengan Supabase palsu dan server sungguhan), 4 uji RLS baru, uji `rawat`, dan satu akun palsu di browser (progres dari server menggantikan angka lokal, latihan tuntas mengubah progres sesuai aturan). Belum diuji dengan Supabase dan kunci service sungguhan. Sisa: pasang di Cloudflare, uji banyak pemain dan HP, sambung ulang yang lebih halus.
Ruang Durable Objects (sekitar 20 pemain). Masuk, keluar, sambung ulang. Sinkron posisi dan pose, interpolasi, avatar pemain lain. Klaim alat dan XP di server. Selesai bila dua tab saling melihat dan berebut alat tanpa tabrakan state. Butuh keputusan C.

**[ ] Fase 6: Interaksi sosial (M)**
Emote, gelembung chat berjarak dekat, nama dan level di atas kepala, antre di alat, spotter di bench. Blokir, lapor, filter, pembatas laju. Selesai bila dua pemain nyata bisa menyapa, antre, dan jadi spotter.

**[ ] Fase 7: NPC (M)**
FO sudah ada. Tambah NPC member pengisi (supaya gym tidak kosong), lalu PT dengan misi harian. MANAGER ditunda. Selesai bila gym berpemain satu tetap terasa ramai.

**[~] Fase 8: Menu dan UX playful (M, paralel)**
Tahap 1 selesai 2026-11-28, mengikuti tiga gambar acuan di `docs/referensi/`: HUD (potret kepala dari model 3D, bar energi dan XP, pil statistik berikon, tombol Inventory dan Settings, gelembung prompt), pilih club (panel berkepala biru, foto pratinjau 3D, tombol jingga berpanah), buat karakter (wizard 3 langkah dengan tab Rambut/Baju/Celana/Sepatu, kisi thumbnail, panah putar, maskot, indikator langkah). Pengaturan memuat Ubah penampilan (membuka wizard karakter lagi; bentuk awal tubuh dan progres tidak berubah, ada tombol Batal), Menu club, dan Keluar; Inventory masih kosong. Karakter mendapat warna sepatu (`Profil.sepatu`). Tahap 2 (adegan, 2026-11-28): jendela berlukisan kota kartun (`render/lukisan.ts`), pita jingga di dinding, mural "FTL GYM" dan poster "STRONGER ...", garis zona jingga di lantai 2 (menggantikan garis lintasan putih), bercak sinar matahari (`permukaan` jenis `cahaya`), tanaman daun lebar, dispenser air, rak dumbbell jingga dan biru, garis tepi lebih tipis berwarna navy, bayangan toon lebih lembut, dan ruang ganti sebagai latar pembuat karakter (`render/ruangGanti.ts`, karakter kini berdiri di z=19). Ukuran (dev, desktop): lobi 213 draw call dan 119 ribu segitiga; lantai 2 265 dan 167 ribu. Belum sedekat gambar acuan: tidak ada pencahayaan global, bloom, atau tekstur lukis halus; hasilnya lebih gelap dan lebih datar dari acuan. Sisa: variasi avatar (lebih banyak rambut, atasan, bawahan, sepatu), layar masuk bergaya baru, uji di HP.
Desain ulang alur dan komponen sesuai [DESAIN.md](DESAIN.md). Selesai bila seluruh alur dari daftar sampai latihan memakai gaya baru.

**[ ] Fase 9: Alasan balik (M)**
Misi harian, streak, kosmetik, edit karakter, foto sebelum dan sesudah.

**[ ] Fase 10: Pengerasan dan peluncuran (M)**
Uji beban dengan bot, perbaikan performa HP, kebijakan privasi, pemantauan, analitik.

## Ide konten per fase

Fase 1: dunia terbuka jadi gym tertutup. Fase 2: sebelum dan sesudah gaya membulat. Fase A: karakter kapsul jadi chibi. Fase 5: dua karakter bertemu. Fase 6: spotter di bench. Fase 7: gym yang hidup dengan NPC.

## Catatan kerja

- Setiap fase: `npm test` dan `npm run build` hijau sebelum dinyatakan selesai, lalu commit.
- Aturan `src/sim/` (tanpa DOM, tanpa `Math.random()`) tidak boleh pecah di fase mana pun.
