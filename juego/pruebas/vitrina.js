// Visor de la Vitrina (menús 3D). VISOR=pruebas/vitrina.js node pruebas/visor.mjs salida.png '{"modo":"portada"}' 1600x900
// op: opciones del modo · cuadros · hacer: [{ en, f:'pon'|'gira'|'emote'|…, a:[…] }] · calidad · guia:true pinta la zona libre
import { Mundo } from '../src/render/mundo.js';
import { Vitrina } from '../src/render/vitrina.js';
document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'; const cv = document.createElement('canvas'); cv.style.cssText = 'width:100vw;height:100vh;display:block'; document.body.appendChild(cv);
window.montar = async (o = {}) => {
  const m = new Mundo(cv, { calidad: o.calidad || 'alta' }); m.calidadFija = true; await m.prepara(); const v = new Vitrina(m); window.M = m; window.V = v; const t0 = performance.now(); v.monta(o.modo || 'portada', o.op || {}); const ms = Math.round(performance.now() - t0);
  const n = o.cuadros ?? 60, dib = m.post.dibuja; for (let i = 0; i < n; i++) { for (const h of (o.hacer || []).filter((q) => q.en === i)) v[h.f](...(h.a || [])); m.post.dibuja = i >= n - 2 ? dib : () => {}; v.dibuja(i ? 1 / 30 : .001); } m.post.dibuja = dib;
  if (o.guia) { const Z = v._zona(), d = document.createElement('div'); d.style.cssText = `position:fixed;left:${Z[0] * 100}%;top:${Z[1] * 100}%;width:${(Z[2] - Z[0]) * 100}%;height:${(Z[3] - Z[1]) * 100}%;outline:1px dashed #fff`; document.body.appendChild(d); for (let i = 0; i < 9; i++) for (const p of ['cabeza', 'pies']) { const q = v.donde(i, p); if (!q) continue; const e = document.createElement('i'); e.style.cssText = `position:fixed;left:${q.x - 4}px;top:${q.y - 4}px;width:8px;height:8px;background:${p === 'pies' ? '#0ff' : '#f0f'}`; document.body.appendChild(e); } }
  return { calls: m.r.info.render.calls, tris: m.r.info.render.triangles, geos: m.r.info.memory.geometries, tex: m.r.info.memory.textures, msMonta: ms };
};
window.listo = true;
