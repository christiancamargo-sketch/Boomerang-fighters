// Sonido de los muñecos en la vitrina: lo que hacen solos y lo que contestan cuando los tocas.
const TOCA = { gorra: ['cap_ground', { vol: .8, rate: 1.15 }], cara: ['shove', { vol: .55, rate: 1.35 }], panza: ['shove', { vol: .6, rate: 1.1 }], pies: ['swing', { vol: .5, rate: 1.3 }], letras: ['bounce_metal', { vol: .55, rate: 1.2 }] };
const HACE = {
  'toma-lata': ['shake', { vol: .4 }], 'deja-lata': ['bounce_metal', { vol: .22, rate: 1.4 }], idea: ['ui_unlock', { vol: .3, rate: 1.25 }], charco: ['puddle', { vol: .4, rate: 1.15 }], salpica: ['puddle', { vol: .45, rate: 1.35 }],
  estampa: ['stamp', { vol: .35, rate: 1.3 }], hilo: ['puntada', { vol: .35 }], despega: ['swing', { vol: .3, rate: 1.2 }], brinca: ['swing', { vol: .3, rate: 1.35 }], polvo: ['paso_tierra', { vol: .5 }], tope: ['bounce_madera', { vol: .4 }], burbuja: ['gota', { vol: .35, rate: .8 }], orbita: ['portal', { vol: .22, rate: 1.4 }],
};
const RISA = { cara: 'dolor', panza: 'risa', gorra: 'risa', pies: 'risa' };

export function suenaVitrina(app) {
  const V = app.vitrina; let ult = -9, n = 0; const ya = () => performance.now() / 1000;
  V.alTocar = (parte, char) => {
    const [s, o] = TOCA[parte] || TOCA.panza; app.audio.play(s, o); const t = ya(); n = t - ult < 1.1 ? n + 1 : 1; if (!char) return;
    if (n >= 5) { n = 0; app.audio.play('boss_stun', { vol: .5, rate: 1.3 }); app.audio.emote(char, 'dolor', { vol: .8, delay: .1 }); } // cinco seguidos: se marea
    else if (n === 1 || n === 3) app.audio.emote(char, RISA[parte] || 'risa', { vol: .75, delay: .04 }); ult = t;
  };
  // Los gestos que hacen solos van quedito y nunca más de uno cada medio segundo: es un menú, no una feria.
  let g = -9; V.alGesto = (que) => { const x = HACE[que], t = ya(); if (!x || t - g < .5) return; g = t; app.audio.play(...x); };
}
