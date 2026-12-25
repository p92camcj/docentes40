/**
 * Hojas.gs — Esquema del libro «Aula interactiva (datos)» y acceso a las tablas.
 * Columnas nuevas, siempre al final (asegurarHoja_ migra). Celdas en formato texto.
 */
var ESQUEMA = {
  GRUPOS: ['grupo_id', 'nombre', 'curso', 'classroom_id', 'es_taller', 'nivel', 'alumnos_ven_notas', 'creado'],
  ALUMNADO: ['alu_id', 'grupo_id', 'correo', 'nombre', 'activo', 'actualizado', 'novedades_vistas', 'apellidos_nombre'],
  SDA: ['sda_id', 'titulo', 'curso', 'materia_key', 'materia', 'file_id', 'criterios', 'importada'],
  ACTIVIDADES: ['sda_id', 'act', 'titulo', 'tipo', 'sesiones', 'criterios', 'instrumentos'],
  CRITERIOS: ['materia_key', 'curso', 'codigo', 'ce', 'texto'],
  /* pedidos: labs a medida pedidos para esa sesión, JSON [{ id, issue, titulo, fecha }] (pedirLabAMedida, Github.gs) */
  SESIONES: ['ses_id', 'sda_id', 'act', 'n', 'titulo', 'recursos', 'notas_docente', 'creada', 'pedidos'],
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
  /*
   * Notas por criterio; detalle = el cálculo (JSON). Defensas (DefensasNotas.gs): una fila por alumno, def_id y criterio.
   * Tareas de Classroom (NotasCriterio.gs): una por alumno, tarea_id y criterio (con su sda_id) y el acumulado de la SdA,
   * una por alumno, sda_id y criterio (sin tarea_id ni def_id).
   */
  NOTAS: ['alu_id', 'sda_id', 'criterio', 'nota', 'calculada', 'enviada_classroom', 'enviada_seneca', 'def_id', 'detalle', 'actualizado', 'tarea_id'],
  /*
   * Defensas orales (Defensas.gs); resultados_publicados: { grupo_id: fecha } (DefensasNotas.gs); plazas: alumnos a la vez
   * en cada hueco; oral_por_franja: alumnos al azar por franja que pasan por el oral (vacío = 2; DefensasHoy.gs);
   * calculo: «confirma» (la nota es la práctica de los retos; el oral y el escrito solo confirman y, si falla alguno, se
   * rebaja a la mitad; las defensas nuevas) o «antigua» / vacío (práctica × factor con suelo; las ya creadas). DefensasNotas.gs
   */
  DEFENSAS: ['def_id', 'nombre', 'grupos', 'retos_lab', 'duracion', 'margen', 'peso_retos', 'peso_preguntas', 'formula_id', 'publicada', 'creada',
    'retos_elegidos', 'n_fuertes', 'n_debiles', 'preguntas_reto', 'franjas', 'resultados_publicados', 'plazas', 'oral_por_franja', 'calculo'],
  /*
   * empezada: cuándo se pulsó «Iniciar» (para avisar si se pasa del tiempo); auto: «sí» = empieza sola a su hora;
   * salidas_pantalla: veces que el alumno salió de la pantalla completa en el lab de su defensa (DefensasPantalla.gs).
   * Cola del oral (DefensasHoy.gs): oral = «sorteo» | «no», decidido una vez al terminar sus retos; dudo = marca
   * «🔎 Dudo» del docente («sí», «no» o vacío = lo que propongan los indicios).
   */
  DEF_CITAS: ['def_id', 'alu_id', 'inicio', 'fin', 'estado', 'de_oficio', 'actualizado', 'empezada', 'auto', 'retos_hechos', 'salidas_pantalla',
    'oral', 'dudo'],
  /* nota_defensa: 10 × validación (0 si no se presentó) */
  DEF_ALUMNO: ['def_id', 'alu_id', 'retos', 'preguntas', 'estrellas', 'resultado_retos', 'practica', 'nota', 'comentario', 'actualizado',
    'propuesta', 'resultado_lab', 'nota_defensa'],
  /* Excepciones del mapa reto → criterios (RetosCriterios.gs): ligado «sí» añade, «no» quita, vacío = automático */
  RETO_CRITERIOS: ['reto', 'criterio', 'ligado', 'actualizado'],
  /*
   * Tareas con plazo (Tareas.gs). Una fila por tarea de un grupo sobre un lab. retos: JSON con los índices de los retos
   * que entran ([] = todos); coursework_id: la tarea de Classroom, si se crea; apertura y vencimiento en ISO
   * (vencimiento por defecto: plazoPorDefecto_); estado: borrador | abierta | cerrada; devuelta: fecha ISO en que se
   * devolvió (vacía si no; desde entonces el alumno ve su informe formativo, InformeAlumno.gs); titulo: el de la tarea en Classroom; enlace: su dirección en Classroom (alternateLink).
   * Las tareas que se crean desde el panel (TareasClassroom.gs) llevan siempre la lista de retos elegidos.
   * anuncio_id: el anuncio de la clase publicado al devolverla (una vez); devolucion: JSON con el resumen de la última
   * devolución en Classroom (DevolucionClassroom.gs: fecha, origen, devueltas, alumnos hechos, errores, completa…).
   */
  TAREAS: ['tarea_id', 'grupo_id', 'rec_id', 'retos', 'coursework_id', 'apertura', 'vencimiento', 'estado', 'devuelta', 'titulo', 'enlace',
    'anuncio_id', 'devolucion'],
  /*
   * Mapa reto → criterios o saberes de las tareas: una fila por lab, reto (índice desde 0) y código (criterio o saber).
   * Sin pesos: la nota de un criterio es siempre la media aritmética de sus notas, cada reto pesa lo mismo.
   */
  RETOS_CRITERIOS: ['rec_id', 'reto', 'criterio'],
  /*
   * Historial de entregas: solo se añaden filas (anotarEntrega_), nunca se cambian ni se borran. estado: el de la
   * entrega (NEW, CREATED, TURNED_IN, RECLAIMED_BY_STUDENT, RETURNED de Classroom, o los del aula); fecha en ISO;
   * origen: classroom | aula | docente. nota y detalle (JSON { reto: valor }): la nota de la tarea congelada al
   * entregar (TURNED_IN); ANULADA_FUERA_DE_PLAZO (origen aula): una anulación después del vencimiento;
   * CERRADA_POR_PLAZO (origen aula, fecha = su vencimiento, con nota y detalle): no había entregado al vencer;
   * PRORROGA (origen docente, detalle = nuevo vencimiento ISO, vacío = sin prórroga): manda la última (TareasCierre.gs).
   */
  HISTORIAL_ENTREGAS: ['alu_id', 'tarea_id', 'estado', 'fecha', 'origen', 'nota', 'detalle'],
  /* Ajustes del docente (clave → valor), con sus valores por defecto en AJUSTES_POR_DEFECTO (Tareas.gs) */
  AJUSTES: ['clave', 'valor', 'actualizado'],
  /*
   * Telemetría de los retos (Telemetria.gs; formato en docs/CLASSROOM.md): una fila por alumno, lab y reto (índice desde
   * 0) con lo acumulado. inicio, pista1 y pista2 en ISO (la primera vez); teoria_seg y activo_seg en segundos;
   * texto_pegado: JSON [{ f, t, recortado? }] (solo lo ve el docente); dias: JSON ['AAAA-MM-DD']; lotes: últimos ids
   * de lote sumados (para no sumar dos veces). Los intentos, uno a uno, en INTENTOS (rec_id «lab:índice»).
   */
  TELEMETRIA: ['alu_id', 'rec_id', 'reto', 'inicio', 'intentos', 'pista1', 'pista2', 'teoria_veces', 'teoria_seg', 'teclas', 'pegados',
    'pegado_car', 'texto_pegado', 'activo_seg', 'dias', 'lotes', 'actualizado'],
  /*
   * Indicadores objetivos al entregar una tarea (Analisis.gs): una fila por alumno, tarea y reto (índice desde 0) y otra
   * con reto vacío para la tarea entera. estado: el de la entrega congelada (vacío = ya no cuenta); indicadores e
   * indicios en JSON; validacion_oral «sí» si hay algún indicio (nunca resta nota). oral_pedida (solo en la fila de la
   * tarea): JSON { fecha, retos } si el docente pide la validación oral (Validacion.gs); el recálculo no la toca.
   */
  ANALISIS: ['alu_id', 'tarea_id', 'rec_id', 'reto', 'estado', 'indicadores', 'indicios', 'validacion_oral', 'actualizado', 'oral_pedida'],
  /*
   * PDF del informe formativo de cada alumno y tarea (InformePdf.gs): archivo_id en la carpeta «Informes del alumnado
   * (PDF)» (se reutiliza al regenerar); generado: la última vez que se escribió; compartido: desde cuándo lo ve el
   * alumno (vacío = sin acceso).
   */
  INFORMES_PDF: ['alu_id', 'tarea_id', 'archivo_id', 'generado', 'compartido'],
  /*
   * Cuestionario escrito de teoría de la defensa (DefensasEscrito.gs): una fila por alumno y defensa. preguntas: JSON
   * [{ reto, n (posición en la lista «escrita» del banco), pregunta, apartado }]; respuestas: JSON [texto] en el mismo
   * orden; salidas: veces que salió de la pestaña antes de enviar; enviado: ISO (desde entonces, bloqueado); propuesta y
   * nota_validada: la corrección; propuesta: JSON { preguntas: [{ puntos, motivo }], nota, importado } que llega con
   * «Importar correcciones»; codigo: el código anónimo (ESC-XXXXXX) con el que se exporta para corregirlo fuera.
   */
  DEF_ESCRITO: ['def_id', 'alu_id', 'preguntas', 'respuestas', 'salidas', 'enviado', 'propuesta', 'nota_validada', 'creado', 'actualizado', 'codigo'],
  /*
   * Retos propios de Python y Linux (RetosPropios.gs; formato en docs/RETOS-PROPIOS.md): una fila por autor, lab e id del
   * JSON (id_json). reto_id: RP-XXXXXXXX; autor: seudónimo A-XXXXX o DOCENTE (nunca correo ni nombre); rol: alumno | docente;
   * json: el reto ya saneado por validarRetoPropio_ (leer_ no lo trae: solo buscarFila_); estado: práctica (solo lo ve su
   * autor) | aprobado; evaluable: sí | no; grupos: JSON [grupo_id] donde se aprueba; sesion: número de sesión
   * del lab (no ses_id); aprobado: fecha ISO en que se aprobó. cuenta_desde: JSON { grupo_id: ISO }, desde cuándo cuenta en
   * la nota de cada grupo si es evaluable ({} = no cuenta; vacía = nunca aprobado, o aprobado antes de tener la columna).
   * json va al final para que leer_ lea el resto de columnas de una vez (en un libro ya creado, una columna nueva se añade detrás).
   */
  RETOS_PROPIOS: ['reto_id', 'autor', 'rol', 'lab', 'id_json', 'titulo', 'estado', 'evaluable', 'grupos', 'sesion', 'aprobado', 'creado', 'actualizado', 'cuenta_desde', 'json'],
  /*
   * Labs sencillos que crea el docente (LabsPropios.gs). id: LP-XXXXXXXX (va en SESIONES.recursos como los del código);
   * tipo: enlace | escrita | test; config_json: lo propio de cada tipo, ya saneado por validarConfigLab_ (en los test
   * lleva las respuestas correctas). Va al final y leer_ no la trae: solo buscarFila_. retos: cuántas preguntas tiene un
   * test (cada una cuenta como un reto en los criterios); vacío en los demás. ver_aciertos: grupos (separados por comas) a los que el
   * docente deja ver, al terminar un test, qué preguntas tienen bien y cuáles mal; vacío = ninguno.
   */
  LABS_PROPIOS: ['id', 'tipo', 'titulo', 'descripcion', 'creado', 'actualizado', 'retos', 'ver_aciertos', 'config_json'],
  /*
   * «Mi profesor particular» (Tutor.gs). Una fila por pregunta contestada: mensaje_id TM-XXXXXXXXXX; alu_id: seudónimo o
   * DOCENTE; rec_id y reto: el lab y el reto en que estaba (vacíos si no); semana: la fecha de su lunes; coste en euros.
   * grupo_id: el grupo en que tiene abierto ese lab (vacío sin lab; alu_id es siempre el de su primer grupo).
   * pregunta y respuesta van al final y leer_ no las trae: solo buscarFila(s)_.
   */
  TUTOR_MENSAJES: ['mensaje_id', 'alu_id', 'rec_id', 'reto', 'fecha', 'semana', 'tokens_entrada', 'tokens_salida', 'coste', 'grupo_id', 'pregunta', 'respuesta'],
  /*
   * Consumo del profesor particular: una fila por seudónimo y semana, y otra por semana con alu_id TOTAL (todos juntos).
   * usadas: preguntas contestadas; coste: euros (en TOTAL, con lo apartado para las preguntas en marcha); reservas: JSON
   * [{ id, ms, coste }] de las preguntas en marcha (en TOTAL, las de todos, sin coste: limitan cuántas van a la vez).
   * extra: preguntas de más que le ha dado el docente esa semana (guardarExtraTutor).
   */
  TUTOR_CUOTA: ['alu_id', 'semana', 'usadas', 'coste', 'reservas', 'actualizado', 'extra']
};

