/**
 * NPC member pengisi: pemain tiruan yang dijalankan server supaya gym tidak terasa kosong. Murni dan deterministik
 * (tanpa three, DOM, atau Math.random): jalur dicari di peta navigasi turunan denah, dan keputusan memakai `rng` yang
 * diberikan pemanggil, jadi perilakunya bisa diuji tanpa server.
 *
 * Aturan yang membuat NPC tidak mengganggu pemain sungguhan: NPC tidak menyentuh alat yang sedang diantre atau
 * dicadangkan, melepas alat saat latihannya selesai (hanya 5 sampai 7 detik), dan pergi saat pemain bertambah.
 */
import type { DefAlat } from '../data/alat';
import { BAJU, CELANA, KULIT, RAMBUT, SEPATU } from '../data/kustom';
import { BENTUK_AWAL } from '../data/tubuh';
import { alatDari, tabrakDari, type Denah, type Gedung } from './denah';
import { lantaiDari, tinggiTanah } from './lantai';
import type { GayaBaju, GayaCelana, GayaRambut, Profil } from './profil';
import type { Tabrak } from './tabrak';
import { titikPakai } from './tempat';

/* ---------- acak berbenih ---------- */
/** Mulberry32: kecil, cepat, dan cukup acak untuk memilih alat dan nama. */
export function buatRng(benih: number): () => number {
  let a = benih >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pilih = <T,>(rng: () => number, d: readonly T[]): T => d[Math.floor(rng() * d.length)] as T;

/* ---------- peta navigasi ---------- */
export const SEL_NAV = 0.4;
/**
 * Jarak aman dari benda saat menentukan sel bebas. Lebih besar dari badan sebenarnya (sekitar 0,3 m) karena sel dinilai dari
 * titik tengahnya dan garis lurus antar sel bisa menyerempet sampai setengah sel: 0,5 menjaga badan tetap jauh dari benda.
 */
export const JARI_NPC = 0.5;

export interface TitikNav { x: number; z: number; lantai: 0 | 1 }
export interface PetaNav {
  g: Gedung; w: number; h: number; x0: number; z0: number;
  /** 1 = terhalang, per lantai */
  blok: [Uint8Array, Uint8Array];
  /** ujung bawah dan atas tangga (sel di lantai 0 dan lantai 1) */
  bawah: number; atas: number;
}

const idx = (p: PetaNav, ix: number, iz: number): number => iz * p.w + ix;
const sel = (_p: PetaNav, v: number, v0: number): number => Math.floor((v - v0) / SEL_NAV);
const tengah = (p: PetaNav, ix: number, iz: number): { x: number; z: number } => ({ x: p.x0 + (ix + 0.5) * SEL_NAV, z: p.z0 + (iz + 0.5) * SEL_NAV });

/** Peta navigasi: tiap sel 0,4 m terhalang kalau badan NPC di tengahnya menyentuh kotak tabrakan. Gerbang dianggap terbuka (NPC adalah member yang sudah check-in). */
export function buatPetaNav(d: Denah): PetaNav {
  const g = d.gedung, { semua, gerbang } = tabrakDari(d);
  const batas = g.hx - 0.6, batasZ = g.hz - 0.6;
  const x0 = -g.hx, z0 = -g.hz, w = Math.ceil((g.hx * 2) / SEL_NAV), h = Math.ceil((g.hz * 2) / SEL_NAV);
  const p: PetaNav = { g, w, h, x0, z0, blok: [new Uint8Array(w * h), new Uint8Array(w * h)], bawah: 0, atas: 0 };
  const t = g.tangga;
  for (const lantai of [0, 1] as const) {
    // Gedung satu lantai: lantai 2 seluruhnya terhalang, jadi jalur tidak pernah naik.
    if (lantai === 1 && g.satuLantai) { p.blok[1].fill(1); continue; }
    const kotak = semua.filter((k: Tabrak) => k !== gerbang && (k.lantai === undefined || k.lantai === lantai));
    for (let iz = 0; iz < h; iz++) for (let ix = 0; ix < w; ix++) {
      const { x, z } = tengah(p, ix, iz);
      let b = Math.abs(x) > batas || Math.abs(z) > batasZ;
      // Di atas tangga ada lubang; di bawahnya tangga sendiri hanya dilewati lewat sambungan khusus.
      if (!b && !g.satuLantai && x >= t.x0 - JARI_NPC && x <= t.x1 + JARI_NPC && z >= t.z0 - JARI_NPC && z <= t.z1 + JARI_NPC) b = true;
      for (let i = 0; !b && i < kotak.length; i++) {
        const k = kotak[i] as Tabrak;
        b = x > k.minX - JARI_NPC && x < k.maxX + JARI_NPC && z > k.minZ - JARI_NPC && z < k.maxZ + JARI_NPC;
      }
      if (b) p.blok[lantai][idx(p, ix, iz)] = 1;
    }
  }
  if (g.satuLantai) { p.bawah = p.atas = -1; return p; }
  const zt = (t.z0 + t.z1) / 2;
  p.bawah = idx(p, sel(p, t.balik ? t.x1 + 1 : t.x0 - 1, x0), sel(p, zt, z0));
  p.atas = idx(p, sel(p, t.balik ? t.x0 - 0.6 : t.x1 + 0.6, x0), sel(p, zt, z0));
  return p;
}

const arah = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** Apakah garis lurus a ke b bebas dari halangan di `lantai`? Diperiksa tiap setengah sel. */
export function garisBebas(p: PetaNav, lantai: 0 | 1, ax: number, az: number, bx: number, bz: number): boolean {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (SEL_NAV / 2)));
  for (let i = 0; i <= n; i++) {
    const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n;
    const ix = sel(p, x, p.x0), iz = sel(p, z, p.z0);
    if (ix < 0 || iz < 0 || ix >= p.w || iz >= p.h || p.blok[lantai][idx(p, ix, iz)]) return false;
  }
  return true;
}

