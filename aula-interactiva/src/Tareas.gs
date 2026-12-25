/**
 * Tareas.gs — Base de las tareas con plazo: plazo por defecto, ajustes del docente,
 * historial de entregas (solo se añade) y mapa reto → criterios o saberes de las tareas.
 * En el panel: las horas de los ajustes, en «Grupos»; los criterios de cada reto, en «SdA y sesiones».
 *
 * Hojas (Hojas.gs): TAREAS, RETOS_CRITERIOS, HISTORIAL_ENTREGAS y AJUSTES.
 * Fechas en ISO (UTC); los días y las horas se cuentan en la zona del script (zonaHoraria_, DefensasCitas.gs).
 */

/**
 * Ajustes y sus valores por defecto. hora_cierre: a qué hora vence una tarea; hora_informe: la del informe automático.
 * Profesor particular (Tutor.gs): tutor_activo, el interruptor general; tutor_preguntas_semana, por persona;
 * tutor_tope_semana, euros por semana entre todos; tutor_modelo, el modelo de Claude; tutor_euros_dolar, a cuántos euros
 * se cuenta cada dólar que cobra la API (prudente: con el IVA y un margen; no se pone al día solo).
 */
var AJUSTES_POR_DEFECTO = { hora_cierre: '23:59', hora_informe: '15:00', tutor_activo: 'no', tutor_preguntas_semana: '20', tutor_tope_semana: '2',
  tutor_modelo: 'claude-haiku-5-5', tutor_euros_dolar: '1.2' };
/** Los que son números, con sus límites, los que son sí o no y los de una lista; los demás son horas «HH:MM». */
var AJUSTES_NUMERO = { tutor_preguntas_semana: { min: 0, max: 200, entero: true }, tutor_tope_semana: { min: 0, max: 50 }, tutor_euros_dolar: { min: 0.5, max: 3 } };
var AJUSTES_SI_NO = { tutor_activo: true };
/** Solo modelos con precio conocido: sin él no se podría contar el gasto. */
var AJUSTES_LISTA = { tutor_modelo: function () { return Object.keys(PRECIOS_TUTOR); } };
var RE_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
var ORIGENES_ENTREGA = ['classroom', 'aula', 'docente'];

/** Valor de un ajuste (el de la hoja AJUSTES si es válido; si no, el de por defecto). */
function ajuste_(clave) { return ajustes_([clave])[clave]; }
/** Lo mismo para varios, con una sola lectura: { clave: valor }. */
function ajustes_(claves) {
  claves.forEach(function (k) { if (!AJUSTES_POR_DEFECTO.hasOwnProperty(k)) throw new Error('Ajuste desconocido: ' + k); });
  var filas = buscarFilas_('AJUSTES', ['clave'], claves.map(function (k) { return { clave: k }; })), r = {};
  claves.forEach(function (k, i) {
    try { r[k] = validarAjuste_(k, filas[i] && filas[i].valor); } catch (e) { r[k] = AJUSTES_POR_DEFECTO[k]; }
  });
  return r;
}

/** Valida y normaliza un ajuste («7:05» pasa a «07:05», «2,5» a «2.5», «si» a «sí»). Lanza error si no es válido. */
function validarAjuste_(clave, valor) {
  if (!AJUSTES_POR_DEFECTO.hasOwnProperty(clave)) throw new Error('Ajuste desconocido: ' + clave);
  var v = String(valor == null ? '' : valor).trim();
  if (AJUSTES_SI_NO[clave]) {
    if (!/^(sí|si|no)$/i.test(v)) throw new Error('Tiene que ser «sí» o «no»: ' + valor);
    return /^no$/i.test(v) ? 'no' : 'sí';
  }
  if (AJUSTES_LISTA[clave]) {
    var valen = AJUSTES_LISTA[clave]();
    if (valen.indexOf(v) < 0) throw new Error('Tiene que ser uno de estos: ' + valen.join(', ') + '.');
    return v;
  }
  var l = AJUSTES_NUMERO[clave];
  if (l) {
    var n = Number(v.replace(',', '.'));
    if (!v || isNaN(n) || n < l.min || n > l.max || (l.entero && n !== Math.floor(n))) {
      throw new Error('Número no válido (' + (l.entero ? 'entero ' : '') + 'de ' + l.min + ' a ' + l.max + '): ' + valor);
    }
    return String(n);
  }
  if (/^\d:\d\d$/.test(v)) v = '0' + v;
  if (!RE_HORA.test(v)) throw new Error('Hora no válida (HH:MM): ' + valor);
  return v;
}

