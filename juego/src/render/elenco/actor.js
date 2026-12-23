// ─────────────────────────────────────────────────────────────
// ACTOR: base de enemigos y jefes. Lleva el reloj del acto, el rumbo, la
// velocidad, el destello al golpe y las reglas comunes de animación:
//   anticipación → golpe → recuperación, con mezcla suave entre actos.
// Los subtipos declaran `poses = { camina(u, t, dt, s) {…}, avisa… }`:
//   u = avance del acto 0..1 · t = segundos que lleva · s = estado de la simulación.
// Todo tolera campos faltantes (la sala por red manda menos cosas).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Titere, TAU, PI, clamp, damp, angDif, suave } from './titere.js';

export const LIMON = '#ccff00', GRISES = ['#cfc8b8', '#a9a497', '#8d929b', '#f4efe2', '#6b6862'];
export class Actor {
  constructor(id, { mundo, s }, o = {}) {
    this.w = mundo; this.id = id; this.T = new Titere(id, o); this.root = this.T.root; this.act = null; this.at = 0; this.yaw = PI / 2 - (s?.face ?? PI / 2); this.root.rotation.y = this.yaw; this.vx = this.vz = this.vel = 0; this.paso = Math.random() * 6; this.t = Math.random() * 9; this.lado = 0; this.adel = 0; this.parp = 1 + Math.random() * 3; this.mira = { x: 0, y: 0 }; this.tick = {};
  }
  get fx() { return this.w.fx; }
  get x() { return this.root.position.x; }
  get z() { return this.root.position.z; }
  /** Dirección al frente en el piso (x, z). */
  get dx() { return Math.sin(this.yaw); }
  get dz() { return Math.cos(this.yaw); }
  _reloj(dt, s) {
    this.t += dt; const act = s.act || 'camina'; if (act !== this.act) { const antes = this.act; this.act = act; this.at = s.actT > .1 ? s.actT : 0; this.tick = {}; this.T.corta(this.mezclas?.[act] ?? .13); this.alCambiar?.(act, antes, s); }
    else { this.at += dt; if (s.actT != null) { const d = s.actT - this.at; if (Math.abs(d) > .09) this.at = s.actT; else this.at += d * .25; } } this.dur = s.actDur || 0; this.u = this.dur > 0 ? clamp(this.at / this.dur) : 0;
    const x = this.x, z = this.z; if (s.vx != null) { this.vx = s.vx; this.vz = s.vz || 0; } else if (this.px != null && dt > 0) { this.vx = damp(this.vx, (x - this.px) / dt, 10, dt); this.vz = damp(this.vz, (z - this.pz) / dt, 10, dt); } this.px = x; this.pz = z; this.vel = damp(this.vel, Math.hypot(this.vx, this.vz), 12, dt);
    if (s.face != null) { const d = angDif(this.yaw, PI / 2 - s.face); this.giro = d; this.yaw += d * (1 - Math.exp(-(this.kGiro ?? 15) * dt)); } this.root.rotation.y = this.yaw; const c = Math.cos(this.yaw), n = Math.sin(this.yaw); this.adel = damp(this.adel, this.vx * n + this.vz * c, 9, dt); this.lado = damp(this.lado, this.vx * c - this.vz * n, 9, dt);
  }
  /** true una sola vez por acto cuando u (o t) pasa de k. */
  una(n, si) { if (si && !this.tick[n]) { this.tick[n] = 1; return true; } return false; }
  /** true cada `cada` segundos. */
  cada(n, cada, dt) { this.tick[n] = (this.tick[n] ?? cada) + dt; if (this.tick[n] >= cada) { this.tick[n] %= cada; return true; } return false; }
  /** Ojos con párpados: abre 0..1 (1.25 = susto), enojo −1..1, mirada (x, y) en radianes. */
  ojos(abre = 1, enojo = 0, mx = 0, my = 0, bajo = 0) {
    const b = this.T.b; let k = abre; if (abre > .3) { this.parp -= this.dt; if (this.parp < .12) k = abre * (this.parp < 0 ? 1 : Math.abs(this.parp - .06) / .06); if (this.parp < 0) this.parp = 1.4 + Math.random() * 3.4; }
    for (const [l, sg] of [['L', 1], ['R', -1]]) { if (b['ojo' + l]) b['ojo' + l].rotation.set(-my, mx, 0); if (b['parp' + l]) b['parp' + l].rotation.set(PI * .5 - k * PI * .76, 0, 0); if (b['parp' + l]) b['parp' + l].rotation.z = enojo * .5 * sg; if (b['bajo' + l]) b['bajo' + l].rotation.set(PI + PI * .42 - bajo * PI * .42, 0, 0); }
  }
  /** Estrellitas girando sobre la cabeza (en metros del mundo). */
  estrellas(x, y, z, r = .55, n = 3, tam = .3) { if (!this.cada('est', .045, this.dt)) return; for (let i = 0; i < n; i++) { const a = this.t * 4.2 + i / n * TAU; this.fx.part.pon({ tipo: 3, x: x + Math.cos(a) * r, y: y + Math.sin(a * 2) * .06, z: z + Math.sin(a) * r, s0: tam, s1: tam * .9, vida: .075, color: '#ffe27a', rot: a, brillo: 1.3 }); } }
  papelitos(x, y, z, n = 16, v = 5) { this.fx.confeti(x, y, z, n, GRISES, v); }
  /** Pasitos: regresa la fase y suelta polvo al pisar. */
  camina(dt, k = 2.6, polvo = .5) { const a = Math.floor(this.paso / PI); this.paso += dt * (this.vel * k + (this.vel > .25 ? 2.4 : 0)); if (polvo && this.vel > 1 && Math.floor(this.paso / PI) !== a) this.fx.polvo(this.x, this.z, this.vx * .05, this.vz * .05, 1); return this.paso; }
  /** Cae del cielo y aterriza con aplastón (acto «nace»). */
  aterriza(u, alto = 6, humo = 7) { const T = this.T; if (u < .42) { const k = u / .42; T.eje.position.y = alto * (1 - k * k); T.sqx = 1.16; } else { T.sqx = 1; if (this.una('cayo', true)) { T.sq = .55; T.sqv = 0; this.fx.humo(this.x, .15, this.z, humo, '#e4ddcf', .6, 3); this.fx.onda(this.x, this.z, '#ffffff', 1.4, .3); } const q = (u - .42) / .58; T.eje.position.y = Math.max(0, Math.sin(Math.min(1, q * 1.7) * PI)) * .22 * (q < .6 ? 1 : 0); } }
  update(dt, s) {
    dt = this.dt = Math.min(dt, .05); this.s = s; if (this.fin) return; if (s.alive === false) { if (!this.caido) { this.caido = true; this.T.sqx = 1; this.muere?.(this.kx || 0, this.kz || 0); } this.trasCaer?.(dt); return; } if (this.caido) { this.caido = false; }
    this._reloj(dt, s); const T = this.T; T.empieza(); (this.poses[this.act] || this.poses.camina).call(this, this.u, this.at, dt, s); this.siempre?.(dt, s); T.termina(dt); T.destello(clamp(T.fl * T.fl) * .9, '#ffffff');
  }
  evento() {}
  dispose() { this.T.dispose(); this.lluvia?.dispose(); }
}
export { THREE, TAU, PI, clamp, damp, suave };
