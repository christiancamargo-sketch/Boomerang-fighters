// ─────────────────────────────────────────────────────────────
// SALA WI-FI: crear, entrar, esperar y jugar como invitado.
//   conRed(App) → métodos de sala para la app. Los que ya existían (jugar, pausar…) se envuelven: sin sala hacen lo de siempre.
//   Todo texto que venga de otro aparato pasa por esc(): nadie puede meter HTML escribiendo su nombre.
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
import { esc, nodo } from './nucleo.js';
import { cab } from './inicio.js';
import { limites } from './partida.js';
import { SalaHost, SalaCliente, GRITOS, qrSVG } from '../net/red.js';
import { gorraArriba } from '../net/control-arte.js';
import { MODOS, ESCENARIO } from '../datos/textos.js';
import { PERSONAJE, COLORES, EQUIPOS, CREW } from '../datos/crew.js';
import { PLAYERAS, GORRAS, PLAYERA, GORRA } from '../datos/ropa.js';
import { RASTRO } from '../datos/rastros.js';
import { Sesion } from '../app/sesion.js';

const dura = (ms) => new Promise((k) => setTimeout(k, ms));
const hay = (tabla, id) => typeof id === 'string' && Object.hasOwn(tabla, id);
const NARANJA = { icono: 'wifi', color: '#ff9f1a' }, ROJO = { icono: 'wifi', color: '#ff4b3e', dur: 6000 };
/** Quien no escribió su nombre se llama como su personaje: con varios «Jugador» nadie sabe quién es quién. */
const comoSeLlama = (n, char) => (n && n !== 'Jugador' ? n : hay(PERSONAJE, char) ? PERSONAJE[char].nombre : 'Jugador');

/** Lo que llega por la red puede traer cualquier cosa: aquí solo pasan personajes y ropa que sí existen. */
export function revisa(p) {
  const char = hay(PERSONAJE, p?.char) ? p.char : 'lienzo', C = PERSONAJE[char], l = p?.look || {};
  return { char, look: { playera: hay(PLAYERA, l.playera) ? l.playera : C.playera, gorra: hay(GORRA, l.gorra) ? l.gorra : C.gorra, rastro: hay(RASTRO, l.rastro) ? l.rastro : 'tinta' } };
}

// ── Memoria de esta pestaña ──
const lee = (k) => { try { return JSON.parse(sessionStorage.getItem(k)); } catch { return null; } };
const pon = (k, v) => { try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, JSON.stringify(v)); } catch { /* modo privado */ } };
/** La sala que abrió esta computadora, para recuperarla si se recarga la página por accidente. */
const FICHA = 'gorrazo.sala', RECARGO = 'gorrazo.recargo';
const leeFicha = () => { const f = lee(FICHA); return f && typeof f.token === 'string' && Date.now() - f.t < 3 * 3600_000 ? f : null; };
/** La dirección lleva el código mientras estás de invitado: si se recarga la página, vuelves solo a tu lugar. */
const direccion = (codigo) => { try { const u = new URL(location.href); if (codigo) u.searchParams.set('sala', codigo); else u.searchParams.delete('sala'); history.replaceState(history.state, '', u); } catch { /* sin historial */ } };

