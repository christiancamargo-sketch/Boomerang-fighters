// ─────────────────────────────────────────────────────────────────────────────
// GORRAZO · motor de audio (WebAudio, sin dependencias).
//
//   await audio.init(loader, manifiesto?)   loader(archivo, entrada) -> ArrayBuffer (o promesa)
//   Si no se pasa el manifiesto, se pide con loader('manifiesto.json').
//
// Reglas de la casa
// - Nada aquí lanza errores: sin audio (pruebas, permisos, navegador raro) todo queda en silencio.
// - El AudioContext se crea hasta el primer toque: así iOS suena y Chrome no llena la consola de avisos.
//   Mientras tanto se decodifica con un OfflineAudioContext.
// - La música vive en archivos [cola][loop][principio] y se repite con loopStart/loopEnd: el retardo
//   que mete cada decodificador de MP3 no se nota. Los efectos corrigen ese retardo con un clic de
//   referencia que va al principio de cada sprite.
// ─────────────────────────────────────────────────────────────────────────────
import { ARENA, JEFES, PEGA_JEFE, PRESTADAS, TECNICAS, reglaDe, CARTA_SUENA } from './mapa.js';
import { sonidosFut } from './cascarita.js';
import { teje, camaDe } from './ambiente.js';

const W = typeof window !== 'undefined' ? window : globalThis;
const AC = () => W.AudioContext || W.webkitAudioContext || null;
const OAC = () => W.OfflineAudioContext || W.webkitOfflineAudioContext || null;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
const ya = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;

const MAX_VOCES = 28;       // sonidos a la vez
const MAX_TEMAS = 3;        // temas decodificados en memoria (≈ 20 MB cada uno)
const BASE = { music: 1.05, sfx: 1.55, voice: 1.45 }; // nivel de cada bus con el volumen al 100 %

let ctx = null, off = null;       // contexto real y el de decodificar antes del primer toque
let N = null;                     // nodos fijos
let man = null, cargar = null;
let arrancado = null;             // promesa de init
let pausado = false, tension = 0, oculto = false, calidadAlta = true;
let salaActual = '';
const sonidos = new Map();        // nombre -> { def, sp }
const sprites = new Map();        // nombre -> { ent, buf, corr, prom }
const pistas = new Map();         // nombre -> entrada de música
const temas = new Map();          // nombre -> { buf, prom, uso }
const voces = new Set();
const lazos = new Set();
const ultimo = new Map();         // nombre -> { t, i }
const vol = { master: 0.9, music: 0.7, sfx: 0.9, voice: 0.9 };
const diag = { errores: [], sinMapa: new Set(), tocados: 0, saltados: 0 };

function seguro(fn, si = undefined) {
  return function (...a) {
    try { return fn.apply(this, a); } catch (e) { anota(e); return typeof si === 'function' ? si() : si; }
  };
}
const mudo = () => ({ dur: 0, visible: () => 1e9, stop() {}, set() { return this; } });
function anota(e) { if (diag.errores.length < 50) diag.errores.push(String((e && e.stack) || e)); }

// ── Carga ────────────────────────────────────────────────────────────────────
async function trae(ent) {
  let r = null;
  try { r = await cargar(ent.file, ent); } catch { /* se intenta por nombre */ }
  if (!r) r = await cargar(ent.name, ent);
  if (r && r.buffer instanceof ArrayBuffer) r = r.buffer.slice(r.byteOffset, r.byteOffset + r.byteLength); // Uint8Array
  return r;
}

function decodifica(ab) {
  let c = ctx;
  if (!c) {
    const O = OAC();
    if (!O) return Promise.reject(new Error('sin WebAudio'));
    c = off || (off = new O(1, 1, 48000)); // 48 kHz: lo que usan casi todos los celulares
  }
  const copia = ab.slice(0); // decodeAudioData se queda con el original
  return new Promise((ok, no) => {
    const p = c.decodeAudioData(copia, ok, (e) => no(e || new Error('no se pudo decodificar')));
    if (p && p.then) p.then(ok, no);
  });
}

function cargaSprite(nombre) {
  const s = sprites.get(nombre);
  if (!s) return Promise.resolve(null);
  if (!s.prom) {
    s.prom = trae(s.ent).then(decodifica).then((buf) => {
      const d = buf.getChannelData(0), n = Math.min(d.length, Math.ceil((s.ent.click + 0.1) * buf.sampleRate));
      let k = 0, m = 0;
      for (let i = 0; i < n; i++) { const a = Math.abs(d[i]); if (a > m) { m = a; k = i; } }
      s.corr = m > 0.25 ? k / buf.sampleRate - s.ent.click : 0;
      s.buf = buf;
      for (const l of lazos) l._enciende();
      return s;
    }).catch((e) => { anota(e); s.prom = null; return null; });
  }
  return s.prom;
}

function cargaTema(nombre) {
  const ent = pistas.get(nombre);
  if (!ent) return Promise.resolve(null);
  let t = temas.get(nombre);
  if (!t) temas.set(nombre, t = { ent, buf: null, prom: null, uso: 0 });
  t.uso = ya();
  if (!t.prom) {
    t.prom = trae(ent).then(decodifica).then((buf) => {
      t.buf = buf;
      t.ini = 0;
      if (ent.type === 'stinger') { // los remates arrancan en su primer sonido
        const d = buf.getChannelData(0), n = Math.min(d.length, buf.sampleRate * 0.2);
        let i = 0;
        while (i < n && Math.abs(d[i]) < 0.004) i++;
        t.ini = i < n ? Math.max(0, i / buf.sampleRate - 0.002) : 0;
      }
      limpiaTemas();
      return t;
    }).catch((e) => { anota(e); temas.delete(nombre); return null; });
  }
  return t.prom;
}

function limpiaTemas() {
  const l = [...temas.entries()].filter(([n, t]) => t.buf && t.ent.type === 'music' && n !== M.pide && n !== (M.act && M.act.nombre) && !(M.ten && n === 'tension'));
  l.sort((a, b) => a[1].uso - b[1].uso);
  let hay = [...temas.values()].filter((t) => t.buf && t.ent.type === 'music').length;
  for (const [n] of l) { if (hay <= MAX_TEMAS) break; temas.delete(n); hay--; }
}

