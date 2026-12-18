const ICONOS = {
  play: "M8 5.5 19 12 8 18.5Z",
  salir: "M7 17 17 7M9 7h8v8",
};

/** El disco crema del play de la portada, para las acciones de las otras pantallas (va dentro de un .accion). */
export default function Sello({ icono }: { icono: keyof typeof ICONOS }) {
  return (
    <i className={`sello ${icono}`} aria-hidden="true">
      <svg viewBox="0 0 24 24"><path d={ICONOS[icono]} /></svg>
    </i>
  );
}
