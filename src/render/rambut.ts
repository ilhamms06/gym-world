/**
 * Rambut dari helai (2026-11-30, permintaan pemilik: rambut lebih realistis). Tiap gaya disusun dari puluhan helai pipih
 * yang berakar di kulit kepala, menyapu mengikuti lengkung kepala (slerp di permukaan bola), lalu boleh menjuntai.
 * Penampang helai elips pipih yang meruncing ke ujung, dengan UV sepanjang helai, sehingga tekstur serat dan kilau
 * anisotropik mengikuti arah rambut. Di bawahnya ada tudung tipis supaya kulit kepala tidak terlihat di sela helai.
 *
 * Koordinat: ruang kepala avatar (pusat kepala di 0, sebelum diskalakan MATRIKS_KEPALA). Depan = +Z.
 */
import * as THREE from 'three';
import { reliefGambar } from './tekstur';
import type { GayaRambut } from '../sim/profil';

const PI = Math.PI;
type V = THREE.Vector3;

/** Bentuk kepala yang sama dengan `titikKepala` di avatar.ts (tanpa pengaruh lemak/otot): titik permukaan untuk arah satuan `d`, diskalakan `k`. */
function kepala(d: V, k: number): V {
  const t = d.y < 0 ? Math.pow(-d.y, 1.4) : 0;
  const lebar = 1 - 0.34 * t, depan = 1 - 0.3 * t;
  return new THREE.Vector3(d.x * 0.36 * lebar * k, d.y * 0.335 * k + 0.01, d.z * 0.35 * depan * k + (d.z > 0 ? 0.02 * t * k : 0) - 0.015);
}
/** Arah dari sudut bola: θ dari ubun-ubun (0) ke bawah (π), φ dari depan (0) ke kanan (+π/2). */
const arah = (th: number, ph: number): V => new THREE.Vector3(Math.sin(th) * Math.sin(ph), Math.cos(th), Math.sin(th) * Math.cos(ph));
function slerp(a: V, b: V, t: number): V {
  const dot = Math.max(-1, Math.min(1, a.dot(b))), om = Math.acos(dot);
  if (om < 1e-4) return a.clone();
  const s = Math.sin(om);
  return a.clone().multiplyScalar(Math.sin((1 - t) * om) / s).add(b.clone().multiplyScalar(Math.sin(t * om) / s)).normalize();
}

interface Helai {
  akar: V; ujung: V;
  /** seberapa jauh helai terangkat dari kulit kepala; `profil` menentukan di mana puncaknya */
  angkat?: number; profil?: 'tengah' | 'depan' | 'keluar';
  lebar: number; tebal?: number;
  /** panjang bagian yang menjuntai setelah lepas dari kulit kepala, dan arah ayunnya (x, z) */
  gantung?: number; ayun?: [number, number];
  /** amplitudo ombak pada bagian menjuntai (rambut bergelombang) */
  ombak?: number;
}

const PUSAT = new THREE.Vector3(0, -0.04, -0.02);
const NU = 7;

