/**
 * Penyaring chat. Murni: dipakai server (yang menentukan) dan uji. Klien tidak menyaring untuk orang lain, jadi tidak ada
 * yang bisa mengakali dengan klien buatan sendiri.
 *
 * Ini lapisan pertama, bukan pagar terakhir: daftar kata pendek dan mudah dilewati. Yang membuatnya cukup untuk MVP
 * adalah lapisan lain di sekitarnya (jarak dekat, pembatas laju, blokir, laporan).
 */

export const MAKS_CHAT = 100;

/** Kata yang cukup panjang untuk dicari di dalam kata lain tanpa salah sasaran. */
const KATA_PANJANG = ['anjing', 'bangsat', 'bajingan', 'kontol', 'memek', 'ngentot', 'goblok', 'kampret', 'jancok', 'jancuk', 'asshole', 'bitch', 'fuck', 'shit'];
/** Kata pendek: hanya dianggap kasar kalau berdiri sendiri, supaya "satai" atau "tahu" tidak terkena. */
const KATA_PENDEK = new Set(['asu', 'tai', 'babi', 'bgst', 'bgsd', 'anjg', 'tolol', 'cunt', 'dick', 'pussy', 'nigga', 'nigger']);

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's', '!': 'i' };
/** Samakan huruf yang diubah ("4nj1ng") dan yang dipanjangkan ("anjiiing"). */
const rapikan = (s: string): string => s.toLowerCase().replace(/[013457@$!]/g, (c) => LEET[c] ?? c).replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
const PANJANG = KATA_PANJANG.map(rapikan);
const PENDEK = new Set([...KATA_PENDEK].map(rapikan));

// Karakter kontrol dan pengarah teks tak terlihat. Ditulis sebagai string supaya berkas tetap bersih dari karakter itu.
// eslint-disable-next-line no-control-regex
const CTRL = new RegExp('[\\u0000-\\u001f\\u007f\\u200b-\\u200f\\u2028-\\u202e]', 'g');
const TAUTAN = /https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|id|net|org|io|co|xyz|me|gg|app)\b/i;

export type HasilSaring = { ok: true; teks: string } | { ok: false; alasan: string };

export function saringChat(mentah: string): HasilSaring {
  const bersih = mentah.replace(CTRL, ' ').replace(/\s+/g, ' ').trim();
  if (!bersih) return { ok: false, alasan: 'kosong' };
  if ([...bersih].length > MAKS_CHAT) return { ok: false, alasan: 'terlalu panjang' };
  if (TAUTAN.test(bersih)) return { ok: false, alasan: 'tautan tidak boleh' };
  // Nomor telepon dan sejenisnya: delapan angka atau lebih, dipisah apa pun.
  if ((bersih.match(/\d/g) ?? []).length >= 8) return { ok: false, alasan: 'nomor tidak boleh' };

  let kena = false;
  const kata = bersih.split(' ').map((k) => {
    const n = rapikan(k);
    if (n && (PENDEK.has(n) || PANJANG.some((p) => n.includes(p)))) { kena = true; return '*'.repeat([...k].length); }
    return k;
  });
  if (kena) return { ok: true, teks: kata.join(' ') };
  // Dieja huruf demi huruf ("a n j i n g"): tidak bisa disensor per kata, jadi pesannya ditolak. Hanya deretan huruf tunggal
  // yang diperiksa, supaya "pass hit" tidak ikut terkena.
  for (const deret of bersih.match(/(?:^|\s)(?:\S\s){2,}\S(?=\s|$)/g) ?? []) {
    const n = rapikan(deret);
    if (PANJANG.some((p) => n.includes(p))) return { ok: false, alasan: 'kata kasar' };
  }
  return { ok: true, teks: bersih };
}
