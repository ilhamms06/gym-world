/**
 * Denah club: satu berkas data menggambarkan gedung, perabot, alat, NPC, dan gerbang. Murni (tanpa three/DOM),
 * jadi klien, server, dan uji memakai bentuk dan aturan tabrakan yang sama.
 * Koordinat dalam meter, asal di tengah gedung, depan (pintu) = +Z.
 */
import { z } from 'zod';
import { JENIS_ALAT, KATALOG_ALAT, type DefAlat } from '../data/alat';
import { warna, warnaValid } from '../data/palet';
import { JENIS_PERABOT, UKURAN_PERABOT } from '../data/perabot';
import type { Tabrak } from './tabrak';
import { GAYA_BAJU_ID, GAYA_CELANA_ID, GAYA_RAMBUT_ID, GAYA_SEPATU_ID, GENDER_ID, GOAL_ID } from './profil';

export const VERSI_DENAH = 1;

const Angka = z.number().finite();
const Positif = Angka.positive();
const Lantai = z.union([z.literal(0), z.literal(1)]);
/** Nama palet atau '#RRGGBB'; hasil parse berupa angka. */
const Warna = z.string().refine(warnaValid, 'warna harus nama palet atau #RRGGBB').transform(warna);
const Titik = z.object({ x: Angka, z: Angka });

const Profil = z.object({
  nama: z.string(), kulit: Warna, rambut: Warna, gayaRambut: z.enum(GAYA_RAMBUT_ID),
  baju: Warna, celana: Warna, sepatu: Warna.prefault('#F5F1E8'), bentuk: z.enum(['kurus', 'normal', 'gemuk']),
  gayaBaju: z.enum(GAYA_BAJU_ID).default('kaos'),
  gayaCelana: z.enum(GAYA_CELANA_ID).default('pendek'),
  gayaSepatu: z.enum(GAYA_SEPATU_ID).default('sneaker'),
  gender: z.enum(GENDER_ID).default('pria'),
  goal: z.enum(GOAL_ID).default('maintenance'),
});

const Tangga = z.object({ x0: Angka, x1: Angka, z0: Angka, z1: Angka, balik: z.boolean().default(false) });

const Permukaan = z.discriminatedUnion('jenis', [
  z.object({ jenis: z.literal('ubin'), lantai: Lantai.default(0), x: Angka, z: Angka, w: Positif, d: Positif, a: Warna, b: Warna, garis: Warna, petak: Positif }),
  z.object({ jenis: z.literal('polos'), lantai: Lantai.default(0), x: Angka, z: Angka, w: Positif, d: Positif, warna: Warna }),
  /** garis persegi panjang berwarna di lantai (batas zona latihan) */
  z.object({ jenis: z.literal('zona'), lantai: Lantai.default(1), x: Angka, z: Angka, w: Positif, d: Positif, warna: Warna }),
  /** bercak sinar matahari dari jendela; `rot` memiringkannya */
  z.object({ jenis: z.literal('cahaya'), lantai: Lantai.default(0), x: Angka, z: Angka, w: Positif, d: Positif, rot: Angka.default(0) }),
  /** karpet berbintik (lounge FTL Mampang): dua warna yang dicampur acak */
  z.object({ jenis: z.literal('karpet'), lantai: Lantai.default(0), x: Angka, z: Angka, w: Positif, d: Positif, a: Warna, b: Warna }),
  /** lempeng lantai zona bersudut bulat (Pebble Studio): karet berbintik, kayu ek, atau rumput sage */
  z.object({ jenis: z.literal('inlay'), lantai: Lantai.default(0), x: Angka, z: Angka, w: Positif, d: Positif, r: Positif.default(1.1), bahan: z.enum(['karet', 'kayu', 'rumput']) }),
]);

/** Garis neon melengkung (plafon dan pinggir lantai FTL Mampang): melewati titik-titik, pada tinggi `y` dari lantainya. */
const Neon = z.object({ lantai: Lantai.default(0), warna: Warna, y: Angka, tebal: Positif.default(0.05), tertutup: z.boolean().default(false), titik: z.array(Titik).min(2) });

/** Plafon per lantai: warna dasar, panel cermin (krom mengilap seperti di gym asli), dan titik lampu sorot kecil. */
const Plafon = z.object({
  lantai: Lantai, warna: Warna,
  cermin: z.array(z.object({ x: Angka, z: Angka, w: Positif, d: Positif })).default([]),
  sorot: z.boolean().default(true),
});

