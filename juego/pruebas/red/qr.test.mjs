import test from 'node:test';
import assert from 'node:assert/strict';
import { qrMatriz, qrSVG, qrTexto } from '../../src/net/qr.js';
import { deFuera } from './ayuda.mjs';

const jsQR = deFuera('jsqr');

/** Dibuja la matriz en RGBA con margen, como la vería una cámara. */
function pinta({ n, m }, px = 5, margen = 4) {
  const t = (n + margen * 2) * px;
  const d = new Uint8ClampedArray(t * t * 4).fill(255);
  for (let y = 0; y < t; y++) for (let x = 0; x < t; x++) {
    const f = Math.floor(y / px) - margen, c = Math.floor(x / px) - margen;
    if (f >= 0 && c >= 0 && f < n && c < n && m[f][c]) d.fill(11, (y * t + x) * 4, (y * t + x) * 4 + 3);
  }
  return { d, t };
}

test('un QR conocido sale idéntico módulo a módulo en tamaño y ojos', () => {
  const q = qrMatriz('http://192.168.1.20:7777/e');
  assert.equal(q.version, 2); assert.equal(q.n, 25);
  assert.deepEqual(q.m[0].slice(0, 8), [1, 1, 1, 1, 1, 1, 1, 0]);
});

test('lo lee un decodificador ajeno (jsQR) en las 10 versiones', { skip: jsQR ? false : 'falta jsqr (GORRAZO_HERR)' }, () => {
  const lee = jsQR.default || jsQR;
  const vistas = new Set();
  let malos = 0;
  for (let largo = 1; largo <= 213; largo += 1) {
    const txt = ('http://192.168.1.20:7777/entrar?sala=B7KM&' + 'gorrazo-INKCAP_áñ/'.repeat(12)).slice(0, largo);
    const bytes = new TextEncoder().encode(txt).length;
    if (bytes > 213) continue;
    const q = qrMatriz(txt); vistas.add(q.version);
    const { d, t } = pinta(q);
    const r = lee(d, t, t);
    if (!r || r.data !== txt) malos++;
  }
  assert.equal(malos, 0);
  assert.deepEqual([...vistas].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
});

test('aguanta daño: con 10 % de la zona de datos tachada se sigue leyendo', { skip: jsQR ? false : 'falta jsqr' }, () => {
  const lee = jsQR.default || jsQR;
  const txt = 'http://192.168.100.200:7777/entrar?sala=B7KM';
  const q = qrMatriz(txt);
  const k = Math.floor(q.n * 0.24), a = Math.floor(q.n / 2 - k / 2);
  for (let f = a; f < a + k; f++) for (let c = a; c < a + k; c++) q.m[f][c] = 0;
  const { d, t } = pinta(q);
  assert.equal(lee(d, t, t)?.data, txt);
});

test('rechaza lo que no cabe y el SVG es válido y sin texto ajeno', () => {
  assert.throws(() => qrMatriz('x'.repeat(214)));
  assert.equal(qrMatriz('x'.repeat(213)).version, 10);
  const s = qrSVG('http://10.0.0.5:7777/"><script>');
  assert.ok(s.startsWith('<svg') && !s.includes('script'));
  assert.ok(!/NaN|undefined/.test(s));
  assert.ok(qrTexto('hola').length > 10);
});
