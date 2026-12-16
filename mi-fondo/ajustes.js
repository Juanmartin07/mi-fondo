/* Ajustes: todo lo de config.js, con botones en vez de escribir código.
   Lo que se cambia aquí se guarda en datos/guardado.json ("ajustes") y manda sobre config.js.
   Se abre desde el icono de Mi fondo (junto al reloj de Windows) o con el lápiz > Ajustes. */
"use strict";

const ESQUINAS = [["arriba-derecha", "Arriba a la derecha"], ["arriba-izquierda", "Arriba a la izquierda"], ["abajo-derecha", "Abajo a la derecha"], ["abajo-izquierda", "Abajo a la izquierda"]];
const ENCUADRES = [["center top", "Arriba"], ["center center", "Centro"], ["center bottom", "Abajo"], ["left center", "Izquierda"], ["right center", "Derecha"]];
const LETRAS_AJUSTES = ["Barlow Condensed", "Inter", "Nunito", "Source Serif 4", "Bebas Neue"].map((f) => [f, f]);
const PALETA = ["#ffffff", "#f2f2f7", "#000000", "#1c1c1e", "#0b1a3a", "#17343f", "#ff453a", "#ff9f0a", "#ffd60a", "#30d158", "#64d2ff", "#0a84ff", "#bf5af2", "#ff6fae"];

/* Cada opción: r = dónde vive en config.js, n = nombre, t = tipo, y lo que necesite el tipo.
   Tipos: si (sí/no), num (deslizador), lista, color, rgba (color con transparencia), texto, ciudad. */
