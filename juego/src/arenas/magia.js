// ─────────────────────────────────────────────────────────────
// MAGIA: superficies vivas para los escenarios de artistas (tinta, pintura,
// agua, espirales de portal, aro de flechas, haz de luz) y piezas chicas que
// se repiten. Cada superficie es UNA llamada de dibujo.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
const SAL = '\n#include <tonemapping_fragment>\n #include <colorspace_fragment>\n', C = (h) => new THREE.Color(h);
const RUIDO = `float ho(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float no(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ho(i), ho(i + vec2(1., 0.)), f.x), mix(ho(i + vec2(0., 1.)), ho(i + vec2(1., 1.)), f.x), f.y); }
  float fb(vec2 p){ return no(p) * .55 + no(p * 2.1 + 7.) * .3 + no(p * 4.3 + 3.) * .15; }`;
const sombreador = (o) => new THREE.ShaderMaterial({ depthWrite: false, transparent: true, ...o });
const pon = (t, malla, nombre) => { malla.name = nombre; malla.matrixAutoUpdate = false; malla.updateMatrix(); t.raiz.add(malla); t.desecha.push(malla.material); return malla; };

/**
 * Líquido en el fondo de los huecos. lista: [{ x, z, w, d, y, a, b, c }] (a: color base, b: veta, c: brillo).
 * o.espuma 0..1 (burbujas blancas en la orilla), o.luz (cuánto brilla), o.escala.
 */
