/**
 * DefensasEscrito.gs — Cuestionario escrito de teoría de la defensa (sin apuntes).
 *
 * Cuando la cita pasa a «retos_hechos» (ha superado o entregado todos sus retos, DefensasEnCurso.gs), el alumno ve en su
 * tarjeta de la defensa ESCRITO_N preguntas escritas cortas del banco de sus retos (BancoPreguntas*.gs, lista «escrita»):
 *   - repartidas entre sus retos (una de cada reto por vuelta, mientras quede alguno con preguntas);
 *   - distintas de las de sus compañeros de la misma defensa hasta agotar el banco (primero las que menos han salido en
 *     DEF_ESCRITO; los empates, con la mezcla fija de defensa + alumno + pregunta, como las orales);
 *   - nunca una de sus propias preguntas orales (mismo texto).
 * Se eligen una sola vez (la primera vez que el aula pide su defensa con los retos terminados) y se guardan en DEF_ESCRITO.
 * Responde y envía una sola vez (aulaEscritoEnviar): después queda bloqueado. Mientras no lo envía, cada vez que sale de
 * la pestaña (la oculta o la ventana pierde el foco) el aula lo anota (aulaEscritoSalida → DEF_ESCRITO.salidas).
 * Corrección fuera del aula (docente): exportarEscritosSinCorregir da un JSON con los enviados sin propuesta ni nota
 * validada, cada uno con un código anónimo (DEF_ESCRITO.codigo), sin seudónimo, nombre, grupo ni defensa; con las
 * preguntas, las respuestas, la respuesta de referencia y los criterios del banco. importarCorreccionesEscrito guarda en
 * DEF_ESCRITO.propuesta los puntos y el motivo de cada pregunta y la nota propuesta. La nota validada va aparte.
 * Validar (docente, «Defensas de hoy» → «Escritos por validar»): escritosPorValidar da cada escrito enviado con sus
 * preguntas, respuestas, la propuesta con su motivo y las salidas; validarEscrito guarda la nota que pone el docente en
 * DEF_ESCRITO.nota_validada. Solo cuenta la nota validada (notaEscritoValidada_); la propuesta nunca cuenta.
 */
var ESCRITO_N = 3;
var ESCRITO_RESPUESTA_MAX = 1500;

/** Preguntas escritas del banco del reto i de un lab ([] si el lab no tiene banco o el reto va «sin pregunta»). */
function escritasBanco_(lab, i) {
  var b = bancoPreguntasReto_(lab, i);
  return b && Array.isArray(b.escrita) ? b.escrita : [];
}

/** Cuántas veces ha salido cada pregunta escrita en los cuestionarios de los demás alumnos de la defensa. */
function usosEscritoDefensa_(defId, aluId) {
  var usos = {};
  leer_('DEF_ESCRITO').forEach(function (f) {
    if (f.def_id !== defId || f.alu_id === aluId) return;
    json_(f.preguntas, []).forEach(function (q) { if (q && q.pregunta) usos[q.pregunta] = (usos[q.pregunta] || 0) + 1; });
  });
  return usos;
}

/**
 * Elige las preguntas del cuestionario de un alumno. retos: los de su defensa (retosDefensaAlumno_); orales: sus textos
 * de preguntas orales; usos: { texto: veces } en los demás. Devuelve [{ reto, n, pregunta, apartado }] (n = posición en
 * la lista «escrita» del banco, para corregir), como mucho ESCRITO_N.
 */
