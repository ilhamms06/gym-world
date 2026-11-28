/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL proyek Supabase (publik). Kosong = mode lokal tanpa akun online. */
  readonly VITE_SUPABASE_URL?: string;
  /** Anon key Supabase (publik; keamanan ada di RLS). Jangan pernah mengisi dengan kunci service. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
