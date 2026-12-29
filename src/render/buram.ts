/**
 * Motion blur per objek. Kecepatan tiap piksel di layar dihitung dari dua sumber: benda diam dari kedalaman dan gerak
 * kamera, benda bergerak (avatar, palang, pedal) dengan menggambar ulang kecepatannya memakai matriks dan
 * tulang bingkai sebelumnya. Karena itu pemain yang diikuti kamera tetap tajam sementara ruangan di belakangnya mengabur,
 * dan ayunan kaki serta beban mengabur walau kamera diam. Label nama dan gelembung chat selalu tajam.
 *
 * Penyaringnya mengikuti McGuire dkk. 2012 (kecepatan terbesar per petak lalu tetangganya), supaya benda cepat mengabur
 * keluar dari siluetnya dan benda tajam di depan tidak bocor ke latar.
 */
import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

/** Lama rana terbuka (detik), sedikit lebih lama dari film supaya ayunan kaki yang kecil di layar tetap terasa. Dihitung dalam waktu, jadi kaburnya sama di 60 dan 120 Hz. */
const RANA = 1 / 36;
/** Kabur terpanjang sebagai bagian tinggi layar; petak setinggi setengahnya karena kabur menyebar ke dua arah. */
const MAKS_KABUR = 0.05, PETAK_TINGGI = Math.round(2 / MAKS_KABUR);
/** Lompatan lebih jauh dari ini dalam satu bingkai adalah pindah tempat (mulai pakai alat, spawn), bukan gerak. */
const PINDAH = 0.8, PINDAH_KAMERA = 3;
const LAPIS_GERAK = 2;

/** Pengali dari perpindahan satu bingkai ke perpindahan selama rana terbuka. */
export const skalaRana = (dt: number): number => (dt > 0 ? Math.min(6, RANA / dt) : 0);

const VERTEKS_LAYAR = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

const layar = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({
  uniforms, vertexShader: VERTEKS_LAYAR, fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
});

const BATASI = /* glsl */`
  uniform float skala, aspek;
  // Batas panjang diukur dalam tinggi layar supaya kabur mendatar dan tegak sama jauhnya.
  vec2 batasi( vec2 v ) { v *= skala; float p = length( v * vec2( aspek, 1.0 ) ); return p > ${MAKS_KABUR.toFixed(3)} ? v * ${MAKS_KABUR.toFixed(3)} / p : v; }
`;

const target = (type: THREE.TextureDataType, depthBuffer: boolean): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });

interface Lalu { matriks: THREE.Matrix4; bingkai: number }
interface TulangLalu { tekstur: THREE.DataTexture; bingkai: number }

export class PassBuram extends Pass {
  /** Benda yang bergerak sendiri di bingkai ini; diisi pemanggil sebelum `render`. */
  sasaran: THREE.Object3D[] = [];
  /** Selisih waktu bingkai yang dipakai menggerakkan dunia. */
  dt = 0;

  private kecepatan = target(THREE.HalfFloatType, true);
  private petak = target(THREE.HalfFloatType, false);
  private tetangga = target(THREE.HalfFloatType, false);
  private kuad = new FullScreenQuad();
  private skala = { value: 1 }; private aspek = { value: 1 };
  private vpLalu = new THREE.Matrix4(); private vp = new THREE.Matrix4(); private kameraLalu = new THREE.Vector3();
  private lalu = new WeakMap<THREE.Object3D, Lalu>();
  private tulang = new Map<THREE.Skeleton, TulangLalu>();
  private kosong = new THREE.DataTexture(new Float32Array(16), 2, 2, THREE.RGBAFormat, THREE.FloatType);
  private disiapkan = new Set<THREE.Skeleton>();
  /** Dipasang sebagai `onBeforeRender` selama lintasan kecepatan: semua benda memakai satu bahan, uniform-nya diganti per benda. */
  private kait: THREE.Object3D['onBeforeRender'];
  private bingkai = 0;
  private terakhir = -1;

