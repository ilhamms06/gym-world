/**
 * Modal "Gaya & Statistik" (prototipe: shop-modal): toko warna hoodie, rambut, dan sepatu, serta statistik kebugaran.
 * Hanya tampilan; membeli dan memakai diputuskan main.ts (lokal) atau server (akun).
 */
import { KATALOG_GAYA, type ItemGaya, type KategoriGaya } from '../data/mini';
import { punyaGaya, tingkatKat } from '../sim/latihan';
import type { Profil } from '../sim/profil';
import type { Pemain } from '../sim/state';

const modal = () => document.getElementById('modal') as HTMLElement;
const css = (n: number): string => `#${n.toString(16).padStart(6, '0')}`;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, kelas = '', teks = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

export interface OpsiToko {
  pemain: () => Pemain;
  profil: () => Profil;
  saatPilih: (kat: KategoriGaya, item: ItemGaya) => void;
  saatTutup?: () => void;
}

const JUDUL: Record<KategoriGaya, string> = { baju: 'Hoodie Atletik', rambut: 'Warna Rambut', sepatu: 'Aksen Sepatu' };
let opsiAktif: OpsiToko | null = null, tabAktif: 'gaya' | 'statistik' = 'gaya';

export const tokoTerbuka = (): boolean => opsiAktif !== null && !modal().hidden;
export function tutupToko(): void { const m = modal(); m.hidden = true; m.replaceChildren(); const o = opsiAktif; opsiAktif = null; o?.saatTutup?.(); }

export function bukaToko(o: OpsiToko): void { opsiAktif = o; tabAktif = 'gaya'; gambar(); }
/** Gambar ulang isi (setelah beli, pakai, atau koin berubah). */
export function segarkanToko(): void { if (tokoTerbuka()) gambar(); }

function gambar(): void {
  const o = opsiAktif; if (!o) return;
  const p = o.pemain(), pr = o.profil();
  const m = modal(), kartu = el('div', 'kacaKuat toko');

  const kepala = el('div', 'tokoKepala');
  const judul = el('div');
  judul.append(el('h2', '', 'Gaya & Statistik'));
  const koin = el('div', 'tokoKoin');
  koin.innerHTML = '<svg class="ik" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v10"/></svg>';
  koin.append(el('b', 'angka', String(p.koin)), el('span', '', 'koin tersedia'));
  judul.append(koin);
  const tutup = el('button', 'taktil tokoTutup');
  tutup.setAttribute('aria-label', 'Tutup');
  tutup.innerHTML = '<svg class="ik" viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  tutup.onclick = tutupToko;
  kepala.append(judul, tutup);

  const tab = el('div', 'tokoTab');
  for (const [id, label] of [['gaya', 'Toko Gaya'], ['statistik', 'Statistik']] as const) {
    const b = el('button', tabAktif === id ? 'on' : '', label);
    b.onclick = () => { tabAktif = id; gambar(); };
    tab.append(b);
  }

  const isi = el('div', 'tokoIsi gulirTipis');
  if (tabAktif === 'gaya') {
    const dipakai: Record<KategoriGaya, number> = { baju: pr.baju, rambut: pr.rambut, sepatu: pr.sepatu };
    for (const kat of ['baju', 'rambut', 'sepatu'] as const) {
      isi.append(el('h4', '', JUDUL[kat]));
      const kisi = el('div', 'tokoKisi');
      for (const item of KATALOG_GAYA[kat]) {
        const aktif = dipakai[kat] === item.warna, milik = punyaGaya(p, kat, item.warna);
        const b = el('button', `taktil tokoItem${aktif ? ' aktif' : ''}`);
        const bulat = el('span', 'tokoWarna'); bulat.style.background = css(item.warna);
        b.append(bulat, el('span', 'tokoNama', item.nama), el('span', `tokoHarga angka ${aktif ? 'pakai' : milik ? 'milik' : 'beli'}`, aktif ? 'Dipakai' : milik ? 'Pakai' : `${item.harga} K`));
        b.onclick = () => o.saatPilih(kat, item);
        kisi.append(b);
      }
      isi.append(kisi);
    }
  } else {
    const bar = (nama: string, kelas: string, xp: number) => {
      const w = el('div', 'tokoStat');
      const atas = el('div', 'atas'); atas.append(el('span', kelas, nama), el('span', 'angka', `LV ${tingkatKat(xp)} (${Math.floor(xp)} XP)`));
      const trek = el('div', 'trek'); const i = el('i', `isi ${kelas}`); i.style.width = `${Math.max(8, xp % 100)}%`; trek.append(i);
      w.append(atas, trek);
      return w;
    };
    isi.append(bar('Kekuatan', 'kekuatan', p.xpKat.kekuatan), bar('Kardio', 'kardio', p.xpKat.kardio), bar('Kelenturan', 'kelenturan', p.xpKat.kelenturan));
    const total = el('div', 'tokoTotal');
    for (const [nilai, label, kelas] of [[String(p.rep), 'Total Rep', ''], [String(Math.floor(p.kkal)), 'Kkal Terbakar', 'rose'], [`${Math.floor(p.jarak)} m`, 'Jarak Lari', 'sky']] as const) {
      const k = el('div'); k.append(el('b', `angka ${kelas}`, nilai), el('small', '', label)); total.append(k);
    }
    isi.append(total);
  }
  kartu.append(kepala, tab, isi);
  m.replaceChildren(kartu); m.hidden = false;
  m.onclick = (e) => { if (e.target === m) tutupToko(); };
}
