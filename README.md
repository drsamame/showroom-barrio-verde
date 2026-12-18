# Showroom Barrio Verde 2, Mendiburu Tovar (MVP)

## Ejecutar
```bash
npm install
```
```bash
npm run dev
```
- Showroom: `http://localhost:3000`
- Panel: `/admin`, con inicio de sesión en Keycloak (ver abajo). Pestañas Resumen (estadísticas), Contactos (CRM) e Inventario (estados y precios).

## Acceso al panel (Keycloak)
Copiar `.env.example` a `.env.local` y completar los valores. Para probar en local (Docker):
```bash
docker compose --env-file .env.local -f keycloak/compose.yaml up -d
```
- Consola de Keycloak: `http://localhost:8080` (usuario `admin`, clave `KEYCLOAK_ADMIN_PASSWORD`).
- `keycloak/realm.json` crea el realm `barrio-verde`, el cliente `showroom-admin` y dos usuarios de prueba con la clave
  `KEYCLOAK_DEMO_PASSWORD`: `admin-demo`, `gerencia-demo`, `ventas-demo` y `visitante-demo` (sin rol, sin permiso). Solo se importa la primera vez;
  para que un Keycloak ya creado reciba los roles nuevos, borrarlo con `down` o crear a mano los roles y usuarios.
- Con tu propio Keycloak: crear un cliente confidencial (flujo estándar, PKCE S256), con la URL de retorno
  `APP_URL/api/auth/callback`, la de salida `APP_URL/`, y el rol de `KEYCLOAK_ROLE` para quien pueda editar. Cambiar
  `APP_URL` y `KEYCLOAK_*`. Fuera de esta máquina Keycloak debe usar HTTPS.
- La sesión dura 30 minutos; un rol quitado en Keycloak deja de valer al vencer.
- Abrir el showroom por la misma dirección que dice `APP_URL` (por defecto, el puerto 3123).

## Roles del panel

Tres roles de Keycloak (nombres en `KEYCLOAK_ROLE` y, opcionales, `KEYCLOAK_ROLE_GERENCIA` / `KEYCLOAK_ROLE_VENTAS`). Un usuario puede tener varios; vale la unión de sus permisos. Se leen del token al iniciar sesión (duran 30 min). Los permisos están en `lib/permisos.ts` y se revisan en el servidor, no solo en las pantallas.

| | Administrador | Gerencia | Ventas |
|---|---|---|---|
| Resumen y estadísticas | sí | sí | no |
| Contactos | ver, editar, borrar | solo ver | ver y editar |
| Inventario (tabla, CSV, historial) | ver y editar | solo ver | ver y editar |
| Promociones | ver y editar | ver y editar | solo ver |

## Contacto, CRM y estadísticas
- El formulario del menú «Contacto» (`components/Contacto.tsx`) guarda en `data/contactos.json` (datos personales; no se versiona). Ya no usa el formulario de Bélgica: queda el enlace «Abrir en belgica.pe».
- `/admin?ver=contactos`: etapa, notas, WhatsApp y borrado de cada contacto. No hay aviso por correo: hay que entrar a mirar.
- `/admin`: estadísticas de 7, 30 o 90 días desde `data/visitas.jsonl` (`lib/estadisticas.ts`). «Visitas», equipo e idioma solo cuentan registros nuevos; WhatsApp y brochure se cuentan al pulsar, no confirman que se envió un mensaje.
- Google Analytics (opcional): poner `NEXT_PUBLIC_GA_ID` en `.env.local` y volver a compilar. Pide permiso al visitante y no carga nada antes. Sus informes se ven en Google, no en el panel.

## Promociones y engagement

- **Promociones** (`/admin` → Promociones): título y detalle en español (y en inglés, opcional), departamentos a los que aplica (vacío = todos) y fecha de fin. Se guardan en `data/promos.json` (no se versiona) y el showroom muestra solo las activas y no vencidas: franja en la lista, etiqueta «Promo» en cada ficha y detalle en el plano.
- **Favoritos**: corazón en la ficha y en la lista, filtro «Solo favoritos». Viven en el navegador del visitante (`localStorage`); si deja sus datos, los favoritos viajan con el contacto.
- **Compartir**: enlace directo al departamento (`/?depto=1203`). Con `?ref=ana` se recuerda el asesor durante la visita y queda en las visitas y en los contactos (panel → «Enlaces de asesores»).
- **Visita a la sala de ventas**: el formulario permite elegir día (hasta 120 días) y hora (9 a 18, hora de Lima). Aparece en el contacto y en «Próximas visitas» del Resumen.
- El Resumen suma favoritos, compartidos, visitas pedidas y los departamentos más guardados y compartidos.

