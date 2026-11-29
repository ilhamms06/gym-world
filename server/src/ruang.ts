/**
 * Satu ruang gym (satu instance club, maksimal KAPASITAS_RUANG pemain). Memegang daftar pemain, memeriksa semua
 * pesan klien, memutuskan siapa yang boleh memakai alat, dan menyiarkan posisi tiap 100 ms.
 */
import { DurableObject } from 'cloudflare:workers';
import { CLUB } from '../../src/data/club';
import type { DefAlat } from '../../src/data/alat';
import type { Club } from '../../src/data/club';
import { PROFIL_BAKU, type Profil } from '../../src/sim/profil';
import {
  bolehPakai, dalamJangkauan, HZ_SIARAN, JATAH_CHAT, JEDA_CHAT_MS, JEDA_EMOTE_MS, jepit01, KAPASITAS_RUANG, kodePose, periksaGerak, sahLatihan, BATAS_KLAIM, SkemaPesanKlien,
  type EmoteKode, type Hello, type InfoPemain, type PesanServer, type Siaran,
} from '../../src/sim/protokol';
import { saringChat } from '../../src/sim/saring';
import { bisaPakai, rawat, selesaiPakai as latih, type Hasil, type Pemain as Progres } from '../../src/sim/state';
import { titikPakai } from '../../src/sim/tempat';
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
}
interface Sambungan { pemain: Pemain | null; memeriksa: boolean; token: number; tCek: number }

const MAKS_PESAN_PER_DETIK = 40;
const MAKS_PELANGGARAN = 12;

