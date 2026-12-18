import { createHmac } from "node:crypto";
import { cambiarContactos } from "./contactos";
import type { Contacto } from "./etapas";
import { leerRegistros } from "./estadisticas";

// Envía cada contacto nuevo al CRM del cliente por webhook (POST con JSON firmado). Sin CRM_WEBHOOK_URL, no hace nada.
const SECCIONES: Record<string, string> = {
  exterior: "exterior", areas: "áreas sociales", lista: "lista de departamentos", piso: "plano por piso", ubicacion: "ubicación",
  "360": "recorrido 360", comparar: "comparador",
};

/** La URL del CRM, solo si es https (o http en esta misma máquina, para pruebas). */
export const urlCrm = () => urlPermitida(process.env.CRM_WEBHOOK_URL);

export function urlPermitida(valor: string | undefined): string | null {
  const crudo = valor?.trim();
  if (!crudo) return null;
  try {
    const u = new URL(crudo);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    return u.protocol === "https:" || (u.protocol === "http:" && local) ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Lo que hizo la persona en el showroom antes de escribir: dato que el CRM no tiene. */
async function contexto(visita?: string) {
  if (!visita) return null;
  const mios = (await leerRegistros()).filter((r) => r.visita === visita);
  if (!mios.length) return null;
  const deptos = [...new Set(mios.flatMap((r) => r.vista.match(/^unidad:(\d+)$/)?.[1] ?? []))];
  const secciones = [...new Set(mios.map((r) => SECCIONES[r.vista.split(":")[0]]).filter(Boolean))];
  const t = mios.map((r) => Date.parse(r.fecha));
  return {
    departamentos_vistos: deptos,
    secciones_vistas: secciones,
    pantallas: mios.filter((r) => !/^(clic|envio|favorito|compartir):/.test(r.vista)).length,
    minutos_en_el_showroom: Math.round((Math.max(...t) - Math.min(...t)) / 60_000),
    clics_whatsapp: mios.filter((r) => r.vista.startsWith("clic:whatsapp")).length,
    dispositivo: mios.find((r) => r.movil !== undefined)?.movil ? "móvil" : "computadora",
  };
}

async function carga(c: Contacto) {
  return JSON.stringify({
    evento: "contacto.nuevo",
    proyecto: "Barrio Verde 2",
    id: c.id, fecha: c.fecha, nombre: c.nombre, celular: c.celular, correo: c.correo || null,
    departamento: c.unidad || null, mensaje: c.mensaje || null, idioma: c.idioma,
    visita_pedida: c.cita ?? null, favoritos: c.favoritos ?? [], asesor: c.ref ?? null,
    contexto: await contexto(c.visita),
  });
}

/** Envía el contacto y deja anotado el resultado. Nunca lanza: el contacto ya está guardado. */
export async function enviarAlCrm(id: string): Promise<boolean> {
  const url = urlCrm();
  if (!url) return false;
  const c = (await import("./contactos").then((m) => m.leerContactos())).find((x) => x.id === id);
  if (!c) return false;
  let error: string | undefined;
  try {
    const cuerpo = await carga(c), secreto = process.env.CRM_WEBHOOK_SECRET;
    const r = await fetch(url, {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), body: cuerpo,
      headers: {
        "content-type": "application/json", "x-showroom-evento": "contacto.nuevo", "x-showroom-id": c.id,
        ...(secreto && { "x-showroom-firma": `sha256=${createHmac("sha256", secreto).update(cuerpo).digest("hex")}` }),
      },
    });
    if (!r.ok) error = `respondió ${r.status}`;
  } catch (e) {
    error = e instanceof Error && e.name === "TimeoutError" ? "tardó más de 8 s" : "no se pudo conectar";
  }
  await cambiarContactos((lista) => {
    const x = lista.find((y) => y.id === id);
    if (x) x.crm = { estado: error ? "fallo" : "enviado", intentos: (x.crm?.intentos ?? 0) + 1, fecha: new Date().toISOString(), ...(error && { error }) };
  });
  return !error;
}
