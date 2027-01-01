/* Retos de Python que dibuja: con tortuga (se compara la tinta) o con píxeles (se compara punto a punto, con varios datos).
   Necesita py.js. tipoPython('tortuga') o tipoPython('pixel') */
function tipoPython(modo) {
  const PX = modo === 'pixel', MOD = PX ? 'pixel' : 'turtle', REQ = { for: 'Falta usar un bucle.', for2: 'Hacen falta dos bucles, uno dentro del otro.', if: 'Falta usar una condición con if.', def: 'Falta crear una función con def.', recursiva: 'La función tiene que llamarse a sí misma.' }, LETRAS = '.#rgbyopmc';
  const AYUDA = PX ? 'pixel.lienzo(ancho, alto)        crea el lienzo en blanco\npixel.pinta(x, y, "red")         pinta un punto\npixel.pinta(x, y, (255, 0, 0))   lo mismo, con sus tres números\npixel.lee(x, y)                  da el color: (rojo, verde, azul)\npixel.ancho(), pixel.alto()      medidas del lienzo\n\nEl (0, 0) está arriba a la izquierda. La y crece hacia abajo.'
    : 'turtle.forward(100)     avanza\nturtle.left(90)         gira a la izquierda\nturtle.right(90)        gira a la derecha\nturtle.penup()          levanta el lápiz\nturtle.pendown()        lo baja\nturtle.goto(x, y)       va a un punto\nturtle.color("red")     color de línea y relleno\nturtle.pensize(3)       grosor\nturtle.begin_fill()     empieza a rellenar\nturtle.end_fill()       termina de rellenar\nturtle.circle(50)       círculo de radio 50\nturtle.circle(50, 90)   un cuarto de círculo\n\nEl centro es (0, 0) y el lienzo mide 400 x 400.';
  const corre = (cod, caso) => correrPy(cod, caso || {}), veces = r => r.casos.length ? r.casos : [{}], esc = (v) => JSON.stringify(v), lit = v => typeof v === 'boolean' ? (v ? 'True' : 'False') : esc(v), datosDe = c => Object.keys(c).filter(k => k !== 'imagen').map(k => k + ' = ' + lit(c[k])).join(', ');

  /* ----- Tortuga: los trazos en un lienzo ----- */
  function pinta(c, ops, e, dx, dy, gris) {
    const T = c.canvas.width / 2, X = x => T + (x + dx) * e, Y = y => T - (y + dy) * e; c.lineCap = c.lineJoin = 'round';
    for (const o of ops) {
      if (o[0] === 'b') { if (!gris) { c.fillStyle = o[1]; c.fillRect(0, 0, T * 2, T * 2); } }
      else if (o[0] === 'l') { c.strokeStyle = gris || o[5]; c.lineWidth = gris === '#000' ? 3 : Math.max(o[6], gris ? 6 : 1.2) * e; c.beginPath(); c.moveTo(X(o[1]), Y(o[2])); c.lineTo(X(o[3]), Y(o[4])); c.stroke(); }
      else if (o[0] === 'f') { c.fillStyle = gris || o[2]; c.beginPath(); o[1].forEach(([x, y], i) => i ? c.lineTo(X(x), Y(y)) : c.moveTo(X(x), Y(y))); c.fill('evenodd'); }
      else if (o[0] === 'd') { c.fillStyle = gris || o[4]; c.beginPath(); c.arc(X(o[1]), Y(o[2]), o[3] / 2 * e, 0, 7); c.fill(); }
      else if (o[0] === 't') { c.fillStyle = gris || o[4]; c.font = o[5] * e + 'px sans-serif'; c.fillText(o[3], X(o[1]), Y(o[2])); }
    }
  }
  function marco(ops) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; const p = (x, y) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }; ops.forEach(o => { if (o[0] === 'l') { p(o[1], o[2]); p(o[3], o[4]); } else if (o[0] === 'f') o[1].forEach(q => p(...q)); else if (o[0] === 'd') { p(o[1] - o[3] / 2, o[2] - o[3] / 2); p(o[1] + o[3] / 2, o[2] + o[3] / 2); } }); return c < a ? null : { w: c - a, h: d - b, x: (a + c) / 2, y: (b + d) / 2 }; }
  const Z = 420;
  function tinta(ops, color) { const k = marco(ops), c = document.createElement('canvas'), e = Math.min(1, 400 / Math.max(k.w, k.h, 1)); c.width = c.height = Z; const x = c.getContext('2d', { willReadFrequently: true }); pinta(x, ops.filter(o => o[0] !== 'b'), e, -k.x, -k.y, color ? '' : '#000'); return x.getImageData(0, 0, Z, Z).data; }
  /* Parte de la tinta de «a» que tiene tinta (y el mismo color, si se pide) en «b» a menos de 3 puntos */
  function cubre(a, b, color) { let t = 0, s = 0; for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) { const i = (y * Z + x) * 4; if (a[i + 3] < 200) continue; t++; busca: for (let m = 0; m <= 3; m++) for (let v = Math.max(0, y - m); v <= Math.min(Z - 1, y + m); v++) for (let u = Math.max(0, x - m); u <= Math.min(Z - 1, x + m); u++) { const j = (v * Z + u) * 4; if (b[j + 3] > 100 && (!color || Math.abs(a[i] - b[j]) + Math.abs(a[i + 1] - b[j + 1]) + Math.abs(a[i + 2] - b[j + 2]) < 60)) { s++; break busca; } } } return t ? s / t : 1; }
  function igualT(r, x, y) {
    const a = marco(x.ops), b = marco(y.ops); if (!a) return 'No has dibujado nada todavía.'; if (Math.abs(a.w - b.w) > 6 || Math.abs(a.h - b.h) > 6) return 'Tu dibujo ocupa ' + Math.round(a.w) + ' × ' + Math.round(a.h) + ' y el modelo, ' + Math.round(b.w) + ' × ' + Math.round(b.h) + '.';
    const p = tinta(x.ops), q = tinta(y.ops), rell = o => o.some(k => k[0] === 'd' || k[0] === 'f' && k[1].length > 2); if (r.color && rell(y.ops) && !rell(x.ops)) return 'Falta rellenar el dibujo.'; if (cubre(q, p) < .985) return 'Falta una parte del dibujo. Mira qué queda en gris claro.'; if (cubre(p, q) < .985) return 'Hay trazos que no están en el modelo.';
    if (r.color) { const u = tinta(x.ops, true), v = tinta(y.ops, true); if (cubre(v, u, true) < .97 || cubre(u, v, true) < .97) return 'La forma está bien, pero los colores no son los que se piden.'; } return '';
  }
  /* ----- Píxeles ----- */
  function igualP(x, y) { const a = x.px, b = y.px; if (!a.w) return 'No has creado el lienzo: falta pixel.lienzo(ancho, alto).'; if (a.w !== b.w || a.h !== b.h) return 'Tu lienzo mide ' + a.w + ' × ' + a.h + ' y tiene que medir ' + b.w + ' × ' + b.h + '.'; const m = a.d.reduce((l, c, i) => c === b.d[i] ? l : l.concat(i), []); if (!m.length) return ''; return m.length === 1 ? 'Hay 1 punto mal: el (' + m[0] % a.w + ', ' + Math.floor(m[0] / a.w) + ').' : 'Hay ' + m.length + ' puntos mal. El primero es el (' + m[0] % a.w + ', ' + Math.floor(m[0] / a.w) + ').'; }
  function dibujaP(cv, px, otro) { const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); if (!px || !px.w) return; const s = Math.floor(cv.width / Math.max(px.w, px.h)), mal = otro && otro.w === px.w && otro.h === px.h; c.fillStyle = '#dde1ea'; c.fillRect(0, 0, cv.width, cv.height); px.d.forEach((v, i) => { const x = i % px.w * s, y = Math.floor(i / px.w) * s, b = s > 7 ? 1 : 0; c.fillStyle = '#' + v.toString(16).padStart(6, '0'); c.fillRect(x + b, y + b, s - b * 2, s - b * 2); if (mal && otro.d[i] !== v) { c.strokeStyle = '#fff'; c.lineWidth = 5; c.strokeRect(x + 4, y + 4, s - 8, s - 8); c.strokeStyle = '#d01c4e'; c.lineWidth = 2; c.strokeRect(x + 4, y + 4, s - 8, s - 8); } }); }

  const refs = new WeakMap(), modelo = (r, i) => { if (!refs.has(r)) refs.set(r, []); const l = refs.get(r); return l[i] = l[i] || corre(r.solucion, veces(r)[i]); };
  function corrige(r, cod) {
    const cs = veces(r); let x, x0;
    for (let i = 0; i < cs.length; i++) {
      x = corre(cod, cs[i]); x.caso = i; x0 = x0 || x; if (x.err) return { ok: false, msg: (i ? 'Con otros datos falla (' + (datosDe(cs[i]) || 'otra imagen') + '). ' : '') + x.err, x };
      const m = PX ? igualP(x, modelo(r, i)) : igualT(r, x, modelo(r, i)); if (m) return { ok: false, msg: (i ? 'Con los primeros datos sale bien, pero con otros no (' + (datosDe(cs[i]) || 'otra imagen') + '). ' : '') + m, x };
    }
    for (const k of r.req) if (!x.usa[k]) return { ok: false, msg: 'El dibujo está bien. ' + REQ[k], x }; return { ok: true, msg: cs.length > 1 ? '¡Bien! También sale con otros datos.' : '¡Bien! El dibujo es como el modelo.', x: x0 };
  }
  /* Zona de dibujo: devuelve { caja, pon(x, caso), baja } */
  function vista(r) {
    const cv = el('canvas', 'lienzo'), cm = el('canvas', 'lienzo'), d = el('div', 'lienzos'); cv.width = cv.height = PX ? 384 : 800; cm.width = cm.height = 384; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Tu dibujo'); cm.setAttribute('role', 'img'); cm.setAttribute('aria-label', 'El modelo'); let an = 0;
    const fig = (c, t) => el('figure', '', c, el('figcaption', 'peq', t)); d.append(fig(cv, 'Tu dibujo')); if (PX && r) d.append(fig(cm, 'El modelo')); if (PX) d.classList.add('par');
    function esc(ops, sol) { const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, 800, 800); const q = sol && marco(sol), f = q && (Math.abs(q.x) + q.w / 2 > 190 || Math.abs(q.y) + q.h / 2 > 190), dx = f ? -q.x : 0, dy = f ? -q.y : 0; if (sol) pinta(c, sol, 2, dx, dy, '#d5dbe8'); pinta(c, ops, 2, dx, dy); }
    function pon(x, i) {
      cancelAnimationFrame(an); i = i || 0; if (PX) { const m = r ? modelo(r, i).px : null; dibujaP(cv, x ? x.px : null, m); if (m) dibujaP(cm, m); return; }
      const sol = r ? modelo(r, i).ops : null, ops = x ? x.ops : []; if (ops.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return esc(ops, sol); const t0 = performance.now(), dura = Math.min(2500, ops.length * 120), f = t => { const p = Math.min(1, Math.max(0, (t - t0) / dura)); esc(ops.slice(0, Math.ceil(p * ops.length)), sol); if (p < 1) an = requestAnimationFrame(f); }; an = requestAnimationFrame(f);
    }
    return { d, pon, para: () => cancelAnimationFrame(an), baja: () => cv.toBlob(b => { const a = el('a'); a.href = URL.createObjectURL(b); a.download = 'mi-dibujo.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }) };
  }
  const editor = (v, f) => { const t = el('textarea', 'codigo'); t.value = v; t.maxLength = 8000; t.spellcheck = false; t.autocapitalize = 'off'; t.autocomplete = 'off'; t.setAttribute('autocorrect', 'off'); t.setAttribute('aria-label', 'Tu programa'); t.oninput = f; editorPy(t); return t; }, chuleta = () => el('details', '', el('summary', '', 'Órdenes'), el('pre', '', AYUDA));
  const T = {
    campos: ['codigo', 'solucion', 'casos', 'req', ...(PX ? [] : ['color'])], modelo: PX ? 'ajedrez' : 'estrella', boton: 'Dibujar y comprobar', listo: () => iniciarPy(), inicial: r => r.codigo, resumen: v => v, corrige: async (r, v) => corrige(r, String(v)),
    valida(o, mal) {
      const r = { codigo: textoV(o.codigo, 'codigo', { max: 2000, min: 3, codigo: true }, mal), solucion: textoV(o.solucion, 'solucion', { max: 3000, min: 10, codigo: true }, mal), casos: [], req: listaV(o.req, 'req', 0, 4, mal).map((k, i) => { if (!Object.prototype.hasOwnProperty.call(REQ, k)) mal('req[' + i + ']', 'solo vale ' + Object.keys(REQ).join(', ')); return String(k); }) };
      if (!new RegExp('import\\s+' + MOD + '|from\\s+' + MOD).test(r.solucion)) mal('solucion', 'tiene que importar ' + MOD); if (!PX) { if (o.color !== undefined && typeof o.color !== 'boolean') mal('color', 'true o false'); r.color = o.color === true; }
      let claves = null; const dato = (v, k, n) => { if (typeof v === 'number' && isFinite(v) && Math.abs(v) <= 1e6 || typeof v === 'boolean') return v; if (typeof v === 'string' && v.length <= 200) return v; if (Array.isArray(v) && n < 3 && v.length <= 64) return v.map(y => dato(y, k, n + 1)); mal(k, 'números, textos o listas cortas'); return 0; };
      r.casos = listaV(o.casos, 'casos', 0, 4, mal).map((c, i) => { const k = 'casos[' + i + ']', s = {}; if (!esObjeto(c)) { mal(k, 'un objeto con las variables'); return s; } const l = Object.keys(c), firma = [...l].sort().join(); if (claves === null) claves = firma; else if (claves !== firma) mal(k, 'todos los casos llevan las mismas variables'); if (l.length > 6) mal(k, 'como mucho 6 variables');
        l.forEach(n => { if (n === 'imagen') { if (!PX) return mal(k, 'imagen solo vale con píxeles'); const f = listaV(c.imagen, k + '.imagen', 1, 40, mal); if (f.some(x => typeof x !== 'string' || !x.length || x.length > 40 || x.length !== f[0].length || [...x].some(q => !LETRAS.includes(q)))) mal(k + '.imagen', 'filas de texto iguales de largas, con ' + LETRAS.split('').join(' ')); else s.imagen = f; return; } if (!/^[a-z][a-z0-9_]{0,20}$/.test(n) || ['turtle', 'pixel', 'for', 'if', 'def', 'in', 'is', 'or', 'and', 'not', 'else', 'elif', 'while', 'return', 'import', 'from', 'class', 'pass', 'print', 'range', 'len'].includes(n)) return mal(k, 'nombre de variable no válido «' + n.slice(0, 30) + '»'); s[n] = dato(c[n], k + '.' + n, 0); }); return s; }); return r;
    },
    async prueba(r) {
      const cs = veces(r); for (let i = 0; i < cs.length; i++) { const a = corre(r.solucion, cs[i]), b = corre(r.solucion, cs[i]); if (a.err) return 'solucion: da un error. ' + a.err; if (PX ? !a.px.w || new Set(a.px.d).size < 2 : !marco(a.ops)) return 'solucion: no dibuja nada'; if (JSON.stringify([a.ops, a.px]) !== JSON.stringify([b.ops, b.px])) return 'solucion: dibuja algo distinto cada vez. No uses random'; if (!PX) { const q = marco(a.ops); if (q.w > 380 || q.h > 380) return 'solucion: el dibujo no cabe en 380 × 380'; } }
      const x = corrige(r, r.solucion); if (!x.ok) return 'solucion: no supera el reto. ' + x.msg; if (corrige(r, r.codigo).ok) return 'codigo: el programa de partida ya supera el reto'; return '';
    },
    monta(caja, r, v, cambio) {
      const z = vista(r), t = editor(String(v), cambio), sal = el('pre', 'salida'), cs = veces(r), dd = datosDe(cs[0]); sal.hidden = true;
      if (dd || cs[0].imagen) caja.append(el('p', 'peq', dd ? 'Ya tienes creado ' : 'El lienzo ya tiene una imagen.', dd ? el('code', '', dd) : null, dd ? (cs[0].imagen ? '. El lienzo ya tiene una imagen.' : '.') : null, cs.length > 1 ? ' Se probará también con otros datos.' : null));
      caja.append(el('div', 'doble', el('div', '', t, chuleta()), el('div', '', z.d, sal, el('div', 'fila', boton('Descargar el dibujo', z.baja))))); z.pon(PX && cs[0].imagen ? corre('pass', cs[0]) : null, 0);
      return { valor: () => t.value, quita: z.para, muestra: x => { if (!x.x) return; z.pon(x.x, x.x.caso); sal.hidden = !x.x.out; sal.textContent = x.x.out; } };
    },
    encargo: PX ? ['- El alumnado escribe un programa de Python con el módulo propio `pixel` (no existe fuera de aquí). Órdenes:', AYUDA, '- Colores con nombre: white, black, red, green, lime, blue, yellow, orange, purple, pink, brown, gray, cyan, magenta, gold, navy, skyblue, lightgray.', '- "codigo": programa de partida, incompleto. "solucion": programa completo que hace lo que pide el enunciado. Los dos importan pixel.', '- "casos": de 1 a 4 objetos con las variables que ya están creadas, las mismas en todos y con valores distintos, para que no valga pintar punto a punto. Lienzos de hasta 64 × 64.', '- Un caso puede llevar "imagen": filas de texto igual de largas (. blanco, # negro, r rojo, g verde, b azul, y amarillo, o naranja, p rosa, m marrón, c cian). Con ella el lienzo ya está creado y pintado.', '- "req" (opcional): lo que hay que usar, de "for", "for2" (dos bucles anidados), "if", "def", "recursiva".', '- Solo se pueden importar pixel, math y random, y el dibujo no puede depender del azar. Sin input, open, eval ni nombres que empiecen por _.']
      : ['- El alumnado dibuja con `turtle` de Python. Se compara el dibujo terminado, esté donde esté. Órdenes:', AYUDA, '- "codigo": programa de partida, incompleto. "solucion": programa completo. Los dos importan turtle y no se sale de un cuadro de 380 × 380.', '- "color": true si también cuentan los colores y el relleno.', '- "casos" (opcional): hasta 4 objetos con variables que ya están creadas, las mismas en todos y con valores distintos.', '- "req" (opcional): lo que hay que usar, de "for", "for2" (dos bucles anidados), "if", "def", "recursiva".', '- Solo se pueden importar turtle, math y random, y el dibujo no puede depender del azar. Sin input, open, eval ni nombres que empiecen por _. Nada de eventos de ratón o teclado.']
  };
  /* Pestaña para dibujar sin reto */
  function libre(ini, clave) {
    const nodo = el('section', 'tarjeta'), r = el('p'), b = boton('Dibujar', () => { const x = corre(t.value); z.pon(x); r.className = x.err ? 'mal' : 'suave'; r.textContent = x.err || x.out || 'Dibujado.'; }, 'prim'); let g = ini; try { g = localStorage.getItem(clave) || ini; } catch (e) { g = ini; } const t = editor(g, () => { try { localStorage.setItem(clave, t.value); } catch (e) { r.textContent = 'No queda sitio para guardar.'; } }), z = vista(null); r.style.whiteSpace = 'pre-wrap';
    nodo.append(el('h2', '', 'Lienzo libre'), el('p', '', 'Dibuja lo que quieras y descárgalo. No cuenta para la nota.'), el('div', 'doble', el('div', '', t, chuleta()), el('div', '', z.d)), el('div', 'fila', b, boton('Descargar el dibujo', z.baja)), r); return { id: 'libre', titulo: 'Lienzo libre', nodo, abre: () => { b.disabled = true; iniciarPy().then(() => { b.disabled = false; }).catch(() => { r.textContent = 'No se ha podido cargar Python.'; }); } };
  }
  return { T, libre };
}
