/**
 * EntregasClassroom.gs — Estado de las entregas de las tareas de Classroom en HISTORIAL_ENTREGAS.
 *
 * Lee las studentSubmissions de cada tarea abierta (TAREAS con estado «abierta» y coursework_id) y anota cada cambio de
 * su stateHistory (TURNED_IN, RECLAIMED_BY_STUDENT —las anulaciones—, RETURNED…) con la fecha que da Classroom y origen
 * «classroom». anotarEntrega_ (Tareas.gs) no repite un cambio ya anotado (alumno, tarea, estado y fecha), así que leer
 * el mismo historial muchas veces no duplica nada. CREATED (la entrega existe, nadie ha hecho nada) no se anota.
 *
 * Cuándo: con el disparador periódico «sincronizarEntregas» (cada DISPARADOR_ENTREGAS_MIN minutos; se crea solo al abrir
 * el docente la URL) y al abrir un lab (alumno o docente en el Taller), solo las tareas de ese grupo y lab y como mucho
 * una vez cada ESPERA_ENTREGAS_LAB_S segundos por tarea (CacheService). Las llamadas a Classroom van fuera del bloqueo;
 * solo la escritura (anotarEntrega_) va dentro de conBloqueo_.
 *
 * Alumno de Classroom → seudónimo: el userId de la entrega se busca en el alumnado del curso (Students.list, por correo
 * en ALUMNADO del grupo). El mapa { userId: alu_id } se guarda en CacheService (sin correos ni nombres).
 * Cada entrega congela la nota de la tarea y bloquea sus retos (TareasBloqueo.gs). El cierre al vencer, en TareasCierre.gs.
 */

var DISPARADOR_ENTREGAS_MIN = 15;
var ESPERA_ENTREGAS_LAB_S = 300;
var CACHE_ALUMNOS_CLASSROOM_S = 21600;
/* Estados del stateHistory que no son un cambio de la entrega */
var ESTADOS_SIN_CAMBIO = ['CREATED', 'STATE_UNSPECIFIED', 'NEW', ''];

function cacheEntregas_() {
  try { return typeof CacheService === 'undefined' ? null : CacheService.getScriptCache(); } catch (e) { return null; }
}

/**
 * Global para el disparador periódico, «↻ Sincronizar ahora» (origen «panel»: además repone los disparadores que falten)
 * y el editor: primero los plazos, títulos y borrados de Classroom (TareasAlDia.gs) y luego las entregas.
 */
function sincronizarEntregas(origen) {
  exigirDocente_();
  if (origen === 'panel') repararDisparadoresTareas_();
  var dia;
  try { dia = ponerAlDiaTareas_(); } catch (e) { dia = { cambiadas: [], borradas: [], liberadas: [], errores: [errorCorto_(e)] }; }
  var res = sincronizarEntregas_({});
  res.cambiadas = dia.cambiadas.length; res.borradas = dia.borradas.length; res.liberadas = dia.liberadas.length;
  /* Un mismo fallo de Classroom, una vez por tarea */
  var conError = res.errores.map(function (x) { return x.split(': ')[0]; });
  res.errores = dia.errores.filter(function (x) { return conError.indexOf(x.split(': ')[0]) < 0; }).concat(res.errores).map(errorCorto_).slice(0, 10);
  try { PropertiesService.getScriptProperties().setProperty('ENTREGAS_ULTIMA', ahora_() + ' · ' + JSON.stringify(res)); } catch (e) { /* solo informativo */ }
  return res;
}

/**
 * Sincroniza las tareas abiertas (todas, o las de { grupo_id, rec_id }). Con { espera: segundos }, se salta las tareas
 * sincronizadas hace menos de ese tiempo (CacheService). Devuelve { tareas, nuevas, sin_alumno, saltadas, errores }.
 */
function sincronizarEntregas_(op) {
  op = op || {};
  var cache = cacheEntregas_(), grupos = {};
  leer_('GRUPOS').forEach(function (g) { grupos[g.grupo_id] = g; });
  var tareas = leer_('TAREAS').filter(function (t) {
    return t.tarea_id && t.coursework_id && t.estado === 'abierta' && t.en_classroom !== TAREA_BORRADA && grupos[t.grupo_id] && grupos[t.grupo_id].classroom_id &&
      (!op.grupo_id || t.grupo_id === op.grupo_id) && (!op.rec_id || t.rec_id === op.rec_id);
  });
  var res = { tareas: 0, nuevas: 0, sin_alumno: 0, saltadas: 0, errores: [] };
  tareas.forEach(function (t) {
    var clave = 'entregas_sync_' + t.tarea_id, ahora = ahoraMs_();
    /* La marca guarda cuándo se sincronizó: cada llamada decide con su propia espera (abrir el lab, «Comprobar de nuevo») */
    var antes = op.espera && cache ? new Date(cache.get(clave) || '').getTime() : NaN;
    if (op.espera && !isNaN(antes) && ahora - antes < op.espera * 1000) { res.saltadas++; return; }
    /* Se marca antes de llamar a Classroom: si abren el lab muchos a la vez, solo uno sincroniza */
    if (cache) try { cache.put(clave, new Date(ahora).toISOString(), Math.max(op.espera || 0, ESPERA_ENTREGAS_LAB_S)); } catch (e) { /* sin caché, se sigue */ }
    try {
      var r = sincronizarTarea_(t, grupos[t.grupo_id]);
      res.tareas++; res.nuevas += r.nuevas; res.sin_alumno += r.sin_alumno;
    } catch (err) { res.errores.push(t.tarea_id + ': ' + (err && err.message || err)); }
  });
  return res;
}

