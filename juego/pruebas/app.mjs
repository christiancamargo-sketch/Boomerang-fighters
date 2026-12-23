// Maneja el juego de verdad y saca capturas: node pruebas/app.mjs salida 1600x900 'paso' 'paso' …
//   paso = código que corre en la página (app disponible) | «=nombre» captura | «+ms» espera | «k:Enter» tecla
import { createRequire } from 'node:module'; import { mkdirSync } from 'node:fs'; import { resolve } from 'node:path';
const require = createRequire(import.meta.url), pw = require('/opt/node-tools/node_modules/playwright');
const [, , pre, tam, ...pasos] = process.argv, [W, H] = tam.split('x').map(Number); mkdirSync('pruebas/capturas/app', { recursive: true });
const br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const cx = await br.newContext({ viewport: { width: W, height: H }, hasTouch: !!process.env.TOQUE, isMobile: !!process.env.TOQUE }), pg = await cx.newPage(); let err = 0;
pg.on('pageerror', (e) => { err++; console.log('ERROR', e.message, (e.stack || '').split('\n').slice(1, 4).join(' | ').slice(0, 400)); }); pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|swiftshader|GL Driver/i.test(m.text())) console.log(m.type(), m.text().slice(0, 400)); });
if (process.env.GUARDADO) await cx.addInitScript((g) => { if (!localStorage.getItem('gorrazo.v1')) localStorage.setItem('gorrazo.v1', g); }, process.env.GUARDADO);
await pg.goto(process.env.URLJ || 'file://' + resolve(process.env.HTML || 'dist/index.html')); await pg.waitForFunction('window.listo', null, { timeout: 90000 }); if (process.env.TOQUE) await pg.evaluate(() => { app.entrada.ultimo = 'tactil'; });
for (const p of pasos) { try { if (p[0] === '=') { await pg.screenshot({ path: `pruebas/capturas/app/${pre}-${p.slice(1)}.png`, timeout: 60000 }); } else if (p[0] === '+') await pg.waitForTimeout(+p.slice(1)); else if (p.startsWith('k:')) await pg.keyboard.press(p.slice(2)); else if (p[0] === '?') console.log('→', JSON.stringify(await pg.evaluate(p.slice(1)))); else await pg.evaluate(`void (async () => { ${p} })()`); } catch (e) { err++; console.log('FALLA', p.slice(0, 80), e.message.slice(0, 300)); } }
await br.close(); process.exitCode = err ? 1 : 0;
