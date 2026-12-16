/* La foto de fondo, su recorte, los colores automáticos y el dibujo de la hora. */
"use strict";

/* ---------- El diseño ----------
   Lo que eliges en el modo edición. Se guarda en guardado.json y manda sobre config.js.
     fondo    foto de datos/fondos
     fotos    ajustes de cada foto: { profundidad, color, letras }
     hora     { estilo, fuente, grosor, tamano, x, y, vidrio, deformar }
     widgets  sitio y tamaño de cada widget del modo reloj: { x, y, ancho, alto }
     tablero  casillas de cada widget del otro modo: { columna, fila, ancho, alto } */
const ORIGINAL = "@original";
const FUENTES = { "Barlow Condensed": "Clásica", "Inter": "Moderna", "Nunito": "Redonda", "Source Serif 4": "Elegante" };
const ESTILOS = { solido: "Sólido", contorno: "Contorno", degradado: "Degradado", vidrio: "Vidrio" };

let diseno = {};
const esObjeto = (o) => Boolean(o) && typeof o === "object" && !Array.isArray(o);
const entre = (n, min, max) => Math.min(Math.max(n, min), max);
const numero = (n, min, max, normal) => Number.isFinite(n) ? entre(n, min, max) : normal;
const esColor = (c) => /^#[0-9a-f]{6}$/i.test(c);

function ponerDiseno(d) {
  diseno = esObjeto(d) ? d : {};
  for (const k of ["fotos", "hora", "widgets", "tablero"]) if (!esObjeto(diseno[k])) diseno[k] = {};
  if (typeof diseno.fondo !== "string" || !diseno.fondo) diseno.fondo = cImagenes.fondoElegido || "";
}
ponerDiseno({});

// Cada dato de la hora: primero lo elegido en pantalla, luego config.js, luego lo normal.
function hora() {
  const h = diseno.hora;
  return {
    estilo: ESTILOS[h.estilo] ? h.estilo : ESTILOS[cReloj.estilo] ? cReloj.estilo : "solido",
    fuente: h.fuente || cReloj.fuente || "Barlow Condensed",
    grosor: numero(h.grosor ?? cReloj.grosor, 100, 900, 600),
    tamano: numero(h.tamano ?? cReloj.tamano, 8, 70, 38),
    x: numero(h.x ?? cReloj.horizontal, 0, 100, 50),
    y: numero(h.y ?? cReloj.arriba, 0, 90, 13.5),
    vidrio: numero(h.vidrio ?? cReloj.vidrioIntensidad, 0, 1, 0.15),
    deformar: (h.deformar ?? cReloj.vidrioDeformar) !== false,
  };
}

const claveFoto = () => diseno.fondo || ORIGINAL;
function ajusteFoto(nombre) {
  const deConfig = (cImagenes.porFoto || {})[diseno.fondo] || {};
  return (diseno.fotos[claveFoto()] || {})[nombre] ?? deConfig[nombre];
}
function cambiarAjusteFoto(nombre, valor) {
  diseno.fotos[claveFoto()] = { ...diseno.fotos[claveFoto()], [nombre]: valor };
}

/* ---------- La foto y su recorte ---------- */
let indiceRecortes = {};
async function leerIndice() {
  try {
    const r = await fetch("datos/recortes/indice.json", { cache: "no-store" });
    if (r.ok) indiceRecortes = await r.json() || {};
  } catch (e) { /* todavía no hay recortes */ }
}

// Qué recortes tiene la foto actual y cuál se usa.
function profundidad() {
  const dato = indiceRecortes[diseno.fondo] || {};
  const opciones = ["objeto", "paisaje"].filter((t) => dato[t]);
  const elegida = ajusteFoto("profundidad");
  if (elegida === "no" || !opciones.length) return { opciones, usa: "no" };
  if (opciones.includes(elegida)) return { opciones, usa: elegida };
  const auto = dato.auto;
  return { opciones, usa: opciones.includes(auto) ? auto : "no" };
}

