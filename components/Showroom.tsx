"use client";
import { motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { PROYECTO, T, type Idioma } from "@/lib/i18n";
import type { Promo } from "@/lib/promo";
import type { Unidad } from "@/lib/types";
import base from "@/data/unidades.base.json";
import { ESTATICO } from "@/lib/ruta";
import Ambientes from "./Ambientes";
import Analitica from "./Analitica";
import { asesor } from "@/lib/favoritos";
import { registrar } from "@/lib/registro";
import Areas from "./Areas";
import { SIN_MAS, type Mas } from "@/lib/filtros";
import Contacto from "./Contacto";
import Exterior from "./Exterior";
import Menu, { type Seccion } from "./Menu";
import PantallaCompleta from "./PantallaCompleta";
import SelectorIdioma from "./SelectorIdioma";
import Piso from "./Piso";
import Portada from "./Portada";
import Precarga from "./Precarga";
import Recorrido, { recursosDelExterior } from "./Recorrido";
import { conexionLimitada, precargar, SIMULTANEOS_FONDO } from "@/lib/precarga";
import Departamentos, { SIN_ELECCION, type Eleccion } from "./Departamentos";
import Ubicacion from "./Ubicacion";
import Vuelo from "./Vuelo";

// «Departamentos» (menú y exterior) abre "lista", las fichas con filtros; "unidades" es el plano de un piso.
type Vista = "intro" | "exterior" | "areas" | "lista" | "unidades" | "ubicacion";

/** Video de entrada entre la portada y el exterior. Apagado: el play pasa directo al exterior. */
const INTRO_CON_VIDEO = false;

export default function Showroom() {
  const [idioma, setIdioma] = useState<Idioma>("es");
  const [vista, setVista] = useState<Vista>("intro");
  const [piso, setPiso] = useState(7);
  const [codigo, setCodigo] = useState<string | null>(null);
  const [filtro, setFiltro] = useState(0);
  const [mas, setMas] = useState<Mas>(SIN_MAS); // filtros específicos
  const [eleccion, setEleccion] = useState<Eleccion>(SIN_ELECCION); // pisos y líneas marcados en Departamentos
  const [unidades, setUnidades] = useState<Unidad[] | null>(null);
  const [promos, setPromos] = useState<Promo[]>([]);
  const [fallo, setFallo] = useState(false);
  const [escena, setEscena] = useState<string | null>(null); // vista 360 abierta
  const [ambientes, setAmbientes] = useState(false); // 360 a pantalla partida
  const [menu, setMenu] = useState(false);
  const [contacto, setContacto] = useState(false);
  const t = T[idioma];
  // Entrada: un video baja desde el dron hasta la esquina, donde espera la Vista B.
  const [volando, setVolando] = useState(false);
  // INTRO_CON_VIDEO = false: el play de la portada pasa directo al exterior (el video y su componente Vuelo se conservan, solo no se usan).
  const cubrir = useCallback(() => setVista((v) => (v === "intro" ? "exterior" : v)), []);
  const entrar = useCallback(() => (INTRO_CON_VIDEO ? setVolando(true) : cubrir()), [cubrir]);
  const aterrizar = useCallback(() => { cubrir(); setVolando(false); }, [cubrir]);
  // La portada es el mismo panorama del exterior bajo una veladura: `panorama` avisa que ya está dibujado y `revelar`,
  // que la veladura se está yendo y los controles pueden aparecer.
  const [panorama, setPanorama] = useState(false);
  const [revelar, setRevelar] = useState(false);
  const panoramaListo = useCallback(() => setPanorama(true), []);
  const revelarControles = useCallback(() => setRevelar(true), []);
  // Mientras se ve la portada el panorama gira solo; al pulsar play, ya a oscuras, vuelve a mirar al edificio.
  const [panea, setPanea] = useState(true);
  const encuadre = useRef<(() => void) | null>(null);
  const encuadrar = useCallback(() => { encuadre.current?.(); setPanea(false); }, []);
  useEffect(() => { if (vista === "intro") { setRevelar(false); setPanea(true); } }, [vista]);

  const cargar = useCallback(() => {
    setFallo(false);
    // Versión publicada sin servidor: el inventario sale del archivo base, sin promociones.
    if (ESTATICO) return setUnidades((base as Omit<Unidad, "premium">[]).map((u) => ({ ...u, premium: u.azotea })));
    fetch("/api/units")
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then(setUnidades)
      .catch(() => setFallo(true));
    // Las promociones son un extra: si no cargan, el showroom sigue igual.
    fetch("/api/promos").then((r) => (r.ok ? r.json() : [])).then(setPromos).catch(() => {});
  }, []);
  useEffect(cargar, [cargar]);
  // Pantalla de precarga: baja a memoria los panoramas 360 (día y noche) y los videos de viaje antes de mostrar nada. Los viajes de noche
  // siguen bajando ya dentro del recorrido. La portada y el resto no se montan hasta que termina, para que su entrada se vea completa.
  const [progreso, setProgreso] = useState(0);
  const [bajado, setBajado] = useState(false);
  const [entrarYa, setEntrarYa] = useState(false); // el visitante no quiso esperar
  const [cubierta, setCubierta] = useState(true);  // la pantalla de precarga sigue en pantalla
  useEffect(() => {
    const control = new AbortController();
    const { esenciales, fondo } = recursosDelExterior(conexionLimitada());
    Promise.all([precargar(esenciales, setProgreso, control.signal), document.fonts?.ready]).then(() => {
      if (control.signal.aborted) return;
      setBajado(true);
      precargar(fondo, () => {}, control.signal, SIMULTANEOS_FONDO);
    });
    return () => control.abort();
  }, []);
  const listo = entrarYa || (bajado && (!!unidades || fallo));
  const alIrse = useCallback(() => setCubierta(false), []);
  // Enlace directo (?depto=1203): salta la portada y abre la ficha cuando llega el inventario.
  const directo = useRef<string | null>(null);
  useEffect(() => {
    asesor(); // recuerda el ?ref= del asesor
    const d = new URLSearchParams(location.search).get("depto");
    if (d && /^\d{3,4}$/.test(d)) { directo.current = d; setVista("unidades"); }
  }, []);
  useEffect(() => {
    if (!unidades || !directo.current) return;
    const u = unidades.find((x) => x.codigo === directo.current && x.estado !== "vendido");
    directo.current = null;
    if (u) { setPiso(u.piso); setCodigo(u.codigo); } else setVista("exterior");
  }, [unidades]);
  useEffect(() => { document.documentElement.lang = idioma; }, [idioma]);
  useEffect(() => {
    const que = escena ? `360:${escena}` : contacto ? "contacto" : codigo ? `unidad:${codigo}` : vista === "unidades" ? `piso:${piso}` : vista;
    registrar(que, idioma);
  }, [vista, piso, codigo, escena, contacto]); // eslint-disable-line react-hooks/exhaustive-deps -- cambiar de idioma no es otra visita
  // Pulsaciones de WhatsApp y brochure, vengan del botón que vengan.
  useEffect(() => {
    const alPulsar = (e: MouseEvent) => {
      const href = (e.target as Element).closest?.("a")?.href ?? "";
      if (href.startsWith("https://api.whatsapp.com/")) {
        const depto = new URL(href).searchParams.get("text")?.match(/(?:departamento|apartment) (\d{3,4})/)?.[1];
        registrar(depto ? `clic:whatsapp:${depto}` : "clic:whatsapp", idioma);
      } else if (href === PROYECTO.brochure) registrar("clic:brochure", idioma);
    };
    document.addEventListener("click", alPulsar, true);
    return () => document.removeEventListener("click", alPulsar, true);
  }, [idioma]);

  const [huecoLuz, setHuecoLuz] = useState<HTMLElement | null>(null);
  const enPortada = vista === "intro" && !revelar;
  const ir = (v: Vista) => { setMenu(false); setCodigo(null); setVista(v); };
  const idiomas = <SelectorIdioma idioma={idioma} cambiar={setIdioma} />;

  return (
    <>
      <Analitica idioma={idioma} />
      {cubierta && <Precarga idioma={idioma} progreso={progreso} lista={listo} saltar={!listo} alSaltar={() => setEntrarYa(true)} alIrse={alIrse} />}
      {listo && <>
      {volando && <Vuelo saltar={t.saltar} alCubrir={cubrir} alTerminar={aterrizar} />}
      {vista === "intro" && <Portada idioma={idioma} idiomas={idiomas} panoramaListo={panorama && (!!unidades || fallo)} alEncuadrar={encuadrar} alRevelar={revelarControles} alAbrir={entrar} />}
      {/* Mientras dura el video de entrada la interfaz espera; al irse el video, entra como en la portada.
          En la portada el exterior ya está montado debajo de la veladura, con sus controles ocultos. */}
      <main className={[volando && "en-vuelo", enPortada && "en-intro"].filter(Boolean).join(" ") || undefined} inert={enPortada}>
          {/* La barra no cambia de sitio entre pantallas; las que tienen contenido bajo ella le ponen fondo. */}
          <motion.div className={["lista", "unidades", "ubicacion"].includes(vista) ? "barra" : "barra flotante"} initial={false}
                      animate={enPortada ? { opacity: 0, y: -24 } : { opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1], delay: enPortada ? 0 : 0.5 }}>
            <button className="abrir-menu" onClick={() => setMenu(true)} aria-haspopup="dialog" aria-expanded={menu}>
              <i aria-hidden="true" />{t.menu}
            </button>
            <div className="controles">
              {idiomas}
              <PantallaCompleta idioma={idioma} />
              {/* Esquina superior derecha: el botón de día y noche lo pone el exterior en este hueco. */}
              <span className="hueco-luz" ref={setHuecoLuz} />
            </div>
          </motion.div>
          <Menu idioma={idioma} abierto={menu} actual={vista === "unidades" ? "lista" : vista === "intro" ? "exterior" : vista as Seccion}
                cerrar={() => setMenu(false)} ir={ir} contactar={() => { setMenu(false); setContacto(true); }}
                verIntro={() => ir("intro")} />

          {vista === "ubicacion" ? (
            <Ubicacion idioma={idioma} />
          ) : vista === "areas" ? (
            <Areas idioma={idioma} recorrer={setEscena} />
          ) : vista === "exterior" || vista === "intro" ? (
            // El exterior no espera al inventario: la portada lo tapa hasta que llega, y los números se completan solos.
            fallo && !unidades && vista === "exterior" ? (
              <section className="espera" role="status"><p>{t.error}</p><button className="boton" onClick={cargar}>{t.reintentar}</button></section>
            ) : (
              <Exterior luzEn={huecoLuz} idioma={idioma} unidades={unidades ?? []} alListo={panoramaListo} panear={vista === "intro" && panea} revelado={!enPortada} encuadre={encuadre} abrirPiso={(p) => { setPiso(p); ir("unidades"); }}
                        abrirUbicacion={() => ir("ubicacion")} abrirLista={() => ir("lista")} recorrer={setEscena} />
            )
          ) : !unidades ? (
            <section className="espera" role="status">
              {fallo ? <><p>{t.error}</p><button className="boton" onClick={cargar}>{t.reintentar}</button></> : <p>{t.cargando}…</p>}
            </section>
          ) : vista === "lista" ? (
            <Departamentos idioma={idioma} unidades={unidades} filtro={filtro} filtrar={setFiltro} mas={mas} cambiarMas={setMas}
                           eleccion={eleccion} elegir={setEleccion} promos={promos} recorrer={setEscena} modo={ir} compararAmbientes={() => setAmbientes(true)}
                           abrir={(u) => { setPiso(u.piso); ir("unidades"); setCodigo(u.codigo); }} />
          ) : (
            <Piso idioma={idioma} unidades={unidades} promos={promos} piso={piso} codigo={codigo} filtro={filtro} mas={mas} cambiarMas={setMas}
                  cambiarPiso={(p) => { setPiso(p); setCodigo(null); }} elegir={setCodigo} filtrar={setFiltro} recorrer={setEscena}
                  modo={ir} exterior={() => ir("exterior")} compararAmbientes={() => setAmbientes(true)} />
          )}
          {contacto && <Contacto idioma={idioma} unidades={unidades ?? []} unidad={codigo} cerrar={() => setContacto(false)} />}
          {escena && (
            <Recorrido idioma={idioma} id={escena} ir={setEscena} cerrar={() => setEscena(null)}
                       compararAmbientes={() => { setEscena(null); setAmbientes(true); }} />
          )}
          {ambientes && <Ambientes idioma={idioma} cerrar={() => setAmbientes(false)} />}
      </main>
      </>}
    </>
  );
}
