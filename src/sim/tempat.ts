/** Tempat berdiri tiap jenis alat saat dipakai. Dipakai klien (menaruh pemain) dan server (memutuskan posisi pemain yang sedang memakai alat). */
import type { DefAlat, JenisAlat } from '../data/alat';
import type { Gedung } from './denah';

/** `off` = (x, tinggi pijakan, z) lokal terhadap alat; `hadap` = arah hadap relatif terhadap putaran alat. */
export const TEMPAT: Record<JenisAlat, { off: [number, number, number]; hadap: number }> = {
  treadmill: { off: [0, 0.27, 0], hadap: 0 },
  sepeda: { off: [0, 0, 0], hadap: 0 },
  bench: { off: [0, 0, 0], hadap: 0 },
  rak: { off: [0.75, 0, 0], hadap: -Math.PI / 2 }, // di samping rak, menghadapnya
  cable: { off: [0, 0, 0.85], hadap: Math.PI },
  smith: { off: [0, 0, 0], hadap: 0 },
  elips: { off: [0, 0, 0], hadap: 0 },
  yoga: { off: [0, 0, 0], hadap: 0 },
  sofa: { off: [0, 0, 0.12], hadap: 0 },
};

/** Titik berdiri, tinggi pijakan (termasuk lantai alat), dan arah hadap pemain yang memakai `a`. */
export function titikPakai(g: Gedung, a: DefAlat): { x: number; y: number; z: number; yaw: number; naik: number } {
  const t = TEMPAT[a.jenis], c = Math.cos(a.rot), s = Math.sin(a.rot);
  const [ox, oy, oz] = t.off;
  return { x: a.x + ox * c + oz * s, y: a.lantai ? g.tinggiLantai : 0, z: a.z - ox * s + oz * c, yaw: a.rot + t.hadap, naik: oy };
}

/**
 * Tempat berdiri spotter: di belakang kepala pengangkat. Di bench, pengangkat berbaring dengan kepala ke arah -Z lokal dan
 * kaki ke +Z (lihat pose bench di `render/gerakan.ts`), jadi spotter berdiri di -Z menghadap +Z, searah pengangkat.
 */
export function titikSpotter(g: Gedung, a: DefAlat): { x: number; y: number; z: number; yaw: number } {
  const c = Math.cos(a.rot), s = Math.sin(a.rot), oz = -1.35;
  return { x: a.x + oz * s, y: a.lantai ? g.tinggiLantai : 0, z: a.z + oz * c, yaw: a.rot };
}