export class Ruang extends DurableObject<Env> {
  private sambungan = new Map<WebSocket, Sambungan>();
  private klaim = new Map<string, string>(); // idAlat -> idPemain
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
      if (pemain.alat) return; // pemain yang sedang memakai alat dikunci server di tempatnya
      const selang = sekarang - pemain.tPos;
      const baru = { x: p.x, y: p.y, z: p.z };
      if (this.club && !periksaGerak(this.club.denah.gedung, pemain, baru, selang).ok) {
        this.pelanggaran(ws, s, 'laju');
        this.kirim(ws, { t: 'koreksi', x: pemain.x, y: pemain.y, z: pemain.z });
        return;
      }
      this.rawat(pemain, sekarang, pemain.pose === 'diam');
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
      tPos: Date.now(), tKlaim: 0, kotor: true, pelanggaran: 0, akun, progres, rev, tRawat: Date.now(), menulis: false, tChat: 0, tEmote: 0, riwayatChat: [],
    };
    s.pemain = pemain;
    this.kirim(ws, { t: 'masuk', id, instance: this.instance, pemain: this.pemainAktif().filter((x) => x.id !== id).map(info), klaim: Object.fromEntries(this.klaim), ...(progres ? { saya: progres } : {}) });
    this.siarkan({ t: 'datang', pemain: info(pemain) }, ws);
    void this.lapor();
    if (!this.siaran) this.siaran = setInterval(() => this.denyut(), 1000 / HZ_SIARAN);
  }

  /* ---------- alat ---------- */
  private mulaiPakai(ws: WebSocket, p: Pemain, idAlat: string): void {
    const club = this.club; if (!club || p.alat) return;
    const alat = club.alat.find((a) => a.id === idAlat);
    if (!alat) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'alat tidak ada' }); return; }
    if (p.menulis) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'sibuk' }); return; }
    if (p.progres) {
      this.rawat(p, Date.now(), p.pose === 'diam');
      if (!bisaPakai(p.progres, alat).ok) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'energi kurang' }); return; }
    }
    if (this.klaim.has(idAlat)) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'sedang dipakai' }); return; }
    const boleh = bolehPakai(club.denah.gedung, alat, p);
    if (!boleh.ok) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: boleh.alasan }); return; }
    const t = titikPakai(club.denah.gedung, alat);
    Object.assign(p, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pose: alat.jenis, alat: idAlat, tKlaim: Date.now(), kotor: false });
    this.klaim.set(idAlat, p.id);
    this.siarkan({ t: 'klaim', alat: idAlat, id: p.id, x: t.x, y: t.y, z: t.z, yaw: t.yaw });
  }

  /**
   * Lepas alat. `hadiah` benar hanya kalau pemain menuntaskan latihan; XP, stat, dan tubuh dihitung di sini dengan aturan
   * `sim/state.ts` dan ditulis ke database sebelum klien diberi tahu. Pembatalan, putus sambungan, dan klaim yang kedaluwarsa tidak memberi hadiah.
   */
  private async selesaiPakai(ws: WebSocket | null, p: Pemain, idAlat: string, lapor: boolean, hadiah: boolean): Promise<void> {
    if (p.alat !== idAlat || this.klaim.get(idAlat) !== p.id) return;
    const alat = this.club?.alat.find((a) => a.id === idAlat);
    const sah = hadiah && alat ? sahLatihan(alat, Date.now() - p.tKlaim) : false;
    this.klaim.delete(idAlat);
    Object.assign(p, { alat: null, pose: 'diam', tPos: Date.now(), tRawat: Date.now(), kotor: true });
    this.siarkan({ t: 'lepas', alat: idAlat });
    if (!ws || !lapor) return;
    if (!sah || !alat || !p.progres) { this.kirim(ws, { t: 'selesaiOk', alat: idAlat, sah }); return; }
    const r = await this.beriHadiah(p, alat);
    this.kirim(ws, r ? { t: 'selesaiOk', alat: idAlat, sah: true, hasil: r.hasil, saya: r.saya } : { t: 'selesaiOk', alat: idAlat, sah: true, simpan: false });
  }

  /** Hitung hadiah pada salinan, tulis ke database, baru jadikan resmi. Gagal menulis = latihan tidak dihitung, keadaan tetap konsisten. */
  private async beriHadiah(p: Pemain, alat: DefAlat): Promise<{ hasil: Hasil; saya: Progres } | null> {
    const club = this.club;
    if (!club || !p.progres) return null;
    p.menulis = true;
    try {
      for (let coba = 0; coba < 3; coba++) {
        this.rawat(p, Date.now(), true);
        const calon = structuredClone(p.progres);
        const hasil = latih(calon, alat);
        const r = await tulisProgres(this.env, p.id, calon, p.rev, club.id);
        if (r === 'galat') return null;
        if (r === 'ok') {
          p.progres = calon; p.rev += 1;
          Object.assign(p, { lv: calon.lv, lemak: calon.lemak, otot: calon.otot });
          this.ctx.waitUntil(catatLog(this.env, p.id, club.id, alat, hasil));
          return { hasil, saya: calon };
        }
        // Bentrok: akun yang sama menulis dari ruang lain. Ambil keadaan terbarunya lalu hitung ulang di atasnya.
        const baru = await muatProgres(this.env, p.id);
        if (!baru) return null;
        p.progres = baru.p; p.rev = baru.rev;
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
    // klaim yang tidak pernah diselesaikan (klien mati atau curang) dilepas
    for (const p of daftar) {
      const alat = p.alat ? this.club?.alat.find((a) => a.id === p.alat) : null;
      if (p.alat && alat && sekarang - p.tKlaim > BATAS_KLAIM(alat)) void this.selesaiPakai(null, p, p.alat, false, false);
    }
    const snap: Siaran[] = daftar.filter((p) => p.kotor && !p.alat).map((p) => [p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), kodePose(p.pose)]);
    for (const p of daftar) p.kotor = false;
    if (snap.length) for (const [ws, s] of this.sambungan) if (s.pemain) {
      const u = snap.filter((x) => x[0] !== s.pemain?.id);
      if (u.length) this.kirim(ws, { t: 'snap', p: u });
    }
    if (!daftar.length && this.siaran) { clearInterval(this.siaran); this.siaran = null; }
  }

  private putus(ws: WebSocket): void {
    const s = this.sambungan.get(ws);
    if (!s) return;
    this.sambungan.delete(ws);
    const p = s.pemain;
    if (p) {
      if (p.alat) void this.selesaiPakai(null, p, p.alat, false, false);
      this.siarkan({ t: 'pergi', id: p.id }, ws);
      void this.lapor();
    }
  }

  /* ---------- bantu ---------- */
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
const info = (p: Pemain): InfoPemain => ({ id: p.id, nama: p.nama, lv: p.lv, profil: p.profil, lemak: p.lemak, otot: p.otot, x: p.x, y: p.y, z: p.z, yaw: p.yaw, pose: p.pose, alat: p.alat });
