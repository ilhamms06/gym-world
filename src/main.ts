import { alihPenuh, bannerUntukMode, bisaDipasang, pasang, pasangPwa } from './ui/pasang';
import './style.css';
import './hud.css';
import './layar.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type { DefAlat } from './data/alat';
import { bangunClub, CLUB, type Club } from './data/club';
import { KUNCI_DRAF } from './builder/kunci';
import { buangAvatar, buatAvatar, terapkanTubuh, type Avatar } from './render/avatar';
import { animasiAvatar, pulihkanBagian, type Pose } from './render/gerakan';
import { buatDunia, type Tabrak } from './render/dunia';
import { TINGGI_PEDESTAL } from './render/ruangGanti';
import type { Interaksi } from './sim/denah';
import { PassBuram } from './render/buram';
import { buatEfek, WARNA_KILAU } from './render/efek';
import { garis } from './render/garis';
import { lantaiDari, tinggiTanah } from './sim/lantai';
import { TEMPAT, titikPakai as titikPakaiDi } from './sim/tempat';
import { PROFIL_BAKU, type Profil } from './sim/profil';
import { muat, simpan } from './sim/save';
import { bentukAwal, metabolisme, pemainBaru, pulih } from './sim/state';
import { bolehMulai, daftarTarget, kurasLari, napasYoga, repBeban, tickKardio, tickSofa, type HasilMain } from './sim/latihan';
import { MINI, TARGET_HARIAN, type Nilai } from './data/mini';
import { pasangMini } from './ui/mini';
import { akunTerbuka, panelAkun, tutupAkun } from './ui/akun';
import { bukaToko, segarkanToko } from './ui/toko';
import { beliGaya, punyaGaya } from './sim/latihan';
import type { ItemGaya, KategoriGaya } from './data/mini';
import { pilihProgres } from './sim/sinkron';
import { cekKode, detailAkun, keluarCloud, kirimKode, mainSekarang, masukGoogle, padaUbahSesi, sesiSaatIni, simpanDenganEmail, simpanDenganGoogle, type Sesi } from './net/akun';
import { muatCloud, simpanProfil } from './net/cloud';
import { cloudAktif } from './net/supabase';
import { sambungRuang, SELANG_POS_MS, type Ruang } from './net/ruang';
import { tokenSaatIni } from './net/akun';
import { hapusBlokir, kirimLaporan, muatBlokir, punyaAkun, simpanBlokir } from './net/sosial';
import { Kerumunan } from './render/kerumunan';
import { Gelembung } from './render/gelembung';
import { pasangIkon } from './ui/ikon';
import { panelPemain, panelPilihan, panelSetelan, panelSimpanEmail, panelTerbuka } from './ui/panel';
import { JENIS_SPOTTER } from './data/sosial';
import { pasangSosial, tampilkanSosial } from './ui/sosial';
import { pasangPotret, popup, tampilkanOnline, perbaruiHud, tampilkanPrompt, tampilkanTarget, teksKomik, titikKepala, toast } from './ui/hud';
import { bukaDialog, dialogAktif, lanjutDialog, pindaiAktif, pindaiWajah } from './ui/dialog';
import { pasangMasukan } from './ui/input';
import { aturSuara, sfx, suaraNyala } from './ui/suara';
import { layarClub, layarDaftar, layarKarakter, sembunyiLayar } from './ui/layar';
// Sedini mungkin: `beforeinstallprompt` bisa datang sebelum await di tingkat atas modul ini selesai.
pasangPwa();

const kanvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true });
/** HP: bahan PBR dan bayangan halus lebih berat, jadi resolusi dan peta bayangan diturunkan sedikit. */
const HP = matchMedia('(pointer:coarse)').matches;
renderer.setPixelRatio(Math.min(HP ? 1.5 : 2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
// Gaya PBR (2026-11-30): kurva film supaya cahaya terang tidak terbakar dan bayangan lembut.
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.85; // nuansa gelap FTL Mampang: ruangan redup, neon yang menerangi

const kamera = new THREE.PerspectiveCamera(50, 1, 0.1, 320);
type Mode = 'daftar' | 'karakter' | 'club' | 'main';
let mode: Mode = 'daftar';

const S = muat();
const P = S.p;
/** Satu club aktif per muatan halaman; ganti club = simpan lalu muat ulang. */
/**
 * Mode coba (`?coba=1`, dibuka dari club builder): club diambil dari draf builder di perangkat ini, dan multiplayer mati,
 * karena server ruang hanya mengenal club yang sudah di-deploy.
 */
const COBA = new URLSearchParams(location.search).has('coba');
function klubCoba(): Club | null {
  try { const s = localStorage.getItem(KUNCI_DRAF); return s ? bangunClub(JSON.parse(s)) : null; }
  catch (e) { console.error('Draf builder tidak bisa dipakai:', e); return null; }
}
const klubDraf = COBA ? klubCoba() : null;
const klub = klubDraf ?? CLUB.find((c) => c.id === S.club) ?? (CLUB[0] as Club);
const gedung = klub.denah.gedung;
// Tulisan di kanvas (papan, mural) memakai huruf web; tunggu sebentar agar tidak jatuh ke huruf cadangan.
await Promise.race([
  Promise.all(['italic 800 48px "Barlow Condensed"', '800 48px "Plus Jakarta Sans"', '400 48px Bangers'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 2000)),
]).catch(() => undefined);
const dunia = buatDunia(klub);
// Pantulan dan cahaya isi dari ruangan tiruan: yang membuat logam dan cat terlihat seperti di dalam gedung, bukan di ruang hampa.
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  dunia.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  dunia.scene.environmentIntensity = 0.34; // mode malam panduan Pebble Gym
  pmrem.dispose();
  if (HP) dunia.cahaya.shadow.mapSize.set(1024, 1024);
}
/**
 * Bloom untuk neon dan lampu kristal (FTL Mampang): hanya yang jauh lebih terang dari permukaan biasa (bahan neon, kecerahan 6x) yang berpendar.
 * Di HP dimatikan: satu lintasan layar penuh tambahan terlalu mahal, dan neon tetap terlihat menyala tanpa pendar.
 */
let komposer: EffectComposer | null = null;
/** Motion blur ikut mati di HP dengan alasan yang sama dengan bloom. */
let buram: PassBuram | null = null;
const kurangiGerak = matchMedia('(prefers-reduced-motion: reduce)');
if (!HP) {
  const sasaran = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  sasaran.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); // dibaca motion blur untuk gerak kamera
  komposer = new EffectComposer(renderer, sasaran);
  komposer.setPixelRatio(renderer.getPixelRatio());
  komposer.addPass(new RenderPass(dunia.scene, kamera));
  // Sebelum bloom, supaya neon yang mengabur ikut berpendar sepanjang jejaknya.
  buram = new PassBuram(dunia.scene, kamera);
  komposer.addPass(buram);
  // Ambang 1,6: dengan cahaya redup, permukaan biasa jauh di bawahnya; hanya neon (kecerahan 6x) yang berpendar.
  komposer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.25, 1.6));
  komposer.addPass(new OutputPass());
}
let profilAktif: Profil = S.profil ?? PROFIL_BAKU;

function pasangAvatar(pr: Profil): Avatar {
  const a = buatAvatar(pr);
  a.grup.scale.setScalar(0.85);
  garis(a.grup);
  a.grup.visible = mode !== 'daftar';
  dunia.scene.add(a.grup);
  return a;
}
let avatar = pasangAvatar(profilAktif);
function gantiAvatar(pr: Profil): void {
  profilAktif = pr;
  buangAvatar(avatar);
  avatar = pasangAvatar(pr);
}
const efek = buatEfek(dunia.scene, { ringan: HP, tenang: () => kurangiGerak.matches, hx: gedung.hx, hz: gedung.hz });
const kerumunan = new Kerumunan(dunia.scene, gedung, klub.alat, dunia.bagianAlat, efek);
/** Gelembung chat dan emote untuk pemain sendiri dan pemain lain. `ruang` dideklarasikan lebih bawah; dipakai hanya saat bingkai berjalan. */
const gelembung = new Gelembung(dunia.scene, (id) => (id === ruang?.id ? { x: pos.x, y: pos.y, z: pos.z, tampil: true } : kerumunan.posisiKepala(id)));

