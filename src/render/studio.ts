/**
 * Arsitektur Pebble Studio (map Main Studio), disalin dari `buildArchitecture` prototipe pemilik
 * (docs/referensi/gymworld_new_ui_mechanic.html): lantai zona berbentuk pil, dinding plaster, jendela lengkung dengan
 * langit di baliknya, cermin pil bercahaya, papan nama pil, cove plafon dan bola lampu gantung. Isi ruangan (alat,
 * perabot, kolom) tetap dari denah, jadi tabrakan dan navigasi NPC memakai data yang sama dengan server.
 *
 * Satu ruangan satu lantai; sisi depan (+Z) terbuka seperti panggung, hanya dibatasi bibir lantai gelap.
 */
import * as THREE from 'three';
import { interaksiDari, type Denah } from '../sim/denah';
import { dalamGedung } from '../sim/lantai';
import { bahan, balok, geoBalokBulat, geoLempeng, kapsul, PEBBLE, pendar, tekstur, teksturKaret, teksturKayu, teksturRumput } from './bahan';
import type { Gedung3D } from './denah';
import { gabungStatis } from './gabung';
import { reliefGambar } from './tekstur';
import { buatPerabot, plasterStudio } from './perabot';

type Inlay = Extract<Denah['permukaan'][number], { jenis: 'inlay' }>;
const texInlay: Partial<Record<Inlay['bahan'], THREE.Texture>> = {};
/** Lempeng lantai zona: karet berbintik, kayu ek, atau rumput sage. Dipakai juga oleh gedung klasik. */
export function lempengLantai(s: Inlay): THREE.Mesh {
  const t = texInlay[s.bahan] ??= s.bahan === 'karet' ? teksturKaret() : s.bahan === 'kayu' ? teksturKayu() : teksturRumput();
  const sifat = s.bahan === 'karet' ? { roughness: 0.8, metalness: 0.05 } : s.bahan === 'kayu' ? { roughness: 0.42, metalness: 0.04 } : { roughness: 0.92, metalness: 0 };
  const m = new THREE.Mesh(geoLempeng(s.w, s.d, 0.02, s.r, 0.012), new THREE.MeshStandardMaterial({ map: t, ...sifat, ...reliefGambar(t, s.bahan === 'kayu' ? 2.2 : 1.4) }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(s.x, s.bahan === 'rumput' ? 0.022 : s.bahan === 'kayu' ? 0.013 : 0.012, s.z);
  m.receiveShadow = true;
  return m;
}

/** Papan nama pil: judul besar, garis gradien biru-nila-hijau, dan tagline. */
function teksturPapan(judul: string): THREE.CanvasTexture {
  return tekstur(1024, 320, (x) => {
    x.fillStyle = '#1b202e'; x.fillRect(0, 0, 1024, 320);
    const g = x.createLinearGradient(180, 0, 844, 0);
    g.addColorStop(0, '#38bdf8'); g.addColorStop(0.5, '#818cf8'); g.addColorStop(1, '#34d399');
    x.fillStyle = g; x.beginPath(); x.roundRect(240, 224, 544, 10, 5); x.fill();
    x.fillStyle = '#ffffff'; x.font = '800 88px "Plus Jakarta Sans", sans-serif'; x.textAlign = 'center';
    x.fillText(judul, 512, 150, 940);
    x.fillStyle = '#94a3b8'; x.font = '700 24px "Plus Jakarta Sans", sans-serif';
    x.fillText('GYMWORLD  •  BOUTIQUE FITNESS', 512, 198);
  });
}

/** Langit di balik jendela lengkung: gradien biru ke kuning, awan, dan bukit. */
function teksturLangit(): THREE.CanvasTexture {
  return tekstur(512, 512, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#60a5fa'); g.addColorStop(0.45, '#bae6fd'); g.addColorStop(0.78, '#fef3c7'); g.addColorStop(1, '#fde68a');
    x.fillStyle = g; x.fillRect(0, 0, 512, 512);
    x.fillStyle = 'rgba(255,255,255,.72)';
    for (const [cx, cy, cr] of [[110, 140, 42], [148, 130, 52], [190, 142, 38], [340, 110, 48], [385, 104, 58], [430, 116, 40]] as const) { x.beginPath(); x.arc(cx, cy, cr, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = 'rgba(134,185,155,.45)';
    x.beginPath(); x.arc(140, 490, 180, Math.PI, 0); x.arc(380, 500, 200, Math.PI, 0); x.fill();
  });
}

/** Bahan yang warnanya bergeser antara siang (hangat) dan malam (neon), seperti `coveEmissives` prototipe. */
interface Berpendar { m: THREE.MeshStandardMaterial; siang: THREE.Color; malam: THREE.Color }

export function buatStudio(scene: THREE.Scene, d: Denah): Gedung3D {
  const { hx: HX, hz: HZ, tinggiLantai: H } = d.gedung, W = HX * 2, D = HZ * 2;
  const akar = new THREE.Group(), dindingBelakang = new THREE.Group(), dindingKiri = new THREE.Group(), dindingKanan = new THREE.Group(), plafon = new THREE.Group();
  scene.add(akar, dindingBelakang, dindingKiri, dindingKanan, plafon);
  const plaster = plasterStudio(), ek = PEBBLE.ek(), trim = PEBBLE.trim();
  const pendarSemua: Berpendar[] = [];
  const pendarBaru = (siang: number, malam: number, kuat: number, kasar = 0.2): THREE.MeshStandardMaterial => {
    const m = pendar(siang, siang, kuat, kasar);
    pendarSemua.push({ m, siang: new THREE.Color(siang), malam: new THREE.Color(malam) });
    return m;
  };

  /* ---------- lantai ---------- */
  // Tanah gelap di luar supaya dari layar menu studio terlihat berdiri di atas sesuatu, bukan melayang di langit.
  const tanah = new THREE.Mesh(new THREE.PlaneGeometry(W + 40, D + 40), bahan(0x1a2030, 0.95, 0));
  tanah.rotation.x = -Math.PI / 2; tanah.position.y = -0.02; tanah.receiveShadow = true; akar.add(tanah);
  const dasar = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.5, D + 0.5), bahan(0xe6dfd3, 0.65, 0, 'plester'));
  dasar.rotation.x = -Math.PI / 2; dasar.receiveShadow = true; akar.add(dasar);
  for (const s of d.permukaan) if (s.jenis === 'inlay') akar.add(lempengLantai(s));

  /* ---------- dinding belakang, kiri, dan bibir depan ---------- */
  const belakang = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.4), plaster);
  belakang.position.set(0, H / 2, -HZ - 0.2); belakang.receiveShadow = true; dindingBelakang.add(belakang);
  const kiri = new THREE.Mesh(new THREE.BoxGeometry(0.4, H, D), plaster);
  kiri.position.set(-HX - 0.2, H / 2, 0); kiri.receiveShadow = true; dindingKiri.add(kiri);
  const bibir = new THREE.Mesh(geoBalokBulat(W, 0.34, 0.32, 0.12), trim);
  bibir.position.set(0, 0.17, HZ + 0.1); bibir.receiveShadow = true; akar.add(bibir);

  /* ---------- dinding kanan: tiga jendela lengkung panorama ---------- */
  dindingKanan.position.set(HX, 0, 0);
  const bentukDinding = new THREE.Shape();
  bentukDinding.moveTo(-HZ, 0); bentukDinding.lineTo(HZ, 0); bentukDinding.lineTo(HZ, H); bentukDinding.lineTo(-HZ, H); bentukDinding.closePath();
  const lebarLengkung = 3.6, R = lebarLengkung / 2, dasarY = 0.55, pegasY = 3.05;
  const sinar: THREE.MeshBasicMaterial[] = [];
  for (const cz of [-HZ * 5 / 9, 0, HZ * 5 / 9]) {
    const lubang = new THREE.Path();
    lubang.moveTo(cz - R, dasarY); lubang.lineTo(cz + R, dasarY); lubang.lineTo(cz + R, pegasY);
    lubang.absarc(cz, pegasY, R, 0, Math.PI, false); lubang.lineTo(cz - R, dasarY);
    bentukDinding.holes.push(lubang);
    const busur = new THREE.Mesh(new THREE.TorusGeometry(R, 0.075, 12, 28, Math.PI), trim);
    busur.rotation.y = Math.PI / 2; busur.position.set(0, pegasY, cz); dindingKanan.add(busur);
    for (const o of [-R, R]) kapsul(dindingKanan, 0.065, pegasY - dasarY, trim, 0, (pegasY + dasarY) / 2, cz + o);
    balok(dindingKanan, 0.38, 0.12, lebarLengkung + 0.24, 0.05, ek, -0.04, dasarY, cz);
    // Berkas sinar matahari menembus jendela; hilang di malam hari.
    const m = new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.11, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
    const berkas = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.2), m);
    berkas.position.set(-2.6, 2.0, cz); berkas.rotation.set(0.15, 0, -0.52); berkas.userData.dinamis = true;
    dindingKanan.add(berkas); sinar.push(m);
  }
  const geoDinding = new THREE.ExtrudeGeometry(bentukDinding, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 3, curveSegments: 24 });
  geoDinding.rotateY(-Math.PI / 2); geoDinding.translate(0.17, 0, 0);
  const dindingLengkung = new THREE.Mesh(geoDinding, plaster);
  dindingLengkung.castShadow = dindingLengkung.receiveShadow = true; dindingKanan.add(dindingLengkung);
  const kaca = new THREE.Mesh(new THREE.PlaneGeometry(D - 1, H - 0.6), new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.05, metalness: 0.05, transparent: true, opacity: 0.16, reflectivity: 0.9 }));
  kaca.rotation.y = -Math.PI / 2; kaca.position.set(0.05, H / 2, 0); kaca.userData.tanpaGaris = true; dindingKanan.add(kaca);
  const matLangit = new THREE.MeshBasicMaterial({ map: teksturLangit() });
  const langit = new THREE.Mesh(new THREE.PlaneGeometry(D * 2, 18), matLangit);
  langit.rotation.y = -Math.PI / 2; langit.position.set(7.5, 5.2, 0); langit.userData.tanpaGaris = true; langit.userData.dinamis = true;
  dindingKanan.add(langit);

  /* ---------- cermin pil bercahaya di dinding kiri ---------- */
  const cermin = new THREE.Group();
  cermin.position.set(-HX + 0.06, 1.85, -0.4); cermin.rotation.y = Math.PI / 2;
  const halo = new THREE.Mesh(geoLempeng(9.6, 2.45, 0.04, 1.22, 0.02), pendarBaru(0xffe8c2, 0x38bdf8, 1.5, 0.3));
  halo.position.z = -0.02; halo.userData.dinamis = true; cermin.add(halo);
  const bingkai = new THREE.Mesh(geoLempeng(9.35, 2.25, 0.08, 1.12, 0.03), ek); bingkai.position.z = 0.02; cermin.add(bingkai);
  const kacaCermin = new THREE.Mesh(geoLempeng(9.05, 1.98, 0.03, 0.99, 0.01), bahan(0xe2eef8, 0.05, 0.96)); kacaCermin.position.z = 0.08; cermin.add(kacaCermin);
  dindingKiri.add(cermin);

  /* ---------- papan nama pil di dinding belakang ---------- */
  const rangkaPapan = new THREE.Mesh(geoLempeng(4.4, 1.38, 0.14, 0.68, 0.05), trim);
  rangkaPapan.position.set(1.6, 3.65, -HZ + 0.08); dindingBelakang.add(rangkaPapan);
  const texPapan = teksturPapan(d.nama.toUpperCase());
  const papan = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.1), new THREE.MeshStandardMaterial({ map: texPapan, emissiveMap: texPapan, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.25 }));
  papan.position.set(1.6, 3.65, -HZ + 0.205); papan.userData.tanpaGaris = true; dindingBelakang.add(papan);

  /* ---------- plafon: cove pil bercahaya dan bola lampu gantung ---------- */
  const atap = new THREE.Mesh(new THREE.PlaneGeometry(W, D), bahan(0xe8e2d8, 0.9, 0, 'plester'));
  atap.rotation.x = Math.PI / 2; atap.position.y = H; atap.userData.tanpaGaris = true; plafon.add(atap);
  const NEON = [0x38bdf8, 0xf472b6, 0xfbbf24];
  const cove = [{ x: -5.8, w: 3.4 }, { x: 0.8, w: 3.4 }, { x: 7.4, w: 3.0 }].map((c) => ({ ...c, x: (c.x * HX) / 11 }));
  const panjangCove = (10.5 * HZ) / 9;
  cove.forEach((c, i) => {
    const neon = NEON[i] as number;
    const rangka = new THREE.Mesh(geoLempeng(c.w + 0.35, panjangCove + 0.35, 0.16, (c.w + 0.35) / 2, 0.05), plaster);
    rangka.rotation.x = Math.PI / 2; rangka.position.set(c.x, H - 0.08, -0.5); plafon.add(rangka);
    const cahaya = new THREE.Mesh(geoLempeng(c.w, panjangCove, 0.06, c.w / 2, 0.02), pendarBaru(0xfff3dc, neon, 1.45));
    cahaya.rotation.x = Math.PI / 2; cahaya.position.set(c.x, H - 0.15, -0.5); cahaya.userData.dinamis = true; plafon.add(cahaya);
    for (const pz of [-3.2, 2.2]) {
      const tali = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.95, 8), trim); tali.position.set(c.x, H - 0.62, -0.5 + pz); plafon.add(tali);
      const bolaLampu = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 16), pendarBaru(0xffe8c2, neon, 1.6, 0.15));
      bolaLampu.scale.set(1.15, 0.85, 1.15); bolaLampu.position.set(c.x, H - 1.12, -0.5 + pz); bolaLampu.userData.dinamis = true; plafon.add(bolaLampu);
    }
  });

  /* ---------- lampu ---------- */
  // Lampu isi hangat (siang) dan lampu neon dari denah (malam); kekuatannya digeser `aturMalam`.
  const isi = new THREE.PointLight(0xfff6e5, 0.55, 22, 1.4); isi.position.set(-4, 4.3, 0); scene.add(isi);
  const neonLampu = d.lampu.map((l) => { const p = new THREE.PointLight(l.warna, l.kuat, 18, 1.4); p.position.set(l.x, l.y, l.z); scene.add(p); return { p, kuat: l.kuat }; });

  /* ---------- perabot ---------- */
  for (const p of d.perabot) buatPerabot(akar, p);

  for (const g of [akar, dindingBelakang, dindingKiri, dindingKanan, plafon]) gabungStatis(g);

  const hasil: Gedung3D = {
    interaksi: interaksiDari(d), lantai2Terlihat: false,
    perbarui(_t, pos, _masuk, kamera) {
      // Dinding yang berada di antara kamera dan pemain disembunyikan, seperti rumah boneka.
      const dalam = dalamGedung(d.gedung, pos.x, pos.z);
      dindingBelakang.visible = !(dalam && kamera.z < -HZ + 0.2);
      dindingKiri.visible = !(dalam && kamera.x < -HX + 0.2);
      dindingKanan.visible = !(dalam && kamera.x > HX - 0.2);
      plafon.visible = !(kamera.y > H - 0.1 && !dalam) && kamera.y < H + 0.5;
    },
    aturMalam(k) {
      for (const b of pendarSemua) {
        b.m.color.copy(b.siang).lerp(b.malam, k);
        b.m.emissive.copy(b.siang).lerp(b.malam, k);
        b.m.emissiveIntensity = 1.35 + (2.25 - 1.35) * k;
      }
      for (const m of sinar) m.opacity = 0.11 * (1 - k);
      matLangit.color.setHex(0xffffff).lerp(new THREE.Color(0x17203d), k);
      isi.intensity = 0.55 + (0.14 - 0.55) * k;
      for (const n of neonLampu) n.p.intensity = n.kuat * k;
    },
  };
  return hasil;
}
