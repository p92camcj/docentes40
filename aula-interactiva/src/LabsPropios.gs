/**
 * LabsPropios.gs — Labs sencillos que crea el docente (hoja LABS_PROPIOS) y el catálogo completo.
 *
 * CATALOGO (Config.gs) son los labs del código. Los propios se guardan en la hoja y se asignan a sesiones igual que
 * los demás. Para mirar un lab por su id, labDe_(id); para recorrerlos todos, catalogo_(). Pistas, tareas, defensas y
 * telemetría siguen mirando CATALOGO. En los criterios y las notas, cada pregunta de un test es un reto (labsConRetos_).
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
  preguntas_escrita: 10, pregunta_escrita: 500, palabras_escrita: 3000,
  intentos: 10
};
/* Tipos de pregunta de un test e intentos por defecto (cuenta el mejor) */
var TIPOS_PREGUNTA_TEST = ['unica', 'varias', 'vf'], OPCIONES_VF = ['Verdadero', 'Falso'], INTENTOS_TEST = 2;
/* Respuestas de una tarea escrita: caracteres de cada una y del JSON entero (PROGRESO.datos_json, una celda) */
var MAX_RESPUESTA_ESCRITA = 10000, MAX_ESCRITA_JSON = 45000;

function esIdLabPropio_(id) { return String(id == null ? '' : id).indexOf(PREFIJO_LAB_PROPIO) === 0; }

/* La fila de LABS_PROPIOS con la forma de CATALOGO (sin config: leer_ no la trae) */
function cfgLabPropio_(f) {
  var test = f.tipo === 'test';
  return { titulo: f.titulo, descripcion: f.descripcion || TIPOS_LAB_PROPIO[f.tipo] || '', archivo: 'LabPropio', prefijo: 'lab-propio-' + f.id + '-', retos: test ? Number(f.retos) || 0 : 0, servidor: test ? 'test' : '', propio: true, tipo: f.tipo,
    ver_aciertos: listaCodigos_(f.ver_aciertos) };
}

/**
 * Los labs propios { id: cfg }, en su orden. Se arman una vez por cada lectura de la hoja (las notas miran el mismo lab
 * muchas veces): quien los reciba no los cambia.
 */
var LABS_PROPIOS_LEIDOS_ = null;
function labsPropios_() {
  var leidas = function () { return (LECTURAS_GUARDADAS_ && LECTURAS_GUARDADAS_.LABS_PROPIOS) || LEIDAS_.LABS_PROPIOS; };
  if (LABS_PROPIOS_LEIDOS_ && LABS_PROPIOS_LEIDOS_.ref === leidas()) return LABS_PROPIOS_LEIDOS_.labs;
  var labs = {};
  leer_('LABS_PROPIOS').forEach(function (f) { if (esIdLabPropio_(f.id)) labs[f.id] = cfgLabPropio_(f); });
  LABS_PROPIOS_LEIDOS_ = { ref: leidas(), labs: labs };
  return labs;
}
/** Ids de los test propios (con alguna pregunta). */
function labsTest_() {
  var l = labsPropios_();
  return Object.keys(l).filter(function (id) { return l[id].tipo === 'test' && l[id].retos > 0; });
}

/** Un lab por su id, del código o propio; null si no existe. LABS_PROPIOS solo se lee si el id es de un lab propio. */
function labDe_(id) {
  id = String(id == null ? '' : id);
  if (CATALOGO.hasOwnProperty(id)) return CATALOGO[id];
  if (!esIdLabPropio_(id)) return null;
  var l = labsPropios_();
  return l.hasOwnProperty(id) ? l[id] : null;
}

