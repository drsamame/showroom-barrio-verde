import { promises as fs } from "node:fs";
import path from "node:path";
import { diaLima } from "./fechas";
import { ETAPAS, NOMBRE_ETAPA, type Contacto } from "./etapas";

export type Registro = { vista: string; fecha: string; visita?: string; idioma?: string; movil?: boolean; ref?: string };
export type Barra = { nombre: string; valor: number };

const SECCIONES: Record<string, string> = {
  intro: "Portada", exterior: "Exterior", areas: "Áreas sociales", lista: "Lista de departamentos", piso: "Plano por piso",
  unidad: "Ficha de departamento", ubicacion: "Ubicación", "360": "Recorrido 360°", "comparar": "Comparar",
  "comparar-360": "Comparar en 360°", contacto: "Formulario de contacto",
};

export async function leerRegistros(): Promise<Registro[]> {
  const texto = await fs.readFile(path.join(process.cwd(), "data", "visitas.jsonl"), "utf8").catch(() => "");
  return texto.split("\n").flatMap((l) => {
    try { return l ? [JSON.parse(l) as Registro] : []; } catch { return []; }
  });
}

const contar = (claves: string[], maximo = 8): Barra[] => {
  const n = new Map<string, number>();
  for (const c of claves) n.set(c, (n.get(c) ?? 0) + 1);
  return [...n].map(([nombre, valor]) => ({ nombre, valor })).sort((a, b) => b.valor - a.valor).slice(0, maximo);
};

export async function estadisticas(dias: number, contactos: Contacto[]) {
  const rango = Array.from({ length: dias }, (_, i) => diaLima(new Date(Date.now() - (dias - 1 - i) * 86_400_000)));
  const dentro = new Set(rango);
  const registros = (await leerRegistros()).filter((r) => dentro.has(diaLima(r.fecha)));
  const nuevos = contactos.filter((c) => dentro.has(diaLima(c.fecha)));
  const clics = registros.filter((r) => r.vista.startsWith("clic:"));
  const pantallas = registros.filter((r) => !/^(clic|envio|favorito|compartir):/.test(r.vista));
  const visitas = new Map(registros.flatMap((r) => (r.visita ? [[r.visita, r] as const] : [])));

  return {
    totales: {
      visitas: visitas.size,
      pantallas: pantallas.length,
      whatsapp: clics.filter((r) => r.vista.startsWith("clic:whatsapp")).length,
      brochure: clics.filter((r) => r.vista === "clic:brochure").length,
      contactos: nuevos.length,
      favoritos: registros.filter((r) => r.vista.startsWith("favorito:")).length,
      compartidos: registros.filter((r) => r.vista.startsWith("compartir:")).length,
      visitasPedidas: nuevos.filter((c) => c.cita).length,
    },
    porDia: rango.map((dia) => ({ nombre: `${dia.slice(8)}/${dia.slice(5, 7)}`, valor: pantallas.filter((r) => diaLima(r.fecha) === dia).length })),
    secciones: contar(pantallas.map((r) => r.vista.split(":")[0]).filter((v) => v in SECCIONES).map((v) => SECCIONES[v])),
    // Interés por departamento: fichas abiertas, WhatsApp desde la ficha y formularios que lo nombran.
    departamentos: contar([
      ...registros.flatMap((r) => r.vista.match(/^(?:unidad|clic:whatsapp):(\d+)$/)?.[1] ?? []),
      ...nuevos.flatMap((c) => c.unidad || []),
    ]),
    guardados: contar(registros.flatMap((r) => r.vista.match(/^favorito:(\d+)$/)?.[1] ?? [])),
    compartidos: contar(registros.flatMap((r) => r.vista.match(/^compartir:(\d+)$/)?.[1] ?? [])),
    // Quién trae visitas y contactos con su enlace (?ref=).
    asesores: contar([...[...visitas.values()].flatMap((r) => r.ref ?? []), ...nuevos.flatMap((c) => c.ref ?? [])].map((a) => a.toUpperCase())),
    equipos: contar([...visitas.values()].flatMap((r) => (r.movil === undefined ? [] : r.movil ? "Teléfono" : "Computadora"))),
    idiomas: contar([...visitas.values()].flatMap((r) => (r.idioma ? (r.idioma === "en" ? "Inglés" : "Español") : []))),
    // El embudo mira a todos los contactos, no solo a los del periodo.
    etapas: ETAPAS.map((e) => ({ nombre: NOMBRE_ETAPA[e], valor: contactos.filter((c) => c.etapa === e).length })),
  };
}
