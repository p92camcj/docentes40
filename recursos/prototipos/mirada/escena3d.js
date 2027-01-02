/* Lo común de los juegos con objetos 3D: reflejos de un plató sencillo y una textura de ruido */
import * as THREE from './lib/three.module.min.js';
export { THREE };
/* Un cuarto con paneles de luz, para que metales, cristales y plásticos tengan algo que reflejar */
export function entorno(renderer) {
  const s = new THREE.Scene(), panel = (x, y, z, w, h, l) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(l, l, l * 0.96), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new THREE.Color(0.16, 0.16, 0.18);
  panel(0, 9, 2, 9, 6, 7); panel(-9, 3, 4, 3, 8, 4); panel(9, 2, 4, 3, 8, 2.5); panel(0, 1, 11, 8, 3, 1.6); panel(0, -9, 0, 16, 16, 0.25);
  const g = new THREE.PMREMGenerator(renderer), t = g.fromScene(s, 0.03).texture; g.dispose(); return t;
}
/* Azar con semilla: la misma prenda sale igual siempre */
export const azar = n => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296; };
