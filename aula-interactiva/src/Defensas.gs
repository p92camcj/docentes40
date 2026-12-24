/**
 * Defensas.gs — Defensas orales de los retos de los laboratorios (base del servidor, sin interfaz).
 *
 * Una defensa (hoja DEFENSAS) se hace en uno o varios grupos. En cada cita (DEF_CITAS) el alumno
 * defiende ante el docente unos retos que ya hizo (cuántos por lab: retos_lab) y contesta preguntas.
 *
 *   validación = peso_retos × (media de los retos defendidos, 0-1) + peso_preguntas × (media de estrellas / 5)
 *   nota de la defensa = 10 × validación (DEF_ALUMNO.nota_defensa; 0 si no se presentó)
 *   nota       = práctica × (suelo + (1 − suelo) × validación)      (la misma fórmula de Validacion.gs)
 *   práctica   = media aritmética de las notas de los labs de la defensa (PROGRESO), cada lab el mismo peso.
 *
 * Retos: «lab:índice» (índice desde 0, como en las pistas). Estrellas: 0 a 5 por pregunta (RUBRICA_ESTRELLAS).
 * Solo se puntúa una cita iniciada (en curso, o ya hecha para corregir): DefensasHoy.gs es el panel en directo.
 * Solo el docente, salvo las reservas de cita (DefensasCitas.gs) de las defensas publicadas.
 */
var DEFENSA_POR_DEFECTO = { plazas: 1, duracion: 10, margen: 2, peso_retos: 0.6, peso_preguntas: 0.4, formula_id: 'suave' };
/* en_curso: el docente ha empezado la cita; solo entonces el alumno ve su defensa (DefensasEnCurso.gs) */
var PLAZAS_MAX = 200; /* En la práctica, sin límite: toda la clase puede defender a la vez */
/* retos_hechos: en curso, pero el alumno ya ha superado o entregado todos sus retos (falta el oral); hora en DEF_CITAS.retos_hechos */
var ESTADOS_CITA = ['reservada', 'en_curso', 'retos_hechos', 'hecha', 'ausente', 'anulada'];
/* Citas empezadas y aún sin cerrar: el alumno ve su defensa y, al cerrar, pasan a «hecha» */
var CITA_EN_CURSO = ['en_curso', 'retos_hechos'];
function citaEnCurso_(c) { return !!c && CITA_EN_CURSO.indexOf(c.estado) >= 0; }
var ESTRELLAS_MAX = 5;
/* Descriptores de la rúbrica de cada pregunta (0 a 5 estrellas); el panel «Defensas de hoy» los enseña al puntuar */
var RUBRICA_ESTRELLAS = [
  'No contesta o lo que dice no tiene que ver con la pregunta.',
  'Muy confuso: errores graves; no sabe explicar lo que hizo.',
  'Idea parcial con errores importantes; necesita mucha ayuda.',
  'Correcto en lo básico, con imprecisiones o con alguna ayuda.',
  'Correcto y claro, con algún fallo pequeño.',
  'Completo y preciso: lo explica con sus palabras y lo justifica.'
];
/* Estados de la cita en los que ya se puede puntuar (iniciada; «hecha» permite corregir después) */
var CITA_PUNTUABLE = ['en_curso', 'retos_hechos', 'hecha'];

function defensa_(defId) {
  defId = idSeguro_(defId);
  var d = leer_('DEFENSAS').filter(function (x) { return x.def_id === defId; })[0];
  if (!d) throw new Error('Defensa desconocida.');
  return defensaObjeto_(d);
}

var MESES_CORTOS_ = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
/**
 * Nombre que se enseña de una defensa: su nombre con los días de sus franjas entre paréntesis, calculado (no se guarda,
 * así vale para las ya creadas y cambia solo si se cambian las franjas). «Defensa Linux (10 dic 2026)»,
 * «(10 y 11 dic 2026)», «(30 nov y 1 dic 2026)», «(sin fecha)» si no tiene franjas.
 */