/** Métodos de sala que se le cuelgan a la app. */
export function conRed(App) {
  const base = {};
  for (const k of ['arranca', 'jugar', 'sigueCopa', 'pausar', 'cierraSesion', 'salirPartida']) base[k] = App.prototype[k];
  Object.assign(App.prototype, {
    // ── Lo de siempre, con gente conectada ──────────────────

    async arranca(o) {
      addEventListener('beforeunload', (e) => { if (this.sala?.players.some((s) => s.tipo === 'remoto' && s.conectado)) { e.preventDefault(); e.returnValue = ''; } });
      // Se recargó la página con una sala abierta: se retoma antes de cargar lo pesado, para no dejar a nadie colgado.
      const f = leeFicha(), tomada = f && this._retoma(f); await base.arranca.call(this, o);
      const s = await tomada; if (!s) return;
      await this.creaSala(s); this.ui.ir('mesa'); this.ui.aviso(`Recuperamos tu sala ${s.codigo}. Nadie tiene que volver a escanear.`, { icono: 'wifi', dur: 5000 });
    },
    async _retoma(f) {
      const s = new SalaHost({ revisa }), p = this.G.d.perfil; s.addLocal({ name: p.nombre, char: p.char, look: this.G.look(p.char) }); s.slots[0].dev = 't1';
      try { await s.retoma(f); return s; } catch { pon(FICHA, null); return null; /* ya se había cerrado */ }
    },

    /** Con sala, juegan quienes estén sentados AHORA: entre una partida y otra entra y sale gente. */
    async jugar(o) {
      const s = this.sala, W = this.mesa;
      if (s && W && !o.stage) {
        W._sala(); const [min, max] = limites(o.modo);
        if (W.lista.length > max && s.fase !== 'sala') { s.backToLobby(); W._sala(); }
        for (let b, k = 8; k-- && W.lista.length > max && (b = [...W.lista].reverse().find((a) => a.tipo === 'bot'));) { s.removeSlot(b.i); W._sala(); } // primero salen los bots de relleno
        const n = W.lista.length;
        if (n > max) { this.ui.aviso(`${MODOS[o.modo].n} es para ${max} y ya son ${n}. Escojan otro modo.`, { icono: 'persona', color: '#ff9f1a', dur: 5000 }); this.copa = null; this.ui.ir('modos'); return undefined; }
        while (W.lista.length < min) W.bot();
        if ((o.modo === 'equipos' || o.modo === 'cascarita') && new Set(W.lista.map((a) => (a.team ? 1 : 0))).size < 2) W.equilibra();
        o = { ...o, jugadores: W.jugadores() };
      }
      const r = await base.jugar.call(this, o);
      if (s && this.sala === s && s.fase === 'partida' && !this.sesion && !this.arrancando) { s.backToLobby(); this.ui.ir('mesa'); } // algo falló al armarla: nadie se queda esperando
      return r;
    },

    /** La copa sigue a cada persona aunque alguien se haya ido o recorrido de lugar: sus puntos van con ella. */
    sigueCopa() {
      const c = this.copa, W = this.mesa;
      if (this.sala && W) {
        W._sala(); while (W.lista.length < 2) W.bot(); const ids = W.lista.map((a) => a.uid), antes = c.uids;
        if (antes) { const de = (l) => ids.map((u) => l[antes.indexOf(u)] ?? 0); if (ids.join() !== antes.join()) { c.tabla = de(c.tabla); c.ult = de(c.ult); } }
        c.uids = ids; c.jugadores = W.jugadores();
      }
      return base.sigueCopa.call(this);
    },

    async cierraSesion() {
      if (!this.sala && !this.cliente) return base.cierraSesion.call(this);
      const d = this.despierto; d.suelta = () => {}; try { await base.cierraSesion.call(this); } finally { delete d.suelta; } // en la sala la pantalla tampoco se apaga: apagarla corta el Wi-Fi
    },

    async pausar(auto) {
      const s = this.sesion; if (s?.tipo !== 'cliente') return base.pausar.call(this, auto);
      if (auto || s.fin || this.enPausa || this.arrancando || this.ui.pila.length) return;
      const c = this.cliente, juega = s.humanos.length > 0; this._corte(); if (juega) { s.pidio = 'va'; c?.pedirPausa(true); } // quien solo está viendo no detiene a los demás
      await base.pausar.call(this, false); if (juega && this.cliente === c) c?.pedirPausa(false);
    },

    async salirPartida() { if (this.sesion?.tipo === 'anfitrion') this.copa = null; else if (this.sesion?.tipo === 'cliente') { direccion(null); this._corte(); } return base.salirPartida.call(this); },

    /** Vacía las pantallas aunque hubiera una ventana abierta (de pausa, de confirmar…). */
    _limpia() { this.ui.limpia(); this.ui.ocupada = false; this.enPausa = false; },

    /** Letrero que se queda hasta que se arregle lo que pasó. Sin título, se quita. */
    _corte(titulo, texto = '', { espera = false, boton = '', va = null } = {}) {
      this.corteEl?.remove(); this.corteEl = null; if (!titulo) return;
      const n = this.corteEl = nodo(`<div class="corte" role="status"><div>${espera ? '<i></i>' : ''}<b>${titulo}</b>${texto ? `<p>${texto}</p>` : ''}${boton ? `<button class="btn neon">${boton}</button>` : ''}</div></div>`);
      if (boton) n.querySelector('button').addEventListener('click', va); this.raiz.appendChild(n);
    },

    // ── Anfitrión ───────────────────────────────────────────

    async creaSala(retomada = null) {
      const s = retomada || new SalaHost({ revisa }), antes = retomada ? [] : (this.mesa?.locales || []).map(({ dev, nombre, char, look }) => [dev, { nombre, char, look }]);
      if (!retomada) await s.create({ nombre: `Sala de ${this.G.d.perfil.nombre}`, jugadores: [] });
      this.sala = s; pon(FICHA, { ...s.ficha, t: Date.now() }); this.despierto.pide();
      s.setCatalogo({ playeras: PLAYERAS.filter((x) => x.gotas != null).map((x) => x.id), gorras: GORRAS.filter((x) => x.gotas != null).map((x) => x.id), personajes: CREW.filter((c) => c.id !== 'generico').map((c) => ({ id: c.id })) });
      const m = this.mesaNueva(s); if (retomada) m._sala(); else if (antes.length) for (const [dev, q] of antes) m.persona(dev, q); else m.persona('t1'); // quienes ya estaban sentados en esta pantalla, siguen
      s.setConfig({ modo: this.G.d.ultima.modo });
      // A los invitados les llega el resultado completo: premios chistosos, tiempos y la tabla de la copa.
      const acaba = s.finish; s.finish = (res, x) => { const r = this.sesion?.resumen() || {}, c = this.copa; return acaba.call(s, res, { ...x, segundos: r.segundos, oleada: r.oleada, chistes: r.chistes, copa: c && { i: c.i, tabla: c.tabla, ult: c.ult, orden: c.orden, fin: !!c.fin, arenas: c.arenas } }); };
      s.on('entra', (e) => { this.snd('ui_unlock'); this.ui.aviso(`${esc(e.nombre)} entró${s.fase === 'partida' ? '. Juega en la que sigue.' : ' a la sala'}`, { icono: 'celular' }); });
      s.on('ausente', (e) => this.ui.aviso(`${esc(e.nombre)} perdió la señal.${s.fase === 'partida' ? ' Un bot le cuida el lugar.' : ''}`, NARANJA));
      s.on('vuelve', (e) => this.ui.aviso(`${esc(e.nombre)} regresó`, { icono: 'wifi' }));
      s.on('sale', (e) => this.ui.aviso(`${esc(e.nombre)} salió${s.fase === 'partida' && this.sesion && !this.sesion.fin ? '. Un bot termina en su lugar.' : ''}`, { icono: 'fuera' }));
      s.on('pidePausa', (e) => this._piden(e)); s.on('emote', (e) => this.emoteDe(e));
      s.on('red', ({ conectado }) => { if (conectado) this._corte(); else if (this.sala === s) this._corte('Se cortó la sala', 'Buscando el programa de GORRAZO. Déjalo abierto.', { espera: true }); });
      s.on('cerrada', async (e) => { if (this.sala !== s) return; this.sala = null; this.copa = null; pon(FICHA, null); this._corte(); this.mesa?.cierra(); this.mesa = null; if (this.sesion) await this.cierraSesion(); this.despierto.suelta(); this._limpia(); if (e.motivo === 'version') { this.ui.ir('principal'); this.otraVersion(); } else this.ui.ir('salaFin', { texto: e.texto, mia: true }); });
      return s;
    },
    cierraSala() { const s = this.sala; this.sala = null; this.copa = null; pon(FICHA, null); this.mesa?.cierra(); this.mesa = null; s?.close(); this.despierto.suelta(); this.ui.ir('principal'); },
    vuelveSala() { this.copa = null; this.sala.backToLobby(); this.ui.ir('mesa'); },

    /** Un invitado pide pausa (o seguir) desde su aparato. */
    _piden({ si, nombre }) {
      const s = this.sesion, P = this.ui.top; if (!s || s.fin || s.tipo !== 'anfitrion') return;
      if (!si) { if (P?.id === 'pausa') this.ui.cierra('sigue'); else if (this.enPausa) this.ui.aviso(`${esc(nombre)} ya quiere seguir`, { icono: 'play' }); return; }
      if (this.enPausa || this.ui.pila.length || this.arrancando) return;
      this.sala.pausar(true, nombre); this.pausar(); if (this.ui.top?.id === 'pausa') this.ui.top.el.querySelector('h1').after(nodo(`<p class="pidio">La pidió ${esc(nombre)}</p>`));
    },

    emoteDe({ i, id }) {
      const j = this.sesion?.jug[i] || this.mesa?.lista[i] || this.cliente?.players.find((p) => p.i === i); if (!j || !hay(GRITOS, id)) return;
      const haz = { zas: 'pose', risa: 'risa', no: 'enojo', orale: 'victoria', gorra: 'enojo', aguas: 'saludo', reto: 'pose', gg: 'saludo' }[id] || 'saludo';
      if (hay(PERSONAJE, j.char)) this.audio.emote(j.char, id === 'risa' ? 'risa' : 'porra');
      if (this.sesion) { this.mundo.jug?.get(i)?.m.hacer(haz, 1.6); if (this.hud.feed) this.hud.noticia(`<em style="--a:${this.hud.col(i)}">${this.hud.nom(i)}</em><span>${GRITOS[id]}</span>`); } else this.vitrina.emote?.(haz, 1.6, i);
    },

    // ── Invitado ────────────────────────────────────────────

    async entraSala(codigo) {
      // Quien abre el juego por primera vez toca al azar: si no, todos los invitados llegan iguales, de Lienzo.
      const c = new SalaCliente(), p = this.G.d.perfil, l = CREW.filter((q) => q.id !== 'generico' && q.id !== 'lienzo'), char = p.char === 'lienzo' && !this.G.d.stats.partidas ? l[Math.random() * l.length | 0].id : p.char;
      await c.join({ codigo, jugadores: [{ name: comoSeLlama(p.nombre, char), char, look: this.G.look(char) }] });
      this.cliente = c; direccion(c.codigo); this.despierto.pide();
      // Los cambios de pantalla van en fila: si llegan dos seguidos, el segundo espera a que acabe la cortina del primero.
      let fila = Promise.resolve(); const turno = (f) => (e) => { fila = fila.then(() => (this.cliente === c ? f(e) : 0)).catch((x) => console.error(x)); };
      c.on('inicio', turno((e) => this.empiezaCliente(e))); c.on('fin', turno((e) => this._finCliente(e))); c.on('sala', turno(() => this._aLaSala()));
      c.on('pausa', () => this._pausaCliente()); c.on('sigue', () => this._pausaCliente()); c.on('jugada', () => this._esperaFin()); c.on('emote', (e) => this.emoteDe(e)); c.on('lleno', () => this.ui.aviso('Ya son ocho. Puedes mirar, y en cuanto se libere un lugar entras.', { icono: 'persona', dur: 5000 }));
      c.on('reconectando', () => this._corte('Se fue la señal', 'Reconectando. No cierres esta página.', { espera: true }));
      c.on('reconectado', () => { this._corte(); this.ui.aviso('¡De vuelta!', { icono: 'wifi' }); });
      c.on('anfitrion', ({ presente }) => { if (presente) this._pausaCliente(); else this._corte('Falta la computadora', 'La que creó la sala perdió la señal. En cuanto vuelva, seguimos.', { espera: true }); });
      c.on('cerrada', (e) => { fila = fila.then(() => (this.cliente === c ? this._salaCerrada(c, e) : 0)); });
      return c;
    },

    /** Pone o quita el letrero de pausa según lo que diga la sala. */
    _pausaCliente() {
      const s = this.sesion, c = this.cliente; this._corte(); if (!s || !c || s.fin) return;
      const si = c.pausada; s.pausada = si; this.audio.setPaused(si); if (si) s.pidio = 'ya';
      if (!si) { // quien acaba de pedirla no la pierde porque llegue un aviso viejo o se corte la señal: la vuelve a pedir
        if (this.enPausa && s.pidio === 'va') c.pedirPausa(true); else if (this.enPausa && this.ui.top?.id === 'pausa') this.ui.cierra('sigue'); return;
      }
      if (!this.enPausa) this._corte('Pausa', c.quienPausa ? `La pidió ${esc(c.quienPausa)}` : '', s.humanos.length ? { boton: 'Seguir', va: () => c.pedirPausa(false) } : {});
    },

    async empiezaCliente({ cfg, misAsientos: mi }) {
      const c = this.cliente, vale = () => this.cliente === c && c.fase === 'partida' && c.cfg?.seed === cfg.seed; while (this.arrancando) await dura(60); if (!vale()) return;
      this.arrancando = true;
      try {
        await this.ui.tapa(); this._limpia(); this.ui.ocupada = true; this.sinEscena(); if (this.sesion) await this.cierraSesion();
        const jug = cfg.slots.map((s, i) => ({ i, kind: s.kind === 'bot' ? 'bot' : 'human', ...revisa(s), nombre: String(s.name ?? ''), color: COLORES[i % 8].css, team: s.team ?? i, local: mi.includes(i), dev: mi.includes(i) ? 't1' : null, sub: Math.max(0, mi.indexOf(i)) }));
        const ses = new Sesion(this, { cfg, jugadores: jug, tipo: 'cliente', sala: c }); ses.acu = 1; // lo que llega ya viene interpolado: se dibuja tal cual
        const hasta = performance.now() + 60_000; while (!(ses.S = c.stateAt()) && vale() && performance.now() < hasta) await dura(50); // la compu anfitriona también está cargando
        if (!ses.S || !vale()) { this.ui.ir('invitado', undefined, { seco: true }); this.ui.ocupada = false; if (!this.ui.top) this.ui.ir('invitado'); await this.ui.destapa(); return; }
        this.conf = { modo: cfg.mode, arena: cfg.arena }; this.nivelAct = null; this.copa = null; await this._entraSesion(ses, null);
        if (!mi.length) this.hud.r.appendChild(nodo('<div class="pista mira"><span>Estás viendo. Entras en la que sigue.</span></div>'));
      } finally { this.arrancando = false; }
      this._pausaCliente();
    },

    /** Si aquí ya acabó la jugada y en la compu anfitriona todavía no (es más lenta), que no parezca que se trabó. */
    async _esperaFin() {
      const s = this.sesion; if (!s || s.esperaFin) return; s.esperaFin = true; let n = 0;
      while (this.sesion === s && this.cliente?.fase === 'partida' && n < 6) { await dura(150); n = s.jugada === 'vista' ? n + 1 : 0; }
      if (this.sesion === s && this.cliente?.fase === 'partida' && !this.corteEl) this._corte('Ya casi', 'Enseguida salen los resultados.', { espera: true });
    },

    async _finCliente({ resultado: R = {}, extra: x, salto }) {
      const s = this.sesion; this._corte(); x = x || {}; R = R || {};
      if (!s) { if (this.ui.top?.id !== 'resultado' && this.ui.top?.id !== 'invitado') { this._limpia(); this.ui.ir('invitado'); } return; } // entró cuando ya iban en los resultados, o ya los está viendo
      // Va una pizca atrás de la compu anfitriona: que acabe de ver el golpe final y su repetición.
      const t = performance.now(); while (this.sesion === s && !salto && s.jugada !== 'vista' && (s.jugada || s.repite || !s.fin) && performance.now() - t < (s.fin ? 2200 : 700)) await dura(50); if (this.sesion !== s) return;
      const b = s.resumen(), n = s.jug.length, lista = (v, d) => (Array.isArray(v) && v.length === n ? v : d), yo = s.humanos[0]?.i ?? -1, order = lista(R.order, b.order).filter((i) => s.jug[i]), team = lista(x.team, b.team), cuenta = lista(x.cuenta, b.cuenta);
      const r = { ...b, ...(cuenta[yo] || {}), segundos: x.segundos ?? b.segundos, oleada: x.oleada ?? b.oleada, puntos: lista(x.puntos, b.puntos), share: lista(x.share, b.share), team, teamScore: x.teamScore, cuenta, order, result: { winner: R.winner ?? -1, team: R.team ?? -1, order, stars: [] }, chistes: (Array.isArray(x.chistes) ? x.chistes : []).filter((q) => s.jug[q?.i]).slice(0, 4), lugar: order.indexOf(yo) + 1 };
      r.gano = yo >= 0 && (r.objetivo ? R.winner >= 0 : R.team >= 0 && r.modo !== 'gorrazo' ? team[yo] === R.team : R.winner === yo);
      let premio = null; if (yo >= 0) { premio = this.P.premiaPartida(r); if (r.modo === 'aguante') { const e = this.G.d.stats; e.aguante = Math.max(e.aguante || 0, r.oleada || 0); this.G.guarda(); } }
      const q = x.copa, copa = q && ['tabla', 'ult', 'orden'].every((k) => lista(q[k])) && Array.isArray(q.arenas) ? { i: q.i | 0, tabla: q.tabla, ult: q.ult, orden: q.orden, fin: !!q.fin, arenas: q.arenas } : null;
      if (copa?.fin && copa.orden[0] === yo) { copa.gano = true; this.G.d.stats.copas++; this.G.da('gorras', 'dorada'); this.P.revisaLogros(); this.G.guarda(); }
      await this.ui.tapa(); if (this.sesion !== s) return; await this.cierraSesion(); this._limpia(); this.ui.ir('resultado', { r, premio, copa, cliente: true }); await this.ui.destapa();
    },

    async _aLaSala() {
      if (this.cliente.fase === 'partida') return; const s = this.sesion; this._corte(); if (s) await this.ui.tapa(); if (this.sesion) await this.cierraSesion(); this._limpia(); this.ui.ir('invitado'); if (s) { await this.ui.destapa(); if (!s.fin) this.ui.aviso('La partida se detuvo. Todos volvieron a la sala.', { icono: 'wifi', dur: 5000 }); }
    },

    async _salaCerrada(c, e) {
      while (this.arrancando) await dura(60);
      this.cliente = null; this._corte(); if (this.sesion) await this.cierraSesion(); this.despierto.suelta(); this._limpia();
      if (e.motivo === 'version') { this.ui.ir('entrar', { codigo: c.codigo, quieto: true }); this.otraVersion(); return; }
      if (e.motivo !== 'red') direccion(null); this.ui.ir('salaFin', { texto: e.texto, codigo: e.motivo === 'red' ? c.codigo : null });
    },

    async dejaSala(ya = false) {
      if (!ya && this.cliente && !(await this.ui.modal('confirma', { t: '¿Salir de la sala?', d: this.ui.top?.id === 'resultado' ? 'Si te quedas, entras solo a la que sigue.' : 'Puedes volver a entrar con el mismo código.', si: 'Salir', no: 'Quedarme' }))) return;
      this.cliente?.leave(); this.cliente = null; direccion(null); this._corte(); this.despierto.suelta(); this.ui.ocupada = false; this.ui.ir('principal');
    },

    /** Los dos aparatos traen versiones distintas. Recargar trae la de esa computadora; si no alcanza, la vieja es la otra. */
    otraVersion() { return this.ui.modal('otraVersion'); },
  });
}

