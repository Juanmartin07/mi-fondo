/* Notificaciones del modo reloj, como en la pantalla de bloqueo del iPhone.
   Las guarda el ícono de Mi fondo en datos/avisos-monton.json, solo en esta laptop (50 como
   mucho, 24 horas). Aquí solo se muestran; para borrar o abrir se le pide al ayudante.
   Ajustes > Notificaciones: tamaño, ancho, vidrio, cuántas tarjetas se ven y qué apps salen.
   - Recogidas: el montón pequeño de abajo (#monton).
   - Con la ruedita, dos dedos en el touchpad o el dedo: la hora se achica, la música sube y sale
     el centro de notificaciones (#mo-centro). Lively no pasa la ruedita: la manda el ícono. */
"use strict";

const cAvisos = cfg.avisos || {};
const montonActivo = () => cAvisos.activo === true && cAvisos.abajo !== false;

const mo = {
  lista: [],            // lo que dice el archivo (ya sin repetidas)
  version: null,
  borrados: new Set(),  // ya borrados aquí, mientras el ícono los quita del archivo
  tarjetas: 1,          // tarjetas enteras antes de agrupar
  apagadas: new Set(),  // apps que la persona apagó
  muestra: false,       // Ajustes: enseñar unas de ejemplo mientras se mueve una barra
};

function cajaMonton(id) {
  let m = $(id);
  if (!m) {
    m = document.createElement("div");
    m.id = id;
    m.hidden = true;
    document.body.append(m);
  }
  return m;
}
const montonEl = () => cajaMonton("monton");
const centroEl = () => cajaMonton("mo-centro");

// Tamaño, ancho y tarjetas (también en vivo desde Ajustes, con lo que aún no se guardó)
function ajustesMonton(av) {
  av = av || {};
  for (const m of [montonEl(), centroEl()]) {
    m.style.setProperty("--mo-escala", String(numero(av.tamano, 0.7, 1.5, 1)));
    m.style.setProperty("--mo-ancho", String(numero(av.ancho, 34, 95, 58)));
  }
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
  if (!toqueMonton && !dedoMo) pintarMonton(); else mo.version = null;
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
  // Editando, en el otro modo o probando ajustes, el centro de notificaciones se recoge de golpe
  if (cn.g && (enTablero() || editando || mo.muestra)) cerrarCentroYa();
  const volver = quitarMovimiento();
  pintarPila();
  if (cn.g) pintarLista();
  if (volver) volver();
  avisarZona();
}

// El montón pequeño de abajo
function pintarPila() {
  const m = montonEl();
  const l = visibles();
  const ver = (montonActivo() || mo.muestra) && !enTablero() && (l.length > 0 || editando);
  m.hidden = !ver;
  if (!ver) return;
  m.replaceChildren();
  if (editando) m.append(nodo("span", "mo-tirador"));

  if (!l.length) {   // editando: para poder moverlo
    const v = nodo("div", "mo-tarjeta mo-vacio");
    v.append(nodo("span", "mo-texto", "Aquí salen tus notificaciones. Arrástralo para moverlo; el punto azul cambia su tamaño."));
    m.append(v);
    colocarMonton();
    return;
  }

  // Las más nuevas enteras y, detrás, una línea de la siguiente conversación y del resto.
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
}

