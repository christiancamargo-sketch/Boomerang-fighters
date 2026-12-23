// Visor interno para revisar modelos con el material y la luz reales del juego.
import * as THREE from 'three';
import { entornoEstudio } from '../src/render/materiales.js';
import { Muneco, hacerGorra, PACK } from '../src/render/muneco.js';
import { cargaMarca } from '../src/render/marca.js';
import { dibujaGorra, dibujaPlayera } from '../src/render/telas.js';
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(innerWidth, innerHeight); document.body.appendChild(r.domElement); document.body.style.margin = 0;
r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.05; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
const s = new THREE.Scene(); s.background = new THREE.Color(0x8d929c); s.environment = entornoEstudio(r); s.environmentIntensity = .8;
const sun = new THREE.DirectionalLight(0xfff0dc, 2.3); sun.position.set(4, 8, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4; sun.shadow.normalBias = .02; sun.shadow.bias = -.0005;
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6 }); s.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: 0x9aa0ab, roughness: .9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor);
const cam = new THREE.PerspectiveCamera(26, innerWidth / innerHeight, .1, 100);
window.montar = async (o) => {
  await cargaMarca();
  if (o.lienzo) { const c = o.lienzo[0] === 'g' ? dibujaGorra(o.lienzo[1], 1600) : dibujaPlayera(o.lienzo[1], 1600); document.body.innerHTML = ''; document.body.appendChild(c); return; }
  const { names = [], cols = 6, yaw = 0, dist = 13, high = 1.2, fx = 0, fy = .9, sep = 1.75, estado = {}, emote, pasos = 30, res = 1, gorras, lod = 0, ev, evt = 0 } = o;
  if (gorras) gorras.forEach((g, i) => { const m = hacerGorra(g, { W: 2048, lod }); m.position.set(((i % cols) - (cols - 1) / 2) * 1.35, .3, -Math.floor(i / cols) * 1.5); m.rotation.set(o.inc || 0, yaw, 0); s.add(m); });
  names.forEach((n, i) => {
    const [char, ropa, emo, np] = n.split(':'), m = new Muneco({ char, playera: ropa || undefined, res, lod }); m.root.position.set(((i % cols) - (cols - 1) / 2) * sep, 0, -Math.floor(i / cols) * 2.6); s.add(m.root); if (emo || emote) m.hacer(emo || emote);
    m.yaw = yaw; for (let k = 0; k < (np ? +np : pasos); k++) m.update(1 / 60, { rumbo: yaw, tieneGorra: true, ...estado }); if (ev) { m.evento(ev); for (let k = 0; k < evt; k++) m.update(1 / 60, { rumbo: yaw, tieneGorra: true, ...estado, ...(o.despues || {}) }); }
    if (o.ko) { m.desarma(1, .3); for (let k = 0; k < o.ko; k++) m.update(1 / 60, {}); }
  });
  cam.position.set(fx, high, dist); cam.lookAt(fx, fy, o.lz ?? -1); r.render(s, cam);
  return { calls: r.info.render.calls, tris: r.info.render.triangles };
};
window.listo = true;
