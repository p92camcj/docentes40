/**
 * Analisis.gs — Indicadores objetivos de cada alumno al entregar una tarea (por reto y por tarea) e indicios para revisar.
 *
 * Al entregar (TURNED_IN) o cerrarse por plazo (CERRADA_POR_PLAZO), con la telemetría de los retos (TELEMETRIA,
 * Telemetria.gs; ya no cambia: los retos de una tarea entregada no suman) y el valor congelado de cada reto
 * (HISTORIAL_ENTREGAS.detalle):
 *   - por reto: tiempo activo, intentos, pistas 1 y 2, teoría consultada (veces y segundos), teclas, pegados, caracteres
 *     pegados y su porcentaje sobre lo escrito (pegado / (teclas + pegado)), trozos de texto pegado guardados, días
 *     distintos (primero y último), y la rapidez: tiempo / mediana del grupo en ese reto (los demás alumnos de la tarea
 *     que lo superaron, con telemetría) y tiempo / mediana del propio alumno en sus otros retos superados del lab;
 *   - por tarea: lo mismo sumado (los días, sin repetir), rapidez frente al grupo con el tiempo total y frente a sí mismo
 *     con la mediana de sus retos, los retos con indicios y la propuesta de validación oral.
 * Indicios (umbrales configurables en AJUSTES, clave «umbrales_analisis»): mucho texto pegado, mucho más rápido que el
 * grupo o que él mismo, superado casi sin tiempo de trabajo. NUNCA restan nota: solo proponen validarlo en el oral.
 * Sin telemetría (retos hechos antes de que existiera, o fuera del aula) no se valora nada: «sin_telemetria».
 * Con un solo alumno (o pocos) no hay mediana del grupo: rapidez frente al grupo null y sin ese indicio.
 *
 * Se guarda en ANALISIS: una fila por alumno, tarea y reto (índice desde 0) y otra con reto vacío para la tarea.
 * Se recalcula toda la tarea (la mediana del grupo cambia con cada entrega) al anotar entregas o cierres, con las
 * prórrogas y al cambiar los umbrales; solo escribe lo que cambia. Una entrega que deja de contar (anulada a tiempo,
 * prórroga) deja sus filas vacías. Solo docente: el texto pegado se sigue leyendo de TELEMETRIA (analisisTarea).
 */
var UMBRALES_ANALISIS = {
  pegado_pct: 0.5,       /* parte de lo escrito que es pegado (0-1) a partir de la que es indicio */
  pegado_min_car: 80,    /* y con al menos estos caracteres pegados */
  rapidez_grupo: 0.25,   /* tiempo / mediana del grupo igual o menor: indicio */
  rapidez_propia: 0.25,  /* tiempo / mediana de sus otros retos igual o menor: indicio */
  min_grupo: 3,          /* compañeros con datos que hacen falta para comparar con el grupo */
  min_propios: 3,        /* otros retos propios con datos que hacen falta para comparar consigo mismo */
  tiempo_min_seg: 20     /* superado con menos segundos activos: indicio */
};
var LIMITES_UMBRALES = {
  pegado_pct: [0, 1], pegado_min_car: [0, 100000], rapidez_grupo: [0, 1], rapidez_propia: [0, 1],
  min_grupo: [1, 100], min_propios: [1, 100], tiempo_min_seg: [0, 3600]
};
var CLAVES_ANALISIS = ['alu_id', 'tarea_id', 'reto'];

/** Umbrales en uso: los guardados en AJUSTES (los que sean válidos) sobre los de por defecto. */
function umbralesAnalisis_() {
  var f = buscarFila_('AJUSTES', ['clave'], { clave: 'umbrales_analisis' }), g = json_(f && f.valor, {}) || {}, u = {};
  Object.keys(UMBRALES_ANALISIS).forEach(function (k) {
    var v = Number(g[k]), l = LIMITES_UMBRALES[k];
    u[k] = g[k] !== '' && g[k] != null && !isNaN(v) && v >= l[0] && v <= l[1] ? v : UMBRALES_ANALISIS[k];
  });
  return u;
}