// ── Contexto y nodos fijos ───────────────────────────────────────────────────
function crea() {
  if (ctx) return ctx;
  const A = AC();
  if (!A) return null;
  try { ctx = new A({ latencyHint: 'interactive' }); } catch { try { ctx = new A(); } catch { ctx = null; } }
  if (!ctx) return null;
  const g = (v, a) => { const n = ctx.createGain(); n.gain.value = v; if (a) n.connect(a); return n; };
  N = {};
  // última red: que un montón de golpes juntos no truene
  N.lim = ctx.createDynamicsCompressor();
  N.lim.threshold.value = -5; N.lim.knee.value = 3; N.lim.ratio.value = 14; N.lim.attack.value = 0.002; N.lim.release.value = 0.12;
  N.fin = g(0.8, ctx.destination); // compensa la ganancia automática del compresor de los navegadores
  N.lim.connect(N.fin);
  N.sube = g(1.6, N.lim); // sonoridad final: cerca de -17 LUFS en partida
  N.master = g(1, N.sube);
  N.music = g(1, N.master); N.sfx = g(1, N.master); N.voice = g(1, N.master);
  N.filtro = ctx.createBiquadFilter(); N.filtro.type = 'lowpass'; N.filtro.frequency.value = 20000; N.filtro.Q.value = 0.5; N.filtro.connect(N.music);
  N.duck = g(1, N.filtro);
  N.temas = g(1, N.duck);
  N.lazos = g(1, N.sfx);
  N.juego = g(1, N.sfx);
  N.envio = g(0);
  if (ctx.createConvolver) { N.sala = ctx.createConvolver(); N.sala.normalize = true; N.envio.connect(N.sala); N.sala.connect(N.sfx); }
  aplicaVol(0.001);
  ctx.onstatechange = seguro(() => { if (ctx.state === 'running') alCorrer(); });
  return ctx;
}

const curva = (v) => v * v; // el deslizador se siente parejo
function aplicaVol(t = 0.08) {
  if (!ctx) return;
  const p = (n, v) => traza(n.gain, [t, v]);
  p(N.master, oculto ? 0 : curva(vol.master));
  p(N.music, curva(vol.music) * BASE.music);
  p(N.sfx, curva(vol.sfx) * BASE.sfx);
  p(N.voice, curva(vol.voice) * BASE.voice);
}

function alCorrer() {
  for (const l of lazos) l._enciende();
  ponCama();
  if (M.pide && !M.act) ponMusica(M.pide, M.opc || {});
  if (salaActual) { const s = salaActual; salaActual = ''; ponSala(s); }
}

/**
 * Rampas de los buses y de los temas: traza(param, [segundos desde ahora, valor], …).
 * Van ancladas en el tiempo a propósito: Chromium no avanza setTargetAtTime en un nodo por el que no pasa
 * nada, y al llegar el siguiente sonido la rampa empezaba tarde (en pausa se colaba el ataque de los golpes).
 * El valor actual se calcula aquí porque no todos los navegadores lo reportan en .value.
 */
const rampas = new WeakMap();
function vale(p, t) {
  const l = rampas.get(p);
  if (!l) return p.value;
  if (t <= l[0][0]) return l[0][1];
  for (let i = 1; i < l.length; i++) if (t < l[i][0]) { const [t0, v0] = l[i - 1], [t1, v1] = l[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0); }
  return l[l.length - 1][1];
}
function traza(p, ...pts) {
  const t = ctx.currentTime, l = [[t, vale(p, t)]];
  p.cancelScheduledValues(t);
  p.setValueAtTime(l[0][1], t);
  for (const [dt, v] of pts) { const q = Math.max(t + dt, l[l.length - 1][0] + 0.001); p.linearRampToValueAtTime(v, q); l.push([q, v]); }
  rampas.set(p, l);
}

const corre = () => !!ctx && ctx.state === 'running';

function gesto() {
  if (oculto) return;
  audio.unlock();
}

function visibilidad() {
  const h = typeof document !== 'undefined' && document.visibilityState === 'hidden';
  if (h === oculto) return;
  oculto = h;
  if (!ctx) return;
  aplicaVol(0.06);
  if (h) setTimeout(() => { if (oculto && ctx.state === 'running') ctx.suspend().catch(() => {}); }, 120);
  else ctx.resume().catch(() => {});
}

// ── Reverberación de la arena ────────────────────────────────────────────────
function ponSala(arena) {
  if (arena === salaActual) return;
  salaActual = arena;
  if (!ctx || !N.sala) return;
  const [t60, cuanto] = (ARENA[arena] && ARENA[arena].sala) || [0.5, 0];
  if (!calidadAlta || !cuanto) { N.cuanto = 0; traza(N.envio.gain, [0.1, 0]); return; }
  const sr = ctx.sampleRate, n = Math.ceil(sr * t60), b = ctx.createBuffer(2, n, sr);
  let s = 12345;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let lp = 0, env = 1;
    const baja = Math.pow(10, -3 / n), sube = sr * 0.004;
    for (let i = 0; i < n; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const u = i / n, k = 0.75 - 0.6 * u; // la cola se va apagando de agudos
      lp += k * ((s / 0x3fffffff - 1) - lp);
      env *= baja;
      d[i] = lp * env * (i < sube ? i / sube : 1);
    }
  }
  N.sala.buffer = b;
  N.cuanto = cuanto;
  traza(N.envio.gain, [0.1, pausado ? 0 : cuanto]);
}

// ── Efectos ──────────────────────────────────────────────────────────────────
function panoramica(p, destino) {
  if (ctx.createStereoPanner) {
    const n = ctx.createStereoPanner();
    n.pan.value = p;
    n.connect(destino);
    return { nodo: n, pon: (v) => n.pan.setTargetAtTime(clamp(v, -1, 1), ctx.currentTime, 0.03) };
  }
  return { nodo: destino, pon() {} };
}

const media = { w: 13, d: 8 }; // medio ancho y medio fondo de la arena
const panDe = (o) => clamp(num(o.pan, num(o.x, 0) / media.w * 0.75), -1, 1);
const lejos = (o) => 1 - 0.18 * clamp((media.d - num(o.z, media.d)) / (2 * media.d), 0, 1); // al fondo, un poco más quedito

function toca(nombre, o = {}) {
  const s = sonidos.get(nombre);
  if (!s) { diag.sinMapa.add('sonido:' + nombre); return null; }
  if (!corre()) return null;
  if (!s.sp.buf) { cargaSprite(s.sp.ent.name); return null; }
  const R = reglaDe(nombre), t = ctx.currentTime, cuando = t + Math.max(0, num(o.delay, 0));
  let u = ultimo.get(nombre);
  if (!u) ultimo.set(nombre, u = { t: -9, i: -1 });
  if (!o.force && Math.abs(cuando - u.t) < R.gap) { diag.saltados++; return null; }
  // límites: por nombre y en total, sin tirar nada más importante
  let mismos = 0, viejo = null, peor = null;
  if (!o.libre) for (const v of voces) {
    if (v.nombre === nombre) { mismos++; if (!viejo || v.t < viejo.t) viejo = v; }
    if (!peor || v.pri < peor.pri || (v.pri === peor.pri && v.t < peor.t)) peor = v;
  }
  if (mismos >= num(o.max, R.max) && viejo) viejo.stop(0.02);
  else if (!o.libre && voces.size >= MAX_VOCES) { if (peor.pri > R.pri) { diag.saltados++; return null; } peor.stop(0.02); }

  const v = s.def.v;
  let i = o.i != null ? o.i % v.length : (Math.random() * v.length) | 0;
  if (o.i == null && v.length > 1 && i === u.i) i = (i + 1) % v.length;
  u.i = i; u.t = cuando;
  const [ini, dur] = v[i];
  const rate = clamp(num(o.rate, 1) * (1 + (Math.random() * 2 - 1) * R.tono), 0.25, 4);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = s.sp.buf;
  src.playbackRate.value = rate;
  g.gain.value = Math.max(0, num(o.vol, 1)) * s.def.gain * lejos(o);
  const bus = o.bus ? N[o.bus] : s.sp.ent.name === 'voces' ? N.voice : s.sp.ent.name === 'fx_ui' ? N.sfx : N.juego;
  const pan = panoramica(panDe(o), bus);
  src.connect(g); g.connect(pan.nodo);
  if (s.sp.ent.name === 'fx_juego' || s.sp.ent.name === 'fx_jefes') g.connect(N.envio);
  const voz = {
    nombre, viva: true, pri: R.pri, t: cuando, dur: dur / rate, src, g,
    stop(f = 0.03) {
      if (!voz.viva) return;
      voz.viva = false; voces.delete(voz);
      const q = ctx.currentTime;
      try { g.gain.setTargetAtTime(0, q, f / 3 + 0.001); src.stop(q + f + 0.01); } catch { /* ya terminó */ }
    },
    set(p) { if (p.vol != null) g.gain.setTargetAtTime(p.vol * s.def.gain, ctx.currentTime, 0.03); if (p.x != null || p.pan != null) pan.pon(panDe(p)); if (p.rate) src.playbackRate.setTargetAtTime(p.rate, ctx.currentTime, 0.03); },
  };
  src.onended = () => { voz.viva = false; voces.delete(voz); try { src.disconnect(); g.disconnect(); if (pan.nodo !== bus) pan.nodo.disconnect(); } catch { /* nada */ } };
  src.start(cuando, Math.max(0, ini + s.sp.corr), dur);
  if (!o.libre) voces.add(voz);
  diag.tocados++;
  return voz;
}

