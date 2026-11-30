/** Model 3D tiap jenis perabot di denah. Konvensi: grup ditaruh di (x, z) perabot dan diputar `rot`; asal = lantai. */
import * as THREE from 'three';
import { PALET } from '../data/palet';
import type { DefPerabot } from '../sim/denah';
import { bahan, bahanBoucle, balok, bola, cincin, geoKerikil, geoLempeng, kapsul, PEBBLE, silinder, teksturPlester } from './bahan';


/*
 * Perabot FTL Mampang dalam bahasa bentuk Pebble Studio: balok membulat, kaki kapsul, kain bouclé, lempeng pil.
 * Warna identitas Mampang (biru FTL, booth merah-krem, kayu hangat) tetap; ukuran tabrakan di data/perabot.ts tidak berubah.
 */
const ekGelap = () => bahan(0xb98a5a, 0.45, 0.04);

function tanaman(g: THREE.Group): void {
  potKeramik(g, { jenis: 'potKeramik', x: 0, z: 0, rot: 0, lantai: 0, w: 0.95, warna: 0xe9e4dc });
}

function dispenser(g: THREE.Group): void {
  balok(g, 0.42, 0.98, 0.4, 0.1, bahan(0xf3f6ff, 0.3, 0.05), 0, 0.49, 0);
  balok(g, 0.3, 0.2, 0.05, 0.03, bahan(PALET.biruMuda), 0, 0.72, 0.2);
  const galon = new THREE.MeshPhysicalMaterial({ color: 0x9dd8ff, roughness: 0.08, transparent: true, opacity: 0.7, clearcoat: 1 });
  kapsul(g, 0.17, 0.2, galon, 0, 1.2, 0);
  silinder(g, 0.08, 0.06, bahan(PALET.biru), 0, 1.0, 0, 0, 0, 12);
}

/** Bangku lobi bouclé berkaki kayu, sandaran membulat. */
function bangkuLobi(g: THREE.Group): void {
  const kain = bahanBoucle(0xa8a3b6);
  balok(g, 2.36, 0.22, 0.66, 0.1, kain, 0, 0.5, 0, 5);
  balok(g, 2.36, 0.48, 0.16, 0.08, kain, 0, 0.82, -0.27, 5);
  for (const sx of [-1.0, 1.0]) for (const sz of [-0.22, 0.22]) kapsul(g, 0.045, 0.3, ekGelap(), sx, 0.2, sz);
}

/** Meja front office: badan putih membulat, deret bilah kayu di depan, daun meja pil biru, dua layar kios, kursi bouclé di belakang. */
function mejaFo(g: THREE.Group): void {
  balok(g, 6.4, 1.04, 0.96, 0.32, bahan(PALET.putih, 0.35, 0.02), 0, 0.52, 0, 5);
  for (let i = 0; i < 40; i++) kapsul(g, 0.03, 0.82, ekGelap(), -3.0 + i * (6.0 / 39), 0.52, 0.49);
  const daun = new THREE.Mesh(geoLempeng(6.6, 1.2, 0.08, 0.5, 0.03), bahan(PALET.biru, 0.3, 0.05));
  daun.rotation.x = Math.PI / 2; daun.position.y = 1.1; daun.castShadow = true; g.add(daun);
  const kursi = bahanBoucle(0x3a4278);
  for (const x of [-1.5, 1.5]) {
    kapsul(g, 0.035, 0.12, PEBBLE.trim(), x, 1.22, -0.1);
    balok(g, 0.56, 0.36, 0.05, 0.04, new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.45, roughness: 0.2 }), x, 1.42, -0.06).rotation.x = -0.2;
    balok(g, 0.56, 0.12, 0.52, 0.06, kursi, x, 0.5, -2.4, 4);
    balok(g, 0.56, 0.5, 0.12, 0.06, kursi, x, 0.8, -2.66, 4);
    kapsul(g, 0.035, 0.3, PEBBLE.trim(), x, 0.22, -2.4);
  }
}

