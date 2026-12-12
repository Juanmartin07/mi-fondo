/* Lógica del fondo. Los ajustes se cambian en el propio fondo (Ajustes); ver cargar.js. */
"use strict";

// Un toque en la pantalla puede llegar dos veces (el de Lively y el que repite el ícono de Mi fondo).
// Si una pulsación empieza en el mismo sitio que la anterior y enseguida, esa pulsación entera
// (apretar, soltar y clic) no cuenta. Se quita entera para no dejar nunca un "apretar" sin "soltar".
{
  let antes = null;     // el último "apretar"
  let tragar = false;   // se está quitando una pulsación repetida
  const quitar = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };
  addEventListener("mousedown", (e) => {
    const ahora = performance.now();
    tragar = Boolean(antes && ahora - antes.t < 250 && Math.hypot(e.clientX - antes.x, e.clientY - antes.y) < 6);
    antes = { t: ahora, x: e.clientX, y: e.clientY };
    if (tragar) quitar(e);
  }, true);
  addEventListener("mouseup", (e) => { if (tragar) quitar(e); }, true);
  addEventListener("click", (e) => { if (tragar) { tragar = false; quitar(e); } }, true);
}

const $ = (id) => document.getElementById(id);

let relojAviso;
function avisar(texto, segundos) {
  $("aviso").textContent = texto;
  $("aviso").hidden = false;
  clearTimeout(relojAviso);
  if (segundos) relojAviso = setTimeout(() => { $("aviso").hidden = true; }, segundos * 1000);
}

// Si config.js tiene un error de escritura, CONFIG no existe:
// avisamos y seguimos con los valores normales.
if (!CONFIG_BASE) avisar("Falta un archivo del programa. Vuelve a instalar Mi fondo (no se pierden tus fotos ni tus ajustes).");
const cfg = CFG;
const cImagenes = cfg.imagenes || {};
const cReloj = cfg.reloj || {};
const cFecha = cfg.fecha || {};
const cWidgets = cfg.widgets || {};
const cMusica = cfg.musica || {};

