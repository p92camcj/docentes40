/**
 * Tutor.gs — «Mi profesor particular»: cuota semanal, consumo, conversaciones, llamada a la API de Claude,
 * material de los labs (materialLab_) y, sin IA, las notas y los retos de quien entra (aulaMisNotasYRetos, al final). Sin
 * instrucciones para la IA ni pantallas todavía.
 *
 * Para preguntar, preguntarClaudeTutor_(datos). Por dentro va siempre con conPreguntaTutor_(datos, fn), en tres pasos:
 *   1. Reserva (bloqueo corto): interruptor, función en pruebas «tutor», preguntas de la semana, tope de gasto de todos
 *      y cuántas están contestándose a la vez.
 *   2. fn llama a la IA fuera del bloqueo.
 *   3. Confirma (guarda el mensaje y cambia el coste previsto por el real) o, si fn falla, devuelve la pregunta.
 *
 * TUTOR_CUOTA tiene una fila por seudónimo y semana y otra por semana con alu_id = TOTAL_TUTOR (la suma de todos), para
 * no recorrer la hoja dentro del bloqueo. Quien está en varios grupos tiene un seudónimo en cada uno: su cuota es la suma
 * de todos ellos. En TOTAL, reservas son las llamadas en marcha de todos. La semana es la fecha de su lunes (AAAA-MM-DD),
 * en hora local.
 * Los ajustes están en AJUSTES: tutor_activo, tutor_preguntas_semana, tutor_tope_semana (euros), tutor_modelo y
 * tutor_euros_dolar. Tareas.gs. La clave de la API, solo en la propiedad del script ANTHROPIC_API_KEY.
 */
var TOTAL_TUTOR = 'TOTAL';
/** Euros que se apartan por pregunta mientras contesta la IA, si quien llama no da una previsión mejor. */
var COSTE_PREVISTO_TUTOR = 0.02;
/** Una reserva sin cerrar (la ejecución se cortó) deja de contar a los 10 min; una ejecución dura como mucho 6. */
var RESERVA_TUTOR_MS = 10 * 60 * 1000;
/**
 * Preguntas contestándose a la vez entre todos. La webapp se ejecuta entera con la cuenta del docente y Google permite 30
 * ejecuciones a la vez por cuenta: si la IA las ocupara, el aula se pararía. Una llamada que no se cerró deja libre su
 * hueco a los 2 min (la IA tiene ESPERA_CLAUDE_S segundos para contestar).
 */
var MAX_A_LA_VEZ_TUTOR = 5, HUECO_TUTOR_MS = 2 * 60 * 1000;
var MAX_PREGUNTA_TUTOR = 2000, MAX_RESPUESTA_TUTOR = 20000;
var CLAVES_CUOTA_TUTOR = ['alu_id', 'semana'];

/** Lunes (AAAA-MM-DD, hora local) de la semana de un instante en milisegundos. */
function semanaTutor_(ms) {
  var f = localDe_(ms).fecha, d = new Date(Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)));
  d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
  return d.toISOString().slice(0, 10);
}

function ajustesTutor_() {
  var a = ajustes_(['tutor_activo', 'tutor_preguntas_semana', 'tutor_tope_semana']);
  return { activo: a.tutor_activo === 'sí', preguntas: Number(a.tutor_preguntas_semana), tope: Number(a.tutor_tope_semana) };
}

/** Todos los seudónimos de quien entra, también los de grupos que ha dejado (si no, cambiar de grupo daría más preguntas). */
function seudonimosTutor_(yo) {
  if (yo.docente) return [yo.alu_id];
  var c = correoActivo_();
  return leer_('ALUMNADO').filter(function (a) { return a.correo === c; }).map(function (a) { return a.alu_id; });
}

/** Euros con seis decimales (una pregunta cuesta milésimas); si no es un coste válido, el de por defecto. */
function eurosTutor_(v, defecto) {
  var n = v === '' || v === null || v === undefined ? NaN : Number(v);
  return Math.round((isFinite(n) && n >= 0 ? n : defecto) * 1e6) / 1e6;
}
function tokensTutor_(v) { var n = Math.round(Number(v)); return isFinite(n) && n > 0 ? n : 0; }

