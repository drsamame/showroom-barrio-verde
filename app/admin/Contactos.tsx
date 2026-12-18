"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ETAPAS, NOMBRE_ETAPA, type Contacto, type Etapa } from "@/lib/etapas";
import { fechaCorta } from "@/lib/fechas";

/** Número para wa.me: a los celulares peruanos de 9 cifras se les antepone el 51. */
const numeroWa = (celular: string) => {
  const n = celular.replace(/\D/g, "");
  return n.length === 9 && n.startsWith("9") ? `51${n}` : n;
};

/** «mar 15 dic, 11:00» a partir de "2026-12-15 11:00". */
const fechaCita = (c: string) =>
  `${new Intl.DateTimeFormat("es-PE", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${c.slice(0, 10)}T00:00:00Z`))}, ${c.slice(11)}`;

export default function Contactos({ inicial, crmActivo, editar: puedeEditar, borrar: puedeBorrar }: { inicial: Contacto[]; crmActivo: boolean; editar: boolean; borrar: boolean }) {
  const router = useRouter(); // refresh(): actualiza el número de «nuevos» de la pestaña
  const [lista, setLista] = useState(inicial);
  const [filtro, setFiltro] = useState<Etapa | "">("");
  const [aviso, setAviso] = useState("");
  const [vencida, setVencida] = useState(false);

  const editar = (id: string, cambio: Partial<Contacto>) => setLista((l) => l.map((c) => (c.id === id ? { ...c, ...cambio } : c)));

  async function enviar(method: "PATCH" | "DELETE" | "POST", body: object) {
    const r = await fetch("/api/admin/contactos", { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    if (r?.ok) return true;
    if (r?.status === 401) setVencida(true);
    const detalle = await r?.json().catch(() => null);
    setAviso(detalle?.error ?? "No se pudo guardar.");
    return false;
  }
  const guardar = async (c: Contacto) => {
    if (await enviar("PATCH", { id: c.id, etapa: c.etapa, notas: c.notas })) { setAviso(`${c.nombre}: guardado.`); router.refresh(); }
  };
  const reenviar = async (c: Contacto) => {
    const ok = await enviar("POST", { id: c.id });
    setAviso(ok ? `${c.nombre}: enviado al CRM.` : aviso || `${c.nombre}: el CRM no lo aceptó.`);
    router.refresh();
    if (ok) editar(c.id, { crm: { estado: "enviado", intentos: (c.crm?.intentos ?? 0) + 1, fecha: new Date().toISOString() } });
  };
  const borrar = async (c: Contacto) => {
    if (!window.confirm(`¿Borrar a ${c.nombre}? No se puede deshacer.`)) return;
    if (await enviar("DELETE", { id: c.id })) { setLista((l) => l.filter((x) => x.id !== c.id)); setAviso(`${c.nombre}: borrado.`); router.refresh(); }
  };

  const visibles = lista.filter((c) => !filtro || c.etapa === filtro);

  return (
    <>
      <div className="periodo" role="group" aria-label="Filtrar por etapa">
        {(["", ...ETAPAS] as const).map((e) => (
          <button key={e} aria-pressed={filtro === e} onClick={() => setFiltro(e)}>
            {e ? NOMBRE_ETAPA[e] : "Todos"} {lista.filter((c) => !e || c.etapa === e).length}
          </button>
        ))}
      </div>
      {!puedeEditar && <p className="nota">Tu rol solo permite ver los contactos.</p>}
      <p role="status">{aviso} {vencida && <a href="/admin" target="_blank">Volver a entrar (se abre aparte)</a>}</p>
      {visibles.length === 0 && <p className="nota">{lista.length ? "Nadie en esta etapa." : "Aún no llega ningún contacto desde el showroom."}</p>}
      <ul className="contactos">
        {visibles.map((c) => (
          <li key={c.id} className="bloque">
            <header>
              <h2>{c.nombre}</h2>
              <span className="nota">{fechaCorta(c.fecha)}{c.unidad && ` · Depto ${c.unidad}`}{c.idioma === "en" && " · en inglés"}</span>
            </header>
            <p className="vias">
              <a href={`tel:${c.celular.replace(/[^\d+]/g, "")}`}>{c.celular}</a>
              <a href={`https://wa.me/${numeroWa(c.celular)}`} target="_blank" rel="noreferrer">WhatsApp ↗</a>
              {c.correo && <a href={`mailto:${c.correo}`}>{c.correo}</a>}
            </p>
            {c.cita && <p className="cita-admin">Visita pedida: <b>{fechaCita(c.cita)}</b></p>}
            {c.mensaje && <p>{c.mensaje}</p>}
            {c.aviso && c.aviso.length > 0 && <p className="nota">Aviso al equipo: {c.aviso.map((a) => `${a.canal === "correo" ? "correo" : "Telegram"} ${a.ok ? "enviado" : "falló"}`).join(" · ")}</p>}
            {crmActivo && <p className="nota">CRM: {!c.crm ? "sin enviar" : c.crm.estado === "enviado" ? "enviado" : `falló (${c.crm.error})`}</p>}
            {(c.favoritos?.length || c.ref) && (
              <p className="nota">{c.favoritos?.length ? `Favoritos: ${c.favoritos.join(", ")}` : ""}{c.favoritos?.length && c.ref ? " · " : ""}{c.ref ? `Asesor: ${c.ref}` : ""}</p>
            )}
            <div className="seguimiento">
              <select aria-label={`Etapa de ${c.nombre}`} value={c.etapa} disabled={!puedeEditar} onChange={(e) => editar(c.id, { etapa: e.target.value as Etapa })}>
                {ETAPAS.map((e) => <option key={e} value={e}>{NOMBRE_ETAPA[e]}</option>)}
              </select>
              <textarea aria-label={`Notas de ${c.nombre}`} placeholder="Notas de seguimiento" rows={2} maxLength={2000}
                        value={c.notas} readOnly={!puedeEditar} onChange={(e) => editar(c.id, { notas: e.target.value })} />
              {puedeEditar && <button onClick={() => guardar(c)}>Guardar</button>}
              {crmActivo && <button onClick={() => reenviar(c)}>{c.crm?.estado === "enviado" ? "Reenviar al CRM" : "Enviar al CRM"}</button>}
              {puedeBorrar && <button onClick={() => borrar(c)}>Borrar</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
