// Mapa propio: teselas vectoriales de OpenFreeMap (gratis, sin clave) pintadas con los colores del showroom.
import type { ExpressionSpecification, StyleSpecification } from "maplibre-gl";
import rutas from "./rutas.json";

/** Punto de cada lugar y su recorrido a pie desde el edificio, tomados una vez de OpenStreetMap. [longitud, latitud].
 *  La Huaca está recortada a mano: OpenStreetMap la rodeaba hasta el centro del recinto; termina en su costado de la
 *  calle General Borgoño, a los 1,6 km que da Google. */
export const RUTAS = rutas as unknown as Record<string, { punto: [number, number]; linea: [number, number][] }>;

const NOMBRE: ExpressionSpecification = ["coalesce", ["get", "name:latin"], ["get", "name"]];
const ancho = (a: number, b: number): ExpressionSpecification => ["interpolate", ["exponential", 1.6], ["zoom"], 13, a, 18, b];
const clase = (...c: string[]): ExpressionSpecification => ["match", ["get", "class"], c, true, false];
const GRANDES = ["motorway", "trunk", "primary", "secondary"];
const CALLES = ["tertiary", "minor", "service"];

export const ESTILO: StyleSpecification = {
  version: 8,
  glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
  sources: { omt: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
  layers: [
    { id: "suelo", type: "background", paint: { "background-color": "#efece8" } },
    { id: "verde", type: "fill", source: "omt", "source-layer": "landcover", filter: clase("grass", "wood"), paint: { "fill-color": "#cbd4bb" } },
    { id: "arena", type: "fill", source: "omt", "source-layer": "landcover", filter: clase("sand"), paint: { "fill-color": "#e6ddc8" } },
    { id: "parque", type: "fill", source: "omt", "source-layer": "park", paint: { "fill-color": "#c6d0b4" } },
    { id: "agua", type: "fill", source: "omt", "source-layer": "water", paint: { "fill-color": "#b3c4c1" } },
    { id: "edificios", type: "fill", source: "omt", "source-layer": "building", minzoom: 14, paint: { "fill-color": "#e2ded6", "fill-outline-color": "#d5d0c6" } },
    { id: "senderos", type: "line", source: "omt", "source-layer": "transportation", filter: clase("path"), minzoom: 15, paint: { "line-color": "#c3bdb0", "line-width": 1, "line-dasharray": [2, 2] } },
    { id: "calles-borde", type: "line", source: "omt", "source-layer": "transportation", filter: clase(...CALLES), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#d8d3c9", "line-width": ancho(2, 17) } },
    { id: "avenidas-borde", type: "line", source: "omt", "source-layer": "transportation", filter: clase(...GRANDES), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#cfc9bc", "line-width": ancho(4.5, 26) } },
    { id: "calles", type: "line", source: "omt", "source-layer": "transportation", filter: clase(...CALLES), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#fdfcfa", "line-width": ancho(1.2, 14) } },
    { id: "avenidas", type: "line", source: "omt", "source-layer": "transportation", filter: clase(...GRANDES), layout: { "line-cap": "round", "line-join": "round" }, paint: { "line-color": "#ffffff", "line-width": ancho(3, 22) } },
    {
      id: "nombres-calle", type: "symbol", source: "omt", "source-layer": "transportation_name", minzoom: 14,
      layout: { "symbol-placement": "line", "text-field": NOMBRE, "text-font": ["Noto Sans Regular"], "text-size": 10.5, "text-letter-spacing": .05 },
      paint: { "text-color": "#6f7667", "text-halo-color": "#fbfaf7", "text-halo-width": 1.4 },
    },
    {
      id: "nombres-barrio", type: "symbol", source: "omt", "source-layer": "place", filter: clase("suburb", "quarter", "neighbourhood"),
      layout: { "text-field": NOMBRE, "text-font": ["Noto Sans Regular"], "text-size": 11, "text-transform": "uppercase", "text-letter-spacing": .28 },
      paint: { "text-color": "#8b9181", "text-halo-color": "#efece8", "text-halo-width": 1.2 },
    },
    {
      id: "nombres-agua", type: "symbol", source: "omt", "source-layer": "water_name",
      layout: { "text-field": NOMBRE, "text-font": ["Noto Sans Italic"], "text-size": 12, "text-letter-spacing": .2 },
      paint: { "text-color": "#52706c", "text-halo-color": "#b3c4c1", "text-halo-width": 1 },
    },
  ],
};

/** Primer tramo de la línea, hasta la fracción pedida de su largo: sirve para dibujar el recorrido de a pocos. */
export function tramo(linea: [number, number][], parte: number): [number, number][] {
  const largos = linea.slice(1).map((p, i) => Math.hypot(p[0] - linea[i][0], p[1] - linea[i][1]));
  let falta = largos.reduce((a, b) => a + b, 0) * parte;
  const hecho: [number, number][] = [linea[0]];
  for (let i = 0; i < largos.length; i++) {
    const a = linea[i], b = linea[i + 1];
    if (largos[i] >= falta) {
      const k = largos[i] ? falta / largos[i] : 0;
      hecho.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
      return hecho;
    }
    falta -= largos[i];
    hecho.push(b);
  }
  return hecho;
}
