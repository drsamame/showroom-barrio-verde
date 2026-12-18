import { diaLima } from "./fechas";

/** Una promoción o beneficio. `aplica` vacío = todos los departamentos; `hasta` vacío = sin fecha de fin. */
export interface Promo {
  id: string;
  titulo: string;
  tituloEn: string;
  detalle: string;
  detalleEn: string;
  aplica: string[];
  hasta: string; // AAAA-MM-DD, inclusive
  activa: boolean;
}

export const vigente = (p: Promo, hoy = diaLima(new Date())) => p.activa && (!p.hasta || p.hasta >= hoy);

/** Las promociones que aplican a un departamento. */
export const promosDe = (promos: Promo[], codigo: string) => promos.filter((p) => !p.aplica.length || p.aplica.includes(codigo));

/** Título y detalle en el idioma pedido; si falta la traducción, el texto en español. */
export const textoPromo = (p: Promo, idioma: "es" | "en") =>
  ({ titulo: (idioma === "en" && p.tituloEn) || p.titulo, detalle: (idioma === "en" && p.detalleEn) || p.detalle });
