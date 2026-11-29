/** Jenis perabot yang bisa ditaruh di denah, dan ukuran tabrakannya (lebar x dalam, sebelum diputar). null = tanpa tabrakan. */

export const JENIS_PERABOT = ['tanaman', 'bangkuLobi', 'mejaFo', 'sofa', 'mejaKopi', 'barJus', 'tv', 'lokerBaris', 'bangkuLoker', 'bilik', 'wastafel', 'cermin', 'dispenser', 'booth', 'bonsai', 'kristal'] as const;
export type JenisPerabot = (typeof JENIS_PERABOT)[number];

/** lokerBaris dihitung dari jumlah (`n`) dan sumbu, jadi tidak ada di tabel ini. */
export const UKURAN_PERABOT: Record<Exclude<JenisPerabot, 'lokerBaris'>, { w: number; d: number } | null> = {
  tanaman: null, bangkuLobi: { w: 2.4, d: 0.7 }, mejaFo: { w: 6.4, d: 1.0 }, sofa: { w: 2.8, d: 1.1 }, mejaKopi: { w: 1.3, d: 0.8 },
  barJus: { w: 1.35, d: 5.0 }, tv: null, bangkuLoker: { w: 0.8, d: 4.2 }, bilik: { w: 2.9, d: 1.8 }, wastafel: { w: 1.4, d: 0.6 }, cermin: null, dispenser: { w: 0.5, d: 0.5 },
  /** dari foto FTL Mampang (2026-11-30): booth lounge berpunggung tinggi dengan meja, bonsai dalam bak, lampu kristal gantung */
  booth: { w: 1.5, d: 2.3 }, bonsai: { w: 0.9, d: 0.9 }, kristal: null,
};
