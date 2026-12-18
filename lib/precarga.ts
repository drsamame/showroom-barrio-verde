// Precarga de lo que el recorrido necesita: panoramas 360 y videos de viaje. Todo se baja a memoria durante la pantalla de
// carga, así que después las vistas se abren y los viajes arrancan sin espera.
import { guardar } from "./visor360";

export type Recurso = { src: string; tipo: "imagen" | "video" | "archivo" };

const SIMULTANEOS = 5;
const SIMULTANEOS_FONDO = 2;
/** Videos ya bajados: dirección original -> dirección en memoria. */
const videos = new Map<string, string>();

/** Dirección desde la que reproducir un video: la de memoria si ya se bajó; si no, la original. */
export const urlVideo = (src: string) => videos.get(src) ?? src;
export const hayVideo = (src: string) => videos.has(src);

/** Con ahorro de datos o conexión muy lenta no se baja más que lo imprescindible. */
export function conexionLimitada() {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !!c && (c.saveData === true || c.effectiveType === "slow-2g" || c.effectiveType === "2g");
}

/** Baja un recurso avisando de su avance (0 a 1). Nunca falla: un archivo que no llega cuenta como terminado. */
async function bajar(r: Recurso, avance: (fraccion: number) => void, senal: AbortSignal) {
  try {
    const resp = await fetch(r.src, { signal: senal });
    if (!resp.ok) throw new Error(String(resp.status));
    const total = Number(resp.headers.get("content-length")) || 0;
    let bytes: Blob;
    if (resp.body && total) {
      const lector = resp.body.getReader(), trozos: BlobPart[] = [];
      let leido = 0;
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        trozos.push(value);
        leido += value.length;
        avance(Math.min(0.99, leido / total));
      }
      bytes = new Blob(trozos, { type: resp.headers.get("content-type") ?? undefined });
    } else {
      bytes = await resp.blob();
    }
    if (r.tipo === "imagen") await guardar(r.src, bytes);
    else if (r.tipo === "video") videos.set(r.src, URL.createObjectURL(bytes));
  } catch {
    // Sin este recurso el showroom sigue: la vista lo pedirá cuando lo necesite.
  } finally {
    avance(1);
  }
}

/** Baja la lista en orden, unos pocos a la vez. `alAvanzar` recibe la fracción total (0 a 1). */
export function precargar(lista: Recurso[], alAvanzar: (fraccion: number) => void, senal: AbortSignal, simultaneos = SIMULTANEOS) {
  const fracciones = lista.map(() => 0);
  const informar = () => alAvanzar(lista.length ? fracciones.reduce((a, b) => a + b, 0) / lista.length : 1);
  let siguiente = 0;
  const hilo = async () => {
    while (!senal.aborted && siguiente < lista.length) {
      const i = siguiente++;
      await bajar(lista[i], (f) => { fracciones[i] = f; informar(); }, senal);
    }
  };
  informar();
  return Promise.all(Array.from({ length: Math.min(simultaneos, lista.length) }, hilo)).then(() => {});
}

export { SIMULTANEOS_FONDO };
