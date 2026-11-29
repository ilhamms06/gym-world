/**
 * Club builder: editor layout club dari atas, per lantai. Bekerja langsung pada denah mentah (JSON yang sama dengan
 * `src/data/club/*.json`), memeriksanya dengan `periksaClub` tiap ada perubahan, menyimpan draf di perangkat, dan
 * mengekspor berkas JSON yang siap dimasukkan ke repo. "Coba jalan" membuka game dengan draf ini tanpa multiplayer.
 */
import './builder.css';
import mampang from '../data/club/ftl-mampang.json';
import { JENIS_ALAT, KATALOG_ALAT } from '../data/alat';
import { css, warna, warnaValid } from '../data/palet';
import { JENIS_PERABOT, UKURAN_PERABOT } from '../data/perabot';
import { periksaClub, type HasilPeriksa } from '../sim/periksaClub';
import { KUNCI_DRAF } from './kunci';

/* ---------- keadaan ---------- */
type Mentah = Record<string, any>;
type Kategori = 'alat' | 'perabot' | 'papan' | 'lampu' | 'permukaan' | 'dinding' | 'neon' | 'npc';
interface Pilihan { k: Kategori; i: number; titik?: number }

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

let mentah: Mentah = muatDraf();
let lantai: 0 | 1 = 0;
let pilih: Pilihan | null = null;
let hasil: HasilPeriksa = periksaClub(mentah);
const riwayat: string[] = [];

function muatDraf(): Mentah {
  try { const s = localStorage.getItem(KUNCI_DRAF); if (s) return JSON.parse(s) as Mentah; } catch { /* draf rusak atau penyimpanan diblokir: mulai dari Mampang */ }
  return structuredClone(mampang) as Mentah;
}

/** Catat keadaan sebelum perubahan (untuk urungkan), lalu terapkan. */
function ubah(f: () => void, catat = true): void {
  if (catat) { riwayat.push(JSON.stringify(mentah)); if (riwayat.length > 80) riwayat.shift(); }
  f();
  segarkan();
}
function urungkan(): void {
  const s = riwayat.pop(); if (!s) return;
  mentah = JSON.parse(s) as Mentah; pilih = null; segarkan();
}
function segarkan(): void {
  hasil = periksaClub(mentah);
  try { localStorage.setItem(KUNCI_DRAF, JSON.stringify(mentah)); } catch { /* penyimpanan penuh atau diblokir: draf hanya di memori */ }
  gambar(); inspektur(); daftarPeriksa();
}

/* ---------- geometri ---------- */
const gd = () => mentah.gedung as { hx: number; hz: number; tinggiLantai: number; pintu: number; tangga: { x0: number; x1: number; z0: number; z1: number } };
const lantaiDari = (o: Mentah): 0 | 1 => (o.lantai === 1 ? 1 : 0);
const daftar = (k: Kategori): Mentah[] => ((mentah[k === 'dinding' ? 'dinding' : k] ??= []) as Mentah[]);
const warnaCss = (s: unknown, cadangan = '#888'): string => (typeof s === 'string' && warnaValid(s) ? css(warna(s)) : cadangan);
const bulat = (v: number, langkah = 0.25): number => Math.round(v / langkah) * langkah;

