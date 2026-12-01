import { ENERGI_MAKS, xpUntuk, type Pemain } from '../sim/state';
import type { Profil } from '../sim/profil';
import { gambarPotret } from './potret';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export const pasangPotret = (pr: Profil): void => gambarPotret($('potret') as unknown as HTMLCanvasElement, pr);

export interface InfoHud { nama: string; zona: string; koin: number; kkal: number }

let ttdHud = '';
export function perbaruiHud(p: Pemain, info: InfoHud): void {
  const en = Math.min(100, (p.energi / ENERGI_MAKS) * 100), xp = Math.min(100, Math.round((p.xp / xpUntuk(p.lv)) * 100));
  // Dipanggil beberapa kali per detik; DOM hanya disentuh kalau ada yang berubah.
  const ttd = `${Math.ceil(p.energi)}|${xp}|${p.lv}|${info.nama}|${info.zona}|${info.koin}|${Math.floor(info.kkal)}`;
  if (ttd === ttdHud) return;
  ttdHud = ttd;
  const enI = $('enI');
  enI.style.width = `${en}%`;
  enI.classList.toggle('rendah', en < 25);
  $('enT').textContent = String(Math.ceil(p.energi));
  $('xpI').style.width = `${xp}%`;
  $('xpP').textContent = `${xp}%`;
  $('xpT').textContent = `LV ${p.lv}`;
  $('namaHud').textContent = info.nama || 'Atlet';
  $('zonaHud').textContent = info.zona;
  $('koinT').textContent = String(info.koin);
  $('kkalT').textContent = String(Math.floor(info.kkal));
}

/** Penunjuk jumlah pemain di ruang. `null` = tanpa multiplayer (disembunyikan); `putus` = sedang menyambung ulang. */
export function tampilkanOnline(jumlah: number | null, putus = false): void {
  const el = $('online');
  el.hidden = jumlah === null;
  el.classList.toggle('putus', putus);
  if (jumlah !== null) el.textContent = putus ? 'Menyambung...' : `${jumlah} online`;
}

let ttdPrompt = '';
export function tampilkanPrompt(teks: string | null, aktif = true, aksi = 'Pakai'): void {
  const el = $('prompt'), ttd = `${teks}|${aktif}|${aksi}`;
  if (ttd === ttdPrompt) return;
  ttdPrompt = ttd;
  el.style.display = teks ? 'flex' : 'none';
  el.classList.toggle('mati', !aktif);
  if (teks) $('promptTeks').textContent = teks;
  const tombol = $('tombolAksi');
  tombol.classList.toggle('siap', !!teks && aktif);
  if (teks && aktif) { tombol.textContent = aksi; tombol.setAttribute('aria-label', aksi); }
}

export function tampilkanProgres(frac: number | null, nama = ''): void {
  const el = $('progres');
  el.style.display = frac === null ? 'none' : 'block';
  if (frac !== null) { $('progresI').style.width = `${frac * 100}%`; $('progresN').textContent = nama; }
}

const IKON_KILAU = '<svg class="ik" viewBox="0 0 24 24"><path d="M12 3l1.9 5.8h6.1l-4.9 3.6 1.9 5.8-5-3.6-5 3.6 1.9-5.8-4.9-3.6h6.1z"/></svg>';

/** Banner kaca di atas tengah. `sub` opsional: baris kedua berwarna sesuai jenis (b = hijau, r = merah). */
export function toast(teks: string, jenis: '' | 'b' | 'r' = '', sub?: string): void {
  const d = document.createElement('div');
  d.className = `kacaKuat banner ${jenis}`;
  const lingkar = document.createElement('div');
  lingkar.className = 'lingkar'; lingkar.innerHTML = IKON_KILAU;
  const isi = document.createElement('div');
  isi.className = 'teks';
  const b = document.createElement('b'); b.textContent = teks; isi.append(b);
  if (sub) { const s = document.createElement('span'); s.textContent = sub; isi.append(s); }
  d.append(lingkar, isi);
  const wadah = $('toast');
  wadah.appendChild(d);
  // Beberapa hasil latihan datang bersamaan; tiga banner sudah cukup, sisanya menutupi layar.
  while (wadah.children.length > 3) wadah.firstElementChild?.remove();
  setTimeout(() => d.remove(), 3150);
}

/** Titik layar di atas kepala pemain; diisi main.ts tiap bingkai supaya popup muncul di dekat karakter. */
export const titikKepala = { x: -1, y: -1 };

export type WarnaPopup = '' | 'amber' | 'mint' | 'rose';
/** Popup pil kecil yang naik dan memudar di atas kepala pemain ("+12 XP", "PERFECT"). `geserY` untuk baris kedua. */
export function popup(teks: string, warna: WarnaPopup = '', geserY = 0): void {
  const d = document.createElement('div');
  d.className = `popup ${warna}`; d.textContent = teks;
  const ada = titikKepala.x >= 0;
  d.style.left = `${(ada ? titikKepala.x : innerWidth / 2) + (Math.random() - 0.5) * 32}px`;
  d.style.top = `${(ada ? titikKepala.y : innerHeight * 0.38) + geserY}px`;
  $('lapisPopup').appendChild(d);
  setTimeout(() => d.remove(), 1260);
}

/** Pengganti teks komik lama: kini popup di atas kepala. `lv` = warna emas untuk naik level. */
export function teksKomik(teks: string, gaya: '' | 'lv' = ''): void { popup(teks, gaya === 'lv' ? 'amber' : ''); }

/* ---------- target harian ---------- */
export interface BarisTarget { judul: string; ket: string; nilai: number; tujuan: number; koin: number; beres: boolean }
const IKON_CEK = '<svg class="ik cek" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>';
let ttdTarget = '';
export function tampilkanTarget(daftar: BarisTarget[]): void {
  const ttd = JSON.stringify(daftar);
  if (ttd === ttdTarget) return;
  ttdTarget = ttd;
  $('jumlahTarget').textContent = `${daftar.filter((t) => t.beres).length}/${daftar.length}`;
  $('kartuTarget').hidden = daftar.length === 0;
  $('daftarTarget').replaceChildren(...daftar.map((t) => {
    const el = document.createElement('div');
    el.className = `target${t.beres ? ' beres' : ''}`;
    const pct = Math.min(100, Math.round((t.nilai / t.tujuan) * 100));
    el.innerHTML = `<div class="atas"><div class="judul">${t.beres ? IKON_CEK : '<i class="titik"></i>'}<span></span></div><span class="hadiah angka">+${t.koin}</span></div>
      <div class="bawah"><span></span><b class="angka">${Math.floor(t.nilai)}/${t.tujuan}</b></div><div class="trek"><i style="width:${pct}%"></i></div>`;
    (el.querySelector('.judul span') as HTMLElement).textContent = t.judul;
    (el.querySelector('.bawah span') as HTMLElement).textContent = t.ket;
    return el;
  }));
}
$('tombolTarget').addEventListener('click', () => $('kartuTarget').classList.toggle('tutup'));
// Layar HP pendek: daftar target dimulai tertutup supaya tidak menutupi tombol aksi.
if (matchMedia('(orientation:landscape) and (max-height:540px)').matches) $('kartuTarget').classList.add('tutup');
