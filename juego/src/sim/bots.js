// ─────────────────────────────────────────────────────────────
// CEREBRO DE LOS BOTS. Mira la partida, decide cada 0.1–0.24 s y devuelve el mismo Input que
// mandaría una persona: no hace trampa con la física, solo aprieta botones.
//
// Capas, de arriba a abajo:
//   1. percibe  → gorras que le van a pegar (reacciona hasta que pasa su tiempo de reacción)
//   2. planea   → a quién, a dónde y con qué intención (según el modo)
//   3. timón    → de 16 rumbos escoge el mejor: paredes, vacíos, avisos, charcos, compañeros
//   4. manos    → cargar, apuntar con error humano, soltar, golpear, empujar, dash, llamar
//   5. seguro   → jamás camina hacia un vacío aunque el plan lo pida
// Tiene su propio azar (rng), así que agregar o quitar bots no cambia el resto de la partida.
// ─────────────────────────────────────────────────────────────
import { DT, TAU, clamp, lerp, hyp, dist, dist2, angDelta, angHacia } from './mate.js';
import { Rng, mezcla } from './rng.js';
import { TUNING, JEFE_ID, dificultad } from './datos.js';
import { ruta, caminable } from './navega.js';
import { GENIO, conGenio } from './genios.js';
import { BURLA } from './burla.js';
import { planFut, tiraBalon, dashFut, paraMiPorteria } from './cascarita_bots.js';

const PT = TUNING.player, CT = TUNING.cap, N = 16;
const HUMANO = 0.17; // s: ni el más bueno reacciona antes que una persona atenta
const DX = [], DZ = [];
for (let k = 0; k < N; k++) { DX.push(Math.cos(k / N * TAU)); DZ.push(Math.sin(k / N * TAU)); }

export class Cerebro {
  constructor(m, i, difficulty) {
    this.m = m; this.i = i; this.J = m.J[i]; this.s = this.J.s;
    const g = m.stage ? null : GENIO[this.J.slot.char]; // en la historia los compañeros juegan parejo
    this.D = g ? conGenio(dificultad(difficulty), this.J.slot.char) : dificultad(difficulty);
    this.rng = new Rng(mezcla(m.cfg.seed >>> 0 || 1, 101 + i * 7));
    this.sal = { mx: 0, mz: 0, ax: 0, az: 0, fire: false, dash: false, hit: false, call: false };
    this.tip = { x: null, z: null, ataca: false, px: 0, pz: 0, empuja: false, lejos: 5, toca: false, solo: null, tipo: null };
    this.piso = { x: 0, z: 0 };
    this.t = 0;
    this.lado = this.rng.int(2) ? 1 : -1;
    // manías: cada bot pelea un poco distinto aunque tenga la misma dificultad
    this.valor = this.rng.range(0.25, 1);      // qué tanto se acerca
    this.gustoLatas = this.rng.range(0.6, 1.3);
    if (g) { this.valor = lerp(g.valor[0], g.valor[1], (this.valor - 0.25) / 0.75); this.gustoLatas *= g.latas; }
    this.fiesta = g ? g.burla : 0.3; this.bandero = g && this.D.bank > 0 ? g.banda || 0 : 0; this.kosV = this.s.kos;
    this.reinicia();
  }

  /** Vida nueva (ronda o reaparición). */
  reinicia() {
    this.espera = 1 + this.rng.int(8);
    this.meta = null; this.rutaP = null; this.rutaT = 0; this.rx = 0; this.rz = 0;
    this.obj = null; this.objT = 0;
    this.ux = 0; this.uz = 0; this.wx = 0; this.wz = 0;   // rumbo actual y deseado
    this.carga = 0; this.cargaT = 0; this.err = 0; this.apunta = this.s ? this.s.aim : 0; this.tiroAng = null; this.lateral = 0;
    this.sigTiro = this.t + this.rng.range(0.6, 2) / Math.max(0.6, this.D.rate);
    this.ladoT = this.t + this.rng.range(0.6, 1.8);
    this.visto = new Map();
    this.amen = null; this.lapso = 0;
    this.cercaT = 0; this.golpeT = 0; this.cazaT = 0; this.caza = false; this.torpeza = false; this.miedoT = 0; this.capA = 0;
    this.px = this.s ? this.s.x : 0; this.pz = this.s ? this.s.z : 0; this.quietoT = 0; this.zafa = 0; this.huye = null;
    this.banda = null; this.bandaK = 0; this.cazaVacio = false; this.sitio = null; this.sitioT = 0;
    this.duelo = false; this.tv = null; this.finta = 0; this.apuntado = false; this.baila = 0; this.ganas = 0; this.antojo = 0;
  }

  /** Probabilidad de no fijarse en el hueco (menos en Lata Caliente: sus rondas duran el triple). */
  get torpe() { const S = this.m.state; return S.playT < 4 ? 0 : this.D.torpe * (S.hot ? 0.3 : 1); } // recién salidos todos ven por dónde pisan

  // ── Entrada del tick ─────────────────────────────────────
  piensa() {
    const o = this.sal, S = this.m.state, s = this.s;
    o.fire = o.dash = o.hit = o.call = false; o.ax = o.az = 0;
    if (S.phase !== 'play' || !s.alive) { o.mx = o.mz = 0; this.carga = 0; return o; }
    this.t += DT;
    if (this.lapso > 0) this.lapso -= DT;
    else if (this.D.lapse > 0 && this.rng.chance(this.D.lapse * DT)) {
      this.lapso = this.rng.range(0.35, 0.9); this.torpeza = !this.m.stage && this.rng.chance(this.torpe);
      const l = hyp(this.wx, this.wz);
      // clavado viendo al otro: se va derecho a donde quería y no se fija en el hueco
      if (this.torpeza && l > 0.3) { this.ux = this.wx / l; this.uz = this.wz / l; this.espera = Math.max(this.espera, Math.round(this.lapso * 60)); this.zafa = this.lapso; }
    }
    this._percibe();
    if (--this.espera <= 0) {
      this.espera = Math.max(4, Math.round(this.D.plan * 60 * this.rng.range(0.85, 1.2)));
      this._planea();
      this._timon();
    }
    if (this._burla(o)) return o;
    this._atorado();
    this._manos(o);
    this._pies(o);
    return o;
  }

  /** Bailar un rato: casi siempre después de sacar a alguien, y nunca con una gorra encima. */
  _burla(o) {
    const s = this.s, m = this.m, D = this.D;
    if (this.baila > 0) {
      this.baila -= DT;
      if (!this.amen && !this.apuntado && s.stun <= 0 && s.push <= 0) { o.mx = o.mz = 0; return true; }
      this.baila = 0; return false;
    }
    if (s.kos > this.kosV) { this.kosV = s.kos; if (!m.stage && !m.fut && m.modo.id !== 'pinta' && this.rng.chance(this.fiesta * 0.55)) this.ganas = 2.5; }
    if (this.ganas <= 0) return false;
    this.ganas -= DT;
    if (!s.hasCap || s.gold || s.hot || s.charging || this.carga || this.amen || this.apuntado || s.push > 0 || s.stun > 0 || s.dash > 0) return false;
    let cerca = 99;
    for (const p of m.state.players) if (p.alive && m.rival(this.i, p.i)) { const d = dist(p.x, p.z, s.x, s.z); if (p.hasCap && d < 3) return false; if (d < cerca) cerca = d; } // tan pegado, ni loco
    if (cerca > BURLA.radio - 0.6 && this.ganas > 0.2) return false; // mejor donde lo vean: así trae premio
    this.ganas = 0; this.baila = BURLA.dura + 0.1 + (1 - Math.min(1, D.rate)) * 0.3;
    o.call = true; o.mx = o.mz = 0; return true;
  }

