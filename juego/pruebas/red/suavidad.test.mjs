// ¿Se ve parejo en la pantalla del invitado? Aquí se mide lo que se DIBUJA, no lo que llega.
// Reloj y Wi-Fi de mentira (tiempo virtual): el resultado es siempre el mismo, corra en la máquina que corra.
//   VIEJO=1 node --test pruebas/red/suavidad.test.mjs   → mide como era antes (una entrada por cuadro), sin exigir nada
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, codec } from './partida.mjs';
import { SalaHost, SalaCliente as Base } from '../../src/net/sala.js';
import { SalaCliente } from '../../src/net/red.js';
import { Prediccion } from '../../src/net/prediccion.js';
import { Memoria } from '../../src/net/conexion.js';

const VIEJO = !!process.env.VIEJO, DT = 1000 / 60;
const azarDe = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };

/** Cable con retraso, variación y paquetes perdidos. Como TCP: si uno se pierde, los de atrás esperan a que se repita. */
class Cable {
  constructor(red, azar) { this.red = red; this.azar = azar; this.cola = []; this.libre = 0; }
  manda(t, fn) {
    const { ida, varia, pierde } = this.red; let llega = t + ida + this.azar() * varia; if (this.azar() < pierde) llega += Math.max(200, ida * 3);
    this.libre = Math.max(this.libre, llega); this.cola.push([this.libre, fn]);
  }
  hasta(t) { while (this.cola.length && this.cola[0][0] <= t) this.cola.shift()[1](); }
}

/** Mide los tiros del invitado en SU pantalla: cuánto tarda en salir la gorra y si vuela sin brincos ni reversa. */
class Tiros {
  constructor() { this.n = 0; this.tarda = []; this.suena = []; this.brinco = 0; this.reversa = 0; this.dobles = 0; this.fire = false; this.v = null; }
  cuadro(t, s, c, evs, paso) {
    const pr = [...c._pred.values()][0], I = pr?.ultima; if (!I) return; const yo = s.players.find((p) => p.i === 1), g = s.caps.find((q) => q.owner === 1 && !q.ghost), solto = this.fire && !I.fire; this.fire = I.fire;
    const oyo = evs.filter((e) => e.e === 'throw' && e.i === 1).length; if (this.v) this.v.oyo += oyo;
    if (solto && t > 3000 && yo.alive && yo.hasCap !== undefined && !this.v && s.phase === 'play' && pr.antesTenia) this.v = { t, visto: 0, oyo, ang: null, d: 0, x: null };
    pr.antesTenia = yo.hasCap || yo.charging; const v = this.v; if (!v) return;
    if (!yo.alive || s.phase !== 'play') { this.v = null; return; }
    if (v.oyo && !v.sono) { v.sono = true; v.suena = t - v.t; }
    if (g && g.st === 'out') {
      if (!v.visto) { v.visto = t; v.x0 = yo.x; v.z0 = yo.z; } else { const p = Math.hypot(g.x - v.x, g.z - v.z), av = (g.x - v.x) * v.dx + (g.z - v.z) * v.dz; if (p > 23 * paso / 1000 * 1.9 + 0.12) this.brinco++; const q = Math.hypot(g.vx, g.vz) || 1, derecho = (g.vx * v.dx + g.vz * v.dz) / q > 0.9; if (derecho && av < -0.03) this.reversa++; } // (si dio la vuelta es que rebotó)
      const l = Math.hypot(g.vx, g.vz) || 1; v.dx = g.vx / l; v.dz = g.vz / l; v.x = g.x; v.z = g.z;
    }
    if (t - v.t > 900) { if (v.visto && v.sono) { this.n++; this.tarda.push(v.visto - v.t); this.suena.push(v.suena); if (v.oyo > 1) this.dobles++; } this.v = null; }
  }
  media(l) { return l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; }
}

