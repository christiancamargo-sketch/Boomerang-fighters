// ─────────────────────────────────────────────────────────────
// MUÑECO: cuerpo con huesos, ropa, gorra, cara y animación por código.
// Toda la animación sale de unos cuantos «estados» suavizados (correr,
// cargar, lanzar, dash, golpe…) para que se mezclen sin saltos. Orejas y
// cola son resortes. Al noquearlo se desarma como juguete de colección.
// Frente del muñeco = +Z. rumbo = rotación Y (atan2(dx, dz)).
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { openPack } from './modelos.js';
import { vinil, tela, vestir } from './materiales.js';
import { texturaCara, celda, EXPR } from './caras.js';
import { texturaPlayera, texturaGorra } from './telas.js';
import { creaPlayera, corteDe } from './playera.js';
import { creaGorra } from './gorra.js';
import { gesto, duraGesto } from './gestos.js';
import { PERSONAJE } from '../datos/crew.js';
import { GORRA, PLAYERA } from '../datos/ropa.js';
import cabeza from '../../recursos/modelos/personajes.json';
import cuerpo from '../../recursos/modelos/personajes.bin';
import cabezaL from '../../recursos/modelos/personajes_lod.json';
import cuerpoL from '../../recursos/modelos/personajes_lod.bin';
import gCab from '../../recursos/modelos/gorra.json';
import gBin from '../../recursos/modelos/gorra.bin';

export const PACK = openPack(cabeza, cuerpo), PACK_LOD = openPack(cabezaL, cuerpoL), PACK_GORRA = openPack(gCab, gBin);
PACK_GORRA.cache.set('gorra', creaGorra(0)); PACK_GORRA.cache.set('gorra_lod', creaGorra(1)); // la gorra se arma por código; del archivo solo se usan los logos
const H = PACK.head, BONES = H.bones, REST = H.rest.map((r) => new THREE.Vector3(...r)), I = Object.fromEntries(BONES.map((b, i) => [b, i]));
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const angDif = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const BRAZO = .46; // el modelo trae los brazos abiertos; en reposo bajan este ángulo
const FUN = ['hips', 'chest', 'head', 'armL', 'armR', 'legL', 'legR']; // huesos que se funden al cambiar de gesto
const facil = (t) => t * t * (3 - 2 * t), rebote = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;

// ── Geometrías compartidas ───────────────────────────────────
const geos = new Map();
const geo = (k, f) => { if (!geos.has(k)) geos.set(k, f()); return geos.get(k); };
const lin = (h) => new THREE.Color(h);
// La corbata de Don Genérico va con su uniforme: con cualquier otra playera taparía el estampado.
const corbata = (id, playera) => PACK.has(`${id}/corbata`) && ['generik', 'lienzo'].includes(playera);
const geoVinil = (id, lod, con) => geo(`v:${id}:${lod}:${con ? 1 : 0}`, () => {
  const c = H.crew[id];
  const P = lod ? PACK_LOD : PACK, g = P.geometry([{ name: 'cuerpo/brazos', color: lin(c.skin), rough: null }, { name: 'cuerpo/pantalon', color: lin(c.pants) }, { name: 'cuerpo/tenis', color: lin(c.shoe) }, { name: 'cuerpo/suela', color: lin(c.sole) }, { name: 'cuerpo/puntera', color: lin(c.toe) }, { name: `${id}/cabeza` }, ...(con ? [{ name: `${id}/corbata` }] : [])], { skin: true });
  // El muslo va tapado por la playera: ahí el pantalón se queda con la cadera y solo se mueve lo que se asoma, para que no atraviese la tela al correr.
  const p = g.attributes.position, j = g.attributes.skinIndex, w = g.attributes.skinWeight, a = P.raw('cuerpo/brazos').n, cad = I.hips, k = (y) => { const t = clamp((y - .235) / .125, 0, 1); return t * t * (3 - 2 * t); };
  for (let i = a, b = a + P.raw('cuerpo/pantalon').n; i < b; i++) { const y = p.getY(i), q = k(y); if (q <= 0) continue; let pi = -1, m = 0; for (let c = 0; c < 4; c++) if ((j.getComponent(i, c) === I.legL || j.getComponent(i, c) === I.legR) && w.getComponent(i, c) > m) { m = w.getComponent(i, c); pi = j.getComponent(i, c); } if (pi < 0) continue; const s = Math.round(m * (1 - q) * 255); j.setXYZW(i, pi, cad, 0, 0); w.array.set([s, 255 - s, 0, 0], i * 4); const e = 1 - .10 * q; p.setX(i, p.getX(i) * e); p.setZ(i, p.getZ(i) * e); }
  // Igual el hombro: dentro de la manga el brazo adelgaza hacia su eje, para que no asome por la axila.
  for (let i = 0; i < a; i++) { const s = Math.sign(p.getX(i)) || 1, X = Math.abs(p.getX(i)) - .265, Y = p.getY(i) - .695, t = X * .879 - Y * .478, u = clamp((t - .06) / .13, 0, 1), q = .5 * (1 - u * u * (3 - 2 * u)); if (q <= 0) continue; const d = (X * .478 + Y * .879) * (1 - q); p.setXYZ(i, s * (.265 + t * .879 + d * .478), .695 - t * .478 + d * .879, p.getZ(i) * (1 - q)); }
  return g;
});
const geoPlayera = (lod, id, uso = 'puesta') => { const c = corteDe(PLAYERA[id], uso), l = lod ? 1 : 0; return geo(`playera:${c}:${l}`, () => creaPlayera(l, c)); };
export const geoGorra = (lod = 0) => geo(`g:${lod}`, () => PACK_GORRA.geometry(lod ? 'gorra_lod' : 'gorra'));
export const geoLogo = (lod = 0) => geo(`l:${lod}`, () => PACK_GORRA.geometry(lod ? 'logo_lod' : 'logo'));