async function traerImagen(ruta) {
  const img = new Image();
  img.src = ruta;
  try { await img.decode(); return img; } catch (e) { return null; }
}

let turnoFondo = 0;
async function ponerFondo() {
  const turno = ++turnoFondo;
  const nombre = diseno.fondo;
  const version = "?" + ((indiceRecortes[nombre] || {}).huella || "");
  const { usa } = profundidad();
  const rutaFondo = `datos/fondos/${encodeURIComponent(nombre)}${version}`;
  const rutaSujeto = usa === "no" ? null : `datos/recortes/${encodeURIComponent(`${nombre}.${usa}.webp`)}${version}`;
  const [foto, recorte] = await Promise.all([traerImagen(rutaFondo), rutaSujeto && traerImagen(rutaSujeto)]);
  if (turno !== turnoFondo) return;   // mientras cargaba se eligió otra

  // Si se borró, se vuelve al fondo de siempre.
  if (!foto && nombre !== cImagenes.fondoElegido && cImagenes.fondoElegido) {
    diseno.fondo = cImagenes.fondoElegido;
    return ponerFondo();
  }
  if (!foto) avisar("No encuentro el fondo. Elige otro con el lápiz > Cambiar fondo.", 8);
  $("fondo").hidden = !foto;
  $("sujeto").hidden = !(foto && recorte);
  if (foto) $("fondo").src = foto.src;
  if (recorte) $("sujeto").src = recorte.src;

  // Con proporciones distintas las dos capas no pueden coincidir.
  if (foto && recorte) {
    const a = foto.naturalWidth / foto.naturalHeight;
    const b = recorte.naturalWidth / recorte.naturalHeight;
    if (Math.abs(a / b - 1) > 0.01) avisar("El recorte no tiene la misma forma que la foto. Hazlo a partir de la misma foto, sin recortarla.");
  }
  fotoActual = foto;
  recorteActual = recorte;
  prepararMuestras();
  pintarColores();
}

/* ---------- Copias pequeñas de la foto: para medir si es clara y para el vidrio ---------- */
let fotoActual = null;
let recorteActual = null;
let muestra = null;       // píxeles de la foto en pequeño
let muestraSujeto = null; // y de su recorte
let fotoPantalla = null;  // la foto tal como se ve, para mirarla a través del vidrio
const MW = 192;

function lienzoNuevo(ancho, alto) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(ancho));
  c.height = Math.max(1, Math.round(alto));
  return c;
}

// "center top", "30% 80%"... -> de 0 a 1
function encuadre() {
  const palabras = String(cImagenes.encuadre || "center top").split(/\s+/);
  const valor = { left: 0, top: 0, center: 0.5, right: 1, bottom: 1 };
  const aNumero = (p) => valor[p] ?? numero(parseFloat(p) / 100, 0, 1, 0.5);
  if (["top", "bottom"].includes(palabras[0]) || ["left", "right"].includes(palabras[1])) palabras.reverse();
  return [aNumero(palabras[0]), aNumero(palabras[1] || "center")];
}

// Dibuja una imagen igual que se ve en pantalla (llenándola y recortando lo que sobra).
function dibujarComoPantalla(ctx, img, ancho, alto) {
  const escala = Math.max(ancho / img.naturalWidth, alto / img.naturalHeight);
  const w = img.naturalWidth * escala;
  const h = img.naturalHeight * escala;
  const [ex, ey] = encuadre();
  ctx.drawImage(img, (ancho - w) * ex, (alto - h) * ey, w, h);
}

