// Corre el juego en WebKit (el motor de Safari/iPhone) con MiniBrowser. Requiere: apt-get install webkit2gtk-driver xvfb
// node pruebas/webkit.mjs dist pruebas/capturas/wk 1280x800 "js" +ms =foto "?expr"
import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs'; import http from 'node:http'; import { readFileSync, existsSync } from 'node:fs'; import { join, extname } from 'node:path';
const [D, out, tam, ...pasos] = process.argv.slice(2), [W, H] = tam.split('x').map(Number), P = 4500 + (process.pid % 400), PH = P + 500;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mp3': 'audio/mpeg', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = join(D, q.url.split('?')[0]); if (!existsSync(f) || q.url === '/') { r.statusCode = 404; return r.end('no'); } r.setHeader('content-type', T[extname(f)] || 'text/plain'); r.end(readFileSync(f)); }).listen(PH);
const wd = spawn('xvfb-run', ['-a', '-s', `-screen 0 ${W + 60}x${H + 160}x24 +extension GLX`, 'WebKitWebDriver', `--port=${P}`], { env: { ...process.env, LIBGL_ALWAYS_SOFTWARE: '1', WEBKIT_DISABLE_COMPOSITING_MODE: '', GDK_BACKEND: 'x11', no_proxy: '*', NO_PROXY: '*', WEBKIT_DISABLE_SANDBOX_THIS_IS_DANGEROUS: '1' }, stdio: ['ignore', 'inherit', 'inherit'], detached: true });
const d = (ms) => new Promise((r) => setTimeout(r, ms)); const pide = async (m, u, b) => { const r = await fetch(`http://127.0.0.1:${P}${u}`, { method: m, headers: { 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); const j = await r.json(); if (j.value?.error) throw new Error(j.value.error + ': ' + j.value.message); return j.value; };
let sid; const cierra = () => { try { process.kill(-wd.pid); } catch { /* ya */ } srv.close(); };
try {
  await d(2500); const s = await pide('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } }); sid = s.sessionId; const B = `/session/${sid}`;
  console.log(s.capabilities.browserName, s.capabilities.browserVersion); await pide('POST', `${B}/timeouts`, { script: 60000, pageLoad: 120000 }); await pide('POST', `${B}/window/rect`, { width: W, height: H }).catch((e) => console.log('rect', e.message));
  await pide('POST', `${B}/url`, { url: `http://127.0.0.1:${PH}/index.html` });
  const ev = (js) => pide('POST', `${B}/execute/sync`, { script: js, args: [] });
  for (let i = 0; i < 90; i++) { if (await ev('return !!window.listo')) { console.log('listo', i, 's'); break; } await d(1000); }
  console.log(JSON.stringify(await ev('return {ua:navigator.userAgent, tam:[innerWidth,innerHeight,devicePixelRatio], err:window.__err||null, gl:(()=>{const c=document.createElement("canvas").getContext("webgl2");return c?c.getParameter(c.VERSION):null})()}')));
  await ev('window.__e=[];addEventListener("error",e=>__e.push(e.message));addEventListener("unhandledrejection",e=>__e.push("P:"+(e.reason&&e.reason.message||e.reason)));const ce=console.error;console.error=(...a)=>{__e.push("C:"+a.join(" ").slice(0,400));ce(...a)};');
  for (const p of pasos) { if (p[0] === '+') await d(+p.slice(1)); else if (p[0] === '=') { writeFileSync(`${out}-${p.slice(1)}.png`, Buffer.from(await pide('GET', `${B}/screenshot`), 'base64')); console.log('foto', p.slice(1)); } else if (p[0] === '?') console.log(p, '→', JSON.stringify(await ev(`return (${p.slice(1)})`))); else await ev(p); }
  console.log('errores', JSON.stringify(await ev('return window.__e')));
} catch (e) { console.log('FALLÓ', e.message); } finally { if (sid) await pide('DELETE', `/session/${sid}`).catch(() => {}); cierra(); }
process.exit(0);
