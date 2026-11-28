import type { Profil } from '../sim/profil';

const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

/** Potret kartun pemain untuk HUD, digambar sekali ke kanvas kecil. */
export function gambarPotret(cv: HTMLCanvasElement, pr: Profil): void {
  const x = cv.getContext('2d') as CanvasRenderingContext2D, S = cv.width, c = S / 2;
  const g = x.createRadialGradient(c, c * 0.7, 4, c, c, c);
  g.addColorStop(0, '#ff9a5c'); g.addColorStop(1, '#e8472f');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  const gar = '#1b1233';
  x.lineJoin = 'round'; x.lineWidth = S * 0.04; x.strokeStyle = gar;
  // jambul
  const rambut = css(pr.rambut), kulit = css(pr.kulit);
  x.fillStyle = rambut;
  if (pr.gayaRambut === 'jambul') {
  x.beginPath();
  x.moveTo(S * 0.18, S * 0.5); x.lineTo(S * 0.12, S * 0.22); x.lineTo(S * 0.3, S * 0.34); x.lineTo(S * 0.34, S * 0.08);
  x.lineTo(S * 0.5, S * 0.28); x.lineTo(S * 0.62, S * 0.04); x.lineTo(S * 0.68, S * 0.3); x.lineTo(S * 0.88, S * 0.16);
  x.lineTo(S * 0.82, S * 0.5); x.closePath(); x.fill(); x.stroke();
  }
  // wajah
  x.fillStyle = kulit;
  x.beginPath(); x.ellipse(c, S * 0.58, S * 0.3, S * 0.3, 0, 0, 7); x.fill(); x.stroke();
  x.fillStyle = rambut;
  if (pr.gayaRambut !== 'botak') {
  x.beginPath(); x.moveTo(S * 0.22, S * 0.5); x.quadraticCurveTo(c, S * 0.28, S * 0.78, S * 0.5); x.lineTo(S * 0.72, S * 0.4); x.quadraticCurveTo(c, S * 0.3, S * 0.28, S * 0.4); x.closePath(); x.fill();
  }
  // mata dan senyum
  for (const ex of [0.38, 0.62]) {
    x.fillStyle = '#fff'; x.beginPath(); x.ellipse(S * ex, S * 0.58, S * 0.07, S * 0.09, 0, 0, 7); x.fill(); x.stroke();
    x.fillStyle = '#1b1233'; x.beginPath(); x.ellipse(S * ex + 1, S * 0.6, S * 0.035, S * 0.05, 0, 0, 7); x.fill();
  }
  x.fillStyle = '#7a2a2a';
  x.beginPath(); x.moveTo(S * 0.36, S * 0.73); x.quadraticCurveTo(c, S * 0.9, S * 0.64, S * 0.73); x.quadraticCurveTo(c, S * 0.77, S * 0.36, S * 0.73); x.fill(); x.stroke();
  x.fillStyle = 'rgba(255,120,110,.5)';
  for (const ex of [0.28, 0.72]) { x.beginPath(); x.ellipse(S * ex, S * 0.68, S * 0.05, S * 0.03, 0, 0, 7); x.fill(); }
}
