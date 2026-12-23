// ─────────────────────────────────────────────────────────────
// NÚCLEO DE LA INTERFAZ: pantallas, ventanas, foco con teclado/mando, transiciones y avisos.
//   pantalla = (app, params) => ({ clase, html, vivo(el), acc:{ nombre(arg, boton) }, nav(dir), atras(), alFoco(el), cuadro(dt), sale(), escena, musica })
//   En el HTML: data-f = se puede enfocar · data-a="accion:argumento" · data-paso="nombre" = − / + con izquierda y derecha
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Una tecla o un botón de control: A, B, X y Y llevan el color que traen en la mano. */
export const tecla = (x) => `<kbd${/^[ABXY]$/.test(x) ? ` class="b${x}"` : ''}>${x}</kbd>`;
export const nodo = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const tiempo = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const num = (n) => Math.round(n).toLocaleString('es-MX');

const GOTEO = (() => { let d = 'M0 0H1600V120', x = 1600; const l = [46, 132, 30, 88, 176, 52, 24, 110, 64, 150, 34, 94, 40, 168, 58, 26, 120, 70, 36, 142]; for (const h of l) { const w = 80; d += `C${x - 6} ${120 + h * .2} ${x - 4} ${120 + h} ${x - w * .32} ${120 + h}S${x - w * .5} ${120 + h * .1} ${x - w * .66} ${122}S${x - w + 4} 118 ${x - w} 120`; x -= w; } return `${d}Z`; })();

/** Color de la tinta que cruza la pantalla según a dónde vas. */
const TINTAS = { principal: 'negra', portada: 'negra', modos: 'neon', mesa: 'papel', arenas: 'neon', ropa: 'roja', tienda: 'papel', mapa: 'negra', wifi: 'neon' };
/** Pantallas con orilla de imprenta (cruces de registro y número de pliego). */
const PLIEGOS = ['portada', 'principal', 'modos', 'mesa', 'arenas', 'ropa', 'tienda', 'resultado'];
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