/** Firma del esquema: si cambia (hojas o columnas nuevas), inicializar_ vuelve a asegurar todas las hojas. */
function firmaEsquema_() {
  var t = Object.keys(ESQUEMA).map(function (k) { return k + ':' + ESQUEMA[k].join(','); }).join('|'), h = 0;
  for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 2147483647;
  return Object.keys(ESQUEMA).length + '-' + h;
}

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

/**
 * Hojas ya comprobadas en esta ejecución: { nombre: { h, cab } }. Así cada guardado no vuelve a leer la cabecera
 * (dentro del bloqueo, cada lectura de la hoja alarga la espera de los demás).
 */
var hojasListas_ = {}, hojasDeLibro_ = null;

/** Crea la hoja si falta y añade al final las columnas que falten (una vez por ejecución). */
function asegurarHoja_(nombre) {
  var cab = ESQUEMA[nombre];
  if (!cab) throw new Error('Hoja desconocida: ' + nombre);
  var l = libro_();
  if (hojasDeLibro_ !== l) { hojasListas_ = {}; hojasDeLibro_ = l; }
  if (hojasListas_[nombre]) return hojasListas_[nombre].h;
  var h = l.getSheetByName(nombre);
  if (!h) {
    var vacia = l.getSheets().length === 1 && l.getSheets()[0].getLastRow() === 0 && l.getSheets()[0].getName() !== nombre &&
      !ESQUEMA[l.getSheets()[0].getName()];
    h = vacia ? l.getSheets()[0].setName(nombre) : l.insertSheet(nombre);
    h.getRange(1, 1, 1, cab.length).setValues([cab]).setFontWeight('bold');
    h.setFrozenRows(1);
    hojasListas_[nombre] = { h: h, cab: cab.slice() };
    return h;
  }
  var ancho = Math.max(h.getLastColumn(), 1);
  var actual = h.getRange(1, 1, 1, ancho).getValues()[0].map(String);
  var faltan = cab.filter(function (c) { return actual.indexOf(c) < 0; });
  if (faltan.length) {
    h.getRange(1, actual.filter(String).length + 1, 1, faltan.length).setValues([faltan]).setFontWeight('bold');
    actual = h.getRange(1, 1, 1, h.getLastColumn()).getValues()[0].map(String);
  }
  hojasListas_[nombre] = { h: h, cab: actual };
  return h;
}
/** Cabecera de la hoja (de la caché de la ejecución). */
function cabecera_(nombre) { asegurarHoja_(nombre); return hojasListas_[nombre].cab; }

