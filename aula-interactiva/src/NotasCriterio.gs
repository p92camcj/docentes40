/**
 * NotasCriterio.gs — Nota de cada criterio (o saber) de un alumno en todo el curso, con el desglose de dónde sale.
 * notasCriteriosAlumno_(aluId) y notaFinalAlumno_(aluId, grupo?). El docente saca la tabla del grupo para Séneca con
 * tablaNotasGrupo y las notas por competencias con su desglose con notasCompetenciasGrupo (pestaña Progreso); las
 * publica por grupo (GRUPOS.alumnos_ven_notas) y el alumno las recibe al día con notasPublicadasAlumno_; su tarjeta
 * «Mis notas por criterio» sale de notasAlumno_(yo) en alumnoDatos (siempre el alumno de la sesión).
 *
 * Aportaciones (cada una pesa lo mismo; la nota del criterio es la media aritmética de las que cuentan, un decimal):
 *   - lab:        cada sesión de un lab (CATALOGO[rec].sesiones) con retos ligados al criterio, si el alumno tiene progreso
 *                 en ese lab y la sesión ya está empezada (él o su grupo superó algún reto de ella; sesionesEmpezadas_):
 *                 10 × media del valor de esos retos (1 superado, 1 − coste con la pista 2, 0 sin hacer; RetosCriterios.gs).
 *                 Así una sesión nueva del lab no cambia la nota de las anteriores: solo añade la suya.
 *                 Un test propio (LabsPropios.gs) cuenta aquí igual: cada pregunta es un reto, con su mejor intento.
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
/* Aportaciones que ya ha revisado el docente: con ellas sale la nota «validada»; las de lab quedan pendientes */
var ORIGENES_VALIDADOS = ['entrega', 'validacion', 'defensa'];

/** La cuenta de una media para enseñarla: «(10 + 6 + 5) / 3 = 7»; una sola nota, «8»; ninguna, ''. */
function cuentaMedia_(aportaciones, nota) {
  if (!aportaciones.length || nota === null) return '';
  if (aportaciones.length === 1) return coma_(nota);
  return '(' + aportaciones.map(function (a) { return coma_(a.nota); }).join(' + ') + ') / ' + aportaciones.length + ' = ' + coma_(nota);
}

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
  if (labsConRetos_().indexOf(rec) < 0) return (porSesiones[rec] || []).slice();
  var l = [];
  retosDeLab_(rec).forEach(function (k) { (deRetos[k] || []).forEach(function (c) { if (l.indexOf(c) < 0) l.push(c); }); });
  return l;
}

/**
 * Sesiones de cada lab que ya cuentan para un alumno: { rec: { índice de sesión: true } }. Una sesión cuenta en cuanto
 * él o alguien de sus grupos ha superado algún reto de ella (así, las sesiones que aún no se han abierto no bajan la
 * nota, y quien no hizo nada en una sesión que su grupo ya trabajó tiene un 0 en ella). Se calcula una vez por petición.
 */
