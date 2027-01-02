/* SQL en el navegador (sql.js 1.13.0, SQLite, licencia MIT), con la consulta partida en pasos */
const URL_SQL = 'https://cdn.jsdelivr.net/npm/sql.js@1.13.0/dist/';
let MOTOR_SQL = null;
const iniciarSQL = () => MOTOR_SQL = MOTOR_SQL || cargarScript(URL_SQL + 'sql-wasm.js').then(() => initSqlJs({ locateFile: f => URL_SQL + f })).catch(e => { MOTOR_SQL = null; throw e; });
/* Dos juegos de datos: el que se ve (0) y otro con el que también se comprueba (1), para que no valga escribir el resultado a mano */
const TABLAS_LIGA = [['equipos', 'id INTEGER, nombre TEXT, sala TEXT'], ['jugadores', 'id INTEGER, nombre TEXT, edad INTEGER, equipo_id INTEGER'], ['partidas', 'id INTEGER, jugador_id INTEGER, juego TEXT, puntos INTEGER']];
const DATOS_LIGA = [{
  equipos: [[1, 'Halcones', 'A1'], [2, 'Linces', 'A2'], [3, 'Delfines', 'B1'], [4, 'Búhos', 'B2']],
  jugadores: [[1, 'Lira', 15, 1], [2, 'Orión', 17, 2], [3, 'Vega', 16, 1], [4, 'Nova', 14, 3], [5, 'Cosmo', 18, 2], [6, 'Luna', 16, null]],
  partidas: [[1, 1, 'Carreras', 40], [2, 2, 'Laberinto', 75], [3, 3, 'Carreras', 90], [4, 1, 'Laberinto', 55], [5, 4, 'Bloques', 30], [6, 5, 'Carreras', 62], [7, 3, 'Bloques', 85], [8, 2, 'Carreras', 48], [9, 6, 'Laberinto', 20], [10, 3, 'Laberinto', 67]]
}, {
  equipos: [[1, 'Zorros', 'C1'], [2, 'Osos', 'C2'], [3, 'Gatos', 'C3']],
  jugadores: [[1, 'Sol', 16, 2], [2, 'Rigel', 13, 2], [3, 'Alfa', 17, null], [4, 'Delta', 15, 1], [5, 'Polar', 19, 1]],
  partidas: [[1, 5, 'Bloques', 95], [2, 1, 'Laberinto', 33], [3, 2, 'Carreras', 51], [4, 4, 'Laberinto', 88], [5, 3, 'Carreras', 12], [6, 1, 'Carreras', 70], [7, 5, 'Laberinto', 41], [8, 1, 'Bloques', 50], [9, 4, 'Carreras', 77]]
}];
const TABLAS_CASO = [['personas', 'id INTEGER, nombre TEXT, curso TEXT, calzado INTEGER'], ['entradas', 'persona_id INTEGER, sala TEXT, hora TEXT'], ['prestamos', 'persona_id INTEGER, objeto TEXT, devuelto TEXT']];
const DATOS_CASO = { personas: [[1, 'Lira', '1A', 38], [2, 'Orión', '1B', 42], [3, 'Vega', '1A', 41], [4, 'Nova', '1C', 41], [5, 'Cosmo', '1B', 41], [6, 'Luna', '1C', 37], [7, 'Rigel', '1A', 43], [8, 'Sol', '1B', 41]], entradas: [[1, 'taller', '10:50'], [2, 'taller', '11:05'], [3, 'biblioteca', '11:10'], [4, 'taller', '11:12'], [5, 'taller', '11:20'], [6, 'taller', '11:25'], [7, 'biblioteca', '11:28'], [8, 'taller', '12:05'], [2, 'biblioteca', '11:40']], prestamos: [[1, 'portátil', 'sí'], [2, 'cargador', 'no'], [4, 'destornillador', 'sí'], [5, 'destornillador', 'no'], [8, 'destornillador', 'no'], [6, 'cable', 'sí']] };
const RETOS_SQL = [
  { t: 'Elegir columnas', e: 'Muestra el nombre y la edad de todos los jugadores.', s: 'SELECT nombre, edad FROM jugadores', p: 'SELECT dice qué columnas quieres; FROM, de qué tabla.' },
  { t: 'Filtrar', e: 'Muestra el nombre de quienes tienen 16 años o más.', s: 'SELECT nombre FROM jugadores WHERE edad >= 16', p: 'WHERE va detrás de FROM y deja solo las filas que cumplen la condición.' },
  { t: 'Dos condiciones', e: 'Muestra todas las columnas de las partidas de Carreras con más de 50 puntos.', s: "SELECT * FROM partidas WHERE juego = 'Carreras' AND puntos > 50", p: 'El asterisco trae todas las columnas. Los textos van entre comillas simples y las condiciones se unen con AND.' },
  { t: 'Los tres mejores', e: 'Muestra el juego y los puntos de las tres partidas con más puntos, de mayor a menor.', s: 'SELECT juego, puntos FROM partidas ORDER BY puntos DESC LIMIT 3', o: true, p: 'ORDER BY ordena, DESC lo hace de mayor a menor y LIMIT corta.' },
  { t: 'Contar por grupos', e: 'Muestra cada juego y cuántas partidas se han jugado de él.', s: 'SELECT juego, COUNT(*) FROM partidas GROUP BY juego', p: 'GROUP BY junta las filas con el mismo juego y COUNT(*) cuenta las de cada grupo.' },
  { t: 'Unir dos tablas', e: 'Muestra el nombre de cada jugador y el nombre de su equipo.', s: 'SELECT j.nombre, e.nombre FROM jugadores j JOIN equipos e ON j.equipo_id = e.id', p: 'JOIN une dos tablas y ON dice qué tiene que coincidir. Como las dos tienen «nombre», pon delante de cuál es: jugadores.nombre.' },
  { t: 'Puntos de cada uno', e: 'Muestra el nombre de cada jugador y la suma de sus puntos, solo de quienes suman más de 100.', s: 'SELECT j.nombre, SUM(p.puntos) FROM jugadores j JOIN partidas p ON p.jugador_id = j.id GROUP BY j.id HAVING SUM(p.puntos) > 100', p: 'Une las tablas, agrupa por jugador y suma. HAVING filtra grupos, igual que WHERE filtra filas.' }
];
const PISTAS_CASO = [['Alguien se ha llevado el robot del taller entre las 11:00 y las 11:30. ¿Qué personas entraron en el taller a esas horas?', "SELECT persona_id, hora FROM entradas\nWHERE sala = 'taller' AND hora >= '11:00' AND hora <= '11:30'"], ['Hay una huella del número 41 junto a la mesa. ¿Quién calza un 41?', 'SELECT id, nombre FROM personas\nWHERE calzado = 41'], ['El robot se desmontó con un destornillador que no se ha devuelto. ¿Quién lo tiene?', "SELECT persona_id FROM prestamos\nWHERE objeto = 'destornillador' AND devuelto = 'no'"], ['Ahora, una sola consulta que una las tres pistas.', "SELECT p.nombre\nFROM personas p\nJOIN entradas e ON e.persona_id = p.id\nJOIN prestamos r ON r.persona_id = p.id\nWHERE e.sala = 'taller'\n  AND e.hora >= '11:00' AND e.hora <= '11:30'\n  AND p.calzado = 41\n  AND r.objeto = 'destornillador' AND r.devuelto = 'no'"]];
function crearBD(SQL, tablas, datos) { const bd = new SQL.Database(); tablas.forEach(([n, c]) => { bd.run('CREATE TABLE ' + n + ' (' + c + ')'); datos[n].forEach(f => bd.run('INSERT INTO ' + n + ' VALUES (' + f.map(() => '?').join(',') + ')', f)); }); return bd; }
const consulta = (bd, q) => { const r = bd.exec(q); return r.length ? { cols: r[r.length - 1].columns, filas: r[r.length - 1].values } : null; };
/* Parte una consulta por sus cláusulas, sin mirar dentro de paréntesis ni de textos */
const CLAUSULAS = ['SELECT', 'FROM', 'WHERE', 'GROUP BY', 'HAVING', 'ORDER BY', 'LIMIT'];
function trozosSQL(q) { return q.match(/'(?:[^']|'')*'|"[^"]*"|--[^\n]*|\/\*[\s\S]*?\*\/|[A-Za-z_\u00C0-\u024F][\w\u00C0-\u024F]*|\s+|[^\s]/g) || []; }
function partirSQL(q) {
  const t = trozosSQL(q.trim().replace(/;\s*$/, '')).filter(x => !/^(--|\/\*)/.test(x)), c = {}; let prof = 0, act = null;
  for (let i = 0; i < t.length; i++) {
    const x = t[i], X = x.toUpperCase(); if (x === '(') prof++; if (x === ')') prof--;
    if (!prof) {
      if (x === ';' || ['UNION', 'INTERSECT', 'EXCEPT', 'WITH', 'WINDOW'].includes(X)) return null;
      let k = CLAUSULAS.includes(X) ? X : null; if ((X === 'GROUP' || X === 'ORDER') && /^\s+$/.test(t[i + 1] || '') && /^by$/i.test(t[i + 2] || '')) { k = X + ' BY'; i += 2; }
      if (k) { act = k; c[k] = ''; continue; }
    }
    if (act) c[act] += x; else if (x.trim()) return null;
  }
  Object.keys(c).forEach(k => { c[k] = c[k].trim(); }); return c.SELECT && c.FROM ? c : null;
}
function separar(s, sep) { const r = ['']; let p = 0; trozosSQL(s).forEach(x => { if (x === '(') p++; if (x === ')') p--; if (!p && x === sep) r.push(''); else r[r.length - 1] += x; }); return r.map(x => x.trim()); }
/* Trozos del FROM: la primera tabla y cada JOIN */
function partirFrom(f) { const r = ['']; let p = 0; const t = trozosSQL(f); t.forEach((x, i) => { if (x === '(') p++; if (x === ')') p--; const X = x.toUpperCase(), previo = t.slice(0, i).filter(y => y.trim()).pop(), es = y => /^(LEFT|RIGHT|FULL|INNER|CROSS|NATURAL|OUTER)$/i.test(y || ''); if (!p && (es(x) || X === 'JOIN') && !es(previo) && i) r.push(''); r[r.length - 1] += x; }); return r.map(x => x.trim()); }
function pasosSQL(bd, q) {
  const c = partirSQL(q), final = consulta(bd, q); if (!c) return { final, pasos: null };
  const P = [], de = [], alias = {}; separar(c.SELECT.replace(/^\s*(DISTINCT|ALL)\s+/i, ''), ',').forEach(x => { const m = /^([\s\S]+?)\s+AS\s+([\wÀ-ɏ]+)$/i.exec(x); if (m) alias[m[2].toLowerCase()] = m[1]; });
  const sinAlias = s => trozosSQL(s).map(x => Object.hasOwn(alias, x.toLowerCase()) ? '(' + alias[x.toLowerCase()] + ')' : x).join('');
  const nombres = (from, n) => { const l = []; from.replace(/(?:^|\bJOIN\s+|,\s*)([A-Za-z_]\w*)(?:\s+(?:AS\s+)?(?!(?:ON|JOIN|LEFT|RIGHT|FULL|INNER|CROSS|NATURAL|USING|WHERE)\b)([A-Za-z_]\w*))?/gi, (_, t, a) => { const i = consulta(bd, 'PRAGMA table_info(' + t + ')'); if (i) i.filas.forEach(f => l.push([a || t, f[1]])); }); return l.length === n.length ? l.map(x => n.filter(y => y === x[1]).length > 1 ? x[0] + '.' + x[1] : x[1]) : n; };
  let from = ''; const total = partirFrom(c.FROM);
  try {
    total.forEach((t, i) => { from += (i ? ' ' : '') + t; const r = consulta(bd, 'SELECT * FROM ' + from) || { cols: [], filas: [] }; P.push({ k: i ? 'JOIN' : 'FROM', txt: i ? t : 'FROM ' + t, d: i ? 'Junta cada fila con las de la otra tabla que cumplen ON. Quedan ' + r.filas.length + ' filas.' : 'Empieza con la tabla entera: ' + r.filas.length + ' filas.', cols: nombres(from, r.cols), filas: r.filas }); });
    const cols = P[P.length - 1].cols;
    if (c.WHERE) { const r = consulta(bd, 'SELECT (' + sinAlias(c.WHERE) + '), * FROM ' + from), filas = r ? r.filas : [], si = filas.filter(f => f[0]).length; P.push({ k: 'WHERE', txt: 'WHERE ' + c.WHERE, d: 'Mira la condición fila a fila: se quedan ' + si + ' de ' + filas.length + '.', cols, filas: filas.map(f => f.slice(1)), clase: filas.map(f => f[0] ? '' : 'fuera') }); }
    const base = ' FROM ' + from + (c.WHERE ? ' WHERE ' + sinAlias(c.WHERE) : ''), agrega = /\b(COUNT|SUM|AVG|MIN|MAX|TOTAL|GROUP_CONCAT)\s*\(/i.test(c.SELECT);
    if (c['GROUP BY'] || agrega) {
      const e = separar(c['GROUP BY'] || "''", ',').map(x => sinAlias(x)), r = consulta(bd, 'SELECT ' + e.map(x => '(' + x + ')').join(',') + ', *' + base + ' ORDER BY ' + e.map((x, i) => i + 1).join(',')), filas = r ? r.filas : [], claves = []; const clase = filas.map(f => { const k = JSON.stringify(f.slice(0, e.length)); if (claves[claves.length - 1] !== k) claves.push(k); return 'g' + (claves.length - 1) % 5; });
      P.push({ k: 'GROUP BY', txt: c['GROUP BY'] ? 'GROUP BY ' + c['GROUP BY'] : '(todo junto)', d: c['GROUP BY'] ? 'Junta las filas iguales en ' + c['GROUP BY'] + ': salen ' + claves.length + ' grupos, cada uno de un color.' : 'No hay GROUP BY, así que todas las filas forman un solo grupo.', cols, filas: filas.map(f => f.slice(e.length)), clase });
    }
    const grupo = c['GROUP BY'] ? ' GROUP BY ' + c['GROUP BY'] : '';
    if (c.HAVING && grupo) { const r = consulta(bd, 'SELECT (' + sinAlias(c.HAVING) + '), ' + c.SELECT.replace(/^\s*DISTINCT\s+/i, '') + base + grupo), filas = r ? r.filas : []; P.push({ k: 'HAVING', txt: 'HAVING ' + c.HAVING, d: 'Mira la condición grupo a grupo: se quedan ' + filas.filter(f => f[0]).length + ' de ' + filas.length + '.', cols: r ? r.cols.slice(1) : [], filas: filas.map(f => f.slice(1)), clase: filas.map(f => f[0] ? '' : 'fuera') }); }
    const cuerpo = 'SELECT ' + c.SELECT + base + grupo + (c.HAVING ? ' HAVING ' + c.HAVING : ''), ver = (k, txt, d, sql) => { const r = consulta(bd, sql); P.push({ k, txt, d, cols: r ? r.cols : P[P.length - 1].cols, filas: r ? r.filas : [] }); };
    ver('SELECT', 'SELECT ' + c.SELECT, grupo || agrega ? 'Ahora sí: calcula las columnas pedidas, con una fila por grupo.' : 'Se queda solo con las columnas pedidas.', cuerpo);
    if (c['ORDER BY']) ver('ORDER BY', 'ORDER BY ' + c['ORDER BY'], 'Ordena el resultado.', cuerpo + ' ORDER BY ' + c['ORDER BY']);
    if (c.LIMIT) ver('LIMIT', 'LIMIT ' + c.LIMIT, 'Corta y deja solo las primeras filas.', cuerpo + (c['ORDER BY'] ? ' ORDER BY ' + c['ORDER BY'] : '') + ' LIMIT ' + c.LIMIT);
  } catch (e) { return { final, pasos: null }; }
  return { final, pasos: P };
}
const errorSQL = e => { const m = String(e.message || e); let x; if (x = /no such table: (.+)/.exec(m)) return 'No hay ninguna tabla que se llame «' + x[1] + '».'; if (x = /no such column: (.+)/.exec(m)) return 'No hay ninguna columna «' + x[1] + '». Si es un texto, va entre comillas simples.'; if (x = /ambiguous column name: (.+)/.exec(m)) return '«' + x[1] + '» está en dos tablas: pon delante de cuál, por ejemplo jugadores.' + x[1] + '.'; if (x = /near "(.+)": syntax/.exec(m)) return 'Hay algo mal escrito cerca de «' + x[1] + '».'; if (/incomplete input/.test(m)) return 'La consulta está sin terminar.'; return 'La base de datos dice: ' + m; };
/* Compara con la solución en los dos juegos de datos */
function corregirSQL(SQL, r, q) {
  if (!/^\s*SELECT\b/i.test(q)) return 'La consulta tiene que empezar por SELECT.';
  for (let i = 0; i < 2; i++) {
    const a = consulta(crearBD(SQL, TABLAS_LIGA, DATOS_LIGA[i]), q), b = consulta(crearBD(SQL, TABLAS_LIGA, DATOS_LIGA[i]), r.s); if (!a) return 'No sale ninguna fila.';
    const f = x => { const l = x.filas.map(y => JSON.stringify(y)); return r.o ? l.join() : l.sort().join(); };
    const donde = i ? ' con otros datos' : '';
    if (a.cols.length !== b.cols.length) return 'Deben salir ' + b.cols.length + (b.cols.length === 1 ? ' columna' : ' columnas') + ' y salen ' + a.cols.length + '.';
    if (a.filas.length !== b.filas.length) return 'Deben salir ' + b.filas.length + (b.filas.length === 1 ? ' fila' : ' filas') + donde + ' y salen ' + a.filas.length + '.';
    if (f(a) !== f(b)) return i ? 'Con estos datos funciona, pero con otros no.' : 'El número de filas está bien, pero los datos o su orden no.';
  } return '';
}
function vistaSQL(v) {
  const cuerpo = h('div'); let modo = 'retos', actual = leer('sql-reto', 0), hechos = leer('sql-hechos', []);
  poner(v, h('h1', {}, 'SQL paso a paso'), h('p', { class: 'suave' }, 'Escribe una consulta y mira cómo la resuelve la base de datos.'), cuerpo); poner(cuerpo, h('p', { class: 'suave' }, 'Preparando la base de datos…'));
  iniciarSQL().then(SQL => { if (document.contains(cuerpo)) pintar(SQL); }, e => poner(cuerpo, h('p', { class: 'mal' }, e.message)));
  function pintar(SQL) {
    const caso = modo === 'caso', bd = caso ? crearBD(SQL, TABLAS_CASO, DATOS_CASO) : crearBD(SQL, TABLAS_LIGA, DATOS_LIGA[0]), tablas = caso ? TABLAS_CASO : TABLAS_LIGA, r = RETOS_SQL[actual];
    const ed = h('textarea', { class: 'sql', spellcheck: 'false', autocapitalize: 'none', 'aria-label': 'Consulta SQL', value: caso ? leer('sql-caso', 'SELECT * FROM personas') : leer('sql-q' + actual, actual ? '' : 'SELECT * FROM jugadores'), on: { input: guardaQ } }), res = h('div', { 'aria-live': 'polite' }), sal = h('div');
    function guardaQ() { guardar(caso ? 'sql-caso' : 'sql-q' + actual, ed.value); }
    const pestanas = h('div', { class: 'fila' }, [['retos', 'Retos'], ['caso', 'El caso del robot']].map(m => boton(m[1], () => { modo = m[0]; pintar(SQL); }, '', { 'aria-pressed': String(modo === m[0]) })));
    function ejecutar() {
      PARAR.forEach(f => f()); PARAR = []; poner(res); let R; try { if (!/^\s*(SELECT|WITH)\b/i.test(ed.value)) throw new Error('solo'); R = pasosSQL(bd, ed.value); } catch (e) { return poner(sal, h('p', { class: 'mal' }, e.message === 'solo' ? 'Aquí solo se consulta: empieza por SELECT.' : errorSQL(e))); }
      if (!R.pasos) return poner(sal, h('p', { class: 'suave' }, 'Esta consulta no se puede partir en pasos. Este es el resultado.'), tablaDatos(R.final ? R.final.cols : [], R.final ? R.final.filas : []));
      const P = R.pasos, lista = h('div', { class: 'clausulas' }, P.map((p, i) => boton(p.k, () => { V.parar(); V.ir(i); }))), dice = h('div', { class: 'dice' }), t = h('div');
      const V = reproductor(P.length, i => { const p = P[i]; [...lista.children].forEach((b, j) => b.setAttribute('aria-pressed', j === i)); poner(dice, h('code', { style: 'font-weight:700;white-space:pre-wrap' }, p.txt), h('br'), p.d); poner(t, tablaDatos(p.cols, p.filas, p.clase && ((f, j) => p.clase[j]))); });
      poner(sal, h('h2', {}, 'Cómo la resuelve'), lista, V.el, dice, t); V.ir(0);
    }
    const izq = h('section', { class: 'tarjeta' });
    if (caso) {
      const quien = h('input', { type: 'text', size: 12, 'aria-label': 'Nombre', autocomplete: 'off' });
      poner(izq, h('h2', {}, '¿Quién se ha llevado el robot?'), PISTAS_CASO.map((p, i) => h('div', {}, h('p', { style: 'margin-bottom:4px' }, h('b', {}, (i + 1) + '. '), p[0]), h('details', { style: 'margin-bottom:10px' }, h('summary', {}, 'Ver una consulta posible'), h('pre', {}, p[1]), boton('Usarla', () => { ed.value = p[1]; guardaQ(); ejecutar(); })))), ed, h('div', { class: 'fila' }, boton('Ver paso a paso', ejecutar, 'prim')), h('form', { class: 'fila', on: { submit: e => { e.preventDefault(); const ok = quien.value.trim().toLowerCase() === 'cosmo'; poner(res, h('p', { class: ok ? 'bien' : 'mal' }, ok ? 'Caso resuelto: fue Cosmo. Quería darle una sorpresa a la clase con el robot arreglado.' : 'No cuadra con todas las pistas.')); } } }, h('label', {}, 'Fue ', quien), h('button', {}, 'Acusar')), res, idea('sqlcaso'));
    } else {
      poner(izq, h('div', { class: 'chips' }, RETOS_SQL.map((x, i) => boton((hechos.includes(i) ? '✓ ' : '') + (i + 1), () => { actual = i; guardar('sql-reto', i); pintar(SQL); }, hechos.includes(i) ? 'hecho' : '', { 'aria-pressed': String(i === actual), 'aria-label': 'Reto ' + (i + 1) + ': ' + x.t }))), h('h2', {}, 'Reto ' + (actual + 1) + ': ' + r.t), h('p', {}, r.e), ed, h('div', { class: 'fila' }, boton('Ver paso a paso', ejecutar, 'prim'), boton('Comprobar', () => { let m; try { m = corregirSQL(SQL, r, ed.value); } catch (e) { m = errorSQL(e); } if (!m && !hechos.includes(actual)) { hechos.push(actual); guardar('sql-hechos', hechos); } poner(res, h('p', { class: m ? 'mal' : 'bien' }, m || 'Reto superado.'), !m && actual < RETOS_SQL.length - 1 ? boton('Siguiente reto', () => { actual++; guardar('sql-reto', actual); pintar(SQL); }, 'prim') : null); })), res, h('details', {}, h('summary', {}, 'Pista'), h('p', {}, r.p)), idea('sqlpasos'));
    }
    poner(cuerpo, pestanas, h('div', { class: 'dos' }, h('div', { class: 'col' }, izq, h('details', { class: 'tarjeta' }, h('summary', {}, h('b', {}, 'Ver las tablas')), tablas.map(([n]) => { const x = consulta(bd, 'SELECT * FROM ' + n); return [h('h3', { style: 'margin-top:10px' }, n), tablaDatos(x.cols, x.filas)]; }))), h('section', { class: 'tarjeta' }, sal)));
    poner(sal, h('p', { class: 'suave' }, 'Aquí verás la consulta por partes.')); if (ed.value.trim()) ejecutar();
  }
}