/** Ukuran (lebar, dalam) benda di lantai, sebelum diputar. */
function ukuranBenda(k: Kategori, o: Mentah): [number, number] {
  if (k === 'alat') { const a = KATALOG_ALAT[o.jenis as keyof typeof KATALOG_ALAT]; return a ? [a.w, a.d] : [1, 1]; }
  if (k === 'perabot') {
    if (o.jenis === 'lokerBaris') return o.sumbu === 'x' ? [o.n ?? 1, 0.7] : [1, o.n ?? 1];
    const u = (UKURAN_PERABOT as Record<string, { w: number; d: number } | null>)[o.jenis];
    if (o.jenis === 'tv' || o.jenis === 'cermin') return [o.w ?? 2, 0.15];
    return u ? [u.w, u.d] : [0.7, 0.7];
  }
  if (k === 'permukaan') return [o.w ?? 2, o.d ?? 2];
  if (k === 'papan') return [o.w ?? 2, 0.15];
  return [0.5, 0.5];
}
/** Pusat benda; lokerBaris berasal dari ujungnya, bukan dari tengah. */
function pusat(k: Kategori, o: Mentah): [number, number] {
  if (k === 'perabot' && o.jenis === 'lokerBaris') { const n = o.n ?? 1; return o.sumbu === 'x' ? [o.x + n / 2 - 0.5, o.z] : [o.x, o.z + n / 2 - 0.5]; }
  if (k === 'dinding') return [(o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2];
  if (k === 'neon') { const t = o.titik as { x: number; z: number }[]; return [t.reduce((a, p) => a + p.x, 0) / t.length, t.reduce((a, p) => a + p.z, 0) / t.length]; }
  if (k === 'npc') return [o.x, o.z];
  return [o.x, o.z];
}
const sudut = (k: Kategori, o: Mentah): number => (k === 'papan' ? -(o.rotY ?? 0) : k === 'perabot' && o.jenis === 'lokerBaris' ? 0 : (o.rot ?? 0));

/* ---------- kanvas ---------- */
const kanvas = $<HTMLCanvasElement>('peta');
const c = kanvas.getContext('2d') as CanvasRenderingContext2D;
let skala = 20, ox = 0, oz = 0;
const keLayar = (x: number, z: number): [number, number] => [ox + x * skala, oz + z * skala];
const keDunia = (px: number, pz: number): [number, number] => [(px - ox) / skala, (pz - oz) / skala];

function ukurKanvas(): void {
  const r = kanvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  kanvas.width = r.width * dpr; kanvas.height = r.height * dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const { hx, hz } = gd();
  skala = Math.min((r.width - 60) / (hx * 2), (r.height - 60) / (hz * 2));
  ox = r.width / 2; oz = r.height / 2;
  gambar();
}

/** Semua benda yang tampil di lantai ini, urut gambar (yang belakangan di atas, dan dipilih lebih dulu saat diklik). */
function benda(): { k: Kategori; i: number; o: Mentah }[] {
  const urut: Kategori[] = ['permukaan', 'dinding', 'perabot', 'alat', 'papan', 'lampu', 'neon', 'npc'];
  const r: { k: Kategori; i: number; o: Mentah }[] = [];
  for (const k of urut) daftar(k).forEach((o, i) => { if (k === 'npc' ? lantai === 0 : lantaiDari(o) === lantai) r.push({ k, i, o }); });
  return r;
}

function kotakPutar(x: number, z: number, w: number, d: number, rot: number, isi: string, garis: string, tebal = 1.5): void {
  const [px, pz] = keLayar(x, z);
  c.save(); c.translate(px, pz); c.rotate(-rot);
  c.fillStyle = isi; c.strokeStyle = garis; c.lineWidth = tebal;
  c.fillRect((-w / 2) * skala, (-d / 2) * skala, w * skala, d * skala);
  c.strokeRect((-w / 2) * skala, (-d / 2) * skala, w * skala, d * skala);
  c.restore();
}

function gambar(): void {
  const r = kanvas.getBoundingClientRect();
  c.clearRect(0, 0, r.width, r.height);
  const { hx, hz, pintu, tangga: T } = gd();
  const gelap = lantai === 1;
  // lantai dan kisi 1 m
  const [ax, az] = keLayar(-hx, -hz);
  c.fillStyle = gelap ? '#2a2d36' : '#d9dbe2'; c.fillRect(ax, az, hx * 2 * skala, hz * 2 * skala);
  c.strokeStyle = gelap ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.07)'; c.lineWidth = 1;
  for (let x = -hx; x <= hx; x++) { const [p] = keLayar(x, 0); c.beginPath(); c.moveTo(p, az); c.lineTo(p, az + hz * 2 * skala); c.stroke(); }
  for (let z = -hz; z <= hz; z++) { const [, p] = keLayar(0, z); c.beginPath(); c.moveTo(ax, p); c.lineTo(ax + hx * 2 * skala, p); c.stroke(); }

  const galatAlat = new Set(hasil.galat.map((g) => /^alat (\S+)/.exec(g)?.[1]).filter(Boolean));
  const idAlat = new Map<number, string>();
  { const hit = new Map<string, number>(); daftar('alat').forEach((a, i) => { const n = (hit.get(a.jenis) ?? 0) + 1; hit.set(a.jenis, n); idAlat.set(i, `${a.jenis}${n}`); }); }

  for (const { k, i, o } of benda()) {
    const dipilih = pilih?.k === k && pilih.i === i;
    const sorot = dipilih ? '#ffb020' : '';
    if (k === 'permukaan') {
      const isi = o.jenis === 'ubin' ? warnaCss(o.a) : o.jenis === 'karpet' ? warnaCss(o.a) : o.jenis === 'polos' ? warnaCss(o.warna) : 'transparent';
      c.globalAlpha = o.jenis === 'cahaya' ? 0.25 : 0.85;
      kotakPutar(o.x, o.z, o.w, o.d, o.jenis === 'cahaya' ? o.rot ?? 0 : 0, o.jenis === 'cahaya' ? '#ffe9a0' : isi, sorot || (o.jenis === 'zona' ? warnaCss(o.warna) : 'rgba(0,0,0,.25)'), o.jenis === 'zona' ? 3 : 1);
      c.globalAlpha = 1;
    } else if (k === 'dinding') {
      const [x0, z0] = keLayar(o.x0, o.z0), [x1, z1] = keLayar(o.x1, o.z1);
      c.strokeStyle = sorot || (gelap ? '#c9ccd6' : '#3a3f52'); c.lineWidth = Math.max(3, 0.3 * skala); c.lineCap = 'round';
      c.beginPath(); c.moveTo(x0, z0); c.lineTo(x1, z1); c.stroke();
    } else if (k === 'alat' || k === 'perabot') {
      const [w, d] = ukuranBenda(k, o), [px, pz] = pusat(k, o), rot = sudut(k, o);
      const salah = k === 'alat' && galatAlat.has(idAlat.get(i) ?? '');
      kotakPutar(px, pz, w, d, rot, k === 'alat' ? '#1c1f27' : warnaCss(o.warna, '#8d7a66'), sorot || (salah ? '#ff3b4f' : k === 'alat' ? '#5fb4ff' : 'rgba(0,0,0,.5)'), salah || dipilih ? 3 : 1.5);
      if (k === 'alat') { // panah arah hadap pemakai (+Z lokal)
        const [sx, sz] = keLayar(px, pz), arah = rot;
        c.strokeStyle = '#5fb4ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, sz); c.lineTo(sx + Math.sin(arah) * d * 0.45 * skala, sz + Math.cos(arah) * d * 0.45 * skala); c.stroke();
      }
      label(px, pz, k === 'alat' ? (idAlat.get(i) ?? o.jenis) : o.jenis, k === 'alat' ? '#cfe4ff' : '#1b1d24');
    } else if (k === 'papan') {
      const rot = -(o.rotY ?? 0), w = o.w ?? 2;
      const [x0, z0] = keLayar(o.x - (Math.cos(rot) * w) / 2, o.z + (Math.sin(rot) * w) / 2), [x1, z1] = keLayar(o.x + (Math.cos(rot) * w) / 2, o.z - (Math.sin(rot) * w) / 2);
      c.strokeStyle = sorot || (o.gaya === 'neon' ? warnaCss(o.tulis, '#66e6ff') : '#f5a524'); c.lineWidth = 5; c.lineCap = 'butt';
      c.beginPath(); c.moveTo(x0, z0); c.lineTo(x1, z1); c.stroke();
      label(o.x, o.z, String(o.teks).split('\n')[0]?.slice(0, 18) ?? '', gelap ? '#fff' : '#1b1d24', -10);
    } else if (k === 'lampu') {
      const [px, pz] = keLayar(o.x, o.z);
      c.fillStyle = warnaCss(o.warna, '#ffe7c4'); c.strokeStyle = sorot || '#000'; c.lineWidth = dipilih ? 3 : 1;
      c.beginPath(); c.arc(px, pz, 7, 0, Math.PI * 2); c.fill(); c.stroke();
    } else if (k === 'neon') {
      const t = o.titik as { x: number; z: number }[];
      c.strokeStyle = warnaCss(o.warna, '#3fc8ff'); c.lineWidth = dipilih ? 5 : 3; c.lineJoin = 'round';
      c.beginPath(); kurva(t, !!o.tertutup).forEach(([x, z], j) => { const [px, pz] = keLayar(x, z); if (j) c.lineTo(px, pz); else c.moveTo(px, pz); }); c.stroke();
      if (dipilih) t.forEach((p, j) => { const [px, pz] = keLayar(p.x, p.z); c.fillStyle = pilih?.titik === j ? '#ffb020' : '#fff'; c.beginPath(); c.arc(px, pz, 6, 0, Math.PI * 2); c.fill(); });
    } else if (k === 'npc') {
      const [px, pz] = keLayar(o.x, o.z);
      c.fillStyle = '#3fd68c'; c.strokeStyle = sorot || '#0b5a30'; c.lineWidth = dipilih ? 3 : 1.5;
      c.beginPath(); c.arc(px, pz, 8, 0, Math.PI * 2); c.fill(); c.stroke();
      label(o.x, o.z, o.nama, '#1b1d24', -14);
    }
  }

  // tangga, dinding luar, pintu, gerbang, titik lahir
  kotakPutar((T.x0 + T.x1) / 2, (T.z0 + T.z1) / 2, T.x1 - T.x0, T.z1 - T.z0, 0, 'rgba(120,130,160,.35)', '#8891ad');
  label((T.x0 + T.x1) / 2, (T.z0 + T.z1) / 2, lantai === 0 ? 'tangga naik →' : 'lubang tangga', gelap ? '#fff' : '#1b1d24');
  c.strokeStyle = gelap ? '#e4e6ee' : '#1b2352'; c.lineWidth = 5;
  c.strokeRect(ax, az, hx * 2 * skala, hz * 2 * skala);
  if (lantai === 0) {
    const [p0, pz] = keLayar(-pintu, hz), [p1] = keLayar(pintu, hz);
    c.strokeStyle = '#d9dbe2'; c.lineWidth = 7; c.beginPath(); c.moveTo(p0, pz); c.lineTo(p1, pz); c.stroke();
    label(0, hz + 0.6, 'pintu', '#1b1d24');
    const g = mentah.gerbang;
    if (g) {
      c.strokeStyle = '#3a3f52'; c.lineWidth = Math.max(3, 0.3 * skala);
      for (const [a, b] of [[-hx, g.sekatKiri], [g.sekatKanan, hx]]) { const [q0, qz] = keLayar(a, g.z), [q1] = keLayar(b, g.z); c.beginPath(); c.moveTo(q0, qz); c.lineTo(q1, qz); c.stroke(); }
      const [kx, kz] = keLayar(g.kios.x, g.kios.z); c.fillStyle = '#66ffcc'; c.beginPath(); c.arc(kx, kz, 5, 0, Math.PI * 2); c.fill();
      label(0, g.z - 0.5, 'gate Face ID', '#1b1d24');
    }
    const s = mentah.spawn, [sx, sz] = keLayar(s.x, s.z);
    c.fillStyle = '#ff5a2e'; c.beginPath(); c.moveTo(sx, sz - 8); c.lineTo(sx - 7, sz + 6); c.lineTo(sx + 7, sz + 6); c.closePath(); c.fill();
    label(s.x, s.z + 0.9, 'lahir', '#1b1d24');
  }
}

