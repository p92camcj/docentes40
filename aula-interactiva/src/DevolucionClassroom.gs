/**
 * DevolucionClassroom.gs — Devolver una tarea en Classroom (sin nota) con su anuncio, a mano y de forma automática.
 *
 * Decisión de Julio (12-12-2026, DUKAS.md): Classroom sin puntuación. Al publicar los informes de una tarea el aula
 *   1. marca la tarea como devuelta (TAREAS.devuelta: desde entonces cada alumno con la entrega congelada ve su informe
 *      formativo en el aula, InformeAlumno.gs);
 *   2. devuelve en Classroom (`return`, sin assignedGrade) la entrega de cada uno de esos alumnos, para que le llegue el
 *      aviso de Classroom; las que ya están RETURNED no se tocan;
 *   3. marca sus filas de NOTAS de la tarea con enviada_classroom «sí» (su informe ha llegado a Classroom);
 *   4. publica UNA vez el anuncio de la clase «La tarea «…» ya está revisada: mira tu informe en el aula virtual» con el
 *      enlace al aula (TAREAS.anuncio_id; la API no permite comentarios en la entrega);
 *   5. genera o rehace el PDF de cada informe (InformePdf.gs). El PDF no se adjunta a la entrega de Classroom: el alumno
 *      lo abre desde su informe del aula (modifyAttachments está sin probar en el Taller; ver docs/CLASSROOM.md).
 * El resumen de la última vuelta va en TAREAS.devolucion (JSON: fecha, origen, devueltas, hechos, errores…) y el panel
 * lo enseña. Repetirlo no duplica nada: solo devuelve lo que no está RETURNED y el anuncio sale una vez.
 *
 * Cuándo: con «📣 Devolver y publicar informes» del panel (publicarInformesTarea, InformeAlumno.gs) y con el disparador
 * «devolverInformesPendientes» cada hora (se crea solo al abrir el docente la URL; resultado en DEVOLUCION_ULTIMA):
 *   - tarea sin devolver y sin devolución previa: se devuelve sola en su fecha (fechaDevolucionAuto_: el viernes
 *     siguiente al día de su vencimiento a la hora de informes, AJUSTES.hora_informe), si el docente no lo hizo antes.
 *     Si el docente la retiró, no se vuelve a devolver sola;
 *   - tarea ya devuelta: se completa lo que falte (errores, lo que quedó para otra vuelta, alumnos que han entregado o
 *     se han cerrado por plazo después: prórrogas). Con errores, como mucho MAX_REINTENTOS_DEVOLUCION vueltas seguidas.
 * Por lotes: no empieza otra tarea tras LIMITE_DEVOLUCION_MS y dentro de una tarea corta las devoluciones y los PDF.
 */
var LIMITE_DEVOLUCION_MS = 4.5 * 60 * 1000;
var MAX_REINTENTOS_DEVOLUCION = 5;
/* Errores que se guardan en TAREAS.devolucion (el resto solo se cuentan) */
var MAX_ERRORES_DEVOLUCION = 10;

/** Texto del anuncio de la clase al devolver una tarea. */
function textoAnuncioDevolucion_(t) {
  return 'La tarea «' + (t.titulo || tituloTareaPorDefecto_(t.rec_id, retosDeTarea_(t))) + '» ya está revisada: mira tu informe en el aula virtual.';
}

/**
 * Fecha (ISO) de la devolución automática de una tarea: el viernes siguiente al día (local) de su vencimiento, a la
 * hora de informes (AJUSTES.hora_informe). Un vencimiento en viernes pasa al viernes de la semana siguiente. '' si la
 * tarea no tiene vencimiento.
 */
function fechaDevolucionAuto_(t) {
  var v = new Date(t.vencimiento);
  if (!t.vencimiento || isNaN(v.getTime())) return '';
  var tz = zonaHoraria_(), s = Utilities.formatDate(v, tz, 'yyyy-MM-dd HH:mm');
  var y = +s.slice(0, 4), m = +s.slice(5, 7) - 1, d = +s.slice(8, 10);
  var semana = new Date(Date.UTC(y, m, d)).getUTCDay(), hasta = (5 - semana + 7) % 7 || 7;
  var fecha = new Date(Date.UTC(y, m, d + hasta)).toISOString().slice(0, 10);
  return Utilities.parseDate(fecha + ' ' + ajuste_('hora_informe'), tz, 'yyyy-MM-dd HH:mm').toISOString();
}

/** Resumen guardado de la última devolución de una tarea (TAREAS.devolucion), o null. */
function devolucionGuardada_(t) {
  var d = json_(t.devolucion, null);
  return d && typeof d === 'object' ? d : null;
}

