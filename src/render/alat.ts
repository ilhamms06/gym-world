/** Model 3D prosedural untuk tiap alat. Konvensi: depan alat = +Z, titik asal di lantai. */
import * as THREE from 'three';
import type { JenisAlat } from '../data/alat';
import { PALET } from '../data/palet';
import { bahan, kotak, silinder } from './bahan';
import { mandiri } from './gabung';

const GELAP = () => bahan(PALET.besi); // rangka besi hitam seperti alat Shua di FTL Mampang; namanya dipertahankan supaya model tidak berubah
// Tiang dan palang: logam gelap (gunmetal) seperti alat Shua di FTL Mampang, sedikit mengilap supaya tetap terbaca di ruangan gelap.
const LOGAM = () => bahan(0x50555f, 0.3, 0.7);
const HITAM = () => bahan(PALET.plat);
const BIRU = () => bahan(PALET.jokHitam); // jok kulit hitam (alat Shua di FTL Mampang)

/**
 * Daftarkan grup `d` sebagai bagian alat yang bergerak saat dipakai (palang, pedal, pegangan). Kedudukan awalnya
 * dicatat supaya bisa dipulihkan, dan grupnya tidak ikut digabung jadi satu mesh statis.
 */
function gerak(g: THREE.Group, nama: string, d: THREE.Object3D): THREE.Object3D {
  const peta = (g.userData.gerak ??= {}) as Record<string, THREE.Object3D>;
  peta[nama] = mandiri(d);
  d.userData.awal = { p: d.position.clone(), r: d.rotation.clone(), s: d.scale.clone() };
  g.add(d);
  return d;
}
/** Titik acuan tanpa bentuk, untuk posisi yang dibaca pose (misalnya setang). */
const titik = (x: number, y: number, z: number): THREE.Object3D => { const o = new THREE.Group(); o.position.set(x, y, z); return o; };
/** Aksen kecil alat: biru FTL (dulu jingga), seperti aksen biru muda pada alat Shua. */
const JINGGA = () => bahan(0x2b9fe8, 0.4, 0.1);

function treadmill(g: THREE.Group): void {
  kotak(g, 0.95, 0.22, 1.95, GELAP());
  kotak(g, 0.7, 0.05, 1.5, HITAM(), 0, 0.22, -0.1);
  kotak(g, 0.06, 0.12, 1.7, JINGGA(), -0.42, 0.22, -0.1);
  kotak(g, 0.06, 0.12, 1.7, JINGGA(), 0.42, 0.22, -0.1);
  for (const sx of [-0.38, 0.38]) kotak(g, 0.06, 1.05, 0.06, LOGAM(), sx, 0.22, 0.78);
  const kon = kotak(g, 0.85, 0.3, 0.18, bahan(0x1d222b, 0.35, 0.2), 0, 1.15, 0.8);
  kon.rotation.x = -0.45;
  kotak(g, 0.7, 0.14, 0.05, bahan(0x2f5f8f, 0.15, 0.1), 0, 1.22, 0.9).rotation.x = -0.45; // layar konsol
}

function bench(g: THREE.Group): void {
  // Bench rendah (permukaan 0,36 m) supaya kaki chibi sampai ke lantai saat tiduran; palang bergerak mengikuti tangan.
  kotak(g, 0.5, 0.14, 1.35, BIRU(), 0, 0.22, 0);
  kotak(g, 0.44, 0.22, 0.12, GELAP(), 0, 0, -0.5);
  kotak(g, 0.44, 0.22, 0.12, GELAP(), 0, 0, 0.5);
  for (const sx of [-0.62, 0.62]) {
    kotak(g, 0.08, 1.1, 0.08, LOGAM(), sx, 0, -0.55);
    kotak(g, 0.08, 0.08, 0.7, GELAP(), sx, 0, -0.35);
  }
  const bar = new THREE.Group();
  bar.position.set(0, 1.02, -0.55);
  silinder(bar, 0.025, 1.9, LOGAM(), 0, 0, 0, 0, Math.PI / 2);
  for (const sx of [-0.8, 0.8, -0.7, 0.7]) silinder(bar, 0.18, 0.06, bahan(PALET.plat), sx, 0, 0, 0, Math.PI / 2, 20);
  gerak(g, 'bar', bar);
}

function rak(g: THREE.Group): void {
  kotak(g, 0.5, 1.0, 1.9, GELAP());
  const warna = [PALET.jingga, PALET.biru, PALET.hitam, PALET.jingga, PALET.biru, PALET.arang];
  for (let n = 0; n < 2; n++) {
    kotak(g, 0.55, 0.05, 1.95, LOGAM(), 0.02, 0.45 + n * 0.5, 0);
    for (let i = 0; i < 6; i++) {
      const z = -0.8 + i * 0.32, y = 0.52 + n * 0.5, m = bahan(warna[(i + n * 2) % warna.length] as number);
      silinder(g, 0.04, 0.34, LOGAM(), 0.12, y + 0.06, z, 0, Math.PI / 2);
      for (const dx of [-0.07, 0.31]) silinder(g, 0.1, 0.07, m, dx, y + 0.06, z, 0, Math.PI / 2, 16);
    }
  }
}

