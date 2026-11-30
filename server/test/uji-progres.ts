/**
 * Uji progres akun yang dihitung server. Tidak butuh Supabase asli maupun kunci service: file ini menyalakan Supabase palsu
 * (auth, profil, progres, log) dan server ruang sungguhan (`wrangler dev`) yang diarahkan ke sana, lalu bermain lewat WebSocket.
 * Jalankan: `npm run test:progres` (sekitar 30 detik).
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CLUB } from '../../src/data/club';
import { SOSIAL } from '../../src/data/sosial';
import { pemainBaru } from '../../src/sim/state';
import { repBeban } from '../../src/sim/latihan';
import { KATALOG_GAYA, MINI } from '../../src/data/mini';
import { mulaiSupabasePalsu } from './supabase-palsu';

const PORT_RUANG = 8790, PORT_PROD = 8791, PORT_SB = 9911;
const KUNCI_SERVICE = 'service-palsu', KUNCI_ANON = 'anon-palsu';
const H = 3.8, tidur = (ms: number) => new Promise((r) => setTimeout(r, ms));
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const penampilan = { kulit: 16106912, rambut: 1840678, gayaRambut: 'jambul', baju: 16739901, celana: 2767498, sepatu: 16119272, bentuk: 'normal', gayaBaju: 'kaos', gayaCelana: 'pendek', gayaSepatu: 'sneaker' };

const palsu = await mulaiSupabasePalsu(PORT_SB, KUNCI_SERVICE);
const { progres, profil, log, kunciDipakai } = palsu;

/* ---------- server ruang ---------- */
const anak: ChildProcess[] = [];
function nyalakan(port: number, vars: Record<string, string>): void {
  const args = ['wrangler', 'dev', '--config', 'server/wrangler.toml', '--port', String(port), '--persist-to', mkdtempSync(join(tmpdir(), 'gw-')), '--inspector-port', String(port + 100)];
  for (const [k, v] of Object.entries(vars)) args.push('--var', `${k}:${v}`);
  anak.push(spawn('npx', args, { stdio: 'ignore' }));
}
async function siap(port: number): Promise<void> {
  for (let i = 0; i < 120; i++) { try { if ((await fetch(`http://127.0.0.1:${port}/`)).ok) return; } catch { /* belum hidup */ } await tidur(500); }
  throw new Error(`server ${port} tidak hidup`);
}
const bersih = () => { for (const a of anak) a.kill('SIGTERM'); palsu.tutup(); };
process.on('exit', bersih);

// ORIGIN_DIIZINKAN dikosongkan: wrangler.toml memuat alamat produksi, dan klien Node tidak mengirim header Origin sama sekali.
const dasar = { SUPABASE_URL: `http://127.0.0.1:${PORT_SB}`, SUPABASE_ANON_KEY: KUNCI_ANON, ORIGIN_DIIZINKAN: '', NPC_NONAKTIF: '1' };
nyalakan(PORT_RUANG, { ...dasar, SUPABASE_SERVICE_KEY: KUNCI_SERVICE, IZINKAN_TAMU: '0' });
nyalakan(PORT_PROD, { ...dasar, SUPABASE_SERVICE_KEY: '', IZINKAN_TAMU: '0' });
await Promise.all([siap(PORT_RUANG), siap(PORT_PROD)]);

