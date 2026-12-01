/**
 * Github.gs — Los avisos del alumnado, sincronizados con issues de GitHub para que Dukas (el orquestador) los gestione.
 *
 * Cada hora (disparador «sincronizarAvisos»):
 *  1. Cada aviso abierto sin issue se publica como issue con la etiqueta «aviso». Solo va el seudónimo (A-XXXXX),
 *     el lab, el texto y los pasos, con los nombres del alumnado y los correos tapados. Las capturas NO salen
 *     del Drive del docente: la issue solo dice cuántas hay.
 *  2. Lo que cambia en la issue llega al aula: etiqueta «en-revision» o «planificado», cerrada como completada
 *     (Resuelto, con la versión) o como «not planned» (Denegado). Un comentario que empieza por «Al alumno:» o
 *     «Motivo:» se le envía al alumno como respuesta del profesor.
 *  3. Lo que cambia en el aula llega a la issue: estado (etiquetas, cerrar) y las respuestas del alumno, como
 *     comentario y con la etiqueta «respuesta-alumno».
 *
 * Propiedades del script: GITHUB_TOKEN (token de grano fino, solo este repositorio, Issues: lectura y escritura)
 * y, si se quiere otro repositorio, GITHUB_REPO (por defecto p92camcj/docentes40).
 */
var REPO_AVISOS = 'p92camcj/docentes40';
var ETIQUETAS_ESTADO = { revision: 'en-revision', planificado: 'planificado', denegado: 'denegado' };
var PREFIJOS_ALUMNO = /^\s*(al alumno|motivo)\s*:\s*/i;

/** Global para el disparador horario y para probar desde el editor. */
function sincronizarAvisos() {
  exigirDocente_();
  return sincronizarAvisos_();
}

function configGh_() {
  var p = PropertiesService.getScriptProperties(), token = p.getProperty('GITHUB_TOKEN');
  return token ? { token: token, repo: p.getProperty('GITHUB_REPO') || REPO_AVISOS } : null;
}

function gh_(cfg, metodo, ruta, cuerpo) {
  var op = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + cfg.token,
    Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } };
  if (cuerpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(cuerpo); }
  var r = UrlFetchApp.fetch('https://api.github.com/repos/' + cfg.repo + ruta, op), c = r.getResponseCode();
  if (c >= 300) {
    var e = new Error('GitHub ' + c + ' en ' + metodo + ' ' + ruta.split('?')[0] + ': ' + String(r.getContentText()).slice(0, 200));
    e.codigo = c; throw e;
  }
  var t = r.getContentText();
  return t ? JSON.parse(t) : null;
}

function asegurarEtiquetas_(cfg) {
  var p = PropertiesService.getScriptProperties(), lista = [['aviso', 'e37400'], ['en-revision', 'fbca04'],
    ['planificado', '1d76db'], ['denegado', '6a737d'], ['respuesta-alumno', 'd93f0b'],
    ['tipo:error', 'b60205'], ['tipo:sugerencia', '0e8a16'], ['tipo:otro', 'c5def5']];
  Object.keys(VERSIONES).forEach(function (k) { lista.push(['lab:' + k, 'bfdadc']); });
  var huella = lista.map(function (x) { return x[0]; }).join(',');
  if (p.getProperty('GH_ETIQUETAS') === huella) return;
  lista.forEach(function (x) {
    try { gh_(cfg, 'post', '/labels', { name: x[0], color: x[1] }); }
    catch (e) { if (e.codigo !== 422) throw e; /* ya existe */ }
  });
  p.setProperty('GH_ETIQUETAS', huella);
}

