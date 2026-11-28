import { describe, expect, it } from 'vitest';
import { ALAT } from '../src/data/alat';
import { dunia, MAMPANG, TANGGA } from '../src/data/mampang';
import { dalamMampang, lantaiDari, tinggiTanah } from '../src/sim/lantai';

const T = (lx: number, lz: number, y: number) => { const p = dunia(lx, lz); return tinggiTanah(p.x, p.z, y); };

describe('lantai Mampang', () => {
  it('tangga naik mulus dari 0 ke tinggi lantai 2', () => {
    const zt = (TANGGA.z0 + TANGGA.z1) / 2;
    expect(T(TANGGA.x0, zt, 0)).toBeCloseTo(0);
    expect(T(TANGGA.x1, zt, 0)).toBeCloseTo(MAMPANG.H);
    let prev = 0;
    for (let x = TANGGA.x0; x <= TANGGA.x1; x += 0.1) { const y = T(x, zt, prev); expect(y - prev).toBeLessThan(0.1); prev = y; }
  });
  it('di luar tangga: lantai 1 = tanah, lantai 2 = H, di luar gedung selalu tanah', () => {
    expect(T(0, 0, 0)).toBe(0);
    expect(T(0, 0, MAMPANG.H)).toBe(MAMPANG.H);
    const luar = dunia(MAMPANG.hx + 3, 0);
    expect(tinggiTanah(luar.x, luar.z, MAMPANG.H)).toBe(0);
    expect(dalamMampang(luar.x, luar.z)).toBe(false);
  });
  it('lantaiDari memisahkan ujung bawah dan atas tangga', () => {
    expect(lantaiDari(0)).toBe(0);
    expect(lantaiDari(MAMPANG.H)).toBe(1);
  });
  it('semua alat lantai 2 berada di dalam gedung dan di luar lubang tangga', () => {
    const l2 = ALAT.filter((a) => a.lantai === 1);
    expect(l2.length).toBeGreaterThanOrEqual(15);
    for (const a of l2) {
      expect(dalamMampang(a.x, a.z)).toBe(true);
      const lx = a.x - MAMPANG.x, lz = a.z - MAMPANG.z;
      expect(lx >= TANGGA.x0 && lx <= TANGGA.x1 && lz >= TANGGA.z0 && lz <= TANGGA.z1).toBe(false);
    }
  });
});
