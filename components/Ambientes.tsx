"use client";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { T, type Idioma } from "@/lib/i18n";
import { camaraDe, limitar, preparar, recurso, RAD, type Motor } from "@/lib/visor360";
import { ESCENAS } from "./Recorrido";

// Los departamentos con interior (hoy solo X03; otro tipo con panoramas aparecerá solo en los selectores).
const INTERIORES = ESCENAS.filter((e) => e.grupo !== "comun" && e.grupo !== "aereas" && !e.id.includes("pasillo"));
const TIPOS = [...new Set(INTERIORES.map((e) => e.grupo))];
const porId = new Map(INTERIORES.map((e) => [e.id, e]));
// Hacia dónde mira cada ambiente al abrirlo, para que no empiece contra una pared.
const MIRADA: Record<string, number> = {
  "x03-sala": -62, "x03-comedor": -90, "x03-balcon": 30, "x03-dormitorio-principal": -45,
  "x03-dormitorio-secundario": 35, "x03-bano-principal": -45, "x03-bano-secundario": 0,
};
const PAREJAS = [
  { clave: "dormitorios", a: "x03-dormitorio-principal", b: "x03-dormitorio-secundario" },
  { clave: "banos", a: "x03-bano-principal", b: "x03-bano-secundario" },
  { clave: "social", a: "x03-sala", b: "x03-comedor" },
] as const;

type Camara = { rumbo: number; incl: number; fov: number };
const camaraInicial = (id: string): Camara => ({ rumbo: (MIRADA[id] ?? 0) + 360, incl: -6, fov: 92 });

