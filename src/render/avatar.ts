/**
 * Karakter chibi realistis: kepala besar tetapi berahang, leher, bahu, pinggang, lengan dan kaki meruncing,
 * tangan berjempol, sepatu berbentuk. Depan = +Z, sendi di tempat yang sama dengan versi kapsul lama
 * sehingga pose dan titik pakai alat tidak berubah.
 *
 * Bentuk dibangun dari kode dengan topologi tetap, jadi `lemak` dan `otot` menjadi morph target
 * (bukan skala per bagian). Geometri dibagi semua avatar; yang berbeda hanya bobot morph per mesh.
 * Nanti, kalau Blender sudah ada, isi berkas ini boleh diganti model glTF dengan antarmuka yang sama.
 */
import * as THREE from 'three';
import type { GayaBaju, GayaCelana, GayaRambut, GayaSepatu, Profil } from '../sim/profil';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PALET } from '../data/palet';
import { bahan, bayanganKontak, tekstur } from './bahan';

export type Ekspresi = 'senyum' | 'usaha' | 'kaget' | 'netral';

export interface Avatar {
  grup: THREE.Group;
  /** pusat putaran badan (setinggi pinggul): rebah, duduk, dan membungkuk berputar di sini */
  panggul: THREE.Group;
  badan: THREE.Group; kepala: THREE.Group;
  /** lengan dan kaki (mesh) yang bisa menekuk di siku dan lutut lewat morph */
  lenganM: THREE.Mesh[]; kakiM: THREE.Mesh[];
  /** barang di genggaman (dumbbell), tersembunyi sampai dipakai */
  pegang: THREE.Group[];
  kakiK: THREE.Group; kakiR: THREE.Group; lenganK: THREE.Group; lenganR: THREE.Group;
  fase: number; mata: THREE.Object3D[]; kedipT: number;
  /** mesh yang punya morph [lemak, otot]; lengan dan kaki menambah [tekuk1, tekuk2] */
  morf: THREE.Mesh[];
  mulut: THREE.Mesh; pipi: THREE.Mesh[]; ekspresi: Ekspresi;
  /** cetakan "FTL" di dada (hanya gaya baju kaosFtl) */
  logo: THREE.Mesh | null;
  /** bahu sedikit lebih sempit untuk karakter wanita */
  wanita: boolean;
}

/* ---------- pembangun geometri ---------- */
type Titik = [number, number, number];
const T = (a: number, b = 0, c = 0): Titik => [a, b, c];
/** Nilai dasar + pengaruh lemak + pengaruh otot. */
const nilai = (t: Titik | undefined, L: number, O: number) => (t ? t[0] + t[1] * L + t[2] * O : 0);

/**
 * Jala persegi dengan topologi tetap. u melingkar (tanpa kolom ganda, jadi tanpa jahitan), v sepanjang.
 * f dievaluasi pada tiga keadaan (dasar, lemak penuh, otot penuh) untuk membuat morph target relatif.
 */
function jala(nu: number, nv: number, f: (u: number, v: number, L: number, O: number) => Titik, morf = true): THREE.BufferGeometry {
  const buat = (L: number, O: number) => {
    const a = new Float32Array(nu * (nv + 1) * 3);
    let k = 0;
    for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
      const p = f(i / nu, j / nv, L, O);
      a[k++] = p[0]; a[k++] = p[1]; a[k++] = p[2];
    }
    return a;
  };
  const dasar = buat(0, 0);
  const idx: number[] = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * nu + i, b = j * nu + (i + 1) % nu, c = a + nu, d = b + nu;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(dasar, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Urutan sisi diputuskan dari arah normal: normal harus menjauhi pusat bangun, apa pun arah parameter u dan v.
  const n = g.getAttribute('normal') as THREE.BufferAttribute;
  let cx = 0, cy = 0, cz = 0;
  for (let k = 0; k < dasar.length; k += 3) { cx += dasar[k] as number; cy += dasar[k + 1] as number; cz += dasar[k + 2] as number; }
  const jml = dasar.length / 3; cx /= jml; cy /= jml; cz /= jml;
  let skor = 0;
  for (let k = 0; k < jml; k++) {
    skor += n.getX(k) * ((dasar[k * 3] as number) - cx) + n.getY(k) * ((dasar[k * 3 + 1] as number) - cy) + n.getZ(k) * ((dasar[k * 3 + 2] as number) - cz);
  }
  if (skor < 0) {
    for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1] as number; idx[k + 1] = idx[k + 2] as number; idx[k + 2] = t; }
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  if (morf) {
    const sel = (m: Float32Array) => { const o = new Float32Array(m.length); for (let k = 0; k < m.length; k++) o[k] = (m[k] as number) - (dasar[k] as number); return o; };
    g.morphAttributes.position = [new THREE.BufferAttribute(sel(buat(1, 0)), 3), new THREE.BufferAttribute(sel(buat(0, 1)), 3)];
    g.morphTargetsRelative = true;
  }
  return g;
}

const cr = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
function splin(v: number[], t: number, halus: boolean): number {
  const n = v.length, i = Math.max(0, Math.min(n - 2, Math.floor(t))), f = t - i;
  const p1 = v[i] as number, p2 = v[i + 1] as number;
  if (!halus) return p1 + (p2 - p1) * f;
  return cr(v[Math.max(0, i - 1)] as number, p1, p2, v[Math.min(n - 1, i + 2)] as number, f);
}

interface Baris { y: number; w: Titik; d: Titik; z?: Titik }
/** Tabung bertampang elips dari daftar baris (tinggi, setengah lebar, setengah dalam, geser depan). Baris w=0 menutup ujung. */
function tabung(baris: Baris[], halus = true, nu = 16): THREE.BufferGeometry {
  const n = baris.length, sub = halus ? 3 : 1, nv = (n - 1) * sub;
  return jala(nu, nv, (u, v, L, O) => {
    const t = v * (n - 1);
    const ambil = (g: (b: Baris) => number) => splin(baris.map(g), t, halus);
    const y = ambil((b) => b.y);
    const w = Math.max(0, ambil((b) => nilai(b.w, L, O))), d = Math.max(0, ambil((b) => nilai(b.d, L, O)));
    const z = ambil((b) => nilai(b.z, L, O));
    const a = u * Math.PI * 2;
    return [w * Math.sin(a), y, z + d * Math.cos(a)];
  });
}
const B = (y: number, w: Titik, d: Titik = w, z?: Titik): Baris => (z ? { y, w, d, z } : { y, w, d });
const TUTUP = T(0);

