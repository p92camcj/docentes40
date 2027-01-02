/* Python paso a paso */
let PY = null;
function iniciarPython() {
  return PY = PY || cargarScript('https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js').then(() => loadPyodide()).then(p => { p.runPython(TRAZADOR_PY); return p.globals.get('_trazar'); }).catch(e => { PY = null; throw e; });
}
const trazar = (codigo, datos) => iniciarPython().then(f => { const T = JSON.parse(f(codigo, JSON.stringify(datos || []))); if (T.err) T.err = T.err.replace('?.', '?'); return T; });
const datosDe = texto => texto.split('\n').filter((x, i, l) => x !== '' || i < l.length - 1);

function textoValor(v) { return v.r !== undefined ? v.r : v.e ? '[' + v.e.map(textoValor).join(', ') + ']' : '{' + v.d.map(x => x[0] + ': ' + textoValor(x[1])).join(', ') + '}'; }
/* Qué hace el paso i, con lo que se ve en el siguiente */
function explicar(P, i) {
  const p = P[i], s = P[i + 1], x = p.x || [], entra = s && s.l === p.b && s.f === p.f;
  const valor = s && s.f === p.f && s.v[x[0]] ? textoValor(s.v[x[0]]) : null, cuenta = (a, b) => b && b !== a ? a + ' → ' + b : a;
  switch (p.k) {
    case 'fin': return 'El programa ha terminado.';
    case 'For': return entra ? 'Otra vuelta: ' + x[0] + ' coge el siguiente valor de ' + x[1] + '.' : s ? 'Ya no quedan valores en ' + x[1] + ': sale del bucle.' : 'Bucle for.';
    case 'While': return '¿' + cuenta(x[0], x[1]) + '? ' + (entra ? 'Sí: entra en el bucle.' : 'No: sale del bucle.');
    case 'If': return '¿' + cuenta(x[0], x[1]) + '? ' + (entra ? 'Sí: hace lo de dentro.' : 'No: se lo salta.');
    case 'Assign': case 'AugAssign':
      if (/input\(/.test(x[1] || '')) return 'Pide un dato y lo guarda en ' + x[0] + (valor ? ': ' + valor : '') + '.';
      if (x[1] === valor) return 'Guarda ' + valor + ' en ' + x[0] + '.';
      return 'Calcula ' + cuenta(x[1], x[2] === valor ? '' : x[2]) + (valor ? ' y guarda ' + valor + ' en ' + x[0] + '.' : ' y lo guarda en ' + x[0] + '.');
    case 'Return': return 'La función termina y devuelve ' + cuenta(x[1] || 'nada', x[2]) + '.';
    case 'FunctionDef': return 'Python se aprende la función ' + x[0] + '. Todavía no la ejecuta.';
    case 'Expr': return s && s.o > p.o ? 'Escribe en la pantalla.' : 'Ejecuta esta orden.';
    case 'Import': case 'ImportFrom': return 'Trae un módulo para poder usarlo.';
    case 'Break': return 'Sale del bucle de golpe.'; case 'Continue': return 'Salta a la siguiente vuelta.';
    default: return 'Ejecuta esta línea.';
  }
}
function visorPython(codigo, T, opciones) {
  const P = T.pasos, op = opciones || {}, lineas = codigo.split('\n');
  if (!P.length) return h('div', {}, h('p', { class: 'mal' }, T.err || 'No hay nada que ejecutar.'));
  const filas = lineas.map((t, i) => h('div', {}, h('i', {}, i + 1), t || ' ')), dice = h('div', { class: 'dice', 'aria-live': 'polite' }), cajas = h('div'), sal = h('pre', { class: 'pantalla' });
  let adivina = false, resuelto = -1;
  const caja = (n, v, antes, linea, vars) => {
    const cambia = antes && JSON.stringify(antes[n]) !== JSON.stringify(v), c = h('div', { class: 'caja' + (cambia ? ' cambia' : '') }, h('b', {}, n));
    if (v.e) {
      const idx = new Set(); linea.replace(new RegExp('\\b' + n + '\\[(\\w+)\\]', 'g'), (_, i) => { const x = /^\d+$/.test(i) ? i : vars[i] && vars[i].t === 'int' ? vars[i].r : null; if (x !== null) idx.add(Number(x)); });
      c.append(h('div', { class: 'celdas' }, v.e.length ? v.e.map((x, i) => h('span', { class: idx.has(i) ? 'aqui' : null }, textoValor(x), h('small', {}, i))) : 'vacía'));
    } else if (v.d) c.append(h('div', { class: 'celdas' }, v.d.length ? v.d.map(x => h('span', {}, textoValor(x[1]), h('small', {}, x[0]))) : 'vacío'));
    else c.append(h('span', {}, v.r));
    return c;
  };
  const grupo = (t, vars, antes, linea) => { const n = Object.keys(vars); return [h('h3', {}, t), n.length ? h('div', { class: 'cajas' }, n.map(k => caja(k, vars[k], antes, linea, vars))) : h('p', { class: 'suave' }, 'Todavía no hay ninguna.')]; };
  function pintar(i) {
    const p = P[i], a = P[i - 1], linea = lineas[p.l - 1] || '';
    filas.forEach((f, j) => f.classList.toggle('ahora', j === p.l - 1));
    const f = filas[p.l - 1]; if (f && f.parentNode) { const c = f.parentNode; if (f.offsetTop < c.scrollTop || f.offsetTop > c.scrollTop + c.clientHeight - 30) c.scrollTop = f.offsetTop - 40; }
    const ultimo = i === P.length - 1;
    if (ultimo && T.err) poner(dice, h('p', { class: 'mal', style: 'white-space:pre-wrap;margin:0' }, T.err));
    else if (ultimo && T.corte) poner(dice, h('p', { class: 'mal', style: 'margin:0' }, 'Me paro aquí: son demasiados pasos. ¿Hay un bucle que no termina?'));
    else poner(dice, adivina && P[i + 1] ? 'Piensa qué hará la línea ' + p.l + ' y pulsa «Siguiente».' : explicar(P, i));
    const ant = a && a.f === p.f ? a.v : a ? {} : null;
    poner(cajas, p.f ? [...grupo('Dentro de ' + p.f, p.v, ant, linea), ...grupo('En el programa', p.g, null, linea)] : grupo('Variables', p.v, ant, linea));
    sal.textContent = T.out.slice(0, p.o) || ' ';
  }
  /* Modo «Adivina»: pregunta por lo que cambia al ejecutar la línea */
  function antes(i) {
    const p = P[i], s = P[i + 1]; if (!adivina || resuelto === i || !s) return false;
    const seguir = (bien, buena) => { resuelto = i; poner(dice, h('p', { class: bien ? 'bien' : 'mal' }, bien ? '¡Eso es!' : 'No: ' + buena), h('p', { style: 'margin:0' }, explicar(P, i)), boton('Sigue', () => R.ir(i + 1), 'prim')); };
    if (p.k === 'If' || p.k === 'While') {
      const entra = s.l === p.b; poner(dice, h('p', {}, '¿Se cumple ' + p.x[0] + '?'), h('div', { class: 'fila' }, boton('Sí', () => seguir(entra, 'no se cumple.')), boton('No', () => seguir(!entra, 'sí se cumple.')))); return true;
    }
    const n = (p.k === 'Assign' || p.k === 'AugAssign') && p.x[0], v = n && s.f === p.f && s.v[n];
    if (!v || v.r === undefined || /input\(/.test(p.x[1])) return false;
    const e = h('input', { type: 'text', 'aria-label': 'Tu respuesta', autocomplete: 'off', autocapitalize: 'none', size: 10 }), limpia = t => t.trim().replace(/^['"]|['"]$/g, '').replace(',', '.');
    poner(dice, h('form', { class: 'fila', on: { submit: ev => { ev.preventDefault(); if (e.value.trim() || v.t === 'str') seguir(limpia(e.value) === limpia(v.r) || (v.t === 'float' && Number(limpia(e.value)) === Number(v.r)), n + ' valdrá ' + v.r + '.'); } } }, h('label', {}, '¿Cuánto valdrá ' + n + '? ', e), h('button', { class: 'prim' }, 'Comprobar')));
    e.focus({ preventScroll: true }); return true;
  }
  const R = reproductor(P.length, pintar, antes), modo = boton('Modo «Adivina»', () => { adivina = !adivina; modo.setAttribute('aria-pressed', adivina); resuelto = -1; R.parar(); pintar(R.paso()); }, '', { 'aria-pressed': 'false' });
  const el = h('div', { class: op.estrecho ? 'col' : 'dos' }, h('div', {}, h('div', { class: 'codigo', tabindex: 0, 'aria-label': 'Programa' }, filas), R.el, dice), h('div', {}, cajas, h('h3', {}, 'Pantalla'), sal, op.sinAdivina ? null : modo));
  R.ir(0); el.reproductor = R; return el;
}

function vistaPython(v) {
  const editor = h('textarea', { class: 'py', spellcheck: 'false', autocapitalize: 'none', 'aria-label': 'Tu programa' }), entrada = h('textarea', { class: 'corto', 'aria-label': 'Datos de entrada, uno por línea', placeholder: 'Un dato por línea' }), visor = h('div'), estado = h('p', { class: 'suave', role: 'status' });
  const chips = h('div', { class: 'chips corre' });
  const ver = T => { PARAR.forEach(f => f()); PARAR = []; poner(visor, visorPython(editor.value, T)); estado.textContent = ''; };
  function ejemplo(k) { const e = EJEMPLOS_PY[k]; editor.value = e[1]; entrada.value = e[2].join('\n'); ver(TRAZAS[k]); [...chips.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); }
  Object.keys(EJEMPLOS_PY).forEach(k => chips.append(boton(EJEMPLOS_PY[k][0], () => ejemplo(k), '', { 'data-k': k, 'aria-pressed': 'false' })));
  const lanzar = boton('Ver mi programa paso a paso', () => {
    lanzar.disabled = true; estado.textContent = 'Preparando Python. La primera vez tarda unos segundos…';
    trazar(editor.value, datosDe(entrada.value)).then(T => { ver(T); [...chips.children].forEach(b => b.setAttribute('aria-pressed', 'false')); visor.scrollIntoView({ block: 'nearest' }); }, e => { estado.textContent = e.message; }).then(() => { lanzar.disabled = false; });
  }, 'prim');
  poner(v, h('h1', {}, 'Python paso a paso'), h('p', { class: 'suave' }, 'Elige un ejemplo o cambia el programa de abajo y mira qué hace cada línea.'), idea('pasos'), idea('adivina'), chips, h('section', { class: 'tarjeta' }, visor),
    h('section', { class: 'tarjeta', style: 'margin-top:12px' }, h('h2', {}, 'Prueba con tu programa'), h('div', { class: 'dos' }, editor, h('div', {}, h('h3', {}, 'Datos de entrada'), entrada, h('p', { class: 'suave peq' }, 'Lo que escribirías cuando el programa usa input().'), lanzar, estado))));
  const pedido = leer('abrir-codigo', null); guardar('abrir-codigo', null); ejemplo('cuenta');
  if (pedido) { editor.value = pedido.codigo; entrada.value = pedido.datos.join('\n'); lanzar.click(); }
}
