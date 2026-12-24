// ─────────────────────────────────────────────────────────────
// LA JUGADA: al acabar la partida se repite el mejor golpe en cámara lenta.
//   Cinta  → guarda los últimos segundos (30 fotos por segundo) y aparta los mejores golpes.
//   Jugada → los vuelve a pasar con cámara de cine y marco propio. Se salta con cualquier botón.
// Trabaja con copias del estado que ya se dibujó y no toca la simulación. Por Wi-Fi solo graba quien simula y le manda
// la jugada ya escogida a cada pantalla (net/repeticion.js); los invitados votan para saltarla.
//
// En la Cascarita la jugada es un gol. Un modo nuevo solo tiene que agregar su caso en `_anota`.
// ─────────────────────────────────────────────────────────────
import { esc, nodo } from '../ui/nucleo.js';
import { CAUSA } from '../datos/textos.js';
import { EQUIPOS, PERSONAJE } from '../datos/crew.js';
import { modsDe } from '../sim/cartas.js';

const PASO = 1 / 30, ANTES = 1.15, DESPUES = .85;
const SIN = new Set(['historia', 'practica', 'aguante']);
/** Qué tan lucido es cada golpe (el noqueo normal vale 1). */
const LUCE = { teLaRegreso: 3, deBanda: 2.6, deRegreso: 2.2, tiraje: 2, splash: 1.8, zap: 1.8, vacio: 1.8, zaz: 1.4, lata: 1.6 };

const copia = (o) => { if (Array.isArray(o)) return o.map(copia); if (!o || typeof o !== 'object' || ArrayBuffer.isView(o)) return o; const r = {}; for (const k in o) r[k] = copia(o[k]); return r; };
/** Foto del estado. El piso pintado es enorme y no hace falta repetirlo: se comparte. */
const foto = (S, tick) => { const r = {}; for (const k in S) r[k] = k === 'paint' || k === 'result' ? S[k] : copia(S[k]); r.tick = tick; return r; };

export class Cinta {
  constructor(ses) { this.ses = ses; this.si = ses.tipo !== 'cliente' && !SIN.has(ses.o.cfg.mode) && !ses.o.cfg.stage; this.t = 0; this.n = 0; this.f = []; this.ev = []; this.pen = []; this.top = null; this.ult = null; this.ant = null; }
  /** Una vez por cuadro ya dibujado. `t` avanza con el juego, no con el reloj: la cámara lenta no estira la cinta. */
  graba(S, evs, dt) {
    if (!this.si) return; const t = S.tick / 60, brinco = t - this.t > .5; this.t = t; if (brinco) { this.f.length = 0; this.pen.length = 0; }
    if (S.phase !== 'play' && S.phase !== 'roundEnd') { if (this.pen.length) this._corta(true); this.f.length = 0; this.ev.length = 0; return; }
    if (evs.length) this.ev.push(...evs); const u = this.f[this.f.length - 1]; if (u && t - u.t < PASO - .002) { this._anota(S, evs, t); return; }
    this.f.push({ t, S: foto(S, ++this.n), evs: this.ev }); this.ev = []; this._anota(S, evs, t); while (this.f.length && t - this.f[0].t > ANTES + DESPUES + .6) this.f.shift(); if (this.pen.length) this._corta(false);
  }
  _anota(S, evs, t) {
    for (const e of evs) {
      let p = null; if (e.e === 'ko' && e.by >= 0 && e.by !== e.v && S.players[e.by]) { const a = S.players[e.by], doble = this.ant && this.ant.by === e.by && t - this.ant.t < 1.1; this.ant = { by: e.by, t }; p = { t, v: e.v, by: e.by, x: e.x, z: e.z, dx: e.dx || 0, causa: e.cause, doble, pts: (LUCE[e.cause] || 1) + Math.min(.9, Math.hypot(a.x - e.x, a.z - e.z) / 11) + (doble ? 2.4 : 0) + (this.ses.jug[e.by]?.kind !== 'bot' ? .7 : 0) + (this.ses.app.mundo.ultimoGolpe(S) ? .8 : 0) }; }
      else if (e.e === 'goal') p = { t, v: -1, by: e.i ?? -1, x: e.x, z: e.z, dx: e.x, balon: true, titulo: e.own ? '¡Autogol!' : e.oro ? '¡Gol de oro!' : e.v > 13 ? '¡Golazo!' : '¡Gol!', pts: 5 + (e.v || 0) / 8 + (e.oro ? 2 : 0) + (e.own ? -1 : 0) + (this.ses.jug[e.i]?.kind !== 'bot' ? .7 : 0) };
      if (p) { p.ronda = S.round; this.pen.push(p); }
    }
  }
  _corta(ya) { this.pen = this.pen.filter((p) => { if (!ya && this.t < p.t + DESPUES) return true; const f = this.f.filter((q) => q.t >= p.t - ANTES && q.t <= p.t + DESPUES + .05); if (f.length < 8 || p.t - f[0].t < .35) return false; p.f = f; this.ult = p; if (!this.top || p.pts >= this.top.pts) this.top = p; return false; }); }
  /** El golpe que cerró la partida, salvo que haya habido uno bastante más lucido. */
  mejor() { if (!this.si) return null; if (this.pen.length) this._corta(true); const u = this.ult, m = this.top; if (!u) return m; const cierra = u.ronda === this.ses.S.round; return m && m !== u && m.pts > u.pts + (cierra ? 1.1 : 0) ? m : u; }
}