/** Kurva Catmull-Rom seragam melewati titik-titik, sama dengan yang dipakai game (`CatmullRomCurve3`, tegangan 0,5), supaya bentuk di peta cocok. */
function kurva(t: { x: number; z: number }[], tutup: boolean): [number, number][] {
  const n = t.length, hasil: [number, number][] = [];
  const ambilT = (i: number) => (tutup ? t[((i % n) + n) % n] : t[Math.max(0, Math.min(n - 1, i))]) as { x: number; z: number };
  const ruas = tutup ? n : n - 1;
  for (let i = 0; i < ruas; i++) {
    const p0 = ambilT(i - 1), p1 = ambilT(i), p2 = ambilT(i + 1), p3 = ambilT(i + 2);
    for (let k = 0; k < 12; k++) {
      const u = k / 12, u2 = u * u, u3 = u2 * u;
      const f = (a: number, b: number, c2: number, d: number) => 0.5 * (2 * b + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u2 + (-a + 3 * b - 3 * c2 + d) * u3);
      hasil.push([f(p0.x, p1.x, p2.x, p3.x), f(p0.z, p1.z, p2.z, p3.z)]);
    }
  }
  const akhir = tutup ? t[0] : t[n - 1];
  if (akhir) hasil.push([akhir.x, akhir.z]);
  return hasil;
}

