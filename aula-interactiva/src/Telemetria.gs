/**
 * Telemetria.gs — Cómo trabaja cada alumno cada reto (formato en docs/CLASSROOM.md, «Telemetría de los retos»).
 *
 * Una fila de TELEMETRIA por alumno, lab y reto (índice desde 0, como en RETOS_CRITERIOS y TAREAS) con lo acumulado:
 * inicio, intentos, pistas 1 y 2, teoría consultada, teclas frente a caracteres pegados, texto pegado (limitado),
 * tiempo activo y días distintos. Cada intento va además en INTENTOS (rec_id «lab:índice»), que ya lee RetosCoste.gs.
 *
 * El navegador (telemetriaJs_, dentro del puente del lab) lo agrupa y lo manda por lotes con aulaTelemetria. Cada lote
 * lleva un id único; el servidor guarda en cada fila los últimos ids sumados y no vuelve a sumar uno repetido (el lab
 * reenvía el lote si no le llegó la respuesta). Las pistas las anota el propio servidor al darlas (aulaRecurso).
 * Los retos bloqueados por una tarea entregada o cerrada (modo práctica) no suman. En defensa no se registra nada.
 * El texto pegado solo lo ve el docente (telemetriaAlumno); al alumno nunca se le devuelve.
 */
var TELEMETRIA_TEXTO_FRAGMENTO = 300;   /* caracteres de cada trozo pegado que se guardan */
var TELEMETRIA_TEXTO_RETO = 2000;       /* caracteres pegados que se guardan, como mucho, por alumno y reto */
var TELEMETRIA_LOTES = 40;              /* ids de lote recordados por fila para no sumar dos veces */
var TELEMETRIA_DIAS = 60;               /* días distintos que se guardan por fila */
var TELEMETRIA_RESPUESTA = 500;         /* caracteres de la respuesta de cada intento en INTENTOS */

/** Labs que registran telemetría: los que tienen retos guardados en el servidor (Linux, von Neumann y Python). */
function labsTelemetria_() { return labsConPistas_().filter(function (k) { return CATALOGO[k].telemetria !== false; }); }

function telEntero_(v, max) { var n = Math.floor(Number(v)); return isNaN(n) || n < 0 ? 0 : Math.min(n, max); }
function telFecha_(v, ahora) {
  var t = v ? new Date(String(v)).getTime() : NaN;
  return isNaN(t) || t > ahora + 5 * 60000 || t < ahora - 400 * 86400000 ? new Date(ahora).toISOString() : new Date(t).toISOString();
}
function telDias_(l) {
  var vistos = {};
  return (Array.isArray(l) ? l : []).map(String).filter(function (d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || vistos[d]) return false;
    vistos[d] = true; return true;
  });
}

/**
 * Lote del navegador → lote limpio. Formato de entrada:
 *   { id: '<sesión>-<n>', retos: { <clave>: { inicio, dias: ['AAAA-MM-DD'], activo, teoria_veces, teoria_seg, teclas,
 *     pegados, pegado_car, textos: ['…'] } }, intentos: [{ n, reto: <clave>, ok, puntos?, respuesta?, fecha }] }
 * <clave>: el número del reto (0…) en Linux y von Neumann, su id en Python. Lo que no vale se descarta sin error.
 * propios: { reto_id: true } de los retos propios que le salen en el lab (RetosPropios.gs); su clave es el reto_id
 * («RP-…») y en TELEMETRIA e INTENTOS van con ese id en vez del índice.
 */
