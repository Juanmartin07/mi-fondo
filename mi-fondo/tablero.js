/* Modo "widgets": la cuadrícula estilo iPad. */
"use strict";

const cTablero = cfg.tablero || {};
const cClima = cfg.clima || {};
const cFrase = cfg.frase || {};
const cBoton = cfg.botonModo || {};

/* ---------- Lo que se recuerda entre reinicios ----------
   Vive en datos/guardado.json (lo lee cargar.js). Leerlo no necesita el ayudante; escribirlo sí. */
let guardado = {};

async function leerGuardado() { guardado = GUARDADO; }

async function guardar(clave, valor, espera = 4000) {
  guardado[clave] = valor;
  try {
    const r = await fetch(AYUDANTE + "guardar", {
      method: "POST",
      body: JSON.stringify({ clave, valor }),
      signal: AbortSignal.timeout(espera),
    });
    return r.ok;
  } catch (e) { return false; }
}

/* ---------- Colocar los widgets en la cuadrícula ---------- */
const COLUMNAS = cTablero.columnas || 12;
const FILAS = cTablero.filas || 6;
const PUESTOS = {
  relojCalendario: { columna: 1,  fila: 1, ancho: 3, alto: 3 },
  fotoGrande:      { columna: 4,  fila: 1, ancho: 6, alto: 3 },
  clima:           { columna: 10, fila: 1, ancho: 3, alto: 4 },
  musica:          { columna: 10, fila: 5, ancho: 3, alto: 2 },
  iconos:          { columna: 1,  fila: 4, ancho: 9, alto: 3 },
  relojAnalogico:  { mostrar: false, columna: 7, fila: 4, ancho: 3, alto: 3 },
  bateria:         { mostrar: false, columna: 7, fila: 4, ancho: 3, alto: 2 },
  frase:           { mostrar: false, columna: 7, fila: 6, ancho: 3, alto: 1 },
  fotoMediana:     { mostrar: false, columna: 7, fila: 4, ancho: 3, alto: 3 },
};
// Lo más pequeño que puede ser cada uno sin romperse: [ancho, alto] en casillas.
const MINIMOS = {
  relojCalendario: [2, 2], fotoGrande: [1, 1], clima: [2, 2], musica: [2, 1], iconos: [3, 1],
  relojAnalogico: [2, 2], bateria: [2, 2], frase: [2, 1], fotoMediana: [1, 1],
};
// Manda lo movido en el modo edición; luego config.js; luego lo normal.
function puesto(nombre) {
  const p = { ...PUESTOS[nombre], ...(cTablero[nombre] || {}) };
  const movido = diseno.tablero[nombre];
  if (esObjeto(movido)) {
    const minimo = MINIMOS[nombre];
    p.ancho = numero(movido.ancho, Math.min(minimo[0], COLUMNAS), COLUMNAS, p.ancho);
    p.alto = numero(movido.alto, Math.min(minimo[1], FILAS), FILAS, p.alto);
    p.columna = numero(movido.columna, 1, Math.max(1, COLUMNAS - p.ancho + 1), p.columna);
    p.fila = numero(movido.fila, 1, Math.max(1, FILAS - p.alto + 1), p.fila);
    p.pagina = Math.round(numero(movido.pagina, 0, 8, 0));   // en qué página está (0 = la primera)
  }
  p.pagina = p.pagina || 0;
  return p;
}
const seMuestra = (nombre) => puesto(nombre).mostrar !== false;

function colocarTablero() {
  for (const nombre of Object.keys(PUESTOS)) {
    const p = puesto(nombre);
    const tarjeta = $("t-" + nombre);
    tarjeta.hidden = !seMuestra(nombre);
    tarjeta.style.gridArea = `${p.fila} / ${p.columna} / span ${p.alto} / span ${p.ancho}`;
  }
  repartirIconos();
  if (typeof pintarPaginasTablero === "function") pintarPaginasTablero();
  if (enTablero()) ajustarFrase();
}

