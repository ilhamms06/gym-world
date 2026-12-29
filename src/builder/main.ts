/**
 * GymWorld - 3D Layout Builder & Simulator
 * Studio denah 3D interaktif dengan mode BUILD (grid snapping, drag-paint, rotasi, resize bangunan, label, JSON)
 * dan mode PLAY (jelajah dengan karakter chibi Dimas, WASD / klik-jalan / virtual joystick, tabrakan AABB).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import './builder.css';

type WallStyle = 'solid' | 'glass_rail' | 'double_door' | 'gate';
type FloorType = 'wood' | 'lounge' | 'male' | 'female';
type PropType =
  | 'locker_blue' | 'locker_pink' | 'fo_desk' | 'drink_counter' | 'fridge'
  | 'sofa' | 'table_set' | 'stairs' | 'treadmill' | 'bench_press';
type Category = 'move' | 'walls' | 'floors' | 'props' | 'labels' | 'erase';
type AppMode = 'build' | 'play';

interface WallItem { x: number; z: number; rot: number; style: WallStyle; perimeter?: boolean }
interface FloorItem { x: number; z: number; type: FloorType }
interface PropItem { type: PropType; x: number; z: number; rot: number }
interface LabelItem { text: string; x: number; z: number; color?: string }
interface LayoutData {
  cols: number;
  rows: number;
  walls: WallItem[];
  floors: FloorItem[];
  props: PropItem[];
  labels: LabelItem[];
}
interface ColliderBox { minX: number; maxX: number; minZ: number; maxZ: number }

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

// ============================================================================
// 1. KONFIGURASI GRID & DATA SCHEMA DENAH (DATA-DRIVEN JSON ARCHITECTURE)
// ============================================================================
let GRID_COLS = 24; // Lebar X dinamis (12 - 40)
let GRID_ROWS = 30; // Panjang Z dinamis (12 - 40)
const STORAGE_KEY = 'gymworld_custom_layout_v2';

function generatePerimeterWalls(cols: number, rows: number, includeEntranceGap = true): WallItem[] {
  const minX = -Math.floor(cols / 2);
  const maxX = Math.ceil(cols / 2) - 1;
  const minZ = -Math.floor(rows / 2);
  const maxZ = Math.ceil(rows / 2) - 1;
  const res: WallItem[] = [];

  // Utara (minZ)
  for (let x = minX; x <= maxX; x++) {
    if (includeEntranceGap && x >= -2 && x <= 1) continue;
    res.push({ x, z: minZ, rot: 1, style: 'solid', perimeter: true });
  }
  // Selatan (maxZ)
  for (let x = minX; x <= maxX; x++) {
    res.push({ x, z: maxZ, rot: 1, style: 'solid', perimeter: true });
  }
  // Barat (minX) & Timur (maxX)
  for (let z = minZ + 1; z <= maxZ - 1; z++) {
    res.push({ x: minX, z, rot: 0, style: 'solid', perimeter: true });
    res.push({ x: maxX, z, rot: 0, style: 'solid', perimeter: true });
  }
  return res;
}

function getDefaultLantai1Data(): LayoutData {
  const cols = 24;
  const rows = 30;
  const walls = generatePerimeterWalls(cols, rows, true);

  const addWallLine = (x1: number, z1: number, x2: number, z2: number, style: WallStyle = 'solid') => {
    if (x1 === x2) {
      const step = z2 >= z1 ? 1 : -1;
      for (let z = z1; z !== z2 + step; z += step) {
        walls.push({ x: x1, z, rot: 0, style });
      }
    } else if (z1 === z2) {
      const step = x2 >= x1 ? 1 : -1;
      for (let x = x1; x !== x2 + step; x += step) {
        walls.push({ x, z: z1, rot: 1, style });
      }
    }
  };

  // Sekat Jualan Minuman (Kiri Atas)
  addWallLine(-11, -9, -3, -9, 'solid');

  // Sekat Area Meja Kursi & Pagar Kaca (Kanan Atas)
  addWallLine(3, -9, 3, -7, 'solid');
  addWallLine(3, -6, 10, -6, 'glass_rail');

  // Sekat Meja FO (Tengah Kiri)
  addWallLine(-2, -6, -2, -3, 'solid');
  addWallLine(-11, 2, -2, 2, 'solid');

  // Sekat Tangga ke Lantai 2 (Tengah Kanan)
  addWallLine(3, -2, 9, -2, 'solid');
  addWallLine(3, 2, 10, 2, 'solid');

  // Sekat Loker Cowo & Kamar Mandi (Kiri Bawah)
  addWallLine(-2, 6, -2, 13, 'solid');
  addWallLine(-11, 11, -8, 11, 'solid');
  addWallLine(-6, 11, -3, 11, 'solid');
  addWallLine(-6, 12, -6, 13, 'solid');

  // Sekat Loker Cewe & Kamar Mandi (Kanan Bawah)
  addWallLine(3, 6, 3, 13, 'solid');
  addWallLine(7, 11, 7, 13, 'solid');
  addWallLine(9, 11, 10, 11, 'solid');

  // Ruang Santai Tertutup di Ujung Lorong (Tengah Bawah)
  addWallLine(-1, 9, -1, 9, 'solid');
  addWallLine(2, 9, 2, 9, 'solid');
  walls.push({ x: 0, z: 9, rot: 1, style: 'double_door' });

  // Gate Elektronik di Tengah Atas
  walls.push({ x: -1, z: -8, rot: 1, style: 'gate' });
  walls.push({ x: 1, z: -8, rot: 1, style: 'gate' });

  // Zona Lantai Berwarna
  const floors: FloorItem[] = [];
  const fillFloor = (x1: number, z1: number, x2: number, z2: number, type: FloorType) => {
    for (let x = x1; x <= x2; x++) {
      for (let z = z1; z <= z2; z++) {
        floors.push({ x, z, type });
      }
    }
  };
  fillFloor(4, -14, 10, -7, 'wood');
  fillFloor(-11, 3, -3, 13, 'male');
  fillFloor(4, 3, 10, 13, 'female');
  fillFloor(-1, 10, 2, 13, 'lounge');

  // Furnitur & Prop
  const props: PropItem[] = [
    { type: 'drink_counter', x: -7, z: -13, rot: 0 },
    { type: 'fridge', x: -11, z: -12, rot: 1 },
    { type: 'table_set', x: 8, z: -11, rot: 0 },
    { type: 'fo_desk', x: -3, z: -5, rot: 1 },
    { type: 'stairs', x: 5, z: -4, rot: 0 },
    { type: 'locker_blue', x: -10, z: 3, rot: 0 },
    { type: 'locker_blue', x: -9, z: 3, rot: 0 },
    { type: 'locker_blue', x: -8, z: 3, rot: 0 },
    { type: 'locker_blue', x: -3, z: 6, rot: 3 },
    { type: 'locker_blue', x: -3, z: 7, rot: 3 },
    { type: 'locker_blue', x: -3, z: 8, rot: 3 },
    { type: 'locker_blue', x: -3, z: 9, rot: 3 },
    { type: 'locker_blue', x: -3, z: 10, rot: 3 },
    { type: 'locker_pink', x: 4, z: 6, rot: 1 },
    { type: 'locker_pink', x: 4, z: 7, rot: 1 },
    { type: 'locker_pink', x: 4, z: 8, rot: 1 },
    { type: 'locker_pink', x: 4, z: 9, rot: 1 },
    { type: 'locker_pink', x: 4, z: 10, rot: 1 },
    { type: 'sofa', x: 0, z: 13, rot: 2 },
  ];

  const labels: LabelItem[] = [
    { text: 'Pintu Masuk (PIN)', x: 0, z: -14.5, color: '#38bdf8' },
    { text: 'Jualan Minuman', x: -6.5, z: -12.0, color: '#fbbf24' },
    { text: 'Meja Kursi • Pagar Kaca', x: 7.5, z: -9.5, color: '#fde047' },
    { text: 'GATE', x: 0.5, z: -8.0, color: '#38bdf8' },
    { text: 'Meja FO', x: -3.5, z: -4.5, color: '#fbbf24' },
    { text: 'Tangga ke Lantai 2', x: 6.5, z: -4.0, color: '#38bdf8' },
    { text: 'Loker Cowo & Kamar Mandi', x: -6.5, z: 7.5, color: '#60a5fa' },
    { text: 'Loker Cewe & Kamar Mandi', x: 7.5, z: 7.5, color: '#fb7185' },
    { text: 'Ruang Santai', x: 0.5, z: 11.5, color: '#34d399' },
  ];

  return { cols, rows, walls, floors, props, labels };
}

let layoutData: LayoutData = (() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<LayoutData>;
      if (Array.isArray(parsed.walls) && Array.isArray(parsed.floors) && Array.isArray(parsed.props)) {
        const cols = parsed.cols || 24;
        const rows = parsed.rows || 30;
        GRID_COLS = cols;
        GRID_ROWS = rows;
        return { cols, rows, walls: parsed.walls, floors: parsed.floors, props: parsed.props, labels: parsed.labels || [] };
      }
    }
  } catch { /* abaikan draf rusak */ }
  return getDefaultLantai1Data();
})();

