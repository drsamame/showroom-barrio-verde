/** Prefijo con el que se publica la web. Vacío en local; en GitHub Pages es el nombre del repositorio (/nombre).
 *  Toda dirección de `public/` escrita a mano ("/360/...") pasa por `ruta()` para que siga valiendo bajo un prefijo. */
export const BASE = process.env.NEXT_PUBLIC_BASE ?? "";
/** Versión publicada solo con archivos estáticos (GitHub Pages): sin servidor, panel ni registro de visitas. */
export const ESTATICO = process.env.NEXT_PUBLIC_ESTATICO === "1";
export const ruta = (p: string) => BASE + p;
