"use client";
import { useCallback, useSyncExternalStore } from "react";

// Favoritos y enlace del asesor: viven en el navegador del visitante, sin cuenta ni cookies.
const CLAVE = "bv-favoritos";
const AVISO = "bv-favoritos-cambio";
const VACIO: string[] = [];
let ultimo = "", copia = VACIO;

function leer(): string[] {
  try {
    const crudo = localStorage.getItem(CLAVE) ?? "";
    if (crudo !== ultimo) { // misma referencia mientras no cambie, o React vuelve a dibujar sin parar
      ultimo = crudo;
      const v = crudo ? JSON.parse(crudo) : VACIO;
      copia = Array.isArray(v) ? v.filter((c): c is string => typeof c === "string").slice(0, 60) : VACIO;
    }
    return copia;
  } catch {
    return VACIO;
  }
}
const suscribir = (cb: () => void) => {
  window.addEventListener(AVISO, cb);
  window.addEventListener("storage", cb);
  return () => { window.removeEventListener(AVISO, cb); window.removeEventListener("storage", cb); };
};

/** Devuelve los favoritos y una función que marca o desmarca un departamento; avisa si quedó marcado. */
export function useFavoritos() {
  const favoritos = useSyncExternalStore(suscribir, leer, () => VACIO);
  const alternar = useCallback((codigo: string) => {
    const actual = leer();
    const marcado = !actual.includes(codigo);
    try {
      localStorage.setItem(CLAVE, JSON.stringify(marcado ? [...actual, codigo] : actual.filter((c) => c !== codigo)));
      window.dispatchEvent(new Event(AVISO));
    } catch { /* almacenamiento bloqueado: no se guarda, pero el recorrido sigue */ }
    return marcado;
  }, []);
  return { favoritos, alternar };
}

/** Código del asesor que compartió el enlace (?ref=…); se recuerda durante la visita. */
export function asesor(): string | undefined {
  try {
    const url = new URLSearchParams(location.search).get("ref");
    if (url && /^[a-z0-9-]{1,20}$/i.test(url)) sessionStorage.setItem("bv-ref", url.toLowerCase());
    return sessionStorage.getItem("bv-ref") ?? undefined;
  } catch {
    return undefined;
  }
}

/** Enlace directo a un departamento, con el código del asesor si lo hay. */
export function enlaceDepto(codigo: string) {
  const u = new URL("/", location.origin);
  u.searchParams.set("depto", codigo);
  const ref = asesor();
  if (ref) u.searchParams.set("ref", ref);
  return u.toString();
}