/** Sonido continuo. Se puede pedir antes del primer toque: arranca solo cuando se pueda. */
function lazo(nombre, o = {}) {
  const L = {
    nombre, vivo: true, vol: num(o.vol, 1), rate: num(o.rate, 1), x: o.x, pan: o.pan, src: null,
    _enciende() {
      const s = sonidos.get(nombre);
      if (L.src || !L.vivo || !corre() || !s) return;
      if (!s.sp.buf) { cargaSprite(s.sp.ent.name); return; }
      const [ini, dur] = s.def.v[0], a = Math.max(0, ini + s.sp.corr);
      L.src = ctx.createBufferSource(); L.g = ctx.createGain();
      L.src.buffer = s.sp.buf; L.src.loop = true; L.src.loopStart = a; L.src.loopEnd = a + dur;
      L.src.playbackRate.value = L.rate;
      L.g.gain.value = 0;
      L.g.gain.setTargetAtTime(L.vol * s.def.gain, ctx.currentTime, num(o.fade, 0.06));
      L.p = panoramica(panDe(L), N.lazos);
      L.src.connect(L.g); L.g.connect(L.p.nodo);
      L.src.start(0, a);
      L.def = s.def;
    },
    set(p = {}) {
      if (!L.vivo) return L;
      if (p.vol != null) L.vol = p.vol;
      if (p.rate != null) L.rate = clamp(p.rate, 0.25, 4);
      if (p.x != null) L.x = p.x;
      if (p.pan != null) L.pan = p.pan;
      if (L.src) {
        const t = ctx.currentTime;
        if (p.vol != null) L.g.gain.setTargetAtTime(L.vol * L.def.gain, t, 0.05);
        if (p.rate != null) L.src.playbackRate.setTargetAtTime(L.rate, t, 0.05);
        if (p.x != null || p.pan != null) L.p.pon(panDe(L));
      }
      return L;
    },
    stop(f = 0.12) {
      if (!L.vivo) return;
      L.vivo = false; lazos.delete(L);
      if (L.src) { const t = ctx.currentTime, { src, g, p } = L; g.gain.setTargetAtTime(0, t, f / 3 + 0.001); src.stop(t + f + 0.05); src.onended = () => { try { src.disconnect(); g.disconnect(); if (p.nodo !== N.lazos) p.nodo.disconnect(); } catch { /* nada */ } }; }
    },
  };
  L.set = seguro(L.set, () => L); L.stop = seguro(L.stop); L._enciende = seguro(L._enciende);
  lazos.add(L);
  L._enciende();
  return L;
}

// ── Ambiente de la cancha: camas tejidas por código (ambiente.js) ────────────
const tejidos = new Map(), capas = new Map(); // tipo -> AudioBuffer · tipo -> { src, g }
let cama = {};                                // lo que debe estar sonando: { lluvia: .2, gente: .1 }
function tejido(k) {
  if (!tejidos.has(k)) { const sr = 24000, L = teje(k, sr), b = ctx.createBuffer(2, L[0].length, sr); L.forEach((d, c) => b.getChannelData(c).set(d)); tejidos.set(k, b); }
  return tejidos.get(k);
}
function ponCama(c = cama) {
  cama = c;
  if (!corre()) return; // al primer toque, alCorrer la vuelve a pedir
  const t = ctx.currentTime;
  for (const [k, o] of capas) if (!cama[k]) { capas.delete(k); o.g.gain.setTargetAtTime(0, t, 0.25); o.src.stop(t + 1.4); o.src.onended = () => { try { o.src.disconnect(); o.g.disconnect(); } catch { /* nada */ } }; }
  for (const k in cama) {
    let o = capas.get(k);
    if (!o) { o = { src: ctx.createBufferSource(), g: ctx.createGain() }; o.src.buffer = tejido(k); o.src.loop = true; o.g.gain.value = 0; o.src.connect(o.g); o.g.connect(N.lazos); o.src.start(t, Math.random() * o.src.buffer.duration); capas.set(k, o); }
    o.g.gain.setTargetAtTime(cama[k], t, 0.7);
  }
}
/** Trueno lejano: acompaña al relámpago, un poco después de la luz. */
function truena(v = 0.5) {
  if (!corre() || pausado) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = tejido('trueno'); s.playbackRate.value = 0.86 + Math.random() * 0.3; g.gain.value = v; s.connect(g); g.connect(N.lazos); s.start(ctx.currentTime + 0.5 + Math.random() * 0.7);
  s.onended = () => { try { s.disconnect(); g.disconnect(); } catch { /* nada */ } };
}

// ── Música ───────────────────────────────────────────────────────────────────
const M = { rem: null, pide: null, opc: null, act: null, ten: null, turno: 0, duckHasta: 0, duckN: 0 };

function prende(t, cuando, fade, nivel = 1) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = t.buf; src.loop = true; src.loopStart = t.ent.loopStart; src.loopEnd = t.ent.loopEnd;
  g.gain.value = 0;
  const falta = cuando - ctx.currentTime;
  traza(g.gain, [falta, 0], [falta + Math.max(0.004, fade), nivel * t.ent.gain]);
  src.connect(g); g.connect(N.temas);
  src.start(cuando, t.ent.loopStart);
  return { nombre: t.ent.name, ent: t.ent, src, g, t0: cuando };
}

function apaga(p, fade) {
  if (!p) return;
  const t = ctx.currentTime;
  traza(p.g.gain, [Math.max(0.01, fade), 0]);
  p.src.stop(t + fade + 0.05);
  p.src.onended = () => { try { p.src.disconnect(); p.g.disconnect(); } catch { /* nada */ } };
}