/** Reservas sin cerrar de una fila: [{ id, ms, coste }]. */
function reservasTutor_(f) { var r = f ? json_(f.reservas, []) : []; return Array.isArray(r) ? r : []; }
function reservasVivasTutor_(f, ms) { return reservasTutor_(f).filter(function (r) { return ms - r.ms < RESERVA_TUTOR_MS; }); }

/** Las filas de la semana: { mias: [fila o null, en el orden de ids], total, usadas (con las reservas vivas), gasto }. */
function consumoTutor_(ids, semana, ms) {
  var filas = buscarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, ids.concat([TOTAL_TUTOR]).map(function (id) { return { alu_id: id, semana: semana }; }));
  var total = filas.pop();
  return { mias: filas, total: total, gasto: eurosTutor_(total && total.coste, 0),
    usadas: filas.reduce(function (n, f) { return n + (f ? tokensTutor_(f.usadas) + reservasVivasTutor_(f, ms).length : 0); }, 0) };
}

/** Cómo va la semana de quien entra (solo lee): { activo, limite, usadas, quedan, hay_presupuesto, semana }. */
function cuotaTutor_() {
  var yo = exigirAlumno_();
  exigirBeta_('tutor');
  var a = ajustesTutor_(), ms = ahoraMs_(), semana = semanaTutor_(ms), c = consumoTutor_(seudonimosTutor_(yo), semana, ms);
  return { activo: a.activo, limite: a.preguntas, usadas: c.usadas, quedan: Math.max(0, a.preguntas - c.usadas),
    hay_presupuesto: c.gasto < a.tope, semana: semana };
}

/**
 * Aparta una pregunta y su coste previsto antes de llamar a la IA. Lanza un error en claro si está apagado, si no le
 * quedan preguntas o si se pasaría del tope de todos. Devuelve la reserva { id, alu_id, semana, quedan }.
 */
function reservarPreguntaTutor_(costePrevisto) {
  var yo = exigirAlumno_();
  exigirBeta_('tutor');
  var a = ajustesTutor_();
  if (!a.activo) throw new Error('El profesor particular está apagado ahora mismo.');
  var ids = seudonimosTutor_(yo), previsto = eurosTutor_(costePrevisto, COSTE_PREVISTO_TUTOR);
  return conBloqueo_(function () {
    var ms = ahoraMs_(), semana = semanaTutor_(ms), c = consumoTutor_(ids, semana, ms);
    if (c.usadas >= a.preguntas) throw new Error('Ya has usado tus ' + a.preguntas + ' preguntas de esta semana. El lunes tendrás más.');
    /* Lo apartado por otras preguntas en marcha ya está en el gasto: el tope no se pasa aunque lleguen varias a la vez */
    if (eurosTutor_(c.gasto + previsto, 0) > a.tope) throw new Error('El profesor particular ha llegado a su límite de esta semana para toda la clase. Vuelve a estar el lunes.');
    var enMarcha = reservasTutor_(c.total).filter(function (r) { return ms - r.ms < HUECO_TUTOR_MS; });
    if (enMarcha.length >= MAX_A_LA_VEZ_TUTOR) throw errorTutor_('saturado');
    var mia = c.mias[ids.indexOf(yo.alu_id)], id = 'TM-' + aleatorio_(10), ahora = new Date(ms).toISOString();
    guardarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, [
      { alu_id: yo.alu_id, semana: semana, usadas: tokensTutor_(mia && mia.usadas), coste: eurosTutor_(mia && mia.coste, 0),
        reservas: JSON.stringify(reservasVivasTutor_(mia, ms).concat([{ id: id, ms: ms, coste: previsto }])), actualizado: ahora },
      { alu_id: TOTAL_TUTOR, semana: semana, usadas: tokensTutor_(c.total && c.total.usadas), coste: eurosTutor_(c.gasto + previsto, 0),
        reservas: JSON.stringify(enMarcha.concat([{ id: id, ms: ms }])), actualizado: ahora }
    ]);
    return { id: id, alu_id: yo.alu_id, semana: semana, quedan: a.preguntas - c.usadas - 1 };
  });
}

