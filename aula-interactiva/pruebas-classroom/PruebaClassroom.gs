/**
 * PruebaClassroom.gs — Qué permite la API de Classroom desde Apps Script (solo en el Taller).
 *
 * Proyecto de Apps Script APARTE del Aula interactiva: no comparte código, libro ni despliegue con producción.
 * Se ejecuta a mano desde el editor, paso a paso (ver aula-interactiva/docs/CLASSROOM.md).
 *
 * Propiedades del script (Configuración del proyecto → Propiedades del script):
 *   ALUMNO_PRUEBA  correo del alumno ficticio del Taller (obligatoria; no va al repositorio).
 *   ENLACE_PRUEBA  URL que se pone en la tarea y en la entrega (opcional; por defecto example.com).
 *   TAREA_MANUAL   id de una tarea del Taller creada a mano en Classroom (opcional, para el paso 7).
 *
 * Todo lo que se crea va asignado SOLO al alumno ficticio. Los resultados se guardan en la propiedad
 * PRUEBA_RESULTADOS sin nombres ni correos; informe() los imprime en Markdown para pegarlos en CLASSROOM.md.
 */

var ID_TALLER = '551655425723';
var TITULO_TAREA = 'PRUEBA API (borrar) — Aula interactiva';
var PUNTOS = 10;

/* ---------- Pasos (ejecutar en este orden) ---------- */

/** 1. Permisos: lee el Taller, el alumnado y las tareas; localiza al alumno ficticio. */
function paso1_permisos() {
  intentar_('1 permisos: leer curso', function () {
    var c = Classroom.Courses.get(ID_TALLER);
    return 'curso «' + c.name + '», estado ' + c.courseState;
  });
  intentar_('1 permisos: localizar alumno ficticio', function () {
    return 'alumno encontrado (userId guardado en las propiedades, no en el informe): ' + !!alumnoId_();
  });
  intentar_('1 permisos: listar tareas (coursework.students)', function () {
    var r = Classroom.Courses.CourseWork.list(ID_TALLER, { pageSize: 50 });
    var cw = r.courseWork || [];
    var mias = cw.filter(function (w) { return w.associatedWithDeveloper; }).length;
    return cw.length + ' tareas; ' + mias + ' creadas por este proyecto (associatedWithDeveloper)';
  });
}

/** 2. Crea una tarea publicada, con fecha de entrega (mañana 23:59 en Madrid), enlace y 10 puntos, solo para el alumno ficticio. */
function paso2_crearTarea() {
  intentar_('2 crear tarea con fecha y enlace', function () {
    var limite = manana2359_();
    var tarea = Classroom.Courses.CourseWork.create({
      title: TITULO_TAREA,
      description: 'Tarea de prueba de la API. Se borrará al terminar.',
      workType: 'ASSIGNMENT',
      state: 'PUBLISHED',
      maxPoints: PUNTOS,
      materials: [{ link: { url: enlace_() } }],
      dueDate: { year: limite.getUTCFullYear(), month: limite.getUTCMonth() + 1, day: limite.getUTCDate() },
      dueTime: { hours: limite.getUTCHours(), minutes: limite.getUTCMinutes() },
      assigneeMode: 'INDIVIDUAL_STUDENTS',
      individualStudentsOptions: { studentIds: [alumnoId_()] }
    }, ID_TALLER);
    props_().setProperty('TAREA_ID', tarea.id);
    var m = (tarea.materials || [])[0];
    return 'id ' + tarea.id + '; estado ' + tarea.state + '; vence ' + JSON.stringify(tarea.dueDate) + ' ' +
      JSON.stringify(tarea.dueTime) + ' (UTC); enlace ' + (m && m.link ? m.link.url + ' «' + (m.link.title || '') + '»' : 'NO') +
      '; associatedWithDeveloper ' + tarea.associatedWithDeveloper + '; ver en ' + tarea.alternateLink;
  });
}

/** 3. El profesor adjunta un enlace propio a la entrega del alumno (modifyAttachments). Antes de que el alumno entregue. */
function paso3_adjuntarEnlace() {
  intentar_('3 adjuntar enlace a la entrega del alumno (modifyAttachments)', function () {
    var s = entrega_();
    var url = enlace_() + (enlace_().indexOf('?') >= 0 ? '&' : '?') + 'prueba=entrega';
    var r = llamar_(sub_(), 'modifyAttachments', [{ addAttachments: [{ link: { url: url } }] }, ID_TALLER, s.courseWorkId, s.id]);
    var adj = ((r.assignmentSubmission || {}).attachments || []).map(function (a) { return a.link ? a.link.url : JSON.stringify(a); });
    return 'adjuntos ahora: ' + (adj.join(', ') || 'ninguno') + '; estado ' + r.state;
  });
}

/**
 * 4. Después de que el alumno ficticio, en Classroom, haya pulsado «Entregar», luego «Anular la entrega» y otra vez
 *    «Entregar»: lee state, late, adjuntos y el historial (stateHistory y gradeHistory).
 */
