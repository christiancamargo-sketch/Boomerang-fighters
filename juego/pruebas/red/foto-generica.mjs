// Empaquetado genérico de fotos para cuando sim/foto.js todavía no existe: la forma como texto
// y los números aparte (int32 en milésimas). Pesa más que el definitivo.
export function encodeState(s) {
  const nums = [];
  const f = (v) => (typeof v === 'number' ? (nums.push(Math.round(v * 1000)), 0) : v instanceof Uint8Array ? { $u: Buffer.from(v).toString('base64') } : Array.isArray(v) ? v.map(f) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, f(x)])) : v);
  const t = new TextEncoder().encode(JSON.stringify(f(s))), o = new Uint8Array(4 + nums.length * 4 + t.length), d = new DataView(o.buffer);
  d.setUint32(0, nums.length); nums.forEach((n, i) => d.setInt32(4 + i * 4, n)); o.set(t, 4 + nums.length * 4);
  return o;
}
export function decodeState(b) {
  const d = new DataView(b.buffer, b.byteOffset, b.byteLength), n = d.getUint32(0); let i = 0;
  const f = (v) => (typeof v === 'number' ? d.getInt32(4 + 4 * i++) / 1000 : Array.isArray(v) ? v.map(f) : v && v.$u !== undefined ? new Uint8Array(Buffer.from(v.$u, 'base64')) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, f(x)])) : v);
  return f(JSON.parse(new TextDecoder().decode(b.subarray(4 + n * 4))));
}
