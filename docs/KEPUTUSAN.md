# Keputusan

Format: keputusan, alasan, dampak. Perubahan dicatat sebagai baris baru di bagian "Riwayat".

## Sudah diputuskan

| # | Keputusan | Alasan |
|---|---|---|
| 1 | Lanjutkan proyek `ftl-world`, bongkar hanya lapisan dunia (render). Tidak mulai dari nol. | `sim/`, simpanan, alur UI, interaksi, dan uji sudah benar dan dibutuhkan multiplayer. Yang salah arah hanya dunia terbuka luar ruang. |
| 2 | Dunia hanya interior gym. Tidak bisa keluar, tidak bisa melihat keluar. | Tujuan produk: gym virtual di tempat familiar. Juga menghemat performa besar. |
| 3 | Dinding dekat kamera memudar (dollhouse) dengan latar polos di baliknya. | Kamera orang ketiga di ruang sempit tidak nyaman kalau harus bertabrakan dengan dinding. |
| 4 | Bentuk membulat: `RoundedBoxGeometry` dengan cache per ukuran. Dinding dan lantai tetap rata. | Permintaan gaya "tidak kotak-kotak". Biaya segitiga dijaga dengan cache dan segmen 2 sampai 3. |
| 5 | Multiplayer dengan satu instance per club, sekitar 20 pemain. | Lebih dari itu berat di HP dan terlalu padat untuk interaksi wajar. |
| 6 | Tanpa server sendiri: Cloudflare Pages (klien) + Supabase (auth dan database) + Cloudflare Durable Objects (ruang realtime). | Pemilik hanya punya domain. Serverless tidak butuh perawatan mesin. |
| 7 | Server memutuskan klaim alat, XP, dan filter chat. Klien memegang posisinya sendiri. | Cegah kecurangan tanpa fisika penuh di server. |
| 8 | `packages/sim` dipakai bersama klien dan server. | Aturan XP, energi, dan tubuh tidak ditulis dua kali. |
| 9 | Denah club berbasis data (JSON + zod), sudah berjalan. Struktur bangunan nyata dari glTF bila ada Blender. | Menambah club cukup satu berkas data. |
| 10 | Avatar chibi realistis, bukan kapsul. Dibuat dari kode dulu, bentuk seadanya. Diganti glTF buatan seniman setelah Blender tersedia. | Pemilik belum punya Blender dan tidak punya gambar acuan. Antarmuka avatar dijaga tetap supaya bisa diganti. |
| 11 | Tubuh dibentuk lewat morph target `lemak` dan `otot` (0..1). | Cocok dengan model data yang sudah ada dan data jaringan tetap kecil. |
| 12 | Palet UI dan huruf mengikuti [DESAIN.md](DESAIN.md). | Dipilih untuk kenyamanan mata; pemilik belum punya palet. |
| 13 | Rekaman video konten ditunda. | Fokus pengerjaan dulu. |
| 14 | Interior dunia bernuansa biru mengikuti foto lantai atas FTL Mampang (`PALET`); palet krem, mangga, koral tetap untuk UI. | Pemilik memberi foto acuan dan meminta nuansa biru. Dunia meniru tempat nyata. |

## Masih terbuka

| # | Pertanyaan | Dibutuhkan di |
|---|---|---|
| A | Nama tampil: nama samaran dipakai sementara (nama asli tidak disimpan). Tetap terbuka kalau FTL ingin nama asli member. | Fase 4 |
| B | Apakah akun game terhubung ke akun aplikasi FTL Gym yang nyata (misalnya check-in nyata memberi XP)? Belum terhubung; akun game berdiri sendiri. | setelah MVP |
| C | Registrar dan akses DNS domain. | Fase 5 |
| E | Kode warna merek FTL yang tepat (logo, UI)? Dunia sudah biru dari foto. | Fase 8 |
| F | Satu tipe tubuh atau pria dan wanita? Rekomendasi: satu tubuh netral dulu. | Fase A |

## Riwayat

