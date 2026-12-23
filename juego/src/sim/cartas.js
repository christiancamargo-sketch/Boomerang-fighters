// ─────────────────────────────────────────────────────────────
// CARTAS LOCAS: entre rondas, quien va hasta abajo escoge 1 de 3 cartas y la siguiente ronda
// cambia para TODOS. Vive en la simulación: la elección entra por el mismo Input que mueve al
// muñeco, así que da igual si escoge alguien de aquí, una invitada por Wi-Fi o un celular.
//
//   state.carta = null | { quien, ops:[id,id,id], sel, id }
//     fase 'carta' con id null → está escogiendo (phaseT = lo que queda; arriba de TIEMPO todavía entran las cartas)
//     fase 'carta' con id      → ya se estampó (phaseT = lo que falta para la ronda)
//     en la ronda, id = la carta que está puesta
//
// Cada carta son números sobre NEUTRO. La partida los lee de `this.K`; no hay reglas escondidas.
// ─────────────────────────────────────────────────────────────
/** Si quien escogió va a media partida o más del primero, además sale con un parche Bordado: escoger carta, solita, no le ayudaba. */
export const MUY_ATRAS = 0.5;
export const CARTAS_T = {
  entra: 0.45,     // s: caen las tres; los botones todavía no cuentan
  tiempo: 5,       // s para escoger
  estampa: 0.7,    // s: la carta elegida se estampa
  fin: 1.5,        // s de festejo cuando sigue carta (sin cartas son 2.6)
  bot: [1.1, 1.9], // s que se hace del rogar un bot
};

/** Lo normal: nada cambia. */
export const NEUTRO = Object.freeze({
  id: null,
  vel: 1, acel: 1, freno: 1,          // cómo se camina
  dashT: 1, dashV: 1, dashCd: 1,      // cuánto dura, a qué velocidad y cada cuánto
  tam: 1, cabeza: 1,                  // cómo se ven (la simulación no los usa)
  cuerpo: 1, ancho: 1,                // qué tan fácil es atinarles · cuánto estorban
  gr: 1, gv: 1, ga: 1, gret: 1,       // gorra: tamaño, velocidad, tiempo de ida, velocidad de regreso
  carga: 1, hitCd: 1,                 // tiempo de carga · cada cuánto se puede pegar
  doble: false, rebote: 0, metiche: 0, truena: 0,
  golpe: false, escudo: false, oscuro: false, luna: false, hielo: false,
  latas: null, latasMax: 0,
  sudAt: 0, sudV: 0, sudW: 0,
});
const K = (id, o) => Object.freeze({ ...NEUTRO, id, ...o });

export const CARTAS = {
  gigante: K('gigante', { gr: 2.35, gv: 0.92 }),
  hielo: K('hielo', { hielo: true, vel: 1.14, acel: 0.24, freno: 0.045 }),
  chiquitos: K('chiquitos', { tam: 0.58, cuerpo: 0.6, ancho: 0.62, vel: 1.24, acel: 1.25, gr: 0.85 }),
  cabezones: K('cabezones', { cabeza: 1.85, cuerpo: 1.6, ancho: 1.3 }),
  doble: K('doble', { doble: true }),
  rebote: K('rebote', { rebote: 2.3, gv: 0.95 }),
  luna: K('luna', { luna: true, vel: 0.86, acel: 0.34, freno: 0.2, dashT: 2.5, dashV: 0.62, gv: 0.56, ga: 2.2, gret: 0.6 }),
  oscuro: K('oscuro', { oscuro: true }),
  encoge: K('encoge', { sudAt: 0.8, sudV: 0.85, sudW: 7.4 }),
  golpe: K('golpe', { golpe: true, escudo: true, hitCd: 1.45, dashCd: 0.75 }),
  latas: K('latas', { latas: Object.freeze([0.7, 1.3]), latasMax: 7 }),
  escudo: K('escudo', { escudo: true }),
  metiche: K('metiche', { metiche: 2.2, ga: 1.12, gv: 0.92 }),
  truena: K('truena', { truena: 1.55 }),
  turbo: K('turbo', { vel: 1.36, acel: 1.35, dashCd: 0.65, gv: 1.28, gret: 1.4, carga: 0.65 }),
};
export const CARTA_IDS = Object.keys(CARTAS);
/** Cartas que en ese modo no tendrían chiste (en Lata Caliente la gorra no noquea y no caen latas). */
const SOBRAN = { lata: ['escudo', 'latas', 'truena'] };
/** Modos donde hay cartas. */
export const MODOS_CARTA = ['gorrazo', 'equipos', 'lata'];

