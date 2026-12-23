import { App } from './app/app.js';
const raiz = document.getElementById('juego'), carga = document.getElementById('carga');
const app = globalThis.app = new App(raiz);
app.arranca({ carga: (k) => carga?.style.setProperty('--v', k) }).then(() => { globalThis.listo = true; carga?.classList.add('fuera'); setTimeout(() => carga?.remove(), 600); }).catch((e) => { console.error(e); carga?.classList.add('mal'); const p = carga?.querySelector('p'); if (p) p.textContent = 'Este aparato no pudo abrir el juego en 3D. Prueba con Chrome, Edge o Safari actualizado.'; });
