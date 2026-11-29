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

export function panelSetelan(opsi: { masuk: boolean; onUbahKarakter: () => void; onMenuClub: () => void; onKeluar: () => void }): void {
  const ubah = el('button', 'tombol', 'Ubah penampilan');
  ubah.onclick = () => { tutupPanel(); opsi.onUbahKarakter(); };
  const menu = el('button', 'tombol sekunder', 'Menu club');
  menu.onclick = () => { tutupPanel(); opsi.onMenuClub(); };
  const keluar = el('button', 'tombol sekunder', opsi.masuk ? 'Keluar akun' : 'Kembali ke layar masuk');
  keluar.onclick = () => { tutupPanel(); opsi.onKeluar(); };
  buka('Pengaturan', [ubah, menu, keluar]);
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
