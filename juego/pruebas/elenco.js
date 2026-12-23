// ─────────────────────────────────────────────────────────────
// VISOR DEL ELENCO (con visor.mjs):  VISOR=pruebas/elenco.js node pruebas/visor.mjs salida.png '<json>' 1600x900
//   poses    { id:['copia',…], giros:[0,2.6] }                              la figura en reposo
//   tira     { tira:'copia', filas:[['avisa'],['camina',{vel:3}]…], n:4 }   n cuadros de cada acto
//            fila = [acto, {dur, vel, dir, fase, prev, est, desde, hasta, evs, giro}]
//   hoja     { hoja:'cabra' }                                               todos los actos del elenco (ACTOS)
//   arena    { arena:'callejon', jefe:'cabra', act, u, foes, props, toma }  dentro de una arena, con muñecos
//   partida  { stage:'c4j', t:12 }                                          con la simulación de verdad y bots
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Mundo } from '../src/render/mundo.js';
import { Efectos } from '../src/render/fx.js';
import { entornoEstudio } from '../src/render/materiales.js';
import { Titere, hay } from '../src/render/elenco/titere.js';
import { acomoda, RECT } from '../src/render/elenco/calcas.js';
import { crearEnemigo, crearJefe, crearProp } from '../src/render/elenco.js';
import { cargaMarca } from '../src/render/marca.js';
import { CREW, COLORES } from '../src/datos/crew.js';
import { createMatch, ARENAS } from '../src/sim/index.js';

