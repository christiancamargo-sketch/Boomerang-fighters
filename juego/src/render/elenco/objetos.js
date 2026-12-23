// ─────────────────────────────────────────────────────────────
// OBJETOS DE NIVEL: dianas, monitos de práctica, gotas, marcas, el frasco de
// Tinta Madre y el carrito del drop. No reciben eventos: todo se deduce del estado
// (baja la vida → golpe · llega a 0 → truena · vuelve a subir → se levanta).
// Al irse de la lista siguen animando con `fuera(dt)` hasta que regresan true.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Titere, Lluvia, geoSuelta, TAU, PI, lerp, clamp, damp, suave, kf, rebote, onda, angDif } from './titere.js';
import { X } from './calcas.js';
import { vinil } from '../materiales.js';

const sin = Math.sin, cos = Math.cos, abs = Math.abs, LIMON = '#ccff00', FIESTA = ['#ccff00', '#ff2f87', '#16c4e4', '#ffd21f', '#ffffff'];
class Objeto {
  constructor(id, { mundo, s }) { this.w = mundo; this.T = new Titere(id); this.root = this.T.root; this.hp = s.hp ?? 1; this.max = s.maxHp || this.hp || 1; this.t = (s.id || 0) * 1.7 % 9; this.nace = 0; this.vivo = true; this.tk = 0; this.vx = this.vz = 0; this.parp = 2 + Math.random() * 3; this.G = {}; }
  get fx() { return this.w.fx; } get x() { return this.root.position.x; } get z() { return this.root.position.z; }
  cada(n, k, dt) { this.G[n] = (this.G[n] ?? k) + dt; if (this.G[n] >= k) { this.G[n] %= k; return true; } return false; }
  una(n, si) { if (si && !this.G['·' + n]) { this.G['·' + n] = 1; return true; } return false; }
  /** Ojos esculpidos: abre 0..1.2, enojo −1..1, mirada en radianes. */
  ojos(abre, enojo = 0, mx = 0, my = 0) { const b = this.T.b; this.parp -= this.dt; let k = abre; if (this.parp < .12 && abre < 1.15) k *= abs(this.parp - .06) / .06; if (this.parp < 0) this.parp = 1.5 + Math.random() * 3.5; for (const [l, sg] of [['L', 1], ['R', -1]]) { b['ojo' + l].rotation.set(-my, mx, 0); b['parp' + l].rotation.set(PI * .5 - clamp(k, 0, 1.25) * PI * .76, 0, enojo * .5 * sg); } }
  /** Lo más cercano que da miedo (enemigos vivos), en coordenadas propias: {x, z, d}. */
  peligro() { let m = null; for (const v of this.w.foeV?.values?.() || []) { const r = v.o?.root; if (!r) continue; const dx = r.position.x - this.x, dz = r.position.z - this.z, d = Math.hypot(dx, dz); if (!m || d < m.d) m = { dx, dz, d }; } if (!m) return null; const a = this.root.rotation.y, c = cos(a), n = sin(a); return { x: m.dx * c - m.dz * n, z: m.dx * n + m.dz * c, d: m.d }; }
  update(dt, s) {
    dt = this.dt = Math.min(dt, .05); this.t += dt; this.nace += dt; this.s = s; const x = this.x, z = this.z; if (this.px != null && dt > 0) { this.vx = damp(this.vx, (x - this.px) / dt, 12, dt); this.vz = damp(this.vz, (z - this.pz) / dt, 12, dt); } this.px = x; this.pz = z; const hp = s.hp ?? 1;
    if (hp < this.hp && hp > 0) { this.T.fl = 1; this.T.sacude(-6); this.golpe = 1; this.alGolpe?.(hp, s); } if (hp <= 0 && this.vivo) { this.vivo = false; this.tk = 0; this.G = {}; this.T.fl = 1; this.alCaer?.(s); } if (hp > 0 && !this.vivo) { this.vivo = true; this.nace = 0; this.G = {}; this.alVolver?.(s); } this.hp = hp; this.golpe = damp(this.golpe || 0, 0, 6, dt); this._cuadro(dt, s);
  }
  _cuadro(dt, s) { const T = this.T; T.empieza(); if (this.vivo) this.pose(dt, s); else { this.tk += dt; this.cae(this.tk, dt, s); } T.termina(dt); T.destello(clamp(T.fl * T.fl) * .85, '#ffffff'); this.lluvia?.update(dt); }
  /** Ya no está en el juego: acaba lo suyo. Por omisión termina la caída. */
  fuera(dt) { dt = this.dt = Math.min(dt, .05); this.t += dt; if (this.vivo) { this.vivo = false; this.tk = 0; this.G = {}; this.alCaer?.(this.s || {}); } this._cuadro(dt, this.s || {}); return this.tk > (this.dura || .6); }
  evento() {}
  dispose() { this.lluvia?.dispose(); this.T.dispose(); }
}
const brota = (t, d = .45) => (t < d ? Math.max(.001, rebote(t / d)) : 1);