/** Guarda un ajuste (validado). */
function guardarAjuste_(clave, valor) {
  var v = validarAjuste_(clave, valor);
  conBloqueo_(function () { guardarFila_('AJUSTES', ['clave'], { clave: clave, valor: v, actualizado: ahora_() }); });
  return v;
}

/** Panel docente: horas de cierre de las tareas y de la devolución automática con sus informes (DevolucionClassroom.gs). */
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
      fecha: f.toISOString(), origen: String(c.origen || ''),
      /* Nota de la tarea congelada al entregar (TareasBloqueo.gs) */
      nota: textoSeguro_(c.nota, 10), detalle: textoSeguro_(c.detalle, 1000) };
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

/**
 * Criterios o saberes marcados a mano en cada reto de un lab: { reto: [códigos] } (sin pesos). Un reto aparece si tiene
 * alguna fila; la marca NINGUNO_CRITERIO («-») = «a mano, sin ninguno» (lista vacía, pero no vuelve a lo automático).
 */
var NINGUNO_CRITERIO = '-';
function retosCriteriosDe_(recId) {
  var m = {};
  leer_('RETOS_CRITERIOS').forEach(function (f) {
    if (f.rec_id !== recId || f.reto === '' || !f.criterio) return;
    (m[f.reto] = m[f.reto] || []);
    if (f.criterio !== NINGUNO_CRITERIO && m[f.reto].indexOf(f.criterio) < 0) m[f.reto].push(f.criterio);
  });
  return m;
}

/**
 * Criterios finales de cada reto de un lab (una sola fuente para tareas, notas y defensas): los marcados a mano si el
 * reto tiene alguno (o la marca «ninguno»); si no, los automáticos (actividad o SdA de las sesiones que usan el lab,
 * con sus excepciones; mapaRetosCriterios_). Además, los retos propios evaluables del lab, por su reto_id. { reto: { criterios: [códigos], auto: true|false } }.
 */
function criteriosFinalesLab_(recId, mapa) {
  mapa = mapa || mapaRetosCriterios_();
  var m = retosCriteriosDe_(recId), r = {}, n = labDe_(recId).retos;
  var poner = function (i) {
    var aMano = m.hasOwnProperty(String(i)), auto = mapa[recId + ':' + i];
    r[i] = { criterios: aMano ? m[String(i)].slice() : (auto ? auto.criterios.slice() : []), auto: !aMano };
  };
  for (var i = 0; i < n; i++) poner(i);
  evaluablesLab_(recId).forEach(function (x) { poner(x.reto_id); });
  return r;
}
/** Solo las listas: { reto: [códigos] }. */
function criteriosRetosLab_(recId, mapa) {
  var f = criteriosFinalesLab_(recId, mapa), r = {};
  Object.keys(f).forEach(function (i) { r[i] = f[i].criterios; });
  return r;
}
/** El mapa reto → criterios (mapaRetosCriterios_) con los criterios finales (lo marcado a mano manda). */
function mapaRetosCriteriosFinal_() {
  var mapa = mapaRetosCriterios_();
  labsConRetos_().forEach(function (rec) {
    var f = criteriosFinalesLab_(rec, mapa);
    Object.keys(f).forEach(function (i) { var k = rec + ':' + i; if (mapa[k]) mapa[k].criterios = f[i].criterios.slice(); });
  });
  return mapa;
}

