// ─────────────────────────────────────────────────────────────
// WEBSOCKET (RFC 6455) hecho a mano, sin dependencias.
// Solo el lado del servidor: recibe marcos enmascarados y manda sin máscara.
// Todo límite se revisa ANTES de guardar los bytes, para que ningún aparato
// de la red pueda llenar la memoria.
// ─────────────────────────────────────────────────────────────
import { createHash } from 'node:crypto';

const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const VACIO = Buffer.alloc(0);

export function claveDeAceptacion(clave) {
  return createHash('sha1').update(clave + GUID).digest('base64');
}

/** Revisa la petición de cambio a WebSocket. Regresa la clave o null. */
export function claveValida(req) {
  const h = req.headers;
  if (req.method !== 'GET') return null;
  if (String(h.upgrade || '').toLowerCase() !== 'websocket') return null;
  if (!String(h.connection || '').toLowerCase().split(',').some((s) => s.trim() === 'upgrade')) return null;
  if (h['sec-websocket-version'] !== '13') return null;
  const k = h['sec-websocket-key'];
  if (typeof k !== 'string' || !/^[A-Za-z0-9+/]{22}==$/.test(k)) return null;
  return k;
}

const CODIGOS_OK = (c) => (c >= 1000 && c <= 1003) || (c >= 1007 && c <= 1011) || (c >= 3000 && c <= 4999);

export class ConexionWS {
  /**
   * @param socket conexión TCP ya aceptada
   * @param opciones {max, maxPartes, alMensaje(dato, esBinario), alCerrar(codigo, motivo), colaMax, colaSuave}
   */
  constructor(socket, { max = 16384, maxPartes = 64, colaMax = 1 << 20, colaSuave = 24 * 1024, alMensaje, alCerrar, alMarco } = {}) {
    this.socket = socket;
    this.max = max;
    this.maxPartes = maxPartes;
    this.colaMax = colaMax;     // si se junta más que esto sin salir, se corta la conexión
    this.colaSuave = colaSuave; // con más que esto, las fotos se guardan (solo la última)
    this.alMensaje = alMensaje;
    this.alCerrar = alCerrar;
    this.alMarco = alMarco;     // cuenta marcos y bytes (límite de ritmo); regresa false para cortar
    this.abierta = true;
    this.cerrando = false;
    this.ultimo = Date.now();   // última vez que se oyó algo
    this.tiradas = 0;           // fotos que no se mandaron porque la red iba atorada
    this.enviados = 0;
    this._trozos = [];
    this._largo = 0;
    this._partes = null;        // mensaje partido en proceso
    this._partesLargo = 0;
    this._partesOp = 0;
    this._pendiente = null;     // última foto que se quedó esperando
    this._utf8 = new TextDecoder('utf-8', { fatal: true });

    socket.setNoDelay?.(true);
    socket.setTimeout?.(0);
    socket.on('data', (d) => this._llega(d));
    socket.on('drain', () => this._drena());
    socket.on('error', () => this._fin(1006, 'error'));
    socket.on('close', () => this._fin(1006, 'corte'));
    socket.on('end', () => { this._fin(1006, 'corte'); socket.destroy(); });
  }

  /** Deja que la capa de arriba reciba los bytes que llegaron pegados a la petición HTTP. */
  arranca(cabeza) { if (cabeza && cabeza.length) this._llega(cabeza); }

  _llega(d) {
    if (!this.abierta) return;
    this.ultimo = Date.now();
    this._trozos.push(d); this._largo += d.length;
    try {
      while (this.abierta && this._unMarco()) { /* sigue */ }
    } catch (e) {
      this.falla(1011, 'error interno');
      if (process.env.GORRAZO_DEPURA) console.error(e);
    }
  }

