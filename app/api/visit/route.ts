import { promises as fs } from "node:fs";
import path from "node:path";

// Registro anónimo: pantalla o botón, hora, un número al azar por pestaña, idioma y si es teléfono.
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const vista = typeof body?.vista === "string" ? body.vista : "";
  if (!/^[a-z0-9:-]{1,40}$/.test(vista)) return new Response(null, { status: 400 });
  const linea = JSON.stringify({
    vista,
    fecha: new Date().toISOString(),
    ...(typeof body.visita === "string" && /^[a-z0-9]{1,12}$/.test(body.visita) && { visita: body.visita }),
    ...((body.idioma === "es" || body.idioma === "en") && { idioma: body.idioma }),
    ...(typeof body.ref === "string" && /^[a-z0-9-]{1,20}$/.test(body.ref) && { ref: body.ref }),
    ...(typeof body.movil === "boolean" && { movil: body.movil }),
  }) + "\n";
  await fs.appendFile(path.join(process.cwd(), "data", "visitas.jsonl"), linea);
  return new Response(null, { status: 204 });
}
