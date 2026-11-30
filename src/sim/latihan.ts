/**
 * Aturan mini-game Pebble Studio: hadiah per rep (timing bar), per tick (pace bar), per napas (yoga), isi energi (sofa),
 * target harian, dan toko gaya. Murni (tanpa three, DOM, Math.random, atau jam), jadi klien, server, dan uji memakai
 * hitungan yang sama. Waktu selalu masuk lewat parameter `sekarang` (ms).
 *
 * Penilaian ketukan (sempurna/bagus/oke) dihitung klien dari posisi jarum, karena server tidak melihat layar. Server
 * membatasi laju rep dan energi membayar tiap rep, jadi menipu nilai paling banter memberi hadiah "sempurna" terus,
 * dengan batas sebanyak energi yang ada.
 */
import type { DefAlat } from '../data/alat';
import { KATALOG_GAYA, MAIN_ALAT, MINI, TARGET_HARIAN, ZONA_WAKTU_JAM, type IdTarget, type KategoriGaya, type Nilai } from '../data/mini';
import { TUBUH } from '../data/tubuh';
import { batasOtot, ENERGI_MAKS, xpUntuk, type Pemain } from './state';

export interface HasilMain {
  xp: number; koin: number; kkal: number; jarak: number;
  /** perubahan energi (negatif = terpakai) */
  energi: number;
  naikLv: boolean;
  /** target harian yang baru tuntas karena aksi ini */
  target: IdTarget[];
  /** latihan harus berhenti: energi habis */
  habis: boolean;
}
const kosong = (): HasilMain => ({ xp: 0, koin: 0, kkal: 0, jarak: 0, energi: 0, naikLv: false, target: [], habis: false });
const jepit = (x: number): number => Math.max(0, Math.min(1, x));

/** Tanggal WIB (YYYY-MM-DD) dari waktu ms; target harian berganti tiap tanggal ini berubah. */
export function hariDari(ms: number): string {
  return new Date(ms + ZONA_WAKTU_JAM * 3600_000).toISOString().slice(0, 10);
}

/** XP masuk: kategori statistik ikut naik, dan tiap naik level memberi koin bonus serta energi penuh. */
function tambahXp(p: Pemain, xp: number, kat: keyof Pemain['xpKat'] | null, h: HasilMain): void {
  if (xp <= 0) return;
  p.xp += xp; h.xp += xp;
  if (kat) p.xpKat[kat] += xp;
  while (p.xp >= xpUntuk(p.lv)) {
    p.xp -= xpUntuk(p.lv); p.lv += 1; h.naikLv = true;
    p.koin += MINI.naikLevel.koin; h.koin += MINI.naikLevel.koin;
    h.energi += ENERGI_MAKS - p.energi; p.energi = ENERGI_MAKS;
  }
}
function tambahKoin(p: Pemain, koin: number, h: HasilMain): void { p.koin += koin; h.koin += koin; }

/** Stat dan tubuh bergeser sebagian kecil dari satu sesi penuh lama (`skala` 0..1), supaya bentuk avatar tetap berubah. */
function latihTubuh(p: Pemain, jenis: 'kekuatan' | 'stamina', skala: number): void {
  p[jenis] += (0.1 + 0.4 / p.lv) * skala;
  const t = TUBUH[jenis === 'stamina' ? 'cardio' : 'beban'];
  p.lemak = jepit(p.lemak + t.lemak * skala);
  p.otot = jepit(p.otot + t.otot * skala * Math.max(0, 1 - p.otot / batasOtot(p.lv)));
}

/** Target hari ini; berganti hari = mulai dari nol. */
function targetHariIni(p: Pemain, sekarang: number): Pemain['target'] {
  const hari = hariDari(sekarang);
  if (p.target.hari !== hari) p.target = { hari, nilai: {}, beres: [] };
  return p.target;
}
function majukanTarget(p: Pemain, id: IdTarget, delta: number, sekarang: number, h: HasilMain): void {
  const t = targetHariIni(p, sekarang), def = TARGET_HARIAN.find((x) => x.id === id);
  if (!def || t.beres.includes(id) || delta <= 0) return;
  t.nilai[id] = Math.min(def.tujuan, (t.nilai[id] ?? 0) + delta);
  if ((t.nilai[id] ?? 0) >= def.tujuan) {
    t.beres.push(id); h.target.push(id);
    tambahKoin(p, def.koin, h);
    tambahXp(p, def.xp, null, h);
  }
}

/** Untuk HUD: daftar target hari ini beserta kemajuannya. */
export function daftarTarget(p: Pemain, sekarang: number): { id: IdTarget; judul: string; ket: string; nilai: number; tujuan: number; koin: number; beres: boolean }[] {
  const hari = hariDari(sekarang), t = p.target.hari === hari ? p.target : { nilai: {} as Partial<Record<string, number>>, beres: [] as string[] };
  return TARGET_HARIAN.map((d) => ({ id: d.id, judul: d.judul, ket: d.ket, nilai: t.nilai[d.id] ?? 0, tujuan: d.tujuan, koin: d.koin, beres: t.beres.includes(d.id) }));
}