  // Junta los trozos solo cuando hacen falta `n` bytes seguidos.
  _mira(n) {
    if (this._largo < n) return null;
    if (this._trozos[0].length < n) this._trozos = [Buffer.concat(this._trozos)];
    return this._trozos[0];
  }
  _quita(n) {
    const b = this._trozos[0];
    this._largo -= n;
    if (b.length === n) this._trozos.shift(); else this._trozos[0] = b.subarray(n);
  }

  _unMarco() {
    let b = this._mira(2);
    if (!b) return false;
    const b0 = b[0], b1 = b[1];
    const fin = b0 & 0x80, op = b0 & 0x0f;
    let n = b1 & 0x7f, cab = 6;
    if (b0 & 0x70) return this.falla(1002, 'bits reservados');
    if (!(b1 & 0x80)) return this.falla(1002, 'sin máscara');
    const control = op >= 8;
    if (control) {
      if (op > 10) return this.falla(1002, 'código desconocido');
      if (!fin || n > 125) return this.falla(1002, 'control no válido');
    } else {
      if (op > 2) return this.falla(1002, 'código desconocido');
      if (op === 0 && !this._partes) return this.falla(1002, 'continuación suelta');
      if (op !== 0 && this._partes) return this.falla(1002, 'mensaje encimado');
    }
    if (n === 126) {
      b = this._mira(4); if (!b) return false;
      n = b.readUInt16BE(2); cab = 8;
      if (n < 126) return this.falla(1002, 'largo mal escrito');
    } else if (n === 127) {
      b = this._mira(10); if (!b) return false;
      if (b.readUInt32BE(2) !== 0) return this.falla(1009, 'demasiado grande');
      n = b.readUInt32BE(6); cab = 14;
      if (n < 65536) return this.falla(1002, 'largo mal escrito');
    }
    if (!control && n + this._partesLargo > this.max) return this.falla(1009, 'demasiado grande');
    b = this._mira(cab + n);
    if (!b) return false;
    const m0 = b[cab - 4], m1 = b[cab - 3], m2 = b[cab - 2], m3 = b[cab - 1];
    const datos = Buffer.allocUnsafe(n);
    for (let i = 0; i < n; i++) datos[i] = b[cab + i] ^ (i & 2 ? (i & 1 ? m3 : m2) : (i & 1 ? m1 : m0));
    this._quita(cab + n);
    if (this.alMarco && this.alMarco(cab + n) === false) return this.falla(1008, 'demasiados mensajes');

    if (control) return this._control(op, datos);
    if (op !== 0) { this._partesOp = op; this._partes = []; this._partesLargo = 0; }
    this._partes.push(datos); this._partesLargo += n;
    if (this._partes.length > this.maxPartes) return this.falla(1008, 'demasiadas partes');
    if (!fin) return true;
    const todo = this._partes.length === 1 ? this._partes[0] : Buffer.concat(this._partes, this._partesLargo);
    const bin = this._partesOp === 2;
    this._partes = null; this._partesLargo = 0;
    if (this.cerrando) return true;
    if (bin) this.alMensaje?.(todo, true);
    else {
      let t;
      try { t = this._utf8.decode(todo); } catch { return this.falla(1007, 'texto no válido'); }
      this.alMensaje?.(t, false);
    }
    return this.abierta;
  }

  _control(op, d) {
    if (op === 9) { this._marco(10, d); return this.abierta; }
    if (op === 10) return true;
    // cierre
    let codigo = 1005, motivo = '';
    if (d.length === 1) return this.falla(1002, 'cierre no válido');
    if (d.length >= 2) {
      codigo = d.readUInt16BE(0);
      if (!CODIGOS_OK(codigo)) return this.falla(1002, 'cierre no válido');
      try { motivo = this._utf8.decode(d.subarray(2)); } catch { return this.falla(1007, 'texto no válido'); }
    }
    if (!this.cerrando) this._marco(8, d.subarray(0, 2));
    this.socket.end();
    this._fin(codigo, motivo);
    return false;
  }

