// ─────────────────────────────────────────────────────────────
// HUD: marcador, reloj, objetivo, jefe, cuenta regresiva, letreros de KO, tutorial y pistas.
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
import { esc, nodo, tiempo } from './nucleo.js';
import { CAUSA, MODOS, LATA } from '../datos/textos.js';
import { NIVEL, TUTORIAL, EXTRA, JEFES } from '../historia/historia.js';
import { EQUIPOS, PERSONAJE } from '../datos/crew.js';
import { TECLAS } from '../app/entrada.js';
const BUENAS = new Set(['deRegreso', 'deBanda', 'teLaRegreso', 'vacio', 'zap', 'tiraje', 'mordida', 'embestida', 'prensa', 'trituradora', 'drop', 'lata']);

export class Hud {
  constructor(raiz, app) { this.r = raiz; this.app = app; this.s = null; }
  monta(ses, { nivel } = {}) {
    this.quita(); this.s = ses; this.nivel = nivel; const S = ses.S, J = ses.jug, modo = ses.o.cfg.mode, coop = !!(nivel || modo === 'aguante' || modo === 'practica'); this.modo = modo; this.coop = coop; this.prev = J.map(() => 0); this.r.className = J.length > 5 ? 'muchos' : ''; this.t = 0; this.cap = {}; this.ultReloj = '';
    this.eq = modo === 'equipos' || (S?.teamScore?.length === 2); const pip = (n) => (n > 0 && n <= 10 ? `<div class="pip">${'<i></i>'.repeat(n)}</div>` : ''), pts = S?.points || ses.o.cfg.points || 0, foto = (j) => `<div class="f" style="--c:${j.color}"><img data-r="crew:${j.char}" alt=""></div>`;
    let h = ''; if (coop) h += `<div class="obj"><b></b><div class="barra"><i></i></div><div class="x"></div></div><div class="vidas">${J.map((j) => `<div class="jg" data-i="${j.i}" style="--c:${j.color}">${foto(j)}<div class="v"></div></div>`).join('')}</div>`;
    else if (this.eq) { const T = (t) => `<div class="jg" data-t="${t}" style="--c:${EQUIPOS[t].css}">${J.filter((j) => j.team === t).slice(0, 4).map(foto).join('')}<div class="d"><div class="p">0</div>${pip(pts)}</div></div>`; h += `<div class="marcador">${T(0)}<div class="reloj"></div>${T(1)}</div>`; } else { const c = Math.ceil(J.length / 2), F = (j) => `<div class="jg${j.local && ses.solo ? ' yo' : ''}" data-i="${j.i}" style="--c:${j.color}">${foto(j)}<div class="d"><div class="p">0</div>${['pinta', 'dorada', 'reta'].includes(modo) ? '' : pip(pts)}${modo === 'reta' ? pip(3) : ''}</div></div>`; h += `<div class="marcador">${J.slice(0, c).map(F).join('')}<div class="reloj"></div>${J.slice(c).map(F).join('')}</div>`; if (modo === 'pinta') h += `<div class="share">${J.map((j) => `<i style="background:${j.color}"></i>`).join('')}</div>`; }
    h += `<div class="feed"></div><button class="red bpausa" aria-label="Pausa">${ico('pausa')}</button>`; this.r.innerHTML = h; this.app.ui._imgs(this.r); const q = (s) => this.r.querySelector(s); this.r.querySelector('.bpausa').addEventListener('click', () => this.app.pausar()); this.feed = q('.feed'); this.rel = q('.reloj'); this.obj = q('.obj'); this.shr = [...this.r.querySelectorAll('.share i')]; this.jg = [...this.r.querySelectorAll('.jg')]; this.pistas(ses);
    // recorte de personajes sin cambiar la ropa de quien juega
    this.jg.forEach((g) => { const i = g.dataset.i; if (i === undefined) return; const j = J[i], im = g.querySelector('img'); this.app.retratos.pon(im, () => this.app.retratos.crew(j.char, { playera: PERSONAJE[j.char].playera, gorra: PERSONAJE[j.char].gorra, ...j.look })); });
  }
  teclas() { const u = this.app.entrada.ultimo; if (u === 'mando') return { mover: ['Palanca'], lanzar: ['X', 'RT'], dash: ['A'], golpe: ['B'] }; if (u === 'tactil') return { mover: ['Palanca izquierda'], lanzar: ['LANZA'], dash: ['DASH'], golpe: ['GOLPE'] }; const A = TECLAS.t1.ayuda; return { mover: [A.mover, '←↑↓→'], lanzar: ['Clic', A.lanzar], dash: [A.dash], golpe: ['Clic der.', A.golpe] }; }
  pistas(ses) { if (!ses.humanos.length || this.app.entrada.ultimo === 'tactil' || this.nivel?.type === 'tutorial') return; if ((this.app.G.d.stats.partidas || 0) > 4 && ses.solo) return; const k = this.teclas(), K = (l) => l.map((x) => `<kbd>${x}</kbd>`).join(''); const n = nodo(`<div class="pista"><span>${K(k.mover)} Mover</span><span>${K(k.lanzar)} Lanzar</span><span>${K(k.golpe)} Golpe</span><span>${K(k.dash)} Dash</span></div>`); this.r.appendChild(n); this.pistaT = 9; this.pi = n; }
  oculta(si) { this.r.classList.toggle('no', si); }
  quita() { this.r.innerHTML = ''; this.r.className = ''; this.s = null; this.tut = null; this.pi = null; this.jefe = null; this.jefeId = null; this.let = null; this.hv = null; }

