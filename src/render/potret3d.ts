/**
 * Potret kepala karakter dari model 3D yang sama dengan di dunia: dipakai HUD, dialog NPC, pemindai wajah,
 * dan thumbnail pilihan rambut. Memakai renderer kecil sendiri supaya tidak mengganggu adegan utama.
 */
import * as THREE from 'three';
import type { Profil } from '../sim/profil';
import { bentukAwal } from '../sim/state';
import { buatAvatar, terapkanTubuh } from './avatar';
import { garis } from './garis';

let renderer: THREE.WebGLRenderer | null = null;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xeaf0ff, 0xb8b4e8, 1.7));
const sinar = new THREE.DirectionalLight(0xfff6e8, 2.2);
sinar.position.set(2, 4, 5);
scene.add(sinar);
const kamera = new THREE.PerspectiveCamera(26, 1, 0.1, 30);

/** Gambar kepala `pr` ke kanvas 2D `cv` (persegi). Latar transparan; beri warna lewat CSS. */
export function potretKepala(cv: HTMLCanvasElement, pr: Profil): void {
  if (!renderer) {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(1);
  }
  const S = cv.width;
  renderer.setSize(S, S, false);
  const a = buatAvatar(pr);
  const b = bentukAwal(pr.bentuk);
  terapkanTubuh(a, b.lemak, b.otot);
  a.grup.scale.setScalar(0.85);
  garis(a.grup);
  scene.add(a.grup);
  const y = 1.86 * 0.85 - 0.02;
  kamera.position.set(0, y + 0.04, 2.7);
  kamera.lookAt(0, y, 0);
  renderer.render(scene, kamera);
  const x = cv.getContext('2d') as CanvasRenderingContext2D;
  x.clearRect(0, 0, S, S);
  x.drawImage(renderer.domElement, 0, 0, S, S);
  scene.remove(a.grup);
  (a.morf[0]?.material as THREE.Material | undefined)?.dispose();
}
