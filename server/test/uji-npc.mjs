// Uji NPC pengisi pada server yang berjalan (dengan NPC aktif). Jalankan:
//   npm run dev:server   lalu   node server/test/uji-npc.mjs      (PORT=8796 bila servernya di port lain)
// Lama: sekitar 90 detik, karena NPC berjalan sungguhan dari lobi ke lantai 2 dan pulang lewat jalan yang sama.
const PORT = process.env.PORT ?? 8787, URL = `ws://localhost:${PORT}/ruang/ftl-mampang~7`;
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const profil = { kulit: 16106912, rambut: 1840678, gayaRambut: 'jambul', baju: 16739901, celana: 2767498, bentuk: 'normal' };
function klien(nama) {
  const ws = new WebSocket(URL), log = [];
  ws.onmessage = (e) => log.push(JSON.parse(e.data));
  const buka = new Promise((r) => (ws.onopen = r));
  return {
    nama, ws, log,
    async hello() { await buka; ws.send(JSON.stringify({ t: 'hello', club: 'ftl-mampang', nama, profil, lv: 3, lemak: 0.5, otot: 0.2 })); return this.tunggu((m) => m.t === 'masuk' || m.t === 'galat'); },
    tunggu(f, ms = 5000) { const t0 = Date.now(); return new Promise((r, j) => { const i = setInterval(() => { const m = log.find(f); if (m) { clearInterval(i); r(m); } else if (Date.now() - t0 > ms) { clearInterval(i); j(new Error(nama + ': waktu habis menunggu')); } }, 50); }); },
  };
}
const hasil = []; const cek = (nama, ok, info = '') => { hasil.push(ok); console.log((ok ? 'LULUS ' : 'GAGAL ') + nama + (info ? ' — ' + info : '')); };
const npcDatang = (c) => c.log.filter((m) => m.t === 'datang' && m.pemain.npc).map((m) => m.pemain);

try {
  const A = klien('Aldi'); const mA = await A.hello();
  cek('ruang kosong: belum ada NPC saat masuk', mA.t === 'masuk' && mA.pemain.length === 0);
  await A.tunggu((m) => m.t === 'datang' && m.pemain.npc, 3000); cek('NPC pertama muncul begitu ada pemain', true);
  await tidur(18000);
  const n1 = npcDatang(A);
  cek('satu pemain: gym diisi 5 NPC (target 6 orang)', n1.length === 5, `${n1.length} NPC: ${n1.map((p) => p.nama).join(', ')}`);
  cek('NPC punya penampilan dan tidak di luar gedung', n1.every((p) => p.profil?.gayaRambut && Math.abs(p.x) < 15 && Math.abs(p.z) < 12 && p.id.startsWith('npc-')));
  cek('nama NPC tidak ada yang kembar', new Set(n1.map((p) => p.nama)).size === n1.length);

  const B = klien('Bima'); const mB = await B.hello();
  const npcB = mB.pemain.filter((p) => p.npc);
  cek('pemain kedua melihat NPC yang ada, bertanda npc', npcB.length >= 4 && mB.pemain.some((p) => p.nama === 'Aldi' && !p.npc), `${npcB.length} NPC`);

  // NPC memakai alat lewat jalur klaim yang sama dengan pemain
  const klaimNpc = await A.tunggu((m) => m.t === 'klaim' && String(m.id).startsWith('npc-'), 60000);
  cek('NPC naik ke lantai 2 dan memakai alat', klaimNpc.y > 3 && klaimNpc.alat.length > 0, `${klaimNpc.id} di ${klaimNpc.alat}`);
  await A.tunggu((m) => m.t === 'lepas' && m.alat === klaimNpc.alat, 15000); cek('NPC melepas alat setelah latihan', true);
  cek('NPC bergerak lewat siaran posisi', A.log.some((m) => m.t === 'snap' && m.p.some((s) => String(s[0]).startsWith('npc-'))));

  // pemain bertambah: NPC mengalah dan pulang
  const C = klien('Citra'), D = klien('Dewi'); await C.hello(); await D.hello();
  const pergi = await A.tunggu((m) => m.t === 'pergi' && String(m.id).startsWith('npc-'), 60000);
  cek('pemain bertambah: NPC pulang dan dihapus', !!pergi, pergi.id);

  // semua pemain keluar: ruang bersih untuk pemain berikutnya
  for (const c of [A, B, C, D]) c.ws.close();
  await tidur(800);
  const E = klien('Eko'); const mE = await E.hello();
  cek('ruang kosong lagi: NPC lama tidak tertinggal', mE.pemain.length === 0 && Object.keys(mE.klaim).length === 0, JSON.stringify(Object.keys(mE.klaim)));
  E.ws.close();
} catch (e) { cek('uji berjalan tanpa galat', false, e.message); }
console.log(hasil.every(Boolean) ? '\nSEMUA LULUS' : '\nADA YANG GAGAL'); process.exit(hasil.every(Boolean) ? 0 : 1);
