import geometria from "@/data/geometria.json";
import type { Unidad } from "@/lib/types";
import { ruta } from "@/lib/ruta";

const zonas = geometria.zonas as Record<string, string>;

/** Recorte de la planta alrededor del departamento, con un poco de aire para que no se corten sus muros. */
const encuadre = (puntos: string) => {
  const p = puntos.split(" ").map((s) => s.split(",").map(Number));
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
  const x = Math.min(...xs) - 30, y = Math.min(...ys) - 30;
  return `${x} ${y} ${Math.max(...xs) + 30 - x} ${Math.max(...ys) + 30 - y}`;
};

/** La planta del departamento resaltada, con sus vecinos atenuados. `id` distingue su recorte en la página. */
export default function Recorte({ unidad, id }: { unidad: Unidad; id: string }) {
  const puntos = zonas[unidad.posicion];
  const planta = { href: ruta(`/plantas/${unidad.piso}.svg`), x: "150", y: "570", width: "1170", height: "940" };
  return (
    <svg viewBox={encuadre(puntos)} aria-hidden="true">
      <defs><clipPath id={id}><polygon points={puntos} /></clipPath></defs>
      <image className="vecinos" {...planta} />
      <polygon points={puntos} />
      <image className="propio" {...planta} clipPath={`url(#${id})`} />
    </svg>
  );
}