  grita(txt, sub = '', color = '', dur = 1.5) { if (this.let) this.let.remove(); const n = this.let = nodo(`<div class="letrero"><div class="g"${color ? ` style="--c:${color}"` : ''}>${txt}</div>${sub ? `<div class="s">${sub}</div>` : ''}</div>`); this.r.appendChild(n); clearTimeout(this.letT); this.letT = setTimeout(() => { n.classList.add('sale'); setTimeout(() => n.remove(), 220); }, dur * 1000); }
  noticia(html) { const n = nodo(`<div>${html}</div>`); this.feed.appendChild(n); while (this.feed.children.length > 4) this.feed.firstChild.remove(); setTimeout(() => { n.classList.add('sale'); setTimeout(() => n.remove(), 260); }, 3400); }
  nom(i) { const j = this.s.jug[i]; return j ? esc(j.nombre) : ''; }
  col(i) { return this.s.jug[i]?.color || '#c9c5ba'; }

  evento(e, S) {
    const J = this.s.jug, loc = (i) => J[i]?.local && J[i].kind !== 'bot';
    switch (e.e) {
      case 'countdown': this._cuenta(e.n); break;
      case 'go': this._cuenta('¡Gorrazo!', true); break;
      case 'ko': { const c = CAUSA[e.cause] || CAUSA.gorrazo; if (!this.coop) { const a = e.by >= 0 && e.by !== e.v; this.noticia(a ? `<em style="--a:${this.col(e.by)}">${this.nom(e.by)}</em><span>${c.replace(/[¡!]/g, '').toLowerCase()}</span><em style="--b:${this.col(e.v)}">${this.nom(e.v)}</em>` : `<em style="--a:${this.col(e.v)}">${this.nom(e.v)}</em><span>${c.replace(/[¡!]/g, '').toLowerCase()}</span>`); if (a && loc(e.by) && BUENAS.has(e.cause) && this.s.solo) this.grita(c, '', this.col(e.by), .9); } break; }
      case 'shieldBreak': if (loc(e.v) && this.s.solo) this.grita('¡Aguantó el parche!', '', '#ffc531', .8); break;
      case 'canTake': if (loc(e.i) && this.s.solo) this.noticia(`<em style="--a:#ccff00">${LATA[e.type]?.n}</em><span>${LATA[e.type]?.d}</span>`); break;
      case 'sudden': if (e.st === 1) this.grita('¡Muerte súbita!', 'Se cierran las cortinas', '#ff4b3e', 1.6); break;
      case 'goldTake': this.grita(`${this.nom(e.i)}`, 'trae la dorada', '#ffc531', 1.1); break;
      case 'hotPass': if (loc(e.to) && this.s.solo) this.grita('¡La traes tú!', 'Pásala de un gorrazo', '#ff4b3e', 1.2); break;
      case 'retaNext': this.noticia(`<em style="--a:${this.col(e.in)}">${this.nom(e.in)}</em><span>entra a la reta</span>`); break;
      case 'roundEnd': if (!this.coop) { if (e.reason === 'dobleKo') this.grita('¡Empate!', 'Nadie quedó en pie', '#f6f4ee', 2); else if (e.winner < 0) this.grita('¡Tiempo!', 'Esta ronda no es de nadie', '#f6f4ee', 2); else if (this.eq) this.grita(EQUIPOS[e.team].nombre, S.result || S.teamScore?.[e.team] >= S.points ? '¡Gana la partida!' : 'gana la ronda', EQUIPOS[e.team].css, 2.2); else { const fin = ['pinta', 'dorada'].includes(this.modo) || S.players[e.winner].score >= (this.modo === 'reta' ? 99 : S.points) || (this.modo === 'reta' && S.players[e.winner].streak >= 3); this.grita(this.nom(e.winner), fin ? '¡Gana la partida!' : 'gana la ronda', this.col(e.winner), 2.2); } } break;
      case 'stage': this.grita(e.ok ? '¡Nivel completo!' : { tiempo: '¡Se acabó el tiempo!', objeto: '¡Se perdió!', sinPuntadas: '¡Sin puntadas!' }[e.reason] || '¡Casi!', e.ok ? '' : 'Va de nuevo', e.ok ? '#ccff00' : '#ff4b3e', 2.2); break;
      case 'wave': if (e.total !== 1) this.grita(e.total ? `Oleada ${e.n} de ${e.total}` : `Oleada ${e.n}`, e.total && e.n === e.total ? '¡La última!' : !e.total && e.n % 5 === 0 ? '¡Viene un jefe!' : '', '#f6f4ee', 1.1); break;
      case 'combo': this.grita('¡Doble!', '', '#ccff00', .8); break;
      case 'propNo': if (this.t - (this.noT || -9) > 2) { this.noT = this.t; this.grita(e.solo === 'banda' ? 'Esa va de rebote' : e.solo === 'zaz' ? 'Esa va de cerca' : 'Aviéntalo al hueco', '', '#f6f4ee', 1.2); } break;
      case 'steal': this.grita('¡Te robó la gorra!', 'Esquiva hasta recuperarla', '#ff4b3e', 1.4); break;
      case 'bossPhase': this.grita(e.phase >= 3 ? '¡Ya casi!' : '¡Se enojó!', '', '#ff4b3e', 1.1); break;
      case 'bossHit': if (this.jefe) { this.jefe.classList.remove('dano'); void this.jefe.offsetWidth; if (!e.block) this.jefe.classList.add('dano'); } break;
      case 'bossKo': this.grita('¡Listo!', JEFES[e.type]?.nombre || '', '#ccff00', 2); break;
      case 'objective': if (e.type === 'tutorial') this._tutorial(e, S); else if (e.type === 'infinito') this.grita(`Oleada ${e.have} limpia`, '', '#ccff00', 1.2); break;
      case 'oops': if (this.modo === 'historia') this.grita('¡Uy!', 'Aquí no pasa nada. Otra vez.', '#f6f4ee', .9); break;
      default:
    }
  }
  _cuenta(n, ya) { this.cc?.remove(); const c = this.cc = nodo(`<div class="cuentac ${ya ? 'ya' : 'va'}">${n}</div>`); this.r.appendChild(c); setTimeout(() => c.remove(), 900); }
  _tutorial(e, S) {
    if (e.ok) { this.tut?.classList.add('bien'); return; } const T = TUTORIAL[e.step]; if (!T) return; const k = this.teclas(), m = /\{(\w+)\}/.exec(T.ayuda)?.[1]; this.tut?.remove(); const n = this.tut = nodo(`<div class="tuto"><img data-r="crew:osote:feliz" alt=""><div><b>${T.t}</b><p>${T.d}</p><div class="tk">${(k[m] || []).map((x) => `<kbd>${x}</kbd>`).join('')}</div></div><div class="hv"></div></div>`); this.r.appendChild(n); this.app.ui._imgs(n); this.app.audio.babble('osote', T.t); this.hv = n.querySelector('.hv'); this._hvU = '';
  }

