// Quién puede qué en el panel. Sin dependencias del servidor: lo usan tanto las rutas como las pantallas.
export const ROLES = ["admin", "gerencia", "ventas"] as const;
export type Rol = (typeof ROLES)[number];
export const NOMBRE_ROL: Record<Rol, string> = { admin: "Administrador", gerencia: "Gerencia", ventas: "Ventas" };

export type Accion =
  | "resumen" | "contactos:ver" | "contactos:editar" | "contactos:borrar"
  | "inventario:ver" | "inventario:editar" | "promos:ver" | "promos:editar";

const MATRIZ: Record<Accion, readonly Rol[]> = {
  resumen: ["admin", "gerencia"],
  "contactos:ver": ["admin", "gerencia", "ventas"],
  "contactos:editar": ["admin", "ventas"],
  "contactos:borrar": ["admin"],
  "inventario:ver": ["admin", "gerencia", "ventas"],
  "inventario:editar": ["admin", "ventas"],
  "promos:ver": ["admin", "gerencia", "ventas"],
  "promos:editar": ["admin", "gerencia"],
};

export const puede = (roles: readonly Rol[] | undefined, accion: Accion) => !!roles?.some((r) => MATRIZ[accion].includes(r));
