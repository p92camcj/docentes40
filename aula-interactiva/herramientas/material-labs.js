/**
 * material-labs.js — Saca de las páginas de los labs la teoría por apartados y el enunciado de cada reto, en texto limpio,
 * para el profesor particular (materialLab_, src/Tutor.gs). Lo usa desplegar.js, que lo deja en src/R_material.html.
 *
 *   node herramientas/material-labs.js [linux|vonneumann|binario|python]   # enseña el material (o solo los tamaños)
 *
 * Solo se copian los campos que se nombran aquí, los que el alumnado ve sin pedir ayuda: nunca pista, sol, comprobar, pr
 * (pruebas), casos ocultos, retos gemelos ni bancos de preguntas. De PISTAS1 se usa qué apartados repasar, no su texto.
 * Si un lab cambia de forma y algo no se encuentra, lanza un error: mejor no desplegar que un material a medias.
 *
 * Material: { <lab>: { teoria: [{ t (título), s (sesión), x (texto) }], retos: [{ t, s, x, teoria: [índices] }] } }
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const RECURSOS = path.join(__dirname, '..', '..', 'recursos');
const PAGINAS = {
  linux: 'linux-terminal/index.html',
  vonneumann: 'von-neumann/index.html',
  binario: 'binario-ascii/index.html',
  python: 'python-basico/apps-script/Index.html'
};

/**
 * Diapositivas de Python cuyo código de ejemplo es la solución de un reto, o casi (cambian los datos o falta un caso): su
 * explicación va en el material, el código no. Al añadir a Python una diapositiva o un reto, mira si toca apuntarlo aquí.
 * En Linux no hace falta lista: se quitan solas las órdenes de ejemplo que están en la pista 2 de un reto (ordenDeUnReto).
 */
const EJEMPLOS_QUE_RESUELVEN = {
  '¿Qué es un programa?': ['saludo'],
  'El editor: cómo escribir código aquí': ['saludo'],
  'Salida: print()': ['hola'],
  'Entrada: input()': ['saludo'],
  'Convertir tipos: int(), float(), str()': ['doble'],
  'Textos con variables: f-strings': ['saludo', 'doble'],
  'Condiciones compuestas: and, or, not': ['cine'],
  'Anatomía del for': ['tabla'],
  'Acumuladores y contadores': ['suma'],
  'Seguir un bucle a mano': ['suma'],
  'for con texto': ['vocales'],
  'for + input: pedir varios datos': ['media'],
  'for + if: decidir en cada vuelta': ['fizz'],
  'Recorrer un diccionario: items()': ['frecuencia']
};

function exigir(v, que) { if (v === null || v === undefined || v === '' || v === -1) throw new Error('Material de los labs: no encuentro ' + que); return v; }

/**
 * El valor de «const <nombre> = [...]» o «{...}» de una página, sin ejecutar el resto. Lo que llama a funciones de la página
 * (comprobar, pruebas) da un valor de relleno: aquí no se usa.
 */
function constante(html, nombre) {
  const m = exigir(new RegExp('^[ \\t]*const ' + nombre + ' = (?=[\\[{])', 'm').exec(html), 'const ' + nombre);
  const desde = m.index + m[0].length, cierre = /[\]}];[ \t]*\r?$/gm;
  cierre.lastIndex = desde;
  let guion = null;
  for (let c = cierre.exec(html); c && !guion; c = cierre.exec(html)) {
    try { guion = new vm.Script('with (pagina) { (' + html.slice(desde, c.index + 1) + ') }'); } catch (e) { if (e.name !== 'SyntaxError') throw e; }
  }
  exigir(guion, 'el final de const ' + nombre);
  const relleno = () => relleno;
  const ctx = vm.createContext({});
  const propias = new Set(vm.runInContext('Object.getOwnPropertyNames(globalThis)', ctx));
  ctx.pagina = new Proxy({}, { has: (o, k) => typeof k === 'string' && !propias.has(k), get: (o, k) => k === Symbol.unscopables ? undefined : relleno });
  return guion.runInContext(ctx);
}