function ponMusica(nombre, opc = {}) {
  M.pide = nombre || null; M.opc = opc;
  const turno = ++M.turno, fade = num(opc.fade, 0.8);
  if (nombre && !pistas.has(nombre) && man) { diag.sinMapa.add('música:' + nombre); return; }
  if (!nombre) { if (ctx && M.act) { apaga(M.act, fade); M.act = null; quitaTension(fade); } return; }
  if (M.act && M.act.nombre === nombre && !opc.restart) return;
  cargaTema(nombre).then((t) => {
    if (!t || turno !== M.turno || !corre()) return; // llegó otra petición o aún no hay permiso
    apaga(M.act, fade);
    quitaTension(fade);
    M.act = prende(t, ctx.currentTime + 0.02, M.act === null && fade > 0.3 ? 0.02 : fade * 0.6);
    limpiaTemas();
    if (nombre.startsWith('batalla') || nombre === 'jefe') setTimeout(() => { if (M.pide === nombre) cargaTema('tension'); }, 2500);
    if (tension > 0) ponTension(tension);
  }).catch(anota);
}

function quitaTension(fade = 0.5) { if (M.ten) { apaga(M.ten, fade); M.ten = null; } }

/**
 * 0 = tema normal, 1 = pura tensión. Hasta 0.3 solo apura el tema; de ahí a 0.6 lo releva la pista de
 * tensión (otra tonalidad y otro tempo: encimadas a medias se estorban). Entra en el siguiente tiempo.
 */
function ponTension(v) {
  if (!corre() || !M.act) return;
  const t = ctx.currentTime, a = M.act, m = clamp((v - 0.3) / 0.3, 0, 1);
  const entra = () => traza(a.g.gain, [0.4, a.ent.gain * Math.cos(m * Math.PI / 2)]);
  a.src.playbackRate.setTargetAtTime(1 + 0.03 * v, t, 0.4);
  if (m <= 0) { quitaTension(0.8); entra(); return; }
  const velT = 1 + 0.06 * clamp((v - 0.6) / 0.4, 0, 1);
  if (M.ten) {
    traza(M.ten.g.gain, [0.4, M.ten.ent.gain * Math.sin(m * Math.PI / 2)]);
    M.ten.src.playbackRate.setTargetAtTime(velT, t, 0.5);
    entra();
    return;
  }
  cargaTema('tension').then((b) => {
    if (!b || M.ten || tension <= 0.3 || M.act !== a || !corre()) return;
    const q = ctx.currentTime + 0.03, beat = 60 / (a.ent.bpm || 100), falta = beat - ((q - a.t0) % beat);
    M.ten = prende(b, q + falta, 0.25, Math.sin(clamp((tension - 0.3) / 0.3, 0, 1) * Math.PI / 2));
    M.ten.src.playbackRate.setValueAtTime(velT, q + falta);
    setTimeout(seguro(() => { if (M.ten && M.act === a) entra(); }), falta * 1000); // el tema se va hasta que la tensión ya sonó
  }).catch(anota);
}

function agacha(cuanto = 0.5, dur = 0.4) {
  if (!corre()) return;
  const t = ctx.currentTime, n = clamp(1 - cuanto, 0, 1);
  if (t < M.duckHasta && n > M.duckN + 0.02 && t + dur < M.duckHasta + 0.3) return; // ya hay uno más hondo
  M.duckHasta = t + dur; M.duckN = n;
  traza(N.duck.gain, [0.03, n], [Math.max(0.05, dur), n], [dur + 0.45, 1]);
}

function remate(nombre, o = {}) {
  if (!pistas.has(nombre)) { diag.sinMapa.add('remate:' + nombre); return mudo(); }
  if (M.rem && !M.rem.cortado && M.rem.nombre === nombre) return M.rem; // ya está sonando (matchEnd y la pantalla de resultados piden el mismo)
  if (M.rem) M.rem.stop(); // uno a la vez: con una revancha rápida se encimaban
  const h = { nombre, stop() { h.cortado = true; if (h.src) { try { h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); h.src.stop(ctx.currentTime + 0.3); } catch { /* ya terminó */ } } }, dur: pistas.get(nombre).dur };
  M.rem = h;
  cargaTema(nombre).then((t) => {
    if (!t || h.cortado || !corre()) { if (M.rem === h) M.rem = null; return; }
    const src = ctx.createBufferSource(), g = ctx.createGain(), q = ctx.currentTime + Math.max(0, num(o.delay, 0));
    src.buffer = t.buf; g.gain.value = num(o.vol, 1) * t.ent.gain;
    src.connect(g); g.connect(N.filtro);
    src.start(q, t.ini);
    src.onended = () => { if (M.rem === h) M.rem = null; try { src.disconnect(); g.disconnect(); } catch { /* nada */ } };
    h.src = src; h.g = g;
    agacha(num(o.duck, 0.85), num(o.delay, 0) + (t.ent.dur || 2) * 0.72);
  }).catch(anota);
  return h;
}

// ── Voces de juguete ─────────────────────────────────────────────────────────
const quienHabla = (id) => {
  if (sonidos.has('v_' + id)) return [id, 1];
  if (PRESTADAS[id]) return PRESTADAS[id];
  return ['narrador', 1];
};

/**
 * Balbuceo para un texto. Regresa { dur, visible(), stop() }: visible() dice cuántas letras del texto ya
 * deben verse, así la caja de diálogo escribe al ritmo de la voz (funciona igual sin audio).
 */
function balbucea(id, texto, o = {}) {
  const [quien, tono] = quienHabla(id), txt = String(texto || '');
  const sp = sprites.get('voces'), vel = ((sp && sp.ent.quien && sp.ent.quien[quien]) || 11) * num(o.speed, 1);
  const paso = 1 / vel, marcas = [], letras = [...txt];
  let t = 0, grupo = '', dentro = false;
  const pregunta = /\?/.test(txt), grita = /!/.test(txt);
  letras.forEach((c, i) => {
    const vocal = /[aeiouáéíóúü]/i.test(c);
    if (vocal && !dentro) { marcas.push([t, i, grupo + c]); t += paso; grupo = ''; dentro = true; }
    else if (!vocal) {
      dentro = false;
      if (/[a-zñ0-9]/i.test(c)) { grupo += c; if (/[0-9]/.test(c)) { marcas.push([t, i, c]); t += paso; } }
      else { grupo = ''; t += /[.…!?]/.test(c) ? 0.24 : /[,;:—]/.test(c) ? 0.13 : 0.02; }
    }
  });
  const dur = Math.max(t, 0.05), t0 = ya(), sonando = [];
  let reloj = 0, sig = 0;
  const h = {
    dur, cortado: false,
    visible() {
      if (h.cortado) return letras.length;
      const s = ya() - t0;
      if (s >= dur) return letras.length;
      let k = 0;
      for (const [q, i] of marcas) { if (q <= s) k = i + 1; else break; }
      return k;
    },
    stop() { h.cortado = true; clearInterval(reloj); for (const v of sonando) if (v) v.stop(0.02); },
  };
  if (corre() && sp && !sp.buf) cargaSprite('voces');
  // las sílabas se agendan un poco por delante: un texto largo no ocupa cientos de nodos
  const n = marcas.length;
  const agenda = seguro(() => {
    const s = ya() - t0;
    while (sig < n && marcas[sig][0] < s + 0.35) {
      const k = sig++, [q, , sil] = marcas[k];
      if (q < s - 0.12) continue; // se durmió la pestaña: no se amontonan
      let h32 = 7;
      for (const c of sil.toLowerCase()) h32 = (h32 * 31 + c.charCodeAt(0)) >>> 0;
      const fin = pregunta && k >= n - 2 ? 1 + 0.09 * (k - (n - 3)) : k === n - 1 && !grita ? 0.95 : 1;
      if (sonando.length > 6) sonando.shift();
      sonando.push(toca('v_' + quien, { i: h32, delay: Math.max(0, q - s), vol: num(o.vol, 1) * (grita ? 1.2 : 1) * (k % 3 ? 0.88 : 1), rate: tono * num(o.rate, 1) * fin, pan: num(o.pan, 0), libre: true, force: true }));
    }
    if (sig >= n) clearInterval(reloj);
  });
  if (n && AC()) { reloj = setInterval(agenda, 90); agenda(); }
  return h;
}

