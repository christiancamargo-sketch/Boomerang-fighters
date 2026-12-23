// ─────────────────────────────────────────────────────────────
// GUARDADO: perfil, ropa, historia, ajustes. Vive en este equipo (localStorage).
// ─────────────────────────────────────────────────────────────
import { CREW, PERSONAJE } from '../datos/crew.js';
import { PLAYERA, GORRA, PRENDA } from '../datos/ropa.js';
import { RASTRO } from '../datos/rastros.js';
const CLAVE = 'gorrazo.v1';
const base = () => ({
  v: 1, creado: Date.now(),
  perfil: { nombre: 'Jugador', nivel: 1, xp: 0, gotas: 150, char: 'lienzo', rastro: 'tinta' /* uno para toda la crew: es tuyo, no del personaje */ },
  looks: {}, tiene: { crew: [], playeras: [], gorras: [], rastros: [] }, nuevos: [],
  historia: { niveles: {}, visto: {}, dificultad: 'normal', fin: false },
  diario: { ultimo: '', racha: 0 }, reto: { fecha: '', hecho: false }, misiones: { fecha: '', lista: [] },
  stats: { partidas: 0, ganadas: 0, kos: 0, caidas: 0, desvios: 0, regresos: 0, goles: 0, copas: 0, aguante: 0, minutos: 0, porModo: {}, porChar: {} }, logros: {},
  ajustes: { musica: .65, efectos: .9, voces: .9, calidad: 'auto', sacudida: 1, vibra: true, nombres: true, contraste: false, movimiento: true, dificultad: 'facil' /* la primera partida es para agarrar la onda; a la tercera victoria se sugiere subirle */ },
  ultima: { modo: 'gorrazo', arena: 'callejon', bots: 3, puntos: null },
});
/** Copia lo guardado encima de lo de fábrica. Lo que no sea del mismo tipo se ignora: un archivo dañado nunca tumba el juego. */
const clase = (v) => (Array.isArray(v) ? 'lista' : v === null ? 'nada' : typeof v);
const mezcla = (a, b) => { for (const k of Object.keys(b)) { const v = b[k], h = a[k]; if (v === undefined || v === null && h !== null) continue; if (h === undefined || h === null) a[k] = v; else if (clase(h) !== clase(v) || typeof v === 'number' && !Number.isFinite(v)) continue; else if (clase(v) === 'object') mezcla(h, v); else a[k] = v; } return a; };
/** Deja solo valores que existen de verdad (por si una versión nueva quita una prenda o alguien editó el archivo). */
function sanea(d) {
  const p = d.perfil, n = (v, a, b, x) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : x); p.nivel = Math.floor(n(p.nivel, 1, 999, 1)); p.xp = n(p.xp, 0, 1e9, 0); p.gotas = Math.floor(n(p.gotas, 0, 1e9, 0)); if (!PERSONAJE[p.char]) p.char = 'lienzo'; if (!RASTRO[p.rastro]) p.rastro = 'tinta'; p.nombre = String(p.nombre).slice(0, 14) || 'Jugador';
  for (const [k, l] of Object.entries(d.looks)) { if (!PERSONAJE[k] || clase(l) !== 'object') { delete d.looks[k]; continue; } if (!PLAYERA[l.playera]) delete l.playera; if (!GORRA[l.gorra]) delete l.gorra; delete l.rastro; }
  const T = { crew: PERSONAJE, ...PRENDA }; for (const k in T) d.tiene[k] = [...new Set(d.tiene[k].filter((x) => T[k][x]))]; d.nuevos = d.nuevos.filter((x) => { const [t, i] = String(x).split(':'); return T[t]?.[i]; });
  const f = base(), A = d.ajustes; for (const k of ['musica', 'efectos', 'voces', 'sacudida']) A[k] = n(A[k], 0, 1, f.ajustes[k]); if (!['auto', 'baja', 'media', 'alta'].includes(A.calidad)) A.calidad = 'auto'; return d;
}

class Guardado {
  constructor() { this.d = base(); this.oyentes = new Set(); this.persiste = true; let t = null; try { t = localStorage.getItem(CLAVE); } catch { this.persiste = false; } if (t) try { const o = JSON.parse(t); if (clase(o) === 'object') { mezcla(this.d, o); sanea(this.d); } } catch { this.d = base(); try { localStorage.setItem(`${CLAVE}.roto`, t); } catch { /* sin espacio */ } } if (globalThis.addEventListener) for (const e of ['pagehide', 'visibilitychange']) addEventListener(e, () => { if (this.t && (e === 'pagehide' || document.hidden)) this.ya(); }); }
  guarda() { clearTimeout(this.t); this.t = setTimeout(() => this.ya(), 120); this.oyentes.forEach((f) => f(this.d)); }
  ya() { clearTimeout(this.t); this.t = 0; try { localStorage.setItem(CLAVE, JSON.stringify(this.d)); this.persiste = true; } catch { this.persiste = false; } }
  alCambiar(f) { this.oyentes.add(f); return () => this.oyentes.delete(f); }
  borra() { const a = this.d.ajustes; this.d = base(); this.d.ajustes = a; this.ya(); this.oyentes.forEach((f) => f(this.d)); }

  // ── Qué tiene ──
  tieneCrew(id) { const c = PERSONAJE[id]; return !!c && (c.libre || (c.nivel && this.d.perfil.nivel >= c.nivel) || this.d.tiene.crew.includes(id)); }
  crew() { return CREW.filter((c) => this.tieneCrew(c.id)).map((c) => c.id); }
  tieneRopa(tipo, id) { const it = PRENDA[tipo]?.[id]; if (!it) return false; if (it.gotas === 0 || this.d.tiene[tipo].includes(id)) return true; if (tipo === 'rastros') return false; const k = tipo === 'gorras' ? 'gorra' : 'playera'; return CREW.some((c) => c[k] === id && this.tieneCrew(c.id)); }
  da(tipo, id) { const l = this.d.tiene[tipo]; const ya = tipo === 'crew' ? this.tieneCrew(id) : this.tieneRopa(tipo, id); if (!l.includes(id)) l.push(id); if (!ya) this.d.nuevos.push(`${tipo}:${id}`); this.guarda(); return !ya; }
  esNuevo(tipo, id) { return this.d.nuevos.includes(`${tipo}:${id}`); }
  visto(tipo, id) { const k = `${tipo}:${id}`, i = this.d.nuevos.indexOf(k); if (i >= 0) { this.d.nuevos.splice(i, 1); this.guarda(); } }
  compra(tipo, id) { const it = PRENDA[tipo]?.[id]; if (!it || it.gotas == null || this.d.perfil.gotas < it.gotas) return false; this.d.perfil.gotas -= it.gotas; this.da(tipo, id); this.visto(tipo, id); return true; }

  look(id = this.d.perfil.char) { const c = PERSONAJE[id] || PERSONAJE.lienzo; return { playera: c.playera, gorra: c.gorra, ...(this.d.looks[id] || {}), rastro: this.d.perfil.rastro }; }
  pon(id, { rastro, ...parte }) { if (rastro) this.d.perfil.rastro = rastro; const { rastro: _, ...l } = this.look(id); this.d.looks[id] = { ...l, ...parte }; this.guarda(); }
  get aj() { return this.d.ajustes; }
}
export const guardado = new Guardado();
