const PRUEBA = `  prueba('84. Retos propios evaluables en la nota de la sesión: a quien ya la había terminado o había entregado su tarea no le cuentan (su nota no cambia) y a los demás sí, como un reto más; pista 2, criterios, Progreso, tareas y defensas', () => {
    const { ctx: h, est: e } = entorno();
    h.doGet({ parameter: {} });
    const reto = (id, extra) => JSON.stringify(Object.assign(JSON.parse(JSON.stringify(h.EJEMPLOS_RETO_PROPIO.python[0])), { id }, extra));
    const [ANA, BEA, CAR, DAN] = ['ana', 'bea', 'carla', 'dani'].map(x => x + '@g.educaand.es');
    e.alumnos['775'] = [ANA, BEA, CAR]; e.alumnos['776'] = [DAN];
    h.anadirGrupo('775', 'TIC I'); h.anadirGrupo('776', 'TIC II');
    const fila = c => h.leer_('ALUMNADO').filter(a => a.correo === c)[0], alu = c => fila(c).alu_id, g1 = fila(ANA).grupo_id, g2 = fila(DAN).grupo_id;
    const f = (hoja, claves, filas) => h.conBloqueo_(() => h.guardarFilas_(hoja, claves, filas));
    const como = (c, fn) => { e.activo = c; try { return fn(); } finally { e.activo = DOCENTE; } };
    const ids = h.CATALOGO.python.ids, ANTES = '2026-12-01T10:00:00.000Z', LUEGO = '2099-01-01T10:00:00.000Z';
    const hechos = (n, fecha) => { const o = {}; ids.slice(0, n).forEach(k => { o[k] = fecha || ANTES; }); return o; };
    f('SDA', ['sda_id'], [{ sda_id: 'S', titulo: 'SdA', criterios: 'C.3' }]);
    f('ACTIVIDADES', ['sda_id', 'act'], [{ sda_id: 'S', act: 'A1', criterios: 'C.1,C.2' }]);
    f('SESIONES', ['ses_id'], [{ ses_id: 'S1', sda_id: 'S', act: 'A1', n: '1', titulo: 'Python', recursos: 'python' }]);
    f('APERTURAS', ['grupo_id', 'ses_id'], [g1, g2].map(g => ({ grupo_id: g, ses_id: 'S1', estado: 'abierta' })));
    /* Antes de aprobar: Ana ha terminado la sesión 1 (8 de 8); Bea lleva 7; Carla, 4 y la tarea entregada; Dani (otro grupo), 4 */
    const nota0 = n => h.notaRetos_({ hechos: hechos(n) }, 'python');
    f('PROGRESO', ['alu_id', 'rec_id'], [[ANA, 8], [BEA, 7], [CAR, 4], [DAN, 4]].map(x => ({ alu_id: alu(x[0]), rec_id: 'python', retos: String(x[1]), nota: nota0(x[1]), datos_json: JSON.stringify({ hechos: hechos(x[1]) }) })));
    f('TAREAS', ['tarea_id'], [{ tarea_id: 'T1', grupo_id: g1, rec_id: 'python', retos: '[0,1]', estado: 'abierta', vencimiento: '2098-12-20T22:59:00.000Z' }]);
    f('HISTORIAL_ENTREGAS', ['alu_id', 'tarea_id', 'estado', 'fecha'], [{ alu_id: alu(CAR), tarea_id: 'T1', estado: 'TURNED_IN', fecha: ANTES, origen: 'classroom', nota: '10', detalle: '{"0":1,"1":1}' }]);
    const guardada = c => { h.olvidarLecturas_(); return h.progresoDe_(alu(c), 'python').nota; };
    const panel = c => { const l = h.progresoGrupo(fila(c).grupo_id).filter(x => x.nombre === fila(c).nombre)[0].recursos.python; return [l.nota, l.propuestos || null]; };
    const enLab = (c, id) => como(c, () => h.aulaRecurso('python', 'retosPropiosPython', [], fila(c).grupo_id).retos.filter(x => x.reto_id === id).map(x => x.nota)[0]);
    const pedir = (c, m, ...a) => como(c, () => h.aulaRecurso('python', m, a, fila(c).grupo_id));
    const aprobar = (id, op) => h.aprobarRetoPropio(id, Object.assign({ grupos: [g1], sesion: 1, evaluable: true, visto: h.aulaRetoPropio(id).resumen.actualizado }, op));
    const notas = () => [ANA, BEA, CAR, DAN].map(guardada);
    igual(notas(), ['S1 10', 'S1 8,8', 'S1 5', 'S1 5']);

    /* Aprobado como evaluable para su grupo: solo cuenta a Bea (7 de 9), y lo guardado se pone al día */
    const id = h.aulaGuardarRetoPropio(reto('py-uno', { titulo: 'Reto uno' })).guardado.reto_id;
    falla(() => pedir(BEA, 'guardarRetoPython', id, 'x'), 'Reto desconocido');
    aprobar(id);
    igual(notas(), ['S1 10', 'S1 7,8', 'S1 5', 'S1 5'], 'al aprobarlo:');
    igual([ANA, BEA, CAR, DAN].map(c => enLab(c, id)), ['practica', 'cuenta', 'practica', undefined]);
    igual([ANA, BEA, CAR].map(panel), [['S1 10', null], ['S1 7,8', { hechos: 0, total: 1 }], ['S1 5', null]], 'Progreso:');
    falla(() => pedir(DAN, 'guardarRetoPython', id, 'x'), 'Reto desconocido');
    /* Ana y Carla lo resuelven (y Ana abre su pista 2): se guarda, pero su nota no se mueve. Bea, sí: 8 de 9 */
    pedir(ANA, 'usarPistaPython', id, 2);
    [ANA, CAR, BEA].forEach(c => pedir(c, 'guardarRetoPython', id, 'print(1)'));
    igual(notas(), ['S1 10', 'S1 8,9', 'S1 5', 'S1 5'], 'al resolverlo:');
    const datos = c => JSON.parse(h.progresoDe_(alu(c), 'python').datos_json);
    igual([!!datos(ANA).hechos[id], datos(ANA).pistas || null, (datos(BEA).codigos || {})[id] || null, h.progresoDe_(alu(BEA), 'python').retos], [true, null, null, '7'], 'hecho con fecha; sin código ni pista, y no es uno de los 26:');
    if (!como(BEA, () => h.aulaRecurso('python', 'retosPropiosPython', [], g1).retos[0].hecho)) throw new Error('el lab no recibe que está hecho');
    /* Terminar la sesión después de aprobado no lo quita: 9 de 9 */
    f('PROGRESO', ['alu_id', 'rec_id'], [{ alu_id: alu(BEA), rec_id: 'python', datos_json: JSON.stringify({ hechos: Object.assign(hechos(7), { [ids[7]]: LUEGO, [id]: LUEGO }) }) }]);
    igual(panel(BEA), ['S1 10', { hechos: 1, total: 1 }]);

    /* Añadir otro grupo: en él cuenta desde ese día; en el primero, nada cambia. La pista 2 de Dani resta como en los demás */
    const desde = () => { h.olvidarLecturas_(); return JSON.parse(h.leer_('RETOS_PROPIOS').filter(x => x.reto_id === id)[0].cuenta_desde); }, d1 = desde()[g1];
    f('RETOS_PROPIOS', ['reto_id'], [{ reto_id: id, cuenta_desde: JSON.stringify({ [g1]: '2026-12-02T10:00:00.000Z' }) }]);
    aprobar(id, { grupos: [g1, g2] });
    igual([!!Date.parse(d1), desde()[g1], desde()[g2] > '2026-12-02T10:00:00.000Z'], [true, '2026-12-02T10:00:00.000Z', true]);
    igual([ANA, BEA, CAR, DAN].map(c => panel(c)[0]), ['S1 10', 'S1 10', 'S1 5', 'S1 4,4']);
    pedir(DAN, 'usarPistaPython', id, 2); pedir(DAN, 'guardarRetoPython', id, 'print(1)');
    igual([guardada(DAN), datos(DAN).pistas[id].pen], ['S1 5,3', true], '4,75 de 9:');

    /* Uno aprobado sin ser evaluable no cuenta; marcado evaluable después, cuenta desde ese día: a Bea, que ya terminó, no */
    f('PROGRESO', ['alu_id', 'rec_id'], [{ alu_id: alu(BEA), rec_id: 'python', datos_json: JSON.stringify({ hechos: Object.assign(hechos(8), { [id]: '2026-12-03T10:00:00.000Z' }) }) }]);
    const id2 = h.aulaGuardarRetoPropio(reto('py-dos', { titulo: 'Reto dos' })).guardado.reto_id;
    aprobar(id2, { grupos: [g1, g2], evaluable: false });
    igual([[BEA, DAN].map(c => enLab(c, id2)), [BEA, DAN].map(c => panel(c)[0])], [['no', 'no'], ['S1 10', 'S1 5,3']]);
    aprobar(id2, { grupos: [g1, g2] });
    igual([[ANA, BEA, CAR, DAN].map(c => enLab(c, id2)), [ANA, BEA, CAR, DAN].map(c => panel(c)[0])], [['practica', 'practica', 'practica', 'cuenta'], ['S1 10', 'S1 10', 'S1 5', 'S1 4,8']], 'evaluable más tarde:');
    igual(h.retirarRetoPropio(id2).estado, 'práctica');
    igual(guardada(DAN), 'S1 5,3', 'retirado, deja de contar:');

    /* Criterios: en la misma pantalla que los demás retos; heredados y, a mano, los que elija */
    let R = h.retosCriteriosTareas('python');
    igual([R.retos.length, R.retos[26]], [27, { reto: id, n: 0, titulo: 'Reto uno', propio: true, sesion: 1, criterios: ['C.1', 'C.2'], auto: true }]);
    const crit = (c, k) => { h.olvidarLecturas_(); return h.notasCriteriosAlumno_(alu(c)).criterios.filter(x => x.criterio === k).map(x => x.aportaciones.map(a => [a.nombre, a.nota]))[0]; };
    igual([crit(ANA, 'C.1'), crit(DAN, 'C.1')], [[['Python básico · sesión 1 · sus 8 retos', 10]], [['Python básico · sesión 1 · sus 8 retos y el reto propuesto «Reto uno»', 5.3]]]);
    igual(h.guardarRetosCriteriosTareas({ rec_id: 'python', reto: id, criterios: ['C.3'] }), { rec_id: 'python', reto: id, criterios: ['C.3'], auto: false });
    igual([crit(DAN, 'C.1'), crit(DAN, 'C.3'), crit(ANA, 'C.3') || []], [[['Python básico · sesión 1 · sus 8 retos', 5]], [['Python básico · sesión 1 · el reto propuesto «Reto uno»', 7.5]], []]);
    falla(() => h.guardarRetosCriteriosTareas({ rec_id: 'python', reto: id2, criterios: ['C.3'] }), 'Reto no válido');
    falla(() => h.guardarRetosCriteriosTareas({ rec_id: 'linux', reto: id, criterios: [] }), 'Reto no válido');

    /* Tareas de Classroom: los retos del lab como siempre; el propuesto solo se avisa y lo entregado no cambia */
    const T = h.tareasPanel(g1, 'python');
    igual([T.retos.length, T.propuestos], [26, [{ titulo: 'Reto uno', sesion: 1 }]]);
    falla(() => h.crearTareaClassroom({ grupo_id: g1, rec_id: 'python', retos: [id], vencimiento: '2098-12-20T23:59' }), 'Reto no válido');
    h.recalcularNotasTareas_([alu(CAR)]);
    igual(h.leer_('NOTAS').filter(x => x.alu_id === alu(CAR) && x.tarea_id === 'T1').map(x => [x.criterio, x.nota]), [['C.1', '10'], ['C.2', '10']]);

    /* Defensas: el propuesto cuenta si ya contaba el día de la cita; después, esa defensa no cambia ni gana un 0 */
    const def = (c, fin) => { h.olvidarLecturas_(); const ctx = { mapa: h.mapaRetosCriteriosFinal_(), costes: h.costesPistas_(), progreso: h.leer_('PROGRESO'), empezadas: h.baseEmpezadas_(), suelo: 0 };
      return h.calculoNotasDefensa_({ retos_lab: { python: [] }, grupos: [g1, g2] }, alu(c), { confirma: { factor: 1 }, nota_defensa: null }, ctx, fin).criterios.map(x => [x.criterio, x.nota]); };
    igual([def(DAN, ANTES), def(DAN, LUEGO), def(ANA, LUEGO)], [[['C.1', 5], ['C.2', 5], ['C.3', null]], [['C.1', 5], ['C.2', 5], ['C.3', 7.5]], [['C.1', 10], ['C.2', 10], ['C.3', null]]]);
    f('DEF_CITAS', ['def_id', 'alu_id'], [{ def_id: 'D1', alu_id: alu(DAN), fin: ANTES, estado: 'hecha' }]);
    igual(['D1', 'D2'].map(x => { h.olvidarLecturas_(); return h.practicaDefensa_({ def_id: x, retos_lab: { python: [] } }, alu(DAN)); }), [5, 5.3]);

    /* Cada hoja, una vez por petición (PROGRESO, en dos tramos); el autor que cambia un reto retirado guarda otro reto */
    h.olvidarLecturas_(); e.cache = {}; e.lecturas = {};
    h.progresoGrupo(g2);
    ['RETOS_PROPIOS', 'ALUMNADO', 'GRUPOS', 'TAREAS', 'HISTORIAL_ENTREGAS'].forEach(x => { if (e.lecturas[x] !== 1) throw new Error(x + ' leída ' + e.lecturas[x] + ' veces'); });
    igual(e.lecturas.PROGRESO, 2);
    if (h.aulaGuardarRetoPropio(reto('py-dos', { titulo: 'Otro' })).guardado.reto_id === id2) throw new Error('lo hecho en el retirado valdría en el nuevo');
    /* Retirar el que contaba: todos como antes de aprobarlo */
    h.retirarRetoPropio(id);
    igual(notas(), ['S1 10', 'S1 10', 'S1 5', 'S1 5']);
    igual(h.retosCriteriosTareas('python').retos.length, 26);
    igual(e.sinBloqueo, []);
  });
`;
const A = `  prueba('77. Labs propios: validar por tipo`;
module.exports = [['aula-interactiva/herramientas/probar.js', [[A, PRUEBA + A]]]];
