import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

import { PALET } from '../data/palet';

/**
 * Bahan PBR (sejak 2026-11-30, menggantikan toon bergradien): permukaan diterangi lingkungan ruangan dan cahaya lembut,
 * mengikuti gambar acuan pemilik. Semua bahan dunia lewat sini, jadi gaya bisa diganti di satu tempat.
 * Kekasaran dan kelogaman diambil dari tabel per warna palet; pemanggil boleh menimpanya.
 */
const SIFAT = new Map<number, { kasar: number; logam: number; env?: number }>([
  // Panduan Pebble Gym (2026-11-30): krom 0,14/0,92, besi matte 0,40/0,53, karet 0,85/0,03, plaster 0,90/0, kulit sintetis 0,48/0,08.
  [PALET.krom, { kasar: 0.14, logam: 0.92, env: 1.15 }],
  [PALET.logam, { kasar: 0.32, logam: 0.35 }],
  [PALET.baja, { kasar: 0.4, logam: 0.53 }],
  [PALET.besi, { kasar: 0.4, logam: 0.53 }],
  [PALET.plat, { kasar: 0.6, logam: 0.08 }],
  [PALET.hitam, { kasar: 0.6, logam: 0.08 }],
  [PALET.jok, { kasar: 0.48, logam: 0.08, env: 0.85 }],
  [PALET.jokHitam, { kasar: 0.48, logam: 0.08 }],
  [PALET.biru, { kasar: 0.9, logam: 0 }],
  [PALET.jingga, { kasar: 0.45, logam: 0.05 }],
  [PALET.krem, { kasar: 0.9, logam: 0 }],
  [PALET.kusen, { kasar: 0.4, logam: 0.53 }],
  [PALET.arang, { kasar: 0.55, logam: 0.3 }],
  [PALET.karet, { kasar: 0.85, logam: 0.03 }], [PALET.karetTerang, { kasar: 0.85, logam: 0.03 }], [PALET.karetGelap, { kasar: 0.85, logam: 0.03 }],
]);

const cache = new Map<string, THREE.MeshStandardMaterial>();
/** Bahan berbagi: warna (dan sifat) sama memakai satu material, supaya penggabungan per bahan tetap efektif. */
export function bahan(warna: number | string, kasar?: number, logam?: number): THREE.MeshStandardMaterial {
  const baku = typeof warna === 'number' ? SIFAT.get(warna) : undefined;
  const r = kasar ?? baku?.kasar ?? 0.78, m = logam ?? baku?.logam ?? 0;
  const k = `${String(warna)}|${r}|${m}`;
  let b = cache.get(k);
  if (!b) { b = new THREE.MeshStandardMaterial({ color: warna, roughness: r, metalness: m, envMapIntensity: baku?.env ?? 1 }); cache.set(k, b); }
  return b;
}

/** Bahan bertekstur (lantai ubin, papan): kasar seperti lantai sungguhan. Namanya dipertahankan supaya pemanggil lama tidak berubah. */
export function toon(opsi: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...opsi });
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
    // Panduan Pebble: tanpa sudut tajam. Jari-jari sampai 12 cm (paling banyak 40% sisi terkecil) dengan 2 segmen:
    // panduan menyarankan 4-5, tetapi segitiganya naik berlipat di HP; 2 segmen sudah terlihat bulat dari jarak kamera.
    const r = Math.min(0.12, Math.min(w, h, d) * 0.4);
    g = Math.max(w, h, d) > 8 || r < 0.012 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, r);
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
    g.addColorStop(0, '#0E1230'); g.addColorStop(1, '#3A2550'); // senja gelap: menyatu dengan nuansa gelap club
    x.fillStyle = g; x.fillRect(0, 0, 8, 256);
  });
}

/**
 * Matras karet gym (dari prototipe pemilik): warna arang berbintik, peta tonjolan, dan peta kekasaran, dengan garis sambungan
 * tiap petak. Satu set tekstur dibagi semua pelat lantai; pengulangannya diatur per bidang lewat `repeat`.
 */
