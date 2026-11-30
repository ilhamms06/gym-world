/**
 * Satu ruang gym (satu instance club, maksimal KAPASITAS_RUANG pemain). Memegang daftar pemain, memeriksa semua
 * pesan klien, memutuskan siapa yang boleh memakai alat, dan menyiarkan posisi tiap 100 ms.
 */
import { DurableObject } from 'cloudflare:workers';
import { CLUB } from '../../src/data/club';
import type { DefAlat } from '../../src/data/alat';
import type { Club } from '../../src/data/club';
import { PROFIL_BAKU, type Profil } from '../../src/sim/profil';
import { JENIS_SPOTTER, RAMAI, SOSIAL } from '../../src/data/sosial';
import {
  bolehPakai, dalamJangkauan, dekatAlat, HZ_SIARAN, JATAH_CHAT, JEDA_CHAT_MS, JEDA_EMOTE_MS, jepit01, KAPASITAS_RUANG, kodePose, periksaGerak, SkemaPesanKlien,
  type EmoteKode, type Hello, type InfoPemain, type PesanServer, type PoseKode, type Siaran,
} from '../../src/sim/protokol';
import { saringChat } from '../../src/sim/saring';
import { hadiahSpotter, rawat, type Pemain as Progres } from '../../src/sim/state';
import { beliGaya, bolehMulai, gabungProgres, kurasLari, napasYoga, repBeban, tickKardio, tickSofa, type HasilMain } from '../../src/sim/latihan';
import { MAIN_ALAT, MINI } from '../../src/data/mini';
import { buatRng, buatTampilan, namaNpc, npcBaru, petaDanAlat, pikir, titikBebasTerdekat, type KonteksNpc, type Npc } from '../../src/sim/npc';
import { titikPakai, titikSpotter } from '../../src/sim/tempat';
import { muatProfil, verifikasiToken } from './auth';
import type { Env } from './env';
import { buatProgres, catatLog, muatProgres, tulisProgres } from './progres';

interface Pemain extends InfoPemain {
  tPos: number; tKlaim: number; kotor: boolean; pelanggaran: number; akun: boolean;
  /** Progres yang dipegang server (hanya akun). null = tamu, atau server pengembangan tanpa kunci service. */
  progres: Progres | null; rev: number; tRawat: number;
  /** Sedang menulis hadiah ke database: alat baru belum boleh dipakai sebelum selesai, supaya tidak ada dua tulisan berbarengan. */
  menulis: boolean;
  /** Waktu chat dan emote terakhir, dan waktu chat dalam jendela jatah. */
  tChat: number; tEmote: number; riwayatChat: number[];
  /** Alat yang sedang diantre, alat yang sedang di-spotter, dan sejak kapan. */
  antre: string | null; spot: string | null; tSpot: number;
  /** Mini-game: waktu rep atau tick terakhir, apakah sesi ini sudah memberi hadiah, dan XP sesi untuk log. */
  tAksi: number; adaHadiah: boolean; xpSesi: number;
  /** Progres di memori sudah berubah tetapi belum ditulis; ditulis berkala, saat keluar alat, dan saat putus. */
  kotorProgres: boolean; tTulis: number;
  /** Progres seperti terakhir dibaca atau ditulis ke database; dasar penggabungan kalau ruang lain menulis lebih dulu. */
  dasar: Progres | null;
}
/** Progres akun ditulis paling lama sekian ms setelah berubah. */
const SELANG_TULIS_MS = 15_000;
interface Sambungan { pemain: Pemain | null; memeriksa: boolean; token: number; tCek: number }

const MAKS_PESAN_PER_DETIK = 40;
const MAKS_PELANGGARAN = 12;

export class Ruang extends DurableObject<Env> {
  private sambungan = new Map<WebSocket, Sambungan>();
  private klaim = new Map<string, string>(); // idAlat -> idPemain
  private antrean = new Map<string, string[]>(); // idAlat -> idPemain berurutan
  private cadangan = new Map<string, { id: string; sampai: number }>(); // alat kosong yang dicadangkan untuk pemain pertama di antrean
  private spotter = new Map<string, string>(); // idAlat -> idPemain spotter
  /** NPC pengisi: hidup hanya selama ada pemain sungguhan di ruang. */
  private npcs: Npc[] = [];
  private navi: ReturnType<typeof petaDanAlat> | null = null;
  private rngNpc = buatRng(Date.now());
  private tMuncul = 0;
  private urutNpc = 0;
  private instance = '';
  private club: Club | null = null;
  private siaran: ReturnType<typeof setInterval> | null = null;

  async fetch(req: Request): Promise<Response> {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('butuh WebSocket', { status: 426 });
    const instance = new URL(req.url).pathname.split('/')[2] ?? '';
    const club = CLUB.find((c) => c.id === instance.split('~')[0]);
    if (!club) return new Response('club tidak dikenal', { status: 404 });
    this.instance = instance; this.club = club;
    const pasang = new WebSocketPair();
    const [klien, server] = [pasang[0], pasang[1]];
    server.accept();
    this.sambungan.set(server, { pemain: null, memeriksa: false, token: MAKS_PESAN_PER_DETIK, tCek: Date.now() });
    server.addEventListener('message', (e) => void this.pesan(server, e.data));
    server.addEventListener('close', () => this.putus(server));
    server.addEventListener('error', () => this.putus(server));
    return new Response(null, { status: 101, webSocket: klien });
  }

