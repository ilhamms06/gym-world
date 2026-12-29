# Catatan untuk Claude Code

Gym virtual 3D bergaya dunia terbuka, multiplayer, di dalam gedung club yang meniru FTL nyata. Three.js + TypeScript + Vite.

## Arah proyek

Baca `docs/README.md` dulu. Ringkasnya:

- Dunia hanya interior gym: pemain tidak bisa keluar dan tidak bisa melihat keluar. Kota, jalan, pohon, taman, dan club `taman` dan `ftl-gym` sudah dihapus (Fase 1); di luar gedung hanya panggung dan langit polos. Jangan menambahkan elemen luar ruang kembali.
- Gaya membulat, bukan kotak. Avatar chibi realistis, bukan kapsul.
- Multiplayer: Cloudflare Durable Objects (ruang) + Supabase (auth dan data). Server memutuskan klaim alat dan, untuk pemain akun, XP, stat, dan tubuh.
- Rencana fase dan statusnya ada di `docs/RENCANA.md`; keputusan dan pertanyaan terbuka di `docs/KEPUTUSAN.md`. Perbarui keduanya saat fase selesai atau keputusan berubah.
- Bagian di bawah menjelaskan kode yang ada sekarang, bukan target akhir.

## Perintah

    npm install
    npm run dev       # server pengembangan
    npm run build     # tsc --noEmit lalu build ke dist/
    npm test          # uji aturan latihan
    npm run deploy:server / deploy:klien   # manual; biasanya otomatis lewat GitHub Actions (docs/DEPLOY.md)

Jalankan `npm run build` dan `npm test` sebelum menyatakan pekerjaan selesai.

## Aturan

1. `src/sim/` tidak boleh mengimpor three, DOM, atau `src/render/` dan `src/ui/`. Jangan pakai `Math.random()` di sana.
2. Jenis alat didefinisikan sekali di `src/data/alat.ts` (`KATALOG_ALAT`); penempatannya ada di denah club. Menambah jenis alat = tambah di `JENIS_ALAT` dan katalog, model di `src/render/alat.ts` (bagian yang bergerak didaftarkan dengan `gerak()`), tempat berdiri di `TEMPAT` (`src/main.ts`), dan pose di `POSE_ALAT` (`src/render/gerakan.ts`). Menambah alat di club = satu baris di `alat` pada berkas denah.
3. Konvensi model: depan = +Z, titik asal di lantai. `rot` pada data alat = putaran model dan dipakai menghitung titik berdiri pemain.
4. Kalau bentuk `Pemain` berubah, tambahkan cabang di `migrasi()` (`src/sim/save.ts`) dan naikkan `VERSI_SIMPANAN`.
5. Bahasa Indonesia untuk nama variabel dan komentar; komentar hanya menjelaskan kenapa.

## Gaya grafis

PBR lembut seperti mainan (sejak 2026-11-30, mengikuti gambar acuan pemilik): semua bahan lewat `bahan()`/`toon()` di `src/render/bahan.ts` (`MeshStandardMaterial`; kekasaran dan kelogaman per warna palet di tabel `SIFAT`, boleh ditimpa pemanggil). Cahaya: lingkungan ruangan (PMREM dari `RoomEnvironment`, dipasang di `main.ts`), hemisfer hangat, matahari dengan bayangan halus, tone mapping ACES. Garis tepi `garis()` (`src/render/garis.ts`) dimatikan lewat `GARIS_TEPI = false`; panggilannya dibiarkan supaya gaya toon bisa dinyalakan lagi. Jangan membuat material langsung dengan `new THREE.Mesh...Material` untuk benda dunia; lewat `bahan()` supaya penggabungan per bahan tetap jalan.