function saveLayoutToStorage(): void {
  layoutData.cols = GRID_COLS;
  layoutData.rows = GRID_ROWS;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layoutData));
  } catch { /* penyimpanan penuh atau diblokir */ }
}

// ============================================================================
// 2. INISIALISASI SCENE THREE.JS, KAMERA, RENDERER & PENCAHAYAAN
// ============================================================================
const container = $('canvas-container');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0f19);
scene.fog = new THREE.FogExp2(0x0b0f19, 0.009);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 220);
camera.position.set(0, 32, 16);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
container.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.07;
controls.maxPolarAngle = Math.PI / 2.12;
controls.minDistance = 6;
controls.maxDistance = 55;
controls.target.set(0, 0, 0);

// Pencahayaan
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
hemiLight.position.set(0, 28, 0);
scene.add(hemiLight);

const dirLight = new THREE.DirectionalLight(0xffffff, 0.85);
dirLight.position.set(16, 28, 18);
dirLight.castShadow = true;
dirLight.shadow.mapSize.width = 2048;
dirLight.shadow.mapSize.height = 2048;
dirLight.shadow.camera.near = 2;
dirLight.shadow.camera.far = 70;
const shadowBound = 22;
dirLight.shadow.camera.left = -shadowBound;
dirLight.shadow.camera.right = shadowBound;
dirLight.shadow.camera.top = shadowBound;
dirLight.shadow.camera.bottom = -shadowBound;
dirLight.shadow.bias = -0.0005;
scene.add(dirLight);

// ============================================================================
// 3. MATERIAL & PREFAB FACTORY (ROUNDED CHIBI-REALISTIC ASSETS)
// ============================================================================
function createTileTexture(baseHex: string, lineHex: string): THREE.CanvasTexture {
  const cvs = document.createElement('canvas');
  cvs.width = 128;
  cvs.height = 128;
  const ctx = cvs.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = lineHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 124, 124);
  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const baseTileTex = createTileTexture('#242c3a', '#19202b');
baseTileTex.repeat.set(GRID_COLS, GRID_ROWS);
const matBaseFloor = new THREE.MeshStandardMaterial({ map: baseTileTex, roughness: 0.65 });

const floorTypeMaterials: Record<FloorType, THREE.MeshStandardMaterial> = {
  wood: new THREE.MeshStandardMaterial({ color: 0x5c4d3c, roughness: 0.55 }),
  lounge: new THREE.MeshStandardMaterial({ color: 0x2a6f56, roughness: 0.6 }),
  male: new THREE.MeshStandardMaterial({ color: 0x264366, roughness: 0.6 }),
  female: new THREE.MeshStandardMaterial({ color: 0x5e2c45, roughness: 0.6 }),
};

const matWallSolid = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 });
const matWallCap = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35 });
const matNeonCyan = new THREE.MeshStandardMaterial({
  color: 0x38bdf8,
  emissive: 0x0ea5e9,
  emissiveIntensity: 0.85,
  roughness: 0.2,
});
const matGlass = new THREE.MeshPhysicalMaterial({
  color: 0xbae6fd,
  transparent: true,
  opacity: 0.36,
  roughness: 0.1,
});

function createRoundedBox(w: number, h: number, d: number, radius: number, material: THREE.Material): THREE.Mesh {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hd = d / 2;
  const r = Math.min(radius, hw * 0.9, hd * 0.9);
  shape.moveTo(-hw + r, -hd);
  shape.lineTo(hw - r, -hd);
  shape.quadraticCurveTo(hw, -hd, hw, -hd + r);
  shape.lineTo(hw, hd - r);
  shape.quadraticCurveTo(hw, hd, hw - r, hd);
  shape.lineTo(-hw + r, hd);
  shape.quadraticCurveTo(-hw, hd, -hw, hd - r);
  shape.lineTo(-hw, -hd + r);
  shape.quadraticCurveTo(-hw, -hd, -hw + r, -hd);

  const geom = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 6 });
  geom.rotateX(Math.PI / 2);
  geom.translate(0, h, 0);
  const mesh = new THREE.Mesh(geom, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const floorBaseGroup = new THREE.Group();
scene.add(floorBaseGroup);

let baseFloorPlane: THREE.Mesh | null = null;
const gridHelper = new THREE.Group();
scene.add(gridHelper);

let appMode: AppMode = 'build';
let showGrid = true;

function rebuildBaseFloorAndGrid(): void {
  while (floorBaseGroup.children.length > 0) {
    floorBaseGroup.remove(floorBaseGroup.children[0]!);
  }

  const stageSlab = createRoundedBox(
    GRID_COLS + 1.4, 0.4, GRID_ROWS + 1.4, 0.5,
    new THREE.MeshStandardMaterial({ color: 0x111622, roughness: 0.8 }),
  );
  stageSlab.position.set(0, -0.42, 0);
  floorBaseGroup.add(stageSlab);

  const perimeterNeon = new THREE.Mesh(
    new THREE.BoxGeometry(GRID_COLS + 1.6, 0.08, GRID_ROWS + 1.6),
    matNeonCyan,
  );
  perimeterNeon.position.set(0, -0.22, 0);
  floorBaseGroup.add(perimeterNeon);

  baseTileTex.repeat.set(GRID_COLS, GRID_ROWS);
  baseFloorPlane = new THREE.Mesh(new THREE.PlaneGeometry(GRID_COLS, GRID_ROWS), matBaseFloor);
  baseFloorPlane.rotation.x = -Math.PI / 2;
  baseFloorPlane.receiveShadow = true;
  floorBaseGroup.add(baseFloorPlane);

  while (gridHelper.children.length > 0) {
    gridHelper.remove(gridHelper.children[0]!);
  }
  const minX = -Math.floor(GRID_COLS / 2);
  const maxX = Math.ceil(GRID_COLS / 2);
  const minZ = -Math.floor(GRID_ROWS / 2);
  const maxZ = Math.ceil(GRID_ROWS / 2);

  const gridLineMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.16 });
  const gridPoints: THREE.Vector3[] = [];
  for (let i = minX; i <= maxX; i++) {
    gridPoints.push(new THREE.Vector3(i, 0.02, minZ), new THREE.Vector3(i, 0.02, maxZ));
  }
  for (let j = minZ; j <= maxZ; j++) {
    gridPoints.push(new THREE.Vector3(minX, 0.02, j), new THREE.Vector3(maxX, 0.02, j));
  }
  const gridGeom = new THREE.BufferGeometry().setFromPoints(gridPoints);
  gridHelper.add(new THREE.LineSegments(gridGeom, gridLineMat));
  gridHelper.visible = appMode === 'build' && showGrid;
}

// ============================================================================
// 4. FACTORY OBJEK 3D MODULAR & COLLISION BUILDER
// ============================================================================
const worldDynamicGroup = new THREE.Group();
scene.add(worldDynamicGroup);

let activeColliders: ColliderBox[] = [];
let labelDomItems: { el: HTMLDivElement; pos: THREE.Vector3 }[] = [];

const PROP_SPECS: Record<PropType, { label: string; w: number; d: number; solid: boolean }> = {
  locker_blue: { label: 'Loker Biru', w: 1, d: 1, solid: true },
  locker_pink: { label: 'Loker Pink', w: 1, d: 1, solid: true },
  fo_desk: { label: 'Meja FO', w: 3, d: 1, solid: true },
  drink_counter: { label: 'Bar Minuman', w: 4, d: 1, solid: true },
  fridge: { label: 'Kulkas', w: 1, d: 1, solid: true },
  sofa: { label: 'Sofa Santai', w: 3, d: 1, solid: true },
  table_set: { label: 'Meja & Kursi', w: 3, d: 4, solid: true },
  stairs: { label: 'Tangga Lt.2', w: 4, d: 3, solid: true },
  treadmill: { label: 'Treadmill', w: 1, d: 2, solid: true },
  bench_press: { label: 'Bench Press', w: 2, d: 2, solid: true },
};