/** Tu personaje solo, a la derecha, sin las letras gigantes de la portada. */
const solito = (app) => ({ modo: 'personaje', tema: 'cielo', temaFijo: true, rotulo: false, char: app.G.d.perfil.char, ...app.G.look(), zona: innerWidth > innerHeight ? [.62, .1, .95, .9] : [.12, .62, .88, .98] });

const wifi = (app) => {
  const S = app.servidor, U = app.G.d.ultima; let oc = false;
  return {
    html: S ? `${cab('Sala Wi-Fi')}<nav class="menu" style="max-width:calc(var(--u)*46)"><button class="op primero" data-f data-a="crear" data-k="crear" data-e="1">${ico('wifi')}<span><b>${app.sala ? 'Volver a tu sala' : 'Crear sala'}</b><small>Tú pones la pantalla y los demás escanean</small></span></button><button class="op" data-f data-a="entrar" data-k="entrar" data-e="2">${ico('celular')}<span><b>Entrar a una sala</b><small>Con el código de cuatro letras</small></span></button></nav><div class="placa" data-e="3" style="max-width:calc(var(--u)*46);margin-top:calc(var(--u)*2.4)"><ol class="pasos"><li>Todos se conectan al mismo Wi-Fi.</li><li>Escanean el código con la cámara del celular.</li><li>Cada quien escoge: jugar en su pantalla o usar el celular como control.</li></ol></div>`
      : `${cab('Sala Wi-Fi')}<div class="hoja sinred" data-e="1"><h2 style="font-size:calc(var(--u)*3.4);text-wrap:balance">Para jugar por Wi-Fi hace falta una computadora</h2><p style="margin:calc(var(--u)*1) 0 calc(var(--u)*1.6)">Abriste el juego directo desde el navegador. Para que los celulares se encuentren, una computadora de la casa abre el programa de GORRAZO y hace de anfitriona. No usa internet y es gratis.</p><ol class="pasos"><li>En la computadora, abre el programa GORRAZO (Windows, Mac o Linux).</li><li>El juego se abre solo. Entra a «Sala Wi-Fi» y aparece un código QR.</li><li>Tus amigos lo escanean, conectados al mismo Wi-Fi. No instalan nada.</li></ol><div class="fila" style="margin-top:calc(var(--u)*2);flex-wrap:wrap"><button class="btn neon primero" data-f data-a="local">Jugar en esta pantalla</button><button class="btn claro" style="--papel:var(--papel2)" data-f data-a="volver">Volver</button></div></div>`,
    escena: { ...solito(app), ...(S ? {} : { zona: innerWidth > innerHeight ? [.665, .1, .975, .9] : [.12, .785, .88, .99] }) }, musica: 'menu', atras: () => app.ui.ir(app.sala ? 'mesa' : 'principal'),
    acc: {
      volver: () => app.ui.atras(), local: () => app.ui.ir('modos'), entrar: () => app.ui.ir('entrar'),
      async crear(a, b) {
        if (oc) return; if (app.sala) { app.ui.ir('mesa'); return; } oc = true; const t = b.querySelector('b'); t.textContent = 'Abriendo la sala…'; if (!MODOS[U.modo]) U.modo = 'gorrazo';
        try { await app.creaSala(); if (b.isConnected) { await app.ui.ir('mesa', undefined, { seco: true }); app.ui.modal('qr'); } } catch (e) { app.snd('ui_error'); if (e.codigo === 'version') app.otraVersion(); else app.ui.aviso(e.codigo === 'muchasSalas' ? esc(e.message) : 'No se pudo abrir la sala. Revisa que el programa de GORRAZO siga abierto en esta computadora.', { ...ROJO, dur: 5000 }); t.textContent = 'Crear sala'; } oc = false;
      },
    },
  };
};

