// ─────────────────────────────────────────────────────────────
// HORA Y CLIMA: cada cancha tiene tres ambientes y la semilla de la partida elige cuál toca.
// La semilla viaja con la configuración, así que por Wi-Fi todos ven lo mismo.
// Aquí solo cambia lo que se ve: cielo, luces, tinte del escenario, piso mojado, lluvia y lo que flota.
// Los muñecos se alumbran aparte (sol, cielo y contorno), por eso de noche el escenario baja y ellos no.
// Campos de un ambiente:
//   luz     → se encima a la `luz` de la arena        · esc, k → tinte del escenario y cuánto baja
//   focos   → fuerza de lo encendido                  · nube   → sombras de nube sobre el piso (0..1)
//   lluvia  → 0..1 gotas cayendo                      · moja   → 0..1 piso mojado
//   ref     → letreros que se reflejan en lo mojado [x, z, ancho, largo, color]
//   spots   → luces de color que pasean [color, color, color] · motas → { tipo, n, color, color2 }
//   cielo   → 'estrellas' | 'luna' (dibuja el fondo)  · noche  → true: la arena puede prender ventanas
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { compartido } from './materiales.js';

const REF_CALLEJON = [[-5.9, -8.1, 1.7, 5.5, '#ff2f87'], [10.6, -8.1, 1.5, 4.2, '#b6ff2a'], [-10.4, -8.1, 1.5, 4.2, '#2fc4ff'], [-12.4, -5.2, .9, 6, '#ffb866'], [12.4, -5.2, .9, 6, '#ffb866']];
export const AMBIENTES = {
  callejon: [
    { id: 'atardecer', nombre: 'Atardecer', motas: { tipo: 'polvo', n: 46, color: '#ffd9a0' } },
    { id: 'noche', nombre: 'Noche de neón', noche: true, cielo: 'luna', esc: '#a29fd8', focos: 1.32, moja: .55, ref: REF_CALLEJON, luz: { fondo: ['#0a0a26', '#271c5c', '#6b2f86'], niebla: { color: '#2b2158', cerca: 34, lejos: 80 }, sol: { color: '#dfe2ff', int: 2.35, pos: [-7, 14, 8] }, cielo: { arriba: '#9a94ff', abajo: '#6a4470', int: .95 }, ambiente: .70, contorno: { color: '#9fe2ff', k: 1.75 }, tono: { bloom: .82, sat: 1.18, contraste: .25, vineta: .50, sombra: '#3a1cff' } } },
    { id: 'lluvia', nombre: 'Llovizna', noche: true, esc: '#adb4cc', focos: 1.22, lluvia: 1, moja: 1, ref: REF_CALLEJON, luz: { fondo: ['#262b4a', '#5c6590', '#a99ab4'], niebla: { color: '#6a6e94', cerca: 30, lejos: 74 }, sol: { color: '#eef1ff', int: 2.1, pos: [-5, 15, 7], sombra: .62 }, cielo: { arriba: '#c3cff5', abajo: '#6f6680', int: 1.05 }, ambiente: .86, contorno: { color: '#d3e8ff', k: 1.6 }, tono: { bloom: .70, sat: 1.12, contraste: .25, vineta: .48, sombra: '#2a3cff' } } },
  ],
  azotea: [
    { id: 'mediodia', nombre: 'Mediodía', nube: .30 },
    { id: 'dorada', nombre: 'Hora dorada', esc: '#ffe2c2', nube: .16, motas: { tipo: 'polvo', n: 50, color: '#ffe0a0' }, luz: { fondo: ['#6a7fd0', '#ffb489', '#ffe0a8'], niebla: { color: '#ffc49a', cerca: 40, lejos: 76 }, sol: { color: '#ffcb85', int: 3.3, pos: [-13, 9.5, 5] }, cielo: { arriba: '#b7b6ff', abajo: '#e08a66', int: .95 }, ambiente: .70, contorno: { color: '#ffd59a', k: 1.5 }, tono: { bloom: .55, sat: 1.15, contraste: .22, vineta: .36, sombra: '#5a2aa8' } } },
    { id: 'noche', nombre: 'Noche en la azotea', noche: true, cielo: 'luna', esc: '#a3a9c8', focos: 1.4, motas: { tipo: 'luciernaga', n: 26, color: '#ffe27a' }, luz: { fondo: ['#0b1238', '#23306e', '#5a5fae'], niebla: { color: '#2c3a78', cerca: 38, lejos: 76 }, sol: { color: '#e2eaff', int: 2.45, pos: [-6, 15, 8] }, cielo: { arriba: '#96aaff', abajo: '#6d5a78', int: .95 }, ambiente: .72, contorno: { color: '#bfe4ff', k: 1.7 }, tono: { bloom: .72, sat: 1.16, contraste: .23, vineta: .42, sombra: '#1a2cff' } } },
  ],
  popup: [
    { id: 'tienda', nombre: 'Noche de drop' },
    { id: 'inauguracion', nombre: 'Inauguración', esc: '#d6c4f2', spots: ['#ff3f9a', '#21d6ff', '#ccff00'], motas: { tipo: 'papel', n: 44, color: '#ff5aa8', color2: '#ccff00' }, luz: { fondo: ['#120a24', '#241338', '#120a22'], niebla: { color: '#1b1030', cerca: 38, lejos: 80 }, sol: { color: '#fff0fb', int: 2.1, pos: [-6, 15, 8] }, cielo: { arriba: '#ffd0f4', abajo: '#4f5a86', int: .85 }, ambiente: .72, contorno: { color: '#ffb8ea', k: 1.6 }, tono: { bloom: .74, sat: 1.17, contraste: .24, vineta: .44, sombra: '#5a1ca8' } } },
    { id: 'dia', nombre: 'Sábado de fila', esc: '#fff3e2', focos: .8, motas: { tipo: 'polvo', n: 34, color: '#fff2d0' }, luz: { fondo: ['#24262e', '#3b3d46', '#24262e'], niebla: { color: '#34353c', cerca: 38, lejos: 84 }, sol: { color: '#fff2d8', int: 2.9, pos: [-9, 13, 7] }, cielo: { arriba: '#eef3ff', abajo: '#a39c94', int: 1.05 }, ambiente: .86, contorno: { color: '#fff6dc', k: 1.15 }, tono: { bloom: .44, sat: 1.10, contraste: .22, vineta: .32, sombra: '#33405a' } } },
  ],
  museo: [
    { id: 'cerrado', nombre: 'Museo cerrado', noche: true },
    { id: 'domingo', nombre: 'Domingo de museo', esc: '#fff4ee', focos: .9, nube: .20, motas: { tipo: 'polvo', n: 60, color: '#fff0c8' }, luz: { fondo: ['#1d4a58', '#2f6a78', '#1d4a58'], niebla: { color: '#2a5866', cerca: 38, lejos: 80 }, sol: { color: '#ffecd0', int: 3.5, pos: [-8, 14, 6], sombra: .8 }, cielo: { arriba: '#e6f4ff', abajo: '#a08c78', int: 1.35 }, ambiente: .92, contorno: { color: '#fff0cc', k: 1.25 }, tono: { bloom: .48, sat: 1.10, contraste: .23, vineta: .38, sombra: '#0a4a6a' } } },
    { id: 'gala', nombre: 'Noche de gala', noche: true, esc: '#ffb4c4', focos: 1.2, motas: { tipo: 'papel', n: 38, color: '#ffd27a', color2: '#fff3cf' }, luz: { fondo: ['#1c0a14', '#3a1426', '#1c0a14'], niebla: { color: '#2c1220', cerca: 36, lejos: 76 }, sol: { color: '#ffdcb0', int: 2.1, pos: [-6, 15, 7], sombra: .8 }, cielo: { arriba: '#ffc9a8', abajo: '#5a2f46', int: .85 }, ambiente: .64, contorno: { color: '#ffd9a0', k: 1.55 }, tono: { bloom: .72, sat: 1.14, contraste: .26, vineta: .50, sombra: '#7a1a4a' } } },
  ],
  estudio: [
    { id: 'sesion', nombre: 'Sesión nocturna' },
    { id: 'amanecer', nombre: 'Amanecer', esc: '#ffd9cf', focos: .9, motas: { tipo: 'polvo', n: 44, color: '#ffd6c0' }, luz: { fondo: ['#5a4bb0', '#ff9fb0', '#ffd9a8'], niebla: { color: '#c88fb0', cerca: 44, lejos: 92 }, sol: { color: '#ffd9b0', int: 2.8, pos: [10, 11, 7], sombra: .8 }, cielo: { arriba: '#ffd0ea', abajo: '#7f86b0', int: .95 }, ambiente: .70, contorno: { color: '#ffd8b8', k: 1.35 }, tono: { bloom: .52, sat: 1.12, contraste: .22, vineta: .38, sombra: '#7a2ac0' } } },
    { id: 'acida', nombre: 'Luz negra', noche: true, esc: '#bdb0dc', focos: 1.4, spots: ['#ff4fd0', '#39ffb0', '#6f5bff'], motas: { tipo: 'luciernaga', n: 30, color: '#7dffd0' }, luz: { fondo: ['#0c0628', '#2a0f66', '#5a1ca0'], niebla: { color: '#2a1268', cerca: 40, lejos: 86 }, sol: { color: '#f0e2ff', int: 2.2, pos: [6, 14, 8], sombra: .8 }, cielo: { arriba: '#b48cff', abajo: '#2f8f86', int: .92 }, ambiente: .62, contorno: { color: '#8dffd8', k: 1.8 }, tono: { bloom: .84, sat: 1.18, contraste: .24, vineta: .52, sombra: '#4a12d0' } } },
  ],
  panteon: [
    { id: 'spooky', nombre: 'Noche spooky', noche: true },
    { id: 'cempasuchil', nombre: 'Tarde de cempasúchil', esc: '#ffd6bc', focos: 1.05, motas: { tipo: 'petalo', n: 80, color: '#ff9a1f', color2: '#ffc93c' }, luz: { fondo: ['#4a2a86', '#ff7a4a', '#ffc27a'], niebla: { color: '#d87a5c', cerca: 42, lejos: 90 }, sol: { color: '#ffcf98', int: 2.9, pos: [-12, 11, 6], sombra: .8 }, cielo: { arriba: '#c8a0ff', abajo: '#b05a4a', int: .95 }, ambiente: .62, contorno: { color: '#ffd09a', k: 1.5 }, tono: { bloom: .58, sat: 1.14, contraste: .23, vineta: .42, sombra: '#7a1f9a' } } },
    { id: 'llovizna', nombre: 'Llovizna de media noche', noche: true, esc: '#b2b6d8', focos: 1.2, lluvia: .7, moja: .85, ref: [[-5.2, -7.6, 1.3, 5.5, '#35f0ff'], [12.0, 0, 1.4, 4, '#ff5ad0'], [-12.0, 0, 1.4, 4, '#ff5ad0'], [5.2, 7.2, 1.2, 1.4, '#35f0ff'], [0, -8.4, 3.6, 4.6, '#ff4fb0']], luz: { fondo: ['#0c1034', '#27357e', '#5d6fc0'], niebla: { color: '#2d3c86', cerca: 34, lejos: 80 }, sol: { color: '#e6ecff', int: 2.15, pos: [-6, 15, 8], sombra: .7 }, cielo: { arriba: '#9fb2ff', abajo: '#5a3a80', int: 1.0 }, ambiente: .74, contorno: { color: '#bfe8ff', k: 1.65 }, tono: { bloom: .72, sat: 1.13, contraste: .24, vineta: .50, sombra: '#1f2cff' } } },
  ],
  cafe: [
    { id: 'manana', nombre: 'Primer café', nube: .14 },
    { id: 'lluvia', nombre: 'Llueve allá afuera', esc: '#c9d2e4', focos: 1.15, nube: .10, motas: { tipo: 'vapor', n: 22, color: '#ffffff' }, luz: { fondo: ['#8fa3c0', '#c3ccd8', '#a8876a'], niebla: { color: '#a9b0be', cerca: 46, lejos: 98 }, sol: { color: '#f2f4ff', int: 2.25, pos: [-8, 14, 7], sombra: .62 }, cielo: { arriba: '#dbe6ff', abajo: '#b08a70', int: 1.10 }, ambiente: .70, contorno: { color: '#ffe2b8', k: 1.35 }, tono: { bloom: .44, sat: 1.10, contraste: .22, vineta: .36, sombra: '#2a3a8a' } } },
    { id: 'velada', nombre: 'Velada', noche: true, k: .74, esc: '#c8b49e', focos: 1.4, motas: { tipo: 'polvo', n: 36, color: '#ffcf8a' }, luz: { fondo: ['#1f1230', '#4a2440', '#8a4a30'], niebla: { color: '#4a2838', cerca: 44, lejos: 96 }, sol: { color: '#ffd29a', int: 2.55, pos: [-7, 13, 7], sombra: .8 }, cielo: { arriba: '#c8a8e0', abajo: '#9a5a3a', int: .82 }, ambiente: .58, contorno: { color: '#ffdca0', k: 1.55 }, tono: { bloom: .62, sat: 1.12, contraste: .24, vineta: .50, sombra: '#5a1a5a' } } },
  ],
  rodeo: [
    { id: 'atardecer', nombre: 'Atardecer', motas: { tipo: 'polvo', n: 60, color: '#ffd8a0' } },
    { id: 'feria', nombre: 'Noche de feria', noche: true, cielo: 'estrellas', esc: '#a892d8', focos: 1.32, spots: ['#ffd23f', '#ff4f9a', '#3fe0ff'], luz: { fondo: ['#0c0a2c', '#2a1c62', '#7a3a86'], niebla: { color: '#3a2468', cerca: 36, lejos: 92 }, sol: { color: '#ffe8d0', int: 2.35, pos: [-7, 14, 7] }, cielo: { arriba: '#a89cff', abajo: '#8a5068', int: .95 }, ambiente: .68, contorno: { color: '#ffdca8', k: 1.65 }, tono: { bloom: .74, sat: 1.16, contraste: .24, vineta: .50, sombra: '#3a1ad0' } } },
    { id: 'mediodia', nombre: 'Solazo', esc: '#fff3dc', focos: .75, nube: .26, motas: { tipo: 'polvo', n: 50, color: '#fff0cc' }, luz: { fondo: ['#4f9fe0', '#9fd4f2', '#ffe9c4'], niebla: { color: '#e6d6b8', cerca: 40, lejos: 96 }, sol: { color: '#fff1cf', int: 3.15, pos: [-6, 16, 7] }, cielo: { arriba: '#bfe0ff', abajo: '#c89a78', int: 1.0 }, ambiente: .76, contorno: { color: '#fff3d6', k: 1.05 }, tono: { bloom: .40, sat: 1.12, contraste: .21, vineta: .30, sombra: '#2a4aa8' } } },
  ],
  fabrica: [
    { id: 'turno', nombre: 'Turno de día' },
    { id: 'noche', nombre: 'Turno de noche', noche: true, esc: '#a4aeca', focos: 1.4, motas: { tipo: 'vapor', n: 20, color: '#dfe8ff' }, luz: { fondo: ['#0c1024', '#232b4e', '#4a4a6a'], niebla: { color: '#2b3152', cerca: 34, lejos: 78 }, sol: { color: '#eef0ff', int: 2.3, pos: [-6, 14, 7], sombra: .8 }, cielo: { arriba: '#a4b6f0', abajo: '#6a6070', int: .98 }, ambiente: .66, contorno: { color: '#c6e4ff', k: 1.7 }, tono: { bloom: .76, sat: 1.16, contraste: .25, vineta: .50, sombra: '#2a34d0' } } },
    { id: 'madrugada', nombre: 'Primer turno', esc: '#ffdcbc', nube: .12, motas: { tipo: 'polvo', n: 60, color: '#ffe2b0' }, luz: { fondo: ['#5a5270', '#c8907a', '#ffce9a'], niebla: { color: '#b08a7c', cerca: 36, lejos: 80 }, sol: { color: '#ffce94', int: 3.0, pos: [-12, 10, 6], sombra: .84 }, cielo: { arriba: '#c9ccf5', abajo: '#94786c', int: .95 }, ambiente: .64, contorno: { color: '#ffdca8', k: 1.5 }, tono: { bloom: .58, sat: 1.13, contraste: .25, vineta: .44, sombra: '#5a2a8a' } } },
  ],
};