function buildWallMesh(style: WallStyle): THREE.Group {
  const g = new THREE.Group();
  if (style === 'solid') {
    const body = createRoundedBox(1.02, 2.3, 0.36, 0.08, matWallSolid);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.08, 0.4), matWallCap);
    cap.position.y = 2.34;
    g.add(body, cap);
  } else if (style === 'glass_rail') {
    const base = createRoundedBox(1.02, 0.2, 0.25, 0.06, matWallCap);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.95, 0.08), matGlass);
    glass.position.y = 0.6;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.07, 0.14), matNeonCyan);
    rail.position.y = 1.1;
    g.add(base, glass, rail);
  } else if (style === 'double_door') {
    const frameL = createRoundedBox(0.14, 2.2, 0.32, 0.05, matWallCap);
    frameL.position.x = -0.93;
    const frameR = createRoundedBox(0.14, 2.2, 0.32, 0.05, matWallCap);
    frameR.position.x = 0.93;
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.05, 0.07), matGlass);
    doorL.position.set(-0.48, 1.05, 0.35);
    doorL.rotation.y = 0.45;
    const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.05, 0.07), matGlass);
    doorR.position.set(0.48, 1.05, 0.35);
    doorR.rotation.y = -0.45;
    g.add(frameL, frameR, doorL, doorR);
  } else if (style === 'gate') {
    const post = createRoundedBox(0.32, 1.1, 0.55, 0.1, matWallCap);
    post.position.x = -0.35;
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.72, 0.07), matNeonCyan);
    flap.position.set(0.12, 0.62, 0);
    g.add(post, flap);
  }
  return g;
}

function buildPropMesh(type: PropType): THREE.Group {
  const g = new THREE.Group();
  if (type === 'locker_blue' || type === 'locker_pink') {
    const col = type === 'locker_blue' ? 0x3b82f6 : 0xf43f5e;
    g.add(createRoundedBox(0.88, 1.95, 0.88, 0.12, new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })));
  } else if (type === 'fo_desk' || type === 'drink_counter') {
    const w = type === 'fo_desk' ? 2.8 : 3.8;
    const col = type === 'fo_desk' ? 0xfbbf24 : 0xf59e0b;
    const base = createRoundedBox(w, 1.0, 0.88, 0.14, new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }));
    const top = createRoundedBox(w + 0.1, 0.1, 0.98, 0.14, new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 }));
    top.position.y = 1.0;
    g.add(base, top);
  } else if (type === 'fridge') {
    const body = createRoundedBox(0.88, 2.0, 0.88, 0.12, new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 }));
    const front = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.6, 0.06), matNeonCyan);
    front.position.set(0, 1.0, 0.44);
    g.add(body, front);
  } else if (type === 'sofa') {
    const base = createRoundedBox(2.7, 0.48, 0.92, 0.18, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 }));
    const back = createRoundedBox(2.7, 0.82, 0.26, 0.12, new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.65 }));
    back.position.set(0, 0.32, -0.33);
    g.add(base, back);
  } else if (type === 'table_set') {
    g.add(createRoundedBox(1.5, 0.82, 3.4, 0.18, new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 })));
    const chairMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.4 });
    for (const [cx, cz] of [[-1.1, -1.0], [-1.1, 0], [-1.1, 1.0], [1.1, 0], [0, -1.95], [0, 1.95]] as const) {
      const c = createRoundedBox(0.62, 0.48, 0.62, 0.2, chairMat);
      c.position.set(cx, 0, cz);
      g.add(c);
    }
  } else if (type === 'stairs') {
    const stepMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.45 });
    for (let i = 0; i < 7; i++) {
      const h = (i + 1) * 0.3;
      const st = createRoundedBox(0.55, h, 2.8, 0.05, stepMat);
      st.position.set(-1.65 + i * 0.55, 0, 0);
      const neon = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 2.7), matNeonCyan);
      neon.position.set(-1.9 + i * 0.55, h + 0.02, 0);
      g.add(st, neon);
    }
  } else if (type === 'treadmill') {
    const deck = createRoundedBox(0.82, 0.18, 1.75, 0.1, matWallCap);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.04, 1.45), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    belt.position.y = 0.19;
    const postL = createRoundedBox(0.08, 1.15, 0.1, 0.03, matWallCap);
    postL.position.set(-0.34, 0.15, -0.72);
    const postR = createRoundedBox(0.08, 1.15, 0.1, 0.03, matWallCap);
    postR.position.set(0.34, 0.15, -0.72);
    const screen = createRoundedBox(0.78, 0.32, 0.22, 0.08, new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
    screen.position.set(0, 1.2, -0.72);
    g.add(deck, belt, postL, postR, screen);
  } else if (type === 'bench_press') {
    const bench = createRoundedBox(0.55, 0.45, 1.5, 0.1, new THREE.MeshStandardMaterial({ color: 0x334155 }));
    const rackL = createRoundedBox(0.1, 1.25, 0.12, 0.03, matWallCap);
    rackL.position.set(-0.55, 0, -0.55);
    const rackR = createRoundedBox(0.1, 1.25, 0.12, 0.03, matWallCap);
    rackR.position.set(0.55, 0, -0.55);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 12), new THREE.MeshStandardMaterial({ color: 0xcbd5e1 }));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.15, -0.55);
    const plateL = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 16), new THREE.MeshStandardMaterial({ color: 0x6366f1 }));
    plateL.rotation.z = Math.PI / 2;
    plateL.position.set(-0.78, 1.15, -0.55);
    const plateR = plateL.clone();
    plateR.position.x = 0.78;
    g.add(bench, rackL, rackR, bar, plateL, plateR);
  }
  return g;
}

function rebuildWorldFromData(): void {
  while (worldDynamicGroup.children.length > 0) {
    worldDynamicGroup.remove(worldDynamicGroup.children[0]!);
  }
  activeColliders = [];

  layoutData.floors.forEach((f, idx) => {
    const mat = floorTypeMaterials[f.type];
    if (!mat) return;
    const tile = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), mat);
    tile.rotation.x = -Math.PI / 2;
    tile.position.set(f.x + 0.5, 0.015, f.z + 0.5);
    tile.receiveShadow = true;
    tile.userData = { category: 'floors', index: idx };
    worldDynamicGroup.add(tile);
  });

  layoutData.walls.forEach((w, idx) => {
    const mesh = buildWallMesh(w.style);
    mesh.position.set(w.x + 0.5, 0, w.z + 0.5);
    mesh.rotation.y = (w.rot % 2) === 0 ? Math.PI / 2 : 0;
    mesh.userData = { category: 'walls', index: idx };
    worldDynamicGroup.add(mesh);

    if (w.style === 'solid' || w.style === 'glass_rail') {
      const isHoriz = (w.rot % 2) === 1;
      const halfW = isHoriz ? 0.52 : 0.22;
      const halfD = isHoriz ? 0.22 : 0.52;
      activeColliders.push({
        minX: (w.x + 0.5) - halfW - 0.28,
        maxX: (w.x + 0.5) + halfW + 0.28,
        minZ: (w.z + 0.5) - halfD - 0.28,
        maxZ: (w.z + 0.5) + halfD + 0.28,
      });
    }
  });

  layoutData.props.forEach((p, idx) => {
    const spec = PROP_SPECS[p.type];
    if (!spec) return;
    const mesh = buildPropMesh(p.type);
    const rot = p.rot || 0;
    const effW = (rot % 2 === 0) ? spec.w : spec.d;
    const effD = (rot % 2 === 0) ? spec.d : spec.w;

    const centerX = p.x + effW / 2;
    const centerZ = p.z + effD / 2;
    mesh.position.set(centerX, 0, centerZ);
    mesh.rotation.y = rot * (Math.PI / 2);
    mesh.userData = { category: 'props', index: idx };
    worldDynamicGroup.add(mesh);

    if (spec.solid) {
      activeColliders.push({
        minX: centerX - effW / 2 - 0.22,
        maxX: centerX + effW / 2 + 0.22,
        minZ: centerZ - effD / 2 - 0.22,
        maxZ: centerZ + effD / 2 + 0.22,
      });
    }
  });

  rebuildRoomLabels();
}

const labelsContainer = $('labels-container');

