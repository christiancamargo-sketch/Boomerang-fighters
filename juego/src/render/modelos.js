// ─────────────────────────────────────────────────────────────
// CARGA DE MODELOS (formato propio de herramientas/modelos/kit.py)
// Posiciones en uint16, normales en int8, color+rugosidad en uint8.
// ─────────────────────────────────────────────────────────────
import * as THREE from 'three';

export class Pack {
  constructor(head, bytes) {
    this.head = head;
    this.buf = bytes.buffer; this.off = bytes.byteOffset;
    if (this.off % 4) { this.buf = bytes.slice().buffer; this.off = 0; }
    this.cache = new Map();
  }

  has(name) { return !!this.head.meshes[name]; }
  names() { return Object.keys(this.head.meshes); }

  /** Datos crudos ya desempacados: {pos, nor, tin, uv, jnt, wgt, idx, n} */
  raw(name) {
    if (this.cache.has(name)) return this.cache.get(name);
    const e = this.head.meshes[name];
    if (!e) throw new Error(`modelo no encontrado: ${name}`);
    const o = this.off, n = e.n;
    const q = new Uint16Array(this.buf, o + e.pos, n * 3), pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) { const a = i % 3; pos[i] = e.lo[a] + (q[i] / 65535) * e.size[a]; }
    const r = {
      n, pos,
      nor: new Int8Array(this.buf, o + e.nor, n * 4),
      tin: new Uint8Array(this.buf, o + e.col, n * 4),
      idx: e.i32 ? new Uint32Array(this.buf, o + e.idx, e.ni) : new Uint16Array(this.buf, o + e.idx, e.ni),
      uv: null, jnt: null, wgt: null,
    };
    if (e.uv != null) {
      const u = new Uint16Array(this.buf, o + e.uv, n * 2); r.uv = new Float32Array(n * 2);
      for (let i = 0; i < n * 2; i++) { const a = i % 2; r.uv[i] = e.uvlo[a] + (u[i] / 65535) * e.uvs[a]; }
    }
    if (e.jnt != null) { r.jnt = new Uint8Array(this.buf, o + e.jnt, n * 4); r.wgt = new Uint8Array(this.buf, o + e.wgt, n * 4); }
    this.cache.set(name, r);
    return r;
  }

  /** Une varias mallas en una sola geometría. items: [{name, color?: THREE.Color (lineal), rough?, bone?, matrix?}] */
  geometry(items, { skin = false } = {}) {
    if (typeof items === 'string') items = [{ name: items }];
    const raws = items.map((it) => this.raw(it.name));
    const n = raws.reduce((s, r) => s + r.n, 0), ni = raws.reduce((s, r) => s + r.idx.length, 0);
    const pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), tin = new Uint8Array(n * 4);
    const anyUv = raws.some((r) => r.uv), uv = anyUv ? new Float32Array(n * 2) : null;
    const jnt = skin ? new Uint8Array(n * 4) : null, wgt = skin ? new Uint8Array(n * 4) : null;
    const idx = n > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let o = 0, io = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    items.forEach((it, k) => {
      const r = raws[k];
      pos.set(r.pos, o * 3); nor.set(r.nor, o * 4); tin.set(r.tin, o * 4);
      if (it.matrix) {
        nm.getNormalMatrix(it.matrix);
        for (let i = 0; i < r.n; i++) {
          v.fromArray(r.pos, i * 3).applyMatrix4(it.matrix).toArray(pos, (o + i) * 3);
          v.set(r.nor[i * 4], r.nor[i * 4 + 1], r.nor[i * 4 + 2]).applyMatrix3(nm).normalize().multiplyScalar(127);
          nor[(o + i) * 4] = v.x; nor[(o + i) * 4 + 1] = v.y; nor[(o + i) * 4 + 2] = v.z;
        }
      }
      if (it.color) {
        const c = [Math.sqrt(it.color.r), Math.sqrt(it.color.g), Math.sqrt(it.color.b)];
        for (let i = 0; i < r.n; i++) for (let a = 0; a < 3; a++) tin[(o + i) * 4 + a] = Math.min(255, r.tin[i * 4 + a] * c[a]);
      }
      if (it.rough != null) for (let i = 0; i < r.n; i++) tin[(o + i) * 4 + 3] = Math.round(it.rough * 255);
      if (uv && r.uv) uv.set(r.uv, o * 2);
      if (skin) {
        if (it.bone != null || !r.jnt) for (let i = 0; i < r.n; i++) { jnt[(o + i) * 4] = it.bone ?? 0; wgt[(o + i) * 4] = 255; }
        else { jnt.set(r.jnt, o * 4); wgt.set(r.wgt, o * 4); }
      }
      for (let i = 0; i < r.idx.length; i++) idx[io + i] = r.idx[i] + o;
      o += r.n; io += r.idx.length;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
    g.setAttribute('tinte', new THREE.BufferAttribute(tin, 4, true));
    if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(jnt, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(wgt, 4, true)); }
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.computeBoundingSphere();
    return g;
  }
}

/** Convierte lo que entregue esbuild (Uint8Array) o fetch (ArrayBuffer) en Pack. */
export const openPack = (head, data) => new Pack(typeof head === 'string' ? JSON.parse(head) : head, data instanceof Uint8Array ? data : new Uint8Array(data));
