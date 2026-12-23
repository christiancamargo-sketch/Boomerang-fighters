// EL MOMENTO DE CADA JEFE, dibujado: reusa la pose que ya le sale y le pone nombre, tandas y brochazo.
// Las reglas viven en sim/momentos.js. Cada tanda reinicia el acto (bossAct trae `ola`).
// Y EL REMATE: ya vencido y quieto, cada jefe suelta una última línea.
import { V3, TAU } from './base.js';
import { geoSuelta } from '../titere.js';

const GRIS = '#9a9da6', CAFE = '#5a2c12', ROJO = '#d8222f';
/** Una pasada de pintura a lo largo de cada línea avisada. */
function pasada(j, L, c, c2) {
  for (const l of L) {
    const x = Math.cos(l.ang), z = Math.sin(l.ang), n = Math.max(5, Math.round(l.len / 1.7)), w = l.w || 1;
    for (let i = 0; i < n; i++) {
      const d = (i + .5) / n * l.len;
      j.fx.manchas.pon(l.x + x * d - z * (Math.random() - .5) * w * .3, l.z + z * d + x * (Math.random() - .5) * w * .3, w * .46, c, { vida: 1.6 + Math.random() * .5 });
      if (i % 2) j.fx.part.pon({ tipo: 2, x: l.x + x * d * .4, y: .7, z: l.z + z * d * .4, vx: x * l.len * 3, vy: .6, vz: z * l.len * 3, s0: Math.min(2.4, w), s1: .4, estira: 1.6, vida: .24, color: c2, sigue: 1, ad: .4 });
    }
  }
  j.w.sacude?.(.4);
}
const lineas = (j) => { if (j.una('traza', true)) j.franjas = j.avisos('line').map((l) => ({ ...l })); };

const MOMENTO = {
  borrabardas: { grito: '¡Segunda mano!', c: GRIS, c2: '#e9eaee', pose(u, t, dt, s) { lineas(this); this.poses.barrido.call(this, u, t, dt, s); } },
  zumbona: { grito: '¡Mandala!', lluvia: 26, pose(u, t, dt, s) { this.poses.aguijones.call(this, u, t, dt, s); } },
  espresso: { grito: '¡Ronda para todos!', pose(u, t, dt, s) { this.poses.tazas.call(this, u, t, dt, s); } },
  cabra: { grito: '¡Sin frenos!', pose(u, t, dt, s) { this.poses.salto.call(this, u, t, dt, s); } },
  copiadora: { grito: '¡Doble cara!', pose(u, t, dt, s) { this.poses.hojas.call(this, u, t, dt, s); } },
  generico: {
    c: GRIS, c2: '#ffffff', gritos: ['«Mis» brochazos', '«Mi» cafecito', '«Mis» hojas'],
    pose(u, t, dt, s) {
      lineas(this); this.poses[this.ola === 1 ? 'robo' : 'cargado'].call(this, u, t, dt, s);
      if (this.ola === 1 && this.una('tira', t > .02)) this.llueve(geoSuelta('espresso/tacita'), {
        desde: () => V3(this.x, 2.6, this.z), sale: Math.max(.2, (this.dur || 1) * .3), alto: 5, esc: 1.7, giro: 10,
        cae: (x, z, r) => { this.fx.manchas.pon(x, z, r * .9, CAFE, { vida: 3 }); this.fx.humo(x, .3, z, 4, '#f3e6d4', .7); for (let i = 0; i < 5; i++) { const a = Math.random() * TAU; this.fx.gotas.suelta(x, .3, z, Math.cos(a) * 4, 4 + Math.random() * 3, Math.sin(a) * 4, .07, CAFE, .7); } },
      });
    },
  },
};
/** Lo último que dice, ya quieto. */
const REMATE = { borrabardas: ['¿Y si… pinto yo?', 1.15], zumbona: ['Bzz… cinco minutitos', 1.2], calaca: ['¡Sí pegué!', 1.3], espresso: ['Para mí, descafeinado', 1.25], cabra: ['Beee… perdón', 1.1], copiadora: ['Falta tóner', 1.2], generico: ['…¿hola?', 1.25] };

export function conMomento(j, tipo) {
  const M = MOMENTO[tipo], fin = REMATE[tipo], ev = j.evento.bind(j), up = j.update.bind(j), p = {};
  /** Encima del jefe, pero siempre dentro de la pantalla (en celular parado, jalado hacia el centro). */
  const arriba = () => {
    const M = j.w, m = M.cam.aspect < 1.25 ? .32 : .14; let y = j.alto + .55, x = j.x;
    for (; y > 1.2; y -= .35) if (M.aPantalla(x, y, j.z, p).y > M.h * .2) break;
    for (let k = 0; k < 14; k++) { M.aPantalla(x, y, j.z, p); if (p.x < M.w * m) x += .5; else if (p.x > M.w * (1 - m)) x -= .5; else break; }
    return [x, y, j.z];
  };
  /** El remate se ve de cerca. */
  const cerca = () => { const M = j.w; if (!M.toma || M.movK < .5) return; const v = 2 * Math.tan(M.cam.fov * Math.PI / 360) * M.cam.aspect; M.toma({ x: j.x, z: j.z, d: Math.max(12, 6.2 / v), incl: .44, giro: j.x > 0 ? .2 : -.2, y: 2.3, v: 3, dur: 3 }); };
  const letra = (t, o) => j.fx.texto(t, ...arriba(), { color: '#ffffff', borde: ROJO, tam: 1, vida: 1.25, ...o });
  if (M) { j.poses.momento = M.pose; j.maxLluvia = M.lluvia; }
  j.ola = 0; let dijo = false;
  const suelta = () => { if (!j.franjas) return; const L = j.franjas; j.franjas = null; if (L.length) pasada(j, L, M.c || GRIS, M.c2 || '#ffffff'); };
  j.evento = (e, S) => {
    ev(e, S);
    if (e.e === 'bossKo') cerca();
    if (e.e !== 'bossAct' || !M) return;
    suelta();
    if (e.act !== 'momento') return;
    j.ola = e.ola || 0; j.act = 'tanda'; // la misma pose vuelve a empezar
    const g = M.gritos ? M.gritos[j.ola] : j.ola ? '' : M.grito; if (g) letra(g);
  };
  j.update = (dt, s, ...r) => {
    up(dt, s, ...r);
    if (s.act !== 'rendido') dijo = false; else if (!dijo && j.at > fin[1]) { dijo = true; letra(fin[0], { borde: '#0b0b0d', tam: .85, vida: 2.2 }); }
  };
  return j;
}
