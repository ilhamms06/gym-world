/** Gelembung dialog NPC (potret + nama) dan layar pemindai Face ID. Teks selalu lewat textContent. */
import type { Profil } from '../sim/profil';
import { gambarPotret } from './potret';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/* ---------- dialog ---------- */
let aktif = false, baris: string[] = [], idx = 0, selesai: (() => void) | null = null;
let teksPenuh = '', ketik = 0, timer = 0;

export const dialogAktif = (): boolean => aktif;

function tulis(): void {
  clearInterval(timer);
  const el = $('dialogTeks');
  ketik = 0; el.textContent = '';
  timer = window.setInterval(() => {
    ketik += 1; el.textContent = teksPenuh.slice(0, ketik);
    if (ketik >= teksPenuh.length) clearInterval(timer);
  }, 18);
}

export function bukaDialog(o: { nama: string; peran: string; profil: Profil; baris: string[]; pemain: string; onSelesai?: () => void }): void {
  aktif = true; baris = o.baris.map((b) => b.replace('{nama}', o.pemain)); idx = 0; selesai = o.onSelesai ?? null;
  gambarPotret($('dialogPotret') as unknown as HTMLCanvasElement, o.profil);
  $('dialogNama').textContent = o.nama;
  $('dialogPeran').textContent = o.peran;
  $('dialog').hidden = false;
  teksPenuh = baris[0] ?? ''; tulis(); segarkanHint();
}

const sentuh = (): boolean => matchMedia('(pointer:coarse)').matches;
function segarkanHint(): void {
  const akhir = idx >= baris.length - 1;
  $('dialogHint').textContent = sentuh() ? (akhir ? 'KETUK · TUTUP' : 'KETUK · LANJUT') : (akhir ? 'E  TUTUP' : 'E  LANJUT');
}

export function tutupDialog(): void {
  clearInterval(timer);
  aktif = false; $('dialog').hidden = true;
  const f = selesai; selesai = null; f?.();
}

/** Ketukan pertama menampilkan seluruh kalimat, berikutnya pindah ke kalimat selanjutnya atau menutup. */
export function lanjutDialog(): void {
  if (!aktif) return;
  if (ketik < teksPenuh.length) { clearInterval(timer); ketik = teksPenuh.length; $('dialogTeks').textContent = teksPenuh; return; }
  if (idx >= baris.length - 1) { tutupDialog(); return; }
  idx += 1; teksPenuh = baris[idx] ?? ''; tulis(); segarkanHint();
}

/* ---------- Face ID ---------- */
let pindai = false;
export const pindaiAktif = (): boolean => pindai;

export function pindaiWajah(profil: Profil, nama: string, selesaiFn: () => void): void {
  pindai = true;
  const el = $('faceid'), status = $('faceStatus');
  gambarPotret($('facePotret') as unknown as HTMLCanvasElement, profil);
  el.hidden = false; el.classList.remove('ok'); el.classList.add('scan');
  status.textContent = 'MEMINDAI WAJAH...';
  setTimeout(() => {
    el.classList.remove('scan'); el.classList.add('ok');
    status.textContent = `WAJAH DIKENALI. Selamat datang, ${nama}!`;
  }, 1700);
  setTimeout(() => { el.hidden = true; pindai = false; selesaiFn(); }, 2700);
}
