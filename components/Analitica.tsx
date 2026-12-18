"use client";
import { useEffect, useState } from "react";
import { T, type Idioma } from "@/lib/i18n";

// Google Analytics: apagado salvo que exista NEXT_PUBLIC_GA_ID, y no se carga nada hasta que el visitante acepte.
const ID = /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "") ? process.env.NEXT_PUBLIC_GA_ID! : null;
const CLAVE = "bv-analitica";

function cargar(id: string) {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer ?? [];
  window.gtag = function () { window.dataLayer!.push(arguments); }; // gtag.js espera `arguments`, no un arreglo
  window.gtag("js", new Date());
  window.gtag("config", id);
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${id}`;
  document.head.append(s);
}

export default function Analitica({ idioma }: { idioma: Idioma }) {
  const t = T[idioma];
  const [preguntar, setPreguntar] = useState(false);
  useEffect(() => {
    if (!ID) return;
    const antes = localStorage.getItem(CLAVE);
    if (antes === "si") cargar(ID); else if (antes !== "no") setPreguntar(true);
  }, []);
  if (!preguntar) return null;
  const responder = (si: boolean) => { localStorage.setItem(CLAVE, si ? "si" : "no"); setPreguntar(false); if (si) cargar(ID!); };
  return (
    <aside className="consentimiento" aria-label="Google Analytics">
      <p>{t.gaTexto}</p>
      <button onClick={() => responder(false)}>{t.gaNo}</button>
      <button onClick={() => responder(true)}>{t.gaSi}</button>
    </aside>
  );
}