// ── Diana INKCAP ────────────────────────────────────────────
class Blanco extends Objeto {
  constructor(c) { super('blanco', c); this.dura = .75; this.banda = c.s.solo === 'banda'; }
  pose(dt, s) { const T = this.T, b = T.b, k = brota(this.nace), i = T.muelle('ix', clamp(-this.vx * .10, -.5, .5), 60, 4.5, dt), j = T.muelle('iz', clamp(-this.vz * .08, -.4, .4), 60, 4.5, dt); this.banda = s.solo === 'banda'; b.root.scale.setScalar(k); b[this.banda ? 'dn' : 'db'].scale.setScalar(.0001); b.res1.rotation.set(j * .5, 0, i * .5 + sin(this.t * 2.3) * .03); b.res2.rotation.set(j * .6 + sin(this.t * 1.9) * .025, 0, i * .7 + sin(this.t * 2.3 - .5) * .04); b.cara.rotation.y = sin(this.t * 1.1) * .16; b.cara.position.y += .015 * sin(this.t * 3.1); this.luz(.35 + .25 * (.5 + .5 * sin(this.t * 4.5))); }
  luz(v) { const L = this.T.luz; if (this.banda) { L[1].setRGB(.20 * v, .05 * v, .55 * v); L[2].setRGB(.7 * v, .12 * v, 1.6 * v); } else { L[1].setRGB(.30 * v, .40 * v, 0); L[2].setRGB(1.0 * v, 1.45 * v, 0); } }
  alCaer() { const f = this.fx, C = this.banda ? ['#8b4dff', '#ff2f87', '#ffffff', LIMON] : FIESTA; f.confeti(this.x, 1, this.z, 22, C, 7); f.estrellas(this.x, 1, this.z, 7, '#ffffff'); f.onda(this.x, this.z, this.banda ? '#b48bff' : LIMON, 1.9, .3); this.g = Math.random() < .5 ? 1 : -1; }
  cae(t) { // el disco sale girando; el resorte se queda bailando
    const b = this.T.b, v = clamp(t / .62), e = 1 - suave((t - .5) / .2); b[this.banda ? 'dn' : 'db'].scale.setScalar(.0001); this.luz(1.4 * (1 - v)); const w = Math.exp(-t * 4) * sin(t * 34) * .7; b.res1.rotation.z = w * .5; b.res2.rotation.z = w; b.cara.position.y += 5.4 * t - 8.5 * t * t + .1; b.cara.position.x += this.g * t * 1.9; b.cara.position.z -= t * 1.6; b.cara.rotation.set(-t * 13, t * 9 * this.g, 0); b.cara.scale.setScalar(Math.max(.001, e)); b.root.scale.setScalar(Math.max(.001, 1 - suave((t - .52) / .2))); }
}

