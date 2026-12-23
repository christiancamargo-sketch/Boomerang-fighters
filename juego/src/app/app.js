// ─────────────────────────────────────────────────────────────
// LA APP: arranque, ciclo de cuadros, y el camino entre menús, partida e historia.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';
import { Mundo } from '../render/mundo.js';
import { Vitrina } from '../render/vitrina.js';
import { entornoEstudio } from '../render/materiales.js';
import { Despierto } from '../net/despierto.js';
import { audio } from '../audio/audio.js';
import { UI } from '../ui/nucleo.js';
import { Hud } from '../ui/hud.js';
import { Entrada, Tactil } from './entrada.js';
import { guardado } from './guardado.js';
import * as progreso from './progreso.js';
import { Retratos } from './retratos.js';
import { Sesion } from './sesion.js';
import { Mesa, lookBot } from './mesa.js';
import { hayServidor, codigoDeLaDireccion } from '../net/red.js';
import { MODES } from '../sim/index.js';
import { nivel as nivelSim } from '../sim/index.js';
import { MODOS, COPA, ESCENARIO, ORDEN_ARENAS, REGLA_EN, reglaDeFabrica } from '../datos/textos.js';
import { NIVEL, CAPITULOS, INTRO, FINAL, JEFES } from '../historia/historia.js';
import { PERSONAJE, CREW, COLORES, rivales } from '../datos/crew.js';
import { elencoNivel } from '../historia/partidito.js';
import { PLAYERAS, GORRAS } from '../datos/ropa.js';
import { Cine } from './cine.js';
import { inicio } from '../ui/inicio.js';
import { partida } from '../ui/partida.js';
import { ropa } from '../ui/ropa.js';
import { historia } from '../ui/historia.js';
import { wifi, conRed } from '../ui/wifi.js';
import { suenaVitrina } from './gestos.js';
import LOGO from '../../recursos/ui/gorrazo.svg';
import POSTALES from 'marca:postales';
import MARCA from 'marca:datos';

const RC = new THREE.Raycaster(), PISO = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.9), V2 = new THREE.Vector2(), P3 = new THREE.Vector3();

export class App {
  constructor(raiz) { this.raiz = raiz; raiz.innerHTML = '<canvas id="lienzo"></canvas><div id="hud"></div><div id="tactil"></div><div id="ui"></div>'; this.G = guardado; this.P = progreso; this.audio = audio; this.logo = LOGO; this.marca = MARCA; this.mesa = null; this.sesion = null; this.sala = null; this.cliente = null; this.copa = null; this.despierto = new Despierto(); this.acc = { ir: (x) => this.ui.ir(x), cierra: () => this.ui.cierra(), completa: () => this.completa(), web: (u) => this.web(u) }; }
  get movimiento() { return this.G.aj.movimiento && !this.menosMov; }
  snd(n, o) { audio.play(n, o); }
  musica(n) { if (n !== this.mus) { this.mus = n; audio.music(n, { fade: .7 }); } }
  postal(id) { return POSTALES[id] ? `background-image:url(${POSTALES[id]})` : ''; }

