/** Katalog jenis alat dan angka keseimbangannya. Posisi alat ada di denah club (`data/club/*.json`). */

// yoga dan sofa ditambah di akhir: kode pose di protokol mengikuti urutan ini, jadi jenis lama tetap berkode sama.
export const JENIS_ALAT = ['treadmill', 'bench', 'rak', 'cable', 'sepeda', 'smith', 'elips', 'yoga', 'sofa'] as const;
export type JenisAlat = (typeof JENIS_ALAT)[number];
export type NamaStat = 'kekuatan' | 'stamina';

export interface DefAlat {
  id: string; nama: string; jenis: JenisAlat; x: number; z: number;
  /** arah hadap pemain saat memakai (radian) */
  rot: number;
  stat: NamaStat; durasi: number; energi: number; xp: number;
  /** ukuran tabrakan (lebar x dalam) sebelum diputar */
  w: number; d: number;
  /** 1 = lantai 2 gedung; kosong = lantai 1 */
  lantai?: 0 | 1;
}

export const KATALOG_ALAT: Record<JenisAlat, Omit<DefAlat, 'id' | 'jenis' | 'x' | 'z' | 'rot' | 'lantai'>> = {
  treadmill: { nama: 'Treadmill', stat: 'stamina', durasi: 6, energi: 14, xp: 9, w: 1.0, d: 2.0 },
  elips: { nama: 'Elliptical', stat: 'stamina', durasi: 6, energi: 13, xp: 9, w: 0.7, d: 1.6 },
  sepeda: { nama: 'Sepeda statis', stat: 'stamina', durasi: 6, energi: 12, xp: 8, w: 0.7, d: 1.5 },
  bench: { nama: 'Bench press', stat: 'kekuatan', durasi: 7, energi: 18, xp: 12, w: 1.6, d: 1.5 },
  rak: { nama: 'Rak dumbbell', stat: 'kekuatan', durasi: 5, energi: 10, xp: 8, w: 0.6, d: 2.0 },
  cable: { nama: 'Cable machine', stat: 'kekuatan', durasi: 6, energi: 13, xp: 10, w: 1.6, d: 1.0 },
  smith: { nama: 'Power rack', stat: 'kekuatan', durasi: 7, energi: 17, xp: 13, w: 2.2, d: 1.4 },
  /** Mini-game Pebble Studio: yoga memulihkan energi lewat napas, sofa mengisi energi. Durasi dan XP hanya dipakai NPC. */
  yoga: { nama: 'Matras yoga', stat: 'stamina', durasi: 8, energi: 0, xp: 6, w: 0.82, d: 1.94 },
  sofa: { nama: 'Sofa lounge', stat: 'stamina', durasi: 10, energi: 0, xp: 0, w: 2.7, d: 1.15 },
};
