/**
 * TareasAlDia.gs — Lo que el docente cambia a mano en Classroom (plazo, título o borrar la tarea) llega al aula.
 *
 * Con el disparador de las entregas (sincronizarEntregas, cada 15 min, y «↻ Sincronizar ahora») y antes de cerrar por
 * plazo se leen las tareas de cada curso (una llamada por curso) y se comparan con TAREAS:
 *   - otro plazo en Classroom: manda el de Classroom (también sin plazo: entonces no se cierra sola). Las prórrogas
 *     individuales siguen igual. Una tarea ya cerrada y sin devolver, con un plazo nuevo futuro, vuelve a «abierta»;
 *   - otro título: se copia;
 *   - borrada en Classroom sin ninguna entrega ni cierre: pasa a estado «borrada» (sus retos quedan libres para otra);
 *   - borrada con entregas: no se toca ninguna nota. Se marca (TAREAS.en_classroom = «borrada»), deja de leerse, de
 *     cerrarse y de devolverse sola, y el docente decide en el panel («Quitar del aula», quitarTarea).
 * Las filas de HISTORIAL_ENTREGAS no se borran nunca. Aquí también, el estado de la sincronización para el panel.
 */
var TAREA_BORRADA = 'borrada';
/* Tareas cerradas en las que aún se mira si se ha alargado el plazo en Classroom */
var DIAS_REABRIR_TAREA = 30;
/* Sin noticias del disparador de las entregas (cada 15 min) en este tiempo, el panel avisa de que está parado */
var MAX_SIN_SINCRONIZAR_MS = 60 * 60 * 1000;

/** Error sin reventar las propiedades del script (9 KB por valor). */
function errorCorto_(e) { return String(e && e.message || e).slice(0, 200); }

/** Todas las tareas de un curso de Classroom, también borradores y borradas: { id: courseWork }. */
function trabajosCurso_(classroomId) {
  var m = {}, token;
  do {
    var r = Classroom.Courses.CourseWork.list(classroomId, { courseWorkStates: ['PUBLISHED', 'DRAFT', 'DELETED'], pageSize: 100, pageToken: token });
    ((r && r.courseWork) || []).forEach(function (c) { m[String(c.id)] = c; });
    token = r && r.nextPageToken;
  } while (token);
  return m;
}

/** Plazo de un courseWork en ISO ('' sin plazo). Va en UTC; Classroom omite las horas y los minutos que son 0. */
function plazoDeClassroom_(cw) {
  var d = cw.dueDate, h = cw.dueTime;
  if (!d || !d.year || !d.month || !d.day) return '';
  return new Date(Date.UTC(d.year, d.month - 1, d.day, h ? h.hours || 0 : 23, h ? h.minutes || 0 : 59)).toISOString();
}

/**
 * ¿Ya no está en Classroom? Si no sale en la lista, se pregunta por ella: solo cuenta un «no existe» claro. Devuelve
 * { cw } o { borrada: true }; cualquier otro fallo sale como error.
 */
function tareaEnClassroom_(cursoId, id, trabajos) {
  var cw = trabajos[id];
  if (!cw) {
    try { cw = Classroom.Courses.CourseWork.get(cursoId, id); } catch (e) {
      if (e && e.details && e.details.code === 404 || /not found|no se ha encontrado|no se encontró/i.test(String(e && e.message || e))) return { borrada: true };
      throw e;
    }
  }
  return cw.state === 'DELETED' ? { borrada: true } : { cw: cw };
}

/**
 * Pone al día las tareas abiertas (y las cerradas hace poco y sin devolver) con Classroom. op: { vencidas: true } = solo
 * las abiertas ya vencidas (antes de cerrarlas). Devuelve { cambiadas: [tarea_id], borradas: [tarea_id con entregas],
 * liberadas: [tarea_id sin entregas], errores: [], fallos: { tarea_id: error } }.
 */