// ── Monito porfiado ─────────────────────────────────────────
class MonitoP extends Objeto {
  constructor(c) { super('muneco', c); this.dura = .5; this.dx = 0; this.dz = 1; this.T.expr(X.normal); }
  _pecho(s) { const b = this.T.b, on = s.solo === 'zaz' ? 'pz' : s.solo === 'vacio' ? 'pv' : 'pn'; for (const n of ['pn', 'pz', 'pv']) if (n !== on) b[n].scale.setScalar(.0001); }
  _hule(dt) { const T = this.T, b = T.b, o = b.cuerpo.rotation, h = T.muelle('hx', o.x, 70, 5, dt), mira = this.vivo ? -.14 : 0, j = T.muelle('hz', o.z, 70, 5, dt); b.cabeza.rotation.set((h - o.x) * 1.3 + mira, sin(this.t * .8) * .12, (j - o.z) * 1.3); b.tuza.rotation.set((h - o.x) * 2, 0, (j - o.z) * 2 + sin(this.t * 3) * .08); b.brL.rotation.z = .12 * sin(this.t * 2.2) + abs(h - o.x) * 1.2; b.brR.rotation.z = -.12 * sin(this.t * 2.2) - abs(h - o.x) * 1.2; }
  pose(dt, s) { const T = this.T, b = T.b, k = this.nace, empuja = Math.hypot(this.vx, this.vz) > 3; if (empuja) { const n = Math.hypot(this.vx, this.vz); this.dx = this.vx / n; this.dz = this.vz / n; } const lev = k < .8 ? 1 - rebote(k / .5) + Math.exp(-k * 5) * sin(k * 22) * .5 : 0, base = this.volvio ? lev * 1.5 : 0; b.root.scale.setScalar(this.volvio ? 1 : brota(k)); const ix = T.muelle('ex', empuja ? .5 : clamp(-this.vx * .06, -.3, .3) + 0, 50, 3.2, dt), iz = T.muelle('ez', clamp(this.vz * .05, -.3, .3), 50, 3.2, dt); b.cuerpo.rotation.set(-.24 + (empuja ? this.dz * -.5 : iz) + base * this.dz + sin(this.t * 1.6) * .03, sin(this.t * .7) * .10, (empuja ? this.dx * .5 : ix) - base * this.dx + sin(this.t * 1.3) * .05); this._pecho(s); this._hule(dt); this.parp -= dt; if (this.parp < -.1) this.parp = 1.5 + Math.random() * 3; T.expr(empuja || this.golpe > .3 ? X.sorpresa : k < .7 && this.volvio ? X.feliz : this.parp < 0 ? X.parpadeo : X.normal); }
  alCaer() { const v = Math.hypot(this.vx, this.vz); if (v > 1) { this.dx = this.vx / v; this.dz = this.vz / v; } else { const a = Math.random() * TAU; this.dx = cos(a); this.dz = sin(a) * .4 - .6; } this.hoyo = v > 3; this.fx.estrellas(this.x, 1.3, this.z, 8, '#ffe27a'); this.fx.confeti(this.x, .9, this.z, 12, ['#e9c48f', '#e23b4e', '#fffaf0', LIMON], 5); }
  alVolver() { this.volvio = true; this.T.sacude(8); this.fx.humo(this.x, .1, this.z, 5, '#ffffff', .5, 2.5); }
  cae(t, dt, s) { const T = this.T, b = T.b; T.expr(X.ko); this._pecho(s); if (this.hoyo) { const k = clamp(t / .6); b.root.position.y -= 6 * t * t; b.root.scale.setScalar(Math.max(.001, 1 - k)); b.cuerpo.rotation.set(this.dz * t * 7, t * 8, -this.dx * t * 7); return; } const k = kf(t, 0, 0, .16, 1.62, .28, 1.38, .40, 1.52, 9, 1.52); b.cuerpo.rotation.set(this.dz * k, 0, -this.dx * k); b.cuerpo.position.y += .06; this._hule(dt); if (this.una('pof', t > .15)) { this.fx.humo(this.x + this.dx, .15, this.z + this.dz, 7, '#e4ddcf', .6, 3); T.sacude(-5); } if (this.s?.type === 'muneco' && t > .3 && this.cada('es', .3, dt)) this.fx.part.pon({ tipo: 3, x: this.x + this.dx * 1.1, y: .7, z: this.z + this.dz * 1.1, vx: 0, vy: 1, vz: 0, s0: .3, s1: .1, vida: .5, color: '#ffe27a', brillo: 1.3 }); }
  fuera(dt) { const f = super.fuera(dt); const e = 1 - suave((this.tk - .3) / .2); this.T.b.root.scale.setScalar(Math.max(.001, e)); return f; }
}

