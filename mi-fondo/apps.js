/* Íconos de apps: mostrarlos, abrirlos y, en el modo edición, agregar, quitar y ordenar.
   Al ayudante solo se le manda el nombre: él mira cuál es en la lista guardada (o en
   config.js) y comprueba que sea una app del menú Inicio. */
"use strict";

const MAX_APPS = 300;
const enPrimera = (a) => !(Number(a.pagina) > 0);   // en la zona de íconos de la primera página
// id "" = la app está escrita en config.js; si no, es su identificador en el menú Inicio.
const appsConfig = (Array.isArray(cfg.apps) ? cfg.apps : []).filter((a) => a && a.nombre)
  .map((a) => ({ nombre: a.nombre, id: "", icono: a.icono || "" }));
let apps = [];
let appsCambiadas = false;   // hay cambios sin guardar
let esperandoLista = false;  // aún se usa la lista de config.js sin tocar
const vistas = new Map();    // íconos pedidos al ayudante, mientras se edita

// La lista guardada con "Listo", o null si nunca se tocó.
function appsGuardadas() {
  if (!Array.isArray(guardado.apps)) return null;
  return guardado.apps.filter((a) => esObjeto(a) && a.nombre).map((a) => {
    const app = a.id ? { nombre: String(a.nombre), id: String(a.id), icono: "" } : appsConfig.find((c) => c.nombre === a.nombre);
    return app && Number(a.pagina) > 0 ? { ...app, pagina: Math.round(Number(a.pagina)) } : app;
  }).filter(Boolean);
}

// Sin nada guardado se usan las de config.js que estén instaladas. El ayudante lo mira y lo
// apunta en apps-instaladas.json: primero se usa lo apuntado (sale al momento) y luego se le
// pregunta por si cambió algo.
async function cargarApps() {
  const propias = appsGuardadas();
  esperandoLista = !propias;
  if (propias) return mostrarApps(propias);
  try {
    const r = await fetch("datos/apps-instaladas.json", { cache: "no-store" });
    if (r.ok) ponerInstaladas((await r.json()).apps);
  } catch (e) { /* todavía no existe */ }
  preguntarInstaladas();
}
function ponerInstaladas(instaladas) {
  if (!esperandoLista) return;
  const nuevas = appsConfig.filter((a) => instaladas.includes(a.nombre)).slice(0, Math.max(1, puesto("iconos").maximo || 10));
  if (nuevas.map((a) => a.nombre).join() !== apps.map((a) => a.nombre).join()) mostrarApps(nuevas);
}
async function preguntarInstaladas() {
  if (!esperandoLista) return;
  try {
    const r = await fetch(AYUDANTE + "apps", { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(r.status);
    ponerInstaladas((await r.json()).apps);
  } catch (e) { setTimeout(preguntarInstaladas, 30000); }   // el ayudante aún no está abierto
}

function mostrarApps(lista) {
  apps = lista;
  for (const b of $("t-iconos").querySelectorAll("button")) b.remove();
  if (seMuestra("iconos")) {
    estilo("--i-tamano", puesto("iconos").tamano, "vh");
    $("t-iconos").append(...apps.filter(enPrimera).map(crearIcono));
  }
  repartirIconos();
  if (typeof pintarAppsPaginas === "function") pintarAppsPaginas();
}

/* ---------- Que quepan todos ----------
   Elige cuántas columnas dejan los íconos más grandes dentro de su zona. Nunca se salen de
   ella, así que no tapan los widgets ni el dock. Si son muchísimos, se quitan los nombres. */
function repartirIconos() {
  const p = puesto("iconos");
  const n = Math.max(1, apps.filter(enPrimera).length);
  const espacio = cTablero.espacio ?? 2.4;
  const ancho = 100 * innerWidth / innerHeight;   // todo en % del alto de la pantalla
  const celda = Math.min(
    (100 - (cTablero.arriba ?? 5.5) - (cfg.espacioDock ?? 14) - 3.6 - (FILAS - 1) * espacio) / FILAS,
    (ancho - 13 - (COLUMNAS - 1) * espacio) / COLUMNAS);
  const zonaAncho = p.ancho * (celda + espacio) - espacio;
  const zonaAlto = p.alto * (celda + espacio) - espacio;
  const normal = Math.max(1, p.porFila || 5);

  const mejor = (conNombres) => {
    let m = { lado: -1, c: 1 };
    for (let c = 1; c <= n; c++) {
      const alto = zonaAlto / Math.ceil(n / c);
      const lado = Math.min(p.tamano || 10, 0.72 * zonaAncho / c, conNombres ? Math.min(0.62 * alto, alto - 2.7) : 0.8 * alto);
      // Si da igual, las columnas más parecidas a las de config.js.
      if (lado > m.lado + 0.01 || (lado > m.lado - 0.01 && Math.abs(c - normal) < Math.abs(m.c - normal))) m = { c, lado };
    }
    return m;
  };
  let nombres = p.nombres !== false;
  let m = mejor(nombres);
  if (nombres && m.lado < 3.6) { nombres = false; m = mejor(false); }
  estilo("--i-columnas", m.c);
  estilo("--i-filas", Math.ceil(n / m.c));
  $("t-iconos").classList.toggle("sin-nombres", !nombres);
}
addEventListener("resize", repartirIconos);

/* ---------- Un ícono ---------- */
function pedirApp(accion, nombre) {
  return fetch(AYUDANTE + accion, {
    method: "POST",
    body: JSON.stringify({ nombre }),
    signal: AbortSignal.timeout(15000),
  });
}

// Si la imagen no tiene esquinas transparentes, ocupa todo el cuadro, como en el iPhone.
function esCuadrada(img) {
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, 32, 32);
    return [[0, 0], [31, 0], [0, 31], [31, 31]].every(([x, y]) => g.getImageData(x, y, 1, 1).data[3] > 200);
  } catch (e) { return false; }
}

