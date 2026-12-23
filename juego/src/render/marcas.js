// ─────────────────────────────────────────────────────────────
// MARCAS: aros de jugador, línea de puntería, avisos de ataque, estelas de
// gorra y la pintura del modo «Pinta la Barda».
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
const SALIDA = '\n#include <tonemapping_fragment>\n #include <colorspace_fragment>\n';
const quadPiso = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; };
const atrs = (g, n, claves) => { const o = {}; for (const [k, s] of claves) { o[k] = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s); o[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, o[k]); } return o; };

/** Aro bajo cada muñeco: color de jugador, flecha de rumbo, arco de recarga del dash. */
export class Aros {
  constructor(n = 48) { // 8 personas + hasta 8 gorras, copias de Serigrafía y las de los enemigos
    this.max = n;
    const g = quadPiso(); this.g = g; this.a = atrs(g, n, [['ia', 4], ['ib', 4], ['ic', 3]]); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
      vertexShader: 'attribute vec4 ia, ib; attribute vec3 ic; varying vec2 p; varying vec4 b; varying vec3 c; void main(){ p = position.xz * 1.5; b = ib; c = ic; gl_Position = projectionMatrix * modelViewMatrix * vec4(ia.x + position.x * 1.5 * ia.w, ia.y, ia.z + position.z * 1.5 * ia.w, 1.); }',
      fragmentShader: `varying vec2 p; varying vec4 b; varying vec3 c;
        void main(){ float r = length(p), aa = fwidth(r) * 1.2; float a0 = b.x; vec2 d = vec2(cos(a0), sin(a0)); float al = 0.; vec3 col = c;
          float aro = smoothstep(.78 - aa, .78, r) * (1. - smoothstep(.90, .90 + aa, r)); float ang = atan(p.y, p.x); float da = abs(atan(sin(ang - a0), cos(ang - a0)));
          float corte = 1. - smoothstep(.985, 1., 1. - da / 3.14159) * 0.; float lleno = step(da / 3.14159, 1. - b.y); al = aro * mix(.28, 1., lleno);
          float t = dot(p, d), n = abs(dot(p, vec2(-d.y, d.x))); float fl = (1. - smoothstep(-aa, aa, n - (1.30 - t) * .75)) * smoothstep(1.0 - aa, 1.0, t); al = max(al, fl);
          float yo = b.z; float dentro = (1. - smoothstep(.74, .80, r)) * (.10 + .16 * yo); al = max(al, dentro); float borde = smoothstep(.715 - aa, .72, r) * (1. - smoothstep(.955, .955 + aa, r)); vec3 osc = vec3(.02); float k = max(aro, fl); col = mix(osc, col * 1.15, max(k, step(borde, .01))); al = max(al, borde * .62 * (1. - fl));
          if (yo > .5) { float pulso = .5 + .5 * sin(b.w * 5.); float ex = smoothstep(1.02, 1.05, r) * (1. - smoothstep(1.08 + aa, 1.10 + aa, r)); al = max(al, ex * (.25 + .5 * pulso) * (1. - fl)); if (ex > .1 && fl < .1) col = c * 1.2; }
          float con = .60 * exp(-r * r * 9.) * step(r, .74); col = mix(col, vec3(.02, .015, .05), con / max(max(al, con), .001)); al = max(al, con); // sombra de contacto bajo los tenis
          gl_FragColor = vec4(col, al); ${SALIDA} }` });
    this.malla = new THREE.Mesh(g, m); this.malla.frustumCulled = false; this.malla.renderOrder = 3; this.n = 0;
  }
  empieza() { this.n = 0; }
  pon(x, z, esc, ang, dash, yo, c, t, y = .03) { if (this.n >= this.max) return; const i = this.n++; this.a.ia.setXYZW(i, x, y, z, esc); this.a.ib.setXYZW(i, ang, dash, yo ? 1 : 0, t); this.a.ic.setXYZ(i, c.r, c.g, c.b); }
  termina() { this.g.instanceCount = this.n; for (const k in this.a) this.a[k].needsUpdate = true; }
}

