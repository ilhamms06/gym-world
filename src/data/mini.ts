/**
 * Angka mini-game, koin, target harian, dan toko gaya. Diambil dari prototipe pemilik
 * (docs: gymworld_new_ui_mechanic.html) supaya rasa mainnya sama; semua di sini agar mudah disetel tanpa mencari di kode.
 */
import type { JenisAlat } from './alat';

/** Jenis mini-game tiap alat: kardio = pace bar, beban = timing bar, yoga = tahan napas, sofa = isi ulang energi. */
export type JenisMain = 'kardio' | 'beban' | 'yoga' | 'sofa';
export const MAIN_ALAT: Record<JenisAlat, JenisMain> = {
  treadmill: 'kardio', elips: 'kardio', sepeda: 'kardio',
  bench: 'beban', rak: 'beban', cable: 'beban', smith: 'beban',
  yoga: 'yoga', sofa: 'sofa',
};

/** Nilai satu ketukan di timing bar. `meleset` tidak memberi apa-apa dan memutus kombo. */
export const NILAI = ['sempurna', 'bagus', 'oke', 'meleset'] as const;
export type Nilai = (typeof NILAI)[number];

export const MINI = {
  /** Energi minimal untuk mulai alat selain yoga dan sofa; di bawah `energiHabis` latihan berhenti sendiri. */
  energiMasuk: 8, energiHabis: 2,
  beban: {
    hadiah: { sempurna: { xp: 22, koin: 10 }, bagus: { xp: 14, koin: 6 }, oke: { xp: 8, koin: 3 }, meleset: { xp: 0, koin: 0 } } satisfies Record<Nilai, { xp: number; koin: number }>,
    /** energi per rep: alat berat (bench, smith) lebih mahal dari dumbbell dan kabel; kalori per rep */
    energiBerat: 6, energiRingan: 4.5, kkalBerat: 4.5, kkalRingan: 3.2,
    /** zona hijau timing bar (0..1) dan batas nilai: jarak dari tengah zona */
    zona: { bench: [0.39, 0.22], smith: [0.39, 0.22], rak: [0.38, 0.24], cable: [0.38, 0.24] } as Record<string, [number, number]>,
    sempurna: 0.045,
    /** laju jarum (lebar bar per detik) */
    lajuBerat: 0.92, lajuRingan: 1.05,
    /** server: jeda minimal antar rep (ms); jarum butuh waktu untuk kembali ke zona */
    jedaMs: 380,
  },
  kardio: {
    /** zona pace (0..1): kecepatan turun pelan, tiap ketukan menambah `naik` */
    zona: [0.44, 0.28] as [number, number], naik: 0.16, turun: 0.24, awal: 0.52, maks: 0.98, min: 0.08,
    /** satu tick tiap `tickDetik`: jarak (m/detik) di zona dan di luar zona, XP dan koin hanya di zona */
    tickDetik: 1.1, jarakZona: 7.5, jarakLuar: 2.2, xp: 10, koin: 4, energi: 3.2, kkalZona: 2.4, kkalLuar: 0.7,
    jedaMs: 900,
  },
  yoga: {
    /** napas naik saat ditahan, turun saat dilepas; dilepas di jendela = berhasil, dekat puncak = sempurna */
    naik: 0.55, turun: 1.2, maks: 1.28, jendela: [0.78, 1.1] as [number, number], puncak: 0.94, toleransi: 0.08,
    sempurna: { xp: 20, koin: 8 }, tenang: { xp: 12, koin: 5 }, energi: 12, kkal: 2,
    jedaMs: 1200,
  },
  sofa: { energiPerDetik: 18, jedaMs: 900 },
  /** lari menguras energi; di bawah `energiLari` tidak bisa lari */
  lari: { energiPerDetik: 5.5, energiLari: 4 },
  /** bonus naik level */
  naikLevel: { koin: 25 },
  /** XP per kategori untuk tingkat statistik (Kekuatan, Kardio, Kelenturan): satu tingkat tiap 100 XP */
  xpPerTingkat: 100,
  /** latihan tanpa rep atau tick selama ini dilepas server (klien mati atau tab tertidur) */
  diamMaksMs: 60_000,
} as const;

/* ---------- target harian ---------- */
export type IdTarget = 'kardio' | 'beban' | 'dumbbell' | 'yoga' | 'istirahat';
export interface DefTarget { id: IdTarget; judul: string; ket: string; tujuan: number; koin: number; xp: number }
export const TARGET_HARIAN: DefTarget[] = [
  { id: 'kardio', judul: 'Pemanasan Kardio', ket: 'Lari 50 m di alat kardio', tujuan: 50, koin: 30, xp: 40 },
  { id: 'beban', judul: 'Angkat Beban', ket: '5 rep di bench atau power rack', tujuan: 5, koin: 35, xp: 45 },
  { id: 'dumbbell', judul: 'Pompa Dumbbell', ket: '5 rep dumbbell atau kabel', tujuan: 5, koin: 30, xp: 40 },
  { id: 'yoga', judul: 'Zen Flow', ket: '3 napas yoga', tujuan: 3, koin: 25, xp: 35 },
  { id: 'istirahat', judul: 'Istirahat Lounge', ket: 'Duduk di sofa lounge', tujuan: 1, koin: 20, xp: 25 },
];
/** Target harian berganti pada tengah malam WIB. */
export const ZONA_WAKTU_JAM = 7;

/* ---------- toko gaya ---------- */
export type KategoriGaya = 'baju' | 'rambut' | 'sepatu';
export interface ItemGaya { nama: string; warna: number; harga: number }
export const KATALOG_GAYA: Record<KategoriGaya, ItemGaya[]> = {
  baju: [
    { nama: 'Koral', warna: 0xf97316, harga: 0 }, { nama: 'Langit', warna: 0x38bdf8, harga: 0 }, { nama: 'Mint', warna: 0x34d399, harga: 25 },
    { nama: 'Beri', warna: 0xf43f5e, harga: 30 }, { nama: 'Lilac', warna: 0xa78bfa, harga: 35 }, { nama: 'Slate', warna: 0x1e293b, harga: 45 },
  ],
  rambut: [
    { nama: 'Espresso', warna: 0x332622, harga: 0 }, { nama: 'Madu', warna: 0xb45309, harga: 0 }, { nama: 'Emas', warna: 0xeab308, harga: 25 },
    { nama: 'Sakura', warna: 0xf472b6, harga: 35 }, { nama: 'Perak', warna: 0xcbd5e1, harga: 40 }, { nama: 'Kobalt', warna: 0x0284c7, harga: 45 },
  ],
  sepatu: [
    { nama: 'Azure', warna: 0x38bdf8, harga: 0 }, { nama: 'Mawar', warna: 0xfb7185, harga: 0 }, { nama: 'Lime', warna: 0x84cc16, harga: 20 },
    { nama: 'Amber', warna: 0xf59e0b, harga: 30 }, { nama: 'Violet', warna: 0x8b5cf6, harga: 30 }, { nama: 'Noir', warna: 0x0f172a, harga: 35 },
  ],
};
export const KOIN_AWAL = 50;
