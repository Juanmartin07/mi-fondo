/* Páginas del modo widgets, como en el iPad.
   Página 1: la de siempre. Luego, páginas con más apps (y widgets si se mueven ahí).
   La última: la Biblioteca de apps, con todas las apps de la laptop en carpetas.
   Se cambia con los puntos, deslizando (mouse o dedo), con el touchpad (lo pasa el ícono de
   Mi fondo como flechas) y con las flechas ← → del teclado. */
"use strict";

const MAX_PAGINAS = 8;          // páginas de apps además de la primera
let paginaActual = 0;
let bloquearFlechasHasta = 0;   // tras deslizar o arrastrar algo, las flechas del touchpad no cuentan doble

const paginasExtra = () => entre(Math.round(Number(diseno.paginas) || 0), 0, MAX_PAGINAS);
const totalPaginas = () => paginasExtra() + 2;              // primera + extra + biblioteca
const esBiblioteca = (i) => i === totalPaginas() - 1;
const paginaDe = (app) => entre(Math.round(Number(app.pagina) || 0), 0, MAX_PAGINAS);

/* ---------- Armar las páginas ---------- */
function paginaEl(i) {
  if (i === 0) return $("pagina-0");
  if (esBiblioteca(i)) return $("biblioteca");
  let p = $("pagina-" + i);
  if (!p) {
    p = document.createElement("div");
    p.id = "pagina-" + i;
    p.className = "t-pagina t-grid t-apps";
    $("biblioteca").before(p);
  }
  return p;
}

function armarPaginas() {
  if (!$("biblioteca")) {
    const b = document.createElement("div");
    b.id = "biblioteca";
    b.className = "t-pagina";
    $("tablero").append(b);
  }
  // Quita las que sobran
  for (const p of [...document.querySelectorAll("#tablero .t-apps")]) {
    const n = Number(p.id.slice(7));
    if (!(n >= 1 && n <= paginasExtra())) {
      for (const s of p.querySelectorAll("section, #t-iconos")) $("pagina-0").append(s);
      p.remove();
    }
  }
  for (let i = 1; i <= paginasExtra(); i++) paginaEl(i);
  [...document.querySelectorAll("#tablero .t-pagina")].forEach((p) => {
    const n = p.id === "biblioteca" ? totalPaginas() - 1 : Number(p.id.slice(7));
    p.style.setProperty("--i", n);
  });
  // Cada widget en su página
  for (const nombre of Object.keys(PUESTOS)) {
    const t = $("t-" + nombre);
    const destino = paginaEl(Math.min(puesto(nombre).pagina || 0, paginasExtra()));
    if (t.parentElement !== destino) destino.append(t);
  }
  paginaActual = entre(paginaActual, 0, totalPaginas() - 1);
}

// Las apps de las páginas extra van en las casillas libres (las que no tapa un widget), en orden.
function casillasLibres(i) {
  const ocupada = new Set();
  for (const nombre of Object.keys(PUESTOS)) {
    const p = puesto(nombre);
    if ((p.pagina || 0) !== i || !seMuestra(nombre)) continue;
    for (let f = p.fila; f < p.fila + p.alto; f++) for (let c = p.columna; c < p.columna + p.ancho; c++) ocupada.add(f * 100 + c);
  }
  const libres = [];
  for (let f = 1; f <= FILAS; f++) for (let c = 1; c <= COLUMNAS; c++) if (!ocupada.has(f * 100 + c)) libres.push({ fila: f, columna: c });
  return libres;
}

function appsDePagina(i) { return apps.filter((a) => paginaDe(a) === i); }

function pintarAppsPaginas() {
  for (let i = 1; i <= paginasExtra(); i++) {
    const p = paginaEl(i);
    for (const b of p.querySelectorAll(":scope > button")) b.remove();
    const libres = casillasLibres(i);
    appsDePagina(i).forEach((app, k) => {
      const b = crearIcono(app);
      const sitio = libres[k];
      if (!sitio) { b.hidden = true; }
      else b.style.gridArea = `${sitio.fila} / ${sitio.columna}`;
      p.append(b);
    });
  }
}

