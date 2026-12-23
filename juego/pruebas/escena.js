// Visor de arenas con el Mundo real y un estado inventado (o la sim si ya existe).
import { Mundo } from '../src/render/mundo.js';
import { ARENAS } from '../src/sim/arenas.js';
import { CREW, COLORES } from '../src/datos/crew.js';
document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'; const cv = document.createElement('canvas'); cv.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.appendChild(cv);
export function estadoFalso(arena, n = 4, extra = {}) { const A = ARENAS[arena], g = A.spawns; return { tick: 0, phase: 'play', phaseT: 0, playT: 5, round: 1, timeLeft: null, mode: 'gorrazo', arena, points: 5, walls: { x0: -A.w / 2, x1: A.w / 2, z0: -A.d / 2, z1: A.d / 2 }, sudden: 0, players: Array.from({ length: n }, (_, i) => ({ i, team: i % 2, kind: 'bot', x: g[i][0] * .8, z: g[i][1] * .8, vx: 0, vz: 0, face: i % 2 ? Math.PI - .4 : .4, aim: 0, alive: true, benched: false, hasCap: true, charging: false, charge: 0, dash: 0, dashCd: 0, hit: 0, shove: 0, stun: 0, push: 0, shield: false, power: null, slow: 0, slip: 0, marked: 0, invuln: 0, lives: 3, score: 0, kos: 0, falls: 0, wins: 0, respawnT: 0 })), caps: [], cans: [], puddles: [], tags: [], drop: null, hazards: {}, gold: null, hot: null, paint: null, share: [], foes: [], boss: null, tele: [], props: [], objective: null, result: null, ...extra }; }
window.montar = async (o = {}) => {
  const m = new Mundo(cv, { calidad: o.calidad || 'alta' }); m.calidadFija = true; await m.prepara(); const n = o.n ?? 4, js = Array.from({ length: n }, (_, i) => { const c = CREW[(i + (o.desde || 0)) % 12]; return { i, char: c.id, color: COLORES[i].css, nombre: i ? c.nombre : 'P1', local: i === 0, team: i % 2 }; });
  m.monta({ arena: o.arena || 'callejon', jugadores: js, semilla: o.semilla, opciones: { ambiente: o.ambiente } }); const S = estadoFalso(o.arena || 'callejon', n, o.estado || {}); if (o.jug) o.jug.forEach((p, i) => Object.assign(S.players[i], p)); window.M = m; window.S = S;
  if (o.toma) m.toma({ v: 60, ...o.toma }); for (let i = 0; i < (o.cuadros ?? 45); i++) { S.tick++; const evs = (o.evs || []).filter((e) => (e.en ?? 0) === i); if (i === (o.cuadros ?? 45) - 1 || i % 15 === 0) m.dibuja(S, evs, i ? 1 / 30 : .001, 1); else { const d = m.post.dibuja; m.post.dibuja = () => {}; m.dibuja(S, evs, 1 / 30, 1); m.post.dibuja = d; } }
  if (o.gris != null) { m.destiñe(1); m.dibuja(S, [], .016, 1); } return { calls: m.r.info.render.calls, tris: m.r.info.render.triangles, geos: m.r.info.memory.geometries, tex: m.r.info.memory.textures };
};
window.listo = true;