/** Todos los labs { id: cfg }: los del código, en su orden, y después los propios por orden de creación. */
function catalogo_() {
  return Object.assign({}, CATALOGO, labsPropios_());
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
 *   test:    { instrucciones?, intentos? (1 a 10; por defecto 2), preguntas: [{ tipo?, enunciado, …, explicacion? }] }, según tipo:
 *            unica (por defecto): opciones: [textos], correcta: índice desde 0
 *            varias:              opciones: [textos], correctas: [índices] (hay que marcar justo esas)
 *            vf:                  correcta: true (verdadero) | false (falso)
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
    camposPermitidosRP_(c, ['instrucciones', 'intentos', 'preguntas'], 'config', mal);
    r.instrucciones = texto(c.instrucciones, 'instrucciones', L.instrucciones, true);
    r.intentos = c.intentos == null || c.intentos === '' ? INTENTOS_TEST : Number(c.intentos);
    if (r.intentos !== Math.floor(r.intentos) || r.intentos < 1 || r.intentos > L.intentos) mal('intentos', 'un número entero de 1 a ' + L.intentos);
    r.preguntas = listaRP_(c.preguntas, 'preguntas', 1, L.preguntas, mal).map(function (p, i) {
      var campo = 'preguntas[' + i + ']';
      if (!esObjetoRP_(p)) { mal(campo, 'debe tener enunciado y su solución'); return null; }
      var t = p.tipo == null || p.tipo === '' ? 'unica' : p.tipo;
      if (TIPOS_PREGUNTA_TEST.indexOf(t) < 0) { mal(campo + '.tipo', 'debe ser "unica", "varias" o "vf"'); return null; }
      camposPermitidosRP_(p, ['tipo', 'enunciado', 'explicacion'].concat(t === 'vf' ? ['correcta'] : t === 'varias' ? ['opciones', 'correctas'] : ['opciones', 'correcta']), campo, mal);
      var q = { tipo: t, enunciado: texto(p.enunciado, campo + '.enunciado', L.pregunta) };
      if (t === 'vf') {
        if (typeof p.correcta !== 'boolean') mal(campo + '.correcta', 'marca si es verdadero o falso');
        q.correcta = p.correcta === true;
        q.explicacion = texto(p.explicacion, campo + '.explicacion', L.explicacion, true);
        return q;
      }
      q.opciones = listaRP_(p.opciones, campo + '.opciones', 2, L.opciones, mal).map(function (o, j) { return texto(o, campo + '.opciones[' + j + ']', L.opcion); });
      if (q.opciones.some(function (o, j) { return o && q.opciones.indexOf(o) !== j; })) mal(campo + '.opciones', 'hay dos iguales');
      if (t === 'varias') {
        q.correctas = indicesTest_(p.correctas, q.opciones.length);
        if (!q.correctas || !q.correctas.length) mal(campo + '.correctas', 'marca al menos una de las opciones como correcta');
      } else if (typeof p.correcta !== 'number' || p.correcta !== Math.floor(p.correcta) || p.correcta < 0 || p.correcta >= q.opciones.length) mal(campo + '.correcta', 'marca cuál de las opciones es la correcta');
      else q.correcta = p.correcta;
      q.explicacion = texto(p.explicacion, campo + '.explicacion', L.explicacion, true);
      return q;
    });
  }
  if (!errores.length && JSON.stringify(r).length > L.config) mal('config', 'ocupa demasiado: acorta los textos o quita preguntas');
  return fin(r);
}

/** Lista de índices de opciones, sin repetir y ordenada; null si no lo es. */
function indicesTest_(v, n) {
  if (!Array.isArray(v) || v.length > n || v.some(function (x) { return typeof x !== 'number' || x !== Math.floor(x) || x < 0 || x >= n; })) return null;
  return v.filter(function (x, i) { return v.indexOf(x) === i; }).sort(function (a, b) { return a - b; });
}

/* ---------- Guardar y borrar (solo el docente) ---------- */