function loteTelemetria_(rec, lote, ahora, propios) {
  lote = lote && typeof lote === 'object' ? lote : {};
  var id = String(lote.id == null ? '' : lote.id);
  if (!/^[A-Za-z0-9]{4,40}-\d{1,9}$/.test(id)) throw new Error('Lote no válido.');
  var claves = clavesRetos_(rec), retos = {}, origen = lote.retos && typeof lote.retos === 'object' ? lote.retos : {};
  var claveReto = function (k) { var c = claveReto_(rec, k); return c || (propios && propios.hasOwnProperty(String(k)) ? String(k) : ''); };
  Object.keys(origen).slice(0, 40).forEach(function (k) {
    var c = claveReto(k), x = origen[k];
    if (!c || !x || typeof x !== 'object') return;
    retos[c] = {
      inicio: telFecha_(x.inicio, ahora), dias: telDias_(x.dias).slice(0, 7),
      activo: telEntero_(x.activo, 3600), teoria_veces: telEntero_(x.teoria_veces, 100), teoria_seg: telEntero_(x.teoria_seg, 3600),
      teclas: telEntero_(x.teclas, 50000), pegados: telEntero_(x.pegados, 200), pegado_car: telEntero_(x.pegado_car, 200000),
      textos: (Array.isArray(x.textos) ? x.textos : []).slice(0, 20).map(function (t) { return String(t == null ? '' : t).slice(0, TELEMETRIA_TEXTO_FRAGMENTO); }).filter(String)
    };
  });
  var intentos = (Array.isArray(lote.intentos) ? lote.intentos : []).slice(0, 100).map(function (x) {
    x = x && typeof x === 'object' ? x : {};
    var c = claveReto(x.reto), p = Number(x.puntos);
    if (!c) return null;
    return { n: telEntero_(x.n, 999999999), clave: c, indice: claves.indexOf(c), fecha: telFecha_(x.fecha, ahora),
      puntos: x.puntos !== null && x.puntos !== undefined && x.puntos !== '' && !isNaN(p) ? Math.max(0, Math.min(1, p)) : (x.ok ? 1 : 0),
      respuesta: textoSeguro_(x.respuesta, TELEMETRIA_RESPUESTA) };
  }).filter(Boolean);
  return { id: id, sesion: id.slice(0, id.lastIndexOf('-')), retos: retos, intentos: intentos };
}

/** Fila vacía de TELEMETRIA (como objeto). */
function filaTelemetriaVacia_(aluId, rec, indice) {
  return { alu_id: aluId, rec_id: rec, reto: String(indice), inicio: '', intentos: '0', pista1: '', pista2: '', teoria_veces: '0', teoria_seg: '0',
    teclas: '0', pegados: '0', pegado_car: '0', texto_pegado: '[]', activo_seg: '0', dias: '[]', lotes: '[]', actualizado: '' };
}

/** Añade los días a la lista guardada (sin repetir, ordenados, como mucho TELEMETRIA_DIAS). */
function unirDias_(guardados, nuevos) {
  return telDias_(json_(guardados, []).concat(nuevos)).sort().slice(-TELEMETRIA_DIAS);
}

/**
 * Suma una parte de un lote (un reto) a su fila. Devuelve la fila nueva, o null si ese lote ya estaba sumado.
 * Texto pegado: cada trozo hasta TELEMETRIA_TEXTO_FRAGMENTO y en total hasta TELEMETRIA_TEXTO_RETO por reto (lo que
 * no cabe se recorta); pegado_car sigue contando todos los caracteres pegados.
 */
function sumarTelemetria_(fila, parte, intentos, loteId, ahoraIso) {
  var lotes = json_(fila.lotes, []);
  if (!Array.isArray(lotes)) lotes = [];
  if (lotes.indexOf(loteId) >= 0) return null;
  var o = Object.assign({}, fila), n = function (k) { return Number(o[k]) || 0; };
  var inicios = [o.inicio, parte ? parte.inicio : ''].concat(intentos.map(function (x) { return x.fecha; })).filter(String).sort();
  o.inicio = inicios[0] || ahoraIso;
  o.intentos = String(n('intentos') + intentos.length);
  var dias = intentos.map(function (x) { return localDe_(x.fecha).fecha; });
  if (parte) {
    ['teoria_veces', 'teoria_seg', 'teclas', 'pegados', 'pegado_car'].forEach(function (k) { o[k] = String(n(k) + parte[k]); });
    o.activo_seg = String(n('activo_seg') + parte.activo);
    dias = dias.concat(parte.dias);
    var textos = json_(o.texto_pegado, []), usado = 0;
    if (!Array.isArray(textos)) textos = [];
    textos.forEach(function (t) { usado += String(t.t || '').length; });
    parte.textos.forEach(function (t) {
      var cabe = TELEMETRIA_TEXTO_RETO - usado;
      if (cabe <= 0) return;
      var trozo = t.slice(0, cabe);
      textos.push({ f: ahoraIso, t: trozo, recortado: trozo.length < t.length || undefined });
      usado += trozo.length;
    });
    o.texto_pegado = JSON.stringify(textos);
  }
  o.dias = JSON.stringify(unirDias_(o.dias, dias));
  lotes.push(loteId);
  o.lotes = JSON.stringify(lotes.slice(-TELEMETRIA_LOTES));
  o.actualizado = ahoraIso;
  return o;
}

