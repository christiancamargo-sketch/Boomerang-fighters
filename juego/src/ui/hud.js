// ─────────────────────────────────────────────────────────────
// HUD: marcador, reloj, objetivo, jefe, cuenta regresiva, letreros de KO, tutorial y pistas.
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
import { esc, nodo, tiempo } from './nucleo.js';
import { CAUSA, MODOS, LATA } from '../datos/textos.js';
import { NIVEL, TUTORIAL, EXTRA, JEFES } from '../historia/historia.js';
import { EQUIPOS, PERSONAJE } from '../datos/crew.js';
import { TECLAS } from '../app/entrada.js';
import { valeDorada } from '../sim/datos.js';
import { CartasUI } from './cartas.js';
import { FutUI } from './cascarita.js';

const _q = {};
export class Hud {
  constructor(raiz, app) { this.r = raiz; this.app = app; this.s = null; this.cartas = new CartasUI(app, this); }
  monta(ses, { nivel } = {}) {
    this.quita(); this.s = ses; this.nivel = nivel; const S = ses.S, J = ses.jug, modo = ses.o.cfg.mode, coop = !!(nivel || modo === 'aguante' || modo === 'practica'); this.modo = modo; this.coop = coop; this.prev = J.map(() => 0); this.r.className = coop || modo === 'equipos' || modo === 'cascarita' ? '' : `${J.length > 5 ? 'muchos ' : ''}${J.length > 3 ? 'cuatro ' : ''}${J.length > 4 ? 'filas' : ''}`; this.t = 0; this.cap = {}; this.or = new Map(); this.ultReloj = '';
    this.eq = modo === 'equipos' || modo === 'cascarita' || (S?.teamScore?.length === 2); const pip = (n) => (n > 0 && n <= 10 ? `<div class="pip">${'<i></i>'.repeat(n)}</div>` : ''), pts = S?.points || ses.o.cfg.points || 0, foto = (j) => `<div class="f" data-l="${esc((j.nombre || '?')[0])}" style="--c:${this.eq ? EQUIPOS[j.team].css : j.color}"><img data-r="crew:${j.char}" data-j="${j.i}" alt=""></div>`;
    let h = ''; if (coop) h += `<div class="obj"><b></b><div class="barra"><i></i></div><div class="x"></div></div><div class="vidas">${J.map((j) => `<div class="jg" data-i="${j.i}" style="--c:${j.color}">${foto(j)}<div class="v"></div></div>`).join('')}</div>`;
    else if (this.eq) { const T = (t) => `<div class="jg" data-t="${t}" style="--c:${EQUIPOS[t].css}">${J.filter((j) => j.team === t).slice(0, 4).map(foto).join('')}<div class="d"><div class="p">0</div>${pip(pts)}</div></div>`; h += `<div class="marcador">${T(0)}<div class="reloj"></div>${T(1)}</div>`; } else { const c = Math.ceil(J.length / 2), F = (j) => `<div class="jg${j.local && ses.solo ? ' yo' : ''}" data-i="${j.i}" style="--c:${j.color}">${foto(j)}<div class="d"><div class="p">0</div>${['pinta', 'dorada', 'reta'].includes(modo) ? '' : pip(pts)}${modo === 'reta' ? pip(3) : ''}</div></div>`; h += `<div class="marcador">${J.slice(0, c).map(F).join('')}<div class="reloj"></div>${J.slice(c).map(F).join('')}</div>`; if (modo === 'pinta') h += `<div class="share">${J.map((j) => `<i style="background:${j.color}"></i>`).join('')}</div>`; }
    h += `<div class="feed"></div><button class="red bpausa" aria-label="Pausa">${ico('pausa')}</button>`; this.r.innerHTML = h; this.app.ui._imgs(this.r); const q = (s) => this.r.querySelector(s); this.r.querySelector('.bpausa').addEventListener('click', () => this.app.pausar()); this.feed = q('.feed'); this.rel = q('.reloj'); this.obj = q('.obj'); this.shr = [...this.r.querySelectorAll('.share i')]; this.jg = [...this.r.querySelectorAll('.jg')]; this.fut = modo === 'cascarita' ? new FutUI(this, S) : null; this.pistas(ses);
    // recorte de personajes sin cambiar la ropa de quien juega
    this.r.querySelectorAll('.jg img[data-j]').forEach((im) => { const j = J[im.dataset.j]; if (j) this.app.retratos.pon(im, () => this.app.retratos.crew(j.char, { playera: PERSONAJE[j.char].playera, gorra: PERSONAJE[j.char].gorra, ...j.look })); });
  }
  /** dev: con qué juega esa persona cuando hay varias en esta pantalla; sin él, lo último que se usó. */
  teclas(dev) { const u = dev && !this.s?.solo ? (dev[0] === 'm' ? 'mando' : dev) : this.app.entrada.ultimo; if (TECLAS[u]) { const A = TECLAS[u].ayuda; return { mover: [A.mover], lanzar: [A.lanzar], dash: [A.dash], golpe: [A.golpe], burla: [A.burla] }; } if (u === 'mando') return { mover: ['Palanca'], lanzar: ['X', 'RT'], dash: ['A'], golpe: ['B'], burla: ['Y'] }; if (u === 'tactil') return { mover: ['Palanca izquierda'], lanzar: ['LANZA'], dash: ['DASH'], golpe: ['GOLPE'], burla: ['BURLA'] }; const A = TECLAS.t1.ayuda; return { mover: [A.mover, '←↑↓→'], lanzar: ['Clic', A.lanzar], dash: [A.dash, 'Q'], golpe: ['Clic der.', A.golpe], burla: [A.burla] }; }
  pistas(ses) { if (!ses.humanos.length || this.app.entrada.ultimo === 'tactil' || this.nivel?.type === 'tutorial') return; if ((this.app.G.d.stats.partidas || 0) > 4 && ses.solo) return; const K = (l) => l.map((x) => `<kbd>${x}</kbd>`).join(''), fila = (k) => `<span>${K(k.mover)} Mover</span><span>${K(k.lanzar)} Lanzar</span><span>${K(k.golpe)} Golpe</span><span>${K(k.dash)} Dash</span><span>${K(k.burla)} Burla</span>`, H = ses.humanos, tec = ses.solo ? [] : H.filter((j) => TECLAS[j.dev]), hay = H.find((j) => j.dev?.[0] === 'm');
    // Dos en un teclado: cada quien con sus teclas, y si además hay controles, un renglón para todos ellos.
    const n = nodo(tec.length ? `<div class="pista filas">${tec.map((j) => `<div><em style="--c:${this.col(j.i)}">${this.nom(j.i)}</em>${fila(this.teclas(j.dev))}</div>`).join('')}${hay ? `<div><em>Controles</em>${fila(this.teclas(hay.dev))}</div>` : ''}</div>` : `<div class="pista">${fila(this.teclas())}</div>`); this.r.appendChild(n); this.pistaT = 9; this.pi = n; }
  oculta(si) { this.r.classList.toggle('no', si); this.cartas.r.classList.toggle('no', si); }
  quita() { this.fut?.quita(); this.cartas.quita(); this.r.innerHTML = ''; this.r.className = ''; this.s = null; this.fut = null; this.tut = null; delete this.app.raiz.dataset.paso; this.pi = null; this.jefe = null; this.jefeId = null; this.let = null; this.hv = null; this.ap = null; this.tk = ''; this.app.mundo.techo = null; }

