import { describe, expect, it } from 'vitest';
import { CLUB } from '../src/data/club';
import { dalamGedung, lantaiDari, tinggiTanah } from '../src/sim/lantai';

const klub = CLUB[0]!, G = klub.denah.gedung, TG = G.tangga, H = G.tinggiLantai;

describe('lantai gedung', () => {
  it('tangga naik mulus dari 0 ke tinggi lantai 2', () => {
    const zt = (TG.z0 + TG.z1) / 2;
    expect(tinggiTanah(G, TG.x0, zt, 0)).toBeCloseTo(0);
    expect(tinggiTanah(G, TG.x1, zt, 0)).toBeCloseTo(H);
    let prev = 0;
    for (let x = TG.x0; x <= TG.x1; x += 0.1) { const y = tinggiTanah(G, x, zt, prev); expect(y - prev).toBeLessThan(0.1); prev = y; }
  });
  it('di luar tangga: lantai 1 = tanah, lantai 2 = tinggi lantai, di luar gedung selalu tanah', () => {
    expect(tinggiTanah(G, 0, 0, 0)).toBe(0);
    expect(tinggiTanah(G, 0, 0, H)).toBe(H);
    expect(tinggiTanah(G, G.hx + 3, 0, H)).toBe(0);
    expect(dalamGedung(G, G.hx + 3, 0)).toBe(false);
  });
  it('lantaiDari memisahkan ujung bawah dan atas tangga', () => {
    expect(lantaiDari(G, 0)).toBe(0);
    expect(lantaiDari(G, H)).toBe(1);
  });
  it('semua alat lantai 2 berada di dalam gedung dan di luar lubang tangga', () => {
    const l2 = klub.alat.filter((a) => a.lantai === 1);
    expect(l2.length).toBeGreaterThanOrEqual(15);
    for (const a of l2) {
      expect(dalamGedung(G, a.x, a.z)).toBe(true);
      expect(a.x >= TG.x0 && a.x <= TG.x1 && a.z >= TG.z0 && a.z <= TG.z1).toBe(false);
    }
  });
});
