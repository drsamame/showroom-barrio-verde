"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { GeoJSONSource, Map as MapaGL } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import { LUGARES } from "@/lib/entorno";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import { ESTILO, RUTAS, tramo } from "@/lib/mapa";
import Sello from "./Sello";
import { ruta } from "@/lib/ruta";

const distancia = (m: number) => (m < 1000 ? `${m} m` : `${(m / 1000).toFixed(1)} km`);
const [LAT, LON] = PROYECTO.punto.split(",").map(Number);
const EDIFICIO: [number, number] = [LON, LAT];
const quieto = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const linea = (puntos: [number, number][]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: puntos } });

/** Ubicación: mapa propio con el edificio y los lugares cercanos; al elegir uno se dibuja el recorrido a pie. */
export default function Ubicacion({ idioma }: { idioma: Idioma }) {
  const t = T[idioma];
  const [n, setN] = useState<number | null>(null);
  const [sobre, setSobre] = useState<number | null>(null);
  const [listo, setListo] = useState(false);
  const [fallo, setFallo] = useState(false);
  const lienzo = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaGL | null>(null);
  const marcas = useRef<HTMLButtonElement[]>([]);
  const lugar = n === null ? null : LUGARES[n];
  const fuera = lugar
    ? `https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", origin: PROYECTO.punto, destination: lugar.busca, travelmode: "walking" })}`
    : `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: PROYECTO.punto })}`;

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const gl = await import("maplibre-gl");
        if (!vivo || !lienzo.current) return;
        gl.setWorkerUrl(ruta("/mapa/maplibre-gl-worker.mjs"));
        const m = new gl.Map({
          container: lienzo.current, style: ESTILO, center: EDIFICIO, zoom: 14.6, minZoom: 12, maxZoom: 18.4,
          dragRotate: false, pitchWithRotate: false, touchPitch: false, attributionControl: { compact: false },
        });
        m.touchZoomRotate.disableRotation();
        m.keyboard.disableRotation();
        mapa.current = m;

        marcas.current = LUGARES.map((l, i) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "punto";
          b.appendChild(document.createElement("span")).textContent = String(i + 1);
          b.setAttribute("aria-label", l.nombre);
          b.dataset.nombre = l.nombre;
          b.addEventListener("click", () => setN(i));
          // El mercado está a unos metros del edificio: su número se corre un poco para no quedar bajo el rótulo.
          new gl.Marker({ element: b, offset: i === 0 ? [-16, 8] : [0, 0] }).setLngLat(RUTAS[l.nombre].punto).addTo(m);
          return b;
        });
        const aqui = document.createElement("button");
        aqui.type = "button";
        aqui.className = "aqui";
        aqui.textContent = PROYECTO.nombre;
        aqui.addEventListener("click", () => setN(null));
        new gl.Marker({ element: aqui, anchor: "bottom" }).setLngLat(EDIFICIO).addTo(m);

        m.on("load", () => {
          m.addSource("ruta", { type: "geojson", data: linea([]) });
          const redonda = { "line-cap": "round", "line-join": "round" } as const;
          m.addLayer({ id: "ruta-borde", type: "line", source: "ruta", layout: redonda, paint: { "line-color": "#ffffff", "line-width": 9 } });
          m.addLayer({ id: "ruta", type: "line", source: "ruta", layout: redonda, paint: { "line-color": "#444444", "line-width": 4.5 } });
          if (vivo) setListo(true);
        });
      } catch {
        // Sin WebGL no hay mapa: quedan la lista y el enlace a Google Maps.
        if (vivo) setFallo(true);
      }
    })();
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
      setListo(false);
    };
  }, []);

  // Encuadre y recorrido: todo el barrio, o el camino hasta el lugar elegido dibujándose desde el edificio.
  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo) return;
    const ruta = n === null ? null : RUTAS[LUGARES[n].nombre];
    const puntos = ruta ? [EDIFICIO, ruta.punto, ...ruta.linea] : [EDIFICIO, ...LUGARES.map((l) => RUTAS[l.nombre].punto)];
    const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
    const encuadrar = (duracion: number) => {
      // En el teléfono la tarjeta del trayecto va fuera del mapa y no hace falta reservarle sitio.
      const aparte = matchMedia("(max-width: 800px), (orientation: portrait)").matches;
      m.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], {
        // El margen de los lados deja entero el rótulo del edificio cuando queda en un extremo.
        padding: { top: 64, bottom: ruta && !aparte ? 130 : 40, left: 80, right: 80 }, maxZoom: 17.4, duration: duracion,
      });
    };
    encuadrar(quieto() ? 0 : 1100);
    const alCambiar = () => encuadrar(0);
    m.on("resize", alCambiar);

    const fuente = m.getSource("ruta") as GeoJSONSource;
    let cuadro = 0;
    if (!ruta) fuente.setData(linea([]));
    else if (quieto()) fuente.setData(linea(ruta.linea));
    else {
      const inicio = performance.now();
      const pintar = (ahora: number) => {
        const parte = Math.min(1, Math.max(0, (ahora - inicio - 250) / 1200));
        fuente.setData(linea(parte ? tramo(ruta.linea, parte) : []));
        if (parte < 1) cuadro = requestAnimationFrame(pintar);
      };
      cuadro = requestAnimationFrame(pintar);
    }
    return () => {
      cancelAnimationFrame(cuadro);
      m.off("resize", alCambiar);
    };
  }, [n, listo]);

  useEffect(() => {
    marcas.current.forEach((b, i) => {
      b.classList.toggle("elegido", i === n);
      b.classList.toggle("sobre", i === sobre);
    });
  }, [n, sobre, listo]);

  return (
    <section className="ubicacion">
      <div className="entorno">
        <header>
          <p className="encabezado">{t.ubicacion}</p>
          <h1>{t.lugar.split(" · ").map((parte) => <span key={parte}>{parte}</span>)}</h1>
          <p className="direccion">{PROYECTO.direccion}</p>
        </header>
        <ul aria-label={t.cercanos}>
          <li>
            <button aria-pressed={n === null} onClick={() => setN(null)}>
              <i aria-hidden="true">◆</i>
              <span><b>{PROYECTO.nombre}</b><small>{t.elProyecto}</small></span>
            </button>
          </li>
          {LUGARES.map((l, i) => (
            <li key={l.nombre}>
              <button aria-pressed={n === i} onClick={() => setN(i)} onPointerEnter={() => setSobre(i)} onPointerLeave={() => setSobre(null)}
                      onFocus={() => setSobre(i)} onBlur={() => setSobre(null)}>
                <i aria-hidden="true">{i + 1}</i>
                <span><b>{l.nombre}</b><small>{l[idioma]} · {distancia(l.metros)}</small></span>
                <em>{l.min} <small>min</small></em>
              </button>
            </li>
          ))}
        </ul>
        <footer>
          <a className="accion" target="_blank" rel="noreferrer" href={fuera}><Sello icono="salir" /><span>{t.comoLlegar}</span></a>
          <p className="fuente">{t.fuenteTiempos}</p>
        </footer>
      </div>

      {/* Mientras llegan las teselas, debajo queda el aviso de carga. */}
      <div className={listo ? "mapa listo" : "mapa"} data-aviso={fallo ? t.sinMapa : `${t.cargando}…`}>
        <div className="lienzo" role="region" aria-label={t.ubicacion}>
          <div ref={lienzo} />
          {listo && (
            <div className="acercar">
              <button aria-label={t.acercar} title={t.acercar} onClick={() => mapa.current?.zoomIn()}>+</button>
              <button aria-label={t.alejar} title={t.alejar} onClick={() => mapa.current?.zoomOut()}>−</button>
            </div>
          )}
        </div>
        {lugar && (
          <p className="trayecto" role="status" key={lugar.nombre}>
            <b>{lugar.min} min {t.aPie}</b>
            <span>{lugar.nombre} · {distancia(lugar.metros)}</span>
          </p>
        )}
      </div>
    </section>
  );
}