/** Lote limpio → filas de TELEMETRIA y de INTENTOS. Dentro de conBloqueo_. bloq: retos en modo práctica (no suman). */
function guardarLoteTelemetria_(aluId, rec, l, bloq) {
  var ahoraIso = new Date(ahoraMs_()).toISOString(), claves = clavesRetos_(rec), porClave = {};
  /* Columna «reto»: el índice de los retos del lab; el reto_id («RP-…») de los retos propios */
  var retoFila = function (c) { var i = claves.indexOf(c); return i >= 0 ? String(i) : c; };
  Object.keys(l.retos).forEach(function (c) { porClave[c] = { parte: l.retos[c], intentos: [] }; });
  l.intentos.forEach(function (x) { (porClave[x.clave] = porClave[x.clave] || { parte: null, intentos: [] }).intentos.push(x); });
  var ignorados = Object.keys(porClave).filter(function (c) { return bloq.hasOwnProperty(c); });
  /* Solo las filas de estos retos (no toda la hoja: estamos dentro del bloqueo) */
  var mias = {}, quiero = Object.keys(porClave).filter(function (c) { return !bloq.hasOwnProperty(c); })
    .map(function (c) { return { alu_id: aluId, rec_id: rec, reto: retoFila(c) }; });
  buscarFilas_('TELEMETRIA', ['alu_id', 'rec_id', 'reto'], quiero).forEach(function (f) { if (f) mias[f.reto] = f; });
  var filas = [], nuevosIntentos = [], duplicado = false;
  Object.keys(porClave).forEach(function (c) {
    if (bloq.hasOwnProperty(c)) return;
    var i = retoFila(c), x = porClave[c];
    var fila = sumarTelemetria_(mias[i] || filaTelemetriaVacia_(aluId, rec, i), x.parte, x.intentos, l.id, ahoraIso);
    if (!fila) { duplicado = true; return; }
    filas.push(fila);
    x.intentos.forEach(function (it) {
      nuevosIntentos.push({ intento_id: 'T-' + l.sesion + '.' + it.n, alu_id: aluId, rec_id: rec + ':' + i, fecha: it.fecha,
        respuesta: it.respuesta, puntos: String(it.puntos).replace('.', ','), feedback: '', corregido_por: 'lab', revisado_docente: '' });
    });
  });
  guardarFilas_('TELEMETRIA', ['alu_id', 'rec_id', 'reto'], filas);
  guardarFilas_('INTENTOS', ['intento_id'], nuevosIntentos);
  return { lote: l.id, retos: filas.length, intentos: nuevosIntentos.length, duplicado: duplicado, ignorados: ignorados };
}

/** Lote de telemetría de un lab (alumnado, y docente en el Taller). Nunca devuelve lo guardado. */
function aulaTelemetria(rec, lote, grupoId) {
  exigirAlumno_();
  rec = idSeguro_(rec);
  if (labsTelemetria_().indexOf(rec) < 0) throw new Error('Laboratorio desconocido.');
  var yo = alumnoEn_(rec, grupoId);
  /* Retos propios («RP-…»): solo si el lote trae alguno, se mira cuáles le salen en el lab (RetosPropios.gs) */
  var conPropios = lote && typeof lote === 'object' && [].concat(Object.keys(lote.retos && typeof lote.retos === 'object' ? lote.retos : {}),
    (Array.isArray(lote.intentos) ? lote.intentos : []).map(function (x) { return x && x.reto; })).some(function (k) { return RE_RETO_PROPIO_ID.test(String(k)); });
  var l = loteTelemetria_(rec, lote, ahoraMs_(), conPropios ? idsRetosPropiosLab_(yo, rec) : null);
  var bloq = retosBloqueados_(yo.alu_id, yo.grupo_id, rec);
  return conBloqueo_(function () { return guardarLoteTelemetria_(yo.alu_id, rec, l, bloq); });
}