  /* ---------- pesan masuk ---------- */
  private async pesan(ws: WebSocket, data: unknown): Promise<void> {
    const s = this.sambungan.get(ws);
    if (!s || typeof data !== 'string' || data.length > 8000) return;
    const sekarang = Date.now();
    s.token = Math.min(MAKS_PESAN_PER_DETIK * 1.5, s.token + ((sekarang - s.tCek) / 1000) * MAKS_PESAN_PER_DETIK); s.tCek = sekarang;
    if (--s.token < 0) { this.kirim(ws, { t: 'galat', kode: 'laju', pesan: 'Terlalu banyak pesan.' }); ws.close(4008, 'laju'); return; }

    let m: ReturnType<typeof SkemaPesanKlien.safeParse>;
    try { m = SkemaPesanKlien.safeParse(JSON.parse(data)); } catch { m = SkemaPesanKlien.safeParse(null); }
    if (!m.success) { this.pelanggaran(ws, s, 'format'); return; }
    const p = m.data;
    if (p.t === 'hello') { if (!s.pemain && !s.memeriksa) { s.memeriksa = true; await this.masuk(ws, s, p); s.memeriksa = false; } return; }
    const pemain = s.pemain;
    if (!pemain) return;

    if (p.t === 'pos') {
      if (pemain.alat || pemain.spot) return; // pemain yang memakai alat atau jadi spotter dikunci server di tempatnya
      const selang = sekarang - pemain.tPos;
      const baru = { x: p.x, y: p.y, z: p.z };
      if (this.club && !periksaGerak(this.club.denah.gedung, pemain, baru, selang).ok) {
        this.pelanggaran(ws, s, 'laju');
        this.kirim(ws, { t: 'koreksi', x: pemain.x, y: pemain.y, z: pemain.z });
        return;
      }
      // Lari menguras energi selama selang sejak posisi terakhir (pose lama), dihitung server dengan aturan yang sama dengan klien.
      if (pemain.progres && pemain.pose === 'lari') { kurasLari(pemain.progres, selang / 1000); pemain.kotorProgres = true; }
      this.rawat(pemain, sekarang, pemain.pose === 'diam');
      if (pemain.antre) this.periksaAntre(pemain, baru);
      Object.assign(pemain, baru, { yaw: p.yaw, pose: p.pose, tPos: sekarang, kotor: true });
      // Pemain akun: tubuh dan level dari server. Angka dari klien hanya dipercaya untuk tamu, yang tidak punya progres tersimpan.
      if (!pemain.progres) {
        if (p.lv !== undefined) pemain.lv = p.lv;
        if (p.lemak !== undefined) pemain.lemak = jepit01(p.lemak);
        if (p.otot !== undefined) pemain.otot = jepit01(p.otot);
      }
    } else if (p.t === 'pakai') this.mulaiPakai(ws, pemain, p.alat);
    else if (p.t === 'selesai') void this.selesaiPakai(ws, pemain, p.alat, true, true);
    else if (p.t === 'batal') void this.selesaiPakai(ws, pemain, p.alat, false, false);
    else if (p.t === 'chat') this.chat(ws, pemain, p.teks, sekarang);
    else if (p.t === 'emote') this.emote(pemain, p.kode, sekarang);
    else if (p.t === 'antre') this.masukAntre(ws, pemain, p.alat);
    else if (p.t === 'batalAntre') this.keluarAntre(pemain, 'batal');
    else if (p.t === 'spot') this.mulaiSpot(ws, pemain, p.alat);
    else if (p.t === 'lepasSpot') void this.akhiriSpot(pemain.spot ?? '', false);
    else if (p.t === 'rep' || p.t === 'tick' || p.t === 'napas') this.aksiMain(ws, pemain, p, sekarang);
    else if (p.t === 'beli') void this.beli(ws, pemain, p.kategori, p.warna);
  }

