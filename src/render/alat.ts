/**
 * Model 3D prosedural untuk tiap alat, gaya Pebble Studio (prototipe pemilik gymworld_new_ui_mechanic.html):
 * rangka kapsul slate, badan membulat putih lembut, pegangan tabung melengkung, pelat beban tebal bertepi torus,
 * dan garis biru menyala. Konvensi: depan alat = +Z, titik asal di lantai. Tinggi permukaan dan titik bagian yang
 * bergerak sama dengan model sebelumnya, karena pose latihan (`gerakan.ts`) dan tempat berdiri (`sim/tempat.ts`) memakainya.
 */
import * as THREE from 'three';
import type { JenisAlat } from '../data/alat';
import { bahan, balok, bola, kapsul, nyala, pelatTebal, PEBBLE, silinder, tabungKurva, tekstur } from './bahan';
import { mandiri } from './gabung';
import { matrasYoga, sofaBoucle } from './perabot';

const SLATE = PEBBLE.slate, PUTIH = PEBBLE.putih, KROM = PEBBLE.krom, GENGGAM = PEBBLE.genggam, KARET = PEBBLE.karet, JOK = PEBBLE.jok;
/** Pelat beban dan aksen (porsi 10% palet): koral, biru langit, kuning, nila. */
const WARNA_PELAT = { koral: 0xf43f5e, langit: 0x38bdf8, kuning: 0xfbbf24, nila: 0x818cf8 } as const;
const pelat = (w: number) => bahan(w, 0.52, 0.06, 'karet');
const AKSEN = () => bahan(0x38bdf8, 0.35, 0.05);

/** Layar konsol treadmill (dibagi semua treadmill): angka laju, tanjakan, dan grafik batang seperti layar prototipe. */
let texLayar: THREE.CanvasTexture | null = null;
const layarTreadmill = (): THREE.CanvasTexture => texLayar ??= tekstur(256, 160, (c) => {
  c.fillStyle = '#0f172a'; c.fillRect(0, 0, 256, 160);
  c.fillStyle = '#38bdf8'; c.beginPath(); c.roundRect(12, 10, 232, 24, 12); c.fill();
  c.fillStyle = '#0f172a'; c.font = '800 11px "Plus Jakarta Sans", sans-serif'; c.fillText('PEBBLE RUN', 22, 26); c.fillText('122 BPM', 172, 26);
  c.fillStyle = '#f8fafc'; c.font = '800 30px "Plus Jakarta Sans", sans-serif'; c.fillText('7.6', 18, 76);
  c.fillStyle = '#94a3b8'; c.font = '700 10px "Plus Jakarta Sans", sans-serif'; c.fillText('KM/H', 20, 91);
  c.fillStyle = '#34d399'; c.font = '800 26px "Plus Jakarta Sans", sans-serif'; c.fillText('2.5%', 136, 74);
  c.fillStyle = '#94a3b8'; c.font = '700 10px "Plus Jakarta Sans", sans-serif'; c.fillText('INCLINE', 138, 91);
  for (let i = 0; i < 11; i++) {
    const h = 16 + Math.abs(Math.sin(i * 0.55)) * 34;
    c.fillStyle = i % 2 === 0 ? '#38bdf8' : '#818cf8'; c.beginPath(); c.roundRect(18 + i * 20, 148 - h, 12, h, 6); c.fill();
  }
});
const bahanLayar = () => new THREE.MeshBasicMaterial({ map: layarTreadmill(), color: new THREE.Color(1.25, 1.25, 1.25), toneMapped: false });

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

