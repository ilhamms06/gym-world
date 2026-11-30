/** Layar menu di atas dunia 3D: daftar, buat karakter, pilih club. Teks pemain selalu lewat textContent. */
import { CLUB } from '../data/club';
import { CREATOR, GAYA_GENDER, GOAL, KULIT_CREATOR, NAMA_ACAK, type IsiKategori, type KategoriCreator } from '../data/kustom';
import { BENTUK_GOAL, type Akun, type Goal, type Profil } from '../sim/profil';
import { NAMA_VALID } from '../sim/sinkron';
import { ikon, type NamaIkon } from './ikon';
import type { Fokus } from '../render/potret3d';
import { gambarPotret } from './potret';
import urlLogo from '../assets/main-logo.png';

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
    tampil(logoStudio(), p);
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
  tampil(logoStudio(), p);
}

/* ---------- buat karakter: Studio 3D (mockup pemilik gym_world_studio_3d_character_creator.html) ---------- */
const IKON_TAB: Record<KategoriCreator, string> = {
  rambut: '<svg viewBox="0 0 24 24"><path d="M4 15c0-6 3.5-10 8-10s8 4 8 10"/><path d="M8 7l2 3 2-4 2 4 2-3"/></svg>',
  baju: '<svg viewBox="0 0 24 24"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z"/></svg>',
  celana: '<svg viewBox="0 0 24 24"><path d="M6 3h12l1 18h-5l-2-9-2 9H5L6 3z"/></svg>',
  sepatu: '<svg viewBox="0 0 24 24"><path d="M4 16v-3a2 2 0 0 1 2-2h3l2-3h3l2 4h3a2 2 0 0 1 2 2v2H4z"/><path d="M3 19h18"/></svg>',
};
const IKON_GOAL: Record<Goal, string> = {
  bulking: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5h11"/><path d="M6.5 17.5h11"/><path d="M3 10v4"/><path d="M21 10v4"/><path d="M6.5 4v16"/><path d="M17.5 4v16"/></svg>',
  cutting: '<svg viewBox="0 0 24 24"><path d="M12 2c.5 4-3 6-3 10a5 5 0 0 0 10 0c0-3-2-5-3-7-1 2-2 2.5-2 2.5S14.5 5 12 2z"/></svg>',
  maintenance: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
};
const CENTANG = '<svg viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>';
const FOKUS: Record<KategoriCreator, Fokus> = { rambut: 'kepala', baju: 'baju', celana: 'celana', sepatu: 'sepatu' };
const KUNCI_GAYA = { rambut: 'gayaRambut', baju: 'gayaBaju', celana: 'gayaCelana', sepatu: 'gayaSepatu' } as const;

/** Logo Gym World (dipakai layar masuk, buat karakter, dan pilih club). */
const logoStudio = (): HTMLElement => {
  const l = h('header', 'ccLogo'); const img = h('img'); img.src = urlLogo; img.alt = 'Gym World'; img.draggable = false;
  l.append(img);
  return l;
};
/** Tombol miring gaya game; teks di dalam span supaya tidak ikut miring. */
const tombolMiring = (kelas: string, ...isi: (string | HTMLElement)[]): HTMLButtonElement => {
  const b = h('button', `ccMiring ${kelas}`); const s = h('span'); s.append(...isi); b.append(s); return b;
};

