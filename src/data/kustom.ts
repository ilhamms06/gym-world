/** Pilihan kustomisasi karakter. */
import type { Bentuk, GayaRambut } from '../sim/profil';

export const KULIT = [0xffe0c8, 0xf5c9a0, 0xe0a97a, 0xc68642, 0x8d5524, 0x5c3a21];
export const RAMBUT = [0x1c1626, 0x4a2c1a, 0x8a5a2b, 0xd9a441, 0xc8392b, 0x6a4bd6, 0xe8e8f0];
export const BAJU = [0xff6a3d, 0x3a9be8, 0x2faa6e, 0xffc83d, 0xe84a8f, 0x6a4bd6, 0xf5f1e8, 0x1b1233];
export const SEPATU = [0xf5f1e8, 0x1b1233, 0xff6a3d, 0x3a9be8, 0x2faa6e, 0xffc83d];
export const CELANA = [0x2a3a8a, 0x1b1233, 0x4a4a5a, 0x2f6a4a, 0x8a2a2a, 0xc8b89a];

export const GAYA_RAMBUT: { id: GayaRambut; label: string }[] = [
  { id: 'jambul', label: 'Jambul' }, { id: 'pendek', label: 'Pendek' }, { id: 'botak', label: 'Botak' },
];
export const BENTUK: { id: Bentuk; label: string }[] = [
  { id: 'kurus', label: 'Kurus' }, { id: 'normal', label: 'Normal' }, { id: 'gemuk', label: 'Gemuk' },
];
