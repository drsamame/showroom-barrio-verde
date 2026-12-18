import { autorizar } from "@/lib/auth";
import { aCsv, revisar } from "@/lib/csv";
import { guardarUnidades, leerHistorial, leerUnidades } from "@/lib/store";

export const dynamic = "force-dynamic";

// GET: el inventario en CSV (?formato=csv) o el historial de cambios.
export async function GET(req: Request) {
  const { no } = await autorizar(req, "inventario:ver", false);
  if (no) return no;
  if (new URL(req.url).searchParams.get("formato") === "csv") {
    return new Response(aCsv(await leerUnidades()), {
      headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="inventario-barrio-verde-2.csv"', "cache-control": "no-store" },
    });
  }
  return Response.json(await leerHistorial(30));
}

// POST {csv, aplicar}: sin «aplicar» solo muestra qué cambiaría; con «aplicar» guarda. Si hay errores, no guarda nada.
export async function POST(req: Request) {
  const { no, sesion } = await autorizar(req, "inventario:editar", true);
  if (no) return no;
  const body = await req.json().catch(() => null);
  if (typeof body?.csv !== "string" || body.csv.length > 200_000) return Response.json({ error: "Archivo no válido o demasiado grande." }, { status: 400 });
  const rev = revisar(body.csv, await leerUnidades());
  if (body.aplicar === true && !rev.errores.length) {
    await guardarUnidades(rev.cambios, sesion.nombre);
    return Response.json({ aplicado: Object.keys(rev.cambios).length });
  }
  return Response.json({ errores: rev.errores, detalle: rev.detalle, iguales: rev.iguales, unidades: Object.keys(rev.cambios).length });
}
