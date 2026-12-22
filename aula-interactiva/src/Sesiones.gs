/**
 * Sesiones.gs — Sesiones de cada actividad y su apertura por grupo.
 * Cada grupo va a su ritmo: una sesión se abre y se cierra para un grupo concreto.
 */
function guardarSesion(s) {
  exigirDocente_();
  s = s || {};
  var sdaId = idSeguro_(s.sda_id), act = idSeguro_(s.act), n = enteroEn_(s.n, 1, 50);
  var recursos = (Array.isArray(s.recursos) ? s.recursos : []).map(String).filter(function (r) { return CATALOGO[r]; });
  var sesId = sdaId + '-' + act + '-S' + n;
  conBloqueo_(function () {
    if (!leer_('ACTIVIDADES').some(function (a) { return a.sda_id === sdaId && a.act === act; })) throw new Error('Actividad desconocida.');
    guardarFila_('SESIONES', ['ses_id'], { ses_id: sesId, sda_id: sdaId, act: act, n: String(n),
      titulo: textoSeguro_(s.titulo, 120) || act + ' · sesión ' + n, recursos: recursos.join(','),
      notas_docente: textoSeguro_(s.notas_docente, 1000), creada: ahora_() });
  });
  return sesId;
}

/**
 * Cuántas sesiones tiene una actividad en el aula: las de ACTIVIDADES.sesiones (del Generador) o las guardadas en
 * SESIONES (la n más alta), las que sean más. Volver a importar la SdA solo reescribe ACTIVIDADES, así que las
 * sesiones añadidas desde el aula no se pierden. (Interfaz.html, `pintarSesionesAct`, cuenta igual.)
 */
function sesionesVisibles_(a, sesiones) {
  var max = Number(a.sesiones) || 1;
  sesiones.forEach(function (s) { if (s.sda_id === a.sda_id && s.act === a.act) max = Math.max(max, Number(s.n) || 0); });
  return max;
}

/** «+ Sesión»: añade una sesión vacía al final de la actividad. { ses_id, n, titulo } */
function anadirSesion(sdaId, act) {
  exigirDocente_();
  sdaId = idSeguro_(sdaId); act = idSeguro_(act);
  return conBloqueo_(function () {
    var a = leer_('ACTIVIDADES').filter(function (x) { return x.sda_id === sdaId && x.act === act; })[0];
    if (!a) throw new Error('Actividad desconocida.');
    var n = sesionesVisibles_(a, leer_('SESIONES')) + 1;
    if (n > 50) throw new Error('Como mucho 50 sesiones por actividad.');
    var fila = { ses_id: sdaId + '-' + act + '-S' + n, sda_id: sdaId, act: act, n: String(n), titulo: act + ' · sesión ' + n,
      recursos: '', notas_docente: '', creada: ahora_() };
    guardarFila_('SESIONES', ['ses_id'], fila);
    return { ses_id: fila.ses_id, n: n, titulo: fila.titulo };
  });
}

/**
 * «Quitar sesión»: solo la última de la actividad, solo si se añadió desde el aula (más allá de las del Generador) y
 * solo si nunca se ha abierto en ningún grupo (sin fila en APERTURAS), así no se pierde progreso, nota ni criterio de
 * nadie. Sus labs dejan de dar criterios automáticos a sus retos (RetosCriterios.gs); lo marcado a mano se queda.
 */
function quitarSesion(sesId) {
  exigirDocente_();
  sesId = idSeguro_(sesId);
  return conBloqueo_(function () {
    var sesiones = leer_('SESIONES'), s = sesiones.filter(function (x) { return x.ses_id === sesId; })[0];
    if (!s) throw new Error('Sesión desconocida.');
    if (leer_('APERTURAS').some(function (x) { return x.ses_id === sesId; })) throw new Error('Esta sesión ya se ha abierto en algún grupo: no se puede quitar.');
    var a = leer_('ACTIVIDADES').filter(function (x) { return x.sda_id === s.sda_id && x.act === s.act; })[0] || { sda_id: s.sda_id, act: s.act, sesiones: '0' };
    var delGenerador = Number(a.sesiones) || 1, n = Number(s.n) || 0;
    if (n <= delGenerador) throw new Error('Las ' + delGenerador + ' primeras sesiones vienen de la SdA del Generador: solo se pueden quitar las añadidas en el aula.');
    if (n < sesionesVisibles_(a, sesiones)) throw new Error('Quita antes las sesiones que van detrás de esta.');
    borrarFila_('SESIONES', ['ses_id'], { ses_id: sesId });
    return true;
  });
}