/** Sapu satu helai menjadi tabung pipih meruncing, ditambahkan ke larik geometri. */
function sapu(h: Helai, pos: number[], uv: number[], idx: number[]): void {
  const n = 14, titik: V[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const f = h.profil === 'depan' ? Math.sin(PI * Math.min(1, Math.pow(t, 0.55))) : h.profil === 'keluar' ? Math.pow(t, 1.15) : Math.sin(PI * t);
    titik.push(kepala(slerp(h.akar, h.ujung, t), 1.07 + (h.angkat ?? 0) * f));
  }
  if (h.gantung) {
    const akhir = titik[titik.length - 1] as V, [ax, az] = h.ayun ?? [0, 0];
    const keluar = akhir.clone().sub(PUSAT).setY(0).normalize();
    const sisi = new THREE.Vector3(-keluar.z, 0, keluar.x), ombak = h.ombak ?? 0;
    for (let i = 1; i <= 10; i++) {
      const s = i / 10, w = Math.sin(s * PI * 3) * ombak * s;
      titik.push(akhir.clone().add(new THREE.Vector3(keluar.x * 0.025 * s + ax * s + sisi.x * w, -h.gantung * s, keluar.z * 0.025 * s + az * s + sisi.z * w)));
    }
  }
  const kurva = new THREE.CatmullRomCurve3(titik, false, 'centripetal');
  const m = h.gantung ? 26 : 18, dasar = pos.length / 3;
  const tebal0 = h.tebal ?? h.lebar * 0.32;
  for (let i = 0; i <= m; i++) {
    const s = i / m, p = kurva.getPoint(s), T = kurva.getTangent(s);
    const N = p.clone().sub(PUSAT).normalize(); N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    // Ujung tidak sampai nol: penampang terlalu kecil membuat normal rusak dan memunculkan titik silau.
    const runcing = h.profil === 'keluar' ? 1 - Math.pow(s, 1.1) * 0.88 : 1 - Math.pow(s, 1.8) * 0.82;
    const w = h.lebar * runcing, th = tebal0 * (1 - s * 0.55);
    // Pusat penampang sedikit keluar dari kulit kepala supaya helai menumpang di atas tudung, bukan tenggelam.
    const c = p.clone().add(N.clone().multiplyScalar(th * 0.6));
    for (let j = 0; j < NU; j++) {
      const a = (j / NU) * PI * 2;
      const q = c.clone().add(B.clone().multiplyScalar(Math.cos(a) * w)).add(N.clone().multiplyScalar(Math.sin(a) * th));
      pos.push(q.x, q.y, q.z);
      uv.push((j / NU) * h.lebar * 6, s);
    }
  }
  for (let i = 0; i < m; i++) for (let j = 0; j < NU; j++) {
    const a = dasar + i * NU + j, b = dasar + i * NU + ((j + 1) % NU), c = a + NU, d = b + NU;
    idx.push(a, b, c, b, d, c);
  }
}

/** Tudung tipis di bawah helai: tepi belakangnya turun sesuai `turun`. */
function tudung(turun: number, depan: number, pos: number[], uv: number[], idx: number[]): void {
  const nu = 28, nv = 12, dasar = pos.length / 3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i < nu; i++) {
    const u = i / nu, v = j / nv, ph = u * PI * 2, belakang = (1 - Math.cos(ph)) / 2;
    const th = v * PI * (depan + Math.pow(belakang, 0.8) * (0.5 + turun));
    const p = kepala(arah(th, ph), 1.055);
    pos.push(p.x, p.y, p.z); uv.push(u * 6, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = dasar + j * nu + i, b = dasar + j * nu + ((i + 1) % nu), c = a + nu, d = b + nu;
    idx.push(a, c, b, b, c, d);
  }
}

/* ---------- susunan helai per gaya ---------- */
const deret = (n: number, f: (u: number, i: number) => Helai): Helai[] => Array.from({ length: n }, (_, i) => f(n === 1 ? 0.5 : i / (n - 1), i));
const antara = (a: number, b: number, u: number): number => a + (b - a) * u;
/** Garis rambut (θ ujung) menurut φ: lebih tinggi di dahi, turun di pelipis dan tengkuk. */
const garisRambut = (ph: number, dahi = 0.3, tengkuk = 0.64): number => antara(dahi, tengkuk, Math.pow((1 - Math.cos(ph)) / 2, 0.7)) * PI;
/** Lapisan dasar samping dan belakang: helai dari mahkota turun ke garis rambut untuk φ di antara `dari` dan `ke`. */
const lapisSisi = (dari: number, ke: number, n: number, lebar = 0.12, tengkuk = 0.66): Helai[] =>
  deret(n, (u) => { const ph = antara(dari, ke, u); return { akar: arah(0.16 * PI, ph * 0.85), ujung: arah(garisRambut(ph, 0.42, tengkuk), ph), angkat: 0.03, lebar }; });

