-- Hak akses tabel untuk Data API. Proyek Supabase baru tidak lagi memberi hak otomatis pada tabel yang dibuat lewat SQL,
-- jadi tanpa berkas ini pemain yang sudah login pun ditolak ("permission denied for table ...").
-- Hak di sini hanya pintu masuk; baris mana yang boleh dibaca atau ditulis tetap diputuskan kebijakan RLS di migrasi awal.
-- Role `anon` (belum login) sengaja tidak diberi apa pun.

grant select, insert, update, delete on public.profil to authenticated;
grant select, insert, update on public.progres to authenticated;
grant select, insert on public.log_latihan to authenticated;
grant select, insert, delete on public.blokir to authenticated;
grant insert on public.laporan to authenticated;
grant usage on sequence public.log_latihan_id_seq, public.laporan_id_seq to authenticated;
