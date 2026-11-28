/** Migrasi bentuk simpanan antarversi. Murni (tanpa penyimpanan peramban), jadi bisa dipakai server dan uji. */
import { BENTUK_AWAL } from '../data/tubuh';
import type { Akun, Profil } from './profil';
import type { Pemain } from './state';

export interface Bungkus { versi: number; p?: Pemain; profil?: Profil | null; akun?: Akun | null; club?: string | null }

/** Tambahkan cabang di sini tiap kali bentuk Pemain berubah, lalu naikkan VERSI_SIMPANAN. */
export function migrasi(b: Bungkus): Bungkus {
  if (b.versi === 1) {
    b = { ...b, versi: 2, p: { ...(b.p as Pemain), ...BENTUK_AWAL.normal } };
  }
  return b;
}