- 2026-11-28: Fase 5. Server ruang ditaruh di `server/` (mengimpor `../src` langsung) dan struktur monorepo penuh ditunda: belum ada alasan memisahkan paket selama satu klien dan satu server. Tamu hanya boleh masuk ruang di pengembangan (`IZINKAN_TAMU`). XP berotoritas server dijadikan tahap berikutnya, bukan bagian pertama.
- 2026-11-29: Fase 5 tahap 2. XP, level, stat, energi, dan tubuh pemain akun dihitung dan ditulis server ruang dengan kunci service (aturan yang sama dari `sim/state.ts`). Hak tulis klien atas `progres` dan `log_latihan` dicabut. Alasan: tanpa itu level 999 cukup satu panggilan API. Akibat yang diterima: progres tamu tidak ikut naik ke akun; latihan saat server tidak terjangkau tidak masuk akun; server produksi tanpa kunci service menolak pemain akun daripada percaya klien. Akun terbuka di dua ruang ditangani kunci revisi (`rev`), bukan kunci global.
- 2026-11-29: server ruang dipasang di Cloudflare pakai subdomain workers.dev dulu; domain sendiri dan hosting klien menyusul. `ORIGIN_DIIZINKAN` diisi alamat klien setelah klien dihosting (lihat entri berikut).
- 2026-11-28: nama game ditetapkan Gym World (dari pemilik). "FTL" tetap menjadi merek club (FTL Mampang, mural FTL GYM, logo di kaos), bukan nama game. Folder repo masih `ftl-world`.
- 2026-11-28: Fase 4. Pertanyaan A dijawab sementara dengan nama samaran (pilihan paling ramah privasi dan mudah dilonggarkan); B ditunda karena tidak menghalangi. Login: tautan email tanpa kata sandi plus Google. Supabase dimuat malas.
- 2026-11-28: keputusan 9 terpenuhi (Fase 3). Dipilih: satu club aktif per muatan halaman, ganti club = muat ulang; mesh statis digabung per bahan.
- 2026-11-28: keputusan 14 ditambahkan; pertanyaan E (warna merek) dijawab sebagian: nuansa biru dari foto Mampang. Warna logo FTL yang tepat belum diketahui.
- 2026-11-28: pertanyaan D dijawab lewat tindakan: `taman` dihapus, `ftl-gym` dihapus sampai ada denah asli; pendekatan dollhouse dipakai (dinding turun ke lantai).
- 2026-11-28: dokumen dibuat dari diskusi perencanaan MVP.
- 2026-11-29: hosting klien memakai Worker static assets (bukan Cloudflare Pages) dan deploy lewat GitHub Actions (repo `ilhamms06/gym-world`): uji lulus dulu, lalu server, lalu klien. Alasan: Pages sedang digabung ke Workers dan jalur Pages baru menolak Vite 5; satu alat untuk dua bagian. Migrasi database tetap manual. `ORIGIN_DIIZINKAN` mendukung pola `*` untuk alamat preview. Rincian di [DEPLOY.md](DEPLOY.md).
- 2026-11-29: Fase 6 dimulai dengan emote dan chat berjarak dekat. Penyaring dan pembatas laju di server (klien tidak dipercaya). Blokir ditegakkan di sisi penerima dan disimpan di tabel `blokir` yang sudah ada, supaya tidak butuh migrasi dan tidak bisa diakali pemain yang diblokir. Tamu bisa memblokir selama sesi tapi tidak bisa melapor. Antre dan spotter ditunda ke tahap 2.
- 2026-11-30: Fase 6 tahap 2. Antrean memberi alat yang baru lepas kepada pemain pertama selama 12 detik (dicadangkan, bukan otomatis dipakai) supaya pemain yang menjauh tidak menahan alat. Spotter hanya di bench; hadiahnya bergantung pada waktu hadir (separuh durasi) dan memakan energi, supaya tidak jadi cara menimbun XP. Semua angkanya di `src/data/sosial.ts`.
- 2026-11-30: Fase 7 dimulai dengan NPC member pengisi yang dijalankan server sebagai pemain tiruan (bukan animasi di klien), supaya semua pemain melihat hal yang sama dan NPC memakai klaim, antrean, dan siaran yang sudah ada. NPC mengalah kepada pemain sungguhan (jumlahnya turun saat pemain bertambah, tidak menyentuh alat yang diantre) dan tidak dihitung online. Spotter untuk NPC ditolak supaya tidak jadi sumber XP gratis. MVP hanya butuh NPC pengisi dan FO; PT dengan misi harian ditunda ke beta.
- 2026-11-30: Fase 8 tahap 3 mengikuti gambar acuan baru dari pemilik: HUD dan menu bergaya kapsul berkilau dengan Lilita One. Adegan 3D dan avatar sengaja tetap toon (pilihan pemilik) supaya performa di HP tidak terganggu dan perombakan Fase 2 tidak terulang. Tata letak dirancang untuk desktop dulu, HP menyesuaikan.
- 2026-11-30: di HP, landscape jadi prioritas. Potret tetap didukung tetapi dianggap kelas dua: pemain disarankan memutar HP. Ukuran acuan landscape 844x390 dan 740x360.
- 2026-11-30: gaya dunia 3D dan karakter diganti dari toon bergaris tepi ke PBR lembut seperti mainan, atas permintaan pemilik dengan gambar acuan. Semua bahan lewat satu pabrik, jadi peralihannya kecil dan bisa dibalik (`GARIS_TEPI`, isi `bahan()`). Risiko yang diterima: shading lebih berat di HP; diimbangi resolusi 1,5x dan peta bayangan 1024 di HP. Belum diukur di HP sungguhan.
- 2026-11-30: pemilik memberi prototipe `virtual_gym_3d_prototype.html` sebagai acuan gaya. Angka cahaya, bahan, matras, plafon, wajah karakter, dan huruf Fredoka diambil dari sana; strukturnya tidak (prototipe satu adegan dengan alat dan karakter dari primitif, game memakai denah data, avatar bermorph, dan alat bergabung per bahan). Berkas prototipe tidak dikomit.
- 2026-11-30: FTL Mampang didesain ulang mengikuti foto FTL Ultra Mampang dari pemilik: lantai gym gelap (plafon gelap dengan panel cermin, garis neon biru dan merah, alat besi hitam seperti Shua, lorong beton untuk deret treadmill), lobi berpanel putih dengan karpet abu, booth merah-krem, bonsai, neon BOYS dan GIRLS, tangga gelap berpagar kaca dan LED dengan lampu kristal di lubangnya, serta fasad perak dengan aksen biru dan papan FTL ULTRA bergaris merah. Kolam renang di foto tidak dibuat karena dunia hanya interior. Neon diberi bloom di desktop saja (HP tanpa bloom demi performa). Semua lewat data denah (neon, plafon, gayaDinding, fasad, perabot baru) supaya club lain bisa memakai bagian yang sama.
- 2026-11-30: FTL Mampang bernuansa gelap (permintaan pemilik): exposure 0,85, lingkungan 0,28, cahaya langit dan matahari lemah kebiruan, langit senja gelap, jendela diredupkan, lampu ruangan ungu-pink di lobi dan biru di gym, lantai lobi abu gelap, tanpa bercak sinar matahari. Ambang bloom turun ke 1,6 supaya neon yang jadi sumber suasana. Jangan menerangkan ruangan lagi tanpa persetujuan pemilik.
- 2026-11-30: club builder tahap 1 dibuat sebagai halaman terpisah (`builder.html`) yang mengedit denah mentah dan mengekspor JSON, bukan editor yang menulis ke server. Alasannya, denah sudah berbasis data dan diperiksa skema, jadi editor cukup jadi antarmuka di atasnya. Club baru tetap lewat repo dan deploy supaya server dan klien memakai denah yang sama. Penyimpanan bersama di Supabase ditunda ke tahap 2.
- 2026-11-30: masuk tanpa hambatan. Pemain baru langsung main dengan akun anonim Supabase (bukan tamu lokal), lalu boleh menyimpannya ke Google atau email kapan saja. Pemain lama masuk dengan Google atau kode 6 digit dari email; tautan email ditinggalkan karena tidak kembali ke PWA terpasang. Akun anonim tidak boleh melapor (RLS). Captcha Turnstile disiapkan, tetapi baru aktif kalau kuncinya diisi.
- 2026-11-30: gaya Pebble Gym dari panduan dan mockup pemilik diterapkan (bentuk membulat, bahan PBR, mata berlapis, HUD pil kaca, Nunito dan Inter). Warna tetap dominan biru, dan suasana memakai mode malam panduan supaya FTL Mampang tetap gelap. Exposure tidak dinaikkan ke 1,24 seperti mode malam panduan, karena di adegan ini hasilnya terlalu terang dibanding keputusan nuansa gelap.

