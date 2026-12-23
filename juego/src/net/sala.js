// ─────────────────────────────────────────────────────────────
// SALA WI-FI
//   SalaHost    → quien crea la sala y simula la partida.
//   SalaCliente → cada celular o compu que entra.
// No tocan el DOM. Para el juego se importan desde red.js, que ya las conecta con la simulación.
// ─────────────────────────────────────────────────────────────
import { Emisor } from './emisor.js';
import { Conexion, Memoria, urlDelServidor } from './conexion.js';
import { ColaEntradas } from './entradas.js';
import { LineaTiempo } from './interpolacion.js';
import { empacaJugada, desempacaJugada } from './repeticion.js';
import {
  VERSION, LIMITES, BIN, PARA, PAPEL, EMOTES, GRITOS, ERRORES, empacaEntrada, desempacaEntrada, redondeaEntrada, botonesDe, entradaVacia,
  empacaFoto, desempacaFoto, diferencia, aplicaDiferencia, limpiaNombre, limpiaPerfil, limpiaCodigo, limpiaLook,
} from './protocolo.js';

export { EMOTES, GRITOS, PAPEL, LIMITES };

const ahoraMs = () => globalThis.performance.now();
const MAX = LIMITES.jugadores;
const TICKS_FOTO = 2;        // una foto cada 2 ticks = 30 por segundo
const CLAVE_CADA = 1000;     // ms entre fotos completas
const MUDO = 120;            // ticks sin entradas para prestarle un bot
const PEDAZO = 40 * 1024;    // bytes por pedazo de la jugada
const MASHEO = 1200;         // ms en los que todavía no cuentan los votos para saltarla: vienen apretando botones desde la partida

/** Error con texto para la persona (`message`) y clave para el código (`codigo`). */
export class ErrorSala extends Error {
  constructor(codigo, texto) { super(texto || ERRORES[codigo] || codigo); this.codigo = codigo; }
}

let codecDeLaSim = null;
/** Registra encodeState/decodeState para todas las salas (ver red.js). */
export function usaCodec(c) { codecDeLaSim = c; }

const codecJSON = {
  encodeState: (s) => new TextEncoder().encode(JSON.stringify(s, (k, v) => (v instanceof Uint8Array ? { $u8: Array.from(v) } : v))),
  decodeState: (b) => JSON.parse(new TextDecoder().decode(b), (k, v) => (v && v.$u8 ? Uint8Array.from(v.$u8) : v)),
};

/**
 * Reloj parejo para las fotos: el anfitrión dibuja a brincos (cuadros de 16, 17, 33 ms…) pero la
 * simulación avanza pareja. Este filtro sigue el ritmo real (también en cámara lenta) sin copiar los brincos.
 */
class RelojTicks {
  constructor() { this.tick = null; }
  ms(tick, ahora) {
    if (this.tick === null || tick < this.tick || ahora - this.visto > 250 || Math.abs(ahora - this.t) > 400) {
      this.tick = tick; this.t = ahora; this.paso = 1000 / 60; this.visto = ahora;
      return this.t;
    }
    const n = tick - this.tick;
    if (!n) return this.t;
    const pred = this.t + n * this.paso, err = ahora - pred;
    this.t = Math.max(this.t + 0.2 * n, pred + 0.12 * err);
    this.paso = Math.max(4, Math.min(120, this.paso + (0.015 * err) / n));
    this.tick = tick; this.visto = ahora;
    return this.t;
  }
}

// ═════════════════════════════════════════════════════════════
export class SalaHost extends Emisor {
  /**
   * @param {object} [o] { url, codec:{encodeState,decodeState}, WebSocket, ahora, version, huella, revisa }
   *   revisa(perfil) → perfil: para que la interfaz cambie personajes o ropa que no existen antes de sentarlos.
   *   huella: resumen de lo que trae este juego; si un invitado trae otra, se le avisa en vez de romperse.
   */
  constructor({ url, codec, WebSocket, ahora = ahoraMs, version = VERSION, huella = '', revisa = null } = {}) {
    super();
    this.version = version; this.huella = huella; this.revisa = revisa;
    this.url = url || urlDelServidor();
    this.codec = codec || codecDeLaSim || codecJSON;
    this.match = null;                     // partida conectada con attach(): le presta un bot a quien se desconecta
    this.ahora = ahora;
    this.con = new Conexion({ url: this.url, WebSocket, limite: LIMITES.graciaAnfitrion - 1000 });
    this.codigo = null; this.nombre = 'Sala'; this.publica = true; this.token = null;
    this.direcciones = []; this.puerto = 0;
    this.fase = 'cerrada';                 // cerrada | sala | partida | fin
    this.pausada = false; this._quien = '';
    this.resultado = null; this.extra = null;
    this.rep = null;                       // la jugada que se está repitiendo: { partes, desde, votos }
    this.slots = new Array(MAX).fill(null);
    this.max = MAX;
    this.config = {};                      // lo que se ve en la sala: modo, arena, puntos…
    this.catalogo = null;
    this.cfg = null;                       // partida en curso
    this.estado = null;                    // último estado que se repartió
    this.aparatos = new Map();             // id → {id, papel, conectado, lat, colas: Map(sub → ColaEntradas), saludo}
    this._entradasLocales = new Array(MAX).fill(null);
    this._ev = [];
    this._clave = null; this._claveN = 0; this._claveMs = -1e9;
    this._ultTick = -1; this._ultMs = -1e9;
    this._reloj = new RelojTicks();
    this._hud = new Map(); this._hudMs = -1e9;
    this._listaT = null; this._rev = 0;
    this.datos = { fotos: 0, claves: 0, bytesFotos: 0, bytesCrudos: 0, eventos: 0 };
    this.con.on('abre', () => this.con.json({ s: 'crear', v: this.version, nombre: this.nombre, publica: this.publica, token: this.token || undefined, soloRegreso: !!this.token }));
    this.con.on('mensaje', (m) => this._mensaje(m));
    this.con.on('binario', (b) => this._binario(b));
    this.con.on('corta', () => this.emit('red', { conectado: false }));
    this.con.on('rinde', () => this._muere('red'));
  }

  // ── Crear y cerrar ─────────────────────────────────────────

  /**
   * Abre la sala. `jugadores`: perfiles de quienes juegan en ESTA computadora.
   * @returns {Promise<{codigo, enlace, enlaces}>}
   */
  create({ nombre = 'Sala', publica = true, max = MAX, jugadores = [], config = {} } = {}) {
    if (!this.url) return Promise.reject(new ErrorSala('sinServidor', 'Para jugar por Wi-Fi abre el juego con el programa GORRAZO.'));
    this.nombre = limpiaNombre(nombre, 'Sala'); this.publica = publica !== false;
    this.max = Math.max(1, Math.min(MAX, max | 0 || MAX));
    this.config = { ...config };
    for (const p of jugadores) this.addLocal(p);
    return new Promise((ok, mal) => {
      const t = setTimeout(() => { this.con.para(); this._pend = null; mal(new ErrorSala('sinServidor')); }, 8000);
      this._pend = { ok: () => { clearTimeout(t); this._pend = null; ok({ codigo: this.codigo, enlace: this.enlace, enlaces: this.enlaces }); }, mal: (e) => { clearTimeout(t); this._pend = null; mal(e); } };
      this.con.arranca();
      this._ping = setInterval(() => this._late(), 1000);
      this._ping.unref?.();
    });
  }