var EMPEZADAS_ = null;
function baseEmpezadas_() {
  var prog = leer_('PROGRESO'), alus = leer_('ALUMNADO');
  var ref = (LECTURAS_GUARDADAS_ && LECTURAS_GUARDADAS_.PROGRESO) || LEIDAS_.PROGRESO, refA = (LECTURAS_GUARDADAS_ && LECTURAS_GUARDADAS_.ALUMNADO) || LEIDAS_.ALUMNADO;
  if (EMPEZADAS_ && EMPEZADAS_.ref === ref && EMPEZADAS_.refA === refA) return EMPEZADAS_;
  var gruposDe = {}, miembros = {}, filasDe = {}, labs = labsConPistas_();
  alus.forEach(function (a) {
    (gruposDe[a.alu_id] = gruposDe[a.alu_id] || []).push(a.grupo_id);
    (miembros[a.grupo_id] = miembros[a.grupo_id] || []).push(a.alu_id);
  });
  prog.forEach(function (p) { if (labs.indexOf(p.rec_id) >= 0 || (esIdLabPropio_(p.rec_id) && filaCuenta_(p))) (filasDe[p.alu_id] = filasDe[p.alu_id] || []).push(p); });
  /* Lo de cada alumno y cada grupo se calcula la primera vez que se pide (solo se lee el JSON de quien hace falta) */
  var porAlu = {}, porGrupo = {}, propios = contextoPropios_();
  var deAlu = function (alu) {
    if (porAlu[alu]) return porAlu[alu];
    var m = {};
    (filasDe[alu] || []).forEach(function (p) {
      /* Un test (una sola sesión) cuenta desde el primer intento, aunque no acierte ninguna */
      if (esIdLabPropio_(p.rec_id)) { m[p.rec_id] = { 0: true }; return; }
      var d = json_(p.datos_json, {}) || {}, cfg = CATALOGO[p.rec_id], claves = clavesRetos_(p.rec_id);
      tramosSesiones_(p.rec_id).forEach(function (t, s) {
        for (var i = t.de; i < t.a; i++) if (superado_(d, cfg, claves[i])) { (m[p.rec_id] = m[p.rec_id] || {})[s] = true; return; }
      });
      /* También la empieza un reto propio evaluable que le cuenta (RetosPropios.gs) */
      propiosQueCuentan_(alu, p.rec_id, d, propios).porSesion.forEach(function (l, s) {
        if (l.some(function (x) { return superado_(d, cfg, x.reto_id); })) (m[p.rec_id] = m[p.rec_id] || {})[s] = true;
      });
    });
    return (porAlu[alu] = m);
  };
  var deGrupo = function (g) {
    if (porGrupo[g]) return porGrupo[g];
    var m = {};
    (miembros[g] || []).forEach(function (alu) { juntarSesiones_(m, deAlu(alu)); });
    return (porGrupo[g] = m);
  };
  EMPEZADAS_ = { ref: ref, refA: refA, gruposDe: gruposDe, deAlu: deAlu, deGrupo: deGrupo, propios: propios };
  return EMPEZADAS_;
}
function juntarSesiones_(r, m) {
  Object.keys(m || {}).forEach(function (rec) { Object.keys(m[rec]).forEach(function (s) { (r[rec] = r[rec] || {})[s] = true; }); });
  return r;
}
/* grupos: los del alumno (si no, los de ALUMNADO); base: baseEmpezadas_() ya calculada (para usarla dentro del bloqueo) */
function sesionesEmpezadas_(aluId, grupos, base) {
  base = base || baseEmpezadas_();
  var r = juntarSesiones_({}, base.deAlu(aluId));
  (grupos || base.gruposDe[aluId] || []).forEach(function (g) { juntarSesiones_(r, base.deGrupo(g)); });
  return r;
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

  /* Labs, sesión a sesión: en cada sesión empezada (por él o por su grupo), la media de los retos ligados a cada criterio */
  var empezadas = sesionesEmpezadas_(aluId, grupos);
  labsConRetos_().forEach(function (rec) {
    var fila = progreso.filter(function (p) { return p.rec_id === rec; })[0];
    if (!fila || !filaCuenta_(fila)) return;
    var cfg = labDe_(rec), varias = tramosSesiones_(rec).length > 1, unReto = cfg.propio ? 'pregunta' : 'reto';
    /* Los retos propios evaluables que le cuentan son retos más de su sesión (RetosPropios.gs) */
    var propios = propiosQueCuentan_(aluId, rec, json_(fila.datos_json, {})).porSesion;
    sesionesDeLab_(rec).forEach(function (delLab, s) {
      var tituloDe = {}, retos = delLab.concat((propios[s] || []).map(function (x) { tituloDe[rec + ':' + x.reto_id] = x.titulo; return rec + ':' + x.reto_id; }));
      if (!(empezadas[rec] && empezadas[rec][s])) return;
      var porCrit = {}, ordenC = [];
      retos.forEach(function (k) {
        (deRetos[k] || []).forEach(function (c) {
          if (!porCrit[c]) { porCrit[c] = []; ordenC.push(c); }
          porCrit[c].push(k);
        });
      });
      ordenC.forEach(function (c) {
        var ks = porCrit[c], suma = ks.reduce(function (t, k) { return t + valorReto_(k, progreso, costes); }, 0);
        var nums = ks.filter(function (k) { return !tituloDe[k]; }).map(function (k) { return Number(k.split(':')[1]) + 1; });
        var suyos = ks.filter(function (k) { return tituloDe[k]; }).map(function (k) { return '«' + tituloDe[k] + '»'; });
        var nombre = tituloRecurso_(rec) + (varias ? ' · sesión ' + (s + 1) : '') + ' · ' + (!nums.length ? '' : nums.length === delLab.length && nums.length > 1
          ? 'sus ' + nums.length + ' ' + unReto + 's'
          : nums.length === 1
          ? unReto + ' ' + nums[0] + ((cfg.nombres || [])[nums[0] - 1] ? ' «' + cfg.nombres[nums[0] - 1] + '»' : '')
          : unReto + 's ' + nums.slice(0, -1).join(', ') + ' y ' + nums[nums.length - 1]) +
          (suyos.length ? (nums.length ? ' y ' : '') + (suyos.length > 1 ? 'los retos propuestos ' : 'el reto propuesto ') + suyos.join(', ') : '');
        anadir(c, { origen: 'lab', rec_id: rec, nombre: nombre, nota: redondeo1_(suma / ks.length * 10), fecha: fila.actualizado });
      });
    });
  });

  /* Entregas completadas con nota a mano: las de labs sin retos y las de binario (por medalla, sin «retos» en la fila).
     Las que dieron retos por hechos (von Neumann) ya cuentan en el lab. */
  leer_('ENTREGAS').forEach(function (e) {
    if (e.alu_id !== aluId || e.estado !== 'completado') return;
    if (labsConPistas_().indexOf(e.rec_id) >= 0 && String(e.retos == null ? '' : e.retos) !== '') return;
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
    var d = defs[n.def_id], nombre = d ? d.titulo : n.def_id;
    defensas.push({ criterio: n.criterio, nombre: nombre, labs: d ? Object.keys(d.retos_lab) : [] });
    /* Provisional: defensa «confirma» con el escrito sin validar (cuenta en la previsible, no en la validada) */
    anadir(n.criterio, { origen: 'defensa', rec_id: '', def_id: n.def_id, nombre: nombre, nota: nota, fecha: n.actualizado, provisional: notaDefensaProvisional_(n) });
  });

  /* Labs con medallas (binario): en cada criterio cuenta la mejor de la entrega con capturas y los retos del lab */
  Object.keys(porCriterio).forEach(function (c) {
    var l = porCriterio[c];
    Object.keys(CATALOGO).filter(function (k) { return CATALOGO[k].medallas; }).forEach(function (rec) {
      var ent = l.filter(function (a) { return a.origen === 'entrega' && a.rec_id === rec; });
      var lab = l.filter(function (a) { return a.origen === 'lab' && a.rec_id === rec; });
      if (!ent.length || !lab.length) return;
      var mejorEnt = Math.max.apply(null, ent.map(function (a) { return a.nota; }));
      var mediaLab = lab.reduce(function (t, a) { return t + a.nota; }, 0) / lab.length;
      if (mejorEnt >= mediaLab) lab.forEach(function (a) { a.sustituida = 'sustituida por la entrega con capturas (nota más alta)'; });
      else ent.forEach(function (a) { a.sustituida = 'sustituida por los retos del lab (nota más alta)'; });
    });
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
      return { origen: a.origen, origen_texto: ORIGENES_NOTA[a.origen], rec_id: a.rec_id, def_id: a.def_id || '', nombre: a.nombre, nota: a.nota,
        fecha: a.fecha || '', sustituida: a.sustituida || '', provisional: a.provisional === true };
    });
    var cuentan = lista.filter(function (a) { return !a.sustituida; });
    var suma = cuentan.reduce(function (s, a) { return s + a.nota; }, 0);
    var nota = cuentan.length ? redondeo1_(suma / cuentan.length) : null;
    /* Validada: solo lo ya revisado por el docente (defensa, validación o entrega corregida); la nota es la previsible.
       Una defensa provisional (escrito sin validar) aún no está validada */
    var validadas = cuentan.filter(function (a) { return ORIGENES_VALIDADOS.indexOf(a.origen) >= 0 && !a.provisional; });
    var notaVal = mediaNotas_(validadas.map(function (a) { return a.nota; }));
    return { criterio: c, texto: textos[c] || '', nota: nota, nota_texto: nota === null ? 'sin nota' : coma_(nota),
      nota2: cuentan.length ? Math.round(suma / cuentan.length * 100) / 100 : null,
      cuentan: cuentan.length, aportaciones: lista, calculo: cuentaMedia_(cuentan, nota),
      validadas: validadas.length, nota_validada: notaVal, nota_validada_texto: notaVal === null ? 'sin nota' : coma_(notaVal),
      calculo_validada: cuentaMedia_(validadas, notaVal) };
  }) };
}