  // ── 1. Gorras que vienen ─────────────────────────────────
  _percibe() {
    const m = this.m, s = this.s;
    this.amen = null;
    if (this.lapso > 0) return;
    let peor = 9;
    for (let k = 0; k < m.C.length; k++) {
      const C = m.C[k], c = C.s;
      if (c.st === 'ground') continue;
      const de = c.st === 'deflect' ? c.by : c.owner;
      if (de === this.i || (de < JEFE_ID && !m.rival(de, this.i))) continue;
      const rx = s.x - c.x, rz = s.z - c.z;
      let vx = c.vx - s.vx * 0.5, vz = c.vz - s.vz * 0.5;
      const vuelve = c.st === 'return' || c.st === 'recall', w = vuelve ? m.actor(c.owner) : null;
      if (w) { // la que regresa no va a donde apunta: va a la cabeza de su dueño
        const dx = w.x - c.x, dz = w.z - c.z, l = hyp(dx, dz) || 1, v = Math.max(10, hyp(c.vx, c.vz));
        if (rx * dx + rz * dz > l * (l + 0.9)) continue; // ya no llega hasta acá
        vx = lerp(c.vx, dx / l * v, 0.7) - s.vx * 0.5; vz = lerp(c.vz, dz / l * v, 0.7) - s.vz * 0.5;
      }
      const v2 = vx * vx + vz * vz;
      if (v2 < 16) continue;
      const tt = (rx * vx + rz * vz) / v2;
      if (tt < -0.02 || tt > 0.75) continue;
      if (c.st === 'out' && C.t + tt > C.out + 0.05) continue; // no le alcanza
      const lx = rx - vx * tt, lz = rz - vz * tt, falla = hyp(lx, lz);
      const ancho = c.r + PT.radius + 0.3 + (c.power === 'tatuaje' ? 0.9 : 0);
      if (falla > ancho) continue;
      const clave = c.id * 1e7 + (m.state.tick - Math.round(C.t / DT));
      let q = this.visto.get(clave);
      if (!q) {
        const r = this.rng.next();
        q = { t: this.t + Math.max(HUMANO, this.D.reaction * this.rng.range(0.75, 1.25) * (this.apuntado || vuelve ? 0.55 : 1)), que: // si ya lo veía venir reacciona antes
          r < this.D.deflect || this.paso === 'desviar' ? 'desvia' : r < this.D.deflect + this.D.dodge + (this.duelo ? 0.12 : 0) ? 'esquiva' : 'nada' };
        if (this.visto.size > 24) this.visto.clear();
        this.visto.set(clave, q);
      }
      if (this.t < q.t + (m.K.oscuro ? 0.05 : 0) || q.que === 'nada') continue; // a oscuras se tarda más en verla
      if (tt < peor) { peor = tt; this.amen = { C, tt, falla, lx, lz, que: q.que, v: Math.sqrt(v2) }; }
    }
  }

  // ── 2. Plan ──────────────────────────────────────────────
  _planea() {
    const m = this.m, S = m.state, s = this.s, D = this.D;
    this.pref = s.hasCap ? lerp(D.dist + 1, D.dist - 1.4, this.valor) : D.dist + 0.8;
    this.quiere = false; this.libreTiro = false; this.lateral = 0; this.guarda = null;
    this.meta = null; this.cazaVacio = false; this.correr = false; this.soloGolpe = false; this.pega = null;
    // te están apuntando: cambiar de lado seguido para que no te lean
    this.apuntado = false;
    if (!m.stage) for (const p of S.players) if (p.charging && p.alive && m.rival(this.i, p.i) && dist2(p.x, p.z, s.x, s.z) < 121 && Math.abs(angDelta(p.aim, Math.atan2(s.z - p.z, s.x - p.x))) < 0.35) {
      this.apuntado = true;
      if (p.charge > 0.25 && dist2(p.x, p.z, s.x, s.z) < 49 && s.dashCd <= 0 && this.rng.chance(D.dodge * 0.22)) this.finta = 3;
    }
    if (this.apuntado && this.ladoT > this.t + 0.7) this.ladoT = this.t + this.rng.range(0.2, 0.7);
    if (this.t > this.ladoT) { this.lado = this.rng.chance(0.75) ? -this.lado : this.lado; this.ladoT = this.t + this.rng.range(0.7, 2.1); }

    if (m.stage) this._planCoop();
    else {
      this._eligeRival();
      switch (m.modo.id) {
        case 'pinta': this._planPinta(); break;
        case 'dorada': this._planDorada(); break;
        case 'lata': this._planLata(); break;
        case 'cascarita': this.vuela = this.patea = this.derechito = false; planFut(this); break;
        default: this._planPelea();
      }
    }
    this._latas();
    this._gorraPerdida();
    this._hacia();
    this._peligroAqui();
    if (D.speed < 1 && this.rng.chance(0.06)) { this.wx *= 0.2; this.wz *= 0.2; } // el fácil a veces duda
  }

  _eligeRival() {
    const m = this.m, S = m.state, s = this.s, P = S.players;
    let best = null, bs = 1e9;
    for (const p of P) {
      if (!p.alive || !m.rival(this.i, p.i)) continue;
      const d = dist(p.x, p.z, s.x, s.z);
      let sc = d - (p.hasCap ? 0 : 1.6) - (p === this.obj ? 1.8 : 0) + (p.invuln > 0.5 ? 4 * this.D.lead : 0); // fijarse en quién sigue protegido es de los buenos
      if (!m.esc.los(s.x, s.z, p.x, p.z)) sc += 2.5;
      for (const J of m.J) if (J.brain && J.brain !== this && J.brain.obj === p && J.s.alive) sc += 1.1; // que no todos le caigan al mismo
      if (p.gold) sc -= 7;
      if (s.hot && p.i === m.hotImmune && m.hotImmuneT > 0) sc += 6;
      if (sc < bs) { bs = sc; best = p; }
    }
    this.obj = best;
  }

  _planPelea() {
    const m = this.m, s = this.s, p = this.obj;
    if (!p) { this.meta = [0, 1.6]; return; }
    if (m.K.golpe) { // carta «A mano limpia»: entrar, pegar y salirse mientras se recupera el brazo
      if (this.t > (this.entraT || 0)) { this.entra = !this.entra; this.entraT = this.t + (this.entra ? this.rng.range(0.5, 1.1) : this.rng.range(0.5, 1.7)); }
      const va = this.entra && s.hitCd <= 0.05 && p.invuln <= 0.1;
      this.pega = p; this.pref = va ? 1.2 : 3.9;
      this.correr = va && dist2(p.x, p.z, s.x, s.z) > 9;
      return;
    }
    // uno contra uno: toda la atención en el otro, así que ambos se cuidan más y miden sus tiros
    this.duelo = m.state.players.reduce((n, q) => n + (q.alive && m.rival(this.i, q.i) ? 1 : 0), 0) === 1;
    if (this.duelo) this.pref += 1.7;
    this.quiere = true;
    this.pega = p;
    if (s.hasCap && !p.hasCap && p.invuln <= 0) this.pref = lerp(4.2, 1.2, this.valor); // está desarmado: encima
    this._cazaAlVacio(p);
  }

  /** Sin gorra y con el rival a un empujón (2.5 m) de un hueco: ponerse del otro lado y aventarlo. */
  _cazaAlVacio(p) {
    const e = this.m.esc, s = this.s, D = this.D;
    if (s.hasCap || !e.voids.length || p.invuln > 0) return;
    if (dist(p.x, p.z, s.x, s.z) > D.pit * 0.75 || e.orilla(p.x, p.z) > 2.5) return;
    if (this.cazaT < this.t) { this.cazaT = this.t + 1.2; this.caza = this.rng.chance(D.pitChance); }
    if (!this.caza) return;
    let bs = 5.5, bx = 0, bz = 0;
    for (let k = 0; k < N; k++) {
      if (e.enVacio(p.x + DX[k] * PT.shoveDist, p.z + DZ[k] * PT.shoveDist, 0.12) < 0) continue;
      const x = p.x - DX[k] * 1.4, z = p.z - DZ[k] * 1.4, d = dist(x, z, s.x, s.z);
      if (d < bs && e.libre(x, z, 0.5, 0.05)) { bs = d; bx = x; bz = z; }
    }
    if (bs === 5.5) return;
    this.meta = [bx, bz]; this.cazaVacio = true; this.correr = bs > 2;
  }

