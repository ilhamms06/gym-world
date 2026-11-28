/**
 * Dunia = satu gedung club di atas panggung. Tidak ada kota, jalan, atau taman: pemain tidak bisa keluar
 * dan tidak bisa melihat keluar, jadi yang ada di luar gedung hanya panggung dan langit polos.
 */
import * as THREE from 'three';
import { ALAT } from '../data/alat';
import { MAMPANG } from '../data/mampang';
import { buatAlat } from './alat';
import { langit } from './bahan';
import { buatMampang, type Mampang } from './mampang';
import type { Tabrak } from './tabrak';
import { tinggiTanah } from '../sim/lantai';
import { garis } from './garis';

export type { Tabrak };
export { tinggiTanah };

export interface Dunia {
  scene: THREE.Scene;
  tabrak: Tabrak[];
  cahaya: THREE.DirectionalLight;
  alat: Map<string, THREE.Group>;
  mampang: Mampang;
  /** pusat.y = tinggi pijakan pemain; masuk = sudah check-in di gate */
  perbarui(t: number, pusat: THREE.Vector3, masuk: boolean, kamera: THREE.Vector3): void;
}

export function buatDunia(): Dunia {
  const scene = new THREE.Scene();
  scene.background = langit();
  const tabrak: Tabrak[] = [];

  scene.add(new THREE.HemisphereLight(0xeaf0ff, 0xb8b4e8, 1.1));
  const cahaya = new THREE.DirectionalLight(0xfff6e8, 1.8);
  cahaya.castShadow = true;
  cahaya.shadow.mapSize.set(2048, 2048);
  const sc = cahaya.shadow.camera;
  sc.left = -24; sc.right = 24; sc.top = 24; sc.bottom = -24; sc.near = 1; sc.far = 90;
  cahaya.shadow.bias = -0.0004;
  scene.add(cahaya, cahaya.target);

  const mampang = buatMampang(scene);
  tabrak.push(...mampang.tabrak);

  const alat = new Map<string, THREE.Group>();
  const alatLantai2: THREE.Group[] = [];
  for (const a of ALAT) {
    const g = buatAlat(a.jenis);
    g.position.set(a.x, 0.05 + (a.lantai ? MAMPANG.H : 0), a.z);
    if (a.lantai) alatLantai2.push(g);
    g.rotation.y = a.rot;
    scene.add(g);
    alat.set(a.id, g);
    const cos = Math.abs(Math.cos(a.rot)), sin = Math.abs(Math.sin(a.rot));
    const hx = (a.w * cos + a.d * sin) / 2, hz = (a.w * sin + a.d * cos) / 2;
    tabrak.push({ minX: a.x - hx, maxX: a.x + hx, minZ: a.z - hz, maxZ: a.z + hz, lantai: a.lantai ?? 0 });
  }

  garis(scene);

  return {
    scene, tabrak, cahaya, alat, mampang,
    perbarui(t, pusat, masuk, kamera) {
      cahaya.position.set(pusat.x - 14, 30 + pusat.y, pusat.z + 10);
      cahaya.target.position.copy(pusat);
      mampang.perbarui(t, pusat, masuk, kamera);
      for (const g of alatLantai2) g.visible = mampang.lantai2Terlihat;
    },
  };
}