/** Sofa bouclé (warna dari denah). */
function sofa(g: THREE.Group, p: DefPerabot): void {
  const kain = bahanBoucle(p.warna ?? 0x8e8a9e);
  for (const [lx, lz] of [[-1.1, -0.35], [1.1, -0.35], [-1.1, 0.35], [1.1, 0.35]] as const) kapsul(g, 0.055, 0.12, ekGelap(), lx, 0.09, lz);
  balok(g, 2.55, 0.36, 1.0, 0.16, kain, 0, 0.32, 0, 5);
  for (const sx of [-0.74, 0, 0.74]) balok(g, 0.72, 0.18, 0.84, 0.09, kain, sx, 0.52, 0.05, 5);
  balok(g, 2.52, 0.56, 0.32, 0.16, kain, 0, 0.74, -0.34, 5);
  for (const ax of [-1.16, 1.16]) balok(g, 0.3, 0.44, 0.96, 0.15, kain, ax, 0.56, 0, 5);
}

/** Meja kopi kerikil kayu (dipipihkan ke ukuran 1,3 x 0,8). */
function mejaKopi(g: THREE.Group): void {
  const s = new THREE.Group(); s.scale.set(0.8, 1, 0.6); g.add(s);
  mejaKerikil(s);
}

/** Bar jus: konter kayu membulat, daun pil biru, bangku kapsul berjok bulat, botol warna-warni. */
function barJus(g: THREE.Group): void {
  balok(g, 1.3, 1.1, 5.0, 0.3, bahan(0xb77a42, 0.45, 0.04), 0, 0.55, 0, 5);
  const daun = new THREE.Mesh(geoLempeng(1.5, 5.2, 0.08, 0.6, 0.03), bahan(PALET.biru, 0.3, 0.05));
  daun.rotation.x = Math.PI / 2; daun.position.y = 1.12; daun.castShadow = true; g.add(daun);
  for (const z of [-1.9, 0, 1.9]) {
    kapsul(g, 0.04, 0.5, PEBBLE.trim(), -1.5, 0.32, z);
    bola(g, 0.24, bahanBoucle(0xf59e0b), -1.5, 0.66, z, 1, 0.38, 1, 18);
    cincin(g, 0.18, 0.025, PEBBLE.trim(), -1.5, 0.04, z);
  }
  kapsul(g, 0.04, 5.0, PEBBLE.trim(), 1.2, 1.72, 0, Math.PI / 2);
  for (const [i, c] of [0xffc83d, 0xff6a3d, 0x3dd68c, 0xa06bff, 0x3fa2ff].entries()) kapsul(g, 0.1, 0.2, bahan(c, 0.25, 0), 1.15, 1.95, -1.9 + i * 0.9);
}

function tv(g: THREE.Group, p: DefPerabot): void {
  const w = p.w ?? 2.6, h = p.h ?? 1.4;
  balok(g, w + 0.12, h + 0.12, 0.1, 0.06, PEBBLE.trim(), 0, p.y ?? 1.8, -0.02);
  const layar = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0x2a4a7a }));
  layar.position.set(0, p.y ?? 1.8, 0.04); layar.userData.tanpaGaris = true; g.add(layar);
}

/** Loker membulat berwarna dengan kisi ventilasi dan gagang kapsul. */
function lokerBaris(g: THREE.Group, p: DefPerabot): void {
  const warna = [PALET.biru, PALET.jingga, PALET.biruMuda, PALET.putih], n = p.n ?? 1, sumbuX = p.sumbu === 'x';
  for (let i = 0; i < n; i++) {
    const m = bahan(warna[(i + (sumbuX ? 1 : 0)) % 4] as number, 0.45, 0.1);
    const [x, z] = sumbuX ? [i, 0] : [0, i];
    balok(g, sumbuX ? 0.86 : 0.7, 2.0, sumbuX ? 0.7 : 0.86, 0.1, m, x, 1.0, z, 4);
    // gagang di sisi depan (menghadap ruangan): +Z untuk deret sepanjang X, +X untuk deret sepanjang Z
    if (sumbuX) kapsul(g, 0.022, 0.18, PEBBLE.krom(), x + 0.25, 1.05, z + 0.37);
    else kapsul(g, 0.022, 0.18, PEBBLE.krom(), x + 0.37, 1.05, z + 0.25);
  }
}

