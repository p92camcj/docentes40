/**
 * DefensasNotas.gs — Nota de cada criterio de evaluación tras la defensa y publicación de los resultados al grupo.
 *
 *   práctica del criterio = con sus retos ligados de los labs de la defensa, 10 × media de las sesiones empezadas de
 *                           cada lab, y cada sesión, la media de sus retos (practicaPorSesiones_, RetosCriterios.gs; un
 *                           reto sin hacer cuenta 0; una sesión nueva no cambia lo que vale cada una de las anteriores)
 *   defensa               = nota_defensa / 10 (0-1; 0 si no se presentó)
 *   factor de la defensa  = suelo + (1 − suelo) × defensa          (suelo de la fórmula de la defensa, Validacion.gs)
 *   nota del criterio     = práctica × factor
 *
 * Criterios de una defensa: los que tiene (automáticos o puestos a mano) algún reto de sus labs. Si a un criterio se le
 * han quitado todos los retos de esos labs, sale «sin retos» y no da nota.
 * Se guarda en NOTAS (una fila por alumno, defensa y criterio; calculada «sí»; enviada_classroom y enviada_seneca «no»:
 * aquí no se envía nada) al terminar la defensa o corregirla, al marcarla «no presentado» y al publicar.
 * El alumno no ve nada hasta que el docente pulsa «Publicar resultados» para su grupo (DEFENSAS.resultados_publicados,
 * { grupo_id: fecha }); después ve el cálculo paso a paso y el comentario, solo de su defensa ya cerrada.
 */

function numeroComa_(v) { var n = Number(String(v == null ? '' : v).replace(',', '.')); return String(v == null ? '' : v).trim() === '' || isNaN(n) ? null : n; }
function redondeo3_(x) { return Math.round(x * 1000) / 1000; }

/** Datos comunes para calcular (se leen una vez, fuera del bloqueo): mapa reto → criterios, costes de pistas, PROGRESO, sesiones empezadas, suelo y textos. */
function contextoNotas_(d) {
  var f = formulas_().filter(function (x) { return x.formula_id === d.formula_id; })[0];
  if (!f) throw new Error('Fórmula desconocida.');
  var textos = {};
  leer_('CRITERIOS').forEach(function (c) { if (c.codigo && !textos[c.codigo]) textos[c.codigo] = c.texto; });
  return { mapa: mapaRetosCriteriosFinal_(), costes: costesPistas_(), progreso: leer_('PROGRESO'), empezadas: baseEmpezadas_(), suelo: f.suelo, formula: f.nombre, textos: textos };
}

/** Criterios de la defensa con sus retos ligados de los labs de la defensa: [{ criterio, retos: ['linux:0', …] }]. */
function criteriosDefensa_(d, mapa) {
  var labs = Object.keys(d.retos_lab), retos = Object.keys(mapa).filter(function (k) { return labs.indexOf(k.split(':')[0]) >= 0; });
  var cods = [];
  retos.forEach(function (k) {
    var m = mapa[k];
    m.auto.concat(Object.keys(m.manual), m.criterios).forEach(function (c) { if (c && cods.indexOf(c) < 0) cods.push(c); });
  });
  cods.sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
  return cods.map(function (c) { return { criterio: c, retos: retos.filter(function (k) { return mapa[k].criterios.indexOf(c) >= 0; }) }; });
}

/**
 * Defensa cerrada de un alumno: { estado: 'hecha' | 'ausente', nota_defensa (0-10), comentario } o null si aún no
 * tiene nota (sin cita, reservada, en curso o hecha sin puntuar).
 */
function cierreDefensa_(d, aluId, citas, filas) {
  var c = citas.filter(function (x) { return x.def_id === d.def_id && x.alu_id === aluId; })[0];
  var r = filas.filter(function (x) { return x.def_id === d.def_id && x.alu_id === aluId; })[0] || {};
  if (!c) return null;
  if (c.estado === 'ausente') return { estado: 'ausente', nota_defensa: 0, comentario: r.comentario || 'No se presentó.' };
  var n = numeroComa_(r.nota_defensa);
  if (c.estado !== 'hecha' || n === null) return null;
  return { estado: 'hecha', nota_defensa: n, comentario: r.comentario || '' };
}

/** Cálculo de un alumno: { defensa, suelo, factor, criterios: [{ criterio, retos, practica, nota }] } (null = sin retos). */
function calculoNotasDefensa_(d, aluId, cierre, ctx) {
  var filas = ctx.progreso.filter(function (p) { return p.alu_id === aluId; });
  var empezadas = sesionesEmpezadas_(aluId, null, ctx.empezadas);
  var defensa = cierre.nota_defensa / 10, factor = ctx.suelo + (1 - ctx.suelo) * defensa;
  return {
    defensa: cierre.nota_defensa, suelo: ctx.suelo, factor: factor,
    criterios: criteriosDefensa_(d, ctx.mapa).map(function (c) {
      if (!c.retos.length) return { criterio: c.criterio, retos: 0, practica: null, nota: null };
      var practica = practicaPorSesiones_(c.retos, filas, ctx.costes, empezadas);
      if (practica === null) practica = 0;
      return { criterio: c.criterio, retos: c.retos.length, practica: practica, nota: redondeo1_(practica * factor) };
    })
  };
}

