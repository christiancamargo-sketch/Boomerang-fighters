// ─────────────────────────────────────────────────────────────
// CONEXIÓN QUE NO SE RINDE: un WebSocket que se vuelve a conectar solo.
// Los celulares cortan la red al bloquearse o al cambiar de app; al volver,
// `revisa()` detecta en segundo y medio si la conexión sigue viva o es un fantasma.
// ─────────────────────────────────────────────────────────────
import { Emisor } from './emisor.js';
import { leeJSON, RUTA_WS, LIMITES } from './protocolo.js';

/** Dirección del servidor a partir de la página en la que estamos. */
export function urlDelServidor(loc = globalThis.location) {
  if (!loc || !/^https?:$/.test(loc.protocol || '')) return null;
  return `${loc.protocol === 'https:' ? 'wss' : 'ws'}://${loc.host}${RUTA_WS}`;
}

const ESPERAS = [150, 300, 600, 1000, 1500, 2000];

export class Conexion extends Emisor {
  constructor({ url, WebSocket = globalThis.WebSocket, limite = LIMITES.gracia } = {}) {
    super();
    this.url = url;
    this.WS = WebSocket;
    this.limite = limite;   // cuánto insistir antes de rendirse
    this.ws = null;
    this.abierta = false;
    this.parada = true;
    this.oido = 0;
    this.miro = 0;          // última vez que corrió el vigía
    this.desdeCorte = 0;
    this.intento = 0;
    this.n = 0;
    this._t = null;
    this._vigia = null;
  }

  arranca() {
    this.parada = false; this.intento = 0; this.desdeCorte = this.miro = Date.now();
    this._abre();
    clearInterval(this._vigia);
    this._vigia = setInterval(() => this._mira(), 1000);
    this._vigia.unref?.();
    if (globalThis.addEventListener && !this._oyentes) {
      this._oyentes = () => { if (!globalThis.document?.hidden) this.revisa(); };
      globalThis.addEventListener('pageshow', this._oyentes);
      globalThis.addEventListener('online', this._oyentes);
      globalThis.document?.addEventListener('visibilitychange', this._oyentes);
    }
  }