/** Dos ambientes en 360 a pantalla partida. Con «giro juntos», al mover uno el otro lo sigue. */
export default function Ambientes({ idioma, cerrar }: { idioma: Idioma; cerrar: () => void }) {
  const t = T[idioma];
  const [ids, setIds] = useState<[string, string]>([PAREJAS[0].a, PAREJAS[0].b]);
  const [juntos, setJuntos] = useState(false);
  const [plano, setPlano] = useState(false); // sin WebGL se muestra la imagen
  const [listas, setListas] = useState(["", ""]); // la escena que ya está en cada lienzo
  const lienzos = useRef<(HTMLCanvasElement | null)[]>([null, null]);
  const motores = useRef<(Motor | null)[]>([null, null]);
  const camaras = useRef<Camara[]>(ids.map(camaraInicial));
  const dedos = useRef(new Map<number, { x: number; y: number; lado: number }>());
  const salir = useRef<HTMLButtonElement>(null);

  const dibujar = useCallback((i: number) => {
    const c = lienzos.current[i];
    if (c) motores.current[i]?.dibujar(camaraDe(camaras.current[i], c.clientWidth, c.clientHeight), [0, 0, 0]);
  }, []);

  useEffect(() => {
    motores.current = lienzos.current.map((c) => (c ? preparar(c) : null));
    if (motores.current.some((m) => !m)) setPlano(true);
    salir.current?.focus();
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const redibujar = () => { dibujar(0); dibujar(1); };
    window.addEventListener("resize", redibujar);
    fetch("/api/visit", { method: "POST", body: JSON.stringify({ vista: "comparar-360" }) }).catch(() => {});
    return () => { document.body.style.overflow = antes; window.removeEventListener("resize", redibujar); };
  }, [dibujar]);

  const cargadas = useRef(["", ""]);
  useEffect(() => {
    let vigente = true;
    ids.forEach((id, i) => {
      if (cargadas.current[i] === id) return;
      recurso(porId.get(id)!).then(([imagen]) => {
        if (!vigente) return;
        motores.current[i]?.cargar(imagen, null);
        cargadas.current[i] = id;
        camaras.current[i] = camaraInicial(id);
        dibujar(i);
        setListas((l) => l.map((v, k) => (k === i ? id : v)));
      }).catch(() => {});
    });
    return () => { vigente = false; };
  }, [ids, dibujar]);

  const girar = (lado: number, rumbo: number, incl: number, fov = 0) => {
    for (const i of juntos ? [0, 1] : [lado]) {
      const c = camaras.current[i];
      c.rumbo = (c.rumbo + rumbo + 360) % 360;
      c.incl = limitar(c.incl + incl, -80, 80);
      c.fov = limitar(c.fov + fov, 55, 112);
      requestAnimationFrame(() => dibujar(i));
    }
  };
  const arrastrar = (lado: number) => (e: PointerEvent) => {
    const antes = dedos.current.get(e.pointerId);
    if (!antes) return;
    const ahora = { x: e.clientX, y: e.clientY, lado };
    const otro = [...dedos.current].find(([k, d]) => k !== e.pointerId && d.lado === lado)?.[1];
    dedos.current.set(e.pointerId, ahora);
    if (otro) { // pellizco
      return girar(lado, 0, 0, (Math.hypot(antes.x - otro.x, antes.y - otro.y) - Math.hypot(ahora.x - otro.x, ahora.y - otro.y)) * 0.2);
    }
    const c = lienzos.current[lado]!;
    const grados = (2 * camaraDe(camaras.current[lado], c.clientWidth, c.clientHeight).tx) / c.clientWidth / RAD;
    girar(lado, (antes.x - ahora.x) * grados, (ahora.y - antes.y) * grados);
  };
  const teclas = (lado: number) => (e: KeyboardEvent) => {
    const paso: Record<string, [number, number, number]> = {
      ArrowLeft: [-8, 0, 0], ArrowRight: [8, 0, 0], ArrowUp: [0, 6, 0], ArrowDown: [0, -6, 0],
      "+": [0, 0, -6], "-": [0, 0, 6],
    };
    if (paso[e.key]) { e.preventDefault(); girar(lado, ...paso[e.key]); }
  };
  const poner = (i: number, id: string) => setIds((v) => (i === 0 ? [id, v[1]] : [v[0], id]));
  const nombreTipo = (g: string) => `${t.depto} ${g}`;

  return (
    <div className="partido" role="dialog" aria-modal="true" aria-label={t.compararAmbientes}
         onKeyDown={(e) => e.key === "Escape" && cerrar()}>
      <header>
        <nav aria-label={t.compararAmbientes}>
          {PAREJAS.map((p) => (
            <button key={p.clave} aria-pressed={ids[0] === p.a && ids[1] === p.b} onClick={() => setIds([p.a, p.b])}>{t[p.clave]}</button>
          ))}
        </nav>
        <label><input type="checkbox" checked={juntos} onChange={(e) => setJuntos(e.target.checked)} />{t.giroJuntos}</label>
        <button ref={salir} className="pantalla" onClick={cerrar} aria-label={t.cerrar} title={t.cerrar}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>
      </header>
      <div className="lados">
        {[0, 1].map((i) => {
          const escena = porId.get(ids[i])!;
          return (
            <section key={i}>
              <canvas ref={(c) => { lienzos.current[i] = c; }} tabIndex={0} hidden={plano}
                      aria-label={`${escena.nombre[idioma]}. ${t.mirar}`} onKeyDown={teclas(i)}
                      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY, lado: i }); }}
                      onPointerMove={arrastrar(i)} onPointerUp={(e) => dedos.current.delete(e.pointerId)}
                      onPointerCancel={(e) => dedos.current.delete(e.pointerId)} onWheel={(e) => girar(i, 0, 0, e.deltaY * 0.04)} />
              {plano && <img src={escena.imagen} alt={escena.nombre[idioma]} />}
              {listas[i] !== ids[i] && !plano && <p className="cargando" role="status">{t.cargando}…</p>}
              <div className="cual">
                {TIPOS.length > 1 ? (
                  <select aria-label={t.tipo} value={escena.grupo} onChange={(e) => poner(i, INTERIORES.find((x) => x.grupo === e.target.value)!.id)}>
                    {TIPOS.map((g) => <option key={g} value={g}>{nombreTipo(g)}</option>)}
                  </select>
                ) : <span>{nombreTipo(escena.grupo)}</span>}
                <select aria-label={t.ambientes} value={ids[i]} onChange={(e) => poner(i, e.target.value)}>
                  {INTERIORES.filter((x) => x.grupo === escena.grupo).map((x) => (
                    <option key={x.id} value={x.id}>{x.nombre[idioma]}</option>
                  ))}
                </select>
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
