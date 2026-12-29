/**
 * Partikel: debu langkah, keringat, kapur, kilau, konfeti, dan debu halus yang melayang di cahaya. Semua partikel sesaat
 * hidup di satu kolam dan digambar dengan satu draw call (kuad instanced menghadap kamera, satu atlas). Alfa dikalikan
 * di shader, jadi partikel biasa dan partikel cahaya (menambah terang) bisa bercampur di draw call yang sama.
 */
import * as THREE from 'three';
import type { Avatar } from './avatar';
import { tekstur } from './bahan';
import type { Pose } from './gerakan';
import { SISI } from './tulang';

/** Urutan sel di atlas. */
const KEPUL = 0, TETES = 1, KILAU = 2, KERTAS = 3;
const SEL = 128;

export interface Butir {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  umur: number; maks: number;
  /** ukuran awal dan akhir (meter) */
  dari: number; ke: number;
  r: number; g: number; b: number; alfa: number;
  bentuk: number; putar: number; laju: number;
  /** percepatan ke bawah (negatif = melayang naik) dan hambatan udara per detik */
  berat: number; hambat: number;
  /** 1 = menambah cahaya, 0 = menutupi */
  cahaya: number;
  /** pemanjangan searah gerak, untuk tetes yang jatuh */
  tarik: number;
  /** tinggi lantai di bawah partikel; tetes hilang di sana, kertas berbaring */
  lantai: number;
}

/** Kolam berukuran tetap. Murni hitungan (tanpa DOM dan GPU) supaya bisa diuji. */
export class Kolam {
  readonly hidup: Butir[] = [];
  constructor(readonly maks: number) {}

  tambah(b: Butir): void {
    // Penuh: yang paling tua mengalah, supaya efek terbaru selalu terlihat.
    if (this.hidup.length >= this.maks) this.hidup.shift();
    this.hidup.push(b);
  }

  maju(dt: number): void {
    let n = 0;
    for (const b of this.hidup) {
      b.umur += dt;
      if (b.umur >= b.maks) continue;
      const rem = Math.exp(-b.hambat * dt);
      b.vx *= rem; b.vz *= rem; b.vy = b.vy * rem - b.berat * dt;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.putar += b.laju * dt;
      if (b.berat > 0 && b.y <= b.lantai + 0.015) {
        if (b.bentuk === TETES) continue;
        b.y = b.lantai + 0.015; b.vx = b.vy = b.vz = 0; b.laju = 0;
      }
      this.hidup[n++] = b;
    }
    this.hidup.length = n;
  }
}

/**
 * Nomor langkah dari fase ayunan kaki: naik satu tiap kali sebuah kaki mendarat. Genap = kaki pertama di `SISI`.
 * Di `ayun()` (gerakan.ts) kaki i mulai menapak saat `fase + i * PI` melewati PI/2.
 */
export const nomorLangkah = (fase: number): number => Math.floor((fase - Math.PI / 2) / Math.PI);

function atlas(): THREE.CanvasTexture {
  const t = tekstur(SEL * 4, SEL, (c) => {
    const bulat = (x: number, y: number, r: number, inti: number, alfa: number): void => {
      const g = c.createRadialGradient(x, y, r * inti, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${alfa})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
    };
    // Kepulan: beberapa bulatan bertumpuk, tepinya lembut tetapi bentuknya masih terbaca seperti mainan.
    for (const [x, y, r] of [[64, 66, 40], [40, 76, 27], [89, 75, 28], [54, 46, 26], [78, 48, 24]] as const) bulat(x, y, r, 0.45, 0.85);
    // Tetes: ujung lancip di atas (arah datangnya), dengan titik pantul.
    c.fillStyle = 'rgba(255,255,255,.8)';
    c.beginPath(); c.moveTo(SEL + 64, 14); c.bezierCurveTo(SEL + 72, 48, SEL + 94, 62, SEL + 94, 84); c.arc(SEL + 64, 84, 30, 0, Math.PI); c.bezierCurveTo(SEL + 34, 62, SEL + 56, 48, SEL + 64, 14); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(SEL + 54, 84, 9, 0, 7); c.fill();
    // Kilau: bintang empat sudut dengan pendar.
    bulat(SEL * 2 + 64, 64, 34, 0.05, 0.8);
    c.fillStyle = '#fff'; c.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2, x = SEL * 2 + 64 + Math.cos(a) * 58, y = 64 + Math.sin(a) * 58, m = a + Math.PI / 4;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      const a2 = a + Math.PI / 2;
      c.quadraticCurveTo(SEL * 2 + 64 + Math.cos(m) * 7, 64 + Math.sin(m) * 7, SEL * 2 + 64 + Math.cos(a2) * 58, 64 + Math.sin(a2) * 58);
    }
    c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.roundRect(SEL * 3 + 30, 18, 68, 92, 14); c.fill();
  });
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** Warna dan alfa dikirim sudah dikalikan; `cahaya` menghapus alfa sehingga latar tidak tertutup. */
const AKHIR = /* glsl */`
  gl_FragColor = vec4( warna, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4( gl_FragColor.rgb * alfa, alfa * ( 1.0 - cahaya ) );
`;
const bahanPartikel = (uniforms: Record<string, THREE.IUniform>, vertexShader: string, fragmentShader: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
});

