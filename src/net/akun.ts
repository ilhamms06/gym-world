/** Masuk, keluar, dan sesi. Hanya pembungkus tipis di atas supabase.auth; tidak menyimpan token sendiri. */
import { klien } from './supabase';

export interface Sesi { id: string; email: string | null }

const dariSesi = (s: { user: { id: string; email?: string | null } } | null): Sesi | null => (s ? { id: s.user.id, email: s.user.email ?? null } : null);
const alamatKembali = (): string => location.origin + location.pathname;

export async function sesiSaatIni(): Promise<Sesi | null> {
  const sb = await klien();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return dariSesi(data.session);
}

/** Kirim tautan masuk sekali pakai ke email. Mengembalikan pesan galat, atau null kalau berhasil. */
export async function kirimTautan(email: string): Promise<string | null> {
  const sb = await klien();
  if (!sb) return 'Akun online belum diatur.';
  const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: alamatKembali(), shouldCreateUser: true } });
  if (!error) return null;
  return error.status === 429 ? 'Terlalu sering. Tunggu sebentar lalu coba lagi.' : 'Gagal mengirim tautan. Periksa email dan koneksi.';
}

export async function masukGoogle(): Promise<string | null> {
  const sb = await klien();
  if (!sb) return 'Akun online belum diatur.';
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: alamatKembali() } });
  return error ? 'Gagal membuka Google.' : null;
}

/** Token akses Supabase sesi sekarang (untuk membuktikan siapa kita ke server ruang), atau undefined kalau tidak masuk. */
export async function tokenSaatIni(): Promise<string | undefined> {
  const sb = await klien();
  if (!sb) return undefined;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token;
}

export async function keluarCloud(): Promise<void> {
  const sb = await klien();
  if (sb) await sb.auth.signOut();
}

/** Panggil `f` saat sesi berubah (masuk lewat tautan, token dicabut, keluar). Berlangsung sepanjang halaman terbuka. */
export function padaUbahSesi(f: (s: Sesi | null, peristiwa: string) => void): void {
  void klien().then((sb) => sb?.auth.onAuthStateChange((peristiwa, s) => {
    // Jangan memanggil supabase di dalam callback ini secara sinkron (aturan pustakanya): tunda satu putaran.
    setTimeout(() => f(dariSesi(s), peristiwa), 0);
  }));
}
