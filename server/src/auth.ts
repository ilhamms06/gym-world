/** Memastikan siapa pemainnya lewat Supabase. Server tidak menyimpan rahasia: hanya memakai token pemain itu sendiri. */
import { profilDariCloud } from '../../src/sim/sinkron';
import type { Profil } from '../../src/sim/profil';
import type { Env } from './env';

const jeda = () => AbortSignal.timeout(5000);

/** Token akses valid? Mengembalikan id pengguna Supabase, atau null. */
export async function verifikasiToken(env: Env, token: string): Promise<{ id: string } | null> {
  try {
    const r = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, { headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}` }, signal: jeda() });
    if (!r.ok) return null;
    const u = (await r.json()) as { id?: unknown };
    return typeof u.id === 'string' && /^[0-9a-f-]{36}$/.test(u.id) ? { id: u.id } : null;
  } catch { return null; }
}

/** Nama dan penampilan karakter dari database (tidak dari klien). null kalau belum membuat karakter. */
export async function muatProfil(env: Env, token: string, id: string): Promise<Profil | null> {
  try {
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/profil?select=nama,penampilan&user_id=eq.${id}`, {
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, Accept: 'application/vnd.pgrst.object+json' }, signal: jeda(),
    });
    if (!r.ok) return null;
    const d = (await r.json()) as { nama?: unknown; penampilan?: unknown };
    return profilDariCloud(d.nama, d.penampilan);
  } catch { return null; }
}