/** Avisos (telégrafos) de ataque y línea de puntería. */
export class Avisos {
  constructor(n = 64) {
    const g = quadPiso(); this.g = g; this.a = atrs(g, n, [['ia', 4], ['ib', 4], ['ic', 4]]); this.max = n; g.instanceCount = 0; this.t = { value: 0 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.t }, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5,
      vertexShader: 'attribute vec4 ia, ib, ic; varying vec2 p; varying vec4 a, b, c; void main(){ a = ia; b = ib; c = ic; vec2 e = ib.x < .5 || ib.x > 3.5 ? vec2(ia.w) : ib.x < 1.5 || ib.x > 2.5 ? vec2(ib.y * .5, ib.z * .5) : vec2(ib.y); e += .12; vec2 q = position.xz * e; if (ib.x > .5 && ib.x < 1.5 || ib.x > 2.5 && ib.x < 3.5) q.x += ib.y * .5; p = q; float co = cos(ia.z), s = sin(ia.z); vec2 w = ia.xy + mat2(co, s, -s, co) * q; gl_Position = projectionMatrix * modelViewMatrix * vec4(w.x, .035, w.y, 1.); }',
      fragmentShader: `uniform float t; varying vec2 p; varying vec4 a, b, c;
        void main(){ float pr = b.w, d, al = 0.; float rell = 0.; 
          if (b.x < .5) { float r = length(p); d = r - a.w; rell = 1. - smoothstep(pr * a.w - .02, pr * a.w + .02, r); }
          else if (b.x < 1.5) { vec2 q = abs(p - vec2(b.y * .5, 0.)) - vec2(b.y * .5, b.z * .5); d = max(q.x, q.y); rell = step(p.x, pr * b.y); }
          else if (b.x < 2.5) { float r = length(p); float an = abs(atan(p.y, p.x)); d = max(r - b.y, (an - b.z * .5) * r); rell = 1. - smoothstep(pr * b.y - .02, pr * b.y + .02, r); }
          else if (b.x > 3.5) { float r = length(p) / a.w, an = abs(atan(p.y, p.x)), aa = fwidth(r) * 1.3, an2 = b.z * (.35 + .65 * smoothstep(.72, 1., r)); float f = smoothstep(.72 - aa, .72, r) * (1. - smoothstep(1. - aa, 1., r)) * (1. - smoothstep(an2 - .05, an2, an)); float cen = smoothstep(.78, .78 + aa, r) * (1. - smoothstep(.93, .93 + aa, r)) * (1. - smoothstep(an2 - .16, an2 - .10, an)); gl_FragColor = vec4(mix(vec3(1.), c.rgb, cen), f * c.a); ${SALIDA} return; }
          else { float n = abs(p.y); float an = mix(.10, .035, p.x / b.y); float dash = smoothstep(.35, .42, abs(fract(p.x * 1.15 - t * 2.2) - .5) * 2. ); float fin = smoothstep(b.y, b.y - 1.2, p.x) * smoothstep(.55, .9, p.x); float aa = fwidth(n); al = (1. - smoothstep(an, an + aa, n)) * dash * fin * c.a; gl_FragColor = vec4(c.rgb * 1.2, al); ${SALIDA} return; }
          float aa = fwidth(d) * 1.2; float dentro = 1. - smoothstep(-aa, aa, d); float borde = dentro * smoothstep(-.10 - aa, -.10, d); float ray = smoothstep(.45, .5, abs(fract((p.x + p.y) * 1.1 - t * .8) - .5) * 2.) * .10; float lat = .5 + .5 * sin(t * (8. + pr * 18.)); al = dentro * (.16 + ray + rell * .26 + step(.999, pr) * .3) + borde * (.65 + .35 * lat); gl_FragColor = vec4(mix(c.rgb, vec3(1.), borde * .35 * lat), min(1., al) * c.a); ${SALIDA} }` });
    this.malla = new THREE.Mesh(g, m); this.malla.frustumCulled = false; this.malla.renderOrder = 3; this.n = 0; this.rojo = new THREE.Color('#ff2a2a');
  }
  empieza(dt) { this.n = 0; this.t.value += dt; }
  _p(x, z, ang, r, k, l, w, pr, c, al) { if (this.n >= this.max) return; const i = this.n++; this.a.ia.setXYZW(i, x, z, ang, r); this.a.ib.setXYZW(i, k, l, w, pr); this.a.ic.setXYZW(i, c.r, c.g, c.b, al); }
  circulo(x, z, r, pr, c = this.rojo, al = 1) { this._p(x, z, 0, r, 0, 0, 0, pr, c, al); }
  linea(x, z, ang, len, w, pr, c = this.rojo, al = 1) { this._p(x, z, ang, 0, 1, len, w, pr, c, al); }
  cono(x, z, ang, r, ap, pr, c = this.rojo, al = 1) { this._p(x, z, ang, 0, 2, r, ap, pr, c, al); }
  /** De ahí viene: cuña roja en la orilla del aro. */
  amenaza(x, z, ang, r, ap, al = 1) { this._p(x, z, ang, r, 4, 0, ap, 0, this.rojo, al); }
  mira(x, z, ang, len, c, al = .9) { this._p(x, z, ang, 0, 3, len, .5, 0, c, al); }
  termina() { this.g.instanceCount = this.n; for (const k in this.a) this.a[k].needsUpdate = true; }
}

