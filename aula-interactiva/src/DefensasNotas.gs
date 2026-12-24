/**
 * DefensasNotas.gs — Nota de cada criterio de evaluación tras la defensa y publicación de los resultados al grupo.
 *
 *   práctica del criterio = con sus retos ligados de los labs de la defensa, 10 × media de las sesiones empezadas de
 *                           cada lab, y cada sesión, la media de sus retos (practicaPorSesiones_, RetosCriterios.gs; un
 *                           reto sin hacer cuenta 0; una sesión nueva no cambia lo que vale cada una de las anteriores).
 *                           Los retos propios evaluables cuentan si ya contaban cuando fue su cita (propiosQueCuentan_)
 *
 * Dos cálculos, según DEFENSAS.calculo (defensaObjeto_.calculo):
 *
 *   «confirma» (las defensas nuevas): la nota es la de los retos (la práctica). El oral (si lo hubo) y el escrito no
 *   suman: solo confirman.
 *     oral falla     = media de sus estrellas < ESTRELLAS_MAX / 2       (sin estrellas: no hubo oral, no falla)
 *     escrito falla  = nota validada < ESCRITO_APROBADO (5); también si se cerró la cita sin enviarlo
 *     factor         = 0,5 si falla alguno (una sola vez aunque fallen los dos); si no, 1. «No presentado»: 0,5
 *     nota           = práctica × factor
 *     provisional    = el escrito está enviado y sin validar y nada ha fallado todavía (si ya falló el oral, la
 *                      rebaja no puede cambiar). Se cierra con la cita «hecha» aunque no tenga nota_defensa.
 *
 *   «antigua» (las creadas antes; vacío en la hoja): como siempre.
 *     defensa               = nota_defensa / 10 (0-1; 0 si no se presentó)
 *     factor de la defensa  = suelo + (1 − suelo) × defensa          (suelo de la fórmula de la defensa, Validacion.gs)
 *     nota del criterio     = práctica × factor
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

/** Fin de la cita de un alumno en una defensa (ISO) o ''. */
function finCitaDefensa_(citas, defId, aluId) {
  return (citas.filter(function (x) { return x.def_id === defId && x.alu_id === aluId; })[0] || {}).fin || '';
}

/** Criterios de la defensa con sus retos ligados de los labs de la defensa: [{ criterio, retos: ['linux:0', …] }]. */
function criteriosDefensa_(d, mapa) {
  var labs = Object.keys(d.retos_lab), retos = Object.keys(mapa).filter(function (k) { 
    /* Un reto propio, solo si cuenta en algún grupo de la defensa */
    return labs.indexOf(k.split(':')[0]) >= 0 && (!mapa[k].grupos || mapa[k].grupos.some(function (g) { return d.grupos.indexOf(g) >= 0; }));
  });
  var cods = [];
  retos.forEach(function (k) {
    var m = mapa[k];
    m.auto.concat(Object.keys(m.manual), m.criterios).forEach(function (c) { if (c && cods.indexOf(c) < 0) cods.push(c); });
  });
  cods.sort(function (a, b) { return a.localeCompare(b, 'es', { numeric: true }); });
  return cods.map(function (c) { return { criterio: c, retos: retos.filter(function (k) { return mapa[k].criterios.indexOf(c) >= 0; }) }; });
}

/* Cálculo «confirma»: el escrito confirma con 5 o más; si falla el oral o el escrito, la práctica se queda en la mitad */
var ESCRITO_APROBADO = 5, REBAJA_DEFENSA = 0.5;

/**
 * Confirmación de una defensa «confirma» cerrada (cita hecha o ausente), con su fila de DEF_ALUMNO y de DEF_ESCRITO:
 * { ausente, oral: media de estrellas | null (no hubo), falla_oral, escrito: nota validada | null,
 *   escrito_estado: 'validado' | 'pendiente' (enviado sin validar) | 'sin_enviar' | 'ausente', falla_escrito, falla,
 *   provisional, factor (1 o 0,5) }.
 */
function confirmacionDefensa_(c, r, esc) {
  if (c.estado === 'ausente') {
    return { ausente: true, oral: null, falla_oral: false, escrito: null, escrito_estado: 'ausente', falla_escrito: false,
      falla: true, provisional: false, factor: REBAJA_DEFENSA };
  }
  var est = json_(r && r.estrellas, []);
  est = (Array.isArray(est) ? est : []).map(numeroComa_).filter(function (x) { return x !== null; });
  var oral = est.length ? redondeo2_(est.reduce(function (s, x) { return s + x; }, 0) / est.length) : null;
  var fallaOral = oral !== null && oral < ESTRELLAS_MAX / 2;
  var nv = notaEscritoValidada_(esc);
  var estado = nv !== null ? 'validado' : esc && esc.enviado ? 'pendiente' : 'sin_enviar';
  var fallaEsc = estado === 'validado' ? nv < ESCRITO_APROBADO : estado === 'sin_enviar';
  var falla = fallaOral || fallaEsc;
  return { ausente: false, oral: oral, falla_oral: fallaOral, escrito: nv, escrito_estado: estado, falla_escrito: fallaEsc,
    falla: falla, provisional: !falla && estado === 'pendiente', factor: falla ? REBAJA_DEFENSA : 1 };
}

