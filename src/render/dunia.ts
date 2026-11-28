/** Membangun seluruh dunia: tanah, jalan, kota, taman, gedung gym, dan alat. */
import * as THREE from 'three';
import { ALAT } from '../data/alat';
import { buatAlat } from './alat';
import { MAMPANG } from '../data/mampang';
import { acak, bahan, datar, kotak, tekstur, toon } from './bahan';
import { buatMampang, type Mampang } from './mampang';
import type { Tabrak } from './tabrak';
import { tinggiTanah } from '../sim/lantai';
import { garis } from './garis';

export type { Tabrak };

export const BATAS = 96;
export const GYM = { x: 0, z: 0, setX: 12, setZ: 9 };
export const TAMAN = { minX: 38, maxX: 92, minZ: -44, maxZ: 12 };
export const JALAN_Z = 24;
export const JALAN_X = [-32, 32];
export { tinggiTanah };

export interface Dunia {
  scene: THREE.Scene;
  tabrak: Tabrak[];
  cahaya: THREE.DirectionalLight;
  alat: Map<string, THREE.Group>;
  mampang: Mampang;
  /** pusat.y = tinggi pijakan pemain; masuk = sudah check-in di gate Mampang */
  perbarui(t: number, pusat: THREE.Vector3, masuk: boolean, kamera: THREE.Vector3): void;
}

function langit(): THREE.Texture {
  return tekstur(8, 256, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, '#1a2270'); g.addColorStop(0.55, '#3b52b0'); g.addColorStop(0.85, '#8a9be0'); g.addColorStop(1, '#d6c4f0');
    x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  });
}

function fasad(): THREE.CanvasTexture {
  return tekstur(128, 256, (x) => {
    x.fillStyle = '#5565a8'; x.fillRect(0, 0, 128, 256);
    const r = acak(11);
    for (let j = 0; j < 16; j++) for (let i = 0; i < 6; i++) {
      const nyala = r() > 0.38;
      x.fillStyle = nyala ? (r() > 0.2 ? '#ffe08a' : '#b5ecff') : '#303c78';
      x.fillRect(8 + i * 20, 8 + j * 15, 12, 9);
    }
  });
}

function halo(warna: string): THREE.CanvasTexture {
  return tekstur(64, 64, (x) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, warna); g.addColorStop(0.35, warna + '88'); g.addColorStop(1, warna + '00');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  });
}