const revuelve = (a, b) => { let h = (a ^ 0x9e3779b9) >>> 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0; h = (h + Math.imul(b | 1, 0xc2b2ae35)) >>> 0; h = Math.imul(h ^ (h >>> 13), 0x27d4eb2f) >>> 0; return (h ^ (h >>> 15)) >>> 0; };
/** Ambiente que toca: misma arena y misma semilla dan siempre el mismo. Sin semilla (cine, historia, práctica) va el clásico. */
export function eligeAmbiente(arena, semilla, forzado) {
  const A = AMBIENTES[arena] || [{ id: 'base', nombre: '' }]; if (forzado != null) return A.find((a) => a.id === forzado) || A[forzado] || A[0]; if (semilla == null) return A[0];
  let h = 7; for (const c of arena) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return A[revuelve(semilla >>> 0, h) % A.length];
}
/** Encima la luz del ambiente a la de la arena. */
export const conAmbiente = (luz = {}, amb) => { const M = amb?.luz; if (!M) return luz; const o = { ...luz, ...M }; for (const k of ['sol', 'cielo', 'contorno', 'tono']) o[k] = { ...luz[k], ...M[k] }; return o; };

const TIPOS = { polvo: 0, luciernaga: 1, petalo: 2, papel: 3, vapor: 4 };
export class Clima {
  constructor({ amb, q, escena, luz, sol, hemi, def }) {
    this.amb = amb; this.t = 0; this.sol = sol; this.hemi = hemi; this.hemi0 = hemi?.intensity; this.raiz = new THREE.Group(); this.raiz.name = 'clima'; this.suelta = []; this.trueno = 7; this.def = def; const baja = q.id === 'baja', C = compartido;
    C.escena.value.set(amb.esc || '#ffffff'); if (amb.esc) { const e = C.escena.value, m = Math.max(e.r, e.g, e.b); e.multiplyScalar(1 / Math.max(.001, m) * (amb.k ?? (amb.noche ? .92 : 1))); } C.focos.value = amb.focos ?? 1; C.nube.value.set(0, 0, .085, amb.nube || 0);
    C.moja.value.set(amb.moja || 0, 0, amb.lluvia || 0, amb.spots ? (baja ? .5 : .62) : 0);
    for (let i = 0; i < 5; i++) { const r = amb.ref?.[i]; if (r) { C.reflejo.value[i].set(r[0], r[1], r[2], r[3]); C.reflejoC.value[i].set(r[4]).multiplyScalar(1.0); } else C.reflejoC.value[i].setRGB(0, 0, 0); }
    for (let i = 0; i < 3; i++) if (amb.spots) C.spotC.value[i].set(amb.spots[i]);
    if (amb.lluvia) this._lluvia(Math.round((baja ? 130 : 380) * amb.lluvia)); if (amb.motas) this._motas(amb.motas, baja); if (amb.cielo) this._cielo(escena, luz.fondo, amb.cielo); escena.add(this.raiz);
  }
  _quads(n, mat, comp = 4) { const g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * comp); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); let s = 1234567; for (let i = 0; i < a.length; i++) { s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9 | 0; a[i] = ((s ^ (s >>> 12)) >>> 0) / 4294967296; } g.setAttribute('aR', new THREE.InstancedBufferAttribute(a, comp)); g.instanceCount = n; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 7; this.raiz.add(m); this.suelta.push(g, mat); return m; }
  _lluvia(n) {
    this.uL = { uT: { value: 0 } };
    this._quads(n, new THREE.ShaderMaterial({ uniforms: this.uL, transparent: true, depthWrite: false, vertexShader: `attribute vec4 aR; uniform float uT; varying vec2 vU; varying float vA; void main() { float v = 15. + aR.w * 5., h = 13., y = h * (1. - fract(aR.z + uT * v / h)); vec3 p = vec3((aR.x - .5) * 36. - (h - y) * -.10, y, (aR.y - .5) * 27. + .6); vec4 a = modelViewMatrix * vec4(p, 1.), b = modelViewMatrix * vec4(p + vec3(-.10, 1., 0.) * (.55 + aR.w * .35), 1.); vec2 d = normalize(b.xy - a.xy + 1e-5); vec4 q = mix(a, b, position.y + .5); q.xy += vec2(d.y, -d.x) * position.x * .026; vU = position.xy + .5; vA = (.55 + .45 * aR.w) * smoothstep(0., .8, y); gl_Position = projectionMatrix * q; }`, fragmentShader: `varying vec2 vU; varying float vA; void main() { float a = (1. - abs(vU.x * 2. - 1.)) * vU.y * (1. - vU.y) * 3.4; gl_FragColor = vec4(vec3(.80, .88, 1.05), a * vA * .34); }` }));
  }
  _motas(o, baja) {
    const T = TIPOS[o.tipo] ?? 0, brilla = T < 2; this.uM = { uT: { value: 0 }, uTipo: { value: T }, uC: { value: new THREE.Color(o.color) }, uD: { value: new THREE.Color(o.color2 || o.color) }, uMov: { value: 1 } };
    this._quads(Math.round(o.n * (baja ? .45 : 1)), new THREE.ShaderMaterial({ uniforms: this.uM, transparent: true, depthWrite: false, blending: brilla ? THREE.AdditiveBlending : THREE.NormalBlending, defines: { TIPO: T }, vertexShader: `attribute vec4 aR; uniform float uT; uniform vec3 uC, uD; varying vec2 vU; varying vec4 vC;
      void main() { float t = uT, f = aR.w * 6.2831; vec3 p; float s, al = 1.; vec2 e = vec2(1.); float g = 0.;
      #if TIPO == 0
        p = vec3((fract(aR.x + t * .006) - .5) * 32., .4 + 5.5 * fract(aR.z + t * .012), (aR.y - .5) * 22.); p.x += sin(t * .3 + f) * .6; s = .05 + .05 * aR.w; al = .5 * (.5 + .5 * sin(t * .8 + f * 3.)) * smoothstep(0., .1, fract(aR.z + t * .012)) * smoothstep(1., .8, fract(aR.z + t * .012));
      #elif TIPO == 1
        p = vec3((aR.x - .5) * 30. + sin(t * .37 + f) * 1.3, .7 + 2.6 * aR.z + sin(t * .9 + f * 2.) * .35, (aR.y - .5) * 19. + cos(t * .29 + f * 1.7) * 1.1); s = .16; al = pow(.5 + .5 * sin(t * 1.3 + f * 5.), 3.);
      #elif TIPO == 4
        { float k = fract(aR.z + t * (.05 + .03 * aR.w)); p = vec3((aR.x - .5) * 28. + sin(k * 6. + f) * .3, .2 + 3.2 * k, (aR.y - .5) * 17.); s = .5 + 1.1 * k; al = .10 * smoothstep(0., .2, k) * (1. - k); }
      #else
        { float v = TIPO == 2 ? .42 : .60, k = fract(aR.z + t * v * (.7 + .5 * aR.w) / 9.); float y = 9. * (1. - k); p = vec3((fract(aR.x + t * .010) - .5) * 32. + sin(t * .9 + f) * .7, max(y, .05), (aR.y - .5) * 21. + cos(t * .7 + f) * .5); s = TIPO == 2 ? .15 : .11; g = f + t * (1.2 + aR.w); e = vec2(1., TIPO == 2 ? .35 + .5 * abs(cos(t * 1.7 + f)) : .25 + .75 * abs(cos(t * 3.1 + f))); al = smoothstep(0., .06, k) * smoothstep(1., .97, k); }
      #endif
        vec4 q = modelViewMatrix * vec4(p, 1.); vec2 c = position.xy * e; float cs = cos(g), sn = sin(g); q.xy += vec2(c.x * cs - c.y * sn, c.x * sn + c.y * cs) * s; vU = position.xy * 2.; vC = vec4(mix(uC, uD, step(.5, fract(aR.w * 7.))), al); gl_Position = projectionMatrix * q; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; void main() { float a;
      #if TIPO == 3
        a = 1.;
      #elif TIPO == 2
        a = smoothstep(1., .82, length(vec2(vU.x, vU.y * (1.15 + .35 * vU.x))));
      #else
        a = exp(-dot(vU, vU) * 3.2) - .04; a = max(0., a);
      #endif
        gl_FragColor = vec4(vC.rgb * ${brilla ? '1.6' : '.92'}, a * vC.a); }` }));
  }
  /** Fondo dibujado: degradado con estrellas y luna. Va fijo a la pantalla, así que cuesta un solo dibujo. */
  _cielo(escena, col, tipo) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512); col.forEach((c, i) => g.addColorStop(i / (col.length - 1), c)); x.fillStyle = g; x.fillRect(0, 0, 1024, 512); let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 170; i++) { const y = r() * r() * 330, k = .4 + r() * 1.3; x.globalAlpha = .25 + r() * .7; x.fillStyle = r() < .2 ? '#ffe2b0' : '#ffffff'; x.beginPath(); x.arc(r() * 1024, y, k, 0, 7); x.fill(); } x.globalAlpha = 1;
    if (tipo === 'luna') { const X = 800, Y = 46, h = x.createRadialGradient(X, Y, 10, X, Y, 110); h.addColorStop(0, 'rgba(255,246,214,.55)'); h.addColorStop(1, 'rgba(255,246,214,0)'); x.fillStyle = h; x.fillRect(X - 120, Y - 120, 240, 240); x.fillStyle = '#fff6da'; x.beginPath(); x.arc(X, Y, 25, 0, 7); x.fill(); x.fillStyle = 'rgba(214,196,150,.5)'; for (const [a, b, c] of [[-8, -6, 5], [7, 4, 6.5], [-3, 10, 3.4], [10, -10, 3]]) { x.beginPath(); x.arc(X + a, Y + b, c, 0, 7); x.fill(); } }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; escena.background?.dispose?.(); escena.background = t; // mundo.desmonta() suelta el fondo
  }
  update(dt, mov = 1) {
    this.t += dt; const t = this.t, A = this.amb, C = compartido; if (this.uL) this.uL.uT.value = t % 600; if (this.uM) this.uM.uT.value = t; C.moja.value.y = t % 600; if (A.nube) C.nube.value.set(t * .021, t * .008, .085, A.nube);
    if (A.spots) for (let i = 0; i < 3; i++) { const f = i * 2.1; C.spot.value[i].set(Math.sin(t * (.31 + i * .05) + f) * this.def.w * .36, Math.cos(t * (.23 + i * .04) + f * 1.7) * this.def.d * .34, 2.9 + Math.sin(t * .5 + f) * .4, 1); }
    // relámpago lejano: un respiro suave de luz, nunca un parpadeo
    if (A.lluvia && this.hemi && mov > .5) { const antes = this.trueno; this.trueno -= dt; if (antes >= 0 && this.trueno < 0) this.alTrueno?.(); const k = this.trueno < 0 ? Math.exp(this.trueno * 2.6) * Math.min(1, -this.trueno * 9) : 0; this.hemi.intensity = this.hemi0 * (1 + .42 * k); if (this.trueno < -2.4) this.trueno = 11 + (Math.sin(t * 13.7) * .5 + .5) * 9; }
  }
  dispose() { this.raiz.removeFromParent(); this.suelta.forEach((s) => s.dispose()); const C = compartido; C.escena.value.setRGB(1, 1, 1); C.focos.value = 1; C.nube.value.set(0, 0, .09, 0); C.moja.value.set(0, 0, 0, 0); }
}