export function liquido(t, lista, { espuma = 0, luz = 1, escala = 1.5, vel = 1 } = {}) {
  const P = [], U = [], A = [], B = [], K = [], M = [], I = []; lista.forEach((v, k) => { const a = v.w / 2, b = v.d / 2; for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(v.x + sx * a, v.y ?? -.8, v.z + sz * b); U.push(sx * a, sz * b); M.push(a, b); A.push(...C(v.a).toArray()); B.push(...C(v.b).toArray()); K.push(...C(v.c || '#ffffff').toArray()); } const q = k * 4; I.push(q, q + 2, q + 1, q, q + 3, q + 2); });
  const g = new THREE.BufferGeometry(), at = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)); at('position', P, 3); at('u0', U, 2); at('m0', M, 2); at('ca', A, 3); at('cb', B, 3); at('cc', K, 3); g.setIndex(I);
  const m = sombreador({ transparent: false, depthWrite: true, uniforms: { t: { value: 0 }, esp: { value: espuma }, luz: { value: luz }, esc: { value: escala }, vel: { value: vel }, pulso: { value: 0 } },
    vertexShader: 'attribute vec2 u0, m0; attribute vec3 ca, cb, cc; varying vec2 u, m; varying vec3 a, b, c; void main(){ u = u0; m = m0; a = ca; b = cb; c = cc; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, esp, luz, esc, vel, pulso; varying vec2 u, m; varying vec3 a, b, c; ${RUIDO}
      void main(){ vec2 p = u * esc; float T = t * .22 * vel; vec2 q = vec2(fb(p + vec2(T, -T * .7)), fb(p + vec2(-T * .8, T) + 5.)); float n = fb(p * 1.15 + q * 2.6 + T * .4);
        vec3 col = mix(a, b, smoothstep(.36, .68, n)); float veta = smoothstep(.035, .0, abs(n - .52)); float br = smoothstep(.70, .78, fb(p * 1.6 + q * 1.8 - T)); col += c * (veta * .20 + br * .55);
        vec2 e = m - abs(u); float o = min(e.x, e.y); col *= mix(.55, 1., smoothstep(.0, .28, o)); col += b * .35 * smoothstep(.16, .02, o);
        vec2 g = u * 2.6 + vec2(sin(T * 1.7), cos(T)) * .4; vec2 ce = floor(g), f = fract(g) - .5; float h = ho(ce + 3.), ti = fract(h * 7. + t * (.18 + h * .2)); float R = .30 * h * smoothstep(0., .3, ti) * step(.45, h); float bu = length(f - (vec2(ho(ce + 9.), ho(ce + 21.)) - .5) * .4); col += c * smoothstep(.05, .0, abs(bu - R)) * .5 * (1. - smoothstep(.8, 1., ti));
        if (esp > 0.) { float w = fb(u * 5. + T * 2.) * .30 + fb(u * 13.) * .12; float s = smoothstep(.36, .30, o - w * esp * 1.3 + .10); vec2 z = u * 5.2 + w; vec2 zi = floor(z), zf = fract(z); float d = 9., d2 = 9.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 v = vec2(float(i), float(j)), o2 = vec2(ho(zi + v), ho(zi + v + 4.)) * .9; float k = length(v + o2 - zf); if (k < d) { d2 = d; d = k; } else if (k < d2) d2 = k; } float cel = smoothstep(.62, .08, d) * .8 + smoothstep(.0, .3, d2 - d) * .2; col = mix(col, vec3(.86, .94, .95) * (.80 + .24 * cel), s * .94); }
        gl_FragColor = vec4(col * luz * (1. + pulso * .8), 1.); ${SAL} }` });
  const me = pon(t, new THREE.Mesh(g, m), 'liquido'); return { malla: me, u: m.uniforms, update(dt) { m.uniforms.t.value += dt; m.uniforms.pulso.value *= Math.exp(-3 * dt); } };
}

/** Marco de una pieza para un hueco rectangular: orilla gorda con esquinas redondas. */
export function marcoHueco(t, v, { ancho = .17, alto = .09, radio = .16, ...o } = {}) {
  const a = v.w / 2, b = v.d / 2, A = a + ancho, B = b + ancho, pts = []; for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 5; i++) { const an = (a0 + i / 5) * Math.PI / 2; pts.push([v.x + sx * (A - radio) + Math.cos(an) * radio, v.z + sz * (B - radio) + Math.sin(an) * radio]); }
  t.losa(pts, alto, { r: Math.min(.035, alto * .4), pos: [0, 0, 0], huecos: [[[v.x - a, v.z - b], [v.x + a, v.z - b], [v.x + a, v.z + b], [v.x - a, v.z + b]]], ...o });
}
/** Paredes del hueco iluminadas desde abajo por el líquido. */
export function resplandorHueco(t, v, y, abajo, arriba, fuerza = .9) {
  const a = v.w / 2, b = v.d / 2, h = -y - .02, o = { color: abajo, color2: arriba, mat: 'luz', fuerza, r: .001 }; t.caja(v.w, h, .02, { ...o, pos: [v.x, y, v.z - b + .012] }); for (const s of [-1, 1]) t.caja(.02, h, v.d, { ...o, pos: [v.x + s * (a - .012), y, v.z] }); t.caja(v.w, h, .02, { ...o, pos: [v.x, y, v.z + b - .012] });
}

/** Aro de flechas que corren en el sentido del giro. */
export function aroFlechas(t, r0, r1, { n = 44, y = .012, fondo = '#1c1248', col = '#7dffcf', aviso = '#ff5fae' } = {}) {
  const g = new THREE.RingGeometry(r0, r1, 96, 1).rotateX(-Math.PI / 2), m = sombreador({ transparent: false, depthWrite: true, uniforms: { t: { value: 0 }, dir: { value: 1 }, av: { value: 0 }, r: { value: new THREE.Vector2(r0, r1) }, n: { value: n }, f: { value: C(fondo) }, a: { value: C(col) }, b: { value: C(aviso) }, vel: { value: 1 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t, dir, av, n, vel; uniform vec2 r; uniform vec3 f, a, b; varying vec2 p;
      void main(){ float R = length(p), an = atan(p.y, p.x), v = (R - r.x) / (r.y - r.x) - .5; float s = dir < 0. ? -1. : 1.; float u = an / 6.28318 * n; float id = floor(u), x = (fract(u) - .5) * s; float asp = 6.28318 * R / n / (r.y - r.x); float X = x * asp + abs(v) * .85 - .12; float aa = fwidth(v) * 1.2 + .001; float ch = (1. - smoothstep(.13 - aa, .13 + aa, abs(X))) * (1. - smoothstep(.30, .33, abs(v)));
        float ola = .5 + .5 * sin(id / n * 6.28318 * 6. * s - t * 5. * vel); float k = mix(.22 + .78 * ola * ola * ola, step(.5, fract(t * 4.)) * .8 + .35, av); vec3 col = f + mix(a, b, av) * ch * k * 1.35; col += mix(a, b, av) * .22 * smoothstep(.36, .5, abs(v)); gl_FragColor = vec4(col, 1.); ${SAL} }` });
  const me = pon(t, new THREE.Mesh(g, m), 'flechas'); me.position.y = y; me.updateMatrix(); return { malla: me, u: m.uniforms };
}