function elegirEscrito_(defId, aluId, retos, orales, usos) {
  var veces = function (q) { return usos[q.pregunta] || 0; };
  var colas = retos.map(function (t) {
    return escritasBanco_(t.lab, t.i).map(function (q, n) {
      return { reto: t.reto, n: n, pregunta: q.pregunta, apartado: q.apartado || '', azar: mezclaFija_(defId + '|' + aluId + '|' + t.reto + '|e' + n) };
    }).filter(function (q) { return orales.indexOf(q.pregunta) < 0; })
      .sort(function (a, b) { return veces(a) - veces(b) || a.azar - b.azar; });
  }).filter(function (c) { return c.length; });
  var elegidas = [], textos = [];
  /* Por vueltas: en cada una, la siguiente de cada reto, primero las que menos han salido */
  for (var vuelta = 0; elegidas.length < ESCRITO_N && colas.some(function (c) { return c.length > vuelta; }); vuelta++) {
    colas.filter(function (c) { return c.length > vuelta; }).map(function (c) { return c[vuelta]; })
      .sort(function (a, b) { return veces(a) - veces(b) || a.azar - b.azar; })
      .forEach(function (q) {
        if (elegidas.length >= ESCRITO_N || textos.indexOf(q.pregunta) >= 0) return;
        textos.push(q.pregunta);
        elegidas.push({ reto: q.reto, n: q.n, pregunta: q.pregunta, apartado: q.apartado });
      });
  }
  return elegidas;
}

/**
 * Cuestionario del alumno en su defensa en curso (x de defensaEnCurso_). Con la cita en «retos_hechos» y sin cuestionario,
 * lo crea (una vez). Devuelve la fila de DEF_ESCRITO o null (sin retos terminados o sin preguntas en el banco).
 */
function escritoDefensa_(x) {
  var clave = { def_id: x.d.def_id, alu_id: x.alu_id };
  var fila = buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave);
  if (fila || x.cita.estado !== 'retos_hechos') return fila;
  var r = retosDefensaAlumno_(x.d, x.alu_id);
  var orales = r.preguntas.concat(r.retos.reduce(function (l, t) { return l.concat(t.preguntas); }, []));
  var preguntas = elegirEscrito_(x.d.def_id, x.alu_id, r.retos, orales, usosEscritoDefensa_(x.d.def_id, x.alu_id));
  if (!preguntas.length) return null;
  return conBloqueo_(function () {
    /* Otra petición suya puede haberlo creado mientras tanto: se queda el primero */
    var ya = buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave);
    if (ya) return ya;
    guardarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], { def_id: x.d.def_id, alu_id: x.alu_id, preguntas: JSON.stringify(preguntas),
      respuestas: '', salidas: '0', enviado: '', propuesta: '', nota_validada: '', creado: new Date(ahoraMs_()).toISOString(), actualizado: ahora_() });
    return buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave);
  });
}

/** Lo que ve el alumno de su cuestionario: preguntas (sin respuesta de referencia ni criterios), si ya lo envió y lo que envió. */
function vistaEscrito_(fila) {
  if (!fila) return null;
  var enviado = !!fila.enviado;
  return {
    preguntas: json_(fila.preguntas, []).map(function (q) {
      var p = q.reto.split(':'), lab = CATALOGO[p[0]];
      return { pregunta: q.pregunta, lab_titulo: lab ? lab.titulo : p[0], reto_titulo: versionDefensa_(q.reto).titulo_defensa };
    }),
    enviado: enviado ? localDe_(fila.enviado).hora : '',
    respuestas: enviado ? json_(fila.respuestas, []) : []
  };
}

/** La defensa en curso del que llama, con la cita en «retos_hechos» y su cuestionario; si no, error. */
function escritoEnCurso_(yo, defId) {
  var x = defensaEnCurso_(yo, idSeguro_(defId));
  if (!x) throw new Error('Tu defensa no está en curso: no se ha guardado.');
  var fila = escritoDefensa_(x);
  if (!fila) throw new Error('Aún no tienes cuestionario escrito: termina antes tus retos.');
  return { x: x, fila: fila };
}

/**
 * El alumno ha salido de la pestaña del cuestionario (la ha ocultado o ha cambiado de ventana) sin haberlo enviado:
 * suma una salida. Devuelve { salidas }. Con el cuestionario ya enviado no cuenta nada.
 */
