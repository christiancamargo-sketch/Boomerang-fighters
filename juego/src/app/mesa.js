// ─────────────────────────────────────────────────────────────
// MESA: quién juega. La misma forma para partida local y para sala Wi-Fi.
// asiento = { i, tipo:'local'|'remoto'|'bot', dev, nombre, char, look, team, difficulty, listo, conectado }
// ─────────────────────────────────────────────────────────────
import { CREW, COLORES, EQUIPOS, PERSONAJE } from '../datos/crew.js';
import { PLAYERAS, GORRAS } from '../datos/ropa.js';
import { rastroPrestado } from '../datos/rastros.js';
import { guardado as G } from './guardado.js';

const azar = (l) => l[Math.random() * l.length | 0];
const DE_BOT = CREW.filter((c) => c.id !== 'generico').map((c) => c.id);
/** Los bots modelan ropa INKCAP de verdad casi siempre, y uno de cada tres presume rastro. */
const rastroBot = () => (Math.random() < .34 ? rastroPrestado() : 'tinta');
export function lookBot(char) { const c = PERSONAJE[char], pr = PLAYERAS.filter((p) => p.real), gr = GORRAS.filter((g) => g.real); return { ...(Math.random() < .3 ? { playera: c.playera, gorra: c.gorra } : { playera: azar(pr).id, gorra: azar(gr).id }), rastro: rastroBot() }; }

export class Mesa {
  constructor(sala = null) { this.sala = sala; this.antes = new Map(); /* quién traía cada control: si se sale y vuelve, sigue siendo la misma persona */ this.l = []; this.oyentes = new Set(); this.max = 8; if (sala) this.quita0 = sala.onChange(() => this._sala()); }
  alCambiar(f) { this.oyentes.add(f); return () => this.oyentes.delete(f); }
  _avisa() { this.l.forEach((a, i) => { a.i = i; }); this.oyentes.forEach((f) => f(this)); }
  _sala() { const v = new Map(this.l.map((a) => [a.uid, a])); this.l = this.sala.players.map((s) => ({ uid: s.uid || (s.uid = `${s.tipo}${s.peer}-${s.sub}-${Math.random().toString(36).slice(2, 6)}`), i: s.i, tipo: s.tipo, dev: s.dev || v.get(s.uid)?.dev || null, nombre: s.name, char: s.char && PERSONAJE[s.char] ? s.char : 'lienzo', look: s.look || {}, team: s.team ?? s.i % 2, difficulty: s.difficulty, listo: s.listo, conectado: s.conectado, latencia: s.latencia })); this.oyentes.forEach((f) => f(this)); }

  get lista() { return this.l; }
  get humanos() { return this.l.filter((a) => a.tipo !== 'bot'); }
  get locales() { return this.l.filter((a) => a.tipo === 'local'); }
  color(i) { return COLORES[i % 8].css; }
  colorEquipo(t) { return EQUIPOS[t ? 1 : 0].css; }
  libre(char) { return !this.l.some((a) => a.char === char); }
  charBot() { const l = DE_BOT.filter((c) => this.libre(c)); return azar(l.length ? l : DE_BOT); }

  /** Primer «Jugador N» que nadie trae puesto. */
  _nombre() { const l = this.locales.map((a) => a.nombre); let n = 2; while (l.includes(`Jugador ${n}`)) n++; return `Jugador ${n}`; }
  /** Personaje para quien llega: el que menos se repita en la mesa. */
  _charNuevo() { const C = G.crew(), n = (c) => this.l.filter((a) => a.char === c).length, m = Math.min(...C.map(n)); return azar(C.filter((c) => n(c) === m)); }
  /** Si ya hay alguien con ese personaje, llega con ropa prestada para que no salgan idénticos. */
  _lookNuevo(char) { const l = this.l.filter((a) => a.char === char).map((a) => a.look); let k = G.look(char); for (let i = 0; i < 9 && l.some((q) => q.playera === k.playera || q.gorra === k.gorra); i++) k = lookBot(char); return { ...k, rastro: rastroPrestado(this.l.map((a) => a.look?.rastro)) }; }
  /** Con más gente en la sala, «Jugador» a secas no dice quién es. */
  nom(a) { return a.nombre === 'Jugador' && this.locales.length > 1 ? 'Jugador 1' : a.nombre; }

