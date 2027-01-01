/* Retos de hoja de cálculo: se escribe una fórmula en español y se calcula con HyperFormula.
   La respuesta correcta sale de la «solucion» del reto, así que siempre se puede resolver. */
const HOJA = (() => {
  const letra = c => String.fromCharCode(65 + c), pos = t => { const m = /^([A-L])([1-9]|1\d|20)$/.exec(t); return m ? [+m[2] - 1, m[1].charCodeAt(0) - 65] : null; };
  let hf = null, LF = null;
  function motor() {
    if (hf) return; const L = HyperFormula.languages && HyperFormula.languages.esES; if (!HyperFormula.getRegisteredLanguagesCodes().includes('esES')) HyperFormula.registerLanguage('esES', L);
    LF = new Set(Object.values(L.functions)); hf = HyperFormula.buildFromSheets({ Hoja1: [[null]], F: [[null]] }, { licenseKey: 'gpl-v3', language: 'esES', functionArgSeparator: ';', useArrayArithmetic: true, maxRows: 60, maxColumns: 40 }); hf.addNamedExpression('VERDADERO', '=1=1'); hf.addNamedExpression('FALSO', '=1=2');
  }
  const sinTexto = f => f.replace(/"[^"]*"/g, '""'), limpia = f => String(f).trim().replace(/[\u201C\u201D«»]/g, '"').replace(/\b(verdadero|falso)\b(?!\s*\()/gi, m => m.toUpperCase());
  /* Las celdas de la fórmula apuntan a la hoja de datos; la fórmula se calcula en otra, en la misma casilla */
  const aDatos = f => f.split(/("[^"]*")/).map((t, i) => i % 2 ? t : t.replace(/(^|[^A-Za-zÁ-ú0-9_.!$:])(\$?[A-Za-z]{1,2}\$?\d{1,3})(?![A-Za-z0-9_(.])(:\$?[A-Za-z]{1,2}\$?\d{1,3})?/g, (m, a, b, c) => a + 'Hoja1!' + b.toUpperCase() + (c || '').toUpperCase()).replace(/(^|[^A-Za-z0-9_.!$:])(\$?[A-Z]{1,2}):(\$?[A-Z]{1,2})(?![A-Za-z0-9_(.])/g, (m, a, b, c) => a + 'Hoja1!' + b + ':' + c)).join('');
  const fin = r => pos(r.hasta || r.celda), ini = r => pos(r.celda), esCeldas = r => { const [a, b] = ini(r), [c, d] = fin(r), l = []; for (let i = a; i <= c; i++) for (let j = b; j <= d; j++) l.push([i, j]); return l; };
  const versiones = r => [{}, ...r.cambios].map(c => { const h = r.hoja.map(f => [...f]); for (const k in c) { const [i, j] = pos(k); while (h.length <= i) h.push([]); while (h[i].length <= j) h[i].push(''); h[i][j] = c[k]; } return h; });
  const cruda = v => v === '' || v === null || v === undefined ? null : typeof v === 'string' && v[0] !== '=' ? "'" + v : v;
  function calcula(r, f, hoja) {
    motor(); const [a, b] = ini(r), fuera = new Set(esCeldas(r).map(String)); hf.clearSheet(1); hf.setSheetContent(0, hoja.map((x, i) => x.map((v, j) => !r.color && fuera.has(i + ',' + j) ? null : cruda(v))));
    hf.setCellContents({ sheet: 1, row: a, col: b }, [[aDatos(f)]]); const o = { sheet: 1, row: a, col: b }; hf.copy({ start: o, end: o }); esCeldas(r).forEach(([i, j]) => { if (i !== a || j !== b) hf.paste({ sheet: 1, row: i, col: j }); });
    return esCeldas(r).map(([i, j]) => hf.getCellValue({ sheet: 1, row: i, col: j }));
  }
  const esErr = v => !!v && typeof v === 'object', mues = v => v === null || v === undefined ? '' : esErr(v) ? '#ERROR' : typeof v === 'boolean' ? (v ? 'VERDADERO' : 'FALSO') : typeof v === 'number' ? String(Math.round(v * 1e6) / 1e6).replace('.', ',') : v;
  const igual = (a, b) => typeof a === 'number' && typeof b === 'number' ? Math.abs(a - b) < 1e-6 : a === b, dice = v => mues(v) === '' ? 'nada' : '«' + mues(v) + '»';
  const ERR = { NAME: 'La hoja no conoce alguna función, o falta poner un texto entre comillas.', VALUE: 'Algún dato no es del tipo que espera la función.', REF: 'La fórmula usa una celda que no existe.', CYCLE: 'La fórmula se usa a sí misma.', NA: 'No encuentra lo que busca.', NUM: 'Hay un número que no vale.', DIV_BY_ZERO: 'Hay una división entre cero.', ERROR: 'Está mal escrita. Revisa paréntesis, comillas y puntos y comas.', SPILL: 'El resultado ocupa varias casillas y aquí tiene que dar uno solo.' };
  /* SPARKLINE no existe en HyperFormula: se lee la fórmula */
  function barra(f) { const m = /^=SPARKLINE\((?:1|\{1\});\{(.+)\}\)$/i.exec(f.replace(/\s/g, '')); if (!m) return { e: 'Está mal escrita. Mira el ejemplo de la teoría: llaves, comillas, barra invertida y punto y coma.' }; const o = Object.fromEntries(m[1].split(';').map(p => p.split('\\').map(x => /^"/.test(x) ? x.toLowerCase() : x.toUpperCase()))), c = /^(\$?)([A-Z])(\$?)(\d+)$/.exec(o['"color1"'] || ''); if (o['"charttype"'] !== '"bar"') return { e: 'El tipo de gráfico ("charttype") tiene que ser "bar".' }; if (!c) return { e: 'El color ("color1") tiene que salir de una celda, sin comillas.' }; return { c }; }
  function pintaTabla(caja, r, vals) {
    const [a, b] = ini(r), h = r.hoja, cols = Math.max(...h.map(f => f.length), fin(r)[1] + 1), t = el('table'), cab = el('tr', '', el('th')), ce = esCeldas(r); for (let j = 0; j < cols; j++) cab.append(el('th', '', letra(j))); t.append(cab);
    for (let i = 0; i < Math.max(h.length, fin(r)[0] + 1); i++) { const tr = el('tr', '', el('th', '', String(i + 1))); for (let j = 0; j < cols; j++) { const k = ce.findIndex(x => x[0] === i && x[1] === j), v = (h[i] || [])[j], td = el('td', k < 0 ? '' : i === a && j === b ? 'meta' : 'copia'); let x = typeof v === 'string' || typeof v === 'number' ? v : ''; if (k >= 0 && !r.color) x = vals && !r.pinta ? mues(vals[k]) : ''; td.textContent = typeof x === 'number' ? mues(x) : x; if (k >= 0 && vals) { if (r.pinta) td.style.background = vals[k]; else if (r.color && vals[k] === true) { td.style.background = r.color; td.style.color = '#14182B'; } } tr.append(td); } t.append(tr); } caja.replaceChildren(t);
  }
  function corrige(r, v) {
    const f = limpia(v), T = r.tablaDe; if (f[0] !== '=' || f.length < 3) return { ok: false, msg: 'Una fórmula empieza por = y sigue con una función o una cuenta.' };
    if (r.pinta) { const x = barra(f); if (x.e) return { ok: false, msg: x.e }; const s = barra(r.solucion).c, ce = esCeldas(r), [, , ec, , ef] = x.c, col = ec.charCodeAt(0) - 65, vals = ce.map(([i]) => String((r.hoja[x.c[3] ? ef - 1 : +ef - 1 + i - ini(r)[0]] || [])[col] || '')); const ok = ec === s[2] && ef === s[4] && !x.c[3]; return { ok, vals, msg: ok ? '¡Bien! Cada casilla toma su color.' : x.c[3] && ec === s[2] && ef === s[4] ? 'La primera está bien, pero al arrastrarla las de abajo salen del mismo color. Quita el dólar de la fila.' : 'El color no sale de la celda que toca.' }; }
    const st = sinTexto(f); if (/,/.test(st)) return { ok: false, msg: 'En español, los datos de una función se separan con punto y coma (;). Los decimales, aquí, con punto.' };
    const no = [...st.matchAll(/([A-Za-zÁ-úÑñ][A-Za-zÁ-úÑñ0-9.]*)\s*\(/g)].map(m => m[1].toUpperCase()); motor(); const raro = no.find(n => !LF.has(n)); if (raro) return { ok: false, msg: 'La hoja no conoce la función «' + raro + '». Mira cómo se escribe en la teoría.' };
    for (const q of r.req) if (!no.includes(q)) return { ok: false, msg: 'En este reto hay que usar ' + q + '.' }; const a$ = /\$/.test(st), ce = esCeldas(r); let prim;
    const vs = versiones(r); for (let n = 0; n < vs.length; n++) {
      let x, s; try { x = calcula(r, f, vs[n]); } catch (e) { return { ok: false, msg: ERR.ERROR }; } s = calcula(r, r.solucion, vs[n]); if (!n) prim = x;
      const k = x.findIndex((q, i) => !igual(q, s[i])); if (k < 0) continue; const o = x[k], donde = letra(ce[k][1]) + (ce[k][0] + 1), e = esErr(o);
      if (n) return { ok: false, vals: prim, msg: 'Con estos datos sale bien, pero al cambiarlos ' + (e ? 'da un error' : 'da ' + dice(o)) + ' y tenía que dar ' + dice(s[k]) + '. ¿Has escrito a mano algo que debe salir de una celda?' };
      if (k) return { ok: false, vals: prim, msg: 'La primera casilla está bien, pero al arrastrarla, en ' + donde + ' ' + (e ? 'da un error' : 'da ' + dice(o)) + ' y tenía que dar ' + dice(s[k]) + '. ' + (/\$/.test(r.solucion) ? (a$ ? 'Revisa los dólares y si la fórmula cubre todos los casos.' : 'Fija con dólares lo que no debe moverse.') : 'Comprueba que sirve para cualquier dato.') };
      return { ok: false, vals: prim, msg: e ? (ERR[o.type] || ERR.ERROR) : 'En ' + donde + ' da ' + dice(o) + ' y tenía que dar ' + dice(s[k]) + '.' + (mues(s[k]) === mues(o) ? ' Uno es un texto y el otro, un número.' : '') };
    } return { ok: true, vals: prim, msg: '¡Bien! También funciona ' + (ce.length > 1 ? 'al arrastrarla y ' : '') + 'con otros datos.' };
  }
  return {
    campos: ['hoja', 'celda', 'hasta', 'cambios', 'solucion', 'req', 'color'], modelo: 'sube-o-baja', listo: async () => motor(), inicial: () => '=', resumen: v => v, corrige: async (r, v) => corrige(r, v),
    valida(o, mal) {
      const r = { hoja: [], celda: o.celda, cambios: [], solucion: '', req: [] }; let pinta = false;
      const celda = (v, c) => { if (typeof v === 'number' && isFinite(v) && Math.abs(v) < 1e9) return v; if (v === '' || v === null) return ''; if (typeof v === 'string' && v.length <= 60 && !/[\n\t]/.test(v) && v[0] !== '=') return v; mal(c, 'cada casilla es un número o un texto de hasta 60 caracteres, sin fórmulas'); return ''; };
      r.hoja = listaV(o.hoja, 'hoja', 1, 20, mal).map((f, i) => listaV(f, 'hoja[' + i + ']', 0, 12, mal).map((v, j) => celda(v, 'hoja[' + i + '][' + j + ']')));
      if (typeof o.celda !== 'string' || !pos(o.celda)) { mal('celda', 'una casilla de A1 a L20, como "B4"'); return r; }
      if (o.hasta !== undefined) { if (typeof o.hasta !== 'string' || !pos(o.hasta) || pos(o.hasta)[0] < pos(o.celda)[0] || pos(o.hasta)[1] < pos(o.celda)[1]) mal('hasta', 'la última casilla hasta la que se arrastra, debajo o a la derecha de "celda"'); else r.hasta = o.hasta; }
      r.cambios = listaV(o.cambios, 'cambios', 1, 6, mal).map((c, i) => { const x = {}; if (!esObjeto(c) || !Object.keys(c).length || Object.keys(c).length > 20) { mal('cambios[' + i + ']', 'un objeto { "A2": dato }'); return x; } for (const k in c) if (!pos(k)) mal('cambios[' + i + ']', 'casilla no válida «' + String(k).slice(0, 10) + '»'); else x[k] = celda(c[k], 'cambios[' + i + '].' + k); return x; });
      r.solucion = textoV(o.solucion, 'solucion', { max: 400, min: 3, unaLinea: true, codigo: true }, mal); if (r.solucion && r.solucion[0] !== '=') mal('solucion', 'empieza por ='); if (/^=\s*SPARKLINE\(/i.test(r.solucion)) pinta = true;
      r.req = listaV(o.req, 'req', 0, 4, mal).map((x, i) => { if (typeof x !== 'string' || !/^[A-ZÑ.]{1,20}$/.test(x)) { mal('req[' + i + ']', 'el nombre de una función en mayúsculas'); return ''; } return x; });
      if (o.color !== undefined) { if (!/^#[0-9A-Fa-f]{6}$/.test(o.color)) mal('color', 'un color como "#A8DDB0"'); else r.color = o.color; } if (pinta) r.pinta = true; return r;
    },
    /* Un reto nuevo vale si su solución no da errores, usa los datos y no cambia de una vez a otra */
    async prueba(r) {
      if (/\b(HOY|AHORA|ALEATORIO|ALEATORIO\.ENTRE)\s*\(/i.test(r.solucion)) return 'solucion: no uses funciones que cambian solas (HOY, AHORA, ALEATORIO)'; const x = corrige(r, r.solucion); if (!x.ok) return 'solucion: no se puede calcular en la hoja. ' + x.msg; if (r.pinta) return '';
      const t = versiones(r).map(h => calcula(r, r.solucion, h)); if (t.some(f => f.some(esErr))) return 'solucion: da un error con alguno de los datos'; if (t.every(f => JSON.stringify(f) === JSON.stringify(t[0]))) return 'cambios: el resultado es siempre el mismo; cambia datos que lo hagan variar'; if (t.flat().every(v => igual(v, t[0][0]))) return 'cambios: todas las casillas dan lo mismo'; if (r.color && t.flat().some(v => typeof v !== 'boolean')) return 'color: la solución tiene que dar VERDADERO o FALSO'; return '';
    },
    monta(caja, r, v, cambio) {
      const tab = el('div', 'tabla hoja'), f = el('textarea', 'formula'); f.value = typeof v === 'string' ? v : '='; f.rows = 2; f.spellcheck = false; f.autocapitalize = 'off'; f.setAttribute('autocomplete', 'off'); f.oninput = cambio;
      f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); caja.parentElement.querySelector('button.prim').click(); } }; pintaTabla(tab, r);
      caja.append(tab, el('label', 'rotulo', r.color ? 'Regla para colorear ' + r.celda + (r.hasta ? ':' + r.hasta : '') + ' (se escribe como si fuera para ' + r.celda + ')' : 'Fórmula para ' + r.celda + (r.hasta ? ' (se arrastrará hasta ' + r.hasta + ')' : ''), f)); return { valor: () => f.value, muestra: x => pintaTabla(tab, r, x.vals) };
    },
    encargo: ['- "hoja": lista de filas (hasta 20 × 12); cada casilla, un número, un texto corto o "". Sin fórmulas. La casilla del alumno y las que se rellenan al arrastrar, vacías (salvo con "color").', '- "celda": casilla donde escribe la fórmula ("B4"). "hasta" (opcional): última casilla al arrastrarla ("B7" o "F7").', '- "solucion": la fórmula correcta, en español y con punto y coma: =SI(A2>5;"SÍ";"NO"). Con decimales, punto. El laboratorio calcula con ella el resultado que debe salir.', '- "cambios": de 1 a 6 objetos como {"A2": 9} con otros datos para comprobar que la fórmula no lleva nada escrito a mano. Incluye casos límite.', '- "req" (opcional): funciones obligatorias en mayúsculas, como ["BUSCARV"]. Úsalo poco: casi siempre hay varias formas correctas.', '- "color" (opcional): "#A8DDB0". Entonces la solución da VERDADERO en las casillas que se colorean, como en el formato condicional, y las casillas de "celda" a "hasta" sí llevan datos.', '- Funciones que existen: SUMA, PROMEDIO, MIN, MAX, CONTAR.SI, SUMAR.SI, CONTARA, SI, Y, O, NO, SI.ERROR, ABS, RESIDUO, REDONDEAR, EXTRAE, IZQUIERDA, DERECHA, LARGO, MAYUSC, CONCATENAR, HEX.A.DEC, BUSCARV, INDICE, COINCIDIR, SUMAPRODUCTO.', '- Di en el enunciado qué datos hay y qué textos exactos debe escribir la fórmula.']
  };
})();