const proyeksi = new THREE.Vector3();
const cincin = new THREE.Mesh(
  new THREE.RingGeometry(0.85, 1.05, 40),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
);
cincin.rotation.x = -Math.PI / 2; cincin.visible = false;
dunia.scene.add(cincin);

function ukuran(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  komposer?.setSize(window.innerWidth, window.innerHeight);
  kamera.aspect = window.innerWidth / window.innerHeight;
  geserPandang();
}
/** Di menu, karakter digeser ke sisi yang tidak tertutup panel. */
function geserPandang(): void {
  const w = window.innerWidth, hh = window.innerHeight;
  if (mode === 'karakter' || mode === 'club') {
    if (w / hh < 0.9) kamera.setViewOffset(w, hh, 0, hh * 0.2, w, hh);
    else kamera.setViewOffset(w, hh, w * 0.14, 0, w, hh);
  } else kamera.clearViewOffset();
  kamera.updateProjectionMatrix();
}
window.addEventListener('resize', ukuran);
ukuran();

/* ---------- keadaan ---------- */
const pos = new THREE.Vector3(0, 0, 14);
let yawBadan = Math.PI;
const kam = { yaw: 0, pitch: 0.5, jarak: 6.8 };
/** Kamera ikut pemain (bawaan) atau bebas mengitari tengah gedung, seperti tombol kamera di prototipe. */
let kamBebas = false;
const kamPos = new THREE.Vector3();
let waktu = 0;
let snapKam = true;
const tampilTubuh = { lemak: P.lemak, otot: P.otot };

/** `t` maju per bingkai (dibatasi), `mulai` jam dinding: perangkat lambat tidak boleh membuat latihan lebih lama dari durasi sebenarnya, karena server mengukur dengan jam dinding. */
interface Pakai { alat: DefAlat; t: number; mulai: number }
let pakai: Pakai | null = null;

const titikPakai = (a: DefAlat) => titikPakaiDi(gedung, a);

/**
 * Akhiri latihan: bagian alat dikembalikan ke tempatnya dan server diberi tahu.
 * 'selesai' = tuntas (server yang menghitung hadiahnya), 'batal' = tanpa hadiah, 'diam' = server sudah tahu (alat ditolak).
 */
function akhiriPakai(cara: 'selesai' | 'batal' | 'diam' = 'batal'): void {
  mini.akhiri();
  if (pakai) {
    pulihkanBagian(dunia.bagianAlat.get(pakai.alat.id));
    if (cara === 'selesai') ruang?.selesai(pakai.alat.id);
    else if (cara === 'batal') ruang?.batal(pakai.alat.id);
  }
  pakai = null;
}

const masukan = pasangMasukan(kanvas);
const mini = pasangMini({
  saatRep: (n) => aksiMain('rep', n),
  saatTick: (zona) => aksiMain('tick', zona),
  saatNapas: (n) => aksiMain('napas', n),
  saatSofa: () => aksiMain('sofa'),
  saatKeluar: () => { if (pakai) { akhiriPakai('selesai'); sfx.klik(); } },
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && pakai) { akhiriPakai('selesai'); sfx.klik(); } });
/** Lompat hanya tampilan: `pos.y` tetap di tanah supaya pemeriksaan gerak server dan tabrakan tidak berubah. */
const lompat = { y: 0, v: 0 };
const squash = new THREE.Vector3(1, 1, 1), squashTuju = new THREE.Vector3(1, 1, 1);
let lajuSaatIni = 0;
masukan.saatLepas = () => { if (pakai) mini.lepas(); };
masukan.saatLompat = () => {
  if (pakai) { mini.tekan(); return; }
  if (mode !== 'main' || pakai || spot || dialogAktif() || pindaiAktif() || panelTerbuka() || akunTerbuka()) return;
  if (lompat.y > 0 || lompat.v > 0) return;
  lompat.v = 6.5;
  squash.set(0.86, 1.22, 0.86);
  sfx.lompat();
};

/* ---------- toolbar: siang/malam, kamera, suara ---------- */
const $el = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
let malam = (() => { try { return localStorage.getItem('gw-cahaya') !== 'siang'; } catch { return true; } })();
/** 0 = siang, 1 = malam; bergeser halus ke arah pilihan seperti transisi cahaya prototipe. */
let campurMalam = malam ? 1 : 0;
const tampilCahaya = (): void => { $el('ikonMatahari').hidden = !malam; $el('ikonBulan').hidden = malam; };
tampilCahaya();
$el('tombolCahaya').addEventListener('click', () => {
  malam = !malam; sfx.klik(); tampilCahaya();
  try { localStorage.setItem('gw-cahaya', malam ? 'malam' : 'siang'); } catch { /* pilihan berlaku selama sesi */ }
});
$el('tombolKamera').addEventListener('click', (e) => {
  kamBebas = !kamBebas; sfx.klik();
  (e.currentTarget as HTMLElement).classList.toggle('aktif', !kamBebas);
  kam.jarak = kamBebas ? 16 : 6.8; kam.pitch = kamBebas ? 0.55 : 0.5;
});
const tampilSuara = (): void => { $el('ikonSuaraNyala').hidden = !suaraNyala(); $el('ikonSuaraMati').hidden = suaraNyala(); };
tampilSuara();
$el('tombolSuara').addEventListener('click', () => { aturSuara(!suaraNyala()); tampilSuara(); sfx.klik(); });
// Warna siang dari prototipe; kekuatannya dikurangi karena lantai dan dinding Mampang memantulkan lebih banyak dan bloom ikut menyala.
const SIANG = { langit: new THREE.Color(0xfffaf0), tanah: new THREE.Color(0xcbb9a4), hemi: 0.7, matahari: new THREE.Color(0xfff1d6), kuat: 1.3, env: 0.6, paparan: 1.0 };
const MALAM = { langit: new THREE.Color(0x8a96d8), tanah: new THREE.Color(0x140f1c), hemi: 0.3, matahari: new THREE.Color(0xc8d4ff), kuat: 0.55, env: 0.34, paparan: 0.85 };
function terapkanCahaya(dt: number): void {
  const tuju = malam ? 1 : 0;
  if (Math.abs(campurMalam - tuju) < 1e-3 && dt > 0) return;
  campurMalam += (tuju - campurMalam) * Math.min(1, dt * 4.2);
  const k = campurMalam, l = THREE.MathUtils.lerp;
  dunia.hemi.color.copy(SIANG.langit).lerp(MALAM.langit, k);
  dunia.hemi.groundColor.copy(SIANG.tanah).lerp(MALAM.tanah, k);
  dunia.hemi.intensity = l(SIANG.hemi, MALAM.hemi, k);
  dunia.cahaya.color.copy(SIANG.matahari).lerp(MALAM.matahari, k);
  dunia.cahaya.intensity = l(SIANG.kuat, MALAM.kuat, k);
  dunia.scene.environmentIntensity = l(SIANG.env, MALAM.env, k);
  renderer.toneMappingExposure = l(SIANG.paparan, MALAM.paparan, k);
  dunia.gedung.aturMalam?.(k);
  efek.aturMalam(k);
}
terapkanCahaya(0);

/* ---------- tabrakan ---------- */
const RADIUS = 0.38;
function dorong(p: THREE.Vector3, kotak: Tabrak[], lantai: 0 | 1): void {
  for (let iter = 0; iter < 2; iter++) {
    for (const b of kotak) {
      if (b.mati || (b.lantai !== undefined && b.lantai !== lantai)) continue;
      const cx = Math.max(b.minX, Math.min(p.x, b.maxX)), cz = Math.max(b.minZ, Math.min(p.z, b.maxZ));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= RADIUS * RADIUS) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (RADIUS - d) / d; p.x += dx * k; p.z += dz * k; }
      else {
        // pusat pemain sudah di dalam kotak: keluar lewat sisi terdekat
        const kiri = p.x - b.minX, kanan = b.maxX - p.x, atas = p.z - b.minZ, bawah = b.maxZ - p.z;
        const m = Math.min(kiri, kanan, atas, bawah);
        if (m === kiri) p.x = b.minX - RADIUS; else if (m === kanan) p.x = b.maxX + RADIUS;
        else if (m === atas) p.z = b.minZ - RADIUS; else p.z = b.maxZ + RADIUS;
      }
    }
  }
}