function asegurarTodas_() { Object.keys(ESQUEMA).forEach(asegurarHoja_); }

/**
 * Lecturas de la petición. Cada ejecución de Apps Script (cada google.script.run, cada visita) empieza con estas
 * variables vacías: así una hoja se lee una sola vez por petición aunque la pidan varias funciones.
 *   LEIDAS_: { hoja: filas } de leer_; INDICES_: { 'hoja|claves': { clave: fila } } de indiceFilas_.
 * Al tomar el bloqueo se olvidan (dentro se lee lo último); cada escritura olvida lo leído de su hoja (los índices
 * se quedan, porque guardarFilas_ los mantiene al día) y cambia la versión de su caché compartida.
 */
var LEIDAS_ = {}, INDICES_ = {};
function olvidarLecturas_() { LEIDAS_ = {}; INDICES_ = {}; }
function olvidarHoja_(nombre, tambienIndices) {
  delete LEIDAS_[nombre];
  if (tambienIndices) Object.keys(INDICES_).forEach(function (k) { if (k.indexOf(nombre + '|') === 0) delete INDICES_[k]; });
  if (HOJAS_EN_CACHE_[nombre]) nuevaVersionCache_(nombre);
}

/**
 * Columnas que leer_ no trae (solo las usa buscarFila_): PROGRESO.local_json es la copia del localStorage de cada lab
 * (hasta MAX_LOCAL por fila) y nadie la necesita al recorrer la hoja.
 */