/* ---------- klien ---------- */
type Pesan = Record<string, any>;
function klien(port: number, nama: string, token?: string) {
  const ws = new WebSocket(`ws://127.0.0.1:${port}/ruang/ftl-mampang~1`), pesan: Pesan[] = [], tunggu: { f: (m: Pesan) => boolean; r: (m: Pesan) => void }[] = [];
  ws.onmessage = (e) => { const m = JSON.parse(String(e.data)) as Pesan; pesan.push(m); for (const t of tunggu.slice()) if (t.f(m)) { tunggu.splice(tunggu.indexOf(t), 1); t.r(m); } };
  const buka = new Promise((r) => (ws.onopen = r));
  const c = {
    nama, pesan,
    async hello(ekstra: object = {}) { await buka; ws.send(JSON.stringify({ t: 'hello', club: 'ftl-mampang', ...(token ? { token } : {}), ...ekstra })); return c.tunggu((m) => m.t === 'masuk' || m.t === 'galat'); },
    kirim(o: object) { ws.send(JSON.stringify(o)); },
    tunggu(f: (m: Pesan) => boolean, ms = 6000): Promise<Pesan> { const ada = pesan.find(f); if (ada) return Promise.resolve(ada); return new Promise((r, j) => { tunggu.push({ f, r }); setTimeout(() => j(new Error(`${nama}: waktu habis menunggu`)), ms); }); },
    tutup() { ws.close(); },
  };
  return c;
}
async function jalan(c: ReturnType<typeof klien>, dari: number[], ke: number[], y0: number, y1: number): Promise<void> {
  const d = Math.hypot(ke[0]! - dari[0]!, ke[1]! - dari[1]!), n = Math.max(1, Math.ceil(d / 0.6));
  for (let i = 1; i <= n; i++) { const t = i / n; c.kirim({ t: 'pos', x: dari[0]! + (ke[0]! - dari[0]!) * t, y: y0 + (y1 - y0) * t, z: dari[1]! + (ke[1]! - dari[1]!) * t, yaw: 0, pose: 'lari' }); await tidur(110); }
}
/** Dari titik lahir naik tangga ke lantai 2 lalu berhenti di (x, z). */
async function keLantai2(c: ReturnType<typeof klien>, x: number, z: number): Promise<void> {
  c.kirim({ t: 'pos', x: 0, y: 0, z: 9.5, yaw: 0, pose: 'diam' }); await tidur(150);
  await jalan(c, [0, 9.5], [-5, -10.5], 0, 0);
  await jalan(c, [-5, -10.5], [6, -10.5], 0, H);
  await jalan(c, [6, -10.5], [x, z], H, H);
}

/** Pesan ke-`n` (mulai 1) yang cocok dengan `f`, menunggu sampai ada sebanyak itu. */
async function ke(c: ReturnType<typeof klien>, f: (m: Pesan) => boolean, n: number): Promise<Pesan> {
  await c.tunggu(() => c.pesan.filter(f).length >= n);
  return c.pesan.filter(f)[n - 1] as Pesan;
}

const hasil: boolean[] = [];
const cek = (nama: string, ok: boolean, info = '') => { hasil.push(ok); console.log((ok ? 'LULUS ' : 'GAGAL ') + nama + (info ? ' — ' + info : '')); };
const bench = (id: string) => CLUB[0]!.alat.find((a) => a.id === id)!;
const dekat = (a: number, b: number, e = 0.02) => Math.abs(a - b) <= e;

const [U1, U2, U3, U4] = [uuid(1), uuid(2), uuid(3), uuid(4)];
for (const [i, id] of [U1, U2, U3, U4].entries()) profil.set(id, { nama: `Uji${i + 1}`, penampilan });
// U2 kehabisan energi; U3 punya riwayat supaya jelas hasilnya ditambahkan, bukan dibuat ulang.
progres.set(U2, { data: { ...pemainBaru('normal'), energi: 0 }, versi: 2, rev: 4 });
progres.set(U3, { data: { ...pemainBaru('normal'), lv: 2, sesi: 3 }, versi: 2, rev: 7 });

