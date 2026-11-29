// Uji server ruang yang sedang berjalan. Jalankan: `npm run dev:server` di satu terminal, lalu `npm run test:server` di terminal lain.
// Memakai pemain tamu, jadi server harus berjalan dengan IZINKAN_TAMU=1 (server/.dev.vars), dan tanpa NPC supaya alat tidak dipakai NPC:
//   npx wrangler dev --config server/wrangler.toml --port 8796 --var ORIGIN_DIIZINKAN: --var NPC_NONAKTIF:1   lalu   PORT=8796 npm run test:server
const PORT = process.env.PORT ?? 8787; // PORT=8796 untuk server uji sendiri, supaya tidak mengganggu server pengembangan
const URL = `ws://localhost:${PORT}/ruang/ftl-mampang~1`;
const H = 3.8, tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const profil = { kulit: 16106912, rambut: 1840678, gayaRambut: 'jambul', baju: 16739901, celana: 2767498, bentuk: 'normal' };
function klien(nama) {
  const ws = new WebSocket(URL), log = [], tunggu = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); log.push(m); for (const t of tunggu.slice()) if (t.f(m)) { tunggu.splice(tunggu.indexOf(t), 1); t.r(m); } };
  const buka = new Promise((r) => (ws.onopen = r));
  return {
    nama, ws, log,
    async hello() { await buka; ws.send(JSON.stringify({ t: 'hello', club: 'ftl-mampang', nama, profil, lv: 3, lemak: 0.5, otot: 0.2 })); return this.tunggu((m) => m.t === 'masuk' || m.t === 'galat'); },
    kirim(o) { ws.send(JSON.stringify(o)); },
    tunggu(f, ms = 4000) { const ada = log.find(f); if (ada) return Promise.resolve(ada); return new Promise((r, j) => { tunggu.push({ f, r }); setTimeout(() => j(new Error(nama + ': waktu habis menunggu')), ms); }); },
  };
}
async function jalan(c, dari, ke, y0, y1) { // melangkah 0,6 m per 100 ms
  const d = Math.hypot(ke[0] - dari[0], ke[1] - dari[1]), n = Math.max(1, Math.ceil(d / 0.6));
  for (let i = 1; i <= n; i++) { const t = i / n; c.kirim({ t: 'pos', x: dari[0] + (ke[0] - dari[0]) * t, y: y0 + (y1 - y0) * t, z: dari[1] + (ke[1] - dari[1]) * t, yaw: 0, pose: 'lari' }); await tidur(110); }
}
async function keBench(c) {
  c.kirim({ t: 'pos', x: 0, y: 0, z: 9.5, yaw: 0, pose: 'diam' }); await tidur(150);
  await jalan(c, [0, 9.5], [-5, -10.5], 0, 0);
  await jalan(c, [-5, -10.5], [6, -10.5], 0, H);   // tangga: x -4..6, naik ke lantai 2
  await jalan(c, [6, -10.5], [-9, 0], H, H);        // ke dekat bench1 (-10, 0)
}
const hasil = []; const cek = (nama, ok, info = '') => { hasil.push(ok); console.log((ok ? 'LULUS ' : 'GAGAL ') + nama + (info ? ' — ' + info : '')); };

const A = klien('Aldi'), B = klien('Bima');
const mA = await A.hello(); cek('A masuk tanpa pemain lain', mA.t === 'masuk' && mA.pemain.length === 0, 'id ' + mA.id);
const mB = await B.hello(); cek('B melihat A di daftar', mB.t === 'masuk' && mB.pemain.some((p) => p.nama === 'Aldi' && p.profil.gayaRambut === 'jambul'));
await A.tunggu((m) => m.t === 'datang' && m.pemain.nama === 'Bima'); cek('A diberi tahu B datang', true);

A.kirim({ t: 'pos', x: 0.5, y: 0, z: 9.2, yaw: 1.2, pose: 'jalan' });
const snap = await B.tunggu((m) => m.t === 'snap' && m.p.some((s) => s[0] === mA.id && s[1] === 0.5)); cek('B menerima posisi A lewat siaran', !!snap);

