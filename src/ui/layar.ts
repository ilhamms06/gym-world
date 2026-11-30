/** Layar menu di atas dunia 3D: daftar, buat karakter, pilih club. Teks pemain selalu lewat textContent. */
import { CLUB } from '../data/club';
import { BAJU, BENTUK, CELANA, GAYA_BAJU, GAYA_CELANA, GAYA_RAMBUT, GAYA_SEPATU, KULIT, RAMBUT, SEPATU } from '../data/kustom';
import type { Akun, Profil } from '../sim/profil';
import { NAMA_VALID } from '../sim/sinkron';
import { ikon, type NamaIkon } from './ikon';
import type { Fokus } from '../render/potret3d';
import { gambarPotret } from './potret';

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
/** Isi elemen dengan ikon statis buatan sendiri (bukan teks pemain). */
const setIkon = (e: HTMLElement, nama: NamaIkon, ukuran = 20, akhir = false): void => { e.insertAdjacentHTML(akhir ? 'beforeend' : 'afterbegin', ikon(nama, ukuran)); };
const logo = () => { const l = h('div', 'logo'); l.append(h('b', '', 'GYM'), h('span', '', 'WORLD')); return l; };

/* ---------- daftar ---------- */
const emailValid = (v: string) => /^\S+@\S+\.\S+$/.test(v);

export function layarDaftar(opsi: {
  /** true = akun online (Supabase) tersedia */
  cloud: boolean;
  onLanjut: (a: Akun) => void;
  /** main tanpa daftar (akun anonim) */
  onMainSekarang: () => Promise<string | null>;
  onGoogle: () => Promise<string | null>;
  onKirimKode: (email: string) => Promise<string | null>;
  onCekKode: (email: string, kode: string) => Promise<string | null>;
}): void {
  const p = h('div', 'panel tengah');
  const email = h('input'); email.type = 'email'; email.placeholder = 'email@kamu.com'; email.autocomplete = 'email';
  const galat = h('p', 'galat'), info = h('p', 'catatan');

  if (!opsi.cloud) {
    const tamu = h('button', 'tombol sekunder', 'MAIN SEBAGAI TAMU');
    tamu.onclick = () => opsi.onLanjut({ email: null, tamu: true });
    p.append(h('h2', '', 'MASUK'), h('p', 'catatan', 'Akun online belum tersedia. Untuk sekarang, progres tersimpan di perangkat ini saja.'));
    const lanjut = h('button', 'tombol', 'DAFTAR / MASUK');
    lanjut.onclick = () => {
      const v = email.value.trim();
      if (!emailValid(v)) { galat.textContent = 'Email belum benar.'; return; }
      opsi.onLanjut({ email: v, tamu: false });
    };
    p.append(email, galat, lanjut, tamu);
    tampil(logo(), p);
    return;
  }

  // Satu tombol untuk mulai; masuk ke akun lama di bawahnya. Pemain baru tidak perlu mengisi apa pun.
  const main = h('button', 'tombol', 'MAIN SEKARANG');
  main.onclick = async () => {
    galat.textContent = ''; main.disabled = true; main.textContent = 'MENYIAPKAN...';
    const g = await opsi.onMainSekarang();
    if (g) { galat.textContent = g; main.disabled = false; main.textContent = 'MAIN SEKARANG'; }
  };
  const google = h('button', 'tombol sekunder', 'MASUK DENGAN GOOGLE');
  google.onclick = async () => { galat.textContent = (await opsi.onGoogle()) ?? ''; };

  // Masuk dengan email: kirim kode, lalu ketik kodenya. Kotak kode muncul setelah kode terkirim.
  const kode = h('input'); kode.inputMode = 'numeric'; kode.autocomplete = 'one-time-code'; kode.placeholder = 'Kode 6 digit'; kode.maxLength = 6; kode.hidden = true;
  const kirim = h('button', 'tombol sekunder', 'KIRIM KODE');
  const masuk = h('button', 'tombol', 'MASUK'); masuk.hidden = true;
  let emailTerkirim = '';
  kirim.onclick = async () => {
    const v = email.value.trim();
    if (!emailValid(v)) { galat.textContent = 'Email belum benar.'; return; }
    galat.textContent = ''; kirim.disabled = true;
    const g = await opsi.onKirimKode(v);
    if (g) { galat.textContent = g; kirim.disabled = false; return; }
    emailTerkirim = v;
    // Templat email bawaan Supabase (paket Free tanpa SMTP sendiri) berisi tautan; dengan SMTP sendiri berisi kode 6 digit.
    info.textContent = `Email dikirim ke ${v} (cek juga spam). Buka tautannya di browser ini, atau ketik kodenya di bawah kalau ada.`;
    kode.hidden = false; masuk.hidden = false; kode.focus();
    kirim.textContent = 'KIRIM ULANG';
    setTimeout(() => { kirim.disabled = false; }, 30_000); // jeda agar tidak membanjiri email dan batas laju
  };
  masuk.onclick = async () => {
    const k = kode.value.trim();
    if (!/^\d{6}$/.test(k)) { galat.textContent = 'Kode harus 6 angka.'; return; }
    galat.textContent = ''; masuk.disabled = true;
    const g = await opsi.onCekKode(emailTerkirim, k);
    if (g) { galat.textContent = g; masuk.disabled = false; }
  };
  kode.onkeydown = (e) => { if (e.key === 'Enter') masuk.click(); };
  const bagianEmail = h('div', 'bagianEmail'); bagianEmail.hidden = true;
  bagianEmail.append(email, kirim, kode, masuk, info);
  const bukaEmail = h('button', 'tautanKecil', 'Masuk dengan email');
  bukaEmail.onclick = () => { bagianEmail.hidden = !bagianEmail.hidden; if (!bagianEmail.hidden) email.focus(); };

  p.append(
    h('h2', '', 'MAIN'),
    h('p', 'catatan', 'Langsung main, tanpa daftar. Progresmu tetap tersimpan, dan bisa diamankan ke Google atau email kapan saja.'),
    main, galat,
    h('p', 'pemisah', 'sudah punya akun?'),
    google, bukaEmail, bagianEmail,
  );
  tampil(logo(), p);
}

