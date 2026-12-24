// ─────────────────────────────────────────────────────────────
// CASCARITA (imagen): el balón de vinil que rueda de verdad, las porterías de
// cosas de la calle con su red, las llantas de las esquinas, la cancha pintada
// con gis y la fiesta del gol. Lee `S.ball` y los eventos; no decide nada.
//   mundo.monta() la crea si la partida es Cascarita y le avisa cada cuadro.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { vestir } from './materiales.js';
import { Taller, azar } from './taller.js';
import { logoTinta } from './marca.js';
import { cajaInk, cono, logo, sticker, TIT } from '../arenas/comun.js';
import { EQUIPOS } from '../datos/crew.js';
import { FUT } from '../sim/cascarita.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const SALIDA = '\n#include <tonemapping_fragment>\n #include <colorspace_fragment>\n';
const PAPEL = '#f6f4ee', NEGRO = '#0b0b0d', NEON = '#ccff00';
const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1), _blanco = new THREE.Color('#ffffff'), _neon = new THREE.Color(NEON), _oro = new THREE.Color('#ffb81f');

// ── Balón ────────────────────────────────────────────────────
/** El parche neón con el logo: se dibuja plano y se «planta» en dos lados del balón. */
function parche(n) {
  const c = lienzo(n, n), x = c.getContext('2d'), m = n / 2; x.fillStyle = NEGRO; x.beginPath(); x.arc(m, m, m * .98, 0, TAU); x.fill(); x.fillStyle = NEON; x.beginPath(); x.arc(m, m, m * .9, 0, TAU); x.fill();
  x.strokeStyle = NEGRO; x.lineWidth = n * .012; x.beginPath(); x.arc(m, m, m * .8, 0, TAU); x.stroke(); const l = logoTinta(NEGRO, 900), w = n * .74;
  if (l) { const h = w * l.height / l.width; x.drawImage(l, m - w / 2, m - h / 2, w, h); } else { x.fillStyle = NEGRO; x.font = `italic 900 ${n * .3}px ${TIT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('INKCAP', m, m, w); }
  x.fillStyle = NEGRO; for (const s of [-1, 1]) { x.save(); x.translate(m, m + s * m * .56); x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = n * (i % 2 ? .024 : .056); x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } x.fill(); x.restore(); }
  return c;
}
let pieles = null; // [color, alturas]: se hornean una vez y sirven para todas las partidas
/** 12 gajos negros y 20 de papel (balón de toda la vida), costuras hundidas, dos parches con el logo y tantito uso. */
function pielBalon(W) {
  if (pieles && pieles.W >= W) return pieles; const H = W / 2, g = (1 + Math.sqrt(5)) / 2, V = [], dirs = [];
  for (const [a, b] of [[1, g], [1, -g], [-1, g], [-1, -g]]) V.push([0, a, b], [a, b, 0], [b, 0, a]); const nor = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); }, N = V.map(nor);
  for (const n of N) dirs.push([...n, 2.32744, 1]); // pentágonos
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; if (d(N[i], N[j]) > .4 && d(N[j], N[k]) > .4 && d(N[i], N[k]) > .4) dirs.push([...nor([0, 1, 2].map((q) => N[i][q] + N[j][q] + N[k][q])), 2.26728, 0]); }
  const cn = nor([dirs[12][0], dirs[12][1], dirs[12][2]]), ex = nor([cn[2], 0, -cn[0]]), ey = [cn[1] * ex[2] - cn[2] * ex[1], cn[2] * ex[0] - cn[0] * ex[2], cn[0] * ex[1] - cn[1] * ex[0]];
  const P = 512, par = parche(P).getContext('2d').getImageData(0, 0, P, P).data, cc = lienzo(W, H), ca = lienzo(W, H), xc = cc.getContext('2d'), xa = ca.getContext('2d'), ic = xc.createImageData(W, H), ia = xa.createImageData(W, H), C = ic.data, A = ia.data, rad = .74, r = azar(9), ru = Array.from({ length: 4096 }, () => r());
  for (let y = 0; y < H; y++) { const la = (y + .5) / H * Math.PI, sl = Math.sin(la), py = Math.cos(la); for (let x = 0; x < W; x++) {
    const lo = (x + .5) / W * TAU, px = -Math.cos(lo) * sl, pz = Math.sin(lo) * sl; let a = -9, b = -9, t = 0; for (const d of dirs) { const s = (px * d[0] + py * d[1] + pz * d[2]) / d[3]; if (s > a) { b = a; a = s; t = d[4]; } else if (s > b) b = s; }
    const cos = Math.sqrt(a * a), cos2 = (a - b) / cos * .62; let cost = clamp(1 - cos2 / .034, 0, 1); cost = cost * cost * (3 - 2 * cost); let R = t ? 17 : 243, G = t ? 17 : 240, B = t ? 21 : 230; const du = ru[((x >> 2) * 37 + (y >> 2) * 101) & 4095], sucio = (du - .5) * (t ? 9 : 10); R += sucio; G += sucio; B += sucio * 1.2; const k = 1 - cost * (t ? .3 : .78); R *= k; G *= k; B *= k;
    const dn = px * cn[0] + py * cn[1] + pz * cn[2]; if (Math.abs(dn) > .7) { const s = Math.sign(dn), th = Math.acos(Math.min(1, Math.abs(dn))), u = (px * ex[0] + py * ex[1] + pz * ex[2]) * s, v = (px * ey[0] + py * ey[1] + pz * ey[2]), l = Math.hypot(u, v) || 1, f = th / rad / l * .5, uu = .5 + u * f * s, vv = .5 - v * f; if (th < rad) { const q = ((Math.min(P - 1, vv * P | 0)) * P + Math.min(P - 1, uu * P | 0)) * 4, al = par[q + 3] / 255, kk = 1 - cost * .16; R = lerp(R, par[q] * kk, al); G = lerp(G, par[q + 1] * kk, al); B = lerp(B, par[q + 2] * kk, al); } }
    const i = (y * W + x) * 4; C[i] = R; C[i + 1] = G; C[i + 2] = B; C[i + 3] = 255; const al = 200 - cost * 170; A[i] = A[i + 1] = A[i + 2] = al; A[i + 3] = 255;
  } }
  xc.putImageData(ic, 0, 0); xa.putImageData(ia, 0, 0); pieles = { W, color: cc, altura: ca }; return pieles;
}
const textura = (c, srgb = true) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

class Balon {
  constructor(q) {
    const p = pielBalon(q.lod ? 768 : 1536); this.map = textura(p.color); this.map.wrapS = THREE.RepeatWrapping; this.bump = q.relieve ? textura(p.altura, false) : null;
    this.mat = vestir(new THREE.MeshStandardMaterial({ map: this.map, bumpMap: this.bump, bumpScale: 5, roughness: .3, envMapIntensity: 1.05 }), { tinte: false, rim: .7 });
    this.root = new THREE.Group(); this.bola = new THREE.Mesh(new THREE.SphereGeometry(FUT.r, q.lod ? 28 : 44, q.lod ? 18 : 28), this.mat); this.bola.castShadow = true; this.root.add(this.bola); this.giro = new THREE.Quaternion().setFromEuler(new THREE.Euler(.5, 1.1, .2)); this.apl = 0; this.aplV = 0; this.dir = new THREE.Vector3(0, 1, 0); this.x = this.z = this.y = 0;
    const c = lienzo(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(6,6,16,.85)'); g.addColorStop(.55, 'rgba(6,6,16,.5)'); g.addColorStop(1, 'rgba(6,6,16,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.sombra = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: textura(c), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.sombra.renderOrder = 2;
  }
  /** Aplaste con resorte: dir = por dónde le pegaron, k = qué tan duro. */
  aplasta(x, y, z, k) { this.dir.set(x, y, z).normalize(); this.aplV -= k; }
  pon(x, y, z, dt) {
    const dx = x - this.x, dz = z - this.z, d = Math.hypot(dx, dz); if (d > 1e-4 && d < 2.2) this.giro.premultiply(_q.setFromAxisAngle(_v.set(dz / d, 0, -dx / d), d / FUT.r)); this.x = x; this.z = z; this.y = y;
    this.aplV += (-this.apl * 420 - this.aplV * 15) * Math.min(dt, .033); this.apl = clamp(this.apl + this.aplV * Math.min(dt, .033), -.34, .3); const a = this.apl; // −: aplastado en `dir`; +: estirado
    this.root.position.set(x, y + FUT.r * (1 + a * Math.abs(this.dir.y)), z); _q.setFromUnitVectors(_z, this.dir); this.root.quaternion.copy(_q); this.root.scale.set(1 - a * .5, 1 - a * .5, 1 + a); this.bola.quaternion.copy(_q.invert()).multiply(this.giro);
    const h = clamp(y / 6, 0, 1), s = FUT.r * lerp(1.12, .55, h); this.sombra.position.set(x, .014, z); this.sombra.scale.set(s, 1, s); this.sombra.material.opacity = lerp(.8, .3, h); this.sombra.visible = y > -.1;
  }
  /** Gol de oro: el vinil se vuelve dorado y late. */
  dora(si, t, dt) { const k = this.oro = damp(this.oro || 0, si ? 1 : 0, 5, dt); if (k < .004 && !si) { if (this.dorado) { this.dorado = false; this.mat.color.set('#ffffff'); this.mat.metalness = 0; this.mat.emissive.set(0); } return; } this.dorado = true; this.mat.color.copy(_blanco).lerp(_oro, k); this.mat.metalness = .45 * k; this.mat.roughness = lerp(.3, .22, k); this.mat.emissive.copy(_oro).multiplyScalar(k * (.16 + .1 * Math.sin(t * 6))); }
  gira(ax, ay, az, a) { this.giro.premultiply(_q.setFromAxisAngle(_v.set(ax, ay, az).normalize(), a)); }
  dispose() { this.map.dispose(); this.bump?.dispose(); this.mat.dispose(); this.bola.geometry.dispose(); this.sombra.material.map.dispose(); this.sombra.material.dispose(); this.sombra.geometry.dispose(); }
}

// ── Red ──────────────────────────────────────────────────────
const LARGO = 2.02; // alto del travesaño
/** Red de una portería: techo, fondo y costados en una malla. El balón la empuja y se queda bailando. */
class Red {
  constructor(s, xg, hw, zp, col) {
    this.s = s; const P = [], U = [], N = [], I = [], x0 = xg - .02, x1 = hw - .1, perfil = [[x0, LARGO], [x0 + .5, LARGO - .16], [x1 - .3, LARGO - .5], [x1 - .06, LARGO - .82], [x1, .8], [x1 + .04, 0]], L = [0]; for (let i = 1; i < perfil.length; i++) L.push(L[i - 1] + Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1]));
    const en = (t) => { const q = t * L.at(-1); let i = 1; while (i < L.length - 1 && L[i] < q) i++; const k = (q - L[i - 1]) / (L[i] - L[i - 1]), a = perfil[i - 1], b = perfil[i]; return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), q]; };
    const hoja = (nu, nv, f) => { const b = P.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, y, z, u, v, nx, ny, nz] = f(i / nu, j / nv); P.push(s * x, y, z); U.push(u, v); N.push(s * nx, ny, nz); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); } };
    hoja(26, 16, (u, v) => { const [x, y, l] = en(v), z = lerp(-zp, zp, u), cu = Math.sin(u * Math.PI), cae = cu * .16 * Math.sin(Math.min(1, v * 1.7) * Math.PI); return [x - cu * .1 * v, Math.max(0, y - cae), z, z, l, v > .55 ? 1 : 0, v > .55 ? 0 : 1, 0]; });
    for (const k of [-1, 1]) hoja(10, 8, (u, v) => { const [x, y] = en(u * .97), yy = y * (1 - v); return [x, yy, k * (zp - Math.sin(v * Math.PI) * .05), x, yy, 0, 0, k]; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I);
    this.u = { bal: { value: new THREE.Vector4(0, -9, 0, FUT.r * 1.1) }, gol: { value: new THREE.Vector4(0, 0, 0, 0) }, t: { value: 0 }, col: { value: new THREE.Color(col) }, zp: { value: zp }, luz: { value: 0 } };
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `uniform vec4 bal, gol; uniform float t; varying vec2 u; varying float al, em; void main(){ u = uv; vec3 p = position; al = position.y; float libre = smoothstep(0., .22, position.y) * smoothstep(0., .25, ${LARGO.toFixed(2)} - position.y + abs(normal.x) + abs(normal.z));
        vec3 d = p - bal.xyz; float l = max(length(d), .001), h = max(0., bal.w + .55 - l); em = smoothstep(.0, .55, h); vec3 dir = normalize(d / l + normal * .9); p += dir * h * h * .62 * (.35 + .65 * libre);
        float r = distance(position, gol.xyz); p += normal * gol.w * sin(t * 21. - r * 3.4) * exp(-r * .42) * .30 * libre; p += normal * sin(t * 1.3 + position.z * 1.7 + position.x) * .018 * libre; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: `uniform vec3 col; uniform float luz; varying vec2 u; varying float al, em; void main(){ vec2 q = vec2(u.x + u.y, u.x - u.y) / .36; vec2 f = abs(fract(q) - .5), w = fwidth(q); vec2 g = 1. - smoothstep(vec2(.045), vec2(.045) + w * 1.1, f); float a = max(g.x, g.y); a = mix(a, .22, smoothstep(.35, .9, max(w.x, w.y))); vec3 c = mix(vec3(.93, .92, .87), col, smoothstep(${(LARGO - .62).toFixed(2)}, ${(LARGO - .1).toFixed(2)}, al) * .85 + em * .5); c *= 1. + luz * 1.4; gl_FragColor = vec4(c, a * (.72 + .25 * luz)); if (gl_FragColor.a < .02) discard; ${SALIDA} }` })); this.malla.frustumCulled = false; this.malla.renderOrder = 5;
  }
  gol(x, y, z) { this.u.gol.value.set(x, y, z, 1); this.u.luz.value = 1; }
  update(dt, b) { const u = this.u; u.t.value = (u.t.value + dt) % 300; u.gol.value.w = damp(u.gol.value.w, 0, 1.5, dt); u.luz.value = damp(u.luz.value, 0, 1.1, dt); if (b && b.x * this.s > 0) u.bal.value.set(b.x, b.y + FUT.r, b.z, FUT.r * 1.1); else u.bal.value.y = -9; }
  dispose() { this.malla.geometry.dispose(); this.malla.material.dispose(); }
}