/**
 * Alumnos activos del grupo que ven el informe de la tarea si está devuelta: los que tienen la entrega congelada
 * (entregada, anulada tarde o cerrada por plazo), como en informesDe_. hist: HISTORIAL_ENTREGAS ya leído (opcional).
 */
function alumnosConInformeTarea_(t, hist, alumnado) {
  if (!CATALOGO[t.rec_id] || !CATALOGO[t.rec_id].retos || (t.estado !== 'abierta' && t.estado !== 'cerrada')) return [];
  var por = {};
  (hist || leer_('HISTORIAL_ENTREGAS')).forEach(function (f) { if (f.tarea_id === t.tarea_id) (por[f.alu_id] = por[f.alu_id] || []).push(f); });
  return (alumnado || leer_('ALUMNADO')).filter(function (a) {
    return a.alu_id && a.grupo_id === t.grupo_id && a.activo !== 'no' && por[a.alu_id] &&
      ENTREGAS_CONGELADAS.indexOf(estadoEntregaTarea_(t, por[a.alu_id]).estado) >= 0;
  }).map(function (a) { return a.alu_id; });
}

/** Llama a un método del servicio avanzado por su nombre («return» es palabra reservada: a veces sale como return_). */
function llamarClassroom_(obj, metodo, args) {
  var f = obj[metodo] || obj[metodo + '_'];
  if (typeof f !== 'function') throw new Error('El servicio de Classroom no tiene el método ' + metodo + '.');
  return f.apply(obj, args);
}

/**
 * Devuelve en Classroom (sin nota) las entregas de los alumnos de «alus» que aún no están RETURNED. Las llamadas van
 * fuera del bloqueo. Devuelve { hechos: [alu_id ya devueltos o sin entrega en Classroom], devueltas, ya, sin_classroom,
 * sin_entregar (no la entregaron en Classroom: no se puede devolver),
 * errores: [{ alu_id, error }], pendientes }.
 */
function devolverEntregasClassroom_(t, grupo, alus, hasta) {
  var res = { hechos: [], devueltas: 0, ya: 0, sin_classroom: 0, sin_entregar: 0, errores: [], pendientes: 0 };
  if (!alus.length) return res;
  var entregas = [], token;
  do {
    var r = Classroom.Courses.CourseWork.StudentSubmissions.list(grupo.classroom_id, t.coursework_id, { pageSize: 100, pageToken: token });
    entregas = entregas.concat((r && r.studentSubmissions) || []);
    token = r && r.nextPageToken;
  } while (token);
  var mapa = alumnosClassroom_(grupo, false), porAlu = {};
  if (entregas.some(function (s) { return s.userId && !mapa[String(s.userId)]; })) mapa = alumnosClassroom_(grupo, true);
  entregas.forEach(function (s) { var a = mapa[String(s.userId || '')]; if (a) porAlu[a] = s; });
  var sub = Classroom.Courses.CourseWork.StudentSubmissions;
  alus.forEach(function (a) {
    var s = porAlu[a];
    /* Sin entrega en Classroom (el alumno ficticio del aula, o alguien que ya no está en la clase): nada que devolver */
    if (!s) { res.sin_classroom++; res.hechos.push(a); return; }
    if (s.state === 'RETURNED') { res.ya++; res.hechos.push(a); return; }
    if (Date.now() > hasta) { res.pendientes++; return; }
    try {
      llamarClassroom_(sub, 'return', [{}, grupo.classroom_id, t.coursework_id, s.id]);
      res.devueltas++; res.hechos.push(a);
    } catch (e) {
      /* Classroom puede negarse a devolver lo que no se entregó allí («Precondition check failed»): quien no la entregó
         en Classroom (subió capturas en el aula, cerrada por plazo, anulada) ve su informe en el aula y el anuncio */
      if (s.state !== 'TURNED_IN' && /precondition/i.test(String(e && e.message || e))) { res.sin_entregar++; res.hechos.push(a); return; }
      res.errores.push({ alu_id: a, error: 'Classroom: ' + String(e && e.message || e) + (s.state ? ' (en Classroom: ' + s.state + ')' : '') });
    }
  });
  return res;
}

