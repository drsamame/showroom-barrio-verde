"use client";
import { T, type Idioma } from "@/lib/i18n";
import type { Unidad } from "@/lib/types";

/** Tomas fijas sacadas de los panoramas del X03 (public/previas). `escena` es la vista 360 que abre cada una. */
export const FOTOS = [
  { archivo: "comedor", escena: "x03-comedor", nombre: { es: "Sala comedor", en: "Living and dining" } },
  { archivo: "sala", escena: "x03-sala", nombre: { es: "Sala", en: "Living room" } },
  { archivo: "dormitorio", escena: "x03-dormitorio-principal", nombre: { es: "Dormitorio principal", en: "Main bedroom" } },
  { archivo: "balcon", escena: "x03-balcon", nombre: { es: "Vista desde el balcón", en: "Balcony view" } },
];

export function Distintivo({ idioma, unidad }: { idioma: Idioma; unidad: Unidad }) {
  return unidad.premium ? <p className="distintivo">◆ {T[idioma].premium}{unidad.azotea && ` · ${T[idioma].duplexAzotea}`}</p> : null;
}
