/**
 * Panel mini-game saat memakai alat (prototipe pemilik: minigame-hud). Hanya tampilan dan masukan: posisi jarum, pace,
 * napas, dan pewaktu tick. Hadiahnya dihitung `sim/latihan.ts` lewat callback, oleh main.ts (lokal) dan server (akun).
 */
import type { DefAlat } from '../data/alat';
import { MAIN_ALAT, MINI, type JenisMain, type Nilai } from '../data/mini';
import { nilaiKetukan, nilaiNapas, type HasilMain } from '../sim/latihan';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const sentuh = (): boolean => matchMedia('(pointer:coarse)').matches;

const IKON: Record<JenisMain | 'dumbbell', string> = {
  kardio: '<svg class="ik" viewBox="0 0 24 24"><circle cx="15" cy="4" r="2"/><path d="M10 22h10"/><path d="m7 17 4-4 3 3 3-5"/><path d="M4 19h16l2-3"/></svg>',
  beban: '<svg class="ik" viewBox="0 0 24 24"><path d="M6 6v12"/><path d="M18 6v12"/><path d="M3 9v6"/><path d="M21 9v6"/><path d="M6 12h12"/></svg>',
  dumbbell: '<svg class="ik" viewBox="0 0 24 24"><path d="m6.5 6.5 11 11"/><path d="m21 21-1-1"/><path d="m3 3 1 1"/><path d="m18 22 4-4"/><path d="m2 6 4-4"/><path d="m3 10 7-7"/><path d="m14 21 7-7"/></svg>',
  yoga: '<svg class="ik" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
  sofa: '<svg class="ik" viewBox="0 0 24 24"><path d="M20 9V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v3"/><path d="M2 11v5a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H6v-2a2 2 0 0 0-4 0Z"/><path d="M4 18v2"/><path d="M20 18v2"/></svg>',
};
const LABEL_NILAI: Record<Nilai, string> = { sempurna: 'SEMPURNA', bagus: 'BAGUS', oke: 'OKE', meleset: 'MELESET' };

export interface OpsiMini {
  saatRep(nilai: Nilai): void;
  saatTick(diZona: boolean): void;
  saatNapas(nilai: 'sempurna' | 'tenang' | 'gagal'): void;
  saatSofa(): void;
  saatKeluar(): void;
}

export interface Mini {
  mulai(a: DefAlat): void;
  akhiri(): void;
  aktif(): boolean;
  tekan(): void;
  lepas(): void;
  /** Satu bingkai: jarum, pace, napas, dan pewaktu tick. */
  perbarui(dt: number, energi: number): void;
  /** Catat hasil yang baru diterima supaya angka sesi (jarak, rep, kombo, XP) ikut naik. */
  catat(h: HasilMain, nilai?: Nilai): void;
  /** Laju animasi tubuh: rep memompa, pace menentukan laju lari, napas menentukan lengan yoga. */
  lajuAnimasi(): number;
}