function treadmill(g: THREE.Group): void {
  // Prototipe menaruh konsol di -Z; di sini dicerminkan karena pemakai menghadap +Z.
  balok(g, 1.02, 0.2, 2.1, 0.09, PUTIH(), 0, 0.12, 0, 5);                         // dek
  balok(g, 0.7, 0.04, 1.66, 0.02, KARET(), 0, 0.22, -0.14, 3);                    // sabuk
  balok(g, 0.64, 0.045, 0.07, 0.02, nyala(0x38bdf8), 0, 0.225, -0.14, 2);         // garis menyala di sabuk
  balok(g, 0.98, 0.28, 0.48, 0.12, SLATE(), 0, 0.24, 0.82, 5);                    // tudung motor
  for (const px of [-0.44, 0.44]) {
    tabungKurva(g, [[px, 0.24, 0.78], [px, 0.95, 0.82], [px, 1.32, 0.68], [px, 1.06, 0.18]], 0.042, SLATE());
    bola(g, 0.044, KROM(), px, 1.06, 0.18, 1, 1, 1, 12);
  }
  balok(g, 0.88, 0.48, 0.12, 0.055, PUTIH(), 0, 1.38, 0.66, 5).rotation.x = 0.36;   // konsol
  const layar = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.36), bahanLayar());
  layar.position.set(0, 1.4, 0.596); layar.rotation.set(0.36, Math.PI, 0); layar.userData.tanpaGaris = true;
  g.add(layar);
}

function bench(g: THREE.Group): void {
  // Bench rendah (permukaan 0,36 m) supaya kaki chibi sampai ke lantai saat tiduran; palang bergerak mengikuti tangan.
  kapsul(g, 0.05, 1.05, SLATE(), 0, 0.2, 0, Math.PI / 2);                         // tulang rangka
  for (const lz of [-0.46, 0.46]) {
    kapsul(g, 0.045, 0.44, SLATE(), 0, 0.045, lz, 0, Math.PI / 2);                 // kaki melintang
    kapsul(g, 0.045, 0.1, SLATE(), 0, 0.14, lz);
  }
  balok(g, 0.42, 0.14, 1.32, 0.065, JOK(), 0, 0.29, 0, 5);                        // jok
  for (const sx of [-0.62, 0.62]) {
    kapsul(g, 0.045, 1.0, SLATE(), sx, 0.55, -0.55);                              // tiang rak
    kapsul(g, 0.04, 0.5, SLATE(), sx, 0.045, -0.4, Math.PI / 2);                  // kaki tiang
    kapsul(g, 0.026, 0.08, KROM(), sx, 1.0, -0.5, Math.PI / 2);                   // kait palang
  }
  const bar = new THREE.Group();
  bar.position.set(0, 1.02, -0.55);
  kapsul(bar, 0.022, 1.85, GENGGAM(), 0, 0, 0, 0, Math.PI / 2);
  const nila = pelat(WARNA_PELAT.nila);
  for (const px of [-0.72, 0.72]) {
    silinder(bar, 0.2, 0.07, nila, px, 0, 0, 0, Math.PI / 2, 22);
    const tepi = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.036, 10, 22), nila); tepi.rotation.y = Math.PI / 2; tepi.position.x = px; bar.add(tepi);
  }
  gerak(g, 'bar', bar);
}

function rak(g: THREE.Group): void {
  // Rak dumbbell dua tingkat; pemakai berdiri di +X (lihat TEMPAT.rak), jadi rak miring ke arah itu.
  for (const rz of [-0.94, 0.94]) balok(g, 0.56, 0.86, 0.12, 0.055, SLATE(), 0, 0.43, rz);
  const warna = [0x38bdf8, 0x818cf8, 0xf472b6, 0xfb923c, 0x34d399, 0x60a5fa, 0xa78bfa];
  const kepalaGelap = new THREE.MeshStandardMaterial({ color: 0x262c3a, roughness: 0.45 });
  for (const [tier, sy] of [0.44, 0.8].entries()) {
    balok(g, 0.42, 0.07, 1.82, 0.03, PUTIH(), tier === 0 ? 0.06 : -0.04, sy, 0).rotation.z = -0.14;
    for (let i = 0; i < 4; i++) {
      const dz = -0.66 + i * 0.44, r = 0.072 + (tier === 0 ? 0.022 : 0) + i * 0.004;
      const x = tier === 0 ? 0.08 : -0.02, y = sy + r + 0.03;
      kapsul(g, 0.02, 0.22, GENGGAM(), x, y, dz, 0, Math.PI / 2);
      const m = tier === 0 ? kepalaGelap : new THREE.MeshStandardMaterial({ color: warna[i + 2] as number, roughness: 0.45 });
      for (const hx of [-0.12, 0.12]) bola(g, r, m, x + hx, y, dz, 0.75, 1, 1, 16);
    }
  }
}

