// ─────────────────────────────────────────────────────────────
// MUNDO: dibuja una partida a partir de `state` + eventos, sin importar si
// vienen de la simulación local o de la red. No decide nada del juego.
//
//   const m = new Mundo(canvas, { calidad: 'alta' });
//   await m.prepara();
//   m.monta({ arena, jugadores: [{ i, char, look:{playera,gorra}, color, nombre, yo, local }], semilla })
//   m.dibuja(state, eventos, dt, alfa)     // cada cuadro
//   m.desmonta()
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { entornoEstudio, compartido, vinil, vestir, sueltaTodo } from './materiales.js';
import { NIVELES_CALIDAD, calidadSugerida, Vigia } from './calidad.js';
import { Post } from './post.js';
import { Muneco, hacerGorra, EXPR } from './muneco.js';
import { Efectos, PACK_OBJ } from './fx.js';
import { Aros, Avisos, Burbujas, Estelas, Pintura } from './marcas.js';
import { Rastros } from './rastros.js';
import { Taller } from './taller.js';
import { Publico } from './publico.js';
import { Clima, eligeAmbiente, conAmbiente } from './clima.js';
import { Vivos } from './vivos.js';
import { cargaMarca, logoTinta } from './marca.js';
import { olvidaTexturas, podaTexturas } from './telas.js';
import { ESCENARIOS } from '../arenas/index.js';
import { crearEnemigo, crearJefe, crearProp } from './elenco.js';
import { EscenaCartas } from './cartas.js';
import { EscenaFut } from './cascarita.js';
import { defDe } from '../sim/cascarita.js';
import { ARENAS } from '../sim/arenas.js';
import { MODES } from '../sim/datos.js';
import { COLORES, EQUIPOS } from '../datos/crew.js';
import { CAUSA } from '../datos/textos.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt)), TAU = Math.PI * 2;
const lerpAng = (a, b, t) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * t; };
const rumbo = (a) => Math.PI / 2 - a;
export const LATAS = {
  serigrafia: { nombre: 'Serigrafía', color: '#ff2f87', txt: '¡DOBLE TINTA!' }, tatuaje: { nombre: 'Tatuaje', color: '#8f7bff', txt: '¡LÍNEA FINA!' }, tinta: { nombre: 'Tinta', color: '#2f6bff', txt: '¡CHARCO!' },
  grafiti: { nombre: 'Grafiti', color: '#ccff00', txt: '¡TAG!' }, bordado: { nombre: 'Bordado', color: '#ff9a1f', txt: '¡PUNTADA!' }, sticker: { nombre: 'Sticker', color: '#19c8ff', txt: '¡PEGADO!' },
};
export const ESC = 1.2; // los muñecos se ven un poco más grandes que su choque
const GRITOS = ['¡GORRAZO!', '¡TOMA!', '¡PUM!', '¡VUELA!', '¡ÓRALE!'];
const LUZ0 = { fondo: ['#8fb7e8', '#dfe9f5'], niebla: null, sol: { color: '#fff0dc', int: 2.6, pos: [7, 14, 6] }, cielo: { arriba: '#cfe0ff', abajo: '#8a7f78', int: .55 }, ambiente: .75, contorno: { color: '#bfdcff', k: 1 }, tono: {} };

