/* Montón de notificaciones (modo reloj), como en la pantalla de bloqueo del iPad.
   Las guarda el ícono de Mi fondo en datos/avisos-monton.json, solo en esta laptop (50 como
   mucho, 24 horas). Aquí solo se muestran; para borrar o abrir se le pide al ayudante. */
"use strict";

const cAvisos = cfg.avisos || {};
const montonActivo = () => cAvisos.activo === true && cAvisos.abajo !== false;

const mo = {
  lista: [],            // lo que dice el archivo
  version: null,
  borrados: new Set(),  // ya borrados aquí, mientras el ícono los quita del archivo
  abierto: false,
  espera: 0,            // cerrar solo al rato
};

function montonEl() {
  let m = $("monton");
  if (!m) {
    m = document.createElement("div");
    m.id = "monton";
    m.hidden = true;
    document.body.append(m);
  }
  return m;
}

/* ---------- Leer ---------- */
async function leerMonton() {
  if (!montonActivo() || enTablero()) return;
  try {
    const r = await fetch("datos/avisos-monton.json", { cache: "no-store" });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    if (d.version === mo.version) return;
    mo.version = d.version;
    mo.lista = (Array.isArray(d.avisos) ? d.avisos : []).filter((a) => esObjeto(a) && /^[a-f0-9]{16}$/.test(a.id));
    const ids = new Set(mo.lista.map((a) => a.id));
    for (const id of mo.borrados) if (!ids.has(id)) mo.borrados.delete(id);
  } catch (e) {
    if (!mo.lista.length) return;
    mo.lista = [];
  }
  pintarMonton();
}

const visibles = () => mo.lista.filter((a) => !mo.borrados.has(a.id)).sort((a, b) => b.hora - a.hora);

function cuando(ms) {
  const min = Math.floor((Date.now() - ms) / 60000);
  if (min < 1) return "Ahora";
  if (min < 60) return `Hace ${min} min`;
  return `Hace ${Math.floor(min / 60)} h`;
}

/* ---------- Pintar ---------- */
function nodo(tipo, clase, texto) {
  const n = document.createElement(tipo);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
}

const TELEFONO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>';

function iconoDe(a) {
  const caja = nodo("span", "mo-icono");
  caja.dataset.letra = (a.app || a.titulo || "?").trim().charAt(0).toUpperCase();
  if (a.icono && /^i[a-f0-9]{16}\.png$/.test(a.icono)) {
    const img = new Image();
    img.alt = "";
    img.draggable = false;
    img.onerror = () => img.remove();
    img.src = "datos/avisos-iconos/" + a.icono;
    caja.append(img);
  }
  return caja;
}

function tarjeta(a) {
  const t = nodo("div", "mo-tarjeta");
  t.dataset.id = a.id;
  const textos = nodo("div", "mo-textos");
  const arriba = nodo("div", "mo-arriba");
  arriba.append(nodo("b", "mo-titulo", a.titulo || a.app), nodo("span", "mo-hora", cuando(a.hora)));
  textos.append(arriba);
  if (a.tipo === "perdida") {
    const p = nodo("span", "mo-texto mo-perdida");
    p.innerHTML = TELEFONO;
    p.append(document.createTextNode(" Llamada perdida"));
    textos.append(p);
  } else if (a.texto) {
    textos.append(nodo("span", "mo-texto", a.texto));
  }
  t.append(iconoDe(a), textos);
  return t;
}

const listaNombres = (l) => l.length <= 2 ? l.join(" y ") : `${l.slice(0, 2).join(", ")} y otras`;

