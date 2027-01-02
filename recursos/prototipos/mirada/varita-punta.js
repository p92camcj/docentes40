/* Dónde está la punta del bolígrafo. La mano la da MediaPipe; el bolígrafo se busca en la imagen: una raya fina que sale de entre los dedos.
   El ángulo se recuerda respecto a la mano, así que un fotograma borroso no pierde la varita. */
const N = 200, PASOS = 144;
const lz = document.createElement('canvas'); lz.width = lz.height = N; const g = lz.getContext('2d', { willReadFrequently: true });
const vuelta = a => Math.atan2(Math.sin(a), Math.cos(a));
/* p: los 21 puntos en píxeles del fotograma. Devuelve { a, largo, x, y, nota } o null */
export function busca(cuadro, p, esperado) {
  const palma = Math.max(Math.hypot(p[0][0] - p[9][0], p[0][1] - p[9][1]), Math.hypot(p[5][0] - p[17][0], p[5][1] - p[17][1]) * 1.35), lado = palma * 5.6, e = N / lado, x0 = (p[4][0] + p[6][0]) / 2 - lado / 2, y0 = (p[4][1] + p[6][1]) / 2 - lado / 2;
  g.fillStyle = '#808080'; g.fillRect(0, 0, N, N); g.drawImage(cuadro, x0, y0, lado, lado, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data, q = p.map(v => [(v[0] - x0) * e, (v[1] - y0) * e]), P = palma * e;
  /* lo que tapan los dedos y el brazo no cuenta: ahí las rayas son los propios dedos */
  const tapa = new Uint8Array(N * N), raya = (a, b, r) => { const n = Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 2) + 1; for (let i = 0; i <= n; i++) { const cx = a[0] + (b[0] - a[0]) * i / n, cy = a[1] + (b[1] - a[1]) * i / n; for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(N - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(N - 1, cx + r); x++) if ((x - cx) * (x - cx) + (y - cy) * (y - cy) < r * r) tapa[y * N + x] = 1; } };
  [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]].forEach(l => { for (let i = 0; i < 3; i++) raya(q[l[i]], q[l[i + 1]], P * .15); }); [[0, 5], [0, 9], [0, 17], [0, 1], [5, 17]].forEach(l => raya(q[l[0]], q[l[1]], P * .2)); raya(q[0], [q[0][0] * 2.4 - q[9][0] * 1.4, q[0][1] * 2.4 - q[9][1] * 1.4], P * .42);
  const I = (x, y, c) => d[((y | 0) * N + (x | 0)) * 4 + c]; let mejor = null;
  /* cuánto destaca una raya fina en (x, y), a dos anchos posibles */
  const finura = (x, y, cx, cy) => { let m = 0; for (const w of [P * .075, P * .13]) { let p1 = 0, n1 = 0, n2 = 0; for (let c = 0; c < 3; c++) { const v = I(x, y, c), u1 = v - I(x - cy * w, y + cx * w, c), u2 = v - I(x + cy * w, y - cx * w, c); p1 += u1 * u2; n1 += u1 * u1; n2 += u2 * u2; } if (p1 > 0) m = Math.max(m, Math.sqrt(Math.min(n1, n2)) * (p1 / Math.sqrt(n1 * n2 + 1))); } return m; };
  /* una pared rugosa o una estantería también tienen rayas: el listón sube con el ruido del fondo */
  const ruido = []; for (let i = 0; i < 260; i++) { const x = 10 + (i * 73) % (N - 20), y = 10 + (i * 131 + 17) % (N - 20); if (!tapa[y * N + x]) { const a = i * .7; ruido.push(finura(x, y, Math.cos(a), Math.sin(a))); } } ruido.sort((a, b) => a - b); const liston = Math.max(20, Math.min(60, (ruido[Math.floor(ruido.length * .88)] || 0) * 1.35));
  const brazo = Math.atan2(q[0][1] - q[9][1], q[0][0] - q[9][0]), agarres = [[4, 8], [4, 7], [4, 6]].map(k => [(q[k[0]][0] + q[k[1]][0]) / 2, (q[k[0]][1] + q[k[1]][1]) / 2]);
  agarres.forEach(o => { for (let k = 0; k < PASOS; k++) {
    const a = k / PASOS * 6.28318, cx = Math.cos(a), cy = Math.sin(a); let suma = 0, ultimo = 0, primero = 0, hueco = 0, cuenta = 0, desv = 0, d0 = 0;
    for (let r = P * .16; r < P * 2.7; r += 1.25) {
      let fuerza = 0, don = 0; const bx = o[0] + cx * r, by = o[1] + cy * r; if (bx < 9 || by < 9 || bx > N - 10 || by > N - 10) break; if (tapa[(by | 0) * N + (bx | 0)]) continue;
      for (let s = -2; s <= 2; s++) { const t = s + desv, f = finura(bx - cy * t, by + cx * t, cx, cy); if (f > fuerza) { fuerza = f; don = t; } }
      if (fuerza > liston) { if (Math.abs(don) < P * .22) desv += (don - desv) * .5; if (!primero) { primero = r; d0 = desv; } suma += Math.min(70, fuerza); cuenta++; ultimo = r; hueco = 0; } else { hueco += 1.25; if (primero ? hueco > P * .2 : hueco > P * .55) break; }
    }
    if (!cuenta || ultimo - primero < P * .4) continue; let nota = Math.min(1.35, (ultimo - primero) / P) * (Math.cos(a - brazo) > .55 ? .4 : 1) * (suma / cuenta / 70 + .6) * Math.min(1, cuenta * 1.25 / (ultimo - primero)); if (esperado != null) { const z = vuelta(a - esperado); nota *= .6 + .7 * Math.exp(-z * z / .18); }
    if (!mejor || nota > mejor.nota) { const ex = o[0] + cx * ultimo - cy * desv, ey = o[1] + cy * ultimo + cx * desv; mejor = { nota, ex, ey, l: Math.atan2(ey - (o[1] + cy * primero + cx * d0), ex - (o[0] + cx * primero - cy * d0)) }; }
  } });
  if (!mejor || mejor.nota < .7) return null;
  /* todo se mide desde el mismo sitio, entre la yema del pulgar y el índice; «l» es la dirección de la propia raya */
  const o = agarres[1]; return { nota: mejor.nota, l: mejor.l, a: Math.atan2(mejor.ey - o[1], mejor.ex - o[0]), largo: Math.hypot(mejor.ex - o[0], mejor.ey - o[1]) / P, x: mejor.ex / e + x0, y: mejor.ey / e + y0, palma };
}
/* Sigue la varita entre fotogramas. da() → { x, y (punta), ax, ay (agarre), visto } en píxeles del fotograma */
export class Punta {
  constructor() { this.desfase = null; this.largo = 1.25; this.fallos = 0; this.aciertos = 0; this.previo = null; this.medidas = []; }
  lee(cuadro, m) {
    const p = m.map(v => [v[0] * cuadro.width, v[1] * cuadro.height]), giro = Math.atan2((p[5][1] + p[17][1]) / 2 - p[0][1], (p[5][0] + p[17][0]) / 2 - p[0][0]);
    const b = busca(cuadro, p, this.desfase === null ? null : giro + this.desfase), palma = b ? b.palma : Math.max(Math.hypot(p[0][0] - p[9][0], p[0][1] - p[9][1]), Math.hypot(p[5][0] - p[17][0], p[5][1] - p[17][1]) * 1.35);
    if (b) { const z = vuelta(b.a - giro);
      /* para darlo por bueno, el mismo bolígrafo varias veces seguidas */
      if (this.desfase === null || this.fallos > 12) { if (b.nota > 1.25 && this.previo !== null && Math.abs(vuelta(z - this.previo)) < .3) this.aciertos++; else this.aciertos = 0; this.previo = z; if (this.aciertos >= 3) { this.desfase = z; this.raya = vuelta(b.l - giro); this.largo = b.largo; this.medidas = Array(9).fill(b.largo); this.fallos = 0; } } else { const dz = vuelta(z - this.desfase); if (Math.abs(dz) < .6) { this.desfase += dz * .6; this.raya += vuelta(b.l - giro - this.raya) * .5; /* el bolígrafo no crece: manda la mediana, y una raya del fondo que lo prolongue no cuenta */ this.medidas.push(b.largo); if (this.medidas.length > 31) this.medidas.shift(); const me = this.medidas.slice().sort((x, y) => x - y)[this.medidas.length >> 1]; this.largo += (me - this.largo) * .3; this.fallos = 0; } else this.fallos++; } }
    else this.fallos++;
    this.visto = !!b; this.tiene = this.desfase !== null;
    const ax = (p[4][0] + p[7][0]) / 2, ay = (p[4][1] + p[7][1]) / 2; if (!this.tiene) /* todavía no se ha visto ningún bolígrafo: sirve el dedo índice */ return { ax: p[6][0], ay: p[6][1], x: p[8][0], y: p[8][1], palma };
    this.a = giro + this.desfase; const x = ax + Math.cos(this.a) * this.largo * palma, y = ay + Math.sin(this.a) * this.largo * palma, r = giro + this.raya, k = this.largo * palma; return { ax: x - Math.cos(r) * k, ay: y - Math.sin(r) * k, x, y, palma };
  }
}