/**
 * Defensa cerrada de un alumno o null si aún no la tiene (sin cita, reservada o en curso; en las antiguas, también
 * hecha sin puntuar). Antigua: { estado: 'hecha' | 'ausente', nota_defensa (0-10), comentario }. «Confirma»: además
 * { confirma: confirmacionDefensa_ } (nota_defensa, la guardada, solo para enseñarla). escritos: DEF_ESCRITO (opcional).
 */
function cierreDefensa_(d, aluId, citas, filas, escritos) {
  var c = citas.filter(function (x) { return x.def_id === d.def_id && x.alu_id === aluId; })[0];
  var r = filas.filter(function (x) { return x.def_id === d.def_id && x.alu_id === aluId; })[0] || {};
  if (!c) return null;
  if (d.calculo === CALCULO_CONFIRMA) {
    if (c.estado !== 'hecha' && c.estado !== 'ausente') return null;
    var esc = (escritos || []).filter(function (x) { return x.def_id === d.def_id && x.alu_id === aluId; })[0] || null;
    var nd = c.estado === 'ausente' ? 0 : numeroComa_(r.nota_defensa);
    return { estado: c.estado, nota_defensa: nd, comentario: r.comentario || (c.estado === 'ausente' ? 'No se presentó.' : ''),
      confirma: confirmacionDefensa_(c, r, esc) };
  }
  if (c.estado === 'ausente') return { estado: 'ausente', nota_defensa: 0, comentario: r.comentario || 'No se presentó.' };
  var n = numeroComa_(r.nota_defensa);
  if (c.estado !== 'hecha' || n === null) return null;
  return { estado: 'hecha', nota_defensa: n, comentario: r.comentario || '' };
}

/**
 * Cálculo de un alumno: { defensa, suelo, factor, confirma?, criterios: [{ criterio, retos, practica, nota }] }
 * (nota null = sin retos). hasta: el fin de su cita (finCitaDefensa_). En «confirma», factor = 1 o 0,5 y suelo/defensa no cuentan.
 */