function tituloDefensa_(nombre, franjas) {
  var fechas = (Array.isArray(franjas) ? franjas : []).map(function (f) { return String(f && f.fecha || ''); })
    .filter(function (f, i, l) { return /^\d{4}-\d{2}-\d{2}$/.test(f) && l.indexOf(f) === i; }).sort();
  if (!fechas.length) return nombre + ' (sin fecha)';
  var y = function (l) { return l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0]; };
  /* Agrupa por año y, dentro, por mes: «10, 11 y 12 dic 2026», «30 nov y 1 dic 2026», «29 dic 2026 y 8 ene 2027» */
  var anos = [];
  fechas.forEach(function (f) {
    var a = f.slice(0, 4), m = MESES_CORTOS_[Number(f.slice(5, 7)) - 1], dia = String(Number(f.slice(8)));
    var ua = anos[anos.length - 1];
    if (!ua || ua.a !== a) anos.push(ua = { a: a, meses: [] });
    var um = ua.meses[ua.meses.length - 1];
    if (!um || um.m !== m) ua.meses.push(um = { m: m, dias: [] });
    um.dias.push(dia);
  });
  return nombre + ' (' + y(anos.map(function (x) { return y(x.meses.map(function (m) { return y(m.dias) + ' ' + m.m; })) + ' ' + x.a; })) + ')';
}

function defensaObjeto_(d) {
  var num = function (v, def) { var n = Number(String(v).replace(',', '.')); return String(v) === '' || isNaN(n) ? def : n; };
  return {
    def_id: d.def_id, nombre: d.nombre, titulo: tituloDefensa_(d.nombre, json_(d.franjas, [])), grupos: String(d.grupos || '').split(',').filter(String),
    retos_lab: json_(d.retos_lab, {}), duracion: num(d.duracion, DEFENSA_POR_DEFECTO.duracion), margen: num(d.margen, DEFENSA_POR_DEFECTO.margen),
    /* Alumnos que defienden a la vez en cada hueco (1 = uno detrás de otro) */
    plazas: Math.max(1, Math.round(num(d.plazas, DEFENSA_POR_DEFECTO.plazas))),
    peso_retos: num(d.peso_retos, DEFENSA_POR_DEFECTO.peso_retos), peso_preguntas: num(d.peso_preguntas, DEFENSA_POR_DEFECTO.peso_preguntas),
    formula_id: d.formula_id || DEFENSA_POR_DEFECTO.formula_id, publicada: d.publicada === 'sí',
    /* Propuesta de retos (DefensasPropuesta.gs) */
    retos_elegidos: json_(d.retos_elegidos, []), n_fuertes: num(d.n_fuertes, PROPUESTA_POR_DEFECTO.n_fuertes),
    n_debiles: num(d.n_debiles, PROPUESTA_POR_DEFECTO.n_debiles), preguntas_reto: num(d.preguntas_reto, PROPUESTA_POR_DEFECTO.preguntas_reto),
    /* Días y franjas con sus pausas: [{ fecha: 'AAAA-MM-DD', inicio: 'HH:MM', fin: 'HH:MM', pausas: [{ inicio, fin }] }] */
    franjas: json_(d.franjas, []),
    /* Grupos con los resultados publicados al alumnado: { grupo_id: fecha } (DefensasNotas.gs) */
    resultados_publicados: json_(d.resultados_publicados, {}),
    /* Alumnos al azar por franja que pasan por el oral (cola del oral, DefensasHoy.gs); lo elige el docente */
    oral_por_franja: oralPorFranja_(d.oral_por_franja),
    /* Cómo se calcula la nota (DefensasNotas.gs): «confirma» o «antigua» (vacío = antigua: las creadas antes) */
    calculo: d.calculo === CALCULO_CONFIRMA ? CALCULO_CONFIRMA : 'antigua'
  };
}
var CALCULO_CONFIRMA = 'confirma';

var FRANJAS_MAX = 40, PAUSAS_MAX = 6;
function minutos_(h) { var p = h.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
function horaDe_(m) { var h = Math.floor(m / 60), n = m % 60; return (h < 10 ? '0' : '') + h + ':' + (n < 10 ? '0' : '') + n; }
function horaSegura_(v, que) {
  var t = String(v == null ? '' : v).trim(), m = /^(\d{1,2}):(\d{2})(:\d{2})?$/.exec(t);
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) throw new Error(que + ' no es una hora válida (HH:MM).');
  return (m[1].length === 1 ? '0' : '') + m[1] + ':' + m[2];
}

