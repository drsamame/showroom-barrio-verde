import { ruta } from "./ruta";
// Motor del visor 360. Cada vista trae su foto y un mapa con la distancia real de cada punto (medida en el modelo por
// planos/higgsfield/interiores/profundidad.py). Mirando desde el centro se ve igual que la foto; al desplazar un poco
// la cámara, cada píxel busca qué superficie ve desde ahí, y lo cercano y lo lejano se separan como en un espacio real.

export const RAD = Math.PI / 180;
export const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
/** Diferencia de ángulos llevada a -180..180. */
export const vuelta = (g: number) => ((((g + 180) % 360) + 360) % 360) - 180;
// Rumbo: 0 = norte, 90 = este. Inclinación: positiva hacia arriba. Ejes: x este, y norte, z arriba.
export const direccion = (rumbo: number, incl: number) => [
  Math.sin(rumbo * RAD) * Math.cos(incl * RAD), Math.cos(rumbo * RAD) * Math.cos(incl * RAD), Math.sin(incl * RAD),
];
export const punto = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function camaraDe(c: { rumbo: number; incl: number; fov: number }, w: number, h: number) {
  const f = direccion(c.rumbo, c.incl);
  const r = [Math.cos(c.rumbo * RAD), -Math.sin(c.rumbo * RAD), 0];
  const a = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  // El campo visual se mide sobre el lado largo de la ventana, para que en el celular no quede un tubo.
  const t = Math.tan((c.fov * RAD) / 2);
  return { f, r, a, tx: w >= h ? t : (t * w) / h, ty: w >= h ? (t * h) / w : t };
}

const ANCHO_MAPA = 1536, ALTO_MAPA = 768;

const VERTICES = "attribute vec2 p; varying vec2 q; void main() { q = p; gl_Position = vec4(p, 0.0, 1.0); }";
// Imagen equirectangular: el centro mira al norte.
// El mapa guarda la inversa de la distancia (1 = 0,5 m). Para cada píxel se recorre su rayo desde lo cercano (w = 1/s
// alto) hacia el infinito (w = 0) hasta que cruza una superficie. Si el cruce es un salto brusco, el rayo pasa por
// detrás de un borde: sigue buscando y, si no encuentra nada, rellena lo destapado con el fondo de junto al borde.
const PIXELES = (pasos: number) => `precision highp float; varying vec2 q; uniform vec3 f, r, a, o; uniform sampler2D img, rel, tope; uniform float relieve;
vec2 uv(vec3 d) { return vec2(atan(d.x, d.y) / 6.28318530718 + 0.5, 0.5 - asin(clamp(d.z, -1.0, 1.0)) / 3.14159265359); }
// Cuánto está la superficie por delante del punto w del rayo (>= 0: el punto ya la cruzó).
float resta(vec3 d, float w) {
  vec3 v = d + o * w;
  float n = length(v);
  return texture2D(rel, uv(v / n)).r * 2.0 - w / n;
}
void main() {
  vec3 d = normalize(f + r * q.x + a * q.y);
  float w = 0.0;
  if (relieve > 0.5) {
    // Solo hace falta buscar hasta lo más cercano que hay alrededor de esta dirección.
    float desde = min(texture2D(tope, uv(d)).r * 2.2 + 0.02, 1.9);
    float antes = desde, relleno = -1.0;
    bool cruzado = false, hallado = false;
    for (int i = 1; i < ${pasos}; i++) {
      float aqui = desde * (1.0 - float(i) / ${pasos - 1}.0);
      bool ahora = resta(d, aqui) >= 0.0;
      if (ahora && !cruzado) {
        float lejos = aqui, cerca = antes;
        for (int k = 0; k < 5; k++) {
          float medio = 0.5 * (lejos + cerca);
          if (resta(d, medio) >= 0.0) lejos = medio; else cerca = medio;
        }
        if (resta(d, lejos) < 0.035) { w = lejos; hallado = true; break; }
        if (relleno < 0.0) relleno = cerca;
      }
      cruzado = ahora;
      antes = aqui;
    }
    if (!hallado && relleno >= 0.0) w = relleno;
  }
  gl_FragColor = texture2D(img, uv(normalize(d + o * w)));
}`;

