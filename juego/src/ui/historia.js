// Historia: mapa de tintas, ficha de nivel, diálogos, viñetas, entrada de jefe y cartilla de sellos.
import { ico } from './iconos.js';
import { esc } from './nucleo.js';
import { cab, paso } from './inicio.js';
import { bloquePremio, animaPremio, devTxt } from './partida.js';
import { derrota, olvida } from './derrota.js';
import { CAPITULOS, NIVEL, VOZ, JEFES, EXTRA, capituloDe, TITULO } from '../historia/historia.js';
import { NIVELES } from '../sim/index.js';
import { PERSONAJE, COLORES } from '../datos/crew.js';
import { DIFICULTAD } from '../datos/textos.js';
import { GORRA, PLAYERA } from '../datos/ropa.js';

const TEC = ['popup', 'grafiti', 'tatuaje', 'sticker', 'acuarela', 'bordado', 'serigrafia'];
const deCap = (n) => NIVELES.filter((x) => x.cap === n), sellos = (s) => `<span class="sellos">${s.map((v) => ico('sello', v ? 'si' : '')).join('')}</span>`;
export const RETOS = (id) => { const st = NIVELES.find((n) => n.id === id), x = st.extra; return ['Completa el nivel', x ? EXTRA[x.type]?.(x.value) || 'Objetivo extra' : 'Completa cada paso', st.type === 'cascarita' ? 'Que no te metan ni un gol' : 'Sin que te tiren ni una vez']; };

const mapa = (app, { cap } = {}) => {
  const P = app.P, sig = P.siguiente(), H = app.G.d.historia; let n = cap ?? (sig ? sig.cap : 6), el; const abierto = (k) => P.abierto(deCap(k)[0].id), hecho = (k) => P.pasado(deCap(k).at(-1).id);
  const nodos = CAPITULOS.map((c, k) => ({ color: c.color, tecnica: TEC[k], gorra: c.gorra || undefined, estado: hecho(k) ? 'hecho' : abierto(k) ? 'actual' : 'cerrado' }));
  /* sin nivel siguiente, el marcado es el primero del capítulo al que le falta un sello */ const toca = () => sig?.id ?? deCap(n).find((x) => P.sellosDe(x.id).some((v) => !v))?.id;
  const fila = (st, i) => { const ab = P.abierto(st.id), s = P.sellosDe(st.id), N = NIVEL[st.id]; return `<button class="${ab ? '' : 'cerrado'} ${st.boss ? 'jefe' : ''} ${toca() === st.id ? 'primero' : ''}" data-f data-a="${ab ? 've' : 'cerrado'}:${st.id}" data-k="${st.id}"><span class="nn">${ab ? (st.boss ? ico('corona') : i + 1) : ico('candado')}</span><span class="crece">${N.nombre}</span>${ab ? sellos(s) : ''}</button>`; };
  const panel = () => { const c = CAPITULOS[n], ab = abierto(n); return `<div class="etq" style="color:${c.color};opacity:1">${n ? `Capítulo ${n}` : 'Prólogo'} · ${c.lugar}</div><h2>${c.nombre}</h2><p>${ab ? c.lema : n === 1 ? 'Termina el prólogo para abrir este capítulo.' : `Se abre cuando recuperes: ${CAPITULOS[n - 1].tinta}.`}</p><div class="niv">${deCap(n).map(fila).join('')}</div>`; };
  const tiras = () => CAPITULOS.map((c, k) => `<button class="tab ${k === n ? 'activa' : ''} ${abierto(k) ? '' : 'cerrado'}" data-tab data-f data-a="cap:${k}" data-k="cap${k}" data-mudo="1" style="--c:${c.color}" aria-label="${c.nombre}">${k || 'P'}</button>`).join('');
  const va = (k, dir) => { if (k < 0 || k > 6 || k === n) return; n = k; app.snd('ui_tab'); app.vitrina.alNodo?.(k); el.querySelectorAll('.tiras .tab').forEach((t, i) => t.classList.toggle('activa', i === k)); const p = el.querySelector('.capitulo'); app.ui.pinta(p, panel()); p.animate?.([{ transform: `translateX(${dir * 1.4}em)`, opacity: .3 }, { transform: 'none', opacity: 1 }], { duration: app.movimiento ? 220 : 1, easing: 'cubic-bezier(.2,.9,.25,1)' }); };
  const total = P.totalSellos(), px = P.PREMIOS_SELLOS.find(([k]) => k > total); return {
    html: `${cab(TITULO, `<span class="chip">${ico('sello')}${total} de 75</span>${px ? `<span class="chip n">Premio a los ${px[0]}</span>` : ''}`)}<div class="placa capitulo der" data-e="2">${panel()}</div><div class="tiras" data-e="3">${tiras()}</div>`,
    escena: { modo: 'mapa', tema: 'noche', nodos, en: n, mira: n, zona: innerWidth > innerHeight ? [.02, .14, .6, .84] : [.04, .1, .96, .42], heroe: { char: app.G.d.perfil.char, ...app.G.look() } }, musica: 'historia', teclas: [['LB RB', 'Q E', 'Capítulo']], vivo(e) { el = e; if (H.dificultad == null) H.dificultad = 'normal'; },
    atras: () => app.ui.ir('principal'), acc: { volver: () => app.ui.atras(), cap: (k) => va(+k, Math.sign(+k - n)), cerrado() { app.snd('ui_error'); app.ui.aviso('Termina el nivel anterior para abrir este', { icono: 'candado' }); }, ve: (id) => app.ui.modal('nivel', { id }) },
  };
};