/* ---------- interaksi ---------- */
const JARAK_PAKAI = 2.1;
/** Gate Mampang terkunci sampai Face ID berhasil; kembali terkunci begitu pemain keluar gedung. */
let masuk = false;

interface Sasaran { alat?: DefAlat; itu?: Interaksi; label: string; aksi: string; ok: boolean }
function terdekat(): Sasaran | null {
  const lv = lantaiDari(gedung, pos.y);
  let terbaik: Sasaran | null = null, skor = 1;
  for (const a of klub.alat) {
    if ((a.lantai ?? 0) !== lv) continue;
    const k = Math.hypot(a.x - pos.x, a.z - pos.z) / JARAK_PAKAI;
    if (k >= skor) continue;
    const pemakai = ruang?.klaim.get(a.id), lain = pemakai !== undefined && pemakai !== ruang?.id;
    const pesan = ruang?.dipesan.get(a.id), dipesanLain = pesan !== undefined && pesan !== ruang?.id;
    const ok = !lain && !dipesanLain && bolehMulai(P, a).ok;
    let label: string, aksi = 'Pakai', bisa = ok;
    if (lain) {
      const nama = kerumunan.nama(pemakai) ?? 'pemain lain';
      const bisaSpot = JENIS_SPOTTER.includes(a.jenis) && !ruang?.spotter.has(a.id) && !kerumunan.apakahNpc(pemakai);
      if (antre?.alat === a.id) { label = `Antre ke-${antre.urutan} · Batal antre`; aksi = 'Batal'; }
      else if (bisaSpot) { label = `Dipakai ${nama} · Spotter atau antre`; aksi = 'Pilih'; }
      else { label = `Dipakai ${nama} · Antre`; aksi = 'Antre'; }
      bisa = true;
    } else if (dipesanLain) label = `Dicadangkan untuk ${kerumunan.nama(pesan) ?? 'pemain lain'}`;
    else if (pesan !== undefined) label = `Giliranmu! Pakai ${a.nama}`;
    else label = ok ? `Pakai ${a.nama}` : 'Energi kurang';
    skor = k; terbaik = { alat: a, label, aksi, ok: bisa };
  }
  if (lv === 0) for (const i of dunia.gedung.interaksi) {
    if (i.jenis === 'gerbang' && masuk) continue;
    const k = Math.hypot(i.x - pos.x, i.z - pos.z) / i.radius;
    if (k < skor) { skor = k; terbaik = { itu: i, label: i.label, aksi: i.jenis === 'npc' ? 'Bicara' : 'Masuk', ok: true }; }
  }
  return terbaik;
}

masukan.saatAksi = () => {
  if (dialogAktif()) { lanjutDialog(); return; }
  if (pindaiAktif() || mode !== 'main') return;
  if (spot) { berhentiSpot(); return; }
  if (pakai) { akhiriPakai('selesai'); sfx.klik(); return; }
  const t = terdekat();
  if (!t) return;
  if (t.itu) {
    const i = t.itu;
    if (i.npc) bukaDialog({ nama: i.npc.nama, peran: i.npc.peran, profil: i.npc.profil, baris: i.npc.dialog, pemain: profilAktif.nama });
    else pindaiWajah(profilAktif, profilAktif.nama, () => { masuk = true; teksKomik('CHECK-IN!'); toast('Gate terbuka. Silakan masuk.', 'b'); });
    return;
  }
  const a = t.alat as DefAlat;
  const pemakai = ruang?.klaim.get(a.id);
  if (pemakai && pemakai !== ruang?.id) { alatDipakaiOrangLain(a, pemakai); return; }
  const pesan = ruang?.dipesan.get(a.id);
  if (pesan && pesan !== ruang?.id) { toast(`${a.nama} dicadangkan untuk ${kerumunan.nama(pesan) ?? 'pemain yang antre'}.`, 'r'); return; }
  if (!bolehMulai(P, a).ok) { sfx.meleset(); toast('Energi Rendah', 'r', 'Istirahat dulu: energi pulih saat diam, lebih cepat di sofa lounge'); return; }
  const tp = titikPakai(a);
  efek.debu(pos.x, pos.z, 5, 0.7, pos.y);
  pos.set(tp.x, tp.y, tp.z); yawBadan = tp.yaw;
  lupakanSosialAlat();
  ruang?.minta(a.id); // server memutuskan; kalau ditolak, latihan dibatalkan lewat saatDitolak
  pakai = { alat: a, t: 0, mulai: performance.now() };
  sfx.klik();
  mini.mulai(a);
};

/** Alat sedang dipakai orang lain: antre, atau di bench boleh jadi spotter. Server yang memutuskan semuanya. */
function alatDipakaiOrangLain(a: DefAlat, pemakai: string): void {
  if (!ruangOnline) return;
  if (antre?.alat === a.id) { ruang?.batalAntre(); return; }
  const nama = kerumunan.nama(pemakai) ?? 'pemain lain';
  if (JENIS_SPOTTER.includes(a.jenis) && !ruang?.spotter.has(a.id) && !kerumunan.apakahNpc(pemakai)) {
    panelPilihan(`${a.nama} sedang dipakai`, `${nama} sedang berlatih. Spotter mendapat XP kecil kalau pengangkatnya berhasil angkat; antre kalau mau menunggu gilirannya.`, [
      { label: 'Jadi spotter', aksi: () => ruang?.spot(a.id) },
      { label: 'Antre', aksi: () => ruang?.antre(a.id), sekunder: true },
      { label: 'Batal', aksi: () => undefined, sekunder: true },
    ]);
    return;
  }
  ruang?.antre(a.id);
}

/* ---------- mini-game ---------- */
const LABEL_NILAI: Record<Nilai, string> = { sempurna: 'SEMPURNA', bagus: 'BAGUS', oke: 'OKE', meleset: 'MELESET' };
let tRepLokal = 0, sudahPeringatanLokal = false;
/**
 * Satu aksi mini-game. Dihitung di sini dengan aturan yang sama dengan server supaya umpan baliknya seketika; untuk pemain
 * akun server menghitung ulang dan angka resminya (saatProgres) menimpa hitungan lokal.
 */
function aksiMain(jenis: 'rep' | 'tick' | 'napas' | 'sofa', arg?: Nilai | boolean | 'sempurna' | 'tenang' | 'gagal'): void {
  if (!pakai) return;
  const a = pakai.alat, sekarang = Date.now();
  if (jenis === 'rep') {
    // Jeda yang sama dengan server: ketukan lebih cepat dibuang di sana, jadi di sini juga tidak dihitung.
    if (sekarang - tRepLokal < MINI.beban.jedaMs) return;
    tRepLokal = sekarang;
  }
  if (WS_URL && S.akun?.id && !otoritasServer && !sudahPeringatanLokal) { sudahPeringatanLokal = true; toast('Tidak terhubung ke server', 'r', 'Latihan ini hanya tersimpan di perangkat'); }
  let h: HasilMain | null = null;
  if (jenis === 'rep') { h = repBeban(P, a, arg as Nilai, sekarang); ruang?.rep(a.id, arg as Nilai); }
  else if (jenis === 'tick') { h = tickKardio(P, a, arg as boolean, sekarang); ruang?.tick(a.id, arg as boolean); }
  else if (jenis === 'napas') { h = napasYoga(P, a, arg as 'sempurna' | 'tenang' | 'gagal', sekarang); ruang?.napas(a.id, arg as 'sempurna' | 'tenang' | 'gagal'); }
  else { h = tickSofa(P, a, 1, sekarang); ruang?.tick(a.id, false); }
  if (h) tampilkanMain(jenis, h, arg);
}

