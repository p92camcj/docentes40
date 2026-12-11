/**
 * Tareas.gs — Base de las tareas con plazo (sin interfaz todavía): plazo por defecto, ajustes del docente,
 * historial de entregas (solo se añade) y mapa reto → criterios o saberes de las tareas.
 *
 * Hojas (Hojas.gs): TAREAS, RETOS_CRITERIOS, HISTORIAL_ENTREGAS y AJUSTES.
 * Fechas en ISO (UTC); los días y las horas se cuentan en la zona del script (zonaHoraria_, DefensasCitas.gs).
 */

/** Ajustes y sus valores por defecto. hora_cierre: a qué hora vence una tarea; hora_informe: la del informe automático. */
var AJUSTES_POR_DEFECTO = { hora_cierre: '23:59', hora_informe: '15:00' };
var RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
var ORIGENES_ENTREGA = ['classroom', 'aula', 'docente'];

/** Valor de un ajuste (el de la hoja AJUSTES si es válido; si no, el de por defecto). */
function ajuste_(clave) {
  if (!AJUSTES_POR_DEFECTO.hasOwnProperty(clave)) throw new Error('Ajuste desconocido: ' + clave);
  var f = buscarFila_('AJUSTES', ['clave'], { clave: clave });
  var v = f ? String(f.valor).trim() : '';
  return RE_HORA.test(v) ? v : AJUSTES_POR_DEFECTO[clave];
}

/** Valida y normaliza un ajuste («HH:MM»; «7:05» pasa a «07:05»). Lanza error si no es válido. */
function validarAjuste_(clave, valor) {
  if (!AJUSTES_POR_DEFECTO.hasOwnProperty(clave)) throw new Error('Ajuste desconocido: ' + clave);
  var v = String(valor == null ? '' : valor).trim();
  if (/^\d:\d\d$/.test(v)) v = '0' + v;
  if (!RE_HORA.test(v)) throw new Error('Hora no válida (HH:MM): ' + valor);
  return v;
}

/** Guarda un ajuste (las dos son horas «HH:MM»). */
function guardarAjuste_(clave, valor) {
  var v = validarAjuste_(clave, valor);
  conBloqueo_(function () { guardarFila_('AJUSTES', ['clave'], { clave: clave, valor: v, actualizado: ahora_() }); });
  return v;
}

/** Panel docente: horas de cierre de las tareas y del envío automático de informes (el disparador que las usa, aparte). */
function ajustesTareas() {
  exigirDocente_();
  return { hora_cierre: ajuste_('hora_cierre'), hora_informe: ajuste_('hora_informe'),
    por_defecto: { hora_cierre: AJUSTES_POR_DEFECTO.hora_cierre, hora_informe: AJUSTES_POR_DEFECTO.hora_informe } };
}

/** Guarda las dos horas del panel; si alguna no es válida no se guarda ninguna. Devuelve lo guardado. */
function guardarAjustesTareas(d) {
  exigirDocente_();
  d = d || {};
  var claves = ['hora_cierre', 'hora_informe'], validos = {};
  claves.forEach(function (k) { validos[k] = validarAjuste_(k, d[k]); });
  claves.forEach(function (k) { guardarAjuste_(k, validos[k]); });
  return validos;
}

/**
 * Plazo por defecto de una tarea que se abre en «apertura» (Date, ISO o milisegundos): el segundo domingo siguiente
 * (el primer domingo estrictamente posterior al día de apertura, más una semana) a la hora de cierre (23:59 por
 * defecto), en hora local. Los días se cuentan en el calendario local, así que el fin de mes, el de año y los cambios
 * de hora no lo mueven. Devuelve el instante en ISO.
 */
function plazoPorDefecto_(apertura) {
  var a = new Date(apertura);
  if (isNaN(a.getTime())) throw new Error('Fecha de apertura no válida');
  var tz = zonaHoraria_(), t = Utilities.formatDate(a, tz, 'yyyy-MM-dd HH:mm');
  var y = +t.slice(0, 4), m = +t.slice(5, 7) - 1, d = +t.slice(8, 10);
  var semana = new Date(Date.UTC(y, m, d)).getUTCDay();
  var primero = (7 - semana) % 7 || 7;
  var fecha = new Date(Date.UTC(y, m, d + primero + 7)).toISOString().slice(0, 10);
  return Utilities.parseDate(fecha + ' ' + ajuste_('hora_cierre'), tz, 'yyyy-MM-dd HH:mm').toISOString();
}

/**
 * Añade al historial de entregas uno o varios cambios { alu_id, tarea_id, estado, fecha, origen }. Nunca cambia ni
 * borra filas; un cambio que ya está (mismo alumno, tarea, estado y fecha) no se repite, así que volver a leer el
 * historial de Classroom no duplica nada. Devuelve cuántas filas ha añadido.
 */
function anotarEntrega_(cambios) {
  var lista = (Array.isArray(cambios) ? cambios : [cambios]).map(function (c) {
    var f = new Date(c.fecha || ahora_());
    if (isNaN(f.getTime())) throw new Error('Fecha no válida en el historial de entregas');
    var o = { alu_id: textoSeguro_(c.alu_id, 40), tarea_id: textoSeguro_(c.tarea_id, 80), estado: textoSeguro_(c.estado, 40),
      fecha: f.toISOString(), origen: String(c.origen || '') };
    if (!o.alu_id || !o.tarea_id || !o.estado) throw new Error('Faltan el alumno, la tarea o el estado');
    if (ORIGENES_ENTREGA.indexOf(o.origen) < 0) throw new Error('Origen no válido: ' + o.origen);
    return o;
  });
  var claves = ['alu_id', 'tarea_id', 'estado', 'fecha'];
  return conBloqueo_(function () {
    var idx = indiceFilas_('HISTORIAL_ENTREGAS', claves), nuevas = [];
    lista.forEach(function (o) {
      var k = clave_(claves.map(function (c) { return o[c]; }));
      if (!idx[k]) { idx[k] = -1; nuevas.push(o); }
    });
    guardarFilas_('HISTORIAL_ENTREGAS', claves, nuevas);
    return nuevas.length;
  });
}

/** Criterios o saberes de cada reto de un lab en las tareas: { reto: [códigos] } (sin pesos). */
function retosCriteriosDe_(recId) {
  var m = {};
  leer_('RETOS_CRITERIOS').forEach(function (f) {
    if (f.rec_id !== recId || f.reto === '' || !f.criterio) return;
    (m[f.reto] = m[f.reto] || []);
    if (m[f.reto].indexOf(f.criterio) < 0) m[f.reto].push(f.criterio);
  });
  return m;
}
