// ─────────────────────────────────────────────────────────────
// NÚCLEO DE LA INTERFAZ: pantallas, ventanas, foco con teclado/mando, transiciones y avisos.
//   pantalla = (app, params) => ({ clase, html, vivo(el), acc:{ nombre(arg, boton) }, nav(dir), atras(), alFoco(el), cuadro(dt), sale(), escena, musica })
//   En el HTML: data-f = se puede enfocar · data-a="accion:argumento" · data-paso="nombre" = − / + con izquierda y derecha
// ─────────────────────────────────────────────────────────────
import { ico } from './iconos.js';
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const nodo = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const tiempo = (s) => { s = Math.max(0, Math.ceil(s)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
export const num = (n) => Math.round(n).toLocaleString('es-MX');

const GOTEO = (() => { let d = 'M0 0H1600V120', x = 1600; const l = [46, 132, 30, 88, 176, 52, 24, 110, 64, 150, 34, 94, 40, 168, 58, 26, 120, 70, 36, 142]; for (const h of l) { const w = 80; d += `C${x - 6} ${120 + h * .2} ${x - 4} ${120 + h} ${x - w * .32} ${120 + h}S${x - w * .5} ${120 + h * .1} ${x - w * .66} ${122}S${x - w + 4} 118 ${x - w} 120`; x -= w; } return `${d}Z`; })();

export class UI {
  constructor(raiz, app) {
    this.r = raiz; this.app = app; this.pila = []; this.memoria = {}; this.ocupada = false; raiz.innerHTML = `<div id="capas"></div><div id="ayudas"></div><div id="avisos" role="status" aria-live="polite"></div><div id="cortina" aria-hidden="true"><i></i><svg viewBox="0 0 1600 320" preserveAspectRatio="none"><path d="${GOTEO}"/></svg><b>${app.logo}</b></div>`; const q = (s) => raiz.querySelector(s); this.capas = q('#capas'); this.ay = q('#ayudas'); this.avs = q('#avisos'); this.cort = q('#cortina');
    raiz.addEventListener('click', (e) => { const p = e.target.closest('[data-d]'); if (p) { const h = p.closest('[data-paso]'); if (h) { this.foco(h, false); this._paso(h, +p.dataset.d); return; } } const b = e.target.closest('[data-a]'); if (b && this._viva(b)) { this.foco(b.matches('[data-f]') ? b : null, false); this.haz(b); } });
    raiz.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !(e.movementX || e.movementY)) return; const b = e.target.closest('[data-f]'); if (b && b !== this.f && this._viva(b)) this.foco(b, true, false); });
    app.entrada.nav = (d, ev) => this.nav(d, ev); app.entrada.alCambiar = () => this.ayudas();
  }
  get top() { return this.pila[this.pila.length - 1]; }
  _viva(b) { return this.top && this.top.el.contains(b) && !b.disabled && !this.ocupada; }

  _monta(id, p, modal) {
    const P = this.app.pantallas[id](this.app, p || {}); P.id = id; P.p = p; P.modal = modal; const el = P.el = document.createElement('section'); el.className = `pan ${modal ? 'modal' : ''} p-${id} ${P.clase || ''}`; el.innerHTML = P.html; this.capas.appendChild(el); this.pila.push(P); P.vivo?.(el); this._imgs(el); el.querySelectorAll('[data-e]').forEach((x, i) => x.style.setProperty('--i', x.dataset.e || i)); requestAnimationFrame(() => el.classList.add('dentro'));
    const m = !P.sinMemoria && this.memoria[id], f = (m && el.querySelector(`[data-k="${CSS.escape(m)}"]`)) || el.querySelector('[data-f].primero') || el.querySelector('[data-f]:not([data-a=volver]):not([data-tab])') || el.querySelector('[data-f]'); this.f = null; if (f) this.foco(f, false); this.ayudas(); if (P.escena !== undefined) this.app.escena(P.escena); if (P.musica) this.app.musica(P.musica); return P;
  }
  _quita(P) { const i = this.pila.indexOf(P); if (i >= 0) this.pila.splice(i, 1); P.sale?.(); P.el.classList.remove('dentro'); P.el.classList.add('sale'); P.el.inert = true; const e = P.el; setTimeout(() => e.remove(), P.modal ? 200 : 140); }
  _imgs(el) { el.querySelectorAll('img[data-r]').forEach((im) => { const [t, id, x] = im.dataset.r.split(':'); im.removeAttribute('data-r'); this.app.retratos.pon(im, () => (t === 'crew' ? this.app.retratos.crew(id, undefined, x || 'normal') : t === 'jefe' ? this.app.retratos.jefe(id) : this.app.retratos.prenda(t, id))); }); }
  /** Vuelve a pintar parte de una pantalla sin perder el foco. */
  pinta(el, html) { const k = this.f && el.contains(this.f) ? this.f.dataset.k || this.f.dataset.a || this.f.dataset.paso : null; el.innerHTML = html; this._imgs(el); if (k) { const n = [...el.querySelectorAll('[data-f]')].find((x) => (x.dataset.k || x.dataset.a || x.dataset.paso) === k) || el.querySelector('[data-f]'); this.f = null; if (n) this.foco(n, false); } }

  /** Cambia de pantalla. cortina: transición grande de tinta. */
  async ir(id, p, { cortina = false } = {}) { if (this.ocupada && !cortina) return; if (cortina) { await this.tapa(); } while (this.pila.length) this._quita(this.top); this._monta(id, p, false); if (cortina) await this.destapa(); }
  modal(id, p) { return new Promise((ok) => { const P = this._monta(id, p, true); P.ok = ok; }); }
  cierra(v) { const P = this.top; if (!P?.modal) return; this._quita(P); this.f = null; const t = this.top; if (t) { const m = this.memoria[t.id], f = (m && t.el.querySelector(`[data-k="${CSS.escape(m)}"]`)) || t.el.querySelector('[data-f]'); if (f) this.foco(f, false); } this.ayudas(); P.ok?.(v); }
  limpia() { while (this.pila.length) this._quita(this.top); this.f = null; this.ayudas(); }
  tapa() { this.ocupada = true; const c = this.cort; c.className = 'cae'; this.app.snd('page', { vol: .5 }); return new Promise((ok) => setTimeout(ok, this.app.movimiento ? 430 : 60)); }
  destapa() { const c = this.cort; return new Promise((ok) => setTimeout(() => { c.className = 'se-va'; this.ocupada = false; setTimeout(() => { c.className = ''; ok(); }, this.app.movimiento ? 480 : 60); }, 60)); }

  // ── Foco ──
  foco(el, sonar = true, ver = true) { if (el === this.f) return; this.f?.classList.remove('on'); this.f = el; if (!el) return; el.classList.add('on'); if (el.dataset.k && this.top) this.memoria[this.top.id] = el.dataset.k; if (ver) { el.focus?.({ preventScroll: true }); el.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: this.app.movimiento ? 'smooth' : 'auto' }); } if (sonar) this.app.snd('ui_move'); this.top?.alFoco?.(el); this._pista(el); }
  _pista(el) { const p = this.top?.el.querySelector('[data-pista]'); if (p && el.dataset.txt) p.textContent = el.dataset.txt; }
  nav(d, ev) {
    const P = this.top; if (!P || this.ocupada) return; if (P.nav?.(d, ev)) return; if (d === 'atras') { this.atras(); return; } if (d === 'ok') { if (this.f && this._viva(this.f)) this.haz(this.f); return; }
    if (d === 'inicio') { const p = P.el.querySelector('[data-inicio]'); if (p) this.haz(p); return; } if (d === 'antes' || d === 'sigue') { const t = [...P.el.querySelectorAll('[data-tab]')]; if (t.length) { const i = t.findIndex((x) => x.classList.contains('activa')); this.haz(t[(i + (d === 'sigue' ? 1 : -1) + t.length) % t.length]); } return; } if (d === 'extra') { const p = P.el.querySelector('[data-extra]'); if (p) this.haz(p); return; }
    if (this.f?.dataset.paso && (d === 'izq' || d === 'der')) { this._paso(this.f, d === 'izq' ? -1 : 1); return; } this._mueve(d);
  }
  _paso(h, d) { this.app.snd('ui_tab'); h.classList.remove('pi', 'pd'); void h.offsetWidth; h.classList.add(d < 0 ? 'pi' : 'pd'); this.top.acc?.[h.dataset.paso]?.(d, h); }
  _mueve(d) { const L = [...this.top.el.querySelectorAll('[data-f]')].filter((e) => !e.disabled && e.offsetParent !== null); if (!L.length) return; if (!this.f || !L.includes(this.f)) { this.foco(L[0]); return; } const a = this.f.getBoundingClientRect(), cx = a.x + a.width / 2, cy = a.y + a.height / 2, h = d === 'izq' || d === 'der', s = d === 'der' || d === 'aba' ? 1 : -1; let b = null, bd = 1e9; for (const e of L) { if (e === this.f) continue; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, ad = h ? (s > 0 ? r.left - a.right : a.left - r.right) : (s > 0 ? r.top - a.bottom : a.top - r.bottom), av = h ? (x - cx) * s : (y - cy) * s; if (av < 6 || ad < -Math.min(h ? r.width : r.height, h ? a.width : a.height) * .5) continue; const so = h ? Math.max(0, Math.max(a.top - r.bottom, r.top - a.bottom)) : Math.max(0, Math.max(a.left - r.right, r.left - a.right)), ds = Math.max(0, ad) + so * 2.6 + Math.abs(h ? y - cy : x - cx) * .22; if (ds < bd) { bd = ds; b = e; } } if (b) this.foco(b); else this.app.snd('ui_move', { vol: .3, rate: .7 }); }
  haz(b) { if (b.classList.contains('cerrado') && !b.dataset.a) { this.app.snd('ui_error'); return; } const [n, ...r] = (b.dataset.a || '').split(':'), arg = r.join(':'); if (!n) return; if (!b.dataset.mudo) this.app.snd(b.dataset.s || 'ui_accept'); b.classList.remove('dio'); void b.offsetWidth; b.classList.add('dio'); const f = this.top.acc?.[n] || this.app.acc[n]; f?.(arg, b); }
  atras() { const P = this.top; if (!P) return; if (P.atras === false) return; this.app.snd('ui_back'); if (P.atras) P.atras(); else if (P.modal) this.cierra(); else this.ir('principal'); }

  // ── Ayudas de botones al pie ──
  ayudas() { const P = this.top, u = this.app.entrada.ultimo; if (!P || P.ayudas === false || u === 'tactil') { this.ay.innerHTML = ''; return; } const M = u === 'mando', K = (k, t) => `<span><kbd${M ? ` class="b${k}"` : ''}>${k}</kbd>${t}</span>`; const l = [K(M ? 'A' : 'Enter', 'Elegir')]; if (P.atras !== false) l.push(K(M ? 'B' : 'Esc', P.txtAtras || 'Volver')); for (const [m, k, t] of P.teclas || []) l.unshift(K(M ? m : k, t)); this.ay.innerHTML = l.join(''); }
  aviso(txt, { icono = 'ok', color = '#ccff00', dur = 3200, img = '' } = {}) { const n = nodo(`<div class="aviso" style="--c:${color}">${img ? `<img ${img}>` : ico(icono)}<p>${txt}</p></div>`); this.avs.appendChild(n); this._imgs(n); while (this.avs.children.length > 3) this.avs.firstChild.remove(); setTimeout(() => { n.classList.add('fuera'); setTimeout(() => n.remove(), 260); }, dur); }
  cuadro(dt) { for (const P of this.pila) P.cuadro?.(dt); }
}