/* ---------- Ir a una página ---------- */
function irPagina(i, animar = true) {
  i = entre(i, 0, totalPaginas() - 1);
  const cambia = i !== paginaActual;
  paginaActual = i;
  const t = $("tablero");
  t.classList.toggle("sin-transicion", !animar);
  t.style.setProperty("--pag", i);
  t.style.setProperty("--arrastre", "0px");
  if (!animar) requestAnimationFrame(() => t.classList.remove("sin-transicion"));
  pintarPuntos();
  if ($("ed-quitar-pagina")) $("ed-quitar-pagina").hidden = !(editando && enTablero() && i >= 1 && !esBiblioteca(i));
  if (esBiblioteca(i)) abrirBiblioteca();
  else cerrarCarpeta();
  return cambia;
}

function pintarPuntos() {
  const caja = $("t-puntos");
  const ver = enTablero() && (totalPaginas() > 1);
  caja.hidden = !ver;
  if (!ver) return;
  const n = totalPaginas();
  if (caja.children.length !== n) {
    caja.replaceChildren();
    for (let i = 0; i < n; i++) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "punto" + (i === n - 1 ? " punto-biblioteca" : "");
      b.title = i === n - 1 ? "Biblioteca de apps" : `Página ${i + 1}`;
      b.setAttribute("aria-label", b.title);
      b.addEventListener("click", (e) => { e.stopPropagation(); irPagina(i); });
      caja.append(b);
    }
  }
  [...caja.children].forEach((b, i) => b.classList.toggle("actual", i === paginaActual));
}

function pintarPaginasTablero() {
  if (!$("tablero")) return;
  armarPaginas();
  pintarAppsPaginas();
  $("ed-agregar-pagina").hidden = !(editando && enTablero());
  irPagina(paginaActual, false);
}

/* ---------- Crear y quitar páginas (modo edición) ---------- */
function agregarPagina() {
  if (paginasExtra() >= MAX_PAGINAS) { avisar(`Como mucho ${MAX_PAGINAS + 1} páginas.`, 4); return; }
  const nueva = paginasExtra() + 1;
  diseno.paginas = nueva;
  pintarPaginasTablero();
  irPagina(nueva);
  pintarPaginasTablero();
}

function quitarPagina() {
  const i = paginaActual;
  if (i < 1 || esBiblioteca(i)) return;
  // Lo que tenía pasa a la página de antes; las de después se corren una.
  tocarApps();
  for (const a of apps) {
    const p = paginaDe(a);
    if (p === i) a.pagina = i - 1 || undefined;
    else if (p > i) a.pagina = p - 1;
  }
  for (const nombre of Object.keys(PUESTOS)) {
    const p = diseno.tablero[nombre];
    if (!esObjeto(p) || !p.pagina) continue;
    if (p.pagina === i) { delete p.pagina; mudarWidget(nombre, i - 1); }
    else if (p.pagina > i) p.pagina--;
  }
  diseno.paginas = paginasExtra() - 1;
  paginaActual = i - 1;
  repartirSobrantes();
  mostrarApps(apps);
  pintarPaginasTablero();
}

// Si en una página no caben todas sus apps, las que sobran pasan a la siguiente (y se crea si hace falta).
function repartirSobrantes() {
  for (let i = 1; i <= paginasExtra() || (i <= MAX_PAGINAS && appsDePagina(i).length); i++) {
    if (i > paginasExtra()) diseno.paginas = i;
    const libres = casillasLibres(i).length;
    const suyas = appsDePagina(i);
    for (const a of suyas.slice(libres)) a.pagina = i + 1;
  }
}