/* ---------- bentuk badan ---------- */
const TORSO: Baris[] = [
  B(0.76, TUTUP), B(0.78, T(0.13, 0.04), T(0.10, 0.03), T(0, 0.015)),
  B(0.86, T(0.185, 0.12), T(0.135, 0.11), T(0, 0.07)), B(1.0, T(0.18, 0.17), T(0.135, 0.19), T(0, 0.11)),
  B(1.16, T(0.20, 0.11, 0.03), T(0.145, 0.11, 0.02), T(0, 0.06, 0.005)), B(1.30, T(0.235, 0.045, 0.05), T(0.15, 0.045, 0.03), T(0, 0.01, 0.01)),
  B(1.42, T(0.255, 0.03, 0.06), T(0.125, 0.025, 0.02)), B(1.50, T(0.12, 0.01, 0.01), T(0.095, 0.01, 0.005)), B(1.54, TUTUP),
];
const lebihkan = (r: Baris, e: number): Baris => ({ ...r, w: T(r.w[0] + e, r.w[1], r.w[2]), d: T(r.d[0] + e, r.d[1], r.d[2]) });
const KAOS: Baris[] = [B(0.855, TUTUP), ...TORSO.slice(2, -1).map((r) => lebihkan(r, 0.012)), B(1.54, TUTUP)];
const CELANA_PINGGUL: Baris[] = [
  B(0.735, TUTUP), B(0.775, T(0.135, 0.04), T(0.105, 0.03), T(0, 0.015)), B(0.86, T(0.19, 0.12), T(0.14, 0.11), T(0, 0.07)),
  B(0.95, T(0.186, 0.15), T(0.14, 0.16), T(0, 0.1)), B(0.96, TUTUP),
];
const LEHER: Baris[] = [B(1.42, TUTUP), B(1.45, T(0.075, 0.025, 0.01)), B(1.62, T(0.07, 0.02, 0.008)), B(1.66, TUTUP)];
const LENGAN: Baris[] = [
  B(0.03, TUTUP), B(0, T(0.085, 0.02, 0.025)), B(-0.12, T(0.082, 0.02, 0.045)), B(-0.28, T(0.068, 0.015, 0.02)),
  B(-0.42, T(0.06, 0.012, 0.012)), B(-0.52, T(0.045, 0.008, 0.004)), B(-0.54, TUTUP),
];
const LENGAN_PENDEK: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.107, 0.02, 0.025)), B(-0.12, T(0.104, 0.02, 0.045)), B(-0.21, T(0.095, 0.018, 0.032)), B(-0.212, TUTUP),
];
const TANGAN: Baris[] = [
  B(-0.5, TUTUP), B(-0.52, T(0.052, 0.005, 0.003)), B(-0.58, T(0.078, 0.008, 0.005), T(0.055, 0.005, 0.003)),
  B(-0.645, T(0.062, 0.005, 0.003), T(0.045, 0.003)), B(-0.68, TUTUP),
];
const KAKI: Baris[] = [
  B(0.03, TUTUP), B(0, T(0.115, 0.035, 0.025)), B(-0.18, T(0.108, 0.035, 0.03)), B(-0.36, T(0.08, 0.025, 0.015)),
  B(-0.5, T(0.075, 0.025, 0.015)), B(-0.62, T(0.05, 0.012, 0.005)), B(-0.65, TUTUP),
];
const CELANA_PENDEK: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.127, 0.035, 0.025)), B(-0.18, T(0.12, 0.035, 0.03)), B(-0.3, T(0.105, 0.03, 0.025)), B(-0.302, TUTUP),
];
const SEPATU: Baris[] = [
  B(-0.565, TUTUP), B(-0.58, T(0.062, 0.01), T(0.062, 0.01)), B(-0.66, T(0.085, 0.015), T(0.12, 0.015), T(0.035)),
  B(-0.74, T(0.1, 0.015), T(0.16, 0.015), T(0.06)), B(-0.775, T(0.085, 0.01), T(0.15, 0.01), T(0.065)), B(-0.785, TUTUP, TUTUP, T(0.065)),
];

/** Tanktop: bahu menyempit dan lengan terbuka. */
const KAOS_TANK: Baris[] = [B(0.855, TUTUP), ...TORSO.slice(2, 6).map((r) => lebihkan(r, 0.012)), B(1.42, T(0.2, 0.03, 0.05), T(0.115, 0.025, 0.02)), B(1.49, T(0.085, 0.01, 0.01), T(0.08, 0.01, 0.005)), B(1.54, TUTUP)];
const LENGAN_PANJANG: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.107, 0.02, 0.025)), B(-0.12, T(0.104, 0.02, 0.045)), B(-0.28, T(0.09, 0.015, 0.02)), B(-0.42, T(0.082, 0.012, 0.012)), B(-0.505, T(0.066, 0.008, 0.004)), B(-0.507, TUTUP),
];
/** Garis putih di ujung lengan baju dan di bawah celana pendek (cincin tipis tepat di atas permukaan kain). */
const GARIS_LENGAN: Baris[] = [B(-0.172, TUTUP), B(-0.175, T(0.104, 0.02, 0.038)), B(-0.2, T(0.101, 0.019, 0.034)), B(-0.203, TUTUP)];
const GARIS_CELANA: Baris[] = [B(-0.238, TUTUP), B(-0.241, T(0.118, 0.033, 0.028)), B(-0.268, T(0.113, 0.032, 0.027)), B(-0.271, TUTUP)];
const CELANA_CAPRI: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.127, 0.035, 0.025)), B(-0.18, T(0.12, 0.035, 0.03)), B(-0.36, T(0.092, 0.025, 0.015)), B(-0.46, T(0.088, 0.025, 0.015)), B(-0.462, TUTUP),
];
const CELANA_PANJANG: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.127, 0.035, 0.025)), B(-0.18, T(0.12, 0.035, 0.03)), B(-0.36, T(0.092, 0.025, 0.015)), B(-0.5, T(0.087, 0.025, 0.015)), B(-0.58, T(0.068, 0.015, 0.008)), B(-0.582, TUTUP),
];
const SEPATU_TINGGI: Baris[] = [
  B(-0.47, TUTUP), B(-0.485, T(0.08, 0.025, 0.015)), B(-0.58, T(0.072, 0.02, 0.01)), B(-0.66, T(0.085, 0.02), T(0.12, 0.015), T(0.035)),
  B(-0.74, T(0.1, 0.02), T(0.16, 0.015), T(0.06)), B(-0.775, T(0.085, 0.01), T(0.15, 0.01), T(0.065)), B(-0.785, TUTUP, TUTUP, T(0.065)),
];

/* Gaya Pebble Studio (creator 2026-11-30): pakaian dan celana baru, dibangun dari tabung yang sama dengan badan. */
/** Kaos crop: berhenti di atas pusar, perut kulit terlihat di bawahnya. */
const KAOS_CROP: Baris[] = [B(1.05, TUTUP), ...TORSO.slice(3, -1).map((r) => lebihkan(r, 0.014)), B(1.54, TUTUP)];
/** Legging: menempel di kaki sampai pergelangan. */
const CELANA_LEGGING: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.122, 0.035, 0.025)), B(-0.18, T(0.114, 0.035, 0.03)), B(-0.36, T(0.087, 0.025, 0.015)), B(-0.5, T(0.081, 0.025, 0.015)), B(-0.57, T(0.058, 0.012, 0.005)), B(-0.572, TUTUP),
];
/** Celana longgar (sweatpants): lebih lebar dan menggembung di pergelangan. */
const CELANA_LONGGAR: Baris[] = [
  B(0.035, TUTUP), B(0, T(0.135, 0.035, 0.025)), B(-0.18, T(0.13, 0.035, 0.03)), B(-0.36, T(0.108, 0.025, 0.015)), B(-0.5, T(0.1, 0.025, 0.015)), B(-0.56, T(0.085, 0.015, 0.008)), B(-0.562, TUTUP),
];
/** Celana pendek ketat (compression shorts). */
const CELANA_KOMPRESI: Baris[] = [B(0.035, TUTUP), B(0, T(0.121, 0.035, 0.025)), B(-0.18, T(0.113, 0.035, 0.03)), B(-0.22, T(0.108, 0.033, 0.028)), B(-0.222, TUTUP)];