/** Sel bebas terdekat dari (x, z) dalam `maks` meter, atau null. */
export function titikBebasTerdekat(p: PetaNav, lantai: 0 | 1, x: number, z: number, maks = 3): TitikNav | null {
  const ix0 = sel(p, x, p.x0), iz0 = sel(p, z, p.z0), r = Math.ceil(maks / SEL_NAV);
  let terbaik: TitikNav | null = null, jarak = Infinity;
  for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    const ix = ix0 + dx, iz = iz0 + dz;
    if (ix < 0 || iz < 0 || ix >= p.w || iz >= p.h || p.blok[lantai][idx(p, ix, iz)]) continue;
    const c = tengah(p, ix, iz), d = Math.hypot(c.x - x, c.z - z);
    if (d <= maks && d < jarak) { jarak = d; terbaik = { x: c.x, z: c.z, lantai }; }
  }
  return terbaik;
}

/** Jalur terpendek (A*) dari `dari` ke `ke`, boleh berpindah lantai lewat tangga. Titik pertama bukan posisi awal. Null kalau tak terjangkau. */
export function cariJalur(p: PetaNav, dari: TitikNav, ke: TitikNav): TitikNav[] | null {
  const N = p.w * p.h;
  const mulai = dari.lantai * N + idx(p, Math.max(0, Math.min(p.w - 1, sel(p, dari.x, p.x0))), Math.max(0, Math.min(p.h - 1, sel(p, dari.z, p.z0))));
  const tujuan = ke.lantai * N + idx(p, sel(p, ke.x, p.x0), sel(p, ke.z, p.z0));
  if (p.blok[ke.lantai][tujuan % N]) return null;
  const g = new Float64Array(N * 2).fill(Infinity), dari_ = new Int32Array(N * 2).fill(-1), tutup = new Uint8Array(N * 2);
  const heur = (n: number): number => {
    const l = n >= N ? 1 : 0, i = n % N, cx = i % p.w, cz = Math.floor(i / p.w), tx = tujuan % N % p.w, tz = Math.floor((tujuan % N) / p.w);
    const lurus = Math.hypot(cx - tx, cz - tz) * SEL_NAV;
    return l === (tujuan >= N ? 1 : 0) ? lurus : lurus + 12; // lewat tangga kira-kira 12 m
  };
  // antrean prioritas sederhana: tumpukan biner
  const tumpuk: [number, number][] = [];
  const dorong = (f: number, n: number): void => {
    tumpuk.push([f, n]); let i = tumpuk.length - 1;
    while (i > 0) { const a = (i - 1) >> 1; if ((tumpuk[a] as [number, number])[0] <= (tumpuk[i] as [number, number])[0]) break; [tumpuk[a], tumpuk[i]] = [tumpuk[i] as [number, number], tumpuk[a] as [number, number]]; i = a; }
  };
  const ambil = (): number => {
    const atas = tumpuk[0] as [number, number], akhir = tumpuk.pop() as [number, number];
    if (tumpuk.length) {
      tumpuk[0] = akhir; let i = 0;
      for (;;) {
        const a = 2 * i + 1, b = a + 1; let m = i;
        if (a < tumpuk.length && (tumpuk[a] as [number, number])[0] < (tumpuk[m] as [number, number])[0]) m = a;
        if (b < tumpuk.length && (tumpuk[b] as [number, number])[0] < (tumpuk[m] as [number, number])[0]) m = b;
        if (m === i) break;
        [tumpuk[m], tumpuk[i]] = [tumpuk[i] as [number, number], tumpuk[m] as [number, number]]; i = m;
      }
    }
    return atas[1];
  };
  g[mulai] = 0; dorong(heur(mulai), mulai);
  while (tumpuk.length) {
    const n = ambil();
    if (tutup[n]) continue;
    tutup[n] = 1;
    if (n === tujuan) break;
    const l = n >= N ? 1 : 0, i = n % N, ix = i % p.w, iz = Math.floor(i / p.w);
    const coba = (m: number, biaya: number): void => {
      if (tutup[m] || g[n]! + biaya >= g[m]!) return;
      g[m] = g[n]! + biaya; dari_[m] = n; dorong(g[m]! + heur(m), m);
    };
    for (const [dx, dz] of arah) {
      const jx = ix + dx, jz = iz + dz;
      if (jx < 0 || jz < 0 || jx >= p.w || jz >= p.h || p.blok[l][idx(p, jx, jz)]) continue;
      if (dx && dz && (p.blok[l][idx(p, ix + dx, iz)] || p.blok[l][idx(p, ix, iz + dz)])) continue; // jangan menyerempet sudut
      coba(l * N + idx(p, jx, jz), (dx && dz ? Math.SQRT2 : 1) * SEL_NAV);
    }
    if (l === 0 && i === p.bawah) coba(N + p.atas, 12);
    if (l === 1 && i === p.atas) coba(p.bawah, 12);
  }
  if (!Number.isFinite(g[tujuan] as number)) return null;
  const sel_: TitikNav[] = [];
  for (let n = tujuan; n !== mulai && n >= 0; n = dari_[n] as number) {
    const l = n >= N ? 1 : 0, i = n % N, c = tengah(p, i % p.w, Math.floor(i / p.w));
    sel_.push({ x: c.x, z: c.z, lantai: l });
  }
  sel_.reverse();
  return haluskan(p, dari, sel_, ke);
}