/** Marca enviada_classroom «sí» en las filas de NOTAS de la tarea de esos alumnos (solo las que cambian). */
function marcarNotasEnviadas_(tareaId, alus) {
  if (!alus.length) return 0;
  return conBloqueo_(function () {
    var cambios = [];
    leer_('NOTAS').forEach(function (n) {
      if (n.tarea_id !== tareaId || n.def_id || alus.indexOf(n.alu_id) < 0 || n.enviada_classroom === 'sí') return;
      var o = { enviada_classroom: 'sí' };
      CLAVES_NOTAS_TAREA.forEach(function (c) { o[c] = n[c]; });
      cambios.push(o);
    });
    guardarFilas_('NOTAS', CLAVES_NOTAS_TAREA, cambios);
    return cambios.length;
  });
}

/**
 * Devuelve una tarea (ver arriba): devuelta, entregas de Classroom, NOTAS, anuncio y PDF. op: { origen: 'docente' |
 * 'auto', hasta: ms límite }. Idempotente. Devuelve el resumen que se guarda en TAREAS.devolucion (con pdf).
 */
function devolverTarea_(tareaId, op) {
  op = op || {};
  var hasta = op.hasta || Date.now() + LIMITE_DEVOLUCION_MS;
  var t = conBloqueo_(function () {
    var x = buscarFila_('TAREAS', ['tarea_id'], { tarea_id: tareaId });
    if (!x) throw new Error('Tarea desconocida.');
    if (!x.devuelta) { x.devuelta = ahora_(); guardarFila_('TAREAS', ['tarea_id'], { tarea_id: tareaId, devuelta: x.devuelta }); }
    return x;
  });
  var previa = devolucionGuardada_(t) || {};
  var grupo = leer_('GRUPOS').filter(function (g) { return g.grupo_id === t.grupo_id; })[0] || {};
  var alus = alumnosConInformeTarea_(t);
  var res = { fecha: ahora_(), origen: op.origen === 'auto' ? 'auto' : 'docente', alumnos: alus.length, devueltas: 0, ya: 0, sin_classroom: 0,
    hechos: [], errores: [], pendientes: 0, sin_entregar: 0, anuncio: t.anuncio_id ? 'ya' : '' };
  /* 1. Devolver en Classroom (sin nota) */
  if (t.coursework_id && grupo.classroom_id) {
    try {
      var c = devolverEntregasClassroom_(t, grupo, alus, hasta);
      ['devueltas', 'ya', 'sin_classroom', 'sin_entregar', 'pendientes'].forEach(function (k) { res[k] = c[k]; });
      res.hechos = c.hechos; res.errores = c.errores;
    } catch (e) { res.errores.push({ alu_id: '', error: 'Classroom: ' + String(e && e.message || e) }); }
  } else {
    res.hechos = alus.slice(); res.sin_classroom = alus.length;
  }
  /* 2. NOTAS: el informe de esos alumnos ya ha llegado a Classroom */
  try { marcarNotasEnviadas_(tareaId, res.hechos); } catch (e) { res.errores.push({ alu_id: '', error: 'NOTAS: ' + String(e && e.message || e) }); }
  /* 3. Anuncio de la clase, una sola vez por tarea y solo si alguien tiene informe */
  var anuncioId = t.anuncio_id || '';
  if (!anuncioId && alus.length && grupo.classroom_id && t.coursework_id) {
    try {
      var url = urlApp_(), an = Classroom.Courses.Announcements.create({ text: textoAnuncioDevolucion_(t), state: 'PUBLISHED',
        materials: url ? [{ link: { url: url } }] : [] }, grupo.classroom_id);
      if (!an || !an.id) throw new Error('Classroom no ha devuelto el anuncio.');
      anuncioId = String(an.id); res.anuncio = 'publicado';
    } catch (e) { res.anuncio = 'error'; res.errores.push({ alu_id: '', error: 'Anuncio: ' + String(e && e.message || e) }); }
  }
  /* 4. PDF de cada informe (InformePdf.gs), con el tiempo que quede */
  try { res.pdf = sincronizarPdfsTarea_(tareaId, hasta); } catch (e) { res.pdf = { generados: 0, retirados: 0, errores: [{ alu_id: '', error: String(e && e.message || e) }], pendientes: 0 }; }
  (res.pdf.errores || []).forEach(function (x) { res.errores.push({ alu_id: x.alu_id, error: 'PDF: ' + x.error }); });
  res.pendientes += res.pdf.pendientes || 0;
  res.n_errores = res.errores.length;
  res.errores = res.errores.slice(0, MAX_ERRORES_DEVOLUCION);
  res.completa = !res.n_errores && !res.pendientes;
  /* Vueltas seguidas sin completar (el disparador deja de reintentar en MAX_REINTENTOS_DEVOLUCION; el botón vuelve a 1) */
  res.intentos = res.completa ? 0 : (op.origen === 'auto' ? (Number(previa.intentos) || 0) + 1 : 1);
  var guardar = {};
  Object.keys(res).forEach(function (k) { if (k !== 'pdf') guardar[k] = res[k]; });
  guardar.pdf = { generados: res.pdf.generados, retirados: res.pdf.retirados, pendientes: res.pdf.pendientes };
  conBloqueo_(function () {
    guardarFila_('TAREAS', ['tarea_id'], { tarea_id: tareaId, anuncio_id: anuncioId, devolucion: JSON.stringify(guardar) });
  });
  res.devuelta = t.devuelta;
  return res;
}