const lerp = (a, b, t) => a + (b - a) * t, lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), suave = (v) => { v = lim(v); return v * v * (3 - 2 * v); };
const MARCA = '<svg viewBox="0 0 40 40"><path d="M20 2v36M2 20h36" stroke="currentColor" stroke-width="1.6"/><circle cx="20" cy="20" r="10.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M20 13a7 7 0 0 1 7 7h-7zM20 27a7 7 0 0 1-7-7h7z" fill="currentColor"/></svg>';

export class Jugada {
  constructor(ses, p) {
    this.ses = ses; this.p = p; this.app = ses.app; this.r = 0; this.k = 0; this.u = p.f[0].t; this.fin = p.f[p.f.length - 1].t; this.lista = false; this.sal = -1; this.pego = -1; this.sueltos = [];
    const M = this.app.mundo, J = ses.jug, a = J[p.by], v = J[p.v], eq = ['equipos', 'cascarita'].includes(ses.o.cfg.mode), col = (j) => (eq ? EQUIPOS[j.team]?.css : j.color) || '#ccff00', tactil = this.app.entrada.ultimo === 'tactil';
    this.giro = (p.dx || (p.x - (this._pos(p.f[0].S)?.x ?? 0))) >= 0 ? -1 : 1; this.antes = { nombres: M.sinNombres, aros: M.sinAros, desenf: M.post.u.desenf.value }; this.lado = this.alza = 0; this._busca();
    const tit = p.titulo || (p.doble ? '¡Doble gorrazo!' : CAUSA[p.causa] || CAUSA.gorrazo);
    this.el = nodo(`<div class="jugada" style="--c:${a ? col(a) : '#ccff00'}"><div class="jvis"><svg class="jrayo"><path/></svg></div><div class="jfr a"><b class="jlt">La jugada</b><span class="jlen"><i></i>Cámara lenta</span></div><div class="jfr b"><div class="jqn">${a ? `<i data-l="${esc((a.nombre || '?')[0])}"><img alt=""></i>` : ''}<div><b>${a ? esc(a.nombre) : tit}</b><span>${a ? tit : ''}${v ? ` <em style="--v:${col(v)}">a ${esc(v.nombre)}</em>` : ''}</span></div></div><span class="jsk">${tactil ? 'Toca para saltar' : 'Cualquier botón: saltar'}</span></div>${['a', 'b', 'c', 'd'].map((k) => `<i class="jrg ${k}">${MARCA}</i>`).join('')}<div class="jtit">${tit}</div><div class="jav"><i></i></div><div class="jpas"><b>La jugada</b></div></div>`);
    const im = this.el.querySelector('img'); if (im) this.app.retratos.pon(im, () => this.app.retratos.crew(a.char, { playera: PERSONAJE[a.char].playera, gorra: PERSONAJE[a.char].gorra, ...a.look }));
    this.app.raiz.appendChild(this.el); this.tac = this.app.raiz.querySelector('#tactil'); this.tacVe = this.tac.classList.contains('ve'); this.barra = this.el.querySelector('.jav i'); this.raya = this.el.querySelector('.jrayo');
    const oye = (t, f) => { addEventListener(t, f, true); this.sueltos.push(() => removeEventListener(t, f, true)); }, red = ses.sala, bola = ses.humanos.length > 1 && ses.tipo === 'local', salta = () => { if (this.r <= .55 || this.sal >= 0 || (bola && (this.pego < 0 || this.r < this.pego + .35))) return; /* entre varios siempre hay alguien machacando: se salta hasta que ya se vio el golpe */ if (ses.tipo === 'cliente') { red.pedirSalto(); return; } red?.cortaJugada?.(); this.sal = this.r; }; if (ses.tipo === 'anfitrion') this.sueltos.push(red.on('salta', () => { if (this.sal < 0) this.sal = this.r; })); if (ses.tipo === 'cliente') { const k = this.el.querySelector('.jsk'), t = k.textContent, van = () => { const v = red.votos; k.textContent = v?.van ? `Para saltarla van ${v.van} de ${v.de}` : t; }; this.sueltos.push(red.on('jugada', van)); van(); } oye('keydown', (e) => { if (!e.repeat) salta(); if (e.code === 'Escape') { e.stopPropagation(); e.preventDefault(); } }); if (bola) this.el.classList.add('espera'); oye('pointerdown', salta); this.salta = salta; this.btn = this._botones();
    this.app.audio.play('shake'); this.app.audio.play('spray', { delay: .22 }); this.app.audio.duck(.45, 3);
  }
  _botones() { return this.app.entrada.mandos().some((g) => g.buttons.some((b) => b.pressed)); }
  _pos(S) { const p = this.p, B = p.balon && S.ball; if (B) return B; const c = S.caps?.find((q) => q.id === p.by + 1 && q.st !== 'ground'); return c || S.players[p.by] || null; }
  /** Qué tan rápido corre la cinta a `d` segundos del golpe. */
  _vel(d) { return this.app.movimiento ? (d < -.5 ? 1 : d < -.28 ? lerp(1, .27, (d + .5) / .22) : d < .08 ? .27 : d < .26 ? lerp(.27, .72, (d - .08) / .18) : .72) : .6; }
  /** true cuando ya acabó (o se saltó) y la pantalla está lista para lo que sigue. */
  cuadro(dt) {
    const M = this.app.mundo, H = this.app.hud, p = this.p; this.r += dt; const b = this._botones(); if (b && !this.btn) this.salta(); this.btn = b;
    if (!this.lista) { // la franja tapa la pantalla: ahí se regresa la cinta sin que se note
      if (this.r < .24) return false; this.lista = true; H.oculta(true); this.tac.classList.remove('ve'); M.sinNombres = M.sinAros = true; M.fx.sinDestello = M.fx.sinLetras = true; M.toma(null); M._ronda(p.f[0].S); M.ronda = p.f[0].S.round; M.ult = -1; M.crom = 0; M.post.u.desenf.value = 1; this.el.classList.add('ve');
    }
    if (this.pego >= 0 && this.r - this.pego < .13) dt = 0; const d0 = this.u - p.t, q = this._vel(d0), du = dt * q; this.u = Math.min(this.fin, this.u + du); const F = p.f; let evs = []; while (this.k < F.length - 1 && F[this.k].t < this.u) { this.k++; if (F[this.k].evs.length) evs = evs.concat(F[this.k].evs); }
    const f = F[this.k], g = F[Math.max(0, this.k - 1)], S = f.S, al = f === g ? 1 : lim((this.u - g.t) / Math.max(.001, f.t - g.t)); this._camara(S, this.u - p.t); this._globitos(false); M.movK = this.app.movimiento ? .4 : 0; M.dibuja(S, evs, du, al); this.app.audio.onEvents(evs, S);
    if (this.pego < 0 && this.u >= p.t - .01) { this.pego = this.r; this.el.classList.add('pum'); this.el.classList.remove('espera'); if (this.app.movimiento) { const o = M.aPantalla(p.x, .9, p.z, {}); this._rayos(o.x, o.y - this.raya.parentNode.offsetTop); this.raya.dataset.on = 1; } }
    if (this.raya.dataset.on) this.raya.style.opacity = Math.ceil(lim(1 - (this.r - this.pego - .1) / .32) * 4) / 4 * .85; // a mano: con animación CSS descuadraba las barras
    this.el.classList.toggle('lenta', q < .5); this.barra.style.transform = `scaleX(${lim((this.u - F[0].t) / (this.fin - F[0].t)).toFixed(3)})`; return this.sal >= 0 || this.u >= this.fin;
  }
  /** Rayos de cómic que salen del golpe hacia la orilla. */
  _rayos(x, y) { const w = this.raya.parentNode.offsetWidth, h = this.raya.parentNode.offsetHeight, R = Math.hypot(w, h), m = Math.min(w, h), n = 34; let s = ''; for (let i = 0; i < n; i++) { const a = (i + .35 * Math.sin(i * 7.3)) / n * 6.2832, g = .012 + .014 * Math.abs(Math.sin(i * 3.1)), r = m * (.44 + .2 * Math.abs(Math.sin(i * 5.7))), q = (v, k) => `${(x + Math.cos(a + v) * k).toFixed(1)} ${(y + Math.sin(a + v) * k).toFixed(1)}`; s += `M${q(0, r)}L${q(-g, R)}L${q(g, R)}Z`; } this.raya.firstElementChild.setAttribute('d', s); }
  /** El globito que dice qué lata es sirve para jugar; aquí solo tapaba el golpe. */
  _globitos(si) { for (const v of this.app.mundo.lataV?.values() || []) for (const h of v.children) if (h.isSprite) h.visible = si; }
  _camara(S, d) { this.app.mundo.plano = this._plano(S, d); }
  _plano(S, d, lado = this.lado, alza = this.alza) {
    const M = this.app.mundo, p = this.p, o = this._pos(S) || p, alto = M.cam.aspect < 1 ? 1.5 : 1, k = suave((d + ANTES) / (ANTES - .3)), l = suave((d + .4) / .5), s = suave((d - .22) / .5), W = M.def.w / 2 - 2, H = M.def.d / 2 - 1.5, m = this.app.movimiento;
    const cu = p.balon ? .30 + .22 * k : alto > 1 ? .9 : .45 + .4 * k; /* en los goles el balón viene de lejos: caben él y la portería. En celular parado no caben los dos: manda a quien le pegan */ const A = S.players[p.by], vivo = A?.alive ? s * (alto > 1 ? 1 : .7) : 0; // al final voltea hacia quien hizo la jugada
    const V = !p.balon && d < 0 && S.players[p.v]?.alive ? S.players[p.v] : p, sg = .7 * lim((8 - Math.hypot(V.x - p.x, V.z - p.z)) / 3), vx = lerp(p.x, V.x, sg), vz = lerp(p.z, V.z, sg); // antes del golpe sigue a quien se lo van a dar: si no, a veces solo se veía el lugar vacío
    const x = lerp(lerp(lerp(o.x, vx, cu), p.x, l), A?.x ?? p.x, vivo), z = lerp(lerp(lerp(o.z, vz, cu), p.z, l), A?.z ?? p.z, vivo), lejos = A && alto === 1 ? Math.min(3.5, Math.hypot(A.x - p.x, A.z - p.z) * .35) : 0, sep = Math.hypot(o.x - p.x, o.z - p.z);
    return { x: lim(x, -W, W), z: lim(z, -H, H), d: (m ? lerp(lerp(10.5 + sep * .35, 7 + (p.balon ? Math.min(5, sep * .55) : Math.min(2.5, sep * .3)), k), lerp(6.8, 7.4 + lejos, s), l) : 10) * alto * (modsDe(S).gr > 1 ? 1.2 : 1), incl: (m ? lerp(.62, .42, k) : .6) + alza * k, giro: (m ? this.giro * lerp(.55, -.18, suave((d + ANTES) / (ANTES + DESPUES))) : 0) + lado, y: 1.05, duro: true };
  }
  /** Dónde cae un punto visto por la cámara `q`: [x, y] en pantalla (−1..1 es el cuadro que dejan ver las franjas) y qué tan lejos queda. */
  _ojo(q) {
    const cam = this.app.mundo.cam, tv = Math.tan(cam.fov * Math.PI / 360), th = tv * cam.aspect, si = Math.sin(q.incl), ci = Math.cos(q.incl), sg = Math.sin(q.giro), cg = Math.cos(q.giro), cx = q.x + sg * ci * q.d, cy = q.y + si * q.d, cz = q.z + cg * ci * q.d;
    return (x, y, z) => { const a = x - cx, b = y - cy, c = z - cz, n = -(a * sg + c * cg) * ci - b * si, e = Math.max(.25, n); return [(a * cg - c * sg) / e / th, (b * ci - (a * sg + c * cg) * si) / e / tv / .76, n]; };
  }
  /** Qué tanto de la toma tapan los muebles y la gente que quedan entre la cámara y `V` (0..1): uno pegado al lente llenaba media pantalla. */
  _delante(q, V, S) {
    const ve = this._ojo(q), lejos = ve(V.x, .9, V.z)[2] - .8, u = (v) => lim(v, -1, 1); let t = 0;
    const K = modsDe(S), g = Math.max(1, K.gr * .87), an = Math.max(K.tam * K.ancho, g > 1 ? 1.05 * g : 0), gente = S.players.filter((e) => e.i !== this.p.v && e.alive && !e.benched).map((e) => ({ x: e.x, z: e.z, w: an, d: an, h: 2.1 * K.tam * Math.max(1, K.cabeza * .75) + (g - 1) * .7 }));
    if (g > 1) { const o = this._pos(S); for (const c of S.caps || []) if (c !== o) gente.push({ x: c.x, z: c.z, w: 1.05 * g, d: 1.05 * g, h: .62 * g }); } // con Gorrotota también las gorras tapan
    for (const o of [...this.app.mundo.def.obstacles || [], ...gente]) {
      const h = (o.h || 1) + .1, m = ve(o.x, h / 2, o.z)[2]; if (m < .3 || m > lejos) continue; let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
      for (let i = 0; i < 8; i++) { const [X, Y] = ve(o.x + (i & 1 ? 1 : -1) * (o.w / 2 + .2), i & 2 ? h : 0, o.z + (i & 4 ? 1 : -1) * (o.d / 2 + .2)); x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
      t += (u(x1) - u(x0)) * (u(y1) - u(y0)) / 4;
    } return Math.min(1, t);
  }
  /** Escoge desde dónde (cuánto rodear y qué tan alto) se ve completo a quien le pegan: que no lo tape un mueble ni alguien parado enfrente. */
  _busca() {
    const gor = Math.max(1, modsDe(this.p.f[0].S).gr * .87), M = this.app.mundo, p = this.p, F = p.f, ob = M.def.obstacles || [], ve = [-1, -.6, -.3, -.12, 0, .1, .7].map((d) => [d, F.reduce((a, f) => (Math.abs(f.t - p.t - d) < Math.abs(a.t - p.t - d) ? f : a)).S]); let mejor = 1e9; const W = M.def.w / 2 - .4, H = M.def.d / 2 - .4;
    for (const g of [0, .45, -.45, .85, -.85, 1.25, -1.25]) for (const al of gor > 1 ? [0, .16, .32, .5, .7] : [0, .16, .32]) {
      let c = Math.abs(g) * 1.2 + al * (gor > 1 ? 2 : 5);
      for (const [d, S] of ve) {
        const q = this._plano(S, d, g, al), r = Math.cos(q.incl) * q.d, cx = q.x + Math.sin(q.giro) * r, cy = q.y + Math.sin(q.incl) * q.d, cz = q.z + Math.cos(q.giro) * r, V = p.balon ? S.ball || p : d < 0 && S.players[p.v] || p, ojo = this._ojo(q);
        if (g && (Math.abs(cx) > W || cz < -H)) c += 1.5; /* que la cámara no se meta al muro */ c += Math.max(0, this._delante(q, V, S) - .1) * 6; if (d < .02 && ![V, this._pos(S)].some((e) => { const v = e && ojo(e.x, .9, e.z); return v && v[2] > .5 && Math.abs(v[0]) < 1 && Math.abs(v[1]) < 1; })) c += 3; /* que siempre salga alguien */ if (d < -.5 || d > .5) continue;
        for (const y of p.balon ? [.6] : [.45, 1.4]) {
          const dx = V.x - cx, dy = y - cy, dz = V.z - cz; let tapa = 0;
          for (const o of ob) { let a = 0, b = 1; for (const [s, v, lo, hi] of [[cx, dx, o.x - o.w / 2 - .15, o.x + o.w / 2 + .15], [cz, dz, o.z - o.d / 2 - .15, o.z + o.d / 2 + .15], [cy, dy, 0, (o.h || 1) + .1]]) { if (Math.abs(v) < 1e-6) { if (s < lo || s > hi) a = 2; continue; } const u = (lo - s) / v, w = (hi - s) / v; a = Math.max(a, Math.min(u, w)); b = Math.min(b, Math.max(u, w)); } if (a < b) tapa = 1; }
          if (!tapa) for (const e of S.players) { if (e.i === p.v || !e.alive || e.benched) continue; const u = lim(((e.x - cx) * dx + (e.z - cz) * dz) / (dx * dx + dz * dz)); if (u < .97 && Math.hypot(cx + dx * u - e.x, cz + dz * u - e.z) < .6 * gor && cy + dy * u < 1.4 + .6 * gor) tapa = Math.max(tapa, .7); }
          c += tapa;
        }
      }
      if (c < mejor - 1e-6) { mejor = c; this.lado = g; this.alza = al; }
    }
  }
  /** Quita marco y ajustes. Lo llama la sesión al terminar o si se cierra a media jugada. */
  cierra() { for (const f of this.sueltos.splice(0)) f(); this.el.remove(); const M = this.app.mundo; this._globitos(true); M.sinNombres = this.antes.nombres; M.sinAros = this.antes.aros; if (M.fx) M.fx.sinDestello = M.fx.sinLetras = false; M.post.u.desenf.value = this.antes.desenf; M.plano = null; if (this.tacVe) this.tac.classList.add('ve'); }
}
