// ─────────────────────────────────────────────────────────────
// Toma la foto de estudio de cada personaje para el vestidor del celular.
// Solo hace falta correrlo si cambian los modelos:  node servidor/retratos.mjs
// Necesita playwright (en /opt/node-tools o instalado aparte); el juego no lo usa.
// Los diseños de artistas no se publican: quien los trae puestos sale con la playera Basic.
// ─────────────────────────────────────────────────────────────
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { writeFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { recursos, loaders, fuentesCss } from '../plugin-recursos.mjs';

const JUEGO = join(dirname(fileURLToPath(import.meta.url)), '..'), SALIDA = join(JUEGO, 'src', 'net', 'retratos');
const req = createRequire(import.meta.url);
let pw; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { pw = req(m); break; } catch { /* siguiente */ } }
if (!pw) throw new Error('Falta playwright');

const codigo = `
import * as THREE from 'three';
import { Muneco } from './render/muneco.js';
import { cargaMarca } from './render/marca.js';
import { entornoEstudio } from './render/materiales.js';
import { CREW } from './datos/crew.js';
const W = 720, H = 840, DE_ARTISTA = new Set(['spooky', 'cafeina', 'cabra', 'mandala']);
window.toma = async () => {
  await cargaMarca();
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.setClearColor(0, 0); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const s = new THREE.Scene(); s.environment = entornoEstudio(r);
  const cam = new THREE.PerspectiveCamera(21, W / H, .1, 50); cam.position.set(0, 1.32, 5.9); cam.lookAt(0, .93, 0);
  const l = new THREE.DirectionalLight(0xfff0dc, 2.1); l.position.set(2.4, 4, 3.4); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.radius = 5; l.shadow.bias = -.0004; l.shadow.normalBias = .02; Object.assign(l.shadow.camera, { left: -2, right: 2, top: 2.6, bottom: -1 }); s.add(l);
  const k = new THREE.DirectionalLight(0xbfd6ff, 1.1); k.position.set(-3, 2, -2.5); s.add(k);
  const out = {};
  for (const c of CREW) {
    const m = new Muneco({ char: c.id, res: 2, playera: DE_ARTISTA.has(c.playera) ? 'basic-negra' : c.playera }); s.add(m.root);
    m.yaw = -.36; m.t = 1.2; m.blink = 9; for (let i = 0; i < 40; i++) { m.blink = 9; m.update(1 / 60, { rumbo: -.36, tieneGorra: true }); }
    r.render(s, cam);
    const g = document.createElement('canvas'); g.width = W / 2; g.height = H / 2; const x = g.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(r.domElement, 0, 0, g.width, g.height);
    // recorta los lados y el piso vacíos
    const d = x.getImageData(0, 0, g.width, g.height).data; let x0 = 1e9, x1 = 0, y0 = 1e9, y1 = 0; for (let j = 0; j < g.height; j++) for (let i = 0; i < g.width; i++) if (d[(j * g.width + i) * 4 + 3] > 8) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j); }
    const f = document.createElement('canvas'); f.width = x1 - x0 + 5; f.height = y1 - y0 + 5; f.getContext('2d').drawImage(g, x0 - 2, y0 - 2, f.width, f.height, 0, 0, f.width, f.height);
    out[c.id] = f.toDataURL('image/webp', .84); s.remove(m.root);
  }
  return out;
};`;
const js = await build({ stdin: { contents: codigo, resolveDir: join(JUEGO, 'src'), loader: 'js' }, bundle: true, write: false, format: 'iife', plugins: [recursos], loader: loaders, logLevel: 'error' });
const tmp = mkdtempSync(join(tmpdir(), 'retratos-')), pag = join(tmp, 'p.html');
writeFileSync(pag, `<!doctype html><meta charset="utf-8"><style>${fuentesCss()}</style><body><script>${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);
const b = await pw.chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.error('página:', e.message)); p.setDefaultTimeout(240_000);
  await p.goto(pathToFileURL(pag).href);
  const r = await p.evaluate(() => window.toma());
  mkdirSync(SALIDA, { recursive: true }); let t = 0;
  for (const [id, u] of Object.entries(r)) { const d = Buffer.from(u.split(',')[1], 'base64'); t += d.length; writeFileSync(join(SALIDA, `${id}.webp`), d); }
  console.log(`${Object.keys(r).length} retratos, ${(t / 1024).toFixed(0)} KB en ${SALIDA}`);
} finally { await b.close(); rmSync(tmp, { recursive: true, force: true }); }
