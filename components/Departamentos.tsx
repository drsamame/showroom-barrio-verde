"use client";
import { useState } from "react";
import { useFavoritos } from "@/lib/favoritos";
import { promosDe, textoPromo, type Promo } from "@/lib/promo";
import { activos, coincide, FRENTE, SIN_MAS, type Mas } from "@/lib/filtros";
import { enlaceWhatsApp, T, type Idioma } from "@/lib/i18n";
import type { Unidad } from "@/lib/types";
import { Compartir, Favorito } from "./Acciones";
import Comparar, { rival } from "./Comparar";
import Filtros from "./Filtros";
import Modos, { type Modo } from "./Modos";
import { entrada } from "./Recorrido";
import Recorte from "./Recorte";
import { Distintivo, FOTOS } from "./VistaPrevia";
import { GloboWhatsApp } from "./WhatsApp";
import { ruta } from "@/lib/ruta";

/** Lo que se marca en esta vista; vive en el Showroom para que no se pierda al ir a una ficha y volver. */
export type Eleccion = { pisos: number[]; posiciones: string[]; altos: boolean };
export const SIN_ELECCION: Eleccion = { pisos: [], posiciones: [], altos: false };

const alternar = <V,>(lista: V[], v: V) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v]);
// El dúplex del 04 ocupa su piso y el de arriba.
const niveles = (u: Unidad) => (u.duplex && u.posicion === "04" ? [u.piso, u.piso + 1] : [u.piso]);