/** Buang titik antara yang tidak perlu (garis lurus bebas), kecuali sambungan tangga yang harus dilewati apa adanya. */
function haluskan(p: PetaNav, dari: TitikNav, titik: TitikNav[], ke: TitikNav): TitikNav[] {
  if (!titik.length) return [ke];
  const hasil: TitikNav[] = [];
  let sekarang: TitikNav = dari, i = 0;
  while (i < titik.length) {
    let j = i;
    // maju selama masih satu lantai dan garis ke titik berikutnya bebas
    while (j + 1 < titik.length && (titik[j + 1] as TitikNav).lantai === sekarang.lantai && garisBebas(p, sekarang.lantai, sekarang.x, sekarang.z, (titik[j + 1] as TitikNav).x, (titik[j + 1] as TitikNav).z)) j++;
    const t = titik[j] as TitikNav;
    hasil.push(t); sekarang = t; i = j + 1;
  }
  // titik terakhir sama dengan sel tujuan: ganti dengan tujuan sebenarnya kalau garisnya bebas
  const akhir = hasil[hasil.length - 1] as TitikNav;
  if (akhir.lantai === ke.lantai && garisBebas(p, ke.lantai, akhir.x, akhir.z, ke.x, ke.z)) hasil[hasil.length - 1] = ke;
  return hasil;
}

