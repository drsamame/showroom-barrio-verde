/** El dronecito de la navegación y de los puntos que llevan a una vista aérea: cuadricóptero con hélices y cámara.
    Cada pieza fija su relleno y trazo, para verse igual en la barra y sobre la imagen. */
export default function IconoDron() {
  const lleno = { fill: "currentColor", stroke: "none" };
  const linea = { fill: "none", stroke: "currentColor", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg className="icono-dron" viewBox="0 0 64 40" aria-hidden="true">
      {/* hélices girando: delanteras grandes, traseras más pequeñas y tenues */}
      <g style={lleno}>
        <ellipse cx="12" cy="11" rx="11.5" ry="2.1" opacity=".55" />
        <ellipse cx="52" cy="11" rx="11.5" ry="2.1" opacity=".55" />
        <ellipse cx="21.5" cy="5" rx="7.5" ry="1.4" opacity=".35" />
        <ellipse cx="42.5" cy="5" rx="7.5" ry="1.4" opacity=".35" />
        {/* motores */}
        <rect x="10" y="10.5" width="4" height="7" rx="1.4" />
        <rect x="50" y="10.5" width="4" height="7" rx="1.4" />
        <rect x="20" y="4.8" width="3" height="6" rx="1.2" opacity=".75" />
        <rect x="41" y="4.8" width="3" height="6" rx="1.2" opacity=".75" />
        {/* brazos y cuerpo */}
        <path d="M11 15.2 25 17.4v4.2L12.4 17.8ZM53 15.2 39 17.4v4.2l12.6-3.8ZM21 10.2l8 5-2 2-6.500-5.600ZM43 10.2l-8 5 2 2 6.500-5.600Z" />
        <path d="M24 17.5c0-2.8 3.6-4.5 8-4.5s8 1.7 8 4.5c0 3-2.3 6-4.2 6.8h-7.600C26.300 23.500 24 20.500 24 17.500Z" />
      </g>
      {/* tren de aterrizaje */}
      <path d="M26 23.5 21 34h-4M38 23.5 43 34h4" strokeWidth="1.8" style={linea} />
      {/* cámara colgante */}
      <circle cx="32" cy="29.5" r="5" strokeWidth="1.8" style={linea} />
      <circle cx="32" cy="29.5" r="2.1" style={lleno} />
    </svg>
  );
}
