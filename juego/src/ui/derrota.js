// ─────────────────────────────────────────────────────────────
// PERDER UN NIVEL: «salió chueca». Aquí nadie regaña: la primera línea siempre sale chueca, así que al
// muñeco le caen encima los bocetos arrugados de cada intento, se sacude y ya está listo para otra.
// El botón de repetir trae el foco desde el primer cuadro; del segundo intento en adelante también
// se puede bajar la dificultad ahí mismo, sin perder sellos.
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
import { DIFICULTAD } from '../datos/textos.js';

const TITULOS = ['Salió chueca', 'Casi, casi', 'Va de nuevo', 'Otra pasada'];
const POR = {
  tiempo: ['El reloj ganó por una nariz. Y ni nariz tiene.', 'Se acabó el tiempo. Se veía más largo en la caja.'],
  goles: ['Las copias metieron más goles. Copiados, pero contaron.', 'Ganaron las copias. Festejaron todas igual.'],
  objeto: ['Se perdió lo que había que cuidar. Que conste que pesaba.', 'Se lo acabaron. Ni las gracias dieron.'],
  sinPuntadas: ['Se acabaron las puntadas. Zurci ya trae la aguja.', 'Sin puntadas. Lo bueno es que el hilo sale barato.'],
};
const BAJA = { dificil: 'normal', normal: 'facil' };
const intentos = new Map(); // cuántas van seguidas en cada nivel; se olvida al ganar o al cerrar el juego
export const olvida = (id) => intentos.delete(id);

const bola = (i) => `<svg class="papelon" style="--i:${i};--r:${[-14, 22, 47, -38, 9][i % 5]}deg" viewBox="0 0 60 60" aria-hidden="true"><path d="M13 14L26 5 41 8 54 20 55 36 46 51 30 56 14 50 5 37 6 23z" fill="#f6f4ee" stroke="#0b0b0d" stroke-width="3" stroke-linejoin="round"/><path d="M13 14l12 9 16-15M25 23l-4 14-15 0M21 37l14 6 11 8M35 43l6-15 13-8M25 23l16 5" fill="none" stroke="#0b0b0d" stroke-width="1.7" stroke-linejoin="round" opacity=".45"/><path d="M${[16, 30, 24, 34, 20][i % 5]} 30q4-7 8 0t8 0" fill="none" stroke="${['#cc1111', '#0b0b0d', '#3f7bff'][i % 3]}" stroke-width="2.6" stroke-linecap="round"/></svg>`;
const raya = '<svg class="chueca" viewBox="0 0 320 26" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M4 14C40 4 62 21 96 13S150 3 176 15s44 9 70-1 40-9 70 3"/></svg>';

/** Partes de la pantalla de «no salió». Regresa { titulo, sello, html, fila, capa, vivo(el), cuadro(), sale(), baja() }. */
export function derrota(app, { id, razon, uno, pista, gente }) {
  const H = app.G.d.historia, n = (intentos.get(id) || 0) + 1, dif = H.dificultad || 'normal', menos = n > 1 ? BAJA[dif] : null; intentos.set(id, n); let el = null, ya = false; const T = [], bolas = Math.min(5, n);
  const txt = POR[razon]?.[(n - 1) % 2] || 'Esta vez no salió.', luego = (s, f) => T.push(setTimeout(() => el?.isConnected && f(), s * 1000));
  return {
    titulo: TITULOS[(n - 1) % 4],
    html: `${raya}<div class="hoja" data-e="1"><p>${txt}${uno || razon !== 'sinPuntadas' ? '' : ' Para toda la crew.'}</p>${pista ? `<p class="pis"><b>Pista</b>${pista}</p>` : ''}</div>`,
    fila: `<button class="btn neon primero" data-f data-a="otra" data-inicio>${ico('otra')} Repetir</button>${menos ? `<button class="btn" data-f data-a="baja" data-k="baja" aria-label="Repetir en ${DIFICULTAD[menos].n}. No pierdes sellos">En ${DIFICULTAD[menos].n.toLowerCase()}</button>` : ''}`,
    capa: `<div class="bocetos">${Array.from({ length: bolas }, (_, i) => bola(i)).join('')}</div>`, sello: `<span class="nboc">Boceto ${n}</span>`,
    vivo(e) { el = e; },
    /** Espera a que el muñeco esté en escena, y entonces le llueve papel en la gorra. */
    cuadro() {
      const L = app.vitrina.cj; if (ya || !L?.size || L.size < gente) return; const M = [...L.values()].map((q) => q.a), c = el.querySelector('.bocetos'); if (M.some((a) => a.cayendo)) return; ya = true;
      for (const a of M) { a.emotes = ['toca-gorra', 'enojo', 'triste']; a.base = 'triste'; a.m.hacer('triste'); a.prox = 3.4; }
      luego(.45, () => { // la cabeza de cada quien, en la pantalla
        const W = app.mundo.w, Hh = app.mundo.h, cam = app.vitrina.cam, en = (g, y) => { const v = g.clone(); v.y += y; v.project(cam); return [(v.x * .5 + .5) * W, (-v.y * .5 + .5) * Hh]; };
        const p = M.map((a) => { const g = a.g.getWorldPosition(a.g.position.clone()), e = a.esc, t = en(g, 1.72 * e); return [t[0], t[1], en(g, 0)[1]]; });
        c.style.setProperty('--t', `${Math.max(30, Math.min(96, (p[0][2] - p[0][1]) * .2)).toFixed(0)}px`);
        c.querySelectorAll('.papelon').forEach((b, i) => { const q = p[i % p.length], s = i % 2 ? -1 : 1, lejos = (q[2] - q[1]) * (.42 + .1 * (i % 3)); b.style.setProperty('--x', `${q[0].toFixed(0)}px`); b.style.setProperty('--y', `${q[1].toFixed(0)}px`); b.style.setProperty('--x2', `${Math.max(30, Math.min(W - 30, q[0] + s * lejos)).toFixed(0)}px`); b.style.setProperty('--y2', `${Math.min(Hh - 26, q[2] - (i % 3) * 6).toFixed(0)}px`); luego(.34 + i * .3, () => { const m = M[i % M.length].m; m.sacude?.(-7); app.snd('page', { tono: 1.1 + i * .08 }); }); });
        c.classList.add('llueve');
      });
      luego(1.2 + bolas * .3, () => M.forEach((a, i) => { a.m.hacer(i % 2 ? 'enojo' : 'toca-gorra'); a.prox = 1.1; }));
    },
    sale() { T.forEach(clearTimeout); },
    baja() { H.dificultad = menos; app.G.guarda(); },
  };
}