function tampilkanMain(jenis: 'rep' | 'tick' | 'napas' | 'sofa', h: HasilMain, arg: unknown): void {
  mini.catat(h);
  if (jenis === 'rep') {
    const n = arg as Nilai, hd = MINI.beban.hadiah[n];
    if (hd.xp > 0) {
      popup(`${LABEL_NILAI[n]}  +${hd.xp} XP`, n === 'sempurna' ? 'amber' : n === 'bagus' ? 'mint' : '');
      if (n !== 'oke') efek.kilauTangan(avatar, n === 'sempurna' ? 9 : 4, n === 'sempurna' ? WARNA_KILAU.emas : WARNA_KILAU.mint);
      setTimeout(() => popup(`+${hd.koin} Koin`, 'amber', 34), 140);
      (n === 'sempurna' ? sfx.sempurna : n === 'bagus' ? sfx.ding : sfx.klik)();
      setTimeout(() => sfx.koin(), 120);
    } else { popup('MELESET', 'rose'); sfx.meleset(); }
  } else if (jenis === 'tick') {
    if (h.xp > 0) { popup(`+${MINI.kardio.xp} XP  •  +${MINI.kardio.koin} Koin`); sfx.koin(); }
  } else if (jenis === 'napas') {
    if (h.xp > 0) {
      const sempurna = arg === 'sempurna';
      popup(sempurna ? `ZEN SEMPURNA  +${MINI.yoga.sempurna.xp} XP` : `NAPAS TENANG  +${MINI.yoga.tenang.xp} XP`, 'mint');
      efek.aura(pos.x, pos.y, pos.z, sempurna ? 26 : 12, WARNA_KILAU.mint);
      setTimeout(() => popup(`+${MINI.yoga.energi} Energi`, '', 34), 150);
      sfx.sempurna();
    } else { popup('COBA LAGI', 'rose'); sfx.meleset(); }
  } else if (h.energi > 0) { popup(`+${Math.round(h.energi)} Energi`, 'mint'); sfx.isiUlang(); }
  for (const id of h.target) {
    const d = TARGET_HARIAN.find((x) => x.id === id);
    if (d) { toast(`Target Selesai: ${d.judul}`, 'b', `+${d.koin} Koin & +${d.xp} XP`); sfx.koin(); }
  }
  if (h.naikLv) { toast(`Naik Level: LV ${P.lv}`, 'b', `+${MINI.naikLevel.koin} Koin & energi penuh`); sfx.naikLevel(); efek.konfeti(pos.x, pos.y, pos.z); }
  if (h.habis) { toast('Energi Habis', 'r', 'Istirahat di sofa lounge untuk mengisi energi'); akhiriPakai('selesai'); }
  // Sekali saja, setelah pemain anonim mulai serius: ajak menyimpan akun sebelum progresnya terlalu berharga untuk hilang.
  if (S.akun?.anonim && h.naikLv && P.lv === 3) setTimeout(() => toast('Amankan progresmu', 'b', 'Settings > Simpan dengan Google'), 1800);
  simpan(S);
}

/* ---------- multiplayer ---------- */
const WS_URL = COBA ? undefined : import.meta.env.VITE_WS_URL;
let ruang: Ruang | null = null;
/** Benar selama tersambung sebagai pemain akun: XP, stat, dan tubuh dari server, bukan dari hitungan lokal. */
let otoritasServer = false;
/** Tersambung ke ruang (dengan atau tanpa progres dari server). */
let ruangOnline = false;
/** Pemain yang kuhindari. Untuk akun disimpan di Supabase (tabel `blokir`); untuk tamu hanya selama sesi. */
let diblokir = new Set<string>();
/** Antre di alat yang dipakai orang lain (urutan dari server) dan tugas spotter. Semuanya dipegang server; ini cermin tampilannya. Giliran sendiri terbaca dari `ruang.dipesan`. */
let antre: { alat: string; urutan: number } | null = null;
let spot: { alat: string } | null = null;
const namaAlat = (id: string): string => klub.alat.find((a) => a.id === id)?.nama ?? 'alat';
function lupakanSosialAlat(): void { antre = null; spot = null; }
function berhentiSpot(): void { ruang?.lepasSpot(); spot = null; }
const ALASAN_CHAT: Record<string, string> = { 'terlalu cepat': 'Pelan-pelan, chat terlalu cepat.', 'terlalu banyak': 'Terlalu banyak chat. Tunggu sebentar.', 'kata kasar': 'Pesan ditolak: jaga bahasa.', 'tautan tidak boleh': 'Tautan tidak boleh dikirim.', 'nomor tidak boleh': 'Nomor telepon tidak boleh dikirim.', 'terlalu panjang': 'Pesan terlalu panjang.' };
let tPosKirim = 0, posTerkirim = { x: 0, y: 0, z: 0, yaw: 0, pose: 'diam' };
const ALASAN: Record<string, string> = { 'energi kurang': 'Energi kurang. Istirahat dulu.', sibuk: 'Tunggu sebentar, latihan sebelumnya sedang disimpan.', 'sedang dipakai': 'Alat sedang dipakai pemain lain.', 'terlalu jauh': 'Terlalu jauh dari alat.', 'beda lantai': 'Alat ada di lantai lain.', 'alat tidak ada': 'Alat tidak ditemukan.', dipesan: 'Alat dicadangkan untuk pemain yang antre.', 'sudah ada spotter': 'Sudah ada spotter di alat ini.', 'tidak bisa spotter': 'Alat ini tidak butuh spotter.', 'alat kosong': 'Alatnya sudah kosong. Pakai saja.', 'antrean penuh': 'Antrean penuh.', 'sedang sibuk': 'Selesaikan dulu yang sedang berjalan.', 'npc kuat': 'Dia kuat, tidak butuh spotter.' };

function mulaiRuang(): void {
  if (!WS_URL || ruang) return;
  tampilkanOnline(1, true);
  ruang = sambungRuang({
    wsUrl: WS_URL, club: klub.id,
    ambilHello: async () => {
      const { nama, ...penampilan } = profilAktif;
      return { token: await tokenSaatIni(), nama, profil: penampilan, lv: P.lv, lemak: P.lemak, otot: P.otot };
    },
    saatStatus(st, pesan) {
      ruangOnline = st === 'online';
      tampilkanSosial(ruangOnline);
      if (st === 'online') tampilkanOnline(kerumunan.jumlahManusia() + 1);
      else if (st === 'ditolak') { otoritasServer = false; tampilkanOnline(null); if (pesan) toast(pesan, 'r'); }
      else if (st === 'putus') { otoritasServer = false; tampilkanOnline(1, true); kerumunan.bersihkan(); gelembung.bersihkan(); lupakanSosialAlat(); if (pesan) toast(pesan, 'r'); }
    },
    saatMasuk(_id, daftar, saya) {
      kerumunan.atur(daftar); kerumunan.aturSenyap(diblokir); tampilkanOnline(kerumunan.jumlahManusia() + 1);
      if (S.akun?.id) void muatBlokir().then((b) => { diblokir = new Set([...diblokir, ...b]); kerumunan.aturSenyap(diblokir); });
      if (!saya) return;
      if (P.sesi > saya.sesi || P.lv > saya.lv) toast('Progres akunmu dari server dipakai. Latihan tanpa koneksi tidak ikut.', 'r');
      Object.assign(P, saya); otoritasServer = true; simpan(S);
    },
    saatDatang(p) { kerumunan.tambah(p); tampilkanOnline(kerumunan.jumlahManusia() + 1); if (!p.npc && !diblokir.has(p.id)) toast(`${p.nama} masuk gym`, 'b'); },
    saatPergi(id) { kerumunan.hapus(id); gelembung.hapus(id); tampilkanOnline(kerumunan.jumlahManusia() + 1); },
    saatChat(id, teks) { if (!diblokir.has(id)) gelembung.chat(id, teks); },
    saatEmote(id, kode) { if (!diblokir.has(id)) gelembung.emote(id, kode); },
    saatChatDitolak(alasan) { toast(ALASAN_CHAT[alasan] ?? 'Pesan tidak terkirim.', 'r'); },
    saatSnap(p) { kerumunan.siaran(p); },
    saatKlaim(m) { if (m.id !== ruang?.id) kerumunan.klaim(m.id, m.alat, m.x, m.y, m.z, m.yaw); },
    saatLepas(alat) {
      kerumunan.lepas(alat);
      // Server melepas klaim yang kedaluwarsa tanpa menunggu klien (tab tertidur, koneksi macet): latihan ini tidak akan dihitung.
      if (pakai?.alat.id === alat) { akhiriPakai('diam'); toast('Latihan terputus oleh server. Coba lagi.', 'r'); }
    },
    saatDitolak(alat, alasan) {
      if (pakai?.alat.id === alat) { akhiriPakai('diam'); toast(ALASAN[alasan] ?? 'Alat tidak bisa dipakai sekarang.', 'r'); return; }
      toast(ALASAN[alasan] ?? 'Tidak bisa sekarang.', 'r'); // antre atau spotter yang ditolak
    },
    saatAntre(alat, urutan) {
      const baru = antre?.alat !== alat;
      antre = { alat, urutan };
      toast(baru ? `Antre ke-${urutan} untuk ${namaAlat(alat)}` : `Antrean maju: ke-${urutan}`, 'b');
    },
    saatAntreBatal(alat, alasan) {
      if (antre?.alat === alat) antre = null;
      if (alasan === 'terlalu jauh') toast('Kamu menjauh dari alat. Antrean dibatalkan.', 'r');
      else if (alasan === 'kedaluwarsa') toast(`Giliranmu untuk ${namaAlat(alat)} lewat.`, 'r');
    },
    saatGiliran(alat, detik) {
      antre = null;
      teksKomik('GILIRANMU!');
      toast(`${namaAlat(alat)} kosong. Pakai dalam ${detik} detik.`, 'b');
    },
    saatSpot(m) {
      if (m.id !== ruang?.id) { kerumunan.taruhDi(m.id, m.x, m.y, m.z, m.yaw); return; }
      spot = { alat: m.alat }; antre = null;
      pos.set(m.x, m.y, m.z); yawBadan = m.yaw;
      toast('Kamu jadi spotter. Gerak atau E untuk berhenti.', 'b');
    },
    saatSpotLepas(alat, id) { if (id === ruang?.id && spot?.alat === alat) spot = null; },
    saatSpotOk(m) {
      if (m.sah && m.hasil && m.saya) {
        Object.assign(P, m.saya);
        teksKomik(`+${m.hasil.xp} XP!`);
        toast(`Spotter: +${m.hasil.xp} XP`, 'b');
        if (m.hasil.naikLv) setTimeout(() => { teksKomik(`LEVEL ${P.lv}!`, 'lv'); sfx.naikLevel(); efek.konfeti(pos.x, pos.y, pos.z); }, 700);
      } else toast(m.sah ? 'Terima kasih sudah jadi spotter!' : 'Spotter selesai. Tidak ada hadiah kali ini.');
    },
    saatKoreksi(x, y, z) { pos.set(x, y, z); },
    saatSelesai(m) { if (otoritasServer && m.saya) { Object.assign(P, m.saya); simpan(S); segarkanToko(); } },
    saatProgres(m) {
      if (!otoritasServer) return;
      Object.assign(P, m.saya); simpan(S);
      if (m.sumber === 'beli') saatBeliBerhasil();
    },
    saatBeliDitolak(alasan) { saatBeliGagal(alasan); },
  });
}
function akhiriRuang(): void { ruang?.tutup(); ruang = null; otoritasServer = false; ruangOnline = false; kerumunan.bersihkan(); gelembung.bersihkan(); lupakanSosialAlat(); tampilkanSosial(false); tampilkanOnline(null); }

