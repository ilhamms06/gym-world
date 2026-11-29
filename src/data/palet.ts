/**
 * Palet interior bernuansa biru, diambil dari foto lantai atas FTL Mampang: dinding biru royal, rangka alat
 * arang, lantai karet gelap bergaris putih, panel cahaya lavender, aksen jingga di pegangan alat.
 * Dipakai dunia 3D; palet UI (menu, HUD) ada di docs/DESAIN.md dan dikerjakan di Fase 8.
 */
export const PALET = {
  biru: 0x1d4ed8, biruTua: 0x1f3fa8, biruMuda: 0x9db8ff, biruPucat: 0xdde6ff,
  putih: 0xf2f5ff, arang: 0x2a2f3d, hitam: 0x181b26,
  karet: 0x30343f, karetTerang: 0x3a3f4c, karetGelap: 0x1e2129,
  jingga: 0xf97316, lavender: 0xc4bfff, logam: 0xc7d0ea, kayu: 0xc98f55, hijau: 0x3fc27a,
  /** Sejak gaya PBR (2026-11-30): angka warna dan bahan mengikuti prototipe pemilik `virtual_gym_3d_prototype.html`. */
  krom: 0xe5e9f0, krem: 0xe8e2d8,
  /** dari prototipe pemilik (virtual_gym_3d_prototype.html): jok kulit sintetis, plat karet, baja gelap, kusen jendela */
  jok: 0x2d66e5, plat: 0x22262e, baja: 0x2c323d, kusen: 0x263248,
  /** alat FTL Mampang asli (merek Shua): rangka besi hitam doff dan jok kulit hitam */
  besi: 0x2b2e35, jokHitam: 0x1c1d22,
} as const;

/** 0x2d5be3 -> '#2d5be3', untuk gambar kanvas. */
export const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** Nama palet ('biru') atau hex ('#2D5BE3') ke angka. Dipakai berkas denah, supaya warna tidak ditulis ulang. */
export const warna = (s: string): number => (s.startsWith('#') ? parseInt(s.slice(1), 16) : (PALET as Record<string, number>)[s] as number);
export const warnaValid = (s: string): boolean => /^#[0-9a-fA-F]{6}$/.test(s) || s in PALET;