function label(x: number, z: number, teks: string, warnaTeks: string, dy = 4): void {
  if (skala < 12 || !teks) return;
  const [px, pz] = keLayar(x, z);
  c.font = '600 11px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillStyle = warnaTeks; c.fillText(teks, px, pz + dy);
}

/* ---------- klik dan seret ---------- */
function kena(px: number, pz: number): Pilihan | null {
  const [wx, wz] = keDunia(px, pz);
  const semua = benda();
  // titik neon yang sedang dipilih didahulukan, supaya bisa diseret satu per satu
  if (pilih?.k === 'neon') {
    const t = daftar('neon')[pilih.i]?.titik as { x: number; z: number }[] | undefined;
    const j = t?.findIndex((p) => Math.hypot(p.x - wx, p.z - wz) * skala < 9) ?? -1;
    if (j >= 0) return { k: 'neon', i: pilih.i, titik: j };
  }
  for (let n = semua.length - 1; n >= 0; n--) {
    const { k, i, o } = semua[n] as { k: Kategori; i: number; o: Mentah };
    if (k === 'lampu' || k === 'npc') { if (Math.hypot(o.x - wx, o.z - wz) * skala < 10) return { k, i }; continue; }
    if (k === 'dinding' || k === 'neon') {
      const t: { x: number; z: number }[] = k === 'dinding' ? [{ x: o.x0, z: o.z0 }, { x: o.x1, z: o.z1 }] : o.titik;
      for (let j = 0; j + 1 < t.length + (k === 'neon' && o.tertutup ? 1 : 0); j++) {
        const a = t[j] as { x: number; z: number }, b = t[(j + 1) % t.length] as { x: number; z: number };
        if (jarakGaris(wx, wz, a, b) < 0.35) return { k, i };
      }
      continue;
    }
    const [w, d] = ukuranBenda(k, o), [cx, cz] = pusat(k, o), rot = sudut(k, o);
    const dx = wx - cx, dz = wz - cz, lx = dx * Math.cos(rot) - dz * Math.sin(rot), lz = dx * Math.sin(rot) + dz * Math.cos(rot);
    if (Math.abs(lx) <= Math.max(w, 0.4) / 2 && Math.abs(lz) <= Math.max(d, 0.4) / 2) return { k, i };
  }
  return null;
}
function jarakGaris(x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const vx = b.x - a.x, vz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * vx + (z - a.z) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(x - (a.x + vx * t), z - (a.z + vz * t));
}