/** Kirim posisi sendiri ke server: saat bergerak atau ganti pose, dan sesekali sebagai tanda masih hidup. */
function kirimPosisi(now: number, pose: string): void {
  if (!ruang || pakai || now - tPosKirim < SELANG_POS_MS) return;
  const yaw = Math.atan2(Math.sin(yawBadan), Math.cos(yawBadan));
  const berubah = Math.hypot(pos.x - posTerkirim.x, pos.z - posTerkirim.z) > 0.01 || Math.abs(pos.y - posTerkirim.y) > 0.01 || Math.abs(yaw - posTerkirim.yaw) > 0.02 || pose !== posTerkirim.pose;
  if (!berubah && now - tPosKirim < 1000) return;
  tPosKirim = now; posTerkirim = { x: pos.x, y: pos.y, z: pos.z, yaw, pose };
  ruang.kirimPos({ x: pos.x, y: pos.y, z: pos.z, yaw, pose: pose as 'diam' | 'jalan' | 'lari', lv: P.lv, lemak: P.lemak, otot: P.otot });
}

/* ---------- akun online ---------- */
// Progres akun ditulis server ruang (lihat net/ruang.ts dan server/src/ruang.ts). Klien hanya menariknya saat masuk dan menerima pembaruan dari server.
/** Setelah masuk: tarik data akun, putuskan siapa yang menang (sim/sinkron.ts), lalu lanjut ke layar berikutnya. */
async function mulaiSesi(sesi: Sesi, pindahLayar: boolean): Promise<void> {
  const c = await muatCloud(sesi.id);
  if ('galat' in c) { toast('Gagal memuat akunmu. Periksa koneksi lalu coba lagi.', 'r'); return; }
  const milikAkunIni = S.akun?.id === sesi.id;
  const putusan = pilihProgres(P, c.progres, milikAkunIni);
  if (c.progres && putusan.pakai === 'cloud') {
    if (!milikAkunIni && (S.profil || P.sesi > 0)) toast('Progres tamu diganti progres akunmu.');
    Object.assign(P, c.progres);
  }
  if (c.profil) { gantiAvatar(c.profil); S.profil = c.profil; }
  S.akun = { email: sesi.email, tamu: false, id: sesi.id, anonim: sesi.anonim };
  // Pemain yang sudah membuat karakter sebagai tamu: naikkan ke akun; nama bisa bentrok dengan pemain lain.
  if (!c.profil && S.profil) {
    const g = await simpanProfil(sesi.id, S.profil);
    if (g === 'nama-dipakai') { S.profil = { ...S.profil, nama: '' }; profilAktif = S.profil; toast('Nama sudah dipakai pemain lain. Pilih nama baru.', 'r'); }
  }
  simpan(S);
  if (pindahLayar) setMode(S.profil?.nama ? 'club' : 'karakter');
}

/** Keluar dari akun: data lokal dikosongkan supaya pengguna berikutnya di perangkat ini tidak melihat progres orang lain. */
function kosongkanLokal(): void {
  Object.assign(P, pemainBaru());
  S.profil = null; S.club = null; S.akun = null;
  gantiAvatar(PROFIL_BAKU);
}

async function keluarAkun(): Promise<void> {
  if (S.akun?.id) { await keluarCloud(); kosongkanLokal(); } else S.akun = null;
  simpan(S); setMode('daftar');
}

/**
 * Gambar pratinjau club untuk kartu pilihan: lantai atas dilihat dari sudut tinggi. Diambil dari adegan yang sama
 * (satu kali per club) dengan kamera sementara, lalu semuanya dikembalikan.
 */
const pratinjauClubCache: Record<string, string> = {};
function ambilPratinjau(): Record<string, string> {
  if (pratinjauClubCache[klub.id]) return pratinjauClubCache;
  if (kanvas.width === 0 || kanvas.height === 0) return pratinjauClubCache; // jendela belum punya ukuran (tab tersembunyi): tanpa foto
  const H = gedung.tinggiLantai;
  const kamAsli = kamera.position.clone(), qAsli = kamera.quaternion.clone();
  avatar.grup.visible = false; kamera.clearViewOffset();
  kamera.position.set(-12, H + 4.8, 10.5); kamera.lookAt(3, H + 0.6, -3); kamera.updateMatrixWorld();
  dunia.perbarui(waktu, new THREE.Vector3(0, H, 6), false, kamera.position, true);
  renderer.render(dunia.scene, kamera);
  const W = kanvas.width, T = kanvas.height, sw = Math.min(W, T * 1.5), sh = sw / 1.5;
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 240;
  (cv.getContext('2d') as CanvasRenderingContext2D).drawImage(kanvas, (W - sw) / 2, (T - sh) / 2, sw, sh, 0, 0, 360, 240);
  pratinjauClubCache[klub.id] = cv.toDataURL('image/jpeg', 0.85);
  kamera.position.copy(kamAsli); kamera.quaternion.copy(qAsli);
  avatar.grup.visible = mode !== 'daftar'; geserPandang();
  return pratinjauClubCache;
}

let yawPutar = 0, putarTahan: -1 | 0 | 1 = 0;
/** true saat layar karakter dibuka dari Pengaturan: yang diubah hanya penampilan, tubuh dan progres tetap. */
let sedangUbah = false;

/* ---------- layar dan mode ---------- */
let terpilih = klub.id;
const klubTerpilih = (): Club => CLUB.find((c) => c.id === terpilih) ?? (CLUB[0] as Club);
const taruh = (c: Club): void => { pos.set(c.denah.spawn.x, 0, c.denah.spawn.z); yawBadan = c.denah.spawn.yaw; masuk = !c.denah.gerbang; };