const CELDAS = 64; // columnas de la tabla de "lo más cercano por zona"

/** Para cada zona de la esfera, la mayor inversa de distancia en ella y en sus vecinas. */
function topes(mapa: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = ANCHO_MAPA;
  c.height = ALTO_MAPA;
  const x = c.getContext("2d", { willReadFrequently: true });
  if (!x) return null;
  x.drawImage(mapa, 0, 0);
  const datos = x.getImageData(0, 0, ANCHO_MAPA, ALTO_MAPA).data;
  const filas = CELDAS / 2, lado = ANCHO_MAPA / CELDAS;
  const zona = new Uint8Array(CELDAS * filas);
  for (let y = 0; y < ALTO_MAPA; y++) {
    for (let i = 0; i < ANCHO_MAPA; i++) {
      const k = Math.floor(y / lado) * CELDAS + Math.floor(i / lado), v = datos[(y * ANCHO_MAPA + i) * 4];
      if (v > zona[k]) zona[k] = v;
    }
  }
  const sal = new Uint8Array(zona.length);
  for (let j = 0; j < filas; j++) {
    // Cerca de los polos las columnas se juntan: se mira la fila entera.
    const ancho = j < 4 || j >= filas - 4 ? CELDAS / 2 : 2;
    for (let i = 0; i < CELDAS; i++) {
      let m = 0;
      for (let dj = -2; dj <= 2; dj++) {
        const jj = limitar(j + dj, 0, filas - 1);
        for (let di = -ancho; di <= ancho; di++) m = Math.max(m, zona[jj * CELDAS + ((i + di + CELDAS) % CELDAS)]);
      }
      sal[j * CELDAS + i] = m;
    }
  }
  return sal;
}