  /** Letrero de lo que pasa MIENTRAS se juega: arriba, chico, para no tapar la pelea. */
  avisa(txt, sub = '', color = '', dur = 1.2) { this.grita(txt, sub, color, dur, 'arriba'); }
  grita(txt, sub = '', color = '', dur = 1.5, donde = '') { if (this.let) this.let.remove(); const n = this.let = nodo(`<div class="letrero ${donde}"><div class="g"${color ? ` style="--c:${color}"` : ''}>${txt}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`); this.r.appendChild(n); clearTimeout(this.letT); this.letT = setTimeout(() => { n.classList.add('sale'); setTimeout(() => n.remove(), 220); }, dur * 1000); }
  /** Solo quedan bots: avisa que la ronda va más rápido (k = 2 o 4; 0 lo quita). */
  apura(k) { if (!k) { this.ap?.remove(); this.ap = null; return; } if (!this.ap) { this.pi?.remove(); this.pi = null; const t = this.app.entrada.ultimo === 'tactil', b = this.teclas().lanzar; this.ap = nodo(`<div class="pista apura"><b>×2</b><span>Solo quedan bots</span><span><kbd>${t ? 'LLAMA' : b[b.length - 1]}</kbd> Más rápido</span></div>`); this.r.appendChild(this.ap); } this.ap.firstChild.textContent = `×${k}`; }
  noticia(html) { const n = nodo(`<div>${html}</div>`); this.feed.appendChild(n); while (this.feed.children.length > 4) this.feed.firstChild.remove(); setTimeout(() => { n.classList.add('sale'); setTimeout(() => n.remove(), 260); }, 3400); }
  nom(i) { const j = this.s.jug[i]; return j ? esc(j.nombre) : ''; }
  col(i) { const j = this.s.jug[i]; return (j && this.eq ? EQUIPOS[j.team]?.css : j?.color) || '#c9c5ba'; }

