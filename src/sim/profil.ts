/** Data pemain yang bukan angka latihan: tampilan karakter dan akun. Murni, tanpa three atau DOM. */
export type Bentuk = 'kurus' | 'normal' | 'gemuk';
export type GayaRambut = 'jambul' | 'pendek' | 'botak' | 'cepak' | 'poni' | 'belah' | 'jabrik' | 'kuncir';
export type GayaBaju = 'kaos' | 'kaosFtl' | 'tanktop' | 'lenganPanjang' | 'hoodie';
export type GayaCelana = 'pendek' | 'pendekGaris' | 'capri' | 'panjang';
export type GayaSepatu = 'sneaker' | 'hightop';

export interface Profil {
  nama: string; kulit: number; rambut: number; gayaRambut: GayaRambut;
  baju: number; celana: number; sepatu: number; bentuk: Bentuk;
  gayaBaju: GayaBaju; gayaCelana: GayaCelana; gayaSepatu: GayaSepatu;
}

export const PROFIL_BAKU: Profil = {
  nama: '', kulit: 0xf5c9a0, rambut: 0x1c1626, gayaRambut: 'jambul',
  baju: 0xff6a3d, celana: 0x2a3a8a, sepatu: 0xf5f1e8, bentuk: 'normal',
  gayaBaju: 'hoodie', gayaCelana: 'pendekGaris', gayaSepatu: 'sneaker',
};

/** Akun. `id` ada kalau masuk lewat Supabase (data di cloud); tanpa `id` = tamu atau mode lokal. Sim tidak peduli dari mana akun datang. */
export interface Akun {
  email: string | null; tamu: boolean; id?: string;
  /** akun Supabase anonim (main tanpa daftar): progres di server, tetapi hilang kalau keluar sebelum disimpan ke Google atau email */
  anonim?: boolean;
}
