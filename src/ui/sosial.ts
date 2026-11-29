/** Tombol chat, emote, dan daftar pemain di bawah layar. Hanya menangkap masukan; yang mengirim dan menampilkan ada di main.ts. */
import { EMOTE_KODE, type EmoteKode } from '../sim/protokol';
import { GAMBAR_EMOTE, NAMA_EMOTE } from '../render/gelembung';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export interface OpsiSosial {
  saatChat: (teks: string) => void;
  saatEmote: (kode: EmoteKode) => void;
  saatPemain: () => void;
}

export function pasangSosial(o: OpsiSosial): void {
  const tray = $('emoteTray'), bar = $<HTMLFormElement>('chatBar'), input = $<HTMLInputElement>('chatInput');
  for (const kode of EMOTE_KODE) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = GAMBAR_EMOTE[kode]; b.title = NAMA_EMOTE[kode]; b.setAttribute('aria-label', NAMA_EMOTE[kode]);
    b.onclick = () => { tray.hidden = true; o.saatEmote(kode); };
    tray.append(b);
  }
  const tutupChat = (): void => { bar.hidden = true; input.blur(); };
  $('tombolChat').onclick = () => { tray.hidden = true; bar.hidden = !bar.hidden; if (!bar.hidden) input.focus(); else input.blur(); };
  $('tombolEmote').onclick = () => { bar.hidden = true; tray.hidden = !tray.hidden; };
  $('tombolPemain').onclick = () => { tray.hidden = true; tutupChat(); o.saatPemain(); };
  bar.onsubmit = (e) => {
    e.preventDefault();
    const teks = input.value.trim();
    if (teks) o.saatChat(teks);
    input.value = ''; tutupChat();
  };
  input.addEventListener('keydown', (e) => { if (e.key === 'Escape') tutupChat(); e.stopPropagation(); });
}

/** Tombol sosial hanya berguna saat tersambung ke ruang. */
export function tampilkanSosial(aktif: boolean): void {
  if (aktif) document.body.dataset.online = '1'; else { delete document.body.dataset.online; $('emoteTray').hidden = true; $('chatBar').hidden = true; }
}
