// Jefes: se les puede ganar, le ganan a quien se queda parado, avisan ≥ 0.6 s y cada truco funciona.
import test from 'node:test';
import { createMatch, bots, corre, de, humanos, inp, pon, assert, TUNING } from './ayuda.mjs';
import { BOSSES, FOES } from '../../src/sim/index.js';
import { crearEnemigo, golpeaEnemigo } from '../../src/sim/enemigos.js';

const ARENA = { borrabardas: 'callejon', zumbona: 'estudio', calaca: 'panteon', espresso: 'cafe', cabra: 'rodeo', copiadora: 'fabrica', generico: 'fabrica' };
const nivel = (boss, o = {}) => ({ id: `x-${boss}`, cap: 0, arena: ARENA[boss], type: 'jefe', boss, lives: 3, extra: { type: 'tiempo', value: 99 }, mods: { peligros: boss !== 'cabra' }, ...o });
function abre(boss, slots, o = {}, seed = 5, difficulty = 'normal') {
  const m = createMatch({ mode: 'historia', stage: nivel(boss, o), seed, difficulty, intro: 0, slots });
  while (m.state.phase !== 'play') m.step(null);
  m.takeEvents();
  return m;
}
/** Corre hasta que el jefe esté en un acto (con el jugador intocable). */
function hasta(m, act, seg = 60) {
  for (let k = 0; k < seg * 60; k++) { for (const p of m.state.players) p.invuln = 1; m.step(null); if (m.state.boss.act === act) return true; }
  return false;
}

for (const boss of Object.keys(BOSSES)) test(`${boss}: se le gana, sube de fase y todo se avisa ≥ 0.6 s`, () => {
  let gano = null; const tiempos = [];
  for (let s = 0; s < 4 && !gano; s++) {
    const m = abre(boss, bots(1, 'dificil'), { lives: 5 }, 20 + s), avisos = new Map();
    const fases = [];
    for (let k = 0; k < 60 * 240 && m.state.phase !== 'matchEnd'; k++) {
      m.step(null);
      for (const e of m.takeEvents()) {
        if (e.e === 'tele' && e.by === 99) { assert.ok(e.dur >= 0.6 - 1e-6, `${boss}: aviso de ${e.dur}`); avisos.set(e.id, m.state.tick); }
        if (e.e === 'bossPhase') fases.push(e.phase);
        if (e.e === 'bossKo') gano = m;
      }
      assert.ok(Number.isFinite(m.state.boss.x + m.state.boss.z + m.state.boss.y));
    }
    if (gano) { tiempos.push(m.state.playT); assert.ok(fases.includes(2) && fases.includes(3), `${boss}: fases ${fases}`); assert.equal(m.state.boss.act, 'rendido'); }
  }
  assert.ok(gano, `${boss}: nadie le ganó en 4 intentos`);
});

for (const boss of Object.keys(BOSSES)) test(`${boss}: le gana a quien no se mueve`, () => {
  const m = abre(boss, humanos(1));
  let k = 0;
  for (; k < 60 * 180 && m.state.phase !== 'matchEnd'; k++) m.step(null);
  assert.equal(m.state.phase, 'matchEnd', `${boss}: 3 min y sigue vivo`); assert.equal(m.state.result.reason, 'sinPuntadas');
});

test('la vida escala suave: 4 jugadores < 2.3 veces la de 1', () => {
  for (const boss of Object.keys(BOSSES)) { const a = abre(boss, humanos(1)).state.boss.maxHp, b = abre(boss, humanos(4)).state.boss.maxHp; assert.ok(b > a && b / a <= 2.3, `${boss} ${a}→${b}`); }
});

test('borrabardas: de frente rebota, por la espalda entra', () => {
  const m = abre('borrabardas', humanos(1)); assert.ok(hasta(m, 'camina'));
  const b = m.jefe, s = m.state.boss;
  s.invuln = 0; assert.equal(b.recibe(0, s.x + Math.cos(s.face) * 2, s.z + Math.sin(s.face) * 2, 'gorrazo'), 'bloqueo');
  s.invuln = 0; const hp = s.hp; assert.equal(b.recibe(0, s.x - Math.cos(s.face) * 2, s.z - Math.sin(s.face) * 2, 'deRegreso'), 'pega'); assert.equal(s.hp, hp - 1);
});

