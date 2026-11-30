import { describe, expect, it } from 'vitest';
import { CLUB } from '../src/data/club';
import studio from '../src/data/club/main-studio.json';
import { periksaClub } from '../src/sim/periksaClub';
import { tinggiTanah } from '../src/sim/lantai';
import { buatPetaNav, cariJalur, titikBebasTerdekat } from '../src/sim/npc';
import { titikPakai } from '../src/sim/tempat';
import { tabrakDari } from '../src/sim/denah';

const klub = CLUB.find((c) => c.id === 'main-studio')!;

describe('map Main Studio (satu lantai, tanpa gerbang)', () => {
  it('terdaftar dan lolos pemeriksaan club tanpa galat', () => {
    expect(klub).toBeTruthy();
    expect(periksaClub(studio).galat).toEqual([]);
  });

  it('tanah selalu setinggi lantai, termasuk di petak tangga tiruan', () => {
    const t = klub.denah.gedung.tangga;
    expect(tinggiTanah(klub.denah.gedung, (t.x0 + t.x1) / 2, (t.z0 + t.z1) / 2, 0)).toBe(0);
    expect(tinggiTanah(klub.denah.gedung, 0, 0, 5)).toBe(0);
  });

  it('tanpa gerbang: tidak ada kotak gerbang dan tidak ada interaksi check-in', () => {
    expect(tabrakDari(klub.denah).gerbang).toBeNull();
  });

  it('setiap alat bisa dicapai dari titik lahir, dan jalurnya tidak pernah naik ke lantai 2', () => {
    const peta = buatPetaNav(klub.denah);
    const mulai = titikBebasTerdekat(peta, 0, klub.denah.spawn.x, klub.denah.spawn.z, 2)!;
    for (const a of klub.alat) {
      const tp = titikPakai(klub.denah.gedung, a);
      const dekat = titikBebasTerdekat(peta, 0, tp.x, tp.z, 2.4);
      expect(dekat, a.id).toBeTruthy();
      const j = cariJalur(peta, mulai, dekat!);
      expect(j, a.id).toBeTruthy();
      expect(j!.every((t) => t.lantai === 0)).toBe(true);
    }
  });
});
