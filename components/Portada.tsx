"use client";
import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import PantallaCompleta from "./PantallaCompleta";
import { ruta } from "@/lib/ruta";

const LIMITE = 2400; // respaldo por si el navegador no avisa que la veladura terminó de irse
const ESPERA_MAXIMA = 6000; // si el panorama tarda más que esto, se levanta la veladura igual
const OSCURO = 800; // ms entre el play y el negro total, cuando el panorama vuelve a mirar al edificio
const PAUSA = 250; // ms en negro antes de que la veladura se vaya

/** Portada: el mismo panorama 360 que se abre tras el play, bajo una veladura negra y difuminada. Al pulsar play la
 *  veladura se va y aparecen los controles; así no hay pantalla de carga entre una cosa y la otra. */
export default function Portada({ idioma, idiomas, panoramaListo, alEncuadrar, alRevelar, alAbrir }: {
  idioma: Idioma; idiomas: ReactNode; panoramaListo: boolean; alEncuadrar: () => void; alRevelar: () => void; alAbrir: () => void;
}) {
  const t = T[idioma];
  const quieto = useReducedMotion();
  const [abriendo, setAbriendo] = useState(false);
  const [oscuro, setOscuro] = useState(false);
  const [levantando, setLevantando] = useState(false);

  // Al pulsar play todo se oscurece (espera a que el panorama esté dibujado; si tarda demasiado, sigue igual); ya a
  // oscuras, el panorama vuelve a mirar al edificio y recién entonces la veladura se va.
  useEffect(() => {
    if (!abriendo || oscuro) return;
    const espera = setTimeout(() => setOscuro(true), panoramaListo ? OSCURO : ESPERA_MAXIMA);
    return () => clearTimeout(espera);
  }, [abriendo, oscuro, panoramaListo]);
  useEffect(() => {
    if (!oscuro) return;
    alEncuadrar();
    const pausa = setTimeout(() => setLevantando(true), PAUSA);
    return () => clearTimeout(pausa);
  }, [oscuro, alEncuadrar]);

  // Mientras la veladura se va, los controles del exterior empiezan a aparecer; al terminar, la portada se retira.
  useEffect(() => {
    if (!levantando) return;
    alRevelar();
    const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fin = setTimeout(alAbrir, sinMovimiento ? 0 : LIMITE);
    return () => clearTimeout(fin);
  }, [levantando, alRevelar, alAbrir]);

  return (
    <main className={["intro", abriendo && "abriendo", levantando && "levantando"].filter(Boolean).join(" ")}>
      <div className="veladura"
           onTransitionEnd={(e) => { if (e.target === e.currentTarget && e.propertyName === "opacity" && levantando) alAbrir(); }} />
      <div className="negro" />
      <div className="escena">
        <button className="entrar" aria-label={t.entrar} title={t.entrar} disabled={abriendo} onClick={() => setAbriendo(true)}>
          <span className="disco"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5 19 12 8 18.5Z" /></svg></span>
        </button>
      </div>

      {/* Entra con fundido subiendo desde abajo; al pulsar play se va igual que el resto del texto. */}
      <motion.header className="cabecera" style={{ pointerEvents: abriendo ? "none" : undefined }} initial={quieto ? false : { opacity: 0, y: 24 }}
                     animate={abriendo ? { opacity: 0, y: 14 } : { opacity: 1, y: 0 }}
                     transition={abriendo ? { duration: 0.5 } : { duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: 1.4 }}>
        <a className="ciudad" href={PROYECTO.mapa} target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.5s-6.5-6.1-6.5-11.3a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11.3-6.5 11.3Z" /><circle cx="12" cy="10" r="2.4" /></svg>
          <span className="lugar"><b>{t.esquina}</b><i>{t.distrito}</i></span>
        </a>
        <div className="controles">
          {idiomas}
          <PantallaCompleta idioma={idioma} />
        </div>
      </motion.header>

      <div className="nombre">
        <h1><img src={ruta("/logo-barrio-verde-2.svg")} alt={PROYECTO.nombre} width={172} height={68} /></h1>
        <p className="lema">{t.lema}</p>
      </div>
    </main>
  );
}
