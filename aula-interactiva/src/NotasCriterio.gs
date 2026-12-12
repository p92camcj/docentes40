/**
 * NotasCriterio.gs — Nota de cada criterio (o saber) de un alumno en todo el curso, con el desglose de dónde sale.
 * Solo servidor (sin interfaz todavía): notasCriteriosAlumno_(aluId). El docente saca la tabla del grupo para Séneca
 * con tablaNotasGrupo (pestaña Progreso).
 *
 * Aportaciones (cada una pesa lo mismo; la nota del criterio es la media aritmética de las que cuentan, un decimal):
 *   - lab:        cada reto ligado al criterio de un lab en el que el alumno tiene progreso (PROGRESO):
 *                 10 × valor del reto (1 superado, 1 − coste con la pista 2, 0 sin hacer; RetosCriterios.gs).
 *   - entrega:    la nota de una entrega completada (ENTREGAS) de un lab sin retos (binario, reflexión). La de un lab con
 *                 retos no se suma aparte: completarEntrega ya da sus retos por superados y cuentan como «lab».
 *   - validacion: la nota de cada validación (VALIDACIONES) de una evaluación sobre un lab; las de práctica a mano no
 *                 tienen lab y no se ligan a ningún criterio.
 *   - defensa:    la nota de cada criterio de una defensa cerrada (NOTAS con def_id).
 *
 * Reto → criterios: los finales de criteriosFinalesLab_ (Tareas.gs): los marcados a mano en «SdA y sesiones» si el reto
 * tiene alguno; si no, los automáticos (actividad o SdA de las sesiones del lab, con sus excepciones). Lab sin retos → los de
 * la actividad (o la SdA) de las sesiones que lo usan. Validación → los criterios de su lab.
 *
 * Sin contar dos veces: la defensa y la validación ya llevan dentro la práctica de su lab, así que en cada criterio que
 * cubren sustituyen a las aportaciones «lab» y «entrega» de esos labs (las de la defensa, las de todos los labs de la
 * defensa). Se siguen enseñando, con «sustituida por la defensa «…»» (o «por la validación «…»») y sin contar.
 *
 * Criterios que salen: los de las sesiones abiertas alguna vez en los grupos del alumno y los que tengan aportaciones.
 * Sin ninguna aportación que cuente: nota null, «sin nota».
 */

var ORIGENES_NOTA = { lab: 'Laboratorio', entrega: 'Entrega', validacion: 'Validación', defensa: 'Defensa' };

/** Criterios de cada recurso por las sesiones que lo usan (actividad; si no tiene, su SdA): { rec: [códigos] }. */
function criteriosPorSesiones_(sesiones, acts, sdas) {
  var r = {};
  sesiones.forEach(function (s) {
    var cods = criteriosSesion_(s, acts, sdas);
    listaCodigos_(s.recursos).forEach(function (rec) {
      r[rec] = r[rec] || [];
      cods.forEach(function (c) { if (r[rec].indexOf(c) < 0) r[rec].push(c); });
    });
  });
  return r;
}
function criteriosSesion_(s, acts, sdas) {
  var a = acts.filter(function (x) { return x.sda_id === s.sda_id && x.act === s.act; })[0], cods = listaCodigos_(a && a.criterios);
  if (!cods.length) { var sda = sdas.filter(function (x) { return x.sda_id === s.sda_id; })[0]; cods = listaCodigos_(sda && sda.criterios); }
  return cods;
}

/** Reto → criterios para las notas: { 'linux:0': [códigos] } (los finales: lo marcado a mano manda; si no, lo automático). */
function criteriosRetosNotas_() {
  var mapa = mapaRetosCriteriosFinal_(), r = {};
  Object.keys(mapa).forEach(function (k) { r[k] = mapa[k].criterios.slice(); });
  return r;
}

/** Criterios de un lab: los de sus retos (si tiene) o los de sus sesiones. */
function criteriosDeLab_(rec, deRetos, porSesiones) {
  if (labsConPistas_().indexOf(rec) < 0) return (porSesiones[rec] || []).slice();
  var l = [];
  retosDeLab_(rec).forEach(function (k) { (deRetos[k] || []).forEach(function (c) { if (l.indexOf(c) < 0) l.push(c); }); });
  return l;
}