  /** Lo necesario para recuperar esta sala si se recarga la página (ver retoma). */
  get ficha() { return this.token ? { token: this.token, codigo: this.codigo, nombre: this.nombre } : null; }
  /** Vuelve a tomar una sala que sigue abierta en el servidor. Quienes ya estaban adentro se quedan. Falla si ya cerró. */
  retoma({ token, nombre = 'Sala', ...o } = {}) { this.token = String(token || ''); this._deRegreso = true; return this.create({ nombre, ...o }); }

  /** Cierra la sala para todos. */
  close() {
    if (this.con.abierta) this.con.json({ s: 'cerrar' });
    this._apaga();
    setTimeout(() => this.con.para(4000), 60);
  }
  _apaga() { clearInterval(this._ping); clearTimeout(this._listaT); this._listaT = null; this.fase = 'cerrada'; }
  _muere(motivo, texto = 'Se perdió la conexión con el programa de GORRAZO y la sala se cerró.') { this._pend?.mal(new ErrorSala('sinServidor')); this._apaga(); this.con.para(); this.emit('cerrada', { motivo, texto }); }

  /** Dirección para el QR: abre la pantalla donde cada quien elige cómo jugar. */
  get enlace() { return this.enlaces[0]?.url ?? null; }
  /** Todas las direcciones posibles, la mejor primero: [{ip, tipo, corta, url, control, pantalla}]. */
  get enlaces() {
    const lista = [...this.direcciones];
    // Si esta sala se abrió desde un celular, su propia dirección es la que ya funciona.
    const h = /^wss?:\/\/(\d+(?:\.\d+){3})(:\d+)?\//.exec(this.url || '');
    if (h && !h[1].startsWith('127.')) lista.sort((a, b) => (b.ip === h[1]) - (a.ip === h[1]));
    return lista.map((d) => {
      const base = `http://${d.ip}:${this.puerto}`;
      return { ip: d.ip, tipo: d.tipo, corta: `${d.ip}:${this.puerto}`, base, url: `${base}/e?sala=${this.codigo}`, control: `${base}/control?sala=${this.codigo}`, pantalla: `${base}/?sala=${this.codigo}` };
    });
  }

  // ── Jugadores ──────────────────────────────────────────────

  /** Jugadores en orden de asiento. Cada uno: {i, tipo:'local'|'remoto'|'bot', name, char, look, team, listo, conectado, latencia, papel}. */
  get players() { return this.slots.filter(Boolean); }
  /** Avisa cuando cambia cualquier cosa de la sala. Regresa la función para dejar de escuchar. */
  onChange(fn) { return this.on('cambio', fn); }

  _libre() { for (let i = 0; i < this.max; i++) if (!this.slots[i]) return i; return -1; }
  _unico(nombre, i) {
    const usados = new Set(this.players.filter((s) => s.i !== i).map((s) => s.name.toLowerCase()));
    let n = nombre, k = 2;
    while (usados.has(n.toLowerCase())) n = `${Array.from(nombre).slice(0, LIMITES.nombre - 2).join('')} ${k++}`;
    return n;
  }
  _perfil(p, antes) { const q = limpiaPerfil(p, antes); return this.revisa ? { ...q, ...this.revisa(q) } : q; }
  _sienta(tipo, perfil, extra = {}) {
    let i = this._libre();
    if (i < 0 && tipo === 'remoto' && this.fase === 'sala') { // un amigo vale más que un bot
      const b = [...this.players].reverse().find((s) => s.tipo === 'bot');
      if (b) { this.slots[b.i] = null; i = b.i; }
    }
    if (i < 0) return -1;
    const p = this._perfil(perfil, { name: tipo === 'bot' ? `Bot ${i + 1}` : `Jugador ${i + 1}`, char: i, team: i % 2 });
    this.slots[i] = { i, tipo, peer: 0, sub: 0, ...p, name: this._unico(p.name, i), listo: tipo === 'bot', conectado: true, latencia: 0, papel: tipo, espera: this.fase === 'partida', ...extra };
    this._cambio();
    return i;
  }
  /** Agrega a alguien que juega en esta computadora. Regresa su asiento o −1 si no cabe. */
  addLocal(perfil = {}) { return this._sienta('local', perfil); }
  addBot(perfil = {}) { return this._sienta('bot', perfil, { difficulty: typeof perfil.difficulty === 'string' ? perfil.difficulty : 'normal' }); }

  /** Cambia un asiento: {name, char, look, team, listo, difficulty}. */
  setSlot(i, cambio = {}) {
    const s = this.slots[i];
    if (!s) return false;
    const p = this._perfil(cambio, s);
    Object.assign(s, p, { name: this._unico(p.name, i) });
    if ('listo' in cambio) s.listo = !!cambio.listo;
    if (s.tipo === 'bot' && typeof cambio.difficulty === 'string') s.difficulty = cambio.difficulty;
    this._cambio();
    return true;
  }
  /** Quita un asiento. Si es de otro aparato, lo saca de la sala. */
  removeSlot(i) {
    const s = this.slots[i];
    if (!s) return;
    if (s.tipo === 'remoto') return this.kick(i);
    if (this.fase === 'partida' && !s.espera) { s.tipo = 'bot'; s.papel = 'bot'; s.fuera = true; this._presta(s, true); } else this._vacia(i);
    this._cambio();
  }
  /** Saca de la sala al aparato de ese asiento. `vetar` impide que vuelva a entrar. */
  kick(i, { vetar = false } = {}) {
    const s = this.slots[i];
    if (s?.tipo !== 'remoto') return this.removeSlot(i);
    this.con.json({ s: 'echar', id: s.peer, vetar });
    this._salio(s.peer, 'echado');
  }
  _vacia(i) { this.slots[i] = null; this._junta(); this._sientaEspera(); }
  /** Fuera de la partida no quedan huecos: el asiento i siempre es el jugador i de la lista. */
  _junta() {
    if (this.fase === 'partida' || this.fase === 'fin') return;
    const l = this.players; this.slots.fill(null); l.forEach((s, i) => { s.i = i; this.slots[i] = s; });
  }
  /** Se desocupó un lugar: pasa quien estaba mirando porque la sala estaba llena. */
  _sientaEspera() {
    if (this.fase !== 'sala') return;
    for (const a of this.aparatos.values()) while (a.conectado && a.quiere?.length && (this._libre() >= 0 || this.players.some((s) => s.tipo === 'bot'))) this._masJugador(a, a.quiere.shift());
  }
  /** Tabla de personajes, gorras y playeras que ven los celulares al elegir. */
  setCatalogo(c) { this.catalogo = c; this._a('todos', { t: 'catalogo', d: c }); }
  /** Lo que se está preparando en la sala (modo, arena…), solo para mostrarlo. */
  setConfig(c) { this.config = { ...this.config, ...c }; this._cambio(); }
  /** ¿Todos los que juegan desde su celular ya dijeron «listo»? */
  get todosListos() { return this.players.filter((s) => s.tipo === 'remoto' && s.conectado).every((s) => s.listo); }
  latency(i) { return this.slots[i]?.latencia ?? 0; }

