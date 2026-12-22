/**
 * DefensasDetalle.gs — Detalle de la defensa de un alumno (solo docente, solo lectura).
 *
 *   detalleDefensaAlumno(defId, aluId): todo lo de su defensa en una sola respuesta, para revisarla cuando sea:
 *     - la cita (estado, día y horas) y las notas: práctica, nota de la defensa (con la media de los retos y de las
 *       estrellas que la forman), factor, nota final, comentario y la nota por criterio guardada en NOTAS;
 *     - cada reto: lab, número, versión (gemelo u original), rol y motivo de la propuesta, la puntuación que le puso
 *       el docente (0, 0,5 o 1) y lo que hizo en el lab durante la cita (superado, intentos y lo que escribió);
 *     - cada pregunta oral con sus estrellas (0-5) y el descriptor de la rúbrica;
 *     - el cuestionario escrito: preguntas, respuestas, propuesta y nota validada (la única que cuenta).
 *   Cada hoja se lee una vez (leer_); no escribe nada.
 */

function detalleDefensaAlumno(defId, aluId) {
  exigirDocente_();
  var d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  var f = formulas_().filter(function (x) { return x.formula_id === d.formula_id; })[0];
  var suelo = f ? f.suelo : 0;
  var c = leer_('DEF_CITAS').filter(function (x) { return x.def_id === d.def_id && x.alu_id === a.alu_id; })[0] || null;
  var r = retosDefensaAlumno_(d, a.alu_id), fila = r.fila || {};
  var prop = json_(fila.propuesta, null), propRetos = prop && Array.isArray(prop.retos) ? prop.retos : [];
  var preguntas = json_(fila.preguntas, []).map(String), estrellas = json_(fila.estrellas, []);
  var resultados = json_(fila.resultado_retos, []), lab = json_(fila.resultado_lab, {});
  var estrella = function (i) { var n = Number(estrellas[i]); return estrellas[i] === '' || estrellas[i] == null || isNaN(n) ? null : n; };
  var pregunta = function (i) { var n = estrella(i); return { texto: preguntas[i], estrellas: n, descriptor: n === null ? '' : RUBRICA_ESTRELLAS[n] || '' }; };
  var hora = function (iso) { return iso && msDe_(iso) !== null ? localDe_(iso).fecha + ' ' + localDe_(iso).hora : ''; };
  /* Las estrellas van una por pregunta: las de cada reto seguidas y después las sueltas (como al puntuar) */
  var cuadra = r.retos.reduce(function (s, t) { return s + t.preguntas.length; }, 0) + r.preguntas.length === preguntas.length, k = 0;
  var retos = r.retos.map(function (t, i) {
    var p = propRetos.filter(function (x) { return x.reto === t.reto; })[0] || {}, desde = k, res = numeroComa_(resultados[i]);
    k += t.preguntas.length;
    var l = lab[t.reto] || null;
    return { reto: t.reto, lab: t.lab, lab_titulo: CATALOGO[t.lab].titulo, numero: t.i + 1, titulo: t.titulo, original: versionDefensa_(t.reto).titulo,
      gemelo: t.gemelo, rol: p.rol || '', motivo: p.motivo || '', resultado: res,
      en_lab: l ? { superado: !!l.superado, entregado: !!l.entregado, intentos: Number(l.intentos) || 0, superado_en: hora(l.superado_en),
        respuesta: l.respuesta ? String(l.respuesta) : '' } : null,
      preguntas: cuadra ? t.preguntas.map(function (x, j) { return pregunta(desde + j); }) : [] };
  });
  var sueltas = cuadra ? preguntas.slice(k).map(function (x, j) { return pregunta(k + j); }) : preguntas.map(function (x, j) { return pregunta(j); });
  /* Medias que forman la nota de la defensa */
  var nums = function (l) { return l.map(function (x) { return numeroComa_(x); }).filter(function (x) { return x !== null; }); };
  var media = function (l) { return l.length ? redondeo2_(l.reduce(function (s, x) { return s + x; }, 0) / l.length) : null; };
  var nd = c && c.estado === 'ausente' ? 0 : numeroComa_(fila.nota_defensa);
  /* Escrito */
  var e = leer_('DEF_ESCRITO').filter(function (x) { return x.def_id === d.def_id && x.alu_id === a.alu_id; })[0];
  var escrito = null;
  if (e && e.enviado) { var defs = {}, nom = {}; defs[d.def_id] = d.titulo; nom[a.alu_id] = a.nombre; escrito = vistaEscritoDocente_(e, defs, nom); }
  else if (e) escrito = { sin_enviar: true, n: json_(e.preguntas, []).length };
  /* Nota por criterio guardada (al cerrar la defensa) */
  var textos = {};
  leer_('CRITERIOS').forEach(function (x) { if (x.codigo && !textos[x.codigo]) textos[x.codigo] = x.texto; });
  var grupo = leer_('GRUPOS').filter(function (g) { return g.grupo_id === a.grupo_id; })[0];
  /* Cálculo «confirma»: oral y escrito confirman o rebajan a la mitad (DefensasNotas.gs); null si la cita no está cerrada */
  var cierre = d.calculo === CALCULO_CONFIRMA && c ? cierreDefensa_(d, a.alu_id, [c], [fila.def_id ? fila : {}], e ? [e] : []) : null;
  return {
    defensa: { def_id: d.def_id, nombre: d.titulo, peso_retos: d.peso_retos, peso_preguntas: d.peso_preguntas, suelo: suelo, formula: f ? f.nombre : '',
      calculo: d.calculo },
    confirma: cierre ? pasosConfirma_(cierre.confirma) : null,
    alumno: { alu_id: a.alu_id, nombre: a.nombre, grupo: grupo ? grupo.nombre : a.grupo_id || '', ficticio: a.ficticio === true },
    cita: c ? { estado: c.estado, inicio: hora(c.inicio), fin: c.fin && msDe_(c.fin) !== null ? localDe_(c.fin).hora : '',
      empezada: hora(c.empezada), retos_hechos: hora(c.retos_hechos), de_oficio: c.de_oficio === 'sí' } : null,
    practica: fila.practica || '', nota_defensa: nd === null ? '' : coma_(nd), nota: fila.nota || '', comentario: fila.comentario || '',
    factor: nd === null ? '' : pasosFactor_(nd, suelo).factor,
    media_retos: media(nums(resultados)), media_estrellas: media(nums(estrellas)), estrellas_max: ESTRELLAS_MAX,
    retos: retos, preguntas: sueltas, escrito: escrito,
    criterios: notasGuardadas_(leer_('NOTAS'), d, a.alu_id, textos),
    actualizado: hora(fila.actualizado)
  };
}