const archivoIcono = (app) => app.icono ||
  (app.id ? "app_" + app.id.replace(/[^A-Za-z0-9_.-]/g, "_") : app.nombre.replace(/[\\/:*?"<>|]/g, "_")) + ".png";

function crearIcono(app) {
  const boton = document.createElement("button");
  const cuadro = document.createElement("span");
  const img = document.createElement("img");
  const quitar = document.createElement("b");
  boton.type = "button";
  boton.app = app;
  cuadro.className = "cuadro";
  cuadro.dataset.letra = app.nombre[0].toUpperCase();  // se ve si no hay ícono
  quitar.className = "quitar";
  quitar.title = "Quitar";
  img.alt = "";
  img.hidden = true;
  img.draggable = false;
  cuadro.append(img, quitar);
  boton.append(cuadro, pieza("nombre", app.nombre));

  // Primero busca el ícono en la carpeta; si no está, el ayudante lo saca de la app.
  const archivo = "datos/iconos/" + encodeURIComponent(archivoIcono(app));
  let pedido = Boolean(app.icono) || vistas.has(app.id);
  img.onload = () => { img.hidden = false; cuadro.classList.toggle("llena", esCuadrada(img)); };
  img.onerror = async () => {
    if (pedido) return;
    pedido = true;
    try {
      const r = await pedirApp("icono", app.nombre);
      if (r.ok) img.src = archivo + "?nuevo";
    } catch (e) { /* ayudante cerrado: se queda la letra */ }
  };
  img.src = vistas.get(app.id) || archivo;

  // Un doble clic por costumbre no abre la app dos veces.
  let ultimoClic = -Infinity;
  boton.addEventListener("click", async () => {
    if (performance.now() - ultimoClic < 2000) return;
    ultimoClic = performance.now();
    try {
      const r = await pedirApp("abrir", app.nombre);
      if (!r.ok) avisar(app.id ? `No encuentro la app "${app.nombre}". Si la desinstalaste, quítala con Editar.`
        : `No encuentro la app "${app.nombre}". Quítala y agrégala otra vez con Editar.`, 8);
    } catch (e) {
      avisar(`Para abrir apps, ${SIN_AYUDANTE}`, 8);
    }
  });
  return boton;
}

/* ---------- Editar: quitar y ordenar ---------- */
function tocarApps() {
  appsCambiadas = true;
  esperandoLista = false;
  if (guardado.apps === null) guardado.apps = undefined;   // después de "Restablecer" se siguió cambiando
}

// Cambia la lista y hace que los demás íconos se deslicen a su sitio nuevo.
function conDeslizamiento(cambiar, menos) {
  const botones = [...$("t-iconos").querySelectorAll("button")].filter((b) => b !== menos);
  const antes = botones.map((b) => [b.offsetLeft, b.offsetTop]);
  cambiar();
  botones.forEach((b, i) => {
    const dx = antes[i][0] - b.offsetLeft;
    const dy = antes[i][1] - b.offsetTop;
    if (dx || dy) b.animate([{ translate: `${dx}px ${dy}px` }, { translate: "0 0" }], { duration: 180, easing: "ease-out" });
  });
}

function quitarApp(boton) {
  tocarApps();
  conDeslizamiento(() => {
    apps = apps.filter((a) => a !== boton.app);
    boton.remove();
    repartirIconos();
  }, boton);
}

function cogerIcono(e, boton) {
  const zona = $("t-iconos");
  const enQuitar = Boolean(e.target.closest(".quitar"));
  const x0 = boton.offsetLeft;
  const y0 = boton.offsetTop;
  const medioX = x0 + boton.offsetWidth / 2;
  const medioY = y0 + boton.offsetHeight / 2;
  const css = getComputedStyle(zona);
  const columnas = Number(css.getPropertyValue("--i-columnas"));
  const filas = Number(css.getPropertyValue("--i-filas"));
  boton.classList.add("cogido");
  empezarArrastre(e, {
    mover(dx, dy) {
      if (enQuitar) return;
      const zona0 = apps.filter(enPrimera);
      const c = entre(Math.floor((medioX + dx) / zona.clientWidth * columnas), 0, columnas - 1);
      const f = entre(Math.floor((medioY + dy) / zona.clientHeight * filas), 0, filas - 1);
      const destino = Math.min(f * columnas + c, zona0.length - 1);
      const actual = zona0.indexOf(boton.app);
      if (destino !== actual) {
        tocarApps();
        conDeslizamiento(() => {
          zona0.splice(destino, 0, ...zona0.splice(actual, 1));
          apps = [...zona0, ...apps.filter((a) => !enPrimera(a))];
          const otros = [...zona.querySelectorAll("button")].filter((b) => b !== boton);
          zona.insertBefore(boton, otros[destino] || null);
        }, boton);
      }
      boton.style.translate = `${x0 + dx - boton.offsetLeft}px ${y0 + dy - boton.offsetTop}px`;
      // Llevada al borde de la pantalla: a la página de al lado
      if (typeof vigilarBorde === "function") vigilarBorde(arrastre.x + dx, (lado) => {
        if (!pasarApp(boton.app, lado)) return;
        if (arrastre) arrastre.soltar = null;
        terminarArrastre({ clientX: 0, clientY: 0 });
      });
    },
    soltar(dx, dy) {
      if (typeof olvidarBorde === "function") olvidarBorde();
      boton.classList.remove("cogido");
      boton.style.translate = "";
      if (enQuitar && Math.hypot(dx, dy) < 12) quitarApp(boton);
    },
  });
}

/* ---------- Guardar ---------- */
async function guardarApps() {
  if (appsCambiadas) {
    // null = volver a la lista de config.js
    const valor = guardado.apps === null ? null : apps.map(({ nombre, id, pagina }) => (Number(pagina) > 0 ? { nombre, id, pagina: Math.round(Number(pagina)) } : { nombre, id }));
    if (!await guardar("apps", valor, 30000)) return false;
    appsCambiadas = false;
    if (valor) { vistasFuera(); mostrarApps(appsGuardadas()); }   // ya con los íconos de la carpeta
  }
  vistasFuera();
  return true;
}
function vistasFuera() {
  for (const url of vistas.values()) URL.revokeObjectURL(url);
  vistas.clear();
}

function restablecerApps() {
  guardado.apps = null;
  appsCambiadas = true;
  cargarApps();
}

/* ---------- La lista para agregar ---------- */
const APPS_POR_PAGINA = 18;
const sinTildes = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
let menuInicio = [];
let agTexto = "";
let agPagina = 0;
let agVuelta = 0;   // cambia al pasar de página: se dejan de pedir los íconos de la anterior

async function abrirAgregar() {
  if (!seMuestra("iconos")) { avisar("La zona de íconos está oculta. Actívala en Ajustes > Widgets.", 6); return; }
  if (!enTablero()) { ponerModo("widgets"); guardar("modo", modo); }
  $("ed-panel").hidden = true;
  agTexto = "";
  agPagina = 0;
  menuInicio = [];
  $("agregar").hidden = false;
  pintarAgregar("Leyendo las apps de tu laptop…");
  try {
    const r = await fetch(AYUDANTE + "menu", { signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error(r.status);
    menuInicio = (await r.json()).apps
      .map((a) => ({ ...a, corto: a.nombre.replace(/\s\(\d+\)$/, "") }))   // "Al Día (1)" -> "Al Día"
      .sort((a, b) => a.corto.localeCompare(b.corto, "es"));
    if (!$("agregar").hidden) pintarAgregar();
  } catch (e) {
    cerrarAgregar();
    avisar(`Para agregar apps, ${SIN_AYUDANTE}`, 8);
  }
}

function cerrarAgregar() {
  agVuelta++;
  $("agregar").hidden = true;
  $("ag-lista").replaceChildren();
}

function pintarAgregar(nota) {
  const busca = sinTildes(agTexto.trim());
  // Primero las que empiezan por lo escrito.
  const empieza = (a) => sinTildes(a.corto).startsWith(busca) ? 0 : 1;
  const lista = menuInicio.filter((a) => sinTildes(a.nombre).includes(busca));
  if (busca) lista.sort((a, b) => empieza(a) - empieza(b));
  const paginas = Math.max(1, Math.ceil(lista.length / APPS_POR_PAGINA));
  agPagina = entre(agPagina, 0, paginas - 1);
  $("ag-texto").textContent = agTexto || "Buscar: escribe o pulsa las letras";
  $("ag-texto").classList.toggle("vacio", !agTexto);
  $("ag-borrar").hidden = !agTexto;
  $("ag-paginas").style.visibility = paginas === 1 ? "hidden" : "";
  $("ag-numero").textContent = `${agPagina + 1} de ${paginas}`;

  const vuelta = ++agVuelta;
  if (nota || !lista.length) {
    $("ag-lista").replaceChildren(pieza("nota", nota || "No hay ninguna app con ese nombre."));
    return;
  }
  const pares = lista.slice(agPagina * APPS_POR_PAGINA, (agPagina + 1) * APPS_POR_PAGINA).map((a) => {
    const b = document.createElement("button");
    const img = document.createElement("img");
    b.type = "button";
    b.title = a.nombre;
    b.classList.toggle("puesta", apps.some((p) => esLaMisma(p, a)));
    img.alt = "";
    img.draggable = false;
    b.append(img, pieza("", a.corto));
    b.addEventListener("click", () => agregarApp(a));
    return [a, img, b];
  });
  $("ag-lista").replaceChildren(...pares.map((p) => p[2]));
  pedirVistas(pares, vuelta);
}

// De una en una: el ayudante sigue libre para la música.
async function pedirVistas(pares, vuelta) {
  for (const [a, img] of pares) {
    if (vuelta !== agVuelta) return;
    const url = await pedirVista(a.id);
    if (url) img.src = url;
  }
}
async function pedirVista(id) {
  if (!vistas.has(id)) {
    try {
      const r = await fetch(AYUDANTE + "vista", { method: "POST", body: JSON.stringify({ id }), signal: AbortSignal.timeout(15000) });
      if (!r.ok) return "";
      const imagen = await r.blob();
      if (!vistas.has(id)) vistas.set(id, URL.createObjectURL(imagen));
    } catch (e) { return ""; }
  }
  return vistas.get(id);
}

// "deConfig" lo pone el ayudante: con qué nombre está escrita esa app en config.js.
const esLaMisma = (puesta, a) => puesta.id ? puesta.id === a.id : (a.deConfig || []).includes(puesta.nombre);

async function agregarApp(a) {
  if (apps.some((p) => esLaMisma(p, a))) { avisar(`"${a.corto}" ya está en la cuadrícula.`, 3); return; }
  if (apps.length >= MAX_APPS) { avisar(`Ya hay ${MAX_APPS} apps. Quita alguna para agregar otra.`, 5); return; }
  cerrarAgregar();
  await pedirVista(a.id);
  if (!editando || apps.some((p) => esLaMisma(p, a))) return;
  // Dos apps no pueden llamarse igual: el ayudante las distingue por el nombre.
  const usado = (n) => apps.some((p) => p.nombre.toLowerCase() === n.toLowerCase());
  let nombre = [a.corto, a.nombre].find((n) => !usado(n));
  for (let i = 2; !nombre; i++) if (!usado(`${a.corto} ${i}`)) nombre = `${a.corto} ${i}`;
  tocarApps();
  const nueva = { nombre, id: a.id, icono: "" };
  // Si se está viendo una página de apps con sitio, va ahí
  if (typeof paginaActual === "number" && paginaActual >= 1 && !esBiblioteca(paginaActual)
    && appsDePagina(paginaActual).length < casillasLibres(paginaActual).length) {
    nueva.pagina = paginaActual;
    apps = [...apps, nueva];
    pintarAppsPaginas();
    return;
  }
  conDeslizamiento(() => {
    apps = [...apps, nueva];
    $("t-iconos").append(crearIcono(nueva));
    repartirIconos();
  });
}

/* Buscar. Lively solo manda el teclado si está en "mouse y teclado": por eso también hay
   letras en pantalla. Se leen las teclas directamente, sin cuadro de texto. */
function teclear(tecla) {
  if (tecla === "Backspace") agTexto = agTexto.slice(0, -1);
  else if (tecla.length === 1 && agTexto.length < 30) agTexto += tecla.toLowerCase();
  else return;
  agPagina = 0;
  if (menuInicio.length) pintarAgregar();
}
addEventListener("keydown", (e) => {
  if ($("agregar").hidden || e.ctrlKey || e.altKey || e.metaKey) return;
  e.preventDefault();
  if (e.key === "Escape") cerrarAgregar();
  else teclear(e.key);
});
for (const fila of ["1234567890", "qwertyuiop", "asdfghjklñ", "zxcvbnm"]) {
  const caja = document.createElement("div");
  const teclas = [...fila].map((t) => [t, t]);
  if (fila[0] === "z") teclas.push(["espacio", " "], ["⌫", "Backspace"]);
  for (const [texto, tecla] of teclas) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = texto;
    b.classList.toggle("ancha", texto === "espacio");
    b.addEventListener("click", () => teclear(tecla));
    caja.append(b);
  }
  $("ag-teclas").append(caja);
}
$("ag-borrar").addEventListener("click", () => { agTexto = ""; agPagina = 0; pintarAgregar(); });
$("ag-cerrar").addEventListener("click", cerrarAgregar);
$("ag-antes").addEventListener("click", () => { agPagina--; pintarAgregar(); });
$("ag-despues").addEventListener("click", () => { agPagina++; pintarAgregar(); });
$("agregar").addEventListener("click", (e) => { if (e.target === $("agregar")) cerrarAgregar(); });
$("ed-agregar").addEventListener("click", abrirAgregar);
