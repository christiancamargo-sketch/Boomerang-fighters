// ─────────────────────────────────────────────────────────────
// ENEMIGOS GENERIK: copia · caja · rociador · escudo · dron · clon.
// Actos de la simulación: nace, camina, avisa, ataca, recupera, aturdido,
// esquiva (clon) y la caída (alive = false).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Actor, GRISES, LIMON } from './actor.js';
import { X } from './calcas.js';
import { TAU, PI, kf, clamp, damp, suave, rebote, lerp } from './titere.js';
import { Muneco, hacerGorra } from '../muneco.js';
import { vestir } from '../materiales.js';

const abs = Math.abs, sin = Math.sin, cos = Math.cos;
/** Base: nacer, aturdirse, recibir golpe y desarmarse son iguales para todos. */
class Enemigo extends Actor {
  constructor(id, ctx) { super(id, ctx); this.alto = 1.9; }
  piernas(f, k, sube = .07) { const { piernaL: L, piernaR: R } = this.T.b; if (!L) return; L.rotation.x = -sin(f) * .95 * k; R.rotation.x = sin(f) * .95 * k; L.position.y += Math.max(0, cos(f)) * sube * k; R.position.y += Math.max(0, -cos(f)) * sube * k; }
  evento(e) {
    if (e.e === 'foeHit') { this.T.fl = 1; this.T.sacude(-7); this.golpe = 1; } else if (e.e === 'foeKo') { this.kx = e.dx || 0; this.kz = e.dz || 0; } else if (e.e === 'foeBlock') this.bloquea?.(e); else if (e.e === 'foeCrash') { this.T.sacude(-9); this.T.fl = .5; } else if (e.e === 'shove') this.T.sacude(-4);
  }
  siempre(dt) { this.golpe = damp(this.golpe || 0, 0, 7, dt); if (this.golpe > .02) this.T.eje.rotation.x -= this.golpe * .5; }
  trasCaer(dt) { this.T.destello(Math.max(0, this.T.fl -= dt * 7) ** 2 * .9); this.ido = this.T.cae(dt, .85); }
  /** Si se fue sin avisar (`alive` se perdió en el camino), aquí mismo empieza su caída. */
  fuera(dt) { dt = this.dt = Math.min(dt, .05); if (!this.caido) { this.caido = true; this.T.sqx = 1; this.muere?.(this.kx || 0, this.kz || 0); } this.trasCaer(dt); return this.ido; }
}