let petaMatras: { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } | null = null;
export function matras(w: number, d: number, petak: number): THREE.MeshStandardMaterial {
  if (!petaMatras) {
    const S = 512, r = acak(7);
    const kanvas = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d') as CanvasRenderingContext2D; };
    const dc = kanvas(), bc = kanvas(), rc = kanvas();
    dc.fillStyle = '#33363e'; dc.fillRect(0, 0, S, S);
    bc.fillStyle = '#808080'; bc.fillRect(0, 0, S, S);
    rc.fillStyle = '#c4c4c4'; rc.fillRect(0, 0, S, S);
    for (let i = 0; i < 11000; i++) {
      const x = r() * S, y = r() * S, w2 = r() > 0.7 ? 3 : 2, t = r();
      const [dw, bw, rw] = t > 0.65 ? ['#41454f', '#a8a8a8', '#9e9e9e'] : t > 0.3 ? ['#2b2e35', '#606060', '#d4d4d4'] : ['#4c4f58', '#b8b8b8', '#b0b0b0'];
      dc.fillStyle = dw; dc.fillRect(x, y, w2, w2); bc.fillStyle = bw; bc.fillRect(x, y, w2, w2); rc.fillStyle = rw; rc.fillRect(x, y, w2, w2);
    }
    dc.strokeStyle = '#1b1d22'; dc.lineWidth = 7; dc.strokeRect(0, 0, S, S);
    bc.strokeStyle = '#1a1a1a'; bc.lineWidth = 8; bc.strokeRect(0, 0, S, S);
    rc.strokeStyle = '#f0f0f0'; rc.lineWidth = 7; rc.strokeRect(0, 0, S, S);
    const tex = (c: CanvasRenderingContext2D, warna: boolean): THREE.CanvasTexture => {
      const t = new THREE.CanvasTexture(c.canvas);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
      if (warna) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    petaMatras = { map: tex(dc, true), bumpMap: tex(bc, false), roughnessMap: tex(rc, false) };
  }
  const ulang = (t: THREE.CanvasTexture): THREE.CanvasTexture => { const c = t.clone(); c.repeat.set(w / petak, d / petak); c.needsUpdate = true; return c; };
  return new THREE.MeshStandardMaterial({
    map: ulang(petaMatras.map), bumpMap: ulang(petaMatras.bumpMap), roughnessMap: ulang(petaMatras.roughnessMap),
    bumpScale: 0.018, roughness: 0.85, metalness: 0.08, envMapIntensity: 0.65,
  });
}

/** Bayangan kontak lembut di bawah kaki (dari prototipe): membuat karakter terasa berdiri di lantai, murah dibanding bayangan sungguhan. */
let texKontak: THREE.CanvasTexture | null = null;
export function bayanganKontak(ukuran = 0.88): THREE.Mesh {
  texKontak ??= tekstur(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 8, 64, 64, 58);
    g.addColorStop(0, 'rgba(10,10,15,0.58)'); g.addColorStop(0.55, 'rgba(10,10,15,0.28)'); g.addColorStop(1, 'rgba(10,10,15,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  texKontak.colorSpace = THREE.NoColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ukuran, ukuran), new THREE.MeshBasicMaterial({ map: texKontak, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.userData.tanpaGaris = true; m.renderOrder = 1;
  return m;
}

/* ==========================================================================================
 * Bahasa bentuk Pebble Studio (prototipe pemilik, gymworld_new_ui_mechanic.html): balok membulat,
 * kapsul, tabung melengkung, pelat beban bertepi torus, lempeng pil, dan tekstur prosedural.
 * Fungsi di bawah menaruh benda di PUSAT-nya (seperti prototipe), berbeda dengan `kotak` yang berpijak di lantai.
 * ========================================================================================== */
const geoBulat = new Map<string, THREE.BufferGeometry>();
/** Balok membulat seperti `createRoundedBox` prototipe: jari-jari paling banyak 48% sisi terkecil. */
/** Di HP sudut bulat cukup 2 segmen: dari jarak kamera bedanya tidak terlihat, tetapi segitiganya turun sampai separuh. */
const SEGMEN_MAKS = typeof matchMedia === 'function' && matchMedia('(pointer:coarse)').matches ? 2 : 5;
export function geoBalokBulat(w: number, h: number, d: number, r = 0.08, seg = 4): THREE.BufferGeometry {
  seg = Math.min(seg, SEGMEN_MAKS);
  const k = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${r.toFixed(3)}|${seg}`;
  let g = geoBulat.get(k);
  if (!g) { g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w * 0.48, h * 0.48, d * 0.48)); geoBulat.set(k, g); }
  return g;
}
const pasang = (g: THREE.Object3D, mesh: THREE.Mesh, x: number, y: number, z: number): THREE.Mesh => {
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; g.add(mesh); return mesh;
};
export function balok(g: THREE.Object3D, w: number, h: number, d: number, r: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 4): THREE.Mesh {
  return pasang(g, new THREE.Mesh(geoBalokBulat(w, h, d, r, seg), m), x, y, z);
}

const geoKapsul = new Map<string, THREE.BufferGeometry>();
/** Kapsul tegak (sumbu Y); `rotX`/`rotZ` membaringkannya. `panjang` = bagian lurusnya, seperti CapsuleGeometry. */
export function kapsul(g: THREE.Object3D, r: number, panjang: number, m: THREE.Material, x = 0, y = 0, z = 0, rotX = 0, rotZ = 0): THREE.Mesh {
  const k = `${r.toFixed(3)}|${panjang.toFixed(3)}`;
  let geo = geoKapsul.get(k);
  if (!geo) { geo = SEGMEN_MAKS < 5 ? new THREE.CapsuleGeometry(r, panjang, 3, 8) : new THREE.CapsuleGeometry(r, panjang, 6, 12); geoKapsul.set(k, geo); }
  const mesh = pasang(g, new THREE.Mesh(geo, m), x, y, z);
  mesh.rotation.set(rotX, 0, rotZ);
  return mesh;
}

/** Tabung mengikuti kurva halus (pegangan treadmill). */
export function tabungKurva(g: THREE.Object3D, titik: [number, number, number][], r: number, m: THREE.Material): THREE.Mesh {
  const kurva = new THREE.CatmullRomCurve3(titik.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const mesh = new THREE.Mesh(SEGMEN_MAKS < 5 ? new THREE.TubeGeometry(kurva, 14, r, 8, false) : new THREE.TubeGeometry(kurva, 24, r, 12, false), m);
  mesh.castShadow = true; g.add(mesh);
  return mesh;
}

/** Bola, boleh dipipihkan (`sx`, `sy`, `sz`). */
export function bola(g: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, seg = 20): THREE.Mesh {
  const mesh = pasang(g, new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.round(seg * 0.8)), m), x, y, z);
  mesh.scale.set(sx, sy, sz);
  return mesh;
}

/** Cincin torus; `busur` < 2π untuk setengah lingkaran. Default berbaring di lantai. */
export function cincin(g: THREE.Object3D, r: number, tebal: number, m: THREE.Material, x = 0, y = 0, z = 0, rotX = Math.PI / 2, rotY = 0, busur = Math.PI * 2): THREE.Mesh {
  const mesh = pasang(g, new THREE.Mesh(new THREE.TorusGeometry(r, tebal, 10, 24, busur), m), x, y, z);
  mesh.rotation.set(rotX, rotY, 0);
  return mesh;
}

/** Pelat beban tebal: inti silinder dan ban torus di tepinya, menghadap sumbu X (dipasang pada palang mendatar). */
export function pelatTebal(g: THREE.Object3D, r: number, tube: number, m: THREE.Material, x = 0, y = 0, z = 0): void {
  const inti = pasang(g, new THREE.Mesh(new THREE.CylinderGeometry(r - tube * 0.5, r - tube * 0.5, tube * 1.8, 24), m), x, y, z);
  inti.rotation.z = Math.PI / 2;
  cincin(g, r - tube * 0.5, tube * 0.9, m, x, y, z, 0, Math.PI / 2);
}

/** Bentuk persegi panjang bersudut bulat (pil kalau jari-jarinya setengah sisi pendek). */
export function bentukPil(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape(), rr = Math.min(r, w / 2, h / 2), x = -w / 2, y = -h / 2;
  s.moveTo(x + rr, y); s.lineTo(x + w - rr, y); s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr); s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h); s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr); s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}
/** Lempeng pil ber-bevel (lantai zona, cermin, papan nama, cove plafon). Terpusat; tebal di sumbu Z. */
export function geoLempeng(w: number, h: number, tebal: number, r: number, bevel = 0.03): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(bentukPil(w, h, r), { depth: tebal, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 20 });
  g.center();
  return g;
}
/** Bentuk kerikil asimetris (meja kopi lounge). */
export function geoKerikil(tebal = 0.08, bevel = 0.035): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-0.75, -0.15);
  s.bezierCurveTo(-0.85, 0.45, -0.25, 0.72, 0.35, 0.62);
  s.bezierCurveTo(0.92, 0.52, 0.95, -0.18, 0.62, -0.52);
  s.bezierCurveTo(0.28, -0.82, -0.65, -0.68, -0.75, -0.15);
  const g = new THREE.ExtrudeGeometry(s, { depth: tebal, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 28 });
  g.center();
  return g;
}

/** Bahan menyala (garis treadmill, layar): tidak terkena tone mapping supaya tetap jenuh di ruangan gelap. */
export function nyala(warna: number, kuat = 1.6): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(warna).multiplyScalar(kuat), toneMapped: false });
}
/** Bahan berpendar ber-PBR (cove, bola lampu, halo cermin) seperti prototipe: warna dan emissive bisa digeser siang/malam. */
export function pendar(warna: number, pancar: number, kuat: number, kasar = 0.2): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: warna, emissive: pancar, emissiveIntensity: kuat, roughness: kasar });
}

/* ---------- tekstur prosedural Pebble Studio (berseed, jadi sama tiap dimuat) ---------- */
const ulang = (t: THREE.Texture, rx: number, ry: number): THREE.Texture => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };

/** Lantai karet EPDM gelap berbintik multi-warna dengan sambungan ubin. */
export function teksturKaret(rx = 7, ry = 6): THREE.Texture {
  const r = acak(31);
  return ulang(tekstur(512, 512, (x) => {
    x.fillStyle = '#2d323c'; x.fillRect(0, 0, 512, 512);
    x.strokeStyle = 'rgba(18,22,30,.32)'; x.lineWidth = 2;
    x.strokeRect(1, 1, 254, 254); x.strokeRect(257, 1, 254, 254); x.strokeRect(1, 257, 254, 254); x.strokeRect(257, 257, 254, 254);
    const warna = ['#94a3b8', '#cbd5e1', '#64748b', '#fde68a', '#7dd3fc', '#fda4af'];
    for (let i = 0; i < 4200; i++) {
      x.fillStyle = warna[Math.floor(r() * warna.length)] as string; x.globalAlpha = 0.22 + r() * 0.4;
      x.beginPath(); x.arc(r() * 512, r() * 512, 0.8 + r() * 1.4, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
  }), rx, ry);
}
/** Papan kayu ek pirang dengan serat halus dan sambungan tipis. */
export function teksturKayu(rx = 3, ry = 5): THREE.Texture {
  const r = acak(47);
  return ulang(tekstur(512, 512, (x) => {
    const n = 8, ph = 512 / n;
    for (let i = 0; i < n; i++) {
      const y = i * ph, v = 195 + Math.floor(r() * 24);
      x.fillStyle = `rgb(${v + 24},${v - 2},${v - 42})`; x.fillRect(0, y, 512, ph);
      x.strokeStyle = 'rgba(130,88,46,.14)'; x.lineWidth = 1.4;
      for (let s = 0; s < 9; s++) {
        const gy = y + r() * ph;
        x.beginPath(); x.moveTo(0, gy); x.bezierCurveTo(170, gy + (r() - 0.5) * 9, 340, gy + (r() - 0.5) * 9, 512, gy); x.stroke();
      }
      x.fillStyle = 'rgba(110,74,38,.25)'; x.fillRect(0, y, 512, 1.8); x.fillRect(((i * 181) % 410) + 50, y, 1.8, ph);
    }
  }), rx, ry);
}
/** Rumput sintetis hijau sage dengan garis putus-putus di tengah (zona fungsional). */
export function teksturRumput(rx = 2, ry = 1.5): THREE.Texture {
  const r = acak(53);
  return ulang(tekstur(512, 512, (x) => {
    x.fillStyle = '#6f967c'; x.fillRect(0, 0, 512, 512);
    const nada = ['#5e856b', '#7fa68c', '#8ab296', '#52765f'];
    x.globalAlpha = 0.45;
    for (let i = 0; i < 6000; i++) { x.fillStyle = nada[Math.floor(r() * nada.length)] as string; x.fillRect(r() * 512, r() * 512, 2, 5); }
    x.globalAlpha = 1;
    x.strokeStyle = 'rgba(255,255,255,.42)'; x.lineWidth = 4; x.setLineDash([18, 16]);
    x.beginPath(); x.moveTo(256, 20); x.lineTo(256, 492); x.stroke();
  }), rx, ry);
}
/** Dinding plaster krem bernoda lembut. */
export function teksturPlester(rx = 4, ry = 2): THREE.Texture {
  const r = acak(61);
  return ulang(tekstur(512, 512, (x) => {
    x.fillStyle = '#efe9df'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 850; i++) {
      const s = 225 + Math.floor(r() * 24);
      x.fillStyle = `rgba(${s},${s - 5},${s - 14},.09)`;
      x.beginPath(); x.arc(r() * 512, r() * 512, 12 + r() * 44, 0, Math.PI * 2); x.fill();
    }
  }), rx, ry);
}
/** Kain bouclé: butiran keriting terang dan gelap. */
export function teksturBoucle(rx = 3, ry = 3): THREE.Texture {
  const r = acak(71);
  return ulang(tekstur(256, 256, (x) => {
    x.fillStyle = '#f5efe6'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 3000; i++) {
      x.fillStyle = i % 2 === 0 ? 'rgba(218,206,192,.45)' : 'rgba(255,255,255,.65)';
      x.beginPath(); x.arc(r() * 256, r() * 256, 1.2 + r() * 1.6, 0, Math.PI * 2); x.fill();
    }
  }), rx, ry);
}
let texBoucle: THREE.Texture | null = null;
/** Bahan bouclé bersama (sofa, pouf, bantal); `warna` mewarnai teksturnya. */
export function bahanBoucle(warna = 0xffffff): THREE.MeshStandardMaterial {
  texBoucle ??= teksturBoucle();
  return new THREE.MeshStandardMaterial({ map: texBoucle, color: warna, roughness: warna === 0xffffff ? 0.94 : 0.92 });
}

/** Bahan alat dan rangka Pebble Studio (angka dari prototipe). */
export const PEBBLE = {
  slate: () => bahan(0x2a3140, 0.4, 0.52),
  putih: () => bahan(0xf4f6f9, 0.32, 0.12),
  krom: () => bahan(0xe6edf5, 0.14, 0.92),
  karet: () => bahan(0x1e222b, 0.82, 0.06),
  jok: () => bahan(0x2d3545, 0.48, 0.08),
  ek: () => bahan(0xdab484, 0.45, 0.04),
  ekLounge: () => bahan(0xd9b382, 0.44, 0),
  trim: () => bahan(0x262c3a, 0.36, 0.55),
};
