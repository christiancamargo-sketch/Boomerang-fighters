// ─────────────────────────────────────────────────────────────
// MATERIALES Y LUZ DE ESTUDIO
// Un solo material de «vinil» para todo lo que viene del kit de modelos:
// color y rugosidad viajan en el vértice (atributo «tinte»), así cada
// muñeco se dibuja en una sola llamada. Incluye luz de contorno (lo que
// separa al muñeco del fondo), destello al golpe y «desteñido».
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

export const compartido = {
  contorno: { value: 1 },                         // fuerza global de la luz de contorno
  contornoColor: { value: new THREE.Color(0.75, 0.86, 1.0) },
  rebote: { value: new THREE.Color(.20, .18, .20) },  // luz que sube del piso y pinta por debajo al vinil y a la tela
  mundo: { value: new THREE.Vector4(0, 0, 0, 0) },  // x, z, radio con color, cuánto gris hay afuera (solo el escenario)
  // hora y clima (los mueve src/render/clima.js; solo le pegan al escenario, nunca a los muñecos)
  escena: { value: new THREE.Color(1, 1, 1) },    // tinte del escenario
  focos: { value: 1 },                            // fuerza de todo lo que está encendido
  nube: { value: new THREE.Vector4(0, 0, .09, 0) }, // sombras de nube: corrimiento x, z, escala, fuerza
  moja: { value: new THREE.Vector4(0, 0, 0, 0) }, // piso mojado: cuánto, reloj, gotas cayendo, luces de color
  reflejo: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 1, 1)) }, reflejoC: { value: Array.from({ length: 5 }, () => new THREE.Color(0, 0, 0)) }, // letreros reflejados: x, z, ancho, largo
  spot: { value: Array.from({ length: 3 }, () => new THREE.Vector4(0, 0, 1, 0)) }, spotC: { value: Array.from({ length: 3 }, () => new THREE.Color(0, 0, 0)) }, // luces de color que pasean por el piso: x, z, radio, fuerza
};
const RUIDO = `float hM(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float ruM(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hM(i), hM(i + vec2(1., 0.)), f.x), mix(hM(i + vec2(0., 1.)), hM(i + vec2(1., 1.)), f.x), f.y); }`;
const PISO = `uniform vec4 uMoja, uRef[5], uSpot[3]; uniform vec3 uRefC[5], uSpotC[3]; float gCharco = 0., gOnda = 0.;
vec3 gota(vec2 p, float t) { vec2 c = floor(p); float h = hM(c + 3.7), v = t + h * 9., e = fract(v), n = floor(v); vec2 d = fract(p) - .5 - (vec2(hM(c + n * 1.7 + 17.), hM(c + n * 2.3 + 31.)) - .5) * .42; float r = length(d), w = sin((r - e * .34) * 62.) * smoothstep(.075, 0., abs(r - e * .34)) * (1. - e) * (1. - e); return vec3(d / max(r, .001) * w, w); }`;