function bangkuLoker(g: THREE.Group): void {
  balok(g, 0.66, 0.14, 3.96, 0.07, ekGelap(), 0, 0.52, 0, 4);
  for (const dz of [-1.8, 1.8]) for (const dx of [-0.22, 0.22]) kapsul(g, 0.04, 0.32, PEBBLE.trim(), dx, 0.22, dz);
}

/** Bilik kamar mandi: sekat pil putih dan kloset membulat. */
function bilik(g: THREE.Group): void {
  balok(g, 2.0, 1.8, 0.1, 0.05, bahan(0xe8f2f0, 0.4, 0), 0.45, 0.9, 0, 3);
  kapsul(g, 0.06, 1.7, PEBBLE.trim(), 1.45, 0.9, 0);
  balok(g, 0.46, 0.4, 0.58, 0.18, bahan(0xffffff, 0.2, 0), -0.95, 0.2, -0.5, 4);
}

/** Wastafel: lemari membulat, mangkuk bulat, cermin pil di dinding. */
function wastafel(g: THREE.Group): void {
  balok(g, 1.4, 0.88, 0.6, 0.14, bahan(0xf5f1e8, 0.45, 0), 0, 0.44, 0, 4);
  bola(g, 0.22, bahan(0xffffff, 0.15, 0), 0, 0.92, 0, 1, 0.35, 0.8, 18);
  kapsul(g, 0.018, 0.12, PEBBLE.krom(), 0, 1.02, -0.22, Math.PI / 2.4);
  const cermin = new THREE.Mesh(geoLempeng(1.2, 1.0, 0.03, 0.45, 0.01), bahan(0xdfeaf5, 0.05, 0.96));
  cermin.position.set(0, 1.7, -0.36); g.add(cermin);
}

/** Cermin dinding gym bergaya pil, bingkai gelap; logam penuh dan sangat licin, jadi memantulkan ruangan. */
function cermin(g: THREE.Group, p: DefPerabot): void {
  const w = p.w ?? 2, h = p.h ?? 2, y = p.y ?? 1.5;
  const bingkai = new THREE.Mesh(geoLempeng(w + 0.2, h + 0.2, 0.06, Math.min(0.9, (h + 0.2) / 2), 0.02), PEBBLE.trim());
  bingkai.position.set(0, y, -0.02); g.add(bingkai);
  const kaca = new THREE.Mesh(geoLempeng(w, h, 0.04, Math.min(0.8, h / 2), 0.01), bahan(0x8f97a8, 0.04, 1));
  kaca.position.set(0, y, 0.03); g.add(kaca);
}

/** Booth lounge (foto lobi FTL Mampang): jok merah bouclé, sandaran krem tinggi membulat, meja kerikil putih di tengah. */
function booth(g: THREE.Group): void {
  const merah = bahanBoucle(0xa0283a), krem = bahanBoucle(0xd8cfc4), putihMeja = bahan(0xf4f4f6, 0.25, 0);
  const meja = new THREE.Mesh(geoKerikil(0.04, 0.02), putihMeja);
  meja.rotation.x = Math.PI / 2; meja.scale.set(0.5, 0.62, 1); meja.position.y = 0.76; meja.castShadow = true; g.add(meja);
  kapsul(g, 0.05, 0.64, PEBBLE.trim(), 0, 0.38, 0);
  cincin(g, 0.22, 0.03, PEBBLE.trim(), 0, 0.03, 0);
  for (const s of [-1, 1]) {
    balok(g, 1.35, 0.45, 0.55, 0.14, merah, 0, 0.225, s * 0.82, 5);
    balok(g, 1.45, 1.25, 0.18, 0.09, krem, 0, 0.625, s * 1.13, 5);
    balok(g, 1.2, 0.6, 0.12, 0.06, merah, 0, 0.8, s * 1.03, 5);
  }
}