estilo("--t-columnas", COLUMNAS);
estilo("--t-filas", FILAS);
estilo("--t-arriba", cTablero.arriba, "vh");
estilo("--t-espacio", cTablero.espacio, "vh");
estilo("--t-dock", cfg.espacioDock, "vh");
estilo("--t-oscurecer", cTablero.oscurecerFondo);
estilo("--t-vidrio-oscuro", cTablero.vidrioColor);
estilo("--t-vidrio-claro", cTablero.vidrioColorClaro);
estilo("--t-desenfoque", cTablero.vidrioDesenfoque, "px");
estilo("--t-esquinas", cTablero.esquinas, "vh");
estilo("--t-agrandar", cTablero.agrandarAlPasar);
if (/^#/.test(cTablero.color || "")) estilo("--t-color-propio", cTablero.color);
estilo("--t-color-hoy", cTablero.colorHoy);
if (cTablero.fuente) estilo("--t-fuente", `"${cTablero.fuente}"`);

/* ---------- Cambiar de modo ---------- */
let modo = "reloj";
const enTablero = () => modo === "widgets";

function ponerModo(nuevo) {
  modo = nuevo === "widgets" ? "widgets" : "reloj";
  document.body.classList.toggle("modo-widgets", enTablero());

  // El calendario y la música son los mismos en los dos modos: solo cambian de sitio.
  $(enTablero() ? "t-calendario-hueco" : "w-calendario").append($("calendario"));
  $(enTablero() ? "t-musica" : "w-musica").append($("musica"));

  if (enTablero()) {
    moverAgujas(new Date());
    cargarClima();
    ajustarFrase();
  } else {
    cerrarGaleria();
    encajarWidgets();
    pintarColores();
  }
  if (typeof pintarMonton === "function") { pintarMonton(); leerMonton(); }
  if (typeof pintarPaginasTablero === "function") pintarPaginasTablero();
}

$("boton-modo").hidden = cBoton.mostrar === false;
$("boton-modo").className = cBoton.esquina || "arriba-derecha";
$("boton-modo").addEventListener("click", () => {
  ponerModo(enTablero() ? "reloj" : "widgets");
  guardar("modo", modo);
});

/* ---------- Reloj digital ---------- */
if (cReloj.clicCambiaFormato !== false) $("t-hora").addEventListener("click", cambiarFormato);

/* ---------- Reloj analógico ---------- */
function crearSvg(etiqueta, atributos, texto) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto !== undefined) e.textContent = texto;
  return e;
}
for (let i = 0; i < 60; i++) {
  $("esfera").append(crearSvg("line", {
    x1: 0, x2: 0, y1: -94, y2: i % 5 ? -90 : -86,
    class: i % 5 ? "raya" : "raya hora", transform: `rotate(${i * 6})`,
  }));
}
for (let h = 1; h <= 12; h++) {
  const a = h * Math.PI / 6;
  $("esfera").append(crearSvg("text", { x: 71 * Math.sin(a), y: -71 * Math.cos(a) }, h));
}
const conSegundero = puesto("relojAnalogico").segundero !== false;
$("aguja-s").toggleAttribute("hidden", !conSegundero);

function moverAgujas(ahora) {
  if (!enTablero() || !seMuestra("relojAnalogico")) return;
  const s = ahora.getSeconds();
  const m = ahora.getMinutes() + s / 60;
  const h = ahora.getHours() % 12 + m / 60;
  if (conSegundero) $("aguja-s").setAttribute("transform", `rotate(${s * 6})`);
  if (conSegundero || s === 0 || !$("aguja-m").hasAttribute("transform")) {
    $("aguja-m").setAttribute("transform", `rotate(${m * 6})`);
    $("aguja-h").setAttribute("transform", `rotate(${h * 30})`);
  }
}

/* ---------- Batería en anillo ---------- */
function pintarAnillo(nivel, cargando) {
  $("anillo").style.strokeDasharray = `${nivel} 100`;
  $("t-bateria").classList.toggle("cargando", cargando);
  $("t-bateria").classList.toggle("baja", !cargando && nivel <= 20);
  $("anillo-nivel").textContent = `${nivel} %`;
  $("anillo-texto").textContent = cargando ? "Enchufada" : "Laptop";
}

/* ---------- Frase ---------- */
$("frase-texto").textContent = cFrase.texto || "";
$("frase-autor").textContent = cFrase.autor || "";
$("frase-autor").hidden = !cFrase.autor;

// Baja la letra hasta que la frase quepa en su widget.
function ajustarFrase() {
  const caja = $("t-frase").querySelector(".contenido");
  let letra = 1.5;
  do {
    $("frase-texto").style.fontSize = `${letra}em`;
    letra -= 0.1;
  } while (letra > 0.5 && (caja.scrollHeight > caja.clientHeight + 1 || caja.scrollWidth > caja.clientWidth + 1));
}
addEventListener("resize", () => { if (enTablero()) ajustarFrase(); });
document.fonts.addEventListener("loadingdone", () => { if (enTablero()) ajustarFrase(); });

