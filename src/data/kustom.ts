/** Pilihan kustomisasi karakter. */
import type { Bentuk, GayaBaju, GayaCelana, GayaRambut, GayaSepatu } from '../sim/profil';

export const KULIT = [0xffe0c8, 0xf5c9a0, 0xe0a97a, 0xc68642, 0x8d5524, 0x5c3a21];
export const RAMBUT = [0x1c1626, 0x4a2c1a, 0x8a5a2b, 0xd9a441, 0xc8392b, 0x6a4bd6, 0xe8e8f0];
export const BAJU = [0xff6a3d, 0x3a9be8, 0x2faa6e, 0xffc83d, 0xe84a8f, 0x6a4bd6, 0xf5f1e8, 0x1b1233];
export const SEPATU = [0xf5f1e8, 0x1b1233, 0xff6a3d, 0x3a9be8, 0x2faa6e, 0xffc83d];
export const CELANA = [0x2a3a8a, 0x1b1233, 0x4a4a5a, 0x2f6a4a, 0x8a2a2a, 0xc8b89a];

export const GAYA_RAMBUT: { id: GayaRambut; label: string }[] = [
  { id: 'jambul', label: 'Jambul' }, { id: 'pendek', label: 'Mangkuk' }, { id: 'poni', label: 'Poni' }, { id: 'belah', label: 'Belah tengah' },
  { id: 'jabrik', label: 'Jabrik' }, { id: 'cepak', label: 'Cepak' }, { id: 'kuncir', label: 'Kuncir' }, { id: 'botak', label: 'Botak' },
];
export const GAYA_BAJU: { id: GayaBaju; label: string }[] = [
  { id: 'hoodie', label: 'Hoodie' }, { id: 'kaosFtl', label: 'Kaos FTL' }, { id: 'kaos', label: 'Kaos polos' }, { id: 'tanktop', label: 'Tanktop' }, { id: 'lenganPanjang', label: 'Lengan panjang' },
];
export const GAYA_CELANA: { id: GayaCelana; label: string }[] = [
  { id: 'pendekGaris', label: 'Pendek garis' }, { id: 'pendek', label: 'Pendek' }, { id: 'capri', label: 'Capri' }, { id: 'panjang', label: 'Panjang' },
];
export const GAYA_SEPATU: { id: GayaSepatu; label: string }[] = [
  { id: 'sneaker', label: 'Sneaker' }, { id: 'hightop', label: 'High-top' },
];
export const BENTUK: { id: Bentuk; label: string }[] = [
  { id: 'kurus', label: 'Kurus' }, { id: 'normal', label: 'Normal' }, { id: 'gemuk', label: 'Gemuk' },
];

/* ---------- pembuat karakter Pebble Studio (mockup gym_world_studio_3d_character_creator.html) ---------- */
import type { Gender, Goal } from '../sim/profil';

export type KategoriCreator = 'rambut' | 'baju' | 'celana' | 'sepatu';
export interface Warnanya { nama: string; warna: number }
export interface IsiKategori<T extends string> { label: string; judulWarna: string; item: { id: T; nama: string }[]; warna: Warnanya[] }

