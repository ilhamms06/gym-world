/** Pintu masuk Worker: /cari memilih ruang yang masih muat, /ruang/<instance> membuka WebSocket ke ruangnya. */
import { CLUB } from '../../src/data/club';
import type { Env } from './env';

export { Direktori } from './direktori';
export { Ruang } from './ruang';

const SIAPA_BOLEH = (env: Env, asal: string | null): boolean => {
  const izin = (env.ORIGIN_DIIZINKAN ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return izin.length === 0 || (asal !== null && izin.includes(asal));
};
const cors = (env: Env, asal: string | null): HeadersInit => ({
  'access-control-allow-origin': SIAPA_BOLEH(env, asal) && asal ? asal : '*', 'access-control-allow-headers': 'content-type', vary: 'origin',
});

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url), asal = req.headers.get('Origin');
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, asal) });

    if (url.pathname === '/cari') {
      const club = url.searchParams.get('club') ?? '';
      if (!CLUB.some((c) => c.id === club)) return Response.json({ galat: 'club tidak dikenal' }, { status: 404, headers: cors(env, asal) });
      if (!SIAPA_BOLEH(env, asal)) return Response.json({ galat: 'asal tidak diizinkan' }, { status: 403 });
      const r = await env.DIREKTORI.get(env.DIREKTORI.idFromName('utama')).fetch('https://direktori/pilih', { method: 'POST', body: JSON.stringify({ club }) });
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'application/json', ...cors(env, asal) } });
    }

    if (url.pathname.startsWith('/ruang/')) {
      if (!SIAPA_BOLEH(env, asal)) return new Response('asal tidak diizinkan', { status: 403 });
      const instance = decodeURIComponent(url.pathname.split('/')[2] ?? '');
      if (!/^[a-z0-9-]{1,40}~\d{1,3}$/.test(instance)) return new Response('nama ruang tidak valid', { status: 400 });
      return env.RUANG.get(env.RUANG.idFromName(instance)).fetch(req);
    }
    return new Response('Gym World: server ruang', { status: 200 });
  },
};
