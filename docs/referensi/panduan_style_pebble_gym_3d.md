# PEBBLE GYM — Panduan Style (Rounded Chibi-Realistic 3D)

Dokumen ini merupakan panduan arah seni (*Art Direction*) dan standar teknis untuk mempertahankan konsistensi visual bergaya **Rounded Chibi-Realistic**—perpaduan antara estetika animasi lembut (ala Pixar/Nintendo) dengan material PBR (*Physically Based Rendering*) dan pencahayaan interior gym butik modern.

## 1. Filosofi Desain Utama

* **Tactile & Ramah (Tanpa Sudut Tajam):** Hindari sudut 90 derajat yang kaku. Setiap dinding sudut, furnitur, alat fitness, hingga tombol UI harus memiliki lengkungan (*bevel*), radius membulat, atau siluet kapsul/kerikil (*pebble*).
* **Kontras Bentuk & Material:** Siluet objek dibuat *stylized*, gemuk (*chunky*), dan menggemaskan, tetapi dirender menggunakan material realistis (kayu, kain *bouclé*, karet berbintik, krom mengilap, dan pencahayaan lembut).
* **Keterbacaan Ruang (Zone Storytelling):** Setiap area aktivitas dibedakan secara jelas melalui lapisan lantai bersudut bulat (*rounded floor inlays*), perbedaan tekstur material, dan aksen warna yang disesuaikan dengan tema studio.

## 2. Standar Geometri Three.js

Gunakan primitif dan utilitas geometri berikut agar seluruh aset memiliki bahasa visual yang seragam:

| Kategori Objek | Geometri yang Direkomendasikan | Aturan Detail |
| :--- | :--- | :--- |
| **Furnitur & Bodi Alat** | `RoundedBoxGeometry` | Gunakan `segments: 4–5` dan `radius` proporsional (maksimal 48% dari sisi terkecil). |
| **Rangka Pipa, Tiang & Anggota Tubuh** | `CapsuleGeometry` / `TubeGeometry` | Gunakan `CapsuleGeometry` untuk tiang squat rack, kaki furnitur, dan lengan/kaki karakter. Gunakan `CatmullRomCurve3` + `TubeGeometry` untuk pegangan melengkung. |
| **Lantai Zona, Cermin & Papan Nama** | `ExtrudeGeometry` (Rounded Rect / Pill) | Selalu aktifkan `bevelEnabled: true` dengan `bevelSegments: 4` dan `curveSegments: 20+`. |
| **Meja & Dekorasi Organik** | `ExtrudeGeometry` (Bezier Pebble Shape) | Bentuk asimetris halus seperti batu sungai (*pebble*) untuk meja kopi dan elemen lounge. |
| **Bumper Plates, Cincin & Pot** | `SphereGeometry` + `TorusGeometry` | Gabungkan silinder dengan `TorusGeometry` di tepinya agar pelat beban terlihat tebal dan empuk (*chunky*). |
| **Arsitektur Ruangan** | Coved Corners & Arched Windows | Tutup pertemuan sudut ruangan dengan silinder vertikal (`CylinderGeometry`) dan buat bukaan jendela melengkung (`absarc`). |

## 3. Prinsip Warna Interior & Studio (Fleksibel / Theme-Agnostic)

Pemetaan warna spesifik (*color mapping*) untuk interior, peralatan, dan atmosfer studio **sengaja tidak dikunci** di panduan ini agar mudah disesuaikan dengan identitas visual atau tema yang diinginkan nantinya. Gunakan struktur peran warna berikut sebagai acuan saat menentukan palet:

