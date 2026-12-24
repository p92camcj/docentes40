/**
 * Tutor.gs — «Mi profesor particular»: cuota semanal, consumo y conversaciones. Sin IA ni pantallas todavía.
 *
 * Quien llame a la IA lo hace siempre con conPreguntaTutor_(datos, fn), en tres pasos:
 *   1. Reserva (bloqueo corto): interruptor, función en pruebas «tutor», preguntas de la semana y tope de gasto de todos.
 *   2. fn llama a la IA fuera del bloqueo.
 *   3. Confirma (guarda el mensaje y cambia el coste previsto por el real) o, si fn falla, devuelve la pregunta.
 *
 * TUTOR_CUOTA tiene una fila por seudónimo y semana y otra por semana con alu_id = TOTAL_TUTOR (la suma de todos), para
 * no recorrer la hoja dentro del bloqueo. Quien está en varios grupos tiene un seudónimo en cada uno: su cuota es la suma
 * de todos ellos. La semana es la fecha de su lunes (AAAA-MM-DD), en hora local.
 * Los ajustes están en AJUSTES: tutor_activo, tutor_preguntas_semana y tutor_tope_semana (euros). Tareas.gs.
 */
var TOTAL_TUTOR = 'TOTAL';
/** Euros que se apartan por pregunta mientras contesta la IA, si quien llama no da una previsión mejor. */
var COSTE_PREVISTO_TUTOR = 0.02;
/** Una reserva sin cerrar (la ejecución se cortó) deja de contar a los 10 min; una ejecución dura como mucho 6. */
var RESERVA_TUTOR_MS = 10 * 60 * 1000;
var MAX_PREGUNTA_TUTOR = 2000, MAX_RESPUESTA_TUTOR = 20000;
var CLAVES_CUOTA_TUTOR = ['alu_id', 'semana'];

/** Lunes (AAAA-MM-DD, hora local) de la semana de un instante en milisegundos. */
function semanaTutor_(ms) {
  var f = localDe_(ms).fecha, d = new Date(Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)));
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}

function ajustesTutor_() {
  var a = ajustes_(['tutor_activo', 'tutor_preguntas_semana', 'tutor_tope_semana']);
  return { activo: a.tutor_activo === 'sí', preguntas: Number(a.tutor_preguntas_semana), tope: Number(a.tutor_tope_semana) };
}

/** Todos los seudónimos de quien entra, también los de grupos que ha dejado (si no, cambiar de grupo daría más preguntas). */
function seudonimosTutor_(yo) {
  if (yo.docente) return [yo.alu_id];
  var c = correoActivo_();
  return leer_('ALUMNADO').filter(function (a) { return a.correo === c; }).map(function (a) { return a.alu_id; });
}

/** Euros con seis decimales (una pregunta cuesta milésimas); si no es un coste válido, el de por defecto. */
function eurosTutor_(v, defecto) {
  var n = v === '' || v === null || v === undefined ? NaN : Number(v);
  return Math.round((isFinite(n) && n >= 0 ? n : defecto) * 1e6) / 1e6;
}
function tokensTutor_(v) { var n = Math.round(Number(v)); return isFinite(n) && n > 0 ? n : 0; }

/** Reservas sin cerrar de una fila: [{ id, ms, coste }]. */
function reservasTutor_(f) { var r = f ? json_(f.reservas, []) : []; return Array.isArray(r) ? r : []; }
function reservasVivasTutor_(f, ms) { return reservasTutor_(f).filter(function (r) { return ms - r.ms < RESERVA_TUTOR_MS; }); }

/** Las filas de la semana: { mias: [fila o null, en el orden de ids], total, usadas (con las reservas vivas), gasto }. */
function consumoTutor_(ids, semana, ms) {
  var filas = buscarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, ids.concat([TOTAL_TUTOR]).map(function (id) { return { alu_id: id, semana: semana }; }));
  var total = filas.pop();
  return { mias: filas, total: total, gasto: eurosTutor_(total && total.coste, 0),
    usadas: filas.reduce(function (n, f) { return n + (f ? tokensTutor_(f.usadas) + reservasVivasTutor_(f, ms).length : 0); }, 0) };
}

/** Cómo va la semana de quien entra (solo lee): { activo, limite, usadas, quedan, hay_presupuesto, semana }. */
function cuotaTutor_() {
  var yo = exigirAlumno_();
  exigirBeta_('tutor');
  var a = ajustesTutor_(), ms = ahoraMs_(), semana = semanaTutor_(ms), c = consumoTutor_(seudonimosTutor_(yo), semana, ms);
  return { activo: a.activo, limite: a.preguntas, usadas: c.usadas, quedan: Math.max(0, a.preguntas - c.usadas),
    hay_presupuesto: c.gasto < a.tope, semana: semana };
}

/**
 * Aparta una pregunta y su coste previsto antes de llamar a la IA. Lanza un error en claro si está apagado, si no le
 * quedan preguntas o si se pasaría del tope de todos. Devuelve la reserva { id, alu_id, semana, quedan }.
 */