## 2026-11-30 — Gaya Pebble Studio dan map Main Studio

Acuan: prototipe pemilik `gymworld_new_ui_mechanic.html` (tidak di-commit).

- **Alat** ditulis ulang dengan bahasa bentuk prototipe (rangka kapsul slate, dek putih lembut, pegangan tabung melengkung,
  pelat beban tebal bertepi torus). Ukuran, tinggi permukaan, dan titik bagian bergerak sengaja tetap, karena pose di
  `gerakan.ts` dan `sim/tempat.ts` bergantung padanya. Smith machine kini berwujud power cage prototipe.
- **Avatar**: kepala diperbesar 1,25x di sekitar pangkal leher (rasio mendekati 1 : 2,5), mata berlapis lebih besar,
  ahoge, gaya baju baru `hoodie` (dengan headphone LED), dan sol gelembung putih. Rangka dan panjang ruas tidak diubah.
- **Map Main Studio** (`data/club/main-studio.json`): denah memakai `gaya: "studio"` dan `gedung.satuLantai`. Arsitektur
  (jendela lengkung, cermin pil, cove plafon, papan nama) dibangun `render/studio.ts`; isi ruangan tetap dari data
  sehingga server, NPC, dan builder memakai tabrakan yang sama. Gerbang kini opsional; tanpa gerbang pemain langsung masuk.
  Tangga tetap ada di data (bentuk skema sama) tetapi tidak dibangun dan tidak dipakai navigasi.