  _abre() {
    if (this.parada) return;
    clearTimeout(this._t);
    this._suelta();
    let ws;
    try { ws = new this.WS(this.url); } catch { this._otra(); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    const tope = setTimeout(() => { if (ws === this.ws && ws.readyState === 0) { this._suelta(); this._otra(); } }, 4000);
    ws.onopen = () => {
      if (ws !== this.ws) return;
      clearTimeout(tope);
      this.abierta = true; this.oido = Date.now();
      this.emit('abre');
    };
    ws.onmessage = (e) => {
      if (ws !== this.ws) return;
      this.oido = Date.now(); this._espera = 0;
      if (typeof e.data === 'string') {
        const m = leeJSON(e.data, 1 << 20);
        if (m && m.s !== 'pong') this.emit('mensaje', m);
      } else this.emit('binario', new Uint8Array(e.data));
    };
    ws.onerror = () => {};
    ws.onclose = (e) => {
      clearTimeout(tope);
      if (ws !== this.ws) return;
      this.ws = null;
      this._corto(e?.code ?? 1006);
    };
  }

  _corto(codigo) {
    const estaba = this.abierta;
    this.abierta = false;
    if (estaba) { this.desdeCorte = Date.now(); this.intento = 0; this.emit('corta', { codigo }); }
    if (!this.parada) this._otra();
  }

  _otra() {
    if (this.parada) return;
    if (Date.now() - this.desdeCorte > this.limite) { this.para(); this.emit('rinde'); return; }
    const ms = ESPERAS[Math.min(this.intento++, ESPERAS.length - 1)];
    clearTimeout(this._t);
    this._t = setTimeout(() => this._abre(), ms);
  }

  /** La conexión quedó firme (el servidor ya nos reconoció): olvida los intentos. */
  firme() { this.intento = 0; }

  _mira() {
    const ya = Date.now(), tarde = ya - this.miro; this.miro = ya;
    if (!this.abierta) return;
    // La que se congeló fue esta página (cargó la arena, estaba bloqueada): lo que llegó sigue formado sin leer. Se le da chance.
    if (tarde > 2500) { this.oido = Math.max(this.oido, ya - 2500); this.json({ s: 'ping', n: ++this.n }); return; }
    const callado = ya - this.oido;
    if (callado > 5000) { const ws = this.ws; this.ws = null; try { ws?.close(); } catch { /* ya */ } this._corto(1006); }
    else if (callado > 1800) this.json({ s: 'ping', n: ++this.n });
  }

  /** Al volver de estar bloqueado: ¿seguimos conectados de verdad? */
  revisa() {
    if (this.parada) return;
    if (!this.abierta) { this.intento = 0; if (!this.ws || this.ws.readyState !== 0) this._abre(); return; }
    const antes = this.oido;
    this.json({ s: 'ping', n: ++this.n });
    setTimeout(() => {
      if (this.parada || !this.abierta || this.oido !== antes) return;
      const ws = this.ws; this.ws = null; try { ws?.close(); } catch { /* ya */ }
      this._corto(1006);
    }, 1500);
  }

  json(o) { return this.manda(JSON.stringify(o)); }
  manda(d) {
    if (!this.abierta || !this.ws || this.ws.readyState !== 1) return false;
    try { this.ws.send(d); return true; } catch { return false; }
  }
  get atorado() { return this.ws?.bufferedAmount || 0; }

  _suelta() {
    const ws = this.ws; this.ws = null;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch { /* ya */ } }
  }
  para(codigo = 1000) {
    this.parada = true;
    clearTimeout(this._t); clearInterval(this._vigia);
    if (this._oyentes) {
      globalThis.removeEventListener('pageshow', this._oyentes);
      globalThis.removeEventListener('online', this._oyentes);
      globalThis.document?.removeEventListener('visibilitychange', this._oyentes);
      this._oyentes = null;
    }
    const ws = this.ws; this.ws = null; this.abierta = false;
    if (ws) { ws.onopen = ws.onmessage = ws.onclose = null; ws.onerror = () => {}; try { ws.close(codigo); } catch { try { ws.close(); } catch { /* ya */ } } }
  }
}

// ── Memoria del lugar ────────────────────────────────────────
// sessionStorage: esta pestaña. localStorage: por si se cerró la pestaña y se vuelve a escanear.

const LLAVE = 'gorrazo.lugar';
export class Memoria {
  constructor({ sesion, local } = {}) {
    const toma = (n) => { try { return globalThis[n] ?? null; } catch { return null; } };
    this.sesion = sesion === undefined ? toma('sessionStorage') : sesion;
    this.local = local === undefined ? toma('localStorage') : local;
  }
  #lee(a) {
    try { const o = JSON.parse(a?.getItem(LLAVE) || 'null'); return o && typeof o.token === 'string' && Date.now() - o.t < 15 * 60_000 ? o : null; } catch { return null; }
  }
  /** { token, codigo, respaldo } o null. */
  busca(codigo = null) {
    const s = this.#lee(this.sesion);
    if (s && (!codigo || s.codigo === codigo)) return { ...s, respaldo: false };
    const l = this.#lee(this.local);
    if (l && (!codigo || l.codigo === codigo)) return { ...l, respaldo: true };
    return null;
  }
  guarda(token, codigo, papel) {
    const v = JSON.stringify({ token, codigo, papel, t: Date.now() });
    for (const a of [this.sesion, this.local]) { try { a?.setItem(LLAVE, v); } catch { /* modo privado */ } }
  }
  olvida() { for (const a of [this.sesion, this.local]) { try { a?.removeItem(LLAVE); } catch { /* nada */ } } }
}