## Aviso de contactos nuevos

Cuando llega un contacto, el equipo puede recibir un aviso por **correo** (Resend, por HTTPS) y/o por **Telegram** (bot). Cada canal se enciende solo si están todas sus variables en `.env.local` (ver `.env.example`: `NOTIFY_RESEND_API_KEY`, `NOTIFY_EMAIL_FROM`, `NOTIFY_EMAIL_TO` y `NOTIFY_TELEGRAM_TOKEN`, `NOTIFY_TELEGRAM_CHAT_ID`). El aviso lleva nombre, celular, correo, departamento, visita pedida, favoritos, asesor, mensaje y el enlace al panel; el visitante no espera su envío. En el panel, cada contacto muestra si cada aviso salió o falló. Estos datos personales pasan por Resend o Telegram: tenerlo en cuenta en la política de privacidad. Para WhatsApp haría falta la API de WhatsApp Business (con costo y plantillas aprobadas); no está incluida.

## Inventario por Excel y historial

`/admin` → Inventario: «Descargar CSV» baja los 49 departamentos (separador `;` y acentos correctos en Excel). Se editan `estado`, `precio_usd` y `premium` (si/no); `piso`, `tipo`, `area_m2` y `dormitorios` son de referencia y se ignoran al subir. «Importar CSV» muestra primero qué cambiaría; si alguna fila tiene error (departamento inexistente o repetido, estado o precio no válidos) no se guarda nada. Acepta precios como `250000`, `250,000` o `250.000`. Cada cambio de estado, precio o premium, desde el CSV o desde la tabla, queda en `data/historial.jsonl` con fecha y usuario, y se ve en «Últimos cambios».

## Envío al CRM del cliente

Cada contacto del formulario se guarda en el panel y, si `CRM_WEBHOOK_URL` está definida, se envía además por POST (JSON) al CRM del cliente, sin hacer esperar al visitante. `CRM_WEBHOOK_SECRET` (opcional) firma el envío en la cabecera `x-showroom-firma` (`sha256=` + HMAC-SHA256 del cuerpo). Solo se acepta `https` (o `http` en localhost, para pruebas).

El JSON trae nombre, celular, correo, departamento, mensaje, idioma, visita pedida, favoritos, asesor y un bloque `contexto` (departamentos y secciones vistos, pantallas, minutos, clics a WhatsApp, dispositivo). En el panel, cada contacto muestra si el envío funcionó y permite reenviarlo. Si el CRM usa otro formato (HubSpot, Zoho, Kommo…), se adapta `carga()` en `lib/crm.ts` o se pone un conector (Zapier, Make, n8n) en medio.

## Datos
- `data/unidades.base.json`: 49 departamentos. Áreas según la memoria descriptiva; estados de ejemplo y precios vacíos.
- `data/units.json`: cambios guardados desde `/admin`.
- `data/visitas.jsonl`: registro anónimo de pantallas consultadas.
- `lib/i18n.ts`: textos, dirección y número de WhatsApp (`PROYECTO.whatsapp`). `enlaceWhatsApp` arma el enlace con el
  mensaje escrito: uno general en la barra y otro con el número de departamento en la ficha (`components/WhatsApp.tsx`,
  icono verde y «Contactar»; en teléfonos, la barra deja solo el icono). La portada y la vista 360 no lo tienen.
- `data/geometria.json` y `public/plantas/`: generados con `../planos/web.py`. `public/exterior/`: con `../planos/video.py`.

## Menú y secciones
El botón «Menú» abre el panel lateral (`components/Menu.tsx`), con WhatsApp y teléfono al pie.

