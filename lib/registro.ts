// Registro anónimo de lo que se mira y se pulsa: sin datos personales ni cookies. Si Google Analytics está aceptado,
// recibe los mismos eventos.
import { asesor } from "./favoritos";
import { ESTATICO } from "./ruta";

declare global { interface Window { gtag?: (...args: unknown[]) => void; dataLayer?: unknown[] } }

export function visita() {
  try {
    let id = sessionStorage.getItem("bv-visita");
    if (!id) sessionStorage.setItem("bv-visita", (id = Math.random().toString(36).slice(2, 10)));
    return id;
  } catch {
    return undefined; // almacenamiento bloqueado
  }
}

export function registrar(vista: string, idioma: string) {
  if (ESTATICO) return; // sin servidor no hay dónde registrar
  const movil = window.matchMedia("(max-width: 800px)").matches;
  // La analítica no debe interrumpir el recorrido si falla; keepalive: que llegue aunque se abra otra página.
  fetch("/api/visit", { method: "POST", keepalive: true, body: JSON.stringify({ vista, visita: visita(), idioma, movil, ref: asesor() }) }).catch(() => {});
  window.gtag?.("event", "showroom", { vista });
}