  evento(e, S) {
    const J = this.s.jug, loc = (i) => J[i]?.local && J[i].kind !== 'bot'; if (this.fut?.evento(e, S)) return;
    switch (e.e) {
      case 'countdown': if (e.n === 3) { if (this.let?.classList.contains('abajo')) this.let.remove(); this._casi(S); } this._cuenta(e.n); break;
      case 'go': this._cuenta('¡Gorrazo!', true); break;
      case 'ko': { const c = CAUSA[e.cause] || CAUSA.gorrazo; if (!this.coop) { const a = e.by >= 0 && e.by !== e.v; if (this.modo === 'lata' && a) { this.noticia(`<em style="--a:${this.col(e.by)}">${this.nom(e.by)}</em><span>${e.cause === 'lata' ? 'se la dejó a' : 'sacó a'}</span><em style="--b:${this.col(e.v)}">${this.nom(e.v)}</em><b>+1</b>`); if (this.s.solo && loc(e.by)) this.avisa(e.cause === 'lata' ? '¡Se la dejaste!' : '¡Pa’ fuera!', '+1 punto', this.col(e.by), 1.2); break; } this.noticia(a ? `<em style="--a:${this.col(e.by)}">${this.nom(e.by)}</em><span>${c.replace(/[¡!]/g, '').toLowerCase()}</span><em style="--b:${this.col(e.v)}">${this.nom(e.v)}</em>` : `<em style="--a:${this.col(e.v)}">${this.nom(e.v)}</em><span>${c.replace(/[¡!]/g, '').toLowerCase()}</span>`); } break; }
      case 'canTake': if (loc(e.i) && this.s.solo) this.noticia(`<em style="--a:#ccff00">${LATA[e.type]?.n}</em><span>${LATA[e.type]?.d}</span>`); break;
      case 'burlaFin': if (!loc(e.i) || !e.ok || S.phase !== 'play') break; if (e.premio) this.avisa('¡Prendido!', 'Tu siguiente tiro sale a tope', '#ccff00', 1.3); else if (!this.burlaT) { this.burlaT = true; this.avisa('¡Eso!', 'Búrlate cerca de un rival y sales prendido', '', 2); } break;
      case 'sudden': if (e.st === 1 && !(S.carta?.id === 'encoge' && S.playT < 5)) this.avisa('¡Muerte súbita!', 'Se cierran las cortinas', '#ff4b3e', 1.7); break;
      case 'goldTake': if (loc(e.i) && this.s.solo) this.avisa('¡Traes la dorada!', 'Aguanta todo lo que puedas', '#ffc531', 1.3); else this.noticia(`<em style="--a:${this.col(e.i)}">${this.nom(e.i)}</em><span>trae la dorada</span>`); break;
      case 'hotPass': if (loc(e.to) && this.s.solo) this.avisa('¡La traes tú!', 'Pásala de un gorrazo', '#ff4b3e', 1.3); break;
      case 'retaNext': this.noticia(`<em style="--a:${this.col(e.in)}">${this.nom(e.in)}</em><span>entra a la reta</span>`); break;
      case 'roundEnd': if (!this.coop) { if (this.modo === 'lata' && this._finLata(e, S, loc)) break; if (e.reason === 'dobleKo') this.grita('¡Empate!', 'Nadie quedó en pie', '#f6f4ee', 2); else if (e.winner < 0) this.grita('¡Tiempo!', 'Esta ronda no es de nadie', '#f6f4ee', 2); else if (this.eq) this.grita(EQUIPOS[e.team].nombre, S.result || S.teamScore?.[e.team] >= S.points ? '¡Gana la partida!' : 'gana la ronda', EQUIPOS[e.team].css, 2.2, 'abajo'); else { const fin = ['pinta', 'dorada'].includes(this.modo) || S.players[e.winner].score >= (this.modo === 'reta' ? 99 : S.points) || (this.modo === 'reta' && S.players[e.winner].streak >= 3); const yo = this.s.solo && loc(e.winner); this.grita(yo ? '¡Es tuya!' : this.nom(e.winner), fin ? (yo ? '¡Ganaste la partida!' : '¡Gana la partida!') : yo ? 'Ganaste la ronda' : 'gana la ronda', this.col(e.winner), 2.2, 'abajo'); } } break;
      case 'stage': this.grita(e.ok ? '¡Nivel completo!' : { tiempo: '¡Se acabó el tiempo!', objeto: '¡Se perdió!', sinPuntadas: '¡Sin puntadas!' }[e.reason] || '¡Casi!', e.ok ? '' : 'Va de nuevo', e.ok ? '#ccff00' : '#ff4b3e', 2.2); break;
      case 'wave': if (e.total !== 1) this.grita(e.total ? `Oleada ${e.n} de ${e.total}` : `Oleada ${e.n}`, e.total && e.n === e.total ? '¡La última!' : !e.total && e.n % 5 === 0 ? '¡Viene un jefe!' : '', '#f6f4ee', 1.1); break;
      case 'combo': this.grita('¡Doble!', '', '#ccff00', .8); break;
      case 'propNo': if (this.t - (this.noT || -9) > 2) { this.noT = this.t; this.grita(e.solo === 'banda' ? 'Esa va de rebote' : e.solo === 'zaz' ? 'Esa va de cerca' : 'Aviéntalo al hueco', '', '#f6f4ee', 1.2); } break;
      case 'steal': this.grita('¡Te robó la gorra!', 'Esquiva hasta recuperarla', '#ff4b3e', 1.4); break;
      case 'bossPhase': this.grita(e.phase >= 3 ? '¡Ya casi!' : '¡Se enojó!', '', '#ff4b3e', .95); break;
      case 'bossHit': if (this.jefe) { this.jefe.classList.remove('dano'); void this.jefe.offsetWidth; if (!e.block) this.jefe.classList.add('dano'); } break;
      case 'bossKo': this.grita('¡Listo!', JEFES[e.type]?.nombre || '', '#ccff00', 1); break;
      case 'objective': if (e.type === 'tutorial') this._tutorial(e, S); else if (e.type === 'infinito') this.grita(`Oleada ${e.have} limpia`, '', '#ccff00', 1.2); break;
      case 'oops': if (this.modo === 'historia') this.avisa('¡Uy!', 'Aquí no pasa nada. Otra vez.', '#f6f4ee', .9); break;
      default:
    }
  }
  /** Puntos que faltan para llevarse la partida (o Infinity si el modo no va por rondas). */
  _falta(S, i) { if (this.eq && this.modo === 'equipos') return S.points - (S.teamScore?.[S.players[i].team] ?? 0); return this.modo === 'reta' ? 3 - S.players[i].streak : ['gorrazo', 'diario', 'lata'].includes(this.modo) ? S.points - S.players[i].score : Infinity; }
  /** Al empezar la ronda: avisa si alguien está a una de ganar. */
  _casi(S) { if (this.coop) return; const l = this.s.jug.filter((j) => this._falta(S, j.i) === 1); if (!l.length) return; if (this.eq) { const T = [...new Set(l.map((j) => j.team))]; if (T.length > 1) this.avisa('¡La que gana, gana todo!', '', '#ffc531', 1.6); else this.avisa(`A ${EQUIPOS[T[0]].nombre} le falta una`, '', EQUIPOS[T[0]].css, 1.6); } else if (l.length > 1) this.avisa(`A ${l.length} les falta uno`, '¡Cualquiera se la lleva!', '#ffc531', 1.6); else { const yo = this.s.solo && l[0].local && l[0].kind !== 'bot'; this.avisa(yo ? '¡Te falta uno!' : `A ${this.nom(l[0].i)} le falta uno`, '', this.col(l[0].i), 1.6); } }
  /** Lata caliente: también puntúa quien ya tronó, así que puede ganar la partida alguien que no quedó en pie. */
  _finLata(e, S, loc) {
    const max = Math.max(...S.players.map((p) => p.score)), w = e.winner, q = (i) => (this.s.solo && loc(i) ? 'Tú' : this.nom(i));
    if (max < S.points) { if (w < 0) return false; this.grita(this.s.solo && loc(w) ? '¡Quedaste en pie!' : this.nom(w), this.s.solo && loc(w) ? '+2 puntos' : 'queda en pie · +2', this.col(w), 2.2, 'abajo'); return true; }
    const g = w >= 0 && S.players[w].score === max ? w : S.players.map((p) => p.i).sort((a, b) => S.players[b].score - S.players[a].score || S.players[b].kos - S.players[a].kos || S.players[a].falls - S.players[b].falls || a - b)[0], yo = q(g) === 'Tú';
    this.grita(yo ? '¡Es tuya!' : this.nom(g), `${yo ? 'Ganaste' : 'Gana'} la partida con ${max}`, this.col(g), 2.2, 'abajo'); return true;
  }
  _cuenta(n, ya) { this.cc?.remove(); const c = this.cc = nodo(`<div class="cuentac ${ya ? 'ya' : 'va'}">${n}</div>`); this.r.appendChild(c); setTimeout(() => c.remove(), 900); }
  _tutorial(e, S) {
    const R = this.app.raiz; if (e.ok) { this.tut?.classList.add('bien'); delete R.dataset.paso; return; } const T = TUTORIAL[e.step]; if (!T) return; const k = this.teclas(), m = /\{(\w+)\}/.exec(T.ayuda)?.[1], q = T[this.app.entrada.ultimo] || {}; R.dataset.paso = m; this.cap.hv = null; this.tut?.remove(); const n = this.tut = nodo(`<div class="tuto"><img data-r="crew:osote:feliz" alt=""><div><b>${T.t}</b><p>${q.d || T.d}</p><div class="tk">${(q.k || k[m] || []).map((x) => `<kbd>${x}</kbd>`).join('')}</div></div><div class="hv"></div></div>`); this.r.appendChild(n); this.app.ui._imgs(n); this.app.audio.babble('osote', T.t); this.hv = n.querySelector('.hv'); this._hvU = '';
  }

