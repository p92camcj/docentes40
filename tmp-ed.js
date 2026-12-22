const fs = require('fs'); const R = __dirname + '/aula-interactiva/';
const PLAN = [];
function ed(f, pares) {
  let t = fs.readFileSync(R + f, 'utf8'); const crlf = t.includes('\r\n'); if (crlf) t = t.replace(/\r\n/g, '\n');
  for (const [a, b] of pares) { if (t.split(a).length !== 2) throw new Error(f + ' ×' + (t.split(a).length - 1) + ': ' + a.slice(0, 90)); t = t.replace(a, () => b); }
  PLAN.push([R + f, t, crlf]);
}
ed('src/LabsPropios.gs', [
["  preguntas: 50, pregunta: 1000, opciones: 6, opcion: 300, explicacion: 500\n};",
`  preguntas: 50, pregunta: 1000, opciones: 6, opcion: 300, explicacion: 500,
  /* Tarea escrita: preguntas, caracteres de cada una y palabras mínimas entre todas (para que quepan las respuestas) */
  preguntas_escrita: 10, pregunta_escrita: 500, palabras_escrita: 3000
};
/* Respuestas de una tarea escrita: caracteres de cada una y del JSON entero (PROGRESO.datos_json, una celda) */
var MAX_RESPUESTA_ESCRITA = 10000, MAX_ESCRITA_JSON = 45000;`],
["prefijo: 'lab-propio-' + f.id + '-', retos", "archivo: 'LabPropio', prefijo: 'lab-propio-' + f.id + '-', retos"],
[" *   escrita: { enunciado, min_palabras? (0 = sin mínimo) }", " *   escrita: { enunciado, preguntas?: [textos] (una respuesta por pregunta; sin preguntas, una sola respuesta al enunciado),\n *              min_palabras? (en cada respuesta; 0 = sin mínimo) }"],
["['enunciado', 'min_palabras'], 'config'", "['enunciado', 'preguntas', 'min_palabras'], 'config'"],
["    r.min_palabras = c.min_palabras == null", "    r.preguntas = listaRP_(c.preguntas, 'preguntas', 0, L.preguntas_escrita, mal).map(function (p, i) { return texto(p, 'preguntas[' + i + ']', L.pregunta_escrita); });\n    r.min_palabras = c.min_palabras == null"],
["mal('min_palabras', 'un número entero de 0 a ' + L.min_palabras);\n", "mal('min_palabras', 'un número entero de 0 a ' + L.min_palabras);\n    else if (r.min_palabras * r.preguntas.length > L.palabras_escrita) mal('min_palabras', 'entre todas las preguntas, como mucho ' + L.palabras_escrita + ' palabras');\n"]
]);
PLAN[0][1] += `
/* ---------- La página del alumnado (LabPropio.html): enlace y tarea escrita ---------- */

function configLabPropio_(id) {
  var f = buscarFila_('LABS_PROPIOS', ['id'], { id: id });
  return json_(f && f.config_json, {}) || {};
}

/**
 * Lo que recibe la página en window.__aulaLab (con ella, sin otra llamada). p: su fila de PROGRESO o null. Solo para enlace
 * y escrita: la configuración de un test lleva las respuestas correctas y no puede ir al navegador. La nota no va: el
 * alumnado la ve en el aula («Mis notas por criterio»).
 */
function fichaLabPropio_(aluId, id, cfg, p) {
  if (cfg.tipo !== 'enlace' && cfg.tipo !== 'escrita') throw new Error('Este lab todavía no tiene página.');
  var d = json_(p && p.datos_json, {}) || {}, r = { id: id, tipo: cfg.tipo, titulo: cfg.titulo, descripcion: cfg.descripcion, config: configLabPropio_(id) };
  if (cfg.tipo === 'enlace') { r.hecho = d.hecho || ''; return r; }
  var e = d.escrita ? buscarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: aluId, rec_id: id }) : null;
  r.respuestas = d.escrita ? d.escrita.respuestas : [];
  r.enviada = d.escrita ? d.escrita.enviada : '';
  r.estado = e ? e.estado || 'pendiente' : '';
  r.max_respuesta = MAX_RESPUESTA_ESCRITA;
  return r;
}

/** Llamadas de la página (por aulaRecurso, que ya ha comprobado el acceso): hechoLab (enlace) y guardarEscrita. */
var TIPO_DE_ACCION_PROPIA = { hechoLab: 'enlace', guardarEscrita: 'escrita' };
function accionLabPropio_(accion, yo, id, cfg, args) {
  if (cfg.tipo !== TIPO_DE_ACCION_PROPIA[accion]) throw new Error('Llamada no válida.');
  return accion === 'hechoLab' ? marcarHecho_(yo, id) : guardarEscrita_(yo, id, args[0]);
}

/** Enlace: PROGRESO.datos_json.hecho = la primera vez que pulsó «Hecho» (repetirlo no cambia nada). */
function marcarHecho_(yo, id) {
  return conBloqueo_(function () {
    var d = json_((progresoDe_(yo.alu_id, id) || {}).datos_json, {}) || {};
    if (!d.hecho) {
      d.hecho = ahora_();
      guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: id, datos_json: JSON.stringify(d), actualizado: d.hecho });
    }
    return { hecho: d.hecho };
  });
}

/**
 * Tarea escrita: { respuestas: [textos] }, una por pregunta. Se guarda en PROGRESO (datos_json.escrita, con las preguntas
 * tal como estaban) y deja la entrega pendiente en ENTREGAS, como Reflexion.gs. Hasta que el docente la corrige se puede
 * volver a enviar (la última sustituye a la anterior). Sin IA ni indicios.
 */
function guardarEscrita_(yo, id, x) {
  var c = configLabPropio_(id), preguntas = c.preguntas || [], minimo = Number(c.min_palabras) || 0, resp = x && x.respuestas;
  if (!Array.isArray(resp) || resp.length !== (preguntas.length || 1)) {
    throw new Error('Tu profesor ha cambiado las preguntas de esta tarea. Copia lo que has escrito y recarga la página.');
  }
  var palabras = 0;
  resp = resp.map(function (t, i) {
    var cual = preguntas.length > 1 ? ' en la respuesta ' + (i + 1) : '';
    t = String(t == null ? '' : t).replace(/\\r\\n?/g, '\\n').replace(/[\\u0000-\\u0008\\u000B\\u000C\\u000E-\\u001F]/g, '').trim();
    var n = palabrasReflexion_(t);
    if (!n) throw new Error('Falta tu texto' + cual + '.');
    if (n < minimo) throw new Error('Escribe al menos ' + minimo + (minimo === 1 ? ' palabra' : ' palabras') + cual + ' (llevas ' + n + ').');
    if (t.length > MAX_RESPUESTA_ESCRITA) throw new Error('Te has pasado de largo' + cual + ': como mucho ' + MAX_RESPUESTA_ESCRITA + ' caracteres.');
    palabras += n;
    return t;
  });
  var r = { preguntas: preguntas, respuestas: resp, enviada: ahora_() };
  if (JSON.stringify(r).length > MAX_ESCRITA_JSON) throw new Error('Tus respuestas ocupan demasiado entre todas: acórtalas un poco.');
  var resumen = palabras + (palabras === 1 ? ' palabra' : ' palabras') + ' · ' + String(c.enunciado || '').replace(/\\s+/g, ' ');
  return conBloqueo_(function () {
    var clave = { alu_id: yo.alu_id, rec_id: id }, e = buscarFila_('ENTREGAS', ['alu_id', 'rec_id'], clave);
    if (e && e.estado === 'completado') throw new Error('Tu profesor ya ha corregido esta tarea.');
    var d = json_((progresoDe_(yo.alu_id, id) || {}).datos_json, {}) || {};
    d.escrita = r;
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], Object.assign({ datos_json: JSON.stringify(d), actualizado: r.enviada }, clave));
    guardarFila_('ENTREGAS', ['alu_id', 'rec_id'], Object.assign({ grupo_id: yo.grupo_id, fecha: r.enviada, texto: textoSeguro_(resumen, 300), capturas: '', estado: 'pendiente' }, clave));
    return { estado: 'pendiente', enviada: r.enviada };
  });
}

/** Lo que ya ha hecho en un lab propio (d = PROGRESO.datos_json): 'hecho', 'entregada' o ''. */
function hechoEnLabPropio_(d) { return d && d.escrita ? 'entregada' : d && d.hecho ? 'hecho' : ''; }

/** La tarea escrita de un alumno para el docente en «Capturas y reflexiones»: [{ pregunta, respuesta }]; null si no hay. */
function escritaParaDocente_(p) {
  var r = (json_(p && p.datos_json, {}) || {}).escrita;
  return r ? r.respuestas.map(function (t, i) { return { pregunta: (r.preguntas || [])[i] || '', respuesta: t }; }) : null;
}
`;
ed('src/Config.gs', [["guardarReflexion: 'guardarReflexion'\n", "guardarReflexion: 'guardarReflexion',\n  /* Labs propios del docente: enlace y tarea escrita (accionLabPropio_, LabsPropios.gs) */\n  hechoLab: 'hechoLab', guardarEscrita: 'guardarEscrita'\n"]]);
ed('src/Recursos.gs', [
["  /* Labs propios (LabsPropios.gs): se reconocen y se comprueba el acceso; su página para el alumnado aún no existe */\n  if (cfg.propio) return", "  /* Labs propios (LabsPropios.gs): enlace y escrita tienen página (LabPropio.html); la de los test aún no existe */\n  if (cfg.propio && cfg.tipo !== 'enlace' && cfg.tipo !== 'escrita') return"],
["version: cfg.titulo + ' · v' + versionDe_(rec),", "version: cfg.titulo + (cfg.propio ? '' : ' · v' + versionDe_(rec)),"],
["retos: cita.retos } : null, tareas: tareas })", "retos: cita.retos } : null, tareas: tareas,\n    lab: cfg.propio ? fichaLabPropio_(docente ? 'DOCENTE' : alumno.alu_id, rec, cfg, p) : undefined })"],
["window.__aulaDefensa = DEF;',", "window.__aulaDefensa = DEF; if (AULA.lab) window.__aulaLab = AULA.lab;',"],
["  /* Los métodos de METODOS_RECURSO son de los labs del código: en uno propio dejarían progreso sin sentido */\n  if (!cfg || !accion || cfg.propio) throw", "  /* En un lab propio solo valen sus acciones: las de los labs del código dejarían progreso sin sentido */\n  var propia = TIPO_DE_ACCION_PROPIA.hasOwnProperty(accion);\n  if (!cfg || !accion || !!cfg.propio !== propia) throw"],
["  args = Array.isArray(args) ? args.slice(0, 3) : [];\n", "  args = Array.isArray(args) ? args.slice(0, 3) : [];\n  if (propia) return accionLabPropio_(accion, yo, rec, cfg, args);\n"]
]);
ed('src/Entregas.gs', [
["/** Cómo se entrega el lab fuera de los retos: 'capturas', 'reflexion' o '' (para el panel y la página del alumno). */\nfunction tipoEntrega_(rec) { return ", "/** Cómo se entrega el lab fuera de los retos: 'capturas', 'reflexion', 'escrita' (lab propio) o '' (para el panel y la página del alumno). */\nfunction tipoEntrega_(rec) {\n  if (esIdLabPropio_(rec)) { var l = labDe_(rec); return l && l.tipo === 'escrita' ? 'escrita' : ''; }\n  return "],
["conCapturas_(rec) ? 'capturas' : ''; }", "conCapturas_(rec) ? 'capturas' : '';\n}"],
["(«capturas» o «reflexion»)", "(«capturas», «reflexion» o «escrita»)"],
["refl = esReflexion_(x.rec_id);", "refl = esReflexion_(x.rec_id), escrita = esIdLabPropio_(x.rec_id) ? escritaParaDocente_(p) : null;"],
["recurso: cfg.titulo || x.rec_id,", "recurso: cfg.titulo || tituloRecurso_(x.rec_id),"],
["tipo: refl ? 'reflexion' : 'capturas',", "tipo: refl ? 'reflexion' : escrita ? 'escrita' : 'capturas',"],
["reflexionParaDocente_(p) : null,\n", "reflexionParaDocente_(p) : null, escrita: escrita,\n"],
["rec = idSeguro_(d.rec_id), cfg = CATALOGO[rec];", "rec = idSeguro_(d.rec_id), cfg = labDe_(rec);"]
]);
ed('src/Sesiones.gs', [
["telemetria: labsTelemetria_().indexOf(r) >= 0 };", "telemetria: labsTelemetria_().indexOf(r) >= 0,\n            hecho: cfg && cfg.propio && p ? hechoEnLabPropio_(json_(p.datos_json, {})) : '' };"],
["pistas: pistasPenalizadas_(d, p.rec_id) };\n", "pistas: pistasPenalizadas_(d, p.rec_id) };\n      if (esIdLabPropio_(p.rec_id)) fila.recursos[p.rec_id].hecho = hechoEnLabPropio_(d);\n"]
]);
ed('src/Interfaz.html', [
["tu profesor la leerá y le pondrá la nota.' }) : null]),", "tu profesor la leerá y le pondrá la nota.' }) : null,\n          r.hecho ? el('small', { clase: 'abierta', style: 'display:block', texto: r.hecho === 'entregada' ? '✓ Entregada' : '✓ Hecho' })\n            : r.entrega === 'escrita' ? el('small', { clase: 'suave', style: 'display:block', texto: 'Tarea escrita: tu profesor la leerá y le pondrá la nota.' }) : null]),"],
["r.nota ? 'nota ' + r.nota : '', r.captura", "r.nota ? 'nota ' + r.nota : r.hecho === 'entregada' ? '✓ entregada' : r.hecho ? '✓ hecho' : '', r.captura"],
["reflexion: '✍ Reflexión' };", "reflexion: '✍ Reflexión', escrita: '📝 Tarea escrita' };"],
["') y reflexiones escritas (' + labsCon('reflexion') + '), por grupo", "'), reflexiones escritas (' + labsCon('reflexion') + ') y tareas escritas de tus labs propios (' + labsCon('escrita') + '), por grupo"],
["'Aún no hay capturas del alumnado.'", "'Aún no hay entregas del alumnado.'"],
["    x.reflexion ? pintarReflexion(x.reflexion) : null,\n", "    x.reflexion ? pintarReflexion(x.reflexion) : null,\n    x.escrita ? pintarEscrita(x.escrita) : null,\n"],
["function pintarReflexion(r) {", "/* Tarea escrita de un lab propio (LabsPropios.gs): cada pregunta con su respuesta, con sus saltos de línea */\nfunction pintarEscrita(l) {\n  return el('div', {}, l.map(function (x, i) {\n    return el('div', { clase: 'bloque' }, [el('b', { style: 'white-space:pre-wrap', texto: x.pregunta ? (l.length > 1 ? (i + 1) + '. ' : '') + x.pregunta : 'Respuesta' }),\n      el('p', { style: 'white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0', texto: x.respuesta })]);\n  }));\n}\nfunction pintarReflexion(r) {"]
]);
ed('src/Versiones.gs', [["(un enlace, una tarea escrita o un test). No cambia nada en tu pantalla.' }\n", "(un enlace, una tarea escrita o un test). No cambia nada en tu pantalla.' },\n    { v: '1.64.0.102', fecha: '2026-12-22', cambios: 'Labs de tu profesor: en los de enlace abres la página en otra pestaña y marcas «Hecho»; en las tareas escritas contestas a sus preguntas, con borrador guardado, y puedes mejorarlas hasta que las corrija.' }\n"]]);

