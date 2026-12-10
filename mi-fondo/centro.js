/* Centro de control, como el del iPhone: se abre con el botón pequeño de arriba.
   Todo lo hace el ayudante (centro.ps1), que solo sabe hacer estas acciones.
   Mientras está cerrado no pregunta nada ni gasta batería. */
"use strict";

const cCentro = cfg.centro || {};
const ICONO = {
  avion: '<path class="r" d="M21 15.5v-1.8l-7.6-4.9V3.9a1.4 1.4 0 0 0-2.8 0v4.9L3 13.7v1.8l7.6-2.3v5.1l-2 1.5V21l3.4-1 3.4 1v-1.2l-2-1.5v-5.1Z"/>',
  wifi: '<path d="M2.8 9.3a13 13 0 0 1 18.4 0M5.9 12.5a8.6 8.6 0 0 1 12.2 0M9 15.6a4.2 4.2 0 0 1 6 0"/><circle class="r" cx="12" cy="19" r="1.6"/>',
  bluetooth: '<path d="M7 7.5l10 9-5 4.5V3l5 4.5-10 9"/>',
  zona: '<circle class="r" cx="12" cy="12.5" r="2"/><path d="M8.6 16a4.8 4.8 0 0 1 0-7M15.4 9a4.8 4.8 0 0 1 0 7M5.7 18.9a9 9 0 0 1 0-12.8M18.3 6.1a9 9 0 0 1 0 12.8"/>',
  sol: '<circle cx="12" cy="12" r="3.6"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
  volumen: '<path class="r" d="M3.5 9.2h3.8L12 5.3v13.4l-4.7-3.9H3.5Z"/><path d="M15.4 9.2a4 4 0 0 1 0 5.6M18 6.6a7.6 7.6 0 0 1 0 10.8"/>',
  silencio: '<path class="r" d="M3.5 9.2h3.8L12 5.3v13.4l-4.7-3.9H3.5Z"/><path d="M15.5 9.5l5 5M20.5 9.5l-5 5"/>',
  luna: '<path class="r" d="M19.5 15.2A8 8 0 0 1 8.8 4.5a8 8 0 1 0 10.7 10.7Z"/>',
  calculadora: '<rect x="5" y="2.8" width="14" height="18.4" rx="2.6"/><path d="M8.4 7h7.2"/><circle class="r" cx="9" cy="11.6" r="1"/><circle class="r" cx="12" cy="11.6" r="1"/><circle class="r" cx="15" cy="11.6" r="1"/><circle class="r" cx="9" cy="15" r="1"/><circle class="r" cx="12" cy="15" r="1"/><circle class="r" cx="15" cy="15" r="1"/><circle class="r" cx="9" cy="18.2" r="1"/><circle class="r" cx="12" cy="18.2" r="1"/><circle class="r" cx="15" cy="18.2" r="1"/>',
  camara: '<path d="M3.5 8.2a1.5 1.5 0 0 1 1.5-1.5h2.6l1.7-2.2h5.4l1.7 2.2H19a1.5 1.5 0 0 1 1.5 1.5v9.6a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5Z"/><circle cx="12" cy="12.8" r="3.6"/>',
  reloj: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7v5.2l3.4 2"/>',
  ahorro: '<rect x="2.8" y="7.5" width="15.8" height="9" rx="2.2"/><path d="M21 10.6v2.8"/><path class="r" d="M11.6 8.8l-3.8 4.4h2.9l-.9 2.6 3.8-4.4h-2.9Z"/>',
  proyectar: '<rect x="2.8" y="4" width="18.4" height="12.2" rx="1.6"/><path d="M8.5 20.2h7M12 16.2v4"/>',
  recortar: '<path d="M4 8.5V5.5A1.5 1.5 0 0 1 5.5 4h3M15.5 4h3A1.5 1.5 0 0 1 20 5.5v3M20 15.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3"/><circle class="r" cx="12" cy="12" r="3"/>',
  energia: '<path d="M12 3.2v8.3M7.3 6.4a7.4 7.4 0 1 0 9.4 0"/>',
  lapiz: '<path d="M4.5 19.5l1-4.2L15.6 5.2a2 2 0 0 1 2.8 0l.4.4a2 2 0 0 1 0 2.8L8.7 18.5Z"/>',
  anterior: '<path class="r" d="M11.5 12l8-5.5v11ZM3 12l8-5.5v11Z"/>',
  play: '<path class="r" d="M7 4.5l13 7.5-13 7.5Z"/>',
  pausa: '<path class="r" d="M6.5 4.5h3.8v15H6.5ZM13.7 4.5h3.8v15h-3.7Z"/>',
  siguiente: '<path class="r" d="M12.5 12l-8 5.5v-11ZM21 12l-8 5.5v-11Z"/>',
  nota: '<path class="r" d="M20 3v13.2a3.2 3.2 0 1 1-2-3V7.5L10 9.2v9a3.2 3.2 0 1 1-2-3V5.6Z"/>',
};
const svg = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONO[n]}</svg>`;

// Cada cosa que puede ir en el centro: tamaño en casillas (ancho x alto).
const PIEZAS = {
  conexiones:  { nombre: "Conexiones", ancho: 2, alto: 2 },
  musica:      { nombre: "Música", ancho: 2, alto: 2 },
  brillo:      { nombre: "Brillo", ancho: 1, alto: 2 },
  volumen:     { nombre: "Volumen", ancho: 1, alto: 2 },
  enfoque:     { nombre: "No molestar", ancho: 2, alto: 1 },
  calculadora: { nombre: "Calculadora", ancho: 1, alto: 1 },
  camara:      { nombre: "Cámara", ancho: 1, alto: 1 },
  reloj:       { nombre: "Reloj y temporizador", ancho: 1, alto: 1 },
  ahorro:      { nombre: "Ahorro de batería", ancho: 1, alto: 1 },
  proyectar:   { nombre: "Proyectar (Win+P)", ancho: 1, alto: 1 },
  recortar:    { nombre: "Recortar o grabar pantalla", ancho: 1, alto: 1 },
};
const ORDEN_NORMAL = Object.keys(PIEZAS);
let ordenCentro = (Array.isArray(cCentro.botones) ? cCentro.botones : ORDEN_NORMAL).filter((k) => PIEZAS[k]);
let estadoCentro = {};
let consultaCentro;
let editandoCentro = false;

const CONEXIONES = [
  ["avion", "Modo avión"], ["wifi", "Wi-Fi"], ["bluetooth", "Bluetooth"], ["zona", "Compartir internet"],
];

function htmlPieza(k) {
  const n = PIEZAS[k].nombre;
  switch (k) {
    case "conexiones":
      return CONEXIONES.map(([c, t]) => `<button class="cc-redondo" data-conexion="${c}" title="${t}" aria-label="${t}">${svg(c)}</button>`).join("");
    case "musica":
      return `<div class="cc-mus-arriba"><div class="cc-mus-portada">${svg("nota")}</div>
        <div class="cc-mus-textos"><b></b><span></span></div></div>
        <div class="cc-mus-botones"><button data-orden="anterior" aria-label="Anterior">${svg("anterior")}</button>
        <button data-orden="pausa" aria-label="Reproducir o pausar">${svg("play")}</button>
        <button data-orden="siguiente" aria-label="Siguiente">${svg("siguiente")}</button></div>`;
    case "brillo":
    case "volumen":
      return `<div class="cc-barra" data-barra="${k}" title="${n}"><i></i></div>
        <button class="cc-barra-icono" ${k === "volumen" ? 'title="Silenciar" aria-label="Silenciar"' : 'tabindex="-1" aria-hidden="true"'}>${svg(k === "brillo" ? "sol" : "volumen")}</button>`;
    case "enfoque":
      return `<button class="cc-ancho" data-conexion="noMolestar" title="${n}">${svg("luna")}<span><b>${n}</b><small></small></span></button>`;
    default:
      return `<button class="cc-redondo cc-solo" data-abrir="${k}" title="${n}" aria-label="${n}">${svg(k)}</button>`;
  }
}

function crearCentro() {
  const boton = document.createElement("button");
  boton.id = "boton-centro";
  boton.type = "button";
  boton.title = "Centro de control";
  boton.setAttribute("aria-label", "Centro de control");
  boton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7.5h9M17 7.5h3M4 16.5h3M11 16.5h9"/><circle cx="15" cy="7.5" r="2.2"/><circle cx="9" cy="16.5" r="2.2"/></svg>';
  document.body.append(boton);

  const velo = document.createElement("div");
  velo.id = "centro";
  velo.hidden = true;
  velo.innerHTML = `<div id="cc-panel" role="dialog" aria-label="Centro de control">
      <div id="cc-cabecera"><span id="cc-red"></span>
        <button id="cc-editar" class="cc-mini" title="Elegir y ordenar botones" aria-label="Elegir y ordenar botones">${svg("lapiz")}</button>
        <button id="cc-energia" class="cc-mini" title="Apagar, reiniciar o suspender" aria-label="Apagar, reiniciar o suspender">${svg("energia")}</button></div>
      <div id="cc-rejilla"></div>
      <div id="cc-ocultos" hidden><p>Pulsa + para añadir. Arrastra los botones para cambiarlos de sitio.</p><div></div></div>
      <div id="cc-menu-energia" hidden>
        <button data-energia="suspender">Suspender</button>
        <button data-energia="reiniciar">Reiniciar</button>
        <button data-energia="apagar">Apagar</button></div>
      <div id="cc-confirmar" hidden><p></p><div><button id="cc-no">Cancelar</button><button id="cc-si"></button></div></div>
    </div>`;
  document.body.append(velo);

  boton.className = cBoton.esquina || "arriba-derecha";
  boton.hidden = cCentro.mostrar === false;
  boton.addEventListener("click", () => (velo.hidden ? abrirCentro() : cerrarCentro()));
  velo.addEventListener("mousedown", (e) => { if (e.target === velo) cerrarCentro(); });
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || velo.hidden) return;
    if (!$("cc-confirmar").hidden) { $("cc-confirmar").hidden = true; return; }
    cerrarCentro();
  });
  pintarRejilla();
  conectarCentro();
}

function pintarRejilla() {
  const rejilla = $("cc-rejilla");
  rejilla.innerHTML = "";
  for (const k of ordenCentro) {
    const div = document.createElement("div");
    div.className = `cc-pieza cc-${k}`;
    div.dataset.pieza = k;
    div.style.gridColumn = `span ${PIEZAS[k].ancho}`;
    div.style.gridRow = `span ${PIEZAS[k].alto}`;
    div.innerHTML = htmlPieza(k) + '<button class="cc-quitar" title="Quitar" aria-label="Quitar">−</button>';
    rejilla.append(div);
  }
  const ocultos = $("cc-ocultos").lastElementChild;
  ocultos.innerHTML = "";
  for (const k of ORDEN_NORMAL.filter((k) => !ordenCentro.includes(k))) {
    const b = document.createElement("button");
    b.dataset.poner = k;
    b.textContent = "+ " + PIEZAS[k].nombre;
    ocultos.append(b);
  }
  $("cc-ocultos").hidden = !editandoCentro;
  if (!$("centro").hidden) { pintarEstado(); pintarMusicaCentro(); }
}

/* ---------- Abrir y cerrar ---------- */
function abrirCentro() {
  const velo = $("centro");
  velo.hidden = false;
  $("cc-menu-energia").hidden = $("cc-confirmar").hidden = true;
  requestAnimationFrame(() => requestAnimationFrame(() => velo.classList.add("abierto")));
  pintarMusicaCentro();
  preguntarCentro();
}
function cerrarCentro() {
  const velo = $("centro");
  clearTimeout(consultaCentro);
  if (editandoCentro) alternarEdicionCentro();
  velo.classList.remove("abierto");
  setTimeout(() => { if (!velo.classList.contains("abierto")) velo.hidden = true; }, 260);
}

// Mientras está abierto, mira el estado real cada 2 s (por si se cambia desde Windows).
async function preguntarCentro() {
  clearTimeout(consultaCentro);
  if ($("centro").hidden) return;
  try {
    const r = await fetch(AYUDANTE + "centro", { signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(r.status);
    estadoCentro = await r.json();
    estadoCentro.sinAyudante = false;
  } catch (e) { estadoCentro = { sinAyudante: true }; }
  pintarEstado();
  if (!$("centro").hidden) consultaCentro = setTimeout(preguntarCentro, 2000);
}

function pintarEstado() {
  const e = estadoCentro;
  $("cc-panel").classList.toggle("sin-ayudante", Boolean(e.sinAyudante));
  $("cc-red").textContent = e.sinAyudante ? "Mi fondo no está abierto" : e.avion ? "Modo avión" : e.red || (e.wifi ? "Wi-Fi sin conectar" : "");
  for (const b of document.querySelectorAll("[data-conexion]")) {
    const v = e[b.dataset.conexion];
    b.classList.toggle("activo", v === true);
    b.classList.toggle("no-hay", v === null || v === undefined);
  }
  for (const k of ["brillo", "volumen"]) {
    const barra = document.querySelector(`[data-barra="${k}"]`);
    if (!barra || barra.classList.contains("moviendo")) continue;
    const v = e[k];
    barra.classList.toggle("no-hay", typeof v !== "number");
    barra.firstElementChild.style.height = `${typeof v === "number" ? v : 0}%`;
  }
  const luna = document.querySelector('[data-conexion="noMolestar"] small');
  if (luna) luna.textContent = e.noMolestar === true ? "Activado" : e.noMolestar === false ? "Desactivado" : "Abre la configuración de Windows";
  const icono = document.querySelector(".cc-volumen .cc-barra-icono");
  if (icono) {
    icono.innerHTML = svg(e.silencio ? "silencio" : "volumen");
    icono.classList.toggle("activo", e.silencio === true);
    icono.title = e.silencio ? "Quitar silencio" : "Silenciar";
  }
  const ahorro = document.querySelector('[data-abrir="ahorro"]');
  if (ahorro) {
    ahorro.classList.toggle("activo", e.ahorro === "On");
    ahorro.title = e.bateria === false ? "Ahorro de batería (esta computadora no tiene batería)"
      : e.ahorro === "Disabled" ? "Ahorro de batería (no se usa mientras está enchufada)"
      : `Ahorro de batería: ${e.ahorro === "On" ? "activado" : "desactivado"}. Abre el panel de Windows.`;
  }
}

function pintarMusicaCentro() {
  const pieza = document.querySelector(".cc-musica");
  if (!pieza) return;
  const c = window.cancionActual;
  pieza.querySelector(".cc-mus-textos b").textContent = (c && c.Title) || cMusica.sinMusica || "Nada sonando";
  pieza.querySelector(".cc-mus-textos span").textContent = (c && c.Artist) || "";
  const portada = pieza.querySelector(".cc-mus-portada");
  portada.style.backgroundImage = c && c.Thumbnail ? `url("data:image/png;base64,${c.Thumbnail}")` : "";
  portada.classList.toggle("con-foto", Boolean(c && c.Thumbnail));
  pieza.querySelector('[data-orden="pausa"]').innerHTML = svg(pista.sonando ? "pausa" : "play");
}

/* ---------- Mandar órdenes ---------- */
const QUE_ABRE = {
  wifi: "la configuración de Wi-Fi", bluetooth: "la configuración de Bluetooth", avion: "la configuración del modo avión",
  zona: "la configuración de Zona con cobertura inalámbrica", noMolestar: "la configuración de No molestar",
};
async function mandarCentro(accion, valor, extra) {
  try {
    const r = await fetch(AYUDANTE + "centro", {
      method: "POST", body: JSON.stringify({ accion, valor, ...extra }), signal: AbortSignal.timeout(20000),
    });
    if (r.status === 202) avisar(`Windows no deja cambiarlo desde aquí: se abrió ${QUE_ABRE[accion] || "el panel de Windows"}.`, 6);
    else if (r.status === 404) avisar(accion === "brillo" ? "El brillo de esta pantalla no se puede cambiar desde Windows (pasa con monitores externos)." : "Esta computadora no tiene eso.", 6);
    else if (!r.ok) throw new Error(r.status);
    return r.ok;
  } catch (e) {
    avisar(`No se pudo. Para usar el centro de control, ${SIN_AYUDANTE}`, 8);
    return false;
  }
}

function conectarCentro() {
  const panel = $("cc-panel");
  panel.addEventListener("click", async (ev) => {
    const b = ev.target.closest("button");
    if (!b || editandoCentro && !b.closest("#cc-cabecera, #cc-ocultos, .cc-quitar")) return;
    if (b.classList.contains("cc-quitar")) {
      ordenCentro = ordenCentro.filter((k) => k !== b.parentElement.dataset.pieza);
      pintarRejilla(); return;
    }
    if (b.dataset.poner) { ordenCentro.push(b.dataset.poner); pintarRejilla(); return; }
    if (b.id === "cc-editar") { alternarEdicionCentro(); return; }
    if (b.id === "cc-energia") { $("cc-menu-energia").hidden = !$("cc-menu-energia").hidden; return; }
    if (b.dataset.energia) { $("cc-menu-energia").hidden = true; confirmarEnergia(b.dataset.energia); return; }
    if (b.id === "cc-no") { $("cc-confirmar").hidden = true; return; }
    if (b.dataset.conexion) {
      const c = b.dataset.conexion;
      if (estadoCentro[c] === null || estadoCentro[c] === undefined) {
        if (estadoCentro.sinAyudante) { avisar(`Para usar el centro de control, ${SIN_AYUDANTE}`, 8); return; }
      }
      const nuevo = estadoCentro[c] !== true;
      b.classList.toggle("activo", nuevo);                     // se ve al momento; luego se confirma
      if (await mandarCentro(c, nuevo)) estadoCentro[c] = nuevo;
      pintarEstado();
      setTimeout(preguntarCentro, 1500);
      return;
    }
    if (b.dataset.abrir) {
      const que = b.dataset.abrir;
      if (que !== "enfoque" && que !== "ahorro") cerrarCentro();   // se abre una app: el centro estorba
      await mandarCentro("abrir", que);
      return;
    }
    if (b.dataset.orden) {
      if (!await pedirAlAyudante(b.dataset.orden, "POST")) avisar(`Para usar los botones, ${SIN_AYUDANTE}`, 8);
      setTimeout(pintarMusicaCentro, 300);
      setTimeout(consultarEstado, 800);
      return;
    }
    if (b.classList.contains("cc-barra-icono") && b.closest(".cc-volumen")) {
      const nuevo = estadoCentro.silencio !== true;
      if (await mandarCentro("silencio", nuevo)) { estadoCentro.silencio = nuevo; pintarEstado(); }
    }
  });
  panel.addEventListener("mousedown", (ev) => {
    if (editandoCentro) { cogerPiezaCentro(ev); return; }
    const barra = ev.target.closest(".cc-barra");
    if (barra && ev.button === 0) moverBarra(ev, barra);
  });
  // La rueda del mouse también sube y baja el brillo y el volumen.
  panel.addEventListener("wheel", (ev) => {
    const pieza = ev.target.closest(".cc-brillo, .cc-volumen");
    const k = pieza && pieza.dataset.pieza;
    if (!k || typeof estadoCentro[k] !== "number") return;
    ev.preventDefault();
    estadoCentro[k] = Math.max(0, Math.min(100, estadoCentro[k] + (ev.deltaY < 0 ? 5 : -5)));
    pintarEstado();
    clearTimeout(moverBarra.rueda);
    moverBarra.rueda = setTimeout(() => mandarCentro(k, estadoCentro[k]), 150);
  }, { passive: false });
  $("cc-si").addEventListener("click", () => {
    const que = $("cc-si").dataset.energia;
    $("cc-confirmar").hidden = true;
    cerrarCentro();
    mandarCentro("energia", que, { confirmo: "si" });
  });
}

// Arrastrar una barra: se manda el valor cada 150 ms y al soltar.
function moverBarra(ev, barra) {
  const k = barra.dataset.barra;
  if (typeof estadoCentro[k] !== "number") {
    if (!estadoCentro.sinAyudante) mandarCentro("abrir", k === "brillo" ? "pantalla" : "sonido");
    return;
  }
  ev.preventDefault();
  barra.classList.add("moviendo");
  let ultimo = 0;
  let valor = estadoCentro[k];
  const poner = (e) => {
    const caja = barra.getBoundingClientRect();
    valor = Math.round(Math.max(0, Math.min(1, (caja.bottom - e.clientY) / caja.height)) * 100);
    if (k === "brillo") valor = Math.max(valor, 5);          // que la pantalla nunca quede negra
    barra.firstElementChild.style.height = `${valor}%`;
    if (performance.now() - ultimo > 150) { ultimo = performance.now(); mandarCentro(k, valor); }
  };
  const soltar = () => {
    removeEventListener("mousemove", poner);
    removeEventListener("mouseup", soltar);
    barra.classList.remove("moviendo");
    estadoCentro[k] = valor;
    mandarCentro(k, valor);
  };
  addEventListener("mousemove", poner);
  addEventListener("mouseup", soltar);
  poner(ev);
}

/* ---------- Apagar, reiniciar, suspender: SIEMPRE se pregunta antes ---------- */
const TEXTO_ENERGIA = {
  suspender: ["¿Suspender la laptop ahora?", "Suspender"],
  reiniciar: ["¿Reiniciar la laptop ahora? Guarda antes lo que tengas abierto: los programas se cerrarán.", "Reiniciar"],
  apagar: ["¿Apagar la laptop ahora? Guarda antes lo que tengas abierto: los programas se cerrarán.", "Apagar"],
};
function confirmarEnergia(que) {
  const [pregunta, boton] = TEXTO_ENERGIA[que];
  $("cc-confirmar").firstElementChild.textContent = pregunta;
  $("cc-si").textContent = boton;
  $("cc-si").dataset.energia = que;
  $("cc-si").classList.toggle("peligro", que !== "suspender");
  $("cc-confirmar").hidden = false;
  $("cc-no").focus();
}

/* ---------- Elegir y ordenar los botones ---------- */
function alternarEdicionCentro() {
  editandoCentro = !editandoCentro;
  $("cc-panel").classList.toggle("editando", editandoCentro);
  $("cc-editar").classList.toggle("activo", editandoCentro);
  $("cc-ocultos").hidden = !editandoCentro;
  $("cc-menu-energia").hidden = true;
  if (!editandoCentro) guardarCentro();
}

async function guardarCentro() {
  const ajustes = { ...(guardado.ajustes || {}) };
  ajustes.centro = { ...(ajustes.centro || {}), botones: ordenCentro };
  if (!await guardar("ajustes", ajustes)) avisar(`No se pudo guardar el orden. Para guardarlo, ${SIN_AYUDANTE}`, 8);
}

function cogerPiezaCentro(ev) {
  const pieza = ev.target.closest(".cc-pieza");
  if (!pieza || ev.button !== 0 || ev.target.closest(".cc-quitar")) return;
  ev.preventDefault();
  let x0 = ev.clientX, y0 = ev.clientY;
  let moviendo = false;
  const mover = (e) => {
    if (!moviendo && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return;
    moviendo = true;
    pieza.classList.add("cogida");
    pieza.style.translate = `${e.clientX - x0}px ${e.clientY - y0}px`;
    pieza.style.pointerEvents = "none";
    const debajo = document.elementFromPoint(e.clientX, e.clientY);
    const otra = debajo && debajo.closest(".cc-pieza");
    if (otra && otra !== pieza) {
      const lista = [...$("cc-rejilla").children];
      const antes = lista.indexOf(otra) < lista.indexOf(pieza);
      const caja = pieza.getBoundingClientRect();
      otra[antes ? "before" : "after"](pieza);
      const nueva = pieza.getBoundingClientRect();     // la pieza cambió de sitio: se corrige el arrastre
      x0 += nueva.left - caja.left;
      y0 += nueva.top - caja.top;
      pieza.style.translate = `${e.clientX - x0}px ${e.clientY - y0}px`;
    }
  };
  const soltar = () => {
    removeEventListener("mousemove", mover);
    removeEventListener("mouseup", soltar);
    pieza.classList.remove("cogida");
    pieza.style.translate = pieza.style.pointerEvents = "";
    ordenCentro = [...$("cc-rejilla").children].map((d) => d.dataset.pieza);
  };
  addEventListener("mousemove", mover);
  addEventListener("mouseup", soltar);
}

crearCentro();
