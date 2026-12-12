/* Modo edición: arrastrar, cambiar tamaños, estilo de la hora y cambiar el fondo. */
"use strict";

const cEdicion = cfg.edicion || {};
let editando = false;
const espacioDock = () => cfg.espacioDock ?? 14;

/* ---------- Widgets del modo reloj ----------
   Sin mover nada van en columna. En cuanto se guarda un sitio, quedan sueltos. */
const widgetsReloj = [...document.querySelectorAll("#widgets section")];
// Tamaño normal y mínimo de cada uno, en % del alto de la pantalla.
const TAMANOS = {
  "w-calendario": { ancho: 27.2, alto: 27, minimo: [20, 20], ...cWidgets.tamanoCalendario },
  "w-bateria":    { ancho: 27.2, alto: 7.8, minimo: [14, 5], ...cWidgets.tamanoBateria },
  "w-musica":     { ancho: 27.2, alto: 15.3, minimo: [22, 10], ...cWidgets.tamanoMusica },
};

function tamanoWidget(id) {
  const t = TAMANOS[id];
  const p = diseno.widgets[id] || {};
  const escala = numero(p.escala, 0.5, 2.5, 1);   // así se guardaba antes
  return {
    ancho: numero(p.ancho ?? t.ancho * escala, t.minimo[0], 170, t.minimo[0]),
    alto: numero(p.alto ?? t.alto * escala, t.minimo[1], 95, t.minimo[1]),
  };
}

function colocarWidgets() {
  for (const w of widgetsReloj) {
    const p = diseno.widgets[w.id];
    const suelto = esObjeto(p);
    const t = tamanoWidget(w.id);
    const escala = suelto ? "" : " * var(--w-escala) * var(--w-ajuste)";
    w.classList.toggle("suelto", suelto);
    w.style.left = suelto ? `${numero(p.x, 0, 98, 2)}vw` : "";
    w.style.top = suelto ? `${numero(p.y, 0, 95, 8)}vh` : "";
    w.style.width = `calc(${t.ancho}vh${escala})`;
    w.style.height = `calc(${t.alto}vh${escala})`;
  }
  encajarWidgets();
}

// Apunta dónde está ahora cada widget, para poder moverlos por separado.
function soltarWidgets() {
  const visibles = widgetsReloj.filter((w) => w.offsetWidth);
  const sitios = visibles.map((w) => {
    let x = w.offsetLeft;
    let y = w.offsetTop;
    if (!w.classList.contains("suelto")) { x += $("widgets").offsetLeft; y += $("widgets").offsetTop; }
    const vh = innerHeight / 100;
    return { x: x / innerWidth * 100, y: y / vh, ancho: w.offsetWidth / vh, alto: w.offsetHeight / vh };
  });
  visibles.forEach((w, i) => { diseno.widgets[w.id] = sitios[i]; });
  colocarWidgets();
}

/* ---------- Widgets del tablero: buscar sitio ----------
   Al soltar uno encima de otros, los demás se recolocan moviéndose lo menos posible. */
const chocan = (a, b) => a.columna < b.columna + b.ancho && b.columna < a.columna + a.ancho
  && a.fila < b.fila + b.alto && b.fila < a.fila + a.alto;
// Solo las de una página: cada página tiene su cuadrícula.
const piezasVisibles = (pagina = 0) => Object.keys(PUESTOS).filter(seMuestra).map((n) => ({ n, ...puesto(n) })).filter((p) => (p.pagina || 0) === pagina);
function apuntarPiezas(piezas) {
  for (const { n, columna, fila, ancho, alto, pagina } of piezas) diseno.tablero[n] = { columna, fila, ancho, alto, ...(pagina ? { pagina } : {}) };
}