const SECCIONES = [
  { id: "general", titulo: "General", campos: [
    { r: "modoInicial", n: "Al encender, empezar con", t: "lista", op: [["ultimo", "El último que usé"], ["reloj", "Reloj grande"], ["widgets", "Cuadrícula de widgets"]] },
    { r: "botonModo.mostrar", n: "Botón para cambiar de modo", t: "si" },
    { r: "botonModo.esquina", n: "Esquina de los botones pequeños", t: "lista", op: ESQUINAS },
    { r: "centro.mostrar", n: "Botón del Centro de control", t: "si", ayuda: "Para elegir y ordenar sus botones: ábrelo y pulsa el lápiz." },
    { r: "edicion.boton", n: "Botón del lápiz (Editar)", t: "si" },
    { r: "edicion.mantenerPresionado", n: "Editar también manteniendo presionado un widget", t: "si" },
    { r: "imagenes.encuadre", n: "Si la foto de fondo no cabe, conservar la parte de", t: "lista", op: ENCUADRES },
    { r: "espacioDock", n: "Espacio libre abajo (para la barra de tareas o un dock)", t: "num", min: 0, max: 30, paso: 0.5, u: "%" },
  ] },
  { id: "reloj", titulo: "Reloj", nota: "Lo que cambies aquí reemplaza lo que elegiste con el lápiz para esa misma opción.", campos: [
    { r: "reloj.estilo", n: "Estilo", t: "lista", op: [["solido", "Sólido"], ["contorno", "Contorno"], ["degradado", "Degradado"], ["vidrio", "Vidrio"]], lapiz: "estilo" },
    { r: "reloj.color", n: "Color", t: "color", auto: "Según la foto", lapiz: "color" },
    { r: "reloj.degradadoHasta", n: "Segundo color del degradado", t: "color", auto: "Elegir solo", vacio: true },
    { r: "reloj.vidrioIntensidad", n: "Vidrio: cuánto se nota", t: "num", min: 0, max: 1, paso: 0.01, lapiz: "vidrio" },
    { r: "reloj.vidrioDeformar", n: "Vidrio: la foto se dobla en los bordes", t: "si", lapiz: "deformar" },
    { r: "reloj.opacidad", n: "Opacidad", t: "num", min: 0.2, max: 1, paso: 0.05 },
    { r: "reloj.formato24h", n: "Formato de 24 horas", t: "si" },
    { r: "reloj.clicCambiaFormato", n: "Clic en la hora cambia entre 12 h y 24 h", t: "si" },
    { r: "reloj.tamano", n: "Tamaño", t: "num", min: 8, max: 70, paso: 0.5, u: "%", lapiz: "tamano" },
    { r: "reloj.arriba", n: "Distancia desde arriba", t: "num", min: 0, max: 80, paso: 0.5, u: "%", lapiz: "y" },
    { r: "reloj.horizontal", n: "Posición de lado a lado (50 = centro)", t: "num", min: 0, max: 100, paso: 0.5, lapiz: "x" },
    { r: "reloj.fuente", n: "Letra", t: "lista", op: LETRAS_AJUSTES, lapiz: "fuente" },
    { r: "reloj.grosor", n: "Grosor de la letra", t: "num", min: 200, max: 900, paso: 50, lapiz: "grosor" },
    { r: "reloj.separacion", n: "Espacio entre números", t: "num", min: -3, max: 3, paso: 0.1 },
    { r: "fecha.mostrar", n: "Fecha encima de la hora", t: "si" },
    { r: "fecha.color", n: "Color de la fecha", t: "color", auto: "Igual que la hora" },
    { r: "fecha.tamano", n: "Tamaño de la fecha", t: "num", min: 1, max: 6, paso: 0.1, u: "%" },
  ] },
  { id: "widgets", titulo: "Widgets del reloj", nota: "Los widgets de un lado del modo reloj. Su tamaño y su sitio exacto se cambian con el lápiz.", campos: [
    { r: "widgets.calendario", n: "Calendario", t: "si" },
    { r: "widgets.bateria", n: "Batería", t: "si" },
    { r: "widgets.musica", n: "Música", t: "si" },
    { r: "widgets.lado", n: "Lado", t: "lista", op: [["izquierda", "Izquierda"], ["derecha", "Derecha"]] },
    { r: "widgets.margen", n: "Distancia al borde", t: "num", min: 0, max: 20, paso: 0.1, u: "%" },
    { r: "widgets.arriba", n: "Distancia desde arriba", t: "num", min: 0, max: 60, paso: 0.5, u: "%" },
    { r: "widgets.escala", n: "Tamaño general", t: "num", min: 0.6, max: 1.6, paso: 0.05 },
    { r: "widgets.color", n: "Color de textos y dibujos", t: "color", auto: "Según la foto" },
    { r: "widgets.colorHoy", n: "Color del número de hoy", t: "color" },
    { r: "widgets.opacidad", n: "Opacidad", t: "num", min: 0.2, max: 1, paso: 0.05 },
    { r: "widgets.vidrio", n: "Tarjeta de vidrio detrás", t: "si" },
    { r: "widgets.vidrioColor", n: "Color del vidrio", t: "rgba" },
    { r: "widgets.vidrioDesenfoque", n: "Desenfoque del vidrio", t: "num", min: 0, max: 40, paso: 1 },
    { r: "widgets.esquinas", n: "Redondeo de las esquinas", t: "num", min: 0, max: 5, paso: 0.1 },
    { r: "widgets.agrandarAlPasar", n: "Crecer al pasar el mouse", t: "num", min: 1, max: 1.1, paso: 0.005 },
    { r: "widgets.semanaEmpieza", n: "La semana empieza el", t: "lista", op: [["lunes", "Lunes"], ["domingo", "Domingo"]] },
  ] },
  { id: "tablero", titulo: "Cuadrícula", nota: "El sitio y el tamaño de cada widget se cambian con el lápiz, arrastrando. Las apps se agregan con el lápiz > + Agregar app.", campos: [
    { r: "tablero.relojCalendario.mostrar", n: "Hora y calendario", t: "si" },
    { r: "tablero.clima.mostrar", n: "Clima", t: "si" },
    { r: "tablero.musica.mostrar", n: "Música", t: "si" },
    { r: "tablero.fotoGrande.mostrar", n: "Foto grande", t: "si" },
    { r: "tablero.fotoMediana.mostrar", n: "Foto mediana", t: "si" },
    { r: "tablero.iconos.mostrar", n: "Íconos de apps", t: "si" },
    { r: "tablero.relojAnalogico.mostrar", n: "Reloj de agujas", t: "si" },
    { r: "tablero.relojAnalogico.segundero", n: "Reloj de agujas: segundero", t: "si" },
    { r: "tablero.bateria.mostrar", n: "Batería", t: "si" },
    { r: "tablero.frase.mostrar", n: "Frase", t: "si" },
    { r: "tablero.iconos.porFila", n: "Íconos por fila", t: "num", min: 3, max: 10, paso: 1 },
    { r: "tablero.iconos.tamano", n: "Tamaño de los íconos", t: "num", min: 5, max: 16, paso: 0.5 },
    { r: "tablero.iconos.nombres", n: "Nombre debajo de cada ícono", t: "si" },
    { r: "tablero.iconos.maximo", n: "Máximo de apps", t: "num", min: 1, max: 30, paso: 1 },
    { r: "tablero.fotoGrande.encuadre", n: "Foto grande: si no cabe, conservar", t: "lista", op: ENCUADRES },
    { r: "tablero.fotoMediana.encuadre", n: "Foto mediana: si no cabe, conservar", t: "lista", op: ENCUADRES },
    { r: "tablero.arriba", n: "Distancia desde arriba", t: "num", min: 0, max: 20, paso: 0.5, u: "%" },
    { r: "tablero.espacio", n: "Separación entre widgets", t: "num", min: 0.5, max: 6, paso: 0.1 },
    { r: "tablero.oscurecerFondo", n: "Oscurecer la foto de fondo", t: "num", min: 0, max: 0.9, paso: 0.05 },
    { r: "tablero.vidrioColor", n: "Vidrio oscuro", t: "rgba" },
    { r: "tablero.vidrioColorClaro", n: "Vidrio para fotos claras", t: "rgba" },
    { r: "tablero.vidrioDesenfoque", n: "Desenfoque del vidrio", t: "num", min: 0, max: 40, paso: 1 },
    { r: "tablero.esquinas", n: "Redondeo de las esquinas", t: "num", min: 0, max: 6, paso: 0.1 },
    { r: "tablero.agrandarAlPasar", n: "Crecer al pasar el mouse", t: "num", min: 1, max: 1.06, paso: 0.005 },
    { r: "tablero.color", n: "Color de los textos", t: "color", auto: "Según la foto" },
    { r: "tablero.colorHoy", n: "Color del número de hoy", t: "color" },
    { r: "tablero.fuente", n: "Letra de la hora, el calendario y la frase", t: "lista", op: LETRAS_AJUSTES },
  ] },
  { id: "musica", titulo: "Música", campos: [
    { r: "musica.estilo", n: "Estilo del reproductor", t: "lista", op: [["vidrio", "Vidrio"], ["negro", "Negro"]] },
    { r: "musica.fondo", n: "Color del estilo negro", t: "color" },
    { r: "musica.ondas", n: "Ondas que se mueven con la música", t: "si" },
    { r: "musica.botones", n: "Botones anterior / pausa / siguiente", t: "si" },
    { r: "musica.progreso", n: "Barra de tiempo", t: "si" },
    { r: "musica.botonSalida", n: "Botón para elegir bocinas o audífonos", t: "si" },
    { r: "musica.marquesina", n: "El título se mueve si no cabe", t: "si" },
    { r: "musica.marquesinaDescanso", n: "Segundos de descanso entre vueltas", t: "num", min: 3, max: 120, paso: 1 },
    { r: "musica.subtitulo", n: "Texto gris ({equipo} = tu laptop, {app} = Spotify, Chrome…)", t: "texto" },
    { r: "musica.sinMusica", n: "Texto cuando no suena nada", t: "texto" },
  ] },
  { id: "clima", titulo: "Clima y frase", campos: [
    { r: "clima", n: "Ciudad del clima", t: "ciudad" },
    { r: "clima.actualizarCadaMinutos", n: "Actualizar cada (minutos)", t: "num", min: 10, max: 180, paso: 5 },
    { r: "frase.texto", n: "Frase", t: "texto", largo: true },
    { r: "frase.autor", n: "Autor de la frase (opcional)", t: "texto" },
  ] },
  { id: "vidrio", titulo: "Vidrio", nota: "El punto del medio es como se ve ahora. A la izquierda, más transparente o con menos desenfoque; a la derecha, más opaco o con más desenfoque. Mientras mueves una barra, este panel se aparta para que veas el cambio en vivo. Las letras llevan una sombra suave para que siempre se lean.", campos: camposVidrio() },
  { id: "avisos", titulo: "Notificaciones", nota: "Las notificaciones de Windows (WhatsApp, correo…). En el modo reloj, sin ventanas tapando el fondo, se quedan recogidas abajo hasta que las veas. Gira la ruedita hacia arriba en cualquier parte del fondo (o dos dedos en el touchpad, o el dedo en la pantalla, hacia arriba): la hora se achica y sale el centro de notificaciones, como en el iPhone. Si sigues, se recorre la lista; hacia abajo, Esc o un clic en un espacio vacío, todo vuelve a su sitio. Un clic en una abre la app y deslizarla a un lado la borra. En el modo widgets, o si hay alguna ventana abierta, salen arriba en el centro y se van solas. Con «No molestar», en pantalla completa o en juegos no sale nada arriba: se guardan abajo. Si el mismo mensaje llega por dos caminos (por ejemplo WhatsApp y Enlace Móvil), sale una sola vez. Se guardan como mucho 50 y se borran solas a las 24 horas. Mientras esté activado, Windows no muestra su aviso de abajo a la derecha, pero el historial (Windows + N) sigue igual. Todo se queda en tu laptop: nada se envía a internet. Necesita que Mi fondo esté abierto (el ícono junto al reloj).", campos: [
    { r: "avisos.activo", n: "Avisos de notificaciones", t: "si" },
    { r: "avisos.abajo", n: "En el modo reloj, guardarlas abajo como en el iPad", t: "si", si: conAvisos },
    { r: "avisos.silenciarLlamadas", n: "Con «No molestar», silenciar las llamadas (WhatsApp, Teams, Enlace Móvil…) y avisarme luego de las perdidas", t: "si", si: conAvisos },
    { r: "avisos.segundos", n: "Segundos que se queda el aviso de arriba", t: "num", min: 2, max: 15, paso: 1, si: conAvisos },
    { t: "subtitulo", n: "El montón de abajo", ayuda: "Mientras mueves una barra, este panel se aparta para que veas el cambio. Su sitio y su tamaño también se cambian con el lápiz.", si: conAvisos },
    { r: "avisos.tamano", n: "Tamaño", t: "num", min: 0.7, max: 1.5, paso: 0.05, vivo: true, si: conAvisos },
    { r: "avisos.ancho", n: "Ancho máximo", t: "num", min: 34, max: 95, paso: 1, u: " %", vivo: true, si: conAvisos },
    { r: "avisos.tarjetas", n: "Tarjetas que se ven antes de agruparlas", t: "num", min: 1, max: 4, paso: 1, vivo: true, si: conAvisos },
    { r: "vidrio.avisos.transparencia", n: "Transparencia del vidrio", t: "vidrio", izq: "Muy transparente", der: "Muy opaco", parte: "avisos", si: conAvisos },
    { r: "vidrio.avisos.desenfoque", n: "Desenfoque del vidrio", t: "vidrio", izq: "Poco", der: "Mucho", parte: "avisos", si: conAvisos },
    { t: "subtitulo", n: "Qué apps muestran notificaciones", ayuda: "Salen las apps que ya te han mandado alguna. Las que apagues no salen ni arriba ni abajo.", si: conAvisos },
    { r: "avisos.apagadas", t: "appsAvisos", si: conAvisos },
  ] },
  { id: "profundidad", titulo: "Profundidad", campos: [{ r: "", t: "recortador" }] },
  { id: "acerca", titulo: "Actualizaciones", campos: [{ r: "", t: "acerca" }] },
];