/** Warna per kategori (sama untuk pria dan wanita, dari mockup). */
const WARNA_RAMBUT: Warnanya[] = [
  { nama: 'Espresso', warna: 0x4a3326 }, { nama: 'Obsidian', warna: 0x1e222b }, { nama: 'Silver', warna: 0x8c95a6 }, { nama: 'Azure', warna: 0x2e86de },
  { nama: 'Emerald', warna: 0x26a65b }, { nama: 'Gold', warna: 0xf2c94c }, { nama: 'Copper', warna: 0xe67e22 }, { nama: 'Crimson', warna: 0xd63031 },
];
const WARNA_BAJU: Warnanya[] = [
  { nama: 'Navy Slate', warna: 0x2c3e56 }, { nama: 'Charcoal', warna: 0x1e242e }, { nama: 'Cobalt', warna: 0x2563eb }, { nama: 'Sage', warna: 0x3d7a63 },
  { nama: 'Sand', warna: 0xc4b5a2 }, { nama: 'Coral', warna: 0xe05d44 }, { nama: 'Burgundy', warna: 0x7f1d1d }, { nama: 'Pearl', warna: 0xe2e8f0 },
];
const WARNA_CELANA: Warnanya[] = [
  { nama: 'Obsidian', warna: 0x1e242e }, { nama: 'Navy', warna: 0x1e3a5f }, { nama: 'Graphite', warna: 0x475569 }, { nama: 'Heather', warna: 0x94a3b8 },
  { nama: 'Olive', warna: 0x3f5238 }, { nama: 'Khaki', warna: 0x8c7a63 }, { nama: 'Maroon', warna: 0x6b2130 }, { nama: 'Cobalt', warna: 0x1d4ed8 },
];
const SEPATU_CREATOR: IsiKategori<GayaSepatu> = {
  label: 'SEPATU', judulWarna: 'WARNA SEPATU',
  item: [
    { id: 'sneaker', nama: 'Chunky Bubble-Sole' }, { id: 'hightop', nama: 'High-Top Trainers' }, { id: 'knit', nama: 'Sleek Knit Sneakers' }, { id: 'court', nama: 'Court Classics' },
    { id: 'slipon', nama: 'Aero Slip-Ons' }, { id: 'crossfit', nama: 'CrossFit Trainers' }, { id: 'retro', nama: 'Retro Runners' }, { id: 'angkat', nama: 'Pro Lifting Shoes' },
  ],
  warna: [
    { nama: 'Steel Blue', warna: 0x5b7ba8 }, { nama: 'Pure White', warna: 0xe2e8f0 }, { nama: 'Obsidian', warna: 0x1e242e }, { nama: 'Cobalt', warna: 0x2563eb },
    { nama: 'Amber', warna: 0xd97706 }, { nama: 'Crimson', warna: 0xdc2626 }, { nama: 'Mint', warna: 0x10b981 }, { nama: 'Slate', warna: 0x64748b },
  ],
};

export interface KatalogGender { rambut: IsiKategori<GayaRambut>; baju: IsiKategori<GayaBaju>; celana: IsiKategori<GayaCelana>; sepatu: IsiKategori<GayaSepatu> }

/**
 * Katalog pembuat karakter, terpisah untuk pria dan wanita (permintaan pemilik): gaya rambut dan pakaian berbeda,
 * sepatu sama. Kaos FTL ada di keduanya. Profil lama yang memakai gaya dari daftar gender lain tetap tampil apa adanya.
 */