function gestoVoz(id, tipo, o = {}) { const [q, tono] = quienHabla(id); return toca(`${tipo}_${q}`, { ...o, rate: tono * num(o.rate, 1) }); }

// ── Partida: eventos de la simulación → sonido ───────────────────────────────
const P = { gente: [], racha: new Map(), gorras: new Map(), pasos: [], ronda: -1, final: false, arena: '', tic: 0, oro: 0, banda: null, laser: null, dron: null, fin: 0, cab: null };
const voz = (i) => (P.gente[i] && P.gente[i].char) || null;
/** Lo tuyo se oye un poco más que lo de los demás (solo si se dijo quién es local). */
const mio = (i) => (P.gente.some((g) => g && g.local) && i >= 0 && i < 8 && !(P.gente[i] && P.gente[i].local) ? 0.72 : 1);

function esFinal(S) {
  if (!S || !S.players || !['gorrazo', 'equipos', 'reta', 'diario'].includes(S.mode) || S.stage) return false;
  const vivos = new Set();
  for (const p of S.players) if (p.alive && !p.benched) vivos.add(num(p.team, p.i));
  return vivos.size <= 1;
}

const HAZ = {
  throw(e) {
    if (e.i >= 100) return toca('foe_lanza', e);
    const c = num(e.charge, 0.3);
    return toca(c > 0.55 ? 'throw_fuerte' : 'throw', { ...e, vol: (0.75 + 0.35 * c) * mio(e.i), rate: e.i === 99 ? 0.8 : 1.04 - 0.08 * c });
  },
  catch(e) { return toca(e.dash ? 'catch_perfecto' : 'catch', { ...e, vol: mio(e.i) }); },
  bounce(e, S, A) { const r = A.rebote; return toca(r[Math.random() < 0.7 ? 0 : r.length - 1], e); },
  clank(e) { toca('clank', e); },
  deflect(e) { toca('deflect', { ...e, vol: e.ret ? 1.1 : 0.85, rate: e.ret ? 1.05 : 1 }); if (e.ret) toca('crowd_ooh', { delay: 0.1, vol: 0.5 }); },
  recall(e) { toca('recall', { ...e, vol: 0.8 * mio(e.i) }); },
  capGround(e) { toca('cap_ground', e); },
  dash(e) { toca('dash', { ...e, vol: mio(e.i) }); },
  hit(e) { toca('swing', { ...e, vol: mio(e.i) }); },
  shove(e) { if (!e.what) return toca('swing', { ...e, rate: 0.85, vol: 0.8 * mio(e.i) }); return e.what === 2 ? toca('clank', { ...e, vol: 0.6, rate: 1.1 }) : toca('shove', e); },
  ko(e, S) {
    const t = ya(), r = P.racha.get(e.by);
    const n = e.by >= 0 && r && t - r.t < 3.5 ? r.n + 1 : 1;
    if (e.by >= 0) P.racha.set(e.by, { t, n });
    const fin = !P.final && esFinal(S);
    if (fin) { P.final = true; toca('ko_final', { x: num(e.x, 0) * 0.4 }); agacha(0.8, 1.0); toca('crowd_cheer', { delay: 0.55, vol: 0.8 }); }
    else { toca('ko', { ...e, rate: Math.min(1.25, 1 + 0.06 * (n - 1)) }); agacha(0.35, 0.28); if (n >= 2) toca('combo', { delay: 0.12, rate: Math.min(1.5, 1 + 0.122 * (n - 2)) }); if (n === 3) toca('crowd_cheer', { delay: 0.25, vol: 0.7 }); }
    if (voz(e.v)) gestoVoz(voz(e.v), 'dolor', { x: e.x, delay: 0.03, vol: 0.8 * (fin ? 0.6 : 1) });
  },
  oops(e) { toca('oops', e); toca('crowd_ooh', { delay: 0.12, vol: 0.6 }); },
  fall(e) { toca('fall', e); },
  shieldBreak(e) { toca('shield_break', e); },
  canSpawn(e) { toca('can_spawn', e); },
  canGone(e) { toca('can_gone', e); },
  canTake(e) { toca('can_take', { ...e, vol: 0.85 * mio(e.i) }); if (TECNICAS[e.type]) toca(TECNICAS[e.type], { x: e.x, delay: 0.16, vol: mio(e.i) }); },
  powerLost(e) { toca('poder_perdido', e); },
  marked(e) { toca('marcado', { vol: mio(e.by) }); },
  steal(e) { toca('robo', e); },
  puddle(e) { if (e.st === 'end') return; if (e.st === 'boom') return toca('paint_ko', { ...e, vol: 0.8, rate: 1.08 }); toca(e.kind === 'coffee' ? 'cafe' : 'puddle', e); },
  tagWall(e) { toca('tag_wall', e); },
  spray(e) { toca('spray', { ...e, vol: 0.7 }); },
  dropWarn(e) { toca('drop_warn', e); },
  dropLand(e) { toca('drop_land', e); agacha(0.4, 0.35); },
  hotPass(e) { toca('hot_pass', { ...e, rate: e.from < 0 ? 0.9 : 1 }); },
  hotBoom(e) { toca('hot_boom', e); agacha(0.75, 0.8); toca('crowd_ooh', { delay: 0.35, vol: 0.8 }); if (voz(e.v)) gestoVoz(voz(e.v), 'dolor', { x: e.x, delay: 0.05 }); },
  goldTake(e) { toca('gold_take', e); if (voz(e.i)) gestoVoz(voz(e.i), 'risa', { x: e.x, delay: 0.25, vol: 0.7 }); },
  goldLose(e) { toca('gold_lose', e); },
  goldReset(e) { toca('portal', { ...e, i: 1, vol: 0.6 }); },
  paintKo(e) { toca('paint_ko', { ...e, delay: 0.05 }); },
  respawn(e) { toca('respawn', { ...e, vol: mio(e.i) }); },
  // cartas locas y banqueta (mismos sonidos del manifiesto, a otro tono)
  cartas() { for (let k = 0; k < 3; k++) toca('swing', { delay: 0.04 + k * 0.09, rate: 0.72 + k * 0.1, force: true }); toca('page', { delay: 0.34, rate: 0.9 }); agacha(0.4, 1.2); },
  cartaSel(e) { toca('ui_move', { i: 0, rate: 0.88 + 0.13 * num(e.sel, 1), force: true }); },
  cartaElige(e) {
    toca('stamp', { delay: 0.14, rate: 0.82, vol: 1.2, force: true }); toca('drop_land', { delay: 0.15, rate: 1.2, vol: 0.6 }); agacha(0.55, 0.7); toca('crowd_ooh', { delay: 0.3, vol: 0.6 });
    const [n, r = 1, v = 1, c = 1, d = 0] = CARTA_SUENA[e.id] || []; for (let k = 0; n && k < c; k++) toca(n, { delay: 0.42 + k * d, rate: r * (1 + 0.06 * k), vol: v, force: true });
    if (voz(e.quien)) gestoVoz(voz(e.quien), 'risa', { delay: 0.5, vol: 0.8 });
  },
  truena(e) { toca('hot_boom', { x: e.x, rate: 1.32, vol: 0.6 }); toca('impacto', { x: e.x, vol: 0.8, delay: 0.01 }); agacha(0.35, 0.25); },
  banqueta(e) { toca('respawn', { x: e.x, rate: 1.3, vol: 0.55 * mio(e.i) }); if (P.gente[e.i] && P.gente[e.i].local) toca('ui_unlock', { delay: 0.12, vol: 0.6 }); },
  globo(e) { toca('throw', { x: e.x, rate: 0.74, vol: 0.55 * mio(e.i) }); },
  globoCae(e) { toca('puddle', { x: e.x, rate: 1.3, vol: 0.75 }); if (e.a && e.a.length) { toca('paint_ko', { x: e.x, rate: 1.4, vol: 0.45 }); if (voz(e.a[0])) gestoVoz(voz(e.a[0]), 'dolor', { x: e.x, rate: 1.18, vol: 0.35, delay: 0.03 }); } },
  sudden(e) { if (e.st === 1) { toca('sudden', {}); agacha(0.6, 1.0); toca('crowd_ooh', { delay: 0.3, vol: 0.7 }); } },
  countdown(e) { toca('cuenta', { rate: e.n <= 1 ? 1.122 : 1 }); agacha(0.4, 0.3); },
  go(e, S) { toca('ya', {}); agacha(0.45, 0.45); if (S && S.ball) toca('whistle', { delay: 0.05, vol: 0.7 }); },
  roundEnd(e, S) {
    if (S && S.stage) return;
    if (S && S.ball && (e.reason === 'tiempo' || e.reason === 'lado')) for (let k = 0; k < 3; k++) toca('whistle', { delay: k * 0.24, vol: 0.8, force: true }); // silbatazo final
    toca('round_end', { delay: P.final ? 0.35 : 0, vol: 0.8 });
    if (e.winner >= 0 || e.team >= 0) P.rem = remate('ronda_ganada', { delay: 0.55 });
    if (voz(e.winner)) gestoVoz(voz(e.winner), 'porra', { delay: 1.0 });
  },
  matchEnd(e, S) {
    if (P.fin && ya() - P.fin < 2) return; // el nivel de historia ya puso su remate
    P.fin = ya();
    if (P.rem) { P.rem.stop(); P.rem = null; }
    const g = S && S.players && S.players[e.winner], hay = !!S && !!S.players && S.players.some((p) => p.kind === 'human');
    const gano = P.gente.some((q) => q && q.local) ? P.gente.some((q, i) => q && q.local && (i === e.winner || ((S.mode === 'equipos' || S.mode === 'cascarita') && S.players[i] && S.players[i].team === e.team))) : (!hay || !g || g.kind === 'human' || e.team >= 0);
    remate(gano ? 'victoria' : 'derrota', { delay: 0.2 });
  },
  stage(e) { P.fin = ya(); remate(e.ok ? 'victoria' : 'derrota', { delay: 0.35 }); },
  retaNext() { toca('round_end', { rate: 1.12, vol: 0.7 }); toca('crowd_clap', { delay: 0.2, vol: 0.6 }); },
  lives(e) { toca('puntada', { vol: mio(e.i) }); },
  combo(e) { toca('combo', { vol: mio(e.i) }); },
  wave(e) { toca('wave', {}); },
  objective(e) { if (e.type === 'tutorial' && e.ok === false) return toca('no_aplica', {}); toca('objective', { rate: e.type === 'tutorial' ? 1.12 : 1 }); },
  // enemigos
  foeSpawn(e) { toca('foe_spawn', e); },
  foeHit(e) { toca('hit', { ...e, vol: 0.9 }); toca('bounce_madera', { ...e, delay: 0.01, rate: 0.85 }); },
  foeKo(e) { toca('foe_ko', { ...e, vol: e.cause === 'jefe' ? 0.5 : 1, rate: e.type === 'caja' ? 0.85 : e.type === 'dron' ? 1.2 : 1 }); },
  foeBlock(e) { toca('boss_block', e); },
  foeCrash(e) { toca('prop_roto', { ...e, vol: 0.7, rate: 0.9 }); },
  // utilería de los niveles
  propSpawn(e) { toca('foe_spawn', { ...e, rate: 1.3, vol: 0.7 }); },
  propHit(e) { toca('bounce_madera', { ...e, rate: 0.8, vol: 1.3 }); },
  propKo(e) { toca('prop_roto', e); },
  propNo(e) { toca('no_aplica', e); },
  propTake(e) { toca('gota', { ...e, rate: 1 + 0.5 * clamp(num(e.have, 0) / Math.max(1, num(e.need, 8)), 0, 1) }); },
  // jefes
  bossAct(e, S) {
    if (!JEFES.includes(e.type)) return;
    if (e.act === 'entra') { toca(e.type + '_ruge', {}); agacha(0.6, 1.1); }
  },
  bossHit(e) { toca(e.block ? 'boss_block' : 'boss_hit', e); if (!e.block) agacha(0.4, 0.3); },
  bossStun(e, S) { toca('boss_stun', { x: S && S.boss ? S.boss.x : 0, delay: 0.08 }); },
  bossPhase(e) { toca('boss_phase', e); agacha(0.7, 1.2); if (JEFES.includes(e.type)) toca(e.type + '_ruge', { x: e.x, delay: 0.35, rate: 1 + 0.05 * (num(e.phase, 2) - 1) }); },
  bossKo(e) { toca('boss_ko', { x: num(e.x, 0) * 0.4 }); agacha(0.95, 2.2); toca('crowd_cheer', { delay: 1.3 }); },
  partKo(e) { if (e.kind === 'valvula') { toca('vapor', e); toca('boss_block', { ...e, delay: 0.01 }); } else toca('foe_ko', e); },
  tele(e) { toca('tele', { ...e, vol: clamp(0.6 + 0.2 * num(e.r, 1), 0.6, 1), rate: e.kind === 'line' ? 1.12 : 1 }); },
  teleHit(e, S) {
    const b = e.by === 99 && S && S.boss && PEGA_JEFE[S.boss.type];
    toca(b || 'impacto', { ...e, vol: clamp(0.65 + 0.15 * num(e.r, 1.2), 0.65, 1) });
  },
  // peligros de arena
  portal(e) { toca('portal', { x: e.x, z: e.z, i: 0 }); if (e.x2 != null) toca('portal', { x: e.x2, z: e.z2, i: 1, delay: 0.12, force: true }); },
  press(e) { if (e.st === 'warn') toca('prensa_aviso', e); else if (e.st === 'down') toca('press', e); },
  laser(e) {
    if (e.st === 'warn') toca('laser_aviso', { z: e.z });
    else if (e.st === 'on') { toca('laser', { z: e.z }); if (!P.laser) P.laser = lazo('laser_loop'); }
    else if (P.laser) { P.laser.stop(0.1); P.laser = null; }
  },
  mandala(e) { toca('barra', { vol: e.st === 'warn' ? 0.7 : 1, rate: e.st === 'warn' ? 1.12 : 1 }); },
  jet(e) { toca('chorro_aviso', e); },
  gore(e) {
    if (e.st === 'warn') toca('cabra_balido', e);
    else if (e.st === 'run') P.cab = toca('cabra_galope', e);
    else if (e.st === 'crash') { toca('cabra_choque', e); agacha(0.4, 0.35); }
  },
};

