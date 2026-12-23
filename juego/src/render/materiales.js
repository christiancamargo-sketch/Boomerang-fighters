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
};

/** Agrega al material: tinte por vértice, contorno, destello y desteñido. */
export function vestir(mat, { tinte = true, rim = 0.55, basico = false } = {}) {
  const u = { uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color(1, 1, 1) }, uGris: { value: 0 }, uRim: { value: rim }, uRimG: compartido.contorno, uRimC: compartido.contornoColor };
  mat.userData.u = u;
  mat.userData.basico = basico;
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    if (tinte) {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 tinte; varying vec4 vTinte;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTinte = vec4(tinte.rgb * tinte.rgb, tinte.a);');
    }
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${tinte ? 'varying vec4 vTinte;' : ''}\nuniform float uFlash, uGris, uRim, uRimG; uniform vec3 uFlashColor, uRimC;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${tinte ? 'diffuseColor.rgb *= vTinte.rgb;' : ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${tinte ? 'roughnessFactor *= vTinte.a;' : ''}`)
      .replace('#include <opaque_fragment>', `
        { ${basico ? '' : `float fr = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
          float up = 0.55 + 0.45 * normal.y;
          outgoingLight += uRimC * (fr * uRim * uRimG * up) * (0.25 + diffuseColor.rgb);`}
          float l = dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722));
          outgoingLight = mix(outgoingLight, vec3(l) * vec3(0.96, 0.97, 1.0), uGris);
          outgoingLight = mix(outgoingLight, uFlashColor * 1.6, uFlash); }
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `vestir${tinte ? 1 : 0}${basico ? 'b' : ''}`;
  return mat;
}

export const vinil = (o = {}) => vestir(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 1, ...o }));
export const tela = (o = {}) => vestir(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.6, ...o }), { rim: 0.35 });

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
