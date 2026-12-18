"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import iso from "@/data/iso.json";
import { ruta } from "@/lib/ruta";

export type Vista3D = "3d" | "planta";
/** Pisos con imagen renderizada (los genera `../planos/isometrico.py`). Las matrices llevan las coordenadas de la
 *  planta (las de `data/geometria.json`) a las de la imagen en cada vista. */
export type Render = { ancho: number; alto: number; pasos: number; vistas: Record<Vista3D, number[]> };
export const RENDERS = iso as Record<string, Render>;
// Huella del piso y borde de los nombres de las calles, en coordenadas de la planta.
const BORDES = [[491, 622], [1263, 598], [1296, 1445], [1250, 1485], [171, 1485], [171, 837], [171, 1556], [1296, 1556], [1370, 598], [1370, 1485]];

/** El lienzo de cada vista: ajustado al piso para que se vea lo más grande posible. */
export function encuadre(render: Render, v: Vista3D) {
  const [a, b, c, d, e, f] = render.vistas[v];
  const xs = BORDES.map(([x, y]) => a * x + c * y + e), ys = BORDES.map(([x, y]) => b * x + d * y + f);
  const x = Math.min(...xs) - 8, y = Math.min(...ys) - 30; // arriba sobresalen los muros
  return { x, y, width: Math.max(...xs) + 8 - x, height: Math.max(...ys) + 8 - y };
}

export const imagen = (piso: number, v: Vista3D) => ruta(`/iso/${piso}-${v}.webp`);
/** El cuadro 0 es la vista desde arriba y el último, la vista en 3D. */
const cuadro = (piso: number, i: number, pasos: number) =>
  i === 0 ? imagen(piso, "planta") : i === pasos ? imagen(piso, "3d") : ruta(`/iso/${piso}-paso-${String(i).padStart(2, "0")}.webp`);

const DURA = 950; // ms del movimiento
const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Cambia entre las dos vistas pasando los cuadros intermedios por un lienzo puesto sobre el plano.
 *  fase: "aleja" mientras se deshace el acercamiento y "gira" mientras corren los cuadros. */
export function useGiro(piso: number, lienzo: RefObject<HTMLCanvasElement | null>) {
  const render: Render | undefined = RENDERS[String(piso)];
  // En el teléfono se empieza desde arriba, que en una pantalla angosta se lee mejor.
  const [vista, setVista] = useState<Vista3D>(() =>
    typeof window !== "undefined" && window.matchMedia("(max-width: 800px), (orientation: portrait)").matches ? "planta" : "3d");
  const [fase, setFase] = useState<"aleja" | "gira" | null>(null);
  const cuadros = useRef<HTMLImageElement[] | null>(null);
  const parar = useRef<() => void>(() => {});

  // Los cuadros se traen por adelantado; hasta que estén, el cambio de vista es directo.
  useEffect(() => {
    cuadros.current = null;
    if (!render) return;
    let vigente = true;
    Promise.all(Array.from({ length: render.pasos + 1 }, async (_, i) => {
      const img = new Image();
      img.src = cuadro(piso, i, render.pasos);
      await img.decode();
      return img;
    })).then((lista) => { if (vigente) cuadros.current = lista; }).catch(() => {});
    return () => { vigente = false; parar.current(); setFase(null); };
  }, [piso, render]);

  const cambiar = (nueva: Vista3D, acercado: boolean) => {
    if (nueva === vista || fase) return;
    const lista = cuadros.current;
    if (!render || !lista || window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setVista(nueva); return; }
    let pedido = 0;
    const dibujar = (i: number) => {
      const c = lienzo.current;
      if (!c) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      // El mismo encaje que hace el SVG con su viewBox.
      // El encuadre pasa de una vista a la otra al mismo paso que los cuadros.
      const a = encuadre(render, "planta"), b = encuadre(render, "3d"), k = i / render.pasos;
      const entre = (p: number, q: number) => p + (q - p) * k;
      const x = entre(a.x, b.x), y = entre(a.y, b.y), ancho = entre(a.width, b.width), alto = entre(a.height, b.height);
      const m = Math.min(w / ancho, h / alto);
      const g = c.getContext("2d")!;
      g.clearRect(0, 0, w, h);
      g.drawImage(lista[i], (w - ancho * m) / 2 - x * m, (h - alto * m) / 2 - y * m, render.ancho * m, render.alto * m);
    };
    setFase("aleja");
    const espera = window.setTimeout(() => {
      setFase("gira");
      dibujar(nueva === "3d" ? 0 : render.pasos);
      let inicio = 0;
      const paso = (ahora: number) => {
        inicio ||= ahora;
        const t = Math.min(1, (ahora - inicio) / DURA);
        dibujar(Math.round(render.pasos * (nueva === "3d" ? suave(t) : 1 - suave(t))));
        if (t < 1) { pedido = requestAnimationFrame(paso); return; }
        setVista(nueva);
        // Un cuadro más para que la imagen fija ya esté pintada debajo.
        pedido = requestAnimationFrame(() => { pedido = requestAnimationFrame(() => setFase(null)); });
      };
      pedido = requestAnimationFrame(paso);
    }, acercado ? 600 : 180);
    parar.current = () => { clearTimeout(espera); cancelAnimationFrame(pedido); };
  };

  return { render, vista, fase, cambiar };
}