/** Días y franjas: fecha válida, inicio < fin, pausas dentro de su franja y sin solaparse; franjas del mismo día sin solaparse. */
function franjasSeguras_(v) {
  var l = Array.isArray(v) ? v : [];
  if (l.length > FRANJAS_MAX) throw new Error('Como mucho ' + FRANJAS_MAX + ' franjas.');
  var r = l.map(function (f, i) {
    f = f || {};
    var que = 'Franja ' + (i + 1) + ': ', fecha = String(f.fecha == null ? '' : f.fecha).trim();
    var t = /^\d{4}-\d{2}-\d{2}$/.test(fecha) ? new Date(fecha + 'T12:00:00Z') : null;
    if (!t || isNaN(t.getTime()) || t.toISOString().slice(0, 10) !== fecha) throw new Error(que + 'la fecha no es válida.');
    var ini = horaSegura_(f.inicio, que + 'el inicio'), fin = horaSegura_(f.fin, que + 'el fin');
    if (minutos_(fin) <= minutos_(ini)) throw new Error(que + 'tiene que acabar después de empezar.');
    var pausas = (Array.isArray(f.pausas) ? f.pausas : []).map(function (p) {
      p = p || {};
      var pi = horaSegura_(p.inicio, que + 'el inicio de una pausa'), pf = horaSegura_(p.fin, que + 'el fin de una pausa');
      if (minutos_(pf) <= minutos_(pi)) throw new Error(que + 'cada pausa tiene que acabar después de empezar.');
      if (minutos_(pi) < minutos_(ini) || minutos_(pf) > minutos_(fin)) throw new Error(que + 'las pausas van dentro de la franja.');
      return { inicio: pi, fin: pf };
    }).sort(function (a, b) { return minutos_(a.inicio) - minutos_(b.inicio); });
    if (pausas.length > PAUSAS_MAX) throw new Error(que + 'como mucho ' + PAUSAS_MAX + ' pausas.');
    pausas.forEach(function (p, j) { if (j && minutos_(p.inicio) < minutos_(pausas[j - 1].fin)) throw new Error(que + 'dos pausas se solapan.'); });
    return { fecha: fecha, inicio: ini, fin: fin, pausas: pausas };
  }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : minutos_(a.inicio) - minutos_(b.inicio); });
  r.forEach(function (f, i) {
    if (i && r[i - 1].fecha === f.fecha && minutos_(f.inicio) < minutos_(r[i - 1].fin)) throw new Error('Dos franjas del ' + f.fecha + ' se solapan.');
  });
  return r;
}

/**
 * Huecos para citas: en cada franja, una cita de «duración» minutos detrás de otra con el margen entre medias,
 * sin pisar ninguna pausa (si una cita la pisaría, empieza al acabar la pausa). Hora local: { fecha, inicio, fin }.
 */
function huecosDefensa_(d) {
  var r = [];
  (d.franjas || []).forEach(function (f) {
    var s = minutos_(f.inicio), fin = minutos_(f.fin), dur = Math.max(1, d.duracion);
    while (s + dur <= fin) {
      var choca = (f.pausas || []).filter(function (p) { return s < minutos_(p.fin) && minutos_(p.inicio) < s + dur; })[0];
      if (choca) { s = minutos_(choca.fin); continue; }
      r.push({ fecha: f.fecha, inicio: horaDe_(s), fin: horaDe_(s + dur) });
      s += dur + d.margen;
    }
  });
  return r;
}

/**
 * Alumnado de la defensa (de sus grupos, activo). En el Taller entra también el docente como alumno ficticio
 * («Docente (prueba)», seudónimo DOCENTE), con lo que haya probado en los labs.
 */