/**
 * Cierra una reserva, siempre en la semana en que se hizo. Con mensaje, la pregunta cuenta y se guarda; sin él, se
 * devuelve. El coste previsto se cambia por el real (sin dato: el previsto si hay mensaje, 0 si no). Repetirlo no cambia
 * nada: devuelve false si la reserva ya no está.
 */
function cerrarReservaTutor_(reserva, coste, mensaje) {
  return conBloqueo_(function () {
    var ms = ahoraMs_(), c = consumoTutor_([reserva.alu_id], reserva.semana, ms), mia = c.mias[0], todas = reservasTutor_(mia);
    var r = todas.filter(function (x) { return x.id === reserva.id; })[0];
    if (!r) return false;
    var real = eurosTutor_(coste, mensaje ? r.coste : 0), suma = mensaje ? 1 : 0, ahora = new Date(ms).toISOString();
    guardarFilas_('TUTOR_CUOTA', CLAVES_CUOTA_TUTOR, [
      { alu_id: reserva.alu_id, semana: reserva.semana, usadas: tokensTutor_(mia.usadas) + suma, coste: eurosTutor_(eurosTutor_(mia.coste, 0) + real, 0),
        reservas: JSON.stringify(todas.filter(function (x) { return x !== r; })), actualizado: ahora },
      { alu_id: TOTAL_TUTOR, semana: reserva.semana, usadas: tokensTutor_(c.total && c.total.usadas) + suma,
        coste: eurosTutor_(c.gasto - r.coste + real, 0), reservas: JSON.stringify(reservasTutor_(c.total).filter(function (x) { return x.id !== reserva.id; })), actualizado: ahora }
    ]);
    if (mensaje) guardarFila_('TUTOR_MENSAJES', ['mensaje_id'], Object.assign({}, mensaje, { mensaje_id: reserva.id, alu_id: reserva.alu_id, semana: reserva.semana, fecha: ahora, coste: real }));
    return true;
  });
}

/**
 * Una pregunta completa: reserva, llama a fn(reserva) fuera del bloqueo y la confirma o la devuelve.
 * d: { lab?, reto?, pregunta, coste_previsto? }. fn devuelve { respuesta, tokens_entrada, tokens_salida, coste (euros) };
 * si lanza un error que aun así ha costado dinero, puede llevarlo en error.coste: la pregunta se devuelve, el gasto no.
 * Devuelve { mensaje_id, respuesta, quedan, guardada }; guardada es false si al final no se pudo escribir (aula ocupada).
 */
function conPreguntaTutor_(d, fn) {
  if (bloqueoTomado_) throw new Error('La IA no se llama dentro del bloqueo.');
  d = d || {};
  var pregunta = String(d.pregunta == null ? '' : d.pregunta).trim();
  if (!pregunta) throw new Error('Escribe tu pregunta.');
  if (pregunta.length > MAX_PREGUNTA_TUTOR) throw new Error('La pregunta es demasiado larga (como mucho ' + MAX_PREGUNTA_TUTOR + ' caracteres).');
  var mensaje = { rec_id: d.lab ? idSeguro_(d.lab) : '', reto: textoSeguro_(d.reto, 40), pregunta: textoSeguro_(pregunta, MAX_PREGUNTA_TUTOR + 1) };
  var reserva = reservarPreguntaTutor_(d.coste_previsto), r;
  try {
    r = fn(reserva) || {};
    if (!String(r.respuesta == null ? '' : r.respuesta).trim()) {
      var vacia = new Error('El profesor particular no ha contestado. Vuelve a intentarlo.');
      vacia.coste = r.coste;
      throw vacia;
    }
  } catch (e) {
    /* Si tampoco se puede devolver ahora, la reserva caduca sola; el error que importa es el de la IA */
    try { cerrarReservaTutor_(reserva, e && e.coste, null); } catch (x) { Logger.log('Tutor: reserva sin devolver · ' + (x && x.message || x)); }
    throw e;
  }
  Object.assign(mensaje, { respuesta: textoSeguro_(r.respuesta, MAX_RESPUESTA_TUTOR), tokens_entrada: tokensTutor_(r.tokens_entrada), tokens_salida: tokensTutor_(r.tokens_salida) });
  var guardada = false;
  /* La respuesta ya está pagada: se entrega aunque no se pueda guardar (el coste previsto sigue contando en el total) */
  try { guardada = cerrarReservaTutor_(reserva, r.coste, mensaje); } catch (x) { Logger.log('Tutor: respuesta sin guardar · ' + (x && x.message || x)); }
  return { mensaje_id: reserva.id, respuesta: String(r.respuesta), quedan: reserva.quedan, guardada: guardada };
}

