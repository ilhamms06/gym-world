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

Interior gym: lantai kayu hangat `#E8C9A0`, ubin mint pucat `#CFEFE6`, dinding krem atau persik, badan alat memakai warna aksen dengan abu gelap, tanpa hitam murni. Latar jendela gradasi `#BFE6FF` ke `#FFE9C7`.

Palet UI ini belum dipasang di kode; menu dan HUD masih memakai palet lama (`--gelap`, `--emas`) di `src/style.css`. Warna merek FTL yang wajib masuk belum diketahui (keputusan E).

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

Fredoka untuk judul, Nunito untuk isi. Bangers hanya untuk teks pop seperti "+XP!". Sekarang masih Bangers dan Barlow Condensed miring.

## Bentuk dan grafis

- Cel-shaded kartun tetap: `MeshToonMaterial` dengan gradien 4 tingkat dan outline inverted hull.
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
