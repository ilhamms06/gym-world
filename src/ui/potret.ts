import type { Profil } from '../sim/profil';
import { potretKepala } from '../render/potret3d';

/** Potret kepala pemain (HUD, dialog, pemindai wajah): gambar dari model 3D, bukan gambar terpisah. */
export const gambarPotret = (cv: HTMLCanvasElement, pr: Profil): void => potretKepala(cv, pr);
