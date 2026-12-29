/**
 * Membangun gedung club dari denah (data). Satu fungsi untuk semua club: isi dan bentuknya datang dari berkas
 * denah, bukan dari kode. Lantai 1 di `akar`, lantai 2 di `g2`, atap dan fasad luar di `atap`.
 */
import * as THREE from 'three';
import { css, PALET } from '../data/palet';
import { interaksiDari, type DefNeon, type Denah, type DefNpc, type HasilTabrak, type Interaksi } from '../sim/denah';
import { dalamGedung, lantaiDari } from '../sim/lantai';
import { buatAvatar, terapkanTubuh, type Avatar } from './avatar';
import { animasiAvatar } from './gerakan';
import { acak, bahan, balok, geoLempeng, kapsul, matras, datar, kotak, silinder, tekstur, toon } from './bahan';
import { gabungStatis, mandiri } from './gabung';
import { lukisKota, lukisMural, lukisPoster } from './lukisan';
import { buatPerabot } from './perabot';
import { buatStudio, lempengLantai } from './studio';
import { reliefGambar, reliefUbin } from './tekstur';

export interface Gedung3D {
  interaksi: Interaksi[];
  lantai2Terlihat: boolean;
  /** `segera` = lompati animasi (tembok langsung turun/naik); dipakai saat mengambil gambar pratinjau */
  perbarui(t: number, pos: THREE.Vector3, masuk: boolean, kamera: THREE.Vector3, segera?: boolean): void;
  /** Geser warna lampu ruangan antara siang (0) dan malam (1); hanya gedung yang punya lampu bertema (studio). */
  aturMalam?(k: number): void;
}