var COLUMNAS_SIN_LEER_ = { PROGRESO: ['local_json'], RETOS_PROPIOS: ['json'], LABS_PROPIOS: ['config_json'],
  TUTOR_MENSAJES: ['pregunta', 'respuesta'] };

/*
 * Hojas pequeñas que pide cada alumno en cada llamada (¿en qué grupo está?, ¿está abierta la sesión?): se guardan
 * unos segundos en CacheService, fuera del bloqueo. La clave lleva una versión que cambia con cada escritura, así
 * que nunca se sirve algo anterior a un guardado del aula; un cambio hecho a mano en la hoja tarda CACHE_HOJA_S.
 */
var HOJAS_EN_CACHE_ = { GRUPOS: true, SESIONES: true, APERTURAS: true, RETOS_PROPIOS: true, LABS_PROPIOS: true }, CACHE_HOJA_S = 120, CACHE_HOJA_MAX = 90000;
function cacheHojas_() {
  try { return typeof CacheService === 'undefined' ? null : CacheService.getScriptCache(); } catch (e) { return null; }
}
function nuevaVersionCache_(nombre) {
  var c = cacheHojas_();
  if (c) try { c.put('hoja_v:' + nombre, aleatorio_(10), 21600); } catch (e) { /* sin caché: se lee la hoja */ }
}
function leerConCache_(nombre) {
  var c = cacheHojas_();
  if (!c) return leerHoja_(nombre);
  var v = null, clave = null;
  try {
    v = c.get('hoja_v:' + nombre);
    if (!v) { v = aleatorio_(10); c.put('hoja_v:' + nombre, v, 21600); }
    clave = 'hoja:' + nombre + ':' + firmaEsquema_() + ':' + v;
    var t = c.get(clave), o = t ? json_(t, null) : null;
    if (Array.isArray(o)) return o;
  } catch (e) { clave = null; }
  var filas = leerHoja_(nombre);
  if (clave) try { var s = JSON.stringify(filas); if (s.length < CACHE_HOJA_MAX) c.put(clave, s, CACHE_HOJA_S); } catch (e) { /* se leerá la hoja */ }
  return filas;
}