  persona(dev, { nombre, char, look } = {}) {
    if (this.l.length >= this.max) { const b = [...this.l].reverse().find((a) => a.tipo === 'bot'); if (!b) return null; this.quita(b.i); }
    const primero = !this.locales.length, v = primero ? null : this.antes.get(dev), otro = v && this.l.some((x) => x.nombre === v.nombre), c = char || (primero ? G.d.perfil.char : v?.char || this._charNuevo()), a = { tipo: 'local', dev, nombre: nombre || (primero ? G.d.perfil.nombre : v && !otro ? v.nombre : this._nombre()), char: c, look: look || (primero ? G.look(c) : v?.look || this._lookNuevo(c)), team: this.l.length % 2 };
    if (this.sala) { const i = this.sala.addLocal({ name: a.nombre, char: a.char, look: a.look, team: a.team }); if (i < 0) return null; this.sala.slots[i].dev = dev; this._sala(); return this.l.find((x) => x.i === i); }
    const k = primero ? -1 : this.l.findIndex((x) => x.relleno); if (k >= 0) { a.team = this.l[k].team; this.l[k] = a; } else this.l.push(a); this._avisa(); return a; // los bots de relleno le ceden el lugar a cada amigo que llega
  }
  bot(difficulty = G.aj.dificultad, relleno = false) { if (this.l.length >= this.max) return null; const char = this.charBot(), look = lookBot(char), team = this.l.filter((a) => a.team === 0).length > this.l.filter((a) => a.team === 1).length ? 1 : 0; if (this.sala) { this.sala.addBot({ name: PERSONAJE[char].nombre, char, look, difficulty, team }); return true; } this.l.push({ tipo: 'bot', relleno, dev: null, nombre: PERSONAJE[char].nombre, char, look, difficulty, team }); this._avisa(); return true; }
  cambia(i, c) { const a = this.l[i]; if (!a) return; if (c.char && c.char !== a.char && !c.look) c.look = a.tipo === 'bot' ? lookBot(c.char) : a.tipo === 'local' && this.locales[0] !== a ? this._lookNuevo(c.char) : G.look(c.char); if (c.char && a.tipo === 'bot') c.nombre = PERSONAJE[c.char].nombre; if (c.char && a.tipo === 'local' && this.locales[0] === a) { G.d.perfil.char = c.char; G.guarda(); } if (this.sala) { const s = this.sala.slots[a.i]; if (c.dev && s) s.dev = c.dev; this.sala.setSlot(a.i, { ...('nombre' in c ? { name: c.nombre } : {}), ...('char' in c ? { char: c.char } : {}), ...('look' in c ? { look: c.look } : {}), ...('team' in c ? { team: c.team } : {}), ...('difficulty' in c ? { difficulty: c.difficulty } : {}) }); return; } Object.assign(a, c); this._avisa(); }
  quita(i) { const a = this.l[i]; if (!a) return; if (a.tipo === 'local' && a.dev && this.locales[0] !== a) this.antes.set(a.dev, { nombre: a.nombre, char: a.char, look: { ...a.look } }); if (this.sala) { this.sala.removeSlot(a.i); return; } this.l.splice(i, 1); this._avisa(); }
  /** Ajusta la cantidad con bots: mínimo del modo y tope. */
  ajusta(min, max, bots = null) { this.max = max; while (this.l.length > max) { const b = [...this.l].reverse().find((a) => a.tipo === 'bot') || this.l[this.l.length - 1]; if (b.tipo !== 'bot' && this.sala) break; this.quita(b.i ?? this.l.indexOf(b)); } if (bots != null) { while (this.l.filter((a) => a.tipo === 'bot').length > bots && this.l.length > min) this.quita([...this.l].reverse().find((a) => a.tipo === 'bot').i); } while (this.l.length < min) this.bot(); }
  equilibra() { const n = this.l.length; this.l.forEach((a, k) => { if (a.team !== k % 2) this.cambia(k, { team: k % 2 }); }); return n; }
  /** Jugadores para la vista y la simulación. */
  jugadores() { const solo = this.locales.length === 1; return this.l.map((a, i) => ({ i, kind: a.tipo === 'bot' ? 'bot' : 'human', dev: a.tipo === 'local' ? (solo ? 't1' : a.dev) : null, char: a.char, look: { ...a.look }, color: this.color(i), nombre: this.nom(a), team: a.team, difficulty: a.difficulty, local: a.tipo === 'local' })); }
  cierra() { this.quita0?.(); this.oyentes.clear(); }
}