  // ── Partida ────────────────────────────────────────────────

  /**
   * Arranca. Recibe {mode, arena, points, rules, seed, stage, teams…} y regresa la configuración completa
   * (con slots) lista para createMatch(cfg). El jugador i de la partida es el asiento i.
   *   const m = createMatch(host.start({ mode, arena, points })); host.attach(m);
   */
  start(cfg = {}) {
    const juegan = this.players.filter((s) => !s.fuera);
    this.slots.fill(null);
    juegan.forEach((s, i) => { s.i = i; s.espera = false; s.listo = s.tipo === 'bot'; this.slots[i] = s; });
    const teams = cfg.teams ?? (cfg.mode === 'equipos' || cfg.mode === 'cascarita'); // en Pinta y Dorada los equipos son opcionales: pide teams:true
    const seed = Number.isInteger(cfg.seed) ? cfg.seed : (Math.random() * 0x7fffffff) | 0;
    this.cfg = {
      ...cfg, seed, teams,
      slots: juegan.map((s) => ({ name: s.name, kind: s.tipo === 'bot' ? 'bot' : 'human', char: s.char, look: s.look, ...(teams ? { team: s.team } : {}), ...(s.tipo === 'bot' ? { difficulty: s.difficulty } : {}) })),
    };
    this.fase = 'partida'; this.pausada = false; this._quien = ''; this.resultado = this.extra = this.rep = null;
    this._ev.length = 0; this._clave = null; this._claveMs = -1e9; this._ultTick = -1; this._ultMs = -1e9;
    this._reloj = new RelojTicks(); this.estado = null; this._hud.clear();
    this._entradasLocales.fill(null); this.match = null;
    for (const a of this.aparatos.values()) for (const c of a.colas.values()) c.olvida();
    this._a('todos', this._msjInicio());
    this._info(); this._cambio();
    return this.cfg;
  }
  _msjInicio() { return { t: 'inicio', cfg: this.cfg, duenos: this.slots.map((s) => (s && !s.espera ? [s.peer, s.sub] : null)), pausa: this.pausada, quien: this._quien }; }

  /** Conecta la partida para que un bot maneje a quien pierda el Wi-Fi (usa match.setKind). */
  attach(match) {
    this.match = match;
    for (const s of this.players) { s.bot = false; if (s.tipo === 'remoto' && !s.conectado) this._presta(s, true); }
    return match;
  }
  _presta(s, bot) {
    if (s.espera || s.tipo === 'bot' && !s.fuera || !!s.bot === bot || !this.match?.setKind) return;
    s.bot = bot;
    this.match.setKind(s.i, bot ? 'bot' : 'human', 'normal');
  }

  /** Entrada de alguien que juega en esta computadora (también se pueden pasar a inputs()). */
  setInput(i, input) { this._entradasLocales[i] = input; }

  /**
   * Entradas para sim.step(): un arreglo con una por jugador. Llámalo UNA vez por tick.
   * `locales` (opcional): {asiento: Input} de los que juegan aquí.
   */
  inputs(locales = null) {
    const n = this.cfg?.slots.length || 0, r = new Array(n).fill(null);
    for (let i = 0; i < n; i++) {
      const s = this.slots[i];
      if (!s || (s.tipo === 'bot' && !s.fuera)) continue;
      if (s.tipo === 'local') { r[i] = locales?.[i] ?? this._entradasLocales[i]; continue; }
      const a = this.aparatos.get(s.peer);
      if (s.fuera || !a || !a.conectado) { this._presta(s, true); continue; }
      const cola = this._cola(a, s.sub);
      r[i] = cola.saca();
      this._presta(s, cola.vacios > MUDO); // conectado pero callado (celular bloqueado a medias)
    }
    return r;
  }
  _cola(a, sub) {
    let c = a.colas.get(sub);
    if (!c) a.colas.set(sub, (c = new ColaEntradas({ inmediata: a.papel === PAPEL.CONTROL })));
    return c;
  }

  /**
   * Reparte el estado. Llámalo después de cada step() (o una vez por cuadro) con los eventos
   * nuevos de takeEvents(); decide solo cuándo toca mandar foto.
   */
  sendState(state, events = []) {
    this.estado = state;
    if (this.fase !== 'partida') return;
    if (state.phase !== this._faseAnt) { this._faseAnt = state.phase; if (state.phase === 'matchEnd') this._ultTick = -1; } // el último cuadro llega siempre
    if (events.length) { this._ev.push([state.tick, events]); this.datos.eventos += events.length; }
    const ya = this.ahora();
    const ms = this._reloj.ms(state.tick, ya);
    const dT = state.tick - this._ultTick;
    if (this._forzar || dT >= TICKS_FOTO || (dT > 0 && ya - this._ultMs >= 30) || this._ultTick < 0) this._foto(state, ms, ya);
    this._mandaEventos();
    if (ya - this._hudMs >= 80 || events.length) this._huds(state, events, ya);
  }

  _hayPantallas() { for (const a of this.aparatos.values()) if (a.conectado && a.papel !== PAPEL.CONTROL) return true; return false; }

  _foto(state, ms, ya) {
    this._ultTick = state.tick; this._ultMs = ya;
    if (!this._hayPantallas()) { this._clave = null; return; }
    const datos = this.codec.encodeState(state);
    const acks = [];
    for (const a of this.aparatos.values()) if (a.conectado && a.papel === PAPEL.PANTALLA) for (const [sub, c] of a.colas) acks.push({ peer: a.id, sub, seq: c.ack });
    const cab = { tick: state.tick, ms, acks };
    let b = null;
    const edad = ya - this._claveMs;
    if (this._clave && !this._forzar && edad < CLAVE_CADA) {
      const dif = diferencia(this._clave, datos);
      if (dif.length < datos.length * 0.7 || edad < 200) b = empacaFoto(BIN.DELTA, { ...cab, clave: this._claveN }, dif, PARA.PANTALLAS);
    }
    if (!b) {
      this._clave = datos.slice(); this._claveMs = ya; this._claveN = (this._claveN + 1) & 0xffff; this._forzar = false;
      b = empacaFoto(BIN.CLAVE, { ...cab, clave: this._claveN }, datos, PARA.PANTALLAS);
      this.datos.claves++;
    }
    this.datos.fotos++; this.datos.bytesFotos += b.length; this.datos.bytesCrudos += datos.length;
    this.con.manda(b);
  }

  _mandaEventos() {
    if (!this._ev.length) return;
    if (this._hayPantallas()) this._a('pantallas', { t: 'ev', l: this._ev });
    this._ev = [];
  }