const nivel = (app, { id }) => {
  const st = NIVELES.find((n) => n.id === id), c = capituloDe(id), N = NIVEL[id], s = app.P.sellosDe(id), H = app.G.d.historia, D = ['facil', 'normal', 'dificil'], R = RETOS(id); let el; const J = () => app.coop || (app.coop = [app.yo()]); { const y = app.yo(), l = J(); if (!l.some((j, i) => i && j.char === y.char)) l[0].char = y.char; l.forEach((j) => { j.look = app.G.look(j.char); }); } /* entre niveles pudieron pasar al vestidor: se entra con lo que traen puesto hoy */
  const cu = () => `<div class="etq" style="color:${c.color === '#ccff00' ? '#5b7300' : c.color};opacity:1">${st.boss ? 'Jefe' : c.nombre}</div><h2>${N.nombre}</h2><p>${N.meta}.</p><div class="retos" style="--c:#4f9a00">${R.map((t, i) => `<div>${ico('sello', s[i] ? 'si' : '')}<span>${t}</span></div>`).join('')}</div>${id === 'c0' ? '' : `<div class="fila"><b class="num crece" style="font-size:calc(var(--u)*1.5)">Dificultad</b><div style="width:calc(var(--u)*19)">${paso('dif', DIFICULTAD[H.dificultad]?.n || 'Normal')}</div></div>`}<div class="fila"><b class="num crece" style="font-size:calc(var(--u)*1.5)">Jugadores</b>${J().map((j) => `<span class="foto chica" style="--c:${j.color}"><img data-r="crew:${j.char}" alt=""></span>`).join('')}${J().length < 4 && id !== 'c0' ? `<button class="red" data-f data-a="mas" data-k="mas" aria-label="Sumar a alguien">${ico('mas')}</button>` : ''}${J().length > 1 ? `<button class="red" data-f data-a="menos" data-k="menos" aria-label="Quitar">${ico('x')}</button>` : ''}</div><div class="fila"><button class="btn neon crece primero" data-f data-a="jugar" data-k="jugar">Jugar</button><button class="btn claro" style="--papel:var(--papel2)" data-f data-a="cierra">Volver</button></div>${id === 'c0' && !app.P.pasado('c0') ? '<button class="btn claro chico" style="--papel:var(--papel2)" data-f data-a="salta">Ya sé jugar, saltar</button>' : ''}`;
  const re = () => app.ui.pinta(el.querySelector('.cu'), cu());
  return {
    html: `<div class="hoja nivel" style="--c:${c.color}"><div class="fo" style="${app.postal(st.arena)}">${st.boss ? `<img data-r="jefe:${st.boss}" alt="">` : ''}</div><div class="cu">${cu()}</div></div>`, vivo(e) { el = e; },
    acc: { dif(d) { delete H.vuelve; H.dificultad = D[Math.max(0, Math.min(2, D.indexOf(H.dificultad) + d))]; app.G.guarda(); re(); }, async mas() { if (await app.ui.modal('sumaCoop')) re(); }, menos() { app.coop.pop(); if (app.coop.length === 1) app.coop[0].dev = 't1'; re(); }, jugar() { app.ui.cierra(); app.nivel(id, { jugadores: id === 'c0' ? [app.yo()] : J().map((j, i) => ({ ...j, i })) }); }, salta() { app.G.d.historia.visto.saltoTutorial = true; app.G.d.historia.visto.intro = true; app.G.guarda(); app.ui.cierra(); app.ui.ir('mapa', { cap: 1 }); } },
  };
};
/** Sumar una segunda, tercera o cuarta persona a la historia en la misma pantalla. */
const sumaCoop = (app) => { const J = app.coop, dos = J.length === 1; let fase = dos ? 0 : 1, el; const tit = () => (`Jugador ${fase ? J.length + 1 : 1}: escoge tu control`); const l = () => app.entrada.disponibles().filter((d) => d.id !== 'tactil' || !J.some((j) => j.dev === 'tactil')).map((d) => { const uso = fase && J.some((j) => j.dev === d.id); return `<button class="sw" style="background:var(--papel2)${uso ? ';opacity:.4' : ''}" ${uso ? 'disabled' : 'data-f'} data-a="dev:${d.id}">${ico(devTxt(d.id)[0])}<div><b>${d.nombre}</b></div></button>`; }).join('');
  const toma = (dev) => { if (!fase) { J[0].dev = dev; fase = 1; app.snd('ui_equip'); el.querySelector('h2').textContent = tit(); app.ui.pinta(el.querySelector('.col'), l()); return; } if (J.some((j) => j.dev === dev)) { app.snd('ui_error'); return; } const lib = app.G.crew().filter((c) => !J.some((j) => j.char === c)), char = lib[Math.random() * lib.length | 0]; J.push({ i: J.length, kind: 'human', dev, char, look: app.G.look(char), color: COLORES[J.length].css, nombre: `Jugador ${J.length + 1}`, team: 0, local: true }); app.snd('ui_unlock'); app.ui.cierra(true); };
  return { html: `<div class="hoja" style="width:calc(var(--u)*44)"><h2 style="font-size:calc(var(--u)*3.2)">${tit()}</h2><p style="margin:calc(var(--u)*.7) 0 calc(var(--u)*1.2)">Aprieta lanzar en tu control, o elígelo aquí. Caben cuatro personas en esta pantalla.</p><div class="col" style="gap:calc(var(--u)*.6)">${l()}</div></div>`, vivo(e) { el = e; }, nav(d, ev) { if ((d === 'ok' && (ev?.mando != null || ev?.code === 'Space')) || (d === 'extra' && ev?.mando != null)) { toma(ev.mando != null ? `m${ev.mando}` : 't1'); return true; } return false; }, acc: { dev: toma } }; };

