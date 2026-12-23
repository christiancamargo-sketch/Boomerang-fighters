// ─────────────────────────────────────────────────────────────
// EL MOMENTO DE CADA JEFE: su número especial. Solo sale en las fases 2 y 3 (al entrar y luego cada
// tantos ataques) y es un ataque para LEERSE: llega por tandas, siempre queda un lugar seguro al que
// sí da tiempo de llegar, y al terminar el jefe se queda abierto un rato. En la fase 3 trae una tanda más.
//   b.ola = tanda que va (0, 1, 2) · acto 'momento' · el evento bossAct lleva `ola`.
// ─────────────────────────────────────────────────────────────
import { PI, TAU, angNorm } from './mate.js';

export const CADA = 6; // ataques entre un momento y el siguiente

/** Acto por tandas: `pinta(b, ola)` pone los avisos y `luego(b)` cierra el número. */
const tandas = (dur, pinta, luego) => ({
  ini: (b) => { b.s.actDur = b.wind(dur); pinta(b, b.ola); },
  tick: (b) => b.quieto(20),
  fin: (b) => { if (--b.cadena > 0) { b.ola++; b.acto('momento', 1); } else luego(b); },
});
const abre = (act, dur) => (b) => b.aturde(act, b.resto(dur));

/** Franjas que cubren media arena; la tanda siguiente cubre la otra media. */
function franjas(b, ola, n, dePie) {
  const e = b.m.esc, L = dePie ? e.hw : e.hd, ancho = (2 * L) / n;
  for (let k = ola % 2; k < n; k += 2) {
    const c = -L + ancho * (k + 0.5);
    b.aviso(dePie ? { kind: 'line', x: c, z: -e.hd, ang: PI / 2, len: e.hd * 2, w: ancho * 0.94, dur: b.s.actDur } : { kind: 'line', x: -e.hw, z: c, ang: 0, len: e.hw * 2, w: ancho * 0.94, dur: b.s.actDur });
  }
}
/** Anillo de círculos alrededor del jefe. */
function anillo(b, radio, n, r, giro = 0) {
  const e = b.m.esc, s = b.s;
  for (let k = 0; k < n; k++) {
    const a = giro + (k / n) * TAU, x = s.x + Math.cos(a) * radio, z = s.z + Math.sin(a) * radio;
    if (Math.abs(x) < e.hw - 0.4 && Math.abs(z) < e.hd - 0.4) b.aviso({ kind: 'circle', x, z, r, dur: b.s.actDur });
  }
}
/** Estrella de líneas; la tanda siguiente sale justo en medio de las anteriores. */
function estrella(b, ola, n, w, len = 15) {
  const s = b.s;
  if (ola === 0) b.vars.base = s.face;
  for (let k = 0; k < n; k++) b.aviso({ kind: 'line', x: s.x, z: s.z, ang: angNorm(b.vars.base + ((k + (ola % 2) / 2) / n) * TAU), len, w, dur: s.actDur });
}

/** { jefe: acto }. `salto` viene de jefes.js para no duplicarlo. */
export const momentos = (salto) => ({
  // Segunda mano: pinta media calle a franjas y luego la otra media. En la tercera fase remata de arriba abajo.
  borrabardas: tandas(1.25, (b, ola) => (ola < 2 ? franjas(b, ola, 5, false) : franjas(b, 0, 7, true)), abre('mareado', 2.4)),
  // Mandala completo: los piquetes van en caracol del centro hacia afuera; en la tercera fase, de regreso y doble.
  zumbona: tandas(1.0, (b, ola) => {
    const s = b.s, e = b.m.esc, n = 11, brazos = s.phase === 3 ? 2 : 1, dir = ola % 2 ? -1 : 1;
    if (ola === 0) b.vars.base = s.face;
    for (let j = 0; j < brazos; j++) for (let k = 0; k < n; k++) {
      const a = b.vars.base + dir * k * 0.62 + (j / brazos) * TAU, d = 2.1 + k * 0.52, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d;
      if (Math.abs(x) < e.hw - 0.4 && Math.abs(z) < e.hd - 0.4) b.aviso({ kind: 'circle', x, z, r: 1.15, dur: s.actDur + k * 0.09 });
    }
    s.actDur += n * 0.09;
  }, abre('recarga', 2.2)),
  // Ronda para todos: tazas en anillo que se va abriendo. Lo seguro es meterse a donde ya cayó.
  espresso: tandas(1.05, (b, ola) => anillo(b, [2.9, 5.3, 7.7][ola], [7, 12, 16][ola], 1.35, ola * 0.3), abre('enfria', 2.2)),
  // Anda de brinco en brinco: cae sobre ti varias veces y se marea sola.
  cabra: (() => { const S = salto(2.1, 0.9, 2.6, (b) => { if (--b.cadena > 0 && b.objetivo()) { b.ola++; b.acto('momento', 1); } else b.aturde('aturdida', b.resto(2.8)); }); return S; })(),
  // Impresión a doble cara: una estrella de hojas y luego otra por los huecos.
  copiadora: tandas(1.05, (b, ola) => estrella(b, ola, 8, 0.95), abre('traga', 2.4)),
  // Todo es copia: hace los números de los demás, mal citados.
  generico: tandas(1.2, (b, ola) => [(q) => franjas(q, 1, 5, false), (q) => anillo(q, 3.6, 9, 1.35), (q) => estrella(q, 0, 8, 0.95)][ola](b), abre('cansado', 2.8)),
});
