"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import recorrido from "@/data/recorrido.json";
import x03 from "@/data/x03.json";
import { T, type Idioma } from "@/lib/i18n";
import IconoDron from "./IconoDron";
import { SOLO_EXTERIOR, OCULTAR_FRENTE } from "@/lib/config";
import { camaraDe, direccion, limitar, preparar, punto, recurso, vuelta, RAD, type Motor } from "@/lib/visor360";
import { hayVideo, urlVideo, type Recurso } from "@/lib/precarga";
import { ruta } from "@/lib/ruta";

type Paso = { a: string; rumbo: number; inclinacion: number; distancia?: number; dron?: boolean };
type Escena = {
  id: string; piso?: number; grupo: string; nombre: Record<Idioma, string>; imagen: string; noche?: string;
  altura: number; rumbo: number; origen?: string; montaje?: boolean; inclinacion?: number; vista?: { rumbo: number; incl: number; fov: number }; puntos: Paso[];
};
// Departamento X03 y vistas aéreas: panoramas de Praux3D (data/x03.json). Áreas comunes: planos/interiores.py.
// De los departamentos del modelo propio solo queda la puerta del hall hacia el X03.
const propias = (recorrido.escenas as Escena[]).filter((e) => e.grupo === "comun")
  .map((e) => ({ ...e, puntos: e.puntos.map((p) => (p.a === "703-sala" ? { ...p, a: "x03-ingreso" } : p)) }));
const praux = x03.escenas as Escena[];
const todas = (SOLO_EXTERIOR ? praux.filter((e) => e.grupo === "aereas") : [...praux.filter((e) => e.grupo === "X03"), ...propias, ...praux.filter((e) => e.grupo === "aereas")]).filter((e) => !(OCULTAR_FRENTE && e.id === "peatonal-1"));
const existentes = new Set(todas.map((e) => e.id));
export const ESCENAS: Escena[] = todas.map((e) => ({ ...e, imagen: ruta(e.imagen), noche: e.noche && ruta(e.noche), puntos: e.puntos.filter((p) => existentes.has(p.a)) }));
const porId = new Map(ESCENAS.map((e) => [e.id, e]));
const GRUPOS = [...new Set(ESCENAS.map((e) => e.grupo))];
export const entrada = (grupo: string) => ESCENAS.find((e) => e.grupo === grupo)?.id;

const CAMINATA = 650;   // ms que dura el acercamiento a un paso antes de cambiar de vista
const LLEGADA = 1600;   // ms del acercamiento al entrar en una vista
const QUIETO = 5000;    // ms sin tocar nada antes de que la vista empiece a girar sola
const GIRO = 2.2;       // grados por segundo del giro automático

type Caminata = { desde: number; rumbo0: number; incl0: number; rumbo: number; incl: number; avance: number };
// Entre la calle y los drones se viaja en video (public/exterior/viajes/origen_destino.mp4).
export const DE_VIAJE = ["esquina", "aerea-1", "aerea-2", "aerea-3"];
// Los dos panoramas de la calle que ocupan Vista A y Vista B en la pantalla del exterior.
const CALLE = ["peatonal-1", "esquina"];
export const video = (a: string, b: string, noche = false) => ruta(`/exterior/viajes/${a}_${b}${noche ? "_noche" : ""}.mp4`);
// Viajes con versión de noche (`origen_destino_noche.mp4`, armados con `planos/viajes.py ... noche`): los 12. Si alguno faltara, de
// noche esa vista se cambia de golpe.
const VIAJES_NOCHE = new Set<string>(
  DE_VIAJE.flatMap((a) => DE_VIAJE.filter((b) => b !== a).map((b) => `${a}_${b}`)),
);
export const hayViajeNoche = (a: string, b: string) => VIAJES_NOCHE.has(`${a}_${b}`);
/** Lo que la pantalla de precarga baja: `esenciales` (panoramas de día y de noche, y los viajes de día) se esperan; `fondo` (viajes de noche) sigue
 *  bajando ya dentro del recorrido. Solo las vistas que se alcanzan desde el exterior. */