export const CREATOR: Record<Gender, KatalogGender> = {
  pria: {
    rambut: { label: 'RAMBUT', judulWarna: 'WARNA RAMBUT', warna: WARNA_RAMBUT, item: [
      { id: 'jambul', nama: 'Textured Quiff' }, { id: 'poni', nama: 'Swept Fringe' }, { id: 'belah', nama: 'Side Part' }, { id: 'cepak', nama: 'Classic Crop' },
      { id: 'jabrik', nama: 'Spiky Crop' }, { id: 'slick', nama: 'Slicked Back' }, { id: 'pendek', nama: 'Bowl Cut' }, { id: 'botak', nama: 'Clean Shave' },
    ] },
    baju: { label: 'BAJU', judulWarna: 'WARNA BAJU', warna: WARNA_BAJU, item: [
      { id: 'hoodie', nama: 'Athletic Hoodie' }, { id: 'kaos', nama: 'Crewneck Tee' }, { id: 'jaket', nama: 'Zip Track Jacket' }, { id: 'lenganPanjang', nama: 'Compression Top' },
      { id: 'tanktop', nama: 'Sleeveless Tank' }, { id: 'polo', nama: 'Athletic Polo' }, { id: 'varsity', nama: 'Varsity Jacket' }, { id: 'kaosFtl', nama: 'Kaos FTL' },
    ] },
    celana: { label: 'CELANA', judulWarna: 'WARNA CELANA', warna: WARNA_CELANA, item: [
      { id: 'jogger', nama: 'Tapered Joggers' }, { id: 'pendek', nama: 'Training Shorts' }, { id: 'track', nama: 'Track Pants' }, { id: 'kargo', nama: 'Cargo Joggers' },
      { id: 'pendekGaris', nama: 'Runner Shorts' }, { id: 'sweat', nama: 'Relaxed Sweatpants' }, { id: 'kompresi', nama: 'Compression Shorts' }, { id: 'capri', nama: '3/4 Shorts' },
    ] },
    sepatu: SEPATU_CREATOR,
  },
  wanita: {
    rambut: { label: 'RAMBUT', judulWarna: 'WARNA RAMBUT', warna: WARNA_RAMBUT, item: [
      { id: 'kuncir', nama: 'High Ponytail' }, { id: 'panjang', nama: 'Long Straight' }, { id: 'gelombang', nama: 'Long Waves' }, { id: 'bob', nama: 'Sleek Bob' },
      { id: 'kepang', nama: 'Back Braid' }, { id: 'sanggul', nama: 'Top Bun' }, { id: 'cepol', nama: 'Twin Buns' }, { id: 'pixie', nama: 'Pixie Cut' },
    ] },
    baju: { label: 'BAJU', judulWarna: 'WARNA BAJU', warna: WARNA_BAJU, item: [
      { id: 'hoodieCrop', nama: 'Cropped Hoodie' }, { id: 'bra', nama: 'Sports Bra' }, { id: 'tankCrop', nama: 'Crop Tank' }, { id: 'kaos', nama: 'Fitted Tee' },
      { id: 'hoodie', nama: 'Athletic Hoodie' }, { id: 'jaket', nama: 'Zip Track Jacket' }, { id: 'lenganPanjang', nama: 'Long Sleeve Top' }, { id: 'kaosFtl', nama: 'Kaos FTL' },
    ] },
    celana: { label: 'CELANA', judulWarna: 'WARNA CELANA', warna: WARNA_CELANA, item: [
      { id: 'legging', nama: 'High-Waist Leggings' }, { id: 'kompresi', nama: 'Biker Shorts' }, { id: 'rok', nama: 'Sport Skort' }, { id: 'pendekGaris', nama: 'Runner Shorts' },
      { id: 'capri', nama: 'Capri Leggings' }, { id: 'jogger', nama: 'Tapered Joggers' }, { id: 'sweat', nama: 'Relaxed Sweatpants' }, { id: 'track', nama: 'Track Pants' },
    ] },
    sepatu: SEPATU_CREATOR,
  },
};

/** Warna kulit (dipertahankan dari creator lama, di langkah Profil). */
export const KULIT_CREATOR = KULIT;

export const GOAL: { id: Goal; nama: string; ket: string }[] = [
  { id: 'bulking', nama: 'Bulking', ket: 'Surplus kalori & bangun massa otot' },
  { id: 'cutting', nama: 'Cutting', ket: 'Defisit kalori & pertajam definisi otot' },
  { id: 'maintenance', nama: 'Maintenance', ket: 'Jaga kebugaran & komposisi tubuh' },
];

export const NAMA_ACAK: Record<Gender, string[]> = {
  pria: ['Raka', 'Bima', 'Dimas', 'Arka', 'Reza', 'Kenzo', 'Davin', 'Naufal'],
  wanita: ['Nadia', 'Alya', 'Clara', 'Kira', 'Salsa', 'Maya', 'Vina', 'Zara'],
};

/** Gaya bawaan saat ganti gender (mockup: wanita = High Ponytail, Cropped Hoodie, High-Waist Leggings). */
export const GAYA_GENDER: Record<Gender, { gayaRambut: GayaRambut; gayaBaju: GayaBaju; gayaCelana: GayaCelana }> = {
  pria: { gayaRambut: 'jambul', gayaBaju: 'hoodie', gayaCelana: 'jogger' },
  wanita: { gayaRambut: 'kuncir', gayaBaju: 'hoodieCrop', gayaCelana: 'legging' },
};
