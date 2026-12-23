// ─────────────────────────────────────────────────────────────
// PREMIOS CHISTOSOS: al final de cada partida, de 2 a 4 etiquetas con lo más ridículo (o heroico) que pasó.
// Todo sale de los eventos reales de la partida: si no pasó, no se dice. Una etiqueta por persona.
//   const c = new Chistes(n); c.oye(evento) …; c.saca({ jugadores, cuenta, modo }) → [{ i, id, t, d }]
// ─────────────────────────────────────────────────────────────
const LUGAR = new Set(['vacio', 'trituradora', 'embestida', 'prensa', 'drop', 'jefe', 'mordida', 'sello', 'tiempo']);
const veces = (n) => (n === 1 ? '1 vez' : `${n} veces`), gz = (n) => (n === 1 ? '1 gorrazo' : `${n} gorrazos`);

// v: cuánto lo hizo · min: a partir de cuánto da risa · peso: qué tan chistoso es · d: la frase, con el número de verdad · t: varios títulos para que no se repita siempre el mismo
const REGLAS = [
  { id: 'autogol', t: ['Le va al otro equipo', 'Gol es gol'], min: 1, peso: 3.4, v: (c) => c.autogol, d: (c) => (c.autogol === 1 ? 'Metió 1 en su propia portería' : `Metió ${c.autogol} en su propia portería`) },
  { id: 'goleador', t: ['Crack de la cuadra', 'Ya lo busca un equipo'], min: 2, peso: 2.8, v: (c) => c.gol, d: (c) => `${c.gol} goles a puro gorrazo` },
  { id: 'portero', t: ['Portero de coladera', 'Aquí no entra nada'], min: 1, peso: 2.9, v: (c) => c.salva, d: (c) => `Salvó ${c.salva === 1 ? '1 gol' : `${c.salva} goles`} en la raya` },
  { id: 'solo', t: ['Se cayó sin ayuda', 'Se tropezó con el aire', 'Clavado olímpico'], min: 1, peso: 2.7, v: (c) => c.solo, d: (c) => `${veces(c.solo)} y nadie le hizo nada` },
  { id: 'lugar', t: ['El escenario le ganó', 'Se peleó con el piso'], min: 2, peso: 2.7, v: (c) => c.lugar, d: (c) => `${veces(c.lugar)} le pasó la calle por encima` },
  { id: 'nemesis', t: (c, x) => `La trae contra ${x.nom(c.nemesis)}`, min: 3, peso: 3.1, n: 3, v: (c, x) => { let m = 0; c.nemesis = -1; c.contra.forEach((q, j) => { if (q > m) { m = q; c.nemesis = j; } }); return m >= x.kos * .55 ? m : 0; }, d: (c, x) => `${c.contra[c.nemesis]} de sus ${gz(x.kos)}` },
  { id: 'rebote', t: ['Doctorado en rebotes', 'Billar de banqueta'], min: 2, peso: 2.9, v: (c) => c.banda, d: (c) => `${gz(c.banda)} de rebote` },
  { id: 'regreso', t: ['De ida y vuelta', 'Cuiden la espalda'], min: 2, peso: 2.4, v: (c) => c.regreso, d: (c) => `${gz(c.regreso)} con la gorra de regreso` },
  { id: 'muro', t: ['Devoluciones sin ticket', 'Esta no es mía'], min: 2, peso: 3, v: (c) => c.desvio, d: (c) => `Regresó ${c.desvio} gorras a golpes` },
  { id: 'pacifista', t: ['Pacifista', 'Vino por el chisme'], min: 1, peso: 3.2, v: (c, x) => (x.kos === 0 && c.tiro >= 3 ? 1 + 1 / c.tiro : 0), d: (c) => `${c.tiro} tiros y cero gorrazos` },
  { id: 'aire', t: ['Puro tiro al aire', 'Le tira a todo'], min: 10, peso: 2.6, v: (c, x) => (x.kos > 0 && x.kos / c.tiro <= .16 ? c.tiro : 0), d: (c, x) => `${c.tiro} tiros, ${gz(x.kos)}` },
  { id: 'ojo', t: ['Ojo de sastre', 'Puntada perfecta'], min: .4, peso: 2.5, v: (c, x) => (x.kos >= 4 ? Math.min(1, x.kos / Math.max(1, c.tiro)) : 0), d: (c, x) => `${gz(x.kos)} en ${c.tiro} tiros` },
  { id: 'iman', t: ['Imán de gorrazos', 'Blanco favorito'], min: 3, peso: 2.2, v: (c) => c.meDieron, d: (c) => `Le atinaron ${veces(c.meDieron)}` },
  { id: 'intocable', t: ['Ni una mancha', 'Ni una arruga'], min: 1, peso: 3, v: (c, x) => (x.caidas === 0 && x.total >= 6 ? 1 : 0), d: () => 'Nadie le pegó en toda la partida' },
  { id: 'regadera', t: ['A las regaderas', 'Se va temprano'], min: 2, peso: 3, n: 3, no: 'cascarita', v: (c) => c.primero, d: (c) => `Cayó antes que nadie ${veces(c.primero)}` },
  { id: 'empuja', t: ['Con permisito', 'Metro en hora pico'], min: 3, peso: 2.5, v: (c) => c.empuja, d: (c) => `${c.empuja} empujones y ningún perdón` },
  { id: 'tirada', t: ['¿Y mi gorra?', 'Deja todo tirado'], min: 4, peso: 1.9, v: (c) => c.tirada, d: (c) => `La dejó tirada ${veces(c.tirada)}` },
  { id: 'latas', t: ['Cliente frecuente', 'Se acabó las latas'], min: 3, peso: 2.1, v: (c) => c.lata, d: (c) => `Se llevó ${c.lata} latas` },
  { id: 'trono', t: ['Se quedó con la lata', 'Papa caliente'], min: 1, peso: 3, v: (c) => c.trono, d: (c) => `Le tronó encima ${veces(c.trono)}` },
  { id: 'oro', t: ['Manos de mantequilla', 'Se le resbala la fama'], min: 3, peso: 3, v: (c) => c.oro, d: (c) => `Soltó la dorada ${veces(c.oro)}` },
  { id: 'dash', t: ['No sabe estar en paz', 'Dejó la estufa prendida'], min: 3, peso: 1.6, v: (c) => c.dash, d: (c) => `${c.dash} dashes en una sola partida` },
  { id: 'gatillo', t: ['Suelta y averigua', 'Lluvia de gorras'], min: 3, peso: 1.4, v: (c) => c.tiro, d: (c) => `${c.tiro} gorras al aire` },
];