function prepararMuestras() {
  muestra = muestraSujeto = fotoPantalla = null;
  if (!fotoActual || !innerWidth || !innerHeight) return;
  const mh = Math.round(MW * innerHeight / innerWidth);
  const leer = (img) => {
    const ctx = lienzoNuevo(MW, mh).getContext("2d", { willReadFrequently: true });
    dibujarComoPantalla(ctx, img, MW, mh);
    return ctx.getImageData(0, 0, MW, mh);
  };
  try {
    muestra = leer(fotoActual);
    muestraSujeto = recorteActual && leer(recorteActual);
  } catch (e) { /* abierto fuera de Lively: no deja medir, se usan letras blancas */ }
}

// Claridad media de una zona de la pantalla, de 0 (negro) a 1 (blanco).
function claridad(zona, sinSujeto) {
  if (!muestra) return 0;
  const f = MW / innerWidth;
  const x1 = entre(Math.floor(zona.left * f), 0, muestra.width - 1);
  const x2 = entre(Math.ceil(zona.right * f), x1 + 1, muestra.width);
  const y1 = entre(Math.floor(zona.top * f), 0, muestra.height - 1);
  const y2 = entre(Math.ceil(zona.bottom * f), y1 + 1, muestra.height);
  let suma = 0;
  let total = 0;
  for (let y = y1; y < y2; y++) {
    for (let x = x1; x < x2; x++) {
      const i = (y * muestra.width + x) * 4;
      const peso = sinSujeto && muestraSujeto ? 1.02 - muestraSujeto.data[i + 3] / 255 : 1;
      suma += peso * claridadRgb(muestra.data[i], muestra.data[i + 1], muestra.data[i + 2]);
      total += peso;
    }
  }
  return suma / total;
}
const claridadRgb = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const aRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const claridadColor = (hex) => claridadRgb(...aRgb(hex));

/* ---------- Colores que se adaptan a la foto ---------- */
const NEGRO = "#15191d";
const BLANCO = "#ffffff";
const LIMITE = 0.56;   // por encima, la foto se considera clara

let colorHora = BLANCO;
function elegirColorHora() {
  const puesto = ajusteFoto("color") || cReloj.color;
  if (esColor(puesto)) return puesto;
  return claridad($("hora").getBoundingClientRect(), true) > LIMITE ? NEGRO : BLANCO;
}

// true = letras negras
function letrasNegras(colorConfig, zona, sinSujeto) {
  const elegidas = ajusteFoto("letras");
  if (elegidas === "negras" || elegidas === "blancas") return elegidas === "negras";
  if (esColor(colorConfig)) return claridadColor(colorConfig) < 0.5;
  return claridad(zona, sinSujeto) > LIMITE;
}

function pintarColores() {
  // Con el centro de notificaciones abierto todo está movido: se mide y se dibuja en su sitio de siempre
  const volver = typeof quitarMovimiento === "function" ? quitarMovimiento() : null;
  colorHora = elegirColorHora();
  estilo("--fecha-color", esColor(cFecha.color) ? cFecha.color : colorHora);

  for (const w of document.querySelectorAll("#widgets section")) {
    if (!w.offsetWidth) continue;
    const zona = w.getBoundingClientRect();
    const negras = letrasNegras(cWidgets.color, zona);
    w.classList.toggle("letras-negras", negras);
    w.classList.toggle("tono-medio", !negras && claridad(zona) > 0.42);
  }
  const pantalla = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  document.body.classList.toggle("tablero-claro", letrasNegras(cTablero.color, pantalla));
  dibujarHora();
  if (volver) volver();
}

/* ---------- Fuente, tamaño y sitio de la hora ----------
   Mide la fuente para que "tamano" sea el alto real de los números. */
async function ajustarHora() {
  const h = hora();
  const fuente = `"${h.fuente}"`;
  const descripcion = `${h.grosor} 200px ${fuente}, "Barlow Condensed", sans-serif`;
  estilo("--reloj-fuente", fuente);
  estilo("--reloj-grosor", h.grosor);
  colocarHora();
  try {
    await document.fonts.load(descripcion, "0123456789");
  } catch (e) { /* se usa la fuente de reserva */ }
  if (hora().fuente !== h.fuente) return;   // ya se eligió otra
  const lienzo = document.createElement("canvas").getContext("2d");
  lienzo.font = descripcion;
  proporcionFuente = lienzo.measureText("1").actualBoundingBoxAscent / 200 || 0.7;
  colocarHora();
  pintarColores();
}

