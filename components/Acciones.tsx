"use client";
import { useEffect, useState } from "react";
import { enlaceDepto, useFavoritos } from "@/lib/favoritos";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import { registrar } from "@/lib/registro";

/** Corazón para guardar un departamento. */
export function Favorito({ idioma, codigo }: { idioma: Idioma; codigo: string }) {
  const t = T[idioma];
  const { favoritos, alternar } = useFavoritos();
  const marcado = favoritos.includes(codigo);
  const etiqueta = `${marcado ? t.quitarFavorito : t.favorito}: ${codigo}`;
  return (
    <button className="corazon" aria-pressed={marcado} aria-label={etiqueta} title={etiqueta}
            onClick={() => { if (alternar(codigo)) registrar(`favorito:${codigo}`, idioma); }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.7 7.7 3.7 4.5 7 4.5c2 0 3.7 1.1 5 3 1.3-1.9 3-3 5-3 3.3 0 5.3 3.2 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z" /></svg>
    </button>
  );
}

/** Compartir el enlace directo al departamento: hoja del sistema si existe; si no, copia el enlace. */
export function Compartir({ idioma, codigo, texto = false }: { idioma: Idioma; codigo: string; texto?: boolean }) {
  const t = T[idioma];
  const [copiado, setCopiado] = useState(false);
  useEffect(() => { if (!copiado) return; const id = setTimeout(() => setCopiado(false), 2200); return () => clearTimeout(id); }, [copiado]);

  async function compartir() {
    const url = enlaceDepto(codigo), mensaje = t.compartirTexto.replace("{codigo}", codigo);
    registrar(`compartir:${codigo}`, idioma);
    if (navigator.share) {
      await navigator.share({ title: PROYECTO.nombre, text: mensaje, url }).catch(() => {}); // cancelar la hoja no es un error
      return;
    }
    await navigator.clipboard?.writeText(`${mensaje} ${url}`).then(() => setCopiado(true)).catch(() => {});
  }
  return (
    <button className={texto ? "contorno compartir" : "compartir"} onClick={compartir} aria-label={`${t.compartir}: ${codigo}`} title={t.compartir}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4m0 0L8 8m4-4 4 4M5 12v7h14v-7" /></svg>
      {texto && t.compartir}
      <span role="status" className="copiado">{copiado ? t.enlaceCopiado : ""}</span>
    </button>
  );
}