  _planPinta() {
    const m = this.m, S = m.state, s = this.s, p = this.obj, B = m.barda, yo = B.dueno(this.i);
    this.quiere = true; this.pref = 4.5;
    const cerca = p && dist(p.x, p.z, s.x, s.z) < 8 && m.esc.los(s.x, s.z, p.x, p.z) && p.invuln <= 0;
    if (cerca) this.pega = p;
    // sin rival a tiro: pintar hacia donde haya más piso ajeno
    if (s.hasCap && (!cerca || this.rng.chance(0.35))) {
      let ba = 0, bs = -1;
      const a0 = this.rng.next() * TAU;
      for (let k = 0; k < 12; k++) {
        const a = a0 + k / 12 * TAU, n = this._pisoAjeno(s.x, s.z, a, 9, yo) * (cerca && Math.abs(angDelta(a, Math.atan2(p.z - s.z, p.x - s.x))) < 0.3 ? 1.6 : 1);
        if (n > bs) { bs = n; ba = a; }
      }
      this.tiroAng = ba; this.libreTiro = true;
    }
    if (this.t > this.sitioT || !this.sitio || dist2(s.x, s.z, this.sitio[0], this.sitio[1]) < 2) {
      let bs = -1e9;
      for (let k = 0; k < 9; k++) {
        const q = m.esc.puntoLibre(this.rng, 0.6, 0.8);
        let n = 0;
        for (let a = 0; a < 6; a++) n += this._pisoAjeno(q[0], q[1], a / 6 * TAU, 3.5, yo);
        const sc = n * 1.2 - dist(q[0], q[1], s.x, s.z) * 0.5;
        if (sc > bs) { bs = sc; this.sitio = q; }
      }
      this.sitioT = this.t + 3;
    }
    if (!cerca) this.meta = this.sitio;
  }

  /** Cuántas celdas que no son mías hay sobre un rayo (muestreo cada 0.75 m a lo ancho del trazo). */
  _pisoAjeno(x, z, a, largo, yo) {
    const e = this.m.esc, P = this.m.state.paint, B = this.m.barda, c = Math.cos(a), n = Math.sin(a);
    let t = 0;
    for (let d = 0.8; d < largo; d += 0.75) {
      const px = x + c * d, pz = z + n * d;
      if (e.capHit(px, pz, CT.radius, this.i, x, z)) break;
      for (const l of [0, 0.5]) {
        const i = Math.floor((px - n * l - B.x0) / B.c), j = Math.floor((pz + c * l - B.z0) / B.c);
        if (i < 0 || j < 0 || i >= P.w || j >= P.h) continue;
        const k = j * P.w + i;
        if (B.pintable[k] && P.cells[k] !== yo) t += P.cells[k] ? 1.25 : 1;
      }
    }
    return t;
  }

  _planDorada() {
    const m = this.m, S = m.state, s = this.s, g = S.gold;
    if (!g) return this._planPelea();
    if (s.gold) { this._escapa(); return; }
    if (g.holder < 0) {
      const d = dist(g.x, g.z, s.x, s.z);
      this.quiere = true; this.pega = this.obj;
      // si otro va a llegar antes, mejor tirarle a quien la va a agarrar
      const o = this.obj, od = o ? dist(g.x, g.z, o.x, o.z) : 99;
      if (d < od + 2.5 || !s.hasCap || this.valor > 0.5) { this.meta = [g.x, g.z]; this.correr = d > 2.5 && d < 7; }
      return;
    }
    const h = S.players[g.holder];
    if (m.rival(this.i, h.i)) {
      this.obj = h; this.pega = h; this.quiere = true;
      this.pref = s.hasCap ? lerp(4.5, 2, this.valor) : 2.4; // el dorado no puede tirar: hay que irle encima
      if (!s.hasCap) this._cazaAlVacio(h);
      this.correr = dist(h.x, h.z, s.x, s.z) > 6;
    } else { // cuida al compañero que la trae
      this.quiere = true; this.pega = this.obj;
      const o = this.obj;
      if (o) { const d = dist(o.x, o.z, h.x, h.z) || 1; this.meta = [h.x + (o.x - h.x) / d * 2.2, h.z + (o.z - h.z) / d * 2.2]; }
    }
  }

  /** Correr de todos: puntos al azar, el que quede más lejos de los rivales y con salida. */
  _escapa() {
    const m = this.m, s = this.s, e = m.esc;
    let bs = -1e9, bq = null;
    const prueba = (x, z) => {
      let c = 99, suma = 0;
      for (const p of m.state.players) if (p.alive && m.rival(this.i, p.i)) {
        const d = dist(p.x, p.z, x, z); if (d < c) c = d; suma += Math.min(d, 9);
        // no pasar junto a alguien para llegar
        const l = Math.max(0.01, dist(x, z, s.x, s.z)), t = clamp(((p.x - s.x) * (x - s.x) + (p.z - s.z) * (z - s.z)) / (l * l), 0, 1);
        if (dist2(s.x + (x - s.x) * t, s.z + (z - s.z) * t, p.x, p.z) < 6) suma -= 5;
      }
      const sc = Math.min(c, 8) * 1.4 + suma * 0.3 + Math.min(e.holgura(x, z), 2.5) + (this.sitio && this.sitio[0] === x ? 1.5 : 0) - (this._riesgo(x, z, 0.7) ? 8 : 0);
      if (sc > bs) { bs = sc; bq = [x, z]; }
    };
    if (this.sitio && dist2(this.sitio[0], this.sitio[1], s.x, s.z) > 1.5) prueba(this.sitio[0], this.sitio[1]);
    for (let k = 0; k < 10; k++) { const q = e.puntoLibre(this.rng, 0.7, 0.9); prueba(q[0], q[1]); }
    this.sitio = bq; this.meta = bq;
    this.pega = this.obj; this.soloGolpe = true;
    if (this.obj && dist2(this.obj.x, this.obj.z, s.x, s.z) < 10) this.correr = true;
  }

  _planLata() {
    const m = this.m, S = m.state, s = this.s, H = S.hot;
    if (s.hot && this.obj) {
      this.quiere = true; this.pega = this.obj; this.pref = 1; this.correr = true;
      return;
    }
    const h = H ? S.players[H.holder] : null;
    this.quiere = false;
    if (h && h.alive) {
      const d = dist(h.x, h.z, s.x, s.z);
      if (d < 8.5) this._escapa(); else { this.meta = null; this.obj = h; this.pref = 9; }
      this.soloGolpe = false; this.pega = null;
      // sin gorra o con ella, empujar al que se deje cerca de un hueco también es jugar
      if (!s.hasCap && this.obj && this.obj !== h) this._cazaAlVacio(this.obj);
    }
  }

