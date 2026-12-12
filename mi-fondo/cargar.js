/* Arranque del fondo: lee lo guardado y junta los ajustes antes de cargar lo demás.
   Manda, de menos a más:
     1. config.js          lo que trae el programa (se reemplaza al actualizar)
     2. datos/config.js    opcional, para quien quiera escribir sus ajustes a mano (CONFIG_PROPIO)
     3. Ajustes            lo que eliges en el panel de Ajustes del fondo (datos/guardado.json) */
"use strict";

// Junta dos objetos de ajustes: lo de "encima" gana; las listas se reemplazan enteras.
function mezclar(base, encima) {
  const esObj = (o) => Boolean(o) && typeof o === "object" && !Array.isArray(o);
  if (!esObj(encima)) return encima === undefined ? base : encima;
  const r = { ...(esObj(base) ? base : {}) };
  for (const [k, v] of Object.entries(encima)) r[k] = mezclar(r[k], v);
  return r;
}

/* Lo que cambiaste en el config.js de una versión anterior (lo copió el instalador a
   datos/config-anterior.js): solo cuenta lo que era distinto de lo de fábrica de esa versión. */
const NO_SE_PASA = ["imagenes.fondo", "imagenes.sujeto", "imagenes.fondoElegido"];
function diferencias(mio, fabrica, ruta = "") {
  const esObj = (o) => Boolean(o) && typeof o === "object" && !Array.isArray(o);
  if (NO_SE_PASA.includes(ruta)) return undefined;
  if (esObj(mio) && esObj(fabrica)) {
    const r = {};
    for (const [k, v] of Object.entries(mio)) {
      const d = diferencias(v, fabrica[k], ruta ? `${ruta}.${k}` : k);
      if (d !== undefined) r[k] = d;
    }
    return Object.keys(r).length ? r : undefined;
  }
  return JSON.stringify(mio) === JSON.stringify(fabrica) ? undefined : mio;
}
const PROPIO = mezclar(
  typeof CONFIG_ANTERIOR !== "undefined" && typeof CONFIG_11 !== "undefined" ? diferencias(CONFIG_ANTERIOR, CONFIG_11) || {} : {},
  typeof CONFIG_PROPIO !== "undefined" ? CONFIG_PROPIO : {});

let GUARDADO = {};
// Lively puede mandar la canción antes de que esté todo cargado: se guarda para después.
function livelyCurrentTrack(datos) { window.pistaTemprana = datos; }
let CFG = {};
const CONFIG_BASE = typeof CONFIG !== "undefined" ? CONFIG : null;

(async () => {
  try {
    const r = await fetch("datos/guardado.json", { cache: "no-store" });
    if (r.ok) GUARDADO = (await r.json()) || {};
  } catch (e) { /* aún no se ha guardado nada */ }
  const propio = PROPIO;
  const ajustes = GUARDADO.ajustes && typeof GUARDADO.ajustes === "object" ? GUARDADO.ajustes : {};
  CFG = mezclar(mezclar(CONFIG_BASE || {}, propio), ajustes);
  for (const archivo of ["vidrio.js", "script.js", "hora.js", "tablero.js", "apps.js", "edicion.js", "paginas.js", "monton.js", "centro.js", "ajustes.js"]) {
    const s = document.createElement("script");
    s.src = archivo;
    s.async = false;   // en orden
    document.body.append(s);
  }
})();