/** Espirales de portal. lista: [{ x, y, z, w, h, nx, nz, incl, a, b }] óvalos que miran hacia (nx,nz). */
export function espirales(t, lista) {
  const P = [], U = [], A = [], B = [], K = [], O = [], I = []; lista.forEach((v, k) => { const ax = [-v.nz, 0, v.nx], inc = v.incl || 0, up = [-v.nx * Math.sin(inc), Math.cos(inc), -v.nz * Math.sin(inc)]; for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { P.push(v.x - ax[0] * i * v.w / 2 + up[0] * j * v.h / 2, v.y + up[1] * j * v.h / 2, v.z - ax[2] * i * v.w / 2 + up[2] * j * v.h / 2); U.push(i, j); A.push(...C(v.a).toArray()); B.push(...C(v.b).toArray()); K.push(k); O.push(v.op ?? .96); } const q = k * 4; I.push(q, q + 2, q + 1, q, q + 3, q + 2); });
  const g = new THREE.BufferGeometry(), at = (n, d, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s)); at('position', P, 3); at('u0', U, 2); at('ca', A, 3); at('cb', B, 3); at('k0', K, 1); at('o0', O, 1); g.setIndex(I);
  const m = sombreador({ side: THREE.DoubleSide, uniforms: { t: { value: 0 }, uso: { value: new Float32Array(4) } }, vertexShader: 'attribute vec2 u0; attribute vec3 ca, cb; attribute float k0, o0; uniform float uso[4]; varying vec2 u; varying vec3 a, b; varying float k, o; void main(){ u = u0; o = o0; a = ca; b = cb; k = uso[int(k0 + .5)]; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float t; varying vec2 u; varying vec3 a, b; varying float k, o; ${RUIDO}
      void main(){ float r = length(u); if (r > 1.) discard; float an = atan(u.y, u.x), gi = t * (1.5 + k * 5.); float w = no(vec2(an * 2., r * 4. - t)) * .5; float s = sin(an * 3. + log(r + .05) * 5.2 + gi * 1.6 + w); float br = smoothstep(-.1, .55, s); vec3 osc = a * .16; vec3 col = mix(osc, a, br); col = mix(col, b, smoothstep(.62, .95, s) * .85); float cen = smoothstep(.42, .0, r); col = mix(col, b * 1.5 + .15, cen); float aro = smoothstep(.80, .95, r); col += a * aro * .9; col *= 1. + k * 1.6; gl_FragColor = vec4(col, (1. - smoothstep(.97, 1., r)) * o); ${SAL} }` });
  const me = pon(t, new THREE.Mesh(g, m), 'espirales'); me.renderOrder = 2; return { malla: me, u: m.uniforms };
}

/** Haz de luz suave entre dos óvalos (platillo, ventana). */
export function haz(t, p0, r0, p1, r1, col, fuerza = .2) {
  const n = 28, P = [], K = [], I = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(p0[0] + c * r0[0], p0[1], p0[2] + s * r0[1], p1[0] + c * r1[0], p1[1], p1[2] + s * r1[1]); K.push(1, 0); if (i) { const q = i * 2; I.push(q - 2, q - 1, q + 1, q - 2, q + 1, q); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('k', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  const m = sombreador({ side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C(col).multiplyScalar(fuerza) }, t: { value: 0 } }, vertexShader: 'attribute float k; varying float v; varying vec3 q; void main(){ v = k; q = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform vec3 c; uniform float t; varying float v; varying vec3 q; void main(){ float o = .82 + .18 * sin(v * 26. + t * 5.); gl_FragColor = vec4(c * (.25 + .75 * v) * smoothstep(.0, .22, v) * o, 1.); ${SAL} }` });
  const me = pon(t, new THREE.Mesh(g, m), 'haz'); me.renderOrder = 5; return { malla: me, u: m.uniforms };
}