/**
 * Filas de NOTAS con el cálculo de un alumno (para guardarFilas_, dentro de conBloqueo_). Un criterio que se ha quedado sin retos deja su
 * nota vacía si ya tenía fila. Nunca marca nada como enviado.
 */
function filasNotasDefensa_(d, aluId, calc, notas) {
  var previas = notas.filter(function (n) { return n.alu_id === aluId && n.def_id === d.def_id; }), filas = [];
  calc.criterios.forEach(function (c) {
    var previa = previas.filter(function (n) { return n.criterio === c.criterio; })[0];
    if (c.nota === null && !previa) return;
    var o = { alu_id: aluId, def_id: d.def_id, criterio: c.criterio, nota: c.nota === null ? '' : coma_(c.nota), calculada: 'sí',
      detalle: c.nota === null ? '' : JSON.stringify({ practica: c.practica, retos: c.retos, defensa: calc.defensa, suelo: calc.suelo, factor: redondeo3_(calc.factor) }),
      actualizado: ahora_() };
    if (!previa) { o.sda_id = ''; o.enviada_classroom = 'no'; o.enviada_seneca = 'no'; }
    filas.push(o);
  });
  return filas;
}

/** Calcula y guarda las notas por criterio de los alumnos indicados que tengan la defensa cerrada. Devuelve cuántos. */
function recalcularNotasDefensa_(d, aluIds) {
  /* Lo que se lee para calcular (PROGRESO, mapa, costes…) va antes del bloqueo; dentro, citas y filas al día y una escritura */
  var ctx = contextoNotas_(d);
  return conBloqueo_(function () {
    var citas = leer_('DEF_CITAS'), filas = leer_('DEF_ALUMNO'), notas = leer_('NOTAS'), nuevas = [], n = 0;
    aluIds.forEach(function (aluId) {
      var cierre = cierreDefensa_(d, aluId, citas, filas);
      if (!cierre) return;
      nuevas = nuevas.concat(filasNotasDefensa_(d, aluId, calculoNotasDefensa_(d, aluId, cierre, ctx), notas));
      n++;
    });
    guardarFilas_('NOTAS', ['alu_id', 'def_id', 'criterio'], nuevas);
    return n;
  });
}

/** Filas de NOTAS de un alumno en una defensa → [{ criterio, texto, retos, practica, nota }] (solo las que tienen nota). */
function notasGuardadas_(notas, d, aluId, textos) {
  return notas.filter(function (n) { return n.def_id === d.def_id && n.alu_id === aluId && n.nota !== ''; })
    .map(function (n) {
      var x = json_(n.detalle, {});
      return { criterio: n.criterio, texto: textos[n.criterio] || '', retos: Number(x.retos) || 0,
        practica: x.practica == null ? '' : coma_(x.practica), nota: n.nota };
    }).sort(function (a, b) { return a.criterio.localeCompare(b.criterio, 'es', { numeric: true }); });
}

/** Paso a paso para enseñar: defensa, suelo y factor con coma. */
function pasosFactor_(defensa, suelo) {
  var factor = suelo + (1 - suelo) * defensa / 10;
  return { defensa: coma_(defensa), defensa_01: coma_(redondeo3_(defensa / 10)), suelo: coma_(suelo), resto: coma_(redondeo3_(1 - suelo)), factor: coma_(redondeo3_(factor)) };
}

/* ---------- Docente ---------- */

/**
 * Notas por criterio de la defensa, por grupo: si están publicadas y, de cada alumno, su defensa (cerrada o no), las
 * notas guardadas en NOTAS y los criterios sin retos.
 */