export class Mundo {
  constructor(canvas, { calidad, alBajar } = {}) {
    this.canvas = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false }); r.toneMapping = THREE.NeutralToneMapping; r.shadowMap.type = THREE.PCFShadowMap; r.info.autoReset = false;
    this.cam = new THREE.PerspectiveCamera(30, 1, .5, 140); this.post = new Post(r); this.q = NIVELES_CALIDAD[calidad] || NIVELES_CALIDAD[calidadSugerida()];
    this.vigia = new Vigia((urge) => { if (this.calidadFija) return; const n = { alta: 'media', media: 'baja' }[this.q.id]; if (n) { this.calidad(n); alBajar?.(n); } else if (urge && (this.recorte ?? 1) > .7) { this.recorte = (this.recorte ?? 1) - .15; this.ajusta(true); this.vigia.reinicia(); /* ya en ligera y todavía a tirones: menos puntos, el marcador sigue nítido */ } }); this.t = 0; this.sacudida = 0; this.golpeCam = 0; this.crom = 0; this.gris = { v: 0, r: 0, obj: 0 }; this.margen = { arr: .82, aba: .90, lad: .92 }; this.sacudeK = 1; this.movK = 1; this.ajusta();
  }
  async prepara() { await cargaMarca(); this.entorno = entornoEstudio(this.r); return this; }
  calidad(id) { const q = NIVELES_CALIDAD[id]; if (!q || q === this.q) return; this.q = q; this.ajusta(true); if (this.luzSol) { this.luzSol.castShadow = q.sombra > 0; if (q.sombra) { this.luzSol.shadow.mapSize.set(q.sombra, q.sombra); this.luzSol.shadow.map?.dispose(); this.luzSol.shadow.map = null; } this.escena.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); } this.vigia.reinicia(); }
  ajusta(fuerza) { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr) * (this.q.id === 'baja' ? this.recorte ?? 1 : 1); if (!fuerza && w === this.w && h === this.h && d === this.d) return; this.w = w; this.h = h; this.d = d; this.r.setPixelRatio(d); this.r.setSize(w, h, false); this.r.shadowMap.enabled = this.q.sombra > 0; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.post.ajusta(Math.round(w * d), Math.round(h * d), this.q); }

  // ── Montar / desmontar ──
  monta({ arena, jugadores = [], color, opciones = {}, semilla }) {
    this.desmonta(); const def = defDe(opciones.modo, arena, jugadores), E = ESCENARIOS[arena], amb = eligeAmbiente(arena, semilla, opciones.ambiente), EL = conAmbiente(E.luz, amb), L = this.luz = { ...LUZ0, ...EL, sol: { ...LUZ0.sol, ...EL.sol }, cielo: { ...LUZ0.cielo, ...EL.cielo }, contorno: { ...LUZ0.contorno, ...EL.contorno }, tono: EL.tono || {} };
    const s = this.escena = new THREE.Scene(); this.def = def; this.arena = arena; this.op = opciones; s.environment = this.entorno; s.environmentIntensity = L.ambiente; s.background = fondo(L.fondo); if (L.niebla) s.fog = new THREE.Fog(L.niebla.color, L.niebla.cerca, L.niebla.lejos);
    compartido.contornoColor.value.set(L.contorno.color); compartido.contorno.value = L.contorno.k; compartido.rebote.value.set(L.cielo.abajo).multiplyScalar(.75);
    const sol = this.luzSol = new THREE.DirectionalLight(L.sol.color, L.sol.int); sol.position.set(...L.sol.pos); sol.castShadow = this.q.sombra > 0; sol.shadow.mapSize.set(this.q.sombra || 512, this.q.sombra || 512); sol.shadow.radius = 3.2; sol.shadow.normalBias = .03; sol.shadow.bias = -.0006; sol.shadow.intensity = L.sol.sombra ?? .85; Object.assign(sol.shadow.camera, { left: -17, right: 17, top: 13, bottom: -13, near: 1, far: 50 }); const hemi = new THREE.HemisphereLight(L.cielo.arriba, L.cielo.abajo, L.cielo.int); s.add(sol, sol.target, hemi); this.clima = new Clima({ amb, q: this.q, escena: s, luz: L, sol, hemi, def }); this.clima.alTrueno = () => this.alTrueno?.(); this.alAmbiente?.(arena, amb);
    const u = this.post.u, T = L.tono; u.bloom.value = T.bloom ?? .5; u.sat.value = T.sat ?? 1.1; u.con.value = T.contraste ?? .22; u.vin.value = T.vineta ?? .42; u.expo.value = T.expo ?? 1; u.tinte.value.set(T.tinte || '#ffffff'); u.sombra.value.set(T.sombra || '#000000'); this.r.toneMappingExposure = T.expo ?? 1;
    this.taller = new Taller({ atlas: this.q.id === 'baja' ? 1024 : 2048, escala: this.q.id === 'baja' ? .5 : 1 }); this.dec = E.construir(this.taller, def, this.q, { mundo: this, ambiente: amb }) || {}; s.add(this.taller.listo()); this.publico = new Publico({ id: arena, def, q: this.q, luz: L, lugares: this.dec.publico, lluvia: amb.lluvia }); s.add(this.publico.raiz); this.vivos = new Vivos({ id: arena, def, q: this.q, amb, escena: s }); s.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.userData?.u?.uDelMundo) m.userData.u.uDelMundo.value = 1; });
    this.fx = new Efectos(s, this.q); this.dec.fx = this.fx; this.rastros = new Rastros(s, this.q); this.fx.gotas.piso = this.fx.manchas.piso = (x, z) => this.haySuelo(x, z); this.aros = new Aros(); this.avisos = new Avisos(); this.estelas = new Estelas(); this.burbujas = new Burbujas(); s.add(this.burbujas.malla); s.add(this.aros.malla, this.avisos.malla, this.estelas.malla);
    const piso = this.taller.raiz.getObjectByName('piso'); this.colores = Array.from({ length: 8 }, (_, i) => color?.[i] || jugadores.find((j) => j.i === i)?.color || COLORES[i].css); this.pintura = piso ? new Pintura(piso, def, opciones.equipos ? EQUIPOS.map((e) => e.css) : this.colores) : null; if (this.pintura) s.add(this.pintura.malla);
    this.jug = new Map(); this.capV = new Map(); this.lataV = new Map(); this.foeV = new Map(); this.propV = new Map(); this.tagV = new Map(); this.jefeV = null; this.ult = -1; this.C = this.colores.map((c) => new THREE.Color(c)); this.blanco = new THREE.Color('#f4f4f6'); this.grisC = new THREE.Color('#8d8f96');
    for (const j of jugadores) { const m = new Muneco({ char: j.char, playera: j.look?.playera, gorra: j.look?.gorra, lod: this.q.lod, res: this.q.tela }); m.root.scale.setScalar(ESC); s.add(m.root); const et = etiqueta(opciones.solo && j.local ? 'Tú' : j.nombre || '', opciones.equipos ? EQUIPOS[j.team ?? 0].css : this.colores[j.i], j.local); if (j.local && !opciones.solo) et.scale.multiplyScalar(1.25); /* entre varios, desde el sillón, hay que encontrarse */ et.userData.s = et.scale.clone(); s.add(et); this.jug.set(j.i, { m, j, et, prev: null, vivo: true, x: 0, z: 0, polvo: 0 }); }
    this.ec = new EscenaCartas(this, opciones); this.ef = opciones.modo === 'cascarita' ? new EscenaFut(this, def, this.q) : null; this._muros(); this.c = { x: 0, z: 0, d: 34, X: 0, Z: 0, D: 30 }; this.plano = null; this.lento = 0; this.r.compile(s, this.cam); this.vigia.reinicia(); return this;
  }
  desmonta() { compartido.mundo.value.set(0, 0, 0, 0); this.gris.v = 0; if (!this.escena) return; this.alAmbiente?.(null); for (const v of this.jug.values()) { v.m.dispose(); v.et.material.map.dispose(); v.et.material.dispose(); } for (const v of [...this.foeV.values(), ...this.propV.values()]) v.o.dispose?.(); this.jefeV?.o.dispose?.(); this.ec.dispose(); this.ec = null; this.ef?.dispose(); this.ef = null; this.dec.dispose?.(); this.publico.dispose(); this.clima.dispose(); this.vivos.dispose(); this.taller.dispose(); sueltaTodo(this.escena); this.luzSol.dispose(); this.luzSol = null; this.fx.limpia(); this.rastros.dispose(); this.escena.background?.dispose?.(); this.post.u.desenf.value = 0; this.escena = null; olvidaTexturas((k) => k.endsWith(':2048')); podaTexturas(this.q.id === 'alta' ? 40 : 20); }
  /** ¿Hay dónde caiga la pintura? En la Azotea, el Museo y el Pop-up la cancha termina en el aire: afuera las manchas flotaban. */
  haySuelo(x, z) { return !this.enVacio(x, z) && (!/^(azotea|museo|popup)$/.test(this.arena) || (Math.abs(x) < this.def.w / 2 + .3 && Math.abs(z) < this.def.d / 2 + .3)); }
  enVacio(x, z) { for (const v of this.def.voids) if (Math.abs(x - v.x) < v.w / 2 && Math.abs(z - v.z) < v.d / 2) return true; return false; }
  rastroDe(i) { return this.jug.get(i)?.j.look?.rastro; }
  colorDe(i) { if (i === 99) return this.grisC; const j = this.jug.get(i); if (this.op.equipos && j) return this.eqC?.[j.j.team ?? 0] || (this.eqC = EQUIPOS.map((e) => new THREE.Color(e.css)))[j.j.team ?? 0]; return i >= 0 && i < 8 ? this.C[i] : this.grisC; }

  _muros() { // cortinas metálicas de la muerte súbita
    const D = this.def.d + .6, cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#141417'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#ccff00'; for (let i = -2; i < 5; i++) { x.beginPath(); x.moveTo(i * 85, 0); x.lineTo(i * 85 + 42, 0); x.lineTo(i * 85 + 298, 256); x.lineTo(i * 85 + 256, 256); x.fill(); } const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.4, 5);
    this.muros = [-1, 1].map((s) => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(14, 1.7, D), vestir(new THREE.MeshStandardMaterial({ color: '#1b1b20', roughness: .5 }), { tinte: false })), b = new THREE.Mesh(new THREE.PlaneGeometry(1.6, D).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: .5 })), e = new THREE.Mesh(new THREE.BoxGeometry(.09, .16, D), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3b24').multiplyScalar(2.6) })); a.position.set(s * 7, .85, 0); b.position.set(s * .82, 1.706, 0); e.position.set(s * .02, 1.63, 0); a.castShadow = true; a.receiveShadow = b.receiveShadow = true; g.add(a, b, e); g.visible = false; g.userData.luz = e.material; this.escena.add(g); return g; });
  }

  // ── Cámara ──
  /** Encuadre exacto: la distancia mínima a la que caben todos los puntos. */
  _encuadre(pts, X, Z) { const f = THREE.MathUtils.degToRad(this.cam.fov / 2), tv = Math.tan(f), th = tv * this.cam.aspect, p = this.incl ?? .82, sp = Math.sin(p), cp = Math.cos(p); let D = 0; for (const [x, z, y = 0] of pts) { const rx = x - X, rz = z - Z, b = y * sp + rz * cp, u = y * cp - rz * sp; D = Math.max(D, Math.abs(rx) / (th * this.margen.lad) + b, (u > 0 ? u / (tv * this.margen.arr) : -u / (tv * this.margen.aba)) + b); } return D; }
  /** Distancia a la que se ve la arena completa. */
  entera() { const W = this.def.w / 2, H = this.def.d / 2; return this._encuadre([[-W, -H], [W, -H], [-W, H], [W, H]], 0, 0); }
  /** Ganó pegado a la pared: se le ve de lado, no media pantalla de vacío. */
  _sinVacio(x, d) { const o = Math.max(0, this.def.w / 2 - d * Math.tan(this.cam.fov * Math.PI / 360) * this.cam.aspect * .45); return clamp(x, -o, o); }
  /** Festejo: hacia dónde girar la toma para que ningún mueble tape a quien está en (x, z). De frente, salvo que estorbe algo; mejor hacia el centro que hacia la pared. */
  despeja(x, z, d, incl, g0, mas = []) {
    const X = this._sinVacio(x, d), r = Math.cos(incl) * d, cy = .7 + Math.sin(incl) * d, s = -Math.sign(x) || 1, cosas = [...this.def.obstacles, ...mas]; let mejor = g0, m = 1e9;
    [g0, .45 * s, -.45 * s, .8 * s, -.8 * s, 1.1 * s].forEach((g, i) => {
      const cx = X + Math.sin(g) * r, cz = z + Math.cos(g) * r; let c = i * .35 + (Math.abs(cx) > this.def.w / 2 + 1 ? 1.5 : 0);
      for (const y of [.8, 1.5]) for (const l of [-.4, 0, .4]) {
        const px = x + Math.cos(g) * l, pz = z - Math.sin(g) * l, D = [cx - px, cy - y, cz - pz];
        if (cosas.some((o) => { let a = 0, b = 1; const h = (o.h || 1) + (o.kind === 'pedestal' ? .7 : o.kind === 'aguja' ? .5 : .2), m = o.kind === 'aguja' ? .35 : 0; /* la pieza del museo va encima; la máquina del estudio es más ancha arriba */ [[px, D[0], o.x - o.w / 2 - m, o.x + o.w / 2 + m], [y, D[1], 0, h], [pz, D[2], o.z - o.d / 2 - m, o.z + o.d / 2 + m]].forEach(([p, v, lo, hi]) => { if (Math.abs(v) < 1e-6) { if (p < lo || p > hi) a = 2; return; } const t = (lo - p) / v, u = (hi - p) / v; a = Math.max(a, Math.min(t, u)); b = Math.min(b, Math.max(t, u)); }); return a < b; })) c++;
      }
      if (c < m - 1e-6) { m = c; mejor = g; }
    }); return mejor;
  }
  _camara(S, dt) {
    const C = this.c, W = this.def.w / 2, H = this.def.d / 2, P = []; const mete = (x, z, r) => { P.push([x - r, z - r * .8, 0], [x + r, z - r * .8, 0], [x - r, z + r * .8, 0], [x + r, z + r * .8, 0], [x, z, 2.1]); }; const todo = [[-W, -H], [W, -H], [-W, H], [W, H]];
    let pl = this.plano; if (pl && pl.hasta && this.t > pl.hasta) pl = this.plano = null;
    if (pl) { const q = pl.sigue != null && S.players[pl.sigue]; if (q && q.alive && !q.benched) { pl.x = pl.junto ? q.x : this._sinVacio(q.x, pl.d); pl.z = q.z; } C.X = pl.x; C.Z = pl.z; C.D = pl.d; }
    else {
      const loc = [...this.jug.values()].filter((v) => v.vivo && v.j.local), viv = S.players.filter((p) => p.alive && !p.benched), angosto = this.cam.aspect < 1.25; const orilla = this.ec.mios(S), cuida = angosto && !loc.length && orilla.length > 0; for (const p of cuida ? orilla : angosto && loc.length ? loc.map((v) => S.players[v.j.i]) : viv) mete(p.x, p.z, angosto ? (S.ball ? 7.6 : 6) : 3.2); if (!angosto) for (const b of orilla) mete(b.x, b.z, 1.8); if (S.boss && S.boss.hp > 0) { mete(S.boss.x, S.boss.z, 3); P.push([S.boss.x, S.boss.z, 4.4]); /* que no le corte la cabeza */ } if (S.gold) mete(S.gold.x, S.gold.z, 1.5); if (S.ball && !angosto) mete(S.ball.x, S.ball.z, 2.4); const cerca = !angosto && this.h > 500 && loc.length ? 9 : 0; for (const f of S.foes) if (f.alive && (S.foes.length < 4 || cerca && loc.some((v) => Math.hypot(f.x - v.x, f.z - v.z) < cerca))) mete(f.x, f.z, 2); /* en pantalla grande, a quien ya te anda cerca no se le corta en la orilla */ const metas = /tutorial|blancos/.test(S.objective?.type) ? [...S.props.filter((p) => p.type === 'marca' || p.hp > 0), ...S.cans, ...S.foes.filter((f) => f.alive)] : []; /* en la práctica y en el tiro al blanco, lo que buscas siempre está a la vista */ if (!angosto) for (const q of [...metas, ...S.props.filter((p) => /tinta|carrito/.test(p.type) && p.hp > 0)]) mete(q.x, q.z, 1.7); if (P.length < 6 && !P.length) P.push(...todo);
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } let X = (x0 + x1) / 2, Z = (z0 + z1) / 2; const fichaT = S.objective?.type === 'tutorial' && !angosto && this.h > 500; this.margen.aba = fichaT ? .58 : .90; if (fichaT) Z += 1.5; /* la ficha de Osote ocupa la parte de abajo: lo que hay que ver va arriba de ella */ const full = this._encuadre(todo, 0, 0); if ((S.phase === 'intro' || S.phase === 'countdown' || S.phase === 'carta') && !(angosto && loc.length)) { X = 0; Z = 0; }
      let D = Math.max(this.minD ?? 17.5, Math.min(orilla.length ? full * 1.1 : full, this._encuadre(P, X, Z))); if ((S.phase === 'intro' || S.phase === 'countdown') && !angosto) D = full * .985; else if (!angosto && S.phase === 'play' && (S.gold || S.paint) && [...this.jug.values()].filter((q) => q.j.local).length > 1) D = Math.max(D, full * .84); /* aquí se reaparece a cada rato: que nadie vuelva fuera de cuadro */ if (angosto) { D = Math.min(D, S.ball ? 52 : 46); /* en la Cascarita, un poco más lejos: que el balón quepa contigo */ if (loc.length === 1 && (S.phase === 'play' || S.ball)) { /* celular parado: se asoma hacia el rival más cercano */ const y = S.players[loc[0].j.i]; let c = null, m = 12; if (S.ball) c = S.ball; /* en la Cascarita, hacia el balón */ else if (S.boss && S.boss.hp > 0) c = S.boss; /* al jefe no se le pierde de vista */ else if (metas.length) c = metas.reduce((a, b) => (Math.hypot(b.x - y.x, b.z - y.z) < Math.hypot(a.x - y.x, a.z - y.z) ? b : a)); else for (const p of viv) if (p.team !== y.team) { const d = Math.hypot(p.x - y.x, p.z - y.z); if (d < m) { m = d; c = p; } } if (c) X += metas.length || c === S.boss ? clamp((c.x - y.x) * .5, -4, 4) : S.ball ? clamp((c.x - y.x) * .55, -4.4, 4.4) : clamp((c.x - y.x) * .4, -2.6, 2.6); } } const k = clamp((D - 17.5) / Math.max(1, full - 17.5), 0, 1), lx = W * (1 - k) * .62, lz = H * (1 - k) * .5; C.X = angosto ? clamp(X, -W + (cuida ? 3.4 : 4.6), W - (cuida ? 3.4 : 4.6)) : clamp(X, -lx, lx); C.Z = clamp(Z, -lz, lz + (fichaT ? 3 : 0)) + .25; C.D = D; C.lejos = false; if (angosto && loc.length === 1) { const y = S.players[loc[0].j.i], m = Math.max(1, D * Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)) * this.cam.aspect * .92 - 1.5); C.X = clamp(C.X, y.x - m, y.x + m); C.lejos = Math.abs(C.x - y.x) > m; } /* por más que se asome, tú nunca sales de cuadro; si corres hacia la orilla, te alcanza */
      if (this.pulgares && !angosto && loc.length === 1 && (S.phase === 'play' || S.phase === 'countdown')) this._destapa(C, S.players[loc[0].j.i], x0);
    }
    if (pl?.duro) { C.x = pl.x; C.z = pl.z; C.d = pl.d; C.p = pl.incl; C.g = pl.giro; } // la jugada manda la cámara cuadro por cuadro
    const N = this.escena.fog; if (N) { const e = Math.max(0, C.d - 34); N.near = this.luz.niebla.cerca + e; N.far = this.luz.niebla.lejos + e * 1.3; } const v = pl ? pl.v ?? 4 : S?.phase === 'countdown' || C.lejos ? 7 : 2.4; /* al empezar la ronda te encuentra rápido: la cuenta dura poco */ C.x = damp(C.x, C.X, v, dt); C.z = damp(C.z, C.Z, v, dt); C.d = damp(C.d, C.D, C.D > C.d ? v * 1.35 : v * .7, dt);
    const p = pl?.incl ?? this.incl ?? .82; C.p = damp(C.p ?? p, p, pl?.vg ?? 3, dt); C.g = damp(C.g ?? 0, pl?.giro ?? 0, pl?.vg ?? 2, dt); this.golpeCam = damp(this.golpeCam, 0, 7, dt); this.sacudida = Math.max(0, this.sacudida - dt * 1.7); const q = this.sacudida * this.sacudida * this.sacudeK, d = C.d * (1 - this.golpeCam * .05 * this.movK), t = this.t;
    const sx = Math.sin(t * 71) * q * .7 + Math.sin(t * 113) * q * .3, sy = Math.sin(t * 89 + 2) * q * .6, y0 = pl?.y ?? 0; this.cam.position.set(C.x + Math.sin(C.g) * Math.cos(C.p) * d + sx * .5, y0 + Math.sin(C.p) * d + sy * .4, C.z + Math.cos(C.g) * Math.cos(C.p) * d); this.cam.lookAt(C.x + sx, y0 + sy, C.z); this.cam.rotation.z += Math.sin(t * 61) * q * .012; this.cam.updateMatrixWorld();
  }
  /** Celular acostado: si te metes a la esquina de los botones, la cámara se corre para sacarte de abajo (sin perder a quien esté del otro lado). */
  _destapa(C, y, x0) { const tv = Math.tan(THREE.MathUtils.degToRad(this.cam.fov / 2)), hx = C.D * tv * this.cam.aspect, hz = C.D * tv / Math.sin(this.incl ?? .82), ex = y.x - C.X - hx * .42, ez = y.z - C.Z - hz * .02; if (ex <= 0 || ez <= 0) return; const k = Math.min(1, ez / 1.6); C.X += k * Math.min(ex, Math.max(0, x0 - (C.X - hx * .97))); C.Z += k * Math.min(ez, hz * .3); }
  aPantalla(x, y, z, out = {}) { const v = _v.set(x, y, z).project(this.cam); out.x = (v.x * .5 + .5) * this.w; out.y = (-v.y * .5 + .5) * this.h; out.atras = v.z > 1; return out; }
  sacude(k) { this.sacudida = Math.min(1, Math.max(this.sacudida, 0) + k); }
  /** Toma especial: { x, z, d, incl, giro, y, dur, v } */
  toma(o) { this.plano = o ? { incl: .55, giro: 0, y: .8, v: 4, ...o, hasta: o.dur ? this.t + o.dur : 0 } : null; }
  /** 1 = sin color, 0 = a todo color. con {centro:[x,z]} el color regresa como mancha que crece. */
