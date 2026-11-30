/**
 * Pemeriksaan lengkap layout club untuk club builder: skema, aturan denah (`periksaDenah`), lalu apakah pemain bisa
 * berjalan dari pintu ke tangga dan ke setiap alat. Murni, jadi builder, uji, dan alat lain memakai pemeriksaan yang sama.
 */
import { z } from 'zod';
import { titikPakai } from './tempat';
import { alatDari, periksaDenah, SkemaDenah, type Denah } from './denah';
import { buatPetaNav, cariJalur, titikBebasTerdekat, type TitikNav } from './npc';

export interface HasilPeriksa {
  /** denah hasil parse kalau skemanya lolos (masih bisa punya masalah lain) */
  denah: Denah | null;
  /** masalah yang membuat club tidak boleh dipakai */
  galat: string[];
  /** hal yang sebaiknya diperbaiki, tetapi club tetap bisa dipakai */
  peringatan: string[];
}

export function periksaClub(mentah: unknown): HasilPeriksa {
  const r = SkemaDenah.safeParse(mentah);
  if (!r.success) return { denah: null, galat: z.prettifyError(r.error).split('\n').filter(Boolean), peringatan: [] };
  const d = r.data, galat = periksaDenah(d), peringatan: string[] = [];

  // Jangkauan: dihitung dengan peta navigasi NPC (jarak aman 0,5 m), jadi sedikit lebih ketat dari pemain.
  const peta = buatPetaNav(d);
  const pintu = titikBebasTerdekat(peta, 0, d.spawn.x, d.spawn.z, 2);
  if (!pintu) { galat.push('titik lahir terkepung benda'); return { denah: d, galat, peringatan }; }
  const bawah: TitikNav = { x: peta.x0 + ((peta.bawah % peta.w) + 0.5) * 0.4, z: peta.z0 + (Math.floor(peta.bawah / peta.w) + 0.5) * 0.4, lantai: 0 };
  if (d.gedung.satuLantai) { /* tanpa tangga */ }
  else if (peta.blok[0][peta.bawah] || !cariJalur(peta, pintu, bawah)) galat.push('kaki tangga tidak bisa dicapai dari pintu');
  else if (peta.blok[1][peta.atas]) galat.push('ujung atas tangga tertutup benda');
  for (const a of alatDari(d)) {
    const tp = titikPakai(d.gedung, a), lantai: 0 | 1 = a.lantai ? 1 : 0;
    const dekat = titikBebasTerdekat(peta, lantai, tp.x, tp.z, 2.4);
    if (!dekat) { galat.push(`alat ${a.id} terkepung: tidak ada tempat berdiri di dekatnya`); continue; }
    if (!cariJalur(peta, pintu, dekat)) galat.push(`alat ${a.id} tidak bisa dicapai dari pintu`);
  }
  if (!alatDari(d).length) peringatan.push('belum ada alat');
  if (!d.npc.length) peringatan.push('belum ada NPC front office');
  if (!d.lampu.length) peringatan.push('belum ada lampu: ruangan akan gelap sekali');
  return { denah: d, galat, peringatan };
}