function rebuildRoomLabels(): void {
  labelsContainer.replaceChildren();
  labelDomItems = layoutData.labels.map((lbl, idx) => {
    const el = document.createElement('div');
    el.className = 'room-label' + (appMode === 'build' ? ' editable' : '');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = lbl.color || '#38bdf8';
    el.append(dot, document.createTextNode(lbl.text));

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (appMode !== 'build') return;
      if (activeCategory === 'erase') {
        layoutData.labels.splice(idx, 1);
        saveLayoutToStorage();
        rebuildRoomLabels();
        showToast('Label ruangan dihapus');
      } else if (activeCategory === 'move') {
        cancelMoving();
        const [picked] = layoutData.labels.splice(idx, 1);
        if (!picked) return;
        movingItem = { kind: 'label', item: { ...picked }, orig: { ...picked } };
        rebuildRoomLabels();
        renderSubItems();
        updateGhostMesh();
        showToast(`Pindahkan "${picked.text}": klik posisi baru di lantai`);
      } else {
        openLabelModal(idx, lbl.x, lbl.z);
      }
    });

    labelsContainer.appendChild(el);
    return { el, pos: new THREE.Vector3(lbl.x, 2.5, lbl.z) };
  });
}

function updateRoomLabelsProjection(): void {
  const halfW = window.innerWidth / 2;
  const halfH = window.innerHeight / 2;
  for (const { el, pos } of labelDomItems) {
    const p = pos.clone().project(camera);
    if (p.z > 1) {
      el.style.opacity = '0';
    } else {
      el.style.left = `${p.x * halfW + halfW}px`;
      el.style.top = `${-p.y * halfH + halfH}px`;
      el.style.opacity = '1';
    }
  }
}

// ============================================================================
// 5. KARAKTER CHIBI PLAYABLE ("DIMAS") UNTUK PLAY MODE
// ============================================================================
const player = new THREE.Group();
player.position.set(0.5, 0, -11.5);
scene.add(player);

const legMat = new THREE.MeshStandardMaterial({ color: 0x312e81, roughness: 0.6 });
const torsoMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xfbd3b6, roughness: 0.5 });

function makeLimb(w: number, h: number, d: number, mat: THREE.Material, yOff: number): THREE.Group {
  const g = new THREE.Group();
  const m = createRoundedBox(w, h, d, 0.08, mat);
  m.position.y = yOff;
  g.add(m);
  return g;
}

const legL = makeLimb(0.24, 0.48, 0.26, legMat, -0.45);
legL.position.set(-0.18, 0.55, 0);
const legR = makeLimb(0.24, 0.48, 0.26, legMat, -0.45);
legR.position.set(0.18, 0.55, 0);
const torso = createRoundedBox(0.66, 0.65, 0.46, 0.2, torsoMat);
torso.position.y = 0.55;
const armL = makeLimb(0.2, 0.42, 0.2, skinMat, -0.35);
armL.position.set(-0.45, 1.12, 0);
const armR = makeLimb(0.2, 0.42, 0.2, skinMat, -0.35);
armR.position.set(0.45, 1.12, 0);

const headGroup = new THREE.Group();
headGroup.position.y = 1.6;
const head = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 24), skinMat);
head.castShadow = true;
const hair = new THREE.Mesh(
  new THREE.SphereGeometry(0.475, 24, 24, 0, Math.PI * 2, 0, Math.PI * 0.58),
  new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 }),
);
hair.rotation.x = -0.25;
const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
eyeL.position.set(-0.15, -0.02, 0.41);
const eyeR = eyeL.clone();
eyeR.position.x = 0.15;
headGroup.add(head, hair, eyeL, eyeR);

const playerRing = new THREE.Mesh(
  new THREE.RingGeometry(0.45, 0.55, 32),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
);
playerRing.rotation.x = -Math.PI / 2;
playerRing.position.y = 0.03;

player.add(legL, legR, torso, armL, armR, headGroup, playerRing);

// ============================================================================
// 6. LOGIKA BUILDER INTERAKTIF (GHOST PREVIEW, SNAP GRID, DRAG-BUILD, PINDAH, ERASE)
// ============================================================================
let activeCategory: Category = 'walls';
let activeItem = 'solid';
let currentRotation = 0;

type MovingItem =
  | { kind: 'prop'; item: PropItem; orig: PropItem; grabOffX: number; grabOffZ: number }
  | { kind: 'wall'; item: WallItem; orig: WallItem }
  | { kind: 'label'; item: LabelItem; orig: LabelItem };

let movingItem: MovingItem | null = null;
let isDraggingMove = false;
let pickedOnThisDown = false;

const WALL_LABELS: Record<WallStyle, string> = {
  solid: 'Dinding Solid',
  glass_rail: 'Pagar Kaca',
  double_door: 'Pintu Ganda',
  gate: 'Gate Masuk',
};

function movingItemName(m: MovingItem): string {
  if (m.kind === 'prop') return PROP_SPECS[m.item.type]?.label || m.item.type;
  if (m.kind === 'wall') return WALL_LABELS[m.item.style] || 'Dinding';
  return `Label "${m.item.text}"`;
}

function cancelMoving(silent = false): void {
  if (!movingItem) return;
  if (movingItem.kind === 'prop') layoutData.props.push(movingItem.orig);
  else if (movingItem.kind === 'wall') layoutData.walls.push(movingItem.orig);
  else layoutData.labels.push(movingItem.orig);
  movingItem = null;
  isDraggingMove = false;
  rebuildWorldFromData();
  renderSubItems();
  updateGhostMesh();
  if (!silent) showToast('Pemindahan dibatalkan');
}

function deleteMoving(): void {
  if (!movingItem) return;
  const nama = movingItemName(movingItem);
  movingItem = null;
  isDraggingMove = false;
  saveLayoutToStorage();
  rebuildWorldFromData();
  renderSubItems();
  updateGhostMesh();
  showToast(`${nama} dihapus`);
}

const CATALOG: Record<Category, { id: string; label: string; icon: string }[]> = {
  move: [{ id: 'mover', label: 'Klik / Seret Objek', icon: '✋' }],
  walls: [
    { id: 'solid', label: 'Dinding Solid', icon: '🧱' },
    { id: 'glass_rail', label: 'Pagar Kaca', icon: '🪟' },
    { id: 'double_door', label: 'Pintu Ganda', icon: '🚪' },
    { id: 'gate', label: 'Gate Masuk', icon: '🚧' },
  ],
  floors: [
    { id: 'erase_floor', label: 'Ubin Utama', icon: '⬛' },
    { id: 'wood', label: 'Lantai Kayu', icon: '🟫' },
    { id: 'lounge', label: 'Lantai Santai', icon: '🟩' },
    { id: 'male', label: 'Zona Cowo', icon: '🟦' },
    { id: 'female', label: 'Zona Cewe', icon: '🟪' },
  ],
  props: [
    { id: 'locker_blue', label: 'Loker Biru', icon: '🗄️' },
    { id: 'locker_pink', label: 'Loker Pink', icon: '🎀' },
    { id: 'fo_desk', label: 'Meja FO', icon: '🛎️' },
    { id: 'drink_counter', label: 'Bar Minuman', icon: '🥤' },
    { id: 'fridge', label: 'Kulkas', icon: '🧊' },
    { id: 'sofa', label: 'Sofa Santai', icon: '🛋️' },
    { id: 'table_set', label: 'Meja & Kursi', icon: '🪑' },
    { id: 'stairs', label: 'Tangga Lt.2', icon: '🪜' },
    { id: 'treadmill', label: 'Treadmill', icon: '🏃' },
    { id: 'bench_press', label: 'Bench Press', icon: '🏋️' },
  ],
  labels: [{ id: 'pin_label', label: 'Tambah Pin Label', icon: '📍' }],
  erase: [{ id: 'eraser', label: 'Klik Objek untuk Hapus', icon: '🧹' }],
};

const ghostGroup = new THREE.Group();
scene.add(ghostGroup);
const ghostMat = new THREE.MeshBasicMaterial({
  color: 0x38bdf8,
  transparent: true,
  opacity: 0.45,
  depthWrite: false,
});

const moveGhostMat = new THREE.MeshBasicMaterial({
  color: 0xfbbf24,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
});

