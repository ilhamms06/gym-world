import { describe, expect, it } from 'vitest';
import { CLUB } from '../src/data/club';
import { BENTUK_AWAL } from '../src/data/tubuh';
import { migrasi } from '../src/sim/save';
import { SOSIAL } from '../src/data/sosial';
import { batasOtot, bisaPakai, ENERGI_MAKS, hadiahSpotter, MAKS_SELANG_RAWAT, metabolisme, pemainBaru, pulih, rawat, selesaiPakai, xpUntuk } from '../src/sim/state';

const ALAT = CLUB[0]!.alat;

describe('latihan', () => {
  it('energi kurang menolak pemakaian', () => {
    const p = pemainBaru(); p.energi = 1;
    expect(bisaPakai(p, ALAT[0]!).ok).toBe(false);
  });
  it('selesai latihan memakai energi, menambah stat dan XP', () => {
    const p = pemainBaru(), a = ALAT[0]!;
    const h = selesaiPakai(p, a);
    expect(p.energi).toBe(ENERGI_MAKS - a.energi);
    expect(p[a.stat]).toBeGreaterThan(1);
    expect(h.xp).toBeGreaterThan(0);
  });
  it('XP berlebih menaikkan level dan sisanya terbawa', () => {
    const p = pemainBaru(); p.xp = xpUntuk(1) - 1;
    const h = selesaiPakai(p, ALAT[0]!);
    expect(h.naikLv).toBe(true);
    expect(p.lv).toBe(2);
    expect(p.xp).toBeLessThan(xpUntuk(2));
  });
  it('energi pulih lebih cepat saat diam dan tidak melewati batas', () => {
    const a = pemainBaru(), b = pemainBaru(); a.energi = b.energi = 10;
    pulih(a, 5, true); pulih(b, 5, false);
    expect(a.energi).toBeGreaterThan(b.energi);
    pulih(a, 9999, true);
    expect(a.energi).toBe(ENERGI_MAKS);
  });
});

describe('tubuh', () => {
  const treadmill = ALAT.find((a) => a.jenis === 'treadmill')!;
  const bench = ALAT.find((a) => a.jenis === 'bench')!;
  it('bentuk awal menentukan lemak dan otot', () => {
    expect(pemainBaru('gemuk').lemak).toBe(BENTUK_AWAL.gemuk.lemak);
    expect(pemainBaru('kurus').lemak).toBeLessThan(pemainBaru('gemuk').lemak);
  });
  it('cardio menurunkan lemak, beban menaikkan otot', () => {
    const p = pemainBaru('gemuk'); const l = p.lemak, o = p.otot;
    selesaiPakai(p, treadmill);
    expect(p.lemak).toBeLessThan(l);
    const o1 = p.otot; p.energi = ENERGI_MAKS;
    selesaiPakai(p, bench);
    expect(p.otot).toBeGreaterThan(o1);
    expect(o1).toBeGreaterThanOrEqual(o);
  });
  it('otot tidak melewati batas level', () => {
    const p = pemainBaru();
    for (let i = 0; i < 400; i++) { p.energi = ENERGI_MAKS; p.xp = 0; selesaiPakai(p, bench); p.lv = 1; }
    expect(p.otot).toBeLessThanOrEqual(batasOtot(1) + 0.02);
  });
  it('tanpa latihan lemak naik dan otot susut, tetap di 0..1', () => {
    const p = pemainBaru(); const l = p.lemak, o = p.otot;
    metabolisme(p, 60);
    expect(p.lemak).toBeGreaterThan(l);
    expect(p.otot).toBeLessThan(o);
    metabolisme(p, 1e9);
    expect(p.lemak).toBe(1); expect(p.otot).toBe(0);
  });
  it('simpanan v1 dimigrasi dengan tubuh normal', () => {
    const b = migrasi({ versi: 1, p: { lv: 3, xp: 5, energi: 50, kekuatan: 2, stamina: 2, sesi: 4 } as never });
    expect(b.versi).toBe(2);
    expect(b.p?.lv).toBe(3);
    expect(b.p?.lemak).toBe(BENTUK_AWAL.normal.lemak);
  });
});

