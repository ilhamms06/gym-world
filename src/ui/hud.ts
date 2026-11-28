import type { DefAlat } from '../data/alat';
import type { Gedung } from '../sim/denah';
import { ENERGI_MAKS, xpUntuk, type Pemain } from '../sim/state';
import type { Profil } from '../sim/profil';
import { gambarPotret } from './potret';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const pasangPotret = (pr: Profil): void => gambarPotret($('potret') as unknown as HTMLCanvasElement, pr);

export function perbaruiHud(p: Pemain): void {
  $('enI').style.width = `${(p.energi / ENERGI_MAKS) * 100}%`;
  $('xpI').style.width = `${Math.min(100, (p.xp / xpUntuk(p.lv)) * 100)}%`;
  $('xpT').textContent = `Lv. ${p.lv}`;
  // Stat disimpan sebagai pecahan (1,0 = awal); ditampilkan x10 supaya terbaca sebagai angka bulat.
  $('stK').textContent = String(Math.round(p.kekuatan * 10));
  $('stS').textContent = String(Math.round(p.stamina * 10));
  $('stL').textContent = `${Math.round(p.lemak * 100)}%`;
  $('stO').textContent = `${Math.round(p.otot * 100)}%`;
}

/** Penunjuk jumlah pemain di ruang. `null` = tanpa multiplayer (disembunyikan); `putus` = sedang menyambung ulang. */
export function tampilkanOnline(jumlah: number | null, putus = false): void {
  const el = $('online');
  el.hidden = jumlah === null;
  el.classList.toggle('putus', putus);
  if (jumlah !== null) el.textContent = putus ? 'Menyambung...' : `${jumlah} online`;
}

let ttdPrompt = '';
export function tampilkanPrompt(teks: string | null, aktif = true): void {
  const el = $('prompt'), ttd = `${teks}|${aktif}`;
  if (ttd === ttdPrompt) return;
  ttdPrompt = ttd;
  el.style.display = teks ? 'flex' : 'none';
  el.classList.toggle('mati', !aktif);
  if (teks) $('promptTeks').textContent = teks;
  $('tombolAksi').classList.toggle('siap', !!teks && aktif);
}

export function tampilkanProgres(frac: number | null, nama = ''): void {
  const el = $('progres');
  el.style.display = frac === null ? 'none' : 'block';
  if (frac !== null) { $('progresI').style.width = `${frac * 100}%`; $('progresN').textContent = nama; }
}

export function toast(teks: string, jenis: '' | 'b' | 'r' = ''): void {
  const d = document.createElement('div');
  d.className = jenis; d.textContent = teks;
  $('toast').appendChild(d);
  setTimeout(() => d.remove(), 2600);
}

/** Teks komik besar di tengah layar, seperti "2 HITS!": muncul membal lalu menghilang. */
export function teksKomik(teks: string, gaya: '' | 'lv' = ''): void {
  const d = document.createElement('div');
  d.className = `komik ${gaya}`; d.textContent = teks;
  $('komik').appendChild(d);
  setTimeout(() => d.remove(), 1500);
}

/* ---------- radar bundar ---------- */
let radarGedung: Gedung | null = null, radarAlat: DefAlat[] = [];
/** Denah dan alat yang digambar radar; dipanggil sekali saat club dimuat. */
export function pasangPeta(g: Gedung, alat: DefAlat[]): void { radarGedung = g; radarAlat = alat; }
const radar = $('mini') as unknown as HTMLCanvasElement;
const rx = radar.getContext('2d') as CanvasRenderingContext2D;
const JANGKAU = 20; // meter dari pemain sampai tepi radar

/** Radar berputar mengikuti kamera: atas = arah pandang. */
export function gambarPeta(px: number, pz: number, yawKam: number, yawBadan: number, lantai: 0 | 1): void {
  const S = radar.width, c = S / 2, R = c - 5, k = R / JANGKAU;
  const cs = Math.cos(yawKam), sn = Math.sin(yawKam);
  // titik dunia -> piksel radar (kanan = (cos,-sin), maju = (-sin,-cos))
  const T = (x: number, z: number) => {
    const dx = x - px, dz = z - pz;
    return { x: c + (dx * cs - dz * sn) * k, y: c - (-dx * sn - dz * cs) * k };
  };
  rx.clearRect(0, 0, S, S);
  rx.save();
  rx.beginPath(); rx.arc(c, c, R, 0, 7); rx.clip();
  rx.fillStyle = '#0d4a3a'; rx.fillRect(0, 0, S, S);

  const poli = (pts: [number, number][], warna: string) => {
    rx.fillStyle = warna; rx.beginPath();
    pts.forEach(([x, z], i) => { const q = T(x, z); if (i) rx.lineTo(q.x, q.y); else rx.moveTo(q.x, q.y); });
    rx.closePath(); rx.fill();
  };
  if (radarGedung) { const { hx, hz } = radarGedung; poli([[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]], '#2fb5a8'); }

  // grid radar
  rx.strokeStyle = 'rgba(120,255,200,.35)'; rx.lineWidth = 1;
  for (const r of [R * 0.33, R * 0.66]) { rx.beginPath(); rx.arc(c, c, r, 0, 7); rx.stroke(); }
  rx.beginPath(); rx.moveTo(c, c - R); rx.lineTo(c, c + R); rx.moveTo(c - R, c); rx.lineTo(c + R, c); rx.stroke();

  rx.fillStyle = '#ffe45c';
  for (const a of radarAlat) { if ((a.lantai ?? 0) !== lantai) continue; const q = T(a.x, a.z); rx.beginPath(); rx.arc(q.x, q.y, 2.4, 0, 7); rx.fill(); }
  rx.restore();

  // pemain: panah menunjuk arah hadap relatif terhadap kamera
  const fu = Math.sin(yawBadan) * cs - Math.cos(yawBadan) * sn, fv = -Math.sin(yawBadan) * sn - Math.cos(yawBadan) * cs;
  rx.save(); rx.translate(c, c); rx.rotate(Math.atan2(fu, fv));
  rx.fillStyle = '#ff5e5e'; rx.strokeStyle = '#fff'; rx.lineWidth = 1.6; rx.lineJoin = 'round';
  rx.beginPath(); rx.moveTo(0, -8); rx.lineTo(6, 7); rx.lineTo(0, 3.5); rx.lineTo(-6, 7); rx.closePath(); rx.fill(); rx.stroke();
  rx.restore();
}
