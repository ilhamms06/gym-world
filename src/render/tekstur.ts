/**
 * Pemetaan tekstur bahan dunia: tiap jenis permukaan punya peta warna, normal, dan kekasaran yang dibangkitkan dari
 * angka (tanpa berkas gambar dan tanpa kanvas) dan bersambung di semua sisi. Peta warnanya mendekati putih, jadi warna
 * tetap datang dari material dan satu set tekstur dipakai semua warna.
 *
 * UV dihitung dalam meter lewat proyeksi kotak (`uvKotak`), bukan dari UV bawaan bentuk: balok 6 m dan balok 6 cm
 * mendapat butiran yang sama besar. Dipasang oleh `gabungStatis` dan `petakanUV`.
 */
import * as THREE from 'three';

export type JenisTekstur = 'plester' | 'kulit' | 'karet' | 'cat' | 'kayu' | 'kain' | 'ulir';

/* ---------- derau bersambung ---------- */
function acakPetak(x: number, y: number, benih: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(benih, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const mod = (a: number, n: number): number => ((a % n) + n) % n;
const halus = (t: number): number => t * t * (3 - 2 * t);
/** Derau nilai 0..1 di u, v = 0..1 dengan `fx` x `fy` petak; berulang tepat di tepinya. */
function derau(u: number, v: number, fx: number, fy: number, benih: number): number {
  const x = u * fx, y = v * fy, x0 = Math.floor(x), y0 = Math.floor(y), a = halus(x - x0), b = halus(y - y0);
  const n = (i: number, j: number) => acakPetak(mod(x0 + i, fx), mod(y0 + j, fy), benih);
  return (n(0, 0) * (1 - a) + n(1, 0) * a) * (1 - b) + (n(0, 1) * (1 - a) + n(1, 1) * a) * b;
}
/** Jarak ke dua titik terdekat dari titik acak per petak (pola sel). */
function sel(u: number, v: number, f: number, benih: number): [number, number] {
  const x = u * f, y = v * f, x0 = Math.floor(x), y0 = Math.floor(y);
  let d1 = 9, d2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = mod(x0 + i, f), cy = mod(y0 + j, f);
    const d = Math.hypot(x0 + i + acakPetak(cx, cy, benih) - x, y0 + j + acakPetak(cx, cy, benih + 1) - y);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return [d1, d2];
}

/* ---------- resep tiap jenis ---------- */
interface Resep {
  /** sisi satu ulangan tekstur, meter */
  ukuran: number; sisi: number;
  /** kuat relief normal map */
  relief: number;
  /** tinggi permukaan 0..1 */
  tinggi(u: number, v: number): number;
  /** pengali warna (0..1 per kanal) dari tinggi */
  warna(h: number, u: number, v: number): [number, number, number];
  /** pengali kekasaran dari tinggi */
  kasar(h: number): number;
}
const abu = (x: number): [number, number, number] => [x, x, x];
const RESEP: Record<JenisTekstur, Resep> = {
  /** Dinding plaster: gelombang sapuan lebar dengan butir halus. */
  plester: {
    ukuran: 2.4, sisi: 512, relief: 1.7,
    tinggi: (u, v) => 0.4 * derau(u, v, 9, 7, 1) + 0.3 * derau(u, v, 28, 22, 2) + 0.2 * derau(u, v, 80, 80, 3) + 0.1 * derau(u, v, 200, 200, 4),
    warna: (h) => abu(0.92 + 0.12 * h), kasar: (h) => 0.88 + 0.12 * h,
  },
  /** Kulit sintetis jok: gelembung kecil dipisah lipatan. */
  kulit: {
    ukuran: 0.32, sisi: 256, relief: 2.2,
    tinggi: (u, v) => { const [a, b] = sel(u, v, 26, 11); return Math.min(1, (b - a) * 2.2) * 0.8 + 0.2 * derau(u, v, 12, 12, 13); },
    warna: (h) => abu(0.74 + 0.26 * h), kasar: (h) => 1 - 0.22 * h,
  },
  /** Karet gym: permukaan berpasir dengan remah lebih terang. */
  karet: {
    ukuran: 0.5, sisi: 256, relief: 0.75,
    tinggi: (u, v) => 0.6 * derau(u, v, 90, 90, 21) + 0.4 * derau(u, v, 40, 40, 22),
    warna: (h, u, v) => { const r = derau(u, v, 64, 64, 23); return abu(r > 0.86 ? 1 : 0.78 + 0.14 * h); }, kasar: (h) => 0.9 + 0.1 * h,
  },
  /** Cat bubuk rangka alat: kulit jeruk sangat halus. */
  cat: {
    ukuran: 0.22, sisi: 256, relief: 0.45,
    tinggi: (u, v) => 0.7 * derau(u, v, 48, 48, 31) + 0.3 * derau(u, v, 110, 110, 32),
    warna: (h) => abu(0.93 + 0.07 * h), kasar: (h) => 0.82 + 0.18 * h,
  },
  /** Kayu ek: serat memanjang di sumbu U, bergelombang pelan, dengan pori gelap. */
  kayu: {
    ukuran: 0.9, sisi: 512, relief: 1.5,
    tinggi: (u, v) => {
      const lekuk = v + 0.035 * (derau(u, v, 3, 5, 41) - 0.5);
      const cincin = 0.5 + 0.5 * Math.sin((lekuk * 14 + 1.6 * derau(u, lekuk, 2, 9, 42)) * Math.PI * 2);
      const pori = derau(u, v, 14, 200, 43);
      return 0.45 * cincin + 0.3 * derau(u, v, 5, 90, 44) + 0.25 * (pori > 0.78 ? 0 : 1);
    },
    warna: (h) => [0.8 + 0.2 * h, 0.7 + 0.3 * h, 0.6 + 0.4 * h], kasar: (h) => 1 - 0.18 * h,
  },
  /** Kain bouclé: simpul benang bulat berdesakan. */
  kain: {
    ukuran: 0.3, sisi: 256, relief: 2.2,
    tinggi: (u, v) => { const [a] = sel(u, v, 30, 51); return Math.max(0, 1 - a * a * 1.5) * 0.8 + 0.2 * derau(u, v, 120, 120, 53); },
    warna: (h) => abu(0.7 + 0.3 * h), kasar: () => 1,
  },
  /** Ulir genggaman palang: belah ketupat kecil di permukaan krom. */
  ulir: {
    ukuran: 0.05, sisi: 128, relief: 1.6,
    tinggi: (u, v) => Math.min(1, 1.6 * Math.abs(Math.sin((u + v) * 8 * Math.PI)) * Math.abs(Math.sin((u - v) * 8 * Math.PI))),
    warna: (h) => abu(0.7 + 0.3 * h), kasar: (h) => 1 - 0.3 * h,
  },
};

interface Peta { map: THREE.DataTexture; normalMap: THREE.DataTexture; roughnessMap: THREE.DataTexture }
const bait = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
/**
 * Normal map ruang singgung dari peta tinggi yang bersambung di tepinya: +X searah U, +Y searah V, (128, 128, 255) = rata.
 * `kuat` = kemiringan untuk beda tinggi 1 antara dua texel yang mengapit.
 */
export function normalDariTinggi(h: Float32Array, W: number, H: number, kuat: number): Uint8Array {
  const o = new Uint8Array(W * H * 4), di = (x: number, y: number): number => h[mod(y, H) * W + mod(x, W)] as number;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const nx = (di(x - 1, y) - di(x + 1, y)) * kuat, ny = (di(x, y - 1) - di(x, y + 1)) * kuat, l = Math.hypot(nx, ny, 1);
    o.set([bait(nx / l / 2 + 0.5), bait(ny / l / 2 + 0.5), bait(1 / l / 2 + 0.5), 255], (y * W + x) * 4);
  }
  return o;
}
function teksturData(data: Uint8Array, lebar: number, tinggi = lebar, warna = false): THREE.DataTexture {
  const t = new THREE.DataTexture(data, lebar, tinggi);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8;
  if (warna) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
const peta = new Map<JenisTekstur, Peta>();
function ambilPeta(jenis: JenisTekstur): Peta {
  const ada = peta.get(jenis);
  if (ada) return ada;
  const { sisi: S, relief, tinggi, warna, kasar } = RESEP[jenis];
  const h = new Float32Array(S * S), m = new Uint8Array(S * S * 4), r = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = tinggi(x / S, y / S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, t = h[y * S + x] as number;
    m.set([...warna(t, x / S, y / S).map(bait), 255], i);
    const k = bait(kasar(t)); r.set([k, k, k, 255], i);
  }
  const p = { map: teksturData(m, S, S, true), normalMap: teksturData(normalDariTinggi(h, S, S, relief), S), roughnessMap: teksturData(r, S) };
  peta.set(jenis, p);
  return p;
}

/** HP melewatkan peta kekasaran: satu sampel tekstur per piksel lebih sedikit, bedanya tidak terlihat di layar kecil. */
const HP = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches;

/** Pasang tekstur `jenis` ke material polos. Mesh yang memakainya butuh UV meter (`gabungStatis` atau `petakanUV`). */
export function pasangTekstur<T extends THREE.MeshStandardMaterial>(m: T, jenis: JenisTekstur): T {
  const p = ambilPeta(jenis);
  m.map = p.map; m.normalMap = p.normalMap; if (!HP) m.roughnessMap = p.roughnessMap;
  m.userData.tekstur = jenis;
  return m;
}
/* ---------- relief untuk material yang punya gambar sendiri ---------- */
const dariGambar = new WeakMap<object, THREE.DataTexture>();
/**
 * Normal map yang dibaca dari terang-gelap gambar kanvas `map` (gelap = cekung), sejajar tepat dengan gambarnya:
 * sambungan papan dan ubin yang tergambar ikut menjadi alur. Dihitung sekali per kanvas.
 */
export function reliefGambar(map: THREE.CanvasTexture | THREE.Texture, kuat: number): { normalMap: THREE.Texture } {
  const cv = map.image as HTMLCanvasElement;
  let t = dariGambar.get(cv);
  if (!t) {
    const W = cv.width, H = cv.height, d = (cv.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, W, H).data, h = new Float32Array(W * H);
    // Kanvas dibaca dari atas; tekstur data dari bawah. Dibalik sendiri supaya arah V sama dengan gambarnya.
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = ((map.flipY ? H - 1 - y : y) * W + x) * 4; h[y * W + x] = (0.3 * (d[k] as number) + 0.59 * (d[k + 1] as number) + 0.11 * (d[k + 2] as number)) / 255; }
    t = teksturData(normalDariTinggi(h, W, H, kuat), W, H); dariGambar.set(cv, t);
  }
  return { normalMap: samakan(t, map) };
}
function samakan(t: THREE.DataTexture, map: THREE.Texture): THREE.Texture { const c = t.clone(); c.repeat.copy(map.repeat); c.needsUpdate = true; return c; }
let ubin: THREE.DataTexture | null = null;
/** Ubin 2 x 2 per ulangan: tepi tiap keping melandai ke nat, permukaannya sedikit bergelombang seperti keramik sungguhan. */
export function reliefUbin(map: THREE.Texture): { normalMap: THREE.Texture } {
  if (!ubin) {
    const S = 512, h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S, tepi = (k: number) => Math.min(mod(k * 2, 1), 1 - mod(k * 2, 1));
      h[y * S + x] = halus(Math.min(1, Math.min(tepi(u), tepi(v)) / 0.022)) + 0.12 * derau(u, v, 7, 7, 71) + 0.02 * derau(u, v, 90, 90, 72);
    }
    ubin = teksturData(normalDariTinggi(h, S, S, 1.6), S);
  }
  return { normalMap: samakan(ubin, map) };
}