/** Pista 1 o 2 recién abierta (desde aulaRecurso, dentro de su bloqueo): anota su primera fecha, el inicio y el día. */
function anotarPistaTelemetria_(aluId, rec, clave, n) {
  var i = clavesRetos_(rec).indexOf(String(clave));
  if (i < 0 || (n !== 1 && n !== 2)) return;
  var ahoraIso = new Date(ahoraMs_()).toISOString();
  var o = buscarFila_('TELEMETRIA', ['alu_id', 'rec_id', 'reto'], { alu_id: aluId, rec_id: rec, reto: String(i) }) || filaTelemetriaVacia_(aluId, rec, i);
  if (o['pista' + n]) return;
  o['pista' + n] = ahoraIso;
  if (!o.inicio || o.inicio > ahoraIso) o.inicio = ahoraIso;
  o.dias = JSON.stringify(unirDias_(o.dias, [hoyLocal_()]));
  o.actualizado = ahoraIso;
  delete o._fila;
  guardarFila_('TELEMETRIA', ['alu_id', 'rec_id', 'reto'], o);
}

/**
 * Telemetría de un alumno en un lab, reto a reto (solo docente; incluye el texto pegado).
 * [{ reto, clave, titulo, inicio, intentos, pista1, pista2, teoria_veces, teoria_seg, teclas, pegados, pegado_car,
 *    texto_pegado: [{ f, t, recortado? }], activo_seg, dias: [...], n_dias, actualizado }]
 */
function telemetriaAlumno(aluId, rec) {
  exigirDocente_();
  aluId = idSeguro_(aluId); rec = idSeguro_(rec);
  if (labsTelemetria_().indexOf(rec) < 0) throw new Error('Laboratorio desconocido.');
  var claves = clavesRetos_(rec), nombres = CATALOGO[rec].nombres || [];
  /* Las filas de los retos propios (reto «RP-…») no van aquí: no son retos del lab */
  return leer_('TELEMETRIA').filter(function (f) { return f.alu_id === aluId && f.rec_id === rec && /^\d+$/.test(String(f.reto)); }).map(function (f) {
    var i = Number(f.reto), dias = json_(f.dias, []), num = function (k) { return Number(f[k]) || 0; };
    return { reto: i, clave: claves[i] || '', titulo: nombres[i] || '', inicio: f.inicio, intentos: num('intentos'), pista1: f.pista1, pista2: f.pista2,
      teoria_veces: num('teoria_veces'), teoria_seg: num('teoria_seg'), teclas: num('teclas'), pegados: num('pegados'), pegado_car: num('pegado_car'),
      texto_pegado: json_(f.texto_pegado, []), activo_seg: num('activo_seg'), dias: dias, n_dias: dias.length, actualizado: f.actualizado };
  }).sort(function (a, b) { return a.reto - b.reto; });
}

/**
 * Recolector del navegador (va detrás del puente en Linux, von Neumann y Python, nunca en defensa). Los labs avisan con
 * window.__aulaTel.reto(clave) al abrir un reto (null al salir), .intento(clave, ok, respuesta, puntos?) en cada
 * «Comprobar» y .teoria(true | false) al abrir o cerrar la teoría. Teclas, pegados, tiempo activo y días los cuenta
 * solo, para el reto abierto (teclas y pegados, solo en campos donde se escribe: input, textarea o editable; así no
 * cuentan, por ejemplo, el espacio o las flechas al pasar diapositivas). Escucha en captura y sin preventDefault, así
 * que no cambia el deshacer ni el autocompletado de los labs. Cada minuto (y al ocultar o cerrar la página) manda un lote; el lote pendiente se guarda
 * en el localStorage y se reenvía hasta que el servidor responde (el servidor no lo suma dos veces).
 * También pinta arriba el aviso de que se registra.
 */
