// ─────────────────────────────────────────────────────────────
// SEÑALES: flecha en el piso, a la orilla de la pantalla, que apunta a lo que
// sigue cuando no cabe en el cuadro (sobre todo con el celular parado).
// Cada objeto avisa dónde está con `senala`; se pintan las más cercanas de cada tipo.
// También el pico que brinca sobre un jefe (o su parte) cuando AHÍ sí le duele.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

const CUANTAS = { blanco: 2, muneco: 2, gota: 1, marca: 1, foe: 2, cuida: 1 }, COLOR = { foe: '#ff4b3e', cuida: '#ffffff' }, CUIDA = new Set(['tinta', 'carrito', 'frasco']);
const _v = new THREE.Vector3(), _r = new THREE.Vector3(); let geo = null, borde = null;
function forma(k) { const s = new THREE.Shape(), P = [[-.42, -.5], [.05, -.5], [.55, 0], [.05, .5], [-.42, .5], [.02, 0]]; P.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x * k - (k - 1) * .05, y * k)); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }

class Senales {
  constructor(m) { this.m = m; this.l = []; this.f = []; this.t = -1; if (!geo) { geo = forma(1); borde = forma(1.34); geo.userData.compartida = borde.userData.compartida = true; } }
  _flecha(i) {
    if (this.f[i]) return this.f[i]; const g = new THREE.Group(), n = new THREE.Mesh(borde, new THREE.MeshBasicMaterial({ color: '#0b0b0d', depthTest: false, transparent: true, fog: false })), c = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: '#ccff00', depthTest: false, transparent: true, fog: false, toneMapped: false }));
    n.renderOrder = 60; c.renderOrder = 61; n.frustumCulled = c.frustumCulled = false; g.add(n, c); g.userData.c = c; c.onBeforeRender = () => { if (this.m.t - this.t > .25) g.visible = false; }; this.m.escena.add(g); return this.f[i] = g;
  }
  avisa(tipo, x, z) { if (this.m.t !== this.t) { this._pinta(); this.t = this.m.t; this.l.length = 0; } this.l.push({ tipo, x, z }); }
  _pinta() {
    const M = this.m, C = M.cam, L = this.l, alto = C.aspect < 1, abajo = alto ? -.36 : -.8, yo = [...M.jug.values()].find((v) => v.vivo && v.j.local)?.m.root.position, usadas = []; if (!M.plano && yo) {
      const G = {}; for (const o of L) { _v.set(o.x, .6, o.z).project(C); const fuera = _v.z > 1 || Math.abs(_v.x) > .99 || _v.y > .97 || _v.y < (alto ? -.52 : -.97); (G[o.tipo] ??= []).push({ ...o, fuera, nx: _v.x, ny: _v.y, d: Math.hypot(o.x - yo.x, o.z - yo.z) }); }
      for (const [k, A] of Object.entries(G)) { A.sort((a, b) => a.d - b.d); if ((k === 'foe' || k === 'gota') && A.some((o) => !o.fuera)) continue; for (const o of A.slice(0, CUANTAS[k] || 1)) if (o.fuera) usadas.push(o); }
    }
    usadas.forEach((o, i) => {
      // de tu muñeco hacia el objetivo, hasta topar con la orilla de la pantalla
      _v.set(yo.x, 0, yo.z).project(C); const ax = _v.x, ay = Math.max(_v.y, abajo + .05), dx = o.nx - ax, dy = o.ny - ay, tx = dx > 0 ? (.84 - ax) / dx : dx < 0 ? (-.84 - ax) / dx : 9, ty = dy > 0 ? (.70 - ay) / dy : dy < 0 ? (abajo - ay) / dy : 9, k = Math.max(0, Math.min(tx, ty, 1));
      _r.set(ax + dx * k, ay + dy * k, .5).unproject(C).sub(C.position); const s = (.06 - C.position.y) / _r.y, g = this._flecha(i), px = C.position.x + _r.x * s, pz = C.position.z + _r.z * s, q = Math.sin(M.t * 7) * .14, a = Math.atan2(o.z - pz, o.x - px); g.visible = true; g.position.set(px + Math.cos(a) * q, .06, pz + Math.sin(a) * q); g.rotation.y = -a; g.scale.setScalar(Math.max(.4, Math.min(1.1, C.position.distanceTo(g.position) * .536 * Math.min(1, C.aspect) * .08))); g.userData.c.material.color.set(COLOR[o.tipo] || '#ccff00');
    });
    for (let i = usadas.length; i < this.f.length; i++) this.f[i].visible = false;
  }
  quita() { for (const g of this.f) { g.removeFromParent(); g.children.forEach((c) => c.material.dispose()); } this.f = []; }
}
const DE = new WeakMap();
/** Envuelve un objeto del elenco para que avise dónde está mientras siga en juego. */
export function conSenal(o, mundo, tipo) {
  if (!mundo?.jug || !mundo.cam || !mundo.escena) return o; const k = CUIDA.has(tipo) ? 'cuida' : tipo; if (!CUANTAS[k]) return o; const antes = o.update.bind(o);
  o.update = (dt, s, t) => { antes(dt, s, t); if (s.hp === undefined || s.hp > 0) { let S = DE.get(mundo.escena); if (!S) DE.set(mundo.escena, S = new Senales(mundo)); if (s.alive !== false) S.avisa(k, o.root.position.x, o.root.position.z); } }; return o;
}