  private matKamera = layar({ kedalaman: { value: null }, vpBalik: { value: new THREE.Matrix4() }, vpLalu: { value: this.vpLalu }, dekat: { value: 0.1 }, jauh: { value: 100 }, skala: this.skala, aspek: this.aspek }, /* glsl */`
    #include <packing>
    uniform highp sampler2D kedalaman; uniform mat4 vpBalik, vpLalu; uniform float dekat, jauh; varying vec2 vUv;
    ${BATASI}
    void main() {
      float d = texture2D( kedalaman, vUv ).r;
      vec4 w = vpBalik * vec4( vec3( vUv, d ) * 2.0 - 1.0, 1.0 );
      vec4 l = vpLalu * vec4( w.xyz / w.w, 1.0 );
      vec2 v = l.w > 0.0 ? vUv - ( l.xy / l.w * 0.5 + 0.5 ) : vec2( 0.0 );
      gl_FragColor = vec4( batasi( v ), -perspectiveDepthToViewZ( d, dekat, jauh ), 1.0 );
    }`);

  private matGerak = new THREE.ShaderMaterial({
    uniforms: {
      kedalaman: { value: null }, vpLalu: { value: this.vpLalu }, modelLalu: { value: new THREE.Matrix4() }, tulangLalu: { value: this.kosong },
      peta: { value: null }, label: { value: 0 }, titikTengah: { value: new THREE.Vector2(0.5, 0.5) }, dekat: { value: 0.1 }, jauh: { value: 100 }, resolusi: { value: new THREE.Vector2() },
      skala: this.skala, aspek: this.aspek,
    },
    side: THREE.DoubleSide, blending: THREE.NoBlending,
    vertexShader: /* glsl */`
      #include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      uniform mat4 vpLalu, modelLalu; uniform vec2 titikTengah; uniform float label;
      varying vec4 vKini, vLalu; varying vec2 vUv; varying float vJauh;
      #ifdef USE_SKINNING
        uniform highp sampler2D tulangLalu;
        mat4 ambilLalu( const in float i ) {
          int n = textureSize( tulangLalu, 0 ).x, j = int( i ) * 4, x = j % n, y = j / n;
          return mat4( texelFetch( tulangLalu, ivec2( x, y ), 0 ), texelFetch( tulangLalu, ivec2( x + 1, y ), 0 ), texelFetch( tulangLalu, ivec2( x + 2, y ), 0 ), texelFetch( tulangLalu, ivec2( x + 3, y ), 0 ) );
        }
      #endif
      void main() {
        vUv = uv;
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        vec4 lama = vec4( transformed, 1.0 );
        #ifdef USE_SKINNING
          // Matriks tulang sudah di ruang dunia, jadi posisi lama tidak lewat matriks model.
          vec4 ikat = bindMatrix * lama;
          lama = ambilLalu( skinIndex.x ) * ikat * skinWeight.x + ambilLalu( skinIndex.y ) * ikat * skinWeight.y + ambilLalu( skinIndex.z ) * ikat * skinWeight.z + ambilLalu( skinIndex.w ) * ikat * skinWeight.w;
        #else
          lama = modelLalu * lama;
        #endif
        #include <skinning_vertex>
        vec4 mv = modelViewMatrix * vec4( transformed, 1.0 );
        vLalu = vpLalu * vec4( lama.xyz, 1.0 );
        if ( label > 0.5 ) {
          mv = modelViewMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
          mv.xy += ( position.xy - ( titikTengah - 0.5 ) ) * vec2( length( modelMatrix[ 0 ].xyz ), length( modelMatrix[ 1 ].xyz ) );
        }
        vJauh = -mv.z;
        gl_Position = projectionMatrix * mv;
        vKini = gl_Position;
        // Nama dan gelembung chat harus terbaca saat pemiliknya berlari, jadi dianggap diam di layar.
        if ( label > 0.5 ) vLalu = vKini;
      }`,
    fragmentShader: /* glsl */`
      #include <packing>
      uniform highp sampler2D kedalaman; uniform sampler2D peta; uniform float label, dekat, jauh; uniform vec2 resolusi;
      varying vec4 vKini, vLalu; varying vec2 vUv; varying float vJauh;
      ${BATASI}
      void main() {
        float adegan = -perspectiveDepthToViewZ( texture2D( kedalaman, gl_FragCoord.xy / resolusi ).r, dekat, jauh );
        if ( vJauh > adegan + 0.06 ) discard;
        if ( label > 0.5 && texture2D( peta, vUv ).a < 0.4 ) discard;
        gl_FragColor = vec4( batasi( ( vKini.xy / vKini.w - vLalu.xy / vLalu.w ) * 0.5 ), vJauh, 1.0 );
      }`,
  });