function reservarPreguntaTutor_(costePrevisto) {
  var yo = exigirAlumno_();
  exigirBeta_('tutor');
  var a = ajustesTutor_();
  if (!a.activo) throw new Error('El profesor particular está apagado ahora mismo.');
  var ids = seudonimosTutor_(yo), previsto = eurosTutor_(costePrevisto, COSTE_PREVISTO_TUTOR);
  return conBloqueo_(function () {
    var ms = ahoraMs_(), semana = semanaTutor_(ms), c = consumoTutor_(ids, semana, ms);
    if (c.usadas >= a.preguntas) throw new Error('Ya has usado tus ' + a.preguntas + ' preguntas de esta semana. El lunes tendrás más.');
    /* Lo apartado por otras preguntas en marcha ya está en el gasto: el tope no se pasa aunque lleguen varias a la vez */
    if (eurosTutor_(c.gasto + previsto, 0) > a.tope) throw new Error('El profesor particular ha llegado a su límite de esta semana para toda la clase. Vuelve a estar el lunes.');
    var mia = c.mias[ids.indexOf(yo.alu_id)], id = 'TM-' + aleatorio_(10), ahora = new Date(ms).toISOString();
    guardarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, [
      { alu_id: yo.alu_id, semana: semana, usadas: tokensTutor_(mia && mia.usadas), coste: eurosTutor_(mia && mia.coste, 0),
        reservas: JSON.stringify(reservasVivasTutor_(mia, ms).concat([{ id: id, ms: ms, coste: previsto }])), actualizado: ahora },
      { alu_id: TOTAL_TUTOR, semana: semana, usadas: tokensTutor_(c.total && c.total.usadas), coste: eurosTutor_(c.gasto + previsto, 0), actualizado: ahora }
    ]);
    return { id: id, alu_id: yo.alu_id, semana: semana, quedan: a.preguntas - c.usadas - 1 };
  });
}

/**
 * Cierra una reserva, siempre en la semana en que se hizo. Con mensaje, la pregunta cuenta y se guarda; sin él, se
 * devuelve. El coste previsto se cambia por el real (sin dato: el previsto si hay mensaje, 0 si no). Repetirlo no cambia
 * nada: devuelve false si la reserva ya no está.
 */
function cerrarReservaTutor_(reserva, coste, mensaje) {
  return conBloqueo_(function () {
    var ms = ahoraMs_(), c = consumoTutor_([reserva.alu_id], reserva.semana, ms), mia = c.mias[0], todas = reservasTutor_(mia);
    var r = todas.filter(function (x) { return x.id === reserva.id; })[0];
    if (!r) return false;
    var real = eurosTutor_(coste, mensaje ? r.coste : 0), suma = mensaje ? 1 : 0, ahora = new Date(ms).toISOString();
    guardarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, [
      { alu_id: reserva.alu_id, semana: reserva.semana, usadas: tokensTutor_(mia.usadas) + suma, coste: eurosTutor_(eurosTutor_(mia.coste, 0) + real, 0),
        reservas: JSON.stringify(todas.filter(function (x) { return x !== r; })), actualizado: ahora },
      { alu_id: TOTAL_TUTOR, semana: reserva.semana, usadas: tokensTutor_(c.total && c.total.usadas) + suma,
        coste: eurosTutor_(c.gasto - r.coste + real, 0), actualizado: ahora }
    ]);
    if (mensaje) guardarFila_('TUTOR_MENSAJES', ['mensaje_id'], Object.assign({}, mensaje, { mensaje_id: reserva.id, alu_id: reserva.alu_id, semana: reserva.semana, fecha: ahora, coste: real }));
    return true;
  });
}

/**
 * Una pregunta completa: reserva, llama a fn(reserva) fuera del bloqueo y la confirma o la devuelve.
 * d: { lab?, reto?, pregunta, coste_previsto? }. fn devuelve { respuesta, tokens_entrada, tokens_salida, coste (euros) };
 * si lanza un error que aun así ha costado dinero, puede llevarlo en error.coste: la pregunta se devuelve, el gasto no.
 * Devuelve { mensaje_id, respuesta, quedan, guardada }; guardada es false si al final no se pudo escribir (aula ocupada).
 */
function conPreguntaTutor_(d, fn) {
  if (bloqueoTomado_) throw new Error('La IA no se llama dentro del bloqueo.');
  d = d || {};
  var pregunta = String(d.pregunta == null ? '' : d.pregunta).trim();
  if (!pregunta) throw new Error('Escribe tu pregunta.');
  if (pregunta.length > MAX_PREGUNTA_TUTOR) throw new Error('La pregunta es demasiado larga (como mucho ' + MAX_PREGUNTA_TUTOR + ' caracteres).');
  var mensaje = { rec_id: d.lab ? idSeguro_(d.lab) : '', reto: textoSeguro_(d.reto, 40), pregunta: textoSeguro_(pregunta, MAX_PREGUNTA_TUTOR + 1) };
  var reserva = reservarPreguntaTutor_(d.coste_previsto), r;
  try {
    r = fn(reserva) || {};
    if (!String(r.respuesta == null ? '' : r.respuesta).trim()) {
      var vacia = new Error('El profesor particular no ha contestado. Vuelve a intentarlo.');
      vacia.coste = r.coste;
      throw vacia;
    }
  } catch (e) {
    /* Si tampoco se puede devolver ahora, la reserva caduca sola; el error que importa es el de la IA */
    try { cerrarReservaTutor_(reserva, e && e.coste, null); } catch (x) { Logger.log('Tutor: reserva sin devolver · ' + (x && x.message || x)); }
    throw e;
  }
  Object.assign(mensaje, { respuesta: textoSeguro_(r.respuesta, MAX_RESPUESTA_TUTOR), tokens_entrada: tokensTutor_(r.tokens_entrada), tokens_salida: tokensTutor_(r.tokens_salida) });
  var guardada = false;
  /* La respuesta ya está pagada: se entrega aunque no se pueda guardar (el coste previsto sigue contando en el total) */
  try { guardada = cerrarReservaTutor_(reserva, r.coste, mensaje); } catch (x) { Logger.log('Tutor: respuesta sin guardar · ' + (x && x.message || x)); }
  return { mensaje_id: reserva.id, respuesta: String(r.respuesta), quedan: reserva.quedan, guardada: guardada };
}
