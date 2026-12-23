// Dibujos del control: todo en SVG, sin imágenes externas.

/** Dibujo de la tela sobre la copa (círculo de radio 43 con centro en −10,0). */
function telaDe(g) {
  const A = (f) => Array.from({ length: 12 }, (_, i) => f(i)).join('');
  switch (g.dibujo) {
    case 'cuadros': return `<path fill="#141417" d="${A((y) => A((x) => ((x + y) % 2 ? '' : `M${-58 + x * 9} ${-50 + y * 9}h9v9h-9z`)))}"/>`;
    case 'sarape': return A((i) => `<path d="M${-56 + i * 8} -50v100" stroke="${['#b3202c', '#ff9a1f', '#17171a', '#ffe27a', '#1f6bae', '#e0457b', '#f6f4ee', '#1fa06a', '#b3202c', '#ff9a1f', '#17171a', '#ffe27a'][i]}" stroke-width="8.3"/>`);
    case 'flamas': return `<path fill="#ff7a1a" d="M40 -40C20 -34 8 -36 -4 -26c10-1 14 2 16 6-10-2-26 0-34 10 12-3 22-1 26 5-10 0-20 4-26 13 12-5 22-4 28 1-8 2-14 7-16 14 10-4 20-4 30 2z"/><path fill="#ffd23e" d="M40 -30C28 -27 18 -28 12 -21c8 0 12 3 13 7-9-2-18 1-23 8 9-2 17 0 20 5-7 0-13 4-16 10 9-3 16-2 22 3z"/>`;
    case 'chorreo': return '<path fill="#2a1030" d="M44 -46v92H22c0-7-10-6-10-11s8-4 8-9-22-3-22-9 18-3 18-8-12-3-12-8 14-3 14-8-24-3-24-9 26-4 26-10-10-4-10-9 12-6 12-11z"/>';
    case 'camuflaje': return '<g><path fill="#2d3524" d="M-50 -20c8-12 24-6 26 4s-14 14-22 8zM-8 -40c10-4 24 2 22 12s-18 8-24 2 -4-12 2-14zM4 8c12-6 28 0 26 10S6 32-2 24 0 10 4 8zM-38 16c10-4 18 4 16 12s-16 12-22 4 0-14 6-16z"/><path fill="#8a8a5c" d="M-28 -34c8-2 12 4 8 9s-14 3-14-2 2-6 6-7zM12 -8c8-4 16 2 14 8s-14 6-18 0 0-6 4-8zM-22 4c6-4 14 0 12 6s-12 6-15 2 0-6 3-8z"/></g>';
    case 'estrellas': return `<g fill="#ffe27a">${[[-30, -20, 1.6], [-6, -28, 2.4], [14, -14, 1.5], [-38, 8, 2.2], [-18, 20, 1.5], [8, 24, 2.3], [-14, -8, 1.2], [20, 6, 1.4]].map(([x, y, r]) => `<path d="M${x} ${y - r * 2.4}l${r * 0.7} ${r * 1.7} ${r * 1.7} ${r * 0.7}-${r * 1.7} ${r * 0.7}-${r * 0.7} ${r * 1.7}-${r * 0.7}-${r * 1.7}-${r * 1.7}-${r * 0.7} ${r * 1.7}-${r * 0.7}z"/>`).join('')}</g>`;
    case 'cafe': return '<circle cx="-22" cy="-6" r="17" fill="none" stroke="#7a4a26" stroke-width="3.4" stroke-dasharray="62 6 30 4" opacity=".75"/><circle cx="10" cy="22" r="2.6" fill="#7a4a26" opacity=".7"/>';
    default: return '';
  }
}

