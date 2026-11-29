/**
 * Blokir dan lapor lewat Supabase dengan token pemain sendiri (RLS membatasi: daftar blokir hanya terbaca pemiliknya,
 * laporan hanya bisa ditulis, tidak dibaca klien). Tamu tidak punya akun: blokirnya hanya berlaku selama sesi dan
 * mereka tidak bisa melapor.
 */
import { klien } from './supabase';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Pemain akun punya id UUID; tamu `tamu-xxxx`. Hanya akun yang bisa disimpan di tabel blokir dan laporan. */
export const punyaAkun = (id: string): boolean => UUID.test(id);

export async function muatBlokir(): Promise<Set<string>> {
  const sb = await klien();
  if (!sb) return new Set();
  const { data, error } = await sb.from('blokir').select('diblokir');
  return error || !data ? new Set() : new Set(data.map((b) => String(b.diblokir)));
}

/** Simpan blokir untuk akun. Mengembalikan false kalau gagal; pemanggil tetap boleh menyembunyikan pemainnya selama sesi. */
export async function simpanBlokir(saya: string, target: string): Promise<boolean> {
  if (!punyaAkun(saya) || !punyaAkun(target)) return false;
  const sb = await klien();
  if (!sb) return false;
  const { error } = await sb.from('blokir').upsert({ pemblokir: saya, diblokir: target }, { onConflict: 'pemblokir,diblokir', ignoreDuplicates: true });
  return !error;
}

export async function hapusBlokir(saya: string, target: string): Promise<boolean> {
  if (!punyaAkun(saya) || !punyaAkun(target)) return false;
  const sb = await klien();
  if (!sb) return false;
  const { error } = await sb.from('blokir').delete().eq('pemblokir', saya).eq('diblokir', target);
  return !error;
}

export async function kirimLaporan(saya: string, target: string, alasan: string): Promise<boolean> {
  if (!punyaAkun(saya) || !punyaAkun(target)) return false;
  const sb = await klien();
  if (!sb) return false;
  const { error } = await sb.from('laporan').insert({ pelapor: saya, terlapor: target, alasan: alasan.slice(0, 500) });
  return !error;
}
