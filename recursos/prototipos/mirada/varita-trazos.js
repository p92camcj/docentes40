/* Los cuatro hechizos (nombres inventados), su trazo y cómo se reconoce. Coordenadas de -1 a 1, con la y hacia abajo */
const curva = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
const quebrada = l => { const r = []; for (let i = 0; i < l.length - 1; i++) for (let k = 0; k < 20; k++) r.push([l[i][0] + (l[i + 1][0] - l[i][0]) * k / 20, l[i][1] + (l[i + 1][1] - l[i][1]) * k / 20]); r.push(l[l.length - 1]); return r; };
const bezier = (a, b, c, d) => t => { const s = 1 - t, k = e => s * s * s * a[e] + 3 * s * s * t * b[e] + 3 * s * t * t * c[e] + t * t * t * d[e]; return [k(0), k(1)]; };
export const HECHIZOS = [
  { id: 'nebulare', n: 'Nebulare', para: 'Invisibilidad', color: '#bcd8ff', como: 'Dibuja una ola, de lado a lado', t: curva(80, t => [-1 + 2 * t, -Math.sin(t * 9.4248) * .42]) },
  { id: 'altavolo', n: 'Altavolo', para: 'Levitación', color: '#ffd45e', como: 'Baja un poco y sube con decisión', t: curva(70, bezier([-.85, -.25], [-.6, 1.25], [.1, 1.05], [.85, -.95])) },
  { id: 'fulgoris', n: 'Fulgoris', para: 'Ataque', color: '#ff7a45', como: 'Tres golpes, como un rayo', t: quebrada([[.4, -1], [-.5, .08], [.45, .02], [-.4, 1]]) },
  { id: 'egida', n: 'Égida', para: 'Defensa', color: '#6fe3ff', como: 'Cierra un círculo delante de ti', t: curva(80, t => [Math.sin(t * 6.5) * .9, -Math.cos(t * 6.5) * .9]) }
];
export const largo = l => { let s = 0; for (let i = 1; i < l.length; i++) s += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); return s; };
export function reparte(l, n) { const paso = largo(l) / (n - 1), r = [l[0].slice(0, 2)]; let d = 0, a = l[0]; for (let i = 1; i < l.length; i++) { let b = l[i], s = Math.hypot(b[0] - a[0], b[1] - a[1]); while (d + s >= paso && s > 0 && r.length < n) { const k = (paso - d) / s; a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; r.push(a); s = Math.hypot(b[0] - a[0], b[1] - a[1]); d = 0; } d += s; a = b; } while (r.length < n) r.push(l[l.length - 1].slice(0, 2)); return r; }
const N = 40;
function iguala(l) { const r = reparte(l, N), x = r.map(p => p[0]), y = r.map(p => p[1]), a = Math.min(...x), b = Math.max(...x), c = Math.min(...y), d = Math.max(...y), e = Math.max(b - a, d - c) / 2 || 1; return r.map(p => [(p[0] - (a + b) / 2) / e, (p[1] - (c + d) / 2) / e]); }
const lejos = (a, b) => a.reduce((s, p, i) => s + Math.hypot(p[0] - b[i][0], p[1] - b[i][1]), 0) / N;
const MODELOS = []; HECHIZOS.forEach((h, k) => { const f = [h.t]; if (h.id === 'nebulare') f.push(h.t.slice().reverse(), h.t.map(p => [p[0], -p[1]]), h.t.map(p => [-p[0], -p[1]]).reverse().reverse()); if (h.id === 'egida') { f.length = 0; for (let i = 0; i < 12; i++) [1, -1].forEach(s => f.push(curva(60, t => { const a = i * .5236 + s * t * 6.2; return [Math.sin(a), -Math.cos(a)]; }))); } f.forEach(t => MODELOS.push({ k, t: iguala(t) })); });
/* Prueba también sin el principio: casi siempre hay un acercamiento antes del trazo */
export function reconoce(l) {
  if (l.length < 6) return null; const t = reparte(l, 80), notas = Array(4).fill(9); for (const c of [0, .1, .2, .3, .4, .5]) for (const f of [1, .9]) { const q = iguala(t.slice(Math.floor(c * 80), Math.ceil(f * 80))), castigo = 1 + c * .25; MODELOS.forEach(m => { notas[m.k] = Math.min(notas[m.k], lejos(q, m.t) * castigo); }); }
  const o = notas.map((v, k) => [v, k]).sort((a, b) => a[0] - b[0]); return { k: o[0][1], nota: o[0][0], si: o[0][0] < .25 && o[1][0] > o[0][0] * 1.12, notas };
}
