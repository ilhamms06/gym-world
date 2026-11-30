/**
 * Progres akun: dibaca dan ditulis server dengan kunci service. Klien tidak lagi punya hak tulis atas `progres` dan
 * `log_latihan` (lihat migrasi 20261129000000), jadi XP, level, stat, dan tubuh hanya berubah lewat aturan di `sim/state.ts`
 * yang dijalankan di sini. Penulisan memakai `rev` sebagai kunci optimistis: akun yang terbuka di dua ruang tidak saling menimpa.
 */
import type { DefAlat } from '../../src/data/alat';
import type { Bentuk } from '../../src/sim/profil';
import { pemainDariCloud } from '../../src/sim/sinkron';
import { pemainBaru, VERSI_SIMPANAN, type Pemain } from '../../src/sim/state';
import type { Env } from './env';

export interface BarisProgres { p: Pemain; rev: number }

const jeda = () => AbortSignal.timeout(5000);

function kepala(env: Env, tambahan: Record<string, string> = {}): HeadersInit {
  const kunci = env.SUPABASE_SERVICE_KEY ?? '';
  // Kunci lama berbentuk JWT dan harus ikut di Authorization; kunci rahasia baru (sb_secret_...) cukup di apikey.
  const h: Record<string, string> = { apikey: kunci, 'Content-Type': 'application/json', ...tambahan };
  if (kunci.startsWith('eyJ')) h.Authorization = `Bearer ${kunci}`;
  return h;
}
const dasar = (env: Env) => `${env.SUPABASE_URL}/rest/v1`;

/** Progres akun, atau null kalau belum ada. `undefined` kalau Supabase tidak terjangkau atau datanya rusak. */
export async function muatProgres(env: Env, id: string): Promise<BarisProgres | null | undefined> {
  try {
    const r = await fetch(`${dasar(env)}/progres?select=data,versi,rev&user_id=eq.${id}`, { headers: kepala(env), signal: jeda() });
    if (!r.ok) return undefined;
    const baris = (await r.json()) as { data: unknown; versi: number; rev: number }[];
    if (baris.length === 0) return null;
    const p = pemainDariCloud(baris[0]!.data, baris[0]!.versi);
    return p ? { p, rev: Number(baris[0]!.rev) } : undefined;
  } catch { return undefined; }
}

/** Buat progres awal sesuai bentuk tubuh pilihan. Dua ruang yang membuat bersamaan: yang kalah membaca milik pemenang. */
export async function buatProgres(env: Env, id: string, bentuk: Bentuk, club: string): Promise<BarisProgres | undefined> {
  const p = pemainBaru(bentuk);
  try {
    const r = await fetch(`${dasar(env)}/progres`, {
      method: 'POST', headers: kepala(env, { Prefer: 'return=representation,resolution=ignore-duplicates' }), signal: jeda(),
      body: JSON.stringify({ user_id: id, data: p, versi: VERSI_SIMPANAN, club, rev: 0 }),
    });
    if (!r.ok) return undefined;
    if (((await r.json()) as unknown[]).length > 0) return { p, rev: 0 };
  } catch { return undefined; }
  const ada = await muatProgres(env, id);
  return ada ?? undefined;
}

/** Tulis progres kalau `rev` di database masih `revLama`. 'bentrok' = ruang lain sudah menulis lebih dulu. */
export async function tulisProgres(env: Env, id: string, p: Pemain, revLama: number, club: string): Promise<'ok' | 'bentrok' | 'galat'> {
  try {
    const r = await fetch(`${dasar(env)}/progres?user_id=eq.${id}&rev=eq.${revLama}`, {
      method: 'PATCH', headers: kepala(env, { Prefer: 'return=representation' }), signal: jeda(),
      body: JSON.stringify({ data: p, versi: VERSI_SIMPANAN, club, rev: revLama + 1 }),
    });
    if (!r.ok) return 'galat';
    return ((await r.json()) as unknown[]).length > 0 ? 'ok' : 'bentrok';
  } catch { return 'galat'; }
}

/** Catatan latihan; kegagalannya tidak mengubah progres, jadi hanya dicoba sekali. */
/** Satu sesi latihan (dari mulai pakai sampai keluar) dengan total XP-nya. */
export async function catatLog(env: Env, id: string, club: string, alat: DefAlat, xp: number): Promise<void> {
  try {
    await fetch(`${dasar(env)}/log_latihan`, {
      method: 'POST', headers: kepala(env), signal: jeda(),
      body: JSON.stringify({ user_id: id, club, jenis: alat.jenis, stat: alat.stat, xp: Math.min(1000, Math.round(xp)) }),
    });
  } catch { /* log hanya catatan */ }
}