/* ---------- UV ---------- */
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
/**
 * Tulis UV proyeksi kotak ke geometri tak berindeks: tiap segitiga diproyeksikan ke sumbu yang paling dihadapinya,
 * dalam meter (`skala` = skala benda). U mengikuti sisi terpanjang benda, jadi serat kayu selalu memanjang.
 */
export function uvKotak(g: THREE.BufferGeometry, jenis: JenisTekstur, skala: THREE.Vector3, geser = 0): void {
  const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2), u1 = 1 / RESEP[jenis].ukuran;
  g.computeBoundingBox();
  const ukuran = (g.boundingBox as THREE.Box3).getSize(new THREE.Vector3()).multiply(skala).toArray();
  const panjang = ukuran.indexOf(Math.max(...ukuran));
  for (let i = 0; i + 2 < p.count; i += 3) {
    a.fromBufferAttribute(p, i).multiply(skala); b.fromBufferAttribute(p, i + 1).multiply(skala); c.fromBufferAttribute(p, i + 2).multiply(skala);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), hadap = ax > ay && ax > az ? 0 : ay > az ? 1 : 2;
    let su = hadap === 0 ? 2 : 0, sv = hadap === 1 ? 2 : 1;
    if (sv === panjang) [su, sv] = [sv, su];
    [a, b, c].forEach((t, k) => { uv[(i + k) * 2] = t.getComponent(su) * u1 + geser; uv[(i + k) * 2 + 1] = t.getComponent(sv) * u1 + geser * 0.37; });
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}
/** Jenis tekstur material mesh ini, kalau UV-nya perlu dihitung. */
export const teksturMesh = (m: THREE.Mesh): JenisTekstur | undefined => (Array.isArray(m.material) ? undefined : (m.material.userData.tekstur as JenisTekstur | undefined));

