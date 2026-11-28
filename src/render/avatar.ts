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
import type { GayaRambut, Profil } from '../sim/profil';
import { bahan, tekstur } from './bahan';

export type Pose = 'diam' | 'jalan' | 'lari' | 'angkat' | 'tarik' | 'kayuh';
export type Ekspresi = 'senyum' | 'usaha' | 'kaget' | 'netral';

export interface Avatar {
  grup: THREE.Group; badan: THREE.Group; kepala: THREE.Group;
  kakiK: THREE.Group; kakiR: THREE.Group; lenganK: THREE.Group; lenganR: THREE.Group;
  fase: number; mata: THREE.Mesh[]; kedipT: number;
  /** mesh yang punya morph [lemak, otot] */
  morf: THREE.Mesh[];
  mulut: THREE.Mesh; pipi: THREE.Mesh[]; ekspresi: Ekspresi;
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
const TOPI = (turun: number) => jala(28, 12, (u, v) => {
  const ph = u * Math.PI * 2, belakang = (1 - Math.cos(ph)) / 2;
  const th = v * Math.PI * (0.36 + Math.pow(belakang, 0.8) * (0.5 + turun));
  const p = titikKepala(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph), 0, 0, 1.075);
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
};

/* ---------- geometri bersama (dibuat sekali, dipakai semua avatar) ---------- */
let G: {
  torso: THREE.BufferGeometry; kaos: THREE.BufferGeometry; celanaPinggul: THREE.BufferGeometry; leher: THREE.BufferGeometry;
  lengan: THREE.BufferGeometry; lenganPendek: THREE.BufferGeometry; tangan: THREE.BufferGeometry;
  kaki: THREE.BufferGeometry; celanaPendek: THREE.BufferGeometry; sepatu: THREE.BufferGeometry; kepala: THREE.BufferGeometry;
  jempol: THREE.BufferGeometry; telinga: THREE.BufferGeometry; mata: THREE.BufferGeometry; kilau: THREE.BufferGeometry;
  alis: THREE.BufferGeometry; pipi: THREE.BufferGeometry; mulut: THREE.BufferGeometry;
} | null = null;
const rambut = new Map<string, THREE.BufferGeometry>();
function geo() {
  if (!G) G = {
    torso: tabung(TORSO), kaos: tabung(KAOS), celanaPinggul: tabung(CELANA_PINGGUL), leher: tabung(LEHER),
    lengan: tabung(LENGAN), lenganPendek: tabung(LENGAN_PENDEK, false), tangan: tabung(TANGAN),
    kaki: tabung(KAKI), celanaPendek: tabung(CELANA_PENDEK, false), sepatu: tabung(SEPATU), kepala: KEPALA(),
    jempol: new THREE.SphereGeometry(0.03, 8, 6), telinga: new THREE.SphereGeometry(0.055, 10, 8),
    mata: new THREE.SphereGeometry(0.072, 14, 10), kilau: new THREE.SphereGeometry(0.024, 8, 6),
    alis: new THREE.CapsuleGeometry(0.012, 0.07, 3, 6), pipi: new THREE.CircleGeometry(0.055, 14), mulut: new THREE.PlaneGeometry(0.13, 0.065),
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
    c.strokeStyle = '#2b1a2a'; c.fillStyle = '#4a1d2a'; c.lineWidth = 7;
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
const matPipi = new THREE.MeshBasicMaterial({ color: 0xff7f8a, transparent: true, opacity: 0.38, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
const matMata = new THREE.MeshBasicMaterial({ color: 0x20172a });
const matKilau = new THREE.MeshBasicMaterial({ color: 0xffffff });

/* ---------- perakitan ---------- */
function sendi(induk: THREE.Object3D, x: number, y: number): THREE.Group {
  const j = new THREE.Group();
  j.position.set(x, y, 0);
  induk.add(j);
  return j;
}

export function buatAvatar(pr: Profil): Avatar {
  const g = geo();
  const mKulit = bahan(pr.kulit), mBaju = bahan(pr.baju), mCelana = bahan(pr.celana), mSepatu = bahan(0xf5f1e8), mRambut = bahan(pr.rambut);
  const grup = new THREE.Group(), badan = new THREE.Group();
  grup.add(badan);
  const morf: THREE.Mesh[] = [];
  const tambah = (induk: THREE.Object3D, geometri: THREE.BufferGeometry, m: THREE.Material, bergerak = false): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometri, m);
    mesh.castShadow = true;
    induk.add(mesh);
    if (bergerak) morf.push(mesh);
    return mesh;
  };

  tambah(badan, g.kaos, mBaju, true);
  tambah(badan, g.celanaPinggul, mCelana, true);
  tambah(badan, g.leher, mKulit, true);

  const kakiK = sendi(badan, -0.12, 0.78), kakiR = sendi(badan, 0.12, 0.78);
  for (const k of [kakiK, kakiR]) {
    tambah(k, g.kaki, mKulit, true);
    tambah(k, g.celanaPendek, mCelana, true);
    tambah(k, g.sepatu, mSepatu, true);
  }
  const lenganK = sendi(badan, -0.3, 1.34), lenganR = sendi(badan, 0.3, 1.34);
  for (const [l, sisi] of [[lenganK, -1], [lenganR, 1]] as [THREE.Group, number][]) {
    tambah(l, g.lengan, mKulit, true);
    tambah(l, g.lenganPendek, mBaju, true);
    tambah(l, g.tangan, mKulit, true);
    const j = tambah(l, g.jempol, mKulit);
    j.position.set(-sisi * 0.058, -0.585, 0.035); j.userData.tanpaGaris = true;
  }

  const kepala = new THREE.Group();
  kepala.position.set(0, 1.86, 0);
  badan.add(kepala);
  tambah(kepala, g.kepala, mKulit, true);
  for (const sx of [-1, 1]) {
    const t = tambah(kepala, g.telinga, mKulit);
    t.position.set(sx * 0.352, -0.02, -0.005); t.scale.set(0.5, 1, 0.8);
  }
  if (pr.gayaRambut !== 'botak') {
    tambah(kepala, geoRambut(`topi${pr.gayaRambut}`, () => TOPI(pr.gayaRambut === 'pendek' ? -0.05 : 0)), mRambut);
    const up = new THREE.Vector3(0, 1, 0);
    for (const [i, r] of GAYA_RUMBAI[pr.gayaRambut].entries()) {
      const h = tambah(kepala, geoRambut(`rumbai${pr.gayaRambut}${i}`, () => RUMBAI(r.panjang, r.jari, r.lengkung)), mRambut);
      const p = titikKepala(Math.sin(r.th) * Math.sin(r.ph), Math.cos(r.th), Math.sin(r.th) * Math.cos(r.ph), 0, 0, 1.0);
      h.position.set(p[0], p[1] + 0.01, p[2] - 0.015);
      h.quaternion.setFromUnitVectors(up, new THREE.Vector3(...r.arah).normalize());
    }
  }

  const mata: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const m = tambah(kepala, g.mata, matMata);
    m.position.set(sx * 0.135, -0.035, 0.3); m.scale.set(1, 1.4, 0.55); m.castShadow = false; m.userData.sy = 1.4;
    const kilau = tambah(kepala, g.kilau, matKilau);
    kilau.position.set(sx * 0.135 + 0.025, 0.02, 0.335); kilau.castShadow = false; kilau.userData.tanpaGaris = true;
    const alis = tambah(kepala, g.alis, mRambut);
    alis.position.set(sx * 0.14, 0.115, 0.31); alis.rotation.set(0, 0, PI / 2 + sx * 0.12); alis.castShadow = false; alis.userData.tanpaGaris = true;
    mata.push(m);
  }
  const pipi: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(g.pipi, matPipi);
    p.position.set(sx * 0.2, -0.085, 0.27); p.rotation.y = sx * 0.55; p.userData.tanpaGaris = true;
    kepala.add(p); pipi.push(p);
  }
  const mulut = new THREE.Mesh(g.mulut, mulutBahan('senyum'));
  mulut.position.set(0, -0.155, 0.29); mulut.userData.tanpaGaris = true;
  kepala.add(mulut);

  grup.traverse((o) => { o.castShadow = o.castShadow && !(o as THREE.Mesh).userData.tanpaGaris; });
  return { grup, badan, kepala, kakiK, kakiR, lenganK, lenganR, fase: 0, mata, kedipT: 2, morf, mulut, pipi, ekspresi: 'senyum' };
}

/** Bentuk tubuh dari komposisi 0..1. Dipanggil tiap bingkai dengan nilai yang sudah dihaluskan. */
export function terapkanTubuh(a: Avatar, lemak: number, otot: number): void {
  for (const m of a.morf) {
    const w = m.morphTargetInfluences;
    if (w) { w[0] = lemak; w[1] = otot; }
  }
  const sx = 0.3 + 0.05 * lemak + 0.05 * otot;
  a.lenganK.position.x = -sx; a.lenganR.position.x = sx;
  const kx = 0.12 + 0.04 * lemak + 0.01 * otot;
  a.kakiK.position.x = -kx; a.kakiR.position.x = kx;
  a.mulut.position.z = 0.29 + 0.03 * lemak;
  for (const p of a.pipi) p.position.z = 0.27 + 0.035 * lemak;
}

export function atur(a: Avatar, e: Ekspresi): void {
  if (a.ekspresi === e) return;
  a.ekspresi = e;
  a.mulut.material = mulutBahan(e);
}

/** kec 0..1 = seberapa cepat ayunan. Dipanggil tiap bingkai. */
export function animasiAvatar(a: Avatar, dt: number, kec: number, pose: Pose, waktu: number): void {
  const laju = pose === 'lari' ? 11 : pose === 'jalan' ? 8 : pose === 'kayuh' ? 7 : pose === 'angkat' ? 4.5 : pose === 'tarik' ? 4 : 2;
  a.fase += dt * laju * Math.max(kec, pose === 'diam' ? 0.2 : 0.6);
  const s = Math.sin(a.fase), c = Math.cos(a.fase);
  let kk = 0, kr = 0, lk = 0, lr = 0, naik = 0, miring = 0;

  if (pose === 'jalan' || pose === 'lari') {
    const amp = pose === 'lari' ? 1.0 : 0.7;
    kk = s * amp; kr = -s * amp; lk = -s * amp * 0.9; lr = s * amp * 0.9;
    naik = Math.abs(c) * (pose === 'lari' ? 0.08 : 0.04);
    miring = pose === 'lari' ? 0.12 : 0.04;
  } else if (pose === 'kayuh') {
    kk = s * 0.9; kr = -s * 0.9; lk = -1.0; lr = -1.0; miring = 0.18;
  } else if (pose === 'angkat') {
    lk = -1.3 + s * 0.9; lr = -1.3 + s * 0.9; naik = Math.max(0, s) * 0.03;
  } else if (pose === 'tarik') {
    lk = -3.0; lr = -3.0; naik = 1.2 + s * 0.3; kk = 0.3; kr = 0.3;
  } else {
    // napas pelan saat diam
    naik = Math.sin(waktu * 2.2) * 0.012;
    lk = Math.sin(waktu * 2.2) * 0.05; lr = -lk;
  }
  const lerp = (x: number, y: number) => x + (y - x) * Math.min(1, dt * 14);
  a.kakiK.rotation.x = lerp(a.kakiK.rotation.x, kk);
  a.kakiR.rotation.x = lerp(a.kakiR.rotation.x, kr);
  a.lenganK.rotation.x = lerp(a.lenganK.rotation.x, lk);
  a.lenganR.rotation.x = lerp(a.lenganR.rotation.x, lr);
  a.badan.position.y = lerp(a.badan.position.y, naik);
  a.badan.rotation.x = lerp(a.badan.rotation.x, miring);

  atur(a, pose === 'angkat' || pose === 'tarik' ? 'usaha' : pose === 'lari' || pose === 'kayuh' ? 'netral' : 'senyum');
  a.kedipT -= dt;
  const tutup = a.kedipT < 0.12 && a.kedipT > 0;
  if (a.kedipT <= 0) a.kedipT = 2.2 + ((waktu * 7) % 2.5);
  for (const m of a.mata) m.scale.y = tutup ? 0.2 : (m.userData.sy as number);
}