  // ── Cooperativo (historia y aguante) ─────────────────────
  _planCoop() {
    const m = this.m, S = m.state, s = this.s, tip = this.tip;
    this.quiere = true;
    let foe = null, bs = 1e9;
    const val = m.etapa.valioso;
    for (const F of m.F) {
      const f = F.s;
      if (!f.alive || f.act === 'nace') continue;
      const d = dist(f.x, f.z, s.x, s.z);
      let sc = d - (f === this.obj ? 1.5 : 0) + (m.esc.los(s.x, s.z, f.x, f.z) ? 0 : 2);
      if (val) sc += Math.min(6, dist(f.x, f.z, val.x, val.z)) * 0.5 - (F.meta ? 2 : 0);
      if (f.type === 'escudo' && this._deFrente(f)) sc += 1.5;
      for (const J of m.J) if (J.brain && J.brain !== this && J.brain.obj === f && J.s.alive) sc += 1.4;
      if (sc < bs) { bs = sc; foe = f; }
    }
    m.etapa.consejo(s, tip);
    const paso = m.etapa.type === 'tutorial' ? S.objective.step : null;
    this.paso = paso;
    if (tip.x !== null && tip.toca) { // ir por algo (gotas, marcas, latas)
      this.meta = [tip.x, tip.z]; this.obj = foe; this.pega = foe; this.correr = true;
      if (foe && dist(foe.x, foe.z, s.x, s.z) < 3.4) this.pref = 3;
      return;
    }
    if (m.jefe && m.jefe.vivo()) {
      const b = S.boss;
      m.jefe.consejo(s, tip);
      if (tip.empuja) { this.obj = b; this.pega = b; this.meta = [tip.x, tip.z]; this.correr = true; return; }
      if (foe && !b.vuln && dist(foe.x, foe.z, s.x, s.z) < 8 && !tip.ataca) { this.obj = foe; this.pega = foe; this.pref = 4.5; return; }
      this.obj = tip.ataca && (tip.px !== b.x || tip.pz !== b.z) ? { x: tip.px, z: tip.pz, vx: 0, vz: 0, parte: true, r: 0.55 } : b;
      this.quiere = tip.ataca;
      this.pega = b.vuln ? b : null;
      this.pref = tip.lejos;
      if (tip.x !== null) this.meta = this._dentro(tip.x, tip.z);
      return;
    }
    this.obj = foe; this.pega = foe;
    if (foe) {
      this.pref = s.hasCap ? 5 : 6.5;
      if (foe.type === 'escudo' && this._deFrente(foe)) this._rodeaEscudo(foe);
      if (foe.type === 'caja' && foe.act === 'avisa') this.pref = 6;
      if (val && dist(s.x, s.z, val.x, val.z) > (tip.tipo === 'cuida' ? tip.lejos + 4 : 8)) this.meta = this._dentro(val.x, val.z);
      if (val && m.etapa.type === 'escolta') { const dv = dist(s.x, s.z, val.x, val.z); if (dv > 2.6 && dist(foe.x, foe.z, val.x, val.z) > 4) this.meta = [val.x, val.z]; }
      return;
    }
    if (tip.x !== null && tip.tipo === 'cuida') { if (dist(tip.x, tip.z, s.x, s.z) > tip.lejos) this.meta = [tip.x, tip.z]; this.quiere = false; return; }
    if (tip.ataca) { // blancos y muñecos
      if (tip.solo === 'vacio' && m.J.some((J) => J.brain && J.i < this.i && J.s.alive)) { this.meta = this._dentro(0, 1.5 * this.i - 3); this.quiere = false; return; } // uno empuja, los demás no estorban
      if (tip.solo === 'vacio') { this.meta = [tip.x, tip.z]; this.obj = { x: tip.px, z: tip.pz, vx: 0, vz: 0, prop: true, r: 0.5 }; this.pega = this.obj; this.quiere = false; return; }
      this.obj = { x: tip.px, z: tip.pz, vx: 0, vz: 0, prop: true, solo: tip.solo, r: 0.5 };
      if (tip.solo === 'zaz') { this.meta = [tip.px, tip.pz]; this.pega = this.obj; this.quiere = false; return; }
      this.pref = 5;
      if (tip.solo === 'banda') { this.libreTiro = true; this.tiroAng = null; this._buscaSitioBanda(); } else if (m.etapa.type === 'blancos') this._blancoSuelto();
      return;
    }
    this.quiere = false;
    if (S.boss || !m.F.length) this.meta = this._dentro(0, 2.2);
  }

  /** Entre varios blancos, el primero al que de verdad se le pueda tirar (los de banda se dejan para el final). */
  _blancoSuelto() {
    const s = this.s, m = this.m;
    let best = null, bs = 1e9;
    for (const p of m.state.props) {
      if (p.type !== 'blanco' || p.hp <= 0) continue;
      const otro = m.J.some((J) => J.brain && J.brain !== this && J.brain.obj && J.brain.obj.id === p.id);
      const sc = dist(p.x, p.z, s.x, s.z) + (p.solo ? 30 : 0) + (m.esc.los(s.x, s.z, p.x, p.z, 0.35) ? 0 : 5) + (otro ? 6 : 0);
      if (sc < bs) { bs = sc; best = p; }
    }
    if (best) this.obj = { x: best.x, z: best.z, vx: 0, vz: 0, prop: true, solo: best.solo, r: 0.5, id: best.id };
    if (best && best.solo === 'banda') { this.libreTiro = true; this.tiroAng = null; this._buscaSitioBanda(); }
  }

  _buscaSitioBanda() {
    const s = this.s, o = this.obj;
    if (!this.sitio || this.t > this.sitioT) {
      this.sitioT = this.t + 1.7; this.bandaK = 0;
      const e = this.m.esc;
      this.sitio = e.puntoLibre(this.rng, 0.7, 0.8, (x, z) => { const d = dist(x, z, o.x, o.z); return d > 2.5 && d < 8 && dist(x, z, s.x, s.z) < 7; });
    }
    if (dist2(s.x, s.z, this.sitio[0], this.sitio[1]) > 0.5) this.meta = this.sitio; else this.detente = true;
  }

  _deFrente(f) { return f.act !== 'aturdido' && Math.abs(angDelta(f.face, Math.atan2(this.s.z - f.z, this.s.x - f.x))) < 1.5; }

  /** Al escudo se le tira por un lado y se camina para que la gorra le pegue al regresar. */
  _rodeaEscudo(f) {
    const s = this.s, d = dist(f.x, f.z, s.x, s.z) || 1;
    if (s.hasCap) { this.lateral = this.lado * Math.asin(clamp(1.35 / d, 0, 0.9)); this.pref = 3.6; } else {
      // la gorra anda del otro lado: moverse hacia el lado contrario al que se tiró
      this.pref = 4.2; this.ladoT = this.t + 0.4;
    }
  }

  _dentro(x, z) {
    const e = this.m.esc, p = { x, z };
    e.resolve(p, 0.8, true);
    return [p.x, p.z];
  }

  // ── Latas y gorra tirada ─────────────────────────────────
  _latas() {
    const S = this.m.state, s = this.s;
    if (!S.cans.length || this.paso || s.gold || (s.hot && S.hot)) return;
    if (this.meta && (this.correr || this.cazaVacio) && !this.m.stage) return;
    let best = null, bs = 8.5 * this.gustoLatas;
    for (const c of S.cans) {
      if (c.type === 'bordado' ? s.shield : s.power === c.type) continue;
      let d = dist(c.x, c.z, s.x, s.z) + (s.power && c.type !== 'bordado' ? 4 : 0);
      for (const p of S.players) if (p.alive && p !== s) {
        const o = dist(c.x, c.z, p.x, p.z);
        if (o < d - 1.5) d += this.m.rival(this.i, p.i) ? 2 : 6;
      }
      if (d < bs) { bs = d; best = c; }
    }
    if (best) { this.meta = [best.x, best.z]; this.aLata = true; } else this.aLata = false;
  }

  _gorraPerdida() {
    const J = this.J, s = this.s, C = J.cap;
    this.llamala = false;
    if (s.hasCap || J.sinGorra || !C.viva) return;
    if (C.s.st === 'ground') {
      if (!this.capA) this.capA = this.t + this.D.reaction * this.rng.range(0.8, 1.8) + (this.D.lapse > 0.1 ? 0.5 : 0.1);
      if (this.t >= this.capA) this.llamala = true;
    } else this.capA = 0;
  }