const qr = (app) => {
  const s = app.sala; let k = 0, el, reloj; const L = () => s.enlaces;
  const d = () => (L().length ? `<div class="qr">${qrSVG(L()[k = Math.min(k, L().length - 1)].url)}</div><div class="col crece"><div class="etq">Código de la sala</div><div class="codigo">${s.codigo}</div><ol class="pasos"><li>Conéctense a este mismo Wi-Fi.</li><li>Escaneen el código con la cámara.</li></ol><p class="dir">¿No escanea? Escribe en el navegador:<b class="num">${L()[k].corta}</b></p>${L().length > 1 ? `<button class="btn claro chico" style="--papel:var(--papel2);align-self:flex-start" data-f data-a="otraDir" data-k="otra">¿No abre? Probar otra red (${k + 1} de ${L().length})</button>` : ''}</div>`
    : '<div class="col crece"><h2 style="font-size:calc(var(--u)*2.8)">Falta el Wi-Fi</h2><p>Esta computadora no está en ninguna red. Conéctala al Wi-Fi de la casa, o al que comparte un celular, y aquí mismo aparece el código. No hace falta que tenga internet.</p></div>');
  // Si la compu se conecta (o cambia de red) con la sala abierta, el código se actualiza solo.
  const mira = async () => { try { const o = await (await fetch('/sala', { cache: 'no-store' })).json(), l = (o.direcciones || []).map(({ ip, tipo }) => ({ ip, tipo })); if (el?.isConnected && JSON.stringify(l) !== JSON.stringify(s.direcciones.map(({ ip, tipo }) => ({ ip, tipo })))) { s.direcciones = l; k = 0; app.ui.pinta(el.querySelector('.qrs'), d()); } } catch { /* se intenta otra vez */ } };
  return { html: `<div class="hoja" style="width:calc(var(--u)*68)"><div class="fila fijo" style="margin-bottom:calc(var(--u)*1.4)"><h2 class="crece" style="font-size:calc(var(--u)*3.6)">Que escaneen esto</h2><button class="red" data-f data-a="cierra" data-k="x" aria-label="Cerrar">${ico('x')}</button></div><div class="fila qrs" style="align-items:flex-start;gap:calc(var(--u)*2.4)">${d()}</div><button class="btn neon ancho primero" style="margin-top:calc(var(--u)*1.8)" data-f data-a="cierra" data-k="listo">Ya estamos</button></div>`, sinMemoria: true, vivo(e) { el = e; mira(); reloj = setInterval(mira, 3000); }, sale() { clearInterval(reloj); }, acc: { otraDir() { k = (k + 1) % L().length; app.ui.pinta(el.querySelector('.qrs'), d()); } } };
};

