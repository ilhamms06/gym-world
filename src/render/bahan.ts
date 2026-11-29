import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { PALET } from '../data/palet';

/**
 * Bahan PBR (sejak 2026-11-30, menggantikan toon bergradien): permukaan diterangi lingkungan ruangan dan cahaya lembut,
 * mengikuti gambar acuan pemilik. Semua bahan dunia lewat sini, jadi gaya bisa diganti di satu tempat.
 * Kekasaran dan kelogaman diambil dari tabel per warna palet; pemanggil boleh menimpanya.
 */
const SIFAT = new Map<number, { kasar: number; logam: number }>([
  [PALET.krom, { kasar: 0.22, logam: 0.95 }],
  [PALET.logam, { kasar: 0.28, logam: 0.9 }],
  [PALET.hitam, { kasar: 0.45, logam: 0.55 }],
  [PALET.arang, { kasar: 0.55, logam: 0.3 }],
  [PALET.karet, { kasar: 0.95, logam: 0 }], [PALET.karetTerang, { kasar: 0.95, logam: 0 }], [PALET.karetGelap, { kasar: 0.95, logam: 0 }],
  [PALET.biru, { kasar: 0.55, logam: 0 }], [PALET.biruTua, { kasar: 0.55, logam: 0 }],
]);

const cache = new Map<string, THREE.MeshStandardMaterial>();
/** Bahan berbagi: warna (dan sifat) sama memakai satu material, supaya penggabungan per bahan tetap efektif. */
export function bahan(warna: number | string, kasar?: number, logam?: number): THREE.MeshStandardMaterial {
  const baku = typeof warna === 'number' ? SIFAT.get(warna) : undefined;
  const r = kasar ?? baku?.kasar ?? 0.78, m = logam ?? baku?.logam ?? 0;
  const k = `${String(warna)}|${r}|${m}`;
  let b = cache.get(k);
  if (!b) { b = new THREE.MeshStandardMaterial({ color: warna, roughness: r, metalness: m }); cache.set(k, b); }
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
    const r = Math.min(0.07, Math.min(w, h, d) * 0.35);
    g = Math.max(w, h, d) > 8 || r < 0.012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r);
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
    g.addColorStop(0, '#BFE6FF'); g.addColorStop(1, '#FFE9C7');
    x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  });
}