/** Geser benda terpilih sejauh (dx, dz). */
function geser(p: Pilihan, dx: number, dz: number): void {
  const o = daftar(p.k)[p.i]; if (!o) return;
  if (p.k === 'dinding') { o.x0 += dx; o.x1 += dx; o.z0 += dz; o.z1 += dz; }
  else if (p.k === 'neon') { const t = o.titik as { x: number; z: number }[]; for (const q of p.titik !== undefined ? [t[p.titik] as { x: number; z: number }] : t) { q.x += dx; q.z += dz; } }
  else if (p.k === 'npc') { o.x += dx; o.z += dz; if (o.titik) { o.titik.x += dx; o.titik.z += dz; } }
  else { o.x += dx; o.z += dz; }
}
function rapikan(o: Mentah): void {
  for (const k of ['x', 'z', 'x0', 'z0', 'x1', 'z1']) if (typeof o[k] === 'number') o[k] = Math.round(o[k] * 1000) / 1000;
}

let seret: { awal: [number, number]; asal: [number, number]; sudah: boolean } | null = null;
kanvas.addEventListener('pointerdown', (e) => {
  const p = kena(e.offsetX, e.offsetY);
  pilih = p; gambar(); inspektur();
  if (!p) return;
  const o = daftar(p.k)[p.i] as Mentah;
  const asal: [number, number] = p.k === 'neon' && p.titik !== undefined ? [o.titik[p.titik].x, o.titik[p.titik].z] : pusat(p.k, o);
  seret = { awal: keDunia(e.offsetX, e.offsetY), asal, sudah: false };
  kanvas.setPointerCapture(e.pointerId);
});
kanvas.addEventListener('pointermove', (e) => {
  if (!seret || !pilih) return;
  const [wx, wz] = keDunia(e.offsetX, e.offsetY);
  const langkah = e.altKey ? 0.05 : 0.25;
  const tx = bulat(seret.asal[0] + wx - seret.awal[0], langkah), tz = bulat(seret.asal[1] + wz - seret.awal[1], langkah);
  const o = daftar(pilih.k)[pilih.i] as Mentah;
  const kini: [number, number] = pilih.k === 'neon' && pilih.titik !== undefined ? [o.titik[pilih.titik].x, o.titik[pilih.titik].z] : pusat(pilih.k, o);
  if (tx === kini[0] && tz === kini[1]) return;
  if (!seret.sudah) { riwayat.push(JSON.stringify(mentah)); seret.sudah = true; }
  geser(pilih, tx - kini[0], tz - kini[1]); rapikan(o);
  if (pilih.k === 'neon') for (const q of o.titik) rapikan(q);
  gambar();
});
kanvas.addEventListener('pointerup', () => { if (seret?.sudah) segarkan(); seret = null; });

/* ---------- papan ketik ---------- */
window.addEventListener('keydown', (e) => {
  const t = e.target as HTMLElement;
  if (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT') return;
  const mod = e.metaKey || e.ctrlKey;
  if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); urungkan(); return; }
  if (e.key === '1' || e.key === '2') { gantiLantai(e.key === '2' ? 1 : 0); return; }
  if (!pilih) return;
  const p = pilih, o = daftar(p.k)[p.i] as Mentah;
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault();
    if (p.k === 'neon' && p.titik !== undefined && o.titik.length > 2) ubah(() => { o.titik.splice(p.titik, 1); pilih = { k: 'neon', i: p.i }; });
    else ubah(() => { daftar(p.k).splice(p.i, 1); pilih = null; });
  } else if (mod && e.key.toLowerCase() === 'd') {
    e.preventDefault();
    ubah(() => { const salin = structuredClone(o); daftar(p.k).push(salin); const q = { k: p.k, i: daftar(p.k).length - 1 }; geser(q, 1, 1); pilih = q; });
  } else if (e.key.toLowerCase() === 'r' && p.k !== 'dinding' && p.k !== 'neon' && p.k !== 'lampu') {
    const d = (e.shiftKey ? 15 : 90) * (Math.PI / 180);
    ubah(() => {
      const kunci = p.k === 'papan' || p.k === 'npc' ? (p.k === 'npc' ? 'yaw' : 'rotY') : 'rot';
      o[kunci] = Math.round((((o[kunci] ?? 0) + d) % (Math.PI * 2)) * 10000) / 10000;
    });
  } else if (e.key.startsWith('Arrow')) {
    e.preventDefault();
    const s = e.shiftKey ? 1 : 0.25, dx = e.key === 'ArrowLeft' ? -s : e.key === 'ArrowRight' ? s : 0, dz = e.key === 'ArrowUp' ? -s : e.key === 'ArrowDown' ? s : 0;
    ubah(() => { geser(p, dx, dz); rapikan(o); });
  } else if (e.key === 'Escape') { pilih = null; gambar(); inspektur(); }
});

