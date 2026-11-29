/**
 * Supabase palsu untuk uji: auth, profil, progres, dan log di memori. Cukup meniru apa yang dipakai server ruang dan klien;
 * bukan pengganti Supabase asli (RLS dan pemicu diuji terpisah di test/rls.test.ts dengan Postgres sungguhan).
 * Token yang sah berbentuk `t-<id pengguna>`. Penulisan progres dan log hanya diterima dengan kunci service yang cocok.
 */
import { createServer } from 'node:http';
import type { Pemain } from '../../src/sim/state';

export interface Baris { data: Pemain; versi: number; rev: number }

export async function mulaiSupabasePalsu(port: number, kunciService: string) {
  const progres = new Map<string, Baris>(), log: Record<string, unknown>[] = [];
  const profil = new Map<string, { nama: string; penampilan: object }>();
  const kunciDipakai = { anon: new Set<string>(), service: new Set<string>() };
  let ditolak = 0;
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

  const server = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://x'), apikey = String(req.headers.apikey ?? ''), jalur = url.pathname;
    const satu = String(req.headers.accept ?? '').includes('pgrst.object');
    const kirim = (kode: number, o: unknown) => { res.writeHead(kode, { 'content-type': 'application/json', ...cors }); res.end(JSON.stringify(o)); };
    if (req.method === 'OPTIONS') { res.writeHead(204, cors); res.end(); return; }
    let badan = '';
    req.on('data', (c) => (badan += c));
    req.on('end', () => {
      const id = (url.searchParams.get('user_id') ?? '').replace('eq.', '');
      if (jalur === '/auth/v1/user') {
        kunciDipakai.anon.add(apikey);
        const t = String(req.headers.authorization ?? '').replace('Bearer ', '');
        return t.startsWith('t-') ? kirim(200, { id: t.slice(2) }) : kirim(401, {});
      }
      if (jalur === '/rest/v1/profil') {
        kunciDipakai.anon.add(apikey);
        const p = profil.get(id);
        if (satu) return p ? kirim(200, p) : kirim(406, {});
        return kirim(200, p ? [p] : []);
      }
      if (!jalur.startsWith('/rest/v1/progres') && !jalur.startsWith('/rest/v1/log_latihan')) return kirim(404, {});
      // Server memakai kunci service; klien (kunci anon + token pemain) hanya boleh membaca progresnya sendiri.
      const bacaKlien = req.method === 'GET' && jalur === '/rest/v1/progres' && apikey !== kunciService;
      if (bacaKlien) { kunciDipakai.anon.add(apikey); const b = progres.get(id); return satu ? (b ? kirim(200, b) : kirim(406, {})) : kirim(200, b ? [b] : []); }
      kunciDipakai.service.add(apikey);
      if (apikey !== kunciService) { ditolak++; return kirim(401, { message: 'bukan kunci service' }); }
      if (jalur === '/rest/v1/log_latihan' && req.method === 'POST') { log.push(JSON.parse(badan)); return kirim(201, []); }
      if (req.method === 'GET') { const b = progres.get(id); return kirim(200, b ? [b] : []); }
      if (req.method === 'POST') {
        const j = JSON.parse(badan) as { user_id: string; data: Pemain; versi: number; rev: number };
        if (progres.has(j.user_id)) return kirim(201, []);
        progres.set(j.user_id, { data: j.data, versi: j.versi, rev: j.rev });
        return kirim(201, [j]);
      }
      if (req.method === 'PATCH') {
        const rev = Number(url.searchParams.get('rev')?.replace('eq.', '')), b = progres.get(id);
        if (!b || b.rev !== rev) return kirim(200, []);
        const j = JSON.parse(badan) as { data: Pemain; versi: number; rev: number };
        progres.set(id, { data: j.data, versi: j.versi, rev: j.rev });
        return kirim(200, [j]);
      }
      kirim(405, {});
    });
  });
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', r));
  return { progres, profil, log, kunciDipakai, tulisanDitolak: () => ditolak, tutup: () => server.close() };
}
