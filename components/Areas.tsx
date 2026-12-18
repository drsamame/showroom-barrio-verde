"use client";
import { useState, type KeyboardEvent } from "react";
import { AREAS } from "@/lib/entorno";
import { T, type Idioma } from "@/lib/i18n";
import { ESCENAS } from "./Recorrido";
import Sello from "./Sello";

const FOTOS = AREAS.flatMap((area) => area.fotos.map((foto) => ({ area, foto })));

/** Áreas sociales: la foto a pantalla completa, con la composición de la portada, y las miniaturas para recorrerlas. */
export default function Areas({ idioma, recorrer }: { idioma: Idioma; recorrer: (escena: string) => void }) {
  const t = T[idioma];
  const [n, setN] = useState(0);
  const { area, foto } = FOTOS[n];
  const pasar = (d: number) => setN((i) => (i + d + FOTOS.length) % FOTOS.length);
  const teclas = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") pasar(-1);
    if (e.key === "ArrowRight") pasar(1);
  };
  // El 360° es de nuestro modelo, no de estos renders; solo se ofrece donde existe esa vista.
  const vista360 = ESCENAS.some((e) => e.id === area.id) ? area.id : undefined;

  return (
    <section className="areas" onKeyDown={teclas}>
      <div className="areas-foto">
        <img key={foto} src={foto} alt={area[idioma]} referrerPolicy="no-referrer" />
        <button className="paso antes" onClick={() => pasar(-1)} aria-label={t.anterior}>‹</button>
        <button className="paso despues" onClick={() => pasar(1)} aria-label={t.siguiente}>›</button>
      </div>

      <div className="nombre">
        <p className="rotulo">{t.areas}</p>
        <h1 aria-live="polite">{area[idioma]}</h1>
        {vista360 && (
          <button className="accion" onClick={() => recorrer(vista360)}><Sello icono="play" /><span>{t.recorrer}</span></button>
        )}
      </div>

      <div className="pie">
        <div className="miniaturas">
          {FOTOS.map((f, i) => (
            <button key={f.foto} aria-current={i === n} aria-label={`${f.area[idioma]} ${i + 1}`} onClick={() => setN(i)}>
              <img src={f.foto} alt="" loading="lazy" referrerPolicy="no-referrer" />
            </button>
          ))}
        </div>
        <p className="fuente">{t.imagenes}</p>
      </div>
    </section>
  );
}
