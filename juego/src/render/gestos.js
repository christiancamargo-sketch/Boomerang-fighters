// ─────────────────────────────────────────────────────────────
// GESTOS: la maña de cada personaje cuando nadie lo apura, y lo que hace
// si lo tocan en los menús. Solo mueve huesos: no carga nada nuevo.
//   gesto(m, e, t, dt)  e: 'propio' | 'toca-gorra' | 'toca-cara' | 'toca-panza' | 'toca-pies'
//   DURA[personaje] y DURA['toca-…'] dicen cuánto dura cada uno.
// m.avisa?.(que) deja que la Vitrina ponga chispas, pintura o polvo.
// ─────────────────────────────────────────────────────────────
import { EXPR } from './caras.js';

const { sin, cos, abs, max, min, PI } = Math, TAU = PI * 2, facil = (t) => t * t * (3 - 2 * t), clamp = (v, a, b) => max(a, min(b, v));
/** 0 → 1 → 0: entra en a, se queda y sale en b. */
const entre = (t, a, b, s = .2) => facil(clamp((t - a) / s, 0, 1)) * (1 - facil(clamp((t - b + s) / s, 0, 1)));
/** Brinco: sube y baja entre a y b (0..1). */
const brinco = (t, a, b) => (t > a && t < b ? sin((t - a) / (b - a) * PI) : 0);
const mez = (a, b, k) => a + (b - a) * k;

export const DURA = { lienzo: 3.4, osote: 3.5, michi: 3.5, gotita: 3.0, seri: 3.3, zurci: 3.5, pegote: 3.2, axo: 3.6, cabrito: 3.3, calaca: 3.3, espiral: 3.5, generico: 3.6, 'toca-gorra': 1.0, 'toca-cara': 1.1, 'toca-panza': 1.3, 'toca-pies': 1.1 };

