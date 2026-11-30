/** Panel kecil di atas dunia: inventory dan pengaturan. Isi dibangun dengan DOM (teks lewat textContent). */
import { pasangIkon } from './ikon';

const modal = () => document.getElementById('modal') as HTMLElement;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, kelas = '', teks = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

export const tutupPanel = (): void => { const m = modal(); m.hidden = true; m.replaceChildren(); };
export const panelTerbuka = (): boolean => !modal().hidden;

function buka(judul: string, isi: HTMLElement[]): void {
  const m = modal(), p = el('div', 'panel');
  p.append(el('h2', '', judul), ...isi);
  const tutup = el('button', 'tombol sekunder', 'Tutup');
  tutup.onclick = tutupPanel;
  p.append(tutup);
  m.replaceChildren(p); m.hidden = false;
  m.onclick = (e) => { if (e.target === m) tutupPanel(); };
}

export function panelInventory(): void {
  buka('Inventory', [el('p', 'catatan', 'Belum ada barang. Kosmetik dan hadiah misi akan muncul di sini.')]);
}

export function panelSetelan(opsi: {
  masuk: boolean; onUbahKarakter: () => void; onMenuClub: () => void; onKeluar: () => void;
  /** akun anonim: tampilkan ajakan menyimpan progres ke Google atau email */
  anonim?: { onGoogle: () => void; onEmail: () => void };
  /** belum dipasang ke layar utama: tawarkan pemasangan */
  onPasang?: () => void;
}): void {
  const isi: HTMLElement[] = [];
  if (opsi.anonim) {
    const kotak = el('div', 'simpanProgres');
    kotak.append(el('b', '', 'Amankan progresmu'), el('p', 'catatan', 'Kamu main tanpa daftar. Simpan ke Google atau email supaya progres tidak hilang dan bisa dibuka di HP lain.'));
    const g = el('button', 'tombol', 'Simpan dengan Google'); g.onclick = () => { tutupPanel(); opsi.anonim?.onGoogle(); };
    const e = el('button', 'tombol sekunder', 'Simpan dengan email'); e.onclick = () => { tutupPanel(); opsi.anonim?.onEmail(); };
    kotak.append(g, e);
    isi.push(kotak);
  }
  const ubah = el('button', 'tombol', 'Ubah penampilan');
  ubah.onclick = () => { tutupPanel(); opsi.onUbahKarakter(); };
  const menu = el('button', 'tombol sekunder', 'Menu club');
  menu.onclick = () => { tutupPanel(); opsi.onMenuClub(); };
  const keluar = el('button', 'tombol sekunder', opsi.masuk ? 'Keluar akun' : 'Kembali ke layar masuk');
  keluar.onclick = () => { tutupPanel(); opsi.onKeluar(); };
  if (opsi.onPasang) {
    const pasang = el('button', 'tombol sekunder', 'Pasang ke layar utama');
    pasang.onclick = () => { tutupPanel(); opsi.onPasang?.(); };
    isi.push(pasang);
  }
  buka('Pengaturan', [...isi, ubah, menu, keluar]);
  pasangIkon(modal());
}

export interface PemainDiRuang { id: string; nama: string; lv: number }
export interface OpsiPanelPemain {
  /** id pemain yang sedang diblokir (termasuk yang tidak lagi di ruang) */
  diblokir: () => Set<string>;
  /** hanya akun yang bisa dilaporkan: tamu tidak punya baris di tabel laporan */
  bisaLapor: (id: string) => boolean;
  saatBlokir: (id: string, blokir: boolean) => void;
  saatLapor: (id: string, alasan: string) => void;
}
export const ALASAN_LAPOR = ['Kata kasar', 'Mengganggu', 'Curang', 'Lainnya'];