// La lista completa, por app, con el título y la X
function pintarLista() {
  const m = centroEl();
  const l = visibles();
  m.style.setProperty("--mo-tam", String(sitioMonton().tam));
  const cabeza = nodo("div", "mo-cabeza mo-pieza");
  const todas = nodo("button", "mo-boton mo-todas", cn.seguro ? "Borrar todas" : "×");
  todas.type = "button";
  todas.title = "Borrar todas";
  todas.classList.toggle("seguro", Boolean(cn.seguro));
  todas.hidden = !l.length;
  cabeza.append(nodo("b", "", "Centro de notificaciones"), todas);
  const piezas = [cabeza];
  const grupos = new Map();
  for (const a of l) {
    const k = limpio(a.app) || a.aumid || "?";
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(a);
  }
  for (const [app, suyas] of grupos) {
    const tit = nodo("div", "mo-grupo-titulo mo-pieza");
    const x = nodo("button", "mo-boton mo-quitar-grupo", "×");
    x.type = "button";
    x.title = "Borrar las de " + app;
    x.dataset.ids = suyas.map((a) => a.id).join(",");
    tit.append(nodo("span", "", suyas.length > 1 ? `${app} · ${suyas.length}` : app), x);
    piezas.push(tit);
    for (const a of suyas) { const t = tarjeta(a); t.classList.add("mo-pieza"); piezas.push(t); }
  }
  if (!l.length) piezas.push(nodo("div", "mo-nada mo-pieza", "No hay notificaciones"));
  piezas.forEach((p, i) => { p.style.zIndex = String(piezas.length - i); });   // la de arriba tapa a la que asoma debajo
  m.replaceChildren(...piezas);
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
  const s = movidoAMano() ? sitioMonton() : sitioLibre();
  if (!movidoAMano()) mo.sitio = s;
  m.style.setProperty("--mo-tam", String(s.tam));
  m.style.setProperty("--mo-encoge", String(s.encoge));
  m.style.left = `${s.x}vw`;
  m.style.bottom = `${100 - s.y}vh`;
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

/* ---------- Centro de notificaciones ----------
   Todo depende de un solo número, cn.pos (píxeles recorridos con la ruedita):
     0 = normal.  De 0 a cn.largo = la hora se achica y sube, la música la sigue y entra la lista.
     Más allá = la columna entera se desplaza, como en el iPhone.
   cn.meta es a dónde va; la animación lo alcanza con suavidad y se para: quieto no gasta nada. */
const cn = {
  pos: 0, meta: 0,
  largo: 1,         // recorrido hasta tener la hora pequeña
  tope: 0,          // cuánto se puede recorrer después
  g: null,          // medidas (null = recogido del todo)
  cuadro: 0, antes: 0, tau: 85,
  sentido: 1, asiento: 0,
  seguro: 0,        // la X ya se pulsó una vez
  dedoHasta: 0,     // el dedo lo lleva el ícono: los eventos de mouse que inventa Lively no cuentan
};
const centroAbierto = () => cn.meta > 0 || cn.pos > 0;
const mezcla = (a, b, f) => a + (b - a) * f;
const rampa = (x, a, b) => entre((x - a) / (b - a), 0, 1);

function puedeCentro() {
  if (!montonActivo() || enTablero() || editando || mo.muestra) return false;
  return !["ajustes", "centro", "galeria", "agregar"].some((id) => $(id) && !$(id).hidden);
}

function miniEl() {
  let c = $("hora-mini");
  if (!c) {
    c = document.createElement("canvas");
    c.id = "hora-mini";
    $("reloj").after(c);   // debajo del sujeto, como la hora
  }
  return c;
}

// Deja todo en su sitio de siempre para medir o dibujar; devuelve cómo volver a ponerlo movido.
function quitarMovimiento() {
  if (!cn.g) return null;
  for (const e of [$("reloj"), $("marco-hora"), ...widgetsReloj]) { e.style.translate = ""; e.style.scale = ""; }
  return () => { medirCentro(); cn.meta = Math.min(cn.meta, cn.largo + cn.tope); cn.pos = Math.min(cn.pos, cn.largo + cn.tope); pintarCentro(); };
}

// Con todo en su sitio: de dónde sale y a dónde llega cada cosa.
function medirCentro() {
  const H = innerHeight;
  const g = { H, cx: innerWidth / 2, fondo: H * (1 - espacioDock() * 0.75 / 100) };
  const r = $("hora").getBoundingClientRect();
  g.hora = { cx: r.left + r.width / 2, y: r.top, alto: r.height };
  const fecha = $("fecha").offsetHeight;
  g.k = Math.min(1, H * 0.115 / r.height, innerWidth * 0.6 / r.width);
  g.horaY = H * 0.022 + (fecha ? fecha + H * 0.01 : 0);
  let sigue = g.horaY + r.height * g.k + H * 0.024;
  let desde = g.hora.y + r.height + H * 0.024;
  g.musica = null;
  g.lados = [];
  const m = centroEl();
  const medio = m.offsetWidth / 2;
  for (const w of widgetsReloj) {
    if (!w.offsetWidth) continue;
    const c = w.getBoundingClientRect();
    if (w.id === "w-musica") {
      g.musica = { w, cx: c.left + c.width / 2, y: c.top, k: Math.min(1, H * 0.175 / c.height), yFin: sigue };
      desde = Math.max(desde, c.bottom + H * 0.024);
    } else {
      const encima = c.right > g.cx - medio && c.left < g.cx + medio;
      g.lados.push({ w, lado: c.left + c.width / 2 < g.cx ? -1 : 1, queda: encima ? 0 : 0.3 });
    }
  }
  if (g.musica) sigue += g.musica.w.offsetHeight * g.musica.k + H * 0.024;
  g.listaY = sigue;
  g.listaDesde = Math.max(desde, sigue + H * 0.1);
  g.piezas = [...m.children].map((e) => ({ e, y: e.offsetTop, alto: e.offsetHeight, tarjeta: e.classList.contains("mo-tarjeta"), puesto: null }));
  const ultima = g.piezas.at(-1);
  cn.largo = H * 0.36;
  cn.tope = Math.max(0, g.listaY + (ultima ? ultima.y + ultima.alto : 0) - g.fondo);
  g.radio = parseFloat(getComputedStyle(m).fontSize) * 1.1;
  // El título y los nombres de las apps, oscuros si ahí la foto es clara
  const zona = { left: g.cx - medio, right: g.cx + medio, top: g.listaY, bottom: g.listaY + H * 0.12 };
  m.classList.toggle("letras-negras", letrasNegras(cWidgets.color, zona));
  cn.g = g;
  dibujarMini();
}

// La hora pequeña se dibuja una vez, con todo su detalle, en el sitio donde acaba.
function dibujarMini() {
  const g = cn.g;
  const c = miniEl();
  const h = hora();
  const alto = h.tamano * g.k;
  // Si nada cambió desde la última vez, ya está dibujada
  const clave = JSON.stringify([h, g.k, g.horaY, g.H, innerWidth, devicePixelRatio, colorHora, turnoFondo, Boolean(fotoActual), window.vidrioHora, proporcionFuente, $("horas").textContent, $("minutos").textContent]);
  if (c.dataset.clave === clave) return;
  estilo("--reloj-alto", alto, "vh");
  estilo("--reloj-letra", alto / proporcionFuente, "vh");
  estilo("--reloj-separacion", (cReloj.separacion ?? -1) * alto / 38, "vh");
  estilo("--reloj-arriba", g.horaY / g.H * 100, "vh");
  estilo("--reloj-horizontal", 50, "vw");
  const d = dibujarHora(c);
  colocarHora();
  if (!d) return;
  c.dataset.clave = clave;
  c.style.left = `${d.caja.left - d.margen}px`;
  c.style.top = `${d.caja.top - d.margen}px`;
  c.style.transformOrigin = `50% ${d.margen}px`;
}

function pintarCentro() {
  const g = cn.g;
  if (!g) return;
  const p = entre(cn.pos / cn.largo, 0, 1);
  const s = Math.max(0, cn.pos - cn.largo);     // ya pequeña: sube la columna entera
  document.body.classList.toggle("con-centro", true);

  // La hora: se achica y sube. La pequeña, bien dibujada, la releva por el camino.
  const k = mezcla(1, g.k, p);
  const dx = (g.cx - g.hora.cx) * p;
  const dy = mezcla(g.hora.y, g.horaY, p) - s - g.hora.y;
  const releva = rampa(p, 0.1, 0.5);
  $("reloj").style.translate = `${dx}px ${dy}px`;
  $("reloj").style.scale = String(k);
  $("hora-dibujo").style.opacity = releva >= 1 ? "0" : "";
  $("marco-hora").style.translate = `${dx}px ${dy}px`;
  const mini = miniEl();
  mini.style.visibility = releva > 0 ? "visible" : "hidden";
  mini.style.opacity = String(releva * (cReloj.opacidad ?? 1));
  mini.style.translate = `${(g.hora.cx - g.cx) * (1 - p)}px ${g.hora.y + dy - g.horaY}px`;
  mini.style.scale = String(k / g.k);
  $("sujeto").style.opacity = String(1 - rampa(p, 0, 0.4));   // sin profundidad: la hora pequeña no queda tapada

  // La música sube con ella y queda debajo
  if (g.musica) {
    const u = g.musica;
    u.w.style.translate = `${(g.cx - u.cx) * p}px ${mezcla(u.y, u.yFin, p) - s - u.y}px`;
    u.w.style.scale = String(mezcla(1, u.k, p));
  }
  // Los demás widgets se apartan un poco y se desvanecen
  for (const { w, lado, queda } of g.lados) {
    w.style.translate = `${lado * g.H * 0.03 * p}px 0`;
    w.style.opacity = `calc(var(--w-opacidad) * ${mezcla(1, queda, p).toFixed(3)})`;
  }
  // El montón de abajo se deshace...
  const m = montonEl();
  m.style.setProperty("--mo-op", String(1 - rampa(p, 0.05, 0.45)));
  m.style.translate = `0 ${g.H * 0.03 * p}px`;
  m.style.visibility = p >= 0.45 ? "hidden" : "";

  // ...y la lista entra por debajo de la música. Las tarjetas salen de un montoncito al pie y,
  // al recorrerlas, se van por arriba.
  const c = centroEl();
  const base = mezcla(g.listaDesde, g.listaY, p) - s;
  c.style.translate = `-50% ${base}px`;
  c.style.setProperty("--mo-op", String(rampa(p, 0.3, 0.75)));
  let pie = -1e9;      // borde de abajo de la anterior
  for (const z of g.piezas) {
    const arriba = base + z.y;
    const abajo = arriba + z.alto;
    let estado = "";   // "" = entera y en su sitio
    if (abajo < -30) estado = "fuera";
    else if (abajo <= g.fondo) pie = abajo;
    else {
      const d = (abajo - g.fondo) / Math.max(z.alto, g.H * 0.05);      // 0 = entera, 1 = debajo de la anterior, 2 = dos más abajo
      if (d > 2.6 || (!z.tarjeta && d > 1)) estado = "fuera";
      else if (!z.tarjeta) estado = `||${(1 - d).toFixed(3)}|`;
      else {
        const f = 1 - 0.04 * d;
        const queda = g.fondo + g.H * (0.02 * Math.min(d, 1) + 0.011 * Math.max(0, d - 1));
        const corte = Math.max(0, pie - g.radio - (queda - z.alto * f)) / f;   // solo se ve lo que asoma por debajo
        estado = `0 ${(queda - abajo).toFixed(1)}px|${f.toFixed(4)}|${(1 - rampa(d, 1.3, 2.6)).toFixed(3)}|${corte > 0 ? `inset(${corte.toFixed(1)}px 0 0 0 round 0 0 1.6em 1.6em)` : ""}`;
        pie = queda;
      }
    }
    if (estado === z.puesto) continue;
    z.puesto = estado;
    const [mueve = "", escala = "", visto = "", corta = ""] = estado === "fuera" ? [] : estado.split("|");
    z.e.style.visibility = estado === "fuera" ? "hidden" : "";
    z.e.style.transform = mueve ? `translate(${mueve.replace(" ", ", ")}) scale(${escala})` : "";
    z.e.style.setProperty("--mo-visto", visto || "1");
    z.e.style.clipPath = corta;
  }
}

// De vuelta al principio: todo exactamente como estaba.
function cerrarCentroYa() {
  if (!cn.g) return;
  cancelAnimationFrame(cn.cuadro);
  clearTimeout(cn.asiento);
  quitarMovimiento();
  Object.assign(cn, { pos: 0, meta: 0, g: null, cuadro: 0, seguro: 0 });
  for (const w of widgetsReloj) w.style.opacity = "";
  $("sujeto").style.opacity = $("hora-dibujo").style.opacity = "";
  miniEl().style.visibility = "hidden";
  const m = montonEl();
  m.style.translate = m.style.visibility = "";
  m.style.removeProperty("--mo-op");
  centroEl().hidden = true;
  centroEl().replaceChildren();
  document.body.classList.remove("con-centro");
}

function prepararCentro() {
  if (cn.g) return;
  centroEl().hidden = false;
  pintarLista();
  medirCentro();
}

function animarCentro() {
  if (cn.cuadro) return;
  cn.antes = performance.now();
  const paso = (ahora) => {
    cn.cuadro = 0;
    const dt = entre(ahora - cn.antes, 1, 64);
    cn.antes = ahora;
    cn.pos += (cn.meta - cn.pos) * (1 - Math.exp(-dt / cn.tau));
    if (Math.abs(cn.meta - cn.pos) < 0.4) cn.pos = cn.meta;
    if (cn.pos === 0 && cn.meta === 0) { cerrarCentroYa(); return; }
    pintarCentro();
    if (cn.pos !== cn.meta) cn.cuadro = requestAnimationFrame(paso);
  };
  cn.cuadro = requestAnimationFrame(paso);
}

// Avanzar (positivo) o volver (negativo). Con el dedo, pegado a él; con la ruedita, deslizándose.
function moverCentro(px, pegado) {
  if (!px || !puedeCentro()) return;
  if (px < 0 && !centroAbierto()) return;
  prepararCentro();
  cn.tau = 85;
  cn.sentido = Math.sign(px);
  cn.meta = entre(cn.meta + px, 0, cn.largo + cn.tope);
  if (pegado) cn.pos = cn.meta;
  clearTimeout(cn.asiento);
  if (!pegado) cn.asiento = setTimeout(asentarCentro, 280);
  animarCentro();
}
// A medio camino no se queda: termina de abrirse o de recogerse, según hacia dónde iba.
function asentarCentro() {
  if (cn.meta <= 0 || cn.meta >= cn.largo) return;
  irCentro((cn.sentido > 0 ? cn.meta > cn.largo * 0.12 : cn.meta > cn.largo * 0.88) ? cn.largo : 0);
}
function irCentro(meta) {
  if (meta > 0 && !puedeCentro()) return;
  if (!meta && !centroAbierto()) return;
  clearTimeout(cn.asiento);
  prepararCentro();
  cn.tau = 120;
  cn.meta = meta;
  // desde muy abajo en la lista, se salta lo de en medio
  if (!meta) cn.pos = Math.min(cn.pos, cn.largo + cn.g.H * 0.8);
  animarCentro();
}

/* ---------- Lo que manda el ícono de Mi fondo ----------
   Un canal abierto dentro de la laptop: llega al momento y, sin usarlo, no hay que mirar nada. */
function escucharRuedita() {
  const canal = new EventSource("http://localhost:47617/ruedita");
  canal.onopen = () => { zonaDicha = ""; avisarZona(); };
  canal.onmessage = (e) => {
    const [que, a, b] = e.data.split(" ");
    if (que === "r") moverCentro(Number(a) / 1000 * innerHeight);
    else if (b !== undefined) dedoCentro(que, Number(a) / (devicePixelRatio || 1) - (screenX || 0), Number(b) / (devicePixelRatio || 1) - (screenY || 0));
  };
  // si el ícono está cerrado, vuelve a probar solo
  canal.onerror = () => { if (canal.readyState === 2) setTimeout(escucharRuedita, 30000); };
}

/* Qué parte de la pantalla es el fondo (en píxeles), para que el ícono sepa cuándo la ruedita es
   para él. Ceros = ahora no: otro modo, editando, o notificaciones apagadas. Solo se dice si cambia. */
let zonaDicha = "";
function avisarZona() {
  let z = { x: 0, y: 0, w: 0, h: 0 };
  if (montonActivo() && !enTablero() && !editando) {
    const k = devicePixelRatio || 1;
    z = { x: Math.round((screenX || 0) * k), y: Math.round((screenY || 0) * k), w: Math.round(innerWidth * k), h: Math.round(innerHeight * k) };
  }
  const texto = JSON.stringify(z);
  if (texto === zonaDicha) return;
  zonaDicha = texto;
  fetch(AYUDANTE + "monton-zona", { method: "POST", body: texto, signal: AbortSignal.timeout(4000) })
    .then((r) => { if (!r.ok) throw new Error(r.status); })
    .catch(() => { setTimeout(() => { if (zonaDicha === texto) { zonaDicha = ""; avisarZona(); } }, 10000); });
}
addEventListener("resize", () => { cerrarCentroYa(); avisarZona(); });

/* ---------- Tocar, deslizar y abrir ----------
   Con los eventos de mouse, que son los que Lively pasa (también al tocar la pantalla). */
function pedirAvisos(cuerpo) {
  return fetch(AYUDANTE + "avisos", { method: "POST", body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(8000) })
    .then((r) => r.ok).catch(() => false);
}

async function borrarAvisos(ids) {
  for (const id of ids) mo.borrados.add(id);
  pintarMonton();
  if (!visibles().length) irCentro(0);
  if (!await pedirAvisos({ accion: "borrar", ids })) {
    for (const id of ids) mo.borrados.delete(id);
    pintarMonton();
    avisar(`No se pudo borrar. ${SIN_AYUDANTE}`, 6);
  }
}

async function borrarTodas() {
  for (const a of mo.lista) mo.borrados.add(a.id);
  pintarMonton();
  irCentro(0);
  if (!await pedirAvisos({ accion: "todas" })) { mo.borrados.clear(); pintarMonton(); avisar(`No se pudo borrar. ${SIN_AYUDANTE}`, 6); }
}

async function abrirAviso(id) {
  mo.borrados.add(id);
  pintarMonton();
  irCentro(0);
  if (!await pedirAvisos({ accion: "abrir", id })) { mo.borrados.delete(id); pintarMonton(); avisar(`Para abrir la app, ${SIN_AYUDANTE}`, 6); }
}

// La X pide confirmar con otro clic, como en el iPhone
function pulsarTodas() {
  if (cn.seguro) { clearTimeout(cn.seguro); cn.seguro = 0; borrarTodas(); return; }
  cn.seguro = setTimeout(() => { cn.seguro = 0; if (cn.g) pintarMonton(); }, 4000);
  pintarMonton();
}

addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !centroAbierto() || !puedeCentro()) return;
  e.stopImmediatePropagation();
  irCentro(0);
}, true);