/** Bonsai dalam bak membulat berkerikil putih. */
function bonsai(g: THREE.Group): void {
  balok(g, 0.9, 0.24, 0.9, 0.1, bahan(0x3a3c42, 0.7, 0), 0, 0.12, 0, 4);
  balok(g, 0.8, 0.03, 0.8, 0.012, bahan(0xeeeae2, 0.95, 0), 0, 0.245, 0, 2);
  const batang = bahan(0x5b3a24, 0.8, 0), daun = bahan(0x3f7d3a, 0.85, 0);
  kapsul(g, 0.05, 0.5, batang, 0.07, 0.5, 0, 0, 0.25);
  kapsul(g, 0.035, 0.38, batang, -0.12, 0.85, 0, 0, -0.6);
  for (const [x, y, z, r] of [[0.15, 0.95, 0, 0.3], [-0.28, 1.05, 0.05, 0.26], [0.02, 1.2, -0.06, 0.24], [0.3, 1.12, 0.12, 0.18]] as const) bola(g, r, daun, x, y, z, 1, 0.55, 1, 12);
}

/** Lampu kristal gantung (lubang tangga FTL Mampang): tirai untaian kristal sian yang menyala, menggantung dari plafon. */
function kristal(g: THREE.Group, p: DefPerabot): void {
  const tinggi = p.h ?? 2.6, atas = p.y ?? 3.4, r = (p.w ?? 1) / 2;
  // Di bawah ambang bloom: menyala tanpa menyilaukan.
  const nyala = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x66e6ff).multiplyScalar(1.3), toneMapped: false });
  const untai = new THREE.CylinderGeometry(0.012, 0.012, tinggi, 4);
  for (let cincin = 0; cincin < 3; cincin++) {
    const rr = r * (1 - cincin * 0.28), n = 18 - cincin * 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + cincin * 0.3, panjang = 1 - cincin * 0.12;
      const m = new THREE.Mesh(untai, nyala);
      m.scale.y = panjang; m.position.set(Math.cos(a) * rr, atas - (tinggi * panjang) / 2, Math.sin(a) * rr); m.userData.tanpaGaris = true;
      g.add(m);
    }
  }
  const tutup = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.08, r + 0.08, 0.08, 24), bahan(PALET.krom));
  tutup.position.y = atas; g.add(tutup);
}

/* ---------- Pebble Studio (map Main Studio): angka dan bentuk dari prototipe pemilik ---------- */

/** Meja resepsionis melengkung: inti gelap, bilah kayu ek berderet, daun meja putih, kios layar biru. */
function resepsionis(g: THREE.Group): void {
  const inti = new THREE.Mesh(geoLempeng(3.2, 1.05, 0.98, 0.52, 0.05), bahan(0x3b3129, 0.7, 0));
  inti.rotation.x = Math.PI / 2; inti.position.y = 0.5; inti.castShadow = inti.receiveShadow = true; g.add(inti);
  for (let i = 0; i <= 26; i++) {
    const a = Math.PI * (0.1 + (i / 26) * 0.8);
    kapsul(g, 0.036, 0.92, PEBBLE.ek(), Math.cos(a) * 1.56, 0.5, Math.sin(a) * 0.54);
  }
  const daun = new THREE.Mesh(geoLempeng(3.38, 1.2, 0.09, 0.58, 0.04), bahan(0xf8f5f0, 0.25, 0));
  daun.rotation.x = Math.PI / 2; daun.position.y = 1.04; daun.castShadow = true; g.add(daun);
  kapsul(g, 0.04, 0.16, PEBBLE.trim(), -0.5, 1.18, 0);
  const layar = balok(g, 0.46, 0.3, 0.04, 0.03, new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0x38bdf8, emissiveIntensity: 0.45, roughness: 0.2 }), -0.5, 1.35, 0.04);
  layar.rotation.x = -0.25;
}

