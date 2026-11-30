/**
 * Efek suara prosedural dengan Web Audio: tanpa berkas audio, sama seperti prototipe pemilik (SFX di
 * gymworld_new_ui_mechanic.html). Konteks audio dibuat saat suara pertama diminta, karena peramban baru mengizinkannya
 * setelah ada sentuhan atau tombol dari pemain.
 */
const KUNCI = 'gw-suara';
let ctx: AudioContext | null = null;
let nyala = (() => { try { return localStorage.getItem(KUNCI) !== '0'; } catch { return true; } })();

export const suaraNyala = (): boolean => nyala;
export function aturSuara(v: boolean): void {
  nyala = v;
  try { localStorage.setItem(KUNCI, v ? '1' : '0'); } catch { /* penyimpanan diblokir: pilihan berlaku selama sesi */ }
}

function siapkan(): AudioContext | null {
  if (!ctx) {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) ctx = new Ctx();
  }
  if (ctx?.state === 'suspended') ctx.resume().catch(() => undefined);
  return ctx;
}

function nada(frek: number, jenis: OscillatorType = 'sine', lama = 0.11, kuat = 0.12, geserKe: number | null = null, tunda = 0): void {
  if (!nyala) return;
  const c = siapkan();
  if (!c) return;
  const t = c.currentTime + tunda;
  const osc = c.createOscillator(), gain = c.createGain();
  osc.type = jenis;
  osc.frequency.setValueAtTime(frek, t);
  if (geserKe) osc.frequency.exponentialRampToValueAtTime(geserKe, t + lama);
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(kuat, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, t + lama);
  osc.connect(gain); gain.connect(c.destination);
  osc.start(t); osc.stop(t + lama + 0.02);
}

export const sfx = {
  klik: () => nada(540, 'sine', 0.07, 0.1, 720),
  lompat: () => nada(300, 'triangle', 0.13, 0.12, 590),
  ding: () => nada(660, 'sine', 0.14, 0.12, 880),
  sempurna: () => { nada(587.33, 'triangle', 0.11, 0.13); nada(880, 'triangle', 0.15, 0.14, null, 0.055); nada(1174.66, 'sine', 0.2, 0.12, null, 0.11); },
  meleset: () => nada(220, 'triangle', 0.15, 0.09, 145),
  koin: () => { nada(987.77, 'sine', 0.08, 0.1); nada(1318.51, 'sine', 0.16, 0.11, null, 0.065); },
  isiUlang: () => nada(440, 'sine', 0.22, 0.09, 640),
  naikLevel: () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => nada(f, 'triangle', 0.22, 0.13, null, i * 0.085)); },
};