export function buatDunia(): Dunia {
  const scene = new THREE.Scene();
  scene.background = langit();
  scene.fog = new THREE.Fog(0x4d5db0, 60, 160);
  const tabrak: Tabrak[] = [];
  const dinamis: ((t: number) => void)[] = [];

  /* ---------- cahaya ---------- */
  scene.add(new THREE.HemisphereLight(0xb4c4ff, 0x4a3a6a, 1.25));
  const cahaya = new THREE.DirectionalLight(0xffdcae, 2.3);
  cahaya.castShadow = true;
  cahaya.shadow.mapSize.set(2048, 2048);
  const sc = cahaya.shadow.camera;
  sc.left = -32; sc.right = 32; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 120;
  cahaya.shadow.bias = -0.0004;
  scene.add(cahaya, cahaya.target);

  /* ---------- tanah ---------- */
  const rumput = tekstur(256, 256, (x) => {
    x.fillStyle = '#3fa36f'; x.fillRect(0, 0, 256, 256);
    const r = acak(5);
    for (let i = 0; i < 900; i++) {
      x.fillStyle = r() > 0.5 ? '#48b27c' : '#37935f';
      x.fillRect(r() * 256, r() * 256, 2 + r() * 3, 2 + r() * 3);
    }
  });
  rumput.wrapS = rumput.wrapT = THREE.RepeatWrapping; rumput.repeat.set(40, 40);
  scene.add(datar(BATAS * 2 + 60, BATAS * 2 + 60, toon({ map: rumput }), 0, 0, 0));

  /* ---------- jalan ---------- */
  const aspal = bahan(0x353b66);
  const trotoar = bahan(0x8190c4);
  const marka = new THREE.MeshBasicMaterial({ color: 0xffd84d });
  const jalan = (cx: number, cz: number, w: number, d: number) => {
    scene.add(datar(w + 3, d + 3, trotoar, cx, 0.02, cz));
    scene.add(datar(w, d, aspal, cx, 0.04, cz));
    const panjangX = w > d;
    const n = Math.floor((panjangX ? w : d) / 6);
    for (let i = 0; i < n; i++) {
      const o = -((panjangX ? w : d) / 2) + 3 + i * 6;
      scene.add(datar(panjangX ? 2.6 : 0.25, panjangX ? 0.25 : 2.6, marka, panjangX ? cx + o : cx, 0.06, panjangX ? cz : cz + o));
    }
  };
  jalan(0, JALAN_Z, BATAS * 2 + 10, 9);
  for (const x of JALAN_X) jalan(x, 0, 9, BATAS * 2 + 10);

  /* ---------- gedung gym ---------- */
  const lantai = tekstur(256, 192, (x) => {
    for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) {
      x.fillStyle = (i + j) % 2 ? '#d94a40' : '#cc423a'; x.fillRect(i * 32, j * 32, 32, 32);
    }
    x.strokeStyle = '#6e1f2e'; x.lineWidth = 2.5;
    for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32, 192); x.stroke(); }
    for (let j = 0; j <= 6; j++) { x.beginPath(); x.moveTo(0, j * 32); x.lineTo(256, j * 32); x.stroke(); }
  });
  scene.add(datar(GYM.setX * 2, GYM.setZ * 2, toon({ map: lantai }), 0, 0.05, 0));
  scene.add(datar(GYM.setX * 2 + 2, GYM.setZ * 2 + 2, trotoar, 0, 0.03, 0));
  const matras = bahan(0x3f6fd8);
  scene.add(datar(8, 6, matras, 7.2, 0.07, -6.2));

  const kacaM = new THREE.MeshStandardMaterial({ color: 0xa8d8ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide });
  const dindingM = bahan(0x7f98cc), pitaM = bahan(0xd9453f);
  const lisM = bahan(0xf3d27a);
  const segmen = (x0: number, z0: number, x1: number, z1: number) => {
    const w = Math.abs(x1 - x0) || 0.4, d = Math.abs(z1 - z0) || 0.4;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    kotak(scene, w, 1.1, d, dindingM, cx, 0, cz);
    kotak(scene, w + 0.04, 0.28, d + 0.04, pitaM, cx, 0.62, cz);
    const k = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, d), kacaM);
    k.position.set(cx, 1.1 + 1.2, cz); scene.add(k);
    kotak(scene, w + 0.1, 0.25, d + 0.1, lisM, cx, 3.5, cz);
    tabrak.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });
  };
  const { setX: X, setZ: Z } = GYM;
  segmen(-X, -Z, X, -Z);
  segmen(-X, -Z, -X, Z);
  segmen(X, -Z, X, Z);
  segmen(-X, Z, -2, Z);
  segmen(2, Z, X, Z);
  for (const sx of [-X, X]) for (const sz of [-Z, Z]) kotak(scene, 0.7, 3.75, 0.7, lisM, sx, 0, sz);

  // Papan neon di atas pintu
  const neon = tekstur(512, 128, (x) => {
    x.fillStyle = '#10153a'; x.fillRect(0, 0, 512, 128);
    x.font = '800 78px "Plus Jakarta Sans", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = '#ffc83d'; x.shadowBlur = 24; x.fillStyle = '#ffe9a8'; x.fillText('FTL GYM', 256, 68);
  });
  const papan = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.4, 0.3), [bahan(0x10153a), bahan(0x10153a), bahan(0x10153a), bahan(0x10153a), new THREE.MeshBasicMaterial({ map: neon }), bahan(0x10153a)]);
  papan.position.set(0, 4.9, Z + 0.2); papan.castShadow = true; scene.add(papan);
  kotak(scene, 6.7, 0.18, 1.5, lisM, 0, 3.7, Z + 0.7);

  // Lampu dalam gedung
  for (const [lx, lz] of [[-6, -3], [6, -3], [0, 4]] as const) {
    const p = new THREE.PointLight(0xffc98a, 20, 24, 1.8);
    p.position.set(lx, 3.2, lz); scene.add(p);
  }

  /* ---------- alat ---------- */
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

  /* ---------- taman ---------- */
  const tm = TAMAN;
  scene.add(datar(tm.maxX - tm.minX, tm.maxZ - tm.minZ, bahan(0x58c98a), (tm.minX + tm.maxX) / 2, 0.03, (tm.minZ + tm.maxZ) / 2));
  scene.add(datar(5, tm.maxZ - tm.minZ, bahan(0xe6d3a8), 55, 0.05, (tm.minZ + tm.maxZ) / 2));
  const kolam = new THREE.Mesh(new THREE.CircleGeometry(7, 32), toon({ color: 0x3fa2ff, emissive: 0x16407a, emissiveIntensity: 0.6 }));
  kolam.rotation.x = -Math.PI / 2; kolam.position.set(78, 0.06, -26); scene.add(kolam);
  tabrak.push({ minX: 71.5, maxX: 84.5, minZ: -32.5, maxZ: -19.5 });
  for (const bz of [-34, -4]) {
    const g = new THREE.Group();
    kotak(g, 2, 0.15, 0.6, bahan(0xc27428, 0.8), 0, 0.5, 0);
    kotak(g, 2, 0.5, 0.1, bahan(0xc27428, 0.8), 0, 0.65, -0.25);
    for (const sx of [-0.8, 0.8]) kotak(g, 0.1, 0.5, 0.5, bahan(0x242a4d), sx, 0, 0);
    g.position.set(60, 0.05, bz); scene.add(g);
    tabrak.push({ minX: 59, maxX: 61, minZ: bz - 0.3, maxZ: bz + 0.3 });
  }

  /* ---------- pohon (instancing) ---------- */
  const r = acak(21);
  const posisiPohon: [number, number][] = [];
  for (let i = 0; i < 46; i++) posisiPohon.push([tm.minX + 2 + r() * (tm.maxX - tm.minX - 4), tm.minZ + 2 + r() * (tm.maxZ - tm.minZ - 4)]);
  for (let i = -14; i <= 14; i++) { posisiPohon.push([i * 6.2 - 3, -14]); posisiPohon.push([i * 6.2 + 1, 15.5]); }
  const pohon = posisiPohon.filter(([x, z]) =>
    !(Math.abs(x - 55) < 4) && Math.hypot(x - 78, z + 26) > 9 && !(Math.abs(x) < GYM.setX + 2 && Math.abs(z) < GYM.setZ + 2)
    && !(Math.abs(x) < 9 && z > 6 && z < 20) && !(Math.abs(x - MAMPANG.x) < MAMPANG.hx + 6 && Math.abs(z - MAMPANG.z) < MAMPANG.hz + 6) && Math.abs(z - JALAN_Z) > 7 && JALAN_X.every((jx) => Math.abs(x - jx) > 7));
  const batang = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.28, 1.6, 8), bahan(0x8a5a44), pohon.length);
  const daun1 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 2.8, 8), bahan(0x3fc27a), pohon.length);
  const daun2 = new THREE.InstancedMesh(new THREE.ConeGeometry(1.1, 2.2, 8), bahan(0x66e08a), pohon.length);
  const m4 = new THREE.Matrix4();
  pohon.forEach(([x, z], i) => {
    const s = 0.8 + r() * 0.6;
    m4.compose(new THREE.Vector3(x, 0.8 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); batang.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, 2.5 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); daun1.setMatrixAt(i, m4);
    m4.compose(new THREE.Vector3(x, 4.1 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s)); daun2.setMatrixAt(i, m4);
  });
  for (const m of [batang, daun1, daun2]) { m.castShadow = true; m.receiveShadow = true; scene.add(m); }

  /* ---------- kota ---------- */
  const mFasad = toon({ map: fasad(), emissiveMap: fasad(), emissive: 0xffffff, emissiveIntensity: 0.55 });
  const atap = bahan(0xd9453f);
  for (let cx = -90; cx <= 90; cx += 15) for (let cz = -90; cz <= 90; cz += 15) {
    const jx = cx + (r() - 0.5) * 3, jz = cz + (r() - 0.5) * 3;
    if (Math.abs(jx) < 26 && Math.abs(jz) < 20) continue;
    if (Math.abs(jz - JALAN_Z) < 9 || JALAN_X.some((x) => Math.abs(jx - x) < 9)) continue;
    if (jx > tm.minX - 8 && jx < tm.maxX + 8 && jz > tm.minZ - 8 && jz < tm.maxZ + 8) continue;
    if (jx > MAMPANG.x - 28 && jx < MAMPANG.x + 28 && jz > MAMPANG.z - 30 && jz < MAMPANG.z + 22) continue;
    if (r() < 0.12) continue;
    const w = 7 + r() * 4, d = 7 + r() * 4, h = 7 + r() * 20;
    const g = new THREE.Group();
    const geo = new THREE.BoxGeometry(w, h, d);
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.round(w / 4), uv.getY(i) * Math.round(h / 4));
    const tubuh = new THREE.Mesh(geo, mFasad);
    tubuh.position.y = h / 2; tubuh.castShadow = true; tubuh.receiveShadow = true;
    g.add(tubuh);
    kotak(g, w + 0.4, 0.5, d + 0.4, atap, 0, h);
    g.position.set(jx, 0, jz); scene.add(g);
    tabrak.push({ minX: jx - w / 2, maxX: jx + w / 2, minZ: jz - d / 2, maxZ: jz + d / 2 });
  }
  (mFasad.map as THREE.Texture).wrapS = (mFasad.map as THREE.Texture).wrapT = THREE.RepeatWrapping;
  (mFasad.emissiveMap as THREE.Texture).wrapS = (mFasad.emissiveMap as THREE.Texture).wrapT = THREE.RepeatWrapping;

  /* ---------- lampu jalan ---------- */
  const hal = halo('#ffd27a'), tiang = bahan(0x2a3160, 0.6, 0.4);
  const lampu = (x: number, z: number) => {
    const g = new THREE.Group();
    kotak(g, 0.18, 4.2, 0.18, tiang);
    const bola = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
    bola.position.y = 4.4; g.add(bola);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: hal, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    sp.scale.set(4, 4, 1); sp.position.y = 4.4; g.add(sp);
    g.position.set(x, 0, z); scene.add(g);
  };
  for (let x = -88; x <= 88; x += 14) lampu(x, JALAN_Z - 6.2);
  for (const jx of JALAN_X) for (let z = -88; z <= 88; z += 14) if (Math.abs(z - JALAN_Z) > 8) lampu(jx + 6.2, z);

  /* ---------- kunang-kunang ---------- */
  const fn = 90, fPos = new Float32Array(fn * 3), fSeed: number[] = [];
  for (let i = 0; i < fn; i++) { fPos[i * 3] = (r() - 0.5) * 120; fPos[i * 3 + 1] = 0.6 + r() * 3; fPos[i * 3 + 2] = (r() - 0.5) * 120; fSeed.push(r() * 6.28); }
  const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  const kunang = new THREE.Points(fGeo, new THREE.PointsMaterial({ map: halo('#fff2a0'), size: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  scene.add(kunang);
  dinamis.push((t) => {
    for (let i = 0; i < fn; i++) fPos[i * 3 + 1] = 1.2 + Math.sin(t * 0.8 + (fSeed[i] as number)) * 0.7 + 0.8;
    fGeo.attributes.position!.needsUpdate = true;
  });

  garis(scene);

  return {
    scene, tabrak, cahaya, alat, mampang,
    perbarui(t, pusat, masuk, kamera) {
      cahaya.position.set(pusat.x - 22, 38 + pusat.y, pusat.z + 14);
      cahaya.target.position.copy(pusat);
      mampang.perbarui(t, pusat, masuk, kamera);
      for (const g of alatLantai2) g.visible = mampang.lantai2Terlihat;
      dinamis.forEach((f) => f(t));
    },
  };
}