function cable(g: THREE.Group): void {
  kotak(g, 1.5, 0.12, 0.9, GELAP());
  for (const sx of [-0.7, 0.7]) kotak(g, 0.12, 2.5, 0.12, LOGAM(), sx, 0.1, 0);
  kotak(g, 1.5, 0.14, 0.14, LOGAM(), 0, 2.5, 0);
  for (let i = 0; i < 8; i++) kotak(g, 0.3, 0.12, 0.3, bahan(i < 3 ? PALET.biru : PALET.biruTua), -0.7, 0.3 + i * 0.16, -0.25);
  for (const [sx, nama] of [[-0.35, 'K'], [0.35, 'R']] as const) {
    const gagang = new THREE.Group(); gagang.position.set(sx, 1.28, 0);
    kotak(gagang, 0.2, 0.06, 0.06, JINGGA(), 0, -0.03, 0);
    gerak(g, `gagang${nama}`, gagang);
    // tali: silinder satu satuan panjang yang direntang dari katrol ke gagang
    const tali = new THREE.Group(); tali.position.set(sx, 1.9, 0); tali.scale.set(1, 1.2, 1);
    const batang = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), HITAM()); batang.userData.tanpaGaris = true; tali.add(batang);
    gerak(g, `tal${nama}`, tali);
  }
}

function sepeda(g: THREE.Group): void {
  kotak(g, 0.6, 0.08, 1.2, GELAP(), 0, 0, 0.15);
  kotak(g, 0.1, 0.62, 0.1, LOGAM(), 0, 0.08, -0.05);              // tiang sadel
  kotak(g, 0.24, 0.07, 0.4, HITAM(), 0, 0.7, -0.08);               // sadel
  kotak(g, 0.1, 0.9, 0.1, LOGAM(), 0, 0.08, 0.5);                  // tiang setang
  kotak(g, 0.5, 0.06, 0.1, JINGGA(), 0, 0.98, 0.5);                // setang
  gerak(g, 'setang', titik(0, 0.98, 0.5));
  const roda = new THREE.Group(); roda.position.set(0, 0.5, 0.58);
  silinder(roda, 0.3, 0.12, JINGGA(), 0, 0, 0, 0, Math.PI / 2, 24);
  kotak(roda, 0.14, 0.06, 0.06, HITAM(), 0, 0.26, 0.0);             // penanda supaya putarannya terlihat
  gerak(g, 'roda', roda);
  const engkol = new THREE.Group(); engkol.position.set(0, 0.42, 0.22);
  silinder(engkol, 0.035, 0.34, LOGAM(), 0, 0, 0, 0, Math.PI / 2, 10);
  for (const [sx, sz] of [[-0.12, 1], [0.12, -1]] as const) {
    kotak(engkol, 0.04, 0.03, 0.13, LOGAM(), sx, -0.015, sz > 0 ? 0 : -0.13);
    kotak(engkol, 0.1, 0.03, 0.09, HITAM(), sx * 1.1, -0.015, sz * 0.12 - 0.045);
  }
  gerak(g, 'engkol', engkol);
}

function smith(g: THREE.Group): void {
  kotak(g, 2.2, 0.1, 1.4, GELAP());
  for (const sx of [-1.0, 1.0]) kotak(g, 0.1, 2.4, 0.1, LOGAM(), sx, 0.1, -0.5);
  kotak(g, 2.2, 0.12, 0.12, LOGAM(), 0, 2.5, -0.5);
  const bar = new THREE.Group(); bar.position.set(0, 1.3, -0.35);
  silinder(bar, 0.025, 2.0, LOGAM(), 0, 0, 0, 0, Math.PI / 2);
  for (const sx of [-0.85, 0.85]) silinder(bar, 0.2, 0.07, bahan(PALET.plat), sx, 0, 0, 0, Math.PI / 2, 20);
  for (const sx of [-0.9, 0.9]) silinder(bar, 0.12, 0.04, JINGGA(), sx, 0, 0, 0, Math.PI / 2, 16);
  gerak(g, 'bar', bar);
}

function elips(g: THREE.Group): void {
  kotak(g, 0.6, 0.1, 1.6, GELAP());
  silinder(g, 0.3, 0.16, BIRU(), 0, 0.6, -0.55, 0, Math.PI / 2, 24);
  for (const sx of [-0.22, 0.22]) kotak(g, 0.1, 1.3, 0.1, LOGAM(), sx, 0.1, 0.62);
  kotak(g, 0.45, 0.25, 0.1, bahan(0x1d222b, 0.35, 0.2), 0, 1.25, 0.66).rotation.x = -0.4;
  for (const [sx, nama] of [[-0.18, 'K'], [0.18, 'R']] as const) {
    const pedal = new THREE.Group(); pedal.position.set(sx, 0.2, 0);
    kotak(pedal, 0.14, 0.04, 0.34, HITAM(), 0, 0, 0);
    gerak(g, `pedal${nama}`, pedal);
    const gagang = new THREE.Group(); gagang.position.set(sx * 1.4, 1.2, 0.55);
    kotak(gagang, 0.05, 0.7, 0.05, LOGAM(), 0, -0.7, 0);
    kotak(gagang, 0.07, 0.07, 0.16, JINGGA(), 0, -0.7, 0);
    gerak(g, `gagang${nama}`, gagang);
  }
}

const PEMBUAT: Record<JenisAlat, (g: THREE.Group) => void> = { treadmill, bench, rak, cable, sepeda, smith, elips };

export function buatAlat(j: JenisAlat): THREE.Group {
  const g = new THREE.Group();
  PEMBUAT[j](g);
  return g;
}
