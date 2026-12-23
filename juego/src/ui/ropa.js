// Vestidor (crew, gorras, playeras sobre el estudio 3D) y la Tienda INKCAP con las prendas de verdad.
import { ico } from './iconos.js';
import { num } from './nucleo.js';
import { cab, gotas } from './inicio.js';
import { CREW, PERSONAJE } from '../datos/crew.js';
import { PLAYERAS, GORRAS, PLAYERA, GORRA, TIENDA } from '../datos/ropa.js';
import { LATA, RARO } from '../datos/textos.js';
import { CAPITULOS } from '../historia/historia.js';
import { TEMA_DE } from '../render/vitrina.js';

const deJefe = (id, tipo, P) => { for (const [n, l] of Object.entries(P.PREMIOS_JEFE)) if (l.some(([t, x]) => t === tipo && x === id)) return CAPITULOS[+n[1]]; return null; };
const deNivel = (id, tipo, P) => { for (const [n, [t, x]] of Object.entries(P.PREMIOS_NIVEL)) if (t === tipo && x === id) return +n; return null; };
const deSellos = (id, tipo, P) => P.PREMIOS_SELLOS.find(([, t, x]) => t === tipo && x === id)?.[0];
/** Cómo se consigue algo que todavía no tienes. */
function como(app, tipo, id) { const P = app.P, j = deJefe(id, tipo, P), n = tipo === 'crew' ? PERSONAJE[id].nivel : deNivel(id, tipo, P), s = tipo !== 'crew' && deSellos(id, tipo, P), l = []; if (j) l.push(`capítulo ${j.n} de la historia`); if (n) l.push(`nivel ${n}`); if (s) l.push(`${s} sellos`); if (id === 'dorada') l.push('ganar la Copa INKCAP'); if (id === 'generik') l.push('terminar la historia'); return l.length ? `Se consigue con: ${[...new Set(l)].join(' o ')}.` : ''; }
const url = (tipo, x) => (x.real?.url ? x.real.url : TIENDA);

