"use client";
import { useEffect, useRef, useState } from "react";
import geometria from "@/data/geometria.json";
import { T, type Idioma } from "@/lib/i18n";
import type { Unidad } from "@/lib/types";
import { entrada } from "./Recorrido";
import { FOTOS } from "./VistaPrevia";
import WhatsApp from "./WhatsApp";
import { ruta } from "@/lib/ruta";

const zonas = geometria.zonas as Record<string, string>;
const caja = (u: Unidad) => {
  const p = zonas[u.posicion].split(" ").map((s) => s.split(",").map(Number));
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  return { cx: (Math.min(...xs) + Math.max(...xs)) / 2, cy: (Math.min(...ys) + Math.max(...ys)) / 2,
           w: Math.max(...xs) - Math.min(...xs) + 40, h: Math.max(...ys) - Math.min(...ys) + 40 };
};

/** La opción de partida para el segundo: otro tipo de departamento, de preferencia premium. */
export const rival = (unidades: Unidad[], u: Unidad) =>
  unidades.find((x) => x.tipo !== u.tipo && x.premium) ?? unidades.find((x) => x.tipo !== u.tipo) ?? u;

/** Dos departamentos lado a lado: sus plantas (a la misma escala) o sus fotos, y sus datos fila por fila. */
export default function Comparar({ idioma, unidades, inicial, cerrar, abrir, recorrer, compararAmbientes }: {
  idioma: Idioma; unidades: Unidad[]; inicial: [string, string]; cerrar: () => void;
  abrir: (u: Unidad) => void; recorrer: (escena: string) => void; compararAmbientes: () => void;
}) {
  const t = T[idioma];
  const dialogo = useRef<HTMLDialogElement>(null);
  const [codigos, setCodigos] = useState(inicial);
  const [vista, setVista] = useState(-1); // -1: plano; 0 en adelante: la foto de ese ambiente
  const salir = useRef<HTMLButtonElement>(null);
  // El foco va a «Cerrar»; si no, cae en la tira de vistas, que en pantallas angostas se desliza.
  useEffect(() => { dialogo.current?.showModal(); salir.current?.focus(); }, []);
  const par = codigos.map((c) => unidades.find((u) => u.codigo === c)!);
  const clave = [...codigos].sort().join("-");
  useEffect(() => {
    // Qué parejas se comparan es dato de venta; si falla el registro, no pasa nada.
    fetch("/api/visit", { method: "POST", body: JSON.stringify({ vista: `comparar:${clave}` }) }).catch(() => {});
  }, [clave]);

  const cajas = par.map(caja);
  const ancho = Math.max(...cajas.map((c) => c.w)), alto = Math.max(...cajas.map((c) => c.h));
  const hayFotos = par.some((u) => u.tipo === "X03");
  const foto = hayFotos ? FOTOS[vista] : undefined;
  const pisos = (u: Unidad) => (u.duplex && u.posicion === "04" ? `${u.piso} ${t.y} ${u.piso + 1}` : String(u.piso));
  const otro = (i: number) => par[1 - i];
  const filas: [string, (u: Unidad, i: number) => React.ReactNode][] = [
    [t.estado, (u) => <i data-estado={u.estado}>{t.estados[u.estado]}</i>],
    [t.area, (u, i) => <>{u.area.toFixed(2)} m²{u.area - otro(i).area > 0.005 && <em>+{(u.area - otro(i).area).toFixed(2)}</em>}</>],
    [t.dormitorios, (u) => u.dormitorios ?? t.porConfirmar],
    [t.piso, pisos],
    [t.tipo, (u) => (u.duplex ? t.duplex : t.flat)],
    [t.azoteaCorta, (u) => (u.azotea ? t.si : "—")],
    [t.precio, (u) => (u.precio === null ? t.consultar : `USD ${u.precio.toLocaleString("es-PE")}`)],
  ];

  return (
    <dialog ref={dialogo} className="comparar" onClose={cerrar} aria-label={t.comparar}>
      <header>
        <p className="encabezado">{t.comparar}</p>
        <div className="vistas" role="group" aria-label={t.comparar}>
          <button aria-pressed={!foto} onClick={() => setVista(-1)}>{t.planta}</button>
          {hayFotos && FOTOS.map((f, i) => (
            <button key={f.archivo} aria-pressed={vista === i} onClick={() => setVista(i)}>{f.nombre[idioma]}</button>
          ))}
        </div>
        <button ref={salir} className="pantalla" onClick={cerrar} aria-label={t.cerrar} title={t.cerrar}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>

      <div className="par">
        {par.map((u, i) => {
          const planta = { href: ruta(`/plantas/${u.piso}.svg`), x: "150", y: "570", width: "1170", height: "940" };
          const { cx, cy } = cajas[i];
          const vista360 = u.tipo === "X03" ? entrada("X03") : undefined;
          return (
            <article key={i} className={u.premium ? "premium" : undefined}>
              <select aria-label={`${t.depto} ${i + 1}`} value={u.codigo}
                      onChange={(e) => setCodigos((c) => (i === 0 ? [e.target.value, c[1]] : [c[0], e.target.value]))}>
                {unidades.map((x) => (
                  <option key={x.codigo} value={x.codigo}>
                    {x.premium ? "◆ " : ""}{x.codigo} · {x.area.toFixed(0)} m² · {t.estados[x.estado]}
                  </option>
                ))}
              </select>
              <div className="lamina">
                {foto && u.tipo === "X03" ? (
                  <img src={ruta(`/previas/x03-${foto.archivo}.webp`)} alt={foto.nombre[idioma]} />
                ) : (
                  <svg viewBox={`${cx - ancho / 2} ${cy - alto / 2} ${ancho} ${alto}`} role="img" aria-label={`${t.planta} ${u.codigo}`}>
                    <defs><clipPath id={`comparar-${i}`}><polygon points={zonas[u.posicion]} /></clipPath></defs>
                    <image className="vecinos" {...planta} />
                    <polygon points={zonas[u.posicion]} />
                    <image className="propio" {...planta} clipPath={`url(#comparar-${i})`} />
                  </svg>
                )}
                {foto && u.tipo !== "X03" && <span>{t.sinFotos}</span>}
              </div>
              <p className="distintivo">{u.premium ? `◆ ${t.premium}` : " "}</p>
              <dl>
                {filas.map(([nombre, valor]) => (
                  <div key={nombre}><dt>{nombre}</dt><dd>{valor(u, i)}</dd></div>
                ))}
              </dl>
              <div className="accesos-par">
                {u.estado !== "vendido" && <button onClick={() => abrir(u)}>{t.verPlano}</button>}
                {vista360 && <button onClick={() => recorrer(foto?.escena ?? vista360)}>{t.recorrer}</button>}
              </div>
            </article>
          );
        })}
      </div>

      <footer>
        <p className="origen">{foto ? "" : `${t.mismaEscala}${par.some((u) => u.duplex) ? ` ${t.unNivel}` : ""}`}</p>
        <button className="comparar-dos" onClick={compararAmbientes}><i aria-hidden="true" />{t.compararAmbientes}</button>
        <WhatsApp idioma={idioma} mensaje={t.mensajeComparar.replace("{a}", par[0].codigo).replace("{b}", par[1].codigo)} />
      </footer>
    </dialog>
  );
}
