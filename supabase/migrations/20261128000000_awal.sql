-- FTL World: skema awal. Dijalankan di SQL editor Supabase atau lewat `supabase db push`.
-- Aturan dasar: semua tabel memakai RLS; klien hanya memegang anon key. Kunci service tidak boleh masuk klien.

-- ---------- profil: tampilan karakter yang boleh dilihat pemain lain ----------
create table public.profil (
  user_id   uuid primary key references auth.users (id) on delete cascade,
  nama      text not null,
  penampilan jsonb not null,
  dibuat    timestamptz not null default now(),
  diubah    timestamptz not null default now(),
  -- Huruf, angka, spasi, titik, garis bawah, strip: tanpa karakter kontrol atau tanda aneh.
  constraint nama_valid check (nama ~ '^[[:alnum:] ._-]{2,20}$'),
  constraint penampilan_objek check (jsonb_typeof(penampilan) = 'object')
);
create unique index profil_nama_unik on public.profil (lower(nama));

-- ---------- progres: privat, hanya pemiliknya ----------
create table public.progres (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data    jsonb not null,
  versi   integer not null check (versi >= 1),
  club    text,
  diubah  timestamptz not null default now(),
  constraint data_objek check (jsonb_typeof(data) = 'object')
);

create table public.log_latihan (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  club    text not null,
  jenis   text not null,
  stat    text not null check (stat in ('kekuatan', 'stamina')),
  xp      integer not null check (xp between 0 and 1000),
  dibuat  timestamptz not null default now()
);
create index log_latihan_user on public.log_latihan (user_id, dibuat desc);

-- ---------- moderasi ----------
create table public.blokir (
  pemblokir uuid not null references auth.users (id) on delete cascade,
  diblokir  uuid not null references auth.users (id) on delete cascade,
  dibuat    timestamptz not null default now(),
  primary key (pemblokir, diblokir),
  constraint bukan_diri check (pemblokir <> diblokir)
);

create table public.laporan (
  id       bigint generated always as identity primary key,
  pelapor  uuid not null references auth.users (id) on delete cascade,
  terlapor uuid not null references auth.users (id) on delete cascade,
  alasan   text not null check (char_length(alasan) between 1 and 500),
  dibuat   timestamptz not null default now(),
  constraint bukan_diri check (pelapor <> terlapor)
);

-- ---------- pemicu ----------
create function public.catat_ubah() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.diubah := now();
  return new;
end $$;

create trigger profil_ubah before update on public.profil for each row execute function public.catat_ubah();

-- Batas wajar dan perlindungan dari perangkat usang yang menimpa progres lebih baru.
-- XP yang dihitung server menggantikan ini di Fase 5; sampai itu, klien masih menulis progresnya sendiri.
create function public.periksa_progres() returns trigger
language plpgsql set search_path = '' as $$
declare
  lv numeric := (new.data ->> 'lv')::numeric;
  xp numeric := (new.data ->> 'xp')::numeric;
  lemak numeric := (new.data ->> 'lemak')::numeric;
  otot numeric := (new.data ->> 'otot')::numeric;
  kekuatan numeric := (new.data ->> 'kekuatan')::numeric;
  stamina numeric := (new.data ->> 'stamina')::numeric;
  sesi numeric := (new.data ->> 'sesi')::numeric;
begin
  if lv is null or xp is null or lemak is null or otot is null or kekuatan is null or stamina is null or sesi is null then
    raise exception 'progres tidak lengkap';
  end if;
  if lv < 1 or lv > 999 or lv <> trunc(lv) then raise exception 'lv di luar batas'; end if;
  if xp < 0 then raise exception 'xp negatif'; end if;
  if lemak < 0 or lemak > 1 or otot < 0 or otot > 1 then raise exception 'lemak atau otot di luar 0..1'; end if;
  if kekuatan < 1 or kekuatan > 10000 or stamina < 1 or stamina > 10000 then raise exception 'stat di luar batas'; end if;
  if sesi < 0 then raise exception 'sesi negatif'; end if;
  if tg_op = 'UPDATE' then
    if lv < (old.data ->> 'lv')::numeric or sesi < (old.data ->> 'sesi')::numeric then
      raise exception 'progres mundur';
    end if;
  end if;
  new.diubah := now();
  return new;
end $$;

create trigger progres_periksa before insert or update on public.progres for each row execute function public.periksa_progres();

-- ---------- RLS ----------
alter table public.profil enable row level security;
alter table public.progres enable row level security;
alter table public.log_latihan enable row level security;
alter table public.blokir enable row level security;
alter table public.laporan enable row level security;

-- profil: pemain lain harus bisa melihat nama dan penampilan; hanya pemilik yang menulis.
create policy profil_baca on public.profil for select to authenticated using (true);
create policy profil_tambah on public.profil for insert to authenticated with check (user_id = (select auth.uid()));
create policy profil_ubah on public.profil for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy profil_hapus on public.profil for delete to authenticated using (user_id = (select auth.uid()));

-- progres dan log: hanya pemilik.
create policy progres_baca on public.progres for select to authenticated using (user_id = (select auth.uid()));
create policy progres_tambah on public.progres for insert to authenticated with check (user_id = (select auth.uid()));
create policy progres_ubah on public.progres for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy log_baca on public.log_latihan for select to authenticated using (user_id = (select auth.uid()));
create policy log_tambah on public.log_latihan for insert to authenticated with check (user_id = (select auth.uid()));

-- blokir: pemilik daftar saja.
create policy blokir_baca on public.blokir for select to authenticated using (pemblokir = (select auth.uid()));
create policy blokir_tambah on public.blokir for insert to authenticated with check (pemblokir = (select auth.uid()));
create policy blokir_hapus on public.blokir for delete to authenticated using (pemblokir = (select auth.uid()));

-- laporan: boleh dikirim, tidak boleh dibaca klien (moderator membaca lewat kunci service).
create policy laporan_tambah on public.laporan for insert to authenticated with check (pelapor = (select auth.uid()));
