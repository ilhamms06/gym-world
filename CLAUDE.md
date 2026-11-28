# Catatan untuk Claude Code

Gym virtual 3D bergaya dunia terbuka, multiplayer, di dalam gedung club yang meniru FTL nyata. Three.js + TypeScript + Vite.

## Arah proyek

Baca `docs/README.md` dulu. Ringkasnya:

- Dunia hanya interior gym: pemain tidak bisa keluar dan tidak bisa melihat keluar. Kota, jalan, pohon, taman, dan club `taman` dan `ftl-gym` sudah dihapus (Fase 1); di luar gedung hanya panggung dan langit polos. Jangan menambahkan elemen luar ruang kembali.
- Gaya membulat, bukan kotak. Avatar chibi realistis, bukan kapsul.
- Multiplayer: Cloudflare Durable Objects (ruang) + Supabase (auth dan data). Server memutuskan klaim alat dan XP.
- Rencana fase dan statusnya ada di `docs/RENCANA.md`; keputusan dan pertanyaan terbuka di `docs/KEPUTUSAN.md`. Perbarui keduanya saat fase selesai atau keputusan berubah.
- Bagian di bawah menjelaskan kode yang ada sekarang, bukan target akhir.

## Perintah

    npm install
    npm run dev       # server pengembangan
    npm run build     # tsc --noEmit lalu build ke dist/
    npm test          # uji aturan latihan

Jalankan `npm run build` dan `npm test` sebelum menyatakan pekerjaan selesai.

## Aturan

1. `src/sim/` tidak boleh mengimpor three, DOM, atau `src/render/` dan `src/ui/`. Jangan pakai `Math.random()` di sana.
2. Alat didefinisikan sekali di `src/data/alat.ts`. Menambah alat = tambah baris data, model di `src/render/alat.ts`, dan gaya pakai di `GAYA` (`src/main.ts`).
3. Konvensi model: depan = +Z, titik asal di lantai. `rot` pada data alat = putaran model dan dipakai menghitung titik berdiri pemain.
4. Kalau bentuk `Pemain` berubah, tambahkan cabang di `migrasi()` (`src/sim/save.ts`) dan naikkan `VERSI_SIMPANAN`.
5. Bahasa Indonesia untuk nama variabel dan komentar; komentar hanya menjelaskan kenapa.

## Gaya grafis

Cel-shaded kartun: semua bahan lewat `bahan()`/`toon()` di `src/render/bahan.ts` (MeshToonMaterial + gradien 4 tingkat), tanpa tone mapping. Garis tepi dibuat `garis()` (`src/render/garis.ts`, inverted hull) yang dipanggil sekali per akar objek setelah selesai dirakit; tandai `userData.tanpaGaris` untuk mengecualikan. Jangan pakai MeshStandardMaterial untuk objek solid. `kotak()` (`render/bahan.ts`) membuat balok bertepi bulat dengan geometri ber-cache; balok di atas 8 m tetap tajam. Warna dunia diambil dari `PALET` (`data/palet.ts`), jangan menulis hex baru di render untuk warna yang sudah ada di sana. Efek debu di `efek.ts`; teks komik dan HUD ada di `src/ui/hud.ts`.

## Peta folder

    src/data/    katalog alat dan angka keseimbangan
    src/sim/     keadaan pemain, aturan latihan, simpanan (murni)
    src/render/  dunia, model alat, avatar, bahan
    src/ui/      HUD, peta mini, masukan (keyboard, joystick, kamera)

## Belum dikerjakan

Lihat `docs/RENCANA.md`. Singkatnya: dunia interior saja, gaya membulat, denah berbasis data, avatar chibi, backend, multiplayer, interaksi sosial, NPC PT dan MANAGER, desain menu baru. Suara dan mode manajemen gym sengaja ditunda.

## Alur MVP

Mode di `main.ts`: `daftar` -> `karakter` -> `club` -> `main`. Layar menu ada di `ui/layar.ts` (DOM di atas kanvas, teks pemain lewat `textContent`).
Akun masih lokal (`Akun` di `sim/profil.ts`, tanpa kata sandi); nanti diganti Supabase tanpa menyentuh sim.
Tubuh: `Pemain.lemak` dan `Pemain.otot` (0..1) bergerak lewat `selesaiPakai` dan `metabolisme`; angkanya di `data/tubuh.ts`.
Otot dibatasi level (`batasOtot`). Avatar membaca keduanya lewat `terapkanTubuh`. Club ada di `data/club.ts`.
Simpanan v2: `{p, profil, akun, club}`; v1 dimigrasi di `migrasi()`.

## FTL Mampang (gedung 2 lantai)

Denah dan konstanta di `data/mampang.ts` (koordinat lokal, asal di tengah gedung); tinggi lantai dan tangga di `sim/lantai.ts` (murni, ada ujinya).
`Tabrak.lantai` memisahkan tabrakan lantai 1 dan 2; `Tabrak.mati` dipakai gate. Alat dengan `lantai: 1` berdiri di y = `MAMPANG.H`.
Saat pemain di dalam: atap disembunyikan, dan pelat lantai 2 juga disembunyikan kalau pemain di lantai 1 (potongan penampang).
Tembok luar yang membelakangi kamera turun ke lantai (skala Y, berporos di kaki) saat pemain di dalam; kaca jendela bercat dan tidak tembus pandang. Pintu depan tertutup dan bertabrakan. Gate terkunci sampai Face ID; `masuk` direset tiap masuk mode main.
Gedung berdiri di pusat dunia (`MAMPANG.x=0, z=0`) di atas panggung (`render/mampang.ts`); latar adegan gradasi langit dari `langit()` di `render/bahan.ts`.
NPC ada di `data/mampang.ts` (`NPC`); dialog di `ui/dialog.ts`.