function pintarMonton() {
  const m = montonEl();
  const l = visibles();
  const ver = montonActivo() && !enTablero() && (l.length > 0 || editando);
  m.hidden = !ver;
  document.body.classList.toggle("con-monton", ver);
  if (!ver) { mo.abierto = false; return; }
  colocarMonton();
  m.classList.toggle("abierto", mo.abierto);
  m.replaceChildren();

  if (!l.length) {   // editando: para poder moverlo
    const v = nodo("div", "mo-tarjeta mo-vacio");
    v.append(nodo("span", "mo-texto", "Aquí salen tus notificaciones. Arrástralo para moverlo."));
    m.append(v);
    return;
  }

  if (!mo.abierto) {
    // Cerrado: la más nueva entera y, detrás, una línea de la siguiente conversación y del resto.
    const pila = nodo("div", "mo-pila");
    const primera = l[0];
    pila.append(tarjeta(primera));
    const misma = (a, b) => a.app === b.app && a.titulo === b.titulo;
    const resto = l.slice(1);
    const segunda = resto.find((a) => !misma(a, primera));
    if (segunda) {
      const suyas = resto.filter((a) => misma(a, segunda));
      const d = nodo("div", "mo-detras mo-detras1");
      const izq = nodo("span", "mo-linea");
      izq.append(nodo("b", "", segunda.titulo || segunda.app));
      izq.append(document.createTextNode(suyas.length > 1 ? `  ${suyas.length} notificaciones` : segunda.tipo === "perdida" ? "  Llamada perdida" : `  ${segunda.texto || ""}`));
      d.append(izq, nodo("span", "mo-hora", cuando(suyas[0].hora)));
      pila.append(d);
      const otras = resto.filter((a) => !misma(a, primera) && !misma(a, segunda));
      if (otras.length) {
        const apps = [...new Set(otras.map((a) => a.app || "otras apps"))];
        pila.append(nodo("div", "mo-detras mo-detras2", `+${otras.length} de ${listaNombres(apps)}`));
      }
    } else if (resto.length) {
      pila.append(nodo("div", "mo-detras mo-detras1", `+${resto.length} más de ${primera.app || primera.titulo}`));
    }
    m.append(pila);
    return;
  }

  // Abierto: por app, con todas sus notificaciones.
  const cabeza = nodo("div", "mo-cabeza");
  const menos = nodo("button", "mo-boton mo-menos", "Mostrar menos");
  const todas = nodo("button", "mo-boton mo-todas", "Borrar todas");
  menos.type = todas.type = "button";
  cabeza.append(nodo("b", "", "Notificaciones"), menos, todas);
  const lista = nodo("div", "mo-lista");
  const grupos = new Map();
  for (const a of l) {
    const k = a.app || a.aumid || "?";
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(a);
  }
  for (const [app, suyas] of grupos) {
    const g = nodo("div", "mo-grupo");
    const tit = nodo("div", "mo-grupo-titulo");
    const x = nodo("button", "mo-boton mo-quitar-grupo", "×");
    x.type = "button";
    x.title = "Borrar las de " + app;
    x.dataset.ids = suyas.map((a) => a.id).join(",");
    tit.append(nodo("span", "", suyas.length > 1 ? `${app} · ${suyas.length}` : app), x);
    g.append(tit, ...suyas.map(tarjeta));
    lista.append(g);
  }
  m.append(cabeza, lista);
  limitarAlto();
}

/* ---------- Sitio ----------
   x = centro (en % del ancho), y = borde de abajo (en % del alto). Por defecto, abajo en el centro. */
function sitioMonton() {
  const s = esObjeto(diseno.monton) ? diseno.monton : {};
  return { x: numero(s.x, 15, 85, 50), y: numero(s.y, 25, 99, 100 - espacioDock() - 1.5) };
}

function colocarMonton() {
  const m = montonEl();
  const s = esObjeto(diseno.monton) ? sitioMonton() : sitioLibre();
  m.style.width = s.ancho ? `${s.ancho}px` : "";
  m.style.left = `${s.x}vw`;
  m.style.bottom = `${100 - s.y}vh`;
}

// Lo que no debe tapar: la hora y los widgets del modo reloj.
function estorbos() {
  return [$("hora"), ...document.querySelectorAll("#widgets section")]
    .filter((c) => c && c.offsetWidth).map((c) => c.getBoundingClientRect());
}

