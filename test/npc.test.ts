import { describe, expect, it } from 'vitest';
import { CLUB } from '../src/data/club';
import { tabrakDari } from '../src/sim/denah';
import { lantaiDari } from '../src/sim/lantai';
import {
  buatRng, buatTampilan, cariJalur, garisBebas, KECEPATAN_NPC, majukan, namaNpc, npcBaru, petaDanAlat, pikir, titikBebasTerdekat,
  type KonteksNpc, type Npc, type TitikNav,
} from '../src/sim/npc';
import { titikPakai } from '../src/sim/tempat';

const klub = CLUB[0]!, D = klub.denah, G = D.gedung;
const { peta, alat, spawn } = petaDanAlat(D);
const { semua, gerbang } = tabrakDari(D);

/** Jari-jari badan yang terlihat di layar; NPC harus tidak pernah lebih dekat dari ini ke benda padat. */
const JARI_TAMPAK = 0.25;
/** Apakah titik (x, z) menyentuh benda padat di lantai itu (gerbang dianggap terbuka)? */
const menabrak = (x: number, z: number, lantai: 0 | 1): boolean =>
  semua.some((k) => k !== gerbang && (k.lantai === undefined || k.lantai === lantai) && x > k.minX - JARI_TAMPAK && x < k.maxX + JARI_TAMPAK && z > k.minZ - JARI_TAMPAK && z < k.maxZ + JARI_TAMPAK);

describe('navigasi', () => {
  it('sambungan tangga ada di sel bebas', () => {
    const N = peta.w * peta.h;
    expect(peta.blok[0][peta.bawah]).toBe(0);
    expect(peta.blok[1][peta.atas]).toBe(0);
    expect(N).toBeGreaterThan(0);
  });
  it('titik lahir dan setiap alat terjangkau dari lobi', () => {
    for (const a of alat) {
      const tp = titikPakai(G, a), dekat = titikBebasTerdekat(peta, a.lantai ? 1 : 0, tp.x, tp.z, 2.4);
      expect(dekat, `sel dekat ${a.id}`).not.toBeNull();
      expect(cariJalur(peta, spawn, dekat as TitikNav), `jalur ke ${a.id}`).not.toBeNull();
    }
  });
  it('jalur tidak menembus benda dan berpindah lantai lewat tangga', () => {
    const a = alat.find((x) => x.jenis === 'bench')!, tp = titikPakai(G, a);
    const ke = titikBebasTerdekat(peta, 1, tp.x, tp.z, 2.4) as TitikNav;
    const jalur = cariJalur(peta, spawn, ke) as TitikNav[];
    expect(jalur.some((t) => t.lantai === 1)).toBe(true);
    // jalan sepanjang jalur dan periksa tiap langkah kecil
    const n = { x: spawn.x, y: 0, z: spawn.z, yaw: 0, lantai: 0 as 0 | 1 };
    const sisa = [...jalur];
    let langkah = 0, naik = 0;
    while (sisa.length && langkah++ < 5000) {
      const l = n.lantai;
      majukan(G, n, sisa, 0.1);
      const di = n.y > 0.1 && n.y < G.tinggiLantai - 0.1;
      if (di) naik++;
      else expect(menabrak(n.x, n.z, lantaiDari(G, n.y)), `menabrak di (${n.x.toFixed(2)}, ${n.z.toFixed(2)}) lantai ${l}`).toBe(false);
    }
    expect(sisa.length).toBe(0);
    expect(naik).toBeGreaterThan(10);
    expect(n.y).toBeCloseTo(G.tinggiLantai, 1);
  });
  it('turun kembali ke lobi juga ada jalurnya', () => {
    const tp = titikPakai(G, alat[0]!), dekat = titikBebasTerdekat(peta, 1, tp.x, tp.z, 2.4) as TitikNav;
    const jalur = cariJalur(peta, dekat, spawn) as TitikNav[];
    expect(jalur).not.toBeNull();
    expect(jalur[jalur.length - 1]).toMatchObject({ lantai: 0 });
  });
  it('garis lurus lewat tembok dinyatakan terhalang', () => {
    // dari lobi ke lantai atas lurus: tidak boleh bebas (ada gerbang, sekat, dan lubang tangga)
    expect(garisBebas(peta, 0, 0, 9.5, 0, -11)).toBe(false);
    expect(garisBebas(peta, 0, 0, 9.5, 0, 8)).toBe(true);
  });
  it('kecepatan jalan tetap dalam batas laju yang diterima server untuk pemain', () => {
    expect(KECEPATAN_NPC).toBeLessThan(6.8);
  });
});