Tekstur: `render/tekstur.ts` membangkitkan peta warna, normal, dan kekasaran per jenis permukaan (`plester`, `kulit`, `karet`, `cat`, `kayu`, `kain`, `ulir`) tanpa berkas gambar. Pilih lewat argumen keempat `bahan()` atau kolom `tekstur` di `SIFAT`; rangka logam setengah matte otomatis `cat`. UV-nya proyeksi kotak dalam meter, dipasang `gabungStatis` dan `petakanUV` (dipanggil di akhir `buatDunia`), jadi UV bawaan bentuk diabaikan. Relief selalu normal map, bukan `bumpMap`: `normalDariTinggi` membuatnya dari peta tinggi; material yang punya gambar kanvas sendiri (lantai, matras, rambut) memakai `reliefGambar(map, kuat)` supaya alurnya sejajar dengan gambar, dan ubin memakai `reliefUbin`. Pakaian avatar dipetakan triplanar di shader `bahanAvatar` dari satu `DataArrayTexture` (anyaman per slot dan lipatan kain); lipatan menguat di pinggang, siku, dan lutut lewat bobot tulang kedua, jadi urutan bobot di `tulang.ts` jangan diubah. Anyaman memudar dari jauh supaya tidak moire dan dimatikan di HP. Ujinya `test/tekstur.test.ts`.

Partikel (`render/efek.ts`): semua partikel sesaat hidup di satu `Kolam` berukuran tetap dan digambar satu draw call (kuad instanced, satu atlas); jangan membuat `Sprite` per partikel. `efek.ikuti(avatar, dt, pose, lantai)` dipanggil setelah `animasiAvatar` untuk pemain sendiri dan pemain lain: debu langkah lari dari fase kaki (`nomorLangkah`, harus cocok dengan `ayun()`), kapur, dan keringat. Kejadian lain dipanggil dari `main.ts` (`kilauTangan`, `aura`, `konfeti`, `mendarat`). Ujinya `test/efek.test.ts`.

Motion blur (`render/buram.ts`, `PassBuram`, antara `RenderPass` dan bloom): benda diam mengabur dari kedalaman dan gerak kamera; benda yang bergerak sendiri harus masuk `buram.sasaran` tiap bingkai (`main.ts`, `Kerumunan.bergerak`), kalau tidak ia dianggap diam dan kaburnya salah, termasuk sprite yang mengikuti pemain (sprite di daftar itu selalu tajam supaya terbaca). Hanya aktif di mode `main`, mati di HP dan saat sistem meminta gerak dikurangi. Lampu yang ditambahkan setelah pass dibuat harus ikut lapis 2.

