/**
 * Dunia = satu gedung club di atas panggung. Tidak ada kota, jalan, atau taman: pemain tidak bisa keluar
 * dan tidak bisa melihat keluar, jadi yang ada di luar gedung hanya panggung dan langit polos.
 */
import * as THREE from 'three';
import type { Club } from '../data/club';
import { tabrakDari } from '../sim/denah';
import { buatAlat } from './alat';
import { langit } from './bahan';
import { buatGedung, type Gedung3D } from './denah';
import type { Tabrak } from '../sim/tabrak';
import type { BagianAlat } from './gerakan';
import { gabungStatis } from './gabung';
import { buatRuangGanti } from './ruangGanti';
import { garis } from './garis';
import { petakanUV } from './tekstur';

export type { Tabrak };

export interface Dunia {
  scene: THREE.Scene;
  tabrak: Tabrak[];
  cahaya: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  gedung: Gedung3D;
  /** bagian bergerak tiap alat (palang, pedal, pegangan), menurut id alat */
  bagianAlat: Map<string, BagianAlat>;
  /** latar pembuat karakter; tampil hanya di mode `karakter` */
  latarGanti: THREE.Group;
  /** pusat.y = tinggi pijakan pemain; masuk = sudah check-in di gate */
  perbarui(t: number, pusat: THREE.Vector3, masuk: boolean, kamera: THREE.Vector3, segera?: boolean): void;
}

export function buatDunia(club: Club): Dunia {
  const scene = new THREE.Scene();
  scene.background = langit();
  const tabrak: Tabrak[] = [];

  // Cahaya hangat dari jendela dan langit-langit, dengan isi lembut dari lingkungan ruangan (dipasang di main.ts).
  // Angka dari prototipe pemilik (virtual_gym_3d_prototype.html).
  // Nuansa gelap FTL Mampang (2026-11-30): cahaya isi redup kebiruan dan cahaya utama lemah; suasana dibentuk lampu ruangan dan neon.
  const hemi = new THREE.HemisphereLight(0x8a96d8, 0x140f1c, 0.3);
  scene.add(hemi);
  const cahaya = new THREE.DirectionalLight(0xc8d4ff, 0.55);
  cahaya.castShadow = true;
  cahaya.shadow.mapSize.set(2048, 2048);
  const sc = cahaya.shadow.camera;
  sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 90;
  cahaya.shadow.bias = -0.0004; cahaya.shadow.normalBias = 0.02; cahaya.shadow.radius = 3.5; // tepi bayangan lembut (panduan Pebble)
  scene.add(cahaya, cahaya.target);

  const hasilTabrak = tabrakDari(club.denah);
  tabrak.push(...hasilTabrak.semua);
  const gedung = buatGedung(scene, club.denah, hasilTabrak);
  const H = club.denah.gedung.tinggiLantai;

  // Alat satu lantai digabung jadi satu grup, lalu digabung per bahan: puluhan alat jadi segelintir draw call.
  const alatBawah = new THREE.Group(), alatAtas = new THREE.Group();
  const bagianAlat = new Map<string, BagianAlat>();
  for (const a of club.alat) {
    const g = buatAlat(a.jenis);
    g.position.set(a.x, 0.05 + (a.lantai ? H : 0), a.z);
    g.rotation.y = a.rot;
    (a.lantai ? alatAtas : alatBawah).add(g);
    if (g.userData.gerak) bagianAlat.set(a.id, g.userData.gerak as BagianAlat);
  }
  gabungStatis(alatBawah); gabungStatis(alatAtas);
  scene.add(alatBawah, alatAtas);

  const latarGanti = buatRuangGanti(scene);

  petakanUV(scene);
  garis(scene);

  return {
    scene, tabrak, cahaya, hemi, gedung, latarGanti, bagianAlat,
    perbarui(t, pusat, masuk, kamera, segera) {
      cahaya.position.set(pusat.x - 14, 30 + pusat.y, pusat.z + 10);
      cahaya.target.position.copy(pusat);
      gedung.perbarui(t, pusat, masuk, kamera, segera);
      alatAtas.visible = gedung.lantai2Terlihat;
    },
  };
}