function acomodar(nombre, columna, fila, tamano) {
  const piezas = piezasVisibles(puesto(nombre).pagina || 0);
  const movida = { ...piezas.find((p) => p.n === nombre), ...tamano };
  const otras = piezas.filter((p) => p.n !== nombre).sort((a, b) => b.ancho * b.alto - a.ancho * a.alto);

  const sitiosDe = (p, c, f) => {
    const lista = [];
    for (let y = 1; y <= FILAS - p.alto + 1; y++) {
      for (let x = 1; x <= COLUMNAS - p.ancho + 1; x++) lista.push({ columna: x, fila: y, lejos: Math.hypot(x - c, y - f) });
    }
    return lista.sort((a, b) => a.lejos - b.lejos);
  };
  if ([movida, ...otras].reduce((s, p) => s + p.ancho * p.alto, 0) > COLUMNAS * FILAS) return false;
  for (const destino of sitiosDe(movida, columna, fila)) {
    if (destino.lejos > (tamano ? 0 : 2.5)) break;
    let mejor = null;
    let coste = Infinity;
    let pasos = 0;
    const probar = (i, puestas, suma) => {
      if (suma >= coste || ++pasos > 60000) return;
      if (i === otras.length) { mejor = puestas; coste = suma; return; }
      for (const s of sitiosDe(otras[i], otras[i].columna, otras[i].fila)) {
        if (suma + s.lejos >= coste) break;
        const p = { ...otras[i], columna: s.columna, fila: s.fila };
        if (!puestas.some((q) => chocan(p, q))) probar(i + 1, [...puestas, p], suma + s.lejos);
      }
    };
    probar(0, [{ ...movida, columna: destino.columna, fila: destino.fila }], 0);
    if (mejor) {
      apuntarPiezas(mejor);
      return Boolean(tamano) || mejor.some((p) => { const q = piezas.find((r) => r.n === p.n); return q.columna !== p.columna || q.fila !== p.fila; });
    }
  }
  return false;
}

// Cambia el tamaño de uno. Si no queda hueco, les quita casillas a los que tenga al lado.
function redimensionar(nombre, tamano) {
  const p = puesto(nombre);
  if (acomodar(nombre, p.columna, p.fila, tamano)) return true;
  const nueva = { n: nombre, columna: p.columna, fila: p.fila, pagina: p.pagina || 0, ...tamano };
  const cambiadas = [nueva];
  for (const q of piezasVisibles(p.pagina || 0)) {
    if (q.n === nombre || !chocan(nueva, q)) continue;
    const derecha = nueva.columna + nueva.ancho;
    const abajo = nueva.fila + nueva.alto;
    const trozos = [
      { ...q, columna: derecha, ancho: q.columna + q.ancho - derecha },
      { ...q, fila: abajo, alto: q.fila + q.alto - abajo },
      { ...q, ancho: nueva.columna - q.columna },
      { ...q, alto: nueva.fila - q.fila },
    ].filter((t) => t.ancho >= MINIMOS[q.n][0] && t.alto >= MINIMOS[q.n][1]);
    if (!trozos.length) return false;
    cambiadas.push(trozos.sort((a, b) => b.ancho * b.alto - a.ancho * a.alto)[0]);
  }
  apuntarPiezas(cambiadas);
  return true;
}

/* ---------- Arrastrar ----------
   Se usan los eventos de mouse de siempre: son los que Lively manda bien. */
let arrastre = null;   // { mover(dx, dy), soltar(dx, dy), x, y }
let presion = null;    // espera de "mantener presionado"

function empezarArrastre(e, acciones) {
  arrastre = { x: e.clientX, y: e.clientY, ...acciones };
  document.body.classList.add("arrastrando");
}
function terminarArrastre(e) {
  if (!arrastre) return;
  const a = arrastre;
  arrastre = null;
  document.body.classList.remove("arrastrando");
  if (a.soltar) a.soltar(e.clientX - a.x, e.clientY - a.y);
}

function cogerHora(e, tamano) {
  const h = hora();
  const caja = $("hora").getBoundingClientRect();
  const vw = innerWidth / 100;
  const vh = innerHeight / 100;
  empezarArrastre(e, {
    mover(dx, dy) {
      if (tamano) {
        // La esquina de arriba a la izquierda se queda quieta.
        const crece = entre(Math.max((caja.width + dx) / caja.width, (caja.height + dy) / caja.height), 0.05, 10);
        ponerTamanoHora(h.tamano * crece);
        diseno.hora.x = (caja.left + $("hora").offsetWidth / 2) / vw;
      } else {
        diseno.hora.x = h.x + dx / vw;
        diseno.hora.y = h.y + dy / vh;
      }
      limitarHora();
      pintarPronto();
    },
    soltar() { pintarColores(); pintarPanel(); },
  });
}

