import { NextResponse } from "next/server";
import * as oidc from "openid-client";
import { COOKIE_LOGIN, configuracion, opcionesCookie, sellar, urlApp } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const config = await configuracion();
    const verificador = oidc.randomPKCECodeVerifier();
    const state = oidc.randomState(), nonce = oidc.randomNonce();
    const destino = oidc.buildAuthorizationUrl(config, {
      redirect_uri: urlApp("/api/auth/callback").href,
      scope: "openid profile",
      code_challenge: await oidc.calculatePKCECodeChallenge(verificador),
      code_challenge_method: "S256",
      state,
      nonce,
    });
    const res = NextResponse.redirect(destino);
    res.cookies.set(COOKIE_LOGIN, await sellar({ verificador, state, nonce }, "login", 600), opcionesCookie(600));
    return res;
  } catch (error) {
    console.error("Login:", error);
    return new Response("No se pudo contactar a Keycloak. Revisa que esté encendido y los datos de .env.local.",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}