function aulaEscritoSalida(defId) {
  var yo = exigirAlumno_();
  var e = escritoEnCurso_(yo, defId), clave = { def_id: e.x.d.def_id, alu_id: e.x.alu_id };
  return conBloqueo_(function () {
    var f = buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave);
    var n = Number(f.salidas) || 0;
    if (f.enviado) return { salidas: n, enviado: true };
    n = Math.min(9999, n + 1);
    guardarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], { def_id: clave.def_id, alu_id: clave.alu_id, salidas: String(n), actualizado: ahora_() });
    return { salidas: n };
  });
}

/**
 * Envía el cuestionario: datos = { respuestas: [texto por pregunta], salidas (las que contó el navegador) }. Solo una vez:
 * después queda bloqueado. Las salidas guardadas son las mayores entre las del servidor y las del navegador (por si se
 * perdió algún aviso al salir). Devuelve la vista del cuestionario ya enviado.
 */
function aulaEscritoEnviar(defId, datos) {
  var yo = exigirAlumno_();
  var e = escritoEnCurso_(yo, defId), clave = { def_id: e.x.d.def_id, alu_id: e.x.alu_id };
  datos = datos && typeof datos === 'object' ? datos : {};
  var n = json_(e.fila.preguntas, []).length, l = Array.isArray(datos.respuestas) ? datos.respuestas : [];
  var respuestas = [];
  for (var i = 0; i < n; i++) {
    respuestas.push(String(l[i] == null ? '' : l[i]).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, ESCRITO_RESPUESTA_MAX));
  }
  if (!respuestas.some(String)) throw new Error('Escribe al menos una respuesta antes de enviar.');
  var salidasNav = Math.max(0, Math.min(9999, Math.floor(Number(datos.salidas) || 0)));
  return conBloqueo_(function () {
    var c = buscarFila_('DEF_CITAS', ['def_id', 'alu_id'], clave);
    if (!citaEnCurso_(c)) throw new Error('Tu defensa no está en curso: no se ha guardado.');
    var f = buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave);
    if (f.enviado) throw new Error('Ya enviaste el cuestionario: no se puede cambiar.');
    guardarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], { def_id: clave.def_id, alu_id: clave.alu_id, respuestas: JSON.stringify(respuestas),
      salidas: String(Math.max(Number(f.salidas) || 0, salidasNav)), enviado: new Date(ahoraMs_()).toISOString(), actualizado: ahora_() });
    return vistaEscrito_(buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave));
  });
}

/* ---------- Corrección fuera del aula: exportar escritos anónimos e importar propuestas (docente) ---------- */
var ESCRITO_FORMATO = 'aula-escritos-1';
var ESCRITO_PUNTOS_MAX = 10;
var ESCRITO_MOTIVO_MAX = 1000;
var ESCRITO_IMPORTAR_MAX = 2000000;

/** Pregunta del banco (respuesta de referencia, criterios) de una pregunta guardada; por su posición o, si cambió, por su texto. */
function bancoEscrita_(q) {
  var p = String(q.reto || '').split(':'), lista = escritasBanco_(p[0], Number(p[1]));
  var b = lista[q.n];
  if (b && b.pregunta === q.pregunta) return b;
  return lista.filter(function (x) { return x.pregunta === q.pregunta; })[0] || null;
}
function escritoValidado_(f) { return String(f.nota_validada == null ? '' : f.nota_validada).trim() !== ''; }
function escritoSinCorregir_(f) { return !!f.enviado && !escritoValidado_(f) && !String(f.propuesta || '').trim(); }
function codigoEscrito_(t) { return String(t == null ? '' : t).trim().toUpperCase(); }