/* ---------- palet ---------- */
function bawaan(k: Kategori, jenis: string): Mentah {
  const x = 0, z = 0, H = gd().tinggiLantai;
  switch (k) {
    case 'alat': return { jenis, x, z, rot: 0, lantai };
    case 'perabot': {
      const p: Mentah = { jenis, x, z, rot: 0, lantai };
      if (jenis === 'lokerBaris') Object.assign(p, { n: 4, sumbu: 'x' });
      if (jenis === 'tv') Object.assign(p, { w: 2.4, h: 1.3, y: 1.8 });
      if (jenis === 'cermin') Object.assign(p, { w: 4, h: 2.2, y: 1.6 });
      if (jenis === 'kristal') Object.assign(p, { y: lantai ? H - 0.1 : H * 2 - 0.4, h: 2.6, w: 1.2 });
      return p;
    }
    case 'papan': return { teks: 'TEKS', gaya: jenis, lantai, x, z, y: 2.2, rotY: 0, w: 2.4, h: 0.6, latar: '#10153A', tulis: jenis === 'neon' ? '#3FC8FF' : '#FFFFFF', px: 40 };
    case 'lampu': return { x, z, y: 3, kuat: 18, warna: '#FFE7C4', lantai };
    case 'permukaan':
      if (jenis === 'ubin') return { jenis, lantai, x, z, w: 6, d: 6, a: '#5C5E6B', b: '#535563', garis: '#44465A', petak: 1.5 };
      if (jenis === 'karpet') return { jenis, lantai, x, z, w: 6, d: 6, a: '#5E5A6C', b: '#8E8A9E' };
      if (jenis === 'zona') return { jenis, lantai, x, z, w: 8, d: 6, warna: 'jingga' };
      return { jenis: 'polos', lantai, x, z, w: 4, d: 4, warna: '#5C5E6B' };
    case 'dinding': return { jenis: 'sekat', lantai, x0: -1.5, z0: 0, x1: 1.5, z1: 0, tinggi: 2.4 };
    case 'neon': return { lantai, warna: '#3FC8FF', y: lantai ? H - 0.25 : H - 0.5, tebal: 0.05, tertutup: false, titik: [{ x: -2, z: 0 }, { x: 0, z: -1 }, { x: 2, z: 0 }] };
    default: return {};
  }
}
function tambah(k: Kategori, jenis = ''): void {
  ubah(() => { daftar(k).push(bawaan(k, jenis)); pilih = { k, i: daftar(k).length - 1 }; });
}
function pasangPalet(): void {
  const el = $('palet');
  const grup = (judul: string, tombol: [string, () => void][]): void => {
    const g = document.createElement('section');
    const h = document.createElement('h3'); h.textContent = judul; g.append(h);
    const w = document.createElement('div'); w.className = 'tombolan';
    for (const [teks, f] of tombol) { const b = document.createElement('button'); b.textContent = teks; b.onclick = f; w.append(b); }
    g.append(w); el.append(g);
  };
  grup('Alat', JENIS_ALAT.map((j) => [KATALOG_ALAT[j].nama, () => tambah('alat', j)]));
  grup('Perabot', JENIS_PERABOT.map((j) => [j, () => tambah('perabot', j)]));
  grup('Dinding & lantai', [['Sekat', () => tambah('dinding')], ['Ubin', () => tambah('permukaan', 'ubin')], ['Karpet', () => tambah('permukaan', 'karpet')], ['Polos', () => tambah('permukaan', 'polos')], ['Garis zona', () => tambah('permukaan', 'zona')]]);
  grup('Papan & cahaya', [['Papan', () => tambah('papan', 'tanda')], ['Papan neon', () => tambah('papan', 'neon')], ['Papan LED', () => tambah('papan', 'led')], ['Lampu', () => tambah('lampu')], ['Garis neon', () => tambah('neon')]]);
}