/**
 * Competencia específica de un criterio: el número que va antes del último punto (1.5 → 1; CYR.1.2.1. → 2; se ignora
 * el punto final de los códigos de Séneca). Un código con un solo número (C.1) o que no acaba en números (saberes) no da
 * competencia por sí mismo: entonces vale la columna ce de CRITERIOS, si la tiene. Si las dos dicen algo distinto, manda
 * el código y se avisa. Devuelve { ce: número | null, aviso: '' | texto }.
 */
function competenciaDeCriterio_(codigo, ceHoja) {
  var partes = String(codigo || '').trim().replace(/\.+$/, '').split('.'), nums = [];
  for (var i = partes.length - 1; i >= 0 && /^\d+$/.test(partes[i].trim()); i--) nums.unshift(Number(partes[i]));
  var deCodigo = nums.length >= 2 ? nums[nums.length - 2] : null;
  var h = String(ceHoja === undefined || ceHoja === null ? '' : ceHoja).trim().replace(/^CE\s*/i, '');
  var deHoja = /^\d+$/.test(h) ? Number(h) : null;
  if (deCodigo === null) return { ce: deHoja, aviso: '' };
  return { ce: deCodigo, aviso: deHoja !== null && deHoja !== deCodigo
    ? 'El código dice CE' + deCodigo + ' pero CRITERIOS dice CE' + deHoja + ': cuenta en CE' + deCodigo + '.' : '' };
}

/** Media aritmética con un decimal de las notas que no son null; null si no hay ninguna. */
function mediaNotas_(notas) {
  var l = notas.filter(function (n) { return n !== null && n !== undefined; });
  return l.length ? redondeo1_(l.reduce(function (s, n) { return s + n; }, 0) / l.length) : null;
}

