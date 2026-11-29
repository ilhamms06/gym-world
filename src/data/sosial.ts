/** Angka keseimbangan interaksi sosial di alat: antre dan spotter. Semua di sini supaya mudah disetel tanpa mencari di kode. */
import type { JenisAlat } from './alat';

export const SOSIAL = {
  /** Antrean: terjauh dari alat untuk masuk antrean, dan terjauh sebelum antrean batal sendiri (m, mendatar). */
  jarakAntre: 6, jarakBatalAntre: 9, maksAntre: 4,
  /** Setelah alat lepas, pemain pertama di antrean punya sekian ms untuk memakainya sebelum giliran berpindah. */
  jedaGiliranMs: 12_000,
  /** Spotter: terjauh dari alat untuk mulai jadi spotter (m). */
  jarakSpot: 4,
  /** Tambahan XP pengangkat kalau ada spotter saat latihan tuntas. */
  bonusXpSpotter: 0.15,
  /** XP spotter = XP dasar alat × rasio ini, dan memakan energi sebesar `energiSpotter`. Energi membuatnya tidak bisa jadi mesin XP. */
  xpSpotterRasio: 0.25, energiSpotter: 5,
} as const;

/** Hanya jenis ini yang punya tempat berdiri untuk spotter. */
export const JENIS_SPOTTER: readonly JenisAlat[] = ['bench'];

/** NPC pengisi: gym berusaha terlihat seramai `targetTotal` orang, dan NPC mengalah begitu pemain sungguhan bertambah. */
export const RAMAI = {
  targetTotal: 6, maksNpc: 5,
  /** Jeda antar kemunculan NPC (detik): mereka datang satu per satu, tidak serempak. */
  jedaMuncul: 4,
  /** Jarak (m) dan jeda (detik) NPC menyapa pemain sungguhan yang lewat. */
  jarakSapa: 4.5, jedaSapaMin: 40, jedaSapaMaks: 80,
} as const;
