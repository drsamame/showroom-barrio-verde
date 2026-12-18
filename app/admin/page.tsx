import { redirect } from "next/navigation";
import { leerSesion } from "@/lib/auth";
import { leerContactos } from "@/lib/contactos";
import { urlCrm } from "@/lib/crm";
import { diaLima } from "@/lib/fechas";
import { NOMBRE_ROL, puede } from "@/lib/permisos";
import { leerPromos } from "@/lib/promos";
import Contactos from "./Contactos";
import Inventario from "./Inventario";
import Promos from "./Promos";
import Resumen from "./Resumen";

export const dynamic = "force-dynamic";
export const metadata = { title: "Panel · Barrio Verde 2", robots: { index: false, follow: false } };

const PESTANAS = [
  ["resumen", "Resumen", "resumen"], ["contactos", "Contactos", "contactos:ver"],
  ["promos", "Promociones", "promos:ver"], ["inventario", "Inventario", "inventario:ver"],
] as const;

export default async function Admin({ searchParams }: { searchParams: Promise<{ ver?: string; dias?: string }> }) {
  const sesion = await leerSesion();
  if (!sesion) redirect("/api/auth/login");
  const { ver, dias } = await searchParams;
  // Cada usuario ve solo las pestañas que su rol permite; los datos personales solo se leen con permiso.
  const visibles = PESTANAS.filter(([, , accion]) => puede(sesion.roles, accion));
  const pestana = visibles.find(([id]) => id === ver)?.[0] ?? visibles[0]?.[0];
  const contactos = puede(sesion.roles, "contactos:ver") ? (await leerContactos()).reverse() : [];
  return (
    <main className="admin">
      <header>
        <span>{sesion.nombre}{sesion.roles.length > 0 && ` · ${sesion.roles.map((r) => NOMBRE_ROL[r]).join(", ")}`}</span>
        <form action="/api/auth/logout" method="post"><button>Cerrar sesión</button></form>
      </header>
      {!pestana ? <p>Tu usuario no tiene permiso para entrar al panel. Pide que te asignen un rol en Keycloak.</p> : (
        <>
          <nav className="pestanas" aria-label="Secciones del panel">
            {visibles.map(([id, nombre]) => (
              <a key={id} href={`/admin?ver=${id}`} aria-current={id === pestana ? "page" : undefined}>
                {nombre}{id === "contactos" && contactos.some((c) => c.etapa === "nuevo") && <small>{contactos.filter((c) => c.etapa === "nuevo").length}</small>}
              </a>
            ))}
          </nav>
          <h1>{visibles.find(([id]) => id === pestana)![1]}</h1>
          {pestana === "contactos" ? <Contactos inicial={contactos} crmActivo={!!urlCrm() && puede(sesion.roles, "contactos:editar")}
                                                 editar={puede(sesion.roles, "contactos:editar")} borrar={puede(sesion.roles, "contactos:borrar")} />
            : pestana === "inventario" ? <Inventario soloLectura={!puede(sesion.roles, "inventario:editar")} />
            : pestana === "promos" ? <Promos inicial={await leerPromos()} hoy={diaLima(new Date())} soloLectura={!puede(sesion.roles, "promos:editar")} />
            : <Resumen dias={dias === "7" || dias === "90" ? Number(dias) : 30} contactos={contactos} />}
        </>
      )}
    </main>
  );
}
