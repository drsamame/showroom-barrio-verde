import { cambiarContactos, leerContactos } from "./contactos";
import { urlPermitida } from "./crm";
import { fechaCorta } from "./fechas";
import type { Contacto } from "./etapas";

// Avisa al equipo de ventas cuando llega un contacto: por correo (Resend) y/o por Telegram. Cada canal se enciende con sus variables.
const limpio = (v: string, max: number) => v.replace(/[\r\n\t]+/g, " ").slice(0, max);
const esc = (v: string) => v.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const canalesActivos = () => ({
  correo: !!(process.env.NOTIFY_RESEND_API_KEY && process.env.NOTIFY_EMAIL_FROM && process.env.NOTIFY_EMAIL_TO),
  telegram: !!(process.env.NOTIFY_TELEGRAM_TOKEN && process.env.NOTIFY_TELEGRAM_CHAT_ID),
});

function lineas(c: Contacto) {
  const panel = process.env.APP_URL ? `${new URL("/admin?ver=contactos", process.env.APP_URL)}` : "";
  return [
    ["Nombre", limpio(c.nombre, 80)], ["Celular", limpio(c.celular, 20)], ["Correo", c.correo ? limpio(c.correo, 120) : ""],
    ["Departamento", c.unidad], ["Visita pedida", c.cita ?? ""], ["Favoritos", c.favoritos?.join(", ") ?? ""],
    ["Asesor", c.ref ?? ""], ["Mensaje", limpio(c.mensaje, 300)], ["Recibido", fechaCorta(c.fecha)], ["Panel", panel],
  ].filter(([, v]) => v);
}

async function porCorreo(c: Contacto) {
  const destinos = process.env.NOTIFY_EMAIL_TO!.split(",").map((x) => x.trim()).filter(Boolean).slice(0, 5);
  const url = urlPermitida(process.env.NOTIFY_RESEND_URL || "https://api.resend.com/emails");
  if (!url || !destinos.length) throw new Error("configuración");
  const filas = lineas(c);
  const r = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { authorization: `Bearer ${process.env.NOTIFY_RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: process.env.NOTIFY_EMAIL_FROM, to: destinos,
      subject: `Nuevo contacto: ${limpio(c.nombre, 60)}${c.unidad ? ` · depto ${c.unidad}` : ""}`,
      text: filas.map(([k, v]) => `${k}: ${v}`).join("\n"),
      html: `<table>${filas.map(([k, v]) => `<tr><td><b>${esc(k)}</b></td><td>${esc(v)}</td></tr>`).join("")}</table>`,
    }),
  });
  if (!r.ok) throw new Error(`respondió ${r.status}`);
}

async function porTelegram(c: Contacto) {
  const base = urlPermitida(process.env.NOTIFY_TELEGRAM_URL || "https://api.telegram.org");
  if (!base) throw new Error("configuración");
  const r = await fetch(`${base.replace(/\/$/, "")}/bot${encodeURIComponent(process.env.NOTIFY_TELEGRAM_TOKEN!)}/sendMessage`, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), headers: { "content-type": "application/json" },
    body: JSON.stringify({ chat_id: process.env.NOTIFY_TELEGRAM_CHAT_ID, text: `Nuevo contacto\n${lineas(c).map(([k, v]) => `${k}: ${v}`).join("\n")}`, disable_web_page_preview: true }),
  });
  if (!r.ok) throw new Error(`respondió ${r.status}`);
}

/** Envía los avisos activos y deja anotado cómo salió cada uno. Nunca lanza: el contacto ya está guardado. */
export async function avisarContacto(id: string) {
  const activos = canalesActivos();
  if (!activos.correo && !activos.telegram) return;
  const c = (await leerContactos()).find((x) => x.id === id);
  if (!c) return;
  const intentos: ["correo" | "telegram", () => Promise<void>][] = [];
  if (activos.correo) intentos.push(["correo", () => porCorreo(c)]);
  if (activos.telegram) intentos.push(["telegram", () => porTelegram(c)]);
  const aviso = await Promise.all(intentos.map(async ([canal, enviar]) => {
    try { await enviar(); return { canal, ok: true }; } catch (e) { console.error(`Aviso por ${canal}:`, e instanceof Error ? e.message : e); return { canal, ok: false }; }
  }));
  await cambiarContactos((lista) => { const x = lista.find((y) => y.id === id); if (x) x.aviso = aviso; });
}
