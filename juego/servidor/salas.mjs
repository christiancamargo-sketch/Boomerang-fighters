// ─────────────────────────────────────────────────────────────
// SALAS: el servidor solo abre salas, guarda lugares y reparte mensajes.
// No sabe nada del juego: quien crea la sala es quien simula.
// ─────────────────────────────────────────────────────────────
import { randomBytes, randomInt } from 'node:crypto';
import { armaMarco } from './websocket.mjs';
import {
  VERSION, LIMITES, BIN, PARA, PAPEL, ERRORES, LETRAS_CODIGO, leeJSON, limpiaNombre, limpiaCodigo,
} from '../src/net/protocolo.js';

const ficha = () => randomBytes(16).toString('hex');

/** Cubeta de ritmo: `ritmo` por segundo con un colchón de `tope`. */
class Cubeta {
  constructor(ritmo, tope) { this.r = ritmo; this.t = tope; this.v = tope; this.u = Date.now(); }
  gasta(n) {
    const a = Date.now();
    this.v = Math.min(this.t, this.v + ((a - this.u) / 1000) * this.r); this.u = a;
    this.v -= n;
    return this.v >= 0;
  }
}

export class Salas {
  constructor({ bitacora = () => {}, limites = {}, direcciones = async () => [], puerto = () => 0 } = {}) {
    this.lim = { ...LIMITES, porIp: 16, total: 80, ...limites };
    this.salas = new Map();      // código → sala
    this.con = new Set();
    this.bitacora = bitacora;
    this.direcciones = direcciones;
    this.puerto = puerto;
    this.reloj = setInterval(() => this._late(), 1000);
    this.reloj.unref?.();
  }

  /** ¿Se puede aceptar otra conexión de esta dirección? */
  cabe(ip, propia) {
    if (this.con.size >= this.lim.total) return false;
    if (propia) return true;
    let n = 0;
    for (const c of this.con) if (c.ip === ip) n++;
    return n < this.lim.porIp;
  }

  /** Recibe una conexión recién abierta. Regresa los avisos que necesita ConexionWS. */
  nueva(ip, propia) {
    const c = {
      ws: null, ip, propia, rol: null, sala: null, id: 0, papel: null, ficha: null, desde: Date.now(),
      msj: new Cubeta(300, 600), bytes: new Cubeta(96 * 1024, 256 * 1024),
    };
    return {
      c,
      avisos: {
        max: this.lim.textoCliente,
        alMarco: (n) => c.msj.gasta(1) && c.bytes.gasta(n),
        alMensaje: (d, bin) => (bin ? this._binario(c, d) : this._texto(c, d)),
        alCerrar: (codigo) => this._cerro(c, codigo),
      },
      listo: (ws) => { c.ws = ws; this.con.add(c); },
    };
  }

  info() {
    const l = [];
    for (const s of this.salas.values()) if (s.publica) {
      l.push({
        codigo: s.codigo, nombre: s.nombre, jugadores: s.info.jugadores ?? s.aparatos.size, max: s.info.max ?? this.lim.jugadores,
        enPartida: !!s.info.enPartida, modo: s.info.modo ?? null, abierta: !s.cerrada && s.aparatos.size < this.lim.conexiones,
      });
    }
    return l;
  }

  cierraTodo() {
    clearInterval(this.reloj);
    for (const s of [...this.salas.values()]) this._cierraSala(s, 'servidor');
    for (const c of this.con) c.ws?.cierra(1001, 'servidor apagado');
  }

  // ── Texto ──────────────────────────────────────────────────

  _error(c, cual, cerrar = false) {
    c.ws.json({ s: 'error', c: cual, m: ERRORES[cual] || cual });
    if (cerrar) c.ws.cierra(4000, cual);
  }

  _texto(c, txt) {
    const m = leeJSON(txt, c.rol === 'anfitrion' ? this.lim.textoAnfitrion : this.lim.textoCliente);
    if (!m) return this._malo(c);
    if (typeof m.s === 'string') return this._servicio(c, m);
    if (typeof m.t !== 'string' || !c.sala) return this._malo(c);
    if (c.rol === 'anfitrion') return this._reparteTexto(c.sala, m);
    // celular → anfitrión, con el remitente puesto por el servidor (no se puede falsificar)
    m.p = c.id;
    const h = c.sala.anfitrion;
    if (h) h.ws.json(m);
  }