test('zumbona: acechando rebota; clavada le entra', () => {
  const m = abre('zumbona', humanos(1)); assert.ok(hasta(m, 'acecha'));
  const s = m.state.boss; s.invuln = 0; assert.equal(m.jefe.recibe(0, s.x + 2, s.z, 'gorrazo'), 'bloqueo');
  assert.ok(hasta(m, 'clavada')); assert.ok(s.vuln); s.invuln = 0; assert.equal(m.jefe.recibe(0, s.x + 2, s.z, 'gorrazo'), 'pega');
});

test('calaca: en la fase 2 se parte y hay que romper las calquitas', () => {
  const m = abre('calaca', humanos(1)); assert.ok(hasta(m, 'flota'));
  const s = m.state.boss;
  while (s.phase === 1) { s.invuln = 0; if (s.act === 'pega' || s.act === 'fase') hasta(m, 'flota'); s.invuln = 0; m.jefe.recibe(0, s.x + 2, s.z, 'gorrazo'); }
  assert.ok(hasta(m, 'separa')); corre(m, 60, () => { m.state.players[0].invuln = 1; return null; });
  s.invuln = 0; assert.equal(m.jefe.recibe(0, s.x + 2, s.z, 'gorrazo'), 'bloqueo');
  assert.ok(s.parts.length >= 2);
  for (const p of [...s.parts]) if (p.alive) m.jefe.R.parte(m.jefe, p, 0, 'gorrazo');
  corre(m, 40, () => { m.state.players[0].invuln = 1; return null; }); assert.equal(s.act, 'despegada'); assert.ok(s.vuln);
});

test('espresso: abrir las válvulas lo desfoga; si no, la presión truena y avisa ~2 s', () => {
  const m = abre('espresso', humanos(1)); assert.ok(hasta(m, 'espera'));
  const s = m.state.boss; assert.equal(s.parts.length, 3);
  for (const p of s.parts.slice(0, 2)) m.jefe.R.parte(m.jefe, p, 0);
  assert.equal(s.act, 'desfogue'); assert.ok(s.vuln);
  const k = abre('espresso', humanos(1)); assert.ok(hasta(k, 'presion', 60)); assert.ok(k.state.boss.actDur > 1.5);
});

test('cabra: estrellada contra un obstáculo queda aturdida 3 s', () => {
  let crash = 0;
  for (let q = 1; q < 6 && !crash; q++) {
    const m = abre('cabra', humanos(1), {}, q);
    const ev = corre(m, 60 * 60, () => { const p = m.state.players[0], b = m.state.boss; p.invuln = 1; const o = m.esc.obs.find((w) => w.alto && Math.hypot(w.x - b.x, w.z - b.z) > 4) || m.esc.obs[0], d = Math.hypot(o.x - b.x, o.z - b.z), r = (o.r || 0.8) + 1.2; pon(m, 0, o.x - (o.x - b.x) / d * r, o.z - (o.z - b.z) / d * r); return null; });
    crash += de(ev, 'gore').filter((e) => e.st === 'crash').length;
    if (crash) assert.ok(de(ev, 'bossStun').some((e) => e.dur >= 2.9));
  }
  assert.ok(crash > 0);
});

test('copiadora: si le pegas mientras imprime se atasca y no salen clones', () => {
  const m = abre('copiadora', humanos(1)); assert.ok(hasta(m, 'imprime'));
  const s = m.state.boss; s.invuln = 0; m.jefe.recibe(0, s.x + 2, s.z, 'gorrazo');
  assert.equal(s.act, 'atascada'); assert.equal(m.state.foes.length, 0);
});

test('genérico: roba la gorra y al empujarlo la suelta', () => {
  const m = abre('generico', humanos(1));
  let robo = false;
  for (let k = 0; k < 60 * 60 && !robo; k++) { const b = m.state.boss; m.state.players[0].invuln = 1; if (b.act === 'robo') pon(m, 0, b.x + 2.5, b.z); m.step(null); robo = m.takeEvents().some((e) => e.e === 'steal'); }
  assert.ok(robo); const p = m.state.players[0], b = m.state.boss;
  assert.equal(p.hasCap, false); assert.equal(b.act, 'cargado'); assert.equal(b.parts[0].of, 0);
  pon(m, 0, b.x + 1.8, b.z); p.invuln = 1;
  const ev = corre(m, 60 * 3, (k) => { p.invuln = 1; return [inp({ ax: -1, hit: k === 0 })]; });
  assert.ok(de(ev, 'catch').length >= 1 && p.hasCap, 'recuperó su gorra');
});