function ponerTamanoHora(t) {
  diseno.hora.tamano = entre(t, 10, 70);
  colocarHora();
  // Que no sea más ancha que la pantalla.
  const ancho = $("hora").offsetWidth;
  if (ancho > innerWidth * 0.96) { diseno.hora.tamano *= innerWidth * 0.96 / ancho; colocarHora(); }
}

function limitarHora() {
  const h = hora();
  const medio = $("hora").offsetWidth / innerWidth * 50;
  const fecha = cFecha.mostrar === false ? 1 : (cFecha.tamano || 2.7) * 1.1 + 3;
  diseno.hora.x = entre(h.x, Math.min(50, medio), Math.max(50, 100 - medio));
  diseno.hora.y = entre(h.y, fecha, Math.max(fecha, 100 - espacioDock() - h.tamano));
  colocarHora();
}

function cogerWidget(e, w, tamano) {
  const p = { ...diseno.widgets[w.id], ...tamanoWidget(w.id) };
  delete p.escala;
  const vh = innerHeight / 100;
  const [minAncho, minAlto] = TAMANOS[w.id].minimo;
  empezarArrastre(e, {
    mover(dx, dy) {
      const n = { ...p };
      if (tamano) {
        // La esquina de arriba a la izquierda se queda quieta. Ni fuera de la pantalla ni encima del dock.
        n.ancho = entre(p.ancho + dx / vh, minAncho, Math.max(minAncho, (99.5 - p.x) * innerWidth / innerHeight));
        n.alto = entre(p.alto + dy / vh, minAlto, Math.max(minAlto, 100 - espacioDock() - p.y));
      } else { n.x = p.x + dx / innerWidth * 100; n.y = p.y + dy / innerHeight * 100; }
      diseno.widgets[w.id] = n;
      colocarWidgets();
      n.x = entre(n.x, 0.5, 99.5 - w.offsetWidth / innerWidth * 100);
      n.y = entre(n.y, 1, Math.max(1, 100 - espacioDock() - w.offsetHeight / innerHeight * 100));
      colocarWidgets();
    },
    soltar: pintarColores,
  });
}

