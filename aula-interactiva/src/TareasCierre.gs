/**
 * TareasCierre.gs — Cierre automático de las tareas de Classroom al vencer el plazo, con prórrogas individuales.
 *
 * Disparador «cerrarTareasVencidas» cada hora (se crea solo al abrir el docente la URL; resultado de la última vuelta
 * en la propiedad CIERRE_ULTIMA). Por cada tarea abierta cuyo vencimiento ya ha pasado:
 *   1. Lee por última vez sus entregas de Classroom (sincronizarTarea_), por si alguien entregó justo antes. Si Classroom
 *      falla, la tarea se deja para la vuelta siguiente (salvo que haga más de un día que venció).
 *   2. A cada alumno activo del grupo cuyo vencimiento (el suyo, con prórroga) ya ha pasado y que no tiene una entrega
 *      válida (sin entregar, o anulada a tiempo y no vuelta a entregar) le anota CERRADA_POR_PLAZO (origen «aula», fecha
 *      = su vencimiento) con la nota congelada: se califica como entregada aunque Classroom diga «No entregada».
 *   3. Si ya no queda nadie con prórroga pendiente, la tarea pasa a «cerrada» (bloquea sus retos a todo el grupo y ya no
 *      se sincroniza con Classroom).
 * Por lotes: deja de empezar tareas nuevas al pasar LIMITE_CIERRE_MS (Apps Script corta a los 6 minutos); las que
 * quedan, en la vuelta siguiente. Todo es idempotente (anotarEntrega_ no repite filas).
 * Aunque el disparador aún no haya pasado, los retos ya se bloquean al vencer (estadoEntregaTarea_ con la hora actual).
 *
 * Prórroga de un alumno: fila PRORROGA (origen «docente») en HISTORIAL_ENTREGAS con el nuevo vencimiento en «detalle»
 * (vacío = se quita); manda la última. Se da en «Tareas» → «Tareas de este grupo» (prorrogaTarea).
 */
var ESTADO_CERRADA_PLAZO = 'CERRADA_POR_PLAZO';
var ESTADO_PRORROGA = 'PRORROGA';
var LIMITE_CIERRE_MS = 4.5 * 60 * 1000;
var MARGEN_CLASSROOM_CIERRE_MS = 24 * 3600 * 1000;

/** Filas PRORROGA ordenadas por fecha (y por orden en la hoja si empatan). */
function filasProrroga_(filas) {
  return filas.filter(function (f) { return f.estado === ESTADO_PRORROGA; })
    .map(function (f, i) { return { f: f, i: i, ms: new Date(f.fecha).getTime() }; })
    .sort(function (a, b) { return a.ms - b.ms || a.i - b.i; })
    .map(function (x) { return x.f; });
}

/** Vencimiento (ISO) de un alumno en una tarea: el de su última prórroga, si la tiene; si no, el de la tarea. */
function vencimientoAlumno_(t, filas) {
  var p = filasProrroga_(filas).pop(), v = p ? String(p.detalle || '') : '';
  return v && !isNaN(new Date(v).getTime()) ? new Date(v).toISOString() : (t.vencimiento || '');
}

/** { alu_id: vencimiento ISO } de los alumnos con prórroga en una tarea (hist: HISTORIAL_ENTREGAS, si ya se ha leído). */
function prorrogasTarea_(tareaId, hist) {
  var por = {}, r = {};
  (hist || leer_('HISTORIAL_ENTREGAS')).forEach(function (f) {
    if (f.tarea_id === tareaId && f.estado === ESTADO_PRORROGA) (por[f.alu_id] = por[f.alu_id] || []).push(f);
  });
  Object.keys(por).forEach(function (a) {
    var v = vencimientoAlumno_({ vencimiento: '' }, por[a]);
    if (v) r[a] = v;
  });
  return r;
}

/** Global para el disparador de cada hora (y para probar desde el editor): cierra las tareas vencidas. */
function cerrarTareasVencidas() {
  exigirDocente_();
  var res = cerrarTareasVencidas_({});
  try { PropertiesService.getScriptProperties().setProperty('CIERRE_ULTIMA', ahora_() + ' · ' + JSON.stringify(res)); } catch (e) { /* solo informativo */ }
  return res;
}

