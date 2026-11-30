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