// ── La Copia: juguete de cuerda mal impreso ──────────────────
class Copia extends Enemigo {
  constructor(c) { super('copia', c); this.g = hacerGorra('generik', { lod: c.mundo.q?.lod ? 1 : 0 }); this.g.scale.setScalar(.98); this.enMano = false; this._pon(false); this.T.expr(X.normal); this.kGiro = 11; }
  _pon(mano) { this.enMano = mano; const T = this.T; if (mano) { T.b.brazoR.add(this.g); this.g.position.set(-.24, -.38, .08); this.g.rotation.set(.3, 0, .5); } else { T.b.gorra.add(this.g); this.g.position.set(0, .015, -.02); this.g.rotation.set(-.28, .1, -.10); } }
  poses = {
    nace(u) { this.aterriza(u); const b = this.T.b; const k = u < .42 ? 1 : 1 - suave((u - .42) / .3); b.brazoL.rotation.z = 1.7 * k; b.brazoR.rotation.z = -1.7 * k; this.T.expr(u < .5 ? X.sorpresa : X.normal); },
    camina(u, t, dt) { const b = this.T.b, k = clamp(this.vel / 2.4), f = this.camina(dt, 2.5); this.piernas(f, .75 * k); b.cadera.position.y += abs(cos(f)) * .07 * k; this.T.eje.rotation.z = sin(f) * .15 * k; this.T.eje.rotation.x = .05 * k; b.pecho.rotation.y = -sin(f) * .22 * k; b.brazoL.rotation.x = sin(f) * .7 * k; b.brazoR.rotation.x = -sin(f) * .7 * k; b.cabeza.rotation.set(sin(this.t * 1.7) * .03, sin(this.t * .9) * .16 * (1 - k), -sin(f - .5) * .12 * k + sin(this.t * 1.3) * .04); this.T.expr(this.parpadea(dt)); },
    avisa(u, t) { // se enrolla como resorte y tiembla al final
      const b = this.T.b, k = kf(u, 0, 0, .35, 1.12, .55, 1, .88, 1.08, 1, .6), tem = u > .5 ? sin(t * 60) * .018 * u : 0; b.cadera.position.y -= .07 * k; b.cadera.rotation.y = -.55 * k; b.pecho.rotation.set(-.10 * k, -.55 * k + tem, 0); b.cabeza.rotation.set(.04, .95 * k, -.08 * k); b.brazoR.rotation.set(.55 * k, -.2 * k, -1.75 * k); b.brazoL.rotation.set(-1.15 * k, 0, .35 * k); b.piernaL.rotation.x = -.45 * k; b.piernaR.rotation.x = .38 * k; this.T.eje.rotation.x = -.13 * k; this.cuerda = 14; this.T.expr(X.fuerza);
    },
    recupera(u, t) { const b = this.T.b, a = kf(u, 0, 1, .22, 1.15, 1, 0); b.pecho.rotation.set(.32 * a, .85 * a, 0); b.cadera.rotation.y = .4 * a; b.brazoR.rotation.set(-1.7 * a, 0, -.35 * a); b.brazoL.rotation.set(.9 * a, 0, .3 * a); b.cabeza.rotation.y = -.8 * a; b.piernaR.rotation.x = .9 * a; b.piernaL.rotation.x = -.2 * a; b.cadera.position.y += sin(clamp(u * 1.6) * PI) * .10; this.T.eje.rotation.x = .16 * a; this.T.expr(u < .5 ? X.fuerza : X.normal); if (this.una('ya', true)) this.T.sacude(5); },
    aturdido(u, t) { const b = this.T.b, k = 1 - suave((u - .7) / .3); b.cabeza.rotation.set(-.25 * k, sin(t * 7) * .3 * k, cos(t * 7) * .25 * k); b.brazoL.rotation.z = .9 * k; b.brazoR.rotation.z = -.9 * k; this.T.eje.rotation.x = -.18 * k; b.piernaL.rotation.x = -.3 * k; this.cuerda = -9; this.T.expr(X.ko); this.estrellas(this.x, 1.95, this.z, .5); },
  };
  parpadea(dt) { this.parp -= dt; if (this.parp < -.11) this.parp = 1.5 + Math.random() * 3; return this.parp < 0 ? X.parpadeo : X.normal; }
  siempre(dt, s) {
    super.siempre(dt); const b = this.T.b; this.cuerda = damp(this.cuerda ?? 2.4, 2.4, 3, dt); this.llave = (this.llave || 0) + dt * this.cuerda; b.llave.rotation.z = this.llave + (this.llave * 2.2 % 1) * .25; const q = this.T.muelle('et', this.lado * .10 + this.T.eje.rotation.z * 1.4, 120, 5, dt); b.etiq.rotation.set(-this.adel * .07, 0, q);
    const m = this.act === 'avisa'; if (m !== this.enMano) this._pon(m); this.g.visible = s.hasCap !== false;
  }
  muere(x, z) { this.T.expr(X.ko); this.g.visible = false; this.T.desarma([['cabeza', .32, 6.4], ['brazoL', .1, 4.5], ['brazoR', .1, 5], ['llave', .08, 7, 22], ['cadera', .16, 3.2]], x, z); this.papelitos(this.x, 1, this.z, 12); }
  dispose() { this.g.children.forEach((m) => m.material.dispose()); super.dispose(); }
}