function cable(g: THREE.Group): void {
  balok(g, 1.5, 0.12, 0.9, 0.05, SLATE(), 0, 0.06, 0);
  for (const sx of [-0.7, 0.7]) {
    kapsul(g, 0.055, 2.36, SLATE(), sx, 1.3, 0);
    silinder(g, 0.1, 0.06, KARET(), sx, 0.03, 0, 0, 0, 16);
  }
  kapsul(g, 0.05, 1.4, SLATE(), 0, 2.5, 0, 0, Math.PI / 2);
  for (let i = 0; i < 8; i++) balok(g, 0.3, 0.12, 0.3, 0.04, pelat(i < 3 ? WARNA_PELAT.langit : 0x2a3140), -0.7, 0.36 + i * 0.16, -0.25, 3);
  for (const sx of [-0.35, 0.35]) bola(g, 0.07, KROM(), sx, 2.42, 0, 1, 1, 1, 14);    // katrol
  for (const [sx, nama] of [[-0.35, 'K'], [0.35, 'R']] as const) {
    const gagang = new THREE.Group(); gagang.position.set(sx, 1.28, 0);
    kapsul(gagang, 0.028, 0.14, AKSEN(), 0, -0.03, 0, 0, Math.PI / 2);
    gerak(g, `gagang${nama}`, gagang);
    // tali: silinder satu satuan panjang yang direntang dari katrol ke gagang
    const tali = new THREE.Group(); tali.position.set(sx, 1.9, 0); tali.scale.set(1, 1.2, 1);
    const batang = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6), KARET()); batang.userData.tanpaGaris = true; tali.add(batang);
    gerak(g, `tal${nama}`, tali);
  }
}

function sepeda(g: THREE.Group): void {
  balok(g, 0.6, 0.08, 1.2, 0.04, SLATE(), 0, 0.04, 0.15);
  kapsul(g, 0.045, 0.56, SLATE(), 0, 0.38, -0.05);                               // tiang sadel
  balok(g, 0.26, 0.08, 0.4, 0.04, JOK(), 0, 0.74, -0.08);                         // sadel
  kapsul(g, 0.045, 0.84, SLATE(), 0, 0.52, 0.5);                                 // tiang setang
  kapsul(g, 0.03, 0.44, AKSEN(), 0, 0.98, 0.5, 0, Math.PI / 2);                  // setang
  gerak(g, 'setang', titik(0, 0.98, 0.5));
  const roda = new THREE.Group(); roda.position.set(0, 0.5, 0.58);
  pelatTebal(roda, 0.3, 0.07, pelat(WARNA_PELAT.langit));                        // roda gila berban tebal
  balok(roda, 0.14, 0.06, 0.06, 0.02, KARET(), 0, 0.26, 0);                       // penanda supaya putarannya terlihat
  gerak(g, 'roda', roda);
  const engkol = new THREE.Group(); engkol.position.set(0, 0.42, 0.22);
  silinder(engkol, 0.035, 0.34, KROM(), 0, 0, 0, 0, Math.PI / 2, 10);
  for (const [sx, sz] of [[-0.12, 1], [0.12, -1]] as const) {
    balok(engkol, 0.04, 0.03, 0.13, 0.01, KROM(), sx, 0, sz > 0 ? 0.065 : -0.065);
    balok(engkol, 0.1, 0.03, 0.09, 0.012, KARET(), sx * 1.1, 0, sz * 0.12 - 0.045 + 0.065);
  }
  gerak(g, 'engkol', engkol);
}

