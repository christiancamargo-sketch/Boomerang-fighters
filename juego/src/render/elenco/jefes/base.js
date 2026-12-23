// ─────────────────────────────────────────────────────────────
// BASE DE JEFES: entrada con caída, cambio de fase, burla, golpe recibido,
// brillo limón cuando ya le duele, brazos con cinemática inversa y lluvias de
// proyectiles que caen justo donde la simulación avisó (state.tele).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Actor, LIMON, GRISES } from '../actor.js';
import { Lluvia, TAU, PI, clamp, damp, kf, suave, lerp, rebote, onda } from '../titere.js';

export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export class Jefe extends Actor {
  constructor(id, ctx, o) { super(id, ctx, o); this.brillaVuln = () => true; this.alto = 3; this.radio = 1.2; this.fase = 0; this.golpe = 0; this.vu = 0; this.kGiro = 9; this.peso = 1; this.poses = {}; this.lim = new THREE.Color(LIMON); this.S = null; }
  /** Punto de un hueso en coordenadas del eje (para la cinemática inversa). */
  en(b, x = 0, y = 0, z = 0) { const B = this.T.b[b], E = this.T.eje; B.updateWorldMatrix(true, false); return E.worldToLocal(B.localToWorld(V3(x, y, z))); }
  evento(e, S) {
    if (S) this.S = S;
    if (e.e === 'bossHit') { if (e.block) { this.T.sacude(-2.5); this.bloqueo = 1; this.alBloquear?.(e); } else { this.T.fl = 1; this.T.sacude(-7); this.golpe = 1; const dx = this.x - (e.x ?? this.x), dz = this.z - (e.z ?? this.z), n = Math.hypot(dx, dz) || 1; this.gx = dx / n; this.gz = dz / n; this.alDoler?.(e); } }
    else if (e.e === 'bossKo') { this.T.fl = 1; this.T.sacude(-10); this.alCaer?.(e); } else if (e.e === 'bossPhase') { this.T.fl = 1; }
    this.alEvento?.(e, S);
  }
  /** Avisos del jefe que nacieron con este acto. */
  avisos(kind) { return (this.S?.tele || []).filter((t) => t.by === 99 && (!kind || t.kind === kind)); }
  lluviaDe(geo, max = 14, mat) { return this.lluvia ||= new Lluvia(this.w, geo, Math.max(max, this.maxLluvia || 0), mat); }
  /**
   * Avienta una pieza por cada círculo avisado: sale de `desde(i)` a los `sale` s y cae cuando el aviso se cumple.
   * punta: true = vuela de punta (modelo con la punta hacia -Y) · queda = s que se queda clavada.
   */
  llueve(geo, { desde, sale = .25, alto = 7, esc = 1, giro = 9, color, cae, mat, punta, plano, queda = 0 }) {
    const L = this.lluviaDe(geo, 18, mat); this.avisos('circle').forEach((t, i) => {
      const o = desde(i), d = Math.max(.35, (t.dur || 1) - (t.t || 0) - sale), r = Math.random() * 6, rum = Math.atan2(t.x - o.x, t.z - o.z); let ya = false;
      L.pon({ t: -sale * (.55 + .45 * (i % 3) / 2), dur: d + queda, x: t.x, z: t.z, s: 1, c: color?.(i), fn: (q, _, p, e, s) => { const k = clamp(q.t / d), g = clamp(k * 6) * esc * (q.t > d ? 1 - suave((q.t - d - queda + .2) / .2) : 1); p.set(lerp(o.x, t.x, k), lerp(o.y, .1, k) + 4 * alto * k * (1 - k), lerp(o.z, t.z, k)); if (punta) { e.set(PI * (1 - suave(k * 1.15 - .05)) + (q.t > d ? onda(q.t, 9) * .12 * Math.exp(-(q.t - d) * 7) : 0), rum, 0, 'YXZ'); if (k >= 1) p.y += punta; } else if (plano) { const f = q.t > d ? 0 : (1 - k) * giro; e.set(-PI / 2 + f, r, f * .6, 'YXZ'); if (k >= 1) p.y = .05; } else e.set(r + k * giro, r * 2 + k * giro * .7, 0); s.set(g, g, g); if (k >= 1 && !ya) { ya = true; cae?.(t.x, t.z, t.r || 1.3, i); } }, fin: () => { if (!ya) cae?.(t.x, t.z, t.r || 1.3, i); } });
    });
  }
  // ── Actos comunes ──
  aEntra(u, t) { // cae, el piso retumba, se sacude y ruge
    const T = this.T; if (u < .34) { const k = u / .34; T.eje.position.y = 13 * (1 - k * k); T.sqx = 1.14; } else { T.sqx = 1; if (this.una('cayo', true)) { T.sq = .5; T.sqv = 0; this.w.sacude?.(.7); this.fx.humo(this.x, .3, this.z, 18, '#e4ddcf', 1.4, 7); this.fx.onda(this.x, this.z, '#ffffff', 4.5, .5); } } return u;
  }
  aFase(u, t) { // se encoge, tiembla y truena
    const T = this.T, k = kf(u, 0, 0, .28, 1, .42, 1, .52, 0, 1, 0), b = kf(u, .42, 0, .54, 1, .8, .5, 1, 0); T.eje.position.x = onda(t, 21) * .05 * k; T.eje.rotation.z = onda(t, 17) * .03 * (k + b); T.sqx = 1 - .20 * k + .10 * b; if (this.una('ruge', u > .45)) { T.sacude(6); this.w.sacude?.(.6); this.fx.onda(this.x, this.z, LIMON, 4.2, .5); this.fx.estrellas(this.x, this.alto * .6, this.z, 10, '#ffffff'); this.alRugir?.(); } return { k, b };
  }
  aBurla(u, t) { const T = this.T; T.eje.position.y = Math.abs(onda(t, 2.6)) * .16; T.eje.rotation.z = onda(t, 1.3) * .06; }
  mareo(t, k = 1) { const T = this.T; T.eje.rotation.z = onda(t, .75) * .10 * k; T.eje.rotation.x = onda(t, .75, .25) * .07 * k; }
  piernas(f, k, sube = .1) { const { piernaL: L, piernaR: R } = this.T.b; if (!L) return; L.rotation.x = -Math.sin(f) * .8 * k; R.rotation.x = Math.sin(f) * .8 * k; L.position.y += Math.max(0, Math.cos(f)) * sube * k; R.position.y += Math.max(0, -Math.cos(f)) * sube * k; }
  alCambiar() { this.nActo = (this.nActo || 0) + 1; }
  update(dt, s) {
    dt = this.dt = Math.min(dt, .05); this.s = s; this._reloj(dt, s); const T = this.T, P = this.poses; if (s.phase !== this.fase) { const a = this.fase; this.fase = s.phase || 1; this.alSubir?.(this.fase, a); }
    T.empieza(); const f = P[this.act] || P.reposo; if (f) f.call(this, this.u, this.at, dt, s); this.siempre?.(dt, s);
    this.golpe = damp(this.golpe, 0, 7, dt); this.bloqueo = damp(this.bloqueo || 0, 0, 9, dt); if (this.golpe > .01) { const c = Math.cos(this.yaw), n = Math.sin(this.yaw), lx = (this.gx || 0) * c - (this.gz || 0) * n, lz = (this.gx || 0) * n + (this.gz || 0) * c; T.eje.rotation.x += lz * this.golpe * .22; T.eje.rotation.z -= lx * this.golpe * .22; T.eje.position.x += lx * this.golpe * .18; T.eje.position.z += lz * this.golpe * .18; }
    T.termina(dt); this.trasPose?.(dt, s); this.vu = damp(this.vu, s.vuln && s.act !== 'rendido' && this.brillaVuln(s) ? 1 : 0, 10, dt); T.vul(this.vu * (.25 + .45 * (.5 + .5 * Math.sin(this.t * 9)))); T.destello(clamp(T.fl * T.fl) * .46, '#ffffff'); this.lluvia?.update(dt);
  }
  /** Truena en pedazos una sola vez al rendirse. */
  truena(L, colores = GRISES) { if (this.roto) return; this.roto = true; this.T.desarma(L, this.gx || 0, this.gz || .3, .9); this.fx.confeti(this.x, 1.6, this.z, 40, colores, 9); this.fx.humo(this.x, 1, this.z, 16, '#ffffff', 1.2, 6); this.w.sacude?.(.8); }
}
export { THREE, TAU, PI, clamp, damp, kf, suave, lerp, rebote, onda, LIMON, GRISES, Lluvia };
