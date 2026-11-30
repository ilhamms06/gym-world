/**
 * Pesan dan aturan ruang multiplayer. Murni: dipakai klien, server, dan uji. Server tidak percaya klien:
 * semua pesan masuk lewat skema, posisi diperiksa (batas gedung, laju, tinggi), dan alat hanya bisa diklaim satu orang.
 */
import { z } from 'zod';
import { JENIS_ALAT, type DefAlat } from '../data/alat';
import type { Gedung } from './denah';
import { dalamGedung, lantaiDari, tinggiTanah } from './lantai';
import type { Profil } from './profil';
import { NAMA_VALID, SkemaPenampilan } from './sinkron';
import type { Hasil, Pemain } from './state';
import { NILAI } from '../data/mini';
import type { HasilMain } from './latihan';

export const KAPASITAS_RUANG = 20;
/** Frekuensi kirim posisi klien dan siaran server (Hz). */
export const HZ_SIARAN = 10;
/** Urutan tetap: indeks dipakai di siaran posisi supaya pesan kecil. Jangan diubah urutannya. */
export const POSE_KODE = ['diam', 'jalan', 'lari', ...JENIS_ALAT] as const;
export type PoseKode = (typeof POSE_KODE)[number];

const Angka = z.number().finite().min(-500).max(500);
const Pecahan = z.number().finite().min(0).max(1);

/* ---------- klien ke server ---------- */
export const SkemaHello = z.object({
  t: z.literal('hello'), club: z.string().min(1).max(40),
  /** token akses Supabase; kosong = tamu (hanya diizinkan di pengembangan) */
  token: z.string().max(4000).optional(),
  /** untuk tamu: penampilan dari klien. Pemain akun memakai profil dari database. */
  nama: z.string().regex(NAMA_VALID).optional(), profil: SkemaPenampilan.optional(),
  lv: z.number().int().min(1).max(999).default(1), lemak: Pecahan.default(0.4), otot: Pecahan.default(0.15),
});
export const SkemaPos = z.object({
  t: z.literal('pos'), x: Angka, y: Angka, z: Angka, yaw: z.number().finite().min(-20).max(20),
  pose: z.enum(['diam', 'jalan', 'lari']),
  lv: z.number().int().min(1).max(999).optional(), lemak: Pecahan.optional(), otot: Pecahan.optional(),
});
export const SkemaPakai = z.object({ t: z.literal('pakai'), alat: z.string().min(1).max(40) });
/** Latihan tuntas: server memberi hadiah kalau waktunya cukup. */
export const SkemaSelesai = z.object({ t: z.literal('selesai'), alat: z.string().min(1).max(40) });
/** Latihan dibatalkan pemain: alat dilepas tanpa hadiah. */
export const SkemaBatal = z.object({ t: z.literal('batal'), alat: z.string().min(1).max(40) });
/** Emote: gelembung gambar di atas kepala. Urutan bebas diubah; server hanya meneruskan kodenya. */
export const EMOTE_KODE = ['sapa', 'semangat', 'jempol', 'capek', 'tawa'] as const;
export type EmoteKode = (typeof EMOTE_KODE)[number];
export const SkemaEmote = z.object({ t: z.literal('emote'), kode: z.enum(EMOTE_KODE) });
/** Panjang mentah dibatasi longgar di sini; batas sebenarnya (MAKS_CHAT) dan isinya diperiksa `saringChat` di server. */
export const SkemaChat = z.object({ t: z.literal('chat'), teks: z.string().min(1).max(400) });
/** Antre di alat yang sedang dipakai orang lain, dan keluar dari antrean. */
export const SkemaAntre = z.object({ t: z.literal('antre'), alat: z.string().min(1).max(40) });
export const SkemaBatalAntre = z.object({ t: z.literal('batalAntre') });
/** Jadi spotter di alat yang sedang dipakai orang lain, dan berhenti jadi spotter. */
export const SkemaSpot = z.object({ t: z.literal('spot'), alat: z.string().min(1).max(40) });
export const SkemaLepasSpot = z.object({ t: z.literal('lepasSpot') });
/* Mini-game Pebble Studio: satu ketukan timing bar, satu tick pace bar atau sofa, satu napas yoga, dan beli di toko gaya. */
export const SkemaRep = z.object({ t: z.literal('rep'), alat: z.string().min(1).max(40), nilai: z.enum(NILAI) });
export const SkemaTick = z.object({ t: z.literal('tick'), alat: z.string().min(1).max(40), zona: z.boolean() });
export const SkemaNapas = z.object({ t: z.literal('napas'), alat: z.string().min(1).max(40), nilai: z.enum(['sempurna', 'tenang', 'gagal']) });
export const SkemaBeli = z.object({ t: z.literal('beli'), kategori: z.enum(['baju', 'rambut', 'sepatu']), warna: z.number().int().min(0).max(0xffffff) });
export const SkemaPesanKlien = z.discriminatedUnion('t', [SkemaHello, SkemaPos, SkemaPakai, SkemaSelesai, SkemaBatal, SkemaEmote, SkemaChat, SkemaAntre, SkemaBatalAntre, SkemaSpot, SkemaLepasSpot, SkemaRep, SkemaTick, SkemaNapas, SkemaBeli]);
export type PesanKlien = z.infer<typeof SkemaPesanKlien>;
export type Hello = z.infer<typeof SkemaHello>;