const VIDA = .34; // s que dura la estela
/** Estelas: una cinta por gorra en vuelo, todas en una malla. */
export class Estelas {
  constructor(max = 28, largo = 26) {
    this.max = max; this.L = largo; const n = max * largo * 2, g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.c = new THREE.BufferAttribute(new Float32Array(n * 4), 4); this.p.setUsage(THREE.DynamicDrawUsage); this.c.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', this.p); g.setAttribute('color', this.c); const la = new Float32Array(n * 2); for (let i = 0; i < n; i++) { la[i * 2] = i & 1 ? 1 : -1; la[i * 2 + 1] = Math.floor(i / 2 / largo); } g.setAttribute('lado', new THREE.BufferAttribute(la, 2)); const I = []; for (let k = 0; k < max; k++) for (let i = 0; i < largo - 1; i++) { const a = (k * largo + i) * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } g.setIndex(I);
    this.malla = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'attribute vec4 color; attribute vec2 lado; varying vec4 c; varying vec2 l; void main(){ c = color; l = lado; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec4 c; varying vec2 l; float az(float n){ return fract(sin(n * 12.9898) * 43758.5453); } void main(){ // brochazo: cerdas que se van secando a destiempo, orilla suave y centro más claro cerca de la gorra
      float f = c.a; if (f < .003) discard; float b = (l.x * .5 + .5) * 9., i = floor(b), u = smoothstep(.25, .75, fract(b)), s = mix(az(i + l.y * 7.), az(i + 1. + l.y * 7.), u) * .62; float e = abs(l.x), al = f * (.45 + .55 * f) * smoothstep(s, s + .2, f) * smoothstep(1., .78, e); vec3 k = mix(c.rgb * 1.25, vec3(1.35), smoothstep(.6, 0., e) * f * f * .55); gl_FragColor = vec4(k * al, al * .85); ${SALIDA} }` })); this.malla.frustumCulled = false; this.malla.renderOrder = 6; this.h = new Map();
  }
  punto(id, x, y, z, color, ancho = .30) { let h = this.h.get(id); if (!h) { if (this.h.size >= this.max) return; h = { q: [], c: color, w: ancho }; this.h.set(id, h); } h.c = color; h.w = ancho; h.vivo = true; const u = h.q[0]; if (u && Math.hypot(x - u.x, z - u.z) > 3.5) h.q.length = 0; const b = h.q[1]; /* la punta va viva y se compara con el punto ya fijo: a 120 cuadros por segundo la gorra avanza menos de 10 cm por cuadro y la cinta no llegaba a nacer */ if (!b || Math.hypot(x - b.x, y - b.y, z - b.z) > .16) h.q.unshift({ x, y, z, t: 0 }); else { u.x = x; u.y = y; u.z = z; u.t = 0; } if (h.q.length > this.L) h.q.length = this.L; }
  update(dt) {
    let k = 0; for (const [id, h] of this.h) { for (const o of h.q) o.t += dt; while (h.q.length && h.q.at(-1).t > VIDA) h.q.pop(); if (!h.q.length && !h.vivo) { this.h.delete(id); continue; } h.vivo = false; if (k >= this.max) break; const n = h.q.length; for (let i = 0; i < this.L; i++) { const o = h.q[Math.min(i, n - 1)], a = h.q[Math.max(0, Math.min(i, n - 1) - 1)], b = h.q[Math.min(n - 1, i + 1)], v = (k * this.L + i) * 2; if (!o || n < 2) { this.p.setXYZ(v, 0, -9, 0); this.p.setXYZ(v + 1, 0, -9, 0); this.c.setW(v, 0); this.c.setW(v + 1, 0); continue; } let dx = a.x - b.x, dz = a.z - b.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const f = i >= n ? 0 : 1 - o.t / VIDA, w = h.w * (.25 + .75 * f); this.p.setXYZ(v, o.x - dz * w, o.y, o.z + dx * w); this.p.setXYZ(v + 1, o.x + dz * w, o.y, o.z - dx * w); const al = f; this.c.setXYZW(v, h.c.r, h.c.g, h.c.b, al); this.c.setXYZW(v + 1, h.c.r, h.c.g, h.c.b, al); } k++; }
    for (let j = k * this.L * 2; j < (this.ult || 0); j++) { this.c.setW(j, 0); this.p.setXYZ(j, 0, -9, 0); } this.ult = k * this.L * 2; this.p.needsUpdate = true; this.c.needsUpdate = true;
  }
  limpia() { this.h.clear(); }
}

/** Piso pintado: rejilla de dueños → pintura con orillas orgánicas y volumen. */
export class Pintura {
  constructor(piso, def, colores) {
    this.col = Array.from({ length: 9 }, (_, i) => (i ? new THREE.Color(colores[i - 1] || '#fff') : new THREE.Color(0, 0, 0))); this.rev = -1; this.u = { cel: { value: null }, tam: { value: new THREE.Vector2(1, 1) }, area: { value: new THREE.Vector2(def.w, def.d) }, pal: { value: this.col } };
    const m = new THREE.MeshStandardMaterial({ roughness: .22, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: .9 });
    m.onBeforeCompile = (s) => { Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position.xz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vW; uniform sampler2D cel; uniform vec2 tam, area; uniform vec3 pal[9];
        float ho(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float no(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ho(i), ho(i + vec2(1., 0.)), f.x), mix(ho(i + vec2(0., 1.)), ho(i + vec2(1., 1.)), f.x), f.y); }
        float due(vec2 w){ vec2 u = w / area + .5; if (u.x < 0. || u.y < 0. || u.x > 1. || u.y > 1.) return 0.; return floor(texture2D(cel, u).r * 255. + .5); }
        vec2 tuerce(vec2 w){ return w + (vec2(no(w * 2.1), no(w * 2.1 + 19.)) - .5) * .85 + (vec2(no(w * 6.3 + 5.), no(w * 6.3 + 31.)) - .5) * .28; }
        float cub(vec2 w){ float a = 0.; vec2 e = vec2(.07); a += step(.5, due(tuerce(w + vec2(e.x, 0.)))); a += step(.5, due(tuerce(w - vec2(e.x, 0.)))); a += step(.5, due(tuerce(w + vec2(0., e.y)))); a += step(.5, due(tuerce(w - vec2(0., e.y)))); return a * .25; }`)
        .replace('#include <map_fragment>', 'float quien = due(tuerce(vW)); float cb = cub(vW); if (quien < .5) discard; vec3 tin = pal[int(quien)]; diffuseColor.rgb = tin * (.94 + .12 * no(vW * 3.)); diffuseColor.a = .97;')
        .replace('#include <normal_fragment_maps>', '{ vec2 e = vec2(.09, 0.); float hx = cub(vW + e.xy) - cub(vW - e.xy) + (no((vW + e.xy) * 1.7) - no((vW - e.xy) * 1.7)) * .35; float hz = cub(vW + e.yx) - cub(vW - e.yx) + (no((vW + e.yx) * 1.7) - no((vW - e.yx) * 1.7)) * .35; normal = normalize(normal + (viewMatrix * vec4(-hx, 0., -hz, 0.)).xyz * .5); }'); };
    this.malla = new THREE.Mesh(piso.geometry, m); this.malla.position.y = .006; this.malla.receiveShadow = true; this.malla.renderOrder = 1; this.malla.visible = false;
  }
  update(p) { if (!p) { this.malla.visible = false; return; } if (p.rev === this.rev && this.u.cel.value) return; this.rev = p.rev; const n = p.w * p.h; if (!this.dat || this.dat.length !== n) { this.dat = new Uint8Array(n); const t = new THREE.DataTexture(this.dat, p.w, p.h, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.unpackAlignment = 1; this.u.cel.value = t; this.u.tam.value.set(p.w, p.h); } this.dat.set(p.cells); this.u.cel.value.needsUpdate = true; this.malla.visible = true; }
}