// ── La Caja: cartón con patas y muy mal genio ────────────────
class Caja extends Enemigo {
  constructor(c) { super('caja', c); this.kGiro = 9; this.T.expr(X.normal); }
  /** Tapas: 0 = abiertas a los lados, 1 = paradas, 1.6 = cerradas. */
  tapas(f, a, l) { const b = this.T.b, k = PI / 2; b.tapaF.rotation.x = -f * k; b.tapaB.rotation.x = a * k; b.tapaL.rotation.z = l * k; b.tapaR.rotation.z = -l * k; }
  mirada(mx, my, alto = 1, rojo = 0) { const o = this.T.b.ojos; o.position.x += mx; o.position.y += my; o.scale.set(1, alto, 1); this.T.luz[1].setRGB(.75, lerp(.75, .10, rojo), lerp(.68, .05, rojo)); }
  poses = {
    nace(u) { this.aterriza(u, 6, 10); const k = u < .42 ? 0 : rebote((u - .42) / .5); this.tapas(1.6 - k * .88, 1.6 - k * 1.25, 1.6 - k * 1.3); this.mirada(0, 0, u < .5 ? .1 : rebote((u - .5) / .4)); this.T.expr(X.normal); },
    camina(u, t, dt) { const b = this.T.b, k = clamp(this.vel / 2.2), f = this.camina(dt, 2.6); this.piernas(f, .7 * k, .09); b.cadera.position.y += abs(cos(f)) * .09 * k; b.caja.rotation.set(.05 * k + sin(f * 2) * .04 * k, sin(f) * .10 * k, sin(f) * .13 * k); const al = this.T.muelle('al', abs(cos(f)) * .28 * k, 190, 8, dt); this.tapas(.72 + al * .7 + sin(this.t * 1.3) * .03, .34 + al, .36 + al * .9); const p = (this.t % 3.1) < .1 ? .08 : 1; this.mirada(sin(this.t * .8) * .05 * (1 - k), 0, p); this.T.expr(X.normal); },
    avisa(u, t, dt) { // toro: se agacha, rasca el piso y baja la tapa como ceja
      const b = this.T.b, k = kf(u, 0, 0, .3, 1, 1, 1), jala = kf(u, 0, 0, .75, .6, 1, 1.15), ras = sin(clamp((u - .12) / .7) * PI * 5), tem = sin(t * 55) * .02 * u; b.cadera.position.y -= .13 * k; b.cadera.position.z -= .30 * jala; b.caja.rotation.set(-.12 * k - .16 * jala, tem, tem); b.piernaR.rotation.x = .3 * k + Math.max(0, ras) * 1.0 * k; b.piernaL.rotation.x = -.35 * k; this.tapas(-.62 * k, .8 * k, .75 * k); this.mirada(0, -.03 * k, 1 - .32 * k, k); this.T.expr(X.fuerza);
      if (ras > .8 && this.una('r' + Math.floor(t * 4), true)) this.fx.polvo(this.x - this.dx * .3, this.z - this.dz * .3, this.dx * 2.2, this.dz * 2.2, 4);
    },
    ataca(u, t, dt) { const b = this.T.b, f = t * 34, e = kf(u, 0, .4, .12, 1, 1, 1); b.caja.rotation.set(.40 * e, 0, sin(f) * .05); b.cadera.position.y += .04 + abs(sin(f)) * .05; this.piernas(f, 1.15, .10); this.tapas(1.25, .25, .25 + abs(sin(f)) * .12); this.mirada(0, 0, .72, 1); this.T.expr(X.fuerza); this.T.sqx = 1 - .09 * e; if (this.una('ya', true)) this.T.sacude(6); if (this.cada('po', .04, dt)) this.fx.polvo(this.x - this.dx * .5, this.z - this.dz * .5, this.dx * 1.4, this.dz * 1.4, 2); },
    recupera(u, t, dt) { const b = this.T.b, d = kf(u, 0, 1, .35, .8, 1, 0); this.T.sqx = 1; b.caja.rotation.x = -.42 * d; b.cadera.position.y -= .06 * d; b.piernaL.rotation.x = -.9 * d; b.piernaR.rotation.x = -.75 * d; const al = this.T.muelle('al', d * .9, 170, 7, dt); this.tapas(.72 + al * .7, .35 + al * .4, .36 + al * .6); this.mirada(0, .02, 1, 1 - u); this.T.expr(X.normal); if (u < .4 && this.cada('po', .05, dt)) this.fx.polvo(this.x, this.z, -this.dx * .6, -this.dz * .6, 2); },
    aturdido(u, t, dt) { // acordeón: se arruga contra el muro y rebota
      const b = this.T.b, k = 1 - suave((u - .78) / .22), a = Math.exp(-t * 3.2) * cos(t * 17); b.caja.scale.set(1 + a * .16, 1 - a * .24, 1 - a * .20); b.caja.rotation.set(-.14 * k, sin(t * 5) * .10 * k, sin(t * 6) * .13 * k); b.cadera.position.y -= .10 * k; b.piernaL.rotation.x = -.8 * k; b.piernaR.rotation.x = -.7 * k; b.piernaL.rotation.z = .3 * k; b.piernaR.rotation.z = -.3 * k; this.tapas(-.35 * k + .3 * (1 - k), -.3 * k + .3 * (1 - k), .12); this.mirada(sin(t * 8) * .05 * k, cos(t * 8) * .03 * k, .85); this.T.expr(X.ko); this.estrellas(this.x, 1.75, this.z, .62);
    },
  };
  muere(x, z) { this.T.expr(X.ko); this.T.luz[1].setRGB(.2, .2, .2); this.plano = 0; this.T.desarma([['tapaF', .03, 5.5], ['tapaB', .03, 6.5], ['tapaL', .03, 5], ['tapaR', .03, 6], ['piernaL', .1, 6.5, 20], ['piernaR', .1, 5.5, 20], ['cadera', .02, 2.6, 5]], x, z); this.papelitos(this.x, .8, this.z, 14); this.fx.humo(this.x, .4, this.z, 6, '#d9cbb0', .7); }
  trasCaer(dt) { super.trasCaer(dt); if (this.plano != null) { this.plano += dt; const k = suave(this.plano / .28), c = this.T.b.caja; c.scale.set(1 + .28 * k, 1 - .90 * k, 1 + .22 * k); c.position.y = this.T.p0[this.T.I.caja].y * (1 - k) + .04; } }
}