* **Base / Netral Dominan (60%):** Digunakan untuk dinding, plafon, dan lantai dasar agar ruang terasa lapang dan tidak melelahkan mata.
* **Sekunder & Material Alami (30%):** Digunakan untuk membedakan zona (misalnya area latihan utama, area *lounge*, dan area fungsional/yoga) serta bingkai arsitektur atau furnitur kayu/kain.
* **Aksen & Fokus (10%):** Digunakan pada elemen interaktif, beban (*bumper plates*, dumbbell), bantal, dekorasi, dan lampu *emissive* agar menjadi penarik perhatian visual.
* **Aturan Nilai PBR:** Hindari penggunaan hitam murni (`#000000`) atau putih murni (`#FFFFFF`) pada permukaan luas. Pertahankan nilai kecerahan di rentang aman agar bayangan lembut (*soft shadows*) dan sorotan cahaya (*specular highlights*) tetap terbaca dengan baik.
* **Adaptasi Pencahayaan:** Warna cahaya utama (*DirectionalLight*, *HemisphereLight*, *Fog*, dan *PointLight*) serta lampu *cove* plafon dapat diatur dinamis mengikuti suasana siang maupun malam sesuai tema studio yang dipilih.

## 4. Material PBR & Tekstur Prosedural

Semua tekstur dihasilkan secara prosedural menggunakan HTML5 `<canvas>` (`THREE.CanvasTexture`, `colorSpace = THREE.SRGBColorSpace`) tanpa ketergantungan gambar eksternal. Fokus utama pada bagian ini adalah **karakter permukaan (*surface finish*)**, bukan warna spesifik:

| Jenis Material | Tipe Three.js | Roughness | Metalness | Karakteristik Tambahan |
| :--- | :--- | :--- | :--- | :--- |
| **Plaster Dinding & Kain Bouclé** | `MeshStandardMaterial` | `0.86 – 0.94` | `0.00` | Tekstur *noise*/lingkaran lembut untuk kesan matte dan empuk. |
| **Permukaan Kayu** | `MeshStandardMaterial` | `0.42 – 0.45` | `0.04` | Serat kayu bezier halus dengan sambungan papan tipis. |
| **Karet Lantai & Matras** | `MeshStandardMaterial` | `0.80 – 0.92` | `0.02 – 0.05` | Tekstur bintik EPDM multi-nada agar permukaan tidak tampak datar. |
| **Besi Matte / Rangka Alat** | `MeshStandardMaterial` | `0.36 – 0.42` | `0.52 – 0.55` | Kesan *powder-coated metal* modern. |
| **Krom (Barbel & Gagang)** | `MeshStandardMaterial` | `0.14` | `0.92` | Memantulkan `RoomEnvironment` secara tajam. |
| **Bola Yoga & Mata Karakter** | `MeshPhysicalMaterial` | `0.06 – 0.22` | `0.00 – 0.04` | Gunakan `clearcoat: 0.65 – 1.0` untuk kilau licin/basah. |
| **Kulit & Pakaian Karakter** | `MeshPhysicalMaterial` | `0.46 – 0.84` | `0.00` | Gunakan `sheen: 0.25 – 0.40` untuk kesan lembut (*velvety*). |
| **Kaca Jendela** | `MeshPhysicalMaterial` | `0.05` | `0.05` | `transparent: true`, `opacity: 0.16`, `reflectivity: 0.9`. |

## 5. Pengaturan Renderer & Pencahayaan

Untuk mencapai tampilan *chibi-realistic* yang bersih dan sinematik:

* **Tone Mapping:** `THREE.ACESFilmicToneMapping` dengan `toneMappingExposure` di kisaran `1.08` (mode terang) hingga `1.24` (mode malam/gelap).
* **Bayangan:** `THREE.PCFSoftShadowMap` dengan resolusi `2048 x 2048`, `shadow.bias = -0.0004`, dan `shadow.radius = 3.5` agar tepi bayangan selalu lembut.
* **Refleksi Lingkungan:** Gunakan `PMREMGenerator` bersama `RoomEnvironment` (`environmentIntensity` sekitar `0.72` pada mode terang dan `0.34` pada mode gelap) agar material krom, kaca, dan *clearcoat* terlihat hidup.

## 6. Panduan Karakter Chibi & Animasi

### Proporsi & Anatomi

