/* De los 21 puntos de cada mano a cosas útiles para un juego: posición en pantalla sin temblor, pinza, puño y palma */
/* Filtro «un euro»: quieto, quita el temblor; en movimientos rápidos, casi no retrasa */
export function filtro(minimo, beta) { let x = null, d = 0, t0 = 0; const k = (f, dt) => 1 / (1 + 1 / (6.2832 * f * dt)); return (v, t) => { if (x === null || t - t0 > 400) { x = v; d = 0; t0 = t; return v; } const dt = Math.max(.001, (t - t0) / 1000); t0 = t; d += ((v - x) / dt - d) * k(1, dt); x += (v - x) * k(minimo + beta * Math.abs(d), dt); return x; }; }
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
let serie = 0;
export class Manos {
  /* video: () => [ancho, alto] del fotograma; la imagen se enseña en espejo y llenando la pantalla */
  constructor(M, aviso) { this.lista = []; this.M = M; M.al('analisis', r => { if (r.manos) { this.lee(r.manos, performance.now()); if (aviso) aviso(this.lista); } }); }
  aPantalla(x, y) { const q = this.M.cuadro || { width: 4, height: 3 }, e = Math.max(innerWidth / q.width, innerHeight / q.height); return [innerWidth / 2 - (x - .5) * q.width * e, innerHeight / 2 + (y - .5) * q.height * e]; }
  lee(crudas, t) {
    const libres = this.lista.slice(), nuevas = [];
    crudas.forEach(c => {
      const P = c.p.map(q => this.aPantalla(q[0], q[1])), cx = (P[0][0] + P[5][0] + P[17][0]) / 3, cy = (P[0][1] + P[5][1] + P[17][1]) / 3;
      let m = null, mejor = Math.hypot(innerWidth, innerHeight) * .3; libres.forEach(l => { const d = Math.hypot(l.cx - cx, l.cy - cy); if (d < mejor) { mejor = d; m = l; } });
      if (m) libres.splice(libres.indexOf(m), 1); else m = { id: ++serie, f: Array.from({ length: 42 }, () => filtro(1.6, .012)), nace: t, pinza: false, puno: false, tPuno: 0, antes: null };
      const w = c.m, palma = dist(w[0], w[9]) || .08, abre = [8, 12, 16, 20].map(i => dist(w[i], w[0]) / (dist(w[i - 2], w[0]) || 1)), q = dist(w[4], w[8]) / palma;
      m.p = P.map((v, i) => [m.f[i * 2](v[0], t), m.f[i * 2 + 1](v[1], t)]); m.cx = cx; m.cy = cy; m.crudo = c; m.visto = t; m.lado = c.lado;
      m.tam = Math.hypot(P[0][0] - P[9][0], P[0][1] - P[9][1]); m.hueco = q;
      const puno = abre.filter(a => a < 1).length >= 4; m.palma = abre.every(a => a > 1.12) && q > .55; m.senala = abre[0] > 1.1 && abre[1] < 1.05 && abre[2] < 1.05;
      if (puno !== m.puno) { m.puno = puno; m.tPuno = t; }
      const era = m.pinza; if (puno) m.pinza = false; else m.pinza = era ? q < .5 : q < .32; if (m.pinza && !era) m.coge = true; /* la borra quien la usa: así no se pierde un pellizco entre dos dibujos */
      const a = m.p[4], b = m.p[8]; m.x = m.pinza ? (a[0] + b[0]) / 2 : b[0]; m.y = m.pinza ? (a[1] + b[1]) / 2 : b[1]; m.pin = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      m.giro = Math.atan2(P[9][1] - P[0][1], P[9][0] - P[0][0]); nuevas.push(m);
    });
    /* una mano que se pierde un instante se conserva, para no soltar lo que lleva */
    libres.forEach(m => { if (t - m.visto < 250) nuevas.push(m); else { m.ida = true; } });
    this.lista = nuevas;
  }
}