const berUv = new Map<string, THREE.BufferGeometry>();
/** Beri UV meter ke semua mesh bertekstur di bawah `akar` yang tidak ikut digabung. Geometri bersama tetap dibagi. */
export function petakanUV(akar: THREE.Object3D): void {
  akar.updateMatrixWorld(true);
  const s = new THREE.Vector3();
  akar.traverse((o) => {
    const m = o as THREE.Mesh, jenis = m.isMesh ? teksturMesh(m) : undefined;
    if (!jenis || m.geometry.userData.uvMeter) return;
    m.getWorldScale(s);
    const k = `${m.geometry.uuid}|${jenis}|${s.toArray().map((v) => v.toFixed(3)).join()}`;
    let g = berUv.get(k);
    if (!g) {
      g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      uvKotak(g, jenis, s); g.userData.uvMeter = true; berUv.set(k, g);
    }
    m.geometry = g;
  });
}

/* ---------- kain pakaian avatar ---------- */
/** Sisi satu ulangan anyaman dan lipatan kain, satuan model avatar. */
export const UKURAN_KAIN = 0.2, UKURAN_LIPATAN = 0.55;
/** Lapis tekstur pakaian; tiga yang pertama berurutan seperti slot baju, celana, sepatu di `avatar.ts`. */
export const LAPIS_LIPATAN = 3;
let kain: THREE.DataArrayTexture | null = null;
/**
 * Empat lapis dalam satu tekstur: rajut jersey (baju), kepar (celana), jala (sepatu), dan lipatan kain besar.
 * RG = normal (nx, ny), B = tinggi. Satu sampel memberi relief dan warna sekaligus.
 */
