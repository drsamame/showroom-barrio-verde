"use client";
import { useEffect, useRef } from "react";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import { SOLO_EXTERIOR } from "@/lib/config";
import { ruta } from "@/lib/ruta";

export type Seccion = "exterior" | "areas" | "lista" | "ubicacion";

const ICONOS: Record<string, string> = {
  exterior: "M6 21V5l6-2.5L18 5v16M4 21h16M9.500 9h1M13.500 9h1M9.500 13h1M13.500 13h1M10.500 21v-4h3v4",
  areas: "M12 21v-8M12 13c-4 0-6-3-6-7 4 0 6 3 6 7ZM12 15c3 0 5-2.500 5-6-3.500 0-5 2.500-5 6Z",
  lista: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  ubicacion: "M12 21s-6.500-6-6.500-11a6.500 6.500 0 0 1 13 0c0 5-6.500 11-6.500 11ZM12 12.300a2.300 2.300 0 1 0 0-4.600 2.300 2.300 0 0 0 0 4.600Z",
  contacto: "M4 5h16v11H9l-5 4V5Z",
  intro: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM10 8.500v7l6-3.500-6-3.500Z",
  brochure: "M7 3h7l4 4v14H7V3ZM14 3v4h4M10 12h5M10 16h5",
};

/** El icono de cada entrada del menú, en trazo fino como el resto de la interfaz. */
function IconoMenu({ id }: { id: string }) {
  return <svg className="menu-icono" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONOS[id]} /></svg>;
}

/** Menú lateral: las secciones con su icono y, al pie, el logo y la ubicación. Es un <dialog>: atrapa el foco y Escape lo cierra. */
export default function Menu({ idioma, abierto, actual, cerrar, ir, contactar, verIntro }: {
  idioma: Idioma; abierto: boolean; actual: Seccion;
  cerrar: () => void; ir: (s: Seccion) => void; contactar: () => void; verIntro: () => void;
}) {
  const t = T[idioma];
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    if (abierto) {
      d.classList.remove("cerrando");
      if (!d.open) d.showModal();
      return;
    }
    if (!d.open) return;
    // Al cerrar, primero corre la animación de salida y luego se cierra el <dialog>.
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { d.close(); return; }
    d.classList.add("cerrando");
    const fin = () => { d.classList.remove("cerrando"); d.close(); };
    d.addEventListener("animationend", fin, { once: true });
    return () => d.removeEventListener("animationend", fin);
  }, [abierto]);

  const secciones = (SOLO_EXTERIOR ? ["exterior", "ubicacion"] as const : ["exterior", "areas", "lista", "ubicacion"] as const).map((s) => (
    { id: s as string, texto: s === "lista" ? t.unidades : t[s], actual: actual === s, accion: () => ir(s) }
  ));
  // Principales: las secciones y Contacto. Secundarias, más discretas: la intro y el brochure.
  const principales = [...secciones, { id: "contacto", texto: t.contacto, actual: false, accion: contactar }];

  return (
    <dialog ref={dialogo} className="menu" aria-label={t.menu} onClose={cerrar}
            onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="menu-caja">
        <div className="menu-alto">
          <button className="menu-cerrar" onClick={cerrar} aria-label={t.cerrar} title={t.cerrar}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <ul className="menu-lista">
          {principales.map((e) => (
            <li key={e.id}>
              <button aria-current={e.actual || undefined} onClick={e.accion}><IconoMenu id={e.id} />{e.texto}</button>
            </li>
          ))}
        </ul>
        <ul className="menu-lista menu-secundaria">
          <li><button onClick={verIntro}><IconoMenu id="intro" />{t.verIntro}</button></li>
          <li>
            <a href={PROYECTO.brochure} target="_blank" rel="noreferrer" onClick={cerrar}>
              <IconoMenu id="brochure" />{t.brochure}<i aria-hidden="true">↗</i>
            </a>
          </li>
        </ul>
        <img className="menu-logo-pie" src={ruta("/logo-barrio-verde-2.svg")} alt={PROYECTO.nombre} width={172} height={68} />
        <p className="menu-lugar menu-pie-lugar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONOS.ubicacion} /></svg>
          {t.lugar}
        </p>
      </div>
    </dialog>
  );
}