const PROPIO = {
  // Se rasca la cabeza buscando idea… ¡y le cae!
  lienzo(m, b, t, en) { const p = entre(t, 0, 1.75), f = entre(t, 1.75, 3.4), j = brinco(t, 1.78, 2.22); b.h.rotation.z += .17 * p; b.h.rotation.x += -.10 * p; b.h.rotation.y += -.22 * p; m.brazo('R', -.55, 0, -2.0 + sin(t * 17) * .11, p, .55); m.brazo('L', -.75, .2, .1, p); b.k.position.y += j * .26; m.brazo('R', -.35, 0, -1.95 + sin(t * 9) * .08, f, 1); m.brazo('L', .1, 0, .75, f); b.h.rotation.x -= .16 * f; if (en(1.78)) { m.avisa?.('idea'); m.sacude(4); } if (en(2.22)) m.sacude(-4); return t < 1.7 ? (t % 1.1 > .8 ? EXPR.pillo : null) : EXPR.feliz; },
  // Agita la lata y suelta un rayón al aire.
  osote(m, b, t, en) { const a = entre(t, .1, 1.75), r = entre(t, 1.75, 3.0); if (en(.05)) m.avisa?.('toma-lata'); if (en(3.2)) m.avisa?.('deja-lata'); const s = sin(t * 27); m.brazo('R', -1.15, 0, -.55 + s * .26, a); m.brazo('L', .1, 0, .5, a + r); b.c.rotation.y += .10 * s * a; b.h.rotation.z += .10 * a; b.k.position.y += abs(s) * .018 * a; const v = -1.1 + (t - 1.75) * 1.5; m.brazo('R', -1.35, 0, v * .75, r); b.c.rotation.y += -v * .30 * r; b.h.rotation.y += -v * .28 * r; if (r > .5) m.avisa?.('rocia'); return t > 2.95 ? EXPR.feliz : r > .3 ? EXPR.fuerza : null; },
  // Se estira como gato y se lava la carita.
  michi(m, b, t, en) { const e = entre(t, 0, 1.35, .35), l = entre(t, 1.45, 3.35, .25), q = sin(t * 9); b.k.position.y -= .05 * e; b.k.rotation.x += .42 * e; b.c.rotation.x += .20 * e; b.h.rotation.x -= .62 * e; m.brazo('L', -2.0, 0, .15, e, .5); m.brazo('R', -2.0, 0, -.15, e, .5); m.res1.v -= 10 * e * .016; m.brazo('R', -1.75 + q * .22, -.3, .18, l, .25); b.h.rotation.z += (.20 + q * .06) * l; b.h.rotation.y += -.16 * l; m.brazo('L', .1, 0, .3, l); if (en(3.2)) m.sacude(2); return t < 1.4 ? EXPR.parpadeo : l > .3 ? (t % 1.2 < .75 ? EXPR.feliz : EXPR.pillo) : null; },
  // Se derrite en un charquito y regresa de un brinco.
  gotita(m, b, t, en) { const d = facil(clamp(t / .95, 0, 1)) * (t < 1.55 ? 1 : 0); if (t < 1.55) { m.sq = mez(m.sq, 1 - .45 * d + sin(t * 13) * .025 * d, .5); m.sqv = 0; } m.brazo('L', 0, 0, 1.15, d); m.brazo('R', 0, 0, -1.15, d); b.h.rotation.z += sin(t * 5) * .07 * d; if (en(.95)) m.avisa?.('charco'); if (en(1.55)) { m.sqv = 9; m.avisa?.('salpica'); } const j = brinco(t, 1.6, 2.15), f = entre(t, 1.6, 2.9); b.k.position.y += j * .48; m.brazo('L', -.2, 0, 1.75, f, .9); m.brazo('R', -.2, 0, -1.75, f, .9); if (en(2.15)) m.sacude(-7); return t < 1.5 ? (d > .5 ? EXPR.triste : null) : EXPR.feliz; },
  // Jala el rasero… dos veces, siempre dos.
  seri(m, b, t, en) { const w = entre(t, 0, 2.35), u = (t % 1.1) / 1.1, k = u < .55 ? facil(u / .55) : 1 - facil((u - .55) / .45); m.brazo('L', mez(-1.75, -.55, k), .15, .05, w, .15); m.brazo('R', mez(-1.75, -.55, k), -.15, -.05, w, .15); b.k.rotation.x += mez(.06, .34, k) * w; b.h.rotation.x += mez(-.05, .10, k) * w; b.k.position.y -= .035 * k * w; if (en(.60) || en(1.70)) { m.avisa?.('estampa'); m.sacude(-3); } const f = entre(t, 2.35, 3.3), s = abs(sin((t - 2.35) * PI * 2.1)); b.k.position.y += s * .10 * f; m.brazo('L', -.9, 0, -.1 + s * .25, f); m.brazo('R', -.9, 0, .1 - s * .25, f); return t > 2.35 ? EXPR.feliz : k > .4 ? EXPR.fuerza : null; },
  // Se da una puntada, jala el hilo… y casi se le va la cabeza.
  zurci(m, b, t, en) { const w = entre(t, 0, 2.2), u = (t % .72) / .72, a = facil(u < .5 ? u * 2 : 2 - u * 2); m.brazo('L', -1.05, .5, -.05, w); m.brazo('R', -1.05 - .5 * a, -.3 + .3 * a, .05 - 1.05 * a, w, a * .3); b.h.rotation.x += .16 * w; b.h.rotation.y += (.14 - .30 * a) * w; const j = brinco(t, 2.2, 2.75), f = entre(t, 2.15, 3.45); m.cabeza(j * .30, 0); m.brazo('L', -1.2, 0, .9 - .3 * j, f, .5); m.brazo('R', -1.2, 0, -.9 + .3 * j, f, .5); if (en(2.2)) m.avisa?.('hilo'); if (en(2.75)) m.sacude(-6); return t < 2.15 ? null : t < 2.8 ? EXPR.sorpresa : EXPR.feliz; },
  // Se quedó pegado al piso: jala, jala… y se despega.
  pegote(m, b, t, en) { const w = entre(t, 0, 2.05, .15), u = (t % .66) / .66, e = sin(u * PI), l = floorPar(t / .66) ? 1 : -1; if (t < 2) { m.sq = mez(m.sq, 1 + .20 * e, .6); m.sqv = 0; } b.k.rotation.z += l * .20 * e * w; b.c.rotation.z += l * .16 * e * w; b.p.rotation.x = b.q.rotation.x = 0; m.brazo('L', -.4, 0, 1.0 + l * .5 * e, w); m.brazo('R', -.4, 0, -1.0 + l * .5 * e, w); if (en(2.0)) { m.sqv = 7; m.avisa?.('despega'); } const j = brinco(t, 2.0, 2.5), f = entre(t, 2.0, 3.2); b.k.position.y += j * .42; m.brazo('L', 0, 0, 1.6, f, .8); m.brazo('R', 0, 0, -1.6, f, .8); if (en(2.5)) m.sacude(-7); return t < 2 ? EXPR.fuerza : t < 2.5 ? EXPR.sorpresa : EXPR.pillo; },
  // Nada de muertito y luego de crol, ahí parado.
  axo(m, b, t, en) { const w = entre(t, 0, 3.6, .4), a = t * 5.2; b.k.position.y += (.10 + sin(t * 2.6) * .05) * w; b.k.rotation.x += .24 * w; b.h.rotation.x -= .22 * w; b.k.rotation.y += sin(a) * .22 * w; b.h.rotation.y -= sin(a) * .26 * w; m.brazo('L', -1.5 - cos(a) * 1.1, 0, .35 + max(0, -sin(a)) * .8, w, .4); m.brazo('R', -1.5 + cos(a) * 1.1, 0, -.35 - max(0, sin(a)) * .8, w, .4); b.l.rotation.x = sin(a * 2) * .45 * w; b.r.rotation.x = -sin(a * 2) * .45 * w; m.res1.v += sin(a) * .10; if (en(.5) || en(1.3) || en(2.1) || en(2.8)) m.avisa?.('burbuja'); return EXPR.feliz; },
  // Escarba con la pata y suelta el topetazo.
  cabrito(m, b, t, en) { const w = entre(t, 0, 1.75), s = max(0, sin(t * 10.5)); b.r.rotation.x = .75 * s * w; b.k.rotation.x += .20 * w; b.h.rotation.x += .32 * w; m.brazo('L', .55, 0, .45, w); m.brazo('R', .55, 0, -.45, w); if (en(.42) || en(1.02) || en(1.62)) m.avisa?.('polvo'); const e = entre(t, 1.75, 2.25, .10); b.k.position.z += .30 * e; b.k.rotation.x += .30 * e; b.h.rotation.x += .42 * e; m.brazo('L', 1.0, 0, .3, e); m.brazo('R', 1.0, 0, -.3, e); if (en(1.86)) { m.avisa?.('tope'); m.sacude(4); } const f = entre(t, 2.25, 3.3); b.h.rotation.x -= .22 * f; m.brazo('L', .2, 0, .72, f); m.brazo('R', .2, 0, -.72, f); return t < 2.2 ? EXPR.fuerza : EXPR.pillo; },
  // Se le bota el cráneo, lo cacha y se muere… de risa.
  calaca(m, b, t, en) { const j = brinco(t, .35, 1.35), g = facil(clamp((t - .35) / 1, 0, 1)), w = entre(t, .15, 1.75); if (t < .35) b.c.rotation.x += .25 * facil(t / .35); m.cabeza(j * .47, g * TAU * (t < 1.35 ? 1 : 0)); m.brazo('L', -.5, 0, mez(1.5, 1.9, j), w, .8); m.brazo('R', -.5, 0, -mez(1.5, 1.9, j), w, .8); if (en(.35)) { m.sacude(5); m.avisa?.('brinca'); } if (en(1.35)) m.sacude(-6); const f = entre(t, 1.85, 3.3), q = abs(sin(t * 13)); b.c.rotation.x += (.12 + q * .08) * f; b.h.rotation.x += (-.22 + q * .12) * f; m.brazo('L', -.95, 0, -.22, f); m.brazo('R', -.95, 0, .22, f); return t < 1.35 ? EXPR.sorpresa : EXPR.feliz; },
  // Levita y da vueltas buscando el centro.
  espiral(m, b, t, en) { const w = entre(t, .1, 3.0, .5), g = facil(clamp((t - .4) / 2.2, 0, 1)) * TAU * 2; b.k.position.y += (.30 + sin(t * 3.4) * .035) * w; b.k.rotation.y += g % TAU; m.brazo('L', -.15, 0, 1.25 + sin(t * 3) * .1, w); m.brazo('R', -.15, 0, -1.25 - sin(t * 3) * .1, w); b.l.rotation.x = .22 * w; b.r.rotation.x = .10 * w; b.p.rotation.x = b.q.rotation.x = .5 * w; if (en(.4) || en(1.0) || en(1.6) || en(2.2)) m.avisa?.('orbita'); if (en(3.0)) m.sacude(-4); return t < 2.9 ? EXPR.parpadeo : EXPR.feliz; },
  // Voltea a los lados a ver a quién copiarle, y se encoge de hombros.
  generico(m, b, t) { const p = entre(t, 0, 1.9), l = t < .95 ? 1 : -1, u = facil(clamp((t % .95) / .22, 0, 1)); b.h.rotation.y += mez(-l * .55 * (t < .95 ? 0 : 1), l * .55, u) * p; b.c.rotation.y += l * .14 * u * p; m.brazo('L', -.95, 0, -.15, p); m.brazo('R', -1.5, -.3, .10, p, .1); const r = entre(t, 1.9, 3.6, .18), z = sin(t * 2.4) * .04; m.brazo('L', -.75, .3, 1.02 + z, r); m.brazo('R', -.75, -.3, -1.02 - z, r); b.h.rotation.z += .20 * r; b.k.position.y += .02 * r; return t < 1.9 ? EXPR.pillo : (t % 1 < .75 ? EXPR.sorpresa : null); },
};
const floorPar = (x) => Math.floor(x) % 2 === 0;

