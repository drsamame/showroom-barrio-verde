"use client";
import { useLayoutEffect, useRef } from "react";
import { animate, useReducedMotion } from "motion/react";
import type { Idioma } from "@/lib/i18n";

const OPCIONES: { id: Idioma; texto: string; nombre: string }[] = [
  { id: "es", texto: "ES", nombre: "Español" },
  { id: "en", texto: "EN", nombre: "English" },
];

/** Selector de idioma: funciona como un interruptor, así que un clic en cualquier parte de la píldora cambia al otro idioma.
 *  Una píldora de vidrio con una pastilla clara bajo el idioma activo. Al cambiar, la pastilla se
 *  estira hacia el nuevo idioma (el borde delantero sale primero) y luego se recoge en su sitio, mientras el texto cambia
 *  de color. */
export default function SelectorIdioma({ idioma, cambiar }: { idioma: Idioma; cambiar: (i: Idioma) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const pastilla = useRef<HTMLSpanElement>(null);
  const botones = useRef<Partial<Record<Idioma, HTMLButtonElement | null>>>({});
  const previo = useRef<Idioma | null>(null);
  const actual = useRef({ x: 0, w: 0 }); // dónde está la pastilla ahora, para poder cambiar a mitad de un movimiento
  const viaje = useRef(0); // número del último viaje: un viaje viejo que termina tarde no toca nada
  const moviendo = useRef(false); // true mientras la pastilla viaja: nada debe recolocarla
  const quieto = useReducedMotion();

  useLayoutEffect(() => {
    const el = pastilla.current;
    if (!el) return;
    const destino = () => {
      const b = botones.current[idioma];
      return b ? { x: b.offsetLeft, w: b.offsetWidth } : null;
    };
    const poner = () => {
      const d = destino();
      if (!d) return;
      el.style.transform = `translateX(${d.x}px)`;
      el.style.width = `${d.w}px`;
      actual.current = d;
    };

    const antes = previo.current;
    previo.current = idioma;
    const d = destino();
    if (!d) return;
    if (antes === null || antes === idioma || quieto) { poner(); } else {
      const { x: x0, w: w0 } = actual.current;
      const derecha = d.x > x0;
      // Punto intermedio: la pastilla abarca de su sitio de salida al de llegada.
      const ancho = derecha ? d.x + d.w - x0 : x0 + w0 - d.x;
      const control = animate(
        el,
        derecha ? { x: [x0, x0, d.x], width: [w0, ancho, d.w] } : { x: [x0, d.x, d.x], width: [w0, ancho, d.w] },
        { duration: 0.75, times: [0, 0.3, 1], ease: ["easeOut", [0.16, 1, 0.3, 1]] },
      );
      actual.current = d;
      moviendo.current = true;
      const mio = ++viaje.current;
      control.then(() => { if (mio !== viaje.current) return; moviendo.current = false; poner(); });
    }

    // Si cambia el tamaño de las letras (fuente que termina de cargar, ventana), la pastilla se reacomoda.
    const ajustar = () => { if (!moviendo.current) poner(); };
    const observador = typeof ResizeObserver !== "undefined" ? new ResizeObserver(ajustar) : null;
    if (caja.current) observador?.observe(caja.current);
    return () => observador?.disconnect();
  }, [idioma, quieto]);

  return (
    <div ref={caja} className="idiomas" role="radiogroup" aria-label="Idioma / Language"
         onClick={() => cambiar(idioma === "es" ? "en" : "es")}>
      <span ref={pastilla} className="idiomas-pastilla" aria-hidden="true" />
      {OPCIONES.map((o) => (
        <button key={o.id} ref={(b) => { botones.current[o.id] = b; }} role="radio" aria-checked={idioma === o.id}
                aria-label={o.nombre} lang={o.id}>{o.texto}</button>
      ))}
    </div>
  );
}
