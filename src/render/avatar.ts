/** Karakter chibi prosedural dengan sendi untuk animasi jalan dan latihan. Depan = +Z. */
import * as THREE from 'three';
import type { Profil } from '../sim/profil';
import { bahan } from './bahan';

export type Pose = 'diam' | 'jalan' | 'lari' | 'angkat' | 'tarik' | 'kayuh';

export interface Avatar {
  grup: THREE.Group; badan: THREE.Group;
  kakiK: THREE.Group; kakiR: THREE.Group; lenganK: THREE.Group; lenganR: THREE.Group;
  fase: number; mata: THREE.Mesh[]; kedipT: number;
  /** bagian yang diskalakan menurut lemak dan otot */
  torso: THREE.Mesh; perut: THREE.Mesh; lenganM: THREE.Mesh[]; tanganM: THREE.Mesh[]; kakiM: THREE.Mesh[]; sepatuM: THREE.Mesh[];
}

function sendi(induk: THREE.Object3D, x: number, y: number): THREE.Group {
  const j = new THREE.Group();
  j.position.set(x, y, 0);
  induk.add(j);
  return j;
}

function bagian(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  g.add(mesh);
  return mesh;
}

export function buatAvatar(pr: Profil): Avatar {
  const { baju, celana, kulit, rambut } = pr;
  const grup = new THREE.Group();
  const badan = new THREE.Group();
  grup.add(badan);
  const mKulit = bahan(kulit, 0.6), mBaju = bahan(baju, 0.6), mCelana = bahan(celana, 0.7), mSepatu = bahan(0xf5f1e8, 0.6);

  const kakiK = sendi(badan, -0.14, 0.78), kakiR = sendi(badan, 0.14, 0.78);
  const kakiM: THREE.Mesh[] = [], sepatuM: THREE.Mesh[] = [], lenganM: THREE.Mesh[] = [], tanganM: THREE.Mesh[] = [];
  for (const k of [kakiK, kakiR]) {
    kakiM.push(bagian(k, new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), mCelana, 0, -0.33));
    sepatuM.push(bagian(k, new THREE.BoxGeometry(0.2, 0.12, 0.32), mSepatu, 0, -0.74, 0.05));
  }
  const torso = bagian(badan, new THREE.CapsuleGeometry(0.27, 0.34, 6, 12), mBaju, 0, 1.12);
  const perut = bagian(badan, new THREE.SphereGeometry(0.22, 14, 10), mBaju, 0, 0.95, 0.2);
  const lenganK = sendi(badan, -0.37, 1.34), lenganR = sendi(badan, 0.37, 1.34);
  for (const l of [lenganK, lenganR]) {
    lenganM.push(bagian(l, new THREE.CapsuleGeometry(0.08, 0.34, 4, 8), mBaju, 0, -0.2));
    tanganM.push(bagian(l, new THREE.SphereGeometry(0.09, 10, 8), mKulit, 0, -0.5));
  }
  const kepala = new THREE.Group();
  kepala.position.set(0, 1.78, 0);
  kepala.scale.setScalar(1.3);
  badan.add(kepala);
  bagian(kepala, new THREE.SphereGeometry(0.3, 20, 16), mKulit, 0, 0);
  const mRambut = bahan(rambut, 0.8);
  if (pr.gayaRambut !== 'botak') {
    const topi = bagian(kepala, new THREE.SphereGeometry(0.32, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mRambut, 0, 0.02, -0.02);
    topi.rotation.x = -0.15;
  }
  // Jambul runcing: gaya kartun, sekaligus penanda siluet yang mudah dikenali dari jauh.
  const spike = (x: number, y: number, z: number, rx: number, rz: number, h: number) => {
    const c = bagian(kepala, new THREE.ConeGeometry(0.1, h, 6), mRambut, x, y, z);
    c.rotation.set(rx, 0, rz);
  };
  if (pr.gayaRambut === 'jambul') {
    spike(0, 0.36, 0.02, -0.5, 0, 0.34); spike(-0.17, 0.3, -0.04, -0.3, 0.7, 0.3); spike(0.17, 0.3, -0.04, -0.3, -0.7, 0.3);
    spike(-0.08, 0.3, -0.18, -1.0, 0.3, 0.32); spike(0.1, 0.3, -0.18, -1.0, -0.3, 0.3);
  }
  const mata: THREE.Mesh[] = [];
  const mMata = new THREE.MeshBasicMaterial({ color: 0x20172a });
  for (const sx of [-0.1, 0.1]) {
    const m = bagian(kepala, new THREE.SphereGeometry(0.06, 10, 8), mMata, sx * 1.05, 0.0, 0.26);
    m.scale.set(1, 1.3, 0.6); m.castShadow = false;
    const kilau = bagian(kepala, new THREE.SphereGeometry(0.02, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), sx * 1.05 + 0.02, 0.04, 0.3);
    kilau.castShadow = false;
    const alis = bagian(kepala, new THREE.BoxGeometry(0.12, 0.03, 0.03), mRambut, sx * 1.05, 0.13, 0.28);
    alis.rotation.z = sx * -0.35;
    mata.push(m);
  }
  grup.traverse((o) => { o.castShadow = true; });
  return { grup, badan, kakiK, kakiR, lenganK, lenganR, fase: 0, mata, kedipT: 2, torso, perut, lenganM, tanganM, kakiM, sepatuM };
}

