// ─────────────────────────────────────────────────────────────
// QUE NO SE APAGUE LA PANTALLA del celular mientras se juega.
// 1) wakeLock: lo correcto, pero los navegadores solo lo dan en https o localhost.
// 2) Por Wi-Fi local (http) se usa un video chiquito en silencio: el sistema no apaga la
//    pantalla mientras un video con sonido se reproduce. Necesita un toque para empezar.
// 3) Si nada funciona, `hayQueAvisar` = true y la interfaz pide subir el bloqueo automático.
// ─────────────────────────────────────────────────────────────
import { VELA } from './vela.js';

export class Despierto {
  constructor() {
    this.modo = 'nada'; // nada | wakelock | video
    this.quiere = false; this.v = null; this.wl = null;
    globalThis.document?.addEventListener('visibilitychange', () => { if (!document.hidden && this.quiere) this.pide(); });
  }
  /** Llámalo dentro de un toque (pointerup/click) para que Safari deje reproducir el video. */
  async pide() {
    this.quiere = true;
    if (navigator.wakeLock) {
      try { if (!this.wl || this.wl.released) this.wl = await navigator.wakeLock.request('screen'); this.modo = 'wakelock'; return true; } catch { /* sigue con el video */ }
    }
    return this._video();
  }
  async _video() {
    try {
      // Que no corte la música de otras apps (Safari 16.4+).
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
      if (!this.v) {
        const v = this.v = document.createElement('video');
        v.className = 'vela'; v.setAttribute('playsinline', ''); v.setAttribute('title', 'GORRAZO'); v.setAttribute('aria-hidden', 'true'); v.disableRemotePlayback = true; v.tabIndex = -1;
        v.src = VELA;
        // Sin `loop`: con repetición automática Safari sí deja que se apague la pantalla. Se regresa a mano.
        v.addEventListener('timeupdate', () => { if (v.currentTime > v.duration - 1.2) v.currentTime = 0.05; });
        v.addEventListener('pause', () => { if (this.quiere && !document.hidden) v.play().catch(() => {}); });
        document.body.append(v);
      }
      await this.v.play();
      this.modo = 'video'; return true;
    } catch { this.modo = 'nada'; return false; }
  }
  suelta() { this.quiere = false; this.wl?.release?.().catch(() => {}); this.wl = null; this.v?.pause(); this.modo = 'nada'; }
  /** En iPhone por http no hay garantía: conviene sugerir subir el bloqueo automático. */
  get hayQueAvisar() { return this.modo !== 'wakelock'; }
}
