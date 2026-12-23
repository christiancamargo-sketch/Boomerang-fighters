// ─────────────────────────────────────────────────────────────
// ¿QUÉ DIRECCIÓN DEBEN ESCRIBIR LOS AMIGOS?
// Una computadora puede tener muchas direcciones (Wi-Fi, cable, VPN, Docker,
// WSL, VirtualBox…). Aquí se ordenan para que la primera sea la del Wi-Fi de casa.
// ─────────────────────────────────────────────────────────────
import { networkInterfaces, hostname } from 'node:os';
import { createSocket } from 'node:dgram';

const VIRTUAL = /vethernet|virtualbox|vboxnet|vmware|vmnet|hyper-?v|\bwsl\b|docker|^br-|^veth|virbr|podman|^cni|flannel|^lxc|^lxd|parallels|^vnic|^bridge\d|npcap|loopback|bluetooth|^awdl|^llw|^anpi|^ap\d/i;
const VPN = /\bvpn\b|^tun|^tap|^utun|^wg|wireguard|tailscale|zerotier|^zt|hamachi|radmin|nordlynx|proton|openvpn|cisco|anyconnect|fortinet|forticlient|globalprotect|^ppp|^ipsec|warp/i;
const WIFI = /wi-?fi|wlan|^wl|wireless|inal[aá]mbric|airport/i;
const CABLE = /ethernet|^eth\d|^en[opsx]?\d|^em\d/i;
const MAC_VIRTUAL = /^(0a:00:27|08:00:27|00:50:56|00:0c:29|00:05:69|00:1c:14|00:15:5d|02:42|00:1c:42)/i;

export function tipoDeRango(ip) {
  const p = ip.split('.').map(Number);
  if (p.length !== 4 || p.some((n) => !(n >= 0 && n <= 255))) return 'invalida';
  const [a, b, c] = p;
  if (a === 127) return 'propia';
  if (a === 169 && b === 254) return 'sin-red';
  if (a === 192 && b === 168) return c === 56 ? 'virtualbox' : '192.168';
  if (a === 10) return '10';
  if (a === 172 && b >= 16 && b <= 31) return b === 17 && c === 0 && p[3] === 1 ? 'docker' : '172';
  if (a === 100 && b >= 64 && b <= 127) return 'cgnat';
  return 'publica';
}

const PUNTOS = { '192.168': 40, 10: 32, 172: 20, publica: -15, cgnat: -40, virtualbox: -60, docker: -80, 'sin-red': -90 };

/**
 * Ordena las direcciones de la más útil a la menos. `interfaces` tiene la forma de
 * os.networkInterfaces(); `salida` es la dirección que el sistema usaría para salir.
 */
export function ordenaDirecciones(interfaces, salida = null) {
  const res = [];
  for (const [nombre, dirs] of Object.entries(interfaces || {})) {
    for (const d of dirs || []) {
      if (d.internal || !(d.family === 'IPv4' || d.family === 4)) continue;
      const rango = tipoDeRango(d.address);
      if (rango === 'propia' || rango === 'invalida') continue;
      let p = PUNTOS[rango];
      let tipo = 'red';
      if (VIRTUAL.test(nombre) || MAC_VIRTUAL.test(d.mac || '')) { p -= 70; tipo = 'virtual'; }
      else if (VPN.test(nombre)) { p -= 60; tipo = 'vpn'; }
      else if (WIFI.test(nombre)) { p += 16; tipo = 'wifi'; }
      else if (CABLE.test(nombre)) { p += 9; tipo = 'cable'; }
      if (d.netmask === '255.255.255.255') { p -= 40; if (tipo === 'red') tipo = 'vpn'; }
      if (d.address === salida) p += 12;
      res.push({ ip: d.address, interfaz: nombre, tipo, puntos: p });
    }
  }
  res.sort((a, b) => b.puntos - a.puntos || (a.ip < b.ip ? -1 : 1));
  // Las virtuales solo se enseñan si no hay nada mejor.
  const buenas = res.filter((r) => r.puntos > 0);
  return buenas.length ? buenas : res.slice(0, 2);
}

/** Dirección de salida según el sistema. Conectar un socket UDP no manda ningún paquete;
 *  192.0.2.1 es una dirección reservada para ejemplos que no existe en internet. */
export function direccionDeSalida(espera = 300) {
  return new Promise((ok) => {
    let s;
    const fin = (v) => { clearTimeout(t); try { s?.close(); } catch { /* ya cerrado */ } ok(v); };
    const t = setTimeout(() => fin(null), espera);
    try {
      s = createSocket('udp4');
      s.on('error', () => fin(null));
      s.connect(9, '192.0.2.1', () => { let a = null; try { a = s.address().address; } catch { /* sin red */ } fin(a); });
    } catch { fin(null); }
  });
}

let _salida = null, _cuando = 0;
export async function direccionesLocales() {
  if (Date.now() - _cuando > 5000) { _salida = await direccionDeSalida(); _cuando = Date.now(); }
  return ordenaDirecciones(networkInterfaces(), _salida);
}

/** ¿El encabezado Host es de esta casa? Evita que una página de internet use nuestro servidor (DNS rebinding). */
export function hostPermitido(host) {
  if (typeof host !== 'string' || host.length > 100) return false;
  const h = host.replace(/:\d{1,5}$/, '').toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return tipoDeRango(h) !== 'invalida';
  if (/^\[[0-9a-f:.]+\]$/.test(h)) return true;
  if (h === 'localhost' || h.endsWith('.localhost')) return true;
  const yo = hostname().toLowerCase().replace(/\.local$/, '');
  return h === yo || h === `${yo}.local`;
}

export const esPropia = (dir) => /^(::1|127\.|::ffff:127\.)/.test(dir || '');