/** Burbujas: mientras nadie te puede pegar (al salir, o después de perder un corazón) vas dentro de una burbuja de tinta de tu color. Truena al acabarse o si atacas. */
export class Burbujas {
  constructor(n = 8) {
    const e = new THREE.SphereGeometry(1, 30, 20), g = new THREE.InstancedBufferGeometry(); g.index = e.index; for (const k of ['position', 'normal']) g.setAttribute(k, e.attributes[k]); this.g = g; this.max = n; this.a = atrs(g, n, [['ia', 4], ['ib', 4]]); g.instanceCount = 0; this.t = { value: 0 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: this.t },
      vertexShader: `attribute vec4 ia, ib; uniform float t; varying vec3 n, v, c; varying float al, al2; void main(){ c = ib.rgb; al = ib.a; al2 = position.y; float f = ia.x * 1.7 + ia.z; vec3 q = position; q *= 1. + .035 * sin(q.y * 4. + t * 5. + f) + .025 * sin(q.x * 5. - t * 4. + f); q.y *= .98 + .03 * sin(t * 6. + f);
        vec4 w = modelViewMatrix * vec4(ia.xyz + q * ia.w, 1.); n = normalize(normalMatrix * normal); v = normalize(-w.xyz); gl_Position = projectionMatrix * w; }`,
      fragmentShader: `uniform float t; varying vec3 n, v, c; varying float al, al2; void main(){ vec3 N = normalize(n); float k = max(0., dot(N, normalize(v))), orilla = pow(1. - k, 2.4), filo = smoothstep(.62, .9, 1. - k);
        // dos brillos de jabón y una veta que cambia de tono: el centro queda limpio para que se vea quién va adentro
        float b1 = smoothstep(.955, .985, dot(N, normalize(vec3(-.52, .62, .58)))), b2 = smoothstep(.988, .996, dot(N, normalize(vec3(.50, -.46, .73)))); float veta = .5 + .5 * sin(N.y * 7. + N.x * 3. + t * 1.6);
        vec3 col = mix(c, vec3(1.), .30 * veta * orilla + .25 * filo); col = mix(col, vec3(1.), max(b1, b2)); float a = .07 + orilla * .62 + filo * .22 + b1 * .85 + b2 * .55; gl_FragColor = vec4(col * 1.08, min(1., a) * al); ${SALIDA} }` });
    this.malla = new THREE.Mesh(g, m); this.malla.frustumCulled = false; this.malla.renderOrder = 6; this.n = 0;
  }
  empieza(dt) { this.n = 0; this.t.value += dt; }
  pon(x, y, z, r, c, al) { if (this.n >= this.max || al <= .01) return; const i = this.n++; this.a.ia.setXYZW(i, x, y, z, r); this.a.ib.setXYZW(i, c.r, c.g, c.b, al); }
  termina() { this.g.instanceCount = this.n; for (const k in this.a) this.a[k].needsUpdate = true; }
}