function updateGhostMesh(): void {
  while (ghostGroup.children.length > 0) ghostGroup.remove(ghostGroup.children[0]!);
  if (appMode !== 'build') return;

  if (activeCategory === 'move') {
    if (!movingItem) return;
    if (movingItem.kind === 'wall') {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.36), moveGhostMat);
      m.position.y = 1.1;
      m.rotation.y = (currentRotation % 2) === 0 ? Math.PI / 2 : 0;
      ghostGroup.add(m);
    } else if (movingItem.kind === 'prop') {
      const spec = PROP_SPECS[movingItem.item.type];
      if (!spec) return;
      const effW = (currentRotation % 2 === 0) ? spec.w : spec.d;
      const effD = (currentRotation % 2 === 0) ? spec.d : spec.w;
      const m = new THREE.Mesh(new THREE.BoxGeometry(effW - 0.08, 1.5, effD - 0.08), moveGhostMat);
      m.position.set((effW - 1) / 2 - movingItem.grabOffX, 0.75, (effD - 1) / 2 - movingItem.grabOffZ);
      ghostGroup.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 12), moveGhostMat);
      m.position.y = 1.1;
      ghostGroup.add(m);
    }
    return;
  }

  if (activeCategory === 'walls') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.36), ghostMat);
    m.position.y = 1.1;
    m.rotation.y = (currentRotation % 2) === 0 ? Math.PI / 2 : 0;
    ghostGroup.add(m);
  } else if (activeCategory === 'floors') {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.08, 0.98), ghostMat);
    m.position.y = 0.04;
    ghostGroup.add(m);
  } else if (activeCategory === 'props') {
    const spec = PROP_SPECS[activeItem as PropType];
    if (!spec) return;
    const effW = (currentRotation % 2 === 0) ? spec.w : spec.d;
    const effD = (currentRotation % 2 === 0) ? spec.d : spec.w;
    const m = new THREE.Mesh(new THREE.BoxGeometry(effW - 0.08, 1.4, effD - 0.08), ghostMat);
    m.position.set((effW - 1) / 2, 0.7, (effD - 1) / 2);
    ghostGroup.add(m);
  } else if (activeCategory === 'labels') {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 12), ghostMat);
    m.position.y = 1.1;
    ghostGroup.add(m);
  } else if (activeCategory === 'erase') {
    const eraseMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e, transparent: true, opacity: 0.45 });
    const m = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.25, 1.02), eraseMat);
    m.position.y = 0.12;
    ghostGroup.add(m);
  }
}