export function pasangMini(o: OpsiMini): Mini {
  let alat: DefAlat | null = null, jenis: JenisMain = 'beban';
  const s = { utama: 0, kombo: 0, xp: 0, jarum: 0.15, arah: 1, zona: [0.39, 0.22] as readonly [number, number], pace: 0.52, tTick: 0, rep: 0, menahan: false, napas: 0, tSofa: 0 };
  const hud = $('mgHud'), jarum = $('mgJarum'), zona = $('mgZona'), umpan = $('mgUmpan');

  const angka = (): void => {
    if (!alat) return;
    const [v1, v2, v3] = [$('mgV1'), $('mgV2'), $('mgV3')];
    if (jenis === 'kardio') { v1.textContent = `${Math.floor(s.utama)} m`; v2.textContent = `${(4 + s.pace * 10).toFixed(1)} km/j`; v3.textContent = `+${s.xp} XP`; }
    else if (jenis === 'beban') { v1.textContent = String(s.utama); v2.textContent = `x${s.kombo}`; v3.textContent = `+${s.xp} XP`; }
    else if (jenis === 'yoga') { v1.textContent = String(s.utama); v3.textContent = `+${s.xp} XP`; }
  };
  const label = (l1: string, l2: string, l3: string): void => { $('mgL1').textContent = l1; $('mgL2').textContent = l2; $('mgL3').textContent = l3; };

  const m: Mini = {
    mulai(a) {
      alat = a; jenis = MAIN_ALAT[a.jenis];
      Object.assign(s, { utama: 0, kombo: 0, xp: 0, jarum: 0.15, arah: 1, pace: MINI.kardio.awal, tTick: 0, rep: 0, menahan: false, napas: 0, tSofa: 0 });
      hud.dataset.jenis = jenis; hud.hidden = false; document.body.classList.add('diAlat');
      const ringan = a.jenis === 'rak' || a.jenis === 'cable';
      $('mgIkon').innerHTML = IKON[ringan ? 'dumbbell' : jenis];
      $('mgJudul').textContent = a.nama;
      umpan.className = 'mgUmpan'; umpan.textContent = 'Siap';
      const hp = sentuh();
      if (jenis === 'kardio') {
        $('mgSub').textContent = hp ? 'Ketuk tombol untuk menjaga jarum di zona hijau' : 'Tekan Spasi untuk menjaga jarum di zona hijau';
        label('Jarak', 'Pace', 'XP Kardio'); $('mgAksiLabel').textContent = 'LANGKAH';
        s.zona = MINI.kardio.zona;
      } else if (jenis === 'beban') {
        $('mgSub').textContent = ringan ? 'Pas-kan ketukanmu di zona target' : hp ? 'Ketuk saat jarum melewati tengah' : 'Tekan Spasi saat jarum melewati tengah';
        umpan.textContent = hp ? 'Ketuk saat jarum di zona hijau' : 'Tekan Spasi saat jarum di zona hijau';
        label(ringan ? 'Curl' : 'Rep', 'Kombo', 'XP Kekuatan'); $('mgAksiLabel').textContent = ringan ? 'CURL' : 'ANGKAT';
        s.zona = MINI.beban.zona[a.jenis] ?? [0.39, 0.22];
      } else if (jenis === 'yoga') {
        $('mgSub').textContent = hp ? 'Tahan tombol untuk menarik napas, lepas di cincin' : 'Tahan Spasi untuk menarik napas, lepas di cincin putus-putus';
        label('Napas', 'Energi', 'XP Lentur'); $('mgAksiLabel').textContent = 'TAHAN NAPAS';
        $('mgNapasLabel').textContent = 'TAHAN'; $('mgUmpanYoga').textContent = hp ? 'Tahan tombol untuk menarik napas' : 'Tahan Spasi untuk menarik napas';
      } else {
        $('mgSub').textContent = 'Energi pulih cepat';
        label('Energi', 'Pemulihan', 'Status'); $('mgV2').textContent = `+${MINI.sofa.energiPerDetik}/dtk`;
      }
      zona.style.left = `${s.zona[0] * 100}%`; zona.style.width = `${s.zona[1] * 100}%`;
      angka();
    },
    akhiri() { alat = null; hud.hidden = true; document.body.classList.remove('diAlat'); },
    aktif: () => alat !== null,
    tekan() {
      if (!alat) return;
      $('mgAksi').classList.add('tekan');
      if (jenis === 'kardio') { s.pace = Math.min(MINI.kardio.maks, s.pace + MINI.kardio.naik); s.rep = 0.6; }
      else if (jenis === 'beban') {
        const n = nilaiKetukan(s.jarum, s.zona);
        umpan.className = `mgUmpan dinilai ${n}`; umpan.textContent = LABEL_NILAI[n];
        if (n === 'meleset' || n === 'oke') s.kombo = 0; else s.kombo += 1;
        if (n !== 'meleset') s.rep = 1;
        o.saatRep(n);
      } else if (jenis === 'yoga') { s.menahan = true; $('mgNapasLabel').textContent = 'TARIK'; }
    },
    lepas() {
      $('mgAksi').classList.remove('tekan');
      if (!alat || jenis !== 'yoga' || !s.menahan) return;
      s.menahan = false; $('mgNapasLabel').textContent = 'TAHAN';
      const n = nilaiNapas(s.napas);
      $('mgUmpanYoga').textContent = n === 'sempurna' ? `Zen Sempurna (+${MINI.yoga.energi} Energi)` : n === 'tenang' ? `Napas Tenang (+${MINI.yoga.energi} Energi)`
        : s.napas < MINI.yoga.jendela[0] ? 'Terlalu cepat: tahan sampai cincin' : 'Terlalu lama: lepas di puncak';
      s.napas = 0;
      o.saatNapas(n);
    },
    perbarui(dt, energi) {
      if (!alat) return;
      s.rep = Math.max(0, s.rep - dt * 1.9);
      if (jenis === 'kardio') {
        const k = MINI.kardio;
        s.pace = Math.max(k.min, s.pace - dt * k.turun);
        jarum.style.left = `${s.pace * 100}%`;
        const diZona = s.pace >= k.zona[0] && s.pace <= k.zona[0] + k.zona[1];
        umpan.className = `mgUmpan${diZona ? ' zona' : ''}`;
        umpan.textContent = diZona ? 'Di zona target: jarak & XP bertambah' : s.pace < k.zona[0] ? (sentuh() ? 'Ketuk LANGKAH untuk mempercepat' : 'Tekan LANGKAH untuk mempercepat') : 'Pelankan sedikit';
        s.tTick += dt;
        if (s.tTick >= k.tickDetik) { s.tTick = 0; o.saatTick(diZona); }
        angka();
      } else if (jenis === 'beban') {
        const laju = alat.jenis === 'bench' || alat.jenis === 'smith' ? MINI.beban.lajuBerat : MINI.beban.lajuRingan;
        s.jarum += s.arah * dt * laju;
        if (s.jarum >= 0.96) { s.jarum = 0.96; s.arah = -1; }
        if (s.jarum <= 0.04) { s.jarum = 0.04; s.arah = 1; }
        jarum.style.left = `${s.jarum * 100}%`;
      } else if (jenis === 'yoga') {
        const y = MINI.yoga;
        s.napas = s.menahan ? Math.min(y.maks, s.napas + dt * y.naik) : Math.max(0, s.napas - dt * y.turun);
        $('mgNapas').style.transform = `scale(${0.55 + s.napas * 1.85})`;
        if (s.menahan && s.napas >= y.jendela[0] && s.napas <= y.jendela[1] - 0.02) $('mgNapasLabel').textContent = 'LEPAS';
        $('mgV2').textContent = `${Math.ceil(energi)}%`;
      } else {
        s.tSofa += dt;
        $('mgV1').textContent = `${Math.ceil(energi)}%`;
        $('mgV3').textContent = energi >= 100 ? 'Penuh' : 'Istirahat';
        if (s.tSofa >= 1) { s.tSofa = 0; if (energi < 100) o.saatSofa(); }
      }
    },
    catat(h) {
      if (!alat) return;
      s.xp += h.xp;
      if (jenis === 'kardio') s.utama += h.jarak;
      else if ((jenis === 'beban' || jenis === 'yoga') && h.xp > 0) s.utama += 1;
      angka();
    },
    lajuAnimasi() {
      if (!alat) return 1;
      if (jenis === 'kardio') return 0.5 + s.pace * 1.4;
      if (jenis === 'beban') return s.rep > 0 ? 1.6 : 0.12;
      if (jenis === 'yoga') return 0.25 + s.napas * 1.4;
      return 1;
    },
  };
  $('mgKeluar').addEventListener('click', () => o.saatKeluar());
  const aksi = $('mgAksi');
  aksi.addEventListener('pointerdown', (e) => { e.preventDefault(); m.tekan(); });
  window.addEventListener('pointerup', () => { if (alat) m.lepas(); });
  window.addEventListener('pointercancel', () => { if (alat) m.lepas(); });
  return m;
}
