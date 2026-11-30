import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import migrasi from '../supabase/migrations/20261128000000_awal.sql?raw';
import hakAkses from '../supabase/migrations/20261128000100_hak_akses.sql?raw';
import progresServer from '../supabase/migrations/20261129000000_progres_server.sql?raw';
import akunAnonim from '../supabase/migrations/20261130000000_akun_anonim.sql?raw';

/**
 * Menjalankan migrasi SQL asli di Postgres (PGlite) dan memeriksa RLS dan pemicu sebagai pengguna berbeda.
 * Skema `auth` dan fungsi `auth.uid()` ditiru seperlunya; Supabase menyediakannya sendiri.
 */
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b';
const prelude = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public, auth to anon, authenticated, service_role;
  grant execute on function auth.uid(), auth.jwt() to anon, authenticated;
  insert into auth.users values ('${A}'), ('${B}');
`;
const pemain = (o: Record<string, number> = {}) => JSON.stringify({ lv: 1, xp: 0, energi: 100, kekuatan: 1, stamina: 1, sesi: 0, lemak: 0.4, otot: 0.15, ...o });
const tampilan = JSON.stringify({ kulit: 1, rambut: 2, gayaRambut: 'jambul', baju: 3, celana: 4, bentuk: 'normal' });

let db: PGlite;
async function sebagai<T>(uid: string | null, f: () => Promise<T>, anonim = false): Promise<T> {
  await db.exec(`set role ${uid ? 'authenticated' : 'anon'}; select set_config('request.jwt.claim.sub', '${uid ?? ''}', false); select set_config('request.jwt.claims', '${JSON.stringify({ sub: uid, is_anonymous: anonim })}', false);`);
  try { return await f(); } finally { await db.exec('reset role;'); }
}
/** Server ruang: role service, melewati RLS tetapi tetap kena hak tabel dan pemicu. */
async function sebagaiServer<T>(f: () => Promise<T>): Promise<T> {
  await db.exec('set role service_role;');
  try { return await f(); } finally { await db.exec('reset role;'); }
}
const galat = async (f: () => Promise<unknown>): Promise<string> => { try { await f(); return ''; } catch (e) { return (e as Error).message; } };

beforeAll(async () => {
  db = new PGlite();
  await db.exec(prelude);
  await db.exec(migrasi);
  await db.exec(hakAkses); // hak akses datang dari migrasi, bukan GRANT buatan uji: yang diuji adalah yang benar-benar dipasang
  await db.exec(progresServer);
  await db.exec(akunAnonim);
  await sebagai(A, () => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [A, 'Budi', tampilan]));
  await sebagaiServer(() => db.query('insert into progres (user_id, data, versi) values ($1, $2, 2)', [A, pemain()]));
}, 60_000);

describe('RLS dan pemicu', () => {
  it('migrasi berjalan dan semua tabel memakai RLS', async () => {
    const r = await db.query<{ relname: string; relrowsecurity: boolean }>(`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname`);
    expect(r.rows.map((x) => x.relname)).toEqual(['blokir', 'laporan', 'log_latihan', 'profil', 'progres']);
    expect(r.rows.every((x) => x.relrowsecurity)).toBe(true);
  });

  it('pemain lain bisa membaca profil tetapi tidak progres', async () => {
    const profil = await sebagai(B, () => db.query('select nama from profil'));
    expect(profil.rows).toEqual([{ nama: 'Budi' }]);
    const progres = await sebagai(B, () => db.query('select * from progres'));
    expect(progres.rows).toEqual([]);
    const sendiri = await sebagai(A, () => db.query('select * from progres'));
    expect(sendiri.rows.length).toBe(1);
  });

  it('tidak bisa menulis atas nama orang lain', async () => {
    expect(await sebagai(B, () => galat(() => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [A, 'Palsu', tampilan])))).toMatch(/row-level security/);
    const ubah = await sebagai(B, () => db.query(`update profil set nama = 'Diretas' where user_id = $1`, [A]));
    expect(ubah.affectedRows).toBe(0);
    const hapus = await sebagai(B, () => db.query('delete from profil where user_id = $1', [A]));
    expect(hapus.affectedRows).toBe(0);
  });

  it('pengguna tanpa sesi (anon) tidak punya hak apa pun atas tabel', async () => {
    for (const tabel of ['profil', 'progres', 'log_latihan', 'blokir', 'laporan']) {
      expect(await sebagai(null, () => galat(() => db.query(`select * from ${tabel}`))), tabel).toMatch(/permission denied/);
    }
    expect(await sebagai(null, () => galat(() => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [A, 'Anon', tampilan])))).toMatch(/permission denied/);
  });

  it('pemain login hanya punya hak yang dibutuhkan: progres tidak bisa dihapus, laporan tidak bisa dibaca', async () => {
    expect(await sebagai(A, () => galat(() => db.query('delete from progres where user_id = $1', [A])))).toMatch(/permission denied/);
    expect(await sebagai(A, () => galat(() => db.query('select * from laporan')))).toMatch(/permission denied/);
    expect(await sebagai(A, () => galat(() => db.query('update blokir set dibuat = now()')))).toMatch(/permission denied/);
  });

  it('nama harus unik tanpa memandang huruf besar dan valid', async () => {
    expect(await sebagai(B, () => galat(() => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [B, 'budi', tampilan])))).toMatch(/profil_nama_unik|duplicate/);
    expect(await sebagai(B, () => galat(() => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [B, 'x', tampilan])))).toMatch(/nama_valid/);
    expect(await sebagai(B, () => galat(() => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [B, '<script>x', tampilan])))).toMatch(/nama_valid/);
    expect(await sebagai(B, () => galat(() => db.query('insert into profil (user_id, nama, penampilan) values ($1, $2, $3)', [B, 'Sari_99', tampilan])))).toBe('');
  });

  it('progres menolak angka mustahil dan tidak boleh mundur', async () => {
    const ubah = (o: Record<string, number>) => sebagaiServer(() => galat(() => db.query('update progres set data = $1 where user_id = $2', [pemain(o), A])));
    expect(await ubah({ lemak: 2 })).toMatch(/lemak atau otot/);
    expect(await ubah({ lv: 0 })).toMatch(/lv di luar batas/);
    expect(await ubah({ xp: -5 })).toMatch(/xp negatif/);
    expect(await ubah({ kekuatan: 99999 })).toMatch(/stat di luar batas/);
    expect(await ubah({ lv: 3, sesi: 5 })).toBe('');
    expect(await ubah({ lv: 2, sesi: 5 })).toMatch(/progres mundur/);
    expect(await ubah({ lv: 3, sesi: 4 })).toMatch(/progres mundur/);
    expect(await ubah({ lv: 4, sesi: 6 })).toBe('');
  });

  it('progres tidak lengkap ditolak', async () => {
    const e = await sebagaiServer(() => galat(() => db.query('insert into progres (user_id, data, versi) values ($1, $2, 2)', [B, JSON.stringify({ lv: 1 })])));
    expect(e).toMatch(/tidak lengkap/);
  });

  it('log latihan ditulis server; pemain hanya membaca miliknya dan XP dibatasi', async () => {
    await sebagaiServer(() => db.query(`insert into log_latihan (user_id, club, jenis, stat, xp) values ($1, 'ftl-mampang', 'bench', 'kekuatan', 12)`, [A]));
    expect((await sebagai(A, () => db.query('select * from log_latihan'))).rows.length).toBe(1);
    expect((await sebagai(B, () => db.query('select * from log_latihan'))).rows).toEqual([]);
    expect(await sebagaiServer(() => galat(() => db.query(`insert into log_latihan (user_id, club, jenis, stat, xp) values ($1, 'x', 'bench', 'kekuatan', 99999)`, [A])))).toMatch(/xp/);
  });

  it('klien tidak bisa menulis progres atau log, sekalipun miliknya sendiri', async () => {
    expect(await sebagai(A, () => galat(() => db.query(`update progres set data = $1 where user_id = $2`, [pemain({ lv: 999, sesi: 1 }), A])))).toMatch(/permission denied/);
    expect(await sebagai(A, () => galat(() => db.query(`update progres set rev = 99 where user_id = $1`, [A])))).toMatch(/permission denied/);
    expect(await sebagai(B, () => galat(() => db.query('insert into progres (user_id, data, versi) values ($1, $2, 2)', [B, pemain({ lv: 999 })])))).toMatch(/permission denied/);
    expect(await sebagai(A, () => galat(() => db.query(`insert into log_latihan (user_id, club, jenis, stat, xp) values ($1, 'x', 'bench', 'kekuatan', 5)`, [A])))).toMatch(/permission denied/);
    expect((await sebagai(A, () => db.query('select data from progres'))).rows.length).toBe(1); // membaca tetap boleh
  });

  it('server menulis dengan kunci revisi: tulisan yang usang tidak mengenai baris', async () => {
    const tulis = (rev: number) => sebagaiServer(() => db.query('update progres set data = $1, rev = $2 where user_id = $3 and rev = $4', [pemain({ lv: 9, sesi: 20 }), rev + 1, A, rev]));
    expect((await tulis(0)).affectedRows).toBe(1);
    expect((await tulis(0)).affectedRows).toBe(0); // ruang lain sudah menulis; revisi 0 tidak ada lagi
    expect((await tulis(1)).affectedRows).toBe(1);
  });

  it('blokir: tidak bisa memblokir diri sendiri, daftar hanya terlihat pemiliknya', async () => {
    expect(await sebagai(A, () => galat(() => db.query('insert into blokir (pemblokir, diblokir) values ($1, $1)', [A])))).toMatch(/bukan_diri/);
    await sebagai(A, () => db.query('insert into blokir (pemblokir, diblokir) values ($1, $2)', [A, B]));
    expect((await sebagai(A, () => db.query('select * from blokir'))).rows.length).toBe(1);
    expect((await sebagai(B, () => db.query('select * from blokir'))).rows.length).toBe(0);
  });

  it('laporan: bisa dikirim sebagai diri sendiri, tidak bisa dibaca atau dipalsukan', async () => {
    await sebagai(A, () => db.query(`insert into laporan (pelapor, terlapor, alasan) values ($1, $2, 'spam')`, [A, B]));
    expect(await sebagai(B, () => galat(() => db.query(`insert into laporan (pelapor, terlapor, alasan) values ($1, $2, 'palsu')`, [A, B])))).toMatch(/row-level security/);
    expect(await sebagai(A, () => galat(() => db.query(`insert into laporan (pelapor, terlapor, alasan) values ($1, $2, '')`, [A, B])))).toMatch(/alasan/);
    const jumlah = await db.query<{ n: number }>('select count(*)::int as n from laporan');
    expect(jumlah.rows[0]!.n).toBe(1);
  });
}, 30_000);

describe('akun anonim', () => {
  it('akun anonim tidak boleh melapor, akun tetap boleh', async () => {
    const g = await galat(() => sebagai(A, () => db.query('insert into laporan (pelapor, terlapor, alasan) values ($1, $2, $3)', [A, B, 'Mengganggu']), true));
    expect(g).toMatch(/row-level security/);
    const ok = await galat(() => sebagai(A, () => db.query('insert into laporan (pelapor, terlapor, alasan) values ($1, $2, $3)', [A, B, 'Mengganggu'])));
    expect(ok).toBe('');
  });
  it('akun anonim tetap boleh membuat profil dan memblokir', async () => {
    expect(await galat(() => sebagai(B, () => db.query('insert into blokir (pemblokir, diblokir) values ($1, $2)', [B, A]), true))).toBe('');
    expect(await galat(() => sebagai(B, () => db.query('select nama from profil'), true))).toBe('');
  });
});