function calculoNotasDefensa_(d, aluId, cierre, ctx, hasta) {
  var filas = ctx.progreso.filter(function (p) { return p.alu_id === aluId; });
  var empezadas = sesionesEmpezadas_(aluId, null, ctx.empezadas);
  /* De los retos propios, los que le cuentan en esta defensa */
  var propios = {}, ctxP = ctx.empezadas.propios;
  filas.forEach(function (p) {
    idsPropiosSesion_(propiosQueCuentan_(aluId, p.rec_id, json_(p.datos_json, {}), ctxP, hasta)).forEach(function (id) { propios[p.rec_id + ':' + id] = true; });
  });
  var factor = cierre.confirma ? cierre.confirma.factor : ctx.suelo + (1 - ctx.suelo) * cierre.nota_defensa / 10;
  return {
    defensa: cierre.nota_defensa, suelo: ctx.suelo, factor: factor, confirma: cierre.confirma || null,
    criterios: criteriosDefensa_(d, ctx.mapa).map(function (c) {
      var retos = c.retos.filter(function (k) { return !esClavePropia_(k) || propios[k]; });
      if (!retos.length) return { criterio: c.criterio, retos: 0, practica: null, nota: null };
      var practica = practicaPorSesiones_(retos, filas, ctx.costes, empezadas, ctxP, hasta);
      if (practica === null) practica = 0;
      return { criterio: c.criterio, retos: retos.length, practica: practica, nota: redondeo1_(practica * factor) };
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
    var k = calc.confirma;
    /* «confirma»: el detalle dice por qué (oral, escrito, rebaja) y si es provisional (escrito sin validar) */
    var det = k ? { calculo: CALCULO_CONFIRMA, practica: c.practica, retos: c.retos, factor: k.factor, oral: k.oral, escrito: k.escrito,
      escrito_estado: k.escrito_estado, falla_oral: k.falla_oral, falla_escrito: k.falla_escrito, provisional: k.provisional }
      : { practica: c.practica, retos: c.retos, defensa: calc.defensa, suelo: calc.suelo, factor: redondeo3_(calc.factor) };
    var o = { alu_id: aluId, def_id: d.def_id, criterio: c.criterio, nota: c.nota === null ? '' : coma_(c.nota), calculada: 'sí',
      detalle: c.nota === null ? '' : JSON.stringify(det), actualizado: ahora_() };
    if (!previa) { o.sda_id = ''; o.enviada_classroom = 'no'; o.enviada_seneca = 'no'; }
    filas.push(o);
  });
  return filas;
}

/**
 * Calcula y guarda las notas por criterio de los alumnos indicados que tengan la defensa cerrada. Devuelve cuántos.
 * limpiar (y siempre en «confirma»): a quien ya no tiene la defensa cerrada (cita reabierta o cálculo cambiado) se le
 * vacían las notas que tuviera de esta defensa. En las antiguas, sin limpiar, como siempre.
 */
function recalcularNotasDefensa_(d, aluIds, limpiar) {
  limpiar = limpiar === true || d.calculo === CALCULO_CONFIRMA;
  /* Lo que se lee para calcular (PROGRESO, mapa, costes…) va antes del bloqueo; dentro, citas y filas al día y una escritura */
  var ctx = contextoNotas_(d);
  return conBloqueo_(function () {
    var citas = leer_('DEF_CITAS'), filas = leer_('DEF_ALUMNO'), notas = leer_('NOTAS'), nuevas = [], n = 0;
    var escritos = d.calculo === CALCULO_CONFIRMA ? leer_('DEF_ESCRITO') : [];
    aluIds.forEach(function (aluId) {
      var cierre = cierreDefensa_(d, aluId, citas, filas, escritos);
      if (!cierre) {
        if (limpiar) notas.forEach(function (x) {
          if (x.def_id === d.def_id && x.alu_id === aluId && x.nota !== '') nuevas.push({ alu_id: aluId, def_id: d.def_id, criterio: x.criterio, nota: '', detalle: '', actualizado: ahora_() });
        });
        return;
      }
      nuevas = nuevas.concat(filasNotasDefensa_(d, aluId, calculoNotasDefensa_(d, aluId, cierre, ctx, finCitaDefensa_(citas, d.def_id, aluId)), notas));
      n++;
    });
    guardarFilas_('NOTAS', ['alu_id', 'def_id', 'criterio'], nuevas);
    return n;
  });
}

/** Filas de NOTAS de un alumno en una defensa → [{ criterio, texto, retos, practica, nota, provisional }] (solo las que tienen nota). */
function notasGuardadas_(notas, d, aluId, textos) {
  return notas.filter(function (n) { return n.def_id === d.def_id && n.alu_id === aluId && n.nota !== ''; })
    .map(function (n) {
      var x = json_(n.detalle, {});
      return { criterio: n.criterio, texto: textos[n.criterio] || '', retos: Number(x.retos) || 0,
        practica: x.practica == null ? '' : coma_(x.practica), nota: n.nota, provisional: x.provisional === true };
    }).sort(function (a, b) { return a.criterio.localeCompare(b.criterio, 'es', { numeric: true }); });
}

/** ¿Es provisional la nota de una fila de NOTAS de defensa? (cálculo «confirma» con el escrito aún sin validar) */
function notaDefensaProvisional_(n) { return !!n.def_id && json_(n.detalle, {}).provisional === true; }

/**
 * Paso a paso del cálculo «confirma» para enseñar (docente y alumno): { calculo: 'confirma', ausente, oral (texto o ''),
 * falla_oral, escrito (texto), escrito_estado, falla_escrito, rebaja, factor, provisional, resumen }.
 */
function pasosConfirma_(k) {
  var oral = k.oral === null ? '' : coma_(k.oral) + ' de ' + ESTRELLAS_MAX + ' estrellas';
  var escrito = k.escrito_estado === 'validado' ? coma_(k.escrito) + ' sobre 10' : k.escrito_estado === 'pendiente' ? 'sin validar todavía'
    : k.escrito_estado === 'sin_enviar' ? 'no lo enviaste' : 'no te presentaste';
  var partes = k.ausente ? ['No presentado'] : [
    k.oral === null ? 'Sin oral' : 'Oral ' + coma_(k.oral) + '★ ' + (k.falla_oral ? '✗' : '✓'),
    'Escrito ' + (k.escrito_estado === 'validado' ? coma_(k.escrito) + ' ' + (k.falla_escrito ? '✗' : '✓') : k.escrito_estado === 'pendiente' ? 'sin validar' : 'sin enviar ✗')];
  return { calculo: CALCULO_CONFIRMA, ausente: k.ausente, oral: oral, falla_oral: k.falla_oral, escrito: escrito, escrito_estado: k.escrito_estado,
    falla_escrito: k.falla_escrito, rebaja: k.falla, factor: coma_(k.factor), provisional: k.provisional,
    resumen: partes.join(' · ') + (k.falla ? ' → mitad' : k.provisional ? ' → provisional' : ' → confirmada') };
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
  var escritos = d.calculo === CALCULO_CONFIRMA ? leer_('DEF_ESCRITO') : [];
  return {
    defensa: { def_id: d.def_id, nombre: d.titulo, suelo: ctx.suelo, formula: ctx.formula, calculo: d.calculo },
    criterios: crit.map(function (c) { return { criterio: c.criterio, texto: ctx.textos[c.criterio] || '', retos: c.retos.length }; }),
    grupos: d.grupos.map(function (gid) {
      var g = grupos.filter(function (x) { return x.grupo_id === gid; })[0] || {};
      return { grupo_id: gid, nombre: g.nombre || gid, publicado: d.resultados_publicados[gid] || '',
        alumnos: alumnado.filter(function (a) { return a.grupo_id === gid; }).map(function (a) {
          var cierre = cierreDefensa_(d, a.alu_id, citas, filas, escritos);
          var c = citas.filter(function (x) { return x.def_id === d.def_id && x.alu_id === a.alu_id; })[0];
          var conf = cierre && cierre.confirma ? pasosConfirma_(cierre.confirma) : null;
          return { alu_id: a.alu_id, nombre: a.nombre, ficticio: a.ficticio === true, cita: c ? c.estado : '',
            cerrada: !!cierre, estado: cierre ? cierre.estado : '',
            nota_defensa: !cierre ? '' : conf ? conf.resumen : coma_(cierre.nota_defensa),
            factor: !cierre ? '' : conf ? conf.factor : pasosFactor_(cierre.nota_defensa, ctx.suelo).factor, comentario: cierre ? cierre.comentario : '',
            confirma: conf, notas: cierre ? notasGuardadas_(notas, d, a.alu_id, ctx.textos) : [] };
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
 * Nada antes de publicar. [{ def_id, grupo_id, nombre, estado, comentario, pasos: { defensa, suelo, factor… }, criterios }]
 */
function resultadosDefensaAlumno_(yo) {
  var filasYo = yo.docente ? [{ alu_id: 'DOCENTE', grupo_id: yo.grupo_id }] : alumnosActuales_();
  if (!filasYo.length) return [];
  var defs = leer_('DEFENSAS').map(defensaObjeto_).filter(function (d) {
    return filasYo.some(function (f) { return f.grupo_id && d.grupos.indexOf(f.grupo_id) >= 0 && d.resultados_publicados[f.grupo_id]; });
  });
  if (!defs.length) return [];
  var citas = leer_('DEF_CITAS'), filas = leer_('DEF_ALUMNO'), notas = leer_('NOTAS'), formulas = formulas_(), textos = {};
  var escritos = defs.some(function (d) { return d.calculo === CALCULO_CONFIRMA; }) ? leer_('DEF_ESCRITO') : [];
  leer_('CRITERIOS').forEach(function (c) { if (c.codigo && !textos[c.codigo]) textos[c.codigo] = c.texto; });
  var r = [];
  defs.forEach(function (d) {
    var f = filasYo.filter(function (x) { return x.grupo_id && d.grupos.indexOf(x.grupo_id) >= 0 && d.resultados_publicados[x.grupo_id]; })[0];
    var cierre = cierreDefensa_(d, f.alu_id, citas, filas, escritos), lista = cierre ? notasGuardadas_(notas, d, f.alu_id, textos) : [];
    if (!cierre || !lista.length) return;
    if (cierre.confirma) {
      r.push({ def_id: d.def_id, grupo_id: f.grupo_id, nombre: d.titulo, estado: cierre.estado, comentario: cierre.comentario,
        pasos: pasosConfirma_(cierre.confirma), criterios: lista });
      return;
    }
    /* El suelo con el que se calcularon (el de la fórmula de la defensa) */
    var det = json_((notas.filter(function (n) { return n.def_id === d.def_id && n.alu_id === f.alu_id && n.nota !== ''; })[0] || {}).detalle, {});
    var form = formulas.filter(function (x) { return x.formula_id === d.formula_id; })[0];
    var suelo = det.suelo != null ? Number(det.suelo) : form ? form.suelo : 0;
    r.push({ def_id: d.def_id, grupo_id: f.grupo_id, nombre: d.titulo, estado: cierre.estado, comentario: cierre.comentario,
      pasos: pasosFactor_(cierre.nota_defensa, suelo), criterios: lista });
  });
  return r;
}

/** Para el aula del alumno: sus resultados de defensa publicados ([] si aún no hay ninguno publicado). */
function aulaResultadosDefensa() {
  var yo = exigirAlumno_();
  return resultadosDefensaAlumno_(yo);
}