// Al salir de la edición: sin páginas vacías al final.
function limpiarPaginas() {
  while (paginasExtra() > 0) {
    const i = paginasExtra();
    const conWidgets = Object.keys(PUESTOS).some((n) => (puesto(n).pagina || 0) === i && seMuestra(n));
    if (appsDePagina(i).length || conWidgets) break;
    diseno.paginas = i - 1;
  }
  if (!paginasExtra()) delete diseno.paginas;
  paginaActual = Math.min(paginaActual, totalPaginas() - 1);
}

/* ---------- Mover apps y widgets de una página a otra (modo edición) ---------- */
// Pone el widget en otra página, en el primer sitio libre. false si no cabe.
function mudarWidget(nombre, destino) {
  const antes = { ...(diseno.tablero[nombre] || {}) };
  const p = puesto(nombre);
  diseno.tablero[nombre] = { columna: p.columna, fila: p.fila, ancho: p.ancho, alto: p.alto, ...(destino ? { pagina: destino } : {}) };
  const otros = Object.keys(PUESTOS).filter((n) => n !== nombre && seMuestra(n) && (puesto(n).pagina || 0) === destino).map((n) => ({ n, ...puesto(n) }));
  // apps que ya están en esa página: necesitan casillas
  const ocupadasApps = destino ? appsDePagina(destino).length : 0;
  for (let f = 1; f <= FILAS - p.alto + 1; f++) {
    for (let c = 1; c <= COLUMNAS - p.ancho + 1; c++) {
      const prueba = { columna: c, fila: f, ancho: p.ancho, alto: p.alto };
      if (otros.some((q) => chocan(prueba, q))) continue;
      diseno.tablero[nombre] = { ...prueba, ...(destino ? { pagina: destino } : {}) };
      if (destino && casillasLibres(destino).length < ocupadasApps) repartirSobrantes();
      return true;
    }
  }
  diseno.tablero[nombre] = antes;
  return false;
}

// Mientras se arrastra algo, dejarlo un momento en el borde de la pantalla pasa de página.
let bordeEspera = null;
function vigilarBorde(x, alPasar) {
  const margen = innerWidth * 0.045;
  const lado = x < margen ? -1 : x > innerWidth - margen ? 1 : 0;
  if (!lado) { clearTimeout(bordeEspera && bordeEspera.t); bordeEspera = null; $("tablero").classList.remove("borde-izq", "borde-der"); return; }
  if (bordeEspera && bordeEspera.lado === lado) return;
  clearTimeout(bordeEspera && bordeEspera.t);
  $("tablero").classList.toggle("borde-izq", lado < 0);
  $("tablero").classList.toggle("borde-der", lado > 0);
  bordeEspera = { lado, t: setTimeout(() => { bordeEspera = null; $("tablero").classList.remove("borde-izq", "borde-der"); alPasar(lado); }, 650) };
}
function olvidarBorde() { clearTimeout(bordeEspera && bordeEspera.t); bordeEspera = null; $("tablero").classList.remove("borde-izq", "borde-der"); }

// Una app llevada al borde: pasa a la página de al lado (al final). La biblioteca no recibe apps.
function pasarApp(app, lado) {
  const destino = paginaDe(app) + lado;
  if (destino < 0) return false;
  if (destino > paginasExtra()) {
    if (destino > MAX_PAGINAS) { avisar("No hay más páginas.", 3); return false; }
    diseno.paginas = destino;
  }
  if (destino >= 1 && appsDePagina(destino).length >= casillasLibres(destino).length) { avisar("Esa página está llena.", 3); return false; }
  tocarApps();
  apps = [...apps.filter((a) => a !== app), app];
  app.pagina = destino || undefined;
  mostrarApps(apps);
  pintarPaginasTablero();
  irPagina(destino);
  bloquearFlechasHasta = performance.now() + 700;
  return true;
}