// Si algún día llega la ruedita de verdad (fuera de Lively): igual que la del ícono, hacia arriba avanza
addEventListener("wheel", (e) => {
  if (!puedeCentro() || e.ctrlKey) return;
  e.preventDefault();
  moverCentro(-e.deltaY * (e.deltaMode === 1 ? 33 : 1) * 1.2 / 1000 * innerHeight);
}, { passive: false });

/* Deslizar una notificación a un lado la borra */
const tarjetaDe = (e) => {
  const m = e && e.closest && e.closest("#monton, #mo-centro");
  if (!m) return null;
  // Recogidas se borra solo la de delante (nunca todas de un gesto: para eso está la X)
  return m.id === "monton" ? m.querySelector(".mo-pila > .mo-tarjeta") : e.closest(".mo-tarjeta");
};
function moverLado(t, dx) {
  t.style.transition = "none";
  t.style.translate = `${dx}px 0`;
  t.style.opacity = String(1 - Math.min(0.7, Math.abs(dx) / t.offsetWidth));
}
function soltarLado(t, dx) {
  t.style.transition = "translate 0.22s ease-out, opacity 0.22s ease-out";
  if (Math.abs(dx) > t.offsetWidth * 0.3 && t.dataset.id) {
    t.style.translate = `${Math.sign(dx) * innerWidth}px 0`;
    t.style.opacity = "0";
    setTimeout(() => borrarAvisos([t.dataset.id]), 220);
    return;
  }
  t.style.translate = "";
  t.style.opacity = "";
  setTimeout(() => { t.style.transition = ""; }, 240);
}

