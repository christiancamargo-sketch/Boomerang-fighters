// ─────────────────────────────────────────────────────────────
// CELULAR COMO CONTROL (/control) y entrada de la sala (/e, /entrar)
// El juego se ve en la tele; aquí solo están el mando y el vestidor.
// Pensado para usarse SIN mirar: toda la mitad izquierda es palanca y toda la mitad
// derecha es lanzar, con los botones agrandados para el pulgar.
// ─────────────────────────────────────────────────────────────
import { SalaCliente, GRITOS } from './sala.js';
import { entradaVacia, limpiaCodigo } from './protocolo.js';
import { CREW, PERSONAJE, COLORES, EQUIPOS } from '../datos/crew.js';
import { GORRAS, GORRA } from '../datos/ropa.js';
import { RASTRO, rastroPrestado } from '../datos/rastros.js';
import { CARTA } from '../datos/cartas.js';
import { gorraArriba, ICONO, PALANCA, artePantalla, arteControl, silueta } from './control-arte.js';
import { Despierto } from './despierto.js';
import RETRATOS from 'control:retratos'; // {id: dataURI}; lo llena servidor/construir-control.mjs
import LOGO from 'control:logo';

const $ = (s, r = document) => r.querySelector(s);
const app = $('#app');
const html = (t) => { const d = document.createElement('template'); d.innerHTML = t.trim(); return d.content.firstElementChild; };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const esIOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const lee = (k, d) => { try { return JSON.parse(localStorage.getItem(`gorrazo.${k}`)) ?? d; } catch { return d; } };
const pon = (k, v) => { try { localStorage.setItem(`gorrazo.${k}`, JSON.stringify(v)); } catch { /* modo privado */ } };

const params = new URLSearchParams(location.search);
let codigo = limpiaCodigo(params.get('sala') || '');
const despierto = new Despierto();
const CUENTA = { pinta: '% pintado', dorada: 'Segundos', reta: 'Racha' }; // qué cuenta el marcador en cada modo
let c = null;          // SalaCliente
let perfil = { char: null, gorra: null, name: '', ...lee('perfil', {}) };
if (!Object.hasOwn(PERSONAJE, perfil.char || '')) { // la primera vez toca al azar: si no, todos llegan de Osote
  const l = CREW.filter((q) => q.id !== 'generico'); perfil = { char: l[Math.random() * l.length | 0].id, gorra: null, name: perfil.name || '' }; pon('perfil', perfil);
}
if (perfil.gorra && !Object.hasOwn(GORRA, perfil.gorra)) perfil.gorra = null;
if (!Object.hasOwn(RASTRO, perfil.rastro || '')) { perfil.rastro = rastroPrestado(); pon('perfil', perfil); } // cada celular se queda con el suyo
let vista = null;      // pantalla actual: {el, cierra}
let avisoVela = lee('avisoVela', false);

// ── Vibración y sonido ───────────────────────────────────────
// Android vibra. El iPhone no deja vibrar desde la web, pero un interruptor nativo sí da un toquecito.
const tic = esIOS ? (() => { const l = html('<label style="position:absolute;left:-99px;top:0" aria-hidden="true"><input type="checkbox" switch tabindex="-1"></label>'); document.body.append(l); return l; })() : null;
function vibra(p) {
  try { if (navigator.vibrate) navigator.vibrate(p); else tic?.click(); } catch { /* sin vibración */ }
}
let ac = null, mudo = lee('mudo', false);
function despiertaSonido() {
  try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch { /* sin sonido */ }
}
/** Golpecito de sonido en el propio control (como los mandos con bocina). */
function suena(f0, f1, dur, tipo = 'triangle', vol = 0.16, cuando = 0) {
  if (!ac || ac.state !== 'running' || mudo) return;
  const t = ac.currentTime + cuando, o = ac.createOscillator(), g = ac.createGain();
  o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur + 0.02);
}

// ── Pantallas ────────────────────────────────────────────────
function muestra(v) {
  if (vista) { vista.cierra?.(); vista.el.remove(); }
  vista = v; app.append(v.el);
}
const capas = new Map();
function capa(id, cuerpo) {
  capas.get(id)?.remove(); capas.delete(id);
  if (!cuerpo) return null;
  const e = html(`<div class="capa" data-capa="${id}">${cuerpo}</div>`);
  app.append(e); capas.set(id, e); return e;
}
/** Toque que funciona igual con dedo, mouse y teclado. */
function toca(el, fn) {
  let ya = 0;
  el.addEventListener('pointerup', (e) => { const r = el.getBoundingClientRect(); if (e.clientX >= r.left - 12 && e.clientX <= r.right + 12 && e.clientY >= r.top - 12 && e.clientY <= r.bottom + 12) { ya = Date.now(); despiertaSonido(); fn(e); } });
  el.addEventListener('click', (e) => { if (Date.now() - ya > 500) { despiertaSonido(); fn(e); } });
}
const MARCA = `<div class="marca"><span class="rot">Gorrazo</span><i></i>${LOGO ? `<img src="${LOGO}" alt="INKCAP">` : '<span class="chico">INKCAP</span>'}</div>`;