| Entrada | Qué abre |
|---|---|
| Exterior | La fachada |
| Áreas sociales | `components/Areas.tsx`: renders de la web de Bélgica y, donde existe, la vista 360 propia |
| Departamentos | `components/Departamentos.tsx`: fichas de lo que está en venta con filtros a la vista (dormitorios, pisos y departamentos múltiples, orden, «Más filtros»). Selector (`components/Modos.tsx`): Lista y Pisos (`components/Piso.tsx`). También la abre «Ver departamentos» en la fachada |
| Ubicación | `components/Ubicacion.tsx`: mapa propio (MapLibre con los colores del showroom) y recorrido a pie a nueve lugares |
| Contacto | `components/Contacto.tsx`: el formulario «Cotizar» de Bélgica (POWr); lo enviado les llega a ellos |
| Ver la intro | La portada |
| Brochure | El PDF publicado por Bélgica, en otra pestaña |

- Filtros: en la lista y en la vista de piso, «Más filtros» (`components/Filtros.tsx`, reglas en `lib/filtros.ts`) abre
  frente, «solo disponibles», «solo dúplex» y, en el piso, altura (bajos 2–5, medios 6–9, altos 10–12). Todo sale del
  inventario: lo que se cambie en `/admin` se refleja ahí.
- Comparador (`components/Comparar.tsx`): dos departamentos cualesquiera, también vendidos, con sus plantas a la misma
  escala (o fotos, si son X03), datos fila por fila y diferencia de área. De los dúplex se ve un nivel. Registra la
  pareja consultada en `data/visitas.jsonl`.
- 360 partido (`components/Ambientes.tsx`): dos ambientes a la vez, con parejas listas (dormitorios, baños, sala y
  cocina) o cualquiera por lado, y giro juntos o libre. Se abre desde el comparador y desde el 360 del X03. Hoy compara
  ambientes del X03; si se agregan panoramas de otro tipo, aparece el selector de departamento. La mirada inicial de
  cada ambiente está en `MIRADA`.
- Vistas previas (`components/VistaPrevia.tsx`): al pasar el cursor asoma una tarjeta y el elegido muestra una galería.
  Solo el X03 tiene fotos (`public/previas/`, recortes de los panoramas de Praux3D; mismas condiciones de autorización);
  los demás muestran su planta. «Premium» se marca por departamento con la casilla de `/admin` (de partida, los que tienen azotea: 1201 y 1205).
- Las imágenes de las áreas, el brochure y el formulario se cargan desde servidores de Bélgica y POWr, y el mapa desde
  OpenFreeMap: sin internet no se ven. Direcciones en `lib/i18n.ts` (`PROYECTO`) y `lib/entorno.ts`.
- Minutos y distancias de `lib/entorno.ts`: tomados de Google Maps el 05/12/2026. Si se cambia un lugar, anotarlos de
  nuevo. El mapa no los calcula: la franja y la lista muestran esos valores.
- Mapa: teselas de OpenFreeMap (gratis, sin clave ni garantía de servicio), estilo en `lib/mapa.ts`. La atribución de la
  esquina es obligatoria. «Abrir en Google Maps» sigue llevando a Google.
- Punto y trazo de cada lugar: `lib/rutas.json`, consultados una vez (07/12/2026) a Nominatim y al enrutador a pie de
  OpenStreetMap. El trazo es referencial y no siempre coincide con el de Google: en el LUM mide 1,46 km frente a 2,0 km.
  La Huaca está recortada a mano. Para un lugar nuevo hay que agregar su entrada con el mismo `nombre`.
- `public/mapa/maplibre-gl-worker.mjs` es una copia de la librería; `npm install` la renueva (`postinstall`).

## Exterior (videos)
El exterior usa estos archivos de `public/exterior/`:

| Archivo | Qué es |
|---|---|
| `entrada.mp4` | Desde la vista aérea hasta la esquina |
| `giro.mp4` | De la esquina al frente. Se arrastra en ambos sentidos |
| `vista-a.webp` | Frente |
| `vista-b.webp` | Esquina: primera pantalla tras la entrada y fondo de la portada |
| `vista-a-dia.webp` y `vista-b-dia.webp` | Activan el botón "Ver de día". Sin video: de día las vistas se cambian con un fundido. La portada termina en `vista-b-dia.webp`: sin ella se quedaría apagada |

