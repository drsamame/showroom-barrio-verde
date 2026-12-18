import { randomUUID } from "node:crypto";
import { after } from "next/server";
import { cambiarContactos } from "@/lib/contactos";
import { avisarContacto } from "@/lib/aviso";
import { enviarAlCrm } from "@/lib/crm";
import { diaLima } from "@/lib/fechas";
import { leerUnidades } from "@/lib/store";

// Formulario público. Freno simple en memoria contra envíos en masa.
const envios = new Map<string, number[]>();
function demasiados(clave: string, maximo: number) {
  const ahora = Date.now(), recientes = (envios.get(clave) ?? []).filter((t) => ahora - t < 10 * 60_000);
  if (recientes.length >= maximo) return true;
  envios.set(clave, [...recientes, ahora]);
  return false;
}

const texto = (v: unknown, maximo: number) => (typeof v === "string" ? v.trim().slice(0, maximo) : "");
const error = (mensaje: string, status: number) => Response.json({ error: mensaje }, { status });

export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return error("tipo", 415);
  const crudo = await req.text();
  const body = crudo.length <= 6000 ? await Promise.resolve().then(() => JSON.parse(crudo)).catch(() => null) : null;
  if (!body) return error("datos", 400);
  if (texto(body.web, 200)) return new Response(null, { status: 204 }); // casilla oculta: solo la llenan los robots

  const nombre = texto(body.nombre, 80), celular = texto(body.celular, 20), correo = texto(body.correo, 120);
  const unidad = texto(body.unidad, 6);
  if (
    nombre.length < 2 ||
    !/^\+?[\d ()-]{6,20}$/.test(celular) || celular.replace(/\D/g, "").length < 6 ||
    (correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) ||
    (unidad && !(await leerUnidades()).some((u) => u.codigo === unidad)) ||
    body.acepto !== true
  ) return error("datos", 400);

  // Visita pedida: día desde hoy hasta 120 días (hora de Lima) y hora en punto de 9 a 18.
  const cita = texto(body.cita, 16);
  const hoy = diaLima(new Date()), limite = diaLima(new Date(Date.now() + 120 * 86_400_000));
  if (cita && !(/^\d{4}-\d{2}-\d{2} (09|1\d):00$/.test(cita) && cita.slice(0, 10) >= hoy && cita.slice(0, 10) <= limite && cita.slice(11, 13) <= "18")) return error("datos", 400);
  const ref = texto(body.ref, 20);

  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (demasiados(ip, 5) || demasiados("total", 60)) return error("limite", 429);

  const codigos = new Set((await leerUnidades()).map((u) => u.codigo));
  const favoritos = Array.isArray(body.favoritos) ? [...new Set<string>(body.favoritos.filter((c: unknown): c is string => typeof c === "string" && codigos.has(c)))].slice(0, 20) : [];
  const id = randomUUID();
  await cambiarContactos((lista) => {
    lista.push({
      id, fecha: new Date().toISOString(), nombre, celular, correo, unidad,
      mensaje: texto(body.mensaje, 600), idioma: body.idioma === "en" ? "en" : "es", etapa: "nuevo", notas: "",
      ...(cita && { cita }), ...(favoritos.length && { favoritos }), ...(/^[a-z0-9-]{1,20}$/i.test(ref) && { ref: ref.toLowerCase() }),
      ...(/^[a-z0-9]{1,12}$/.test(texto(body.visita, 12)) && { visita: texto(body.visita, 12) }),
    });
  });
  after(() => Promise.all([enviarAlCrm(id), avisarContacto(id)])); // el visitante no espera ni al CRM ni a los avisos
  return new Response(null, { status: 204 });
}
