// ─────────────────────────────────────────────────────────────
// LA BURLA: con la gorra puesta, `call` baila en su lugar (sin gorra sigue llamándola).
//   Riesgo → 1.15 s sin moverte; si caminas, atacas o te pegan, se corta y no ganas nada.
//   Premio → si la terminas con un rival vivo a menos de 6.5 m, sales «prendido»: tu siguiente
//            tiro sale a toda la carga aunque solo toques el botón. Se gasta al tirar o al caer.
// En la cuenta y al final de la ronda también se puede bailar, pero nada más por presumir.
// No agrega nada al estado: se ve por los eventos `burla`, `burlaFin` y `throw.prendido`.
// ─────────────────────────────────────────────────────────────
import { DT, dist2 } from './mate.js';

export const BURLA = { dura: 1.15, radio: 6.5, espera: 0.5, memoria: 0.35, quieto: 0.35 };

/** ¿Hay alguien vivo a quien le duela? */
function publico(m, J) {
  const s = J.s, S = m.state, r2 = BURLA.radio * BURLA.radio;
  for (const p of S.players) if (p.alive && !p.benched && m.rival(J.i, p.i) && dist2(p.x, p.z, s.x, s.z) < r2) return true;
  for (const f of S.foes) if (f.alive && dist2(f.x, f.z, s.x, s.z) < r2) return true;
  return !!S.boss && S.boss.hp > 0 && dist2(S.boss.x, S.boss.z, s.x, s.z) < (BURLA.radio + S.boss.r) ** 2;
}

/** Una vez por tick, ya que se leyeron los botones. `ml` = qué tanto empuja la palanca. */
export function burla(m, J, ml) {
  const s = J.s, S = m.state;
  if (J.burlaCd > 0) J.burlaCd -= DT;
  const estorbo = !s.alive || !s.hasCap || s.stun > 0 || s.push > 0 || s.dash > 0 || s.charging || s.hit > 0 || s.slip > 0;
  if (J.burla > 0) {
    J.burla -= DT;
    if (estorbo || ml > BURLA.quieto) { J.burla = 0; J.burlaCd = BURLA.espera; m.emit('burlaFin', { i: J.i, ok: false, premio: false, x: s.x, z: s.z }); } else if (J.burla <= 0) {
      J.burla = 0; J.burlaCd = BURLA.espera;
      const premio = S.phase === 'play' && !s.gold && !J.prendido && publico(m, J);
      if (premio) J.prendido = true;
      m.emit('burlaFin', { i: J.i, ok: true, premio, x: s.x, z: s.z });
    }
    return;
  }
  if (J.callEdge && s.hasCap) J.burlaB = BURLA.memoria; // corriendo no se puede: espera tantito a que sueltes la palanca
  if (J.burlaB > 0) {
    J.burlaB -= DT;
    if (!estorbo && ml <= BURLA.quieto && J.burlaCd <= 0 && (S.phase === 'play' || S.phase === 'countdown' || S.phase === 'roundEnd')) {
      J.burlaB = 0; J.burla = BURLA.dura; m.emit('burla', { i: J.i, x: s.x, z: s.z });
    }
  }
}

/** Vida nueva: se acabó el baile y lo prendido. */
export function sinBurla(J) { J.burla = 0; J.burlaB = 0; J.burlaCd = 0; J.prendido = false; }
