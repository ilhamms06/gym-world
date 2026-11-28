import { describe, expect, it } from 'vitest';
import mampang from '../src/data/club/ftl-mampang.json';
import { alatDari, interaksiDari, muatDenah, periksaDenah, SkemaDenah, tabrakDari } from '../src/sim/denah';

const salin = () => JSON.parse(JSON.stringify(mampang)) as Record<string, any>;

describe('denah club', () => {
  it('denah Mampang lolos skema dan pemeriksaan logis', () => {
    const d = muatDenah(mampang);
    expect(periksaDenah(d)).toEqual([]);
    expect(d.alat.length).toBe(21);
  });
  it('warna bernama dan hex diubah jadi angka', () => {
    const d = muatDenah(mampang);
    expect(typeof d.lantaiAtas.a).toBe('number');
    expect(d.npc[0]!.profil.kulit).toBe(0xf5c9a0);
  });
  it('menolak denah yang salah bentuk dengan pesan yang menyebut bagiannya', () => {
    const j = salin(); delete j.gedung.hx;
    expect(() => muatDenah(j)).toThrow(/hx/);
    const k = salin(); k.versi = 99;
    expect(SkemaDenah.safeParse(k).success).toBe(false);
    const w = salin(); w.perabot[0].jenis = 'tidakAda';
    expect(SkemaDenah.safeParse(w).success).toBe(false);
    const c = salin(); c.lantaiAtas.a = 'merahMuda';
    expect(SkemaDenah.safeParse(c).success).toBe(false);
  });
  it('menolak alat di lubang tangga, di luar gedung, dan alat bertumpuk', () => {
    const a = salin(); a.alat.push({ jenis: 'bench', x: 0, z: -10, rot: 0, lantai: 1 });
    expect(() => muatDenah(a)).toThrow(/lubang tangga/);
    const b = salin(); b.alat[0].x = 99;
    expect(() => muatDenah(b)).toThrow(/di luar gedung/);
    const c = salin(); c.alat.push({ ...c.alat[0] });
    expect(() => muatDenah(c)).toThrow(/bertumpuk/);
  });
  it('menolak tangga yang tidak menempel dinding utara', () => {
    const j = salin(); j.gedung.tangga.z0 = -8;
    expect(() => muatDenah(j)).toThrow(/tangga/);
  });
  it('tabrakan: gerbang ada di daftar dan bisa dimatikan; dinding luar menutup gedung', () => {
    const d = muatDenah(mampang), t = tabrakDari(d);
    expect(t.semua).toContain(t.gerbang);
    const { hx, hz } = d.gedung;
    expect(t.semua.some((k) => k.minZ <= -hz && k.maxZ >= -hz && k.minX <= -hx && k.maxX >= hx)).toBe(true);
    expect(t.semua.some((k) => k.minX <= hx && k.maxX >= hx && k.minZ <= -hz && k.maxZ >= hz)).toBe(true);
    // pintu depan tertutup
    expect(t.semua.some((k) => k.minZ <= hz && k.maxZ >= hz && k.minX <= -d.gedung.pintu && k.maxX >= d.gedung.pintu)).toBe(true);
  });
  it('alat dan interaksi diturunkan dari denah dengan angka katalog', () => {
    const d = muatDenah(mampang), alat = alatDari(d);
    expect(new Set(alat.map((a) => a.id)).size).toBe(alat.length);
    expect(alat.every((a) => a.durasi > 0 && a.energi > 0)).toBe(true);
    const i = interaksiDari(d);
    expect(i.filter((x) => x.jenis === 'npc').length).toBe(d.npc.length);
    expect(i.filter((x) => x.jenis === 'gerbang').length).toBe(1);
  });
});
