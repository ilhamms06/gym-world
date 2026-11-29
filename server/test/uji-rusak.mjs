// Uji server menolak pesan rusak, banjir pesan, dan nama ruang aneh. Jalankan bersama uji-ruang.mjs (server harus berjalan).
const PORT = process.env.PORT ?? 8787; // PORT=8796 untuk server uji sendiri, supaya tidak mengganggu server pengembangan
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const ws = new WebSocket(`ws://localhost:${PORT}/ruang/ftl-mampang~1`); const log = []; let tutup = null;
ws.onmessage = (e) => log.push(JSON.parse(e.data)); ws.onclose = (e) => (tutup = e.code);
await new Promise((r) => (ws.onopen = r));
ws.send(JSON.stringify({ t: 'hello', club: 'ftl-mampang', nama: 'Xena' })); await tidur(400);
for (let i = 0; i < 14; i++) { ws.send(i % 2 ? 'bukan json' : JSON.stringify({ t: 'pos', x: 'a' })); await tidur(30); }
await tidur(400);
console.log('galat diterima:', log.filter((m) => m.t === 'galat').map((m) => m.kode + ': ' + m.pesan), '| kode tutup:', tutup);
const bad2 = await fetch(`http://localhost:${PORT}/ruang/BUKAN_NAMA`); console.log('nama ruang aneh -> HTTP', bad2.status);
const gaib = new WebSocket(`ws://localhost:${PORT}/ruang/club-gaib~1`); const gagal = await new Promise((r) => { gaib.onerror = () => r(true); gaib.onopen = () => r(false); setTimeout(() => r('waktu'), 3000); }); console.log('club tak dikenal -> koneksi ditolak:', gagal);
// banjir pesan
const w2 = new WebSocket(`ws://localhost:${PORT}/ruang/ftl-mampang~1`); let k2 = null; const l2 = []; w2.onmessage = (e) => l2.push(JSON.parse(e.data)); w2.onclose = (e) => (k2 = e.code);
await new Promise((r) => (w2.onopen = r)); w2.send(JSON.stringify({ t: 'hello', club: 'ftl-mampang', nama: 'Banjir' })); await tidur(300);
for (let i = 0; i < 300; i++) w2.send(JSON.stringify({ t: 'pos', x: 0, y: 0, z: 9.5, yaw: 0, pose: 'diam' }));
await tidur(500); console.log('banjir 300 pesan -> kode tutup:', k2, l2.filter((m) => m.t === 'galat').map((m) => m.kode));
process.exit(0);