// ── El Rociador: atomizador con patas de pajarraco ───────────
class Rociador extends Enemigo {
  constructor(c) { super('rociador', c); this.kGiro = 12; }
  bombea(k) { const g = this.T.b.gatillo; g.rotation.x = k * .62; g.position.z -= k * .03; }
  poses = {
    nace(u) { this.aterriza(u); this.ojos(u < .5 ? 1.2 : 1, 0); this.T.b.cabeza.rotation.x = u < .42 ? -.3 : 0; },
    camina(u, t, dt) { // corre como paloma: la cabeza se queda y luego alcanza
      const b = this.T.b, k = clamp(this.vel / 2.4), f = this.camina(dt, 3.3); this.piernas(f, .95 * k, .09); b.cadera.position.y += abs(cos(f)) * .06 * k; const p = sin(f * 2); b.cuerpo.rotation.set(.14 * k + p * .05 * k, 0, sin(f) * .10 * k); b.cabeza.position.z += (p > 0 ? 1 : -1) * suave(abs(p)) * .055 * k; b.cabeza.rotation.set(-.12 * k + sin(this.t * 1.4) * .04, sin(this.t * .8) * .35 * (1 - k), -sin(f) * .08 * k); this.bombea(.10 + sin(this.t * 3) * .05); this.ojos(.92, .1, sin(this.t * .9) * .25, 0); },
    avisa(u, t) { // toma aire, se infla y jala el gatillo
      const b = this.T.b, k = kf(u, 0, 0, .3, .8, .8, 1, 1, 1.08), tem = sin(t * 58) * .022 * u; b.cadera.position.y -= .09 * k; b.cuerpo.rotation.x = -.26 * k; b.cuerpo.scale.set(1 + .16 * k + tem, 1 - .05 * k, 1 + .18 * k + tem); b.cabeza.rotation.set(-.34 * k, tem * 2, 0); b.cabeza.position.z -= .05 * k; b.piernaL.rotation.x = -.35 * k; b.piernaR.rotation.x = .25 * k; this.bombea(-.25 * k); this.ojos(1.1, .9 * k, 0, 0); if (u > .6 && this.cada('g', .07, this.dt)) this.fx.part.pon({ tipo: 0, x: this.x + this.dx * .55, y: 1.35, z: this.z + this.dz * .55, vx: 0, vy: .8, vz: 0, s0: .12, s1: .3, vida: .25, color: '#8a8d95', al: .8 });
    },
    ataca(u, t, dt) { // ¡fshhh!
      const b = this.T.b, k = kf(u, 0, .2, .12, 1.1, .3, 1, 1, .85), v = sin(t * 70) * .03; b.cuerpo.rotation.x = .30 * k; b.cuerpo.scale.set(1 - .12 * k, 1 + .06 * k, 1 - .12 * k); b.cabeza.rotation.x = .02 + v; b.cabeza.position.z += .07 * k; b.piernaR.rotation.x = .55 * k; b.piernaL.rotation.x = -.4 * k; this.bombea(1); this.ojos(.7, 1); if (this.una('ya', true)) this.T.sacude(5);
      for (let i = 0; i < 3; i++) { const a = Math.atan2(this.dz, this.dx) + (Math.random() - .5) * .95, q = 9 + Math.random() * 5; this.fx.part.pon({ tipo: 0, x: this.x + this.dx * .75, y: 1.42, z: this.z + this.dz * .75, vx: cos(a) * q, vy: -1.3 - Math.random() * 1.2, vz: sin(a) * q, s0: .22, s1: 1.15 + Math.random() * .5, vida: .42 + Math.random() * .22, color: i ? '#9a9ca3' : '#74777f', al: .75, rot: Math.random() * 6, fr: 2.6 }); }
    },
    recupera(u, t) { const b = this.T.b, k = 1 - suave((u - .55) / .45), j = sin(t * 13); b.cuerpo.rotation.x = .16 * k; b.cuerpo.scale.set(1 - .05 * k * j, 1 + .04 * k * j, 1); b.cabeza.rotation.set(.10 * k, sin(t * 6) * .12 * k, 0); b.cadera.position.y -= .05 * k; this.bombea(.4 + .4 * j * k); this.ojos(.62 + .33 * (1 - k), -.5 * k, 0, .1); },
    aturdido(u, t) { const b = this.T.b, k = 1 - suave((u - .7) / .3); b.cabeza.rotation.set(-.2 * k, sin(t * 8) * .7 * k, cos(t * 8) * .3 * k); b.cuerpo.rotation.x = -.22 * k; b.piernaL.rotation.x = -.5 * k; this.bombea(.3); this.ojos(1.15, -.5, sin(t * 9) * .5, cos(t * 9) * .4); this.estrellas(this.x, 2.05, this.z, .42); },
  };
  muere(x, z) { this.ojos(.1, -1); this.T.desarma([['cabeza', .22, 8.5, 26], ['piernaL', .1, 5], ['piernaR', .1, 4], ['cadera', .30, 3]], x, z); this.fuga = .55; this.papelitos(this.x, 1, this.z, 8); }
  trasCaer(dt) { super.trasCaer(dt); if ((this.fuga -= dt) > 0) { const p = this.T.b.cabeza.getWorldPosition(new THREE.Vector3()); this.fx.humo(p.x, p.y, p.z, 1, '#8a8d95', .4, 2.4); } }
}

