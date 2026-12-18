"use client";
import { useState } from "react";
import type { Promo } from "@/lib/promo";

const NUEVA = (): Promo => ({ id: "", titulo: "", tituloEn: "", detalle: "", detalleEn: "", aplica: [], hasta: "", activa: true });

/** Promociones y beneficios que el showroom muestra en la lista y en las fichas. */
export default function Promos({ inicial, hoy, soloLectura }: { inicial: Promo[]; hoy: string; soloLectura: boolean }) {
  const [lista, setLista] = useState(inicial);
  const [codigos, setCodigos] = useState(inicial.map((p) => p.aplica.join(", ")));
  const [aviso, setAviso] = useState("");
  const [vencida, setVencida] = useState(false);
  const [sucio, setSucio] = useState(false);

  const editar = (i: number, cambio: Partial<Promo>) => { setLista((l) => l.map((p, j) => (j === i ? { ...p, ...cambio } : p))); setSucio(true); };
  const quitar = (i: number) => {
    if (!window.confirm(`¿Quitar «${lista[i].titulo || "sin título"}»?`)) return;
    setLista((l) => l.filter((_, j) => j !== i)); setCodigos((c) => c.filter((_, j) => j !== i)); setSucio(true);
  };

  async function guardar() {
    const promos = lista.map((p, i) => ({ ...p, aplica: codigos[i].split(/[\s,;]+/).filter(Boolean) }));
    const r = await fetch("/api/admin/promos", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ promos }) }).catch(() => null);
    if (r?.ok) { setLista(promos); setSucio(false); return setAviso("Promociones guardadas."); }
    if (r?.status === 401) setVencida(true);
    setAviso((await r?.json().catch(() => null))?.error ?? "No se pudo guardar.");
  }

  return (
    <>
      <p className="nota">Se muestran en la lista de departamentos y en cada ficha, solo si están activas y no vencidas.
        «Departamentos» vacío = aplica a todos; si no, escribe códigos separados por coma (por ejemplo 1203, 1204).</p>
      <p role="status">{aviso} {vencida && <a href="/admin" target="_blank">Volver a entrar (se abre aparte)</a>}</p>
      <fieldset disabled={soloLectura} className="sin-marco">
      <ul className="contactos">
        {lista.map((p, i) => (
          <li key={i} className="bloque promo">
            <label>Título<input value={p.titulo} maxLength={80} onChange={(e) => editar(i, { titulo: e.target.value })} placeholder="Ej.: Cuota inicial en 12 meses" /></label>
            <label>Título en inglés (opcional)<input value={p.tituloEn} maxLength={80} onChange={(e) => editar(i, { tituloEn: e.target.value })} /></label>
            <label>Detalle<textarea rows={2} value={p.detalle} maxLength={300} onChange={(e) => editar(i, { detalle: e.target.value })} /></label>
            <label>Detalle en inglés (opcional)<textarea rows={2} value={p.detalleEn} maxLength={300} onChange={(e) => editar(i, { detalleEn: e.target.value })} /></label>
            <div className="seguimiento">
              <label>Departamentos<input value={codigos[i]} onChange={(e) => { setCodigos((c) => c.map((x, j) => (j === i ? e.target.value : x))); setSucio(true); }} placeholder="Todos" /></label>
              <label>Válida hasta<input type="date" value={p.hasta} onChange={(e) => editar(i, { hasta: e.target.value })} /></label>
              <label className="marca"><input type="checkbox" checked={p.activa} onChange={(e) => editar(i, { activa: e.target.checked })} /> Activa</label>
              {p.hasta && p.hasta < hoy && <span className="nota">Vencida: no se muestra.</span>}
              <button onClick={() => quitar(i)}>Quitar</button>
            </div>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="nota">Aún no hay promociones.</p>}
      {soloLectura ? <p className="nota">Tu rol solo permite ver las promociones.</p> : (
      <div className="seguimiento">
        <button onClick={() => { setLista((l) => [...l, NUEVA()]); setCodigos((c) => [...c, ""]); setSucio(true); }}>Agregar promoción</button>
        <button onClick={guardar} disabled={!sucio}>Guardar cambios</button>
      </div>)}
      </fieldset>
    </>
  );
}
