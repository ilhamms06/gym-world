/** Baca dan tulis data pemain di Supabase. Semua yang dibaca divalidasi skema sebelum dipakai (lihat sim/sinkron.ts). */
import type { DefAlat } from '../data/alat';
import type { Profil } from '../sim/profil';
import { barisProfil, pemainDariCloud, profilDariCloud } from '../sim/sinkron';
import { VERSI_SIMPANAN, type Hasil, type Pemain } from '../sim/state';
import { klien } from './supabase';

export type Galat = 'nama-dipakai' | 'usang' | 'jaringan' | 'lain';

interface Galatnya { code?: string; message: string }
function jenisGalat(e: Galatnya | null): Galat | null {
  if (!e) return null;
  if (e.code === '23505') return 'nama-dipakai';
  if (e.message.includes('progres mundur')) return 'usang';
  if (/fetch|network|Failed/i.test(e.message)) return 'jaringan';
  return 'lain';
}

export async function muatCloud(id: string): Promise<{ profil: Profil | null; progres: Pemain | null } | { galat: Galat }> {
  const sb = await klien();
  if (!sb) return { galat: 'lain' };
  const [a, b] = await Promise.all([
    sb.from('profil').select('nama,penampilan').eq('user_id', id).maybeSingle(),
    sb.from('progres').select('data,versi').eq('user_id', id).maybeSingle(),
  ]);
  const g = jenisGalat(a.error) ?? jenisGalat(b.error);
  if (g) return { galat: g };
  return {
    profil: a.data ? profilDariCloud(a.data.nama, a.data.penampilan) : null,
    progres: b.data ? pemainDariCloud(b.data.data, b.data.versi as number) : null,
  };
}

export async function simpanProfil(id: string, profil: Profil): Promise<Galat | null> {
  const sb = await klien();
  if (!sb) return 'lain';
  const { error } = await sb.from('profil').upsert({ user_id: id, ...barisProfil(profil) }, { onConflict: 'user_id' });
  return jenisGalat(error);
}

export async function simpanProgres(id: string, p: Pemain, club: string | null): Promise<Galat | null> {
  const sb = await klien();
  if (!sb) return 'lain';
  const { error } = await sb.from('progres').upsert({ user_id: id, data: p, versi: VERSI_SIMPANAN, club }, { onConflict: 'user_id' });
  return jenisGalat(error);
}

/** Catatan latihan; kegagalan tidak penting bagi pemain, jadi tidak dilaporkan. */
export function catatLatihan(id: string, club: string, a: DefAlat, h: Hasil): void {
  void klien().then((sb) => sb?.from('log_latihan').insert({ user_id: id, club, jenis: a.jenis, stat: h.stat, xp: Math.min(1000, h.xp) }));
}