/**
 * Nota final de un alumno con toda la estructura: final → competencias → criterios → aportaciones.
 * Nota de una competencia = media aritmética de las notas (las que se ven, con un decimal) de sus criterios con nota; los
 * «sin nota» no cuentan. Una competencia sin ningún criterio con nota sale «sin nota» y no cuenta en la final.
 * Nota final = media aritmética de las competencias con nota. Cada criterio pesa lo mismo en su competencia y cada
 * competencia lo mismo en la final. Los códigos sin competencia (saberes y otros) se enseñan aparte y no cuentan.
 * Con grupoId, solo los criterios de ese grupo (criterioDelGrupo_; ambito = ambitoNotasGrupo_ ya calculado, opcional).
 * { alu_id, nota, nota_texto, cuentan (competencias con nota),
 *   competencias: [{ competencia: 'CE1', ce: 1, nota, nota_texto, cuentan (criterios con nota), criterios: [los de
 *   notasCriteriosAlumno_, con competencia y aviso] }],
 *   sin_competencia: [criterios] }
 */
function notaFinalAlumno_(aluId, grupoId, ambito) {
  var base = notasCriteriosAlumno_(aluId), ceHoja = {};
  /* Con grupo: solo lo de ese grupo (materia), para no mezclar las notas de quien está en dos */
  if (grupoId) {
    ambito = ambito || ambitoNotasGrupo_(grupoId);
    base.criterios = base.criterios.filter(function (c) { return criterioDelGrupo_(c, ambito); });
  }
  leer_('CRITERIOS').forEach(function (c) {
    if (c.codigo && String(c.ce || '').trim() !== '' && !(c.codigo in ceHoja)) ceHoja[c.codigo] = c.ce;
  });
  var porCe = {}, sinCe = [];
  base.criterios.forEach(function (c) {
    var r = competenciaDeCriterio_(c.criterio, ceHoja[c.criterio]);
    c.competencia = r.ce === null ? '' : 'CE' + r.ce;
    c.aviso = r.aviso;
    if (r.ce === null) { sinCe.push(c); return; }
    (porCe[r.ce] = porCe[r.ce] || []).push(c);
  });
  var competencias = Object.keys(porCe).map(Number).sort(function (a, b) { return a - b; }).map(function (ce) {
    var crits = porCe[ce], nota = mediaNotas_(crits.map(function (c) { return c.nota; }));
    return { competencia: 'CE' + ce, ce: ce, nota: nota, nota_texto: nota === null ? 'sin nota' : coma_(nota),
      cuentan: crits.filter(function (c) { return c.nota !== null; }).length, criterios: crits };
  });
  var final = mediaNotas_(competencias.map(function (c) { return c.nota; }));
  return { alu_id: base.alu_id, nota: final, nota_texto: final === null ? 'sin nota' : coma_(final),
    cuentan: competencias.filter(function (c) { return c.nota !== null; }).length,
    competencias: competencias, sin_competencia: sinCe };
}

/* ---------- Notas por criterio de cada tarea de Classroom y acumulado de la SdA ---------- */
/*
 * Al entregar una tarea (TURNED_IN) o cerrarse por plazo (CERRADA_POR_PLAZO) se congela el valor de cada reto en
 * HISTORIAL_ENTREGAS.detalle (TareasBloqueo.gs: valorRetoDatos_, con el coste de las pistas; sin hacer, 0). Con eso:
 *   - nota de un criterio en la tarea = 10 × media aritmética de los retos de la tarea ligados a él;
 *   - nota de un criterio en la SdA   = 10 × media aritmética de TODOS sus retos de todas las tareas congeladas de esa
 *     SdA (cada reto pesa lo mismo: no es la media de las medias de cada tarea);
 *   - nota orientativa de la tarea     = media aritmética de sus criterios (sin pesos; si sus retos no tienen ningún
 *     criterio, 10 × media de sus retos). Es la de HISTORIAL_ENTREGAS.nota; no entra en ninguna media.
 * Redondeo: siempre al final y una sola vez (redondeoNota_, un decimal, sin errores de coma flotante): las medias se
 * hacen con los valores exactos, no con las notas ya redondeadas.
 * Se guarda en NOTAS (calculada «sí», enviada_* «no»): fila con tarea_id por tarea y criterio; fila con sda_id y sin
 * tarea_id ni def_id por SdA y criterio (el acumulado). Una entrega anulada a tiempo deja su fila sin nota.
 */

/** Redondeo de notas sin el error de coma flotante (7,45 → 7,5 aunque en binario sea 7,4499…). */
function redondeoNota_(x, dec) {
  var f = Math.pow(10, dec == null ? 1 : dec);
  return Math.round(x * f + 1e-7) / f;
}

/** Índice del reto (desde 0) a partir de su clave en PROGRESO / detalle: el id en Python, el número en los demás. */
function indiceDeClave_(rec, k) {
  var cfg = CATALOGO[rec];
  if (!cfg) return -1;
  if (cfg.servidor === 'python') return (cfg.ids || []).indexOf(String(k));
  var n = Number(k);
  return String(k) !== '' && n === Math.floor(n) && n >= 0 && n < cfg.retos ? n : -1;
}

