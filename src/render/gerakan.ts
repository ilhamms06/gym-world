/**
 * Gerak badan karakter: berjalan, berlari, dan memakai tiap alat dengan tubuh sungguhan (tiduran di bench, mengayuh,
 * jongkok di smith machine). Tiap bingkai: pose dihitung sebagai `Rangka` (letak pinggul dan putaran tiap tulang), lalu
 * tulang di kerangka avatar (`tulang.ts`) diputar ke sana; kulitnya ikut di GPU. Kaki dan lengan yang harus menyentuh
 * sesuatu (lantai, pedal, pegangan) dihitung dengan IK dua ruas; bagian alat yang mengikuti tangan (palang) dibaca
 * dari posisi tangan.
 *
 * Satuan: avatar memakai satuan model (grup diskalakan 0,85 di dunia); angka dalam meter dunia diubah dengan `M()`.
 * Sudut ruas diukur dari lurus ke bawah dan positif ke depan (+Z avatar).
 */
import * as THREE from 'three';
import type { JenisAlat } from '../data/alat';
import { atur, type Avatar, type Ekspresi } from './avatar';
import { SISI, Y } from './tulang';

export type Pose = 'diam' | 'jalan' | 'lari' | 'lompat' | JenisAlat;
/** Bagian alat yang bergerak (palang, pedal, pegangan), dari `userData.gerak` grup alat. */
export type BagianAlat = Record<string, THREE.Object3D>;

const S = 0.85;
const M = (meter: number): number => meter / S;
const PI = Math.PI;
const jepit = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Panjang ruas (satuan model): paha, betis sampai pergelangan, lengan atas, lengan bawah sampai telapak. */
const PAHA = -Y.lutut, BETIS = Y.lutut - Y.engkel, LENGAN_ATAS = -Y.siku, LENGAN_BAWAH = Y.siku - Y.genggam;
const TINGGI_PINGGUL = Y.pinggul;
const TINGGI_ENGKEL = Y.engkel - Y.sol; // engkel di atas telapak sepatu
/** Ujung depan dan belakang sol diukur dari engkel. */
const JARI = 0.262, TUMIT = 0.138;
const TEKUK_MAKS = 2.6;

interface SendiKaki { q: THREE.Quaternion; tekuk: number; engkel: THREE.Quaternion }
interface SendiLengan { q: THREE.Quaternion; tekuk: number; tangan: number }
/**
 * `pitch` memutar seluruh badan di pinggul, `punggung` melengkungkan tulang belakang, `ayunPinggul` dan `ayunDada`
 * memutar pinggul dan dada pada sumbu tegak (ke arah berlawanan saat melangkah).
 */
export interface Rangka {
  px: number; py: number; pz: number; pitch: number; punggung: number; ayunPinggul: number; ayunDada: number; kepala: number;
  kaki: [SendiKaki, SendiKaki]; lengan: [SendiLengan, SendiLengan];
  genggam: number;
}

const kaki = (): SendiKaki => ({ q: new THREE.Quaternion(), tekuk: 0, engkel: new THREE.Quaternion() });
const lengan = (): SendiLengan => ({ q: new THREE.Quaternion(), tekuk: 0, tangan: 0 });
const euler = new THREE.Euler();
const SUMBU_X = new THREE.Vector3(1, 0, 0), SUMBU_Y = new THREE.Vector3(0, 1, 0);
const tanda = (i: 0 | 1): -1 | 1 => (i === 0 ? -1 : 1);
/** Sendi pangkal dari sudut: `maju` ke depan, `samping` menjauhi badan. */
function aturKaki(r: Rangka, i: 0 | 1, maju: number, samping: number, tekuk: number, engkel = 0): void {
  const k = r.kaki[i]; k.q.setFromEuler(euler.set(-maju, 0, tanda(i) * samping)); k.tekuk = tekuk; k.engkel.setFromAxisAngle(SUMBU_X, engkel);
}
function aturLengan(r: Rangka, i: 0 | 1, maju: number, samping: number, tekuk: number, tangan = 0): void {
  const l = r.lengan[i]; l.q.setFromEuler(euler.set(-maju, 0, tanda(i) * samping)); l.tekuk = tekuk; l.tangan = tangan;
}
const rangka: Rangka = { px: 0, py: 0, pz: 0, pitch: 0, punggung: 0, ayunPinggul: 0, ayunDada: 0, kepala: 0, kaki: [kaki(), kaki()], lengan: [lengan(), lengan()], genggam: 0 };
/** Kembalikan rangka kerja ke berdiri tegak. Satu objek dipakai semua avatar supaya tidak ada sampah memori tiap bingkai. */
function berdiri(): Rangka {
  const r = rangka;
  r.px = 0; r.py = TINGGI_PINGGUL; r.pz = 0; r.pitch = r.punggung = r.ayunPinggul = r.ayunDada = r.kepala = r.genggam = 0;
  for (const i of [0, 1] as const) { aturKaki(r, i, 0, 0.04, 0); aturLengan(r, i, 0, 0.08, 0.12); }
  return r;
}