/**
 * Escritos enviados sin propuesta ni nota validada, para corregirlos fuera del aula. A cada uno le da (una vez) un código
 * anónimo ESC-XXXXXX que se guarda en DEF_ESCRITO.codigo. Devuelve { n, nombre (del archivo), json (texto) }: por escrito,
 * solo el código y, por pregunta, el lab y el reto, la pregunta, la respuesta del alumno, la de referencia, los criterios y
 * el apartado de la teoría. Nada de seudónimo, nombre, grupo, defensa ni salidas de la pestaña.
 */
function exportarEscritosSinCorregir() {
  exigirDocente_();
  var todas = leer_('DEF_ESCRITO'), usados = {};
  todas.forEach(function (f) { if (f.codigo) usados[codigoEscrito_(f.codigo)] = 1; });
  var pend = todas.filter(escritoSinCorregir_);
  var nuevos = pend.filter(function (f) { return !f.codigo; }).map(function (f) {
    var c;
    do { c = 'ESC-' + aleatorio_(6); } while (usados[c]);
    usados[c] = 1;
    return { def_id: f.def_id, alu_id: f.alu_id, codigo: c };
  });
  if (nuevos.length) {
    var puestos = conBloqueo_(function () {
      /* Otra exportación a la vez puede haberle puesto ya código: manda el que haya */
      var ya = buscarFilas_('DEF_ESCRITO', ['def_id', 'alu_id'], nuevos);
      var escribir = nuevos.filter(function (x, i) { return ya[i] && !ya[i].codigo; });
      if (escribir.length) guardarFilas_('DEF_ESCRITO', ['def_id', 'alu_id'], escribir.map(function (x) {
        return { def_id: x.def_id, alu_id: x.alu_id, codigo: x.codigo, actualizado: ahora_() };
      }));
      return nuevos.map(function (x, i) { return ya[i] && ya[i].codigo ? ya[i].codigo : x.codigo; });
    });
    var porClave = {};
    nuevos.forEach(function (x, i) { porClave[x.def_id + '|' + x.alu_id] = puestos[i]; });
    pend.forEach(function (f) { if (!f.codigo) f.codigo = porClave[f.def_id + '|' + f.alu_id]; });
  }
  var escritos = pend.map(function (f) {
    var resp = json_(f.respuestas, []);
    return {
      codigo: codigoEscrito_(f.codigo),
      preguntas: json_(f.preguntas, []).map(function (q, i) {
        var b = bancoEscrita_(q), lab = CATALOGO[String(q.reto).split(':')[0]];
        return { n: i + 1, lab: lab ? lab.titulo : String(q.reto).split(':')[0], reto: versionDefensa_(q.reto).titulo_defensa,
          pregunta: q.pregunta, respuesta_alumno: resp[i] == null ? '' : String(resp[i]),
          respuesta_referencia: b ? b.respuesta : '', criterios: b && Array.isArray(b.criterios) ? b.criterios : [],
          apartado: q.apartado || (b && b.apartado) || '' };
      })
    };
  }).sort(function (a, b) { return a.codigo < b.codigo ? -1 : a.codigo > b.codigo ? 1 : 0; });
  var hoy = localDe_(new Date(ahoraMs_()).toISOString()).fecha;
  var datos = {
    formato: ESCRITO_FORMATO,
    exportado: new Date(ahoraMs_()).toISOString(),
    instrucciones: 'Corrige cada pregunta de 0 a ' + ESCRITO_PUNTOS_MAX + ' puntos según sus criterios y la respuesta de referencia, ' +
      'con un motivo breve para el alumno, y da una nota propuesta de 0 a ' + ESCRITO_PUNTOS_MAX + ' para cada escrito. ' +
      'Devuelve un JSON como «plantilla_correccion», con el mismo código de cada escrito y una entrada por pregunta (n = su número).',
    escala: { puntos_pregunta: [0, ESCRITO_PUNTOS_MAX], nota_propuesta: [0, ESCRITO_PUNTOS_MAX] },
    escritos: escritos,
    plantilla_correccion: { formato: ESCRITO_FORMATO, correcciones: escritos.map(function (e) {
      return { codigo: e.codigo, preguntas: e.preguntas.map(function (q) { return { n: q.n, puntos: null, motivo: '' }; }), nota_propuesta: null };
    }) }
  };
  return { n: escritos.length, nombre: 'escritos-sin-corregir-' + hoy + '.json', json: JSON.stringify(datos, null, 2) };
}

