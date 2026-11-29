import { describe, expect, it } from 'vitest';
import { MAKS_CHAT, saringChat } from '../src/sim/saring';

const ok = (t: string) => { const r = saringChat(t); if (!r.ok) throw new Error(`ditolak: ${r.alasan}`); return r.teks; };
const tolak = (t: string) => { const r = saringChat(t); if (r.ok) throw new Error(`lolos: ${r.teks}`); return r.alasan; };

describe('saringChat', () => {
  it('meloloskan sapaan biasa dan merapikan spasi', () => {
    expect(ok('Halo semua!')).toBe('Halo semua!');
    expect(ok('  bench   kosong  ')).toBe('bench kosong');
  });
  it('tidak salah sasaran pada kata wajar yang mirip', () => {
    for (const t of ['satai ayam enak', 'tahu goreng', 'pass hit the gym', 'kamu mau babian?', 'classic', 'Assist dong']) expect(ok(t)).toBe(t);
  });
  it('menyensor kata kasar per kata, termasuk yang diakali', () => {
    expect(ok('dasar anjing')).toBe('dasar ******');
    expect(ok('4nj1ng lu')).toBe('****** lu');
    expect(ok('anjiiing banget')).toBe('******** banget');
    expect(ok('kamu tai')).toBe('kamu ***');
    expect(ok('F.U.C.K off')).toBe('******* off');
  });
  it('menolak kata kasar yang dieja huruf demi huruf', () => {
    expect(tolak('a n j i n g')).toBe('kata kasar');
  });
  it('menolak tautan dan nomor telepon', () => {
    expect(tolak('buka https://contoh.xyz')).toMatch(/tautan/);
    expect(tolak('cek www.contoh.co')).toMatch(/tautan/);
    expect(tolak('wa gue contoh.com')).toMatch(/tautan/);
    expect(tolak('hubungi 0812-3456-7890')).toMatch(/nomor/);
    expect(ok('set ke-3, 12 rep')).toBe('set ke-3, 12 rep');
  });
  it('menolak kosong dan terlalu panjang, dan membuang karakter kontrol', () => {
    expect(tolak('   ')).toBe('kosong');
    expect(tolak('​​')).toBe('kosong');
    expect(tolak('a'.repeat(MAKS_CHAT + 1))).toBe('terlalu panjang');
    expect(ok('a'.repeat(MAKS_CHAT))).toHaveLength(MAKS_CHAT);
    expect(ok('ha\u0000lo')).toBe('ha lo');
  });
});
