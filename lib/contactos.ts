import { promises as fs } from "node:fs";
import path from "node:path";
import type { Contacto } from "./etapas";

// Datos personales: solo se leen desde el servidor para el panel. El archivo no se versiona.
const ARCHIVO = path.join(process.cwd(), "data", "contactos.json");

export async function leerContactos(): Promise<Contacto[]> {
  try {
    return JSON.parse(await fs.readFile(ARCHIVO, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

// Una escritura a la vez, y con archivo temporal para no dejar el listado a medias.
let cola: Promise<unknown> = Promise.resolve();
export function cambiarContactos<T>(cambio: (lista: Contacto[]) => T): Promise<T> {
  const turno = cola.then(async () => {
    const lista = await leerContactos();
    const resultado = cambio(lista);
    await fs.writeFile(`${ARCHIVO}.tmp`, JSON.stringify(lista, null, 1));
    await fs.rename(`${ARCHIVO}.tmp`, ARCHIVO);
    return resultado;
  });
  cola = turno.catch(() => {});
  return turno;
}
