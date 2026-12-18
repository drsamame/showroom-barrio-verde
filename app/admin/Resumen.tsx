import { estadisticas, type Barra } from "@/lib/estadisticas";
import type { Contacto } from "@/lib/etapas";
import { diaLima } from "@/lib/fechas";

function Barras({ titulo, datos, nota }: { titulo: string; datos: Barra[]; nota?: string }) {
  const tope = Math.max(1, ...datos.map((d) => d.valor));
  return (
    <section className="bloque">
      <h2>{titulo}</h2>
      {nota && <p className="nota">{nota}</p>}
      {datos.length === 0 ? <p className="nota">Sin datos en este periodo.</p> : (
        <table className="barras">
          <tbody>
            {datos.map((d) => (
              <tr key={d.nombre}>
                <th scope="row">{d.nombre}</th>
                <td><i style={{ width: `${(d.valor / tope) * 100}%` }} /></td>
                <td>{d.valor}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

export default async function Resumen({ dias, contactos }: { dias: number; contactos: Contacto[] }) {
  const e = await estadisticas(dias, contactos);
  const hoy = diaLima(new Date());
  const proximas = contactos.filter((c) => c.cita && c.cita.slice(0, 10) >= hoy && c.etapa !== "descartado")
    .sort((a, b) => a.cita!.localeCompare(b.cita!)).slice(0, 8);
  const tope = Math.max(1, ...e.porDia.map((d) => d.valor));
  const cifras = [
    ["Visitas", e.totales.visitas], ["Pantallas vistas", e.totales.pantallas], ["Clics a WhatsApp", e.totales.whatsapp],
    ["Brochure", e.totales.brochure], ["Formularios", e.totales.contactos],
    ["Favoritos", e.totales.favoritos], ["Compartidos", e.totales.compartidos], ["Visitas pedidas", e.totales.visitasPedidas],
  ] as const;
  return (
    <>
      <nav className="periodo" aria-label="Periodo">
        {[7, 30, 90].map((d) => <a key={d} href={`/admin?ver=resumen&dias=${d}`} aria-current={d === dias || undefined}>{d} días</a>)}
      </nav>
      <dl className="cifras">
        {cifras.map(([nombre, valor]) => <div key={nombre}><dt>{nombre}</dt><dd>{valor.toLocaleString("es-PE")}</dd></div>)}
      </dl>
      {proximas.length > 0 && (
        <section className="bloque">
          <h2>Próximas visitas a la sala de ventas</h2>
          <ul className="proximas">
            {proximas.map((c) => <li key={c.id}><b>{c.cita!.slice(8, 10)}/{c.cita!.slice(5, 7)} {c.cita!.slice(11)}</b> {c.nombre} · <a href={`tel:${c.celular.replace(/[^\d+]/g, "")}`}>{c.celular}</a>{c.unidad && ` · Depto ${c.unidad}`}</li>)}
          </ul>
        </section>
      )}
      <section className="bloque">
        <h2>Pantallas vistas por día</h2>
        <p className="nota">Máximo del periodo: {tope.toLocaleString("es-PE")}. Pasa el cursor por una barra para ver el día.</p>
        <div className="dias" role="img" aria-label={`Pantallas vistas por día: ${e.porDia.filter((d) => d.valor).map((d) => `${d.nombre} ${d.valor}`).join(", ") || "sin datos"}`}>
          {e.porDia.map((d) => <span key={d.nombre} title={`${d.nombre}: ${d.valor}`}><i style={{ height: `${(d.valor / tope) * 100}%` }} /></span>)}
        </div>
        <p className="eje"><span>{e.porDia[0].nombre}</span><span>{e.porDia[e.porDia.length - 1].nombre}</span></p>
      </section>
      <div className="par">
        <Barras titulo="Secciones más vistas" datos={e.secciones} />
        <Barras titulo="Departamentos con más interés" datos={e.departamentos} nota="Fichas abiertas, WhatsApp y formularios." />
        <Barras titulo="Más guardados en favoritos" datos={e.guardados} />
        <Barras titulo="Más compartidos" datos={e.compartidos} nota="Veces que se compartió el enlace del departamento." />
        <Barras titulo="Enlaces de asesores" datos={e.asesores} nota="Visitas y formularios que llegaron con ?ref=código." />
        <Barras titulo="Contactos por etapa" datos={e.etapas} nota="Todos los contactos, sin importar el periodo." />
        <Barras titulo="Desde dónde entran" datos={[...e.equipos, ...e.idiomas]} nota="Equipo e idioma de cada visita." />
      </div>
    </>
  );
}