  _marco(op, datos) {
    if (!this.abierta || this.socket.destroyed) return false;
    const n = datos.length;
    const cab = n < 126 ? 2 : n < 65536 ? 4 : 10;
    const b = Buffer.allocUnsafe(cab + n);
    b[0] = 0x80 | op;
    if (cab === 2) b[1] = n;
    else if (cab === 4) { b[1] = 126; b.writeUInt16BE(n, 2); }
    else { b[1] = 127; b.writeUInt32BE(0, 2); b.writeUInt32BE(n, 6); }
    b.set(datos, cab);
    return this.manda(b);
  }

  /** Manda un marco ya armado (sirve para repartir el mismo a muchos sin copiarlo). */
  manda(marco) {
    if (!this.abierta || this.socket.destroyed) return false;
    this.enviados += marco.length;
    this.socket.write(marco);
    if (this.socket.writableLength > this.colaMax) { this.corta('atorada'); return false; }
    return true;
  }

  texto(s) { return this._marco(1, Buffer.from(s, 'utf8')); }
  json(o) { return this.texto(JSON.stringify(o)); }
  binario(d) { return this._marco(2, d); }
  ping() { return this._marco(9, VACIO); }

  /** Foto en diferencias: si la red va atorada solo se guarda la más nueva. */
  foto(marco) {
    if (!this.abierta) return;
    if (this.socket.writableLength > this.colaSuave) {
      if (this._pendiente) this.tiradas++;
      this._pendiente = marco;
    } else { this._pendiente = null; this.manda(marco); }
  }
  /** Una foto clave deja viejas a las diferencias que esperaban. */
  olvidaFoto() { if (this._pendiente) { this._pendiente = null; this.tiradas++; } }
  _drena() {
    const p = this._pendiente;
    if (p) { this._pendiente = null; this.manda(p); }
  }

  /** Cierre amable: avisa el motivo y da 1 s para la respuesta. */
  cierra(codigo = 1000, motivo = '') {
    if (!this.abierta || this.cerrando) return;
    const m = Buffer.from(motivo, 'utf8').subarray(0, 120);
    const d = Buffer.alloc(2 + m.length);
    d.writeUInt16BE(codigo, 0); d.set(m, 2);
    this._marco(8, d);
    this.cerrando = true;
    this._codigo = codigo; this._motivo = motivo;
    const t = setTimeout(() => this.corta(), 1000); t.unref?.();
  }
  /** Error de protocolo: avisa y corta. */
  falla(codigo, motivo) { this.cierra(codigo, motivo); this._trozos = []; this._largo = 0; this.socket.end?.(); this._fin(codigo, motivo); return false; }
  /** Corte en seco. */
  corta(motivo = '') { this.socket.destroy(); this._fin(this._codigo ?? 1006, this._motivo ?? motivo); }

  _fin(codigo, motivo) {
    if (!this.abierta) return;
    this.abierta = false;
    this._trozos = []; this._largo = 0; this._partes = null; this._pendiente = null;
    const t = setTimeout(() => this.socket.destroy(), 1500); t.unref?.();
    this.alCerrar?.(this._codigo ?? codigo, this._motivo ?? motivo);
  }
}

/** Arma un marco una sola vez para mandarlo a varios. */
export function armaMarco(datos, binario = true) {
  const d = typeof datos === 'string' ? Buffer.from(datos, 'utf8') : datos;
  const n = d.length, cab = n < 126 ? 2 : n < 65536 ? 4 : 10;
  const b = Buffer.allocUnsafe(cab + n);
  b[0] = 0x80 | (binario ? 2 : 1);
  if (cab === 2) b[1] = n;
  else if (cab === 4) { b[1] = 126; b.writeUInt16BE(n, 2); }
  else { b[1] = 127; b.writeUInt32BE(0, 2); b.writeUInt32BE(n, 6); }
  b.set(d, cab);
  return b;
}