* **Rasio Kepala-ke-Tubuh:** Mendekati **1 : 2.5** (kepala besar membulat dengan pipi chubby, torso ringkas, tungkai pendek).
* **Wajah Ekspresif:**
  * Mata 3D berlapis (sklera, iris, pupil) dengan **2 titik pantulan cahaya (*catchlights*)** berwarna putih murni.
  * Kelopak mata terpisah dengan animasi **kedip otomatis (*auto-blink*)** setiap 2–5 detik.
  * Rona pipi (*blush*) lembut dan semi-transparan.
* **Aksesori Khas:** Hoodie empuk dengan tali serut, headphone melingkar di leher dengan cincin aksen menyala, dan *chunky bubble-sole sneakers* (warna pakaian & aksesori fleksibel mengikuti tema).

### Prinsip Animasi

* **Squash & Stretch:** Gunakan grup pivot khusus di dasar kaki (`Y = 0`). Saat melompat, regangkan vertikal (`scale Y > 1`), dan saat mendarat, pipihkan sesaat (`scale X/Z = 1.18, Y = 0.78`) lalu kembali mulus via `lerp`.
* **Gerakan & Emote:** Semua transisi pose (berjalan, berlari, *curl*, *jumping jacks*, *yoga stretch*, *wave*, dan *treadmill jog*) dihaluskan menggunakan interpolasi eksponensial berbasis `deltaTime`.
* **Navigasi:** Gerakan relatif terhadap arah kamera (*camera-relative movement*) dengan deteksi tabrakan AABB yang mendorong karakter secara halus (*collision sliding*).

## 7. Desain UI / HUD (Pill-Shaped Glassmorphism)

Antarmuka pengguna mengikuti bentuk membulat dari dunia 3D agar terasa menyatu:

* **Bentuk Kontainer:** Selalu gunakan `rounded-full` (*pill shape*) untuk bar status, grup tombol, *badge* tombol keyboard, toast notifikasi, dan tombol aksi.
* **Efek Kaca (*Glass Pill*):**
  * Menggunakan latar semi-transparan dengan `backdrop-filter: blur(18px)`
  * Border tipis semi-transparan (`1px solid`) dan *inner highlight* halus di tepi atas agar tampak seperti kaca melengkung.
  * Warna *tint* dan aksen tombol aktif mengikuti palet tema studio yang diterapkan.
* **Tipografi:**
  * **Display / Judul:** `Nunito` (Bold/Black `700–900`) untuk kesan ramah dan membulat.
  * **Body / Label UI:** `Inter` (Medium/Bold `500–800`) untuk keterbacaan tinggi pada ukuran kecil.
* **Micro-interaction:** Gunakan kurva pegas (`cubic-bezier(0.34, 1.56, 0.64, 1)`) pada efek *hover* dan *active* tombol agar terasa membal (*bouncy*).

## 8. Checklist Konsistensi (Do's & Don'ts)

### ✅ Lakukan (Do's)

* Gunakan `RoundedBoxGeometry`, `CapsuleGeometry`, atau `ExtrudeGeometry` ber-bevel untuk setiap objek baru.
* Tambahkan *collider* (`addCollider`) untuk setiap furnitur/alat padat dan zona interaksi (`addInteractable`) untuk objek yang bisa digunakan karakter.
* Pastikan material memiliki `castShadow = true` dan/atau `receiveShadow = true` secara konsisten.
* Terapkan aturan proporsi warna (60% netral, 30% sekunder/material alami, 10% aksen) sesuai tema studio yang ditentukan nanti.

### ❌ Hindari (Don'ts)

* Jangan memakai `BoxGeometry` mentah untuk objek yang terlihat dekat oleh kamera.
* Jangan menggunakan warna hitam pekat (`#000000`) atau putih menyilaukan (`#FFFFFF`) pada permukaan besar agar pencahayaan PBR tetap terlihat natural.
* Jangan menambahkan tekstur dari URL gambar eksternal agar aplikasi tetap *self-contained* dan bebas error CORS.