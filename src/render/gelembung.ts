/**
 * Gelembung di atas kepala: teks chat atau emote. Satu gelembung per pemain; yang baru menggantikan yang lama, dan
 * semuanya hilang sendiri. Dikelola terpisah dari avatar supaya pemain sendiri dan pemain lain memakai cara yang sama.
 */
import * as THREE from 'three';
import type { EmoteKode } from '../sim/protokol';
import { tekstur } from './bahan';

export const GAMBAR_EMOTE: Record<EmoteKode, string> = { sapa: '👋', semangat: '💪', jempol: '👍', capek: '😮‍💨', tawa: '😂' };
export const NAMA_EMOTE: Record<EmoteKode, string> = { sapa: 'Sapa', semangat: 'Semangat', jempol: 'Jempol', capek: 'Capek', tawa: 'Tawa' };

const LEBAR_TEKS_PX = 400, TINGGI_BARIS = 38, BATAS_BARIS = 3;
const TAHAN_CHAT_S = 5, TAHAN_EMOTE_S = 3;
const FONT = '800 28px "Plus Jakarta Sans", Arial, sans-serif';

/** Pecah teks menjadi baris selebar `lebar`; kata yang lebih panjang dari satu baris dipotong. */
export function bungkus(c: CanvasRenderingContext2D, teks: string, lebar: number): string[] {
  const baris: string[] = [];
  let sekarang = '';
  for (const kata of teks.split(' ')) {
    let k = kata;
    while (c.measureText(k).width > lebar) {
      let n = k.length; while (n > 1 && c.measureText(k.slice(0, n)).width > lebar) n--;
      if (sekarang) { baris.push(sekarang); sekarang = ''; }
      baris.push(k.slice(0, n)); k = k.slice(n);
    }
    const coba = sekarang ? `${sekarang} ${k}` : k;
    if (c.measureText(coba).width <= lebar) sekarang = coba; else { baris.push(sekarang); sekarang = k; }
  }
  if (sekarang) baris.push(sekarang);
  if (baris.length > BATAS_BARIS) { baris.length = BATAS_BARIS; baris[BATAS_BARIS - 1] = `${baris[BATAS_BARIS - 1]!.replace(/.{1,2}$/, '')}…`; }
  return baris;
}

function lukisChat(teks: string): THREE.Sprite {
  const ukur = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  ukur.font = FONT;
  const baris = bungkus(ukur, teks, LEBAR_TEKS_PX);
  const lebar = Math.min(LEBAR_TEKS_PX, Math.max(...baris.map((b) => ukur.measureText(b).width))) + 44;
  const tinggi = baris.length * TINGGI_BARIS + 30, W = 512, H = 192;
  const tex = tekstur(W, H, (c) => {
    const x0 = (W - lebar) / 2, y0 = H - tinggi - 18;
    c.fillStyle = '#fff'; c.strokeStyle = '#1B2352'; c.lineWidth = 5; c.lineJoin = 'round';
    c.beginPath(); c.roundRect(x0, y0, lebar, tinggi, 22);
    c.moveTo(W / 2 - 12, y0 + tinggi); c.lineTo(W / 2, y0 + tinggi + 14); c.lineTo(W / 2 + 12, y0 + tinggi);
    c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(W / 2 - 10, y0 + tinggi - 4, 20, 8);
    c.fillStyle = '#1B2352'; c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    baris.forEach((b, i) => c.fillText(b, W / 2, y0 + 15 + TINGGI_BARIS / 2 + i * TINGGI_BARIS));
  });
  return sprite(tex, 2.1, 2.1 * (H / W));
}

function lukisEmote(kode: EmoteKode): THREE.Sprite {
  const S = 160;
  const tex = tekstur(S, S, (c) => {
    c.fillStyle = '#fff'; c.strokeStyle = '#1B2352'; c.lineWidth = 5; c.lineJoin = 'round';
    c.beginPath(); c.roundRect(14, 8, S - 28, S - 48, 28);
    c.moveTo(S / 2 - 12, S - 40); c.lineTo(S / 2, S - 24); c.lineTo(S / 2 + 12, S - 40);
    c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.fillRect(S / 2 - 10, S - 44, 20, 8);
    c.font = '72px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(GAMBAR_EMOTE[kode], S / 2, 58);
  });
  return sprite(tex, 0.9, 0.9);
}

function sprite(tex: THREE.Texture, w: number, h: number): THREE.Sprite {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(w, h, 1); s.center.set(0.5, 0); s.renderOrder = 11; s.userData.tanpaGaris = true;
  return s;
}

interface Aktif { s: THREE.Sprite; sisa: number; lama: number }
/** Posisi kepala sebuah pemain, atau null kalau tidak ada. `tampil` salah kalau pemainnya di lantai yang tidak terlihat atau disenyapkan. */
export type PosisiKepala = (id: string) => { x: number; y: number; z: number; tampil: boolean } | null;

export class Gelembung {
  private peta = new Map<string, Aktif>();
  constructor(private scene: THREE.Scene, private posisi: PosisiKepala) {}

  chat(id: string, teks: string): void { this.pasang(id, lukisChat(teks), TAHAN_CHAT_S); }
  emote(id: string, kode: EmoteKode): void { this.pasang(id, lukisEmote(kode), TAHAN_EMOTE_S); }

  hapus(id: string): void {
    const a = this.peta.get(id); if (!a) return;
    this.scene.remove(a.s); a.s.material.map?.dispose(); a.s.material.dispose();
    this.peta.delete(id);
  }
  daftar(): THREE.Sprite[] { return [...this.peta.values()].map((a) => a.s); }
  bersihkan(): void { for (const id of [...this.peta.keys()]) this.hapus(id); }

  perbarui(dt: number): void {
    for (const [id, a] of this.peta) {
      a.sisa -= dt;
      const p = this.posisi(id);
      if (a.sisa <= 0 || !p) { this.hapus(id); continue; }
      a.s.visible = p.tampil;
      a.s.position.set(p.x, p.y + 2.65, p.z); // di atas label nama (2,3 m)
      // Memudar di 0,5 detik terakhir, dan muncul membesar di 0,15 detik pertama.
      const masuk = Math.min(1, (a.lama - a.sisa) / 0.15);
      a.s.material.opacity = Math.min(1, a.sisa / 0.5);
      const w = a.s.userData.w as number, h = a.s.userData.h as number;
      a.s.scale.set(w * (0.6 + 0.4 * masuk), h * (0.6 + 0.4 * masuk), 1);
    }
  }

  private pasang(id: string, s: THREE.Sprite, tahan: number): void {
    this.hapus(id);
    s.userData.w = s.scale.x; s.userData.h = s.scale.y;
    this.scene.add(s);
    this.peta.set(id, { s, sisa: tahan, lama: tahan });
  }
}
