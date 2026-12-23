// Abre el navegador de la computadora en la dirección del juego.
import { spawn } from 'node:child_process';

export function ordenParaAbrir(url, plataforma = process.platform) {
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\/[\w\-./?=&]*$/.test(url)) return null; // solo nuestra propia dirección
  if (plataforma === 'win32') return ['rundll32.exe', ['url.dll,FileProtocolHandler', url]];
  if (plataforma === 'darwin') return ['open', [url]];
  return ['xdg-open', [url]];
}

export function abreNavegador(url) {
  return new Promise((ok) => {
    const o = ordenParaAbrir(url);
    if (!o) return ok(false);
    try {
      const h = spawn(o[0], o[1], { stdio: 'ignore', detached: true, windowsHide: true });
      h.on('error', () => ok(false));
      h.on('spawn', () => { h.unref(); ok(true); });
    } catch { ok(false); }
  });
}