/**
 * Crea un lab propio, o cambia uno si llega su id (el tipo no se puede cambiar): { id?, tipo, titulo, descripcion?, config }.
 * Un test con intentos del alumnado solo admite cambios que no los descoloquen, y se vuelven a corregir (recorregirTest_).
 * Con errores no guarda nada: { ok: false, errores, lab: null }. Si vale, { ok: true, errores: [], lab } (como en
 * panelDatos().catalogo).
 * Al crear, con asignar: { sda_id, act, n } lo pone además al final de los labs de esa sesión, en el mismo bloqueo («✚ Crear
 * lab nuevo»), y devuelve también { sesion, impacto } (como guardarLabsSesiones_). Si la sesión no existe, no crea nada.
 */
function guardarLabPropio(o) {
  exigirDocente_();
  o = o || {};
  var a = !o.id && o.asignar, destino = a ? { sda_id: idSeguro_(a.sda_id), act: idSeguro_(a.act), n: enteroEn_(a.n, 1, 50) } : null, asignado = null;
  var id = o.id ? idSeguro_(o.id) : '', tipo = String(o.tipo || ''), L = LIMITES_LAB_PROPIO, errores = [];
  var mal = function (campo, motivo) { errores.push(errorEnClaroRP_(campo + ': ' + motivo)); };
  var titulo = textoRP_(o.titulo, 'titulo', { max: L.titulo, min: 3, unaLinea: true, codigo: true }, mal);
  var descripcion = textoRP_(o.descripcion, 'descripcion', { max: L.descripcion, opcional: true, unaLinea: true, codigo: true }, mal);
  var v = validarConfigLab_(tipo, o.config);
  errores = errores.concat(v.errores);
  if (errores.length) return { ok: false, errores: errores, lab: null };
  var fallo = '', fila = { tipo: tipo, retos: tipo === 'test' ? v.config.preguntas.length : '', titulo: textoSeguro_(titulo, L.titulo + 1), descripcion: textoSeguro_(descripcion, L.descripcion + 1), config_json: JSON.stringify(v.config), actualizado: ahora_() };
  conBloqueo_(function () {
    /* Hoja pequeña (sin config_json) y solo la escribe el docente */
    var todos = leer_('LABS_PROPIOS');
    if (id) {
      var f = todos.filter(function (x) { return x.id === id; })[0];
      if (!f) throw new Error('Ese lab propio no existe.');
      if (f.tipo !== tipo) throw new Error('El tipo de un lab propio no se puede cambiar: crea otro.');
      if (tipo === 'test' && (fallo = recorregirTest_(id, configLabPropio_(id), v.config))) return;
    } else {
      if (todos.length >= MAX_LABS_PROPIOS) throw new Error('Ya hay ' + MAX_LABS_PROPIOS + ' labs propios: borra alguno para crear otro.');
      do { id = PREFIJO_LAB_PROPIO + aleatorio_(8); } while (todos.some(function (x) { return x.id === id; }));
      fila.creado = fila.actualizado;
    }
    /* Antes de crearlo: falla si la sesión no existe */
    var antes = destino ? prepararLabsSesiones_([Object.assign({ recursos: [] }, destino)]).salida[0].ses_id : '';
    fila.id = id;
    guardarFila_('LABS_PROPIOS', ['id'], fila);
    if (destino) {
      var s = leer_('SESIONES').filter(function (x) { return x.ses_id === antes; })[0];
      asignado = guardarLabsSesiones_([Object.assign({ recursos: (s ? listaCodigos_(s.recursos) : []).concat([id]) }, destino)], true);
    }
  });
  if (fallo) return { ok: false, errores: [fallo], lab: null };
  var r = { ok: true, errores: [], lab: fichaCatalogo_(id, cfgLabPropio_(fila)) };
  if (asignado) { r.sesion = asignado.sesiones[0]; r.impacto = asignado.impacto; }
  return r;
}

/**
 * Un lab propio entero, para editarlo: { id, tipo, titulo, descripcion, config, respuestas }. respuestas: en un test, cuántos
 * alumnos lo han hecho ya (el panel avisa antes de editar; qué se puede cambiar entonces lo decide recorregirTest_).
 */