Object.assign(HAZ, sonidosFut({ toca, agacha, remate, gestoVoz, voz, mio }));

/** Lo que no es un evento: giros de gorra, pasos, tic de la lata, segundos con la dorada, bandas… */
function continuo(S, A) {
  const t = ya();
  // gorras en el aire (máx. 4)
  const vivas = new Set();
  if (S.caps && S.phase === 'play') {
    for (const c of S.caps) {
      if (c.st === 'ground' || vivas.size >= 4) continue;
      vivas.add(c.id);
      const v = Math.hypot(num(c.vx, 0), num(c.vz, 0)), q = { x: c.x, rate: clamp(0.7 + v / 34, 0.7, 1.5) * (c.power === 'sticker' ? 0.72 : 1), vol: clamp(v / 14, 0.25, 1) };
      const l = P.gorras.get(c.id);
      if (l) l.set(q); else P.gorras.set(c.id, lazo('giro', q));
    }
  }
  for (const [id, l] of P.gorras) if (!vivas.has(id)) { l.stop(0.06); P.gorras.delete(id); }
  // pasos, por distancia recorrida
  if (S.players && S.phase === 'play') {
    S.players.forEach((p, i) => {
      const q = P.pasos[i] || (P.pasos[i] = { x: p.x, z: p.z, d: 0 }), d = Math.hypot(p.x - q.x, p.z - q.z);
      q.x = p.x; q.z = p.z;
      if (!p.alive || d > 0.6 || p.dash > 0) { q.d = 0; return; }
      q.d += d;
      if (q.d > 1.25) { q.d = 0; toca(A.paso, { x: p.x, z: p.z, vol: mio(i) }); }
    });
  }
  // lata caliente: el tic se acelera
  if (S.hot && S.hot.holder >= 0 && S.phase === 'play') {
    const u = clamp(S.hot.t / Math.max(1, S.hot.max || 15), 0, 1), cada = S.hot.t < 1.6 ? 0.085 : 0.16 + 0.55 * u;
    if (t - P.tic >= cada) { P.tic = t; const h = S.players[S.hot.holder]; toca('hot_tick', { x: h && h.x, i: P.ticI = 1 - (P.ticI || 0), rate: 1 + 0.45 * (1 - u), vol: 0.75 + 0.4 * (1 - u) }); }
  }
  if (S.gold && S.gold.holder >= 0 && S.phase === 'play' && t - P.oro >= 1) { P.oro = t; const h = S.players[S.gold.holder]; toca('gold_tick', { i: 0, x: h && h.x, rate: 1 + 0.25 * clamp((h ? num(h.score, 0) : 0) / 30, 0, 1) }); }
  const juega = S.phase === 'play' || S.phase === 'countdown';
  const quiere = (k, si, n, o) => { if (si && !P[k]) P[k] = lazo(n, o); else if (!si && P[k]) { P[k].stop(0.2); P[k] = null; } };
  quiere('banda', S.arena === 'fabrica' && juega, 'banda_loop', { vol: 0.8 });
  const dr = S.foes && S.phase === 'play' ? S.foes.find((f) => f.type === 'dron' && f.alive !== false) : null;
  quiere('dron', !!dr, 'dron_loop', { vol: 0.8 });
  if (dr && P.dron) P.dron.set({ x: dr.x });
  if (P.laser && S.phase !== 'play') { P.laser.stop(0.1); P.laser = null; }
  if (P.cab && S.hazards && S.hazards.goat && S.hazards.goat.st === 'run') P.cab.set({ x: S.hazards.goat.x });
  // tensión: muerte súbita, últimos 10 s o lata por tronar
  if (audio.autoTension) {
    let v = 0;
    if (S.phase === 'play') {
      if (S.sudden) v = S.sudden === 1 ? 0.6 : 1;
      if (S.timeLeft != null && S.timeLeft <= 10 && S.timeLeft > 0) v = Math.max(v, 1);
      if (S.hot && S.hot.t < 4) v = Math.max(v, 0.7);
      if (S.ball && S.ball.oro) v = 1; // gol de oro
    }
    if (v !== tension) audio.setTension(v);
  }
}