describe('penampilan', () => {
  it('deterministik untuk benih yang sama dan bervariasi antar benih', () => {
    const a = buatTampilan(buatRng(7), 'X'), b = buatTampilan(buatRng(7), 'X'), c = buatTampilan(buatRng(8), 'X');
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(c));
    expect(a.lemak).toBeGreaterThanOrEqual(0); expect(a.lemak).toBeLessThanOrEqual(1);
  });
  it('nama tidak berulang selama masih ada sisa', () => {
    const rng = buatRng(3), dipakai = new Set<string>();
    for (let i = 0; i < 10; i++) { const n = namaNpc(rng, dipakai); expect(dipakai.has(n)).toBe(false); dipakai.add(n); }
  });
});

/** Jalankan beberapa NPC tanpa server: alat diwakili peta klaim sederhana. */
function simulasi(benih: number, jumlah: number, detik: number, pulangDi = Infinity) {
  const rng = buatRng(benih), klaim = new Map<string, string>(), dipakaiPernah = new Set<string>(), log: string[] = [];
  const bentrok: string[] = [], tabrakan: string[] = [];
  const konteks = (pulang: boolean): KonteksNpc => ({
    peta, alat, gedung: G, spawn, rng, pulang,
    bebas: (id) => !klaim.has(id),
    ambil: (n, a) => { if (klaim.has(a.id)) { bentrok.push(a.id); return false; } klaim.set(a.id, n.id); dipakaiPernah.add(a.id); log.push(`${n.id} ambil ${a.id}`); return true; },
    lepas: (n, a) => { if (klaim.get(a.id) === n.id) klaim.delete(a.id); },
  });
  const nama = new Set<string>();
  const semuaNpc: Npc[] = [];
  for (let i = 0; i < jumlah; i++) { const nm = namaNpc(rng, nama); nama.add(nm); semuaNpc.push(npcBaru(`npc-${i}`, nm, buatTampilan(rng, nm), spawn, D.spawn.yaw, rng)); }
  const aktif = [...semuaNpc], dihapus: string[] = [];
  const dt = 0.1;
  for (let t = 0; t < detik && aktif.length; t += dt) {
    for (const n of [...aktif]) {
      const l0 = n.lantai;
      const r = pikir(n, konteks(t >= pulangDi), dt);
      if (r === 'hapus') { aktif.splice(aktif.indexOf(n), 1); dihapus.push(n.id); continue; }
      if (n.fase !== 'pakai' && (n.y === 0 || Math.abs(n.y - G.tinggiLantai) < 0.01) && menabrak(n.x, n.z, lantaiDari(G, n.y))) tabrakan.push(`${n.id} di (${n.x.toFixed(2)}, ${n.z.toFixed(2)}) lantai ${n.lantai} fase ${n.fase} dari ${l0}`);
      if (Math.abs(n.x) > G.hx || Math.abs(n.z) > G.hz) tabrakan.push(`${n.id} di luar gedung`);
    }
  }
  return { aktif, dihapus, dipakaiPernah, bentrok, tabrakan, klaim, log };
}

describe('otak NPC', () => {
  it('NPC naik, memakai alat, dan tidak pernah dua NPC di satu alat', () => {
    const r = simulasi(11, 4, 240);
    expect(r.dipakaiPernah.size).toBeGreaterThanOrEqual(4);
    expect(r.bentrok).toEqual([]);
  });
  it('NPC tidak berjalan menembus benda', () => {
    for (let benih = 1; benih <= 8; benih++) expect(simulasi(benih, 5, 240).tabrakan, `benih ${benih}`).toEqual([]);
  });
  it('NPC pulang lewat pintu saat disuruh dan melepas alatnya', () => {
    const r = simulasi(21, 4, 600, 90);
    expect(r.aktif.length).toBe(0);
    expect(r.dihapus.length).toBe(4);
    expect(r.klaim.size).toBe(0);
  });
  it('NPC pergi sendiri setelah beberapa set dan alat selalu dilepas', () => {
    for (const benih of [33, 34, 35, 36]) {
      const r = simulasi(benih, 3, 1500);
      expect(r.aktif.length, `benih ${benih}`).toBe(0);
      expect(r.klaim.size).toBe(0);
    }
  });
  it('deterministik: benih sama menghasilkan urutan pemakaian alat yang sama', () => {
    expect(simulasi(9, 3, 120).log).toEqual(simulasi(9, 3, 120).log);
  });
  it('NPC melewati alat yang dipesan atau diantre orang lain', () => {
    // semua alat "tidak bebas": tidak ada yang boleh diambil, dan tidak ada galat
    const rng = buatRng(2), n = npcBaru('npc-0', 'Uji', buatTampilan(rng, 'Uji'), spawn, 0, rng);
    let diambil = 0;
    const k: KonteksNpc = { peta, alat, gedung: G, spawn, rng, pulang: false, bebas: () => false, ambil: () => { diambil++; return true; }, lepas: () => undefined };
    for (let i = 0; i < 600; i++) pikir(n, k, 0.1);
    expect(diambil).toBe(0);
  });
});
