/**
 * Cloudflare Turnstile (captcha tak terlihat) untuk pendaftaran: mencegah bot membuat akun anonim massal.
 * Aktif hanya kalau `VITE_TURNSTILE_SITE_KEY` diisi; tanpa itu `ambilCaptcha` mengembalikan undefined dan Supabase
 * tidak boleh mewajibkan captcha (kalau diwajibkan tanpa kunci di klien, semua pendaftaran gagal).
 */
const KUNCI = import.meta.env.VITE_TURNSTILE_SITE_KEY;

interface Turnstile {
  render(el: HTMLElement, o: { sitekey: string; size?: string; appearance?: string; callback: (t: string) => void; 'error-callback'?: () => void }): string;
  reset(id: string): void;
}
let muat: Promise<Turnstile> | null = null;
function pustaka(): Promise<Turnstile> {
  muat ??= new Promise((ok, gagal) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => ok((window as unknown as { turnstile: Turnstile }).turnstile);
    s.onerror = () => gagal(new Error('turnstile'));
    document.head.append(s);
  });
  return muat;
}

/** Token captcha sekali pakai, atau undefined kalau captcha tidak dipakai. Ditolak kalau Turnstile gagal dimuat. */
export async function ambilCaptcha(): Promise<string | undefined> {
  if (!KUNCI) return undefined;
  const ts = await pustaka();
  const wadah = document.createElement('div');
  wadah.style.cssText = 'position:fixed;left:-9999px;top:0';
  document.body.append(wadah);
  try {
    return await new Promise<string>((ok, gagal) => {
      ts.render(wadah, { sitekey: KUNCI, size: 'invisible', appearance: 'interaction-only', callback: ok, 'error-callback': () => gagal(new Error('captcha')) });
      setTimeout(() => gagal(new Error('captcha lama')), 20_000);
    });
  } finally { wadah.remove(); }
}