function conAvisos(b) { return Boolean(b.avisos && b.avisos.activo === true); }

function camposVidrio() {
  const separado = (b) => leer(b, "vidrio.separado") === true;
  const barras = (raiz, nombre, parte, si) => [
    { r: raiz + ".transparencia", n: nombre ? "Transparencia" : "Transparencia (todo)", t: "vidrio", izq: "Muy transparente", der: "Muy opaco", parte, si },
    { r: raiz + ".desenfoque", n: nombre ? "Desenfoque" : "Desenfoque del fondo detrás (todo)", t: "vidrio", izq: "Poco", der: "Mucho", parte, si },
  ];
  const c = [...barras("vidrio", "", "general"), { r: "vidrio.separado", n: "Ajustar cada parte por separado (se suma a lo de arriba)", t: "si" }];
  for (const [p, nombre, ayuda] of [
    ["hora", "La hora", "Solo se nota con el estilo «Vidrio» de la hora (Ajustes > Reloj)."],
    ["widgets", "Widgets", "Los del modo reloj y los de la cuadrícula."],
    ["musica", "Reproductor de música", "Con el estilo «Vidrio» del reproductor."],
    ["centro", "Centro de control", "Al mover estas barras se abre el centro de control para verlo."],
  ]) c.push({ t: "subtitulo", n: nombre, ayuda, si: separado }, ...barras("vidrio." + p, nombre, p, separado));
  c.push({ t: "restablecerVidrio" });
  return c;
}

const aj = { abierto: false, seccion: "general", base: null, borrador: null, cambiados: new Set() };

const leer = (o, ruta) => ruta.split(".").reduce((x, k) => (x == null ? undefined : x[k]), o);
function escribirEn(o, ruta, valor) {
  const partes = ruta.split(".");
  let x = o;
  for (const k of partes.slice(0, -1)) x = x[k] = x[k] && typeof x[k] === "object" ? x[k] : {};
  if (valor === undefined) delete x[partes.at(-1)]; else x[partes.at(-1)] = valor;
}
const copia = (o) => JSON.parse(JSON.stringify(o ?? {}));

