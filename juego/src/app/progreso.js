// ─────────────────────────────────────────────────────────────
// PROGRESO: experiencia, gotas de tinta, misiones, premio diario, sellos y logros.
// Nada se vende con dinero dentro del juego: todo se gana jugando.
// ─────────────────────────────────────────────────────────────
import { guardado as G } from './guardado.js';
import { CREW } from '../datos/crew.js';
import { NIVELES } from '../sim/index.js';
import { PRENDA } from '../datos/ropa.js';

export const hoy = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const semillaDe = (t) => { let h = 2166136261; for (const c of t) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const xpNivel = (n) => 100 + (n - 1) * 45;       // lo que cuesta pasar del nivel n al n+1
export const NIVEL_MAX = 40;

/** Lo que dan en gotas subir de nivel y cada sello nuevo. Medido con principiantes: la historia deja unas 2,000 gotas por hora; al vencer al primer jefe ya alcanza, por poquito, para una prenda épica (600) y luego para una de 200 a 350 por capítulo. */
export const POR_NIVEL = 30, POR_SELLO = 12;
/** Premios por subir de nivel (además de las gotas): personajes y ropa. */
export const PREMIOS_NIVEL = { 2: ['crew', 'seri'], 3: ['gorras', 'cuadros'], 4: ['crew', 'zurci'], 5: ['playeras', 'rayas'], 6: ['gorras', 'camuflaje'], 7: ['crew', 'axo'], 8: ['playeras', 'crew'], 10: ['gorras', 'neon'], 12: ['playeras', 'neon'], 14: ['gorras', 'cafe'], 16: ['playeras', 'huesitos'], 18: ['rastros', 'pixel'], 20: ['gorras', 'estrellas'], 25: ['playeras', 'sarape'], 30: ['rastros', 'papel'], 35: ['rastros', 'rayo'], 40: ['rastros', 'oro'] };
/** Premios al vencer a cada jefe: el personaje de su mundo y la gorra (la tinta) recuperada. */
export const PREMIOS_JEFE = { c1j: [['gorras', 'inkcap-roja'], ['playeras', 'tintazo']], c2j: [['crew', 'espiral'], ['gorras', 'inkcap-negra'], ['playeras', 'mandala']], c3j: [['crew', 'calaca'], ['gorras', 'inkcap-jaspe'], ['playeras', 'spooky']], c4j: [['crew', 'pegote'], ['gorras', 'inkcap-azul-marino'], ['playeras', 'cafeina']], c5j: [['crew', 'cabrito'], ['gorras', 'inkcap-gris'], ['playeras', 'cabra']], c6j: [['crew', 'generico'], ['gorras', 'inkcap-azul-rey'], ['gorras', 'generik'], ['playeras', 'generik']] };
// Ninguna es de alguien que ya venga en la crew para entonces: esa ropa se abre con el personaje, y el mapa prometía un premio que no salía.
export const PREMIOS_SELLOS = [[9, 'gorras', 'flamas'], [18, 'gorras', 'chorreada'], [30, 'playeras', 'sarape'], [45, 'gorras', 'cafe'], [60, 'playeras', 'neon']];

/** Da una prenda de premio. Si ya la habías conseguido por tu lado, te regresa sus gotas: ni el premio sale vacío ni te arrepientes de haberla comprado. */
function premia(tipo, id, premios, ya) {
  const gotas = tipo !== 'crew' && G.d.tiene[tipo].includes(id) ? PRENDA[tipo][id].gotas : 0;
  if (gotas) { G.d.perfil.gotas += gotas; ya.push({ tipo, id, gotas }); } else if (G.da(tipo, id)) premios.push({ tipo, id });
}

export function sumaXp(n) {
  const p = G.d.perfil, out = { xp: n, de: { nivel: p.nivel, xp: p.xp }, subio: [], premios: [], ya: [] }; p.xp += Math.round(n);
  while (p.nivel < NIVEL_MAX && p.xp >= xpNivel(p.nivel)) { p.xp -= xpNivel(p.nivel); p.nivel++; p.gotas += POR_NIVEL; out.subio.push(p.nivel); const r = PREMIOS_NIVEL[p.nivel]; if (r?.[0] === 'crew') { G.d.nuevos.push(`crew:${r[1]}`); out.premios.push({ tipo: 'crew', id: r[1] }); } else if (r) premia(...r, out.premios, out.ya); }
  if (p.nivel >= NIVEL_MAX) p.xp = Math.min(p.xp, xpNivel(NIVEL_MAX)); out.a = { nivel: p.nivel, xp: p.xp }; G.guarda(); return out;
}

const golesDe = (r) => (r.modo === 'cascarita' && r.puntos ? r.puntos[r.yo ?? 0] || 0 : 0);
/** r: { modo, gano, lugar, n, kos, caidas, desvios, regresos, segundos, historia?, puntos?, yo? } del jugador 1. */
export function premiaPartida(r) {
  const s = G.d.stats; s.partidas++; if (r.gano) s.ganadas++; const facil = r.gano && G.aj.dificultad === 'facil' && !['historia', 'practica', 'diario'].includes(r.modo); if (facil) s.tranqui = (s.tranqui || 0) + 1; s.kos += r.kos || 0; s.caidas += r.caidas || 0; s.desvios += r.desvios || 0; s.regresos += r.regresos || 0; s.goles = (s.goles || 0) + golesDe(r); s.minutos += (r.segundos || 0) / 60; s.porModo[r.modo] = (s.porModo[r.modo] || 0) + 1; s.porChar[r.char] = (s.porChar[r.char] || 0) + 1;
  const lug = Math.max(0, (r.n || 2) - (r.lugar || r.n || 2)); const xp = Math.min(160, Math.round(20 + golesDe(r) * 8 + (r.kos || 0) * 5 + (r.desvios || 0) * 4 + (r.gano ? 35 : lug * 6) + Math.min(30, (r.segundos || 0) / 8))), gotas = Math.min(90, Math.round(8 + golesDe(r) * 3 + (r.kos || 0) * 2 + (r.gano ? 20 : lug * 3)));
  G.d.perfil.gotas += gotas; const m = avanzaMisiones(r), x = sumaXp(xp + m.reduce((a, q) => a + q.xp, 0)); G.d.perfil.gotas += m.reduce((a, q) => a + q.gotas, 0); const l = revisaLogros(); G.guarda(); return { ...x, base: xp, gotas: gotas + x.subio.length * POR_NIVEL + x.ya.reduce((a, q) => a + q.gotas, 0), /* lo que se enseña es lo que de verdad entró */ misiones: m, logros: l, sube: facil && s.tranqui === 3 };
}

// ── Misiones del día (3, iguales todo el día) ──
const MIS = [
  { id: 'kos', t: (n) => `Conecta ${n} gorrazos`, n: [10, 15, 20], k: 'kos' }, { id: 'gana', t: (n) => `Gana ${n} ${n === 1 ? 'partida' : 'partidas'}`, n: [1, 2, 3], k: 'gano' }, { id: 'juega', t: (n) => `Juega ${n} partidas`, n: [3, 4, 5], k: 'uno' },
  { id: 'desvia', t: (n) => `Desvía ${n} gorras a golpes`, n: [2, 3, 5], k: 'desvios' }, { id: 'regreso', t: (n) => `Pega ${n} veces con la gorra de regreso`, n: [2, 3, 4], k: 'regresos' }, { id: 'historia', t: (n) => `Termina ${n} ${n === 1 ? 'nivel' : 'niveles'} de la historia`, n: [1, 2, 2], k: 'nivel' },
  { id: 'goles', t: (n) => `Mete ${n} goles en la Cascarita`, n: [2, 4, 6], k: 'goles' },
];
export function misiones() { const h = hoy(), m = G.d.misiones; if (m.fecha !== h) { let s = semillaDe(h); const l = [...MIS], out = []; while (out.length < 3) { s = Math.imul(s ^ (s >>> 13), 1540483477) >>> 0; const q = l.splice(s % l.length, 1)[0], i = (s >>> 8) % 3; out.push({ id: q.id, n: q.n[i], va: 0, xp: 25 + i * 10, gotas: 25 + i * 10, ok: false }); } G.d.misiones = { fecha: h, lista: out }; G.guarda(); } return G.d.misiones.lista.map((q) => ({ ...q, txt: MIS.find((x) => x.id === q.id).t(q.n) })); }
function avanzaMisiones(r) { misiones(); const out = [], v = { kos: r.kos || 0, gano: r.gano ? 1 : 0, uno: 1, desvios: r.desvios || 0, regresos: r.regresos || 0, goles: golesDe(r), nivel: (r.modo === 'historia' || r.nivel) && r.gano ? 1 : 0 }; for (const q of G.d.misiones.lista) { if (q.ok) continue; q.va = Math.min(q.n, q.va + v[MIS.find((x) => x.id === q.id).k]); if (q.va >= q.n) { q.ok = true; out.push(q); } } return out; }

// ── Premio diario: 7 días; faltar un día no castiga, solo no avanza ──
export const SEMANA = [{ gotas: 30 }, { gotas: 45 }, { gotas: 60 }, { gotas: 75 }, { gotas: 90 }, { gotas: 110 }, { gotas: 160, prenda: true }];
export const hayDiario = () => G.d.diario.ultimo !== hoy();
export function cobraDiario() { if (!hayDiario()) return null; const d = G.d.diario, i = d.racha % 7, p = SEMANA[i]; d.ultimo = hoy(); d.racha++; G.d.perfil.gotas += p.gotas; let prenda = null; if (p.prenda) for (const [t, id] of [['gorras', 'chorreada'], ['playeras', 'puntadas'], ['gorras', 'cafe'], ['playeras', 'crew']]) if (!G.tieneRopa(t, id)) { G.da(t, id); prenda = { tipo: t, id }; break; } G.guarda(); return { dia: i, gotas: p.gotas, prenda }; }

// ── Historia ──
export const sellosDe = (id) => G.d.historia.niveles[id]?.sellos || [false, false, false];
export const totalSellos = () => Object.values(G.d.historia.niveles).reduce((a, n) => a + n.sellos.filter(Boolean).length, 0);
export const pasado = (id) => !!G.d.historia.niveles[id]?.sellos[0];
export function abierto(id) { const i = NIVELES.findIndex((n) => n.id === id); return i <= 0 || pasado(NIVELES[i - 1].id) || pasado(id) || (i === 1 && G.d.historia.visto.saltoTutorial); }
export const siguiente = () => NIVELES.find((n) => !pasado(n.id) && abierto(n.id) && !(n.id === 'c0' && G.d.historia.visto.saltoTutorial)) || null;
export function guardaNivel(id, sellos) { const H = G.d.historia.niveles, a = H[id]?.sellos || [false, false, false], n = a.map((v, i) => v || !!sellos[i]), nuevos = n.filter((v, i) => v && !a[i]).length, primera = !a[0] && n[0]; H[id] = { sellos: n }; const premios = [], ya = []; if (primera) for (const [t, x] of PREMIOS_JEFE[id] || []) premia(t, x, premios, ya); const tot = totalSellos(); for (const [q, t, x] of PREMIOS_SELLOS) if (tot >= q) { if (tot - nuevos < q) premia(t, x, premios, ya); else if (G.da(t, x)) premios.push({ tipo: t, id: x }); /* partidas guardadas de antes */ } G.d.perfil.gotas += nuevos * POR_SELLO; if (id === 'c6j' && n[0]) G.d.historia.fin = true; G.guarda(); return { nuevos, primera, premios, ya, gotas: nuevos * POR_SELLO + ya.reduce((a, q) => a + q.gotas, 0) }; }

// ── Logros ──
// v: [lo que llevas, lo que hace falta]. Se cumple cuando lo primero alcanza a lo segundo.
const TODOS = ['gorrazo', 'cascarita', 'equipos', 'pinta', 'dorada', 'lata', 'reta', 'aguante', 'historia'];
export const LOGROS = [
  { id: 'primer', n: 'Primer gorrazo', d: 'Conecta tu primer gorrazo.', v: (s) => [s.kos, 1] }, { id: 'cien', n: 'Mano caliente', d: 'Conecta 100 gorrazos en total.', v: (s) => [s.kos, 100] }, { id: 'quinientos', n: 'Leyenda de banqueta', d: 'Conecta 500 gorrazos en total.', v: (s) => [s.kos, 500] },
  { id: 'muro', n: 'Aquí no pasa nada', d: 'Desvía 25 gorras a golpes.', v: (s) => [s.desvios, 25] }, { id: 'regreso', n: 'De ida y vuelta', d: 'Pega 50 veces con la gorra de regreso.', v: (s) => [s.regresos, 50] }, { id: 'copa', n: 'La taza es tuya', d: 'Gana una Copa INKCAP.', v: (s) => [s.copas, 1] }, { id: 'aguante', n: 'No se cansan nunca', d: 'Llega a la oleada 10 en Aguante.', v: (s) => [s.aguante, 10] },
  { id: 'fin', n: 'Uno de uno', d: 'Termina la historia «La Tinta Madre».', v: (s, d) => [d.historia.fin ? 1 : 0, 1] }, { id: 'sellos', n: 'Cartilla llena', d: 'Junta los 75 sellos de la historia.', v: () => [totalSellos(), 75] }, { id: 'crew', n: 'La crew completa', d: 'Ten a los 12 personajes.', v: () => [CREW.filter((c) => G.tieneCrew(c.id)).length, CREW.length] },
  { id: 'goles', n: 'Ídolo de la cuadra', d: 'Mete 25 goles en la Cascarita.', v: (s) => [s.goles || 0, 25] },
  { id: 'todos', n: 'Le hago a todo', d: 'Juega todos los modos.', v: (s) => [TODOS.filter((m) => s.porModo[m]).length, TODOS.length] }, { id: 'racha', n: 'Vecino del barrio', d: 'Recoge 7 premios del día.', v: (s, d) => [d.diario.racha, 7] },
];
const cumplido = (l) => { const [va, de] = l.v(G.d.stats, G.d); return va >= de; };
export function revisaLogros() { const out = []; for (const l of LOGROS) if (!G.d.logros[l.id] && cumplido(l)) { G.d.logros[l.id] = hoy(); G.d.perfil.gotas += 30; out.push(l); } return out; }

// ── Reto del día ──
export function retoHoy() { const s = semillaDe('reto' + hoy()), A = ['callejon', 'museo', 'azotea', 'popup', 'estudio', 'panteon', 'cafe', 'rodeo', 'fabrica']; const R = [{ n: 'Puras bandas', d: 'De frente solo empuja. Para eliminar, la gorra tiene que rebotar.', r: { soloBanda: true }, p: 3 /* a 5 se iba hasta seis minutos */ }, { n: 'Sin empujones', d: 'Sin gorra ya no puedes empujar a nadie al vacío.', r: { shove: false } }, { n: 'Turbo', d: 'Todo se mueve más rápido.', r: { turbo: true } }, { n: 'Lluvia de latas', d: 'Las latas de técnica no dejan de caer.', r: { latas: 'muchas' } }, { n: 'Sin latas', d: 'Solo tú, tu gorra y tus reflejos.', r: { powerUps: false } }]; const regla = R[(s >>> 5) % R.length]; return { fecha: hoy(), semilla: s, arena: A[s % 9], regla, puntos: regla.p || 5, hecho: G.d.reto.fecha === hoy() && G.d.reto.hecho }; }
export function retoGanado() { const ya = G.d.reto.fecha === hoy() && G.d.reto.hecho; G.d.reto = { fecha: hoy(), hecho: true }; if (!ya) G.d.perfil.gotas += 80; G.guarda(); return !ya; }
