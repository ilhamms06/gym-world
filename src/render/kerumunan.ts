/**
 * Pemain lain di ruang: avatar dengan nama di atas kepala, gerak halus dari siaran posisi server (ditampilkan
 * sedikit terlambat supaya tidak patah-patah), dan pose memakai alat mengikuti klaim server.
 */
import * as THREE from 'three';
import type { DefAlat } from '../data/alat';
import type { Gedung } from '../sim/denah';
import { lantaiDari } from '../sim/lantai';
import { poseDariKode, type InfoPemain, type PoseKode, type Siaran } from '../sim/protokol';
import { TEMPAT } from '../sim/tempat';
import { buangAvatar, buatAvatar, terapkanTubuh, type Avatar } from './avatar';
import { tekstur } from './bahan';
import type { BagianAlat } from './gerakan';
import { animasiAvatar, pulihkanBagian } from './gerakan';
import type { Efek } from './efek';
import { garis } from './garis';

/** Penundaan tampilan: posisi diinterpolasi antara dua siaran terakhir yang melingkupi waktu ini. */
const TUNDA_MS = 150;
const MAKS_CATATAN = 12;
/** Lebih jauh dari ini gerak tubuh kurang dari satu piksel per bingkai. */
const JARAK_BURAM = 14;

interface Catatan { t: number; x: number; y: number; z: number; yaw: number }
interface Jauh {
  info: InfoPemain; avatar: Avatar; tag: THREE.Sprite;
  catatan: Catatan[]; pose: PoseKode; alat: string | null; kec: number;
  x: number; y: number; z: number; yaw: number;
}