/** Diálogo con bustos, letra por letra y balbuceo. */
const dialogo = (app, { l }) => {
  let el, k = -1, voz = null, t = 0, listo = false; const lados = {}; let turno = 0; const lado = (q) => { if (!(q in lados)) lados[q] = q === 'lienzo' ? 'a' : (turno++ % 2 ? (Object.values(lados).includes('b') ? 'a' : 'b') : 'b'); return lados[q]; };
  const sigue = () => {
    if (k >= 0 && !listo) { listo = true; voz?.stop?.(); el.querySelector('.tx').textContent = l[k][2]; el.querySelector('.globo').classList.add('fin'); return; } if (++k >= l.length) { voz?.stop?.(); app.ui.cierra(true); return; } const [q, ex, tx] = l[k], v = VOZ[q] || { nombre: PERSONAJE[q].nombre, color: PERSONAJE[q].color }, s = lado(q), g = el.querySelector('.globo'), b = { a: el.querySelector('.busto.a'), b: el.querySelector('.busto.b') };
    el.querySelectorAll('.busto').forEach((x) => x.classList.remove('habla')); if (q !== 'narrador') { const im = nuevo(q, ex); if (im) { b[s].innerHTML = im; app.ui._imgs(b[s]); b[s].classList.add('ve', 'habla'); } else b[s].classList.remove('ve'); } g.classList.toggle('der', s === 'b'); g.classList.remove('fin'); const qn = g.querySelector('.quien'); qn.textContent = v.nombre; qn.style.setProperty('--c', `color-mix(in srgb, ${v.color} 72%, #fff)`); qn.hidden = !v.nombre; g.querySelector('.tx').textContent = ''; g.querySelector('.tx').setAttribute('aria-label', tx); t = 0; listo = false; voz = q === 'narrador' ? null : app.audio.babble(PERSONAJE[q] ? q : 'generico', tx); };
  const nuevo = (q, ex) => (PERSONAJE[q] ? `<img data-r="crew:${q}:${ex}" alt="">` : q === 'don' ? `<img data-r="crew:generico:${ex}" alt="">` : q === 'tendero' ? `<div class="tendero"><img src="${app.marca.logo}" alt=""></div>` : `<img data-r="jefe:${q === 'calcomania' ? 'calaca' : q}:${ex}" alt="">`);
  return {
    html: `<div class="busto a"></div><div class="busto b"></div><div class="globo"><div class="quien"></div><p class="tx" aria-live="polite"></p><span class="sig">${ico('der')}</span></div><button class="btn chico claro saltar" data-a="saltar">Saltar ${ico('der')}</button>`, ayudas: false,
    vivo(e) { el = e; e.addEventListener('pointerdown', (v) => { if (!v.target.closest('.saltar')) sigue(); }); sigue(); }, nav(d) { if (d === 'atras' || d === 'inicio') { voz?.stop?.(); app.ui.cierra(true); } else if (d === 'ok' || d === 'der') sigue(); return true; }, cuadro(dt) { if (k < 0 || listo || k >= l.length) return; t += dt; const tx = l[k][2], n = Math.min(tx.length, Math.floor(t * 46)); const p = el.querySelector('.tx'); if (p.textContent.length !== n) p.textContent = tx.slice(0, n); if (n >= tx.length) { listo = true; el.querySelector('.globo').classList.add('fin'); } }, acc: { saltar() { voz?.stop?.(); app.ui.cierra(true); } },
  };
};

