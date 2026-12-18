import { randomUUID } from "node:crypto";
import { autorizar } from "@/lib/auth";
import type { Promo } from "@/lib/promo";
import { guardarPromos } from "@/lib/promos";
import { leerUnidades } from "@/lib/store";

const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Reemplaza la lista completa: el panel la edita entera y la guarda de una vez.
export async function PUT(req: Request) {
  const { no } = await autorizar(req, "promos:editar", true);
  if (no) return no;
  const body = await req.json().catch(() => null);
  if (!Array.isArray(body?.promos) || body.promos.length > 30) return Response.json({ error: "Datos no válidos" }, { status: 400 });

  const codigos = new Set((await leerUnidades()).map((u) => u.codigo));
  const lista: Promo[] = [];
  for (const p of body.promos) {
    const titulo = texto(p?.titulo, 80), hasta = texto(p?.hasta, 10);
    const aplica: unknown = p?.aplica;
    if (
      !titulo ||
      (hasta && !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) ||
      !Array.isArray(aplica) || aplica.some((c) => typeof c !== "string" || !codigos.has(c))
    ) return Response.json({ error: `Revisa la promoción «${titulo || "sin título"}».` }, { status: 400 });
    lista.push({
      id: typeof p.id === "string" && /^[\w-]{1,40}$/.test(p.id) ? p.id : randomUUID(),
      titulo, tituloEn: texto(p.tituloEn, 80), detalle: texto(p.detalle, 300), detalleEn: texto(p.detalleEn, 300),
      aplica: [...new Set(aplica as string[])], hasta, activa: p.activa === true,
    });
  }
  await guardarPromos(lista);
  return new Response(null, { status: 204 });
}