/**
 * Nota de cada criterio de un alumno con su desglose:
 * { alu_id, criterios: [{ criterio, texto, nota (número con un decimal | null), nota_texto ('7,3' | 'sin nota'),
 *   cuentan (cuántas aportaciones cuentan), aportaciones: [{ origen, origen_texto, rec_id, nombre, nota, fecha,
 *   sustituida ('' | 'sustituida por la defensa «…»' | 'sustituida por la validación «…»') }] }] }
 */
function notasCriteriosAlumno_(aluId) {
  aluId = idSeguro_(aluId);
  var sesiones = leer_('SESIONES'), acts = leer_('ACTIVIDADES'), sdas = leer_('SDA');
  var deRetos = criteriosRetosNotas_(), porSesiones = criteriosPorSesiones_(sesiones, acts, sdas), costes = costesPistas_();
  var progreso = leer_('PROGRESO').filter(function (p) { return p.alu_id === aluId; });
  var porCriterio = {}, orden = [];
  var anadir = function (c, a) {
    if (!porCriterio[c]) { porCriterio[c] = []; orden.push(c); }
    porCriterio[c].push(a);
  };

  /* Criterios del curso del alumno: los de las sesiones abiertas alguna vez en sus grupos */
  var grupos = leer_('ALUMNADO').filter(function (a) { return a.alu_id === aluId; }).map(function (a) { return a.grupo_id; });
  if (aluId === 'DOCENTE') leer_('GRUPOS').forEach(function (g) { if (g.es_taller === 'sí') grupos.push(g.grupo_id); });
  leer_('APERTURAS').forEach(function (ap) {
    if (grupos.indexOf(ap.grupo_id) < 0) return;
    var s = sesiones.filter(function (x) { return x.ses_id === ap.ses_id; })[0];
    if (s) criteriosSesion_(s, acts, sdas).forEach(function (c) { if (!porCriterio[c]) { porCriterio[c] = []; orden.push(c); } });
  });

  /* Labs: cada reto ligado, de los labs en los que tiene progreso */
  labsConPistas_().forEach(function (rec) {
    var fila = progreso.filter(function (p) { return p.rec_id === rec; })[0];
    if (!fila) return;
    var cfg = CATALOGO[rec];
    retosDeLab_(rec).forEach(function (k, i) {
      var cods = deRetos[k] || [];
      if (!cods.length) return;
      var nota = redondeo1_(valorReto_(k, progreso, costes) * 10);
      var nombre = tituloRecurso_(rec) + ' · reto ' + (i + 1) + ((cfg.nombres || [])[i] ? ' «' + cfg.nombres[i] + '»' : '');
      cods.forEach(function (c) { anadir(c, { origen: 'lab', rec_id: rec, nombre: nombre, nota: nota, fecha: fila.actualizado }); });
    });
  });

  /* Entregas completadas de labs sin retos */
  leer_('ENTREGAS').forEach(function (e) {
    if (e.alu_id !== aluId || e.estado !== 'completado' || labsConPistas_().indexOf(e.rec_id) >= 0) return;
    var nota = numeroComa_(e.nota);
    if (nota === null) return;
    criteriosDeLab_(e.rec_id, deRetos, porSesiones).forEach(function (c) {
      anadir(c, { origen: 'entrega', rec_id: e.rec_id, nombre: tituloRecurso_(e.rec_id) + ' (entrega)', nota: nota, fecha: e.revisada || e.fecha });
    });
  });

  /* Validaciones de evaluaciones sobre un lab */
  var evals = leer_('EVALUACIONES'), validaciones = [];
  leer_('VALIDACIONES').forEach(function (v) {
    var ev = evals.filter(function (x) { return x.eval_id === v.eval_id; })[0], nota = numeroComa_(v.nota);
    if (v.alu_id !== aluId || !ev || !ev.rec_id || nota === null) return;
    var cods = criteriosDeLab_(ev.rec_id, deRetos, porSesiones);
    validaciones.push({ rec_id: ev.rec_id, nombre: ev.nombre, criterios: cods });
    cods.forEach(function (c) {
      anadir(c, { origen: 'validacion', rec_id: ev.rec_id, nombre: ev.nombre + ' (' + tituloRecurso_(ev.rec_id) + ')', nota: nota, fecha: v.fecha });
    });
  });

  /* Defensas: nota de cada criterio guardada en NOTAS */
  var defs = {}, defensas = [];
  leer_('DEFENSAS').forEach(function (d) { defs[d.def_id] = defensaObjeto_(d); });
  leer_('NOTAS').forEach(function (n) {
    var nota = numeroComa_(n.nota);
    if (n.alu_id !== aluId || !n.def_id || !n.criterio || nota === null) return;
    var d = defs[n.def_id], nombre = d ? d.nombre : n.def_id;
    defensas.push({ criterio: n.criterio, nombre: nombre, labs: d ? Object.keys(d.retos_lab) : [] });
    anadir(n.criterio, { origen: 'defensa', rec_id: '', nombre: nombre, nota: nota, fecha: n.actualizado });
  });

  /* Sustituciones: la defensa primero (manda sobre la validación), luego la validación */
  var sustituir = function (c, labs, texto) {
    (porCriterio[c] || []).forEach(function (a) {
      if ((a.origen === 'lab' || a.origen === 'entrega') && !a.sustituida && labs.indexOf(a.rec_id) >= 0) a.sustituida = texto;
    });
  };
  defensas.forEach(function (d) { sustituir(d.criterio, d.labs, 'sustituida por la defensa «' + d.nombre + '»'); });
  validaciones.forEach(function (v) { v.criterios.forEach(function (c) { sustituir(c, [v.rec_id], 'sustituida por la validación «' + v.nombre + '»'); }); });

  var textos = {};
  leer_('CRITERIOS').forEach(function (c) { if (c.codigo && !textos[c.codigo]) textos[c.codigo] = c.texto; });
  orden.sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
  return { alu_id: aluId, criterios: orden.map(function (c) {
    var lista = porCriterio[c].map(function (a) {
      return { origen: a.origen, origen_texto: ORIGENES_NOTA[a.origen], rec_id: a.rec_id, nombre: a.nombre, nota: a.nota,
        fecha: a.fecha || '', sustituida: a.sustituida || '' };
    });
    var cuentan = lista.filter(function (a) { return !a.sustituida; });
    var suma = cuentan.reduce(function (s, a) { return s + a.nota; }, 0);
    var nota = cuentan.length ? redondeo1_(suma / cuentan.length) : null;
    return { criterio: c, texto: textos[c] || '', nota: nota, nota_texto: nota === null ? 'sin nota' : coma_(nota),
      nota2: cuentan.length ? Math.round(suma / cuentan.length * 100) / 100 : null,
      cuentan: cuentan.length, aportaciones: lista };
  }) };
}