/** Kepala: bola yang rahangnya meruncing; lemak melebarkan pipi dan rahang, otot sedikit menegaskan rahang. */
function titikKepala(dx: number, dy: number, dz: number, L: number, O: number, k = 1): Titik {
  const t = dy < 0 ? Math.pow(-dy, 1.4) : 0;
  const pipi = Math.exp(-Math.pow((dy + 0.25) / 0.3, 2));
  const lebar = 1 - 0.34 * t + (0.2 * L + 0.05 * O) * t + 0.09 * L * pipi;
  const depan = 1 - 0.3 * t + 0.2 * L * t + 0.05 * L * pipi;
  return [dx * 0.36 * lebar * k, dy * 0.335 * k, dz * 0.35 * depan * k + (dz > 0 ? 0.02 * t * k : 0)];
}
const KEPALA = () => jala(28, 18, (u, v, L, O) => {
  const th = v * Math.PI, ph = u * Math.PI * 2;
  return titikKepala(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph), L, O);
});

/** Penutup rambut: kepala diperbesar sedikit, tepinya turun di belakang dan naik di depan. */
const TOPI = (turun: number, skala = 1.075) => jala(28, 12, (u, v) => {
  const ph = u * Math.PI * 2, belakang = (1 - Math.cos(ph)) / 2;
  const th = v * Math.PI * (0.36 + Math.pow(belakang, 0.8) * (0.5 + turun));
  const p = titikKepala(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph), 0, 0, skala);
  return [p[0], p[1] + 0.01, p[2] - 0.015];
}, false);

/** Gumpalan rambut meruncing yang melengkung, dengan pangkal di titik (0,0,0) dan ujung di +Y. */
const RUMBAI = (panjang: number, jari: number, lengkung: number) => jala(10, 8, (u, v) => {
  const bulat = v < 0.2 ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - v / 0.2, 2))) : 1;
  const r = jari * Math.pow(1 - v, 0.75) * bulat, a = u * Math.PI * 2;
  return [lengkung * panjang * v * v + r * Math.cos(a), panjang * v, r * Math.sin(a)];
}, false);

interface DefRumbai { th: number; ph: number; arah: Titik; panjang: number; jari: number; lengkung: number }
const PI = Math.PI;
const GAYA_RUMBAI: Record<GayaRambut, DefRumbai[]> = {
  jambul: [
    { th: 0.17 * PI, ph: 0, arah: [0, 1, 1.1], panjang: 0.36, jari: 0.125, lengkung: -0.55 },
    { th: 0.22 * PI, ph: 0.7, arah: [0.35, 1, 0.1], panjang: 0.3, jari: 0.11, lengkung: 0.3 },
    { th: 0.22 * PI, ph: -0.7, arah: [-0.35, 1, 0.1], panjang: 0.3, jari: 0.11, lengkung: -0.3 },
    { th: 0.34 * PI, ph: 1.8, arah: [0.55, 0.9, -0.6], panjang: 0.26, jari: 0.1, lengkung: 0.3 },
    { th: 0.34 * PI, ph: -1.8, arah: [-0.55, 0.9, -0.6], panjang: 0.26, jari: 0.1, lengkung: -0.3 },
    { th: 0.25 * PI, ph: PI, arah: [0, 0.8, -1], panjang: 0.3, jari: 0.12, lengkung: 0.4 },
  ],
  pendek: [
    { th: 0.3 * PI, ph: 0.35, arah: [0.4, 0.3, 1], panjang: 0.16, jari: 0.1, lengkung: 0.3 },
    { th: 0.3 * PI, ph: -0.35, arah: [-0.4, 0.3, 1], panjang: 0.16, jari: 0.1, lengkung: -0.3 },
    { th: 0.3 * PI, ph: 0, arah: [0, 0.2, 1], panjang: 0.15, jari: 0.1, lengkung: 0 },
    { th: 0.55 * PI, ph: 1.5, arah: [1, 0, -0.1], panjang: 0.1, jari: 0.12, lengkung: 0.2 },
    { th: 0.55 * PI, ph: -1.5, arah: [-1, 0, -0.1], panjang: 0.1, jari: 0.12, lengkung: -0.2 },
  ],
  botak: [],
  cepak: [],
  poni: [
    { th: 0.17 * PI, ph: 0, arah: [0.6, 0.6, 0.9], panjang: 0.3, jari: 0.12, lengkung: -0.5 },
    { th: 0.33 * PI, ph: -0.9, arah: [-0.5, -0.25, 1], panjang: 0.17, jari: 0.09, lengkung: 0.2 },
    { th: 0.33 * PI, ph: -0.4, arah: [-0.2, -0.3, 1], panjang: 0.17, jari: 0.09, lengkung: 0.2 },
    { th: 0.33 * PI, ph: 0.15, arah: [0.15, -0.3, 1], panjang: 0.17, jari: 0.09, lengkung: 0.2 },
    { th: 0.33 * PI, ph: 0.7, arah: [0.5, -0.25, 1], panjang: 0.16, jari: 0.09, lengkung: 0.2 },
  ],
  belah: [
    { th: 0.3 * PI, ph: 0.55, arah: [0.8, -0.2, 0.8], panjang: 0.22, jari: 0.11, lengkung: 0.3 },
    { th: 0.3 * PI, ph: -0.55, arah: [-0.8, -0.2, 0.8], panjang: 0.22, jari: 0.11, lengkung: -0.3 },
    { th: 0.2 * PI, ph: 0.4, arah: [0.7, 0.5, 0.5], panjang: 0.2, jari: 0.1, lengkung: 0.3 },
    { th: 0.2 * PI, ph: -0.4, arah: [-0.7, 0.5, 0.5], panjang: 0.2, jari: 0.1, lengkung: -0.3 },
  ],
  jabrik: [
    { th: 0.12 * PI, ph: 0, arah: [0, 1, 0.3], panjang: 0.32, jari: 0.11, lengkung: 0.2 },
    { th: 0.2 * PI, ph: 0.9, arah: [0.6, 0.9, 0.2], panjang: 0.28, jari: 0.1, lengkung: 0.3 },
    { th: 0.2 * PI, ph: -0.9, arah: [-0.6, 0.9, 0.2], panjang: 0.28, jari: 0.1, lengkung: -0.3 },
    { th: 0.3 * PI, ph: 1.8, arah: [0.9, 0.5, -0.3], panjang: 0.24, jari: 0.1, lengkung: 0.3 },
    { th: 0.3 * PI, ph: -1.8, arah: [-0.9, 0.5, -0.3], panjang: 0.24, jari: 0.1, lengkung: -0.3 },
    { th: 0.25 * PI, ph: PI, arah: [0, 0.6, -1], panjang: 0.28, jari: 0.11, lengkung: 0.4 },
    { th: 0.15 * PI, ph: 0.45, arah: [0.3, 1, 0.6], panjang: 0.3, jari: 0.1, lengkung: -0.3 },
    { th: 0.15 * PI, ph: -0.45, arah: [-0.3, 1, 0.6], panjang: 0.3, jari: 0.1, lengkung: 0.3 },
  ],
  cepol: [
    { th: 0.3 * PI, ph: 0.45, arah: [0.5, -0.2, 1], panjang: 0.15, jari: 0.09, lengkung: 0.2 },
    { th: 0.3 * PI, ph: -0.45, arah: [-0.5, -0.2, 1], panjang: 0.15, jari: 0.09, lengkung: -0.2 },
  ],
  bob: [
    { th: 0.3 * PI, ph: 0.5, arah: [0.6, -0.4, 1], panjang: 0.17, jari: 0.1, lengkung: 0.25 },
    { th: 0.3 * PI, ph: 0, arah: [0, -0.4, 1], panjang: 0.16, jari: 0.1, lengkung: 0 },
    { th: 0.3 * PI, ph: -0.5, arah: [-0.6, -0.4, 1], panjang: 0.17, jari: 0.1, lengkung: -0.25 },
  ],
  kuncir: [
    { th: 0.3 * PI, ph: 0.4, arah: [0.4, -0.2, 1], panjang: 0.16, jari: 0.09, lengkung: 0.2 },
    { th: 0.3 * PI, ph: -0.4, arah: [-0.4, -0.2, 1], panjang: 0.16, jari: 0.09, lengkung: -0.2 },
    { th: 0.3 * PI, ph: 0, arah: [0, -0.3, 1], panjang: 0.16, jari: 0.09, lengkung: 0 },
    { th: 0.47 * PI, ph: PI, arah: [0, -0.5, -1], panjang: 0.46, jari: 0.1, lengkung: 0.6 },
  ],
};
/** Bentuk penutup kepala per gaya: `turun` = seberapa rendah tepi belakang, `skala` = tebal rambut. */
const TOPI_GAYA: Record<GayaRambut, { turun: number; skala: number }> = {
  jambul: { turun: 0, skala: 1.075 }, pendek: { turun: -0.05, skala: 1.075 }, botak: { turun: 0, skala: 1.075 }, cepak: { turun: -0.08, skala: 1.045 },
  poni: { turun: 0, skala: 1.075 }, belah: { turun: -0.03, skala: 1.075 }, jabrik: { turun: 0, skala: 1.075 }, kuncir: { turun: -0.03, skala: 1.075 },
  cepol: { turun: -0.03, skala: 1.075 }, bob: { turun: 0.32, skala: 1.09 },
};

