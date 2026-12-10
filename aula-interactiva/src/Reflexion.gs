/**
 * Reflexion.gs — Labs de reflexión escrita (servidor 'reflexion'), como «Reflexión Talent Land 2026».
 *
 * El alumno contesta dos preguntas en el lab; aquí se valida, se guarda en PROGRESO (datos_json.reflexion) y se deja
 * una entrega pendiente en ENTREGAS (sin capturas). El docente la lee en la pestaña «Capturas» con los indicios de IA
 * (solo pistas para revisar, nunca una acusación) y pone la nota con completarEntrega: la nota pasa a PROGRESO.
 * No se usa IA: nada del alumnado sale del Workspace.
 */
var MIN_PALABRAS_REFLEXION = 15;
var MAX_RESPUESTA_REFLEXION = 3000;
var MATERIAS_REFLEXION = { TIC: 'TIC (1.º Bach)', CD: 'Creación Digital' };
/* Palabras de la trampa oculta del enunciado y conectores típicos de las IA generativas */
var TRAMPAS_REFLEXION = ['sinergia cuántica', 'sinergia cuantica', 'paradigma binario'];
var MARCAS_IA_REFLEXION = ['en conclusión, es fundamental', 'cabe destacar que', 'en resumen, las tic', 'como modelo de lenguaje',
  'en la era digital actual', 'transformación digital en la sociedad actual'];

function esReflexion_(rec) { return !!(CATALOGO[rec] && CATALOGO[rec].servidor === 'reflexion'); }

function palabrasReflexion_(t) { var c = String(t || '').trim(); return c ? c.split(/\s+/).length : 0; }
/** Al menos 15 palabras y 8 distintas (que no sea la misma palabra repetida). */
function respuestaValida_(t) {
  if (palabrasReflexion_(t) < MIN_PALABRAS_REFLEXION) return false;
  var u = {}; String(t).toLowerCase().trim().split(/\s+/).forEach(function (w) { u[w] = 1; });
  return Object.keys(u).length >= 8;
}

/** Indicios para que el docente revise (no prueban nada): trampa oculta, pegado, rapidez y conectores de IA. */
function indiciosReflexion_(r) {
  var todo = (r.r1 + ' ' + r.r2).toLowerCase(), l = [];
  TRAMPAS_REFLEXION.forEach(function (w) { if (todo.indexOf(w) >= 0 && l.indexOf('Trampa oculta del enunciado («' + w.replace('cuantica', 'cuántica') + '»)') < 0) l.push('Trampa oculta del enunciado («' + w.replace('cuantica', 'cuántica') + '»)'); });
  if (/[​‌]/.test(r.r1 + r.r2)) l.push('Caracteres invisibles en el texto');
  if (r.pegado > 60) l.push('Texto pegado (' + r.pegado + ' caracteres en ' + r.pegados + ' veces)');
  var n = palabrasReflexion_(r.r1) + palabrasReflexion_(r.r2);
  if (n >= 35 && r.segundos > 0 && r.segundos < 10) l.push('Escrito muy rápido (' + n + ' palabras en ' + r.segundos + ' s)');
  var marcas = MARCAS_IA_REFLEXION.filter(function (m) { return todo.indexOf(m) >= 0; }).length;
  if (marcas >= 2 || (r.r1 + r.r2).indexOf('**') >= 0) l.push('Conectores o formato típicos de una IA');
  return l;
}

/** Llamadas del lab (por aulaRecurso): estadoReflexion y guardarReflexion. */
function accionReflexion_(accion, yo, rec, args) {
  var p = progresoDe_(yo.alu_id, rec), d = json_(p && p.datos_json, {}), e = entregaDe_(yo.alu_id, rec);
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === yo.grupo_id; })[0];
  function estado(ent, refl) {
    return { nombre: yo.nombre, grupo: g ? g.nombre : '', reflexion: refl || d.reflexion || null,
      estado: ent ? ent.estado || 'pendiente' : '', nota: ent && ent.estado === 'completado' ? ent.nota : '' };
  }
  if (accion === 'estadoReflexion') return estado(e);
  var x = args[0] || {};
  var r = { materia: MATERIAS_REFLEXION[x.materia] ? String(x.materia) : '', asistio: x.asistio !== false,
    tema: textoSeguro_(x.tema, 200), r1: textoSeguro_(x.r1, MAX_RESPUESTA_REFLEXION), r2: textoSeguro_(x.r2, MAX_RESPUESTA_REFLEXION),
    pegado: Math.max(0, Math.min(100000, Math.floor(Number(x.pegado) || 0))), pegados: Math.max(0, Math.min(999, Math.floor(Number(x.pegados) || 0))),
    segundos: Math.max(0, Math.min(1e7, Math.floor(Number(x.segundos) || 0))) };
  if (!r.materia) throw new Error('Elige tu materia: TIC o Creación Digital.');
  if (r.asistio) r.tema = '';
  else if (r.tema.length < 4) throw new Error('Escribe el nombre de la ponencia o el área que has consultado en la web.');
  if (!respuestaValida_(r.r1) || !respuestaValida_(r.r2)) throw new Error('Desarrolla un poco más las dos respuestas: al menos ' + MIN_PALABRAS_REFLEXION + ' palabras de verdad en cada una.');
  r.indicios = indiciosReflexion_(r);
  r.enviada = ahora_();
  var resumen = MATERIAS_REFLEXION[r.materia] + ' · ' + (r.asistio ? 'Fue a la excursión' : 'No fue: investigó «' + r.tema + '»');
  return conBloqueo_(function () {
    var q = entregaDe_(yo.alu_id, rec);
    if (q && q.estado === 'completado') throw new Error('Tu profesor ya ha corregido tu reflexión.');
    var dd = json_((progresoDe_(yo.alu_id, rec) || {}).datos_json, {});
    dd.reflexion = r;
    guardarFila_('PROGRESO', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, rec_id: rec, datos_json: JSON.stringify(dd), actualizado: ahora_() });
    guardarFila_('ENTREGAS', ['alu_id', 'rec_id'], { alu_id: yo.alu_id, grupo_id: yo.grupo_id, rec_id: rec, fecha: ahora_(),
      texto: textoSeguro_(resumen, 400), capturas: '', estado: 'pendiente' });
    return estado({ estado: 'pendiente' }, r);
  });
}

/** Lo que el docente ve de una reflexión en «Capturas»: respuestas, indicios y nota sugerida (10 si no hay indicios). */
function reflexionParaDocente_(p) {
  var r = json_(p && p.datos_json, {}).reflexion;
  if (!r) return null;
  return { materia: MATERIAS_REFLEXION[r.materia] || r.materia, asistio: r.asistio, tema: r.tema, r1: r.r1, r2: r.r2,
    palabras: palabrasReflexion_(r.r1) + palabrasReflexion_(r.r2), indicios: r.indicios || [], sugerida: (r.indicios || []).length ? '' : '10' };
}