/* ---------- gerak ---------- */
export interface Tubuh { x: number; y: number; z: number; yaw: number; lantai: 0 | 1 }
export const KECEPATAN_NPC = 1.7;

/** Majukan `n` sepanjang `jalur` selama `dt` detik. Titik yang dicapai dibuang dari jalur. Mengembalikan true kalau jalur habis. */
export function majukan(g: Gedung, n: Tubuh, jalur: TitikNav[], dt: number): boolean {
  let sisa = KECEPATAN_NPC * dt;
  while (jalur.length && sisa > 0) {
    const t = jalur[0] as TitikNav;
    const dx = t.x - n.x, dz = t.z - n.z, d = Math.hypot(dx, dz);
    // Sambungan tangga: titik berikutnya di lantai lain; kita sudah berdiri di ujungnya, jadi cukup berjalan lurus ke sana.
    if (d <= sisa) { n.x = t.x; n.z = t.z; n.lantai = t.lantai; sisa -= d; jalur.shift(); }
    else { n.x += (dx / d) * sisa; n.z += (dz / d) * sisa; sisa = 0; }
    if (d > 1e-6) n.yaw = Math.atan2(dx, dz);
    n.y = tinggiTanah(g, n.x, n.z, n.y);
    n.lantai = lantaiDari(g, n.y);
  }
  return jalur.length === 0;
}

/* ---------- penampilan ---------- */
const WANITA = new Set(['Sari', 'Putri', 'Nadia', 'Intan', 'Maya', 'Citra', 'Lina', 'Wulan']);
const NAMA = ['Rama', 'Sari', 'Dimas', 'Putri', 'Fajar', 'Nadia', 'Bayu', 'Intan', 'Rizky', 'Maya', 'Yoga', 'Citra', 'Andre', 'Lina', 'Hendra', 'Wulan'];
const RAMBUT_GAYA: GayaRambut[] = ['jambul', 'pendek', 'cepak', 'poni', 'belah', 'jabrik', 'kuncir', 'botak'];
const BAJU_GAYA: GayaBaju[] = ['kaos', 'kaosFtl', 'tanktop', 'lenganPanjang'];
const CELANA_GAYA: GayaCelana[] = ['pendek', 'pendekGaris', 'capri', 'panjang'];

export function buatTampilan(rng: () => number, nama: string): { profil: Profil; lv: number; lemak: number; otot: number } {
  const bentuk = pilih(rng, ['kurus', 'normal', 'normal', 'gemuk'] as const);
  const lv = 1 + Math.floor(rng() * 8);
  const { lemak, otot } = BENTUK_AWAL[bentuk];
  const profil: Profil = {
    nama, kulit: pilih(rng, KULIT), rambut: pilih(rng, RAMBUT), gayaRambut: pilih(rng, RAMBUT_GAYA), baju: pilih(rng, BAJU), celana: pilih(rng, CELANA),
    sepatu: pilih(rng, SEPATU), bentuk, gayaBaju: pilih(rng, BAJU_GAYA), gayaCelana: pilih(rng, CELANA_GAYA), gayaSepatu: pilih(rng, ['sneaker', 'hightop'] as const),
    // Gender dari nama (tanpa memanggil rng lagi, supaya urutan acak NPC lain tidak bergeser); goal tidak terlihat.
    gender: WANITA.has(nama) ? 'wanita' : 'pria', goal: 'maintenance',
  };
  // Level tinggi sedikit lebih berotot dan kurus: cukup untuk tidak terlihat seperti kembar.
  return { profil, lv, lemak: Math.max(0, Math.min(1, lemak - lv * 0.015 + (rng() - 0.5) * 0.1)), otot: Math.max(0, Math.min(1, otot + lv * 0.02 + (rng() - 0.5) * 0.06)) };
}
export const namaNpc = (rng: () => number, dipakai: Set<string>): string => {
  const sisa = NAMA.filter((n) => !dipakai.has(n));
  return pilih(rng, sisa.length ? sisa : NAMA);
};