/**
 * Cierra las tareas abiertas ya vencidas (todas, o la de { tarea_id }). { limiteMs }: tiempo a partir del cual no se
 * empieza otra tarea (por defecto LIMITE_CIERRE_MS). Devuelve { tareas, cerradas, alumnos, pendientes, errores }:
 * tareas revisadas, tareas que pasan a «cerrada», alumnos cerrados por plazo, tareas que quedan para otra vuelta.
 */
function cerrarTareasVencidas_(op) {
  op = op || {};
  var inicio = new Date().getTime(), limite = op.limiteMs != null ? op.limiteMs : LIMITE_CIERRE_MS, ahora = ahoraMs_();
  var grupos = {};
  leer_('GRUPOS').forEach(function (g) { grupos[g.grupo_id] = g; });
  /* Antes de cerrar, el plazo que tiene ahora en Classroom (el docente puede haberlo alargado allí; TareasAlDia.gs) */
  var dia = ponerAlDiaTareas_({ vencidas: true });
  var tareas = leer_('TAREAS').filter(function (t) {
    var v = new Date(t.vencimiento).getTime();
    return t.tarea_id && t.estado === 'abierta' && t.en_classroom !== TAREA_BORRADA && !isNaN(v) && v <= ahora && (!op.tarea_id || t.tarea_id === op.tarea_id);
  });
  var res = { tareas: 0, cerradas: 0, alumnos: 0, pendientes: 0, errores: [] };
  tareas.forEach(function (t) {
    if (res.tareas > 0 && new Date().getTime() - inicio > limite) { res.pendientes++; return; }
    res.tareas++;
    /* Sin saber su plazo de Classroom no se cierra (salvo que haga más de un día que venció) */
    if (dia.fallos[t.tarea_id] && ahora - new Date(t.vencimiento).getTime() < MARGEN_CLASSROOM_CIERRE_MS) {
      res.errores.push(t.tarea_id + ': Classroom: ' + dia.fallos[t.tarea_id]); res.pendientes++; return;
    }
    try {
      var r = cerrarTarea_(t, grupos[t.grupo_id], ahora);
      res.alumnos += r.alumnos;
      if (r.cerrada) res.cerradas++;
      if (r.error) { res.errores.push(t.tarea_id + ': ' + r.error); res.pendientes++; }
    } catch (err) { res.errores.push(t.tarea_id + ': ' + (err && err.message || err)); res.pendientes++; }
  });
  return res;
}

/** Cierra una tarea vencida (ver arriba). Devuelve { alumnos, cerrada, error }. */
function cerrarTarea_(t, grupo, ahora) {
  /* Última lectura de Classroom, fuera del bloqueo */
  if (t.coursework_id && grupo && grupo.classroom_id) {
    try { sincronizarTarea_(t, grupo); } catch (err) {
      if (ahora - new Date(t.vencimiento).getTime() < MARGEN_CLASSROOM_CIERRE_MS) return { alumnos: 0, cerrada: false, error: 'Classroom: ' + (err && err.message || err) };
    }
  }
  var hist = leer_('HISTORIAL_ENTREGAS').filter(function (f) { return f.tarea_id === t.tarea_id; });
  var alumnos = leer_('ALUMNADO').filter(function (a) { return a.alu_id && a.grupo_id === t.grupo_id && a.activo !== 'no'; });
  var retos = retosDeTarea_(t), costes = null, crit = null, cambios = [], quedan = 0;
  alumnos.forEach(function (a) {
    var e = estadoEntregaTarea_(t, hist.filter(function (f) { return f.alu_id === a.alu_id; }));
    var v = new Date(e.vencimiento).getTime();
    if (!isNaN(v) && v > ahora) { quedan++; return; }
    if (e.estado !== 'sin_entregar' && e.estado !== 'anulada') return;
    costes = costes || costesPistas_(); crit = crit || criteriosRetosLab_(t.rec_id);
    var n = notaTareaAlumno_(a.alu_id, t.rec_id, retos, costes, crit);
    cambios.push({ alu_id: a.alu_id, tarea_id: t.tarea_id, estado: ESTADO_CERRADA_PLAZO, fecha: e.vencimiento, origen: 'aula', nota: n.nota, detalle: n.detalle });
  });
  var nuevas = cambios.length ? anotarEntrega_(cambios) : 0;
  /* Notas por criterio de la tarea y de su SdA (NotasCriterio.gs): los retos sin hacer ya cuentan 0 */
  if (nuevas) recalcularNotasTareas_(cambios.map(function (c) { return c.alu_id; }));
  if (nuevas) recalcularAnalisisSeguro_([t.tarea_id]);
  /* Última vez que se mira: repasa también las de quien ya entregó, por si al anotar su entrega no se pudieron guardar */
  if (!quedan && hist.length) recalcularNotasTareas_(hist.map(function (f) { return f.alu_id; }));
  if (!quedan) conBloqueo_(function () { guardarFila_('TAREAS', ['tarea_id'], { tarea_id: t.tarea_id, estado: 'cerrada' }); });
  return { alumnos: nuevas, cerrada: !quedan };
}