/* ---------- API de Claude (Anthropic) ---------- */
/*
 * Precios, condiciones de uso con menores y coste por pregunta: LEEME.md, «Profesor particular». La clave no sale de
 * configClaudeTutor_ y la cabecera de la llamada: ni en errores, ni en registros, ni en hojas.
 */
var URL_CLAUDE = 'https://api.anthropic.com/v1/messages', VERSION_CLAUDE = '2023-06-01';
/**
 * Dólares por millón de tokens (platform.claude.com, 24-12-2026). Haiku 5.5 cuesta 5 veces más si se le mandan más de
 * 100.000 tokens: MAX_ENTRADA_CLAUDE no deja llegar.
 */
var PRECIOS_TUTOR = {
  'claude-haiku-5-5': { entrada: 0.10, salida: 0.50 },
  'claude-sonnet-5-6': { entrada: 2, salida: 10 }
};
/** Bytes que se mandan como mucho (instrucciones, conversación y pregunta). Un token es al menos un byte: son también los tokens máximos. */
var MAX_ENTRADA_CLAUDE = 60000;
/** Lo que añade la API al texto (marcas de cada mensaje), con holgura. */
var TOKENS_EXTRA_CLAUDE = 1000;
/** Tokens de la respuesta como mucho, con lo que el modelo piensa antes de contestar (también se cobra). */
var MAX_SALIDA_CLAUDE = 3000;
var ESPERA_CLAUDE_S = 60;

/** Lo que ve quien pregunta en cada fallo. El detalle técnico, sin textos ni clave, en la propiedad TUTOR_ULTIMO_FALLO. */
var ERRORES_TUTOR = {
  sin_clave: 'El profesor particular todavía no está conectado: falta la clave. Díselo a tu profesor o profesora.',
  clave: 'El profesor particular no puede conectarse: la clave o el modelo no valen. Díselo a tu profesor o profesora.',
  saldo: 'El profesor particular se ha quedado sin saldo. Díselo a tu profesor o profesora.',
  saturado: 'Hay demasiadas preguntas a la vez. Espera un minuto y vuelve a intentarlo: esta no te ha contado.',
  lento: 'El profesor particular está tardando demasiado. Vuelve a intentarlo dentro de un rato: esta pregunta no te ha contado.',
  rechazo: 'El profesor particular no puede contestar a eso. Prueba a preguntarlo de otra forma.',
  largo: 'La conversación es demasiado larga. Empieza una nueva.',
  fallo: 'El profesor particular no funciona ahora mismo. Vuelve a intentarlo dentro de un rato: esta pregunta no te ha contado.'
};
/** Error en claro con su código (una clave de ERRORES_TUTOR) y, si se ha gastado o puede haberse gastado algo, su coste en euros. */
function errorTutor_(codigo, coste) {
  var e = new Error(ERRORES_TUTOR[codigo]);
  e.codigo = codigo;
  e.coste = coste || 0;
  return e;
}

/** { clave ('' si falta), modelo, precio, cambio }. No guardarlo ni registrarlo: lleva la clave. */
function configClaudeTutor_() {
  var a = ajustes_(['tutor_modelo', 'tutor_euros_dolar']);
  return { clave: String(PropertiesService.getScriptProperties().getProperty('ANTHROPIC_API_KEY') || '').trim(),
    modelo: a.tutor_modelo, precio: PRECIOS_TUTOR[a.tutor_modelo], cambio: Number(a.tutor_euros_dolar) };
}

/** Euros que cuestan esos tokens con el modelo y el cambio de cfg. */
function costeClaude_(cfg, entrada, salida) {
  return eurosTutor_((entrada * cfg.precio.entrada + salida * cfg.precio.salida) / 1e6 * cfg.cambio, 0);
}