const subItemsContainer = $('sub-items-container');
function renderSubItems(): void {
  subItemsContainer.replaceChildren();
  if (activeCategory === 'move') {
    if (!movingItem) {
      const hint = document.createElement('span');
      hint.className = 'sub-hint';
      hint.innerHTML = '✋ Klik atau seret <b>furnitur, dinding, atau label</b> untuk memindahkan posisinya';
      subItemsContainer.appendChild(hint);
    } else {
      const info = document.createElement('span');
      info.className = 'sub-hint';
      info.innerHTML = `Memindahkan: <b>${movingItemName(movingItem)}</b> · klik posisi baru`;
      const btnCancel = document.createElement('button');
      btnCancel.type = 'button';
      btnCancel.className = 'hud-btn sub-item-btn';
      btnCancel.textContent = '↩️ Batal (Esc)';
      btnCancel.addEventListener('click', () => cancelMoving());
      const btnDel = document.createElement('button');
      btnDel.type = 'button';
      btnDel.className = 'hud-btn sub-item-btn danger';
      btnDel.textContent = '🗑️ Hapus';
      btnDel.addEventListener('click', () => deleteMoving());
      subItemsContainer.append(info, btnCancel, btnDel);
    }
    updateGhostMesh();
    return;
  }
  for (const item of CATALOG[activeCategory]) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hud-btn sub-item-btn${activeItem === item.id ? ' active' : ''}`;
    btn.innerHTML = `<span>${item.icon}</span><span>${item.label}</span>`;
    btn.addEventListener('click', () => {
      activeItem = item.id;
      renderSubItems();
      updateGhostMesh();
    });
    subItemsContainer.appendChild(btn);
  }
  updateGhostMesh();
}

document.querySelectorAll<HTMLButtonElement>('.cat-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    const nextCat = (tab.dataset.cat as Category) || 'walls';
    if (nextCat !== 'move') cancelMoving(true);
    document.querySelectorAll('.cat-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    activeCategory = nextCat;
    activeItem = CATALOG[activeCategory][0]!.id;
    renderSubItems();
  });
});

function rotateCurrentItem(): void {
  currentRotation = (currentRotation + 1) % 4;
  if (movingItem?.kind === 'prop') {
    movingItem.grabOffX = 0;
    movingItem.grabOffZ = 0;
  }
  updateGhostMesh();
  showToast(`Rotasi: ${currentRotation * 90}°`);
}
$('btn-rotate-item').addEventListener('click', rotateCurrentItem);

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let isDraggingBuild = false;
let pointerDownPos = { x: 0, y: 0 };
let clickTargetPos: THREE.Vector3 | null = null;

function getGridCoordFromEvent(clientX: number, clientY: number): { gx: number; gz: number; rawX: number; rawZ: number } | null {
  if (!baseFloorPlane) return null;
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObject(baseFloorPlane);
  if (hits.length === 0) return null;
  const pt = hits[0]!.point;
  const gx = Math.floor(pt.x);
  const gz = Math.floor(pt.z);
  const minX = -Math.floor(GRID_COLS / 2);
  const maxX = Math.ceil(GRID_COLS / 2) - 1;
  const minZ = -Math.floor(GRID_ROWS / 2);
  const maxZ = Math.ceil(GRID_ROWS / 2) - 1;
  if (gx < minX || gx > maxX || gz < minZ || gz > maxZ) return null;
  return { gx, gz, rawX: pt.x, rawZ: pt.z };
}

function applyBuildActionAt(gx: number, gz: number, rawX: number, rawZ: number): void {
  if (activeCategory === 'walls') {
    const existsIdx = layoutData.walls.findIndex((w) => w.x === gx && w.z === gz && (w.rot % 2) === (currentRotation % 2));
    const item: WallItem = { x: gx, z: gz, rot: currentRotation, style: activeItem as WallStyle };
    if (existsIdx >= 0) layoutData.walls[existsIdx] = item;
    else layoutData.walls.push(item);
    saveLayoutToStorage();
    rebuildWorldFromData();
  } else if (activeCategory === 'floors') {
    const idx = layoutData.floors.findIndex((f) => f.x === gx && f.z === gz);
    if (activeItem === 'erase_floor') {
      if (idx >= 0) layoutData.floors.splice(idx, 1);
    } else if (idx >= 0) {
      layoutData.floors[idx]!.type = activeItem as FloorType;
    } else {
      layoutData.floors.push({ x: gx, z: gz, type: activeItem as FloorType });
    }
    saveLayoutToStorage();
    rebuildWorldFromData();
  } else if (activeCategory === 'props') {
    const exists = layoutData.props.some((p) => p.x === gx && p.z === gz && p.type === activeItem);
    if (!exists) {
      layoutData.props.push({ type: activeItem as PropType, x: gx, z: gz, rot: currentRotation });
      saveLayoutToStorage();
      rebuildWorldFromData();
    }
  } else if (activeCategory === 'labels') {
    openLabelModal(-1, Number(rawX.toFixed(1)), Number(rawZ.toFixed(1)));
  } else if (activeCategory === 'erase') {
    let changed = false;
    const wIdx = layoutData.walls.findIndex((w) => w.x === gx && w.z === gz);
    if (wIdx >= 0) {
      layoutData.walls.splice(wIdx, 1);
      changed = true;
    } else {
      const pIdx = layoutData.props.findIndex((p) => {
        const spec = PROP_SPECS[p.type];
        const effW = (p.rot % 2 === 0) ? spec.w : spec.d;
        const effD = (p.rot % 2 === 0) ? spec.d : spec.w;
        return gx >= p.x && gx < p.x + effW && gz >= p.z && gz < p.z + effD;
      });
      if (pIdx >= 0) {
        layoutData.props.splice(pIdx, 1);
        changed = true;
      } else {
        const fIdx = layoutData.floors.findIndex((f) => f.x === gx && f.z === gz);
        if (fIdx >= 0) {
          layoutData.floors.splice(fIdx, 1);
          changed = true;
        }
      }
    }
    if (changed) {
      saveLayoutToStorage();
      rebuildWorldFromData();
    }
  }
}

const clickMarker = new THREE.Mesh(
  new THREE.RingGeometry(0.25, 0.38, 24),
  new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide }),
);
clickMarker.rotation.x = -Math.PI / 2;
clickMarker.visible = false;
scene.add(clickMarker);

function pickObjectForMove(clientX: number, clientY: number): boolean {
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  // Prioritaskan klik langsung pada mesh 3D (furnitur lalu dinding)
  const hits = raycaster.intersectObjects(worldDynamicGroup.children, true);
  let pickedPropIdx = -1;
  let pickedWallIdx = -1;
  for (const hit of hits) {
    let cur: THREE.Object3D | null = hit.object;
    while (cur && cur.parent !== worldDynamicGroup) cur = cur.parent;
    const cat = cur?.userData?.category as string | undefined;
    const idx = cur?.userData?.index as number | undefined;
    if (cat === 'props' && typeof idx === 'number' && pickedPropIdx < 0) { pickedPropIdx = idx; break; }
    if (cat === 'walls' && typeof idx === 'number' && pickedWallIdx < 0) pickedWallIdx = idx;
  }

  const coord = getGridCoordFromEvent(clientX, clientY);
  if (pickedPropIdx < 0 && coord) {
    pickedPropIdx = layoutData.props.findIndex((p) => {
      const spec = PROP_SPECS[p.type];
      const effW = (p.rot % 2 === 0) ? spec.w : spec.d;
      const effD = (p.rot % 2 === 0) ? spec.d : spec.w;
      return coord.gx >= p.x && coord.gx < p.x + effW && coord.gz >= p.z && coord.gz < p.z + effD;
    });
  }
  if (pickedPropIdx >= 0) {
    const [prop] = layoutData.props.splice(pickedPropIdx, 1);
    if (!prop) return false;
    const spec = PROP_SPECS[prop.type];
    const rot = prop.rot || 0;
    const effW = (rot % 2 === 0) ? spec.w : spec.d;
    const effD = (rot % 2 === 0) ? spec.d : spec.w;
    const grabOffX = coord ? Math.max(0, Math.min(effW - 1, coord.gx - prop.x)) : 0;
    const grabOffZ = coord ? Math.max(0, Math.min(effD - 1, coord.gz - prop.z)) : 0;
    currentRotation = rot;
    movingItem = { kind: 'prop', item: { ...prop }, orig: { ...prop }, grabOffX, grabOffZ };
    rebuildWorldFromData();
    renderSubItems();
    updateGhostMesh();
    if (coord) {
      ghostGroup.visible = true;
      ghostGroup.position.set(coord.gx + 0.5, 0, coord.gz + 0.5);
    }
    return true;
  }

  if (pickedWallIdx < 0 && coord) {
    pickedWallIdx = layoutData.walls.findIndex((w) => w.x === coord.gx && w.z === coord.gz);
  }
  if (pickedWallIdx >= 0) {
    const [wall] = layoutData.walls.splice(pickedWallIdx, 1);
    if (!wall) return false;
    currentRotation = wall.rot || 0;
    movingItem = { kind: 'wall', item: { ...wall }, orig: { ...wall } };
    rebuildWorldFromData();
    renderSubItems();
    updateGhostMesh();
    if (coord) {
      ghostGroup.visible = true;
      ghostGroup.position.set(coord.gx + 0.5, 0, coord.gz + 0.5);
    }
    return true;
  }
  return false;
}

function placeMovingAt(gx: number, gz: number, rawX: number, rawZ: number): void {
  if (!movingItem) return;
  const minX = -Math.floor(GRID_COLS / 2);
  const maxX = Math.ceil(GRID_COLS / 2) - 1;
  const minZ = -Math.floor(GRID_ROWS / 2);
  const maxZ = Math.ceil(GRID_ROWS / 2) - 1;
  const nama = movingItemName(movingItem);

  if (movingItem.kind === 'prop') {
    const spec = PROP_SPECS[movingItem.item.type];
    const effW = (currentRotation % 2 === 0) ? spec.w : spec.d;
    const effD = (currentRotation % 2 === 0) ? spec.d : spec.w;
    const nx = Math.max(minX, Math.min(maxX - effW + 1, gx - movingItem.grabOffX));
    const nz = Math.max(minZ, Math.min(maxZ - effD + 1, gz - movingItem.grabOffZ));
    layoutData.props.push({ ...movingItem.item, x: nx, z: nz, rot: currentRotation });
  } else if (movingItem.kind === 'wall') {
    const existsIdx = layoutData.walls.findIndex((w) => w.x === gx && w.z === gz && (w.rot % 2) === (currentRotation % 2));
    const nextWall: WallItem = { ...movingItem.item, x: gx, z: gz, rot: currentRotation, perimeter: false };
    if (existsIdx >= 0) layoutData.walls[existsIdx] = nextWall;
    else layoutData.walls.push(nextWall);
  } else {
    layoutData.labels.push({ ...movingItem.item, x: Number(rawX.toFixed(1)), z: Number(rawZ.toFixed(1)) });
  }

  movingItem = null;
  isDraggingMove = false;
  saveLayoutToStorage();
  rebuildWorldFromData();
  renderSubItems();
  updateGhostMesh();
  showToast(`${nama} dipindahkan`);
}

renderer.domElement.addEventListener('pointermove', (e) => {
  if (appMode !== 'build') return;
  const coord = getGridCoordFromEvent(e.clientX, e.clientY);
  if (coord) {
    ghostGroup.visible = activeCategory !== 'move' || movingItem !== null;
    ghostGroup.position.set(coord.gx + 0.5, 0, coord.gz + 0.5);
    if (isDraggingBuild && (activeCategory === 'walls' || activeCategory === 'floors' || activeCategory === 'erase')) {
      applyBuildActionAt(coord.gx, coord.gz, coord.rawX, coord.rawZ);
    }
  } else {
    ghostGroup.visible = false;
  }
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDownPos = { x: e.clientX, y: e.clientY };
  pickedOnThisDown = false;
  if (appMode === 'build' && e.button === 0) {
    if (activeCategory === 'move' && !movingItem) {
      if (pickObjectForMove(e.clientX, e.clientY)) {
        isDraggingMove = true;
        pickedOnThisDown = true;
        controls.enabled = false;
      }
      return;
    }
    if (activeCategory === 'walls' || activeCategory === 'floors' || activeCategory === 'erase') {
      const coord = getGridCoordFromEvent(e.clientX, e.clientY);
      if (coord) {
        isDraggingBuild = true;
        controls.enabled = false;
        applyBuildActionAt(coord.gx, coord.gz, coord.rawX, coord.rawZ);
      }
    }
  }
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (isDraggingBuild) {
    isDraggingBuild = false;
    controls.enabled = true;
  }
  const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
  if (isDraggingMove) {
    isDraggingMove = false;
    controls.enabled = true;
    // Jika diseret langsung (drag-and-drop), langsung taruh di posisi lepas; jika hanya klik, tetap pegang supaya bisa diputar (R) lalu klik tujuan.
    if (dist >= 8 && movingItem) {
      const coord = getGridCoordFromEvent(e.clientX, e.clientY);
      if (coord) placeMovingAt(coord.gx, coord.gz, coord.rawX, coord.rawZ);
      else cancelMoving();
    } else if (movingItem) {
      showToast(`${movingItemName(movingItem)} dipilih · klik posisi baru atau tekan R untuk putar`);
    }
    return;
  }
  if (dist < 6 && e.button === 0) {
    const coord = getGridCoordFromEvent(e.clientX, e.clientY);
    if (!coord) return;
    if (appMode === 'build') {
      if (activeCategory === 'move' && movingItem && !pickedOnThisDown) {
        placeMovingAt(coord.gx, coord.gz, coord.rawX, coord.rawZ);
      } else if (activeCategory === 'props' || activeCategory === 'labels') {
        applyBuildActionAt(coord.gx, coord.gz, coord.rawX, coord.rawZ);
      }
    } else {
      clickTargetPos = new THREE.Vector3(coord.rawX, 0, coord.rawZ);
      clickMarker.position.set(coord.rawX, 0.04, coord.rawZ);
      clickMarker.visible = true;
    }
  }
});

// ============================================================================
// 7. MODAL LABEL RUANGAN & MODAL EXPORT/IMPORT JSON
// ============================================================================
const labelModal = $('label-modal');
const inputLabelText = $<HTMLInputElement>('input-label-text');
let editingLabelIdx = -1;
let pendingLabelCoord = { x: 0, z: 0 };
let selectedDotColor = '#38bdf8';

const dotPicks = Array.from(document.querySelectorAll<HTMLButtonElement>('.dot-pick'));
function syncDotPicker(): void {
  for (const btn of dotPicks) {
    btn.classList.toggle('selected', btn.dataset.dot === selectedDotColor);
  }
}
for (const btn of dotPicks) {
  btn.addEventListener('click', () => {
    selectedDotColor = btn.dataset.dot || '#38bdf8';
    syncDotPicker();
  });
}

function openLabelModal(idx: number, x: number, z: number): void {
  editingLabelIdx = idx;
  pendingLabelCoord = { x, z };
  if (idx >= 0) {
    const lbl = layoutData.labels[idx]!;
    inputLabelText.value = lbl.text;
    selectedDotColor = lbl.color || '#38bdf8';
  } else {
    inputLabelText.value = '';
  }
  syncDotPicker();
  labelModal.classList.remove('hidden');
  setTimeout(() => inputLabelText.focus(), 50);
}

$('btn-cancel-label').addEventListener('click', () => labelModal.classList.add('hidden'));
$('btn-save-label').addEventListener('click', () => {
  const txt = inputLabelText.value.trim();
  if (!txt) {
    labelModal.classList.add('hidden');
    return;
  }
  if (editingLabelIdx >= 0) {
    layoutData.labels[editingLabelIdx]!.text = txt;
    layoutData.labels[editingLabelIdx]!.color = selectedDotColor;
  } else {
    layoutData.labels.push({
      text: txt,
      x: pendingLabelCoord.x,
      z: pendingLabelCoord.z,
      color: selectedDotColor,
    });
  }
  saveLayoutToStorage();
  rebuildRoomLabels();
  labelModal.classList.add('hidden');
  showToast('Label ruangan disimpan');
});

const jsonModal = $('json-modal');
const jsonTextarea = $<HTMLTextAreaElement>('json-textarea');

$('btn-open-json').addEventListener('click', () => {
  jsonTextarea.value = JSON.stringify(layoutData, null, 2);
  jsonModal.classList.remove('hidden');
});
$('btn-close-json').addEventListener('click', () => jsonModal.classList.add('hidden'));

$('btn-copy-json').addEventListener('click', () => {
  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(jsonTextarea.value);
  } else {
    jsonTextarea.select();
    document.execCommand('copy');
  }
  showToast('JSON denah berhasil disalin!');
});

$('btn-apply-json').addEventListener('click', () => {
  try {
    const parsed = JSON.parse(jsonTextarea.value) as Partial<LayoutData>;
    if (!Array.isArray(parsed.walls) || !Array.isArray(parsed.floors) || !Array.isArray(parsed.props)) {
      throw new Error('Struktur JSON tidak valid');
    }
    movingItem = null;
    GRID_COLS = Math.max(12, Math.min(40, parseInt(String(parsed.cols), 10) || 24));
    GRID_ROWS = Math.max(12, Math.min(40, parseInt(String(parsed.rows), 10) || 30));
    layoutData = {
      cols: GRID_COLS,
      rows: GRID_ROWS,
      walls: parsed.walls,
      floors: parsed.floors,
      props: parsed.props,
      labels: parsed.labels || [],
    };
    syncBuildingSizeUI();
    saveLayoutToStorage();
    rebuildBaseFloorAndGrid();
    rebuildWorldFromData();
    jsonModal.classList.add('hidden');
    showToast(`Denah JSON (${GRID_COLS}×${GRID_ROWS} m) berhasil dimuat!`);
  } catch {
    showToast('Format JSON tidak valid, periksa kembali!');
  }
});

// ============================================================================
// 7B. LOGIKA PENGUBAH LUAS BANGUNAN (BUILDING RESIZER)
// ============================================================================
const btnToggleSizePanel = $('btn-toggle-size-panel');
const buildingSizePanel = $('building-size-panel');
const sizePanelChevron = $('size-panel-chevron');
const badgeBuildingSize = $('badge-building-size');
const inputBldgW = $<HTMLInputElement>('input-bldg-w');
const inputBldgD = $<HTMLInputElement>('input-bldg-d');
const chkAutoPerimeter = $<HTMLInputElement>('chk-auto-perimeter');

function syncBuildingSizeUI(): void {
  badgeBuildingSize.textContent = `${GRID_COLS} × ${GRID_ROWS} m`;
  inputBldgW.value = String(GRID_COLS);
  inputBldgD.value = String(GRID_ROWS);
}

btnToggleSizePanel.addEventListener('click', () => {
  const isHidden = buildingSizePanel.classList.toggle('hidden');
  sizePanelChevron.textContent = isHidden ? '▼' : '▲';
});

function clampEvenDim(val: string | number): number {
  const n = Math.max(12, Math.min(40, Math.round(Number(val) || 24)));
  return n % 2 === 0 ? n : n + 1 <= 40 ? n + 1 : n - 1;
}

$('btn-w-dec').addEventListener('click', () => { inputBldgW.value = String(clampEvenDim(Number(inputBldgW.value) - 2)); });
$('btn-w-inc').addEventListener('click', () => { inputBldgW.value = String(clampEvenDim(Number(inputBldgW.value) + 2)); });
$('btn-d-dec').addEventListener('click', () => { inputBldgD.value = String(clampEvenDim(Number(inputBldgD.value) - 2)); });
$('btn-d-inc').addEventListener('click', () => { inputBldgD.value = String(clampEvenDim(Number(inputBldgD.value) + 2)); });

document.querySelectorAll<HTMLButtonElement>('.size-preset-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const [w, d] = (btn.dataset.preset || '24,30').split(',').map(Number);
    inputBldgW.value = String(w);
    inputBldgD.value = String(d);
  });
});

function resizeBuilding(newCols: string | number, newRows: string | number, autoPerimeter: boolean): void {
  cancelMoving(true);
  const oldMinX = -Math.floor(GRID_COLS / 2);
  const oldMaxX = Math.ceil(GRID_COLS / 2) - 1;
  const oldMinZ = -Math.floor(GRID_ROWS / 2);
  const oldMaxZ = Math.ceil(GRID_ROWS / 2) - 1;

  GRID_COLS = clampEvenDim(newCols);
  GRID_ROWS = clampEvenDim(newRows);

  const minX = -Math.floor(GRID_COLS / 2);
  const maxX = Math.ceil(GRID_COLS / 2) - 1;
  const minZ = -Math.floor(GRID_ROWS / 2);
  const maxZ = Math.ceil(GRID_ROWS / 2) - 1;

  if (autoPerimeter) {
    layoutData.walls = layoutData.walls.filter((w) => {
      if (w.perimeter) return false;
      const wasOnOldEdge = w.x === oldMinX || w.x === oldMaxX || w.z === oldMinZ || w.z === oldMaxZ;
      return !wasOnOldEdge;
    });
  }

  layoutData.walls = layoutData.walls.filter((w) => w.x >= minX && w.x <= maxX && w.z >= minZ && w.z <= maxZ);
  layoutData.floors = layoutData.floors.filter((f) => f.x >= minX && f.x <= maxX && f.z >= minZ && f.z <= maxZ);
  layoutData.props = layoutData.props.filter((p) => {
    const spec = PROP_SPECS[p.type] || { w: 1, d: 1 };
    const effW = (p.rot % 2 === 0) ? spec.w : spec.d;
    const effD = (p.rot % 2 === 0) ? spec.d : spec.w;
    return p.x >= minX && (p.x + effW - 1) <= maxX && p.z >= minZ && (p.z + effD - 1) <= maxZ;
  });
  layoutData.labels = layoutData.labels
    .map((lbl) => (Math.abs(lbl.z - (oldMinZ + 0.5)) < 1.0 ? { ...lbl, z: minZ + 0.5 } : lbl))
    .filter((lbl) => lbl.x >= minX && lbl.x <= maxX + 1 && lbl.z >= minZ && lbl.z <= maxZ + 1);

  if (autoPerimeter) {
    layoutData.walls.push(...generatePerimeterWalls(GRID_COLS, GRID_ROWS, true));
  }

  player.position.x = Math.max(minX + 1, Math.min(maxX - 1, player.position.x));
  player.position.z = Math.max(minZ + 1, Math.min(maxZ - 1, player.position.z));

  syncBuildingSizeUI();
  saveLayoutToStorage();
  rebuildBaseFloorAndGrid();
  rebuildWorldFromData();
  showToast(`Luas bangunan diubah menjadi ${GRID_COLS} × ${GRID_ROWS} m`);
}

$('btn-apply-size').addEventListener('click', () => {
  resizeBuilding(inputBldgW.value, inputBldgD.value, chkAutoPerimeter.checked);
});

// ============================================================================
// 8. PERPINDAHAN MODE (BUILD MODE <-> PLAY MODE) & KONTROL PLAY MODE
// ============================================================================
const btnModeBuild = $('btn-mode-build');
const btnModePlay = $('btn-mode-play');
const buildDock = $('build-dock');
const buildTopActions = $('build-top-actions');
const playTopActions = $('play-top-actions');
const hudPlayProfile = $('hud-play-profile');
const hudBuildInfo = $('hud-build-info');
const joystickZone = $('joystick-zone');

let playCamMode: 'follow' | 'top' = 'follow';

function setAppMode(mode: AppMode): void {
  if (mode !== 'build') cancelMoving(true);
  appMode = mode;
  if (mode === 'build') {
    btnModeBuild.classList.add('mode-active');
    btnModePlay.classList.remove('mode-active');
    buildDock.classList.remove('hidden');
    buildTopActions.classList.remove('hidden');
    playTopActions.classList.add('hidden');
    hudPlayProfile.classList.add('hidden');
    hudBuildInfo.classList.remove('hidden');
    joystickZone.classList.add('hidden');
    gridHelper.visible = showGrid;
    player.visible = false;
    clickMarker.visible = false;
    updateGhostMesh();

    controls.target.set(0, 0, 0);
    camera.position.set(0, 32, 16);
  } else {
    btnModePlay.classList.add('mode-active');
    btnModeBuild.classList.remove('mode-active');
    buildDock.classList.add('hidden');
    buildTopActions.classList.add('hidden');
    playTopActions.classList.remove('hidden');
    hudPlayProfile.classList.remove('hidden');
    hudBuildInfo.classList.add('hidden');
    joystickZone.classList.remove('hidden');
    gridHelper.visible = false;
    ghostGroup.visible = false;
    player.visible = true;
    playCamMode = 'follow';
    $('btn-cam-follow').classList.add('active');
    $('btn-cam-top').classList.remove('active');
    showToast('Play Mode: Jelajahi denah buatanmu!');
  }
  rebuildRoomLabels();
}

btnModeBuild.addEventListener('click', () => setAppMode('build'));
btnModePlay.addEventListener('click', () => setAppMode('play'));

const btnToggleGrid = $('btn-toggle-grid');
btnToggleGrid.addEventListener('click', () => {
  showGrid = !showGrid;
  gridHelper.visible = showGrid;
  btnToggleGrid.classList.toggle('active', showGrid);
});

$('btn-reset-l1').addEventListener('click', () => {
  movingItem = null;
  layoutData = getDefaultLantai1Data();
  GRID_COLS = layoutData.cols;
  GRID_ROWS = layoutData.rows;
  syncBuildingSizeUI();
  saveLayoutToStorage();
  rebuildBaseFloorAndGrid();
  rebuildWorldFromData();
  renderSubItems();
  showToast('Preset Lantai 1 (24×30 m) dimuat ulang');
});

$('btn-clear-map').addEventListener('click', () => {
  movingItem = null;
  const initialWalls = chkAutoPerimeter.checked ? generatePerimeterWalls(GRID_COLS, GRID_ROWS, true) : [];
  layoutData = { cols: GRID_COLS, rows: GRID_ROWS, walls: initialWalls, floors: [], props: [], labels: [] };
  saveLayoutToStorage();
  rebuildBaseFloorAndGrid();
  rebuildWorldFromData();
  renderSubItems();
  showToast(`Denah ${GRID_COLS}×${GRID_ROWS} m dikosongkan. Siap rakit!`);
});

$('btn-cam-follow').addEventListener('click', () => {
  playCamMode = 'follow';
  $('btn-cam-follow').classList.add('active');
  $('btn-cam-top').classList.remove('active');
});

$('btn-cam-top').addEventListener('click', () => {
  playCamMode = 'top';
  $('btn-cam-follow').classList.remove('active');
  $('btn-cam-top').classList.add('active');
  controls.target.set(0, 0, 0);
  camera.position.set(0, 33, 8);
});

let toastTimer: number | undefined;
function showToast(msg: string): void {
  const box = $('toast-box');
  $('toast-msg').textContent = msg;
  box.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => box.classList.add('hidden'), 2400);
}

const keys: Record<string, boolean> = {};
let joyVec = { x: 0, y: 0 };

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  keys[e.code] = true;
  clickTargetPos = null;
  if (appMode === 'build') {
    if (e.code === 'KeyR') rotateCurrentItem();
    else if (e.code === 'Escape' && movingItem) cancelMoving();
    else if ((e.code === 'Delete' || e.code === 'Backspace') && movingItem) { e.preventDefault(); deleteMoving(); }
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });

const joyKnob = $('joystick-knob');
let joyActive = false;
function updateJoy(cx: number, cy: number): void {
  const rect = joystickZone.getBoundingClientRect();
  const maxR = 35;
  let dx = cx - (rect.left + rect.width / 2);
  let dy = cy - (rect.top + rect.height / 2);
  const len = Math.hypot(dx, dy);
  if (len > maxR) { dx = (dx / len) * maxR; dy = (dy / len) * maxR; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec = { x: dx / maxR, y: dy / maxR };
  clickTargetPos = null;
}
joystickZone.addEventListener('touchstart', (e) => { e.preventDefault(); joyActive = true; updateJoy(e.touches[0]!.clientX, e.touches[0]!.clientY); }, { passive: false });
joystickZone.addEventListener('touchmove', (e) => { e.preventDefault(); if (joyActive) updateJoy(e.touches[0]!.clientX, e.touches[0]!.clientY); }, { passive: false });
const endJoy = (): void => { joyActive = false; joyKnob.style.transform = 'translate(0,0)'; joyVec = { x: 0, y: 0 }; };
joystickZone.addEventListener('touchend', endJoy);
joystickZone.addEventListener('touchcancel', endJoy);

function checkPlayCollision(nx: number, nz: number): boolean {
  const minX = -Math.floor(GRID_COLS / 2) + 0.4;
  const maxX = Math.ceil(GRID_COLS / 2) - 0.4;
  const minZ = -Math.floor(GRID_ROWS / 2) + 0.4;
  const maxZ = Math.ceil(GRID_ROWS / 2) - 0.4;
  if (nx < minX || nx > maxX || nz < minZ || nz > maxZ) return true;
  for (let i = 0; i < activeColliders.length; i++) {
    const c = activeColliders[i]!;
    if (nx > c.minX && nx < c.maxX && nz > c.minZ && nz < c.maxZ) return true;
  }
  return false;
}

// ============================================================================
// 9. ANIMATION LOOP UTAMA
// ============================================================================
const clock = new THREE.Clock();
const followOffset = new THREE.Vector3(0, 12.5, 13.5);

function animate(): void {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  if (appMode === 'play') {
    let mx = 0;
    let mz = 0;
    if (keys['KeyW'] || keys['ArrowUp']) mz -= 1;
    if (keys['KeyS'] || keys['ArrowDown']) mz += 1;
    if (keys['KeyA'] || keys['ArrowLeft']) mx -= 1;
    if (keys['KeyD'] || keys['ArrowRight']) mx += 1;

    if (Math.abs(joyVec.x) > 0.08 || Math.abs(joyVec.y) > 0.08) {
      mx = joyVec.x;
      mz = joyVec.y;
    }

    if (mx === 0 && mz === 0 && clickTargetPos) {
      const dx = clickTargetPos.x - player.position.x;
      const dz = clickTargetPos.z - player.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        mx = dx / dist;
        mz = dz / dist;
      } else {
        clickTargetPos = null;
        clickMarker.visible = false;
      }
    }

    if (Math.hypot(mx, mz) > 0.05) {
      const len = Math.hypot(mx, mz);
      mx /= len;
      mz /= len;
      const speed = 6.2;
      const nx = player.position.x + mx * speed * dt;
      const nz = player.position.z + mz * speed * dt;

      if (!checkPlayCollision(nx, player.position.z)) player.position.x = nx;
      if (!checkPlayCollision(player.position.x, nz)) player.position.z = nz;

      const targetRot = Math.atan2(mx, mz);
      let diff = targetRot - player.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      player.rotation.y += diff * 12 * dt;

      const swing = Math.sin(elapsed * 12) * 0.55;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.8;
      armR.rotation.x = swing * 0.8;
      player.position.y = Math.abs(Math.sin(elapsed * 12)) * 0.08;
    } else {
      legL.rotation.x *= 0.85;
      legR.rotation.x *= 0.85;
      armL.rotation.x *= 0.85;
      armR.rotation.x *= 0.85;
      player.position.y = Math.sin(elapsed * 2.5) * 0.02;
    }

    if (playCamMode === 'follow') {
      const targetVec = new THREE.Vector3(player.position.x, 1.0, player.position.z);
      controls.target.lerp(targetVec, 6 * dt);
      camera.position.lerp(targetVec.clone().add(followOffset), 4.5 * dt);
    }
  }

  controls.update();
  updateRoomLabelsProjection();
  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

syncBuildingSizeUI();
rebuildBaseFloorAndGrid();
rebuildWorldFromData();
renderSubItems();
setAppMode('build');
animate();