// ── El Escudo: se esconde tras una etiqueta gigante; la espalda es su diana ─
class Escudo extends Enemigo {
  constructor(c) { super('escudo', c); this.kGiro = 14; this.choque = 0; }
  bloquea() { this.choque = 1; this.T.sacude(-3); }
  tapa(z, y, rx, rz = 0) { const e = this.T.b.escudo; e.position.z += z; e.position.y += y; e.rotation.set(rx, 0, rz); const b = this.T.b; for (const l of ['brazoL', 'brazoR']) { b[l].rotation.x = -y * 1.2; b[l].scale.z = 1 + z * 1.6; } }
  poses = {
    nace(u) { this.aterriza(u, 6, 10); this.tapa(0, u < .42 ? .1 : 0, u < .42 ? -.2 : 0); this.ojos(1.1); },
    camina(u, t, dt) { const b = this.T.b, k = clamp(this.vel / 2), f = this.camina(dt, 2.7); this.piernas(f, .75 * k); b.cadera.position.y += abs(cos(f)) * .06 * k; b.cuerpo.rotation.set(.06, 0, sin(f) * .07 * k); this.tapa(0, abs(cos(f - .4)) * .05 * k + sin(this.t * 1.8) * .012, .02, -sin(f) * .05 * k); const asoma = Math.max(0, sin(this.t * .9)); b.cabeza.position.y += .05 * asoma; b.cabeza.rotation.set(.06, sin(this.t * 1.1) * .22, 0); this.ojos(.95, .25, sin(this.t * 1.1) * .3, -.05); },
    avisa(u, t) { const b = this.T.b, k = kf(u, 0, 0, .4, 1, .85, 1.05, 1, .9), tem = sin(t * 56) * .015 * u; b.cadera.position.y -= .14 * k; b.cadera.position.z -= .20 * k; b.cuerpo.rotation.set(-.16 * k, tem, 0); this.tapa(-.14 * k, .02, -.14 * k, tem); b.piernaR.rotation.x = .55 * k; b.piernaL.rotation.x = -.25 * k; b.cabeza.rotation.x = .16 * k; this.ojos(.62, 1); },
    ataca(u, t, dt) { const b = this.T.b, k = kf(u, 0, .3, .2, 1.15, 1, 1); b.cuerpo.rotation.x = .34 * k; b.cadera.position.y -= .05; this.tapa(.30 * k, .02, -.22 * k); this.piernas(t * 30, 1.05); this.ojos(.5, 1); if (this.una('ya', true)) this.T.sacude(5); if (this.cada('po', .04, dt)) this.fx.polvo(this.x - this.dx * .4, this.z - this.dz * .4, this.dx, this.dz, 2); },
    recupera(u, t) { // se quedó clavado con la etiqueta en el piso: ¡rodéalo!
      const b = this.T.b, k = kf(u, 0, 1, .7, 1, 1, 0), j = sin(t * 11); b.cuerpo.rotation.x = .42 * k + j * .03 * k; b.cadera.position.y -= .10 * k; this.tapa(.34 * k, -.12 * k, .30 * k); b.cabeza.rotation.set(.22 * k, 0, j * .04); b.piernaL.rotation.x = .3 * k; b.piernaR.rotation.x = .6 * k; this.ojos(.5 + .1 * j, -.9 * k); if (this.cada('s', .35, this.dt)) this.fx.gotas.suelta(this.x, 1.8, this.z, (Math.random() - .5) * 2, 2.4, (Math.random() - .5) * 2, .035, '#bfe6ff', 0);
    },
    aturdido(u, t) { const b = this.T.b, k = 1 - suave((u - .75) / .25); this.tapa(.12 * k, -.16 * k, .1 * k, .75 * k); b.escudo.position.x += .42 * k; b.cuerpo.rotation.x = -.2 * k; b.cabeza.rotation.set(-.15 * k, sin(t * 7) * .3 * k, cos(t * 7) * .22 * k); b.brazoR.rotation.z = -.8 * k; this.ojos(1.1, -.5, sin(t * 9) * .5, cos(t * 9) * .4); this.estrellas(this.x, 2.15, this.z, .5); },
  };
  siempre(dt) { super.siempre(dt); this.choque = damp(this.choque, 0, 9, dt); if (this.choque > .01) { const e = this.T.b.escudo; e.position.z -= this.choque * .22; e.rotation.x += this.choque * .25; e.rotation.z += sin(this.t * 60) * .06 * this.choque; } const p = .42 + .30 * (.5 + .5 * sin(this.t * 6)); this.T.luz[1].setRGB(.80 * p, p, 0); const m = this.T.b.blanco; m.scale.setScalar(1 + .07 * sin(this.t * 6)); }
  muere(x, z) { this.ojos(.1, -1); this.T.luz[1].setRGB(.1, .12, 0); this.T.desarma([['escudo', .05, 4.4, 6], ['cabeza', .3, 6.6], ['brazoL', .1, 5], ['brazoR', .1, 5], ['cadera', .3, 3]], x, z); this.papelitos(this.x, 1, this.z, 12); }
}

