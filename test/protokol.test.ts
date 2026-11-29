import { describe, expect, it } from 'vitest';
import { CLUB } from '../src/data/club';
import { bolehPakai, BATAS_KLAIM, dalamJangkauan, dekatAlat, JARAK_CHAT, KAPASITAS_RUANG, kodePose, MAKS_LAJU, periksaGerak, POSE_KODE, poseDariKode, sahLatihan, SkemaPesanKlien } from '../src/sim/protokol';
import { PROFIL_BAKU } from '../src/sim/profil';
import { titikPakai, titikSpotter } from '../src/sim/tempat';

const klub = CLUB[0]!, G = klub.denah.gedung, H = G.tinggiLantai;
const alat = (id: string) => klub.alat.find((a) => a.id === id)!;

describe('pesan klien', () => {
  it('menerima pesan yang benar dan menolak yang salah', () => {
    expect(SkemaPesanKlien.safeParse({ t: 'pos', x: 1, y: 0, z: 2, yaw: 0.5, pose: 'jalan' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'pakai', alat: 'bench1' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'pos', x: NaN, y: 0, z: 0, yaw: 0, pose: 'diam' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'pos', x: 9999, y: 0, z: 0, yaw: 0, pose: 'diam' }).success).toBe(false);
    // pose alat tidak boleh dikirim lewat posisi: hanya lewat klaim
    expect(SkemaPesanKlien.safeParse({ t: 'pos', x: 0, y: 0, z: 0, yaw: 0, pose: 'bench' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'tidakAda' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'pakai', alat: 'x'.repeat(100) }).success).toBe(false);
  });
  it('hello: nama tamu divalidasi dan angka kosmetik dijepit', () => {
    const baik = SkemaPesanKlien.safeParse({ t: 'hello', club: 'ftl-mampang', nama: 'Budi', lemak: 0.5 });
    expect(baik.success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'hello', club: 'ftl-mampang', nama: '<b>x</b>' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'hello', club: 'ftl-mampang', lemak: 5 }).success).toBe(false);
    const profil = SkemaPesanKlien.safeParse({ t: 'hello', club: 'ftl-mampang', nama: 'Budi', profil: PROFIL_BAKU });
    expect(profil.success).toBe(true);
  });
});

describe('pesan selesai dan batal', () => {
  it('batal dikenali dan alatnya divalidasi', () => {
    expect(SkemaPesanKlien.safeParse({ t: 'batal', alat: 'bench1' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'batal' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'batal', alat: '' }).success).toBe(false);
  });

  it('klien tidak bisa menyelipkan hadiahnya sendiri lewat selesai', () => {
    const m = SkemaPesanKlien.safeParse({ t: 'selesai', alat: 'bench1', xp: 99999, lv: 999 });
    expect(m.success).toBe(true);
    expect(m.success && 'xp' in m.data).toBe(false); // bidang asing dibuang skema
  });
});

describe('periksa gerak', () => {
  it('berjalan wajar lolos; di luar gedung, terlalu cepat, dan tinggi salah ditolak', () => {
    expect(periksaGerak(G, { x: 0, y: 0, z: 8 }, { x: 0.4, y: 0, z: 7.6 }, 100).ok).toBe(true);
    expect(periksaGerak(G, { x: 0, y: 0, z: 8 }, { x: 0, y: 0, z: 20 }, 100)).toMatchObject({ ok: false, alasan: 'di luar gedung' });
    expect(periksaGerak(G, { x: 0, y: 0, z: 8 }, { x: 10, y: 0, z: 8 }, 100)).toMatchObject({ ok: false, alasan: 'terlalu cepat' });
    expect(periksaGerak(G, { x: 0, y: 0, z: 0 }, { x: 0, y: H, z: 0.2 }, 100)).toMatchObject({ ok: false });
  });
  it('jeda panjang mengizinkan jarak lebih jauh, sebatas laju maksimum', () => {
    const jauh = MAKS_LAJU * 2 + 0.5;
    expect(periksaGerak(G, { x: -14, y: 0, z: 8 }, { x: -14 + Math.min(jauh, 25), y: 0, z: 8 }, 2000).ok).toBe(true);
    expect(periksaGerak(G, { x: -14, y: 0, z: 8 }, { x: 14, y: 0, z: 8 }, 500)).toMatchObject({ ok: false });
  });
  it('tangga dan lantai 2 lolos dengan tinggi yang benar', () => {
    const t = G.tangga, zt = (t.z0 + t.z1) / 2;
    expect(periksaGerak(G, { x: t.x0, y: 0, z: zt }, { x: t.x0 + 0.5, y: (H * 0.5) / (t.x1 - t.x0), z: zt }, 150).ok).toBe(true);
    expect(periksaGerak(G, { x: 0, y: H, z: 2 }, { x: 0.3, y: H, z: 2 }, 100).ok).toBe(true);
  });
});

