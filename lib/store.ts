import { promises as fs } from "node:fs";
import path from "node:path";
import base from "@/data/unidades.base.json";
import type { Estado, Unidad } from "./types";

export type Cambio = { estado: Estado; precio: number | null; premium?: boolean };
export type Historia = { fecha: string; usuario: string; codigo: string; campo: "estado" | "precio" | "premium"; antes: string | number | boolean | null; despues: string | number | boolean | null };

const ARCHIVO = path.join(process.cwd(), "data", "units.json");
const HISTORIAL = path.join(process.cwd(), "data", "historial.jsonl");

async function leerCambios(): Promise<Record<string, Cambio>> {
  try {
    return JSON.parse(await fs.readFile(ARCHIVO, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

export async function leerUnidades(): Promise<Unidad[]> {
  const cambios = await leerCambios();
  return (base as Omit<Unidad, "premium">[]).map((u) => ({ ...u, premium: u.azotea, ...cambios[u.codigo] }));
}

export async function leerHistorial(limite = 30): Promise<Historia[]> {
  const texto = await fs.readFile(HISTORIAL, "utf8").catch(() => "");
  return texto.split("\n").flatMap((l) => { try { return l ? [JSON.parse(l) as Historia] : []; } catch { return []; } }).slice(-limite).reverse();
}

// Una escritura a la vez; cada campo que cambia queda anotado con quién y cuándo.
let cola: Promise<unknown> = Promise.resolve();
export function guardarUnidades(nuevos: Record<string, Cambio>, usuario: string): Promise<number> {
  const turno = cola.then(async () => {
    const actuales = new Map((await leerUnidades()).map((u) => [u.codigo, u]));
    const cambios = await leerCambios();
    const fecha = new Date().toISOString(), historia: Historia[] = [];
    for (const [codigo, cambio] of Object.entries(nuevos)) {
      const antes = actuales.get(codigo);
      if (!antes) continue;
      for (const campo of ["estado", "precio", "premium"] as const) {
        if (cambio[campo] !== undefined && cambio[campo] !== antes[campo]) historia.push({ fecha, usuario, codigo, campo, antes: antes[campo], despues: cambio[campo]! });
      }
      cambios[codigo] = { ...cambios[codigo], ...cambio }; // lo que no venga se conserva
    }
    await fs.writeFile(`${ARCHIVO}.tmp`, JSON.stringify(cambios, null, 1));
    await fs.rename(`${ARCHIVO}.tmp`, ARCHIVO);
    if (historia.length) await fs.appendFile(HISTORIAL, historia.map((h) => JSON.stringify(h)).join("\n") + "\n");
    return historia.length;
  });
  cola = turno.catch(() => {});
  return turno;
}

export async function guardarUnidad(codigo: string, cambio: Cambio, usuario: string): Promise<boolean> {
  if (!base.some((u) => u.codigo === codigo)) return false;
  await guardarUnidades({ [codigo]: cambio }, usuario);
  return true;
}
