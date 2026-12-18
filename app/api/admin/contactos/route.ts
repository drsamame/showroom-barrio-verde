import { autorizar } from "@/lib/auth";
import type { Accion } from "@/lib/permisos";
import { cambiarContactos } from "@/lib/contactos";
import { enviarAlCrm, urlCrm } from "@/lib/crm";
import { ETAPAS, type Etapa } from "@/lib/etapas";

const negado = async (req: Request, accion: Accion) => (await autorizar(req, accion, true)).no ?? null;
const noExiste = () => Response.json({ error: "Contacto inexistente" }, { status: 404 });
const noValido = () => Response.json({ error: "Datos no válidos" }, { status: 400 });

export async function PATCH(req: Request) {
  const no = await negado(req, "contactos:editar");
  if (no) return no;
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string" || !ETAPAS.includes(body.etapa as Etapa) || typeof body.notas !== "string") return noValido();
  const ok = await cambiarContactos((lista) => {
    const c = lista.find((x) => x.id === body.id);
    if (c) Object.assign(c, { etapa: body.etapa, notas: body.notas.slice(0, 2000) });
    return !!c;
  });
  return ok ? new Response(null, { status: 204 }) : noExiste();
}

export async function DELETE(req: Request) {
  const no = await negado(req, "contactos:borrar");
  if (no) return no;
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string") return noValido();
  const ok = await cambiarContactos((lista) => {
    const i = lista.findIndex((x) => x.id === body.id);
    if (i >= 0) lista.splice(i, 1);
    return i >= 0;
  });
  return ok ? new Response(null, { status: 204 }) : noExiste();
}

// Reenvía un contacto al CRM (por ejemplo, si el primer envío falló).
export async function POST(req: Request) {
  const no = await negado(req, "contactos:editar");
  if (no) return no;
  const body = await req.json().catch(() => null);
  if (typeof body?.id !== "string") return noValido();
  if (!urlCrm()) return Response.json({ error: "No hay CRM configurado (CRM_WEBHOOK_URL)." }, { status: 409 });
  const ok = await enviarAlCrm(body.id);
  return ok ? new Response(null, { status: 204 }) : Response.json({ error: "El CRM no aceptó el envío." }, { status: 502 });
}