/** Todas las filas de una hoja como objetos (una lectura por petición; cada llamada recibe su propia copia). */
/* Solo en lecturas largas que no escriben (conLecturaGuardada_): cada hoja se lee una vez y no se olvida al escribir */
var LECTURAS_GUARDADAS_ = null;
function leer_(nombre) {
  if (LECTURAS_GUARDADAS_ && LECTURAS_GUARDADAS_[nombre]) return copias_(LECTURAS_GUARDADAS_[nombre]);
  var filas = LEIDAS_[nombre];
  if (!filas) {
    filas = HOJAS_EN_CACHE_[nombre] && !bloqueoTomado_ ? leerConCache_(nombre) : leerHoja_(nombre);
    LEIDAS_[nombre] = filas;
  }
  if (LECTURAS_GUARDADAS_) LECTURAS_GUARDADAS_[nombre] = filas;
  return copias_(filas);
}
function copias_(filas) { return filas.map(function (o) { return Object.assign({}, o); }); }
/** Lee la hoja (sin las columnas de COLUMNAS_SIN_LEER_, que no salen en los objetos). */
function leerHoja_(nombre) {
  var h = asegurarHoja_(nombre), cab = cabecera_(nombre), n = h.getLastRow() - 1;
  if (n < 1) return [];
  var fuera = COLUMNAS_SIN_LEER_[nombre] || [];
  if (!fuera.length) return h.getRange(2, 1, n, cab.length).getValues().map(function (v, i) { return filaObjeto_(cab, v, i + 2); });
  /* Tramos seguidos de columnas que sí se leen */
  var tramos = [], t = null;
  cab.forEach(function (c, j) {
    if (fuera.indexOf(c) >= 0) { t = null; return; }
    if (!t) { t = { de: j, a: j }; tramos.push(t); } else t.a = j;
  });
  var filas = [];
  for (var i = 0; i < n; i++) filas.push({ _fila: i + 2 });
  tramos.forEach(function (t) {
    h.getRange(2, t.de + 1, n, t.a - t.de + 1).getValues().forEach(function (v, i) {
      for (var j = t.de; j <= t.a; j++) filas[i][cab[j]] = v[j - t.de] === null || v[j - t.de] === undefined ? '' : String(v[j - t.de]);
    });
  });
  return filas;
}
function conLecturaGuardada_(fn) {
  var antes = LECTURAS_GUARDADAS_;
  LECTURAS_GUARDADAS_ = antes || {};
  try { return fn(); } finally { LECTURAS_GUARDADAS_ = antes; }
}
function filaObjeto_(cab, v, fila) {
  var o = { _fila: fila };
  cab.forEach(function (c, j) { o[c] = v[j] === null || v[j] === undefined ? '' : String(v[j]); });
  return o;
}
/** Dentro del bloqueo, las filas ya leídas en él están al día (no hay otros que escriban): sirven para no releer. */
function leidasAlDia_(nombre) {
  return bloqueoTomado_ && LEIDAS_[nombre] && !(COLUMNAS_SIN_LEER_[nombre] || []).length ? LEIDAS_[nombre] : null;
}

