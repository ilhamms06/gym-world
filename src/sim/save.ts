import type { Bungkus } from './migrasi';
import { migrasi } from './migrasi';
import { PROFIL_BAKU, type Akun, type Profil } from './profil';
import { pemainBaru, VERSI_SIMPANAN, type Pemain } from './state';

// Nama game sekarang Gym World, tetapi kunci tetap 'ftlworld' supaya simpanan pemain yang sudah ada tidak hilang.
const KUNCI = 'ftlworld';

export interface Simpanan { p: Pemain; profil: Profil | null; akun: Akun | null; club: string | null }
export type { Bungkus } from './migrasi';
export { migrasi } from './migrasi';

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