describe('klaim alat', () => {
  it('hanya boleh dekat dan di lantai yang sama', () => {
    const b = alat('bench1');
    expect(bolehPakai(G, b, { x: b.x + 1, y: H, z: b.z })).toEqual({ ok: true });
    expect(bolehPakai(G, b, { x: b.x + 6, y: H, z: b.z })).toMatchObject({ ok: false, alasan: 'terlalu jauh' });
    expect(bolehPakai(G, b, { x: b.x, y: 0, z: b.z })).toMatchObject({ ok: false, alasan: 'beda lantai' });
  });
  it('latihan sah setelah 80% durasi; klaim kedaluwarsa lebih lama dari durasi', () => {
    const b = alat('bench1');
    expect(sahLatihan(b, 1000)).toBe(false);
    expect(sahLatihan(b, b.durasi * 1000 * 0.9)).toBe(true);
    expect(BATAS_KLAIM(b)).toBeGreaterThan(b.durasi * 1000);
  });
  it('titik berdiri tiap alat berada di dalam gedung dan di lantai alatnya', () => {
    for (const a of klub.alat) {
      const p = titikPakai(G, a);
      expect(Math.abs(p.x) < G.hx && Math.abs(p.z) < G.hz, a.id).toBe(true);
      expect(p.y).toBe(a.lantai ? H : 0);
    }
  });
});

describe('kode pose', () => {
  it('bolak-balik, dan kode asing jatuh ke diam', () => {
    for (const p of POSE_KODE) expect(poseDariKode(kodePose(p))).toBe(p);
    expect(poseDariKode(99)).toBe('diam');
    expect(KAPASITAS_RUANG).toBe(20);
  });
});

describe('chat dan emote', () => {
  it('skema menerima kode dan teks yang wajar, menolak yang rusak', () => {
    expect(SkemaPesanKlien.safeParse({ t: 'emote', kode: 'sapa' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'emote', kode: 'kode-ngawur' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'chat', teks: 'halo' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'chat', teks: '' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'chat', teks: 'x'.repeat(401) }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'chat', teks: 5 }).success).toBe(false);
  });
  it('terdengar hanya di lantai yang sama dan dalam jarak chat', () => {
    const a = { x: 0, y: 0, z: 0 };
    expect(dalamJangkauan(G, a, { x: JARAK_CHAT - 1, y: 0, z: 0 })).toBe(true);
    expect(dalamJangkauan(G, a, { x: JARAK_CHAT + 1, y: 0, z: 0 })).toBe(false);
    expect(dalamJangkauan(G, a, { x: 1, y: H, z: 0 })).toBe(false);
  });
});

describe('antre dan spotter', () => {
  it('skema menerima pesan yang benar dan menolak yang rusak', () => {
    expect(SkemaPesanKlien.safeParse({ t: 'antre', alat: 'bench1' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'antre' }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'batalAntre' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'spot', alat: 'bench1' }).success).toBe(true);
    expect(SkemaPesanKlien.safeParse({ t: 'spot', alat: 5 }).success).toBe(false);
    expect(SkemaPesanKlien.safeParse({ t: 'lepasSpot' }).success).toBe(true);
  });
  it('dekatAlat memeriksa lantai dan jarak', () => {
    const b = alat('bench1');
    expect(dekatAlat(G, b, { x: b.x + 1, y: H, z: b.z }, 4).ok).toBe(true);
    expect(dekatAlat(G, b, { x: b.x + 5, y: H, z: b.z }, 4)).toMatchObject({ ok: false, alasan: 'terlalu jauh' });
    expect(dekatAlat(G, b, { x: b.x, y: 0, z: b.z }, 4)).toMatchObject({ ok: false, alasan: 'beda lantai' });
  });
  it('titik spotter ada di belakang kepala bench, di lantai alat, dan di luar alasnya', () => {
    const b = alat('bench1'), t = titikSpotter(G, b), p = titikPakai(G, b);
    expect(t.y).toBe(H);
    expect(Math.hypot(t.x - b.x, t.z - b.z)).toBeGreaterThan(1.2);
    expect(Math.hypot(t.x - p.x, t.z - p.z)).toBeGreaterThan(1.2);
    expect(t.yaw).toBeCloseTo(p.yaw);
  });
});