/** Una sala entera en tiempo virtual: anfitrión, un invitado con pantalla y una partida corriendo. */
function sala({ red, cps, seg = 20, semilla = 7, tira = null, sinAdelanto = false }) {
  let t = 1000; const azar = azarDe(semilla), sube = new Cable(red, azar), baja = new Cable(red, azar), ahora = () => t;
  const h = new SalaHost({ url: 'ws://x', codec, ahora }), nada = { getItem: () => null, setItem() {}, removeItem() {} };
  const c = VIEJO ? new Base({ url: 'ws://x', codec, ahora, memoria: new Memoria({ sesion: nada, local: nada }), predice: (g, i) => new Prediccion(g, i) }) : new SalaCliente({ url: 'ws://x', codec, ahora, memoria: new Memoria({ sesion: nada, local: nada }) });
  const copia = (m) => JSON.parse(JSON.stringify(m)); let bytes = 0;
  h.con.json = (m) => { if (m.s) return true; const q = copia(m); delete q.p; if (m.p === 'controles') return true; baja.manda(t, () => c._mensaje(q)); return true; };
  h.con.manda = (b) => { const q = b.slice(1); bytes += q.length; baja.manda(t, () => c._binario(q)); return true; };
  c.con.json = (m) => { const q = copia(m); if (!m.s) sube.manda(t, () => h._mensaje({ ...q, p: 1 })); return true; };
  c.con.manda = (b) => { const q = new Uint8Array(b.length + 1); q[0] = 1; q.set(b, 1); sube.manda(t, () => h._binario(q)); return true; };
  h.fase = 'sala'; h.addLocal({ name: 'Compu' }); h._servicio({ s: 'entra', id: 1, papel: 'pantalla' }); c.id = 1; c.token = 'x'; h._mensaje({ t: 'hola', p: 1, jugadores: [{ name: 'Ana' }] });
  const m = createMatch(h.start({ mode: 'gorrazo', arena: 'popup', points: 20, seed: 5, intro: 0, rules: { cartas: false, banqueta: false, powerUps: false } })); h.attach(m); const S = m.state;
  // Salen siempre de aquí, reparta como reparta la simulación: junto a una pared el muñeco frena de verdad y eso contaría como tirón de la red.
  [[9.5, 5.5], [-10, 0]].forEach(([x, z], i) => { const p = S.players[i]; p.x = x; p.z = z; p.face = p.aim = Math.atan2(-z, -x); });
  const tiros = new Tiros();
  const orden = { ax: 0, az: 0, dash: false, hit: false, call: false }, r = { cuadros: 0, feos: 0, gorras: 0, gorrasFeas: 0, brincos: 0, tarda: [], colas: [], pred: null, kbs: 0 };
  let tick = t, cuadro = t + 3, n = 0, ant = null, antG = new Map(), prev = null, act = null, ult = -1; const verdad = [];
  const fin = t + seg * 1000, paso = 1000 / cps;
  while (t < fin) {
    t += 0.5; sube.hasta(t); baja.hasta(t); 
    if (t >= tick) { tick += DT; const k = S.tick; m.step(h.inputs({ 0: { ...orden, mx: 0, mz: 0, fire: k % 80 > 40 && k % 80 < 60, ax: Math.cos(k / 90), az: Math.sin(k / 90) } })); h.sendState(S, m.takeEvents()); for (const p of S.players) p.invuln = 9; const p = S.players[1]; verdad.push([t, p.x, p.z, p.alive && S.phase === 'play' && !(p.push > 0) && !(p.stun > 0)]); r.colas.push(h.aparatos.get(1).colas.get(0)?.q.length || 0); }
    if (t < cuadro) continue; cuadro += paso * (0.94 + azar() * 0.12); n++; if (!c.cfg) continue; // las pantallas tampoco son un reloj perfecto
    const a = n / cps; c.sendInput({ ...orden, mx: Math.cos(a * 1.9), mz: Math.sin(a * 1.9), fire: false, ...tira?.(a) }); const s = c.stateAt(t); if (!s) continue; if (tira) { const evs = c.takeEvents(); tiros.cuadro(t, s, c, evs, paso); if (sinAdelanto) for (const q of c._pred.values()) q.adelanto.tira = () => {}; }
    // Lo mismo que hace mundo.js: guarda la posición anterior cuando cambia el tick y dibuja entre las dos.
    const alfa = VIEJO ? 0 : 1; if (s.tick !== ult) { ult = s.tick; prev = act; act = new Map([...s.players.map((p) => [`p${p.i}`, { x: p.x, z: p.z }]), ...s.caps.filter((q) => q.st === 'out').map((q) => [`g${q.id}`, { x: q.x, z: q.z }])]); }
    const donde = (k) => { const b = act.get(k), o = prev?.get(k) || b; return b && { x: o.x + (b.x - o.x) * alfa, z: o.z + (b.z - o.z) * alfa }; };
    const p = donde('p1'), yo = s.players[1], bien = yo.alive && s.phase === 'play' && t > 3000 && verdad.slice(-40).every((q) => q[3]), dt = t - (ant?.t ?? t - paso), v = ant && Math.hypot(p.x - ant.x, p.z - ant.z) / dt * 1000;
    if (bien && ant?.v != null) { r.cuadros++; if (Math.abs(v - ant.v) > 1.6) r.feos++; if (v * dt / 1000 > 0.9) r.brincos++; }
    ant = { x: p.x, z: p.z, t, v: ant ? v : null };
    const nueva = new Map(); for (const q of s.caps) if (q.st === 'out') { const g = donde(`g${q.id}`), o = antG.get(q.id); if (!g) continue; const w = o && Math.hypot(g.x - o.x, g.z - o.z) / dt * 1000; if (o?.v > 4 && t > 3000) { r.gorras++; if (Math.abs(w - o.v) > o.v * 0.35) r.gorrasFeas++; } nueva.set(q.id, { ...g, v: w }); } antG = nueva;
  }
  r.tiros = tiros; r.pred = [...c._pred.values()][0]?.medidas(); r.kbs = bytes / seg / 1024; r.cola = r.colas.sort((x, y) => x - y)[Math.floor(r.colas.length * 0.95)]; r.colchon = c.linea.colchon; clearTimeout(h._listaT); return r;
}
const pct = (a, b) => (b ? (100 * a) / b : 0);
// `tope`: % de cuadros con tirón que se acepta. Con paquetes perdidos siempre hay alguno: la foto llega 200 ms tarde y no hay qué dibujar.
const REDES = { 'cable (4 ms)': { ida: 2, varia: 2, pierde: 0, tope: 3 }, '60 ms': { ida: 25, varia: 10, pierde: 0.005, tope: 5 }, '120 ms': { ida: 45, varia: 30, pierde: 0.02, tope: 6 }, '250 ms': { ida: 100, varia: 50, pierde: 0.03, tope: 9 } };

