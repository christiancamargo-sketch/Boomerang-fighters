// ─────────────────────────────────────────────────────────────
// ACABADO FINAL: brillo (bloom), tono, color, viñeta, grano, desteñido con
// «mancha» de color que regresa, y golpe cromático en los KO.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
const VS = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
const mat = (fs, un, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: un, depthTest: false, depthWrite: false, toneMapped: false, ...extra });

export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.esc = new THREE.Scene(); this.m = new THREE.Mesh(quad, null); this.m.frustumCulled = false; this.esc.add(this.m); this.mips = [];
    this.baja = mat(`uniform sampler2D t; uniform vec2 px; uniform float umbral; varying vec2 u;
      vec3 s(vec2 o){ return min(texture2D(t, u + o * px).rgb, vec3(12.)); }
      void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .125 + (s(vec2(-2.,0.)) + s(vec2(2.,0.)) + s(vec2(0.,-2.)) + s(vec2(0.,2.))) * .0625;
        if (umbral > 0.) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(umbral, umbral + 1.3, l); } gl_FragColor = vec4(c, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, umbral: { value: 0 } });
    this.sube = mat(`uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 u; vec3 s(vec2 o){ return texture2D(t, u + o * px).rgb; }
      void main(){ vec3 c = s(vec2(0.)) * .25 + (s(vec2(-1.,0.)) + s(vec2(1.,0.)) + s(vec2(0.,-1.)) + s(vec2(0.,1.))) * .125 + (s(vec2(-1.,-1.)) + s(vec2(1.,-1.)) + s(vec2(-1.,1.)) + s(vec2(1.,1.))) * .0625; gl_FragColor = vec4(c * k, 1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.fin = mat(`uniform sampler2D t, b; uniform vec2 res; uniform float bloom, sat, con, vin, grano, gris, grisR, crom, tiempo, expo, negro, desenf; uniform vec3 tinte, sombra; uniform vec2 grisC; varying vec2 u;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      vec3 neutral(vec3 c){ float s = .8 - .04, d = .15; float x = min(c.r, min(c.g, c.b)); float o = x < .08 ? x - 6.25 * x * x : .04; c -= o; float p = max(c.r, max(c.g, c.b)); if (p < s) return c; float dd = 1. - s; float np = 1. - dd * dd / (p + dd - s); c *= np / p; float g = 1. - 1. / (d * (p - np) + 1.); return mix(c, vec3(np), g); }
      vec3 srgb(vec3 c){ return mix(c * 12.92, 1.055 * pow(max(c, vec3(0.)), vec3(1. / 2.4)) - .055, step(.0031308, c)); }
      void main(){ vec2 d = u - .5; vec3 c;
        if (crom > .001) { vec2 o = d * dot(d, d) * crom * .05; /* solo se nota en las orillas: el centro, donde se juega, queda nítido */ c = vec3(texture2D(t, u + o).r, texture2D(t, u).g, texture2D(t, u - o).b); } else c = texture2D(t, u).rgb;
        if (desenf > .001) { float a = smoothstep(.12, .5, abs(u.y - .47)) * desenf; vec3 q = vec3(0.); float w = 0.; for (int i = 0; i < 12; i++) { float f = float(i); float an = f * 2.4; float ra = sqrt((f + .5) / 12.) * a; q += min(texture2D(t, u + vec2(cos(an), sin(an)) * ra * vec2(res.y / res.x, 1.) * .016).rgb, vec3(4.)); w += 1.; } c = mix(c, q / w, min(1., a * 6.)); }
        c += texture2D(b, u).rgb * bloom; c *= expo * tinte;
        float l = dot(c, vec3(.2126, .7152, .0722)); c = max(mix(vec3(l), c, sat), 0.); c += sombra * (1. - smoothstep(0., .35, l)) * .06;
        c = neutral(c); c = mix(c, c * c * (3. - 2. * c), con);
        if (gris > .001) { float g = gris; vec2 q = (u - grisC) * vec2(res.x / res.y, 1.); float a = atan(q.y, q.x); float orilla = grisR * (1. + .07 * sin(a * 5. + 1.) + .05 * sin(a * 11. + 2.7) + .03 * sin(a * 23.)); g *= smoothstep(orilla - .012, orilla + .012, length(q) + .0001); float k = dot(c, vec3(.299, .587, .114)); c = mix(c, vec3(k) * vec3(.98, .985, 1.) * .94 + .03, g); }
        float v = smoothstep(.95, .25, length(d * vec2(1.05, 1.18))); c *= mix(1., v, vin); c = c * (1. - negro);
        c = srgb(c); c += (h(gl_FragCoord.xy + tiempo) - .5) * grano; gl_FragColor = vec4(c, 1.); }`,
    { t: { value: null }, b: { value: null }, res: { value: new THREE.Vector2(1, 1) }, bloom: { value: .5 }, sat: { value: 1.08 }, con: { value: .22 }, vin: { value: .45 }, grano: { value: .018 }, gris: { value: 0 }, grisR: { value: 0 }, grisC: { value: new THREE.Vector2(.5, .5) }, crom: { value: 0 }, tiempo: { value: 0 }, expo: { value: 1 }, negro: { value: 0 }, desenf: { value: 0 }, tinte: { value: new THREE.Color(1, 1, 1) }, sombra: { value: new THREE.Color(0, 0, 0) } });
    this.u = this.fin.uniforms;
  }
  ajusta(w, h, q) {
    this.libera(); this.q = q; if (!q.post) return; const f = this.r.extensions.has('EXT_color_buffer_float') || this.r.extensions.has('EXT_color_buffer_half_float'), type = f ? THREE.HalfFloatType : THREE.UnsignedByteType;
    this.rt = new THREE.WebGLRenderTarget(w, h, { type, samples: q.msaa, depthBuffer: true }); let a = w, b = h; for (let i = 0; i < q.bloom; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.mips.push(new THREE.WebGLRenderTarget(a, b, { type, depthBuffer: false })); } this.u.res.value.set(w, h);
  }
  libera() { this.rt?.dispose(); this.rt = null; this.mips.forEach((m) => m.dispose()); this.mips = []; }
  _pasa(m, a) { this.m.material = m; this.r.setRenderTarget(a); this.r.render(this.esc, this.cam); }
  dibuja(escena, camara) {
    const r = this.r; if (!this.rt) { r.setRenderTarget(null); r.render(escena, camara); return; }
    r.setRenderTarget(this.rt); r.render(escena, camara); const ac = r.autoClear, sh = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; r.autoClear = false;
    let src = this.rt; this.mips.forEach((m, i) => { this.baja.uniforms.t.value = src.texture; this.baja.uniforms.px.value.set(1 / src.width, 1 / src.height); this.baja.uniforms.umbral.value = i ? 0 : 1.12; this._pasa(this.baja, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { this.sube.uniforms.t.value = this.mips[i].texture; this.sube.uniforms.px.value.set(1 / this.mips[i].width, 1 / this.mips[i].height); this.sube.uniforms.k.value = .85; this._pasa(this.sube, this.mips[i - 1]); }
    this.u.t.value = this.rt.texture; this.u.b.value = this.mips[0]?.texture || null; this.u.tiempo.value = (this.u.tiempo.value + 7.13) % 97; this._pasa(this.fin, null); r.autoClear = ac; r.shadowMap.autoUpdate = sh;
  }
}
