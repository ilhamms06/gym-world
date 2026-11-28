import { BENTUK_AWAL } from '../data/tubuh';
import { PROFIL_BAKU, type Akun, type Profil } from './profil';
import { pemainBaru, VERSI_SIMPANAN, type Pemain } from './state';

// Nama game sekarang Gym World, tetapi kunci tetap 'ftlworld' supaya simpanan pemain yang sudah ada tidak hilang.
const KUNCI = 'ftlworld';

export interface Simpanan { p: Pemain; profil: Profil | null; akun: Akun | null; club: string | null }
export interface Bungkus extends Partial<Simpanan> { versi: number }

/** Tambahkan cabang di sini tiap kali bentuk Pemain berubah, lalu naikkan VERSI_SIMPANAN. */
export function migrasi(b: Bungkus): Bungkus {
  if (b.versi === 1) {
    b = { ...b, versi: 2, p: { ...(b.p as Pemain), ...BENTUK_AWAL.normal } };
  }
  return b;
}

export function simpan(s: Simpanan): void {
  try { localStorage.setItem(KUNCI, JSON.stringify({ versi: VERSI_SIMPANAN, ...s })); } catch { /* penyimpanan penuh atau diblokir */ }
}

const kosong = (): Simpanan => ({ p: pemainBaru(), profil: null, akun: null, club: null });

export function muat(): Simpanan {
  try {
    const mentah = localStorage.getItem(KUNCI);
    if (!mentah) return kosong();
    const b = migrasi(JSON.parse(mentah) as Bungkus);
    if (b.versi !== VERSI_SIMPANAN) return kosong();
    return { p: { ...pemainBaru(), ...b.p }, profil: b.profil ? { ...PROFIL_BAKU, ...b.profil } : null, akun: b.akun ?? null, club: b.club ?? null };
  } catch { return kosong(); }
}