acomoda();
document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'; const cv = document.createElement('canvas'); cv.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.appendChild(cv);
const FOES = ['copia', 'caja', 'rociador', 'escudo', 'dron', 'clon'], JEFES = ['borrabardas', 'zumbona', 'calaca', 'espresso', 'cabra', 'copiadora', 'generico'];
// Actos de cada quien: [acto, segundos, extras]
export const ACTOS = {
  copia: [['nace', .8], ['camina', .9, { vel: 2.7 }], ['avisa', .7], ['recupera', .45, { prev: ['avisa', .7] }], ['aturdido', 1.3], ['ko', 1.0]],
  caja: [['nace', .8], ['camina', .9, { vel: 2.4 }], ['avisa', .75], ['ataca', .85, { vel: 10 }], ['aturdido', 1.3], ['recupera', .65, { vel: 1 }], ['ko', 1.0]],
  rociador: [['nace', .8], ['camina', .9, { vel: 2.6 }], ['avisa', .65], ['ataca', .5], ['recupera', .7], ['aturdido', 1.2], ['ko', 1.0]],
  escudo: [['nace', .8], ['camina', .9, { vel: 2.2 }], ['avisa', .7], ['ataca', .32, { vel: 8 }], ['recupera', 1], ['aturdido', 1.2], ['ko', 1]],
  dron: [['nace', .8], ['camina', .9, { vel: 3 }], ['avisa', .95], ['recupera', .9, { prev: ['avisa', .95] }], ['aturdido', 1.2], ['ko', 1]],
  borrabardas: [['entra', 1.6], ['camina', 1.2, { vel: 2 }], ['apunta', 1], ['rueda', .8, { vel: 11.5 }], ['atorado', 2.1], ['barrido', .9], ['mareado', 1.5, { prev: ['barrido', .9] }], ['brochazos', .9, { lluvia: 1 }], ['fase', 1.3, { fase: 2 }], ['rendido', 2, { fase: 3 }]],
  zumbona: [['entra', 1.6], ['acecha', 1.2, { vel: 2.4 }], ['salta', .95, { alto: 2.4 }], ['rebote', .32, { prev: ['salta', .95], alto: 2.4 }], ['clavada', 2.3, { est: { vuln: true } }], ['trazo', .85, { linea: 3 }], ['recarga', 1.3, { prev: ['trazo', .85], linea: 3 }], ['aguijones', .8, { lluvia: 1 }], ['fase', 1.3, { fase: 2 }], ['rendido', 2, { fase: 3 }]],
  calaca: [['entra', 1.6], ['flota', 1.4, { vel: 2 }], ['pega', 1, { vel: 3 }], ['avisaMordida', .9], ['mordida', .8, { vel: 14 }], ['mareada', 1.9, { prev: ['mordida', .4], est: { vuln: true } }], ['calcas', .9, { lluvia: 1 }], ['separa', 3, { minis: 1 }], ['despegada', 3.4, { prev: ['separa', .6], est: { vuln: true } }], ['fase', 1.3, { fase: 2 }], ['flota', 1.4, { fase: 3, giro: 2.6 }], ['rendido', 2, { fase: 3 }]],
  espresso: [['entra', 1.6], ['espera', 2.4, { valv: 1, est: { pres: .3 } }], ['chorro', .95, { cono: 1, valv: 1 }], ['sopla', .6, { prev: ['chorro', .95], cono: 1, valv: 1 }], ['tazas', .9, { lluvia: 1, valv: 1 }], ['estrella', 1, { linea: 5, valv: 1 }], ['presion', 1.9, { est: { pres: 1 }, valv: 1 }], ['enfria', 2, { est: { vuln: true, pres: 0 }, prev: ['presion', 1.9] }], ['desfogue', 3.6, { valv: 2, est: { vuln: true, pres: 0 } }], ['fase', 1.3, { fase: 2 }], ['espera', 2, { fase: 3, valv: 1, giro: .5, est: { pres: .8 } }], ['rendido', 2, { fase: 3, est: { pres: 0 } }]],
  cabra: [['entra', 1.6], ['trota', 1.2, { vel: 3 }], ['rasca', 1], ['embiste', .7, { vel: 15 }], ['aturdida', 3, { est: { vuln: true } }], ['frena', 1.1, { est: { vuln: true } }], ['salto', .95, { alto: 2.2 }], ['coz', .7], ['fase', 1.3, { fase: 2 }], ['trota', 1.2, { fase: 3, vel: 3, giro: .8 }], ['rendido', 2, { fase: 3 }]],
  copiadora: [['entra', 1.6], ['espera', 1.4, { vel: 1.2 }], ['imprime', 2.4, { est: { vuln: true } }], ['atascada', 2.6, { est: { vuln: true } }], ['hojas', .95, { linea: 3 }], ['traga', 1.4, { prev: ['hojas', .95], linea: 3, est: { vuln: true } }], ['escaneo', 2.75, { linea: 1 }], ['fase', 1.3, { fase: 2 }], ['espera', 1.4, { fase: 2 }], ['imprime', 2.4, { fase: 3, giro: .5, est: { vuln: true } }], ['burla', 1], ['rendido', 2, { fase: 3 }]],
  clon: [['nace', .8], ['camina', .9, { vel: 4 }], ['avisa', .42], ['ataca', .3, { evs: [{ e: 'throw' }] }], ['esquiva', .15, { vel: 12 }], ['aturdido', 1], ['ko', 1]],
};
const base = (tipo, i = 0) => ({ id: 100 + i, type: tipo, x: 0, z: 0, y: tipo === 'dron' ? 1.7 : 0, vx: 0, vz: 0, r: 1.2, face: Math.PI / 2, alive: true, hp: 3, maxHp: 3, act: 'camina', actT: 0, actDur: 0, hasCap: true, stun: 0, invuln: 0, of: 0, phase: 1, vuln: false, pres: .3, parts: [], ang: 0, solo: null, t: 0, points: 0 });

function estudio(o) {
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true }); r.setSize(innerWidth, innerHeight, false); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  const s = new THREE.Scene(); s.background = new THREE.Color(o.fondo || '#7d7690'); s.environment = entornoEstudio(r); s.environmentIntensity = .8; const sun = new THREE.DirectionalLight(0xfff0dc, 2.4); sun.position.set(4, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.normalBias = .02; sun.shadow.bias = -.0005; Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 }); s.add(sun, sun.target); s.userData.sun = sun;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: o.piso || '#77718a', roughness: .9 })); p.rotation.x = -Math.PI / 2; p.receiveShadow = true; s.add(p); return { r, s, sun };
}
const nombre = (t, x, y, tam = 15) => { const d = document.createElement('div'); d.textContent = t; d.style.cssText = `position:fixed;left:${x}px;top:${y}px;font:700 ${tam}px "Barlow Condensed",Arial;color:#fff;background:#0008;padding:1px 7px;border-radius:4px`; document.body.appendChild(d); };

