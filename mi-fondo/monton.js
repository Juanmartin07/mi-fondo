/* Montón de notificaciones (modo reloj), como en la pantalla de bloqueo del iPad.
   Las guarda el ícono de Mi fondo en datos/avisos-monton.json, solo en esta laptop (50 como
   mucho, 24 horas). Aquí solo se muestran; para borrar o abrir se le pide al ayudante.
   Ajustes > Notificaciones: tamaño, ancho, vidrio, cuántas tarjetas se ven y qué apps salen.
   Con el cursor encima se despliega solo; la ruedita, el touchpad y el dedo lo recorren
   (Lively no pasa la ruedita: el ícono de Mi fondo la apunta en datos/monton-rueda.json). */
"use strict";

const cAvisos = cfg.avisos || {};
const montonActivo = () => cAvisos.activo === true && cAvisos.abajo !== false;

const mo = {
  lista: [],            // lo que dice el archivo (ya sin repetidas)
  version: null,
  borrados: new Set(),  // ya borrados aquí, mientras el ícono los quita del archivo
  abierto: false,
  espera: 0,            // cerrar solo al rato
  tarjetas: 1,          // tarjetas enteras antes de agrupar
  apagadas: new Set(),  // apps que la persona apagó
  muestra: false,       // Ajustes: enseñar unas de ejemplo mientras se mueve una barra
  sobre: false,         // el cursor está encima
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

// Tamaño, ancho y tarjetas (también en vivo desde Ajustes, con lo que aún no se guardó)
function ajustesMonton(av) {
  av = av || {};
  const m = montonEl();
  m.style.setProperty("--mo-escala", String(numero(av.tamano, 0.7, 1.5, 1)));
  m.style.setProperty("--mo-ancho", String(numero(av.ancho, 34, 95, 58)));
  mo.tarjetas = Math.round(numero(av.tarjetas, 1, 4, 1));
  mo.apagadas = new Set(Array.isArray(av.apagadas) ? av.apagadas.filter((x) => typeof x === "string") : []);
}

/* ---------- Repetidas ----------
   Enlace Móvil copia las del teléfono (título = la app del teléfono, 1.ª línea = quién escribe).
   Si el mismo mensaje ya llegó por la app de la laptop, no se enseña otra vez. (Lo mismo hace el ícono.) */
const INVISIBLES = /[​-‏‪-‮⁦-⁩﻿]/g;
const limpio = (s) => String(s || "").replace(INVISIBLES, "").replace(/\s+/g, " ").trim();
const norma = (s) => limpio(s).toLowerCase().replace(/~/g, "").replace(/(\.\.\.|…)$/, "").trim();

function preparar(a) {
  a = { ...a };
  if (!a.clave) a.clave = a.aumid || "";
  if (!a.telefono && /^Microsoft\.YourPhone_/i.test(a.aumid || "")) {
    const app = limpio(a.titulo);
    const lineas = String(a.texto || "").split("\n");
    if (app && lineas.length > 1 && limpio(lineas[0])) {
      Object.assign(a, { telefono: true, clave: "tel:" + app.toLowerCase(), app: app + " · teléfono", titulo: limpio(lineas[0]), texto: lineas.slice(1).join("\n").trim() });
    }
  }
  return a;
}
function cuerpo(a) {
  let c = String(a.texto || "").split("\n").at(-1);
  const i = c.indexOf(": ");
  if (i > 0 && i < 40) c = c.slice(i + 2);
  return norma(c);
}
function partes(a) {
  const p = new Set([norma(a.titulo)]);
  for (const l of String(a.texto || "").split("\n")) { p.add(norma(l)); for (const t of l.split(": ")) p.add(norma(t)); }
  p.delete("");
  return p;
}
function repetida(a, b) {
  if (Math.abs(a.hora - b.hora) > 180000) return false;
  const ca = cuerpo(a), cb = cuerpo(b);
  if (!ca || !cb) return false;
  if (!(ca === cb || (Math.min(ca.length, cb.length) >= 12 && (ca.startsWith(cb) || cb.startsWith(ca))))) return false;
  const ta = norma(a.titulo), tb = norma(b.titulo);
  if (a.aumid === b.aumid && Boolean(a.telefono) === Boolean(b.telefono)) return ta === tb;
  return ta === tb || partes(b).has(ta) || partes(a).has(tb);
}
function sinRepetidas(lista) {
  const orden = lista.map(preparar).sort((a, b) => a.hora - b.hora);
  const quedan = [];
  for (const a of orden) {
    const i = quedan.findIndex((x) => repetida(a, x));
    if (i < 0) { quedan.push(a); continue; }
    if (a.telefono || !quedan[i].telefono) continue;   // ya llegó por la app de la laptop
    quedan.splice(i, 1, a);                            // llegó antes la del teléfono: se queda la de la laptop
  }
  return quedan;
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
    mo.lista = sinRepetidas((Array.isArray(d.avisos) ? d.avisos : []).filter((a) => esObjeto(a) && /^[a-f0-9]{16}$/.test(a.id)));
    const ids = new Set(mo.lista.map((a) => a.id));
    for (const id of mo.borrados) if (!ids.has(id)) mo.borrados.delete(id);
  } catch (e) {
    if (!mo.lista.length) return;
    mo.lista = [];
  }
  if (!toqueMonton) pintarMonton();
}