// ── Postes: cosas de la calle ────────────────────────────────
const POSTES = {
  bote(t, col, r) { // bote de tinta del tamaño de un tambo, con otro chiquito encima
    t.cil(.35, .35, 1.02, { color: '#17171b', rough: .32, seg: 26, r: .03 }); for (const y of [.02, .5, .97]) t.cil(.375, .375, .055, { pos: [0, y, 0], color: '#2c2c33', mat: 'metal', seg: 26, r: .02 }); t.cil(.357, .357, .3, { pos: [0, .13, 0], color: col, rough: .4, seg: 26, r: .004, ao: .3 }); t.cil(.31, .31, .02, { pos: [0, 1.02, 0], color: '#26262c', seg: 22, ao: 0 });
    const e = t.dibujo(.62, .32, (c, w, h) => { logo(c, NEON, w / 2, h / 2, w * .86); }, { px: 170 }); for (const a of [0, 2.1, -2.1]) t.estampa(e, { pos: [Math.sin(a) * .362, .75, Math.cos(a) * .362], rot: [0, a, 0], w: .5, h: .26 });
    t.cil(.17, .17, .3, { pos: [.05, 1.04, .04], color: PAPEL, seg: 18, r: .02 }); t.cil(.174, .174, .13, { pos: [.05, 1.1, .04], color: col, seg: 18, r: .004, ao: 0 }); t.cil(.145, .145, .012, { pos: [.05, 1.34, .04], color: col, seg: 16, ao: 0, mat: 'brillo' }); void r;
  },
  mochila(t, col, r) { // caja INKCAP con la mochila de alguien encima
    cajaInk(t, 0, 0, 0, .7, .12); const y = .56, g = -.18, R = (x, z) => [x * Math.cos(g) + z * Math.sin(g), z * Math.cos(g) - x * Math.sin(g)], en = (x, yy, z) => { const [a, b] = R(x, z); return [a, y + yy, b]; }, o = (x, yy, z, m) => ({ pos: en(x, yy, z), rot: [0, g, 0], ...m });
    t.caja(.56, .66, .34, o(0, 0, 0, { color: '#1c1c22', r: .13, rough: .75 })); t.caja(.44, .3, .13, o(0, .06, .2, { color: col, r: .055, rough: .6 })); t.caja(.46, .035, .02, o(0, .43, .172, { color: col, r: .008, ao: 0 })); t.caja(.05, .05, .03, o(.2, .4, .186, { color: PAPEL, r: .01, ao: 0 })); for (const s of [-1, 1]) t.tubo([en(s * .17, .6, -.12), en(s * .21, .5, -.26), en(s * .2, .2, -.27), en(s * .18, .05, -.16)], .035, { color: '#2b2b33', mat: 'mate' }); t.tubo([en(-.07, .64, -.02), en(0, .74, -.02), en(.07, .64, -.02)], .022, { color: '#2b2b33', mat: 'mate' });
    t.pinta(.3, .3, (c, w) => sticker(c, 'redondo', w / 2, w / 2, w * .9, .1), { pos: en(-.1, .22, .27), rot: [0, g, 0], w: .2, h: .2 }); void r;
  },
  cajas(t, col) { cajaInk(t, 0, 0, 0, .7, -.14); cajaInk(t, .03, .55, .02, .56, .3); t.caja(.72, .06, .2, { pos: [0, .3, 0], rot: [0, -.14, 0], color: col, r: .01, ao: 0 }); t.cil(.075, .075, .24, { pos: [.1, .99, -.05], color: col, seg: 14, r: .02 }); t.cil(.05, .03, .05, { pos: [.1, 1.23, -.05], color: '#2c2c33', mat: 'metal', seg: 12 }); t.cil(.075, .075, .22, { pos: [-.12, .99, .08], color: '#17171b', seg: 14, r: .02 }); t.cil(.05, .03, .05, { pos: [-.12, 1.21, .08], color: PAPEL, seg: 12 }); },
  conos(t, col) { llanta(t, 0, 0, 0, '#1b1b1f'); llanta(t, .02, .26, .01, col); cono(t, 0, 0, 1); t.caja(.001, .001, .001, { color: col }); t.cil(.2, .055, .74, { pos: [0, .44, 0], color: '#ff6a24', seg: 18, r: .02 }); t.cil(.156, .11, .19, { pos: [0, .7, 0], color: PAPEL, seg: 18, r: .004, ao: 0 }); },
};
const PERFIL = [[.2, .04], [.23, .005], [.33, 0], [.4, .025], [.425, .075], [.425, .185], [.4, .235], [.33, .26], [.23, .255], [.2, .22], [.2, .04]];
const llanta = (t, x, y, z, color) => t.torno(PERFIL, { pos: [x, y, z], color, rough: .85, seg: 18, r: 0 });
/** Con qué se arman en cada arena: [poste de atrás, poste de adelante]. */
const KIT = { callejon: ['bote', 'mochila'], museo: ['cajas', 'bote'], azotea: ['conos', 'bote'], popup: ['cajas', 'mochila'], estudio: ['bote', 'cajas'], panteon: ['bote', 'mochila'], cafe: ['cajas', 'mochila'], rodeo: ['conos', 'cajas'], fabrica: ['bote', 'conos'] };

