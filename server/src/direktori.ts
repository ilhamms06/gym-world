/** Daftar ruang per club dan jumlah pemainnya: menjawab "ruang mana yang masih muat?". */
import { DurableObject } from 'cloudflare:workers';
import { KAPASITAS_RUANG } from '../../src/sim/protokol';
import type { Env } from './env';

export class Direktori extends DurableObject<Env> {
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    const hitung = (await this.ctx.storage.get<Record<string, number>>('hitung')) ?? {};
    if (url.pathname === '/pilih') {
      const { club } = (await req.json()) as { club: string };
      // ruang pertama yang belum penuh; kalau semua penuh, buka ruang berikutnya
      for (let n = 1; n < 1000; n++) {
        const nama = `${club}~${n}`;
        if ((hitung[nama] ?? 0) < KAPASITAS_RUANG) return Response.json({ instance: nama });
      }
      return Response.json({ galat: 'penuh' }, { status: 503 });
    }
    if (url.pathname === '/lapor') {
      const { instance, jumlah } = (await req.json()) as { instance: string; jumlah: number };
      if (jumlah > 0) hitung[instance] = jumlah; else delete hitung[instance];
      await this.ctx.storage.put('hitung', hitung);
      return new Response(null, { status: 204 });
    }
    return new Response('tidak ada', { status: 404 });
  }
}
