/**
 * Panel detail akun (dibuka dengan mengeklik pil profil di layar pilih club atau di HUD): identitas karakter, akun
 * (email, cara masuk, tanggal daftar), dan ringkasan progres. Gaya panel navy Studio 3D (layar.css). Ditempel langsung
 * ke body supaya bisa tampil di layar menu maupun di dalam permainan. Teks pemain lewat textContent.
 */
import { GOAL } from '../data/kustom';
import { TARGET_HARIAN } from '../data/mini';
import type { DetailAkun } from '../net/akun';
import { daftarTarget, tingkatKat } from '../sim/latihan';
import type { Akun, Profil } from '../sim/profil';
import { xpUntuk, type Pemain } from '../sim/state';
import { gambarPotret } from './potret';

function h<K extends keyof HTMLElementTagNameMap>(tag: K, kelas = '', teks = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}
const tanggal = (iso: string | null): string => (iso ? new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-');
const angka = (n: number): string => Math.floor(n).toLocaleString('id-ID');

export interface OpsiAkun {
  profil: Profil; pemain: Pemain; akun: Akun | null; namaClub: string;
  /** detail dari Supabase; dimuat setelah panel tampil */
  muatDetail: () => Promise<DetailAkun | null>;
  onUbahKarakter: () => void;
  onKeluar: () => void;
  /** hanya untuk akun anonim */
  onSimpanGoogle?: () => void;
  onSimpanEmail?: () => void;
  klik?: () => void;
}

let terbuka: HTMLElement | null = null;
export const akunTerbuka = (): boolean => terbuka !== null;
export function tutupAkun(): void { terbuka?.remove(); terbuka = null; }

export function panelAkun(o: OpsiAkun): void {
  tutupAkun();
  const latar = h('div', 'ccModal');
  const kartu = h('div', 'ccPanel ccAkun');
  latar.append(kartu);
  latar.onclick = (e) => { if (e.target === latar) { o.klik?.(); tutupAkun(); } };

  // kepala: potret, nama, level, gender
  const kepala = h('div', 'ccAkunKepala');
  const foto = document.createElement('canvas'); foto.width = foto.height = 128; gambarPotret(foto, o.profil);
  const fotoWadah = h('div', 'ccAkunFoto'); fotoWadah.append(foto);
  const identitas = h('div', 'ccAkunNama');
  identitas.append(h('span', 'ccLabel redup', 'PROFIL ATLET'), h('h3', '', (o.profil.nama || 'Atlet').toUpperCase()));
  const chip = h('div', 'ccAkunChip');
  chip.append(h('span', 'ccChip', `LV ${o.pemain.lv}`), h('span', 'ccChip', o.profil.gender.toUpperCase()));
  identitas.append(chip);
  const tutup = h('button', 'ccSuara ccAkunTutup'); tutup.setAttribute('aria-label', 'Tutup');
  tutup.innerHTML = '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  tutup.onclick = () => { o.klik?.(); tutupAkun(); };
  kepala.append(fotoWadah, identitas, tutup);

  // akun
  const baris = (label: string, nilai: string | HTMLElement): HTMLElement => {
    const b = h('div', 'ccAkunBaris'); const v = typeof nilai === 'string' ? h('b', '', nilai) : nilai;
    b.append(h('small', '', label), v); return b;
  };
  const anonim = o.akun?.anonim ?? false;
  const email = h('b', '', o.akun?.email ?? (anonim ? 'Belum ada' : o.akun?.tamu ? 'Tamu (tanpa akun)' : '-'));
  const metode = h('b', '', anonim ? 'Tanpa daftar' : o.akun?.id ? 'Memuat...' : 'Perangkat ini saja');
  const dibuat = h('b', '', o.akun?.id ? 'Memuat...' : '-');
  const terakhir = h('b', '', o.akun?.id ? 'Memuat...' : '-');
  const bagAkun = h('div', 'ccAkunBagian');
  bagAkun.append(h('span', 'ccLabel', 'AKUN'));
  const kisiAkun = h('div', 'ccAkunKisi');
  kisiAkun.append(baris('Email', email), baris('Masuk dengan', metode), baris('Terdaftar sejak', dibuat), baris('Terakhir masuk', terakhir));
  bagAkun.append(kisiAkun);
  if (anonim) {
    const peringatan = h('div', 'ccAkunPeringatan');
    peringatan.append(h('b', '', 'Akun belum disimpan'), h('span', '', 'Kalau keluar atau ganti perangkat, progres ini hilang. Simpan ke Google atau email.'));
    const aksi = h('div', 'ccAkunAksiKecil');
    if (o.onSimpanGoogle) { const g = h('button', 'ccMiring ccUtama ccKecil'); const s = h('span', '', 'SIMPAN DENGAN GOOGLE'); g.append(s); g.onclick = () => { tutupAkun(); o.onSimpanGoogle?.(); }; aksi.append(g); }
    if (o.onSimpanEmail) { const e = h('button', 'ccMiring ccSekunder ccKecil'); const s = h('span', '', 'EMAIL'); e.append(s); e.onclick = () => { tutupAkun(); o.onSimpanEmail?.(); }; aksi.append(e); }
    peringatan.append(aksi);
    bagAkun.append(peringatan);
  }

  // progres
  const p = o.pemain, hariIni = daftarTarget(p, Date.now());
  const goal = GOAL.find((g) => g.id === o.profil.goal);
  const bagProgres = h('div', 'ccAkunBagian');
  bagProgres.append(h('span', 'ccLabel', 'PROGRES'));
  const xpPersen = Math.min(100, Math.round((p.xp / xpUntuk(p.lv)) * 100));
  const xp = h('div', 'ccAkunXp');
  const trek = h('div', 'ccAkunTrek'); const isi = h('i'); isi.style.width = `${xpPersen}%`; trek.append(isi);
  xp.append(h('small', '', `Level ${p.lv}`), trek, h('small', '', `${angka(p.xp)} / ${angka(xpUntuk(p.lv))} XP`));
  const kisiProgres = h('div', 'ccAkunKisi tiga');
  kisiProgres.append(
    baris('Koin', angka(p.koin)), baris('Kalori', `${angka(p.kkal)} kkal`), baris('Jarak lari', `${angka(p.jarak)} m`),
    baris('Total rep', angka(p.rep)), baris('Sesi latihan', angka(p.sesi)), baris('Target hari ini', `${hariIni.filter((t) => t.beres).length}/${TARGET_HARIAN.length}`),
  );
  const kat = h('div', 'ccAkunKat');
  for (const [nama, xpKat, kelas] of [['Kekuatan', p.xpKat.kekuatan, 'kekuatan'], ['Kardio', p.xpKat.kardio, 'kardio'], ['Kelenturan', p.xpKat.kelenturan, 'kelenturan']] as const) {
    const k = h('div', `ccAkunKatSel ${kelas}`); k.append(h('small', '', nama), h('b', '', `LV ${tingkatKat(xpKat)}`)); kat.append(k);
  }
  const lain = h('div', 'ccAkunKisi');
  lain.append(baris('Goal', goal?.nama ?? '-'), baris('Club', o.namaClub));
  bagProgres.append(xp, kat, kisiProgres, lain);

  // aksi
  const aksi = h('div', 'ccAkunAksi');
  const keluar = h('button', 'ccMiring ccSekunder'); keluar.append(h('span', '', 'KELUAR'));
  keluar.onclick = () => { o.klik?.(); tutupAkun(); o.onKeluar(); };
  const ubah = h('button', 'ccMiring ccUtama'); const su = h('span'); su.append('UBAH KARAKTER', h('em', '', '»')); ubah.append(su);
  ubah.onclick = () => { o.klik?.(); tutupAkun(); o.onUbahKarakter(); };
  aksi.append(keluar, ubah);

  const isiGulir = h('div', 'ccAkunIsi');
  isiGulir.append(bagAkun, bagProgres);
  kartu.append(kepala, isiGulir, aksi);
  document.body.append(latar);
  terbuka = latar;

  if (o.akun?.id) void o.muatDetail().then((d) => {
    if (terbuka !== latar) return;
    if (!d) { metode.textContent = dibuat.textContent = terakhir.textContent = 'Tidak bisa dimuat'; return; }
    email.textContent = d.email ?? 'Belum ada';
    metode.textContent = d.metode.length ? d.metode.map((m) => (m === 'google' ? 'Google' : 'Email')).join(' + ') : d.anonim ? 'Tanpa daftar' : '-';
    dibuat.textContent = tanggal(d.dibuat);
    terakhir.textContent = tanggal(d.terakhirMasuk);
  });
}