const ropa = (app, { tab = 'crew', volver } = {}) => {
  const G = app.G; let el, ch = G.d.perfil.char, sel, de; const LISTA = { crew: CREW.map((c) => c.id), gorras: GORRAS.map((g) => g.id), playeras: PLAYERAS.map((p) => p.id) }, part = { gorras: 'gorra', playeras: 'playera' };
  const tiene = (id) => (tab === 'crew' ? G.tieneCrew(id) : G.tieneRopa(tab, id)), item = (id) => (tab === 'crew' ? PERSONAJE[id] : tab === 'gorras' ? GORRA[id] : PLAYERA[id]), puesto = (id) => (tab === 'crew' ? id === ch : G.look(ch)[part[tab]] === id);
  const orden = () => (tab === 'crew' ? LISTA.crew : [...LISTA[tab]].sort((a, b) => tiene(b) - tiene(a)));
  const cosa = (id) => { const it = item(id), t = tiene(id); return `<button class="cosa ${puesto(id) ? 'puesta' : ''} ${t ? '' : 'no'}" data-f data-a="toma:${id}" data-k="${tab}-${id}"><img data-r="${tab}:${id}" alt="">${G.esNuevo(tab, id) ? '<i class="nv">Nueva</i>' : ''}${!t ? `<span class="pz" style="left:auto;bottom:auto">${it.gotas ? `${ico('gota')}${it.gotas}` : ico('candado')}</span>` : ''}<span>${it.nombre}</span></button>`; };
  const tabs = () => `<div class="tabs">${[['crew', 'Crew'], ['gorras', 'Gorras'], ['playeras', 'Playeras']].map(([k, t]) => `<button class="tab ${k === tab ? 'activa' : ''}" data-tab data-f data-a="tab:${k}" data-k="tab-${k}" data-mudo="1">${t}</button>`).join('')}</div>`;
  const det = () => { const it = item(sel), t = tiene(sel), nom = it.nombre; let tx, ac = ''; if (tab === 'crew') { tx = `<b>${it.apodo}.</b> ${it.bio}<br>Técnica favorita: <b>${LATA[Object.keys(LATA).find((k) => LATA[k].n === it.tecnica)]?.n || it.tecnica}</b>${t ? '' : `<br>${como(app, 'crew', sel)}`}`; } else tx = `${it.real ? `<b>${it.real.artista ? `Diseño de ${it.real.artista}` : 'Original INKCAP'}.</b> ` : ''}${it.desc}${t ? '' : `<br>${como(app, tab, sel)}`}`; if (!t && it.gotas) ac = G.d.perfil.gotas >= it.gotas ? `<button class="btn neon crece" data-f data-a="compra" data-k="compra" data-s="ui_buy">${ico('gota')} Conseguir por ${num(it.gotas)}</button>` : `<button class="btn crece" data-f data-a="falta" data-k="compra">${ico('gota')} Te faltan ${num(it.gotas - G.d.perfil.gotas)}</button>`; if (it.real) ac += `<button class="btn ${ac ? 'claro' : 'neon crece'}" data-f data-a="real" data-k="real">${ico('tienda')} ${ac ? `$${it.real.precio}` : `La de verdad: $${it.real.precio}`}</button>`; return `<div class="de"><h2>${nom}</h2>${tx}</div>${ac ? `<div class="fila">${ac}</div>` : ''}`; };
  const pintaTodo = () => { app.ui.pinta(el.querySelector('.panel'), `${tabs()}<div class="rejilla rolla">${orden().map(cosa).join('')}</div>`); pintaDet(); el.querySelector('.cab .fin').innerHTML = gotas(G.d.perfil.gotas); };
  const pintaDet = () => app.ui.pinta(el.querySelector('.detalle'), det());
  const prueba = (id) => { if (id === sel) return; sel = id; G.visto(tab, id); if (tab === 'crew') app.vitrina.pon({ char: id, ...G.look(id) }); else { app.vitrina.pon({ char: ch, ...G.look(ch), [part[tab]]: id }); } pintaDet(); };
  sel = tab === 'crew' ? ch : G.look(ch)[part[tab]];
  return {
    html: `${cab('Vestidor', gotas(G.d.perfil.gotas))}<div class="panel">${tabs()}<div class="rejilla rolla">${orden().map(cosa).join('')}</div></div><div class="detalle">${det()}</div><div class="gira" aria-hidden="true"></div>`,
    escena: { modo: 'ropa', lado: 'izq', ...(innerWidth > innerHeight ? { zona: [.52, .05, .98, .74] } : { zona: [.04, .08, .96, .47] }), char: ch, ...G.look(ch), enfoca: tab === 'gorras' ? 'gorra' : tab === 'playeras' ? 'playera' : 'todo' }, musica: 'menu', sinMemoria: true, teclas: [['X', 'R', 'Girar']],
    vivo(e) { el = e; const g = e.querySelector('.gira'); let x0 = null; g.addEventListener('pointerdown', (v) => { x0 = v.clientX; g.setPointerCapture(v.pointerId); }); g.addEventListener('pointermove', (v) => { if (x0 != null) { app.vitrina.gira(v.clientX - x0); x0 = v.clientX; } }); g.addEventListener('pointerup', () => { x0 = null; }); g.addEventListener('pointercancel', () => { x0 = null; }); },
    alFoco(b) { const a = b.dataset.a || ''; if (a.startsWith('toma:') && app.entrada.ultimo !== 'tactil') { clearTimeout(de); de = setTimeout(() => el.isConnected && prueba(a.slice(5)), 130); } },
    nav(d) { if (d === 'extra') { app.vitrina.gira(330); return true; } return false; }, sale() { clearTimeout(de); }, atras: () => app.ui.ir(volver || 'principal'),
    acc: {
      volver: () => app.ui.atras(), tab(k) { if (k === tab) return; tab = k; app.snd('ui_tab'); sel = tab === 'crew' ? ch : G.look(ch)[part[tab]]; app.vitrina.pon({ char: ch, ...G.look(ch) }); app.vitrina.enfoca(tab === 'gorras' ? 'gorra' : tab === 'playeras' ? 'playera' : 'todo'); pintaTodo(); app.ui.foco(el.querySelector(`[data-k="tab-${k}"]`), false); },
      toma(id) { clearTimeout(de); prueba(id); if (!tiene(id)) { app.snd('ui_error'); return; } if (tab === 'crew') { ch = id; G.d.perfil.char = id; G.guarda(); app.audio.emote(id, 'porra'); app.vitrina.emote('victoria', 1.6); } else { G.pon(ch, { [part[tab]]: id }); app.snd('ui_equip'); app.vitrina.emote('pose', 1.5); } app.mesa?.locales[0] && app.mesa.cambia(app.mesa.lista.indexOf(app.mesa.locales[0]), { char: ch, look: G.look(ch) }); pintaTodo(); },
      compra() { if (G.compra(tab, sel)) { app.snd('ui_unlock'); G.pon(ch, { [part[tab]]: sel }); app.vitrina.emote('victoria', 2); app.ui.aviso(`«${item(sel).nombre}» es tuya. Ya la traes puesta.`, { icono: 'ok' }); pintaTodo(); } }, falta() { app.snd('ui_error'); app.ui.aviso('Las gotas de tinta salen de jugar, de las misiones y del premio diario', { icono: 'gota' }); }, real: () => app.web(url(tab, item(sel))),
    },
  };
};