let proporcionFuente = 0.7;
function colocarHora() {
  const h = hora();
  estilo("--reloj-alto", h.tamano, "vh");
  estilo("--reloj-letra", h.tamano / proporcionFuente, "vh");
  // La separación de config.js está pensada para una hora de 38 de alto.
  estilo("--reloj-separacion", (cReloj.separacion ?? -1) * h.tamano / 38, "vh");
  estilo("--reloj-arriba", h.y, "vh");
  estilo("--reloj-horizontal", h.x, "vw");
}

/* ---------- Dibujo de la hora ----------
   Los números de la página son invisibles: sirven para medir y para el clic.
   Encima, un lienzo los dibuja con el estilo elegido. Solo se redibuja cuando
   cambia el minuto o el diseño, así que no gasta. */
const conAlfa = (hex, a) => `rgba(${aRgb(hex).join(",")},${a})`;

function aHsl(hex) {
  const [r, g, b] = aRgb(hex).map((n) => n / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const l = (max + min) / 2;
  if (!d) return [0, 0, l * 100];
  const t = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [t * 60, d / (1 - Math.abs(2 * l - 1)) * 100, l * 100];
}
function deHsl(h, s, l) {
  const a = s / 100 * Math.min(l / 100, 1 - l / 100);
  const canal = (n) => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, "0");
  };
  return `#${canal(0)}${canal(8)}${canal(4)}`;
}

// Con "otro" se dibuja en ese lienzo (la hora pequeña del centro de notificaciones).
function dibujarHora(otro) {
  const caja = $("hora").getBoundingClientRect();
  if (!caja.width) return null;   // en el otro modo no se ve
  const aire = innerHeight * 0.012;
  if (!otro) $("marco-hora").style.cssText = `left:${caja.left - aire}px;top:${caja.top - aire}px;width:${caja.width + aire * 2}px;height:${caja.height + aire * 2}px`;
  const { estilo: modoHora } = hora();
  // Mientras se arrastra, el vidrio se dibuja a la mitad de detalle para que vaya fluido.
  const rapido = modoHora === "vidrio" && document.body.classList.contains("arrastrando");
  const ppp = (devicePixelRatio || 1) * (rapido ? 0.5 : otro ? 1.6 : 1);   // la pequeña se ve un momento ampliada
  const alto = caja.height;
  const margen = Math.ceil(alto * 0.16);
  const ancho = caja.width + margen * 2;
  const total = alto + margen * 2;
  const lienzo = otro || $("hora-dibujo");
  lienzo.width = Math.round(ancho * ppp);
  lienzo.height = Math.round(total * ppp);
  lienzo.style.cssText = `left:${-margen}px;top:${-margen}px;width:${ancho}px;height:${total}px`;

  const css = getComputedStyle($("hora"));
  const nuevaCapa = () => {
    const ctx = lienzoNuevo(lienzo.width, lienzo.height).getContext("2d");
    ctx.scale(ppp, ppp);
    return ctx;
  };
  // Los números y los dos puntos. Con "grosor", además el contorno.
  const trazar = (ctx, color, grosor) => {
    ctx.font = `${css.fontWeight} ${css.fontSize} ${css.fontFamily}`;
    ctx.letterSpacing = css.letterSpacing;
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineJoin = "round";
    ctx.lineWidth = grosor || 0;
    for (const id of ["horas", "minutos"]) {
      const x = $(id).getBoundingClientRect().left - caja.left + margen;
      ctx.fillText($(id).textContent, x, margen + alto);
      if (grosor) ctx.strokeText($(id).textContent, x, margen + alto);
    }
    for (const p of $("puntos").children) {
      const r = p.getBoundingClientRect();
      ctx.beginPath();
      ctx.arc(r.left - caja.left + margen + r.width / 2, r.top - caja.top + margen + r.height / 2, r.width / 2, 0, 7);
      ctx.fill();
      if (grosor) ctx.stroke();
    }
  };
  const ctx = lienzo.getContext("2d");
  ctx.scale(ppp, ppp);
  const pegar = (destino, capa, x = 0, y = 0) => destino.drawImage(capa.canvas, x, y, ancho, total);

  if (modoHora === "solido") {
    trazar(ctx, colorHora);
  } else if (modoHora === "degradado") {
    trazar(ctx, "#000");
    ctx.globalCompositeOperation = "source-in";
    const g = ctx.createLinearGradient(0, margen, 0, margen + alto);
    const [t, s, l] = aHsl(colorHora);
    g.addColorStop(0, colorHora);
    if (esColor(cReloj.degradadoHasta)) g.addColorStop(1, cReloj.degradadoHasta);
    else if (s < 20 || l < 14 || l > 93) g.addColorStop(1, conAlfa(colorHora, 0.22));     // blanco y negro se desvanecen
    else g.addColorStop(1, deHsl((t + 48) % 360, s, entre(l, 35, 72))); // los demás pasan al color vecino
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ancho, total);
  } else if (modoHora === "contorno") {
    const linea = Math.max(1.5, alto * 0.014);
    trazar(ctx, colorHora, linea * 2);
    ctx.globalCompositeOperation = "destination-out";
    trazar(ctx, "#000");
  } else {
    dibujarVidrio({ ctx, nuevaCapa, trazar, pegar, caja, margen, alto, ppp });
  }
  return { caja, margen };
}