const GAYA: Record<GayaRambut, { turun: number; depan: number; helai: () => Helai[] }> = {
  // Textured Quiff: jambul depan terangkat dan tersisir ke belakang, sisi rapi.
  jambul: { turun: -0.02, depan: 0.28, helai: () => [
    ...lapisSisi(0.95, 2 * PI - 0.95, 16),
    ...deret(7, (u) => { const ph = antara(-0.7, 0.7, u); return { akar: arah(0.31 * PI, ph), ujung: arah(0.16 * PI, PI - ph * 0.5), angkat: 0.34 + 0.08 * (1 - Math.abs(ph)), profil: 'depan', lebar: 0.14, tebal: 0.05 }; }),
    ...deret(5, (u) => { const ph = antara(-0.5, 0.5, u); return { akar: arah(0.22 * PI, ph), ujung: arah(0.3 * PI, PI - ph), angkat: 0.18, profil: 'depan', lebar: 0.13 }; }),
  ] },
  // Mangkuk: helai rata dari mahkota ke garis rambut di semua sisi, poni lurus.
  pendek: { turun: -0.05, depan: 0.28, helai: () => deret(22, (u) => { const ph = antara(-PI, PI, u); return { akar: arah(0.08 * PI, ph), ujung: arah(garisRambut(ph, 0.36, 0.6), ph), angkat: 0.04, lebar: 0.12 }; }) },
  botak: { turun: 0, depan: 0, helai: () => [] },
  // Classic Crop: helai pendek rapat, ujung sedikit ke depan, tekstur di atas.
  cepak: { turun: -0.08, depan: 0.28, helai: () => [
    ...lapisSisi(0.8, 2 * PI - 0.8, 16, 0.1, 0.62),
    ...[0.1, 0.2, 0.3].flatMap((th, r) => deret(6 + r * 2, (u) => { const ph = antara(-1.1, 1.1, u) + r * 0.12; return { akar: arah(th * PI, ph), ujung: arah((th + 0.12) * PI, ph * 0.9), angkat: 0.03, lebar: 0.085 }; })),
  ] },
  // Swept Fringe: poni panjang tersapu miring ke satu sisi.
  poni: { turun: 0, depan: 0.28, helai: () => [
    ...lapisSisi(1.0, 2 * PI - 1.0, 15),
    ...deret(9, (u) => { const ph = antara(-1.1, 0.9, u); return { akar: arah(0.06 * PI, ph - 0.6), ujung: arah(0.38 * PI, ph + 0.45), angkat: 0.05, lebar: 0.14 }; }),
  ] },
  // Side Part: belahan di kanan, rambut tersisir ke kiri dan ke kanan dari garis belahan.
  belah: { turun: -0.03, depan: 0.28, helai: () => {
    const belahan = 0.45;
    return [
      ...lapisSisi(2.2, 2 * PI - 2.4, 9),
      ...deret(10, (u) => ({ akar: arah(antara(0.08, 0.36, u) * PI, belahan), ujung: arah(antara(0.32, 0.5, u) * PI, antara(-0.2, -2.3, u)), angkat: 0.06, lebar: 0.14 })),
      ...deret(5, (u) => ({ akar: arah(antara(0.1, 0.34, u) * PI, belahan + 0.05), ujung: arah(antara(0.42, 0.5, u) * PI, antara(1.0, 2.2, u)), angkat: 0.04, lebar: 0.13 })),
    ];
  } },
  // Spiky Crop: jumputan runcing yang mencuat keluar dari kepala.
  jabrik: { turun: 0, depan: 0.28, helai: () => [
    ...lapisSisi(0.9, 2 * PI - 0.9, 14, 0.1),
    ...[0.04, 0.17, 0.3].flatMap((th, r) => deret(r === 0 ? 2 : 6 + r, (u) => {
      const ph = antara(-PI * 0.9, PI * 0.9, u) + r * 0.3, akar = arah(th * PI, ph);
      return { akar, ujung: slerp(akar, arah(0.2 * PI, 0), 0.25), angkat: 0.32 - r * 0.05, profil: 'keluar', lebar: 0.11 };
    })),
  ] },
  // High Ponytail: semua helai tersisir ke ikatan di belakang atas, lalu ekor menjuntai.
  kuncir: { turun: -0.03, depan: 0.28, helai: () => {
    const ikat = arah(0.5 * PI, PI);
    return [
      ...deret(18, (u) => { const ph = antara(-PI * 0.92, PI * 0.92, u); return { akar: arah(garisRambut(ph, 0.31, 0.6), ph), ujung: ikat, angkat: 0.03, lebar: 0.13 }; }),
      ...deret(5, (u) => ({ akar: ikat, ujung: arah(0.52 * PI, PI + antara(-0.15, 0.15, u)), lebar: 0.11, tebal: 0.04, gantung: 0.42, ayun: [antara(-0.04, 0.04, u), -0.14] })),
    ];
  } },
  // Twin Buns: rambut tersisir ke dua cepol di kiri dan kanan atas.
  cepol: { turun: -0.03, depan: 0.28, helai: () => [-1, 1].flatMap((sisi) => {
    const cepol = arah(0.26 * PI, sisi * 0.95);
    return deret(9, (u) => { const ph = sisi * antara(0.05, PI * 0.95, u); return { akar: arah(garisRambut(ph, 0.31, 0.62), ph), ujung: cepol, angkat: 0.03, lebar: 0.13 }; });
  }) },
  // Slicked Back: semua helai tersisir lurus ke belakang dari dahi, rapat dan rapi.
  slick: { turun: -0.02, depan: 0.28, helai: () => [
    ...lapisSisi(1.2, 2 * PI - 1.2, 12, 0.11, 0.6),
    ...deret(11, (u) => { const ph = antara(-1.15, 1.15, u); return { akar: arah(antara(0.3, 0.34, Math.abs(ph) / 1.15) * PI, ph), ujung: arah(0.58 * PI, PI - ph * 0.55), angkat: 0.06, lebar: 0.13 }; }),
  ] },
  // Long Straight: belah tengah, rambut lurus menjuntai melewati bahu, membingkai wajah.
  panjang: { turun: 0.35, depan: 0.28, helai: () => [
    ...deret(16, (u) => { const ph = antara(0.7, 2 * PI - 0.7, u); return { akar: arah(0.07 * PI, ph), ujung: arah(0.56 * PI, ph), angkat: 0.04, lebar: 0.15, gantung: 0.42 }; }),
    ...[-1, 1].flatMap((sisi) => deret(3, (u) => ({ akar: arah(0.06 * PI, sisi * 0.15), ujung: arah(antara(0.36, 0.48, u) * PI, sisi * antara(0.55, 0.9, u)), angkat: 0.04, lebar: 0.14, gantung: 0.34, ayun: [sisi * 0.02, 0.02] }))),
  ] },
  // Long Waves: seperti rambut panjang, tetapi bagian bawahnya bergelombang.
  gelombang: { turun: 0.35, depan: 0.28, helai: () => [
    ...deret(16, (u) => { const ph = antara(0.7, 2 * PI - 0.7, u); return { akar: arah(0.07 * PI, ph), ujung: arah(0.56 * PI, ph), angkat: 0.05, lebar: 0.16, gantung: 0.4, ombak: 0.035 }; }),
    ...[-1, 1].flatMap((sisi) => deret(3, (u) => ({ akar: arah(0.06 * PI, sisi * 0.2), ujung: arah(antara(0.36, 0.48, u) * PI, sisi * antara(0.55, 0.9, u)), angkat: 0.05, lebar: 0.15, gantung: 0.32, ayun: [sisi * 0.02, 0.02], ombak: 0.03 }))),
  ] },
  // Back Braid: rambut tersisir ke tengkuk, lalu satu kepang menjuntai di punggung (lihat `kepang` di geometriRambut).
  kepang: { turun: -0.02, depan: 0.28, helai: () => {
    const ikat = arah(0.6 * PI, PI);
    return deret(18, (u) => { const ph = antara(-PI * 0.92, PI * 0.92, u); return { akar: arah(garisRambut(ph, 0.31, 0.6), ph), ujung: ikat, angkat: 0.04, lebar: 0.13 }; });
  } },
  // Pixie Cut: pendek bertekstur, poni samping agak panjang, tengkuk dipangkas.
  pixie: { turun: -0.08, depan: 0.28, helai: () => [
    ...lapisSisi(0.9, 2 * PI - 0.9, 14, 0.1, 0.56),
    ...deret(8, (u) => { const ph = antara(-1.0, 0.8, u); return { akar: arah(0.1 * PI, ph - 0.4), ujung: arah(0.36 * PI, ph + 0.35), angkat: 0.07, lebar: 0.12 }; }),
    ...deret(6, (u) => { const ph = antara(-0.8, 0.8, u) + PI; return { akar: arah(0.15 * PI, ph), ujung: arah(0.3 * PI, ph), angkat: 0.08, lebar: 0.1 }; }),
  ] },
  // Top Bun: semua rambut tersisir ke sanggul di ubun-ubun belakang.
  sanggul: { turun: -0.02, depan: 0.28, helai: () => {
    const puncak = arah(0.14 * PI, PI);
    return deret(20, (u) => { const ph = antara(-PI * 0.95, PI * 0.95, u); return { akar: arah(garisRambut(ph, 0.31, 0.6), ph), ujung: puncak, angkat: 0.03, lebar: 0.13 }; });
  } },
  // Sleek Bob: rambut lurus sampai dagu, poni rata di dahi.
  bob: { turun: 0.3, depan: 0.28, helai: () => [
    ...deret(16, (u) => { const ph = antara(0.75, 2 * PI - 0.75, u); return { akar: arah(0.08 * PI, ph), ujung: arah(0.58 * PI, ph), angkat: 0.05, lebar: 0.15, gantung: 0.13 }; }),
    ...deret(7, (u) => { const ph = antara(-0.75, 0.75, u); return { akar: arah(0.08 * PI, ph), ujung: arah(0.37 * PI, ph), angkat: 0.04, lebar: 0.14 }; }),
  ] },
};

