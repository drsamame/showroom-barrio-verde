"use client";
import { useEffect, useRef, useState } from "react";
import { activos, ALTURAS, coincide, SIN_MAS, type Mas } from "@/lib/filtros";
import { T, type Idioma } from "@/lib/i18n";
import type { Unidad } from "@/lib/types";

type Props = {
  idioma: Idioma; unidades: Unidad[]; filtro: number; filtrar: (d: number) => void; mas: Mas; cambiarMas: (m: Mas) => void; sinAltura?: boolean;
};

/** Un solo botón que abre los filtros específicos en una ventana. */
export default function Filtros(props: Props) {
  const t = T[props.idioma];
  const [abierto, setAbierto] = useState(false);
  const n = activos(props.mas);
  return (
    <>
      <button className="mas-filtros" aria-haspopup="dialog" onClick={() => setAbierto(true)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></svg>
        {t.masFiltros}
        {n > 0 && <b>{n}</b>}
      </button>
      {abierto && <Ventana {...props} cerrar={() => setAbierto(false)} />}
    </>
  );
}

function Ventana({ idioma, unidades, filtro, filtrar, mas, cambiarMas, sinAltura, cerrar }: Props & { cerrar: () => void }) {
  const t = T[idioma];
  const dialogo = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!dialogo.current?.open) dialogo.current?.showModal(); }, []);
  const total = unidades.filter((u) => u.estado === "disponible" && coincide(u, filtro, mas)).length;

  return (
    <dialog ref={dialogo} className="filtros" aria-labelledby="filtros-titulo" onClose={cerrar}
            onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div className="filtros-caja">
        <header>
          <h2 id="filtros-titulo">{t.masFiltros}</h2>
          <button className="menu-cerrar" onClick={cerrar} aria-label={t.cerrar} title={t.cerrar}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </header>
        {!sinAltura && <div className="filtro" role="group" aria-label={t.altura}>
          <span>{t.altura}</span>
          {(["todos", "bajos", "medios", "altos"] as const).map((a) => (
            <button key={a} aria-pressed={mas.altura === a} onClick={() => cambiarMas({ ...mas, altura: a })}>
              {t[a]}{a !== "todos" && <small>{ALTURAS[a].join("–")}</small>}
            </button>
          ))}
        </div>}
        <div className="filtro" role="group" aria-label={t.frente}>
          <span>{t.frente}</span>
          {(["", "Mendiburu", "Tovar"] as const).map((f) => (
            <button key={f} aria-pressed={mas.frente === f} onClick={() => cambiarMas({ ...mas, frente: f })}>{f || t.todos}</button>
          ))}
        </div>
        <label className="solo">
          <input type="checkbox" checked={mas.libres} onChange={(e) => cambiarMas({ ...mas, libres: e.target.checked })} />
          {t.soloDisponibles}
        </label>
        <label className="solo">
          <input type="checkbox" checked={mas.duplex} onChange={(e) => cambiarMas({ ...mas, duplex: e.target.checked })} />
          {t.soloDuplex}
        </label>
        <footer>
          <button className="limpiar" disabled={!activos(mas) && !filtro} onClick={() => { cambiarMas(SIN_MAS); filtrar(0); }}>{t.limpiar}</button>
          <button className="ver" onClick={cerrar} aria-live="polite">{t.ver} · {total} {total === 1 ? t.estados.disponible : t.disponibles}</button>
        </footer>
      </div>
    </dialog>
  );
}
