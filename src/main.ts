import './style.css';
import * as THREE from 'three';
import type { DefAlat } from './data/alat';
import { CLUB, type Club } from './data/club';
import { buatAvatar, terapkanTubuh, type Avatar } from './render/avatar';
import { animasiAvatar, pulihkanBagian, type Pose } from './render/gerakan';
import { buatDunia, type Tabrak } from './render/dunia';
import type { Interaksi } from './sim/denah';
import { buatEfek } from './render/efek';
import { garis } from './render/garis';
import { lantaiDari, tinggiTanah } from './sim/lantai';
import { TEMPAT, titikPakai as titikPakaiDi } from './sim/tempat';
import { PROFIL_BAKU, type Profil } from './sim/profil';
import { muat, simpan } from './sim/save';
import { bentukAwal, bisaPakai, metabolisme, pemainBaru, pulih, selesaiPakai } from './sim/state';
import { pilihProgres } from './sim/sinkron';
import { keluarCloud, kirimTautan, masukGoogle, padaUbahSesi, sesiSaatIni, type Sesi } from './net/akun';
import { catatLatihan, muatCloud, simpanProfil, simpanProgres } from './net/cloud';
import { cloudAktif } from './net/supabase';
import { sambungRuang, SELANG_POS_MS, type Ruang } from './net/ruang';
import { tokenSaatIni } from './net/akun';
import { Kerumunan } from './render/kerumunan';
import { pasangIkon } from './ui/ikon';
import { panelInventory, panelSetelan, panelTerbuka } from './ui/panel';
import { gambarPeta, pasangPeta, pasangPotret, tampilkanOnline, perbaruiHud, tampilkanPrompt, tampilkanProgres, teksKomik, toast } from './ui/hud';
import { bukaDialog, dialogAktif, lanjutDialog, pindaiAktif, pindaiWajah } from './ui/dialog';
import { pasangMasukan } from './ui/input';
import { layarClub, layarDaftar, layarKarakter, sembunyiLayar } from './ui/layar';

const kanvas = document.getElementById('c') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas: kanvas, antialias: true });
renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping; // toon butuh warna datar yang jenuh, bukan kurva film

const kamera = new THREE.PerspectiveCamera(50, 1, 0.1, 320);
type Mode = 'daftar' | 'karakter' | 'club' | 'main';
let mode: Mode = 'daftar';

const S = muat();
const P = S.p;
/** Satu club aktif per muatan halaman; ganti club = simpan lalu muat ulang. */
const klub = CLUB.find((c) => c.id === S.club) ?? (CLUB[0] as Club);
const gedung = klub.denah.gedung;
// Tulisan di kanvas (papan, mural) memakai huruf web; tunggu sebentar agar tidak jatuh ke huruf cadangan.
await Promise.race([
  Promise.all(['italic 800 48px "Barlow Condensed"', '800 48px "Plus Jakarta Sans"', '400 48px Bangers'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 2000)),
]).catch(() => undefined);
const dunia = buatDunia(klub);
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
  dunia.scene.remove(avatar.grup);
  avatar = pasangAvatar(pr);
}
const efek = buatEfek(dunia.scene);
const kerumunan = new Kerumunan(dunia.scene, gedung, klub.alat, dunia.bagianAlat);
pasangPeta(gedung, klub.alat);

const cincin = new THREE.Mesh(
  new THREE.RingGeometry(0.85, 1.05, 40),
  new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
);
cincin.rotation.x = -Math.PI / 2; cincin.visible = false;
dunia.scene.add(cincin);

