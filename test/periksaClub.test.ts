import { describe, expect, it } from 'vitest';
import mampang from '../src/data/club/ftl-mampang.json';
import benhil from '../src/data/club/ftl-bendungan-hilir.json';
import { periksaClub } from '../src/sim/periksaClub';

const salin = (): Record<string, any> => structuredClone(mampang) as Record<string, any>;

describe('periksaClub', () => {
  it('FTL Mampang lolos tanpa galat', () => {
    const r = periksaClub(mampang);
    expect(r.galat).toEqual([]);
    expect(r.denah?.id).toBe('ftl-mampang');
  });
  it('FTL Bendungan Hilir lolos tanpa galat dan peringatan', () => {
    const r = periksaClub(benhil);
    expect(r.galat).toEqual([]);
    expect(r.peringatan).toEqual([]);
    expect(r.denah?.id).toBe('ftl-bendungan-hilir');
  });
  it('skema rusak dilaporkan dengan nama bagiannya', () => {
    const d = salin(); d.gedung.hx = -3;
    const r = periksaClub(d);
    expect(r.denah).toBeNull();
    expect(r.galat.join(' ')).toMatch(/hx/);
  });
  it('perabot yang menutup lorong ke tangga dilaporkan', () => {
    // bonsai di lorong antara sekat x=-7 dan tangga x=-4: kasus nyata yang pernah lolos ke data
    const d = salin(); d.perabot.push({ jenis: 'bonsai', x: -5.4, z: -7.6 }, { jenis: 'bonsai', x: -6.2, z: -8.6 }, { jenis: 'bonsai', x: -4.6, z: -8.6 });
    const r = periksaClub(d);
    expect(r.galat.some((g) => /tangga|tidak bisa dicapai/.test(g))).toBe(true);
  });
  it('alat yang dikurung dilaporkan per alat', () => {
    const d = salin();
    const b = d.alat.find((a: any) => a.jenis === 'bench');
    // empat sekat di lantai 2 mengurung bench pertama
    d.dinding.push(
      { jenis: 'sekat', lantai: 1, x0: b.x - 2, z0: b.z - 2, x1: b.x + 2, z1: b.z - 2 },
      { jenis: 'sekat', lantai: 1, x0: b.x - 2, z0: b.z + 2, x1: b.x + 2, z1: b.z + 2 },
      { jenis: 'sekat', lantai: 1, x0: b.x - 2, z0: b.z - 2, x1: b.x - 2, z1: b.z + 2 },
      { jenis: 'sekat', lantai: 1, x0: b.x + 2, z0: b.z - 2, x1: b.x + 2, z1: b.z + 2 },
    );
    const r = periksaClub(d);
    expect(r.galat.some((g) => /^alat bench1 (tidak bisa dicapai|terkepung)/.test(g))).toBe(true);
  });
  it('alat bertumpuk dilaporkan', () => {
    const d = salin(); const a = d.alat[0]; d.alat.push({ ...a });
    expect(periksaClub(d).galat.some((g) => /bertumpuk/.test(g))).toBe(true);
  });
});
