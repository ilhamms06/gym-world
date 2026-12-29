/** Kerangka karakter: bobot kulit, IK, dan pose yang harus menyentuh lantai atau alat. */
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { JENIS_ALAT, type JenisAlat } from '../src/data/alat';
import { PROFIL_BAKU } from '../src/sim/profil';
import { TEMPAT } from '../src/sim/tempat';
import type { Avatar } from '../src/render/avatar';
import type { BagianAlat, Pose } from '../src/render/gerakan';
import { TULANG } from '../src/render/tulang';

// Avatar menggambar tekstur kecil ke kanvas; di Node cukup kanvas tiruan yang menerima semua panggilan.
const konteks: unknown = new Proxy(() => undefined, { get: () => konteks, apply: () => konteks, set: () => true });
const kanvas = () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (_t, k) => (k === 'getImageData' ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : konteks), set: () => true }) });
let A: typeof import('../src/render/avatar'), Gr: typeof import('../src/render/gerakan'), Al: typeof import('../src/render/alat');
beforeAll(async () => {
  (globalThis as { document?: unknown }).document = { createElement: kanvas };
  [A, Gr, Al] = await Promise.all([import('../src/render/avatar'), import('../src/render/gerakan'), import('../src/render/alat')]);
});

const dunia = (o: THREE.Object3D): THREE.Vector3 => o.getWorldPosition(new THREE.Vector3());
/** Jalankan pose sampai peralihannya selesai, lalu panggil `cek` tiap bingkai selama beberapa putaran. */
function jalankan(a: Avatar, pose: Pose, cek: () => void, kec = 1, bagian?: BagianAlat): void {
  for (let i = 0; i < 240; i++) {
    Gr.animasiAvatar(a, 1 / 60, kec, pose, i / 60, bagian);
    a.grup.updateMatrixWorld(true);
    if (i > 40) cek();
  }
}
/** Titik terendah sepatu menurut kulit yang sudah diputar tulangnya (satuan model). */
function solTerendah(a: Avatar): number {
  a.skeleton.update();
  const v = new THREE.Vector3(); let y = Infinity;
  for (const m of [a.morf[1], a.morf[3]] as THREE.SkinnedMesh[]) {
    const n = m.geometry.getAttribute('position').count;
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); y = Math.min(y, v.y); }
  }
  return y;
}

describe('kerangka', () => {
  it('bobot tiap titik berjumlah 1 dan pose ikat tidak mengubah bentuk', () => {
    const a = A.buatAvatar({ ...PROFIL_BAKU, gayaCelana: 'rok' });
    a.grup.updateMatrixWorld(true); a.skeleton.update();
    const v = new THREE.Vector3(), p = new THREE.Vector3();
    for (const m of a.morf) {
      const w = m.geometry.getAttribute('skinWeight'), pos = m.geometry.getAttribute('position');
      for (let i = 0; i < w.count; i++) {
        expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 5);
        expect(m.getVertexPosition(i, v).distanceTo(p.fromBufferAttribute(pos, i))).toBeLessThan(1e-5);
      }
    }
    expect(a.skeleton.bones).toHaveLength(TULANG.length);
  });

  it('IK mencapai sasaran, siku dan lutut mengarah ke kutubnya', () => {
    const q = new THREE.Quaternion(), ujung = new THREE.Vector3(), sendi = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
    for (const lutut of [true, false]) for (const t of [[0.1, -0.4, 0.2], [-0.2, 0.3, 0.2], [0.05, -0.5, -0.1], [0.3, 0.05, 0.1]] as const) {
      const sasaran = new THREE.Vector3(...t), kutub = new THREE.Vector3(0.2, -0.3, lutut ? 1 : -1);
      const tekuk = Gr.ikDuaRuas(0.3, 0.3, sasaran, kutub, lutut, q);
      sendi.set(0, -0.3, 0).applyQuaternion(q);
      ujung.set(0, -0.3, 0).applyAxisAngle(X, lutut ? tekuk : -tekuk).applyQuaternion(q).add(sendi);
      expect(ujung.distanceTo(sasaran)).toBeLessThan(1e-4);
      expect(sendi.clone().addScaledVector(sasaran, -sendi.dot(sasaran) / sasaran.lengthSq()).dot(kutub)).toBeGreaterThan(0);
    }
  });

  it('telapak tidak menembus lantai saat diam, berjalan, dan berlari; berjalan selalu menapak', () => {
    for (const pose of ['diam', 'jalan', 'lari'] as const) {
      const a = A.buatAvatar(PROFIL_BAKU);
      jalankan(a, pose, () => { const y = solTerendah(a); expect(y, pose).toBeGreaterThan(-0.03); if (pose !== 'lari') expect(y, pose).toBeLessThan(0.03); });
    }
  });

  it('lengan berayun berlawanan dengan kaki di sisi yang sama', () => {
    const a = A.buatAvatar(PROFIL_BAKU);
    let jumlah = 0;
    jalankan(a, 'jalan', () => { jumlah += dunia(a.tulang.tanganK).z * dunia(a.tulang.telapakK).z; });
    expect(jumlah).toBeLessThan(0);
  });

  it('semua pose alat menghasilkan angka yang sah untuk badan kurus dan gemuk', () => {
    for (const jenis of JENIS_ALAT) for (const lemak of [0, 1]) {
      const a = A.buatAvatar(PROFIL_BAKU); A.terapkanTubuh(a, lemak, lemak);
      jalankan(a, jenis, () => { for (const b of a.skeleton.bones) expect(b.matrixWorld.elements.every(Number.isFinite), `${jenis} ${b.name}`).toBe(true); }, 1, Al.buatAlat(jenis).userData.gerak as BagianAlat | undefined);
    }
  });

  it('tangan menempel di pegangan dan kaki di pedal', () => {
    const pasang = (jenis: JenisAlat) => {
      const alat = Al.buatAlat(jenis), a = A.buatAvatar(PROFIL_BAKU), t = TEMPAT[jenis];
      a.grup.scale.setScalar(0.85); a.grup.position.set(...t.off); a.grup.rotation.y = t.hadap;
      alat.updateMatrixWorld(true); a.grup.updateMatrixWorld(true);
      return { a, b: alat.userData.gerak as BagianAlat, alat };
    };
    const sepeda = pasang('sepeda');
    jalankan(sepeda.a, 'sepeda', () => {
      const setang = dunia(sepeda.b.setang as THREE.Object3D);
      for (const p of sepeda.a.pegang) { const g = dunia(p); expect(Math.hypot(g.y - setang.y, g.z - setang.z)).toBeLessThan(0.04); }
    }, 1, sepeda.b);
    for (const jenis of ['bench', 'smith'] as const) {
      const s = pasang(jenis);
      jalankan(s.a, jenis, () => {
        s.alat.updateMatrixWorld(true);
        const bar = dunia(s.b.bar as THREE.Object3D);
        for (const p of s.a.pegang) { const g = dunia(p); expect(Math.hypot(g.y - bar.y, g.z - bar.z), jenis).toBeLessThan(0.06); }
      }, 1, s.b);
    }
  });
});