  /** A los celulares que son control solo se les cuenta lo suyo. */
  _huds(state, events, ya) {
    this._hudMs = ya;
    for (const a of this.aparatos.values()) {
      if (!a.conectado || a.papel !== PAPEL.CONTROL) continue;
      const mios = this.players.filter((s) => s.peer === a.id && !s.espera && !s.fuera);
      const l = mios.map((s) => resumenJugador(state, s.i)).filter(Boolean);
      const h = { t: 'hud', f: state.phase, r: state.round, l };
      const sen = [];
      for (const s of mios) for (const e of events) { const k = senalPara(e, s.i, state.players[s.i]?.team); if (k) sen.push([s.sub, ...k]); }
      const txt = JSON.stringify(h);
      if (txt !== this._hud.get(a.id)) { this._hud.set(a.id, txt); if (sen.length) h.g = sen; this._a(a.id, h); }
      else if (sen.length) this._a(a.id, { t: 'hud', g: sen });
    }
  }

  /** Pausa o sigue. `quien` es el nombre que verán los demás. */
  pausar(si = true, quien = '') {
    if (this.fase !== 'partida' || this.pausada === !!si) return;
    this.pausada = !!si; this._quien = si ? limpiaNombre(quien, '') : '';
    if (si && this.estado) { this._ultTick = -1; this._foto(this.estado, this._reloj.t ?? this.ahora(), this.ahora()); }
    this._a('todos', { t: 'pausa', si: this.pausada, quien: this._quien });
    this.emit('pausa', { si: this.pausada, quien });
  }
  // ── La jugada ──────────────────────────────────────────────

  /**
   * Va a pasar la jugada (`p` de Cinta.mejor(), o null si no hubo): cada pantalla recibe la misma y cada control, el aviso.
   * Aquí se salta al instante; quienes entraron por Wi-Fi votan y con la mitad de las personas basta → aviso 'salta'.
   */
  jugada(p) {
    if (this.fase !== 'partida' || !p) return;
    const b = empacaJugada(p, this.codec), n = Math.ceil(b.length / PEDAZO);
    this.rep = { desde: this.ahora(), votos: new Set(), partes: Array.from({ length: n }, (_, k) => b.subarray(k * PEDAZO, (k + 1) * PEDAZO)) };
    this._mandaJugada(PARA.PANTALLAS); this._a('todos', this._msjJugada());
  }
  /** Alguien de esta computadora la saltó: se acaba para todos. */
  cortaJugada() { if (this.rep) this.rep.corte = true; }
  _mandaJugada(para) { const l = this.rep.partes; this._repN = ((this._repN || 0) + 1) & 0xff; l.forEach((d, k) => { const b = new Uint8Array(5 + d.length); b.set([para, BIN.JUGADA, this._repN, k, l.length]); b.set(d, 5); this.con.manda(b); }); }
  _msjJugada() { const n = this._votan(); return { t: 'jugada', van: this.rep.votos.size, de: Math.ceil(n / 2) }; }
  /** Personas que cuentan para saltarla: las de aquí más cada aparato conectado que juega. */
  _votan() { return this.players.filter((s) => !s.fuera && !s.espera && (s.tipo === 'local' || (s.tipo === 'remoto' && s.conectado && s.sub === 0))).length; }
  _vota(a) {
    const R = this.rep;
    if (!R || this.ahora() - R.desde < MASHEO || !this.players.some((s) => s.peer === a.id && !s.espera && !s.fuera)) return;
    R.votos.add(a.id); const m = this._msjJugada(); this._a('todos', m);
    if (m.van >= m.de && !R.ya) { R.ya = true; this.emit('salta', { votos: m.van }); }
  }

  /** Terminó la partida: todos ven los resultados. `extra` es libre (tabla de la copa, premios…). */
  finish(result, extra = null) {
    if (this.fase !== 'partida') return;
    if (this.estado) { this._ultTick = -1; this._foto(this.estado, this._reloj.t ?? this.ahora(), this.ahora()); }
    this._mandaEventos();
    this.resultado = result; this.extra = extra; this.fase = 'fin'; this.pausada = false;
    const salto = !!this.rep && (!!this.rep.ya || !!this.rep.corte); this.rep = null;
    this._limpiaFuera();
    this._a('todos', { t: 'fin', resultado: result, extra, ...(salto ? { salto } : {}) });
    this._info(); this._cambio();
  }
  /** Regresa a todos a la sala. */
  backToLobby() {
    this.fase = 'sala'; this.pausada = false; this.cfg = null; this.estado = null; this.match = null; this.resultado = this.extra = this.rep = null;
    this._limpiaFuera(); this._junta();
    for (const s of this.players) { s.espera = false; s.listo = s.tipo === 'bot'; }
    this._a('todos', { t: 'sala' });
    this._sientaEspera(); this._info(); this._cambio();
  }
  _limpiaFuera() { this.slots.forEach((s, i) => { if (s?.fuera) this.slots[i] = null; }); }

  emote(i, id) { if (EMOTES.includes(id) && this.slots[i]) { this._a('todos', { t: 'emote', i, id }); this.emit('emote', { i, id }); } }
  /** Mensaje libre de la interfaz para todos los aparatos (lo reciben en el aviso 'app'). */
  broadcast(nombre, dato = null) { this._a('todos', { t: 'app', n: String(nombre), d: dato }); }

  stats() {
    const d = this.datos;
    return { ...d, porFoto: d.fotos ? d.bytesFotos / d.fotos : 0, crudoPorFoto: d.fotos ? d.bytesCrudos / d.fotos : 0, aparatos: [...this.aparatos.values()].map((a) => ({ id: a.id, papel: a.papel, conectado: a.conectado, latencia: a.lat, colas: [...a.colas.values()].map((c) => ({ recibidas: c.recibidas, repetidas: c.repetidas, saltadas: c.saltadas, espera: c.q.length })) })) };
  }

  // ── Red ────────────────────────────────────────────────────

  _a(p, m) { this.con.json({ ...m, p }); }

  _cambio() {
    if (this._listaT === null) this._listaT = setTimeout(() => { this._listaT = null; this._mandaLista(); }, 40);
    this.emit('cambio', this);
  }
  _msjLista() {
    return {
      t: 'lista', rev: ++this._rev, h: this.huella, fase: this.fase, nombre: this.nombre, codigo: this.codigo, max: this.max, config: this.config, pausa: this.pausada,
      l: this.players.map((s) => ({ i: s.i, p: s.peer, s: s.sub, k: s.tipo, name: s.name, char: s.char, look: s.look, team: s.team, listo: s.listo, con: s.conectado, lat: s.latencia, papel: s.papel, espera: !!s.espera, ...(s.difficulty ? { dif: s.difficulty } : {}) })),
    };
  }
  _mandaLista() { if (this.aparatos.size) this._a('todos', this._msjLista()); this._info(); }
  _info() {
    const j = this.players.length, x = `${j}|${this.fase}|${this.max}|${this.config.mode ?? this.config.modo ?? ''}|${this.publica}`;
    if (x === this._infoAnt) return;
    this._infoAnt = x;
    this.con.json({ s: 'info', jugadores: j, max: this.max, enPartida: this.fase === 'partida', modo: String(this.config.mode ?? this.config.modo ?? ''), publica: this.publica });
  }

  _late() {
    if (!this.aparatos.size || !this.con.abierta) return;
    const b = new Uint8Array(6);
    b[0] = PARA.TODOS; b[1] = BIN.PING;
    new DataView(b.buffer).setUint32(2, Math.round(this.ahora() * 10) >>> 0);
    this.con.manda(b);
    let cambio = false;
    for (const s of this.players) {
      const a = s.peer && this.aparatos.get(s.peer);
      const l = a ? Math.round(a.lat) : 0;
      if (Math.abs(l - s.latencia) > Math.max(3, s.latencia * 0.25)) { s.latencia = l; cambio = true; }
    }
    if (cambio) this._cambio();
  }

