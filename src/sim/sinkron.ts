/**
 * Aturan sinkron akun dengan cloud. Murni: tidak tahu Supabase, hanya bentuk data dan siapa yang menang.
 * Data dari cloud tidak pernah dipercaya: selalu lewat skema sebelum menyentuh keadaan permainan.
 */
import { z } from 'zod';
import { GAYA_BAJU_ID, GAYA_CELANA_ID, GAYA_RAMBUT_ID, GAYA_SEPATU_ID, GENDER_ID, GOAL_ID, type Profil } from './profil';
import { migrasi } from './migrasi';
import { ENERGI_MAKS, VERSI_SIMPANAN, type Pemain } from './state';
import { KOIN_AWAL } from '../data/mini';

/** Sama dengan batasan `nama_valid` di migrasi SQL: huruf, angka, spasi, titik, garis bawah, strip; 2 sampai 20. */
export const NAMA_VALID = /^[\p{L}\p{N} ._-]{2,20}$/u;

const Warna = z.number().int().min(0).max(0xffffff);
export const SkemaPenampilan = z.object({
  kulit: Warna, rambut: Warna, gayaRambut: z.enum(GAYA_RAMBUT_ID), baju: Warna, celana: Warna, sepatu: Warna.default(0xf5f1e8), bentuk: z.enum(['kurus', 'normal', 'gemuk']),
  // Bidang gaya baru berisi bawaan: baris lama di cloud (sebelum ada pilihan baju, celana, sepatu) tetap terbaca.
  gayaBaju: z.enum(GAYA_BAJU_ID).default('kaos'),
  gayaCelana: z.enum(GAYA_CELANA_ID).default('pendek'),
  gayaSepatu: z.enum(GAYA_SEPATU_ID).default('sneaker'),
  gender: z.enum(GENDER_ID).default('pria'),
  goal: z.enum(GOAL_ID).default('maintenance'),
});
export const SkemaPemain = z.object({
  lv: z.number().int().min(1).max(999), xp: z.number().min(0), energi: z.number().min(0).max(ENERGI_MAKS),
  kekuatan: z.number().min(1).max(10000), stamina: z.number().min(1).max(10000), sesi: z.number().int().min(0),
  lemak: z.number().min(0).max(1), otot: z.number().min(0).max(1),
  // Bidang Pebble Studio berisi bawaan: progres lama tanpa bidang ini tetap terbaca, jadi versi simpanan tidak perlu naik.
  koin: z.number().int().min(0).max(1e9).default(KOIN_AWAL), kkal: z.number().min(0).default(0),
  xpKat: z.object({ kekuatan: z.number().min(0), kardio: z.number().min(0), kelenturan: z.number().min(0) }).default({ kekuatan: 0, kardio: 0, kelenturan: 0 }),
  rep: z.number().int().min(0).default(0), jarak: z.number().min(0).default(0),
  target: z.object({ hari: z.string().max(10), nilai: z.record(z.string(), z.number().min(0)), beres: z.array(z.string().max(20)).max(20) }).default({ hari: '', nilai: {}, beres: [] }),
  milik: z.array(z.string().max(20)).max(100).default([]),
});

/** Baris tabel `profil` dari profil permainan. */
export function barisProfil(p: Profil): { nama: string; penampilan: z.infer<typeof SkemaPenampilan> } {
  const { nama, ...penampilan } = p;
  return { nama, penampilan };
}

export function profilDariCloud(nama: unknown, penampilan: unknown): Profil | null {
  const n = z.string().regex(NAMA_VALID).safeParse(nama), t = SkemaPenampilan.safeParse(penampilan);
  return n.success && t.success ? { nama: n.data, ...t.data } : null;
}

/** Progres dari cloud, dimigrasi bila versinya lama. null kalau rusak atau dari versi yang tidak dikenal. */
export function pemainDariCloud(data: unknown, versi: number): Pemain | null {
  const b = migrasi({ versi, p: data as Pemain });
  if (b.versi !== VERSI_SIMPANAN) return null;
  const r = SkemaPemain.safeParse(b.p);
  return r.success ? r.data : null;
}

const kemajuan = (p: Pemain): number => p.lv * 1e6 + p.sesi;

export interface Keputusan { pakai: 'cloud' | 'lokal'; unggah: boolean }

/**
 * Siapa yang menang saat masuk. Akun adalah sumber kebenaran: progres tamu tidak menimpa akun yang sudah ada.
 * Kalau data lokal memang milik akun ini (autosimpan lebih maju dari dorongan terakhir), yang lebih maju menang.
 */
export function pilihProgres(lokal: Pemain, cloud: Pemain | null, milikAkunIni: boolean): Keputusan {
  if (!cloud) return { pakai: 'lokal', unggah: true };
  if (milikAkunIni && kemajuan(lokal) > kemajuan(cloud)) return { pakai: 'lokal', unggah: true };
  return { pakai: 'cloud', unggah: false };
}