for (const [nombre, red] of Object.entries(REDES)) test(`se ve parejo con Wi-Fi de ${nombre} en pantallas de 30, 60 y 120 cuadros`, (t) => {
  for (const cps of [30, 60, 120]) {
    const r = sala({ red, cps }), yo = pct(r.feos, r.cuadros), g = pct(r.gorrasFeas, r.gorras);
    t.diagnostic(`${String(cps).padStart(3)} cps · tu muñeco a tirones ${yo.toFixed(1)} % · gorras ${g.toFixed(1)} % · brincos ${r.brincos} de ${r.cuadros} · corrección mediana ${r.pred.mediana} p95 ${r.pred.p95} máx ${r.pred.max} m, colocadas ${r.pred.colocadas} · cola p95 ${r.cola} · colchón ${r.colchon.toFixed(0)} ms · ${r.kbs.toFixed(1)} KB/s`);
    if (VIEJO) continue;
    assert.ok(r.cuadros > cps * 5, 'hubo suficiente que medir'); assert.equal(r.brincos, 0, `${cps} cps: brincos`); assert.equal(r.pred.colocadas, 0);
    assert.ok(yo < red.tope, `${cps} cps: tu muñeco a tirones en ${yo.toFixed(1)} %`); assert.ok(g < red.tope, `${cps} cps: gorras a tirones en ${g.toFixed(1)} %`); assert.ok(r.cola < 24, `${cps} cps: entradas atoradas`);
  }
});

test('tu tiro sale en cuanto sueltas, sin esperar al Wi-Fi, y se junta con el de verdad sin brincar', (t) => {
  for (const [nombre, red] of Object.entries(REDES)) for (const apunta of [true, false]) {
    const tira = (a) => ({ fire: a % 1.5 < 0.35, ...(apunta ? { ax: Math.cos(a * 2.3), az: Math.sin(a * 2.3) } : {}) }), mide = (o) => sala({ red, cps: 60, seg: 40, tira, ...o }).tiros, antes = mide({ sinAdelanto: true }), r = mide({});
    t.diagnostic(`${nombre}${apunta ? '' : ', solo moviéndose'} · ${r.n} tiros · la gorra sale en ${r.media(r.tarda).toFixed(0)} ms (antes ${antes.media(antes.tarda).toFixed(0)}) · suena en ${r.media(r.suena).toFixed(0)} (antes ${antes.media(antes.suena).toFixed(0)}) · brincos ${r.brinco} (antes ${antes.brinco}) · reversa ${r.reversa} (antes ${antes.reversa}) · repetidos ${r.dobles}`);
    assert.ok(r.n > 10, 'hubo tiros que medir'); assert.ok(r.media(r.tarda) < 35 && r.media(r.suena) < 35, 'sale y suena al soltar'); assert.equal(r.dobles, 0, 'suena una sola vez');
    assert.ok(r.brinco <= 2, `brincos ${r.brinco}`); assert.ok(r.reversa <= 4, `reversas ${r.reversa}`);
  }
});