/**
 * Cálculo de una tarea a partir del valor de cada reto. detalle: { clave: valor 0-1 }; crit: { índice: [códigos] }.
 * { criterios: [{ criterio, retos: [claves], suma, n, media (0-10 exacta), nota (un decimal) }], media, nota }.
 */
function calculoNotasTarea_(rec, detalle, crit) {
  var por = {}, orden = [], claves = Object.keys(detalle || {}), total = 0;
  claves.forEach(function (k) {
    var v = Number(detalle[k]) || 0;
    total += v;
    (crit[indiceDeClave_(rec, k)] || []).forEach(function (c) {
      if (!por[c]) { por[c] = { criterio: c, retos: [], suma: 0, n: 0 }; orden.push(c); }
      por[c].retos.push(k); por[c].suma += v; por[c].n++;
    });
  });
  orden.sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
  var criterios = orden.map(function (c) {
    var x = por[c]; x.media = x.suma / x.n * 10; x.nota = redondeoNota_(x.media); return x;
  });
  var media = criterios.length ? criterios.reduce(function (s, x) { return s + x.media; }, 0) / criterios.length
    : (claves.length ? total / claves.length * 10 : 0);
  return { criterios: criterios, media: media, nota: redondeoNota_(media) };
}

/** Códigos de una SdA: los suyos y los de sus actividades. */
function codigosSda_(sdaId, sdas, acts) {
  var s = sdas.filter(function (x) { return x.sda_id === sdaId; })[0], l = listaCodigos_(s && s.criterios);
  acts.forEach(function (a) { if (a.sda_id === sdaId) l = l.concat(listaCodigos_(a.criterios)); });
  return l;
}

/**
 * SdA de un criterio en una tarea: entre las SdA de las sesiones que usan el lab (primero las abiertas en el grupo de
 * la tarea), la primera que tiene ese código; si ninguna lo tiene, la primera; '' si el lab no está en ninguna sesión.
 */
function sdaCriterioTarea_(t, criterio, ctx) {
  var k = t.grupo_id + '|' + t.rec_id, cands = ctx.cands[k];
  if (!cands) {
    var abiertas = {}, dentro = [], fuera = [];
    ctx.aperturas.forEach(function (ap) { if (ap.grupo_id === t.grupo_id) abiertas[ap.ses_id] = true; });
    ctx.sesiones.forEach(function (s) {
      if (!s.sda_id || listaCodigos_(s.recursos).indexOf(t.rec_id) < 0) return;
      var l = abiertas[s.ses_id] ? dentro : fuera;
      if (l.indexOf(s.sda_id) < 0) l.push(s.sda_id);
    });
    cands = ctx.cands[k] = dentro.concat(fuera.filter(function (x) { return dentro.indexOf(x) < 0; }));
  }
  for (var i = 0; i < cands.length; i++) {
    ctx.codigos[cands[i]] = ctx.codigos[cands[i]] || codigosSda_(cands[i], ctx.sdas, ctx.acts);
    if (ctx.codigos[cands[i]].indexOf(criterio) >= 0) return cands[i];
  }
  return cands[0] || '';
}

/** Estados de la entrega con la nota ya congelada (cuentan para las notas por criterio). */
var ENTREGAS_CONGELADAS = ['entregada', 'anulada_tarde', 'cerrada_plazo'];

/**
 * Notas por criterio de las tareas de unos alumnos (solo lo que leen; no escribe): { filas: [filas de NOTAS], alumnos }.
 * Cada alumno, con todas sus tareas (de todos sus grupos), para que el acumulado de la SdA las tenga todas.
 */