/** Gorra suelta (la misma que se lanza): grupo con copa+visera y, si lleva, logo bordado. */
export function hacerGorra(id, { lod = 0, W = 1024 } = {}) {
  const g = typeof id === 'object' ? id : (GORRA[id] || GORRA['inkcap-negra']), grp = new THREE.Group();
  const m = tela({ map: texturaGorra(g, W), side: THREE.DoubleSide }); if (g.metal) { m.metalness = .85; m.roughness = .42; m.envMapIntensity = 1.5; }
  const copa = new THREE.Mesh(geoGorra(lod), m); copa.castShadow = true; copa.receiveShadow = true; grp.add(copa);
  if (g.puff) { const l = new THREE.Mesh(geoLogo(lod), vestir(new THREE.MeshStandardMaterial({ color: g.puff, roughness: .95, metalness: 0, envMapIntensity: .8 }), { rim: .3 })); if (g.metal) { l.material.metalness = .5; } if (g.id === 'neon') l.material.emissive = new THREE.Color(g.puff).multiplyScalar(.45); l.castShadow = false; grp.add(l); }
  grp.userData.id = g.id; return grp;
}
/** Playera de catálogo: la prenda sola, con proporción de playera real (tienda, vestidor y fotos). Mira hacia +Z, con el cuello en y = .83. */
export function hacerPlayera(id, { lod = 0, W = 1024 } = {}) {
  const m = new THREE.Mesh(geoPlayera(lod, id, 'catalogo'), tela({ map: texturaPlayera(id, W, 'catalogo'), side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; m.userData.id = id; return m;
}

export class Muneco {
  constructor({ char = 'lienzo', playera, gorra, res = 1, lod = 0, sombra = true } = {}) {
    this.char = H.crew[char] ? char : 'lienzo'; this.def = PERSONAJE[this.char] || PERSONAJE.lienzo; this.meta = H.crew[this.char]; this.res = res; this.lod = lod;
    this.root = new THREE.Group(); this.eje = new THREE.Group(); this.root.add(this.eje); // eje = estirar/aplastar
    this.bones = BONES.map((n, i) => { const b = new THREE.Bone(); b.name = n; return b; });
    const rest = REST.map((v) => v.clone());
    for (const [k, b] of [['ear', 'earL'], ['tail', 'tail1'], ['tail2', 'tail2']]) if (this.meta[k]) rest[I[b]].set(...this.meta[k]);
    rest[I.earR].copy(rest[I.earL]).x *= -1;
    this.rest = rest;
    BONES.forEach((n, i) => { const p = H.parent[i]; if (p >= 0) { this.bones[p].add(this.bones[i]); this.bones[i].position.copy(rest[i]).sub(rest[p]); } else this.eje.add(this.bones[i]); });
    this.pos0 = this.bones.map((b) => b.position.clone());
    this.eje.updateMatrixWorld(true);
    this.skeleton = new THREE.Skeleton(this.bones, rest.map((v) => new THREE.Matrix4().makeTranslation(-v.x, -v.y, -v.z)));
    const sk = (g, m) => { const s = new THREE.SkinnedMesh(g, m); s.bind(this.skeleton, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = sombra; s.receiveShadow = true; this.eje.add(s); return s; };
    this.vinil = sk(geoVinil(this.char, lod, corbata(this.char, playera || this.def.playera)), vinil());
    this.tela = sk(geoPlayera(lod, playera || this.def.playera), tela({ side: THREE.DoubleSide }));
    const cg = geo(`c:${this.char}:${lod}`, () => { const g = (lod ? PACK_LOD : PACK).geometry(`${this.char}/cara`); g.translate(-rest[I.head].x, -rest[I.head].y, -rest[I.head].z); return g; });
    const tx = texturaCara(this.meta.face, res >= 2 ? 512 : 256).clone(); tx.needsUpdate = true; this.caraTx = tx;
    this.cara = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: .28, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: .8 }));
    this.cara.receiveShadow = true; this.cara.renderOrder = 1; this.B('head').add(this.cara);
    this.socket = new THREE.Group(); this.B('head').add(this.socket); this.ajustaGorra();
    this.mano = new THREE.Group(); this.B('handR').add(this.mano); this.mano.position.set(-.02, -.10, .05); this.mano.rotation.set(-.5, 0, .5);
    this.vestir({ playera, gorra });
    // estado de animación
    this.t = Math.random() * 20; this.fase = 0; this.yaw = 0; this.vel = new THREE.Vector3(); this.lean = { x: 0, z: 0 }; this.k = { correr: 0, carga: 0, dash: 0, aire: 0, ofrece: 0 };
    this.sq = 1; this.sqv = 0; this.lanza = 9; this.atrapa = 9; this.golpe = 9; this.empuja = 9; this.blink = 2; this.expr = -1; this.exprFija = null; this.emote = null; this.emoteT = 0; this.muerto = null; this.enMano = 0;
    this.res1 = { x: 0, v: 0 }; this.res2 = { x: 0, v: 0 }; this.lastV = new THREE.Vector3(); this.gorraEn = true;
    this.setCara(0);
  }

  B(n) { return this.bones[I[n]]; }

  ajustaGorra() {
    const [fx, , , ] = this.meta.fit, k = clamp(fx / .462, .93, 1.09) * 1.015, hy = this.rest[I.head].y;
    this.socket.position.set(0, 1.372 - hy, -.02); this.socket.rotation.set(-.19, 0, 0); this.socket.scale.setScalar(k);
    this.giro = this.def.girada || 0;
  }

  vestir({ playera, gorra } = {}) {
    this.playera = playera || this.playera || this.def.playera; this.gorraId = gorra || this.gorraId || this.def.gorra;
    const W = this.res >= 2 ? 2048 : 1024;
    this.vinil.geometry = geoVinil(this.char, this.lod, corbata(this.char, this.playera)); this.tela.geometry = geoPlayera(this.lod, this.playera); this.tela.material.map = texturaPlayera(this.playera, W); this.tela.material.needsUpdate = true;
    if (this.gorra) { this.gorra.removeFromParent(); }
    this.gorra = hacerGorra(this.gorraId, { lod: this.lod, W }); this.socket.add(this.gorra); this.gorra.rotation.y = this.giro;
    return this;
  }

  setCara(e) { if (typeof e === 'string') e = EXPR[e]; if (e === this.expr) return; this.expr = e; celda(e, this.caraTx.offset); }
  get mats() { return [this.vinil.material, this.tela.material, ...this.gorra.children.map((m) => m.material)]; }
  destello(v, color, bano = 0) { for (const m of this.mats) { m.userData.u.uBano.value = bano; m.userData.u.uFlash.value = v; if (color) m.userData.u.uFlashColor.value.set(color); } }
  gris(v) { for (const m of this.mats) m.userData.u.uGris.value = v; this.cara.material.color.setScalar(1); }
  sacude(v = 5) { this.sqv += v; }
  evento(tipo) { if (tipo === 'lanza') { this.lanza = 0; this.sqv += 3.5; } else if (tipo === 'atrapa') { this.atrapa = 0; this.sqv -= 4.5; } else if (tipo === 'golpe') this.golpe = 0; else if (tipo === 'empuja') this.empuja = 0; }
  /** 'propio' y 'toca-…' (gestos.js) traen su propia duración. */
  hacer(emote, dur = 0) { if (emote !== this.emote || dur) this._funde(); this.emote = emote; this.emoteT = 0; this.emoteDur = dur || (emote === 'propio' || emote?.startsWith('toca-') ? duraGesto(this, emote) : 0); }
  /** Guarda la pose de ahorita para que el siguiente gesto entre sin salto. */
  _funde() { this.fun = this.pose ? .24 : 0; if (this.fun) (this.poseF ??= new Float32Array(24)).set(this.pose); this.B('head').position.copy(this.pos0[I.head]); this.gorraSube = this.gorraGira = 0; if (this.exprEmote != null) this.exprEmote = null; }
  /** Lleva un brazo hacia una pose, k = cuánto (0..1); alarga: para que la mano libre la cabeza. */
  brazo(l, x, y, z, k, alarga = 0) { if (k <= 0) return; const r = this.B(l === 'L' ? 'armL' : 'armR').rotation; r.set(lerp(r.x, x, k), lerp(r.y, y, k), lerp(r.z, z, k)); const c = l === 'L' ? 'alargaL' : 'alargaR'; this[c] = Math.max(this[c] || 0, alarga * k); }
  /** Despega la cabeza del cuello (y la gira): solo para gestos. */
  cabeza(y, giro) { const h = this.B('head'); h.position.copy(this.pos0[I.head]); h.position.y += y; h.rotation.y += giro; }

  /** Se desarma: cabeza, tenis, gorra y cuerpo salen volando y rebotan. */
  desarma(dx = 0, dz = 0, fuerza = 1) {
    const R = () => Math.random() - .5, n = Math.hypot(dx, dz) || 1, ux = dx / n, uz = dz / n, c = Math.cos(-this.yaw), s = Math.sin(-this.yaw);
    const lx = ux * c + uz * s, lz = -ux * s + uz * c; // a coordenadas del muñeco
    const mk = (b, up, f) => ({ b: this.B(b), p: this.B(b).position.clone(), v: new THREE.Vector3((lx * f + R() * 2.2) * fuerza, up + Math.random() * 1.6, (lz * f + R() * 2.2) * fuerza), w: new THREE.Vector3(R() * 16, R() * 10, R() * 16), r: this.B(b).rotation.clone() });
    this.muerto = { t: 0, piezas: [mk('head', 6.6, 5), mk('footL', 4.8, 4), mk('footR', 5.4, 3), mk('hips', 3.4, 6.2)] };
    this.gorra.visible = this.gorraEn; this.setCara(EXPR.ko);
  }
  revive() { this.muerto = null; this.bones.forEach((b, i) => { b.position.copy(this.pos0[i]); b.rotation.set(0, 0, 0); b.scale.setScalar(1); }); this.eje.scale.setScalar(1); this.eje.position.set(0, 0, 0); this.eje.rotation.set(0, 0, 0); this.root.visible = true; this.sq = .5; this.sqv = 0; this.emote = null; }

  /** Se va por un hueco: gira, se encoge y desaparece. */
  cae() { this.muerto = { t: 0, vacio: true, vy: 1.6, y: 0 }; this.setCara(EXPR.sorpresa); }

  _muerto(dt) {
    if (this.muerto.vacio) { const m = this.muerto; m.t += dt; m.vy -= 24 * dt; m.y += m.vy * dt; this.eje.position.y = m.y; this.eje.rotation.x += dt * 5; this.eje.rotation.z += dt * 3; const a = this.B('armL'), b = this.B('armR'); a.rotation.set(Math.sin(m.t * 40) * .6, 0, 1.6); b.rotation.set(-Math.sin(m.t * 40) * .6, 0, -1.6); if (m.t > .75) this.root.visible = false; return; }
    const m = this.muerto; m.t += dt; const piso = { head: .42, hips: .30, footL: .12, footR: .12 };
    for (const q of m.piezas) {
      q.v.y -= 22 * dt; q.b.position.addScaledVector(q.v, dt); q.r.x += q.w.x * dt; q.r.y += q.w.y * dt; q.r.z += q.w.z * dt; q.b.rotation.copy(q.r);
      // la altura real suma la del padre en reposo (cadera/pecho no se mueven igual)
      const base = q.b.name === 'hips' ? 0 : q.b.name === 'head' ? this.B('hips').position.y + this.pos0[I.chest].y : this.B('hips').position.y + this.pos0[I.legL].y;
      const y = q.b.position.y + base; if (y < piso[q.b.name] && q.v.y < 0) { q.b.position.y = piso[q.b.name] - base; q.v.y *= -.48; q.v.x *= .7; q.v.z *= .7; q.w.multiplyScalar(.6); }
    }
    const f = clamp((m.t - 1.15) / .3, 0, 1); this.eje.scale.setScalar(1 - facil(f)); if (f >= 1) this.root.visible = false;
  }

  /** s: { vx, vz, rumbo, carga (0..1), cargando, dash, aturdido, tieneGorra, apunta } */
  update(dt, s = {}) {
    dt = Math.min(dt, .05); this.t += dt; const t = this.t;
    if (this.muerto) { this._muerto(dt); return; }
    const vx = s.vx || 0, vz = s.vz || 0, sp = Math.hypot(vx, vz), K = this.k, B = (n) => this.B(n);
    if (s.rumbo != null) { const d = angDif(this.yaw, s.rumbo); this.giroV = d * 14; this.yaw += d * (1 - Math.exp(-18 * dt)); }
    this.root.rotation.y = this.yaw;
    K.correr = damp(K.correr, clamp(sp / 5.5, 0, 1.25), 14, dt); K.carga = damp(K.carga, s.cargando ? 1 : 0, 22, dt); K.dash = damp(K.dash, s.dash ? 1 : 0, s.dash ? 40 : 14, dt);
    this.fase += dt * (4.2 + sp * 2.05) * (K.correr > .04 ? 1 : 0); const f = this.fase, run = K.correr, e = this.emote;
    this.lanza += dt; this.atrapa += dt; this.golpe += dt; this.empuja += dt;

    // aceleración → resortes de orejas/cola e inclinación
    const c = Math.cos(this.yaw), sn = Math.sin(this.yaw), ax = (vx - this.lastV.x) / Math.max(dt, .004), az = (vz - this.lastV.z) / Math.max(dt, .004); this.lastV.set(vx, 0, vz);
    const adel = clamp(ax * sn + az * c, -60, 60), lado = clamp(ax * c - az * sn, -60, 60), vAdel = vx * sn + vz * c, vLado = vx * c - vz * sn;
    this.lean.x = damp(this.lean.x, clamp(vAdel * .030 + adel * .0022, -.35, .42), 12, dt); this.lean.z = damp(this.lean.z, clamp(-vLado * .032 - lado * .002, -.3, .3), 12, dt);
    const spr = (r, obj, k, d) => { r.v += ((obj - r.x) * k - r.v * d) * dt; r.x += r.v * dt; }; spr(this.res1, -adel * .010 - Math.sin(f * 2) * run * .16, 170, 11); spr(this.res2, lado * .010 + (this.giroV || 0) * .02, 150, 9);

    // aplastar / estirar (resorte)
    this.sqv += ((1 - this.sq) * 330 - this.sqv * 17) * dt; this.sq += this.sqv * dt; let q = clamp(this.sq, .55, 1.45) - Math.abs(Math.sin(f)) * run * .035 + .02 * run; q += K.dash * -.10;
    this.eje.scale.set(1 / Math.sqrt(q), q, 1 / Math.sqrt(q) * (1 + K.dash * .16));

    // base
    const res = Math.sin(t * 2.3) * (1 - run), paso = Math.sin(f), alto = Math.abs(Math.cos(f));
    const hips = B('hips'), chest = B('chest'), head = B('head'), aL = B('armL'), aR = B('armR'), lL = B('legL'), lR = B('legR'), pL = B('footL'), pR = B('footR');
    hips.position.y = this.pos0[I.hips].y + alto * .075 * run - .012 * (1 - run) + res * .004 - K.carga * .035 - K.dash * .05; hips.position.x = 0; hips.position.z = 0;
    hips.rotation.set(this.lean.x * .55 + K.dash * .38, paso * .10 * run, this.lean.z * .6 + Math.sin(f) * .045 * run);
    chest.rotation.set(this.lean.x * .35 + res * .012 + K.carga * -.06, -paso * .20 * run, this.lean.z * .3); chest.scale.setScalar(1 + res * .008);
    head.rotation.set(-this.lean.x * .55 - K.dash * .30 + Math.sin(f * 2) * .03 * run + Math.sin(t * 1.1) * .018 * (1 - run), paso * .06 * run + Math.sin(t * .7) * .07 * (1 - run) * (1 - K.carga), -this.lean.z * .5 + Math.sin(t * .9) * .02);
    lL.rotation.set(-paso * .95 * run + K.carga * -.28 + K.dash * .9, 0, K.carga * .12); lR.rotation.set(paso * .95 * run + K.carga * .30 + K.dash * .5, 0, -K.carga * .12);
    lL.position.y = this.pos0[I.legL].y + Math.max(0, Math.cos(f)) * .05 * run; lR.position.y = this.pos0[I.legR].y + Math.max(0, -Math.cos(f)) * .05 * run;
    pL.rotation.x = clamp(paso * .55 * run, -.2, .6); pR.rotation.x = clamp(-paso * .55 * run, -.2, .6);
    const brazoZ = .10 + res * .02; aL.rotation.set(paso * .95 * run + K.dash * 1.0, 0, brazoZ + run * .10 + K.dash * .25); aR.rotation.set(-paso * .95 * run + K.dash * 1.0, 0, -brazoZ - run * .10 - K.dash * .25);

    // cargar: gorra en la mano, brazo atrás y cuerpo enrollado
    if (K.carga > .01) { const k = K.carga, c2 = s.carga || 0, tem = c2 >= .98 ? Math.sin(t * 55) * .02 : 0; chest.rotation.y = lerp(chest.rotation.y, -.34 - c2 * .14 + tem, k); hips.rotation.y = lerp(hips.rotation.y, -.50 - c2 * .08, k); head.rotation.y = lerp(head.rotation.y, .72, k); aR.rotation.set(lerp(aR.rotation.x, .35, k), lerp(0, -.5, k), lerp(aR.rotation.z, -1.35 - c2 * .25, k)); aL.rotation.set(lerp(aL.rotation.x, -1.15, k), 0, lerp(aL.rotation.z, .25, k)); }
    // lanzar: latigazo
    if (this.lanza < .34) { const u = this.lanza / .34, a = u < .28 ? facil(u / .28) : 1 - facil((u - .28) / .72); chest.rotation.y += lerp(0, .95, a); hips.rotation.y += .35 * a; aR.rotation.set(-1.45 * a, .3 * a, -1.0 * a + aR.rotation.z * (1 - a)); aL.rotation.x += .9 * a; head.rotation.y -= .5 * a; }
    // atrapar: brazo arriba y brinquito
    if (this.atrapa < .26) { const a = Math.sin(this.atrapa / .26 * Math.PI); aR.rotation.z = lerp(aR.rotation.z, -1.95, a); aR.rotation.x = lerp(aR.rotation.x, -.5, a); this.alargaR = a; head.rotation.z -= .12 * a; }
    // golpe: remolino con las dos manos · empujón: dos palmas al frente
    if (this.golpe < .28) { const a = Math.sin(clamp(this.golpe / .28, 0, 1) * Math.PI); chest.rotation.y += lerp(-.9, 1.1, facil(this.golpe / .28)) * a; aR.rotation.set(-1.5 * a, 0, -.6 * a); aL.rotation.set(-1.1 * a, 0, .6 * a); }
    if (this.empuja < .30) { const a = Math.sin(clamp(this.empuja / .30, 0, 1) * Math.PI); aL.rotation.set(-1.62 * a, 0, .1); aR.rotation.set(-1.62 * a, 0, -.1); chest.rotation.x += .35 * a; hips.position.z += .10 * a; }
    if (s.aturdido) { head.rotation.z += Math.sin(t * 9) * .22; head.rotation.x += Math.cos(t * 9) * .12; aL.rotation.x = Math.sin(t * 7) * .3; aR.rotation.x = -Math.sin(t * 7) * .3; }
    if (e) this._emote(dt, e, B);
    this._mezclaPose(dt, B);
    // brazos arriba: se estiran para que las manos se vean a los lados de la cabeza y no queden atrás de ella
    this.alL = damp(this.alL || 0, Math.max(this.alarga || 0, this.alargaL || 0), 16, dt); this.alR = damp(this.alR || 0, Math.max(this.alarga || 0, this.alargaR || 0), 22, dt); this.alarga = this.alargaL = this.alargaR = 0; B('handL').position.copy(this.pos0[I.handL]).multiplyScalar(1 + this.alL * .46); B('handR').position.copy(this.pos0[I.handR]).multiplyScalar(1 + this.alR * .46);

    aL.rotation.z -= BRAZO; aR.rotation.z += BRAZO;

    // orejas y cola
    const o1 = this.res1.x, o2 = this.res2.x; B('earL').rotation.set(o1 * .9, 0, -o2 * .5 + o1 * .35); B('earR').rotation.set(o1 * .9, 0, -o2 * .5 - o1 * .35);
    B('tail1').rotation.set(-o1 * .7 + run * .25, o2 * 1.1 + Math.sin(t * 2.6) * .22 + paso * .25 * run, 0); B('tail2').rotation.set(-o1 * .9, o2 * 1.4 + Math.sin(t * 2.6 - .8) * .30, 0);

    // gorra: cabeza ↔ mano mientras carga
    const mano = s.cargando ? 1 : 0; this.enMano = damp(this.enMano, mano, 30, dt); this.gorraEn = s.tieneGorra !== false; this.gorra.visible = this.gorraEn;
    if (this.gorraEn) {
      if (this.enMano > .5 && this.gorra.parent !== this.mano) { this.mano.add(this.gorra); this.gorra.rotation.set(0, 0, 0); this.gorra.position.set(0, -.05, .1); }
      else if (this.enMano <= .5 && this.gorra.parent !== this.socket) { this.socket.add(this.gorra); this.gorra.position.set(0, 0, 0); this.gorra.rotation.set(0, this.giro, 0); }
      const pop = this.atrapa < .22 ? rebote(clamp(this.atrapa / .22, 0, 1)) : 1; this.gorra.scale.setScalar(this.gorra.parent === this.mano ? .74 : Math.max(.2, pop)); if (this.gorra.parent === this.socket) this.gorra.position.y = (1 - Math.min(1, pop)) * .5 + Math.max(0, Math.abs(o1) * .05) + (this.gorraSube || 0); if (this.gorra.parent === this.socket) this.gorra.rotation.y = this.giro + (this.gorraGira || 0);
    }

    // cara
    this.blink -= dt; if (this.blink < -.11) this.blink = 1.6 + Math.random() * 3.6;
    let ex = EXPR.normal; if (this.exprFija != null) ex = this.exprFija; else if (s.aturdido) ex = EXPR.ko; else if (this.lanza < .3 || this.golpe < .25 || this.empuja < .28 || s.cargando || s.dash) ex = EXPR.fuerza; else if (this.atrapa < .5) ex = EXPR.feliz; else if (s.miedo) ex = EXPR.sorpresa;
    if (this.exprEmote != null && e) ex = this.exprEmote; if (ex !== EXPR.feliz && ex !== EXPR.ko && this.blink < 0) ex = EXPR.parpadeo; this.setCara(ex);
  }

  _mezclaPose(dt, B) {
    const P = this.pose ??= new Float32Array(24), k = B('hips').position; if (this.fun > 0) { this.fun -= dt; const F = this.poseF, q = facil(clamp(this.fun / .24, 0, 1)); for (let i = 0; i < 7; i++) { const r = B(FUN[i]).rotation; r.set(r.x + angDif(r.x, F[i * 3]) * q, r.y + angDif(r.y, F[i * 3 + 1]) * q, r.z + angDif(r.z, F[i * 3 + 2]) * q); } k.x = lerp(k.x, F[21], q); k.y = lerp(k.y, F[22], q); k.z = lerp(k.z, F[23], q); }
    for (let i = 0; i < 7; i++) { const r = B(FUN[i]).rotation; P[i * 3] = r.x; P[i * 3 + 1] = r.y; P[i * 3 + 2] = r.z; } P[21] = k.x; P[22] = k.y; P[23] = k.z;
  }

  _emote(dt, e, B) {
    this.emoteT += dt; const t = this.emoteT, aL = B('armL'), aR = B('armR'), h = B('head'), c = B('chest'), k = B('hips'), lL = B('legL'), lR = B('legR'); if (this.emoteDur && t > this.emoteDur) { this._funde(); this.emote = null; this.exprEmote = null; return; }
    if (e === 'propio' || e.startsWith('toca-')) { this.exprEmote = gesto(this, e, t, dt); return; }
    const bt = t * TAU * 1.6; this.exprEmote = null;
    if (e === 'victoria') { const j = Math.max(0, Math.sin(bt * .8)); k.position.y += j * .22; aL.rotation.set(-.55, 0, 1.50 + Math.sin(bt) * .24); aR.rotation.set(-.55, 0, -1.50 - Math.sin(bt) * .24); this.alarga = 1; lL.rotation.x = -j * .5; lR.rotation.x = j * .5; h.rotation.x = -.18; this.exprEmote = EXPR.feliz; }
    else if (e === 'baile') { k.rotation.y = Math.sin(bt * .5) * .55; k.position.x = Math.sin(bt * .5) * .08; k.position.y += Math.abs(Math.sin(bt)) * .05; c.rotation.z = Math.sin(bt * .5) * .18; aL.rotation.set(-1.1 + Math.sin(bt) * .7, 0, .5); aR.rotation.set(-1.1 - Math.sin(bt) * .7, 0, -.5); h.rotation.z = -Math.sin(bt * .5) * .16; h.rotation.x = Math.sin(bt) * .08; lL.rotation.x = Math.sin(bt * .5) * .3; lR.rotation.x = -Math.sin(bt * .5) * .3; this.exprEmote = EXPR.feliz; }
    else if (e === 'saludo') { aR.rotation.set(-.55, 0, -1.58 + Math.sin(t * 11) * .30); this.alargaR = 1; c.rotation.z = -.07; h.rotation.z = .12; this.exprEmote = EXPR.feliz; }
    else if (e === 'risa') { const q = Math.abs(Math.sin(t * 13)); c.rotation.x = .12 + q * .08; h.rotation.x = -.25 + q * .12; aL.rotation.set(-.9, 0, -.25); aR.rotation.set(-.9, 0, .25); k.position.y += q * .02; this.exprEmote = EXPR.feliz; }
    else if (e === 'enojo') { const q = Math.sin(t * 22) * .05; aL.rotation.set(.2, 0, .75 + q); aR.rotation.set(.2, 0, -.75 - q); h.rotation.y = q * 1.5; lR.rotation.x = -Math.max(0, Math.sin(t * 9)) * .5; this.exprEmote = EXPR.fuerza; }
    else if (e === 'triste') { c.rotation.x = .30; h.rotation.x = .30; h.rotation.y = Math.sin(t * 2.2) * .12; aL.rotation.set(-.25, 0, -.1); aR.rotation.set(-.25, 0, .1); this.exprEmote = EXPR.triste; }
    else if (e === 'pose') { c.rotation.y = -.18; k.position.y += Math.sin(t * 2.2) * .006; aL.rotation.set(.1, 0, .55); aR.rotation.set(-1.0 + Math.sin(t * 2.2) * .03, -.4, -.55); h.rotation.y = .16; h.rotation.z = -.07; this.exprEmote = Math.floor(t / 2.6) % 3 === 1 ? EXPR.pillo : null; }
    else if (e === 'taza') { aR.rotation.set(-.2, 0, -1.86 - Math.sin(t * 5) * .10); aL.rotation.set(-.2, 0, 1.86 + Math.sin(t * 5) * .10); this.alarga = 1; k.position.y += Math.max(0, Math.sin(t * 5)) * .10; h.rotation.x = -.28; this.exprEmote = EXPR.feliz; }
    else if (e === 'habla') { h.rotation.x += Math.sin(t * 9) * .035; h.rotation.z += Math.sin(t * 3.1) * .05; aR.rotation.x += -.35 + Math.sin(t * 5) * .25; aR.rotation.z -= .25; }
  }

  dispose() { this.vinil.material.dispose(); this.tela.material.dispose(); this.cara.material.dispose(); this.caraTx.dispose(); this.gorra.children.forEach((m) => m.material.dispose()); this.skeleton.dispose(); this.root.removeFromParent(); }
}
export { EXPR };
