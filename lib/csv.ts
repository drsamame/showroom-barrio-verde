import { ESTADOS, type Estado, type Unidad } from "./types";
import type { Cambio } from "./store";

// CSV para Excel: separador «;» (Excel en español) y BOM para que respete los acentos. Al leer se acepta «;» o «,».
const COLUMNAS = ["codigo", "piso", "tipo", "area_m2", "dormitorios", "estado", "precio_usd", "premium"] as const;
const celda = (v: string | number | boolean | null) => {
  const s = v === null ? "" : typeof v === "boolean" ? (v ? "si" : "no") : String(v);
  return /^[=+\-@\t\r]/.test(s) || /[;"\n]/.test(s) ? `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"` : s;
};

export function aCsv(unidades: Unidad[]) {
  const filas = unidades.map((u) => [u.codigo, u.piso, u.tipo, u.area, u.dormitorios, u.estado, u.precio, u.premium].map(celda).join(";"));
  return "﻿" + [COLUMNAS.join(";"), ...filas].join("\r\n") + "\r\n";
}

function filas(texto: string): string[][] {
  const t = texto.replace(/^﻿/, "");
  const sep = (t.split("\n", 1)[0].match(/;/g)?.length ?? 0) >= (t.split("\n", 1)[0].match(/,/g)?.length ?? 0) ? ";" : ",";
  const salida: string[][] = [];
  let fila: string[] = [], campo = "", entre = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (entre) {
      if (c === '"') { if (t[i + 1] === '"') { campo += '"'; i++; } else entre = false; } else campo += c;
    } else if (c === '"') entre = true;
    else if (c === sep) { fila.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; fila.push(campo); salida.push(fila); fila = []; campo = ""; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); salida.push(fila); }
  return salida.filter((f) => f.some((x) => x.trim()));
}

export type Revision = { cambios: Record<string, Cambio>; errores: string[]; detalle: { codigo: string; campo: string; antes: string; despues: string }[]; iguales: number };

/** Lee el CSV y compara con el inventario actual. Solo cambian estado, precio y premium; lo demás es de referencia. */
export function revisar(texto: string, actuales: Unidad[]): Revision {
  const rev: Revision = { cambios: {}, errores: [], detalle: [], iguales: 0 };
  const tabla = filas(texto);
  if (tabla.length > 500) { rev.errores.push("El archivo tiene demasiadas filas."); return rev; }
  const cab = (tabla.shift() ?? []).map((c) => c.trim().toLowerCase());
  const col = (n: string) => cab.indexOf(n);
  if (col("codigo") < 0 || col("estado") < 0) { rev.errores.push("Falta la fila de títulos con «codigo» y «estado». Descarga el archivo desde el panel y edítalo."); return rev; }
  const porCodigo = new Map(actuales.map((u) => [u.codigo, u]));
  const vistos = new Set<string>();
  tabla.forEach((f, i) => {
    const n = i + 2, v = (c: string) => (col(c) < 0 ? undefined : (f[col(c)] ?? "").trim());
    const codigo = v("codigo")!, u = porCodigo.get(codigo);
    if (!u) return void rev.errores.push(`Fila ${n}: el departamento «${codigo.slice(0, 12)}» no existe.`);
    if (vistos.has(codigo)) return void rev.errores.push(`Fila ${n}: el departamento ${codigo} está repetido.`);
    vistos.add(codigo);
    const estado = v("estado")!.toLowerCase();
    if (!ESTADOS.includes(estado as Estado)) return void rev.errores.push(`Fila ${n} (${codigo}): estado «${estado.slice(0, 20)}» no válido; usa ${ESTADOS.join(", ")}.`);
    const textoPrecio = (v("precio_usd") ?? (u.precio === null ? "" : String(u.precio))).replace(/[\s$]/g, "").replace(/^(\d{1,3})((?:[.,]\d{3})+)$/, (_, a, b) => a + b.replace(/[.,]/g, "")); // 250,000 y 250.000 son miles
    const precio = textoPrecio === "" ? null : Number(textoPrecio);
    if (precio !== null && !(Number.isFinite(precio) && precio >= 0 && precio < 100_000_000)) return void rev.errores.push(`Fila ${n} (${codigo}): precio «${textoPrecio.slice(0, 20)}» no válido.`);
    const textoPremium = (v("premium") ?? (u.premium ? "si" : "no")).toLowerCase();
    if (!["si", "sí", "no", "true", "false", "1", "0"].includes(textoPremium)) return void rev.errores.push(`Fila ${n} (${codigo}): premium debe ser si o no.`);
    const premium = ["si", "sí", "true", "1"].includes(textoPremium);
    const cambio: Cambio = { estado: estado as Estado, precio, premium };
    let hay = false;
    for (const campo of ["estado", "precio", "premium"] as const) {
      if (cambio[campo] !== u[campo]) { hay = true; rev.detalle.push({ codigo, campo, antes: String(u[campo] ?? "—"), despues: String(cambio[campo] ?? "—") }); }
    }
    if (hay) rev.cambios[codigo] = cambio; else rev.iguales++;
  });
  return rev;
}
