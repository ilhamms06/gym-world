/** Club yang bisa dipilih. Tiap club = satu berkas denah di `data/club/`; menambah club tidak menyentuh kode render. */
import { alatDari, muatDenah, type Denah } from '../sim/denah';
import type { DefAlat } from './alat';
import mampang from './club/ftl-mampang.json';
import benhil from './club/ftl-bendungan-hilir.json';
import studio from './club/main-studio.json';

export interface Club {
  id: string; nama: string; tag: string; deskripsi: string; warna: string;
  denah: Denah; alat: DefAlat[];
}

/** Dari denah mentah (JSON) ke Club siap pakai. Dipakai juga oleh club builder untuk mode "coba jalan". */
export function bangunClub(mentah: unknown): Club {
  const d = muatDenah(mentah);
  return { id: d.id, nama: d.nama, tag: d.tag, deskripsi: d.deskripsi, warna: d.warna, denah: d, alat: alatDari(d) };
}

export const CLUB: Club[] = [bangunClub(mampang), bangunClub(benhil), bangunClub(studio)];