function cogerPieza(e, tarjeta, tamano) {
  const nombre = tarjeta.id.slice(2);
  const p = puesto(nombre);
  const rejilla = tarjeta.parentElement;   // la cuadrícula de su página
  const paso = () => {
    const css = getComputedStyle(rejilla);
    return parseFloat(css.gridTemplateColumns) + parseFloat(css.columnGap);
  };
  tarjeta.classList.add("cogida");
  if (tamano) {
    // Mientras se arrastra crece libre; al soltar se ajusta a las casillas.
    const w = tarjeta.offsetWidth;
    const h = tarjeta.offsetHeight;
    const hueco = parseFloat(getComputedStyle(rejilla).columnGap);
    const minimo = MINIMOS[nombre];
    const medida = (n) => n * paso() - hueco;
    const maxAncho = COLUMNAS - p.columna + 1;
    const maxAlto = FILAS - p.fila + 1;
    empezarArrastre(e, {
      mover(dx, dy) {
        tarjeta.style.width = `${entre(w + dx, medida(minimo[0]), medida(maxAncho))}px`;
        tarjeta.style.height = `${entre(h + dy, medida(minimo[1]), medida(maxAlto))}px`;
      },
      soltar(dx, dy) {
        tarjeta.classList.remove("cogida");
        tarjeta.style.width = tarjeta.style.height = "";
        const ancho = entre(Math.round((w + dx + hueco) / paso()), minimo[0], maxAncho);
        const alto = entre(Math.round((h + dy + hueco) / paso()), minimo[1], maxAlto);
        if (ancho === p.ancho && alto === p.alto) return;
        if (redimensionar(nombre, { ancho, alto })) colocarTablero();
        else avisar("No cabe: el widget de al lado ya está en su tamaño mínimo. Prueba más pequeño o mueve alguno.", 4);
      },
    });
    return;
  }
  empezarArrastre(e, {
    mover(dx, dy) {
      tarjeta.style.translate = `${dx}px ${dy}px`;
      // Llevado al borde de la pantalla: a la página de al lado (la Biblioteca no tiene widgets)
      vigilarBorde(arrastre.x + dx, (lado) => {
        const destino = paginaActual + lado;
        if (destino < 0 || destino > MAX_PAGINAS || (destino === totalPaginas() - 1 && destino > paginasExtra() + 1)) return;
        const extraAntes = diseno.paginas;
        if (destino > paginasExtra()) diseno.paginas = destino;
        if (!mudarWidget(nombre, destino)) { diseno.paginas = extraAntes; avisar("No cabe en esa página.", 3); return; }
        tarjeta.classList.remove("cogida");
        tarjeta.style.translate = "";
        if (arrastre) arrastre.soltar = null;
        terminarArrastre({ clientX: 0, clientY: 0 });
        colocarTablero();
        irPagina(destino);
      });
    },
    soltar(dx, dy) {
      olvidarBorde();
      tarjeta.classList.remove("cogida");
      tarjeta.style.translate = "";
      const c = Math.round(dx / paso());
      const f = Math.round(dy / paso());
      if (!c && !f) return;
      const columna = entre(p.columna + c, 1, COLUMNAS - p.ancho + 1);
      const fila = entre(p.fila + f, 1, FILAS - p.alto + 1);
      if (acomodar(nombre, columna, fila)) colocarTablero();
      else avisar("Ahí no cabe. Prueba en otro sitio.", 3);
    },
  });
}

// Qué se puede arrastrar en el punto del mouse.
const DE_EDICION = "#ed-barra, #ed-panel, #galeria, #agregar, #boton-modo, #boton-editar, #boton-centro, #centro, #t-puntos, .bib-carpeta-abierta, #biblioteca";
function coger(e) {
  const tamano = Boolean(e.target.closest(".tirador"));
  const w = e.target.closest("#widgets section");
  const t = e.target.closest(".t-grid > section, .t-grid > #t-iconos");
  const app = e.target.closest("#t-iconos button");
  const appPagina = e.target.closest(".t-apps > button");
  if (e.target.closest("#monton")) return cogerMonton(e, Boolean(e.target.closest(".mo-tirador")));
  if (app) return cogerIcono(e, app);
  if (appPagina) return cogerAppPagina(e, appPagina);
  if (t) return cogerPieza(e, t, tamano);
  if (w) return cogerWidget(e, w, tamano);
  if (e.target.closest("#reloj, #marco-hora")) return cogerHora(e, tamano);
}

addEventListener("mousedown", (e) => {
  if (e.button !== 0) return;
  terminarArrastre(e);   // por si se perdió el aviso de soltar
  clearTimeout(presion && presion.espera);
  presion = null;
  if (e.target.closest(DE_EDICION)) return;
  if (editando) { e.preventDefault(); coger(e); return; }
  if (e.target.closest("#mus-barra")) return;   // se está adelantando la canción
  if (cEdicion.mantenerPresionado === false || !e.target.closest("#reloj, #widgets section, .t-grid > *")) return;
  presion = { x: e.clientX, y: e.clientY, t: performance.now() };
}, true);

addEventListener("mousemove", (e) => {
  if (presion && Math.hypot(e.clientX - presion.x, e.clientY - presion.y) > 8) { clearTimeout(presion.espera); presion = null; }
  if (arrastre) { arrastre.movido = true; arrastre.mover(e.clientX - arrastre.x, e.clientY - arrastre.y); }
}, true);

addEventListener("mouseup", (e) => {
  const p = presion;
  presion = null;
  if (p && !editando && Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 8) {
    const dura = performance.now() - p.t;
    if (dura >= 650 && dura <= 2500) { entrarEdicion(); return; }
  }
  // Al tocar la pantalla, Lively a veces manda el "apretar" donde estaba antes el puntero y el
  // "soltar" donde está el dedo, sin nada en medio: eso no es arrastrar, no se mueve nada.
  if (arrastre && !arrastre.movido && Math.hypot(e.clientX - arrastre.x, e.clientY - arrastre.y) > 25) e = { clientX: arrastre.x, clientY: arrastre.y };
  terminarArrastre(e);
}, true);

