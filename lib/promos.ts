import { promises as fs } from "node:fs";
import path from "node:path";
import type { Promo } from "./promo";

// Solo servidor: lee y guarda las promociones. Lo que usa el navegador está en ./promo.
const ARCHIVO = path.join(process.cwd(), "data", "promos.json");

export async function leerPromos(): Promise<Promo[]> {
  try {
    return JSON.parse(await fs.readFile(ARCHIVO, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

export async function guardarPromos(lista: Promo[]) {
  await fs.writeFile(`${ARCHIVO}.tmp`, JSON.stringify(lista, null, 1));
  await fs.rename(`${ARCHIVO}.tmp`, ARCHIVO);
}
