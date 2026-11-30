import { describe, expect, it } from 'vitest';
import { KATALOG_ALAT, type DefAlat, type JenisAlat } from '../src/data/alat';
import { KATALOG_GAYA, MINI, TARGET_HARIAN } from '../src/data/mini';
import { beliGaya, bolehMulai, daftarTarget, gabungProgres, hariDari, kurasLari, napasYoga, nilaiKetukan, nilaiNapas, punyaGaya, repBeban, tickKardio, tickSofa, xpTotal } from '../src/sim/latihan';
import { pemainBaru, xpUntuk } from '../src/sim/state';

const alat = (jenis: JenisAlat): DefAlat => ({ id: `${jenis}1`, jenis, x: 0, z: 0, rot: 0, ...KATALOG_ALAT[jenis] });
const T0 = Date.UTC(2026, 10, 30, 3, 0, 0); // 10.00 WIB

describe('mini-game beban', () => {
  it('nilai ketukan mengikuti jarak jarum dari tengah zona', () => {
    const z = [0.39, 0.22] as const;
    expect(nilaiKetukan(0.5, z)).toBe('sempurna');
    expect(nilaiKetukan(0.42, z)).toBe('bagus');
    expect(nilaiKetukan(0.33, z)).toBe('oke');
    expect(nilaiKetukan(0.05, z)).toBe('meleset');
  });

  it('rep sempurna memberi XP, koin, kalori, dan memakan energi; meleset tidak memberi apa-apa', () => {
    const p = pemainBaru();
    const h = repBeban(p, alat('bench'), 'sempurna', T0)!;
    expect(h).toMatchObject({ xp: 22, koin: 10, kkal: MINI.beban.kkalBerat, energi: -MINI.beban.energiBerat });
    expect(p.koin).toBe(60); expect(p.rep).toBe(1); expect(p.xpKat.kekuatan).toBe(22);
    const m = repBeban(p, alat('bench'), 'meleset', T0)!;
    expect(m.xp).toBe(0); expect(p.rep).toBe(1);
  });

  it('dumbbell lebih ringan dari bench, dan rep di alat yang salah ditolak', () => {
    const p = pemainBaru();
    expect(repBeban(p, alat('rak'), 'bagus', T0)!.energi).toBe(-MINI.beban.energiRingan);
    expect(repBeban(p, alat('treadmill'), 'bagus', T0)).toBeNull();
  });

  it('energi habis: rep berhenti dan latihan harus selesai', () => {
    const p = { ...pemainBaru(), energi: MINI.energiHabis };
    expect(repBeban(p, alat('smith'), 'sempurna', T0)).toMatchObject({ habis: true, xp: 0 });
    expect(bolehMulai({ ...pemainBaru(), energi: 5 }, alat('bench')).ok).toBe(false);
    expect(bolehMulai({ ...pemainBaru(), energi: 0 }, alat('sofa')).ok).toBe(true);
  });

  it('naik level: koin bonus dan energi penuh', () => {
    const p = { ...pemainBaru(), xp: xpUntuk(1) - 5, energi: 40 };
    const h = repBeban(p, alat('bench'), 'sempurna', T0)!;
    expect(h.naikLv).toBe(true); expect(p.lv).toBe(2); expect(p.energi).toBe(100);
    expect(p.koin).toBe(50 + 10 + MINI.naikLevel.koin);
  });
});

