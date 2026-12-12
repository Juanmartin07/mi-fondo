/* Vidrio: cuánta transparencia y cuánto desenfoque tiene cada parte.
   Ajustes > Vidrio. 0 = como viene; -1 = muy transparente / sin desenfoque; 1 = muy opaco / mucho desenfoque.
   Cada parte (hora, widgets, música, centro de control, avisos de arriba) puede sumar o restar al general. */
"use strict";

const PARTES_VIDRIO = ["hora", "widgets", "musica", "centro", "avisos"];

function vidrioDe(parte, v) {
  v = v || {};
  // Las notificaciones tienen siempre su propio vidrio (Ajustes > Notificaciones), sumado al general
  const p = (v.separado === true || parte === "avisos") && v[parte] ? v[parte] : {};
  const lim = (x) => Math.max(-1, Math.min(1, Number(x) || 0));
  const t = lim(lim(v.transparencia) + lim(p.transparencia));
  const d = lim(lim(v.desenfoque) + lim(p.desenfoque));
  return {
    t, d,
    escala: 1 + Math.min(t, 0),             // más transparente: el color del vidrio se nota menos
    opaco: Math.max(t, 0) * 0.85,           // más opaco: el vidrio se acerca a sólido
    borroso: d < 0 ? 1 + d : 1 + 2 * d,     // de nada a tres veces el desenfoque de ahora
    sombra: 0.22 + 0.5 * Math.max(0, -t),   // sombra suave en las letras: más fuerte si es muy transparente
  };
}

function aplicarVidrio(v) {
  const raiz = document.documentElement.style;
  for (const parte of ["widgets", "musica", "centro", "avisos"]) {
    const x = vidrioDe(parte, v);
    raiz.setProperty(`--va-${parte}`, x.escala.toFixed(3));
    raiz.setProperty(`--vp-${parte}`, x.opaco.toFixed(3));
    raiz.setProperty(`--vb-${parte}`, x.borroso.toFixed(3));
    raiz.setProperty(`--vs-${parte}`, x.sombra.toFixed(3));
  }
  const nueva = vidrioDe("hora", v);
  const antes = window.vidrioHora;
  window.vidrioHora = nueva;
  // La hora de vidrio se dibuja punto por punto: solo se repinta si cambió algo suyo.
  if (antes && (antes.t !== nueva.t || antes.d !== nueva.d) && typeof pintarPronto === "function") pintarPronto();
}

aplicarVidrio(CFG.vidrio);