  _malo(c) {
    c.malos = (c.malos || 0) + 1;
    if (c.malos > 5) c.ws.cierra(1008, 'mensajes no válidos');
    else this._error(c, 'formato');
  }

  _reparteTexto(sala, m) {
    const para = m.p; delete m.p;
    if (Number.isInteger(para) && para > 0 && para < PARA.CONTROLES) {
      sala.aparatos.get(para)?.con?.ws.json(m);
      return;
    }
    const marco = armaMarco(JSON.stringify(m), false);
    for (const a of sala.aparatos.values()) {
      if (!a.con) continue;
      if (para === 'pantallas' && a.papel === PAPEL.CONTROL) continue;
      if (para === 'controles' && a.papel !== PAPEL.CONTROL) continue;
      a.con.ws.manda(marco);
    }
  }

  _servicio(c, m) {
    switch (m.s) {
      case 'ping': return c.ws.json({ s: 'pong', n: Number(m.n) || 0 });
      case 'crear': return this._crear(c, m);
      case 'entrar': return this._entrar(c, m);
      case 'salir':
        if (c.rol === 'aparato') this._saca(c.sala, c.id, 'salio');
        c.ws.cierra(1000, 'adiós');
        return;
      default: break;
    }
    if (c.rol !== 'anfitrion') return this._malo(c);
    const s = c.sala;
    switch (m.s) {
      case 'echar': {
        const a = s.aparatos.get(m.id);
        if (!a) return;
        if (m.vetar && !a.propia) s.vetados.add(a.ip);
        a.con?.ws.json({ s: 'echado', m: ERRORES.vetado });
        const con = a.con;
        this._saca(s, a.id, 'echado');
        con?.ws.cierra(4003, 'echado');
        return;
      }
      case 'info': {
        const n = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : undefined);
        s.info = {
          jugadores: n(m.jugadores, 99), max: n(m.max, 99), enPartida: !!m.enPartida,
          modo: typeof m.modo === 'string' ? m.modo.slice(0, 20) : null,
        };
        if (typeof m.publica === 'boolean') s.publica = m.publica;
        if (typeof m.cerrada === 'boolean') s.cerrada = m.cerrada;
        if (typeof m.nombre === 'string') s.nombre = limpiaNombre(m.nombre, s.nombre);
        return;
      }
      case 'cerrar': this._cierraSala(s, 'anfitrion'); c.ws.cierra(1000, 'sala cerrada'); return;
      default: return this._malo(c);
    }
  }

  async _crear(c, m) {
    if (m.v !== VERSION) return this._error(c, 'version', true);
    if (c.rol) return this._error(c, 'ocupado');
    // ¿regresa el anfitrión después de un corte?
    if (typeof m.token === 'string') {
      for (const s of this.salas.values()) if (s.ficha === m.token) {
        const viejo = s.anfitrion;
        if (viejo && viejo !== c) { viejo.sala = null; viejo.rol = null; viejo.ws.cierra(4001, 'otra pestaña'); }
        clearTimeout(s.espera); s.espera = null;
        this._ponAnfitrion(c, s);
        c.ws.json({ s: 'creada', codigo: s.codigo, token: s.ficha, regreso: true, ...(await this._enlaces()) });
        for (const a of s.aparatos.values()) {
          c.ws.json({ s: 'entra', id: a.id, papel: a.papel, regreso: true, ausente: !a.con });
          a.con?.ws.json({ s: 'anfitrion', presente: true });
        }
        return;
      }
      if (m.soloRegreso) return this._error(c, 'noSala', true);
    }
    const tope = this.lim.salas + (c.propia ? 2 : 0); // la compu dueña siempre tiene lugar
    if (this.salas.size >= tope) return this._error(c, 'muchasSalas', true);
    let codigo;
    do { codigo = Array.from({ length: 4 }, () => LETRAS_CODIGO[randomInt(LETRAS_CODIGO.length)]).join(''); } while (this.salas.has(codigo));
    const s = {
      codigo, nombre: limpiaNombre(m.nombre, 'Sala'), publica: m.publica !== false, cerrada: false, propia: c.propia,
      ficha: ficha(), anfitrion: null, aparatos: new Map(), vetados: new Set(), info: {}, sigId: 1, espera: null, creada: Date.now(),
    };
    this.salas.set(codigo, s);
    this._ponAnfitrion(c, s);
    this.bitacora('sala', `Se abrió la sala ${codigo}`);
    c.ws.json({ s: 'creada', codigo, token: s.ficha, regreso: false, ...(await this._enlaces()) });
  }

  _ponAnfitrion(c, s) {
    c.rol = 'anfitrion'; c.sala = s; s.anfitrion = c;
    c.msj = new Cubeta(900, 2400); c.bytes = new Cubeta(2 << 20, 8 << 20);
    c.ws.max = Math.max(this.lim.textoAnfitrion, this.lim.binAnfitrion);
  }

  async _enlaces() {
    const dirs = await this.direcciones();
    return { puerto: this.puerto(), direcciones: dirs.map((d) => ({ ip: d.ip, tipo: d.tipo })) };
  }

  _entrar(c, m) {
    if (m.v !== VERSION) return this._error(c, 'version', true);
    if (c.rol) return this._error(c, 'ocupado');
    const papel = Object.values(PAPEL).includes(m.papel) ? m.papel : PAPEL.PANTALLA;
    // 1) ¿trae ficha de un lugar guardado?
    if (typeof m.token === 'string' && m.token.length === 32) {
      for (const s of this.salas.values()) for (const a of s.aparatos.values()) if (a.ficha === m.token) {
        if (a.con && m.respaldo) break; // la ficha vino de otra pestaña que sigue viva: entra como nuevo
        const viejo = a.con;
        if (viejo) { viejo.sala = null; viejo.rol = null; viejo.ws.cierra(4001, 'otra pestaña'); }
        clearTimeout(a.espera); a.espera = null;
        a.con = c; a.papel = papel; a.ip = c.ip;
        c.rol = 'aparato'; c.sala = s; c.id = a.id; c.papel = papel;
        c.ws.json({ s: 'dentro', id: a.id, token: a.ficha, codigo: s.codigo, nombre: s.nombre, regreso: true, anfitrion: !!s.anfitrion });
        s.anfitrion?.ws.json({ s: 'entra', id: a.id, papel, regreso: true });
        return;
      }
      if (m.soloRegreso) return this._error(c, 'noSala', true);
    }
    // 2) lugar nuevo
    let s = null;
    const codigo = limpiaCodigo(m.codigo);
    if (codigo) s = this.salas.get(codigo) || null;
    else if (m.codigo == null || m.codigo === '') {
      const abiertas = [...this.salas.values()].filter((x) => x.publica);
      const propias = abiertas.filter((x) => x.propia);
      if (abiertas.length === 1) s = abiertas[0];
      else if (propias.length === 1) s = propias[0];
      else if (abiertas.length > 1) return this._error(c, 'variasSalas', true);
    }
    if (!s) {
      // adivinar códigos no sale gratis
      c.fallos = (c.fallos || 0) + 1;
      return this._error(c, 'noSala', true);
    }
    if (s.vetados.has(c.ip)) return this._error(c, 'vetado', true);
    if (s.cerrada) return this._error(c, 'cerrada', true);
    if (s.aparatos.size >= this.lim.conexiones) return this._error(c, 'llena', true);
    let id = s.sigId;
    while (s.aparatos.has(id)) id = id >= 250 ? 1 : id + 1;
    s.sigId = id >= 250 ? 1 : id + 1;
    const a = { id, ficha: ficha(), con: c, papel, ip: c.ip, propia: c.propia, espera: null };
    s.aparatos.set(id, a);
    c.rol = 'aparato'; c.sala = s; c.id = id; c.papel = papel;
    c.ws.json({ s: 'dentro', id, token: a.ficha, codigo: s.codigo, nombre: s.nombre, regreso: false, anfitrion: !!s.anfitrion });
    s.anfitrion?.ws.json({ s: 'entra', id, papel, regreso: false });
    this.bitacora('entra', `Entró un aparato a la sala ${s.codigo} (${s.aparatos.size} conectados)`);
  }

  // ── Binario ────────────────────────────────────────────────

  _binario(c, d) {
    const s = c.sala;
    if (!s || d.length < 2) return this._malo(c);
    if (c.rol === 'aparato') {
      if (d.length > this.lim.binCliente || (d[0] !== BIN.ENTRADA && d[0] !== BIN.PONG)) return this._malo(c);
      const h = s.anfitrion;
      if (!h) return;
      const b = Buffer.allocUnsafe(d.length + 1);
      b[0] = c.id; d.copy(b, 1);
      h.ws.binario(b);
      return;
    }
    if (d.length > this.lim.binAnfitrion) return this._malo(c);
    const para = d[0], tipo = d[1];
    const marco = armaMarco(d.subarray(1));
    const uno = para > 0 && para < PARA.CONTROLES ? [s.aparatos.get(para)] : s.aparatos.values();
    for (const a of uno) {
      if (!a || !a.con) continue;
      if (para === PARA.PANTALLAS && a.papel === PAPEL.CONTROL) continue;
      if (para === PARA.CONTROLES && a.papel !== PAPEL.CONTROL) continue;
      const w = a.con.ws;
      if (tipo === BIN.DELTA) w.foto(marco);
      else { if (tipo === BIN.CLAVE) w.olvidaFoto(); w.manda(marco); }
    }
  }

  // ── Entradas y salidas ─────────────────────────────────────

  _cerro(c, codigo) {
    this.con.delete(c);
    const s = c.sala;
    if (!s) return;
    if (c.rol === 'anfitrion') {
      if (s.anfitrion !== c) return;
      s.anfitrion = null;
      if (codigo === 4000 || codigo === 1000) return this._cierraSala(s, 'anfitrion');
      for (const a of s.aparatos.values()) a.con?.ws.json({ s: 'anfitrion', presente: false });
      s.espera = setTimeout(() => this._cierraSala(s, 'anfitrion'), this.lim.graciaAnfitrion);
      s.espera.unref?.();
      return;
    }
    const a = s.aparatos.get(c.id);
    if (!a || a.con !== c) return;
    a.con = null;
    if (codigo === 4000) return this._saca(s, a.id, 'salio');
    s.anfitrion?.ws.json({ s: 'ausente', id: a.id });
    a.espera = setTimeout(() => this._saca(s, a.id, 'tiempo'), this.lim.gracia);
    a.espera.unref?.();
  }

  _saca(s, id, motivo) {
    const a = s?.aparatos.get(id);
    if (!a) return;
    clearTimeout(a.espera);
    s.aparatos.delete(id);
    if (a.con) { a.con.sala = null; a.con.rol = null; a.con = null; }
    s.anfitrion?.ws.json({ s: 'sale', id, motivo });
  }

  _cierraSala(s, motivo) {
    if (!this.salas.delete(s.codigo)) return;
    clearTimeout(s.espera);
    for (const a of s.aparatos.values()) {
      clearTimeout(a.espera);
      if (a.con) {
        a.con.sala = null; a.con.rol = null;
        a.con.ws.json({ s: 'cerrada', motivo });
        a.con.ws.cierra(4002, 'sala cerrada');
      }
    }
    if (s.anfitrion) { s.anfitrion.sala = null; s.anfitrion.rol = null; }
    this.bitacora('sala', `Se cerró la sala ${s.codigo}`);
  }

  // Cada segundo: pregunta a los callados si siguen ahí y corta a los que ya no.
  _late() {
    const a = Date.now();
    for (const c of this.con) {
      const callado = a - c.ws.ultimo;
      if (callado > 9000) c.ws.corta('sin respuesta');
      else if (callado > 2500) c.ws.ping();
      if (!c.rol && a - c.desde > 10_000) c.ws.cierra(1008, 'sin sala');
    }
  }
}