  // ── De plan a rumbo ──────────────────────────────────────
  _hacia() {
    const m = this.m, e = m.esc, s = this.s, o = this.obj;
    let wx = 0, wz = 0;
    this.derecho = false;
    if (this.meta) {
      const [gx, gz] = this._camino(this.meta[0], this.meta[1]);
      const dx = gx - s.x, dz = gz - s.z, d = hyp(dx, dz);
      if (d > 0.12) { const k = Math.min(1, d / 0.7) * 1.4; wx = dx / d * k; wz = dz / d * k; }
    } else if (this.detente) { /* quieto: está apuntando un tiro de banda */ } else if (o) {
      const dx = o.x - s.x, dz = o.z - s.z, d = hyp(dx, dz) || 0.01, ux = dx / d, uz = dz / d;
      const ve = e.los(s.x, s.z, o.x, o.z, 0.45);
      if (!ve || d > this.pref + 4) { // rodear hasta verlo
        const [gx, gz] = this._camino(o.x, o.z), ax = gx - s.x, az = gz - s.z, l = hyp(ax, az) || 1;
        // con el otro armado se llega culebreando, no derechito
        const z = o.hasCap && d < 13 && !this.correr ? this.lado * 0.75 : 0;
        wx = ax / l - az / l * z; wz = az / l + ax / l * z;
      } else {
        const q = clamp((d - this.pref) / 1.8, -1.15, 1.15), k = this.apuntado ? 1.1 : Math.abs(q) > 0.95 ? 0.45 : 0.85;
        wx = ux * q - uz * this.lado * k; wz = uz * q + ux * this.lado * k;
      }
      // no pelear pegado a la pared
      const mx = e.hw - 2.2, mz = e.hd - 2;
      if (Math.abs(s.x) > mx) wx -= Math.sign(s.x) * (Math.abs(s.x) - mx) * 0.55;
      if (Math.abs(s.z) > mz) wz -= Math.sign(s.z) * (Math.abs(s.z) - mz) * 0.6;
    }
    this.detente = false;
    if (m.state.sudden && Math.abs(s.x) > e.hw - 3) wx -= Math.sign(s.x) * 1.2;
    // aire: a menos de ~5 m de alguien con gorra no hay reflejo que alcance
    if (!m.stage && !this.cazaVacio && !this.meta) for (const p of m.state.players) {
      if (!p.alive || !p.hasCap || p.gold || !m.rival(this.i, p.i)) continue;
      const dx = s.x - p.x, dz = s.z - p.z, d = hyp(dx, dz) || 0.01, lim = this.D.dist - 1.2 - this.valor * 1.2;
      if (d < lim) { const k = (1 - d / lim) * 3; wx += dx / d * k; wz += dz / d * k; }
    }
    // que no se encimen los del mismo bando
    for (const p of m.state.players) {
      if (p === s || !p.alive || m.rival(this.i, p.i)) continue;
      const dx = s.x - p.x, dz = s.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 < 4 && d2 > 1e-4) { const d = Math.sqrt(d2); wx += dx / d * (2 - d) * 0.5; wz += dz / d * (2 - d) * 0.5; }
    }
    this.wx = wx; this.wz = wz;
  }

  /** Siguiente punto del camino hacia (gx,gz). */
  _camino(gx, gz) {
    const m = this.m, e = m.esc, s = this.s, P = m.peligros.portales;
    if (this.rutaP && this.t < this.rutaT && dist2(gx, gz, this.rx, this.rz) < 4) {
      const q = this.rutaP[0];
      if (!q[2] && this.rutaP.length > 1 && dist2(q[0], q[1], s.x, s.z) < 0.35) this.rutaP.shift();
      else if (this.rutaP.length > 1 && !q[2] && !this.rutaP[1][2] && caminable(e, s.x, s.z, this.rutaP[1][0], this.rutaP[1][1])) this.rutaP.shift();
      const u = this.rutaP[0];
      if (u[2]) { this.derecho = dist2(u[0], u[1], s.x, s.z) < 6; if (this.J.portalCd > 0 || this._bocaOcupada(P)) { this.rutaP = null; return [gx, gz]; } }
      return u;
    }
    if (caminable(e, s.x, s.z, gx, gz)) { this.rutaP = null; return [gx, gz]; }
    const lejos = P && this.J.portalCd <= 0 && m.state.playT > 3 && dist2(gx, gz, s.x, s.z) > 81;
    this.rutaP = ruta(e, s.x, s.z, gx, gz, lejos ? P : null);
    if (lejos && this.rutaP && this._bocaOcupada(P)) this.rutaP = ruta(e, s.x, s.z, gx, gz, null);
    this.rutaT = this.t + this.rng.range(0.7, 1.1); this.rx = gx; this.rz = gz;
    if (!this.rutaP || !this.rutaP.length) { this.rutaP = null; return [gx, gz]; }
    return this.rutaP[0];
  }

  /** ¿Hay un rival esperando justo donde saldría por la cripta? Entonces mejor a pie. */
  _bocaOcupada(P) {
    const m = this.m, u = this.rutaP.find((q) => q[2]);
    if (!u) return false;
    let a = P[0];
    for (const q of P) if (dist2(q.x, q.z, u[0], u[1]) < dist2(a.x, a.z, u[0], u[1])) a = q;
    const b = P[a.to];
    return m.state.players.some((p) => p.alive && m.rival(this.i, p.i) && dist2(p.x, p.z, b.x, b.z) < 25);
  }

  // ── Peligros del piso ────────────────────────────────────
  /** Todo lo que puede doler en un punto: arena, avisos (también los de lo que va a salir volando) y embestidas. */
  _riesgo(x, z, r) {
    const m = this.m, S = m.state;
    let n = m.peligros.riesgo(x, z, r);
    for (let k = 0; k < S.tele.length; k++) if (m.enAviso(S.tele[k], x, z, r)) n++;
    for (let k = 0; k < S.puddles.length; k++) {
      const p = S.puddles[k];
      if (p.kind === 'ink' && m.rival(p.owner, this.i) && dist2(x, z, p.x, p.z) < (2 + r) ** 2) n++;
    }
    if (S.drop && dist2(x, z, S.drop.x, S.drop.z) < (1.1 + r) ** 2) n++;
    if (S.boss && S.boss.hp > 0) n += this._embiste(S.boss, S.boss.r + 0.35, x, z, r);
    for (let k = 0; k < S.foes.length; k++) { const f = S.foes[k]; if (f.act === 'ataca' && f.alive) n += this._embiste(f, 0.95, x, z, r); }
    return n;
  }

  /** Lo que ya viene corriendo barre un pasillo hacia adelante. */
  _embiste(b, a, x, z, r) {
    const v = hyp(b.vx, b.vz);
    if (v < 7) return 0;
    const ux = b.vx / v, uz = b.vz / v, dx = x - b.x, dz = z - b.z, ad = dx * ux + dz * uz;
    return ad > -1 && ad < 13 && Math.abs(-dx * uz + dz * ux) < a + r ? 1 : 0;
  }

  /** Si donde está parado va a doler, busca la salida más corta (tarda en darse cuenta, como cualquiera). */
  _peligroAqui() {
    const s = this.s, e = this.m.esc;
    if (this._riesgo(s.x, s.z, PT.radius * 0.55 + 0.12) === 0) { this.huye = null; this.miedoT = 0; return; }
    if (!this.miedoT) this.miedoT = this.t + this.D.reaction * this.rng.range(0.6, 1.1);
    if (this.t < this.miedoT) { this.espera = Math.min(this.espera, 4); return; }
    let bs = 1e9, bk = null;
    for (const r of [1.2, 2.2, 3.4, 4.8, 6.4]) {
      for (let k = 0; k < N; k++) {
        const x = s.x + DX[k] * r, z = s.z + DZ[k] * r;
        if (e.holgura(x, z) < 0.55 || e.orilla(x, z) < 0.4) continue;
        if (this._riesgo(x, z, 0.6)) continue;
        if (!caminable(e, s.x, s.z, x, z)) continue;
        const sc = r - (DX[k] * this.wx + DZ[k] * this.wz) * 0.35 - (DX[k] * this.ux + DZ[k] * this.uz) * 0.35;
        if (sc < bs) { bs = sc; bk = [x, z, r]; }
      }
      if (bk) break;
    }
    this.huye = bk;
    this.espera = Math.min(this.espera, 5);
    if (bk) { const l = bk[2]; this.wx = (bk[0] - s.x) / l * 1.6; this.wz = (bk[1] - s.z) / l * 1.6; this.derecho = true; }
  }

  // ── 3. Timón ─────────────────────────────────────────────
  _timon() {
    const s = this.s, e = this.m.esc, wx = this.wx, wz = this.wz, l = hyp(wx, wz);
    if (l < 0.12) { this.ux = this.uz = 0; return; }
    if (this.derecho) { this.ux = wx / l * Math.min(1, l); this.uz = wz / l * Math.min(1, l); return; }
    const hayVacio = e.voids.length > 0, S = this.m.state, cafe = S.arena === 'cafe', gris = S.puddles.length > 0;
    const aqui = this.huye !== null;
    let best = -1, bs = -1e9;
    for (let k = 0; k < N; k++) {
      const dx = DX[k], dz = DZ[k];
      let sc = (dx * wx + dz * wz) / l * 1.6 + (dx * this.ux + dz * this.uz) * 0.3;
      const x1 = s.x + dx * 0.75, z1 = s.z + dz * 0.75, x2 = s.x + dx * 1.5, z2 = s.z + dz * 1.5;
      const h1 = e.holgura(x1, z1), h2 = e.holgura(x2, z2);
      sc -= h1 < 0.5 ? 1.5 : h1 < 0.8 ? 0.35 : 0;
      sc -= h2 < 0.45 ? 0.55 : 0;
      if (hayVacio) {
        const o1 = e.orilla(x1, z1), o2 = e.orilla(x2, z2);
        sc -= o1 < 0.3 ? 5 : o1 < 0.6 ? 0.7 : 0;
        sc -= o2 < 0.25 ? 2 : 0;
        if (e.orilla(s.x + dx * 2.2, s.z + dz * 2.2) < 0.1) sc -= 0.5;
      }
      if (!aqui) sc -= Math.min(2, this._riesgo(x1, z1, 0.6)) * 2.4 + Math.min(1, this._riesgo(x2, z2, 0.6)) * 0.9;
      else sc -= Math.min(2, this._riesgo(x2, z2, 0.5)) * 0.8;
      if (gris) for (const p of S.puddles) if (p.kind !== 'ink' && dist2(p.x, p.z, x2, z2) < (p.r + 0.3) ** 2) sc -= cafe ? 0.9 : 0.6;
      if (sc > bs) { bs = sc; best = k; }
    }
    const f = Math.min(1, l);
    this.ux = DX[best] * f; this.uz = DZ[best] * f;
    // rumbo fino: si lo deseado no estorba, úsalo tal cual (evita el zigzag de los 16 rumbos)
    if ((DX[best] * wx + DZ[best] * wz) / l > 0.97) { this.ux = wx / l * f; this.uz = wz / l * f; }
  }

  /** ¿Lleva rato queriendo moverse sin lograrlo? Zafarse con un rumbo libre al azar. */
  _atorado() {
    const s = this.s;
    if (this.zafa > 0) { this.zafa -= DT; return; }
    this.quietoT += DT;
    if (this.quietoT < 0.8) return;
    this.quietoT = 0;
    const d = dist(s.x, s.z, this.px, this.pz);
    this.px = s.x; this.pz = s.z;
    if (d > 0.45 || hyp(this.ux, this.uz) < 0.3) return;
    const e = this.m.esc, k0 = this.rng.int(N);
    for (let k = 0; k < N; k++) {
      const a = (k0 + k * 5) % N, x = s.x + DX[a] * 1.8, z = s.z + DZ[a] * 1.8;
      if (caminable(e, s.x, s.z, x, z)) { this.ux = DX[a]; this.uz = DZ[a]; this.zafa = 0.45; this.espera = 28; this.rutaP = null; this.sitio = null; return; }
    }
  }

  // ── 4. Manos ─────────────────────────────────────────────
  _manos(o) {
    const m = this.m, s = this.s, J = this.J, t = this.t;
    if (this.lapso > 0) { if (this.carga) { o.fire = true; this._pon(o, this.apunta); } return; }
    if (s.stun > 0 || s.push > 0) { if (this.carga && s.hasCap) this.carga = 0; return; }
    if (this.paso === 'dash' && s.dashCd <= 0) o.dash = true;
    if (this._defiende(o)) return;
    if (this.llamala) { o.call = true; this.llamala = false; this.capA = 0; }
    if (m.fut && this.pega === m.fut.b && paraMiPorteria(this)) this.pega = null;
    if (this._cuerpo(o)) return;
    if (m.fut) dashFut(this, o);
    if (!m.fut || !tiraBalon(this, o)) this._tira(o);
    if (this.finta > 0) { // quiebre: dash de lado cuando ya casi te tiran
      this.finta = 0;
      const l = hyp(this.ux, this.uz), torpe = !m.stage && this.rng.chance(this.torpe);
      if (l > 0.5 && (this._dashSeguro(this.ux / l, this.uz / l) || torpe)) o.dash = true;
    }
    if ((this.correr || this.cazaVacio) && !this.carga && s.dashCd <= 0 && !o.dash) this._dashHacia(o);
  }

  _pon(o, a) { o.ax = Math.cos(a); o.az = Math.sin(a); }

  /** ¿Cae bien un dash en esa dirección? (sin vacíos, sin avisos, sin pared enfrente) */
  _dashSeguro(ux, uz, d = 3.3) {
    const e = this.m.esc, s = this.s, K = this.m.K;
    if (K.dashT !== 1) d *= K.dashT * K.dashV;
    if (K.hielo) d += 1.4; // después del dash se sigue patinando
    for (let k = 1; k <= 6; k++) {
      const x = s.x + ux * d * k / 6, z = s.z + uz * d * k / 6;
      if (e.holgura(x, z) < 0.42) return k > 4 && e.orilla(x, z) > 0.5;
      if (k >= 5 && (e.orilla(x, z) < 0.45 || this._riesgo(x, z, 0.5))) return false;
    }
    return true;
  }

  _dashHacia(o) {
    const s = this.s, l = hyp(this.ux, this.uz);
    if (l < 0.5 || this.rng.chance(this.cazaVacio ? 0.8 : 0.93)) return;
    const ux = this.ux / l, uz = this.uz / l;
    if (this.meta && dist2(this.meta[0], this.meta[1], s.x, s.z) < (this.cazaVacio ? 5 : 8)) return;
    if (this._dashSeguro(ux, uz)) o.dash = true;
  }

  /** Gorras enemigas y avisos: desviar, esquivar o hacerse a un lado. true = manos ocupadas. */
  _defiende(o) {
    const s = this.s, A = this.amen, D = this.D;
    if (this.huye && s.dashCd <= 0 && s.dash <= 0) { // el aviso está por cumplirse: dash
      let queda = 9;
      for (const T of this.m.state.tele) if (this.m.enAviso(T, s.x, s.z, 0.4)) queda = Math.min(queda, T.dur - T.t);
      const corriendo = queda === 9;
      const falta = this.huye[2] / PT.speed + 0.12;
      if (queda < falta || (corriendo && this.rng.chance(0.12))) {
        const l = this.huye[2], ux = (this.huye[0] - s.x) / l, uz = (this.huye[1] - s.z) / l;
        if (this._dashSeguro(ux, uz, 3)) { o.dash = true; this.ux = ux; this.uz = uz; }
      }
    }
    if (!A) return false;
    const c = A.C.s, d = dist(c.x, c.z, s.x, s.z);
    if (A.que === 'desvia' && s.hasCap && s.hitCd <= 0 && !s.gold) {
      if (d < PT.hitRange + 0.25 + A.v * 0.045) { this._pon(o, Math.atan2(c.z - s.z, c.x - s.x)); o.hit = true; this.carga = 0; return true; }
      if (A.tt < 0.4) { this._pon(o, Math.atan2(c.z - s.z, c.x - s.x)); if (this.carga) o.fire = true; return true; }
      return false;
    }
    // hacerse a un lado: perpendicular al vuelo, hacia donde ya se le va a ir
    const l = hyp(c.vx, c.vz) || 1; let nx = -c.vz / l, nz = c.vx / l;
    if (nx * A.lx + nz * A.lz < 0) { nx = -nx; nz = -nz; }
    const e = this.m.esc, torpe = !this.m.stage && A.tt < 0.3 && this.rng.chance(this.torpe); // con el susto no se fijó en el hueco
    if (!caminable(e, s.x, s.z, s.x + nx * 1.4, s.z + nz * 1.4, torpe)) {
      if (caminable(e, s.x, s.z, s.x - nx * 1.4, s.z - nz * 1.4)) { nx = -nx; nz = -nz; } else return false;
    }
    this.ux = nx; this.uz = nz; this.espera = Math.max(this.espera, 5);
    if (A.tt < 0.3 && s.dashCd <= 0 && (this._dashSeguro(nx, nz) || torpe)) { o.dash = true; o.mx = nx; o.mz = nz; }
    if (this.carga) { o.fire = true; this._pon(o, this.apunta); }
    return true;
  }

  /** Golpe y empujón de cerca. */
  _cuerpo(o) {
    const s = this.s, m = this.m, D = this.D;
    let p = this.pega;
    if (this.soloGolpe || !p || dist2(p.x, p.z, s.x, s.z) > 9) { // el que esté más cerca también cuenta
      const q = this._encima();
      if (q) p = q;
    }
    if (!p || p.alive === false || p.invuln > 0.15) { this.cercaT = 0; return false; }
    const r = (p.r || PT.radius) - PT.radius, d = dist(p.x, p.z, s.x, s.z) - Math.max(0, r);
    const alcance = PT.hitRange - 0.12;
    if (d > alcance) { this.cercaT = 0; return false; }
    if (!m.esc.los(s.x, s.z, p.x, p.z, 0)) return false;
    if (!this.cercaT) this.cercaT = this.t + Math.max(HUMANO * 0.75, D.reaction * this.rng.range(0.35, 0.95)) + (m.K.golpe ? this.rng.range(0, 0.45) : 0); // a mano limpia nadie es de piedra: todos dudan parejo
    if (this.t < this.cercaT) return false;
    if (m.stage && p.type === 'escudo' && this._deFrente(p) && s.hasCap) return false;
    const a = Math.atan2(p.z - s.z, p.x - s.x);
    // si lo está cazando, espera tantito a que quede del lado del hueco
    if (this.cazaVacio && !s.hasCap && this.t < this.cercaT + 0.45 && m.esc.enVacio(p.x + Math.cos(a) * PT.shoveDist, p.z + Math.sin(a) * PT.shoveDist, 0.1) < 0) return false;
    if (s.hasCap && !s.gold ? s.hitCd <= 0 : s.gold ? s.hitCd <= 0 : this.J.shoveCd <= 0) {
      this._pon(o, a); o.hit = true; this.carga = 0;
      this.cercaT = this.t + D.reaction * this.rng.range(0.8, 1.6);
      return true;
    }
    return false;
  }

  _encima() {
    const m = this.m, s = this.s;
    let b = null, bd = 6.5;
    if (!m.stage) { if ((m.modo.id === 'lata' && !s.hot) || (m.fut && !this.bravo)) return null; for (const p of m.state.players) if (p.alive && m.rival(this.i, p.i)) { const d = dist2(p.x, p.z, s.x, s.z); if (d < bd) { bd = d; b = p; } } } else for (const f of m.state.foes) if (f.alive && f.act !== 'nace') { const d = dist2(f.x, f.z, s.x, s.z); if (d < bd) { bd = d; b = f; } }
    return b;
  }

  /** Lo mismo con la carta loca de la ronda puesta (gorra más lenta, más larga…). */
  _alcance(c) { const K = this.m.K; return K.rebote ? 12 : Cerebro.alcance(c) * K.gv * K.ga; }
  _vuelo(d, c) { const K = this.m.K; return K.rebote ? d / (lerp(CT.speedMin, CT.speedMax, c) * 0.82) : Cerebro.vuelo(d / (K.gv * K.ga), c) * K.ga; }

  /** Alcance (m) de un tiro según la carga. */
  static alcance(c) { return lerp(CT.speedMin, CT.speedMax, c) * lerp(CT.outMin, CT.outMax, c) * 0.65 + 0.8; }

  /** Cuánto tarda la gorra en recorrer d metros. */
  static vuelo(d, c) {
    const v = lerp(CT.speedMin, CT.speedMax, c), out = lerp(CT.outMin, CT.outMax, c), k = 0.35 / out;
    return (1 - Math.sqrt(Math.max(0, 1 - 4 * k * Math.max(0, d - 0.8) / v))) / (2 * k);
  }

  _tira(o) {
    const m = this.m, s = this.s, D = this.D, e = m.esc, p = this.obj;
    if (!s.hasCap || s.gold) { this.carga = 0; this.banda = null; return; }
    if (!this.carga) {
      if (!this.quiere || this.soloGolpe || this.t < this.sigTiro) return;
      if (this.paso === 'desviar' || this.paso === 'vacio' || this.paso === 'dash') return;
      if (this.libreTiro && this.tiroAng !== null) { this.carga = this.rng.range(0.7, 1); this._nuevoError(0.5); this.cargaT = 0; this.modoTiro = 'piso'; } else if (p && p.alive !== false && !(p.invuln > 0.5 && D.lead > 0.3)) {
        const d = dist(p.x, p.z, s.x, s.z), ve = e.los(s.x, s.z, p.x, p.z, p.prop ? 0.4 : 0.3);
        if (m.rules.soloBanda && !m.stage) { // Puras bandas: buscar el rebote; si no sale en un rato, empujarlo derecho
          if (d < 9.5) this._buscaBanda(p, true);
          if (this.carga) { this._nuevoError(0.5); this.sinBanda = 0; } else if (ve && d < 8 && (this.sinBanda = (this.sinBanda || 0) + DT) > 1.6) { this.sinBanda = 0; this.carga = clamp((d - 4.4) / 5.2, 0.08, 1); this._nuevoError(1); this.cargaT = 0; this.modoTiro = 'derecho'; }
        } else if (this.antojo > 0 && !this.libreTiro && d < 9 && p.i !== undefined) { // se le antojó de banda aunque lo tenga enfrente
          this.antojo--; this._buscaBanda(p, true); if (this.carga) { this.antojo = 0; this._nuevoError(0.45); }
        } else if (ve && !(this.libreTiro && p.solo === 'banda') && d < this._alcance(1) + 0.6 && d < 13) {
          this.carga = clamp((d / (m.K.gv * m.K.ga) - 4.4) / 5.2 + this.rng.range(0, 0.18), 0.08, 1);
          this._nuevoError(1); this.cargaT = 0; this.modoTiro = 'derecho';
        } else if (this.libreTiro ? p.solo === 'banda' : D.bank > 0 && !ve && d < 9) this._buscaBanda(p, this.libreTiro);
      }
      if (!this.carga) return;
    }
    o.fire = true;
    this.cargaT += DT;
    // puntería: se mueve con velocidad de mano, no de golpe
    let a = this.apunta;
    if (this.modoTiro === 'piso') a = this.tiroAng ?? this.apunta;
    else if (this.modoTiro === 'banda') a = this.banda;
    else if (p && p.alive !== false) {
      const c = Math.max(CT.tapCharge, s.charge), d = dist(p.x, p.z, s.x, s.z), f = this._vuelo(d, c) * D.lead;
      const vx = p.vx || 0, vz = p.vz || 0;
      if (!this.tv) this.tv = { x: vx, z: vz };
      const k = 1 - Math.exp(-DT / Math.max(0.05, D.reaction * 0.6)); // su idea de hacia dónde vas llega tarde
      this.tv.x += (vx - this.tv.x) * k; this.tv.z += (vz - this.tv.z) * k;
      a = Math.atan2(p.z + this.tv.z * f - s.z, p.x + this.tv.x * f - s.x) + (this.lateral || 0);
    } else { this.modoTiro = 'suelta'; }
    a += this.err;
    if (this.cargaT <= DT * 1.5) this.apunta = angHacia(s.aim, a, 1.2);
    this.apunta = angHacia(this.apunta, a, D.turn * DT);
    this._pon(o, this.apunta);
    const listo = this.cargaT >= Math.max(0.07, this.carga * CT.chargeTime * m.K.carga), bien = Math.abs(angDelta(this.apunta, a)) < 0.07;
    if (!listo || (!bien && this.cargaT < 1.4)) return;
    if (this.modoTiro === 'derecho' && this.cargaT < 1.5) {
      const d = dist(p.x, p.z, s.x, s.z);
      if (!e.los(s.x, s.z, p.x, p.z, 0.25) || d > this._alcance(Math.max(CT.tapCharge, s.charge)) + 0.7 || (p.invuln > 0.25 && D.lead > 0.3)) return; // se tapó: aguanta la carga
    }
    o.fire = false; // suelta
    this.carga = 0; this.banda = null; this.tiroAng = null; this.tv = null; this.antojo = this.bandero && this.rng.chance(this.bandero) ? 26 : 0;
    this.sigTiro = this.t + 0.25 + this.rng.range(0.5, 1.5) / D.rate * (m.modo.id === 'pinta' || s.hot || m.stage ? 0.45 : this.duelo ? 1.5 : 1);
    if (this.lateral) { this.lado = -Math.sign(this.lateral) || 1; this.ladoT = this.t + 0.9; }
    else if (D.bank >= 0.3 && p && this.rng.chance(D.bank)) this.ladoT = this.t + 0.8;
  }

  _nuevoError(k) {
    const s = this.s, D = this.D;
    // apuntar corriendo o a alguien rápido cuesta más
    const p = this.obj, cerca = p && dist2(p.x, p.z, s.x, s.z) < 16 ? 1.5 : 1; // de cerca, con prisa
    this.err = this.rng.bell() * 1.7 * D.aimError * k * cerca * (0.75 + 0.35 * Math.min(1, hyp(s.vx, s.vz) / PT.speed));
  }

  /** Prueba unos cuantos rebotes por vez hasta que uno le pegue. */
  _buscaBanda(p, obligado) {
    if (!obligado && (this.t < (this.bandaT || 0))) return;
    const n = obligado ? 10 : 6;
    for (let k = 0; k < n; k++) {
      const q = this.bandaK++, a = (q * 0.618034 % 1) * TAU, c = q % 3 === 2 ? 0.55 : 1;
      if (this._simula(a, c, p, obligado)) {
        this.banda = a; this.carga = c; this.cargaT = 0; this.modoTiro = 'banda'; this._nuevoError(obligado ? 0.12 : 0.6);
        if (this.sitio) this.sitioT = Math.max(this.sitioT, this.t + 1);
        return;
      }
    }
    if (!obligado && this.bandaK % 30 === 0) this.bandaT = this.t + this.rng.range(0.4, 1.4) / Math.max(0.1, this.D.bank);
  }

  /** ¿Un tiro con este ángulo y carga le pega DESPUÉS de rebotar? Misma física que la gorra real. */
  _simula(a, carga, p, obligado) {
    const e = this.m.esc, s = this.s, v0 = lerp(CT.speedMin, CT.speedMax, carga), out = lerp(CT.outMin, CT.outMax, carga);
    const dt = DT * 2, off = PT.radius + CT.radius * 0.6;
    let x = s.x + Math.cos(a) * off, z = s.z + Math.sin(a) * off, dx = Math.cos(a), dz = Math.sin(a), t = 0, reb = false, ret = 0, tr = 0;
    const m2 = (CT.radius + (p.r || 0.5) - 0.08) ** 2;
    for (let k = 0; k < 40; k++) {
      let sp;
      if (!reb) { t += dt; if (t >= out) return false; sp = v0 * (0.3 + 0.7 * (1 - t / out)); } else {
        tr += dt; ret = Math.min(CT.returnSpeed, ret + CT.returnAccel * dt); sp = ret;
        const g = Math.min(CT.turnMax, CT.turnRate + CT.turnRamp * tr) * dt, b = Math.atan2(dz, dx), h = b + clamp(angDelta(b, Math.atan2(s.z - z, s.x - x)), -g, g);
        dx = Math.cos(h); dz = Math.sin(h);
      }
      const fx = x, fz = z;
      x += dx * sp * dt; z += dz * sp * dt;
      if (e.capHit(x, z, CT.radius, this.i, fx, fz)) {
        if (reb) return false;
        const dot = dx * e.nx + dz * e.nz;
        x = e.px; z = e.pz; dx -= e.nx * 2 * dot; dz -= e.nz * 2 * dot; reb = true; ret = sp * 0.8;
      }
      if (reb && dist2(x, z, p.x, p.z) < m2) return true;
      if (!reb && obligado && dist2(x, z, p.x, p.z) < m2) return false; // le pegaría derecho: no cuenta
      if (reb && dist2(x, z, s.x, s.z) < 1.2) return false;
    }
    return false;
  }

  // ── 5. Pies ──────────────────────────────────────────────
  _pies(o) {
    const s = this.s, m = this.m, e = m.esc, k = 1 - Math.exp(-(this.amen ? 30 : 13) * DT);
    this.sx = (this.sx || 0) + (this.ux * this.D.speed - (this.sx || 0)) * k;
    this.sz = (this.sz || 0) + (this.uz * this.D.speed - (this.sz || 0)) * k;
    let mx = this.sx, mz = this.sz;
    if (o.dash) { mx = this.sx = this.ux; mz = this.sz = this.uz; } // el dash sale justo hacia donde se revisó
    // bandas y mandala: compensar lo que el piso arrastra
    if (m.peligros.def.belts || m.peligros.def.mandala) {
      const p = m.peligros.piso(s.x, s.z, this.piso);
      mx -= p.x / PT.speed * 0.85; mz -= p.z / PT.speed * 0.85;
    }
    // seguro de vacío: a dónde va a estar en 0.22 s
    if (e.voids.length && !this.derecho && !(this.lapso > 0 && this.torpeza)) {
      const v = m.K.freno < 1 ? 0.42 : 0.12; // en hielo o en la luna hay que frenar con tiempo
      const fx = s.x + (s.vx * v + mx * PT.speed * 0.12), fz = s.z + (s.vz * v + mz * PT.speed * 0.12);
      if (e.distVacio(fx, fz) < 0.12 || e.distVacio(s.x, s.z) < 0.1) {
        let bx = 0, bz = 0, bd = 1e9;
        for (const v of e.voids) {
          const cx = (v.x0 + v.x1) / 2, cz = (v.z0 + v.z1) / 2, d = dist2(cx, cz, s.x, s.z) - ((v.x1 - v.x0) * (v.z1 - v.z0));
          if (d < bd) { bd = d; bx = clamp(s.x, v.x0, v.x1); bz = clamp(s.z, v.z0, v.z1); if (bx === s.x && bz === s.z) { bx = cx; bz = cz; } }
        }
        const dx = s.x - bx, dz = s.z - bz, l = hyp(dx, dz) || 1, hacia = (mx * dx + mz * dz) / l;
        if (hacia < 0) { mx -= dx / l * hacia; mz -= dz / l * hacia; }
        mx += dx / l * 0.7; mz += dz / l * 0.7;
        o.dash = false;
      }
    }
    const l = hyp(mx, mz);
    if (l > 1) { mx /= l; mz /= l; }
    o.mx = l < 0.1 ? 0 : mx; o.mz = l < 0.1 ? 0 : mz;
  }
}

