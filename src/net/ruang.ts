/**
 * Sambungan ke server ruang multiplayer: mencari ruang yang masih muat, membuka WebSocket, mengirim hello dan posisi,
 * dan meneruskan pesan server ke pemanggil. Menyambung ulang sendiri dengan jeda bertambah kalau putus.
 */
import { HZ_SIARAN, type EmoteKode, type Hello, type InfoPemain, type PesanServer, type PoseKode, type Siaran } from '../sim/protokol';
import type { KategoriGaya, Nilai } from '../data/mini';
import type { Pemain } from '../sim/state';

export type StatusRuang = 'menyambung' | 'online' | 'putus' | 'ditolak';

export interface OpsiRuang {
  /** alamat server tanpa jalur, misalnya ws://localhost:8787 */
  wsUrl: string;
  club: string;
  /** data hello terbaru: token Supabase (akun) atau nama dan penampilan (tamu, hanya di pengembangan) */
  ambilHello: () => Promise<Omit<Hello, 't' | 'club'>>;
  saatStatus: (s: StatusRuang, pesan?: string) => void;
  /** `saya` ada untuk pemain akun: progres resmi dari server, menggantikan yang ada di klien. */
  saatMasuk: (id: string, pemain: InfoPemain[], saya?: Pemain) => void;
  saatDatang: (p: InfoPemain) => void;
  saatPergi: (id: string) => void;
  saatSnap: (p: Siaran[]) => void;
  saatKlaim: (m: Extract<PesanServer, { t: 'klaim' }>) => void;
  saatLepas: (alat: string) => void;
  saatDitolak: (alat: string, alasan: string) => void;
  saatKoreksi: (x: number, y: number, z: number) => void;
  saatSelesai: (m: Extract<PesanServer, { t: 'selesaiOk' }>) => void;
  saatChat: (id: string, teks: string) => void;
  saatEmote: (id: string, kode: EmoteKode) => void;
  /** Server menolak chat kita: 'terlalu cepat', 'terlalu banyak', atau isinya tidak lolos saring. */
  saatChatDitolak: (alasan: string) => void;
  saatAntre: (alat: string, urutan: number) => void;
  saatAntreBatal: (alat: string, alasan: string) => void;
  saatGiliran: (alat: string, detik: number) => void;
  saatSpot: (m: Extract<PesanServer, { t: 'spot' }>) => void;
  saatSpotLepas: (alat: string, id: string) => void;
  saatSpotOk: (m: Extract<PesanServer, { t: 'spotOk' }>) => void;
  /** Progres resmi dari server setelah rep, tick, napas, atau beli. */
  saatProgres: (m: Extract<PesanServer, { t: 'progres' }>) => void;
  saatBeliDitolak: (alasan: string) => void;
}

export interface Ruang {
  /** id pemain ini di server, setelah masuk */
  id: string | null;
  /** alat yang sedang dipakai: idAlat -> idPemain */
  klaim: Map<string, string>;
  /** alat kosong yang dicadangkan untuk pemain pertama di antrean: idAlat -> idPemain */
  dipesan: Map<string, string>;
  /** alat yang punya spotter: idAlat -> idPemain */
  spotter: Map<string, string>;
  kirimPos(p: { x: number; y: number; z: number; yaw: number; pose: Extract<PoseKode, 'diam' | 'jalan' | 'lari'>; lv: number; lemak: number; otot: number }): void;
  minta(alat: string): void;
  /** Latihan tuntas: server memutuskan hadiahnya. */
  selesai(alat: string): void;
  /** Latihan dibatalkan: tanpa hadiah. */
  batal(alat: string): void;
  chat(teks: string): void;
  emote(kode: EmoteKode): void;
  antre(alat: string): void;
  batalAntre(): void;
  spot(alat: string): void;
  lepasSpot(): void;
  /** Mini-game: satu ketukan timing bar, satu tick pace bar atau sofa, satu napas yoga. */
  rep(alat: string, nilai: Nilai): void;
  tick(alat: string, zona: boolean): void;
  napas(alat: string, nilai: 'sempurna' | 'tenang' | 'gagal'): void;
  beli(kategori: KategoriGaya, warna: number): void;
  tutup(): void;
}

const KODE_FATAL = new Set(['butuh-akun', 'token', 'profil', 'club', 'format', 'konfigurasi']);
const jeda = [1000, 2000, 4000, 8000, 15000];