function labelNama(nama: string, lv: number): THREE.Sprite {
  // Pil kaca gelap (panduan Pebble): latar biru gelap tembus pandang, garis tepi tipis terang, level dalam pil bergradien biru.
  const tex = tekstur(256, 64, (c) => {
    c.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif';
    const teks = nama, lebarNama = c.measureText(teks).width, lebarLv = 64;
    const total = Math.min(240, lebarNama + lebarLv + 34), x0 = (256 - total) / 2;
    c.fillStyle = 'rgba(14,26,58,.78)'; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2;
    c.beginPath(); c.roundRect(x0, 8, total, 48, 24); c.fill(); c.stroke();
    c.fillStyle = '#eef4ff'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(teks, x0 + 16, 33);
    const g = c.createLinearGradient(x0 + total - lebarLv - 8, 0, x0 + total - 8, 0); g.addColorStop(0, '#38bdf8'); g.addColorStop(1, '#6366f1');
    c.fillStyle = g; c.beginPath(); c.roundRect(x0 + total - lebarLv - 8, 15, lebarLv, 34, 17); c.fill();
    c.fillStyle = '#ffffff'; c.font = '900 22px "Plus Jakarta Sans", Arial, sans-serif'; c.textAlign = 'center'; c.fillText(`LV ${lv}`, x0 + total - lebarLv / 2 - 8, 33);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(1.5, 0.375, 1); s.renderOrder = 10; s.userData.tanpaGaris = true;
  return s;
}

export class Kerumunan {
  private peta = new Map<string, Jauh>();
  constructor(private scene: THREE.Scene, private gedung: Gedung, private alat: DefAlat[], private bagian: Map<string, BagianAlat>, private efek: Efek) {}

  jumlah(): number { return this.peta.size; }
  /** Pemain sungguhan saja: NPC pengisi tidak dihitung online. */
  jumlahManusia(): number { let n = 0; for (const j of this.peta.values()) if (!j.info.npc) n++; return n; }
  apakahNpc(id: string): boolean { return this.peta.get(id)?.info.npc === true; }
  nama(id: string): string | undefined { return this.peta.get(id)?.info.nama; }
  daftar(): { id: string; nama: string; lv: number }[] { return [...this.peta.values()].filter((j) => !j.info.npc).map((j) => ({ id: j.info.id, nama: j.info.nama, lv: j.info.lv })); }

  /** Pemain yang diblokir tidak digambar sama sekali, jadi tidak ada yang bisa dilihat atau disalahpahami dari mereka. */
  private senyap = new Set<string>();
  aturSenyap(ids: Iterable<string>): void { this.senyap = new Set(ids); }

  /** Titik di atas kepala untuk gelembung. `tampil` salah kalau avatarnya tidak sedang digambar. */
  posisiKepala(id: string): { x: number; y: number; z: number; tampil: boolean } | null {
    const j = this.peta.get(id); if (!j) return null;
    return { x: j.x, y: j.y + (j.alat ? (TEMPAT[this.alat.find((a) => a.id === j.alat)?.jenis ?? 'bench']?.off[1] ?? 0) : 0), z: j.z, tampil: j.avatar.grup.visible };
  }

  /** Ganti seluruh isi (setelah masuk ruang atau sambung ulang). */
  atur(daftar: InfoPemain[]): void { this.bersihkan(); for (const p of daftar) this.tambah(p); }

  tambah(info: InfoPemain): void {
    this.hapus(info.id);
    const avatar = buatAvatar(info.profil);
    avatar.grup.scale.setScalar(0.85);
    terapkanTubuh(avatar, info.lemak, info.otot);
    garis(avatar.grup);
    const tag = labelNama(info.nama, info.lv);
    this.scene.add(avatar.grup, tag);
    const j: Jauh = { info, avatar, tag, catatan: [], pose: info.pose, alat: info.alat, kec: 0, x: info.x, y: info.y, z: info.z, yaw: info.yaw };
    this.peta.set(info.id, j);
    this.taruh(j);
    if (info.alat) this.klaim(info.id, info.alat, info.x, info.y, info.z, info.yaw);
  }

  hapus(id: string): void {
    const j = this.peta.get(id); if (!j) return;
    if (j.alat) pulihkanBagian(this.bagian.get(j.alat));
    this.scene.remove(j.tag);
    buangAvatar(j.avatar);
    j.tag.material.map?.dispose(); j.tag.material.dispose();
    this.peta.delete(id);
  }

  bersihkan(): void { for (const id of [...this.peta.keys()]) this.hapus(id); }

  siaran(daftar: Siaran[]): void {
    const t = performance.now();
    for (const [id, x, y, z, yaw, pose] of daftar) {
      const j = this.peta.get(id); if (!j || j.alat) continue;
      j.pose = poseDariKode(pose);
      j.catatan.push({ t, x, y, z, yaw });
      if (j.catatan.length > MAKS_CATATAN) j.catatan.shift();
    }
  }

  klaim(id: string, idAlat: string, x: number, y: number, z: number, yaw: number): void {
    const j = this.peta.get(id); if (!j) return;
    j.alat = idAlat; j.catatan.length = 0;
    j.x = x; j.y = y; j.z = z; j.yaw = yaw;
    const def = this.alat.find((a) => a.id === idAlat);
    if (def) j.pose = def.jenis;
    this.taruh(j);
  }

  /** Taruh pemain di titik tetap tanpa alat, misalnya spotter berdiri di belakang bench. Siaran posisi baru melanjutkan dari sini. */
  taruhDi(id: string, x: number, y: number, z: number, yaw: number): void {
    const j = this.peta.get(id); if (!j) return;
    j.catatan.length = 0; j.kec = 0; j.pose = 'diam';
    j.x = x; j.y = y; j.z = z; j.yaw = yaw;
    this.taruh(j);
  }

  lepas(idAlat: string): void {
    for (const j of this.peta.values()) if (j.alat === idAlat) { pulihkanBagian(this.bagian.get(idAlat)); j.alat = null; j.pose = 'diam'; j.kec = 0; }
  }

  /** Tiap bingkai: interpolasi posisi, animasi, dan keterlihatan menurut lantai yang sedang ditampilkan. */
  perbarui(dt: number, waktu: number, lantai2Terlihat: boolean): void {
    const sekarang = performance.now() - TUNDA_MS;
    for (const j of this.peta.values()) {
      if (!j.alat) this.interpolasi(j, sekarang);
      this.taruh(j);
      const def = j.alat ? this.alat.find((a) => a.id === j.alat) : null;
      const pose: PoseKode = def ? def.jenis : j.kec < 0.05 ? 'diam' : j.pose === 'lari' ? 'lari' : 'jalan';
      animasiAvatar(j.avatar, dt, def ? 1 : j.kec, pose, waktu + j.info.lv, j.alat ? this.bagian.get(j.alat) : undefined);
      const lantai = lantaiDari(this.gedung, j.y);
      const tampil = (lantai === 0 || lantai2Terlihat) && !this.senyap.has(j.info.id);
      j.avatar.grup.visible = tampil; j.tag.visible = tampil;
      this.efek.ikuti(j.avatar, dt, pose, j.y);
    }
  }

  /** Benda bergerak milik pemain di dekat `mata`, untuk motion blur: avatar, label nama, dan bagian alat yang dipakainya. */
  bergerak(mata: THREE.Vector3, keluar: THREE.Object3D[]): void {
    for (const j of this.peta.values()) {
      if (!j.avatar.grup.visible || j.avatar.grup.position.distanceToSquared(mata) > JARAK_BURAM ** 2) continue;
      keluar.push(j.avatar.grup, j.tag);
      const b = j.alat ? this.bagian.get(j.alat) : undefined;
      if (b) keluar.push(...Object.values(b));
    }
  }

  private interpolasi(j: Jauh, t: number): void {
    const c = j.catatan;
    if (!c.length) { j.kec = 0; return; }
    let a = c[0] as Catatan, b = c[c.length - 1] as Catatan;
    for (let i = 0; i < c.length - 1; i++) if ((c[i] as Catatan).t <= t && (c[i + 1] as Catatan).t >= t) { a = c[i] as Catatan; b = c[i + 1] as Catatan; break; }
    const k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
    const dx = b.x - a.x, dz = b.z - a.z, selang = Math.max(1, b.t - a.t) / 1000;
    j.x = a.x + dx * k; j.y = a.y + (b.y - a.y) * k; j.z = a.z + dz * k;
    j.yaw = a.yaw + (((b.yaw - a.yaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) * k;
    // kecepatan dari dua siaran terakhir, dihaluskan: dipakai untuk ayunan kaki
    const laju = Math.hypot(dx, dz) / selang;
    j.kec += (Math.min(1, laju / 6.8) - j.kec) * 0.25;
    if (t > b.t + 400) j.kec *= 0.8; // siaran berhenti: pemain diam
  }

  private taruh(j: Jauh): void {
    const naik = j.alat ? (TEMPAT[this.alat.find((a) => a.id === j.alat)?.jenis ?? 'bench']?.off[1] ?? 0) : 0;
    j.avatar.grup.position.set(j.x, j.y + naik, j.z);
    j.avatar.grup.rotation.y = j.yaw;
    j.tag.position.set(j.x, j.y + naik + 2.3, j.z);
  }
}