/** Daftar pemain di ruang dengan tombol Blokir dan Lapor. Dibangun ulang tiap ada perubahan supaya selalu cocok dengan keadaan terkini. */
export function panelPemain(daftar: () => PemainDiRuang[], o: OpsiPanelPemain): void {
  const sedangLapor = new Set<string>();
  const gambar = (): void => {
    const ada = daftar(), blok = o.diblokir();
    const isi = el('div', 'daftarPemain');
    if (!ada.length) isi.append(el('p', 'catatan', 'Belum ada pemain lain di ruang ini.'));
    for (const p of ada) {
      const baris = el('div', 'barisPemain');
      const nama = el('b', '', p.nama); nama.append(el('small', '', `Lv. ${p.lv}`));
      const aksi = el('div', 'aksiKecil');
      const diblok = blok.has(p.id);
      const b = el('button', diblok ? '' : 'bahaya', diblok ? 'Buka blokir' : 'Blokir');
      b.onclick = () => { o.saatBlokir(p.id, !diblok); gambar(); };
      const l = el('button', '', 'Lapor');
      l.onclick = () => { if (sedangLapor.has(p.id)) sedangLapor.delete(p.id); else sedangLapor.add(p.id); gambar(); };
      if (!o.bisaLapor(p.id)) { l.disabled = true; l.title = 'Tamu tidak bisa dilaporkan. Blokir saja.'; }
      aksi.append(b, l);
      baris.append(nama, aksi);
      if (sedangLapor.has(p.id)) {
        const alasan = el('div', 'alasanLapor');
        for (const a of ALASAN_LAPOR) {
          const t = el('button', '', a);
          t.onclick = () => { o.saatLapor(p.id, a); sedangLapor.delete(p.id); gambar(); };
          alasan.append(t);
        }
        baris.append(alasan);
      }
      isi.append(baris);
    }
    buka('Pemain di sini', [isi, el('p', 'catatan', 'Pemain yang diblokir tidak terlihat dan tidak terdengar olehmu. Laporan dibaca moderator.')]);
  };
  gambar();
}

/** Pertanyaan singkat dengan beberapa tombol pilihan, misalnya "Jadi spotter" atau "Antre". */
export function panelPilihan(judul: string, teks: string, pilihan: { label: string; aksi: () => void; sekunder?: boolean }[]): void {
  const isi: HTMLElement[] = [el('p', 'catatan', teks)];
  for (const p of pilihan) {
    const b = el('button', p.sekunder ? 'tombol sekunder' : 'tombol', p.label);
    b.onclick = () => { tutupPanel(); p.aksi(); };
    isi.push(b);
  }
  buka(judul, isi);
}

/** Simpan akun anonim ke email: kirim kode ke email baru, lalu cocokkan kodenya. */
export function panelSimpanEmail(opsi: { kirim: (email: string) => Promise<string | null>; cek: (email: string, kode: string) => Promise<string | null> }): void {
  const email = el('input'); email.type = 'email'; email.placeholder = 'email@kamu.com'; email.autocomplete = 'email';
  const kode = el('input'); kode.inputMode = 'numeric'; kode.autocomplete = 'one-time-code'; kode.placeholder = 'Kode 6 digit'; kode.maxLength = 6; kode.hidden = true;
  const galat = el('p', 'galat'), info = el('p', 'catatan', 'Kami kirim kode 6 digit ke email ini. Progresmu tetap sama.');
  const kirim = el('button', 'tombol', 'Kirim kode'), simpan = el('button', 'tombol', 'Simpan'); simpan.hidden = true;
  let tujuan = '';
  kirim.onclick = async () => {
    const v = email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) { galat.textContent = 'Email belum benar.'; return; }
    galat.textContent = ''; kirim.disabled = true;
    const g = await opsi.kirim(v);
    if (g) { galat.textContent = g; kirim.disabled = false; return; }
    tujuan = v; info.textContent = `Email dikirim ke ${v} (cek juga spam). Buka tautannya di browser ini, atau ketik kodenya di bawah kalau ada.`;
    kode.hidden = false; simpan.hidden = false; kirim.hidden = true; kode.focus();
  };
  simpan.onclick = async () => {
    const k = kode.value.trim();
    if (!/^\d{6}$/.test(k)) { galat.textContent = 'Kode harus 6 angka.'; return; }
    galat.textContent = ''; simpan.disabled = true;
    const g = await opsi.cek(tujuan, k);
    if (g) { galat.textContent = g; simpan.disabled = false; return; }
    tutupPanel();
  };
  buka('Simpan dengan email', [info, email, kode, galat, kirim, simpan]);
}