const BERAT = new Set(['bench', 'smith']);

/** Boleh mulai alat ini? Selain yoga dan sofa butuh energi minimal. */
export function bolehMulai(p: Pemain, a: DefAlat): { ok: true } | { ok: false; alasan: string } {
  const j = MAIN_ALAT[a.jenis];
  if ((j === 'kardio' || j === 'beban') && p.energi < MINI.energiMasuk) return { ok: false, alasan: 'energi kurang' };
  return { ok: true };
}

/** Satu ketukan di timing bar alat beban. `meleset` tidak memberi apa-apa. null = tidak sah (bukan alat beban). */
export function repBeban(p: Pemain, a: DefAlat, nilai: Nilai, sekarang: number): HasilMain | null {
  if (MAIN_ALAT[a.jenis] !== 'beban') return null;
  const h = kosong();
  if (p.energi <= MINI.energiHabis) { h.habis = true; return h; }
  const hd = MINI.beban.hadiah[nilai];
  if (hd.xp === 0) return h;
  const berat = BERAT.has(a.jenis);
  const energi = Math.min(p.energi, berat ? MINI.beban.energiBerat : MINI.beban.energiRingan);
  p.energi -= energi; h.energi -= energi;
  const kkal = berat ? MINI.beban.kkalBerat : MINI.beban.kkalRingan;
  p.kkal += kkal; h.kkal = kkal;
  p.rep += 1;
  tambahXp(p, hd.xp, 'kekuatan', h);
  tambahKoin(p, hd.koin, h);
  latihTubuh(p, 'kekuatan', 0.2);
  majukanTarget(p, berat ? 'beban' : 'dumbbell', 1, sekarang, h);
  if (p.energi <= MINI.energiHabis) h.habis = true;
  return h;
}

/** Satu tick pace bar alat kardio (tiap `MINI.kardio.tickDetik`). Jarak tetap bertambah di luar zona, XP dan koin hanya di zona. */
export function tickKardio(p: Pemain, a: DefAlat, diZona: boolean, sekarang: number): HasilMain | null {
  if (MAIN_ALAT[a.jenis] !== 'kardio') return null;
  const k = MINI.kardio, h = kosong();
  if (p.energi <= MINI.energiHabis) { h.habis = true; return h; }
  const jarak = (diZona ? k.jarakZona : k.jarakLuar) * k.tickDetik;
  const kkal = (diZona ? k.kkalZona : k.kkalLuar) * k.tickDetik;
  const energi = Math.min(p.energi, k.energi);
  p.energi -= energi; h.energi -= energi;
  p.jarak += jarak; h.jarak = jarak; p.kkal += kkal; h.kkal = kkal;
  if (diZona) { tambahXp(p, k.xp, 'kardio', h); tambahKoin(p, k.koin, h); latihTubuh(p, 'stamina', 0.15); }
  majukanTarget(p, 'kardio', jarak, sekarang, h);
  if (p.energi <= MINI.energiHabis) h.habis = true;
  return h;
}

/** Napas yoga dilepas: `nilai` dari klien (sempurna, tenang, atau gagal). Berhasil = XP kelenturan, koin, dan energi pulih. */
export function napasYoga(p: Pemain, a: DefAlat, nilai: 'sempurna' | 'tenang' | 'gagal', sekarang: number): HasilMain | null {
  if (MAIN_ALAT[a.jenis] !== 'yoga') return null;
  const y = MINI.yoga, h = kosong();
  if (nilai === 'gagal') return h;
  const hd = nilai === 'sempurna' ? y.sempurna : y.tenang;
  const energi = Math.min(ENERGI_MAKS - p.energi, y.energi);
  p.energi += energi; h.energi += energi;
  p.kkal += y.kkal; h.kkal = y.kkal;
  tambahXp(p, hd.xp, 'kelenturan', h);
  tambahKoin(p, hd.koin, h);
  majukanTarget(p, 'yoga', 1, sekarang, h);
  return h;
}

/** Duduk di sofa `detik` lamanya: energi pulih cepat. Duduk pertama kali di hari itu menuntaskan target istirahat. */
export function tickSofa(p: Pemain, a: DefAlat, detik: number, sekarang: number): HasilMain | null {
  if (MAIN_ALAT[a.jenis] !== 'sofa') return null;
  const h = kosong();
  const energi = Math.min(ENERGI_MAKS - p.energi, MINI.sofa.energiPerDetik * Math.max(0, Math.min(2, detik)));
  p.energi += energi; h.energi = energi;
  majukanTarget(p, 'istirahat', 1, sekarang, h);
  return h;
}

/** Lari menguras energi. Mengembalikan salah kalau energi sudah terlalu sedikit untuk lari. */
export function kurasLari(p: Pemain, detik: number): boolean {
  if (p.energi <= MINI.lari.energiLari) return false;
  p.energi = Math.max(0, p.energi - MINI.lari.energiPerDetik * Math.max(0, Math.min(2, detik)));
  return true;
}