function ukuran(): void {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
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
const kamPos = new THREE.Vector3();
let waktu = 0;
let snapKam = true;
const tampilTubuh = { lemak: P.lemak, otot: P.otot };

interface Pakai { alat: DefAlat; t: number }
let pakai: Pakai | null = null;

const titikPakai = (a: DefAlat) => titikPakaiDi(gedung, a);

/** Akhiri latihan (selesai atau batal): bagian alat dikembalikan ke tempatnya. */
function akhiriPakai(kabari = true): void {
  if (pakai) {
    pulihkanBagian(dunia.bagianAlat.get(pakai.alat.id));
    if (kabari) ruang?.selesai(pakai.alat.id);
  }
  pakai = null;
}

const masukan = pasangMasukan(kanvas);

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

interface Sasaran { alat?: DefAlat; itu?: Interaksi; label: string; ok: boolean }
function terdekat(): Sasaran | null {
  const lv = lantaiDari(gedung, pos.y);
  let terbaik: Sasaran | null = null, skor = 1;
  for (const a of klub.alat) {
    if ((a.lantai ?? 0) !== lv) continue;
    const k = Math.hypot(a.x - pos.x, a.z - pos.z) / JARAK_PAKAI;
    if (k >= skor) continue;
    const pemakai = ruang?.klaim.get(a.id), lain = pemakai !== undefined && pemakai !== ruang?.id;
    const ok = !lain && bisaPakai(P, a).ok;
    skor = k; terbaik = { alat: a, label: lain ? `Dipakai ${kerumunan.nama(pemakai) ?? 'pemain lain'}` : ok ? `Pakai ${a.nama}` : 'Energi kurang', ok };
  }
  if (lv === 0) for (const i of dunia.gedung.interaksi) {
    if (i.jenis === 'gerbang' && masuk) continue;
    const k = Math.hypot(i.x - pos.x, i.z - pos.z) / i.radius;
    if (k < skor) { skor = k; terbaik = { itu: i, label: i.label, ok: true }; }
  }
  return terbaik;
}

masukan.saatAksi = () => {
  if (dialogAktif()) { lanjutDialog(); return; }
  if (pindaiAktif() || mode !== 'main') return;
  if (pakai) { akhiriPakai(); toast('Latihan dibatalkan.', 'r'); return; }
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
  if (pemakai && pemakai !== ruang?.id) { toast(`${a.nama} sedang dipakai ${kerumunan.nama(pemakai) ?? 'pemain lain'}.`, 'r'); return; }
  const ok = bisaPakai(P, a);
  if (!ok.ok) { toast(ok.alasan ?? '', 'r'); return; }
  const tp = titikPakai(a);
  efek.debu(pos.x, pos.z, 5, 0.7, pos.y);
  pos.set(tp.x, tp.y, tp.z); yawBadan = tp.yaw;
  ruang?.minta(a.id); // server memutuskan; kalau ditolak, latihan dibatalkan lewat saatDitolak
  pakai = { alat: a, t: 0 };
};

function selesaiLatihan(a: DefAlat): void {
  const h = selesaiPakai(P, a);
  teksKomik(`+${h.xp} XP!`);
  toast(`${h.stat} naik`, 'b');
  const persen = (x: number) => `${Math.abs(x * 100).toFixed(1)}%`;
  if (h.dLemak < -0.0005) toast(`Lemak turun ${persen(h.dLemak)}`, 'b');
  if (h.dOtot > 0.0005) toast(`Otot naik ${persen(h.dOtot)}`, 'b');
  else if (h.stat === 'kekuatan') toast('Otot mentok. Naik level dulu.', 'r');
  if (h.naikLv) setTimeout(() => teksKomik(`LEVEL ${P.lv}!`, 'lv'), 700);
  efek.debu(pos.x, pos.z, 8, 1, pos.y);
  simpan(S);
  void dorongCloud();
  if (S.akun?.id) catatLatihan(S.akun.id, klub.id, a, h);
}

/* ---------- multiplayer ---------- */
const WS_URL = import.meta.env.VITE_WS_URL;
let ruang: Ruang | null = null;
let tPosKirim = 0, posTerkirim = { x: 0, y: 0, z: 0, yaw: 0, pose: 'diam' };
const ALASAN: Record<string, string> = { 'sedang dipakai': 'Alat sedang dipakai pemain lain.', 'terlalu jauh': 'Terlalu jauh dari alat.', 'beda lantai': 'Alat ada di lantai lain.', 'alat tidak ada': 'Alat tidak ditemukan.' };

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
      if (st === 'online') tampilkanOnline(kerumunan.jumlah() + 1);
      else if (st === 'ditolak') { tampilkanOnline(null); if (pesan) toast(pesan, 'r'); }
      else if (st === 'putus') { tampilkanOnline(1, true); kerumunan.bersihkan(); if (pesan) toast(pesan, 'r'); }
    },
    saatMasuk(_id, daftar) { kerumunan.atur(daftar); tampilkanOnline(kerumunan.jumlah() + 1); },
    saatDatang(p) { kerumunan.tambah(p); tampilkanOnline(kerumunan.jumlah() + 1); toast(`${p.nama} masuk gym`, 'b'); },
    saatPergi(id) { kerumunan.hapus(id); tampilkanOnline(kerumunan.jumlah() + 1); },
    saatSnap(p) { kerumunan.siaran(p); },
    saatKlaim(m) { if (m.id !== ruang?.id) kerumunan.klaim(m.id, m.alat, m.x, m.y, m.z, m.yaw); },
    saatLepas(alat) { kerumunan.lepas(alat); },
    saatDitolak(alat, alasan) {
      if (pakai?.alat.id === alat) { akhiriPakai(false); toast(ALASAN[alasan] ?? 'Alat tidak bisa dipakai sekarang.', 'r'); }
    },
    saatKoreksi(x, y, z) { pos.set(x, y, z); },
  });
}
function akhiriRuang(): void { ruang?.tutup(); ruang = null; kerumunan.bersihkan(); tampilkanOnline(null); }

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
// Simpanan lokal tetap sumber utama saat bermain; cloud didorong saat ada perubahan berarti dan ditarik saat masuk.
let progresTerunggah = '';
let sedangDorong = false, perluDorong = false;
/** Tanpa energi: energi pulih tiap detik dan tidak layak memicu unggahan. */
const kunciProgres = (): string => `${P.lv}|${P.xp}|${P.sesi}|${P.lemak.toFixed(2)}|${P.otot.toFixed(2)}|${S.club}`;

