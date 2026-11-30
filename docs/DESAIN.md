# Desain

## Prinsip menu dan interaksi

- Satu tombol utama per layar, besar, mudah dijangkau jempol.
- Menu tidak menutup dunia. Panel sekunder berupa bottom sheet, bukan layar penuh.
- Semua gerak mengikuti pegas (squash and stretch). Hormati pengaturan "kurangi gerakan".
- Target sentuh minimal 48 px. Tidak ada modal yang memblokir tanpa jalan keluar.

Alur: Splash → masuk → buat karakter (putar 3D langsung) → pilih club (papan atau peta di lobi) → masuk gym. Di dalam gym HUD minimal; menu lewat tab bawah: Profil, Misi, Teman, Pengaturan.

Interaksi khas: tombol turun saat ditekan dan memantul saat dilepas; angka XP melayang dari karakter; confetti saat naik level; kartu muncul dengan pop kecil; emote dipilih lewat lingkaran cepat.

## Palet

Dipilih agar nyaman dan ceria tanpa neon.

| Peran | Warna | Hex |
|---|---|---|
| Tinta (garis dan teks) | ungu tua lembut | `#2B2250` |
| Permukaan | krem | `#FFF6E5` |
| Latar sekunder | lilac pucat | `#EDE6FF` |
| Aksi utama | mangga | `#FFB938` |
| Energi, peringatan lunak | koral | `#FF6B5E` |
| Berhasil, progres | mint | `#4FD6A5` |
| Info, cardio | langit | `#5BB8FF` |
| XP, level | anggur | `#7B57F2` |
| Teks sekunder | ungu abu | `#6B6190` |

Aturan: teks Tinta di atas semua warna aksen; putih hanya di atas Tinta atau Anggur. Jangan menaruh banyak warna aksen berdekatan dalam jumlah besar.

Palet interior dunia 3D ada di bagian berikutnya (bernuansa biru). Palet UI ini belum dipasang di kode; menu dan HUD masih memakai palet lama (`--gelap`, `--emas`) di `src/style.css`. Warna merek FTL yang wajib masuk belum diketahui (keputusan E).

## Palet interior (dunia 3D)

Acuannya foto lantai atas FTL Mampang (diberikan pemilik, 2026-11-28): dinding biru royal, rangka alat arang, lantai karet gelap bergaris putih, panel cahaya lavender, aksen jingga di pegangan, kaca jendela dengan garis vertikal biru, papan LED bertitik. Warnanya ada di `src/data/palet.ts` (`PALET`).

| Peran | Warna | Hex |
|---|---|---|
| Biru utama (dinding, jok, kaca) | biru royal | `#2D5BE3` |
| Biru tua (bayangan, bingkai) | | `#1F3FA8` |
| Biru muda, biru pucat | | `#9DB8FF`, `#DDE6FF` |
| Putih dinding dan garis lantai | | `#F2F5FF` |
| Rangka alat, balok | arang | `#2A2F3D` |
| Lantai karet | | `#30343F`, `#3A3F4C`, `#1E2129` |
| Aksen pegangan, roda gila | jingga | `#FF8A2E` |
| Cahaya lantai 2 | lavender | `#C4BFFF` |

Lobi berubin biru pucat, lounge berubin biru tua dengan sofa jingga dan biru, loker biru dan jingga. Cahaya sejuk (hemisfer `#EAF0FF`), supaya putih tidak terbakar.

Palet UI di atas (krem, mangga, koral, mint, anggur) tetap untuk menu dan HUD dan dikerjakan di Fase 8. Mangga dan jingga dunia sengaja dekat, supaya tombol aksi terasa satu keluarga dengan aksen alat.

## Huruf

Sejak 2026-11-30 (gaya Pebble): judul, tombol, label, dan teks pop memakai **Nunito 800-900**, isi memakai **Inter**; sebelumnya **Fredoka 700** (variabel CSS `--hud`, huruf prototipe pemilik; sempat Lilita One di Fase 8 tahap 3); isi memakai Plus Jakarta Sans; Bangers hanya untuk logo. Barlow Condensed miring dari 2026-11-28 tidak dipakai lagi di CSS (masih jadi cadangan huruf).

## Gaya HUD dan menu: kapsul berkilau

Acuan: gambar dari pemilik (2026-11-30). Hanya HUD dan menu; adegan 3D dan avatar tetap toon.

- Bingkai navy `--navy` (`#0E2A66`) tebal, dibuat dengan `box-shadow` berlapis (bingkai, cincin putih, bingkai lagi, bayangan jatuh `--bayang`), bukan `border`, supaya bentuk bulat tetap rapi.
- Isi: gradien dua nada dengan patahan di tengah, kilau putih di atas (`inset 0 2px 0`), dan gelap tipis di bawah (`inset 0 -3px 0`).
- Warna peran: biru untuk kekuatan, stamina, chat, kepala panel, dan tombol sudut; ungu untuk lemak, otot, dan daftar pemain; emas untuk aksi utama, emote, dan kunci prompt; hijau untuk online dan kabar baik; merah untuk energi dan peringatan.
- Teks putih di atas warna memakai bayangan navy 2 px; teks navy di atas putih atau emas.
- Ikon HUD berwarna tetap (`lengan`, `petir`, `nyala`, `jantung`, `obrol`, `senyum`, `grup` di `src/ui/ikon.ts`), bukan emoji, supaya sama di semua perangkat.
- **HP landscape adalah prioritas di HP** (keputusan pemilik 2026-11-30). Layar landscape pendek (tinggi sampai 540 px) punya blok sendiri di akhir `src/style.css`: HUD dipadatkan ke tepi atas (potret kecil, empat pil statistik satu baris tanpa label, tombol Inventory dan Settings di samping minimap), joystick, tombol PAKAI, dan tombol sosial di tepi bawah, menu sebagai panel samping (bukan lembar bawah), dan tombol LANJUT wizard di kiri bawah. Dicek di 740x360 dan 844x390.
- HP potret tetap bisa dimainkan (statistik kisi 2x2, tombol sudut di bawah minimap, penunjuk online di bawah, menu sebagai lembar bawah), dan pemain mendapat saran sekali per sesi untuk memutar HP.

