// BORRABARDAS: cubeta-monstruo de pintura gris con un rodillo gigante. Su punto débil es el
// sticker INKCAP que alguien le pegó en la espalda. Con cada fase se le escurren los colores que borró.
import { Jefe, V3, TAU, PI, clamp, damp, kf, suave, lerp, rebote, onda, LIMON } from './base.js';
import { geoSuelta } from '../titere.js';

const sin = Math.sin, cos = Math.cos, abs = Math.abs, GRIS = '#8f96a2';
export class Borrabardas extends Jefe {
  constructor(c) { super('borrabardas', c); this.alto = 3; this.radio = 1.2; this.kGiro = 8; this.root.scale.setScalar(1.1); this.gira = 0; this.vr = 0; this.rod = { y: 0, z: 0, rx: 0, ry: 0, rz: 0, x: 0 }; this.ch = [0, 0]; }
  /** Rodillo: posición y giro respecto a su reposo. */
  R(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const r = this.T.b.rodillo; r.position.x += x; r.position.y += y; r.position.z += z; r.rotation.set(rx, ry, rz, 'YXZ'); }
  /** Tapa: 0 cerrada, 1 normal, 1.6 abierta de susto. Asa: 1 sonrisa colgada, 0 al frente. */
  cara(tapa, abre, enojo, mx = 0, my = 0, asa = 0) { this.T.b.tapa.rotation.x = -.44 * tapa; this.T.b.tapa.rotation.z = enojo * .10 * sin(this.t * .7); this.ojos(abre, enojo, mx, my); this.T.b.asa.rotation.x = -asa; }
  poses = {
    reposo(u, t, dt) { this.poses.camina.call(this, u, t, dt); },
    entra(u, t, dt) { this.aEntra(u, t); const b = this.T.b, k = clamp((u - .34) / .66), g = kf(k, 0, 0, .25, .2, .5, 1, .8, 1, 1, 0); this.R(0, .25 * g, -.10 * g, -1.15 * g); this.cara(k < .2 ? .15 : 1 + .7 * g, k < .2 ? 1.2 : 1, -.2 + g * .8, 0, 0, .25 * abs(onda(t, 5)) * g); b.cuerpo.rotation.x = -.16 * g; if (g > .9 && this.cada('bra', .12, dt)) this.T.sacude(.9); if (g > .8) this.w.sacude?.(.04); },
    camina(u, t, dt) {
      const b = this.T.b, k = clamp(this.vel / 2.2), f = this.camina(dt, 1.7, 1); this.piernas(f, .85 * k, .14); b.cadera.position.y += abs(cos(f)) * .10 * k; b.cuerpo.rotation.set(.06 * k, sin(f) * .07 * k, sin(f) * .10 * k); this.vr = this.adel * 2.2; this.unaMano = true; this.R(0, sin(this.t * 1.7) * .02, .05 * sin(f) * k, .03, sin(this.t * .8) * .10, 0); this.cara(1 + sin(this.t * 1.5) * .06 + abs(cos(f)) * .10 * k, .9, .5, sin(this.t * .9) * .25, -.05, .06 * abs(sin(f)));
    },
    apunta(u, t, dt) { // se echa para atrás, talla el piso y lo patina: ya viene
      const b = this.T.b, k = kf(u, 0, 0, .28, 1, .8, 1, 1, .8), q = kf(u, 0, 0, .3, .3, 1, 1), tem = onda(t, 14) * .02 * q; b.cadera.position.y -= .22 * k; b.cadera.position.z -= .34 * k; b.cuerpo.rotation.set(-.20 * k, tem, tem); this.vr = -30 * q; this.R(0, -.02, -.30 * k + tem * 2, .10 * k, tem, 0); this.piernas(t * 20, .4 * q, .10); this.cara(.62, .85, 1, 0, -.12, 0); this.T.sqx = 1 - .08 * k; if (this.cada('po', .05, dt)) { const p = this.punto(1.4); this.fx.polvo(p.x + this.lat(.8).x, p.z + this.lat(.8).z, this.dx * 2.4, this.dz * 2.4, 2); this.fx.polvo(p.x - this.lat(.8).x, p.z - this.lat(.8).z, this.dx * 2.4, this.dz * 2.4, 2); }
    },
    rueda(u, t, dt) { // a toda: el rodillo jala y las botas ni tocan
      const b = this.T.b, f = t * 30, e = suave(t / .12); this.T.sqx = 1; b.cadera.position.y += .08 + abs(sin(f)) * .08; b.cuerpo.rotation.set(.30 * e, 0, sin(f) * .04); this.piernas(f, 1.25, .18); this.vr = 34; this.R(0, 0, .14 * e, .05, sin(f * .5) * .03, 0); this.cara(1.45 + sin(t * 26) * .12, .84, 1, 0, 0, .5 + .2 * sin(t * 22)); if (this.una('ya', true)) this.T.sacude(6);
      if (this.cada('go', .035, dt)) { const p = this.punto(1.3), l = this.lat((Math.random() - .5) * 2.2); this.fx.gotas.suelta(p.x + l.x, .3, p.z + l.z, -this.dx * 3 + (Math.random() - .5) * 3, 2.5 + Math.random() * 3, -this.dz * 3 + (Math.random() - .5) * 3, .05 + Math.random() * .07, GRIS, .7); this.fx.polvo(this.x, this.z, this.dx, this.dz, 2); }
    },
    atorado(u, t, dt) { // el rodillo se clavó en el muro: jala y jala
      const b = this.T.b, k = 1 - suave((u - .88) / .12), j = Math.max(0, onda(t, 1.9)), h = Math.exp(-t * 6); this.vr = 0; b.cadera.position.z -= (.10 + .20 * j) * k; b.cadera.position.y -= .10 * k; b.cuerpo.rotation.set((-.12 - .24 * j) * k + h * .5, 0, onda(t, .95) * .08 * k); this.R(0, .10 * k, .26 * k, .04 * k + onda(t, 11) * .02 * j, onda(t, 1.9) * .03 * k, .10 * k); b.piernaL.rotation.x = -.6 * k * j; b.piernaR.rotation.x = -.35 * k; this.cara(1.2 + .5 * j * k, j > .3 ? .5 : 1.1, -.7 * k, 0, .1, .2 * j); if (this.una('pum', true)) { this.T.sq = .62; const p = this.punto(1.9); this.fx.humo(p.x, .8, p.z, 12, '#e4ddcf', 1, 5); this.fx.chispas?.(p.x, 1, p.z, 8, '#fff3c0', 8); } if (this.una('suda' + Math.floor(t * 3), j > .8)) { const p = this.punto(.3); this.fx.gotas.suelta(p.x, 2.9, p.z, (Math.random() - .5) * 3, 3, (Math.random() - .5) * 3, .06, '#bfe6ff', 0); }
    },
    barrido(u, t, dt) { // enrosca el cuerpo y suelta el giro
      const T = this.T, b = T.b, k = kf(u, 0, 0, .45, 1, .84, 1.1, 1, .3), g = kf(u, .84, 0, 1, 1), tem = onda(t, 15) * .02 * u; T.eje.rotation.y = -.95 * k * (1 - g) + 2.4 * g; b.cadera.position.y -= .16 * k * (1 - g); b.cuerpo.rotation.set(-.05 * k, -.25 * k + tem, -.10 * k); this.R(0, .42 * k, .10 * k, -.42 * k, -.2 * k, .10 * k); this.vr = 0; this.cara(.7, .8, 1, .4 * k, 0); T.sqx = 1 - .10 * k * (1 - g);
    },
    mareado(u, t, dt) { // termina la vuelta con todo y se queda viendo doble
      const T = this.T, b = T.b, g = suave(t / .42), k = suave((t - .30) / .3) * (1 - suave((u - .86) / .14)); T.sqx = 1; T.eje.rotation.y = 2.4 + (TAU * 2 - 2.4) * (1 - (1 - g) ** 1.6); this.R(0, lerp(.30, 0, g), lerp(.35, 0, g), lerp(-.30, 0, g), 0, 0); if (t < .42) { this.cara(1.7, 1.2, 1); if (this.una('zas', true)) { this.fx.onda(this.x, this.z, GRIS, 3.3, .35); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; this.fx.gotas.suelta(this.x + cos(a) * 1.8, .7, this.z + sin(a) * 1.8, cos(a) * 7, 2 + Math.random() * 2, sin(a) * 7, .09, GRIS, .9); } } return; }
      this.mareo(t, k); this.unaMano = true; b.cuerpo.rotation.set(onda(t, .8) * .10 * k, 0, onda(t, .8, .25) * .14 * k); b.tapa.position.y += .02; this.cara(1.15 + onda(t, 1.6) * .25 * k, 1.15, -.5 * k, onda(t, 1.4) * .5 * k, onda(t, 1.4, .25) * .4 * k, .1); b.tapa.rotation.y = onda(t, .9) * .25 * k; this.estrellas(this.x, 3.35, this.z, 1.0, 5, .5);
    },
    brochazos(u, t, dt) { // sumerge el rodillo en su propia cubeta… y lo sacude al cielo
      const b = this.T.b, a = kf(u, 0, 0, .22, 1, .40, 1, .56, -.6, .8, -.3, 1, 0); this.R(0, 1.05 * Math.max(0, a) + .35 * Math.max(0, -a), -.55 * Math.max(0, a), -1.75 * Math.max(0, a) + .5 * Math.max(0, -a), 0, 0); b.cuerpo.rotation.x = -.24 * Math.max(0, a) + .38 * Math.max(0, -a); b.cadera.position.y -= .12 * Math.max(0, a); this.vr = 0; this.cara(1.75, 1, .7, 0, .25, .3); this.T.sqx = 1 + .05 * a;
      if (this.una('lanza', t > .02)) this.llueve(geoSuelta([{ m: 'objetos/gota', c: GRIS }]), { desde: () => { const p = this.punto(.9); return V3(p.x, 3.6, p.z); }, sale: Math.max(.2, (this.dur || .9) * .42), alto: 4.5, esc: 5, cae: (x, z, r) => { this.fx.manchas.pon(x, z, r * .85, GRIS, { vida: 6 }); this.fx.humo(x, .3, z, 5, '#c9ccd2', .7); for (let i = 0; i < 8; i++) { const q = Math.random() * TAU; this.fx.gotas.suelta(x, .3, z, cos(q) * 4, 3 + Math.random() * 3, sin(q) * 4, .07, GRIS, .7); } } });
      if (u > .40 && u < .58 && this.cada('sal', .03, dt)) { const p = this.punto(1.2), l = this.lat((Math.random() - .5) * 2); this.fx.gotas.suelta(p.x + l.x, 3.2, p.z + l.z, this.dx * 3 + (Math.random() - .5) * 3, 6 + Math.random() * 4, this.dz * 3 + (Math.random() - .5) * 3, .08, GRIS, .8); }
    },
    fase(u, t, dt) { const { k, b: q } = this.aFase(u, t), b = this.T.b; b.cadera.position.y -= .22 * k; b.cuerpo.rotation.x = .18 * k - .26 * q; this.R(0, .7 * q, 0, -1.2 * q, 0, 0); this.vr = 0; this.cara(.1 * k + 2.1 * q + (1 - k - q) * .9, 1.2 * q + .3 * k, 1, 0, 0, 1.2 * q); if (q > .4 && this.cada('ti', .02, dt)) { const a = Math.random() * TAU, C = this.fase > 2 ? ['#16c4e4', LIMON, '#ff2f87'] : ['#ff2f87', GRIS]; this.fx.gotas.suelta(this.x + cos(a) * .8, 2.6, this.z + sin(a) * .8, cos(a) * 4, 7 + Math.random() * 4, sin(a) * 4, .10, C[Math.random() * C.length | 0], .9); } },
    burla(u, t) { this.aBurla(u, t); this.unaMano = true; this.R(0, .2 * abs(onda(t, 2.6)), 0, -.3, onda(t, 1.3) * .2, 0); this.cara(1 + .7 * abs(onda(t, 2.6)), .55, -.3, 0, 0, .3 * abs(onda(t, 5))); },
    rendido(u, t, dt) { // se le va la tapa, se desborda de color y se sienta
      const b = this.T.b, k = suave(t / .5), T = this.T; this.vr = 0; T.sqx = 1; const w = kf(t, 0, 0, .25, 1, .5, -.6, .8, .3, 1.1, 0); T.eje.rotation.z = w * .16; b.cadera.position.y -= .50 * rebote(t / .55); b.piernaL.rotation.x = b.piernaR.rotation.x = -1.35 * k; b.cuerpo.rotation.x = -.10 * k; this.R(.5 * k, -.80 * k, .25 * k, .28 * k, .5 * k, .1 * k); this.suelto = k; this.cara(0, .62, -.9, 0, -.2, 0);
      const v = clamp(t / .9); b.tapa.position.y += 5.2 * v * (1 - v) * 2.2 - 2.28 * v * v; b.tapa.position.x += 1.9 * v; b.tapa.position.z += .9 * v; b.tapa.rotation.set(-v * 6.4, v * 3, .06); if (t < 1.6 && this.cada('co', .03, dt)) { const a = Math.random() * TAU, C = ['#ff2f87', '#16c4e4', LIMON, '#ffb21a', '#8a4dff']; this.fx.gotas.suelta(this.x, 2.2, this.z, cos(a) * 3, 8 + Math.random() * 4, sin(a) * 3, .09 + Math.random() * .06, C[Math.random() * 5 | 0], 1.1); }
    },
  };
  punto(d) { return { x: this.x + this.dx * d, z: this.z + this.dz * d }; }
  lat(d) { return { x: this.dz * d, z: -this.dx * d }; }
  alSubir(f) { if (f > 1) this.sube = f; }
  siempre(dt, s) {
    const T = this.T, b = T.b; this.gira += dt * this.vr; b.cilindro.rotation.x = this.gira; if (this.act !== 'rendido') this.suelto = 0;
    // colores que se le escapan
    const ya = s.act !== 'fase' || this.u > .45; this.ch[0] = damp(this.ch[0], this.fase > 1 && ya ? 1 : 0, 5, dt); this.ch[1] = damp(this.ch[1], this.fase > 2 && ya ? 1 : 0, 5, dt); b.chorro2.scale.set(this.ch[0] > .02 ? 1 : .0001, Math.max(.0001, this.ch[0]), this.ch[0] > .02 ? 1 : .0001); b.chorro3.scale.set(this.ch[1] > .02 ? 1.006 : .0001, Math.max(.0001, this.ch[1]), this.ch[1] > .02 ? 1.006 : .0001);
    // manos al mango
    this.dos = damp(this.dos ?? 0, this.unaMano ? 0 : 1, 9, dt); this.unaMano = false; const q = this.suelto || 0, L = this.en('rodillo', .10, .02, .04), R = this.en('rodillo', -.10, .36, -.20).lerp(this.en('cuerpo', -1.42, .42 + sin(this.t * 2.2) * .06 - .1 * sin(this.paso), .34 + .30 * sin(this.paso) * clamp(this.vel / 2)), 1 - this.dos), pL = this.en('cuerpo', 1.35, -.10, .9), pR = this.en('cuerpo', -1.35, -.10, .9); L.lerp(pL, q); R.lerp(pR, q); T.ik('hombroL', 'codoL', L, this.en('cuerpo', 2.6, .2, -1.4), .80, .76); T.ik('hombroR', 'codoR', R, this.en('cuerpo', -2.6, .2, -1.4), .80, .76); b.manoL.rotation.set(0, -.6, 0); b.manoR.rotation.set(0, .6, 0);
    const v = s.vuln ? 1 : .55 + .35 * sin(this.t * 5), m = b.blanco; T.luz[1].setRGB(.62 * v, .80 * v, 0); m.scale.setScalar(1 + (.02 + .02 * sin(this.t * 5)));
  }
}