function alumnadoDefensa_(d) {
  var l = leer_('ALUMNADO').filter(function (a) { return d.grupos.indexOf(a.grupo_id) >= 0 && a.activo !== 'no'; })
    .map(function (a) { return { alu_id: a.alu_id, nombre: a.nombre, grupo_id: a.grupo_id }; })
    .sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
  var taller = leer_('GRUPOS').filter(function (g) { return g.es_taller === 'sí' && d.grupos.indexOf(g.grupo_id) >= 0; })[0];
  if (taller) l.push({ alu_id: 'DOCENTE', nombre: 'Docente (prueba)', grupo_id: taller.grupo_id, ficticio: true });
  return l;
}

/** Labs con retos y sus retos (con el título del gemelo, si lo hay), para elegir los de la defensa. */
function labsDefensa_() {
  return labsConPistas_().map(function (rec) {
    return { id: rec, titulo: tituloRecurso_(rec), retos: retosDeLab_(rec).map(function (k, i) {
      var v = versionDefensa_(k);
      return { reto: k, n: i + 1, titulo: v.titulo, gemelo: v.version === 'gemelo' ? v.titulo_defensa : '' };
    }) };
  });
}

/** Labs con retos y cuántos se defienden de cada uno: { linux: 2, python: 1 }. */
function retosLabSeguros_(v) {
  var r = {}, o = v && typeof v === 'object' ? v : {};
  Object.keys(o).forEach(function (k) {
    if (!CATALOGO[k] || !CATALOGO[k].retos) throw new Error('Laboratorio desconocido o sin retos: ' + k);
    var n = enteroEn_(o[k], 0, CATALOGO[k].retos);
    if (n) r[k] = n;
  });
  if (!Object.keys(r).length) throw new Error('Indica cuántos retos se defienden de al menos un laboratorio.');
  return r;
}

/** Defensas (con cuántas citas caben), fórmulas y labs con sus retos. */
function defensasDatos() {
  exigirDocente_();
  return {
    formulas: formulas_(),
    defensas: leer_('DEFENSAS').map(function (x) { var d = defensaObjeto_(x); d.huecos = huecosDefensa_(d).length; return d; }),
    labs: labsDefensa_()
  };
}

/**
 * Crea o cambia una defensa: { def_id?, nombre, grupos: [ids], retos_lab: { lab: n }, duracion (min), margen (min), plazas (1-200),
 * peso_retos, peso_preguntas (suman 1), formula_id (por defecto «suave»), publicada }.
 */