function eventos(evs, S) {
  const st = S || {};
  if (st.arena && st.arena !== P.arena) { P.arena = st.arena; ponSala(st.arena); }
  if (st.walls) { media.w = Math.max(4, Math.max(Math.abs(num(st.walls.x0, 13)), Math.abs(num(st.walls.x1, 13)))); media.d = Math.max(3, Math.abs(num(st.walls.z1, 8))); }
  if (st.round !== undefined && st.round !== P.ronda) { P.ronda = st.round; P.final = false; P.racha.clear(); P.pasos = []; }
  const A = ARENA[P.arena] || ARENA.popup;
  if (evs) {
    for (const e of evs) {
      const f = HAZ[e.e];
      if (!f) { diag.sinMapa.add('evento:' + e.e); continue; }
      try { f(e, st, A); } catch (x) { anota(x); }
    }
  }
  if (S) continuo(st, A);
}

function sueltaPartida() {
  for (const l of P.gorras.values()) l.stop(0.05);
  P.gorras.clear();
  for (const k of ['banda', 'laser', 'dron']) if (P[k]) { P[k].stop(0.1); P[k] = null; }
  P.racha.clear(); P.pasos = []; P.ronda = -1; P.final = false; P.arena = ''; P.rem = null;
  if (audio.autoTension && tension) audio.setTension(0);
}