/** Gorra vista desde arriba, con la visera hacia la derecha (ángulo 0). `g` = ficha de datos/ropa.js */
export function gorraArriba(g = {}, id = 'g') {
  const tela = g.tela || '#1a1a1d', visera = g.visera || g.tela || '#1a1a1d', logo = g.puff || g.emblema?.color || (luz(tela) > 0.42 ? '#17171a' : '#f7f6f2');
  const claro = luz(tela) > 0.42, cos = claro ? '#0000003d' : '#ffffff42', texto = g.id === 'lienzo' ? '' : g.emblema?.txt || (g.puff ? 'INKCAP' : '');
  const V = 'M6 -40C34 -42 60 -31 65 -10C66.5 -4 66.5 4 65 10C60 31 34 42 6 40z';
  return `<g>
    <defs><radialGradient id="${id}b" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff" stop-opacity="${claro ? 0.45 : 0.26}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient>
    <linearGradient id="${id}v" x1="0" x2="1"><stop offset=".4" stop-color="#000" stop-opacity=".5"/><stop offset=".62" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".12"/></linearGradient><clipPath id="${id}c"><circle cx="-10" r="43"/></clipPath></defs>
    ${g.dibujo === 'cuernos' ? '<g fill="#f3e6c8" stroke="#00000055" stroke-width="1.5"><path d="M-22 -38C-26 -56 -14 -66 2 -66C-6 -58 -6 -50 -4 -41z"/><path d="M-22 38C-26 56 -14 66 2 66C-6 58 -6 50 -4 41z"/></g>' : ''}
    <path d="${V}" fill="${visera}"/><path d="${V}" fill="url(#${id}v)"/>
    <g fill="none" stroke="${luz(visera) > 0.42 ? '#0000003a' : '#ffffff4a'}" stroke-width="1.1" stroke-dasharray="3 2.4"><path d="M22 -35.5C42 -34 56 -26 60 -9C61 -3 61 3 60 9C56 26 42 34 22 35.5"/><path d="M26 -29C41 -27 51 -20 54 -8C55 -3 55 3 54 8C51 20 41 27 26 29"/></g>
    <circle cx="-10" r="43" fill="${tela}"/><g clip-path="url(#${id}c)">${telaDe(g)}</g>
    <g fill="none" stroke="${cos}" stroke-width="1.5"><path d="M-10 0C2 -14 9 -26 11 -37M-10 0C2 14 9 26 11 37M-10 0C-22 -14 -29 -26 -31 -37M-10 0C-22 14 -29 26 -31 37M-10 0H-53M-10 0H6"/></g>
    <g fill="${cos}"><circle cx="0" cy="-29" r="1.7"/><circle cx="0" cy="29" r="1.7"/><circle cx="-28" cy="-25" r="1.7"/><circle cx="-28" cy="25" r="1.7"/><circle cx="-38" cy="-7" r="1.7"/><circle cx="-38" cy="7" r="1.7"/></g>
    <circle cx="-10" r="43" fill="url(#${id}b)"/>
    ${texto ? `<g transform="translate(14 0) rotate(90)"><text text-anchor="middle" y="6" font-family="Barlow Condensed,Impact,sans-serif" font-weight="900" font-style="italic" font-size="${texto.length > 5 ? 17 : 20}" fill="${logo}" stroke="${claro ? '#fff5' : '#0007'}" stroke-width="2" paint-order="stroke">${texto}</text></g>` : ''}
    <circle cx="-10" r="4.6" fill="${visera}" stroke="#0005"/>
  </g>`;
}

export function luz(hex) {
  const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16) || 0;
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
}

export const ICONO = {
  dash: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M20 6l22 18-22 18V31H9l5-7-5-7h11z"/><path d="M2 14h9v4H2zM0 22h7v4H0zM2 30h9v4H2z"/></svg>',
  golpe: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M10 20c0-3 2-5 5-5V9c0-2.5 2-4 4-4s4 1.5 4 4V8c0-2.5 2-4 4-4s4 1.5 4 4v2c0-2 2-3.5 4-3.5s4 1.5 4 4V28c0 8-5 13-12 13h-4c-4 0-7-2-9-5l-5-8c-2-3-1-6 1-8z"/><path d="M3 8l5 4M1 17h6M12 1l1 6" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" fill="none"/></svg>',
  empujon: '<svg viewBox="0 0 48 48" fill="currentColor"><path d="M4 12c0-2 1.5-3 3-3s3 1 3 3V9c0-2 1.5-3 3-3s3 1 3 3v1c0-2 1.5-3 3-3s3 1 3 3v3c0-1.6 1.3-2.7 2.8-2.7S27.6 11 27.6 13v14c0 8-4 13-11 13S4 35 4 28z"/><path d="M34 15l9 9-9 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  burla: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 14l8 4-8 4M36 14l-8 4 8 4M9 29c8 6 22 6 30 0"/><path d="M21 33v5a4.5 4.5 0 0 0 9 0v-6z" fill="currentColor"/></svg>',
  pausa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>',
  menu: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M2 4h20v4H2zM2 11h14v4H2zM2 18h20v3.5H2z"/></svg>',
  izq: '<svg viewBox="0 0 34 44"><path d="M27 4L7 22l20 18" fill="none" stroke="#f6f4ee" stroke-width="8" stroke-linejoin="miter"/></svg>',
  der: '<svg viewBox="0 0 34 44"><path d="M7 4l20 18L7 40" fill="none" stroke="#f6f4ee" stroke-width="8" stroke-linejoin="miter"/></svg>',
  gira: '<svg class="gira" viewBox="0 0 60 60"><circle cx="30" cy="30" r="23" fill="none" stroke="#ffffff22" stroke-width="8"/><path d="M30 7a23 23 0 0 1 23 23" fill="none" stroke="#ccff00" stroke-width="8" stroke-linecap="round"/></svg>',
};

