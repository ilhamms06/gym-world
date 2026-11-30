/**
 * Gerak badan karakter: berjalan, berlari, dan memakai tiap alat dengan tubuh sungguhan (tiduran di bench, mengayuh,
 * jongkok di smith machine). Tiap bingkai: pose dihitung sebagai `Rangka` (posisi pinggul, putaran badan, sudut tiap
 * sendi), diperhalus, lalu dipasang ke avatar. Kaki dan lengan yang harus menyentuh sesuatu (lantai, pedal, pegangan)
 * dihitung dengan IK dua ruas; bagian alat yang mengikuti tangan (palang) dibaca dari posisi tangan.
 *
 * Satuan: avatar memakai satuan model (grup diskalakan 0,85 di dunia); angka dalam meter dunia diubah dengan `M()`.
 * Sudut ruas diukur dari lurus ke bawah dan positif ke depan (+Z avatar).
 */
import * as THREE from 'three';
import type { JenisAlat } from '../data/alat';
import { atur, tekukSendi, type Avatar, type Ekspresi } from './avatar';

export type Pose = 'diam' | 'jalan' | 'lari' | 'lompat' | JenisAlat;
/** Bagian alat yang bergerak (palang, pedal, pegangan), dari `userData.gerak` grup alat. */
export type BagianAlat = Record<string, THREE.Object3D>;

const S = 0.85;
const M = (meter: number): number => meter / S;
const PI = Math.PI;
const jepit = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Panjang ruas (satuan model): paha, betis sampai pergelangan, lengan atas, lengan bawah sampai telapak. */
const PAHA = 0.36, BETIS = 0.26, LENGAN_ATAS = 0.28, LENGAN_BAWAH = 0.32;
const TINGGI_PINGGUL = 0.78, TINGGI_BAHU = 0.56; // bahu di atas pinggul
const TINGGI_ENGKEL = 0.165; // engkel di atas telapak sepatu

interface SendiKaki { maju: number; tekuk: number; samping: number }
interface SendiLengan { maju: number; samping: number; tekuk: number }
export interface Rangka {
  px: number; py: number; pz: number; pitch: number; kepala: number;
  kaki: [SendiKaki, SendiKaki]; lengan: [SendiLengan, SendiLengan];
  genggam: number;
}

const kaki = (): SendiKaki => ({ maju: 0, tekuk: 0, samping: 0.04 });
const lengan = (): SendiLengan => ({ maju: 0, samping: 0.08, tekuk: 0.12 });
const berdiri = (): Rangka => ({ px: 0, py: TINGGI_PINGGUL, pz: 0, pitch: 0, kepala: 0, kaki: [kaki(), kaki()], lengan: [lengan(), lengan()], genggam: 0 });

/** Campur `a` menuju `b` sebesar `k` (0..1), semua angka sekaligus. */
function campur(a: Rangka, b: Rangka, k: number): void {
  a.px = lerp(a.px, b.px, k); a.py = lerp(a.py, b.py, k); a.pz = lerp(a.pz, b.pz, k); a.pitch = lerp(a.pitch, b.pitch, k); a.kepala = lerp(a.kepala, b.kepala, k);
  for (let i = 0; i < 2; i++) {
    const ka = a.kaki[i] as SendiKaki, kb = b.kaki[i] as SendiKaki, la = a.lengan[i] as SendiLengan, lb = b.lengan[i] as SendiLengan;
    ka.maju = lerp(ka.maju, kb.maju, k); ka.tekuk = lerp(ka.tekuk, kb.tekuk, k); ka.samping = lerp(ka.samping, kb.samping, k);
    la.maju = lerp(la.maju, lb.maju, k); la.samping = lerp(la.samping, lb.samping, k); la.tekuk = lerp(la.tekuk, lb.tekuk, k);
  }
  a.genggam = b.genggam;
}

export function terapkanRangka(a: Avatar, r: Rangka): void {
  a.panggul.position.set(r.px, r.py, r.pz);
  a.panggul.rotation.x = r.pitch;
  a.kepala.rotation.x = r.kepala;
  [a.kakiK, a.kakiR].forEach((k, i) => { const j = r.kaki[i] as SendiKaki; k.rotation.set(-j.maju, 0, (i === 0 ? -1 : 1) * j.samping); tekukSendi(a.kakiM[i] as THREE.Mesh, j.tekuk); });
  [a.lenganK, a.lenganR].forEach((l, i) => { const j = r.lengan[i] as SendiLengan; l.rotation.set(-j.maju, 0, (i === 0 ? -1 : 1) * j.samping); tekukSendi(a.lenganM[i] as THREE.Mesh, j.tekuk); });
  for (const p of a.pegang) p.visible = r.genggam > 0.5;
}