function paso4_leerEntrega() {
  intentar_('4 leer entrega: state y submissionHistory', function () { return describir_(entrega_()); });
}

/** 5. Nota en borrador (draftGrade), se lee; luego nota asignada (assignedGrade) y return. */
function paso5_calificarYDevolver() {
  intentar_('5a poner draftGrade', function () {
    var s = entrega_();
    var r = Classroom.Courses.CourseWork.StudentSubmissions.patch({ draftGrade: 7.5 }, ID_TALLER, s.courseWorkId, s.id,
      { updateMask: 'draftGrade' });
    return 'draftGrade ' + r.draftGrade + ', assignedGrade ' + r.assignedGrade + ', estado ' + r.state;
  });
  intentar_('5b poner assignedGrade (y draftGrade)', function () {
    var s = entrega_();
    var r = Classroom.Courses.CourseWork.StudentSubmissions.patch({ draftGrade: 8, assignedGrade: 8 }, ID_TALLER,
      s.courseWorkId, s.id, { updateMask: 'draftGrade,assignedGrade' });
    return 'draftGrade ' + r.draftGrade + ', assignedGrade ' + r.assignedGrade + ', estado ' + r.state;
  });
  intentar_('5c devolver (return)', function () {
    var s = entrega_();
    llamar_(sub_(), 'return', [{}, ID_TALLER, s.courseWorkId, s.id]);
    return describir_(entrega_());
  });
}

/** 6. Lo que el profesor NO debería poder hacer por el alumno: entregar (turnIn) y anular (reclaim). */
function paso6_entregarPorElAlumno() {
  intentar_('6a turnIn hecho por el profesor', function () {
    var s = entrega_();
    llamar_(sub_(), 'turnIn', [{}, ID_TALLER, s.courseWorkId, s.id]);
    return 'lo permitió; estado ' + entrega_().state;
  });
  intentar_('6b reclaim hecho por el profesor', function () {
    var s = entrega_();
    llamar_(sub_(), 'reclaim', [{}, ID_TALLER, s.courseWorkId, s.id]);
    return 'lo permitió; estado ' + entrega_().state;
  });
}

/**
 * 7. (Opcional) Una tarea creada a mano en Classroom: ¿se pueden leer sus entregas y ponerles nota desde aquí?
 *    Pon su id en TAREA_MANUAL. Solo se intenta el draftGrade (que el alumno no ve).
 */
function paso7_tareaManual() {
  var id = props_().getProperty('TAREA_MANUAL');
  if (!id) { Logger.log('Sin TAREA_MANUAL: paso 7 omitido.'); return; }
  intentar_('7a tarea manual: leer entregas', function () {
    var r = Classroom.Courses.CourseWork.StudentSubmissions.list(ID_TALLER, id, { userId: alumnoId_() });
    var s = (r.studentSubmissions || [])[0];
    if (!s) return 'sin entrega del alumno ficticio';
    props_().setProperty('ENTREGA_MANUAL', s.id);
    return 'se lee: estado ' + s.state + ', ' + (s.submissionHistory || []).length + ' entradas de historial';
  });
  intentar_('7b tarea manual: poner draftGrade', function () {
    var sid = props_().getProperty('ENTREGA_MANUAL');
    if (!sid) throw new Error('no hay entrega leída en 7a');
    var r = Classroom.Courses.CourseWork.StudentSubmissions.patch({ draftGrade: 5 }, ID_TALLER, id, sid, { updateMask: 'draftGrade' });
    return 'lo permitió: draftGrade ' + r.draftGrade;
  });
}

/** Imprime en el registro los resultados en Markdown (para pegar en docs/CLASSROOM.md). */
function informe() {
  var lista = resultados_();
  var md = ['| Paso | Resultado | Detalle |', '|---|---|---|'];
  lista.forEach(function (r) {
    md.push('| ' + r.paso + ' | ' + (r.ok ? '✅' : '❌') + ' | ' + String(r.detalle).replace(/\|/g, '/').replace(/\n/g, ' ') + ' |');
  });
  Logger.log(md.join('\n'));
  return md.join('\n');
}

/** Borra la tarea de prueba y deja limpias las propiedades de esta prueba (no toca ALUMNO_PRUEBA ni ENLACE_PRUEBA). */
function limpiar() {
  intentar_('limpiar: borrar la tarea de prueba', function () {
    var id = props_().getProperty('TAREA_ID');
    if (!id) return 'no había tarea';
    Classroom.Courses.CourseWork.remove(ID_TALLER, id);
    props_().deleteProperty('TAREA_ID');
    return 'borrada';
  });
}

/** Empieza de cero el registro de resultados. */
function reiniciarResultados() { props_().deleteProperty('PRUEBA_RESULTADOS'); }

/* ---------- Internas ---------- */

function props_() { return PropertiesService.getScriptProperties(); }