/* El vidrio. La foto se dobla cerca del borde de cada número, como en un cristal grueso.
   Se calcula punto por punto una sola vez (al cambiar el minuto o el diseño) y queda como
   una imagen quieta: entre medias no gasta nada. */
const GAUSS = new Float32Array(256);   // de "cuánto tapa el número difuminado" a distancia al borde
for (let i = 0, x = -3; i < 256; i++) {
  const normal = (u) => 1 / (1 + Math.exp(-1.5976 * u - 0.07056 * u ** 3));
  while (x < 3 && normal(x) < i / 255) x += 0.002;
  GAUSS[i] = x;
}
let relieve = null;   // forma del último dibujo, para no repetir el cálculo al moverlo

// Distancia de cada punto de los números a su borde, y hacia dónde mira ese borde.
function calcularRelieve(letra, clave, sigma) {
  if (relieve && relieve.clave === clave) return relieve;
  const { width: w, height: h } = letra.canvas;
  const puntos = letra.getImageData(0, 0, w, h).data;
  const alfa = new Uint8Array(w * h);
  const d = new Float32Array(w * h);
  for (let i = 0; i < alfa.length; i++) {
    const a = alfa[i] = puntos[i * 4 + 3];
    d[i] = a === 255 ? 1e9 : a > 127 ? (a / 255 - 0.5) ** 2 : 0;
  }
  // Distancia exacta en dos pasadas (Felzenszwalb y Huttenlocher)
  const largo = Math.max(w, h);
  const f = new Float32Array(largo);
  const v = new Int32Array(largo);
  const z = new Float64Array(largo + 1);
  const pasada = (inicio, salto, n) => {
    for (let q = 0; q < n; q++) f[q] = d[inicio + q * salto];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < n; q++) {
      let s;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (2 * (q - r));
      } while (s <= z[k] && --k >= 0);
      k++;
      v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < n; q++) {
      while (z[j + 1] < q) j++;
      d[inicio + q * salto] = f[v[j]] + (q - v[j]) ** 2;
    }
  };
  for (let x = 0; x < w; x++) pasada(x, w, h);
  for (let y = 0; y < h; y++) pasada(y * w, 1, w);
  for (let i = 0; i < d.length; i++) d[i] = Math.sqrt(d[i]);

  // Un poco alisada, para que los brillos no salgan dentados
  const liso = new Float32Array(d.length);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2, i = y * w + 2; x < w - 2; x++, i++) {
      if (!alfa[i]) continue;
      liso[i] = (d[i] * 4 + (d[i - 1] + d[i + 1] + d[i - w] + d[i + w]) * 2
        + d[i - w - 1] + d[i - w + 1] + d[i + w - 1] + d[i + w + 1]) / 16;
    }
  }
  // Junto al borde se usa el número difuminado: da una línea de brillo lisa, sin dientes.
  const suave = lienzoNuevo(w, h).getContext("2d", { willReadFrequently: true });
  suave.filter = `blur(${sigma}px)`;
  suave.drawImage(letra.canvas, 0, 0);
  const difusa = suave.getImageData(0, 0, w, h).data;
  const borde = new Uint8Array(alfa.length);
  for (let i = 0; i < borde.length; i++) borde[i] = difusa[i * 4 + 3];
  relieve = { clave, w, h, alfa, d, liso, borde };
  return relieve;
}

