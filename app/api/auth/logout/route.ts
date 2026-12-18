import { NextResponse } from "next/server";
import * as oidc from "openid-client";
import { COOKIE_SESION, configuracion, leerSesion, mismoOrigen, urlApp } from "@/lib/auth";

// Cierra la sesión del showroom y también la de Keycloak.
export async function POST(req: Request) {
  if (!mismoOrigen(req)) return new Response(null, { status: 403 });
  const sesion = await leerSesion();
  let destino = urlApp("/");
  try {
    destino = oidc.buildEndSessionUrl(await configuracion(), {
      post_logout_redirect_uri: urlApp("/").href,
      ...(sesion && { id_token_hint: sesion.idToken }),
    });
  } catch (error) {
    console.error("Cierre de sesión:", error);
  }
  const res = NextResponse.redirect(destino, 303);
  res.cookies.delete(COOKIE_SESION);
  return res;
}