/* ---------- buat karakter: wizard 3 langkah ---------- */
const MASKOT = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="58" r="33" fill="#FFC9A0" stroke="#1B2352" stroke-width="5"/>
<path d="M17 50Q50 26 83 50L83 60Q50 38 17 60Z" fill="#E8472F" stroke="#1B2352" stroke-width="4.500" stroke-linejoin="round"/>
<path d="M33 33L36 14 45 27 50 9 55 27 64 14 67 33Z" fill="#FFC83D" stroke="#1B2352" stroke-width="4" stroke-linejoin="round"/>
<ellipse cx="38" cy="68" rx="4.500" ry="6" fill="#20172A"/><ellipse cx="62" cy="68" rx="4.500" ry="6" fill="#20172A"/>
<circle cx="40" cy="65" r="1.600" fill="#fff"/><circle cx="64" cy="65" r="1.600" fill="#fff"/>
<path d="M40 80Q50 90 60 80" fill="none" stroke="#1B2352" stroke-width="4" stroke-linecap="round"/>
<circle cx="29" cy="76" r="5" fill="#FF7F8A" opacity=".5"/><circle cx="71" cy="76" r="5" fill="#FF7F8A" opacity=".5"/></svg>`;

type Tab = 'rambut' | 'baju' | 'celana' | 'sepatu';
const TAB: { id: Tab; label: string; ikon: NamaIkon }[] = [
  { id: 'rambut', label: 'Rambut', ikon: 'rambut' }, { id: 'baju', label: 'Baju', ikon: 'baju' },
  { id: 'celana', label: 'Celana', ikon: 'celana' }, { id: 'sepatu', label: 'Sepatu', ikon: 'sepatu' },
];
const SARAN = ['Pilih gaya favoritmu!', 'Latihan akan mengubah tubuhmu: cardio membakar lemak, beban membesarkan otot.', 'Terakhir, beri nama karakter kerenmu!'];

export function layarKarakter(awal: Profil, opsi: {
  onUbah: (p: Profil) => void;
  onSelesai: (p: Profil) => void | string | Promise<void | string>;
  onPutar: (arah: -1 | 1) => void;
  /** mengubah karakter yang sudah ada: bentuk awal tubuh tidak bisa diganti (tubuh mengikuti latihan) dan ada tombol Batal */
  ubah?: { onBatal: () => void };
}): void {
  const pr: Profil = { ...awal };
  let langkah = 1, tab: Tab = 'rambut';
  const ubah = (f: Partial<Profil>) => { Object.assign(pr, f); opsi.onUbah({ ...pr }); isi(); };

  const w = h('div', 'wiz');
  const logoW = h('div', 'wizLogo'); logoW.append('GYM', h('small', '', 'WORLD'));
  const judul = h('div', 'wizJudul'); judul.append(h('b', '', 'Buat Karakter'), h('span', '', 'Jadikan avatarmu unik!'));
  const stepEl = h('div', 'langkah');
  const panel = h('div', 'wizPanel'), tabBaris = h('div', 'tabBaris'), isiEl = h('div', 'wizIsi');
  panel.append(tabBaris, isiEl);
  const maskot = h('div', 'maskot'); maskot.insertAdjacentHTML('afterbegin', MASKOT);
  const saran = h('p'); maskot.append(saran);
  const kiri = h('button', 'putar k'), kanan = h('button', 'putar n');
  setIkon(kiri, 'kiri', 24); setIkon(kanan, 'kanan', 24);
  kiri.setAttribute('aria-label', 'Putar ke kiri'); kanan.setAttribute('aria-label', 'Putar ke kanan');
  kiri.onclick = () => opsi.onPutar(-1); kanan.onclick = () => opsi.onPutar(1);
  const aksi = h('div', 'wizAksi');
  const balik = h('button', 'tombol sekunder', 'Kembali');
  const lanjut = h('button', 'tombol');
  const galat = h('p', 'galat');
  aksi.append(balik, lanjut);
  w.append(logoW, judul, stepEl, panel, kiri, kanan, maskot, aksi);

  const swatch = (daftar: number[], pilih: number, saat: (n: number) => void): HTMLElement => {
    const r = h('div', 'kotak');
    for (const c of daftar) {
      const b = h('button', 'swatch'); b.style.background = css(c); b.setAttribute('aria-label', css(c));
      if (c === pilih) b.classList.add('on');
      b.onclick = () => saat(c);
      r.append(b);
    }
    return r;
  };
  const baris = (label: string, anak: HTMLElement): HTMLElement => { const e = h('div', 'baris'); e.append(h('label', '', label), anak); return e; };

  function isi(): void {
    // indikator langkah
    stepEl.replaceChildren();
    for (let n = 1; n <= 3; n++) {
      if (n > 1) stepEl.append(h('i', n <= langkah ? 'on' : ''));
      stepEl.append(h('b', n === langkah ? 'on' : '', String(n)));
    }
    saran.textContent = SARAN[langkah - 1] ?? '';
    balik.style.display = langkah > 1 || opsi.ubah ? '' : 'none';
    balik.textContent = langkah === 1 ? 'Batal' : 'Kembali';
    lanjut.replaceChildren(langkah === 3 ? 'Mulai' : 'Lanjut'); setIkon(lanjut, 'panah', 22, true);

    // tab
    tabBaris.replaceChildren();
    const tabAktif = langkah === 1 ? TAB : [{ id: 'rambut' as Tab, label: langkah === 2 ? 'Tubuh' : 'Nama', ikon: (langkah === 2 ? 'tubuh' : 'nama') as NamaIkon }];
    for (const t of tabAktif) {
      const b = h('button', 'tab' + (langkah > 1 || t.id === tab ? ' on' : ''));
      setIkon(b, t.ikon, 30); b.append(t.label);
      if (langkah === 1) b.onclick = () => { tab = t.id; isi(); };
      tabBaris.append(b);
    }

    isiEl.replaceChildren();
    if (langkah === 1) {
      // Kisi gaya berthumbnail (dirender dari model 3D dengan warna sekarang) lalu baris warna.
      const kisi = <T extends string>(daftar: { id: T; label: string }[], pilih: T, fokus: Fokus, saat: (id: T) => void): HTMLElement => {
        const k = h('div', 'kisi');
        for (const g of daftar) {
          const b = h('button', 'sel' + (pilih === g.id ? ' on' : '')); b.setAttribute('aria-label', g.label); b.title = g.label;
          const cv = document.createElement('canvas'); cv.width = cv.height = 128;
          gambarPotret(cv, { ...pr, ...(fokus === 'kepala' ? { gayaRambut: g.id } : fokus === 'baju' ? { gayaBaju: g.id } : fokus === 'celana' ? { gayaCelana: g.id } : { gayaSepatu: g.id }) } as Profil, fokus);
          b.append(cv); b.onclick = () => saat(g.id);
          k.append(b);
        }
        return k;
      };
      if (tab === 'rambut') isiEl.append(kisi(GAYA_RAMBUT, pr.gayaRambut, 'kepala', (gayaRambut) => ubah({ gayaRambut })), baris('Warna rambut', swatch(RAMBUT, pr.rambut, (rambut) => ubah({ rambut }))));
      else if (tab === 'baju') isiEl.append(kisi(GAYA_BAJU, pr.gayaBaju, 'baju', (gayaBaju) => ubah({ gayaBaju })), baris('Warna baju', swatch(BAJU, pr.baju, (baju) => ubah({ baju }))));
      else if (tab === 'celana') isiEl.append(kisi(GAYA_CELANA, pr.gayaCelana, 'celana', (gayaCelana) => ubah({ gayaCelana })), baris('Warna celana', swatch(CELANA, pr.celana, (celana) => ubah({ celana }))));
      else isiEl.append(kisi(GAYA_SEPATU, pr.gayaSepatu, 'sepatu', (gayaSepatu) => ubah({ gayaSepatu })), baris('Warna sepatu', swatch(SEPATU, pr.sepatu, (sepatu) => ubah({ sepatu }))));
    } else if (langkah === 2) {
      const r = h('div', 'kotak');
      for (const o of opsi.ubah ? [] : BENTUK) {
        const b = h('button', 'pilBentuk' + (pr.bentuk === o.id ? ' on' : ''));
        setIkon(b, 'tubuh', 34); b.append(o.label);
        const ikonEl = b.querySelector('svg') as SVGElement;
        ikonEl.style.transform = `scaleX(${o.id === 'kurus' ? 0.75 : o.id === 'gemuk' ? 1.3 : 1})`;
        b.onclick = () => ubah({ bentuk: o.id });
        r.append(b);
      }
      if (!opsi.ubah) isiEl.append(baris('Bentuk awal', r));
      isiEl.append(baris('Warna kulit', swatch(KULIT, pr.kulit, (kulit) => ubah({ kulit }))));
    } else {
      const nama = h('input'); nama.maxLength = 20; nama.placeholder = 'Nama karakter'; nama.value = pr.nama; nama.autocomplete = 'off';
      nama.oninput = () => { pr.nama = nama.value; };
      isiEl.append(baris('Nama karakter', nama), galat, h('p', 'catatan', 'Nama terlihat oleh pemain lain. 2 sampai 20 karakter: huruf, angka, spasi, titik, garis bawah, atau strip.'));
    }
  }

  balik.onclick = () => { if (langkah === 1) { opsi.ubah?.onBatal(); return; } langkah -= 1; galat.textContent = ''; isi(); };
  lanjut.onclick = async () => {
    if (langkah < 3) { langkah += 1; isi(); return; }
    const n = pr.nama.trim();
    if (!n) { galat.textContent = 'Isi nama dulu.'; return; }
    if (!NAMA_VALID.test(n)) { galat.textContent = 'Nama 2 sampai 20 karakter: huruf, angka, spasi, titik, garis bawah, atau strip.'; return; }
    galat.textContent = ''; lanjut.disabled = true;
    const g = await opsi.onSelesai({ ...pr, nama: n });
    if (typeof g === 'string') { galat.textContent = g; lanjut.disabled = false; }
  };
  isi();
  tampil(w);
}

/* ---------- pilih club ---------- */
export function layarClub(opsi: {
  profil: Profil; lv: number; terpilih: string;
  /** gambar pratinjau (URL data) tiap club; kosong = tanpa foto */
  pratinjau: Record<string, string>;
  onPilih: (id: string) => void; onMain: (id: string) => void; onKeluar: () => void;
}): void {
  let id = opsi.terpilih;
  const atas = h('div', 'profilBar');
  const info = h('div', 'info');
  const foto = document.createElement('canvas'); foto.width = foto.height = 96; gambarPotret(foto, opsi.profil);
  info.append(foto, h('b', '', opsi.profil.nama), h('span', '', `LV ${opsi.lv}`));
  const keluar = h('button', 'tautan', 'Keluar'); setIkon(keluar, 'keluar', 18); keluar.onclick = opsi.onKeluar;
  atas.append(info, keluar);

  const p = h('div', 'panel samping club');
  p.append(h('h2', '', 'Pilih Club'));
  const main = h('button', 'tombol');
  const nama = () => CLUB.find((c) => c.id === id)?.nama ?? '';
  const segar = () => { main.replaceChildren(`Main di ${nama()}`); setIkon(main, 'panah', 22, true); };
  const kartu = new Map<string, HTMLElement>();
  for (const c of CLUB) {
    const k = h('button', 'kartu');
    const gambar = h('div', 'foto'); const url = opsi.pratinjau[c.id]; if (url) gambar.style.backgroundImage = `url(${url})`;
    const judul = h('div', 'judul'); const chip = h('span', 'chip'); setIkon(chip, 'orang', 13); chip.append(c.tag);
    judul.append(h('b', '', c.nama), chip);
    const meta = h('div', 'meta'); setIkon(meta, 'dumbbell', 16); meta.append(`${c.alat.length} alat`);
    k.append(gambar, judul, meta, h('p', '', c.deskripsi));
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