// ── Entrada: ¿cómo quieres jugar? ────────────────────────────
function pantallaElige() {
  const el = html(`<section class="pant elige">${MARCA}
    <div class="texto"><h1 class="rot">¿Dónde <em>miras</em> el&nbsp;juego?</h1><p class="sub"></p></div>
    <div class="modos"></div></section>`);
  const sub = $('.sub', el), caja = $('.modos', el);
  let t = null, vivo = true;
  const opciones = (sala) => {
    codigo = sala?.codigo || codigo;
    sub.textContent = sala ? `Sala ${sala.codigo}${sala.enPartida ? ' · ya empezaron, entras en la que sigue' : ''}` : `Sala ${codigo}`;
    caja.innerHTML = `<button class="modo fuerte" data-m="control">${arteControl(RETRATOS)}<div><b class="rot">En la tele</b><span>Tu celular es el control.</span></div></button>
      <button class="modo" data-m="pantalla">${artePantalla(RETRATOS)}<div><b class="rot">En mi celular</b><span>Cada quien con su propia pantalla.</span></div></button>`;
    toca($('[data-m=control]', caja), () => { despierto.pide(); history.replaceState(null, '', `/control?sala=${codigo}`); entra(); });
    toca($('[data-m=pantalla]', caja), () => { location.href = `/?sala=${codigo}`; });
  };
  const sinSala = (l) => {
    sub.textContent = l.length ? 'Hay varias salas abiertas. Elige la tuya.' : 'Todavía no hay sala. En la computadora abre GORRAZO, entra a «Sala Wi-Fi» y toca «Crear sala».';
    if ($('input', caja)) return;
    caja.innerHTML = `<div class="salas">${l.map((s) => `<button data-c="${esc(s.codigo)}"><span><b class="rot">${esc(s.nombre)}</b></span><span class="chico">${esc(s.codigo)} · ${s.jugadores}/${s.max}</span></button>`).join('')}</div>
      <form class="codigo"><input maxlength="4" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="CÓDIGO" aria-label="Código de la sala"><button class="boton" type="submit">Entrar</button></form>`;
    caja.querySelectorAll('[data-c]').forEach((b) => toca(b, () => { codigo = b.dataset.c; vivo = false; opciones(null); }));
    $('form', caja).addEventListener('submit', (e) => { e.preventDefault(); const k = limpiaCodigo($('input', caja).value); if (k) { codigo = k; vivo = false; opciones(null); } else $('input', caja).focus(); });
  };
  const mira = async () => {
    let l = [];
    try { l = (await (await fetch('/sala', { cache: 'no-store' })).json()).salas || []; } catch { /* se intenta otra vez */ }
    if (!vivo) return;
    const s = l.find((x) => x.codigo === codigo) || (!codigo && l.length === 1 ? l[0] : null);
    if (s || codigo) { vivo = false; opciones(s); return; }
    sinSala(l); t = setTimeout(mira, 1800);
  };
  if (codigo) opciones(null);
  mira();
  return { el, cierra() { vivo = false; clearTimeout(t); } };
}

// ── Conexión ─────────────────────────────────────────────────
const lookDe = () => { const p = PERSONAJE[perfil.char]; return { playera: p.playera, gorra: perfil.gorra || p.gorra, rastro: perfil.rastro }; };
async function entra() {
  muestra({ el: html('<section class="pant"></section>') });
  capa('red', `${ICONO.gira}<h2 class="rot">Entrando</h2>`);
  c?.con.para();
  c = new SalaCliente();
  window.GORRAZO_CONTROL.cliente = c;
  oye(c);
  try {
    await c.join({ codigo, papel: 'control', aparato: esIOS ? 'iPhone' : 'Celular', jugadores: [{ name: perfil.name || PERSONAJE[perfil.char].nombre, char: perfil.char, look: lookDe() }] });
    codigo = c.codigo;
    history.replaceState(null, '', `/control?sala=${codigo}`);
    capa('red', null);
    if (!vista.mando) muestra(c.fase === 'partida' && c.yo && !c.yo.espera ? pantallaMando() : pantallaSala());
    if (c.pausada) pausa(c, c.quienPausa);
  } catch (e) { fallo(e.message, e.codigo); }
}
function fallo(texto, clave) {
  for (const x of ['red', 'pausa', 'fin', 'jugada']) capa(x, null);
  if (clave === 'version') {
    // Recargar trae el control que corresponde a esa computadora. Si ya se recargó y sigue igual, la vieja es la otra.
    const ya = Date.now() - lee('recargo', 0) < 60_000;
    const k = capa('fallo', `<h2 class="rot">Otra versión</h2><p>${ya ? 'Sigue distinta. Pide que recarguen también el juego en la computadora y vuelve a entrar.' : 'Este control es de otra versión del juego. Se arregla volviendo a cargar la página.'}</p><div class="fila"><button class="boton">Recargar</button></div>`);
    toca($('button', k), () => { pon('recargo', Date.now()); location.reload(); });
    return;
  }
  const k = capa('fallo', `<h2 class="rot">${clave === 'echado' || clave === 'vetado' ? 'Fuera' : clave === 'cerrada' ? 'Se acabó' : 'No entré'}</h2><p>${esc(texto)}</p><div class="fila"><button class="boton">Volver a entrar</button></div>`);
  toca($('button', k), () => { capa('fallo', null); if (clave === 'noSala' || clave === 'cerrada') { codigo = null; history.replaceState(null, '', '/entrar'); muestra(pantallaElige()); } else entra(); });
}
/** Pausa: quién la pidió y cómo seguir. */
function pausa(s, quien) {
  const mia = quien && quien === s.yo?.name;
  const k = capa('pausa', `<h2 class="rot">Pausa</h2>${quien ? `<p>${mia ? 'La pediste tú.' : `La pidió ${esc(quien)}.`}</p>` : ''}${s.yo && !s.yo.espera ? '<div class="fila"><button class="boton">Seguir</button></div>' : ''}`), b = $('button', k);
  if (b) toca(b, () => s.pedirPausa(false));
}
/** La jugada se ve en la tele: aquí se explica qué pasa y se vota para saltarla. */
let salte = false;
function jugada(s, { van, de }) {
  let k = capas.get('jugada');
  if (!k) {
    salte = false; k = capa('jugada', `<h2 class="rot">La jugada</h2><p>Voltea a la tele: va lo mejor de la partida, en cámara lenta.</p>${s.yo && !s.yo.espera ? '<div class="fila"><button class="boton sec" disabled>Saltar</button></div>' : ''}<p class="chico van"></p>`);
    const b = $('button', k); if (b) { setTimeout(() => { b.disabled = false; }, 1300); toca(b, () => { if (b.disabled) return; salte = true; b.disabled = true; vibra(12); s.pedirSalto(); }); } // al principio el pulgar todavía viene jugando
  }
  $('.van', k).textContent = van && van < de ? `${salte ? 'Ya votaste. ' : ''}Van ${van} de ${de} para saltarla.` : '';
}
function oye(s) {
  s.on('cambio', () => {
    ponColor();
    const juega = s.fase === 'partida' && s.yo && !s.yo.espera;
    if (juega && vista?.sala) muestra(pantallaMando());
    vista?.actualiza?.();
  });
  s.on('inicio', () => { capa('fin', null); capa('pausa', null); capa('jugada', null); if (s.yo && !s.yo.espera) muestra(pantallaMando()); });
  s.on('sala', () => { capa('fin', null); capa('pausa', null); capa('jugada', null); muestra(pantallaSala()); });
  s.on('hud', (m) => vista?.hud?.(m));
  s.on('jugada', (v) => jugada(s, v));
  s.on('fin', () => { capa('jugada', null); capa('pausa', null); vista?.fin?.(); });
  s.on('pausa', ({ si, quien }) => {
    if (si) pausa(s, quien); else capa('pausa', null);
  });
  s.on('reconectando', () => capa('red', `${ICONO.gira}<h2 class="rot">Se fue el Wi-Fi</h2><p>Tu lugar está guardado. Mientras, un bot juega por ti.</p>`));
  s.on('reconectado', () => { capa('red', null); vibra(30); });
  s.on('anfitrion', ({ presente }) => { if (presente) capa('red', null); else capa('red', `${ICONO.gira}<h2 class="rot">Espera</h2><p>La computadora perdió la conexión. Ya casi vuelve.</p>`); });
  s.on('cerrada', ({ texto, motivo }) => fallo(texto, motivo));
}
function miColor() {
  const y = c?.yo; if (!y) return '#ccff00';
  const k = c.cfg || c.config, eq = k.teams ?? (k.mode === 'equipos' || k.mode === 'cascarita');
  return (eq ? EQUIPOS[y.team % EQUIPOS.length] : COLORES[y.i % COLORES.length]).css;
}
function ponColor() { document.documentElement.style.setProperty('--yo', miColor()); }