  async arranca({ carga } = {}) {
    this.menosMov = matchMedia?.('(prefers-reduced-motion: reduce)').matches; const q = (s) => this.raiz.querySelector(s), aj = this.G.aj; carga?.(.15);
    this.entrada = new Entrada(); this.pantallas = { ...inicio, ...partida, ...ropa, ...historia, ...wifi }; this.ui = new UI(q('#ui'), this); this.hud = new Hud(q('#hud'), this); this.tactil = this.entrada.tactil = new Tactil(q('#tactil')); this.entrada.alPausa = (auto) => this.pausar(auto); this.entrada.sentado = (dev) => !!this.sesion?.humanos.some((j) => j.dev === dev);
    this.mundo = new Mundo(q('#lienzo'), { calidad: aj.calidad === 'auto' ? undefined : aj.calidad }); this.mundo.calidadFija = aj.calidad !== 'auto'; await this.mundo.prepara(); this._cuidaVideo(q('#lienzo')); carga?.(.6); this.vitrina = new Vitrina(this.mundo); this.vitrina.alAterrizar = () => this.snd('bounce_madera', { vol: .4 }); suenaVitrina(this); this.mundo.alAmbiente = (arena, amb) => audio.ambiente(arena, amb); this.mundo.alTrueno = () => audio.thunder(); this.mundo.alPlop = (x, z, mio) => audio.play('gota', { x, z, rate: 1.3 + Math.random() * .35, vol: mio ? .8 : .35 }); this.retratos = new Retratos(this.mundo); this.cine = new Cine(this); this.aplicaAjustes();
    const au = globalThis.GORRAZO_AUDIO; audio.init(au || (async (f) => { const r = await fetch(`audio/${f}`); if (!r.ok) throw new Error(f); return f.endsWith('.json') ? r.json() : r.arrayBuffer(); })).catch(() => {}); carga?.(1);
    this.servidor = await hayServidor(); this.codigoUrl = codigoDeLaDireccion(); addEventListener('pointermove', (e) => { if (!this.sesion && e.pointerType === 'mouse') this.vitrina.puntero?.(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }); addEventListener('beforeunload', () => { this.G.ya(); }); let ult = performance.now();
    const cuadro = (t) => { requestAnimationFrame(cuadro); const dt = Math.min(.1, (t - ult) / 1000); if (dt <= 0) return; ult = t; this.cuadro(dt); }; requestAnimationFrame(cuadro);
    if (this.codigoUrl && this.servidor) this.ui.ir('entrar', { codigo: this.codigoUrl }); else this.ui.ir('portada');
  }
  /** El celular puede quitarle el video al juego (llamada, otra app). Se pausa y, al volver, se rehace la luz ambiental, que solo vive en la tarjeta. */
  _cuidaVideo(c) {
    c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.pausar(true); });
    c.addEventListener('webglcontextrestored', () => { const M = this.mundo, v = M.entorno, n = M.entorno = entornoEstudio(M.r); for (const s of [M.escena, this.vitrina?.escena, this.retratos?.s]) if (s && s.environment === v) s.environment = n; v?.dispose?.(); });
  }
  cuadro(dt) { this.entrada.cuadro(); if (this.sesion) { this.sesion.cuadro(dt); const p = this.sesion?.S?.players[this.sesion.humanos[0]?.i]; this.mundo.pulgares = this.entrada.ultimo === 'tactil'; this.tactil.r.classList.toggle('corre', !!this.hud.ap?.isConnected); /* solo quedan bots: el botón grande dice RÁPIDO */ this.tactil.estado(p, p && this.sesion.S.players.filter((q) => q.alive && !q.benched).map((q) => this.mundo.aPantalla(q.x, .8, q.z, {})), !!p?.alive && (p.gold || this.sesion.S.carta?.id === 'golpe')); } else if (this.cine.on) this.cine.cuadro(dt); else if (this.vitrinaOn) this.vitrina.dibuja(dt); this.ui.cuadro(dt); }
  aplicaAjustes() { const a = this.G.aj; audio.volumes({ music: a.musica, sfx: a.efectos, voice: a.voces }); this.mundo.sacudeK = a.sacudida; this.raiz.classList.toggle('quieto', !this.movimiento); if (a.calidad === 'auto') this.mundo.calidadFija = false; else { this.mundo.calidadFija = true; this.mundo.calidad(a.calidad); } }
  completa() { const d = document, e = d.documentElement; if (d.fullscreenElement) d.exitFullscreen?.(); else (e.requestFullscreen || e.webkitRequestFullscreen)?.call(e)?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch?.(() => {}); }
  async web(u) { if (await this.ui.modal('salirWeb', { u })) globalThis.open(u, '_blank', 'noopener'); }
  aPiso(x, y) { V2.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); RC.setFromCamera(V2, this.mundo.cam); return RC.ray.intersectPlane(PISO, P3); }

  // ── Escena de los menús ──
  escena(e) { if (!e || this.sesion || this.cine?.on) return; const k = JSON.stringify(e); if (k === this.escK && this.vitrinaOn) return; this.escK = k; const { modo, ...op } = e; this.vitrina.monta(modo, op); this.vitrinaOn = true; }
  sinEscena() { if (this.vitrinaOn) { this.vitrina.desmonta(); this.vitrinaOn = false; this.escK = ''; } }

  // ── Jugar ──
  mesaNueva(sala = null) { this.mesa?.cierra(); const m = this.mesa = new Mesa(sala); if (!sala) { m.persona('t1'); const n = this.G.d.ultima.bots ?? 3; for (let i = 0; i < n; i++) m.bot(undefined, true); } return m; }
  /** Cambia de pantalla debajo de la cortina y la levanta. */
  pasa(id, p) { this.ui.ocupada = false; this.ui.ir(id, p); return this.ui.destapa(); }
  /** Arma y arranca una partida. o: { modo, arena, puntos, reglas, jugadores, stage, dificultad, vel, latas, semilla, alFin } */
  async jugar(o) {
    if (this.arrancando) return; this.arrancando = true; this.despierto.pide();
    try { return await this._jugar(o); } catch (e) { console.error(e); this.arrancando = false; await this.cierraSesion(); this.mundo.desmonta?.(); this.copa = null; await this.pasa('principal'); this.ui.aviso('Algo falló al armar la partida. Intenta otra vez.', { icono: 'info', color: '#ff5a4d' }); }
  }
  /** Cartas locas y banqueta según el modo; en la Copa hay cartas en todas las pruebas por rondas. */
  _deFabrica(modo) { const r = {}; for (const k in REGLA_EN) if (modo in REGLA_EN[k].modos) r[k] = reglaDeFabrica(k, modo) || (k === 'cartas' && !!this.copa); return r; }
  async _jugar(o) {
    await this.ui.tapa(); this.ui.limpia(); this.sinEscena(); this.sesion?.cierra(); this.sesion = null; const M = MODES[o.modo === 'copa' ? 'gorrazo' : o.modo], sala = this.sala; const azar = !o.arena || o.arena === 'azar', otras = ORDEN_ARENAS.filter((a) => a !== this.conf?.arena), arena = azar ? otras[Math.random() * otras.length | 0] : o.arena, jugadores = o.jugadores, equipos = M.id === 'equipos' || M.id === 'cascarita';
    let cfg = { mode: M.id, arena, points: o.puntos || undefined, rules: { ...this._deFabrica(M.id), ...(o.reglas || {}) }, seed: o.semilla ?? (Math.random() * 0x7fffffff | 0), stage: o.stage, difficulty: o.dificultad, cansEvery: o.latas, ...(o.corta && !sala ? { intro: .35 } : {}), /* en la revancha ya conocen el lugar */ slots: jugadores.map((j) => ({ name: j.nombre, kind: j.kind, char: j.char, look: j.look, difficulty: j.difficulty, ...(equipos ? { team: j.team } : {}) })) };
    const st = o.stage && (typeof o.stage === 'string' ? nivelSim(o.stage) : o.stage); if (st?.arena) cfg.arena = st.arena; this.conf = { ...o, arena: cfg.arena, azar }; this.nivelAct = st || null; rivales(st?.type === 'cascarita');
    let tipo = 'local'; if (sala && !o.stage) { const { slots, ...r } = cfg; cfg = sala.start(r); tipo = 'anfitrion'; }
    const s = new Sesion(this, { cfg, jugadores, tipo, sala, vel: o.vel, alFin: (r) => (o.alFin ? o.alFin(r) : this.finPartida(r)), esperaFin: o.stage ? .3 : .6 }); await this._entraSesion(s, st); this.arrancando = false; return s;
  }
  async _entraSesion(s, st) { this.despierto.pide(); s.monta(); this.hud.monta(s, { nivel: st?.type === 'cascarita' ? null : st }); if (st?.type && this.grisNivel(st)) this.mundo.destiñe(this.grisNivel(st)); this.sesion = s; this.entrada.enJuego = true; this.raiz.querySelector('#tactil').classList.toggle('ve', this.entrada.ultimo === 'tactil' && s.humanos.length > 0); this.mus = null; audio.music(audio.themeFor(s.o.cfg.arena, s.o.cfg.mode, st?.boss), { fade: .5, restart: true }); s.cuadro(1 / 60); await this.ui.destapa(); }
  /** El mundo de la historia está desteñido hasta vencer al jefe de ese capítulo. */
  grisNivel(st) { return !st.cap || this.P.pasado(`c${st.cap}j`) ? 0 : .86; }
  async pausar(auto) { const s = this.sesion; if (!s || s.fin || this.enPausa || this.ui.pila.length) return; if (s.tipo === 'cliente') { if (auto) return; } this.enPausa = true; if (s.tipo !== 'cliente') s.pausa(true); this.entrada.enJuego = false; this.snd('ui_back'); const r = await this.ui.modal('pausa', { s, solto: auto === 'control' }); this.enPausa = false; if (this.sesion !== s) return; if (r === 'salir') { this.salirPartida(); return; } if (r === 'otra') { this.jugar(this.conf); return; } this.entrada.enJuego = true; if (s.tipo !== 'cliente') s.pausa(false); }
  async cierraSesion() { this.despierto.suelta(); if (this.sesion) { this.sesion.cierra(); this.sesion = null; } this.hud.quita(); this.entrada.enJuego = false; this.raiz.querySelector('#tactil').classList.remove('ve'); this.mus = null; }
  async salirPartida() { await this.ui.tapa(); const s = this.sesion; this.ui.limpia(); await this.cierraSesion(); this.ui.ocupada = false; if (s?.tipo === 'anfitrion') { this.sala.backToLobby(); this.ui.ir('mesa', {}); } else if (s?.tipo === 'cliente') { this.cliente?.leave(); this.cliente = null; this.ui.ir('principal'); } else if (this.nivelAct?.cap != null) this.ui.ir('mapa', { cap: this.nivelAct.cap }); else { this.copa = null; this.ui.ir(this.conf?.volver || 'principal'); } await this.ui.destapa(); }

  async finPartida(r) {
    const s = this.sesion, tipo = s.tipo; let premio = null; if (s.humanos.length) { premio = this.P.premiaPartida(r); if (r.modo === 'aguante') { r.marca = this.G.d.stats.aguante || 0; this.G.d.stats.aguante = Math.max(this.G.d.stats.aguante, r.oleada); this.G.guarda(); } if (r.modo === 'diario' && r.gano && this.P.retoGanado()) premio.reto = true; }
    if (this.copa) this._sumaCopa(r); if (tipo === 'anfitrion') this.sala.finish({ order: r.order, winner: r.result.winner, team: r.result.team }, { modo: r.modo, puntos: r.puntos, share: r.share, team: r.team, teamScore: r.teamScore, cuenta: r.cuenta, copa: this.copa && { i: this.copa.i, n: COPA.length, tabla: this.copa.tabla } });
    await this.ui.tapa(); await this.cierraSesion(); await this.pasa('resultado', { r, premio, copa: this.copa });
  }

  // ── Copa INKCAP ──
  empiezaCopa(jugadores) { const A = [...ORDEN_ARENAS].sort(() => Math.random() - .5); this.copa = { i: 0, jugadores, arenas: A, tabla: jugadores.map(() => 0), ult: jugadores.map(() => 0) }; this.sigueCopa(); }
  sigueCopa() { const c = this.copa, [modo, pocos, muchos] = COPA[c.i], puntos = (c.jugadores.length > 5 && muchos) || pocos;
    if (modo === 'cascarita') { const O = c.tabla.map((_, i) => i).sort((a, b) => c.tabla[b] - c.tabla[a] || a - b); c.jugadores = c.jugadores.map((j, i) => ({ ...j, team: [0, 1, 1, 0][O.indexOf(i) % 4] })); if (this.sala) c.jugadores.forEach((j, i) => { const s = this.sala.players[i]; if (s) s.team = j.team; }); } // equipos parejos: quien va primero juega con quien va cuarto
    this.jugar({ modo: modo === 'lata' && c.jugadores.length < 3 ? 'gorrazo' : modo, puntos: modo === 'lata' && c.jugadores.length < 3 ? 3 : puntos, arena: c.arenas[c.i], jugadores: c.jugadores, volver: 'modos' }); }
  _sumaCopa(r) { const c = this.copa, n = c.jugadores.length, gol = r.modo === 'cascarita' ? Math.max(1, ...r.puntos) : 0; /* en la Cascarita gana el equipo: 4 para cada quien, 1 para el otro y 1 más para quien metió más goles */ c.ult = c.jugadores.map((_, i) => { if (gol) return (r.team[i] === r.result.team ? 4 : 1) + (r.puntos[i] === gol ? 1 : 0); const l = r.order.indexOf(i); return Math.max(0, [5, 3, 2, 1][l] ?? 0) + (n > 4 ? Math.max(0, n - l - 1) * .5 | 0 : 0); }); c.tabla = c.tabla.map((v, i) => v + c.ult[i]); c.i++; c.fin = c.i >= COPA.length; c.orden = c.tabla.map((_, i) => i).sort((a, b) => c.tabla[b] - c.tabla[a] || r.order.indexOf(a) - r.order.indexOf(b)); if (c.fin && c.jugadores[c.orden[0]]?.kind === 'human' && c.jugadores[c.orden[0]].local) { this.G.d.stats.copas++; this.G.da('gorras', 'dorada'); c.gano = true; this.P.revisaLogros(); this.G.guarda(); } }

  // ── Historia ──
  /** Un nivel completo: escenas de antes, partida, escenas de después y sellos. */
  async nivel(id, { jugadores, saltar = false } = {}) {
    const st = nivelSim(id), H = this.G.d.historia, visto = H.visto[id]; if (id === 'c1n1' && !H.visto.intro) { await this.ui.tapa(); this.ui.limpia(); this.sinEscena(); const ab = this.pasa('vineta', { l: INTRO }), fin = this.ui.top; await ab; await new Promise((ok) => { fin.listo = ok; }); H.visto.intro = true; this.G.guarda(); }
    const J = jugadores || this.jugHistoria || [this.yo()]; this.jugHistoria = J; const s = await this.jugar({ modo: st.type === 'cascarita' ? 'cascarita' : 'historia', stage: id, dificultad: H.dificultad, jugadores: elencoNivel(st, J, H.dificultad), alFin: (r) => this.finNivel(id, r) }); if (!s) return;
    if (!visto || !saltar) { s.quieta = true; this.entrada.enJuego = false; this.hud.oculta(true); const b = st.boss; s.sinJefe = !!b; if (NIVEL[id].antes?.length && !(saltar && visto)) await this.dialogo(NIVEL[id].antes, s); if (this.sesion !== s) return; if (b) await this.presenta(b, s); if (this.sesion !== s) return; H.visto[id] = true; this.G.guarda(); this.mundo.toma(null); this.hud.oculta(false); this.entrada.enJuego = true; if (id === 'c0') s.derecho(); s.quieta = false; s.acu = 0; }
  }
  yo() { const c = this.G.d.perfil.char; return { i: 0, kind: 'human', dev: 't1', char: c, look: this.G.look(c), color: COLORES[0].css, nombre: this.G.d.perfil.nombre, team: 0, local: true }; }
  dialogo(l, s) { const D = s?.o.cfg ? this.mundo.def : null; if (D) this.mundo.toma({ x: 0, z: -1, d: 15, incl: .3, y: 1.4, v: 1.6, giro: .22 }); return this.ui.modal('dialogo', { l }); }
  async presenta(b, s) { const S = s.S, B = S.boss || { x: 0, z: 0 }; s.sinJefe = false; s.actua = { t: 0 }; this.mundo.toma(innerWidth > innerHeight ? { x: B.x - 2.7, z: B.z, d: 12.5, incl: .26, giro: -.2, y: 1.5, v: 3 } : { x: B.x, z: B.z, d: 16, incl: .26, giro: -.12, y: .9, v: 3 }); this.snd('boss_phase'); await this.ui.modal('jefe', { b }); s.actua = null; if (S.boss?.act === 'entra') S.boss.actT = Math.max(S.boss.actT, S.boss.actDur - .05); }
  async finNivel(id, r) {
    const s = this.sesion, ok = r.result.winner >= 0, st = nivelSim(id), N = NIVEL[id]; let g = null, premio = null; if (ok) { const antes = this.P.pasado(id); if (st.boss && !antes) { this.mundo.destiñe(0, { centro: [0, 0], dur: 2.2 }); audio.stinger('sello'); s.espera = -1; await new Promise((k) => setTimeout(k, 2300)); if (this.sesion !== s) return; } g = this.P.guardaNivel(id, r.result.stars); premio = this.P.premiaPartida({ ...r, gano: true, nivel: id }); this.hud.oculta(true); this.entrada.enJuego = false; s.quieta = true; if (N.despues?.length && !antes) await this.dialogo(N.despues, s); if (this.sesion !== s) return; if (id === 'c6j' && !antes) { await this.ui.tapa(); await this.cierraSesion(); const ab = this.pasa('vineta', { l: FINAL }), f = this.ui.top; await ab; await new Promise((k) => { f.listo = k; }); } }
    await this.ui.tapa(); await this.cierraSesion(); await this.pasa('finNivel', { id, r, ok, g, premio });
  }
  async repite(id) { await this.nivel(id, { saltar: true }); }
}
export { lookBot, MODOS, ESCENARIO, CAPITULOS, JEFES, PERSONAJE, CREW, PLAYERAS, GORRAS };
conRed(App);
