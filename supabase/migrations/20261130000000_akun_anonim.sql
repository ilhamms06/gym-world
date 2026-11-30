-- Akun anonim (main tanpa daftar): Supabase memberi mereka role `authenticated` dengan klaim `is_anonymous = true`.
-- Mereka boleh membuat profil, berlatih, dan memblokir, tetapi tidak boleh melapor: laporan dari akun sekali pakai mudah
-- dipakai untuk membanjiri moderator. Setelah akunnya ditautkan ke Google atau email, klaim itu hilang dan laporan terbuka.
drop policy if exists laporan_tambah on public.laporan;
create policy laporan_tambah on public.laporan for insert to authenticated
  with check (
    pelapor = (select auth.uid())
    and coalesce(((select auth.jwt()) ->> 'is_anonymous')::boolean, false) = false
  );
