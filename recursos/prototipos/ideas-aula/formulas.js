/* Fórmulas de hoja de cálculo, resueltas de dentro afuera */
function analizarFormula(t) {
  const tk = [], re = /\s*(?:("(?:[^"]|"")*")|(\d+(?:,\d+)?)|(\$?[A-Z]+\$?\d+(?::\$?[A-Z]+\$?\d+)?)(?![\w(.])|([A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9.]*)|(<>|<=|>=|[-+*\/&=<>();^]))/iy; let m, i = 0;
  t = t.trim().replace(/^=/, ''); re.lastIndex = 0;
  while (re.lastIndex < t.length) { i = re.lastIndex; if (!t.slice(i).trim()) break; m = re.exec(t); if (!m) throw new Error('No entiendo «' + t.slice(i, i + 10) + '». Recuerda: los datos se separan con punto y coma y los decimales llevan coma.'); tk.push(m[1] !== undefined ? { v: m[1].slice(1, -1).replace(/""/g, '"') } : m[2] ? { v: Number(m[2].replace(',', '.')) } : m[3] ? (m[3].includes(':') ? { rango: m[3].replace(/\$/g, '').toUpperCase(), s: m[3].toUpperCase() } : { ref: m[3].replace(/\$/g, '').toUpperCase(), s: m[3].toUpperCase() }) : m[4] ? { n: m[4].toUpperCase() } : { o: m[5] }); }
  let p = 0; const es = o => tk[p] && tk[p].o === o, pide = o => { if (!es(o)) throw new Error('Falta «' + o + '»'); p++; };
  const nivel = (ops, sig) => () => { let a = sig(); while (tk[p] && ops.includes(tk[p].o)) { const o = tk[p++].o; a = { op: o, a, b: sig() }; } return a; };
  const unidad = () => { const x = tk[p++]; if (!x) throw new Error('La fórmula está sin terminar'); if (x.o === '-') return { op: '-', a: { v: 0, oculto: true }, b: unidad() }; if (x.o === '(') { const e = expr(); pide(')'); return { par: e }; } if (x.n === 'VERDADERO' || x.n === 'FALSO') return { v: x.n === 'VERDADERO' }; if (x.n) { if (!es('(')) throw new Error('¿Qué es ' + x.n + '? Si es un texto, va entre comillas'); p++; const args = []; if (!es(')')) do args.push(expr()); while (es(';') && ++p); pide(')'); if (!FUNCIONES[x.n] && x.n !== 'SI') throw new Error('La función ' + x.n + ' no está en este prototipo'); return { fn: x.n, args }; } if (x.o) throw new Error('No esperaba «' + x.o + '»'); return x; };
  const expr = nivel(['=', '<>', '<', '>', '<=', '>='], nivel(['&'], nivel(['+', '-'], nivel(['*', '/'], nivel(['^'], unidad)))));
  const r = expr(); if (p < tk.length) throw new Error('Sobra algo al final de la fórmula'); return r;
}
const num = x => { if (x === '' || x === true || x === false) return Number(x); const n = typeof x === 'number' ? x : Number(String(x).replace(',', '.')); if (isNaN(n)) throw new Error('«' + x + '» no es un número'); return n; };
const nums = l => l.flat().filter(x => typeof x === 'number');
const cumple = (v, c) => { const m = /^(<>|<=|>=|<|>|=)?(.*)$/.exec(String(c)), b = m[2] !== '' && !isNaN(m[2].replace(',', '.')) ? Number(m[2].replace(',', '.')) : m[2].toLowerCase(); return compara(m[1] || '=', typeof v === 'string' ? v.toLowerCase() : v, b); };
const compara = (o, a, b) => { if (o === '=') return a === b; if (o === '<>') return a !== b; if (typeof a !== typeof b) return false; return o === '<' ? a < b : o === '>' ? a > b : o === '<=' ? a <= b : a >= b; };
const FUNCIONES = {
  Y: a => a.flat().every(Boolean), O: a => a.flat().some(Boolean), NO: a => !a[0], SUMA: a => nums(a).reduce((x, y) => x + y, 0), PROMEDIO: a => { const n = nums(a); if (!n.length) throw new Error('No hay números para la media'); return nums(a).reduce((x, y) => x + y, 0) / n.length; },
  MAX: a => Math.max(...nums(a)), MIN: a => Math.min(...nums(a)), CONTAR: a => nums(a).length, 'CONTAR.SI': a => a[0].filter(v => cumple(v, a[1])).length, REDONDEAR: a => { const k = 10 ** num(a[1] || 0); return Math.round(num(a[0]) * k) / k; }, LARGO: a => textoCelda(a[0]).length,
  IZQUIERDA: a => textoCelda(a[0]).slice(0, a[1] === undefined ? 1 : a[1]), DERECHA: a => textoCelda(a[0]).slice(-(a[1] === undefined ? 1 : a[1])), EXTRAE: a => textoCelda(a[0]).substr(a[1] - 1, a[2]), MAYUSC: a => textoCelda(a[0]).toUpperCase(), 'HEX.A.DEC': a => parseInt(textoCelda(a[0]), 16)
};
const textoCelda = v => v === true ? 'VERDADERO' : v === false ? 'FALSO' : typeof v === 'number' ? String(Math.round(v * 1e10) / 1e10).replace('.', ',') : String(v), literal = v => typeof v === 'string' ? '"' + v + '"' : textoCelda(v);
const celdasDe = r => { const m = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(r), l = []; for (let f = +m[2]; f <= +m[4]; f++) for (let c = m[1].charCodeAt(0); c <= m[3].charCodeAt(0); c++) l.push(String.fromCharCode(c) + f); return l; };
/* Siguiente trozo que se puede calcular. SI mira solo la condición: la rama que no toca no se calcula */
function siguienteTrozo(n) {
  if ('v' in n || n.rango) return null; if (n.ref) return n; if (n.par) return siguienteTrozo(n.par) || n; if (n.op) return siguienteTrozo(n.a) || siguienteTrozo(n.b) || n;
  if (n.fn === 'SI') return siguienteTrozo(n.args[0]) || n; for (const a of n.args) { const s = siguienteTrozo(a); if (s) return s; } return n;
}
function calcularTrozo(n, celda) {
  if (n.ref) { const v = celda(n.ref); return [{ v }, 'Mira la celda ' + n.ref + ': ' + (v === '' ? 'está vacía' : 'tiene ' + literal(v)) + '.']; }
  if (n.par) return [n.par, 'Quita el paréntesis, que ya está calculado.'];
  if (n.op) { const a = n.a.v, b = n.b.v; let v; if (['=', '<>', '<', '>', '<=', '>='].includes(n.op)) { v = compara(n.op, a, b); return [{ v }, '¿' + literal(a) + ' ' + n.op + ' ' + literal(b) + '? ' + (v ? 'Sí: VERDADERO.' : 'No: FALSO.')]; } if (n.op === '&') v = textoCelda(a) + textoCelda(b); else { const x = num(a), y = num(b); if (n.op === '/' && !y) throw new Error('#¡DIV/0!: no se puede dividir entre cero'); v = n.op === '+' ? x + y : n.op === '-' ? x - y : n.op === '*' ? x * y : n.op === '/' ? x / y : x ** y; } return [{ v }, (n.op === '&' ? 'Une los textos: ' : 'Calcula: ') + literal(v) + '.']; }
  if (n.fn === 'SI') { const c = n.args[0].v, r = c ? n.args[1] : n.args[2] || { v: false }; if (!n.args[1]) throw new Error('A SI le faltan datos: condición; si se cumple; si no'); return [r, 'La condición es ' + (c ? 'VERDADERO: se queda con lo primero.' : 'FALSO: se queda con lo segundo.')]; }
  const v = FUNCIONES[n.fn](n.args.map(a => a.rango ? celdasDe(a.rango).map(celda) : a.v)); return [{ v }, n.fn + ' da ' + literal(v) + '.' + (n.fn === 'Y' ? (v ? ' Se cumplen todas.' : ' Falla al menos una.') : n.fn === 'O' ? (v ? ' Se cumple al menos una.' : ' No se cumple ninguna.') : '')];
}
function escribirFormula(n, marca, sal) { const trozo = () => { if ('v' in n) return sal.push(n.oculto ? '' : literal(n.v)); if (n.ref || n.rango) return sal.push(n.s); if (n.par) { sal.push('('); escribirFormula(n.par, marca, sal); return sal.push(')'); } if (n.op) { escribirFormula(n.a, marca, sal); sal.push(n.op); return escribirFormula(n.b, marca, sal); } sal.push(n.fn + '('); n.args.forEach((a, i) => { if (i) sal.push('; '); escribirFormula(a, marca, sal); }); sal.push(')'); }; if (n === marca) sal.push({ abre: 1 }); trozo(); if (n === marca) sal.push({ cierra: 1 }); return sal; }
const cambiarNodo = (n, de, a) => n === de ? a : n.par ? { par: cambiarNodo(n.par, de, a) } : n.op ? { op: n.op, a: cambiarNodo(n.a, de, a), b: cambiarNodo(n.b, de, a) } : n.fn ? { fn: n.fn, args: n.args.map(x => cambiarNodo(x, de, a)) } : n;
function pasosFormula(t, celda) {
  let n = analizarFormula(t); const P = [];
  for (let i = 0; i < 80; i++) { const s = siguienteTrozo(n), usa = s ? s.ref ? [s.ref] : s.fn ? s.args.filter(a => a.rango).flatMap(a => celdasDe(a.rango)) : [] : []; if (!s) { P.push({ f: escribirFormula(n, null, []), d: 'Resultado: ' + textoCelda(n.v) + '.', usa, r: n.v }); return P; } try { const [x, d] = calcularTrozo(s, celda); P.push({ f: escribirFormula(n, s, []), d, usa }); n = cambiarNodo(n, s, x); } catch (e) { P.push({ f: escribirFormula(n, s, []), d: e.message, usa, mal: true }); return P; } }
  return P;
}
const EJEMPLOS_HOJA = [['Aprobar', '=SI(Y(B2>=5;C2>=5);"Apto";"No apto")'], ['Nota con letra', '=SI(B2>=9;"Sobresaliente";SI(B2>=7;"Notable";SI(B2>=5;"Aprobado";"Suspenso")))'], ['Media', '=REDONDEAR(B2*0,6+C2*0,4;1)'], ['Contar', '=CONTAR.SI(B2:B4;">=5")&" de "&CONTAR(B2:B4)&" aprueban"'], ['Color a número', '=HEX.A.DEC(EXTRAE(D2;2;2))']];
function vistaFormulas(v) {
  const H = [['Alumno', 'Teoría', 'Práctica', 'Color'], ['Lira', '8', '4', '#FF8000'], ['Orión', '5,5', '7', '#00A0C0'], ['Vega', '9', '9,5', '#2040FF']], celdas = {}, hoja = h('table', { class: 'hoja' }), visor = h('div'), f = h('input', { type: 'text', style: 'width:100%', 'aria-label': 'Fórmula', autocapitalize: 'none', autocomplete: 'off', spellcheck: 'false' });
  hoja.append(h('tr', {}, ['', 'A', 'B', 'C', 'D'].map(x => h('th', {}, x))));
  H.forEach((fila, i) => hoja.append(h('tr', {}, h('th', {}, i + 1), fila.map((t, j) => { const k = 'ABCD'[j] + (i + 1); const e = celdas[k] = h('input', { type: 'text', value: t, 'aria-label': 'Celda ' + k, on: { change: calcular } }); return h('td', {}, e); }))));
  const celda = k => { const e = celdas[k]; if (!e) return ''; const t = e.value.trim(); return /^-?\d+(,\d+)?$/.test(t) ? Number(t.replace(',', '.')) : t; };
  function calcular() {
    PARAR.forEach(x => x()); PARAR = []; let P; try { P = pasosFormula(f.value, celda); } catch (e) { return poner(visor, h('p', { class: 'mal' }, e.message)); }
    const ver = h('div', { class: 'formula' }), dice = h('div', { class: 'dice', 'aria-live': 'polite' });
    const R = reproductor(P.length, i => { const p = P[i]; let m = null; ver.replaceChildren('='); p.f.forEach(x => { if (x.abre) { m = h('mark'); ver.append(m); } else if (x.cierra) m = null; else (m || ver).append(x); }); poner(dice, h('span', { class: p.mal ? 'mal' : i === P.length - 1 ? 'bien' : null }, p.d)); Object.entries(celdas).forEach(([k, e]) => e.parentNode.classList.toggle('mira', p.usa.includes(k))); });
    poner(visor, ver, R.el, dice); R.ir(0);
  }
  const chips = h('div', { class: 'chips' }, EJEMPLOS_HOJA.map(e => boton(e[0], ev => { f.value = e[1]; calcular(); [...chips.children].forEach(b => b.setAttribute('aria-pressed', b === ev.currentTarget)); }, '', { 'aria-pressed': 'false' })));
  poner(v, h('h1', {}, 'Una fórmula por partes'), h('p', { class: 'suave' }, 'Lo marcado es lo que se calcula ahora. Cambia las celdas o la fórmula y pulsa «Ver».'), idea('formulas'), chips, h('div', { class: 'dos' }, h('section', { class: 'tarjeta' }, h('div', { class: 'tabla' }, hoja), h('form', { on: { submit: e => { e.preventDefault(); calcular(); } } }, h('label', { class: 'rotulo' }, 'Fórmula', f), h('button', { class: 'prim' }, 'Ver')), h('p', { class: 'suave peq' }, 'Funciones del prototipo: SI, ' + Object.keys(FUNCIONES).join(', ') + '.')), h('section', { class: 'tarjeta' }, visor)));
  chips.firstChild.click();
}