async function dorongCloud(): Promise<void> {
  const id = S.akun?.id;
  if (!cloudAktif || !id) return;
  if (sedangDorong) { perluDorong = true; return; }
  sedangDorong = true;
  try {
    const kp = kunciProgres();
    if (kp !== progresTerunggah) {
      const g = await simpanProgres(id, P, S.club);
      if (g === 'usang') { toast('Progres diperbarui dari perangkat lain.'); await mulaiSesi({ id, email: S.akun?.email ?? null }, false); }
      else if (!g) progresTerunggah = kp;
    }
  } finally { sedangDorong = false; if (perluDorong) { perluDorong = false; void dorongCloud(); } }
}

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
  S.akun = { email: sesi.email, tamu: false, id: sesi.id };
  // Pemain yang sudah membuat karakter sebagai tamu: naikkan ke akun; nama bisa bentrok dengan pemain lain.
  if (!c.profil && S.profil) {
    const g = await simpanProfil(sesi.id, S.profil);
    if (g === 'nama-dipakai') { S.profil = { ...S.profil, nama: '' }; profilAktif = S.profil; toast('Nama sudah dipakai pemain lain. Pilih nama baru.', 'r'); }
  }
  progresTerunggah = putusan.unggah ? '' : kunciProgres();
  simpan(S);
  void dorongCloud();
  if (pindahLayar) setMode(S.profil?.nama ? 'club' : 'karakter');
}

