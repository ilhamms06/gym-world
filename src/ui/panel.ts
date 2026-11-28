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
