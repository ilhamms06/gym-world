/**
 * Masuk, keluar, dan sesi. Hanya pembungkus tipis di atas supabase.auth; tidak menyimpan token sendiri.
 *
 * Alur sejak 2026-11-30: pemain baru langsung main dengan akun anonim (tanpa email), progresnya tetap disimpan server.
 * Kapan saja akun itu bisa "disimpan" dengan menautkan Google atau email, tanpa kehilangan progres. Pemain lama masuk
 * dengan Google atau kode 6 digit dari email (bukan tautan: tautan email terbuka di browser biasa, bukan di PWA terpasang).
 */
import { ambilCaptcha } from './captcha';
import { klien } from './supabase';

export interface Sesi { id: string; email: string | null; anonim: boolean }

type UserSb = { id: string; email?: string | null; is_anonymous?: boolean };
const dariSesi = (s: { user: UserSb } | null): Sesi | null => (s ? { id: s.user.id, email: s.user.email ?? null, anonim: !!s.user.is_anonymous } : null);
const alamatKembali = (): string => location.origin + location.pathname;
const TIDAK_ADA = 'Akun online belum diatur.';

function pesan(e: { status?: number; message?: string } | null, gagal: string): string | null {
  if (!e) return null;
  if (e.status === 429) return 'Terlalu sering. Tunggu sebentar lalu coba lagi.';
  if (/captcha/i.test(e.message ?? '')) return 'Pemeriksaan keamanan gagal. Muat ulang lalu coba lagi.';
  return gagal;
}

export async function sesiSaatIni(): Promise<Sesi | null> {
  const sb = await klien();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return dariSesi(data.session as { user: UserSb } | null);
}

/** Main tanpa daftar: akun anonim sungguhan, jadi multiplayer dan progres server tetap jalan. */
export async function mainSekarang(): Promise<string | null> {
  const sb = await klien();
  if (!sb) return TIDAK_ADA;
  let captchaToken: string | undefined;
  try { captchaToken = await ambilCaptcha(); } catch { return 'Pemeriksaan keamanan gagal dimuat. Periksa koneksi.'; }
  const { error } = await sb.auth.signInAnonymously(captchaToken ? { options: { captchaToken } } : undefined);
  return pesan(error, 'Belum bisa mulai. Periksa koneksi lalu coba lagi.');
}

/** Kirim kode 6 digit ke email untuk masuk (akun baru dibuat otomatis). */
export async function kirimKode(email: string): Promise<string | null> {
  const sb = await klien();
  if (!sb) return TIDAK_ADA;
  let captchaToken: string | undefined;
  try { captchaToken = await ambilCaptcha(); } catch { return 'Pemeriksaan keamanan gagal dimuat. Periksa koneksi.'; }
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: alamatKembali(), ...(captchaToken ? { captchaToken } : {}) } });
  return pesan(error, 'Gagal mengirim kode. Periksa email dan koneksi.');
}

/** Cocokkan kode dari email. `simpan` benar saat menautkan akun anonim ke email (kodenya dari perubahan email). */
export async function cekKode(email: string, kode: string, simpan = false): Promise<string | null> {
  const sb = await klien();
  if (!sb) return TIDAK_ADA;
  const { error } = await sb.auth.verifyOtp({ email, token: kode.trim(), type: simpan ? 'email_change' : 'email' });
  return error ? (/expired|invalid/i.test(error.message) ? 'Kode salah atau sudah kedaluwarsa.' : 'Gagal memeriksa kode. Coba lagi.') : null;
}

export async function masukGoogle(): Promise<string | null> {
  const sb = await klien();
  if (!sb) return TIDAK_ADA;
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: alamatKembali() } });
  return error ? 'Gagal membuka Google.' : null;
}

/** Simpan akun anonim ke Google: akun (dan progresnya) tetap sama, hanya bertambah cara masuk. */
export async function simpanDenganGoogle(): Promise<string | null> {
  const sb = await klien();
  if (!sb) return TIDAK_ADA;
  const { error } = await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: alamatKembali() } });
  if (!error) return null;
  return /already|exists|linked/i.test(error.message) ? 'Akun Google ini sudah dipakai akun lain. Keluar lalu masuk dengan Google untuk memakainya.' : 'Gagal membuka Google.';
}

/** Simpan akun anonim ke email: Supabase mengirim kode ke email itu, lalu `cekKode(email, kode, true)`. */
export async function simpanDenganEmail(email: string): Promise<string | null> {
  const sb = await klien();
  if (!sb) return TIDAK_ADA;
  const { error } = await sb.auth.updateUser({ email });
  if (!error) return null;
  if (/already|registered|exists/i.test(error.message)) return 'Email ini sudah punya akun. Keluar lalu masuk dengan email itu.';
  return pesan(error, 'Gagal mengirim kode. Periksa email dan koneksi.');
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

/** Panggil `f` saat sesi berubah (masuk, akun disimpan, token dicabut, keluar). Berlangsung sepanjang halaman terbuka. */
export function padaUbahSesi(f: (s: Sesi | null, peristiwa: string) => void): void {
  void klien().then((sb) => sb?.auth.onAuthStateChange((peristiwa, s) => {
    // Jangan memanggil supabase di dalam callback ini secara sinkron (aturan pustakanya): tunda satu putaran.
    setTimeout(() => f(dariSesi(s as { user: UserSb } | null), peristiwa), 0);
  }));
}

export interface DetailAkun {
  email: string | null; anonim: boolean;
  /** cara masuk yang tertaut ke akun ini */
  metode: ('google' | 'email')[];
  dibuat: string | null; terakhirMasuk: string | null;
}
/** Detail akun dari Supabase (bukan dari cache sesi), untuk panel akun. null kalau tidak masuk atau tanpa koneksi. */
export async function detailAkun(): Promise<DetailAkun | null> {
  const sb = await klien();
  if (!sb) return null;
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  const u = data.user;
  const metode = [...new Set((u.identities ?? []).map((i) => i.provider).filter((p): p is 'google' | 'email' => p === 'google' || p === 'email'))];
  return { email: u.email ?? null, anonim: !!u.is_anonymous, metode, dibuat: u.created_at ?? null, terakhirMasuk: u.last_sign_in_at ?? null };
}