function ponerAlDiaTareas_(op) {
  op = op || {};
  var ahora = ahoraMs_(), grupos = {}, porCurso = {}, res = { cambiadas: [], borradas: [], liberadas: [], errores: [], fallos: {} };
  leer_('GRUPOS').forEach(function (g) { grupos[g.grupo_id] = g; });
  leer_('TAREAS').forEach(function (t) {
    var curso = grupos[t.grupo_id] && grupos[t.grupo_id].classroom_id, v = new Date(t.vencimiento).getTime();
    if (!t.tarea_id || !t.coursework_id || !curso) return;
    if (op.vencidas ? !(t.estado === 'abierta' && v <= ahora)
      : !(t.estado === 'abierta' || (t.estado === 'cerrada' && !t.devuelta && ahora - v < DIAS_REABRIR_TAREA * 864e5))) return;
    (porCurso[curso] = porCurso[curso] || []).push(t);
  });
  var cursos = Object.keys(porCurso);
  if (!cursos.length) return res;
  var conEntregas = {}, alus = {}, cambios = [];
  leer_('HISTORIAL_ENTREGAS').forEach(function (f) {
    (alus[f.tarea_id] = alus[f.tarea_id] || {})[f.alu_id] = true;
    if (f.estado !== ESTADO_PRORROGA) conEntregas[f.tarea_id] = true;
  });
  cursos.forEach(function (curso) {
    var trabajos;
    try { trabajos = trabajosCurso_(curso); } catch (e) {
      res.errores.push(porCurso[curso][0].tarea_id + ': ' + errorCorto_(e));
      porCurso[curso].forEach(function (t) { res.fallos[t.tarea_id] = errorCorto_(e); });
      return;
    }
    porCurso[curso].forEach(function (t) {
      var x;
      try { x = tareaEnClassroom_(curso, t.coursework_id, trabajos); } catch (e) { res.errores.push(t.tarea_id + ': ' + errorCorto_(e)); res.fallos[t.tarea_id] = errorCorto_(e); return; }
      if (x.borrada) {
        if (t.estado === 'abierta' && !t.devuelta && !conEntregas[t.tarea_id]) {
          cambios.push({ tarea_id: t.tarea_id, estado: TAREA_BORRADA, en_classroom: TAREA_BORRADA }); res.liberadas.push(t.tarea_id);
        } else {
          if (t.en_classroom !== TAREA_BORRADA) cambios.push({ tarea_id: t.tarea_id, en_classroom: TAREA_BORRADA });
          res.borradas.push(t.tarea_id);
        }
        return;
      }
      var o = { tarea_id: t.tarea_id }, plazo = plazoDeClassroom_(x.cw), ms = new Date(plazo).getTime(), titulo = textoSeguro_(x.cw.title, 200);
      if (t.en_classroom) o.en_classroom = '';
      if (titulo && titulo !== t.titulo) o.titulo = titulo;
      /* Classroom guarda el plazo al minuto */
      var igual = plazo.slice(0, 16) === (t.vencimiento ? new Date(t.vencimiento).toISOString().slice(0, 16) : '');
      if (!igual && (t.estado === 'abierta' || ms > ahora)) {
        o.vencimiento = plazo;
        if (t.estado === 'cerrada') o.estado = 'abierta';
        res.cambiadas.push(t.tarea_id);
      }
      if (Object.keys(o).length > 1) cambios.push(o);
    });
  });
  if (cambios.length) conBloqueo_(function () { guardarFilas_('TAREAS', ['tarea_id'], cambios); });
  /* Con otro plazo, un cierre o una anulación de antes pueden contar de otra forma */
  var tocados = {};
  res.cambiadas.forEach(function (id) { Object.keys(alus[id] || {}).forEach(function (a) { tocados[a] = true; }); });
  if (Object.keys(tocados).length) { recalcularNotasTareas_(Object.keys(tocados)); recalcularAnalisisSeguro_(res.cambiadas); }
  return res;
}

/** Panel docente: quita del aula una tarea borrada en Classroom (sus notas de tarea dejan de contar y sus retos quedan libres). */
function quitarTarea(tareaId) {
  exigirDocente_();
  tareaId = idSeguro_(tareaId);
  conBloqueo_(function () {
    var t = buscarFila_('TAREAS', ['tarea_id'], { tarea_id: tareaId });
    if (!t) throw new Error('Tarea desconocida.');
    if (t.en_classroom !== TAREA_BORRADA) throw new Error('Esta tarea sigue en Classroom: bórrala allí primero.');
    guardarFila_('TAREAS', ['tarea_id'], { tarea_id: tareaId, estado: TAREA_BORRADA });
  });
  var alus = {};
  leer_('HISTORIAL_ENTREGAS').forEach(function (f) { if (f.tarea_id === tareaId) alus[f.alu_id] = true; });
  recalcularNotasTareas_(Object.keys(alus));
  return true;
}

/** Resultado guardado de la última vuelta de un disparador («fecha · JSON»): { fecha, datos } (fecha '' si no hay). */
function ultimaVuelta_(prop) {
  var v = PropertiesService.getScriptProperties().getProperty(prop) || '', i = v.indexOf(' · ');
  return i < 0 ? { fecha: '', datos: {} } : { fecha: v.slice(0, i), datos: json_(v.slice(i + 3), {}) || {} };
}

/** Para «Tareas»: cuándo se leyó Classroom por última vez, si está parado y qué falló (con el título de cada tarea). */
function estadoSincronizacion_(tareas) {
  var e = ultimaVuelta_('ENTREGAS_ULTIMA'), c = ultimaVuelta_('CIERRE_ULTIMA'), titulos = {}, errores = [];
  tareas.forEach(function (t) { titulos[t.tarea_id] = t.titulo || t.tarea_id; });
  (e.datos.errores || []).concat(c.datos.errores || []).forEach(function (x) {
    x = String(x).replace(/^(T-[A-Z0-9]+): /, function (m, id) { return '«' + (titulos[id] || id) + '»: '; });
    if (errores.indexOf(x) < 0) errores.push(x);
  });
  var ms = new Date(e.fecha).getTime();
  return { fecha: e.fecha, parada: isNaN(ms) || ahoraMs_() - ms > MAX_SIN_SINCRONIZAR_MS, tareas: Number(e.datos.tareas) || 0,
    sin_alumno: Number(e.datos.sin_alumno) || 0, errores: errores.slice(0, 5) };
}

/** Vuelve a crear los disparadores de las tareas que falten (las marcas dicen «sí» aunque alguien los haya borrado). */
function repararDisparadoresTareas_() {
  var p = PropertiesService.getScriptProperties();
  ['DISPARADOR_ENTREGAS', 'DISPARADOR_CIERRE', 'DISPARADOR_DEVOLUCION'].forEach(function (k) { p.deleteProperty(k); });
  asegurarDisparadorEntregas_(); asegurarDisparadorCierre_(); asegurarDisparadorDevolucion_();
}
