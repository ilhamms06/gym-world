/** Partikel dan motion blur: bagian hitungannya, tanpa GPU. */
import { beforeAll, describe, expect, it } from 'vitest';
import { PROFIL_BAKU } from '../src/sim/profil';
import type { Butir } from '../src/render/efek';

const konteks: unknown = new Proxy(() => undefined, { get: () => konteks, apply: () => konteks, set: () => true });
const kanvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (_t, k) => (k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : konteks), set: () => true }) });
let E: typeof import('../src/render/efek'), B: typeof import('../src/render/buram'), A: typeof import('../src/render/avatar'), G: typeof import('../src/render/gerakan'), T: typeof import('three');
beforeAll(async () => {
  (globalThis as { document?: unknown }).document = { createElement: kanvas };
  [E, B, A, G, T] = await Promise.all([import('../src/render/efek'), import('../src/render/buram'), import('../src/render/avatar'), import('../src/render/gerakan'), import('three')]);
});
const butir = (b: Partial<Butir>): Butir => ({ x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, umur: 0, maks: 1, dari: 0.1, ke: 0.1, r: 1, g: 1, b: 1, alfa: 1, bentuk: 0, putar: 0, laju: 0, berat: 0, hambat: 0, cahaya: 0, tarik: 0, lantai: 0, ...b });
const buat = (tenang = false) => E.buatEfek(new T.Scene(), { ringan: false, tenang: () => tenang, hx: 10, hz: 10 });

describe('partikel', () => {
  it('kolam tidak melewati batas, yang tertua mengalah, dan semua akhirnya mati', () => {
    const k = new E.Kolam(5);
    for (let i = 0; i < 9; i++) k.tambah(butir({ x: i }));
    expect(k.hidup.map((b) => b.x)).toEqual([4, 5, 6, 7, 8]);
    for (let i = 0; i < 61; i++) k.maju(1 / 60);
    expect(k.hidup).toHaveLength(0);
  });

  it('tetes hilang di lantai, kertas berbaring di atasnya', () => {
    const k = new E.Kolam(5);
    k.tambah(butir({ bentuk: 1, berat: 7, maks: 9 })); k.tambah(butir({ bentuk: 3, berat: 7, maks: 9, lantai: 0.2 }));
    for (let i = 0; i < 120; i++) k.maju(1 / 60);
    expect(k.hidup).toHaveLength(1);
    expect(k.hidup[0]?.y).toBeCloseTo(0.215);
  });

  it('langkah baru dihitung saat kaki yang benar berada di depan', () => {
    const a = A.buatAvatar(PROFIL_BAKU), v = new T.Vector3(), z = (s: 'K' | 'R') => a.tulang[`telapak${s}`].getWorldPosition(v).z;
    let n = 0;
    for (let i = 0, lalu = NaN; i < 200; i++) {
      G.animasiAvatar(a, 1 / 60, 1, 'lari', i / 60); a.grup.updateMatrixWorld(true);
      const l = E.nomorLangkah(a.fase);
      if (i > 40 && l !== lalu) { n++; if (l % 2 === 0) expect(z('K')).toBeGreaterThan(z('R')); else expect(z('R')).toBeGreaterThan(z('K')); }
      lalu = l;
    }
    expect(n).toBeGreaterThan(6);
  });

  it('keringat baru muncul setelah bekerja keras, dan tidak saat diam', () => {
    for (const [pose, ada] of [['treadmill', true], ['diam', false]] as const) {
      const e = buat(), a = A.buatAvatar(PROFIL_BAKU), o = new T.Vector3();
      let awal = 0, akhir = 0;
      for (let i = 0; i < 600; i++) {
        G.animasiAvatar(a, 1 / 60, 1, pose, i / 60); e.ikuti(a, 1 / 60, pose, 0); e.perbarui(1 / 60, i / 60, o, o, true);
        if (i < 120) awal = Math.max(awal, e.jumlah()); else akhir = Math.max(akhir, e.jumlah());
      }
      expect(awal).toBe(0); expect(akhir > 0).toBe(ada);
    }
  });

  it('konfeti ditiadakan kalau pemain meminta gerak dikurangi', () => {
    const biasa = buat(), tenang = buat(true);
    biasa.konfeti(0, 0, 0); tenang.konfeti(0, 0, 0);
    expect(tenang.jumlah()).toBeLessThan(biasa.jumlah() / 3);
  });
});

describe('motion blur', () => {
  it('panjang kabur sama di laju bingkai berapa pun, dan nol tanpa waktu', () => {
    const laju = 3;
    expect(laju * (1 / 120) * B.skalaRana(1 / 120)).toBeCloseTo(laju * (1 / 30) * B.skalaRana(1 / 30));
    expect(B.skalaRana(0)).toBe(0);
  });
});