  /* ---------- mini-game ---------- */
  /**
   * Satu rep, tick, atau napas. Dihitung di progres memori dengan aturan `sim/latihan.ts`, langsung dikirim balik, lalu
   * ditulis ke database berkala. Laju dibatasi per jenis: pesan yang terlalu cepat dibuang diam-diam.
   */
  private aksiMain(ws: WebSocket, p: Pemain, m: { t: 'rep' | 'tick' | 'napas'; alat: string; nilai?: string; zona?: boolean }, sekarang: number): void {
    const alat = this.club?.alat.find((a) => a.id === m.alat);
    if (!alat || p.alat !== m.alat || this.klaim.get(m.alat) !== p.id) return;
    const jenis = MAIN_ALAT[alat.jenis];
    const jeda = jenis === 'beban' ? MINI.beban.jedaMs : jenis === 'kardio' ? MINI.kardio.jedaMs : jenis === 'yoga' ? MINI.yoga.jedaMs : MINI.sofa.jedaMs;
    const selang = sekarang - p.tAksi;
    if (selang < jeda) return;
    p.tAksi = sekarang;
    if (!p.progres) return; // tamu: dihitung di klien, server hanya menjaga alat
    this.rawat(p, sekarang, true);
    const pr = p.progres;
    let h: HasilMain | null = null;
    if (m.t === 'rep') h = repBeban(pr, alat, m.nilai as never, sekarang);
    else if (m.t === 'napas') h = napasYoga(pr, alat, m.nilai as 'sempurna' | 'tenang' | 'gagal', sekarang);
    else if (jenis === 'sofa') h = tickSofa(pr, alat, selang / 1000, sekarang);
    else h = tickKardio(pr, alat, !!m.zona, sekarang);
    if (!h) return;
    if (h.xp > 0 || h.jarak > 0 || h.energi > 0) {
      if (!p.adaHadiah) { p.adaHadiah = true; pr.sesi += 1; }
      p.xpSesi += h.xp;
    }
    p.kotorProgres = true;
    Object.assign(p, { lv: pr.lv, lemak: pr.lemak, otot: pr.otot });
    this.kirim(ws, { t: 'progres', saya: pr, hasil: h, sumber: m.t });
  }

  /** Beli warna di toko gaya: koin dipotong di server dan langsung ditulis, supaya pembelian tidak hilang. */
  private async beli(ws: WebSocket, p: Pemain, kategori: 'baju' | 'rambut' | 'sepatu', warna: number): Promise<void> {
    if (!p.progres) { this.kirim(ws, { t: 'beliDitolak', alasan: 'butuh akun' }); return; }
    if (p.menulis) { this.kirim(ws, { t: 'beliDitolak', alasan: 'sibuk' }); return; }
    let alasan = '';
    const r = await this.tulisHadiah(p, (calon) => { const b = beliGaya(calon, kategori, warna); if (!b.ok) { alasan = b.alasan; return null; } return b; });
    if (!r) { this.kirim(ws, { t: 'beliDitolak', alasan: alasan || 'gagal' }); return; }
    this.kirim(ws, { t: 'progres', saya: r.saya, sumber: 'beli' });
  }

  /** Tulis progres memori kalau berubah. Bentrok dengan ruang lain: selisih ruang ini digabung ke progres terbaru, lalu dicoba lagi. */
  private async simpanProgres(p: Pemain): Promise<void> {
    const club = this.club;
    if (!club || !p.progres || !p.kotorProgres || p.menulis) return;
    p.menulis = true; p.kotorProgres = false; p.tTulis = Date.now();
    try {
      for (let coba = 0; coba < 3; coba++) {
        const terkirim = structuredClone(p.progres);
        const r = await tulisProgres(this.env, p.id, terkirim, p.rev, club.id);
        if (r === 'ok') { p.rev += 1; p.dasar = terkirim; return; }
        if (r === 'galat') { p.kotorProgres = true; return; }
        if (!(await this.gabungBentrok(p))) { p.kotorProgres = true; return; }
      }
      p.kotorProgres = true;
    } finally { p.menulis = false; }
  }

  /** Ruang lain menulis akun ini lebih dulu: baca yang terbaru dan tambahkan selisih ruang ini di atasnya. */
  private async gabungBentrok(p: Pemain): Promise<boolean> {
    const baru = await muatProgres(this.env, p.id);
    if (!baru || !p.progres) return false;
    p.progres = gabungProgres(p.dasar ?? baru.p, p.progres, baru.p);
    p.dasar = structuredClone(baru.p); p.rev = baru.rev;
    Object.assign(p, { lv: p.progres.lv, lemak: p.progres.lemak, otot: p.progres.otot });
    return true;
  }