/* ---------- server ke klien ---------- */
export interface InfoPemain {
  id: string; nama: string; lv: number; profil: Profil; lemak: number; otot: number;
  x: number; y: number; z: number; yaw: number; pose: PoseKode; alat: string | null;
  /** NPC pengisi yang dijalankan server, bukan pemain sungguhan: tidak dihitung online, tidak bisa diblokir atau dilaporkan. */
  npc?: true;
}
export type Siaran = [id: string, x: number, y: number, z: number, yaw: number, pose: number];
export type PesanServer =
  /** `saya` hanya ada untuk pemain akun: progres yang dipegang server, dan satu-satunya yang dihitung. */
  | { t: 'masuk'; id: string; instance: string; pemain: InfoPemain[]; klaim: Record<string, string>; saya?: Pemain }
  | { t: 'datang'; pemain: InfoPemain }
  | { t: 'pergi'; id: string }
  | { t: 'snap'; p: Siaran[] }
  | { t: 'klaim'; alat: string; id: string; x: number; y: number; z: number; yaw: number }
  | { t: 'lepas'; alat: string }
  | { t: 'ditolak'; alat: string; alasan: string }
  /** `sah` salah: latihan terlalu singkat. `hasil` dan `saya` ada untuk pemain akun saat hadiah tersimpan; `simpan` salah: gagal disimpan, tidak dihitung. */
  | { t: 'selesaiOk'; alat: string; sah: boolean; simpan?: boolean; hasil?: Hasil; saya?: Pemain; bonusSpotter?: boolean }
  | { t: 'koreksi'; x: number; y: number; z: number }
  /** Chat dan emote hanya sampai ke pemain di lantai yang sama dalam JARAK_CHAT, termasuk pengirimnya (teks sudah disaring). */
  | { t: 'chat'; id: string; teks: string }
  | { t: 'emote'; id: string; kode: EmoteKode }
  | { t: 'chatDitolak'; alasan: string }
  /** Hanya untuk yang antre: urutan sekarang (1 = berikutnya), dikirim lagi tiap urutan berubah. */
  | { t: 'antre'; alat: string; urutan: number }
  /** Keluar dari antrean: 'batal', 'terlalu jauh', 'pindah' (memakai alat lain), atau 'kedaluwarsa' (giliran lewat). */
  | { t: 'antreBatal'; alat: string; alasan: string }
  /** Alatmu kosong dan dicadangkan untukmu selama `detik`. */
  | { t: 'giliran'; alat: string; detik: number }
  /** Untuk semua: alat dicadangkan untuk pemain `id`, atau tidak lagi (null). Mencegah pemain lain berjalan ke alat itu. */
  | { t: 'dipesan'; alat: string; id: string | null }
  /** Spotter mulai: dia berdiri di titik yang ditentukan server. */
  | { t: 'spot'; alat: string; id: string; x: number; y: number; z: number; yaw: number }
  | { t: 'spotLepas'; alat: string; id: string }
  /** Untuk spotter saat tugasnya berakhir. `hasil` dan `saya` ada kalau akun dan latihan pengangkat sah. */
  | { t: 'spotOk'; alat: string; sah: boolean; hasil?: { xp: number; naikLv: boolean }; saya?: Pemain }
  /** Progres resmi setelah rep, tick, napas, atau beli (hanya pemain akun). `hasil` = yang baru didapat. */
  | { t: 'progres'; saya: Pemain; hasil?: HasilMain; sumber: 'rep' | 'tick' | 'napas' | 'beli' }
  /** Beli di toko ditolak: 'koin kurang', 'sudah punya', 'tidak ada', atau 'sibuk'. */
  | { t: 'beliDitolak'; alasan: string }
  | { t: 'galat'; kode: 'penuh' | 'butuh-akun' | 'token' | 'profil' | 'club' | 'format' | 'laju' | 'server' | 'konfigurasi'; pesan: string };