// ── Gota de tinta ───────────────────────────────────────────
const TINTAS = ['#ff2f87', '#16c4e4', '#ffd21f', '#b6f000', '#8b4dff'].map((c) => new THREE.Color(c));
class Gota extends Objeto {
  constructor(c) { super('gota', c); this.dura = .32; this.c = TINTAS[(c.s.id || 0) % TINTAS.length]; this.T.cuerpo.material.color.set('#ffffff'); this.css = '#' + this.c.getHexString(); }
  _luz(v) { const c = this.c, L = this.T.luz; L[1].setRGB(c.r * v, c.g * v, c.b * v); L[2].setRGB(.6, .6, .6); this.T.cuerpo.material.color.copy(c); }
  pose(dt) { const b = this.T.b, k = this.nace, f = sin(this.t * 3.2), n = Math.min(1, k / .4); b.g.position.y += .26 + .10 * f + (1 - n) * (1 - n) * 5; b.g.scale.set(1 - .07 * f, 1 + .09 * f, 1 - .07 * f); b.g.rotation.y = sin(this.t * 1.4) * .55; b.g.rotation.z = sin(this.t * 2.1) * .10; b.g.rotation.x = -.22; if (this.una('ploc', k > .38)) { this.T.sacude(-6); this.fx.onda(this.x, this.z, this.css, 1.1, .3); } this._luz(.42 + .14 * f); if (this.cada('br', .5, dt)) this.fx.brillos(this.x, .9, this.z, 1, this.css, .5); }
  alCaer() { this.fx.onda(this.x, this.z, this.css, 1.5, .28); this.fx.brillos(this.x, .8, this.z, 6, this.css, .7); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; this.fx.gotas.suelta(this.x, .5, this.z, cos(a) * 3, 4, sin(a) * 3, .07, this.css, .5); } }
  cae(t) { const b = this.T.b, k = clamp(t / .3); b.g.position.y += .3 + 2.6 * k; b.g.scale.set(Math.max(.001, (1 - k) * (1 - .3 * k)), Math.max(.001, (1 - k) * (1 + 1.4 * k)), Math.max(.001, (1 - k) * (1 - .3 * k))); b.g.rotation.y = t * 22; this._luz(.6 + k); }
}

// ── Marca del tutorial ──────────────────────────────────────
class Marca extends Objeto {
  constructor(c) { super('marca', c); this.dura = .4; }
  pose(dt) { const b = this.T.b, k = brota(this.nace, .5), f = abs(sin(this.t * 3.4)); b.aro.scale.set(k * (1 + .05 * sin(this.t * 6.8)), 1, k * (1 + .05 * sin(this.t * 6.8))); b.aro.rotation.y = this.t * .9; b.flecha.position.y += .42 * f - .1; b.flecha.rotation.y = sin(this.t * 1.7) * .5; b.flecha.rotation.x = -.32; b.flecha.scale.setScalar(k * 1.1); if (f < .1 && this.cada('on', .5, dt)) this.fx.onda(this.x, this.z, LIMON, 1.2, .5); this.T.luz[1].setRGB(.42, .55, 0); }
  alCaer() { this.fx.confeti(this.x, .8, this.z, 26, FIESTA, 7); this.fx.onda(this.x, this.z, LIMON, 2.4, .4); this.fx.brillos(this.x, 1, this.z, 8, LIMON, 1.2); }
  cae(t) { const b = this.T.b, k = clamp(t / .36); b.aro.scale.set(Math.max(.001, 1 + .5 * k - 1.5 * k * k), 1, Math.max(.001, 1 + .5 * k - 1.5 * k * k)); b.flecha.position.y += 3 * k; b.flecha.rotation.y = t * 24; b.flecha.scale.setScalar(Math.max(.001, 1 - k)); this.T.luz[1].setRGB(.6, .8, 0); }
}

