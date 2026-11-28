/**
 * Latar pembuat karakter: sudut ruang ganti (loker biru, bangku kayu, botol, tanaman, poster, jendela) berdiri di depan
 * gedung, di belakang karakter. Hanya tampil di mode `karakter`; menutupi tampak depan gedung yang tidak relevan di sana. Karakter berdiri di z=19 (lihat main.ts), 4,4 m di depannya.
 */
import * as THREE from 'three';
import { PALET } from '../data/palet';
import { bahan, datar, kotak, silinder, toon } from './bahan';
import { gabungStatis } from './gabung';
import { lukisKota, lukisPoster } from './lukisan';
import { buatPerabot } from './perabot';

export function buatRuangGanti(scene: THREE.Scene): THREE.Group {
  const g = new THREE.Group();
  g.position.set(0, 0, 14.6); g.visible = false;
  const putih = bahan(0xf3f6ff), biru = bahan(PALET.biru), biruTua = bahan(PALET.biruTua), jingga = bahan(PALET.jingga), gelap = bahan(PALET.arang), kayu = bahan(0xc98f55);

  // lantai ubin biru muda di bawah karakter, dinding putih berpita, jendela berlukisan kota
  const ubin = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d') as CanvasRenderingContext2D;
    x.fillStyle = '#C6D4F5'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#D4E0FA'; x.fillRect(0, 0, 32, 32); x.fillRect(32, 32, 32, 32);
    x.strokeStyle = '#9FB6E6'; x.lineWidth = 2; x.strokeRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(7, 4); t.magFilter = THREE.NearestFilter;
    return t;
  })();
  g.add(datar(20, 10, toon({ map: ubin }), 0, 0.03, 4.4));
  kotak(g, 22, 8, 0.4, putih, 0, 0, 0);
  kotak(g, 22, 1.0, 0.5, biru, 0, 0, 0.05);
  kotak(g, 22, 0.2, 0.52, jingga, 0, 1.0, 0.05);
  const kota = lukisKota(); kota.repeat.set(1, 1);
  const jendela = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshBasicMaterial({ map: kota }));
  jendela.position.set(6.5, 3.0, 0.22); jendela.userData.tanpaGaris = true; g.add(jendela);
  kotak(g, 6.3, 0.2, 0.3, biruTua, 6.5, 4.15, 0.2); kotak(g, 6.3, 0.2, 0.3, biruTua, 6.5, 1.75, 0.2);

  // loker biru berderet, dengan lubang udara dan pegangan
  for (let i = 0; i < 6; i++) {
    const x = -7.6 + i * 1.0;
    kotak(g, 0.92, 2.5, 0.7, i % 2 ? biruTua : biru, x, 0, 0.55);
    for (let k = 0; k < 3; k++) kotak(g, 0.5, 0.05, 0.04, gelap, x, 1.85 + k * 0.12, 0.92);
    kotak(g, 0.05, 0.28, 0.06, bahan(PALET.logam), x + 0.3, 1.1, 0.93);
  }
  // bangku kayu, botol FTL, tanaman, poster
  kotak(g, 2.6, 0.14, 0.7, kayu, -5.0, 0.55, 1.7);
  for (const dx of [-1.1, 1.1]) kotak(g, 0.12, 0.55, 0.55, gelap, -5.0 + dx, 0, 1.7);
  silinder(g, 0.13, 0.46, bahan(0xdcecff), -6.0, 0.8, 1.7, 0, 0, 14); silinder(g, 0.1, 0.1, biru, -6.0, 1.08, 1.7, 0, 0, 12);
  buatPerabot(g, { jenis: 'tanaman', x: 1.2, z: 0.9, rot: 0, lantai: 0 });
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.3), new THREE.MeshBasicMaterial({ map: lukisPoster('STRONGER\nTOGETHER', 1.7, 2.3) }));
  poster.position.set(2.7, 2.5, 0.22); poster.userData.tanpaGaris = true; g.add(poster);

  gabungStatis(g);
  scene.add(g);
  return g;
}