  _mensaje(m) {
    if (m.s) return this._servicio(m);
    const a = this.aparatos.get(m.p);
    if (!a || !this._pasa(a)) return;
    const mio = (sub) => this.players.find((s) => s.peer === a.id && s.sub === (sub | 0));
    switch (m.t) {
      case 'hola': return this._saluda(a, m);
      case 'perfil': {
        const s = mio(m.sub);
        if (!s || (this.fase === 'partida' && !s.espera)) return;
        const d = m.d && typeof m.d === 'object' ? m.d : {};
        this.setSlot(s.i, { ...('name' in d ? { name: d.name } : {}), ...('char' in d ? { char: d.char } : {}), ...('look' in d ? { look: d.look } : {}), ...('team' in d ? { team: d.team } : {}) });
        return;
      }
      case 'listo': { const s = mio(m.sub); if (s) { s.listo = !!m.si; this._cambio(); this.emit('listo', { i: s.i, si: s.listo }); } return; }
      case 'mas': if (a.papel !== PAPEL.PUBLICO) this._masJugador(a, m.d); return;
      case 'menos': { const s = mio(m.sub); if (s) this._dejaAsiento(s); return; }
      case 'salta': return this._vota(a);
      case 'emote': { const s = mio(m.sub), y = this.ahora(); if (s && y - (a.emo || -1e9) > 700) { a.emo = y; this.emote(s.i, m.id); } return; }
      case 'pausa': { const s = mio(0); if (s && !s.espera && !s.fuera && this.fase === 'partida') this.emit('pidePausa', { si: !!m.si, i: s.i, nombre: s.name }); return; } // quien solo está viendo no detiene a los demás
      case 'app': if (typeof m.n === 'string' && m.n.length < 40) this.emit('app', { nombre: m.n, dato: limpiaLook(m.d), aparato: a.id, i: mio(0)?.i ?? -1 }); return;
      case 'clave': { const y = this.ahora(); if (y - (a.pidio || -1e9) > 300) { a.pidio = y; this._forzar = true; } return; }
      default:
    }
  }

  /** Ritmo de mensajes: un celular descompuesto (o alguien jugando a inundar) no puede atascar a quien simula. */
  _pasa(a) {
    const y = this.ahora(); a.v = Math.min(LIMITES.textosDeGolpe, (a.v ?? LIMITES.textosDeGolpe) + ((y - (a.u ?? y)) / 1000) * LIMITES.textosPorSeg); a.u = y;
    if (a.v < 1) { this.datos.tirados = (this.datos.tirados || 0) + 1; return false; }
    a.v--; return true;
  }

  _servicio(m) {
    switch (m.s) {
      case 'creada':
        this.codigo = m.codigo; this.token = m.token; this.puerto = m.puerto; this.direcciones = m.direcciones || [];
        this.con.firme();
        if (!m.regreso) { this.fase = 'sala'; } else {
          if (this.fase === 'cerrada') this.fase = 'sala'; // se recargó la página: la partida se perdió, la gente sigue aquí
          for (const a of this.aparatos.values()) a.conectado = false; // el servidor dirá quién sigue
          this.emit('red', { conectado: true });
        }
        this._infoAnt = null; this._info(); this._pend?.ok(); this._cambio();
        return;
      case 'error':
        if (this._pend) { const p = this._pend; this.con.para(); this._apaga(); p.mal(new ErrorSala(m.c, m.m)); } else if (m.c === 'noSala') this._muere('tiempo', 'La sala se cerró porque esta computadora tardó en volver.'); else if (m.c === 'version') this._muere('version', 'El programa de GORRAZO cambió de versión. Recarga la página y vuelve a crear la sala.');
        return;
      case 'entra': {
        let a = this.aparatos.get(m.id);
        const nuevo = !a;
        if (!a) this.aparatos.set(m.id, (a = { id: m.id, papel: m.papel, conectado: !m.ausente, lat: 0, colas: new Map(), saludo: false }));
        a.conectado = !m.ausente;
        if (a.papel !== m.papel) { a.papel = m.papel; a.colas.clear(); }
        for (const c of a.colas.values()) c.olvida();
        this._hud.delete(a.id);
        if (!a.saludo && m.regreso && a.conectado) { this._a(a.id, { t: 'presentate' }); return; } // esta página se recargó y no sabe quién es: que se presente otra vez
        if (!nuevo && a.conectado) {
          for (const s of this.players) if (s.peer === a.id) { s.conectado = true; s.papel = a.papel; this._presta(s, false); this.emit('vuelve', { i: s.i, nombre: s.name }); }
          this._pon(a); this._sientaEspera(); this._cambio();
        }
        return;
      }
      case 'ausente': {
        const a = this.aparatos.get(m.id);
        if (!a) return;
        a.conectado = false;
        for (const c of a.colas.values()) c.olvida();
        for (const s of this.players) if (s.peer === a.id) { s.conectado = false; s.listo = false; this._presta(s, true); this.emit('ausente', { i: s.i, nombre: s.name }); }
        this._cambio();
        return;
      }
      case 'sale': return this._salio(m.id, m.motivo);
      default:
    }
  }

  /** Primer saludo de un aparato: trae los perfiles de quienes juegan en él. */
  _saluda(a, m) {
    if (a.saludo) return; // volvió: ya se le puso al corriente
    a.saludo = true;
    a.nombre = limpiaNombre(m.aparato, 'Celular');
    if (a.papel !== PAPEL.PUBLICO) {
      const l = Array.isArray(m.jugadores) && m.jugadores.length ? m.jugadores.slice(0, 4) : [{}];
      for (const p of l) this._masJugador(a, p);
    }
    this._pon(a);
  }
  _masJugador(a, perfil) {
    const mios = this.players.filter((s) => s.peer === a.id);
    if (mios.length + (a.quiere?.length || 0) >= 4) return;
    let sub = 0;
    while (mios.some((s) => s.sub === sub)) sub++;
    const i = this._sienta('remoto', perfil, { peer: a.id, sub, papel: a.papel });
    if (i < 0) { (a.quiere ||= []).push(perfil); return this._a(a.id, { t: 'lleno' }); } // en cuanto haya lugar se sienta solo
    this.emit('entra', { i, nombre: this.slots[i].name, papel: a.papel });
  }
  /** Pone al corriente a un aparato que acaba de entrar o volver. */
  _pon(a) {
    if (this.catalogo) this._a(a.id, { t: 'catalogo', d: this.catalogo });
    this._a(a.id, this._msjLista());
    if (this.fase === 'partida') { this._a(a.id, this._msjInicio()); this._forzar = true; if ((this.pausada || this.rep) && this.estado) { this._ultTick = -1; this._foto(this.estado, this._reloj.t ?? this.ahora(), this.ahora()); } if (this.rep) { if (a.papel !== PAPEL.CONTROL) this._mandaJugada(a.id); this._a(a.id, this._msjJugada()); } }
    else if (this.fase === 'fin') this._a(a.id, { t: 'fin', resultado: this.resultado, extra: this.extra });
  }

