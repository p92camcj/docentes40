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
  preguntas: 50, pregunta: 1000, opciones: 6, opcion: 300, explicacion: 500
};

function esIdLabPropio_(id) { return String(id == null ? '' : id).indexOf(PREFIJO_LAB_PROPIO) === 0; }

/* La fila de LABS_PROPIOS con la forma de CATALOGO (sin config: leer_ no la trae) */
function cfgLabPropio_(f) {
  return { titulo: f.titulo, descripcion: f.descripcion || TIPOS_LAB_PROPIO[f.tipo] || '', prefijo: 'lab-propio-' + f.id + '-', retos: 0, propio: true, tipo: f.tipo };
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
 *   escrita: { enunciado, min_palabras? (0 = sin mínimo) }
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
    camposPermitidosRP_(c, ['enunciado', 'min_palabras'], 'config', mal);
    r.enunciado = texto(c.enunciado, 'enunciado', L.enunciado);
    r.min_palabras = c.min_palabras == null || c.min_palabras === '' ? 0 : Number(c.min_palabras);
    if (r.min_palabras !== Math.floor(r.min_palabras) || r.min_palabras < 0 || r.min_palabras > L.min_palabras) mal('min_palabras', 'un número entero de 0 a ' + L.min_palabras);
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