/** Keluar dari akun: data lokal dikosongkan supaya pengguna berikutnya di perangkat ini tidak melihat progres orang lain. */
function kosongkanLokal(): void {
  Object.assign(P, pemainBaru());
  S.profil = null; S.club = null; S.akun = null;
  progresTerunggah = '';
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

let yawPutar = 0;
/** true saat layar karakter dibuka dari Pengaturan: yang diubah hanya penampilan, tubuh dan progres tetap. */
let sedangUbah = false;

/* ---------- layar dan mode ---------- */
let terpilih = klub.id;
const klubTerpilih = (): Club => CLUB.find((c) => c.id === terpilih) ?? (CLUB[0] as Club);
const taruh = (c: Club): void => { pos.set(c.denah.spawn.x, 0, c.denah.spawn.z); yawBadan = c.denah.spawn.yaw; masuk = false; };

function setMode(m: Mode): void {
  mode = m; akhiriPakai(); snapKam = true;
  document.body.dataset.mode = m;
  avatar.grup.visible = m !== 'daftar';
  dunia.latarGanti.visible = m === 'karakter';
  if (m === 'main') mulaiRuang(); else akhiriRuang();
  geserPandang();
  if (m === 'daftar') {
    taruh(klubTerpilih()); kam.yaw = 0.4; kam.pitch = 0.35;
    layarDaftar({
      cloud: cloudAktif,
      onLanjut(akun) { S.akun = akun; simpan(S); setMode(S.profil ? 'club' : 'karakter'); },
      onTautan: kirimTautan,
      onGoogle: masukGoogle,
    });
  } else if (m === 'karakter') {
    pos.set(0, 0, 19); yawBadan = 0; yawPutar = 0; kam.yaw = 0; kam.pitch = 0.12; masuk = false;
    layarKarakter(profilAktif, {
      onUbah: gantiAvatar,
      onPutar(arah) { yawPutar += arah * Math.PI / 4; },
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
        void dorongCloud();
      },
    });
  } else if (m === 'club') {
    void dorongCloud();
    taruh(klubTerpilih()); kam.yaw = 0; kam.pitch = 0.3;
    layarClub({
      profil: profilAktif, lv: P.lv, terpilih, pratinjau: ambilPratinjau(),
      // Dunia dibangun untuk satu club; club lain berarti simpan pilihan lalu muat ulang.
      onPilih(id) { terpilih = id; if (id !== klub.id) { S.club = id; simpan(S); location.reload(); } },
      onMain() { setMode('main'); },
      onKeluar() { void keluarAkun(); },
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
(document.getElementById('tombolInventory') as HTMLElement).addEventListener('click', () => { if (mode === 'main') panelInventory(); });
(document.getElementById('tombolSetelan') as HTMLElement).addEventListener('click', () => {
  if (mode === 'main') panelSetelan({ masuk: !!S.akun?.id, onUbahKarakter: () => { sedangUbah = true; setMode('karakter'); }, onMenuClub: () => setMode('club'), onKeluar: () => void keluarAkun() });
});
pasangIkon();

/* ---------- loop ---------- */
const sudut = (a: number, b: number, k: number) => {
  const d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return a + d * k;
};
let bingkai = 0, tSimpan = 0, tCloud = 0, tDebu = 0;
let terakhir = performance.now();
const arahMaju = new THREE.Vector3(), arahKanan = new THREE.Vector3(), tujuan = new THREE.Vector3(), ideal = new THREE.Vector3();

function loop(now: number): void {
  const dt = Math.min(0.05, (now - terakhir) / 1000);
  terakhir = now; waktu += dt;

  const r = masukan.ambilPutar();
  kam.yaw += r.yaw;
  kam.pitch = Math.max(0.12, Math.min(1.2, kam.pitch + r.pitch));
  if (mode === 'main') kam.jarak = Math.max(4, Math.min(14, kam.jarak + r.zoom * 1.2));
  if (mode === 'daftar' || mode === 'club') kam.yaw += dt * 0.12;

  let pose: Pose = 'diam', kec = 0, tinggi = 0;
  const g = masukan.gerak, mag = Math.hypot(g.x, g.y);

  if (mode === 'main' && pakai) {
    if (mag > 0.4) { akhiriPakai(); toast('Latihan dibatalkan.', 'r'); }
    else {
      pakai.t += dt;
      pose = pakai.alat.jenis; kec = 1; tinggi = TEMPAT[pakai.alat.jenis].off[1];
      if (pakai.t >= pakai.alat.durasi) { const a = pakai.alat; akhiriPakai(); selesaiLatihan(a); }
    }
  }
  const beku = dialogAktif() || pindaiAktif() || panelTerbuka();
  if (mode === 'main' && !pakai && !beku) {
    if (mag > 0.05) {
      const laju = masukan.lari ? 6.8 : 3.9;
      arahMaju.set(-Math.sin(kam.yaw), 0, -Math.cos(kam.yaw));
      arahKanan.set(Math.cos(kam.yaw), 0, -Math.sin(kam.yaw));
      tujuan.set(0, 0, 0).addScaledVector(arahMaju, g.y).addScaledVector(arahKanan, g.x);
      const n = tujuan.length();
      if (n > 0.001) {
        tujuan.multiplyScalar(1 / Math.max(1, n));
        pos.addScaledVector(tujuan, laju * Math.min(1, n) * dt);
        yawBadan = sudut(yawBadan, Math.atan2(tujuan.x, tujuan.z), Math.min(1, dt * 12));
        pose = masukan.lari ? 'lari' : 'jalan'; kec = Math.min(1, n);
      }
      dorong(pos, dunia.tabrak, lantaiDari(gedung, pos.y));
      // Pengaman terakhir; tembok sudah menahan pemain di dalam gedung.
      pos.x = Math.max(-gedung.hx + RADIUS, Math.min(gedung.hx - RADIUS, pos.x));
      pos.z = Math.max(-gedung.hz + RADIUS, Math.min(gedung.hz - RADIUS, pos.z));
      pos.y = tinggiTanah(gedung, pos.x, pos.z, pos.y);
    }
    pulih(P, dt, mag < 0.05);
    metabolisme(P, dt);
  }

  if (pose === 'lari') { tDebu -= dt; if (tDebu <= 0) { tDebu = 0.14; efek.debu(pos.x - Math.sin(yawBadan) * 0.3, pos.z - Math.cos(yawBadan) * 0.3, 1, 1, pos.y); } }
  efek.perbarui(dt);
  avatar.grup.position.set(pos.x, pos.y + tinggi, pos.z);
  avatar.grup.rotation.y = yawBadan;
  animasiAvatar(avatar, dt, kec, pose, waktu, pakai ? dunia.bagianAlat.get(pakai.alat.id) : undefined);
  if (mode === 'karakter') yawBadan = sudut(yawBadan, yawPutar, Math.min(1, dt * 8));
  const sasaran = mode === 'karakter' ? bentukAwal(profilAktif.bentuk) : P;
  const kb = 1 - Math.exp(-dt * (mode === 'karakter' ? 5 : 2));
  tampilTubuh.lemak += (sasaran.lemak - tampilTubuh.lemak) * kb;
  tampilTubuh.otot += (sasaran.otot - tampilTubuh.otot) * kb;
  terapkanTubuh(avatar, tampilTubuh.lemak, tampilTubuh.otot);

  // Kamera orbit halus mengikuti pemain.
  let jarak = kam.jarak, laju = 9;
  if (mode === 'daftar') { tujuan.set(0, 2, 0); jarak = 28; laju = 3; }
  else if (mode === 'karakter') { tujuan.set(pos.x, pos.y + 0.95, pos.z); jarak = 3.6; laju = 6; }
  else if (mode === 'club') { tujuan.set(pos.x, pos.y + 1.1, pos.z); jarak = 9; laju = 3; }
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
    (cincin.material as THREE.MeshBasicMaterial).color.set(dekat.ok ? 0xffc83d : 0x6a739f);
  } else cincin.visible = false;
  if (dekat) tampilkanPrompt(dekat.label, dekat.ok); else tampilkanPrompt(null);
  tampilkanProgres(pakai ? pakai.t / pakai.alat.durasi : null, pakai?.alat.nama);

  kirimPosisi(now, pose === 'lari' ? 'lari' : pose === 'jalan' ? 'jalan' : 'diam');
  dunia.perbarui(waktu, pos, masuk, kamera.position);
  kerumunan.perbarui(dt, waktu, dunia.gedung.lantai2Terlihat);
  renderer.render(dunia.scene, kamera);

  if (++bingkai % 6 === 0 && mode === 'main') { perbaruiHud(P); gambarPeta(pos.x, pos.z, kam.yaw, yawBadan, lantaiDari(gedung, pos.y)); }
  tSimpan += dt;
  if (tSimpan > 8) { tSimpan = 0; simpan(S); }
  // Cloud lebih jarang dari simpanan lokal; latihan selesai, kembali ke menu, dan tab tersembunyi mendorong lebih awal.
  tCloud += dt;
  if (tCloud > 60) { tCloud = 0; void dorongCloud(); }
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { if (document.hidden) { simpan(S); void dorongCloud(); } });
window.addEventListener('beforeunload', () => simpan(S));
setTimeout(() => { const p = document.getElementById('petunjuk'); if (p) p.style.opacity = '0'; }, 9000);

// Di pengembangan, pakaiAlat(id) memulai latihan tanpa batas waktu supaya gerakan bisa diamati lama.
if (import.meta.env.DEV) (window as unknown as { __ftl: unknown }).__ftl = { info: renderer.info, pos, kam, P, S, ALAT: klub.alat, gedung, setMode, dunia, kerumunan, ruang: () => ruang, pakaiAlat: (id: string) => { const a = klub.alat.find((x) => x.id === id); if (!a) return; const tp = titikPakai(a); pos.set(tp.x, tp.y, tp.z); yawBadan = tp.yaw;  pakai = { alat: { ...a, durasi: 1e9 }, t: 0 }; }, lantai: () => lantaiDari(gedung, pos.y) };
if (cloudAktif) {
  // Sesi dipulihkan (atau dibuat dari tautan email) sebelum layar pertama dipilih.
  const sesi = await sesiSaatIni();
  if (sesi) { await mulaiSesi(sesi, false); history.replaceState(null, '', location.pathname); }
  else if (S.akun?.id) { kosongkanLokal(); simpan(S); } // sesi kedaluwarsa atau dicabut di tempat lain
  padaUbahSesi((s, peristiwa) => {
    if (s && S.akun?.id !== s.id) void mulaiSesi(s, true); // masuk dari tab lain atau lewat Google
    else if (!s && peristiwa === 'SIGNED_OUT' && S.akun?.id) { kosongkanLokal(); simpan(S); setMode('daftar'); }
  });
}
setMode(S.akun ? (S.profil?.nama ? 'club' : 'karakter') : 'daftar');
requestAnimationFrame(loop);