  _dejaAsiento(s) {
    if (this.fase === 'partida' && !s.espera) { s.fuera = true; s.conectado = false; this._presta(s, true); } else this._vacia(s.i);
    this._cambio();
  }
  _salio(id, motivo) {
    const a = this.aparatos.get(id);
    if (!a) return;
    this.aparatos.delete(id);
    for (const s of this.players) if (s.peer === id) { this.emit('sale', { i: s.i, nombre: s.name, motivo }); this._dejaAsiento(s); }
    this._cambio();
  }

  _binario(b) {
    const a = this.aparatos.get(b[0]);
    if (!a) return;
    if (b[1] === BIN.ENTRADA) {
      const e = desempacaEntrada(b, 1);
      if (e && e.sub < 4 && this.fase === 'partida') this._cola(a, e.sub).mete(e);
    } else if (b[1] === BIN.PONG && b.length === 6) {
      const t = new DataView(b.buffer, b.byteOffset).getUint32(2);
      const r = (((Math.round(this.ahora() * 10) >>> 0) - t) >>> 0) / 10;
      if (r < 10_000) a.lat = a.lat ? a.lat + (r - a.lat) * 0.3 : r;
    }
  }
}

// ── Resumen para el celular como control ─────────────────────

const r2 = (v) => Math.round((v || 0) * 100) / 100;

/** 1 = ganó. Con equipos o en cooperativo todos los del equipo comparten lugar; 0 = nadie ganó. */
function lugarDe(state, p) {
  const r = state.result;
  if (r) {
    if (r.team >= 0) return r.team === p.team ? 1 : 2;
    if (r.winner < 0) return 0;
    const k = r.order?.indexOf(p.i) ?? -1; if (k >= 0) return k + 1;
  }
  const mio = cuenta(state, p); return 1 + state.players.filter((x) => x.i !== p.i && cuenta(state, x) > mio).length;
}
/** El número que enseña el marcador de la pantalla: en Pinta es el porcentaje y en La reta los que llevas al hilo. */
const cuenta = (state, p) => (state.mode === 'pinta' ? Math.round(state.share?.[p.i] || 0) : state.mode === 'reta' ? p.streak || 0 : Math.floor(p.score || 0));

/** Lo que necesita saber un mando sobre su jugador. */
export function resumenJugador(state, i) {
  const p = state.players?.find((x) => x.i === i);
  if (!p) return null;
  let gorra = 'puesta';
  if (!p.hasCap) {
    const c = state.caps?.find((x) => x.owner === i && !x.ghost);
    gorra = !c ? 'fuera' : c.st === 'ground' ? 'piso' : c.st === 'out' || c.st === 'deflect' ? 'fuera' : 'regresa';
  }
  const activo = !!p.alive && !p.benched, orilla = !activo && !!state.banqueta?.some((b) => b.i === i);
  if (orilla) gorra = 'puesta'; // en la banqueta siempre hay globo que aventar
  return {
    i, vivo: activo, banca: !!p.benched, gorra, score: cuenta(state, p), kos: p.kos || 0, vidas: p.lives ?? null, poder: p.power || null, escudo: !!p.shield,
    dash: p.dashCd > 0.02 ? 1 : 0, atur: p.stun > 0 ? 1 : 0, oro: !!p.gold, lata: !!p.hot, team: p.team ?? 0, rev: activo ? 0 : Math.ceil(p.respawnT || 0), orilla,
    carta: state.phase === 'carta' && state.carta?.quien === i && !state.carta.id ? 1 : 0,
    lugar: lugarDe(state, p), de: state.players.length, eq: state.teamScore || state.stage ? 1 : 0,
  };
}

/** Eventos que el mando debe sentir (vibración, destello y sonido): [clave, dato?] o null. */
export function senalPara(e, i, team = i) {
  const yo = e.i === i;
  switch (e.e) {
    case 'ko': return e.v === i ? ['ko', typeof e.cause === 'string' ? e.cause : ''] : e.by === i ? ['noqueo'] : null;
    case 'catch': return yo ? [e.dash ? 'recarga' : 'atrapa'] : null;
    case 'burla': return yo ? ['burla'] : null;
    case 'burlaFin': return yo && e.premio ? ['prendido'] : null;
    case 'throw': return yo ? ['lanza', Math.round((e.charge || 0) * 10) / 10] : null;
    case 'shove': return e.v === i && e.what === 1 ? ['empujon'] : null;
    case 'clank': return e.a === i || e.b === i ? ['choque'] : null;
    case 'shieldBreak': return e.v === i ? ['escudo'] : null;
    case 'deflect': return yo ? ['desvio'] : null;
    case 'respawn': return yo ? ['revive'] : null;
    case 'canTake': return yo ? ['lata', e.type || ''] : null;
    case 'goldTake': return yo ? ['oro'] : null;
    case 'hotPass': return e.to === i ? ['caliente'] : null;
    case 'cartas': return e.quien === i ? ['carta'] : null;
    case 'cartaSel': return e.quien === i ? ['cartaSel'] : null;
    case 'cartaElige': return ['cartaVa', e.id];
    case 'banqueta': return yo ? ['orilla'] : null;
    case 'globoCae': return yo && e.a.length ? ['mancha'] : e.a.includes(i) ? ['pintura'] : null;
    case 'goal': return e.i === i ? [e.own ? 'autogol' : 'gol'] : ['golazo', e.team === team ? 1 : 0];
    case 'kick': return yo && e.fuerte ? ['canonazo'] : null;
    case 'go': return ['ya'];
    case 'countdown': return ['cuenta', e.n ?? 0];
    case 'roundEnd': case 'matchEnd': return [e.e === 'roundEnd' ? 'ronda' : 'fin', e.winner === i || (e.team >= 0 && e.team === team) ? 1 : 0];
    default: return null;
  }
}

// ═════════════════════════════════════════════════════════════
export class SalaCliente extends Emisor {
  /**
   * @param {object} [o] { url, codec, WebSocket, ahora, memoria, version, huella, predice: (cfg, i) → Prediccion }
   */
  constructor({ url, codec, WebSocket, ahora = ahoraMs, memoria, predice = null, version = VERSION, huella = '' } = {}) {
    super();
    this.version = version; this.huella = huella;
    this.rep = null;                        // la jugada que mandó el anfitrión, lista para verse
    this.votos = null;                      // { van, de } personas que quieren saltarla
    this.url = url || urlDelServidor();
    this.codec = codec || codecDeLaSim || codecJSON;
    this.ahora = ahora;
    this.memoria = memoria || new Memoria();
    this.predice = predice;
    this.con = new Conexion({ url: this.url, WebSocket });
    this.id = 0; this.codigo = null; this.papel = PAPEL.PANTALLA; this.token = null;
    this.fase = 'cerrada';                  // cerrada | sala | partida | fin
    this.conectado = false; this.pausada = false; this.quienPausa = ''; this.anfitrion = true;
    this.players = []; this.config = {}; this.catalogo = null; this.cfg = null; this.nombre = ''; this.max = MAX;
    this.linea = new LineaTiempo();
    this.latencia = 0;
    this._claves = new Map();
    this._ev = [];
    this._seq = [0, 0, 0, 0]; this._pred = new Map(); this._bot = [0, 0, 0, 0];
    this.datos = { fotos: 0, bytesFotos: 0, bytesTexto: 0, malas: 0, eventos: 0, entradas: 0 };
    this.con.on('abre', () => this._presenta());
    this.con.on('mensaje', (m) => this._mensaje(m));
    this.con.on('binario', (b) => this._binario(b));
    this.con.on('corta', () => { this.conectado = false; if (this.token) this.emit('reconectando', {}); });
    this.con.on('rinde', () => this._termina('red', this.token ? 'Se perdió la conexión con la sala.' : ERRORES.sinServidor));
  }