/** Corre una figura hasta el segundo T de un acto en su propia escena. */
function corre(escena, tipo, fila, T, k) {
  const [act, dur, x = {}] = fila, g = new THREE.Group(); escena.add(g); const q = { particulas: 1, id: 'alta', lod: 0 }, fx = new Efectos(g, q), mundo = { escena: g, fx, q, jug: new Map(), sacude() {}, colorDe: (i) => new THREE.Color(COLORES[(i + 8) % 8]?.css || '#888'), t: 0 };
  let s = { ...base(tipo, k), ...x.est, phase: x.fase || 1 }; const dir = x.dir ?? 0; s.face = Math.PI / 2 - (x.giro ?? 0);
  const hace = JEFES.includes(tipo) ? crearJefe : FOES.includes(tipo) ? crearEnemigo : crearProp, o = hace(tipo, { mundo, s }); g.add(o.root); let px = 0, pz = 0, tiempo = 0; const dt = 1 / 60, S = { boss: s, tele: x.tele || (x.lluvia ? [[2.2, 1.6], [-2.4, 1], [.3, 3]].map(([tx, tz], i) => ({ id: i, kind: 'circle', by: 99, x: tx, z: tz, r: 1.4, t: 0, dur: dur + i * .12 })) : x.cono ? [{ id: 1, kind: 'cone', by: 99, x: 0, z: 0, ang: Math.PI / 2, len: 8.5, w: .8, t: 0, dur }] : x.linea ? (x.linea > 3 ? [0, 1, 2, 3, 4].map((i) => i * 1.2566) : [-.5, 0, .5].slice(0, x.linea)).map((q, i) => ({ id: i, kind: 'line', by: 99, x: 0, z: 0, ang: Math.PI / 2 + q, len: 7, w: .9, t: 0, dur })) : []), foes: [], players: [] };
  const pasos = [...(x.prev ? [['camina', .4, 0], [...x.prev, 0]] : [[x.antes || 'camina', x.antesT ?? .5, x.antesVel ?? 0]]), [act, T, x.vel || 0]];
  for (const [a, d, v] of pasos) { let primero = true; const ultimo = a === act && d === T; for (let t = 0; t < d; t += dt) { const real = ultimo ? dur : d; if (primero) { const ev = { e: 'bossAct', type: tipo, act: a, dur: real, ang: Math.PI / 2 }; if (a === 'ko') { o.evento({ e: 'foeKo', id: s.id, dx: .7, dz: -.7 }, S); s.alive = false; } if (JEFES.includes(tipo)) o.evento(ev, S); if (ultimo) for (const e of x.evs || []) o.evento(e, S); primero = false; } const an = s.face + dir; s.vx = Math.cos(an) * v; s.vz = Math.sin(an) * v; px += s.vx * dt; pz += s.vz * dt; s.act = a; s.actT = t; s.actDur = real; s.x = px; s.z = pz; s.t = tiempo; if (x.valv) s.parts = [0, 1, 2].map((k) => ({ id: k + 1, kind: 'valvula', k, act: x.valv > 1 || k === 1 ? 'abierta' : 'cerrada', actT: t, alive: true, x: 0, z: 0 })); if (x.minis) s.parts = ['nace', 'sigue', 'avisa', 'salta'].map((a, i) => ({ id: i + 1, kind: 'mini', x: px - 2.4 + i * 1.6, z: pz + 1.9, r: .62, face: Math.PI / 2, hp: 1, alive: true, act: t < .6 ? 'nace' : a, actT: t < .6 ? t : (t - .6) % .75 })); s.y = x.alto && (a === 'salta' || a === 'salto') ? Math.sin(Math.max(0, (t / real - .4) / .6) * Math.PI) * x.alto : base(tipo).y; o.root.position.x = px; o.root.position.z = pz; for (const q of S.tele) q.t = Math.min(t, q.dur); o.update(dt, s, tiempo); fx.update(dt, corre.cam); tiempo += dt; mundo.t = tiempo; } }
  g.userData = { o, x: px, z: pz }; g.visible = false; return g;
}

