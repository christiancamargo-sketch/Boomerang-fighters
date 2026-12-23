// ─────────────────────────────────────────────────────────────
// CASCARITA en pantalla: marcador con reloj, el «¡GOOOL!» con quién lo metió, avisos de saque y de
// gol de oro, la flecha que dice por dónde anda el balón (celular) y cuánto falta para levantarte.
// La crea hud.js cuando el modo es Cascarita. Solo lee `state` y los eventos.
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
import { esc, nodo, tiempo } from './nucleo.js';
import { EQUIPOS } from '../datos/crew.js';

/** Cómo entró. */
export const COMO = { gorra: 'De gorrazo', zaz: 'De puro zaz', dash: 'De barrida', empujon: 'De empujón', cuerpo: 'De panza', jalon: 'Jalado con la gorra', cabra: 'Con ayuda de la cabra', prensa: 'Con ayuda de la prensa', drop: 'Le cayó el drop', brinco: 'De puro brinco' };
const NADIE = { cabra: 'la cabra', prensa: 'la prensa', drop: 'la caja del drop' };
export const PENA = ['Qué oso', 'Ni modo, pasa', 'Era para el otro lado', 'Con amigos así…', 'Le ganó la emoción'];
const _q = {};

export class FutUI {
  constructor(hud, S) { this.h = hud; this.app = hud.app; this.t = 0; this.cola = []; this.sacado = 0; hud.r.classList.add('fut'); const m = hud.r.querySelector('.marcador'); m.classList.add('mfut'); m.querySelectorAll('.jg').forEach((g, t) => g.appendChild(nodo(`<span class="eqn">${EQUIPOS[t].nombre.replace('Crew ', '')}</span>`))); this.fl = null; void S; }
  luego(s, fn) { this.cola.push({ t: this.t + s, fn }); }
  yo() { const l = this.h.s.jug.filter((j) => j.local && j.kind !== 'bot'); return l.length === 1 ? l[0] : null; }

  quita() { this.app.raiz.classList.remove('engol'); this.cola.length = 0; }

  /** Regresa true si ya atendió el evento (para que hud.js no lo repita). */
  evento(e, S) {
    const H = this.h, yo = this.yo();
    switch (e.e) {
      case 'countdown': if (e.n === 3) this._saque(S, yo); return false;
      case 'go': H.r.querySelectorAll('.letrero.arriba').forEach((q) => q.remove()); H._cuenta(S.teamScore[0] + S.teamScore[1] ? '¡Rueda!' : '¡Cascarita!', true); return true;
      case 'ko': return H.s.humanos.length > 0 && !H.s.jug.some((j) => j.local && j.kind !== 'bot' && (j.i === e.by || j.i === e.v)); // con tanto tumbado, solo se anuncian los tuyos
      case 'save': H.noticia(`<em style="--a:${H.col(e.i)}">${H.nom(e.i)}</em><span>la sacó de la raya</span>`); return true;
      case 'goal': this._gol(e, S, yo); return true;
      case 'golden': H.grita('¡Gol de oro!', 'Empatados: quien meta, gana', '#ffc531', 2.2); H.rel.classList.add('oro'); return true;
      case 'roundEnd': this._fin(e, S, yo); return true;
      default: return false;
    }
  }
  _saque(S, yo) {
    const a = S.teamScore[0] + S.teamScore[1]; if (!a && yo) { const d = yo.team ? '←' : '→'; this.h.avisa(yo.team ? `${d} Mete gol allá` : `Mete gol allá ${d}`, `Eres ${EQUIPOS[yo.team].nombre}`, EQUIPOS[yo.team].css, 2.4); return; }
    if (!a && this.h.s.jug.filter((j) => j.local && j.kind !== 'bot').length > 1) { const d = (t) => `<em style="--e:${EQUIPOS[t].css}">${t ? '← ' : ''}${EQUIPOS[t].nombre.replace('Crew ', '')} mete acá${t ? '' : ' →'}</em>`; this.h.avisa(`<span class="lados">${d(1)}${d(0)}</span>`, '', 'transparent', 2.6); return; } // en bola: a qué portería le toca a cada quien
    const f = [0, 1].filter((t) => S.points - S.teamScore[t] === 1); if (f.length === 2) this.h.avisa('¡El que meta, gana!', '', '#ffc531', 1.8); else if (f.length) this.h.avisa(`A ${EQUIPOS[f[0]].nombre} le falta uno`, '', EQUIPOS[f[0]].css, 1.6);
  }
  _gol(e, S, yo) {
    const H = this.h, J = H.s.jug, j = J[e.i], c = EQUIPOS[e.team].css, mio = j && yo && yo.i === e.i, n = j ? esc(j.nombre) : '', cara = j && H.r.querySelector(`.jg img[data-j="${j.i}"]`)?.src, largo = e.own ? '¡AUTOG@L!' : e.oro ? '¡GOL DE ORO!' : '¡GO@OL!';
    const quien = e.own ? (mio ? 'Tuyo' : `De ${n}`) : j ? (mio ? '¡Lo metiste tú!' : `De ${n}`) : `De ${NADIE[e.con] || 'nadie'}`; const pase = e.asist >= 0 && J[e.asist] ? (yo && yo.i === e.asist ? ' · pase tuyo' : ` · pase de ${esc(J[e.asist].nombre)}`) : '', sub = e.own ? PENA[(S.tick + e.i) % PENA.length] : `${j ? COMO[e.con] || 'Como pudo' : 'Se metió solito'}${pase}`;
    let k = 0; const letras = [...largo].map((l) => `<i style="--k:${k++}"${l === ' ' ? ' class="es"' : ''}>${l === '@' ? `<b>${ico('balon')}</b>` : l === ' ' ? '&nbsp;' : l}</i>`).join('');
    this.g?.remove(); const g = this.g = nodo(`<div class="gol${e.own ? ' own' : ''}${e.oro ? ' oro' : ''}" style="--c:${e.oro ? '#ffc531' : c};--e:${c}"><div class="gol-b"></div><div class="gol-l n${largo.length}">${letras}</div><div class="gol-q">${cara ? `<span class="gol-f"><img class="ya" src="${cara}" alt=""></span>` : ''}<div><b>${quien}</b><span>${sub}</span></div><div class="gol-m">${[0, 1].map((t) => `<em style="--e:${EQUIPOS[t].css}" class="${t === e.team ? 'si' : ''}">${e.score[t]}</em>`).join('<i>a</i>')}</div></div></div>`);
    H.r.appendChild(g); this.app.raiz.classList.add('engol'); this.luego(e.fin ? 1.95 : 2.55, () => { g.classList.add('sale'); if (!e.fin) this.app.raiz.classList.remove('engol'); /* si ya se acabó, el marcador no vuelve: tapa el festejo */ this.luego(.3, () => g.remove()); });
  }
  _fin(e, S, yo) {
    const g = e.reason === 'puntos' || e.reason === 'oro', T = EQUIPOS[e.team], m = S.teamScore, sub = `${Math.max(...m)} a ${Math.min(...m)}`, mia = yo && yo.team === e.team, dice = () => this.h.grita(mia ? '¡Ganaron!' : T.nombre, e.reason === 'lado' ? 'Se quedó el balón del otro lado' : `${mia ? T.nombre : 'Gana la cascarita'} · ${sub}`, T.css, 2.4, 'abajo');
    if (g) this.luego(2.05, dice); else { this.h.grita(e.reason === 'lado' ? '¡Ya es tarde!' : '¡Tiempo!', '', '#f6f4ee', .9); this.luego(1, dice); }
  }