/**
 * Códigos que se pueden asociar a los retos de un lab: los de la SdA (SDA.criterios) y de sus actividades
 * (ACTIVIDADES.criterios) de cada sesión que usa el lab, sin repetir y en orden de aparición. El texto sale de
 * CRITERIOS; un código que no está ahí (un saber, por ejemplo) va sin texto. [{ codigo, texto, tipo, sda }]
 */
function opcionesCriteriosLab_(recId) {
  var ids = [];
  leer_('SESIONES').forEach(function (s) {
    if (listaCodigos_(s.recursos).indexOf(recId) >= 0 && ids.indexOf(s.sda_id) < 0) ids.push(s.sda_id);
  });
  if (!ids.length) return [];
  var sdas = leer_('SDA'), acts = leer_('ACTIVIDADES'), crit = leer_('CRITERIOS'), lista = [], vistos = {};
  ids.forEach(function (id) {
    var sda = sdas.filter(function (x) { return x.sda_id === id; })[0], cods = listaCodigos_(sda && sda.criterios);
    acts.forEach(function (a) { if (a.sda_id === id) cods = cods.concat(listaCodigos_(a.criterios)); });
    cods.forEach(function (c) {
      if (vistos[c]) return;
      vistos[c] = true;
      var cr = crit.filter(function (x) { return x.codigo === c && (!sda || !x.materia_key || !sda.materia_key || x.materia_key === sda.materia_key); })[0];
      lista.push({ codigo: c, texto: cr ? cr.texto : '', tipo: cr ? 'criterio' : 'saber', sda: sda ? sda.titulo : id });
    });
  });
  return lista;
}

/** Labs con retos que admiten tareas de Classroom: [{ id, titulo, retos }]. */
function labsTareas_() {
  return labsConPistas_().map(function (rec) { return { id: rec, titulo: tituloRecurso_(rec), retos: CATALOGO[rec].retos }; });
}
function labTareaSeguro_(rec) {
  rec = String(rec == null ? '' : rec).trim();
  if (labsConPistas_().indexOf(rec) < 0) throw new Error('Lab no válido.');
  return rec;
}

/** Labs cuyos retos se pueden asociar a criterios: los de las tareas y los test propios (propio: 'test'). */
function labsCriterios_() {
  return labsConRetos_().map(function (rec) { var cfg = labDe_(rec); return { id: rec, titulo: tituloRecurso_(rec), retos: cfg.retos, propio: cfg.propio ? cfg.tipo : '' }; });
}
function labCriteriosSeguro_(rec) {
  rec = String(rec == null ? '' : rec).trim();
  if (labsConRetos_().indexOf(rec) < 0) throw new Error('Lab no válido.');
  return rec;
}

/**
 * Panel docente: los retos de un lab con sus criterios o saberes guardados en RETOS_CRITERIOS y las opciones (las de
 * las SdA de sus sesiones). Sin pesos. Sin lab, el primero.
 */
function retosCriteriosTareas(recId) {
  exigirDocente_();
  var labs = labsCriterios_(), rec = recId ? labCriteriosSeguro_(recId) : labs[0].id, cfg = labDe_(rec), m = criteriosFinalesLab_(rec);
  var retos = [], nombres = cfg.propio ? enunciadosTest_(rec) : cfg.nombres || [];
  for (var i = 0; i < cfg.retos; i++) retos.push({ reto: i, n: i + 1, titulo: nombres[i] || 'Reto ' + (i + 1), criterios: m[i].criterios, auto: m[i].auto });
  /* Los retos propios evaluables, detrás: su «reto» es el reto_id */
  evaluablesLab_(rec).forEach(function (x) {
    retos.push({ reto: x.reto_id, n: 0, titulo: x.titulo, propio: true, sesion: x.sesion + 1, criterios: m[x.reto_id].criterios, auto: m[x.reto_id].auto });
  });
  return { labs: labs, lab: rec, titulo: tituloRecurso_(rec), opciones: opcionesCriteriosLab_(rec), retos: retos };
}