  cuadro(S, evs, dt) {
    if (!this.s) return; this.t += dt; for (const e of evs) this.evento(e, S); if (this.pi && S.phase === 'play' && (this.pistaT -= dt) < 0) { this.pi.classList.add('sale'); const n = this.pi; this.pi = null; setTimeout(() => n.remove(), 500); }
    if (this.coop) this._coop(S); else this._marcador(S); this._jefe(S);
  }
  _pon(k, v, f) { if (this.cap[k] !== v) { this.cap[k] = v; f(v); } }
  _marcador(S) {
    let lid = -1, lm = 0; if (!this.eq) S.players.forEach((p, i) => { const v = this.modo === 'pinta' ? S.share[i] : this.modo === 'reta' ? p.streak : p.score; if (v > lm) { lm = v; lid = i; } else if (v === lm) lid = -1; });
    for (const g of this.jg) { if (g.dataset.t !== undefined) { const t = +g.dataset.t; this._num(g, `t${t}`, S.teamScore?.[t] ?? 0, ''); continue; } const i = +g.dataset.i, p = S.players[i]; if (!p) continue; const v = this.modo === 'pinta' ? Math.round(S.share[i] || 0) : this.modo === 'reta' ? p.streak : Math.floor(p.score); this._num(g, `s${i}`, v, this.modo === 'pinta' ? '%' : ''); this._pon(`v${i}`, p.alive || p.benched, (a) => g.classList.toggle('fuera', !a)); this._pon(`l${i}`, lid === i, (a) => { g.querySelector('.co')?.remove(); if (a) g.appendChild(nodo(`<div class="co">${ico('corona')}</div>`)); }); }
    let r, sub = ''; if (this.modo === 'pinta') r = tiempo(S.timeLeft ?? 0); else if (this.modo === 'dorada') { r = tiempo(S.points - lm); sub = 'para ganar'; if (this.eq) r = tiempo(S.points - Math.max(...S.teamScore)); } else if (this.modo === 'lata' && S.hot) { r = '¡Pásala!'; } else { r = `${S.round}`; sub = 'Ronda'; } const prisa = (this.modo === 'pinta' && S.timeLeft <= 10 && S.phase === 'play') || (this.modo === 'lata' && S.hot && S.hot.t < 4); this._pon('rel', `${r}|${sub}|${prisa}`, () => { this.rel.innerHTML = `${sub ? `<small>${sub}</small>` : ''}${r}`; this.rel.classList.toggle('prisa', !!prisa); });
    if (this.shr.length) this.shr.forEach((n, i) => { const v = S.share[i] || 0; this._pon(`h${i}`, v, () => { n.style.flexGrow = v; }); });
  }
  _num(g, k, v, u) { this._pon(k, v, () => { const a = g.querySelector('.p'), an = +a.dataset.v || 0; a.textContent = v + u; a.dataset.v = v; g.querySelectorAll('.pip i').forEach((x, i) => x.classList.toggle('si', i < v)); if (v > an && !['pinta', 'dorada'].includes(this.modo)) { g.classList.remove('sube'); void g.offsetWidth; g.classList.add('sube'); } }); }
  _coop(S) {
    const o = S.objective, st = this.nivel; if (this.obj && o) {
      const N = NIVEL[st?.id]; let t = N?.meta || (this.modo === 'aguante' ? `Oleada ${S.wave?.n || 1}` : 'Práctica libre'), d = ''; if (S.timeLeft != null) d = tiempo(S.timeLeft); else if (o.type === 'oleadas' || o.type === 'duelo' || o.type === 'blancos') d = `${o.have}/${o.need}`; else if (o.type === 'defensa' && S.wave) d = `Oleada ${Math.max(1, S.wave.n)}/${S.wave.total}`; else if (o.type === 'escolta') d = `${Math.floor(o.have)}%`; if (S.timeLeft != null && o.need > 0) d = `${o.have}/${o.need} · ${d}`; const val = S.props.find((p) => p.type === 'carrito' || p.type === 'tinta'); if (val) d += ` · Vida ${val.hp}`; const pr = S.timeLeft != null && S.timeLeft < 10;
      this._pon('ob', t, () => { this.obj.querySelector('b').textContent = t; }); this._pon('ov', o.need ? Math.min(1, o.have / o.need) : 0, (v) => { this.obj.querySelector('.barra i').style.setProperty('--v', v.toFixed(3)); }); this.obj.querySelector('.barra').classList.toggle('oculto', !o.need || o.type === 'tutorial' || o.type === 'jefe'); const x = o.extra, tx = x ? EXTRA[x.type]?.(x.value) : ''; let xv = ''; if (x && !['tiempo', 'intacto'].includes(x.type)) xv = ` (${x.have}/${x.value})`; else if (x?.type === 'tiempo') xv = ` · ${Math.max(0, x.value - x.have)}s`; this._pon('ox', `${d}|${tx}${xv}|${x?.done}|${pr}`, () => { this.obj.querySelector('.x').innerHTML = `${d ? `<b class="num" style="font-style:normal;font-size:1.35em;${pr ? 'color:#ff6a5a' : ''}">${d}</b>` : ''}${tx ? `${ico('sello')}<span>${tx}${xv}</span>` : ''}`; this.obj.querySelector('.x').classList.toggle('si', !!x?.done && x.type !== 'tiempo' && x.type !== 'intacto'); });
      if (this.hv && o.type === 'tutorial') this._pon('hv', `${o.have}/${o.need}`, (v) => { this.hv.textContent = v; });
    } else if (this.obj) this.obj.classList.add('oculto');
    if (!this.vm) this.vm = S.players.map(() => 0); S.players.forEach((p, i) => { const g = this.jg[i]; if (!g) return; const m = this.cap[`m${i}`] = Math.max(this.cap[`m${i}`] || 0, p.lives); this._pon(`vi${i}`, `${p.lives}/${m}`, () => { g.querySelector('.v').innerHTML = m ? Array.from({ length: m }, (_, k) => ico('puntada', k < p.lives ? 'si' : '')).join('') : `<span style="font-size:.9em;padding-right:.3em">${esc(this.s.jug[i].nombre)}</span>`; }); this._pon(`va${i}`, p.alive, (a) => g.classList.toggle('fuera', !a)); });
  }
  _jefe(S) { const B = S.boss; if (!B || B.hp <= 0 && !this.jefe) { if (this.jefe && !B) { this.jefe.remove(); this.jefe = null; } return; } if (!this.jefe || this.jefeId !== B.type) { this.jefe?.remove(); this.jefeId = B.type; this.jefe = nodo(`<div class="bjefe"><b>${JEFES[B.type]?.nombre || ''}</b><div class="bb">${'<i class="si"></i>'.repeat(B.maxHp)}</div></div>`); this.r.appendChild(this.jefe); this.cap.jh = -1; } this._pon('jh', B.hp, (h) => { this.jefe.querySelectorAll('.bb i').forEach((x, i) => x.classList.toggle('si', i < h)); if (h <= 0) { const n = this.jefe; setTimeout(() => { if (this.jefe === n && S.boss === B) { n.remove(); this.jefe = null; this.jefeId = null; } }, 1600); } }); }
}
export { MODOS };