/** Tapa los nombres del alumnado (palabras de 3 letras o más, salvo partículas) y los correos. */
function tapar_(texto, palabras) {
  var t = String(texto || '').replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[correo]');
  if (!palabras.length) return t;
  var re = new RegExp('(^|[^A-Za-zÀ-ÿ])(' + palabras.join('|') + ')(?=$|[^A-Za-zÀ-ÿ])', 'gi');
  return t.replace(re, '$1[nombre]');
}
/** Partículas de los nombres («María del Mar»): solas no identifican y taparlas estropea el texto. */
var PARTICULAS_NOMBRE = ['del', 'las', 'los', 'san', 'santa', 'van', 'von', 'dos', 'das'];
function palabraDeNombre_(w) {
  return w.length >= 3 && PARTICULAS_NOMBRE.indexOf(w.toLowerCase()) < 0;
}
function palabrasNombres_() {
  var vistas = {};
  leer_('ALUMNADO').forEach(function (a) {
    String(a.nombre || '').split(/[\s,]+/).forEach(function (w) {
      w = w.replace(/[^A-Za-zÀ-ÿ'-]/g, '');
      if (palabraDeNombre_(w)) vistas[w.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')] = true;
    });
  });
  return Object.keys(vistas).sort(function (a, b) { return b.length - a.length; });
}

function etiquetasAviso_(a, estado) {
  var rec = a.rec_id && CATALOGO[a.rec_id] ? a.rec_id : 'aula', l = ['aviso', 'tipo:' + (TIPOS_AVISO.indexOf(a.tipo) >= 0 ? a.tipo : 'otro'), 'lab:' + rec];
  if (ETIQUETAS_ESTADO[estado]) l.push(ETIQUETAS_ESTADO[estado]);
  return l;
}

function cuerpoIssue_(a, palabras) {
  var rec = a.rec_id && CATALOGO[a.rec_id] ? a.rec_id : 'aula';
  var n = String(a.capturas || '').split(',').filter(String).length, pasos = json_(a.pasos, []);
  return [
    '**Aviso** `' + a.aviso_id + '` · **Lab:** ' + tituloRecurso_(rec) + ' (`' + rec + '`, versión ' + versionDe_(rec) + ' al sincronizar)',
    '**Tipo:** ' + a.tipo + ' · **Alumno:** `' + a.alu_id + '` (seudónimo) · **Fecha:** ' + a.fecha,
    '', '### Lo que escribe', '', tapar_(a.texto, palabras).split('\n').map(function (x) { return '> ' + x; }).join('\n') || '> (sin texto)',
    '', '### Últimos pasos', '', '```', tapar_(pasos.join('\n'), palabras) || '(ninguno)', '```',
    '', '**Entorno:** ' + tapar_(a.entorno, palabras),
    '', n ? '📷 ' + n + (n === 1 ? ' captura' : ' capturas') + ' en el Drive del profe (no salen de allí; pídelas a Julio si hacen falta).' : 'Sin capturas.',
    '', '---',
    '_Para el alumno: un comentario que empiece por «Al alumno:» le llega como respuesta. Etiqueta `en-revision` o `planificado` = estado en el aula. ' +
    'Resolver: añadir `' + a.aviso_id + '` en `avisos` de la versión nueva (aula-interactiva/src/Versiones.gs), desplegar y cerrar como completada. ' +
    'Denegar: comentario «Motivo: …» y cerrar como «not planned»._'
  ].join('\n');
}

/** Estado que dice la issue. */
function estadoIssue_(i) {
  var et = (i.labels || []).map(function (l) { return typeof l === 'string' ? l : l.name; });
  if (i.state === 'closed') return i.state_reason === 'not_planned' || et.indexOf('denegado') >= 0 ? 'denegado' : 'resuelto';
  if (et.indexOf('planificado') >= 0) return 'planificado';
  if (et.indexOf('en-revision') >= 0) return 'revision';
  return 'nuevo';
}

/** Versión que se dice en los comentarios (la última que exista en el historial del lab). */
function versionEnComentarios_(rec, comentarios) {
  var h = (VERSIONES[rec] || VERSIONES.aula).historial.map(function (x) { return x.v; }), v = '';
  comentarios.forEach(function (c) { (String(c.body || '').match(/\d+\.\d+\.\d+\.\d+/g) || []).forEach(function (x) { if (h.indexOf(x) >= 0) v = x; }); });
  return v;
}

function sincronizarAvisos_() {
  var cfg = configGh_();
  if (!cfg) return { hecho: false, motivo: 'Falta la propiedad GITHUB_TOKEN.' };
  var props = PropertiesService.getScriptProperties(), inicio = new Date().toISOString(), res = { creadas: 0, al_aula: 0, a_github: 0, errores: [] };
  aplicarVersiones_();
  asegurarEtiquetas_(cfg);
  var palabras = palabrasNombres_();

  /* 1. Avisos abiertos sin issue → issue nueva (se guarda el número enseguida: así no se duplica) */
  leer_('AVISOS').forEach(function (a) {
    if (a.issue) return;
    var e = estadoAviso_(a.estado);
    if (e === 'resuelto' || e === 'denegado') { conBloqueo_(function () { guardarFila_('AVISOS', ['aviso_id'], { aviso_id: a.aviso_id, issue: '-' }); }); return; }
    try {
      var titulo = a.aviso_id + ' · ' + tituloRecurso_(a.rec_id) + ' · ' + (tapar_(a.texto, palabras).replace(/\s+/g, ' ').slice(0, 70) || a.tipo);
      var i = gh_(cfg, 'post', '/issues', { title: titulo, body: cuerpoIssue_(a, palabras), labels: etiquetasAviso_(a, e) });
      conBloqueo_(function () {
        guardarFila_('AVISOS', ['aviso_id'], { aviso_id: a.aviso_id, issue: String(i.number), issue_sync: JSON.stringify({ e: e, c: 0, r: 0 }) });
      });
      res.creadas++;
    } catch (err) { res.errores.push(a.aviso_id + ': ' + err.message); }
  });

  /* 2. Issues de avisos que han cambiado desde la última vez */
  var desde = props.getProperty('GH_AVISOS_DESDE'), cambiadas = {};
  for (var pag = 1; pag <= 10; pag++) {
    var lote = gh_(cfg, 'get', '/issues?labels=aviso&state=all&per_page=100&page=' + pag + (desde ? '&since=' + encodeURIComponent(desde) : ''));
    lote.forEach(function (i) { cambiadas[i.number] = i; });
    if (lote.length < 100) break;
  }

  /* 3. Conciliar cada aviso con su issue: quien cambió desde la última sincronización manda */
  leer_('AVISOS').forEach(function (a) {
    var num = parseInt(a.issue, 10);
    if (!num) return;
    try {
      var s = json_(a.issue_sync, {}), i = cambiadas[num], ruta = '/issues/' + num;
      s.e = s.e || 'nuevo'; s.c = s.c || 0; s.r = s.r || 0;
      var rec = a.rec_id && CATALOGO[a.rec_id] ? a.rec_id : 'aula', enAula = estadoAviso_(a.estado);
      var nuevoEstado = '', version = '', textos = [];
      if (i && i.comments > 0) {
        var com = gh_(cfg, 'get', ruta + '/comments?per_page=100').filter(function (c) { return c.id > s.c; });
        com.forEach(function (c) {
          s.c = Math.max(s.c, c.id);
          if (PREFIJOS_ALUMNO.test(c.body || '')) textos.push(String(c.body).replace(PREFIJOS_ALUMNO, '').trim());
        });
        if (i.state === 'closed') version = versionEnComentarios_(rec, com);
      }
      if (enAula !== s.e) {
        /* Cambió en el aula (el docente o una versión publicada) → a la issue */
        var abierta = enAula !== 'resuelto' && enAula !== 'denegado';
        var cambio = { labels: etiquetasAviso_(a, enAula), state: abierta ? 'open' : 'closed' };
        if (!abierta) cambio.state_reason = enAula === 'denegado' ? 'not_planned' : 'completed';
        if (enAula === 'resuelto') gh_(cfg, 'post', ruta + '/comments', { body: '✅ Resuelto en el aula: versión ' + (a.version || versionDe_(rec)) + ' de ' + tituloRecurso_(rec) + '. Se ha avisado al alumno.' });
        gh_(cfg, 'patch', ruta, cambio);
        s.e = enAula; res.a_github++;
      } else if (i) {
        var e = estadoIssue_(i);
        if (e !== s.e) { nuevoEstado = e; s.e = e; }
      }
      /* Respuestas nuevas del alumno → comentario y etiqueta «respuesta-alumno» */
      var delAlumno = json_(a.respuestas, []).filter(function (x) { return x.de === 'alumno'; });
      if (delAlumno.length > s.r) {
        delAlumno.slice(s.r).forEach(function (x) {
          gh_(cfg, 'post', ruta + '/comments', { body: '💬 Respuesta del alumno (' + x.fecha + '):\n\n> ' + tapar_(x.texto, palabras).split('\n').join('\n> ') });
        });
        gh_(cfg, 'post', ruta + '/labels', { labels: ['respuesta-alumno'] });
        s.r = delAlumno.length; res.a_github++;
      }
      if (nuevoEstado || textos.length || JSON.stringify(s) !== a.issue_sync) {
        conBloqueo_(function () {
          var f = leer_('AVISOS').filter(function (x) { return x.aviso_id === a.aviso_id; })[0];
          var fila = { aviso_id: a.aviso_id, issue_sync: JSON.stringify(s) };
          if (nuevoEstado || textos.length) {
            if (nuevoEstado === 'denegado' && !textos.length) textos.push('Lo hemos estudiado con calma y por ahora lo dejamos como está.');
            var v = nuevoEstado === 'resuelto' ? (f.version || version || versionDe_(rec)) : '';
            var c = cambioAviso_(f, nuevoEstado, v, textos.join('\n\n'));
            Object.keys(c).forEach(function (k) { fila[k] = c[k]; });
            res.al_aula++;
          }
          guardarFila_('AVISOS', ['aviso_id'], fila);
        });
      }
    } catch (err) { res.errores.push(a.aviso_id + ' (#' + num + '): ' + err.message); }
  });

  if (!res.errores.length) props.setProperty('GH_AVISOS_DESDE', inicio);
  props.setProperty('GH_AVISOS_ULTIMA', ahora_() + ' · ' + JSON.stringify(res));
  res.hecho = true;
  return res;
}

/** Crea el disparador horario si no existe (se llama al abrir el docente la URL; idempotente). */
function asegurarDisparadorAvisos_() {
  var p = PropertiesService.getScriptProperties();
  if (p.getProperty('DISPARADOR_AVISOS') === 'sí') return;
  var hay = ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'sincronizarAvisos'; });
  if (!hay) ScriptApp.newTrigger('sincronizarAvisos').timeBased().everyHours(1).create();
  p.setProperty('DISPARADOR_AVISOS', 'sí');
}