/* ---------- geometri bersama (dibuat sekali, dipakai semua avatar) ---------- */
let G: {
  torso: THREE.BufferGeometry; kaos: THREE.BufferGeometry; celanaPinggul: THREE.BufferGeometry; leher: THREE.BufferGeometry;
  lengan: THREE.BufferGeometry; lenganPendek: THREE.BufferGeometry; tangan: THREE.BufferGeometry;
  kaki: THREE.BufferGeometry; celanaPendek: THREE.BufferGeometry; sepatu: THREE.BufferGeometry; kepala: THREE.BufferGeometry;
  kaosTank: THREE.BufferGeometry; lenganPanjang: THREE.BufferGeometry; garisLengan: THREE.BufferGeometry; celanaCapri: THREE.BufferGeometry;
  celanaPanjang: THREE.BufferGeometry; garisCelana: THREE.BufferGeometry; sepatuTinggi: THREE.BufferGeometry;
  jempol: THREE.BufferGeometry; telinga: THREE.BufferGeometry; mata: THREE.BufferGeometry;
  alis: THREE.BufferGeometry; pipi: THREE.BufferGeometry; mulut: THREE.BufferGeometry;
  sol: THREE.BufferGeometry; mansetHoodie: THREE.BufferGeometry;
  kaosCrop: THREE.BufferGeometry; celanaLegging: THREE.BufferGeometry; celanaLonggar: THREE.BufferGeometry; celanaKompresi: THREE.BufferGeometry;
} | null = null;
const rambut = new Map<string, THREE.BufferGeometry>();
function geo() {
  if (!G) G = {
    torso: tabung(TORSO), kaos: tabung(KAOS), celanaPinggul: tabung(CELANA_PINGGUL), leher: tabung(LEHER),
    lengan: tabung(LENGAN), lenganPendek: tabung(LENGAN_PENDEK, false), tangan: tabung(TANGAN),
    kaki: tabung(KAKI), celanaPendek: tabung(CELANA_PENDEK, false), sepatu: tabung(SEPATU), kepala: KEPALA(),
    kaosTank: tabung(KAOS_TANK), lenganPanjang: tabung(LENGAN_PANJANG, false), garisLengan: tabung(GARIS_LENGAN, false), celanaCapri: tabung(CELANA_CAPRI, false),
    celanaPanjang: tabung(CELANA_PANJANG, false), garisCelana: tabung(GARIS_CELANA, false), sepatuTinggi: tabung(SEPATU_TINGGI),
    jempol: new THREE.SphereGeometry(0.03, 8, 6), telinga: new THREE.SphereGeometry(0.055, 10, 8),
    mata: new THREE.SphereGeometry(0.072, 14, 10),
    alis: new THREE.CapsuleGeometry(0.012, 0.07, 3, 6), pipi: new THREE.CircleGeometry(0.055, 14), mulut: new THREE.PlaneGeometry(0.13, 0.065),
    kaosCrop: tabung(KAOS_CROP), celanaLegging: tabung(CELANA_LEGGING, false), celanaLonggar: tabung(CELANA_LONGGAR, false), celanaKompresi: tabung(CELANA_KOMPRESI, false),
    sol: new RoundedBoxGeometry(0.21, 0.07, 0.4, 3, 0.032), mansetHoodie: new THREE.TorusGeometry(0.07, 0.018, 8, 16).rotateX(Math.PI / 2),
  };
  return G;
}
function geoRambut(kunci: string, buat: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = rambut.get(kunci);
  if (!g) { g = buat(); rambut.set(kunci, g); }
  return g;
}