// ── Cancha ───────────────────────────────────────────────────
/** Líneas de gis y las áreas del color de cada equipo. Se borra sola encima de los huecos. */
function pintaCancha(def, q, cols) {
  const px = q.id === 'baja' ? 34 : q.id === 'media' ? 46 : 58, W = def.w, D = def.d, c = lienzo(Math.round(W * px), Math.round(D * px)), x = c.getContext('2d'), r = azar(41), hd = D / 2; x.setTransform(px, 0, 0, px, c.width / 2, c.height / 2); x.lineCap = x.lineJoin = 'round';
  const traza = (fn, w, col, a) => { x.strokeStyle = col; for (const [k, al] of [[1.25, a * .28], [1, a]]) { x.globalAlpha = al; x.lineWidth = w * k; x.beginPath(); fn(x); x.stroke(); } x.globalAlpha = 1; };
  for (const s of [-1, 1]) {
    const k = s < 0 ? 0 : 1, m = def.bocas[k] / 2, xg = def.xg, col = cols[k], lar = 2.7, an = m + 1.15; x.save(); const area = (o) => { o.moveTo(s * xg, -an); o.lineTo(s * (xg - lar + 1), -an); o.quadraticCurveTo(s * (xg - lar), -an, s * (xg - lar), -an + 1); o.lineTo(s * (xg - lar), an - 1); o.quadraticCurveTo(s * (xg - lar), an, s * (xg - lar + 1), an); o.lineTo(s * xg, an); };
    const g = x.createLinearGradient(s * xg, 0, s * (xg - lar), 0); g.addColorStop(0, col); g.addColorStop(1, col + '00'); x.fillStyle = g; x.globalAlpha = .42; x.beginPath(); area(x); x.closePath(); x.fill(); x.globalAlpha = 1; traza(area, .11, PAPEL, .9);
    x.fillStyle = col; x.globalAlpha = .62; x.fillRect(s < 0 ? -W / 2 : xg, -m - .2, W / 2 - xg, m * 2 + .4); x.globalAlpha = .5; x.save(); x.beginPath(); x.rect(s < 0 ? -W / 2 : xg, -m - .2, W / 2 - xg, m * 2 + .4); x.clip(); x.strokeStyle = NEGRO; x.lineWidth = .13; for (let i = -14; i < 14; i++) { x.beginPath(); x.moveTo(s * xg, i * .52); x.lineTo(s * W / 2, i * .52 + 1.6); x.stroke(); } x.restore(); x.globalAlpha = 1;
    traza((o) => { o.moveTo(s * xg, -m); o.lineTo(s * xg, m); }, .17, PAPEL, 1); x.restore();
  }
  traza((o) => { o.moveTo(0, -hd + .25); o.lineTo(0, hd - .25); }, .11, PAPEL, .85); traza((o) => { o.arc(0, 0, 2.5, 0, TAU); }, .12, PAPEL, .9); traza((o) => { o.arc(0, 0, 2.28, .25, 2.6); }, .05, PAPEL, .5); x.fillStyle = PAPEL; for (const [a, b] of def.saque) { x.beginPath(); x.arc(a, b, .2, 0, TAU); x.fill(); }
  // sombra de contacto de las llantas y el desgaste del gis
  x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < W * D * 26; i++) { x.globalAlpha = .25 + r() * .75; const s = .012 + r() * r() * .06; x.fillRect((r() - .5) * W, (r() - .5) * D, s * (1 + r() * 2), s); } x.globalAlpha = 1; x.fillStyle = '#000'; for (const v of def.voids) x.fillRect(v.x - v.w / 2 - .3, v.z - v.d / 2 - .3, v.w + .6, v.d + .6); x.globalCompositeOperation = 'source-over';
  const R = def.cancha.R, cx = def.cancha.xr - R, cz = hd - R; for (const a of [-1, 1]) for (const b of [-1, 1]) { const g = x.createRadialGradient(a * cx, b * cz, R - .28, a * cx, b * cz, R + .5); g.addColorStop(0, 'rgba(8,8,18,0)'); g.addColorStop(.5, 'rgba(8,8,18,.5)'); g.addColorStop(1, 'rgba(8,8,18,.62)'); x.fillStyle = g; x.beginPath(); x.moveTo(a * cx, b * cz); x.arc(a * cx, b * cz, R + 1, a > 0 ? (b > 0 ? 0 : -Math.PI / 2) : b > 0 ? Math.PI / 2 : Math.PI, a > 0 ? (b > 0 ? Math.PI / 2 : 0) : b > 0 ? Math.PI : Math.PI * 1.5); x.closePath(); x.fill(); }
  return c;
}