/** Al abrir un lab: las tareas abiertas de ese grupo y lab, como mucho una vez cada ESPERA_ENTREGAS_LAB_S. Nunca falla. */
function sincronizarEntregasLab_(grupoId, rec) {
  if (!grupoId || !rec) return null;
  try { return sincronizarEntregas_({ grupo_id: grupoId, rec_id: rec, espera: ESPERA_ENTREGAS_LAB_S }); } catch (e) { return null; }
}

/** Cambios del stateHistory de una tarea → HISTORIAL_ENTREGAS. Devuelve { nuevas, sin_alumno }. */
function sincronizarTarea_(t, grupo) {
  var entregas = [], token;
  do {
    var r = Classroom.Courses.CourseWork.StudentSubmissions.list(grupo.classroom_id, t.coursework_id, { pageSize: 100, pageToken: token });
    entregas = entregas.concat((r && r.studentSubmissions) || []);
    token = r && r.nextPageToken;
  } while (token);
  var mapa = alumnosClassroom_(grupo, false), recargado = false, cambios = [], sinAlumno = 0;
  entregas.forEach(function (s) {
    var uid = String(s.userId || '');
    if (uid && !mapa[uid] && !recargado) { mapa = alumnosClassroom_(grupo, true); recargado = true; }
    var alu = mapa[uid];
    if (!alu) { sinAlumno++; return; }
    (s.submissionHistory || []).forEach(function (h) {
      var e = h && h.stateHistory;
      if (!e || !e.stateTimestamp || ESTADOS_SIN_CAMBIO.indexOf(String(e.state || '')) >= 0) return;
      if (isNaN(new Date(e.stateTimestamp).getTime())) return;
      cambios.push({ alu_id: alu, tarea_id: t.tarea_id, estado: String(e.state), fecha: e.stateTimestamp, origen: 'classroom' });
    });
  });
  /* Nota congelada en cada entrega y anulaciones fuera de plazo (TareasBloqueo.gs) */
  if (cambios.length) cambios = completarCambiosTarea_(t, cambios);
  var nuevas = cambios.length ? anotarEntrega_(cambios) : 0;
  /* Entregas y anulaciones nuevas: notas por criterio de la tarea y de su SdA (NotasCriterio.gs) */
  if (nuevas) recalcularNotasTareas_(cambios.map(function (c) { return c.alu_id; }));
  /* Indicadores objetivos de la tarea (Analisis.gs): la mediana del grupo cambia con cada entrega */
  if (nuevas) recalcularAnalisisSeguro_([t.tarea_id]);
  return { nuevas: nuevas, sin_alumno: sinAlumno };
}

/**
 * { userId de Classroom: alu_id } del curso del grupo: alumnado de Classroom cruzado por correo con ALUMNADO del grupo.
 * Se guarda en CacheService (solo ids y seudónimos); con «recargar», se vuelve a leer de Classroom.
 */
function alumnosClassroom_(grupo, recargar) {
  var cache = cacheEntregas_(), clave = 'entregas_alumnos_' + grupo.classroom_id;
  if (!recargar && cache) { var c = json_(cache.get(clave), null); if (c) return c; }
  var porCorreo = {};
  leer_('ALUMNADO').forEach(function (a) { if (a.grupo_id === grupo.grupo_id && a.correo) porCorreo[a.correo] = a.alu_id; });
  var mapa = {}, token;
  do {
    var r = Classroom.Courses.Students.list(grupo.classroom_id, { pageSize: 100, pageToken: token });
    ((r && r.students) || []).forEach(function (s) {
      var uid = String(s.userId || (s.profile && s.profile.id) || ''), correo = String((s.profile && s.profile.emailAddress) || '').toLowerCase();
      if (uid && porCorreo[correo]) mapa[uid] = porCorreo[correo];
    });
    token = r && r.nextPageToken;
  } while (token);
  if (cache) try { cache.put(clave, JSON.stringify(mapa), CACHE_ALUMNOS_CLASSROOM_S); } catch (e) { /* se volverá a leer */ }
  return mapa;
}

/** Crea el disparador periódico si no existe (se llama al abrir el docente la URL; idempotente). */
function asegurarDisparadorEntregas_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('DISPARADOR_ENTREGAS') === 'sí') return;
  var hay = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sincronizarEntregas'; });
  if (!hay) ScriptApp.newTrigger('sincronizarEntregas').timeBased().everyMinutes(DISPARADOR_ENTREGAS_MIN).create();
  p.setProperty('DISPARADOR_ENTREGAS', 'sí');
}