function telemetriaJs_() {
  return [
    '(function () {',
    '  var run = window.__aulaRun, rec = window.__aulaRec, grupo = window.__aulaGrupo || "";',
    '  if (!run || !rec || window.__aulaDefensa) return;',
    '  var LS = null; try { LS = window.localStorage; } catch (e) { LS = null; }',
    '  var guardarLS = Storage.prototype.setItem, borrarLS = Storage.prototype.removeItem;',
    '  var PRE = "aula-tel-" + rec + "-", sesion = Date.now().toString(36) + Math.random().toString(36).slice(2, 8), seq = 0, nInt = 0;',
    '  var acum = { retos: {}, intentos: [] }, actual = null, teoria = false, ultimo = Date.now(), enVuelo = false, memoria = {};',
    '  var MAXF = ' + TELEMETRIA_TEXTO_FRAGMENTO + ';',
    '  function dos(n) { return (n < 10 ? "0" : "") + n; }',
    '  function hoy() { var d = new Date(); return d.getFullYear() + "-" + dos(d.getMonth() + 1) + "-" + dos(d.getDate()); }',
    '  function libre(c) { return c !== null && !(window.__aulaBloqueado && window.__aulaBloqueado(c)); }',
    '  function R(c) { var x = acum.retos[c]; if (!x) x = acum.retos[c] = { inicio: new Date().toISOString(), dias: [], activo: 0, teoria_veces: 0, teoria_seg: 0, teclas: 0, pegados: 0, pegado_car: 0, textos: [] };',
    '    var h = hoy(); if (x.dias.indexOf(h) < 0) x.dias.push(h); return x; }',
    '  window.__aulaTel = {',
    '    reto: function (c) { actual = c === null || c === undefined || c === "" ? null : String(c); ultimo = Date.now(); if (libre(actual)) R(actual); },',
    '    intento: function (c, ok, respuesta, puntos) { c = String(c); if (!libre(c)) return; R(c);',
    '      acum.intentos.push({ n: ++nInt, reto: c, ok: !!ok, puntos: typeof puntos === "number" ? puntos : null, respuesta: String(respuesta === undefined || respuesta === null ? "" : respuesta).slice(0, 500), fecha: new Date().toISOString() }); },',
    '    teoria: function (abierta) { abierta = !!abierta; if (abierta && !teoria && libre(actual)) R(actual).teoria_veces++; teoria = abierta; ultimo = Date.now(); },',
    '    enviar: function () { enviar(); }',
    '  };',
    '  ["pointerdown", "wheel", "touchstart", "input", "scroll"].forEach(function (t) { document.addEventListener(t, function () { ultimo = Date.now(); }, true); });',
    '  function escribe(e) { var t = e.target; if (!t || !t.tagName) return true; return /^(INPUT|TEXTAREA)$/.test(t.tagName) || !!t.isContentEditable; }',
    '  document.addEventListener("keydown", function (e) { ultimo = Date.now();',
    '    if (libre(actual) && escribe(e) && !e.ctrlKey && !e.metaKey && !e.altKey && e.key && (e.key.length === 1 || e.key === "Enter")) R(actual).teclas++; }, true);',
    '  document.addEventListener("paste", function (e) { ultimo = Date.now(); if (!libre(actual) || !escribe(e)) return;',
    '    var t = ""; try { t = e.clipboardData ? e.clipboardData.getData("text") : ""; } catch (x) { t = ""; }',
    '    if (!t) return; var x = R(actual); x.pegados++; x.pegado_car += t.length; if (x.textos.length < 20) x.textos.push(t.slice(0, MAXF)); }, true);',
    /* Tiempo activo: cada 5 s con la página a la vista y algo hecho en el último minuto */
    '  setInterval(function () { if (document.visibilityState !== "visible" || Date.now() - ultimo > 60000 || !libre(actual)) return;',
    '    var x = R(actual); x.activo += 5; if (teoria) x.teoria_seg += 5; }, 5000);',
    '  function pendientes() { var l = []; if (!LS) return Object.keys(memoria);',
    '    for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (k && k.indexOf(PRE) === 0) l.push(k); } return l.sort(); }',
    '  function leerP(k) { if (!LS) return memoria[k] || null; try { return JSON.parse(LS.getItem(k)); } catch (e) { return null; } }',
    '  function ponerP(k, v) { if (!LS) { memoria[k] = v; return; } try { guardarLS.call(LS, k, JSON.stringify(v)); } catch (e) { memoria[k] = v; } }',
    '  function quitarP(k) { delete memoria[k]; if (LS) { try { borrarLS.call(LS, k); } catch (e) {} } }',
    /* Un reto recién abierto aún no tiene nada que contar: solo se manda si hay algo más que el inicio */
    '  function hayAlgo() { if (acum.intentos.length) return true;',
    '    return Object.keys(acum.retos).some(function (c) { var x = acum.retos[c]; return x.activo || x.teclas || x.pegados || x.teoria_veces || x.teoria_seg; }); }',
    '  function enviar() {',
    '    if (enVuelo) return;',
    '    if (hayAlgo()) {',
    '      var id = sesion + "-" + (++seq); ponerP(PRE + sesion + "-" + dos(seq), { id: id, retos: acum.retos, intentos: acum.intentos, fallos: 0 });',
    '      acum = { retos: {}, intentos: [] };',
    '    }',
    '    var k = pendientes()[0]; if (!k) return; var lote = leerP(k); if (!lote || !lote.id) { quitarP(k); return; }',
    '    enVuelo = true;',
    '    run.withSuccessHandler(function () { enVuelo = false; quitarP(k); })',
    '      .withFailureHandler(function () { enVuelo = false; lote.fallos = (lote.fallos || 0) + 1; if (lote.fallos >= 10) quitarP(k); else ponerP(k, lote); })',
    '      .aulaTelemetria(rec, { id: lote.id, retos: lote.retos, intentos: lote.intentos }, grupo);',
    '  }',
    '  setInterval(enviar, 60000);',
    '  setTimeout(enviar, 4000);',
    '  document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden") enviar(); });',
    '  window.addEventListener("pagehide", enviar);',
    /* Aviso visible: completo la primera vez; con «Entendido» queda en una línea que se puede volver a abrir */
    '  function aviso() {',
    '    var visto = false; try { visto = !!(LS && LS.getItem("aula-tel-visto")); } catch (e) { visto = false; }',
    '    var caja = document.createElement("div"); caja.id = "aula-telemetria"; caja.setAttribute("role", "note");',
    '    caja.setAttribute("style", "margin:6px auto;width:min(620px,calc(100% - 16px));box-sizing:border-box;background:#eef3fd;color:#1f3a68;border:1px solid #b9cdf3;border-radius:12px;padding:4px 10px;font:13px system-ui,sans-serif");',
    '    var corto = document.createElement("button"), largo = document.createElement("div"), ok = document.createElement("button");',
    '    corto.textContent = "📊 Este lab anota cómo trabajas los retos · ver qué";',
    '    corto.setAttribute("style", "font:inherit;border:0;background:none;color:inherit;cursor:pointer;padding:0;text-align:left");',
    '    largo.textContent = "📊 Este lab anota cómo trabajas cada reto: cuándo empiezas, los intentos, las pistas, si miras la teoría, el tiempo que le dedicas, en cuántos días, las teclas que pulsas y lo que pegas. Sirve para que tu profesor vea cómo te ha ido y pueda ayudarte. El texto que pegues solo lo ve tu profesor. ";',
    '    ok.textContent = "Entendido";',
    '    ok.setAttribute("style", "font:inherit;font-size:12px;border:1px solid #8fb0ea;border-radius:12px;background:#fff;color:#1f3a68;padding:2px 8px;cursor:pointer");',
    '    largo.appendChild(ok);',
    '    function ver(abierto) { largo.style.display = abierto ? "" : "none"; corto.style.display = abierto ? "none" : ""; }',
    '    corto.onclick = function () { ver(true); };',
    '    ok.onclick = function () { ver(false); try { if (LS) guardarLS.call(LS, "aula-tel-visto", "1"); } catch (e) {} };',
    '    caja.appendChild(corto); caja.appendChild(largo); ver(!visto);',
    '    document.body.insertBefore(caja, document.body.firstChild);',
    '  }',
    '  if (document.body) aviso(); else document.addEventListener("DOMContentLoaded", aviso);',
    '})();'
  ].join('\n');
}
