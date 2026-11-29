/**
 * Garis tepi tebal bergaya kartun lewat inverted hull: salinan model dengan sisi dibalik
 * dan didorong sepanjang normal. Normal dirata-ratakan (mergeVertices) supaya sudut balok tidak bocor.
 */
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const geoHalus = new Map<string, THREE.BufferGeometry>();
const matGaris = new Map<string, THREE.MeshBasicMaterial>();
let matGarisAtribut: THREE.MeshBasicMaterial | null = null;

function halus(g: THREE.BufferGeometry): THREE.BufferGeometry {
  let h = geoHalus.get(g.uuid);
  if (!h) {
    const c = g.clone();
    c.deleteAttribute('uv'); c.deleteAttribute('normal'); c.deleteAttribute('slot');
    h = mergeVertices(c, 1e-4);
    h.computeVertexNormals();
    geoHalus.set(g.uuid, h);
  }
  return h;
}

function bahanGaris(tebal: number, warna: number): THREE.MeshBasicMaterial {
  const k = `${tebal.toFixed(3)}|${warna}`;
  let m = matGaris.get(k);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: warna, side: THREE.BackSide });
    m.onBeforeCompile = (sh) => {
      // Normal ikut ter-morph (siku dan lutut menekuk), jadi garis tepi tetap tegak lurus pada permukaan.
      sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', `vec3 objectNormal = vec3( normal );\n#include <morphnormal_vertex>\nvec3 transformed = position + normalize(objectNormal) * ${tebal.toFixed(3)};`);
    };
    m.customProgramCacheKey = () => `garis${tebal.toFixed(3)}`;
    matGaris.set(k, m);
  }
  return m;
}

/** Tebal garis per bagian: mengikuti ukuran terbesar geometrinya, dibulatkan agar bahan garis bisa dibagi. */
export function tebalGaris(g: THREE.BufferGeometry, skala = 1): number {
  g.computeBoundingBox();
  const s = new THREE.Vector3();
  (g.boundingBox as THREE.Box3).getSize(s);
  // Garis tipis seperti di gambar acuan: 75% dari tebal dasar.
  const tebal = Math.min(0.1, 0.028 + 0.004 * Math.max(s.x, s.y, s.z)) * skala * 0.75;
  return Math.round(tebal * 100) / 100 || 0.02;
}

/** Bahan garis untuk geometri gabungan: tebal dibaca dari atribut `tebal` tiap titik, jadi bagian kecil dan besar tetap proporsional. */
function bahanGarisAtribut(warna: number): THREE.MeshBasicMaterial {
  if (!matGarisAtribut) {
    matGarisAtribut = new THREE.MeshBasicMaterial({ color: warna, side: THREE.BackSide });
    matGarisAtribut.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float tebal;')
        .replace('#include <begin_vertex>', 'vec3 objectNormal = vec3( normal );\n#include <morphnormal_vertex>\nvec3 transformed = position + normalize(objectNormal) * tebal;');
    };
    matGarisAtribut.customProgramCacheKey = () => 'garis-atribut';
  }
  return matGarisAtribut;
}

const DATAR = new Set(['PlaneGeometry', 'CircleGeometry', 'RingGeometry']);

/** Pasang garis tepi ke semua mesh di bawah `akar`. Tebal otomatis mengikuti ukuran bagian. */
/** Garis tepi kartun dimatikan sejak gaya PBR (2026-11-30). Kodenya disimpan supaya bisa dinyalakan lagi untuk gaya toon. */
export const GARIS_TEPI = false;

export function garis(akar: THREE.Object3D, warna = 0x1b2352, skala = 1): void {
  if (!GARIS_TEPI) return;
  const daftar: THREE.Mesh[] = [];
  akar.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || o.userData.hull || o.userData.tanpaGaris) return;
    const mat = m.material;
    if (Array.isArray(mat) || mat.transparent || DATAR.has(m.geometry.type)) return;
    daftar.push(m);
  });
  for (const m of daftar) {
    const gabungan = !!m.geometry.getAttribute('tebal');
    const geo = halus(m.geometry), mat = gabungan ? bahanGarisAtribut(warna) : bahanGaris(tebalGaris(m.geometry, skala), warna);
    const im = m as THREE.InstancedMesh;
    let hull: THREE.Mesh;
    if (im.isInstancedMesh) {
      const hi = new THREE.InstancedMesh(geo, mat, im.count);
      hi.instanceMatrix = im.instanceMatrix;
      hull = hi;
    } else hull = new THREE.Mesh(geo, mat);
    // Bentuk yang punya morph (avatar): garis harus ikut berubah dengan bobot yang sama.
    if (m.morphTargetInfluences) { hull.morphTargetInfluences = m.morphTargetInfluences; hull.morphTargetDictionary = m.morphTargetDictionary; }
    hull.userData.hull = true;
    hull.castShadow = false; hull.receiveShadow = false;
    m.add(hull);
  }
}