function papan(teks: string, w: number, h: number, latar: string, tulis: string, px: number): THREE.CanvasTexture {
  return tekstur(Math.round(w * 128), Math.round(h * 128), (x) => {
    x.fillStyle = latar; x.fillRect(0, 0, w * 128, h * 128);
    x.font = `800 ${px}px "Plus Jakarta Sans", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = tulis; x.shadowBlur = 14; x.fillStyle = tulis; x.fillText(teks, (w * 128) / 2, (h * 128) / 2 + 3);
  });
}

/** Papan LED bertitik: teks terang, lalu garis gelap tipis memotong jadi butiran. */
function papanLed(teks: string, w: number): THREE.CanvasTexture {
  return tekstur(Math.round(w * 64), 40, (x) => {
    x.fillStyle = '#0b0e1a'; x.fillRect(0, 0, w * 64, 40);
    x.font = '800 24px "Plus Jakarta Sans", Arial'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillStyle = css(PALET.biruPucat); x.fillText(teks, (w * 64) / 2, 21);
    x.fillStyle = '#0b0e1a';
    for (let a = 0; a < w * 64; a += 3) x.fillRect(a, 0, 1, 40);
    for (let b = 0; b < 40; b += 3) x.fillRect(0, b, w * 64, 1);
  });
}

/** Papan nama fasad (FTL Ultra Mampang): huruf perak miring tebal dengan garis merah di bawah, di atas panel perak. */
function papanFasad(teks: string, garis: string, latar: string): THREE.CanvasTexture {
  return tekstur(1024, 192, (x) => {
    x.fillStyle = latar; x.fillRect(0, 0, 1024, 192);
    const [utama, kecil] = teks.split(' ');
    x.font = 'italic 800 118px "Barlow Condensed", Arial'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 8; x.shadowOffsetY = 4;
    const g = x.createLinearGradient(0, 20, 0, 130); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#c9ced8'); g.addColorStop(1, '#8e96a6');
    x.fillStyle = g; x.fillText(utama ?? teks, 512, 122);
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    x.fillStyle = garis; x.fillRect(332, 140, 110, 12); x.fillRect(582, 140, 110, 12);
    if (kecil) { x.font = '600 34px "Plus Jakarta Sans", Arial'; x.fillStyle = '#5a6272'; x.fillText(kecil.split('').join(' '), 512, 158); }
  });
}

/** Papan neon: huruf menyala di atas latar tembus pandang (tanda BOYS/GIRLS di lobi FTL Mampang). */
function papanNeon(teks: string, w: number, h: number, tulis: string, px: number): THREE.CanvasTexture {
  return tekstur(Math.round(w * 128), Math.round(h * 128), (x) => {
    x.clearRect(0, 0, w * 128, h * 128);
    x.font = `700 ${px}px Fredoka, "Plus Jakarta Sans", Arial`; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.shadowColor = tulis; x.shadowBlur = 22; x.lineWidth = 6; x.strokeStyle = tulis; x.strokeText(teks, (w * 128) / 2, (h * 128) / 2);
    x.shadowBlur = 8; x.fillStyle = '#ffffff'; x.fillText(teks, (w * 128) / 2, (h * 128) / 2);
  });
}

/** Karpet berbintik dua warna (lounge FTL Mampang). Berulang tiap 2 m. */
function karpet(w: number, d: number, a: string, b: string): THREE.Texture {
  const r = acak(11);
  const t = tekstur(256, 256, (x) => {
    x.fillStyle = a; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { x.fillStyle = r() > 0.5 ? b : a; x.globalAlpha = 0.35 + r() * 0.5; x.fillRect(r() * 256, r() * 256, 3 + r() * 14, 2 + r() * 3); }
    x.globalAlpha = 1;
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 2, d / 2);
  return t;
}

/** Garis neon: tabung tipis menyala sepanjang kurva halus melewati titik-titiknya. Tidak terkena tone mapping supaya tetap jenuh dan memicu bloom. */
function garisNeon(n: DefNeon): THREE.Mesh {
  const titik = n.titik.map((t) => new THREE.Vector3(t.x, n.y, t.z));
  const kurva = new THREE.CatmullRomCurve3(titik, n.tertutup, 'catmullrom', 0.5);
  const panjang = kurva.getLength();
  const m = new THREE.Mesh(new THREE.TubeGeometry(kurva, Math.max(24, Math.round(panjang * 6)), n.tebal / 2, 6, n.tertutup),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(n.warna).multiplyScalar(6), toneMapped: false }));
  m.userData.tanpaGaris = true;
  return m;
}

/**
 * Lantai zona berbentuk pil (bahasa bentuk Pebble Studio): lempeng tipis bersudut bulat, bukan bidang persegi tajam.
 * UV lempeng dalam meter, jadi tekstur diulang per meter (lihat `perMeter`).
 */
function lantaiPil(w: number, d: number, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const r = Math.min(1.1, Math.min(w, d) * 0.18);
  const mesh = new THREE.Mesh(geoLempeng(w, d, 0.02, r, 0.01), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set(x, y, z); mesh.receiveShadow = true;
  return mesh;
}
/** Tekstur yang dibuat untuk bidang 0..1 dipakai di lempeng ber-UV meter: ulangannya dibagi ukuran. */
const perMeter = (t: THREE.Texture, w: number, d: number): THREE.Texture => { t.repeat.set(t.repeat.x / w, t.repeat.y / d); return t; };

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

/** Relief dihitung sesudah `perMeter`, karena ulangannya disalin dari gambarnya. */
function lantaiUbin(w: number, d: number, a: string, b: string, garisW: string, petak: number): THREE.MeshStandardMaterial {
  const map = perMeter(ubin(w, d, a, b, garisW, petak), w, d);
  return toon({ map, roughness: 0.5, ...reliefUbin(map) });
}
function lantaiKarpet(w: number, d: number, a: string, b: string): THREE.MeshStandardMaterial {
  const map = perMeter(karpet(w, d, a, b), w, d);
  return toon({ map, roughness: 0.94, ...reliefGambar(map, 2.5) });
}

export function buatGedung(scene: THREE.Scene, d: Denah, tabrak: HasilTabrak): Gedung3D {
  if (d.gaya === 'studio') return buatStudio(scene, d);
  const { hx: HX, hz: HZ, tinggiLantai: H, pintu, tangga: T } = d.gedung, G = d.gerbang;
  if (!G) throw new Error(`Gedung klasik ${d.id} butuh gerbang Face ID`);
  const akar = new THREE.Group(), g2 = new THREE.Group(), atap = new THREE.Group();
  const atas = new THREE.Group(); atas.position.y = H; g2.add(atas); // isi lantai 2, y relatif ke lantainya
  scene.add(akar, g2, atap);
  const lantaiGrup = (l: 0 | 1): THREE.Group => (l === 1 ? atas : akar);

  const fasad = d.fasad;
  const fasadPerak = bahan(fasad?.warna ?? PALET.putih, 0.28, 0.6), fasadAksen = bahan(fasad?.aksen ?? PALET.biru, 0.35, 0.3);
  const tembokCat = (w: number | string) => bahan(w, undefined, undefined, 'plester');
  const gayaDinding = (lantai: 0 | 1) => {
    const g = d.gayaDinding.find((x) => x.lantai === lantai);
    return g ? { bawah: tembokCat(g.bawah), pita: bahan(g.pita), atas: tembokCat(g.atas) } : { bawah: tembokCat(PALET.biru), pita: bahan(PALET.jingga), atas: tembokCat(PALET.krem) };
  };
  const ledPanel = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0d4, emissiveIntensity: 2.2, roughness: 0.2, side: THREE.FrontSide });
  const kaca = new THREE.MeshStandardMaterial({ color: 0xa8d8ff, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide });
  const putih = bahan(PALET.putih), biru = bahan(PALET.biru), list = bahan(PALET.biruMuda), dinding = bahan(PALET.krem), kusen = bahan(PALET.kusen), gelap = bahan(PALET.arang), logam = bahan(PALET.logam);

  /* ---------- panggung ---------- */
  // Gedung berdiri di atas lempengan; di luarnya hanya langit. Lebih lebar di depan, tempat pemain berdiri saat membuat karakter.
  // Lempeng gelap (nuansa malam Mampang); terlihat juga di sudut lantai pil yang membulat.
  kotak(scene, HX * 2 + 16, 1.0, HZ * 2 + 24, bahan(0x23263a, 0.85, 0), 0, -1.0, 6);
  kotak(scene, HX * 2 + 16.3, 0.18, HZ * 2 + 24.3, biru, 0, -0.2, 6);
  // Dasar dalam gedung tepat di bawah lantai zona, supaya celah di sudut lempeng tidak terlihat seperti lubang.
  kotak(akar, HX * 2, 0.02, HZ * 2, bahan(0x2c2f3c, 0.9, 0), 0, 0, 0).castShadow = false;

  // Kaca jendela bercat: gambar kota kartun, tidak tembus pandang, jadi dari dalam tidak ada yang terlihat di luar gedung.
  // Diredupkan: dari dalam gym yang gelap, pemandangan luar tidak boleh lebih terang dari neon.
  const jendela = new THREE.MeshBasicMaterial({ map: lukisKota(), color: 0x4a5068 });
  /** Kotak kaca dengan lukisan kota yang berulang tiap ±6 m (tiga jendela). */
  const kaleng = (w: number, h: number, dd: number): THREE.BoxGeometry => {
    const g = new THREE.BoxGeometry(w, h, dd), uv = g.attributes.uv as THREE.BufferAttribute;
    const n = Math.max(1, Math.round(Math.max(w, dd) / 6));
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    return g;
  };

  /* ---------- permukaan lantai ---------- */
  const texCahaya = tekstur(128, 256, (x) => {
    // jajar genjang lembut: tepi memudar ke samping dan ke ujung
    x.clearRect(0, 0, 128, 256);
    x.save(); x.transform(1, 0, -0.35, 1, 45, 0);
    const gx = x.createLinearGradient(0, 0, 128, 0);
    gx.addColorStop(0, 'rgba(255,240,190,0)'); gx.addColorStop(0.25, 'rgba(255,240,190,.9)'); gx.addColorStop(0.75, 'rgba(255,240,190,.9)'); gx.addColorStop(1, 'rgba(255,240,190,0)');
    x.fillStyle = gx; x.fillRect(0, 20, 110, 216);
    x.globalCompositeOperation = 'destination-in';
    const gy = x.createLinearGradient(0, 0, 0, 256);
    gy.addColorStop(0, 'rgba(0,0,0,0)'); gy.addColorStop(0.2, 'rgba(0,0,0,1)'); gy.addColorStop(0.8, 'rgba(0,0,0,1)'); gy.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gy; x.fillRect(-60, 0, 300, 256);
    x.restore();
  });
  for (const s of d.permukaan) {
    const y = s.lantai === 1 ? (s.jenis === 'polos' ? 0.03 : 0.025) : (s.jenis === 'polos' ? 0.08 : s.jenis === 'ubin' ? 0.06 : 0.1);
    if (s.jenis === 'ubin') lantaiGrup(s.lantai).add(lantaiPil(s.w, s.d, lantaiUbin(s.w, s.d, css(s.a), css(s.b), css(s.garis), s.petak), s.x, y - 0.01, s.z));
    else if (s.jenis === 'polos') lantaiGrup(s.lantai).add(lantaiPil(s.w, s.d, bahan(s.warna, undefined, undefined, 'karet'), s.x, y - 0.01, s.z));
    else if (s.jenis === 'karpet') lantaiGrup(s.lantai).add(lantaiPil(s.w, s.d, lantaiKarpet(s.w, s.d, css(s.a), css(s.b)), s.x, y - 0.005, s.z));
    else if (s.jenis === 'zona') {
      const tex = tekstur(256, Math.max(64, Math.round(256 * s.d / s.w)), (x) => {
        // garis zona bersudut bulat, mengikuti lantai pil
        x.strokeStyle = css(s.warna); x.lineWidth = 7; x.beginPath(); x.roundRect(4, 4, x.canvas.width - 8, x.canvas.height - 8, 28); x.stroke();
      });
      lantaiGrup(s.lantai).add(datar(s.w, s.d, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), s.x, y, s.z));
    } else if (s.jenis === 'inlay') lantaiGrup(s.lantai).add(lempengLantai(s));
    else {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.d), new THREE.MeshBasicMaterial({ map: texCahaya, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = s.rot; m.position.set(s.x, y, s.z);
      lantaiGrup(s.lantai).add(m);
    }
  }

  /* ---------- dinding luar, dua lantai ---------- */
  // Tembok yang membelakangi kamera saat pemain di dalam gedung turun ke lantai (skala Y, berporos di kaki).
  const tembok: { gs: THREE.Group[]; sumbu: 'x' | 'z'; nilai: number; tanda: 1 | -1; k: number }[] = [];
  const luar = (x0: number, z0: number, x1: number, z1: number, sumbu: 'x' | 'z', tanda: 1 | -1) => {
    const w = Math.abs(x1 - x0) || 0.4, dd = Math.abs(z1 - z0) || 0.4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const ga = new THREE.Group(), gb = new THREE.Group();
    akar.add(ga); g2.add(gb); gb.position.y = H;
    for (const [lantai, g] of [[0, ga], [1, gb]] as const) {
      const gd = gayaDinding(lantai);
      kotak(g, w, 1.0, dd, gd.bawah, cx, 0, cz);
      kotak(g, w + 0.04, 0.2, dd + 0.04, gd.pita, cx, 1.0, cz);
      const k = new THREE.Mesh(kaleng(w, H - 1.5, dd), jendela);
      k.position.set(cx, 1.2 + (H - 1.5) / 2, cz); k.userData.tanpaGaris = true; g.add(k);
      kotak(g, w + 0.1, 0.3, dd + 0.1, gd.atas, cx, H - 0.3, cz);
      kotak(g, w + 0.06, 0.1, dd + 0.06, kusen, cx, H - 0.4, cz); // ambang atas jendela, gelap seperti kusen di prototipe
      if (fasad) {
        // Kulit luar perak (fasad FTL Ultra Mampang): menempel di sisi luar tembok, ikut turun bersama temboknya saat pemain di dalam.
        const o = 0.32, sx = sumbu === 'x' ? tanda * o : 0, sz = sumbu === 'z' ? tanda * o : 0;
        const fw = sumbu === 'x' ? 0.14 : w + 0.7, fd = sumbu === 'x' ? dd + 0.7 : 0.14;
        kotak(g, fw, H, fd, fasadPerak, cx + sx, 0, cz + sz);
        const aw = sumbu === 'x' ? 0.2 : w + 0.72, ad = sumbu === 'x' ? dd + 0.72 : 0.2;
        kotak(g, aw, 0.16, ad, fasadAksen, cx + sx * 1.08, lantai === 1 ? H * 0.42 : H - 0.3, cz + sz * 1.08);
        if (lantai === 1) kotak(g, aw, 0.08, ad, fasadAksen, cx + sx * 1.08, H * 0.42 + 0.28, cz + sz * 1.08);
      }
    }
    mandiri(ga); mandiri(gb);
    tembok.push({ gs: [ga, gb], sumbu, nilai: sumbu === 'z' ? z0 : x0, tanda, k: 1 });
  };
  luar(-HX, -HZ, HX, -HZ, 'z', -1); luar(-HX, -HZ, -HX, HZ, 'x', -1); luar(HX, -HZ, HX, HZ, 'x', 1);
  luar(-HX, HZ, -pintu, HZ, 'z', 1); luar(pintu, HZ, HX, HZ, 'z', 1);
  // Pilar sudut bulat (coved corner Pebble) menggantikan balok persegi.
  for (const sx of [-HX, HX]) for (const sz of [-HZ, HZ]) silinder(akar, 0.45, 2 * H, fasad ? fasadPerak : putih, sx, H, sz, 0, 0, 24);
  // Pintu depan tertutup: pemain tidak bisa keluar. Di atasnya kanopi.
  const gPintu = new THREE.Group(); akar.add(gPintu);
  kotak(gPintu, pintu * 2, H - 2.8, 0.4, putih, 0, 2.8, HZ);
  kotak(gPintu, pintu * 2 + 1.2, 0.2, 1.8, list, 0, 3.0, HZ + 0.9);
  const daun = new THREE.Mesh(kaleng(pintu * 2, 2.6, 0.15), jendela);
  daun.position.set(0, 1.3, HZ); daun.userData.tanpaGaris = true; gPintu.add(daun);
  kotak(gPintu, 0.14, 2.7, 0.22, biru, 0, 0, HZ);
  kotak(gPintu, pintu * 2, 0.25, 0.22, biru, 0, 0, HZ);
  mandiri(gPintu);
  tembok.push({ gs: [gPintu], sumbu: 'z', nilai: HZ, tanda: 1, k: 1 });
  const neon = fasad ? papanFasad(fasad.papan, css(fasad.garisPapan), css(fasad.warna)) : papan(d.nama.toUpperCase(), 4, 0.9, '#10153a', '#cfe0ff', 52);
  const rangkaPapan = fasad ? fasadPerak : gelap;
  const kotakNeon = new THREE.Mesh(new THREE.BoxGeometry(8, 1.5, 0.3), [rangkaPapan, rangkaPapan, rangkaPapan, rangkaPapan, new THREE.MeshBasicMaterial({ map: neon }), rangkaPapan]);
  kotakNeon.position.set(0, 2 * H + 0.95, HZ + 0.1); kotakNeon.castShadow = true; atap.add(kotakNeon);

  /* ---------- atap ---------- */
  kotak(atap, HX * 2 + 1, 0.4, HZ * 2 + 1, fasad ? fasadPerak : putih, 0, 2 * H, 0);
  const lis = fasad ? fasadAksen : biru;
  kotak(atap, HX * 2 + 1.4, 0.5, 0.3, lis, 0, 2 * H + 0.4, HZ + 0.5);
  kotak(atap, HX * 2 + 1.4, 0.5, 0.3, lis, 0, 2 * H + 0.4, -HZ - 0.5);
  for (const sx of [-HX - 0.5, HX + 0.5]) kotak(atap, 0.3, 0.5, HZ * 2 + 1, lis, sx, 2 * H + 0.4, 0);
  for (const [x, z] of [[-8, -6], [-4, -6]] as const) { kotak(atap, 2.2, 1.1, 1.6, logam, x, 2 * H + 0.4, z); silinder(atap, 0.5, 0.1, gelap, x, 2 * H + 1.55, z); }
  silinder(atap, 1.2, 2.2, bahan(0xa0663c), 9, 2 * H + 1.5, -6, 0, 0, 14);

  /* ---------- lantai 2: pelat dengan lubang tangga ---------- */
  const pelat = (x0: number, z0: number, x1: number, z1: number) => {
    const w = x1 - x0, dd = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, L = d.lantaiAtas;
    kotak(atas, w, 0.3, dd, bahan(PALET.arang), cx, -0.3, cz).castShadow = false;
    atas.add(datar(w, dd, matras(w, dd, L.petak), cx, 0.01, cz));
  };
  pelat(-HX, -HZ, T.x0, HZ);
  pelat(T.x0, T.z1, HX, HZ);
  pelat(T.x1, -HZ, HX, T.z1);
  if (T.z0 > -HZ) pelat(T.x0, -HZ, T.x1, T.z0);

  /* ---------- tangga ---------- */
  const n = Math.round(H / 0.2), lebarAnak = (T.x1 - T.x0) / n, tinggiAnak = H / n;
  const xRendah = T.balik ? T.x1 : T.x0, xTinggi = T.balik ? T.x0 : T.x1, arah = T.balik ? -1 : 1;
  for (let i = 0; i < n; i++) {
    // Anak tangga gelap berlis krom di bibirnya, seperti tangga lobi FTL Mampang.
    kotak(akar, lebarAnak, (i + 1) * tinggiAnak, T.z1 - T.z0, bahan(0x2b2d33, 0.85, 0, 'karet'), xRendah + arah * (i + 0.5) * lebarAnak, 0, (T.z0 + T.z1) / 2);
    kotak(akar, 0.04, 0.03, T.z1 - T.z0, bahan(PALET.krom), xRendah + arah * (i * lebarAnak + 0.02), (i + 1) * tinggiAnak - 0.03, (T.z0 + T.z1) / 2);
  }
  const miring = arah * Math.atan2(H, T.x1 - T.x0), panjangRel = Math.hypot(T.x1 - T.x0, H);
  // Pagar kaca dengan pegangan krom dan strip LED biru di atasnya.
  const pagarTangga = (zR: number) => {
    const pagarKaca = new THREE.Mesh(new THREE.PlaneGeometry(panjangRel, 1.0), kaca);
    pagarKaca.position.set((T.x0 + T.x1) / 2, H / 2 + 0.5, zR); pagarKaca.rotation.z = miring; pagarKaca.userData.tanpaGaris = true; akar.add(pagarKaca);
    kotak(akar, panjangRel, 0.06, 0.06, bahan(PALET.krom), (T.x0 + T.x1) / 2, H / 2 + 1.0, zR).rotation.z = miring;
    const led = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(xRendah, 1.06, zR), new THREE.Vector3(xTinggi, H + 1.06, zR)), 8, 0.018, 6),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3fc8ff).multiplyScalar(6), toneMapped: false }));
    led.userData.tanpaGaris = true; akar.add(led);
    for (const f of [0.1, 0.35, 0.6, 0.85]) kotak(akar, 0.05, 1.0, 0.05, bahan(PALET.krom), xRendah + (xTinggi - xRendah) * f, f * H, zR);
  };
  pagarTangga(T.z1 + 0.05);
  if (T.z0 > -HZ) pagarTangga(T.z0 - 0.05);

  /* ---------- sekat dan dinding dalam ---------- */
  for (const w of d.dinding) {
    const lebar = Math.abs(w.x1 - w.x0) || 0.3, dalam = Math.abs(w.z1 - w.z0) || 0.3, cx = (w.x0 + w.x1) / 2, cz = (w.z0 + w.z1) / 2, g = lantaiGrup(w.lantai);
    // Sekat Pebble: badan membulat, mahkota kapsul di atas, dan ujung tiang kapsul supaya tidak ada sudut tajam.
    const sepanjangX = lebar >= dalam, panjang = Math.max(lebar, dalam);
    const mahkota = (y: number) => kapsul(g, 0.075, panjang, biru, cx, y, cz, sepanjangX ? 0 : Math.PI / 2, sepanjangX ? Math.PI / 2 : 0);
    if (w.jenis === 'sekat') {
      kotak(g, lebar, w.tinggi, dalam, dinding, cx, 0, cz);
      mahkota(w.tinggi + 0.02);
    } else {
      kotak(g, lebar, 1.0, dalam, dinding, cx, 0, cz);
      const k = new THREE.Mesh(new THREE.BoxGeometry(lebar, w.tinggi - 1.0, dalam), kaca); k.position.set(cx, 1.0 + (w.tinggi - 1.0) / 2, cz); g.add(k);
      mahkota(w.tinggi + 0.02);
    }
    for (const t of [-1, 1]) kapsul(g, 0.09, w.tinggi - 0.1, biru, cx + (sepanjangX ? t * lebar / 2 : 0), w.tinggi / 2, cz + (sepanjangX ? 0 : t * dalam / 2));
  }

  /* ---------- gate dan kios Face ID ---------- */
  const sekatKaca = (x0: number, x1: number) => {
    const w = x1 - x0, cx = (x0 + x1) / 2;
    kotak(akar, w, 1.0, 0.3, dinding, cx, 0, G.z);
    const k = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, 0.2), kaca); k.position.set(cx, 1.7, G.z); akar.add(k);
    kapsul(akar, 0.075, w, biru, cx, 2.42, G.z, 0, Math.PI / 2);
  };
  sekatKaca(-HX, G.sekatKiri); sekatKaca(G.sekatKanan, HX);
  // Tiang gate membulat dengan garis menyala di atasnya (bentuk pil Pebble).
  const tiang = (x: number) => { balok(akar, 0.4, 1.0, 1.2, 0.16, gelap, x, 0.5, G.z); balok(akar, 0.26, 0.05, 1.0, 0.025, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x66ffcc).multiplyScalar(1.6), toneMapped: false }), x, 1.02, G.z); };
  tiang(-G.setengah - 0.2); tiang(G.setengah + 0.2);
  const laser = new THREE.Mesh(new THREE.PlaneGeometry(G.setengah * 2 - 0.2, 1.0), new THREE.MeshBasicMaterial({ color: 0xff6a6a, transparent: true, opacity: 0.5, side: THREE.DoubleSide }));
  laser.position.set(0, 0.6, G.z); akar.add(laser);
  const tandaGerbang = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.7), new THREE.MeshBasicMaterial({ map: papan('FACE ID CHECK-IN', 4, 0.8, '#10153a', '#66ffcc', 40) }));
  tandaGerbang.position.set(0, 2.7, G.z + 0.2); akar.add(tandaGerbang);

  const texWajah = tekstur(128, 160, (x) => {
    x.fillStyle = '#0d2a3a'; x.fillRect(0, 0, 128, 160);
    x.strokeStyle = '#66ffcc'; x.lineWidth = 5;
    for (const [a, b, c, e] of [[20, 40, 20, 20], [20, 20, 40, 20], [108, 40, 108, 20], [108, 20, 88, 20], [20, 100, 20, 120], [20, 120, 40, 120], [108, 100, 108, 120], [108, 120, 88, 120]] as const) { x.beginPath(); x.moveTo(a, b); x.lineTo(c, e); x.stroke(); }
    x.beginPath(); x.ellipse(64, 70, 22, 28, 0, 0, 7); x.stroke();
    x.fillStyle = '#66ffcc'; x.font = '700 16px Arial'; x.textAlign = 'center'; x.fillText('FACE ID', 64, 148);
  });
  const texOk = tekstur(128, 160, (x) => {
    x.fillStyle = '#0d3a22'; x.fillRect(0, 0, 128, 160);
    x.strokeStyle = '#7dff9a'; x.lineWidth = 12; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(34, 76); x.lineTo(56, 98); x.lineTo(96, 52); x.stroke();
    x.fillStyle = '#7dff9a'; x.font = '700 16px Arial'; x.textAlign = 'center'; x.fillText('SILAKAN MASUK', 64, 148);
  });
  kapsul(akar, 0.12, 0.9, gelap, G.kios.x, 0.57, G.kios.z);
  const bodiKios = balok(akar, 0.52, 0.66, 0.12, 0.06, bahan(0x14172b), G.kios.x, 1.43, G.kios.z);
  bodiKios.rotation.x = -0.3;
  const layarKios = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.52), new THREE.MeshBasicMaterial({ map: texWajah }));
  layarKios.position.set(G.kios.x, 1.43, G.kios.z + 0.07); layarKios.rotation.x = -0.3; akar.add(layarKios);

  /* ---------- perabot, papan, lampu ---------- */
  for (const p of d.perabot) buatPerabot(lantaiGrup(p.lantai), p);
  for (const p of d.papan) {
    if (p.gaya === 'neon') {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ map: papanNeon(p.teks, p.w, p.h, css(p.tulis ?? 0x66e6ff), p.px), transparent: true, depthWrite: false, toneMapped: false }));
      m.position.set(p.x, p.y, p.z); m.rotation.y = p.rotY; m.userData.tanpaGaris = true;
      lantaiGrup(p.lantai).add(m);
      continue;
    }
    const tex = p.gaya === 'led' ? papanLed(p.teks, p.w) : p.gaya === 'mural' ? lukisMural(p.teks, p.w, p.h) : p.gaya === 'poster' ? lukisPoster(p.teks, p.w, p.h)
      : papan(p.teks, p.w, p.h, css(p.latar ?? 0x10153a), css(p.tulis ?? 0xffffff), p.px);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(p.w, p.h), new THREE.MeshBasicMaterial({ map: tex }));
    m.position.set(p.x, p.y, p.z); m.rotation.y = p.rotY;
    lantaiGrup(p.lantai).add(m);
  }
  for (const l of d.lampu) {
    const p = new THREE.PointLight(l.warna, l.kuat, 22, 1.8);
    p.position.set(l.x, l.y + (l.lantai === 1 ? H : 0), l.z); scene.add(p);
    // Panel LED di plafon (prototipe): bidang bercahaya yang hanya terlihat dari bawah, jadi tidak mengganggu pandangan dari atas.
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.5), ledPanel);
    // y relatif ke grup lantainya: lantai 2 tepat di bawah plafonnya, lantai 1 di bawah pelat lantai 2.
    panel.rotation.x = Math.PI / 2; panel.position.set(l.x, l.lantai === 1 ? H - 0.03 : H - 0.35, l.z);
    // Panel LED hanya untuk plafon tanpa data sendiri; plafon dari denah memakai lampu sorot kecil.
    if (!d.plafon.some((p) => p.lantai === (l.lantai === 1 ? 1 : 0))) lantaiGrup(l.lantai === 1 ? 1 : 0).add(panel);
  }
  // Plafon: hanya menghadap ke bawah, jadi dari kamera di atas gedung ia tidak terlihat (sisi belakang dibuang).
  const sorotBahan = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1d6).multiplyScalar(2), toneMapped: false });
  const sorotGeo = new THREE.CircleGeometry(0.07, 12);
  for (const lantai of [0, 1] as const) {
    const cfg = d.plafon.find((p) => p.lantai === lantai);
    const yPlafon = lantai === 1 ? H - 0.02 : H - 0.33;
    const plafon = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), bahan(cfg?.warna ?? 0xe6dfd5, 0.85, 0, 'plester'));
    plafon.rotation.x = Math.PI / 2; plafon.position.set(0, yPlafon, 0);
    plafon.userData.tanpaGaris = true;
    lantaiGrup(lantai).add(plafon);
    if (!cfg) continue;
    // Panel cermin krom di plafon (gym FTL Mampang): logam penuh hampir tanpa kekasaran, memantulkan lingkungan ruangan.
    for (const c of cfg.cermin) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(c.w, c.d), bahan(0x3a3442, 0.05, 1));
      m.rotation.x = Math.PI / 2; m.position.set(c.x, yPlafon - 0.06, c.z); m.userData.tanpaGaris = true;
      lantaiGrup(lantai).add(m);
    }
    if (cfg.sorot) for (let x = -HX + 2; x < HX; x += 3.2) for (let z = -HZ + 2; z < HZ; z += 3.2) {
      if (x > T.x0 - 1 && x < T.x1 + 1 && z > T.z0 - 1 && z < T.z1 + 1) continue; // di atas lubang tangga tidak ada plafon
      const m = new THREE.Mesh(sorotGeo, sorotBahan);
      m.rotation.x = Math.PI / 2; m.position.set(x, yPlafon - 0.01, z); m.userData.tanpaGaris = true;
      lantaiGrup(lantai).add(m);
    }
  }
  for (const n of d.neon) lantaiGrup(n.lantai).add(garisNeon(n));

  // Satu draw call per bahan di tiap bagian yang bergerak bersama (dinding turun, atap, lantai 2, lantai 1).
  layarKios.userData.dinamis = true;
  for (const w of tembok) for (const g of w.gs) gabungStatis(g);
  gabungStatis(atap); gabungStatis(g2); gabungStatis(akar);

  /* ---------- NPC ---------- */
  const npc: { def: DefNpc; avatar: Avatar }[] = d.npc.map((def) => {
    const av = buatAvatar(def.profil);
    terapkanTubuh(av, 0.3, 0.25);
    av.grup.scale.setScalar(0.85);
    av.grup.position.set(def.x, 0, def.z);
    av.grup.rotation.y = def.yaw;
    scene.add(av.grup);
    return { def, avatar: av };
  });

  let tLalu = 0;
  const hasil: Gedung3D = {
    interaksi: interaksiDari(d), lantai2Terlihat: true,
    perbarui(t, pos, masuk, kamera, segera = false) {
      const dt = Math.min(0.1, Math.max(0, t - tLalu)); tLalu = t;
      const dalam = dalamGedung(d.gedung, pos.x, pos.z), lv = lantaiDari(d.gedung, pos.y);
      for (const w of tembok) {
        const sembunyi = dalam && ((w.sumbu === 'z' ? kamera.z : kamera.x) - w.nilai) * w.tanda > 0.2;
        const sasaranK = sembunyi ? 0.08 : 1;
        w.k = segera ? sasaranK : w.k + (sasaranK - w.k) * (1 - Math.exp(-dt * 14));
        for (const g of w.gs) g.scale.y = w.k;
      }
      hasil.lantai2Terlihat = !(dalam && lv === 0);
      g2.visible = hasil.lantai2Terlihat;
      atap.visible = !dalam;
      laser.visible = !masuk; if (tabrak.gerbang) tabrak.gerbang.mati = masuk;
      (layarKios.material as THREE.MeshBasicMaterial).map = masuk ? texOk : texWajah;
      for (const { def, avatar } of npc) {
        const dx = pos.x - def.x, dz = pos.z - def.z;
        const dekat = lv === 0 && Math.hypot(dx, dz) < 7;
        const sasaran = dekat ? Math.atan2(dx, dz) : def.yaw;
        let sel = ((sasaran - avatar.grup.rotation.y + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        sel = Math.max(-0.12, Math.min(0.12, sel * 0.12));
        avatar.grup.rotation.y += sel;
        animasiAvatar(avatar, 1 / 60, 0, 'diam', t + def.x);
      }
    },
  };
  return hasil;
}