try {
  /* 1. masuk: progres dibuat server, klaim angka klien tidak berpengaruh */
  const a = klien(PORT_RUANG, 'U1', `t-${U1}`);
  const mA = await a.hello({ lv: 999, lemak: 0.99, otot: 0.99 });
  cek('akun baru: server membuat progres awal', mA.t === 'masuk' && mA.saya?.lv === 1 && mA.saya?.xp === 0 && mA.saya?.sesi === 0 && progres.get(U1)?.rev === 0);
  const b = klien(PORT_RUANG, 'U2', `t-${U2}`);
  const mB = await b.hello({ lv: 1 });
  cek('lv dan tubuh dari klien diabaikan untuk akun', mB.pemain.find((p: Pesan) => p.id === U1)?.lv === 1 && dekat(mB.pemain.find((p: Pesan) => p.id === U1)?.lemak, pemainBaru('normal').lemak));
  cek('progres yang sudah ada dibaca apa adanya', mB.saya?.energi === 0 && mB.saya?.sesi === 0);
  const c = klien(PORT_RUANG, 'U3', `t-${U3}`);
  const mC = await c.hello();
  cek('progres lama dimuat dengan levelnya', mC.saya?.lv === 2 && mC.saya?.sesi === 3);

  await Promise.all([keLantai2(a, -9, 0), keLantai2(b, -9, 0), keLantai2(c, -3, 0)]);

  /* energi dipegang server. Diuji segera setelah berjalan: energi pulih menurut waktu, jadi menunggu lama mengubah jawabannya. */
  b.kirim({ t: 'pakai', alat: 'bench2' });
  const tolak = await b.tunggu((m) => m.t === 'ditolak');
  cek('energi habis: server menolak alat', tolak.alasan === 'energi kurang' && !b.pesan.some((m) => m.t === 'klaim'));

  /* 2. rep: dihitung server dengan aturan sim, laju dibatasi, ditulis ke database saat keluar */
  a.kirim({ t: 'pakai', alat: 'bench1' });
  await a.tunggu((m) => m.t === 'klaim' && m.alat === 'bench1');
  await tidur(MINI.beban.jedaMs + 100);
  a.kirim({ t: 'rep', alat: 'bench1', nilai: 'sempurna' });
  const r1 = await a.tunggu((m) => m.t === 'progres' && m.sumber === 'rep');
  const harap = pemainBaru('normal'), hh = repBeban(harap, bench('bench1'), 'sempurna', Date.now())!;
  cek('rep sempurna: hadiah sama dengan aturan sim', r1.hasil?.xp === hh.xp && r1.hasil?.koin === hh.koin && r1.saya?.koin === harap.koin && r1.saya?.rep === 1 && r1.saya?.sesi === 1, `+${r1.hasil?.xp} XP, +${r1.hasil?.koin} koin`);
  a.kirim({ t: 'rep', alat: 'bench1', nilai: 'sempurna' });
  await tidur(250);
  cek('rep terlalu cepat dibuang server', a.pesan.filter((m) => m.t === 'progres').length === 1);
  a.kirim({ t: 'tick', alat: 'bench1', zona: true });
  await tidur(MINI.beban.jedaMs + 100);
  a.kirim({ t: 'rep', alat: 'bench1', nilai: 'meleset' });
  const r2 = await ke(a, (m) => m.t === 'progres', 2);
  cek('tick di alat beban tidak memberi apa-apa; meleset tanpa hadiah', r2.hasil?.xp === 0 && r2.saya?.rep === 1 && r2.saya?.jarak === 0);
  cek('progres belum ditulis selama sesi berjalan', progres.get(U1)?.rev === 0);
  a.kirim({ t: 'selesai', alat: 'bench1' });
  const ok = await a.tunggu((m) => m.t === 'selesaiOk');
  cek('keluar alat: sesi sah dan progres tertulis dengan revisi naik', ok.sah === true && progres.get(U1)?.rev === 1 && progres.get(U1)?.data.koin === r1.saya?.koin && progres.get(U1)?.data.sesi === 1);
  await tidur(300);
  cek('log latihan ditulis server untuk satu sesi', log.length === 1 && log[0]?.user_id === U1 && log[0]?.jenis === 'bench' && log[0]?.xp === hh.xp);

  /* 3. sesi tanpa rep tidak sah dan tidak menulis */
  a.kirim({ t: 'pakai', alat: 'bench1' });
  await ke(a, (m) => m.t === 'klaim' && m.alat === 'bench1', 2);
  a.kirim({ t: 'selesai', alat: 'bench1' });
  const kosongSesi = await ke(a, (m) => m.t === 'selesaiOk', 2);
  cek('sesi tanpa rep: tidak sah, tidak ada tulisan baru', kosongSesi.sah === false && progres.get(U1)?.rev === 1 && log.length === 1);

  /* 4. spotter: XP kecil hanya kalau hadir cukup lama di sesi yang sah */
  const sp = klien(PORT_RUANG, 'U4', `t-${U4}`);
  await sp.hello();
  await keLantai2(sp, -8, 2);
  const dur = bench('bench1').durasi * 1000;
  a.kirim({ t: 'pakai', alat: 'bench1' });
  await ke(a, (m) => m.t === 'klaim' && m.alat === 'bench1', 3);
  sp.kirim({ t: 'spot', alat: 'bench1' });
  await sp.tunggu((m) => m.t === 'spot' && m.id === U4);
  await tidur(dur * 0.5 + 400);
  a.kirim({ t: 'rep', alat: 'bench1', nilai: 'bagus' });
  await ke(a, (m) => m.t === 'progres', 3);
  a.kirim({ t: 'selesai', alat: 'bench1' });
  await ke(a, (m) => m.t === 'selesaiOk', 3);
  const hadiahSp = await sp.tunggu((m) => m.t === 'spotOk' && m.sah === true);
  const xpSp = Math.max(1, Math.round(bench('bench1').xp * SOSIAL.xpSpotterRasio));
  cek('spotter dapat XP kecil dan energinya terpakai', hadiahSp.hasil?.xp === xpSp && hadiahSp.saya?.energi <= 100 - SOSIAL.energiSpotter + 0.5 && hadiahSp.saya?.sesi === 0);
  await tidur(300);
  cek('hadiah spotter tertulis ke database', progres.get(U4)?.data.xp === xpSp && progres.get(U4)?.rev === 1);

  const rev4 = progres.get(U4)?.rev;
  a.kirim({ t: 'pakai', alat: 'bench1' });
  await ke(a, (m) => m.t === 'klaim' && m.alat === 'bench1', 4);
  sp.kirim({ t: 'spot', alat: 'bench1' });
  await sp.tunggu((m) => m.t === 'spot' && sp.pesan.filter((x) => x.t === 'spot' && x.id === U4).length === 2);
  await tidur(MINI.beban.jedaMs + 100);
  a.kirim({ t: 'rep', alat: 'bench1', nilai: 'bagus' });
  await ke(a, (m) => m.t === 'progres', 4);
  a.kirim({ t: 'selesai', alat: 'bench1' });
  const kosong = await ke(sp, (m) => m.t === 'spotOk', 2);
  cek('spotter yang hanya sebentar tidak mendapat apa-apa', kosong.sah === false && !kosong.hasil && progres.get(U4)?.rev === rev4);
  sp.tutup();

  /* 5. akun terbuka di ruang lain menulis lebih dulu: selisih ruang ini digabung, tidak ada yang hilang */
  c.kirim({ t: 'pakai', alat: 'bench3' });
  await c.tunggu((m) => m.t === 'klaim' && m.alat === 'bench3');
  await tidur(MINI.beban.jedaMs + 100);
  c.kirim({ t: 'rep', alat: 'bench3', nilai: 'sempurna' });
  const rc = await c.tunggu((m) => m.t === 'progres');
  // "Ruang lain" menulis: revisi naik satu dari yang ada di database (lari tadi mungkin sudah ditulis berkala), sesi 8, koin 500.
  const revLain = (progres.get(U3)?.rev ?? 0) + 1;
  progres.set(U3, { data: { ...pemainBaru('normal'), lv: 2, sesi: 8, xp: 10, koin: 500 }, versi: 2, rev: revLain });
  c.kirim({ t: 'selesai', alat: 'bench3' });
  await c.tunggu((m) => m.t === 'selesaiOk');
  const d3 = progres.get(U3)?.data;
  cek('revisi bentrok: sesi dan koin dari dua ruang sama-sama tersimpan', d3?.sesi === 9 && d3?.koin === 500 + rc.hasil.koin && progres.get(U3)?.rev === revLain + 1, `sesi ${d3?.sesi}, koin ${d3?.koin}, rev ${progres.get(U3)?.rev}`);

  /* 6. toko: koin dipotong server dan langsung ditulis */
  const mint = KATALOG_GAYA.baju[2]!;
  a.kirim({ t: 'beli', kategori: 'baju', warna: mint.warna });
  const beli = await a.tunggu((m) => m.t === 'progres' && m.sumber === 'beli');
  cek('beli warna: koin berkurang dan kepemilikan tersimpan', beli.saya?.milik.length === 1 && progres.get(U1)?.data.milik?.length === 1 && progres.get(U1)?.data.koin === beli.saya?.koin);
  a.kirim({ t: 'beli', kategori: 'baju', warna: KATALOG_GAYA.baju[0]!.warna });
  const tolakBeli = await a.tunggu((m) => m.t === 'beliDitolak');
  cek('beli warna gratis ditolak: sudah punya', tolakBeli.alasan === 'sudah punya');

  /* 7. kunci */
  cek('progres dan log hanya memakai kunci service; auth dan profil memakai kunci anon',
    [...kunciDipakai.service].every((k) => k === KUNCI_SERVICE) && [...kunciDipakai.anon].every((k) => k === KUNCI_ANON) && palsu.tulisanDitolak() === 0);

  /* 8. produksi tanpa kunci service menolak pemain akun, bukan diam-diam percaya klien */
  const p = klien(PORT_PROD, 'P', `t-${U1}`);
  const mP = await p.hello();
  cek('tanpa kunci service di produksi: akun ditolak dengan alasan konfigurasi', mP.t === 'galat' && mP.kode === 'konfigurasi');
} catch (e) {
  cek('uji berjalan tanpa galat', false, (e as Error).message);
} finally {
  bersih();
}
const gagal = hasil.filter((x) => !x).length;
console.log(gagal ? `\n${gagal} GAGAL` : '\nSEMUA LULUS');
process.exit(gagal ? 1 : 0);