/* ---------- aturan ---------- */
export interface Posisi { x: number; y: number; z: number }
/** Lari tercepat 6,8 m/s; sisanya toleransi jaringan. */
export const MAKS_LAJU = 9;
const TOLERANSI_JARAK = 0.8;
/** Di tangga: tinggi lantai 3,8 m dinaiki sepanjang 10 m pada laju lari, sekitar 2,6 m/s; sisanya toleransi. */
const MAKS_LAJU_VERTIKAL = 4;

/** Apakah perpindahan dari `lama` ke `baru` dalam `selangMs` masuk akal dan di dalam gedung? */
export function periksaGerak(g: Gedung, lama: Posisi, baru: Posisi, selangMs: number): { ok: true } | { ok: false; alasan: string } {
  if (!dalamGedung(g, baru.x, baru.z)) return { ok: false, alasan: 'di luar gedung' };
  if (Math.abs(baru.y - tinggiTanah(g, baru.x, baru.z, baru.y)) > 0.7) return { ok: false, alasan: 'tinggi tidak cocok dengan lantai' };
  // Naik atau turun hanya lewat tangga: laju vertikalnya terbatas, jadi tidak bisa melompat dari lantai 1 ke lantai 2.
  if (Math.abs(baru.y - lama.y) > (MAKS_LAJU_VERTIKAL * Math.max(selangMs, 100)) / 1000 + 0.6) return { ok: false, alasan: 'naik terlalu cepat' };
  const jarak = Math.hypot(baru.x - lama.x, baru.z - lama.z);
  if (jarak > (MAKS_LAJU * Math.max(selangMs, 100)) / 1000 + TOLERANSI_JARAK) return { ok: false, alasan: 'terlalu cepat' };
  return { ok: true };
}

/** Chat dan emote terdengar sejauh ini (m, mendatar) dan hanya di lantai yang sama. */
export const JARAK_CHAT = 15;
/** Jeda minimal antar pesan (ms), dan jatah per jendela waktu, supaya chat tidak jadi banjir. */
export const JEDA_CHAT_MS = 1200;
export const JEDA_EMOTE_MS = 800;
export const JATAH_CHAT = { jumlah: 6, jendelaMs: 20_000 };

/** Apakah `b` dalam jangkauan suara `a`? */
export function dalamJangkauan(g: Gedung, a: Posisi, b: Posisi): boolean {
  return lantaiDari(g, a.y) === lantaiDari(g, b.y) && Math.hypot(a.x - b.x, a.z - b.z) <= JARAK_CHAT;
}

/** Cukup dekat dan di lantai yang sama dengan alat untuk antre atau jadi spotter? `batas` dalam meter. */
export function dekatAlat(g: Gedung, alat: DefAlat, pos: Posisi, batas: number): { ok: true } | { ok: false; alasan: string } {
  if (lantaiDari(g, pos.y) !== (alat.lantai ?? 0)) return { ok: false, alasan: 'beda lantai' };
  if (Math.hypot(alat.x - pos.x, alat.z - pos.z) > batas) return { ok: false, alasan: 'terlalu jauh' };
  return { ok: true };
}

/** Jarak terjauh dari alat untuk memulai memakainya (jarak pakai klien 2,1 m + toleransi). */
export const JARAK_KLAIM = 3.5;

/** Bolehkah pemain di `pos` mulai memakai `alat`? Harus di lantai yang sama dan cukup dekat. */
export function bolehPakai(g: Gedung, alat: DefAlat, pos: Posisi): { ok: true } | { ok: false; alasan: string } {
  if (lantaiDari(g, pos.y) !== (alat.lantai ?? 0)) return { ok: false, alasan: 'beda lantai' };
  if (Math.hypot(alat.x - pos.x, alat.z - pos.z) > JARAK_KLAIM) return { ok: false, alasan: 'terlalu jauh' };
  return { ok: true };
}

/** Latihan dianggap sah kalau berlangsung setidaknya 80% dari durasi alat. */
export const sahLatihan = (alat: DefAlat, lamaMs: number): boolean => lamaMs >= alat.durasi * 1000 * 0.8;
/** Klaim yang tidak diselesaikan dilepas otomatis setelah durasi alat dikali ini, ditambah 5 detik. */
export const BATAS_KLAIM = (alat: DefAlat): number => alat.durasi * 1500 + 5000;

export const kodePose = (p: PoseKode): number => POSE_KODE.indexOf(p);
export const poseDariKode = (k: number): PoseKode => POSE_KODE[k] ?? 'diam';

/** Bersihkan angka sebelum disimpan atau disiarkan. */
export const jepit01 = (x: number): number => Math.max(0, Math.min(1, x));
