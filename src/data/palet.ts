/**
 * Palet interior bernuansa biru, diambil dari foto lantai atas FTL Mampang: dinding biru royal, rangka alat
 * arang, lantai karet gelap bergaris putih, panel cahaya lavender, aksen jingga di pegangan alat.
 * Dipakai dunia 3D; palet UI (menu, HUD) ada di docs/DESAIN.md dan dikerjakan di Fase 8.
 */
export const PALET = {
  biru: 0x2d5be3, biruTua: 0x1f3fa8, biruMuda: 0x9db8ff, biruPucat: 0xdde6ff,
  putih: 0xf2f5ff, arang: 0x2a2f3d, hitam: 0x181b26,
  karet: 0x30343f, karetTerang: 0x3a3f4c, karetGelap: 0x1e2129,
  jingga: 0xff8a2e, lavender: 0xc4bfff, logam: 0xc7d0ea, kayu: 0xc98f55, hijau: 0x3fc27a,
  /** Sejak gaya PBR (2026-11-30): rangka alat berkrom dan dinding atas krem, mengikuti gambar acuan pemilik. */
  krom: 0xd3d9e3, krem: 0xefe8dc,
} as const;

/** 0x2d5be3 -> '#2d5be3', untuk gambar kanvas. */
export const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;

/** Nama palet ('biru') atau hex ('#2D5BE3') ke angka. Dipakai berkas denah, supaya warna tidak ditulis ulang. */
export const warna = (s: string): number => (s.startsWith('#') ? parseInt(s.slice(1), 16) : (PALET as Record<string, number>)[s] as number);
export const warnaValid = (s: string): boolean => /^#[0-9a-fA-F]{6}$/.test(s) || s in PALET;