function labPropio(id) {
  exigirDocente_();
  id = idSeguro_(id);
  var f = buscarFila_('LABS_PROPIOS', ['id'], { id: id });
  if (!f) throw new Error('Ese lab propio no existe.');
  return { id: id, tipo: f.tipo, titulo: f.titulo, descripcion: f.descripcion, config: json_(f.config_json, {}) || {},
    respuestas: f.tipo === 'test' ? conIntentosTest_(id).filter(function (p) { return p.alu_id !== 'DOCENTE'; }).length : 0 };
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

/* ---------- La página del alumnado (LabPropio.html) ---------- */

function configLabPropio_(id) {
  var f = buscarFila_('LABS_PROPIOS', ['id'], { id: id });
  return json_(f && f.config_json, {}) || {};
}

/**
 * Lo que recibe la página en window.__aulaLab (con ella, sin otra llamada). quien: { alu_id, grupo_id }; p: su fila de PROGRESO o null. La nota no va:
 * el alumnado la ve en el aula («Mis notas por criterio»). De un test van solo las preguntas (testPublico_): las
 * soluciones y las explicaciones nunca salen al navegador del alumnado.
 */
function fichaLabPropio_(quien, id, cfg, p) {
  var d = json_(p && p.datos_json, {}) || {}, c = configLabPropio_(id), r = { id: id, tipo: cfg.tipo, titulo: cfg.titulo, descripcion: cfg.descripcion };
  if (cfg.tipo === 'test') {
    r.config = testPublico_(c); r.huella = huellaTest_(c); r.test = estadoTest_(c, d.test, quien.alu_id === 'DOCENTE', veAciertosTest_(cfg, quien.grupo_id));
    return r;
  }
  r.config = c;
  if (cfg.tipo === 'enlace') { r.hecho = d.hecho || ''; return r; }
  var e = d.escrita ? buscarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: quien.alu_id, rec_id: id }) : null;
  r.respuestas = d.escrita ? d.escrita.respuestas : [];
  r.enviada = d.escrita ? d.escrita.enviada : '';
  r.estado = e ? e.estado || 'pendiente' : '';
  r.max_respuesta = MAX_RESPUESTA_ESCRITA;
  return r;
}

