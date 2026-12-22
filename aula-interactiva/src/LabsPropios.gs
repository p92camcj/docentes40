/**
 * LabsPropios.gs — Labs sencillos que crea el docente (hoja LABS_PROPIOS) y el catálogo completo.
 *
 * CATALOGO (Config.gs) son los labs del código. Los propios se guardan en la hoja y se asignan a sesiones igual que
 * los demás. Para mirar un lab por su id, labDe_(id); para recorrerlos todos, catalogo_(). Lo que solo vale para labs
 * con retos (pistas, tareas, defensas, telemetría) sigue mirando CATALOGO: un lab propio no tiene retos.
 *
 * No confundir con RetosPropios.gs: aquello son retos sueltos de Python y Linux; esto, labs enteros.
 */

/* Los ids del código van en minúsculas y sin guion: con este prefijo no pueden chocar */
var PREFIJO_LAB_PROPIO = 'LP-';
var MAX_LABS_PROPIOS = 200;

/* Tipos y la descripción que se enseña si el docente no escribe otra */
var TIPOS_LAB_PROPIO = {
  enlace: 'Enlace a una página de otra web.',
  escrita: 'Tarea escrita: la corrige el docente.',
  test: 'Preguntas tipo test.'
};

/* config: caracteres del JSON entero (en una celda caben 50000) */
var LIMITES_LAB_PROPIO = {
  config: 45000, titulo: 80, descripcion: 100, url: 1000, instrucciones: 2000, enunciado: 5000, min_palabras: 1000,
  preguntas: 50, pregunta: 1000, opciones: 6, opcion: 300, explicacion: 500,
  /* Tarea escrita: preguntas, caracteres de cada una y palabras mínimas entre todas (para que quepan las respuestas) */
  preguntas_escrita: 10, pregunta_escrita: 500, palabras_escrita: 3000
};
/* Respuestas de una tarea escrita: caracteres de cada una y del JSON entero (PROGRESO.datos_json, una celda) */
var MAX_RESPUESTA_ESCRITA = 10000, MAX_ESCRITA_JSON = 45000;

function esIdLabPropio_(id) { return String(id == null ? '' : id).indexOf(PREFIJO_LAB_PROPIO) === 0; }

/* La fila de LABS_PROPIOS con la forma de CATALOGO (sin config: leer_ no la trae) */
function cfgLabPropio_(f) {
  return { titulo: f.titulo, descripcion: f.descripcion || TIPOS_LAB_PROPIO[f.tipo] || '', archivo: 'LabPropio', prefijo: 'lab-propio-' + f.id + '-', retos: 0, propio: true, tipo: f.tipo };
}

/** Un lab por su id, del código o propio; null si no existe. LABS_PROPIOS solo se lee si el id es de un lab propio. */
function labDe_(id) {
  id = String(id == null ? '' : id);
  if (CATALOGO.hasOwnProperty(id)) return CATALOGO[id];
  if (!esIdLabPropio_(id)) return null;
  var f = leer_('LABS_PROPIOS').filter(function (x) { return x.id === id; })[0];
  return f ? cfgLabPropio_(f) : null;
}

/** Todos los labs { id: cfg }: los del código, en su orden, y después los propios por orden de creación. */
function catalogo_() {
  var r = Object.assign({}, CATALOGO);
  leer_('LABS_PROPIOS').forEach(function (f) { if (esIdLabPropio_(f.id)) r[f.id] = cfgLabPropio_(f); });
  return r;
}

/** Un lab como lo recibe el panel (panelDatos().catalogo). propio: el tipo del lab propio, o '' en los del código. */
function fichaCatalogo_(id, cfg) {
  return { id: id, titulo: cfg.titulo, retos: cfg.retos, descripcion: cfg.descripcion || '', version: versionDe_(id), entrega: tipoEntrega_(id), propio: cfg.propio ? cfg.tipo : '' };
}

/* ---------- Validar la configuración de cada tipo ---------- */

/**
 * Valida y sanea la configuración según el tipo:
 *   enlace:  { url (https), instrucciones? }
 *   escrita: { enunciado, preguntas?: [textos] (una respuesta por pregunta; sin preguntas, una sola respuesta al enunciado),
 *              min_palabras? (en cada respuesta; 0 = sin mínimo) }
 *   test:    { instrucciones?, preguntas: [{ enunciado, opciones: [textos], correcta: índice desde 0, explicacion? }] }
 * Devuelve { ok, errores (todos a la vez, en claro), config } con un objeto nuevo. Nunca lanza. Los textos se guardan
 * tal cual (pueden llevar «<p>»): quien los pinte, siempre con textContent.
 */