## Bentuk dan grafis

- **Gaya Pebble Gym** (2026-11-30, panduan pemilik `docs/referensi/panduan_style_pebble_gym_3d.md` dan mockup `3d_chibi_gym_interior_studio.html`): rounded chibi-realistic. Yang diterapkan:
  - Bentuk: semua balok lewat `kotak()` membulat sampai 12 cm dengan 2 segmen (panduan menyarankan 4-5; 2 dipilih demi HP).
  - Bahan: angka panduan di tabel `SIFAT` (`render/bahan.ts`).
  - Cahaya: mode malam (lingkungan 0,34, bayangan lembut).
  - Karakter: mata berlapis (putih mata dan iris biru berlapis bening, pupil, dua titik kilau), serta kulit dan pakaian dengan sheen dan kekasaran per bagian.
  - HUD dan menu: pil kaca biru gelap dengan blur, Nunito dan Inter, serta gerak pegas.
  - Warna tetap dominan biru, dan suasana Mampang tetap gelap (pilihan pemilik).
  - Belum diterapkan: proporsi kepala 1:2,5, kelopak mata terpisah, hoodie dan headphone, lantai zona `ExtrudeGeometry`, sudut ruangan melengkung, dan jendela melengkung.

- **Nuansa gelap** (2026-11-30, FTL Mampang): ruangan redup dan suasana datang dari neon, lampu kristal, dan lampu ruangan berwarna. Cahaya umum (exposure 0,85, lingkungan 0,28, hemisfer 0,3, matahari 0,55) sengaja rendah; jangan dinaikkan supaya ruangan tidak terlihat terang.

- Sejak 2026-11-30, disesuaikan dengan prototipe pemilik `virtual_gym_3d_prototype.html` (tidak dikomit; disimpan pemilik di folder repo): angka cahaya dan renderer (exposure 1,12, lingkungan 0,55, hemisfer `#ddeeff`/`#2a2520` 0,65, matahari `#fff4e0` 1,45), warna dan sifat bahan (krom, baja gelap, plat karet, jok kulit sintetis, dinding biru `#1d4ed8`, list jingga `#f97316`, dinding atas krem `#e8e2d8`), matras karet bertekstur (warna, tonjolan, kekasaran) di lantai 2, plafon krem dengan panel LED hangat dan lampu `#ffe7c4`, karakter dengan putih mata, iris, kilau, hidung, bibir, kekasaran per bagian, dan bayangan kontak. Huruf HUD Fredoka 700. Gaya umum: PBR lembut seperti mainan. `MeshStandardMaterial` lewat `bahan()`, cahaya isi dari lingkungan ruangan, matahari hangat dengan bayangan halus, tone mapping ACES (exposure 0,92), tanpa garis tepi. Rangka alat berkrom (`PALET.krom`), dinding atas krem (`PALET.krem`), lantai karet kasar. Mata avatar lebih kecil dan mengilap dengan titik kilau. Sebelumnya: cel-shaded toon dengan gradien 4 tingkat dan garis tepi inverted hull (masih bisa dinyalakan lewat `GARIS_TEPI`).
- HP: resolusi dibatasi 1,5x dan peta bayangan 1024 supaya PBR tetap ringan.
- Benda yang disentuh pemain membulat: `kotak()` di `render/bahan.ts` memakai `RoundedBoxGeometry` (1 segmen, radius sampai 7 cm) dan membagi geometri per ukuran. Balok di atas 8 m (dinding, lantai) tetap tajam.
- Tidak memakai hitam murni.

## Avatar: chibi realistis

Bukan kapsul. Kesan kapsul datang dari bentuk seragam, jadi perbaikannya ada pada siluet:

- Kepala sekitar 1/3 tinggi badan, dengan rahang dan pipi, bukan bola.
- Leher dan bahu jelas, torso berpinggang.
- Lengan dan kaki meruncing (paha lebih besar dari betis), bukan tabung.
- Tangan berjempol, sepatu berbentuk.
- Wajah berupa tekstur datar: mata besar dengan kilau, alis, mulut kecil. Mulut berganti ekspresi (senyum, berusaha saat mengangkat, kaget).
- Rambut berupa gumpalan yang dipahat.
- Satu tubuh netral dulu. Variasi lewat bentuk tubuh, rambut, baju.
- Topologi tetap, supaya `lemak` dan `otot` menjadi morph target.

Batas: tahap pertama dibuat dari kode dan sengaja seadanya. Setelah Blender tersedia, model glTF menggantikan isi `buatAvatar` tanpa mengubah antarmuka.
