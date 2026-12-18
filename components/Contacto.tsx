"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { asesor, useFavoritos } from "@/lib/favoritos";
import { enlaceWhatsApp, PROYECTO, T, type Idioma } from "@/lib/i18n";
import { registrar, visita as idVisita } from "@/lib/registro";
import type { Unidad } from "@/lib/types";
import { GloboWhatsApp } from "./WhatsApp";
import { ESTATICO, ruta } from "@/lib/ruta";

const HORAS = ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
/** Fecha de hoy (o dentro de n días) en formato AAAA-MM-DD, la hora local del visitante. */
const hoy = (dias = 0) => { const d = new Date(Date.now() + dias * 86_400_000); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10); };

/** Formulario de contacto propio: lo enviado llega al panel (/admin → Contactos). */
export default function Contacto({ idioma, unidades, unidad, cerrar }: {
  idioma: Idioma; unidades: Unidad[]; unidad: string | null; cerrar: () => void;
}) {
  const t = T[idioma];
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialogo.current?.open) dialogo.current?.showModal(); }, []);
  const { favoritos } = useFavoritos();
  const [visita, setVisita] = useState(false);
  const [estado, setEstado] = useState<"" | "enviando" | "listo" | "datos" | "limite" | "fallo">("");

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = Object.fromEntries(new FormData(e.currentTarget));
    setEstado("enviando");
    const r = await fetch("/api/contacto", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...datos, acepto: datos.acepto === "on", idioma, ref: asesor(), visita: idVisita(), favoritos: favoritos.filter((c) => unidades.some((u) => u.codigo === c)),
        cita: visita && datos.dia && datos.hora ? `${datos.dia} ${datos.hora}` : "",
      }),
    }).catch(() => null);
    if (r?.ok) { setEstado("listo"); registrar("envio:contacto", idioma); return; }
    setEstado(r?.status === 400 ? "datos" : r?.status === 429 ? "limite" : "fallo");
  }

  const aviso = { datos: t.formDatos, limite: t.formLimite, fallo: t.formFallo };

  return (
    <dialog ref={dialogo} className="contacto" aria-labelledby="contacto-titulo" onClose={cerrar}
            onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="contacto-caja">
        <aside className="contacto-lado">
          <img src={ruta("/exterior/vista-b-dia.webp")} alt="" loading="lazy" />
          <div className="contacto-texto">
            <p>{PROYECTO.nombre}</p>
            <h2>{t.conversemos}</h2>
          </div>
          <div className="contacto-vias">
            <a className="wa" target="_blank" rel="noreferrer" href={enlaceWhatsApp(unidad ? t.mensaje.replace("{codigo}", unidad) : t.consulta)}>
              <GloboWhatsApp />{t.contactarPor}<span aria-hidden="true">→</span>
            </a>
            <a href={`tel:${PROYECTO.telefono.replace(/ /g, "")}`}>{PROYECTO.telefono}</a>
            <a href={`mailto:${PROYECTO.correo}`}>{PROYECTO.correo}</a>
            <a href={`${PROYECTO.web}#cotizar`} target="_blank" rel="noreferrer">{t.abrirWeb} ↗</a>
          </div>
        </aside>
        <div className="formulario">
          <button className="menu-cerrar" onClick={cerrar} aria-label={t.cerrar} title={t.cerrar}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
          <p className="eyebrow">{t.contacto}</p>
          <h3 id="contacto-titulo">{t.cotizar}</h3>
          {ESTATICO ? (
            <p className="gracias" role="status">{t.demoSinForm}</p>
          ) : estado === "listo" ? (
            <p className="gracias" role="status">{t.formGracias}</p>
          ) : (
            <form onSubmit={enviar}>
              <p className="explica">{t.formIntro}</p>
              <label>{t.formNombre}<input name="nombre" required minLength={2} maxLength={80} autoComplete="name" /></label>
              <div className="fila">
                <label>{t.formCelular}<input name="celular" type="tel" required maxLength={20} pattern="\+?[\d ()\-]{6,20}" autoComplete="tel" placeholder="+51 987 654 321" /></label>
                <label>{t.formCorreo}<input name="correo" type="email" maxLength={120} autoComplete="email" placeholder="nombre@correo.com" /></label>
              </div>
              <label>{t.formDepto}
                <select name="unidad" defaultValue={unidades.some((u) => u.codigo === unidad && u.estado !== "vendido") ? unidad! : ""}>
                  <option value="">{t.formSinDepto}</option>
                  {unidades.filter((u) => u.estado !== "vendido").map((u) => (
                    <option key={u.codigo} value={u.codigo}>{u.codigo} · {u.area.toFixed(2)} m²</option>
                  ))}
                </select>
              </label>
              <label className="acepto"><input type="checkbox" checked={visita} onChange={(e) => setVisita(e.target.checked)} />{t.formVisita}</label>
              {visita && (
                <div className="fila">
                  <label>{t.formDia}<input name="dia" type="date" required min={hoy()} max={hoy(120)} /></label>
                  <label>{t.formHora}
                    <select name="hora" defaultValue="11:00">{HORAS.map((h) => <option key={h}>{h}</option>)}</select>
                  </label>
                </div>
              )}
              {favoritos.length > 0 && <p className="nota-form">{t.favoritos}: {favoritos.join(", ")}</p>}
              <label>{t.formMensaje}<textarea name="mensaje" rows={2} maxLength={600} /></label>
              <input className="trampa" name="web" tabIndex={-1} autoComplete="off" aria-hidden="true" />
              <label className="acepto"><input type="checkbox" name="acepto" required />{t.formAcepto}</label>
              <p className="fallo" role="alert">{estado in aviso && aviso[estado as keyof typeof aviso]}</p>
              <p className="ayuda">{t.formAyuda}</p>
              <button className="enviar" disabled={estado === "enviando"}>
                {estado === "enviando" ? `${t.formEnviando}…` : t.formEnviar}<span aria-hidden="true">→</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </dialog>
  );
}