  private matPetak = layar({ peta: { value: null }, ukuran: { value: new THREE.Vector2() }, aspek: this.aspek }, /* glsl */`
    uniform sampler2D peta; uniform vec2 ukuran; uniform float aspek; varying vec2 vUv;
    void main() {
      vec2 terbesar = vec2( 0.0 ); float m = 0.0;
      for ( int i = 0; i < 12; i ++ ) for ( int j = 0; j < 12; j ++ ) {
        vec2 v = texture2D( peta, vUv + ( ( vec2( i, j ) + 0.5 ) / 12.0 - 0.5 ) / ukuran ).xy, p = v * vec2( aspek, 1.0 );
        float n = dot( p, p );
        if ( n > m ) { m = n; terbesar = v; }
      }
      gl_FragColor = vec4( terbesar, 0.0, 1.0 );
    }`);

  private matTetangga = layar({ peta: { value: null }, ukuran: { value: new THREE.Vector2() }, aspek: this.aspek }, /* glsl */`
    uniform sampler2D peta; uniform vec2 ukuran; uniform float aspek; varying vec2 vUv;
    void main() {
      vec2 terbesar = vec2( 0.0 ); float m = 0.0;
      for ( int i = -1; i <= 1; i ++ ) for ( int j = -1; j <= 1; j ++ ) {
        vec2 v = texture2D( peta, vUv + vec2( i, j ) / ukuran ).xy, p = v * vec2( aspek, 1.0 );
        float n = dot( p, p );
        if ( n > m ) { m = n; terbesar = v; }
      }
      gl_FragColor = vec4( terbesar, 0.0, 1.0 );
    }`);

  private matSusun = layar({ warna: { value: null }, kecepatan: { value: null }, tetangga: { value: null }, resolusi: { value: new THREE.Vector2() } }, /* glsl */`
    uniform sampler2D warna, kecepatan, tetangga; uniform vec2 resolusi; varying vec2 vUv;
    const int N = 11;
    float kerucut( float jarak, float laju ) { return clamp( 1.0 - jarak / max( laju, 0.01 ), 0.0, 1.0 ); }
    float tabung( float jarak, float laju ) { return 1.0 - smoothstep( 0.95 * laju, 1.05 * laju + 0.01, jarak ); }
    // 1 kalau a di depan atau sejajar dengan b, turun ke 0 dalam 25 cm.
    float depan( float a, float b ) { return clamp( 1.0 - ( a - b ) / 0.25, 0.0, 1.0 ); }
    void main() {
      vec4 asli = texture2D( warna, vUv );
      vec2 arah = texture2D( tetangga, vUv ).xy * 0.5;
      if ( length( arah * resolusi ) < 0.6 ) { gl_FragColor = asli; return; }
      vec3 x = texture2D( kecepatan, vUv ).xyz;
      float lajuX = length( x.xy * resolusi ) * 0.5;
      float bobot = 1.0 / max( lajuX, 0.5 );
      vec3 jumlah = asli.rgb * bobot;
      // Geseran acak per piksel mengubah garis-garis cuplikan jadi butiran halus.
      float acak = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) - 0.5;
      for ( int i = 0; i < N; i ++ ) {
        if ( i == N / 2 ) continue;
        float t = mix( -1.0, 1.0, ( float( i ) + acak + 1.0 ) / float( N + 1 ) );
        vec2 uv = clamp( vUv + arah * t, vec2( 0.0 ), vec2( 1.0 ) );
        vec3 y = texture2D( kecepatan, uv ).xyz;
        float jarak = length( arah * t * resolusi ), lajuY = length( y.xy * resolusi ) * 0.5;
        float a = depan( y.z, x.z ) * kerucut( jarak, lajuY ) + depan( x.z, y.z ) * kerucut( jarak, lajuX ) + 2.0 * tabung( jarak, lajuY ) * tabung( jarak, lajuX );
        jumlah += texture2D( warna, uv ).rgb * a; bobot += a;
      }
      gl_FragColor = vec4( jumlah / bobot, asli.a );
    }`);

