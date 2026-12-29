/**
 * Kerangka karakter: nama tulang, letaknya saat berdiri tegak (pose ikat), dan bobot kulit tiap titik.
 * Satuan model, asal di lantai, depan = +Z, kiri avatar = -X. Semua mesh satu avatar memakai satu `Skeleton`.
 *
 * Siku dan lutut punya tulang tengah yang selalu berputar setengah tekukan. Tanpa itu, pencampuran linear membuat
 * sendi yang menekuk tajam mengempis seperti sedotan.
 */
import * as THREE from 'three';

export const SISI = ['K', 'R'] as const;
export type Sisi = (typeof SISI)[number];
type NamaAnggota = 'lenganAtas' | 'siku' | 'lenganBawah' | 'tangan' | 'paha' | 'lutut' | 'betis' | 'telapak';
export type NamaTulang = 'pinggul' | 'perut' | 'dada' | 'kepala' | `${NamaAnggota}${Sisi}`;

/** Tinggi poros tiap sendi. Panjang ruas di `gerakan.ts` diturunkan dari sini. */
export const Y = { pinggul: 0.78, perut: 0.92, dada: 1.08, bahu: 1.34, kepala: 1.5, siku: -0.28, pergelangan: -0.52, genggam: -0.6, lutut: -0.36, engkel: -0.62, sol: -0.785 } as const;
export const X_BAHU = 0.3, X_PAHA = 0.12;

interface DefTulang { nama: NamaTulang; induk: NamaTulang | null; x: number; y: number }
const anggota = (s: Sisi): DefTulang[] => {
  const t = s === 'K' ? -1 : 1, xb = t * X_BAHU, xp = t * X_PAHA;
  return [
    { nama: `lenganAtas${s}`, induk: 'dada', x: xb, y: Y.bahu },
    { nama: `siku${s}`, induk: `lenganAtas${s}`, x: xb, y: Y.bahu + Y.siku },
    { nama: `lenganBawah${s}`, induk: `lenganAtas${s}`, x: xb, y: Y.bahu + Y.siku },
    { nama: `tangan${s}`, induk: `lenganBawah${s}`, x: xb, y: Y.bahu + Y.pergelangan },
    { nama: `paha${s}`, induk: 'pinggul', x: xp, y: Y.pinggul },
    { nama: `lutut${s}`, induk: `paha${s}`, x: xp, y: Y.pinggul + Y.lutut },
    { nama: `betis${s}`, induk: `paha${s}`, x: xp, y: Y.pinggul + Y.lutut },
    { nama: `telapak${s}`, induk: `betis${s}`, x: xp, y: Y.pinggul + Y.engkel },
  ];
};
/** Induk selalu sebelum anaknya. Urutan ini menjadi indeks di atribut `skinIndex`. */
export const TULANG: DefTulang[] = [
  { nama: 'pinggul', induk: null, x: 0, y: Y.pinggul },
  { nama: 'perut', induk: 'pinggul', x: 0, y: Y.perut },
  { nama: 'dada', induk: 'perut', x: 0, y: Y.dada },
  { nama: 'kepala', induk: 'dada', x: 0, y: Y.kepala },
  ...anggota('K'), ...anggota('R'),
];
export const INDEKS = Object.fromEntries(TULANG.map((t, i) => [t.nama, i])) as Record<NamaTulang, number>;
const BALIK = TULANG.map((t) => new THREE.Matrix4().makeTranslation(-t.x, -t.y, 0));

export interface Kerangka { tulang: Record<NamaTulang, THREE.Bone>; skeleton: THREE.Skeleton }
export function buatKerangka(): Kerangka {
  const tulang = {} as Record<NamaTulang, THREE.Bone>;
  for (const d of TULANG) {
    const b = new THREE.Bone(), i = d.induk ? TULANG[INDEKS[d.induk]] : undefined;
    b.name = d.nama;
    b.position.set(d.x - (i?.x ?? 0), d.y - (i?.y ?? 0), 0);
    if (d.induk) tulang[d.induk].add(b);
    tulang[d.nama] = b;
  }
  return { tulang, skeleton: new THREE.Skeleton(TULANG.map((d) => tulang[d.nama]), BALIK.map((m) => m.clone())) };
}

/* ---------- bobot kulit ---------- */
/** Paling banyak empat pasangan (tulang, bobot), jumlah bobotnya 1. Koordinat = ruang model saat pose ikat. */
export type Bobot = (x: number, y: number, z: number) => [NamaTulang, number][];
const halus = (a: number, b: number, v: number): number => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
/** 0 di atas sendi, 1 di bawahnya, beralih selebar 2 x `zona`. */
const bawah = (y: number, poros: number, zona: number): number => 1 - halus(poros - zona, poros + zona, y);

export const kaku = (nama: NamaTulang): Bobot => () => [[nama, 1]];
export const bobotTorso: Bobot = (_x, y) => {
  const perut = halus(Y.perut - 0.07, Y.perut + 0.07, y), dada = halus(Y.dada - 0.09, Y.dada + 0.09, y);
  return [['pinggul', 1 - perut], ['perut', perut * (1 - dada)], ['dada', perut * dada]];
};
export const bobotLeher: Bobot = (_x, y) => { const k = halus(1.45, 1.57, y); return [['dada', 1 - k], ['kepala', k]]; };
/** Rok menempel di pinggul dan sebagian mengikuti paha di sisinya, supaya paha tidak menembus kain saat melangkah. */
export const bobotRok: Bobot = (x, y) => {
  const ikut = 0.65 * bawah(y, 0.78, 0.1), kanan = halus(-0.1, 0.1, x);
  return [['pinggul', 1 - ikut], ['pahaK', ikut * (1 - kanan)], ['pahaR', ikut * kanan]];
};
function anggotaBadan(pangkal: number, sendi: number, ujung: number, zonaSendi: number, zonaUjung: number, n: [NamaTulang, NamaTulang, NamaTulang, NamaTulang]): Bobot {
  return (_x, y) => {
    const t = bawah(y - pangkal, sendi, zonaSendi), u = bawah(y - pangkal, ujung, zonaUjung);
    // Atas ke tengah ke bawah: tulang tengah memegang puncak lengkungan.
    const atas = Math.max(0, 1 - 2 * t), turun = Math.max(0, 2 * t - 1);
    return [[n[0], atas], [n[1], 1 - atas - turun], [n[2], turun * (1 - u)], [n[3], turun * u]];
  };
}
export const bobotLengan = (s: Sisi): Bobot => anggotaBadan(Y.bahu, Y.siku, Y.pergelangan, 0.07, 0.03, [`lenganAtas${s}`, `siku${s}`, `lenganBawah${s}`, `tangan${s}`]);
export const bobotKaki = (s: Sisi): Bobot => anggotaBadan(Y.pinggul, Y.lutut, Y.engkel, 0.08, 0.035, [`paha${s}`, `lutut${s}`, `betis${s}`, `telapak${s}`]);

/** Tulis atribut `skinIndex` dan `skinWeight` ke geometri yang sudah berada di ruang model. */
export function pasangBobot(g: THREE.BufferGeometry, bobot: Bobot): void {
  const p = g.getAttribute('position') as THREE.BufferAttribute, n = p.count;
  const idx = new Uint8Array(n * 4), w = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) bobot(p.getX(i), p.getY(i), p.getZ(i)).forEach(([nama, b], k) => { idx[i * 4 + k] = INDEKS[nama]; w[i * 4 + k] = b; });
  g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
}
