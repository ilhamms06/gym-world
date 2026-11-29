/**
 * Asal (header Origin) yang boleh membuka koneksi ke server ruang. Murni, supaya bisa diuji.
 * Entri daftar dipisah koma. Entri boleh memuat `*` yang berarti tepat satu label subdomain, misalnya
 * `https://*.gym-world.pages.dev` untuk alamat preview. Daftar kosong berarti semua asal (hanya untuk pengembangan).
 */
export function asalBoleh(daftar: string | undefined, asal: string | null): boolean {
  const izin = (daftar ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (izin.length === 0) return true;
  if (asal === null) return false;
  return izin.some((pola) => cocok(pola, asal));
}

function cocok(pola: string, asal: string): boolean {
  if (!pola.includes('*')) return pola === asal;
  // Satu label saja (huruf, angka, strip): tidak boleh melewati titik atau garis miring, supaya
  // `https://evil.com/.gym-world.pages.dev` atau `https://a.b.gym-world.pages.dev` tidak lolos.
  const kebal = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${pola.split('*').map(kebal).join('[a-z0-9-]+')}$`, 'i').test(asal);
}