// ── API ──────────────────────────────────────────────────────────────────────
// volumes({ music: 0.5 }), volumes.set({ music: 0.5 }) y volumes.music = 0.5 hacen lo mismo; volumes() y volumes.get() leen
const volumes = (o) => (o ? volumes.set(o) : volumes.get());
volumes.get = () => ({ ...vol });
volumes.set = (o) => {
  for (const k of Object.keys(vol)) if (o && typeof o[k] === 'number') vol[k] = clamp(num(o[k], vol[k]), 0, 1);
  seguro(aplicaVol)();
  return { ...vol };
};
for (const k of Object.keys(vol)) Object.defineProperty(volumes, k, { enumerable: true, get: () => vol[k], set: (v) => volumes.set({ [k]: v }) });

export const audio = {
  /** true = onEvents maneja solo la tensión (muerte súbita, últimos 10 s, lata a punto de tronar). */
  autoTension: true,

  /** Lee el manifiesto y empieza a cargar. Se resuelve con true cuando los sonidos de menú y de juego están listos. */
  init(loader, manifiesto) {
    if (arrancado) return arrancado;
    cargar = loader;
    arrancado = (async () => {
      try {
        let m = manifiesto || (await loader('manifiesto.json'));
        if (m && (m instanceof ArrayBuffer || ArrayBuffer.isView(m))) m = new TextDecoder().decode(m);
        if (typeof m === 'string') m = JSON.parse(m);
        man = m;
        for (const e of m.music || []) pistas.set(e.name, e);
        for (const e of m.sprites || []) {
          const sp = { ent: e, buf: null, corr: 0, prom: null };
          sprites.set(e.name, sp);
          for (const d of e.sounds) sonidos.set(d.name, { def: d, sp });
        }
        if (typeof W.addEventListener === 'function' && typeof document !== 'undefined') {
          for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) W.addEventListener(ev, seguro(gesto), { capture: true, passive: true });
          document.addEventListener('visibilitychange', seguro(visibilidad));
          W.addEventListener('pagehide', seguro(visibilidad));
        }
        if (!OAC() && !AC()) return false;
        if (M.pide) cargaTema(M.pide).then(() => { if (corre() && !M.act) ponMusica(M.pide, M.opc || {}); }); // lo que se pidió antes de tener manifiesto
        await cargaSprite('fx_ui');
        await cargaSprite('fx_juego');
        this.ready = cargaSprite('voces').then(() => cargaSprite('fx_jefes')).then(() => true);
        return true;
      } catch (e) { anota(e); return false; }
    })();
    return arrancado;
  },
  /** Todo cargado (voces y jefes incluidos). */
  ready: Promise.resolve(false),

  /** Llamar dentro de un toque o tecla (init ya lo engancha solo). */
  unlock: seguro(() => {
    if (!crea()) return false;
    if (ctx.state === 'running') return true;
    const p = ctx.resume();
    if (p && p.then) p.then(alCorrer, () => {});
    // iOS viejo: hay que tocar algo dentro del gesto
    const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
    return ctx.state === 'running';
  }, false),

  /** play('ko', { vol, rate, pan, x, z, delay }) -> { stop, set } o null si no sonó. */
  play: seguro((n, o) => toca(n, o || {}), null),
  /** loop('banda_loop', { vol, rate, x }) -> { set, stop } */
  loop: seguro((n, o) => lazo(n, o || {}), mudo),
  /** music('menu', { fade: 0.8, restart: false }) · music(null) la apaga. */
  music: seguro((n, o) => ponMusica(n, o || {})),
  /** Remate musical: intro, victoria, derrota, ronda_ganada, sello, subir_nivel, capitulo. Baja la música solo. */
  stinger: seguro((n, o) => remate(n, o || {}), mudo),
  duck: seguro(agacha),
  setTension: seguro((v) => { tension = clamp(num(v, 0), 0, 1); ponTension(tension); }),
  /** Pausa: la música se oye "detrás de la pared" y se callan los sonidos continuos. */
  setPaused: seguro((b) => {
    pausado = !!b;
    if (!ctx) return;
    const v = pausado ? 0 : 1;
    traza(N.filtro.frequency, [0.12, pausado ? 1200 : 3000], [0.25, pausado ? 420 : 20000]);
    traza(N.temas.gain, [0.2, pausado ? 0.8 : 1]);
    traza(N.lazos.gain, [0.1, v]);
    traza(N.juego.gain, [0.1, v]);
    traza(N.envio.gain, [0.1, v * (N.cuanto || 0)]); // la cola de la sala termina sola
  }),
  /** Balbuceo para un diálogo -> { dur, visible(), stop() } */
  babble: seguro((id, txt, o) => balbucea(id, txt, o || {}), mudo),
  /** emote('michi', 'risa' | 'dolor' | 'porra') */
  emote: seguro((id, tipo, o) => gestoVoz(id, tipo, o || {}), null),
  volumes,
  /** Quién juega: [{ char, local }] en el orden de state.players. Da voz a cada quien y resalta lo local. */
  setPlayers: seguro((l) => { P.gente = (l || []).map((g) => (typeof g === 'string' ? { char: g } : g)); }),
  /** Una vez por cuadro: eventos nuevos (puede ser []) y el estado. */
  onEvents: seguro(eventos),
  /** Al salir de una partida: corta lazos y limpia rachas. */
  endMatch: seguro(sueltaPartida),
  /** Tema que le toca a una partida: 'jefe' si hay jefe; si no, el de su arena. */
  themeFor: seguro((arena, mode, boss) => (boss ? 'jefe' : (ARENA[arena] || ARENA.popup).tema), 'batalla_a'),
  /** Adelanta la carga: preload(['jefe', 'victoria']) */
  preload: seguro((l) => Promise.all((l || []).map((n) => (pistas.has(n) ? cargaTema(n) : sprites.has(n) ? cargaSprite(n) : null))), () => Promise.resolve()),
  /** 'baja' apaga la reverberación. */
  setQuality: seguro((q) => { calidadAlta = q !== 'baja'; const s = salaActual; salaActual = ''; ponSala(s); }),
  /** Fondo de la cancha según su hora y clima: ambiente('callejon', { id: 'lluvia', lluvia: 1 }) · ambiente(null) lo apaga. */
  ambiente: seguro((arena, amb) => ponCama(arena ? camaDe(arena, amb) : {})),
  thunder: seguro(truena),
  has: (n) => sonidos.has(n) || pistas.has(n),
  names: () => ({ sounds: [...sonidos.keys()], music: [...pistas.keys()] }),
  /** Para pruebas: errores tragados, nombres sin sonido y estado. */
  debug: () => ({ errores: [...diag.errores], sinMapa: [...diag.sinMapa], tocados: diag.tocados, saltados: diag.saltados, voces: voces.size, lazos: lazos.size, cama: [...capas.keys()], estado: ctx ? ctx.state : 'sin contexto', sr: ctx ? ctx.sampleRate : 0, musica: M.act && M.act.nombre, tension: !!M.ten, corr: Object.fromEntries([...sprites].map(([k, s]) => [k, s.corr])), temas: [...temas.keys()], salida: N ? N.fin : null, ctx }),
};