/**
 * Número de fila (desde 2) de cada fila de la hoja por su clave, leyendo solo las columnas de las claves (una vez por
 * petición; dentro del bloqueo, una vez desde que se toma). guardarFilas_ lo mantiene al día con las filas nuevas.
 */
function indiceFilas_(nombre, claves) { return Object.assign({}, indiceVivo_(nombre, claves)); }
/* El índice guardado de la petición (solo Hojas.gs: quien lo cambie, lo cambia para todos) */
function indiceVivo_(nombre, claves, fresco) {
  var memo = nombre + '|' + claves.join(',');
  if (!fresco && INDICES_[memo]) return INDICES_[memo];
  var idx = {}, ya = leidasAlDia_(nombre);
  if (ya) {
    ya.forEach(function (o) { var k = clave_(claves.map(function (c) { return o[c]; })); if (!idx.hasOwnProperty(k)) idx[k] = o._fila; });
    INDICES_[memo] = idx;
    return idx;
  }
  var h = asegurarHoja_(nombre), cab = cabecera_(nombre), n = h.getLastRow() - 1;
  var cols = claves.map(function (k) { var j = cab.indexOf(k); if (j < 0) throw new Error('Columna desconocida: ' + k); return j; });
  if (n >= 1) {
    var lo = Math.min.apply(null, cols), hi = Math.max.apply(null, cols);
    h.getRange(2, lo + 1, n, hi - lo + 1).getValues().forEach(function (v, i) {
      var k = clave_(cols.map(function (j) { return v[j - lo]; }));
      if (!idx.hasOwnProperty(k)) idx[k] = i + 2;
    });
  }
  INDICES_[memo] = idx;
  return idx;
}
function clave_(valores) {
  return JSON.stringify(valores.map(function (v) { return v === null || v === undefined ? '' : String(v); }));
}

