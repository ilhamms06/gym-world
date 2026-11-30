/**
 * Latar pembuat karakter "Studio 3D" (mockup pemilik gym_world_studio_3d_character_creator.html): lantai karet berbintik,
 * dinding krem dengan tiga jendela lengkung berlangit senja, pilar kayu ek, cove LED hangat, rak dumbbell, dan pedestal
 * bercahaya tempat karakter berdiri. Karakter berdiri di z=19 (lihat main.ts); pedestal tepat di bawahnya.
 * Hanya tampil di mode `karakter`. Lampunya ada di dalam grup, jadi ikut mati saat grup disembunyikan.
 */
import * as THREE from 'three';
import { acak, balok, bola, geoBalokBulat, kapsul, tekstur } from './bahan';
import { gabungStatis } from './gabung';

/** Tinggi permukaan pedestal: karakter dinaikkan sebanyak ini di mode karakter. */
export const TINGGI_PEDESTAL = 0.14;

function lantaiBintik(): THREE.MeshStandardMaterial {
  const r = acak(83);
  const map = tekstur(1024, 1024, (x) => {
    x.fillStyle = '#252932'; x.fillRect(0, 0, 1024, 1024);
    const titik = ['#64748B', '#94A3B8', '#CBD5E1', '#D6B89A', '#475569', '#E2D2C0'];
    for (let i = 0; i < 16000; i++) {
      x.fillStyle = titik[Math.floor(r() * titik.length)] as string; x.globalAlpha = 0.22 + r() * 0.45;
      x.beginPath(); x.arc(r() * 1024, r() * 1024, 0.9 + r() * 1.9, 0, Math.PI * 2); x.fill();
    }
    x.globalAlpha = 1;
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(5, 5);
  return new THREE.MeshStandardMaterial({ map, roughness: 0.46, metalness: 0.1 });
}

function langitSenja(): THREE.CanvasTexture {
  return tekstur(1024, 512, (x) => {
    const g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#3C4F72'); g.addColorStop(0.28, '#6B82A8'); g.addColorStop(0.55, '#C8A79D');
    g.addColorStop(0.74, '#F0BE93'); g.addColorStop(0.88, '#E0A37D'); g.addColorStop(1, '#5A555C');
    x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    x.fillStyle = 'rgba(255,232,210,.25)';
    for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(i * 80 + 20, 160 + Math.sin(i) * 45, 95, 20, 0, 0, Math.PI * 2); x.fill(); }
    x.fillStyle = 'rgba(54,60,74,.72)'; x.beginPath(); x.moveTo(0, 512);
    for (let px = 0; px <= 1024; px += 24) x.lineTo(px, 368 + Math.sin(px * 0.012) * 18 + Math.cos(px * 0.035) * 10);
    x.lineTo(1024, 512); x.closePath(); x.fill();
  });
}

function kayuEk(): THREE.MeshStandardMaterial {
  const r = acak(89);
  const map = tekstur(512, 512, (x) => {
    x.fillStyle = '#B8895C'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 65; i++) {
      x.strokeStyle = i % 2 === 0 ? 'rgba(110,68,34,.16)' : 'rgba(235,200,160,.14)'; x.lineWidth = 2 + r() * 4;
      const px = r() * 512; x.beginPath(); x.moveTo(px, 0); x.bezierCurveTo(px + (r() - 0.5) * 18, 170, px + (r() - 0.5) * 18, 340, px, 512); x.stroke();
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshStandardMaterial({ map, roughness: 0.44, metalness: 0.04 });
}

export function buatRuangGanti(scene: THREE.Scene): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 0, 19); g.visible = false;
  const krem = new THREE.MeshStandardMaterial({ color: 0xddd4c6, roughness: 0.78, metalness: 0.04 });
  const ek = kayuEk();
  const led = new THREE.MeshStandardMaterial({ color: 0xfff7e6, emissive: 0xffe6bd, emissiveIntensity: 2.1, roughness: 0.2 });
  const kusen = new THREE.MeshStandardMaterial({ color: 0x4a4e59, roughness: 0.45, metalness: 0.35 });

  const lantai = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), lantaiBintik());
  lantai.rotation.x = -Math.PI / 2; lantai.position.y = 0.005; lantai.receiveShadow = true; g.add(lantai);

  const langit = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 10, 48, 1, true, Math.PI * 0.55, Math.PI * 0.9), new THREE.MeshBasicMaterial({ map: langitSenja(), side: THREE.BackSide }));
  langit.position.set(0, 3.2, -1.5); langit.userData.tanpaGaris = true; langit.userData.dinamis = true; g.add(langit);
  // Gedung gym berdiri di belakang studio; bidang langit tepat di balik dinding menutupinya supaya jendela hanya menampakkan senja.
  const latarJendela = new THREE.Mesh(new THREE.PlaneGeometry(22, 6.5), new THREE.MeshBasicMaterial({ map: langitSenja() }));
  latarJendela.position.set(1.35, 2.6, -4.6); latarJendela.userData.tanpaGaris = true; latarJendela.userData.dinamis = true; g.add(latarJendela);

  // Dinding belakang dengan tiga jendela lengkung panorama. Mockup menaruh karakter di x = -1,35; di sini karakter di
  // pusat grup, jadi semua isi latar digeser +1,35 supaya susunannya sama.
  const bentuk = new THREE.Shape();
  bentuk.moveTo(-10.5, 0); bentuk.lineTo(10.5, 0); bentuk.lineTo(10.5, 5.2); bentuk.lineTo(-10.5, 5.2); bentuk.closePath();
  const lebar = 2.75, R = lebar / 2, dasarY = 0.65, pegasY = 2.05;
  for (const cx of [-4.2, -0.35, 3.5].map((x) => x + 1.35)) {
    const lubang = new THREE.Path();
    lubang.moveTo(cx - R, dasarY); lubang.lineTo(cx + R, dasarY); lubang.lineTo(cx + R, pegasY); lubang.absarc(cx, pegasY, R, 0, Math.PI, false); lubang.lineTo(cx - R, dasarY);
    bentuk.holes.push(lubang);
    const ambang = new THREE.Mesh(geoBalokBulat(lebar + 0.16, 0.1, 0.42, 0.04), krem); ambang.position.set(cx, dasarY, -3.55); g.add(ambang);
    const busur = new THREE.Mesh(new THREE.TorusGeometry(R, 0.04, 10, 28, Math.PI), kusen); busur.position.set(cx, pegasY, -3.65); g.add(busur);
  }
  const dinding = new THREE.Mesh(new THREE.ExtrudeGeometry(bentuk, { depth: 0.42, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 24 }), krem);
  dinding.position.set(0, 0, -3.95); dinding.receiveShadow = true; g.add(dinding);
  for (const px of [-6.1, -2.28, 1.58, 5.45].map((x) => x + 1.35)) {
    const pilar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 5.2, 24), ek); pilar.position.set(px, 2.6, -3.45); pilar.castShadow = pilar.receiveShadow = true; g.add(pilar);
  }

  // Plafon dan cove LED hangat melengkung.
  const plafon = new THREE.Mesh(new THREE.PlaneGeometry(24, 14), krem); plafon.rotation.x = Math.PI / 2; plafon.position.set(1.35, 4.7, -1); g.add(plafon);
  const kurva = new THREE.CatmullRomCurve3([new THREE.Vector3(-6.65, 4.32, -2.2), new THREE.Vector3(-1.15, 4.32, -1.8), new THREE.Vector3(3.55, 4.32, -2.4), new THREE.Vector3(9.35, 4.32, -1.5)]);
  const cove = new THREE.Mesh(new THREE.TubeGeometry(kurva, 40, 0.18, 12, false), krem); cove.scale.set(1, 0.45, 1); g.add(cove);
  const strip = new THREE.Mesh(new THREE.TubeGeometry(kurva, 40, 0.035, 8, false), led); strip.position.y = -0.06; strip.userData.tanpaGaris = true; g.add(strip);
  balok(g, 3.4, 0.05, 0.14, 0.02, led, 3.15, 4.65, -0.8).rotation.y = 0.24;

  // Rak dumbbell di latar.
  const rak = new THREE.Group(); rak.position.set(1.7, 0, -2.85); rak.rotation.y = 0.12; g.add(rak);
  const logamGelap = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.42, metalness: 0.55 });
  const krom = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.18, metalness: 0.88 });
  for (const rx of [-0.78, 0.78]) kapsul(rak, 0.035, 0.65, logamGelap, rx, 0.36, 0);
  for (const sy of [0.36, 0.64]) {
    balok(rak, 1.68, 0.05, 0.24, 0.02, logamGelap, 0, sy, 0);
    for (let i = -3; i <= 3; i++) {
      kapsul(rak, 0.015, 0.14, krom, i * 0.22, sy + 0.08, 0, Math.PI / 2);
      for (const dz of [-0.08, 0.08]) bola(rak, 0.055, logamGelap, i * 0.22, sy + 0.08, dz, 1, 1, 1, 12);
    }
  }

  // Pedestal bercahaya di bawah karakter (pusat grup).
  const dasar = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.98, 0.07, 48), new THREE.MeshStandardMaterial({ color: 0x3a4150, roughness: 0.35, metalness: 0.55 }));
  dasar.position.y = 0.035; dasar.receiveShadow = true; g.add(dasar);
  const atas = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.88, 0.07, 48), new THREE.MeshStandardMaterial({ color: 0xc8ced8, roughness: 0.28, metalness: 0.35 }));
  atas.position.y = 0.105; atas.receiveShadow = true; g.add(atas);
  // Di bawah ambang bloom (1,6): cincin menyala tanpa membanjiri layar.
  const cincinMat = new THREE.MeshStandardMaterial({ color: 0xfff8e8, emissive: 0xffe8c2, emissiveIntensity: 1.1, roughness: 0.15 });
  for (const [r, t, y] of [[0.75, 0.02, 0.142], [0.88, 0.01, 0.072]] as const) {
    const c = new THREE.Mesh(new THREE.TorusGeometry(r, t, 14, 48), cincinMat); c.rotation.x = Math.PI / 2; c.position.y = y; c.userData.tanpaGaris = true; g.add(c);
  }

  // Cahaya studio senja: kunci hangat dari kiri depan, isi biru dari belakang, langit isi, dan lampu pedestal.
  // Adegan utama bernuansa malam; lampu ini (di dalam grup, jadi hanya menyala di mode karakter) membuat studio hangat seperti mockup.
  const kunci = new THREE.PointLight(0xffe6c8, 26, 14, 1.6); kunci.position.set(-3.2, 4.2, 3.2); g.add(kunci);
  const tepi = new THREE.PointLight(0xa5c8ff, 9, 10, 1.6); tepi.position.set(3, 3, -2.5); g.add(tepi);
  const sorot = new THREE.PointLight(0xfff0d4, 0.35, 3.2); sorot.position.set(0, 0.35, 0.9); g.add(sorot);
  g.add(new THREE.HemisphereLight(0xfff6e8, 0x3a4154, 0.6));

  gabungStatis(g);
  scene.add(g);
  return g;
}