/* ---------- toko gaya ---------- */
export const kunciGaya = (kat: KategoriGaya, warna: number): string => `${kat}:${warna.toString(16)}`;
export function punyaGaya(p: Pemain, kat: KategoriGaya, warna: number): boolean {
  const item = KATALOG_GAYA[kat].find((i) => i.warna === warna);
  return !!item && (item.harga === 0 || p.milik.includes(kunciGaya(kat, warna)));
}
/** Beli warna di toko. Tidak mengubah penampilan; memakainya diurus profil. */
export function beliGaya(p: Pemain, kat: KategoriGaya, warna: number): { ok: true; harga: number } | { ok: false; alasan: 'tidak ada' | 'sudah punya' | 'koin kurang' } {
  const item = KATALOG_GAYA[kat].find((i) => i.warna === warna);
  if (!item) return { ok: false, alasan: 'tidak ada' };
  if (punyaGaya(p, kat, warna)) return { ok: false, alasan: 'sudah punya' };
  if (p.koin < item.harga) return { ok: false, alasan: 'koin kurang' };
  p.koin -= item.harga;
  p.milik.push(kunciGaya(kat, warna));
  return { ok: true, harga: item.harga };
}

/* ---------- perhitungan timing bar (klien) ---------- */
/** Nilai ketukan dari posisi jarum (0..1) terhadap zona [mulai, lebar]: dekat tengah = sempurna, di zona = bagus, sedikit di luar = oke. */
export function nilaiKetukan(jarum: number, zona: readonly [number, number]): Nilai {
  const [mulai, lebar] = zona, jarak = Math.abs(jarum - (mulai + lebar / 2));
  if (jarak <= MINI.beban.sempurna) return 'sempurna';
  if (jarak <= lebar / 2) return 'bagus';
  if (jarak <= lebar * 0.85) return 'oke';
  return 'meleset';
}
/** Nilai napas yoga saat dilepas. */
export function nilaiNapas(napas: number): 'sempurna' | 'tenang' | 'gagal' {
  const y = MINI.yoga;
  if (napas < y.jendela[0] || napas > y.jendela[1]) return 'gagal';
  return Math.abs(napas - y.puncak) < y.toleransi ? 'sempurna' : 'tenang';
}
/** Tingkat statistik dari XP kategorinya (Kekuatan, Kardio, Kelenturan). */
export const tingkatKat = (xp: number): number => 1 + Math.floor(xp / MINI.xpPerTingkat);

/* ---------- penggabungan saat bentrok tulis ---------- */
/** XP total sejak level 1 (XP di level sekarang ditambah semua level sebelumnya). */
export function xpTotal(p: Pick<Pemain, 'lv' | 'xp'>): number {
  let t = p.xp;
  for (let l = 1; l < p.lv; l++) t += xpUntuk(l);
  return t;
}

/**
 * Akun yang sama menulis dari ruang lain sejak `dasar` terakhir dibaca: tambahkan selisih yang dibuat ruang ini
 * (`kita - dasar`) ke progres terbaru di database (`baru`), supaya hasil dua ruang sama-sama tersimpan.
 * Energi, tubuh, dan target harian mengikuti ruang ini (yang sedang dimainkan); koin bonus naik level sudah ada di selisih koin.
 */
export function gabungProgres(dasar: Pemain, kita: Pemain, baru: Pemain): Pemain {
  const g: Pemain = structuredClone(baru);
  const tambah = (k: 'koin' | 'kkal' | 'rep' | 'jarak' | 'kekuatan' | 'stamina' | 'sesi') => { g[k] = Math.max(0, g[k] + (kita[k] - dasar[k])); };
  for (const k of ['koin', 'kkal', 'rep', 'jarak', 'kekuatan', 'stamina', 'sesi'] as const) tambah(k);
  g.kekuatan = Math.max(1, g.kekuatan); g.stamina = Math.max(1, g.stamina);
  for (const k of ['kekuatan', 'kardio', 'kelenturan'] as const) g.xpKat[k] = Math.max(0, g.xpKat[k] + (kita.xpKat[k] - dasar.xpKat[k]));
  // XP: selisih total ditambahkan lalu level dihitung ulang (tanpa bonus koin, sudah terhitung di selisih koin).
  const total = xpTotal(g) + Math.max(0, xpTotal(kita) - xpTotal(dasar));
  g.lv = 1; g.xp = total;
  while (g.xp >= xpUntuk(g.lv)) { g.xp -= xpUntuk(g.lv); g.lv += 1; }
  g.lv = Math.max(g.lv, baru.lv);
  g.energi = kita.energi; g.lemak = kita.lemak; g.otot = kita.otot;
  if (kita.target.hari >= g.target.hari) g.target = structuredClone(kita.target);
  g.milik = [...new Set([...g.milik, ...kita.milik])];
  return g;
}
