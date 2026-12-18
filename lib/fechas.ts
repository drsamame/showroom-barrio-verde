const zona = "America/Lima";
export const diaLima = (f: string | Date) => new Intl.DateTimeFormat("en-CA", { timeZone: zona }).format(new Date(f));
export const fechaCorta = (f: string) =>
  new Intl.DateTimeFormat("es-PE", { timeZone: zona, day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(f));