function crearAjustes() {
  const div = document.createElement("div");
  div.id = "ajustes";
  div.hidden = true;
  div.innerHTML = `<div id="aj-ventana" role="dialog" aria-label="Ajustes">
      <nav id="aj-menu"><h2>Ajustes</h2></nav>
      <div id="aj-cuerpo"><h3 id="aj-titulo"></h3><p id="aj-nota"></p><div id="aj-campos"></div></div>
      <div id="aj-paginas"><button id="aj-arriba" type="button" aria-label="Subir">▲</button><button id="aj-abajo" type="button">Más ▼</button></div>
      <footer id="aj-pie">
        <button id="aj-restablecer" type="button">Volver a lo de fábrica</button>
        <span></span>
        <button id="aj-cancelar" type="button">Cancelar</button>
        <button id="aj-guardar" type="button" class="principal">Guardar</button>
      </footer>
    </div>`;
  document.body.append(div);
  for (const s of SECCIONES) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.seccion = s.id;
    b.textContent = s.titulo;
    b.addEventListener("click", () => { aj.seccion = s.id; pintarSeccion(); });
    $("aj-menu").append(b);
  }
  $("aj-cancelar").addEventListener("click", cerrarAjustes);
  $("aj-guardar").addEventListener("click", guardarAjustes);
  $("aj-restablecer").addEventListener("click", restablecerAjustes);
  // En Lively la rueda del mouse no llega al fondo: se pasa de página con botones.
  const pasar = (lado) => { const c = $("aj-cuerpo"); c.scrollBy({ top: lado * c.clientHeight * 0.8, behavior: "smooth" }); };
  $("aj-arriba").addEventListener("click", () => pasar(-1));
  $("aj-abajo").addEventListener("click", () => pasar(1));
  $("aj-cuerpo").addEventListener("scroll", pintarPaginas);
  div.addEventListener("mousedown", (e) => { if (e.target === div) cerrarAjustes(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && aj.abierto) cerrarAjustes(); });
}

function abrirAjustes(seccion) {
  if (typeof cerrarCentro === "function" && !$("centro").hidden) cerrarCentro();
  if (editando) salirEdicion();   // guarda lo que se movió con el lápiz
  // "base" = lo de fábrica (config.js + datos/config.js), sin lo elegido en Ajustes
  aj.base = mezclar(copia(CONFIG_BASE), PROPIO);
  aj.borrador = copia(CFG);
  aj.cambiados.clear();
  aj.restablecer = false;
  if (seccion) aj.seccion = seccion;
  aj.abierto = true;
  $("ajustes").hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => $("ajustes").classList.add("abierto")));
  pintarSeccion();
}
function cerrarAjustes() {
  aj.abierto = false;
  aplicarVidrio(CFG.vidrio);      // lo que se probó sin guardar, se deshace
  if (typeof ajustesMonton === "function") { ajustesMonton(CFG.avisos); pintarMonton(); }
  clearInterval(aj.esperaRecortador);
  $("ajustes").classList.remove("abierto");
  setTimeout(() => { if (!aj.abierto) $("ajustes").hidden = true; }, 220);
}

function pintarSeccion() {
  const s = SECCIONES.find((x) => x.id === aj.seccion) || SECCIONES[0];
  for (const b of $("aj-menu").querySelectorAll("button")) b.classList.toggle("activo", b.dataset.seccion === s.id);
  $("aj-titulo").textContent = s.titulo;
  $("aj-nota").textContent = s.nota || "";
  $("aj-nota").hidden = !s.nota;
  const campos = $("aj-campos");
  campos.innerHTML = "";
  clearInterval(aj.esperaRecortador);
  for (const c of s.campos) if (!c.si || c.si(aj.borrador)) campos.append(pintarCampo(c));
  $("aj-pie").hidden = s.id === "profundidad" || s.id === "acerca";
  $("aj-cuerpo").scrollTop = 0;
  requestAnimationFrame(pintarPaginas);
}

function pintarPaginas() {
  const c = $("aj-cuerpo");
  const sobra = c.scrollHeight - c.clientHeight > 4;
  $("aj-paginas").hidden = !sobra;
  $("aj-arriba").disabled = c.scrollTop < 4;
  $("aj-abajo").disabled = c.scrollTop >= c.scrollHeight - c.clientHeight - 4;
}

// Arrastrar un deslizador: Lively manda los movimientos sin el botón marcado, así que se sigue a mano.
function arrastrarRango(r, empezar, terminar) {
  r.addEventListener("mousedown", (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    if (empezar) empezar();
    const poner = (ev) => {
      const caja = r.getBoundingClientRect();
      const f = Math.max(0, Math.min(1, (ev.clientX - caja.left) / caja.width));
      const min = Number(r.min), max = Number(r.max), paso = Number(r.step) || 1;
      r.value = Math.round((min + f * (max - min)) / paso) * paso;
      r.dispatchEvent(new Event("input"));
    };
    const soltar = () => { removeEventListener("mousemove", poner); removeEventListener("mouseup", soltar); if (terminar) terminar(); };
    addEventListener("mousemove", poner);
    addEventListener("mouseup", soltar);
    poner(e);
  });
}

function cambiar(c, valor) {
  escribirEn(aj.borrador, c.r, valor);
  aj.cambiados.add(c.r);
  if (c.r === "vidrio.separado") { aplicarVidrio(aj.borrador.vidrio); setTimeout(pintarSeccion, 0); }
  if (c.r === "avisos.activo") setTimeout(pintarSeccion, 0);
}

