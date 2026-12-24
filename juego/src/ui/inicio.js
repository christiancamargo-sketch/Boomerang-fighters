// Portada, menú principal, ajustes, premio diario, misiones, logros, cómo se juega y créditos.
import { ico } from './iconos.js';
import { esc, num } from './nucleo.js';
import { COLORES, PERSONAJE } from '../datos/crew.js';
import { PLAYERAS } from '../datos/ropa.js';
import { CONSEJOS, DIFICULTAD, LATA, ESCENARIO } from '../datos/textos.js';
import { capituloDe, NIVEL, CAPITULOS } from '../historia/historia.js';
import { TECLAS } from '../app/entrada.js';

export const cab = (t, fin = '') => `<div class="cab" data-e="0"><button class="red" data-f data-a="volver" data-k="volver" aria-label="Volver">${ico('izq')}</button><h1>${t}</h1><div class="fin">${fin}</div></div>`;
/** Encabezado de ventana: título, algo opcional y la equis. Se queda fijo cuando la ventana se desliza. */
export const tope = (t, extra = '') => `<div class="fila fijo"><h2 class="crece">${t}</h2>${extra}<button class="red" data-f data-a="cierra" data-k="x" aria-label="Cerrar">${ico('x')}</button></div>`;
export const paso = (k, txt, cls = '') => `<div class="paso ${cls}" data-f data-paso="${k}" data-k="p-${k}" tabindex="0"><button data-d="-1" tabindex="-1" aria-label="Menos">${ico('izq')}</button><b>${txt}</b><button data-d="1" tabindex="-1" aria-label="Más">${ico('der')}</button></div>`;
export const gotas = (n) => `<span class="chip">${ico('gota')}${num(n)}</span>`;
const nombrePremio = (p) => p.tipo === 'crew' ? PERSONAJE[p.id].nombre : p.id;
/** La crew de la portada: quien juega al frente, con su ropa. */
export function crewPortada(G) { const p = G.d.perfil.char, real = PLAYERAS.filter((x) => x.real).map((x) => x.id), l = ['osote', 'michi', 'seri', 'gotita', 'axo', 'pegote'].filter((c) => c !== p).slice(0, 4); return { protagonista: { char: p, ...G.look(p) }, crew: l.map((c, i) => ({ char: c, playera: PERSONAJE[c].playera, gorra: PERSONAJE[c].gorra, r: real[i] })) }; }

/** En el celular, la primera vez se entra derecho a jugar con Osote; el menú espera. */
const estreno = (app) => { const G = app.G.d; return app.entrada.ultimo === 'tactil' && !G.stats.partidas && !G.historia.visto.c0 && !G.historia.visto.saltoTutorial; };
const portada = (app) => ({
  html: `<div class="logo">${app.logo}</div><div class="porlinea" data-e="16"><img data-fija src="${app.marca.logo}" alt="INKCAP"><span>presenta: ponte la gorra.</span></div><div class="fila"><button class="btn neon toca primero" data-f data-a="entra" data-e="20" data-inicio>${app.entrada.ultimo === 'tactil' ? 'Toca para jugar' : 'Dale para jugar'}</button>${estreno(app) ? '<button class="btn chico yase" data-f data-a="menu" data-e="24">Ya sé jugar</button>' : ''}</div>${app.entrada.ultimo === 'tactil' ? '' : '<small class="nota" data-e="24">Cualquier tecla o botón</small>'}`,
  escena: { modo: 'portada', lado: 'izq', ...(innerWidth > innerHeight ? { zona: [.44, .05, .99, .95] } : {}), tema: 'tinta', ...crewPortada(app.G) }, musica: 'menu', atras: false, ayudas: false,
  vivo(el) { el.addEventListener('click', (e) => { if (!e.target.closest('[data-a]')) this.acc.entra(); }); app.audio.stinger('intro'); }, nav(d) { if (d !== 'atras') { this.acc.entra(); } return true; }, acc: { entra() { app.audio.unlock(); app.snd('whistle'); if (estreno(app)) app.nivel('c0'); else app.ui.ir('principal'); }, menu() { app.audio.unlock(); app.snd('whistle'); app.G.d.historia.visto.saltoTutorial = true; app.G.guarda(); app.ui.ir('principal'); } },
});