/**
 * «Copiar labs a…» (fila de sesión): los labs de una sesión pasan, en el mismo orden, a otras sesiones de la misma SdA
 * (la siguiente, todas las de la actividad o las elegidas). Sustituye los labs de cada destino y no toca su título.
 * o = { sda_id, act, n, destinos: [{ act, n }], confirmar }. Los labs del origen son los guardados en SESIONES.
 * Si algún destino que cambia está abierto en un grupo y no llega `confirmar`, no guarda nada y devuelve
 * { confirmar: true, abiertas: [...] } para avisar antes. Si no, { copiadas, sin_cambios, sesiones: [{ ses_id, act, n, titulo, recursos }] }.
 */
function copiarLabsSesion(o) {
  exigirDocente_();
  o = o || {};
  var sdaId = idSeguro_(o.sda_id), act = idSeguro_(o.act), n = enteroEn_(o.n, 1, 50);
  var destinos = (Array.isArray(o.destinos) ? o.destinos : []).slice(0, 200).map(function (d) {
    d = d || {}; return { sda_id: sdaId, act: idSeguro_(d.act), n: enteroEn_(d.n, 1, 50) };
  });
  return conBloqueo_(function () {
    var origen = leer_('SESIONES').filter(function (s) { return s.sda_id === sdaId && s.act === act && Number(s.n) === n; })[0];
    if (!origen) throw new Error('La sesión de origen aún no tiene labs guardados.');
    var recursos = listaCodigos_(origen.recursos).filter(function (r) { return CATALOGO[r]; });
    destinos = destinos.filter(function (d) { return !(d.act === act && d.n === n); });
    if (!destinos.length) throw new Error('Elige al menos otra sesión de la SdA.');
    return guardarLabsSesiones_(destinos.map(function (d) { return { sda_id: d.sda_id, act: d.act, n: d.n, recursos: recursos }; }), !!o.confirmar);
  });
}

/**
 * Pone los labs de varias sesiones de una vez, con una sola escritura (guardarFilas_). Llamar dentro de conBloqueo_.
 * cambios = [{ sda_id, act, n, recursos: [...] }]: cada sesión tiene que existir en la actividad (n hasta
 * sesionesVisibles_); las que aún no tienen fila se crean con el título por defecto. Las que no cambian no se escriben.
 * Si una que cambia está abierta en algún grupo y no se confirma, no guarda nada: { confirmar: true, abiertas: [...] }
 * (cada una con sus grupos y los labs que se quitan y se añaden). Sirve para copiar labs y para la asignación múltiple.
 */
function guardarLabsSesiones_(cambios, confirmado) {
  var acts = leer_('ACTIVIDADES'), sesiones = leer_('SESIONES'), aperturas = leer_('APERTURAS'), grupos = leer_('GRUPOS');
  var filas = [], salida = [], abiertas = [], vistas = {}, sinCambios = 0;
  cambios.forEach(function (c) {
    var a = acts.filter(function (x) { return x.sda_id === c.sda_id && x.act === c.act; })[0];
    if (!a) throw new Error('Actividad desconocida: ' + c.act + '.');
    if (c.n > sesionesVisibles_(a, sesiones)) throw new Error(c.act + ' no tiene sesión ' + c.n + '.');
    var sesId = c.sda_id + '-' + c.act + '-S' + c.n;
    if (vistas[sesId]) return;
    vistas[sesId] = true;
    var s = sesiones.filter(function (x) { return x.ses_id === sesId; })[0];
    var antes = s ? listaCodigos_(s.recursos) : [], nuevos = c.recursos.filter(function (r, i) { return CATALOGO[r] && c.recursos.indexOf(r) === i; });
    var titulo = s ? s.titulo : c.act + ' · sesión ' + c.n;
    salida.push({ ses_id: sesId, sda_id: c.sda_id, act: c.act, n: String(c.n), titulo: titulo, recursos: nuevos });
    if (s && antes.join(',') === nuevos.join(',')) { sinCambios++; return; }
    filas.push(s ? { ses_id: sesId, recursos: nuevos.join(',') } : { ses_id: sesId, sda_id: c.sda_id, act: c.act, n: String(c.n), titulo: titulo,
      recursos: nuevos.join(','), notas_docente: '', creada: ahora_() });
    var enGrupos = aperturas.filter(function (ap) { return ap.ses_id === sesId && ap.estado === 'abierta'; }).map(function (ap) {
      var g = grupos.filter(function (x) { return x.grupo_id === ap.grupo_id; })[0]; return g ? g.nombre : ap.grupo_id;
    });
    if (enGrupos.length) abiertas.push({ ses_id: sesId, titulo: titulo, grupos: enGrupos,
      quita: antes.filter(function (r) { return nuevos.indexOf(r) < 0; }), anade: nuevos.filter(function (r) { return antes.indexOf(r) < 0; }) });
  });
  if (abiertas.length && !confirmado) return { confirmar: true, abiertas: abiertas };
  guardarFilas_('SESIONES', ['ses_id'], filas);
  return { copiadas: filas.length, sin_cambios: sinCambios, sesiones: salida };
}