/**
 * Valores de unas filas (números desde 2) leyendo por bloques: las filas cercanas (hasta HUECO_FILAS de distancia)
 * van en una sola lectura. Devuelve { fila: [valores] }.
 */
var HUECO_FILAS = 25, MAX_FILAS_SIN_LEER = 5;
function valoresDeFilas_(h, ancho, nums) {
  var r = {}, orden = nums.slice().sort(function (a, b) { return a - b; });
  for (var i = 0; i < orden.length;) {
    var j = i;
    while (j + 1 < orden.length && orden[j + 1] - orden[j] <= HUECO_FILAS) j++;
    var de = orden[i], vals = h.getRange(de, 1, orden[j] - de + 1, ancho).getValues();
    for (var k = i; k <= j; k++) r[orden[k]] = vals[orden[k] - de];
    i = j + 1;
  }
  return r;
}

/** La fila cuyas claves coinciden con obj (como la daría leer_), o null. Lee solo las claves y esa fila. */
function buscarFila_(nombre, claves, obj) {
  return buscarFilas_(nombre, claves, [obj])[0];
}
/** Lo mismo para varias: [fila o null] en el orden de objs, con una lectura por bloque de filas cercanas. */
function buscarFilas_(nombre, claves, objs) {
  var idx = indiceVivo_(nombre, claves), cab = cabecera_(nombre);
  var nums = objs.map(function (o) { return idx[clave_(claves.map(function (k) { return o[k]; }))] || 0; });
  var quiero = nums.filter(function (n, i) { return n && nums.indexOf(n) === i; });
  var vals = quiero.length ? valoresDeFilas_(asegurarHoja_(nombre), cab.length, quiero) : {};
  return nums.map(function (n) { return n && vals[n] ? filaObjeto_(cab, vals[n], n) : null; });
}

/**
 * Escribe o actualiza la fila cuyas columnas «claves» coinciden con obj (idempotente).
 * Llamar dentro de conBloqueo_.
 */
function guardarFila_(nombre, claves, obj) {
  return guardarFilas_(nombre, claves, [obj])[0];
}

/**
 * Lo mismo para varias filas a la vez: solo se leen las filas que cambian (por bloques cercanos, o ninguna si ya se
 * leyó la hoja dentro de este bloqueo) y se escribe una vez por tramo seguido de filas (las nuevas, todas juntas al
 * final). Para recalcular notas o asignar citas sin alargar el bloqueo. Llamar dentro de conBloqueo_.
 */