  constructor(private scene: THREE.Scene, private kamera: THREE.PerspectiveCamera) { 
    super();
    this.kosong.needsUpdate = true;
    // Lampu ikut di lapis gerak walau tidak dipakai: kalau susunan lampu berubah antar lintasan, three memeriksa ulang program semua bahan tiap bingkai.
    scene.traverse((o) => { if ((o as THREE.Light).isLight) o.layers.enable(LAPIS_GERAK); });
    const { lalu, tulang, matGerak } = this, u = matGerak.uniforms as Record<string, THREE.IUniform>;
    this.kait = function (this: THREE.Object3D): void {
      u.modelLalu!.value = lalu.get(this)?.matriks;
      const kulit = this as THREE.SkinnedMesh, label = this as THREE.Sprite;
      if (kulit.isSkinnedMesh) u.tulangLalu!.value = tulang.get(kulit.skeleton)?.tekstur;
      u.label!.value = label.isSprite ? 1 : 0;
      if (label.isSprite) { u.peta!.value = label.material.map; u.titikTengah!.value = label.center; }
      matGerak.uniformsNeedUpdate = true;
    };
  }

  override setSize(w: number, h: number): void {
    // Kecepatan cukup setengah resolusi; warna tetap penuh.
    this.kecepatan.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    const px = Math.max(1, Math.ceil((PETAK_TINGGI * w) / Math.max(1, h)));
    this.petak.setSize(px, PETAK_TINGGI); this.tetangga.setSize(px, PETAK_TINGGI);
    this.aspek.value = w / Math.max(1, h);
    (this.matPetak.uniforms.ukuran as THREE.IUniform<THREE.Vector2>).value.set(px, PETAK_TINGGI);
    (this.matTetangga.uniforms.ukuran as THREE.IUniform<THREE.Vector2>).value.set(px, PETAK_TINGGI);
    (this.matSusun.uniforms.resolusi as THREE.IUniform<THREE.Vector2>).value.set(w, h);
    (this.matGerak.uniforms.resolusi as THREE.IUniform<THREE.Vector2>).value.set(this.kecepatan.width, this.kecepatan.height);
  }

  /** Lupakan bingkai sebelumnya, misalnya setelah kamera melompat; bingkai berikutnya tampil tanpa kabur. */
  putus(): void { this.terakhir = -1; }

  override render(renderer: THREE.WebGLRenderer, tulis: THREE.WebGLRenderTarget, baca: THREE.WebGLRenderTarget): void {
    const { kamera } = this;
    this.bingkai++;
    this.vp.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse);
    const sambung = this.terakhir === this.bingkai - 1 && kamera.position.distanceTo(this.kameraLalu) < PINDAH_KAMERA;
    if (!sambung) this.vpLalu.copy(this.vp);
    this.skala.value = sambung ? skalaRana(this.dt) : 0;

    const autoClear = renderer.autoClear;
    renderer.autoClear = false;
    this.lukisKecepatan(renderer, baca);
    this.lintas(renderer, this.matPetak, { peta: this.kecepatan.texture }, this.petak);
    this.lintas(renderer, this.matTetangga, { peta: this.petak.texture }, this.tetangga);
    this.lintas(renderer, this.matSusun, { warna: baca.texture, kecepatan: this.kecepatan.texture, tetangga: this.tetangga.texture }, this.renderToScreen ? null : tulis);
    renderer.autoClear = autoClear;