const entrar = (app, { codigo, quieto = false } = {}) => {
  // Si este aparato ya tenía lugar en esa sala (recargó la página o volvió a escanear), entra directo.
  const mio = quieto ? null : new SalaCliente().lugarGuardado(), solo = !!mio && mio.papel === 'pantalla' && (!codigo || codigo === mio.codigo), P = app.G.d.perfil; codigo ||= solo ? mio.codigo : ''; let el, oc = false;
  const va = async (dime = true) => {
    if (oc) return; const c = (el.querySelector('#cod').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4), n = [...el.querySelector('#tunom').value.trim()].slice(0, 14).join(''), b = el.querySelector('[data-a=va]'); if (n) { P.nombre = n; app.G.guarda(); }
    if (c.length < 4) { app.snd('ui_error'); app.ui.aviso('El código son cuatro letras o números. Está en la pantalla de quien creó la sala.', { icono: 'info', dur: 5000 }); app.ui.foco(el.querySelector('#cod'), false); return; }
    oc = true; if (dime) app.audio.unlock(); b.disabled = true; b.textContent = dime ? 'Entrando…' : 'Volviendo a tu lugar…';
    try { const s = await app.entraSala(c); if (el.isConnected && app.cliente === s && app.ui.top?.el === el) app.ui.ir('invitado', undefined, { seco: true }); return; } catch (e) {
      if (e.codigo === 'version') { direccion(c); app.otraVersion(); } else if (dime) { app.snd('ui_error'); app.ui.aviso(e.codigo === 'noSala' ? `No hay ninguna sala con el código ${esc(c)}. Revísalo en la otra pantalla.` : esc(e.message) || 'No se pudo entrar a la sala.', { ...ROJO, dur: 5000 }); }
    } b.disabled = false; b.textContent = 'Entrar'; oc = false;
  };
  return {
    html: `${cab('Entrar a una sala')}<div class="hoja entrada" data-e="1"><div class="campo"><span class="etq">Código de la sala</span><input id="cod" class="cod" data-f data-k="cod" maxlength="4" value="${esc(codigo || '')}" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="Código de la sala"></div><div class="campo"><span class="etq">Tu nombre</span><input id="tunom" data-f data-k="nom" maxlength="14" placeholder="Escribe tu nombre" value="${P.nombre === 'Jugador' ? '' : esc(P.nombre)}" autocomplete="off" spellcheck="false" aria-label="Tu nombre"></div><button class="btn neon ancho primero" data-f data-a="va" data-k="va" data-inicio>Entrar</button></div>`,
    escena: solito(app), musica: 'menu', vivo(e) { el = e; e.querySelectorAll('input').forEach((i) => i.addEventListener('keydown', (v) => { if (v.key === 'Enter') va(); })); e.querySelector('#tunom').addEventListener('change', (v) => { const n = [...v.target.value.trim()].slice(0, 14).join(''); if (n) { P.nombre = n; app.G.guarda(); } }); if (solo) setTimeout(() => va(false), 0); }, atras: () => app.ui.ir(app.servidor ? 'wifi' : 'principal'), acc: { volver: () => app.ui.atras(), va: () => va() },
  };
};