/** Departamentos: todo lo que está en venta, en fichas, con los filtros a la vista. */
export default function Departamentos({ idioma, unidades, promos, filtro, filtrar, mas, cambiarMas, eleccion, elegir, abrir, recorrer, modo, compararAmbientes }: {
  idioma: Idioma; unidades: Unidad[]; promos: Promo[]; filtro: number; filtrar: (d: number) => void; mas: Mas; cambiarMas: (m: Mas) => void;
  eleccion: Eleccion; elegir: (e: Eleccion) => void; abrir: (u: Unidad) => void; recorrer: (escena: string) => void;
  modo: (m: Modo) => void; compararAmbientes: () => void;
}) {
  const t = T[idioma];
  const [pareja, setPareja] = useState<[string, string] | null>(null); // comparador abierto
  const [soloFavoritos, setSoloFavoritos] = useState(false);
  const { favoritos } = useFavoritos();
  const { pisos, posiciones, altos } = eleccion;
  // Aquí los pisos se marcan uno a uno: el filtro de altura de las otras vistas no se aplica.
  const sinAltura: Mas = { ...mas, altura: "todos" };
  const venta = unidades.filter((u) => u.estado !== "vendido");
  const enSitio = venta.filter((u) => (!pisos.length || niveles(u).some((p) => pisos.includes(p)))
    && (!posiciones.length || posiciones.includes(u.posicion)));
  const sinDormitorios = enSitio.filter((u) => coincide(u, 0, sinAltura)); // base de las cuatro tarjetas de arriba
  const lista = sinDormitorios.filter((u) => coincide(u, filtro, sinAltura) && (!soloFavoritos || favoritos.includes(u.codigo)))
    .sort((a, b) => (altos ? b.piso - a.piso : a.piso - b.piso) || a.posicion.localeCompare(b.posicion));
  const libres = lista.filter((u) => u.estado === "disponible").length;
  const todosLosPisos = [...new Set(unidades.map((u) => u.piso))].sort((a, b) => a - b);
  const todasLasPosiciones = [...new Set(unidades.map((u) => u.posicion))].sort();
  const hayFiltro = soloFavoritos || filtro !== 0 || pisos.length > 0 || posiciones.length > 0 || activos(sinAltura) > 0;
  const rango = (l: Unidad[]) => {
    if (!l.length) return t.sinResultados;
    const a = l.map((u) => u.area).sort((x, y) => x - y);
    return `${a[0] === a[a.length - 1] ? a[0].toFixed(0) : `${a[0].toFixed(0)} – ${a[a.length - 1].toFixed(0)}`} m²`;
  };

  return (
    <section className="deptos">
      <Modos idioma={idioma} actual="lista" ir={modo} />
      <header>
        <h1>{t.unidades}</h1>
        <p role="status"><b>{lista.length}</b> {t.enVenta} · {libres} {libres === 1 ? t.estados.disponible.toLowerCase() : t.disponibles}</p>
      </header>

      {promos.length > 0 && (
        <aside className="promos" aria-label={t.promociones}>
          {promos.map((p) => {
            const { titulo, detalle } = textoPromo(p, idioma);
            return (
              <p key={p.id}>
                <b>{titulo}</b>
                {detalle && <span>{detalle}</span>}
                <small>{p.aplica.length ? p.aplica.join(", ") : ""}{p.aplica.length && p.hasta ? " · " : ""}{p.hasta ? t.validaHasta.replace("{fecha}", fecha(p.hasta, idioma)) : ""}</small>
              </p>
            );
          })}
        </aside>
      )}

      <div className="por-dormitorios" role="group" aria-label={t.dormitorios}>
        {[0, 1, 2, 3].map((d) => {
          const l = d ? sinDormitorios.filter((u) => u.dormitorios === d) : sinDormitorios;
          return (
            <button key={d} aria-pressed={filtro === d} onClick={() => filtrar(d)}>
              <span>{d ? `${d} ${d === 1 ? t.dormitorio : t.dormitoriosMin}` : t.todos}</span>
              <b>{l.length}</b>
              <small>{rango(l)}</small>
              <i style={{ "--parte": sinDormitorios.length ? l.length / sinDormitorios.length : 0 } as React.CSSProperties} />
            </button>
          );
        })}
      </div>

      <div className="marcar">
        <div role="group" aria-label={t.piso}>
          <span>{t.piso} <small>{t.varios}</small></span>
          <button aria-pressed={!pisos.length} onClick={() => elegir({ ...eleccion, pisos: [] })}>{t.todos}</button>
          {todosLosPisos.map((p) => (
            <button key={p} aria-pressed={pisos.includes(p)} onClick={() => elegir({ ...eleccion, pisos: alternar(pisos, p) })}>{p}</button>
          ))}
        </div>
        <div role="group" aria-label={t.linea}>
          <span>{t.linea}</span>
          <button aria-pressed={!posiciones.length} onClick={() => elegir({ ...eleccion, posiciones: [] })}>{t.todos}</button>
          {todasLasPosiciones.map((p) => (
            <button key={p} aria-pressed={posiciones.includes(p)} title={`${t.frente} ${FRENTE[p].join(` ${t.y} `)}`}
                    onClick={() => elegir({ ...eleccion, posiciones: alternar(posiciones, p) })}>{p}</button>
          ))}
        </div>
        <div role="group" aria-label={t.orden}>
          <span>{t.orden}</span>
          <button aria-pressed={!altos} onClick={() => elegir({ ...eleccion, altos: false })}>{t.masBajo}</button>
          <button aria-pressed={altos} onClick={() => elegir({ ...eleccion, altos: true })}>{t.masAlto}</button>
        </div>
        <footer>
          <Filtros idioma={idioma} unidades={enSitio} filtro={filtro} filtrar={filtrar} mas={sinAltura} cambiarMas={cambiarMas} sinAltura />
          <button className="favoritos" aria-pressed={soloFavoritos} onClick={() => setSoloFavoritos((v) => !v)}>
            <i aria-hidden="true" />{t.soloFavoritos} <b>{favoritos.length}</b>
          </button>
          <button className="comparar-dos" onClick={() => { const u = lista[0] ?? unidades[0]; setPareja([u.codigo, rival(unidades, u).codigo]); }}>
            <i aria-hidden="true" />{t.compararDos}
          </button>
          {hayFiltro && (
            <button className="limpiar" onClick={() => { filtrar(0); cambiarMas(SIN_MAS); setSoloFavoritos(false); elegir({ ...SIN_ELECCION, altos }); }}>{t.limpiar}</button>
          )}
        </footer>
      </div>

      {lista.length ? (
        <ul className="fichas">
          {lista.map((u) => <Tarjeta key={u.codigo} idioma={idioma} unidad={u} promos={promosDe(promos, u.codigo)} abrir={abrir} recorrer={recorrer} />)}
        </ul>
      ) : (
        <p className="nada">{soloFavoritos && !favoritos.length ? t.sinFavoritos : t.nada}</p>
      )}
      {pareja && (
        <Comparar idioma={idioma} unidades={unidades} inicial={pareja} cerrar={() => setPareja(null)}
                  abrir={(u) => { setPareja(null); abrir(u); }} recorrer={(e) => { setPareja(null); recorrer(e); }}
                  compararAmbientes={() => { setPareja(null); compararAmbientes(); }} />
      )}
    </section>
  );
}