/** Crea el disparador de cada hora si no existe (se llama al abrir el docente la URL; idempotente). */
function asegurarDisparadorCierre_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('DISPARADOR_CIERRE') === 'sí') return;
  var hay = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'cerrarTareasVencidas'; });
  if (!hay) ScriptApp.newTrigger('cerrarTareasVencidas').timeBased().everyHours(1).create();
  p.setProperty('DISPARADOR_CIERRE', 'sí');
}

/** Prórrogas de una tarea para el panel: [{ alu_id, nombre, vencimiento }], por nombre. */
function listaProrrogas_(t, hist, alumnado) {
  var p = prorrogasTarea_(t.tarea_id, hist), nombres = {};
  (alumnado || leer_('ALUMNADO')).forEach(function (a) { nombres[a.alu_id] = a.nombre || a.alu_id; });
  return Object.keys(p).filter(function (a) { return p[a] !== t.vencimiento; })
    .map(function (a) { return { alu_id: a, nombre: nombres[a] || a, vencimiento: p[a] }; })
    .sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
}

/**
 * Panel docente: da o quita la prórroga de un alumno en una tarea. { tarea_id, alu_id, vencimiento } con el
 * vencimiento «AAAA-MM-DDTHH:MM» en hora local, futuro y posterior al de la tarea; vacío = sin prórroga (vuelve al de
 * la tarea). Una tarea ya cerrada vuelve a «abierta» para que el alumno pueda seguir. Classroom no admite plazos por
 * alumno: allí sigue la fecha de la tarea y su entrega saldrá «con retraso». Devuelve las prórrogas de la tarea.
 */
function prorrogaTarea(d) {
  exigirDocente_();
  d = d || {};
  var id = idSeguro_(d.tarea_id), alu = idSeguro_(d.alu_id);
  var t = leer_('TAREAS').filter(function (x) { return x.tarea_id === id; })[0];
  if (!t) throw new Error('Tarea desconocida.');
  if (!leer_('ALUMNADO').some(function (a) { return a.alu_id === alu && a.grupo_id === t.grupo_id; })) throw new Error('Ese alumno no es de este grupo.');
  var v = '';
  if (d.vencimiento) {
    v = vencimientoTarea_(d.vencimiento);
    if (t.vencimiento && new Date(v).getTime() <= new Date(t.vencimiento).getTime()) throw new Error('La prórroga tiene que acabar después del plazo de la tarea.');
  }
  var res = conBloqueo_(function () {
    var hist = leer_('HISTORIAL_ENTREGAS'), previas = filasProrroga_(hist.filter(function (f) { return f.alu_id === alu && f.tarea_id === id; }));
    /* La fecha de la fila es la de ahora, siempre posterior a la última prórroga (así manda y no se confunde con ella) */
    var ms = ahoraMs_(), ult = previas.length ? new Date(previas[previas.length - 1].fecha).getTime() : NaN;
    if (!isNaN(ult) && ms <= ult) ms = ult + 1;
    anotarEntrega_({ alu_id: alu, tarea_id: id, estado: ESTADO_PRORROGA, fecha: new Date(ms).toISOString(), origen: 'docente', detalle: v });
    if (v && t.estado === 'cerrada') guardarFila_('TAREAS', ['tarea_id'], { tarea_id: id, estado: 'abierta' });
    return { tarea_id: id, prorrogas: listaProrrogas_(t, leer_('HISTORIAL_ENTREGAS')) };
  });
  /* Con la prórroga, un cierre por plazo anterior deja de contar: sus notas por criterio se quitan hasta el nuevo cierre */
  recalcularNotasTareas_([alu]);
  recalcularAnalisisSeguro_([id]);
  return res;
}