export function layarKarakter(awal: Profil, opsi: {
  onUbah: (p: Profil) => void;
  onSelesai: (p: Profil) => void | string | Promise<void | string>;
  /** tahan tombol putar: -1 kiri, 1 kanan, 0 lepas */
  onPutarTahan: (arah: -1 | 0 | 1) => void;
  /** karakter melompat merayakan sebelum masuk */
  onRayakan: () => void;
  suaraNyala: () => boolean;
  onSuara: () => void;
  klik: () => void;
  /** mengubah karakter yang sudah ada: goal tidak mengubah tubuh (tubuh mengikuti latihan) dan ada tombol Batal */
  ubah?: { onBatal: () => void };
}): void {
  const pr: Profil = { ...awal };
  let langkah = 1, kat: KategoriCreator = 'rambut';
  const ubah = (f: Partial<Profil>) => { Object.assign(pr, f); opsi.onUbah({ ...pr }); };

  // kanan atas: suara, judul langkah, indikator 1 • • 2 • • 3
  const kananAtas = h('div', 'ccLangkah');
  const suara = h('button', 'ccSuara'); suara.title = 'Suara';
  const segarSuara = () => { suara.innerHTML = opsi.suaraNyala() ? '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>' : '<svg viewBox="0 0 24 24" class="mati"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/></svg>'; };
  suara.onclick = () => { opsi.onSuara(); segarSuara(); };
  segarSuara();
  const judulLangkah = h('h2');
  const barisJudul = h('div', 'ccBarisJudul'); barisJudul.append(suara, judulLangkah);
  const titik = h('div', 'ccTitik');
  kananAtas.append(barisJudul, titik);

  // panel kanan
  const aside = h('aside', 'ccAside');
  const isiAtas = h('div', 'ccIsi');
  const navi = h('div', 'ccNavi');
  const balik = tombolMiring('ccSekunder');
  const lanjut = tombolMiring('ccUtama');
  navi.append(balik, lanjut);
  aside.append(isiAtas, navi);

  // tombol putar di bawah
  const putar = h('div', 'ccPutar');
  for (const [arah, svg] of [[-1, '<polyline points="15 18 9 12 15 6"/>'], [1, '<polyline points="9 18 15 12 9 6"/>']] as const) {
    const b = h('button', 'ccRot'); b.innerHTML = `<svg viewBox="0 0 24 24">${svg}</svg>`; b.title = arah < 0 ? 'Putar kiri' : 'Putar kanan';
    b.onpointerdown = (e) => { e.preventDefault(); opsi.klik(); opsi.onPutarTahan(arah); };
    putar.append(b);
  }
  const lepas = () => opsi.onPutarTahan(0);
  window.addEventListener('pointerup', lepas); window.addEventListener('pointercancel', lepas);

  const galat = h('p', 'ccGalat');
  const toastWadah = h('div', 'ccToast');

  /* ----- langkah 1: gender, tab, kisi 4x2, warna ----- */
  function langkah1(): HTMLElement[] {
    const genderBar = h('div', 'ccPanel ccGender');
    genderBar.append(h('span', 'ccLabel', 'GENDER'));
    const pilihan = h('div', 'ccGenderPilih');
    for (const gd of ['pria', 'wanita'] as const) {
      const ikonG = gd === 'pria' ? '<svg viewBox="0 0 24 24"><circle cx="10" cy="14" r="5"/><path d="m19 5-5.4 5.4"/><path d="M15 5h4v4"/></svg>' : '<svg viewBox="0 0 24 24"><circle cx="12" cy="9" r="5"/><path d="M12 14v7"/><path d="M9 18h6"/></svg>';
      const ik = h('i'); ik.innerHTML = ikonG;
      const b = tombolMiring(pr.gender === gd ? 'ccGenderAktif' : 'ccGenderPasif', ik, gd.toUpperCase());
      b.onclick = () => {
        if (pr.gender === gd) return;
        opsi.klik();
        // Katalog pria dan wanita berbeda: gaya yang tidak ada di katalog gender baru diganti gaya bawaannya.
        const baru = CREATOR[gd], awal = GAYA_GENDER[gd];
        const ada = (k: KategoriCreator, id: string) => (baru[k].item as { id: string }[]).some((i) => i.id === id);
        ubah({
          gender: gd,
          gayaRambut: ada('rambut', pr.gayaRambut) ? pr.gayaRambut : awal.gayaRambut,
          gayaBaju: ada('baju', pr.gayaBaju) ? pr.gayaBaju : awal.gayaBaju,
          gayaCelana: ada('celana', pr.gayaCelana) ? pr.gayaCelana : awal.gayaCelana,
        });
        isi();
      };
      pilihan.append(b);
    }
    genderBar.append(pilihan);

    const panel = h('div', 'ccPanel ccKatalog');
    const tabs = h('div', 'ccTabs');
    for (const k of ['rambut', 'baju', 'celana', 'sepatu'] as const) {
      const b = h('button', `ccTab${k === kat ? ' on' : ''}`);
      b.innerHTML = IKON_TAB[k]; b.append(h('span', '', CREATOR[pr.gender][k].label));
      b.onclick = () => { opsi.klik(); kat = k; isi(); };
      tabs.append(b);
    }
    const data = CREATOR[pr.gender][kat] as IsiKategori<string>, kunci = KUNCI_GAYA[kat];
    const kisi = h('div', 'ccKisi');
    for (const it of data.item) {
      const dipilih = (pr[kunci] as string) === it.id;
      const b = h('button', `ccTile${dipilih ? ' on' : ''}`); b.title = it.nama;
      const cv = document.createElement('canvas'); cv.width = cv.height = 108;
      gambarPotret(cv, { ...pr, [kunci]: it.id } as Profil, FOKUS[kat]);
      b.append(cv, h('span', '', it.nama));
      if (dipilih) { const c = h('i', 'ccCentang'); c.innerHTML = CENTANG; b.append(c); }
      b.onclick = () => { opsi.klik(); ubah({ [kunci]: it.id } as Partial<Profil>); isi(); };
      kisi.append(b);
    }
    const warnaKunci = kat === 'rambut' ? 'rambut' : kat === 'baju' ? 'baju' : kat === 'celana' ? 'celana' : 'sepatu';
    const kepalaWarna = h('div', 'ccKepalaWarna');
    const aktif = data.warna.find((w) => w.warna === pr[warnaKunci]);
    kepalaWarna.append(h('span', 'ccLabel', data.judulWarna), h('span', 'ccNamaWarna', aktif?.nama ?? 'Kustom'));
    const swatch = h('div', 'ccSwatch');
    for (const w of data.warna) {
      const b = h('button', `ccWarna${w.warna === pr[warnaKunci] ? ' on' : ''}`); b.style.background = css(w.warna); b.title = w.nama; b.setAttribute('aria-label', w.nama);
      b.onclick = () => { opsi.klik(); ubah({ [warnaKunci]: w.warna } as Partial<Profil>); isi(); };
      swatch.append(b);
    }
    const bawah = h('div', 'ccWarnaBaris'); bawah.append(kepalaWarna, swatch);
    const tubuhKatalog = h('div', 'ccKatalogIsi'); tubuhKatalog.append(kisi, bawah);
    panel.append(tabs, tubuhKatalog);
    return [genderBar, panel];
  }

  /* ----- langkah 2: nama, goal, warna kulit ----- */
  function langkah2(): HTMLElement[] {
    const p = h('div', 'ccPanel ccProfil');
    const lblNama = h('label', 'ccLabel', 'NAMA KARAKTER');
    const baris = h('div', 'ccBarisNama');
    const nama = h('input', 'ccInput'); nama.maxLength = 20; nama.placeholder = 'Masukkan nama atlet...'; nama.value = pr.nama; nama.autocomplete = 'off';
    nama.oninput = () => { pr.nama = nama.value; };
    const dadu = h('button', 'ccRot ccAcak'); dadu.title = 'Acak nama';
    dadu.innerHTML = '<svg viewBox="0 0 24 24" class="amber"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor"/></svg>';
    dadu.append(h('span', '', 'ACAK'));
    dadu.onclick = () => {
      opsi.klik();
      const calon = NAMA_ACAK[pr.gender].filter((n) => n.toLowerCase() !== pr.nama.toLowerCase());
      pr.nama = calon[Math.floor(Math.random() * calon.length)] ?? NAMA_ACAK[pr.gender][0] as string;
      nama.value = pr.nama;
    };
    baris.append(nama, dadu);
    const lblGoal = h('span', 'ccLabel', 'GOAL');
    const goal = h('div', 'ccGoal');
    for (const gl of GOAL) {
      const dipilih = pr.goal === gl.id;
      const b = h('button', `ccTile ccGoalKartu${dipilih ? ' on' : ''}`);
      const ik = h('div', `ccGoalIkon${dipilih ? ' on' : ''}`); ik.innerHTML = IKON_GOAL[gl.id];
      const teks = h('div', 'ccGoalTeks'); teks.append(h('b', '', gl.nama), h('small', '', gl.ket));
      const kiri = h('div', 'ccGoalKiri'); kiri.append(ik, teks);
      const bulat = h('span', `ccBulat${dipilih ? ' on' : ''}`); if (dipilih) bulat.innerHTML = CENTANG;
      b.append(kiri, bulat);
      // Karakter baru: goal menentukan bentuk tubuh awal. Mengubah karakter lama tidak mereset tubuh.
      b.onclick = () => { opsi.klik(); ubah({ goal: gl.id, ...(opsi.ubah ? {} : { bentuk: BENTUK_GOAL[gl.id] }) }); isi(); };
      goal.append(b);
    }
    const lblKulit = h('span', 'ccLabel', 'WARNA KULIT');
    const kulit = h('div', 'ccSwatch ccSwatchKulit');
    for (const k of KULIT_CREATOR) {
      const b = h('button', `ccWarna${k === pr.kulit ? ' on' : ''}`); b.style.background = css(k); b.setAttribute('aria-label', css(k));
      b.onclick = () => { opsi.klik(); ubah({ kulit: k }); isi(); };
      kulit.append(b);
    }
    const blokNama = h('div'); blokNama.append(lblNama, baris, galat);
    const blokGoal = h('div'); blokGoal.append(lblGoal, goal);
    const blokKulit = h('div'); blokKulit.append(lblKulit, kulit);
    p.append(blokNama, blokGoal, blokKulit);
    return [p];
  }

  /* ----- langkah 3: ringkasan ----- */
  function langkah3(): HTMLElement[] {
    const p = h('div', 'ccPanel ccRingkas');
    const kartu = h('div', 'ccKartu');
    const atas = h('div', 'ccKartuAtas');
    const kiri = h('div'); kiri.append(h('span', 'ccLabel redup', 'ATLET TERDAFTAR'), h('h3', '', (pr.nama.trim() || 'ATLET').toUpperCase()));
    atas.append(kiri, h('span', 'ccChip', pr.gender.toUpperCase()));
    const gl = GOAL.find((g) => g.id === pr.goal) ?? GOAL[2]!;
    const goal = h('div', 'ccBaris');
    const gKiri = h('div'); gKiri.append(h('small', '', 'Goal Latihan'), h('b', 'amber', gl.nama));
    goal.append(gKiri, h('span', 'ccKetGoal', gl.ket));
    const kisi = h('div', 'ccKisi2');
    for (const k of ['rambut', 'baju', 'celana', 'sepatu'] as const) {
      const data = CREATOR[pr.gender][k] as IsiKategori<string>;
      const sel = h('div', 'ccBaris kecil');
      const titikWarna = h('i', 'ccTitikWarna'); titikWarna.style.background = css(pr[k]);
      const isiSel = h('div'); isiSel.append(h('small', '', data.label.charAt(0) + data.label.slice(1).toLowerCase()));
      const nm = h('div', 'ccNamaItem'); nm.append(titikWarna, h('b', '', data.item.find((i) => i.id === pr[KUNCI_GAYA[k]])?.nama ?? '-'));
      isiSel.append(nm); sel.append(isiSel); kisi.append(sel);
    }
    const siap = h('div', 'ccSiap'); siap.append(h('i'), 'Karakter siap memasuki ', h('strong', '', 'Gym World 3D'));
    kartu.append(atas, goal, kisi, siap);
    p.append(kartu, h('p', 'ccCatatan', 'Semua gaya rambut, pakaian, sepatu, dan warna bisa diubah lagi kapan saja lewat Settings > Ubah karakter.'), galat);
    return [p];
  }

  function isi(): void {
    judulLangkah.textContent = ['', 'STEP 1: BUAT KARAKTER', 'STEP 2: PROFIL ATLET', 'STEP 3: SIAP BERLATIH'][langkah] ?? '';
    titik.replaceChildren();
    for (let n = 1; n <= 3; n++) {
      if (n > 1) titik.append(h('i', n <= langkah ? 'on' : ''), h('i'));
      const b = h('button', n === langkah ? 'aktif' : n < langkah ? 'lewat' : '', String(n));
      b.onclick = () => { opsi.klik(); langkah = n; galat.textContent = ''; isi(); };
      titik.append(b);
    }
    isiAtas.replaceChildren(...(langkah === 1 ? langkah1() : langkah === 2 ? langkah2() : langkah3()));
    balik.hidden = langkah === 1 && !opsi.ubah;
    (balik.firstElementChild as HTMLElement).replaceChildren(h('em', '', '«'), langkah === 1 ? 'BATAL' : 'KEMBALI');
    (lanjut.firstElementChild as HTMLElement).replaceChildren(langkah === 3 ? (opsi.ubah ? 'SIMPAN' : 'MULAI MAIN') : 'LANJUT', h('em', '', '»'));
  }

  balik.onclick = () => { opsi.klik(); if (langkah === 1) { opsi.ubah?.onBatal(); return; } langkah -= 1; galat.textContent = ''; isi(); };
  lanjut.onclick = async () => {
    opsi.klik();
    if (langkah < 3) {
      if (langkah === 2 && !validasiNama()) return;
      langkah += 1; isi(); return;
    }
    if (!validasiNama()) { langkah = 2; isi(); validasiNama(); return; }
    lanjut.disabled = true;
    opsi.onRayakan();
    const n = pr.nama.trim();
    toastWadah.replaceChildren();
    const t = h('div', 'ccPanel ccToastIsi'); t.append(h('i'), `${n.toUpperCase()} (${GOAL.find((g) => g.id === pr.goal)?.nama ?? ''}) siap masuk ke Gym World 3D!`);
    toastWadah.append(t);
    await new Promise((r) => setTimeout(r, 1100));
    const g = await opsi.onSelesai({ ...pr, nama: n });
    if (typeof g === 'string') { galat.textContent = g; lanjut.disabled = false; toastWadah.replaceChildren(); }
  };
  function validasiNama(): boolean {
    const n = pr.nama.trim();
    if (!n) { galat.textContent = 'Isi nama dulu.'; return false; }
    if (!NAMA_VALID.test(n)) { galat.textContent = 'Nama 2 sampai 20 karakter: huruf, angka, spasi, titik, garis bawah, atau strip.'; return false; }
    galat.textContent = '';
    return true;
  }
  isi();
  const wadah = h('div', 'cc');
  wadah.append(logoStudio(), kananAtas, aside, putar, toastWadah);
  tampil(wadah);
}

/* ---------- pilih club ---------- */
export function layarClub(opsi: {
  profil: Profil; lv: number; terpilih: string;
  /** gambar pratinjau (URL data) tiap club; kosong = tanpa foto */
  pratinjau: Record<string, string>;
  onPilih: (id: string) => void; onMain: (id: string) => void; onKeluar: () => void;
  /** pil profil diklik: buka panel detail akun */
  onAkun: () => void;
}): void {
  let id = opsi.terpilih;
  const atas = h('div', 'profilBar');
  const info = h('button', 'info'); info.title = 'Detail akun';
  info.onclick = () => opsi.onAkun();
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
  tampil(logoStudio(), atas, p);
}