/* ---------- IK dua ruas di bidang y-z ---------- */
/** Sudut ruas atas (dari lurus ke bawah, positif ke depan) dan tekukan sendi agar ujung mencapai (dy, dz) dari pangkal. */
function ik(l1: number, l2: number, dy: number, dz: number, sendiDepan: boolean): { f1: number; beta: number } {
  const D = jepit(Math.hypot(dy, dz), Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
  const tt = Math.atan2(dz, -dy);
  const gamma = Math.acos(jepit((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1));
  const beta = PI - Math.acos(jepit((l1 * l1 + l2 * l2 - D * D) / (2 * l1 * l2), -1, 1));
  return { f1: tt + (sendiDepan ? gamma : -gamma), beta };
}
/** Vektor (y, z) dari pangkal sendi ke target, dinyatakan di kerangka badan yang berputar `pitch` di pinggul. */
function keBadan(r: Rangka, pangkalY: number, pangkalZ: number, ty: number, tz: number): [number, number] {
  const vy = ty - pangkalY, vz = tz - pangkalZ, c = Math.cos(-r.pitch), s = Math.sin(-r.pitch);
  return [vy * c - vz * s, vy * s + vz * c];
}
/** Kaki `i` menapak di titik engkel (ty, tz) (koordinat avatar). */
function kakiKe(r: Rangka, i: 0 | 1, ty: number, tz: number): void {
  const [by, bz] = keBadan(r, r.py, r.pz, ty, tz);
  const { f1, beta } = ik(PAHA, BETIS, by, bz, true);
  (r.kaki[i] as SendiKaki).maju = f1; (r.kaki[i] as SendiKaki).tekuk = beta;
}
/** Lengan `i` menggenggam titik (ty, tz) (koordinat avatar). Siku menekuk ke belakang-bawah. */
function lenganKe(r: Rangka, i: 0 | 1, ty: number, tz: number): void {
  const sy = r.py + TINGGI_BAHU * Math.cos(r.pitch), sz = r.pz + TINGGI_BAHU * Math.sin(r.pitch);
  const [by, bz] = keBadan(r, sy, sz, ty, tz);
  const { f1, beta } = ik(LENGAN_ATAS, LENGAN_BAWAH, by, bz, false);
  (r.lengan[i] as SendiLengan).maju = f1; (r.lengan[i] as SendiLengan).tekuk = beta;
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
function ayun(r: Rangka, fase: number, kec: number, lari: boolean): void {
  const A = (lari ? 1.0 : 0.55) * kec, B = (lari ? 1.7 : 0.8) * kec, Ll = lari ? 1.5 : 0.45;
  for (let i = 0; i < 2; i++) {
    const ph = fase + i * PI, s = Math.sin(ph), c = Math.cos(ph);
    const k = r.kaki[i] as SendiKaki, l = r.lengan[1 - i] as SendiLengan;
    k.maju = A * s; k.tekuk = B * Math.max(0, c) ** 1.3 + 0.08 * kec;
    l.maju = -A * s * 0.9; l.tekuk = lerp(0.12, Ll, kec); l.samping = 0.1;
  }
  r.py = TINGGI_PINGGUL - (lari ? 0.05 : 0.02) * kec + (lari ? 0.04 : 0.02) * kec * Math.abs(Math.cos(fase));
  r.pitch = (lari ? 0.16 : 0.04) * kec;
}

/** Di udara: kedua lengan terangkat ke depan atas, satu kaki ke belakang (pose lompat prototipe). */
function lompat(r: Rangka): void {
  for (const l of r.lengan) { l.maju = 2.25; l.samping = 0.35; l.tekuk = 0.2; }
  const [k0, k1] = r.kaki;
  k0.maju = -0.48; k0.tekuk = 0.5; k1.maju = 0.35; k1.tekuk = 0.25;
  r.pitch = 0.1;
}

function diam(r: Rangka, waktu: number): void {
  const n = Math.sin(waktu * 2.2);
  r.py += n * 0.01;
  (r.lengan[0] as SendiLengan).maju = n * 0.05; (r.lengan[1] as SendiLengan).maju = -n * 0.05;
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

const POSE_ALAT: Record<JenisAlat, { hitung: Hitung; susul?: Susul; laju: number; wajah: Ekspresi }> = {
  /** Tiduran telentang di bench; palang naik turun mengikuti kedua tangan. */
  bench: {
    laju: 2.4, wajah: 'usaha',
    hitung(r, fase) {
      const u = 0.5 - 0.5 * Math.cos(fase); // 0 = palang di dada, 1 = lengan lurus
      r.pitch = -PI / 2; r.px = 0; r.py = M(0.36 + 0.15); r.pz = M(0.62);
      for (const i of [0, 1] as const) {
        (r.kaki[i] as SendiKaki).samping = 0.32;
        kakiKe(r, i, TINGGI_ENGKEL, r.pz + M(0.34));
        (r.lengan[i] as SendiLengan).maju = lerp(0.3, 1.5, u); (r.lengan[i] as SendiLengan).samping = lerp(1.15, 0.1, u); (r.lengan[i] as SendiLengan).tekuk = lerp(1.95, 0.08, u);
      }
      r.genggam = 0;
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
      r.pitch = 0.55; r.px = 0; r.py = M(0.8); r.pz = M(-0.05);
      const engkol = b?.engkol;
      for (const i of [0, 1] as const) {
        if (engkol) {
          // pedal berputar bersama engkol; telapak kaki di atasnya, jadi engkel setinggi TINGGI_ENGKEL di atas titik pedal
          const p = dariAlat(a, engkol, new THREE.Vector3(i === 0 ? -0.13 : 0.13, 0, i === 0 ? 0.12 : -0.12));
          kakiKe(r, i, p.y + TINGGI_ENGKEL, p.z);
        }
        if (b?.setang) { const g = dariAlat(a, b.setang, new THREE.Vector3(i === 0 ? -0.2 : 0.2, 0, 0)); lenganKe(r, i, g.y, g.z); }
        (r.lengan[i] as SendiLengan).samping = 0.12;
      }
      if (engkol) engkol.rotation.x = fase;
      const roda = b?.roda; if (roda) roda.rotation.x = -fase * 2.4;
    },
  },
  /** Berdiri di dua pedal yang bergerak melonjong, tangan memegang gagang yang berayun. */
  elips: {
    laju: 5, wajah: 'netral',
    hitung(r, fase, b, a) {
      r.py = M(0.8); r.pitch = 0.05;
      for (const i of [0, 1] as const) {
        const ph = fase + i * PI, pedal = i === 0 ? b?.pedalK : b?.pedalR, gagang = i === 0 ? b?.gagangK : b?.gagangR;
        if (pedal) {
          const w = awal(pedal).p;
          pedal.position.set(w.x, w.y + 0.05 * Math.sin(ph), w.z + 0.15 * Math.cos(ph));
          const p = dariAlat(a, pedal, new THREE.Vector3(0, 0.04, 0));
          kakiKe(r, i, p.y + TINGGI_ENGKEL, p.z);
        }
        if (gagang) {
          gagang.rotation.x = -0.4 * Math.cos(ph);
          const g = dariAlat(a, gagang, new THREE.Vector3(0, -0.62, 0));
          lenganKe(r, i, g.y, g.z);
        }
      }
    },
  },
  /** Berdiri mengangkat dumbbell bergantian (bicep curl). */
  rak: {
    laju: 4.2, wajah: 'usaha',
    hitung(r, fase) {
      r.py = M(0.66) + 0.04; r.pitch = 0.04; r.genggam = 1;
      for (const i of [0, 1] as const) {
        const u = 0.5 - 0.5 * Math.cos(fase + i * PI);
        const l = r.lengan[i] as SendiLengan; l.maju = lerp(0.05, 0.35, u); l.tekuk = lerp(0.15, 2.1, u); l.samping = 0.08;
        (r.kaki[i] as SendiKaki).tekuk = 0.12; (r.kaki[i] as SendiKaki).maju = 0.06;
      }
    },
  },
  /** Berdiri menarik dua gagang kabel dari atas ke dada; tali memanjang mengikuti. */
  cable: {
    laju: 3.2, wajah: 'usaha',
    hitung(r, fase) {
      const u = 0.5 - 0.5 * Math.cos(fase); // 0 = tangan di atas, 1 = ditarik ke bawah
      r.py = M(0.64); r.pitch = lerp(0.05, 0.28, u);
      for (const i of [0, 1] as const) {
        const k = r.kaki[i] as SendiKaki; k.tekuk = 0.3; k.maju = 0.18; k.samping = 0.1;
        lenganKe(r, i, M(lerp(1.55, 0.95, u)), M(0.42));
      }
    },
    susul(a, b) {
      a.grup.updateMatrixWorld(true);
      for (const sisi of [0, 1] as const) {
        const gagang = sisi === 0 ? b.gagangK : b.gagangR, tali = sisi === 0 ? b.talK : b.talR;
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
    hitung(r, fase) {
      const u = 0.5 - 0.5 * Math.cos(fase); // 0 = berdiri, 1 = jongkok
      r.pitch = lerp(0.08, 0.75, u);
      r.py = lerp(M(0.66), M(0.40), u);
      r.pz = M(-0.35) - TINGGI_BAHU * Math.sin(r.pitch); // bahu tetap di bawah palang yang hanya bisa naik turun
      for (const i of [0, 1] as const) {
        kakiKe(r, i, TINGGI_ENGKEL, M(-0.28));
        (r.kaki[i] as SendiKaki).samping = 0.22;
        const l = r.lengan[i] as SendiLengan; l.maju = -0.45; l.samping = 1.0; l.tekuk = 1.7;
      }
    },
    susul(a, b) {
      const bar = b.bar; if (!bar) return;
      a.grup.updateMatrixWorld(true);
      const kiri = a.lenganK.getWorldPosition(new THREE.Vector3()), kanan = a.lenganR.getWorldPosition(new THREE.Vector3());
      const bahu = kiri.add(kanan).multiplyScalar(0.5);
      bahu.y += 0.12;
      const lokal = bar.parent ? bar.parent.worldToLocal(bahu.clone()) : bahu;
      bar.position.set(awal(bar).p.x, lokal.y, awal(bar).p.z); // hanya naik turun
    },
  },
  /** Yoga: berdiri di matras, kedua lengan naik ke samping mengikuti tarikan napas pelan (pose napas prototipe). */
  yoga: {
    laju: 1.1, wajah: 'senyum',
    hitung(r, fase) {
      const u = 0.5 - 0.5 * Math.cos(fase);
      r.py += u * 0.03; r.kepala = -u * 0.15;
      for (const i of [0, 1] as const) { const l = r.lengan[i] as SendiLengan; l.samping = lerp(0.35, 2.6, u); l.tekuk = 0.1; l.maju = 0; }
    },
  },
  /** Duduk santai di sofa lounge: paha mendatar, betis menjuntai dan berayun, badan sedikit bersandar. */
  sofa: {
    laju: 2.4, wajah: 'senyum',
    hitung(r, fase) {
      r.py = M(0.6); r.pz = M(-0.12); r.pitch = -0.1; r.kepala = Math.sin(fase * 0.5) * 0.05;
      for (const i of [0, 1] as const) {
        const k = r.kaki[i] as SendiKaki, l = r.lengan[i] as SendiLengan;
        k.maju = 1.45; k.tekuk = 1.35 + Math.sin(fase + i * PI) * 0.12; k.samping = 0.08;
        l.maju = 0.25; l.samping = 0.28; l.tekuk = 0.3;
      }
    },
  },
};

/* ---------- penggerak utama ---------- */
const saat = new WeakMap<Avatar, Rangka>();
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
  else if (pose === 'diam') diam(target, waktu);
  else if (pose === 'lompat') lompat(target);
  else ayun(target, a.fase, kec, pose === 'lari');

  let sekarang = saat.get(a);
  if (!sekarang) { sekarang = berdiri(); saat.set(a, sekarang); }
  // Pose alat berpindah dari berdiri ke posisi latihan: perhalus; di dalam latihan hampir langsung supaya IK tidak tertinggal.
  campur(sekarang, target, Math.min(1, dt * (alat ? 16 : 14)));
  terapkanRangka(a, sekarang);
  if (alat?.susul && bagian) alat.susul(a, bagian, a.fase);

  atur(a, alat ? alat.wajah : pose === 'lari' ? 'netral' : 'senyum');
  a.kedipT -= dt;
  const tutup = a.kedipT < 0.12 && a.kedipT > 0;
  if (a.kedipT <= 0) a.kedipT = 2.2 + ((waktu * 7) % 2.5);
  for (const m of a.mata) m.scale.y = tutup ? 0.2 : (m.userData.sy as number);
}