// ── Frasco de Tinta Madre ───────────────────────────────────
class Tinta extends Objeto {
  constructor(c) { super('tinta', c); this.dura = 3; const m = this.mv = vinil({ transparent: true, opacity: .13, roughness: .03, depthWrite: false }); this.vidrio = new THREE.Mesh(geoSuelta('tinta/vidrio'), m); this.vidrio.renderOrder = 2; this.T.b.frasco.add(this.vidrio); this.vidrio.position.set(0, -.30, 0); this.niv = 1; this.miedo = 0; }
  pose(dt, s) { const T = this.T, b = T.b, q = clamp((s.hp ?? 1) / (s.maxHp || this.max)); this.niv = damp(this.niv, .22 + .78 * q, 4, dt); const n = this.niv, P = this.peligro(), cerca = P ? clamp((4.2 - P.d) / 2.6) : 0; this.miedo = damp(this.miedo, Math.max(cerca, this.golpe > .2 ? 1 : 0), 6, dt); const m = this.miedo, tem = onda(this.t, 13) * .025 * m; b.root.scale.setScalar(brota(this.nace)); b.frasco.rotation.set(tem + T.muelle('gx', 0, 90, 5, dt), 0, tem + T.muelle('gz', 0, 90, 5, dt) + sin(this.t * 1.4) * .015); b.nivel.scale.y = n; const w = 1 - .02; const o = T.muelle('ol', b.frasco.rotation.z * 2.5, 60, 3.5, dt); b.ola.position.y = (b.nivel.position.y) + 1.20 * n; b.ola.rotation.set(sin(this.t * 2) * .05, 0, -o + sin(this.t * 1.6) * .05); b.ola.position.y += .02 * sin(this.t * 2.6); void w; b.corcho.position.y += .05 * abs(sin(this.t * 2.6)) * (.3 + m) + this.golpe * .22; b.corcho.rotation.z = this.golpe * .3; this.ojos(lerp(.82, 1.2, m), -.7 * m - .1, P ? clamp(Math.atan2(P.x, P.z), -.75, .75) : sin(this.t * .7) * .4, P ? -.05 : .1 * sin(this.t * .9)); const v = .16 + .08 * sin(this.t * 2.2) + this.golpe * .5; T.luz[1].setRGB(v, v * .55, v * .9); const c = q > .34 ? 0 : .5 + .5 * sin(this.t * 9); T.luz[2].setRGB(.45 + .6 * c, .6 * (1 - c), .05); if (this.cada('bu', .35, dt)) this.fx.part.pon({ tipo: 5, x: this.x + (Math.random() - .5) * .6, y: .7 + 1.2 * n, z: this.z + (Math.random() - .2) * .5, vx: 0, vy: .8, vz: 0, s0: .10, s1: .22, vida: .5, color: '#bff6ff', brillo: 1 }); }
  alGolpe() { this.T.empuja('gz', (Math.random() < .5 ? -1 : 1) * 3.2); this.T.empuja('gx', 1.6); this.w.sacude?.(.3); for (let i = 0; i < 9; i++) { const a = Math.random() * TAU, c = ['#ff2f87', '#16c4e4', '#8b4dff'][i % 3]; this.fx.gotas.suelta(this.x, 1.9, this.z, cos(a) * 4, 4 + Math.random() * 3, sin(a) * 4, .10, c, .9); } this.fx.humo(this.x, 1, this.z, 6, '#b7b4ab', .6, 3); }
  alCaer() { this.w.sacude?.(.9); const f = this.fx; f.explosionTinta?.(this.x, this.z, 0, 1, '#ff2f87', '#16c4e4', 2); f.onda(this.x, this.z, '#ff2f87', 4, .5); f.manchas.pon(this.x, this.z, 2.3, '#8b4dff', { vida: 9 }); f.manchas.pon(this.x + .8, this.z + .7, 1.6, '#16c4e4', { vida: 9 }); f.manchas.pon(this.x - .9, this.z + .4, 1.5, '#ff2f87', { vida: 9 }); this.vidrio.visible = false; const L = this.lluvia ||= new Lluvia(this.w, new THREE.TetrahedronGeometry(.20), 16, vinil({ transparent: true, opacity: .5, roughness: .05 })); const g = L.malla.geometry; if (!g.attributes.tinte) g.setAttribute('tinte', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 4).fill(255), 4, true)); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, q = 3 + Math.random() * 3, vy = 4 + Math.random() * 4, x0 = this.x, z0 = this.z, r = Math.random() * 6; L.pon({ dur: 1.4, x: x0, z: z0, s: 1, fn: (o, k, p, e, s) => { const t = o.t, h = 1.2 + vy * t - 10 * t * t, u = h < .05 ? (o.tp ??= t) : t; p.set(x0 + cos(a) * q * u, Math.max(.05, h), z0 + sin(a) * q * u); e.set(u * 8 + r, r, u * 6); const S = (.6 + (i % 3) * .3) * (1 - suave((k - .8) / .2)); s.set(S, S * .35, S); } }); } }
  cae(t, dt) { const T = this.T, b = T.b, k = suave(t / .5); b.nivel.scale.set(1 + .5 * k, Math.max(.02, this.niv * (1 - k * .96)), 1 + .5 * k); b.ola.position.y = b.nivel.position.y + Math.max(.06, 1.2 * this.niv * (1 - k * .93)); b.ola.scale.setScalar(1 + .5 * k); b.corcho.position.y += Math.max(-1.78 + .02, 5 * t - 10 * t * t); b.corcho.position.x += .9 * Math.min(1, t * 1.4); b.corcho.rotation.z = -Math.min(t * 6, 1.5); const g = 9.5 * t * t; b.collar.position.y -= Math.min(1.50, g); b.collar.position.x -= .35 * clamp(t * 2); b.collar.rotation.z = kf(t, 0, 0, .4, .5, .55, .16, 9, .16); const et = clamp(t / .5); b.etiq.position.y -= Math.min(.86, g * .7); b.etiq.position.z += .62 * et; b.etiq.rotation.x = -1.5 * et; b.etiq2.scale.setScalar(.001); this.ojos(t < .4 ? 1.25 : .35, -1, 0, .3); T.luz[1].setRGB(.12, .07, .10); T.luz[2].setRGB(.4, .05, .05); const s = 1 - suave((t - 2.6) / .4); if (this.saliendo) b.root.scale.setScalar(Math.max(.001, s)); }
  fuera(dt) { this.saliendo = true; if (this.vivo) { this.dura = .4; } return super.fuera(dt); }
  dispose() { this.vidrio.removeFromParent(); this.mv.dispose(); super.dispose(); }
}