/**
 * Guarda los criterios o saberes de un reto: { rec_id, reto (índice desde 0, o el reto_id de un reto propio evaluable), criterios: [códigos] } o
 * { rec_id, reto, automatico: true } para volver a lo automático. Lo guardado sustituye a lo que tenía (también a lo
 * automático); una lista vacía se guarda como «ninguno». Cada código tiene que ser de la SdA de alguna sesión del lab
 * o estar ya en ese reto (marcado o automático). Devuelve { rec_id, reto, criterios, auto } tal como quedan.
 */
function guardarRetosCriteriosTareas(d) {
  exigirDocente_();
  d = d || {};
  var rec = labCriteriosSeguro_(d.rec_id), t = String(d.reto == null ? '' : d.reto).trim();
  var propio = evaluablesLab_(rec).some(function (x) { return x.reto_id === t; });
  if (!propio && (!/^\d+$/.test(t) || Number(t) >= labDe_(rec).retos)) throw new Error('Reto no válido.');
  var reto = propio ? t : String(Number(t)), validos = opcionesCriteriosLab_(rec).map(function (o) { return o.codigo; });
  var actuales = criteriosFinalesLab_(rec)[reto].criterios, lista = [];
  if (d.automatico === true) {
    conBloqueo_(function () { reemplazarRetoCriterios_(rec, reto, []); });
  } else {
    if (!Array.isArray(d.criterios)) throw new Error('Faltan los criterios.');
    d.criterios.forEach(function (c) {
      c = idSeguro_(c);
      if (validos.indexOf(c) < 0 && actuales.indexOf(c) < 0) throw new Error('No es un criterio ni un saber de la SdA de este lab: ' + c);
      if (lista.indexOf(c) < 0) lista.push(c);
    });
    conBloqueo_(function () { reemplazarRetoCriterios_(rec, reto, lista.length ? lista : [NINGUNO_CRITERIO]); });
  }
  /* Las notas por criterio de las tareas ya entregadas de este lab siguen al mapa nuevo (NotasCriterio.gs); los retos propios no van en tareas */
  if (!propio) recalcularNotasTareas_(alumnosConTareasDe_(rec));
  var f = criteriosFinalesLab_(rec)[reto];
  return { rec_id: rec, reto: propio ? reto : Number(reto), criterios: f.criterios, auto: f.auto };
}

/**
 * Deja en RETOS_CRITERIOS exactamente «lista» para ese reto: conserva las filas que siguen, vacía las que sobran (o
 * están repetidas) y reutiliza filas vacías antes de añadir al final. Llamar dentro de conBloqueo_.
 */
function reemplazarRetoCriterios_(rec, reto, lista) {
  var h = asegurarHoja_('RETOS_CRITERIOS'), cab = cabecera_('RETOS_CRITERIOS'), quedan = lista.slice(), sobran = [], vacias = [];
  leer_('RETOS_CRITERIOS').forEach(function (f) {
    if (f.rec_id === rec && f.reto === reto) {
      var j = f.criterio ? quedan.indexOf(f.criterio) : -1;
      if (j >= 0) quedan.splice(j, 1); else sobran.push(f._fila);
    } else if (!f.rec_id && f.reto === '' && !f.criterio) vacias.push(f._fila);
  });
  var escribir = function (n, o) {
    h.getRange(n, 1, 1, cab.length).setNumberFormat('@').setValues([cab.map(function (c) { return o[c] == null ? '' : String(o[c]); })]);
  };
  sobran.concat(vacias).forEach(function (n, k) {
    var c = quedan.shift();
    if (c) escribir(n, { rec_id: rec, reto: reto, criterio: c });
    else if (k < sobran.length) escribir(n, {});
  });
  /* Se han reescrito filas a mano (sus claves cambian): lo leído y los índices de la hoja ya no valen */
  olvidarHoja_('RETOS_CRITERIOS', true);
  if (quedan.length) guardarFilas_('RETOS_CRITERIOS', ['rec_id', 'reto', 'criterio'],
    quedan.map(function (c) { return { rec_id: rec, reto: reto, criterio: c }; }));
}