function guardarDefensa(d) {
  exigirDocente_();
  d = d || {};
  var nombre = textoSeguro_(d.nombre, 60);
  if (!nombre) throw new Error('Ponle un nombre a la defensa.');
  var existentes = leer_('GRUPOS').map(function (g) { return g.grupo_id; });
  var grupos = (Array.isArray(d.grupos) ? d.grupos : String(d.grupos || '').split(',')).filter(String).map(idSeguro_);
  if (!grupos.length) throw new Error('Elige al menos un grupo.');
  grupos.forEach(function (g) { if (existentes.indexOf(g) < 0) throw new Error('Grupo desconocido.'); });
  var retosLab = retosLabSeguros_(d.retos_lab);
  var def = DEFENSA_POR_DEFECTO, vacio = function (v) { return v === undefined || v === null || String(v).trim() === ''; };
  var duracion = vacio(d.duracion) ? def.duracion : numeroEn_(d.duracion, 1, 120, 'La duración');
  var margen = vacio(d.margen) ? def.margen : numeroEn_(d.margen, 0, 60, 'El margen');
  var pr = vacio(d.peso_retos) ? def.peso_retos : numeroEn_(d.peso_retos, 0, 1, 'El peso de los retos');
  var pp = vacio(d.peso_preguntas) ? redondeo2_(1 - pr) : numeroEn_(d.peso_preguntas, 0, 1, 'El peso de las preguntas');
  if (Math.abs(pr + pp - 1) > 0.001) throw new Error('Los pesos de retos y preguntas tienen que sumar 1.');
  var f = vacio(d.formula_id) ? def.formula_id : idSeguro_(d.formula_id);
  if (!formulas_().some(function (x) { return x.formula_id === f; })) throw new Error('Fórmula desconocida.');
  var franjas = d.franjas === undefined ? null : franjasSeguras_(d.franjas);
  if (!vacio(d.calculo) && d.calculo !== CALCULO_CONFIRMA && d.calculo !== 'antigua') throw new Error('Cálculo de la nota no válido.');
  var plazas = vacio(d.plazas) ? null : Number(String(d.plazas).replace(',', '.'));
  if (plazas !== null && (plazas !== Math.floor(plazas) || plazas < 1 || plazas > PLAZAS_MAX)) throw new Error('Los alumnos a la vez van de 1 a ' + PLAZAS_MAX + '.');
  var id = d.def_id ? idSeguro_(d.def_id) : 'D' + new Date().getTime().toString(36).toUpperCase() + aleatorio_(3);
  var recolocar = null, recalcular = false;
  conBloqueo_(function () {
    var previa = leer_('DEFENSAS').filter(function (x) { return x.def_id === id; })[0];
    if (d.def_id && !previa) throw new Error('Defensa desconocida.');
    /* Propuesta: lo que no se indica se conserva (o toma el valor por defecto) */
    var antes = previa ? defensaObjeto_(previa) : PROPUESTA_POR_DEFECTO, toma = function (k) { return vacio(d[k]) ? antes[k] : d[k]; };
    var reparto = repartoPropuesta_(toma('n_fuertes'), toma('n_debiles'), toma('preguntas_reto'));
    var elegidos = d.retos_elegidos === undefined ? (previa ? antes.retos_elegidos : []) : retosElegidosSeguros_(d.retos_elegidos, retosLab);
    elegidos = elegidos.filter(function (k) { return retosLab[k.split(':')[0]]; });
    guardarFila_('DEFENSAS', ['def_id'], { def_id: id, nombre: nombre, grupos: grupos.join(','), retos_lab: JSON.stringify(retosLab),
      duracion: coma_(duracion), margen: coma_(margen), peso_retos: coma_(pr), peso_preguntas: coma_(pp), formula_id: f,
      publicada: d.publicada === true || d.publicada === 'sí' ? 'sí' : 'no', creada: previa ? previa.creada : ahora_(),
      retos_elegidos: JSON.stringify(elegidos), n_fuertes: String(reparto.n_fuertes), n_debiles: String(reparto.n_debiles),
      preguntas_reto: String(reparto.preguntas_reto),
      franjas: JSON.stringify(franjas || (previa ? antes.franjas : [])),
      plazas: String(plazas || (previa ? defensaObjeto_(previa).plazas : DEFENSA_POR_DEFECTO.plazas)),
      /* Cálculo de la nota: el indicado; si no, el que tenía (vacío = antigua) o, en una defensa nueva, «confirma» */
      calculo: !vacio(d.calculo) ? d.calculo : previa ? (previa.calculo || 'antigua') : CALCULO_CONFIRMA });
    if (previa && !vacio(d.calculo) && d.calculo !== antes.calculo) recalcular = true;
    /* Si cambian los huecos (franjas, duración, margen o plazas), las citas reservadas se pasan a los huecos nuevos */
    if (previa) {
      var nueva = defensaObjeto_(buscarFila_('DEFENSAS', ['def_id'], { def_id: id }));
      if (JSON.stringify(huecosDefensa_(nueva)) !== JSON.stringify(huecosDefensa_(antes)) || nueva.plazas !== antes.plazas) recolocar = recolocarCitas_(nueva);
    }
  });
  /* Si cambia el cálculo de la nota, las notas por criterio ya guardadas se rehacen con el nuevo (DefensasNotas.gs) */
  if (recalcular) { var dn = defensa_(id); recalcularNotasDefensa_(dn, alumnadoDefensa_(dn).map(function (a) { return a.alu_id; }), true); }
  return recolocar ? { def_id: id, recolocadas: recolocar.recolocadas, sin_hueco: recolocar.sin_hueco } : { def_id: id };
}
function redondeo2_(x) { return Math.round(x * 100) / 100; }

