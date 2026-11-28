/** Model 3D tiap jenis perabot di denah. Konvensi: grup ditaruh di (x, z) perabot dan diputar `rot`; asal = lantai. */
import * as THREE from 'three';
import { PALET } from '../data/palet';
import type { DefPerabot } from '../sim/denah';
import { bahan, kotak, silinder } from './bahan';

const gelap = () => bahan(PALET.arang);
const kayu = () => bahan(0xb77a42);
const kayuTua = () => bahan(0xc27428);

function tanaman(g: THREE.Group): void {
  silinder(g, 0.3, 0.55, bahan(0xf1f0f6), 0, 0.27, 0, 0, 0, 14);
  silinder(g, 0.27, 0.04, bahan(0x5a4538), 0, 0.55, 0, 0, 0, 14);
  const hijau = [PALET.hijau, 0x2fa85e, 0x58d07f];
  const daun = new THREE.SphereGeometry(1, 8, 6);
  // Daun lebar dan lonjong yang mengipas keluar dari pot, seperti tanaman di gambar acuan.
  for (let i = 0; i < 8; i++) {
    const pivot = new THREE.Group();
    pivot.position.y = 0.55; pivot.rotation.y = (i * Math.PI) / 4 + 0.25 * (i % 3); pivot.rotation.x = 0.55 + 0.2 * (i % 3);
    const d = new THREE.Mesh(daun, bahan(hijau[i % 3] as number));
    d.scale.set(0.2, 0.55 + 0.08 * (i % 2), 0.05); d.position.y = 0.52; d.castShadow = true;
    pivot.add(d); g.add(pivot);
  }
}

function dispenser(g: THREE.Group): void {
  kotak(g, 0.42, 0.98, 0.4, bahan(0xf3f6ff), 0, 0, 0);
  kotak(g, 0.3, 0.2, 0.05, bahan(PALET.biruMuda), 0, 0.62, 0.21);
  silinder(g, 0.17, 0.4, bahan(0x9dd8ff), 0, 1.18, 0, 0, 0, 14);
  silinder(g, 0.08, 0.06, bahan(PALET.biru), 0, 1.41, 0, 0, 0, 10);
}

function bangkuLobi(g: THREE.Group): void {
  kotak(g, 2.4, 0.15, 0.7, kayuTua(), 0, 0.5, 0); kotak(g, 2.4, 0.5, 0.1, kayuTua(), 0, 0.65, -0.3);
  for (const sx of [-1.0, 1.0]) kotak(g, 0.1, 0.5, 0.5, gelap(), sx, 0, 0);
}

function mejaFo(g: THREE.Group): void {
  kotak(g, 6.4, 1.1, 1.0, bahan(PALET.putih), 0, 0, 0);
  kotak(g, 6.6, 0.1, 1.2, bahan(PALET.biru), 0, 1.1, 0);
  kotak(g, 6.0, 0.5, 0.08, bahan(PALET.biruMuda), 0, 0.3, 0.54);
  for (const x of [-1.5, 1.5]) {
    kotak(g, 0.55, 0.35, 0.06, gelap(), x, 1.25, -0.1); kotak(g, 0.14, 0.2, 0.14, gelap(), x, 1.2, -0.05);
    kotak(g, 0.55, 0.1, 0.5, bahan(0x3a4278), x, 0.45, -2.4); kotak(g, 0.55, 0.5, 0.1, bahan(0x3a4278), x, 0.55, -2.65);
  }
}

function sofa(g: THREE.Group, p: DefPerabot): void {
  const m = bahan(p.warna ?? 0x3a9be8);
  kotak(g, 2.6, 0.45, 1.0, m, 0, 0, 0); kotak(g, 2.6, 0.55, 0.25, m, 0, 0.45, -0.4);
  for (const sx of [-1.3, 1.3]) kotak(g, 0.2, 0.7, 1.0, m, sx, 0, 0);
}

