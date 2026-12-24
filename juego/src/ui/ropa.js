// Vestidor (crew, gorras, playeras sobre el estudio 3D) y la Tienda INKCAP con las prendas de verdad.
import { ico } from './iconos.js';
import { esc, num } from './nucleo.js';
import { cab, gotas } from './inicio.js';
import { CREW, PERSONAJE } from '../datos/crew.js';
import { PLAYERAS, GORRAS, PLAYERA, GORRA, PRENDA, TIENDA, paginaDe } from '../datos/ropa.js';
import { RASTROS } from '../datos/rastros.js';
import { RARO, RARO_M } from '../datos/textos.js';
import { CAPITULOS } from '../historia/historia.js';
import { TEMA_DE } from '../render/vitrina.js';

const deJefe = (id, tipo, P) => { for (const [n, l] of Object.entries(P.PREMIOS_JEFE)) if (l.some(([t, x]) => t === tipo && x === id)) return CAPITULOS[+n[1]]; return null; };
const deNivel = (id, tipo, P) => { for (const [n, [t, x]] of Object.entries(P.PREMIOS_NIVEL)) if (t === tipo && x === id) return +n; return null; };
const deSellos = (id, tipo, P) => P.PREMIOS_SELLOS.find(([, t, x]) => t === tipo && x === id)?.[0];
/** Cómo se consigue algo que todavía no tienes: [icono, texto, lo que llevas, lo que hace falta]. */
function caminos(app, tipo, id) {
  const P = app.P, j = deJefe(id, tipo, P), n = tipo === 'crew' ? PERSONAJE[id].nivel : deNivel(id, tipo, P), s = tipo !== 'crew' && deSellos(id, tipo, P), l = [];
  if (id === 'dorada') l.push(['taza', 'Gana una Copa INKCAP']); if (j) l.push(['libro', id === 'generik' || id === 'generico' ? 'Termina la historia' : `Vence al jefe del capítulo ${j.n} de la historia`]); if (n) l.push(['medalla', `Llega al nivel ${n}`, app.G.d.perfil.nivel, n]); if (s) l.push(['sello', `Junta ${s} sellos en la historia`, P.totalSellos(), s]);
  if (tipo !== 'crew' && tipo !== 'rastros') { const d = CREW.find((c) => c[tipo === 'gorras' ? 'gorra' : 'playera'] === id && !app.G.tieneCrew(c.id)); if (d) l.push(['persona', `Viene con ${d.nombre} cuando se une a la crew`]); } return l;
}