/* ---------- wajah ---------- */
const matMulut = new Map<Ekspresi, THREE.MeshBasicMaterial>();
function mulutBahan(e: Ekspresi): THREE.MeshBasicMaterial {
  let m = matMulut.get(e);
  if (m) return m;
  const peta = tekstur(128, 64, (c) => {
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.strokeStyle = '#8a4a3e'; c.fillStyle = '#4a1d2a'; c.lineWidth = 7; // warna bibir dari prototipe
    if (e === 'senyum') { c.beginPath(); c.arc(64, 14, 30, 0.25 * PI, 0.75 * PI); c.stroke(); }
    else if (e === 'usaha') {
      c.beginPath(); c.moveTo(24, 22); c.quadraticCurveTo(64, 14, 104, 22); c.quadraticCurveTo(98, 52, 64, 52); c.quadraticCurveTo(30, 52, 24, 22); c.closePath();
      c.fill(); c.stroke(); c.fillStyle = '#fff'; c.fillRect(38, 24, 52, 10);
    } else if (e === 'kaget') { c.beginPath(); c.ellipse(64, 34, 14, 18, 0, 0, PI * 2); c.fill(); c.stroke(); }
    else { c.beginPath(); c.moveTo(44, 32); c.lineTo(84, 32); c.stroke(); }
  });
  m = new THREE.MeshBasicMaterial({ map: peta, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  matMulut.set(e, m);
  return m;
}
let texLogo: THREE.CanvasTexture | null = null;
const logoFtl = (): THREE.CanvasTexture => texLogo ??= tekstur(128, 64, (c) => {
  c.font = 'italic 800 62px "Barlow Condensed", "Arial Narrow", Arial, sans-serif';
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#F6F8FF'; c.fillText('FTL', 64, 34);
});
const matPipi = new THREE.MeshBasicMaterial({ color: 0xff7f8a, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
// Mata berlapis (panduan Pebble Gym): putih mata dan iris biru berlapis bening (clearcoat), pupil, dan dua titik kilau.
const matSklera = new THREE.MeshPhysicalMaterial({ color: 0xf6f8fc, roughness: 0.08, clearcoat: 1 });
const matIris = new THREE.MeshPhysicalMaterial({ color: 0x2563eb, roughness: 0.06, clearcoat: 1 });
const matPupil = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.04 });
const matKilau = new THREE.MeshBasicMaterial({ color: 0xffffff });
const geoSklera = new THREE.SphereGeometry(0.078, 18, 14), geoIris = new THREE.SphereGeometry(0.059, 18, 14), geoPupil = new THREE.SphereGeometry(0.033, 14, 10);
const geoKilau = new THREE.SphereGeometry(0.018, 8, 6), geoKilauKecil = new THREE.SphereGeometry(0.009, 6, 5);
const geoHidung = new THREE.SphereGeometry(0.026, 10, 8);
const geoBuluMata = new THREE.CapsuleGeometry(0.009, 0.04, 4, 8), matBuluMata = new THREE.MeshStandardMaterial({ color: 0x1a1f29, roughness: 0.35 });
/** Kekasaran per bagian (panduan Pebble): kulit 0,46, baju 0,80, celana 0,82, sepatu 0,40, rambut 0,34, aksen 0,6. Urutan sama dengan SLOT. */
const KASAR_SLOT = [0.46, 0.8, 0.82, 0.4, 0.34, 0.6];

/* ---------- penggabungan mesh ---------- */
/** Slot warna di atribut `slot`: warna sebenarnya datang dari palet per avatar, jadi geometri tetap bisa dibagi. */
const SLOT = { kulit: 0, baju: 1, celana: 2, sepatu: 3, rambut: 4, aksen: 5 } as const;
interface Potong { g: THREE.BufferGeometry; slot: number; m?: THREE.Matrix4 }

/** Gabungkan banyak bagian jadi satu geometri (satu draw call). Transformasi dipanggang; morph dari bagian tanpa morph diisi nol. */
function rakit(bagian: Potong[]): THREE.BufferGeometry {
  const adaMorf = bagian.some((b) => b.g.morphAttributes.position);
  const daftar = bagian.map((b) => {
    const c = b.g.clone();
    c.deleteAttribute('uv');
    // RoundedBoxGeometry tidak berindeks; penggabungan butuh semua bagian berindeks.
    if (!c.index) c.setIndex(Array.from({ length: (c.getAttribute('position') as THREE.BufferAttribute).count }, (_, i) => i));
    if (b.m) c.applyMatrix4(b.m);
    const n = (c.getAttribute('position') as THREE.BufferAttribute).count;
    c.setAttribute('slot', new THREE.BufferAttribute(new Float32Array(n).fill(b.slot), 1));
    if (adaMorf) {
      if (!c.morphAttributes.position) c.morphAttributes.position = [new THREE.BufferAttribute(new Float32Array(n * 3), 3), new THREE.BufferAttribute(new Float32Array(n * 3), 3)];
      c.morphTargetsRelative = true;
    }
    return c;
  });
  const hasil = mergeGeometries(daftar, false) as THREE.BufferGeometry;
  if (adaMorf) hasil.morphTargetsRelative = true;
  return hasil;
}

const gabungan = new Map<string, THREE.BufferGeometry>();
function ambilGabungan(kunci: string, buat: () => Potong[], tekuk?: Tekuk): THREE.BufferGeometry {
  let g = gabungan.get(kunci);
  if (!g) { g = rakit(buat()); if (tekuk) tambahTekuk(g, tekuk); gabungan.set(kunci, g); }
  return g;
}

/* ---------- tekuk siku dan lutut ---------- */
/** Sendi menekuk lewat dua morph tambahan: 0..50 derajat lalu 50..125 derajat (hampir melengkung, tanpa tulang). */
const SUDUT_TEKUK = [(50 * PI) / 180, (125 * PI) / 180] as const;
interface Tekuk { pivotY: number; zona: number; /** +1 = ruas bawah berputar ke belakang (lutut), -1 = ke depan (siku) */ arah: 1 | -1 }

/**
 * Tambahkan morph tekuk ke geometri anggota badan: titik di bawah `pivotY` berputar mengelilingi sumbu X di sendi,
 * dengan peralihan halus selebar `zona`. Normal ikut diputar supaya cahaya dan garis tepi tetap benar.
 */
function tambahTekuk(g: THREE.BufferGeometry, t: Tekuk): void {
  const pos = g.getAttribute('position') as THREE.BufferAttribute, nor = g.getAttribute('normal') as THREE.BufferAttribute;
  const n = pos.count;
  const bobot = (y: number) => { const u = Math.max(0, Math.min(1, (t.pivotY + t.zona - y) / (2 * t.zona))); return u * u * (3 - 2 * u); };
  const hitung = (sudut: number) => {
    const p = new Float32Array(n * 3), q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const a = t.arah * sudut * bobot(y), c = Math.cos(a), s = Math.sin(a), py = y - t.pivotY;
      p[i * 3] = x; p[i * 3 + 1] = t.pivotY + py * c - z * s; p[i * 3 + 2] = py * s + z * c;
      const ny = nor.getY(i), nz = nor.getZ(i);
      q[i * 3] = nor.getX(i); q[i * 3 + 1] = ny * c - nz * s; q[i * 3 + 2] = ny * s + nz * c;
    }
    return { p, q };
  };
  const a0 = { p: pos.array as Float32Array, q: nor.array as Float32Array }, a1 = hitung(SUDUT_TEKUK[0]), a2 = hitung(SUDUT_TEKUK[1]);
  const selisih = (b: Float32Array, a: Float32Array) => { const o = new Float32Array(b.length); for (let i = 0; i < b.length; i++) o[i] = (b[i] as number) - (a[i] as number); return new THREE.BufferAttribute(o, 3); };
  const nol = () => new THREE.BufferAttribute(new Float32Array(n * 3), 3);
  g.morphAttributes.position = [...(g.morphAttributes.position ?? []), selisih(a1.p, a0.p), selisih(a2.p, a1.p)];
  // Normal morph harus ada untuk setiap target, jadi target lemak dan otot diisi nol.
  g.morphAttributes.normal = [nol(), nol(), selisih(a1.q, a0.q), selisih(a2.q, a1.q)];
  g.morphTargetsRelative = true;
}

/** Tekuk satu sendi (siku atau lutut) sebesar `rad` radian. */
export function tekukSendi(mesh: THREE.Mesh, rad: number): void {
  const w = mesh.morphTargetInfluences;
  if (!w || w.length < 4) return;
  const r = Math.max(0, Math.min(SUDUT_TEKUK[1], rad));
  w[2] = Math.min(1, r / SUDUT_TEKUK[0]);
  w[3] = r > SUDUT_TEKUK[0] ? (r - SUDUT_TEKUK[0]) / (SUDUT_TEKUK[1] - SUDUT_TEKUK[0]) : 0;
}
const geser = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
/**
 * Kepala chibi Pebble Studio (prototipe pemilik): rasio kepala ke tubuh mendekati 1 : 2,5. Kepala diperbesar 1,25x
 * dengan dasarnya tetap di pangkal leher (1,525), jadi pusatnya naik; badan dan sendi tidak berubah supaya pose alat tetap pas.
 */
const SKALA_KEPALA = 1.25;
const TINGGI_KEPALA = 1.525 + 0.335 * SKALA_KEPALA - 0.014;
const MATRIKS_KEPALA = new THREE.Matrix4().compose(new THREE.Vector3(0, TINGGI_KEPALA, 0), new THREE.Quaternion(), new THREE.Vector3(SKALA_KEPALA, SKALA_KEPALA, SKALA_KEPALA));
const dariKepala = (pos: THREE.Vector3, q = new THREE.Quaternion(), sk = new THREE.Vector3(1, 1, 1)) =>
  new THREE.Matrix4().compose(pos, q, sk).premultiply(MATRIKS_KEPALA);

/**
 * Hoodie prototipe: lipatan bawah krem, saku kanguru, dua tali serut, dan tudung yang terlipat di tengkuk.
 * Ukuran disesuaikan dengan badan di berkas ini (pinggang sekitar 0,19 x 0,14).
 */
function detailHoodie(crop = false): Potong[] {
  const torus = (r: number, t: number) => new THREE.TorusGeometry(r, t, 10, 24);
  const m = (x: number, y: number, z: number, e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1)) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(e), s);
  // Hoodie crop: lipatan bawah naik ke batas kaos crop, tanpa saku kanguru.
  if (crop) return [
    { g: torus(0.2, 0.03), slot: SLOT.aksen, m: m(0, 1.06, 0.004, new THREE.Euler(PI / 2, 0, 0), new THREE.Vector3(1, 0.74, 1)) },
    ...[-0.055, 0.055].map((dx): Potong => ({ g: new THREE.CapsuleGeometry(0.011, 0.11, 4, 8), slot: SLOT.aksen, m: m(dx, 1.33, 0.13) })),
    { g: torus(0.15, 0.055), slot: SLOT.baju, m: m(0, 1.47, -0.05, new THREE.Euler(PI / 2 + 0.22, 0, 0), new THREE.Vector3(1.15, 1, 1)) },
  ];
  return [
    { g: torus(0.2, 0.034), slot: SLOT.aksen, m: m(0, 0.885, 0.004, new THREE.Euler(PI / 2, 0, 0), new THREE.Vector3(1, 0.74, 1)) },
    { g: new RoundedBoxGeometry(0.24, 0.13, 0.06, 3, 0.028), slot: SLOT.baju, m: m(0, 1.0, 0.155) },
    ...[-0.055, 0.055].map((dx): Potong => ({ g: new THREE.CapsuleGeometry(0.011, 0.11, 4, 8), slot: SLOT.aksen, m: m(dx, 1.33, 0.13) })),
    { g: torus(0.15, 0.055), slot: SLOT.baju, m: m(0, 1.47, -0.05, new THREE.Euler(PI / 2 + 0.22, 0, 0), new THREE.Vector3(1.15, 1, 1)) },
  ];
}