/** La defensa con su alumnado (de sus grupos), citas y resultados. */
function defensaDetalle(defId) {
  exigirDocente_();
  var d = defensa_(defId);
  var citas = leer_('DEF_CITAS').filter(function (c) { return c.def_id === d.def_id; });
  var res = leer_('DEF_ALUMNO').filter(function (r) { return r.def_id === d.def_id; });
  d.huecos = huecosDefensa_(d).length;
  var alumnado = alumnadoDefensa_(d)
    .map(function (a) {
      var c = citas.filter(function (x) { return x.alu_id === a.alu_id; })[0];
      var r = res.filter(function (x) { return x.alu_id === a.alu_id; })[0];
      return {
        alu_id: a.alu_id, nombre: a.nombre, grupo_id: a.grupo_id, ficticio: a.ficticio === true,
        cita: c ? { inicio: c.inicio, fin: c.fin, estado: c.estado, de_oficio: c.de_oficio === 'sí' } : null,
        retos: r ? json_(r.retos, []) : [], preguntas: r ? json_(r.preguntas, []) : [], estrellas: r ? json_(r.estrellas, []) : [],
        resultado_retos: r ? json_(r.resultado_retos, []) : [], practica: r ? r.practica : '', nota: r ? r.nota : '', comentario: r ? r.comentario : '',
        nota_defensa: r ? r.nota_defensa : '',
        propuesta: r ? json_(r.propuesta, null) : null,
        /* Lo que hizo en los labs durante la cita (modo defensa): { 'lab:n': { superado, intentos, respuesta… } } */
        resultado_lab: r ? json_(r.resultado_lab, {}) : {}
      };
    });
  return { defensa: d, alumnado: alumnado };
}

function alumnoDeDefensa_(d, aluId) {
  aluId = idSeguro_(aluId);
  var a = aluId === 'DOCENTE' ? alumnadoDefensa_(d).filter(function (x) { return x.ficticio; })[0]
    : leer_('ALUMNADO').filter(function (x) { return x.alu_id === aluId && d.grupos.indexOf(x.grupo_id) >= 0; })[0];
  if (!a) throw new Error('Alumno desconocido en esta defensa.');
  return a;
}

/** Fecha y hora ISO (o lo que entienda Date) → ISO; error si no es válida. */
function fechaSegura_(v, que) {
  var t = new Date(String(v == null ? '' : v));
  if (!String(v || '').trim() || isNaN(t.getTime())) throw new Error(que + ' no es una fecha válida.');
  return t.toISOString();
}

/**
 * Cita de un alumno: { def_id, alu_id, inicio, fin? (por defecto inicio + duración), estado, de_oficio (por defecto sí:
 * la pone el docente) }. Dos citas no reservadas a la vez solo si una está anulada.
 */
function guardarCitaDefensa(c) {
  exigirDocente_();
  c = c || {};
  var d = defensa_(c.def_id), a = alumnoDeDefensa_(d, c.alu_id);
  var estado = String(c.estado || 'reservada');
  if (ESTADOS_CITA.indexOf(estado) < 0) throw new Error('Estado de la cita no válido.');
  var inicio = fechaSegura_(c.inicio, 'El inicio');
  var fin = c.fin ? fechaSegura_(c.fin, 'El fin') : new Date(new Date(inicio).getTime() + d.duracion * 60000).toISOString();
  if (fin <= inicio) throw new Error('La cita tiene que acabar después de empezar.');
  conBloqueo_(function () {
    if (estado !== 'anulada' && chocaCita_(d, leer_('DEF_CITAS'), a.alu_id, new Date(inicio).getTime(), new Date(fin).getTime())) {
      throw new Error('Esa hora está completa o se solapa con otra cita (contando el margen).');
    }
    guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, inicio: inicio, fin: fin, estado: estado,
      de_oficio: c.de_oficio === false || c.de_oficio === 'no' ? 'no' : 'sí', actualizado: ahora_() });
  });
  return { inicio: inicio, fin: fin, estado: estado };
}

/** Índices de los retos que el alumno tiene hechos en un lab (Linux y von Neumann: lista; Python: ids). */
function retosHechos_(aluId, rec) {
  var p = progresoDe_(aluId, rec), h = p ? json_(p.datos_json, {}).hechos : null, cfg = CATALOGO[rec];
  if (Array.isArray(h)) return hechosLista_(h, cfg);
  if (h && typeof h === 'object' && cfg.ids) return Object.keys(h).map(function (k) { return cfg.ids.indexOf(k); }).filter(function (i) { return i >= 0; }).sort(function (x, y) { return x - y; });
  return [];
}