/** Di HP, game dirancang untuk landscape. Potret tetap bisa dimainkan; sarannya muncul sekali per sesi. */
let sudahSaranLandscape = false;
function sarankanLandscape(): void {
  if (sudahSaranLandscape || !matchMedia('(pointer:coarse) and (orientation:portrait)').matches) return;
  sudahSaranLandscape = true;
  setTimeout(() => toast('Putar HP ke landscape untuk tampilan terbaik.'), 800);
}

function setMode(m: Mode): void {
  tutupAkun();
  mode = m; akhiriPakai(); snapKam = true;
  document.body.dataset.mode = m;
  bannerUntukMode(m);
  avatar.grup.visible = m !== 'daftar';
  dunia.latarGanti.visible = m === 'karakter';
  if (m === 'main') mulaiRuang(); else akhiriRuang();
  if (m === 'main') sarankanLandscape();
  geserPandang();
  if (m === 'daftar') {
    taruh(klubTerpilih()); kam.yaw = 0.4; kam.pitch = 0.35;
    layarDaftar({
      cloud: cloudAktif,
      onLanjut(akun) { S.akun = akun; simpan(S); setMode(S.profil ? 'club' : 'karakter'); },
      onMainSekarang: mainSekarang,
      onGoogle: masukGoogle,
      onKirimKode: kirimKode,
      onCekKode: (email, kode) => cekKode(email, kode),
    });
  } else if (m === 'karakter') {
    pos.set(0, 0, 19); yawBadan = 0.34; yawPutar = 0.34; putarTahan = 0; kam.yaw = 0; kam.pitch = 0.1; masuk = !klub.denah.gerbang;
    layarKarakter(profilAktif, {
      onUbah: gantiAvatar,
      onPutarTahan(arah) { putarTahan = arah; },
      onRayakan() { lompat.v = 6.5; squash.set(0.86, 1.22, 0.86); sfx.sempurna(); },
      suaraNyala, onSuara: () => { aturSuara(!suaraNyala()); tampilSuara(); sfx.klik(); }, klik: () => sfx.klik(),
      ubah: sedangUbah ? { onBatal() { gantiAvatar(S.profil ?? profilAktif); sedangUbah = false; setMode('club'); } } : undefined,
      async onSelesai(pr) {
        if (S.akun?.id) {
          const g = await simpanProfil(S.akun.id, pr);
          if (g === 'nama-dipakai') return 'Nama sudah dipakai pemain lain. Pilih nama lain.';
          if (g) return 'Gagal menyimpan ke akunmu. Coba lagi.';
        }
        gantiAvatar(pr);
        S.profil = pr;
        if (!sedangUbah) Object.assign(P, bentukAwal(pr.bentuk)); // karakter baru mulai dari bentuk pilihannya; mengubah penampilan tidak mereset tubuh
        sedangUbah = false;
        simpan(S); setMode('club');
      },
    });
  } else if (m === 'club') {
    taruh(klubTerpilih()); kam.yaw = 0; kam.pitch = 0.3;
    layarClub({
      profil: profilAktif, lv: P.lv, terpilih, pratinjau: ambilPratinjau(),
      // Dunia dibangun untuk satu club; club lain berarti simpan pilihan lalu muat ulang.
      // Dunia dibangun untuk satu club, jadi ganti club = muat ulang; layar muat menutupi peralihannya (lihat pindahClub).
      onPilih(id) { terpilih = id; if (id !== klub.id) pindahClub(id); },
      onMain() { setMode('main'); },
      onKeluar() { void keluarAkun(); },
      onAkun: bukaAkun,
    });
  } else {
    sembunyiLayar();
    S.club = terpilih; simpan(S);
    taruh(klubTerpilih());
    kam.yaw = 0; kam.pitch = 0.5; kam.jarak = 6.8;
    pasangPotret(profilAktif);
    efek.debu(pos.x, pos.z, 6, 0.8);
  }
}
(document.getElementById('dialog') as HTMLElement).addEventListener('pointerdown', (e) => { e.preventDefault(); lanjutDialog(); });
(document.getElementById('tombolInventory') as HTMLElement).addEventListener('click', () => {
  if (mode !== 'main') return;
  sfx.klik();
  bukaToko({ pemain: () => P, profil: () => profilAktif, saatPilih: pilihGaya });
});

/* ---------- toko gaya ---------- */
let belian: { kat: KategoriGaya; item: ItemGaya } | null = null;
/** Pakai warna yang sudah dimiliki: penampilan diganti dan disimpan ke akun (tabel profil ditulis pemiliknya sendiri). */
function pakaiGaya(kat: KategoriGaya, warna: number): void {
  const pr: Profil = { ...profilAktif, [kat]: warna };
  gantiAvatar(pr); S.profil = pr; simpan(S); pasangPotret(pr);
  if (S.akun?.id) void simpanProfil(S.akun.id, pr).then((g) => { if (g) toast('Gaya belum tersimpan', 'r', 'Periksa koneksi lalu coba lagi'); });
  segarkanToko();
}
function pilihGaya(kat: KategoriGaya, item: ItemGaya): void {
  if (punyaGaya(P, kat, item.warna)) { sfx.klik(); pakaiGaya(kat, item.warna); return; }
  if (P.koin < item.harga) { saatBeliGagal('koin kurang'); return; }
  if (otoritasServer && ruang) { belian = { kat, item }; ruang.beli(kat, item.warna); return; }
  const b = beliGaya(P, kat, item.warna);
  if (!b.ok) { saatBeliGagal(b.alasan); return; }
  belian = { kat, item }; saatBeliBerhasil();
}
function saatBeliBerhasil(): void {
  const b = belian; belian = null;
  if (!b) { segarkanToko(); return; }
  sfx.sempurna(); popup('GAYA BARU TERBUKA', 'amber');
  pakaiGaya(b.kat, b.item.warna);
}
function saatBeliGagal(alasan: string): void {
  belian = null; sfx.meleset();
  if (alasan === 'koin kurang') toast('Koin Kurang', 'r', 'Selesaikan latihan atau target harian untuk menambah koin');
  else if (alasan === 'butuh akun') toast('Butuh akun', 'r', 'Masuk dulu untuk membeli gaya');
  else toast('Belum bisa membeli', 'r', 'Coba lagi sebentar lagi');
  segarkanToko();
}
/** Pindah club: layar muat memudar masuk dulu, baru halaman dimuat ulang; setelah dunia baru tergambar, layar muat memudar keluar. */
function pindahClub(id: string): void {
  S.club = id; simpan(S);
  const nama = CLUB.find((c) => c.id === id)?.nama ?? 'club';
  try { sessionStorage.setItem('gw-pindah', nama); } catch { /* tanpa teks khusus */ }
  sfx.klik();
  const m = document.getElementById('muat') as HTMLElement;
  (document.getElementById('muatTeks') as HTMLElement).textContent = `Pindah ke ${nama}`;
  m.hidden = false; m.classList.add('pergi');
  requestAnimationFrame(() => { m.classList.remove('pergi'); setTimeout(() => location.reload(), 480); });
}
/** Sembunyikan layar muat setelah beberapa bingkai pertama (dunia, bayangan, dan potret sudah siap). */
function tutupMuat(): void {
  const m = document.getElementById('muat') as HTMLElement | null;
  if (!m || m.hidden || m.classList.contains('pergi')) return;
  try { sessionStorage.removeItem('gw-pindah'); } catch { /* abaikan */ }
  m.classList.add('pergi');
  setTimeout(() => { m.hidden = true; }, 500);
}

/** Panel detail akun: dari pil profil di layar pilih club dan dari pil profil HUD di dalam game. */
function bukaAkun(): void {
  sfx.klik();
  panelAkun({
    profil: profilAktif, pemain: P, akun: S.akun, namaClub: klub.nama, muatDetail: detailAkun, klik: () => sfx.klik(),
    onUbahKarakter: () => { sedangUbah = true; setMode('karakter'); },
    onKeluar: () => {
      // Akun anonim tidak bisa dibuka lagi setelah keluar: progresnya hilang. Tanyakan dulu.
      if (S.akun?.anonim && !confirm('Kamu belum menyimpan akun. Kalau keluar sekarang, progresmu hilang. Tetap keluar?')) return;
      void keluarAkun();
    },
    ...(S.akun?.anonim ? {
      onSimpanGoogle: () => { void simpanDenganGoogle().then((g) => { if (g) toast(g, 'r'); }); },
      onSimpanEmail: () => panelSimpanEmail({ kirim: simpanDenganEmail, cek: (email, kode) => cekKode(email, kode, true) }),
    } : {}),
  });
}
document.querySelector('.profilPil')?.addEventListener('click', () => { if (mode === 'main') bukaAkun(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && akunTerbuka()) tutupAkun(); });