/* ---------- otak ---------- */
export type FaseNpc = 'pilih' | 'jalan' | 'pakai' | 'istirahat' | 'pergi';

export interface Npc extends Tubuh {
  id: string; nama: string; lv: number; profil: Profil; lemak: number; otot: number;
  fase: FaseNpc; jalur: TitikNav[];
  /** alat yang dituju atau dipakai; null saat berkeliling atau pergi */
  alat: string | null;
  /** sisa detik di fase ini (pakai, istirahat) */
  sisa: number;
  /** berapa kali lagi dia mau berlatih sebelum pulang */
  set: number;
  /** alat terakhir, supaya tidak mengulang yang sama berturut-turut */
  terakhir: string | null;
  /** detik sampai boleh menyapa lagi */
  jedaSapa: number;
}

export interface KonteksNpc {
  peta: PetaNav; alat: DefAlat[]; gedung: Gedung; spawn: TitikNav;
  /** Boleh dipakai NPC? Tidak sedang dipakai, diantre, atau dicadangkan. */
  bebas: (idAlat: string) => boolean;
  /** Ambil alat untuk NPC; salah kalau keduluan. */
  ambil: (n: Npc, a: DefAlat) => boolean;
  lepas: (n: Npc, a: DefAlat) => void;
  /** Saatnya pulang (pemain sungguhan bertambah). */
  pulang: boolean;
  rng: () => number;
}

export function npcBaru(id: string, nama: string, t: ReturnType<typeof buatTampilan>, spawn: TitikNav, yaw: number, rng: () => number): Npc {
  return {
    id, nama, lv: t.lv, profil: t.profil, lemak: t.lemak, otot: t.otot, x: spawn.x, y: 0, z: spawn.z, yaw, lantai: 0,
    fase: 'pilih', jalur: [], alat: null, sisa: 0, set: 2 + Math.floor(rng() * 4), terakhir: null, jedaSapa: 5 + rng() * 20,
  };
}

const jalurKe = (c: KonteksNpc, n: Npc, ke: TitikNav | null): TitikNav[] | null => (ke ? cariJalur(c.peta, { x: n.x, z: n.z, lantai: n.lantai }, ke) : null);