/** Invitado: escoge su personaje y su gorra, y dice que está listo. En la sala están todos, aunque aquí todavía no los haya desbloqueado. */
const invitado = (app) => {
  const c = app.cliente, G = app.G; let el, baja, ult = '', pedido = null, mia = null; // mia: la gorra que escogió aquí; lo sigue aunque cambie de personaje
  if (!c) { setTimeout(() => app.ui.ir('principal'), 0); return { html: '' }; }
  const C = c.catalogo || {}, chars = (C.personajes || []).map((x) => x?.id).filter((x) => hay(PERSONAJE, x)), gorras = (C.gorras || []).filter((x) => hay(GORRA, x)); if (!chars.length) chars.push(...G.crew());
  const yo = () => c.yo, equipos = () => c.config?.modo === 'equipos' || c.config?.modo === 'cascarita', listo = () => (pedido && performance.now() - pedido.t < 1200 ? pedido.v : !!yo()?.listo);
  const manda = (char, look) => { if (G.crew().includes(char)) { G.d.perfil.char = char; G.guarda(); } c.setPerfil({ name: comoSeLlama(G.d.perfil.nombre, char), char, look }); };
  const estado = () => {
    const l = c.players.filter((p) => p.tipo === 'remoto' && p.conectado), faltan = l.filter((p) => !p.listo && !p.mio); if (!yo()) return 'Ya son ocho. En cuanto se libere un lugar, entras.'; if (c.fase === 'fin') return 'Los demás están viendo los resultados. Entras en la que sigue.';
    if (!listo()) return 'Escoge y toca «Estoy listo».'; if (faltan.length) return `Falta ${faltan.length > 2 ? `que ${faltan.length} estén listos` : faltan.map((p) => esc(p.name)).join(' y ')}.`; return 'Ya están todos. Falta que empiece quien creó la sala.';
  };
  const cu = () => {
    const p = yo(), q = revisa(p || {}), M = hay(MODOS, c.config?.modo) && MODOS[c.config.modo], A = hay(ESCENARIO, c.config?.arena) && ESCENARIO[c.config.arena], L = listo();
    return `<div class="fila"><span class="etq crece">${M ? `${M.n}${A ? ` · ${A.n}` : ''}` : 'Están escogiendo a qué jugar'}</span>${p && equipos() ? `<span class="chip" style="background:${EQUIPOS[p.team ? 1 : 0].css};color:#0b0b0d">${EQUIPOS[p.team ? 1 : 0].nombre}</span>` : ''}</div>${p ? `<div class="chs">${chars.map((x) => `<button class="cosa ${x === q.char ? 'puesta' : ''}" data-f data-a="char:${x}" data-k="c-${x}" aria-label="${PERSONAJE[x].nombre}"><img data-r="crew:${x}" alt=""></button>`).join('')}</div>${gorras.length ? `<div class="grs rollax">${gorras.map((g, i) => `<button class="cosa ${g === q.look.gorra ? 'puesta' : ''}" data-f data-a="gorra:${g}" data-k="g-${g}" aria-label="Gorra ${esc(GORRA[g].nombre)}"><svg viewBox="-62 -58 134 116">${gorraArriba(GORRA[g], `ig${i}`)}</svg></button>`).join('')}</div>` : ''}<button class="btn ${L ? '' : 'neon'} ancho primero" data-f data-a="listo" data-k="listo" data-inicio>${L ? `${ico('ok')} Listo` : '¡Estoy listo!'}</button>` : ''}<p class="dice">${estado()}</p>`;
  };
  const dib = (solo) => {
    if (!el?.isConnected) return; const h = el.querySelector('.invi'), n = cu(); if (n !== ult) { const x = h.querySelector('.grs')?.scrollLeft || 0; ult = n; app.ui.pinta(h, n); const g = h.querySelector('.grs'); if (g) g.scrollLeft = x; }
    if (solo !== 'hoja') app.vitrina.jugadores?.(c.players.map((q, i) => ({ ...revisa(q), color: equipos() ? EQUIPOS[q.team ? 1 : 0].css : COLORES[i % 8].css, nombre: q.name, listo: q.mio ? listo() : q.listo })));
  };
  return {
    html: `${cab(`Sala ${esc(c.codigo || '')}`)}<div class="hoja col invi"></div>`, musica: 'menu',
    vivo(e) { // la crew se acomoda en lo que deja libre la hoja, que cambia con cada pantalla
      el = e; dib('hoja'); const h = el.querySelector('.invi').getBoundingClientRect(), W = innerWidth, H = innerHeight; app.escena({ modo: 'crew', tema: 'cielo', zona: W > H ? [Math.min(.7, h.right / W + .015), .12, .985, .97] : [.02, .09, .98, Math.max(.3, h.top / H - .02)] }); dib(); const g = el.querySelector('.grs .puesta'); if (g) g.parentNode.scrollLeft = g.offsetLeft - 60; baja = c.onChange(() => dib()); }, sale() { baja?.(); }, atras: () => app.dejaSala(),
    acc: {
      volver: () => app.ui.atras(), char(x) { const L = G.look(x); manda(x, mia ? { ...L, gorra: mia } : L); app.audio.emote(x, 'risa'); }, gorra(g) { const q = revisa(yo() || {}); mia = g; manda(q.char, { ...q.look, gorra: g }); app.snd('ui_equip'); },
      listo() { const v = !listo(); pedido = { v, t: performance.now() }; c.setListo(v); app.snd(v ? 'ui_on' : 'ui_off'); dib(); setTimeout(() => dib(), 1250); },
    },
  };
};

