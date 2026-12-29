/** UV meter: besar butiran tidak boleh bergantung pada ukuran atau skala benda. */
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bahan } from '../src/render/bahan';
import { gabungStatis } from '../src/render/gabung';
import { normalDariTinggi, petakanUV } from '../src/render/tekstur';

/** Perbandingan panjang sisi segitiga di UV dan di dunia, untuk semua sisi. */
function kerapatan(m: THREE.Mesh): number[] {
  const g = m.geometry, p = g.getAttribute('position'), uv = g.getAttribute('uv'), hasil: number[] = [];
  m.updateWorldMatrix(true, false);
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) for (const [j, k] of [[0, 1], [1, 2]] as const) {
    a.fromBufferAttribute(p, i + j).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(p, i + k).applyMatrix4(m.matrixWorld);
    hasil.push(Math.hypot(uv.getX(i + j) - uv.getX(i + k), uv.getY(i + j) - uv.getY(i + k)) / a.distanceTo(b));
  }
  return hasil;
}

describe('tekstur', () => {
  it('butiran sama besar di balok kecil, balok besar, dan balok yang diskalakan', () => {
    const mat = bahan(0x123456, 0.8, 0, 'plester'), akar = new THREE.Group();
    const kecil = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.2, 0.3), mat), besar = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 0.4), mat);
    const skala = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); skala.scale.set(4, 0.5, 2);
    akar.add(kecil, besar, skala); petakanUV(akar);
    for (const m of [kecil, besar, skala]) for (const k of kerapatan(m)) expect(k).toBeCloseTo(1 / 2.4, 4);
  });

  it('mesh gabungan berputar tetap mendapat UV meter dan satu draw call', () => {
    const mat = bahan(0x123456, 0.8, 0, 'plester'), akar = new THREE.Group();
    for (let i = 0; i < 3; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1 + i, 1, 0.5), mat); m.position.x = i * 4; m.rotation.y = i * 0.7; akar.add(m); }
    gabungStatis(akar); petakanUV(akar);
    expect(akar.children).toHaveLength(1);
    for (const k of kerapatan(akar.children[0] as THREE.Mesh)) expect(k).toBeCloseTo(1 / 2.4, 4);
  });

  it('serat kayu memanjang di sisi terpanjang', () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2, 0.1), bahan(0x654321, 0.4, 0, 'kayu')); petakanUV(m);
    const uv = m.geometry.getAttribute('uv') as THREE.BufferAttribute; let u = 0, v = 0;
    for (let i = 0; i < uv.count; i++) { u = Math.max(u, Math.abs(uv.getX(i))); v = Math.max(v, Math.abs(uv.getY(i))); }
    expect(u).toBeGreaterThan(v * 5);
  });

  it('normal map: rata tetap biru, lereng miring menjauhi puncak di kedua sumbu, dan tepi bersambung', () => {
    const S = 16, rata = normalDariTinggi(new Float32Array(S * S).fill(0.3), S, S, 5);
    expect([...rata.slice(0, 4)]).toEqual([128, 128, 255, 255]);
    const bukit = new Float32Array(S * S); // puncak di kolom 8, baris 4
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) bukit[y * S + x] = 0.25 * (Math.cos(((x - 8) / S) * Math.PI * 2) + Math.cos(((y - 4) / S) * Math.PI * 2));
    const n = normalDariTinggi(bukit, S, S, 4), di = (x: number, y: number, k: number) => n[(y * S + x) * 4 + k] as number;
    expect(di(4, 4, 0)).toBeLessThan(110); expect(di(12, 4, 0)).toBeGreaterThan(145); // kiri miring ke -U, kanan ke +U
    expect(di(8, 0, 1)).toBeLessThan(110); expect(di(8, 8, 1)).toBeGreaterThan(145); // bawah miring ke -V, atas ke +V
    expect(Math.abs(di(0, 4, 0) - 128)).toBeLessThan(2); // lembah tepat di tepi: dibaca melewati sambungan
    for (let i = 0; i < n.length; i += 4) expect(Math.hypot((n[i] as number) / 127.5 - 1, (n[i + 1] as number) / 127.5 - 1, (n[i + 2] as number) / 127.5 - 1)).toBeCloseTo(1, 1);
  });

  it('material sewarna berbagi satu tekstur dan tetap satu material', () => {
    const a = bahan(0x111111, 0.8, 0, 'karet'), b = bahan(0x222222, 0.8, 0, 'karet');
    expect(a.map).toBe(b.map); expect(bahan(0x111111, 0.8, 0, 'karet')).toBe(a);
  });
});