export function recursosDelExterior(ahorro: boolean): { esenciales: Recurso[]; fondo: Recurso[] } {
  const vistas = DE_VIAJE.map((id) => porId.get(id)).filter((e): e is Escena => !!e);
  const pares = vistas.flatMap((a) => vistas.filter((b) => b.id !== a.id).map((b) => [a.id, b.id] as const));
  const imagenes = (f: (e: Escena) => string | undefined): Recurso[] => vistas.flatMap((e) => (f(e) ? [{ src: f(e)!, tipo: "imagen" as const }] : []));
  const viajes = (noche: boolean): Recurso[] => pares.filter(([a, b]) => !noche || hayViajeNoche(a, b)).map(([a, b]) => ({ src: video(a, b, noche), tipo: "video" as const }));
  const base: Recurso[] = [{ src: ruta("/logo-barrio-verde-2.svg"), tipo: "archivo" }, ...imagenes((e) => e.imagen)];
  if (ahorro) return { esenciales: base, fondo: [] };
  return {
    esenciales: [...base, ...imagenes((e) => e.noche), ...viajes(false)],
    fondo: viajes(true),
  };
}

/** Los videos de viaje son 16:9 y llenan la pantalla recortando los lados si ésta es más cuadrada; la vista 360 mide su campo visual sobre
 *  el lado largo. Con este campo visual el panorama empata con el encuadre que muestra el video (al empezar y al terminar). */
const fovViaje = (w: number, h: number) => {
  const t = Math.tan(50 * RAD), A = w / h;
  if (A >= 16 / 9) return 100;
  return (2 * Math.atan(w >= h ? (t * A) / (16 / 9) : (t * 9) / 16)) / RAD;
};
const fovDe = (el: HTMLElement | null) => fovViaje(el?.clientWidth || window.innerWidth, el?.clientHeight || window.innerHeight);
const ACOMODO = 200; // ms para volver al encuadre con el que empieza el video
// `llegando`: viene de la foto de la calle y el panorama aún no debe verse. `fuera`: vuelve a esa vista de la calle.
type Viaje = { src: string; a: string; andando?: boolean; terminado?: boolean; llegando?: boolean; fuera?: number };
/** Cuando los drones se ven dentro de la pantalla del exterior, que pone los botones. */
type Integrado = {
  mando: RefObject<((destino: string) => void) | null>;
  preparar: (vista: number) => void; alVolver: () => void;
  /** Avisa cuando el panorama ya está dibujado en pantalla. */
  alListo?: () => void;
  /** En la portada el panorama gira solo desde el primer momento. */
  panear?: boolean;
  /** Falso mientras la portada tapa el panorama: los drones esperan fuera de la pantalla y llegan volando cuando pasa a verdadero. */
  revelado?: boolean;
  /** Dónde va el botón de día y noche (en los controles del exterior). Sin él, flota sobre la vista. */
  luzEn?: HTMLElement | null;
  /** Se llena con una función que vuelve la cámara al encuadre que muestra el edificio. */
  encuadre?: RefObject<(() => void) | null>;
};
type Mira = { rumbo: number; incl: number; fov: number };
type Vuelo360 = { desde: number; dura: number; de: Mira; a: Mira; fin: () => void };
// Los pasos que llevan a una vista aérea se marcan con el dronecito.
const esDron = (p: Paso) => !!p.dron || p.a.startsWith("aerea-");
// Desde dónde llega cada dron (izquierda, centro, derecha): de fuera de la pantalla, inclinado como si viniera volando.
const AEREAS = ["aerea-1", "aerea-2", "aerea-3"];
const desdeFuera = (k: number) => {
  const w = typeof window === "undefined" ? 1200 : window.innerWidth, h = typeof window === "undefined" ? 800 : window.innerHeight;
  return [{ x: -w * 0.7, y: -h * 0.35, rotate: -22 }, { x: 0, y: -h * 0.9, rotate: 0 }, { x: w * 0.7, y: -h * 0.35, rotate: 22 }][k] ?? { x: 0, y: -h, rotate: 0 };
};
// Iconos del cambio de luz: se muestra el de la luz a la que se pasa (sol de noche, luna de día).
const SOL = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7";
const LUNA = "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z";
const alAzar = () => ({ x: 0, y: 0, ax: 0, ay: 0 });