/** Detail pakaian lain di badan: ritsleting jaket, kerah polo, kerah dan lis jaket varsity. */
function detailBaju(baju: GayaBaju): Potong[] {
  const m = (x: number, y: number, z: number, e = new THREE.Euler(), s = new THREE.Vector3(1, 1, 1)) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(e), s);
  const ritsleting = (): Potong => ({ g: new RoundedBoxGeometry(0.03, 0.56, 0.03, 2, 0.01), slot: SLOT.aksen, m: m(0, 1.16, 0.16, new THREE.Euler(-0.08, 0, 0)) });
  const kerah = (r: number, t: number, slot: number): Potong => ({ g: new THREE.TorusGeometry(r, t, 8, 20), slot, m: m(0, 1.47, -0.01, new THREE.Euler(PI / 2 + 0.12, 0, 0), new THREE.Vector3(1.15, 1, 1)) });
  const lis = (slot: number): Potong => ({ g: new THREE.TorusGeometry(0.2, 0.028, 8, 24), slot, m: m(0, 0.885, 0.004, new THREE.Euler(PI / 2, 0, 0), new THREE.Vector3(1, 0.74, 1)) });
  if (baju === 'jaket') return [ritsleting(), kerah(0.12, 0.035, SLOT.baju), lis(SLOT.aksen)];
  if (baju === 'varsity') return [ritsleting(), kerah(0.12, 0.035, SLOT.aksen), lis(SLOT.aksen)];
  if (baju === 'polo') return [kerah(0.13, 0.026, SLOT.aksen), { g: new RoundedBoxGeometry(0.05, 0.14, 0.025, 2, 0.01), slot: SLOT.aksen, m: m(0, 1.38, 0.15, new THREE.Euler(-0.15, 0, 0)) }];
  return [];
}

/** Headphone melingkar di leher dengan cincin LED biru, aksesori karakter prototipe. Mesh terpisah karena bahannya logam dan menyala. */
const matHeadphone = new THREE.MeshStandardMaterial({ color: 0x232a38, roughness: 0.24, metalness: 0.55 });
const matLed = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x38bdf8).multiplyScalar(2), toneMapped: false });
function headphone(): THREE.Group {
  const h = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.024, 10, 24, PI * 1.25), matHeadphone);
  band.rotation.set(PI / 2 - 0.12, 0, -PI * 0.12 - PI * 0.125); band.position.set(0, 1.5, 0.0);
  h.add(band);
  for (const hx of [-0.15, 0.15]) {
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 14), matHeadphone);
    cup.scale.set(0.75, 1, 1); cup.position.set(hx, 1.49, 0.11); h.add(cup);
    const led = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 8, 18), matLed);
    led.rotation.y = PI / 2; led.position.set(hx + Math.sign(hx) * 0.045, 1.49, 0.11); h.add(led);
  }
  h.traverse((o) => { o.castShadow = true; o.userData.tanpaGaris = true; });
  return h;
}

