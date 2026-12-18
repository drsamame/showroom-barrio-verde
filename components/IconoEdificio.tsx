/** El edificio de la navegación: la torre de frente, con sus ventanas y la puerta, entre dos construcciones bajas. Mismo
    tamaño que el dron para que los botones de la fila se vean parejos. */
export default function IconoEdificio() {
  const lleno = { fill: "currentColor", stroke: "none" };
  const linea = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="icono-edificio" viewBox="0 0 64 40" aria-hidden="true">
      {/* construcciones vecinas */}
      <path d="M21 36V22H11v14M43 36V17h10v19" strokeWidth="1.6" opacity=".55" style={linea} />
      {/* la torre */}
      <path d="M22 36V6l10-3.500L42 6v30" strokeWidth="1.8" style={linea} />
      {/* ventanas */}
      <g style={lleno}>
        <rect x="26" y="9.500" width="4" height="4" rx=".6" />
        <rect x="34" y="9.500" width="4" height="4" rx=".6" />
        <rect x="26" y="16" width="4" height="4" rx=".6" />
        <rect x="34" y="16" width="4" height="4" rx=".6" />
        <rect x="26" y="22.500" width="4" height="4" rx=".6" />
        <rect x="34" y="22.500" width="4" height="4" rx=".6" />
      </g>
      {/* puerta y suelo */}
      <path d="M29.500 36v-5h5v5" strokeWidth="1.6" style={linea} />
      <path d="M5 36.500h54" strokeWidth="1.8" style={linea} />
    </svg>
  );
}