export const PALANCA = `<svg viewBox="0 0 148 148"><circle cx="74" cy="74" r="70" fill="#17171bcc" stroke="#ffffff26" stroke-width="3"/><g fill="#ffffff52"><path d="M74 12l9 11H65zM74 136l9-11H65zM12 74l11-9v18zM136 74l-11-9v18z"/></g></svg>`;

const muneco = (src, x, y, h) => (src ? `<g transform="translate(${x} ${y})"><image href="${src}" x="${-h * 0.36}" y="0" width="${h * 0.72}" height="${h}" preserveAspectRatio="xMidYMax meet"/></g>` : '');
const escena = (a, b, w, h) => `<rect width="${w}" height="${h}" fill="#2a2440"/><path d="M0 ${h * 0.3}h${w}v${h}H0z" fill="#3a3159"/><g fill="#4b4070"><path d="M${w * 0.06} ${h * 0.12}h${w * 0.2}v${h * 0.5}H${w * 0.06}zM${w * 0.72} ${h * 0.05}h${w * 0.22}v${h * 0.55}H${w * 0.72}z"/></g><path d="M0 ${h * 0.72}h${w}v${h * 0.3}H0z" fill="#ff9d5c"/><path d="M0 ${h * 0.72}h${w}v3H0z" fill="#ffc48f"/>${muneco(a, w * 0.25, h * 0.2, h * 0.76)}${muneco(b, w * 0.77, h * 0.24, h * 0.72)}<path d="M${w * 0.4} ${h * 0.36}q${w * 0.1}-${h * 0.17} ${w * 0.2}-${h * 0.02}" fill="none" stroke="#ccff00" stroke-width="${h * 0.045}" stroke-linecap="round"/><g transform="translate(${w * 0.6} ${h * 0.38}) rotate(24) scale(${h / 520})">${gorraArriba({ tela: '#c4122c', puff: '#f7f6f2' }, `e${Math.round(w)}`)}</g>`;

/** Celular mostrando el juego: «pantalla propia». */
export const artePantalla = (r) => `<svg viewBox="0 0 210 150"><g transform="rotate(-7 105 75) translate(12 24)"><rect x="-3" y="1" width="192" height="106" rx="19" fill="#000" opacity=".5"/><rect width="186" height="102" rx="18" fill="#f6f4ee"/><rect x="4" y="4" width="178" height="94" rx="14" fill="#0b0b0d"/><svg x="11" y="9" width="164" height="84" viewBox="0 0 164 84">${escena(r.michi, r.seri, 164, 84)}</svg></g></svg>`;
/** La tele con el juego y el celular de control enfrente. */
export const arteControl = (r) => `<svg viewBox="0 0 210 159"><path d="M88 100h34l7 14H81z" fill="#26262c"/><rect x="24" y="4" width="162" height="100" rx="9" fill="#0b0b0d"/><svg x="30" y="10" width="150" height="86" viewBox="0 0 150 86">${escena(r.osote, r.axo, 150, 86)}</svg>
<g transform="rotate(-6 105 116)"><rect x="29" y="83" width="152" height="66" rx="17" fill="#0004"/><rect x="29" y="79" width="152" height="66" rx="17" fill="#f6f4ee"/><rect x="33" y="83" width="144" height="58" rx="13.5" fill="#0b0b0d"/><circle cx="66" cy="112" r="19" fill="#26262c"/><circle cx="71" cy="108" r="10.5" fill="#f6f4ee"/><circle cx="147" cy="113" r="21" fill="#26262c"/><g transform="translate(147 113) rotate(-32) scale(.33)">${gorraArriba({ tela: '#ccff00', puff: '#0b0b0d' }, 'ec')}</g><circle cx="113" cy="98" r="8" fill="#cc1111"/><circle cx="110" cy="123" r="8" fill="#f6f4ee"/></g></svg>`;

/** Silueta de respaldo cuando no hay retrato del personaje. */
export const silueta = (color) => `<svg viewBox="0 0 200 220"><path d="M58 214c-6-40 10-62 42-62s48 22 42 62z" fill="#17171a"/><ellipse cx="100" cy="98" rx="74" ry="66" fill="${color}"/><ellipse cx="78" cy="76" rx="26" ry="15" fill="#fff" opacity=".28"/><ellipse cx="74" cy="112" rx="10" ry="13" fill="#121016"/><ellipse cx="126" cy="112" rx="10" ry="13" fill="#121016"/><path d="M26 84C28 34 62 14 100 14s72 20 74 70c-30-14-118-14-148 0z" fill="#1a1a1d"/><path d="M34 82c30-13 102-13 132 0 10 5 14 14 10 18-40-16-112-16-152 0-4-4 0-13 10-18z" fill="#26262b"/></svg>`;
