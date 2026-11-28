/** Gedung FTL Mampang: 2 lantai. Lantai 1 = lobi, gate Face ID, lounge, loker, kamar mandi. Lantai 2 = alat gym. */
import * as THREE from 'three';
import { GERBANG, KIOSK, MAMPANG, NPC, TANGGA, type DefNpc } from '../data/mampang';
import { css, PALET } from '../data/palet';
import { dalamMampang, lantaiDari } from '../sim/lantai';
import { animasiAvatar, buatAvatar, terapkanTubuh, type Avatar } from './avatar';
import { bahan, datar, kotak, silinder, tekstur, toon } from './bahan';
import type { Tabrak } from './tabrak';

const { x: CX, z: CZ, hx: HX, hz: HZ, H } = MAMPANG;

export interface Interaksi { id: string; jenis: 'npc' | 'gerbang'; x: number; z: number; radius: number; label: string; npc?: DefNpc }

export interface Mampang {
  tabrak: Tabrak[];
  interaksi: Interaksi[];
  lantai2Terlihat: boolean;
  perbarui(t: number, pos: THREE.Vector3, masuk: boolean, kamera: THREE.Vector3): void;
}

function papan(teks: string, w: number, h: number, latar: string, tulis: string, px = 64): THREE.CanvasTexture {
  return tekstur(Math.round(w * 128), Math.round(h * 128), (x) => {
    x.fillStyle = latar; x.fillRect(0, 0, w * 128, h * 128);
    x.font = `800 ${px}px "Plus Jakarta Sans", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = tulis; x.shadowBlur = 14; x.fillStyle = tulis; x.fillText(teks, (w * 128) / 2, (h * 128) / 2 + 3);
  });
}

function ubin(w: number, d: number, a: string, b: string, garisW: string, petak: number): THREE.Texture {
  const t = tekstur(64, 64, (x) => {
    x.fillStyle = a; x.fillRect(0, 0, 64, 64);
    x.fillStyle = b; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32);
    x.strokeStyle = garisW; x.lineWidth = 2; x.strokeRect(0, 0, 64, 64);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / (petak * 2), d / (petak * 2));
  t.magFilter = THREE.NearestFilter;
  return t;
}

export function buatMampang(scene: THREE.Scene): Mampang {
  const tabrak: Tabrak[] = [];
  const akar = new THREE.Group(); akar.position.set(CX, 0, CZ);
  const g2 = new THREE.Group(); g2.position.set(CX, 0, CZ);
  const atap = new THREE.Group(); atap.position.set(CX, 0, CZ);
  scene.add(akar, g2, atap);

  const tb = (x0: number, z0: number, x1: number, z1: number, lantai?: 0 | 1): Tabrak => {
    const t: Tabrak = { minX: CX + Math.min(x0, x1), maxX: CX + Math.max(x0, x1), minZ: CZ + Math.min(z0, z1), maxZ: CZ + Math.max(z0, z1) };
    if (lantai !== undefined) t.lantai = lantai;
    tabrak.push(t);
    return t;
  };

  const kaca = new THREE.MeshStandardMaterial({ color: 0xa8d8ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide });
  const putih = bahan(PALET.putih), biru = bahan(PALET.biru), list = bahan(PALET.biruMuda), dinding = bahan(PALET.biruPucat), gelap = bahan(PALET.arang), logam = bahan(PALET.logam);

  /* ---------- tanah dan lantai ---------- */
  // Panggung: gedung berdiri di atas lempengan; di luarnya hanya langit. Lebih lebar di depan, tempat pemain berdiri saat membuat karakter.
  kotak(scene, HX * 2 + 16, 1.0, HZ * 2 + 24, bahan(0xdcd2f2), CX, -1.0, CZ + 6);
  kotak(scene, HX * 2 + 16.3, 0.18, HZ * 2 + 24.3, biru, CX, -0.2, CZ + 6);
  // Kaca jendela bercat: tidak tembus pandang, jadi dari dalam tidak ada yang terlihat di luar gedung.
  const texKaca = tekstur(64, 128, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, css(PALET.biruPucat)); g.addColorStop(1, '#F4F8FF');
    x.fillStyle = g; x.fillRect(0, 0, 64, 128);
    x.fillStyle = css(PALET.biru); x.fillRect(10, 0, 26, 128);
    x.fillStyle = css(PALET.biruTua); x.fillRect(10, 0, 3, 128); x.fillRect(33, 0, 3, 128);
    x.fillStyle = 'rgba(255,255,255,.3)'; x.fillRect(16, 0, 5, 128);
  });
  texKaca.wrapS = THREE.RepeatWrapping;
  const jendela = new THREE.MeshBasicMaterial({ map: texKaca });
  /** Kotak kaca dengan pola bingkai yang berulang tiap ±1,5 m, supaya terbaca sebagai deretan jendela. */
  const kaleng = (w: number, h: number, d: number): THREE.BoxGeometry => {
    const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv as THREE.BufferAttribute;
    const n = Math.max(1, Math.round(Math.max(w, d) / 1.5));
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    return g;
  };
  akar.add(datar(30, 8, toon({ map: ubin(30, 8, '#C9D8F8', '#B3C6F0', '#8FA8DC', 1.5) }), 0, 0.06, 8));
  akar.add(datar(22, 16, toon({ map: ubin(22, 16, '#3C5BC0', '#4A6AD0', '#2A44A0', 1.5) }), 4, 0.06, -4));
  akar.add(datar(8, 9, toon({ map: ubin(8, 9, '#6fa8e8', '#8fc0f2', '#4a7fc0', 1) }), -11, 0.06, -7.5));
  akar.add(datar(8, 7, toon({ map: ubin(8, 7, '#BFD4FF', '#D8E4FF', '#8FB0EE', 1) }), -11, 0.06, 0.5));

  /* ---------- dinding luar, dua lantai ---------- */
  // Tembok yang membelakangi kamera saat pemain di dalam gedung disembunyikan, supaya tampilan tidak terhalang.
  const tembok: { gs: THREE.Group[]; sumbu: 'x' | 'z'; nilai: number; tanda: 1 | -1; k: number }[] = [];
  const luar = (x0: number, z0: number, x1: number, z1: number, sumbu: 'x' | 'z', tanda: 1 | -1) => {
    const w = Math.abs(x1 - x0) || 0.4, d = Math.abs(z1 - z0) || 0.4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    // Tiap tembok berporos di kakinya, jadi bisa turun ke lantai (skala Y) saat membelakangi kamera.
    const ga = new THREE.Group(), gb = new THREE.Group();
    akar.add(ga); g2.add(gb); gb.position.y = H;
    for (const g of [ga, gb]) {
      kotak(g, w, 1.0, d, biru, cx, 0, cz);
      kotak(g, w + 0.04, 0.2, d + 0.04, list, cx, 1.0, cz);
      const k = new THREE.Mesh(kaleng(w, H - 1.5, d), jendela);
      k.position.set(cx, 1.2 + (H - 1.5) / 2, cz); k.userData.tanpaGaris = true; g.add(k);
      kotak(g, w + 0.1, 0.3, d + 0.1, putih, cx, H - 0.3, cz);
    }
    tembok.push({ gs: [ga, gb], sumbu, nilai: (sumbu === 'z' ? CZ + z0 : CX + x0), tanda, k: 1 });
    tb(x0, z0, x1, z1);
  };
  luar(-HX, -HZ, HX, -HZ, 'z', -1); luar(-HX, -HZ, -HX, HZ, 'x', -1); luar(HX, -HZ, HX, HZ, 'x', 1);
  luar(-HX, HZ, -MAMPANG.pintu, HZ, 'z', 1); luar(MAMPANG.pintu, HZ, HX, HZ, 'z', 1);
  for (const sx of [-HX, HX]) for (const sz of [-HZ, HZ]) { kotak(akar, 0.8, 2 * H, 0.8, putih, sx, 0, sz); }
  // di atas pintu: kanopi dan papan neon
  const gPintu = new THREE.Group(); akar.add(gPintu);
  kotak(gPintu, MAMPANG.pintu * 2, H - 2.8, 0.4, putih, 0, 2.8, HZ);
  kotak(gPintu, MAMPANG.pintu * 2 + 1.2, 0.2, 1.8, list, 0, 3.0, HZ + 0.9);
  // Pintu depan tertutup: pemain tidak bisa keluar.
  const daun = new THREE.Mesh(kaleng(MAMPANG.pintu * 2, 2.6, 0.15), jendela);
  daun.position.set(0, 1.3, HZ); daun.userData.tanpaGaris = true; gPintu.add(daun);
  kotak(gPintu, 0.14, 2.7, 0.22, biru, 0, 0, HZ);
  kotak(gPintu, MAMPANG.pintu * 2, 0.25, 0.22, biru, 0, 0, HZ);
  tb(-MAMPANG.pintu, HZ - 0.2, MAMPANG.pintu, HZ + 0.1);
  tembok.push({ gs: [gPintu], sumbu: 'z', nilai: CZ + HZ, tanda: 1, k: 1 });
  const neon = papan('FTL MAMPANG', 4, 0.9, '#10153a', '#cfe0ff', 52);
  const kotakNeon = new THREE.Mesh(new THREE.BoxGeometry(8, 1.5, 0.3), [gelap, gelap, gelap, gelap, new THREE.MeshBasicMaterial({ map: neon }), gelap]);
  kotakNeon.position.set(0, 2 * H + 0.95, HZ + 0.1); kotakNeon.castShadow = true; atap.add(kotakNeon);

  /* ---------- atap ---------- */
  kotak(atap, HX * 2 + 1, 0.4, HZ * 2 + 1, putih, 0, 2 * H, 0);
  kotak(atap, HX * 2 + 1.4, 0.5, 0.3, biru, 0, 2 * H + 0.4, HZ + 0.5);
  kotak(atap, HX * 2 + 1.4, 0.5, 0.3, biru, 0, 2 * H + 0.4, -HZ - 0.5);
  for (const sx of [-HX - 0.5, HX + 0.5]) kotak(atap, 0.3, 0.5, HZ * 2 + 1, biru, sx, 2 * H + 0.4, 0);
  for (const [x, z] of [[-8, -6], [-4, -6]] as const) { kotak(atap, 2.2, 1.1, 1.6, logam, x, 2 * H + 0.4, z); silinder(atap, 0.5, 0.1, gelap, x, 2 * H + 1.55, z); }
  silinder(atap, 1.2, 2.2, bahan(0xa0663c), 9, 2 * H + 1.5, -6, 0, 0, 14);

  /* ---------- lantai 2: pelat dengan lubang tangga ---------- */
  const pelat = (x0: number, z0: number, x1: number, z1: number) => {
    const w = x1 - x0, d = z1 - z0;
    const m = kotak(g2, w, 0.3, d, bahan(PALET.arang), (x0 + x1) / 2, H - 0.3, (z0 + z1) / 2);
    m.castShadow = false;
    g2.add(datar(w, d, toon({ map: ubin(w, d, css(PALET.karet), css(PALET.karetTerang), css(PALET.karetGelap), 1.5) }), (x0 + x1) / 2, H + 0.01, (z0 + z1) / 2));
  };
  pelat(-HX, -HZ, TANGGA.x0, HZ);
  pelat(TANGGA.x0, TANGGA.z1, HX, HZ);
  pelat(TANGGA.x1, -HZ, HX, TANGGA.z1);
  g2.add(datar(7, 3, bahan(PALET.biru), -9.5, H + 0.03, -10.4));          // matras peregangan
  // garis lintasan putih seperti di lantai karet aslinya
  const lintasan = tekstur(256, 512, (x) => {
    x.fillStyle = 'rgba(0,0,0,0)'; x.clearRect(0, 0, 256, 512);
    x.fillStyle = css(PALET.putih);
    x.fillRect(0, 0, 10, 512); x.fillRect(246, 0, 10, 512);
    for (let j = 0; j < 12; j++) { const w = 70 + (j % 3) * 40; x.fillRect(0, 20 + j * 42, w, 9); x.fillRect(256 - w, 32 + j * 42, w, 9); }
  });
  const jalurLari = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 9), new THREE.MeshBasicMaterial({ map: lintasan, transparent: true, opacity: 0.9, depthWrite: false }));
  jalurLari.rotation.x = -Math.PI / 2; jalurLari.rotation.z = Math.PI / 2; jalurLari.position.set(7.5, H + 0.02, 2.5); g2.add(jalurLari);
  const cermin = new THREE.Mesh(new THREE.BoxGeometry(12, 2.2, 0.08), new THREE.MeshBasicMaterial({ color: 0x6f8fe0 }));
  cermin.position.set(0, H + 1.6, -HZ + 0.25); g2.add(cermin);
  // Papan LED bertitik di bawah balok atas, seperti di foto
  const led = (teks: string, w: number): THREE.Mesh => {
    const tex = tekstur(Math.round(w * 64), 40, (x) => {
      x.fillStyle = '#0b0e1a'; x.fillRect(0, 0, w * 64, 40);
      x.font = '800 24px "Plus Jakarta Sans", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillStyle = css(PALET.biruPucat); x.fillText(teks, (w * 64) / 2, 21);
      x.fillStyle = '#0b0e1a';
      for (let a = 0; a < w * 64; a += 3) x.fillRect(a, 0, 1, 40);
      for (let b = 0; b < 40; b += 3) x.fillRect(0, b, w * 64, 1);
    });
    return new THREE.Mesh(new THREE.PlaneGeometry(w, 0.62), new THREE.MeshBasicMaterial({ map: tex }));
  };
  const ledUtara = led('RUN THE DAY BEFORE IT RUNS YOU', 16); ledUtara.position.set(2, H + 2.95, -HZ + 0.25); g2.add(ledUtara);
  const ledBarat = led('NO PAIN NO GAIN', 11); ledBarat.rotation.y = Math.PI / 2; ledBarat.position.set(-HX + 0.25, H + 2.95, 0); g2.add(ledBarat);
  tb(TANGGA.x0 - 0.2, TANGGA.z0, TANGGA.x0, TANGGA.z1, 1); // pagar sisi bawah tangga, hanya untuk yang di lantai 2

  /* ---------- tangga ---------- */
  const n = 19, lebarAnak = (TANGGA.x1 - TANGGA.x0) / n, tinggiAnak = H / n;
  for (let i = 0; i < n; i++) {
    kotak(akar, lebarAnak, (i + 1) * tinggiAnak, TANGGA.z1 - TANGGA.z0, i % 2 ? putih : bahan(PALET.biruPucat), TANGGA.x0 + (i + 0.5) * lebarAnak, 0, (TANGGA.z0 + TANGGA.z1) / 2);
  }
  const miring = Math.atan2(H, TANGGA.x1 - TANGGA.x0), panjangRel = Math.hypot(TANGGA.x1 - TANGGA.x0, H);
  const rel = kotak(akar, panjangRel, 0.08, 0.08, list, (TANGGA.x0 + TANGGA.x1) / 2, H / 2 + 1.0, TANGGA.z1 + 0.05);
  rel.rotation.z = miring;
  for (const f of [0.1, 0.35, 0.6, 0.85]) kotak(akar, 0.07, 1.0, 0.07, list, TANGGA.x0 + f * (TANGGA.x1 - TANGGA.x0), f * H, TANGGA.z1 + 0.05);
  tb(TANGGA.x0, TANGGA.z1 + 0.15, TANGGA.x1, TANGGA.z1 - 0.1); // pagar sisi selatan, semua lantai

  /* ---------- sekat lobi dan gate ---------- */
  const sekat = (x0: number, z0: number, x1: number, z1: number, tinggi: number, lantai?: 0 | 1) => {
    const w = Math.abs(x1 - x0) || 0.3, d = Math.abs(z1 - z0) || 0.3, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    kotak(akar, w, tinggi, d, dinding, cx, 0, cz);
    kotak(akar, w + 0.04, 0.12, d + 0.04, biru, cx, tinggi, cz);
    tb(x0, z0, x1, z1, lantai);
  };
  const sekatKaca = (x0: number, x1: number) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    kotak(akar, w, 1.0, 0.3, dinding, cx, 0, GERBANG.z);
    const k = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 0.2), kaca); k.position.set(cx, 1.7, GERBANG.z); akar.add(k);
    kotak(akar, w + 0.04, 0.12, 0.34, biru, cx, 2.4, GERBANG.z);
    tb(x0, GERBANG.z - 0.15, x1, GERBANG.z + 0.15);
  };
  sekatKaca(-HX, -1.2); sekatKaca(1.2, HX);
  const tiang = (x: number) => { kotak(akar, 0.4, 1.0, 1.2, gelap, x, 0, GERBANG.z); kotak(akar, 0.3, 0.08, 1.0, new THREE.MeshBasicMaterial({ color: 0x66ffcc }), x, 1.0, GERBANG.z); };
  tiang(-1.0); tiang(1.0);
  const laser = new THREE.Mesh(new THREE.PlaneGeometry(GERBANG.setengah * 2 - 0.2, 1.0), new THREE.MeshBasicMaterial({ color: 0xff6a6a, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  laser.position.set(0, 0.6, GERBANG.z); akar.add(laser);
  const gerbang = tb(-GERBANG.setengah, GERBANG.z - 0.2, GERBANG.setengah, GERBANG.z + 0.2);
  const tandaGerbang = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.7), new THREE.MeshBasicMaterial({ map: papan('FACE ID CHECK-IN', 4, 0.8, '#10153a', '#66ffcc', 40) }));
  tandaGerbang.position.set(0, 2.7, GERBANG.z + 0.2); akar.add(tandaGerbang);

  // kios Face ID: layar menyala, berganti centang setelah check-in
  const texWajah = tekstur(128, 160, (x) => {
    x.fillStyle = '#0d2a3a'; x.fillRect(0, 0, 128, 160);
    x.strokeStyle = '#66ffcc'; x.lineWidth = 5;
    for (const [a, b, c, d] of [[20, 40, 20, 20], [20, 20, 40, 20], [108, 40, 108, 20], [108, 20, 88, 20], [20, 100, 20, 120], [20, 120, 40, 120], [108, 100, 108, 120], [108, 120, 88, 120]] as const) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); }
    x.beginPath(); x.ellipse(64, 70, 22, 28, 0, 0, 7); x.stroke();
    x.fillStyle = '#66ffcc'; x.font = '700 16px Arial'; x.textAlign = 'center'; x.fillText('FACE ID', 64, 148);
  });
  const texOk = tekstur(128, 160, (x) => {
    x.fillStyle = '#0d3a22'; x.fillRect(0, 0, 128, 160);
    x.strokeStyle = '#7dff9a'; x.lineWidth = 12; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(34, 76); x.lineTo(56, 98); x.lineTo(96, 52); x.stroke();
    x.fillStyle = '#7dff9a'; x.font = '700 16px Arial'; x.textAlign = 'center'; x.fillText('SILAKAN MASUK', 64, 148);
  });
  kotak(akar, 0.4, 1.1, 0.4, gelap, KIOSK.x, 0, KIOSK.z);
  const bodiKios = kotak(akar, 0.5, 0.65, 0.12, bahan(0x14172b), KIOSK.x, 1.1, KIOSK.z);
  bodiKios.rotation.x = -0.3;
  const layarKios = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshBasicMaterial({ map: texWajah }));
  layarKios.position.set(KIOSK.x, 1.43, KIOSK.z + 0.07); layarKios.rotation.x = -0.3; akar.add(layarKios);
  tb(KIOSK.x - 0.2, KIOSK.z - 0.2, KIOSK.x + 0.2, KIOSK.z + 0.2);

  /* ---------- meja front office ---------- */
  kotak(akar, 6.4, 1.1, 1.0, putih, -8, 0, 7.6);
  kotak(akar, 6.6, 0.1, 1.2, biru, -8, 1.1, 7.6);
  kotak(akar, 6.0, 0.5, 0.08, list, -8, 0.3, 8.14);
  tb(-11.2, 7.1, -4.8, 8.1);
  for (const x of [-9.5, -6.5]) {
    kotak(akar, 0.55, 0.35, 0.06, gelap, x, 1.25, 7.5);
    kotak(akar, 0.14, 0.2, 0.14, gelap, x, 1.2, 7.55);
    kotak(akar, 0.55, 0.1, 0.5, bahan(0x3a4278), x, 0.45, 5.2); kotak(akar, 0.55, 0.5, 0.1, bahan(0x3a4278), x, 0.55, 4.95);
  }
  const spanduk = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshBasicMaterial({ map: papan('RESEPSIONIS', 6, 1.1, css(PALET.biru), '#ffffff', 56) }));
  spanduk.position.set(-8, 2.0, GERBANG.z + 0.2); akar.add(spanduk);

  // dekor lobi
  const tanaman = (g: THREE.Object3D, x: number, z: number, y = 0) => {
    silinder(g, 0.28, 0.5, bahan(0xc2693c), x, y + 0.25, z, 0, 0, 10);
    for (const [dx, dy, r] of [[0, 0.85, 0.38], [0.18, 1.15, 0.3], [-0.16, 1.2, 0.27]] as const) {
      const d = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bahan(0x3fc27a)); d.position.set(x + dx, y + dy, z); d.castShadow = true; g.add(d);
    }
  };
  tanaman(akar, -13.5, 10.6); tanaman(akar, 13.5, 10.6); tanaman(akar, 13.5, 5.6); tanaman(akar, -5.8, 2.8); tanaman(akar, 13.8, 2.8); tanaman(akar, -5.8, -10.6);
  for (const x of [8, 11.6]) {
    kotak(akar, 2.4, 0.15, 0.7, bahan(0xc27428), x, 0.5, 9.8); kotak(akar, 2.4, 0.5, 0.1, bahan(0xc27428), x, 0.65, 9.5);
    for (const sx of [-1.0, 1.0]) kotak(akar, 0.1, 0.5, 0.5, gelap, x + sx, 0, 9.8);
    tb(x - 1.2, 9.45, x + 1.2, 10.15);
  }

  /* ---------- lounge ---------- */
  akar.add(datar(8, 5.4, bahan(PALET.biruMuda), 3.2, 0.08, -4.2));
  const sofa = (x: number, z: number, rot: number, warna: number) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; akar.add(g);
    const m = bahan(warna);
    kotak(g, 2.6, 0.45, 1.0, m, 0, 0, 0); kotak(g, 2.6, 0.55, 0.25, m, 0, 0.45, -0.4);
    for (const sx of [-1.3, 1.3]) kotak(g, 0.2, 0.7, 1.0, m, sx, 0, 0);
    tb(x - 1.4, z - 0.55, x + 1.4, z + 0.55);
  };
  const meja = (x: number, z: number) => { kotak(akar, 1.3, 0.1, 0.8, bahan(0xb77a42), x, 0.45, z); for (const [dx, dz] of [[-0.5, -0.3], [0.5, -0.3], [-0.5, 0.3], [0.5, 0.3]] as const) kotak(akar, 0.08, 0.45, 0.08, gelap, x + dx, 0, z + dz); tb(x - 0.65, z - 0.4, x + 0.65, z + 0.4); };
  for (const x of [-0.2, 6.4]) { sofa(x, -6.8, 0, 0x3a9be8); meja(x, -4.6); sofa(x, -2.4, Math.PI, 0xff6a3d); }
  kotak(akar, 1.3, 1.1, 5.0, bahan(0xb77a42), 13.5, 0, -3.5); kotak(akar, 1.5, 0.1, 5.2, biru, 13.5, 1.1, -3.5);
  tb(12.85, -6.0, 14.2, -1.0);
  for (const z of [-5.4, -3.5, -1.6]) silinder(akar, 0.25, 0.6, bahan(PALET.jingga), 12.0, 0.3, z, 0, 0, 12);
  kotak(akar, 0.1, 0.1, 5.0, gelap, 14.7, 1.7, -3.5);
  for (const [i, c] of [0xffc83d, 0xff6a3d, 0x3dd68c, 0xa06bff, 0x3fa2ff].entries()) silinder(akar, 0.11, 0.4, bahan(c), 14.65, 1.95, -5.4 + i * 0.9, 0, 0, 8);
  const tv = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 0.1), new THREE.MeshBasicMaterial({ color: 0x2a4a7a }));
  tv.position.set(7.5, 1.8, GERBANG.z - 0.25); akar.add(tv);
  const tandaLounge = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.55), new THREE.MeshBasicMaterial({ map: papan('LOUNGE', 3, 0.6, '#10153a', '#ffc83d', 40) }));
  tandaLounge.position.set(2.5, 2.2, GERBANG.z - 0.2); tandaLounge.rotation.y = Math.PI; akar.add(tandaLounge);

  /* ---------- loker dan kamar mandi ---------- */
  sekat(-7, -12, -7, -8, 2.4); sekat(-7, -6, -7, -3, 2.4); sekat(-15, -3, -7, -3, 2.4);
  sekat(-7, -3, -7, 0, 2.4); sekat(-7, 2, -7, GERBANG.z, 2.4);
  const tandaPintu = (z: number, teks: string) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshBasicMaterial({ map: papan(teks, 2, 0.6, '#10153a', '#66ffcc', 38) }));
    m.position.set(-6.82, 2.0, z); m.rotation.y = Math.PI / 2; akar.add(m);
  };
  tandaPintu(-7, 'LOKER'); tandaPintu(1, 'KAMAR MANDI');
  const warnaLoker = [PALET.biru, PALET.jingga, PALET.biruMuda, PALET.putih];
  for (let i = 0; i < 7; i++) kotak(akar, 0.7, 2.0, 0.9, bahan(warnaLoker[i % 4] as number), -14.4, 0, -11.3 + i * 1.0);
  tb(-14.9, -11.8, -13.9, -3.8);
  for (let i = 0; i < 5; i++) kotak(akar, 0.9, 2.0, 0.7, bahan(warnaLoker[(i + 1) % 4] as number), -13.5 + i * 1.0, 0, -11.55);
  tb(-14, -11.9, -9, -11.2);
  kotak(akar, 0.7, 0.14, 4.0, bahan(0xc27428), -10.5, 0.45, -7.5); for (const dz of [-2, 2]) kotak(akar, 0.5, 0.45, 0.1, gelap, -10.5, 0, -7.5 + dz);
  tb(-10.9, -9.6, -10.1, -5.4);
  // bilik toilet dan wastafel
  for (let i = 0; i < 3; i++) {
    kotak(akar, 2.0, 1.8, 0.1, bahan(0xe8f2f0), -13.0, 0, -2.4 + i * 1.8 + 0.9); kotak(akar, 0.5, 0.4, 0.6, bahan(0xffffff), -14.4, 0, -2.0 + i * 1.8);
  }
  tb(-14.9, -2.8, -12.0, 2.9);
  for (const dx of [-11.5, -9.7]) { kotak(akar, 1.4, 0.9, 0.6, bahan(0xf5f1e8), dx, 0, 3.4); silinder(akar, 0.22, 0.06, bahan(0x9fdcff), dx, 0.93, 3.4, 0, 0, 14); kotak(akar, 1.2, 1.0, 0.05, new THREE.MeshBasicMaterial({ color: 0xbfe6ff }), dx, 1.2, 3.8); }
  tb(-12.2, 3.1, -9.0, 3.7);

  /* ---------- lampu dan alat lantai 2 ---------- */
  for (const [lx, lz, y, i] of [[0, 8, 3.0, 22], [3, -3, 3.0, 20], [-5, 3, H + 3.0, 24], [7, -2, H + 3.0, 24]] as const) {
    const p = new THREE.PointLight(y > H ? PALET.lavender : 0xeaf0ff, i, 22, 1.8); p.position.set(CX + lx, y, CZ + lz); scene.add(p);
  }

  /* ---------- NPC ---------- */
  const npc: { def: DefNpc; avatar: Avatar }[] = NPC.map((def) => {
    const av = buatAvatar(def.profil);
    terapkanTubuh(av, 0.3, 0.25);
    av.grup.scale.setScalar(0.85);
    av.grup.position.set(CX + def.x, 0, CZ + def.z);
    av.grup.rotation.y = def.yaw;
    scene.add(av.grup);
    return { def, avatar: av };
  });

  const interaksi: Interaksi[] = [
    ...NPC.map((n): Interaksi => ({ id: n.id, jenis: 'npc', x: CX + n.titik.x, z: CZ + n.titik.z, radius: n.radius, label: `Bicara dengan ${n.nama} (${n.peran})`, npc: n })),
    { id: 'gerbang', jenis: 'gerbang', x: CX + KIOSK.x, z: CZ + KIOSK.z, radius: KIOSK.radius, label: 'Check-in Face ID' },
  ];

  let tLalu = 0;
  const hasil: Mampang = {
    tabrak, interaksi, lantai2Terlihat: true,
    perbarui(t, pos, masuk, kamera) {
      const dt = Math.min(0.1, Math.max(0, t - tLalu)); tLalu = t;
      const dalam = dalamMampang(pos.x, pos.z), lv = lantaiDari(pos.y);
      for (const w of tembok) {
        const sembunyi = dalam && ((w.sumbu === 'z' ? kamera.z : kamera.x) - w.nilai) * w.tanda > 0.2;
        w.k += ((sembunyi ? 0.08 : 1) - w.k) * (1 - Math.exp(-dt * 14));
        for (const g of w.gs) g.scale.y = w.k;
      }
      hasil.lantai2Terlihat = !(dalam && lv === 0);
      g2.visible = hasil.lantai2Terlihat;
      atap.visible = !dalam;
      laser.visible = !masuk; gerbang.mati = masuk;
      (layarKios.material as THREE.MeshBasicMaterial).map = masuk ? texOk : texWajah;
      for (const { def, avatar } of npc) {
        const dx = pos.x - (CX + def.x), dz = pos.z - (CZ + def.z);
        const dekat = lv === 0 && Math.hypot(dx, dz) < 7;
        const sasaran = dekat ? Math.atan2(dx, dz) : def.yaw;
        let d = ((sasaran - avatar.grup.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        d = Math.max(-0.12, Math.min(0.12, d * 0.12));
        avatar.grup.rotation.y += d;
        animasiAvatar(avatar, 1 / 60, 0, 'diam', t + def.x);
      }
    },
  };
  return hasil;
}