/** Cada opción pinta el fondo del color de la pantalla a la que lleva, y quien va al frente reacciona. */
const TONO = { historia: ['tinta', 'saludo'], modos: ['uva', 'pose'], wifi: ['cielo', 'saludo'], ropa: ['mango', 'baile'], tienda: ['rojo', 'victoria'], ficha: ['mango'], diario: ['rosa'], reto: ['coral'] };

const principal = (app) => {
  let tono = 'tinta', listo = false;
  const G = app.G, p = G.d.perfil, sig = app.P.siguiente(), cap = sig ? capituloDe(sig.id) : null, reto = app.P.retoHoy(), mis = app.P.misiones(), nuevo = G.d.nuevos.length, hay = app.P.hayDiario(), hechas = mis.filter((m) => m.ok).length, dia = app.P.SEMANA[G.d.diario.racha % 7];
  const op = [['historia', 'libro', 'Historia', sig ? (sig.id === 'c0' ? 'La Tinta Madre: empieza aquí' : `Capítulo ${cap.n}: ${NIVEL[sig.id].nombre}`) : 'La Tinta Madre, completa'], ['modos', 'gorra', 'Jugar', 'Contra la compu o con tus amigos'], ['wifi', 'wifi', 'Sala Wi-Fi', 'Cada quien en su celular'], ['ropa', 'playera', 'Vestidor', 'Arma tu personaje'], ['tienda', 'tienda', 'Tienda INKCAP', 'Las prendas de verdad']];
  const pie = [['practica', 'diana', 'Práctica'], ['ajustes', 'ajustes', 'Ajustes'], ['como', 'ayuda', 'Cómo jugar'], ['logros', 'medalla', 'Logros'], ['creditos', 'info', 'Créditos'], ['completa', 'completa', 'Pantalla']].filter(([a]) => a !== 'completa' || document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  return {
    html: `<div class="logo" data-e="0">${app.logo}</div><nav class="menu">${op.map(([k, i, t, d], n) => `<button class="op ${n < 2 ? 'gr ' : ''}${n === (sig?.id === 'c0' ? 0 : 1) ? 'primero' : ''}" data-f data-a="${k}" data-k="${k}" data-e="${n + 1}">${ico(i)}<span><b>${t}</b><small>${d}</small></span>${k === 'ropa' && nuevo ? `<em class="cuantas">${nuevo} ${nuevo === 1 ? 'nueva' : 'nuevas'}</em>` : ''}</button>`).join('')}</nav>
<button class="ficha der" data-f data-a="ropa" data-k="ficha" data-e="2" aria-label="Vestidor"><span class="foto" style="--c:${COLORES[0].css}"><img data-r="crew:${p.char}:normal:yo" alt=""></span><span><b>${esc(p.nombre)}</b><span class="fila"><span>Nivel ${p.nivel}</span><span class="barra"><i style="--v:${p.nivel >= app.P.NIVEL_MAX ? 1 : p.xp / app.P.xpNivel(p.nivel)}"></i></span><span class="g">${ico('gota')}${num(p.gotas)}</span></span></span></button>
<div class="extras"><button class="extra der ${hay ? 'llama' : ''}" data-f data-a="diario" data-k="diario" data-e="5">${ico(hay ? 'regalo' : hechas === 3 ? 'ok' : 'diana')}<span><b>${hay ? 'Premio del día' : 'Misiones de hoy'}</b><small>${hay ? `Te tocan ${dia.gotas} gotas${dia.prenda ? ' y una prenda' : ''}` : hechas === 3 ? 'Las 3 están hechas' : `Llevas ${hechas} de 3`}</small></span>${hay ? '<i class="punto"></i>' : ''}</button><button class="extra der" data-f data-a="reto" data-k="reto" data-e="6">${ico(reto.hecho ? 'ok' : 'calendario')}<span><b>Reto del día</b><small>${reto.hecho ? 'Ya lo ganaste hoy' : `${reto.regla.n} en ${ESCENARIO[reto.arena].n}`}</small></span></button></div>
<div class="pie">${pie.map(([a, i, t], n) => `<button class="red sube" data-f data-a="${a}" data-k="${a}" data-e="${7 + n}" data-n="${t}" aria-label="${t}">${ico(i)}</button>`).join('')}</div>`,
    escena: { modo: 'portada', lado: 'izq', tema: 'tinta', ...(innerWidth > innerHeight ? { zona: [.42, innerHeight < 480 ? .2 : .13, .99, innerHeight < 480 ? .84 : .85] } : {}), ...crewPortada(G) }, musica: 'menu', atras: () => app.ui.ir('portada'), txtAtras: 'Portada',
    alFoco(b) { const t = TONO[b.dataset.k]; if (t && t[0] !== tono) { tono = t[0]; app.vitrina.tema?.(tono, .45); } if (t?.[1] && listo) app.vitrina.emote?.(t[1], 1.8); listo = true; },
    acc: {
      historia: () => app.ui.ir('mapa', {}), modos: () => app.ui.ir('modos'), wifi: () => app.ui.ir('wifi'), ropa: () => app.ui.ir('ropa'), tienda: () => app.ui.ir('tienda'), ajustes: () => app.ui.modal('ajustes'), como: () => app.ui.modal('como'), logros: () => app.ui.modal('logros'), creditos: () => app.ui.modal('creditos'), async diario() { const h = app.P.hayDiario(); await app.ui.modal('diario'); if (h && !app.P.hayDiario()) app.ui.ir('principal'); },
      practica: () => app.jugar({ modo: 'practica', arena: 'popup', jugadores: [app.yo()] }),
      async reto() { if (await app.ui.modal('reto')) { const m = app.mesaNueva(); m.ajusta(4, 4, 3); app.jugar({ modo: 'diario', arena: reto.arena, semilla: reto.semilla, puntos: reto.puntos, reglas: Object.fromEntries(Object.entries(reto.regla.r).filter(([k]) => !['latas', 'turbo'].includes(k))), latas: reto.regla.r.latas ? [1.4, 2.6] : undefined, vel: reto.regla.r.turbo ? 1.25 : 1, jugadores: m.jugadores() }); } },
    },
  };
};

const reto = (app) => {
  const r = app.P.retoHoy(); return {
    html: `<div class="hoja reto"><div class="postal" style="--c:#ff9f1a;${app.postal(r.arena)}"><span class="chip n">${ico('calendario')}Reto del día</span><h2>${r.regla.n}</h2></div><div class="cu"><p>${r.regla.d}</p><p>En ${ESCENARIO[r.arena].n}, tú contra tres bots. Gana quien junte ${r.puntos} puntos.</p>${r.hecho ? `<p class="listo">${ico('ok')} Ya lo ganaste hoy. Mañana hay otro.</p>` : `<p class="listo">${ico('gota')} Ganarlo da 80 gotas, una vez al día.</p>`}<div class="fila"><button class="btn neon crece primero" data-f data-a="va">${r.hecho ? 'Repetirlo' : 'Entrarle'}</button><button class="btn claro" data-f data-a="cierra">Luego</button></div></div></div>`,
    acc: { va: () => app.ui.cierra(true) },
  };
};

const diario = (app) => {
  const P = app.P; let el, dio = null;
  const cu = () => {
    const d = app.G.d.diario, hay = P.hayDiario(), i = hay ? d.racha % 7 : (d.racha - 1 + 7) % 7, mis = P.misiones();
    return `<div class="semana">${P.SEMANA.map((s, n) => { const ya = n < i || (n === i && !hay), a = n === i && hay; return `<div class="${a ? 'hoy' : ya ? 'ya' : ''} ${dio && n === i ? 'sello' : ''}"><span>${n === i ? 'Hoy' : `Día ${n + 1}`}</span>${ico(ya ? 'ok' : s.prenda ? 'gorra' : 'gota')}<b>${s.gotas}</b>${s.prenda ? '<small>y una prenda</small>' : ''}</div>`; }).join('')}</div>
${hay ? `<button class="btn neon ancho primero" data-f data-a="cobra" data-k="cobra" data-s="ui_coins">${ico('gota')} Recoger ${P.SEMANA[i].gotas} gotas</button>` : `<p class="listo">${ico('ok')} ${dio ? `Van +${dio.gotas} gotas${dio.prenda ? ' y una prenda nueva a tu vestidor' : ''}. ` : 'Ya recogiste el de hoy. '}Mañana hay más.</p>`}
<p class="fina">Si un día no vienes, no pierdes nada: sigues donde te quedaste.</p>
<h3>Misiones de hoy</h3><div class="misiones">${mis.map((m) => `<div class="${m.ok ? 'ok' : ''}">${ico(m.ok ? 'ok' : 'diana')}<div class="crece"><b>${m.txt}</b><div class="barra"><i style="--v:${m.va / m.n}"></i></div></div><span class="num">${m.va}/${m.n}</span><span class="chip">${ico('gota')}${m.gotas}</span></div>`).join('')}</div>${hay ? '' : '<button class="btn neon ancho primero" data-f data-a="cierra" data-k="cobra">Listo</button>'}`;
  };
  return {
    html: `<div class="hoja diario">${tope('Premio del día')}<div id="di" class="col">${cu()}</div></div>`, sinMemoria: true, vivo(e) { el = e; },
    acc: { cobra() { dio = P.cobraDiario(); if (!dio) return; app.snd('ui_unlock'); if (dio.prenda) app.ui.aviso('Prenda nueva en tu vestidor', { icono: 'gorra', img: `data-r="${dio.prenda.tipo}:${dio.prenda.id}"` }); app.ui.pinta(el.querySelector('#di'), cu()); } },
  };
};

const ajustes = (app) => {
  const a = app.G.aj, pc = (v) => (v ? `${Math.round(v * 100)}%` : 'Apagado'), Q = ['auto', 'alta', 'media', 'baja'], QN = { auto: 'Automática', alta: 'Alta', media: 'Media', baja: 'Ligera' }, SN = { 0: 'Nada', 0.5: 'Poca', 1: 'Normal' }, enPartida = !!app.sesion;
  const cam = (k, st) => (d) => { a[k] = Math.max(0, Math.min(1, Math.round((a[k] + d * st) * 20) / 20)); app.aplicaAjustes(); app.G.guarda(); re(); if (k === 'voces') app.audio.emote(app.G.d.perfil.char, 'risa'); }; let el; const fila = (t, x) => `<div class="fila renglon"><b class="crece">${t}</b><div>${x}</div></div>`;
  const sw = (k, t, d) => `<button class="sw ${a[k] ? 'si' : ''}" data-f data-a="sw:${k}" data-k="sw-${k}" data-mudo="1"><div><b>${t}</b><small>${d}</small></div><i></i></button>`;
  const cu = () => `${fila('Música', paso('musica', pc(a.musica), 'primero'))}${fila('Efectos', paso('efectos', pc(a.efectos)))}${fila('Voces', paso('voces', pc(a.voces)))}${fila('Calidad de imagen', paso('calidad', QN[a.calidad]))}${fila('Sacudida de cámara', paso('sacudida', SN[a.sacudida] || 'Normal'))}<div class="par">${sw('vibra', 'Vibración', 'En el celular y en los controles')}${sw('movimiento', 'Animaciones de menú', 'Apágalas si te marean')}</div>`;
  const re = () => app.ui.pinta(el.querySelector('#aj'), cu());
  return {
    html: `<div class="hoja" style="width:calc(var(--u)*58)">${tope('Ajustes')}<div class="campo" style="margin-bottom:calc(var(--u)*1.2)"><span class="etq">Tu nombre en el juego</span><input data-f maxlength="14" value="${esc(app.G.d.perfil.nombre)}" aria-label="Tu nombre" autocomplete="off" spellcheck="false"></div><div id="aj" class="col">${cu()}</div>${enPartida ? '' : `<div class="fila" style="margin-top:calc(var(--u)*1.4)"><button class="btn claro chico" data-f data-a="borra">Borrar mi avance</button><span class="crece"></span><small class="fina">Todo se guarda en este aparato.</small></div>`}</div>`,
    vivo(e) { el = e; const i = e.querySelector('input'); i.addEventListener('change', () => { const v = i.value.trim().slice(0, 14); app.G.d.perfil.nombre = v || 'Jugador'; i.value = app.G.d.perfil.nombre; app.G.guarda(); }); }, sale() { const b = app.ui.top?.id === 'principal' && app.ui.top.el.querySelector('.ficha b'); if (b) b.textContent = app.G.d.perfil.nombre; }, sinMemoria: true,
    acc: { musica: cam('musica', .1), efectos: cam('efectos', .1), voces: cam('voces', .1), calidad(d) { a.calidad = Q[(Q.indexOf(a.calidad) + d + 4) % 4]; app.aplicaAjustes(); app.G.guarda(); re(); }, sacudida(d) { const l = [0, .5, 1]; a.sacudida = l[Math.max(0, Math.min(2, l.indexOf(a.sacudida) + d))] ?? 1; app.aplicaAjustes(); app.G.guarda(); re(); }, sw(k) { a[k] = !a[k]; app.snd(a[k] ? 'ui_on' : 'ui_off'); app.aplicaAjustes(); app.G.guarda(); re(); if (k === 'vibra' && a[k]) app.entrada.vibra(60, .7); }, async borra() { if (await app.ui.modal('confirma', { t: '¿Borrar todo tu avance?', d: 'Se pierden los niveles, la ropa y los sellos guardados en este aparato. No se puede deshacer.', si: 'Borrar todo' })) { app.G.borra(); app.ui.cierra(); app.ui.ir('portada'); } } },
  };
};
const confirma = (app, { t, d, si = 'Sí', no = 'Mejor no', va = false }) => ({ html: `<div class="hoja" style="width:calc(var(--u)*46)"><h2 class="tt">${t}</h2><p style="margin:calc(var(--u)*1) 0 calc(var(--u)*1.8)">${d}</p><div class="fila dobla"><button class="btn crece ${va ? 'neon primero' : ''}" data-f data-a="si">${si}</button><button class="btn claro crece ${va ? '' : 'primero'}" data-f data-a="no">${no}</button></div></div>`, sinMemoria: true, acc: { si: () => app.ui.cierra(true), no: () => app.ui.cierra(false) }, atras: () => app.ui.cierra(false) });
/** La tienda en línea es para mayores de 18: se sale del juego solo con esta confirmación. */
const salirWeb = (app, { u }) => ({ html: `<div class="hoja" style="width:calc(var(--u)*50)"><div class="etq">Vas a salir del juego</div><h2 class="tt" style="margin:.25em 0 .35em">¿Tienes 18 años o más?</h2><p style="margin-bottom:calc(var(--u)*1.6)">La tienda en línea de INKCAP es para mayores de 18 y ahí se paga con dinero de verdad. Si eres menor, pídele a tu mamá, a tu papá o a quien te cuide que la abra.</p><div class="fila dobla"><button class="btn crece" data-f data-a="si">Sí, abrir ${esc(new URL(u).hostname.replace(/^www\./, ''))} ${ico('fuera')}</button><button class="btn claro crece primero" data-f data-a="no">Seguir jugando</button></div></div>`, sinMemoria: true, acc: { si: () => app.ui.cierra(true), no: () => app.ui.cierra(false) }, atras: () => app.ui.cierra(false) });

const logros = (app) => {
  const L = app.P.LOGROS, g = app.G.d, s = g.stats, tengo = (l) => !!g.logros[l.id]; return {
    html: `<div class="hoja" style="width:calc(var(--u)*74)">${tope('Logros', `<span class="chip">${ico('medalla')}${L.filter(tengo).length} de ${L.length}</span>`)}<div class="logros">${[...L].sort((a, b) => tengo(b) - tengo(a)).map((l) => { const [va, de] = l.v(s, g); return `<div class="${tengo(l) ? 'si' : ''}">${ico('medalla')}<div class="crece"><b>${l.n}</b><small>${l.d}</small>${tengo(l) || de < 2 ? '' : `<div class="fila"><div class="barra crece"><i style="--v:${Math.min(1, va / de)}"></i></div><span class="num">${num(Math.min(va, de))}/${num(de)}</span></div>`}</div></div>`; }).join('')}</div><h3>Tus números</h3><div class="cifras">${[['Partidas', s.partidas], ['Ganadas', s.ganadas], ['Gorrazos', s.kos], ['Caídas', s.caidas], ['Gorras desviadas', s.desvios], ['Goles', s.goles || 0], ['Copas', s.copas], ['Mejor oleada', s.aguante]].map(([a, b]) => `<div><b class="num">${num(b)}</b><span>${a}</span></div>`).join('')}</div></div>`,
  };
};

const como = (app) => {
  const u = app.entrada.ultimo, k = (...l) => l.map((x) => `<kbd${/^[ABXY]$/.test(x) && u === 'mando' ? ` class="b${x}"` : ''}>${x}</kbd>`).join('');
  const F = u === 'mando' ? [['Moverte', k('Palanca izquierda')], ['Lanzar', k('X', 'RT'), 'Déjalo apretado y la gorra va más lejos.'], ['Golpe', k('B'), 'Desvía gorras. Sin gorra, empuja.'], ['Dash', k('A')], ['Burla', k('Y'), 'Baila cerca de un rival: si terminas, tu siguiente tiro sale a tope.']]
    : u === 'tactil' ? [['Moverte', '<b>Arrastra del lado izquierdo</b>'], ['Lanzar', k('LANZA'), 'Arrástralo para apuntar. Déjalo apretado y la gorra va más lejos.'], ['Golpe', k('GOLPE'), 'Desvía gorras. Sin gorra, empuja.'], ['Dash', k('DASH')], ['Burla', k('BURLA'), 'Baila cerca de un rival: si terminas, tu siguiente tiro sale a tope.']]
    : [['Moverte', `${k('W', 'A', 'S', 'D')}<i>o</i>${k('Flechas')}`], ['Lanzar', `${k('Clic izquierdo')}<i>o</i>${k('Espacio')}`, 'Déjalo apretado y la gorra va más lejos.'], ['Golpe', `${k('Clic derecho')}<i>o</i>${k('E')}`, 'Desvía gorras. Sin gorra, empuja.'], ['Dash', k('Shift')], ['Burla', k('F'), 'Baila cerca de un rival: si terminas, tu siguiente tiro sale a tope.']];
  const fut = app.sesion?.o.cfg.mode === 'cascarita', PASOS_FUT = ['Mete el balonzote en la portería del otro equipo.', 'Muévelo con el cuerpo, con el golpe o, mejor, a gorrazos. Con la gorra cargada sale un cañonazo.', 'De regreso, tu gorra jala el balón hacia ti.', 'A quien tumbas se levanta en dos segundos y medio. Aprovecha.', 'Se acaba al llegar a los goles o a los 2 minutos. ¿Empate? Gol de oro.'];
  return {
    html: `<div class="hoja" style="width:calc(var(--u)*80)">${tope(fut ? 'Cómo se juega la Cascarita' : 'Cómo se juega')}<div class="como"><div class="col">${fut ? `<ol class="pasos">${PASOS_FUT.map((t) => `<li>${t}</li>`).join('')}</ol>` : `<ol class="pasos"><li>Lanza tu gorra. Un gorrazo y el rival va para fuera.</li><li>La gorra regresa sola. Atrápala, o llámala con el mismo botón.</li><li>De regreso también pega: ponte del otro lado del rival.</li><li>Sin gorra no lanzas, pero tu golpe empuja. Y hay huecos.</li><li>Pégale a la gorra que te lanzan y se la devuelves a su dueño.</li></ol>`}<p class="consejo"><b>Consejo:</b> ${CONSEJOS[Math.random() * CONSEJOS.length | 0]}</p>${app.sesion ? '' : `<button class="btn neon ancho primero" data-f data-a="practica">${ico('diana')} Probarlo en Práctica</button>`}</div><div class="col"><h3>Controles</h3><div class="teclas">${F.map(([a, b, c]) => `<div><span>${a}${c ? `<small>${c}</small>` : ''}</span><span>${b}</span></div>`).join('')}</div><h3>Latas de técnica</h3><div class="latas">${Object.values(LATA).map((l) => `<div><b>${l.n}</b> ${l.d}</div>`).join('')}</div></div></div></div>`,
    acc: { practica() { app.ui.cierra(); app.jugar({ modo: 'practica', arena: 'popup', jugadores: [app.yo()] }); } },
  };
};

const creditos = (app) => ({ html: `<div class="hoja" style="width:calc(var(--u)*56)"><div class="fila fijo"><div class="logo" style="width:calc(var(--u)*22)">${app.logo}</div><span class="crece"></span><button class="red primero" data-f data-a="cierra" aria-label="Cerrar">${ico('x')}</button></div><p>Un juego de <b>INKCAP</b>, colectivo mexicano de diseño. Diseñado por artistas, hecho en México.</p><h3>Quién dibujó las playeras</h3><div class="artistas">${PLAYERAS.filter((p) => p.real?.artista).map((p) => `<div><img data-r="playeras:${p.id}" alt=""><span><b>${p.real.artista}</b><small>«${p.nombre}»</small></span></div>`).join('')}</div><p class="fina">Motor 3D: three.js (licencia MIT). Tipografías: Barlow y Permanent Marker (licencias SIL OFL y Apache 2.0). Los personajes del juego son originales y no representan a ninguna persona.</p></div>` });

export const inicio = { portada, principal, reto, diario, ajustes, confirma, salirWeb, logros, como, creditos };
export { nombrePremio, DIFICULTAD, CAPITULOS };