function guardarFilas_(nombre, claves, objs) {
  if (!objs.length) return [];
  var h = asegurarHoja_(nombre), cab = cabecera_(nombre), total = h.getLastRow() - 1;
  /* Fuera del bloqueo (no debería pasar), el índice se lee de nuevo */
  var idx = indiceVivo_(nombre, claves, !bloqueoTomado_), cambios = {}, nuevas = [], filasDe = [], plan = [];
  objs.forEach(function (obj) {
    var k = clave_(claves.map(function (c) { return obj[c]; })), n = idx[k];
    if (!n) { n = total + 2 + nuevas.length; idx[k] = n; nuevas.push({}); }
    plan.push(n);
  });
  /* Las filas que ya estaban: de lo leído en este bloqueo o, si no, de la hoja */
  var ya = leidasAlDia_(nombre), porFila = {};
  if (ya) ya.forEach(function (o) { porFila[o._fila] = o; });
  var faltan = plan.filter(function (n, i) { return n <= total + 1 && !porFila[n] && plan.indexOf(n) === i; });
  /* Pocas filas sin leer: no se leen; se escriben solo las columnas que llegan (leer obliga a volcar lo pendiente) */
  var sinLeer = faltan.length <= MAX_FILAS_SIN_LEER, parciales = {};
  var vals = faltan.length && !sinLeer ? valoresDeFilas_(h, cab.length, faltan) : {};
  objs.forEach(function (obj, i) {
    var n = plan[i], o;
    if (n <= total + 1 && sinLeer && !porFila[n]) o = parciales[n] = parciales[n] || {};
    else if (n <= total + 1) {
      if (!cambios[n]) cambios[n] = porFila[n] ? Object.assign({}, porFila[n]) : filaObjeto_(cab, vals[n], n);
      o = cambios[n];
    } else o = nuevas[n - total - 2];
    cab.forEach(function (c) { if (obj.hasOwnProperty(c)) o[c] = obj[c] === undefined || obj[c] === null ? '' : String(obj[c]); });
    filasDe.push(n);
  });
  var valores = function (o) { return cab.map(function (c) { return o[c] === undefined || o[c] === null ? '' : String(o[c]); }); };
  /* Filas que ya estaban: se escriben por tramos seguidos */
  var nums = Object.keys(cambios).map(Number).sort(function (a, b) { return a - b; });
  for (var i = 0; i < nums.length;) {
    var j = i;
    while (j + 1 < nums.length && nums[j + 1] === nums[j] + 1) j++;
    var r = h.getRange(nums[i], 1, j - i + 1, cab.length);
    r.setNumberFormat('@');
    r.setValues(nums.slice(i, j + 1).map(function (n) { return valores(cambios[n]); }));
    i = j + 1;
  }
  /* Filas sin leer: cada tramo seguido de columnas que llegan */
  Object.keys(parciales).forEach(function (n) {
    var o = parciales[n], de = -1;
    for (var j = 0; j <= cab.length; j++) {
      var esta = j < cab.length && o.hasOwnProperty(cab[j]);
      if (esta && de < 0) de = j;
      if (!esta && de >= 0) {
        var rp = h.getRange(Number(n), de + 1, 1, j - de);
        rp.setNumberFormat('@');
        rp.setValues([cab.slice(de, j).map(function (c) { return o[c]; })]);
        de = -1;
      }
    }
  });
  if (nuevas.length) {
    var rn = h.getRange(total + 2, 1, nuevas.length, cab.length);
    rn.setNumberFormat('@');
    rn.setValues(nuevas.map(valores));
  }
  olvidarHoja_(nombre, false);
  return filasDe;
}

/**
 * Borra la fila cuyas claves coinciden con obj (true si la había). Las filas de debajo suben una: se olvidan las
 * lecturas y los índices de la hoja. Llamar dentro de conBloqueo_. La usan quitarSesion (Sesiones.gs),
 * aulaBorrarRetoPropio (RetosPropios.gs) y borrarLabPropio (LabsPropios.gs).
 */
function borrarFila_(nombre, claves, obj) {
  if (!bloqueoTomado_) throw new Error('borrarFila_ fuera del bloqueo.');
  var f = buscarFila_(nombre, claves, obj);
  if (!f) return false;
  asegurarHoja_(nombre).deleteRow(f._fila);
  olvidarHoja_(nombre, true);
  return true;
}