/* ---------- Clima (Open-Meteo, gratis y sin clave) ---------- */
const NUBE = '<path class="nube" d="M7.5 19a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18.3 11.1 4 4 0 0 1 18 19Z"/>';
const NUBE_ALTA = '<g transform="translate(0 -3.5)">' + NUBE + "</g>";
const SOL = '<g stroke="#ffc83d" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.2" fill="#ffc83d"/><path d="M12 2.2v2M12 19.8v2M2.2 12h2M19.8 12h2M5.1 5.1l1.4 1.4M17.5 17.5l1.4 1.4M5.1 18.9l1.4-1.4M17.5 6.5l1.4-1.4"/></g>';
const LUNA = '<path fill="#f3e3a8" d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z"/>';
const detras = (astro) => `<g transform="translate(8.5 -1) scale(.62)">${astro}</g>`;
const gotas = (d) => `<path stroke="#5cc3ff" stroke-width="1.8" stroke-linecap="round" d="${d}"/>`;
const ICONOS = {
  sol: SOL,
  luna: LUNA,
  solNube: detras(SOL) + NUBE,
  lunaNube: detras(LUNA) + NUBE,
  nube: NUBE,
  niebla: NUBE_ALTA + '<path stroke="#b9c6cd" stroke-width="1.8" stroke-linecap="round" d="M5 18.5h14M7.5 21.8h9"/>',
  llovizna: NUBE_ALTA + gotas("M8.5 18.5v1M12.5 20.5v1M16.5 18.5v1"),
  lluvia: NUBE_ALTA + gotas("M9 18l-1.2 3.6M13 18l-1.2 3.6M17 18l-1.2 3.6"),
  nieve: NUBE_ALTA + '<g class="nube"><circle cx="8" cy="18.6" r="1.1"/><circle cx="12.3" cy="21.2" r="1.1"/><circle cx="16.5" cy="18.6" r="1.1"/></g>',
  tormenta: NUBE_ALTA + '<path fill="#ffc83d" d="M12.8 14.5 8.8 19.6h2.7L10.6 23.5l4.6-5.6h-2.8Z"/>',
};

// Códigos internacionales de tiempo (WMO) -> texto e icono.
function describirClima(codigo, esDeDia = true) {
  if (codigo === 0) return ["Despejado", esDeDia ? "sol" : "luna"];
  if (codigo === 1) return ["Casi despejado", esDeDia ? "sol" : "luna"];
  if (codigo === 2) return ["Parcialmente nublado", esDeDia ? "solNube" : "lunaNube"];
  if (codigo === 3) return ["Nublado", "nube"];
  if (codigo <= 48) return ["Niebla", "niebla"];
  if (codigo <= 57) return ["Llovizna", "llovizna"];
  if (codigo <= 67) return ["Lluvia", "lluvia"];
  if (codigo <= 77) return ["Nieve", "nieve"];
  if (codigo <= 82) return ["Chubascos", "lluvia"];
  if (codigo <= 86) return ["Nevadas", "nieve"];
  return ["Tormenta", "tormenta"];
}

function pieza(clase, texto) {
  const e = document.createElement("span");
  e.className = clase;
  e.textContent = texto;
  return e;
}
function icono(codigo, esDeDia) {
  const [texto, nombre] = describirClima(codigo, esDeDia);
  const s = crearSvg("svg", { viewBox: "0 0 24 24", fill: "none", "aria-label": texto });
  s.innerHTML = ICONOS[nombre];
  return s;
}
const grados = (n) => `${Math.round(n)}°`;

let climaPedido = 0;    // cuándo se pidió por última vez
let climaRecibido = 0;  // cuándo llegó bien por última vez

