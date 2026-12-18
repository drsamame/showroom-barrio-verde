"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { motion, useReducedMotion } from "motion/react";
import geometria from "@/data/geometria.json";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import { SOLO_EXTERIOR, OCULTAR_FRENTE } from "@/lib/config";
import type { Unidad } from "@/lib/types";
import IconoDron from "./IconoDron";
import IconoEdificio from "./IconoEdificio";
import Recorrido from "./Recorrido";
import Sello from "./Sello";
import { ruta } from "@/lib/ruta";

const FIN = 1; // El giro va de 0 (Vista A, de frente) a 1 (Vista B, la esquina).
const DURA_GIRO = 1600; // ms de un giro completo al tocar un botón
const PISTA_VUELVE = 14000; // ms sin interactuar para que la pista de arrastrar vuelva a aparecer
const DRONES = ["aerea-1", "aerea-2", "aerea-3"];
// Vista A (frente) y Vista B (esquina) son los dos panoramas 360 de la calle.
const CALLE = ["peatonal-1", "esquina"];
// Dónde flota cada dron alrededor del edificio en la Vista A y en la B (coordenadas del encuadre), fuera de la fachada.
const EN_EL_AIRE = [[[430, 330], [1070, 140], [1660, 330]], [[480, 420], [960, 150], [1450, 260]]];
// El video va al revés: empieza en la esquina, donde termina la entrada, y acaba de frente.
const VIDEO = ruta("/exterior/giro.mp4");
// Opcional, el mismo giro de día: sin él, de día el recorrido salta de una foto a la otra.
const VIDEO_DIA = ruta("/exterior/giro-dia.mp4");
const FOTOS = ["/exterior/vista-a.webp", "/exterior/vista-b.webp"].map(ruta);
// Opcionales: si faltan, no se muestra el botón.
const FOTOS_DIA = ["/exterior/vista-a-dia.webp", "/exterior/vista-b-dia.webp"].map(ruta);
// Las zonas están en el centro de 1920x1200; las fotos miden 2150x1200 y sobran 115 a cada lado.
const ENCUADRE = "-115 0 2150 1200";
const SOL = "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7";
const LUNA = "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10Z";
const limitar = (n: number) => Math.min(FIN, Math.max(0, n));

// Un icono por indicador de la fachada: sombrilla (terraza), cama (departamentos) y puerta (hall).
const ICONOS = {
  azotea: "M12 3a9 9 0 0 0-9 8h18a9 9 0 0 0-9-8ZM12 11v10M8 21h8",
  departamentos: "M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6M7 12.5a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z",
  locales: "M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17M3 21h18M15 12v1.5",
};
const Icono = ({ id }: { id: keyof typeof ICONOS }) => (
  <svg className="icono-pin" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONOS[id]} /></svg>
);

/** Segundos desde que se revela el exterior hasta que entran los controles: lo que tardan los drones en acomodarse
 *  (resorte de Recorrido: último dron a 0,94 s + ~1 s de asentamiento). */
const DEMORA_CONTROLES = 2;