function resultadosDefensa(defId) {
  exigirDocente_();
  var d = defensa_(defId), ctx = contextoNotas_(d), crit = criteriosDefensa_(d, ctx.mapa);
  var citas = leer_('DEF_CITAS'), filas = leer_('DEF_ALUMNO'), notas = leer_('NOTAS'), grupos = leer_('GRUPOS'), alumnado = alumnadoDefensa_(d);
  return {
    defensa: { def_id: d.def_id, nombre: d.nombre, suelo: ctx.suelo, formula: ctx.formula },
    criterios: crit.map(function (c) { return { criterio: c.criterio, texto: ctx.textos[c.criterio] || '', retos: c.retos.length }; }),
    grupos: d.grupos.map(function (gid) {
      var g = grupos.filter(function (x) { return x.grupo_id === gid; })[0] || {};
      return { grupo_id: gid, nombre: g.nombre || gid, publicado: d.resultados_publicados[gid] || '',
        alumnos: alumnado.filter(function (a) { return a.grupo_id === gid; }).map(function (a) {
          var cierre = cierreDefensa_(d, a.alu_id, citas, filas);
          var c = citas.filter(function (x) { return x.def_id === d.def_id && x.alu_id === a.alu_id; })[0];
          return { alu_id: a.alu_id, nombre: a.nombre, ficticio: a.ficticio === true, cita: c ? c.estado : '',
            cerrada: !!cierre, estado: cierre ? cierre.estado : '', nota_defensa: cierre ? coma_(cierre.nota_defensa) : '',
            factor: cierre ? pasosFactor_(cierre.nota_defensa, ctx.suelo).factor : '', comentario: cierre ? cierre.comentario : '',
            notas: cierre ? notasGuardadas_(notas, d, a.alu_id, ctx.textos) : [] };
        }) };
    })
  };
}

/**
 * «Publicar resultados» de una defensa para un grupo (publicar = false: retirar). Al publicar se recalculan las notas
 * por criterio de todo el grupo con la defensa cerrada y desde ese momento cada alumno ve las suyas.
 */
function publicarResultadosDefensa(defId, grupoId, publicar) {
  exigirDocente_();
  var d = defensa_(defId);
  grupoId = idSeguro_(grupoId);
  if (d.grupos.indexOf(grupoId) < 0) throw new Error('Ese grupo no está en esta defensa.');
  var ids = alumnadoDefensa_(d).filter(function (a) { return a.grupo_id === grupoId; }).map(function (a) { return a.alu_id; });
  var calculados = publicar === false ? 0 : recalcularNotasDefensa_(d, ids);
  var fecha = publicar === false ? '' : ahora_();
  conBloqueo_(function () {
    var fila = leer_('DEFENSAS').filter(function (x) { return x.def_id === d.def_id; })[0];
    var pub = json_(fila && fila.resultados_publicados, {});
    if (fecha) pub[grupoId] = fecha; else delete pub[grupoId];
    guardarFila_('DEFENSAS', ['def_id'], { def_id: d.def_id, resultados_publicados: JSON.stringify(pub) });
  });
  return { publicado: fecha, calculados: calculados, pendientes: ids.length - calculados };
}

/* ---------- Alumnado (y el docente en el Taller) ---------- */

/**
 * Resultados publicados del que entra: solo de las defensas publicadas para su grupo y con su defensa cerrada.
 * Nada antes de publicar. [{ def_id, nombre, estado, comentario, pasos: { defensa, suelo, factor… }, criterios }]
 */
function resultadosDefensaAlumno_(yo) {
  var filasYo = yo.docente ? [{ alu_id: 'DOCENTE', grupo_id: yo.grupo_id }] : alumnosActuales_();
  if (!filasYo.length) return [];
  var defs = leer_('DEFENSAS').map(defensaObjeto_).filter(function (d) {
    return filasYo.some(function (f) { return f.grupo_id && d.grupos.indexOf(f.grupo_id) >= 0 && d.resultados_publicados[f.grupo_id]; });
  });
  if (!defs.length) return [];
  var citas = leer_('DEF_CITAS'), filas = leer_('DEF_ALUMNO'), notas = leer_('NOTAS'), formulas = formulas_(), textos = {};
  leer_('CRITERIOS').forEach(function (c) { if (c.codigo && !textos[c.codigo]) textos[c.codigo] = c.texto; });
  var r = [];
  defs.forEach(function (d) {
    var f = filasYo.filter(function (x) { return x.grupo_id && d.grupos.indexOf(x.grupo_id) >= 0 && d.resultados_publicados[x.grupo_id]; })[0];
    var cierre = cierreDefensa_(d, f.alu_id, citas, filas), lista = cierre ? notasGuardadas_(notas, d, f.alu_id, textos) : [];
    if (!cierre || !lista.length) return;
    /* El suelo con el que se calcularon (el de la fórmula de la defensa) */
    var det = json_((notas.filter(function (n) { return n.def_id === d.def_id && n.alu_id === f.alu_id && n.nota !== ''; })[0] || {}).detalle, {});
    var form = formulas.filter(function (x) { return x.formula_id === d.formula_id; })[0];
    var suelo = det.suelo != null ? Number(det.suelo) : form ? form.suelo : 0;
    r.push({ def_id: d.def_id, nombre: d.nombre, estado: cierre.estado, comentario: cierre.comentario,
      pasos: pasosFactor_(cierre.nota_defensa, suelo), criterios: lista });
  });
  return r;
}

/** Para el aula del alumno: sus resultados de defensa publicados ([] si aún no hay ninguno publicado). */
function aulaResultadosDefensa() {
  var yo = exigirAlumno_();
  return resultadosDefensaAlumno_(yo);
}
