import { vigente } from "@/lib/promo";
import { leerPromos } from "@/lib/promos";

export const dynamic = "force-dynamic";

// Público: solo las promociones activas y no vencidas.
export async function GET() {
  return Response.json((await leerPromos()).filter((p) => vigente(p)));
}