/* ---------- Vidrio en vivo ---------- */
function vidrioEnVivo(c) {
  aplicarVidrio(aj.borrador.vidrio);
  if (c.parte === "general" || c.parte === "avisos") avisoDePrueba();
  if (c.parte === "avisos" && typeof pintarMonton === "function") pintarMonton();
}
// Un aviso de ejemplo arriba (lo muestra el ícono de Mi fondo) con el vidrio que se está probando.
function avisoDePrueba() {
  clearTimeout(avisoDePrueba.espera);
  const ahora = performance.now();
  if (ahora - (avisoDePrueba.ultimo || 0) < 150) { avisoDePrueba.espera = setTimeout(avisoDePrueba, 160); return; }
  avisoDePrueba.ultimo = ahora;
  const x = vidrioDe("avisos", aj.borrador.vidrio);
  fetch(AYUDANTE + "avisos-prueba", {
    method: "POST", body: JSON.stringify({ transparencia: x.t, desenfoque: x.d }), signal: AbortSignal.timeout(3000),
  }).catch(() => {});
}
function empezarVistaVidrio(caja, c) {
  document.body.classList.add("arrastrando");      // la hora de vidrio se dibuja más rápido mientras tanto
  $("ajustes").classList.add("viendo");
  const f = caja.closest(".aj-fila");
  if (f) f.classList.add("moviendo");
  if (c.parte === "centro" && $("centro").hidden) { aj.centroAbierto = true; abrirCentro(); }
  // El montón de notificaciones, con unas de ejemplo si no hay ninguna
  if ((c.parte === "avisos" || c.vivo) && typeof montonDeMuestra === "function") { ajustesMonton(aj.borrador.avisos); montonDeMuestra(true); }
}
function terminarVistaVidrio() {
  document.body.classList.remove("arrastrando");
  $("ajustes").classList.remove("viendo");
  for (const f of document.querySelectorAll("#aj-campos .moviendo")) f.classList.remove("moviendo");
  if (aj.centroAbierto) { aj.centroAbierto = false; cerrarCentro(); }
  if (typeof montonDeMuestra === "function" && mo.muestra) montonDeMuestra(false);
  if (typeof pintarPronto === "function") pintarPronto();   // la hora otra vez con todo el detalle
}
function restablecerVidrio() {
  aj.borrador.vidrio = copia(leer(aj.base, "vidrio"));
  for (const s of SECCIONES) for (const c of s.campos) if (c.r && c.r.startsWith("vidrio.")) aj.cambiados.add(c.r);
  aplicarVidrio(aj.borrador.vidrio);
  pintarSeccion();
  avisar("El vidrio volvió a como viene. Pulsa Guardar para dejarlo así.", 5);
}

function fila(c, control) {
  const d = document.createElement("div");
  d.className = "aj-fila";
  const etiqueta = document.createElement("label");
  etiqueta.textContent = c.n;
  d.append(etiqueta, control);
  if (c.ayuda) {
    const p = document.createElement("small");
    p.textContent = c.ayuda;
    d.append(p);
  }
  return d;
}

function botonOpcion(texto, activo, alPulsar) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = texto;
  b.classList.toggle("activo", activo);
  b.addEventListener("click", alPulsar);
  return b;
}

