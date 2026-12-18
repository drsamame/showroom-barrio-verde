import { autorizar } from "@/lib/auth";
import { guardarUnidad, leerUnidades } from "@/lib/store";
import { ESTADOS, type Estado } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json(await leerUnidades());
}

export async function PUT(req: Request) {
  const { no, sesion } = await autorizar(req, "inventario:editar", true);
  if (no) return no;
  const body = await req.json().catch(() => null);
  const precio = body?.precio ?? null;
  const premium = body?.premium;
  if (
    typeof body?.codigo !== "string" ||
    !ESTADOS.includes(body.estado as Estado) ||
    (precio !== null && !(Number.isFinite(precio) && precio >= 0)) ||
    (premium !== undefined && typeof premium !== "boolean")
  ) {
    return Response.json({ error: "Datos no válidos" }, { status: 400 });
  }
  const ok = await guardarUnidad(body.codigo, { estado: body.estado, precio, ...(premium !== undefined && { premium }) }, sesion.nombre);
  return ok ? new Response(null, { status: 204 }) : Response.json({ error: "Unidad inexistente" }, { status: 404 });
}
