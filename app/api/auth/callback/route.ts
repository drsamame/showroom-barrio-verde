import { NextResponse, type NextRequest } from "next/server";
import * as oidc from "openid-client";
import { COOKIE_LOGIN, COOKIE_SESION, DURA_SESION, abrir, configuracion, opcionesCookie, sellar, rolesDe, urlApp } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const inicio = await abrir<{ verificador: string; state: string; nonce: string }>(req.cookies.get(COOKIE_LOGIN)?.value, "login");
  const fallo = () => new Response("No se pudo iniciar sesión. Vuelve a /admin e inténtalo otra vez.",
    { status: 400, headers: { "content-type": "text/plain; charset=utf-8" } });
  if (!inicio) return fallo();
  try {
    const actual = urlApp("/api/auth/callback");
    actual.search = req.nextUrl.search;
    const tokens = await oidc.authorizationCodeGrant(await configuracion(), actual, {
      pkceCodeVerifier: inicio.verificador,
      expectedState: inicio.state,
      expectedNonce: inicio.nonce,
      idTokenExpected: true,
    });
    const datos = tokens.claims()!;
    const sesion = {
      sub: datos.sub,
      nombre: String(datos.name ?? datos.preferred_username ?? datos.sub),
      roles: rolesDe(tokens.access_token),
      idToken: tokens.id_token!,
    };
    const res = NextResponse.redirect(urlApp("/admin"));
    res.cookies.set(COOKIE_SESION, await sellar(sesion, "sesion", DURA_SESION), opcionesCookie(DURA_SESION));
    res.cookies.delete(COOKIE_LOGIN);
    return res;
  } catch (error) {
    console.error("Retorno de Keycloak:", error);
    return fallo();
  }
}