// ── El Dron Sellador ─────────────────────────────────────────
class Dron extends Enemigo {
  constructor(c) { super('dron', c); this.kGiro = 9; this.helice = 1; this.alt = 1.7; this.PISO = .60; }
  poses = {
    nace(u) { this.alt = lerp(7, 1.7, 1 - (1 - u) ** 3); this.ojos(1.1); },
    camina(u, t, dt, s) { this.alt = damp(this.alt, (s.y ?? 1.7) + sin(this.t * 3.1) * .10, 9, dt); this.ojos(.95, .15, sin(this.t * 1.2) * .3, -.25); },
    avisa(u, t) { // sube, tiembla… y se deja caer con todo
      this.alt = kf(u, 0, 1.7, .35, 2.35, .84, 2.55, 1, this.PISO); const b = this.T.b, k = suave(u / .3) * (u < .84 ? 1 : 0); b.sello.position.y += .11 * k; b.cuerpo.rotation.z = sin(t * 48) * .05 * u * k; this.helice = 1.8; this.ojos(1.12, .8 * k, 0, -.55); if (u > .84) this.T.sqx = 1.2; const l = sin(t * lerp(16, 60, u)) > 0 ? 2.4 : .2; this.T.luz[1].setRGB(l, l * .18, l * .12); return;
    },
    recupera(u, t, dt, s) {
      const p = clamp(t / .30); this.T.sqx = 1; if (this.una('pum', t < .3)) { this.T.sq = .5; this.T.sqv = 0; this.fx.manchas.pon(this.x, this.z, .95, '#7d7f86', { vida: 5, al: .8 }); this.fx.texto('COPIA', this.x, 1.1, this.z, { color: '#cf4b38', borde: '#f8f4ea', tam: .62, vida: .8 }); this.alt = this.PISO; } if (p >= 1) this.alt = damp(this.alt, Math.max(1.05, s.y ?? 1.7), 5, dt); this.helice = lerp(.25, 1, p); this.ojos(p < 1 ? .2 : .85, p < 1 ? 1 : -.3); if (p > .9 && p < 1.1) this.T.b.cuerpo.rotation.z = sin(t * 30) * .06;
    },
    aturdido(u, t, dt, s) { const k = 1 - suave((u - .7) / .3), b = this.T.b; this.alt = damp(this.alt, lerp(s.y ?? 1.7, 1.15, k), 7, dt); b.cuerpo.rotation.set(sin(t * 9) * .4 * k, t * 9 * k, cos(t * 9) * .4 * k); this.helice = .35; this.ojos(1.15, -.4, sin(t * 11) * .5, cos(t * 11) * .5); this.estrellas(this.x, this.alt + .75, this.z, .5); },
  };
  siempre(dt) { super.siempre(dt); const b = this.T.b; this.hv = damp(this.hv ?? 1, this.helice, 8, dt); this.helice = 1; this.ga = (this.ga || 0) + dt * 38 * this.hv; for (let i = 1; i < 5; i++) b[`rotor${i}`].rotation.y = this.ga * (i % 2 ? 1 : -1) + i; this.T.eje.position.y = this.alt; if (this.act === 'camina' || this.act === 'nace') { b.cuerpo.rotation.x += this.T.muelle('ix', clamp(this.adel * .09, -.5, .5), 90, 11, dt); b.cuerpo.rotation.z += -this.T.muelle('iz', clamp(this.lado * .09, -.5, .5), 90, 11, dt); b.sello.rotation.x = -b.cuerpo.rotation.x * .5; const l = sin(this.t * 7) > .3 ? 1.6 : .15; this.T.luz[1].setRGB(l, l * .18, l * .12); } }
  muere(x, z) { this.ojos(.1, -1); this.T.desarma([['rotor1', .05, 9, 30], ['rotor2', .05, 8, 30], ['rotor3', .05, 10, 30], ['rotor4', .05, 8, 30], ['sello', .3, 2.5], ['cuerpo', .22, 1.5, 9]], x, z); this.fuga = .7; }
  trasCaer(dt) { super.trasCaer(dt); if ((this.fuga -= dt) > 0) { const p = this.T.b.cuerpo.getWorldPosition(new THREE.Vector3()); this.fx.humo(p.x, p.y, p.z, 1, '#55525a', .35, .8); if (Math.random() < .3) this.fx.chispas(p.x, p.y, p.z, 2, '#ffd27a', 5); } }
}