  cuadro(S, evs, dt) {
    if (!this.s) return; this.t += dt; this._techo(); for (const e of evs) this.evento(e, S); this.fut?.cuadro(S, dt); if (this.pi && S.phase === 'play' && (this.pistaT -= dt) < 0) { this.pi.classList.add('sale'); const n = this.pi; this.pi = null; setTimeout(() => n.remove(), 500); }
    if (this.coop) this._coop(S); else this._marcador(S); this._jefe(S); this._orillas(S); this.cartas.cuadro(S, evs, dt);
  }
  /** Hasta dónde baja el marcador, para que los letreros de los jugadores no queden debajo. */
  _techo() { const k = `${innerWidth}|${innerHeight}|${this.t > .6}`; if (k === this.tk) return; this.tk = k; const R = [...this.r.querySelectorAll('.marcador>*,.share,.obj')].map((n) => n.getBoundingClientRect()).filter((r) => r.width); this.app.mundo.techo = R.length ? { y: Math.max(...R.map((r) => r.bottom)) + 5, x0: Math.min(...R.map((r) => r.left)), x1: Math.max(...R.map((r) => r.right)) } : null; }
  /** Celular parado: no cabe toda la arena, así que en las orillas se asoma la ficha de quien está fuera de cuadro. */
  _orillas(S) {
    if (S.objective?.type === 'tutorial') this._faro(S);
    const M = this.app.mundo, yo = this.s.solo && this.s.jug.filter((j) => j.local && j.kind !== 'bot').length === 1, si = yo && !this.fut && M.cam.aspect < 1 && (S.phase === 'play' || S.phase === 'countdown'), W = M.w, H = M.h;
    for (const j of this.s.jug) { const p = S.players[j.i]; let n = this.or.get(j.i); if (!si || !p?.alive || p.benched || j.local) { n?.classList.add('no'); continue; } const q = M.aPantalla(p.x, 1, p.z, _q), fuera = q.x < 4 || q.x > W - 4; if (!fuera) { n?.classList.add('no'); continue; } if (!n) { n = nodo(`<div class="orilla" data-l="${esc((j.nombre || '?')[0])}" style="--c:${this.eq ? EQUIPOS[j.team].css : j.color}"></div>`); this.r.appendChild(n); this.or.set(j.i, n); } if (!n.firstChild) { const f = this.r.querySelector(`.jg img[data-j="${j.i}"]`); if (f?.naturalWidth) { const im = new Image(); im.alt = ''; im.className = 'ya'; im.src = f.src; n.appendChild(im); } } /* la foto entra ya cargada: mientras, su color y su inicial */ const iz = q.x < W / 2; n.classList.remove('no'); n.classList.toggle('iz', iz); n.style.transform = `translate(${iz ? 0 : W}px,${Math.max(H * .2, Math.min(H * .74, q.y)).toFixed(1)}px)`; }
  }
  /** Práctica: si lo que pide Osote quedó fuera de cuadro, una flecha en la orilla dice para dónde. */
  _faro(S) {
    const M = this.app.mundo, W = M.w, H = M.h; let m = null, d = 1e9; if (S.phase === 'play') for (const q of [...S.props, ...S.cans, ...S.foes.filter((f) => f.alive)]) { if (q.hp === 0 && q.type === 'muneco') continue; const p = M.aPantalla(q.x, .8, q.z, _q), f = Math.max(-p.x, p.x - W); if (f < d) { d = f; m = { iz: p.x < W / 2, y: p.y }; } }
    if (!m || d < -14) { this.faro?.classList.add('no'); return; } if (!this.faro?.isConnected) { this.faro = nodo(`<div class="orilla" style="--c:#ccff00;color:#0b0b0d;display:grid;place-items:center">${ico('diana')}</div>`); this.r.appendChild(this.faro); }
    this.faro.classList.remove('no'); this.faro.classList.toggle('iz', m.iz); this.faro.style.transform = `translate(${m.iz ? 0 : W}px,${Math.max(H * .22, Math.min(H * .6, m.y)).toFixed(1)}px)`;
  }
  _pon(k, v, f) { if (this.cap[k] !== v) { this.cap[k] = v; f(v); } }
  _marcador(S) {
    let lid = -1, lm = 0; if (!this.eq) S.players.forEach((p, i) => { const v = this.modo === 'pinta' ? S.share[i] : this.modo === 'reta' ? p.streak : p.score; if (v > lm) { lm = v; lid = i; } else if (v === lm) lid = -1; });
    for (const g of this.jg) { if (g.dataset.t !== undefined) { const t = +g.dataset.t; this._num(g, `t${t}`, S.teamScore?.[t] ?? 0, ''); if (this.modo === 'equipos' || this.fut) this._pon(`c${t}`, S.points - (S.teamScore?.[t] ?? 0) === 1, (a) => g.classList.toggle('casi', a)); continue; } const i = +g.dataset.i, p = S.players[i]; if (!p) continue; const v = this.modo === 'pinta' ? Math.round(S.share[i] || 0) : this.modo === 'reta' ? p.streak : Math.floor(p.score); this._num(g, `s${i}`, v, this.modo === 'pinta' ? '%' : ''); this._pon(`c${i}`, this._falta(S, i) === 1, (a) => g.classList.toggle('casi', a)); this._pon(`v${i}`, p.alive || p.benched, (a) => g.classList.toggle('fuera', !a)); this._pon(`l${i}`, lid === i, (a) => { g.querySelector('.co')?.remove(); if (a) g.appendChild(nodo(`<div class="co">${ico('corona')}</div>`)); }); }
    if (this.fut) return; let r, sub = ''; if (this.modo === 'pinta') r = tiempo(S.timeLeft ?? 0); else if (this.modo === 'dorada') { const x = valeDorada(S.playT); r = tiempo(S.points - (this.eq ? Math.max(...S.teamScore) : lm)); sub = x > 1 ? `Vale ${x === 2 ? 'doble' : 'triple'}` : 'para ganar'; if (S.phase === 'play') this._pon('vale', x, (v) => { if (v > 1) this.avisa(v === 2 ? '¡Ahora vale doble!' : '¡Ahora vale triple!', 'Cada segundo con la dorada', '#ffc531', 1.8); }); } else if (this.modo === 'lata' && S.hot && S.hot.t < 4) { r = '¡Pásala!'; } else { sub = `Ronda ${S.round}`; r = this.modo === 'reta' ? 'Racha 3' : `A ${S.points}`; } const prisa = (this.modo === 'pinta' && S.timeLeft <= 10 && S.phase === 'play') || (this.modo === 'lata' && S.hot && S.hot.t < 4) || (this.modo === 'dorada' && valeDorada(S.playT) > 1); this._pon('rel', `${r}|${sub}|${prisa}`, () => { this.rel.innerHTML = `${sub ? `<small>${sub}</small>` : ''}${r}`; this.rel.classList.toggle('prisa', !!prisa); });
    if (this.shr.length) this.shr.forEach((n, i) => { const v = S.share[i] || 0; this._pon(`h${i}`, v, () => { n.style.flexGrow = v; }); });
  }
  _num(g, k, v, u) { this._pon(k, v, () => { const a = g.querySelector('.p'), an = +a.dataset.v || 0; a.textContent = v + u; a.dataset.v = v; g.querySelectorAll('.pip i').forEach((x, i) => x.classList.toggle('si', i < v)); if (v > an && !['pinta', 'dorada'].includes(this.modo)) { g.classList.remove('sube'); void g.offsetWidth; g.classList.add('sube'); } }); }
  _coop(S) {
    const o = S.objective, st = this.nivel; if (this.obj && o) {
      const N = NIVEL[st?.id]; let t = N?.meta || (this.modo === 'aguante' ? `Oleada ${S.wave?.n || 1}` : 'Práctica libre'), d = ''; if (o.type === 'tutorial') t = `Paso ${Math.min(o.total, (o.idx || 0) + 1)} de ${o.total}`; if (S.timeLeft != null) d = tiempo(S.timeLeft); else if (o.type === 'oleadas' || o.type === 'duelo' || o.type === 'blancos') d = `${o.have}/${o.need}`; else if (o.type === 'defensa' && S.wave) d = `Oleada ${Math.max(1, S.wave.n)}/${S.wave.total}`; else if (o.type === 'escolta') d = `${Math.floor(o.have)}%`; if (S.timeLeft != null && o.need > 0) d = `${o.have}/${o.need} · ${d}`; const val = S.props.find((p) => p.type === 'carrito' || p.type === 'tinta'); if (val) d += ` · Vida ${val.hp}`; const pr = S.timeLeft != null && S.timeLeft < 10;
      this._pon('ob', t, () => { this.obj.querySelector('b').textContent = t; }); this._pon('ov', o.need ? Math.min(1, o.have / o.need) : 0, (v) => { this.obj.querySelector('.barra i').style.setProperty('--v', v.toFixed(3)); }); this.obj.querySelector('.barra').classList.toggle('oculto', !o.need || o.type === 'tutorial' || o.type === 'jefe'); const x = o.extra, tx = x ? EXTRA[x.type]?.(x.value) : ''; let xv = ''; if (x && !['tiempo', 'intacto'].includes(x.type)) xv = ` (${x.have}/${x.value})`; else if (x?.type === 'tiempo') xv = ` · ${Math.max(0, x.value - x.have)}s`; this._pon('ox', `${d}|${tx}${xv}|${x?.done}|${pr}`, () => { this.obj.querySelector('.x').innerHTML = `${d ? `<b class="num" style="font-style:normal;font-size:1.35em;${pr ? 'color:#ff6a5a' : ''}">${d}</b>` : ''}${tx ? `${ico('sello')}<span>${tx}${xv}</span>` : ''}`; this.obj.querySelector('.x').classList.toggle('si', !!x?.done && x.type !== 'tiempo' && x.type !== 'intacto'); });
      if (this.hv && o.type === 'tutorial') this._pon('hv', `${o.have}/${o.need}`, (v) => { this.hv.textContent = v; });
    } else if (this.obj) this.obj.classList.add('oculto');
    if (!this.vm) this.vm = S.players.map(() => 0); S.players.forEach((p, i) => { const g = this.jg[i]; if (!g) return; const m = this.cap[`m${i}`] = Math.max(this.cap[`m${i}`] || 0, p.lives); this._pon(`vi${i}`, `${p.lives}/${m}`, () => { g.querySelector('.v').innerHTML = m ? Array.from({ length: m }, (_, k) => ico('puntada', k < p.lives ? 'si' : '')).join('') : `<span style="font-size:.9em;padding-right:.3em">${esc(this.s.jug[i].nombre)}</span>`; }); this._pon(`va${i}`, p.alive, (a) => g.classList.toggle('fuera', !a)); });
  }
  _jefe(S) { const B = S.boss; if (!B || B.hp <= 0 && !this.jefe) { if (this.jefe && !B) { this.jefe.remove(); this.jefe = null; } return; } if (!this.jefe || this.jefeId !== B.type) { this.jefe?.remove(); this.jefeId = B.type; this.jefe = nodo(`<div class="bjefe"><b>${JEFES[B.type]?.nombre || ''}</b><div class="bb">${'<i class="si"></i>'.repeat(B.maxHp)}</div></div>`); this.r.appendChild(this.jefe); this.cap.jh = -1; } this._pon('jh', B.hp, (h) => { this.jefe.querySelectorAll('.bb i').forEach((x, i) => x.classList.toggle('si', i < h)); if (h <= 0) { const n = this.jefe; setTimeout(() => { if (this.jefe === n && S.boss === B) { n.remove(); this.jefe = null; this.jefeId = null; } }, 1600); } }); }
}
export { MODOS };