// Editando, un clic en un widget no abre apps ni cambia nada.
addEventListener("click", (e) => {
  if (editando && !e.target.closest(DE_EDICION)) { e.stopPropagation(); e.preventDefault(); }
}, true);

let cuadro = 0;
function pintarPronto() {
  if (!cuadro) cuadro = requestAnimationFrame(() => { cuadro = 0; pintarColores(); });
}

/* ---------- Entrar, guardar y restablecer ---------- */
function entrarEdicion() {
  if (editando) return;
  editando = true;
  if (!enTablero()) soltarWidgets();
  document.body.classList.add("editando");
  $("ed-barra").hidden = false;
  pintarPanel();
  pintarMonton();
  pintarPaginasTablero();
}

async function salirEdicion() {
  editando = false;
  document.body.classList.remove("editando");
  $("ed-barra").hidden = true;
  $("ed-panel").hidden = true;
  cancelarRestablecer();
  cerrarGaleria();
  cerrarAgregar();
  pintarMonton();
  limpiarPaginas();
  pintarPaginasTablero();
  const conApps = await guardarApps();
  if (await guardar("diseno", diseno) && conApps) avisar("Guardado.", 2);
  else avisar(`No se pudo guardar: se perderá al reiniciar. Para guardarlo, ${SIN_AYUDANTE} Luego entra otra vez con el lápiz y pulsa Listo.`, 12);
}

// Vuelve a lo que dice config.js, solo en el modo que se está viendo. La foto no cambia.
function restablecer() {
  if (enTablero()) { diseno.tablero = {}; delete diseno.paginas; paginaActual = 0; restablecerApps(); }
  else { diseno.hora = {}; diseno.widgets = {}; delete diseno.monton; colocarMonton(); }
  delete diseno.fotos[claveFoto()];
  colocarTablero();
  colocarWidgets();
  if (!enTablero()) soltarWidgets();
  ajustarHora();
  ponerFondo().then(pintarPanel);
}

let esperaRestablecer;
function cancelarRestablecer() {
  clearTimeout(esperaRestablecer);
  esperaRestablecer = 0;
  $("ed-restablecer").textContent = "Restablecer";
}
$("ed-restablecer").addEventListener("click", () => {
  if (esperaRestablecer) { cancelarRestablecer(); restablecer(); return; }
  $("ed-restablecer").textContent = "¿Seguro? Clic otra vez";
  esperaRestablecer = setTimeout(cancelarRestablecer, 4000);
});
$("ed-listo").addEventListener("click", salirEdicion);
$("ed-estilo").addEventListener("click", () => { $("ed-panel").hidden = !$("ed-panel").hidden; pintarPanel(); });
$("ed-fondo").addEventListener("click", () => abrirGaleria("fondo"));
$("ed-cerrar").addEventListener("click", () => { $("ed-panel").hidden = true; });
$("boton-editar").addEventListener("click", entrarEdicion);
$("boton-editar").hidden = cEdicion.boton === false;
$("boton-editar").className = cBoton.esquina || "arriba-derecha";

/* ---------- Panel de estilo ---------- */
const COLORES = ["#ffffff", "#15191d", "#ffd60a", "#ff9f0a", "#ff453a", "#ff6fae", "#bf7bff", "#4da3ff", "#5ed6e6", "#4cd471"];
let colorPropio = false;   // se ven los deslizadores del color personalizado

function opcion(texto, activa, alPulsar, clase = "") {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = texto;
  b.className = `${clase}${activa ? " activa" : ""}`;
  b.addEventListener("click", alPulsar);
  return b;
}