window.montar = async (o = {}) => {
  await cargaMarca(); if (o.arena || o.stage) return enArena(o);
  const { r, s, sun } = estudio(o), cam = new THREE.PerspectiveCamera(24, 1, .1, 120), W = innerWidth, H = innerHeight; corre.cam = cam; const mira = (x, z, d, i, y) => { cam.position.set(x, y + Math.sin(i) * d, z + Math.cos(i) * d); cam.lookAt(x, y, z); cam.updateMatrixWorld(); };
  if (o.tira || o.hoja) {
    const tipo = o.tira || o.hoja, filas = (o.filas || ACTOS[tipo]).map((f) => { const [a, d, x] = f; const b = (ACTOS[tipo] || []).find((q) => q[0] === a); return [a, typeof d === 'number' ? d : b?.[1] ?? 1, { ...b?.[2], ...(typeof d === 'object' ? d : x) }]; }), n = o.n || 4, cols = o.cols || 1, F = Math.ceil(filas.length / cols), w = W / (n * cols), h = H / F, big = JEFES.includes(tipo); r.autoClear = false; r.setScissorTest(true); let calls = 0, tris = 0;
    mira(0, 0, 10, .5, 1); for (let f = 0; f < filas.length; f++) for (let k = 0; k < n; k++) { const [a, d, x] = filas[f], u0 = x.desde ?? .12, u1 = x.hasta ?? .96, u = n === 1 ? u1 : u0 + (u1 - u0) * k / (n - 1), g = corre(s, tipo, filas[f], Math.max(.017, u * d), k); g.visible = true; const X = g.userData.x, Z = g.userData.z; sun.position.set(X + 4, 9, Z + 6); sun.target.position.set(X, 0, Z); cam.aspect = w / h; cam.updateProjectionMatrix(); mira(X + (o.dx || 0), Z, o.d ?? (big ? 14 : 8.2), o.incl ?? .5, o.y ?? (big ? 1.4 : .95)); const cx = (Math.floor(f / F) * n + k) * w, cy = H - ((f % F) + 1) * h; r.setViewport(cx, cy, w, h); r.setScissor(cx, cy, w, h); r.clear(); r.render(s, cam); calls = Math.max(calls, r.info.render.calls); tris = Math.max(tris, r.info.render.triangles); if (!k) nombre(`${tipo} · ${a}${x.fase ? ' · fase ' + x.fase : ''}`, cx + 6, (f % F) * h + 4, Math.min(16, h * .09)); g.userData.o.dispose(); g.removeFromParent(); }
    return { calls, tris };
  }
  if (o.atlas) { const { atlasCalcas } = await import('../src/render/elenco/calcas.js'); const t = atlasCalcas(); document.body.innerHTML = ''; document.body.style.background = '#8a8'; t.image.style.cssText = 'height:100vh'; document.body.appendChild(t.image); return { usado: acomoda.usado }; }
  const L = [].concat(o.id), G = o.giros || [o.giro ?? 0], sep = o.sep ?? 1.9; let k = 0; const N = L.length * G.length;
  for (const id of L) for (const g of G) { if (!hay(id)) continue; const t = new Titere(id); t.expr(o.e ?? 0); if (o.luz) o.luz.forEach((c, i) => c && t.luz[i].set(c).multiplyScalar(o.kl ?? 1.2)); else t.luz[1].set('#ffffff').multiplyScalar(.5); t.root.rotation.y = g; t.root.position.set((k - (N - 1) / 2) * sep, o.alto || 0, 0); t.empieza(); for (const [h, x, y, z] of o.hu || []) t.b[h]?.rotation.set(x, y, z); t.termina(.016); s.add(t.root); k++; }
  Object.assign(sun.shadow.camera, { left: -14, right: 14 }); sun.shadow.camera.updateProjectionMatrix(); cam.aspect = W / H; cam.updateProjectionMatrix(); mira(0, 0, o.d ?? 9, o.incl ?? .3, o.y ?? .8); r.render(s, cam); return { calls: r.info.render.calls, tris: r.info.render.triangles };
};

