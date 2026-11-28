/** Katalog alat dan angka keseimbangannya. Posisi dalam meter; rot = arah hadap pemain saat memakai (radian). */
import { dunia as dw } from './mampang';

export type JenisAlat = 'treadmill' | 'bench' | 'rak' | 'cable' | 'sepeda' | 'barPull' | 'smith' | 'elips';
export type NamaStat = 'kekuatan' | 'stamina';

export interface DefAlat {
  id: string; nama: string; jenis: JenisAlat; x: number; z: number; rot: number;
  stat: NamaStat; durasi: number; energi: number; xp: number;
  /** ukuran tabrakan (lebar x dalam) sebelum diputar */
  w: number; d: number;
  /** 1 = lantai 2 gedung Mampang; kosong = tanah */
  lantai?: 0 | 1;
}

const BARIS_LARI = [-9, -6.5, -4, -1.5].map((x, i): DefAlat => ({
  id: `tm${i + 1}`, nama: 'Treadmill', jenis: 'treadmill', x, z: -7.2, rot: 0,
  stat: 'stamina', durasi: 6, energi: 14, xp: 9, w: 1.0, d: 2.0,
}));

export const ALAT: DefAlat[] = [
  ...BARIS_LARI,
  { id: 'bn1', nama: 'Bench press', jenis: 'bench', x: 5, z: -6.5, rot: 0, stat: 'kekuatan', durasi: 7, energi: 18, xp: 12, w: 1.6, d: 1.5 },
  { id: 'bn2', nama: 'Bench press', jenis: 'bench', x: 9, z: -6.5, rot: 0, stat: 'kekuatan', durasi: 7, energi: 18, xp: 12, w: 1.6, d: 1.5 },
  { id: 'rk1', nama: 'Rak dumbbell', jenis: 'rak', x: 10.8, z: 0, rot: -Math.PI / 2, stat: 'kekuatan', durasi: 5, energi: 10, xp: 8, w: 0.6, d: 2.0 },
  { id: 'cb1', nama: 'Cable machine', jenis: 'cable', x: -10.5, z: 1, rot: Math.PI / 2, stat: 'kekuatan', durasi: 6, energi: 13, xp: 10, w: 1.6, d: 1.0 },
  { id: 'sp1', nama: 'Sepeda statis', jenis: 'sepeda', x: -8, z: 5.8, rot: 0, stat: 'stamina', durasi: 6, energi: 12, xp: 8, w: 0.7, d: 1.5 },
  { id: 'sp2', nama: 'Sepeda statis', jenis: 'sepeda', x: -5.8, z: 5.8, rot: 0, stat: 'stamina', durasi: 6, energi: 12, xp: 8, w: 0.7, d: 1.5 },
  { id: 'bp1', nama: 'Bar pull-up taman', jenis: 'barPull', x: 52, z: -14, rot: Math.PI, stat: 'kekuatan', durasi: 5, energi: 16, xp: 14, w: 2.4, d: 0.5 },
  { id: 'bp2', nama: 'Bar pull-up taman', jenis: 'barPull', x: 56, z: -14, rot: Math.PI, stat: 'kekuatan', durasi: 5, energi: 16, xp: 14, w: 2.4, d: 0.5 },
];

/* ---------- FTL Mampang, lantai 2 ---------- */
const L2 = { lantai: 1 as const };
const mp = (id: string, nama: string, jenis: JenisAlat, lx: number, lz: number, rot: number, d: Omit<DefAlat, 'id' | 'nama' | 'jenis' | 'x' | 'z' | 'rot' | 'lantai'>): DefAlat =>
  ({ id, nama, jenis, ...dw(lx, lz), rot, ...L2, ...d });

const MAMPANG_ALAT: DefAlat[] = [
  ...[-12, -9.5, -7, -4.5].map((lx, i) => mp(`mtm${i + 1}`, 'Treadmill', 'treadmill', lx, 7, 0, { stat: 'stamina', durasi: 6, energi: 14, xp: 9, w: 1.0, d: 2.0 })),
  ...[-1.5, 0.8, 3.1].map((lx, i) => mp(`mel${i + 1}`, 'Elliptical', 'elips', lx, 7, 0, { stat: 'stamina', durasi: 6, energi: 13, xp: 9, w: 0.7, d: 1.6 })),
  ...[5.4, 7.7, 10, 12.3].map((lx, i) => mp(`msp${i + 1}`, 'Sepeda statis', 'sepeda', lx, 7.2, 0, { stat: 'stamina', durasi: 6, energi: 12, xp: 8, w: 0.7, d: 1.5 })),
  ...[-10, -6, -2].map((lx, i) => mp(`mbn${i + 1}`, 'Bench press', 'bench', lx, 0, 0, { stat: 'kekuatan', durasi: 7, energi: 18, xp: 12, w: 1.6, d: 1.5 })),
  ...[-7, -4.6].map((lz, i) => mp(`mrk${i + 1}`, 'Rak dumbbell', 'rak', -14.2, lz, Math.PI / 2, { stat: 'kekuatan', durasi: 5, energi: 10, xp: 8, w: 0.6, d: 2.0 })),
  ...[-6, -2.5, 1].map((lz, i) => mp(`mcb${i + 1}`, 'Cable machine', 'cable', 13.9, lz, -Math.PI / 2, { stat: 'kekuatan', durasi: 6, energi: 13, xp: 10, w: 1.6, d: 1.0 })),
  ...[2, 6].map((lx, i) => mp(`msm${i + 1}`, 'Smith machine', 'smith', lx, -5, 0, { stat: 'kekuatan', durasi: 7, energi: 17, xp: 13, w: 2.2, d: 1.4 })),
];
ALAT.push(...MAMPANG_ALAT);

export const alatById = (id: string): DefAlat | undefined => ALAT.find((a) => a.id === id);
