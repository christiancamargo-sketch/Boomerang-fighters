// Fotos de los menús, tomadas del juego mismo (sin arte de artistas, para poder publicarlas en el repo).
//   SIN_ARTISTAS=1 SALIDA=dist-fotos node build.mjs --ligero --dev && node herramientas/fotos.mjs [arenas|modos] [ids…]
//   Toma ráfagas en /tmp/fotos (o en TOMAS=…); con «elige nombre=k …» convierte la toma k en recursos/ui/postales/nombre.webp
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { resolve } from 'node:path'; import { execFileSync } from 'node:child_process';
const require = createRequire(import.meta.url), T = process.env.TOMAS || '/tmp/fotos', [, , que = 'arenas', ...ids] = process.argv; mkdirSync(T, { recursive: true });
if (que === 'elige') {
  mkdirSync('recursos/ui/postales', { recursive: true }); for (const p of ids) { const [n, k] = p.split('='); execFileSync(process.env.PY || '/opt/bl/venv/bin/python', ['-c', `from PIL import Image,ImageEnhance as E
im=Image.open('${T}/${n}-${k}.png').convert('RGB'); w,h=im.size; im=im.resize((640,round(640*h/w)),Image.LANCZOS); E.Color(E.Contrast(im).enhance(1.05)).enhance(1.06).save('recursos/ui/postales/${n}.webp',quality=80,method=6)`]); } process.exit(0);
}
const pw = require('/opt/node-tools/node_modules/playwright'), br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), pg = await (await br.newContext({ viewport: { width: 1120, height: 630 } })).newPage(); pg.on('pageerror', (e) => console.log('ERROR', e.message));
await pg.goto('file://' + resolve(process.env.FOTOS || 'dist-fotos/index.html')); await pg.waitForFunction('window.listo', null, { timeout: 90000 }); const esp = (ms) => pg.waitForTimeout(ms), corre = (c) => pg.evaluate(`void (async()=>{${c}})()`);
await pg.addStyleTag({ content: '#ui,.hud,.pan,.avisos,.cortina,.telon{opacity:0!important}' });
const ARENAS = { callejon: [.36, .26, 24], popup: [.4, -.28, 24], azotea: [.46, .3, 26], museo: [.36, -.25, 24], estudio: [.44, .25, 25], panteon: [.32, -.2, 24], cafe: [.44, .3, 25], rodeo: [.36, .24, 26], fabrica: [.42, -.3, 25] };
const MODOS = { gorrazo: ['azotea', 5], equipos: ['museo', 5], pinta: ['museo', 60], dorada: ['popup', 60], lata: ['cafe', 3], reta: ['rodeo', 5], copa: ['estudio', 5], aguante: ['fabrica', 1], cascarita: ['callejon', 5] };
// Ambiente de cada foto: que en los menús cada cancha tenga su propio color. La semilla se busca para que toque ese.
const { eligeAmbiente } = await import('../src/render/clima.js');
const AMB = { callejon: 'noche', popup: 'tienda', azotea: 'mediodia', museo: 'cerrado', estudio: 'sesion', panteon: 'spooky', cafe: 'manana', rodeo: 'atardecer', fabrica: 'turno', m_gorrazo: 'dorada', m_equipos: 'domingo', m_pinta: 'cerrado', m_dorada: 'inauguracion', m_lata: 'manana', m_reta: 'atardecer', m_copa: 'sesion', m_aguante: 'turno', m_cascarita: 'noche' };
const semillaDe = (pre, arena) => { for (let k = 1; k < 400; k++) if (eligeAmbiente(arena, k)?.id === AMB[pre]) return k; return 7; };
const L = que === 'modos' ? MODOS : ARENAS, C = ['osote', 'michi', 'axo', 'seri', 'zurci', 'gotita', 'calaca', 'cabrito'];
for (const id of ids.length ? ids : Object.keys(L)) {
  const mo = que === 'modos', arena = mo ? L[id][0] : id, modo = mo && id !== 'copa' ? id : 'gorrazo', n = modo === 'reta' ? 2 : modo === 'aguante' ? 3 : 4;
  await corre(`app.sinEscena();const J=[...Array(${n})].map((_,i)=>{const c=${JSON.stringify(C)}[(i+${C.length > 0 ? (Object.keys(L).indexOf(id) * 3) % 8 : 0})%8];return {i,kind:'bot',dif:'normal',char:c,look:{},color:['#ff9f1a','#35c3ff','#ff5fa8','#ccff00'][i],nombre:c,team:i%2,local:false}});app.jugar({modo:'${modo}',arena:'${arena}',puntos:${mo ? L[id][1] : 5},jugadores:J,semilla:${semillaDe(mo ? `m_${id}` : id, arena)}})`);
  await pg.waitForFunction(`app.sesion&&app.sesion.o.cfg.arena==='${arena}'&&app.sesion.S&&!app.ui.ocupada`, null, { timeout: 170000 }); await esp(1500); await corre("app.mundo.sinNombres=true;app.hud.oculta(true);app.entrada.enJuego=false;");
  const pre = mo ? `m_${id}` : id; if (!mo) { const [incl, giro, d] = ARENAS[id]; await corre(`const s=app.sesion,m=s.m;let k=0;while(m.state.phase!=='play'&&k++<900)m.step([]);m.takeEvents();app.mundo.toma({x:0,z:-1.2,d:${d},incl:${incl},giro:${giro},y:.6,v:30})`); }
  else await corre(`const s=app.sesion,m=s.m;let k=0;while(m.state.phase!=='play'&&k++<900)m.step([]);const N=${modo === 'pinta' ? 1900 : modo === 'aguante' ? 700 : 60};const T=[];for(let q=0;q<N;q++){m.step([]);for(const e of m.takeEvents())if(/paint|pint|splat|mancha/i.test(e.e))T.push(e)}app.mundo.dibuja(m.state,T,0,1);window._c=setInterval(()=>{const S=m.state,v=S.players.filter(p=>p.alive);if(!v.length)return;const B=S.ball,x=B?B.x*.8:v.reduce((a,p)=>a+p.x,0)/v.length,z=B?B.z:v.reduce((a,p)=>a+p.z,0)/v.length;app.mundo.toma({x,z:z-.3,d:${modo === 'pinta' ? 21 : 15},incl:.5,giro:.18,y:.7,v:6})},200)`);
  await esp(mo ? 900 : 1600); for (let k = 0; k < (mo ? 6 : 2); k++) { await pg.screenshot({ path: `${T}/${pre}-${k}.png`, timeout: 170000 }); await esp(mo ? 500 : 900); } if (mo) await corre('clearInterval(window._c)'); console.log(pre);
}
await br.close();