function pintarCampo(c) {
  const valor = c.r ? leer(aj.borrador, c.r) : undefined;
  const caja = document.createElement("div");
  caja.className = `aj-control aj-${c.t}`;
  const repintar = () => caja.parentElement.replaceWith(pintarCampo(c));
  switch (c.t) {
    case "si": {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "aj-interruptor";
      b.setAttribute("role", "switch");
      b.setAttribute("aria-checked", String(valor !== false));
      b.addEventListener("click", () => { cambiar(c, valor === false); repintar(); });
      caja.append(b);
      break;
    }
    case "lista":
      for (const [v, t] of c.op) caja.append(botonOpcion(t, valor === v, () => { cambiar(c, v); repintar(); }));
      if (c.op.every(([v]) => v !== valor) && valor) caja.append(botonOpcion(String(valor), true, () => {}));
      break;
    case "num": {
      const r = document.createElement("input");
      r.type = "range";
      Object.assign(r, { min: c.min, max: c.max, step: c.paso });
      r.value = typeof valor === "number" ? valor : c.min;
      const muestra = document.createElement("output");
      const decimales = String(c.paso).split(".")[1]?.length || 0;
      const ver = () => { muestra.textContent = Number(r.value).toFixed(decimales) + (c.u || ""); };
      r.addEventListener("input", () => {
        cambiar(c, Number(r.value)); ver();
        if (c.vivo && typeof ajustesMonton === "function") { ajustesMonton(aj.borrador.avisos); pintarMonton(); }
      });
      if (c.vivo) arrastrarRango(r, () => empezarVistaVidrio(caja, c), terminarVistaVidrio);
      else arrastrarRango(r);
      ver();
      caja.append(r, muestra);
      break;
    }
    case "color":
    case "rgba": {
      const alfa = c.t === "rgba" ? leerAlfa(valor) : 1;
      const hex = aHex(valor);
      if (c.auto) caja.append(botonOpcion(c.auto, valor === "auto" || (c.vacio && !valor), () => { cambiar(c, c.vacio ? "" : "auto"); repintar(); }));
      for (const p of PALETA) {
        const b = botonOpcion("", hex === p && valor !== "auto" && valor !== "", () => { cambiar(c, c.t === "rgba" ? aRgba(p, alfa) : p); repintar(); });
        b.className += " aj-muestra";
        b.style.background = p;
        b.title = p;
        caja.append(b);
      }
      const t = document.createElement("input");
      t.type = "text";
      t.placeholder = "#rrggbb";
      t.maxLength = 7;
      t.value = hex && !PALETA.includes(hex) ? hex : "";
      t.addEventListener("change", () => {
        if (/^#[0-9a-f]{6}$/i.test(t.value.trim())) { cambiar(c, c.t === "rgba" ? aRgba(t.value.trim(), alfa) : t.value.trim().toLowerCase()); repintar(); }
        else if (t.value) avisar("Escribe el color así: # y seis letras o números, por ejemplo #ff9f0a.", 5);
      });
      caja.append(t);
      if (c.t === "rgba") {
        const r = document.createElement("input");
        r.type = "range";
        Object.assign(r, { min: 0, max: 1, step: 0.01, value: alfa, title: "Cuánto se nota" });
        r.addEventListener("input", () => cambiar(c, aRgba(hex || "#ffffff", Number(r.value))));
        arrastrarRango(r);
        caja.append(r);
      }
      break;
    }
    case "vidrio": {
      const r = document.createElement("input");
      r.type = "range";
      Object.assign(r, { min: -1, max: 1, step: 0.05 });
      r.value = typeof valor === "number" ? valor : 0;
      const muestra = document.createElement("output");
      const ver = () => {
        const v = Number(r.value);
        muestra.textContent = Math.abs(v) < 0.001 ? "Normal" : (v > 0 ? "+" : "−") + Math.round(Math.abs(v) * 100) + " %";
      };
      const extremos = document.createElement("div");
      extremos.className = "aj-extremos";
      for (const t of [c.izq, c.der]) { const s = document.createElement("span"); s.textContent = t; extremos.append(s); }
      r.addEventListener("input", () => { cambiar(c, Math.round(Number(r.value) * 100) / 100); ver(); vidrioEnVivo(c); });
      arrastrarRango(r, () => empezarVistaVidrio(caja, c), terminarVistaVidrio);
      ver();
      caja.append(r, muestra, extremos);
      break;
    }
    case "subtitulo": {
      const h = document.createElement("div");
      h.className = "aj-subtitulo";
      h.textContent = c.n;
      if (c.ayuda) { const s = document.createElement("small"); s.textContent = c.ayuda; h.append(s); }
      return h;
    }
    case "restablecerVidrio": {
      const d = document.createElement("div");
      d.className = "aj-boton-fila";
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Restablecer el vidrio (como viene)";
      b.addEventListener("click", restablecerVidrio);
      d.append(b);
      return d;
    }
    case "texto": {
      const t = document.createElement(c.largo ? "textarea" : "input");
      if (!c.largo) t.type = "text";
      t.value = valor ?? "";
      t.maxLength = 200;
      t.addEventListener("input", () => cambiar(c, t.value));
      caja.append(t);
      break;
    }
    case "ciudad": return pintarCiudad(c);
    case "appsAvisos": return pintarAppsAvisos(c);
    case "recortador": return pintarRecortador();
    case "acerca": return pintarAcerca();
  }
  return fila(c, caja);
}

/* ---------- Qué apps muestran notificaciones ----------
   La lista la apunta el ícono de Mi fondo (datos/avisos-apps.json) con las que han mandado alguna. */
function pintarAppsAvisos(c) {
  const caja = document.createElement("div");
  caja.className = "aj-apps-avisos";
  caja.textContent = "Buscando las apps…";
  (async () => {
    const apps = new Map();
    try {
      const r = await fetch("datos/avisos-apps.json", { cache: "no-store" });
      if (r.ok) for (const a of (await r.json()).apps || []) if (a && typeof a.clave === "string" && a.clave) apps.set(a.clave, String(a.nombre || a.clave));
    } catch (e) { /* todavía ninguna */ }
    if (typeof mo === "object") for (const a of mo.lista) if (a.clave && !apps.has(a.clave)) apps.set(a.clave, limpio(a.app) || a.clave);
    caja.replaceChildren();
    if (!apps.size) { caja.textContent = "Todavía no ha llegado ninguna notificación."; return; }
    const lista = [...apps].sort((x, y) => x[1].localeCompare(y[1], "es"));
    for (const [clave, nombre] of lista) {
      const apagadas = () => (Array.isArray(leer(aj.borrador, c.r)) ? leer(aj.borrador, c.r) : []);
      const b = document.createElement("button");
      b.type = "button";
      b.className = "aj-interruptor";
      b.setAttribute("role", "switch");
      const pintar = () => b.setAttribute("aria-checked", String(!apagadas().includes(clave)));
      b.addEventListener("click", () => {
        const l = apagadas().filter((x) => x !== clave);
        if (b.getAttribute("aria-checked") === "true") l.push(clave);
        cambiar(c, l);
        pintar();
      });
      pintar();
      caja.append(fila({ n: nombre }, b));
    }
    requestAnimationFrame(pintarPaginas);
  })();
  return caja;
}

/* ---------- Colores ---------- */
function aHex(v) {
  if (typeof v !== "string") return "";
  if (/^#[0-9a-f]{6}$/i.test(v)) return v.toLowerCase();
  const m = v.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  return m ? "#" + m.slice(1, 4).map((n) => Number(n).toString(16).padStart(2, "0")).join("") : "";
}
function leerAlfa(v) {
  const m = typeof v === "string" && v.match(/rgba\([^)]*,\s*([\d.]+)\s*\)/i);
  return m ? Number(m[1]) : 1;
}
function aRgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${Math.round(a * 100) / 100})`;
}

/* ---------- Ciudad del clima: se busca por nombre (Open-Meteo) ---------- */
function pintarCiudad(c) {
  const caja = document.createElement("div");
  caja.className = "aj-control aj-ciudad";
  const clima = leer(aj.borrador, "clima") || {};
  const actual = document.createElement("p");
  actual.textContent = clima.nombre && typeof clima.latitud === "number" ? `Ahora: ${clima.nombre}` : "Todavía no hay ciudad elegida.";
  const t = document.createElement("input");
  t.type = "text";
  t.placeholder = "Escribe tu ciudad, por ejemplo: Quito";
  const buscar = botonOpcion("Buscar", false, () => buscarCiudad(t.value, lista));
  const lista = document.createElement("div");
  lista.className = "aj-resultados";
  t.addEventListener("keydown", (e) => { if (e.key === "Enter") buscarCiudad(t.value, lista); });
  const linea = document.createElement("div");
  linea.className = "aj-buscar";
  linea.append(t, buscar);
  caja.append(actual, linea, lista);
  lista.elegir = (r) => {
    const nombre = r.name;
    escribirEn(aj.borrador, "clima.nombre", nombre);
    escribirEn(aj.borrador, "clima.latitud", Math.round(r.latitude * 10000) / 10000);
    escribirEn(aj.borrador, "clima.longitud", Math.round(r.longitude * 10000) / 10000);
    for (const k of ["clima.nombre", "clima.latitud", "clima.longitud"]) aj.cambiados.add(k);
    caja.parentElement.replaceWith(pintarCiudad(c));
    avisar(`Ciudad elegida: ${nombre}. Pulsa Guardar.`, 4);
  };
  return fila(c, caja);
}

async function buscarCiudad(texto, lista) {
  texto = texto.trim();
  lista.innerHTML = "";
  if (texto.length < 2) { lista.textContent = "Escribe al menos dos letras."; return; }
  lista.textContent = "Buscando…";
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?count=8&language=es&format=json&name=${encodeURIComponent(texto)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    lista.innerHTML = "";
    if (!d.results || !d.results.length) { lista.textContent = "No encontré esa ciudad. Revisa cómo se escribe o prueba con una ciudad cercana más grande."; return; }
    for (const x of d.results) {
      const lugar = [x.name, x.admin1, x.country].filter(Boolean).join(", ");
      lista.append(botonOpcion(lugar, false, () => lista.elegir(x)));
    }
  } catch (e) {
    lista.textContent = "No pude buscar la ciudad. Revisa que haya internet e inténtalo otra vez.";
  }
}

/* ---------- Recortador (efecto de profundidad en tus propios fondos) ---------- */
function pintarRecortador() {
  const d = document.createElement("div");
  d.className = "aj-bloque";
  d.innerHTML = `<p>Con la profundidad, las montañas, los edificios o la persona de la foto quedan <b>delante</b> de la hora.
    Los fondos incluidos ya la traen. Para tus propios fondos, Mi fondo necesita preparar un recortador
    una sola vez (descarga unos 500 MB).</p><p id="aj-rec-estado">Mirando…</p><div id="aj-rec-botones"></div>`;
  setTimeout(() => mirarRecortador(), 0);
  aj.esperaRecortador = setInterval(mirarRecortador, 2000);
  return d;
}

async function mirarRecortador(empezar) {
  const estado = $("aj-rec-estado");
  if (!estado) { clearInterval(aj.esperaRecortador); return; }
  const botones = $("aj-rec-botones");
  let d;
  try {
    const r = await fetch(AYUDANTE + "recortador", { method: empezar ? "POST" : "GET", signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(r.status);
    d = await r.json();
  } catch (e) {
    estado.textContent = `Para esto, ${SIN_AYUDANTE}`;
    botones.innerHTML = "";
    return;
  }
  estado.textContent = d.listo ? "✓ El recortador está preparado: cada fondo nuevo que agregues tendrá profundidad (tarda unos segundos por foto)."
    : d.trabajando ? `Preparando… ${d.paso || ""}  (puedes cerrar Ajustes; sigue solo)`
    : d.sinPython ? "Falta Python, un programa gratuito. Descárgalo de python.org (versión 3.12 o 3.13, 64 bits) y al instalarlo marca «Add python.exe to PATH». Después vuelve aquí."
    : d.error ? `No se pudo terminar: ${d.error}`
    : "Todavía no está preparado.";
  botones.innerHTML = "";
  if (!d.listo && !d.trabajando) botones.append(botonOpcion(d.error || d.sinPython ? "Intentar otra vez" : "Preparar ahora", false, () => mirarRecortador(true)));
}

/* ---------- Versión y actualizaciones (la parte de buscar está en revisarActualizacion) ---------- */
function pintarAcerca() {
  const d = document.createElement("div");
  d.className = "aj-bloque";
  d.innerHTML = `<p>Mi fondo <b id="aj-version"></b></p><p id="aj-act-estado"></p><div id="aj-act-botones"></div>
    <p class="aj-pequeno">Las actualizaciones solo se descargan del repositorio oficial de Mi fondo en GitHub, se comprueba
    su firma antes de instalarlas y nunca se instalan sin preguntarte. Tus fotos, fondos, posiciones y ajustes se conservan.</p>`;
  setTimeout(() => { if (typeof pintarActualizacion === "function") pintarActualizacion(); }, 0);
  return d;
}

/* ---------- Guardar ---------- */
const LAPIZ = { estilo: "estilo", color: null, vidrio: "vidrio", deformar: "deformar", tamano: "tamano", y: "y", x: "x", fuente: "fuente", grosor: "grosor" };

async function guardarAjustes() {
  // Solo se guarda lo que es distinto de fábrica; lo demás no se apunta.
  const nuevos = aj.restablecer ? {} : copia(guardado.ajustes);
  if (aj.restablecer) {   // lo de fábrica, pero sin perder la ciudad ni el orden del centro de control
    const antes = guardado.ajustes || {};
    if (antes.centro) nuevos.centro = antes.centro;
    if (antes.clima && typeof antes.clima.latitud === "number") nuevos.clima = { nombre: antes.clima.nombre, latitud: antes.clima.latitud, longitud: antes.clima.longitud };
  }
  for (const s of SECCIONES) for (const c of s.campos) {
    if (!c.r || c.t === "ciudad") continue;
    if (!aj.cambiados.has(c.r) && !aj.restablecer) continue;
    const v = leer(aj.borrador, c.r);
    escribirEn(nuevos, c.r, JSON.stringify(v) === JSON.stringify(leer(aj.base, c.r)) ? undefined : v);
  }
  if (aj.cambiados.has("clima.latitud")) for (const k of ["nombre", "latitud", "longitud"]) escribirEn(nuevos, "clima." + k, leer(aj.borrador, "clima." + k));
  limpiarVacios(nuevos);

  // La hora cambiada aquí reemplaza lo que se eligió con el lápiz para lo mismo.
  let disenoCambiado = false;
  for (const s of SECCIONES) for (const c of s.campos) {
    if (!c.lapiz || !aj.cambiados.has(c.r)) continue;
    if (c.lapiz === "color") {
      for (const f of Object.values(diseno.fotos || {})) if (f && "color" in f) { delete f.color; disenoCambiado = true; }
    } else if (diseno.hora && c.lapiz in diseno.hora) { delete diseno.hora[c.lapiz]; disenoCambiado = true; }
  }

  $("aj-guardar").disabled = true;
  const ok = await guardar("ajustes", nuevos) && (!disenoCambiado || await guardar("diseno", diseno));
  $("aj-guardar").disabled = false;
  if (!ok) { avisar(`No se pudo guardar. Para guardar los ajustes, ${SIN_AYUDANTE}`, 10); return; }
  location.reload();
}

function limpiarVacios(o) {
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      limpiarVacios(v);
      if (!Object.keys(v).length) delete o[k];
    }
  }
}

function restablecerAjustes() {
  if (!aj.confirmandoFabrica) {
    aj.confirmandoFabrica = true;
    $("aj-restablecer").textContent = "¿Seguro? Pulsa otra vez";
    setTimeout(() => { aj.confirmandoFabrica = false; if ($("aj-restablecer")) $("aj-restablecer").textContent = "Volver a lo de fábrica"; }, 4000);
    return;
  }
  aj.confirmandoFabrica = false;
  $("aj-restablecer").textContent = "Volver a lo de fábrica";
  const clima = copia(aj.borrador.clima);   // la ciudad no se pierde
  aj.borrador = copia(aj.base);
  aj.borrador.clima = clima;
  aj.restablecer = true;
  aplicarVidrio(aj.borrador.vidrio);
  pintarSeccion();
  avisar("Listo. Pulsa Guardar para aplicarlo. (Tu ciudad, tus fotos y el orden del centro de control se mantienen.)", 6);
}

/* ---------- Actualizaciones: aviso en el escritorio ----------
   El ayudante mira una vez al día. Nunca se instala nada sin pulsar "Actualizar". */
let esperaActualizar;
function crearAvisoActualizacion() {
  const d = document.createElement("div");
  d.id = "aviso-actualizacion";
  d.hidden = true;
  d.innerHTML = `<b>Hay una actualización disponible</b><span id="act-texto"></span>
    <div><button id="act-luego" type="button">Más tarde</button><button id="act-si" type="button">Actualizar</button></div>`;
  document.body.append(d);
  $("act-luego").addEventListener("click", async () => {
    d.hidden = true;
    try { await fetch(AYUDANTE + "actualizacion", { method: "POST", body: '{"posponer":true}', signal: AbortSignal.timeout(6000) }); } catch (e) { }
  });
  $("act-si").addEventListener("click", instalarActualizacion);
}

function mostrarAvisoActualizacion(version) {
  const d = $("aviso-actualizacion");
  if (!d || !d.hidden || esperaActualizar) return;
  $("act-texto").textContent = `Versión ${version}. Tus fotos, fondos y ajustes se conservan.`;
  $("act-luego").hidden = $("act-si").hidden = false;
  d.hidden = false;
}

async function instalarActualizacion() {
  $("act-luego").hidden = $("act-si").hidden = true;
  $("act-texto").textContent = "Empezando…";
  $("aviso-actualizacion").hidden = false;
  try {
    const r = await fetch(AYUDANTE + "actualizacion", { method: "POST", body: '{"instalar":true}', signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(r.status);
  } catch (e) {
    $("act-texto").textContent = `No se pudo empezar. Para actualizar, ${SIN_AYUDANTE}`;
    $("act-luego").hidden = false;
    return;
  }
  clearInterval(esperaActualizar);
  esperaActualizar = setInterval(async () => {
    let e;
    try { e = await (await fetch(AYUDANTE + "actualizacion", { signal: AbortSignal.timeout(4000) })).json(); }
    catch (x) { $("act-texto").textContent = "Instalando… (el fondo se recargará solo)"; return; }   // el ayudante se reinicia
    if (e.error) {
      clearInterval(esperaActualizar); esperaActualizar = 0;
      $("act-texto").textContent = e.error;
      $("act-luego").hidden = false;
      $("act-luego").textContent = "Cerrar";
      return;
    }
    $("act-texto").textContent = e.paso || "Preparando…";
    if (!e.trabajando && !e.hay) { clearInterval(esperaActualizar); location.reload(); }
  }, 2000);
}

// Lo pide el icono de la bandeja ("Buscar actualizaciones") cuando hay una nueva.
async function revisarActualizacion() {
  try {
    const e = await (await fetch(AYUDANTE + "actualizacion", { signal: AbortSignal.timeout(6000) })).json();
    if (e.hay) mostrarAvisoActualizacion(e.version);
  } catch (x) { }
}

// Ajustes > Actualizaciones
async function pintarActualizacion(buscar) {
  const estado = $("aj-act-estado");
  if (!estado) return;
  const botones = $("aj-act-botones");
  estado.textContent = buscar ? "Buscando…" : "";
  let e;
  try {
    const r = await fetch(AYUDANTE + "actualizacion", buscar ? { method: "POST", body: '{"buscar":true}', signal: AbortSignal.timeout(40000) } : { signal: AbortSignal.timeout(6000) });
    if (r.status === 502) { estado.textContent = "No pude buscar ahora. Revisa tu conexión a internet y prueba más tarde."; return; }
    if (!r.ok) throw new Error(r.status);
    e = await r.json();
  } catch (x) {
    estado.textContent = `Para buscar actualizaciones, ${SIN_AYUDANTE}`;
    return;
  }
  $("aj-version").textContent = `versión ${e.actual || "?"}`;
  botones.innerHTML = "";
  if (e.sinRepositorio) { estado.textContent = "Esta copia de Mi fondo no está conectada a un repositorio, así que no busca actualizaciones."; return; }
  const cuando = e.revisado ? new Date(e.revisado).toLocaleString("es", { dateStyle: "medium", timeStyle: "short" }) : "todavía no";
  estado.textContent = e.trabajando ? `Actualizando… ${e.paso}`
    : e.hay ? `Hay una versión nueva: ${e.version}.${e.notas ? " Novedades: " + e.notas : ""}`
    : `Tienes la versión más nueva. Última revisión: ${cuando}.`;
  if (e.hay && !e.trabajando) botones.append(botonOpcion("Actualizar", false, () => { cerrarAjustes(); instalarActualizacion(); }));
  if (!e.trabajando) botones.append(botonOpcion("Buscar ahora", false, () => pintarActualizacion(true)));
}

crearAjustes();
crearAvisoActualizacion();

// Sin ciudad, el widget del clima lleva directo a elegirla.
if (!Number.isFinite(cfg.clima && cfg.clima.latitud)) {
  $("clima-desc").classList.add("enlace");
  $("clima-desc").addEventListener("click", () => abrirAjustes("clima"));
}