/** Escenas de apertura y final: avanzan solas, un toque pasa al siguiente letrero y Saltar las termina. */
const vineta = (app, { l }) => {
  let el, k = -1, n = 0, t = 0; const barra = (i, v) => el.querySelectorAll('.tramos i')[i]?.style.setProperty('--k', v);
  const letrero = (x) => { t = 0; const c = el.querySelector('.cap'), s = c.querySelector('span'); s.textContent = x; c.animate?.([{ translate: '-50% 1.2em', opacity: 0 }, { translate: '-50% 0', opacity: 1 }], { duration: app.movimiento ? 340 : 1, easing: 'cubic-bezier(.2,.9,.25,1)' }); };
  const escena = () => { if (++k >= l.length) { k = l.length - 1; P.fin(); return; } for (let i = 0; i < k; i++) barra(i, 1); n = 0; app.snd('page'); app.cine.pon(l[k].arte); letrero(l[k].txt[0][1]); };
  const flash = () => { const f = document.createElement('div'); f.className = 'flash'; el.append(f); setTimeout(() => f.remove(), 700); };
  const P = {
    listo: null, html: `<div class="tramos" aria-hidden="true">${l.map(() => '<i></i>').join('')}</div><div class="cap" aria-live="polite"><span></span>${ico('der')}</div><button class="btn chico claro saltar" data-a="saltar">Saltar ${ico('der')}</button>`, ayudas: false, musica: 'historia',
    vivo(e) { el = e; e.addEventListener('pointerdown', (v) => { if (!v.target.closest('.saltar')) P.sig(); }); escena(); },
    sig() { if (k >= 0 && t < .35) return; const q = l[k].txt[n + 1]; if (q) app.cine.pon(l[k].arte, q[0]); else escena(); },
    fin() { const f = P.listo; P.listo = null; f?.(); },
    nav(d) { if (d === 'atras' || d === 'inicio') P.fin(); else if (d === 'ok' || d === 'der') P.sig(); return true; },
    cuadro(dt) { t += dt; const C = app.cine; if (!C.on || k < 0) return; const L = l[k].txt; if (C.rayos) { C.rayos = 0; flash(); } if (L[n + 1] && C.t >= L[n + 1][0]) letrero(L[++n][1]); barra(k, Math.min(1, C.t / C.dura)); if (C.acabo && t > 1.1 + L[n][1].length * .045) escena(); },
    sale() { app.cine.quita(); }, acc: { saltar: () => P.fin() },
  }; return P;
};