/* El dedo en la pantalla: lo cuenta el ícono (d = toca, m = se mueve, u = suelta) */
let dedoMo = null;   // { x, y, modo, tarjeta, ult, t, v }
function dedoCentro(que, x, y) {
  const ahora = performance.now();
  if (que === "d") {
    dedoMo = puedeCentro() ? { x, y, ult: y, t: ahora, v: 0, modo: null, tarjeta: tarjetaDe(document.elementFromPoint(x, y)) } : null;
    if (dedoMo && cn.g) { cn.meta = cn.pos; clearTimeout(cn.asiento); }   // tocar frena el deslizamiento
    return;
  }
  const q = dedoMo;
  if (!q) return;
  const dx = x - q.x, dy = y - q.y;
  if (!q.modo && Math.hypot(dx, dy) > 10) {
    q.modo = Math.abs(dy) > Math.abs(dx) ? "arriba" : q.tarjeta ? "lado" : "nada";
  }
  if (q.modo) { cn.dedoHasta = ahora + 500; soltarRaton(); }
  if (q.modo === "arriba" && y !== q.ult) {
    const paso = q.ult - y;
    const v = paso / Math.max(8, ahora - q.t);
    q.v = que === "u" ? q.v : q.v * 0.5 + v * 0.5;
    moverCentro(paso, true);
    q.ult = y;
  } else if (q.modo === "lado" && que === "m") moverLado(q.tarjeta, dx);
  if (que === "m") { q.t = ahora; return; }
  dedoMo = null;
  if (q.modo === "lado") soltarLado(q.tarjeta, dx);
  if (q.modo === "arriba") {
    if (ahora - q.t < 120 && cn.g) { cn.tau = 150; cn.meta = entre(cn.meta + q.v * 280, 0, cn.largo + cn.tope); animarCentro(); }   // sigue un poco, con inercia
    asentarCentro();
  } else if (cn.g) asentarCentro();
}