/** Número de 0 a ESCRITO_PUNTOS_MAX (admite «7,5»), con dos decimales; null si no vale. */
function puntosEscrito_(v) {
  if (v === null || v === undefined || typeof v === 'boolean' || String(v).trim() === '') return null;
  var x = Number(String(v).trim().replace(',', '.'));
  if (!isFinite(x) || x < 0 || x > ESCRITO_PUNTOS_MAX) return null;
  return Math.round(x * 100) / 100;
}

/** Comprueba una corrección del archivo frente a su fila de DEF_ESCRITO; devuelve { propuesta } o { error }. */
function revisarCorreccionEscrito_(c, f) {
  if (!f) return { error: 'código desconocido' };
  if (!f.enviado) return { error: 'el escrito aún no se ha enviado' };
  if (escritoValidado_(f)) return { error: 'el escrito ya tiene la nota validada: no se cambia' };
  var n = json_(f.preguntas, []).length, l = Array.isArray(c.preguntas) ? c.preguntas : null;
  if (!l) return { error: 'falta la lista «preguntas»' };
  if (l.length !== n) return { error: 'trae ' + l.length + ' preguntas y el escrito tiene ' + n };
  var porN = [], err = '';
  l.forEach(function (q, i) {
    if (err) return;
    if (!q || typeof q !== 'object') { err = 'la pregunta ' + (i + 1) + ' no es un objeto'; return; }
    var k = q.n === undefined || q.n === null || q.n === '' ? i + 1 : Number(q.n);
    if (!(k >= 1 && k <= n && Math.floor(k) === k) || porN[k - 1]) { err = 'número de pregunta no válido o repetido: ' + q.n; return; }
    var p = puntosEscrito_(q.puntos);
    if (p === null) { err = 'pregunta ' + k + ': los puntos van de 0 a ' + ESCRITO_PUNTOS_MAX; return; }
    var m = String(q.motivo == null ? '' : q.motivo).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, ESCRITO_MOTIVO_MAX);
    if (!m) { err = 'pregunta ' + k + ': falta el motivo'; return; }
    porN[k - 1] = { puntos: p, motivo: m };
  });
  if (err) return { error: err };
  var nota = puntosEscrito_(c.nota_propuesta);
  if (nota === null) return { error: 'la nota propuesta va de 0 a ' + ESCRITO_PUNTOS_MAX };
  return { propuesta: { preguntas: porN, nota: nota } };
}

/**
 * Importa las propuestas de corrección: texto = el JSON ({ correcciones: [{ codigo, preguntas: [{ n, puntos, motivo }],
 * nota_propuesta }] }, o directamente la lista). Guarda en DEF_ESCRITO.propuesta las que están bien (sustituye una
 * propuesta anterior sin validar) y rechaza, con su motivo, los códigos desconocidos o repetidos, los escritos ya
 * validados y las correcciones mal formadas. Devuelve { guardadas, sustituidas, rechazadas: [{ codigo, motivo }] }.
 */