export function preparar(lienzo: HTMLCanvasElement) {
  const gl = lienzo.getContext("webgl", { antialias: false });
  if (!gl) return null;
  // En pantallas chicas se dan menos pasos y se dibuja a menor densidad para que el movimiento siga fluido.
  const chica = Math.min(window.innerWidth, window.innerHeight) < 700;
  const alta = (gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision ?? 0) > 0;
  if (!alta) return null;
  const programa = gl.createProgram();
  for (const [tipo, fuente] of [[gl.VERTEX_SHADER, VERTICES], [gl.FRAGMENT_SHADER, PIXELES(chica ? 18 : 24)]] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, fuente);
    gl.compileShader(s);
    gl.attachShader(programa, s);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null;
  gl.useProgram(programa);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(programa, "p");
  gl.enableVertexAttribArray(p);
  gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);

  const u = (n: string) => gl.getUniformLocation(programa, n);
  // Sin mipmaps ni repetición: las imágenes no tienen lados potencia de dos. La foto y el mapa van suavizados (sin
  // suavizar el mapa los bordes salen con dientes y motas sueltas); la tabla de topes no.
  const capas = [gl.LINEAR, gl.LINEAR, gl.NEAREST].map((filtro, n) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, filtro], [gl.TEXTURE_MAG_FILTER, filtro]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  });
  gl.uniform1i(u("img"), 0);
  gl.uniform1i(u("rel"), 1);
  gl.uniform1i(u("tope"), 2);
  const f = u("f"), r = u("r"), a = u("a"), o = u("o"), relieve = u("relieve");
  let cargada = false, conMapa = false;
  // Una foto más ancha que lo que soporta la tarjeta gráfica (algunos celulares: 4096) se subiría en negro. Se reduce
  // al límite del dispositivo; en pantallas chicas también, para no gastar ~100 MB de memoria con fotos de 8192.
  const LIMITE_TEXTURA = Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE) as number, chica ? 4096 : 8192);
  const subir = (n: number, imagen: HTMLImageElement) => {
    gl.activeTexture(gl.TEXTURE0 + n);
    gl.bindTexture(gl.TEXTURE_2D, capas[n]);
    let fuente: HTMLImageElement | HTMLCanvasElement = imagen;
    if (imagen.naturalWidth > LIMITE_TEXTURA) {
      const lienzoRed = document.createElement("canvas");
      lienzoRed.width = LIMITE_TEXTURA;
      lienzoRed.height = Math.round((imagen.naturalHeight * LIMITE_TEXTURA) / imagen.naturalWidth);
      const ctx = lienzoRed.getContext("2d");
      if (ctx) { ctx.imageSmoothingQuality = "high"; ctx.drawImage(imagen, 0, 0, lienzoRed.width, lienzoRed.height); fuente = lienzoRed; }
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, fuente);
  };

  return {
    listo: () => cargada,
    conProfundidad: () => conMapa,
    cargar(imagen: HTMLImageElement, mapa: HTMLImageElement | null) {
      subir(0, imagen);
      const zonas = mapa && mapa.naturalWidth === ANCHO_MAPA && mapa.naturalHeight === ALTO_MAPA ? topes(mapa) : null;
      conMapa = !!zonas;
      if (zonas) {
        subir(1, mapa!);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, capas[2]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, CELDAS, CELDAS / 2, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, zonas);
      }
      cargada = true;
    },
    dibujar(v: ReturnType<typeof camaraDe>, ojo: number[]) {
      if (!cargada) return;
      const densidad = Math.min(window.devicePixelRatio || 1, conMapa && Math.hypot(...ojo) > 0 ? (chica ? 1.35 : 1.6) : 2);
      const ancho = Math.round(lienzo.clientWidth * densidad), alto = Math.round(lienzo.clientHeight * densidad);
      if (lienzo.width !== ancho || lienzo.height !== alto) { lienzo.width = ancho; lienzo.height = alto; }
      gl.viewport(0, 0, ancho, alto);
      gl.uniform3fv(f, v.f);
      gl.uniform3fv(r, v.r.map((n) => n * v.tx));
      gl.uniform3fv(a, v.a.map((n) => n * v.ty));
      gl.uniform3fv(o, ojo);
      gl.uniform1f(relieve, conMapa && Math.hypot(...ojo) > 0 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
export type Motor = NonNullable<ReturnType<typeof preparar>>;

const pedidas = new Map<string, Promise<HTMLImageElement>>();
function traer(src: string) {
  let p = pedidas.get(src);
  if (!p) {
    p = new Promise((bien, mal) => {
      const i = new Image();
      i.onload = () => bien(i);
      i.onerror = () => { pedidas.delete(src); mal(new Error(src)); };
      i.src = src;
    });
    pedidas.set(src, p);
  }
  return p;
}

/** Deja una foto ya bajada (de la pantalla de precarga) en la memoria del visor: abrir la vista no vuelve a pedirla. */
export function guardar(src: string, bytes: Blob) {
  if (pedidas.has(src)) return pedidas.get(src)!.then(() => {});
  const url = URL.createObjectURL(bytes);
  const p = new Promise<HTMLImageElement>((bien, mal) => {
    const i = new Image();
    i.onload = () => bien(i);
    i.onerror = () => { pedidas.delete(src); URL.revokeObjectURL(url); mal(new Error(src)); };
    i.src = url; // la imagen se queda con esta dirección: no se libera mientras viva
  });
  pedidas.set(src, p);
  return p.then(() => {});
}

/** Foto y mapa de distancias de una vista. Sin mapa la vista se muestra igual, sin efecto 3D. */
export function recurso(e: { id: string; imagen: string; origen?: string }) {
  // Las vistas de terceros no tienen mapa: no se pide.
  const mapa = e.origen ? Promise.resolve(null) : traer(ruta(`/360/prof/${e.id}.webp`)).catch(() => null);
  return Promise.all([traer(e.imagen), mapa] as const);
}