// Deslizador propio: el del navegador no siempre funciona con el mouse de Lively.
function deslizador(id, min, max, valor, alMover, pista) {
  const d = $(id);
  const poner = (v) => { d.firstElementChild.style.left = `${(v - min) / (max - min) * 100}%`; };
  if (pista) d.style.background = pista;
  poner(entre(valor, min, max));
  d.onmousedown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const caja = d.getBoundingClientRect();
    const usar = (x) => {
      const v = min + entre((x - caja.left) / caja.width, 0, 1) * (max - min);
      poner(v);
      alMover(v);
    };
    empezarArrastre(e, { mover: (dx) => usar(e.clientX + dx), soltar() { pintarColores(); pintarPanel(); } });
    usar(e.clientX);
  };
}

function elegirColor(c) {
  cambiarAjusteFoto("color", c);
  pintarColores();
}

async function elegirFuente(f) {
  // Cada fuente tiene un ancho distinto: se conserva el ancho que tenía la hora.
  const antes = $("hora").offsetWidth;
  diseno.hora.fuente = f;
  await ajustarHora();
  if (hora().fuente !== f) return;
  ponerTamanoHora(hora().tamano * antes / $("hora").offsetWidth);
  limitarHora();
  pintarColores();
  pintarPanel();
}

function pintarPanel() {
  if (!editando || $("ed-panel").hidden) return;
  const h = hora();
  $("ed-solo-reloj").hidden = enTablero();

  $("ed-estilos").replaceChildren(...Object.entries(ESTILOS).map(([id, nombre]) =>
    opcion(nombre, h.estilo === id, () => { diseno.hora.estilo = id; pintarColores(); pintarPanel(); })));

  $("ed-vidrio").hidden = h.estilo !== "vidrio";
  deslizador("ed-intensidad", 0, 1, h.vidrio, (v) => { diseno.hora.vidrio = Math.round(v * 100) / 100; pintarPronto(); });
  $("ed-deformar").replaceChildren(...[[true, "Activado"], [false, "Desactivado"]].map(([valor, nombre]) =>
    opcion(nombre, h.deformar === valor, () => { diseno.hora.deformar = valor; pintarColores(); pintarPanel(); })));

  const color = ajusteFoto("color") || cReloj.color;
  const esAuto = !esColor(color);
  const delLista = COLORES.includes(color);
  const botones = [opcion("Auto", esAuto && !colorPropio, () => { colorPropio = false; elegirColor("auto"); pintarPanel(); }, "auto")];
  for (const c of COLORES) {
    const b = opcion("", !colorPropio && color === c, () => { colorPropio = false; elegirColor(c); pintarPanel(); }, "color");
    b.style.background = c;
    b.title = c;
    botones.push(b);
  }
  const propio = colorPropio || (!esAuto && !delLista);
  const b = opcion("+", propio, () => { colorPropio = true; pintarPanel(); }, "color propio");
  b.title = "Color personalizado";
  botones.push(b);
  $("ed-colores").replaceChildren(...botones);

  $("ed-propio").hidden = !propio;
  if (propio) {
    // Desde gris o negro no se vería ningún tono: se empieza con un color vivo.
    let [t, s, l] = !esAuto && !delLista ? aHsl(color) : [205, 85, 62];
    if (esAuto || delLista) elegirColor(deHsl(t, s, l));
    const aplicar = () => {
      elegirColor(deHsl(t, s, l));
      $("ed-sat").style.background = `linear-gradient(90deg, ${deHsl(t, 0, l)}, ${deHsl(t, 100, l)})`;
      $("ed-luz").style.background = `linear-gradient(90deg, #000, ${deHsl(t, s, 50)}, #fff)`;
    };
    deslizador("ed-tono", 0, 359, t, (v) => { t = v; aplicar(); },
      "linear-gradient(90deg, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)");
    deslizador("ed-sat", 5, 100, s, (v) => { s = v; aplicar(); });
    deslizador("ed-luz", 8, 94, l, (v) => { l = v; aplicar(); });
    aplicar();
  }

  $("ed-fuentes").replaceChildren(...Object.entries(FUENTES).map(([id, nombre]) => {
    const f = opcion("", h.fuente === id, () => elegirFuente(id), "fuente");
    const numeros = pieza("", "12");
    numeros.style.fontFamily = `"${id}"`;
    f.append(numeros, pieza("nombre", nombre));
    return f;
  }));
  deslizador("ed-grosor", 200, 900, h.grosor, (v) => { diseno.hora.grosor = Math.round(v / 50) * 50; ajustarHora(); });
  deslizador("ed-tamano", 10, 70, h.tamano, (v) => { ponerTamanoHora(v); limitarHora(); pintarPronto(); });

  const { opciones, usa } = profundidad();
  const nombres = { objeto: "Objeto", paisaje: "Paisaje" };
  const elegir = (v) => () => { cambiarAjusteFoto("profundidad", v); ponerFondo().then(pintarPanel); };
  $("ed-profundidad").replaceChildren(
    ...opciones.map((o) => opcion(opciones.length === 1 ? "Activado" : nombres[o], usa === o, elegir(o))),
    opcion("Desactivado", usa === "no", elegir("no")));

  const letras = ajusteFoto("letras") || "auto";
  $("ed-letras").replaceChildren(...[["auto", "Automático"], ["blancas", "Blancas"], ["negras", "Negras"]].map(([id, nombre]) =>
    opcion(nombre, letras === id, () => { cambiarAjusteFoto("letras", id); pintarColores(); pintarPanel(); })));
}