(document.getElementById('tombolPenuh') as HTMLElement).addEventListener('click', alihPenuh);
(document.getElementById('tombolSetelan') as HTMLElement).addEventListener('click', () => {
  if (mode === 'main') panelSetelan({
    onPasang: bisaDipasang() ? () => { void pasang(); } : undefined,
    masuk: !!S.akun?.id, onUbahKarakter: () => { sedangUbah = true; setMode('karakter'); }, onMenuClub: () => setMode('club'),
    onKeluar: () => {
      // Akun anonim tidak bisa dibuka lagi setelah keluar: progresnya hilang. Tanyakan dulu.
      if (S.akun?.anonim && !confirm('Kamu belum menyimpan akun. Kalau keluar sekarang, progresmu hilang. Tetap keluar?')) return;
      void keluarAkun();
    },
    anonim: S.akun?.anonim ? {
      onGoogle: () => { void simpanDenganGoogle().then((g) => { if (g) toast(g, 'r'); }); },
      onEmail: () => panelSimpanEmail({ kirim: simpanDenganEmail, cek: (email, kode) => cekKode(email, kode, true) }),
    } : undefined,
  });
});
pasangSosial({
  saatChat: (teks) => ruang?.chat(teks),
  saatEmote: (kode) => ruang?.emote(kode),
  saatPemain: () => panelPemain(() => kerumunan.daftar(), {
    diblokir: () => diblokir,
    bisaLapor: (id) => !!S.akun?.id && !S.akun.anonim && punyaAkun(id), // akun anonim tidak boleh melapor (RLS)
    saatBlokir(id, b) {
      if (b) { diblokir.add(id); gelembung.hapus(id); } else diblokir.delete(id);
      kerumunan.aturSenyap(diblokir);
      const saya = S.akun?.id;
      if (saya && punyaAkun(id)) void (b ? simpanBlokir(saya, id) : hapusBlokir(saya, id)).then((ok) => { if (!ok) toast('Blokir belum tersimpan di akunmu. Berlaku selama sesi ini.', 'r'); });
      toast(b ? 'Pemain diblokir.' : 'Blokir dibuka.', b ? 'r' : 'b');
    },
    saatLapor(id, alasan) {
      const saya = S.akun?.id;
      if (!saya) return;
      void kirimLaporan(saya, id, alasan).then((ok) => toast(ok ? 'Laporan terkirim. Terima kasih.' : 'Laporan gagal dikirim. Coba lagi.', ok ? 'b' : 'r'));
    },
  }),
});
pasangIkon();

/* ---------- loop ---------- */
const sudut = (a: number, b: number, k: number) => {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * k;
};
let bingkai = 0, tSimpan = 0;
let terakhir = performance.now();
const arahMaju = new THREE.Vector3(), arahKanan = new THREE.Vector3(), tujuan = new THREE.Vector3(), ideal = new THREE.Vector3();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - terakhir) / 1000);
  terakhir = now; waktu += dt;

  const r = masukan.ambilPutar();
  if (mode !== 'karakter') kam.yaw += r.yaw;
  kam.pitch = Math.max(0.12, Math.min(1.2, kam.pitch + r.pitch));
  if (mode === 'main') kam.jarak = Math.max(2.6, Math.min(kamBebas ? 24 : 16.5, kam.jarak + r.zoom * 1.2));
  terapkanCahaya(dt);
  if (mode === 'daftar' || mode === 'club') kam.yaw += dt * 0.12;

  let pose: Pose = 'diam', kec = 0, tinggi = 0;
  const g = masukan.gerak, mag = Math.hypot(g.x, g.y);

  if (mode === 'main' && pakai) {
    if (mag > 0.4) akhiriPakai('selesai');
    else {
      pakai.t += dt;
      pose = pakai.alat.jenis; kec = 1; tinggi = TEMPAT[pakai.alat.jenis].off[1];
      mini.perbarui(dt, P.energi);
    }
  }
  if (mode === 'main' && spot && mag > 0.4) berhentiSpot();
  const beku = dialogAktif() || pindaiAktif() || panelTerbuka() || akunTerbuka();
  if (mode === 'main' && !pakai && !spot && !beku) {
    if (mag > 0.05) {
      // Lari menguras energi (aturan yang sama dengan server); di bawah batasnya pemain hanya bisa berjalan.
      const lari = masukan.lari && P.energi > MINI.lari.energiLari;
      if (lari) kurasLari(P, dt);
      const lajuMaks = lari ? 5.6 : 3.25;
      arahMaju.set(-Math.sin(kam.yaw), 0, -Math.cos(kam.yaw));
      arahKanan.set(Math.cos(kam.yaw), 0, -Math.sin(kam.yaw));
      tujuan.set(0, 0, 0).addScaledVector(arahMaju, g.y).addScaledVector(arahKanan, g.x);
      const n = tujuan.length();
      if (n > 0.001) {
        tujuan.multiplyScalar(1 / Math.max(1, n));
        lajuSaatIni += (lajuMaks * Math.min(1, n) - lajuSaatIni) * Math.min(1, dt * 11);
        pos.addScaledVector(tujuan, lajuSaatIni * dt);
        yawBadan = sudut(yawBadan, Math.atan2(tujuan.x, tujuan.z), Math.min(1, dt * 12));
        pose = lari ? 'lari' : 'jalan'; kec = Math.min(1, n);
      }
      dorong(pos, dunia.tabrak, lantaiDari(gedung, pos.y));
      // Pengaman terakhir; tembok sudah menahan pemain di dalam gedung.
      pos.x = Math.max(-gedung.hx + RADIUS, Math.min(gedung.hx - RADIUS, pos.x));
      pos.z = Math.max(-gedung.hz + RADIUS, Math.min(gedung.hz - RADIUS, pos.z));
      pos.y = tinggiTanah(gedung, pos.x, pos.z, pos.y);
    }
    else lajuSaatIni += (0 - lajuSaatIni) * Math.min(1, dt * 12);
    pulih(P, dt, mag < 0.05);
    metabolisme(P, dt);
  }

  // Lompat dan squash-stretch: regang saat di udara, pipih sesaat saat mendarat, lalu kembali halus.
  if (lompat.y > 0 || lompat.v > 0) {
    lompat.y += lompat.v * dt; lompat.v -= 17 * dt;
    const regang = Math.max(1, Math.min(1.18, 1 + Math.abs(lompat.v) * 0.025)), balik = 1 / Math.sqrt(regang);
    squashTuju.set(balik, regang, balik);
    if (lompat.y <= 0) { lompat.y = 0; lompat.v = 0; efek.mendarat(pos.x, pos.y, pos.z); squash.set(1.18, 0.78, 1.18); squashTuju.set(1, 1, 1); }
    else if (!pakai) pose = 'lompat';
  } else squashTuju.set(1, 1, 1);
  squash.lerp(squashTuju, Math.min(1, dt * 14));
  avatar.grup.scale.set(0.85 * squash.x, 0.85 * squash.y, 0.85 * squash.z);
  avatar.grup.position.set(pos.x, pos.y + tinggi + lompat.y + (mode === 'karakter' ? TINGGI_PEDESTAL : 0), pos.z);
  avatar.grup.rotation.y = yawBadan;
  animasiAvatar(avatar, dt, kec, pose, waktu, pakai ? dunia.bagianAlat.get(pakai.alat.id) : undefined, mini.lajuAnimasi());
  if (mode === 'main') efek.ikuti(avatar, dt, pose, pos.y);
  // Studio creator: tombol putar ditahan memutar karakter terus, dan geser di layar memutar karakter (bukan kamera).
  if (mode === 'karakter') { yawPutar += putarTahan * dt * 2.4 - r.yaw * 2; yawBadan = sudut(yawBadan, yawPutar, Math.min(1, dt * 12)); }
  const sasaran = mode === 'karakter' ? bentukAwal(profilAktif.bentuk) : P;
  const kb = 1 - Math.exp(-dt * (mode === 'karakter' ? 5 : 2));
  tampilTubuh.lemak += (sasaran.lemak - tampilTubuh.lemak) * kb;
  tampilTubuh.otot += (sasaran.otot - tampilTubuh.otot) * kb;
  terapkanTubuh(avatar, tampilTubuh.lemak, tampilTubuh.otot);

  // Kamera orbit halus mengikuti pemain.
  let jarak = kam.jarak, laju = 9;
  if (mode === 'daftar') { tujuan.set(0, 2, 0); jarak = 28; laju = 3; }
  // Studio creator (mockup): karakter di kiri layar, panel di kanan; di layar sempit potret karakter di tengah.
  else if (mode === 'karakter') { tujuan.set(pos.x + (innerWidth >= 640 && innerWidth > innerHeight * 0.9 ? 1.35 : 0), pos.y + 1.05, pos.z); jarak = 5.4; laju = 5; }
  else if (mode === 'club') { tujuan.set(pos.x, pos.y + 1.1, pos.z); jarak = 9; laju = 3; }
  else if (kamBebas) tujuan.set(0, lantaiDari(gedung, pos.y) * gedung.tinggiLantai + 1.4, 0);
  else tujuan.set(pos.x, pos.y + 1.2, pos.z);
  const cp = Math.cos(kam.pitch);
  ideal.set(tujuan.x + Math.sin(kam.yaw) * cp * jarak, tujuan.y + Math.sin(kam.pitch) * jarak, tujuan.z + Math.cos(kam.yaw) * cp * jarak);
  if (snapKam) { kamPos.copy(ideal); snapKam = false; } else kamPos.lerp(ideal, 1 - Math.exp(-dt * laju));
  kamera.position.copy(kamPos); kamera.lookAt(tujuan);

  // Cincin penanda alat terdekat
  const dekat = pakai || beku || mode !== 'main' ? null : terdekat();
  if (dekat?.alat) {
    const al = dekat.alat;
    cincin.visible = true; cincin.position.set(al.x, (al.lantai ? gedung.tinggiLantai : 0) + 0.1, al.z);
    const sk = 1 + Math.sin(waktu * 5) * 0.06;
    cincin.scale.set(sk * Math.max(1, al.w * 0.8), sk * Math.max(1, al.d * 0.6), 1);
    cincin.rotation.z = -al.rot;
    (cincin.material as THREE.MeshBasicMaterial).color.set(dekat.ok ? 0x38bdf8 : 0x6a739f);
  } else cincin.visible = false;
  if (spot) tampilkanPrompt(matchMedia('(pointer:coarse)').matches ? 'Kamu spotter · gerak atau ketuk Berhenti' : 'Kamu spotter · gerak untuk berhenti', true, 'Berhenti');
  else if (dekat) tampilkanPrompt(dekat.label, dekat.ok, dekat.aksi); else tampilkanPrompt(null);

  kirimPosisi(now, pose === 'lari' ? 'lari' : pose === 'jalan' ? 'jalan' : 'diam');
  dunia.perbarui(waktu, pos, masuk, kamera.position);
  kerumunan.perbarui(dt, waktu, dunia.gedung.lantai2Terlihat);
  gelembung.perbarui(dt);
  efek.perbarui(dt, waktu, pos, kamera.position, mode === 'main' || mode === 'club');
  if (buram) {
    buram.enabled = mode === 'main' && !kurangiGerak.matches;
    if (buram.enabled) {
      buram.dt = dt; buram.sasaran.length = 0;
      buram.sasaran.push(avatar.grup, ...gelembung.daftar());
      const b = pakai && dunia.bagianAlat.get(pakai.alat.id);
      if (b) buram.sasaran.push(...Object.values(b));
      kerumunan.bergerak(kamera.position, buram.sasaran);
    } else buram.putus();
  }
  if (komposer) komposer.render(); else renderer.render(dunia.scene, kamera);

  if (mode === 'main') {
    // Popup (+XP, PERFECT) muncul di atas kepala; titiknya diproyeksikan ke layar tiap bingkai.
    proyeksi.set(pos.x, pos.y + 2.1, pos.z).project(kamera);
    titikKepala.x = proyeksi.z < 1 ? (proyeksi.x * 0.5 + 0.5) * innerWidth : -1;
    titikKepala.y = (-proyeksi.y * 0.5 + 0.5) * innerHeight;
  }
  if (bingkai === 8) setTimeout(tutupMuat, 120);
  if (++bingkai % 6 === 0 && mode === 'main') { perbaruiHud(P, { nama: profilAktif.nama, zona: gedung.satuLantai ? klub.nama : `Lantai ${lantaiDari(gedung, pos.y) + 1}`, koin: P.koin, kkal: P.kkal }); tampilkanTarget(daftarTarget(P, Date.now())); }
  tSimpan += dt;
  if (tSimpan > 8) { tSimpan = 0; simpan(S); }
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) simpan(S); });
window.addEventListener('beforeunload', () => simpan(S));

