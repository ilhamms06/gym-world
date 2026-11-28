/** Gambar yang dilukis lewat kanvas: pemandangan di luar jendela, mural, dan poster. Semuanya tekstur datar, tanpa berkas gambar. */
import * as THREE from 'three';
import { css, PALET } from '../data/palet';
import { acak, tekstur } from './bahan';

const TINTA = '#1B2352';

/**
 * Kota kartun di balik jendela: langit, awan, dua lapis gedung, pohon, dan bingkai biru tiap 2 m.
 * Satu satuan gambar mewakili 6 m (tiga jendela), berulang ke samping.
 */
export function lukisKota(): THREE.CanvasTexture {
  const W = 768, H = 300;
  const t = tekstur(W, H, (x) => {
    const g = x.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#8CCBFF'); g.addColorStop(0.65, '#D6EEFF'); g.addColorStop(1, '#F4FAFF');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    const r = acak(7);
    // awan
    x.fillStyle = 'rgba(255,255,255,.95)';
    for (const [cx, cy, s] of [[110, 60, 1], [420, 40, 0.8], [640, 85, 1.1]] as const) {
      for (const [dx, dy, rr] of [[0, 0, 26], [28, 6, 20], [-26, 8, 18], [8, -10, 18]] as const) { x.beginPath(); x.arc(cx + dx * s, cy + dy * s, rr * s, 0, 7); x.fill(); }
    }
    const dasar = H * 0.84;
    // gedung jauh dan dekat, dengan jendela kecil
    const deret = (warna: string, jendela: string, tinggiMin: number, tinggiMaks: number, lebarMin: number, lebarMaks: number) => {
      for (let px = -10; px < W; px += lebarMin + r() * (lebarMaks - lebarMin)) {
        const w = lebarMin + r() * (lebarMaks - lebarMin), h = tinggiMin + r() * (tinggiMaks - tinggiMin);
        x.fillStyle = warna; x.fillRect(px, dasar - h, w, h);
        x.fillStyle = jendela;
        for (let jy = dasar - h + 8; jy < dasar - 10; jy += 14) for (let jx = px + 6; jx < px + w - 8; jx += 12) x.fillRect(jx, jy, 6, 7);
      }
    };
    deret('#A9C6EC', '#CFE2F8', 60, 130, 34, 60);
    deret('#7C9FD6', '#BCD4F5', 70, 150, 40, 70);
    // pohon
    for (let px = 20; px < W; px += 70 + r() * 80) {
      const s = 0.8 + r() * 0.7;
      x.fillStyle = '#8A5A44'; x.fillRect(px - 3 * s, dasar - 24 * s, 6 * s, 28 * s);
      for (const [dx, dy, rr, c] of [[0, -34, 22, '#4FAE5A'], [-14, -22, 16, '#5DBB63'], [14, -22, 16, '#5DBB63'], [0, -48, 14, '#6BC870']] as const) {
        x.fillStyle = c; x.beginPath(); x.arc(px + dx * s, dasar + dy * s, rr * s, 0, 7); x.fill();
      }
    }
    x.fillStyle = '#6CC079'; x.fillRect(0, dasar, W, H - dasar);
    // bingkai biru dan ambang bawah
    x.fillStyle = css(PALET.biruTua);
    for (let i = 0; i < 3; i++) x.fillRect(i * (W / 3) - 6, 0, 12, H);
    x.fillStyle = TINTA; x.fillRect(0, H - 12, W, 12);
    x.strokeStyle = TINTA; x.lineWidth = 3;
    for (let i = 0; i < 3; i++) { x.beginPath(); x.moveTo(i * (W / 3) - 6, 0); x.lineTo(i * (W / 3) - 6, H); x.moveTo(i * (W / 3) + 6, 0); x.lineTo(i * (W / 3) + 6, H); x.stroke(); }
  });
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

const huruf = (px: number) => `italic 800 ${px}px "Barlow Condensed", "Arial Narrow", Arial, sans-serif`;

/** Mural besar di dinding: spanduk putih, huruf biru miring bertumpuk, garis jingga di bawah, percikan kecil. */
export function lukisMural(teks: string, w: number, h: number): THREE.CanvasTexture {
  const PX = 128;
  return tekstur(Math.round(w * PX), Math.round(h * PX), (x) => {
    const W = w * PX, H = h * PX;
    x.fillStyle = '#F6F8FF'; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 22); x.fill();
    x.fillStyle = css(PALET.jingga); x.fillRect(4, H - 4 - H * 0.12, W - 8, H * 0.12);
    x.strokeStyle = TINTA; x.lineWidth = 6; x.beginPath(); x.roundRect(4, 4, W - 8, H - 8, 22); x.stroke();
    const baris = teks.split(' ');
    const tinggi = (H * 0.78) / baris.length;
    x.textBaseline = 'middle'; x.textAlign = 'left'; x.lineJoin = 'round';
    baris.forEach((b, i) => {
      x.font = huruf(tinggi * 1.02);
      const lebar = x.measureText(b).width, kiri = W * 0.1 + i * W * 0.1;
      const y = H * 0.1 + tinggi * (i + 0.5) + 4;
      x.lineWidth = 12; x.strokeStyle = '#fff'; x.strokeText(b, kiri, y);
      const gr = x.createLinearGradient(0, y - tinggi / 2, 0, y + tinggi / 2);
      gr.addColorStop(0, '#4a78ee'); gr.addColorStop(1, css(PALET.biruTua));
      x.fillStyle = gr; x.fillText(b, kiri, y);
      if (i === 0) {
        x.strokeStyle = css(PALET.jingga); x.lineWidth = 7; x.lineCap = 'round';
        for (const [dx, dy, ex, ey] of [[0.04, -0.34, 0.1, -0.5], [0.1, -0.28, 0.18, -0.4]] as const) { x.beginPath(); x.moveTo(kiri + lebar + W * dx, y + tinggi * dy); x.lineTo(kiri + lebar + W * ex, y + tinggi * ey); x.stroke(); }
      }
    });
  });
}