/** Agrega al material: tinte por vértice, contorno, destello y desteñido. barniz: capa brillante de juguete (0–1). pelusa: orilla suave de la tela (0–1). piso: además se moja, refleja letreros y recibe luces de color. */
export function vestir(mat, { tinte = true, rim = 0.55, basico = false, piso = false, barniz = 0, pelusa = 0 } = {}) {
  const u = { uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uBano: { value: 0 }, uGris: { value: 0 }, uRim: { value: rim }, uRimG: compartido.contorno, uRimC: compartido.contornoColor, uDelMundo: { value: 0 }, uMundo: compartido.mundo, uEsc: compartido.escena, uFocos: compartido.focos, uNube: compartido.nube }, vivo = barniz > 0 || pelusa > 0;
  if (vivo) Object.assign(u, { uBarniz: { value: barniz }, uPelusa: { value: pelusa }, uRebote: compartido.rebote });
  if (piso) Object.assign(u, { uMoja: compartido.moja, uRef: compartido.reflejo, uRefC: compartido.reflejoC, uSpot: compartido.spot, uSpotC: compartido.spotC });
  mat.userData.u = u;
  mat.userData.basico = basico;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (tinte) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tinte; varying vec4 vTinte;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTinte = vec4(tinte.rgb * tinte.rgb, tinte.a);');
    }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPisoXZ;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq;
        #endif
        vPisoXZ = (modelMatrix * wq).xz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${tinte ? 'varying vec4 vTinte;' : ''}\nvarying vec2 vPisoXZ; uniform float uFlash, uBano, uGris, uRim, uRimG, uDelMundo; uniform vec4 uMundo, uNube; uniform vec3 uFlashColor, uRimC, uEsc; uniform float uFocos;\n${vivo ? 'uniform float uBarniz, uPelusa; uniform vec3 uRebote;' : ''}\n${RUIDO}\n${piso ? PISO : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tinte ? 'diffuseColor.rgb *= vTinte.rgb;' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${tinte ? 'roughnessFactor *= vTinte.a;' : ''}${piso ? `
        if (uMoja.x > .001) { gCharco = smoothstep(.46, .66, ruM(vPisoXZ * .55 + 7.) * .7 + ruM(vPisoXZ * 1.7) * .3); diffuseColor.rgb *= 1. - uMoja.x * (.26 + .22 * gCharco); roughnessFactor = mix(roughnessFactor, mix(.34, .06, gCharco), uMoja.x); }` : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>${piso ? `
        if (uMoja.z > .001) { vec3 g1 = gota(vPisoXZ * 1.25, uMoja.y * 1.1) + gota(vPisoXZ * 2.1 + 5.3, uMoja.y * 1.35); gOnda = g1.z * uMoja.z; normal = normalize(normal + (viewMatrix * vec4(g1.x, 0., g1.y, 0.)).xyz * .34 * uMoja.z * (.35 + .65 * gCharco)); }` : ''}`)
      .replace('#include <opaque_fragment>', `
        { ${basico ? '' : `float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
          float up = 0.55 + 0.45 * normal.y;
          outgoingLight += uRimC * (fr * uRim * uRimG * up) * (0.25 + diffuseColor.rgb);`}
          ${vivo ? `{ float nv = clamp(dot(normalize(vViewPosition), normal), 0., 1.), ny = inverseTransformDirection(normal, viewMatrix).y;
            outgoingLight += diffuseColor.rgb * (1.6 - dot(diffuseColor.rgb, vec3(.33))) * uRebote * (.5 - .5 * ny);
            outgoingLight += (diffuseColor.rgb * .85 + .035) * mix(vec3(1.), uRimC, .5) * (uPelusa * (1. - nv) * (1. - nv) * (.45 + .55 * ny));
            #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
              if (uBarniz > .001) outgoingLight += min(vec3(2.4), getIBLRadiance(normalize(vViewPosition), normal, .09)) * (uBarniz * (.035 + .42 * pow(1. - nv, 5.)));
            #endif
          }` : ''}
          if (uDelMundo > .5) { ${basico ? 'outgoingLight *= uFocos;' : `outgoingLight *= uEsc; if (uNube.w > .001) outgoingLight *= 1. - uNube.w * smoothstep(.48, .70, ruM(vPisoXZ * uNube.z + uNube.xy) * .66 + ruM(vPisoXZ * uNube.z * 2.2 + uNube.xy * 1.7) * .34);`} }
          ${piso ? `if (uMoja.x > .001) { float bri = .20 + .80 * gCharco, tw = (ruM(vPisoXZ * vec2(2.6, .9) + vec2(0., uMoja.y * .5)) - .5) * .8; for (int i = 0; i < 5; i++) { vec4 r = uRef[i]; float dx = (vPisoXZ.x - r.x + tw + gOnda * .5) / r.z, dz = (vPisoXZ.y - r.y) / r.w; outgoingLight += uRefC[i] * (exp(-dx * dx) * exp(-max(0., dz) * 2.4) * smoothstep(-.02, .06, dz) * bri * uMoja.x); } outgoingLight += uRimC * (.045 + .05 * ruM(vPisoXZ * .35 + uMoja.y * .03)) * gCharco * uMoja.x + vec3(.55, .62, .78) * max(0., gOnda) * .12; }
          if (uMoja.w > .001) for (int i = 0; i < 3; i++) { vec4 r = uSpot[i]; outgoingLight += (diffuseColor.rgb * .85 + .06) * uSpotC[i] * (r.w * uMoja.w * smoothstep(r.z, r.z * .62, distance(vPisoXZ, r.xy))); }` : ''}
          float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
          float gr = uGris;
          if (uDelMundo * uMundo.w > 0.001) { vec2 q = vPisoXZ - uMundo.xy; float a = atan(q.y, q.x), R = uMundo.z * (1.0 + 0.07 * sin(a * 5.0 + 1.0) + 0.05 * sin(a * 11.0 + 2.7) + 0.03 * sin(a * 23.0)), d = length(q) - R; gr = max(gr, uMundo.w * smoothstep(-0.12, 0.22, d)); outgoingLight += vec3(0.62, 1.0, 0.05) * (exp(-d * d * 14.0) * 0.55 * step(0.01, uMundo.z)); }
          outgoingLight = mix(outgoingLight, vec3(l) * vec3(0.96, 0.97, 1.0), gr);
          ${basico ? '' : '/* bañado de pintura: cubre la ropa pero se le ve el bulto (luz de arriba, sombra abajo y orilla brillosa) */ if (uBano > .5) { vec3 nb = normalize(normal); float cb = max(0., nb.z); outgoingLight = mix(outgoingLight, uFlashColor * (.42 + .62 * smoothstep(-.7, .9, nb.y) + .22 * cb) + vec3(.55) * pow(max(0., dot(nb, normalize(vec3(-.35, .75, .55)))), 26.), uFlash); } else '}outgoingLight = mix(outgoingLight, uFlashColor * 1.6, uFlash); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `vestir${tinte ? 1 : 0}${basico ? 'b' : ''}${piso ? 'p' : ''}${vivo ? 'v' : ''}`;
  return mat;
}

export const vinil = (o = {}) => vestir(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1, ...o }), { barniz: 1 });
export const tela = (o = {}) => vestir(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.6, ...o }), { rim: 0.35, pelusa: .55 });

