/** Ketinggian tanah dan lantai di FTL Mampang. Murni: dipakai sim, render, dan uji. */
import { MAMPANG, TANGGA } from '../data/mampang';

/** Pemain di atas ambang ini dianggap berada di lantai 2 (tengah tangga = pindah lantai). */
export const AMBANG_LANTAI2 = MAMPANG.H * 0.58;

export const lantaiDari = (y: number): 0 | 1 => (y > AMBANG_LANTAI2 ? 1 : 0);

export const dalamMampang = (x: number, z: number): boolean =>
  Math.abs(x - MAMPANG.x) < MAMPANG.hx && Math.abs(z - MAMPANG.z) < MAMPANG.hz;

/** Tinggi tempat berpijak. `y` = tinggi pemain sekarang, untuk membedakan lantai 1 dan 2 di bawah/atas yang sama. */
export function tinggiTanah(x: number, z: number, y: number): number {
  const lx = x - MAMPANG.x, lz = z - MAMPANG.z;
  if (lx >= TANGGA.x0 && lx <= TANGGA.x1 && lz >= TANGGA.z0 && lz <= TANGGA.z1) {
    return MAMPANG.H * (lx - TANGGA.x0) / (TANGGA.x1 - TANGGA.x0);
  }
  if (lantaiDari(y) === 1 && dalamMampang(x, z)) return MAMPANG.H;
  return 0;
}