describe('mini-game kardio, yoga, sofa, lari', () => {
  it('tick kardio: jarak selalu bertambah, XP dan koin hanya di zona', () => {
    const p = pemainBaru();
    const luar = tickKardio(p, alat('treadmill'), false, T0)!;
    expect(luar.xp).toBe(0); expect(luar.jarak).toBeCloseTo(MINI.kardio.jarakLuar * MINI.kardio.tickDetik);
    const zona = tickKardio(p, alat('treadmill'), true, T0)!;
    expect(zona).toMatchObject({ xp: 10, koin: 4 });
    expect(p.xpKat.kardio).toBe(10);
  });

  it('napas yoga di jendela memulihkan energi; di luar jendela gagal', () => {
    expect(nilaiNapas(0.5)).toBe('gagal'); expect(nilaiNapas(0.94)).toBe('sempurna'); expect(nilaiNapas(0.8)).toBe('tenang'); expect(nilaiNapas(1.2)).toBe('gagal');
    const p = { ...pemainBaru(), energi: 50 };
    expect(napasYoga(p, alat('yoga'), 'sempurna', T0)).toMatchObject({ xp: 20, koin: 8, energi: 12 });
    expect(p.energi).toBe(62); expect(p.xpKat.kelenturan).toBe(20);
  });

  it('sofa mengisi energi sampai penuh', () => {
    const p = { ...pemainBaru(), energi: 90 };
    expect(tickSofa(p, alat('sofa'), 1, T0)!.energi).toBe(10);
    expect(p.energi).toBe(100);
  });

  it('lari menguras energi dan berhenti di bawah batas', () => {
    const p = { ...pemainBaru(), energi: 10 };
    expect(kurasLari(p, 1)).toBe(true); expect(p.energi).toBeCloseTo(4.5);
    expect(kurasLari({ ...pemainBaru(), energi: 3 }, 1)).toBe(false);
  });
});

describe('target harian', () => {
  it('lima rep bench menuntaskan target beban sekali, dengan hadiahnya', () => {
    const p = pemainBaru(), def = TARGET_HARIAN.find((t) => t.id === 'beban')!;
    let selesai = 0;
    for (let i = 0; i < 7; i++) selesai += repBeban(p, alat('bench'), 'oke', T0)!.target.length;
    expect(selesai).toBe(1);
    expect(p.koin).toBe(50 + 7 * 3 + def.koin + MINI.naikLevel.koin * (p.lv - 1));
    expect(daftarTarget(p, T0).find((t) => t.id === 'beban')).toMatchObject({ nilai: 5, beres: true });
  });

  it('berganti hari pada tengah malam WIB', () => {
    expect(hariDari(Date.UTC(2026, 10, 30, 16, 59))).toBe('2026-11-30');
    expect(hariDari(Date.UTC(2026, 10, 30, 17, 1))).toBe('2026-12-01');
    const p = pemainBaru();
    tickSofa(p, alat('sofa'), 1, T0);
    expect(daftarTarget(p, T0).find((t) => t.id === 'istirahat')!.beres).toBe(true);
    expect(daftarTarget(p, T0 + 24 * 3600_000).find((t) => t.id === 'istirahat')!.beres).toBe(false);
  });
});

describe('toko gaya', () => {
  it('warna gratis sudah dimiliki; beli memotong koin dan mencatat kepemilikan', () => {
    const p = pemainBaru(), gratis = KATALOG_GAYA.baju[0]!, mint = KATALOG_GAYA.baju[2]!;
    expect(punyaGaya(p, 'baju', gratis.warna)).toBe(true);
    expect(beliGaya(p, 'baju', gratis.warna)).toEqual({ ok: false, alasan: 'sudah punya' });
    expect(beliGaya(p, 'baju', mint.warna)).toEqual({ ok: true, harga: 25 });
    expect(p.koin).toBe(25); expect(punyaGaya(p, 'baju', mint.warna)).toBe(true);
    expect(beliGaya(p, 'baju', KATALOG_GAYA.baju[5]!.warna)).toEqual({ ok: false, alasan: 'koin kurang' });
    expect(beliGaya(p, 'baju', 0x123456)).toEqual({ ok: false, alasan: 'tidak ada' });
  });
});

describe('penggabungan saat bentrok', () => {
  it('selisih ruang ini ditambahkan ke progres terbaru dari ruang lain', () => {
    const dasar = pemainBaru();
    const kita = structuredClone(dasar);
    for (let i = 0; i < 3; i++) repBeban(kita, alat('bench'), 'sempurna', T0);
    const baru = { ...structuredClone(dasar), sesi: 5, koin: 200, rep: 10 };
    const g = gabungProgres(dasar, kita, baru);
    expect(g.sesi).toBe(5); expect(g.koin).toBe(200 + (kita.koin - dasar.koin)); expect(g.rep).toBe(13);
    expect(xpTotal(g)).toBe(xpTotal(baru) + xpTotal(kita) - xpTotal(dasar));
    expect(g.energi).toBe(kita.energi);
  });
});