Para reemplazarlos, guardar `entrada.mp4`, `giro.mp4`, `foto_esquina.png` y `foto_frente.png` (de día, además, `foto_esquina_dia.png` y `foto_frente_dia.png`) en `../planos/higgsfield/entregas/` y ejecutar desde `planos/` (requiere ffmpeg y cwebp; las imágenes de la web salen siempre en WebP). Una entrega sin fotos de día quita las anteriores:
```bash
python3 video.py
```
- Los videos y las fotos actuales se generaron en Higgsfield el 26/11/2026 a partir de las bases del modelo. El entorno es referencial, no el real. Los videos aún muestran un poste delante del edificio que en las fotos se borró.
- Portada (`components/Portada.tsx`): la Vista B desenfocada amanece (de noche con las ventanas encendidas al pleno día);
  al pulsar play el botón se anima, la portada se oscurece sin enfocarse y desde ahí aparece el video
  (`components/Vuelo.tsx`). Las ventanas se detectan por color dentro de `ZONA` (`../planos/luces.py`): si cambia el
  encuadre, ajustarla. `video.py` rehace la foto de noche y las capas. En horizontal el eje del
  edificio (53,1 % del ancho de la foto) queda al centro: `.intro .escenario` en `app/globals.css`. Si cambia el encuadre
  de la foto, ajustar ese valor. Textos en `lib/i18n.ts`.
- Fachada (`components/Exterior.tsx`): repite el lenguaje de la portada (botón «Menú» arriba, nombre abajo a la
  izquierda y, a la derecha, el pie con el giro y el cambio día/atardecer). Los indicadores de piso son un punto, un filete
  y una tarjeta pequeña traslúcida que se pone gris con sombra al pasar por la tarjeta o su punto (sin play). Las tres
  forman una columna al lado de la fachada donde están los puntos (izquierda en la Vista B, derecha en la A). La tarjeta va
  en HTML para no crecer con la foto; las de la derecha suben solas si pisarían el pie (`medidas`).
  La interfaz espera a que se vaya el video de entrada. En vertical o hasta 560 px, la foto va arriba con los puntos y las
  tarjetas pasan a una lista debajo; una ventana apaisada conserva la composición de escritorio, para que el giro no
  quede bajo el borde. De día no hay video de giro: las vistas se cambian con un fundido.
- Selección en el plano (`components/Piso.tsx`): al elegir un departamento el plano se acerca, el resto se oscurece y
  flota la ficha (en el teléfono sube desde abajo). Debajo: volver al exterior y anterior/siguiente por todo lo no
  vendido del edificio. Las calles de los lados, «Frente a» (`FRENTE`) y la flecha del norte (planta girada 45°) salen
  del plano de ubicación (`../planos/Ubicacion.dxf`).
- Piso con render (por ahora solo el 7): botón «3D / Planta» (`components/useGiro.ts`). Las imágenes (`public/iso/`),
  los cuadros del giro y las matrices que colocan las zonas encima (`data/iso.json`) los genera, desde `../planos/`,
  `Blender --background mendiburu.blend --python isometrico.py` (con `-- --prueba` saca solo dos imágenes pequeñas).
  Muebles y acabados son una propuesta: la vista lo dice. En el teléfono se empieza desde arriba.
- El plano por piso (`components/Piso.tsx`) usa el mismo lenguaje. Las acciones
  llevan el disco crema (`components/Sello.tsx`). El número del 01 en el plano tiene posición fija (`ROTULOS`) porque su
  zona es en L. La vista 360 conserva el diseño anterior.
- Logo: `public/logo-barrio-verde-2.svg`, versión crema entregada el 05/12/2026 (portada, fachada, menú y plano por piso). Va en SVG,
  no en WebP, porque es vectorial.
- Colores: salvia `#607056` y crema `#efece8`, tomados de la página oficial del proyecto; el resto de la paleta sale de
  las variables `:root` de `app/globals.css`. Las tipografías oficiales no se usan: pedir los archivos a Bélgica.
- Las zonas clicables (`data/geometria.json`) salen de las cámaras de las bases `higgsfield/solo_edificio/`. Si el video generado mueve o deforma el edificio, quedan desalineadas.
- El barrio y la vegetación generados no son los reales: son imagen referencial.
- Guía para generar fotos y videos: `../planos/higgsfield/INSTRUCCIONES.md`.