/* ---------- Elegir fondo ---------- */
let esperaRecorte;

// Pide la lista de fondos. Si hay fotos nuevas, el ayudante empieza a recortarlas.
async function pedirFondos() {
  const r = await fetch(AYUDANTE + "fondos", { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(r.status);
  return r.json();
}

function notaRecortes(lista) {
  if (!lista.pendientes) return "";
  return lista.recortando
    ? `Preparando el recorte de ${lista.pendientes} ${lista.pendientes === 1 ? "foto nueva" : "fotos nuevas"} (menos de un minuto cada una). Ya puedes elegirlas.`
    : lista.motivo ? "Tus fondos nuevos se verán sin efecto de profundidad hasta que lo prepares en Ajustes > Profundidad (se hace una sola vez)."
    : "No pude crear el recorte de las fotos nuevas: se verán sin efecto de profundidad.";
}

async function elegirFondo(nombre) {
  diseno.fondo = nombre;
  colorPropio = false;
  await leerIndice();
  await ponerFondo();
  pintarPanel();
  vigilarRecorte();
}

// Cuando termina el recorte de la foto que se está viendo, lo pone.
async function vigilarRecorte() {
  clearTimeout(esperaRecorte);
  let lista;
  try { lista = await pedirFondos(); } catch (e) { return; }
  const nombre = diseno.fondo;
  const tenia = (indiceRecortes[nombre] || {}).huella;
  await leerIndice();
  if (nombre && (indiceRecortes[nombre] || {}).huella !== tenia) { await ponerFondo(); pintarPanel(); }
  if (!$("galeria").hidden && galeriaPara === "fondo") {
    $("gal-nota").textContent = notaRecortes(lista);
    $("gal-nota").hidden = !lista.pendientes;
  }
  if (lista.recortando) esperaRecorte = setTimeout(vigilarRecorte, 4000);
}

/* ---------- Lo que pide el icono de la bandeja (junto al reloj de Windows) ---------- */
function atenderPedido(que) {
  if (que === "recargar") location.reload();
  else if (que === "ajustes" && typeof abrirAjustes === "function") abrirAjustes();
  else if (que === "fotos") avisar("Fotos agregadas. Haz clic en un widget de foto para elegirlas.", 6);
  else if (que === "actualizacion" && typeof revisarActualizacion === "function") revisarActualizacion();
}

/* ---------- Arranque ---------- */
async function iniciar() {
  await Promise.all([leerGuardado(), leerIndice()]);
  ponerDiseno(guardado.diseno);
  cargarApps();
  ajustarHora();
  colocarTablero();
  ponerModo(["reloj", "widgets"].includes(cfg.modoInicial) ? cfg.modoInicial : guardado.modo);
  colocarWidgets();
  ponerFoto("fotoGrande");
  ponerFoto("fotoMediana");
  ponerFondo();
}
arrancar();
iniciar();