/**
 * Cuadro «Labs» de «SdA y sesiones»: por cada lab del catálogo, en qué SdA, actividad y sesión se usa (en el orden de
 * las SdA, sus actividades y el número de sesión) y en qué grupos está abierta cada una. Las sesiones de una actividad
 * que ya no está en ACTIVIDADES no salen (no se ven en el panel). { labs: [{ id, titulo, retos, usos: [...], abierto }] }
 */
function labsSesiones() {
  exigirDocente_();
  return { labs: resumenLabs_() };
}

function resumenLabs_() {
  var sdas = leer_('SDA'), acts = leer_('ACTIVIDADES'), aperturas = leer_('APERTURAS'), grupos = leer_('GRUPOS');
  var ordenSda = {}, ordenAct = {}, tituloSda = {}, tituloAct = {}, nombreGrupo = {};
  sdas.forEach(function (s, i) { ordenSda[s.sda_id] = i; tituloSda[s.sda_id] = s.titulo; });
  acts.forEach(function (a, i) { ordenAct[a.sda_id + '|' + a.act] = i; tituloAct[a.sda_id + '|' + a.act] = a.titulo; });
  grupos.forEach(function (g) { nombreGrupo[g.grupo_id] = g.nombre; });
  var orden = function (s) { return ordenSda.hasOwnProperty(s.sda_id) ? ordenSda[s.sda_id] : sdas.length; };
  var sesiones = leer_('SESIONES').filter(function (s) { return ordenAct.hasOwnProperty(s.sda_id + '|' + s.act); }).sort(function (x, y) {
    return orden(x) - orden(y) || ordenAct[x.sda_id + '|' + x.act] - ordenAct[y.sda_id + '|' + y.act] || (Number(x.n) || 0) - (Number(y.n) || 0);
  });
  return Object.keys(CATALOGO).map(function (id) {
    var usos = sesiones.filter(function (s) { return listaCodigos_(s.recursos).indexOf(id) >= 0; }).map(function (s) {
      var abiertaEn = aperturas.filter(function (ap) { return ap.ses_id === s.ses_id && ap.estado === 'abierta'; })
        .map(function (ap) { return nombreGrupo[ap.grupo_id] || ap.grupo_id; });
      return { ses_id: s.ses_id, sda_id: s.sda_id, sda: tituloSda[s.sda_id] || s.sda_id, act: s.act, act_titulo: tituloAct[s.sda_id + '|' + s.act] || '',
        n: String(s.n), titulo: s.titulo, abierta_en: abiertaEn };
    });
    return { id: id, titulo: CATALOGO[id].titulo, retos: CATALOGO[id].retos || 0, usos: usos,
      abierto: usos.some(function (u) { return u.abierta_en.length > 0; }) };
  });
}

/**
 * «Asignar a sesiones…» del cuadro «Labs»: el lab queda exactamente en las sesiones marcadas, de cualquier SdA.
 * o = { lab, sesiones: [{ sda_id, act, n }], confirmar }. En las marcadas que no lo tenían se añade al final de sus
 * labs; de las demás que lo tenían se quita; el resto de labs y el título no cambian. Todo en un bloqueo y una sola
 * escritura (guardarLabsSesiones_). Si alguna que cambia está abierta en un grupo y no llega `confirmar`, no guarda
 * nada: { confirmar: true, abiertas: [...] }. Si no, { cambiadas, sesiones: [las que cambian], labs: resumen al día }.
 */
