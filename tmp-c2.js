const S = 'aula-interactiva/src/';
const LAB = [
  [`    Object.keys(hechos).filter(id => !e.hechos[id]).forEach(`, `    /* Los de retos propios los sube cargarPropios, solo si le siguen saliendo */
    Object.keys(hechos).filter(id => !e.hechos[id] && !/^RP-/.test(id)).forEach(`],
  [`function notaSesion(s) { const rs = RETOS.filter(r => r.s === s); return`, `/* Los retos que cuentan en la nota de una sesión: los del lab y los propuestos evaluables que le cuentan */
function retosNota(s) { return RETOS.filter(r => r.s === s).concat(PROPIOS.filter(r => r.s === s && r.nota === 'cuenta')); }
function notaSesion(s) { const rs = retosNota(s); return`],
  [`   …» y los de práctica del alumno, en «🧩 Mis retos». Ninguno cuenta en la nota ni en las medallas (RETOS no cambia):
   lo hecho, el código y las pistas van en su propia clave del navegador (y con ella, en la copia del aula). Las pruebas`,
   `   …» y los de práctica del alumno, en «🧩 Mis retos». El código va en su propia clave del navegador (y con ella, en la
   copia del aula). Lo superado en los aprobados se guarda además en la cuenta, como los del lab. En la nota de su sesión
   cuentan los que el aula da con nota «cuenta»; «practica» es evaluable, pero ya había terminado la sesión o entregado su
   tarea cuando se aprobó (su nota no cambia). Las medallas y el «n / 26» son solo de los retos del lab. Las pruebas`],
  [`propuesto: String(x.propuesto || ''),
    t: r.titulo`, `propuesto: String(x.propuesto || ''),
    nota: x.tipo === 'sesion' && (x.nota === 'cuenta' || x.nota === 'practica') ? x.nota : 'no',
    t: r.titulo`],
  [`    guardarPropios();
    $('tab-propios')`, `    guardarPropios();
    /* Lo superado en los aprobados: lo del aula vale aquí, y lo que se hizo sin que llegara al aula se sube */
    lista.forEach(x => {
      if (!x || x.tipo !== 'sesion' || !PROPIOS.some(r => r.id === x.reto_id)) return;
      if (x.hecho) hechos[x.reto_id] = x.hecho;
      else if (hechos[x.reto_id] || (propios[x.reto_id] && propios[x.reto_id].h)) { hechos[x.reto_id] = hechos[x.reto_id] || propios[x.reto_id].h; subirReto(x.reto_id, ''); }
    });
    guardar('hechos', hechos);
    $('tab-propios')`],
  [`return r.propio ? !!(propios[r.id] && propios[r.id].h) : !!hechos[r.id]; }`, `return !!hechos[r.id] || !!(r.propio && propios[r.id] && propios[r.id].h); }`],
  [`(prop.length ? ' · y ' + prop.length + (prop.length === 1 ? ' reto propuesto, que aún no cuenta' : ' retos propuestos, que aún no cuentan') + ' para la nota' : '');`,
   `resumenPropuestos(prop.filter(r => r.nota === 'cuenta'), true) + resumenPropuestos(prop.filter(r => r.nota !== 'cuenta'), false);`],
  [`function pintarRetos(s) {`, `function resumenPropuestos(l, cuentan) {
  if (!l.length) return '';
  const uno = l.length === 1;
  return ' · 🧩 ' + l.filter(estaHecho).length + ' de ' + l.length + (uno ? ' reto propuesto, que ' : ' retos propuestos, que ') + (cuentan ? (uno ? 'cuenta' : 'cuentan') : (uno ? 'no cuenta' : 'no cuentan')) + ' para la nota';
}
function pintarRetos(s) {`],
  [`' · Propuesto por ' + r.propuesto : '');`, `' · Propuesto por ' + r.propuesto + (r.nota === 'cuenta' ? '' : ' · para practicar') : '');`],
  [`'Propuesto por ' + r.propuesto + ' · aún no cuenta para la nota' :`, `'Propuesto por ' + r.propuesto + { cuenta: ' · cuenta para la nota de esta sesión, como un reto más',
      practica: ' · para practicar: cuando se aprobó ya habías terminado esta sesión o entregado su tarea, así que tu nota no cambia', no: ' · para practicar: no cuenta para la nota' }[r.nota] :`],
  [`  /* Retos propios: la pista no resta ni va al servidor; solo se recuerda cuál se abrió */
  if (PROPIOS.some(r => r.id === id)) {`, `  /* Retos propios que no cuentan: la pista no resta ni va al servidor; solo se recuerda cuál se abrió */
  if (PROPIOS.some(r => r.id === id && r.nota !== 'cuenta')) {`],
  [`  c.textContent = '';
  if (r.propio) { pintarPistasPropio(r, c); return; }
  const p1 = PISTAS1[r.id] || ['Repasa la teoría de esta sesión.', []];
  const a = document.createElement('p'); const b1 = document.createElement('b'); b1.textContent = '💡 Pista 1 (no resta): '; a.append(b1, p1[0]); c.appendChild(a);
  if (p1[1].length) {`, `  c.textContent = '';
  if (r.propio && r.nota !== 'cuenta') { pintarPistasPropio(r, c); return; }
  const p1 = r.propio ? ['', []] : PISTAS1[r.id] || ['Repasa la teoría de esta sesión.', []];
  if (r.propio) pintarPista1Propio(r, c);
  else { const a = document.createElement('p'); const b1 = document.createElement('b'); b1.textContent = '💡 Pista 1 (no resta): '; a.append(b1, p1[0]); c.appendChild(a); }
  if (p1[1].length) {`],
  [`b2.textContent = '🔑 Pista 2: '; p.append(b2, r.pista); d2.appendChild(p);`, `b2.textContent = '🔑 Pista 2: '; p.append(b2, r.propio ? '' : r.pista); d2.appendChild(p); if (r.propio) d2.appendChild(mdReto(r.pista));`],
  [`/* Retos propios: pista 1 = sus errores típicos; pista 2 = su pista. Ninguna resta (no cuentan para la nota) */
function pintarPistasPropio(r, c) {`, `/* Retos propios: pista 1 = sus errores típicos; pista 2 = su pista (solo resta en los que cuentan para la nota) */
function pintarPista1Propio(r, c) {`],
  [`    c.appendChild(ul);
  }
  const d2`, `    c.appendChild(ul);
  }
}
function pintarPistasPropio(r, c) {
  pintarPista1Propio(r, c);
  const d2`],
  [`      /* Reto propio: superado solo aquí (en su clave del navegador); no cambia la nota ni las medallas */
`, `      /* Reto propio: en su clave del navegador y, si está aprobado, también en la cuenta (el aula sabe si le cuenta) */
`],
  [`c: cod.slice(0, MAX_CODIGO_PROPIO), t: ahora }); guardarPropios();
`, `c: cod.slice(0, MAX_CODIGO_PROPIO), t: ahora }); guardarPropios();
      if (r.tipo === 'sesion') { hechos[r.id] = hechos[r.id] || ahora; guardar('hechos', hechos); subirReto(r.id, ''); }
`],
  [`(r.tipo === 'sesion' ? 'Es un reto propuesto: aún no cuenta para la nota.' : 'Es un reto de práctica: no cuenta para la nota.'));`,
   `(r.nota === 'cuenta' ? 'Es un reto propuesto y cuenta para la nota de esta sesión.' + (pistas[r.id] && pistas[r.id].pen && costePista(r.id) > 0 ? ' (Con la pista 2, este reto vale ' + valorConPista(r.id) + '.)' : '')
        : r.tipo === 'sesion' ? 'Es un reto propuesto para practicar: no cambia tu nota.' : 'Es un reto de práctica: no cuenta para la nota.'));`],
  [`    const rs = RETOS.filter(r => r.s === ses), d = document`, `    const rs = retosNota(ses), d = document`],
  [`  const conPista = RETOS.filter(r => hechos`, `  const conPista = [].concat(...SESIONES.map(retosNota)).filter(r => hechos`],
  [`SESIONES.map(x => RETOS.filter(r => r.s === x).length)`, `SESIONES.map(x => retosNota(x).length)`],
  [`  RETOS.forEach((r, i) => { const tr = tb.insertRow(); tr.insertCell().textContent = (i + 1) + '. ' + r.t;`,
   `  RETOS.concat(PROPIOS.filter(r => r.nota === 'cuenta')).forEach(r => { const tr = tb.insertRow(); tr.insertCell().textContent = r.propio ? '🧩 ' + r.t + ' (sesión ' + r.s + ')' : (RETOS.indexOf(r) + 1) + '. ' + r.t;`]
];
module.exports = [
['recursos/python-basico/index.html', LAB],
['recursos/python-basico/apps-script/Index.html', LAB],
[S + 'Interfaz.html', [
  [`c.retos ? r.retos + ' de ' + c.retos : '', r.nota ?`, `c.retos ? r.retos + ' de ' + c.retos : '', r.propuestos ? '🧩 ' + r.propuestos.hechos + ' de ' + r.propuestos.total + (r.propuestos.total === 1 ? ' propuesto' : ' propuestos') : '', r.nota ?`],
  [`    T.lab_abierto ? null : el('p'`, `    T.propuestos && T.propuestos.length ? el('p', { clase: 'suave', texto: '🧩 Los retos propuestos evaluables no van en la tarea: cuentan en la nota de su sesión del lab (' + T.propuestos.map(function (x) { return '«' + x.titulo + '», sesión ' + x.sesion; }).join('; ') + ').' }) : null,
    T.lab_abierto ? null : el('p'`],
  [`que perderá lo que haya hecho en él. Vuelve a ser`, `que perderá lo que haya hecho en él' + (x.evaluable ? ', y dejará de contar en su nota' : '') + '. Vuelve a ser`]
]]
];
