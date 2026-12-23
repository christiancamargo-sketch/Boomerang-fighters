// LA CABRA MECÁNICA: robot de feria de cuerda. Se arma en grupos para poder animarla.
// const c = cabraMecanica(t); c.pose({ ... }) cada cuadro (ver rodeo.js).
import { openPack } from '../render/modelos.js';
import cabeza from '../../recursos/modelos/arena_rodeo.json';
import datos from '../../recursos/modelos/arena_rodeo.bin';
import { logo, NEON } from './comun.js';
export const RODEO = openPack(cabeza, datos);

export function cabraMecanica(t, pos = [0, 0, 0]) {
  const P = {}, M = (g, n, o) => g.modelo(RODEO, n, o), par = (g, n, o = {}) => { M(g, n, o); M(g, n, { ...o, esc: [-1, 1, 1] }); }, TAU = Math.PI * 2;
  P.raiz = t.grupo('cabra', (r) => {
    P.cuerpo = r.grupo('cabra-cuerpo', (g) => {
      M(g, 'cabra_cuerpo'); M(g, 'cabra_silla'); M(g, 'cabra_escape', { mat: 'metal' }); M(g, 'cabra_corazon', { pos: [0, 1.0, 1.0], rot: [-.12, 0, 0], esc: 1.15, mat: 'brillo' });
      for (const z of [.20, .06, -.35, -.49]) for (let i = 0; i < 9; i++) { const a = .1 + i / 8 * (Math.PI - .2), e = 2 / 2.6, c = Math.cos(a), s = Math.sin(a); g.bola(.024, { pos: [Math.sign(c) * Math.abs(c) ** e * .515, 1.0 + s ** e * .455, z], seg: 7, color: '#cfd2dc', mat: 'metal' }); }
      for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, f = (b) => [.395 * Math.sin(b), 1.235 - .165 * Math.cos(b), .655 + .335 * Math.cos(b)], p = f(a), q = f(a + .02); g.modelo(RODEO, 'eslabon', { pos: p, rot: [Math.atan2(-(q[1] - p[1]), Math.hypot(q[0] - p[0], q[2] - p[2])) * 0 + (i % 2 ? 1.25 : -.3), Math.atan2(-(q[2] - p[2]), q[0] - p[0]), Math.atan2(q[1] - p[1], Math.hypot(q[0] - p[0], q[2] - p[2]))], esc: 1.2, mat: 'metal', color: '#eef1f6' }); }
      for (const s of [-1, 1]) g.pinta(.44, .20, (c, w, h) => logo(c, '#fff3d6', w / 2, h / 2, w * .96), { pos: [s * .565, 1.02, -.15], rot: [0, s * Math.PI / 2, 0], px: 220 });
      P.llave = g.grupo('cabra-llave', (k) => M(k, 'cabra_llave', { mat: 'metal', esc: 1.7 }), { pos: [0, 1.50, -.62], rot: [-.35, 0, 0] }); P.cola = g.grupo('cabra-cola', (k) => M(k, 'cabra_cola', { pos: [0, -1.2, .9] }), { pos: [0, 1.2, -.9] });
      P.cabeza = g.grupo('cabra-cabeza', (h) => {
        M(h, 'cabra_cabeza'); M(h, 'cabra_mascara'); par(h, 'cabra_cuerno'); par(h, 'cabra_cuerno2'); par(h, 'cabra_oreja'); M(h, 'cabra_gema', { mat: 'luz', fuerza: 1.73 });
        for (const s of [-1, 1]) { const o = { pos: [s * .222, .335, .640], rot: [-.10, s * .34, 0] }; M(h, 'cabra_aros', { ...o, mat: 'metal' }); M(h, 'cabra_foco', { ...o, mat: 'luz', fuerza: 1.71, color: '#ffb21f' }); const d = [o.pos[0] + Math.sin(s * .34) * .062, o.pos[1] + .008, o.pos[2] + Math.cos(.34) * .062]; h.bola(.050, { pos: d, esc: [.62, 1.25, .5], rot: o.rot, color: '#140c10', mat: 'brillo', seg: 12 }); h.bola(.017, { pos: [d[0] + .02, d[1] + .045, d[2] + .020], color: '#ffffff', mat: 'luz', fuerza: 1.72, seg: 7 }); }
        P.parpados = [-1, 1].map((s) => h.grupo('cabra-parpado', (k) => M(k, 'cabra_parpado', { esc: [1.02, 1.02, 1.15] }), { pos: [s * .222, .335, .640], rot: [0, s * .34, 0] }));
        P.quijada = h.grupo('cabra-quijada', (k) => M(k, 'cabra_quijada'), { pos: [0, -.03, .22] });
      }, { pos: [0, 1.36, .60] });
    });
    P.patas = [[.34, .58], [-.34, .58], [.34, -.62], [-.34, -.62]].map(([x, z], i) => r.grupo(`cabra-pata${i}`, (g) => M(g, 'cabra_pata'), { pos: [x, .90, z] }));
  }, { pos });
  void NEON; return P;
}