/** Frasco de tinta con tapón de gotero. s = escala (1 → 0.42 m de alto). */
export function frasco(t, x, y, z, s, col, { tapa = '#1a1622', etiqueta = '#f4efe6', giro = 0 } = {}) {
  t.cil(.115 * s, .115 * s, .24 * s, { pos: [x, y, z], color: col, seg: 12, r: .03 * s, mat: 'brillo', ao: 0 }); t.cil(.118 * s, .118 * s, .10 * s, { pos: [x, y + .065 * s, z], color: etiqueta, seg: 12, r: .004, ao: 0 }); t.cil(.062 * s, .062 * s, .05 * s, { pos: [x, y + .235 * s, z], color: tapa, seg: 10, r: .01 * s, ao: 0 }); t.cil(.056 * s, .018 * s, .13 * s, { pos: [x, y + .28 * s, z], color: tapa, seg: 10, r: .01 * s, ao: 0 }); void giro;
}

// ── Letras bomba (grafiti gordo) dibujadas con esqueleto propio ──
const G = { // trazos en caja 1×1 (y hacia abajo)
  A: [[.12, .92, .5, .1, .88, .92], [.3, .62, .7, .62]], B: [[.2, .1, .2, .9], [.2, .1, .66, .14, .7, .36, .5, .48, .2, .48], [.5, .48, .82, .6, .76, .86, .2, .9]], C: [[.84, .24, .56, .08, .22, .24, .16, .54, .28, .84, .58, .92, .86, .76]], D: [[.2, .1, .2, .9], [.2, .1, .62, .14, .86, .5, .62, .86, .2, .9]], E: [[.8, .1, .22, .1, .22, .9, .82, .9], [.22, .5, .68, .5]], F: [[.82, .1, .22, .1, .22, .92], [.22, .52, .68, .52]], G: [[.84, .24, .56, .08, .22, .24, .16, .54, .28, .84, .58, .92, .84, .78, .84, .56, .6, .56]], H: [[.18, .1, .18, .9], [.82, .1, .82, .9], [.18, .5, .82, .5]], I: [[.5, .1, .5, .9]], J: [[.72, .1, .72, .7, .5, .92, .22, .78]], K: [[.2, .1, .2, .9], [.8, .1, .3, .52, .82, .9]], L: [[.24, .1, .24, .9, .8, .9]], M: [[.12, .92, .16, .12, .5, .6, .84, .12, .88, .92]], N: [[.18, .92, .18, .1, .82, .9, .82, .1]], O: [[.5, .08, .2, .22, .14, .5, .22, .8, .5, .92, .78, .8, .86, .5, .8, .22, .5, .08]], P: [[.22, .92, .22, .1, .66, .12, .82, .32, .66, .54, .22, .56]], R: [[.22, .92, .22, .1, .66, .12, .8, .3, .64, .5, .22, .52], [.5, .52, .84, .92]], S: [[.8, .2, .54, .08, .24, .18, .24, .4, .52, .5, .8, .62, .78, .84, .46, .93, .18, .78]], T: [[.12, .1, .88, .1], [.5, .1, .5, .92]], U: [[.18, .1, .18, .7, .36, .92, .64, .92, .82, .7, .82, .1]], V: [[.14, .1, .5, .9, .86, .1]], Y: [[.14, .1, .5, .5, .86, .1], [.5, .5, .5, .92]], Z: [[.16, .1, .84, .1, .18, .9, .86, .9]], ' ': [],
};
const ACENTO = { Á: 'A', É: 'E', Í: 'I', Ó: 'O', Ú: 'U', Ñ: 'N' }, ANCHO = { I: .46, ' ': .42, M: 1.12, L: .86, J: .8 };
/** Trazos de un texto: [{ letra, i, x, w, trazos: [[x,y]…] }] en unidades de altura 1. */
export function esqueleto(txt, sep = .16) { let x = 0; const S = []; [...txt].forEach((ch, i) => { const b = ACENTO[ch] || ch, w = ANCHO[b] ?? .9, T = (G[b] || []).map((l) => { const o = []; for (let k = 0; k < l.length; k += 2) o.push([l[k] * w, l[k + 1]]); return o; }); if (ACENTO[ch]) T.push(ch === 'Ñ' ? [[.3 * w, -.22], [.7 * w, -.26]] : [[.52 * w, -.16], [.68 * w, -.34]]); S.push({ letra: ch, i, x, w, trazos: T }); x += w + sep; }); return { largo: x - sep, letras: S }; }
/** Pinta letras bomba centradas en (x,y), alto h. */
export function bomba(c, txt, x, y, h, { col = '#ff4fa3', col2, borde = '#1b0f3d', halo = '#fff', gordo = .30, baila = .06, chorrea = true, brillo = true, giro = 0, sep = .10, semilla = 7 } = {}) {
  const E = esqueleto(txt, sep), r = (() => { let s = semilla * 9301 + 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(); c.save(); c.translate(x, y); c.rotate(giro); c.scale(h, h); c.translate(-E.largo / 2, -.5); c.lineCap = c.lineJoin = 'round';
  const capa = (w, st, dy = 0) => { c.strokeStyle = st; c.lineWidth = w; for (const L of E.letras) { c.save(); c.translate(L.x + L.w / 2, .5 + dy + Math.sin(L.i * 2.1 + 1) * baila); c.rotate(Math.sin(L.i * 3.7) * baila * 1.4); c.translate(-L.w / 2, -.5); for (const T of L.trazos) { c.beginPath(); T.forEach((p, i) => { if (!i) c.moveTo(...p); else if (i < T.length - 1) { const q = T[i + 1]; c.quadraticCurveTo(...p, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); } else c.lineTo(...p); }); c.stroke(); } c.restore(); } };
  if (chorrea) { const go = []; for (const L of E.letras) for (let k = 0; k < 2; k++) if (L.trazos.length) go.push([L.x + L.w * (.2 + r() * .6), .95 + r() * .1, .05 + r() * .035, .18 + r() * .34]); for (const [st, e] of [[halo, .10], [borde, .05], [col, 0]]) { if (!st) continue; c.strokeStyle = st; for (const [gx, gy, w, l] of go) { c.lineWidth = w + e; c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx, gy + l); c.stroke(); } } }
  if (halo) capa(gordo + .20, halo); if (borde) capa(gordo + .11, borde, .012); if (col2) { const g = c.createLinearGradient(0, 0, 0, 1); g.addColorStop(.15, col); g.addColorStop(.95, col2); capa(gordo, g); } else capa(gordo, col);
  if (brillo) { c.globalAlpha = .85; c.save(); c.translate(-gordo * .19, -gordo * .2); for (const L of E.letras) if (L.trazos[0]) { const p = L.trazos[0], a = p[0], b = p[1]; c.save(); c.translate(L.x + L.w / 2, .5 + Math.sin(L.i * 2.1 + 1) * baila); c.rotate(Math.sin(L.i * 3.7) * baila * 1.4); c.translate(-L.w / 2, -.5); c.strokeStyle = '#fff'; c.lineWidth = gordo * .17; c.beginPath(); c.moveTo(a[0] + (b[0] - a[0]) * .05, a[1] + (b[1] - a[1]) * .05); c.lineTo(a[0] + (b[0] - a[0]) * .42, a[1] + (b[1] - a[1]) * .42); c.stroke(); c.beginPath(); c.arc(a[0] + (b[0] - a[0]) * .68, a[1] + (b[1] - a[1]) * .68, gordo * .085, 0, 7); c.fillStyle = '#fff'; c.fill(); c.restore(); } c.restore(); }
  c.restore();
}