// ── Vestidor ─────────────────────────────────────────────────
function pantallaSala() {
  const cat = c.catalogo || {};
  const crew = (cat.personajes?.length ? cat.personajes.map((p) => ({ ...PERSONAJE[p.id], ...p })) : CREW).filter((p) => p.id);
  const gorras = cat.gorras?.length ? cat.gorras.map((g) => (typeof g === 'string' ? GORRA[g] : { ...GORRA[g.id], ...g })).filter((g) => g?.id) : GORRAS.filter((g) => g.gotas !== null);
  let k = Math.max(0, crew.findIndex((p) => p.id === perfil.char));
  const el = html(`<section class="pant sala">
    <div class="arriba">${MARCA}<div class="cod"><div class="chico">Sala</div><b class="rot"></b></div></div>
    <div class="heroe"><div class="foto"></div><div class="puesta" aria-hidden="true"></div><div class="ficha"><div class="nom rot"></div><div class="apo"></div></div>
      <button class="flecha izq" aria-label="Personaje anterior">${ICONO.izq}</button><button class="flecha der" aria-label="Personaje siguiente">${ICONO.der}</button></div>
    <div class="lado"><div class="gorras" role="group" aria-label="Gorra">${gorras.map((g, i) => `<button data-g="${esc(g.id)}" aria-label="${esc(g.nombre)}"><svg viewBox="-62 -58 134 116">${gorraArriba(g, `v${i}`)}</svg></button>`).join('')}</div>
      <div class="pie"><div class="nombre"><label><input maxlength="14" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="Tu nombre" placeholder="Tu nombre"></label><button class="boton listo" aria-pressed="false">Listo</button></div><div class="espera"></div></div></div>
  </section>`);
  const foto = $('.foto', el), entradaN = $('input', el), listo = $('.listo', el);
  entradaN.value = perfil.name || '';
  let yaEspera = false;
  const manda = () => {
    pon('perfil', perfil);
    c.setPerfil({ name: perfil.name || crew[k].nombre, char: perfil.char, look: lookDe() });
  };
  const pinta = (dir = 0) => {
    const p = crew[k], src = p.img || RETRATOS[p.id];
    foto.classList.remove('entra');
    foto.innerHTML = src ? `<img alt="" src="${esc(src)}">` : silueta(p.color || '#c98a4b');
    foto.style.setProperty('--dir', `${dir * 46}px`); if (dir) { void foto.offsetWidth; foto.classList.add('entra'); }
    $('.nom', el).textContent = p.nombre; $('.apo', el).textContent = p.apodo || '';
    if (!perfil.name) entradaN.placeholder = p.nombre;
    const g = perfil.gorra || p.gorra, mg = $('.puesta', el);
    mg.innerHTML = `<svg viewBox="-62 -68 134 136">${gorraArriba(GORRA[g] || GORRAS[0], 'pg')}</svg>`; mg.classList.remove('cae'); void mg.offsetWidth; mg.classList.add('cae');
    el.querySelectorAll('[data-g]').forEach((b) => { const si = b.dataset.g === g; b.setAttribute('aria-pressed', si); if (si && dir !== 2) b.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  };
  const cambia = (d) => { k = (k + d + crew.length) % crew.length; perfil.char = crew[k].id; perfil.gorra = null; vibra(8); suena(520, 760, 0.05); pinta(d); manda(); };
  toca($('.izq', el), () => cambia(-1)); toca($('.der', el), () => cambia(1));
  let x0 = null; // también se cambia deslizando
  foto.addEventListener('pointerdown', (e) => { x0 = e.clientX; foto.setPointerCapture(e.pointerId); });
  foto.addEventListener('pointerup', (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 34) cambia(e.clientX < x0 ? 1 : -1); x0 = null; });
  el.querySelectorAll('[data-g]').forEach((b) => b.addEventListener('click', () => { perfil.gorra = b.dataset.g; vibra(8); suena(660, 880, 0.05); pinta(2); manda(); }));
  // El nombre se manda solo al dejar de escribir. Tocar «Listo» no saca el cursor del campo en todos los celulares: ahí también se guarda.
  let nt = 0; const nombra = () => { clearTimeout(nt); const n = [...entradaN.value.trim()].slice(0, 14).join(''); if (n !== (perfil.name || '')) { perfil.name = n; manda(); } };
  entradaN.addEventListener('input', () => { clearTimeout(nt); nt = setTimeout(nombra, 600); });
  entradaN.addEventListener('change', nombra);
  entradaN.addEventListener('keydown', (e) => { if (e.key === 'Enter') entradaN.blur(); });
  entradaN.addEventListener('blur', () => { window.scrollTo(0, 0); });
  toca(listo, () => { nombra(); entradaN.blur(); despierto.pide(); pantallaCompleta(); const si = !c.yo?.listo; c.setListo(si); vibra(si ? [20, 40, 30] : 12); if (si) { suena(420, 840, 0.12); avisaVela(el); } });
  const v = {
    el, sala: true,
    actualiza() {
      const y = c.yo;
      $('.cod b', el).textContent = c.codigo || '';
      listo.setAttribute('aria-pressed', !!y?.listo); listo.textContent = y?.listo ? 'Listo ✓' : 'Listo'; listo.disabled = !y;
      if (y && !perfil.name && document.activeElement !== entradaN) entradaN.value = '';
      const f = c.players.filter((p) => p.k === 'remoto' && p.con && !p.listo && p !== y), faltan = f.length;
      yaEspera = !!y?.espera || (c.fase === 'partida' && !y);
      $('.espera', el).textContent = !y ? 'La sala está llena. Entras en cuanto se libere un lugar.' : yaEspera ? 'Ya están jugando. Entras en la que sigue.' : !y.listo ? 'Elige a tu muñeco y toca Listo.' : faltan ? faltan > 2 ? `Faltan ${faltan} por estar listos.` : `Falta ${f.map((p) => p.name).join(' y ')}.` : 'Todos listos. Mira la tele.';
    },
  };
  pinta(); v.actualiza();
  requestAnimationFrame(() => el.querySelector('[data-g][aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }));
  return v;
}

/** En iPhone por http no se puede garantizar que la pantalla no se apague: se avisa una sola vez. */
function avisaVela(el) {
  if (avisoVela || !esIOS || !despierto.hayQueAvisar) return;
  avisoVela = true; pon('avisoVela', true);
  const n = html('<div class="nota"><span>Si tu iPhone se bloquea solo: Ajustes → Pantalla y brillo → Bloqueo automático → 5 minutos.</span><button>Va</button></div>');
  el.append(n); toca($('button', n), () => n.remove());
}
function pantallaCompleta() {
  try { const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen && !esIOS) d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {}); } catch { /* no se puede */ }
}

// ── Mando ────────────────────────────────────────────────────
const PODER = { serigrafia: ['Serigrafía', '#ff5fa2', '≡'], tatuaje: ['Tatuaje', '#8f7bff', '✦'], tinta: ['Tinta', '#dfe3ea', '●'], grafiti: ['Grafiti', '#1fd08a', '≈'], bordado: ['Parche', '#ffb300', '✚'], sticker: ['Sticker XL', '#ffffff', '★'] };

function pantallaMando() {
  const y0 = c.yo, gid = y0?.look?.gorra || lookDe().gorra, g = GORRA[gid] || GORRAS[0];
  const el = html(`<section class="pant mando">
    <div class="vivo"></div>
    <div class="zona izq"></div><div class="zona der"></div>
    <div class="palanca">${PALANCA}<div class="perilla"></div></div>
    <div class="lanza" data-gorra="puesta"><svg viewBox="-88 -88 176 176">
      <circle class="plato" r="77"/><circle class="pista" r="82"/><circle class="carga" r="82"/>
      <g class="giro"><path class="flechaT" d="M96 -15l24 15-24 15z"/><g class="gorraG"><g transform="scale(1.06)">${gorraArriba(g, 'm')}</g></g></g>
      <g class="hueco"><path d="M0 -58A58 58 0 1 1 -58 0" fill="none" stroke="var(--yo)" stroke-width="5" stroke-dasharray="13 10" stroke-linecap="round"/><text y="11">LLAMAR</text></g>
    </svg><div class="guia chico">Arrastra y suelta</div></div>
    <div class="bot bdash lleno">${ICONO.dash}<span>Dash</span></div><div class="bot bgolpe"><div class="icoG" style="display:contents">${ICONO.golpe}</div><span>Golpe</span></div>
    <button class="bot bburla" aria-label="Burla">${ICONO.burla}<span>Burla</span></button>
    <div class="barra"><button class="bp" aria-label="Pausa">${ICONO.pausa}</button>
      <div class="chapa"><div class="tira"></div><div class="quien"><b></b></div><div class="dato pts"><b>0</b><i>Puntos</i></div><div class="dato kos"><b>0</b><i>Gorrazos</i></div></div>
      <button class="bs" aria-label="Sonido del control"><div class="senal" data-n="3"><i></i><i></i><i></i></div></button></div>
    <div class="poder" hidden><i></i><span></span></div>
    <div class="destello"></div>
  </section>`);
  const palanca = $('.palanca', el), perilla = $('.perilla', el), lanza = $('.lanza', el), giro = $('.giro', el), carga = $('.carga', el);
  const retrato = $('.vivo', el), idc = y0?.char || perfil.char, srcR = c.catalogo?.personajes?.find((q) => q.id === idc)?.img || RETRATOS[idc];
  retrato.innerHTML = srcR ? `<img alt="" src="${esc(srcR)}">` : silueta(PERSONAJE[idc]?.color || '#c98a4b');
  const bd = $('.bdash', el), bg = $('.bgolpe', el), bb = $('.bburla', el), destello = $('.destello', el);
  const inp = entradaVacia();
  window.GORRAZO_CONTROL.inp = inp;
  let G = {}, h = null, R = 62, vivo = true;

  // ── Medidas según el tamaño y la postura del celular ──
  const acomoda = () => {
    const W = el.clientWidth, H = el.clientHeight, b = $('.barra', el).getBoundingClientRect();
    const sr = Math.max(0, W - b.right - 12), sl = Math.max(0, b.left - 12); // muesca y esquinas del celular
    const hor = W > H, e = hor ? Math.max(0.78, Math.min(1.35, H / 390)) : Math.max(0.8, Math.min(1.35, W / 390));
    if (hor) {
      const x = W - sr - 118 * e, y = H * 0.59;
      G = { l: [x, y, 88 * e], d: [x - 142 * e, y + 62 * e, 49 * e], g: [x - 138 * e, y - 50 * e, 45 * e], p: [sl + 128 * e, H * 0.62], b: [sl + 54 * e, H * 0.62 - 112 * e] };
    } else {
      const x = W - sr - 104 * e, y = H - 138 * e - 14;
      G = { l: [x, y, 88 * e], d: [x - 46 * e, y - 148 * e, 49 * e], g: [x + 56 * e, y - 146 * e, 45 * e], p: [sl + 94 * e, y], b: [sl + 50 * e, y - 146 * e] };
    }
    R = 58 * e;
    const pon1 = (q, [cx, cy], s) => { q.style.left = `${cx}px`; q.style.top = `${cy}px`; q.style.setProperty('--e', s); };
    pon1(lanza, G.l, e); pon1(bd, G.d, e); pon1(bg, G.g, e); pon1(palanca, G.p, e); pon1(bb, G.b, e);
    G.e = e;
    // El muñeco ocupa lo que queda libre
    const arr = $('.barra', el).getBoundingClientRect().bottom + (hor ? 6 : 50), aba = hor ? H - 8 : G.l[1] - 218 * e, hueco = hor ? G.d[0] - 60 * e - (G.p[0] + 66 * e) : W, alto = Math.max(0, Math.min(aba - arr, hor ? 260 : Math.min(H * 0.42, 460), hueco / 0.8));
    retrato.style.height = `${hor ? alto * 0.92 : alto}px`; retrato.style.left = `${hor ? (G.p[0] + 66 * e + G.d[0] - 60 * e) / 2 : W / 2}px`; retrato.style.top = `${hor ? H - alto * 0.92 - 10 : arr + (aba - arr - alto) / 2}px`; retrato.hidden = alto < 90;
  };

  // ── Palanca flotante ──
  const pal = { id: null, x: 0, y: 0 };
  const iz = $('.zona.izq', el), de = $('.zona.der', el);
  const mueve = (e) => {
    let dx = e.clientX - pal.x, dy = e.clientY - pal.y; const d = Math.hypot(dx, dy);
    if (d > R * 1.25) { const s = (d - R * 1.25) / d; pal.x += dx * s; pal.y += dy * s; dx = e.clientX - pal.x; dy = e.clientY - pal.y; palanca.style.left = `${pal.x}px`; palanca.style.top = `${pal.y}px`; } // la base sigue al pulgar
    const q = Math.min(1, d / R), m = q < 0.14 ? 0 : (q - 0.14) / 0.86, k = d > 0 ? Math.min(d, R) / d : 0;
    inp.mx = d ? (dx / Math.hypot(dx, dy) || 0) * m : 0; inp.mz = d ? (dy / Math.hypot(dx, dy) || 0) * m : 0;
    perilla.style.transform = `translate(${(dx * k) / G.e}px,${(dy * k) / G.e}px)`;
  };
  iz.addEventListener('pointerdown', (e) => {
    if (pal.id !== null) return;
    pal.id = e.pointerId; try { iz.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    const m = 78 * G.e; pal.x = Math.max(m, e.clientX); pal.y = Math.min(el.clientHeight - m, Math.max(m, e.clientY));
    palanca.style.left = `${pal.x}px`; palanca.style.top = `${pal.y}px`; palanca.classList.add('viva'); mueve(e); envia();
  });
  iz.addEventListener('pointermove', (e) => { if (e.pointerId === pal.id) { mueve(e); envia(); } });
  const sueltaPal = (e) => {
    if (e.pointerId !== pal.id) return;
    pal.id = null; inp.mx = inp.mz = 0; palanca.classList.remove('viva'); perilla.style.transform = '';
    palanca.style.left = `${G.p[0]}px`; palanca.style.top = `${G.p[1]}px`; envia(true);
  };
  iz.addEventListener('pointerup', sueltaPal); iz.addEventListener('pointercancel', sueltaPal);

  // ── Burla: del lado de la palanca a propósito. Hay que soltarla, y bailar caminando no se puede ──
  const burlate = (si) => { if (inp.call === si) return; inp.call = si; bb.classList.toggle('baja', si); if (si) { despiertaSonido(); vibra(14); } envia(true); };
  bb.addEventListener('pointerdown', (e) => { try { bb.setPointerCapture(e.pointerId); } catch { /* sin captura */ } burlate(true); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) bb.addEventListener(n, () => burlate(false));

  // ── Mitad derecha: lanzar, dash y golpe ──
  const dedos = new Map(); // pointerId → {q:'l'|'d'|'g', x, y}
  let t0 = 0, apunta = false, sigue = 0;
  const cual = (x, y) => {
    const z = ([cx, cy, r]) => Math.hypot(x - cx, y - cy) / r;
    const d = z(G.d), g1 = z(G.g), l = z(G.l);
    if (l > 1.02) { if (d < 1.42 && d <= g1) return 'd'; if (g1 < 1.42) return 'g'; } else { if (d < 1) return 'd'; if (g1 < 1) return 'g'; }
    return 'l';
  };
  const apuntaA = (dx, dy) => {
    const d = Math.hypot(dx, dy);
    if (!apunta && d < 15 * G.e) return;
    apunta = true; if (d < 6) return;
    inp.ax = dx / d; inp.az = dy / d;
    giro.setAttribute('transform', `rotate(${(Math.atan2(dy, dx) * 180 / Math.PI).toFixed(1)})`);
    lanza.classList.add('apunta');
  };
  const abajo = (e) => {
    const q = cual(e.clientX, e.clientY);
    for (const v of dedos.values()) if (v.q === q) return;
    dedos.set(e.pointerId, { q, x: e.clientX, y: e.clientY }); try { de.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    despiertaSonido();
    if (q === 'd') { inp.dash = true; bd.classList.add('baja'); vibra(16); }
    else if (q === 'g') { inp.hit = true; bg.classList.add('baja'); vibra(16); }
    else {
      inp.fire = true; inp.ax = inp.az = 0; apunta = false; sigue = 0; t0 = performance.now(); vibra(10);
      lanza.classList.remove('vuela', 'cae', 'apunta');
      if (!h || h.gorra === 'puesta') lanza.classList.add('llena');
    }
    envia(true);
  };
  const mover = (e) => { const v = dedos.get(e.pointerId); if (v?.q === 'l') { apuntaA(e.clientX - v.x, e.clientY - v.y); envia(); } };
  const arriba = (e) => {
    const v = dedos.get(e.pointerId); if (!v) return; dedos.delete(e.pointerId);
    if (v.q === 'd') { inp.dash = false; bd.classList.remove('baja'); }
    else if (v.q === 'g') { inp.hit = false; bg.classList.remove('baja'); }
    else {
      inp.fire = false; sigue = performance.now() + 90; // la puntería se sostiene un momento: el tiro sale hacia donde soltaste
      lanza.classList.remove('llena'); carga.style.strokeDashoffset = 515;
      if (!h || h.gorra === 'puesta') vibra(22);
    }
    envia(true);
  };
  de.addEventListener('pointerdown', abajo); de.addEventListener('pointermove', mover); de.addEventListener('pointerup', arriba); de.addEventListener('pointercancel', arriba);
  // la lanza y los botones están dibujados encima de la zona, pero la zona es la que oye
  for (const q of [lanza, bd, bg]) q.style.pointerEvents = 'none';

  // ── Envío: al instante cuando algo cambia y, si no, 30 veces por segundo ──
  let ult = 0, ultTxt = '';
  function envia(ya = false) {
    const a = performance.now();
    if (!ya && a - ult < 12) return;
    const txt = `${inp.mx.toFixed(2)}${inp.mz.toFixed(2)}${inp.ax.toFixed(2)}${inp.az.toFixed(2)}${+inp.fire}${+inp.dash}${+inp.hit}${+inp.call}`;
    if (!ya && txt === ultTxt && a - ult < 32) return;
    ult = a; ultTxt = txt;
    c.sendInput(inp);
  }
  const cuadro = () => {
    if (!vivo) return;
    if (inp.fire && (!h || h.gorra === 'puesta')) {
      const q = Math.min(1, (performance.now() - t0) / 550), antes = lanza.dataset.q;
      carga.style.strokeDashoffset = 515 * (1 - q);
      if (q === 1 && antes !== '1') { lanza.dataset.q = '1'; vibra(18); suena(880, 900, 0.04, 'square', 0.05); } else if (q < 1) lanza.dataset.q = '0';
    }
    if (sigue && performance.now() > sigue) { sigue = 0; inp.ax = inp.az = 0; apunta = false; lanza.classList.remove('apunta'); envia(true); }
    envia();
    requestAnimationFrame(cuadro);
  };
  const latido = setInterval(() => envia(), 33); // por si el navegador frena los cuadros

  // ── Lo que cuenta la compu ──
  const dato = (sel, v) => { const b = $(`${sel} b`, el); if (b.textContent !== String(v)) b.textContent = v; };
  const grita = (txt) => { el.querySelectorAll('.grito').forEach((x) => x.remove()); const q = html(`<div class="grito sube"><b class="rot">${esc(txt)}</b></div>`); el.append(q); setTimeout(() => q.remove(), 900); };
  const brinca = () => { retrato.classList.remove('brinca'); void retrato.offsetWidth; retrato.classList.add('brinca'); };
  const brilla = (color) => { destello.style.background = color; destello.classList.remove('va'); void destello.offsetWidth; destello.classList.add('va'); };
  const SENAL = {
    burla: () => { brinca(); vibra([16, 60, 16, 60, 16]); suena(660, 440, 0.12, 'square', 0.07); suena(660, 440, 0.12, 'square', 0.07, 0.2); },
    prendido: () => { brinca(); vibra([20, 30, 80]); brilla('#ccff00'); grita('¡Prendido!'); lanza.classList.add('prendida'); suena(440, 1320, 0.22, 'square', 0.1); },
    ko: () => { lanza.classList.remove('prendida'); vibra([90, 40, 160]); brilla('#cc1111'); suena(190, 38, 0.42, 'sawtooth', 0.22); },
    noqueo: () => { brinca(); vibra([30, 30, 60]); brilla(miColor()); grita('¡Gorrazo!'); suena(300, 900, 0.16, 'square', 0.1); suena(900, 1300, 0.14, 'square', 0.08, 0.09); },
    atrapa: () => { brinca(); vibra(14); suena(700, 1250, 0.07); },
    recarga: () => { brinca(); vibra([14, 20, 24]); suena(700, 1600, 0.12); grita('¡Recarga!'); },
    lanza: ([q]) => { lanza.classList.remove('prendida'); suena(420 + 240 * (q || 0), 130, 0.13, 'triangle', 0.14); },
    empujon: () => { vibra([40, 20, 40]); brilla('#f6f4ee'); suena(160, 60, 0.18, 'sine', 0.3); },
    choque: () => { vibra([12, 14, 12]); suena(1500, 900, 0.05, 'square', 0.08); },
    escudo: () => { vibra([50, 30, 50]); grita('¡Se rompió!'); suena(600, 120, 0.2, 'square', 0.1); },
    desvio: () => { vibra([25, 15, 45]); grita('¡Desviada!'); suena(500, 1500, 0.1, 'square', 0.1); },
    revive: () => { brinca(); vibra(26); suena(330, 660, 0.14); },
    lata: ([t]) => { vibra([12, 18, 12]); suena(520, 1040, 0.12); if (PODER[t]) grita(PODER[t][0]); },
    oro: () => { vibra([20, 20, 60]); grita('¡La traes!'); suena(660, 1320, 0.2); },
    caliente: () => { vibra([60, 30, 60, 30, 60]); brilla('#ff4b3e'); grita('¡Pásala!'); },
    gol: () => { brinca(); vibra([60, 30, 60, 30, 220]); brilla(miColor()); grita('¡Gooool!'); suena(520, 1040, 0.18, 'square', 0.1); suena(780, 1560, 0.3, 'square', 0.1, 0.16); },
    autogol: () => { vibra([200, 60, 200]); brilla('#cc1111'); grita('Qué oso'); suena(300, 90, 0.4, 'sawtooth', 0.16); },
    golazo: ([mio]) => { vibra(mio ? [40, 30, 90] : 60); brilla(mio ? miColor() : '#8a8a94'); grita(mio ? '¡Gol!' : 'Nos metieron gol'); if (mio) suena(520, 1040, 0.2, 'square', 0.08); else suena(260, 150, 0.25, 'triangle', 0.14); },
    canonazo: () => { vibra(45); suena(140, 50, 0.16, 'square', 0.12); },
    carta: () => { vibra([40, 30, 40]); brilla('#ccff00'); grita('¡Escoge carta!'); suena(520, 1040, 0.16); },
    cartaSel: () => { vibra(10); suena(620, 700, 0.05); },
    cartaVa: ([id]) => { vibra([20, 20, 70]); suena(240, 60, 0.25, 'square', 0.12); if (CARTA[id]) grita(CARTA[id].n); },
    orilla: () => { vibra([20, 20, 20]); grita('¡A la banqueta!'); suena(330, 660, 0.14); },
    mancha: () => { vibra([14, 14, 30]); brinca(); grita('¡Splash!'); suena(500, 200, 0.12); },
    pintura: () => { vibra([30, 20, 30]); suena(300, 120, 0.14, 'sine', 0.2); },
    cuenta: ([n]) => { vibra(12); grita(n); suena(440, 440, 0.08, 'square', 0.07); },
    ya: () => { vibra([30, 20, 50]); grita('¡Ya!'); suena(880, 880, 0.2, 'square', 0.08); },
    ronda: ([gane]) => { if (gane) { vibra([30, 30, 30, 30, 90]); brilla(miColor()); grita('¡Tu ronda!'); suena(523, 523, 0.1); suena(784, 784, 0.18, 'triangle', 0.16, 0.1); } },
    fin: ([gane]) => { vibra(gane ? [40, 30, 40, 30, 160] : 60); },
  };
  let caido = null;
  const muestraCaido = (si, m) => {
    if (!si) { caido?.remove(); caido = null; return; }
    if (!caido) {
      caido = html(`<div class="caido"><b class="rot"></b><div class="gritos">${Object.entries(GRITOS).map(([k, t]) => `<button data-k="${k}">${esc(t)}</button>`).join('')}</div><p></p></div>`);
      const gs = $('.gritos', caido);
      gs.querySelectorAll('button').forEach((b) => toca(b, () => { if (gs.classList.contains('usado')) return; c.emote(b.dataset.k); vibra(14); suena(420, 700, 0.08); gs.classList.add('usado'); setTimeout(() => gs.classList.remove('usado'), 900); }));
      el.append(caido);
      for (const e of [...dedos.keys()]) arriba({ pointerId: e });
    }
    $('.rot', caido).textContent = m.banca ? 'En la fila' : '¡Noqueado!';
    $('p', caido).textContent = m.banca ? 'Ahorita te toca. Mientras, échales porra.' : m.rev ? `Vuelves en ${m.rev}` : 'Vuelves en la siguiente ronda. Mientras, échales porra.';
  };
  toca($('.bp', el), () => { c.pedirPausa(!c.pausada); });
  toca($('.bs', el), () => { mudo = !mudo; pon('mudo', mudo); grita(mudo ? 'Sin sonido' : 'Con sonido'); suena(600, 900, 0.08); });

  // Safari: sin zoom, sin rebote, sin lupa ni menús
  const quieto = (e) => { if (e.cancelable && !e.target.closest?.('.gritos,.barra button,.capa,.bburla')) e.preventDefault(); };
  el.addEventListener('touchstart', quieto, { passive: false }); el.addEventListener('touchmove', quieto, { passive: false });
  const suelta = () => { if (document.hidden) { dedos.clear(); pal.id = null; Object.assign(inp, entradaVacia()); for (const q of [bd, bg, bb]) q.classList.remove('baja'); lanza.classList.remove('llena', 'apunta'); palanca.classList.remove('viva'); perilla.style.transform = ''; envia(true); } };
  document.addEventListener('visibilitychange', suelta);
  const ro = new ResizeObserver(acomoda); ro.observe(el);
  requestAnimationFrame(() => { acomoda(); cuadro(); });

  const v = {
    el, mando: true,
    cierra() { vivo = false; clearInterval(latido); ro.disconnect(); document.removeEventListener('visibilitychange', suelta); },
    actualiza() {
      const y = c.yo; if (!y) return;
      $('.quien b', el).textContent = y.name;
      $('.senal', el).dataset.n = y.lat > 140 ? 1 : y.lat > 60 ? 2 : 3;
    },
    hud(m) {
      for (const [sub, k, ...d] of m.g || []) if (sub === 0) SENAL[k]?.(d);
      const l = m.l?.[0]; if (!l) return;
      const antes = h; h = l;
      dato('.pts', l.vidas !== null && l.vidas > 0 ? l.vidas : l.score); $('.pts i', el).textContent = l.vidas > 0 ? 'Puntadas' : (c.cfg || c.config)?.mode === 'cascarita' ? 'Goles' : CUENTA[(c.cfg || c.config)?.mode] || 'Puntos';
      dato('.kos', l.kos);
      if (l.orilla !== antes?.orilla || l.carta !== antes?.carta || l.gorra !== antes?.gorra) { $('.guia', el).textContent = l.carta ? 'Mueve y toca' : l.orilla ? 'Avienta globos' : l.gorra !== 'puesta' ? 'Toca para que regrese' : 'Arrastra y suelta'; el.classList.toggle('orilla', !!l.orilla); el.classList.toggle('escoge', !!l.carta); }
      if (l.gorra !== antes?.gorra) {
        lanza.dataset.gorra = l.gorra;
        $('.hueco text', el).textContent = l.gorra === 'regresa' ? 'VIENE' : 'LLAMAR';
        if (l.gorra !== 'puesta' && (!antes || antes.gorra === 'puesta')) { lanza.classList.remove('cae', 'llena'); lanza.classList.add('vuela'); carga.style.strokeDashoffset = 515; }
        else if (l.gorra === 'puesta' && antes) { lanza.classList.remove('vuela'); lanza.classList.add('cae'); if (inp.fire) { t0 = performance.now(); lanza.classList.add('llena'); } }
        const sinG = l.gorra !== 'puesta'; bb.classList.toggle('no', sinG);
        $('.icoG', el).innerHTML = sinG ? ICONO.empujon : ICONO.golpe; $('.bgolpe span', el).textContent = sinG ? 'Empujar' : 'Golpe';
      }
      if (l.dash !== antes?.dash) {
        bd.classList.toggle('lleno', !l.dash);
        bd.getAnimations?.().forEach((a) => a.cancel());
        if (l.dash) { const ini = performance.now(); const sube = () => { const q = Math.min(1, (performance.now() - ini) / 900); bd.style.setProperty('--rec', `${q * 100}%`); if (q < 1 && h?.dash && vivo) requestAnimationFrame(sube); else bd.style.setProperty('--rec', '100%'); }; sube(); }
      }
      const pd = $('.poder', el), pw = l.escudo ? ['Parche', '#ffb300', '✚'] : PODER[l.poder];
      pd.hidden = !pw; if (pw) { $('i', pd).style.setProperty('--c', pw[1]); $('i', pd).textContent = pw[2]; $('span', pd).textContent = pw[0]; }
      muestraCaido(m.f !== 'matchEnd' && m.f !== 'intro' && m.f !== 'countdown' && m.f !== 'carta' && (!l.vivo || l.banca) && !l.orilla && m.f !== 'roundEnd', l);
    },
    fin() {
      muestraCaido(false);
      const n = h?.lugar || 0, gano = n === 1, eq = h?.eq;
      capa('fin', `${n && !eq ? `<div class="rot lugar">${n}<sup>º</sup></div>` : ''}<h2 class="rot">${eq ? (gano ? '<em>¡Ganamos!</em>' : 'A la próxima') : gano ? '¡Ganaste!' : n ? 'Lugar' : 'Fin'}</h2><p>${h ? `${h.kos} ${h.kos === 1 ? 'gorrazo' : 'gorrazos'} en la partida. ` : ''}Mira la tele para la que sigue.</p>`);
      if (gano) { [523, 659, 784, 1047].forEach((f, i) => suena(f, f, 0.22, 'triangle', 0.18, i * 0.12)); }
    },
  };
  v.actualiza();
  return v;
}

// ── Arranque ─────────────────────────────────────────────────
window.GORRAZO_CONTROL = { cliente: null, inp: null, vibra, despierto };
for (const n of ['gesturestart', 'gesturechange', 'contextmenu', 'dblclick', 'selectstart', 'dragstart']) document.addEventListener(n, (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); }, { passive: false });
document.addEventListener('touchmove', (e) => { if (e.cancelable && !e.target.closest?.('.gorras')) e.preventDefault(); }, { passive: false });
addEventListener('pointerup', () => { if (c?.fase === 'partida' && despierto.modo === 'nada') despierto.pide(); });
if (location.pathname.startsWith('/control')) entra(); else muestra(pantallaElige());