const q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), DIAM = new THREE.Quaternion();
const putarX = (b: THREE.Bone, sudut: number, k: number): void => { b.quaternion.slerp(q1.setFromAxisAngle(SUMBU_X, sudut), k); };
/** Putar tulang avatar menuju rangka `r` sebesar `k` (1 = langsung sampai). */
export function terapkanRangka(a: Avatar, r: Rangka, k = 1): void {
  const t = a.tulang, p = t.pinggul.position;
  p.set(lerp(p.x, r.px, k), lerp(p.y, r.py, k), lerp(p.z, r.pz, k));
  t.pinggul.quaternion.slerp(q1.setFromAxisAngle(SUMBU_X, r.pitch).multiply(q2.setFromAxisAngle(SUMBU_Y, r.ayunPinggul)), k);
  // Lengkung dan putaran dada dibagi dua ruas supaya punggung melengkung, bukan patah di satu titik.
  for (const b of [t.perut, t.dada]) b.quaternion.slerp(q1.setFromAxisAngle(SUMBU_X, r.punggung / 2).multiply(q2.setFromAxisAngle(SUMBU_Y, (r.ayunDada - r.ayunPinggul) / 2)), k);
  // Kepala melawan putaran dada, jadi pandangan tetap lurus saat bahu berayun.
  t.kepala.quaternion.slerp(q1.setFromAxisAngle(SUMBU_X, r.kepala).multiply(q2.setFromAxisAngle(SUMBU_Y, -r.ayunDada)), k);
  SISI.forEach((s, i) => {
    const kk = r.kaki[i as 0 | 1], l = r.lengan[i as 0 | 1];
    t[`paha${s}`].quaternion.slerp(kk.q, k);
    putarX(t[`betis${s}`], kk.tekuk, k);
    t[`lutut${s}`].quaternion.slerpQuaternions(DIAM, t[`betis${s}`].quaternion, 0.5);
    t[`telapak${s}`].quaternion.slerp(kk.engkel, k);
    t[`lenganAtas${s}`].quaternion.slerp(l.q, k);
    putarX(t[`lenganBawah${s}`], -l.tekuk, k);
    t[`siku${s}`].quaternion.slerpQuaternions(DIAM, t[`lenganBawah${s}`].quaternion, 0.5);
    putarX(t[`tangan${s}`], l.tangan, k);
  });
  for (const o of a.pegang) o.visible = r.genggam > 0.5;
}

/* ---------- IK dua ruas ---------- */
const u = new THREE.Vector3(), e = new THREE.Vector3(), sx = new THREE.Vector3(), sy = new THREE.Vector3(), sz = new THREE.Vector3(), mat = new THREE.Matrix4();
/**
 * Putaran sendi pangkal (ditulis ke `q`) dan tekukan sendi tengah supaya ujung ruas mencapai `t`. `t` dan `kutub`
 * dinyatakan di kerangka induk; `kutub` = arah yang dituju siku atau lutut. `lutut` membedakan arah tekuknya.
 */