const EJEMPLOS_AVISOS = [
  { id: "m1", app: "Mensajes", titulo: "Ana", texto: "¿Nos vemos a las 6?", tipo: "normal" },
  { id: "m2", app: "Mensajes", titulo: "Luis", texto: "Te paso la foto", tipo: "normal" },
  { id: "m3", app: "Correo", titulo: "Boletín", texto: "Novedades de la semana", tipo: "normal" },
  { id: "m4", app: "Calendario", titulo: "Reunión", texto: "En 15 minutos", tipo: "normal" },
];

function visibles() {
  const l = mo.lista.filter((a) => !mo.borrados.has(a.id) && !mo.apagadas.has(a.clave)).sort((a, b) => b.hora - a.hora);
  if (!l.length && mo.muestra) return EJEMPLOS_AVISOS.map((a, i) => ({ ...a, hora: Date.now() - (i * 7 + 2) * 60000 }));
  return l;
}

function montonDeMuestra(si) {
  mo.muestra = si;
  pintarMonton();
}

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
  caja.dataset.letra = limpio(a.app || a.titulo || "?").charAt(0).toUpperCase();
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
  arriba.append(nodo("b", "mo-titulo", limpio(a.titulo || a.app)), nodo("span", "mo-hora", cuando(a.hora)));
  textos.append(arriba);
  if (a.tipo === "perdida") {
    const p = nodo("span", "mo-texto mo-perdida");
    p.innerHTML = TELEFONO;
    p.append(document.createTextNode(" Llamada perdida"));
    textos.append(p);
  } else if (a.texto) {
    textos.append(nodo("span", "mo-texto", limpio(a.texto)));
  }
  t.append(iconoDe(a), textos);
  return t;
}

const listaNombres = (l) => l.length <= 2 ? l.join(" y ") : `${l.slice(0, 2).join(", ")} y otras`;