/** Entrada del jefe, como video casero: REC, hora y tercio inferior. */
const jefe = (app, { b }) => { const J = JEFES[b]; let t = 0, el; const fin = () => { if (t > .4) app.ui.cierra(true); }; return { clase: 'sinf', ayudas: false, html: `<div class="vhs"><div class="rec">REC</div><div class="hora">3:14 A.M.</div><div class="tercio"><i>${esc(J.invita)}</i><br><h2>${J.nombre}</h2><br><p>${J.linea}</p></div></div>`, vivo(e) { el = e; e.addEventListener('pointerdown', fin); app.audio.emote('generico', 'risa'); }, nav(d) { fin(); return true; }, cuadro(dt) { t += dt; el.querySelector('.hora').textContent = `3:14:${String(7 + (t | 0)).padStart(2, '0')} A.M.`; if (t > 4) app.ui.cierra(true); } }; };

const finNivel = (app, { id, r, ok, g, premio }) => {
  const N = NIVEL[id], st = NIVELES.find((n) => n.id === id), i = NIVELES.indexOf(st), sig = NIVELES[i + 1], s = r.result.stars, R = RETOS(id), pr = premio && { ...premio, gotas: premio.gotas + (g?.gotas || 0), premios: [...(premio.premios || []), ...(g?.premios || [])] };
  const uno = r.jugadores.filter((j) => j.kind !== 'bot').length < 2, gente = r.jugadores.filter((j) => !j.team).map((j) => ({ char: j.char, look: j.look, color: j.color, nombre: j.nombre, lugar: 1 })), zona = { zona: innerWidth > innerHeight ? [.5, ok ? .03 : .1, 1, ok ? .99 : .93] : [.04, .03, .96, ok ? .49 : .54] };
  // «En tranqui» es para pasar el nivel que se atoró, no una condena: si ya lo ganaste sin sudar, el que sigue regresa a como venías
  const H = app.G.d.historia, sudo = r.cuenta.reduce((a, c, k) => a + (r.jugadores[k]?.kind === 'bot' ? 0 : c.caidas), 0) > r.jugadores.filter((j) => j.kind !== 'bot').length; let sube = '';
  if (ok && H.vuelve && !sudo) { H.dificultad = H.vuelve; delete H.vuelve; app.G.guarda(); if (sig) sube = `<span class="nboc">El que sigue, en ${DIFICULTAD[H.dificultad].n}</span>`; }
  // Se acabó la historia, no el juego: se dice qué falta y el botón grande lleva a buscarlo
  const tot = app.P.totalSellos(), todos = NIVELES.length * 3, busca = ok && !sig && tot < todos, px = app.P.PREMIOS_SELLOS.find(([k]) => k > tot)?.[0], va = (px || todos) - tot; if (busca) sube = `<span class="nboc">${va === 1 ? '1 sello más' : `${va} sellos más`} y ${px ? 'hay premio' : 'llenas la cartilla'}</span>`;
  const faltan = (c) => deCap(c).some((n) => app.P.sellosDe(n.id).some((v) => !v)), leFalta = () => (!g?.primera && faltan(st.cap) ? st.cap : CAPITULOS.find((c) => faltan(c.n))?.n ?? st.cap); // quien repite se queda en su capítulo hasta llenarlo
  if (ok) olvida(id); const D = ok ? null : derrota(app, { id, razon: r.result.reason, uno, pista: N.pista, gente: gente.length });
  return {
    html: `<div class="lado"><div class="etq" style="opacity:1" data-e="0">${N.nombre}${ok ? sube : D.sello}</div><h1 data-e="0" class="${ok && st.boss ? 'larga' : ''}">${ok ? (st.boss ? '¡Tinta recuperada!' : '¡Listo!') : D.titulo}</h1>${ok ? `<div class="sello3" data-e="1">${s.map((v, k) => `<div class="${v ? 'si' : ''}" style="--n:${k}">${ico('sello')}${R[k]}</div>`).join('')}</div>` : D.html}${bloquePremio(app, pr)}<div class="fila" data-e="${ok ? 8 : 1}">${ok && sig ? `<button class="btn neon primero" data-f data-a="sig" data-inicio>Siguiente ${ico('der')}</button>` : ''}${busca ? `<button class="btn neon primero" data-f data-a="mapa" data-inicio>Buscar sellos ${ico('der')}</button>` : ''}${ok ? `<button class="btn ${sig || busca ? '' : 'neon primero'}" data-f data-a="otra" ${sig || busca ? '' : 'data-inicio'}>${ico('otra')} Repetir</button>` : D.fila}${busca ? '' : '<button class="btn" data-f data-a="mapa">Mapa</button>'}</div></div>${ok ? '' : D.capa}`, clase: 'p-resultado',
    escena: ok ? { modo: 'resultado', lado: 'izq', ...zona, tema: 'menta', orden: gente } : { modo: 'crew', lado: 'izq', ...zona, tema: 'noche', jugadores: gente },
    cuadro() { D?.cuadro(); }, sale() { D?.sale(); }, vivo(el) { D?.vivo(el); app.audio.music('resultados', { fade: .4 }); app.mus = 'resultados'; if (ok) s.forEach((v, k) => v && setTimeout(() => el.isConnected && app.snd('stamp'), 500 + k * 320)); animaPremio(app, el, pr); const ya = [...(premio?.ya || []), ...(g?.ya || [])]; if (ya.length) app.ui.aviso(`Ya tenías ${ya.map((q) => `«${(q.tipo === 'gorras' ? GORRA : PLAYERA)[q.id].nombre}»`).join(' y ')}: te regresamos ${ya.reduce((a, q) => a + q.gotas, 0)} gotas`, { icono: 'gota', dur: 5200 }); }, atras: () => app.ui.ir('mapa', { cap: st.cap }), txtAtras: 'Mapa',
    acc: { sig: () => app.nivel(sig.id), otra: () => app.repite(id), baja() { H.vuelve = (H.bajo = (H.bajo || 0) + 1) < 3 ? H.vuelve || H.dificultad : null; /* a la tercera ya no insistimos */ D.baja(); app.repite(id); }, mapa: () => app.ui.ir('mapa', { cap: ok && sig ? sig.cap : busca ? leFalta() : st.cap }) },
  };
};
export const historia = { mapa, nivel, sumaCoop, dialogo, vineta, jefe, finNivel };