## Peta folder

    src/data/    katalog alat dan perabot, palet, denah club (data/club/*.json)
    src/sim/     keadaan pemain, aturan latihan, simpanan, skema denah dan tabrakan (murni)
    src/render/  dunia, builder gedung dari denah, model alat dan perabot, avatar, bahan
    src/ui/      HUD, peta mini, masukan (keyboard, joystick, kamera)

## Belum dikerjakan

Lihat `docs/RENCANA.md`. Singkatnya: dunia interior saja, gaya membulat, denah berbasis data, avatar chibi, backend, multiplayer, interaksi sosial, NPC PT dan MANAGER, desain menu baru. Suara dan mode manajemen gym sengaja ditunda.

## Gerak karakter

Avatar adalah `SkinnedMesh` (badan, dua lengan, dua kaki) yang berbagi satu `Skeleton` 20 tulang. Nama, letak, dan bobot kulit tulang ada di `render/tulang.ts`; bagian pakaian baru di `avatar.ts` ikut bobot rakitannya, atau diberi `bobot` sendiri (misalnya `kaku('kepala')`). Siku dan lutut punya tulang tengah yang berputar setengah tekukan supaya sendi tidak mengempis. Morph hanya untuk lemak dan otot. `render/gerakan.ts`: tiap bingkai pose dihitung sebagai `Rangka` (pinggul, punggung, putaran tiap sendi) lalu `terapkanRangka` memutar tulang; peralihan pose diperhalus 0,3 detik, sesudah itu tulang mengikuti sasaran tepat. Yang harus menyentuh sesuatu (lantai, pedal, setang, gagang, palang) memakai IK dua ruas 3D (`ikDuaRuas`, `kakiKe`, `lenganKe`); isi `pitch` dan `punggung` sebelum memanggilnya. Bagian alat yang mengikuti tubuh (palang bench dan smith, gagang kabel) dibaca dari posisi tangan (`susul`). Avatar yang dibuang harus lewat `buangAvatar`. Ujinya `test/rangka.test.ts`. Pose dinamai sama dengan jenis alat. Bagian alat yang bergerak ada di `userData.gerak` grup alat dan dikumpulkan di `dunia.bagianAlat`; `pulihkanBagian` mengembalikannya setelah latihan. Satuan avatar = model (grup diskalakan 0,85); angka dalam meter diubah dengan `M()`. Di pengembangan, `__ftl.pakaiAlat('bench1')` memulai latihan tanpa batas waktu.

## Club builder

`builder.html` + `src/builder/` (lihat `docs/BUILDER.md`): editor denah mentah dari atas. Pemeriksaannya `src/sim/periksaClub.ts` (skema, `periksaDenah`, jangkauan dari pintu ke tangga dan tiap alat lewat peta navigasi NPC); kalau menambah aturan denah, tambahkan di sana supaya builder dan uji sama-sama menangkapnya. Kalau menambah field ke `SkemaDenah`, beri `bawaan()` di builder untuk jenis baru. Game membaca draf builder hanya dengan `?coba=1` (multiplayer mati).

## Multiplayer

Server di `server/` (Cloudflare Worker + Durable Objects, lihat `docs/MULTIPLAYER.md`); klien di `src/net/ruang.ts` dan `src/render/kerumunan.ts`. Chat dan emote: server menyaring dan menentukan siapa yang mendengar (`sim/saring.ts`, `dalamJangkauan`); blokir ditegakkan di penerima (`net/sosial.ts`), jangan dipindah ke klien pengirim. NPC pengisi (`sim/npc.ts`, dipasang di `ruang.ts`) adalah pemain tiruan milik server: jangan menghitungnya sebagai pemain (online, blokir, lapor) dan jangan beri hadiah apa pun karena mereka. Antre dan spotter diputuskan server (`ruang.ts`); angka keseimbangannya di `src/data/sosial.ts`, dan hadiah spotter harus tetap lebih murah per energi daripada mengangkat (ada ujinya). Pesan dan aturan (pemeriksaan gerak, klaim alat, tempat berdiri) ada di `src/sim/protokol.ts` dan `src/sim/tempat.ts` dan dipakai kedua sisi: tetap murni, dan jangan mengimpor `sim/save.ts` dari kode yang dipakai server (ia memakai `localStorage`; migrasi murni ada di `sim/migrasi.ts`). Server tidak percaya klien: semua pesan lewat `SkemaPesanKlien`. Mengubah urutan `POSE_KODE` merusak siaran. Progres akun hanya ditulis server (`server/src/progres.ts`, kunci `SUPABASE_SERVICE_KEY`); klien tidak boleh menulis `progres` atau `log_latihan` (haknya dicabut migrasi), dan aturan hadiah tinggal di `sim/state.ts` supaya klien dan server tidak berbeda. Kunci service jangan pernah masuk klien, `VITE_*`, atau repo, dan jangan ditempel di chat. `npm run dev:server` untuk menjalankan, `npm run test:server` untuk uji tamu (server harus jalan), `npm run test:progres` untuk uji progres akun (menyalakan sendiri Supabase palsu dan server uji), `npm run build` memeriksa tipe klien dan server.

## Tampilan dan UI

Acuan visual ada di `docs/referensi/` (HUD, pilih club, buat karakter). Gaya UI di `src/style.css` (token `--tinta`, `--biru`, `--jingga`; judul Barlow Condensed miring). Ikon SVG buatan sendiri di `ui/ikon.ts` (`[data-ikon]` di HTML diisi `pasangIkon()`). Potret kepala (HUD, dialog, thumbnail pilihan rambut) dirender dari model 3D oleh `render/potret3d.ts` dengan renderer kecil sendiri. Gambar kanvas (jendela kota, mural, poster) di `render/lukisan.ts`; latar pembuat karakter di `render/ruangGanti.ts` (hanya tampil di mode `karakter`). Wizard karakter dan pilih club ada di `ui/layar.ts`; pratinjau club diambil dari adegan sendiri (`ambilPratinjau` di `main.ts`).

## Akun online (Supabase)

Migrasi di `supabase/migrations/`; panduan di `docs/SUPABASE.md`. Klien memegang hanya anon key; keamanan ada di RLS (diuji di `test/rls.test.ts` dengan PGlite). Jangan menambah tabel tanpa RLS dan uji.
Lapisan `src/net/`: `supabase.ts` (klien dimuat malas, `cloudAktif` dari env), `akun.ts` (tautan email, Google, sesi), `cloud.ts` (baca dan tulis, semua hasil lewat skema di `sim/sinkron.ts`). Aturan siapa menang saat masuk ada di `pilihProgres` (murni). Tanpa `VITE_SUPABASE_*` permainan berjalan lokal.
Orkestrasi akun (`mulaiSesi`, `kosongkanLokal`) ada di `main.ts`. Keluar dari akun mengosongkan data lokal. Klien hanya membaca progres dari cloud; server ruang yang menulisnya, dan progres resmi tiba lewat pesan `masuk` dan `selesaiOk` (`otoritasServer` di `main.ts`).

## Alur MVP

Mode di `main.ts`: `daftar` -> `karakter` -> `club` -> `main`. Layar menu ada di `ui/layar.ts` (DOM di atas kanvas, teks pemain lewat `textContent`).
Akun masih lokal (`Akun` di `sim/profil.ts`, tanpa kata sandi); nanti diganti Supabase tanpa menyentuh sim.
Tubuh: `Pemain.lemak` dan `Pemain.otot` (0..1) bergerak lewat `selesaiPakai` dan `metabolisme`; angkanya di `data/tubuh.ts`.
Otot dibatasi level (`batasOtot`). Avatar membaca keduanya lewat `terapkanTubuh`. Club ada di `data/club.ts`.
Simpanan v2: `{p, profil, akun, club}`; v1 dimigrasi di `migrasi()`.

## Denah club dan gedung

Satu club = satu berkas di `src/data/club/` (sekarang `ftl-mampang.json`), didaftarkan di `data/club.ts`. Bentuknya didefinisikan skema zod di `sim/denah.ts` (`SkemaDenah`, versi 1): gedung (setengah lebar, tinggi lantai, pintu, tangga), spawn, permukaan lantai, dinding dalam, gerbang Face ID, perabot, alat, papan, lampu, NPC. Warna ditulis nama palet (`"biru"`) atau `#RRGGBB`. `muatDenah()` memvalidasi skema lalu `periksaDenah()` memeriksa logika (benda di dalam gedung, tidak di lubang tangga, alat tidak bertumpuk, spawn bebas tabrakan, tangga menempel dinding utara) dan melempar galat yang menyebut bagian yang salah.
Koordinat: meter, asal di tengah gedung (= asal dunia), depan = +Z. Lantai 2 memakai `lantai: 1`; ketinggian di `sim/lantai.ts` (semua fungsinya menerima `Gedung`).
Tabrakan dibuat dari denah oleh `tabrakDari()` (sim); `Tabrak.lantai` memisahkan lantai, `Tabrak.mati` dipakai gerbang. Pintu depan tertutup dan bertabrakan; pemain tidak bisa keluar.
Menambah perabot baru: tambah jenis di `data/perabot.ts` (ukuran tabrakan) dan model di `render/perabot.ts`. Menambah club baru: salin berkas denah, ubah, daftarkan di `CLUB`; ganti club saat bermain = simpan pilihan lalu muat ulang halaman (dunia dibangun untuk satu club).
`render/denah.ts` membangun gedung: lantai 1 di `akar`, lantai 2 di `g2`, atap di `atap`. Tembok luar berporos di kaki dan turun ke lantai (skala Y) saat membelakangi kamera; kaca jendela bercat dan tidak tembus pandang. Setelah dirakit, `gabungStatis()` (`render/gabung.ts`) menggabungkan mesh statis berbahan sama jadi satu draw call; tebal garis tepi tiap bagian disimpan di atribut `tebal` dan dibaca bahan garis gabungan (`render/garis.ts`). Tandai `userData.dinamis` pada mesh yang berubah saat berjalan, atau `mandiri()` pada grup yang digerakkan sendiri, supaya tidak ikut digabung.
Gate terkunci sampai Face ID; `masuk` direset tiap masuk mode main. NPC ada di denah (`npc`); dialog di `ui/dialog.ts`.