/* ---------- inspektur ---------- */
const PILIHAN: Record<string, readonly string[]> = {
  'alat.jenis': JENIS_ALAT, 'perabot.jenis': JENIS_PERABOT, 'papan.gaya': ['spanduk', 'tanda', 'led', 'mural', 'poster', 'neon'],
  'perabot.sumbu': ['x', 'z'], 'dinding.jenis': ['sekat', 'kaca'],
};
function inspektur(): void {
  const el = $('inspektur'); el.replaceChildren();
  const h = document.createElement('h3');
  if (!pilih) {
    h.textContent = 'Club'; el.append(h);
    const info: [string, string, 'teks' | 'angka'][] = [['id', 'id', 'teks'], ['nama', 'nama', 'teks'], ['tag', 'tag', 'teks'], ['deskripsi', 'deskripsi', 'teks'], ['gedung.hx', 'setengah lebar (m)', 'angka'], ['gedung.hz', 'setengah dalam (m)', 'angka'], ['gedung.tinggiLantai', 'tinggi lantai (m)', 'angka'], ['gedung.pintu', 'setengah lebar pintu (m)', 'angka'], ['spawn.x', 'lahir x', 'angka'], ['spawn.z', 'lahir z', 'angka']];
    for (const [jalur, nama, jenis] of info) el.append(isian(nama, ambil(mentah, jalur), jenis, (v) => ubah(() => taruh(mentah, jalur, v))));
    const p = document.createElement('p'); p.className = 'catatan';
    p.textContent = 'Klik benda di peta untuk mengubahnya. Plafon, gaya dinding, fasad, NPC, dan gerbang diubah lewat Edit JSON.';
    el.append(p);
    return;
  }
  const o = daftar(pilih.k)[pilih.i] as Mentah;
  h.textContent = `${pilih.k}${o.jenis ? `: ${o.jenis}` : ''}`; el.append(h);
  for (const [kunci, v] of Object.entries(o)) {
    if (kunci === 'titik' && Array.isArray(v)) {
      const b = document.createElement('div'); b.className = 'baris';
      const t = document.createElement('span'); t.textContent = `${v.length} titik (seret titiknya di peta)`;
      const tambahT = document.createElement('button'); tambahT.textContent = '+ titik';
      tambahT.onclick = () => ubah(() => { const ak = v[v.length - 1]; v.push({ x: ak.x + 1, z: ak.z }); });
      b.append(t, tambahT); el.append(b); continue;
    }
    if (typeof v === 'object' && v !== null) continue;
    const opsi = PILIHAN[`${pilih.k}.${kunci}`];
    if (opsi) el.append(pilihan(kunci, String(v), opsi, (nv) => ubah(() => { o[kunci] = nv; })));
    else if (typeof v === 'boolean') el.append(isian(kunci, v, 'centang', (nv) => ubah(() => { o[kunci] = nv; })));
    else el.append(isian(kunci, v, typeof v === 'number' ? 'angka' : 'teks', (nv) => ubah(() => { o[kunci] = nv; })));
  }
  const hapus = document.createElement('button'); hapus.className = 'bahaya'; hapus.textContent = 'Hapus';
  const p = pilih;
  hapus.onclick = () => ubah(() => { daftar(p.k).splice(p.i, 1); pilih = null; });
  el.append(hapus);
}
function ambil(o: Mentah, jalur: string): unknown { return jalur.split('.').reduce<any>((a, k) => a?.[k], o); }
function taruh(o: Mentah, jalur: string, v: unknown): void { const k = jalur.split('.'); const akhir = k.pop() as string; (k.reduce<any>((a, x) => a[x], o))[akhir] = v; }

function isian(nama: string, nilai: unknown, jenis: 'teks' | 'angka' | 'centang', ganti: (v: any) => void): HTMLElement {
  const b = document.createElement('label'); b.className = 'baris';
  const t = document.createElement('span'); t.textContent = nama;
  const i = document.createElement(nama === 'teks' || nama === 'deskripsi' ? 'textarea' : 'input') as HTMLInputElement;
  if (jenis === 'centang') { i.type = 'checkbox'; i.checked = !!nilai; i.onchange = () => ganti(i.checked); }
  else if (jenis === 'angka') { i.type = 'number'; i.step = '0.05'; i.value = String(nilai); i.onchange = () => { const n = Number(i.value); if (Number.isFinite(n)) ganti(n); }; }
  else {
    i.value = String(nilai ?? '');
    i.onchange = () => ganti(i.value);
    // isian warna: kotak contoh warna di samping teksnya
    if (typeof nilai === 'string' && warnaValid(nilai)) { const w = document.createElement('i'); w.className = 'contoh'; w.style.background = warnaCss(nilai); b.append(t, w, i); return b; }
  }
  b.append(t, i);
  return b;
}
function pilihan(nama: string, nilai: string, opsi: readonly string[], ganti: (v: string) => void): HTMLElement {
  const b = document.createElement('label'); b.className = 'baris';
  const t = document.createElement('span'); t.textContent = nama;
  const s = document.createElement('select');
  for (const o of opsi) { const op = document.createElement('option'); op.value = op.textContent = o; op.selected = o === nilai; s.append(op); }
  s.onchange = () => ganti(s.value);
  b.append(t, s); return b;
}

/* ---------- daftar pemeriksaan ---------- */
function daftarPeriksa(): void {
  const el = $('periksa'); el.replaceChildren();
  const s = $('status');
  s.className = `status ${hasil.galat.length ? 'buruk' : 'baik'}`;
  s.textContent = hasil.galat.length ? `${hasil.galat.length} masalah` : 'Siap dipakai';
  const h = document.createElement('h3'); h.textContent = 'Pemeriksaan'; el.append(h);
  if (!hasil.galat.length && !hasil.peringatan.length) { const p = document.createElement('p'); p.className = 'catatan'; p.textContent = 'Tidak ada masalah. Semua alat bisa dicapai dari pintu.'; el.append(p); }
  for (const [kelas, isi] of [['galat', hasil.galat], ['peringatan', hasil.peringatan]] as const) for (const g of isi) {
    const p = document.createElement('p'); p.className = kelas; p.textContent = g; el.append(p);
  }
}