/** Poster navy dengan dumbbell kecil, teks miring putih dan jingga, dan garis lengkung jingga di bawahnya. */
export function lukisPoster(teks: string, w: number, h: number): THREE.CanvasTexture {
  const PX = 128;
  return tekstur(Math.round(w * PX), Math.round(h * PX), (x) => {
    const W = w * PX, H = h * PX;
    x.fillStyle = '#243070'; x.beginPath(); x.roundRect(3, 3, W - 6, H - 6, 12); x.fill();
    x.strokeStyle = TINTA; x.lineWidth = 6; x.stroke();
    x.fillStyle = '#fff';
    const dx = W / 2, dy = H * 0.2, u = W / 22;
    for (const [ox, oy, ow, oh] of [[-6.5, -2, 1.4, 4], [-5, -3, 1.4, 6], [-3.5, -0.5, 7, 1], [3.6, -3, 1.4, 6], [5.1, -2, 1.4, 4]] as const) x.fillRect(dx + ox * u, dy + oy * u, ow * u, oh * u);
    const baris = teks.split('\n');
    const tinggi = Math.min(H * 0.17, (W * 0.88) / 7);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    baris.forEach((b, i) => {
      x.font = huruf(tinggi);
      x.save(); x.translate(W / 2, H * 0.46 + i * tinggi * 1.05); x.rotate(-0.08);
      x.fillStyle = i === baris.length - 1 ? css(PALET.jingga) : '#fff'; x.fillText(b, 0, 0); x.restore();
    });
    x.strokeStyle = css(PALET.jingga); x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(W * 0.2, H * 0.82); x.quadraticCurveTo(W * 0.5, H * 0.74, W * 0.8, H * 0.8); x.stroke();
  });
}
