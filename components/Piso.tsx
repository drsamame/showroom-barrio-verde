"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import geometria from "@/data/geometria.json";
import { coincide, activos, FRENTE, type Mas } from "@/lib/filtros";
import { promosDe, textoPromo, type Promo } from "@/lib/promo";
import { enlaceWhatsApp, PROYECTO, T, type Idioma } from "@/lib/i18n";
import type { Unidad } from "@/lib/types";
import { Compartir, Favorito } from "./Acciones";
import Comparar, { rival } from "./Comparar";
import Filtros from "./Filtros";
import Modos, { type Modo } from "./Modos";
import { entrada } from "./Recorrido";
import Sello from "./Sello";
import { encuadre, imagen, useGiro } from "./useGiro";
import { Distintivo, FOTOS } from "./VistaPrevia";
import { GloboWhatsApp } from "./WhatsApp";
import { ruta } from "@/lib/ruta";

const PISOS = [12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
const zonas = geometria.zonas as Record<string, string>;
// El 01 tiene forma de L: el centro de su caja cae sobre el borde, así que su número va en la parte ancha.
const ROTULOS: Record<string, number[]> = { "01": [338, 944] };
// La planta ocupa 1170 × 940; el lienzo deja además una franja abajo y a la derecha para los nombres de las calles.
const PAPEL = { x: 150, y: 570, width: 1170, height: 940 };
const LIENZO = { x: 150, y: 570, width: 1240, height: 1010 };
const MENDIBURU = "Ca. General Mendiburu";
const TOVAR = "Ca. Manuel Tovar";

const caja = (puntos: string) => {
  const p = puntos.split(" ").map((s) => s.split(",").map(Number));
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x = Math.min(...xs), y = Math.min(...ys), ancho = Math.max(...xs) - x, alto = Math.max(...ys) - y;
  return { ancho, alto, cx: x + ancho / 2, cy: y + alto / 2 };
};
const rotulo = (pos: string) => ROTULOS[pos] ?? [caja(zonas[pos]).cx, caja(zonas[pos]).cy];
/** Pasa un punto de la planta a la imagen renderizada (matriz [a, b, c, d, e, f] de SVG). */
const llevar = ([a, b, c, d, e, f]: number[]) => ([x, y]: number[]) => [a * x + c * y + e, b * x + d * y + f];
/** Las unidades que se ven en un piso. En pisos pares el espacio 04 es el nivel superior del dúplex de abajo. */
const enPiso = (unidades: Unidad[], piso: number) => Object.keys(zonas).sort().flatMap((pos) => {
  const u = unidades.find((x) => x.piso === piso && x.posicion === pos)
    ?? (pos === "04" && piso % 2 === 0 && piso >= 4 ? unidades.find((x) => x.codigo === `${piso - 1}04`) : undefined);
  return u ? [{ pos, u }] : [];
});

/** El número del departamento, con un punto del color de su estado o un candado si ya se vendió. */
function Etiqueta({ cx, cy, codigo, vendido }: { cx: number; cy: number; codigo: string; vendido?: boolean }) {
  return (
    <>
      <rect x={cx - 64} y={cy - 26} width="128" height="52" rx="26" />
      {vendido ? (
        <g className="candado" transform={`translate(${cx - 36} ${cy})`}>
          <path d="M-6 -2v-5a6 6 0 0 1 12 0v5" />
          <rect x="-9" y="-3" width="18" height="14" rx="3" />
        </g>
      ) : <circle className="senal" cx={cx - 36} cy={cy} r="8" />}
      <text x={cx + 13} y={cy + 9}>{codigo}</text>
    </>
  );
}

export default function Piso({ idioma, unidades, promos, piso, codigo, filtro, mas, cambiarMas, cambiarPiso, elegir, filtrar, recorrer, modo, exterior, compararAmbientes }: {
  idioma: Idioma; unidades: Unidad[]; promos: Promo[]; piso: number; codigo: string | null; filtro: number;
  mas: Mas; cambiarMas: (m: Mas) => void;
  cambiarPiso: (p: number) => void; elegir: (c: string | null) => void; filtrar: (d: number) => void; recorrer: (escena: string) => void;
  modo: (m: Modo) => void; exterior: () => void; compararAmbientes: () => void;
}) {
  const t = T[idioma];
  const visibles = enPiso(unidades, piso);
  // Lo vendido no abre ficha. Solo el flat X03 tiene recorrido interior y fotos.
  const elegida = visibles.find(({ u }) => u.codigo === codigo && u.estado !== "vendido");
  const u = elegida?.u;
  const vista360 = u?.tipo === "X03" ? entrada("X03") : undefined;
  const foto = u?.tipo === "X03" ? FOTOS[0] : undefined;
  const libres = unidades.filter((x) => x.piso === piso && x.estado === "disponible").length;
  const precio = (x: Unidad) => (x.precio === null ? t.consultar : `USD ${x.precio.toLocaleString("es-PE")}`);
  const [pareja, setPareja] = useState<[string, string] | null>(null); // comparador abierto

  // Anterior y siguiente recorren todo lo que no está vendido en el edificio (con el filtro puesto, solo lo que coincide).
  const orden = unidades.filter((x) => x.estado !== "vendido" && coincide(x, filtro, mas))
    .sort((a, b) => a.piso - b.piso || a.posicion.localeCompare(b.posicion));
  const ver = (x: Unidad) => {
    if (!enPiso(unidades, piso).some((v) => v.u.codigo === x.codigo)) cambiarPiso(x.piso);
    elegir(x.codigo);
  };
  const saltar = (paso: 1 | -1) => {
    const aqui = u ? orden.findIndex((x) => x.codigo === u.codigo) : -1;
    if (aqui >= 0) return orden[(aqui + paso + orden.length) % orden.length];
    return paso === 1 ? orden.find((x) => x.piso >= piso) ?? orden[0] : [...orden].reverse().find((x) => x.piso <= piso) ?? orden.at(-1);
  };
  const antes = orden.length ? saltar(-1) : undefined, despues = orden.length ? saltar(1) : undefined;

  // Los pisos con render se ven en 3D o desde arriba; los demás, con el dibujo del plano.
  const giro = useRef<HTMLCanvasElement>(null);
  const { render, vista, fase, cambiar } = useGiro(piso, giro);
  const matriz = render?.vistas[vista];
  const lamina = render ? encuadre(render, vista) : LIENZO;
  const punto = matriz ? llevar(matriz) : (p: number[]) => p;
  const forma = (pos: string) => (matriz ? zonas[pos].split(" ").map((s) => punto(s.split(",").map(Number)).join(",")).join(" ") : zonas[pos]);
  // El norte queda 45° a la izquierda del «arriba» de la planta (plano de ubicación).
  const [ox, oy] = punto([0, 0]), [nx, ny] = punto([-1, -1]);
  const norte = Math.atan2(nx - ox, oy - ny) * 180 / Math.PI;

  // Acercamiento: el departamento elegido pasa al centro del espacio que la ficha deja libre.
  const mesa = useRef<HTMLDivElement>(null);
  const ficha = useRef<HTMLElement>(null);
  const [medida, setMedida] = useState({ ancho: 0, alto: 0, tapado: 0 });
  useLayoutEffect(() => {
    const el = mesa.current!;
    const medir = () => {
      const f = ficha.current;
      // En el teléfono la ficha sube desde abajo (fija) y no le quita ancho al plano.
      const tapado = f && getComputedStyle(f).position === "absolute" ? f.offsetWidth + 12 : 0;
      setMedida({ ancho: el.clientWidth, alto: el.clientHeight, tapado });
    };
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, [u?.codigo]);
  // En el teléfono, el plano sube para quedar a la vista sobre la ficha.
  useEffect(() => {
    if (u && ficha.current && getComputedStyle(ficha.current).position === "fixed") mesa.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [u?.codigo]); // eslint-disable-line react-hooks/exhaustive-deps

  let escala = 1, mover = "translate(0px, 0px) scale(1)";
  if (elegida && medida.ancho && !fase) {
    const c = caja(forma(elegida.pos));
    const m = Math.min(medida.ancho / lamina.width, medida.alto / lamina.height);
    const libre = medida.ancho - medida.tapado;
    // El render se acerca menos para no perder nitidez.
    escala = Math.min(render ? 1.8 : 2.1, Math.max(1, 0.82 * Math.min(libre / (c.ancho * m), medida.alto / (c.alto * m))));
    const x = lamina.x + (libre / 2 - (medida.ancho - lamina.width * m) / 2) / m;
    const y = lamina.y + lamina.height / 2;
    mover = `translate(${x - escala * c.cx}px, ${y - escala * c.cy}px) scale(${escala})`;
  }

  return (
    <section className={`piso${u ? " con-ficha" : ""}${render ? " con-render" : ""}${fase ? ` ${fase}` : ""}`}>
      <header className="titulo">
        <Modos idioma={idioma} actual="unidades" ir={modo} />
        <p className="rotulo">{t.unidades}</p>
        <h1>{t.piso} {piso}</h1>
        <p className="cuenta">{libres} {libres === 1 ? t.estados.disponible : t.disponibles}</p>
        <div className="filtro" role="group" aria-label={t.dormitorios}>
          <span>{t.dormitorios}</span>
          {[0, 1, 2, 3].map((d) => (
            <button key={d} aria-pressed={filtro === d} onClick={() => filtrar(d)}>{d || t.todos}</button>
          ))}
        </div>
        <Filtros idioma={idioma} unidades={unidades} filtro={filtro} filtrar={filtrar} mas={mas} cambiarMas={cambiarMas} />
        <button className="accion" onClick={() => recorrer("lobby")}><Sello icono="play" /><span>{t.recorrerPiso}</span></button>
      </header>
      <img className="firma" src={ruta("/logo-barrio-verde-2.svg")} alt={PROYECTO.nombre} width={172} height={68} />

      <div className="vista">
        <div className="mesa" ref={mesa}>
          <div className="plano" key={piso}>
            <svg viewBox={`${lamina.x} ${lamina.y} ${lamina.width} ${lamina.height}`} aria-label={`${t.piso} ${piso}. ${t.elige}`}>
              {/* En el render los nombres van acostados sobre el suelo, con la misma matriz que las zonas. */}
              <g className="calles" aria-hidden="true" transform={matriz && `matrix(${matriz.join(" ")})`}>
                <text x={PAPEL.x + PAPEL.width / 2} y={PAPEL.y + PAPEL.height + (render ? 52 : 48)}>{MENDIBURU}</text>
                <text transform={`translate(${PAPEL.x + PAPEL.width + (render ? 52 : 48)} ${PAPEL.y + PAPEL.height / 2}) rotate(-90)`}>{TOVAR}</text>
              </g>
              <g className="zoom" style={{ transform: mover }}>
                {render ? (
                  <>
                    <rect {...lamina} className="vacio" onClick={() => elegir(null)} />
                    <g className="fotos" pointerEvents="none">
                      {(["planta", "3d"] as const).map((v) => (
                        <image key={v} href={imagen(piso, v)} width={render.ancho} height={render.alto} className={v === vista ? "actual" : undefined} />
                      ))}
                    </g>
                    {elegida && !fase && (
                      <g className="recorte-vivo" pointerEvents="none" key={`${elegida.u.codigo}-${vista}`}>
                        <clipPath id="unidad-viva"><polygon points={forma(elegida.pos)} /></clipPath>
                        <image href={imagen(piso, vista)} width={render.ancho} height={render.alto} clipPath="url(#unidad-viva)" />
                      </g>
                    )}
                  </>
                ) : (
                  <>
                    <rect {...PAPEL} className="papel" onClick={() => elegir(null)} />
                    <image href={ruta(`/plantas/${piso}.svg`)} {...PAPEL} pointerEvents="none" />
                  </>
                )}
                {/* Las zonas se esconden mientras la cámara se mueve y vuelven al llegar. */}
                <g className="zonas">
                  {visibles.map(({ pos, u: x }) => {
                    const [cx, cy] = punto(rotulo(pos));
                    const atenuada = !coincide(x, filtro, mas);
                    const vendida = x.estado === "vendido";
                    return (
                      <g key={pos} data-estado={x.estado} className={`unidad${u?.codigo === x.codigo ? " elegida" : ""}${atenuada ? " atenuada" : ""}`}
                         tabIndex={vendida ? -1 : 0} role="button" aria-disabled={vendida} aria-label={`${x.codigo}, ${t.estados[x.estado]}`}
                         onClick={() => !vendida && elegir(x.codigo)} onKeyDown={(e) => e.key === "Enter" && !vendida && elegir(x.codigo)}>
                        <polygon points={forma(pos)} />
                        <g transform={`translate(${cx} ${cy}) scale(${1 / escala}) translate(${-cx} ${-cy})`}>
                          <Etiqueta cx={cx} cy={cy} codigo={x.codigo} vendido={vendida} />
                        </g>
                      </g>
                    );
                  })}
                  {elegida && !fase && (() => {
                    const [cx, cy] = punto(rotulo(elegida.pos));
                    const vertices = forma(elegida.pos).split(" ").join("L");
                    return (
                      <g className="foco" data-estado={elegida.u.estado} key={elegida.u.codigo}>
                        {!render && <path className="sombra" fillRule="evenodd" d={`M${PAPEL.x} ${PAPEL.y}h${PAPEL.width}v${PAPEL.height}h${-PAPEL.width}ZM${vertices}Z`} />}
                        <polygon points={forma(elegida.pos)} />
                        {/* El número no crece con el acercamiento. */}
                        <g className="unidad marca" transform={`translate(${cx} ${cy}) scale(${1.15 / escala}) translate(${-cx} ${-cy})`}>
                          <Etiqueta cx={cx} cy={cy} codigo={elegida.u.codigo} />
                        </g>
                      </g>
                    );
                  })()}
                </g>
              </g>
            </svg>
            {render && <canvas className="giro3d" ref={giro} aria-hidden="true" />}
          </div>

          {render && (
            <>
              <div className="vistas3d" role="group" aria-label={t.vistaDelPiso}>
                {(["3d", "planta"] as const).map((v) => (
                  <button key={v} aria-pressed={vista === v} onClick={() => cambiar(v, !!elegida)}>{v === "3d" ? "3D" : t.desdeArriba}</button>
                ))}
              </div>
            </>
          )}

          <span className="norte" role="img" aria-label={t.norte}>
            <svg viewBox="-20 -20 40 40">
              <path transform={`rotate(${norte.toFixed(1)})`} d="M0 -16 5 1 0 -2 -5 1Z" />
              <text x="6" y="12">N</text>
            </svg>
          </span>

          {u && (
            <aside className="ficha" key={u.codigo} ref={ficha} aria-label={`${t.depto} ${u.codigo}`}>
              <button className="pantalla cerrar" onClick={() => elegir(null)} aria-label={t.cerrar} title={t.cerrar}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
              {foto && vista360 && (
                <button className="portada-ficha" onClick={() => recorrer(foto.escena)} title={t.verFoto360}>
                  <img src={ruta(`/previas/x03-${foto.archivo}.webp`)} alt={foto.nombre[idioma]} />
                </button>
              )}
              <div className="cuerpo">
                <Distintivo idioma={idioma} unidad={u} />
                <p className="clase">{u.duplex ? t.duplex : `${t.tipo} ${u.tipo}`}</p>
                <div className="alto">
                  <h2>{u.codigo}</h2>
                  <p className="precio"><small>{t.precio}</small>{precio(u)}</p>
                </div>
                <p className="chip" data-estado={u.estado}>{t.estados[u.estado]}</p>
                {promosDe(promos, u.codigo).map((p) => {
                  const { titulo, detalle } = textoPromo(p, idioma);
                  return <p key={p.id} className="promo-ficha"><b>{titulo}</b>{detalle && <span>{detalle}</span>}</p>;
                })}
                <dl>
                  <div><dt>{t.area}</dt><dd>{u.area.toFixed(2)} m²</dd></div>
                  <div><dt>{t.dormitorios}</dt><dd>{u.dormitorios ?? t.porConfirmar}</dd></div>
                  <div><dt>{t.frente}</dt><dd>{FRENTE[elegida!.pos].join(` ${t.y} `)}</dd></div>
                </dl>
                {u.azotea && <p className="nota">{t.azotea}</p>}
                {u.piso !== piso && <p className="nota">{t.superior}</p>}
                {!foto && <p className="nota">{t.sinFotos}</p>}
                <div className="botones">
                  {vista360 && <button className="principal" onClick={() => recorrer(vista360)}>{t.recorrer}</button>}
                  <button className="contorno" onClick={() => setPareja([u.codigo, rival(unidades, u).codigo])}>{t.compararCon}</button>
                  <span className="acciones-ficha-par"><Favorito idioma={idioma} codigo={u.codigo} /><Compartir idioma={idioma} codigo={u.codigo} texto /></span>
                  <a className="wa" target="_blank" rel="noreferrer" href={enlaceWhatsApp(t.mensaje.replace("{codigo}", u.codigo))}>
                    <GloboWhatsApp />{t.contactarPor}
                  </a>
                </div>
              </div>
            </aside>
          )}
        </div>

        <nav className="cambio" aria-label={t.unidades}>
          <button className="volver" onClick={exterior}><i aria-hidden="true">←</i>{t.exterior}</button>
          <div>
            <button className="flecha" disabled={!antes} onClick={() => antes && ver(antes)}
                    aria-label={antes ? `${t.anterior}: ${antes.codigo}` : t.anterior} title={antes ? `${t.anterior}: ${antes.codigo}` : undefined}>‹</button>
            {visibles.map(({ u: x }) => (
              <button key={x.codigo} className="punto-depto" data-estado={x.estado} aria-current={u?.codigo === x.codigo}
                      disabled={x.estado === "vendido"} onClick={() => elegir(x.codigo)} aria-label={`${x.codigo}, ${t.estados[x.estado]}`}>
                <i aria-hidden="true" />
              </button>
            ))}
            <button className="flecha" disabled={!despues} onClick={() => despues && ver(despues)}
                    aria-label={despues ? `${t.siguiente}: ${despues.codigo}` : t.siguiente} title={despues ? `${t.siguiente}: ${despues.codigo}` : undefined}>›</button>
          </div>
        </nav>
      </div>

      <nav className="niveles" aria-label={t.piso}>
        <span aria-hidden="true">{t.piso}</span>
        {/* Con algún filtro puesto, los pisos sin coincidencias se apagan. */}
        {PISOS.map((p) => (
          <button key={p} aria-current={p === piso} onClick={() => cambiarPiso(p)}
                  className={(filtro || activos(mas)) && !orden.some((x) => enPiso(unidades, p).some((v) => v.u.codigo === x.codigo)) ? "sin" : undefined}>{p}</button>
        ))}
      </nav>

      {pareja && (
        <Comparar idioma={idioma} unidades={unidades} inicial={pareja} cerrar={() => setPareja(null)}
                  abrir={(x) => { setPareja(null); cambiarPiso(x.piso); elegir(x.codigo); }}
                  recorrer={(e) => { setPareja(null); recorrer(e); }}
                  compararAmbientes={() => { setPareja(null); compararAmbientes(); }} />
      )}
    </section>
  );
}