/* ---------- Pasar config.js a los estilos ---------- */
function estilo(nombre, valor, unidad = "") {
  if (valor !== undefined && valor !== "") {
    document.documentElement.style.setProperty(nombre, valor + unidad);
  }
}
estilo("--encuadre", cImagenes.encuadre);
estilo("--reloj-opacidad", cReloj.opacidad);
estilo("--fecha-tamano", cFecha.tamano, "vh");
if (/^#/.test(cWidgets.color || "")) estilo("--w-color-propio", cWidgets.color);
estilo("--w-color-hoy", cWidgets.colorHoy);
estilo("--w-opacidad", cWidgets.opacidad);
estilo("--w-margen", cWidgets.margen, "vw");
estilo("--w-arriba", cWidgets.arriba, "vh");
estilo("--w-escala", cWidgets.escala);
estilo("--w-agrandar", cWidgets.agrandarAlPasar);
estilo("--w-esquinas", cWidgets.esquinas, "em");
estilo("--vidrio-color", cWidgets.vidrioColor);
estilo("--vidrio-desenfoque", cWidgets.vidrioDesenfoque, "px");

$("fecha").hidden = cFecha.mostrar === false;
$("widgets").classList.toggle("derecha", cWidgets.lado === "derecha");
$("widgets").classList.toggle("vidrio", cWidgets.vidrio !== false);

/* ---------- Reloj, fecha y calendario ---------- */
const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
  "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const dosCifras = (n) => String(n).padStart(2, "0");
let formato24h = cReloj.formato24h !== false;
let ultimoMinuto = "";
let ultimoDia = "";
let mesesDesdeHoy = 0;   // 0 = este mes, -1 = el anterior, 1 = el siguiente

// Se ejecuta cada segundo. Mueve las agujas y, si cambió el minuto o el día, redibuja el resto.
function actualizar() {
  const ahora = new Date();
  moverAgujas(ahora);
  const minuto = `${ahora.toDateString()} ${ahora.getHours()}:${ahora.getMinutes()}`;
  if (minuto === ultimoMinuto) return;
  ultimoMinuto = minuto;
  dibujarReloj(ahora);
  pintarBateria();
  cargarClima();

  if (ahora.toDateString() !== ultimoDia) {
    ultimoDia = ahora.toDateString();
    mesesDesdeHoy = 0;
    dibujarCalendario();
  }
}

function dibujarReloj(ahora) {
  const h = ahora.getHours();
  $("horas").textContent = formato24h ? dosCifras(h) : String(h % 12 || 12);
  $("minutos").textContent = dosCifras(ahora.getMinutes());
  $("t-hora").textContent = `${$("horas").textContent}:${$("minutos").textContent}`;
  const fecha = `${DIAS[ahora.getDay()]} ${ahora.getDate()} ${MESES[ahora.getMonth()].slice(0, 3)}`;
  $("fecha").textContent = formato24h ? fecha : `${fecha} · ${h < 12 ? "a. m." : "p. m."}`;
  pintarColores();
}

function cambiarFormato() {
  formato24h = !formato24h;
  dibujarReloj(new Date());
}
if (cReloj.clicCambiaFormato !== false) $("hora").addEventListener("click", cambiarFormato);

function dibujarCalendario() {
  const hoy = new Date();
  const primerDia = cWidgets.semanaEmpieza === "domingo" ? 0 : 1;
  const primero = new Date(hoy.getFullYear(), hoy.getMonth() + mesesDesdeHoy, 1);
  const anio = primero.getFullYear();
  const mes = primero.getMonth();
  const huecos = (primero.getDay() - primerDia + 7) % 7;
  const totalDias = new Date(anio, mes + 1, 0).getDate();

  // El año solo se escribe si no es el actual.
  $("cal-mes").textContent = anio === hoy.getFullYear() ? MESES[mes] : `${MESES[mes]} ${anio}`;
  const celdas = [];
  const celda = (texto, clase = "") => {
    const s = document.createElement("span");
    s.textContent = texto;
    s.className = clase;
    celdas.push(s);
  };

  for (let i = 0; i < 7; i++) celda("DLMXJVS"[(i + primerDia) % 7], "inicial");
  for (let i = 0; i < huecos; i++) celda("");
  for (let d = 1; d <= totalDias; d++) {
    const diaSemana = (primero.getDay() + d - 1) % 7;
    if (mesesDesdeHoy === 0 && d === hoy.getDate()) celda(d, "hoy");
    else {
      const pasado = mesesDesdeHoy === 0 && d < hoy.getDate() ? " pasado" : "";
      celda(d, (diaSemana === 0 || diaSemana === 6 ? "finde" : "") + pasado);
    }
  }
  $("cal-dias").replaceChildren(...celdas);
}

function irAMes(desfase) {
  mesesDesdeHoy = desfase;
  dibujarCalendario();
}
$("cal-antes").addEventListener("click", () => irAMes(mesesDesdeHoy - 1));
$("cal-despues").addEventListener("click", () => irAMes(mesesDesdeHoy + 1));
$("cal-mes").addEventListener("click", () => irAMes(0));
$("w-calendario").hidden = cWidgets.calendario === false;

/* ---------- Batería ----------
   El navegador avisa cuando cambia. Además se repasa una vez por minuto.
   Si no da el dato, el widget queda oculto. */
let bateria = null;

function pintarBateria() {
  if (!bateria) return;
  const nivel = Math.round(bateria.level * 100);
  $("bat-nivel").textContent = `${nivel} %`;
  $("bat-texto").textContent = bateria.charging ? "Enchufada" : "Laptop";
  $("bat-relleno").style.width = `${nivel}%`;
  pintarAnillo(nivel, bateria.charging);
}

async function iniciarBateria() {
  if (!navigator.getBattery) return;
  try {
    bateria = await navigator.getBattery();
  } catch (e) { return; }
  bateria.addEventListener("levelchange", pintarBateria);
  bateria.addEventListener("chargingchange", pintarBateria);
  pintarBateria();
  $("w-bateria").hidden = cWidgets.bateria === false;
  encajarWidgets();
  pintarColores();
}

/* ---------- Música: canción y portada ----------
   Lively llama a esta función cada vez que cambia la canción.
   El nombre no se puede cambiar. */
function livelyCurrentTrack(datos) {
  let cancion = null;
  try { cancion = JSON.parse(datos); } catch (e) { /* dato raro: como si no hubiera música */ }
  mostrarCancion(cancion);
  consultarEstado();
  if (typeof pintarMusicaCentro === "function") pintarMusicaCentro();
}

function mostrarCancion(cancion) {
  window.cancionActual = cancion;
  const portada = cancion && cancion.Thumbnail;
  const texto = cancion && [cancion.Title, cancion.Artist].filter(Boolean).join(" • ");
  for (const s of $("mus-cinta").children) s.textContent = texto || cMusica.sinMusica || "Nada sonando";
  $("mus-portada").classList.toggle("con-foto", Boolean(portada));
  $("mus-portada").style.backgroundImage = portada ? `url("data:image/png;base64,${portada}")` : "";
  ajustarTitulo();
}

/* ---------- Música: título que se mueve si no cabe ----------
   Da una vuelta despacio y descansa unos segundos. En pausa se queda quieto. */
let vuelta = null;
let descanso;
function ajustarTitulo() {
  const caja = $("mus-titulo");
  clearTimeout(descanso);
  if (vuelta) { vuelta.cancel(); vuelta = null; }
  caja.classList.remove("larga", "moviendo", "cortada");
  if (!caja.clientWidth || $("mus-cinta").firstElementChild.offsetWidth <= caja.clientWidth) return;
  if (cMusica.marquesina === false) { caja.classList.add("cortada"); return; }
  caja.classList.add("larga");
  if (pista.sonando) descanso = setTimeout(moverTitulo, 3000);
}
function moverTitulo() {
  const caja = $("mus-titulo");
  const [uno, dos] = $("mus-cinta").children;
  const lejos = dos.offsetWidth;                          // el segundo lleva delante el hueco
  const dura = lejos / parseFloat(getComputedStyle(caja).fontSize) * 600;
  if (!uno.offsetWidth || !lejos) return;
  caja.classList.add("moviendo");
  // 24 pasos por segundo, como el cine: se ve fluido y gasta menos de la mitad que a 60.
  vuelta = $("mus-cinta").animate([{ transform: "none" }, { transform: `translateX(${-lejos}px)` }],
    { duration: dura, easing: `steps(${Math.ceil(dura / 1000 * 24)})` });
  vuelta.onfinish = () => {
    vuelta = null;
    caja.classList.remove("moviendo");
    // Con batería descansa el triple.
    const segundos = Math.max(3, cMusica.marquesinaDescanso ?? 20) * (bateria && !bateria.charging ? 3 : 1);
    if (pista.sonando) descanso = setTimeout(moverTitulo, segundos * 1000);
  };
}

/* ---------- Música: botones y tiempo ----------
   Lively no deja controlar la música desde el fondo ni dice por dónde va. Lo hace el
   ayudante (ayudante.ps1), que abre "Mi fondo" escondido y solo escucha dentro de esta laptop. */
const AYUDANTE = "http://localhost:47615/";
const hayBotones = cMusica.botones !== false;
// Si el ayudante no responde, se explica cómo abrirlo, sin palabras técnicas.
const SIN_AYUDANTE = 'abre "Mi fondo" desde el menú Inicio (se abre solo al encender la laptop).';
let proximaConsulta;
let pista = { posicion: 0, duracion: 0, en: 0, sonando: false, mover: false };
let buscando = null;   // segundos elegidos mientras se arrastra la barra

const APPS_MUSICA = { spotify: "Spotify", chrome: "Chrome", msedge: "Edge", firefox: "Firefox", brave: "Brave", opera: "Opera", zunemusic: "Reproductor multimedia", vlc: "VLC", applemusic: "Apple Music" };
function pintarSubtitulo(d) {
  const id = ((d && d.app) || "").toLowerCase();
  const app = APPS_MUSICA[Object.keys(APPS_MUSICA).find((k) => id.includes(k))] || "Windows";
  const texto = d && d.equipo ? cMusica.subtitulo ?? "Escuchando en {equipo}" : "Spotify";
  $("mus-subtitulo").textContent = texto.replace("{equipo}", (d && d.equipo) || "").replace("{app}", app);
}
pintarSubtitulo(null);

async function pedirAlAyudante(ruta, metodo, datos) {
  const botones = $("mus-botones");
  try {
    const r = await fetch(AYUDANTE + ruta, { method: metodo, body: datos && JSON.stringify(datos), signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    botones.classList.remove("inactivo");
    botones.classList.toggle("sonando", d.estado === "Playing");
  $("musica").classList.toggle("sonando", d.estado === "Playing");
    pintarSubtitulo(d);
    if (d.pedido && typeof atenderPedido === "function") atenderPedido(d.pedido);
    if (d.actualizacion && typeof mostrarAvisoActualizacion === "function") mostrarAvisoActualizacion(d.actualizacion);
    ponerPista(d, ruta !== "estado");
    return true;
  } catch (e) {
    botones.classList.add("inactivo");
    $("musica").classList.remove("sonando");
    ponerPista({}, true);
    return false;
  }
}

function ponerPista(d, exacta) {
  const sonaba = pista.sonando;
  const nueva = {
    posicion: Number(d.posicion) || 0, duracion: Number(d.duracion) || 0, en: performance.now(),
    sonando: d.estado === "Playing", mover: Boolean(d.mover),
  };
  // Si solo difiere unas décimas se sigue con la cuenta propia, para que no dé saltitos.
  if (!exacta && nueva.sonando && sonaba && nueva.duracion === pista.duracion
    && Math.abs(nueva.posicion - posicionActual()) < 0.6) nueva.posicion = posicionActual();
  pista = nueva;
  $("mus-barra").classList.toggle("se-mueve", pista.mover);
  if (pista.sonando !== sonaba && !vuelta) ajustarTitulo();
  avanzarBarra();
}

function posicionActual() {
  const pasado = pista.sonando ? (performance.now() - pista.en) / 1000 : 0;
  return Math.min(pista.posicion + pasado, pista.duracion);
}

const aTiempo = (s) => s >= 3600
  ? `${Math.floor(s / 3600)}:${dosCifras(Math.floor(s / 60) % 60)}:${dosCifras(s % 60)}`
  : `${Math.floor(s / 60)}:${dosCifras(s % 60)}`;
function escribir(id, texto) { if ($(id).textContent !== texto) $(id).textContent = texto; }

// Mueve la barra dos veces por segundo: cada paso es de un píxel o poco más, así que se ve
// continua y casi no gasta. En pausa no hace nada.
let proximoAvance;
let fin = false;
function avanzarBarra() {
  clearTimeout(proximoAvance);
  if (!pista.duracion) {
    escribir("mus-va", "--:--");
    escribir("mus-falta", "--:--");
    $("mus-lleno").style.transform = "";
    return;
  }
  const s = buscando ?? posicionActual();
  const entero = Math.floor(s);
  escribir("mus-va", aTiempo(entero));
  escribir("mus-falta", `\u2212${aTiempo(Math.max(0, Math.round(pista.duracion) - entero))}`);
  $("mus-lleno").style.transform = `translateX(${(s / pista.duracion - 1) * 100}%)`;
  if (!pista.sonando || buscando !== null) return;
  if (s >= pista.duracion) {                              // terminó: se pregunta por la siguiente
    if (!fin) { fin = true; setTimeout(consultarEstado, 700); }
    return;
  }
  fin = false;
  proximoAvance = setTimeout(avanzarBarra, (0.5 - s % 0.5) * 1000 + 5);
}

// Pregunta al ayudante cada 5 s; si está cerrado, cada 30 s.
async function consultarEstado() {
  clearTimeout(proximaConsulta);
  const activo = await pedirAlAyudante("estado", "GET");
  clearTimeout(proximaConsulta);
  proximaConsulta = setTimeout(consultarEstado, activo ? 5000 : 30000);
}

for (const boton of document.querySelectorAll("#mus-botones button")) {
  boton.addEventListener("click", async () => {
    if (!await pedirAlAyudante(boton.dataset.orden, "POST")) avisar(`Para usar los botones, ${SIN_AYUDANTE}`, 8);
    else if (boton.dataset.orden !== "pausa") setTimeout(consultarEstado, 800);   // la canción nueva tarda un poco
  });
}

$("mus-salida").addEventListener("click", async () => {
  try {
    const r = await fetch(AYUDANTE + "salida", { method: "POST", signal: AbortSignal.timeout(4000) });
    if (!r.ok) throw new Error(r.status);
  } catch (e) { avisar(`Para elegir la salida de audio, ${SIN_AYUDANTE}`, 8); }
});

/* Clic o arrastrar la barra: adelanta o atrasa. Se manda una sola vez, al soltar. */
let abandono;
function buscarEn(e) {
  const caja = $("mus-barra").getBoundingClientRect();
  buscando = Math.min(Math.max((e.clientX - caja.left) / caja.width, 0), 1) * Math.max(0, pista.duracion - 1);
  clearTimeout(abandono);
  abandono = setTimeout(dejarDeBuscar, 8000);             // por si se pierde el aviso de soltar
  avanzarBarra();
}
function dejarDeBuscar() {
  clearTimeout(abandono);
  buscando = null;
  $("mus-barra").classList.remove("buscando");
  avanzarBarra();
}
$("mus-barra").addEventListener("mousedown", (e) => {
  if (e.button !== 0 || !pista.mover || !pista.duracion) return;
  e.preventDefault();
  $("mus-barra").classList.add("buscando");
  buscarEn(e);
});
addEventListener("mousemove", (e) => { if (buscando !== null) buscarEn(e); });
addEventListener("mouseup", async (e) => {
  if (buscando === null) return;
  buscarEn(e);
  const segundos = Math.round(buscando * 10) / 10;
  pista.posicion = segundos;                              // se ve ya, sin esperar la respuesta
  pista.en = performance.now();
  dejarDeBuscar();
  if (!await pedirAlAyudante("posicion", "POST", { segundos })) consultarEstado();
});

/* ---------- Encoger los widgets si no caben encima del dock ---------- */
function encajarWidgets() {
  estilo("--w-ajuste", 1);
  const libre = innerHeight * (1 - (cfg.espacioDock ?? 14) / 100) - $("widgets").offsetTop;
  const alto = $("widgets").offsetHeight;
  if (alto > libre && libre > 0) estilo("--w-ajuste", libre / alto);
}
addEventListener("resize", encajarWidgets);

/* ---------- Arranque ----------
   Lo llama edicion.js cuando ya está todo cargado. */
function arrancar() {
  $("w-musica").hidden = cWidgets.musica === false;
  $("mus-botones").hidden = !hayBotones;
  $("mus-salida").hidden = cMusica.botonSalida === false;
  $("mus-progreso").hidden = cMusica.progreso === false;
  estilo("--mus-fondo", cMusica.fondo);
  // "vidrio" deja ver el fondo desenfocado detrás, como el iPhone; "negro" es la tarjeta negra.
  $("musica").classList.toggle("vidrio", cMusica.estilo !== "negro");
  $("musica").classList.toggle("ondas", cMusica.ondas !== false);
  new ResizeObserver(ajustarTitulo).observe($("mus-titulo"));
  if (window.pistaTemprana) livelyCurrentTrack(window.pistaTemprana);   // llegó mientras se cargaba
  else mostrarCancion(null);
  actualizar();
  setInterval(actualizar, 1000);
  encajarWidgets();
  iniciarBateria();
  consultarEstado();
}