/** Warna dinding luar dilihat dari dalam, per lantai: panel bawah, pita, dan dinding atas jendela. */
const GayaDinding = z.object({ lantai: Lantai, bawah: Warna, pita: Warna, atas: Warna });

/** Fasad luar (yang terlihat di layar menu): panel perak dengan garis aksen, dan papan nama. */
const Fasad = z.object({ warna: Warna, aksen: Warna, papan: z.string(), garisPapan: Warna });

const Dinding = z.object({
  jenis: z.enum(['sekat', 'kaca']), lantai: Lantai.default(0),
  x0: Angka, z0: Angka, x1: Angka, z1: Angka, tinggi: Positif.default(2.4),
});

const Perabot = z.object({
  jenis: z.enum(JENIS_PERABOT), x: Angka, z: Angka, rot: Angka.default(0), lantai: Lantai.default(0),
  warna: Warna.optional(),
  /** lokerBaris: jumlah dan arah deret */
  n: z.number().int().positive().optional(), sumbu: z.enum(['x', 'z']).optional(),
  /** tv dan cermin: ukuran dan tinggi pusat */
  w: Positif.optional(), h: Positif.optional(), y: Angka.optional(),
});

const Papan = z.object({
  teks: z.string(), gaya: z.enum(['spanduk', 'tanda', 'led', 'mural', 'poster', 'neon']), lantai: Lantai.default(0),
  x: Angka, y: Angka, z: Angka, rotY: Angka.default(0), w: Positif, h: Positif,
  latar: Warna.optional(), tulis: Warna.optional(), px: Positif.default(48),
});

const Npc = z.object({
  id: z.string(), nama: z.string(), peran: z.string(), x: Angka, z: Angka, yaw: Angka,
  titik: Titik, radius: Positif, profil: Profil, dialog: z.array(z.string()).min(1),
});

export const SkemaDenah = z.object({
  versi: z.literal(VERSI_DENAH),
  id: z.string().min(1), nama: z.string().min(1), tag: z.string(), deskripsi: z.string(), warna: z.string(),
  /**
   * `klasik` = gedung dua lantai yang dibangun dari data (FTL Mampang). `studio` = arsitektur Pebble Studio dari prototipe
   * pemilik (jendela lengkung, cermin pil, cove plafon) yang dibangun `render/studio.ts`; isinya tetap dari data ini.
   */
  gaya: z.enum(['klasik', 'studio']).default('klasik'),
  /** `satuLantai`: tanpa lantai 2. Tangga tetap ditulis (bentuk data sama), tetapi tidak dibangun dan tidak dipakai. */
  gedung: z.object({ hx: Positif, hz: Positif, tinggiLantai: Positif, pintu: Positif, tangga: Tangga, satuLantai: z.boolean().default(false) }),
  spawn: z.object({ x: Angka, z: Angka, yaw: Angka }),
  lantaiAtas: z.object({ a: Warna, b: Warna, garis: Warna, petak: Positif }),
  permukaan: z.array(Permukaan),
  dinding: z.array(Dinding),
  /** Gate Face ID; tanpa gerbang, pemain langsung bebas masuk. */
  gerbang: z.object({ z: Angka, setengah: Positif, sekatKiri: Angka, sekatKanan: Angka, kios: z.object({ x: Angka, z: Angka, radius: Positif }) }).optional(),
  perabot: z.array(Perabot),
  alat: z.array(z.object({ jenis: z.enum(JENIS_ALAT), x: Angka, z: Angka, rot: Angka.default(0), lantai: Lantai.default(0) })),
  papan: z.array(Papan),
  lampu: z.array(z.object({ x: Angka, z: Angka, y: Positif, kuat: Positif, warna: Warna, lantai: Lantai.default(0) })),
  npc: z.array(Npc),
  neon: z.array(Neon).default([]),
  plafon: z.array(Plafon).default([]),
  gayaDinding: z.array(GayaDinding).default([]),
  fasad: Fasad.optional(),
});

export type Denah = z.output<typeof SkemaDenah>;
export type Gedung = Denah['gedung'];
export type DefNpc = z.output<typeof Npc>;
export type DefPerabot = z.output<typeof Perabot>;
export type DefNeon = z.output<typeof Neon>;

export interface Interaksi { id: string; jenis: 'npc' | 'gerbang'; x: number; z: number; radius: number; label: string; npc?: DefNpc }

