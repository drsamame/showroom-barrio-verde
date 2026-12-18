import { T, type Idioma } from "@/lib/i18n";

export type Modo = "lista" | "unidades";

/** Las dos maneras de ver las unidades: las fichas y el plano de cada piso. */
export default function Modos({ idioma, actual, ir }: { idioma: Idioma; actual: Modo; ir: (m: Modo) => void }) {
  const t = T[idioma];
  const nombres: Record<Modo, string> = { lista: t.lista, unidades: t.pisos };
  return (
    <nav className="modos" aria-label={t.unidades}>
      {(Object.keys(nombres) as Modo[]).map((m) => (
        <button key={m} aria-current={m === actual ? "page" : undefined} onClick={() => ir(m)}>{nombres[m]}</button>
      ))}
    </nav>
  );
}