function kuad(): THREE.InstancedBufferGeometry {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

type Titik = { x: number; y: number; z: number };
const acak = (a: number, b: number): number => a + Math.random() * (b - a);
const warna = (hex: number): [number, number, number] => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const DEBU = warna(0xf0e6d8), AIR = warna(0xbfe6ff), KAPUR = warna(0xf4f6fb);
export const WARNA_KILAU = { emas: warna(0xffc23d), mint: warna(0x5ff2c0), biru: warna(0x57c4ff) };
const PESTA = [0xff5a7a, 0xffc23d, 0x38bdf8, 0x5ff2a8, 0xa78bfa, 0xff8a3d].map(warna);

/** Alat yang membuat berkeringat, dan yang dimulai dengan menepuk kapur di tangan. */
const BERAT = new Set<Pose>(['treadmill', 'sepeda', 'elips', 'bench', 'smith', 'rak', 'cable', 'lari']);
const BERKAPUR = new Set<Pose>(['bench', 'smith', 'rak', 'cable']);
/** Avatar lebih jauh dari ini tidak diberi partikel: ukurannya di layar sudah di bawah beberapa piksel. */
const JARAK_EFEK = 13;

export interface OpsiEfek { ringan: boolean; tenang: () => boolean; hx: number; hz: number }
export type Efek = ReturnType<typeof buatEfek>;

export function buatEfek(scene: THREE.Scene, opsi: OpsiEfek) {
  const MAKS = opsi.ringan ? 140 : 360;
  const kolam = new Kolam(MAKS);

  const geo = kuad();
  const atribut = (nama: string): THREE.InstancedBufferAttribute => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(MAKS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(nama, a); return a;
  };
  const letak = atribut('letak'), rona = atribut('rona'), sifat = atribut('sifat'), arah = atribut('arah');
  geo.instanceCount = 0;
  const terang = { value: 1 };
  // Dengan bloom kilau harus melewati ambangnya; tanpa bloom (HP) terang berlebih hanya memutihkan warnanya.
  const pijar = { value: opsi.ringan ? 1.1 : 2.4 };
  const mesh = new THREE.Mesh(geo, bahanPartikel({ peta: { value: atlas() }, terang, pijar }, /* glsl */`
    attribute vec4 letak, rona, sifat, arah;
    varying vec2 vUv; varying vec4 vRona; varying float vCahaya;
    void main() {
      vec4 p = viewMatrix * vec4( letak.xyz, 1.0 );
      vec2 k = position.xy; k.x *= sifat.z;
      float s = sin( sifat.y ), c = cos( sifat.y );
      vec2 q = vec2( c * k.x - s * k.y, s * k.x + c * k.y );
      vec2 gerak = ( viewMatrix * vec4( arah.xyz, 0.0 ) ).xy;
      float laju = length( gerak );
      if ( arah.w > 0.0 && laju > 1e-3 ) {
        // Ekor tetes menunjuk ke arah datangnya.
        vec2 atas = -gerak / laju;
        q = vec2( atas.y, -atas.x ) * k.x + atas * k.y * ( 1.0 + laju * arah.w );
      }
      p.xy += q * letak.w;
      gl_Position = projectionMatrix * p;
      vUv = vec2( ( position.x + 0.5 + sifat.x ) / 4.0, position.y + 0.5 );
      vRona = rona; vCahaya = sifat.w;
    }`, /* glsl */`
    uniform sampler2D peta; uniform float terang, pijar;
    varying vec2 vUv; varying vec4 vRona; varying float vCahaya;
    void main() {
      float alfa = texture2D( peta, vUv ).a * vRona.a, cahaya = vCahaya;
      if ( alfa < 0.004 ) discard;
      vec3 warna = vRona.rgb * mix( terang, pijar, cahaya );
      ${AKHIR}
    }`));
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.userData.tanpaGaris = true;
  scene.add(mesh);

  /* Debu halus di udara: letaknya dihitung di GPU dan berulang di kotak sekitar pemain, jadi tidak ada kerja CPU per butir. */
  const N = opsi.ringan ? 45 : 130, geoUdara = kuad(), benih = new Float32Array(N * 4);
  for (let i = 0; i < benih.length; i++) benih[i] = Math.random();
  geoUdara.setAttribute('benih', new THREE.InstancedBufferAttribute(benih, 4)); geoUdara.instanceCount = N;
  const uUdara = { waktu: { value: 0 }, pusat: { value: new THREE.Vector3() }, batas: { value: new THREE.Vector2(opsi.hx - 0.4, opsi.hz - 0.4) }, rona: { value: new THREE.Color() } };
  const udara = new THREE.Mesh(geoUdara, bahanPartikel(uUdara, /* glsl */`
    attribute vec4 benih;
    uniform float waktu; uniform vec3 pusat; uniform vec2 batas;
    varying vec2 vUv; varying float vAlfa;
    const float KOTAK = 13.0;
    void main() {
      vec2 hanyut = vec2( benih.w - 0.5, benih.y - 0.5 ) * 0.12 * waktu + 0.3 * vec2( sin( waktu * 0.21 + benih.z * 40.0 ), cos( waktu * 0.17 + benih.x * 40.0 ) );
      vec2 xz = pusat.xz + mod( benih.xz * KOTAK + hanyut - pusat.xz, KOTAK ) - KOTAK * 0.5;
      float y = pusat.y + 0.3 + benih.y * 2.7 + 0.18 * sin( waktu * ( 0.2 + benih.w * 0.25 ) + benih.x * 30.0 );
      vec4 p = viewMatrix * vec4( xz.x, y, xz.y, 1.0 );
      float tepi = 1.0 - smoothstep( 0.35, 0.5, length( xz - pusat.xz ) / KOTAK );
      float dalam = step( abs( xz.x ), batas.x ) * step( abs( xz.y ), batas.y );
      // Memudar di dekat lensa supaya tidak ada bulatan besar melintas di depan kamera.
      vAlfa = tepi * dalam * smoothstep( 1.0, 2.6, -p.z ) * ( 0.35 + 0.65 * pow( 0.5 + 0.5 * sin( waktu * ( 0.5 + benih.z ) + benih.w * 50.0 ), 2.0 ) );
      p.xy += position.xy * mix( 0.018, 0.045, benih.w * benih.w );
      gl_Position = projectionMatrix * p;
      vUv = position.xy * 2.0;
    }`, /* glsl */`
    uniform vec3 rona; varying vec2 vUv; varying float vAlfa;
    void main() {
      float d = max( 0.0, 1.0 - dot( vUv, vUv ) ), alfa = d * d * vAlfa * 0.55, cahaya = 1.0;
      if ( alfa < 0.004 ) discard;
      vec3 warna = rona;
      ${AKHIR}
    }`));
  udara.frustumCulled = false; udara.renderOrder = 7; udara.userData.tanpaGaris = true;
  scene.add(udara);
  const UDARA_SIANG = new THREE.Color(0xffe6b8), UDARA_MALAM = new THREE.Color(0x9fc4ff);

  const mata = new THREE.Vector3(), v = new THREE.Vector3();
  const butir = (p: Titik, w: readonly number[], b: Partial<Butir>): void => kolam.tambah({
    x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, umur: 0, maks: 0.6, dari: 0.1, ke: 0.1, r: w[0] as number, g: w[1] as number, b: w[2] as number, alfa: 1,
    bentuk: KEPUL, putar: 0, laju: 0, berat: 0, hambat: 0, cahaya: 0, tarik: 0, lantai: -1e3, ...b,
  });
  const kepul = (x: number, y: number, z: number, vx: number, vz: number, besar: number, alfa: number): void => butir({ x, y: y + besar * 0.35, z }, DEBU, {
    vx, vz, vy: acak(0.15, 0.4), maks: acak(0.45, 0.75), dari: besar * 0.45, ke: besar * 1.5, alfa, putar: acak(-0.6, 0.6), laju: acak(-0.8, 0.8), hambat: 3.5,
  });

  /** Keadaan tiap avatar: langkah terakhir, fase terakhir, seberapa lelah, dan pose sebelumnya. */
  interface Saat { langkah: number; fase: number; lelah: number; pose: Pose; tetes: number }
  const saat = new WeakMap<Avatar, Saat>();

  const efek = {
    /** Kepulan debu di (x, z); n > 1 menyebar ke segala arah. */
    debu(x: number, z: number, n = 1, kuat = 1, y = 0): void {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + acak(0, 0.5), l = (n > 1 ? 1.7 : 0.2) * kuat;
        kepul(x, y, z, Math.cos(a) * l, Math.sin(a) * l, acak(0.3, 0.42), 0.55);
      }
    },
    /** Mendarat dari lompatan: cincin debu rendah di sekitar kaki. */
    mendarat(x: number, y: number, z: number): void {
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + acak(0, 0.4), l = acak(1.5, 2.2); kepul(x + Math.cos(a) * 0.16, y, z + Math.sin(a) * 0.16, Math.cos(a) * l, Math.sin(a) * l, acak(0.24, 0.34), 0.7); }
    },
    /** Percikan bintang di sebuah titik, misalnya tangan saat rep sempurna. */
    kilau(p: Titik, n: number, w: readonly number[], sebar = 1.6): void {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, l = acak(0.4, 1) * sebar;
        butir(p, w, { bentuk: KILAU, vx: Math.cos(a) * l, vz: Math.sin(a) * l, vy: acak(0.4, 1.6) * sebar * 0.7, maks: acak(0.4, 0.8), dari: acak(0.12, 0.24), ke: 0.01, putar: acak(0, 1.5), laju: acak(-3, 3), hambat: 3, berat: 1.2, cahaya: 1 });
      }
    },
    /** Rep dengan kedua tangan: kilau muncul di genggaman. */
    kilauTangan(a: Avatar, n: number, w: readonly number[]): void { for (const g of a.pegang) efek.kilau(g.getWorldPosition(v), n, w); },
    /** Napas yoga: titik cahaya naik pelan mengelilingi badan. */
    aura(x: number, y: number, z: number, n: number, w: readonly number[]): void {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2, l = acak(0.45, 0.65);
        butir({ x: x + Math.cos(a) * l, y: y + acak(0.1, 0.7), z: z + Math.sin(a) * l }, w, { bentuk: KILAU, vx: -Math.sin(a) * 0.5, vz: Math.cos(a) * 0.5, vy: acak(0.5, 1), maks: acak(0.9, 1.5), dari: acak(0.1, 0.18), ke: 0.02, hambat: 0.6, laju: 1, cahaya: 1 });
      }
    },
    /** Naik level: konfeti menyembur dari atas kepala dan berguguran, dengan kilau emas. */
    konfeti(x: number, y: number, z: number): void {
      efek.kilau({ x, y: y + 1.5, z }, 14, WARNA_KILAU.emas, 2.6);
      if (opsi.tenang()) return;
      for (let i = 0; i < (opsi.ringan ? 45 : 90); i++) {
        const a = Math.random() * Math.PI * 2, l = acak(0.4, 2.6), u = acak(0.07, 0.12);
        butir({ x, y: y + 1.7, z }, PESTA[i % PESTA.length] as number[], { bentuk: KERTAS, vx: Math.cos(a) * l, vz: Math.sin(a) * l, vy: acak(2.2, 5), maks: acak(2.2, 3.4), dari: u, ke: u, putar: acak(0, 6), laju: acak(-9, 9), hambat: 1.9, berat: 4.2, lantai: y });
      }
    },
    /** Terang lampu ruangan: 0 siang, 1 malam. Debu tidak bercahaya sendiri, jadi ikut meredup. */
    aturMalam(k: number): void { terang.value = 1 - 0.35 * k; uUdara.rona.value.copy(UDARA_SIANG).lerp(UDARA_MALAM, k).multiplyScalar(0.8 - 0.25 * k); },

    /**
     * Panggil tiap bingkai setelah `animasiAvatar`: debu tiap kaki mendarat saat lari, kapur saat mulai mengangkat, dan
     * keringat setelah beberapa detik bekerja keras. `lantai` = tinggi pijakan avatar.
     */
    ikuti(a: Avatar, dt: number, pose: Pose, lantai: number): void {
      let s = saat.get(a);
      if (!s) { s = { langkah: nomorLangkah(a.fase), fase: a.fase, lelah: 0, pose, tetes: 0 }; saat.set(a, s); }
      const mulai = s.pose !== pose, langkah = nomorLangkah(a.fase), lajuFase = dt > 0 ? (a.fase - s.fase) / dt : 0;
      const melangkah = langkah !== s.langkah;
      s.pose = pose; s.langkah = langkah; s.fase = a.fase;
      // Alat yang diam (pemain berhenti menekan) tidak membuat lelah.
      const kerja = BERAT.has(pose) && lajuFase > 0.6;
      s.lelah = Math.max(0, Math.min(1, s.lelah + (kerja ? dt / 9 : -dt / 12)));
      if (!a.grup.visible || a.grup.position.distanceToSquared(mata) > JARAK_EFEK ** 2) return;

      if (pose === 'lari' && melangkah && !mulai) {
        a.tulang[`telapak${SISI[Math.abs(langkah) % 2] as (typeof SISI)[number]}`].getWorldPosition(v);
        const yaw = a.grup.rotation.y;
        for (let i = 0; i < 2; i++) kepul(v.x, lantai, v.z, -Math.sin(yaw) * acak(0.3, 0.8) + acak(-0.3, 0.3), -Math.cos(yaw) * acak(0.3, 0.8) + acak(-0.3, 0.3), acak(0.22, 0.32), 0.65);
      }
      if (mulai && BERKAPUR.has(pose)) for (const g of a.pegang) {
        g.getWorldPosition(v);
        for (let i = 0; i < 5; i++) butir(v, KAPUR, { vx: acak(-0.5, 0.5), vy: acak(-0.1, 0.5), vz: acak(-0.5, 0.5), maks: acak(0.5, 0.9), dari: 0.06, ke: acak(0.2, 0.32), alfa: 0.5, hambat: 3, berat: 0.3, putar: acak(0, 6), lantai });
      }
      if (kerja && s.lelah > 0.3) {
        s.tetes += dt * (1 + s.lelah * 4);
        while (s.tetes >= 1) {
          s.tetes--;
          const sisi = Math.random() < 0.5 ? -1 : 1;
          a.tulang.kepala.localToWorld(v.set(sisi * 0.36, acak(0.3, 0.5), acak(0, 0.25)));
          const kx = v.x, ky = v.y, kz = v.z;
          a.tulang.kepala.getWorldPosition(v);
          const dx = kx - v.x, dz = kz - v.z, n = Math.hypot(dx, dz) || 1, l = acak(0.5, 1.1);
          butir({ x: kx, y: ky, z: kz }, AIR, { bentuk: TETES, vx: (dx / n) * l, vz: (dz / n) * l, vy: acak(0.7, 1.5), maks: 1.4, dari: acak(0.05, 0.08), ke: 0.05, alfa: 0.9, berat: 7, hambat: 0.4, tarik: 0.22, lantai });
        }
      }
    },

    perbarui(dt: number, waktu: number, pusat: THREE.Vector3, kamera: THREE.Vector3, tampilUdara: boolean): void {
      mata.copy(kamera);
      udara.visible = tampilUdara && !opsi.tenang();
      uUdara.waktu.value = waktu; uUdara.pusat.value.copy(pusat);
      kolam.maju(dt);
      kolam.hidup.forEach((b, i) => {
        const k = b.umur / b.maks;
        // Cepat membesar lalu melambat; kepulan memudar sejak awal, yang lain hanya di akhir umurnya.
        const u = b.dari + (b.ke - b.dari) * (b.bentuk === KEPUL ? 1 - (1 - k) ** 2 : k);
        const pudar = b.bentuk === KEPUL ? (1 - k) ** 1.5 : Math.min(1, (1 - k) * 4);
        letak.setXYZW(i, b.x, b.y, b.z, u);
        rona.setXYZW(i, b.r, b.g, b.b, b.alfa * pudar);
        sifat.setXYZW(i, b.bentuk, b.putar, b.bentuk === KERTAS ? Math.cos(b.putar * 1.7) : 1, b.cahaya);
        arah.setXYZW(i, b.vx, b.vy, b.vz, b.tarik);
      });
      const n = kolam.hidup.length;
      geo.instanceCount = n; mesh.visible = n > 0;
      if (n) for (const a of [letak, rona, sifat, arah]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
    },
    jumlah: (): number => kolam.hidup.length,
  };
  return efek;
}