export function sambungRuang(o: OpsiRuang): Ruang {
  const http = o.wsUrl.replace(/^ws/, 'http');
  let ws: WebSocket | null = null, sengaja = false, percobaan = 0, timer = 0;
  const r: Ruang = {
    id: null, klaim: new Map(), dipesan: new Map(), spotter: new Map(),
    kirimPos(p) { kirim({ t: 'pos', ...p }); },
    minta(alat) { kirim({ t: 'pakai', alat }); },
    selesai(alat) { kirim({ t: 'selesai', alat }); },
    batal(alat) { kirim({ t: 'batal', alat }); },
    chat(teks) { kirim({ t: 'chat', teks }); },
    emote(kode) { kirim({ t: 'emote', kode }); },
    antre(alat) { kirim({ t: 'antre', alat }); },
    batalAntre() { kirim({ t: 'batalAntre' }); },
    spot(alat) { kirim({ t: 'spot', alat }); },
    lepasSpot() { kirim({ t: 'lepasSpot' }); },
    rep(alat, nilai) { kirim({ t: 'rep', alat, nilai }); },
    tick(alat, zona) { kirim({ t: 'tick', alat, zona }); },
    napas(alat, nilai) { kirim({ t: 'napas', alat, nilai }); },
    beli(kategori, warna) { kirim({ t: 'beli', kategori, warna }); },
    tutup() { sengaja = true; clearTimeout(timer); ws?.close(1000, 'selesai'); ws = null; },
  };
  const kirim = (m: object): void => { if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(m)); };

  async function sambung(): Promise<void> {
    if (sengaja) return;
    o.saatStatus('menyambung');
    try {
      const c = await fetch(`${http}/cari?club=${encodeURIComponent(o.club)}`);
      if (!c.ok) throw new Error(`cari ${c.status}`);
      const { instance } = (await c.json()) as { instance: string };
      if (sengaja) return;
      const sok = new WebSocket(`${o.wsUrl}/ruang/${encodeURIComponent(instance)}`);
      ws = sok;
      sok.onopen = async () => { sok.send(JSON.stringify({ t: 'hello', club: o.club, ...(await o.ambilHello()) })); };
      sok.onmessage = (e) => { try { terima(JSON.parse(String(e.data)) as PesanServer); } catch { /* pesan rusak diabaikan */ } };
      sok.onclose = () => { if (ws === sok) { ws = null; r.id = null; r.klaim.clear(); r.dipesan.clear(); r.spotter.clear(); putus(); } };
      sok.onerror = () => { /* onclose menyusul */ };
    } catch { putus(); }
  }

  let fatal = false;
  function putus(): void {
    if (sengaja || fatal) return;
    o.saatStatus('putus');
    timer = window.setTimeout(() => void sambung(), jeda[Math.min(percobaan++, jeda.length - 1)]);
  }

  function terima(m: PesanServer): void {
    switch (m.t) {
      case 'masuk': percobaan = 0; r.id = m.id; r.klaim = new Map(Object.entries(m.klaim)); r.dipesan.clear(); r.spotter.clear(); o.saatStatus('online'); o.saatMasuk(m.id, m.pemain, m.saya); break;
      case 'datang': o.saatDatang(m.pemain); break;
      case 'pergi': o.saatPergi(m.id); break;
      case 'snap': o.saatSnap(m.p); break;
      case 'klaim': r.klaim.set(m.alat, m.id); o.saatKlaim(m); break;
      case 'lepas': r.klaim.delete(m.alat); o.saatLepas(m.alat); break;
      case 'ditolak': o.saatDitolak(m.alat, m.alasan); break;
      case 'koreksi': o.saatKoreksi(m.x, m.y, m.z); break;
      case 'selesaiOk': o.saatSelesai(m); break;
      case 'chat': o.saatChat(m.id, m.teks); break;
      case 'emote': o.saatEmote(m.id, m.kode); break;
      case 'chatDitolak': o.saatChatDitolak(m.alasan); break;
      case 'antre': o.saatAntre(m.alat, m.urutan); break;
      case 'antreBatal': o.saatAntreBatal(m.alat, m.alasan); break;
      case 'giliran': o.saatGiliran(m.alat, m.detik); break;
      case 'dipesan': if (m.id) r.dipesan.set(m.alat, m.id); else r.dipesan.delete(m.alat); break;
      case 'spot': r.spotter.set(m.alat, m.id); o.saatSpot(m); break;
      case 'spotLepas': r.spotter.delete(m.alat); o.saatSpotLepas(m.alat, m.id); break;
      case 'spotOk': o.saatSpotOk(m); break;
      case 'progres': o.saatProgres(m); break;
      case 'beliDitolak': o.saatBeliDitolak(m.alasan); break;
      case 'galat':
        if (KODE_FATAL.has(m.kode)) { fatal = true; o.saatStatus('ditolak', m.pesan); } else o.saatStatus('putus', m.pesan);
        break;
    }
  }

  void sambung();
  return r;
}

/** Kirim posisi paling sering HZ_SIARAN kali per detik. */
export const SELANG_POS_MS = 1000 / HZ_SIARAN;