/* ---------- tabrakan ---------- */
const kotakPusat = (x: number, z: number, w: number, d: number, rot: number, lantai?: 0 | 1): Tabrak => {
  const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)), hx = (w * c + d * s) / 2, hz = (w * s + d * c) / 2;
  const t: Tabrak = { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz };
  if (lantai !== undefined) t.lantai = lantai;
  return t;
};
const garisTebal = (x0: number, z0: number, x1: number, z1: number, tebal: number, lantai?: 0 | 1): Tabrak => {
  const t: Tabrak = { minX: Math.min(x0, x1) - tebal / 2, maxX: Math.max(x0, x1) + tebal / 2, minZ: Math.min(z0, z1) - tebal / 2, maxZ: Math.max(z0, z1) + tebal / 2 };
  if (lantai !== undefined) t.lantai = lantai;
  return t;
};

/** Kotak tabrakan satu perabot, atau null kalau tidak menghalangi. */
export function tabrakPerabot(p: DefPerabot): Tabrak | null {
  if (p.jenis === 'lokerBaris') {
    const n = p.n ?? 1;
    return p.sumbu === 'x'
      ? { minX: p.x - 0.5, maxX: p.x + n - 0.5, minZ: p.z - 0.35, maxZ: p.z + 0.35, lantai: p.lantai }
      : { minX: p.x - 0.5, maxX: p.x + 0.5, minZ: p.z - 0.5, maxZ: p.z + n - 0.5, lantai: p.lantai };
  }
  const u = UKURAN_PERABOT[p.jenis];
  return u ? kotakPusat(p.x, p.z, u.w, u.d, p.rot, p.lantai) : null;
}

export interface HasilTabrak { semua: Tabrak[]; gerbang: Tabrak | null }

/** Semua kotak tabrakan statis dari denah. `gerbang` ikut ada di `semua`; pemanggil menyalakan `mati` setelah check-in. */
export function tabrakDari(d: Denah): HasilTabrak {
  const { hx, hz, pintu, tangga: t } = d.gedung, T = 0.4;
  const semua: Tabrak[] = [
    garisTebal(-hx, -hz, hx, -hz, T), garisTebal(-hx, -hz, -hx, hz, T), garisTebal(hx, -hz, hx, hz, T),
    garisTebal(-hx, hz, -pintu, hz, T), garisTebal(pintu, hz, hx, hz, T), garisTebal(-pintu, hz, pintu, hz, 0.3),
  ];
  for (const w of d.dinding) semua.push(garisTebal(w.x0, w.z0, w.x1, w.z1, w.jenis === 'kaca' ? 0.3 : 0.3, w.lantai));
  for (const p of d.perabot) { const k = tabrakPerabot(p); if (k) semua.push(k); }
  for (const a of d.alat) {
    const k = KATALOG_ALAT[a.jenis];
    semua.push(kotakPusat(a.x, a.z, k.w, k.d, a.rot, a.lantai));
  }
  // pagar tangga: sisi rendah (lantai 2), sisi tinggi (lantai 1), sisi selatan, dan sisi utara kalau tidak menempel dinding
  if (!d.gedung.satuLantai) {
    semua.push(
      t.balik ? { minX: t.x1, maxX: t.x1 + 0.2, minZ: t.z0, maxZ: t.z1, lantai: 1 } : { minX: t.x0 - 0.2, maxX: t.x0, minZ: t.z0, maxZ: t.z1, lantai: 1 },
      { minX: t.x0, maxX: t.x1, minZ: t.z1 - 0.1, maxZ: t.z1 + 0.15 },
    );
    if (t.z0 > -hz) {
      semua.push(
        { minX: t.x0, maxX: t.x1, minZ: t.z0 - 0.15, maxZ: t.z0 + 0.1 },
        t.balik ? { minX: t.x0 - 0.15, maxX: t.x0 + 0.1, minZ: t.z0, maxZ: t.z1, lantai: 0 } : { minX: t.x1 - 0.1, maxX: t.x1 + 0.15, minZ: t.z0, maxZ: t.z1, lantai: 0 },
      );
    }
  }
  const g = d.gerbang;
  if (!g) return { semua, gerbang: null };
  semua.push(garisTebal(-hx, g.z, g.sekatKiri, g.z, 0.3), garisTebal(g.sekatKanan, g.z, hx, g.z, 0.3));
  semua.push(garisTebal(g.kios.x, g.kios.z, g.kios.x, g.kios.z, 0.4));
  const gerbang: Tabrak = { minX: -g.setengah, maxX: g.setengah, minZ: g.z - 0.2, maxZ: g.z + 0.2 };
  semua.push(gerbang);
  return { semua, gerbang };
}