// Sin moverlo a mano: abajo en el centro si ahí no tapa nada; si no, el sitio libre más cercano
// (a un lado, un poco más arriba o un poco más estrecho).
function sitioLibre() {
  const normal = sitioMonton();
  const m = montonEl();
  const alto = Math.max(m.offsetHeight, innerHeight * 0.15);
  const cosas = estorbos();
  const tapa = (x, y, ancho) => {
    const izq = x / 100 * innerWidth - ancho / 2;
    const abajo = y / 100 * innerHeight;
    return cosas.reduce((s, r) => {
      const w = Math.min(izq + ancho, r.right) - Math.max(izq, r.left);
      const h = Math.min(abajo, r.bottom) - Math.max(abajo - alto, r.top);
      return s + (w > 0 && h > 0 ? w * h : 0);
    }, 0);
  };
  let mejor = null;
  for (const vh of [64, 56, 50]) {
    const ancho = Math.min(innerHeight * vh / 100, innerWidth * 0.92);
    const medio = ancho / innerWidth * 50 + 0.5;
    for (let y = normal.y; y >= 45; y -= 4) {
      for (let x = medio; x <= 100 - medio; x += 1) {
        const t = tapa(x, y, ancho);
        const coste = t * 1000 + Math.abs(x - normal.x) + (normal.y - y) * 1.5 + (64 - vh) * 1.2;
        if (!mejor || coste < mejor.coste) mejor = { x, y, ancho, coste };
      }
    }
  }
  return mejor;
}

// Abierto, no sube más allá de la hora ni de los widgets que tenga encima.
function limitarAlto() {
  const m = montonEl();
  const lista = m.querySelector(".mo-lista");
  if (!lista) return;
  const caja = m.getBoundingClientRect();
  let techo = 0;
  for (const r of estorbos()) {
    if (r.right > caja.left && r.left < caja.right && r.bottom < caja.bottom - 20) techo = Math.max(techo, r.bottom);
  }
  const cabeza = m.querySelector(".mo-cabeza").offsetHeight;
  lista.style.maxHeight = `${Math.max(innerHeight * 0.18, caja.bottom - techo - cabeza - innerHeight * 0.04)}px`;
}

/* ---------- Tocar, deslizar y abrir ----------
   Con los eventos de mouse, que son los que Lively pasa (también al tocar la pantalla). */