// ── El Clon: fotocopia gris de alguien de la crew ────────────
class Clon {
  constructor({ mundo, s }) {
    this.w = mundo; const J = mundo.jug, o = J?.get(s.of) || J?.get(0), m = this.m = new Muneco({ char: o?.m.char || ['osote', 'michi', 'seri', 'axo'][(s.id || 0) % 4], playera: 'generik', gorra: 'generik', lod: mundo.q?.lod || 0, res: 1 }); this.root = new THREE.Group(); this.root.add(m.root); m.root.scale.setScalar(1.2); m.yaw = PI / 2 - (s.face ?? 0);
    vestir(m.cara.material, { tinte: false, rim: 0 }); m.gris(1); m.cara.material.userData.u.uGris.value = 1; m.vinil.material.color.set('#c9c6bf'); m.tela.material.color.set('#d5d2ca'); m.cara.material.color.set('#e6e3da'); this.t = 0; this.fl = 0;
  }
  evento(e) { const m = this.m; if (e.e === 'throw') m.evento('lanza'); else if (e.e === 'hit') m.evento('golpe'); else if (e.e === 'dash') m.sacude(4); else if (e.e === 'foeHit') { this.fl = 1; m.sacude(-6); } else if (e.e === 'foeKo') { this.kx = e.dx; this.kz = e.dz; } }
  update(dt, s) {
    this.t += dt; const m = this.m; if (s.alive === false) { if (!m.muerto) { m.desarma(this.kx || 0, this.kz || 0, 1); this.w.fx.confeti(this.root.position.x, 1.2, this.root.position.z, 18, GRISES, 6); } m.update(dt, {}); return; }
    const av = s.act === 'avisa', u = s.actDur ? clamp((s.actT || 0) / s.actDur) : 0; m.update(dt, { vx: s.vx || 0, vz: s.vz || 0, rumbo: s.face != null ? PI / 2 - s.face : undefined, cargando: av && s.hasCap !== false, carga: av ? u : 0, dash: s.act === 'esquiva', aturdido: s.act === 'aturdido' || s.stun > 0, tieneGorra: s.hasCap !== false });
    // sale de la copiadora: hoja plana que se infla
    if (s.act === 'nace') { const k = rebote(clamp((u - .35) / .5)), y = u < .35 ? kf(u, 0, .02, .35, 1.12) : 1; m.eje.scale.set(1, m.eje.scale.y * y, Math.max(.05, k)); m.root.position.y = 0; if (!this.hoja && u > .3) { this.hoja = 1; this.w.fx.confeti(this.root.position.x, 1, this.root.position.z, 10, ['#f8f4ea', '#d8d5cc'], 4); } }
    this.fl = Math.max(0, this.fl - dt * 7); m.destello(this.fl * this.fl * .9, '#ffffff'); m.cara.material.userData.u.uFlash.value = this.fl * this.fl * .9;
  }
  fuera(dt) { if (!this.m.muerto) this.m.desarma(0, 0, .8); this.m.update(Math.min(dt, .05), {}); return !this.m.root.visible; }
  dispose() { this.m.dispose(); this.root.removeFromParent(); }
}

const T = { copia: Copia, caja: Caja, rociador: Rociador, escudo: Escudo, dron: Dron, clon: Clon };
export const crearEnemigo = (tipo, c) => new (T[tipo] || Copia)(c);
export const ENEMIGOS = Object.keys(T);
void TAU; void LIMON;
