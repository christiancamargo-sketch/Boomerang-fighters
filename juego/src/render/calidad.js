// CALIDAD: tres niveles y ajuste automático si el equipo no alcanza 60 fps.
export const NIVELES_CALIDAD = {
  alta:  { id: 'alta',  dpr: 2,    sombra: 2048, post: true,  msaa: 4, bloom: 5, piso: 2048, lod: 0, tela: 2, particulas: 1,   relieve: true },
  media: { id: 'media', dpr: 1.5,  sombra: 1024, post: true,  msaa: 2, bloom: 4, piso: 1536, lod: 1, tela: 1, particulas: .65, relieve: true },
  baja:  { id: 'baja',  dpr: 1,    sombra: 0,    post: false, msaa: 0, bloom: 0, piso: 1024, lod: 1, tela: 1, particulas: .4,  relieve: false },
};
export function calidadSugerida() {
  const movil = matchMedia?.('(pointer: coarse)').matches, n = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4;
  if (movil) return n >= 6 && mem >= 4 ? 'media' : 'baja';
  return n >= 6 ? 'alta' : 'media';
}
/** Mide cuadros; avisa cuando conviene bajar. Nunca sube sola (evita parpadeo de calidad). */
export class Vigia {
  constructor(alBajar) { this.alBajar = alBajar; this.reinicia(); }
  reinicia() { this.n = 0; this.lentos = 0; this.espera = 90; }
  cuadro(ms) { if (this.espera-- > 0) return; this.n++; if (ms > 24) this.lentos++; if (this.n >= 150) { if (this.lentos > 75) this.alBajar?.(); this.n = 0; this.lentos = 0; } }
}
