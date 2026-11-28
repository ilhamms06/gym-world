/** Angka keseimbangan perubahan tubuh. lemak dan otot bernilai 0..1. */
import type { Bentuk } from '../sim/profil';

export const BENTUK_AWAL: Record<Bentuk, { lemak: number; otot: number }> = {
  kurus: { lemak: 0.1, otot: 0.05 },
  normal: { lemak: 0.4, otot: 0.15 },
  gemuk: { lemak: 0.9, otot: 0.05 },
};

export const TUBUH = {
  /** perubahan per latihan selesai: cardio (stat stamina) vs beban (stat kekuatan) */
  cardio: { lemak: -0.02, otot: 0.004 },
  beban: { lemak: -0.006, otot: 0.02 },
  /** per detik waktu bermain di luar latihan; tanpa ini tubuh berhenti berubah setelah sekali kurus */
  naikLemak: 0.0005,
  turunOtot: 0.00015,
  /** batas otot naik seiring level, jadi level berarti untuk bentuk tubuh */
  batasOtotDasar: 0.3,
  batasOtotPerLv: 0.07,
};