/** Se acabó la sala: qué pasó y qué sigue. */
const salaFin = (app, { texto, codigo, mia } = {}) => ({
  html: `${cab('Se cerró la sala')}<div class="hoja entrada" data-e="1"><p class="grande">${esc(texto || 'La sala se cerró.')}</p>${codigo ? `<button class="btn neon ancho primero" data-f data-a="otra" data-inicio>Volver a la sala ${esc(codigo)}</button>` : `<button class="btn neon ancho primero" data-f data-a="otra" data-inicio>${mia ? 'Crear otra sala' : 'Entrar a otra sala'}</button>`}<button class="btn claro ancho" style="--papel:var(--papel2)" data-f data-a="volver">Ir al menú</button></div>`,
  escena: solito(app), musica: 'menu', atras: () => { direccion(null); app.ui.ir('principal'); }, acc: { volver: () => app.ui.atras(), otra: () => (mia ? app.ui.ir('wifi') : app.ui.ir('entrar', { codigo })) },
});

const otraVersion = (app) => {
  const ya = Date.now() - (lee(RECARGO) || 0) < 60_000; // ya se recargó hace un momento y sigue igual: la vieja es la otra
  return { html: `<div class="hoja" style="width:calc(var(--u)*50)"><h2 class="tt">Traen versiones distintas</h2><p style="margin:calc(var(--u)*1) 0 calc(var(--u)*1.8)">${ya ? 'Este aparato ya se actualizó y siguen sin coincidir. Recarguen también el juego en la computadora que creó la sala.' : 'Este aparato y la computadora de la sala no tienen el mismo juego. Se arregla volviendo a cargar la página.'}</p><div class="fila dobla"><button class="btn neon crece primero" data-f data-a="recarga">Recargar</button><button class="btn claro crece" data-f data-a="cierra">Ahora no</button></div></div>`, sinMemoria: true, acc: { recarga() { pon(RECARGO, Date.now()); location.reload(); } } };
};

export const pantallasWifi = { wifi, qr, entrar, invitado, salaFin, otraVersion };
export { pantallasWifi as wifi };
