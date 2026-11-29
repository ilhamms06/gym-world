-- Fase 5 tahap 2: progres dihitung dan ditulis server ruang, bukan klien.
-- Sebelumnya pemain bisa menulis baris `progres` miliknya sendiri, jadi siapa pun yang membuka konsol browser bisa memberi dirinya level 999.
-- Sekarang klien hanya boleh membaca. Server memakai kunci service (melewati RLS) dan menjalankan aturan yang sama dengan `src/sim/state.ts`.
--
-- URUTAN PEMASANGAN: pasang server dengan SUPABASE_SERVICE_KEY lebih dulu, baru jalankan migrasi ini.
-- Klien lama yang masih menulis progres akan ditolak setelah ini; pemain tidak rugi apa-apa karena server memegang progres resminya.

-- Nomor revisi: server menulis hanya kalau revisi di database masih sama dengan yang ia baca, jadi akun yang terbuka di dua ruang
-- (dua club atau dua perangkat) tidak saling menimpa. Klien tidak pernah menyentuhnya.
alter table public.progres add column rev bigint not null default 0;

drop policy progres_tambah on public.progres;
drop policy progres_ubah on public.progres;
drop policy log_tambah on public.log_latihan;

revoke insert, update on public.progres from authenticated;
revoke insert on public.log_latihan from authenticated;
revoke usage on sequence public.log_latihan_id_seq from authenticated;

-- Server. RLS tidak berlaku bagi role ini, tetapi hak tabel tetap harus diberikan (proyek baru tidak memberinya otomatis).
grant select, insert, update on public.progres to service_role;
grant select, insert on public.log_latihan to service_role;
grant select on public.profil to service_role;
grant usage on sequence public.log_latihan_id_seq to service_role;