## Recorrido 360
- `components/Recorrido.tsx` (pantalla) y `lib/visor360.ts` (motor WebGL).
- `public/360/ID.webp`: panorama. `public/360/prof/ID.webp`: mapa de distancias (1536 x 768, sin pérdida) que da el
  efecto 3D. Si falta o no corresponde a la foto, la vista se ve plana o con bordes dobles: regenerar ambos juntos.
- `data/recorrido.json` lo escribe `../planos/interiores.py`; cómo rehacer todo: `../planos/decoracion.md`.
- El botón "Efecto 3D" apaga el movimiento; empieza apagado si el sistema pide reducir animaciones.

## Antes de publicar
- Publicar la política de privacidad y enlazarla junto a la casilla del formulario; revisar con Bélgica las obligaciones de protección de datos (Ley 29733).
- Definir `CRM_WEBHOOK_URL` con el CRM del cliente y probar un contacto real de punta a punta.
- `data/contactos.json` vive en disco y sin copia de seguridad: usar un servidor con disco y respaldo, o una base de datos.
- `data/historial.jsonl` también vive en disco: respaldarlo junto con `data/units.json`.
- Vaciar `data/visitas.jsonl`: tiene las visitas de las pruebas.
- Reponer un aviso de imagen referencial: el 05/12/2026 se quitó a pedido, pero el barrio es generado con IA y los
  estados de los departamentos son de ejemplo.
- Autorización escrita para usar los planos.
- `data/units.json` y `data/visitas.jsonl` se escriben en disco: no persisten en hosting sin disco (por ejemplo Vercel). Usar un servidor con disco o cambiar `lib/store.ts` a una base de datos.
- La ruta de visitas no limita la frecuencia de envíos: agregar límite.
- No usar el Keycloak de prueba ni sus usuarios: va en modo desarrollo. Generar `AUTH_SECRET` y secreto de cliente nuevos.

## Pendiente
- Plantas: `../planos/reparar.py` recupera tres bloques que la conversión a DXF dejó vacíos (`../planos/reparados.json`): el 204, una pieza del 1204 y una puerta del piso 1 en Mendiburu.
- Confirmar con el cliente a quién pertenecen el recinto sin puerta bajo el 204 y el cuarto con puerta al pasillo junto al X02.
- Zonas clicables: revisadas a la vista sobre las plantas, son aproximadas (trazadas a mano).
- Confirmar con el cliente: dormitorios de las unidades X05 y diferencias entre planos y memoria (cantidades de X03/X05 y áreas).
- Locales del piso 1 y azotea.
- Detallar cada sección del menú (se hará vista por vista).
- Confirmar tipologías: el formulario de Bélgica lista áreas y dormitorios distintos a los de `data/unidades.base.json`
  (por ejemplo 72,11 m² como 2 dormitorios, aquí X05 sin dato; 76,69 contra 75,69; dúplex de 136 m²).
- Pedir a Bélgica permiso para copiar sus imágenes y el brochure al proyecto.
- Render: los paños con aletas, las barandas metálicas (h 1,10), los vanos y la columna de la esquina salen de los planos (`extraer.py`); la azotea sigue las plantas de azotea y techo. Son estimados el estriado de la columna, el diseño de los barrotes y la profundidad de la piscina. Faltan materiales y colores confirmados. Validación y diferencias pendientes: `../planos/validacion/INFORME.md`.

## Pantalla de precarga

Al abrir la web, `components/Precarga.tsx` tapa todo mientras `lib/precarga.ts` baja a memoria los panoramas 360 (día y noche), el logo y los 12 videos de viaje de día; la lista sale de `recursosDelExterior()` en `components/Recorrido.tsx`. Los 12 viajes de noche siguen bajando en segundo plano ya dentro del recorrido. Con ahorro de datos o conexión 2G solo se bajan los panoramas de día. Si tarda más de 12 s aparece «Entrar ahora». Lo que se baje nuevo (otra vista, otro video) se agrega a esa lista; no hace falta tocar la pantalla.

Lo que no se usa con los interruptores actuales (`SOLO_EXTERIOR`, `OCULTAR_FRENTE`) sigue en su sitio. Lo realmente muerto (panoramas Praux sin versión propia, capas de luces de la portada anterior y los respaldos de código) está en `../_archivo_sin_uso/`.
