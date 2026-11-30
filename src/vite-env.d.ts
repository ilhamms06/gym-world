/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL proyek Supabase (publik). Kosong = mode lokal tanpa akun online. */
  readonly VITE_SUPABASE_URL?: string;
  /** Anon key Supabase (publik; keamanan ada di RLS). Jangan pernah mengisi dengan kunci service. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Alamat server ruang multiplayer, misalnya ws://localhost:8787. Kosong = tanpa multiplayer. */
  readonly VITE_WS_URL?: string;
  /** Cloudflare Turnstile site key (publik). Kosong = tanpa captcha; Supabase juga tidak boleh mewajibkannya. */
  readonly VITE_TURNSTILE_SITE_KEY?: string;
}