/** Dónde se le puede pegar a un jefe en este instante: [x, y, z, tamaño]. */
function dondeDuele(o, s) {
  if (!(s.hp > 0) || ['entra', 'fase', 'rendido'].includes(s.act)) return []; const e = o.root.scale.x || 1;
  if (s.vuln) return o.brillaVuln(s) ? [[s.x, (o.alto + .75) * e + (s.y || 0), s.z, 1]] : [];
  if (s.type === 'borrabardas' && s.act === 'atorado') return [[s.x - Math.cos(s.face) * 1.5, 2.6, s.z - Math.sin(s.face) * 1.5, 1]]; // solo por la espalda
  return (s.parts || []).filter((p) => (p.kind === 'valvula' && p.act === 'cerrada') || (p.kind === 'mini' && p.alive !== false && p.act !== 'nace')).map((p) => [p.x, p.kind === 'mini' ? 1.9 : 2.1, p.z, .62]);
}
/** Le pone a un jefe los picos neón de «dale aquí». */
export function conPico(o, mundo) {
  if (!mundo?.cam || !mundo.escena || !o.brillaVuln) return o; const F = [], antes = o.update.bind(o), quita = o.dispose.bind(o); if (!geo) { geo = forma(1); borde = forma(1.34); geo.userData.compartida = borde.userData.compartida = true; }
  const uno = (i) => { if (F[i]) return F[i]; const g = new THREE.Group(), q = new THREE.Group(), mat = (color) => new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, fog: false, toneMapped: false }), n = new THREE.Mesh(borde, mat('#0b0b0d')), c = new THREE.Mesh(geo, mat('#ccff00')); n.renderOrder = 60; c.renderOrder = 61; n.frustumCulled = c.frustumCulled = false; q.add(n, c); q.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0))); /* de cara a la cámara, apuntando abajo */ g.add(q); g.userData.k = 0; mundo.escena.add(g); return F[i] = g; };
  o.update = (dt, s, t) => {
    antes(dt, s, t); const L = mundo.plano ? [] : dondeDuele(o, s), n = Math.max(L.length, F.length);
    for (let i = 0; i < n; i++) { const g = uno(i), p = L[i], u = g.userData; u.k = p ? Math.min(1, u.k + dt * 7) : 0; g.visible = u.k > 0; if (!p) continue; const b = Math.abs(Math.sin((o.t || 0) * 5.5 + i)), d = mundo.cam.position.distanceTo(g.position.set(p[0], p[1] + b * .38 * p[3], p[2])); _v.copy(g.position).project(mundo.cam); const tope = Math.abs(_v.x) > .45 ? .64 : .8; if (_v.y > tope) { _v.y = tope - b * .04; g.position.copy(_v.unproject(mundo.cam)); } /* nunca se sale por arriba ni queda bajo los marcadores */ g.quaternion.copy(mundo.cam.quaternion); const e = Math.max(.75, d * .044) * p[3] * (1.35 - .35 * u.k) * u.k; g.scale.set(e * (1.06 - .1 * b), e * (.94 + .1 * b), e); }
  };
  o.dispose = () => { for (const g of F) { g.removeFromParent(); g.traverse((c) => c.material?.dispose()); } F.length = 0; quita(); }; return o;
}