/** Llamadas de la página (por aulaRecurso, que ya ha comprobado el acceso): hechoLab (enlace), guardarEscrita y guardarTest. */
var TIPO_DE_ACCION_PROPIA = { hechoLab: 'enlace', guardarEscrita: 'escrita', guardarTest: 'test' };
function accionLabPropio_(accion, yo, id, cfg, args) {
  if (cfg.tipo !== TIPO_DE_ACCION_PROPIA[accion]) throw new Error('Llamada no válida.');
  return accion === 'hechoLab' ? marcarHecho_(yo, id) : accion === 'guardarTest' ? guardarTest_(yo, id, args[0]) : guardarEscrita_(yo, id, args[0]);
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

/* ---------- Test: corrección en el servidor ---------- */
/*
 * PROGRESO.datos_json de un test: test = { usados, intentos: [{ fecha, respuestas: [[índices marcados]] }] } y hechos = las
 * preguntas (desde 0) acertadas en su mejor intento, como los retos de los demás labs. retos = cuántas y nota = 0-10
 * (cada pregunta pesa lo mismo; está bien solo si marca justo las correctas; fallar no resta).
 */

/** Los textos de las opciones y los índices correctos de una pregunta, sea del tipo que sea. */
function opcionesTest_(q) { return q.tipo === 'vf' ? OPCIONES_VF : q.opciones; }
function solucionTest_(q) { return q.tipo === 'vf' ? [q.correcta ? 0 : 1] : q.tipo === 'varias' ? q.correctas : [q.correcta]; }

/** Lo único de un test que puede ver el alumnado: campos elegidos uno a uno (sin correcta, correctas ni explicacion). */
function testPublico_(c) {
  return { instrucciones: c.instrucciones || '', preguntas: (c.preguntas || []).map(function (q) {
    return { tipo: q.tipo, enunciado: q.enunciado, opciones: opcionesTest_(q).slice() };
  }) };
}
/** Huella de las preguntas públicas, para saber si han cambiado mientras contestaba (no depende de las soluciones). */
function huellaTest_(c) {
  var t = JSON.stringify(testPublico_(c).preguntas), h = 0;
  for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 2147483647;
  return t.length + '-' + h;
}

/** Preguntas acertadas (índices) con unas respuestas ya validadas. */
function aciertosTest_(c, respuestas) {
  var l = [];
  c.preguntas.forEach(function (q, i) { if (JSON.stringify(solucionTest_(q)) === JSON.stringify(respuestas[i])) l.push(i); });
  return l;
}
/** El mejor intento (con empate, el primero): { respuestas, aciertos }; null sin intentos. */
function mejorIntentoTest_(c, t) {
  var mejor = null;
  ((t && t.intentos) || []).forEach(function (x) {
    var a = aciertosTest_(c, x.respuestas);
    if (!mejor || a.length > mejor.aciertos.length) mejor = { respuestas: x.respuestas, aciertos: a };
  });
  return mejor;
}

/**
 * Cómo va en el test, para su página: { usados, max (0 = sin límite, el docente), total, mejor, ultimo (aciertos), ultimas
 * (sus últimas respuestas), fin (sin intentos o todo bien), detalle }. Al terminar, detalle = { respuestas (las suyas, en su
 * mejor intento), bien }: bien, cuáles acierta, es null hasta que el docente lo autoriza a su grupo (ver; así no se lo
 * cuenta a quien aún no lo ha hecho). La correcta no se dice nunca.
 */
function veAciertosTest_(cfg, grupoId) { return !!grupoId && cfg.ver_aciertos.indexOf(grupoId) >= 0; }
function estadoTest_(c, t, docente, ver) {
  var l = (t && t.intentos) || [], usados = (t && t.usados) || 0, mejor = mejorIntentoTest_(c, t), ult = l[l.length - 1], total = c.preguntas.length;
  var fin = !docente && !!mejor && (usados >= c.intentos || mejor.aciertos.length === total);
  return { usados: usados, max: docente ? 0 : c.intentos, total: total, mejor: mejor ? mejor.aciertos.length : 0,
    ultimo: ult ? aciertosTest_(c, ult.respuestas).length : 0, ultimas: ult ? ult.respuestas : [], fin: fin,
    detalle: fin ? { respuestas: mejor.respuestas, bien: ver ? c.preguntas.map(function (q, i) { return mejor.aciertos.indexOf(i) >= 0; }) : null } : null };
}

/** Lo que va a PROGRESO con los intentos de t (d = datos_json, se cambia). */
function filaTest_(aluId, id, c, d, t) {
  var a = mejorIntentoTest_(c, t).aciertos;
  d.test = t; d.hechos = a;
  return { alu_id: aluId, rec_id: id, datos_json: JSON.stringify(d), retos: String(a.length), nota: coma_(redondeo1_(a.length / c.preguntas.length * 10)) };
}

/**
 * Un intento: { intento (1, 2, …), huella, respuestas: [[índices marcados] por pregunta] }. Hay que contestarlas todas (si
 * no, no gasta intento). Repetir el mismo envío (doble toque, red lenta) no gasta otro. El docente, sin límite: se
 * guardan sus últimos intentos.
 */
function guardarTest_(yo, id, x) {
  x = x || {};
  return conBloqueo_(function () {
    var c = configLabPropio_(id), resp = Array.isArray(x.respuestas) ? x.respuestas : [], docente = yo.alu_id === 'DOCENTE', ver = veAciertosTest_(labDe_(id), yo.grupo_id);
    if (x.huella !== huellaTest_(c) || resp.length !== c.preguntas.length) throw new Error('Tu profesor ha cambiado las preguntas de este test. Recarga la página para ver las nuevas.');
    resp = c.preguntas.map(function (q, i) {
      var r = indicesTest_(resp[i], opcionesTest_(q).length);
      if (!r || !r.length) throw new Error('Falta tu respuesta a la pregunta ' + (i + 1) + '.');
      if (r.length > 1 && q.tipo !== 'varias') throw new Error('En la pregunta ' + (i + 1) + ' solo se puede marcar una opción.');
      return r;
    });
    var d = json_((progresoDe_(yo.alu_id, id) || {}).datos_json, {}) || {}, t = d.test || { usados: 0, intentos: [] }, n = Number(x.intento);
    var ult = t.intentos[t.intentos.length - 1];
    if (ult && n === t.usados && JSON.stringify(ult.respuestas) === JSON.stringify(resp)) return estadoTest_(c, t, docente, ver);
    if (estadoTest_(c, t, docente).fin) throw new Error('Ya has terminado este test: no te quedan intentos.');
    if (n !== t.usados + 1) throw new Error('Ya habías enviado ese intento desde otra ventana. Recarga la página.');
    var ahora = ahora_();
    t = { usados: n, intentos: t.intentos.concat([{ fecha: ahora, respuestas: resp }]).slice(-LIMITES_LAB_PROPIO.intentos) };
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], Object.assign(filaTest_(yo.alu_id, id, c, d, t), { actualizado: ahora }));
    return estadoTest_(c, t, docente, ver);
  });
}