/** Bytes de un texto en UTF-8 (un emoji cuenta 6 en vez de 4: nunca de menos). */
function bytesTutor_(t) { return String(t).replace(/[\u0080-\u07ff]/g, 'xx').replace(/[\u0800-\uffff]/g, 'xxx').length; }

/** Cuerpo de la llamada y lo máximo que puede costar: { cuerpo, maximo (euros) }. Lanza un error si es demasiado largo. */
function peticionClaude_(cfg, sistema, mensajes) {
  var bytes = mensajes.reduce(function (n, m) { return n + bytesTutor_(m.content); }, bytesTutor_(sistema || ''));
  if (bytes > MAX_ENTRADA_CLAUDE) throw errorTutor_('largo');
  var cuerpo = { model: cfg.modelo, max_tokens: MAX_SALIDA_CLAUDE, messages: mensajes };
  if (sistema) cuerpo.system = String(sistema);
  return { cuerpo: cuerpo, maximo: costeClaude_(cfg, bytes + TOKENS_EXTRA_CLAUDE, MAX_SALIDA_CLAUDE) };
}

/** Qué ha pasado, según el código HTTP y el error que devuelve la API. */
function codigoErrorClaude_(http, error) {
  var tipo = error.type, detalle = error.details && error.details.error_code;
  /* Sin saldo: 402, el límite mensual (429 con su código) o el límite puesto en la consola y los créditos agotados (400) */
  if (http === 402 || detalle === 'enforced_spend_limit_reached' || (http === 400 && /credit balance|API usage limits/i.test(error.message || ''))) return 'saldo';
  if (http === 401 || http === 403 || http === 404) return 'clave';
  if (http === 504 || tipo === 'timeout_error') return 'lento';
  if (http === 429 || http === 529) return 'saturado';
  return 'fallo';
}

/** Deja anotado el último fallo para el docente: solo códigos, nunca el mensaje de la API ni lo que se preguntó. */
function anotarFalloClaude_(codigo, http, tipo, peticion) {
  var limpio = function (v) { return String(v || '-').replace(/[^\w-]/g, '').slice(0, 60); };
  var linea = [ahora_(), codigo, 'HTTP ' + limpio(http), limpio(tipo), limpio(peticion)].join(' · ');
  try { PropertiesService.getScriptProperties().setProperty('TUTOR_ULTIMO_FALLO', linea); } catch (e) { Logger.log('Tutor: ' + linea); }
}

/**
 * Una llamada a la API, sin reintentos. p: lo que da peticionClaude_. Devuelve { respuesta, tokens_entrada, tokens_salida,
 * coste (euros) }; si falla, lanza errorTutor_ con lo gastado. Si no se sabe si se ha cobrado (se cortó o tardó), cuenta el máximo.
 */
function claudeTutor_(cfg, p) {
  if (bloqueoTomado_) throw new Error('La IA no se llama dentro del bloqueo.');
  var falla = function (codigo, coste, http, tipo, peticion) { anotarFalloClaude_(codigo, http, tipo, peticion); return errorTutor_(codigo, coste); };
  if (!cfg.clave) throw falla('sin_clave', 0);
  var http, o;
  try {
    var r = UrlFetchApp.fetch(URL_CLAUDE, { method: 'post', contentType: 'application/json', muteHttpExceptions: true, timeoutSeconds: ESPERA_CLAUDE_S,
      headers: { 'x-api-key': cfg.clave, 'anthropic-version': VERSION_CLAUDE }, payload: JSON.stringify(p.cuerpo) });
    http = r.getResponseCode();
    o = json_(r.getContentText(), null) || {};
  } catch (e) {
    /* El texto del error de Google no se enseña ni se guarda: puede llevar partes de la llamada */
    throw falla(/time|tiempo/i.test(e && e.message || '') ? 'lento' : 'fallo', p.maximo, http, 'sin_respuesta');
  }
  if (http !== 200) {
    var error = o.error || {}, codigo = codigoErrorClaude_(http, error);
    throw falla(codigo, codigo === 'lento' ? p.maximo : 0, http, (error.details && error.details.error_code) || error.type, o.request_id);
  }
  var u = o.usage, entrada = 0, salida = 0, coste = p.maximo;
  if (u) {
    /* No se usa la caché de la API; si algún día llegan esos tokens, se cuentan al precio normal */
    entrada = tokensTutor_(u.input_tokens) + tokensTutor_(u.cache_creation_input_tokens) + tokensTutor_(u.cache_read_input_tokens);
    salida = tokensTutor_(u.output_tokens);
    coste = costeClaude_(cfg, entrada, salida);
  }
  if (o.stop_reason === 'refusal') throw falla('rechazo', coste, http, 'refusal', o.id);
  /* El primer bloque puede ser lo que ha pensado, sin texto */
  var texto = (Array.isArray(o.content) ? o.content : []).filter(function (b) { return b && b.type === 'text'; }).map(function (b) { return b.text; }).join('').trim();
  if (!texto) throw falla('fallo', coste, http, 'sin_texto_' + o.stop_reason, o.id);
  if (o.stop_reason === 'max_tokens') texto += '\n\n(La respuesta era muy larga y se ha cortado aquí.)';
  return { respuesta: texto, tokens_entrada: entrada, tokens_salida: salida, coste: coste };
}