/** La tienda de verdad: tarjetas con foto hecha en 3D, precio en pesos y artista. */
const tienda = (app) => {
  const P = [...PLAYERAS.filter((p) => p.real).sort((a, b) => (b.real.artista ? 1 : 0) - (a.real.artista ? 1 : 0)).map((p) => ({ ...p, tipo: 'playeras' })), ...GORRAS.filter((g) => g.real).map((g) => ({ ...g, tipo: 'gorras', agotada: true }))]; let tab = 'playeras', el, de;
  const ver = () => P.filter((p) => p.tipo === tab), tar = (p, i) => `<button class="prod ${i ? '' : 'primero'}" data-f data-a="ve:${p.id}" data-k="t-${p.id}"><span class="fo"><img data-r="${p.tipo}:${p.id}" alt=""></span>${p.agotada ? '<span class="ag">Agotada en la tienda</span>' : ''}<span class="in"><b>${p.nombre}</b><small>${p.real.artista ? `Diseño de ${p.real.artista}` : 'Original INKCAP'}</small><span class="pr">$${p.real.precio} MXN</span></span></button>`;
  const tabs = () => [['playeras', 'Playeras'], ['gorras', 'Gorras']].map(([k, t]) => `<button class="tab ${k === tab ? 'activa' : ''}" data-tab data-f data-a="tab:${k}" data-k="tt-${k}" data-mudo="1">${t}</button>`).join('');
  return {
    html: `${cab('Tienda INKCAP', `<button class="btn neon chico" data-f data-a="abre" data-k="abre">Abrir inkcap.com.mx ${ico('fuera')}</button>`)}<p class="lema" data-e="1">Todo lo que ves aquí existe fuera del juego. Los precios son en pesos y se revisaron el 23 de diciembre de 2026.</p><div class="tabs" data-e="2">${tabs()}</div><div class="prods rolla" data-e="3">${ver().map(tar).join('')}</div>`,
    escena: { modo: 'personaje', tema: 'rojo', temaFijo: true, char: app.G.d.perfil.char, ...app.G.look(), playera: ver()[0].id, zona: innerWidth > innerHeight ? [.66, .16, .99, .96] : [.1, .09, .9, .39] }, musica: 'menu', teclas: [['X', 'R', 'Girar']], vivo(e) { el = e; },
    alFoco(b) { const id = b.dataset.k?.startsWith('t-') && b.dataset.k.slice(2); if (!id) return; clearTimeout(de); de = setTimeout(() => { if (el.isConnected && app.ui.top?.id === 'tienda') app.vitrina.pon({ char: app.G.d.perfil.char, ...app.G.look(), [tab === 'gorras' ? 'gorra' : 'playera']: id }); }, 160); }, sale() { clearTimeout(de); }, nav(d) { if (d === 'extra') { app.vitrina.gira(330); return true; } return false; }, atras: () => app.ui.ir('principal'),
    acc: { volver: () => app.ui.atras(), abre: () => app.web(TIENDA), tab(k) { if (tab === k) return; tab = k; app.snd('ui_tab'); app.ui.pinta(el.querySelector('.tabs'), tabs()); app.ui.pinta(el.querySelector('.prods'), ver().map(tar).join('')); el.querySelector('.prods').scrollLeft = 0; }, ve: (id) => app.ui.modal('producto', { p: P.find((x) => x.id === id && x.tipo === tab) }) },
  };
};
const producto = (app, { p }) => {
  const G = app.G, t = G.tieneRopa(p.tipo, p.id), part = p.tipo === 'gorras' ? 'gorra' : 'playera'; return {
    html: `<div class="hoja prodm"><div class="fo"><img data-r="${p.tipo}:${p.id}" alt=""></div><div class="cu"><div class="fila"><div class="etq crece">${p.real.artista ? `Diseño de ${p.real.artista}` : 'Original INKCAP'}</div><button class="red" data-f data-a="cierra" aria-label="Cerrar">${ico('x')}</button></div><h2>${p.nombre}</h2><p>${p.desc}</p><div class="pr">$${p.real.precio} MXN</div>${p.agotada ? '<p style="opacity:.75">Está agotada en la tienda. En el juego sí te la puedes poner.</p>' : ''}<button class="btn neon ancho" data-f data-a="real">${ico('tienda')} Verla en la tienda</button><button class="btn ancho primero" data-f data-a="puesta">${ico('playera')} ${t ? 'Ponérmela en el juego' : 'Probármela en el juego'}</button></div></div>`,
    acc: { real: () => app.web(TIENDA), puesta() { if (t) { G.pon(G.d.perfil.char, { [part]: p.id }); app.ui.aviso('Ya la traes puesta', { icono: 'ok' }); } app.ui.cierra(); app.ui.ir('ropa', { tab: p.tipo }); } },
  };
};
export const pantallasRopa = { ropa, tienda, producto };
export { pantallasRopa as ropa, TEMA_DE, RARO };