const cache = new Map<GayaRambut, THREE.BufferGeometry | null>();
/** Geometri rambut satu gaya (dibagi semua avatar bergaya sama). null = botak. */
export function geometriRambut(gaya: GayaRambut): THREE.BufferGeometry | null {
  if (cache.has(gaya)) return cache.get(gaya) ?? null;
  const g = GAYA[gaya];
  if (gaya === 'botak') { cache.set(gaya, null); return null; }
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  tudung(g.turun, g.depan, pos, uv, idx);
  for (const h of g.helai()) sapu(h, pos, uv, idx);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // Bentuk tambahan dari bola-bola berserat: dua cepol, sanggul di ubun-ubun, atau ruas kepang yang menjuntai.
  const bola = (r: number, p: V, sx = 1, sy = 1, sz = 1): THREE.BufferGeometry => { const b = new THREE.SphereGeometry(r, 18, 14); b.scale(sx, sy, sz); b.translate(p.x, p.y, p.z); return b; };
  const ekstra: THREE.BufferGeometry[] = [];
  if (gaya === 'cepol') for (const sisi of [-1, 1]) ekstra.push(bola(0.14, kepala(arah(0.26 * PI, sisi * 0.95), 1.32)));
  if (gaya === 'sanggul') ekstra.push(bola(0.16, kepala(arah(0.14 * PI, PI), 1.38), 1, 0.85, 1));
  if (gaya === 'kepang') {
    const pangkal = kepala(arah(0.6 * PI, PI), 1.1);
    for (let i = 0; i < 7; i++) {
      // ruas berselang-seling kiri-kanan, mengecil ke bawah, sedikit menjauh dari punggung
      const r = 0.075 - i * 0.005, p = pangkal.clone().add(new THREE.Vector3((i % 2 ? 1 : -1) * 0.022, -0.06 - i * 0.085, -0.03 - i * 0.012));
      ekstra.push(bola(r, p, 1, 1.3, 0.85));
    }
  }
  if (ekstra.length) {
    const gabung = gabungSederhana([geo, ...ekstra]);
    cache.set(gaya, gabung);
    return gabung;
  }
  cache.set(gaya, geo);
  return geo;
}