function asignarLabSesiones(o) {
  exigirDocente_();
  o = o || {};
  var lab = String(o.lab || '');
  if (!CATALOGO.hasOwnProperty(lab)) throw new Error('Lab desconocido.');
  var marcadas = (Array.isArray(o.sesiones) ? o.sesiones : []).slice(0, 500).map(function (d) {
    d = d || {}; return { sda_id: idSeguro_(d.sda_id), act: idSeguro_(d.act), n: enteroEn_(d.n, 1, 50) };
  });
  return conBloqueo_(function () {
    var acts = leer_('ACTIVIDADES'), sesiones = leer_('SESIONES'), cambios = [], vistas = {};
    marcadas.forEach(function (d) {
      var sesId = d.sda_id + '-' + d.act + '-S' + d.n;
      if (vistas[sesId]) return;
      vistas[sesId] = true;
      var s = sesiones.filter(function (x) { return x.ses_id === sesId; })[0], labs = s ? listaCodigos_(s.recursos) : [];
      if (labs.indexOf(lab) < 0) cambios.push({ sda_id: d.sda_id, act: d.act, n: d.n, recursos: labs.concat([lab]) });
    });
    sesiones.forEach(function (s) {
      var labs = listaCodigos_(s.recursos);
      if (vistas[s.ses_id] || labs.indexOf(lab) < 0) return;
      if (!acts.some(function (a) { return a.sda_id === s.sda_id && a.act === s.act; })) return;
      cambios.push({ sda_id: s.sda_id, act: s.act, n: Number(s.n), recursos: labs.filter(function (r) { return r !== lab; }) });
    });
    if (!cambios.length) return { cambiadas: 0, sesiones: [], labs: resumenLabs_() };
    var r = guardarLabsSesiones_(cambios, !!o.confirmar);
    if (r.confirmar) return r;
    return { cambiadas: r.copiadas, sesiones: r.sesiones, labs: resumenLabs_() };
  });
}

function abrirSesion(grupoId, sesId) {
  exigirDocente_();
  return cambiarApertura_(grupoId, sesId, 'abierta');
}
function cerrarSesion(grupoId, sesId) {
  exigirDocente_();
  return cambiarApertura_(grupoId, sesId, 'cerrada');
}

function cambiarApertura_(grupoId, sesId, estado) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId); sesId = idSeguro_(sesId);
  conBloqueo_(function () {
    if (!leer_('GRUPOS').some(function (g) { return g.grupo_id === grupoId; })) throw new Error('Grupo desconocido.');
    if (!leer_('SESIONES').some(function (s) { return s.ses_id === sesId; })) throw new Error('Sesión desconocida.');
    var o = { grupo_id: grupoId, ses_id: sesId, estado: estado };
    o[estado] = ahora_();
    guardarFila_('APERTURAS', ['grupo_id', 'ses_id'], o);
  });
  return true;
}

/** Sesiones abiertas en un grupo, con sus recursos. */
function sesionesAbiertas_(grupoId) {
  var abiertas = leer_('APERTURAS').filter(function (a) { return a.grupo_id === grupoId && a.estado === 'abierta'; })
    .map(function (a) { return a.ses_id; });
  return leer_('SESIONES').filter(function (s) { return abiertas.indexOf(s.ses_id) >= 0; });
}

/** Lo que ve el alumno: sus sesiones abiertas y cuánto lleva de cada recurso. */
function alumnoDatos() {
  var yo = exigirAlumno_();
  /* Un alumno puede estar en varios grupos (TIC y Creación Digital): se juntan las sesiones abiertas de todos */
  var filas = yo.docente ? [yo] : alumnosActuales_();
  var todo = leer_('PROGRESO'), grupos = leer_('GRUPOS'), sesiones = [];
  filas.forEach(function (f) {
    var g = grupos.filter(function (x) { return x.grupo_id === f.grupo_id; })[0];
    var prog = todo.filter(function (p) { return p.alu_id === f.alu_id; });
    sesionesAbiertas_(f.grupo_id).forEach(function (s) {
      sesiones.push({ ses_id: s.ses_id, titulo: s.titulo, grupo_id: f.grupo_id, grupo: g ? g.nombre : '',
        recursos: s.recursos.split(',').filter(String).map(function (r) {
          var p = prog.filter(function (x) { return x.rec_id === r; })[0];
          return { id: r, titulo: CATALOGO[r] ? CATALOGO[r].titulo : r, retos: p ? Number(p.retos) || 0 : 0,
            total: CATALOGO[r] ? CATALOGO[r].retos : 0, version: CATALOGO[r] ? versionDe_(r) : '', entrega: tipoEntrega_(r), telemetria: labsTelemetria_().indexOf(r) >= 0 };
        }) });
    });
  });
  var nombres = filas.map(function (f) { var g = grupos.filter(function (x) { return x.grupo_id === f.grupo_id; })[0]; return g ? g.nombre : ''; }).filter(String);
  aplicarVersiones_();
  var avisos = novedadesAvisos_(filas.map(function (f) { return f.alu_id; }));
  return { nombre: yo.nombre, docente: yo.docente, grupo: nombres.join(' · '), varios: filas.length > 1, sesiones: sesiones,
    avisos_novedades: avisos, version_aula: versionDe_('aula'), defensas: defensasAlumno_(yo), defensa_en_curso: aulaDefensaEnCursoDe_(yo),
    resultados_defensa: resultadosDefensaAlumno_(yo), informes: informesAlumno_(yo), notas: notasAlumno_(yo), beta: betaDe_() };
}