const PARTE = { gorras: 'gorra', playeras: 'playera', rastros: 'rastro' }, ENFOCA = { crew: 'todo', gorras: 'gorra', playeras: 'playera', rastros: 'rastro' };
const ropa = (app, { tab = 'crew', volver, id: pide } = {}) => {
  const G = app.G, V = app.vitrina, ancho = innerWidth > innerHeight; let el, ch = G.d.perfil.char, sel, de; const LISTA = { crew: CREW.map((c) => c.id), gorras: GORRAS.map((g) => g.id), playeras: PLAYERAS.map((p) => p.id), rastros: RASTROS.map((r) => r.id) };
  const el_ = () => tab === 'crew' || tab === 'rastros', o = (m, f) => (el_() ? m : f); // «el rastro», «la gorra»
  const tiene = (id, t = tab) => (t === 'crew' ? G.tieneCrew(id) : G.tieneRopa(t, id)), item = (id) => (tab === 'crew' ? PERSONAJE : PRENDA[tab])[id], traigo = () => (tab === 'crew' ? ch : G.look(ch)[PARTE[tab]]), puesto = (id) => id === traigo(), look = (id) => (tab === 'crew' ? { char: id, ...G.look(id) } : { char: ch, ...G.look(ch), [PARTE[tab]]: id });
  const orden = () => (tab === 'crew' ? LISTA.crew : [...LISTA[tab]].sort((a, b) => tiene(b) - tiene(a)));
  const cosa = (id) => { const it = item(id), t = tiene(id), nu = G.esNuevo(tab, id); return `<button class="cosa ${puesto(id) ? 'puesta' : ''} ${id === sel ? 'primero' : ''} ${t ? '' : 'no'}" data-f data-a="toma:${id}" data-k="${tab}-${id}" data-mudo="1" aria-label="${it.nombre}${t ? '' : o(', bloqueado', ', bloqueada')}"><img data-r="${tab}:${id}" alt="">${nu ? `<i class="nv">${o('Nuevo', 'Nueva')}</i>` : ''}${t ? '' : `<span class="pz ${it.gotas && G.d.perfil.gotas >= it.gotas ? 'alcanza' : ''}">${it.gotas ? `${ico('gota')}${it.gotas}` : ico('candado')}</span>`}<span class="nom">${it.nombre}</span></button>`; };
  const tabs = () => `<div class="tabs">${[['crew', 'Crew'], ['gorras', 'Gorras'], ['playeras', 'Playeras'], ['rastros', 'Rastros']].map(([k, t]) => `<button class="tab ${k === tab ? 'activa' : ''}" data-tab data-f data-a="tab:${k}" data-k="tab-${k}" data-mudo="1">${t}${k !== tab && G.d.nuevos.some((n) => n.startsWith(`${k}:`)) ? '<i class="punto"></i>' : ''}</button>`).join('')}<span class="llevas">${LISTA[tab].filter((id) => tiene(id)).length} de ${LISTA[tab].length}</span></div>`;
  const det = () => {
    const it = item(sel), t = tiene(sel), falta = it.gotas ? it.gotas - G.d.perfil.gotas : 0, cam = t ? [] : caminos(app, tab, sel), sub = tab === 'crew' ? it.apodo : it.real ? (it.real.artista ? `Diseño de ${it.real.artista}` : 'Original INKCAP') : o(RARO_M, RARO)[it.rareza]; let ac = '';
    if (!t && it.gotas) ac = falta <= 0 ? `<button class="btn neon crece" data-f data-a="compra" data-k="compra" data-mudo="1">${ico('gota')} Conseguir por ${num(it.gotas)}</button>` : `<button class="btn crece" data-f data-a="falta" data-k="compra" data-mudo="1">${ico('gota')} Te faltan ${num(falta)}</button>`;
    if (it.real) ac += `<button class="btn claro ${ac ? '' : 'crece'}" data-f data-a="real" data-k="real">${ico('tienda')} ${ac ? `$${it.real.precio}` : `La de verdad: $${it.real.precio}`}</button>`;
    return `<div class="de"><div class="fila"><h2 class="crece">${it.nombre}</h2>${puesto(sel) ? `<span class="chip n">${ico('ok')}${tab === 'crew' ? 'Juegas con este' : o('Puesto', 'Puesta')}</span>` : t ? '' : `<span class="chip g">${ico('candado')}Bloquead${o('o', 'a')}</span>`}</div><b>${sub}</b><p>${tab === 'crew' ? it.bio : it.desc}</p>${tab === 'crew' && t ? `<p class="fina">Su técnica: ${it.tecnica}</p>` : ''}${cam.length ? `<div class="caminos">${cam.map(([i, x, va, n]) => `<div>${ico(i)}<span class="crece">${x}${n ? `<span class="barra"><i style="--v:${Math.min(1, va / n)}"></i></span>` : ''}</span>${n ? `<span class="num">${va}/${n}</span>` : ''}</div>`).join('')}</div>` : ''}</div>${ac ? `<div class="fila">${ac}</div>` : ''}`;
  };
  const pintaDet = () => app.ui.pinta(el.querySelector('.detalle'), det());
  const pintaTodo = () => { const q = el.querySelector('.rejilla')?.scrollTop || 0; app.ui.pinta(el.querySelector('.panel'), `${tabs()}<div class="rejilla rolla">${orden().map(cosa).join('')}</div>`); el.querySelector('.rejilla').scrollTop = q; pintaDet(); el.querySelector('.cab .fin').innerHTML = gotas(G.d.perfil.gotas); };
  const foco = () => (tab === 'playeras' && item(sel)?.luce ? 'espalda' : ENFOCA[tab]);   // luce: el dibujo grande va atrás
  const prueba = (id) => { if (id === sel) return; sel = id; G.visto(tab, id); el.querySelector(`[data-k="${tab}-${CSS.escape(id)}"] .nv`)?.remove(); V.pon(look(id)); if (tab === 'playeras') V.enfoca(foco()); pintaDet(); };
  // Estrenar se celebra: sello encima de tu personaje, tinta que salta y las gotas que bajan de a poquito.
  const festeja = (antes) => {
    const c = el.querySelector('.cab .fin'), hoy = G.d.perfil.gotas, t0 = performance.now(), D = app.movimiento ? 900 : 1, baja = () => { if (!el.isConnected) return; const k = Math.min(1, (performance.now() - t0) / D); c.innerHTML = gotas(Math.round(antes + (hoy - antes) * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(baja); }; baja();
    el.querySelector('.tuya')?.remove(); const n = document.createElement('div'); n.className = 'tuya'; n.setAttribute('aria-hidden', 'true'); n.innerHTML = `${Array.from({ length: 14 }, (_, i) => `<i style="--a:${(i * 25.7 + Math.random() * 14).toFixed(0)}deg;--l:${(9 + Math.random() * 8).toFixed(1)};--e:${(.5 + Math.random()).toFixed(2)}"></i>`).join('')}<b>${o('¡Es tuyo!', '¡Es tuya!')}</b>`; el.append(n); setTimeout(() => n.remove(), 1900);
  };
  const compra = () => { const antes = G.d.perfil.gotas; if (!G.compra(tab, sel)) return; app.snd('ui_buy'); app.snd('ui_unlock'); setTimeout(() => app.snd('stamp'), 120); G.pon(ch, { [PARTE[tab]]: sel }); V.emote('victoria', 2); app.ui.aviso(`Ya traes ${o('puesto', 'puesta')} «${item(sel).nombre}»`, { icono: 'ok' }); pintaTodo(); festeja(antes); };
  /** Si también la dan de premio, se avisa antes de cobrar (y si luego te toca, sus gotas regresan: progreso.js, premia). */
  const gratis = (id) => { const c = caminos(app, tab, id).find(([i]) => i !== 'persona' && i !== 'taza'); return c ? ` También sale gratis: ${c[1][0].toLowerCase()}${c[1].slice(1)}. Si ${o('lo', 'la')} compras y luego te toca, te regresan tus gotas.` : ''; };
  const falta = () => { app.snd('ui_error'); app.ui.aviso('Las gotas salen de jugar, de las misiones y del premio del día', { icono: 'gota' }); };
  // La playera se ve de cerca pero con la cara completa; la gorra, un poco más cerca.
  const zona = () => (ancho ? { crew: [.52, .05, .98, .72], gorras: [.56, .1, .94, .56], playeras: [.56, .3, .94, .565], rastros: [.52, .07, .98, .60] } : { crew: [.04, .08, .96, .44], gorras: [.12, .1, .88, .38], playeras: [.1, .25, .9, .39], rastros: [.04, .09, .96, .43] })[tab];
  sel = pide && item(pide) ? pide : traigo();
  return {
    html: `${cab('Vestidor', gotas(G.d.perfil.gotas))}<div class="gira" aria-hidden="true"></div><div class="panel">${tabs()}<div class="rejilla rolla">${orden().map(cosa).join('')}</div></div><div class="detalle">${det()}</div>`,
    escena: { modo: 'ropa', lado: 'izq', zona: zona(), ...look(sel), enfoca: foco() }, musica: 'menu', sinMemoria: true, teclas: [['X', 'X', 'Girar'], ['LB RB', 'Q E', 'Pestaña']],
    vivo(e) { el = e; const g = e.querySelector('.gira'); let x0 = null; g.addEventListener('pointerdown', (v) => { x0 = v.clientX; g.setPointerCapture(v.pointerId); }); g.addEventListener('pointermove', (v) => { if (x0 != null) { V.gira(v.clientX - x0); x0 = v.clientX; } }); const f = () => { x0 = null; }; g.addEventListener('pointerup', f); g.addEventListener('pointercancel', f); },
    alFoco(b) { const a = b.dataset.a || ''; if (a.startsWith('toma:') && app.entrada.ultimo !== 'tactil') { clearTimeout(de); de = setTimeout(() => el.isConnected && prueba(a.slice(5)), 130); } },
    nav(d) { if (d === 'extra') { V.gira(330); return true; } return false; }, sale() { clearTimeout(de); }, atras: () => app.ui.ir(volver || 'principal'),
    acc: {
      volver: () => app.ui.atras(), tab(k) { if (k === tab) return; tab = k; app.snd('ui_tab'); sel = traigo(); V.pon(look(sel)); V.acomoda({ zona: zona() }); V.enfoca(foco()); pintaTodo(); el.querySelector('.rejilla').scrollTop = 0; app.ui.foco(el.querySelector(app.entrada.ultimo === 'tactil' ? `[data-k="tab-${k}"]` : '.rejilla .primero') || el.querySelector(`[data-k="tab-${k}"]`), false); },
      // Lo que ya es tuyo se pone al elegirlo. Lo bloqueado primero se prueba; al volver a elegirlo se ofrece conseguirlo.
      async toma(id) {
        clearTimeout(de); const ya = id === sel; prueba(id); const it = item(id);
        if (!tiene(id)) { if (!ya) { app.snd('ui_move'); return; } if (!it.gotas) { app.snd('ui_error'); return; } if (G.d.perfil.gotas < it.gotas) { falta(); return; } app.snd('ui_accept'); if (await app.ui.modal('confirma', { t: `¿Conseguir «${it.nombre}»?`, d: `Cuesta ${num(it.gotas)} gotas y tienes ${num(G.d.perfil.gotas)}. Es para ${o('usarlo', 'usarla')} en el juego.${gratis(id)}`, si: o('Conseguirlo', 'Conseguirla'), no: 'Todavía no', va: true })) compra(); return; }
        if (tab === 'crew') { ch = id; G.d.perfil.char = id; G.guarda(); app.snd('ui_accept'); app.audio.emote(id, 'porra'); V.emote('victoria', 1.6); } else { G.pon(ch, { [PARTE[tab]]: id }); app.snd('ui_equip'); V.emote('pose', 1.5); } app.mesa?.locales[0] && app.mesa.cambia(app.mesa.lista.indexOf(app.mesa.locales[0]), { char: ch, look: G.look(ch) }); pintaTodo();
      },
      compra, falta, real: () => app.ui.modal('producto', { p: { ...item(sel), tipo: tab, agotada: tab === 'gorras' }, aqui: true }),
    },
  };
};

/** La tienda de verdad: cada prenda con su foto, quién la dibujó, el precio en pesos y puesta en tu personaje. */
const tienda = (app) => {
  const V = app.vitrina, ancho = innerWidth > innerHeight, P = [...PLAYERAS.filter((p) => p.real).sort((a, b) => (b.real.artista ? 1 : 0) - (a.real.artista ? 1 : 0)).map((p) => ({ ...p, tipo: 'playeras' })), ...GORRAS.filter((g) => g.real).map((g) => ({ ...g, tipo: 'gorras', agotada: true }))]; let tab = 'playeras', el, de;
  const ver = () => P.filter((p) => p.tipo === tab), look = (id) => ({ char: app.G.d.perfil.char, ...app.G.look(), [PARTE[tab]]: id }), firma = (p) => (p.real.artista ? `Diseño de ${p.real.artista}` : 'Original INKCAP'), lado = (id) => (ver().find((p) => p.id === id)?.luce ? 'vuelta' : 'todo'); // luce: el dibujo grande va atrás
  const tar = (p, i) => `<button class="prod ${i ? '' : 'primero'}" data-f data-a="ve:${p.id}" data-k="t-${p.id}"><span class="fo"><img data-r="${p.tipo}:${p.id}" alt=""></span>${p.agotada ? '<span class="ag">Agotada</span>' : ''}<span class="in"><b>${p.nombre}</b><small>${firma(p)}</small></span><span class="pr">$${p.real.precio}</span></button>`;
  const tabs = () => [['playeras', 'Playeras'], ['gorras', 'Gorras']].map(([k, t]) => `<button class="tab ${k === tab ? 'activa' : ''}" data-tab data-f data-a="tab:${k}" data-k="tt-${k}" data-mudo="1">${t}</button>`).join('');
  return {
    html: `${cab('Tienda INKCAP', `<button class="btn neon chico" data-f data-a="abre" data-k="abre">${ancho ? 'Abrir inkcap.com.mx' : 'Abrir'} ${ico('fuera')}</button>`)}<div class="fila encima" data-e="1"><div class="tabs">${tabs()}</div><p class="lema">Estas prendas existen de verdad. Míralas puestas y conoce a quien las dibujó.</p></div><div class="prods rolla" data-e="2">${ver().map(tar).join('')}</div><p class="fina precios">Precios en pesos mexicanos, revisados el 23 de diciembre de 2026. El que vale es el de la tienda.</p>`,
    escena: { modo: 'personaje', tema: 'rojo', temaFijo: true, rotulo: 'INKCAP', ...look(ver()[0].id), zona: ancho ? [.66, .15, .99, .95] : [.1, .08, .9, .36] }, musica: 'menu', teclas: [['X', 'X', 'Girar'], ['LB RB', 'Q E', 'Pestaña']], vivo(e) { el = e; },
    alFoco(b) { const id = b.dataset.k?.startsWith('t-') && b.dataset.k.slice(2); if (!id) return; clearTimeout(de); de = setTimeout(() => { if (el.isConnected && app.ui.top?.id === 'tienda') { V.pon(look(id)); V.enfoca(lado(id)); } }, 160); }, sale() { clearTimeout(de); }, nav(d) { if (d === 'extra') { V.gira(330); return true; } return false; }, atras: () => app.ui.ir('principal'),
    acc: { volver: () => app.ui.atras(), abre: () => app.web(TIENDA), tab(k) { if (tab === k) return; tab = k; app.snd('ui_tab'); app.ui.pinta(el.querySelector('.tabs'), tabs()); app.ui.pinta(el.querySelector('.prods'), ver().map(tar).join('')); el.querySelector('.prods').scrollTop = 0; V.pon(look(ver()[0].id)); V.enfoca(lado(ver()[0].id)); if (app.entrada.ultimo !== 'tactil') app.ui.foco(el.querySelector('.prod'), false); }, ve: (id) => app.ui.modal('producto', { p: P.find((x) => x.id === id && x.tipo === tab) }) },
  };
};
const producto = (app, { p, aqui }) => {
  const G = app.G, t = G.tieneRopa(p.tipo, p.id), part = PARTE[p.tipo], R = app.retratos, ch = G.d.perfil.char, look = { ...G.look(), [part]: p.id }; let el;
  const V = p.tipo === 'playeras' ? [['Frente', () => R.playera(p.id, 0)], ['Espalda', () => R.playera(p.id, 1)], ['Puesta', () => R.puesta(ch, look)]] : [['Gorra', () => R.gorra(p.id)], ['Puesta', () => R.crew(ch, look, 'feliz')]];
  const pon = (i) => { el.querySelectorAll('.vistas button').forEach((b, k) => b.classList.toggle('activa', k === i)); R.pon(el.querySelector('.fo>img'), V[i][1]); };
  return {
    html: `<div class="hoja prodm"><div class="fo"><img alt="${esc(p.nombre)}"><div class="vistas">${V.map(([n], i) => `<button data-f data-a="vista:${i}" data-k="v${i}" data-s="ui_tab">${n}</button>`).join('')}</div></div><div class="cu"><div class="fila"><div class="etq crece">${p.real.artista ? 'Diseño de' : 'Original'}</div><button class="red" data-f data-a="cierra" data-k="x" aria-label="Cerrar">${ico('x')}</button></div><div class="firma">${p.real.artista || 'INKCAP'}</div><h2>${p.nombre}</h2><p>${p.desc}</p><div class="fila"><span class="pr">$${p.real.precio} <small>MXN</small></span>${p.agotada ? '<span class="chip r">Agotada en la tienda</span>' : ''}</div><button class="btn neon ancho primero" data-f data-a="real" data-k="real">${ico('tienda')} ${p.agotada ? 'Ver la tienda' : 'Verla en la tienda'}</button>${aqui ? '' : `<button class="btn claro ancho" data-f data-a="puesta">${ico('playera')} ${t ? 'Ponérmela en el juego' : p.gotas ? `En el juego: ${num(p.gotas)} gotas` : 'Verla en el Vestidor'}</button>`}<p class="fina">${p.agotada ? 'En el juego sí la puedes usar.' : 'Las tallas y lo que queda se ven en la tienda.'}</p></div></div>`,
    sinMemoria: true, vivo(e) { el = e; pon(p.luce && p.tipo === 'playeras' ? 1 : 0); }, nav(d) { if (d === 'antes' || d === 'sigue') { const n = V.length, i = [...el.querySelectorAll('.vistas button')].findIndex((b) => b.classList.contains('activa')); app.snd('ui_tab'); pon((i + (d === 'sigue' ? 1 : -1) + n) % n); return true; } return false; },
    acc: { vista: (i) => pon(+i), real: () => app.web(paginaDe(p)), puesta() { if (t) { G.pon(ch, { [part]: p.id }); app.ui.aviso(`Ya traes puesta «${p.nombre}»`, { icono: 'ok' }); } app.ui.cierra(); app.ui.ir('ropa', { tab: p.tipo, id: p.id, volver: 'tienda' }); } },
  };
};
export const pantallasRopa = { ropa, tienda, producto };
export { pantallasRopa as ropa, TEMA_DE, RARO };