function validarConfigLab_(tipo, c) {
  var errores = [], L = LIMITES_LAB_PROPIO;
  var mal = function (campo, motivo) { if (errores.length < 30) errores.push(errorEnClaroRP_(campo + ': ' + motivo)); };
  var texto = function (v, campo, max, opcional, unaLinea) {
    return textoRP_(v, campo, { max: max, min: opcional ? 0 : 1, opcional: opcional, unaLinea: unaLinea, codigo: true }, mal);
  };
  var fin = function (r) { return errores.length ? { ok: false, errores: errores, config: null } : { ok: true, errores: [], config: r }; };
  if (!TIPOS_LAB_PROPIO.hasOwnProperty(tipo)) { mal('tipo', 'debe ser "enlace", "escrita" o "test"'); return fin(); }
  if (!esObjetoRP_(c)) { mal('config', 'falta'); return fin(); }
  var r = {};
  if (tipo === 'enlace') {
    camposPermitidosRP_(c, ['url', 'instrucciones'], 'config', mal);
    r.url = texto(c.url, 'url', L.url, false, true);
    if (r.url && !/^https:\/\/([a-z0-9-]+\.)+[a-z0-9-]{2,}(:\d+)?([\/?#][^\s<>"`\\]*)?$/i.test(r.url)) mal('url', 'debe ser una dirección completa que empiece por https://');
    r.instrucciones = texto(c.instrucciones, 'instrucciones', L.instrucciones, true);
  } else if (tipo === 'escrita') {
    camposPermitidosRP_(c, ['enunciado', 'preguntas', 'min_palabras'], 'config', mal);
    r.enunciado = texto(c.enunciado, 'enunciado', L.enunciado);
    r.preguntas = listaRP_(c.preguntas, 'preguntas', 0, L.preguntas_escrita, mal).map(function (p, i) { return texto(p, 'preguntas[' + i + ']', L.pregunta_escrita); });
    r.min_palabras = c.min_palabras == null || c.min_palabras === '' ? 0 : Number(c.min_palabras);
    if (r.min_palabras !== Math.floor(r.min_palabras) || r.min_palabras < 0 || r.min_palabras > L.min_palabras) mal('min_palabras', 'un número entero de 0 a ' + L.min_palabras);
    else if (r.min_palabras * r.preguntas.length > L.palabras_escrita) mal('min_palabras', 'entre todas las preguntas, como mucho ' + L.palabras_escrita + ' palabras');
  } else {
    camposPermitidosRP_(c, ['instrucciones', 'preguntas'], 'config', mal);
    r.instrucciones = texto(c.instrucciones, 'instrucciones', L.instrucciones, true);
    r.preguntas = listaRP_(c.preguntas, 'preguntas', 1, L.preguntas, mal).map(function (p, i) {
      var campo = 'preguntas[' + i + ']';
      if (!esObjetoRP_(p)) { mal(campo, 'debe tener enunciado, opciones y correcta'); return null; }
      camposPermitidosRP_(p, ['enunciado', 'opciones', 'correcta', 'explicacion'], campo, mal);
      var q = { enunciado: texto(p.enunciado, campo + '.enunciado', L.pregunta) };
      q.opciones = listaRP_(p.opciones, campo + '.opciones', 2, L.opciones, mal).map(function (o, j) { return texto(o, campo + '.opciones[' + j + ']', L.opcion); });
      if (q.opciones.some(function (o, j) { return o && q.opciones.indexOf(o) !== j; })) mal(campo + '.opciones', 'hay dos iguales');
      if (typeof p.correcta !== 'number' || p.correcta !== Math.floor(p.correcta) || p.correcta < 0 || p.correcta >= q.opciones.length) mal(campo + '.correcta', 'marca cuál de las opciones es la correcta');
      else q.correcta = p.correcta;
      q.explicacion = texto(p.explicacion, campo + '.explicacion', L.explicacion, true);
      return q;
    });
  }
  if (!errores.length && JSON.stringify(r).length > L.config) mal('config', 'ocupa demasiado: acorta los textos o quita preguntas');
  return fin(r);
}

/* ---------- Guardar y borrar (solo el docente) ---------- */

/**
 * Crea un lab propio, o cambia uno si llega su id (el tipo no se puede cambiar): { id?, tipo, titulo, descripcion?, config }.
 * Con errores no guarda nada: { ok: false, errores, lab: null }. Si vale, { ok: true, errores: [], lab } (como en
 * panelDatos().catalogo).
 */
function guardarLabPropio(o) {
  exigirDocente_();
  o = o || {};
  var id = o.id ? idSeguro_(o.id) : '', tipo = String(o.tipo || ''), L = LIMITES_LAB_PROPIO, errores = [];
  var mal = function (campo, motivo) { errores.push(errorEnClaroRP_(campo + ': ' + motivo)); };
  var titulo = textoRP_(o.titulo, 'titulo', { max: L.titulo, min: 3, unaLinea: true, codigo: true }, mal);
  var descripcion = textoRP_(o.descripcion, 'descripcion', { max: L.descripcion, opcional: true, unaLinea: true, codigo: true }, mal);
  var v = validarConfigLab_(tipo, o.config);
  errores = errores.concat(v.errores);
  if (errores.length) return { ok: false, errores: errores, lab: null };
  var fila = { tipo: tipo, titulo: textoSeguro_(titulo, L.titulo + 1), descripcion: textoSeguro_(descripcion, L.descripcion + 1), config_json: JSON.stringify(v.config), actualizado: ahora_() };
  conBloqueo_(function () {
    /* Hoja pequeña (sin config_json) y solo la escribe el docente */
    var todos = leer_('LABS_PROPIOS');
    if (id) {
      var f = todos.filter(function (x) { return x.id === id; })[0];
      if (!f) throw new Error('Ese lab propio no existe.');
      if (f.tipo !== tipo) throw new Error('El tipo de un lab propio no se puede cambiar: crea otro.');
    } else {
      if (todos.length >= MAX_LABS_PROPIOS) throw new Error('Ya hay ' + MAX_LABS_PROPIOS + ' labs propios: borra alguno para crear otro.');
      do { id = PREFIJO_LAB_PROPIO + aleatorio_(8); } while (todos.some(function (x) { return x.id === id; }));
      fila.creado = fila.actualizado;
    }
    fila.id = id;
    guardarFila_('LABS_PROPIOS', ['id'], fila);
  });
  return { ok: true, errores: [], lab: fichaCatalogo_(id, cfgLabPropio_(fila)) };
}

/** Borra un lab propio que no esté en ninguna sesión (de cualquier SdA, abierta o no). */
function borrarLabPropio(id) {
  exigirDocente_();
  id = idSeguro_(id);
  if (!esIdLabPropio_(id)) throw new Error('Solo se pueden borrar los labs propios.');
  return conBloqueo_(function () {
    var usos = leer_('SESIONES').filter(function (s) { return listaCodigos_(s.recursos).indexOf(id) >= 0; });
    if (usos.length) {
      throw new Error('Este lab está asignado a ' + usos.length + (usos.length === 1 ? ' sesión' : ' sesiones') + ' (' +
        usos.slice(0, 5).map(function (s) { return '«' + s.titulo + '»'; }).join(', ') + (usos.length > 5 ? '…' : '') + '): quítalo antes de borrarlo.');
    }
    if (!borrarFila_('LABS_PROPIOS', ['id'], { id: id })) throw new Error('Ese lab propio no existe.');
    return { id: id, borrado: true };
  });
}

/* ---------- La página del alumnado (LabPropio.html): enlace y tarea escrita ---------- */

function configLabPropio_(id) {
  var f = buscarFila_('LABS_PROPIOS', ['id'], { id: id });
  return json_(f && f.config_json, {}) || {};
}

/**
 * Lo que recibe la página en window.__aulaLab (con ella, sin otra llamada). p: su fila de PROGRESO o null. Solo para enlace
 * y escrita: la configuración de un test lleva las respuestas correctas y no puede ir al navegador. La nota no va: el
 * alumnado la ve en el aula («Mis notas por criterio»).
 */
function fichaLabPropio_(aluId, id, cfg, p) {
  if (cfg.tipo !== 'enlace' && cfg.tipo !== 'escrita') throw new Error('Este lab todavía no tiene página.');
  var d = json_(p && p.datos_json, {}) || {}, r = { id: id, tipo: cfg.tipo, titulo: cfg.titulo, descripcion: cfg.descripcion, config: configLabPropio_(id) };
  if (cfg.tipo === 'enlace') { r.hecho = d.hecho || ''; return r; }
  var e = d.escrita ? buscarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: aluId, rec_id: id }) : null;
  r.respuestas = d.escrita ? d.escrita.respuestas : [];
  r.enviada = d.escrita ? d.escrita.enviada : '';
  r.estado = e ? e.estado || 'pendiente' : '';
  r.max_respuesta = MAX_RESPUESTA_ESCRITA;
  return r;
}

/** Llamadas de la página (por aulaRecurso, que ya ha comprobado el acceso): hechoLab (enlace) y guardarEscrita. */
var TIPO_DE_ACCION_PROPIA = { hechoLab: 'enlace', guardarEscrita: 'escrita' };
function accionLabPropio_(accion, yo, id, cfg, args) {
  if (cfg.tipo !== TIPO_DE_ACCION_PROPIA[accion]) throw new Error('Llamada no válida.');
  return accion === 'hechoLab' ? marcarHecho_(yo, id) : guardarEscrita_(yo, id, args[0]);
}

/** Enlace: PROGRESO.datos_json.hecho = la primera vez que pulsó «Hecho» (repetirlo no cambia nada). */
function marcarHecho_(yo, id) {
  return conBloqueo_(function () {
    var d = json_((progresoDe_(yo.alu_id, id) || {}).datos_json, {}) || {};
    if (!d.hecho) {
      d.hecho = ahora_();
      guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: id, datos_json: JSON.stringify(d), actualizado: d.hecho });
    }
    return { hecho: d.hecho };
  });
}