/** Cuarto de fotografía: cajas de luz suaves. Da los brillos «caros» del vinil. */
export function entornoEstudio(renderer, { calido = 1, tinte = 0xffffff, fondo = 0x30343c } = {}) {
  const s = new THREE.Scene();
  const box = (color, k, w, h, d, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); return m;
  };
  const cuarto = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { a: { value: new THREE.Color(fondo) }, b: { value: new THREE.Color(tinte) } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a, b; varying vec3 p; void main(){ float t = smoothstep(-6., 16., p.y); gl_FragColor = vec4(mix(a * .55, mix(a, b, .55) * 1.05, t), 1.); }',
  }));
  s.add(cuarto);
  box(0xfff1dc, 9 * calido, 7, 4, .1, 6, 9, 7);      // ventana principal, cálida
  box(0xdfeaff, 5, 3, 8, .1, -10, 5, 3);             // relleno frío
  box(0xffffff, 7, 9, 1.2, .1, 0, 8, -9);            // contraluz en tira
  box(0xffffff, 3.2, 5, 5, .1, 0, 13, 0);            // techo
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.03).texture;
  pm.dispose(); s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); });
  return t;
}

/** Suelta de la tarjeta de video todo lo que cuelga de una escena. Lo compartido se vuelve a subir solo cuando alguien lo usa. */
export function sueltaTodo(raiz) {
  raiz.traverse((o) => {
    if (o.isSprite) { o.material.map?.dispose(); o.material.dispose(); return; } if (!o.isMesh && !o.isPoints && !o.isLine) return; o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.isSkinnedMesh) o.skeleton?.dispose();
    for (const m of [].concat(o.material || [])) for (const k of ['map', 'emissiveMap', 'bumpMap', 'normalMap', 'roughnessMap', 'alphaMap']) m[k]?.dispose?.();
  });
}