destiñe(v, { centro, dur = 1.6 } = {}) { const g = this.gris; g.c = centro || g.c || [0, 0]; if (v > 0) { g.v = v; g.r = g.R = 0; g.anim = 0; } else if (g.v > 0) { g.anim = dur; g.t = 0; g.r0 = g.r; } }
  /** Historia: el color regresa por partes. k = 0…1 de lo que ya se logró. */
  avance(k) { const g = this.gris; if (g.v > 0 && !g.anim) g.R = Math.min(1, k) * Math.hypot(this.def.w, this.def.d) * .42; }

  // ── Cuadro ──
  dibuja(S, evs, dt, alfa = 1) {
    this.ajusta(); this.t += dt; const nuevo = S.tick !== this.ult; if (S.round !== this.ronda) { this.ronda = S.round; this._ronda(S); }
    if (nuevo) { this.ult = S.tick; } this._jugadores(S, dt, alfa, nuevo); for (const e of evs) this._evento(e, S); this._gorras(S, dt, alfa, nuevo); this._cosas(S, dt, alfa, nuevo); this.ec.cuadro(S, dt); this.ef?.cuadro(S, dt, alfa, nuevo); this._marcas(S, dt);
    this.dec.update?.(dt, this.t, S, evs); this.publico.update(dt, this.t, S, evs); this.clima.update(dt, this.movK); this.vivos.update(dt, S, evs, this.fx); this.pintura?.update(S.paint); this.estelas.update(dt); this._camara(S, dt); this.rastros.update(dt, this.cam); this.fx.letreros.cajas = [this.techo, this.listaG].filter(Boolean).map((c) => ({ y: 1 - 2 * c.y / this.h, x0: 2 * c.x0 / this.w - 1, x1: 2 * c.x1 / this.w - 1 })); this.fx.update(dt, this.cam); /* después de la cámara: los letreros se acomodan a lo que se ve en este cuadro */ this._nombres(dt); this._post(dt);
    this.ec.antesDeDibujar(); this.r.info.reset(); this.post.dibuja(this.escena, this.cam); { const a = performance.now(); this.vigia.cuadro(Math.min(100, a - (this.tVig || a))); this.tVig = a; } /* con el reloj de verdad: dt viene estirado o encogido por la cámara lenta y el ×2 */
  }
  _post(dt) { const u = this.post.u, g = this.gris; this.crom = damp(this.crom, 0, 9, dt); u.crom.value = this.crom * this.movK * this.sacudeK; const M = compartido.mundo.value; if (g.v > 0) { if (g.anim) { g.t += dt; const k = Math.min(1, g.t / g.anim); g.r = (g.r0 || 0) + k * k * 46; if (k >= 1) { g.v = 0; g.anim = 0; g.r = 0; } } else g.r = damp(g.r, g.R || 0, 2.2, dt); } M.set(g.c?.[0] || 0, g.c?.[1] || 0, g.r, g.v); u.gris.value = g.v * .16 * (g.anim ? 1 - g.t / g.anim : 1); u.grisR.value = 0; }
  _ronda(S) { this.fx.limpia(); this.rastros.limpia(); this.estelas.limpia(); for (const v of this.jug.values()) { const p = S.players[v.j.i]; if (!p) continue; v.m.revive(); v.vivo = true; v.prendido = false; v.prev = null; v.bur = null; v.x = p.x; v.z = p.z; v.m.yaw = rumbo(p.face); v.m.hacer(null); } for (const v of this.capV.values()) v.g.removeFromParent(); this.capV.clear(); this.ec.ronda(); this.ef?.ronda(); this.dec.ronda?.(S); this.publico.ronda(); }

  _jugadores(S, dt, alfa, nuevo) {
    const jugando = S.phase === 'play', fin = S.phase === 'roundEnd' || S.phase === 'carta' || S.phase === 'matchEnd';
    this.burbujas.empieza(dt); for (const v of this.jug.values()) {
      const p = S.players[v.j.i], m = v.m; if (!p) { m.root.visible = v.et.visible = false; continue; } if (nuevo) { v.prev = v.cur || null; v.cur = { x: p.x, z: p.z, f: p.face }; if (v.prev && Math.hypot(v.prev.x - p.x, v.prev.z - p.z) > 2.2) v.prev = v.cur; } const a = v.prev || v.cur, b = v.cur; v.x = lerp(a.x, b.x, alfa); v.z = lerp(a.z, b.z, alfa); let f = lerpAng(a.f, b.f, alfa); if (fin && p.alive) f = Math.PI / 2 - (this.plano && !this.plano.duro ? this.plano.giro : 0); // quien queda en pie festeja de frente a la cámara, también si la toma es de lado
      if (p.benched) { m.root.visible = v.et.visible = false; continue; } if (p.alive && !v.vivo) { m.revive(); v.vivo = true; this.fx.humo(p.x, .4, p.z, 8, '#fff', .6); this.fx.onda(p.x, p.z, this.colorDe(v.j.i), 1.6); }
      if (!p.alive && v.vivo) { v.vivo = false; if (!m.muerto) m.desarma(0, 0, .7); }
      if (!m.muerto) { m.root.position.set(v.x, 0, v.z); m.root.visible = true; } this._burbuja(v, jugando && p.alive ? p.invuln : 0, dt); const oro = S.gold && S.gold.holder === v.j.i;
      const e = { vx: p.vx, vz: p.vz, rumbo: rumbo(p.charging ? p.aim : f), carga: p.charge, cargando: p.charging && p.hasCap, dash: p.dash > 0, aturdido: p.stun > 0, tieneGorra: p.hasCap && !oro, miedo: S.hot && S.hot.holder === v.j.i }; if (fin && p.alive && !m.emote) { const gan = S.result ? S.result.order?.[0] === v.j.i || S.result.team === p.team && S.result.team >= 0 : S.ball?.st === 'gol' ? p.team === S.ball.gol : true; m.hacer(gan ? ['victoria', 'baile'][v.j.i % 2] : 'triste'); } else if (jugando && m.emote && !m.emoteDur) m.hacer(null); if (S.phase === 'intro' && !m.emote) m.hacer('saludo', 1.4);
      m.update(dt, e); m.destello(p.stun > 0 ? .12 + .1 * Math.sin(this.t * 30) : 0, '#ffffff');
      if (p.alive && p.dash > 0) { v.polvo -= dt; if (v.polvo <= 0) { v.polvo = .028; this.fx.polvo(v.x, v.z, p.vx * .1, p.vz * .1, 2); } } else if (Math.hypot(p.vx, p.vz) > 4.5 && jugando) { v.polvo -= dt; if (v.polvo <= 0) { v.polvo = .16; this.fx.polvo(v.x, v.z, p.vx * .08, p.vz * .08, 1); } }
      this._extras(v, p, oro, S, dt); v.et.visible = p.alive && m.root.visible && S.phase !== 'matchEnd' && !this.sinNombres && !this.callado && this.plano?.sigue == null; /* en la plática y en el acercamiento a quien ganó o metió gol, los letreros estorban: el tuyo le caía en la cara */ v.et.position.set(v.x, 2.28 * ESC, v.z); if (v.j.local) this._aquiEstoy(v, S, dt); else v.et.scale.copy(v.et.userData.s); this._bajoTecho(v);
    } this.burbujas.termina();
  }
  /** Antes de cada ronda todos cambian de lugar: tu letrero sale grande y brinca hasta que empieza. */
  _aquiEstoy(v, S, dt) { const antes = S.phase === 'intro' || S.phase === 'countdown'; v.grande = damp(v.grande ?? 1, antes ? 1 : 0, antes ? 12 : 5, dt); const k = v.grande, s = v.et.userData.s; v.et.scale.set(s.x * (1 + k * .9), s.y * (1 + k * .9), 1); if (k < .01) return; const libre = clamp((.74 - _v.copy(v.et.position).project(this.cam).y) * 4, 0, 1); /* arriba está el marcador: ahí brinca menos */ v.et.position.y += k * libre * (.25 + Math.abs(Math.sin(this.t * 5.2)) * .5 * this.movK); }
  /** El marcador tapa la parte de arriba (`techo`, en pixeles, lo mide el HUD): el letrero que caiga debajo baja lo justo para leerse. Y con la cámara encima, ninguno crece de más. */
  _bajoTecho(v) { const T = this.techo; if (!v.et.visible) return; const p = v.et.position; let h = v.et.scale.y, a = this.aPantalla(p.x, p.y + h, p.z, _a), b = this.aPantalla(p.x, p.y, p.z, _b), u = (b.y - a.y) / h, x = this.h * .064 / (h * u); if (u > 1 && x < 1) { v.et.scale.multiplyScalar(x); h *= x; a = this.aPantalla(p.x, p.y + h, p.z, _a); } const m = v.et.scale.x * u / 2; if (u > 1 && a.x > 0 && a.x < this.w) { const f = Math.max(0, m + 6 - a.x) - Math.max(0, a.x + m + 6 - this.w); if (f) { p.x += clamp(f / u, -1.6, 1.6); a.x += f; } } /* en la orilla de la pantalla se recorre para leerse completo */ if (T && a.y < T.y && u > 1 && a.x + m > T.x0 && a.x - m < T.x1) p.y -= Math.min(1.6, (T.y - a.y) / u); }
  /** Si un letrero cae encima de un nombre, el nombre se quita un momento: medio nombre asomado no se lee. «TÚ» se queda, que es para encontrarte. */
  _nombres(dt) { for (const v of this.jug.values()) { if (v.j.local || !v.et.visible) continue; const e = v.et, p = e.position, a = this.aPantalla(p.x, p.y + e.scale.y, p.z, _a), b = this.aPantalla(p.x, p.y, p.z, _b), h = (b.y - a.y) / 2, l = h * e.scale.x / e.scale.y; e.material.opacity = damp(e.material.opacity, this.fx.letreros.tapa(b.x / this.w * 2 - 1, 1 - (a.y + b.y) / this.h, l / this.w * 2, h / this.h * 2) ? 0 : 1, 20, dt); } }
  /** Cosas que lleva encima: escudo, lata lista, sticker, gorra dorada, bomba. */
  /** Protección a la vista: nace de un brinquito, tiembla en el último medio segundo y truena en gotitas. */
  _burbuja(v, q, dt) {
    const B = v.bur ??= { k: 0, on: false, tr: 0 }; if (q > 0 !== B.on) { B.on = q > 0; if (!B.on && B.k > .4) { B.tr = .16; const c = this.colorDe(v.j.i); this.fx.chispas(v.x, 1.05, v.z, 9, c, 6); this.fx.onda(v.x, v.z, c, 1.5, .26); this.alPlop?.(v.x, v.z, v.j.local); } else if (B.on) B.k = 0; }
    if (B.on) B.k = Math.min(1, B.k + dt * 6); const r = 1.06 * ESC, y = .86 * ESC; if (B.on) { const s = B.k * (1 + .25 * Math.sin(B.k * Math.PI)), fin = q < .5 ? Math.sin(this.t * 38) * .035 : 0; this.burbujas.pon(v.x, y, v.z, r * (s + fin), this.colorDe(v.j.i), 1); } else if (B.tr > 0) { B.tr -= dt; const f = clamp(B.tr / .16, 0, 1); this.burbujas.pon(v.x, y, v.z, r * (1.28 - .28 * f), this.colorDe(v.j.i), f * .8); }
  }
  _extras(v, p, oro, S, dt) {
    if (v.burlaT > 0) { v.burlaT -= dt; v.brincoT = (v.brincoT || 0) - dt; if (v.brincoT <= 0) { v.brincoT = .28; v.m.sacude(7); this.fx.polvo(v.x, v.z, 0, 0, 2); } }
    if (v.prendido && p.alive && !p.benched) { // lo que ganó con la burla, a la vista de todos: la gorra encendida y chispas que suben
      const k = .42 + .22 * Math.sin(this.t * 11); for (const o of v.m.gorra.children) { const u = o.material?.userData.u; if (u?.uFlash) { u.uFlash.value = k; u.uFlashColor.value.set('#ccff00'); } }
      if ((v.chT = (v.chT || 0) - dt) <= 0) { v.chT = .06; const a = Math.random() * 6.28; this.fx.part.pon({ tipo: 2, x: v.x + Math.cos(a) * .42, y: 1.5 + Math.random() * .3, z: v.z + Math.sin(a) * .42, vx: Math.cos(a) * .5, vy: 2.6, vz: Math.sin(a) * .5, s0: .2, s1: .04, vida: .42, color: '#ccff00', ad: .9 }); }
    }
    if (v.vuelo > 0) { v.vuelo -= dt; const c = S.caps.find((q) => q.owner === v.j.i && q.st === 'out'); if (c) this.fx.part.pon({ tipo: 5, x: c.x, y: .8, z: c.z, s0: .75, s1: .1, vida: .26, color: '#ccff00', ad: .7 }); }
    const viv = p.alive, g = v.m.root; const pone = (k, si, crea, up) => { let o = v[k]; if (si && !o) { o = v[k] = crea(); g.add(o); } if (o) { o.visible = si; if (si) up?.(o); } };
    pone('esc', viv && p.shield, () => { const o = new THREE.Mesh(_aroEsc, new THREE.MeshStandardMaterial({ color: '#ffb84a', roughness: .35, emissive: '#ff9a1f', emissiveIntensity: .8 })); const b = new THREE.Mesh(_bolaEsc, new THREE.MeshBasicMaterial({ color: '#ffb44a', transparent: true, opacity: .13, depthWrite: false })); const w = new THREE.Group(); w.add(o, b); w.position.y = .85; return w; }, (o) => { o.children[0].rotation.set(Math.PI / 2 + Math.sin(this.t * 2) * .35, this.t * 1.6, 0); });
    const pw = viv && p.power && LATAS[p.power]; pone('lat', !!pw, () => lata(p.power, .62), (o) => { if (o.userData.tipo !== p.power) { o.removeFromParent(); v.lat = null; return; } o.position.set(Math.cos(this.t * 2.6) * .85, .75 + Math.sin(this.t * 4) * .08, Math.sin(this.t * 2.6) * .85); o.rotation.y = this.t * 3; });
    pone('dor', viv && oro, () => { const o = hacerGorra('dorada', { lod: this.q.lod }); const w = new THREE.Group(); w.add(o); return w; }, (o) => { if (!o.userData.en) { v.m.socket.add(o); o.userData.en = 1; } if (Math.random() < dt * 9) this.fx.brillos(v.x, 1.7, v.z, 1, '#ffd34d', .6); });
    const hot = viv && S.hot && S.hot.holder === v.j.i; pone('bom', !!hot, () => bomba(), (o) => { const k = S.hot.t / S.hot.max, f = lerp(16, 4, k), q = 1 + Math.max(0, Math.sin(this.t * f)) * .16; o.position.y = 1.75; o.scale.setScalar(q * .95); if (Math.random() < dt * 40) this.fx.part.pon({ tipo: 2, x: v.x + .15, y: 2.5, z: v.z, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 2, vz: (Math.random() - .5) * 3, s0: .3, s1: .05, vida: .25, color: '#ffc04a', sigue: 1, ad: 1, brillo: 2.4 }); });
    pone('stk', viv && p.marked && !this.sinNombres, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconoLata('sticker'), depthTest: false, transparent: true })); s.scale.setScalar(.62); s.renderOrder = 12; return s; }, (o) => { o.position.y = 2.05 + Math.sin(this.t * 6) * .05; });
  }

  _gorras(S, dt, alfa, nuevo) {
    const vis = new Set(); for (const c of S.caps) {
      vis.add(c.id); let v = this.capV.get(c.id); if (!v) { const J = this.jug.get(c.owner), id = c.ghost ? { id: `copia${c.owner}`, tela: '#19c8ff', bajo: '#ff2f87', visera: '#ff2f87', puff: '#fff' } : J ? J.m.gorraId : 'generik'; v = { g: hacerGorra(id, { lod: this.q.lod ? 1 : 0 }), gira: Math.random() * 6, rebote: 0 }; v.g.scale.setScalar(c.ghost ? .78 : .92); this.escena.add(v.g); this.capV.set(c.id, v); v.cur = { x: c.x, y: c.y, z: c.z }; }
      if (nuevo) { v.prev = v.cur; v.cur = { x: c.x, y: c.y, z: c.z }; if (Math.hypot(v.prev.x - c.x, v.prev.z - c.z) > 3) v.prev = v.cur; } const a = v.prev || v.cur, x = lerp(a.x, v.cur.x, alfa), z = lerp(a.z, v.cur.z, alfa), piso = c.st === 'ground', col = this.colorDe(c.owner), pw = c.power && LATAS[c.power]; v.piso = damp(v.piso ?? (piso ? 1 : 0), piso ? 1 : 0, 12, dt);
      const y = lerp(Math.max(.55, c.y ?? .7), .13, v.piso); v.gira += dt * (piso ? 0 : 19) * (c.st === 'deflect' ? 1.5 : 1); v.g.position.set(x, y, z); const sp = Math.hypot(c.vx, c.vz) || 1; v.g.rotation.set(piso ? 0 : c.vz / sp * .22, v.gira, piso ? .0 : -c.vx / sp * .22, 'ZXY');
      if (!piso) { const cc = pw ? (pw.c ??= new THREE.Color(pw.color)) : col; this.estelas.punto(c.id, x, y + .08, z, cc, c.ghost ? .22 : pw ? .42 : .32); if (!pw && !c.ghost) this.rastros.vuela(v.ras ??= {}, this.rastroDe(c.owner), x, y, z, col); /* con técnica manda el efecto de la lata: ahí hay que ver qué trae */ if (pw && Math.random() < dt * 40) this.fx.gotas.suelta(x, y, z, (Math.random() - .5) * 2, 1 + Math.random(), (Math.random() - .5) * 2, .05, pw.color, 0); }
    }
    for (const [id, v] of this.capV) if (!vis.has(id)) { v.g.removeFromParent(); v.g.children.forEach((m) => m.material.dispose()); this.capV.delete(id); }
  }

  _cosas(S, dt, alfa, nuevo) {
    const t = this.t; // latas
    const L = new Set(); for (const c of S.cans) { L.add(c.id); let v = this.lataV.get(c.id); if (!v) { v = lata(c.type, 1.25, true); v.userData.t = 0; this.escena.add(v); this.lataV.set(c.id, v); } v.userData.t += dt; const k = Math.min(1, v.userData.t / .5), y = (1 - k) * (1 - k) * 6; v.position.set(c.x, y + .22 + Math.sin(t * 2.6 + c.id) * .07, c.z); v.rotation.y = t * 1.8; /* se acabó la ronda: las latas ya no sirven y tapaban a quien festeja */ const q = v.userData.k = damp(v.userData.k ?? 1, S.phase === 'roundEnd' || S.phase === 'matchEnd' ? 0 : 1, 9, dt); v.visible = q > .03; v.scale.setScalar(Math.max(.03, q)); } for (const [id, v] of this.lataV) if (!L.has(id)) { v.removeFromParent(); this.lataV.delete(id); }
    // caja DROP
    if (S.drop) { if (!this.cajaV) { this.cajaV = cajaDrop(); this.escena.add(this.cajaV); } const k = clamp(S.drop.t / 1.5, 0, 1); this.cajaV.visible = true; this.cajaV.position.set(S.drop.x, .02 + k * k * 15, S.drop.z); this.cajaV.rotation.set(k * .5, k * 5, k * .3); } else if (this.cajaV) this.cajaV.visible = false;
    // gorra dorada en el piso
    if (S.gold && S.gold.holder < 0) { if (!this.oroV) { this.oroV = new THREE.Group(); const g = hacerGorra('dorada', { lod: this.q.lod }); g.position.y = .75; this.oroV.add(g); const h = new THREE.Mesh(new THREE.CylinderGeometry(.55, .9, 7, 24, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; void main(){ gl_FragColor = vec4(vec3(1., .78, .25) * .55 * pow(1. - u.y, 2.2), 1.); }' })); h.position.y = 3.5; this.oroV.add(h); this.escena.add(this.oroV); } this.oroV.visible = true; this.oroV.position.set(S.gold.x, 0, S.gold.z); this.oroV.children[0].rotation.y = t * 1.6; this.oroV.children[0].position.y = .8 + Math.sin(t * 2.4) * .1; if (Math.random() < dt * 14) this.fx.brillos(S.gold.x, 1.1, S.gold.z, 1, '#ffd34d', .8); } else if (this.oroV) this.oroV.visible = false;
    // charcos
    const P = new Set(); for (const p of S.puddles) { const id = `ch${p.id}`; P.add(id); if (!this.fx.manchas.mueve(id, p.x, p.z, p.r * .92)) this.fx.manchas.pon(p.x, p.z, p.r * .92, p.kind === 'coffee' ? '#4a2614' : this.colorDe(p.owner), { id, crece: .45 }); } for (const id of this.chV || []) if (!P.has(id)) this.fx.manchas.quita(id); this.chV = P;
    // muros de grafiti
    const G = new Set(); for (const w of S.tags) { G.add(w.id); let v = this.tagV.get(w.id); if (!v) { v = muroTag(w.len, this.colorDe(w.owner)); v.position.set(w.x, 0, w.z); v.rotation.y = -w.ang; v.userData.t = 0; this.escena.add(v); this.tagV.set(w.id, v); } v.userData.t += dt; const a = Math.min(1, v.userData.t / .22); v.scale.y = Math.max(.02, 1 + 2.7 * (a - 1) ** 3 + 1.7 * (a - 1) ** 2) * (w.t < .3 ? w.t / .3 : 1); } for (const [id, v] of this.tagV) if (!G.has(id)) { v.removeFromParent(); this.tagV.delete(id); }
    // muerte súbita
    const W = S.walls; this.muros.forEach((m, k) => { m.visible = S.sudden > 0; if (!m.visible) return; const lim = k ? W.x1 : W.x0, of = S.sudden === 1 ? .55 : .02; m.position.x = lim + (k ? of : -of); m.userData.luz.color.setRGB(3.2, .5 + .4 * Math.sin(t * 9), .25).multiplyScalar(S.sudden === 1 ? .5 + .5 * Math.max(0, Math.sin(t * 12)) : 1); });
    // elenco de la historia
    const mira = (M, l, crea) => { const V = new Set(); for (const s of l) { V.add(s.id); let v = M.get(s.id); if (!v) { if (s.alive === false) continue; v = { o: crea(s), cur: { x: s.x, z: s.z } }; this.escena.add(v.o.root); M.set(s.id, v); } if (nuevo) { v.prev = v.cur; v.cur = { x: s.x, z: s.z }; if (Math.hypot(v.prev.x - s.x, v.prev.z - s.z) > 3) v.prev = v.cur; } const a = v.prev || v.cur; v.o.root.position.x = lerp(a.x, v.cur.x, alfa); v.o.root.position.z = lerp(a.z, v.cur.z, alfa); v.o.update(dt, s, t); } for (const [id, v] of M) if (!V.has(id)) { if (v.o.fuera && !v.o.fuera(dt)) continue; v.o.dispose(); M.delete(id); } };
    mira(this.foeV, S.foes || [], (s) => crearEnemigo(s.type, { mundo: this, s })); mira(this.propV, S.props || [], (s) => crearProp(s.type, { mundo: this, s }));
    if (S.boss) { if (!this.jefeV || this.jefeV.tipo !== S.boss.type) { this.jefeV?.o.dispose(); this.jefeV = { tipo: S.boss.type, o: crearJefe(S.boss.type, { mundo: this, s: S.boss }), cur: { x: S.boss.x, z: S.boss.z } }; this.escena.add(this.jefeV.o.root); } const v = this.jefeV, b = S.boss; if (nuevo) { v.prev = v.cur; v.cur = { x: b.x, z: b.z }; if (Math.hypot(v.prev.x - b.x, v.prev.z - b.z) > 3) v.prev = v.cur; } v.o.root.position.x = lerp((v.prev || v.cur).x, v.cur.x, alfa); v.o.root.position.z = lerp((v.prev || v.cur).z, v.cur.z, alfa); v.o.update(dt, b, t); v.s = b; } else if (this.jefeV) this._despideJefe(dt, t);
  }
  /** Aguante: las reglas ya lo quitaron, pero sigue ahí hasta que acaba de decir su última línea, y se va encogiendo en vez de borrarse a media frase. */
  _despideJefe(dt, t) {
    const v = this.jefeV; if (v.fin == null) { v.fin = v.s?.act === 'rendido' ? 1.7 : 0; v.s = { ...v.s }; v.esc = v.o.root.scale.x; } const s = v.s; v.fin -= dt; if (v.fin > 0) { s.actT += dt; v.o.update(dt, s, t); v.o.root.scale.setScalar(v.esc * Math.max(.001, Math.min(1, v.fin / .24))); return; }
    if (s.act === 'rendido') { const { x, z } = v.o.root.position; this.fx.humo(x, .8, z, 12, '#ffffff', 1.1, 4); } v.o.dispose(); this.jefeV = null;
  }

  _marcas(S, dt) {
    const A = this.aros, V = this.avisos; A.empieza(); V.empieza(dt); for (const v of this.sinAros ? [] : this.jug.values()) { const p = S.players[v.j.i]; if (!p || !p.alive || p.benched || !v.m.root.visible && p.invuln <= 0) continue; const c = this.colorDe(v.j.i); A.pon(v.x, v.z, this.ec.aro, p.charging ? p.aim : p.face, clamp((p.dashCd || 0) / 1.6, 0, 1), v.j.local, c, this.t); if (p.charging && p.hasCap && (v.j.local || S.players.length <= 4)) V.mira(v.x, v.z, p.aim, 4 + p.charge * 6, c, v.j.local ? .9 : .35); if (v.j.local && S.phase === 'play') this._amenazas(S, p, v, dt); }
    for (const c of S.caps) { const q = this.capV.get(c.id)?.g.position || c, col = this.colorDe(c.owner); if (c.st === 'ground') { A.pon(q.x, q.z, .62 + Math.sin(this.t * 6) * .05, -Math.PI / 2, 0, false, col, this.t); const d = this.jug.get(c.owner); if (d?.j.local && d.vivo && !c.ghost) { const dx = q.x - d.x, dz = q.z - d.z, l = Math.hypot(dx, dz); if (l > 2) V.mira(d.x, d.z, Math.atan2(dz, dx), l - .4, col, .6); } } /* en el aire: aro chico que dice de quién es, por dónde va y hacia dónde */ else A.pon(q.x, q.z, c.r > .5 ? .72 : .46, Math.atan2(c.vz, c.vx), 0, false, col, this.t); } if (S.drop) V.circulo(S.drop.x, S.drop.z, 1.1, 1 - clamp(S.drop.t / 1.5, 0, 1), _neon);
    for (const s of S.tele || []) { const k = clamp(s.t / (s.dur || 1), 0, 1); if (s.kind === 'circle') V.circulo(s.x, s.z, s.r, k); else if (s.kind === 'line') V.linea(s.x, s.z, s.ang, s.len, s.w, k); else V.cono(s.x, s.z, s.ang, s.len || s.r, s.w, k); } this.dec.avisos?.(V, S, this.t); this.ec.marcas(S, A, V); this.ef?.marcas(S, A, V); A.termina(); V.termina();
  }

  /** Cuña roja en tu aro por cada gorra ajena que te va a pegar en menos de medio segundo. */
  _amenazas(S, p, v, dt) {
    v.am ??= new Map(); if (p.invuln <= .1) for (const c of S.caps) {
      if (c.st === 'ground') continue; const de = c.st === 'deflect' ? c.by : c.owner, o = S.players[de]; if (de === v.j.i || (o && o.team === p.team) || (S.mode === 'lata' && S.hot?.holder !== de)) continue; let vx = c.vx - p.vx * .4, vz = c.vz - p.vz * .4; const rx = p.x - c.x, rz = p.z - c.z, v2 = vx * vx + vz * vz; if (v2 < 9) continue; const t = (rx * vx + rz * vz) / v2; if (t < 0 || t > .5 || Math.hypot(rx - vx * t, rz - vz * t) > c.r + .85) continue; v.am.set(c.id, { a: Math.atan2(-rz, -rx), k: 1, t }); }
    for (const [id, m] of v.am) { this.avisos.amenaza(v.x, v.z, m.a, 1.72 + m.t * .7, .42, m.k); m.k -= dt * 7; if (m.k <= 0) v.am.delete(id); }
  }

  // ── Eventos → efectos ──
  _evento(e, S) {
    const F = this.fx, J = (i) => this.jug.get(i), P = (i) => S.players[i], C = (i) => this.colorDe(i), M = (i) => J(i)?.m, foe = (i) => (i === 99 ? this.jefeV?.o : this.foeV.get(i)?.o); this.dec.evento?.(e, S); this.ec.evento(e, S); this.ef?.evento(e, S); if (e.i >= 99) foe(e.i)?.evento?.(e); if (e.v >= 99) foe(e.v)?.evento?.(e); if (e.id != null && /^foe/.test(e.e)) foe(e.id)?.evento?.(e); if (/^boss|^part|^steal/.test(e.e)) this.jefeV?.o.evento?.(e, S);
    switch (e.e) {
      case 'throw': { M(e.i)?.evento('lanza'); if (e.prendido && J(e.i)) { J(e.i).prendido = false; J(e.i).vuelo = .6; F.onda(e.x, e.z, '#ccff00', 2.8, .3, .8); F.chispas(e.x, .9, e.z, 10, '#ccff00', 8, Math.cos(e.ang), Math.sin(e.ang)); } const c = Math.cos(e.ang), s = Math.sin(e.ang); F.part.pon({ tipo: 1, x: e.x + c * .7, y: .8, z: e.z + s * .7, s0: .3, s1: 1.2 + (e.charge || 0), vida: .18, color: C(e.i), ad: .6 }); if (e.charge > .95) { F.chispas(e.x + c, .8, e.z + s, 5, C(e.i), 5, c, s); this.sacude(.12); } if (e.power && LATAS[e.power]) F.texto(LATAS[e.power].txt, e.x, 2.5, e.z, { color: LATAS[e.power].color, tam: .62 }); break; }
      case 'burla': { const v = J(e.i); if (!v) break; v.m.hacer(['baile', 'risa'][(S.tick + e.i) % 2], 1.15); v.burlaT = 1.15; if (v.j.local || S.tick & 1) F.texto(['¡LERO, LERO!', '¡JA, JA!', '¿QUÉ PASÓ?', '¡OLÉ!'][(S.tick + e.i * 3) % 4], e.x, 3.25, e.z, { color: '#' + C(e.i).getHexString(), tam: .58, vida: 1 }); break; }
      case 'burlaFin': { const v = J(e.i); if (!v) break; v.burlaT = 0; if (!e.ok) { v.m.hacer(null); break; } F.brillos(e.x, 1.8, e.z, 5, e.premio ? '#ccff00' : '#ffffff', .8); if (e.premio) { v.prendido = true; F.onda(e.x, e.z, '#ccff00', 2.4, .35, .7); if (!v.j.local) F.texto('¡PRENDIDO!', e.x, 3.25, e.z, { color: '#ccff00', tam: .62, vida: .9 }); } break; }
      case 'catch': M(e.i)?.evento('atrapa'); F.part.pon({ tipo: 6, x: e.x, y: 1.7, z: e.z, s0: 1.1, s1: .4, vida: .18, color: '#fff', ad: .8 }); F.brillos(e.x, 1.6, e.z, 3, C(e.i), .5); if (e.dash) { F.onda(e.x, e.z, C(e.i), 1.6, .3); F.texto('¡LIMPIA!', e.x, 2.5, e.z, { color: '#ccff00', tam: .5, vida: .7 }); } break;
      case 'bounce': F.chispas(e.x, .7, e.z, 6, C(e.owner), 6, e.nx || 0, e.nz || 0); F.humo(e.x, .5, e.z, 2, '#fff', .3); break;
      case 'clank': F.chispas(e.x, .8, e.z, 14, '#fff3c4', 9); F.onda(e.x, e.z, '#ffffff', 1.5, .22, .7); F.texto('¡CLANK!', e.x, 1.7, e.z, { tam: .55, vida: .6 }); this.sacude(.22); break;
      case 'deflect': F.chispas(e.x, .8, e.z, 12, C(e.i), 9); F.onda(e.x, e.z, C(e.i), 2.2, .3, .6); F.texto(e.ret ? '¡TE LA REGRESO!' : '¡DESVÍO!', e.x, 2.4, e.z, { color: '#ccff00', tam: .66 }); this.sacude(.3); this.crom = .4; break;
      case 'recall': F.part.pon({ tipo: 1, x: e.x, y: .7, z: e.z, s0: 1.1, s1: .2, vida: .2, color: C(e.i), ad: .6 }); break;
      case 'capGround': F.humo(e.x, .1, e.z, 3, '#fff', .28, 1.2); break;
      case 'dash': { const m = M(e.i); m?.sacude(4); F.polvo(e.x, e.z, Math.cos(e.ang) * 2, Math.sin(e.ang) * 2, 5); F.onda(e.x, e.z, '#ffffff', 1.1, .22); break; }
      case 'hit': { M(e.i)?.evento('golpe'); const c = Math.cos(e.ang), s = Math.sin(e.ang); F.part.pon({ tipo: 1, x: e.x + c * .75, y: .8, z: e.z + s * .75, s0: .9, s1: 1.7, vida: .16, color: C(e.i), ad: .5 }); break; }
      case 'shove': M(e.i)?.evento('empuja'); if (e.v >= 0) { F.humo(e.x, .7, e.z, 4, '#fff', .4); F.estrellas(e.x, 1.2, e.z, 3); this.sacude(.16); M(e.v)?.sacude(-5); } break;
      case 'shieldBreak': F.estrellas(e.x, 1, e.z, 8, '#ffb84a'); F.chispas(e.x, .9, e.z, 12, '#ffb84a', 8); F.onda(e.x, e.z, '#ffb84a', 2.4, .35, .6); F.texto('¡PARADO!', e.x, 2.4, e.z, { color: '#ffb84a', tam: .6 }); this.sacude(.25); break;
      case 'ko': {
        const v = J(e.v), c = C(e.v), k = C(e.by), hueco = this.enVacio(e.x, e.z) || /vacio|void/.test(e.cause || ''); if (!v) break; v.vivo = v.prendido = false; v.m.root.position.set(e.x, 0, e.z); const mio = v.j.local || J(e.by)?.j.local, fin = this.ultimoGolpe(S), g = fin ? 1 : mio ? .75 : .35; this.golpeCam = Math.max(this.golpeCam, g); this.crom = Math.max(this.crom, fin ? 1 : mio ? .7 : .2); this.sacude(fin ? .7 : mio ? .55 : .3);
        if (hueco) { v.m.cae(); F.texto('¡AL HOYO!', e.x, 1.8, e.z, { color: '#fff', tam: .8 }); F.humo(e.x, .1, e.z, 8, '#fff', .55, 2.2); } else { v.m.desarma(e.dx || 0, e.dz || 0, 1); if (e.by >= 0 && e.by !== e.v) this.rastros.remata(this.rastroDe(e.by), e.x, e.z, e.dx || 0, e.dz || 0, k); F.explosionTinta(e.x, e.z, e.dx || 0, e.dz || 0, e.by >= 0 && e.by !== e.v ? k : c, c); /* el letrero dice CÓMO fue: así se aprende el truco */ e.cause !== 'lata' && F.texto(e.cause && e.cause !== 'gorrazo' && CAUSA[e.cause] ? CAUSA[e.cause].toUpperCase() : GRITOS[(S.tick + e.v) % GRITOS.length], e.x, 2.2, e.z, { color: '#' + (e.by >= 0 ? k : c).getHexString(), tam: fin ? 1.25 : mio ? 1.05 : .78, vida: mio || fin ? 1.1 : .85 }); } break; }
      case 'respawn': F.humo(e.x, .4, e.z, 8, '#fff', .6); break;
      case 'canSpawn': F.onda(e.x, e.z, LATAS[e.type]?.color || '#fff', 1.6, .4); break;
      case 'canTake': { const l = LATAS[e.type] || {}; F.onda(e.x, e.z, l.color, 2, .35); F.brillos(e.x, .9, e.z, 10, l.color, .8); F.texto(l.nombre || '', e.x, 2.5, e.z, { color: l.color, tam: .58 }); M(e.i)?.sacude(4); break; }
      case 'puddle': if (e.st === 'boom') { for (let i = 0; i < F.n(16); i++) { const a = Math.random() * TAU; F.gotas.suelta(e.x, .2, e.z, Math.cos(a) * 5, 4 + Math.random() * 3, Math.sin(a) * 5, .06 + Math.random() * .08, C(e.owner), .7); } F.onda(e.x, e.z, C(e.owner), e.r, .35); } break;
      case 'paintKo': F.explosionTinta(e.x, e.z, 0, 0, this.colorDe(e.owner - 1), null, 1.2); break;
      case 'spray': break;
      case 'dropLand': F.humo(e.x, .3, e.z, 14, '#e8e0d0', .9, 4); F.confeti(e.x, .8, e.z, 36, ['#ccff00', '#17171a', '#f6f4ee']); F.onda(e.x, e.z, '#ccff00', 3, .4); F.texto('¡DROP!', e.x, 2.2, e.z, { color: '#ccff00', tam: 1 }); this.sacude(.5); break;
      case 'goldTake': F.onda(e.x, e.z, '#ffd34d', 2.6, .4); F.brillos(e.x, 1.2, e.z, 16, '#ffd34d', 1); F.texto('¡LA DORADA!', e.x, 2.6, e.z, { color: '#ffd34d', tam: .75 }); break;
      case 'goldLose': F.estrellas(e.x, 1.4, e.z, 7, '#ffd34d'); break;
      case 'hotPass': if (e.from >= 0) { F.chispas(e.x, 1.4, e.z, 10, '#ff7a3c', 7); F.texto('¡TOMA!', e.x, 2.9, e.z, { color: '#ff7a3c', tam: .6 }); } break;
      case 'hotBoom': F.explosionTinta(e.x, e.z, 0, 0, '#ff5a2a', '#ffd34d', 1.6); F.humo(e.x, .8, e.z, 18, '#4a4650', 1.2, 4); F.texto('¡BOOM!', e.x, 2, e.z, { color: '#ffd34d', borde: '#c4122c', tam: 1.6, vida: 1.2 }); this.sacude(J(e.v)?.j.local ? .8 : .6); this.crom = Math.max(this.crom, .8); break;
      case 'portal': F.onda(e.x, e.z, '#ff4fa3', 1.8, .35, .5); if (e.x2 != null) F.onda(e.x2, e.z2, '#ff4fa3', 1.8, .35, .5); break;
      case 'sudden': this.sacude(.4); break;
      case 'foeKo': if (e.by >= 0) this.rastros.remata(this.rastroDe(e.by), e.x, e.z, e.dx || 0, e.dz || 0, C(e.by), .85); F.explosionTinta(e.x, e.z, e.dx || 0, e.dz || 0, e.by >= 0 ? C(e.by) : '#8d8f96', '#c9c7bf', .8); F.texto(GRITOS[(S.tick + e.id) % GRITOS.length], e.x, 2, e.z, { color: '#fff', tam: .7 }); this.sacude(.3); break;
      case 'foeHit': case 'foeBlock': F.chispas(e.x, .9, e.z, 9, '#e8e8ee', 7); if (e.e === 'foeBlock') F.texto('¡CLANK!', e.x, 1.9, e.z, { tam: .5, vida: .6 }); break;
      case 'foeSpawn': F.humo(e.x, .4, e.z, 7, '#c9c7bf', .6); break;
      case 'foeCrash': F.estrellas(e.x, 1.1, e.z, 6); this.sacude(.3); break;
      case 'bossHit': if (e.block) F.chispas(e.x, 1.2, e.z, 10, '#e8e8ee', 8); else { F.explosionTinta(e.x, e.z, 0, 0, C(e.by), '#c9c7bf', .6); this.rastros.remata(this.rastroDe(e.by), e.x, e.z, 0, 0, C(e.by), 1.1, 1.5); this.sacude(.55); this.crom = .7; this.golpeCam = .7; } break;
      case 'bossPhase': F.onda(e.x, e.z, '#fff', 6, .6); F.humo(e.x, .8, e.z, 20, '#fff', 1.2, 6); this.sacude(.9); this.crom = 1.2; break;
      case 'bossKo': for (let i = 0; i < 4; i++) setTimeout(() => this.escena && this.fx.explosionTinta(e.x + (Math.random() - .5) * 2, e.z + (Math.random() - .5) * 2, 0, 0, this.colores[i], '#fff', 1.3), i * 180); this.sacude(1); this.crom = 1.6; break;
      case 'teleHit': if (e.kind === 'circle') { F.humo(e.x, .2, e.z, 10, '#d8d6d0', .8, 4); F.onda(e.x, e.z, '#fff', e.r || 1.5, .3); this.sacude(.35); } break;
      case 'gore': if (e.st === 'crash') { F.humo(e.x, .5, e.z, 16, '#fff', 1, 4); F.estrellas(e.x, 1.4, e.z, 9); this.sacude(.8); } break;
      case 'press': if (e.st === 'down') { F.humo(e.x, .15, e.z, 12, '#d8d6d0', .8, 4); F.onda(e.x, e.z, '#fff', 2, .3); this.sacude(.45); } break;
      case 'matchEnd': { const p = P(e.winner); if (p) { F.confeti(p.x, 1.5, p.z, 90); const B = S.boss, giro = this.publico.giro = B ? this.despeja(p.x, p.z, 9.5, .34, 0, [{ x: B.x, z: B.z, w: 1.8, d: 1.8, h: 2 }]) : 0; /* al vencer a un jefe el festejo dura: que ni un mueble ni el jefe te tapen. En lo demás entra luego la plática o la jugada */ this.toma({ x: this._sinVacio(p.x, 9.5), z: p.z, d: 9.5, incl: .34, giro, y: .95, v: 2.6 }); } break; }
      case 'roundEnd': { F.letreros.despide(); const p = P(e.winner); if (p && p.alive) F.confeti(p.x, 1.4, p.z, 34, undefined, 5); break; }
      default:
    }
  }
  /** ¿Con este golpe se decide la ronda? */
  ultimoGolpe(S) { if (!MODES[S.mode]?.rounds) return false; let t = -1; for (const p of S.players) if (p.alive && !p.benched) { if (t >= 0 && p.team !== t) return false; t = p.team; } return true; }
  dispose() { this.desmonta(); this.post.libera(); this.r.dispose(); }
}

// ── Piezas sueltas ───────────────────────────────────────────
const _v = new THREE.Vector3(), _a = {}, _b = {}, _neon = new THREE.Color('#ccff00');
function fondo([a, b, c]) { const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, a); if (c) { g.addColorStop(.55, b); g.addColorStop(1, c); } else g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; }
function etiqueta(txt, color, local) {
  const H = 72, F = `800 ${H * .56}px "Barlow Condensed", sans-serif`, x0 = document.createElement('canvas').getContext('2d'); x0.font = F; const w = Math.max(56, x0.measureText(txt.toUpperCase()).width + 34), cv = document.createElement('canvas'); cv.width = Math.ceil(w); cv.height = H + 18; const x = cv.getContext('2d'); x.fillStyle = local ? color : 'rgba(11,11,13,.72)'; x.beginPath(); x.roundRect(2, 6, w - 4, H - 14, 12); x.fill(); x.beginPath(); x.moveTo(w / 2 - 12, H - 10); x.lineTo(w / 2 + 12, H - 10); x.lineTo(w / 2, H + 8); x.fill(); if (!local) { x.fillStyle = color; x.fillRect(10, H - 17, w - 20, 5); } x.font = F; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = local ? '#0b0b0d' : '#f6f4ee'; x.fillText(txt.toUpperCase(), w / 2, H / 2 + 1); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); s.scale.set(.62 * w / (H + 18), .62, 1); s.center.set(.5, 0); s.renderOrder = 15; return s;
}
const iconos = new Map();
/** Icono de cada técnica (también lo usa la interfaz). */
export function dibujaIconoLata(tipo, S = 160) {
  const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'), L = LATAS[tipo]; x.scale(S / 160, S / 160); x.fillStyle = '#0b0b0d'; x.beginPath(); x.arc(80, 80, 76, 0, 7); x.fill(); x.fillStyle = L.color; x.beginPath(); x.arc(80, 80, 66, 0, 7); x.fill(); x.fillStyle = x.strokeStyle = '#0b0b0d'; x.lineCap = x.lineJoin = 'round'; x.lineWidth = 11;
  const p = (f) => { x.beginPath(); f(); };
  if (tipo === 'serigrafia') { for (const [d, a] of [[-14, .45], [10, 1]]) { x.globalAlpha = a; p(() => { x.arc(80 + d, 84 + d * .4, 27, Math.PI, 0); x.lineTo(80 + d + 44, 88 + d * .4); x.lineTo(80 + d - 27, 88 + d * .4); }); x.fill(); } x.globalAlpha = 1; }
  else if (tipo === 'tatuaje') { p(() => { x.moveTo(40, 118); x.lineTo(104, 54); }); x.stroke(); x.lineWidth = 24; p(() => { x.moveTo(84, 74); x.lineTo(110, 48); }); x.stroke(); p(() => { x.arc(38, 121, 7, 0, 7); }); x.fill(); }
  else if (tipo === 'tinta') { p(() => { x.moveTo(80, 34); x.bezierCurveTo(112, 74, 116, 92, 104, 108); x.bezierCurveTo(92, 124, 66, 124, 55, 108); x.bezierCurveTo(44, 92, 50, 72, 80, 34); }); x.fill(); }
  else if (tipo === 'grafiti') { x.beginPath(); x.roundRect(60, 66, 42, 58, 8); x.fill(); x.fillRect(70, 48, 22, 14); for (const [a, b] of [[44, 44], [34, 58], [30, 40], [48, 58]]) p(() => { x.arc(a, b, 5, 0, 7); x.fill(); }); }
  else if (tipo === 'bordado') { x.lineWidth = 9; x.setLineDash([14, 13]); p(() => x.arc(80, 80, 42, 0, 7)); x.stroke(); x.setLineDash([]); p(() => { x.moveTo(58, 102); x.lineTo(102, 58); x.moveTo(58, 58); x.lineTo(102, 102); }); x.stroke(); }
  else { p(() => { x.moveTo(44, 48); x.lineTo(116, 48); x.lineTo(116, 90); x.lineTo(90, 116); x.lineTo(44, 116); x.closePath(); }); x.fill(); x.fillStyle = L.color; p(() => { x.moveTo(116, 90); x.lineTo(90, 90); x.lineTo(90, 116); }); x.fill(); p(() => { x.arc(66, 76, 6, 0, 7); x.arc(92, 76, 6, 0, 7); }); x.fill(); }
  return c;
}
export function iconoLata(tipo) { if (!iconos.has(tipo)) { const t = new THREE.CanvasTexture(dibujaIconoLata(tipo)); t.colorSpace = THREE.SRGBColorSpace; iconos.set(tipo, t); } return iconos.get(tipo); }
let matObj = null; const mo = () => (matObj ??= vinil({ envMapIntensity: 1.2 })); const geosO = new Map(); const gO = (k, items) => { if (!geosO.has(k)) geosO.set(k, PACK_OBJ.geometry(items)); return geosO.get(k); };
export function lata(tipo, esc = 1, icono = false) { const L = LATAS[tipo] || LATAS.tinta, g = new THREE.Group(), c = new THREE.Color(L.color), m = new THREE.Mesh(gO(`lata:${tipo}`, [{ name: 'lata/cuerpo', color: c }, { name: 'lata/metal' }, { name: 'lata/boton', color: c }]), mo()); m.castShadow = true; m.scale.setScalar(esc); g.add(m); g.userData.tipo = tipo; if (icono) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: iconoLata(tipo), transparent: true, depthWrite: false, fog: false })); s.scale.setScalar(.72); s.position.y = 1.35; s.renderOrder = 9; g.add(s); } return g; }
export function bomba() { const m = new THREE.Mesh(gO('bomba', [{ name: 'bomba' }]), mo()); m.castShadow = true; const g = new THREE.Group(); g.add(m); return g; }
export function cajaDrop() { const m = new THREE.Mesh(gO('drop', [{ name: 'drop/caja' }, { name: 'drop/tapa' }, { name: 'drop/cinta' }]), mo()); m.castShadow = true; const g = new THREE.Group(); g.add(m); const l = logoTinta('#f6f4ee', 512); if (l) { const t = new THREE.CanvasTexture(l); t.colorSpace = THREE.SRGBColorSpace; for (const [x, z, r] of [[0, .43, 0], [.43, 0, Math.PI / 2]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.62, .62 * l.height / l.width), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .6 })); p.position.set(x * 1.01, .34, z * 1.01); p.rotation.y = r; g.add(p); } } return g; }
const _tags = new Map(), _cajaTag = new THREE.BoxGeometry(1, 1.05, .3), _aroEsc = new THREE.TorusGeometry(.86, .05, 8, 40), _bolaEsc = new THREE.SphereGeometry(.84, 24, 16);
/** Barda pintada: una sola caja y un material por color, compartidos por todas. */
function muroTag(len, c) {
  const g = new THREE.Group(), kc = c.getHexString(); let M = _tags.get(kc); if (!M) { M = matTag(c); _tags.set(kc, M); } const b = new THREE.Mesh(_cajaTag, M); b.scale.x = len; b.position.y = .525; b.castShadow = b.receiveShadow = true; g.add(b); return g;
}
function matTag(c) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 200; const x = cv.getContext('2d'), h = '#' + c.getHexString(); x.fillStyle = '#17171a'; x.fillRect(0, 0, 512, 200); x.lineJoin = 'round'; x.font = 'italic 900 150px "Barlow Condensed", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(256, 104); x.rotate(-.04); x.lineWidth = 34; x.strokeStyle = '#f6f4ee'; x.strokeText('GORRAZO', 0, 0, 470); x.lineWidth = 16; x.strokeStyle = '#0b0b0d'; x.strokeText('GORRAZO', 0, 0, 470); x.fillStyle = h; x.fillText('GORRAZO', 0, 0, 470); x.restore(); x.fillStyle = h; for (let i = 0; i < 9; i++) x.fillRect(30 + i * 55, 150, 7, 20 + (i * 37 % 30)); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const lado = vestir(new THREE.MeshStandardMaterial({ color: h, roughness: .4 }), { tinte: false }), cara = vestir(new THREE.MeshStandardMaterial({ map: t, roughness: .6 }), { tinte: false }); return [lado, lado, lado, lado, cara, cara];
}
export { EXPR };
