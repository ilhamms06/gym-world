/** Kotak tabrakan sumbu-sejajar. `lantai` kosong = berlaku di semua lantai; `mati` = sementara tidak menghalangi (gate terbuka). */
export interface Tabrak { minX: number; maxX: number; minZ: number; maxZ: number; lantai?: 0 | 1; mati?: boolean }