/**
 * Tabla de notas de un grupo para pasarlas a Séneca (solo el docente): filas = alumnado activo («Apellidos, Nombre»,
 * por orden alfabético), columnas = criterios de las sesiones abiertas alguna vez en ESE grupo (así no se mezclan las
 * materias de quien está en dos), nota con hasta dos decimales o '' sin nota.
 * { grupo, criterios: ['TICO.1.3.2', …], filas: [{ nombre, notas: { 'TICO.1.3.2': 7.25 } }] }
 */
function tablaNotasGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  return conLecturaGuardada_(function () {
    var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === grupoId; })[0];
    if (!g) throw new Error('Grupo desconocido.');
    var sesiones = leer_('SESIONES'), acts = leer_('ACTIVIDADES'), sdas = leer_('SDA'), crits = [], recs = [];
    leer_('APERTURAS').forEach(function (ap) {
      if (ap.grupo_id !== grupoId) return;
      var s = sesiones.filter(function (x) { return x.ses_id === ap.ses_id; })[0];
      if (!s) return;
      criteriosSesion_(s, acts, sdas).forEach(function (c) { if (crits.indexOf(c) < 0) crits.push(c); });
      s.recursos.split(',').filter(String).forEach(function (r) { if (recs.indexOf(r) < 0) recs.push(r); });
    });
    var filas = leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).map(function (a) {
      var notas = {};
      notasCriteriosAlumno_(a.alu_id).criterios.forEach(function (c) {
        /* También los criterios marcados a mano en los retos de los labs de este grupo, y los de sus defensas */
        var deAqui = crits.indexOf(c.criterio) >= 0 || c.aportaciones.some(function (x) {
          return !x.sustituida && (x.origen === 'defensa' || recs.indexOf(x.rec_id) >= 0);
        });
        if (!deAqui) return;
        if (crits.indexOf(c.criterio) < 0) crits.push(c.criterio);
        if (c.nota2 !== null) notas[c.criterio] = c.nota2;
      });
      return { nombre: a.apellidos_nombre || a.nombre, notas: notas };
    }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
    crits.sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
    return { grupo: g.nombre, criterios: crits, filas: filas };
  });
}