/** Sofa bouclé membulat dengan tiga bantal duduk, sandaran, lengan, dan dua bantal hias. Depan sofa = +Z lokal. */
export function sofaBoucle(g: THREE.Group): void {
  const b = bahanBoucle(), ek = PEBBLE.ekLounge();
  for (const [lx, lz] of [[-1.05, -0.35], [1.05, -0.35], [-1.05, 0.35], [1.05, 0.35]] as const) kapsul(g, 0.055, 0.12, ek, lx, 0.09, lz);
  balok(g, 2.55, 0.36, 1.02, 0.16, b, 0, 0.32, 0, 5);
  for (const sx of [-0.74, 0, 0.74]) balok(g, 0.72, 0.18, 0.86, 0.09, b, sx, 0.52, 0.05, 5);
  balok(g, 2.52, 0.56, 0.34, 0.16, b, 0, 0.74, -0.34, 5);
  for (const ax of [-1.16, 1.16]) balok(g, 0.32, 0.44, 0.98, 0.15, b, ax, 0.56, 0, 5);
  balok(g, 0.38, 0.36, 0.16, 0.08, bahanBoucle(0xf0c4b2), -0.78, 0.76, -0.1).rotation.set(-0.22, 0.25, 0.12);
  balok(g, 0.38, 0.36, 0.16, 0.08, bahanBoucle(0xcfe2d4), 0.76, 0.76, -0.1).rotation.set(-0.2, -0.28, -0.1);
}

/** Meja kopi kerikil dari kayu ek dengan tiga kaki dan cangkir merah muda. */
function mejaKerikil(g: THREE.Object3D): void {
  const ek = PEBBLE.ekLounge();
  const atas = new THREE.Mesh(geoKerikil(0.06, 0.03), ek);
  atas.rotation.x = Math.PI / 2; atas.position.y = 0.44; atas.castShadow = atas.receiveShadow = true; g.add(atas);
  for (const [lx, lz] of [[-0.38, -0.22], [0.42, -0.18], [0.02, 0.34]] as const) {
    const kaki = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.045, 0.42, 16), ek); kaki.position.set(lx, 0.21, lz); kaki.castShadow = true; g.add(kaki);
  }
  const gelas = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.11, 16), bahan(0xfda4af, 0.25, 0)); gelas.position.set(0.22, 0.54, 0.08); gelas.castShadow = true; g.add(gelas);
}

/** Pouf silinder bouclé dengan tutup membulat dan cincin kayu di kaki. `warna` = warna kain. */
function pouf(g: THREE.Group, p: DefPerabot): void {
  const b = bahanBoucle(p.warna ?? 0xcfe2d4);
  const badan = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.34, 24), b); badan.position.y = 0.22; badan.castShadow = badan.receiveShadow = true; g.add(badan);
  bola(g, 0.36, b, 0, 0.38, 0, 1, 0.28, 1, 24);
  cincin(g, 0.34, 0.03, PEBBLE.ekLounge(), 0, 0.05, 0);
}

/** Pot keramik bulat dengan tanaman rimbun. `warna` = warna pot, `w` = skala. */
function potKeramik(g: THREE.Object3D, p: DefPerabot): void {
  const s = new THREE.Group(); s.scale.setScalar(p.w ?? 1); g.add(s);
  const pot = bahan(p.warna ?? 0xf4ede4, 0.28, 0.04);
  bola(s, 0.34, pot, 0, 0.28, 0, 1, 0.92, 1, 24);
  cincin(s, 0.24, 0.045, pot, 0, 0.54, 0);
  const tanah = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 18), bahan(0x3b2a1e, 0.95, 0)); tanah.position.y = 0.53; s.add(tanah);
  const gelap = bahan(0x2f7d57, 0.38, 0), terang = bahan(0x4ca674, 0.35, 0);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + (i % 2) * 0.22, h = 0.58 + (i % 3) * 0.22;
    const batang = kapsul(s, 0.016, h, gelap, Math.cos(a) * 0.09, 0.5 + h * 0.45, Math.sin(a) * 0.09);
    batang.rotation.set(Math.sin(a) * 0.26, 0, -Math.cos(a) * 0.26);
    const daun = bola(s, 0.2, i % 2 === 0 ? gelap : terang, Math.cos(a) * 0.28, 0.5 + h, Math.sin(a) * 0.28, 1.22, 0.22, 0.92, 14);
    daun.rotation.set(0, -a, 0.35);
  }
}