function smith(g: THREE.Group): void {
  // Power cage / squat rack prototipe: empat tiang kapsul, palang pengaman krom, palang pull-up, pelat tebal tiga warna.
  for (const px of [-0.72, 0.72]) for (const pz of [-0.66, 0.66]) {
    kapsul(g, 0.055, 2.38, SLATE(), px, 1.24, pz);
    silinder(g, 0.095, 0.06, KARET(), px, 0.03, pz, 0, 0, 16);
  }
  for (const px of [-0.72, 0.72]) {
    kapsul(g, 0.048, 1.32, SLATE(), px, 2.42, 0, Math.PI / 2);
    kapsul(g, 0.048, 1.32, SLATE(), px, 0.08, 0, Math.PI / 2);
    kapsul(g, 0.028, 1.28, KROM(), px, 0.84, 0, Math.PI / 2);                    // palang pengaman
  }
  kapsul(g, 0.048, 1.44, SLATE(), 0, 2.42, -0.66, 0, Math.PI / 2);
  kapsul(g, 0.03, 1.42, GENGGAM(), 0, 2.38, 0.66, 0, Math.PI / 2);                  // pull-up
  const bar = new THREE.Group(); bar.position.set(0, 1.3, -0.35);
  kapsul(bar, 0.026, 2.28, GENGGAM(), 0, 0, 0, 0, Math.PI / 2);
  for (const p of [{ off: 0.78, r: 0.25, t: 0.045, w: WARNA_PELAT.koral }, { off: 0.87, r: 0.23, t: 0.042, w: WARNA_PELAT.langit }, { off: 0.95, r: 0.2, t: 0.036, w: WARNA_PELAT.kuning }]) {
    const m = pelat(p.w);
    for (const sisi of [-1, 1]) pelatTebal(bar, p.r, p.t, m, sisi * p.off);
  }
  gerak(g, 'bar', bar);
}

function elips(g: THREE.Group): void {
  balok(g, 0.6, 0.1, 1.6, 0.05, SLATE(), 0, 0.05, 0);
  pelatTebal(g, 0.3, 0.08, pelat(WARNA_PELAT.nila), 0, 0.6, -0.55);               // roda gila belakang
  for (const sx of [-0.22, 0.22]) kapsul(g, 0.045, 1.2, SLATE(), sx, 0.72, 0.62);
  balok(g, 0.46, 0.26, 0.1, 0.045, PUTIH(), 0, 1.37, 0.66).rotation.x = 0.4;
  const layar = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.18), bahanLayar());
  layar.position.set(0, 1.385, 0.6); layar.rotation.set(0.4, Math.PI, 0); layar.userData.tanpaGaris = true; g.add(layar);
  for (const [sx, nama] of [[-0.18, 'K'], [0.18, 'R']] as const) {
    const pedal = new THREE.Group(); pedal.position.set(sx, 0.2, 0);
    balok(pedal, 0.14, 0.05, 0.34, 0.02, KARET(), 0, 0, 0);
    gerak(g, `pedal${nama}`, pedal);
    // Tuas berporos di bawah dan digenggam di ujung atas, setinggi dada supaya terjangkau lengan chibi.
    const gagang = new THREE.Group(); gagang.position.set(sx * 1.6, 0.5, 0.36);
    kapsul(gagang, 0.028, 0.6, SLATE(), 0, 0.3, 0);
    kapsul(gagang, 0.04, 0.12, AKSEN(), 0, 0.66, 0);
    gerak(g, `gagang${nama}`, gagang);
  }
}

/** Matras yoga dan sofa lounge berwujud perabot studio yang sama; sebagai alat mereka bisa dipakai mini-game. */
const yoga = (g: THREE.Group): void => matrasYoga(g, { jenis: 'matrasYoga', x: 0, z: 0, rot: 0, lantai: 0, warna: 0x7dd3fc });
const sofa = (g: THREE.Group): void => sofaBoucle(g);

const PEMBUAT: Record<JenisAlat, (g: THREE.Group) => void> = { treadmill, bench, rak, cable, sepeda, smith, elips, yoga, sofa };

export function buatAlat(j: JenisAlat): THREE.Group {
  const g = new THREE.Group();
  PEMBUAT[j](g);
  return g;
}