function pintarMonton() {
  const m = montonEl();
  const l = visibles();
  const ver = (montonActivo() || mo.muestra) && !enTablero() && (l.length > 0 || editando);
  m.hidden = !ver;
  document.body.classList.toggle("con-monton", ver);
  if (!ver) { mo.abierto = false; apagarDebajo(); avisarZona(); return; }
  const antes = m.querySelector(".mo-lista");
  const scroll = antes ? antes.scrollTop : 0;
  m.classList.toggle("abierto", mo.abierto);
  m.replaceChildren();
  if (editando) m.append(nodo("span", "mo-tirador"));

  if (!l.length) {   // editando: para poder moverlo
    const v = nodo("div", "mo-tarjeta mo-vacio");
    v.append(nodo("span", "mo-texto", "Aquí salen tus notificaciones. Arrástralo para moverlo; el punto azul cambia su tamaño."));
    m.append(v);
    colocarMonton();
    return;
  }

  if (!mo.abierto) {
    apagarDebajo();
    // Cerrado: las más nuevas enteras y, detrás, una línea de la siguiente conversación y del resto.
    const pila = nodo("div", "mo-pila");
    const delante = l.slice(0, mo.tarjetas);
    delante.forEach((a, i) => { const t = tarjeta(a); if (i) t.classList.add("mo-otra"); pila.append(t); });
    const misma = (a, b) => a.app === b.app && a.titulo === b.titulo;
    const resto = l.slice(delante.length);
    const ultima = delante.at(-1);
    const segunda = resto.find((a) => !delante.some((d) => misma(a, d)));
    if (segunda) {
      const suyas = resto.filter((a) => misma(a, segunda));
      const d = nodo("div", "mo-detras mo-detras1");
      const izq = nodo("span", "mo-linea");
      izq.append(nodo("b", "", limpio(segunda.titulo || segunda.app)));
      izq.append(document.createTextNode(suyas.length > 1 ? `  ${suyas.length} notificaciones` : segunda.tipo === "perdida" ? "  Llamada perdida" : `  ${limpio(segunda.texto)}`));
      d.append(izq, nodo("span", "mo-hora", cuando(suyas[0].hora)));
      pila.append(d);
      const otras = resto.filter((a) => !delante.some((x) => misma(a, x)) && !misma(a, segunda));
      if (otras.length) {
        const apps = [...new Set(otras.map((a) => limpio(a.app) || "otras apps"))];
        pila.append(nodo("div", "mo-detras mo-detras2", `+${otras.length} de ${listaNombres(apps)}`));
      }
    } else if (resto.length) {
      pila.append(nodo("div", "mo-detras mo-detras1", `+${resto.length} más de ${limpio(ultima.app || ultima.titulo)}`));
    }
    m.append(pila);
    colocarMonton();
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
    const k = limpio(a.app) || a.aumid || "?";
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
  colocarMonton();
  limitarAlto();
  lista.scrollTop = scroll;
  avisarZona();   // ya con su alto de verdad
}

/* ---------- Sitio ----------
   x = centro (en % del ancho), y = borde de abajo (en % del alto), tam = tamaño elegido con el lápiz.
   Por defecto, abajo en el centro. */
const movidoAMano = () => esObjeto(diseno.monton) && diseno.monton.v === 2;

function sitioMonton() {
  const s = movidoAMano() ? diseno.monton : {};
  return { x: numero(s.x, 10, 90, 50), y: numero(s.y, 25, 99, 100 - espacioDock() - 1.5), tam: numero(s.tam, 0.6, 1.6, 1), encoge: 1 };
}

function colocarMonton() {
  const m = montonEl();
  // Abierto no se recoloca: crece hacia arriba desde donde estaba cerrado
  const s = movidoAMano() ? sitioMonton() : mo.abierto && mo.sitio ? mo.sitio : sitioLibre();
  if (!movidoAMano() && !mo.abierto) mo.sitio = s;
  m.style.setProperty("--mo-tam", String(s.tam));
  m.style.setProperty("--mo-encoge", String(s.encoge));
  m.style.left = `${s.x}vw`;
  m.style.bottom = `${100 - s.y}vh`;
  avisarZona();
}

// Lo que no debe tapar: la hora y los widgets del modo reloj.
function estorbos() {
  // editando, tampoco debajo de la barra del lápiz: si no, no se podría agarrar
  return [$("hora"), ...document.querySelectorAll("#widgets section"), editando && $("ed-barra")]
    .filter((c) => c && c.offsetWidth).map((c) => c.getBoundingClientRect());
}

// Sin moverlo a mano: abajo en el centro si ahí no tapa nada; si no, un poco más abajo (sin llegar
// al dock), un poco más pequeño o, como último recurso, a un lado o más arriba.
function sitioLibre() {
  const normal = sitioMonton();
  const m = montonEl();
  const antes = numero(parseFloat(m.style.getPropertyValue("--mo-encoge")), 0.5, 1, 1);
  const ancho1 = m.offsetWidth / antes;
  const alto1 = Math.max(m.offsetHeight, innerHeight * 0.1) / antes;
  const cosas = estorbos();
  const tapa = (x, y, f) => {
    const ancho = ancho1 * f, alto = alto1 * f;
    const izq = x / 100 * innerWidth - ancho / 2;
    const abajo = y / 100 * innerHeight;
    return cosas.reduce((s, r) => {
      const w = Math.min(izq + ancho, r.right) - Math.max(izq, r.left);
      const h = Math.min(abajo, r.bottom) - Math.max(abajo - alto, r.top);
      return s + (w > 0 && h > 0 ? w * h : 0);
    }, 0);
  };
  const masAbajo = Math.max(normal.y, 100 - espacioDock() * 0.55);
  let mejor = null;
  for (const f of [1, 0.9, 0.8]) {   // el tamaño elegido manda: como mucho, un poco más pequeño
    const medio = ancho1 * f / innerWidth * 50 + 0.5;
    for (let y = masAbajo; y >= 45; y -= 1) {
      for (let x = Math.max(medio, 10); x <= Math.min(100 - medio, 90); x += 1) {
        const coste = tapa(x, y, f) * 1000 + Math.abs(x - normal.x) * 4
          + (y > normal.y ? (y - normal.y) * 0.6 : (normal.y - y) * 2) + (1 - f) * 70;
        if (!mejor || coste < mejor.coste) mejor = { x, y, tam: 1, encoge: f, coste };
      }
    }
  }
  return mejor || normal;
}

// Abierto, no sube más allá de la hora. Los widgets que quedan debajo se apagan mientras tanto
// (como en el iPad, lo que se está mirando queda delante y limpio).
function limitarAlto() {
  const m = montonEl();
  const lista = m.querySelector(".mo-lista");
  if (!lista) return;
  const caja = m.getBoundingClientRect();
  const h = $("hora") && $("hora").offsetWidth ? $("hora").getBoundingClientRect() : null;
  const techo = h && h.right > caja.left && h.left < caja.right && h.bottom < caja.bottom - 20 ? h.bottom : 0;
  const cabeza = m.querySelector(".mo-cabeza").offsetHeight;
  lista.style.maxHeight = `${Math.max(innerHeight * 0.18, caja.bottom - techo - cabeza - innerHeight * 0.03)}px`;
  apagarDebajo();
}
function apagarDebajo() {
  const m = $("monton");
  const caja = m && !m.hidden && mo.abierto ? m.getBoundingClientRect() : null;
  for (const w of document.querySelectorAll("#widgets section")) {
    const r = w.getBoundingClientRect();
    w.classList.toggle("mo-tapado", Boolean(caja && r.right > caja.left && r.left < caja.right && r.bottom > caja.top && r.top < caja.bottom));
  }
}

/* ---------- Dónde está, para el ícono de Mi fondo (ruedita, touchpad y dedo) ----------
   Se repite cada pocos segundos: si el fondo se cierra, el ícono deja de usarlo solo. */
let zonaDicha = "", zonaCuando = 0;
function avisarZona() {
  const m = $("monton");
  let z = { x: 0, y: 0, w: 0, h: 0 };
  if (m && !m.hidden && !editando && !mo.muestra) {
    const r = m.getBoundingClientRect();
    const k = devicePixelRatio || 1;
    z = { x: Math.round((r.left + (screenX || 0)) * k), y: Math.round((r.top + (screenY || 0)) * k), w: Math.round(r.width * k), h: Math.round(r.height * k) };
  }
  const texto = JSON.stringify(z);
  if (texto === zonaDicha && Date.now() - zonaCuando < 10000) return;
  zonaDicha = texto;
  zonaCuando = Date.now();
  fetch(AYUDANTE + "monton-zona", { method: "POST", body: texto, signal: AbortSignal.timeout(3000) }).catch(() => {});
}

/* ---------- Tocar, deslizar y abrir ----------
   Con los eventos de mouse, que son los que Lively pasa (también al tocar la pantalla). */
function pedirAvisos(cuerpo) {
  return fetch(AYUDANTE + "avisos", { method: "POST", body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok).catch(() => false);
}

async function borrarAvisos(ids) {
  for (const id of ids) mo.borrados.add(id);
  if (!visibles().length) mo.abierto = false;
  pintarMonton();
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

// Se cierra solo: 2 segundos después de quitar el cursor, o 30 sin tocarlo (con el dedo no hay cursor)
function esperarCierre(ms) {
  clearTimeout(mo.espera);
  if (mo.abierto) mo.espera = setTimeout(() => { if (!mo.sobre || ms > 2000) abrirMonton(false); }, ms);
}
function abrirMonton(si) {
  if (si === mo.abierto) { esperarCierre(mo.sobre ? 30000 : 30000); return; }
  mo.abierto = si;
  mo.objetivo = null;
  pintarMonton();
  esperarCierre(30000);
}

// Pasar el cursor por encima lo despliega; al quitarlo se agrupa otra vez al par de segundos.
addEventListener("mousemove", (e) => {
  const m = $("monton");
  if (!m || m.hidden || editando || mo.muestra || toqueMonton) return;
  const r = m.getBoundingClientRect();
  const dentro = e.clientX >= r.left - 6 && e.clientX <= r.right + 6 && e.clientY >= r.top - 6 && e.clientY <= r.bottom + 6;
  if (dentro && !mo.sobre) {
    mo.sobre = true;
    if (!mo.abierto) abrirMonton(true); else esperarCierre(30000);
  } else if (!dentro && mo.sobre) {
    mo.sobre = false;
    esperarCierre(2000);
  }
}, true);

// Desplazamiento suave, como en el iPad: cada paso mueve el destino y la lista llega deslizándose.
function desplazar(cuanto) {
  const lista = $("monton") && $("monton").querySelector(".mo-lista");
  if (!lista) return;
  const max = lista.scrollHeight - lista.clientHeight;
  if (mo.objetivo == null) mo.objetivo = lista.scrollTop;
  mo.objetivo = entre(mo.objetivo + cuanto, 0, Math.max(0, max));
  esperarCierre(mo.sobre ? 30000 : 30000);
  if (mo.animando) return;
  mo.animando = true;
  const paso = () => {
    const l = $("monton") && $("monton").querySelector(".mo-lista");
    if (!l || mo.objetivo == null) { mo.animando = false; return; }
    const falta = mo.objetivo - l.scrollTop;
    if (Math.abs(falta) < 0.6) { l.scrollTop = mo.objetivo; mo.animando = false; mo.objetivo = null; return; }
    l.scrollTop += falta * 0.2;
    requestAnimationFrame(paso);
  };
  requestAnimationFrame(paso);
}

const pasoLista = () => innerHeight * 0.06;

/* La ruedita, el touchpad y el dedo: el ícono de Mi fondo los suma en datos/monton-rueda.json
   (120 = un paso de ruedita; hacia abajo es negativo). Se lee rápido solo con el cursor encima
   o el montón abierto; si no, cada medio segundo. */
const ru = { total: null, espera: 0, hasta: 0 };
async function leerRueda() {
  clearTimeout(ru.espera);
  const m = $("monton");
  if (m && !m.hidden && !editando && !mo.muestra) {
    try {
      const r = await fetch("datos/monton-rueda.json", { cache: "no-store" });
      const total = r.ok ? Number((await r.json()).total) : NaN;
      if (Number.isFinite(total)) {
        if (ru.total != null && total !== ru.total) moverConRueda(total - ru.total);
        ru.total = total;
      }
    } catch (e) { /* todavía no hay */ }
  }
  const rapido = mo.sobre || mo.abierto || performance.now() < ru.hasta;
  ru.espera = setTimeout(leerRueda, rapido ? 70 : 500);
}
function moverConRueda(delta) {
  ru.hasta = performance.now() + 4000;
  if (!mo.abierto) { abrirMonton(true); return; }   // la primera vuelta lo despliega
  desplazar(-delta / 120 * pasoLista());
}

// ↑ ↓ del teclado (con el escritorio activo): también recorren el montón
addEventListener("keydown", (e) => {
  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
  const m = $("monton");
  if (!m || m.hidden || editando || mo.muestra || enTablero()) return;
  if (($("ajustes") && !$("ajustes").hidden) || (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (performance.now() < (mo.arrastreHasta || 0)) return;   // el dedo ya lo movió
  if (!mo.abierto) { abrirMonton(true); return; }            // la primera vuelta lo despliega
  desplazar((e.key === "ArrowDown" ? 1 : -1) * pasoLista());
}, true);

// Si algún día llega la ruedita de verdad (fuera de Lively)
addEventListener("wheel", (e) => {
  const m = $("monton");
  if (!m || m.hidden || editando || !m.contains(e.target)) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!mo.abierto) { abrirMonton(true); return; }
  desplazar(e.deltaY * (e.deltaMode === 1 ? 20 : 1) * 0.6);
}, { capture: true, passive: false });

let toqueMonton = null;   // { x, y, t, tarjeta, lista, scroll, modo: null | "lado" | "arriba" }
addEventListener("mousedown", (e) => {
  const m = $("monton");
  if (!m || m.hidden || e.button !== 0 || mo.muestra) return;
  if (editando) return;           // editando se mueve entero (edicion.js)
  if (!m.contains(e.target)) { if (mo.abierto) abrirMonton(false); return; }
  e.preventDefault();
  e.stopPropagation();            // no es un "mantener presionado" ni un deslizar de página
  const lista = m.querySelector(".mo-lista");
  mo.objetivo = null;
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
    const delante = montonEl().querySelector(".mo-pila > .mo-tarjeta");
    if (delante) { delante.style.transition = "none"; delante.style.translate = `${dx}px 0`; }
  } else if (q.modo === "arriba" && q.lista) {
    q.lista.scrollTop = q.scroll - dy;
  }
  if (mo.abierto) esperarCierre(30000);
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
    const pieza = q.tarjeta && mo.abierto ? q.tarjeta : m.querySelector(".mo-pila > .mo-tarjeta") || m;
    pieza.style.transition = "translate 0.22s ease-out, opacity 0.22s ease-out";
    if (lejos) {
      pieza.style.translate = `${Math.sign(dx) * innerWidth}px 0`;
      pieza.style.opacity = "0";
      // Cerrado se borra solo la de delante (nunca todas de un gesto: para eso está «Borrar todas»)
      const ids = mo.abierto ? [q.tarjeta.dataset.id] : [visibles()[0].id];
      setTimeout(() => {
        pieza.style.translate = pieza.style.opacity = pieza.style.transition = "";
        borrarAvisos(ids);
      }, 220);
    } else {
      pieza.style.translate = "";
      pieza.style.opacity = "";
      setTimeout(() => { pieza.style.transition = ""; }, 240);
    }
    return;
  }
  if (q.modo) { mo.arrastreHasta = performance.now() + 500; return; }   // se movió la lista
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

/* ---------- Mover y cambiar el tamaño en el modo edición ---------- */
function cogerMonton(e, tamano) {
  const s = movidoAMano() ? sitioMonton() : { ...(mo.sitio || sitioLibre()) };
  if (!movidoAMano()) s.tam = s.encoge || 1;   // donde estaba, con el tamaño que se veía
  const m = montonEl();
  const ancho0 = m.offsetWidth;
  empezarArrastre(e, {
    mover(dx, dy) {
      if (tamano) {
        // Crece desde el centro: la esquina sigue al dedo y el borde de abajo se queda quieto
        diseno.monton = { v: 2, x: s.x, y: s.y, tam: entre(s.tam * (ancho0 + dx * 2) / ancho0, 0.6, 1.6) };
      } else {
        const medio = m.offsetWidth / innerWidth * 50;
        diseno.monton = {
          v: 2,
          tam: s.tam,
          x: entre(s.x + dx / innerWidth * 100, Math.max(10, medio), Math.min(90, 100 - medio)),
          y: entre(s.y + dy / innerHeight * 100, Math.max(25, m.offsetHeight / innerHeight * 100 + 1), 100 - espacioDock() * 0.5),
        };
      }
      colocarMonton();
    },
  });
}

/* ---------- Arranque ---------- */
ajustesMonton(cAvisos);
if (montonActivo()) {
  leerMonton();
  setInterval(leerMonton, 2000);
  // las horas ("Hace 5 min") se ponen al día; y el ícono sabe que el fondo sigue abierto
  setInterval(() => { if (!$("monton").hidden && !toqueMonton && !mo.animando && !mo.sobre) pintarMonton(); }, 30000);
  setInterval(avisarZona, 5000);
  leerRueda();
}