/** Lo que cambia la carta puesta en este estado (también lo usan la pantalla y la predicción del celular). */
export const modsDe = (S) => (S && S.carta && S.carta.id && CARTAS[S.carta.id]) || NEUTRO;

export class Cartas {
  constructor(m) {
    this.m = m;
    this.mazo = [];
    this.veces = m.state.players.map(() => 0);
    this.on = !!m.rules.cartas && MODOS_CARTA.includes(m.modo.id) && !m.stage;
    this.bot = null; this.pal = 0; this.rep = 0; this.pb = false; this.movio = false;
    if (m.rules.carta && CARTAS[m.rules.carta]) this.fija = m.rules.carta; // para pruebas y retos: siempre la misma
  }

  /** ¿Sigue carta después de esta ronda? Con dos personas, una ronda sí y una no: las rondas son cortas y se iba más tiempo en escoger que en jugar. */
  toca() { return this.on && !this.fija && (this.m.n > 2 || this.m.state.round % 2 === 1); }

  /** Empieza la ronda: la carta escogida entra en vigor (o ninguna). */
  pone() {
    const m = this.m, S = m.state;
    if (this.fija) S.carta = { quien: -1, ops: [], sel: 0, id: this.fija };
    else if (S.phase !== 'carta') S.carta = null; // ronda sin carta: la de la anterior ya se acabó
    m.K = modsDe(S);
  }

  /** Ya con todos en su lugar: el empujoncito de quien escogió yendo muy atrás (en Lata no hay de qué parar). */
  apoya() {
    const m = this.m, S = m.state, c = S.carta;
    if (!c || c.quien < 0 || !c.id || m.modo.id === 'lata') return;
    const v = (p) => (m.porEquipos ? S.teamScore[p.team] : p.score), s = S.players[c.quien];
    if (Math.max(...S.players.map(v)) - v(s) >= S.points * MUY_ATRAS) s.shield = true;
  }

  /** Hasta abajo de la tabla. Si hay empate: a quien menos le ha tocado, luego una persona antes que un bot, luego al azar. */
  _ultimo() {
    const m = this.m, S = m.state, P = S.players, v = (p) => (m.porEquipos ? S.teamScore[p.team] : p.score);
    let min = Infinity;
    for (const p of P) min = Math.min(min, v(p));
    let l = P.filter((p) => v(p) === min), pocas = Math.min(...l.map((p) => this.veces[p.i]));
    l = l.filter((p) => this.veces[p.i] === pocas);
    const gente = l.filter((p) => p.kind !== 'bot');
    return m.rng.pick(gente.length ? gente : l).i;
  }

  _saca() {
    const m = this.m, no = SOBRAN[m.modo.id] || [], sirve = (id) => !no.includes(id) && !(id === 'latas' && !m.rules.powerUps) && !(m.state.players.length < 3 && (id === 'metiche' || id === 'turbo')); // de a dos, esas dos acaban la ronda en un parpadeo
    const ops = [];
    while (ops.length < 3) {
      if (!this.mazo.length) { // se baraja lo que no esté en la mesa
        this.mazo = CARTA_IDS.filter((id) => sirve(id) && !ops.includes(id) && id !== this.ultima);
        for (let i = this.mazo.length - 1; i > 0; i--) { const j = m.rng.int(i + 1), t = this.mazo[i]; this.mazo[i] = this.mazo[j]; this.mazo[j] = t; }
      }
      ops.push(this.mazo.pop());
    }
    return ops;
  }

  abre() {
    const m = this.m, S = m.state, quien = this._ultimo(), ops = this._saca();
    this.veces[quien]++;
    S.carta = { quien, ops, sel: 1, id: null };
    S.phase = 'carta'; S.phaseT = CARTAS_T.entra + CARTAS_T.tiempo;
    m.K = NEUTRO;
    this.pal = 0; this.rep = 0; this.pb = true; this.movio = false; this.bot = null;
    m.emit('cartas', { quien, ops: [...ops] });
  }

  tick(DT) {
    const m = this.m, S = m.state, c = S.carta;
    S.phaseT = Math.max(0, S.phaseT - DT);
    if (c.id) { if (S.phaseT < 1e-6) m._nuevaRonda(); return; }
    const J = m.J[c.quien], T = CARTAS_T.entra + CARTAS_T.tiempo - S.phaseT;
    if (J.brain) this._bot(T); else this._mano(J.in, T >= CARTAS_T.entra, DT);
    if (!c.id && S.phaseT < 1e-6) { // no contestó: si alcanzó a moverse vale la que señaló; si no, al azar
      const azar = !this.movio;
      if (azar) this._mueve(m.rng.int(3));
      this._elige(azar);
    }
  }