function calculoNotasTareas_(aluIds) {
  var ids = {};
  (aluIds || []).forEach(function (a) { if (a) ids[a] = true; });
  var tareas = leer_('TAREAS').filter(function (t) {
    return t.tarea_id && CATALOGO[t.rec_id] && CATALOGO[t.rec_id].retos && (t.estado === 'abierta' || t.estado === 'cerrada');
  });
  var hist = leer_('HISTORIAL_ENTREGAS').filter(function (f) { return ids[f.alu_id]; });
  var entregas = leer_('ENTREGAS').filter(function (e) { return ids[e.alu_id]; });
  var mapa = mapaRetosCriterios_(), critLab = {}, filas = [];
  var ctx = { sesiones: leer_('SESIONES'), aperturas: leer_('APERTURAS'), sdas: leer_('SDA'), acts: leer_('ACTIVIDADES'), cands: {}, codigos: {} };
  Object.keys(ids).forEach(function (alu) {
    var acum = {}, ordenAcum = [];
    tareas.forEach(function (t) {
      var propias = hist.filter(function (f) { return f.alu_id === alu && f.tarea_id === t.tarea_id; });
      if (!propias.length) return;
      var e = estadoEntregaTarea_(t, propias), det = json_(e.detalle, null);
      if (ENTREGAS_CONGELADAS.indexOf(e.estado) < 0 || !det || typeof det !== 'object') return;
      det = detalleConCapturas_(det, notaCapturasMedalla_(alu, t.rec_id, entregas));
      critLab[t.rec_id] = critLab[t.rec_id] || criteriosRetosLab_(t.rec_id, mapa);
      calculoNotasTarea_(t.rec_id, det, critLab[t.rec_id]).criterios.forEach(function (c) {
        var sda = sdaCriterioTarea_(t, c.criterio, ctx), retos = {};
        c.retos.forEach(function (k) { retos[k] = Number(det[k]) || 0; });
        filas.push({ alu_id: alu, sda_id: sda, tarea_id: t.tarea_id, def_id: '', criterio: c.criterio, nota: coma_(c.nota),
          detalle: JSON.stringify({ rec_id: t.rec_id, retos: retos, media: redondeoNota_(c.media, 4) }) });
        if (!sda) return;
        var k = sda + '|' + c.criterio;
        if (!acum[k]) { acum[k] = { sda: sda, criterio: c.criterio, suma: 0, n: 0, tareas: [] }; ordenAcum.push(k); }
        acum[k].suma += c.suma; acum[k].n += c.n;
        if (acum[k].tareas.indexOf(t.tarea_id) < 0) acum[k].tareas.push(t.tarea_id);
      });
    });
    ordenAcum.forEach(function (k) {
      var a = acum[k], media = a.suma / a.n * 10;
      filas.push({ alu_id: alu, sda_id: a.sda, tarea_id: '', def_id: '', criterio: a.criterio, nota: coma_(redondeoNota_(media)),
        detalle: JSON.stringify({ tareas: a.tareas, retos: a.n, suma: redondeoNota_(a.suma, 4), media: redondeoNota_(media, 4) }) });
    });
  });
  return { filas: filas, alumnos: Object.keys(ids) };
}

/**
 * Calcula y guarda en NOTAS las notas por criterio de las tareas (y el acumulado de cada SdA) de unos alumnos. Las
 * filas que ya no tienen nota (entrega anulada a tiempo, criterio quitado del reto) se quedan con la nota vacía. Solo
 * escribe lo que cambia. Se llama al anotar entregas (EntregasClassroom.gs), al cerrar por plazo y con las prórrogas
 * (TareasCierre.gs) y al cambiar los criterios de un reto (Tareas.gs). Devuelve cuántas filas ha escrito.
 */
var CLAVES_NOTAS_TAREA = ['alu_id', 'sda_id', 'tarea_id', 'def_id', 'criterio'];
function recalcularNotasTareas_(aluIds) {
  var calc = calculoNotasTareas_(aluIds);
  if (!calc.alumnos.length) return 0;
  return conBloqueo_(function () {
    var previas = {}, nuevas = {}, escribir = [];
    leer_('NOTAS').forEach(function (n) {
      if (calc.alumnos.indexOf(n.alu_id) < 0 || n.def_id || (!n.tarea_id && !n.sda_id)) return;
      previas[clave_(CLAVES_NOTAS_TAREA.map(function (c) { return n[c]; }))] = n;
    });
    calc.filas.forEach(function (o) {
      var k = clave_(CLAVES_NOTAS_TAREA.map(function (c) { return o[c]; })), p = previas[k];
      nuevas[k] = true;
      if (p && p.nota === o.nota && p.detalle === o.detalle) return;
      o.calculada = 'sí'; o.actualizado = ahora_();
      if (!p) { o.enviada_classroom = 'no'; o.enviada_seneca = 'no'; }
      escribir.push(o);
    });
    Object.keys(previas).forEach(function (k) {
      var p = previas[k];
      if (nuevas[k] || p.nota === '') return;
      var o = { nota: '', detalle: '', actualizado: ahora_() };
      CLAVES_NOTAS_TAREA.forEach(function (c) { o[c] = p[c]; });
      escribir.push(o);
    });
    guardarFilas_('NOTAS', CLAVES_NOTAS_TAREA, escribir);
    return escribir.length;
  });
}

/** Alumnos con alguna entrega anotada en tareas de un lab (para recalcular al cambiar los criterios de sus retos). */
function alumnosConTareasDe_(rec) {
  var tareas = {}, alus = [];
  leer_('TAREAS').forEach(function (t) { if (t.rec_id === rec) tareas[t.tarea_id] = true; });
  leer_('HISTORIAL_ENTREGAS').forEach(function (f) { if (tareas[f.tarea_id] && alus.indexOf(f.alu_id) < 0) alus.push(f.alu_id); });
  return alus;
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
    var g = grupoNotas_(grupoId), amb = ambitoNotasGrupo_(grupoId), crits = amb.crits.slice();
    var filas = leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).map(function (a) {
      var notas = {};
      notasCriteriosAlumno_(a.alu_id).criterios.forEach(function (c) {
        if (!criterioDelGrupo_(c, amb)) return;
        if (crits.indexOf(c.criterio) < 0) crits.push(c.criterio);
        if (c.nota2 !== null) notas[c.criterio] = c.nota2;
      });
      return { nombre: a.apellidos_nombre || a.nombre, notas: notas };
    }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
    crits.sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
    return { grupo: g.nombre, criterios: crits, filas: filas };
  });
}

