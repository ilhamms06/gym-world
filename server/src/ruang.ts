/**
 * Satu ruang gym (satu instance club, maksimal KAPASITAS_RUANG pemain). Memegang daftar pemain, memeriksa semua
 * pesan klien, memutuskan siapa yang boleh memakai alat, dan menyiarkan posisi tiap 100 ms.
 */
import { DurableObject } from 'cloudflare:workers';
import { CLUB } from '../../src/data/club';
import type { Club } from '../../src/data/club';
import { PROFIL_BAKU, type Profil } from '../../src/sim/profil';
import {
  bolehPakai, HZ_SIARAN, jepit01, KAPASITAS_RUANG, kodePose, periksaGerak, sahLatihan, BATAS_KLAIM, SkemaPesanKlien,
  type Hello, type InfoPemain, type PesanServer, type Siaran,
} from '../../src/sim/protokol';
import { titikPakai } from '../../src/sim/tempat';
import { muatProfil, verifikasiToken } from './auth';
import type { Env } from './env';

interface Pemain extends InfoPemain {
  tPos: number; tKlaim: number; kotor: boolean; pelanggaran: number; akun: boolean;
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
      Object.assign(pemain, baru, { yaw: p.yaw, pose: p.pose, tPos: sekarang, kotor: true });
      if (p.lv !== undefined) pemain.lv = p.lv;
      if (p.lemak !== undefined) pemain.lemak = jepit01(p.lemak);
      if (p.otot !== undefined) pemain.otot = jepit01(p.otot);
    } else if (p.t === 'pakai') this.mulaiPakai(ws, pemain, p.alat);
    else if (p.t === 'selesai') this.selesaiPakai(ws, pemain, p.alat, true);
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
    if (h.token) {
      const u = await verifikasiToken(this.env, h.token);
      if (!u) { this.kirim(ws, { t: 'galat', kode: 'token', pesan: 'Sesi tidak valid. Masuk ulang.' }); ws.close(4001, 'token'); return; }
      const pr = await muatProfil(this.env, h.token, u.id);
      if (!pr) { this.kirim(ws, { t: 'galat', kode: 'profil', pesan: 'Buat karakter dulu.' }); ws.close(4002, 'profil'); return; }
      id = u.id; nama = pr.nama; profil = pr; akun = true;
    } else if (this.env.IZINKAN_TAMU === '1') {
      id = `tamu-${crypto.randomUUID().slice(0, 8)}`; nama = h.nama ?? 'Tamu'; akun = false;
      profil = { ...PROFIL_BAKU, ...(h.profil ?? {}), nama };
    } else { this.kirim(ws, { t: 'galat', kode: 'butuh-akun', pesan: 'Masuk dengan akun untuk bermain bersama.' }); ws.close(4003, 'akun'); return; }

    // Akun yang sama di dua tempat: yang lama diganti, supaya tidak ada pemain ganda.
    if (akun) for (const [lain, sl] of this.sambungan) if (lain !== ws && sl.pemain?.id === id) { this.kirim(lain, { t: 'galat', kode: 'penuh', pesan: 'Akunmu masuk dari tempat lain.' }); lain.close(4000, 'diganti'); this.putus(lain); }
    if (this.pemainAktif().length >= KAPASITAS_RUANG) { this.kirim(ws, { t: 'galat', kode: 'penuh', pesan: 'Ruang penuh.' }); ws.close(4005, 'penuh'); return; }

    const sp = club.denah.spawn;
    const pemain: Pemain = {
      id, nama, lv: h.lv, profil, lemak: h.lemak, otot: h.otot, x: sp.x, y: 0, z: sp.z, yaw: sp.yaw, pose: 'diam', alat: null,
      tPos: Date.now(), tKlaim: 0, kotor: true, pelanggaran: 0, akun,
    };
    s.pemain = pemain;
    this.kirim(ws, { t: 'masuk', id, instance: this.instance, pemain: this.pemainAktif().filter((x) => x.id !== id).map(info), klaim: Object.fromEntries(this.klaim) });
    this.siarkan({ t: 'datang', pemain: info(pemain) }, ws);
    void this.lapor();
    if (!this.siaran) this.siaran = setInterval(() => this.denyut(), 1000 / HZ_SIARAN);
  }

  /* ---------- alat ---------- */
  private mulaiPakai(ws: WebSocket, p: Pemain, idAlat: string): void {
    const club = this.club; if (!club || p.alat) return;
    const alat = club.alat.find((a) => a.id === idAlat);
    if (!alat) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'alat tidak ada' }); return; }
    if (this.klaim.has(idAlat)) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: 'sedang dipakai' }); return; }
    const boleh = bolehPakai(club.denah.gedung, alat, p);
    if (!boleh.ok) { this.kirim(ws, { t: 'ditolak', alat: idAlat, alasan: boleh.alasan }); return; }
    const t = titikPakai(club.denah.gedung, alat);
    Object.assign(p, { x: t.x, y: t.y, z: t.z, yaw: t.yaw, pose: alat.jenis, alat: idAlat, tKlaim: Date.now(), kotor: false });
    this.klaim.set(idAlat, p.id);
    this.siarkan({ t: 'klaim', alat: idAlat, id: p.id, x: t.x, y: t.y, z: t.z, yaw: t.yaw });
  }

  private selesaiPakai(ws: WebSocket | null, p: Pemain, idAlat: string, lapor: boolean): void {
    if (p.alat !== idAlat || this.klaim.get(idAlat) !== p.id) return;
    const alat = this.club?.alat.find((a) => a.id === idAlat);
    const sah = alat ? sahLatihan(alat, Date.now() - p.tKlaim) : false;
    this.klaim.delete(idAlat);
    Object.assign(p, { alat: null, pose: 'diam', tPos: Date.now(), kotor: true });
    this.siarkan({ t: 'lepas', alat: idAlat });
    if (ws && lapor) this.kirim(ws, { t: 'selesaiOk', alat: idAlat, sah });
  }

  /* ---------- siaran ---------- */
  private denyut(): void {
    const sekarang = Date.now();
    const daftar = this.pemainAktif();
    // klaim yang tidak pernah diselesaikan (klien mati atau curang) dilepas
    for (const p of daftar) {
      const alat = p.alat ? this.club?.alat.find((a) => a.id === p.alat) : null;
      if (p.alat && alat && sekarang - p.tKlaim > BATAS_KLAIM(alat)) this.selesaiPakai(null, p, p.alat, false);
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
      if (p.alat) this.selesaiPakai(null, p, p.alat, false);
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