function mediana_(l) {
  if (!l.length) return null;
  var s = l.slice().sort(function (a, b) { return a - b; }), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
function redondeo2_(x) { return x === null || x === undefined ? null : Math.round(x * 100 + 1e-9) / 100; }
/** Segundos → «45 s», «3 min», «3 min 20 s», «1 h 5 min». */
function duracionTexto_(s) {
  s = Math.round(Number(s) || 0);
  if (s < 60) return s + ' s';
  if (s < 3600) return Math.floor(s / 60) + ' min' + (s % 60 ? ' ' + (s % 60) + ' s' : '');
  return Math.floor(s / 3600) + ' h' + (Math.floor(s % 3600 / 60) ? ' ' + Math.floor(s % 3600 / 60) + ' min' : '');
}
function porcentaje_(x) { return Math.round(x * 100) + ' %'; }
function vecesTexto_(r) { return coma_(redondeoNota_(1 / r, 1)); }

/** Lecturas comunes: telemetría por «alu|rec|índice», progreso por «alu|rec», historial, tareas y umbrales. */
function contextoAnalisis_() {
  var ctx = { tel: {}, prog: {}, hist: leer_('HISTORIAL_ENTREGAS'), umbrales: umbralesAnalisis_() };
  leer_('TELEMETRIA').forEach(function (f) { ctx.tel[f.alu_id + '|' + f.rec_id + '|' + f.reto] = f; });
  leer_('PROGRESO').forEach(function (p) { ctx.prog[p.alu_id + '|' + p.rec_id] = json_(p.datos_json, {}) || {}; });
  return ctx;
}

/** Indicadores de un reto de un alumno (sin las comparaciones). det: valor congelado de cada reto de la tarea. */
function indicadoresReto_(alu, rec, i, det, ctx) {
  var cfg = CATALOGO[rec], k = claveDeIndice_(rec, i), f = ctx.tel[alu + '|' + rec + '|' + i];
  var d = ctx.prog[alu + '|' + rec] || {}, p = d.pistas && d.pistas[k] ? Number(d.pistas[k].n) || 0 : 0;
  var valor = Number(det[k]) || 0;
  var o = { reto: i, clave: k, titulo: (cfg.nombres || [])[i] || '', superado: valor > 0, valor: valor,
    pista1: !!(f && f.pista1) || p >= 1, pista2: !!(f && f.pista2) || p >= 2 };
  if (!f) { o.sin_telemetria = true; return o; }
  var n = function (c) { return Number(f[c]) || 0; }, dias = json_(f.dias, []), textos = json_(f.texto_pegado, []);
  o.sin_telemetria = false;
  o.tiempo_seg = n('activo_seg'); o.intentos = n('intentos');
  o.teoria_veces = n('teoria_veces'); o.teoria_seg = n('teoria_seg');
  o.teclas = n('teclas'); o.pegados = n('pegados'); o.pegado_car = n('pegado_car');
  o.pegado_pct = o.teclas + o.pegado_car ? redondeo2_(o.pegado_car / (o.teclas + o.pegado_car)) : 0;
  o.textos_pegados = Array.isArray(textos) ? textos.length : 0;
  o.dias = Array.isArray(dias) ? dias.length : 0;
  o.primer_dia = o.dias ? dias[0] : ''; o.ultimo_dia = o.dias ? dias[dias.length - 1] : '';
  o.inicio = f.inicio || '';
  return o;
}

/** Indicio de pegado (vale también para la tarea entera). */
function indicioPegado_(o, U) {
  if (o.pegado_car < U.pegado_min_car || o.pegado_pct < U.pegado_pct) return null;
  return { clave: 'pegado', valor: o.pegado_pct, umbral: U.pegado_pct,
    texto: 'Pegó el ' + porcentaje_(o.pegado_pct) + ' de lo que escribió (' + o.pegado_car + ' caracteres en ' + o.pegados + ' pegado' + (o.pegados === 1 ? '' : 's') + ')' };
}
function indicioGrupo_(o, U) {
  if (o.rapidez_grupo === null || o.rapidez_grupo > U.rapidez_grupo) return null;
  return { clave: 'rapido_grupo', valor: o.rapidez_grupo, umbral: U.rapidez_grupo,
    texto: vecesTexto_(Math.max(o.rapidez_grupo, 0.01)) + ' veces más rápido que la mediana del grupo (' + duracionTexto_(o.tiempo_seg) + ' frente a ' + duracionTexto_(o.mediana_grupo_seg) + ')' };
}

/**
 * Cálculo de una tarea: { filas: [filas de ANALISIS], alumnos: [alu_id con entrega congelada] }. No escribe.
 */
function calculoAnalisisTarea_(t, ctx) {
  var rec = t.rec_id, retos = retosDeTarea_(t), U = ctx.umbrales, cfg = CATALOGO[rec];
  var hist = ctx.hist.filter(function (f) { return f.tarea_id === t.tarea_id; }), alus = [];
  hist.forEach(function (f) { if (f.alu_id && alus.indexOf(f.alu_id) < 0) alus.push(f.alu_id); });
  var entregas = {};
  alus.forEach(function (a) {
    var e = estadoEntregaTarea_(t, hist.filter(function (f) { return f.alu_id === a; }));
    if (ENTREGAS_CONGELADAS.indexOf(e.estado) >= 0) entregas[a] = { estado: e.estado, detalle: json_(e.detalle, {}) || {} };
  });
  var conEntrega = Object.keys(entregas), base = {};
  conEntrega.forEach(function (a) { base[a] = retos.map(function (i) { return indicadoresReto_(a, rec, i, entregas[a].detalle, ctx); }); });
  var conDatos = function (o) { return o && !o.sin_telemetria && o.superado && o.tiempo_seg > 0; };
  var filas = [];
  conEntrega.forEach(function (a) {
    var lista = base[a], d = ctx.prog[a + '|' + rec] || {};
    lista.forEach(function (o, j) {
      /* Frente al grupo: los demás alumnos de la tarea que superaron este reto, con telemetría */
      var otros = conEntrega.filter(function (b) { return b !== a; }).map(function (b) { return base[b][j]; }).filter(conDatos).map(function (x) { return x.tiempo_seg; });
      /* Frente a sí mismo: sus otros retos superados del lab con telemetría (estén o no en una tarea) */
      var propios = clavesRetos_(rec).map(function (k, i) { return i; }).filter(function (i) {
        var f = ctx.tel[a + '|' + rec + '|' + i];
        return i !== o.reto && f && Number(f.activo_seg) > 0 && superado_(d, cfg, claveDeIndice_(rec, i));
      }).map(function (i) { return Number(ctx.tel[a + '|' + rec + '|' + i].activo_seg); });
      o.n_grupo = otros.length; o.n_propios = propios.length;
      o.mediana_grupo_seg = otros.length >= U.min_grupo ? mediana_(otros) : null;
      o.mediana_propia_seg = propios.length >= U.min_propios ? mediana_(propios) : null;
      var listo = conDatos(o);
      o.rapidez_grupo = listo && o.mediana_grupo_seg ? redondeo2_(o.tiempo_seg / o.mediana_grupo_seg) : null;
      o.rapidez_propia = listo && o.mediana_propia_seg ? redondeo2_(o.tiempo_seg / o.mediana_propia_seg) : null;
      var ind = [];
      if (!o.sin_telemetria) {
        ind.push(indicioPegado_(o, U));
        if (listo) ind.push(indicioGrupo_(o, U));
        if (o.rapidez_propia !== null && o.rapidez_propia <= U.rapidez_propia) ind.push({ clave: 'rapido_propio', valor: o.rapidez_propia, umbral: U.rapidez_propia,
          texto: vecesTexto_(Math.max(o.rapidez_propia, 0.01)) + ' veces más rápido que en sus otros retos (' + duracionTexto_(o.tiempo_seg) + ' frente a ' + duracionTexto_(o.mediana_propia_seg) + ')' });
        if (o.superado && o.tiempo_seg < U.tiempo_min_seg) ind.push({ clave: 'poco_tiempo', valor: o.tiempo_seg, umbral: U.tiempo_min_seg,
          texto: 'Superado con solo ' + duracionTexto_(o.tiempo_seg) + ' de trabajo registrado' });
      }
      o.indicios = ind.filter(Boolean);
    });

    /* La tarea entera: sumas de los retos con telemetría */
    var con = lista.filter(function (o) { return !o.sin_telemetria; }), suma = function (c) { return con.reduce(function (s, o) { return s + o[c]; }, 0); };
    var dias = {};
    con.forEach(function (o) {
      var f = ctx.tel[a + '|' + rec + '|' + o.reto];
      (json_(f.dias, []) || []).forEach(function (x) { dias[x] = true; });
    });
    var diasL = Object.keys(dias).sort();
    var tarea = { retos: lista.length, superados: lista.filter(function (o) { return o.superado; }).length, retos_con_telemetria: con.length,
      sin_telemetria: !con.length,
      pistas1: lista.filter(function (o) { return o.pista1; }).length, pistas2: lista.filter(function (o) { return o.pista2; }).length };
    var indT = [];
    if (con.length) {
      ['tiempo_seg', 'intentos', 'teoria_veces', 'teoria_seg', 'teclas', 'pegados', 'pegado_car', 'textos_pegados'].forEach(function (c) { tarea[c] = suma(c); });
      tarea.pegado_pct = tarea.teclas + tarea.pegado_car ? redondeo2_(tarea.pegado_car / (tarea.teclas + tarea.pegado_car)) : 0;
      tarea.dias = diasL.length; tarea.primer_dia = diasL[0] || ''; tarea.ultimo_dia = diasL[diasL.length - 1] || '';
      var totales = conEntrega.filter(function (b) { return b !== a; }).map(function (b) {
        var c = base[b].filter(function (o) { return !o.sin_telemetria; });
        return c.length ? c.reduce(function (s, o) { return s + o.tiempo_seg; }, 0) : 0;
      }).filter(function (x) { return x > 0; });
      tarea.n_grupo = totales.length;
      tarea.mediana_grupo_seg = totales.length >= U.min_grupo ? mediana_(totales) : null;
      tarea.rapidez_grupo = tarea.mediana_grupo_seg && tarea.tiempo_seg > 0 && tarea.superados ? redondeo2_(tarea.tiempo_seg / tarea.mediana_grupo_seg) : null;
      var rp = lista.map(function (o) { return o.rapidez_propia; }).filter(function (x) { return x !== null; });
      tarea.rapidez_propia = rp.length ? redondeo2_(mediana_(rp)) : null;
      indT.push(indicioPegado_(tarea, U));
      indT.push(indicioGrupo_(tarea, U));
      indT = indT.filter(Boolean);
    }
    var conIndicios = lista.filter(function (o) { return o.indicios.length; });
    tarea.retos_con_indicios = conIndicios.map(function (o) { return o.reto; });
    var validar = conIndicios.length > 0 || indT.length > 0;
    tarea.propuesta = !validar ? '' : conIndicios.length
      ? 'Validar en el oral: ' + conIndicios.map(function (o) { return 'reto ' + (o.reto + 1) + (o.titulo ? ' «' + o.titulo + '»' : ''); }).join(', ')
      : 'Validar en el oral la tarea entera';
    var estado = entregas[a].estado;
    filas.push({ alu_id: a, tarea_id: t.tarea_id, rec_id: rec, reto: '', estado: estado, indicadores: JSON.stringify(tarea),
      indicios: JSON.stringify(indT), validacion_oral: validar ? 'sí' : 'no' });
    lista.forEach(function (o) {
      var ind = o.indicios; delete o.indicios;
      filas.push({ alu_id: a, tarea_id: t.tarea_id, rec_id: rec, reto: String(o.reto), estado: estado, indicadores: JSON.stringify(o),
        indicios: JSON.stringify(ind), validacion_oral: ind.length ? 'sí' : 'no' });
    });
  });
  return { filas: filas, alumnos: conEntrega };
}

/** Tareas que se analizan: abiertas o cerradas, de labs con retos (todas, o las de la lista de ids). */
function tareasAnalisis_(ids) {
  return leer_('TAREAS').filter(function (t) {
    return t.tarea_id && CATALOGO[t.rec_id] && CATALOGO[t.rec_id].retos && (t.estado === 'abierta' || t.estado === 'cerrada') &&
      (!ids || ids.indexOf(t.tarea_id) >= 0);
  });
}

/**
 * Calcula y guarda en ANALISIS los indicadores de las tareas (ids; sin ids, todas). Solo escribe lo que cambia; las
 * filas de quien ya no tiene la entrega congelada se vacían. Devuelve cuántas filas ha escrito.
 */
function recalcularAnalisisTareas_(ids) {
  var calc = conLecturaGuardada_(function () {
    var ctx = contextoAnalisis_(), filas = [], tareas = tareasAnalisis_(ids);
    tareas.forEach(function (t) { filas = filas.concat(calculoAnalisisTarea_(t, ctx).filas); });
    return { filas: filas, tareas: tareas.map(function (t) { return t.tarea_id; }) };
  });
  if (!calc.tareas.length) return 0;
  return conBloqueo_(function () {
    var previas = {}, nuevas = {}, escribir = [], ahora = ahora_();
    leer_('ANALISIS').forEach(function (f) {
      if (calc.tareas.indexOf(f.tarea_id) >= 0) previas[clave_(CLAVES_ANALISIS.map(function (c) { return f[c]; }))] = f;
    });
    calc.filas.forEach(function (o) {
      var k = clave_(CLAVES_ANALISIS.map(function (c) { return o[c]; })), p = previas[k];
      nuevas[k] = true;
      if (p && p.estado === o.estado && p.indicadores === o.indicadores && p.indicios === o.indicios && p.validacion_oral === o.validacion_oral) return;
      o.actualizado = ahora;
      escribir.push(o);
    });
    Object.keys(previas).forEach(function (k) {
      var p = previas[k];
      if (nuevas[k] || (p.estado === '' && p.indicadores === '')) return;
      var o = { estado: '', indicadores: '', indicios: '', validacion_oral: '', actualizado: ahora };
      CLAVES_ANALISIS.forEach(function (c) { o[c] = p[c]; });
      escribir.push(o);
    });
    guardarFilas_('ANALISIS', CLAVES_ANALISIS, escribir);
    return escribir.length;
  });
}

/** Igual, sin dejar que un fallo del análisis pare lo demás (entregas, cierres): el error queda en ANALISIS_ULTIMA. */
function recalcularAnalisisSeguro_(ids) {
  try { return recalcularAnalisisTareas_(ids); } catch (e) {
    try { PropertiesService.getScriptProperties().setProperty('ANALISIS_ULTIMA', ahora_() + ' · error: ' + (e && e.message || e)); } catch (x) { /* nada */ }
    return 0;
  }
}

/** Docente: umbrales de los indicios en uso y los de por defecto. */
function umbralesAnalisis() {
  exigirDocente_();
  return { umbrales: umbralesAnalisis_(), por_defecto: Object.assign({}, UMBRALES_ANALISIS), limites: Object.assign({}, LIMITES_UMBRALES) };
}

/**
 * Docente: cambia los umbrales ({ clave: número }; los que no se den siguen igual). Si alguno no vale, no guarda
 * ninguno. Recalcula el análisis de todas las tareas. Devuelve los umbrales en uso.
 */
function guardarUmbralesAnalisis(d) {
  exigirDocente_();
  d = d && typeof d === 'object' ? d : {};
  var u = umbralesAnalisis_();
  Object.keys(d).forEach(function (k) {
    if (!LIMITES_UMBRALES.hasOwnProperty(k)) throw new Error('Umbral desconocido: ' + k);
    var v = Number(String(d[k]).replace(',', '.')), l = LIMITES_UMBRALES[k];
    if (d[k] === '' || d[k] == null || isNaN(v) || v < l[0] || v > l[1]) throw new Error('Umbral no válido (' + k + ': de ' + l[0] + ' a ' + l[1] + '): ' + d[k]);
    u[k] = /^min_/.test(k) ? Math.round(v) : v;
  });
  conBloqueo_(function () { guardarFila_('AJUSTES', ['clave'], { clave: 'umbrales_analisis', valor: JSON.stringify(u), actualizado: ahora_() }); });
  recalcularAnalisisTareas_();
  return u;
}

/** Texto de cada cambio de HISTORIAL_ENTREGAS para el informe del docente. */
var TEXTOS_HISTORIAL = {
  TURNED_IN: 'Entregada', RECLAIMED_BY_STUDENT: 'Anulada por el alumno', RETURNED: 'Devuelta en Classroom',
  ANULADA_FUERA_DE_PLAZO: 'Anulación fuera de plazo: sigue contando la entrega', CERRADA_POR_PLAZO: 'Cerrada por plazo (cuenta como entregada)',
  NEW: 'Creada en Classroom', CREATED: 'Creada en Classroom'
};
function textoHistorial_(f) {
  if (f.estado === 'PRORROGA') return f.detalle ? 'Prórroga hasta ' + f.detalle : 'Prórroga quitada';
  return TEXTOS_HISTORIAL[f.estado] || f.estado;
}

/**
 * Docente: informe técnico de una tarea, por alumno. Lee cada hoja una sola vez.
 * { tarea_id, titulo, rec_id, lab, grupo_id, vencimiento, retos: [{ reto, titulo }], umbrales,
 *   alumnos: [{ alu_id, nombre, estado (el de ANALISIS), entrega, nota (orientativa, congelada),
 *     criterios: [{ criterio, texto, nota, retos: [números de reto] }], tarea: { indicadores, indicios, validacion_oral },
 *     retos: [{ ...indicadores, indicios, validacion_oral, texto_pegado }], historial: [{ fecha, estado, texto, origen, nota }],
 *     oral: { fecha, retos } | null (pedida con pedirValidacionOral, Validacion.gs) }],
 *   otros: [{ alu_id, nombre, entrega, vencimiento, historial }] (el resto del grupo: sin entrega que cuente) }
 * «alumnos» solo tiene a quien tiene la entrega congelada (entregada, anulada tarde o cerrada por plazo).
 */
function analisisTarea(tareaId) {
  exigirDocente_();
  tareaId = idSeguro_(tareaId);
  return conLecturaGuardada_(function () {
    var t = leer_('TAREAS').filter(function (x) { return x.tarea_id === tareaId; })[0];
    if (!t) throw new Error('Tarea desconocida.');
    var nombres = {}, tel = {}, por = {}, orden = [], delGrupo = [];
    var nombre = function (a) { return a === 'DOCENTE' ? 'Docente (prueba)' : nombres[a] || a; };
    leer_('ALUMNADO').forEach(function (a) {
      nombres[a.alu_id] = a.apellidos_nombre || a.nombre || a.alu_id;
      if (a.grupo_id === t.grupo_id && a.activo !== 'no' && delGrupo.indexOf(a.alu_id) < 0) delGrupo.push(a.alu_id);
    });
    leer_('TELEMETRIA').forEach(function (f) { if (f.rec_id === t.rec_id) tel[f.alu_id + '|' + f.reto] = f; });
    leer_('ANALISIS').forEach(function (f) {
      if (f.tarea_id !== tareaId || !f.estado) return;
      if (!por[f.alu_id]) { por[f.alu_id] = { alu_id: f.alu_id, nombre: nombre(f.alu_id), estado: f.estado, tarea: null, retos: [], oral: null }; orden.push(f.alu_id); }
      var x = { indicadores: json_(f.indicadores, {}), indicios: json_(f.indicios, []), validacion_oral: f.validacion_oral };
      if (f.reto === '') { por[f.alu_id].tarea = x; por[f.alu_id].oral = json_(f.oral_pedida, null); return; }
      var r = Object.assign({}, x.indicadores, { indicios: x.indicios, validacion_oral: x.validacion_oral });
      var tf = tel[f.alu_id + '|' + f.reto];
      r.texto_pegado = tf ? json_(tf.texto_pegado, []) : [];
      por[f.alu_id].retos.push(r);
    });
    /* Historial de entregas y anulaciones de cada alumno, por fecha */
    var hist = {}, ahora = ahoraMs_();
    leer_('HISTORIAL_ENTREGAS').forEach(function (f) {
      if (f.tarea_id !== tareaId || !f.alu_id) return;
      (hist[f.alu_id] = hist[f.alu_id] || []).push(f);
    });
    var historial = function (a) {
      return (hist[a] || []).slice().sort(function (x, y) { return new Date(x.fecha) - new Date(y.fecha); }).map(function (f) {
        return { fecha: f.fecha, estado: f.estado, texto: textoHistorial_(f), origen: f.origen, nota: f.nota || '' };
      });
    };
    /* Notas por criterio de la tarea (NOTAS, NotasCriterio.gs) */
    var textos = {}, notas = {};
    opcionesCriteriosLab_(t.rec_id).forEach(function (o) { textos[o.codigo] = o.texto; });
    leer_('NOTAS').forEach(function (n) {
      if (n.tarea_id !== tareaId || n.def_id || n.nota === '') return;
      var d = json_(n.detalle, {}) || {};
      (notas[n.alu_id] = notas[n.alu_id] || []).push({ criterio: n.criterio, texto: textos[n.criterio] || '', nota: n.nota,
        retos: Object.keys(d.retos && typeof d.retos === 'object' ? d.retos : {}).map(function (k) { return indiceDeClave_(t.rec_id, k) + 1; }).filter(function (x) { return x > 0; }) });
    });
    var alumnos = orden.map(function (a) {
      var o = por[a], e = estadoEntregaTarea_(t, hist[a] || [], ahora);
      o.retos.sort(function (x, y) { return x.reto - y.reto; });
      o.entrega = e.estado; o.nota = e.nota || '';
      o.criterios = (notas[a] || []).sort(function (x, y) { return x.criterio.localeCompare(y.criterio, 'es', { numeric: true }); });
      o.historial = historial(a);
      return o;
    }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
    var otros = delGrupo.concat(Object.keys(hist)).filter(function (a, i, l) { return !por[a] && l.indexOf(a) === i; }).map(function (a) {
      var e = estadoEntregaTarea_(t, hist[a] || [], ahora);
      return { alu_id: a, nombre: nombre(a), entrega: e.estado, vencimiento: e.vencimiento || t.vencimiento, historial: historial(a) };
    }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
    var retos = retosDeTarea_(t).map(function (i) { return { reto: i, titulo: nombreReto_(t.rec_id, i) }; });
    return { tarea_id: t.tarea_id, titulo: t.titulo || '', rec_id: t.rec_id, lab: CATALOGO[t.rec_id] ? CATALOGO[t.rec_id].titulo || t.rec_id : t.rec_id,
      grupo_id: t.grupo_id, vencimiento: t.vencimiento, retos: retos, umbrales: umbralesAnalisis_(), alumnos: alumnos, otros: otros };
  });
}