export default function Exterior({ idioma, unidades, abrirPiso, abrirUbicacion, abrirLista, recorrer, alListo, panear, encuadre, revelado = true, luzEn }: {
  /** Dónde pone el visor el botón de día y noche (el grupo de botones de la esquina). */
  luzEn?: HTMLElement | null;
  idioma: Idioma; unidades: Unidad[]; alListo?: () => void; panear?: boolean; revelado?: boolean; encuadre?: RefObject<(() => void) | null>; abrirPiso: (piso: number) => void; abrirUbicacion: () => void; abrirLista: () => void;
  recorrer: (escena: string) => void;
}) {
  const t = T[idioma];
  const quieto = useReducedMotion();
  const [activo, setActivo] = useState<number | null>(null);
  const [pos, setPos] = useState(FIN);
  const [fuente, setFuente] = useState<string>();
  const [listo, setListo] = useState(false);
  const [fuenteDia, setFuenteDia] = useState<string>();
  const [listoDia, setListoDia] = useState(false);
  const [dia, setDia] = useState(true); // se entra de día, como termina el video de entrada
  // Los drones se ven en esta misma pantalla, encima de la foto.
  const [dron, setDron] = useState<string | null>(SOLO_EXTERIOR ? "esquina" : null);
  const mando = useRef<((destino: string) => void) | null>(null);
  const [fotosDia, setFotosDia] = useState(0); // fotos de día ya cargadas
  const video = useRef<HTMLVideoElement>(null);
  const videoDia = useRef<HTMLVideoElement>(null);
  const posActual = useRef(FIN);
  const filaDrones = useRef<HTMLDivElement>(null);
  const animacion = useRef(0);
  const arrastre = useRef<{ x: number; pos: number; activo: boolean } | null>(null);
  const reposo = pos === 0 ? 0 : pos === FIN ? 1 : null;
  const vista = geometria.vistas[reposo ?? 0];

  // Lleva el video de la luz actual al punto del giro. Mientras busca un cuadro, espera a "seeked" y aplica la última posición.
  const dibujar = useCallback(() => {
    const v = (dia ? videoDia : video).current;
    if (!v || v.seeking || !v.duration) return;
    const segundo = (FIN - posActual.current) * (v.duration - 0.05);
    if (Math.abs(v.currentTime - segundo) > 0.01) v.currentTime = segundo;
  }, [dia]);

  // Al cambiar la luz, su video se pone donde está la vista.
  useEffect(() => { dibujar(); }, [dibujar]);
  // El indicador deslizante de los drones se coloca detrás del botón activo (en escritorio; en móvil no se usa).
  useLayoutEffect(() => {
    const fila = filaDrones.current;
    if (!fila) return;
    const colocar = () => {
      const activo = fila.querySelector<HTMLElement>('.dron[aria-pressed="true"]');
      fila.style.setProperty("--desliza-visible", activo ? "1" : "0");
      if (activo) { fila.style.setProperty("--desliza-x", `${activo.offsetLeft}px`); fila.style.setProperty("--desliza-w", `${activo.offsetWidth}px`); }
    };
    colocar();
    addEventListener("resize", colocar);
    document.fonts?.ready.then(colocar);
    return () => removeEventListener("resize", colocar);
  }, [dron, idioma]);

  const mover = useCallback((destino: number) => {
    // Sin video de día, el recorrido salta de una foto a la otra.
    const p = dia && !listoDia ? Math.round(destino) : destino;
    posActual.current = p;
    setPos(p);
    setActivo(null);
    dibujar();
  }, [dia, listoDia, dibujar]);

  const detener = () => cancelAnimationFrame(animacion.current);

  const irA = useCallback((destino: number) => {
    detener();
    const origen = posActual.current;
    const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!(dia ? listoDia : listo) || quieto || origen === destino) return mover(destino);
    const duracion = Math.abs(destino - origen) * DURA_GIRO;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const k = Math.min(1, Math.max(0, (ahora - inicio) / duracion));
      const suave = k * k * (3 - 2 * k);
      mover(k === 1 ? destino : origen + (destino - origen) * suave);
      if (k < 1) animacion.current = requestAnimationFrame(paso);
    };
    animacion.current = requestAnimationFrame(paso);
  }, [listo, listoDia, dia, mover]);

  const ajustar = () => irA(posActual.current < FIN / 2 ? 0 : FIN);

  useEffect(() => {
    // Cada video se descarga entero antes de habilitar su giro, para poder saltar a cualquier punto.
    const control = new AbortController();
    const urls: string[] = [];
    const bajar = (ruta: string, guardar: (url: string) => void) =>
      fetch(ruta, { signal: control.signal })
        .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); })
        .then((b) => { const url = URL.createObjectURL(b); urls.push(url); guardar(url); })
        .catch(() => {}); // Sin video quedan las dos fotos y los botones cambian entre ellas.
    // Primero el de día, que es con el que se entra.
    if (!SOLO_EXTERIOR) bajar(VIDEO_DIA, setFuenteDia).then(() => bajar(VIDEO, setFuente));
    return () => { control.abort(); urls.forEach((u) => URL.revokeObjectURL(u)); detener(); };
  }, []);

  const cambiarLuz = () => {
    detener();
    mover(Math.round(posActual.current)); // a mitad de un giro, pasa a la vista más cercana
    setDia(!dia);
  };

  const elegirVista = (destino: number) => {
    if (dron) return mando.current?.(`vista-${destino}`);
    detener();
    mover(Math.round(posActual.current));
    setDron(CALLE[destino]);
  };
  const elegirDron = (destino: string) => {
    if (dron) return mando.current?.(destino);
    detener();
    mover(Math.round(posActual.current));
    setDron(destino);
  };

  // La pista «Arrastra para mirar alrededor» se retira con la primera interacción y vuelve si el usuario se queda quieto.
  const [pista, setPista] = useState(true);
  useEffect(() => {
    if (!revelado) return; // el clic que entra desde la portada no cuenta
    let espera = 0;
    const usar = () => { setPista(false); clearTimeout(espera); espera = window.setTimeout(() => setPista(true), PISTA_VUELVE); };
    const eventos = ["pointerdown", "wheel", "keydown", "touchstart"] as const;
    eventos.forEach((n) => addEventListener(n, usar, { passive: true }));
    return () => { eventos.forEach((n) => removeEventListener(n, usar)); clearTimeout(espera); };
  }, [revelado]);

  // Atajos de teclado: ← → recorren drones y Frente; 1, 2, 3 van a cada dron; F pantalla completa; N día/noche.
  const atajos = useRef<(e: globalThis.KeyboardEvent) => void>(() => {});
  atajos.current = (e) => {
    const destino = e.target as HTMLElement | null;
    if (e.metaKey || e.ctrlKey || e.altKey || destino?.closest("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]")) return;
    const orden = [...DRONES, CALLE[1]];
    const aqui = dron ? orden.indexOf(dron) : orden.length - 1;
    const ir = (i: number) => {
      if (i < 0 || i >= orden.length || i === aqui) return;
      e.preventDefault();
      if (i === orden.length - 1) elegirVista(FIN); else elegirDron(orden[i]);
    };
    if (e.key === "ArrowLeft") ir(aqui - 1);
    else if (e.key === "ArrowRight") ir(aqui + 1);
    else if (["1", "2", "3"].includes(e.key)) ir(Number(e.key) - 1);
    else if (e.key.toLowerCase() === "f") document.querySelector<HTMLElement>(".controles .pantalla")?.click();
    else if (e.key.toLowerCase() === "n") document.querySelector<HTMLElement>(".controles .luz")?.click();
  };
  useEffect(() => {
    const oir = (e: globalThis.KeyboardEvent) => atajos.current(e);
    addEventListener("keydown", oir);
    return () => removeEventListener("keydown", oir);
  }, []);

  const teclas = (e: KeyboardEvent) => {
    if (["ArrowLeft", "ArrowDown", "Home"].includes(e.key)) { e.preventDefault(); irA(0); }
    if (["ArrowRight", "ArrowUp", "End"].includes(e.key)) { e.preventDefault(); irA(FIN); }
  };

  const presionar = (e: PointerEvent) => {
    detener();
    arrastre.current = { x: e.clientX, pos: posActual.current, activo: false };
  };
  const arrastrar = (e: PointerEvent<HTMLDivElement>) => {
    const a = arrastre.current;
    if (!a || !listo) return;
    const dx = e.clientX - a.x;
    if (!a.activo) {
      if (Math.abs(dx) < 8) return;
      a.activo = true;
      // La captura evita que soltar el arrastre cuente como clic sobre un piso.
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    mover(limitar(a.pos - (dx / (e.currentTarget.clientWidth * 0.6)) * FIN));
  };
  const soltar = () => {
    const a = arrastre.current;
    arrastre.current = null;
    if (!a || (!a.activo && (a.pos === 0 || a.pos === FIN))) return;
    // Un arrastre de más de un quinto del recorrido completa el giro en esa dirección.
    const avance = posActual.current - a.pos;
    if (Math.abs(avance) > FIN * 0.2) irA(avance > 0 ? FIN : 0);
    else ajustar();
  };
  const alActivar = (accion: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); accion(); }
  };

  const libres = (p: number) => unidades.filter((u) => u.piso === p && u.estado === "disponible").length;
  const resumen = (p: number) => (p === 1 ? t.locales : `${libres(p)} ${libres(p) === 1 ? t.estados.disponible : t.disponibles}`);
  const deptos = unidades.filter((u) => u.piso > 1 && u.estado === "disponible").length;
  const puntos = SOLO_EXTERIOR ? [] : [
    { id: "azotea", texto: t.indTerraza, detalle: t.detTerraza, accion: () => recorrer("parrillas") },
    { id: "departamentos", texto: t.indDeptos, detalle: `${t.rango} · ${deptos} ${t.disponibles}`, accion: abrirLista },
    { id: "locales", texto: t.indHall, detalle: t.detHall, accion: () => recorrer("lobby") },
  ] as const;
  type Punto = { id: keyof typeof ICONOS; texto: string; detalle: string; accion: () => void };
  const pines: readonly Punto[] = puntos;
  // Dentro del encuadre: en pantallas angostas la foto se recorta y los botones se quedan a la vista.
  const sitio = (x: number, y: number) => ({
    left: `clamp(50% - 50cqw + 30px, ${((x + 115) / 2150) * 100}%, 50% + 50cqw - 30px)`, top: `${(y / 1200) * 100}%`,
  });
  const capa = reposo === null ? "capa oculta" : "capa";

  return (
    <section className={dron ? "exterior en-dron" : "exterior"}>
      {!SOLO_EXTERIOR && <div inert={!!dron} className={dia ? "lienzo claro" : "lienzo"} onPointerDown={presionar} onPointerMove={arrastrar} onPointerUp={soltar} onPointerCancel={soltar}>
        <div className="escenario">
          <video ref={video} src={fuente} muted playsInline preload="auto" aria-hidden="true"
                 onLoadedData={() => { setListo(true); dibujar(); }} onSeeked={dibujar} />
          {FOTOS.map((foto, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={foto} src={foto} alt="" draggable={false} className={reposo === i ? "foto" : "foto oculta"} />
          ))}
          {/* La de la Vista A queda de base y la de la B se funde encima, sin que asome el atardecer. */}
          <div className={dia ? "de-dia" : "de-dia oculta"}>
            {fuenteDia && (
              <video ref={videoDia} src={fuenteDia} muted playsInline preload="auto" aria-hidden="true"
                     onLoadedData={() => { setListoDia(true); dibujar(); }} onSeeked={dibujar} />
            )}
            {/* Con video de día, las dos fotos se retiran durante el giro; sin él, la de la Vista A queda siempre. */}
            {FOTOS_DIA.map((foto, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={foto} src={foto} alt="" draggable={false} className={reposo === i || (i === 0 && !listoDia) ? "foto" : "foto oculta"}
                   onLoad={() => setFotosDia((n) => n + 1)} />
            ))}
          </div>
          {/* Los mismos degradados de la portada, más suaves: el texto se lee sin cajas. */}
          <div className="sombra" />
          <svg viewBox={ENCUADRE} preserveAspectRatio="xMidYMin slice" aria-label={t.toca} className={capa}>
            {vista.pisos.map(({ piso, puntos: contorno }) => (
              <polygon
                key={piso} points={contorno} className={`banda${activo === piso ? " activa" : ""}`}
                tabIndex={piso > 1 ? 0 : -1} role="button" aria-label={`${t.piso} ${piso}`}
                onMouseEnter={() => setActivo(piso)} onMouseLeave={() => setActivo(null)}
                onFocus={() => setActivo(piso)} onClick={() => piso > 1 && abrirPiso(piso)}
                onKeyDown={alActivar(() => piso > 1 && abrirPiso(piso))}
              />
            ))}
          </svg>
          {/* Indicadores: punto, línea y nombre; el detalle al pasar el cursor. En la Vista A salen a la izquierda y en la B a la derecha, fuera de la fachada. */}
          <div className={`${capa} pines`}>
            {pines.map(({ id, texto, detalle, accion }) => (
              <button key={id} className={reposo === 1 ? "pin" : "pin izq"} style={sitio(vista.puntos[id][0], vista.puntos[id][1])}
                      aria-label={`${texto}. ${detalle}`} onClick={accion}>
                <i aria-hidden="true" />
                <span aria-hidden="true"><b><Icono id={id} />{texto}</b><small>{detalle}</small></span>
              </button>
            ))}
          </div>
          <div className={`${capa} en-aire`}>
            {DRONES.map((d, i) => (
              <button key={d} style={sitio(EN_EL_AIRE[reposo ?? 1][i][0], EN_EL_AIRE[reposo ?? 1][i][1])}
                      aria-label={`${t.drone} · ${t.lados[i]}`} aria-keyshortcuts={String(i + 1)} title={`${t.drone} · ${t.lados[i]} (${i + 1})`} onClick={() => elegirDron(d)}>
                <IconoDron /><span>{t.lados[i]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>}

      {dron && (
        <Recorrido idioma={idioma} id={dron} ir={setDron} cerrar={() => elegirVista(FIN)} compararAmbientes={() => {}}
                   integrado={{ mando, preparar: mover, alVolver: () => setDron(null), alListo, panear, encuadre, revelado, luzEn }} />
      )}

      {/* Misma composición de la portada: nombre abajo a la izquierda y, a la derecha, el pie con filete. */}
      <div className="nombre">
        <p className="rotulo">{t.lugar}</p>
        <h1><img src={ruta("/logo-barrio-verde-2.svg")} alt={PROYECTO.nombre} width={172} height={68} /></h1>
      </div>

      {/* Los controles llegan al final: suben con fundido cuando los drones ya se acomodaron (ver DEMORA_CONTROLES). */}
      <motion.div className="pie" initial={false} animate={revelado ? { opacity: 1, y: 0 } : { opacity: 0, y: quieto ? 0 : 28 }}
                  transition={revelado ? { duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: DEMORA_CONTROLES } : { duration: 0 }}>
        <p className={["oferta", dron && !activo && !pista && "sin-pista"].filter(Boolean).join(" ")} aria-live="polite">
          {activo && <b>{t.piso} {activo}</b>}
          {(dron || activo) && <span>{dron ? t.mirar : resumen(activo!)}</span>}
        </p>
        <div className="drones" role="group" aria-label={t.exteriorVistas} ref={filaDrones}>
          <span className="drones-titulo" aria-hidden="true">{t.vistaAerea}</span>
          <span className="deslizante" aria-hidden="true" />
          {DRONES.map((d, i) => (
            <button key={d} className="giro-vista dron" aria-pressed={dron === d} aria-label={`${t.drone} · ${t.lados[i]}`}
                    onClick={() => elegirDron(d)}><IconoDron />{t.lados[i]}</button>
          ))}
        </div>
        {/* La regla es solo del giro entre las dos vistas de la calle; los drones van en su propia fila. */}
        <div className="giro">
          {!OCULTAR_FRENTE && <button className="giro-vista" aria-pressed={dron === CALLE[0]} onClick={() => elegirVista(0)}>{t.vistaA}</button>}
          {!SOLO_EXTERIOR && <label>
            <input type="range" min={0} max={100} step={1} value={Math.round(pos * 100)} disabled={!listo || !!dron} aria-label={t.arrastra}
                   onChange={(e) => { detener(); mover(Number(e.target.value) / 100); }}
                   onPointerUp={ajustar} onPointerCancel={ajustar} onKeyDown={teclas} />
          </label>}
          <button className="giro-vista con-icono" aria-pressed={dron === CALLE[1]} onClick={() => elegirVista(FIN)}><IconoEdificio />{t.vistaB}</button>
          {!SOLO_EXTERIOR && fotosDia >= FOTOS_DIA.length && (
            <button className="pantalla" aria-label={dia ? t.verAtardecer : t.verDia}
                    title={dia ? t.verAtardecer : t.verDia} onClick={cambiarLuz}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={dia ? LUNA : SOL} /></svg>
            </button>
          )}
        </div>
      </motion.div>

      <div className="accesos">
        {pines.map(({ id, texto, detalle, accion }) => (
          <button key={id} onClick={accion}><Icono id={id} /><span>{detalle}</span>{texto}</button>
        ))}
      </div>
    </section>
  );
}