function pedirAvisos(cuerpo) {
  return fetch(AYUDANTE + "avisos", { method: "POST", body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok).catch(() => false);
}

async function borrarAvisos(ids) {
  for (const id of ids) mo.borrados.add(id);
  pintarMonton();
  if (!visibles().length) mo.abierto = false;
  if (!await pedirAvisos({ accion: "borrar", ids })) {
    for (const id of ids) mo.borrados.delete(id);
    pintarMonton();
    avisar(`No se pudo borrar. ${SIN_AYUDANTE}`, 6);
  }
}

async function borrarTodas() {
  for (const a of mo.lista) mo.borrados.add(a.id);
  mo.abierto = false;
  pintarMonton();
  if (!await pedirAvisos({ accion: "todas" })) { mo.borrados.clear(); pintarMonton(); avisar(`No se pudo borrar. ${SIN_AYUDANTE}`, 6); }
}

async function abrirAviso(id) {
  mo.borrados.add(id);
  pintarMonton();
  if (!await pedirAvisos({ accion: "abrir", id })) { mo.borrados.delete(id); pintarMonton(); avisar(`Para abrir la app, ${SIN_AYUDANTE}`, 6); }
}

function abrirMonton(si) {
  mo.abierto = si;
  clearTimeout(mo.espera);
  if (si) mo.espera = setTimeout(() => abrirMonton(false), 30000);
  pintarMonton();
}

let toqueMonton = null;   // { x, y, t, tarjeta, lista, scroll, modo: null | "lado" | "arriba" }
addEventListener("mousedown", (e) => {
  const m = $("monton");
  if (!m || m.hidden || e.button !== 0) return;
  if (editando) return;           // editando se mueve entero (edicion.js)
  if (!m.contains(e.target)) { if (mo.abierto) abrirMonton(false); return; }
  e.preventDefault();
  e.stopPropagation();            // no es un "mantener presionado" ni un deslizar de página
  const lista = m.querySelector(".mo-lista");
  toqueMonton = { x: e.clientX, y: e.clientY, t: e.target, tarjeta: e.target.closest(".mo-tarjeta"), lista, scroll: lista ? lista.scrollTop : 0, modo: null };
}, true);

addEventListener("mousemove", (e) => {
  const q = toqueMonton;
  if (!q) return;
  const dx = e.clientX - q.x;
  const dy = e.clientY - q.y;
  if (!q.modo && Math.hypot(dx, dy) > 8) q.modo = Math.abs(dx) > Math.abs(dy) * 1.2 ? "lado" : "arriba";
  if (q.modo === "lado" && q.tarjeta && mo.abierto) {
    q.tarjeta.style.transition = "none";
    q.tarjeta.style.translate = `${dx}px 0`;
    q.tarjeta.style.opacity = String(1 - Math.min(0.7, Math.abs(dx) / q.tarjeta.offsetWidth));
  } else if (q.modo === "lado" && !mo.abierto) {
    montonEl().style.translate = `${dx}px 0`;
  } else if (q.modo === "arriba" && q.lista) {
    q.lista.scrollTop = q.scroll - dy;
  }
  if (mo.abierto) { clearTimeout(mo.espera); mo.espera = setTimeout(() => abrirMonton(false), 30000); }
}, true);

addEventListener("mouseup", (e) => {
  const q = toqueMonton;
  if (!q) return;
  toqueMonton = null;
  e.stopPropagation();
  const dx = e.clientX - q.x;
  const m = montonEl();
  if (q.modo === "lado") {
    const ancho = (q.tarjeta && mo.abierto ? q.tarjeta : m).offsetWidth;
    const lejos = Math.abs(dx) > ancho * 0.3;
    const pieza = q.tarjeta && mo.abierto ? q.tarjeta : m;
    pieza.style.transition = "translate 0.22s ease-out, opacity 0.22s ease-out";
    if (lejos) {
      pieza.style.translate = `${Math.sign(dx) * innerWidth}px 0`;
      pieza.style.opacity = "0";
      const ids = mo.abierto ? [q.tarjeta.dataset.id] : visibles().map((a) => a.id);
      setTimeout(() => {
        pieza.style.translate = pieza.style.opacity = pieza.style.transition = "";
        if (mo.abierto) borrarAvisos(ids); else borrarTodas();
      }, 220);
    } else {
      pieza.style.translate = "";
      pieza.style.opacity = "";
      setTimeout(() => { pieza.style.transition = ""; }, 240);
    }
    return;
  }
  if (q.modo) return;   // se movió la lista
  if (Math.hypot(dx, e.clientY - q.y) > 25) return;   // "apretar" en otro sitio (toque de pantalla mal pasado): no es un toque
  // Un toque
  if (!mo.abierto) return abrirMonton(true);
  if (q.t.closest(".mo-menos")) return abrirMonton(false);
  if (q.t.closest(".mo-todas")) return borrarTodas();
  const grupo = q.t.closest(".mo-quitar-grupo");
  if (grupo) return borrarAvisos(grupo.dataset.ids.split(","));
  if (q.tarjeta && q.tarjeta.dataset.id) return abrirAviso(q.tarjeta.dataset.id);
}, true);

// Los clics del montón ya se atendieron arriba.
addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#monton")) { e.stopPropagation(); e.preventDefault(); } }, true);

/* ---------- Mover en el modo edición ---------- */
function cogerMonton(e) {
  const s = esObjeto(diseno.monton) ? sitioMonton() : sitioLibre();
  empezarArrastre(e, {
    mover(dx, dy) {
      const m = montonEl();
      const medio = m.offsetWidth / innerWidth * 50;
      diseno.monton = {
        x: entre(s.x + dx / innerWidth * 100, Math.max(15, medio), Math.min(85, 100 - medio)),
        y: entre(s.y + dy / innerHeight * 100, Math.max(25, m.offsetHeight / innerHeight * 100 + 1), 100 - espacioDock() * 0.5),
      };
      colocarMonton();
    },
  });
}

/* ---------- Arranque ---------- */
if (montonActivo()) {
  leerMonton();
  setInterval(leerMonton, 2000);
  // las horas ("Hace 5 min") se ponen al día
  setInterval(() => { if (!$("monton").hidden && !toqueMonton) pintarMonton(); }, 30000);
}