/** Elige al azar, entre los retos que el alumno ha hecho, los que defenderá de cada lab. Si ya tiene, los conserva (salvo nuevo = true). */
function sortearRetosDefensa(defId, aluId, nuevo) {
  exigirDocente_();
  var d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  /* El sorteo (lee PROGRESO) va antes del bloqueo */
  var retos = [];
  Object.keys(d.retos_lab).forEach(function (lab) {
    var hechos = retosHechos_(a.alu_id, lab).slice();
    for (var i = hechos.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = hechos[i]; hechos[i] = hechos[j]; hechos[j] = t; }
    hechos.slice(0, d.retos_lab[lab]).sort(function (x, y) { return x - y; }).forEach(function (n) { retos.push(lab + ':' + n); });
  });
  return conBloqueo_(function () {
    var previa = buscarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id });
    var ya = previa ? json_(previa.retos, []) : [];
    if (ya.length && nuevo !== true) return { retos: ya };
    /* El sorteo sustituye a la propuesta (DefensasPropuesta.gs), si la había */
    guardarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, retos: JSON.stringify(retos),
      resultado_retos: JSON.stringify(retos.map(function () { return ''; })), propuesta: '', actualizado: ahora_() });
    return { retos: retos };
  });
}

/** Nota de práctica: media aritmética de las notas de los labs de la defensa (notaLabAlumno_; 0 si no hay nota). */
function practicaDefensa_(d, aluId) {
  var labs = Object.keys(d.retos_lab), hasta = '';
  /* Los retos propios que empezaron a contar después de su cita no cambian la práctica de esta defensa */
  if (Object.keys(contextoPropios_().labs).length) hasta = finCitaDefensa_(leer_('DEF_CITAS'), d.def_id, aluId);
  var suma = labs.reduce(function (s, lab) { return s + notaLabAlumno_(aluId, lab, hasta); }, 0);
  return labs.length ? redondeo1_(suma / labs.length) : 0;
}

/** Validación 0-1 a partir de los retos defendidos (0-1 cada uno) y las estrellas (0-5 por pregunta). */
function validacionDefensa_(d, resultados, estrellas) {
  var media = function (l) { return l.length ? l.reduce(function (s, x) { return s + x; }, 0) / l.length : 0; };
  var vr = media(resultados), vp = media(estrellas) / ESTRELLAS_MAX;
  var pr = d.peso_retos, pp = d.peso_preguntas;
  /* Si una parte no se ha evaluado, cuenta solo la otra */
  if (!resultados.length && estrellas.length) { pr = 0; pp = 1; }
  if (resultados.length && !estrellas.length) { pr = 1; pp = 0; }
  return pr * vr + pp * vp;
}

/**
 * Resultado de la defensa de un alumno: { def_id, alu_id, retos? (lista «lab:n»), resultado_retos (0-1 por reto),
 * preguntas (textos), estrellas (0-5 por pregunta), comentario }. Calcula la nota con la fórmula de la defensa.
 * Solo con la cita iniciada (en curso o hecha): una cita reservada, ausente o anulada no se puntúa.
 */
function guardarDefensaAlumno(r) {
  exigirDocente_();
  r = r || {};
  var d = defensa_(r.def_id), a = alumnoDeDefensa_(d, r.alu_id);
  return puntuarDefensa_(d, a, r, false);
}

/** Error si la cita no está iniciada (dentro del bloqueo, con DEF_CITAS recién leída). Devuelve la cita. */
function citaPuntuable_(d, aluId) {
  var c = buscarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: aluId });
  if (!c) throw new Error('Este alumno no tiene cita: no se puede puntuar su defensa.');
  if (c.estado === 'ausente') throw new Error('No se presentó: su defensa vale 0. Para puntuarla, iníciala antes.');
  if (CITA_PUNTUABLE.indexOf(c.estado) < 0) throw new Error('La defensa no ha empezado: pulsa «Iniciar» antes de puntuarla.');
  return c;
}