export class Chistes {
  constructor(n) { this.n = n; this.primera = false; this.c = Array.from({ length: n }, () => ({ tiro: 0, solo: 0, lugar: 0, meDieron: 0, contra: Array(n).fill(0), banda: 0, regreso: 0, desvio: 0, primero: 0, empuja: 0, tirada: 0, lata: 0, trono: 0, oro: 0, dash: 0, gol: 0, autogol: 0, salva: 0, nemesis: -1 })); }
  oye(e) {
    const c = (i) => this.c[i], a = c(e.i);
    switch (e.e) {
      case 'go': this.primera = false; break;
      case 'throw': if (a) a.tiro++; break;
      case 'dash': if (a) a.dash++; break;
      case 'deflect': if (a) a.desvio++; break;
      case 'shove': if (a && e.what === 1 && e.v >= 0 && e.v !== e.i) a.empuja++; break;
      case 'canTake': if (a) a.lata++; break;
      case 'goldLose': if (a) a.oro++; break;
      case 'capGround': if (c(e.owner)) c(e.owner).tirada++; break;
      case 'goal': if (a) { if (e.own) a.autogol++; else a.gol++; } break;
      case 'save': if (a) a.salva++; break;
      case 'hotBoom': if (c(e.v)) c(e.v).trono++; break;
      case 'ko': {
        const v = c(e.v), q = c(e.by); if (!v) break; if (!this.primera) { this.primera = true; v.primero++; }
        if (q && e.by !== e.v) { v.meDieron++; q.contra[e.v]++; if (e.cause === 'deBanda') q.banda++; if (e.cause === 'deRegreso') q.regreso++; } else if (e.cause === 'vacio' || e.cause === 'trituradora') v.solo++; else if (LUGAR.has(e.cause)) v.lugar++; break;
      }
      default:
    }
  }
  /** Reparte las etiquetas: gana la más chistosa y la que más se despega del resto. A quien juega de verdad le toca antes que a un bot. */
  saca({ jugadores, cuenta, modo }) {
    const n = this.n; if (modo === 'practica' || modo === 'historia' || !n) return []; const total = cuenta.reduce((s, q) => s + q.kos, 0), nom = (i) => jugadores[i]?.nombre || '', L = [], giro = this.c.reduce((q, c) => q + c.tiro + c.dash, 0);
    for (const R of REGLAS) {
      if (R.n && n < R.n || R.no === modo) continue; const x = this.c.map((_, i) => ({ kos: cuenta[i].kos, caidas: cuenta[i].caidas, total, nom })), v = this.c.map((c, i) => R.v(c, x[i])), mx = Math.max(...v); if (mx < R.min) continue; const otros = v.filter((q) => q < mx), sg = otros.length ? Math.max(...otros) : 0;
      v.forEach((q, i) => { if (q !== mx) return; const p = jugadores[i], gente = p.local && p.kind !== 'bot' ? .55 : p.kind !== 'bot' ? .35 : 0; L.push({ i, id: R.id, s: R.peso + Math.min(1, (mx - sg) / (sg + 2)) + Math.min(.6, (mx - R.min) * .2) + gente, t: Array.isArray(R.t) ? R.t[(giro + i) % R.t.length] : R.t(this.c[i], x[i]), d: R.d(this.c[i], x[i]) }); });
    }
    L.sort((a, b) => b.s - a.s || a.i - b.i); const max = n <= 2 ? 2 : n <= 4 ? 3 : 4, out = [], id = new Set(), quien = new Set(); for (const q of L) { if (out.length >= max) break; if (id.has(q.id) || quien.has(q.i)) continue; id.add(q.id); quien.add(q.i); out.push({ i: q.i, id: q.id, t: q.t, d: q.d }); } return out;
  }
}