// Arrastrar una app dentro de una página extra: cambia su orden.
function cogerAppPagina(e, boton) {
  const app = boton.app;
  const i = paginaDe(app);
  const pag = paginaEl(i);
  const enQuitar = Boolean(e.target.closest(".quitar"));
  boton.classList.add("cogido");
  empezarArrastre(e, {
    mover(dx, dy) {
      if (enQuitar) return;
      boton.style.translate = `${dx}px ${dy}px`;
      const x = arrastre ? arrastre.x + dx : 0;
      vigilarBorde(x, (lado) => {
        if (!pasarApp(app, lado)) return;
        boton.classList.remove("cogido");
        boton.style.translate = "";
        if (arrastre) arrastre.soltar = null;
        terminarArrastre({ clientX: 0, clientY: 0 });
      });
    },
    soltar(dx, dy) {
      olvidarBorde();
      boton.classList.remove("cogido");
      boton.style.translate = "";
      if (enQuitar && Math.hypot(dx, dy) < 12) { quitarApp(boton); pintarAppsPaginas(); return; }
      if (Math.hypot(dx, dy) < 12) return;
      // la casilla donde se soltó
      const r = pag.getBoundingClientRect();
      const css = getComputedStyle(pag);
      const paso = parseFloat(css.gridTemplateColumns) + parseFloat(css.columnGap);
      const b = boton.getBoundingClientRect();
      const c = entre(Math.floor((b.left + b.width / 2 + dx - r.left) / paso) + 1, 1, COLUMNAS);
      const f = entre(Math.floor((b.top + b.height / 2 + dy - r.top) / paso) + 1, 1, FILAS);
      const libres = casillasLibres(i);
      let k = libres.findIndex((s) => s.fila === f && s.columna === c);
      if (k < 0) return;
      const suyas = appsDePagina(i);
      k = Math.min(k, suyas.length - 1);
      const otras = suyas.filter((a) => a !== app);
      otras.splice(k, 0, app);
      tocarApps();
      apps = [...apps.filter((a) => paginaDe(a) !== i), ...otras];
      pintarAppsPaginas();
    },
  });
}

/* ---------- Deslizar para cambiar de página ----------
   Mouse o dedo (Lively manda el dedo como mouse). Solo en espacios vacíos o, sin editar,
   también encima de los widgets: un toque sigue siendo un clic. */
let desliz = null;   // { x, y, t, activo }
let presionado = null;
let ultimaFlecha = null; // cualquier pulsación: si arrastró otra cosa, la flecha que manda el ícono al soltar el dedo no cuenta
const NO_DESLIZA = "#t-puntos, #ed-barra, #ed-panel, #galeria, #agregar, #boton-modo, #boton-editar, #boton-centro, #centro, #ajustes, #monton, #mus-barra, input, .bib-carpeta-abierta, #bib-buscar-caja";

addEventListener("mousedown", (e) => {
  desliz = null;
  presionado = { x: e.clientX, y: e.clientY, otra: Boolean(e.target.closest(NO_DESLIZA)) || editando };
  if (!enTablero() || e.button !== 0 || e.target.closest(NO_DESLIZA)) return;
  if (editando && e.target.closest(".t-pagina > *, .t-pagina > button")) return;   // editando, eso se mueve
  desliz = { x: e.clientX, y: e.clientY, t: performance.now(), activo: false };
}, true);

addEventListener("mousemove", (e) => {
  if (!desliz) return;
  const dx = e.clientX - desliz.x;
  const dy = e.clientY - desliz.y;
  if (!desliz.activo) {
    if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.3) { if (Math.abs(dy) > 30) desliz = null; return; }
    desliz.activo = true;
    clearTimeout(presion && presion.espera);   // no es "mantener presionado"
    presion = null;
    $("tablero").classList.add("sin-transicion");
  }
  // En los extremos cuesta más, como en el iPad
  const fuera = (paginaActual === 0 && dx > 0) || (paginaActual === totalPaginas() - 1 && dx < 0);
  $("tablero").style.setProperty("--arrastre", `${fuera ? dx / 3 : dx}px`);
}, true);