/**
 * Puntúa (y si terminar, cierra la cita como «hecha»). Terminar exige un resultado por reto y estrellas en todas
 * las preguntas. Devuelve { practica, nota, nota_defensa }.
 */
function puntuarDefensa_(d, a, r, terminar) {
  var previa = leer_('DEF_ALUMNO').filter(function (x) { return x.def_id === d.def_id && x.alu_id === a.alu_id; })[0];
  var retos = Array.isArray(r.retos) ? r.retos.map(function (x) {
    var m = /^([a-z]+):(\d+)$/.exec(String(x));
    if (!m || !d.retos_lab[m[1]] || Number(m[2]) >= CATALOGO[m[1]].retos) throw new Error('Reto no válido: ' + String(x).slice(0, 20));
    return m[1] + ':' + Number(m[2]);
  }) : (previa ? json_(previa.retos, []) : []);
  var resultados = (Array.isArray(r.resultado_retos) ? r.resultado_retos : []).map(function (x) { return numeroEn_(x, 0, 1, 'El resultado de un reto'); });
  if (resultados.length > retos.length) throw new Error('Hay más resultados que retos.');
  /* Sin preguntas en la llamada, se conservan las guardadas (las de la propuesta) */
  var preguntas = Array.isArray(r.preguntas) ? r.preguntas.slice(0, 20).map(function (x) { return textoSeguro_(x, 200); })
    : (previa ? json_(previa.preguntas, []) : []);
  var estrellas = (Array.isArray(r.estrellas) ? r.estrellas : []).slice(0, 20).map(function (x) { return enteroEn_(x, 0, ESTRELLAS_MAX); });
  if (preguntas.length && estrellas.length > preguntas.length) throw new Error('Hay más estrellas que preguntas.');
  var f = formulas_().filter(function (x) { return x.formula_id === d.formula_id; })[0];
  if (!f) throw new Error('Fórmula desconocida.');
  if (terminar) {
    if (resultados.length !== retos.length) throw new Error('Pon el resultado de cada reto antes de terminar.');
    if (estrellas.length !== preguntas.length) throw new Error('Pon las estrellas de cada pregunta antes de terminar.');
    if (!retos.length && !preguntas.length) throw new Error('Esta defensa no tiene retos ni preguntas que puntuar.');
  }
  var practica = practicaDefensa_(d, a.alu_id);
  var evaluada = resultados.length || estrellas.length, val = evaluada ? validacionDefensa_(d, resultados, estrellas) : 0;
  var nota = evaluada ? notaConSuelo_(practica, val, f.suelo) : null, notaDef = evaluada ? redondeo1_(10 * val) : null;
  var hecha = false, comentario = textoSeguro_(r.comentario, 300);
  conBloqueo_(function () {
    hecha = citaPuntuable_(d, a.alu_id).estado === 'hecha';
    guardarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, retos: JSON.stringify(retos),
      preguntas: JSON.stringify(preguntas), estrellas: JSON.stringify(estrellas), resultado_retos: JSON.stringify(resultados),
      practica: coma_(practica), nota: nota === null ? '' : coma_(nota), comentario: comentario, actualizado: ahora_(),
      nota_defensa: notaDef === null ? '' : coma_(notaDef) });
    if (terminar) guardarFila_('DEF_CITAS', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, estado: 'hecha', actualizado: ahora_() });
  });
  /* Defensa cerrada (terminada o corregida): nota de cada criterio en NOTAS (DefensasNotas.gs) */
  if (terminar || hecha) recalcularNotasDefensa_(d, [a.alu_id]);
  return { practica: coma_(practica), nota: nota === null ? '' : coma_(nota), nota_defensa: notaDef === null ? '' : coma_(notaDef) };
}

/** No presentado: la defensa vale 0 (validación 0, así que nota = práctica × suelo). Dentro del bloqueo. */
function defensaCero_(d, aluId, practica, suelo) {
  guardarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: aluId, estrellas: '[]', resultado_retos: '[]',
    practica: coma_(practica), nota: coma_(notaConSuelo_(practica, 0, suelo)), nota_defensa: '0', comentario: 'No se presentó.', actualizado: ahora_() });
}
