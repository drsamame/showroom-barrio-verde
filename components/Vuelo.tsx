"use client";
import { useEffect, useRef, useState } from "react";
import { ruta } from "@/lib/ruta";

const RITMO = 1;     // el video ya viene con su ritmo: dura unos 5 s
const FUNDIDO = 900; // lo que tarda el video en aparecer y en desvanecerse (globals.css)

/** Video de entrada: aparece desde la portada ya oscurecida y empieza a desvanecerse en sus últimos 0,9 s, mientras aún se mueve,
 *  para que se funda con la Vista B (la esquina) sin quedarse quieto ni esperar a terminar. */
export default function Vuelo({ saltar, alCubrir, alTerminar }: {
  saltar: string; alCubrir: () => void; alTerminar: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [andando, setAndando] = useState(false); // ya muestra cuadros: recién ahí se deja ver
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return alTerminar();
    // Si el navegador no deja reproducir o el video no avanza, se pasa directo al exterior.
    video.current?.play().catch((e: Error) => { if (e.name !== "AbortError") setSaliendo(true); });
    const limite = setTimeout(() => setSaliendo(true), 9000);
    return () => clearTimeout(limite);
  }, [alTerminar]);

  // Con el video ya visible, debajo se cambia la portada por el exterior.
  useEffect(() => {
    if (!andando) return;
    const fin = setTimeout(alCubrir, FUNDIDO);
    return () => clearTimeout(fin);
  }, [andando, alCubrir]);

  useEffect(() => {
    if (!saliendo) return;
    alCubrir(); // por si se salta antes de que termine de aparecer
    const fin = setTimeout(alTerminar, FUNDIDO);
    return () => clearTimeout(fin);
  }, [saliendo, alCubrir, alTerminar]);

  return (
    <div className={["vuelo", andando && "andando", saliendo && "saliendo"].filter(Boolean).join(" ")}>
      <div className="escenario">
        <video ref={video} src={ruta("/exterior/entrada.mp4")} muted playsInline preload="auto" aria-hidden="true"
               onPlaying={(e) => { e.currentTarget.playbackRate = RITMO; setAndando(true); }} onTimeUpdate={(e) => { const v = e.currentTarget; if (v.duration && v.duration - v.currentTime <= FUNDIDO / 1000) setSaliendo(true); }} onEnded={() => setSaliendo(true)} onError={() => setSaliendo(true)} />
      </div>
      <button onClick={() => setSaliendo(true)}>{saltar}</button>
    </div>
  );
}