/** «15 dic» / «Dec 15», para la vigencia de una promoción (AAAA-MM-DD). */
const fecha = (d: string, idioma: Idioma) =>
  new Intl.DateTimeFormat(idioma === "en" ? "en-US" : "es-PE", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`));

function Tarjeta({ idioma, unidad: u, promos, abrir, recorrer }: {
  idioma: Idioma; unidad: Unidad; promos: Promo[]; abrir: (u: Unidad) => void; recorrer: (escena: string) => void;
}) {
  const t = T[idioma];
  // Solo el flat X03 tiene fotos y recorrido; el último paso de la galería es siempre la planta.
  const fotos = u.tipo === "X03" ? FOTOS : [];
  const vista360 = fotos.length ? entrada("X03") : undefined;
  const [n, setN] = useState(0);
  const foto = fotos[n];
  const pasar = (paso: number) => setN((n + paso + fotos.length + 1) % (fotos.length + 1));

  return (
    <li className={u.premium ? "premium" : undefined}>
      <div className="imagen">
        {foto
          ? <img src={ruta(`/previas/x03-${foto.archivo}.webp`)} alt={foto.nombre[idioma]} loading="lazy" />
          : <div className="recorte"><Recorte unidad={u} id={`lista-${u.codigo}`} /></div>}
        <p className="estado" data-estado={u.estado}>{t.estados[u.estado]}</p>
        {promos.length > 0 && <p className="etiqueta-promo" title={promos.map((p) => textoPromo(p, idioma).titulo).join(" · ")}>{t.promo}</p>}
        <p className="pie-foto">{foto ? foto.nombre[idioma] : fotos.length ? t.planta : t.sinFotos}</p>
        {fotos.length > 0 && (
          <>
            <button className="atras" onClick={() => pasar(-1)} aria-label={t.anterior}>‹</button>
            <button className="adelante" onClick={() => pasar(1)} aria-label={t.siguiente}>›</button>
          </>
        )}
      </div>
      <div className="datos">
        <Distintivo idioma={idioma} unidad={u} />
        <p className="quien">
          <span><small>{u.duplex ? t.duplex : `${t.tipo} ${u.tipo}`}</small><b>{u.codigo}</b></span>
          <span><small>{t.piso}</small><b>{niveles(u).join("–")}</b></span>
        </p>
        <p className="cifras">
          <span>{u.dormitorios === null ? t.sinDefinir : `${u.dormitorios} ${u.dormitorios === 1 ? t.dormitorio : t.dormitoriosMin}`}</span>
          <span>{u.area.toFixed(2)} m²</span>
          <span>{FRENTE[u.posicion].join(` ${t.y} `)}</span>
        </p>
        <p className="precio">{u.precio === null ? `${t.precio}: ${t.consultar.toLowerCase()}` : `USD ${u.precio.toLocaleString("es-PE")}`}</p>
        <div className="acciones-ficha">
          <button className="principal" onClick={() => abrir(u)}>{t.verFicha}</button>
          {vista360 && <button onClick={() => recorrer(vista360)}>{t.tour}</button>}
          <Favorito idioma={idioma} codigo={u.codigo} />
          <Compartir idioma={idioma} codigo={u.codigo} />
          <a target="_blank" rel="noreferrer" href={enlaceWhatsApp(t.mensaje.replace("{codigo}", u.codigo))}
             aria-label={`${t.contactarPor}: ${u.codigo}`} title={t.contactarPor}><GloboWhatsApp /></a>
        </div>
      </div>
    </li>
  );
}