function geometriBadan(gaya: GayaRambut, baju: GayaBaju, wanita: boolean): THREE.BufferGeometry {
  const kunciBaju = baju === 'kaos' || baju === 'kaosFtl' || baju === 'lenganPanjang' ? 'kaos' : baju;
  return ambilGabungan(`badan-${gaya}-${kunciBaju}-${wanita ? 'w' : 'p'}`, () => {
    const g = geo();
    const crop = baju === 'hoodieCrop';
    const p: Potong[] = [
      { g: baju === 'tanktop' ? g.kaosTank : crop ? g.kaosCrop : g.kaos, slot: SLOT.baju }, { g: g.celanaPinggul, slot: SLOT.celana }, { g: g.leher, slot: SLOT.kulit },
      { g: g.kepala, slot: SLOT.kulit, m: MATRIKS_KEPALA },
    ];
    // Perut di bawah kaos crop: badan kulit di bawah pakaian.
    if (crop) p.push({ g: g.torso, slot: SLOT.kulit });
    if (baju === 'hoodie' || crop) p.push(...detailHoodie(crop));
    p.push(...detailBaju(baju));
    if (gaya === 'cepol') for (const sx of [-1, 1]) p.push({ g: geoRambut('cepol', () => new THREE.SphereGeometry(0.13, 14, 12)), slot: SLOT.rambut, m: dariKepala(new THREE.Vector3(sx * 0.27, 0.26, -0.04)) });
    if (gaya === 'bob') {
      for (const sx of [-1, 1]) p.push({ g: geoRambut('bobSisi', () => new THREE.CapsuleGeometry(0.1, 0.2, 6, 12)), slot: SLOT.rambut, m: dariKepala(new THREE.Vector3(sx * 0.31, -0.08, 0.0)) });
      p.push({ g: geoRambut('bobBelakang', () => new THREE.CapsuleGeometry(0.24, 0.2, 6, 14)), slot: SLOT.rambut, m: dariKepala(new THREE.Vector3(0, -0.06, -0.19), new THREE.Quaternion(), new THREE.Vector3(1.1, 1, 0.5)) });
    }
    for (const sx of [-1, 1]) {
      p.push({ g: g.telinga, slot: SLOT.kulit, m: dariKepala(new THREE.Vector3(sx * 0.352, -0.02, -0.005), new THREE.Quaternion(), new THREE.Vector3(0.5, 1, 0.8)) });
      // Alis wanita lebih tipis dan pendek (mockup: skala 0,65 x 0,85).
      p.push({ g: g.alis, slot: SLOT.rambut, m: dariKepala(new THREE.Vector3(sx * 0.14, 0.115, 0.31), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, PI / 2 + sx * 0.12)), wanita ? new THREE.Vector3(0.65, 0.85, 1) : new THREE.Vector3(1.08, 1, 1)) });
    }
    if (gaya !== 'botak') {
      p.push({ g: geoRambut(`topi${gaya}`, () => TOPI(TOPI_GAYA[gaya].turun, TOPI_GAYA[gaya].skala)), slot: SLOT.rambut, m: MATRIKS_KEPALA });
      // Ahoge: sejumput rambut berdiri di ubun-ubun, ciri karakter prototipe.
      p.push({ g: geoRambut('ahoge', () => new THREE.CapsuleGeometry(0.03, 0.1, 4, 8)), slot: SLOT.rambut, m: dariKepala(new THREE.Vector3(0.025, 0.41, 0.03), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.36))) });
      const up = new THREE.Vector3(0, 1, 0);
      for (const [i, r] of GAYA_RUMBAI[gaya].entries()) {
        const t = titikKepala(Math.sin(r.th) * Math.sin(r.ph), Math.cos(r.th), Math.sin(r.th) * Math.cos(r.ph), 0, 0, 1.0);
        const q = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(...r.arah).normalize());
        p.push({ g: geoRambut(`rumbai${gaya}${i}`, () => RUMBAI(r.panjang, r.jari, r.lengkung)), slot: SLOT.rambut, m: dariKepala(new THREE.Vector3(t[0], t[1] + 0.01, t[2] - 0.015), q) });
      }
    }
    return p;
  });
}
const geometriLengan = (sisi: -1 | 1, baju: GayaBaju) => ambilGabungan(`lengan${sisi}-${baju}`, () => {
  const g = geo();
  const p: Potong[] = [{ g: g.lengan, slot: SLOT.kulit }, { g: g.tangan, slot: SLOT.kulit }, { g: g.jempol, slot: SLOT.kulit, m: geser(-sisi * 0.058, -0.585, 0.035) }];
  if (baju === 'kaos' || baju === 'kaosFtl' || baju === 'polo') p.push({ g: g.lenganPendek, slot: SLOT.baju });
  if (baju === 'kaosFtl' || baju === 'polo') p.push({ g: g.garisLengan, slot: SLOT.aksen });
  if (baju === 'lenganPanjang' || baju === 'hoodie' || baju === 'hoodieCrop' || baju === 'jaket') p.push({ g: g.lenganPanjang, slot: SLOT.baju });
  // Jaket varsity: lengan warna aksen (putih) seperti jaket varsity sungguhan.
  if (baju === 'varsity') p.push({ g: g.lenganPanjang, slot: SLOT.aksen });
  if (baju === 'hoodie' || baju === 'hoodieCrop' || baju === 'varsity') p.push({ g: g.mansetHoodie, slot: baju === 'varsity' ? SLOT.baju : SLOT.aksen, m: geser(0, -0.5, 0) });
  // Garis lengan jaket track: strip tipis di sisi luar.
  if (baju === 'jaket') p.push({ g: geoRambut('garisJaket', () => new RoundedBoxGeometry(0.022, 0.46, 0.04, 2, 0.008)), slot: SLOT.aksen, m: geser(-sisi * 0.095, -0.24, 0) });
  return p;
}, { pivotY: -0.28, zona: 0.05, arah: -1 });
/** Sepatu: tinggi bagian atas, tebal sol, dan ada tidaknya strip aksen. Sneaker = Chunky Bubble-Sole prototipe. */
const SEPATU_GAYA: Record<GayaSepatu, { tinggi: boolean; sol: number; strip: boolean; tali?: boolean }> = {
  sneaker: { tinggi: false, sol: 0.07, strip: false }, hightop: { tinggi: true, sol: 0.05, strip: false }, knit: { tinggi: false, sol: 0.04, strip: false },
  court: { tinggi: false, sol: 0.05, strip: true }, slipon: { tinggi: false, sol: 0.035, strip: false }, crossfit: { tinggi: false, sol: 0.068, strip: true },
  retro: { tinggi: false, sol: 0.068, strip: true }, angkat: { tinggi: true, sol: 0.05, strip: false, tali: true },
};
const geometriKaki = (sisi: -1 | 1, celana: GayaCelana, sepatu: GayaSepatu) => ambilGabungan(`kaki${sisi}-${celana}-${sepatu}`, () => {
  const g = geo(), sp = SEPATU_GAYA[sepatu];
  const p: Potong[] = [{ g: g.kaki, slot: SLOT.kulit }, { g: sp.tinggi ? g.sepatuTinggi : g.sepatu, slot: SLOT.sepatu }];
  p.push({ g: geoRambut(`sol${sp.sol}`, () => new RoundedBoxGeometry(0.21, sp.sol, 0.4, 3, Math.min(0.032, sp.sol * 0.45))), slot: SLOT.aksen, m: geser(0, -0.797 + sp.sol / 2, 0.062) });
  if (sp.strip) p.push({ g: geoRambut('stripSepatu', () => new RoundedBoxGeometry(0.215, 0.03, 0.16, 2, 0.012)), slot: SLOT.aksen, m: geser(0, -0.71, 0.08) });
  if (sp.tali) p.push({ g: geoRambut('taliSepatu', () => new RoundedBoxGeometry(0.2, 0.045, 0.2, 2, 0.015)), slot: SLOT.aksen, m: geser(0, -0.64, 0.07) });
  const panjang = celana === 'panjang' || celana === 'jogger' || celana === 'track' || celana === 'kargo';
  if (celana === 'pendek' || celana === 'pendekGaris') p.push({ g: g.celanaPendek, slot: SLOT.celana });
  if (celana === 'pendekGaris') p.push({ g: g.garisCelana, slot: SLOT.aksen });
  if (celana === 'capri') p.push({ g: g.celanaCapri, slot: SLOT.celana });
  if (panjang) p.push({ g: g.celanaPanjang, slot: SLOT.celana });
  if (celana === 'legging') p.push({ g: g.celanaLegging, slot: SLOT.celana });
  if (celana === 'sweat') p.push({ g: g.celanaLonggar, slot: SLOT.celana });
  if (celana === 'kompresi') p.push({ g: g.celanaKompresi, slot: SLOT.celana });
  // Garis samping (jogger dan track) di sisi luar kaki, manset pergelangan (jogger dan kargo), saku kargo di paha luar.
  if (celana === 'jogger' || celana === 'track') p.push({ g: geoRambut(`garisCelana${celana}`, () => new RoundedBoxGeometry(0.02, 0.52, celana === 'track' ? 0.05 : 0.035, 2, 0.008)), slot: SLOT.aksen, m: geser(sisi * 0.118, -0.27, 0) });
  if (celana === 'jogger' || celana === 'kargo') p.push({ g: geoRambut('mansetCelana', () => new THREE.TorusGeometry(0.07, 0.016, 8, 18).rotateX(PI / 2)), slot: SLOT.celana, m: geser(0, -0.56, 0) });
  if (celana === 'kargo') p.push({ g: geoRambut('sakuKargo', () => new RoundedBoxGeometry(0.05, 0.12, 0.1, 2, 0.02)), slot: SLOT.celana, m: geser(sisi * 0.125, -0.2, 0) });
  return p;
}, { pivotY: -0.36, zona: 0.05, arah: 1 });

/** Satu bahan per avatar; warna dibaca dari palet lewat atribut `slot`. Program shader dibagi semua avatar. Kain dan kulit sama-sama kasar dan tidak berlogam. */
function bahanAvatar(pr: Profil): THREE.MeshPhysicalMaterial {
  // Panduan Pebble: kulit dan pakaian dengan sheen (kilau lembut seperti beludru), tanpa logam.
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, sheen: 0.3, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff1e6) });
  const palet = [pr.kulit, pr.baju, pr.celana, pr.sepatu, pr.rambut, PALET.putih].map((c) => new THREE.Color(c));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.palet = { value: palet };
    sh.uniforms.kasarSlot = { value: KASAR_SLOT };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float slot;\nuniform vec3 palet[6];\nuniform float kasarSlot[6];\nvarying vec3 vTint;\nvarying float vKasar;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = palet[int(slot + 0.5)];\nvKasar = kasarSlot[int(slot + 0.5)];');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vTint;\nvarying float vKasar;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vTint;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vKasar;');
  };
  m.customProgramCacheKey = () => 'avatar-palet-sheen';
  return m;
}