function grupoNotas_(grupoId) {
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === grupoId; })[0];
  if (!g) throw new Error('Grupo desconocido.');
  return g;
}

/** Lo que es de un grupo (su materia): los criterios de las sesiones abiertas en él y los labs de esas sesiones. */
function ambitoNotasGrupo_(grupoId) {
  var sesiones = leer_('SESIONES'), acts = leer_('ACTIVIDADES'), sdas = leer_('SDA'), crits = [], recs = [], prefUnicos = [];
  leer_('APERTURAS').forEach(function (ap) {
    if (ap.grupo_id !== grupoId) return;
    var s = sesiones.filter(function (x) { return x.ses_id === ap.ses_id; })[0];
    if (!s) return;
    var cs = criteriosSesion_(s, acts, sdas), ps = [];
    cs.forEach(function (c) {
      if (crits.indexOf(c) < 0) crits.push(c);
      var p = prefijoCriterio_(c); if (p && ps.indexOf(p) < 0) ps.push(p);
    });
    /* Una sesión de una sola materia dice la materia del grupo; una común a varias (excursión, Talent Land) no */
    if (ps.length === 1 && prefUnicos.indexOf(ps[0]) < 0) prefUnicos.push(ps[0]);
    listaCodigos_(s.recursos).forEach(function (r) { if (recs.indexOf(r) < 0) recs.push(r); });
  });
  /* Defensas de otros grupos (las que no lo incluyen); las que no dicen grupo o ya no existen valen en todos */
  var ajenas = {};
  leer_('DEFENSAS').forEach(function (d) {
    var gs = listaCodigos_(d.grupos);
    if (gs.length && gs.indexOf(grupoId) < 0) ajenas[d.def_id] = true;
  });
  /* Materias del grupo por el prefijo de los criterios de sus sesiones de una sola materia (TICO, CDPC…): un lab o una
     actividad común a dos materias no mete en este grupo los criterios de la otra. Sin ninguna así, valen todos los prefijos. */
  var prefijos = prefUnicos.slice();
  if (!prefijos.length) crits.forEach(function (c) { var p = prefijoCriterio_(c); if (p && prefijos.indexOf(p) < 0) prefijos.push(p); });
  else crits = crits.filter(function (c) { var p = prefijoCriterio_(c); return !p || prefijos.indexOf(p) >= 0; });
  return { crits: crits, recs: recs, defensas_ajenas: ajenas, prefijos: prefijos };
}

/** Letras del principio del código de un criterio («TICO.1.2.2» → «TICO»; «1.2» → ''). */
function prefijoCriterio_(codigo) {
  var m = /^\s*([A-Za-zÁÉÍÓÚÑáéíóúñ]+)\s*\./.exec(String(codigo || ''));
  return m ? m[1].toUpperCase() : '';
}

/** Un criterio de notasCriteriosAlumno_ es del grupo si es de su materia (prefijo) y sale en sus sesiones o lo evalúan sus labs o sus defensas. */
function criterioDelGrupo_(c, amb) {
  var pre = prefijoCriterio_(c.criterio);
  if (pre && amb.prefijos && amb.prefijos.length && amb.prefijos.indexOf(pre) < 0) return false;
  return amb.crits.indexOf(c.criterio) >= 0 || c.aportaciones.some(function (x) {
    return !x.sustituida && (x.origen === 'defensa' ? !amb.defensas_ajenas[x.def_id] : amb.recs.indexOf(x.rec_id) >= 0);
  });
}

/** Alumnado activo de un grupo para las notas; en el Taller, también el alumno ficticio del docente. */
function alumnadoNotasGrupo_(g) {
  var l = leer_('ALUMNADO').filter(function (a) { return a.grupo_id === g.grupo_id && a.activo !== 'no'; }).map(function (a) {
    return { alu_id: a.alu_id, nombre: a.apellidos_nombre || a.nombre || a.alu_id };
  }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
  if (g.es_taller === 'sí') l.push({ alu_id: 'DOCENTE', nombre: 'Docente (prueba)' });
  return l;
}

/**
 * Notas por competencias de un grupo para el panel docente (pestaña Progreso → «Notas por competencias»): por alumno,
 * la nota final, la de cada competencia y el desglose completo (notaFinalAlumno_ con solo lo de ese grupo). Se calcula
 * al pedirlo: siempre al día. publicado = GRUPOS.alumnos_ven_notas («📣 Publicar» / «Retirar», con cambiarGrupo).
 * { grupo_id, grupo, publicado, competencias: ['CE1', …], filas: [{ alu_id, nombre, nota, nota_texto, cuentan,
 *   competencias: [...], sin_competencia: [...] }] }
 */
function notasCompetenciasGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  return conLecturaGuardada_(function () {
    var g = grupoNotas_(grupoId), amb = ambitoNotasGrupo_(grupoId), ces = {};
    var filas = alumnadoNotasGrupo_(g).map(function (a) {
      var r = notaFinalAlumno_(a.alu_id, grupoId, amb);
      r.competencias.forEach(function (c) { ces[c.ce] = true; });
      return { alu_id: a.alu_id, nombre: a.nombre, nota: r.nota, nota_texto: r.nota_texto, cuentan: r.cuentan,
        competencias: r.competencias, sin_competencia: r.sin_competencia };
    });
    return { grupo_id: grupoId, grupo: g.nombre, publicado: g.alumnos_ven_notas === 'sí',
      competencias: Object.keys(ces).map(Number).sort(function (a, b) { return a - b; }).map(function (n) { return 'CE' + n; }),
      filas: filas };
  });
}