describe('rawat (waktu berjalan di server)', () => {
  it('sama dengan pulih lalu metabolisme', () => {
    const a = pemainBaru('normal'), b = pemainBaru('normal');
    a.energi = 20; b.energi = 20;
    rawat(a, 10, true);
    pulih(b, 10, true); metabolisme(b, 10);
    expect(a).toEqual(b);
  });

  it('selang panjang dibatasi dan selang negatif diabaikan', () => {
    const a = pemainBaru('normal'), b = pemainBaru('normal');
    a.energi = 0; b.energi = 0;
    rawat(a, 86_400, true);
    rawat(b, MAKS_SELANG_RAWAT, true);
    expect(a).toEqual(b);
    const c = pemainBaru('normal'); c.energi = 50;
    rawat(c, -10, true);
    expect(c.energi).toBe(50);
  });

  it('diam memulihkan energi lebih cepat daripada bergerak', () => {
    const a = pemainBaru(), b = pemainBaru();
    a.energi = 10; b.energi = 10;
    rawat(a, 10, true); rawat(b, 10, false);
    expect(a.energi).toBeGreaterThan(b.energi);
  });
});

describe('spotter', () => {
  const bench = ALAT.find((a) => a.jenis === 'bench')!;
  it('bonus XP pengangkat menambah XP tanpa mengubah energi dan stat', () => {
    const a = pemainBaru(), b = pemainBaru();
    const biasa = selesaiPakai(a, bench), dibantu = selesaiPakai(b, bench, SOSIAL.bonusXpSpotter);
    expect(dibantu.xp).toBeGreaterThan(biasa.xp);
    expect(dibantu.xp).toBe(Math.round(biasa.xp * (1 + SOSIAL.bonusXpSpotter)));
    expect(b.energi).toBe(a.energi);
    expect(b.kekuatan).toBe(a.kekuatan);
  });
  it('hadiah spotter memberi XP kecil, memakan energi, dan tidak menyentuh stat atau tubuh', () => {
    const p = pemainBaru(), awal = { ...p };
    const h = hadiahSpotter(p, bench, SOSIAL.xpSpotterRasio, SOSIAL.energiSpotter)!;
    expect(h.xp).toBeGreaterThan(0);
    expect(h.xp).toBeLessThan(bench.xp);
    expect(p.energi).toBe(awal.energi - SOSIAL.energiSpotter);
    expect(p.xp).toBe(awal.xp + h.xp);
    expect([p.kekuatan, p.stamina, p.lemak, p.otot, p.sesi]).toEqual([awal.kekuatan, awal.stamina, awal.lemak, awal.otot, awal.sesi]);
  });
  it('tanpa energi cukup tidak ada hadiah dan tidak ada yang berubah', () => {
    const p = pemainBaru(); p.energi = SOSIAL.energiSpotter - 1;
    const sebelum = { ...p };
    expect(hadiahSpotter(p, bench, SOSIAL.xpSpotterRasio, SOSIAL.energiSpotter)).toBeNull();
    expect(p).toEqual(sebelum);
  });
  it('XP per energi spotter tidak lebih menguntungkan dari latihan sendiri', () => {
    // XP per energi spotter tidak boleh melebihi XP per energi mengangkat: kalau melebihi, dua akun bisa saling jadi mesin XP.
    const dari = (hadiah: number, energi: number) => hadiah / energi;
    expect(dari(Math.round(bench.xp * SOSIAL.xpSpotterRasio), SOSIAL.energiSpotter)).toBeLessThanOrEqual(dari(bench.xp * (1 + SOSIAL.bonusXpSpotter), bench.energi) + 0.2);
  });
});
