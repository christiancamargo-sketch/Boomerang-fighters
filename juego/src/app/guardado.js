// ─────────────────────────────────────────────────────────────
// GUARDADO: perfil, ropa, historia, ajustes. Vive en este equipo (localStorage).
// ─────────────────────────────────────────────────────────────
import { CREW, PERSONAJE } from '../datos/crew.js';
import { PLAYERA, GORRA } from '../datos/ropa.js';
const CLAVE = 'gorrazo.v1';
const base = () => ({
  v: 1, creado: Date.now(),
  perfil: { nombre: 'Jugador', nivel: 1, xp: 0, gotas: 150, char: 'lienzo' },
  looks: {}, tiene: { crew: [], playeras: [], gorras: [] }, nuevos: [],
  historia: { niveles: {}, visto: {}, dificultad: 'normal', fin: false },
  diario: { ultimo: '', racha: 0 }, reto: { fecha: '', hecho: false }, misiones: { fecha: '', lista: [] },
  stats: { partidas: 0, ganadas: 0, kos: 0, caidas: 0, desvios: 0, regresos: 0, copas: 0, aguante: 0, minutos: 0, porModo: {}, porChar: {} }, logros: {},
  ajustes: { musica: .65, efectos: .9, voces: .9, calidad: 'auto', sacudida: 1, vibra: true, nombres: true, contraste: false, movimiento: true, dificultad: 'normal' },
  ultima: { modo: 'gorrazo', arena: 'callejon', bots: 3, puntos: null },
});
const mezcla = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object') mezcla(a[k], b[k]); else if (b[k] !== undefined) a[k] = b[k]; return a; };

class Guardado {
  constructor() { this.d = base(); this.oyentes = new Set(); this.persiste = true; try { const t = localStorage.getItem(CLAVE); if (t) mezcla(this.d, JSON.parse(t)); } catch { this.persiste = false; } }
  guarda() { clearTimeout(this.t); this.t = setTimeout(() => this.ya(), 120); this.oyentes.forEach((f) => f(this.d)); }
  ya() { try { localStorage.setItem(CLAVE, JSON.stringify(this.d)); } catch { this.persiste = false; } }
  alCambiar(f) { this.oyentes.add(f); return () => this.oyentes.delete(f); }
  borra() { const a = this.d.ajustes; this.d = base(); this.d.ajustes = a; this.ya(); this.oyentes.forEach((f) => f(this.d)); }

  // ── Qué tiene ──
  tieneCrew(id) { const c = PERSONAJE[id]; return !!c && (c.libre || (c.nivel && this.d.perfil.nivel >= c.nivel) || this.d.tiene.crew.includes(id)); }
  crew() { return CREW.filter((c) => this.tieneCrew(c.id)).map((c) => c.id); }
  tieneRopa(tipo, id) { const it = (tipo === 'gorras' ? GORRA : PLAYERA)[id]; if (!it) return false; if (it.gotas === 0 || this.d.tiene[tipo].includes(id)) return true; const k = tipo === 'gorras' ? 'gorra' : 'playera'; return CREW.some((c) => c[k] === id && this.tieneCrew(c.id)); }
  da(tipo, id) { const l = this.d.tiene[tipo]; const ya = tipo === 'crew' ? this.tieneCrew(id) : this.tieneRopa(tipo, id); if (!l.includes(id)) l.push(id); if (!ya) this.d.nuevos.push(`${tipo}:${id}`); this.guarda(); return !ya; }
  esNuevo(tipo, id) { return this.d.nuevos.includes(`${tipo}:${id}`); }
  visto(tipo, id) { const k = `${tipo}:${id}`, i = this.d.nuevos.indexOf(k); if (i >= 0) { this.d.nuevos.splice(i, 1); this.guarda(); } }
  compra(tipo, id) { const it = (tipo === 'gorras' ? GORRA : PLAYERA)[id]; if (!it || it.gotas == null || this.d.perfil.gotas < it.gotas) return false; this.d.perfil.gotas -= it.gotas; this.da(tipo, id); this.visto(tipo, id); return true; }

  look(id = this.d.perfil.char) { const c = PERSONAJE[id] || PERSONAJE.lienzo; return { playera: c.playera, gorra: c.gorra, ...(this.d.looks[id] || {}) }; }
  pon(id, parte) { this.d.looks[id] = { ...this.look(id), ...parte }; this.guarda(); }
  get aj() { return this.d.ajustes; }
}
export const guardado = new Guardado();
