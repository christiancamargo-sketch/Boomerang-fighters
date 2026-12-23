// Progreso guardado: datos dañados, viejos o bloqueados nunca deben tumbar el juego.
import { test } from 'node:test'; import assert from 'node:assert/strict';
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }; globalThis.addEventListener = () => {};
let n = 0; const carga = async (t) => { mem.clear(); if (t !== null) mem.set('gorrazo.v1', typeof t === 'string' ? t : JSON.stringify(t)); return (await import(`../src/app/guardado.js?${n++}`)).guardado; };
test('sin nada guardado arranca de fábrica', async () => { const g = await carga(null); assert.equal(g.d.perfil.char, 'lienzo'); assert.equal(g.d.perfil.gotas, 150); });
test('texto roto: arranca de fábrica y guarda una copia de lo dañado', async () => { const g = await carga('{"perfil":{'); assert.equal(g.d.perfil.nivel, 1); assert.equal(mem.get('gorrazo.v1.roto'), '{"perfil":{'); });
test('nulos y tipos cambiados se ignoran', async () => { const g = await carga({ perfil: null, looks: null, tiene: { crew: 'x', playeras: null, gorras: [] }, ajustes: { musica: 'fuerte', efectos: .2 }, historia: [], stats: 3, nuevos: {} }); assert.equal(g.d.perfil.nivel, 1); assert.deepEqual(g.d.looks, {}); assert.deepEqual(g.d.tiene.crew, []); assert.equal(g.d.ajustes.musica, .65); assert.equal(g.d.ajustes.efectos, .2); assert.equal(typeof g.d.historia.niveles, 'object'); g.look(); g.crew(); });
test('prendas y personajes que ya no existen se quitan', async () => { const g = await carga({ perfil: { char: 'fantasma', gotas: -5, nivel: 2.7 }, looks: { lienzo: { playera: 'no-hay', gorra: 'tampoco' }, nadie: {} }, tiene: { gorras: ['no', 'no'] }, nuevos: ['gorras:no', 7] }); assert.equal(g.d.perfil.char, 'lienzo'); assert.equal(g.d.perfil.gotas, 0); assert.equal(g.d.perfil.nivel, 2); assert.deepEqual(g.d.tiene.gorras, []); assert.deepEqual(g.d.nuevos, []); assert.ok(g.look('lienzo').gorra); });
test('el progreso de verdad sobrevive', async () => { const g = await carga(null); g.d.historia.niveles.c1n1 = { sellos: [true, false, true] }; g.d.perfil.gotas = 900; g.d.logros.primera = 1; g.ya(); const g2 = await carga(mem.get('gorrazo.v1')); assert.deepEqual(g2.d.historia.niveles.c1n1, { sellos: [true, false, true] }); assert.equal(g2.d.perfil.gotas, 900); assert.equal(g2.d.logros.primera, 1); });
test('sin permiso para guardar, se juega igual', async () => { const g0 = globalThis.localStorage; globalThis.localStorage = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } }; const g = (await import(`../src/app/guardado.js?${n++}`)).guardado; g.ya(); assert.equal(g.persiste, false); assert.equal(g.d.perfil.nivel, 1); globalThis.localStorage = g0; });
test('una partida guardada de antes de la Cascarita (sin goles) carga completa y empieza a contar en 0', async () => {
  const vieja = { v: 1, perfil: { nombre: 'Vale', nivel: 6, xp: 40, gotas: 320, char: 'osote' }, stats: { partidas: 31, ganadas: 12, kos: 88, caidas: 60, desvios: 9, regresos: 14, copas: 1, aguante: 7, minutos: 52.5, porModo: { gorrazo: 20, lata: 11 }, porChar: { osote: 31 } }, logros: { primer: '2026-08-01' }, ultima: { modo: 'lata', arena: 'cafe', bots: 3, puntos: { lata: 5 } } };
  const g = await carga(vieja); assert.equal(g.d.stats.goles, 0); for (const k of ['partidas', 'ganadas', 'kos', 'copas', 'aguante', 'minutos']) assert.equal(g.d.stats[k], vieja.stats[k], k); assert.deepEqual(g.d.stats.porModo, vieja.stats.porModo); assert.equal(g.d.perfil.nivel, 6); assert.deepEqual(g.d.logros, vieja.logros);
  for (const mal of [null, 'muchos', {}]) assert.equal((await carga({ ...vieja, stats: { ...vieja.stats, goles: mal } })).d.stats.goles, 0);
});
test('los goles de la Cascarita se suman, cuentan para la misión y dan el logro; en otros modos no', async () => {
  mem.clear(); const P = await import('../src/app/progreso.js'), { guardado: G } = await import('../src/app/guardado.js'), r = { modo: 'cascarita', gano: true, lugar: 1, n: 4, kos: 2, segundos: 90, char: 'osote', yo: 1, puntos: [0, 3, 1, 0] };
  delete G.d.stats.goles; G.d.misiones = { fecha: P.hoy(), lista: [{ id: 'goles', n: 4, va: 0, xp: 25, gotas: 25, ok: false }] }; assert.equal(P.misiones()[0].txt, 'Mete 4 goles en la Cascarita');
  P.premiaPartida(r); assert.equal(G.d.stats.goles, 3); assert.equal(G.d.misiones.lista[0].va, 3); P.premiaPartida({ ...r, modo: 'gorrazo' }); assert.equal(G.d.stats.goles, 3, 'los puntos de otro modo no son goles');
  assert.equal(P.premiaPartida(r).misiones.length, 1); assert.ok(G.d.misiones.lista[0].ok); assert.ok(!G.d.logros.goles); G.d.stats.goles = 24; assert.ok(P.premiaPartida(r).logros.some((l) => l.id === 'goles')); G.ya();
});
test('ningún premio prometido sale vacío: cada jefe y cada meta de sellos da algo que se ve, y lo que ya compraste te regresa sus gotas', async () => {
  const P = await import('../src/app/progreso.js'), { guardado: G } = await import('../src/app/guardado.js'), { NIVELES } = await import('../src/sim/index.js'), { PLAYERA } = await import('../src/datos/ropa.js');
  for (const [porNivel, compra] of [[2, []], [3, []], [2, ['cabra', 'sarape']]]) {
    Object.assign(G.d.perfil, { nivel: 1, xp: 0, gotas: 1000 }); G.d.tiene = { crew: [], playeras: [...compra], gorras: [] }; G.d.historia.niveles = {}; let tot = 0;
    for (const N of NIVELES) {
      P.sumaXp(105); const antes = G.d.perfil.gotas, g = P.guardaNivel(N.id, [true, true, porNivel > 2]), va = P.totalSellos(), metas = P.PREMIOS_SELLOS.filter(([q]) => q > tot && q <= va).length; tot = va;
      if (N.type === 'jefe') assert.ok(g.premios.length + g.ya.length > metas, `${N.id}: el jefe no dio nada`);
      assert.ok(g.premios.length + g.ya.length >= metas, `${N.id}: meta de sellos vacía`);
      assert.equal(G.d.perfil.gotas - antes, g.gotas, `${N.id}: las gotas que dice no son las que dio`);
      if (N.id === 'c5j') assert.equal(g.ya.find((q) => q.id === 'cabra')?.gotas, compra.length ? PLAYERA.cabra.gotas : undefined);
      assert.equal(P.guardaNivel(N.id, [true, true, porNivel > 2]).gotas, 0, `${N.id}: repetirlo no vuelve a pagar`);
    }
  }
  G.ya();
});