/** ¿Le falta algo a una tarea ya devuelta? (alumnos con informe que no están en los hechos, o la última vuelta a medias) */
function devolucionIncompleta_(t, hist, alumnado) {
  var d = devolucionGuardada_(t);
  if (!d) return true;
  if (!d.completa) return (Number(d.intentos) || 0) < MAX_REINTENTOS_DEVOLUCION;
  var hechos = Array.isArray(d.hechos) ? d.hechos : [];
  return alumnosConInformeTarea_(t, hist, alumnado).some(function (a) { return hechos.indexOf(a) < 0; });
}

/** Global para el disparador de cada hora (y para probar desde el editor): devoluciones automáticas y pendientes. */
function devolverInformesPendientes() {
  exigirDocente_();
  var res = devolverInformesPendientes_({});
  try { PropertiesService.getScriptProperties().setProperty('DEVOLUCION_ULTIMA', ahora_() + ' · ' + JSON.stringify(res)); } catch (e) { /* solo informativo */ }
  return res;
}

/**
 * Devuelve solas las tareas que ya han llegado a su fecha (sin devolución previa) y completa las ya devueltas a las
 * que les falta algo. { limiteMs } como en el cierre. Devuelve { automaticas, completadas, pendientes, errores }.
 */
function devolverInformesPendientes_(op) {
  op = op || {};
  var inicio = Date.now(), limite = op.limiteMs != null ? op.limiteMs : LIMITE_DEVOLUCION_MS, ahora = ahoraMs_();
  var hist = leer_('HISTORIAL_ENTREGAS'), alumnado = leer_('ALUMNADO');
  var res = { automaticas: 0, completadas: 0, pendientes: 0, errores: [] }, hechas = 0;
  leer_('TAREAS').forEach(function (t) {
    if (!t.tarea_id || t.en_classroom === TAREA_BORRADA || (t.estado !== 'abierta' && t.estado !== 'cerrada')) return;
    var auto;
    if (!t.devuelta) {
      /* Retirada por el docente (ya tuvo devolución): no se vuelve a devolver sola */
      if (devolucionGuardada_(t)) return;
      var f = new Date(fechaDevolucionAuto_(t)).getTime();
      if (isNaN(f) || f > ahora || !alumnosConInformeTarea_(t, hist, alumnado).length) return;
      auto = true;
    } else {
      if (!devolucionIncompleta_(t, hist, alumnado)) return;
      auto = false;
    }
    if (hechas > 0 && Date.now() - inicio > limite) { res.pendientes++; return; }
    hechas++;
    try {
      var r = devolverTarea_(t.tarea_id, { origen: 'auto', hasta: inicio + limite });
      if (auto) res.automaticas++; else res.completadas++;
      if (!r.completa) res.pendientes++;
      r.errores.forEach(function (x) { res.errores.push(t.tarea_id + ': ' + x.error); });
    } catch (err) { res.errores.push(t.tarea_id + ': ' + (err && err.message || err)); res.pendientes++; }
  });
  return res;
}

/** Crea el disparador de cada hora si no existe (se llama al abrir el docente la URL; idempotente). */
function asegurarDisparadorDevolucion_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('DISPARADOR_DEVOLUCION') === 'sí') return;
  var hay = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'devolverInformesPendientes'; });
  if (!hay) ScriptApp.newTrigger('devolverInformesPendientes').timeBased().everyHours(1).create();
  p.setProperty('DISPARADOR_DEVOLUCION', 'sí');
}

/** Para el panel: resumen de la devolución con los nombres en los errores, y la fecha de la automática. */
function devolucionPanel_(t, nombres) {
  var d = devolucionGuardada_(t);
  if (d) d.errores = (d.errores || []).map(function (x) { return { alumno: x.alu_id ? nombres[x.alu_id] || x.alu_id : '', error: x.error }; });
  if (d) delete d.hechos;
  return { devolucion: d, devolucion_auto: fechaDevolucionAuto_(t), anunciada: !!t.anuncio_id };
}
