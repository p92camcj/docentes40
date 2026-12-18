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
 * La corrección (propuesta y nota validada) se hace aparte; aquí solo se crean las columnas.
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
