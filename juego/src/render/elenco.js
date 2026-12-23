// ELENCO: enemigos GENERIK, jefes y objetos de los niveles. (Provisional: cajas de color.)
import * as THREE from 'three';
const simple = (c, w, h, d) => { const root = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: c, roughness: .5 })); m.position.y = h / 2; m.castShadow = true; root.add(m); return { root, update(dt, s) { if (s.face != null) root.rotation.y = Math.PI / 2 - s.face; root.visible = s.alive !== false; }, evento() {}, dispose() { root.removeFromParent(); } }; };
export const crearEnemigo = () => simple('#9a988f', .8, 1.2, .8), crearJefe = () => simple('#6b6a66', 2.2, 2.6, 2.2), crearProp = () => simple('#caa06a', .9, .9, .9);