const TOCA = {
  'toca-gorra'(m, b, t, en) { const j = brinco(t, 0, .62), w = entre(t, 0, .95, .12); m.gorraSube = j * .42; m.gorraGira = facil(clamp(t / .62, 0, 1)) * TAU; m.brazo('L', -.4, 0, 1.75, w, .8); m.brazo('R', -.4, 0, -1.75, w, .8); b.h.rotation.x -= .14 * j; if (en(.62)) m.sacude(-5); return t < .62 ? EXPR.sorpresa : EXPR.feliz; },
  'toca-cara'(m, b, t) { const w = entre(t, 0, 1.1, .12), q = sin(t * 24); b.h.rotation.x -= .20 * w; b.h.rotation.z += q * .07 * w; b.c.rotation.z -= q * .04 * w; m.brazo('L', -1.2, .2, .35, w, .2); m.brazo('R', -1.2, -.2, -.35, w, .2); return EXPR.feliz; },
  'toca-panza'(m, b, t) { const w = entre(t, 0, 1.3, .12), q = abs(sin(t * 14)); b.c.rotation.x += (.20 + q * .10) * w; b.h.rotation.x += (-.22 + q * .14) * w; m.brazo('L', -.95, 0, -.25, w); m.brazo('R', -.95, 0, .25, w); b.k.position.y += q * .03 * w; return EXPR.feliz; },
  'toca-pies'(m, b, t, en) { const w = entre(t, 0, 1.1, .1), a = abs(sin(t / 1.1 * PI * 3)), l = Math.floor(t / 1.1 * 3) % 2; b.k.position.y += a * .20 * w; (l ? b.l : b.r).rotation.x = -.95 * w; m.brazo('L', -.2, 0, 1.2, w); m.brazo('R', -.2, 0, -1.2, w); if (en(.367) || en(.733)) m.sacude(-3); return EXPR.sorpresa; },
};

/** Aplica el gesto y regresa la cara que va (null = la normal). */
export function gesto(m, e, t, dt) {
  const B = (n) => m.B(n), b = { k: B('hips'), c: B('chest'), h: B('head'), l: B('legL'), r: B('legR'), p: B('footL'), q: B('footR') }, f = e === 'propio' ? PROPIO[m.char] || PROPIO.lienzo : TOCA[e]; if (!f) return null;
  return f(m, b, t, (x) => t >= x && t - dt < x);
}
export const duraGesto = (m, e) => DURA[e === 'propio' ? m.char : e] || 3;