/* ---------- tombol atas ---------- */
function gantiLantai(l: 0 | 1): void { lantai = l; $<HTMLSelectElement>('lantai').value = String(l); pilih = null; gambar(); inspektur(); }
$<HTMLSelectElement>('lantai').onchange = (e) => gantiLantai((e.target as HTMLSelectElement).value === '1' ? 1 : 0);
$('urung').onclick = urungkan;
$('ekspor').onclick = () => {
  const blob = new Blob([`${JSON.stringify(mentah, null, 1)}\n`], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${mentah.id || 'club'}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('impor').onclick = () => $<HTMLInputElement>('berkas').click();
$<HTMLInputElement>('berkas').onchange = async (e) => {
  const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return;
  try { const baru = JSON.parse(await f.text()) as Mentah; ubah(() => { mentah = baru; pilih = null; }); }
  catch { alert('Berkas bukan JSON yang valid.'); }
  (e.target as HTMLInputElement).value = '';
};
$('baru').onclick = () => dialog('Club baru', [
  ['Salin FTL Mampang', () => ubah(() => { mentah = structuredClone(mampang) as Mentah; mentah.id = 'club-baru'; mentah.nama = 'Club Baru'; pilih = null; })],
  ['Gedung kosong', () => ubah(() => { mentah = kosong(); pilih = null; })],
]);
$('mentah').onclick = () => {
  const d = $<HTMLDialogElement>('dialog'); d.replaceChildren();
  const h = document.createElement('h3'); h.textContent = 'Edit JSON';
  const t = document.createElement('textarea'); t.className = 'json'; t.value = JSON.stringify(mentah, null, 1);
  const ok = document.createElement('button'); ok.className = 'utama'; ok.textContent = 'Terapkan';
  const batal = document.createElement('button'); batal.textContent = 'Batal';
  ok.onclick = () => { try { const baru = JSON.parse(t.value) as Mentah; ubah(() => { mentah = baru; pilih = null; }); d.close(); } catch (err) { alert(`JSON tidak valid: ${(err as Error).message}`); } };
  batal.onclick = () => d.close();
  d.append(h, t, ok, batal); d.showModal();
};
$('coba').onclick = () => {
  if (hasil.galat.length && !confirm(`Masih ada ${hasil.galat.length} masalah. Tetap coba? Game akan menolak denah yang tidak lolos skema.`)) return;
  window.open('./?coba=1', '_blank');
};

function dialog(judul: string, pilihanTombol: [string, () => void][]): void {
  const d = $<HTMLDialogElement>('dialog'); d.replaceChildren();
  const h = document.createElement('h3'); h.textContent = judul; d.append(h);
  for (const [teks, f] of pilihanTombol) { const b = document.createElement('button'); b.textContent = teks; b.onclick = () => { f(); d.close(); }; d.append(b); }
  const batal = document.createElement('button'); batal.textContent = 'Batal'; batal.onclick = () => d.close(); d.append(batal);
  d.showModal();
}

/** Gedung kosong 24 x 18 m dua lantai: hanya yang wajib ada supaya lolos skema (gerbang, titik lahir, satu FO). */
function kosong(): Mentah {
  const fo = structuredClone((mampang as Mentah).npc[0]);
  Object.assign(fo, { x: -6, z: 5, titik: { x: -6, z: 7 } });
  return {
    versi: 1, id: 'club-baru', nama: 'Club Baru', tag: '2 lantai', warna: '#2fb5a8', deskripsi: 'Club baru.',
    gedung: { hx: 12, hz: 9, tinggiLantai: 3.8, pintu: 2.5, tangga: { x0: -4, x1: 6, z0: -9, z1: -6 } },
    spawn: { x: 0, z: 7, yaw: Math.PI },
    lantaiAtas: { a: 'karet', b: 'karetTerang', garis: 'karetGelap', petak: 1.5 },
    permukaan: [], dinding: [],
    gerbang: { z: 3, setengah: 0.8, sekatKiri: -1.2, sekatKanan: 1.2, kios: { x: 1.8, z: 4, radius: 2.6 } },
    perabot: [], alat: [], papan: [], lampu: [{ x: 0, z: 4, y: 3, kuat: 18, warna: '#FFE7C4', lantai: 0 }, { x: 0, z: 0, y: 3, kuat: 18, warna: '#CFE4FF', lantai: 1 }],
    npc: [fo], neon: [], plafon: [], gayaDinding: [],
  };
}

/* ---------- mulai ---------- */
pasangPalet();
window.addEventListener('resize', ukurKanvas);
ukurKanvas();
segarkan();