/** Bentuk tubuh dari komposisi 0..1. Dipanggil tiap bingkai dengan nilai yang sudah dihaluskan. */
export function terapkanTubuh(a: Avatar, lemak: number, otot: number): void {
  const lebar = 0.7 + lemak * 0.7 + otot * 0.3;
  const dalam = 0.75 + lemak * 0.7 + otot * 0.1;
  a.torso.scale.set(lebar, 1 + otot * 0.08, dalam);
  const pb = Math.max(0.001, (lemak - 0.3) * 1.1); // perut baru tampak setelah lemak lewat batas
  a.perut.scale.set(pb * 1.1, pb * 0.9, pb);
  a.perut.position.z = 0.16 + dalam * 0.04 + pb * 0.1;
  const lengan = 0.6 + lemak * 0.5 + otot * 0.9;
  const kaki = 0.72 + lemak * 0.55 + otot * 0.35;
  const sx = 0.27 * lebar + 0.08 * lengan + 0.02;
  a.lenganK.position.x = -sx; a.lenganR.position.x = sx;
  for (const m of a.lenganM) m.scale.set(lengan, 1, lengan);
  for (const m of a.tanganM) m.scale.setScalar(0.8 + lengan * 0.2);
  const kx = 0.06 + 0.08 * kaki;
  a.kakiK.position.x = -kx; a.kakiR.position.x = kx;
  for (const m of a.kakiM) m.scale.set(kaki, 1, kaki);
  for (const m of a.sepatuM) m.scale.set(0.7 + kaki * 0.3, 1, 0.7 + kaki * 0.3);
}

/** kec 0..1 = seberapa cepat ayunan. Dipanggil tiap bingkai. */
export function animasiAvatar(a: Avatar, dt: number, kec: number, pose: Pose, waktu: number): void {
  const laju = pose === 'lari' ? 11 : pose === 'jalan' ? 8 : pose === 'kayuh' ? 7 : pose === 'angkat' ? 4.5 : pose === 'tarik' ? 4 : 2;
  a.fase += dt * laju * Math.max(kec, pose === 'diam' ? 0.2 : 0.6);
  const s = Math.sin(a.fase), c = Math.cos(a.fase);
  let kk = 0, kr = 0, lk = 0, lr = 0, naik = 0, miring = 0;

  if (pose === 'jalan' || pose === 'lari') {
    const amp = pose === 'lari' ? 1.0 : 0.7;
    kk = s * amp; kr = -s * amp; lk = -s * amp * 0.9; lr = s * amp * 0.9;
    naik = Math.abs(c) * (pose === 'lari' ? 0.08 : 0.04);
    miring = pose === 'lari' ? 0.12 : 0.04;
  } else if (pose === 'kayuh') {
    kk = s * 0.9; kr = -s * 0.9; lk = -1.0; lr = -1.0; miring = 0.18;
  } else if (pose === 'angkat') {
    lk = -1.3 + s * 0.9; lr = -1.3 + s * 0.9; naik = Math.max(0, s) * 0.03;
  } else if (pose === 'tarik') {
    lk = -3.0; lr = -3.0; naik = 1.2 + s * 0.3; kk = 0.3; kr = 0.3;
  } else {
    // napas pelan saat diam
    naik = Math.sin(waktu * 2.2) * 0.012;
    lk = Math.sin(waktu * 2.2) * 0.05; lr = -lk;
  }
  const lerp = (x: number, y: number) => x + (y - x) * Math.min(1, dt * 14);
  a.kakiK.rotation.x = lerp(a.kakiK.rotation.x, kk);
  a.kakiR.rotation.x = lerp(a.kakiR.rotation.x, kr);
  a.lenganK.rotation.x = lerp(a.lenganK.rotation.x, lk);
  a.lenganR.rotation.x = lerp(a.lenganR.rotation.x, lr);
  a.badan.position.y = lerp(a.badan.position.y, naik);
  a.badan.rotation.x = lerp(a.badan.rotation.x, miring);

  a.kedipT -= dt;
  const tutup = a.kedipT < 0.12 && a.kedipT > 0;
  if (a.kedipT <= 0) a.kedipT = 2.2 + ((waktu * 7) % 2.5);
  for (const m of a.mata) m.scale.y = tutup ? 0.15 : 1.3;
}