const PRUEBA = `  prueba('78. Página de los labs propios: enlace con «Hecho» en PROGRESO; tarea escrita con mínimo de palabras en PROGRESO y ENTREGAS, y el docente la lee y pone la nota', () => {
    const { ctx: h, est: e } = entorno();
    h.doGet({ parameter: {} });
    const f = (hoja, claves, o) => h.guardarFila_(hoja, claves, o);
    e.alumnos['777'] = ['ana@g.educaand.es', 'luis@g.educaand.es'];
    h.anadirGrupo('551655425723', 'TIC I'); h.anadirGrupo('777', 'TIC I');
    f('SDA', ['sda_id'], { sda_id: 'S', titulo: 'SdA', criterios: '' });
    f('ACTIVIDADES', ['sda_id', 'act'], { sda_id: 'S', act: 'A1', titulo: 'Act', sesiones: '2', criterios: 'C.1.' });
    h.olvidarHoja_('ACTIVIDADES', true);
    const crear = o => { const r = h.guardarLabPropio(o); if (!r.ok) throw new Error(r.errores.join()); return r.lab; };
    const E = crear({ tipo: 'enlace', titulo: 'Simulador </scr' + 'ipt>', config: { url: 'https://example.org/redes', instrucciones: 'Ábrelo.' } });
    const cfgW = { enunciado: 'Lee el <b>texto</b> y contesta.', preguntas: ['¿Qué es una red?', '¿Y un router?'], min_palabras: 3 };
    const W = crear({ tipo: 'escrita', titulo: 'Redes', config: cfgW });
    const U = crear({ tipo: 'escrita', titulo: 'Resumen', config: { enunciado: 'Resume el vídeo.' } });
    const T = crear({ tipo: 'test', titulo: 'Test', config: { preguntas: [{ enunciado: '¿a?', opciones: ['a', 'b'], correcta: 1, explicacion: 'SECRETO' }] } });
    igual([E, W, U, T].map(l => l.entrega), ['', 'escrita', 'escrita', '']);
    /* Preguntas de la tarea escrita: validadas; entre todas, un mínimo que quepa */
    const errores = c => h.guardarLabPropio({ tipo: 'escrita', titulo: 'Mala', config: Object.assign({ enunciado: 'x' }, c) }).errores.join(' | ');
    if (!/^Pregunta 2: falta/.test(errores({ preguntas: ['a', ''] }))) throw new Error(errores({ preguntas: ['a', ''] }));
    if (!/^Preguntas: de 0 a 10/.test(errores({ preguntas: Array(11).fill('a') }))) throw new Error('11 preguntas');
    if (!/como mucho 3000 palabras/.test(errores({ preguntas: Array(4).fill('a'), min_palabras: 1000 }))) throw new Error('mínimo total');
    const s1 = h.guardarSesion({ sda_id: 'S', act: 'A1', n: 1, titulo: 'Una', recursos: [E.id, W.id, T.id, 'linux'] });
    const ANA = 'ana@g.educaand.es', como2 = c => { e.activo = c; };
    const usar = (id, metodo, ...a) => h.aulaRecurso(id, metodo, a);
    como2(ANA);
    falla(() => usar(E.id, 'hechoLab', {}), 'no está abierto');
    falla(() => usar(W.id, 'guardarEscrita', { respuestas: ['a b c', 'a b c'] }), 'no está abierto');
    como2(DOCENTE); h.abrirSesion('G777', s1); como2(ANA);
    const ana = h.alumnoActual_().alu_id;
    const ficha = id => { const html = h.doGet({ parameter: { r: id } }).html, w = {}; const m = /var AULA = (\\{.*\\});\\n/.exec(html); return JSON.parse(m[1]).lab; };
    /* La página: la genérica, con sus datos escapados (sin cerrar el script) y sin capturas */
    const pag = h.doGet({ parameter: { r: E.id } }).html;
    if (pag.indexOf('function pintarEnlace') < 0) throw new Error('no es LabPropio.html');
    if (pag.split('<script>').slice(1).some(x => /\\/\\/|innerHTML/.test(x.split('</script>')[0]))) throw new Error('doble barra o innerHTML en un script');
    igual(ficha(E.id), { id: E.id, tipo: 'enlace', titulo: 'Simulador </scr' + 'ipt>', descripcion: E.descripcion, config: { url: 'https://example.org/redes', instrucciones: 'Ábrelo.' }, hecho: '' });
    /* El test sigue sin página y sus respuestas no salen */
    const test = h.doGet({ parameter: { r: T.id } });
    if (test.html || test.texto.indexOf('todavía no se puede abrir') < 0 || JSON.stringify(test).indexOf('SECRETO') >= 0) throw new Error('test: ' + JSON.stringify(test));
    /* Cada acción, solo en su tipo de lab */
    [[E.id, 'guardarEscrita'], [W.id, 'hechoLab'], [T.id, 'hechoLab'], ['linux', 'hechoLab'], ['linux', 'guardarEscrita'], [E.id, 'aulaGuardar'], [W.id, 'guardarReflexion'], [E.id, 'aulaEstado']]
      .forEach(x => falla(() => usar(x[0], x[1], { hechos: [0], respuestas: ['a b c', 'a b c'] }), 'no válida'));
    igual(h.leer_('PROGRESO').length, 0);
    /* Enlace: «Hecho» se guarda una vez, no deja entrega y conserva la copia del navegador */
    h.aulaGuardarLocal(E.id, { ['lab-propio-' + E.id + '-x']: '1' });
    const hecho = usar(E.id, 'hechoLab', {}).hecho;
    igual(usar(E.id, 'hechoLab', {}).hecho, hecho, 'repetir no cambia la fecha:');
    igual([ficha(E.id).hecho, h.leer_('ENTREGAS').length, h.progresoDe_(ana, E.id).local_json.length > 2], [hecho, 0, true]);
    /* Tarea escrita: mínimo por respuesta, todas contestadas; con error no se escribe nada */
    const escrituras = JSON.stringify(e.escrituras);
    falla(() => usar(W.id, 'guardarEscrita', { respuestas: ['una dos tres', 'dos palabras'] }), 'al menos 3 palabras en la respuesta 2 (llevas 2)');
    falla(() => usar(W.id, 'guardarEscrita', { respuestas: ['  ', 'una dos tres'] }), 'Falta tu texto en la respuesta 1');
    [undefined, {}, { respuestas: 'x' }, { respuestas: ['una dos tres'] }].forEach(x => falla(() => usar(W.id, 'guardarEscrita', x), 'ha cambiado las preguntas'));
    falla(() => usar(W.id, 'guardarEscrita', { respuestas: ['a b ' + 'c'.repeat(10000), 'a b c'] }), 'como mucho 10000');
    igual(JSON.stringify(e.escrituras), escrituras, 'con errores no escribe:');
    const texto = '=Es un <b>conjunto</b>\\nde equipos';
    e.lecturas = {};
    igual(usar(W.id, 'guardarEscrita', { respuestas: ['borrador de la primera', 'une varias redes'] }).estado, 'pendiente');
    /* Lecturas: ENTREGAS y PROGRESO, solo índice y su fila; ninguna hoja más de lo que pide el acceso */
    ['ENTREGAS', 'PROGRESO', 'LABS_PROPIOS'].forEach(n => { if ((e.lecturas[n] || 0) > 4) throw new Error('lecturas de ' + n + ': ' + e.lecturas[n]); });
    usar(W.id, 'guardarEscrita', { respuestas: [texto, 'une varias redes'] });
    igual(JSON.parse(h.progresoDe_(ana, W.id).datos_json).escrita.respuestas, [texto, 'une varias redes'], 'tal cual, sin apóstrofo:');
    const ent = h.leer_('ENTREGAS');
    igual(ent.map(x => [x.alu_id, x.grupo_id, x.rec_id, x.estado, x.capturas, x.texto]), [[ana, 'G777', W.id, 'pendiente', '', '8 palabras · Lee el <b>texto</b> y contesta.']]);
    igual([ficha(W.id).estado, ficha(W.id).respuestas], ['pendiente', [texto, 'une varias redes']]);
    igual(h.alumnoDatos().sesiones[0].recursos.map(r => [r.id, r.entrega, r.hecho]), [[E.id, '', 'hecho'], [W.id, 'escrita', 'entregada'], [T.id, '', ''], ['linux', '', '']]);
    /* Otro alumno no ve nada de Ana */
    como2('luis@g.educaand.es');
    igual([ficha(W.id).respuestas, ficha(E.id).hecho], [[], '']);
    falla(() => h.entregasLista(), 'Solo para el docente');
    /* El docente la lee con sus preguntas (las de cuando se envió) y pone la nota */
    como2(DOCENTE);
    crear({ id: W.id, tipo: 'escrita', titulo: 'Redes', config: Object.assign({}, cfgW, { preguntas: ['Otra'] }) });
    igual(h.panelDatos().entregas_pendientes, 1);
    const x = h.entregasLista()[0];
    igual([x.tipo, x.recurso, x.total, x.reflexion, x.escrita], ['escrita', 'Redes', 0, null, [{ pregunta: '¿Qué es una red?', respuesta: texto }, { pregunta: '¿Y un router?', respuesta: 'une varias redes' }]]);
    igual(h.progresoGrupo('G777').map(a => [(a.recursos[E.id] || {}).hecho, (a.recursos[W.id] || {}).hecho]), [['hecho', 'entregada'], [undefined, undefined]].map(y => y));
    falla(() => h.completarEntrega({ alu_id: ana, rec_id: W.id, nota: '' }), 'Escribe la nota');
    falla(() => h.completarEntrega({ alu_id: ana, rec_id: W.id, nota: '11' }), 'de 0 a 10');
    falla(() => h.completarEntrega({ alu_id: ana, rec_id: E.id, nota: '5' }), 'no válido');
    h.completarEntrega({ alu_id: ana, rec_id: W.id, nota: '7,5' });
    igual([h.progresoDe_(ana, W.id).nota, JSON.parse(h.progresoDe_(ana, W.id).datos_json).escrita.respuestas[0], h.panelDatos().entregas_pendientes], ['7,5', texto, 0]);
    /* La nota llega al criterio de la sesión como la de cualquier entrega; el enlace no pone nota */
    igual(h.notasCriteriosAlumno_(ana).criterios.map(c => [c.criterio, c.nota, c.aportaciones.map(a => [a.origen, a.rec_id])]), [['C.1.', 7.5, [['entrega', W.id]]]]);
    como2(ANA);
    igual([ficha(W.id).estado, JSON.stringify(ficha(W.id)).indexOf('7,5')], ['completado', -1], 'corregida y sin la nota:');
    falla(() => usar(W.id, 'guardarEscrita', { respuestas: ['una dos tres'] }), 'ya ha corregido');
    /* Reabierta, se puede volver a enviar (ahora con la única pregunta nueva) */
    como2(DOCENTE); h.reabrirEntrega(ana, W.id); como2(ANA);
    igual(usar(W.id, 'guardarEscrita', { respuestas: ['una dos tres'] }).estado, 'pendiente');
    /* Sin preguntas ni mínimo: una respuesta al enunciado; el docente, como alumno ficticio del Taller */
    como2(DOCENTE);
    igual(h.aulaRecurso(U.id, 'guardarEscrita', [{ respuestas: ['Vale'] }]).estado, 'pendiente');
    igual(h.entregasLista().filter(y => y.rec_id === U.id).map(y => [y.alumno, y.escrita, y.texto]), [['Docente (prueba)', [{ pregunta: '', respuesta: 'Vale' }], '1 palabra · Resume el vídeo.']]);
    /* «Sin guardar»: se abre, sin nada de lo guardado */
    const libre = JSON.parse(/var AULA = (\\{.*\\});\\n/.exec(h.doGet({ parameter: { r: U.id, defensa: '1' } }).html)[1]);
    igual([libre.defensa, libre.lab.respuestas], [true, []]);
    /* Lab borrado: sus entregas se siguen leyendo */
    h.borrarLabPropio(U.id);
    igual(h.entregasLista().filter(y => y.rec_id === U.id).map(y => [y.tipo, y.recurso]), [['escrita', 'Lab borrado']]);
    igual(e.sinBloqueo, []);
  });
`;
const ANCLA = "  prueba('72. Detalle de la defensa de un alumno";
ed('herramientas/probar.js', [
["      createHtmlOutputFromFile: n => salida(", "      /* LabPropio.html está en src (es del aula); los R_* se copian al desplegar y aquí basta su nombre */\n      createHtmlOutputFromFile: n => salida(n === 'LabPropio' ? fs.readFileSync(path.join(SRC, n + '.html'), 'utf8') : "],
["con su título, sin versión; se comprueba el acceso; aún sin página ni progreso */", "con su título, sin versión; se comprueba el acceso (su página, en la prueba 78) */"],
["    if (pagina(E.id).indexOf('«Simulador de redes» todavía no se puede abrir') !== 0) throw new Error('página: ' + pagina(E.id));\n", ""],
[ANCLA, PRUEBA + ANCLA]
]);
for (const [f, t, crlf] of PLAN) fs.writeFileSync(f, crlf ? t.replace(/\n/g, '\r\n') : t);
console.log('ok');
