/**
 * Klien Supabase tunggal, dimuat malas: pustakanya ±60 kB gzip dan tidak dibutuhkan saat permainan berjalan
 * lokal. Tanpa env, `klien()` menghasilkan null dan semuanya berjalan seperti sebelum ada akun online.
 */
import type { SupabaseClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL, kunci = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const cloudAktif = Boolean(url && kunci);

let klienMuat: Promise<SupabaseClient> | null = null;
export function klien(): Promise<SupabaseClient | null> {
  if (!cloudAktif) return Promise.resolve(null);
  klienMuat ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url as string, kunci as string, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' } }));
  return klienMuat;
}