  /* ---------- antre ---------- */
  private masukAntre(ws: WebSocket, p: Pemain, idAlat: string): void {
    const club = this.club; if (!club) return;
    const alat = club.alat.find((a) => a.id === idAlat);
    const tolak = (alasan: string) => this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan });
    if (!alat) return tolak('alat tidak ada');
    if (p.alat || p.spot) return tolak('sedang sibuk');
    const pemakai = this.klaim.get(idAlat), c = this.cadangan.get(idAlat);
    if (!pemakai && !(c && c.id !== p.id)) return tolak('alat kosong');
    if (pemakai === p.id) return;
    const dekat = dekatAlat(club.denah.gedung, alat, p, SOSIAL.jarakAntre);
    if (!dekat.ok) return tolak(dekat.alasan);
    const d = this.antrean.get(idAlat) ?? [];
    if (d.includes(p.id)) { this.kirim(ws, { t: 'antre', alat: idAlat, urutan: d.indexOf(p.id) + 1 }); return; }
    if (d.length >= SOSIAL.maksAntre) return tolak('antrean penuh');
    if (p.antre) this.keluarAntre(p, 'pindah');
    d.push(p.id); this.antrean.set(idAlat, d); p.antre = idAlat;
    this.kabariUrutan(idAlat);
  }

  /** Keluarkan pemain dari antrean (dan lepaskan cadangan alat kalau gilirannya sedang berjalan). `kabari` salah saat pemainnya sudah pergi. */
  private keluarAntre(p: Pemain, alasan: string, kabari = true): void {
    for (const [idAlat, c] of this.cadangan) if (c.id === p.id) { this.cadangan.delete(idAlat); this.siarkan({ t: 'dipesan', alat: idAlat, id: null }); this.majuAntre(idAlat); if (kabari && p.antre === null) this.kirimKe(p, { t: 'antreBatal', alat: idAlat, alasan }); }
    const idAlat = p.antre; if (!idAlat) return;
    p.antre = null;
    const d = (this.antrean.get(idAlat) ?? []).filter((x) => x !== p.id);
    if (d.length) this.antrean.set(idAlat, d); else this.antrean.delete(idAlat);
    if (kabari) this.kirimKe(p, { t: 'antreBatal', alat: idAlat, alasan });
    this.kabariUrutan(idAlat);
  }

  private kabariUrutan(idAlat: string): void {
    (this.antrean.get(idAlat) ?? []).forEach((id, i) => { const q = this.pemainDari(id); if (q) this.kirimKe(q, { t: 'antre', alat: idAlat, urutan: i + 1 }); });
  }

  /** Alat baru kosong: pemain pertama di antrean mendapat giliran dengan batas waktu. */
  private majuAntre(idAlat: string): void {
    const d = this.antrean.get(idAlat) ?? [];
    while (d.length) {
      const id = d.shift() as string, q = this.pemainDari(id);
      if (!q) continue;
      q.antre = null;
      if (d.length) this.antrean.set(idAlat, d); else this.antrean.delete(idAlat);
      this.cadangan.set(idAlat, { id, sampai: Date.now() + SOSIAL.jedaGiliranMs });
      this.siarkan({ t: 'dipesan', alat: idAlat, id });
      this.kirimKe(q, { t: 'giliran', alat: idAlat, detik: SOSIAL.jedaGiliranMs / 1000 });
      this.kabariUrutan(idAlat);
      return;
    }
    this.antrean.delete(idAlat);
  }

  /** Pemain yang menjauh dari alat yang diantre dianggap menyerah. */
  private periksaAntre(p: Pemain, baru: { x: number; y: number; z: number }): void {
    const alat = this.club?.alat.find((a) => a.id === p.antre), g = this.club?.denah.gedung;
    if (!alat || !g) return;
    if (!dekatAlat(g, alat, baru, SOSIAL.jarakBatalAntre).ok) this.keluarAntre(p, 'terlalu jauh');
  }

  /* ---------- spotter ---------- */
  private mulaiSpot(ws: WebSocket, p: Pemain, idAlat: string): void {
    const club = this.club; if (!club) return;
    const alat = club.alat.find((a) => a.id === idAlat);
    const tolak = (alasan: string) => this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan });
    if (!alat) return tolak('alat tidak ada');
    if (!JENIS_SPOTTER.includes(alat.jenis)) return tolak('tidak bisa spotter');
    if (p.alat || p.spot) return tolak('sedang sibuk');
    const pengangkat = this.klaim.get(idAlat);
    if (!pengangkat || pengangkat === p.id) return tolak('alat kosong');
    if (pengangkat.startsWith('npc-')) return tolak('npc kuat'); // NPC tidak membayar energi dan tidak butuh bantuan: tanpa hadiah, tanpa spotter
    if (this.spotter.has(idAlat)) return tolak('sudah ada spotter');
    const dekat = dekatAlat(club.denah.gedung, alat, p, SOSIAL.jarakSpot);
    if (!dekat.ok) return tolak(dekat.alasan);
    this.keluarAntre(p, 'pindah');
    const t = titikSpotter(club.denah.gedung, alat), sekarang = Date.now();
    this.rawat(p, sekarang, true);
    Object.assign(p, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pose: 'diam', spot: idAlat, tSpot: sekarang, tPos: sekarang, kotor: false });
    this.spotter.set(idAlat, p.id);
    this.siarkan({ t: 'spot', alat: idAlat, id: p.id, x: t.x, y: t.y, z: t.z, yaw: t.yaw });
  }

  /**
   * Spotter selesai: karena dia berhenti sendiri, pengangkat selesai, atau pergi. `sah` benar hanya kalau pengangkat menuntaskan
   * latihan yang sah; baru saat itu spotter akun menerima XP-nya.
   */
  private async akhiriSpot(idAlat: string, sah: boolean, alat?: DefAlat): Promise<void> {
    const id = this.spotter.get(idAlat), sp = id ? this.pemainDari(id) : null;
    this.spotter.delete(idAlat);
    if (!sp) return;
    const hadir = Date.now() - sp.tSpot >= (alat?.durasi ?? 0) * 500;
    sp.spot = null; sp.tPos = Date.now();
    this.siarkan({ t: 'spotLepas', alat: idAlat, id: sp.id });
    const ws = this.wsDari(sp); if (!ws) return;
    if (!sah || !hadir || !alat || !sp.progres) { this.kirim(ws, { t: 'spotOk', alat: idAlat, sah: sah && hadir }); return; }
    const r = await this.tulisHadiah(sp, (calon) => hadiahSpotter(calon, alat, SOSIAL.xpSpotterRasio, SOSIAL.energiSpotter));
    this.kirim(ws, { t: 'spotOk', alat: idAlat, sah: true, ...(r ? { hasil: r.hasil, saya: r.saya } : {}) });
  }

  /* ---------- sosial ---------- */
  private chat(ws: WebSocket, p: Pemain, mentah: string, sekarang: number): void {
    if (sekarang - p.tChat < JEDA_CHAT_MS) { this.kirim(ws, { t: 'chatDitolak', alasan: 'terlalu cepat' }); return; }
    p.riwayatChat = p.riwayatChat.filter((t) => sekarang - t < JATAH_CHAT.jendelaMs);
    if (p.riwayatChat.length >= JATAH_CHAT.jumlah) { this.kirim(ws, { t: 'chatDitolak', alasan: 'terlalu banyak' }); return; }
    const r = saringChat(mentah);
    if (!r.ok) { this.kirim(ws, { t: 'chatDitolak', alasan: r.alasan }); return; }
    p.tChat = sekarang; p.riwayatChat.push(sekarang);
    this.sebarDekat(p, { t: 'chat', id: p.id, teks: r.teks });
  }

  private emote(p: Pemain, kode: EmoteKode, sekarang: number): void {
    if (sekarang - p.tEmote < JEDA_EMOTE_MS) return; // emote yang kebanyakan dibuang diam-diam, tidak perlu dikabari
    p.tEmote = sekarang;
    this.sebarDekat(p, { t: 'emote', id: p.id, kode });
  }

  /** Kirim ke semua yang bisa mendengar `dari`, termasuk dirinya sendiri. */
  private sebarDekat(dari: Pemain, pesan: PesanServer): void {
    const g = this.club?.denah.gedung; if (!g) return;
    for (const [ws, s] of this.sambungan) if (s.pemain && (s.pemain === dari || dalamJangkauan(g, dari, s.pemain))) this.kirim(ws, pesan);
  }

  private pelanggaran(ws: WebSocket, s: Sambungan, kode: 'format' | 'laju'): void {
    if (!s.pemain) { this.kirim(ws, { t: 'galat', kode, pesan: 'Pesan tidak dikenal.' }); return; }
    if (++s.pemain.pelanggaran > MAKS_PELANGGARAN) { this.kirim(ws, { t: 'galat', kode, pesan: 'Terlalu banyak pelanggaran.' }); ws.close(4009, 'pelanggaran'); }
  }

  /* ---------- masuk ruang ---------- */
  private async masuk(ws: WebSocket, s: Sambungan, h: Hello): Promise<void> {
    const club = this.club;
    if (!club || h.club !== club.id) { this.kirim(ws, { t: 'galat', kode: 'club', pesan: 'Club tidak cocok.' }); ws.close(4004, 'club'); return; }

    let id: string, nama: string, profil: Profil, akun: boolean;
    let progres: Progres | null = null, rev = 0;
    if (h.token) {
      const u = await verifikasiToken(this.env, h.token);
      if (!u) { this.kirim(ws, { t: 'galat', kode: 'token', pesan: 'Sesi tidak valid. Masuk ulang.' }); ws.close(4001, 'token'); return; }
      const pr = await muatProfil(this.env, h.token, u.id);
      if (!pr) { this.kirim(ws, { t: 'galat', kode: 'profil', pesan: 'Buat karakter dulu.' }); ws.close(4002, 'profil'); return; }
      id = u.id; nama = pr.nama; profil = pr; akun = true;
      if (this.env.SUPABASE_SERVICE_KEY) {
        let baris = await muatProgres(this.env, id);
        if (baris === null) baris = (await buatProgres(this.env, id, pr.bentuk, club.id)) ?? undefined;
        if (!baris) { this.kirim(ws, { t: 'galat', kode: 'server', pesan: 'Progres akunmu belum bisa dimuat. Mencoba lagi.' }); ws.close(4007, 'progres'); return; }
        progres = baris.p; rev = baris.rev;
      } else if (this.env.IZINKAN_TAMU !== '1') {
        // Produksi tanpa kunci service: lebih baik menolak daripada membiarkan klien menentukan XP-nya sendiri.
        this.kirim(ws, { t: 'galat', kode: 'konfigurasi', pesan: 'Server belum siap menyimpan progres.' }); ws.close(4006, 'konfigurasi'); return;
      }
    } else if (this.env.IZINKAN_TAMU === '1') {
      id = `tamu-${crypto.randomUUID().slice(0, 8)}`; nama = h.nama ?? 'Tamu'; akun = false;
      profil = { ...PROFIL_BAKU, ...(h.profil ?? {}), nama };
    } else { this.kirim(ws, { t: 'galat', kode: 'butuh-akun', pesan: 'Masuk dengan akun untuk bermain bersama.' }); ws.close(4003, 'akun'); return; }

    // Akun yang sama di dua tempat: yang lama diganti, supaya tidak ada pemain ganda.
    if (akun) for (const [lain, sl] of this.sambungan) if (lain !== ws && sl.pemain?.id === id) { this.kirim(lain, { t: 'galat', kode: 'penuh', pesan: 'Akunmu masuk dari tempat lain.' }); lain.close(4000, 'diganti'); this.putus(lain); }
    if (this.pemainAktif().length >= KAPASITAS_RUANG) { this.kirim(ws, { t: 'galat', kode: 'penuh', pesan: 'Ruang penuh.' }); ws.close(4005, 'penuh'); return; }

    const sp = club.denah.spawn;
    const pemain: Pemain = {
      id, nama, lv: progres?.lv ?? h.lv, profil, lemak: progres?.lemak ?? h.lemak, otot: progres?.otot ?? h.otot, x: sp.x, y: 0, z: sp.z, yaw: sp.yaw, pose: 'diam', alat: null,
      tPos: Date.now(), tKlaim: 0, kotor: true, pelanggaran: 0, akun, progres, rev, tRawat: Date.now(), menulis: false, tChat: 0, tEmote: 0, riwayatChat: [], antre: null, spot: null, tSpot: 0,
      tAksi: 0, adaHadiah: false, xpSesi: 0, kotorProgres: false, tTulis: Date.now(), dasar: progres ? structuredClone(progres) : null,
    };
    s.pemain = pemain;
    this.kirim(ws, { t: 'masuk', id, instance: this.instance, pemain: [...this.pemainAktif().filter((x) => x.id !== id).map(info), ...this.npcs.map(infoNpc)], klaim: Object.fromEntries(this.klaim), ...(progres ? { saya: progres } : {}) });
    this.siarkan({ t: 'datang', pemain: info(pemain) }, ws);
    void this.lapor();
    if (!this.siaran) this.siaran = setInterval(() => this.denyut(), 1000 / HZ_SIARAN);
  }

  /* ---------- alat ---------- */
  private mulaiPakai(ws: WebSocket, p: Pemain, idAlat: string): void {
    const club = this.club; if (!club || p.alat) return;
    const alat = club.alat.find((a) => a.id === idAlat);
    if (!alat) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'alat tidak ada' }); return; }
    if (p.spot) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'sedang sibuk' }); return; }
    const c = this.cadangan.get(idAlat);
    if (c && c.id !== p.id) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'dipesan' }); return; }
    if (p.progres) {
      this.rawat(p, Date.now(), p.pose === 'diam');
      if (!bolehMulai(p.progres, alat).ok) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'energi kurang' }); return; }
    }
    if (this.klaim.has(idAlat)) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'sedang dipakai' }); return; }
    const boleh = bolehPakai(club.denah.gedung, alat, p);
    if (!boleh.ok) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: boleh.alasan }); return; }
    const t = titikPakai(club.denah.gedung, alat);
    Object.assign(p, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pose: alat.jenis, alat: idAlat, tKlaim: Date.now(), tAksi: Date.now(), adaHadiah: false, xpSesi: 0, kotor: false });
    this.klaim.set(idAlat, p.id);
    if (c) { this.cadangan.delete(idAlat); this.siarkan({ t: 'dipesan', alat: idAlat, id: null }); }
    this.keluarAntre(p, 'pindah'); // juga melepas cadangan alat lain yang belum sempat dipakai
    this.siarkan({ t: 'klaim', alat: idAlat, id: p.id, x: t.x, y: t.y, z: t.z, yaw: t.yaw });
  }

  /**
   * Lepas alat (keluar mini-game). Hadiah sudah diberikan per rep atau tick; di sini progres ditulis ke database dan sesi
   * dicatat di log. `sah` = sesi ini menghasilkan sesuatu; spotter hanya mendapat XP dari sesi yang sah.
   */
  private async selesaiPakai(ws: WebSocket | null, p: Pemain, idAlat: string, lapor: boolean, _hadiah: boolean): Promise<void> {
    if (p.alat !== idAlat || this.klaim.get(idAlat) !== p.id) return;
    const alat = this.club?.alat.find((a) => a.id === idAlat);
    const sekarang = Date.now(), sah = p.adaHadiah, club = this.club;
    this.klaim.delete(idAlat);
    Object.assign(p, { alat: null, pose: 'diam', tPos: sekarang, tRawat: sekarang, kotor: true, adaHadiah: false });
    this.siarkan({ t: 'lepas', alat: idAlat });
    void this.akhiriSpot(idAlat, sah, alat);
    this.majuAntre(idAlat);
    if (sah && alat && club && p.progres) this.ctx.waitUntil(catatLog(this.env, p.id, club.id, alat, p.xpSesi));
    await this.simpanProgres(p);
    if (!ws || !lapor) return;
    this.kirim(ws, { t: 'selesaiOk', alat: idAlat, sah, ...(p.progres ? { saya: p.progres } : {}) });
  }

  /**
   * Hitung hadiah pada salinan progres, tulis ke database, baru jadikan resmi. Gagal menulis = tidak dihitung, keadaan tetap
   * konsisten. `terapkan` mengembalikan null kalau syaratnya tidak terpenuhi (misalnya energi kurang): tidak ada yang ditulis.
   */
  private async tulisHadiah<T>(p: Pemain, terapkan: (calon: Progres) => T | null): Promise<{ hasil: T; saya: Progres } | null> {
    const club = this.club;
    if (!club || !p.progres) return null;
    p.menulis = true;
    try {
      for (let coba = 0; coba < 3; coba++) {
        this.rawat(p, Date.now(), true);
        const calon = structuredClone(p.progres);
        const hasil = terapkan(calon);
        if (hasil === null) return null;
        const r = await tulisProgres(this.env, p.id, calon, p.rev, club.id);
        if (r === 'galat') return null;
        if (r === 'ok') {
          p.progres = calon; p.rev += 1; p.kotorProgres = false; p.dasar = structuredClone(calon);
          Object.assign(p, { lv: calon.lv, lemak: calon.lemak, otot: calon.otot });
          return { hasil, saya: calon };
        }
        // Bentrok: akun yang sama menulis dari ruang lain. Gabungkan selisih ruang ini ke keadaan terbarunya lalu hitung ulang di atasnya.
        if (!(await this.gabungBentrok(p))) return null;
      }
      return null;
    } finally { p.menulis = false; }
  }

  /** Majukan waktu pemain akun sampai `sekarang`: energi pulih dan tubuh bergeser seperti di klien. */
  private rawat(p: Pemain, sekarang: number, diam: boolean): void {
    if (p.progres) rawat(p.progres, (sekarang - p.tRawat) / 1000, diam);
    p.tRawat = sekarang;
  }

  /* ---------- siaran ---------- */
  private denyut(): void {
    const sekarang = Date.now();
    const daftar = this.pemainAktif();
    for (const [idAlat, c] of [...this.cadangan]) if (sekarang > c.sampai) {
      this.cadangan.delete(idAlat); this.siarkan({ t: 'dipesan', alat: idAlat, id: null });
      const q = this.pemainDari(c.id); if (q) this.kirimKe(q, { t: 'antreBatal', alat: idAlat, alasan: 'kedaluwarsa' });
      this.majuAntre(idAlat);
    }
    // Sesi mini-game tanpa rep atau tick terlalu lama (klien mati atau tab tertidur) dilepas; progres yang berubah ditulis berkala.
    for (const p of daftar) {
      if (p.alat && sekarang - Math.max(p.tKlaim, p.tAksi) > MINI.diamMaksMs) void this.selesaiPakai(null, p, p.alat, false, false);
      else if (p.kotorProgres && sekarang - p.tTulis > SELANG_TULIS_MS) void this.simpanProgres(p);
    }
    this.urusNpc(1 / HZ_SIARAN, sekarang, daftar);
    const snap: Siaran[] = [
      ...daftar.filter((p) => p.kotor && !p.alat).map((p): Siaran => [p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), kodePose(p.pose)]),
      ...this.npcs.filter((n) => n.fase !== 'pakai').map((n): Siaran => [n.id, r2(n.x), r2(n.y), r2(n.z), r2(n.yaw), kodePose(poseNpc(n))]),
    ];
    for (const p of daftar) p.kotor = false;
    if (snap.length) for (const [ws, s] of this.sambungan) if (s.pemain) {
      const u = snap.filter((x) => x[0] !== s.pemain?.id);
      if (u.length) this.kirim(ws, { t: 'snap', p: u });
    }
    if (!daftar.length && this.siaran) { clearInterval(this.siaran); this.siaran = null; this.bersihkanNpc(); }
  }

  private putus(ws: WebSocket): void {
    const s = this.sambungan.get(ws);
    if (!s) return;
    this.sambungan.delete(ws);
    const p = s.pemain;
    if (p) {
      if (p.alat) void this.selesaiPakai(null, p, p.alat, false, false);
      else void this.simpanProgres(p);
      if (p.spot) void this.akhiriSpot(p.spot, false);
      this.keluarAntre(p, 'putus', false);
      this.siarkan({ t: 'pergi', id: p.id }, ws);
      if (!this.pemainAktif().length) this.bersihkanNpc();
      void this.lapor();
    }
  }

  /* ---------- NPC pengisi ---------- */
  /** Satu putaran NPC: tambah atau suruh pulang sesuai jumlah pemain, jalankan otaknya, dan sapa pemain yang lewat. */
  private urusNpc(dt: number, sekarang: number, manusia: Pemain[]): void {
    const club = this.club; if (!club || this.env.NPC_NONAKTIF === '1') return;
    const navi = (this.navi ??= petaDanAlat(club.denah));
    const target = Math.max(0, Math.min(RAMAI.maksNpc, RAMAI.targetTotal - manusia.length));
    const aktif = this.npcs.filter((n) => n.fase !== 'pergi').length;
    if (aktif < target && sekarang - this.tMuncul >= RAMAI.jedaMuncul * 1000) { this.tMuncul = sekarang; this.munculkanNpc(club, navi); }

    let pulang = Math.max(0, aktif - target);
    const bebas = (id: string): boolean => !this.klaim.has(id) && !this.cadangan.has(id) && !(this.antrean.get(id)?.length);
    for (const n of [...this.npcs]) {
      const konteks: KonteksNpc = {
        peta: navi.peta, alat: club.alat, gedung: club.denah.gedung, spawn: navi.spawn, rng: this.rngNpc, pulang: pulang > 0 && n.fase !== 'pergi',
        bebas,
        ambil: (npc, a) => {
          if (!bebas(a.id)) return false;
          const t = titikPakai(club.denah.gedung, a);
          this.klaim.set(a.id, npc.id);
          this.siarkan({ t: 'klaim', alat: a.id, id: npc.id, x: t.x, y: t.y, z: t.z, yaw: t.yaw });
          return true;
        },
        lepas: (npc, a) => this.lepasNpc(npc, a.id),
      };
      if (konteks.pulang) pulang--;
      if (pikir(n, konteks, dt) === 'hapus') { this.hapusNpc(n); continue; }
      this.sapa(n, manusia, club);
    }
  }

  private munculkanNpc(club: Club, navi: NonNullable<ReturnType<typeof petaDanAlat>>): void {
    const nama = namaNpc(this.rngNpc, new Set(this.npcs.map((n) => n.nama)));
    const t = buatTampilan(this.rngNpc, nama);
    const lahir = titikBebasTerdekat(navi.peta, 0, navi.spawn.x + (this.rngNpc() - 0.5) * 2, navi.spawn.z, 1.5) ?? navi.spawn;
    const n = npcBaru(`npc-${++this.urutNpc}`, nama, t, lahir, club.denah.spawn.yaw, this.rngNpc);
    this.npcs.push(n);
    this.siarkan({ t: 'datang', pemain: infoNpc(n) });
  }

  private lepasNpc(n: Npc, idAlat: string): void {
    if (this.klaim.get(idAlat) !== n.id) return;
    this.klaim.delete(idAlat);
    this.siarkan({ t: 'lepas', alat: idAlat });
    this.majuAntre(idAlat);
  }

  private hapusNpc(n: Npc): void {
    if (n.alat) this.lepasNpc(n, n.alat);
    this.npcs.splice(this.npcs.indexOf(n), 1);
    this.siarkan({ t: 'pergi', id: n.id });
  }

  /** Ruang kosong dari pemain sungguhan: NPC ikut lenyap, dan alat yang mereka pegang dilepas. Pemain berikutnya mulai dari ruang bersih. */
  private bersihkanNpc(): void {
    for (const n of [...this.npcs]) { if (n.alat && this.klaim.get(n.alat) === n.id) this.klaim.delete(n.alat); }
    this.npcs = [];
  }

  /** NPC menyapa pemain sungguhan yang lewat di dekatnya, sesekali. */
  private sapa(n: Npc, manusia: Pemain[], club: Club): void {
    if (n.jedaSapa > 0 || n.fase === 'pergi') return;
    const g = club.denah.gedung;
    const dekat = manusia.find((p) => dalamJangkauan(g, n, p) && Math.hypot(p.x - n.x, p.z - n.z) <= RAMAI.jarakSapa);
    if (!dekat) return;
    n.jedaSapa = RAMAI.jedaSapaMin + this.rngNpc() * (RAMAI.jedaSapaMaks - RAMAI.jedaSapaMin);
    const kode: EmoteKode = this.rngNpc() < 0.7 ? 'sapa' : 'semangat';
    for (const [ws, s] of this.sambungan) if (s.pemain && dalamJangkauan(g, n, s.pemain)) this.kirim(ws, { t: 'emote', id: n.id, kode });
  }

  /* ---------- bantu ---------- */
  private pemainDari(id: string): Pemain | null { return this.pemainAktif().find((x) => x.id === id) ?? null; }
  private wsDari(p: Pemain): WebSocket | null { for (const [ws, s] of this.sambungan) if (s.pemain === p) return ws; return null; }
  private kirimKe(p: Pemain, pesan: PesanServer): void { const ws = this.wsDari(p); if (ws) this.kirim(ws, pesan); }
  private pemainAktif(): Pemain[] { return [...this.sambungan.values()].flatMap((s) => (s.pemain ? [s.pemain] : [])); }
  private kirim(ws: WebSocket, pesan: PesanServer): void { try { ws.send(JSON.stringify(pesan)); } catch { /* sambungan sudah putus */ } }
  private siarkan(pesan: PesanServer, kecuali?: WebSocket): void { for (const [ws, s] of this.sambungan) if (s.pemain && ws !== kecuali) this.kirim(ws, pesan); }
  private async lapor(): Promise<void> {
    try {
      await this.env.DIREKTORI.get(this.env.DIREKTORI.idFromName('utama')).fetch('https://direktori/lapor', { method: 'POST', body: JSON.stringify({ instance: this.instance, jumlah: this.pemainAktif().length }) });
    } catch { /* direktori sementara tidak terjangkau; hitungan diperbaiki laporan berikutnya */ }
  }
}

const r2 = (x: number): number => Math.round(x * 100) / 100;
const poseNpc = (n: Npc): PoseKode => (n.fase === 'pakai' ? 'diam' : n.jalur.length ? 'jalan' : 'diam');
const infoNpc = (n: Npc): InfoPemain => ({ id: n.id, nama: n.nama, lv: n.lv, profil: n.profil, lemak: n.lemak, otot: n.otot, x: r2(n.x), y: r2(n.y), z: r2(n.z), yaw: r2(n.yaw), pose: poseNpc(n), alat: n.fase === 'pakai' ? n.alat : null, npc: true });
const info = (p: Pemain): InfoPemain => ({ id: p.id, nama: p.nama, lv: p.lv, profil: p.profil, lemak: p.lemak, otot: p.otot, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pose: p.pose, alat: p.alat });