// Se llama cada minuto, pero solo pide datos si ya toca.
async function cargarClima() {
  if (!enTablero() || !seMuestra("clima")) return;
  if (!Number.isFinite(cClima.latitud) || !Number.isFinite(cClima.longitud)) {
    $("clima-desc").textContent = "Elige tu ciudad en Ajustes";
    return;
  }
  const ahora = Date.now();
  const cada = Math.max(10, cClima.actualizarCadaMinutos || 30) * 60000;
  if (ahora - climaRecibido < cada || ahora - climaPedido < 55000) return;
  climaPedido = ahora;

  const datos = new URLSearchParams({
    latitude: cClima.latitud,
    longitude: cClima.longitud,
    current: "temperature_2m,weather_code,is_day",
    hourly: "temperature_2m,weather_code,is_day",
    daily: "weather_code,temperature_2m_max,temperature_2m_min",
    forecast_hours: 8,
    forecast_days: 6,
    timezone: "auto",
    timeformat: "unixtime",
    temperature_unit: "celsius",
  });
  try {
    const r = await fetch("https://api.open-meteo.com/v1/forecast?" + datos, { signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw new Error(r.status);
    pintarClima(await r.json());
    climaRecibido = Date.now();
  } catch (e) {
    // Si ya había datos se dejan; si no, se avisa. Vuelve a probar en un minuto.
    if (!climaRecibido) $("clima-desc").textContent = "Sin conexión, reintentando…";
  }
}

function pintarClima(d) {
  // Hora local de la ciudad, aunque la laptop esté en otra zona.
  const local = (t) => new Date((t + d.utc_offset_seconds) * 1000);

  $("clima-temp").textContent = grados(d.current.temperature_2m);
  $("clima-icono").replaceChildren(icono(d.current.weather_code, d.current.is_day === 1));
  $("clima-desc").textContent = describirClima(d.current.weather_code)[0];
  $("clima-maxmin").textContent =
    `Máx. ${grados(d.daily.temperature_2m_max[0])}  Mín. ${grados(d.daily.temperature_2m_min[0])}`;

  const horas = [];
  d.hourly.time.forEach((t, i) => {
    if (t <= d.current.time || horas.length === 6) return;
    const caja = document.createElement("div");
    const h = local(t).getUTCHours();
    caja.append(
      pieza("suave", `${dosCifras(h)}h`),
      icono(d.hourly.weather_code[i], d.hourly.is_day[i] === 1),
      pieza("", grados(d.hourly.temperature_2m[i])));
    horas.push(caja);
  });
  $("clima-horas").replaceChildren(...horas);

  // El día 0 es hoy: se muestran los 5 siguientes.
  const dias = [];
  for (let i = 1; i <= 5; i++) {
    const caja = document.createElement("div");
    const nombre = i === 1 ? "mañana" : DIAS[local(d.daily.time[i]).getUTCDay()];
    caja.append(
      pieza("dia", nombre),
      icono(d.daily.weather_code[i]),
      pieza("suave", grados(d.daily.temperature_2m_min[i])),
      pieza("", grados(d.daily.temperature_2m_max[i])));
    dias.push(caja);
  }
  $("clima-dias").replaceChildren(...dias);
}
$("clima-lugar").textContent = cClima.nombre || "Clima";

/* ---------- Fotos ---------- */
const FOTOS_POR_PAGINA = 12;
const rutaFoto = (nombre) => "datos/fotos/" + encodeURIComponent(nombre);
let galeriaPara = null;   // "fotoGrande", "fotoMediana" o "fondo"
let galeriaFotos = [];
let galeriaPagina = 0;

function ponerFoto(nombre) {
  const img = $("t-" + nombre).querySelector("img");
  const archivo = puesto(nombre).fotoFija || guardado[nombre];
  img.style.objectPosition = puesto(nombre).encuadre || "center center";
  img.hidden = true;
  if (!archivo) return;
  img.onload = () => { img.hidden = false; };
  img.onerror = () => { img.hidden = true; };  // la borraron: vuelve a salir "Elegir foto"
  img.src = rutaFoto(archivo);
}

async function abrirGaleria(nombre) {
  const esFondo = nombre === "fondo";
  if (!esFondo && puesto(nombre).fotoFija) {
    avisar(`Esta foto está fijada en config.js (fotoFija de ${nombre}). Déjalo en "" para elegirla con clic.`, 8);
    return;
  }
  let lista;
  try {
    if (esFondo) lista = await pedirFondos();
    else {
      const r = await fetch(AYUDANTE + "fotos", { signal: AbortSignal.timeout(4000) });
      if (!r.ok) throw new Error(r.status);
      lista = await r.json();
    }
  } catch (e) {
    avisar(`Para elegir fotos, ${SIN_AYUDANTE}`, 8);
    return;
  }
  galeriaPara = nombre;
  galeriaFotos = lista.fotos;
  const elegida = galeriaFotos.indexOf(esFondo ? diseno.fondo : guardado[nombre]);
  galeriaPagina = Math.max(0, Math.floor(elegida / FOTOS_POR_PAGINA));
  $("gal-titulo").textContent = esFondo ? "Elige el fondo" : nombre === "fotoGrande" ? "Elige la foto grande" : "Elige la foto mediana";
  $("gal-nota").textContent = esFondo ? notaRecortes(lista)
    : !galeriaFotos.length ? "Todavía no hay fotos. Pulsa “+ Agregar foto” para elegir algunas de tu laptop."
    : "";
  $("gal-nota").hidden = !$("gal-nota").textContent;
  pintarGaleria();
  $("galeria").hidden = false;
  if (esFondo) vigilarRecorte();
}

function pintarGaleria() {
  const paginas = Math.max(1, Math.ceil(galeriaFotos.length / FOTOS_POR_PAGINA));
  galeriaPagina = Math.min(Math.max(galeriaPagina, 0), paginas - 1);
  const desde = galeriaPagina * FOTOS_POR_PAGINA;
  $("gal-fotos").replaceChildren(...galeriaFotos.slice(desde, desde + FOTOS_POR_PAGINA).map((archivo) => {
    const b = document.createElement("button");
    const img = document.createElement("img");
    b.type = "button";
    const esFondo = galeriaPara === "fondo";
    b.title = archivo;
    b.classList.toggle("elegida", archivo === (esFondo ? diseno.fondo : guardado[galeriaPara]));
    img.decoding = "async";
    img.alt = archivo;
    img.src = esFondo ? "datos/fondos/" + encodeURIComponent(archivo) : rutaFoto(archivo);
    b.append(img);
    b.addEventListener("click", () => elegirFoto(archivo));
    return b;
  }));
  $("gal-fotos").hidden = !galeriaFotos.length;
  $("gal-paginas").hidden = paginas === 1;
  $("gal-numero").textContent = `${galeriaPagina + 1} de ${paginas}`;
}

async function elegirFoto(archivo) {
  const nombre = galeriaPara;
  cerrarGaleria();
  if (nombre === "fondo") return elegirFondo(archivo);
  const ok = await guardar(nombre, archivo);
  ponerFoto(nombre);
  if (!ok) avisar("La foto se puso, pero no se pudo guardar: se perderá al reiniciar.", 8);
}

function cerrarGaleria() {
  $("galeria").hidden = true;
  $("gal-fotos").replaceChildren();  // suelta la memoria de las miniaturas
}

for (const nombre of ["fotoGrande", "fotoMediana"]) {
  $("t-" + nombre).addEventListener("click", () => abrirGaleria(nombre));
}
$("gal-cerrar").addEventListener("click", cerrarGaleria);

/* "+ Agregar foto": se abre la ventana normal de Windows para elegir imágenes. La muestra
   Mi fondo.exe; el fondo espera a que se cierre y vuelve a abrir la galería con las nuevas. */
let esperaElegir;
async function agregarFotos() {
  const para = galeriaPara;
  try {
    const r = await fetch(AYUDANTE + "elegir", { method: "POST", body: JSON.stringify({ para: para === "fondo" ? "fondos" : "fotos" }), signal: AbortSignal.timeout(8000) });
    if (r.status === 409) { avisar("Ya hay una ventana abierta para elegir fotos. Puede que esté detrás de otras ventanas.", 6); return; }
    if (!r.ok) throw new Error(r.status);
  } catch (e) { avisar(`Para agregar fotos, ${SIN_AYUDANTE}`, 8); return; }
  $("gal-nota").textContent = "Elige las fotos en la ventana que se abrió. Puedes elegir varias a la vez.";
  $("gal-nota").hidden = false;
  clearInterval(esperaElegir);
  esperaElegir = setInterval(async () => {
    let d;
    try { d = await (await fetch(AYUDANTE + "elegir", { signal: AbortSignal.timeout(4000) })).json(); } catch (e) { return; }
    if (d.abierto) return;
    clearInterval(esperaElegir);
    const res = d.resultado || {};
    if (!$("galeria").hidden || res.agregadas?.length) await abrirGaleria(para);
    const n = (res.agregadas || []).length;
    const partes = [];
    if (n) partes.push(n === 1 ? "Se agregó 1 imagen." : `Se agregaron ${n} imágenes.`);
    if ((res.errores || []).length) partes.push(...res.errores);
    if (partes.length) { $("gal-nota").textContent = partes.join(" "); $("gal-nota").hidden = false; }
    else if (!$("galeria").hidden) $("gal-nota").hidden = !$("gal-nota").textContent || res.cancelado;
  }, 1000);
}
$("gal-agregar").addEventListener("click", agregarFotos);
$("gal-antes").addEventListener("click", () => { galeriaPagina--; pintarGaleria(); });
$("gal-despues").addEventListener("click", () => { galeriaPagina++; pintarGaleria(); });
$("galeria").addEventListener("click", (e) => { if (e.target === $("galeria")) cerrarGaleria(); });