/**
 * Labs de un grupo en Progreso y los criterios que evalúa cada uno: solo los labs de las sesiones que ese grupo tiene
 * (o ha tenido) abiertas y de sus tareas, así no se mezclan materias; los criterios, los de la actividad (o la SdA) de
 * esas sesiones, con las excepciones reto a reto en los labs con retos. { labs: ['linux', …], criterios: { linux: [...] } }.
 * Un grupo sin sesiones ni tareas: todos los labs, sin criterios.
 */
function labsDelGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  var sesiones = leer_('SESIONES'), acts = leer_('ACTIVIDADES'), sdas = leer_('SDA'), mapa = mapaRetosCriterios_();
  var abiertas = leer_('APERTURAS').filter(function (x) { return x.grupo_id === grupoId; }).map(function (x) { return x.ses_id; });
  var crit = {}, labs = [];
  var anota = function (rec) { if (CATALOGO[rec] && labs.indexOf(rec) < 0) { labs.push(rec); crit[rec] = []; } return crit[rec]; };
  sesiones.filter(function (s) { return abiertas.indexOf(s.ses_id) >= 0; }).forEach(function (s) {
    var a = acts.filter(function (x) { return x.sda_id === s.sda_id && x.act === s.act; })[0];
    var cods = listaCodigos_(a && a.criterios);
    if (!cods.length) { var sda = sdas.filter(function (x) { return x.sda_id === s.sda_id; })[0]; cods = listaCodigos_(sda && sda.criterios); }
    listaCodigos_(s.recursos).forEach(function (rec) {
      var l = anota(rec);
      if (l) cods.forEach(function (c) { if (l.indexOf(c) < 0) l.push(c); });
    });
  });
  leer_('TAREAS').forEach(function (t) { if (t.grupo_id === grupoId) anota(t.rec_id); });
  labs.forEach(function (rec) {
    if (!(CATALOGO[rec].retos > 0 && CATALOGO[rec].servidor)) return;
    retosDeLab_(rec).forEach(function (k) {
      var m = mapa[k]; if (!m) return;
      Object.keys(m.manual).forEach(function (c) {
        var i = crit[rec].indexOf(c);
        if (m.manual[c] && i < 0) crit[rec].push(c);
      });
    });
  });
  if (!labs.length) labs = Object.keys(CATALOGO);
  return { labs: Object.keys(CATALOGO).filter(function (k) { return labs.indexOf(k) >= 0; }), criterios: crit };
}

/** Avance de cada alumno del grupo en cada recurso (para el dashboard del docente). */
function progresoGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  var prog = leer_('PROGRESO'), vals = leer_('VALIDACIONES'), evals = leer_('EVALUACIONES'), costes = costesPistas_(), labs = labsConPistas_(), entregas = leer_('ENTREGAS');
  return leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).map(function (a) {
    var fila = { nombre: a.nombre, apellidos_nombre: a.apellidos_nombre || a.nombre, recursos: {}, validadas: validadasDe_(vals, evals, a.alu_id) };
    prog.filter(function (p) { return p.alu_id === a.alu_id; }).forEach(function (p) {
      /* La nota de los labs con retos se calcula aquí con lo guardado (por sesiones, al día), sin esperar a que el alumno vuelva a guardar */
      var d = json_(p.datos_json, {}) || {};
      fila.recursos[p.rec_id] = { retos: Number(p.retos) || 0, nota: labs.indexOf(p.rec_id) >= 0 ? notaRetos_(d, p.rec_id, costes) : (p.nota || ''),
        actualizado: p.actualizado, pistas: pistasPenalizadas_(d, p.rec_id) };
    });
    /* Labs con medallas (binario): la nota de la entrega con capturas va aparte (en los criterios cuenta la mejor) */
    entregas.forEach(function (e) {
      if (e.alu_id !== a.alu_id || e.estado !== 'completado' || !CATALOGO[e.rec_id] || !CATALOGO[e.rec_id].medallas || e.nota === '') return;
      (fila.recursos[e.rec_id] = fila.recursos[e.rec_id] || { retos: 0, nota: '', actualizado: e.revisada || e.fecha, pistas: 0 }).captura = e.nota;
    });
    return fila;
  }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
}