/** Filas de PROGRESO con algún intento de un test (también las pruebas del docente). */
function conIntentosTest_(id) { return leer_('PROGRESO').filter(function (p) { return p.rec_id === id && (json_(p.datos_json, {}) || {}).test; }); }

/**
 * Al cambiar un test (dentro del bloqueo, antes de guardarlo). Si ya hay intentos del alumnado se pueden corregir textos,
 * soluciones, explicaciones e intentos, pero no añadir, quitar ni mover preguntas u opciones (sus respuestas van por
 * posición): devuelve el motivo y no toca nada. Si vale, vuelve a corregir los intentos con las soluciones nuevas y
 * devuelve ''. Las pruebas del docente no impiden nada: si ya no encajan, se vacían.
 */
function recorregirTest_(id, antes, c) {
  var filas = conIntentosTest_(id);
  if (!filas.length) return '';
  var movido = function (a, b) { return a.length !== b.length || b.some(function (t, i) { return t !== a[i] && a.indexOf(t) >= 0; }); };
  var textos = function (x) { return x.preguntas.map(function (q) { return q.enunciado; }); };
  var cambia = movido(textos(antes), textos(c)) || c.preguntas.some(function (q, i) { return q.tipo !== antes.preguntas[i].tipo || movido(opcionesTest_(antes.preguntas[i]), opcionesTest_(q)); });
  if (cambia && filas.some(function (p) { return p.alu_id !== 'DOCENTE'; })) {
    return 'Preguntas: ya hay alumnado que ha hecho este test. Puedes corregir textos y soluciones, pero no añadir, quitar ni mover preguntas u opciones: para eso, crea otro test.';
  }
  var nuevas = [];
  filas.forEach(function (p) {
    var d = json_(p.datos_json, {}), f;
    if (cambia) { delete d.test; delete d.hechos; f = { alu_id: p.alu_id, rec_id: id, datos_json: JSON.stringify(d), retos: '', nota: '' }; }
    else f = filaTest_(p.alu_id, id, c, d, d.test);
    if (f.datos_json !== p.datos_json || f.nota !== p.nota) nuevas.push(f);
  });
  guardarFilas_('PROGRESO', ['alu_id', 'rec_id'], nuevas);
  return '';
}

/** Enunciados de un test en una línea corta (pantalla de criterios de cada reto). */
function enunciadosTest_(id) {
  return (configLabPropio_(id).preguntas || []).map(function (q) { var t = q.enunciado.replace(/\s+/g, ' '); return t.length > 90 ? t.slice(0, 89) + '…' : t; });
}

