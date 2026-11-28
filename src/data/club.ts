/** Tempat latihan yang bisa dipilih di halaman utama. Posisi dalam meter di peta dunia. */
import { ALAT, type DefAlat } from './alat';
import { MAMPANG } from './mampang';

export interface Club {
  id: string; nama: string; tag: string; deskripsi: string; warna: string;
  spawn: { x: number; z: number; yaw: number };
  /** alat dalam jarak `radius` dari pusat dianggap milik club ini */
  pusat: { x: number; z: number }; radius: number;
}

/** Spawn di lobi, di dalam gedung. Club lain menyusul setelah ada denah aslinya. */
export const CLUB: Club[] = [
  {
    id: 'ftl-mampang', nama: 'FTL Mampang', tag: '2 lantai', warna: '#2fb5a8',
    deskripsi: 'Lobi dengan resepsionis dan gate Face ID, lounge, loker, dan kamar mandi. Lantai 2 berisi alat gym lengkap.',
    spawn: { x: MAMPANG.x, z: MAMPANG.z + 9.5, yaw: Math.PI }, pusat: { x: MAMPANG.x, z: MAMPANG.z }, radius: 20,
  },
];

export const alatClub = (c: Club): DefAlat[] => ALAT.filter((a) => Math.hypot(a.x - c.pusat.x, a.z - c.pusat.z) < c.radius);