/**
 * Una pregunta a Claude de principio a fin (cuota, llamada y conversación guardada). d: { lab?, reto?, pregunta, sistema
 * (instrucciones, sin datos del alumnado), historial?: [{ role: 'user' | 'assistant', content }] (lo anterior, en orden) }.
 * Devuelve lo de conPreguntaTutor_. A la API no va quién pregunta, y los correos y los nombres del alumnado que haya en la
 * pregunta o en el historial van tapados, como en los avisos de GitHub; en la hoja, la pregunta se guarda como se escribió.
 */
function preguntarClaudeTutor_(d) {
  d = d || {};
  var cfg = configClaudeTutor_(), palabras = palabrasNombres_();
  var mensajes = (d.historial || []).concat([{ role: 'user', content: d.pregunta }]).map(function (m) {
    return { role: m.role === 'assistant' ? 'assistant' : 'user', content: tapar_(m.content, palabras) };
  });
  var p = peticionClaude_(cfg, d.sistema, mensajes);
  return conPreguntaTutor_({ lab: d.lab, reto: d.reto, pregunta: d.pregunta, coste_previsto: p.maximo }, function () { return claudeTutor_(cfg, p); });
}

/* ---------- Material de los labs ---------- */
/**
 * Caracteres de materialLab_ si no se pide otro máximo: cabe la teoría entera de cualquier lab de hoy (la de Python, unos
 * 20.000) y deja sitio para las instrucciones y la conversación en MAX_ENTRADA_CLAUDE.
 */
var MAX_MATERIAL_TUTOR = 24000;

/**
 * Teoría y enunciados de un lab, en texto, para dárselos a la IA. d: { lab, reto? (índice desde 0 o, en Python, su id),
 * sesion? (del lab; solo sin reto), max? (caracteres; 1.000 como poco) }.
 *   - Con reto: su enunciado y los apartados de la teoría que recomienda su pista 1.
 *   - Sin reto: los títulos de los retos y la teoría, entera o de esa sesión.
 * Un apartado que no cabe no se corta: se queda fuera y se dice su título. Devuelve null si el lab no tiene material (la
 * reflexión, los labs propios). No mira si el alumno tiene abierto el lab: eso, quien la llama.
 *
 * Sale de R_material.html, que genera desplegar.js a partir de las páginas de los labs (herramientas/material-labs.js): no
 * lleva soluciones, pistas, retos gemelos ni preguntas de las defensas.
 */
