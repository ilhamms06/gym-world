export interface Env {
  RUANG: DurableObjectNamespace;
  DIREKTORI: DurableObjectNamespace;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  /** Kunci service Supabase: rahasia server, satu-satunya yang boleh menulis progres. Jangan pernah ke klien atau ke berkas yang di-commit. */
  SUPABASE_SERVICE_KEY?: string;
  IZINKAN_TAMU?: string;
  ORIGIN_DIIZINKAN?: string;
  /** '1' mematikan NPC pengisi: dipakai uji yang butuh ruang berisi pemain saja, dan sebagai sakelar darurat di produksi. */
  NPC_NONAKTIF?: string;
}