export class EscenaFut {
  constructor(M, def, q) {
    this.M = M; this.def = def; this.q = q; this.cols = EQUIPOS.map((e) => e.css); this.C = this.cols.map((c) => new THREE.Color(c)); this.raiz = new THREE.Group(); const hw = def.w / 2, xg = def.xg; this.cola = []; this.t = 0; this.cur = this.prev = null; this.st = '';
    this.balon = new Balon(q); this.raiz.add(this.balon.root, this.balon.sombra);
    // cancha pintada
    this.txC = textura(pintaCancha(def, q, this.cols)); this.txC.flipY = false; this.txC.anisotropy = 8; const gp = new THREE.PlaneGeometry(def.w, def.d); gp.rotateX(-Math.PI / 2); const uv = gp.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); this.matC = vestir(new THREE.MeshStandardMaterial({ map: this.txC, transparent: true, depthWrite: false, roughness: .95, envMapIntensity: .5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { tinte: false, rim: 0 }); const cancha = new THREE.Mesh(gp, this.matC); cancha.position.y = .009; cancha.receiveShadow = true; cancha.renderOrder = 1; this.raiz.add(cancha);
    // porterías
    const t = this.taller = new Taller({ atlas: 512 }), kit = KIT[M.arena] || ['bote', 'mochila']; this.postes = []; this.redes = [];
    for (const s of [-1, 1]) {
      const k = s < 0 ? 0 : 1, zp = def.bocas[k] / 2 + FUT.poste, col = this.cols[k]; for (const z of [-1, 1]) { const g = t.grupo('poste', (o) => POSTES[kit[(z > 0 ? 1 : 0) ^ (s > 0 ? 1 : 0)]](o, col), { pos: [s * xg, 0, z * zp], rot: [0, s < 0 ? .25 : -.25, 0] }); this.postes.push({ g, x: s * xg, z: z * zp, a: 0, v: 0, dx: 0, dz: 0, y: 0, vy: 0 }); }
      const tr = s * (xg + .1), at = s * (hw - .06), madera = '#d9b27a'; for (const z of [-1, 1]) { t.cil(.045, .04, LARGO, { pos: [tr, 0, z * (zp + .02)], color: madera, seg: 10, r: .01 }); t.cil(.035, .03, LARGO - .82, { pos: [at, 0, z * zp], color: madera, seg: 8, r: .01 }); t.tubo([[tr, LARGO, z * zp], [at, LARGO - .84, z * zp]], .02, { color: PAPEL, seg: 5, suave: false }); }
      const n = Math.round(zp * 2 / .42), paso = (zp * 2 + .2) / n; for (let i = 0; i < n; i++) t.caja(.12, .12, paso * 1.01, { pos: [tr, LARGO - .06, -zp - .1 + paso * (i + .5)], color: i % 2 ? PAPEL : col, r: .035, ao: 0 }); t.tubo([[at, LARGO - .84, -zp], [at, LARGO - .84, zp]], .03, { color: madera, seg: 6, suave: false });
      const red = new Red(s, xg + .1, hw, zp, col); this.redes.push(red); this.raiz.add(red.malla);
    }
    this.raiz.add(t.listo()); this._llantas(def, hw); this._faroles(def, hw);
    this.raiz.traverse((o) => { if (o === this.balon.bola) return; for (const m of [].concat(o.material || [])) if (m.userData?.u?.uDelMundo) m.userData.u.uDelMundo.value = 1; }); M.escena.add(this.raiz);
  }

  /** Llantas: siguen el arco de cada esquina y rellenan hasta el poste. Una sola malla con instancias. */
  _llantas(def, hw) {
    const hd = def.d / 2, R = def.cancha.R, cx = def.cancha.xr - R, cz = hd - R, L = [], r = azar(7), paso = .87, Rc = R + .43;
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const eq = this.C[a < 0 ? 0 : 1], n = Math.round(Rc * Math.PI / 2 / paso); for (let i = 0; i <= n; i++) { const an = i / n * Math.PI / 2, x = cx + Math.cos(an) * Rc, z = cz + Math.sin(an) * Rc; if (z > hd + .12) continue; const c = i % 3 === 1 ? _blanco : i % 3 === 2 ? eq : null, dos = z < hd - .25; L.push([a * x, 0, b * z, 1, dos ? null : c, r()]); if (dos) L.push([a * (x + (r() - .5) * .07), .262, b * (z + (r() - .5) * .07), .98, c, r()]); }
      const f = def.obstacles.find((o) => o.kind === 'llantas' && Math.sign(o.x) === a && Math.sign(o.z) === b); if (f) { const z0 = Math.abs(f.z) - f.d / 2, z1 = Math.abs(f.z) + f.d / 2 - .3, m = Math.max(1, Math.round((z1 - z0) / paso)); for (let i = 0; i < m; i++) { const z = z0 + .42 + i * paso, x = def.cancha.xr + .42; if (z > cz + .2) continue; L.push([a * x, 0, b * z, 1, null, r()], [a * x, .262, b * z, .98, i % 2 ? _blanco : eq, r()]); L.push([a * (x + .86), 0, b * z, .95, null, r()]); } }
    }
    const g = new THREE.LatheGeometry(PERFIL.map(([x, y]) => new THREE.Vector2(x, y)), this.q.lod ? 12 : 18), m = this.matL = vestir(new THREE.MeshStandardMaterial({ roughness: .82, envMapIntensity: .8, side: THREE.DoubleSide }), { tinte: false, rim: .35 }); const I = this.llantas = new THREE.InstancedMesh(g, m, L.length), negro = new THREE.Color('#1d1d22'), c = new THREE.Color();
    L.forEach(([x, y, z, e, col, k], i) => { _m.compose(_p.set(x, y, z), _q.setFromEuler(new THREE.Euler((k - .5) * .05, k * TAU, 0)), _s.setScalar(e)); I.setMatrixAt(i, _m); I.setColorAt(i, col ? c.copy(col).lerp(negro, .06 + k * .12).multiplyScalar(.92) : c.copy(negro).multiplyScalar(.8 + k * .5)); }); I.castShadow = I.receiveShadow = true; I.computeBoundingSphere(); this.raiz.add(I);
  }
  /** Resplandor en el piso de cada portería: se prende cuando hay peligro y truena con el gol. */
  _faroles(def, hw) { this.farol = [0, 1].map((k) => { const s = k ? 1 : -1, m = new THREE.Mesh(new THREE.PlaneGeometry(5.2, def.bocas[k] + 3).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: this.C[k] }, k: { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform vec3 c; uniform float k; varying vec2 u; void main(){ float a = pow(max(0., 1. - length(u)), 1.4) * k; gl_FragColor = vec4(c * a, 1.); ${SALIDA} }` })); m.position.set(s * (def.xg + .2), .02, 0); m.renderOrder = 2; m.visible = false; this.raiz.add(m); return { m, k: 0 }; }); void hw; }

  /** Dentro de `s` segundos haz algo (con el reloj del mundo: respeta pausa y cámara lenta). */
  luego(s, fn) { this.cola.push({ t: this.t + s, fn }); }
  ronda() { this.cola.length = 0; this.prev = this.cur = null; this.st = ''; this.fiesta = null; for (const r of this.redes) r.u.gol.value.w = 0; this.tono = null; }

  cuadro(S, dt, alfa, nuevo) {
    const b = S.ball; if (!b) return; const B = this.balon, F = this.M.fx; this.t += dt; for (let i = this.cola.length - 1; i >= 0; i--) if (this.cola[i].t <= this.t) this.cola.splice(i, 1)[0].fn();
    if (nuevo || !this.cur) { this.prev = this.cur; this.cur = { x: b.x, y: b.y, z: b.z }; if (!this.prev || Math.hypot(this.prev.x - b.x, this.prev.z - b.z) > 2.5 || Math.abs(this.prev.y - b.y) > 3) this.prev = this.cur; }
    const a = this.prev, c = this.cur, brinco = Math.hypot(c.x - B.x, c.z - B.z) > 2.5; if (brinco) { B.x = c.x; B.z = c.z; } let x = lerp(a.x, c.x, alfa), y = lerp(a.y, c.y, alfa), z = lerp(a.z, c.z, alfa); const v = Math.hypot(b.vx, b.vz);
    if (b.st === 'gol') { const s = Math.sign(b.x), k = this.fiesta ? this.t - this.fiesta.t : 1; x += s * .22 * Math.min(1, k * 6); if (k > .7 && this.M.movK) { const q = (k - .7) * 1.75, br = Math.abs(Math.sin(q * Math.PI)); y += br * .3 * Math.max(.25, 1 - q * .16); B.gira(0, 1, .25, dt * 5.5); const paso = Math.floor(q); if (this.fiesta && paso !== this.fiesta.paso) { this.fiesta.paso = paso; B.aplasta(0, 1, 0, 3.4); } } }
    if (b.st === 'entra') B.gira(.4, 1, .2, dt * 9); B.pon(x, y, z, dt); B.dora(!!b.oro, this.t, dt); if (b.oro && (this.bri = (this.bri || 0) - dt) <= 0) { this.bri = .16; F.brillos(x + (Math.random() - .5) * 1.4, y + .5 + Math.random(), z + (Math.random() - .5) * 1.2, 1, '#ffe27a', .5); } B.root.visible = b.st !== 'cae' || y > -5.5;
    this.v = v; const col = b.by >= 0 ? this.M.colorDe(b.by) : _blanco; if (this.tono) this.tono.lerp(col, 1 - Math.exp(-10 * dt)); else this.tono = new THREE.Color().copy(col);
    if (v > 6.5 && b.st !== 'cae' && b.st !== 'entra') this.M.estelas.punto('balon', x, y + .5, z, this.tono, .2 + clamp((v - 6.5) / 11, 0, 1) * .52);
    if (y < .1 && v > 3 && b.st === 'juego') { this.pol = (this.pol || 0) - dt * v; if (this.pol <= 0) { this.pol = 1.1; F.polvo(x - b.vx / v * .5, z - b.vz / v * .5, b.vx * .05, b.vz * .05, v > 10 ? 2 : 1); } }
    if (v > 15 && Math.random() < dt * 30) F.part.pon({ tipo: 2, x, y: y + .8, z, vx: -b.vx * .2 + (Math.random() - .5) * 3, vy: 1 + Math.random() * 2, vz: -b.vz * .2 + (Math.random() - .5) * 3, s0: .28, s1: .05, vida: .28, color: this.tono, sigue: 1, ad: 1, brillo: 2 });
    const pb = B.root.position; this._bv ??= { x: 0, y: 0, z: 0 }; this._bv.x = pb.x; this._bv.y = y; this._bv.z = pb.z; for (const r of this.redes) r.update(dt, B.root.visible && Math.abs(pb.x) > this.def.xg - 1.4 ? this._bv : null);
    for (const p of this.postes) { p.v += (-p.a * 260 - p.v * 9) * Math.min(dt, .033); p.a += p.v * Math.min(dt, .033); if (p.y > 0 || p.vy > 0) { p.vy -= 24 * dt; p.y = Math.max(0, p.y + p.vy * dt); if (!p.y) p.vy = p.vy < -2.5 ? -p.vy * .4 : 0; } p.g.position.y = p.y; p.g.rotation.x = p.a * p.dz; p.g.rotation.z = -p.a * p.dx; }
    const L = [...this.M.jug.values()].filter((q) => q.j.local), meta = S.phase === 'countdown' && L.length && L.every((q) => q.j.team === L[0].j.team) ? 1 - L[0].j.team : -1; // en la cuenta late la portería donde te toca meter gol
    this.farol.forEach((f, k) => { const s = k ? 1 : -1, d = (s * this.def.xg - b.x) * s, viene = b.st === 'juego' && b.vx * s > 5 && d < 9 ? .35 : 0, go = b.st === 'gol' && Math.sign(b.x) === s ? .75 + .45 * Math.sin(this.t * 11) : 0; f.k = damp(f.k, Math.max(viene, go, k === meta ? .42 + .3 * Math.sin(this.t * 7) : 0), go ? 14 : 5, dt); f.m.visible = f.k > .01; f.m.material.uniforms.k.value = f.k; });
  }

  /** Aro del balón (de quién es y hacia dónde va) y aviso de dónde va a caer. */
  marcas(S, A, V) {
    const b = S.ball; if (!b) return; const B = this.balon; if (b.st === 'entra') { V.circulo(b.x, b.z, 1.15, clamp(b.t / FUT.entra, 0, 1), _neon); return; } if (b.st === 'cae' || b.st === 'gol' || this.M.sinAros) return;
    const v = this.v || 0, q = b.st === 'saque' ? 1 + Math.sin(this.t * 5) * .08 : 1; A.pon(B.x, B.z, 1.16 * q, v > .6 ? Math.atan2(b.vz, b.vx) : -Math.PI / 2, 0, b.st === 'saque', b.by >= 0 ? this.tono || _blanco : _blanco, this.t);
  }

  evento(e, S) {
    const F = this.M.fx, M = this.M, C = (i) => M.colorDe(i), B = this.balon;
    switch (e.e) {
      case 'kick': { const c = Math.cos(e.ang), s = Math.sin(e.ang), k = clamp(e.v / FUT.vmax, .2, 1), col = e.i >= 0 ? C(e.i) : '#ffffff'; B.aplasta(c, 0, s, 3 + k * 5.5); const px = e.x - c * FUT.r, pz = e.z - s * FUT.r; F.part.pon({ tipo: 6, x: px, y: .95, z: pz, s0: 1 + k * 1.6, s1: .3, vida: .2, color: '#ffffff', ad: 1 }); F.humo(px, .5, pz, 2 + k * 3 | 0, '#fff', .3 + k * .2, 1.4); F.chispas(px, .8, pz, 3 + k * 8 | 0, col, 4 + k * 5, -c * .3, -s * .3); if (e.fuerte) { F.onda(e.x, e.z, col, 2.6, .32); F.texto('¡CAÑONAZO!', e.x, 2.5, e.z, { color: '#' + new THREE.Color(col).getHexString(), tam: .82, vida: .8 }); M.sacude(.34); M.crom = Math.max(M.crom, .5); M.golpeCam = Math.max(M.golpeCam, .4); } else if (e.v > 9) M.sacude(.14); break; }
      case 'ballBounce': { const k = clamp(e.v / 16, .1, 1); B.aplasta(e.nx, 0, e.nz, 2.5 + k * 5); if (e.what === 'poste') { let p = this.postes[0]; for (const q of this.postes) if (Math.hypot(q.x - e.x, q.z - e.z) < Math.hypot(p.x - e.x, p.z - e.z)) p = q; p.dx = -e.nx; p.dz = -e.nz; p.v += 2 + k * 5; p.vy = Math.max(p.vy, 1 + k * 2.4); F.chispas(e.x, .9, e.z, 8 + k * 8 | 0, '#fff3c4', 8, e.nx, e.nz); F.estrellas(e.x, 1.2, e.z, 4); if (e.v > 5 && S.ball.st !== 'gol') { F.texto('¡POSTE!', e.x, 2.7, e.z, { color: '#fff', tam: .85, vida: 1 }); M.sacude(.3); } } else if (e.what !== 'red') { F.humo(e.x, .5, e.z, 2 + k * 3 | 0, '#fff', .3 + k * .2, 1.3); if (k > .5) F.chispas(e.x, .8, e.z, 5, '#ffffff', 5, e.nx, e.nz); } break; }
      case 'ballLand': B.aplasta(0, 1, 0, clamp(e.v * .55, 1, 6)); if (e.v > 4) { F.humo(e.x, .1, e.z, 7, '#fff', .45, 3); F.onda(e.x, e.z, '#ffffff', 1.9, .3); if (e.v > 8) M.sacude(.22); } break;
      case 'ballPull': F.part.pon({ tipo: 1, x: e.x, y: .8, z: e.z, s0: 1.9, s1: .7, vida: .25, color: C(e.i), ad: .6 }); break;
      case 'ballHit': F.estrellas(e.x, 1.4, e.z, 7); F.texto('¡BALONAZO!', e.x, 2.5, e.z, { color: '#ffd34d', tam: .8, vida: .9 }); M.sacude(.34); M.jug.get(e.v)?.m.sacude(-7); break;
      case 'save': F.onda(e.x, e.z, C(e.i), 2.4, .35); F.texto('¡ATAJADÓN!', e.x, 2.6, e.z, { color: '#' + C(e.i).getHexString(), tam: .82, vida: 1 }); break;
      case 'ballFall': F.humo(e.x, .1, e.z, 9, '#fff', .6, 2.4); F.texto('¡SE FUE AL HOYO!', e.x, 1.7, e.z, { color: '#fff', tam: .7, vida: 1.1 }); break;
      case 'ballStuck': F.humo(e.x ?? B.x, .6, e.z ?? B.z, 8, '#fff', .5, 2); break;
      case 'golden': F.onda(B.x, B.z, '#ffc531', 4.5, .6); F.brillos(B.x, 1, B.z, 16, '#ffd84d', 1.4); M.sacude(.3); break;
      case 'goal': this._gol(e, S); break;
      default:
    }
  }
  /** Toma que cabe también en celular parado: `ancho` = metros que se tienen que ver. */
  _toma(o, ancho) { const M = this.M; M.toma({ ...o, d: Math.max(o.d, ancho / (2 * Math.tan(THREE.MathUtils.degToRad(M.cam.fov / 2)) * M.cam.aspect)) }); }
  /** De qué lado se ve mejor a `p`: el giro (empezando por el que pides) donde menos gente, muebles, reja y red le tapan. */
  _libre(p, S, giro) {
    const xg = this.def.xg, hw = this.def.w / 2, ax = Math.abs(p.x), b = this.def.bocas[p.x < 0 ? 0 : 1] / 2;
    const orilla = (sx, cz) => { // quien anotó suele acabar dentro de la portería: por afuera se ve entre la reja, y de frente entre la red; por la boca se ve limpio
      const s = Math.sign(p.x) * sx; if (s > .01 && (hw - ax) / s < 3.2) return 2.4; if (ax < xg - .3 || Math.abs(p.z) > b + .6) return 0;
      return s < -.01 && Math.abs(p.z + cz * Math.max(0, ax - xg) / -s) < b ? 0 : .9;
    };
    let mejor = giro, menos = 1e9; for (const g of [giro, 0, -giro, giro * 2.6, -giro * 2.6, giro * 4.2, -giro * 4.2]) {
      const sx = Math.sin(g), cz = Math.cos(g), tapa = (x, z, r) => { const dx = x - p.x, dz = z - p.z, a = dx * sx + dz * cz, l = Math.abs(dx * cz - dz * sx); return a > .3 && a < 9.5 && l < r ? (r - l) * (1 + a * .25) : 0; };
      let k = Math.abs(g - giro) * .12 + orilla(sx, cz); for (const q of S.players) if (q.alive && q !== p) k += tapa(q.x, q.z, 1.7); for (const o of this.def.obstacles) if (o.h > 1) k += tapa(o.x, o.z, .7 + (o.r || Math.min(o.w, o.d) / 2)); if (k < menos - .01) { menos = k; mejor = g; }
    } return mejor;
  }
  _gol(e, S) {
    const M = this.M, F = M.fx, s = Math.sign(e.x), col = this.C[e.team], hex = this.cols[e.team], zb = clamp(e.z, -1.4, 1.4), xb = s * (this.def.xg + .5); this.fiesta = { t: this.t, paso: -1 }; this.redes[s < 0 ? 0 : 1].gol(e.x + s * .5, .8, e.z); this.balon.aplasta(s, 0, 0, 6);
    for (const p of this.postes) if (Math.sign(p.x) === s) { p.vy = 3.4 + Math.random(); p.dx = s; p.dz = 0; p.v += 3; } M.sacude(.75); M.crom = 1.3; M.golpeCam = 1; F.onda(xb, zb, col, 5, .55); F.onda(xb, zb, '#ffffff', 3, .35); F.estrellas(xb, 1.2, zb, 8); F.humo(xb, .3, zb, 10, '#fff', .8, 4); F.confeti(xb, 1.2, zb, 70, [hex, PAPEL, hex, NEON, '#0b0b0d'], 8);
    const m = this.def.bocas[s < 0 ? 0 : 1] / 2 + .4; for (let i = 0; i < 5; i++) this.luego(.25 + i * .3, () => { const z = i % 2 ? m : -m; F.confeti(s * this.def.xg, 1.7, z, 26, [hex, PAPEL, NEON], 7.5); F.chispas(s * this.def.xg, 1.8, z, 9, col, 8); });
    if (!M.movK || M.plano?.duro) return; /* en la repetición manda la cámara de la jugada */ this._toma({ x: s * (this.def.xg - 1.1), z: zb * .5, y: -.5, d: 12.5, incl: .52, giro: -s * .42, v: 5.5, dur: 1.25 }, 7.5);
    const quien = S.players[e.i]; this.luego(1.2, () => { const p = quien && quien.alive ? quien : S.players.find((q) => q.team === e.team && q.alive); if (!p) return; F.confeti(p.x, 1.6, p.z, e.own ? 0 : 40, [hex, PAPEL, NEON], 6); this._toma({ x: p.x, z: p.z, sigue: S.players.indexOf(p), junto: true, /* en el festejo todavía se camina: que no se salga del cuadro */ y: -.1, d: 10, incl: .46, giro: this._libre(p, S, s * .22), v: 4.2, dur: e.fin ? 1.4 : 1.35 }, 5.5); });
  }

  dispose() { this.cola.length = 0; this.balon.dispose(); for (const r of this.redes) r.dispose(); for (const f of this.farol) { f.m.geometry.dispose(); f.m.material.dispose(); } this.llantas.geometry.dispose(); this.llantas.dispose(); this.matL.dispose(); this.matC.dispose(); this.txC.dispose(); this.taller.dispose(); this.raiz.removeFromParent(); void _q2; }
}