function estado(arena, n, extra) { const A = ARENAS[arena], g = A.spawns; return { tick: 0, phase: 'play', phaseT: 0, playT: 5, round: 1, timeLeft: null, mode: 'historia', arena, points: 1, walls: { x0: -A.w / 2, x1: A.w / 2, z0: -A.d / 2, z1: A.d / 2 }, sudden: 0, players: Array.from({ length: n }, (_, i) => ({ i, team: 0, kind: 'bot', x: g[i][0] * .8, z: g[i][1] * .8, vx: 0, vz: 0, face: i % 2 ? Math.PI - .4 : .4, aim: 0, alive: true, benched: false, hasCap: true, charging: false, charge: 0, dash: 0, dashCd: 0, hit: 0, shove: 0, stun: 0, push: 0, shield: false, power: null, slow: 0, slip: 0, marked: 0, invuln: 0, lives: 3, score: 0, kos: 0, falls: 0, wins: 0, respawnT: 0 })), caps: [], cans: [], puddles: [], tags: [], drop: null, hazards: {}, gold: null, hot: null, paint: null, share: [], foes: [], boss: null, tele: [], props: [], objective: null, result: null, ...extra }; }
async function enArena(o) {
  const m = new Mundo(cv, { calidad: o.calidad || 'alta' }); m.calidadFija = true; await m.prepara(); const n = o.n ?? 3, js = Array.from({ length: n }, (_, i) => { const c = CREW[(i * 3 + (o.desde || 0)) % 12]; return { i, char: c.id, color: COLORES[i].css, nombre: i ? c.nombre : 'P1', local: i === 0, team: 0 }; }); window.M = m;
  const muda = (f, dibujar) => { if (dibujar) return f(); const d = m.post.dibuja; m.post.dibuja = () => {}; f(); m.post.dibuja = d; };
  if (o.stage) { // con la simulación de verdad
    const c = createMatch({ mode: 'historia', stage: o.stage, seed: o.seed || 7, slots: Array.from({ length: n }, () => ({ kind: 'bot', team: 0, difficulty: o.dif || 'dificil' })), difficulty: 'facil', intro: 0 }), S = c.state; m.monta({ arena: S.arena, jugadores: js }); if (o.toma) m.toma({ v: 60, ...o.toma }); window.S = S; const actos = {}; let i = 0; const lim = (o.t ?? 12) * 60, quiere = (o.acto ? [].concat(o.acto) : null);
    for (; i < lim * (quiere ? 10 : 1); i++) { c.step([]); const ev = c.takeEvents(); if (S.boss) actos[S.boss.act] = 1 + (actos[S.boss.act] || 0); if (o.sigue && S.boss) m.toma({ v: 60, d: 16, incl: .7, y: 1.2, ...o.sigue, x: S.boss.x, z: S.boss.z }); const llega = quiere && S.boss && quiere.includes(S.boss.act) && S.boss.actT > (o.u ?? .5) * (S.boss.actDur || 1) && i > 60 && (!o.fase || S.boss.phase >= o.fase), fin = quiere ? llega : i >= lim - 1; if (o.vida && S.boss && S.boss.hp > o.vida) S.boss.hp = o.vida; muda(() => m.dibuja(S, ev, 1 / 60, 1), fin || i % 60 === 0); if (fin || S.phase === 'matchEnd') break; }
    return { t: i / 60, act: S.boss?.act, fase: S.boss?.phase, actos, calls: m.r.info.render.calls, tris: m.r.info.render.triangles };
  }
  const S = estado(o.arena, n, o.estado || {}); m.monta({ arena: o.arena, jugadores: js }); (o.jug || []).forEach((p, i) => Object.assign(S.players[i], p)); if (o.jefe) S.boss = { ...base(o.jefe), id: 99, r: 1.2, ...o.est }; S.foes = (o.foes || []).map((f, i) => ({ ...base(f.type || f, i), ...(f.type ? f : { x: (i - 2.5) * 2.2, z: 1.5 }) })); S.props = (o.props || []).map((f, i) => ({ ...base(f.type || f, i + 50), r: .6, ...(f.type ? f : { x: (i - 2) * 2.4, z: -1 }) })); window.S = S; if (o.toma) m.toma({ v: 60, ...o.toma }); const N = o.cuadros ?? 60, act = o.act || 'camina', dur = o.dur ?? 1;
  for (let i = 0; i < N; i++) { S.tick++; const t = i / 30; if (S.boss) { const e = t >= .8; S.boss.act = e ? act : 'camina'; S.boss.actT = e ? t - .8 : t; S.boss.actDur = e ? dur : 0; } for (const f of S.foes) { f.actT = t; } muda(() => m.dibuja(S, i === 24 && S.boss ? [{ e: 'bossAct', type: S.boss.type, act, dur, ang: S.boss.face }] : [], 1 / 30, 1), i === N - 1 || i % 15 === 0); }
  return { calls: m.r.info.render.calls, tris: m.r.info.render.triangles };
}
void RECT; window.listo = true;