  cuadro(S, dt) {
    this.t += dt; for (let i = this.cola.length - 1; i >= 0; i--) if (this.cola[i].t <= this.t) this.cola.splice(i, 1)[0].fn();
    const b = S.ball; if (!b) return; const oro = b.oro, prisa = !oro && S.timeLeft <= 10 && S.phase === 'play', r = oro ? '¡Oro!' : tiempo(S.timeLeft), sub = oro ? 'Quien meta, gana' : `A ${S.points} goles`;
    this.h._pon('rel', `${r}|${sub}|${prisa}`, () => { this.h.rel.innerHTML = `<small>${sub}</small>${r}`; this.h.rel.classList.toggle('prisa', prisa); }); this._flecha(S, b); this._cae(S);
  }
  /** El balón salió de cuadro: ficha en la orilla con la punta hacia donde anda. */
  _flecha(S, b) {
    const M = this.app.mundo, W = M.w, H = M.h, si = (S.phase === 'play' || S.phase === 'countdown') && b.st !== 'cae'; let q = null; if (si) { M.aPantalla(b.x, .8 + Math.min(1, b.y), b.z, _q); const m = 6, arr = H * .1; if (_q.x < m || _q.x > W - m || _q.y < arr || _q.y > H - m) q = _q; }
    if (!q) { if (this.fl) this.fl.classList.add('no'); return; } if (!this.fl) { this.fl = nodo(`<div class="futfl"><u></u>${ico('balon')}</div>`); this.h.r.appendChild(this.fl); }
    const r = Math.max(24, this.fl.offsetWidth / 2 + 6), x = Math.max(r, Math.min(W - r, q.x)), y = Math.max(H * .17, Math.min(H * .72, q.y)), a = Math.atan2(q.y - y, q.x - x || 1e-3); this.fl.classList.remove('no'); this.fl.style.setProperty('--c', b.by >= 0 && this.h.s.jug[b.by] ? EQUIPOS[this.h.s.jug[b.by].team].css : '#f6f4ee'); this.fl.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; this.fl.firstChild.style.transform = `rotate(${a.toFixed(3)}rad)`;
  }
  /** Te tumbaron: cuánto falta para que te levantes. */
  _cae(S) { const yo = this.yo(), p = yo && S.players[yo.i], n = p && !p.alive && S.phase === 'play' ? Math.ceil(p.respawnT) : 0; if (n === this.sacado) return; this.sacado = n; if (!n) { this.ca?.remove(); this.ca = null; return; } if (!this.ca) { this.ca = nodo('<div class="futca"><span>Te levantas en</span><b></b></div>'); this.h.r.appendChild(this.ca); } this.ca.lastChild.textContent = n; }
}
