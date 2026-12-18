import type { Unidad } from "./types";

// Calle a la que da cada posición: abajo en la planta está Mendiburu y a la derecha, Tovar.
export const FRENTE: Record<string, string[]> = { "01": ["Mendiburu"], "02": ["Mendiburu"], "03": ["Mendiburu", "Tovar"], "04": ["Tovar"], "05": ["Tovar"] };
export const ALTURAS = { bajos: [2, 5], medios: [6, 9], altos: [10, 12] } as const;

/** Los filtros que van dentro de «Más filtros». El de dormitorios es el general y queda siempre a la vista. */
export type Mas = { altura: keyof typeof ALTURAS | "todos"; frente: "" | "Mendiburu" | "Tovar"; libres: boolean; duplex: boolean };
export const SIN_MAS: Mas = { altura: "todos", frente: "", libres: false, duplex: false };

export const activos = (m: Mas) => [m.altura !== "todos", m.frente !== "", m.libres, m.duplex].filter(Boolean).length;

export function coincide(u: Unidad, dormitorios: number, m: Mas) {
  // Un dúplex cuenta para la altura de cualquiera de sus dos niveles.
  const niveles = [u.piso, u.duplex && u.posicion === "04" ? u.piso + 1 : u.piso];
  const rango = m.altura === "todos" ? null : ALTURAS[m.altura];
  return (dormitorios === 0 || u.dormitorios === dormitorios)
    && (!m.libres || u.estado === "disponible")
    && (!m.duplex || u.duplex)
    && (m.frente === "" || FRENTE[u.posicion].includes(m.frente))
    && (!rango || niveles.some((p) => p >= rango[0] && p <= rango[1]));
}