function mejaKopi(g: THREE.Group): void {
  kotak(g, 1.3, 0.1, 0.8, kayu(), 0, 0.45, 0);
  for (const [dx, dz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]] as const) kotak(g, 0.08, 0.45, 0.08, gelap(), dx, 0, dz);
}

function barJus(g: THREE.Group): void {
  kotak(g, 1.3, 1.1, 5.0, kayu(), 0, 0, 0); kotak(g, 1.5, 0.1, 5.2, bahan(PALET.biru), 0, 1.1, 0);
  for (const z of [-1.9, 0, 1.9]) silinder(g, 0.25, 0.6, bahan(PALET.jingga), -1.5, 0.3, z, 0, 0, 12);
  kotak(g, 0.1, 0.1, 5.0, gelap(), 1.2, 1.7, 0);
  for (const [i, c] of [0xffc83d, 0xff6a3d, 0x3dd68c, 0xa06bff, 0x3fa2ff].entries()) silinder(g, 0.11, 0.4, bahan(c), 1.15, 1.95, -1.9 + i * 0.9, 0, 0, 8);
}

function tv(g: THREE.Group, p: DefPerabot): void {
  const m = new THREE.Mesh(new THREE.BoxGeometry(p.w ?? 2.6, p.h ?? 1.4, 0.1), new THREE.MeshBasicMaterial({ color: 0x2a4a7a }));
  m.position.y = p.y ?? 1.8; g.add(m);
}

function lokerBaris(g: THREE.Group, p: DefPerabot): void {
  const warna = [PALET.biru, PALET.jingga, PALET.biruMuda, PALET.putih], n = p.n ?? 1, sumbuX = p.sumbu === 'x';
  for (let i = 0; i < n; i++) {
    const m = bahan(warna[(i + (sumbuX ? 1 : 0)) % 4] as number);
    if (sumbuX) kotak(g, 0.9, 2.0, 0.7, m, i, 0, 0); else kotak(g, 0.7, 2.0, 0.9, m, 0, 0, i);
  }
}

function bangkuLoker(g: THREE.Group): void {
  kotak(g, 0.7, 0.14, 4.0, kayuTua(), 0, 0.45, 0);
  for (const dz of [-2, 2]) kotak(g, 0.5, 0.45, 0.1, gelap(), 0, 0, dz);
}

function bilik(g: THREE.Group): void {
  kotak(g, 2.0, 1.8, 0.1, bahan(0xe8f2f0), 0.45, 0, 0);
  kotak(g, 0.5, 0.4, 0.6, bahan(0xffffff), -0.95, 0, -0.5);
}

function wastafel(g: THREE.Group): void {
  kotak(g, 1.4, 0.9, 0.6, bahan(0xf5f1e8), 0, 0, 0);
  silinder(g, 0.22, 0.06, bahan(0x9fdcff), 0, 0.93, 0, 0, 0, 14);
  kotak(g, 1.2, 1.0, 0.05, new THREE.MeshBasicMaterial({ color: 0xbfe6ff }), 0, 1.2, 0.4);
}

function cermin(g: THREE.Group, p: DefPerabot): void {
  const m = new THREE.Mesh(new THREE.BoxGeometry(p.w ?? 2, p.h ?? 2, 0.08), new THREE.MeshBasicMaterial({ color: 0x6f8fe0 }));
  m.position.y = p.y ?? 1.5; g.add(m);
}

const PEMBUAT: Record<DefPerabot['jenis'], (g: THREE.Group, p: DefPerabot) => void> = {
  tanaman, bangkuLobi, mejaFo, sofa, mejaKopi, barJus, tv, lokerBaris, bangkuLoker, bilik, wastafel, cermin, dispenser,
};

/** Bangun satu perabot ke dalam `induk` (grup lantainya). */
export function buatPerabot(induk: THREE.Object3D, p: DefPerabot): void {
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z); g.rotation.y = p.rot;
  PEMBUAT[p.jenis](g, p);
  induk.add(g);
}
