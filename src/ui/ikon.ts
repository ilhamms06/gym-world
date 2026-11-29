/** Ikon SVG sederhana (24x24, warna dari `currentColor`). String statis buatan sendiri, aman untuk innerHTML. */
const P = (d: string, extra = '') => `<path d="${d}" ${extra}/>`;
const garis = (d: string, w = 2.4) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;

const ISI: Record<string, string> = {
  dumbbell: P('M2.5 9h2.2v6H2.5zM5.7 7h2.2v10H5.7zM7.9 11h8.2v2H7.9zM16.1 7h2.2v10h-2.2zM19.3 9h2.2v6h-2.2z'),
  bolt: P('M13.5 2 4.5 13.5h6L9.5 22l9-11.5h-6z'),
  api: P('M12 2c1 4 5.5 6 5.5 11a5.5 5.5 0 0 1-11 0c0-2 1-3.4 2.3-4.6.1 2 1 3 2.2 3.2C10.6 8.5 10.8 5 12 2z'),
  hati: P('M12 21s-8.5-5.5-8.5-11.4A4.6 4.6 0 0 1 12 7.3a4.6 4.6 0 0 1 8.5 2.3C20.5 15.500 12 21 12 21z'),
  bintang: P('m12 2.5 2.8 6 6.5.7-4.900 4.400 1.400 6.400L12 16.700 6.200 20l1.400-6.400L2.700 9.200l6.500-.7z'),
  tas: `<rect x="5" y="7" width="14" height="14" rx="4" fill="currentColor"/><path d="M9 7V5.500A3 3 0 0 1 12 3a3 3 0 0 1 3 2.500V7" fill="none" stroke="currentColor" stroke-width="2.200"/><rect x="8.500" y="14" width="7" height="4.500" rx="1.600" fill="none" stroke="var(--ikon-lubang,#1F3FA8)" stroke-width="1.800"/>`,
  gir: `<circle cx="12" cy="12" r="4.600" fill="none" stroke="currentColor" stroke-width="3"/><g stroke="currentColor" stroke-width="3.200" stroke-linecap="round">${[0, 45, 90, 135].map((a) => `<path d="M12 2.800v2.600M12 18.600v2.600" transform="rotate(${a} 12 12)"/>`).join('')}</g>`,
  orang: `<circle cx="12" cy="8" r="4" fill="currentColor"/>${P('M4 21c0-4.500 3.600-7 8-7s8 2.500 8 7z')}`,
  jam: `<circle cx="12" cy="12" r="8.500" fill="none" stroke="currentColor" stroke-width="2.400"/>${garis('M12 7v5.500l3.500 2')}`,
  panah: garis('M9 5l7 7-7 7', 3.200),
  kiri: garis('M15 5l-7 7 7 7', 3.200),
  kanan: garis('M9 5l7 7-7 7', 3.200),
  keluar: `${garis('M10 4H5v16h5')}${garis('M9 12h11M16 8l4 4-4 4')}`,
  rambut: P('M3.500 14.500C3.500 8 7 4 12 4s8.500 4 8.500 10.500c-2.200-2.300-4.400-3.500-6.800-4.200-1.200 2.300-4.300 3.800-10.200 4.200z'),
  baju: P('M8.500 3 3 6l2.200 4.300L8 9v12h8V9l2.800 1.300L21 6l-5.500-3c-.8 1.800-2 2.800-3.500 2.800S9.300 4.800 8.500 3z'),
  celana: P('M5.500 3.500h13l1.200 17h-5.800L12 11.500l-1.900 9H4.300z'),
  sepatu: P('M2.500 15.500c4.200 0 5.500-4 6.500-6.500l3.200 2.200c1 1 3.200 1.200 5.200 2 3 1 4.100 1.800 4.100 4.300V19H2.500z'),
  tubuh: `<circle cx="12" cy="5" r="2.800" fill="currentColor"/>${P('M7 21v-8.500L4.500 14 3.500 12 9 8.500h6l5.500 3.500-1 2-2.500-1.500V21h-2.500v-6h-3v6z')}`,
  nama: `${P('M4 20h4l11-11-4-4L4 16z')}`,
  /* ikon berwarna untuk HUD: warnanya tetap, tidak mengikuti currentColor */
  lengan: `<path d="M3.5 16.2c0-2.6 1.4-4.4 3.3-5.3l2.3-4.7c.6-1.3 2.4-1.3 2.9.1l.4 1.3-1.9 2.7c1.7-.8 3.6-.6 5 .5 2.6-1 5.5.9 5.5 3.8 0 3.1-2.7 5.7-6.2 5.7H7.7c-2.3 0-4.2-1.8-4.2-4.1z" fill="#FFC9A0" stroke="#A85A30" stroke-width="1.5" stroke-linejoin="round"/><path d="M13.2 12.4c1.1.2 2 1 2.3 2" fill="none" stroke="#A85A30" stroke-width="1.3" stroke-linecap="round"/>`,
  petir: `<path d="M13.8 1.8 4.2 13.6h6.3L9.3 22.2l9.7-12h-6.4z" fill="#FFD43B" stroke="#B87A00" stroke-width="1.4" stroke-linejoin="round"/><path d="M12.6 4.6 8.3 10.2" stroke="#FFF6C8" stroke-width="1.3" stroke-linecap="round"/>`,
  nyala: `<path d="M12 1.8c1.2 4.2 6.2 6.3 6.2 11.7a6.2 6.2 0 0 1-12.4 0c0-2.2 1.1-3.8 2.6-5.1.1 2.2 1.1 3.3 2.4 3.5C10.4 8.8 10.7 5 12 1.8z" fill="#FF6A1A" stroke="#A8300A" stroke-width="1.4" stroke-linejoin="round"/><path d="M12 11.2c.8 2 3 3 3 5.3a3 3 0 0 1-6 0c0-1.3.6-2.2 1.4-2.9.2 1 .6 1.4 1.1 1.5-.2-1.3 0-2.7.5-3.9z" fill="#FFD43B"/>`,
  jantung: `<path d="M12 21.2s-9-5.8-9-12.1A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9 2.5c0 6.3-9 12.1-9 12.1z" fill="#FF3B5C" stroke="#A3102C" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.6 8.4c.6-1.2 1.8-1.8 3-1.6" fill="none" stroke="#FFC2CD" stroke-width="1.6" stroke-linecap="round"/>`,
  obrol: `<path d="M5 4.5h14A2.5 2.5 0 0 1 21.5 7v8.5A2.5 2.5 0 0 1 19 18h-8.2l-4.8 3.6V18H5a2.5 2.5 0 0 1-2.5-2.5V7A2.5 2.5 0 0 1 5 4.5z" fill="#fff"/><circle cx="8" cy="11.3" r="1.5" fill="#2A7BE8"/><circle cx="12" cy="11.3" r="1.5" fill="#2A7BE8"/><circle cx="16" cy="11.3" r="1.5" fill="#2A7BE8"/>`,
  senyum: `<circle cx="12" cy="12" r="9.5" fill="#FFF1A8" stroke="#9A6400" stroke-width="1.6"/><ellipse cx="8.7" cy="10" rx="1.3" ry="1.7" fill="#6B3E00"/><ellipse cx="15.3" cy="10" rx="1.3" ry="1.7" fill="#6B3E00"/><path d="M7.3 13.6c1.2 2.4 2.8 3.5 4.7 3.5s3.5-1.1 4.7-3.5z" fill="#6B3E00"/>`,
  grup: `<circle cx="8.2" cy="8" r="3.2" fill="#fff"/><path d="M2.2 19.5c0-3.6 2.7-5.8 6-5.8s6 2.2 6 5.8z" fill="#fff"/><circle cx="16.4" cy="9" r="2.7" fill="#fff" opacity=".85"/><path d="M15.2 13.9c.4-.1.8-.1 1.2-.1 2.9 0 5.4 2 5.4 5.2h-5.9c0-2-.3-3.7-.7-5.1z" fill="#fff" opacity=".85"/>`,
};

export type NamaIkon = keyof typeof ISI;

export function ikon(nama: NamaIkon, ukuran = 20): string {
  return `<svg class="ikon" viewBox="0 0 24 24" width="${ukuran}" height="${ukuran}" aria-hidden="true">${ISI[nama] ?? ''}</svg>`;
}

/** Isi semua elemen `[data-ikon]` di dokumen dengan ikonnya (ukuran dari `data-ukuran`, baku 20). */
export function pasangIkon(akar: ParentNode = document): void {
  for (const e of Array.from(akar.querySelectorAll<HTMLElement>('[data-ikon]'))) {
    e.innerHTML = ikon(e.dataset.ikon as NamaIkon, Number(e.dataset.ukuran) || 20);
  }
}