function enlace_() { return props_().getProperty('ENLACE_PRUEBA') || 'https://example.com/aula-interactiva-prueba'; }

function sub_() { return Classroom.Courses.CourseWork.StudentSubmissions; }

/** Llama a un método por su nombre («return» es palabra reservada; algunas versiones lo exponen como return_). */
function llamar_(obj, metodo, args) {
  var f = obj[metodo] || obj[metodo + '_'];
  if (typeof f !== 'function') throw new Error('El servicio avanzado no tiene el método ' + metodo);
  return f.apply(obj, args) || {};
}

/** userId del alumno ficticio (por su correo en ALUMNO_PRUEBA). Se guarda en ALUMNO_ID; nunca va al informe. */
function alumnoId_() {
  var ya = props_().getProperty('ALUMNO_ID');
  if (ya) return ya;
  var correo = String(props_().getProperty('ALUMNO_PRUEBA') || '').trim().toLowerCase();
  if (!correo) throw new Error('Falta la propiedad ALUMNO_PRUEBA (correo del alumno ficticio del Taller)');
  var token, n = 0;
  do {
    var r = Classroom.Courses.Students.list(ID_TALLER, { pageSize: 100, pageToken: token });
    var lista = r.students || [];
    n += lista.length;
    for (var i = 0; i < lista.length; i++) {
      var p = lista[i].profile || {};
      if (String(p.emailAddress || '').toLowerCase() === correo) {
        props_().setProperty('ALUMNO_ID', String(lista[i].userId));
        return String(lista[i].userId);
      }
    }
    token = r.nextPageToken;
  } while (token);
  throw new Error('El alumno ficticio no está matriculado en el Taller (' + n + ' alumnos en el curso)');
}

/** Entrega del alumno ficticio en la tarea de prueba. */
function entrega_() {
  var id = props_().getProperty('TAREA_ID');
  if (!id) throw new Error('No hay tarea de prueba: ejecuta antes paso2_crearTarea');
  var r = Classroom.Courses.CourseWork.StudentSubmissions.list(ID_TALLER, id, { userId: alumnoId_() });
  var s = (r.studentSubmissions || [])[0];
  if (!s) throw new Error('La tarea no tiene entrega del alumno ficticio');
  return s;
}

/** Resumen de una entrega sin datos personales (el actorUserId se cambia por «alumno», «otro»). */
function describir_(s) {
  var yo = alumnoId_();
  var hist = (s.submissionHistory || []).map(function (h) {
    if (h.stateHistory) {
      var e = h.stateHistory;
      return 'estado ' + e.state + ' ' + e.stateTimestamp + ' por ' + (e.actorUserId === yo ? 'alumno' : 'otro');
    }
    if (h.gradeHistory) {
      var g = h.gradeHistory;
      return 'nota ' + g.gradeChangeType + ' ' + g.pointsEarned + '/' + g.maxPoints + ' ' + g.gradeTimestamp +
        ' por ' + (g.actorUserId === yo ? 'alumno' : 'otro');
    }
    return JSON.stringify(h);
  });
  var adj = ((s.assignmentSubmission || {}).attachments || []).map(function (a) {
    return a.link ? 'enlace ' + a.link.url : a.driveFile ? 'archivo de Drive' : 'otro adjunto';
  });
  return 'state ' + s.state + '; late ' + !!s.late + '; draftGrade ' + s.draftGrade + '; assignedGrade ' + s.assignedGrade +
    '; adjuntos: ' + (adj.join(', ') || 'ninguno') + '; historial: ' + (hist.join(' → ') || 'vacío');
}

/** Mañana a las 23:59 hora de Madrid (la API quiere la fecha y la hora en UTC). */
function manana2359_() {
  var hoy = Utilities.formatDate(new Date(Date.now() + 864e5), 'Europe/Madrid', 'yyyy-MM-dd');
  var desfase = Utilities.formatDate(new Date(Date.now() + 864e5), 'Europe/Madrid', 'XXX');
  return new Date(hoy + 'T23:59:00' + desfase);
}

function resultados_() {
  try { return JSON.parse(props_().getProperty('PRUEBA_RESULTADOS') || '[]'); } catch (e) { return []; }
}

/** Ejecuta un paso, lo registra y lo guarda (ok y detalle, o el error de la API). Nunca corta la secuencia. */
function intentar_(paso, fn) {
  var r = { paso: paso, cuando: new Date().toISOString() };
  try { r.ok = true; r.detalle = String(fn()); } catch (e) { r.ok = false; r.detalle = String(e && e.message || e); }
  Logger.log((r.ok ? 'OK  ' : 'ERR ') + paso + ' — ' + r.detalle);
  var lista = resultados_();
  lista.push(r);
  while (lista.length > 1 && JSON.stringify(lista).length > 8500) lista.shift(); /* una propiedad admite ~9 KB */
  props_().setProperty('PRUEBA_RESULTADOS', JSON.stringify(lista));
  return r;
}