- Di HP, segmen sudut bulat, kapsul, dan tabung diturunkan supaya jumlah segitiga tetap masuk akal.
- 2026-11-30: mekanik Pebble Studio. Latihan tidak lagi berdurasi tetap: tiap alat punya mini-game (kardio = pace bar, beban = timing bar, yoga = tahan napas, sofa = isi energi) dan hadiah diberikan per rep atau tick dengan aturan `sim/latihan.ts`, yang dijalankan klien (umpan balik seketika) dan server (angka resmi). Nilai ketukan dihitung klien karena server tidak melihat layar; server membatasi laju per jenis dan energi membayar tiap rep, jadi menipu nilai paling banter memberi hadiah "sempurna" sebanyak energi yang ada. Progres akun dipegang di memori server dan ditulis tiap 15 detik, saat keluar alat, dan saat putus; bentrok dengan ruang lain digabung berdasarkan selisih (`gabungProgres`). Koin, kalori, XP per kategori, target harian (berganti tengah malam WIB), dan kepemilikan warna toko disimpan di JSON `progres.data` dengan nilai bawaan, jadi tidak ada migrasi database dan versi simpanan tidak naik. Bonus XP pengangkat dari spotter dihapus (tidak ada di prototipe); spotter tetap mendapat XP kecil.
- 2026-11-30: ruangan FTL Mampang diberi bahasa bentuk Pebble Studio tanpa mengubah tata letak, warna identitas, atau nuansa gelapnya: lantai zona lobi jadi lempeng pil, pilar sudut bulat, sekat bermahkota kapsul, gate dan kios Face ID membulat, dan semua perabot (meja FO berbilah kayu, booth dan bangku bouclé, bar jus, loker, kamar mandi, cermin pil, pot keramik) ditulis ulang dengan balok membulat dan kaki kapsul. Plafon cermin, neon, dan lampu kristal dipertahankan sebagai ciri Mampang.
- 2026-11-30: layar awal "Studio 3D" dari mockup pemilik (`gym_world_studio_3d_character_creator.html`). Pembuat karakter jadi tiga langkah (Buat Karakter, Profil Atlet, Siap Berlatih) dengan panel navy solid, tombol miring, logo metalik, dan studio berpedestal dengan jendela lengkung senja. Profil mendapat `gender` dan `goal`; goal menentukan bentuk tubuh awal karakter baru (bulking = kurus, cutting = gemuk, maintenance = normal), sedangkan mengubah karakter lama tidak mereset tubuh. Katalog jadi 8 gaya per kategori seperti mockup (gaya baru: cepol, bob, jaket, hoodie crop, polo, varsity, jogger, track, legging, kargo, sweat, kompresi, dan enam sepatu yang dibedakan tinggi, sol, dan strip). Warna kulit dan Kaos FTL dipertahankan atas permintaan pemilik. Gaya lama tetap valid supaya profil yang tersimpan terbaca. Layar masuk dan pilih club memakai gaya panel yang sama; panel di dalam permainan tetap kaca.
- 2026-12-29: karakter memakai skeletal animation (permintaan pemilik): `SkinnedMesh` dengan 20 tulang menggantikan morph tekuk siku dan lutut. Pose tetap dihitung dari kode (bukan klip) karena tangan dan kaki harus mengikuti alat lewat IK; tulangnya bernama, jadi klip glTF bisa dipasang nanti. Tuas elliptical diubah: poros di bawah dan digenggam di atas, karena gagang lama tidak terjangkau lengan chibi.
- 2026-12-29: pemetaan tekstur (permintaan pemilik) dibuat prosedural, bukan berkas gambar, mengikuti panduan Pebble Gym. UV dihitung dalam meter supaya butiran sama besar di semua benda; warna tetap dari material supaya satu set tekstur dipakai semua warna. HP melewatkan peta kekasaran.
- 2026-12-29: normal mapping (permintaan pemilik) menggantikan semua `bumpMap`. Pakaian mendapat lipatan kain di pinggang, siku, dan lutut; lantai mendapat alur nat dan sambungan yang sejajar gambarnya; palang yang digenggam berulir. HP hanya memakai lipatan, tanpa anyaman.
- 2026-12-29: partikel dan motion blur (permintaan pemilik). Partikel satu draw call: debu langkah dan mendarat, kapur, keringat, kilau rep, aura yoga, konfeti naik level (menggantikan kepulan debu), dan debu di udara. Motion blur dihitung per objek supaya pemain yang diikuti kamera tetap tajam; nama dan chat sengaja tidak ikut kabur. Di HP motion blur mati seperti bloom (lintasan layar penuh terlalu mahal) dan jumlah partikel dikurangi. Pengaturan sistem "kurangi gerakan" mematikan motion blur, konfeti, dan debu udara.
