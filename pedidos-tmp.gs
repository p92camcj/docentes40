/* ---------- «🛠 Pedir un lab a medida» (solo el docente) ---------- */
/*
 * SESIONES.pedidos: JSON [{ id (el del formulario), issue (número), titulo, fecha }]. Un pedido deja de salir en su sesión
 * cuando un lab del CATALOGO lleva su número de issue (`pedido: 123`) o cuando el docente lo quita.
 */
var LIMITES_PEDIDO = { practicar: 3000, curso: 80, retos: 3000 };

/** Los pedidos de una sesión cuyo lab aún no existe, para el panel: [{ issue, titulo, fecha, url }]. */
function pedidosSesion_(s) {
  return json_(s.pedidos, []).filter(function (p) {
    return !Object.keys(CATALOGO).some(function (k) { return [].concat(CATALOGO[k].pedido || []).indexOf(p.issue) >= 0; });
  }).map(function (p) { return { issue: p.issue, titulo: p.titulo, fecha: p.fecha, url: urlIssue_(p.issue) }; });
}

/**
 * Pide un lab que hay que programar: crea una issue con la etiqueta «lab a medida» y lo anota en la sesión de destino.
 * o = { id (uno por formulario abierto: repetir el envío no crea otra issue), sda_id, act, n, practicar, curso, retos?,
 * fecha? (AAAA-MM-DD) }. El repositorio es público: los nombres del alumnado y los correos van tapados, como en los avisos.
 * Devuelve { ses_id, titulo (el de la sesión), pedidos, tapado (true si se ha tapado algo) }.
 */
function pedirLabAMedida(o) {
  exigirDocente_();
  o = o || {};
  var id = idSeguro_(o.id), destino = { sda_id: idSeguro_(o.sda_id), act: idSeguro_(o.act), n: enteroEn_(o.n, 1, 50), recursos: [] };
  var campo = function (v, max, nombre, min) {
    var t = String(v == null ? '' : v).replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim();
    if (t.length < min) throw new Error(t ? nombre + ': cuéntalo con algo más de detalle.' : nombre + ': falta.');
    if (t.length > max) throw new Error(nombre + ': como mucho ' + max + ' caracteres (tiene ' + t.length + ').');
    return t;
  };
  var practicar = campo(o.practicar, LIMITES_PEDIDO.practicar, 'Qué debe practicar el alumnado', 10);
  var curso = campo(o.curso, LIMITES_PEDIDO.curso, 'Curso', 1).replace(/\s+/g, ' ');
  var retos = campo(o.retos, LIMITES_PEDIDO.retos, 'Retos de ejemplo', 0);
  var fecha = String(o.fecha || ''), dia = new Date(fecha + 'T00:00:00Z');
  if (fecha && (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || isNaN(dia.getTime()) || dia.toISOString().slice(0, 10) !== fecha)) throw new Error('Fecha deseada: no es válida.');
  if (fecha && fecha < Utilities.formatDate(new Date(), ZONA, 'yyyy-MM-dd HH:mm').slice(0, 10)) throw new Error('Fecha deseada: ya ha pasado.');
  var cfg = configGh_();
  if (!cfg) throw new Error('El aula no está conectada con GitHub (falta la propiedad GITHUB_TOKEN del script).');

  /* Falla aquí, antes de crear la issue, si la sesión no existe */
  var ses = prepararLabsSesiones_([destino]).salida[0];
  var sda = leer_('SDA').filter(function (x) { return x.sda_id === destino.sda_id; })[0];
  var palabras = palabrasNombres_(), tapado = false;
  var limpio = function (t) { var r = tapar_(t, palabras); if (r !== t) tapado = true; return r; };
  var cita = function (t) { return limpio(t).split('\n').map(function (x) { return '> ' + x; }).join('\n'); };
  var corto = limpio(practicar).replace(/\s+/g, ' ');
  if (corto.length > 70) corto = corto.slice(0, 69) + '…';
  var issue = { title: 'Lab a medida · ' + limpio(curso) + ' · ' + corto, labels: [ETIQUETA_PEDIDO], body: [
    '**Lab a medida** pedido por el docente desde el aula.',
    '', '### Qué debe practicar el alumnado', '', cita(practicar),
    '', '### Dónde se usará', '', '- **Curso:** ' + limpio(curso), '- **SdA:** ' + limpio(sda ? sda.titulo : destino.sda_id),
    '- **Actividad y sesión:** ' + destino.act + ', sesión ' + destino.n + ': ' + limpio(ses.titulo), '- **Fecha deseada:** ' + (fecha || 'sin fecha'),
    '', '### Retos de ejemplo', '', retos ? cita(retos) : '(ninguno)',
    '', '---',
    '_Al programarlo: poner el número de esta issue en `pedido`, en su entrada de `CATALOGO` (aula-interactiva/src/Config.gs). ' +
    'Al desplegar, la sesión deja de enseñarlo como pedido y el docente ya lo puede añadir. Más en aula-interactiva/DUKAS.md._'
  ].join('\n') };

  /* Si la issue se creó pero no se pudo anotar (bloqueo ocupado) o la respuesta no llegó, al repetir se pone al día la misma */
  var props = PropertiesService.getScriptProperties(), pend = 'GH_PEDIDO_' + id, ya = null;
  leer_('SESIONES').forEach(function (s) { json_(s.pedidos, []).forEach(function (p) { if (p.id === id) ya = p; }); });
  var num = ya ? ya.issue : Number(props.getProperty(pend)) || 0;
  if (num) gh_(cfg, 'patch', '/issues/' + num, { title: issue.title, body: issue.body });
  else {
    asegurarEtiquetas_(cfg);
    num = gh_(cfg, 'post', '/issues', issue).number;
    props.setProperty(pend, String(num));
  }
  var pedidos = conBloqueo_(function () {
    var p = prepararLabsSesiones_([destino]), s = p.sesiones.filter(function (x) { return x.ses_id === ses.ses_id; })[0];
    var l = json_(s && s.pedidos, []).filter(function (x) { return x.id !== id; }).concat([{ id: id, issue: num, titulo: corto, fecha: fecha }]);
    /* Sin fila aún, se crea vacía y con el título por defecto, como al añadir su primer lab */
    var fila = Object.assign(s ? { ses_id: ses.ses_id } : p.filas[0], { pedidos: JSON.stringify(l) });
    guardarFila_('SESIONES', ['ses_id'], fila);
    return pedidosSesion_(fila);
  });
  props.deleteProperty(pend);
  return { ses_id: ses.ses_id, titulo: ses.titulo, pedidos: pedidos, tapado: tapado };
}

/** Quita un pedido de su sesión (ya no hace falta, o se ha hecho de otra forma). La issue no se toca. Devuelve los que quedan. */
function quitarPedidoLab(sesId, num) {
  exigirDocente_();
  sesId = idSeguro_(sesId);
  return conBloqueo_(function () {
    var s = leer_('SESIONES').filter(function (x) { return x.ses_id === sesId; })[0];
    if (!s) throw new Error('Sesión desconocida.');
    var fila = { ses_id: sesId, pedidos: JSON.stringify(json_(s.pedidos, []).filter(function (p) { return p.issue !== Number(num); })) };
    guardarFila_('SESIONES', ['ses_id'], fila);
    return pedidosSesion_(fila);
  });
}
