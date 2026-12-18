"use client";
import { useEffect, useState } from "react";
import { fechaCorta } from "@/lib/fechas";
import type { Historia } from "@/lib/store";
import { ESTADOS, type Estado, type Unidad } from "@/lib/types";

type Vista = { errores: string[]; detalle: { codigo: string; campo: string; antes: string; despues: string }[]; iguales: number; unidades: number };

export default function Inventario({ soloLectura }: { soloLectura: boolean }) {
  const [unidades, setUnidades] = useState<Unidad[]>([]);
  const [vencida, setVencida] = useState(false);
  const [aviso, setAviso] = useState("");
  const [archivo, setArchivo] = useState<{ nombre: string; csv: string } | null>(null);
  const [vista, setVista] = useState<Vista | null>(null);
  const [historial, setHistorial] = useState<Historia[]>([]);
  const recargar = () => {
    fetch("/api/units").then((r) => r.json()).then(setUnidades).catch(() => {});
    fetch("/api/admin/inventario").then((r) => (r.ok ? r.json() : [])).then(setHistorial).catch(() => {});
  };
  useEffect(() => { fetch("/api/admin/inventario").then((r) => (r.ok ? r.json() : [])).then(setHistorial).catch(() => {}); }, []);

  async function elegirArchivo(f?: File) {
    setVista(null); setArchivo(null);
    if (!f) return;
    if (f.size > 200_000) return setAviso("El archivo es demasiado grande.");
    const csv = await f.text();
    setArchivo({ nombre: f.name, csv });
    const r = await fetch("/api/admin/inventario", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ csv }) }).catch(() => null);
    if (r?.status === 401) setVencida(true);
    const datos = await r?.json().catch(() => null);
    if (r?.ok) setVista(datos); else setAviso(datos?.error ?? "No se pudo revisar el archivo.");
  }
  async function aplicar() {
    if (!archivo) return;
    const r = await fetch("/api/admin/inventario", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ csv: archivo.csv, aplicar: true }) }).catch(() => null);
    const datos = await r?.json().catch(() => null);
    if (r?.ok && datos?.aplicado !== undefined) { setAviso(`Importado: ${datos.aplicado} departamento(s) actualizados.`); setArchivo(null); setVista(null); recargar(); }
    else setAviso(datos?.error ?? "No se pudo importar.");
  }

  useEffect(() => {
    fetch("/api/units").then((r) => r.json()).then(setUnidades).catch(() => setAviso("No se pudo cargar el inventario."));
  }, []);

  const editar = (codigo: string, cambio: Partial<Unidad>) =>
    setUnidades((l) => l.map((u) => (u.codigo === codigo ? { ...u, ...cambio } : u)));

  async function guardar(u: Unidad) {
    const r = await fetch("/api/units", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ codigo: u.codigo, estado: u.estado, precio: u.precio, premium: u.premium }),
    }).catch(() => null);
    if (r?.ok) { recargar(); return setAviso(`${u.codigo} guardado.`); }
    if (r?.status === 401) setVencida(true);
    const detalle = await r?.json().catch(() => null);
    setAviso(`${u.codigo}: ${detalle?.error ?? "no se pudo guardar."}`);
  }

  return (
    <>
      <p role="status">
        {aviso} {vencida && <a href="/admin" target="_blank">Volver a entrar (se abre aparte; luego guarda de nuevo aquí)</a>}
      </p>
      <section className="bloque">
        <h2>Excel (CSV)</h2>
        {soloLectura && <p className="nota">Tu rol solo permite ver el inventario.</p>}
        <p className="nota">Descarga el inventario, edítalo en Excel (estado, precio_usd y premium) y súbelo: antes de guardar verás qué cambiaría. Las demás columnas son de referencia.</p>
        <div className="seguimiento">
          <a href="/api/admin/inventario?formato=csv" download>Descargar CSV</a>
          {!soloLectura && <label>Importar CSV <input type="file" accept=".csv,text/csv" onChange={(e) => { elegirArchivo(e.target.files?.[0]); e.target.value = ""; }} /></label>}
        </div>
        {vista && (
          <div role="status">
            {vista.errores.length > 0 ? (
              <>
                <p><b>No se importó nada: corrige estas filas.</b></p>
                <ul>{vista.errores.slice(0, 15).map((e) => <li key={e}>{e}</li>)}{vista.errores.length > 15 && <li>…y {vista.errores.length - 15} más.</li>}</ul>
              </>
            ) : vista.unidades === 0 ? <p>{archivo?.nombre}: sin cambios ({vista.iguales} departamentos iguales).</p> : (
              <>
                <p><b>{archivo?.nombre}</b>: {vista.unidades} departamento(s) cambiarían, {vista.iguales} quedan igual.</p>
                <table className="barras"><tbody>{vista.detalle.map((d, i) => <tr key={i}><th scope="row">{d.codigo} · {d.campo}</th><td>{d.antes} → {d.despues}</td></tr>)}</tbody></table>
                <button onClick={aplicar}>Aplicar {vista.unidades} cambio(s)</button>
              </>
            )}
          </div>
        )}
      </section>
      <div className="tabla">
        <table>
          <thead><tr><th>Unidad</th><th>Área m²</th><th>Estado</th><th>Precio USD</th><th>Premium</th><th /></tr></thead>
          <tbody>
            {unidades.map((u) => (
              <tr key={u.codigo}>
                <td>{u.codigo}</td>
                <td>{u.area.toFixed(2)}</td>
                <td>
                  <select aria-label={`Estado ${u.codigo}`} value={u.estado} disabled={soloLectura} onChange={(e) => editar(u.codigo, { estado: e.target.value as Estado })}>
                    {ESTADOS.map((e) => <option key={e}>{e}</option>)}
                  </select>
                </td>
                <td>
                  <input aria-label={`Precio ${u.codigo}`} type="number" min="0" disabled={soloLectura} value={u.precio ?? ""}
                         onChange={(e) => editar(u.codigo, { precio: e.target.value === "" ? null : Number(e.target.value) })} />
                </td>
                <td>
                  <input aria-label={`Premium ${u.codigo}`} type="checkbox" disabled={soloLectura} checked={u.premium}
                         onChange={(e) => editar(u.codigo, { premium: e.target.checked })} />
                </td>
                <td>{!soloLectura && <button onClick={() => guardar(u)}>Guardar</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className="bloque">
        <h2>Últimos cambios</h2>
        {historial.length === 0 ? <p className="nota">Aún no hay cambios anotados.</p> : (
          <table className="barras"><tbody>
            {historial.map((h, i) => (
              <tr key={i}><th scope="row">{fechaCorta(h.fecha)} · {h.usuario}</th><td>{h.codigo} · {h.campo}: {String(h.antes ?? "—")} → {String(h.despues ?? "—")}</td></tr>
            ))}
          </tbody></table>
        )}
      </section>
    </>
  );
}
