/** Layar menu di atas dunia 3D: daftar, buat karakter, pilih club. Teks pemain selalu lewat textContent. */
import { alatClub, CLUB } from '../data/club';
import { BAJU, BENTUK, CELANA, GAYA_RAMBUT, KULIT, RAMBUT } from '../data/kustom';
import type { Akun, Profil } from '../sim/profil';

const akar = () => document.getElementById('layar') as HTMLElement;
const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, kelas = '', teks = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}
const tampil = (...anak: HTMLElement[]): void => { const a = akar(); a.replaceChildren(...anak); a.hidden = false; };
export const sembunyiLayar = (): void => { const a = akar(); a.hidden = true; a.replaceChildren(); };
const logo = () => { const l = h('div', 'logo'); l.append(h('b', '', 'FTL'), h('span', '', 'WORLD')); return l; };

/* ---------- daftar ---------- */
export function layarDaftar(opsi: { onLanjut: (a: Akun) => void }): void {
  const p = h('div', 'panel tengah');
  p.append(h('h2', '', 'MASUK'), h('p', 'catatan', 'Akun online belum tersedia. Untuk sekarang, progres tersimpan di perangkat ini saja.'));
  const email = h('input'); email.type = 'email'; email.placeholder = 'email@kamu.com'; email.autocomplete = 'email';
  const galat = h('p', 'galat');
  const lanjut = h('button', 'tombol', 'DAFTAR / MASUK');
  lanjut.onclick = () => {
    const v = email.value.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) { galat.textContent = 'Email belum benar.'; return; }
    opsi.onLanjut({ email: v, tamu: false });
  };
  const tamu = h('button', 'tombol sekunder', 'MAIN SEBAGAI TAMU');
  tamu.onclick = () => opsi.onLanjut({ email: null, tamu: true });
  p.append(email, galat, lanjut, tamu);
  tampil(logo(), p);
}

/* ---------- buat karakter ---------- */
function barisWarna(judul: string, daftar: number[], pilih: number, saat: (n: number) => void): HTMLElement {
  const w = h('div', 'baris'), r = h('div', 'kotak');
  w.append(h('label', '', judul), r);
  for (const c of daftar) {
    const b = h('button', 'swatch'); b.style.background = css(c); b.setAttribute('aria-label', css(c));
    if (c === pilih) b.classList.add('on');
    b.onclick = () => { r.querySelector('.on')?.classList.remove('on'); b.classList.add('on'); saat(c); };
    r.append(b);
  }
  return w;
}

function barisPilihan<T extends string>(judul: string, daftar: { id: T; label: string }[], pilih: T, saat: (id: T) => void): HTMLElement {
  const w = h('div', 'baris'), r = h('div', 'kotak');
  w.append(h('label', '', judul), r);
  for (const o of daftar) {
    const b = h('button', 'pil', o.label);
    if (o.id === pilih) b.classList.add('on');
    b.onclick = () => { r.querySelector('.on')?.classList.remove('on'); b.classList.add('on'); saat(o.id); };
    r.append(b);
  }
  return w;
}

export function layarKarakter(awal: Profil, opsi: { onUbah: (p: Profil) => void; onSelesai: (p: Profil) => void }): void {
  const pr: Profil = { ...awal };
  const ubah = (f: Partial<Profil>) => { Object.assign(pr, f); opsi.onUbah({ ...pr }); };
  const p = h('div', 'panel samping');
  p.append(h('h2', '', 'BUAT KARAKTER'));
  const nama = h('input'); nama.maxLength = 14; nama.placeholder = 'Nama karakter'; nama.value = pr.nama;
  nama.oninput = () => { pr.nama = nama.value; };
  const galat = h('p', 'galat');
  const mulai = h('button', 'tombol', 'LANJUT');
  mulai.onclick = () => {
    if (!pr.nama.trim()) { galat.textContent = 'Isi nama dulu.'; return; }
    opsi.onSelesai({ ...pr, nama: pr.nama.trim() });
  };
  p.append(
    nama, galat,
    barisPilihan('Bentuk awal', BENTUK, pr.bentuk, (bentuk) => ubah({ bentuk })),
    h('p', 'catatan', 'Latihan akan mengubah tubuhmu: cardio membakar lemak, beban membesarkan otot.'),
    barisPilihan('Rambut', GAYA_RAMBUT, pr.gayaRambut, (gayaRambut) => ubah({ gayaRambut })),
    barisWarna('Warna rambut', RAMBUT, pr.rambut, (rambut) => ubah({ rambut })),
    barisWarna('Kulit', KULIT, pr.kulit, (kulit) => ubah({ kulit })),
    barisWarna('Baju', BAJU, pr.baju, (baju) => ubah({ baju })),
    barisWarna('Celana', CELANA, pr.celana, (celana) => ubah({ celana })),
    mulai,
  );
  tampil(p, h('div', 'bantu', 'Geser layar untuk memutar karakter'));
}

/* ---------- pilih club ---------- */
export function layarClub(opsi: {
  profil: Profil; lv: number; terpilih: string;
  onPilih: (id: string) => void; onMain: (id: string) => void; onKeluar: () => void;
}): void {
  let id = opsi.terpilih;
  const atas = h('div', 'profilBar');
  const info = h('div', 'info');
  info.append(h('b', '', opsi.profil.nama), h('span', '', `LV ${opsi.lv}`));
  const keluar = h('button', 'tautan', 'Keluar'); keluar.onclick = opsi.onKeluar;
  atas.append(info, keluar);

  const p = h('div', 'panel samping club');
  p.append(h('h2', '', 'PILIH CLUB'));
  const main = h('button', 'tombol');
  const nama = () => CLUB.find((c) => c.id === id)?.nama ?? '';
  const segar = () => { main.textContent = `MAIN DI ${nama().toUpperCase()}`; };
  const kartu = new Map<string, HTMLElement>();
  for (const c of CLUB) {
    const k = h('button', 'kartu'); k.style.setProperty('--w', c.warna);
    const judul = h('div', 'judul'); judul.append(h('b', '', c.nama), h('span', 'chip', c.tag));
    k.append(judul, h('p', '', c.deskripsi), h('small', '', `${alatClub(c).length} alat`));
    if (c.id === id) k.classList.add('on');
    k.onclick = () => {
      kartu.get(id)?.classList.remove('on'); id = c.id; k.classList.add('on'); segar(); opsi.onPilih(c.id);
    };
    kartu.set(c.id, k); p.append(k);
  }
  main.onclick = () => opsi.onMain(id);
  segar();
  p.append(main);
  tampil(atas, p);
}