// ── Carrito del drop ────────────────────────────────────────
class Carrito extends Objeto {
  constructor(c) { super('carrito', c); this.dura = 1.4; this.yaw = PI / 2 - (c.s.ang || 0); this.rod = 0; this.miedo = 0; this.cj = [1, 1, 1]; }
  pose(dt, s) {
    const T = this.T, b = T.b, v = Math.hypot(this.vx, this.vz), q = clamp((s.hp ?? 1) / (s.maxHp || this.max)), ang = s.ang ?? 0, d = angDif(this.yaw, PI / 2 - ang); this.yaw += d * (1 - Math.exp(-6 * dt)); this.root.rotation.y = this.yaw; this.rod += v * dt / .34; const m0 = clamp(v / 1.2), br = abs(sin(this.rod * 1.5)) * .045 * m0, P = this.peligro(), cerca = P ? clamp((4.6 - P.d) / 3) : 0; this.miedo = damp(this.miedo, Math.max(cerca, this.golpe > .2 ? 1 : 0), 6, dt); const m = this.miedo, tem = onda(this.t, 14) * .018 * m;
    b.root.scale.setScalar(brota(this.nace)); for (let i = 0; i < 3; i++) b['ru' + i].rotation.x = this.rod * (i > 1 ? 1.7 : 1); b.ru2.rotation.y = clamp(-d * 2, -.6, .6); b.caja.position.y += br; b.caja.rotation.set(sin(this.rod * 1.5) * .02 * m0 + T.muelle('gx', 0, 90, 5, dt), 0, tem + T.muelle('gz', clamp(d * .4, -.12, .12), 90, 5, dt)); const so = T.muelle('so', -b.caja.rotation.z * 1.6, 70, 4, dt); b.sombri.rotation.set(-.05 * m0 + tem, 0, so + (q < .5 ? .16 : 0) + (q < .25 ? .12 : 0)); b.lona.rotation.y = this.t * .35; b.lona.scale.set(1 - .05 * m, 1 + .06 * m + .02 * sin(this.t * 3), 1 - .05 * m); b.timbre.rotation.z = m0 * onda(this.t, 6) * .14;
    const quedan = q > .67 ? 3 : q > .34 ? 2 : q > 0 ? 1 : 0; for (let i = 0; i < 3; i++) { const si = i === 2 ? quedan > 2 : i === 1 ? quedan > 1 : quedan > 0; this.cj[i] = damp(this.cj[i], si ? 1 : 0, 9, dt); b['cj' + i].scale.setScalar(Math.max(.001, this.cj[i])); b['cj' + i].position.y += br * (1 + i * .5) + (1 - this.cj[i]) * .9; b['cj' + i].rotation.z = onda(this.t + i, 1.3) * .02 * m0 + (1 - this.cj[i]) * 2; }
    this.ojos(lerp(.80, 1.2, m), -.75 * m, P ? clamp(Math.atan2(P.x, P.z), -.7, .7) : sin(this.t * .8) * .25, 0); if (v > .5 && this.cada('po', .16, dt)) this.fx.polvo(this.x - this.vx / v * .7, this.z - this.vz / v * .7, 0, 0, 1); if (q < .5 && this.cada('hu', q < .25 ? .10 : .22, dt)) this.fx.part.pon({ tipo: 0, x: this.x - this.vx * .1, y: 1.15, z: this.z - this.vz * .1, vx: 0, vy: 1.8, vz: 0, s0: .22, s1: .8, vida: .7, color: '#6b6862', al: .55, rot: Math.random() * 6, fr: 1 });
  }
  alGolpe() { this.T.empuja('gz', (Math.random() < .5 ? -1 : 1) * 3.4); this.T.empuja('gx', -1.4); this.w.sacude?.(.3); this.fx.confeti(this.x, 1.6, this.z, 14, ['#c98f55', LIMON, '#ff2f87', '#ffffff'], 6); this.fx.humo(this.x, 1, this.z, 6, '#b7b4ab', .6, 3); }
  alCaer() { this.w.sacude?.(.8); this.fx.confeti(this.x, 1.4, this.z, 34, ['#c98f55', LIMON, '#ff2f87', '#ffffff'], 9); this.fx.humo(this.x, .8, this.z, 16, '#e4ddcf', 1.1, 6); this.fx.onda(this.x, this.z, '#ffffff', 3, .4); }
  cae(t, dt) { const b = this.T.b, k = kf(t, 0, 0, .3, 1.45, .45, 1.28, .6, 1.38, 9, 1.38), e = this.saliendo ? Math.max(.001, 1 - suave((t - 1.1) / .3)) : 1; b.root.scale.setScalar(e); b.caja.rotation.z = -k; b.caja.position.y += .24 * clamp(t / .3); b.caja.position.x += .30 * clamp(t / .3); b.sombri.rotation.z = -.35 * clamp(t / .4); b.ru0.position.y += Math.max(0, 2.4 * t - 6 * t * t); b.ru0.position.x += Math.min(t, .7) * 1.2; b.ru0.rotation.set(t * 9 * clamp(1 - t), 0, 1.5 * clamp(t * 2)); b.ru1.rotation.x = this.rod + 5 * (1 - Math.exp(-t * 2)); for (let i = 0; i < 3; i++) b['cj' + i].scale.setScalar(.001); this.ojos(t < .35 ? 1.25 : .30, -1, 0, -.2); if (this.cada('hu', .12, dt)) this.fx.humo(this.x, 1, this.z, 1, '#6b6862', .8, 1.6); }
  fuera(dt) { if (this.vivo) { // llegó a la meta: brinca, festeja y se guarda
    dt = this.dt = Math.min(dt, .05); this.t += dt; this.fin = (this.fin || 0) + dt; const T = this.T, b = T.b, t = this.fin; T.empieza(); b.caja.position.y += abs(sin(t * 9)) * .35; b.caja.rotation.z = sin(t * 9) * .1; this.ojos(.5, -.2); b.root.scale.setScalar(Math.max(.001, 1 - suave((t - .6) / .3))); T.termina(dt); if (t < .03) this.fx.confeti(this.x, 1.8, this.z, 30, FIESTA, 9); return t > .95; }
    this.saliendo = true; return super.fuera(dt); }
}

const O = { blanco: Blanco, muneco: MonitoP, gota: Gota, marca: Marca, tinta: Tinta, carrito: Carrito, lanzador: MonitoP, frasco: Tinta, caja: Carrito };
export const PROPS = ['blanco', 'muneco', 'gota', 'marca', 'tinta', 'carrito'];
export const crearProp = (tipo, c) => new (O[tipo] || Blanco)(c);
