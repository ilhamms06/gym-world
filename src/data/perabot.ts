/** Jenis perabot yang bisa ditaruh di denah, dan ukuran tabrakannya (lebar x dalam, sebelum diputar). null = tanpa tabrakan. */

export const JENIS_PERABOT = ['tanaman', 'bangkuLobi', 'mejaFo', 'sofa', 'mejaKopi', 'barJus', 'tv', 'lokerBaris', 'bangkuLoker', 'bilik', 'wastafel', 'cermin', 'dispenser', 'booth', 'bonsai', 'kristal',
  // Pebble Studio (map Main Studio, prototipe pemilik gymworld_new_ui_mechanic.html)
  'resepsionis', 'sofaBoucle', 'mejaKerikil', 'pouf', 'potKeramik', 'bangkuLatihan', 'matrasYoga', 'kotakPlyo', 'bolaYoga', 'kettlebell', 'kolomSudut', 'tiangEk'] as const;
export type JenisPerabot = (typeof JENIS_PERABOT)[number];

/** lokerBaris dihitung dari jumlah (`n`) dan sumbu, jadi tidak ada di tabel ini. */
export const UKURAN_PERABOT: Record<Exclude<JenisPerabot, 'lokerBaris'>, { w: number; d: number } | null> = {
  tanaman: null, bangkuLobi: { w: 2.4, d: 0.7 }, mejaFo: { w: 6.4, d: 1.0 }, sofa: { w: 2.8, d: 1.1 }, mejaKopi: { w: 1.3, d: 0.8 },
  barJus: { w: 1.35, d: 5.0 }, tv: null, bangkuLoker: { w: 0.8, d: 4.2 }, bilik: { w: 2.9, d: 1.8 }, wastafel: { w: 1.4, d: 0.6 }, cermin: null, dispenser: { w: 0.5, d: 0.5 },
  /** dari foto FTL Mampang (2026-11-30): booth lounge berpunggung tinggi dengan meja, bonsai dalam bak, lampu kristal gantung */
  booth: { w: 1.5, d: 2.3 }, bonsai: { w: 0.9, d: 0.9 }, kristal: null,
  /** ukuran tabrakan dari `addCollider` di prototipe */
  resepsionis: { w: 3.4, d: 1.25 }, sofaBoucle: { w: 2.7, d: 1.15 }, mejaKerikil: { w: 1.35, d: 1.15 }, pouf: { w: 0.78, d: 0.78 },
  potKeramik: { w: 0.8, d: 0.8 }, bangkuLatihan: { w: 0.95, d: 1.5 }, matrasYoga: null, kotakPlyo: { w: 0.78, d: 0.68 }, bolaYoga: { w: 0.7, d: 0.7 },
  kettlebell: null, kolomSudut: { w: 1.1, d: 1.1 }, tiangEk: { w: 0.56, d: 0.56 },
};
