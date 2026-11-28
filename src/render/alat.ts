/** Model 3D prosedural untuk tiap alat. Konvensi: depan alat = +Z, titik asal di lantai. */
import * as THREE from 'three';
import type { JenisAlat } from '../data/alat';
import { bahan, kotak, silinder } from './bahan';

const GELAP = () => bahan(0x242a4d, 0.6, 0.2);
const LOGAM = () => bahan(0xc7d0ea, 0.35, 0.8);
const HITAM = () => bahan(0x14172b, 0.7);

function treadmill(g: THREE.Group): void {
  kotak(g, 0.95, 0.22, 1.95, GELAP());
  kotak(g, 0.7, 0.05, 1.5, HITAM(), 0, 0.22, -0.1);
  kotak(g, 0.06, 0.12, 1.7, bahan(0xff5e6c, 0.5), -0.42, 0.22, -0.1);
  kotak(g, 0.06, 0.12, 1.7, bahan(0xff5e6c, 0.5), 0.42, 0.22, -0.1);
  for (const sx of [-0.38, 0.38]) kotak(g, 0.06, 1.05, 0.06, LOGAM(), sx, 0.22, 0.78);
  const kon = kotak(g, 0.85, 0.3, 0.18, bahan(0x2fd3c4, 0.4), 0, 1.15, 0.8);
  kon.rotation.x = -0.45;
  kotak(g, 0.7, 0.14, 0.05, bahan(0x9ff3ff, 0.2), 0, 1.22, 0.9).rotation.x = -0.45;
}

function bench(g: THREE.Group): void {
  kotak(g, 0.5, 0.16, 1.35, bahan(0x3fa2ff, 0.5), 0, 0.5, 0);
  kotak(g, 0.44, 0.45, 0.12, GELAP(), 0, 0.05, -0.5);
  kotak(g, 0.44, 0.45, 0.12, GELAP(), 0, 0.05, 0.5);
  for (const sx of [-0.62, 0.62]) {
    kotak(g, 0.08, 1.3, 0.08, LOGAM(), sx, 0, -0.55);
    kotak(g, 0.08, 0.08, 0.7, GELAP(), sx, 0, -0.35);
  }
  silinder(g, 0.025, 1.9, LOGAM(), 0, 1.2, -0.55, 0, Math.PI / 2);
  for (const sx of [-0.8, 0.8, -0.7, 0.7]) silinder(g, 0.18, 0.06, bahan(0x1b1f3a, 0.5), sx, 1.2, -0.55, 0, Math.PI / 2, 20);
}

function rak(g: THREE.Group): void {
  kotak(g, 0.5, 1.0, 1.9, GELAP());
  const warna = [0xff5e6c, 0xffc83d, 0x3dd68c, 0x3fa2ff, 0xa06bff, 0xff9f6e];
  for (let n = 0; n < 2; n++) {
    kotak(g, 0.55, 0.05, 1.95, LOGAM(), 0.02, 0.45 + n * 0.5, 0);
    for (let i = 0; i < 6; i++) {
      const z = -0.8 + i * 0.32, y = 0.52 + n * 0.5, m = bahan(warna[(i + n * 2) % warna.length] as number, 0.5);
      silinder(g, 0.04, 0.34, LOGAM(), 0.12, y + 0.06, z, 0, Math.PI / 2);
      for (const dx of [-0.07, 0.31]) silinder(g, 0.1, 0.07, m, dx, y + 0.06, z, 0, Math.PI / 2, 16);
    }
  }
}