  /**
   * Entra a una sala. Acepta el código ('B7KM'), nada (la única sala abierta) o
   * {codigo, papel:'pantalla'|'control'|'publico', jugadores:[perfil…], aparato:'iPhone de Ana'}.
   */
  join(op = {}) {
    const o = typeof op === 'string' ? { codigo: op } : op || {};
    if (!this.url) return Promise.reject(new ErrorSala('sinServidor'));
    this._pide = limpiaCodigo(o.codigo || '') || (o.codigo ? String(o.codigo).slice(0, 8) : null);
    this.papel = o.papel || PAPEL.PANTALLA;
    this._perfiles = (o.jugadores?.length ? o.jugadores : [{}]).slice(0, 4).map((p) => ({ ...p }));
    this._aparato = o.aparato || '';
    return new Promise((ok, mal) => {
      const t = setTimeout(() => { if (this._pend) { this._pend = null; this.con.para(); mal(new ErrorSala('sinServidor')); } }, 9000);
      this._pend = { ok: () => { clearTimeout(t); this._pend = null; ok(this); }, mal: (e) => { clearTimeout(t); this._pend = null; this.con.para(); mal(e); } };
      this.con.arranca();
    });
  }

  /** ¿Este aparato tiene un lugar guardado de hace poco? {codigo, papel} o null. */
  lugarGuardado() { const m = this.memoria.busca(); return m ? { codigo: m.codigo, papel: m.papel } : null; }

  _presenta() {
    if (this.token) { this.con.json({ s: 'entrar', v: this.version, papel: this.papel, token: this.token, codigo: this.codigo, soloRegreso: true }); return; }
    const m = this.memoria.busca(limpiaCodigo(this._pide || ''));
    this.con.json({ s: 'entrar', v: this.version, papel: this.papel, codigo: this._pide, ...(m ? { token: m.token, respaldo: m.respaldo } : {}) });
  }

  leave() {
    if (this.con.abierta) this.con.json({ s: 'salir' });
    this.memoria.olvida();
    this.token = null; this.fase = 'cerrada'; this.conectado = false;
    setTimeout(() => this.con.para(4000), 60);
  }

  // ── Sala ───────────────────────────────────────────────────

  onChange(fn) { return this.on('cambio', fn); }
  /** Mis jugadores en orden (casi siempre uno). */
  get mios() { return this.players.filter((p) => p.p === this.id).sort((a, b) => a.s - b.s); }
  get yo() { return this.mios[0] || null; }
  /** Asientos que se controlan desde este aparato: [i…]. */
  get misAsientos() { return this.mios.map((p) => p.i); }

  setPerfil(perfil, sub = 0) { Object.assign((this._perfiles[sub] ||= {}), perfil); return this._t({ t: 'perfil', sub, d: perfil }); }
  setListo(si = true, sub = 0) { return this._t({ t: 'listo', sub, si: !!si }); }
  addLocal(perfil = {}) { return this._t({ t: 'mas', d: perfil }); }
  removeLocal(sub) { return this._t({ t: 'menos', sub }); }
  emote(id, sub = 0) { return this._t({ t: 'emote', sub, id }); }
  pedirPausa(si = true) { return this._t({ t: 'pausa', si: !!si }); }
  /** Voto para saltar la jugada. */
  pedirSalto() { return this._t({ t: 'salta' }); }
  /** Mensaje libre para la interfaz del anfitrión (lo recibe en 'app'). */
  pedir(nombre, dato = null) { return this._t({ t: 'app', n: nombre, d: limpiaLook(dato) }); }

  // ── Partida ────────────────────────────────────────────────

  /**
   * Manda la entrada de un tick (llámalo a 60 por segundo en pantalla propia).
   * `sub` = cuál de los jugadores de este aparato · `t` = momento que le toca a ese tick.
   */
  sendInput(input, sub = 0, t = this.ahora()) {
    const e = redondeaEntrada(input || entradaVacia());
    const seq = (this._seq[sub] = (this._seq[sub] + 1) & 0xffff);
    this._pred.get(sub)?.entrada(seq, e, t);
    if (this.fase !== 'partida') return false;
    const ok = this.con.manda(empacaEntrada(sub, seq, e));
    if (ok) this.datos.entradas++;
    this._bot[sub] = botonesDe(e);
    return ok;
  }

  /**
   * Estado listo para dibujar en el momento `t` (performance.now()). null si aún no llega nada.
   * Los demás van interpolados; tu muñeco va adelantado con predicción.
   */
  stateAt(t = this.ahora()) {
    const s = this.linea.en(t);
    if (!s) return null;
    if (!this._pred.size || !this.predice) return s;
    let r = s;
    for (const [sub, pr] of this._pred) {
      const k = s.players.findIndex((p) => p.i === pr.i);
      if (k < 0) continue;
      const m = pr.en(t, s.players[k], this.pausada), g = pr.adelanto?.gorra(t, s, this.pausada);
      if (!m && !g) continue;
      if (r === s) r = { ...s, players: s.players.slice() };
      r.players[k] = { ...s.players[k], ...m };
      if (g) { r.players[k].hasCap = false; r.caps = [...r.caps.filter((c) => c.id !== g.id), g]; }
    }
    return r;
  }

  /** Eventos cuyo momento ya se está dibujando. Llámalo después de stateAt(). */
  takeEvents() {
    const tick = this.linea.tick, r = [], l = [...this._pred.values()].map((p) => p.adelanto).filter(Boolean), t = l.length ? this.ahora() : 0;
    for (const a of l) r.push(...a.saca()); // lo tuyo suena y se ve al apretar; cuando llega el aviso del anfitrión, ya no se repite
    while (this._ev.length && (this._ev[0][0] <= tick || this._ev.length > 400)) for (const e of this._ev.shift()[1]) if (!l.some((a) => a.yaSeVio(e, t))) r.push(e);
    this.datos.eventos += r.length;
    return r;
  }

  stats() {
    const l = this.linea;
    return {
      ...this.datos, latencia: this.latencia, colchon: Math.round(l.colchon), variacion: Math.round(l.variacion || 0), intervalo: Math.round(l.intervalo),
      cuadros: l.cuadros, secos: l.secos, saltos: l.saltos,
      prediccion: [...this._pred.values()].map((p) => p.medidas?.()),
    };
  }

  // ── Red ────────────────────────────────────────────────────

  _t(m) { return this.con.json(m); }

