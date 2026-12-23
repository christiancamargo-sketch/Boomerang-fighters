// Prueba del motor de audio, primero sin audio (Node) y luego en Chromium de verdad.
//   node herramientas/audio/prueba_motor.mjs [--wav CARPETA]
// - decodifica los 20 archivos con decodeAudioData a 44.1 y 48 kHz y los compara con el manifiesto
// - revisa que cada sonido arranque donde dice y que la vuelta de cada tema no truene
// - juega partidas reales de la simulación (todos los modos, arenas y niveles) con el motor escuchando
// - graba la salida y mide picos. Con --wav deja la grabación para verla o analizarla.
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '../..');
const REC = join(RAIZ, 'recursos/audio');
const iw = process.argv.indexOf('--wav'), WAV = iw > 0 ? process.argv[iw + 1] : null;
const fallas = [];
const ok = (si, msg) => { console.log(`${si ? '  ✓' : '  ✗'} ${msg}`); if (!si) fallas.push(msg); };

// ── 1. Sin audio ─────────────────────────────────────────────────────────────
console.log('Sin WebAudio (Node):');
{
  const { audio } = await import(join(RAIZ, 'src/audio/audio.js'));
  const { createMatch } = await import(join(RAIZ, 'src/sim/index.js'));
  let truena = null;
  try {
    const r = await audio.init((n) => readFile(join(REC, n)));
    ok(r === false, 'init avisa que no hay audio y no truena');
    audio.unlock(); audio.play('ko', { x: 3 }); audio.play('no_existe'); audio.music('menu'); audio.stinger('victoria').stop();
    audio.loop('giro').set({ vol: 1 }).stop(); audio.duck(0.5, 1); audio.setTension(1); audio.setTension(0); audio.setPaused(true); audio.setPaused(false);
    audio.emote('michi', 'risa'); audio.volumes.music = 0.3; audio.volumes.set({ sfx: 2, voice: 'x' });
    audio.volumes({ master: 0.8 }); ok(audio.volumes().master === 0.8, 'volumes también se llama como función');
    ok(audio.volumes.music === 0.3 && audio.volumes.get().sfx === 1 && audio.volumes.voice === 0.9, 'los volúmenes se guardan y se acotan');
    const b = audio.babble('michi', '¡Qué onda! ¿Ya viste la gorra nueva?');
    ok(b.dur > 1 && b.visible() < 5, `el balbuceo da tiempos aunque no suene (${b.dur.toFixed(1)} s)`); b.stop();
    const m = createMatch({ mode: 'gorrazo', arena: 'museo', seed: 3, slots: [0, 1, 2, 3].map(() => ({ kind: 'bot', difficulty: 'normal' })), intro: 0 });
    for (let i = 0; i < 1500; i++) { m.step(null); audio.onEvents(m.takeEvents(), m.state); }
    audio.onEvents(null, null); audio.onEvents([{ e: 'loquesea' }], undefined); audio.endMatch();
  } catch (e) { truena = e; }
  ok(!truena, `nada lanza errores${truena ? ': ' + truena.stack : ''}`);
  ok(audio.debug().errores.length === 0, `sin errores tragados ${audio.debug().errores[0] || ''}`);
}

