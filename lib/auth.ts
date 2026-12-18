import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { EncryptJWT, decodeJwt, jwtDecrypt, type JWTPayload } from "jose";
import * as oidc from "openid-client";
import { puede, type Accion, type Rol } from "./permisos";

// Login del panel con Keycloak (OpenID Connect, código de autorización + PKCE). Solo se usa en el servidor.
export const COOKIE_SESION = "bv_sesion";
export const COOKIE_LOGIN = "bv_login";
export const DURA_SESION = 30 * 60; // s. Pasado ese tiempo se vuelve a preguntar a Keycloak (y por el rol).

export type Sesion = { nombre: string; roles: Rol[]; idToken: string };

function env(nombre: string) {
  const v = process.env[nombre];
  if (!v) throw new Error(`Falta ${nombre} en .env.local`);
  return v;
}

export const urlApp = (ruta: string) => new URL(ruta, env("APP_URL"));

export const opcionesCookie = (maxAge: number) =>
  ({ httpOnly: true, sameSite: "lax", secure: env("APP_URL").startsWith("https:"), path: "/", maxAge }) as const;

let guardada: Promise<oidc.Configuration> | undefined;
export function configuracion() {
  guardada ??= (async () => {
    const emisor = new URL(env("KEYCLOAK_ISSUER"));
    // Sin HTTPS solo se acepta un Keycloak de esta misma máquina.
    const local = emisor.protocol === "http:" && ["localhost", "127.0.0.1"].includes(emisor.hostname);
    return oidc.discovery(emisor, env("KEYCLOAK_CLIENT_ID"), env("KEYCLOAK_CLIENT_SECRET"), undefined,
      local ? { execute: [oidc.allowInsecureRequests] } : undefined);
  })();
  guardada.catch(() => { guardada = undefined; }); // si Keycloak estaba caído, reintentar la próxima vez
  return guardada;
}

const llave = () => {
  const secreto = env("AUTH_SECRET");
  if (secreto.length < 32) throw new Error("AUTH_SECRET debe tener al menos 32 caracteres");
  return createHash("sha256").update(secreto).digest();
};

export const sellar = (datos: JWTPayload, uso: "sesion" | "login", segundos: number) =>
  new EncryptJWT(datos).setProtectedHeader({ alg: "dir", enc: "A256GCM" }).setIssuedAt()
    .setAudience(uso).setExpirationTime(`${segundos}s`).encrypt(llave());

export async function abrir<T>(valor: string | undefined, uso: "sesion" | "login"): Promise<T | null> {
  if (!valor) return null;
  try {
    return (await jwtDecrypt(valor, llave(), { audience: uso })).payload as T;
  } catch {
    return null; // vencida o alterada
  }
}

export async function leerSesion(): Promise<Sesion | null> {
  const s = await abrir<Sesion & { admin?: boolean }>((await cookies()).get(COOKIE_SESION)?.value, "sesion");
  if (!s) return null;
  return { nombre: s.nombre, idToken: s.idToken, roles: s.roles ?? (s.admin ? ["admin"] : []) }; // sesiones de antes de los roles
}

/** Los roles del panel que trae el token, como roles del realm o del cliente. El token llegó directo de Keycloak, no pasó por el navegador. */
export function rolesDe(accessToken: string): Rol[] {
  const t = decodeJwt(accessToken) as {
    realm_access?: { roles?: string[] };
    resource_access?: Record<string, { roles?: string[] }>;
  };
  const propios = [...(t.realm_access?.roles ?? []), ...(t.resource_access?.[env("KEYCLOAK_CLIENT_ID")]?.roles ?? [])];
  const nombres: Record<Rol, string> = {
    admin: env("KEYCLOAK_ROLE"),
    gerencia: process.env.KEYCLOAK_ROLE_GERENCIA || "showroom-gerencia",
    ventas: process.env.KEYCLOAK_ROLE_VENTAS || "showroom-ventas",
  };
  return (Object.keys(nombres) as Rol[]).filter((r) => propios.includes(nombres[r]));
}

/** Los cambios solo se aceptan si salen de las páginas del propio showroom. */
export const mismoOrigen = (req: Request) => req.headers.get("origin") === urlApp("/").origin;

/** Revisa sesión, permiso y (si cambia datos) origen. Devuelve la respuesta de rechazo o la sesión. */
export async function autorizar(req: Request, accion: Accion, cambia: boolean): Promise<{ no: Response; sesion?: never } | { no?: never; sesion: Sesion }> {
  const sesion = await leerSesion();
  if (!sesion) return { no: Response.json({ error: "La sesión venció" }, { status: 401 }) };
  if (!puede(sesion.roles, accion) || (cambia && !mismoOrigen(req))) return { no: Response.json({ error: "Sin permiso" }, { status: 403 }) };
  return { sesion };
}
