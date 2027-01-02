/* Aprende a traducir lo que se mide en la cara a un punto de la pantalla (x, y de -1 a 1).
   Una muestra es { c: medidas de la cara, x, y: adónde miraba, p: número de punto, w: peso }. Sin página: se puede probar en Node. */
(function (g) {
  'use strict';
  const ESCALA = { ojoH: 0.1, ojoV: 0.05, mirH: 0.35, mirV: 0.35, giro: 0.08, cabeceo: 0.08, cx: 0.15, cy: 0.15, ancho: 0.12 };
  const toma = (c, l) => l.map(k => c[k] / ESCALA[k]);
  const recta = c => toma(c, ['ojoH', 'ojoV', 'mirH', 'mirV', 'giro', 'cabeceo', 'cx', 'cy', 'ancho']);
  /* Tres maneras de leer los ojos; a cada persona se le queda la que menos falla con ella */
  const RASGOS = {
    cabeza: c => toma(c, ['giro', 'cabeceo']),
    recta,
    curva: c => { const h = (c.ojoH / 0.1 + c.mirH / 0.35) / 2, v = (c.ojoV / 0.05 + c.mirV / 0.35) / 2; return recta(c).concat(h * h * 0.5, v * v * 0.5, h * v * 0.5); },
    ojo: c => recta(c).concat(c.trozo.map(v => v * 0.3))
  };
  const FRENO = { cabeza: 0.004, recta: 0.006, curva: 0.012, ojo: 0.03 };
  const peso = m => m.w || 1;

  /* Sistema lineal con dos términos independientes (x e y) */
  function resuelve(A, B) {
    const n = A.length, m = A.map((f, i) => Float64Array.from(f.concat(B[i])));
    for (let i = 0; i < n; i++) {
      let p = i; for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
      const aux = m[i]; m[i] = m[p]; m[p] = aux;
      for (let j = 0; j < n; j++) if (j !== i) { const k = m[j][i] / m[i][i]; if (k) for (let c = i; c < n + 2; c++) m[j][c] -= k * m[i][c]; }
    }
    return [0, 1].map(e => m.map((f, i) => f[n + e] / f[i]));
  }

  /* Regresión con freno (ridge): pocas muestras y medidas muy parecidas entre sí */
  function ajusta(ms, tipo) {
    const F = ms.map(m => RASGOS[tipo](m.c)), d = F[0].length, W = ms.reduce((s, m) => s + peso(m), 0);
    const med = Array(d).fill(0), m0 = [0, 0];
    F.forEach((f, k) => { const q = peso(ms[k]) / W; f.forEach((v, i) => { med[i] += v * q; }); m0[0] += ms[k].x * q; m0[1] += ms[k].y * q; });
    const A = Array.from({ length: d }, () => Array(d).fill(0)), B = Array.from({ length: d }, () => [0, 0]);
    F.forEach((f, k) => {
      const q = peso(ms[k]) / W, z = f.map((v, i) => v - med[i]), tx = ms[k].x - m0[0], ty = ms[k].y - m0[1];
      for (let i = 0; i < d; i++) { const a = z[i] * q; B[i][0] += a * tx; B[i][1] += a * ty; for (let j = i; j < d; j++) A[i][j] += a * z[j]; }
    });
    for (let i = 0; i < d; i++) { for (let j = 0; j < i; j++) A[i][j] = A[j][i]; A[i][i] += FRENO[tipo]; }
    const w = resuelve(A, B), g2 = [0, 1].map(e => {
      let pt = 0, pp = 0;
      F.forEach((f, k) => { const p = f.reduce((s, v, i) => s + (v - med[i]) * w[e][i], 0); pt += peso(ms[k]) * p * ((e ? ms[k].y : ms[k].x) - m0[e]); pp += peso(ms[k]) * p * p; });
      return pp > 0 ? Math.max(0.5, Math.min(1.6, pt / pp)) : 1;   /* el freno encoge el resultado: se devuelve a su tamaño */
    });
    return { tipo, med, m0, w, g: g2 };
  }
  const predice = (c, m) => { const f = RASGOS[m.tipo](c); return [0, 1].map(e => m.m0[e] + m.g[e] * f.reduce((s, v, i) => s + (v - m.med[i]) * m.w[e][i], 0)); };

  /* Examen sin trampa: se quita un punto, se aprende con los demás y se mira cuánto falla en el que no ha visto */
  function examina(ms, extra, tipo) {
    const ps = [...new Set(ms.map(m => m.p))]; let s = 0;
    ps.forEach(p => { const mod = ajusta(ms.filter(m => m.p !== p).concat(extra), tipo), l = ms.filter(m => m.p === p); s += l.reduce((a, m) => { const q = predice(m.c, mod); return a + Math.hypot(q[0] - m.x, q[1] - m.y); }, 0) / l.length; });
    return s / ps.length;
  }
  /* «conCabeza» son las muestras mirando al centro y moviendo la cabeza: enseñan a descontar la postura.
     Solo estorban si la persona no mantuvo la mirada; entonces se descartan. */
  function elige(ms, conCabeza) {
    const tipos = ms.every(m => m.c.trozo) ? ['recta', 'curva', 'ojo'] : ['recta', 'curva'];
    let mejor = null; const notas = {};
    tipos.forEach(t => { const e = examina(ms, conCabeza, t); notas[t] = e; if (!mejor || e < mejor.error * 0.93) mejor = { tipo: t, error: e, usaCabeza: conCabeza.length > 0 }; });
    if (conCabeza.length) { const sin = examina(ms, [], mejor.tipo); notas.sinCabeza = sin; if (sin < mejor.error * 0.8) { mejor.usaCabeza = false; mejor.error = sin; } }
    mejor.notas = notas; return mejor;
  }

  /* Corrección de última hora con dos o tres puntos recientes: desplaza y, con cuidado, estira */
  function corrige(pares) {
    return [0, 1].map(e => {
      const n = pares.length, mp = pares.reduce((s, q) => s + q.p[e], 0) / n, mt = pares.reduce((s, q) => s + q.t[e], 0) / n; let pt = 0, pp = 0;
      pares.forEach(q => { pt += (q.p[e] - mp) * (q.t[e] - mt); pp += Math.pow(q.p[e] - mp, 2); });
      const b = pp > 0.15 ? Math.max(0.7, Math.min(1.5, pt / pp)) : 1; return { a: mt - b * mp, b };
    });
  }
  g.Aprende = { ajusta, predice, elige, corrige };
})(typeof self === 'undefined' ? globalThis : self);
