// GORRAZO · a qué suena la Cascarita. Usa los sonidos del manifiesto a otro tono; audio.js las junta con las suyas.

/** m = lo que presta el motor: { toca, agacha, remate, gestoVoz, voz, mio } */
export const sonidosFut = ({ toca, agacha, remate, gestoVoz, voz, mio }) => {
  const lim = (v, a, b) => Math.max(a, Math.min(b, v)), azar = (a, b) => a + Math.random() * (b - a);
  const silbato = (n = 1, delay = 0, vol = 0.8) => { for (let k = 0; k < n; k++) toca('whistle', { delay: delay + k * 0.24, vol, rate: k === n - 1 && n > 1 ? 0.94 : 1.04, force: true }); };
  /** Balón de vinil: un golpe seco abajo y un «poc» hueco encima. */
  const poc = (e, k, vol = 1) => { toca('bounce_madera', { x: e.x, z: e.z, rate: lim(0.5 + 0.16 * k, 0.5, 0.72) * azar(0.96, 1.05), vol: vol * (0.6 + 0.6 * k) }); };
  return {
    kick(e) {
      const k = lim(e.v / 21, 0.2, 1), q = { x: e.x, z: e.z }, v = e.i >= 0 ? mio(e.i) : 1; poc(e, k, v);
      toca(e.tipo === 'gorra' ? 'hit' : 'shove', { ...q, rate: 0.92 - 0.24 * k, vol: (0.55 + 0.6 * k) * v, delay: 0.005 });
      if (e.fuerte) { toca('impacto', { ...q, rate: 1.12, vol: 0.85 * v }); toca('throw_fuerte', { ...q, rate: 0.8, vol: 0.6, delay: 0.03 }); agacha(0.25, 0.2); }
    },
    ballBounce(e, S, A) {
      const k = lim(e.v / 16, 0.1, 1), q = { x: e.x, z: e.z };
      if (e.what === 'poste') { toca('bounce_metal', { ...q, rate: 0.78, vol: 0.8 + 0.6 * k }); toca('clank', { ...q, rate: 0.72, vol: 0.45 + 0.5 * k }); if (e.v > 5 && S.ball && S.ball.st !== 'gol') toca('crowd_ooh', { delay: 0.12, vol: 0.55 + 0.4 * k, rate: 1.04 }); return; }
      if (e.what === 'red') { toca('swing', { ...q, rate: 0.6, vol: 0.5 + 0.5 * k }); return; }
      poc(e, k); toca(e.what === 'mueble' ? A.rebote[0] : 'bounce_muro', { ...q, rate: 0.7, vol: 0.35 + 0.5 * k, delay: 0.008 });
    },
    ballLand(e) { poc(e, lim(e.v / 9, 0.1, 1), 0.8); if (e.v > 8) toca('cap_ground', { x: e.x, z: e.z, rate: 0.6, vol: 1.1 }); },
    ballPull(e) { toca('recall', { x: e.x, z: e.z, rate: 0.72, vol: 0.9 * mio(e.i) }); },
    ballHit(e) { toca('shove', { x: e.x, z: e.z, rate: 0.75, vol: 1.1 }); if (voz(e.v)) gestoVoz(voz(e.v), 'dolor', { x: e.x, delay: 0.04, rate: 1.08 }); toca('crowd_ooh', { delay: 0.1, vol: 0.5 }); },
    save(e) { toca('deflect', { x: e.x, z: e.z, rate: 0.82, vol: 0.9 }); toca('crowd_clap', { delay: 0.12, vol: 0.75 }); if (voz(e.i)) gestoVoz(voz(e.i), 'porra', { x: e.x, delay: 0.2, vol: 0.75 }); },
    ballFall(e) { toca('fall', { x: e.x, z: e.z, rate: 0.82, vol: 0.9 }); toca('crowd_ooh', { delay: 0.2, vol: 0.5, rate: 0.94 }); },
    ballStuck() { toca('no_aplica', { vol: 0.6 }); },
    ballDrop(e) { silbato(1, 0.02, 0.5); toca('can_spawn', { x: e.x, z: e.z, rate: 0.75, delay: 0.15, vol: 0.8 }); },
    goal(e, S) {
      const q = { x: e.x * 0.6 }; toca('swing', { ...q, rate: 0.5, vol: 1.2, force: true }); toca('ko_final', { x: e.x * 0.4, rate: 1.06, vol: 0.9 }); agacha(0.75, 1.5); silbato(e.fin ? 3 : 1, 0.12, 0.75);
      if (e.own) { toca('oops', { delay: 0.3, vol: 1 }); toca('crowd_ooh', { delay: 0.22, vol: 1, rate: 0.9, force: true }); if (voz(e.i)) gestoVoz(voz(e.i), 'dolor', { delay: 0.5, rate: 0.9 }); const r = S.players && S.players.find((p) => p.team === e.team); if (r && voz(r.i)) gestoVoz(voz(r.i), 'risa', { delay: 0.95 }); toca('crowd_clap', { delay: 1.1, vol: 0.6 }); return; }
      toca('crowd_cheer', { delay: 0.18, vol: 1.15, force: true }); toca('crowd_clap', { delay: 0.75, vol: 0.9 }); toca('crowd_cheer', { delay: 1.35, vol: 0.7, rate: 1.06, force: true });
      if (voz(e.i)) gestoVoz(voz(e.i), 'porra', { delay: 0.5, vol: 1.1 }); remate('ronda_ganada', { delay: 0.45 });
    },
    golden() { toca('sudden', {}); silbato(2, 0.1, 0.7); agacha(0.6, 1.1); toca('crowd_ooh', { delay: 0.5, vol: 0.8 }); },
  };
};