function cable(g: THREE.Group): void {
  kotak(g, 1.5, 0.12, 0.9, GELAP());
  for (const sx of [-0.7, 0.7]) kotak(g, 0.12, 2.5, 0.12, LOGAM(), sx, 0.1, 0);
  kotak(g, 1.5, 0.14, 0.14, LOGAM(), 0, 2.5, 0);
  for (let i = 0; i < 8; i++) kotak(g, 0.3, 0.12, 0.3, bahan(i < 3 ? 0xa06bff : 0x7a55c9, 0.5), -0.7, 0.3 + i * 0.16, -0.25);
  for (const sx of [-0.35, 0.35]) {
    silinder(g, 0.01, 1.2, HITAM(), sx, 1.9, 0, 0, 0, 6);
    kotak(g, 0.18, 0.05, 0.05, bahan(0xff5e6c), sx, 1.28, 0);
  }
}

function sepeda(g: THREE.Group): void {
  kotak(g, 0.6, 0.1, 1.3, GELAP(), 0, 0.05, 0);
  silinder(g, 0.32, 0.12, bahan(0xffc83d, 0.4, 0.3), 0, 0.5, 0.45, 0, Math.PI / 2, 24);
  kotak(g, 0.12, 0.9, 0.12, LOGAM(), 0, 0.1, 0.1);
  kotak(g, 0.22, 0.08, 0.38, HITAM(), 0, 0.98, -0.2);
  kotak(g, 0.1, 0.9, 0.1, LOGAM(), 0, 0.1, -0.35);
  kotak(g, 0.5, 0.06, 0.1, bahan(0xff5e6c), 0, 1.0, 0.5);
  kotak(g, 0.1, 0.6, 0.1, LOGAM(), 0, 0.5, 0.52);
}

function barPull(g: THREE.Group): void {
  const m = bahan(0xffc83d, 0.4, 0.3);
  for (const sx of [-1.1, 1.1]) {
    silinder(g, 0.07, 2.7, m, sx, 1.35, 0, 0, 0, 12);
    kotak(g, 0.5, 0.1, 0.5, GELAP(), sx, 0, 0);
  }
  silinder(g, 0.045, 2.3, LOGAM(), 0, 2.6, 0, 0, Math.PI / 2);
}

function smith(g: THREE.Group): void {
  kotak(g, 2.2, 0.1, 1.4, GELAP());
  for (const sx of [-1.0, 1.0]) kotak(g, 0.1, 2.4, 0.1, LOGAM(), sx, 0.1, -0.5);
  kotak(g, 2.2, 0.12, 0.12, LOGAM(), 0, 2.5, -0.5);
  kotak(g, 2.1, 0.05, 0.05, bahan(0x3fa2ff, 0.4), 0, 0.9, -0.5);
  silinder(g, 0.025, 2.0, LOGAM(), 0, 1.3, -0.35, 0, Math.PI / 2);
  for (const sx of [-0.85, 0.85]) silinder(g, 0.2, 0.07, bahan(0xff5e6c, 0.5), sx, 1.3, -0.35, 0, Math.PI / 2, 20);
  kotak(g, 0.5, 0.16, 1.2, bahan(0x3fa2ff, 0.5), 0, 0.45, -0.1);
}

function elips(g: THREE.Group): void {
  kotak(g, 0.6, 0.1, 1.6, GELAP());
  silinder(g, 0.3, 0.16, bahan(0xa06bff, 0.4, 0.3), 0, 0.6, -0.55, 0, Math.PI / 2, 24);
  kotak(g, 0.1, 1.3, 0.1, LOGAM(), -0.25, 0.1, 0.5);
  kotak(g, 0.1, 1.3, 0.1, LOGAM(), 0.25, 0.1, 0.5);
  for (const sx of [-0.2, 0.2]) kotak(g, 0.14, 0.06, 0.4, HITAM(), sx, 0.25, 0.0);
  kotak(g, 0.45, 0.25, 0.1, bahan(0x2fd3c4, 0.4), 0, 1.3, 0.62).rotation.x = -0.4;
}

const PEMBUAT: Record<JenisAlat, (g: THREE.Group) => void> = { treadmill, bench, rak, cable, sepeda, barPull, smith, elips };

export function buatAlat(j: JenisAlat): THREE.Group {
  const g = new THREE.Group();
  PEMBUAT[j](g);
  return g;
}
