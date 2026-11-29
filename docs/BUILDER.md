# Club builder

Editor layout club dari atas, per lantai. Buka `/builder.html` (lokal: `npm run dev` lalu `http://localhost:5173/builder.html`; produksi: `https://gym-world.gym-world.workers.dev/builder.html`).

Builder mengedit denah mentah, yaitu JSON yang sama dengan `src/data/club/*.json`. Ia tidak menulis ke server atau repo. Hasilnya diekspor sebagai berkas, lalu dimasukkan ke repo.

## Alur menambah club

1. **Baru**: salin FTL Mampang, atau mulai dari gedung kosong (24 x 18 m, dua lantai, satu FO).
2. Atur di peta:
   - Klik palet di kiri untuk menaruh alat, perabot, sekat, lantai, papan, lampu, atau garis neon. Benda muncul di tengah lantai yang sedang dibuka.
   - Seret untuk memindah. Posisi menempel kisi 0,25 m; tahan Alt untuk 0,05 m.
   - Tombol: R memutar 90° (Shift+R 15°), Del menghapus, Ctrl+D menggandakan, panah menggeser, 1 dan 2 mengganti lantai, Ctrl+Z mengurungkan.
   - Garis neon: pilih garisnya, seret titik-titiknya, tambah titik lewat panel kanan, dan Del menghapus titik terpilih.
3. Ubah angka dan teks di panel kanan. Data club (id, nama, ukuran gedung, titik lahir) muncul saat tidak ada benda yang dipilih. Plafon, gaya dinding, fasad, NPC, dan gerbang diubah lewat **Edit JSON**.
4. Perhatikan **Pemeriksaan**. Isinya galat skema, aturan denah (`periksaDenah`: benda di luar gedung, alat bertumpuk, spawn tertutup), dan jangkauan jalan: kaki tangga dan setiap alat harus bisa dicapai dari pintu. Pemeriksaan ini memakai peta navigasi NPC (`src/sim/periksaClub.ts`), dan alat yang bermasalah diberi garis merah. Status di kanan atas harus **Siap dipakai**.
5. **Coba jalan**: membuka game di tab baru dengan `?coba=1`. Game memakai draf ini dan multiplayer mati, karena server ruang hanya mengenal club yang sudah di-deploy.
6. **Ekspor JSON**: unduh `<id>.json`, taruh di `src/data/club/`, daftarkan di `src/data/club.ts` (impor lalu `bangunClub(...)` di `CLUB`), jalankan `npm test`, lalu push. Server ruang ikut memakai daftar yang sama setelah deploy.

Draf tersimpan otomatis di perangkat (localStorage `gw-builder-denah`), jadi menutup tab tidak menghilangkan pekerjaan. Draf ini hanya ada di browser yang dipakai.

## Batasan

- Gedung tetap kotak dua lantai dengan satu tangga menempel di dinding utara. Gedung berbentuk L atau tiga lantai butuh perluasan skema.
- Tidak ada pratinjau 3D di dalam builder. Gunakan Coba jalan.
- Belum ada penyimpanan bersama. Club baru tetap masuk lewat repo dan deploy (tahap 2: tabel `club` di Supabase, hanya admin yang menulis, dimuat klien dan server tanpa deploy).
- Halaman builder bisa dibuka siapa saja, tetapi hanya mengedit draf lokal dan tidak mengubah apa pun di server.