A.kirim({ t: 'pos', x: 14, y: 0, z: -10, yaw: 0, pose: 'lari' });
const kor = await A.tunggu((m) => m.t === 'koreksi'); cek('lompatan jauh dikoreksi server', kor.x === 0.5 && kor.z === 9.2, `kembali ke ${kor.x}, ${kor.z}`);

A.kirim({ t: 'pakai', alat: 'bench1' });
const tolak = await A.tunggu((m) => m.t === 'ditolak' && m.alat === 'bench1'); cek('klaim dari jauh ditolak', tolak.alasan === 'beda lantai' || tolak.alasan === 'terlalu jauh', tolak.alasan);

console.log('... A dan B berjalan ke lantai 2 (sekitar 15 detik)');
await Promise.all([keBench(A), keBench(B)]);
A.kirim({ t: 'pakai', alat: 'bench1' });
const klaim = await B.tunggu((m) => m.t === 'klaim' && m.alat === 'bench1'); cek('A berhasil klaim bench1 dan B diberi tahu', klaim.id === mA.id, `ditaruh di ${klaim.x},${klaim.y},${klaim.z}`);
B.kirim({ t: 'pakai', alat: 'bench1' });
const bentrok = await B.tunggu((m) => m.t === 'ditolak' && m.alat === 'bench1'); cek('B klaim alat yang sama ditolak', bentrok.alasan === 'sedang dipakai');
A.kirim({ t: 'pos', x: -9, y: H, z: 3, yaw: 0, pose: 'jalan' }); await tidur(300);
cek('posisi A dikunci saat memakai alat', !B.log.some((m) => m.t === 'snap' && m.p.some((s) => s[0] === mA.id && s[3] === 3)));
A.kirim({ t: 'selesai', alat: 'bench1' });
const ok = await A.tunggu((m) => m.t === 'selesaiOk'); cek('selesai terlalu cepat dinyatakan tidak sah', ok.sah === false);
await B.tunggu((m) => m.t === 'lepas' && m.alat === 'bench1'); cek('B diberi tahu alat lepas', true);
B.kirim({ t: 'pakai', alat: 'bench1' });
const k2 = await A.tunggu((m) => m.t === 'klaim' && m.id === mB.id); cek('B sekarang bisa klaim', !!k2);

// ---------- sosial: emote, chat, saring, jarak, laju ----------
const C = klien('Citra'); await C.hello(); // di spawn lantai 1, jauh dari A dan B di lantai 2
A.kirim({ t: 'emote', kode: 'sapa' });
const eB = await B.tunggu((m) => m.t === 'emote' && m.id === mA.id); cek('B melihat emote A', eB.kode === 'sapa');
await A.tunggu((m) => m.t === 'emote' && m.id === mA.id); cek('A juga menerima emotenya sendiri', true);
A.kirim({ t: 'emote', kode: 'kode-ngawur' }); await tidur(150);
cek('emote dengan kode rusak tidak diteruskan', !B.log.some((m) => m.t === 'emote' && m.kode === 'kode-ngawur'));
A.kirim({ t: 'chat', teks: 'Halo Bima!' });
const cB = await B.tunggu((m) => m.t === 'chat' && m.id === mA.id); cek('B menerima chat A', cB.teks === 'Halo Bima!');
A.kirim({ t: 'chat', teks: 'langsung lagi' });
const cepat = await A.tunggu((m) => m.t === 'chatDitolak'); cek('chat beruntun ditolak', cepat.alasan === 'terlalu cepat');
await tidur(1300);
A.kirim({ t: 'chat', teks: 'dasar anjing' });
const kasar = await B.tunggu((m) => m.t === 'chat' && m.teks.includes('*')); cek('kata kasar disensor di server', kasar.teks === 'dasar ******', kasar.teks);
await tidur(1300);
A.kirim({ t: 'chat', teks: 'buka https://contoh.xyz' });
const tautan = await A.tunggu((m) => m.t === 'chatDitolak' && m.alasan !== 'terlalu cepat'); cek('tautan ditolak', /tautan/.test(tautan.alasan), tautan.alasan);
cek('C di lantai lain tidak mendengar apa pun', !C.log.some((m) => m.t === 'chat' || m.t === 'emote'));
C.ws.close();

