// Áreas sociales: renders publicados por Bélgica Edificaciones en su página (se cargan desde allí).
const BASE = "https://belgica.pe/wp-content/uploads/2025/03/";
export const AREAS = [
  { id: "lobby", es: "Lobby", en: "Lobby", fotos: ["LOBBY.webp"] },
  { id: "coworking", es: "Coworking", en: "Coworking", fotos: ["COWORKING-1.webp", "COWORKING-2.webp"] },
  { id: "gimnasio", es: "Gimnasio", en: "Gym", fotos: ["GIMNASIO.webp"] },
  { id: "parrillas", es: "Parrillas", en: "Barbecue area", fotos: ["PARRILLA.webp"] },
  { id: "piscina", es: "Piscina", en: "Pool", fotos: ["PISCINA.webp", "PISCINA-V2.webp"] },
].map((a) => ({ ...a, fotos: a.fotos.map((f) => BASE + f) }));

// Lugares cercanos, varios también en el plano de ubicación de Bélgica. Minutos y distancia: ruta a pie de Google Maps
// desde el edificio. `busca` es lo que se le pide a Google al abrirlo: con coordenadas sueltas rotula el negocio más
// próximo. El punto y el trazo que dibuja nuestro mapa están en rutas.json, con la misma clave `nombre`.
export const LUGARES = [
  { nombre: "Mercado La Unión", es: "Compras", en: "Shopping", min: 1, metros: 50, busca: "Mercado La Unión, Av. General Mendiburu 459, Miraflores" },
  { nombre: "Parque Enrique Dunant", es: "Parque", en: "Park", min: 3, metros: 220, busca: "Parque Enrique Dunant, Miraflores" },
  { nombre: "Colegio San Silvestre", es: "Colegio", en: "School", min: 7, metros: 500, busca: "Colegio San Silvestre, Av. Santa Cruz 1251, Miraflores" },
  { nombre: "El Pan de la Chola", es: "Café", en: "Café", min: 7, metros: 550, busca: "El Pan de la Chola, Av. Mariscal La Mar 918, Miraflores" },
  { nombre: "Parque María Reiche", es: "Malecón", en: "Seafront", min: 9, metros: 700, busca: "Parque María Reiche, Miraflores" },
  { nombre: "Wong Óvalo Gutiérrez", es: "Supermercado", en: "Supermarket", min: 17, metros: 1100, busca: "Wong, Av. Santa Cruz 771, Miraflores" },
  { nombre: "Clínica Delgado", es: "Salud", en: "Health", min: 21, metros: 1400, busca: "Clínica Delgado, Miraflores" },
  { nombre: "Huaca Pucllana", es: "Cultura", en: "Culture", min: 23, metros: 1600, busca: "Huaca Pucllana, Miraflores" },
  { nombre: "Lugar de la Memoria (LUM)", es: "Museo", en: "Museum", min: 31, metros: 2000, busca: "Lugar de la Memoria LUM, Miraflores" },
];
