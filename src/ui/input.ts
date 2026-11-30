/** Masukan: keyboard, joystick virtual, dan geser untuk memutar kamera. Semua dijadikan nilai sederhana. */
export interface Masukan {
  gerak: { x: number; y: number };
  lari: boolean;
  /** tombol Lari di layar: lari terus sampai ditekan lagi */
  lariTetap: boolean;
  /** ambil dan nol-kan perubahan sudut kamera sejak pemanggilan terakhir */
  ambilPutar(): { yaw: number; pitch: number; zoom: number };
  saatAksi: (() => void) | null;
  /** Spasi atau tombol Lompat; saat memakai alat, spasi jadi tombol mini-game (lepas = `saatLepas`) */
  saatLompat: (() => void) | null;
  saatLepas: (() => void) | null;
}

export function pasangMasukan(kanvas: HTMLElement): Masukan {
  const tombol = new Set<string>();
  const joy = { x: 0, y: 0 };
  const putar = { yaw: 0, pitch: 0, zoom: 0 };
  const m: Masukan = {
    gerak: { x: 0, y: 0 }, lari: false, lariTetap: false, saatAksi: null, saatLompat: null, saatLepas: null,
    ambilPutar() { const r = { ...putar }; putar.yaw = putar.pitch = putar.zoom = 0; return r; },
  };

  const hitung = () => {
    let x = (tombol.has('d') || tombol.has('arrowright') ? 1 : 0) - (tombol.has('a') || tombol.has('arrowleft') ? 1 : 0);
    let y = (tombol.has('w') || tombol.has('arrowup') ? 1 : 0) - (tombol.has('s') || tombol.has('arrowdown') ? 1 : 0);
    if (x || y) { const n = Math.hypot(x, y); x /= n; y /= n; }
    m.gerak.x = x || joy.x; m.gerak.y = y || joy.y;
    m.lari = tombol.has('shift') || m.lariTetap;
  };

  window.addEventListener('keydown', (e) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    const k = e.key.toLowerCase();
    if (k === 'e' || k === 'enter') { if (!e.repeat) m.saatAksi?.(); e.preventDefault(); return; }
    if (k === ' ') { if (!e.repeat) m.saatLompat?.(); e.preventDefault(); return; }
    tombol.add(k); hitung();
  });
  window.addEventListener('keyup', (e) => { if (e.key === ' ') m.saatLepas?.(); tombol.delete(e.key.toLowerCase()); hitung(); });
  window.addEventListener('blur', () => { tombol.clear(); hitung(); });

  // Geser di kanvas untuk memutar kamera (mouse dan sentuh).
  const aktif = new Map<number, { x: number; y: number }>();
  kanvas.addEventListener('pointerdown', (e) => { aktif.set(e.pointerId, { x: e.clientX, y: e.clientY }); kanvas.setPointerCapture(e.pointerId); });
  kanvas.addEventListener('pointermove', (e) => {
    const p = aktif.get(e.pointerId);
    if (!p) return;
    putar.yaw -= (e.clientX - p.x) * 0.006; putar.pitch += (e.clientY - p.y) * 0.004;
    p.x = e.clientX; p.y = e.clientY;
  });
  const lepas = (e: PointerEvent) => { aktif.delete(e.pointerId); };
  kanvas.addEventListener('pointerup', lepas); kanvas.addEventListener('pointercancel', lepas);
  kanvas.addEventListener('wheel', (e) => { putar.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });

  // Joystick
  const dasar = document.getElementById('joy') as HTMLElement, kenop = document.getElementById('joyKenop') as HTMLElement;
  let idJoy = -1;
  const geser = (e: PointerEvent) => {
    const b = dasar.getBoundingClientRect(), r = b.width / 2;
    let dx = e.clientX - (b.left + r), dy = e.clientY - (b.top + r);
    const n = Math.hypot(dx, dy);
    if (n > r) { dx = (dx / n) * r; dy = (dy / n) * r; }
    kenop.style.transform = `translate(${dx}px,${dy}px)`;
    const mx = Math.hypot(dx, dy) / r;
    joy.x = mx < 0.12 ? 0 : dx / r; joy.y = mx < 0.12 ? 0 : -dy / r;
    hitung();
  };
  dasar.addEventListener('pointerdown', (e) => { idJoy = e.pointerId; dasar.setPointerCapture(e.pointerId); geser(e); });
  dasar.addEventListener('pointermove', (e) => { if (e.pointerId === idJoy) geser(e); });
  const selesai = (e: PointerEvent) => {
    if (e.pointerId !== idJoy) return;
    idJoy = -1; joy.x = joy.y = 0; kenop.style.transform = ''; hitung();
  };
  dasar.addEventListener('pointerup', selesai); dasar.addEventListener('pointercancel', selesai);

  (document.getElementById('tombolAksi') as HTMLElement).addEventListener('pointerdown', (e) => { e.preventDefault(); m.saatAksi?.(); });
  (document.getElementById('tombolLompat') as HTMLElement).addEventListener('pointerdown', (e) => { e.preventDefault(); m.saatLompat?.(); });
  const tLari = document.getElementById('tombolLari') as HTMLElement;
  tLari.addEventListener('click', () => { m.lariTetap = !m.lariTetap; tLari.classList.toggle('aktif', m.lariTetap); hitung(); });
  return m;
}