/**
 * Notas publicadas de un alumno, una entrada por cada grupo suyo con las notas publicadas (sin mezclar materias),
 * calculadas al pedirlas (siempre al día): [{ grupo_id, grupo, nota, nota_texto, cuentan, competencias, sin_competencia }].
 * Sin publicar en ningún grupo, []. Para la tarjeta del alumno «Mis notas por criterio».
 */
function notasPublicadasAlumno_(aluId) {
  aluId = idSeguro_(aluId);
  var mios = leer_('ALUMNADO').filter(function (a) { return a.alu_id === aluId && a.activo !== 'no'; }).map(function (a) { return a.grupo_id; });
  return leer_('GRUPOS').filter(function (g) {
    return g.alumnos_ven_notas === 'sí' && (mios.indexOf(g.grupo_id) >= 0 || (aluId === 'DOCENTE' && g.es_taller === 'sí'));
  }).map(function (g) {
    var r = notaFinalAlumno_(aluId, g.grupo_id);
    return { grupo_id: g.grupo_id, grupo: g.nombre, nota: r.nota, nota_texto: r.nota_texto, cuentan: r.cuentan,
      competencias: r.competencias, sin_competencia: r.sin_competencia };
  });
}

/**
 * Tarjeta «📊 Mis notas por criterio» del que entra (alumnoDatos().notas): sus notas publicadas, una entrada por grupo
 * (materia), calculadas al abrir el aula. Siempre el alumno de la sesión (exigirAlumno_ → yo): nunca un alu_id de fuera.
 * Solo lo que el alumno necesita ver (sin avisos de configuración ni identificadores internos):
 * [{ grupo_id, grupo, nota, nota_texto, cuentan, competencias: [{ competencia, nota, nota_texto, cuentan, calculo,
 *   criterios: [criterio del alumno] }], sin_competencia: [criterio del alumno] }]
 */
function notasAlumno_(yo) {
  var filas = yo.docente ? [{ alu_id: yo.alu_id }] : alumnosActuales_();
  return conLecturaGuardada_(function () {
    var vistos = {}, r = [];
    filas.forEach(function (f) {
      if (vistos['alu:' + f.alu_id]) return;
      vistos['alu:' + f.alu_id] = true;
      notasPublicadasAlumno_(f.alu_id).forEach(function (g) {
        if (vistos[g.grupo_id]) return;
        vistos[g.grupo_id] = true;
        r.push({ grupo_id: g.grupo_id, grupo: g.grupo, nota: g.nota, nota_texto: g.nota_texto, cuentan: g.cuentan,
          calculo: cuentaMedia_(g.competencias.filter(function (c) { return c.nota !== null; }), g.nota),
          competencias: g.competencias.map(function (c) {
            return { competencia: c.competencia, nota: c.nota, nota_texto: c.nota_texto, cuentan: c.cuentan,
              calculo: cuentaMedia_(c.criterios.filter(function (x) { return x.nota !== null; }), c.nota),
              criterios: c.criterios.map(criterioParaAlumno_) };
          }),
          sin_competencia: g.sin_competencia.map(criterioParaAlumno_) });
      });
    });
    return r;
  });
}
var TEXTO_CORTO_CRITERIO = 110;
function criterioParaAlumno_(c) {
  var t = String(c.texto || '').replace(/\s+/g, ' ').trim();
  if (t.length > TEXTO_CORTO_CRITERIO) t = t.slice(0, TEXTO_CORTO_CRITERIO - 1).replace(/\s+\S*$/, '') + '…';
  return { criterio: c.criterio, texto: t, nota: c.nota, nota_texto: c.nota_texto, cuentan: c.cuentan, calculo: c.calculo,
    validadas: c.validadas, nota_validada_texto: c.nota_validada_texto, calculo_validada: c.calculo_validada,
    aportaciones: c.aportaciones.map(function (a) {
      /* De un test, sin decir qué preguntas: sería una forma de saber cuáles tiene bien sin que el docente lo autorice */
      return { origen: a.origen, origen_texto: a.origen_texto, nombre: a.origen === 'lab' && esIdLabPropio_(a.rec_id) ? tituloRecurso_(a.rec_id) : a.nombre, nota_texto: coma_(a.nota), sustituida: a.sustituida };
    }) };
}
