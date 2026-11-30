import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { PALET } from '../data/palet';

/**
 * Bahan PBR (sejak 2026-11-30, menggantikan toon bergradien): permukaan diterangi lingkungan ruangan dan cahaya lembut,
 * mengikuti gambar acuan pemilik. Semua bahan dunia lewat sini, jadi gaya bisa diganti di satu tempat.
 * Kekasaran dan kelogaman diambil dari tabel per warna palet; pemanggil boleh menimpanya.
 */
const SIFAT = new Map<number, { kasar: number; logam: number; env?: number }>([
  // Panduan Pebble Gym (2026-11-30): krom 0,14/0,92, besi matte 0,40/0,53, karet 0,85/0,03, plaster 0,90/0, kulit sintetis 0,48/0,08.
  [PALET.krom, { kasar: 0.14, logam: 0.92, env: 1.15 }],
  [PALET.logam, { kasar: 0.32, logam: 0.35 }],
  [PALET.baja, { kasar: 0.4, logam: 0.53 }],
  [PALET.besi, { kasar: 0.4, logam: 0.53 }],
  [PALET.plat, { kasar: 0.6, logam: 0.08 }],
  [PALET.hitam, { kasar: 0.6, logam: 0.08 }],
  [PALET.jok, { kasar: 0.48, logam: 0.08, env: 0.85 }],
  [PALET.jokHitam, { kasar: 0.48, logam: 0.08 }],
  [PALET.biru, { kasar: 0.9, logam: 0 }],
  [PALET.jingga, { kasar: 0.45, logam: 0.05 }],
  [PALET.krem, { kasar: 0.9, logam: 0 }],
  [PALET.kusen, { kasar: 0.4, logam: 0.53 }],
  [PALET.arang, { kasar: 0.55, logam: 0.3 }],
  [PALET.karet, { kasar: 0.85, logam: 0.03 }], [PALET.karetTerang, { kasar: 0.85, logam: 0.03 }], [PALET.karetGelap, { kasar: 0.85, logam: 0.03 }],
]);

const cache = new Map<string, THREE.MeshStandardMaterial>();
/** Bahan berbagi: warna (dan sifat) sama memakai satu material, supaya penggabungan per bahan tetap efektif. */
export function bahan(warna: number | string, kasar?: number, logam?: number): THREE.MeshStandardMaterial {
  const baku = typeof warna === 'number' ? SIFAT.get(warna) : undefined;
  const r = kasar ?? baku?.kasar ?? 0.78, m = logam ?? baku?.logam ?? 0;
  const k = `${String(warna)}|${r}|${m}`;
  let b = cache.get(k);
  if (!b) { b = new THREE.MeshStandardMaterial({ color: warna, roughness: r, metalness: m, envMapIntensity: baku?.env ?? 1 }); cache.set(k, b); }
  return b;
}

/** Bahan bertekstur (lantai ubin, papan): kasar seperti lantai sungguhan. Namanya dipertahankan supaya pemanggil lama tidak berubah. */
export function toon(opsi: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opsi });
}

