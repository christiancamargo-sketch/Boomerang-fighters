// Icono de la app a partir de un personaje del juego: node herramientas/icono.mjs [HTML]  → recursos/ui/icono-{1024,512,192,180}.png y icono-mascara.png
import { createRequire } from 'node:module'; import { writeFileSync } from 'node:fs'; import { resolve } from 'node:path';
const pw = createRequire(import.meta.url)('/opt/node-tools/node_modules/playwright'), br = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pg = await (await br.newContext({ viewport: { width: 640, height: 360 } })).newPage(); await pg.goto('file://' + resolve(process.argv[2] || 'dist/index.html')); await pg.waitForFunction('window.listo', null, { timeout: 90000 });
const F = await pg.evaluate(async ([char, playera, gorra]) => {
  app.mundo.calidad('alta'); const R = app.retratos; R.S = 1024; const u = await R.crew(char, { playera, gorra }, 'feliz'), im = new Image(); im.src = u; await im.decode();
  // margen: 0 = a sangre (iPhone recorta las esquinas); la máscara de Android puede comerse hasta 20 % por lado
  const pinta = (S, margen) => { const cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d'), k = S / 1024; c.imageSmoothingQuality = 'high';
    const g = c.createRadialGradient(S * .5, S * .42, 0, S * .5, S * .5, S * .78); g.addColorStop(0, '#e2ff4d'); g.addColorStop(.55, '#ccff00'); g.addColorStop(1, '#9fd000'); c.fillStyle = g; c.fillRect(0, 0, S, S);
    c.fillStyle = 'rgba(11,11,13,.10)'; for (let j = 0; j < 15; j++) for (let i = 0; i < 15; i++) { const x = (i + (j % 2) / 2) * 76 * k, y = j * 72 * k, d = Math.hypot(x - S / 2, y - S / 2) / S; const r = Math.max(0, d - .30) * 52 * k; if (r > .5) { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } }
    const w = S * (margen ? 1.02 : 1.26), x = S * .5 - w * .541, y = S * (margen ? .5 : .48) - w * .423, /* centrado en gorra y cara; el cuerpo se sale por abajo */ lz = document.createElement('canvas'); lz.width = lz.height = S; const l = lz.getContext('2d'); l.imageSmoothingQuality = 'high';
    // contorno negro de calcomanía
    for (let a = 0; a < 48; a++) l.drawImage(im, x + Math.cos(a / 48 * 6.2832) * 17 * k, y + Math.sin(a / 48 * 6.2832) * 17 * k, w, w); l.globalCompositeOperation = 'source-in'; l.fillStyle = '#0b0b0d'; l.fillRect(0, 0, S, S);
    c.globalAlpha = .22; c.drawImage(lz, 0, 20 * k); c.globalAlpha = 1; c.drawImage(lz, 0, 0); c.drawImage(im, x, y, w, w); return cv.toDataURL('image/png'); };
  return { 1024: pinta(1024), 512: pinta(512), 192: pinta(192), 180: pinta(180), mascara: pinta(512, true) };
}, (process.argv[3] || 'lienzo,basic-negra,inkcap-roja').split(','));
for (const [k, v] of Object.entries(F)) writeFileSync(`recursos/ui/icono-${k}.png`, Buffer.from(v.split(',')[1], 'base64')); await br.close(); console.log(Object.keys(F).join(' '));