let toqueMonton = null;   // { x, y, t, tarjeta, modo: null | "lado" | "nada" }
function soltarRaton() {   // lo que Lively inventó mientras deslizaba el dedo no cuenta
  if (toqueMonton && toqueMonton.modo === "lado" && toqueMonton.tarjeta && !(dedoMo && dedoMo.tarjeta === toqueMonton.tarjeta)) toqueMonton.tarjeta.style.translate = toqueMonton.tarjeta.style.opacity = "";
  toqueMonton = null;
}
const NO_VACIO = "button, section, input, #hora, #monton, #mo-centro, #centro, #ajustes, #galeria, #agregar, #ed-barra, #ed-panel";
addEventListener("mousedown", (e) => {
  toqueMonton = null;
  if (e.button !== 0 || mo.muestra || editando || performance.now() < cn.dedoHasta) return;
  const dentro = e.target.closest("#monton, #mo-centro");
  if (dentro) { e.preventDefault(); e.stopPropagation(); }
  else if (!centroAbierto() || e.target.closest(NO_VACIO)) return;
  toqueMonton = { x: e.clientX, y: e.clientY, t: e.target, vacio: !dentro, tarjeta: tarjetaDe(e.target), modo: null };
}, true);

addEventListener("mousemove", (e) => {
  const q = toqueMonton;
  if (!q) return;
  const dx = e.clientX - q.x;
  const dy = e.clientY - q.y;
  if (!q.modo && Math.hypot(dx, dy) > 8) q.modo = q.tarjeta && Math.abs(dx) > Math.abs(dy) * 1.2 ? "lado" : "nada";
  if (q.modo === "lado") moverLado(q.tarjeta, dx);
}, true);

