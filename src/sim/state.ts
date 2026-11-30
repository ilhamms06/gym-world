/** Keadaan pemain dan aturan latihan. Murni: tanpa three, DOM, atau Math.random. */
import type { DefAlat, NamaStat } from '../data/alat';
import { BENTUK_AWAL, TUBUH } from '../data/tubuh';
import { KOIN_AWAL } from '../data/mini';
import type { Bentuk } from './profil';

export const ENERGI_MAKS = 100;
export const VERSI_SIMPANAN = 2;

export interface Pemain {
  lv: number; xp: number; energi: number;
  kekuatan: number; stamina: number; sesi: number;
  /** komposisi tubuh 0..1; menentukan bentuk avatar */
  lemak: number; otot: number;
  /** Pebble Studio: koin untuk toko gaya, kalori terbakar, XP per kategori, total rep dan jarak lari */
  koin: number; kkal: number;
  xpKat: { kekuatan: number; kardio: number; kelenturan: number };
  rep: number; jarak: number;
  /** target harian: `hari` = tanggal WIB (YYYY-MM-DD) tempat `nilai` berlaku; target lain hari dimulai dari nol */
  target: { hari: string; nilai: Partial<Record<string, number>>; beres: string[] };
  /** warna toko yang sudah dibeli, 'kategori:warna' (warna gratis tidak dicatat) */
  milik: string[];
}

export const pemainBaru = (bentuk: Bentuk = 'normal'): Pemain => ({
  lv: 1, xp: 0, energi: ENERGI_MAKS, kekuatan: 1, stamina: 1, sesi: 0, ...BENTUK_AWAL[bentuk], ...ekonomiBaru(),
});
/** Bagian Pebble Studio dari pemain baru; juga pengisi untuk progres lama yang belum punya bidang ini. */
export const ekonomiBaru = (): Pick<Pemain, 'koin' | 'kkal' | 'xpKat' | 'rep' | 'jarak' | 'target' | 'milik'> => ({
  koin: KOIN_AWAL, kkal: 0, xpKat: { kekuatan: 0, kardio: 0, kelenturan: 0 }, rep: 0, jarak: 0, target: { hari: '', nilai: {}, beres: [] }, milik: [],
});

export const bentukAwal = (b: Bentuk) => ({ ...BENTUK_AWAL[b] });
export const batasOtot = (lv: number): number => Math.min(1, TUBUH.batasOtotDasar + TUBUH.batasOtotPerLv * lv);
const jepit = (x: number): number => Math.max(0, Math.min(1, x));

export const xpUntuk = (lv: number): number => Math.round(40 * Math.pow(lv, 1.6));

export function bisaPakai(p: Pemain, a: DefAlat): { ok: boolean; alasan?: string } {
  if (p.energi < a.energi) return { ok: false, alasan: 'Energi kurang. Istirahat dulu.' };
  return { ok: true };
}

export interface Hasil { xp: number; stat: NamaStat; naikLv: boolean; dLemak: number; dOtot: number }

/** Latihan selesai: energi terpakai, stat dan XP naik. Stat tinggi memberi bonus XP kecil. */
export function selesaiPakai(p: Pemain, a: DefAlat, bonusXp = 0): Hasil {
  p.energi = Math.max(0, p.energi - a.energi);
  p.sesi += 1;
  p[a.stat] += 0.1 + 0.4 / p.lv;
  const xp = Math.round(a.xp * (1 + (p.kekuatan + p.stamina) * 0.01) * (1 + bonusXp));
  p.xp += xp;
  let naikLv = false;
  while (p.xp >= xpUntuk(p.lv)) { p.xp -= xpUntuk(p.lv); p.lv += 1; naikLv = true; }

  // Otot melambat mendekati batas level, jadi menimbun sesi di level rendah tidak membuat tubuh atletis.
  const t = TUBUH[a.stat === 'stamina' ? 'cardio' : 'beban'];
  const lemak0 = p.lemak, otot0 = p.otot;
  p.lemak = jepit(p.lemak + t.lemak);
  p.otot = jepit(p.otot + t.otot * Math.max(0, 1 - p.otot / batasOtot(p.lv)));
  return { xp, stat: a.stat, naikLv, dLemak: p.lemak - lemak0, dOtot: p.otot - otot0 };
}

/** Hadiah spotter: XP kecil dengan biaya energi, tanpa stat dan tanpa perubahan tubuh. Server memanggilnya pada salinan, seperti `selesaiPakai`. */
export function hadiahSpotter(p: Pemain, a: DefAlat, rasio: number, energi: number): { xp: number; naikLv: boolean } | null {
  if (p.energi < energi) return null;
  p.energi -= energi;
  const xp = Math.max(1, Math.round(a.xp * rasio));
  p.xp += xp;
  let naikLv = false;
  while (p.xp >= xpUntuk(p.lv)) { p.xp -= xpUntuk(p.lv); p.lv += 1; naikLv = true; }
  return { xp, naikLv };
}

/** Energi pulih pelan; lebih cepat saat diam. Stamina tinggi mempercepat pemulihan. */
export function pulih(p: Pemain, dt: number, diam: boolean): void {
  const laju = (diam ? 1.6 : 0.5) * (1 + p.stamina * 0.04);
  p.energi = Math.min(ENERGI_MAKS, p.energi + laju * dt);
}

/** Tubuh pelan-pelan kembali ke kebiasaan: lemak naik, otot susut kalau tidak dilatih. */
export function metabolisme(p: Pemain, dt: number): void {
  p.lemak = jepit(p.lemak + TUBUH.naikLemak * dt);
  p.otot = jepit(p.otot - TUBUH.turunOtot * dt);
}

/** Selang terpanjang yang dihitung sekali jalan. Server tidak melihat tiap bingkai; jeda panjang tidak boleh melompat. */
export const MAKS_SELANG_RAWAT = 30;

/** Waktu berjalan sebanyak `dt` detik: energi pulih dan tubuh bergeser. Dipakai server, yang tidak punya putaran bingkai. */
export function rawat(p: Pemain, dt: number, diam: boolean): void {
  const d = Math.max(0, Math.min(MAKS_SELANG_RAWAT, dt));
  pulih(p, d, diam);
  metabolisme(p, d);
}