function materialLab_(d) {
  var lab = String(d.lab), cfg = CATALOGO.hasOwnProperty(lab) ? CATALOGO[lab] : null;
  if (!cfg || !cfg.retos) return null;
  var todo = JSON.parse(HtmlService.createTemplateFromFile('R_material').getRawContent());
  if (!todo.hasOwnProperty(lab)) return null;
  var m = todo[lab], max = Math.max(1000, Number(d.max) || MAX_MATERIAL_TUTOR), cabeza, apartados;
  if (d.reto !== undefined && d.reto !== null && d.reto !== '') {
    var id = String(d.reto), i = (cfg.ids || []).indexOf(id);
    if (i < 0 && /^\d+$/.test(id)) i = Number(id);
    var r = m.retos[i];
    if (!r) throw new Error('Ese reto no existe.');
    cabeza = 'Lab «' + cfg.titulo + '», reto ' + (i + 1) + ': ' + r.t + '\n' + r.x;
    apartados = r.teoria.map(function (n) { return m.teoria[n]; });
  } else {
    var deSesion = function (a) { return !d.sesion || a.s === Number(d.sesion); };
    cabeza = 'Lab «' + cfg.titulo + '»' + (d.sesion ? ', sesión ' + Number(d.sesion) : '') + '. Retos:\n' +
      m.retos.map(function (x, n) { return deSesion(x) ? (n + 1) + '. ' + x.t : ''; }).filter(Boolean).join('\n');
    apartados = m.teoria.filter(deSesion);
  }
  /* aviso: sitio para decir qué se ha quedado fuera */
  var aviso = 300, texto = cabeza.slice(0, max - aviso), fuera = [];
  apartados.forEach(function (a) {
    var t = '\n\n## ' + a.t + '\n' + a.x;
    if (texto.length + t.length <= max - aviso) texto += t; else fuera.push('«' + a.t + '»');
  });
  return texto + (fuera.length ? ('\n\n(No cabe la teoría de: ' + fuera.join(', ')).slice(0, aviso - 2) + '.)' : '');
}

/* ---------- Notas y retos de quien pregunta (sin IA) ---------- */
/**
 * Global: cómo va quien está conectado, para «Mi profesor particular». Solo lee: ni gasta cuota ni llama a la IA, así que
 * también funciona con el profesor particular apagado. No admite parámetros: siempre la cuenta conectada, nunca un alu_id.
 *
 * No calcula nada por su cuenta: junta notasAlumno_, los valores de Pistas.gs, informesAlumno_ y resultadosDefensaAlumno_,
 * una entrada por grupo (materia), sin mezclarlas:
 * [{ grupo_id, grupo, labs: [labEstadoTutor_], publicadas, aviso ('' si están publicadas), notas (la entrada de notasAlumno_
 *    con el texto entero de cada criterio, o null), informes: [los devueltos], defensas: [las publicadas] }]
 *
 * labs va siempre. Las notas de la materia, de los criterios y de cada sesión de un lab, solo si el grupo las tiene
 * publicadas (GRUPOS.alumnos_ven_notas). Los informes y las defensas se publican aparte: van como los ve en su portada.
 */
function aulaMisNotasYRetos() {
  var yo = exigirAlumno_();
  exigirBeta_('tutor');
  return conLecturaGuardada_(function () {
    var filas = (yo.docente ? [yo] : alumnosActuales_()).filter(function (f) { return f.grupo_id; });
    var notas = notasAlumno_(yo), informes = informesAlumno_(yo), defensas = resultadosDefensaAlumno_(yo);
    var grupos = leer_('GRUPOS'), sesiones = leer_('SESIONES'), aperturas = leer_('APERTURAS'), progreso = leer_('PROGRESO'), entregas = leer_('ENTREGAS');
    var costes = costesPistas_(), textos = {};
    leer_('CRITERIOS').forEach(function (c) { if (c.codigo && !textos[c.codigo]) textos[c.codigo] = c.texto; });
    var conTexto = function (c) { return Object.assign({}, c, { texto: textos[c.criterio] || '' }); };
    return filas.map(function (f) {
      var delGrupo = function (x) { return x.grupo_id === f.grupo_id; }, suyo = function (x) { return x.alu_id === f.alu_id; };
      var g = grupos.filter(delGrupo)[0], n = notas.filter(delGrupo)[0] || null, inf = informes.filter(delGrupo)[0];
      var mio = progreso.filter(suyo), misEntregas = entregas.filter(suyo), nombre = g ? g.nombre : '';
      /* Los labs de las sesiones abiertas alguna vez en el grupo y los que ya ha empezado */
      var abiertas = {}, labs = [];
      aperturas.filter(delGrupo).forEach(function (a) { abiertas[a.ses_id] = true; });
      sesiones.forEach(function (s) { if (abiertas[s.ses_id]) labs = labs.concat(listaCodigos_(s.recursos)); });
      labs = labs.concat(mio.map(function (p) { return p.rec_id; })).filter(function (rec, i, l) { return l.indexOf(rec) === i && labDe_(rec); });
      /* Sesiones de los labs que cuentan, con los mismos grupos que notasCriteriosAlumno_ */
      var empezadas = n ? sesionesEmpezadas_(f.alu_id, filas.filter(suyo).map(function (x) { return x.grupo_id; })) : {};
      var quien = { alu_id: f.alu_id, grupo_id: f.grupo_id, docente: yo.docente };
      return { grupo_id: f.grupo_id, grupo: nombre,
        labs: labs.map(function (rec) {
          var deLab = function (x) { return x.rec_id === rec; };
          return labEstadoTutor_(quien, rec, mio.filter(deLab)[0], misEntregas.filter(deLab)[0], costes, n ? empezadas[rec] || {} : null);
        }),
        publicadas: !!n, aviso: n ? '' : 'Las notas de «' + nombre + '» todavía no están publicadas.',
        notas: n && Object.assign({}, n, { competencias: n.competencias.map(function (c) { return Object.assign({}, c, { criterios: c.criterios.map(conTexto) }); }),
          sin_competencia: n.sin_competencia.map(conTexto) }),
        informes: inf ? inf.informes : [], defensas: defensas.filter(delGrupo) };
    });
  });
}