function importarCorreccionesEscrito(texto) {
  exigirDocente_();
  texto = String(texto == null ? '' : texto);
  if (!texto.trim()) throw new Error('El archivo está vacío.');
  if (texto.length > ESCRITO_IMPORTAR_MAX) throw new Error('El archivo es demasiado grande.');
  var datos;
  try { datos = JSON.parse(texto.replace(/^﻿/, '')); } catch (e) { throw new Error('El archivo no es un JSON válido: ' + e.message); }
  var lista = Array.isArray(datos) ? datos : datos && Array.isArray(datos.correcciones) ? datos.correcciones :
    datos && datos.plantilla_correccion && Array.isArray(datos.plantilla_correccion.correcciones) ? datos.plantilla_correccion.correcciones : null;
  if (!lista) throw new Error('No encuentro la lista «correcciones» en el archivo.');
  if (!lista.length) throw new Error('El archivo no trae ninguna corrección.');
  var porCodigo = {};
  leer_('DEF_ESCRITO').forEach(function (f) { if (f.codigo) porCodigo[codigoEscrito_(f.codigo)] = f; });
  var vistos = {}, rechazadas = [], buenas = [];
  lista.forEach(function (c, i) {
    var cod = c && typeof c === 'object' ? codigoEscrito_(c.codigo) : '';
    if (!cod) { rechazadas.push({ codigo: '(corrección ' + (i + 1) + ')', motivo: 'falta el código' }); return; }
    if (vistos[cod]) { rechazadas.push({ codigo: cod, motivo: 'código repetido en el archivo' }); return; }
    vistos[cod] = 1;
    var r = revisarCorreccionEscrito_(c, porCodigo[cod]);
    if (r.error) rechazadas.push({ codigo: cod, motivo: r.error });
    else buenas.push({ codigo: cod, f: porCodigo[cod], propuesta: r.propuesta });
  });
  var guardadas = 0, sustituidas = 0;
  if (buenas.length) {
    var cuando = new Date(ahoraMs_()).toISOString();
    conBloqueo_(function () {
      /* Se vuelve a mirar dentro del bloqueo: entre medias pueden haberlo validado */
      var ya = buscarFilas_('DEF_ESCRITO', ['def_id', 'alu_id'], buenas.map(function (b) { return { def_id: b.f.def_id, alu_id: b.f.alu_id }; }));
      var escribir = [];
      buenas.forEach(function (b, i) {
        var f = ya[i];
        if (!f || codigoEscrito_(f.codigo) !== b.codigo) { rechazadas.push({ codigo: b.codigo, motivo: 'código desconocido' }); return; }
        if (escritoValidado_(f)) { rechazadas.push({ codigo: b.codigo, motivo: 'el escrito ya tiene la nota validada: no se cambia' }); return; }
        if (String(f.propuesta || '').trim()) sustituidas++;
        b.propuesta.importado = cuando;
        escribir.push({ def_id: f.def_id, alu_id: f.alu_id, propuesta: JSON.stringify(b.propuesta), actualizado: ahora_() });
      });
      if (escribir.length) guardarFilas_('DEF_ESCRITO', ['def_id', 'alu_id'], escribir);
      guardadas = escribir.length;
    });
  }
  return { guardadas: guardadas, sustituidas: sustituidas, rechazadas: rechazadas };
}

/* ---------- Validar la nota en el panel docente («Defensas de hoy» → «Escritos por validar») ---------- */

/** Nota del escrito que cuenta (fila de DEF_ESCRITO): solo la validada por el docente, de 0 a 10; si no, null. La propuesta nunca cuenta. */
function notaEscritoValidada_(f) {
  return f && escritoValidado_(f) ? puntosEscrito_(f.nota_validada) : null;
}

