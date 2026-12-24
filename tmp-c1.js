const S = 'aula-interactiva/src/';
module.exports = [
[S + 'RetosPropios.gs', [
  [` * contarlos en la nota es otra tarea.\n`, ` * los evaluables cuentan en la nota de su sesión (propiosQueCuentan_, al final).\n`],
  [` * Ninguno cuenta aún en la nota (otra tarea del hito). El JSON`, ` * En la nota cuentan los evaluables, salvo a quien ya había terminado o entregado (propiosQueCuentan_). El JSON`],
  [`    var o = Object.assign({}, claves, { reto_id: f ? f.reto_id : 'RP-' + aleatorio_(8), rol`,
   `    /* Si estuvo aprobado (cuenta_desde no está vacía) y se cambia, es otro reto: lo que otros hicieron en el anterior no vale en este */
    var o = Object.assign({}, claves, { reto_id: f && !f.cuenta_desde ? f.reto_id : 'RP-' + aleatorio_(8), cuenta_desde: '', rol`],
  [` * «actualizado» del reto que se ha revisado; si el autor lo ha sustituido desde entonces, no se aprueba sin verlo.\n`,
   ` * «actualizado» del reto que se ha revisado; si el autor lo ha sustituido desde entonces, no se aprueba sin verlo.
 * cuenta_desde: desde cuándo cuenta en la nota de cada grupo; se conserva mientras siga evaluable en la misma sesión.\n`],
  [`  return conBloqueo_(function () {
    var q = buscarFila_('RETOS_PROPIOS', ['reto_id'], { reto_id: id });`, `  var r = conBloqueo_(function () {
    var q = buscarFila_('RETOS_PROPIOS', ['reto_id'], { reto_id: id });`],
  [`    var ahora = ahora_();
    var o = { reto_id: id, estado: ESTADO_RP_APROBADO,`,
   `    var ahora = ahora_(), antes = String(q.sesion) === String(n) ? fechasCuenta_(q) : {}, desde = {};
    if (op.evaluable === true) grupos.forEach(function (g) { desde[g] = antes[g] || ahora; });
    var o = { reto_id: id, cuenta_desde: JSON.stringify(desde), estado: ESTADO_RP_APROBADO,`],
  [`evaluable: o.evaluable === 'sí', aprobado: o.aprobado };
  });`, `evaluable: o.evaluable === 'sí', aprobado: o.aprobado };
  });
  if (r.evaluable || f.evaluable === 'sí') recalcularNotasPropios_(f.lab);
  return r;`],
  [`  var id = idSeguro_(retoId);
  return conBloqueo_(function () {
    var f = buscarFila_('RETOS_PROPIOS', ['reto_id'], { reto_id: id });
    if (!f) throw new Error('Ese reto ya no existe.');`, `  var id = idSeguro_(retoId), contaba = '';
  var r = conBloqueo_(function () {
    var f = buscarFila_('RETOS_PROPIOS', ['reto_id'], { reto_id: id });
    if (!f) throw new Error('Ese reto ya no existe.');
    if (f.evaluable === 'sí') contaba = f.lab;`],
  [`sesion: '', evaluable: 'no', aprobado: '', actualizado: ahora_() });
    }
    return { reto_id: id, estado: ESTADO_RP_PRACTICA };
  });`, `sesion: '', evaluable: 'no', aprobado: '', cuenta_desde: '{}', actualizado: ahora_() });
    }
    return { reto_id: id, estado: ESTADO_RP_PRACTICA };
  });
  if (contaba) recalcularNotasPropios_(contaba);
  return r;`],
  [`/** Los retos propios del lab con su JSON saneado: [{ reto_id, tipo, sesion, propuesto, reto }]. */
function retosPropiosLab_(yo, rec, probar) {`,
   `/**
 * Los retos propios del lab con su JSON saneado: [{ reto_id, tipo, sesion, propuesto, reto, nota, hecho }]. d: su
 * PROGRESO.datos_json. nota: 'cuenta' | 'practica' (evaluable, pero ya había terminado o entregado) | 'no'; hecho: fecha o ''.
 */
function retosPropiosLab_(yo, rec, probar, d) {`],
  [`  var lista = [];
  salen.forEach(`, `  var lista = [], hechos = d && d.hechos && !Array.isArray(d.hechos) ? d.hechos : {};
  var p = propiosQueCuentan_(yo.alu_id, rec, d), cuentan = idsPropiosSesion_(p);
  salen.forEach(`],
  [`propuesto: propuestoPorRP_(s.fila, s.mio, yo), reto: v.reto });`, `propuesto: propuestoPorRP_(s.fila, s.mio, yo), reto: v.reto,
      nota: s.tipo !== 'sesion' ? 'no' : cuentan.indexOf(s.fila.reto_id) >= 0 ? 'cuenta' : p.practica[s.fila.reto_id] ? 'practica' : 'no',
      hecho: s.tipo === 'sesion' ? String(hechos[s.fila.reto_id] || '') : '' });`]
], require('fs').readFileSync('tmp-propios.txt', 'utf8').replace(/\r\n/g, '\n')],
[S + 'Hojas.gs', [
  [`   * del lab (no ses_id); aprobado: fecha ISO en que se aprobó.
   * json va al final para que leer_ lea el resto de columnas de una vez.\n`, `   * del lab (no ses_id); aprobado: fecha ISO en que se aprobó. cuenta_desde: JSON { grupo_id: ISO }, desde cuándo cuenta en
   * la nota de cada grupo si es evaluable ({} = no cuenta; vacía = nunca aprobado, o aprobado antes de tener la columna).\n`],
  [`'aprobado', 'creado', 'actualizado', 'json'],`, `'aprobado', 'creado', 'actualizado', 'json', 'cuenta_desde'],`]
]],
[S + 'Pistas.gs', [
  [` * Devuelve [nota de la sesión 1, de la 2, …] (un decimal).\n */
function notasSesionesDatos_(d, rec, c) {`, ` * Devuelve [nota de la sesión 1, de la 2, …] (un decimal). propios (propiosQueCuentan_, RetosPropios.gs): los retos propios
 * evaluables que le cuentan a ese alumno, uno más en su sesión.\n */
function notasSesionesDatos_(d, rec, c, propios) {`],
  [`  return tramosSesiones_(rec).map(function (t) {
    var puntos = 0;
    for (var i = t.de; i < t.a; i++) puntos += valorRetoDatos_(d, rec, claves[i], c);
    return Math.round(puntos / (t.a - t.de) * 100) / 10;
  });`, `  return tramosSesiones_(rec).map(function (t, s) {
    var ks = claves.slice(t.de, t.a).concat(idsPropiosSesion_(propios, s));
    var puntos = ks.reduce(function (x, k) { return x + valorRetoDatos_(d, rec, k, c); }, 0);
    return Math.round(puntos / ks.length * 100) / 10;
  });`],
  [`function notaRetos_(d, rec, c) {
  var n = notasSesionesDatos_(d, rec, c);`, `function notaRetos_(d, rec, c, propios) {
  var n = notasSesionesDatos_(d, rec, c, propios);`],
  [`    for (var i = t.de; i < t.a; i++) if (superado_(d || {}, cfg, claves[i])) { ultima = s; return; }`,
   `    if (claves.slice(t.de, t.a).concat(idsPropiosSesion_(propios, s)).some(function (k) { return superado_(d || {}, cfg, k); })) ultima = s;`],
  [` * cada una con su nota. Un lab sin retos usa PROGRESO.nota. 0 si no hay nada.\n */
function notaLabAlumno_(aluId, rec) {`, ` * cada una con su nota. Un lab sin retos usa PROGRESO.nota. 0 si no hay nada. hasta: ver propiosQueCuentan_.\n */
function notaLabAlumno_(aluId, rec, hasta) {`],
  [`  var notas = notasSesionesDatos_(json_(p.datos_json, {}) || {}, rec), emp`, `  var d = json_(p.datos_json, {}) || {};
  var notas = notasSesionesDatos_(d, rec, null, propiosQueCuentan_(aluId, rec, d, null, hasta)), emp`],
  [`  var n = conBloqueo_(function () {
    PropertiesService`, `  var ctx = contextoPropios_();
  var n = conBloqueo_(function () {
    PropertiesService`],
  [`return recalcularNotas_(c);`, `return recalcularNotas_(c, ctx);`],
  [`/** Vuelve a calcular la nota de cada alumno en los labs con pistas (dentro del bloqueo). */
function recalcularNotas_(c) {
  var labs = labsConPistas_(), n = 0;`, `/**
 * Vuelve a calcular la nota de cada alumno en los labs con pistas, o solo en \`rec\` (dentro del bloqueo; ctx =
 * contextoPropios_() calculado antes). Guarda en lote las que cambian y devuelve cuántas.
 */
function recalcularNotas_(c, ctx, rec) {
  var labs = rec ? [rec] : labsConPistas_(), filas = [];`],
  [`notaRetos_(d, p.rec_id, c);
    if (nota !== p.nota) { guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: p.alu_id, rec_id: p.rec_id, nota: nota }); n++; }
  });
  return n;`, `notaRetos_(d, p.rec_id, c, propiosQueCuentan_(p.alu_id, p.rec_id, d, ctx));
    if (nota !== p.nota) filas.push({ alu_id: p.alu_id, rec_id: p.rec_id, nota: nota });
  });
  guardarFilas_('PROGRESO', ['alu_id', 'rec_id'], filas);
  return filas.length;`]
]],
[S + 'Recursos.gs', [
  [`retosPropiosLab_(yo, rec, args[0]) };`, `retosPropiosLab_(yo, rec, args[0], datos) };`],
  [`rechazados = [];
  return conBloqueo_(function () {
    var q`, `rechazados = [];
  /* Retos propios (RetosPropios.gs), antes del bloqueo: qué evaluables hay y si «RP-…» es de los aprobados que le salen */
  var ctxPropios = LAB_RETOS_PROPIOS[rec] ? contextoPropios_() : null, idPropio = '';
  if ((accion === 'retoPython' || accion === 'pista') && RE_RETO_PROPIO_ID.test(String(args[0]))) {
    if (filasRetosPropiosLab_(yo, rec).some(function (s) { return s.tipo === 'sesion' && s.fila.reto_id === String(args[0]); })) idPropio = String(args[0]);
  }
  return conBloqueo_(function () {
    var q`],
  [`if (cfg.ids.indexOf(id) < 0) throw`, `if (cfg.ids.indexOf(id) < 0 && id !== idPropio) throw`],
  [`      d.codigos[id] = String(`, `      /* El código de un reto propio va solo en la copia del navegador (local_json) */
      if (!idPropio) d.codigos[id] = String(`],
  [`      var pid = claveReto_(rec, args[0]), n`, `      var pid = idPropio || claveReto_(rec, args[0]), n`],
  [`      if (bloq.hasOwnProperty(pid)) throw new Error(MENSAJE_RETO_BLOQUEADO);
`, `      if (bloq.hasOwnProperty(pid)) throw new Error(MENSAJE_RETO_BLOQUEADO);
      /* En un reto propio que no le cuenta, las pistas no restan: no se anotan */
      if (idPropio && idsPropiosSesion_(propiosQueCuentan_(yo.alu_id, rec, d, ctxPropios)).indexOf(idPropio) < 0) return true;
`],
  [`nota: cfg.retos ? notaRetos_(d, rec) : '',`, `nota: cfg.retos ? notaRetos_(d, rec, null, ctxPropios ? propiosQueCuentan_(yo.alu_id, rec, d, ctxPropios) : null) : '',`]
]],
[S + 'RetosCriterios.gs', [
  [` * Cada reto pesa lo mismo, venga del lab que venga.`, ` * Los retos propios evaluables (RetosPropios.gs) son retos como los demás, con la clave «lab:RP-…»: están en el mapa, pero a
 * cada alumno solo le cuentan los de propiosQueCuentan_.
 * Cada reto pesa lo mismo, venga del lab que venga.`],
  [`manual: {}, criterios: [] }; });
  });`, `manual: {}, criterios: [] }; });
    evaluablesLab_(rec).forEach(function (x) { mapa[rec + ':' + x.reto_id] = { auto: (auto[rec] || []).slice(), manual: {}, criterios: [], grupos: Object.keys(x.desde) }; });
  });`],
  [`clave = clavesRetos_(rec)[Number(p[1])];`, `clave = esClavePropia_(reto) ? p[1] : clavesRetos_(rec)[Number(p[1])];`],
  [` * no cambia lo que vale cada una de las anteriores. null si ninguna sesión empezada tiene retos de la lista.\n */
function practicaPorSesiones_(retos, filas, costes, empezadas) {`, ` * no cambia lo que vale cada una de las anteriores. null si ninguna sesión empezada tiene retos de la lista.
 * filas: las de PROGRESO de un solo alumno. ctxPropios (contextoPropios_, para el bloqueo) y hasta: ver propiosQueCuentan_.\n */
function practicaPorSesiones_(retos, filas, costes, empezadas, ctxPropios, hasta) {`],
  [`    if (!filas.some(function (p) { return p.rec_id === rec && filaCuenta_(p); })) return;
    sesionesDeLab_(rec).forEach(function (ses, s) {
      var ks = ses.filter(`, `    var fila = filas.filter(function (p) { return p.rec_id === rec && filaCuenta_(p); })[0];
    if (!fila) return;
    var propios = propiosQueCuentan_(fila.alu_id, rec, json_(fila.datos_json, {}), ctxPropios, hasta);
    sesionesDeLab_(rec).forEach(function (ses, s) {
      var ks = ses.concat(idsPropiosSesion_(propios, s).map(function (id) { return rec + ':' + id; })).filter(`]
]],
[S + 'Tareas.gs', [
  [` * con sus excepciones; mapaRetosCriterios_). { reto`, ` * con sus excepciones; mapaRetosCriterios_). Además, los retos propios evaluables del lab, por su reto_id. { reto`],
  [`  for (var i = 0; i < n; i++) {
    var aMano = m.hasOwnProperty(String(i)), auto = mapa[recId + ':' + i];
    r[i] = { criterios: aMano ? m[String(i)].slice() : (auto ? auto.criterios.slice() : []), auto: !aMano };
  }
  return r;`, `  var poner = function (i) {
    var aMano = m.hasOwnProperty(String(i)), auto = mapa[recId + ':' + i];
    r[i] = { criterios: aMano ? m[String(i)].slice() : (auto ? auto.criterios.slice() : []), auto: !aMano };
  };
  for (var i = 0; i < n; i++) poner(i);
  evaluablesLab_(recId).forEach(function (x) { poner(x.reto_id); });
  return r;`],
  [`criterios: m[i].criterios, auto: m[i].auto });
  return { labs`, `criterios: m[i].criterios, auto: m[i].auto });
  /* Los retos propios evaluables, detrás: su «reto» es el reto_id */
  evaluablesLab_(rec).forEach(function (x) {
    retos.push({ reto: x.reto_id, n: 0, titulo: x.titulo, propio: true, sesion: x.sesion + 1, criterios: m[x.reto_id].criterios, auto: m[x.reto_id].auto });
  });
  return { labs`],
  [`reto (índice desde 0), criterios: [códigos] } o`, `reto (índice desde 0, o el reto_id de un reto propio evaluable), criterios: [códigos] } o`],
  [`  if (!/^\\d+$/.test(t) || Number(t) >= labDe_(rec).retos) throw new Error('Reto no válido.');
  var reto = String(Number(t)), validos`, `  var propio = evaluablesLab_(rec).some(function (x) { return x.reto_id === t; });
  if (!propio && (!/^\\d+$/.test(t) || Number(t) >= labDe_(rec).retos)) throw new Error('Reto no válido.');
  var reto = propio ? t : String(Number(t)), validos`],
  [`siguen al mapa nuevo (NotasCriterio.gs) */
  recalcularNotasTareas_(`, `siguen al mapa nuevo (NotasCriterio.gs); los retos propios no van en tareas */
  if (!propio) recalcularNotasTareas_(`],
  [`reto: Number(reto), criterios: f.criterios`, `reto: propio ? reto : Number(reto), criterios: f.criterios`]
]],
[S + 'NotasCriterio.gs', [
  [`  var porAlu = {}, porGrupo = {};`, `  var porAlu = {}, porGrupo = {}, propios = contextoPropios_();`],
  [`(m[p.rec_id] = m[p.rec_id] || {})[s] = true; return; }
      });`, `(m[p.rec_id] = m[p.rec_id] || {})[s] = true; return; }
      });
      /* También la empieza un reto propio evaluable que le cuenta (RetosPropios.gs) */
      propiosQueCuentan_(alu, p.rec_id, d, propios).porSesion.forEach(function (l, s) {
        if (l.some(function (x) { return superado_(d, cfg, x.reto_id); })) (m[p.rec_id] = m[p.rec_id] || {})[s] = true;
      });`],
  [`deAlu: deAlu, deGrupo: deGrupo };`, `deAlu: deAlu, deGrupo: deGrupo, propios: propios };`],
  [`unReto = cfg.propio ? 'pregunta' : 'reto';
    sesionesDeLab_(rec).forEach(function (retos, s) {`, `unReto = cfg.propio ? 'pregunta' : 'reto';
    /* Los retos propios evaluables que le cuentan son retos más de su sesión (RetosPropios.gs) */
    var propios = propiosQueCuentan_(aluId, rec, json_(fila.datos_json, {})).porSesion;
    sesionesDeLab_(rec).forEach(function (delLab, s) {
      var tituloDe = {}, retos = delLab.concat((propios[s] || []).map(function (x) { tituloDe[rec + ':' + x.reto_id] = x.titulo; return rec + ':' + x.reto_id; }));`],
  [`        var nums = ks.map(function (k) { return Number(k.split(':')[1]) + 1; });
        var nombre = tituloRecurso_(rec) + (varias ? ' · sesión ' + (s + 1) : '') + ' · ' + (ks.length === retos.length && ks.length > 1
          ? 'sus ' + ks.length + ' ' + unReto + 's'
          : nums.length === 1`, `        var nums = ks.filter(function (k) { return !tituloDe[k]; }).map(function (k) { return Number(k.split(':')[1]) + 1; });
        var suyos = ks.filter(function (k) { return tituloDe[k]; }).map(function (k) { return '«' + tituloDe[k] + '»'; });
        var nombre = tituloRecurso_(rec) + (varias ? ' · sesión ' + (s + 1) : '') + ' · ' + (!nums.length ? '' : nums.length === delLab.length && nums.length > 1
          ? 'sus ' + nums.length + ' ' + unReto + 's'
          : nums.length === 1`],
  [`' y ' + nums[nums.length - 1]);
        anadir`, `' y ' + nums[nums.length - 1]) +
          (suyos.length ? (nums.length ? ' y ' : '') + (suyos.length > 1 ? 'los retos propuestos ' : 'el reto propuesto ') + suyos.join(', ') : '');
        anadir`]
]],
[S + 'Sesiones.gs', [
  [`      fila.recursos[p.rec_id] = { retos`, `      var propios = propiosQueCuentan_(a.alu_id, p.rec_id, d), ids = idsPropiosSesion_(propios);
      fila.recursos[p.rec_id] = { retos`],
  [`notaRetos_(d, p.rec_id, costes) : (p.nota || ''),`, `notaRetos_(d, p.rec_id, costes, propios) : (p.nota || ''),`],
  [`      if (esIdLabPropio_(p.rec_id)) fila.recursos[p.rec_id].hecho`, `      /* Retos propios evaluables que le cuentan (RetosPropios.gs) */
      if (ids.length) fila.recursos[p.rec_id].propuestos = { hechos: ids.filter(function (id) { return superado_(d, CATALOGO[p.rec_id], id); }).length, total: ids.length };
      if (esIdLabPropio_(p.rec_id)) fila.recursos[p.rec_id].hecho`]
]],
[S + 'Defensas.gs', [
  [`  var labs = Object.keys(d.retos_lab);
  var suma = labs.reduce(function (s, lab) { return s + notaLabAlumno_(aluId, lab); }, 0);`,
   `  var labs = Object.keys(d.retos_lab), hasta = '';
  /* Los retos propios que empezaron a contar después de su cita no cambian la práctica de esta defensa */
  if (Object.keys(contextoPropios_().labs).length) hasta = finCitaDefensa_(leer_('DEF_CITAS'), d.def_id, aluId);
  var suma = labs.reduce(function (s, lab) { return s + notaLabAlumno_(aluId, lab, hasta); }, 0);`]
]],
[S + 'DefensasNotas.gs', [
  [`una sesión nueva no cambia lo que vale cada una de las anteriores)\n`, `una sesión nueva no cambia lo que vale cada una de las anteriores).
 *                           Los retos propios evaluables cuentan si ya contaban cuando fue su cita (propiosQueCuentan_)\n`],
  [`/** Criterios de la defensa con sus retos ligados`, `/** Fin de la cita de un alumno en una defensa (ISO) o ''. */
function finCitaDefensa_(citas, defId, aluId) {
  return (citas.filter(function (x) { return x.def_id === defId && x.alu_id === aluId; })[0] || {}).fin || '';
}

/** Criterios de la defensa con sus retos ligados`],
  [`return labs.indexOf(k.split(':')[0]) >= 0; });
  var cods`, `
    /* Un reto propio, solo si cuenta en algún grupo de la defensa */
    return labs.indexOf(k.split(':')[0]) >= 0 && (!mapa[k].grupos || mapa[k].grupos.some(function (g) { return d.grupos.indexOf(g) >= 0; }));
  });
  var cods`],
  [` * (nota null = sin retos). En «confirma»`, ` * (nota null = sin retos). hasta: el fin de su cita (finCitaDefensa_). En «confirma»`],
  [`function calculoNotasDefensa_(d, aluId, cierre, ctx) {`, `function calculoNotasDefensa_(d, aluId, cierre, ctx, hasta) {`],
  [`  var factor = cierre.confirma ?`, `  /* De los retos propios, los que le cuentan en esta defensa */
  var propios = {}, ctxP = ctx.empezadas.propios;
  filas.forEach(function (p) {
    idsPropiosSesion_(propiosQueCuentan_(aluId, p.rec_id, json_(p.datos_json, {}), ctxP, hasta)).forEach(function (id) { propios[p.rec_id + ':' + id] = true; });
  });
  var factor = cierre.confirma ?`],
  [`      if (!c.retos.length) return { criterio: c.criterio, retos: 0, practica: null, nota: null };
      var practica = practicaPorSesiones_(c.retos, filas, ctx.costes, empezadas);`, `      var retos = c.retos.filter(function (k) { return !esClavePropia_(k) || propios[k]; });
      if (!retos.length) return { criterio: c.criterio, retos: 0, practica: null, nota: null };
      var practica = practicaPorSesiones_(retos, filas, ctx.costes, empezadas, ctxP, hasta);`],
  [`return { criterio: c.criterio, retos: c.retos.length, practica: practica, nota: redondeo1_`, `return { criterio: c.criterio, retos: retos.length, practica: practica, nota: redondeo1_`],
  [`calculoNotasDefensa_(d, aluId, cierre, ctx), notas));`, `calculoNotasDefensa_(d, aluId, cierre, ctx, finCitaDefensa_(citas, d.def_id, aluId)), notas));`]
]],
[S + 'TareasClassroom.gs', [
  [` * Un lab puede tener varias tareas en un grupo, pero un reto solo puede estar en una de ellas.\n`, ` * Un lab puede tener varias tareas en un grupo, pero un reto solo puede estar en una de ellas.
 * Los retos propios (RetosPropios.gs) no entran en las tareas: los evaluables cuentan en la nota de su sesión del lab.\n`],
  [` *   tareas (del grupo) }. «ocupado»`, ` *   tareas (del grupo), propuestos: [{ titulo, sesion }] (retos propios evaluables del grupo en el lab, solo para avisar) }. «ocupado»`],
  [`  r.tareas = tareasDeGrupo_(g.grupo_id);\n`, `  r.tareas = tareasDeGrupo_(g.grupo_id);
  r.propuestos = evaluablesLab_(rec).filter(function (x) { return x.desde.hasOwnProperty(g.grupo_id); })
    .map(function (x) { return { titulo: x.titulo, sesion: x.sesion + 1 }; });\n`]
]],
[S + 'Interfaz.html', [
  [`r.n + '. ' + r.titulo }), estado`, `r.propio ? '🧩 ' + r.titulo + ' (reto propuesto, sesión ' + r.sesion + ')' : r.n + '. ' + r.titulo }), estado`],
  [`texto: 'De momento «Evaluable» solo queda anotado: los retos propios aún no cambian ninguna nota.' }`,
   `texto: 'Si es evaluable, cuenta como un reto más en la nota de esa sesión (con la pista 2 vale menos, como los demás). A quien ya haya terminado la sesión o entregado su tarea le sale como práctica y su nota no cambia. Evalúa los criterios del lab; se cambian en «SdA y sesiones», con los de los demás retos.' }`]
]]
];