const ENTIDADES = { nbsp: ' ', lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
/** Texto de un trozo de HTML de los labs: código entre acentos graves, listas con guion y celdas con «|». */
function deHtml(h) {
  return String(h).replace(/<!--[\s\S]*?-->/g, '').replace(/<(button|svg|script|style)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?code>/gi, '`').replace(/<li\b[^>]*>/gi, '\n- ').replace(/<\/t[dh]>\s*(?=<t[dh]\b)/gi, ' | ').replace(/<\/span>\s*<span/gi, '</span> <span')
    .replace(/<br\s*\/?>|<\/(p|div|li|ul|ol|h[1-6]|tr|table|thead|tbody|article)>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(?:#(\d+)|(\w+));/g, (t, n, nombre) => n ? String.fromCodePoint(Number(n)) : ENTIDADES[nombre] || t)
    .split('\n').map(l => l.replace(/[ \t\u00a0]+/g, ' ').trim()).filter(Boolean).join('\n');
}
/** Texto de Linux: las negritas (**…**) se quitan; las órdenes ya van entre acentos graves. */
function deRico(t) { return String(t).replace(/\*\*([^*]+)\*\*/g, '$1'); }
function bloque(titulo, lineas) { return lineas && lineas.length ? [titulo + '\n' + lineas.join('\n')] : []; }

/** Posiciones de esos títulos en la teoría; un título que no está es un error (la pista 1 llevaría a ningún sitio). */
function indices(teoria, titulos) {
  return titulos.map(t => exigir(teoria.findIndex(a => a.t === t), 'el apartado «' + t + '»'));
}
function seccion(html, abre) {
  const i = exigir(html.indexOf(abre), abre), j = exigir(html.indexOf('</section>', i), 'el final de ' + abre);
  return html.slice(i, j);
}

/** El reto de Linux cuya pista 2 lleva esa orden de ejemplo, si hay alguno. Las de una o dos palabras (ls, cd Documentos) no cuentan. */
function ordenDeUnReto(base, orden) {
  const igualar = t => ' ' + t.replace(/~\//g, '').replace(/\s+/g, ' ').trim() + ' ';
  return orden.trim().split(/\s+/).length > 2 ? base.find(r => igualar(r.pista).indexOf(igualar(orden)) >= 0) : undefined;
}

function linux(html) {
  const base = constante(html, 'RETOS_BASE'), pistas = constante(html, 'PISTAS1'), pares = l => (l || []).map(p => '- `' + p[0] + '`: ' + p[1]);
  const ejemplo = d => {
    const deReto = new Set(), quedan = (d.ej || []).filter(o => { const r = ordenDeUnReto(base, o); if (r) deReto.add('«' + r.titulo + '»'); return !r; });
    return bloque('Ejemplo:', quedan.map(o => '$ ' + o)).concat(deReto.size ? ['(En el lab hay más ejemplos. No se copian aquí porque son casi la solución de ' + Array.from(deReto).join(' y ') + '.)'] : []);
  };
  const teoria = constante(html, 'TEORIA').map(d => ({ t: d.t, s: d.s, x: (d.p || []).map(deRico).concat(bloque('Partes:', pares(d.sx)), bloque('Opciones y usos:', pares(d.op)),
    d.ojo ? ['Ojo: ' + d.ojo] : [], ejemplo(d)).join('\n') }));
  return { teoria, retos: base.map((r, i) => ({ t: r.titulo, s: r.s, x: r.texto.map(deRico).join('\n'), teoria: indices(teoria, exigir(pistas[i], 'la pista 1 de «' + r.titulo + '»')[1]) })) };
}

function python(html) {
  const base = constante(html, 'RETOS_BASE'), pistas = constante(html, 'PISTAS1'), diapos = constante(html, 'TEORIA');
  const titulo = id => '«' + exigir(base.find(r => r.id === id), 'el reto ' + id).t + '»';
  indices(diapos, Object.keys(EJEMPLOS_QUE_RESUELVEN));
  const ejemplo = d => EJEMPLOS_QUE_RESUELVEN[d.t] ? ['(El código de ejemplo de este apartado está en el lab. No se copia aquí porque es, o casi, la solución de ' + EJEMPLOS_QUE_RESUELVEN[d.t].map(titulo).join(' y ') + '.)']
    : bloque('Ejemplo:', d.cod.split('\n')).concat(bloque('Línea a línea:', d.l.map((l, i) => (i + 1) + '. ' + l)));
  const teoria = diapos.map(d => ({ t: d.t, s: d.s, x: d.p.map(deHtml).concat(ejemplo(d)).join('\n') }));
  return { teoria, retos: base.map(r => ({ t: r.t, s: r.s, x: [deHtml(r.e)].concat(bloque('Así se ve al ejecutarlo:', [deHtml(r.ej)]), bloque('Código con el que empieza:', [r.ini.trimEnd()])).join('\n'),
    teoria: indices(teoria, exigir(pistas[r.id], 'la pista 1 de «' + r.t + '»')[1]) })) };
}

function vonneumann(html) {
  /* La tabla de códigos la rellena la página al abrirse */
  const hueco = '<tbody id="tabla-codigos-teoria"></tbody>', tarjetas = seccion(html, '<section class="vista" id="v-teoria">');
  exigir(tarjetas.indexOf(hueco), hueco);
  const filas = constante(html, 'OPS').map(o => '<tr>' + [o.cod, o.sim, o.nombre].map(c => '<td>' + c + '</td>').join('') + '</tr>').join('');
  const teoria = tarjetas.replace(hueco, () => filas).replace(/<p class="creditos">[\s\S]*?<\/p>/, '').split('<div class="tarjeta">').slice(1).map(h => {
    const m = exigir(/<h2>([\s\S]*?)<\/h2>/.exec(h), 'el título de una tarjeta de von Neumann');
    return { t: deHtml(m[1]), s: 1, x: deHtml(h.replace(m[0], '')) };
  });
  const pistas = constante(html, 'PISTAS1');
  return { teoria, retos: constante(html, 'RETOS').map((r, i) => {
    /* Lo mismo que enseña datosTexto en el lab: solo los datos del primer caso */
    const celdas = Object.keys(r.datos).map(d => '@' + d + ' ' + r.datos[d][1] + ' ' + r.casos[0][r.datos[d][0]] + ' (' + r.datos[d][0] + ')').concat(Object.keys(r.res).map(d => '@' + d + ' Resultado'));
    return { t: r.titulo, s: 1, x: [r.texto].concat(bloque('Lo que ya hay en la memoria (' + (1 << r.bd) + ' celdas):', celdas)).join('\n'), teoria: indices(teoria, exigir(pistas[i], 'la pista 1 de «' + r.titulo + '»')[1]) };
  }) };
}

function binario(html) {
  const teoria = seccion(html, '<section id="mod-teoria"').split('<article ').slice(1).map(h => {
    const m = exigir(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(h), 'el título de una diapositiva de binario');
    const resto = h.slice(h.indexOf('>') + 1).split('</article>')[0].replace(m[0], '').replace(/<span class="slide-badge">[\s\S]*?<\/span>/, '')
      .replace(/<div class="result-label">[^<]*<\/div>\s*<div[^>]*>[^<]*<\/div>/g, '');
    return { t: deHtml(m[1]), s: 1, x: deHtml(resto) };
  });
  /* Sus retos son niveles con ejercicios al azar: el enunciado es el de cada tipo de ejercicio, con lo que toca en el nivel */
  const frase = (inicio, dato) => deHtml(exigir(new RegExp('`(' + inicio + '[^`]*)`').exec(html), 'el enunciado «' + inicio + '…»')[1].replace(/\$\{[^}]*\}/g, dato));
  const bits = constante(html, 'BITS_NIVEL'), letras = constante(html, 'NIVELES_C'), medallas = constante(html, 'MEDALLAS');
  const seguidos = exigir(/const ACIERTOS_PELDANO = (\d+);/.exec(html), 'ACIERTOS_PELDANO')[1];
  const apartados = ['De binario a decimal', 'De decimal a binario', 'El código ASCII'].map(t => exigir(teoria.findIndex(a => a.t.indexOf(t) >= 0), 'el apartado «' + t + '»'));
  return { teoria, retos: bits.slice(1).map((b, i) => {
    const n = i + 1, medalla = medallas.find(m => m.nivel === n), palabra = /^Palabras de (\d+)$/.exec(letras[n]);
    return { t: 'Nivel ' + n + (medalla ? ' (' + medalla.nombre + ')' : ' de la escalera'), s: 1, teoria: apartados,
      x: ['Se supera con ' + seguidos + ' aciertos seguidos de cada tipo de ejercicio (A, B y C), con datos al azar:', '- A: ' + frase('Calcula el valor', b), '- B: ' + frase('Llena los cajones', 'que salga') + ' (' + b + ' bits)',
        '- C: ' + (palabra ? frase('Descifra la', palabra[1]) : frase('¿Qué <strong>carácter', '') + ' (' + letras[n] + ')')].join('\n') };
  }) };
}

const LECTORES = { linux, vonneumann, binario, python };

/** paginas: { <lab>: html }; sin ellas, las de recursos/. */
function construirMaterial(paginas) {
  const o = {};
  Object.keys(LECTORES).forEach(lab => {
    const m = LECTORES[lab](paginas ? paginas[lab] : fs.readFileSync(path.join(RECURSOS, PAGINAS[lab]), 'utf8'));
    exigir(m.teoria.length || null, 'la teoría de ' + lab);
    exigir(m.retos.length || null, 'los retos de ' + lab);
    m.teoria.concat(m.retos).forEach(a => { exigir(a.t, 'un título de ' + lab); exigir(a.x, 'el texto de «' + a.t + '» (' + lab + ')'); });
    o[lab] = m;
  });
  return o;
}
/** Contenido de src/R_material.html: JSON sin «<» ni «&», para que nada lo tome por HTML. */
function archivoMaterial(material) {
  return JSON.stringify(material).replace(/[<>&\u2028\u2029]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

module.exports = { construirMaterial, archivoMaterial, constante, PAGINAS, RECURSOS, EJEMPLOS_QUE_RESUELVEN };

if (require.main === module) {
  const m = construirMaterial(), lab = process.argv[2];
  if (lab) m[lab].teoria.concat(m[lab].retos).forEach(a => console.log('## ' + a.t + '\n' + a.x + '\n'));
  else Object.keys(m).forEach(k => console.log(k + ': ' + m[k].teoria.length + ' apartados, ' + m[k].teoria.reduce((n, a) => n + a.x.length, 0) + ' caracteres (sesiones: ' +
    [1, 2, 3].map(s => m[k].teoria.filter(a => a.s === s).reduce((n, a) => n + a.x.length, 0)).join(', ') + '); ' + m[k].retos.length + ' retos, ' + m[k].retos.reduce((n, a) => n + a.x.length, 0)));
}
