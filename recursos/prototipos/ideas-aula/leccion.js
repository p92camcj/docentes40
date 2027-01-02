/* Lección corta: una idea, una actividad. Tipos: explica, elige, ordena, hueco, caza, codigo */
const ACTIVIDADES = [
  { id: 'w1', t: 'explica', h: 'Repetir mientras…', p: ['while repite las líneas que tiene dentro mientras se cumpla la condición. Antes de cada vuelta, Python la vuelve a mirar.', 'Pulsa «Siguiente» y fíjate en n.'], traza: 'cuenta' },
  { id: 'w2', t: 'elige', h: '¿Qué escribe este programa?', c: 'n = 2\nwhile n < 5:\n    print(n)\n    n = n + 1', op: ['2\n3\n4', '2\n3\n4\n5', '3\n4\n5'], ok: 0, por: 'Cuando n llega a 5, la condición 5 < 5 no se cumple y el bucle termina sin escribir el 5.' },
  { id: 'w3', t: 'ordena', h: 'Ordena las líneas', p: ['El programa tiene que escribir 1, 2 y 3. Toca las líneas en orden.'], l: ['n = 1', 'while n <= 3:', '    print(n)', '    n = n + 1'], por: 'Primero se crea n. Dentro del bucle se escribe y después se suma, para que empiece en el 1.' },
  { id: 'w4', t: 'explica', h: 'Ir sumando', p: ['Una variable puede guardar lo que llevas sumado. Empieza en 0, fuera del bucle, y en cada vuelta se le suma algo.'], traza: 'suma' },
  { id: 'w5', t: 'hueco', h: '¿Qué falta?', p: ['El programa debe sumar 5 + 4 + 3 + 2 + 1.'], c: 'n = 5\ntotal = 0\nwhile n ▢ 0:\n    total = total + n\n    n = n - 1\nprint(total)', op: ['>', '<', '=='], ok: 0, por: 'Hay que seguir mientras n sea mayor que 0. Con < o con == la condición falla a la primera y total se queda en 0.' },
  { id: 'w6', t: 'caza', h: 'Caza el error', p: ['Debe sumar los números del 1 al 4, pero escribe 4. Toca la línea que está mal colocada.'], c: 'n = 1\nwhile n <= 4:\n    total = 0\n    total = total + n\n    n = n + 1\nprint(total)', ok: 2, por: 'total = 0 está dentro del bucle: en cada vuelta se borra lo que llevaba sumado. Tiene que ir antes del while.' },
  { id: 'w7', t: 'codigo', h: 'Ahora tú', p: ['Pide un número y escribe la suma de todos los números desde 1 hasta él. Por ejemplo, con 4 escribe 10.'], ini: 'n = int(input("Número: "))\n', pruebas: [['4', '10'], ['1', '1'], ['10', '55'], ['0', '0']] }
];
const barajar = (l, semilla) => { const r = l.slice(); let s = semilla; for (let i = r.length - 1; i > 0; i--) { s = (s * 9301 + 49297) % 233280; const j = s % (i + 1); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const DIA = 86400000, ESPERAS = [1, 3, 7];
/* Repaso: { id: { caja, toca } }. Para la demostración, dos preguntas ya vienen pendientes */
const repaso = () => leer('repaso', { w2: { caja: 0, toca: 0 }, w5: { caja: 0, toca: 0 } });
const pendientesRepaso = () => Object.entries(repaso()).filter(([, x]) => x.toca <= Date.now()).map(([id]) => id);
function anotarRepaso(id, bien) {
  const r = repaso();
  if (!bien) r[id] = { caja: 0, toca: Date.now() + DIA }; else if (r[id]) { const c = r[id].caja + 1; if (c >= ESPERAS.length) delete r[id]; else r[id] = { caja: c, toca: Date.now() + ESPERAS[c] * DIA }; }
  guardar('repaso', r);
}
function bloqueCodigo(c, alTocar, desactivado) { return h('div', { class: 'codigo' }, c.split('\n').map((t, i) => alTocar ? h('button', { type: 'button', on: { click: e => alTocar(i, e.currentTarget) } }, h('i', {}, i + 1), t) : h('div', {}, h('i', {}, i + 1), t))); }

/* Pinta una actividad en caja; fin(bien) cuando el alumno la termina */
function actividad(a, caja, fin) {
  const res = h('div', { 'aria-live': 'polite' }), cuerpo = h('div');
  poner(caja, h('h2', { tabindex: -1 }, a.h), (a.p || []).map(p => h('p', {}, p)), cuerpo, res);
  const cerrar = (bien, extra) => { poner(res, h('div', { class: 'resp ' + (bien ? 'si' : 'no') }, h('p', { class: bien ? 'bien' : 'mal' }, bien ? '¡Bien!' : 'No es eso.'), h('p', {}, a.por)), extra, boton('Seguir', () => fin(bien), 'prim')); res.scrollIntoView({ block: 'nearest' }); };
  const congelar = () => cuerpo.querySelectorAll('button').forEach(b => { b.disabled = true; });
  if (a.t === 'explica') { poner(cuerpo, visorPython(EJEMPLOS_PY[a.traza][1], TRAZAS[a.traza], { estrecho: true, sinAdivina: true })); poner(res, h('div', { class: 'fila' }, boton('Entendido, seguir', () => fin(true), 'prim'))); }
  if (a.t === 'elige' || a.t === 'hueco') {
    const codigo = bloqueCodigo(a.c), orden = barajar(a.op.map((_, i) => i), a.id.charCodeAt(1) * 7), op = h('div', { class: 'opciones', style: a.op.some(x => x.includes('\n')) ? 'grid-template-columns:repeat(3,minmax(0,1fr))' : null });
    orden.forEach(i => op.append(boton(a.op[i], e => { const bien = i === a.ok; congelar(); [...op.children].forEach((b, j) => { if (orden[j] === a.ok) b.classList.add('buena'); }); if (!bien) e.currentTarget.classList.add('mala'); cerrar(bien); }, '', { style: 'font-family:var(--mono)' })));
    poner(cuerpo, codigo, op);
  }
  if (a.t === 'caza') poner(cuerpo, bloqueCodigo(a.c, (i, b) => { congelar(); cuerpo.querySelectorAll('.codigo button')[a.ok].classList.add('ahora'); cerrar(i === a.ok); }));
  if (a.t === 'ordena') {
    const puestas = [], libres = barajar(a.l, 5), arriba = h('div', { class: 'lineas', 'aria-label': 'Tu programa' }), abajo = h('div', { class: 'lineas', 'aria-label': 'Líneas por colocar' }), ok = boton('Comprobar', () => { const bien = puestas.join('\n') === a.l.join('\n'); congelar(); ok.hidden = true; cerrar(bien, bien ? null : bloqueCodigo(a.l.join('\n'))); }, 'prim');
    const pintar = () => { poner(arriba, puestas.length ? puestas.map((t, i) => boton(t, () => { libres.push(puestas.splice(i, 1)[0]); pintar(); })) : h('span', { class: 'suave' }, 'Toca una línea de abajo para ponerla aquí.')); poner(abajo, libres.map((t, i) => boton(t, () => { puestas.push(libres.splice(i, 1)[0]); pintar(); }))); ok.disabled = libres.length > 0; };
    pintar(); poner(cuerpo, arriba, abajo, ok);
  }
  if (a.t === 'codigo') retoCodigo(a, cuerpo, res, fin);
  const t = caja.querySelector('h2'); if (caja.dataset.movido) t.focus({ preventScroll: true }); caja.dataset.movido = 1;
}
/* Preguntas sobre el código del propio alumno, sacadas de su ejecución */
function preguntasDe(codigo, T, datos) {
  const P = T.pasos, q = [], lineas = codigo.split('\n'), bucle = P.find(p => (p.k === 'While' || p.k === 'For') && p.b !== p.l), con = ' con el dato ' + datos;
  if (bucle) { const veces = P.filter(p => p.l === bucle.b && p.f === bucle.f).length; q.push(['En tu línea ' + bucle.l + ' hay un bucle. ¿Cuántas veces se ejecuta la línea ' + bucle.b + con + '?', String(veces), 'Se ejecuta ' + veces + (veces === 1 ? ' vez.' : ' veces.')]); }
  const fin = P[P.length - 1].v, asig = P.filter(p => p.k === 'AugAssign' || (p.k === 'Assign' && !/input\(/.test(p.x[1]))).map(p => p.x[0]), n = asig.reverse().find(x => fin[x] && fin[x].t === 'int');
  if (n) q.push(['¿Cuánto vale ' + n + ' cuando termina tu programa' + con + '?', fin[n].r, 'Vale ' + fin[n].r + '.']);
  const suma = P.find(p => p.k === 'AugAssign' || (p.k === 'Assign' && /^\w+ [-+*] /.test(p.x[1])));
  if (suma) { const i = P.indexOf(suma), s = P.slice(i + 1).find(p => p.v[suma.x[0]]); if (s && s.v[suma.x[0]].t === 'int') q.push(['La primera vez que pasa por la línea ' + suma.l + ' (' + lineas[suma.l - 1].trim() + '), ¿cuánto vale ' + suma.x[0] + ' después?', s.v[suma.x[0]].r, 'Vale ' + s.v[suma.x[0]].r + '.']); }
  return q;
}
function retoCodigo(a, cuerpo, res, fin) {
  const ed = h('textarea', { class: 'py', spellcheck: 'false', autocapitalize: 'none', 'aria-label': 'Tu programa', value: leer('codigo-' + a.id, a.ini), on: { input: () => guardar('codigo-' + a.id, ed.value) } }), b = boton('Comprobar', comprobar, 'prim');
  poner(cuerpo, ed, h('div', { class: 'fila' }, b, boton('Ahora no', () => fin(null))));
  async function comprobar() {
    b.disabled = true; poner(res, h('p', { class: 'suave' }, 'Comprobando. La primera vez tarda unos segundos…'));
    try {
      const filas = []; let mal = null, primera = null;
      for (const [e, s] of a.pruebas) { const T = await trazar(ed.value, [e]), dicho = (T.out.replace(/^.*?: /, '').match(/-?\d+(\.\d+)?/g) || []).pop(), bien = !T.err && !T.corte && dicho === s; primera = primera || T; filas.push([e, s, T.err || T.corte ? 'Error' : T.out.split('\n').slice(1).join(' ').trim() || 'nada', bien ? '✓' : '✗']); if (!bien && !mal) mal = [e, T]; }
      const tabla = tablaDatos(['Dato', 'Esperado', 'Tu programa', ''], filas);
      if (mal) { const v = h('div'); poner(res, h('p', { class: 'mal', style: 'white-space:pre-wrap' }, mal[1].err || (mal[1].corte ? 'El bucle no termina con el dato ' + mal[0] + '.' : 'Aún no. Falla con el dato ' + mal[0] + '.')), tabla, mal[1].pasos.length ? boton('Ver paso a paso dónde falla', () => poner(v, visorPython(ed.value, mal[1], { estrecho: true }))) : null, v); }
      else demuestra(tabla, primera);
    } catch (e) { poner(res, h('p', { class: 'mal' }, e.message)); }
    b.disabled = false;
  }
  function demuestra(tabla, T) {
    const q = preguntasDe(ed.value, T, a.pruebas[0][0]).slice(0, 2); let i = 0, bien = 0; const caja = h('section', { class: 'tarjeta', style: 'margin-top:12px' });
    poner(res, h('p', { class: 'bien' }, 'Reto superado.'), tabla, caja);
    const sigue = () => {
      if (i >= q.length) return poner(caja, h('h3', {}, q.length ? 'Has acertado ' + bien + ' de ' + q.length + ' sobre tu código' : 'Tu programa no usa ningún bucle'), h('p', {}, !q.length ? 'Funciona, pero en esta lección se trata de practicar while. ¿Te atreves a hacerlo con un bucle?' : bien === q.length ? 'Sabes lo que hace tu programa.' : 'Míralo paso a paso antes de seguir.'), q.length && bien < q.length ? visorPython(ed.value, T, { estrecho: true, sinAdivina: true }) : null, boton('Seguir', () => fin(true), 'prim'));
      const r = h('input', { type: 'text', inputmode: 'numeric', size: 6, 'aria-label': 'Tu respuesta', autocomplete: 'off' });
      poner(caja, h('h3', {}, 'Demuestra que lo entiendes (' + (i + 1) + ' de ' + q.length + ')'), h('form', { on: { submit: e => { e.preventDefault(); if (!r.value.trim()) return; const ok = r.value.trim() === q[i][1]; bien += ok; i++; poner(caja, h('p', { class: ok ? 'bien' : 'mal' }, ok ? '¡Exacto!' : 'No: ' + q[i - 1][2]), boton('Seguir', sigue, 'prim')); } } }, h('p', {}, q[i][0]), h('div', { class: 'fila' }, r, h('button', { class: 'prim' }, 'Responder'))));
    }; sigue(); caja.scrollIntoView({ block: 'nearest' });
  }
}
function vistaLeccion(v) {
  const cab = h('div'), caja = h('section', { class: 'tarjeta' }); let i = Math.min(leer('leccion-paso', 0), ACTIVIDADES.length - 1), cola = ACTIVIDADES.slice(i), vueltas = leer('leccion-vuelven', []), bien = 0, total = 0;
  poner(v, h('div', { class: 'leccion' }, h('h1', {}, 'Lección: while'), cab, caja, idea('leccion'), idea('entiende')));
  const pintar = () => {
    PARAR.forEach(f => f()); PARAR = [];
    poner(cab, avance(ACTIVIDADES.length - cola.length, ACTIVIDADES.length, 'Avance de la lección'));
    if (!cola.length && vueltas.length) { const a = ACTIVIDADES.find(x => x.id === vueltas[0]); cab.append(h('p', { class: 'suave' }, 'Vamos otra vez con lo que has fallado.')); return actividad(a, caja, ok => { if (ok) vueltas.shift(); else vueltas.push(vueltas.shift()); guardar('leccion-vuelven', vueltas); pintar(); }); }
    if (!cola.length) { guardar('leccion-paso', 0); guardar('leccion-vuelven', []); guardar('leccion-fin', true); return poner(caja, h('h2', {}, 'Lección terminada'), h('p', {}, total ? 'A la primera: ' + bien + ' de ' + total + '. Esto no cuenta para la nota.' : 'Esto no cuenta para la nota.'), h('p', { class: 'suave' }, 'Lo que has fallado saldrá mañana en tu repaso.'), h('div', { class: 'fila' }, h('a', { class: 'boton prim', href: '#inicio' }, 'Volver al camino'), boton('Empezar de nuevo', () => { guardar('leccion-fin', false); cola = ACTIVIDADES.slice(); bien = total = 0; pintar(); }))); }
    const a = cola[0];
    actividad(a, caja, ok => { if (a.por) { total++; if (ok) bien++; else { anotarRepaso(a.id, false); vueltas.push(a.id); guardar('leccion-vuelven', vueltas); } } cola.shift(); guardar('leccion-paso', ACTIVIDADES.length - cola.length); pintar(); window.scrollTo(0, 0); });
  }; pintar();
}
function vistaRepaso(v) {
  let cola = pendientesRepaso().map(id => ACTIVIDADES.find(a => a.id === id)).filter(Boolean); const caja = h('section', { class: 'tarjeta' });
  poner(v, h('div', { class: 'leccion' }, h('h1', {}, 'Repaso de hoy'), h('p', { class: 'suave' }, 'Lo que aciertas tarda más en volver. Lo que fallas vuelve mañana.'), caja, idea('repaso')));
  const pintar = () => { if (!cola.length) return poner(caja, h('h2', {}, 'Repaso al día'), h('p', {}, 'No te queda nada por hoy.'), h('a', { class: 'boton prim', href: '#inicio' }, 'Volver')); const a = cola[0]; actividad(a, caja, ok => { anotarRepaso(a.id, ok); cola.shift(); pintar(); }); }; pintar();
}