// Di pengembangan, pakaiAlat(id) memulai latihan tanpa batas waktu supaya gerakan bisa diamati lama.
if (import.meta.env.DEV) (window as unknown as { __ftl: unknown }).__ftl = { info: renderer.info, pos, kam, P, S, efek, buram, kilau: () => efek.kilauTangan(avatar, 9, WARNA_KILAU.emas), ALAT: klub.alat, gedung, setMode, dunia, kerumunan, ruang: () => ruang, pakaiAlat: (id: string) => { const a = klub.alat.find((x) => x.id === id); if (!a) return; const tp = titikPakai(a); pos.set(tp.x, tp.y, tp.z); yawBadan = tp.yaw;  pakai = { alat: { ...a, durasi: 1e9 }, t: 0, mulai: performance.now() }; }, lantai: () => lantaiDari(gedung, pos.y) };
if (cloudAktif) {
  // Sesi dipulihkan (atau dibuat dari tautan email) sebelum layar pertama dipilih.
  const sesi = await sesiSaatIni();
  if (sesi) { await mulaiSesi(sesi, false); history.replaceState(null, '', location.pathname); }
  else if (S.akun?.id) { kosongkanLokal(); simpan(S); } // sesi kedaluwarsa atau dicabut di tempat lain
  padaUbahSesi((s, peristiwa) => {
    if (s && S.akun?.id !== s.id) void mulaiSesi(s, true); // masuk dari tab lain, lewat Google, atau main tanpa daftar
    else if (s && S.akun && !!S.akun.anonim !== s.anonim) {
      // Akun anonim baru saja disimpan ke Google atau email: akunnya sama, progresnya tetap.
      S.akun = { ...S.akun, anonim: s.anonim, email: s.email }; simpan(S);
      if (!s.anonim) toast('Progres aman: akunmu sudah tersimpan.', 'b');
    }
    else if (!s && peristiwa === 'SIGNED_OUT' && S.akun?.id) { kosongkanLokal(); simpan(S); setMode('daftar'); }
  });
}
if (COBA) {
  // Langsung ke dalam club yang sedang dicoba; profil dipakai kalau ada, kalau belum ada pemain membuat karakter dulu.
  setMode(S.profil?.nama ? 'main' : 'karakter');
  setTimeout(() => toast(klubDraf ? `Mode coba: ${klub.nama} dari builder, tanpa multiplayer.` : 'Draf builder tidak valid. Memakai club biasa.', klubDraf ? 'b' : 'r'), 600);
} else setMode(S.akun ? (S.profil?.nama ? 'club' : 'karakter') : 'daftar');
requestAnimationFrame(loop);

// PWA: service worker hanya di build produksi. Di pengembangan, cache justru menyembunyikan perubahan.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  const daftarSw = (): void => { navigator.serviceWorker.register('/sw.js').catch(() => { /* tanpa service worker game tetap jalan, hanya tidak bisa dipasang */ }); };
  // Modul ini punya `await` di tingkat atas, jadi `load` bisa sudah lewat saat baris ini dijalankan.
  if (document.readyState === 'complete') daftarSw(); else window.addEventListener('load', daftarSw, { once: true });
}
