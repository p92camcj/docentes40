/* Peinados hechos mechón a mechón sobre un cráneo de tamaño medio, en los centímetros del modelo de cara de MediaPipe */
import { THREE, azar } from './escena3d.js';
export const CENTRO = [0, 4.2, -3.5], RADIO = [8.3, 10.7, 9.3];
const V = (x, y, z) => new THREE.Vector3(x, y, z), C = V(...CENTRO), mezcla = (a, b, t) => a + (b - a) * t;
const normal = p => V((p.x - C.x) / (RADIO[0] * RADIO[0]), (p.y - C.y) / (RADIO[1] * RADIO[1]), (p.z - C.z) / (RADIO[2] * RADIO[2])).normalize();
const hondo = p => Math.hypot((p.x - C.x) / RADIO[0], (p.y - C.y) / RADIO[1], (p.z - C.z) / RADIO[2]);
/* Altura de la línea del pelo según el giro: 0 delante, pi detrás */
function linea(p) { const a = Math.atan2(Math.abs(p.x), p.z - C.z), t = [[0, 9.1], [.5, 9], [1.0, 6.4], [1.35, 2.6], [1.75, 1.2], [2.2, -2.2], [3.2, -3.2]]; for (let i = 1; i < t.length; i++) if (a <= t[i][0]) return mezcla(t[i - 1][1], t[i][1], (a - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return -3; }
const enCraneo = (r, x) => { const u = r() * 2 - 1, f = r() * 6.2832, s = Math.sqrt(1 - u * u); return V(C.x + RADIO[0] * s * Math.cos(f) * (x || 1), C.y + RADIO[1] * u, C.z + RADIO[2] * s * Math.sin(f)); };

/* Cada peinado dice, para una raíz, cómo crece su mechón: largo, dirección, gravedad, rizo… o null si ahí no hay */
const raya = -1.6, cae = (p, x) => V((p.x > x ? 1 : -1) * 1, -.15, -.25 + (p.z < C.z ? -.5 : 0));
export const PEINADOS = [
  { n: 'Melena larga', mechones: 480, hijos: 16, f: (p, r) => ({ l: 34 + r() * 5, d: cae(p, raya), pega: .85, g: .62, onda: .5, frec: .3 }) },
  { n: 'Melena corta con flequillo', mechones: 760, hijos: 14, junta: .1, f: (p, r) => p.z > 1 && Math.abs(p.x) < 5.6 ? { l: 4.9 + r() * .8 + (p.y - 9) * 1.5, d: V(-p.x * .03 + (r() - .5) * .35, -.3, 1), pega: .9, g: .3, onda: .05, frec: .2, capa: .05 } : { l: 13.5 + Math.max(0, p.y - 2) * 1.05 + r(), d: cae(p, 0), pega: .85, g: .6, onda: .08, frec: .2 } },
  { n: 'Rizos largos', mechones: 560, hijos: 10, tramos: 32, junta: .72, f: (p, r) => ({ l: 27 + r() * 8, d: cae(p, raya), pega: .8, g: .55, onda: .8, frec: .78 + r() * .25, capa: .16 * r() }) },
  { n: 'Afro', mechones: 15000, hijos: 2, tramos: 7, junta: -.6, nube: 1.36, f: (p, r) => ({ l: 1.5 + r() * .7, d: V(r() - .5, r() - .5, r() - .5), pega: .5, g: 0, onda: .3, frec: 2.6 + r() }) },
  { n: 'Cresta', mechones: 1500, hijos: 8, junta: .93, tono: '#e0218a', f: (p, r) => Math.abs(p.x) < 1.5 && (p.y > 9 || p.z < C.z) ? { l: 8.6 - Math.max(0, 9 - p.y) * .35 + r() * 1.4, d: V(0, .75, p.z > 0 ? .3 : 0), pega: 0, g: 0, onda: 0, frec: 0 } : { l: .45, d: null, pega: 0, g: 0, onda: 0, frec: 0, corto: 1 } },
  { n: 'Corto despuntado', mechones: 900, hijos: 11, junta: .25, f: (p, r) => p.y > 8.4 ? p.z > 0 ? { l: 8.5 + r() * 1.5, d: V(.25, .8, .6), pega: .92, g: 0, atras: .33 + r() * .06, onda: .1, frec: .3 } : { l: 7 + r() * 2, d: V(.1, .1, -1), pega: .9, g: .06, capa: .1 * r(), onda: .06, frec: .25 } : { l: 1.3, d: V(0, -.6, -.5), pega: .9, g: .1, onda: 0, frec: 0, corto: 1 } },
  { n: 'Coletas', mechones: 430, hijos: 11, coletas: true, f: (p, r) => ({ goma: V(Math.sign(p.x || 1) * 9.2, 5.2, -5.5) }) }
];

function mechon(raiz, o, r, tramos) {
  const N = o.corto ? 2 : tramos || 13, l = [raiz.clone()], p = raiz.clone(), paso = o.l / N, fase = r() * 6.28, capa = 1.03 + (o.capa || 0) + r() * .05; let d = normal(p);
  if (o.d) d = d.multiplyScalar(1 - o.pega).addScaledVector(o.d.clone().normalize(), .35 + o.pega).normalize();
  for (let i = 1; i <= N; i++) {
    const e13 = 13 / N; d.y -= o.g * e13; if (o.atras) { d.z -= o.atras * e13; d.y -= o.atras * .45 * e13; } d.normalize(); p.addScaledVector(d, paso);
    const h = hondo(p); if (!o.corto && h < capa) { const q = p.clone().sub(C).multiplyScalar(capa / h); d.add(q.clone().sub(p.clone().sub(C)).multiplyScalar(.35 / paso)).normalize(); p.copy(C).add(q); }
    /* por delante del pecho y de los hombros, sin atravesarlos */
    if (p.y < -12) p.z += (p.z > -4 ? .35 : -.15) * e13;
    const n = normal(p), b = n.clone().cross(d).normalize(), t = i / N, a = fase + i * paso * o.frec, k = o.onda * Math.min(1, t * 3);
    l.push(p.clone().addScaledVector(n, Math.cos(a) * k * .6 + k * .5).addScaledVector(b, Math.sin(a) * k));
  }
  return l;
}
function hastaGoma(raiz, goma, r) { const l = []; for (let i = 0; i <= 13; i++) { const t = i / 13, p = raiz.clone().lerp(goma, t), h = hondo(p), c = 1.025 + .03 * r() * Math.sin(t * 3.14); if (h < c) p.sub(C).multiplyScalar(c / h).add(C); l.push(p); } return l; }
function coleta(s, r) { const a = r() * 6.28, q = Math.sqrt(r()) * 1.15, l = [], largo = 21 + r() * 4, f = r() * .4; for (let i = 0; i <= 13; i++) { const t = i / 13, an = q * (.6 + 1.9 * Math.sin(Math.min(1, t * 1.3) * 3.1)) * (1 - t * .35); l.push(V(s * (9.2 + 3 * Math.sin(t * 1.9) + Math.sin(t * 6 + f) * .35) + Math.cos(a) * an, 5.2 + 1.2 * Math.sin(t * 2.6) - largo * t * t * .95 - t * 2, -5.5 + t * 3.5 + Math.sin(a) * an)); } return l; }

export function materialPelo() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { raiz: { value: new THREE.Color() }, punta: { value: new THREE.Color() }, luz: { value: new THREE.Vector3(.2, .8, .6) }, fuerza: { value: 1 }, vaiven: { value: new THREE.Vector3() }, gorro: { value: 0 } },
    vertexShader: `attribute vec3 tang; attribute vec2 dato; uniform vec3 vaiven; uniform float gorro; varying vec3 vT; varying vec3 vN; varying vec2 vD;
      void main() { vec3 p = position; vec3 c = vec3(${CENTRO.map(v => v.toFixed(2))}); vec3 rr = vec3(${RADIO.map(v => v.toFixed(2))}); p += vaiven * dato.x * dato.x;
        if (gorro > .5) { float h = length((p - c) / rr); float k = smoothstep(4.5, 7.5, p.y); p = mix(p, c + (p - c) * min(1., 1.0 / h), k); }
        vT = normalize(normalMatrix * tang); vN = normalize(normalMatrix * ((p - c) / (rr * rr))); vD = dato; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
    fragmentShader: `uniform vec3 raiz; uniform vec3 punta; uniform vec3 luz; uniform float fuerza; varying vec3 vT; varying vec3 vN; varying vec2 vD;
      void main() { vec3 L = normalize(luz); vec3 T = normalize(vT); vec3 N = normalize(vN); vec3 H = normalize(L + vec3(0., 0., 1.)); float tl = dot(T, L); float dif = sqrt(max(0., 1. - tl * tl)) * (.35 + .65 * clamp(dot(N, L) * .6 + .5, 0., 1.));
        vec3 T1 = normalize(T + N * (vD.y - .5) * .35); float th = dot(T1, H); float s = sqrt(max(0., 1. - th * th)); float cara = smoothstep(-.1, .5, N.z + N.y * .5);
        vec3 base = mix(raiz, punta, smoothstep(.05, 1., vD.x)) * (.62 + .76 * vD.y) * (.5 + .5 * smoothstep(0., .22, vD.x));
        vec3 c = base * (.32 + 1.05 * dif) + (pow(s, 90.) * .24 * vec3(1., .97, .9) + pow(s, 18.) * .22 * punta) * cara; gl_FragColor = vec4(c * fuerza, 1.); }`
  });
}
const PROFUNDO = new Map();
export function peinado(i, material) {
  const o = PEINADOS[i]; if (PROFUNDO.has(i)) return PROFUNDO.get(i);
  const r = azar(100 + i), lineas = [], ancho = [], hondura = []; let n = 0, intentos = 0;
  while (n < o.mechones && intentos++ < 60000) {
    const p = enCraneo(r); if (p.y < linea(p) + r() * .5) continue; const q = o.f(p, r); if (!q) continue; n++;
    const nube = o.nube ? 1 + (o.nube - 1) * Math.pow(r(), .6) : 1; if (o.nube) p.sub(C).multiplyScalar(nube).add(C);
    const guia = q.goma ? hastaGoma(p, q.goma, r) : mechon(p, q, r, o.tramos), junta = q.corto ? 0 : o.junta || .55;
    for (let k = 0; k < (q.corto ? 5 : o.hijos); k++) { const s = q.corto ? .6 : .75, e = V((r() - .5) * 2 * s, (r() - .5) * 2 * s, (r() - .5) * 2 * s), m = r() * .09; lineas.push(guia.map((v, j) => { const t = j / (guia.length - 1); return v.clone().addScaledVector(e, 1 - t * junta).add(V(Math.sin(j * 1.7 + k) * m, 0, Math.cos(j * 1.3 + k) * m)); })); ancho.push(q.corto ? .07 : .095); hondura.push(o.nube ? (nube - 1) / (o.nube - 1) * .75 : 0); }
  }
  if (o.coletas) for (let k = 0; k < 1500; k++) { lineas.push(coleta(k % 2 ? 1 : -1, r)); ancho.push(.1); }
  const tot = lineas.reduce((s, l) => s + l.length, 0), pos = new Float32Array(tot * 6), tan = new Float32Array(tot * 6), dato = new Float32Array(tot * 4), ind = []; let v = 0;
  lineas.forEach((l, k) => { const tono = r(); l.forEach((p, j) => {
    const a = l[Math.max(0, j - 1)], b = l[Math.min(l.length - 1, j + 1)], T = b.clone().sub(a).normalize(), t = j / (l.length - 1), S = T.clone().cross(normal(p)).normalize().multiplyScalar(ancho[k] * Math.pow(1 - t * .92, .6));
    [-1, 1].forEach(s => { const i3 = v * 3; pos[i3] = p.x + S.x * s * .5; pos[i3 + 1] = p.y + S.y * s * .5; pos[i3 + 2] = p.z + S.z * s * .5; tan[i3] = T.x; tan[i3 + 1] = T.y; tan[i3 + 2] = T.z; dato[v * 2] = o.nube ? hondura[k] + t * .25 : t; dato[v * 2 + 1] = tono; v++; });
    if (j) ind.push(v - 4, v - 3, v - 2, v - 3, v - 1, v - 2); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('tang', new THREE.BufferAttribute(tan, 3)); g.setAttribute('dato', new THREE.BufferAttribute(dato, 2)); g.setIndex(ind);
  /* casquete bajo los mechones, para que no se vea la piel entre ellos */
  const cas = new THREE.SphereGeometry(1, 60, 40), cp = cas.attributes.position, dd = new Float32Array(cp.count * 2), tt = new Float32Array(cp.count * 3), q = V(), dentro = [];
  for (let k = 0; k < cp.count; k++) { q.fromBufferAttribute(cp, k).multiply(V(...RADIO)).add(C); dentro.push(q.y > linea(q) + .25); q.sub(C).multiplyScalar(o.nube ? 1.25 : 1.004).add(C); cp.setXYZ(k, q.x, q.y, q.z); dd[k * 2] = .1; dd[k * 2 + 1] = .05 + (k % 7) * .03; tt[k * 3 + 1] = 1; }
  const ci = cas.index.array, ok = []; for (let k = 0; k < ci.length; k += 3) if (dentro[ci[k]] && dentro[ci[k + 1]] && dentro[ci[k + 2]]) ok.push(ci[k], ci[k + 1], ci[k + 2]); cas.setIndex(ok); cas.setAttribute('dato', new THREE.BufferAttribute(dd, 2)); cas.setAttribute('tang', new THREE.BufferAttribute(tt, 3));
  const grupo = new THREE.Group(); [cas, g].forEach(x => { const m = new THREE.Mesh(x, material); m.frustumCulled = false; grupo.add(m); });
  if (o.coletas) [-1, 1].forEach(s => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.35, .62, 10, 24), new THREE.MeshStandardMaterial({ color: '#d7263d', roughness: .8 })); m.position.set(s * 9.4, 5.2, -5.3); m.rotation.y = 1.57; grupo.add(m); });
  grupo.userData.tono = o.tono; PROFUNDO.set(i, grupo); return grupo;
}
