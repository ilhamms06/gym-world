/** Denah FTL Mampang. Koordinat lokal: asal di tengah gedung, depan (pintu) = +Z. Satuan meter. */
import type { Profil } from '../sim/profil';

/** Gedung berdiri di pusat dunia: tidak ada apa pun di luarnya selain panggung dan langit. */
export const MAMPANG = { x: 0, z: 0, hx: 15, hz: 12, H: 3.8, pintu: 2.5 };

/** Tangga naik ke arah +X sepanjang dinding utara; ujung atasnya menyambung ke lantai 2. */
export const TANGGA = { x0: -4, x1: 6, z0: -12, z1: -9 };

/** Gate check-in: sekat di z=4 memisahkan lobi (depan) dari area dalam. */
export const GERBANG = { z: 4, setengah: 0.8 };
export const KIOSK = { x: 1.8, z: 5.0, radius: 2.6 };

export const dunia = (lx: number, lz: number) => ({ x: MAMPANG.x + lx, z: MAMPANG.z + lz });

export interface DefNpc {
  id: string; nama: string; peran: string;
  x: number; z: number; yaw: number;
  /** titik dan jarak tempat pemain bisa mengajak bicara */
  titik: { x: number; z: number }; radius: number;
  profil: Profil; dialog: string[];
}

export const NPC: DefNpc[] = [
  {
    id: 'fo-rina', nama: 'Rina', peran: 'Front Office', x: -9.5, z: 6.0, yaw: 0, titik: { x: -9.5, z: 8.7 }, radius: 2.4,
    profil: { nama: 'Rina', kulit: 0xf5c9a0, rambut: 0x4a2c1a, gayaRambut: 'pendek', baju: 0x2fb5a8, celana: 0x1b1233, bentuk: 'normal' },
    dialog: [
      'Halo {nama}! Selamat datang di FTL Mampang.',
      'Lantai 1 ada lounge, loker, dan kamar mandi. Semua alat gym ada di lantai 2.',
      'Scan wajahmu di gate Face ID dulu ya. Selamat latihan!',
    ],
  },
  {
    id: 'fo-doni', nama: 'Doni', peran: 'Front Office', x: -6.5, z: 6.0, yaw: 0, titik: { x: -6.5, z: 8.7 }, radius: 2.4,
    profil: { nama: 'Doni', kulit: 0xc68642, rambut: 0x1c1626, gayaRambut: 'jambul', baju: 0x2fb5a8, celana: 0x1b1233, bentuk: 'normal' },
    dialog: [
      'Hai {nama}! Belum check-in? Gate Face ID ada di sebelah kananku.',
      'Habis latihan, istirahat di lounge. Bar jusnya enak.',
      'Mau ganti baju? Loker ada di sisi kiri, lewat gate.',
    ],
  },
];
