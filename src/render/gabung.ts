/**
 * Menggabungkan mesh statis berbahan sama menjadi satu mesh (satu draw call). Garis tepi tetap proporsional:
 * tebal tiap bagian disimpan sebagai atribut `tebal` di titiknya, dibaca oleh bahan garis gabungan di garis.ts.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { tebalGaris } from './garis';
import { teksturMesh, uvKotak } from './tekstur';

/** Tandai akar yang digerakkan sendiri (misalnya tembok yang turun); `gabungStatis` tidak menggabungkan lintas akar ini. */
export const mandiri = <T extends THREE.Object3D>(o: T): T => { o.userData.mandiri = true; return o; };

/**
 * Gabungkan mesh di bawah `akar` per (bahan, tanpaGaris, bayangan). Mesh transparan, ber-morph, ber-instance,
 * bertanda `dinamis`, atau di bawah akar `mandiri` lain dibiarkan. Grup yang hanya berisi satu mesh tidak diubah.
 */
export function gabungStatis(akar: THREE.Object3D): number {
  akar.updateMatrixWorld(true);
  const balik = new THREE.Matrix4().copy(akar.matrixWorld).invert();
  const grup = new Map<string, THREE.Mesh[]>();
  const kunjungi = (o: THREE.Object3D) => {
    for (const anak of o.children) {
      if (anak !== akar && anak.userData.mandiri) continue;
      const m = anak as THREE.Mesh;
      if (m.isMesh && !anak.userData.hull && !anak.userData.dinamis) {
        const bahan = m.material;
        const bisa = !Array.isArray(bahan) && !bahan.transparent && !(m as THREE.InstancedMesh).isInstancedMesh
          && !m.morphTargetInfluences && anak.visible;
        if (bisa) {
          const k = `${(bahan as THREE.Material).uuid}|${anak.userData.tanpaGaris ? 1 : 0}|${m.castShadow ? 1 : 0}${m.receiveShadow ? 1 : 0}`;
          (grup.get(k) ?? grup.set(k, []).get(k)!).push(m);
        }
      }
      kunjungi(anak);
    }
  };
  kunjungi(akar);

  let dihapus = 0;
  for (const mesh of grup.values()) {
    if (mesh.length < 2) continue;
    const jenis = teksturMesh(mesh[0] as THREE.Mesh), skala = new THREE.Vector3();
    const bagian = mesh.map((m, i) => {
      // Bentuk membulat tidak berindeks, bentuk lain berindeks; mergeGeometries menolak campuran, jadi semuanya dibuat tak berindeks.
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      const tebal = tebalGaris(m.geometry);
      // UV dihitung sebelum dipindahkan, supaya tekstur mengikuti arah bendanya. Papan kayu digeser agar seratnya tidak kembar.
      if (jenis) uvKotak(g, jenis, m.getWorldScale(skala), jenis === 'kayu' ? i * 0.377 : 0);
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(balik, m.matrixWorld));
      const n = (g.getAttribute('position') as THREE.BufferAttribute).count;
      g.setAttribute('tebal', new THREE.BufferAttribute(new Float32Array(n).fill(tebal), 1));
      for (const nama of Object.keys(g.attributes)) if (nama !== 'position' && nama !== 'normal' && nama !== 'uv' && nama !== 'tebal') g.deleteAttribute(nama);
      return g;
    });
    const gabungan = mergeGeometries(bagian, false);
    if (!gabungan) continue;
    if (jenis) gabungan.userData.uvMeter = true;
    const asal = mesh[0] as THREE.Mesh;
    const hasil = new THREE.Mesh(gabungan, asal.material);
    hasil.castShadow = asal.castShadow; hasil.receiveShadow = asal.receiveShadow;
    if (asal.userData.tanpaGaris) hasil.userData.tanpaGaris = true;
    akar.add(hasil);
    for (const m of mesh) { m.removeFromParent(); dihapus++; }
  }
  return dihapus;
}