/** Lo que ve el docente de un escrito enviado para validarlo. */
function vistaEscritoDocente_(f, defs, nombres) {
  var resp = json_(f.respuestas, []), prop = json_(f.propuesta, null);
  prop = prop && typeof prop === 'object' ? prop : null;
  var pp = prop && Array.isArray(prop.preguntas) ? prop.preguntas : [];
  var nv = notaEscritoValidada_(f), np = prop ? puntosEscrito_(prop.nota) : null, env = localDe_(f.enviado);
  return {
    def_id: f.def_id, defensa: defs[f.def_id] || f.def_id, alu_id: f.alu_id, nombre: nombres[f.alu_id] || f.alu_id,
    enviado: env.fecha + ' ' + env.hora, enviado_ms: msDe_(f.enviado) || 0, salidas: Number(f.salidas) || 0,
    preguntas: json_(f.preguntas, []).map(function (q, i) {
      var b = bancoEscrita_(q), lab = CATALOGO[String(q.reto).split(':')[0]], c = pp[i] && typeof pp[i] === 'object' ? pp[i] : {};
      return { n: i + 1, lab: lab ? lab.titulo : String(q.reto).split(':')[0], reto: versionDefensa_(q.reto).titulo_defensa,
        pregunta: q.pregunta, respuesta: resp[i] == null ? '' : String(resp[i]), referencia: b ? b.respuesta : '',
        puntos: puntosEscrito_(c.puntos), motivo: c.motivo ? String(c.motivo) : '' };
    }),
    propuesta: np === null ? null : { nota: np, importado: prop.importado && msDe_(prop.importado) !== null ? localDe_(prop.importado).fecha : '' },
    nota_validada: nv
  };
}

/**
 * Escritos enviados de todas las defensas para validar su nota (docente): { pendientes (sin nota validada, del más
 * antiguo al más reciente), validados (del más reciente al más antiguo) }, cada uno con sus preguntas, respuestas,
 * respuesta de referencia, la propuesta importada (puntos y motivo por pregunta y nota) y las salidas de la pestaña.
 */
function escritosPorValidar() {
  exigirDocente_();
  var defs = {}, nombres = { DOCENTE: 'Docente (prueba)' };
  leer_('DEFENSAS').forEach(function (x) { defs[x.def_id] = defensaObjeto_(x).titulo; });
  leer_('ALUMNADO').forEach(function (a) { nombres[a.alu_id] = a.nombre; });
  var todos = leer_('DEF_ESCRITO').filter(function (f) { return !!f.enviado; }).map(function (f) { return vistaEscritoDocente_(f, defs, nombres); });
  return {
    pendientes: todos.filter(function (x) { return x.nota_validada === null; }).sort(function (a, b) { return a.enviado_ms - b.enviado_ms; }),
    validados: todos.filter(function (x) { return x.nota_validada !== null; }).sort(function (a, b) { return b.enviado_ms - a.enviado_ms; })
  };
}

/**
 * Valida la nota de un escrito: r = { def_id, alu_id, nota (0-10, admite «7,5») }. Guarda DEF_ESCRITO.nota_validada
 * (también para cambiar una ya validada). Solo un escrito enviado. Devuelve { nota, nota_texto }.
 */
function validarEscrito(r) {
  exigirDocente_();
  r = r && typeof r === 'object' ? r : {};
  var clave = { def_id: idSeguro_(r.def_id), alu_id: idSeguro_(r.alu_id) };
  var nota = puntosEscrito_(r.nota);
  if (nota === null) throw new Error('La nota del escrito va de 0 a ' + ESCRITO_PUNTOS_MAX + '.');
  var res = conBloqueo_(function () {
    var f = buscarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], clave);
    if (!f) throw new Error('No encuentro ese cuestionario escrito.');
    if (!f.enviado) throw new Error('El alumno aún no ha enviado el cuestionario: no se puede validar.');
    guardarFila_('DEF_ESCRITO', ['def_id', 'alu_id'], { def_id: clave.def_id, alu_id: clave.alu_id, nota_validada: String(nota), actualizado: ahora_() });
    return { nota: nota, nota_texto: coma_(nota) };
  });
  /* En las defensas «confirma», el escrito confirma (o rebaja) la nota: se rehace la de cada criterio (DefensasNotas.gs) */
  var d = leer_('DEFENSAS').filter(function (x) { return x.def_id === clave.def_id; })[0];
  if (d && defensaObjeto_(d).calculo === CALCULO_CONFIRMA) recalcularNotasDefensa_(defensaObjeto_(d), [clave.alu_id]);
  return res;
}