/** Bangku latihan tanpa rak (dekorasi area beban). */
function bangkuLatihan(g: THREE.Group): void {
  kapsul(g, 0.05, 1.05, PEBBLE.slate(), 0, 0.34, 0, Math.PI / 2);
  for (const lz of [-0.46, 0.46]) {
    kapsul(g, 0.045, 0.44, PEBBLE.slate(), 0, 0.045, lz, 0, Math.PI / 2);
    kapsul(g, 0.045, 0.28, PEBBLE.slate(), 0, 0.19, lz);
  }
  balok(g, 0.42, 0.14, 1.32, 0.065, PEBBLE.jok(), 0, 0.44, 0, 5);
}

/** Matras yoga: lempeng pil tipis di lantai. `warna` = warna matras. */
export function matrasYoga(g: THREE.Group, p: DefPerabot): void {
  const m = new THREE.Mesh(geoLempeng(0.82, 1.94, 0.022, 0.22, 0.01), bahan(p.warna ?? 0x7dd3fc, 0.86, 0.02));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.036; m.receiveShadow = true; g.add(m);
}

function kotakPlyo(g: THREE.Group): void { balok(g, 0.68, 0.56, 0.58, 0.09, bahan(0xe2c095, 0.58, 0), 0, 0.3, 0, 5); }

/** Bola yoga mengilap (clearcoat). `w` = jari-jari, `warna` = warna bola. */
function bolaYoga(g: THREE.Group, p: DefPerabot): void {
  const r = p.w ?? 0.35;
  bola(g, r, new THREE.MeshPhysicalMaterial({ color: p.warna ?? 0xfb7185, roughness: 0.22, clearcoat: 0.65, clearcoatRoughness: 0.18 }), 0, r + 0.02, 0, 1, 1, 1, 28);
}

/** Kettlebell: badan bulat agak pipih dan gagang setengah torus. `w` = jari-jari. */
function kettlebell(g: THREE.Group, p: DefPerabot): void {
  const r = p.w ?? 0.13;
  bola(g, r, bahan(p.warna ?? 0x38bdf8, 0.42, 0.15), 0, 0.02 + r * 0.85, 0, 1.05, 0.92, 1.05, 20);
  cincin(g, r * 0.74, r * 0.22, PEBBLE.slate(), 0, 0.02 + r * 1.55, 0, 0, 0, Math.PI);
}

/** Kolom sudut ruangan (coved corner) dari plaster; tinggi `h` (bawaan 5,5 m). */
function kolomSudut(g: THREE.Group, p: DefPerabot): void {
  const h = p.h ?? 5.5;
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, h, 24), plasterStudio()); k.position.y = h / 2; k.castShadow = k.receiveShadow = true; g.add(k);
}
/** Tiang kayu ek di dinding belakang; tinggi `h`. */
function tiangEk(g: THREE.Group, p: DefPerabot): void {
  const h = p.h ?? 5.5;
  const k = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, h, 24), PEBBLE.ek()); k.position.y = h / 2; k.castShadow = k.receiveShadow = true; g.add(k);
}
let matPlaster: THREE.MeshStandardMaterial | null = null;
/** Plaster dinding studio, dibagi dinding dan kolom supaya penggabungan per bahan tetap efektif. */
export const plasterStudio = (): THREE.MeshStandardMaterial => matPlaster ??= new THREE.MeshStandardMaterial({ map: teksturPlester(), roughness: 0.86, metalness: 0.02 });

const PEMBUAT: Record<DefPerabot['jenis'], (g: THREE.Group, p: DefPerabot) => void> = {
  tanaman, bangkuLobi, mejaFo, sofa, mejaKopi, barJus, tv, lokerBaris, bangkuLoker, bilik, wastafel, cermin, dispenser, booth, bonsai, kristal,
  resepsionis, sofaBoucle, mejaKerikil, pouf, potKeramik, bangkuLatihan, matrasYoga, kotakPlyo, bolaYoga, kettlebell, kolomSudut, tiangEk,
};

/** Bangun satu perabot ke dalam `induk` (grup lantainya). */
export function buatPerabot(induk: THREE.Object3D, p: DefPerabot): void {
  const g = new THREE.Group();
  g.position.set(p.x, 0, p.z); g.rotation.y = p.rot;
  PEMBUAT[p.jenis](g, p);
  induk.add(g);
}
