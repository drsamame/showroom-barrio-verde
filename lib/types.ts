export const ESTADOS = ["disponible", "exclusivo", "reservado", "vendido"] as const;
export type Estado = (typeof ESTADOS)[number];

export interface Unidad {
  codigo: string;
  piso: number;
  posicion: string;
  tipo: string;
  area: number;
  dormitorios: number | null;
  duplex: boolean;
  azotea: boolean;
  estado: Estado;
  precio: number | null;
  premium: boolean; // se marca en /admin; de partida, los que tienen azotea
}
