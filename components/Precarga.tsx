"use client";
import { useEffect, useRef, useState } from "react";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import { ruta } from "@/lib/ruta";

const SALTAR_TRAS = 12000; // ms tras los que, si aún baja, se ofrece entrar igual (lo que falte sigue bajando)
const DESVANECE = 700;     // ms que dura la pantalla en irse (globals.css)

/** Pantalla de carga: tapa todo mientras `progreso` (0 a 1) sube y se retira con fundido cuando `lista` es verdadero.
 *  `alIrse` avisa cuando ya no tapa nada. Con `saltar`, el visitante puede entrar sin esperar. */
export default function Precarga({ idioma, progreso, lista, saltar, alSaltar, alIrse }: {
  idioma: Idioma; progreso: number; lista: boolean; saltar: boolean; alSaltar: () => void; alIrse: () => void;
}) {
  const t = T[idioma];
  const [tarda, setTarda] = useState(false);
  const [yendose, setYendose] = useState(false);
  // La barra nunca retrocede, aunque el total cambie mientras se descubren archivos.
  const maximo = useRef(0);
  maximo.current = Math.max(maximo.current, lista ? 1 : progreso);
  const pct = Math.round(maximo.current * 100);

  useEffect(() => {
    const espera = setTimeout(() => setTarda(true), SALTAR_TRAS);
    return () => clearTimeout(espera);
  }, []);
  useEffect(() => {
    if (!lista) return;
    setYendose(true);
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fin = setTimeout(alIrse, sinMovimiento ? 0 : DESVANECE);
    return () => clearTimeout(fin);
  }, [lista, alIrse]);

  return (
    <div className={["precarga", yendose && "yendose"].filter(Boolean).join(" ")} role="status" aria-live="polite" aria-busy={!lista}>
      <div className="precarga-centro">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ruta("/logo-barrio-verde-2.svg")} alt={PROYECTO.nombre} width={172} height={68} />
        <div className="precarga-barra" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t.precargando}>
          <i style={{ transform: `scaleX(${maximo.current})` }} />
        </div>
        <p className="precarga-texto"><span>{t.precargando}</span><b>{pct}%</b></p>
      </div>
      {tarda && saltar && !lista && <button className="precarga-saltar" onClick={alSaltar}>{t.precargaEntrar}</button>}
    </div>
  );
}
