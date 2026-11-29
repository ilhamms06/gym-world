import { describe, expect, it } from 'vitest';
import { asalBoleh } from '../server/src/asal';

const DAFTAR = 'https://gym-world.pages.dev, https://*.gym-world.pages.dev';

describe('asal yang boleh membuka koneksi', () => {
  it('daftar kosong mengizinkan semua (pengembangan)', () => {
    expect(asalBoleh('', 'https://apa.saja')).toBe(true);
    expect(asalBoleh(undefined, null)).toBe(true);
  });

  it('daftar terisi: hanya yang cocok persis', () => {
    expect(asalBoleh(DAFTAR, 'https://gym-world.pages.dev')).toBe(true);
    expect(asalBoleh(DAFTAR, 'http://gym-world.pages.dev')).toBe(false);
    expect(asalBoleh(DAFTAR, 'https://lain.pages.dev')).toBe(false);
    expect(asalBoleh(DAFTAR, null)).toBe(false);
  });

  it('pola bintang cocok dengan satu label subdomain (preview)', () => {
    expect(asalBoleh(DAFTAR, 'https://abc123.gym-world.pages.dev')).toBe(true);
    expect(asalBoleh(DAFTAR, 'https://fitur-baru.gym-world.pages.dev')).toBe(true);
  });

  it('pola bintang tidak bisa dipalsukan', () => {
    for (const a of [
      'https://evil.com/.gym-world.pages.dev', 'https://a.b.gym-world.pages.dev', 'https://.gym-world.pages.dev',
      'https://x.gym-world.pages.dev.evil.com', 'https://xgym-world.pages.dev', 'https://a@evil.com.gym-world.pages.dev',
      'https://evil.com?.gym-world.pages.dev', 'https://a.gym-worldXpages.dev',
    ]) expect(asalBoleh(DAFTAR, a), a).toBe(false);
  });
});