export function tekstur(w: number, h: number, gambar: (x: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  gambar(cv.getContext('2d') as CanvasRenderingContext2D);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Pembangkit acak berseed supaya peta selalu sama tiap dimuat. */
export function acak(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const geoKotak = new Map<string, THREE.BufferGeometry>();
/**
 * Balok dengan tepi membulat kecil. Geometri dibagi per ukuran (satu garis tepi juga ikut dibagi).
 * Balok arsitektur besar (>8 m) tetap tajam: dinding dan lantai harus rata, dan segitiganya mahal.
 */
function geometriKotak(w: number, h: number, d: number): THREE.BufferGeometry {
  const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  let g = geoKotak.get(k);
  if (!g) {
    // Panduan Pebble: tanpa sudut tajam. Jari-jari sampai 12 cm (paling banyak 40% sisi terkecil) dengan 2 segmen:
    // panduan menyarankan 4-5, tetapi segitiganya naik berlipat di HP; 2 segmen sudah terlihat bulat dari jarak kamera.
    const r = Math.min(0.12, Math.min(w, h, d) * 0.4);
    g = Math.max(w, h, d) > 8 || r < 0.012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r);
    geoKotak.set(k, g);
  }
  return g;
}

/** Balok siap pakai: ditambahkan ke grup dan ikut membuat bayangan. */
export function kotak(g: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geometriKotak(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

export function silinder(g: THREE.Object3D, r: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, rotX = 0, rotZ = 0, seg = 16): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rotX, 0, rotZ);
  mesh.castShadow = true; mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}

/** Bidang datar horizontal (lantai, jalan). */
export function datar(w: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

/** Gradasi langit polos: latar adegan dan latar di balik jendela, supaya keduanya sambung. */
export function langit(): THREE.CanvasTexture {
  return tekstur(8, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#0E1230'); g.addColorStop(1, '#3A2550'); // senja gelap: menyatu dengan nuansa gelap club
    x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  });
}

/**
 * Matras karet gym (dari prototipe pemilik): warna arang berbintik, peta tonjolan, dan peta kekasaran, dengan garis sambungan
 * tiap petak. Satu set tekstur dibagi semua pelat lantai; pengulangannya diatur per bidang lewat `repeat`.
 */
let petaMatras: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;
export function matras(w: number, d: number, petak: number): THREE.MeshStandardMaterial {
  if (!petaMatras) {
    const S = 512, r = acak(7);
    const kanvas = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d') as CanvasRenderingContext2D; };
    const dc = kanvas(), bc = kanvas(), rc = kanvas();
    dc.fillStyle = '#33363e'; dc.fillRect(0, 0, S, S);
    bc.fillStyle = '#808080'; bc.fillRect(0, 0, S, S);
    rc.fillStyle = '#c4c4c4'; rc.fillRect(0, 0, S, S);
    for (let i = 0; i < 11000; i++) {
      const x = r() * S, y = r() * S, w2 = r() > 0.7 ? 3 : 2, t = r();
      const [dw, bw, rw] = t > 0.65 ? ['#41454f', '#a8a8a8', '#9e9e9e'] : t > 0.3 ? ['#2b2e35', '#606060', '#d4d4d4'] : ['#4c4f58', '#b8b8b8', '#b0b0b0'];
      dc.fillStyle = dw; dc.fillRect(x, y, w2, w2); bc.fillStyle = bw; bc.fillRect(x, y, w2, w2); rc.fillStyle = rw; rc.fillRect(x, y, w2, w2);
    }
    dc.strokeStyle = '#1b1d22'; dc.lineWidth = 7; dc.strokeRect(0, 0, S, S);
    bc.strokeStyle = '#1a1a1a'; bc.lineWidth = 8; bc.strokeRect(0, 0, S, S);
    rc.strokeStyle = '#f0f0f0'; rc.lineWidth = 7; rc.strokeRect(0, 0, S, S);
    const tex = (c: CanvasRenderingContext2D, warna: boolean): THREE.CanvasTexture => {
      const t = new THREE.CanvasTexture(c.canvas);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (warna) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    petaMatras = { map: tex(dc, true), bumpMap: tex(bc, false), roughnessMap: tex(rc, false) };
  }
  const ulang = (t: THREE.CanvasTexture): THREE.CanvasTexture => { const c = t.clone(); c.repeat.set(w / petak, d / petak); c.needsUpdate = true; return c; };
  return new THREE.MeshStandardMaterial({
    map: ulang(petaMatras.map), bumpMap: ulang(petaMatras.bumpMap), roughnessMap: ulang(petaMatras.roughnessMap),
    bumpScale: 0.018, roughness: 0.85, metalness: 0.08, envMapIntensity: 0.65,
  });
}

/** Bayangan kontak lembut di bawah kaki (dari prototipe): membuat karakter terasa berdiri di lantai, murah dibanding bayangan sungguhan. */
let texKontak: THREE.CanvasTexture | null = null;
export function bayanganKontak(ukuran = 0.88): THREE.Mesh {
  texKontak ??= tekstur(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 58);
    g.addColorStop(0, 'rgba(10,10,15,0.58)'); g.addColorStop(0.55, 'rgba(10,10,15,0.28)'); g.addColorStop(1, 'rgba(10,10,15,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  texKontak.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ukuran, ukuran), new THREE.MeshBasicMaterial({ map: texKontak, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.userData.tanpaGaris = true; m.renderOrder = 1;
  return m;
}