export default function Recorrido({ idioma, id, ir, cerrar, compararAmbientes, integrado }: {
  idioma: Idioma; id: string; ir: (id: string) => void; cerrar: () => void; compararAmbientes: () => void; integrado?: Integrado;
}) {
  const t = T[idioma];
  const [vista, setVista] = useState<Escena | null>(null); // la que ya está en pantalla
  const [fallo, setFallo] = useState(false);
  const [plano, setPlano] = useState(false); // sin WebGL se muestra la imagen extendida
  const [movimiento, setMovimiento] = useState(true);
  const [intento, setIntento] = useState(0);
  const [noche, setNoche] = useState(false); // vistas que tienen versión nocturna (`noche` en sus datos)
  const lienzo = useRef<HTMLCanvasElement>(null);
  const velo = useRef<HTMLCanvasElement>(null);
  const marcas = useRef<HTMLDivElement>(null);
  const salir = useRef<HTMLButtonElement>(null);
  const motor = useRef<Motor | null>(null);
  const camara = useRef({ rumbo: 0, incl: -4, fov: 100 });
  const raton = useRef(alAzar());
  const tiempos = useRef({ llegada: 0, toque: 0, previo: 0 });
  const caminata = useRef<Caminata | null>(null);
  const salto = useRef(0);
  const animar = useRef(true);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const cuadro = useRef(0);
  const [viaje, setViaje] = useState<Viaje | null>(() =>
    integrado && !CALLE.includes(id) && !window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? { src: video("esquina", id), a: id, llegando: true } : null);
  const enViaje = useRef(false);
  const panear = useRef(false);
  panear.current = !!integrado?.panear;
  enViaje.current = !!viaje;
  const [cerrando, setCerrando] = useState(false);
  const enPantalla = !!integrado;
  const [saliendo, setSaliendo] = useState(false); // acomodando la cámara antes del video
  const vuelo = useRef<Vuelo360 | null>(null);

  /** Cámara de este instante: la que maneja el usuario más el vaivén, la llegada o la caminata. */
  const pose = useCallback((ahora: number, w: number, h: number) => {
    let { rumbo, incl, fov } = camara.current;
    let lado = 0, alto = 0, fondo = 0, avance = 0;
    if (animar.current && motor.current?.conProfundidad()) {
      const s = ahora / 1000, m = raton.current;
      lado = Math.sin((s * 2 * Math.PI) / 7.5) * 0.065 + m.ax * 0.1;
      alto = Math.sin((s * 2 * Math.PI) / 9.8) * 0.022 - m.ay * 0.055;
      fondo = -0.07 + Math.sin((s * 2 * Math.PI) / 12) * 0.045;
      const e = 1 - (1 - limitar((ahora - tiempos.current.llegada) / LLEGADA, 0, 1)) ** 3;
      fondo -= 0.45 * (1 - e);
      fov += 8 * (1 - e);
      const c = caminata.current;
      if (c) {
        const x = limitar((ahora - c.desde) / CAMINATA, 0, 1), k = x * x * (3 - 2 * x);
        rumbo = c.rumbo0 + vuelta(c.rumbo - c.rumbo0) * k;
        incl = c.incl0 + (c.incl - c.incl0) * k;
        fov -= 14 * k;
        avance = c.avance * k;
      }
      // La cámara se desplaza y sigue mirando a un punto a unos metros: lo cercano y lo lejano se separan.
      rumbo -= Math.atan(lado / 2.8) / RAD;
      incl -= Math.atan(alto / 2.8) / RAD;
    }
    const v = camaraDe({ rumbo, incl, fov }, w, h);
    const frente = direccion(rumbo, 0);
    const o = [0, 1, 2].map((k) => v.r[k] * lado + (k === 2 ? alto : 0) + frente[k] * (fondo + avance));
    return { ...v, rumbo, o };
  }, []);

  const dibujar = useCallback((ahora = performance.now()) => {
    const c = lienzo.current, m = motor.current;
    if (!c) return;
    const w = c.clientWidth, h = c.clientHeight;
    const v = pose(ahora, w, h);
    m?.dibujar(v, v.o);
    // En pantallas angostas los controles del exterior (Esquina y drones) quedan sobre el borde de arriba de la imagen: los
    // marcadores de dron no pueden subir hasta ahí, o se montan sobre ellos.
    const pie = c.closest(".exterior")?.querySelector(".pie");
    const caja = c.getBoundingClientRect(), cp = pie?.getBoundingClientRect();
    const tope = cp && cp.top < caja.top + h / 2 ? Math.max(cp.bottom - caja.top + 8, 0) : 0;
    const fuera: { b: HTMLElement; giro: number }[] = [];
    const fueraDron: { b: HTMLElement; x: number; y: number; z: number; giro: number }[] = [];
    const aire: { b: HTMLElement; px: number; py: number }[] = []; // drones a la vista, para separarlos si sus leyendas se montan
    for (const b of Array.from(marcas.current?.children ?? []) as HTMLElement[]) {
      const rumbo = Number(b.dataset.rumbo), lejos = Number(b.dataset.distancia), bajo = Number(b.dataset.altura);
      // El paso se marca en el piso; sin distancia queda sobre la dirección de siempre.
      const en = lejos
        ? [Math.sin(rumbo * RAD) * lejos, Math.cos(rumbo * RAD) * lejos, -bajo]
        : direccion(rumbo, Number(b.dataset.incl)).map((n) => n * 3);
      const q = en.map((n, k) => n - v.o[k]);
      const z = punto(q, v.f);
      const x = punto(q, v.r) / z / v.tx, y = punto(q, v.a) / z / v.ty;
      if (z > 0.15 && Math.abs(x) < 0.94 && y > -1.05 && y < (b.classList.contains("dron") ? 1 : 0.9)) {
        const largo = Math.hypot(...q);
        const ancho = limitar((0.46 / largo) * (w / 2 / v.tx), 30, 96);
        const fino = ancho * limitar(Math.abs(q[2]) / largo, 0.32, 0.75);
        const aro = b.firstElementChild as HTMLElement;
        const enAire = b.classList.contains("dron"); // flota en su dirección, sin aro en el piso
        if (!enAire) {
          aro.style.width = `${ancho}px`;
          aro.style.height = `${fino}px`;
        }
        delete b.dataset.lado;
        delete b.dataset.fuera;
        const py = Math.min(((1 - y) / 2) * h, h - 150);
        if (enAire) aire.push({ b, px: ((x + 1) / 2) * w, py: Math.max(((1 - y) / 2) * h, 120, tope + 44) });
        else b.style.transform = `translate(${((x + 1) / 2) * w}px, ${py}px) translate(-50%, -100%) translateY(${fino / 2 + 4}px)`;
      } else if (b.classList.contains("dron")) {
        delete b.dataset.lado;
        fueraDron.push({ b, x, y, z, giro: vuelta(rumbo - v.rumbo) });
      } else fuera.push({ b, giro: vuelta(rumbo - v.rumbo) });
      b.style.visibility = "visible";
    }
    // En pantallas angostas las leyendas de dos drones vecinos se pisan: el que queda a la derecha baja a otra fila.
    aire.sort((p, q) => p.px - q.px);
    aire.forEach((a, i) => {
      for (let j = 0; j < i; j++) {
        const o = aire[j];
        const cerca = Math.abs(a.px - o.px) < (a.b.offsetWidth + o.b.offsetWidth) / 2 + 6 && Math.abs(a.py - o.py) < 54;
        if (cerca) { a.py = Math.min(o.py + 56, Math.max(h - 150, o.py)); j = -1; }
      }
      a.b.style.transform = `translate(${a.px}px, ${a.py}px) translate(-50%, -50%)`;
    });
    // Los drones que salen de la vista se resumen en un indicador pequeño (el dron y una flecha) en el borde izquierdo o
    // derecho, según hacia dónde es más corto girar: sin leyenda, para no tapar la imagen.
    for (const lado of ["izq", "der"] as const) {
      const grupo = fueraDron.filter((p) => (p.giro < 0) === (lado === "izq")).sort((p, q) => Math.abs(p.giro) - Math.abs(q.giro));
      grupo.forEach(({ b }, k) => {
        const py = Math.min(Math.max(h * 0.5 + (k - (grupo.length - 1) / 2) * 56, 110, tope + 36), h - 160);
        b.dataset.fuera = lado;
        b.style.transform = `translate(${lado === "izq" ? 56 : w - 56}px, ${py}px) translate(-50%, -50%)`;
      });
    }
    // Los pasos que quedan fuera de la pantalla se ofrecen en el borde hacia donde hay que girar.
    for (const lado of ["izq", "der"] as const) {
      const grupo = fuera.filter((p) => (p.giro < 0) === (lado === "izq")).sort((p, q) => Math.abs(p.giro) - Math.abs(q.giro));
      grupo.forEach(({ b }, k) => {
        b.dataset.lado = lado;
        // Si en ese mismo borde hay indicadores de dron, los pasos van debajo de ellos para no pisarse.
        const drones = fueraDron.filter((p) => (p.giro < 0) === (lado === "izq")).length;
        const py = drones
          ? Math.min(h * 0.5 + (drones - 1) / 2 * 56 + 64 + k * 46, h - 70)
          : h * 0.5 + (k - (grupo.length - 1) / 2) * 46;
        b.style.transform = lado === "izq" ? `translate(10px, ${py}px) translateY(-50%)`
          : `translate(${w - 10}px, ${py}px) translate(-100%, -50%)`;
      });
    }
  }, [pose]);

  // Con movimiento se dibuja cuadro a cuadro; sin él, solo cuando algo cambia (un dibujo por cuadro como máximo).
  const pedir = useCallback(() => {
    const paso = (ahora: number) => {
      cuadro.current = 0;
      const k = tiempos.current, dt = Math.min(ahora - k.previo, 100);
      k.previo = ahora;
      const vu = vuelo.current;
      if (vu) {
        const x = limitar((ahora - vu.desde) / vu.dura, 0, 1), s = x * x * (3 - 2 * x), c = camara.current;
        c.rumbo = (vu.de.rumbo + vuelta(vu.a.rumbo - vu.de.rumbo) * s + 360) % 360;
        c.incl = vu.de.incl + (vu.a.incl - vu.de.incl) * s;
        c.fov = vu.de.fov + (vu.a.fov - vu.de.fov) * s;
        k.toque = ahora; // al terminar no empieza a girar sola enseguida
        if (x === 1) { vuelo.current = null; vu.fin(); }
      }
      if (animar.current) {
        const m = raton.current, suave = 1 - Math.exp(-dt / 180);
        m.ax += (m.x - m.ax) * suave;
        m.ay += (m.y - m.ay) * suave;
        const ocio = panear.current ? 1e9 : ahora - k.toque - QUIETO;
        if (ocio > 0 && !caminata.current && !dedos.current.size && !vuelo.current) {
          camara.current.rumbo = (camara.current.rumbo + (GIRO * (panear.current ? 1.6 : 1) * dt * Math.min(ocio / 2500, 1)) / 1000 + 360) % 360;
        }
      }
      dibujar(ahora);
      if (animar.current) cuadro.current = requestAnimationFrame(paso);
    };
    cuadro.current ||= requestAnimationFrame(paso);
  }, [dibujar]);

  const tocar = useCallback(() => { tiempos.current.toque = performance.now(); }, []);

  const parar = useCallback(() => { vuelo.current = null; setSaliendo(false); }, []);

  const volar = useCallback((de: Mira, a: Mira, espera: number, dura: number, fin: () => void) => {
    camara.current = { ...de };
    vuelo.current = { desde: performance.now() + espera, dura, de, a, fin };
  }, []);

  // La portada pide volver al encuadre del edificio mientras el panorama está tapado.
  const refEncuadre = integrado?.encuadre;
  useEffect(() => {
    if (!refEncuadre) return;
    refEncuadre.current = () => {
      const v = porId.get(id)?.vista;
      if (!v) return;
      parar();
      camara.current = { ...v };
      tocar();
      pedir();
    };
    return () => { refEncuadre.current = null; };
  }, [refEncuadre, id, parar, tocar, pedir]);

  const girar = useCallback((rumbo: number, incl: number, fov = 0) => {
    parar();
    const c = camara.current;
    c.rumbo = (c.rumbo + rumbo + 360) % 360;
    c.incl = limitar(c.incl + incl, -80, 80);
    c.fov = limitar(c.fov + fov, 55, 112);
    tocar();
    pedir();
  }, [parar, pedir, tocar]);

  useEffect(() => {
    motor.current = preparar(lienzo.current!);
    if (!motor.current) setPlano(true);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setMovimiento(false);
    salir.current?.focus();
    const antes = document.body.style.overflow;
    if (!enPantalla) document.body.style.overflow = "hidden";
    window.addEventListener("resize", pedir);
    return () => {
      document.body.style.overflow = antes;
      window.removeEventListener("resize", pedir);
      window.clearTimeout(salto.current);
      cancelAnimationFrame(cuadro.current);
      cuadro.current = 0;
    };
  }, [pedir, enPantalla]);

  useEffect(() => {
    animar.current = movimiento;
    caminata.current = null;
    tocar();
    pedir();
  }, [movimiento, pedir, tocar]);

  useEffect(() => {
    const escena = porId.get(id);
    if (!escena) return;
    let vigente = true;
    window.clearTimeout(salto.current); // si se eligió otra vista a media caminata, manda la elegida
    setFallo(false);
    const deNoche = noche && !!escena.noche;
    recurso(deNoche ? { ...escena, imagen: escena.noche! } : escena).then(([imagen, profundidad]) => {
      if (!vigente) return;
      const c = lienzo.current!, m = motor.current, sobre = velo.current!;
      if (m) {
        // Se guarda el último cuadro de la vista anterior encima y se desvanece sobre la nueva. Si se llega por un video de viaje no:
        // el video ya cubre el cambio y la foto vieja, aún visible al terminar el video, se veía doble sobre la nueva.
        if (m.listo() && !enViaje.current) {
          dibujar();
          sobre.width = c.width;
          sobre.height = c.height;
          sobre.getContext("2d")?.drawImage(c, 0, 0);
          sobre.style.transition = "none";
          sobre.style.opacity = "1";
          void sobre.offsetWidth;
          sobre.style.transition = "";
          sobre.style.opacity = "0";
        }
        m.cargar(imagen, profundidad);
      }
      // Si se llegó caminando y la vista nueva mira hacia un lado parecido, se conserva la dirección de la marcha.
      const venia = caminata.current;
      camara.current.rumbo = venia && Math.abs(vuelta(venia.rumbo - escena.rumbo)) < 70 ? (venia.rumbo + 360) % 360 : escena.rumbo;
      camara.current.incl = escena.inclinacion ?? -4;
      camara.current.fov = DE_VIAJE.includes(escena.id) ? fovDe(lienzo.current) : 100;
      // `vista` es el encuadre final que muestra el edificio entero. Se llega con el de siempre (el que empata con los videos
      // de viaje) y la cámara se acomoda despacio, sin salto.
      if (escena.vista) {
        const de = { ...camara.current };
        // Si se llega por un video de viaje, la cámara empieza a acomodarse en cuanto la foto está dibujada (el video, ya quieto en su
        // último cuadro, se desvanece sobre ella): con la espera de 400 ms la foto quedaba casi inmóvil cerca de un segundo.
        volar(de, escena.vista, enViaje.current ? 0 : 400, 1600, () => {});
      }
      caminata.current = null;
      tiempos.current.llegada = tiempos.current.toque = performance.now();
      setVista(escena);
      // Deja listas las vistas a las que se puede saltar desde aquí.
      for (const p of escena.puntos) recurso(porId.get(p.a)!).catch(() => {});
    }).catch(() => { if (vigente) { caminata.current = null; setFallo(true); } });
    return () => { vigente = false; };
  }, [id, intento, noche, dibujar]);

  // Los botones de la vista nueva ya están en el DOM: se dibuja todo junto.
  useLayoutEffect(() => { if (vista) { dibujar(); pedir(); integrado?.alListo?.(); } }, [vista, idioma, dibujar, pedir]); // eslint-disable-line react-hooks/exhaustive-deps -- el aviso solo importa al cambiar de vista

  /** Cambia de vista: entre la calle y los drones, primero acomoda la cámara y luego reproduce el viaje. */
  const navegar = (pedido: string) => {
    const origen = porId.get(id)!;
    // En la pantalla del exterior, Vista A y Vista B (vista-0, vista-1) son los panoramas de la calle.
    const destino = pedido.startsWith("vista-") ? CALLE[Number(pedido.slice(6))] : pedido;
    if (viaje || saliendo || destino === id) return;
    const fuera: number | undefined = undefined;
    const aDonde = destino;
    if ((noche && !hayViajeNoche(id, aDonde)) || plano || !DE_VIAJE.includes(id) || !DE_VIAJE.includes(aDonde) || vista?.id !== id
        || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return ir(destino);
    }
    window.clearTimeout(salto.current);
    caminata.current = null;
    setSaliendo(true);
    volar({ ...camara.current }, { rumbo: origen.rumbo, incl: origen.inclinacion ?? -4, fov: fovDe(lienzo.current) }, 0, ACOMODO,
          () => { setSaliendo(false); setViaje({ src: video(id, aDonde, noche), a: fuera === undefined ? destino : id, fuera }); });
    tocar();
    pedir();
  };
  // El video se retira cuando terminó y la vista de llegada ya está dibujada debajo.
  const llego = !!viaje?.terminado && viaje.fuera === undefined && (vista?.id === viaje.a || fallo);
  useEffect(() => {
    if (!llego) return;
    tocar();
    const fin = window.setTimeout(() => setViaje(null), 500);
    return () => window.clearTimeout(fin);
  }, [llego, tocar]);
  const terminar = () => {
    if (!viaje || viaje.terminado) return;
    setViaje({ ...viaje, terminado: true });
    if (viaje.fuera === undefined) return ir(viaje.a);
    integrado!.preparar(viaje.fuera);
    setCerrando(true);
    salto.current = window.setTimeout(integrado!.alVolver, 450);
  };
  useEffect(() => { if (integrado) integrado.mando.current = navegar; });
  // Los videos de las vistas vecinas quedan en la caché para que el viaje empiece sin espera.
  useEffect(() => {
    if (!vista || !DE_VIAJE.includes(vista.id)) return;
    for (const otra of DE_VIAJE) if (otra !== vista.id && !hayVideo(video(vista.id, otra))) fetch(video(vista.id, otra)).then((r) => r.blob()).catch(() => {});
  }, [vista]);

  const caminar = (p: Paso) => {
    if (caminata.current) return;
    if (DE_VIAJE.includes(id) && DE_VIAJE.includes(p.a)) return navegar(p.a);
    if (!animar.current || !motor.current?.conProfundidad()) return ir(p.a);
    const c = camara.current;
    caminata.current = {
      desde: performance.now(), rumbo0: c.rumbo, incl0: c.incl, rumbo: p.rumbo,
      incl: limitar(p.inclinacion * 0.5, -14, 0), avance: limitar((p.distancia ?? 1.5) - 0.7, 0.25, 1.1),
    };
    recurso(porId.get(p.a)!).catch(() => {});
    salto.current = window.setTimeout(() => ir(p.a), CAMINATA - 40);
  };

  const bajar = (e: PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    parar();
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tocar();
  };
  const arrastrar = (e: PointerEvent) => {
    const antes = dedos.current.get(e.pointerId);
    if (!antes) {
      // Con el ratón, sin apretar: la cámara se asoma un poco hacia donde está el puntero.
      if (e.pointerType === "mouse") {
        raton.current.x = (e.clientX / window.innerWidth) * 2 - 1;
        raton.current.y = (e.clientY / window.innerHeight) * 2 - 1;
        tocar();
      }
      return;
    }
    const ahora = { x: e.clientX, y: e.clientY };
    const otro = [...dedos.current].find(([k]) => k !== e.pointerId)?.[1];
    dedos.current.set(e.pointerId, ahora);
    if (otro) { // pellizco
      const d = Math.hypot(antes.x - otro.x, antes.y - otro.y) - Math.hypot(ahora.x - otro.x, ahora.y - otro.y);
      return girar(0, 0, d * 0.2);
    }
    const c = lienzo.current!;
    const grados = (2 * camaraDe(camara.current, c.clientWidth, c.clientHeight).tx) / c.clientWidth / RAD;
    girar((antes.x - ahora.x) * grados, (ahora.y - antes.y) * grados);
  };
  const soltar = (e: PointerEvent) => { dedos.current.delete(e.pointerId); tocar(); };

  const teclas = (e: KeyboardEvent) => {
    const paso: Record<string, [number, number, number]> = {
      ArrowLeft: [-8, 0, 0], ArrowRight: [8, 0, 0], ArrowUp: [0, 6, 0], ArrowDown: [0, -6, 0],
      "+": [0, 0, -6], "-": [0, 0, 6],
    };
    if (e.key === "Escape") cerrar();
    else if (paso[e.key]) { e.preventDefault(); girar(...paso[e.key]); }
  };

  const escena = porId.get(id)!;
  const grupo = (g: string) => (g === "comun" ? t.comunes : g === "aereas" ? t.aereas : `${t.depto} ${g}`);
  const rotulo = (destino: Escena) =>
    destino.grupo === "X03" && vista?.grupo !== "X03" && destino.id === "x03-ingreso" ? grupo("X03") : destino.nombre[idioma];

  return (
    <div className={["r360", integrado && "integrado", viaje?.llegando && "tapada", cerrando && "cerrando", noche && !!porId.get(id)!.noche && "denoche"].filter(Boolean).join(" ")}
         role={integrado ? "region" : "dialog"} aria-modal={integrado ? undefined : true}
         aria-label={integrado ? t.dron : t.recorrer} onKeyDown={teclas}>
      <canvas ref={lienzo} tabIndex={0} aria-label={t.mirar} hidden={plano} onPointerDown={bajar} onPointerMove={arrastrar}
              onPointerUp={soltar} onPointerCancel={soltar} onPointerLeave={() => { raton.current.x = raton.current.y = 0; }}
              onWheel={(e) => girar(0, 0, e.deltaY * 0.04)} />
      <canvas ref={velo} className="velo" aria-hidden="true" />
      {plano && vista && <div className="extendida"><img src={vista.imagen} alt={vista.nombre[idioma]} /></div>}
      <div ref={marcas} className="marcas" hidden={plano || saliendo || !!viaje}>
                {vista?.puntos.map((p) => (
          <button key={`${vista.id}>${p.a}`} data-rumbo={p.rumbo} data-incl={p.inclinacion} data-distancia={p.distancia}
                  data-altura={vista.altura} className={esDron(p) ? "dron" : undefined} onClick={() => caminar(p)} onFocus={tocar}>
            {esDron(p) ? (
              <motion.div className="contenido" initial={integrado && !integrado.revelado ? { ...desdeFuera(AEREAS.indexOf(p.a)), opacity: 0, scale: 0.6 } : false}
                           animate={integrado && !integrado.revelado ? { ...desdeFuera(AEREAS.indexOf(p.a)), opacity: 0, scale: 0.6 } : { x: 0, y: 0, rotate: 0, opacity: 1, scale: 1 }}
                           transition={{ type: "spring", stiffness: 38, damping: 11, mass: 1.2, delay: 0.5 + Math.max(0, AEREAS.indexOf(p.a)) * 0.22 }}>
                <IconoDron /><span data-corto={t.lados[Math.max(0, AEREAS.indexOf(p.a))]}>{rotulo(porId.get(p.a)!)}</span>
              </motion.div>
            ) : <><i aria-hidden="true" /><span>{rotulo(porId.get(p.a)!)}</span></>}
          </button>
        ))}
      </div>

      {!integrado && <header>
        <p className="rotulo">{grupo(escena.grupo)}{escena.piso ? ` · ${t.piso} ${escena.piso}` : ""}</p>
        <h2>{escena.nombre[idioma]}</h2>
      </header>}
      {viaje && (
        <div className={["viaje", viaje.andando && "andando", llego && "saliendo"].filter(Boolean).join(" ")}>
          <video key={viaje.src} src={urlVideo(viaje.src)} autoPlay muted playsInline aria-hidden="true"
                 onPlaying={() => {
                   setViaje((v) => v && { ...v, andando: true });
                   // Ya cubre la pantalla: se puede cambiar lo de abajo.
                   window.setTimeout(() => { setViaje((v) => v && { ...v, llegando: false }); if (viaje.fuera === undefined) ir(viaje.a); }, 500);
                 }}
                 onEnded={terminar} onError={terminar} />
        </div>
      )}
      {viaje && !viaje.terminado && <button className="saltar" onClick={terminar}>{t.saltarViaje}</button>}
      {!integrado && <button ref={salir} className="salir" onClick={cerrar} aria-label={t.cerrar}>×</button>}
      {!plano && !escena.origen && (
        <button className="movimiento" aria-pressed={movimiento} onClick={() => setMovimiento(!movimiento)}>{t.movimiento}</button>
      )}

      {escena.noche && !viaje && (() => {
        const boton = (
          <button className="luz" aria-pressed={noche} aria-label={noche ? t.luzDia : t.luzNoche} title={noche ? t.luzDia : t.luzNoche} onClick={() => setNoche(!noche)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path className="sol" d={SOL} /><path className="luna" d={LUNA} /></svg>
          </button>
        );
        // En el exterior el botón vive entre los controles de abajo; en el resto, flota sobre la vista.
        return integrado ? (integrado.luzEn ? createPortal(boton, integrado.luzEn) : null) : boton;
      })()}

      {/* Dentro de la pantalla del exterior no hay «Cargando»: la portada tapa el panorama con una veladura hasta que está listo. */}
      {(fallo || (vista?.id !== id && !viaje && !integrado)) && (
        <p className="estado" role="status">
          {fallo ? <>{t.sinVista} <button className="boton" onClick={() => setIntento(intento + 1)}>{t.reintentar}</button></> : `${t.cargando}…`}
        </p>
      )}

      <footer>
        {!integrado && <><nav aria-label={t.ambientes}>
          {ESCENAS.filter((e) => e.grupo === escena.grupo).map((e) => (
            <button key={e.id} aria-current={e.id === id} onClick={() => navegar(e.id)}>{e.nombre[idioma]}</button>
          ))}
          {escena.grupo === "X03" && <button className="partir" onClick={compararAmbientes}>{t.compararAmbientes}</button>}
        </nav>
        <nav aria-label={t.unidades}>
          {GRUPOS.map((g) => (
            <button key={g} aria-current={g === escena.grupo} onClick={() => ir(entrada(g)!)}>{grupo(g)}</button>
          ))}
        </nav></>}
      </footer>
    </div>
  );
}