    this.vpLalu.copy(this.vp); this.kameraLalu.copy(kamera.position); this.terakhir = this.bingkai;
    this.catat();
  }

  private lintas(renderer: THREE.WebGLRenderer, m: THREE.ShaderMaterial, isi: Record<string, THREE.Texture>, ke: THREE.WebGLRenderTarget | null): void {
    for (const [k, t] of Object.entries(isi)) (m.uniforms[k] as THREE.IUniform).value = t;
    renderer.setRenderTarget(ke); this.kuad.material = m; this.kuad.render(renderer);
  }

  private lukisKecepatan(renderer: THREE.WebGLRenderer, baca: THREE.WebGLRenderTarget): void {
    const { kamera, scene } = this;
    for (const m of [this.matKamera, this.matGerak]) {
      const u = m.uniforms as Record<string, THREE.IUniform>;
      u.kedalaman!.value = baca.depthTexture; u.dekat!.value = kamera.near; u.jauh!.value = kamera.far;
    }
    (this.matKamera.uniforms.vpBalik as THREE.IUniform<THREE.Matrix4>).value.copy(this.vp).invert();
    renderer.setRenderTarget(this.kecepatan);
    renderer.clear(false, true, false);
    this.kuad.material = this.matKamera; this.kuad.render(renderer);

    const ditandai: THREE.Object3D[] = [];
    for (const akar of this.sasaran) {
      const pindah = !this.sinambung(akar);
      akar.traverseVisible((m) => {
        if (!(m as THREE.Mesh).isMesh && !(m as THREE.Sprite).isSprite) return;
        this.siapkanLalu(m, pindah);
        m.layers.enable(LAPIS_GERAK); m.onBeforeRender = this.kait; ditandai.push(m);
      });
    }
    if (!ditandai.length) return;
    const latar = scene.background, ganti = scene.overrideMaterial, lapis = kamera.layers.mask, bayangan = renderer.shadowMap.autoUpdate, matriks = scene.matrixWorldAutoUpdate;
    scene.background = null; scene.overrideMaterial = this.matGerak; kamera.layers.set(LAPIS_GERAK);
    renderer.shadowMap.autoUpdate = false; scene.matrixWorldAutoUpdate = false;
    renderer.render(scene, kamera);
    scene.background = latar; scene.overrideMaterial = ganti; kamera.layers.mask = lapis;
    renderer.shadowMap.autoUpdate = bayangan; scene.matrixWorldAutoUpdate = matriks;
    for (const m of ditandai) { m.layers.disable(LAPIS_GERAK); m.onBeforeRender = THREE.Object3D.prototype.onBeforeRender; }
  }

  /** Benar kalau benda ini juga digambar di bingkai sebelumnya dan tidak berpindah tempat mendadak. */
  private sinambung(o: THREE.Object3D): boolean {
    const l = this.lalu.get(o);
    if (l?.bingkai !== this.bingkai - 1) return false;
    const a = l.matriks.elements, b = o.matrixWorld.elements;
    return Math.hypot((a[12] as number) - (b[12] as number), (a[13] as number) - (b[13] as number), (a[14] as number) - (b[14] as number)) < PINDAH;
  }

  /** Pastikan ada catatan bingkai lalu untuk `m`; benda baru atau yang pindah dianggap diam. */
  private siapkanLalu(m: THREE.Object3D, pindah: boolean): void {
    let l = this.lalu.get(m);
    if (!l) { l = { matriks: new THREE.Matrix4(), bingkai: -1 }; this.lalu.set(m, l); }
    if (pindah || l.bingkai !== this.bingkai - 1) l.matriks.copy(m.matrixWorld);
    const s = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh).skeleton : null;
    if (!s?.boneTexture || this.disiapkan.has(s)) return;
    this.disiapkan.add(s);
    let t = this.tulang.get(s);
    if (!t) {
      const { width, height } = s.boneTexture.image;
      t = { tekstur: new THREE.DataTexture(new Float32Array(width * height * 4), width, height, THREE.RGBAFormat, THREE.FloatType), bingkai: -1 };
      this.tulang.set(s, t);
    }
    if (pindah || t.bingkai !== this.bingkai - 1) this.salinTulang(s, t);
  }

  private salinTulang(s: THREE.Skeleton, t: TulangLalu): void { (t.tekstur.image.data as Float32Array).set(s.boneMatrices as Float32Array); t.tekstur.needsUpdate = true; }

  /** Simpan keadaan bingkai ini untuk bingkai berikutnya, dan lepaskan tulang avatar yang sudah lama tidak digambar. */
  private catat(): void {
    const simpan = (o: THREE.Object3D): void => {
      let l = this.lalu.get(o);
      if (!l) { l = { matriks: new THREE.Matrix4(), bingkai: -1 }; this.lalu.set(o, l); }
      l.matriks.copy(o.matrixWorld); l.bingkai = this.bingkai;
    };
    for (const akar of this.sasaran) { simpan(akar); akar.traverseVisible(simpan); }
    for (const s of this.disiapkan) { const t = this.tulang.get(s); if (t) { this.salinTulang(s, t); t.bingkai = this.bingkai; } }
    this.disiapkan.clear();
    for (const [s, t] of this.tulang) if (this.bingkai - t.bingkai > 120) { t.tekstur.dispose(); this.tulang.delete(s); }
  }
}