addEventListener("mouseup", (e) => {
  const d = desliz;
  const pr = presionado;
  desliz = null;
  presionado = null;
  if (pr && pr.otra && Math.hypot(e.clientX - pr.x, e.clientY - pr.y) > 20) bloquearFlechasHasta = performance.now() + 700;
  if (!d || !d.activo) return;
  const dx = e.clientX - d.x;
  const rapido = Math.abs(dx) / Math.max(1, performance.now() - d.t) > 0.5;
  $("tablero").classList.remove("sin-transicion");
  const lado = (Math.abs(dx) > innerWidth * 0.18 || (rapido && Math.abs(dx) > 40)) ? (dx < 0 ? 1 : -1) : 0;
  irPagina(paginaActual + lado);
  if (lado) bloquearFlechasHasta = performance.now() + 700;   // el ícono también lo vio: que no pase dos
  // que no cuente como clic
  const quitar = (c) => { c.stopPropagation(); c.preventDefault(); };
  addEventListener("click", quitar, { capture: true, once: true });
  setTimeout(() => removeEventListener("click", quitar, { capture: true }), 400);
}, true);

// Flechas: del teclado, o del touchpad y el dedo (las manda el ícono de Mi fondo).
addEventListener("keydown", (e) => {
  if (!enTablero() || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  if (!$("agregar").hidden || ($("ajustes") && !$("ajustes").hidden)) return;
  if (document.activeElement && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) return;
  if (arrastre && !bordeEspera) return;
  e.preventDefault();
  // Lively a veces manda la misma tecla dos veces seguidas: una pulsación = una página
  const ahora = performance.now();
  if (ultimaFlecha && ultimaFlecha.k === e.key && ahora - ultimaFlecha.t < 150) return;
  ultimaFlecha = { k: e.key, t: ahora };
  if (ahora < bloquearFlechasHasta) return;
  irPagina(paginaActual + (e.key === "ArrowRight" ? 1 : -1));
});

/* ---------- Biblioteca de apps ---------- */
const CATEGORIAS = [
  ["Social", /whatsapp|telegram|discord|instagram|facebook|messenger|tiktok|twitter|\bx\b|signal|skype|zoom|slack|snapchat|viber|\bline\b|enlace m[oó]vil|phone link|teams|wechat|threads|reddit|pinterest|linkedin/],
  ["Productividad", /word|excel|powerpoint|outlook|onenote|office|microsoft 365|notion|acrobat|pdf|calculadora|calculator|calendario|calendar|correo|mail|to ?do|notas|notepad|bloc de notas|sticky|evernote|trello|todoist|obsidian|drive|dropbox|onedrive|libreoffice|wps|access|publisher|project|visio|planner|copilot|chatgpt|claude|gemini/],
  ["Creatividad", /photoshop|illustrator|premiere|after effects|lightroom|adobe|canva|figma|gimp|krita|blender|paint|clipchamp|capcut|davinci|resolve|obs|audacity|fotos|photos|c[aá]mara|camera|recortes|snipping|grabadora|recorder|inkscape|affinity|fl studio|ableton|filmora|shotcut|sketch|designer/],
  ["Juegos", /steam|epic games|xbox|minecraft|roblox|game|juego|battle\.net|riot|valorant|league of legends|\bgog\b|ubisoft|\bea\b|solitaire|solitario|fortnite|genshin|playnite|itch|launcher|candy crush|chess|ajedrez|emulat/],
  ["Internet", /chrome|edge|firefox|opera|brave|vivaldi|tor browser|navegador|browser|internet/],
  ["Entretenimiento", /spotify|netflix|youtube|prime video|disney|vlc|music|m[uú]sica|pel[ií]culas|movies|media player|reproductor|twitch|hbo|max|apple tv|deezer|tidal|crunchyroll|kodi|plex|podcast|radio/],
  ["Utilidades", /configuraci[oó]n|settings|panel de control|control panel|terminal|powershell|s[ií]mbolo del sistema|command|explorador|explorer|reloj|clock|mapas|maps|tiempo|weather|tienda|store|seguridad|security|defender|antivirus|asistencia|ayuda|help|tips|consejos|herramienta|tool|administrador|manager|monitor|limpiador|cleaner|winrar|7-zip|zip|driver|update|actualiz|backup|copia|bluetooth|vpn|lively|muelle|nvidia|amd|intel|realtek|hp |dell|lenovo|asus|acer|teclado|keyboard|mouse|impresora|printer|scanner|esc[aá]ner|lupa|magnifier|narrador|narrator|visual studio|code|git|python|node|java|android studio|cursor/],
];

const bib = { apps: [], leido: 0, buscando: "", carpeta: null, pidiendo: false };

function categoriaDe(a) {
  const t = sinTildes(a.nombre) + " " + String(a.id || "").toLowerCase();
  for (const [nombre, re] of CATEGORIAS) if (re.test(t)) return nombre;
  return "Otras";
}

async function abrirBiblioteca() {
  if (bib.apps.length && Date.now() - bib.leido < 10 * 60000) return pintarBiblioteca();
  if (bib.pidiendo) return;
  bib.pidiendo = true;
  if (!bib.apps.length) pintarBiblioteca("Leyendo las apps de tu laptop…");
  try {
    const r = await fetch(AYUDANTE + "menu", { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(r.status);
    bib.apps = (await r.json()).apps
      .map((a) => ({ id: a.id, nombre: a.nombre.replace(/\s\(\d+\)$/, "") }))
      .filter((a, i, l) => l.findIndex((b) => b.nombre === a.nombre) === i)
      .filter((a) => !/uninstall|desinstal|^readme|l[eé]eme|ayuda de|help file|manual/i.test(a.nombre))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
    for (const a of bib.apps) a.categoria = categoriaDe(a);
    bib.leido = Date.now();
    pintarBiblioteca();
  } catch (e) {
    pintarBiblioteca(`Para ver la Biblioteca de apps, ${SIN_AYUDANTE}`);
  } finally { bib.pidiendo = false; }
}

// Ícono de una app del menú Inicio: de la carpeta si ya está; si no, se le pide al ayudante (que lo guarda).
const colaIconos = [];
let pidiendoIconos = false;
function iconoBiblioteca(a, img, letra) {
  img.alt = "";
  img.draggable = false;
  img.hidden = true;
  letra.textContent = a.nombre.charAt(0).toUpperCase();
  img.onload = () => { img.hidden = false; letra.textContent = ""; };
  img.onerror = () => { colaIconos.push([a, img]); pedirIconosBiblioteca(); };
  img.src = "datos/iconos/" + encodeURIComponent("app_" + a.id.replace(/[^A-Za-z0-9_.-]/g, "_") + ".png");
}
async function pedirIconosBiblioteca() {
  if (pidiendoIconos) return;
  pidiendoIconos = true;
  while (colaIconos.length) {
    const [a, img] = colaIconos.shift();
    if (!img.isConnected) continue;
    try {
      const r = await fetch(AYUDANTE + "vista", { method: "POST", body: JSON.stringify({ id: a.id }), signal: AbortSignal.timeout(15000) });
      if (r.ok) { img.onerror = null; img.src = URL.createObjectURL(await r.blob()); }
    } catch (e) { break; }
  }
  pidiendoIconos = false;
}

function botonApp(a) {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "bib-app";
  b.title = a.nombre;
  const cuadro = document.createElement("span");
  cuadro.className = "bib-cuadro";
  const img = document.createElement("img");
  const letra = document.createElement("i");
  cuadro.append(img, letra);
  iconoBiblioteca(a, img, letra);
  b.append(cuadro, pieza("bib-nombre", a.nombre));
  b.addEventListener("click", () => abrirDeBiblioteca(a));
  return b;
}

let ultimoAbierto = 0;
async function abrirDeBiblioteca(a) {
  if (editando || performance.now() - ultimoAbierto < 1500) return;
  ultimoAbierto = performance.now();
  try {
    const r = await fetch(AYUDANTE + "abrir-menu", { method: "POST", body: JSON.stringify({ id: a.id }), signal: AbortSignal.timeout(15000) });
    if (!r.ok) avisar(`No encuentro la app "${a.nombre}".`, 5);
    else cerrarCarpeta();
  } catch (e) { avisar(`Para abrir apps, ${SIN_AYUDANTE}`, 8); }
}

function pintarBiblioteca(nota) {
  const b = $("biblioteca");
  if (!b) return;
  b.replaceChildren();
  const caja = document.createElement("div");
  caja.id = "bib-buscar-caja";
  const buscar = document.createElement("button");
  buscar.type = "button";
  buscar.id = "bib-buscar";
  buscar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.5 4a6.5 6.5 0 0 1 5.2 10.4l4 4-1.4 1.4-4-4A6.5 6.5 0 1 1 10.5 4Zm0 2a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z"/></svg>';
  const texto = document.createElement("span");
  texto.id = "bib-texto";
  texto.textContent = bib.buscando || "Biblioteca de apps";
  texto.classList.toggle("vacio", !bib.buscando);
  buscar.append(texto);
  buscar.addEventListener("click", () => { $("bib-teclas").hidden = !$("bib-teclas").hidden; });
  const borrar = document.createElement("button");
  borrar.type = "button";
  borrar.id = "bib-borrar";
  borrar.textContent = "×";
  borrar.hidden = !bib.buscando;
  borrar.addEventListener("click", () => { bib.buscando = ""; pintarBiblioteca(); });
  caja.append(buscar, borrar, tecladoBiblioteca());
  b.append(caja);

  const zona = document.createElement("div");
  zona.id = "bib-zona";
  b.append(zona);
  if (nota) { zona.append(pieza("bib-nota", nota)); return; }

  if (bib.buscando) {
    const q = sinTildes(bib.buscando);
    const lista = bib.apps.filter((a) => sinTildes(a.nombre).includes(q))
      .sort((x, y) => (sinTildes(x.nombre).startsWith(q) ? 0 : 1) - (sinTildes(y.nombre).startsWith(q) ? 0 : 1));
    const res = document.createElement("div");
    res.className = "bib-resultados";
    res.append(...lista.slice(0, 40).map(botonApp));
    if (!lista.length) res.append(pieza("bib-nota", "No hay ninguna app con ese nombre."));
    zona.append(res);
    return;
  }

  const grupos = new Map();
  for (const [n] of CATEGORIAS) grupos.set(n, []);
  grupos.set("Otras", []);
  for (const a of bib.apps) grupos.get(a.categoria).push(a);
  const rejilla = document.createElement("div");
  rejilla.className = "bib-carpetas";
  for (const [nombre, lista] of grupos) {
    if (!lista.length) continue;
    const c = document.createElement("div");
    c.className = "bib-carpeta";
    const vidrio = document.createElement("div");
    vidrio.className = "bib-vidrio";
    // Como en el iPad: tres apps grandes y, en la cuarta esquina, las demás en pequeño.
    lista.slice(0, 3).forEach((a) => vidrio.append(botonApp(a)));
    if (lista.length > 3) {
      const mas = document.createElement("button");
      mas.type = "button";
      mas.className = "bib-mas";
      mas.title = `Ver las ${lista.length} apps de ${nombre}`;
      for (const a of lista.slice(3, 7)) {
        const img = document.createElement("img");
        const letra = document.createElement("i");
        const s = document.createElement("span");
        s.append(img, letra);
        iconoBiblioteca(a, img, letra);
        mas.append(s);
      }
      mas.addEventListener("click", () => abrirCarpeta(nombre, lista));
      vidrio.append(mas);
    }
    const t = document.createElement("button");
    t.type = "button";
    t.className = "bib-titulo";
    t.textContent = nombre;
    t.addEventListener("click", () => abrirCarpeta(nombre, lista));
    c.append(vidrio, t);
    rejilla.append(c);
  }
  zona.append(rejilla);
}

function abrirCarpeta(nombre, lista) {
  cerrarCarpeta();
  const fondo = document.createElement("div");
  fondo.className = "bib-carpeta-abierta";
  const caja = document.createElement("div");
  caja.className = "bib-carpeta-caja";
  const t = document.createElement("b");
  t.textContent = nombre;
  const rejilla = document.createElement("div");
  rejilla.className = "bib-resultados";
  rejilla.append(...lista.map(botonApp));
  caja.append(t, rejilla);
  fondo.append(caja);
  fondo.addEventListener("click", (e) => { if (e.target === fondo) cerrarCarpeta(); });
  // la lista puede ser larga: se arrastra para verla entera (la rueda no le llega al fondo)
  arrastrarParaVer(rejilla);
  document.body.append(fondo);
}
function cerrarCarpeta() { for (const c of document.querySelectorAll(".bib-carpeta-abierta")) c.remove(); }

function arrastrarParaVer(el) {
  let y0 = null, s0 = 0, movido = false;
  el.addEventListener("mousedown", (e) => { y0 = e.clientY; s0 = el.scrollTop; movido = false; });
  addEventListener("mousemove", (e) => { if (y0 === null) return; const dy = e.clientY - y0; if (Math.abs(dy) > 6) movido = true; el.scrollTop = s0 - dy; });
  addEventListener("mouseup", () => { y0 = null; });
  el.addEventListener("click", (e) => { if (movido) { e.stopPropagation(); e.preventDefault(); movido = false; } }, true);
}

// Buscar: con el teclado de verdad o con las letras en pantalla.
function tecladoBiblioteca() {
  const t = document.createElement("div");
  t.id = "bib-teclas";
  t.hidden = !$("bib-teclas") || $("bib-teclas").hidden;
  for (const fila of ["1234567890", "qwertyuiop", "asdfghjklñ", "zxcvbnm"]) {
    const f = document.createElement("div");
    const teclas = [...fila].map((x) => [x, x]);
    if (fila[0] === "z") teclas.push(["espacio", " "], ["⌫", "Backspace"]);
    for (const [texto, tecla] of teclas) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texto;
      b.classList.toggle("ancha", texto === "espacio");
      b.addEventListener("click", () => teclearBiblioteca(tecla));
      f.append(b);
    }
    t.append(f);
  }
  return t;
}
function teclearBiblioteca(tecla) {
  if (tecla === "Backspace") bib.buscando = bib.buscando.slice(0, -1);
  else if (tecla.length === 1 && bib.buscando.length < 30) bib.buscando += tecla.toLowerCase();
  else return;
  const abierto = !$("bib-teclas").hidden;
  pintarBiblioteca();
  $("bib-teclas").hidden = !abierto;
}
addEventListener("keydown", (e) => {
  if (!enTablero() || !esBiblioteca(paginaActual) || editando || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === "Escape") { if (document.querySelector(".bib-carpeta-abierta")) cerrarCarpeta(); else if (bib.buscando) { bib.buscando = ""; pintarBiblioteca(); } return; }
  if (e.key === "Backspace" || (e.key.length === 1 && e.key !== " ") || (e.key === " " && bib.buscando)) { e.preventDefault(); teclearBiblioteca(e.key); }
});

/* ---------- Arranque ---------- */
{
  const puntos = document.createElement("div");
  puntos.id = "t-puntos";
  puntos.hidden = true;
  document.body.append(puntos);
  // En la barra del modo edición, antes de "Listo"
  $("ed-listo").insertAdjacentHTML("beforebegin", '<button id="ed-agregar-pagina" type="button" hidden>+ Página</button><button id="ed-quitar-pagina" type="button" hidden>Quitar página</button>');
  $("ed-agregar-pagina").addEventListener("click", agregarPagina);
  $("ed-quitar-pagina").addEventListener("click", quitarPagina);
  pintarPaginasTablero();
}
