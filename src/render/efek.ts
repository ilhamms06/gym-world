/** Gumpalan debu bergaya kartun: sprite bulat krem yang membesar dan memudar. */
import * as THREE from 'three';
import { tekstur } from './bahan';

interface Debu { s: THREE.Sprite; umur: number; maks: number; vx: number; vy: number; vz: number; awal: number }

export function buatEfek(scene: THREE.Scene) {
  const peta = tekstur(64, 64, (x) => {
    x.fillStyle = '#f4e3c8'; x.strokeStyle = '#8a6a50'; x.lineWidth = 3;
    for (const [cx, cy, r] of [[32, 36, 15], [20, 40, 10], [44, 40, 10], [30, 24, 9]] as const) {
      x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    }
    x.lineWidth = 0;
    for (const [cx, cy, r] of [[32, 36, 15], [20, 40, 10], [44, 40, 10], [30, 24, 9]] as const) {
      x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
    }
  });
  const pool: Debu[] = [];
  for (let i = 0; i < 40; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: peta, transparent: true, depthWrite: false }));
    s.visible = false; scene.add(s);
    pool.push({ s, umur: 0, maks: 1, vx: 0, vy: 0, vz: 0, awal: 0.4 });
  }
  let sisi = 0;
  return {
    /** satu gumpalan di titik (x,z); n>1 menyebar ke segala arah */
    debu(x: number, z: number, n = 1, kuat = 1, y = 0): void {
      for (let i = 0; i < n; i++) {
        const d = pool[sisi++ % pool.length] as Debu;
        const a = (i / n) * Math.PI * 2 + sisi;
        d.umur = 0; d.maks = 0.55 + (i % 3) * 0.1; d.awal = 0.35 + (i % 2) * 0.12;
        d.vx = Math.cos(a) * (n > 1 ? 1.6 : 0.2) * kuat; d.vz = Math.sin(a) * (n > 1 ? 1.6 : 0.2) * kuat; d.vy = 0.5 + (i % 3) * 0.2;
        d.s.position.set(x + (n > 1 ? 0 : (Math.random() - 0.5) * 0.2), 0.18 + y, z);
        d.s.visible = true;
      }
    },
    perbarui(dt: number): void {
      for (const d of pool) {
        if (!d.s.visible) continue;
        d.umur += dt;
        const k = d.umur / d.maks;
        if (k >= 1) { d.s.visible = false; continue; }
        d.s.position.x += d.vx * dt; d.s.position.z += d.vz * dt; d.s.position.y += d.vy * dt;
        d.vx *= 0.94; d.vz *= 0.94;
        const u = d.awal + k * 0.7;
        d.s.scale.set(u, u, 1);
        (d.s.material as THREE.SpriteMaterial).opacity = 1 - k * k;
      }
    },
  };
}