/** Satu langkah otak. Mengembalikan 'hapus' kalau NPC sudah sampai pintu dan boleh dihapus. */
export function pikir(n: Npc, c: KonteksNpc, dt: number): 'hapus' | null {
  n.jedaSapa = Math.max(0, n.jedaSapa - dt);
  if (n.fase === 'pakai') {
    n.sisa -= dt;
    if (n.sisa > 0) return null;
    const a = c.alat.find((x) => x.id === n.alat);
    if (a) c.lepas(n, a);
    n.terakhir = n.alat; n.alat = null; n.set -= 1;
    // Titik pakai ada di dalam alat, tempat sel peta terhalang: pindah ke sel bebas terdekat supaya bisa mencari jalur lagi.
    const keluar = titikBebasTerdekat(c.peta, n.lantai, n.x, n.z, 3);
    if (keluar) { n.x = keluar.x; n.z = keluar.z; }
    n.fase = 'istirahat'; n.sisa = 3 + c.rng() * 6;
    return null;
  }
  if (c.pulang && n.fase !== 'pergi' && !diTangga(c.gedung, n)) {
    if (n.fase === 'jalan' || n.fase === 'istirahat' || n.fase === 'pilih') { n.alat = null; mulaiPergi(n, c); }
  }
  if (n.fase === 'pergi') {
    if (majukan(c.gedung, n, n.jalur, dt)) return 'hapus';
    return null;
  }
  if (n.fase === 'istirahat') {
    if (n.jalur.length) majukan(c.gedung, n, n.jalur, dt);
    n.sisa -= dt;
    if (n.sisa <= 0) { n.jalur = []; n.fase = 'pilih'; }
    return null;
  }
  if (n.fase === 'pilih') {
    if (n.set <= 0) { mulaiPergi(n, c); return null; }
    // Sesekali berkeliling dulu, supaya tidak semua langsung antre di alat.
    if (c.rng() < 0.3) { const j = jalurKe(c, n, bebasAcak(c, n)); if (j) { n.jalur = j; n.fase = 'istirahat'; n.sisa = 3 + c.rng() * 5; return null; } }
    const calon = c.alat.filter((a) => c.bebas(a.id) && a.id !== n.terakhir);
    const a = calon.length ? (calon[Math.floor(c.rng() * calon.length)] as DefAlat) : null;
    if (!a) { n.fase = 'istirahat'; n.sisa = 2 + c.rng() * 3; return null; }
    const tp = titikPakai(c.gedung, a), lantai: 0 | 1 = a.lantai ? 1 : 0;
    const dekat = titikBebasTerdekat(c.peta, lantai, tp.x, tp.z, 2.4);
    const j = jalurKe(c, n, dekat);
    if (!j) { n.fase = 'istirahat'; n.sisa = 2 + c.rng() * 3; return null; }
    n.jalur = j; n.alat = a.id; n.fase = 'jalan';
    return null;
  }
  // jalan
  const selesai = majukan(c.gedung, n, n.jalur, dt);
  if (n.alat) {
    const a = c.alat.find((x) => x.id === n.alat) as DefAlat;
    if (!c.bebas(a.id)) { n.alat = null; n.jalur = []; n.fase = 'pilih'; return null; } // keduluan atau diantre orang
    if (selesai) {
      if (c.ambil(n, a)) {
        const tp = titikPakai(c.gedung, a);
        n.x = tp.x; n.y = tp.y; n.z = tp.z; n.yaw = tp.yaw; n.lantai = a.lantai ? 1 : 0;
        n.fase = 'pakai'; n.sisa = a.durasi * (1 + c.rng() * 0.25);
      } else { n.alat = null; n.fase = 'pilih'; }
    }
  } else if (selesai) { n.fase = 'istirahat'; n.sisa = 2 + c.rng() * 5; }
  return null;
}

/** Di tangga sel peta terhalang, jadi jalur baru tidak bisa dimulai dari sana: biarkan jalur yang berjalan selesai dulu. */
const diTangga = (g: Gedung, n: Tubuh): boolean => !g.satuLantai && n.y > 0.05 && n.y < g.tinggiLantai - 0.05 && n.x > g.tangga.x0 - 0.6 && n.x < g.tangga.x1 + 0.6;

function bebasAcak(c: KonteksNpc, n: Npc): TitikNav | null {
  const lantai = n.lantai, g = c.gedung;
  for (let i = 0; i < 8; i++) {
    const x = n.x + (c.rng() - 0.5) * 10, z = n.z + (c.rng() - 0.5) * 8;
    if (Math.abs(x) > g.hx - 1 || Math.abs(z) > g.hz - 1) continue;
    const t = titikBebasTerdekat(c.peta, lantai, x, z, 1);
    if (t) return t;
  }
  return null;
}

function mulaiPergi(n: Npc, c: KonteksNpc): void {
  n.fase = 'pergi'; n.alat = null;
  n.jalur = jalurKe(c, n, c.spawn) ?? [c.spawn];
}

/** Konteks dasar dari denah, tanpa pemakaian alat (diisi pemanggil). */
export function petaDanAlat(d: Denah): { peta: PetaNav; alat: DefAlat[]; spawn: TitikNav } {
  const peta = buatPetaNav(d);
  const spawn = titikBebasTerdekat(peta, 0, d.spawn.x, d.spawn.z, 2) ?? { x: d.spawn.x, z: d.spawn.z, lantai: 0 as const };
  return { peta, alat: alatDari(d), spawn };
}