/**
 * Cómo lleva un lab: { lab, titulo, superados, total, hecho (labs propios: 'hecho' | 'entregada' | 'test' | ''), entrega (''
 * | 'pendiente' | 'completado'), sesiones, propuestos }.
 *   sesiones: [{ sesion, nota, retos: [{ numero, titulo, superado, valor, texto }] }]; nota, '' si empezadas es null (sin
 *     publicar) o la sesión aún no cuenta. Vacío en los labs propios: de un test se dice cuántas acierta, nunca cuáles.
 *   propuestos: los retos propios que le salen en el lab: [{ titulo, sesion (null: de práctica), cuenta, superado (null: el
 *     aula no lo sabe, solo su navegador), valor ('' si no cuenta) }].
 * p y entrega: sus filas de PROGRESO y ENTREGAS, si las hay.
 */
function labEstadoTutor_(quien, rec, p, entrega, costes, empezadas) {
  var cfg = labDe_(rec), d = json_(p && p.datos_json, {}) || {}, conRetos = labsConPistas_().indexOf(rec) >= 0;
  var r = { lab: rec, titulo: tituloRecurso_(rec), superados: conRetos ? retosDe_(d, cfg) : cfg.retos && p ? Number(p.retos) || 0 : 0, total: cfg.retos || 0,
    hecho: cfg.propio ? hechoEnLabPropio_(d) : '', entrega: entrega ? entrega.estado || 'pendiente' : '', sesiones: [], propuestos: [] };
  if (!conRetos) return r;
  var valor = function (k) { return redondeoNota_(valorRetoDatos_(d, rec, k, costes), 2); };
  var propios = propiosQueCuentan_(quien.alu_id, rec, d), cuentan = idsPropiosSesion_(propios);
  var notas = p && empezadas ? notasSesionesDatos_(d, rec, costes, propios) : [], claves = clavesRetos_(rec);
  r.sesiones = tramosSesiones_(rec).map(function (t, s) {
    return { sesion: s + 1, nota: notas.length && empezadas[s] ? coma_(notas[s]) : '', retos: claves.slice(t.de, t.a).map(function (k, i) {
      var v = valor(k);
      return { numero: t.de + i + 1, titulo: nombreReto_(rec, t.de + i), superado: superado_(d, cfg, k), valor: coma_(v), texto: textoValor_(v) };
    }) };
  });
  r.propuestos = filasRetosPropiosLab_(quien, rec).map(function (x) {
    var id = x.fila.reto_id, cuenta = cuentan.indexOf(id) >= 0;
    return { titulo: x.fila.titulo, sesion: x.sesion, cuenta: cuenta,
      superado: x.tipo === 'sesion' && LAB_PROPIOS_EN_NOTA[rec] ? superado_(d, cfg, id) : null, valor: cuenta ? coma_(valor(id)) : '' };
  });
  return r;
}
