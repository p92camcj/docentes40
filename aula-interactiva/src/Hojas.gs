/**
 * Hojas.gs — Esquema del libro «Aula interactiva (datos)» y acceso a las tablas.
 * Columnas nuevas, siempre al final (asegurarHoja_ migra). Celdas en formato texto.
 */
var ESQUEMA = {
  GRUPOS: ['grupo_id', 'nombre', 'curso', 'classroom_id', 'es_taller', 'nivel', 'alumnos_ven_notas', 'creado'],
  ALUMNADO: ['alu_id', 'grupo_id', 'correo', 'nombre', 'activo', 'actualizado', 'novedades_vistas'],
  SDA: ['sda_id', 'titulo', 'curso', 'materia_key', 'materia', 'file_id', 'criterios', 'importada'],
  ACTIVIDADES: ['sda_id', 'act', 'titulo', 'tipo', 'sesiones', 'criterios', 'instrumentos'],
  CRITERIOS: ['materia_key', 'curso', 'codigo', 'ce', 'texto'],
  SESIONES: ['ses_id', 'sda_id', 'act', 'n', 'titulo', 'recursos', 'notas_docente', 'creada'],
  APERTURAS: ['grupo_id', 'ses_id', 'estado', 'abierta', 'cerrada'],
  PROGRESO: ['alu_id', 'rec_id', 'datos_json', 'local_json', 'retos', 'nota', 'actualizado'],
  INTENTOS: ['intento_id', 'alu_id', 'rec_id', 'fecha', 'respuesta', 'puntos', 'feedback', 'corregido_por', 'revisado_docente'],
  TAREAS_CLASSROOM: ['grupo_id', 'act', 'coursework_id', 'estado'],
  FORMULAS: ['formula_id', 'nombre', 'suelo', 'creada'],
  EVALUACIONES: ['eval_id', 'nombre', 'rec_id', 'formula_id', 'creada'],
  VALIDACIONES: ['eval_id', 'alu_id', 'practica', 'validacion', 'formula_id', 'nota', 'fecha', 'comentario'],
  ENTREGAS: ['alu_id', 'grupo_id', 'rec_id', 'fecha', 'texto', 'capturas', 'estado', 'nota', 'retos', 'revisada'],
  AVISOS: ['aviso_id', 'alu_id', 'grupo_id', 'rec_id', 'fecha', 'tipo', 'texto', 'capturas', 'pasos', 'entorno', 'estado',
    'respuestas', 'version', 'actualizado', 'visto_alumno', 'respuesta_alumno', 'issue', 'issue_sync'],
  /* Notas por criterio de las defensas (DefensasNotas.gs): una fila por alumno, def_id y criterio; detalle = el cálculo */
  NOTAS: ['alu_id', 'sda_id', 'criterio', 'nota', 'calculada', 'enviada_classroom', 'enviada_seneca', 'def_id', 'detalle', 'actualizado'],
  /* Defensas orales (Defensas.gs); resultados_publicados: { grupo_id: fecha } (DefensasNotas.gs) */
  DEFENSAS: ['def_id', 'nombre', 'grupos', 'retos_lab', 'duracion', 'margen', 'peso_retos', 'peso_preguntas', 'formula_id', 'publicada', 'creada',
    'retos_elegidos', 'n_fuertes', 'n_debiles', 'preguntas_reto', 'franjas', 'resultados_publicados'],
  /* empezada: cuándo se pulsó «Iniciar» (para avisar si se pasa del tiempo) */
  DEF_CITAS: ['def_id', 'alu_id', 'inicio', 'fin', 'estado', 'de_oficio', 'actualizado', 'empezada'],
  /* nota_defensa: 10 × validación (0 si no se presentó) */
  DEF_ALUMNO: ['def_id', 'alu_id', 'retos', 'preguntas', 'estrellas', 'resultado_retos', 'practica', 'nota', 'comentario', 'actualizado',
    'propuesta', 'resultado_lab', 'nota_defensa'],
  /* Excepciones del mapa reto → criterios (RetosCriterios.gs): ligado «sí» añade, «no» quita, vacío = automático */
  RETO_CRITERIOS: ['reto', 'criterio', 'ligado', 'actualizado']
};

var libroCache_ = null;

/** El libro de datos; se crea la primera vez en la carpeta del proyecto. */
function libro_() {
  if (libroCache_) return libroCache_;
  var p = PropertiesService.getScriptProperties(), id = p.getProperty(PROPIEDAD_LIBRO);
  if (id) { try { libroCache_ = SpreadsheetApp.openById(id); return libroCache_; } catch (e) { libroCache_ = null; } }
  return conBloqueo_(function () {
    id = p.getProperty(PROPIEDAD_LIBRO);
    if (id) { libroCache_ = SpreadsheetApp.openById(id); return libroCache_; }
    var l = SpreadsheetApp.create('Aula interactiva (datos)');
    DriveApp.getFileById(l.getId()).moveTo(DriveApp.getFolderById(CARPETA_DRIVE));
    p.setProperty(PROPIEDAD_LIBRO, l.getId());
    libroCache_ = l;
    return l;
  });
}

/** Crea la hoja si falta y añade al final las columnas que falten. */
function asegurarHoja_(nombre) {
  var cab = ESQUEMA[nombre];
  if (!cab) throw new Error('Hoja desconocida: ' + nombre);
  var l = libro_(), h = l.getSheetByName(nombre);
  if (!h) {
    var vacia = l.getSheets().length === 1 && l.getSheets()[0].getLastRow() === 0 && l.getSheets()[0].getName() !== nombre &&
      !ESQUEMA[l.getSheets()[0].getName()];
    h = vacia ? l.getSheets()[0].setName(nombre) : l.insertSheet(nombre);
    h.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
    h.setFrozenRows(1);
    return h;
  }
  var ancho = Math.max(h.getLastColumn(), 1);
  var actual = h.getRange(1, 1, 1, ancho).getValues()[0].map(String);
  var faltan = cab.filter(function (c) { return actual.indexOf(c) < 0; });
  if (faltan.length) h.getRange(1, actual.filter(String).length + 1, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
  return h;
}

function asegurarTodas_() { Object.keys(ESQUEMA).forEach(asegurarHoja_); }

/** Todas las filas de una hoja como objetos (las hojas de esta app son pequeñas). */
function leer_(nombre) {
  var h = asegurarHoja_(nombre), n = h.getLastRow() - 1;
  if (n < 1) return [];
  var cab = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(String);
  return h.getRange(2, 1, n, cab.length).getValues().map(function (v, i) {
    var o = { _fila: i + 2 };
    cab.forEach(function (c, j) { o[c] = v[j] === null || v[j] === undefined ? '' : String(v[j]); });
    return o;
  });
}

/**
 * Escribe o actualiza la fila cuyas columnas «claves» coinciden con obj (idempotente).
 * Llamar dentro de conBloqueo_.
 */
function guardarFila_(nombre, claves, obj) {
  var h = asegurarHoja_(nombre);
  var cab = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(String);
  var previa = leer_(nombre).filter(function (f) {
    return claves.every(function (k) { return f[k] === String(obj[k]); });
  })[0];
  var base = previa || {};
  var fila = cab.map(function (c) {
    var v = obj.hasOwnProperty(c) ? obj[c] : base[c];
    return v === undefined || v === null ? '' : String(v);
  });
  var n = previa ? previa._fila : h.getLastRow() + 1;
  var r = h.getRange(n, 1, 1, cab.length);
  r.setNumberFormat('@');
  r.setValues([fila]);
  return n;
}