export function teksturPakaian(): THREE.DataArrayTexture {
  if (kain) return kain;
  const S = 256, PI2 = Math.PI * 2;
  const lapis: { relief: number; tinggi(u: number, v: number): number }[] = [
    { relief: 1.6, tinggi: (u, v) => {
      // Kolom huruf V, tiap kolom dua lengan benang yang miring berlawanan.
      const kolom = u * 14, miring = Math.abs(kolom - Math.floor(kolom) - 0.5);
      return (0.5 + 0.5 * Math.sin((v * 18 + miring * 1.1) * PI2)) * Math.sin(Math.min(1, miring * 4) * Math.PI * 0.5) * Math.min(1, (0.5 - miring) * 8 + 0.35);
    } },
    { relief: 1.3, tinggi: (u, v) => 0.75 * (0.5 + 0.5 * Math.sin((u * 20 + v * 20) * PI2)) + 0.25 * derau(u, v, 64, 64, 61) },
    { relief: 1.8, tinggi: (u, v) => Math.max(Math.abs(Math.sin((u * 8 + v * 8) * Math.PI)), Math.abs(Math.sin((u * 8 - v * 8) * Math.PI))) },
    // Lipatan: punggung lembut yang kebanyakan melintang, dibelokkan derau supaya tidak berjajar rapi.
    { relief: 9, tinggi: (u, v) => {
      const w = v + 0.16 * (derau(u, v, 3, 2, 81) - 0.5), a = 1 - Math.abs(2 * derau(u, w, 2, 6, 82) - 1), b = 1 - Math.abs(2 * derau(u, w, 4, 9, 83) - 1);
      return 0.7 * halus(a) + 0.3 * halus(b);
    } },
  ];
  const d = new Uint8Array(S * S * 4 * lapis.length), h = new Float32Array(S * S);
  lapis.forEach((l, k) => {
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) h[y * S + x] = l.tinggi(x / S, y / S);
    const n = normalDariTinggi(h, S, S, l.relief);
    for (let i = 0; i < S * S; i++) n[i * 4 + 2] = Math.max(0, Math.min(255, (h[i] as number) * 255));
    d.set(n, k * S * S * 4);
  });
  kain = new THREE.DataArrayTexture(d, S, S, lapis.length);
  kain.wrapS = kain.wrapT = THREE.RepeatWrapping; kain.magFilter = THREE.LinearFilter; kain.minFilter = THREE.LinearMipmapLinearFilter; kain.generateMipmaps = true; kain.anisotropy = 4;
  kain.needsUpdate = true;
  return kain;
}