/* ---------- perakitan ---------- */
function sendi(induk: THREE.Object3D, x: number, y: number): THREE.Group {
  const j = new THREE.Group();
  j.position.set(x, y, 0);
  induk.add(j);
  return j;
}

export function buatAvatar(pr: Profil): Avatar {
  const g = geo();
  const mAvatar = bahanAvatar(pr);
  const grup = new THREE.Group(), panggul = new THREE.Group(), badan = new THREE.Group();
  panggul.position.y = 0.78; badan.position.y = -0.78; // semua koordinat badan tetap seperti sebelumnya; hanya poros putarnya di pinggul
  panggul.add(badan); grup.add(panggul);
  const morf: THREE.Mesh[] = [];
  const pasang = (induk: THREE.Object3D, geometri: THREE.BufferGeometry): void => {
    const mesh = new THREE.Mesh(geometri, mAvatar);
    mesh.castShadow = true;
    induk.add(mesh);
    morf.push(mesh);
  };

  const wanita = pr.gender === 'wanita';
  pasang(badan, geometriBadan(pr.gayaRambut, pr.gayaBaju, wanita));
  const kakiK = sendi(badan, -0.12, 0.78), kakiR = sendi(badan, 0.12, 0.78);
  pasang(kakiK, geometriKaki(-1, pr.gayaCelana, pr.gayaSepatu)); pasang(kakiR, geometriKaki(1, pr.gayaCelana, pr.gayaSepatu));
  const lenganK = sendi(badan, -0.3, 1.34), lenganR = sendi(badan, 0.3, 1.34);
  pasang(lenganK, geometriLengan(-1, pr.gayaBaju)); pasang(lenganR, geometriLengan(1, pr.gayaBaju));

  // Barang di genggaman: dumbbell di telapak, tersembunyi sampai pose yang memerlukannya.
  const pegang = [lenganK, lenganR].map((l) => {
    const d = new THREE.Group();
    d.position.set(0, -0.6, 0.02); d.visible = false;
    const logam = bahan(PALET.logam), pelat = bahan(PALET.hitam), aksen = bahan(PALET.jingga);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.26, 8), logam); bar.rotation.z = Math.PI / 2;
    d.add(bar);
    for (const sx of [-0.1, 0.1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 12), pelat); p.rotation.z = Math.PI / 2; p.position.x = sx; d.add(p); }
    for (const sx of [-0.135, 0.135]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10), aksen); p.rotation.z = Math.PI / 2; p.position.x = sx; d.add(p); }
    d.traverse((o) => { o.castShadow = true; o.userData.tanpaGaris = true; });
    l.add(d);
    return d;
  });

  if (pr.gayaBaju === 'hoodie') badan.add(headphone());

  // Wajah: bagian yang bergerak sendiri (kedip, ekspresi) atau tidak berlampu, jadi tetap terpisah.
  const kepala = new THREE.Group();
  kepala.position.set(0, TINGGI_KEPALA, 0);
  kepala.scale.setScalar(SKALA_KEPALA);
  badan.add(kepala);
  const mata: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) {
    // Satu grup per mata supaya kedipan (skala Y) menutup putih mata, iris, dan kilaunya bersama-sama.
    const m = new THREE.Group();
    m.position.set(sx * 0.137, -0.02, 0.3); m.rotation.y = sx * 0.18; m.userData.sy = 1;
    const sklera = new THREE.Mesh(geoSklera, matSklera); sklera.scale.set(0.95, 1.12, 0.45);
    const iris = new THREE.Mesh(geoIris, matIris); iris.scale.set(0.95, 1.12, 0.42); iris.position.set(0, -0.005, 0.016);
    const pupil = new THREE.Mesh(geoPupil, matPupil); pupil.scale.set(1, 1.1, 0.4); pupil.position.set(0, -0.005, 0.029);
    const kilau = new THREE.Mesh(geoKilau, matKilau); kilau.position.set(0.022, 0.026, 0.037);
    const kilau2 = new THREE.Mesh(geoKilauKecil, matKilau); kilau2.position.set(-0.019, -0.022, 0.036);
    for (const o of [sklera, iris, pupil, kilau, kilau2]) { o.userData.tanpaGaris = true; m.add(o); }
    // Bulu mata wanita: lentik di sudut luar mata.
    if (wanita) { const b = new THREE.Mesh(geoBuluMata, matBuluMata); b.position.set(sx * 0.07, 0.045, 0.02); b.rotation.z = sx * -0.75; b.userData.tanpaGaris = true; m.add(b); }
    kepala.add(m); mata.push(m);
  }
  const hidung = new THREE.Mesh(geoHidung, new THREE.MeshStandardMaterial({ color: pr.kulit, roughness: 0.56 }));
  hidung.scale.set(0.9, 0.8, 1); hidung.position.set(0, -0.1, 0.33); hidung.userData.tanpaGaris = true;
  kepala.add(hidung);
  const pipi: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(g.pipi, matPipi);
    p.position.set(sx * 0.2, -0.085, 0.27); p.rotation.y = sx * 0.55; p.userData.tanpaGaris = true;
    kepala.add(p); pipi.push(p);
  }
  const mulut = new THREE.Mesh(g.mulut, mulutBahan('senyum'));
  mulut.position.set(0, -0.155, 0.29); mulut.userData.tanpaGaris = true;
  kepala.add(mulut);

  // Cetakan "FTL" di dada kaos FTL: bidang tipis di atas kain, ikut maju-mundur menurut lemak dan otot (terapkanTubuh).
  let logo: THREE.Mesh | null = null;
  if (pr.gayaBaju === 'kaosFtl') {
    logo = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ map: logoFtl(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    logo.position.set(0, 1.2, 0.165); logo.userData.tanpaGaris = true;
    badan.add(logo);
  }

  grup.add(bayanganKontak(0.95));

  return { grup, panggul, badan, kepala, kakiK, kakiR, lenganK, lenganR, lenganM: [morf[3] as THREE.Mesh, morf[4] as THREE.Mesh], kakiM: [morf[1] as THREE.Mesh, morf[2] as THREE.Mesh], pegang, fase: 0, mata, kedipT: 2, morf, mulut, pipi, ekspresi: 'senyum', logo, wanita };
}

/** Bentuk tubuh dari komposisi 0..1. Dipanggil tiap bingkai dengan nilai yang sudah dihaluskan. */
export function terapkanTubuh(a: Avatar, lemak: number, otot: number): void {
  for (const m of a.morf) {
    const w = m.morphTargetInfluences;
    if (w) { w[0] = lemak; w[1] = otot; }
  }
  const sx = 0.3 + 0.05 * lemak + 0.05 * otot - (a.wanita ? 0.025 : 0);
  a.lenganK.position.x = -sx; a.lenganR.position.x = sx;
  const kx = 0.12 + 0.04 * lemak + 0.01 * otot;
  a.kakiK.position.x = -kx; a.kakiR.position.x = kx;
  a.mulut.position.z = 0.29 + 0.03 * lemak;
  if (a.logo) a.logo.position.z = 0.165 + 0.1 * lemak + 0.03 * otot;
  for (const p of a.pipi) p.position.z = 0.27 + 0.035 * lemak;
}

export function atur(a: Avatar, e: Ekspresi): void {
  if (a.ekspresi === e) return;
  a.ekspresi = e;
  a.mulut.material = mulutBahan(e);
}
