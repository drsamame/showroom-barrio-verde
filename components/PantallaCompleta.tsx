"use client";
import { useEffect, useState } from "react";
import { T, type Idioma } from "@/lib/i18n";

/** Botón redondo de pantalla completa, el mismo en la portada y en la barra. */
export default function PantallaCompleta({ idioma }: { idioma: Idioma }) {
  const t = T[idioma];
  const [completa, setCompleta] = useState<boolean | null>(null); // null: el navegador no lo permite (iPhone)

  useEffect(() => {
    if (!document.fullscreenEnabled) return;
    const leer = () => setCompleta(Boolean(document.fullscreenElement));
    leer();
    document.addEventListener("fullscreenchange", leer);
    return () => document.removeEventListener("fullscreenchange", leer);
  }, []);

  if (completa === null) return null;
  const rotulo = completa ? t.salirPantalla : t.pantalla;
  const alternar = () => {
    const pedido = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    pedido.catch(() => {}); // Si el navegador lo rechaza, la pantalla sigue igual.
  };

  return (
    <button className="pantalla" aria-label={rotulo} title={rotulo} onClick={alternar}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d={completa ? "M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" : "M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"} />
      </svg>
    </button>
  );
}