// ── 2. Chromium ──────────────────────────────────────────────────────────────
const TIPO = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.mp3': 'audio/mpeg' };
const srv = createServer(async (q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/') { r.writeHead(200, { 'content-type': 'text/html' }); r.end('<!doctype html><meta charset=utf-8><button style="width:200px;height:200px">x</button>'); return; }
  const f = normalize(join(RAIZ, u));
  if (!f.startsWith(RAIZ)) { r.writeHead(403); r.end(); return; }
  try { const d = await readFile(f); r.writeHead(200, { 'content-type': TIPO[extname(f)] || 'application/octet-stream' }); r.end(d); } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((s) => srv.once('listening', s));
let pw;
const req = createRequire(import.meta.url);
for (const p of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = req(p); break; } catch { /* siguiente */ } }
const nav = await pw.chromium.launch();
const pag = await nav.newPage();
const consola = [];
pag.on('pageerror', (e) => consola.push('pageerror: ' + e.message));
pag.on('console', (m) => { if (['error', 'warning'].includes(m.type())) consola.push(m.type() + ': ' + m.text()); });
await pag.goto(`http://127.0.0.1:${srv.address().port}/`);

console.log('\nDecodificación en Chromium:');
const dec = await pag.evaluate(async () => {
  const man = await (await fetch('/recursos/audio/manifiesto.json')).json(), sal = [];
  const trae = async (f, sr) => { const c = new OfflineAudioContext(1, 1, sr); return c.decodeAudioData(await (await fetch('/recursos/audio/' + f)).arrayBuffer()); };
  for (const sr of [48000, 44100]) {
    for (const e of man.music) {
      const b = await trae(e.file, sr), o = { n: e.name, sr, dur: b.duration, min: e.type === 'music' ? e.loopEnd + 0.1 : e.dur - 0.05 };
      if (e.type === 'music') {
        // vuelta real: el nodo da la vuelta y se compara el salto en la costura con los saltos normales del tema
        const L = e.loopEnd - e.loopStart, c = new OfflineAudioContext(1, Math.round(sr * 0.4), sr), s = c.createBufferSource();
        s.buffer = b; s.loop = true; s.loopStart = e.loopStart; s.loopEnd = e.loopEnd; s.connect(c.destination); s.start(0, e.loopEnd - 0.2);
        const d = (await c.startRendering()).getChannelData(0), k = Math.round(sr * 0.2), dif = [];
        for (let i = 1; i < d.length; i++) dif.push(Math.abs(d[i] - d[i - 1]));
        const ord = [...dif].sort((x, y) => x - y);
        // vara: lo normal del tema, o el ataque que ahí mismo trae el archivo de corrido (el bombo del uno también es un salto)
        const x = b.getChannelData(0), a = Math.round(e.loopEnd * sr), z = Math.round(e.loopStart * sr); let nat = 0;
        for (let i = a - 3; i < a + 3; i++) nat = Math.max(nat, Math.abs(x[i] - x[i - 1]) * Math.SQRT2);
        o.salto = Math.max(...dif.slice(k - 3, k + 3)) / Math.max(nat, ord[Math.floor(ord.length * 0.995)] + 1e-9);
        // y el pedazo después de la vuelta debe parecerse a la cola del archivo (que es la continuación natural)
        let er = 0, en = 0;
        for (let i = 0; i < sr * 0.05; i++) { er += (x[a + i] - x[z + i]) ** 2; en += x[a + i] ** 2; }
        o.costura = 10 * Math.log10(er / (en + 1e-12)); o.L = L;
      }
      sal.push(o);
    }
    for (const e of man.sprites) {
      const b = await trae(e.file, sr), x = b.getChannelData(0);
      let k = 0, m = 0;
      for (let i = 0; i < sr * 0.2; i++) if (Math.abs(x[i]) > m) { m = Math.abs(x[i]); k = i; }
      const corr = k / sr - e.click, malos = [];
      let fin = 0, n = 0;
      for (const s of e.sounds) for (const [ini, dur] of s.v) {
        n++; fin = Math.max(fin, ini + dur);
        const a = Math.round((ini + corr) * sr), q = x.subarray(a, a + Math.round(dur * sr)); let p = 0;
        for (const v of q) p = Math.max(p, Math.abs(v));
        const i = q.findIndex((v) => Math.abs(v) > p * 0.05);
        if (!s.loop && i / sr > 0.012) malos.push(`${s.name} ${(i / sr * 1000).toFixed(0)}ms`);
        if (p < 0.05) malos.push(`${s.name} mudo`);
      }
      sal.push({ n: e.name, sr, dur: b.duration, min: fin, corr, malos, cuantos: n });
    }
  }
  return sal;
});
ok(dec.every((d) => d.dur >= d.min), `${dec.length / 2} archivos completos a 48 y 44.1 kHz ${dec.filter((d) => d.dur < d.min).map((d) => d.n)}`);
for (const d of dec.filter((q) => q.sr === 48000)) console.log(`    ${d.n.padEnd(13)} ${d.dur.toFixed(2)} s` + (d.L ? `  loop ${d.L.toFixed(2)}  salto x${d.salto.toFixed(2)}  costura ${d.costura.toFixed(1)} dB` : '') + (d.corr != null ? `  corrimiento ${(d.corr * 1000).toFixed(1)} ms, ${d.cuantos} sonidos` : ''));
ok(dec.filter((d) => d.L).every((d) => d.salto < 1.6 && d.costura < -10), 'las vueltas de los temas no brincan');
const mal = dec.flatMap((d) => d.malos || []);
ok(!mal.length, `todos los sonidos arrancan donde dice el manifiesto ${mal.join(', ')}`);

console.log('\nMotor en Chromium:');
await pag.evaluate(async () => {
  window.A = (await import('/src/audio/audio.js')).audio;
  window.SIM = await import('/src/sim/index.js');
  window.espera = (ms) => new Promise((s) => setTimeout(s, ms));
  A.music('menu');               // se pide antes de todo
  window.lista = await A.init(async (f) => { const r = await fetch('/recursos/audio/' + f); return f.endsWith('.json') ? r.json() : r.arrayBuffer(); });
});
let d = await pag.evaluate(() => { const { ctx, salida, ...o } = A.debug(); return { ...o, lista }; });
ok(d.lista === true && d.estado === 'sin contexto', 'carga sin crear el contexto antes del primer toque');
await pag.mouse.click(50, 50);
await pag.waitForTimeout(900);
d = await pag.evaluate(async () => { await A.ready; const { ctx, salida, ...o } = A.debug(); return o; });
ok(d.estado === 'running' && d.musica === 'menu', `primer toque: ${d.estado}, suena ${d.musica}, ${d.sr} Hz`);

await pag.evaluate(() => {
  const { ctx, salida } = A.debug(); // grabadora
  const n = ctx.createScriptProcessor(4096, 2, 2); window.G = { l: [], r: [], on: false, sr: ctx.sampleRate };
  n.onaudioprocess = (e) => { if (G.on) { G.l.push(new Float32Array(e.inputBuffer.getChannelData(0))); G.r.push(new Float32Array(e.inputBuffer.getChannelData(1))); } };
  salida.connect(n); n.connect(ctx.destination); G.nodo = n;
  window.mide = () => { let p = 0, s = 0, k = 0, c = 0; for (const b of [...G.l, ...G.r]) for (const v of b) { const a = Math.abs(v); if (a > p) p = a; if (a > 0.999) c++; s += v * v; k++; } let hf = 0, z = [0, 0, 0, 0], u = 0; const c1 = 1 / (1 + 2 * Math.PI * 2000 / G.sr); // cuatro pasa-altas de 2 kHz en fila
    for (const b of G.l) for (const v of b) { let q = v; for (let j = 0; j < 4; j++) { const w = c1 * ((z[j + 4] || 0) + q - z[j]); z[j] = q; z[j + 4] = w; q = w; } if (++u > 500) hf += q * q; }
    return { agudos: 10 * Math.log10(hf * 2 / Math.max(1, k) + 1e-12), pico: p, rms: 10 * Math.log10(s / Math.max(1, k) + 1e-12), seg: k / 2 / G.sr, cortadas: c }; };
});

// todos los nombres
d = await pag.evaluate(async () => {
  const mudos = [], n = A.names();
  for (const s of n.sounds) { const v = A.play(s, { force: true, x: Math.random() * 20 - 10 }); if (!v) mudos.push(s); else v.stop(0.01); await null; }
  await espera(200);
  return { n: n.sounds.length, mudos, err: A.debug().errores };
});
ok(!d.mudos.length && !d.err.length, `los ${d.n} sonidos salen ${d.mudos} ${d.err[0] || ''}`);

// un evento de cada tipo, completo y pelón
const { readdir } = await import('node:fs/promises');
const nombres = new Set();
for (const f of await readdir(join(RAIZ, 'src/sim'))) if (f.endsWith('.js')) for (const m of (await readFile(join(RAIZ, 'src/sim', f), 'utf8')).matchAll(/emit\('(\w+)'/g)) nombres.add(m[1]);
d = await pag.evaluate(async (ns) => {
  A.setPlayers([{ char: 'michi', local: true }, { char: 'osote' }, 'calaca', 'espiral']);
  const est = ['start', 'boom', 'end', 'warn', 'on', 'off', 'down', 'up', 'run', 'crash', 'turn', 1, 2, undefined];
  const jefes = SIM.BOSSES ? Object.keys(SIM.BOSSES) : [];
  for (const e of ns) for (const st of est) {
    const type = st === 'warn' ? 'valvula' : jefes[Math.floor(Math.random() * jefes.length)];
    A.onEvents([{ e, i: 0, v: 1, by: 0, x: 2, z: -1, x2: 5, z2: 5, st, type, act: 'entra', what: 2, winner: 0, team: -1, n: 1, ok: true, phase: 2, kind: 'valvula', charge: 1, r: 1.2 }], { phase: 'play', players: [], caps: [], arena: 'museo', mode: 'gorrazo', round: 1 });
    A.onEvents([{ e, st }], null);
    A.onEvents([{ e, st, i: 99, by: 99, v: 0 }], { phase: 'play' });
  }
  A.endMatch(); await espera(300);
  const o = A.debug(); return { err: o.errores, sin: o.sinMapa, lazos: o.lazos };
}, [...nombres]);
ok(!d.err.length && !d.sin.length, `${nombres.size} tipos de evento, sin huecos ni errores ${d.sin} ${d.err[0] || ''}`);
ok(d.lazos === 0, `endMatch no deja sonidos colgados (${d.lazos})`);

// partidas reales, en cámara rápida
d = await pag.evaluate(async () => {
  const r = { corridas: 0, ev: {}, ticks: 0, fallo: [], voces: 0 }, dif = ['facil', 'normal', 'dificil', 'experto'];
  const casos = [];
  for (const mode of ['gorrazo', 'equipos', 'pinta', 'dorada', 'lata', 'reta', 'diario', 'aguante']) for (const arena of SIM.ARENA_IDS) casos.push({ mode, arena, n: mode === 'aguante' ? 4 : 6 });
  for (const s of SIM.NIVELES) casos.push({ mode: 'historia', stage: s.id, n: 2 });
  for (const c of casos) {
    let m;
    try { m = SIM.createMatch({ ...c, seed: ++r.corridas, slots: Array.from({ length: c.n }, (_, i) => ({ kind: 'bot', difficulty: dif[i % 4] })) }); } catch (e) { r.fallo.push(JSON.stringify(c) + e.message); continue; }
    for (let t = 0; t < 2400 && m.state.phase !== 'matchEnd'; t++) {
      m.step(null); r.ticks++;
      const ev = m.takeEvents();
      for (const e of ev) r.ev[e.e] = (r.ev[e.e] || 0) + 1;
      A.onEvents(ev, m.state);
      if (t % 240 === 0) { r.voces = Math.max(r.voces, A.debug().voces); await espera(0); }
    }
    A.endMatch();
  }
  await espera(400);
  const o = A.debug(); return { ...r, err: o.errores, sin: o.sinMapa, lazos: o.lazos, tocados: o.tocados };
});
ok(!d.fallo.length && !d.err.length && !d.sin.length, `${d.corridas} partidas reales, ${d.ticks} pasos, ${Object.keys(d.ev).length} tipos de evento vistos, ${d.tocados} sonidos ${d.fallo[0] || ''} ${d.sin} ${d.err[0] || ''}`);
ok(d.voces <= 28 && d.lazos === 0, `nunca más de ${d.voces} voces a la vez; ${d.lazos} lazos colgados`);

// a velocidad real, grabando: música, 6 bots, tensión y remate
d = await pag.evaluate(async () => {
  await A.preload(['batalla_b', 'tension', 'victoria', 'ronda_ganada']);
  for (let i = 0; i < 5; i++) A.stinger('victoria'); // solo debe quedar uno
  await espera(500); G.l = []; G.r = []; G.on = true; await espera(1500); G.on = false; const remates = mide(); await espera(3500);
  const h1 = A.stinger('sello'), h2 = A.stinger('sello'); await espera(2500); const h3 = A.stinger('sello'); h3.stop(); remates.repite = h1 === h2 && h3 !== h1; await espera(400); G.l = []; G.r = [];
  A.setPlayers(['michi', 'osote', 'calaca', 'espiral', 'gotita', 'seri']);
  A.music('batalla_b', { fade: 0.3 });
  const m = SIM.createMatch({ mode: 'gorrazo', arena: 'callejon', seed: 11, points: 2, slots: Array.from({ length: 6 }, () => ({ kind: 'bot', difficulty: 'dificil' })) });
  G.on = true; const t0 = performance.now(); let n = 0; const costos = [], marcas = [];
  while (performance.now() - t0 < 30000 && m.state.phase !== 'matchEnd') {
    const debe = Math.floor((performance.now() - t0) * 0.06);
    while (n < debe) { m.step(null); n++; const ev = m.takeEvents(), a = performance.now(); A.onEvents(ev, m.state); costos.push(performance.now() - a); for (const e of ev) if (['ko', 'go', 'roundEnd', 'sudden', 'matchEnd'].includes(e.e)) marcas.push([+((performance.now() - t0) / 1000).toFixed(2), e.e]); }
    await espera(8);
  }
  await espera(2500); G.on = false; A.endMatch(); costos.sort((x, y) => x - y);
  return { ...mide(), p99: costos[Math.floor(costos.length * 0.99)], peor: costos[costos.length - 1], marcas, remates, musica: A.debug().musica };
});
console.log('    ' + d.marcas.map((m) => m.join(' ')).join(' · '));
ok(d.remates.repite, 'un remate que sigue sonando no se reinicia, y al terminar se puede volver a pedir');
ok(d.remates.rms < -13, `cinco remates seguidos suenan como uno (${d.remates.rms.toFixed(1)} dBFS)`);
ok(d.pico <= 1 && d.pico > 0.2, `salida de ${d.seg.toFixed(0)} s: pico ${d.pico.toFixed(2)}, RMS ${d.rms.toFixed(1)} dBFS, ${d.cortadas} muestras cortadas`);
ok(d.p99 < 4 && d.peor < 16, `onEvents: 99 % en menos de ${d.p99.toFixed(1)} ms, el peor ${d.peor.toFixed(1)} ms (incluye armar la sala)`);
if (WAV) {
  const b = Buffer.from(await pag.evaluate(() => {
    const n = G.l.reduce((s, x) => s + x.length, 0), o = new Int16Array(n * 2); let k = 0;
    G.l.forEach((x, j) => { for (let i = 0; i < x.length; i++) { o[k++] = Math.max(-1, Math.min(1, x[i])) * 32767; o[k++] = Math.max(-1, Math.min(1, G.r[j][i])) * 32767; } });
    let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s);
  }), 'base64');
  const sr = await pag.evaluate(() => G.sr), h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36 + b.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(b.length, 40);
  await writeFile(join(WAV, 'motor.wav'), Buffer.concat([h, b]));
}

// música, tensión, pausa, memoria, balbuceo y pestaña oculta
d = await pag.evaluate(async () => {
  const r = {};
  A.music('batalla_a', { fade: 0.2 }); A.music('jefe', { fade: 0.2 }); await espera(2500);
  r.ultima = A.debug().musica;
  A.setTension(0.2); await espera(300); r.poca = A.debug().tension;
  A.setTension(1); await espera(1500); r.mucha = A.debug().tension;
  A.setTension(0); await espera(300); r.nada = A.debug().tension;
  for (const t of ['historia', 'generico', 'resultados', 'menu', 'batalla_c']) { A.music(t, { fade: 0.1 }); await espera(1800); }
  r.final = A.debug().musica; r.memoria = A.debug().temas.filter((t) => ['menu', 'batalla_a', 'batalla_b', 'batalla_c', 'tension', 'historia', 'jefe', 'generico', 'resultados'].includes(t));
  const graba = async (ms) => { G.l = []; G.r = []; G.on = true; await espera(ms); G.on = false; return mide(); };
  A.onEvents([], { arena: 'museo' }); // la sala con más eco
  r.normal = (await graba(1500)).agudos;
  A.setPaused(true); await espera(2500); r.pausa = (await graba(1500)).agudos;
  A.volumes.music = 0; await espera(400); A.play('ko', { force: true }); r.fuga = (await graba(900)).rms;
  A.setPaused(false); await espera(300); A.play('ko', { force: true }); r.ko = (await graba(900)).rms; A.volumes.music = 0.7; A.endMatch(); await espera(300);
  const antes = A.debug().tocados, txt = 'Mira, carnal: la fábrica del Genérico saca diez mil gorras iguales por día, y ninguna tiene chiste. ¿Le entras o te da miedo? ¡Órale pues, que se nos hace tarde y la cabra ya anda suelta!';
  const b = A.babble('osote', txt); let prev = 0; r.sube = true; r.visto = [];
  const t0 = performance.now(); while (performance.now() - t0 < b.dur * 1000 + 300) { const v = b.visible(); if (v < prev) r.sube = false; prev = v; await espera(50); }
  r.silabas = A.debug().tocados - antes; r.vocales = (txt.match(/[aeiouáéíóú]+/gi) || []).length; r.dur = b.dur; r.fin = prev === txt.length;
  const c = A.babble('desconocido', 'Hola, ¿qué tal?'); r.raro = c.dur; c.stop();
  A.music(null); await espera(1200); r.callada = A.debug().musica;
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); await espera(400); r.oculta = A.debug().estado;
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); await espera(400); r.vuelve = A.debug().estado;
  r.err = A.debug().errores; return r;
});
ok(d.ultima === 'jefe' && d.final === 'batalla_c' && !d.callada, `cambios de tema: gana la última petición (${d.ultima}, ${d.final}) y music(null) calla`);
ok(!d.poca && d.mucha && !d.nada, 'la tensión entra y sale');
ok(d.memoria.length <= 4, `temas en memoria: ${d.memoria.join(', ')}`);
ok(d.pausa < d.normal - 20, `en pausa la música se va detrás de la pared (arriba de 2 kHz: ${(d.pausa - d.normal).toFixed(1)} dB)`);
ok(d.fuga < d.ko - 40, `en pausa no se cuelan los efectos (${d.fuga.toFixed(0)} contra ${d.ko.toFixed(0)} dBFS)`);
ok(d.sube && d.fin && Math.abs(d.silabas - d.vocales) <= 3, `balbuceo largo: ${d.silabas} sílabas de ${d.vocales}, ${d.dur.toFixed(1)} s, el texto avanza parejo`);
ok(d.oculta === 'suspended' && d.vuelve === 'running', `pestaña oculta: ${d.oculta} → ${d.vuelve}`);
ok(!d.err.length, `sin errores tragados ${d.err[0] || ''}`);
const cons = consola.filter((c) => !/ScriptProcessor/.test(c));
ok(!cons.length, `consola limpia ${cons.slice(0, 3).join(' | ')}`);

await nav.close(); srv.close();
console.log(fallas.length ? `\n${fallas.length} FALLAS:\n  ` + fallas.join('\n  ') : '\nTODO BIEN');
process.exit(fallas.length ? 1 : 0);
