import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/** Gradien 4 tingkat: bayangan berundak seperti gambar tangan, bukan halus seperti foto. */
export const gradien = (() => {
  const t = new THREE.DataTexture(new Uint8Array([125, 175, 218, 250]), 4, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false; t.needsUpdate = true;
  return t;
})();

const cache = new Map<string, THREE.MeshToonMaterial>();
/** Bahan toon berbagi: warna sama memakai satu material. Parameter kasar/logam dibiarkan demi kompatibilitas pemanggil lama. */
export function bahan(warna: number | string, _kasar = 0, _logam = 0): THREE.MeshToonMaterial {
  const k = String(warna);
  let m = cache.get(k);
  if (!m) { m = new THREE.MeshToonMaterial({ color: warna, gradientMap: gradien }); cache.set(k, m); }
  return m;
}

export function toon(opsi: THREE.MeshToonMaterialParameters): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({ gradientMap: gradien, ...opsi });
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