addEventListener("mouseup", (e) => {
  const q = toqueMonton;
  if (!q) return;
  toqueMonton = null;
  const dx = e.clientX - q.x;
  if (q.modo === "lado") { e.stopPropagation(); soltarLado(q.tarjeta, dx); return; }
  if (Math.hypot(dx, e.clientY - q.y) > 25) return;   // "apretar" en otro sitio (toque de pantalla mal pasado): no es un toque
  // Un toque
  if (q.vacio) return irCentro(0);
  e.stopPropagation();
  if (q.t.closest("#monton")) { if (!centroAbierto()) irCentro(cn.largo > 1 ? cn.largo : innerHeight * 0.36); return; }
  if (q.t.closest(".mo-todas")) return pulsarTodas();
  const grupo = q.t.closest(".mo-quitar-grupo");
  if (grupo) return borrarAvisos(grupo.dataset.ids.split(","));
  if (q.tarjeta && q.tarjeta.dataset.id) return abrirAviso(q.tarjeta.dataset.id);
}, true);

// Los clics de las notificaciones ya se atendieron arriba.
addEventListener("click", (e) => { if (e.target.closest && e.target.closest("#monton, #mo-centro")) { e.stopPropagation(); e.preventDefault(); } }, true);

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
  // las horas ("Hace 5 min") se ponen al día
  setInterval(() => { if ((!$("monton").hidden || cn.g) && !toqueMonton && !dedoMo && !cn.cuadro) pintarMonton(); }, 30000);
  escucharRuedita();
  // Un ensayo sin enseñarlo, para que la primera vez no dé un tirón
  setTimeout(() => requestIdleCallback(() => { if (!cn.g && puedeCentro()) { prepararCentro(); cerrarCentroYa(); } }), 6000);
}
avisarZona();
