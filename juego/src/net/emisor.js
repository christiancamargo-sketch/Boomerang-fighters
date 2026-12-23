// Avisos mínimos (como EventTarget, pero sin DOM): on, off, once, emit.
export class Emisor {
  #m = new Map();
  /** Regresa una función para dejar de escuchar. */
  on(nombre, fn) {
    let s = this.#m.get(nombre);
    if (!s) this.#m.set(nombre, (s = new Set()));
    s.add(fn);
    return () => s.delete(fn);
  }
  off(nombre, fn) { this.#m.get(nombre)?.delete(fn); }
  once(nombre, fn) { const q = this.on(nombre, (...a) => { q(); fn(...a); }); return q; }
  addEventListener(n, fn) { this.on(n, fn); }
  removeEventListener(n, fn) { this.off(n, fn); }
  emit(nombre, dato) {
    const s = this.#m.get(nombre);
    if (!s) return;
    for (const fn of [...s]) {
      try { fn(dato); } catch (e) { console.error(`[sala] falló un aviso de "${nombre}"`, e); }
    }
  }
}