/**
 * Tarea escrita: { respuestas: [textos] }, una por pregunta. Se guarda en PROGRESO (datos_json.escrita, con las preguntas
 * tal como estaban) y deja la entrega pendiente en ENTREGAS, como Reflexion.gs. Hasta que el docente la corrige se puede
 * volver a enviar (la última sustituye a la anterior). Sin IA ni indicios.
 */
function guardarEscrita_(yo, id, x) {
  var c = configLabPropio_(id), preguntas = c.preguntas || [], minimo = Number(c.min_palabras) || 0, resp = x && x.respuestas;
  if (!Array.isArray(resp) || resp.length !== (preguntas.length || 1)) {
    throw new Error('Tu profesor ha cambiado las preguntas de esta tarea. Copia lo que has escrito y recarga la página.');
  }
  var palabras = 0;
  resp = resp.map(function (t, i) {
    var cual = preguntas.length > 1 ? ' en la respuesta ' + (i + 1) : '';
    t = String(t == null ? '' : t).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
    var n = palabrasReflexion_(t);
    if (!n) throw new Error('Falta tu texto' + cual + '.');
    if (n < minimo) throw new Error('Escribe al menos ' + minimo + (minimo === 1 ? ' palabra' : ' palabras') + cual + ' (llevas ' + n + ').');
    if (t.length > MAX_RESPUESTA_ESCRITA) throw new Error('Te has pasado de largo' + cual + ': como mucho ' + MAX_RESPUESTA_ESCRITA + ' caracteres.');
    palabras += n;
    return t;
  });
  var r = { preguntas: preguntas, respuestas: resp, enviada: ahora_() };
  if (JSON.stringify(r).length > MAX_ESCRITA_JSON) throw new Error('Tus respuestas ocupan demasiado entre todas: acórtalas un poco.');
  var resumen = palabras + (palabras === 1 ? ' palabra' : ' palabras') + ' · ' + String(c.enunciado || '').replace(/\s+/g, ' ');
  return conBloqueo_(function () {
    var clave = { alu_id: yo.alu_id, rec_id: id }, e = buscarFila_('ENTREGAS', ['alu_id', 'rec_id'], clave);
    if (e && e.estado === 'completado') throw new Error('Tu profesor ya ha corregido esta tarea.');
    var d = json_((progresoDe_(yo.alu_id, id) || {}).datos_json, {}) || {};
    d.escrita = r;
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], Object.assign({ datos_json: JSON.stringify(d), actualizado: r.enviada }, clave));
    guardarFila_('ENTREGAS', ['alu_id', 'rec_id'], Object.assign({ grupo_id: yo.grupo_id, fecha: r.enviada, texto: textoSeguro_(resumen, 300), capturas: '', estado: 'pendiente' }, clave));
    return { estado: 'pendiente', enviada: r.enviada };
  });
}

/** Lo que ya ha hecho en un lab propio (d = PROGRESO.datos_json): 'hecho', 'entregada' o ''. */
function hechoEnLabPropio_(d) { return d && d.escrita ? 'entregada' : d && d.hecho ? 'hecho' : ''; }

/** La tarea escrita de un alumno para el docente en «Capturas y reflexiones»: [{ pregunta, respuesta }]; null si no hay. */
function escritaParaDocente_(p) {
  var r = (json_(p && p.datos_json, {}) || {}).escrita;
  return r ? r.respuestas.map(function (t, i) { return { pregunta: (r.preguntas || [])[i] || '', respuesta: t }; }) : null;
}