  _termina(motivo, texto) {
    this.con.para(4000);
    const p = this._pend;
    this.fase = 'cerrada'; this.conectado = false; this.token = null;
    if (motivo !== 'red') this.memoria.olvida();
    if (p) p.mal(new ErrorSala(motivo === 'red' ? 'sinServidor' : motivo, texto));
    else this.emit('cerrada', { motivo, texto });
  }

  _mensaje(m) {
    if (m.s) return this._servicio(m);
    switch (m.t) {
      case 'lista': {
        if (this.huella && m.h && m.h !== this.huella) return this._termina('version', ERRORES.version);
        this.players = (m.l || []).map((p) => ({ ...p, tipo: p.k, conectado: p.con, latencia: p.lat, mio: p.p === this.id }));
        this.config = m.config || {}; this.nombre = m.nombre || ''; this.max = m.max || MAX;
        // La sala ya va en otra cosa (se recargó el juego anfitrión, o el aviso se perdió en un corte): hay que ir para allá.
        const aSala = m.fase === 'sala' && (this.fase === 'partida' || this.fase === 'fin');
        if (this.fase !== m.fase && !(m.fase === 'partida' && !this.cfg) && !aSala) this.fase = m.fase;
        this._pend?.ok();
        if (aSala) this._aSala();
        this.emit('cambio', this);
        return;
      }
      case 'catalogo': this.catalogo = m.d; this.emit('catalogo', m.d); return;
      case 'inicio': return this._inicia(m);
      case 'ev': for (const x of m.l || []) if (Array.isArray(x) && Array.isArray(x[1])) this._ev.push(x); return;
      case 'hud': this.emit('hud', m); return;
      case 'pausa': this.pausada = !!m.si; this.quienPausa = this.pausada ? limpiaNombre(m.quien, '') : ''; this.linea.congelada = this.pausada; this.emit('pausa', { si: this.pausada, quien: this.quienPausa }); return;
      case 'fin': this.fase = 'fin'; this.pausada = false; this.linea.congelada = true; this._pred.clear(); this.emit('fin', { resultado: m.resultado, extra: m.extra, ...(m.salto ? { salto: true } : {}) }); return;
      case 'sala': return this._aSala();
      case 'jugada': this.votos = { van: m.van | 0, de: m.de | 0 }; this.emit('jugada', this.votos); return;
      case 'presentate': this._t({ t: 'hola', jugadores: this._perfiles, aparato: this._aparato }); return;
      case 'emote': this.emit('emote', { i: m.i, id: m.id }); return;
      case 'lleno': this.emit('lleno', { texto: 'La sala está llena: puedes mirar mientras se libera un lugar.' }); return;
      case 'app': this.emit('app', { nombre: m.n, dato: m.d }); return;
      default:
    }
  }

  _aSala() { this.fase = 'sala'; this.cfg = null; this.pausada = false; this.quienPausa = ''; this.rep = this.votos = null; this._pred.clear(); this._ev = []; this.emit('sala', {}); }

  _inicia(m) {
    const misma = this.cfg && this.cfg.seed === m.cfg.seed && this.fase === 'partida';
    this.cfg = m.cfg; this.duenos = m.duenos || []; this.fase = 'partida'; this.pausada = !!m.pausa; this.quienPausa = this.pausada ? limpiaNombre(m.quien, '') : '';
    this.linea.congelada = this.pausada;
    if (!misma) { this.linea.reinicia(); this._ev = []; this._claves.clear(); this.rep = this.votos = null; }
    this._pred.clear();
    this.duenos.forEach((d, i) => { if (d && d[0] === this.id && this.papel === PAPEL.PANTALLA && this.predice) { const p = this.predice(m.cfg, i); if (p) this._pred.set(d[1], p); } });
    if (!misma) this.emit('inicio', { cfg: m.cfg, misAsientos: this.duenos.flatMap((d, i) => (d && d[0] === this.id ? [i] : [])) });
    else this.emit('sigue', { cfg: m.cfg });
  }

  _servicio(m) {
    switch (m.s) {
      case 'dentro': {
        const era = this.token;
        this.id = m.id; this.token = m.token; this.codigo = m.codigo; this.nombre = m.nombre || ''; this.conectado = true; this.anfitrion = m.anfitrion !== false;
        this.con.firme();
        this.memoria.guarda(m.token, m.codigo, this.papel);
        this._t({ t: 'hola', jugadores: this._perfiles, aparato: this._aparato });
        if (era) this.emit('reconectado', {});
        return;
      }
      case 'error':
        if (m.c === 'formato' || m.c === 'ocupado') { this.datos.malas++; return; }
        if (m.c === 'version') return this._termina('version', ERRORES.version);
        return this._termina(m.c, m.m);
      case 'anfitrion': this.anfitrion = !!m.presente; this.emit('anfitrion', { presente: this.anfitrion }); return;
      case 'cerrada': return this._termina('cerrada', m.motivo === 'servidor' ? 'Se cerró el juego en la computadora.' : 'Quien creó la sala se fue. La partida terminó.');
      case 'echado': return this._termina('echado', m.m);
      default:
    }
  }

  _binario(b) {
    if (b[0] === BIN.PING && b.length === 5) {
      const r = b.slice(); r[0] = BIN.PONG; this.con.manda(r);
      return;
    }
    if (b[0] === BIN.JUGADA && b.length > 4) return this._pedazo(b);
    const f = desempacaFoto(b);
    if (!f || !this.cfg) return;
    this.datos.fotos++; this.datos.bytesFotos += b.length;
    try {
      let crudo;
      if (f.tipo === BIN.CLAVE) {
        crudo = f.datos.slice();
        this._claves.set(f.clave, crudo);
        if (this._claves.size > 3) this._claves.delete(this._claves.keys().next().value);
      } else {
        const base = this._claves.get(f.clave);
        if (!base) return this._pideClave();
        crudo = aplicaDiferencia(base, f.datos);
      }
      const estado = this.codec.decodeState(crudo);
      const y = this.ahora();
      if (this.linea.mete(f.tick, f.ms, estado, y)) {
        for (const [sub, pr] of this._pred) {
          const ack = f.acks.find((a) => a.peer === this.id && a.sub === sub);
          const p = estado.players.find((q) => q.i === pr.i);
          if (ack && p) pr.foto(p, ack.seq, estado, y);
        }
      }
      this.latencia = this.yo?.latencia ?? 0;
    } catch { this.datos.malas++; this._pideClave(); }
  }
  _pedazo(b) {
    const [, num, k, n] = b;
    if (!this._ped || this._ped.num !== num) this._ped = { num, l: [] };
    this._ped.l[k] = b.slice(4);
    if (this._ped.l.filter(Boolean).length < n) return;
    const l = this._ped.l, t = new Uint8Array(l.reduce((a, q) => a + q.length, 0)); let o = 0;
    for (const q of l) { t.set(q, o); o += q.length; }
    this._ped = null;
    if (this.cfg && this.fase === 'partida') this.rep = desempacaJugada(t, this.codec);
    if (!this.rep) this.datos.malas++;
  }
  _pideClave() { const y = this.ahora(); if (y - (this._pideMs || -1e9) > 400) { this._pideMs = y; this._t({ t: 'clave' }); } }
}