export class UI {
  constructor(raiz, app) {
    this.r = raiz; this.app = app; this.pila = []; this.memoria = {}; this.ocupada = false; raiz.innerHTML = `<div id="capas"></div><div id="ayudas"></div><div id="avisos" role="status" aria-live="polite"></div><div id="rasero" aria-hidden="true"><i></i><i></i><i></i></div><div id="cortina" aria-hidden="true"><i></i><svg viewBox="0 0 1600 320" preserveAspectRatio="none"><path d="${GOTEO}"/></svg><b>${app.logo}</b></div>`; const q = (s) => raiz.querySelector(s); this.capas = q('#capas'); this.ay = q('#ayudas'); this.avs = q('#avisos'); this.cort = q('#cortina'); this.ras = q('#rasero');
    raiz.addEventListener('click', (e) => { this.quien = 'raton'; this.dedo = e.detail ? { x: e.clientX, y: e.clientY } : null; const p = e.target.closest('[data-d]'); if (p) { const h = p.closest('[data-paso]'); if (h) { this.foco(h, false); this._paso(h, +p.dataset.d); return; } } const b = e.target.closest('[data-a]'); if (b && this._viva(b)) { this.foco(b.matches('[data-f]') ? b : null, false); this.haz(b); } });
    raiz.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return; const b = e.target.closest('[data-f]'); if (b && b !== this.f && this._viva(b)) this.foco(b, true, false); });
    raiz.addEventListener('keyup', (e) => { if (e.code === 'Space' && e.target.tagName === 'BUTTON') e.preventDefault(); }); // la barra ya eligió al bajar
    // Un campo de texto no atrapa el teclado: flechas y Tab salen de él, Enter lo cierra.
    raiz.addEventListener('keydown', (e) => { if (e.target.tagName !== 'INPUT') return; const d = { ArrowUp: 'arr', ArrowDown: 'aba', Tab: e.shiftKey ? 'arr' : 'aba' }[e.code]; if (d) { e.preventDefault(); e.target.blur(); this._mueve(d); } else if (e.code === 'Enter') e.target.blur(); });
    raiz.addEventListener('focusin', (e) => { if (e.target.tagName === 'INPUT' && e.target !== this.f) this.foco(e.target, false, false); });
    raiz.addEventListener('scroll', (e) => this._mas(e.target), true); addEventListener('resize', () => this._sombras());
    // Botón «atrás» del teléfono o del navegador: regresa dentro del juego en vez de sacarte.
    raiz.addEventListener('click', () => { try { if (!history.state?.gorrazo) history.pushState({ gorrazo: 1 }, ''); } catch { /* sin historial */ } }); addEventListener('popstate', () => { if (app.sesion && !this.pila.length) app.pausar(); else if (!this.ocupada) this.atras(); });
    app.entrada.nav = (d, ev) => this.nav(d, ev); app.entrada.alCambiar = () => { this.ayudas(); app.hud?.cambia(); };
  }
  get top() { return this.pila[this.pila.length - 1]; }
  _viva(b) { return this.top && this.top.el.contains(b) && !b.disabled && !this.ocupada; }

  _monta(id, p, modal) {
    if (!modal) this.avs.querySelectorAll('[data-solo="consejo"]').forEach((x) => x.remove()); /* el consejo es de la pantalla que se va */
    const P = this.app.pantallas[id](this.app, p || {}); P.id = id; P.p = p; P.modal = modal; P.abrio = modal ? this.f : null; const el = P.el = document.createElement('section'); el.className = `pan ${modal ? 'modal' : ''} p-${id} ${P.clase || ''}`; if (!modal && PLIEGOS.includes(id)) el.dataset.pliego = `INKCAP · Pliego ${PLIEGOS.indexOf(id) + 1} de ${PLIEGOS.length} · Hecho en México`; el.innerHTML = P.html; this.capas.appendChild(el); this.pila.push(P); P.vivo?.(el); this._imgs(el); el.querySelectorAll('[data-e]').forEach((x, i) => x.style.setProperty('--i', x.dataset.e || i)); requestAnimationFrame(() => { el.classList.add('dentro'); this._sombras(); });
    const m = !P.sinMemoria && this.memoria[id], f = (m && el.querySelector(`[data-k="${CSS.escape(m)}"]`)) || el.querySelector('[data-f].primero') || el.querySelector('[data-f]:not([data-a=volver]):not([data-tab])') || el.querySelector('[data-f]'); this.f = null; if (f) this.foco(f, false); if (modal && this.app.entrada.ultimo === 'tactil' && el.firstElementChild) el.firstElementChild.scrollTop = 0; this.ayudas(); if (P.escena !== undefined) this.app.escena(P.escena); if (P.musica) this.app.musica(P.musica); return P;
  }
  _quita(P, ya) { const i = this.pila.indexOf(P); if (i >= 0) this.pila.splice(i, 1); P.sale?.(); P.el.classList.remove('dentro'); P.el.classList.add('sale'); P.el.inert = true; const e = P.el; if (ya) e.remove(); else setTimeout(() => e.remove(), P.modal ? 200 : 140); }
  _imgs(el) { el.querySelectorAll('img[data-r]').forEach((im) => { const [t, id, x, y] = im.dataset.r.split(':'); im.removeAttribute('data-r'); this.app.retratos.pon(im, () => (t === 'crew' ? this.app.retratos.crew(id, y ? this.app.G.look(id) : undefined, x || 'normal') /* con «:yo» sale con la ropa que trae puesta */ : t === 'jefe' ? this.app.retratos.jefe(id, x) : this.app.retratos.prenda(t, id))); }); }
  /** Vuelve a pintar parte de una pantalla sin perder el foco. */
  pinta(el, html) { const k = this.f && el.contains(this.f) ? this.f.dataset.k || this.f.dataset.a || this.f.dataset.paso : null; el.innerHTML = html; this._imgs(el); if (k) { const n = [...el.querySelectorAll('[data-f]')].find((x) => (x.dataset.k || x.dataset.a || x.dataset.paso) === k) || el.querySelector('[data-f]'); this.f = null; if (n) this.foco(n, false); } this._sombras(); }

  /** Cambia de pantalla. cortina: transición grande de tinta. Si alguien lo pidió desde un menú, pasa el rasero de serigrafía; si lo pide el juego, cambia de golpe. */
  async ir(id, p, { cortina = false, seco = false } = {}) { if (this.ocupada && !cortina) return; if (this.accion && !cortina && !seco && this.app.movimiento && this.top) return this._rasero(id, p); if (cortina) { await this.tapa(); } while (this.pila.length) this._quita(this.top); this._monta(id, p, false); if (cortina) await this.destapa(); }
  /** El rasero jala tinta de lado a lado: tapa, cambia la pantalla debajo y sigue de largo. Al volver, corre al revés. */
  async _rasero(id, p) {
    this.ocupada = true; const c = this.ras, T = this.app.pantallas[id].tinta || TINTAS[id] || 'neon'; c.className = `va ${T}${this.accion === 'atras' ? ' al' : ''}`; this.app.snd('page', { vol: .3, rate: this.accion === 'atras' ? .92 : 1.12 }); await espera(210); if (!c.classList.contains('va')) return;
    while (this.pila.length) this._quita(this.top, true); this._monta(id, p, false); this.ocupada = false; c.classList.replace('va', 'pasa'); setTimeout(() => { if (c.classList.contains('pasa')) c.className = ''; }, 420);
  }
  modal(id, p) { return new Promise((ok) => { const P = this._monta(id, p, true); P.ok = ok; }); }
  cierra(v) { const P = this.top; if (!P?.modal) return; this._quita(P); this.f = null; const t = this.top; if (t) { const m = this.memoria[t.id], k = P.abrio?.dataset.k, L = this._lista(), f = (P.abrio?.isConnected && L.includes(P.abrio) && P.abrio) || (k && L.find((x) => x.dataset.k === k)) || (m && L.find((x) => x.dataset.k === m)) || t.el.querySelector('[data-f].primero') || L[0]; if (f) this.foco(f, false); } this.ayudas(); P.ok?.(v); }
  limpia() { this.ras.className = ''; while (this.pila.length) this._quita(this.top); this.f = null; this.ayudas(); }
  tapa() { this.ocupada = true; const c = this.cort; c.className = 'cae'; this.app.snd('page', { vol: .5 }); return new Promise((ok) => setTimeout(ok, this.app.movimiento ? 430 : 60)); }
  destapa() { const c = this.cort; return new Promise((ok) => setTimeout(() => { c.className = 'se-va'; this.ocupada = false; setTimeout(() => { c.className = ''; ok(); }, this.app.movimiento ? 480 : 60); }, 60)); }

  // ── Foco ──
  foco(el, sonar = true, ver = true) {
    if (el === this.f) return; this.f?.classList.remove('on'); this.f = el; if (!el) return; el.classList.add('on'); if (el.dataset.k && this.top) this.memoria[this.top.id] = el.dataset.k;
    if (ver) { if (el.tagName !== 'INPUT') el.focus?.({ preventScroll: true }); else if (sonar && this.app.entrada.ultimo === 'teclado') { el.focus({ preventScroll: true }); el.select(); } else document.activeElement?.blur?.(); this._asoma(el); }
    if (sonar) this._tac(el); this.top?.alFoco?.(el); this._pista(el);
  }
  /** Tic al pasar: sube de tono conforme bajas por la lista, para que recorrer el menú suene a escalera. */
  _tac(el) { const L = this._lista(), i = L.indexOf(el); this.app.snd('ui_move', { vol: .8, rate: .94 + (i < 0 ? 0 : i % 8) * .025 }); }
  /** Lo que se puede enfocar ahora mismo. */
  _lista() { return this.top ? [...this.top.el.querySelectorAll('[data-f]')].filter((e) => !e.disabled && e.offsetParent !== null) : []; }
  /** Desplaza solo la lista que contiene al elemento, nunca la pantalla entera. */
  _asoma(el) {
    const c = el.closest('.rolla,.rollax,.modal>.hoja,.modal>.placa'); if (!c || c === el) return; const a = el.getBoundingClientRect(), b = c.getBoundingClientRect(), fijo = c.querySelector(':scope>.fijo')?.offsetHeight || 0, m = Math.min(28, b.height * .08), o = { behavior: this.app.movimiento && this.top?.el.classList.contains('dentro') ? 'smooth' : 'auto' };
    const dy = a.top < b.top + fijo + m ? a.top - b.top - fijo - m : a.bottom > b.bottom - m ? a.bottom - b.bottom + m : 0, dx = a.left < b.left + m ? a.left - b.left - m : a.right > b.right - m ? a.right - b.right + m : 0;
    if ((dy && c.scrollHeight > c.clientHeight + 2) || (dx && c.scrollWidth > c.clientWidth + 2)) c.scrollBy({ top: dy, left: dx, ...o });
  }
  _mas(c) { if (!c.classList) return; c.classList.toggle('mas', c.scrollHeight - c.clientHeight - c.scrollTop > 6); c.classList.toggle('masx', c.scrollWidth - c.clientWidth - c.scrollLeft > 6); }
  _sombras() { this.top?.el.querySelectorAll('.rolla,.rollax,.hoja,.placa').forEach((c) => this._mas(c)); }
  _pista(el) { const p = this.top?.el.querySelector('[data-pista]'); if (p && el.dataset.txt) p.textContent = el.dataset.txt; }
  nav(d, ev) {
    const P = this.top; if (d === 'ok' || d === 'sigue') ev?.preventDefault?.(); if (!P || this.ocupada) return; this.quien = ev?.mando !== undefined ? `m${ev.mando}` : 'teclado'; this.dedo = null; if (P.nav?.(d, ev)) return; if (d === 'atras') { this.atras(); return; }
    if (d === 'ok') { const f = this.f; if (!f) { this._mueve('aba'); return; } if (f.tagName === 'INPUT') { f.focus({ preventScroll: true }); f.select(); return; } if (this._viva(f)) this.haz(f); return; }
    if (ev?.code === 'Tab') { const L = this._lista(); if (L.length) this.foco(L[(L.indexOf(this.f) + (ev.shiftKey ? -1 : 1) + L.length) % L.length]); return; }
    if (d === 'inicio') { const p = P.el.querySelector('[data-inicio]'); if (p) this.haz(p); return; } if (d === 'antes' || d === 'sigue') { const t = [...P.el.querySelectorAll('[data-tab]')]; if (t.length) { const i = t.findIndex((x) => x.classList.contains('activa')); this.haz(t[(i + (d === 'sigue' ? 1 : -1) + t.length) % t.length]); } return; } if (d === 'extra') { const p = P.el.querySelector('[data-extra]'); if (p) this.haz(p); return; }
    if (this.f?.dataset.paso && (d === 'izq' || d === 'der')) { this._paso(this.f, d === 'izq' ? -1 : 1); return; } this._mueve(d);
  }
  _paso(h, d) { this.app.snd('ui_tab'); h.classList.remove('pi', 'pd'); void h.offsetWidth; h.classList.add(d < 0 ? 'pi' : 'pd'); this.top.acc?.[h.dataset.paso]?.(d, h); }
  _mueve(d) { const L = this._lista(); if (!L.length) return; if (!this.f || !L.includes(this.f)) { this.foco(L[0]); return; } const a = this.f.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2, h = d === 'izq' || d === 'der', s = d === 'der' || d === 'aba' ? 1 : -1; let b = null, bd = 1e9; for (const e of L) { if (e === this.f) continue; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, ad = h ? (s > 0 ? r.left - a.right : a.left - r.right) : (s > 0 ? r.top - a.bottom : a.top - r.bottom), av = h ? (x - cx) * s : (y - cy) * s; if (av < 6 || ad < -Math.min(h ? r.width : r.height, h ? a.width : a.height) * .5) continue; const so = h ? Math.max(0, Math.max(a.top - r.bottom, r.top - a.bottom)) : Math.max(0, Math.max(a.left - r.right, r.left - a.right)), ds = Math.max(0, ad) + so * 2.6 + Math.abs(h ? y - cy : x - cx) * .22; if (ds < bd) { bd = ds; b = e; } } if (b) { this.foco(b); return; }
    if (!h) { const c = this.f.closest('.modal>.hoja,.modal>.placa,.rolla'); if (c && (s > 0 ? c.scrollTop + c.clientHeight < c.scrollHeight - 4 : c.scrollTop > 4)) { c.scrollBy({ top: s * c.clientHeight * .45, behavior: this.app.movimiento ? 'smooth' : 'auto' }); return; } }
    this.app.snd('ui_move', { vol: .3, rate: .7 }); if (this.app.movimiento) { const f = this.f; f.classList.remove('tope'); void f.offsetWidth; f.style.setProperty('--tx', h ? s : 0); f.style.setProperty('--ty', h ? 0 : s); f.classList.add('tope'); }
  }
  haz(b) { if (b.classList.contains('cerrado') && !b.dataset.a) { this.app.snd('ui_error'); b.classList.remove('niega'); void b.offsetWidth; b.classList.add('niega'); return; } const [n, ...r] = (b.dataset.a || '').split(':'), arg = r.join(':'); if (!n) return; if (!b.dataset.mudo) this.app.snd(b.dataset.s || 'ui_accept'); b.classList.remove('dio'); void b.offsetWidth; b.classList.add('dio'); if (b.matches('.neon,.op,.extra') && !b.dataset.mudo) this.salpica(b); const f = this.top.acc?.[n] || this.app.acc[n]; this.accion = n === 'volver' ? 'atras' : 'va'; try { f?.(arg, b); } finally { this.accion = null; } }
  /** Gotas de tinta donde apretaste. Son seis pedacitos de HTML que se borran solos. */
  salpica(b, color = '') { if (!this.app.movimiento) return; const r = b.getBoundingClientRect(), d = this.dedo, x = d ? d.x : r.left + Math.min(r.width * .5, r.height * 1.6), y = d ? d.y : r.top + r.height / 2, n = document.createElement('div'); n.className = 'salpica'; n.style.cssText = `left:${x}px;top:${y}px;${color ? `--c:${color}` : ''}`; n.innerHTML = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * 6.28 + Math.random() * .7, l = r.height * (.7 + Math.random() * .8); return `<i style="--x:${(Math.cos(a) * l).toFixed(0)}px;--y:${(Math.sin(a) * l).toFixed(0)}px;--e:${(.4 + Math.random() * .9).toFixed(2)}"></i>`; }).join(''); this.r.appendChild(n); setTimeout(() => n.remove(), 520); }
  atras() { const P = this.top; if (!P) return; if (P.atras === false) return; this.app.snd('ui_back'); this.accion = 'atras'; try { if (P.atras) P.atras(); else if (P.modal) this.cierra(); else this.ir('principal'); } finally { this.accion = null; } }

  // ── Ayudas de botones al pie ──
  ayudas() { const P = this.top, u = this.app.entrada.ultimo; this.r.classList.toggle('toque', u === 'tactil'); this.r.classList.toggle('mando', u === 'mando'); if (!P || P.ayudas === false || u === 'tactil') { this.ay.innerHTML = ''; return; } const M = u === 'mando', K = (k, t) => `<span>${M ? tecla(k) : `<kbd>${k}</kbd>`}${t}</span>`; const l = [K(M ? 'A' : 'Enter', 'Elegir')]; if (P.atras !== false) l.push(K(M ? 'B' : 'Esc', P.txtAtras || 'Volver')); for (const [m, k, t] of P.teclas || []) l.unshift(K(M ? m : k, t)); this.ay.innerHTML = l.join(''); }
  /** solo: de los avisos con el mismo nombre se queda nada más el último, para que no se apilen sobre la pantalla. */
  aviso(txt, { icono = 'ok', color = '#ccff00', dur = 3200, img = '', solo = '' } = {}) { if (solo) this.avs.querySelectorAll(`[data-solo="${solo}"]`).forEach((x) => x.remove()); const n = nodo(`<div class="aviso" style="--c:${color}">${img ? `<img ${img}>` : ico(icono)}<p>${txt}</p></div>`); this.avs.appendChild(n); this._imgs(n); if (solo) n.dataset.solo = solo; while (this.avs.children.length > 3) this.avs.firstChild.remove(); setTimeout(() => { n.classList.add('fuera'); setTimeout(() => n.remove(), 260); }, dur); }
  cuadro(dt) { for (const P of this.pila) P.cuadro?.(dt); }
}
