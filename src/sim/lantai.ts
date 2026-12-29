/** Ketinggian tanah dan lantai di dalam gedung club. Murni: dipakai sim, render, dan uji. */
import type { Gedung } from './denah';

/** Pemain di atas ambang ini dianggap berada di lantai 2 (tengah tangga = pindah lantai). */
export const ambangLantai2 = (g: Gedung): number => g.tinggiLantai * 0.58;

export const lantaiDari = (g: Gedung, y: number): 0 | 1 => (y > ambangLantai2(g) ? 1 : 0);

export const dalamGedung = (g: Gedung, x: number, z: number): boolean => Math.abs(x) < g.hx && Math.abs(z) < g.hz;

/** Tinggi tempat berpijak. `y` = tinggi pemain sekarang, untuk membedakan lantai 1 dan 2 di bawah/atas yang sama. */
export function tinggiTanah(g: Gedung, x: number, z: number, y: number): number {
  if (g.satuLantai) return 0;
  const t = g.tangga;
  if (x >= t.x0 && x <= t.x1 && z >= t.z0 && z <= t.z1) {
    const f = (x - t.x0) / (t.x1 - t.x0);
    return g.tinggiLantai * (t.balik ? 1 - f : f);
  }
  if (lantaiDari(g, y) === 1 && dalamGedung(g, x, z)) return g.tinggiLantai;
  return 0;
}
