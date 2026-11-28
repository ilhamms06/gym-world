import { describe, expect, it } from 'vitest';
import { barisProfil, NAMA_VALID, pemainDariCloud, pilihProgres, profilDariCloud } from '../src/sim/sinkron';
import { PROFIL_BAKU } from '../src/sim/profil';
import { pemainBaru, VERSI_SIMPANAN } from '../src/sim/state';

describe('sinkron akun', () => {
  it('nama: batas yang sama dengan SQL', () => {
    for (const ok of ['Budi', 'Sari_99', 'a.b-c d', 'Ñandú', '12']) expect(NAMA_VALID.test(ok), ok).toBe(true);
    for (const salah of ['x', '', '<script>', 'a'.repeat(21), 'rm -rf/', 'nama\nbaru']) expect(NAMA_VALID.test(salah), salah).toBe(false);
  });

  it('profil bolak-balik cloud tanpa kehilangan data, dan menolak data rusak', () => {
    const p = { ...PROFIL_BAKU, nama: 'Budi' };
    const b = barisProfil(p);
    expect(profilDariCloud(b.nama, b.penampilan)).toEqual(p);
    expect(profilDariCloud('Budi', { ...b.penampilan, gayaRambut: 'mohawk' })).toBeNull();
    expect(profilDariCloud('Budi', { ...b.penampilan, kulit: -1 })).toBeNull();
    expect(profilDariCloud('x', b.penampilan)).toBeNull();
    expect(profilDariCloud('Budi', null)).toBeNull();
  });

  it('profil lama di cloud (tanpa pilihan baju, celana, sepatu) tetap terbaca dengan gaya bawaan', () => {
    const lama = { kulit: 1, rambut: 2, gayaRambut: 'jambul', baju: 3, celana: 4, bentuk: 'normal' };
    const p = profilDariCloud('Budi', lama);
    expect(p).not.toBeNull();
    expect(p).toMatchObject({ gayaBaju: 'kaos', gayaCelana: 'pendek', gayaSepatu: 'sneaker', sepatu: 0xf5f1e8 });
    expect(profilDariCloud('Budi', { ...lama, gayaBaju: 'jubah' })).toBeNull();
    expect(profilDariCloud('Budi', { ...lama, gayaRambut: 'kuncir' })?.gayaRambut).toBe('kuncir');
  });

  it('progres cloud: valid diterima, di luar batas atau tidak lengkap ditolak, versi asing ditolak', () => {
    const p = pemainBaru('gemuk');
    expect(pemainDariCloud(JSON.parse(JSON.stringify(p)), VERSI_SIMPANAN)).toEqual(p);
    expect(pemainDariCloud({ ...p, lemak: 3 }, VERSI_SIMPANAN)).toBeNull();
    expect(pemainDariCloud({ ...p, lv: 0 }, VERSI_SIMPANAN)).toBeNull();
    expect(pemainDariCloud({ lv: 1 }, VERSI_SIMPANAN)).toBeNull();
    expect(pemainDariCloud(p, 999)).toBeNull();
    expect(pemainDariCloud('bukan objek', VERSI_SIMPANAN)).toBeNull();
  });

  it('progres cloud versi 1 dimigrasi (ditambah bentuk tubuh normal)', () => {
    const lama = { lv: 2, xp: 5, energi: 50, kekuatan: 1.5, stamina: 1.2, sesi: 4 };
    const r = pemainDariCloud(lama, 1);
    expect(r).not.toBeNull();
    expect(r!.lemak).toBeGreaterThan(0);
    expect(r!.lv).toBe(2);
  });

  it('pilihProgres: akun baru mengunggah lokal; akun lama menang atas data tamu', () => {
    const lokal = { ...pemainBaru(), lv: 5, sesi: 40 }, cloud = { ...pemainBaru(), lv: 2, sesi: 9 };
    expect(pilihProgres(lokal, null, false)).toEqual({ pakai: 'lokal', unggah: true });
    expect(pilihProgres(lokal, cloud, false)).toEqual({ pakai: 'cloud', unggah: false });
  });

  it('pilihProgres: data lokal milik akun yang lebih maju diunggah; yang lebih lama tidak menimpa', () => {
    const maju = { ...pemainBaru(), lv: 3, sesi: 12 }, lama = { ...pemainBaru(), lv: 3, sesi: 10 };
    expect(pilihProgres(maju, lama, true)).toEqual({ pakai: 'lokal', unggah: true });
    expect(pilihProgres(lama, maju, true)).toEqual({ pakai: 'cloud', unggah: false });
    expect(pilihProgres(maju, maju, true)).toEqual({ pakai: 'cloud', unggah: false });
  });
});