/**
 * Resultados de un test en un grupo (docente), con el mejor intento de cada alumno (en el Taller, también las pruebas del docente):
 * { id, titulo, intentos, ver (el grupo puede ver cuáles tiene bien), hechos (cuántos lo han hecho), preguntas: [{ n, tipo, enunciado, explicacion, aciertos,
 *   opciones: [{ texto, correcta, veces }] }], filas: [{ nombre, usados, aciertos, nota, bien: [true|false] | null }] }.
 */
function resultadosTest(grupoId, id) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId); id = idSeguro_(id);
  if (labsTest_().indexOf(id) < 0) throw new Error('Ese test no existe.');
  var g = grupoNotas_(grupoId), c = configLabPropio_(id), porAlu = {};
  leer_('PROGRESO').forEach(function (p) { if (p.rec_id === id) porAlu[p.alu_id] = p; });
  var preguntas = c.preguntas.map(function (q, i) {
    var sol = solucionTest_(q);
    return { n: i + 1, tipo: q.tipo, enunciado: q.enunciado, explicacion: q.explicacion || '', aciertos: 0,
      opciones: opcionesTest_(q).map(function (t, j) { return { texto: t, correcta: sol.indexOf(j) >= 0, veces: 0 }; }) };
  });
  var filas = alumnadoNotasGrupo_(g).map(function (a) {
    var p = porAlu[a.alu_id], t = (json_(p && p.datos_json, {}) || {}).test, m = mejorIntentoTest_(c, t);
    if (!m) return { nombre: a.nombre, usados: 0, aciertos: 0, nota: '', bien: null };
    m.aciertos.forEach(function (i) { preguntas[i].aciertos++; });
    m.respuestas.forEach(function (r, i) { r.forEach(function (j) { preguntas[i].opciones[j].veces++; }); });
    return { nombre: a.nombre, usados: t.usados, aciertos: m.aciertos.length, nota: p.nota, bien: preguntas.map(function (q, i) { return m.aciertos.indexOf(i) >= 0; }) };
  });
  return { id: id, titulo: tituloRecurso_(id), intentos: c.intentos, ver: veAciertosTest_(labDe_(id), grupoId), hechos: filas.filter(function (f) { return f.bien; }).length, preguntas: preguntas, filas: filas };
}

/**
 * Deja (ver: true) o deja de dejar (false) que el alumnado de un grupo que ya ha terminado un test vea qué preguntas tiene
 * bien y cuáles mal. De entrada, ningún grupo lo ve. Las soluciones no se ven nunca. { ver }
 */
function autorizarAciertosTest(grupoId, id, ver) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId); id = idSeguro_(id);
  return conBloqueo_(function () {
    if (labsTest_().indexOf(id) < 0) throw new Error('Ese test no existe.');
    grupoNotas_(grupoId);
    var l = labDe_(id).ver_aciertos.filter(function (g) { return g !== grupoId; });
    if (ver === true) l.push(grupoId);
    guardarFila_('LABS_PROPIOS', ['id'], { id: id, ver_aciertos: l.join(',') });
    return { ver: ver === true };
  });
}

/** Lo que ya ha hecho en un lab propio (d = PROGRESO.datos_json): 'hecho', 'entregada', 'test' (algún intento) o ''. */
function hechoEnLabPropio_(d) { return d && d.escrita ? 'entregada' : d && d.test ? 'test' : d && d.hecho ? 'hecho' : ''; }

/** La tarea escrita de un alumno para el docente en «Capturas y reflexiones»: [{ pregunta, respuesta }]; null si no hay. */
function escritaParaDocente_(p) {
  var r = (json_(p && p.datos_json, {}) || {}).escrita;
  return r ? r.respuestas.map(function (t, i) { return { pregunta: (r.preguntas || [])[i] || '', respuesta: t }; }) : null;
}