  _mueve(k) {
    const c = this.m.state.carta;
    k = Math.max(0, Math.min(2, k));
    if (k === c.sel) return;
    c.sel = k;
    this.m.emit('cartaSel', { quien: c.quien, sel: k });
  }

  _elige(azar) {
    const m = this.m, S = m.state, c = S.carta;
    c.id = c.ops[c.sel]; this.ultima = c.id;
    this.mazo.unshift(...c.ops.filter((id) => id !== c.id && !this.mazo.includes(id))); // las otras dos vuelven hasta abajo
    S.phaseT = CARTAS_T.estampa;
    m.emit('cartaElige', { quien: c.quien, id: c.id, sel: c.sel, azar: !!azar });
  }

  /** Palanca a los lados para cambiar, cualquier botón para escoger. Con puntería (toque directo o palanca derecha) se señala de una. */
  _mano(I, lista, DT) {
    const b = I.fire || I.dash || I.hit;
    if (lista) {
      const d = I.mx > 0.5 ? 1 : I.mx < -0.5 ? -1 : 0;
      if (I.ax * I.ax + I.az * I.az > 0.25) { this.movio = true; this._mueve(I.ax < -0.4 ? 0 : I.ax > 0.4 ? 2 : 1); }
      else if (d !== this.pal) { if (d) { this.movio = true; this._mueve(this.m.state.carta.sel + d); this.rep = 0.34; } }
      else if (d) { this.rep -= DT; if (this.rep <= 0) { this.rep = 0.2; this._mueve(this.m.state.carta.sel + d); } }
      this.pal = d;
      if (b && !this.pb) { this._elige(false); return; }
    }
    this.pb = b; // el botón con el que se venía peleando no cuenta: hay que soltarlo
  }

  /** El bot pasa la vista por las cartas, duda y se decide. */
  _bot(T) {
    const rng = this.m.rng, c = this.m.state.carta;
    if (!this.bot) {
      const fin = CARTAS_T.entra + rng.range(CARTAS_T.bot[0], CARTAS_T.bot[1]), meta = rng.int(3), pasos = [];
      let k = c.sel;
      for (let t = CARTAS_T.entra + 0.25; t < fin - 0.5; t += rng.range(0.24, 0.42)) { k = k === 1 ? (rng.int(2) ? 0 : 2) : 1; pasos.push([t, k]); }
      if (k !== meta && Math.abs(k - meta) > 1) pasos.push([fin - 0.42, 1]);
      pasos.push([fin - 0.26, meta]);
      this.bot = { fin, pasos };
    }
    const B = this.bot;
    while (B.pasos.length && T >= B.pasos[0][0]) this._mueve(B.pasos.shift()[1]);
    if (T >= B.fin) this._elige(false);
  }

  /** Gorra tronadora: revienta donde da la vuelta (o contra la pared, o cuando la llamas). */
  truena(C) {
    const m = this.m, s = C.s, r = m.K.truena;
    C.trono = true;
    m.emit('truena', { by: s.owner, x: s.x, z: s.z, r });
    for (const V of m.J) {
      const v = V.s;
      if (!v.alive || v.invuln > 0 || !m.rival(s.owner, V.i)) continue;
      const dx = v.x - s.x, dz = v.z - s.z, d = Math.sqrt(dx * dx + dz * dz), l = d || 1;
      if (!m.esc.los(s.x, s.z, v.x, v.z, 0)) continue;
      if (d < r + 0.15 && !(v.dash > 0)) m.dano(V, s.owner, 'truena', dx, dz);
      else if (d < r + 1.3) { m.empujar(V, dx / l, dz / l, 1.5, s.owner); m.emit('shove', { i: s.owner, v: V.i, x: v.x, z: v.z, what: 1, ang: Math.atan2(dz, dx) }); }
    }
  }

  /** Un tercio de segundo antes de tronar se marca el círculo, pegado a la gorra. */
  avisa(C, falta) {
    const m = this.m;
    C.aviso = m.aviso({ kind: 'circle', x: C.s.x, z: C.s.z, r: m.K.truena, dur: falta, by: C.s.owner, causa: 'truena', letal: false, sigue: (s) => { s.x = C.s.x; s.z = C.s.z; } });
  }
  quitaAviso(C) { if (C.aviso) { this.m.quitaAviso(C.aviso); C.aviso = null; } }
}