/** Alat dari penempatan di denah, dengan angka dari katalog. */
export function alatDari(d: Denah): DefAlat[] {
  const hitung = new Map<string, number>();
  return d.alat.map((a) => {
    const n = (hitung.get(a.jenis) ?? 0) + 1; hitung.set(a.jenis, n);
    const r: DefAlat = { id: `${a.jenis}${n}`, jenis: a.jenis, x: a.x, z: a.z, rot: a.rot, ...KATALOG_ALAT[a.jenis] };
    if (a.lantai) r.lantai = a.lantai;
    return r;
  });
}

export function interaksiDari(d: Denah): Interaksi[] {
  return [
    ...d.npc.map((n): Interaksi => ({ id: n.id, jenis: 'npc', x: n.titik.x, z: n.titik.z, radius: n.radius, label: `Bicara dengan ${n.nama} (${n.peran})`, npc: n })),
    ...(d.gerbang ? [{ id: 'gerbang', jenis: 'gerbang', x: d.gerbang.kios.x, z: d.gerbang.kios.z, radius: d.gerbang.kios.radius, label: 'Check-in Face ID' } satisfies Interaksi] : []),
  ];
}

/* ---------- pemeriksaan logis (di luar apa yang bisa dicek skema) ---------- */
const dalamTangga = (g: Gedung, x: number, z: number) => x >= g.tangga.x0 && x <= g.tangga.x1 && z >= g.tangga.z0 && z <= g.tangga.z1;
const bersinggungan = (a: Tabrak, b: Tabrak) => a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ;

/** Daftar masalah; kosong berarti denah layak. */
export function periksaDenah(d: Denah): string[] {
  const m: string[] = [];
  const { hx, hz } = d.gedung;
  const dalam = (x: number, z: number) => Math.abs(x) < hx && Math.abs(z) < hz;
  const ids = new Set<string>();
  for (const n of d.npc) { if (ids.has(n.id)) m.push(`id npc ganda: ${n.id}`); ids.add(n.id); if (!dalam(n.x, n.z)) m.push(`npc ${n.id} di luar gedung`); }
  for (const p of d.perabot) if (!dalam(p.x, p.z)) m.push(`perabot ${p.jenis} di luar gedung (${p.x}, ${p.z})`);
  for (const a of alatDari(d)) {
    if (!dalam(a.x, a.z)) m.push(`alat ${a.id} di luar gedung`);
    if (a.lantai === 1 && dalamTangga(d.gedung, a.x, a.z)) m.push(`alat ${a.id} di lubang tangga`);
  }
  const t = d.gedung.tangga;
  if (!d.gedung.satuLantai && (t.z0 < -hz || t.z1 >= hz || t.x0 <= -hx || t.x1 >= hx || t.x1 <= t.x0 || t.z1 <= t.z0)) m.push('tangga harus berada di dalam gedung');
  if (!dalam(d.spawn.x, d.spawn.z)) m.push('spawn di luar gedung');
  const { semua } = tabrakDari(d);
  const sp: Tabrak = { minX: d.spawn.x - 0.38, maxX: d.spawn.x + 0.38, minZ: d.spawn.z - 0.38, maxZ: d.spawn.z + 0.38 };
  if (semua.some((k) => k.lantai !== 1 && bersinggungan(k, sp))) m.push('spawn bertabrakan dengan benda');
  const alat = alatDari(d).map((a) => ({ a, k: kotakPusat(a.x, a.z, a.w, a.d, a.rot, a.lantai ?? 0) }));
  for (let i = 0; i < alat.length; i++) for (let j = i + 1; j < alat.length; j++) {
    const p = alat[i]!, q = alat[j]!;
    if ((p.a.lantai ?? 0) === (q.a.lantai ?? 0) && bersinggungan(p.k, q.k)) m.push(`alat ${p.a.id} dan ${q.a.id} bertumpuk`);
  }
  return m;
}

/** Parse dan periksa denah mentah (JSON). Melempar galat yang menyebut bagian yang salah. */
export function muatDenah(mentah: unknown): Denah {
  const r = SkemaDenah.safeParse(mentah);
  if (!r.success) throw new Error(`Denah tidak valid:\n${z.prettifyError(r.error)}`);
  const masalah = periksaDenah(r.data);
  if (masalah.length) throw new Error(`Denah ${r.data.id} bermasalah:\n- ${masalah.join('\n- ')}`);
  return r.data;
}