export function ikDuaRuas(l1: number, l2: number, t: THREE.Vector3, kutub: THREE.Vector3, lutut: boolean, q: THREE.Quaternion): number {
  const D = jepit(t.length(), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const gamma = Math.acos(jepit((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1));
  const beta = PI - Math.acos(jepit((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1));
  u.copy(t).normalize();
  e.copy(kutub).addScaledVector(u, -kutub.dot(u)).normalize();
  sy.copy(u).multiplyScalar(-Math.cos(gamma)).addScaledVector(e, -Math.sin(gamma)); // sumbu -Y ruas atas menunjuk ke sendi tengah
  sz.copy(e).addScaledVector(sy, -e.dot(sy)).normalize().multiplyScalar(lutut ? 1 : -1);
  q.setFromRotationMatrix(mat.makeBasis(sx.crossVectors(sy, sz), sy, sz));
  return beta;
}
const sasaran = new THREE.Vector3(), arahKutub = new THREE.Vector3(), qRantai = new THREE.Quaternion();
const LUTUT_DEPAN = new THREE.Vector3(0, 0, 1);
/** Kaki `i` menapak dengan engkel di (tx, ty, tz) (koordinat avatar); telapak dibuat rata, atau miring `jinjit` radian. */
function kakiKe(r: Rangka, a: Avatar, i: 0 | 1, tx: number, ty: number, tz: number, kutub = LUTUT_DEPAN, jinjit = 0): void {
  const k = r.kaki[i], balik = q2.setFromAxisAngle(SUMBU_X, -r.pitch);
  sasaran.set(tx - r.px, ty - r.py, tz - r.pz).applyQuaternion(balik);
  sasaran.x -= a.tulang[`paha${SISI[i]}`].position.x;
  k.tekuk = ikDuaRuas(PAHA, BETIS, sasaran, arahKutub.copy(kutub).applyQuaternion(balik), true, k.q);
  qRantai.setFromAxisAngle(SUMBU_X, r.pitch).multiply(k.q).multiply(q1.setFromAxisAngle(SUMBU_X, k.tekuk));
  k.engkel.copy(qRantai.invert()).multiply(q1.setFromAxisAngle(SUMBU_X, jinjit));
}
/** Tinggi dan kedalaman titik bahu setelah badan condong dan punggung melengkung (koordinat avatar). */
function bahu(r: Rangka): { y: number; z: number } {
  let y = r.py, z = r.pz;
  for (const [panjang, sudut] of [[Y.perut - Y.pinggul, r.pitch], [Y.dada - Y.perut, r.pitch + r.punggung / 2], [Y.bahu - Y.dada, r.pitch + r.punggung]] as const) { y += panjang * Math.cos(sudut); z += panjang * Math.sin(sudut); }
  return { y, z };
}
const kutubSiku = new THREE.Vector3();
/** Lengan `i` menggenggam titik (tx, ty, tz) (koordinat avatar). `keluar` > 0 membuka siku ke samping. */
function lenganKe(r: Rangka, a: Avatar, i: 0 | 1, tx: number, ty: number, tz: number, keluar = 0.35, turun = 0.6, belakang = 1): void {
  const l = r.lengan[i], b = bahu(r), balik = q2.setFromAxisAngle(SUMBU_X, -(r.pitch + r.punggung));
  sasaran.set(tx - r.px, ty - b.y, tz - b.z).applyQuaternion(balik);
  sasaran.x -= a.tulang[`lenganAtas${SISI[i]}`].position.x;
  l.tekuk = Math.min(TEKUK_MAKS, ikDuaRuas(LENGAN_ATAS, LENGAN_BAWAH, sasaran, kutubSiku.set(tanda(i) * keluar, -turun, -belakang).applyQuaternion(balik), false, l.q));
  l.tangan = 0;
}

/* ---------- bantuan untuk bagian alat ---------- */
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3();
/** Posisi titik `lokal` milik objek alat, dalam koordinat avatar. */
function dariAlat(a: Avatar, o: THREE.Object3D, lokal: THREE.Vector3): THREE.Vector3 {
  o.updateWorldMatrix(true, false);
  return a.grup.worldToLocal(o.localToWorld(v1.copy(lokal)));
}
/** Pindahkan `o` (anak sebuah grup alat) ke titik dunia `w`. */
function taruhDiDunia(o: THREE.Object3D, w: THREE.Vector3): void {
  if (o.parent) { o.parent.updateWorldMatrix(true, false); o.position.copy(o.parent.worldToLocal(v2.copy(w))); }
}
function awal(o: THREE.Object3D): { p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3 } { return o.userData.awal as { p: THREE.Vector3; r: THREE.Euler; s: THREE.Vector3 }; }

/** Kembalikan semua bagian alat ke kedudukan awalnya (setelah latihan selesai atau dibatalkan). */
export function pulihkanBagian(b: BagianAlat | undefined): void {
  if (!b) return;
  for (const o of Object.values(b)) { const w = awal(o); if (w) { o.position.copy(w.p); o.rotation.copy(w.r); o.scale.copy(w.s); } }
}

/* ---------- pose bebas ---------- */
/** Jarak engkel-ke-pinggul terjauh ke bawah untuk satu kaki, termasuk ujung sepatu yang menunjuk ke lantai. */
function jangkauKaki(sudutPaha: number, tekuk: number, engkel: number): number {
  const telapak = -(sudutPaha - tekuk) + engkel; // kemiringan sol di dunia, positif = jari ke bawah
  return PAHA * Math.cos(sudutPaha) + BETIS * Math.cos(sudutPaha - tekuk) + TINGGI_ENGKEL * Math.cos(telapak) + (telapak > 0 ? JARI : TUMIT) * Math.abs(Math.sin(telapak));
}
function ayun(r: Rangka, fase: number, kec: number, lari: boolean): void {
  const A = (lari ? 1.0 : 0.55) * kec, tekukAyun = (lari ? 1.7 : 0.8) * kec, siku = lerp(0.12, lari ? 1.5 : 0.45, kec);
  r.pitch = (lari ? 0.12 : 0.03) * kec; r.punggung = (lari ? 0.08 : 0.03) * kec;
  const s0 = Math.sin(fase);
  r.ayunPinggul = (lari ? 0.16 : 0.12) * kec * s0; r.ayunDada = -(lari ? 0.26 : 0.14) * kec * s0;
  r.kepala = -(r.pitch + r.punggung) * 0.8;
  let turun = 0;
  for (const i of [0, 1] as const) {
    const ph = fase + i * PI, s = Math.sin(ph), c = Math.cos(ph);
    const maju = A * s, tekuk = tekukAyun * Math.max(0, c) ** 1.3 + 0.08 * kec;
    // Saat menapak (c < 0) telapak rata dengan lantai; di akhir langkah tumit terangkat, lalu jari naik lagi saat kaki diayun.
    const rata = maju - r.pitch - tekuk, tapak = jepit(0.5 - c * 1.6, 0, 1), dorong = Math.max(0, -s) ** 3 * 0.45 * kec;
    const engkel = jepit(rata * tapak + dorong, -0.6, 0.7);
    aturKaki(r, i, maju, 0.04, tekuk, engkel);
    turun = Math.max(turun, jangkauKaki(maju - r.pitch, tekuk, engkel));
    // Lengan berlawanan dengan kaki di sisi yang sama.
    aturLengan(r, i, -maju * 0.9, 0.1, siku, -0.12 * kec * s);
  }
  // Pinggul setinggi kaki yang menapak. Berlari: di bentangan terlebar kedua kaki sempat lepas dari lantai.
  r.py = lari ? Math.max(turun, TINGGI_PINGGUL - 0.05 * kec + 0.05 * kec * Math.abs(s0)) : turun;
}

/** Di udara: kedua lengan terangkat ke depan atas, satu kaki ke belakang (pose lompat prototipe). */
function lompat(r: Rangka): void {
  for (const i of [0, 1] as const) aturLengan(r, i, 2.25, 0.35, 0.2);
  aturKaki(r, 0, -0.48, 0.04, 0.5, 0.5); aturKaki(r, 1, 0.35, 0.04, 0.25, 0.4);
  r.pitch = 0.1; r.punggung = -0.12; r.kepala = -0.1;
}

function diam(r: Rangka, a: Avatar, waktu: number): void {
  // Napas: dada mengembang dan lengan ikut terangkat sedikit, telapak tetap di lantai lewat IK.
  const n = Math.sin(waktu * 2.2);
  r.py += n * 0.006 - 0.008; r.punggung = -n * 0.025; r.kepala = n * 0.02; r.ayunDada = Math.sin(waktu * 0.7) * 0.03;
  for (const i of [0, 1] as const) { aturLengan(r, i, n * 0.03, 0.09 + n * 0.015, 0.16); kakiKe(r, a, i, tanda(i) * (Math.abs(a.tulang.pahaR.position.x) + 0.02), TINGGI_ENGKEL, 0); }
}

/* ---------- pose alat ---------- */
type Hitung = (r: Rangka, fase: number, b: BagianAlat | undefined, a: Avatar) => void;

/** Setelah rangka dipasang: bagian alat yang mengikuti tubuh (palang) dibaca dari posisi tangan. */
type Susul = (a: Avatar, b: BagianAlat, fase: number) => void;
const tengahTangan = (a: Avatar, keluar: THREE.Vector3): THREE.Vector3 => {
  a.grup.updateMatrixWorld(true);
  const p = new THREE.Vector3(), q = new THREE.Vector3();
  a.pegang[0]?.getWorldPosition(p); a.pegang[1]?.getWorldPosition(q);
  return keluar.copy(p).add(q).multiplyScalar(0.5);
};

/** Tinggi palang squat di atas titik bahu (satuan model): bertumpu di punggung atas. */
const NAIK_PALANG = 0.12;
/** Permukaan matras yoga di atas lantai pemain, termasuk 5 cm kedudukan alat di `dunia.ts`. */
const TEBAL_MATRAS = M(0.1);

const POSE_ALAT: Record<JenisAlat, { hitung: Hitung; susul?: Susul; laju: number; wajah: Ekspresi }> = {
  /** Tiduran telentang di bench; palang naik turun mengikuti kedua tangan. */
  bench: {
    laju: 2.4, wajah: 'usaha',
    hitung(r, fase, _b, a) {
      const u = 0.5 - 0.5 * Math.cos(fase); // 0 = palang di dada, 1 = lengan lurus
      r.pitch = -PI / 2; r.py = M(0.36 + 0.15); r.pz = M(0.62);
      const b = bahu(r);
      for (const i of [0, 1] as const) {
        kakiKe(r, a, i, tanda(i) * M(0.3), TINGGI_ENGKEL, r.pz + M(0.3));
        // Lintasan palang sedikit melengkung: dari dada bagian bawah ke tepat di atas bahu.
        lenganKe(r, a, i, tanda(i) * 0.42, b.y + lerp(0.24, 0.575, u), b.z + lerp(0.12, 0.02, u), 1, 0.5, -0.3);
      }
    },
    susul(a, b) { const bar = b.bar; if (bar) taruhDiDunia(bar, tengahTangan(a, new THREE.Vector3())); },
  },
  /** Berlari di tempat di atas sabuk. */
  treadmill: {
    laju: 11, wajah: 'netral',
    hitung(r, fase) { ayun(r, fase, 1, true); },
  },
  /** Duduk di sadel, kedua tangan di setang, kaki mengayuh mengikuti pedal. */
  sepeda: {
    laju: 6, wajah: 'netral',
    hitung(r, fase, b, a) {
      r.pitch = 0.4; r.punggung = 0.3; r.kepala = -0.5; r.py = M(0.8); r.pz = M(-0.05);
      const engkol = b?.engkol;
      if (engkol) engkol.rotation.x = fase;
      for (const i of [0, 1] as const) {
        if (engkol) {
          // pedal berputar bersama engkol; telapak kaki di atasnya, jadi engkel setinggi TINGGI_ENGKEL di atas titik pedal
          const p = dariAlat(a, engkol, new THREE.Vector3(i === 0 ? -0.13 : 0.13, 0, i === 0 ? 0.12 : -0.12));
          kakiKe(r, a, i, p.x, p.y + TINGGI_ENGKEL, p.z);
        }
        if (b?.setang) { const g = dariAlat(a, b.setang, new THREE.Vector3(i === 0 ? -0.2 : 0.2, 0, 0)); lenganKe(r, a, i, g.x, g.y, g.z); }
      }
      const roda = b?.roda; if (roda) roda.rotation.x = -fase * 2.4;
    },
  },
  /** Berdiri di dua pedal yang bergerak melonjong, tangan memegang gagang yang berayun. */
  elips: {
    laju: 5, wajah: 'netral',
    hitung(r, fase, b, a) {
      r.py = M(0.8); r.pitch = 0.12; r.kepala = -0.1;
      for (const i of [0, 1] as const) {
        const ph = fase + i * PI, pedal = i === 0 ? b?.pedalK : b?.pedalR, gagang = i === 0 ? b?.gagangK : b?.gagangR;
        if (pedal) {
          const w = awal(pedal).p;
          pedal.position.set(w.x, w.y + 0.05 * Math.sin(ph), w.z + 0.15 * Math.cos(ph));
          const p = dariAlat(a, pedal, new THREE.Vector3(0, 0.04, 0));
          kakiKe(r, a, i, p.x, p.y + TINGGI_ENGKEL, p.z);
        }
        if (gagang) {
          gagang.rotation.x = -0.2 * Math.cos(ph); // tuas mundur saat pedal di sisinya maju
          const g = dariAlat(a, gagang, new THREE.Vector3(0, 0.66, 0));
          lenganKe(r, a, i, g.x, g.y, g.z);
        }
      }
    },
  },
  /** Berdiri mengangkat dumbbell bergantian (bicep curl). */
  rak: {
    laju: 4.2, wajah: 'usaha',
    hitung(r, fase, _b, a) {
      r.py = TINGGI_PINGGUL - 0.02; r.pitch = 0.04; r.genggam = 1;
      for (const i of [0, 1] as const) {
        const u = 0.5 - 0.5 * Math.cos(fase + i * PI);
        aturLengan(r, i, lerp(0.05, 0.35, u), 0.14, lerp(0.15, 2.1, u), lerp(0, -0.25, u));
        kakiKe(r, a, i, tanda(i) * 0.17, TINGGI_ENGKEL, 0);
      }
      // Badan condong sedikit ke tangan yang sedang turun.
      r.ayunDada = 0.06 * Math.cos(fase);
    },
  },
  /** Berdiri menarik dua gagang kabel dari atas ke dada; tali memanjang mengikuti. */
  cable: {
    laju: 3.2, wajah: 'usaha',
    hitung(r, fase, _b, a) {
      const u = 0.5 - 0.5 * Math.cos(fase); // 0 = tangan di atas, 1 = ditarik ke bawah
      r.py = M(0.64); r.pitch = lerp(0.04, 0.16, u); r.punggung = lerp(-0.04, 0.2, u); r.kepala = lerp(-0.1, 0.05, u);
      for (const i of [0, 1] as const) {
        kakiKe(r, a, i, tanda(i) * 0.2, TINGGI_ENGKEL, i === 0 ? 0.1 : -0.08);
        lenganKe(r, a, i, tanda(i) * lerp(0.4, 0.3, u), M(lerp(1.5, 0.95, u)), M(0.38), 0.8);
      }
    },
    susul(a, b) {
      a.grup.updateMatrixWorld(true);
      for (const sisi of [0, 1] as const) {
        // Pemain menghadap mesin, jadi tangan kirinya ada di sisi kanan alat.
        const gagang = sisi === 0 ? b.gagangR : b.gagangK, tali = sisi === 0 ? b.talR : b.talK;
        if (!gagang) continue;
        taruhDiDunia(gagang, (a.pegang[sisi] as THREE.Object3D).getWorldPosition(new THREE.Vector3()));
        if (tali) {
          // tali direntang dari katrol di atas ke gagang
          const puncak = awal(gagang).p.clone(); puncak.y = 2.4;
          const arah = gagang.position.clone().sub(puncak), panjang = arah.length();
          tali.position.copy(puncak).add(gagang.position).multiplyScalar(0.5);
          tali.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), arah.normalize());
          tali.scale.set(1, panjang, 1);
        }
      }
    },
  },
  /** Squat di bawah palang smith machine; palang naik turun di bahu. */
  smith: {
    laju: 2.6, wajah: 'usaha',
    hitung(r, fase, _b, a) {
      const u = 0.5 - 0.5 * Math.cos(fase); // 0 = berdiri, 1 = jongkok
      r.pitch = lerp(0.06, 0.6, u); r.punggung = lerp(0, 0.12, u); r.kepala = -(r.pitch + r.punggung) * 0.8;
      r.py = lerp(M(0.65), M(0.42), u);
      // Palang hanya bisa naik turun, jadi pinggul yang mundur: bahu tetap sedikit di depan palang.
      r.pz = 0; r.pz = M(-0.35) + 0.11 - bahu(r).z;
      const b = bahu(r);
      for (const i of [0, 1] as const) {
        kakiKe(r, a, i, tanda(i) * 0.26, TINGGI_ENGKEL, M(-0.24), new THREE.Vector3(tanda(i) * 0.35, 0, 1));
        lenganKe(r, a, i, tanda(i) * 0.55, b.y + NAIK_PALANG, M(-0.35), 0.5, 1, 0.5);
      }
    },
    susul(a, b) {
      const bar = b.bar; if (!bar) return;
      const lokal = bar.parent ? bar.parent.worldToLocal(tengahTangan(a, new THREE.Vector3())) : bar.position;
      bar.position.set(awal(bar).p.x, lokal.y, awal(bar).p.z); // hanya naik turun
    },
  },
  /** Yoga: berdiri di matras, kedua lengan naik ke samping mengikuti tarikan napas pelan (pose napas prototipe). */
  yoga: {
    laju: 1.1, wajah: 'senyum',
    hitung(r, fase, _b, a) {
      const u = 0.5 - 0.5 * Math.cos(fase);
      r.punggung = -u * 0.12; r.kepala = -u * 0.12; r.py += TEBAL_MATRAS - 0.01;
      for (const i of [0, 1] as const) { aturLengan(r, i, 0, lerp(0.35, 2.6, u), 0.1); kakiKe(r, a, i, tanda(i) * 0.15, TINGGI_ENGKEL + TEBAL_MATRAS, 0); }
    },
  },
  /** Duduk santai di sofa lounge: kaki chibi terlalu pendek untuk menjuntai, jadi terjulur melewati tepi bantalan dan berayun. */
  sofa: {
    laju: 2.4, wajah: 'senyum',
    hitung(r, fase) {
      r.py = M(0.72); r.pz = M(-0.02); r.pitch = -0.16; r.punggung = 0.12; r.kepala = Math.sin(fase * 0.5) * 0.05;
      for (const i of [0, 1] as const) {
        aturKaki(r, i, 1.45, 0.1, 0.35 + Math.sin(fase + i * PI) * 0.14, -0.1);
        aturLengan(r, i, 0.45, 0.2, 0.7);
      }
    },
  },
};

/* ---------- penggerak utama ---------- */
/** Pose terakhir tiap avatar dan lama sejak pose itu dimulai. */
const saat = new WeakMap<Avatar, { pose: Pose; t: number }>();
const LAMA_ALIH = 0.3;
const LAJU_BEBAS: Record<string, number> = { diam: 2, jalan: 8, lari: 11 };

/**
 * Panggil tiap bingkai. `kec` 0..1 = seberapa cepat berjalan; `bagian` = bagian bergerak alat yang sedang dipakai
 * (kalau `pose` adalah jenis alat).
 */
/** `skalaFase` mempercepat atau memperlambat gerak latihan (mini-game: rep memompa, pace menentukan laju lari). */
export function animasiAvatar(a: Avatar, dt: number, kec: number, pose: Pose, waktu: number, bagian?: BagianAlat, skalaFase = 1): void {
  const alat = pose !== 'diam' && pose !== 'jalan' && pose !== 'lari' && pose !== 'lompat' ? POSE_ALAT[pose] : null;
  const laju = alat ? alat.laju : (LAJU_BEBAS[pose] ?? 2);
  a.fase += dt * laju * (alat ? skalaFase : Math.max(kec, pose === 'diam' ? 0.2 : 0.6));

  const target = berdiri();
  if (alat) alat.hitung(target, a.fase, bagian, a);
  else if (pose === 'diam') diam(target, a, waktu);
  else if (pose === 'lompat') lompat(target);
  else ayun(target, a.fase, kec, pose === 'lari');

  let s = saat.get(a);
  // Avatar baru langsung berdiri di pose pertamanya, tanpa peralihan dari kaku.
  if (!s) { s = { pose, t: LAMA_ALIH }; saat.set(a, s); }
  if (s.pose !== pose) { s.pose = pose; s.t = 0; }
  s.t += dt;
  // Ganti pose diperhalus, lalu tulang mengikuti sasaran tepat supaya telapak dan tangan tidak tertinggal dari lantai dan alat.
  const alih = Math.min(1, s.t / LAMA_ALIH);
  terapkanRangka(a, target, Math.min(1, Math.max(dt * 14, alih ** 3)));
  if (alat?.susul && bagian) alat.susul(a, bagian, a.fase);

  atur(a, alat ? alat.wajah : pose === 'lari' ? 'netral' : 'senyum');
  a.kedipT -= dt;
  const tutup = a.kedipT < 0.12 && a.kedipT > 0;
  if (a.kedipT <= 0) a.kedipT = 2.2 + ((waktu * 7) % 2.5);
  for (const m of a.mata) m.scale.y = tutup ? 0.2 : (m.userData.sy as number);
}