// ---------- spotter dan antre ----------
const D = klien('Dewi'); await D.hello(); // di lantai 1: terlalu jauh dari bench di lantai 2
D.kirim({ t: 'spot', alat: 'bench1' });
const dTolakSpot = await D.tunggu((m) => m.t === 'ditolak' && m.alat === 'bench1'); cek('spotter dari lantai lain ditolak', dTolakSpot.alasan === 'beda lantai', dTolakSpot.alasan);
D.log.length = 0; D.kirim({ t: 'antre', alat: 'bench1' });
const dTolakAntre = await D.tunggu((m) => m.t === 'ditolak' && m.alat === 'bench1'); cek('antre dari lantai lain ditolak', dTolakAntre.alasan === 'beda lantai', dTolakAntre.alasan);
D.ws.close();

A.kirim({ t: 'spot', alat: 'bench1' });
const sp = await B.tunggu((m) => m.t === 'spot' && m.id === mA.id);
cek('B diberi tahu A jadi spotter di belakang kepala', sp.alat === 'bench1' && Math.abs(sp.x + 10) < 0.01 && Math.abs(sp.z + 1.35) < 0.01 && sp.y === H, `${sp.x},${sp.y},${sp.z}`);
B.kirim({ t: 'selesai', alat: 'bench1' });
await A.tunggu((m) => m.t === 'spotLepas' && m.id === mA.id); cek('spotter dilepas saat pengangkat selesai', true);
const spOk = await A.tunggu((m) => m.t === 'spotOk'); cek('latihan tak sah tidak memberi apa pun ke spotter', spOk.sah === false && !spOk.hasil);
await B.tunggu((m) => m.t === 'selesaiOk'); await tidur(100);

B.kirim({ t: 'pakai', alat: 'bench1' });
await A.tunggu((m) => m.t === 'klaim' && m.id === mB.id && m.alat === 'bench1' && A.log.filter((x) => x.t === 'klaim' && x.id === mB.id).length >= 1);
A.log.length = 0;
A.kirim({ t: 'antre', alat: 'bench1' });
const aAntre = await A.tunggu((m) => m.t === 'antre'); cek('A masuk antrean urutan 1', aAntre.urutan === 1 && aAntre.alat === 'bench1');
B.log.length = 0; A.log.length = 0;
B.kirim({ t: 'batal', alat: 'bench1' });
const giliran = await A.tunggu((m) => m.t === 'giliran'); cek('A dapat giliran saat alat lepas', giliran.alat === 'bench1' && giliran.detik > 0);
const pesan = await B.tunggu((m) => m.t === 'dipesan' && m.id === mA.id); cek('semua tahu alat dicadangkan untuk A', pesan.alat === 'bench1');
B.log.length = 0; B.kirim({ t: 'pakai', alat: 'bench1' });
const dipesan = await B.tunggu((m) => m.t === 'ditolak' && m.alat === 'bench1'); cek('B tidak bisa menyerobot alat yang dicadangkan', dipesan.alasan === 'dipesan', dipesan.alasan);
A.kirim({ t: 'pakai', alat: 'bench1' });
await B.tunggu((m) => m.t === 'klaim' && m.id === mA.id && m.alat === 'bench1'); cek('A memakai alat gilirannya', true);
await B.tunggu((m) => m.t === 'dipesan' && m.id === null); cek('cadangan dicabut setelah dipakai', true);
A.kirim({ t: 'batal', alat: 'bench1' }); await B.tunggu((m) => m.t === 'lepas' && m.alat === 'bench1'); cek('alat lepas lagi', true);

A.ws.close();
await B.tunggu((m) => m.t === 'pergi' && m.id === mA.id); cek('B diberi tahu A pergi', true);
B.ws.close();

console.log(hasil.every(Boolean) ? '\nSEMUA LULUS' : '\nADA YANG GAGAL'); process.exit(hasil.every(Boolean) ? 0 : 1);
