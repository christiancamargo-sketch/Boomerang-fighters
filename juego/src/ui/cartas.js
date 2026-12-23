// ─────────────────────────────────────────────────────────────
// CARTAS LOCAS en pantalla: las tres cartas que caen, se voltean y se escogen; la que se estampa;
// la ficha chica que recuerda cuál está puesta; y las ayudas de quien está en la banqueta.
// Solo enseña `state.carta` y `state.banqueta`: la elección viaja como cualquier otro botón.
// ─────────────────────────────────────────────────────────────
import { esc, nodo, tecla } from './nucleo.js';
import { CARTA, CARTA_N, dibujoCarta } from '../datos/cartas.js';
import { CARTAS_T } from '../sim/cartas.js';
import { PERSONAJE, EQUIPOS } from '../datos/crew.js';
import { TECLAS } from '../app/entrada.js';

const SPLAT = (() => { let d = ''; const n = 22; for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? 62 + (i * 13) % 9 : 84 + (i * 29) % 34, x = (120 + Math.cos(a) * r).toFixed(1), y = (120 + Math.sin(a) * r).toFixed(1), b = a - Math.PI / n / 2, q = i % 2 ? 76 : 70; d += i ? `Q${(120 + Math.cos(b) * q).toFixed(1)} ${(120 + Math.sin(b) * q).toFixed(1)} ${x} ${y}` : `M${x} ${y}`; } const g = [[22, 60, 9], [214, 44, 7], [228, 150, 11], [40, 206, 8], [186, 226, 6], [10, 132, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join(''); return `<svg class="cl-tinta" viewBox="0 0 240 240" aria-hidden="true"><path d="${d}z"/>${g}</svg>`; })();

export class CartasUI {
  constructor(app, hud) { this.app = app; this.hud = hud; this.r = nodo('<div id="cartas"></div>'); app.raiz.insertBefore(this.r, app.raiz.querySelector('#ui')); this.mesa = null; this.ficha = null; this.banca = null; }
  quita() { this.yaBanca = this.yaParche = false; this.fase = ''; this.r.innerHTML = ''; this.mesa = this.ficha = this.banca = this.fid = null; this.k = {}; clearTimeout(this.ft); this.r.classList.remove('no'); this.tac().classList.remove('banca', 'carga', 'carta'); }
  tac() { return this.app.raiz.querySelector('#tactil'); }
  _dev(j) { return j?.local && j.kind !== 'bot' ? j.dev : null; }

  cuadro(S, evs) {
    const c = S.carta, viva = S.phase === 'carta' && c; for (const e of evs) if (e.e === 'banqueta' && this._dev(this.hud.s.jug[e.i]) && (this.hud.s.solo || !this.yaBanca)) { this.yaBanca = true; /* entre varios se explica una vez por partida: luego tapaba la pelea a cada caída */ this.hud.grita(this.hud.s.solo ? '¡A la banqueta!' : `${this.hud.nom(e.i)}, ¡a la banqueta!`, 'Avienta globos desde la orilla', '#ccff00', 1.9, `arriba${S.banqueta?.find((b) => b.i === e.i)?.z < 0 ? ' baja' : ''}`); } /* si caíste en la orilla del fondo, el letrero se va para abajo: arriba te tapaba a ti */
    if (S.phase === 'countdown' && this.fase !== 'countdown') this._parche(S); this.fase = S.phase;
    if (viva && !this.mesa) this._abre(S, c); if (this.mesa && !viva) this._cierra(); if (this.mesa) this._mesa(S, c, evs); this._ficha(S, c); this._banca(S);
  }

  /** Quien sale con ayuda (va muy atrás, o su equipo es más chico): se dice por qué una vez por partida y siempre se le ve el letrero. */
  _parche(S) {
    if (S.objective) return; const L = S.players.filter((p) => p.shield && p.alive); if (!L.length || L.length === S.players.length) return; const H = this.hud;
    for (const p of L) this.app.mundo.fx.texto('¡CON PARCHE!', p.x, .15, p.z + 1.5, { color: '#ffb84a', tam: .6, vida: 1.6 });
    if (this.yaParche || H.let?.isConnected) return; /* «a fulano le falta uno» importa más: ya se dirá en otra ronda */ this.yaParche = true; const yo = H.s.solo && this._dev(H.s.jug[L[0].i]);
    if (H.eq) H.avisa('Parche para los que son menos', 'Aguantan un gorrazo', '#ffb84a', 1.9); else if (yo) H.avisa('¡Sales con parche!', 'Vas muy atrás: aguantas un gorrazo', '#ffb84a', 1.9); else H.avisa(`${H.nom(L[0].i)} sale con parche`, 'Va muy atrás: aguanta un gorrazo', '#ffb84a', 1.9);
  }

  // ── Escoger ──
  _abre(S, c) {
    const J = this.hud.s.jug, j = J[c.quien], dev = this._dev(j), solo = this.hud.s.solo, eq = this.hud.eq, col = eq ? EQUIPOS[j.team].css : j.color; this.hud.let?.remove(); this.hud.let = null;
    const tit = dev && solo ? '¡Te toca escoger!' : `${esc(j.nombre)} escoge`, sub = 'Le cambia la siguiente ronda a todos';
    const ayuda = this._ayuda(j);
    const carta = (id, i) => { const C = CARTA[id], n = CARTA_N.indexOf(id) + 1; return `<button class="cl-c" data-i="${i}" data-id="${id}" style="--c:${C.c};--i:${i};--g:${(i - 1) * 3.5}deg" ${dev ? '' : 'tabindex="-1"'} aria-label="${C.n}. ${C.d}"><span class="cl-g"><span class="cl-f"><span class="cl-arte">${dibujoCarta(id)}</span><i class="cl-num">${String(n).padStart(2, '0')}<small>/${CARTA_N.length}</small></i><span class="cl-tx"><b>${C.n}</b><small>${C.d}</small></span><span class="cl-pie"><i>INKCAP</i><i>Carta loca</i></span></span><span class="cl-r"><span>${this.app.logo}</span></span></span></button>`; };
    const n = this.mesa = nodo(`<div class="cl ${dev ? 'mia' : ''}" style="--pj:${col}"><div class="cl-fondo"></div><div class="cl-banda"></div><div class="cl-cab"><span class="cl-foto"><img alt=""></span><span class="cl-tit"><b>${tit}</b><small>${sub}</small></span></div><div class="cl-mesa">${SPLAT}${c.ops.map(carta).join('')}</div><div class="cl-baja"><p class="cl-dice"><b></b><span></span></p><div class="cl-fila"><div class="cl-reloj"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="18"/><circle class="a" cx="22" cy="22" r="18" pathLength="100"/></svg><b>5</b></div><div class="cl-ay">${ayuda}</div></div></div></div>`);
    this.r.appendChild(n); const im = n.querySelector('.cl-foto img'), look = { playera: PERSONAJE[j.char].playera, gorra: PERSONAJE[j.char].gorra, ...j.look }; this.app.retratos.pon(im, () => this.app.retratos.crew(j.char, look, 'feliz'));
    this.cs = [...n.querySelectorAll('.cl-c')]; this.num = n.querySelector('.cl-reloj b'); this.arco = n.querySelector('.cl-reloj .a'); this.dice = n.querySelector('.cl-dice'); this.k = { seg: 5 }; this.est = false; this.tac().classList.toggle('carta', !!dev);
    for (const b of this.cs) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (dev && !this.est) this.hud.s.toqueCarta = { i: c.quien, k: +b.dataset.i, hasta: performance.now() + 160 }; });
    void n.offsetWidth; requestAnimationFrame(() => n.classList.add('ve'));
  }
  /** Las teclas de abajo, según con qué juega; se rehace si cambia de mando con las cartas en la mesa. */
  _ayuda(j) {
    const dev = this._dev(j), solo = this.hud.s.solo, tactil = this.app.entrada.ultimo === 'tactil', mano = j.kind !== 'bot' && !j.local;
    const K = dev === 'tactil' || (tactil && dev) ? null : dev?.[0] === 'm' || (dev === 't1' && solo && this.app.entrada.ultimo === 'mando') ? ['Palanca', 'X'] : dev === 't2' ? ['← →', TECLAS.t2.ayuda.lanzar] : dev ? [solo ? '← →' : 'A D', TECLAS.t1.ayuda.lanzar] : 0;
    return K ? `<span>${tecla(K[0])} Cambiar</span><span>${tecla(K[1])} ¡Esta!</span>` : K === null ? '<span>Toca la carta que quieras</span>' : mano ? '<span>Está escogiendo desde su celular</span>' : '<span>A ver con qué sale…</span>';
  }
  cambia() { const c = this.hud.s?.S.carta; if (this.mesa && c && !this.est) this.mesa.querySelector('.cl-ay').innerHTML = this._ayuda(this.hud.s.jug[c.quien]); }
  _mesa(S, c, evs) {
    const n = this.mesa; if (!c.id) {
      const libre = S.phaseT <= CARTAS_T.tiempo, t = Math.min(CARTAS_T.tiempo, S.phaseT), s = Math.max(1, Math.ceil(t)); if (this.k.sel !== c.sel || this.k.libre !== libre) { this.k.sel = c.sel; this.k.libre = libre; this.cs.forEach((b, i) => { b.classList.toggle('sel', libre && i === c.sel); b.classList.toggle('no', libre && i !== c.sel); }); const C = CARTA[c.ops[c.sel]]; this.dice.style.setProperty('--c', C.c); this.dice.firstChild.textContent = C.n; this.dice.lastChild.textContent = C.d; this.dice.classList.toggle('ve', libre); }
      if (s !== this.k.seg) { this.k.seg = s; this.num.textContent = s; n.classList.toggle('prisa', s <= 2); if (s <= 3) this.app.snd('ui_tab', { rate: 1 + (3 - s) * .12, vol: .7 }); } this.arco.style.strokeDashoffset = 100 - t / CARTAS_T.tiempo * 100; return;
    }
    if (this.est) return; this.est = true; const e = evs.find((x) => x.e === 'cartaElige'), i = c.ops.indexOf(c.id), C = CARTA[c.id]; n.style.setProperty('--c', C.c); n.classList.add('listo'); this.cs.forEach((b, k) => { b.classList.remove('sel', 'no'); b.style.setProperty('--dx', 1 - i); b.classList.add(k === i ? 'va' : 'fuera'); });
    const T = n.querySelector('.cl-tit'); T.firstChild.textContent = e?.azar ? '¡Al azar!' : '¡Va para todos!'; T.lastChild.textContent = e?.azar ? 'Se acabó el tiempo' : this.hud.s.solo && this._dev(this.hud.s.jug[c.quien]) ? 'Tú la escogiste' : `La escogió ${this.hud.s.jug[c.quien].nombre}`;
  }
  _cierra() { const n = this.mesa; this.mesa = null; this.tac().classList.remove('carta'); n.classList.add('sale'); setTimeout(() => n.remove(), 260); }

  // ── La que está puesta ──
  _ficha(S, c) {
    const id = c?.id && S.phase !== 'carta' && S.phase !== 'matchEnd' ? c.id : null; if (id === (this.fid || null)) return; this.fid = id; this.ficha?.remove(); this.ficha = null; clearTimeout(this.ft); if (!id) return;
    const C = CARTA[id], n = this.ficha = nodo(`<div class="cl-ficha largo${this.app.entrada.ultimo === 'tactil' ? '' : ' suelo'}" style="--c:${C.c}"><span class="cl-arte">${dibujoCarta(id)}</span><span class="cl-t"><b>${C.n}</b><small>${C.d}</small></span></div>`); this.r.appendChild(n); this.hud.pi?.classList.add('corre'); /* si siguen las teclas abajo, le hacen lugar */ this.ft = setTimeout(() => n.classList.remove('largo'), 5200);
  }

  // ── La banqueta ──
  _banca(S) {
    const s = this.hud.s, l = S.phase === 'play' ? (S.banqueta || []).filter((b) => this._dev(s.jug[b.i])) : [], T = this.tac(), tactil = this.app.entrada.ultimo === 'tactil', b = l[0], si = !!b && (s.solo || s.humanos.every((j) => l.some((q) => q.i === j.i))); T.classList.toggle('banca', !!b && tactil); T.classList.toggle('carga', !!b && b.cd > 0); const puede = si && s.tipo === 'local' && s.humanos.every((j) => l.some((q) => q.i === j.i)); T.classList.toggle('adelanta', puede);
    if (!si || tactil) { if (this.banca) { this.banca.remove(); this.banca = null; } return; }
    if (!this.banca) { this.hud.pi?.remove(); this.hud.pi = null; const k = this.hud.teclas(this._dev(s.jug[b.i])), K = tecla; this.banca = nodo(`<div class="cl-banca"><b>La banqueta</b><span>${K(k.mover[0])} Camina</span><span class="gl">${K(k.lanzar[k.lanzar.length - 1])} Globo<i></i></span>${puede ? `<span class="ad">${K(k.dash[0])} Adelantar ×3</span>` : ''}</div>`); this.r.appendChild(this.banca); }
    this.banca.classList.toggle('carga', b.cd > 0); this.banca.querySelector('.ad')?.classList.toggle('si', s.prisa === 3);
  }
}
