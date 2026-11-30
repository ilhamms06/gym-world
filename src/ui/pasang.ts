/**
 * Pemasangan PWA dan layar penuh di HP. Di browser HP bilah alamat memakan sebagian layar landscape yang sudah pendek, jadi:
 * - Android/Chrome: game meminta layar penuh pada sentuhan pertama, dan banner menawarkan pemasangan lewat
 *   `beforeinstallprompt` (setelah dipasang, manifest membuka game layar penuh).
 * - iPhone/iPad Safari: tidak ada API layar penuh maupun prompt pemasangan, jadi banner menunjukkan langkah
 *   "Bagikan > Tambah ke Layar Utama". Hanya dari layar utama Safari menyembunyikan bilahnya.
 * Banner hanya muncul di layar menu (masuk dan pilih club), bukan di tengah permainan.
 */

interface PromptPasang extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const KUNCI_TUTUP = 'gw-pasang-tutup';
// Banner yang ditutup muncul lagi setelah seminggu: cukup jarang untuk tidak mengganggu, cukup sering untuk pemain baru di HP lama.
const JEDA_TUTUP = 7 * 24 * 3600 * 1000;

let tertunda: PromptPasang | null = null;
let banner: HTMLElement | null = null;

const sentuh = (): boolean => matchMedia('(pointer:coarse)').matches;
export const terpasang = (): boolean =>
  matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const ios = (): boolean => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
/** Layar penuh bisa diminta (Android, iPad). iPhone Safari tidak punya API ini. */
const bisaPenuh = (): boolean => !!document.fullscreenEnabled && sentuh() && !terpasang();
/** Ada cara memasang: prompt bawaan, atau langkah manual di HP. */
export const bisaDipasang = (): boolean => !terpasang() && (tertunda !== null || sentuh());

function h<K extends keyof HTMLElementTagNameMap>(tag: K, kelas = '', teks = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (kelas) e.className = kelas;
  if (teks) e.textContent = teks;
  return e;
}

function ditutupBaru(): boolean {
  try { return Date.now() - Number(localStorage.getItem(KUNCI_TUTUP) ?? 0) < JEDA_TUTUP; } catch { return false; }
}

const IKON_BAGIKAN = '<svg viewBox="0 0 24 24"><path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>';
const IKON_TAMBAH = '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8M8 12h8"/></svg>';
const IKON_MENU = '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="12" cy="19" r="1.4"/></svg>';

/** Langkah pemasangan manual (iOS, atau browser tanpa prompt bawaan). */
function panduan(): void {
  const latar = h('div', 'ccModal');
  const kartu = h('div', 'ccPanel ccPanduan');
  const langkah: [string, string][] = ios()
    ? [[IKON_BAGIKAN, 'Ketuk tombol <b>Bagikan</b> di bilah Safari.'], [IKON_TAMBAH, 'Pilih <b>Tambah ke Layar Utama</b>, lalu <b>Tambah</b>.']]
    : [[IKON_MENU, 'Buka <b>menu browser</b> (titik tiga).'], [IKON_TAMBAH, 'Pilih <b>Instal aplikasi</b> atau <b>Tambahkan ke layar utama</b>.']];
  const daftar = h('ol', 'ccPanduanDaftar');
  for (const [ikon, teks] of langkah) {
    const li = h('li'); const i = h('span', 'ccPanduanIkon'); i.innerHTML = ikon; const t = h('span'); t.innerHTML = teks;
    li.append(i, t); daftar.append(li);
  }
  const tutup = h('button', 'ccMiring ccUtama ccKecil'); tutup.append(h('span', '', 'MENGERTI'));
  tutup.onclick = () => latar.remove();
  latar.onclick = (e) => { if (e.target === latar) latar.remove(); };
  kartu.append(h('span', 'ccLabel', 'PASANG GYM WORLD'), h('p', '', 'Buka Gym World dari layar utama HP supaya main layar penuh tanpa bilah browser.'), daftar, tutup);
  latar.append(kartu);
  document.body.append(latar);
}

/** Tombol pasang: prompt bawaan kalau ada, kalau tidak tampilkan langkah manual. */
export async function pasang(): Promise<void> {
  if (tertunda) {
    const p = tertunda; tertunda = null;
    await p.prompt();
    const { outcome } = await p.userChoice;
    if (outcome === 'accepted') tutupBanner(false);
    return;
  }
  panduan();
}

function tutupBanner(ingat: boolean): void {
  banner?.remove(); banner = null;
  if (ingat) try { localStorage.setItem(KUNCI_TUTUP, String(Date.now())); } catch { /* tanpa penyimpanan banner muncul lagi lain kali, tidak apa-apa */ }
}

function tampilkanBanner(): void {
  if (banner || !bisaDipasang() || ditutupBaru()) return;
  const b = h('div', 'ccPanel ccPasang');
  const ikon = h('img'); ikon.src = '/ikon/ikon-192.png'; ikon.alt = '';
  const teks = h('div', 'ccPasangTeks');
  teks.append(h('b', '', 'Pasang Gym World'), h('span', '', 'Main layar penuh, tanpa bilah browser, langsung dari layar utama.'));
  const tombol = h('button', 'ccMiring ccUtama ccKecil'); tombol.append(h('span', '', 'PASANG'));
  tombol.onclick = () => { void pasang(); };
  const x = h('button', 'ccPasangX'); x.setAttribute('aria-label', 'Tutup');
  x.innerHTML = '<svg viewBox="0 0 24 24"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  x.onclick = () => tutupBanner(true);
  b.append(ikon, teks, tombol, x);
  document.body.append(b);
  banner = b;
}

// Kalau pemain keluar dari layar penuh sendiri (tombol kembali), jangan dipaksa masuk lagi pada sentuhan berikutnya.
let keluarSendiri = false;
export async function masukPenuh(): Promise<void> {
  if (!bisaPenuh() || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Kunci orientasi hanya diizinkan saat layar penuh; HUD dirancang untuk landscape.
    await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {});
  } catch { /* ditolak browser: tetap main di jendela biasa */ }
}
export function alihPenuh(): void {
  if (document.fullscreenElement) { keluarSendiri = true; void document.exitFullscreen(); } else { keluarSendiri = false; void masukPenuh(); }
}

export function pasangPwa(): void {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    tertunda = e as PromptPasang;
    if (document.body.dataset.mode === 'daftar' || document.body.dataset.mode === 'club') tampilkanBanner();
  });
  window.addEventListener('appinstalled', () => { tertunda = null; tutupBanner(false); });
  if (bisaPenuh()) {
    document.body.classList.add('bisaPenuh');
    // Layar penuh butuh gestur pengguna; sentuhan pertama di mana pun cukup.
    document.addEventListener('pointerup', () => { if (!keluarSendiri) void masukPenuh(); }, { capture: true });
    document.addEventListener('fullscreenchange', () => {
      document.body.classList.toggle('penuh', !!document.fullscreenElement);
      if (!document.fullscreenElement) keluarSendiri = true;
    });
  }
}

/** Dipanggil setiap ganti mode: banner hanya di layar menu. */
export function bannerUntukMode(mode: string): void {
  if (mode === 'daftar' || mode === 'club') tampilkanBanner(); else { banner?.remove(); banner = null; }
}
