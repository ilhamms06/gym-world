/** Data pemain yang bukan angka latihan: tampilan karakter dan akun. Murni, tanpa three atau DOM. */
export type Bentuk = 'kurus' | 'normal' | 'gemuk';
/**
 * Daftar gaya. Urutan bebas, tetapi nilai yang sudah tersimpan di cloud tidak boleh dihapus (profil lama harus tetap terbaca).
 * Gaya Pebble Studio (creator 2026-11-30) ditambahkan di akhir tiap daftar.
 */
export const GAYA_RAMBUT_ID = ['jambul', 'pendek', 'botak', 'cepak', 'poni', 'belah', 'jabrik', 'kuncir', 'cepol', 'bob', 'slick', 'panjang', 'gelombang', 'kepang', 'pixie', 'sanggul'] as const;
export const GAYA_BAJU_ID = ['kaos', 'kaosFtl', 'tanktop', 'lenganPanjang', 'hoodie', 'jaket', 'hoodieCrop', 'polo', 'varsity', 'bra', 'tankCrop'] as const;
export const GAYA_CELANA_ID = ['pendek', 'pendekGaris', 'capri', 'panjang', 'jogger', 'track', 'legging', 'kargo', 'sweat', 'kompresi', 'rok'] as const;
export const GAYA_SEPATU_ID = ['sneaker', 'hightop', 'knit', 'court', 'slipon', 'crossfit', 'retro', 'angkat'] as const;
export const GENDER_ID = ['pria', 'wanita'] as const;
/** Goal latihan; menentukan bentuk tubuh awal karakter baru (lihat BENTUK_GOAL). */
export const GOAL_ID = ['bulking', 'cutting', 'maintenance'] as const;
export type GayaRambut = (typeof GAYA_RAMBUT_ID)[number];
export type GayaBaju = (typeof GAYA_BAJU_ID)[number];
export type GayaCelana = (typeof GAYA_CELANA_ID)[number];
export type GayaSepatu = (typeof GAYA_SEPATU_ID)[number];
export type Gender = (typeof GENDER_ID)[number];
export type Goal = (typeof GOAL_ID)[number];
/** Bulking mulai dari tubuh kurus (mau menambah massa), cutting dari gemuk (mau memangkas lemak), maintenance dari normal. */
export const BENTUK_GOAL: Record<Goal, Bentuk> = { bulking: 'kurus', cutting: 'gemuk', maintenance: 'normal' };

export interface Profil {
  nama: string; kulit: number; rambut: number; gayaRambut: GayaRambut;
  baju: number; celana: number; sepatu: number; bentuk: Bentuk;
  gayaBaju: GayaBaju; gayaCelana: GayaCelana; gayaSepatu: GayaSepatu;
  gender: Gender; goal: Goal;
}

export const PROFIL_BAKU: Profil = {
  nama: '', kulit: 0xf5c9a0, rambut: 0x1c1626, gayaRambut: 'jambul',
  baju: 0xff6a3d, celana: 0x2a3a8a, sepatu: 0xf5f1e8, bentuk: 'normal',
  gayaBaju: 'hoodie', gayaCelana: 'jogger', gayaSepatu: 'sneaker', gender: 'pria', goal: 'maintenance',
};

/** Akun. `id` ada kalau masuk lewat Supabase (data di cloud); tanpa `id` = tamu atau mode lokal. Sim tidak peduli dari mana akun datang. */
export interface Akun {
  email: string | null; tamu: boolean; id?: string;
  /** akun Supabase anonim (main tanpa daftar): progres di server, tetapi hilang kalau keluar sebelum disimpan ke Google atau email */
  anonim?: boolean;
}