function dibujarVidrio({ ctx, nuevaCapa, trazar, pegar, caja, margen, alto, ppp }) {
  const { vidrio, deformar, fuente, grosor } = hora();
  const letra = nuevaCapa();
  trazar(letra, "#000");

  // 1. Sombra muy suave por fuera, para que floten
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.2)";
  ctx.shadowBlur = alto * 0.085 * ppp;
  ctx.shadowOffsetY = alto * 0.022 * ppp;
  pegar(ctx, letra);
  ctx.restore();
  ctx.globalCompositeOperation = "destination-out";
  pegar(ctx, letra);
  ctx.globalCompositeOperation = "source-over";

  // 2. Lo que hay detrás de los números, apenas difuminado
  const { width: w, height: h } = letra.canvas;
  const detras = lienzoNuevo(w, h).getContext("2d", { willReadFrequently: true });
  let foto = null;
  if (!fotoPantalla && fotoActual) {
    const nitidez = devicePixelRatio || 1;
    fotoPantalla = lienzoNuevo(innerWidth * nitidez, innerHeight * nitidez);
    dibujarComoPantalla(fotoPantalla.getContext("2d"), fotoActual, fotoPantalla.width, fotoPantalla.height);
  }
  if (fotoPantalla) {
    const ajuste = window.vidrioHora || { borroso: 1 };     // Ajustes > Vidrio
    detras.filter = `blur(${(alto * (0.006 + 0.11 * vidrio ** 1.2) * ppp * ajuste.borroso).toFixed(2)}px) saturate(1.12)`;
    detras.drawImage(fotoPantalla, (margen - caja.left) * ppp, (margen - caja.top) * ppp, innerWidth * ppp, innerHeight * ppp);
    try { foto = detras.getImageData(0, 0, w, h).data; } catch (e) { /* fuera de Lively no deja leerla */ }
  }
  const clave = [w, h, fuente, grosor, $("horas").textContent, $("minutos").textContent, proporcionFuente].join();
  const sigma = Math.max(1.2, alto * 0.006 * ppp);
  const { alfa, d, liso, borde } = calcularRelieve(letra, clave, sigma);

  // 3. Punto por punto
  const imagen = ctx.createImageData(w, h);
  const sale = imagen.data;
  const [tr, tg, tb] = aRgb(colorHora);
  const vh = window.vidrioHora || { escala: 1, opaco: 0 };
  const tinteBase = 0.03 + 0.87 * vidrio ** 1.4;
  const tinte = tinteBase * vh.escala + (1 - tinteBase) * vh.opaco;   // Ajustes > Vidrio > Transparencia
  const bisel = alto * 0.07 * ppp;                       // ancho de la zona que dobla la luz
  const fuerza = deformar ? alto * 0.115 * ppp : 0;       // cuánto la dobla en el mismo borde
  const linea = Math.max(0.9, alto * 0.0032 * ppp);      // grosor de la línea de brillo
  const LX = -0.5, LY = -0.866;                          // la luz viene de arriba, algo a la izquierda
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2, i = y * w + 2; x < w - 2; x++, i++) {
      if (!alfa[i]) continue;
      const dist = d[i];
      let sx = x, sy = y, luz = 0, sombra = 0;
      if (dist < bisel) {
        const m = borde[i] > 245 ? liso : borde;
        let nx = m[i - 1] - m[i + 1] + (m[i - 2] - m[i + 2]);
        let ny = m[i - w] - m[i + w] + (m[i - 2 * w] - m[i + 2 * w]);
        const n = Math.hypot(nx, ny) || 1;
        nx /= n; ny /= n;
        const t = 1 - dist / bisel;
        const dobla = fuerza * (1 - Math.sqrt(1 - t * t));
        sx -= nx * dobla;
        sy -= ny * dobla;
        const cara = nx * LX + ny * LY;                  // 1 = mira a la luz, -1 = de espaldas
        const al = m === borde ? Math.max(0, GAUSS[borde[i]] * sigma) : dist;
        const filo = Math.exp(-((al / linea) ** 2) * 0.7);
        const arriba = Math.max(0, cara);
        const abajo = Math.max(0, -cara);
        luz = filo * (0.2 + 0.8 * arriba ** 1.5 + 0.35 * abajo ** 3) + t ** 4 * (0.02 + 0.1 * arriba);
        const filo2 = (al - linea * 2.4) / (linea * 1.3);
        sombra = Math.exp(-filo2 * filo2) * 0.3 * abajo + t ** 4 * 0.08 * abajo;
      }
      let r, g, b, a = 255;
      if (foto) {
        sx = sx < 0 ? 0 : sx > w - 1.01 ? w - 1.01 : sx;
        sy = sy < 0 ? 0 : sy > h - 1.01 ? h - 1.01 : sy;
        const x0 = sx | 0, y0 = sy | 0, fx = sx - x0, fy = sy - y0;
        const p = (y0 * w + x0) * 4, q = p + w * 4;
        const c00 = (1 - fx) * (1 - fy), c10 = fx * (1 - fy), c01 = (1 - fx) * fy, c11 = fx * fy;
        r = foto[p] * c00 + foto[p + 4] * c10 + foto[q] * c01 + foto[q + 4] * c11;
        g = foto[p + 1] * c00 + foto[p + 5] * c10 + foto[q + 1] * c01 + foto[q + 5] * c11;
        b = foto[p + 2] * c00 + foto[p + 6] * c10 + foto[q + 2] * c01 + foto[q + 6] * c11;
        r += (tr - r) * tinte; g += (tg - g) * tinte; b += (tb - b) * tinte;
      } else {
        r = tr; g = tg; b = tb; a = 255 * Math.min(1, tinte + luz);
      }
      const s = 1 - sombra;
      r *= s; g *= s; b *= s;
      const o = i * 4;
      sale[o] = r + (255 - r) * luz;
      sale[o + 1] = g + (255 - g) * luz;
      sale[o + 2] = b + (255 - b) * luz;
      sale[o + 3] = a * alfa[i] / 255;
    }
  }
  const cuerpo = lienzoNuevo(w, h).getContext("2d");
  cuerpo.putImageData(imagen, 0, 0);
  pegar(ctx, cuerpo);
}

let esperaTamano;
addEventListener("resize", () => {
  clearTimeout(esperaTamano);
  esperaTamano = setTimeout(() => { prepararMuestras(); pintarColores(); }, 200);
});
