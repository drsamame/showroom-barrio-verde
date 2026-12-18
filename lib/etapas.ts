export const ETAPAS = ["nuevo", "contactado", "visita", "separado", "vendido", "descartado"] as const;
export type Etapa = (typeof ETAPAS)[number];
export const NOMBRE_ETAPA: Record<Etapa, string> =
  { nuevo: "Nuevo", contactado: "Contactado", visita: "Visita agendada", separado: "Separado", vendido: "Vendido", descartado: "Descartado" };

export interface Contacto {
  id: string;
  fecha: string;
  nombre: string;
  celular: string;
  correo: string;
  unidad: string;
  mensaje: string;
  idioma: "es" | "en";
  etapa: Etapa;
  notas: string;
  cita?: string; // visita pedida: "AAAA-MM-DD HH:00", hora de Lima
  favoritos?: string[]; // departamentos que marcó en el showroom
  ref?: string; // asesor cuyo enlace usó
  aviso?: { canal: "correo" | "telegram"; ok: boolean }[]; // avisos al equipo por un contacto nuevo
  visita?: string; // id anónimo de su recorrido, para armar el contexto del CRM
  crm?: { estado: "enviado" | "fallo"; intentos: number; fecha: string; error?: string }; // envío al CRM del cliente
}