function gabungSederhana(daftar: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  for (const g of daftar) {
    const dasar = pos.length / 3, p = g.getAttribute('position'), n = g.getAttribute('normal'), t = g.getAttribute('uv');
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(t.getX(i), t.getY(i)); }
    const ix = g.getIndex();
    if (ix) for (let i = 0; i < ix.count; i++) idx.push(ix.getX(i) + dasar);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  out.setIndex(idx);
  return out;
}

/* ---------- bahan berserat ---------- */
let peta: { warna: THREE.CanvasTexture; tonjol: THREE.CanvasTexture } | null = null;
/** Serat rambut: garis-garis memanjang searah helai dengan terang berbeda, akar sedikit lebih gelap dari ujung. */
function petaSerat(): { warna: THREE.CanvasTexture; tonjol: THREE.CanvasTexture } {
  if (peta) return peta;
  const S = 256;
  const buat = (warna: boolean): THREE.CanvasTexture => {
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d') as CanvasRenderingContext2D;
    let seed = 1234;
    const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    x.fillStyle = warna ? '#c9c9c9' : '#808080'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const px = r() * S, terang = r() > 0.5;
      x.strokeStyle = warna ? (terang ? `rgba(255,255,255,${0.08 + r() * 0.18})` : `rgba(0,0,0,${0.1 + r() * 0.22})`) : (terang ? 'rgba(255,255,255,.5)' : 'rgba(0,0,0,.5)');
      x.lineWidth = 0.6 + r() * 1.6;
      x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + (r() - 0.5) * 6, S * 0.33, px + (r() - 0.5) * 6, S * 0.66, px + (r() - 0.5) * 4, S); x.stroke();
    }
    if (warna) {
      // akar (v = 0, atas kanvas karena flipY mati) sedikit lebih gelap
      const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(0.35, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,255,255,.06)');
      x.fillStyle = g; x.fillRect(0, 0, S, S);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = false; t.anisotropy = 4;
    if (warna) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  peta = { warna: buat(true), tonjol: buat(false) };
  return peta;
}

const bahanCache = new Map<number, THREE.MeshStandardMaterial>();
/**
 * Bahan rambut: tekstur serat memanjang dan normal map serat, cukup kasar supaya kilaunya lembut. Kilau anisotropik dan
 * sheen sempat dicoba, tetapi di ujung helai yang meruncing menghasilkan piksel sangat terang yang dibesarkan bloom.
 * Dibagi per warna.
 */
export function bahanRambut(warna: number): THREE.MeshStandardMaterial {
  let m = bahanCache.get(warna);
  if (m) return m;
  const p = petaSerat();
  m = new THREE.MeshStandardMaterial({ color: warna, map: p.warna, ...reliefGambar(p.tonjol, 0.9), roughness: 0.66, metalness: 0, envMapIntensity: 0.7, side: THREE.DoubleSide });
  bahanCache.set(warna, m);
  return m;
}