test('regresarle la gorra a un jefe vale 2', () => {
  const m = abre('zumbona', humanos(1)); assert.ok(hasta(m, 'acecha'));
  const s = m.state.boss, hp = s.hp; s.invuln = 0; m.jefe.recibe(0, s.x + 2, s.z, 'teLaRegreso'); assert.equal(s.hp, hp - 2);
});

// ── Enemigos chicos ──
const sala = (type, x = 0, o = {}) => {
  const m = createMatch({ mode: 'practica', arena: 'cafe', stage: { id: 'x', cap: 0, arena: 'cafe', type: 'libre', lives: 0, mods: { peligros: false, latas: false } }, seed: 4, intro: 0, slots: humanos(1) });
  while (m.state.phase !== 'play') m.step(null);
  m.etapa.vacia(); pon(m, 0, -6, 0);
  crearEnemigo(m, type, x, 0, { nivel: 1, of: 0, ...o });
  corre(m, 55, () => { m.state.players[0].invuln = 1; return null; });
  return m;
};
test('cada enemigo avisa ≥ 0.4 s, ataca y puede tumbar a un pasivo', () => {
  for (const type of Object.keys(FOES)) {
    const m = createMatch({ mode: 'historia', stage: { id: 'x', cap: 0, arena: 'cafe', type: 'oleadas', lives: 1, waves: [{ foes: [{ type, n: 3, from: 'e' }] }], mods: { peligros: false } }, seed: 4, intro: 0, slots: humanos(1) });
    let avisa = 0, ko = false, gris = false;
    for (let k = 0; k < 60 * 90 && m.state.phase !== 'matchEnd'; k++) {
      m.step(null);
      for (const f of m.state.foes) if (f.act === 'avisa' && f.actT < 0.02) { avisa++; assert.ok(f.actDur >= 0.36, `${type}: ${f.actDur}`); }
      if (m.state.puddles.some((p) => p.kind === 'gray')) gris = true;
      ko = ko || m.takeEvents().some((e) => e.e === 'ko' && e.by >= 100);
    }
    assert.ok(avisa > 0, type);
    if (type === 'rociador') assert.ok(gris && !ko, 'el rociador ensucia, no tumba'); else assert.ok(ko, `${type} nunca tumbó a nadie`);
  }
});
test('escudo: de frente rebota; por atrás o devuelta entra', () => {
  const m = sala('escudo'), F = m.F[0], f = F.s;
  const da = (lado, causa) => { f.invuln = 0; const a = f.face + lado; return golpeaEnemigo(m, F, { by: 0, causa, x: f.x + Math.cos(a), z: f.z + Math.sin(a), vx: -Math.cos(a) * 10, vz: -Math.sin(a) * 10, gorra: null }); };
  da(0, 'gorrazo'); assert.ok(f.alive, 'de frente aguanta'); da(Math.PI, 'gorrazo'); assert.equal(f.alive, false);
  const k = sala('escudo'), G = k.F[0]; G.s.invuln = 0; golpeaEnemigo(k, G, { by: 0, causa: 'teLaRegreso', x: G.s.x + Math.cos(G.s.face), z: G.s.z + Math.sin(G.s.face), vx: -9, vz: 0, gorra: null }); assert.equal(G.s.alive, false);
});
test('empujar a un enemigo al vacío cuenta para quien lo empujó', () => {
  const m = sala('copia'), F = m.F[0];
  F.s.x = 7.2; F.s.z = -1.6; pon(m, 0, 5.8, -1.6); m.J[0].sinGorra = true; m._guardaGorra(m.J[0]);
  const ev = corre(m, 60, (k) => { m.state.players[0].invuln = 1; return [inp({ ax: 1, hit: k === 0 })]; });
  const e = de(ev, 'foeKo')[0]; assert.ok(e, 'cayó'); assert.deepEqual([e.by, e.cause], [0, 'vacio']);
});
