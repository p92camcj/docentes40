#!/usr/bin/env node
/**
 * tutor-chromium.js — Tarjeta «🎓 Mi profesor particular» de la portada del alumnado en Chrome/Chromium sin interfaz.
 *
 *   node herramientas/tutor-chromium.js [ruta de chrome.exe] [--capturas=carpeta]
 *
 * La página es la que da doGet y cada google.script.run se ejecuta en el Apps Script simulado de probar.js (mismo código del
 * servidor, libro en memoria), como en escrito-chromium.js. La API de Claude es falsa: no se llama a ninguna IA.
 * Hace el recorrido entero a tamaño móvil (360 px) y a tamaño PC (1280 px), a la vez y cada uno con su aula: quién la ve, abrirla, elegir
 * lab y reto, preguntar con espera a la vista, respuesta hostil (HTML) y con código, conversación, «Mis notas», «Mis retos»,
 * error de la IA, corte de conexión, tope semanal, cuota agotada, apagado y defensa en curso.
 * Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const { spawn } = require('child_process');
const { entorno, DOCENTE } = require('./probar.js');

const CAPTURAS = (process.argv.find(a => a.indexOf('--capturas=') === 0) || '').slice(11);
const CHROMES = [process.argv.slice(2).find(a => a.indexOf('--') !== 0), process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PUERTO_CDP = 9341;
const ANA = 'ana@g.educaand.es', BEA = 'bea@g.educaand.es';
const TAMANOS = [['movil', 360, 740], ['pc', 1280, 900]];

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }
async function json(url, op) { const r = await fetch(url, op); return r.json(); }

/* Lo que contesta la IA falsa: HTML, enlaces y código, por si algo se interpretara */
const HOSTIL = ['Fíjate en **qué tipo** de dato devuelve `input()`: siempre es texto.', '', '- <img src=x onerror="window.__hackeado=1"> no es nada', '- <script>window.__hackeado=1</script>', '',
  '```python', 'edad = input("¿Edad? ")', 'print("<b>" + edad + "</b>", ' + '"x" * 80)', '```', '¿Qué pasa si lo sumas consigo mismo?'].join('\n');

/* El aula: Ana en TIC (Python, publicada) y en CDyPC (Linux, sin publicar) con la función habilitada; Bea, sin ella */
function preparar() {
  const { ctx: h, est: e } = entorno();
  h.doGet({ parameter: {} });
  e.alumnos['774'] = [ANA, BEA]; e.alumnos['775'] = [ANA];
  h.anadirGrupo('774', 'TIC I'); h.anadirGrupo('775', 'CDyPC I');
  h.guardarBeta('tutor', ANA, true);
  const f = (hoja, claves, filas) => h.conBloqueo_(() => h.guardarFilas_(hoja, claves, filas));
  f('GRUPOS', ['grupo_id'], [{ grupo_id: 'G774', nombre: 'TIC I' }, { grupo_id: 'G775', nombre: 'CDyPC I' }]);
  f('SDA', ['sda_id'], [{ sda_id: 'S' }, { sda_id: 'C' }]);
  f('ACTIVIDADES', ['sda_id', 'act'], [{ sda_id: 'S', act: 'A1', criterios: 'TICO.1.1' }, { sda_id: 'C', act: 'A1', criterios: 'CDPC.2.1' }]);
  f('CRITERIOS', ['codigo'], [{ codigo: 'TICO.1.1', ce: '1', texto: 'Identificar los componentes de un ordenador' }, { codigo: 'CDPC.2.1', ce: '2', texto: 'Crear contenidos' }]);
  f('SESIONES', ['ses_id'], [{ ses_id: 'S1', sda_id: 'S', act: 'A1', n: '1', titulo: 'Programar', recursos: 'python' }, { ses_id: 'C1', sda_id: 'C', act: 'A1', n: '1', titulo: 'Terminal', recursos: 'linux,talentland' },
    { ses_id: 'C2', sda_id: 'C', act: 'A1', n: '2', titulo: 'Cerrada', recursos: 'binario' }]);
  f('APERTURAS', ['grupo_id', 'ses_id'], [{ grupo_id: 'G774', ses_id: 'S1', estado: 'abierta' }, { grupo_id: 'G775', ses_id: 'C1', estado: 'abierta' }]);
  const alus = h.leer_('ALUMNADO').filter(a => a.correo === ANA), alu = g => alus.filter(a => a.grupo_id === g)[0].alu_id;
  f('PROGRESO', ['alu_id', 'rec_id'], [{ alu_id: alu('G774'), rec_id: 'python', retos: '2', datos_json: JSON.stringify({ hechos: { hola: '2026-12-01T10:00:00.000Z', saludo: '2026-12-01T10:00:00.000Z' } }) }]);
  h.cambiarGrupo('G774', { alumnos_ven_notas: true });
  h.guardarAjuste_('tutor_activo', 'sí'); h.guardarAjuste_('tutor_preguntas_semana', 5);
  e.props.ANTHROPIC_API_KEY = 'CLAVE-INVENTADA';
  const ia = { vistas: [], sale: null, tarda: 0 };
  ia.bien = texto => ({ http: 200, cuerpo: { id: 'msg_1', stop_reason: 'end_turn', content: [{ type: 'text', text: texto }], usage: { input_tokens: 3000, output_tokens: 800 } } });
  e.claude = cuerpo => { ia.vistas.push(cuerpo); return ia.sale; };
  return { h, e, f, ia, alu };
}

/* El viewport, que en Apps Script lo pone doGet, y google.script.run falso (escrito-chromium.js): cada llamada va a node por la «binding» __srv y vuelve con __resp */
const FALSO = [
  'window.__llamadas = []; window.__pend = {}; window.__n = 0;',
  'function corredorFalso(ok, ko) { return new Proxy({}, { get: function (_, p) {',
  '  if (p === "withSuccessHandler") return function (f) { return corredorFalso(f, ko); };',
  '  if (p === "withFailureHandler") return function (f) { return corredorFalso(ok, f); };',
  '  if (p === "withUserObject") return function () { return corredorFalso(ok, ko); };',
  '  return function () { var id = ++window.__n; window.__pend[id] = { ok: ok, ko: ko }; window.__llamadas.push(p);',
  '    window.__srv(JSON.stringify({ id: id, fn: p, args: Array.prototype.slice.call(arguments) })); }; } }); }',
  'window.__resp = function (id, bien, v) { var x = window.__pend[id]; delete window.__pend[id];',
  '  if (bien) { if (x.ok) x.ok(v); } else if (x.ko) x.ko(v === null ? null : new Error(v)); };',
  'window.google = { script: { run: corredorFalso() } };'
].join('\n');

const todos = [];
function anotar(tam, nombre, ok, detalle) { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + tam + ' · ' + nombre + (!ok && detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); }

async function recorrido([tam, ancho, alto]) {
  const comprobar = (nombre, ok, detalle) => anotar(tam, nombre, ok, detalle);
  const { h, e, f, ia, alu } = preparar();
  const estado = { quien: ANA, tarda: 10, cortar: false };
  const servidor = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    if (req.url !== '/aula') { res.end(''); return; }
    e.activo = estado.quien;
    res.end(h.doGet({ parameter: {} }).html.replace(/<head[^>]*>/i, m => m + '<meta name="viewport" content="width=device-width, initial-scale=1"><script>' + FALSO + '</script>'));
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + servidor.address().port + '/aula';
  const t = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' });
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let n = 0; const pend = {}, errores = [];
  const cdp = (method, params) => new Promise((ok, ko) => { const k = ++n; pend[k] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: k, method, params: params || {} })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; return; }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text);
    if (m.method === 'Runtime.bindingCalled' && m.params.name === '__srv') {
      const q = JSON.parse(m.params.payload); let bien = true, v;
      e.activo = estado.quien;
      try { v = h[q.fn].apply(null, q.args); } catch (er) { bien = false; v = er.message; }
      e.activo = DOCENTE;
      if (v === undefined) v = null;
      const pregunta = q.fn === 'aulaTutorPreguntar';
      /* Corte de conexión: el servidor contesta y guarda, pero a la página no le llega */
      if (pregunta && estado.cortar) { bien = false; v = null; }
      setTimeout(() => js('window.__resp(' + q.id + ', ' + bien + ', ' + JSON.stringify(v) + ')').catch(() => {}), pregunta ? estado.tarda : 10);
    }
  };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  /* Las dos pestañas a la vez: cada una se comporta como si tuviera el foco */
  await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
  await cdp('Runtime.addBinding', { name: '__srv' });
  await cdp('Emulation.setDeviceMetricsOverride', { width: ancho, height: alto, deviceScaleFactor: 1, mobile: tam === 'movil' });
  const hasta = async (expr, ms) => { for (let i = 0; i < (ms || 5000) / 50; i++) { if (await js(expr).catch(() => false)) return true; await esperar(50); } return false; };
  const abrirAula = async () => { await cdp('Page.navigate', { url }); await esperar(150); await hasta('!!document.querySelector("#vista .tarjeta")'); };
  const foto = async nombre => {
    /* La tarjeta entera, desde su principio */
    const c = await js('(function (r) { return { x: 0, y: Math.max(0, r.top + scrollY - 8), width: innerWidth, height: r.height + 16, scale: 1 }; })(document.querySelector(".tutor").getBoundingClientRect())');
    const ancha = await js('[document.documentElement.scrollWidth, innerWidth]');
    comprobar(nombre + ': la página no se desborda a lo ancho', ancha[0] <= ancho, ancha);
    if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, tam + '-' + nombre + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { captureBeyondViewport: true, clip: c })).data, 'base64'));
  };
  const texto = () => js('document.querySelector(".tutor").textContent');
  const boton = (t, dentro) => 'Array.prototype.filter.call(document.querySelectorAll("' + (dentro || '.tutor') + ' button"), function (b) { return b.textContent === ' + JSON.stringify(t) + '; })[0]';
  const pulsar = t => js(boton(t) + '.click()');
  const elegir = (cual, valor) => js('(function (s) { s.value = ' + JSON.stringify(valor) + '; s.dispatchEvent(new Event("change")); return s.value; })(document.querySelector(\'.tutor select[aria-label="' + cual + '"]\'))');
  const escribir = async t => { await js('(function (a) { a.value = ""; a.focus(); })(document.querySelector(\'.tutor textarea[aria-label="Tu pregunta"]\'))'); await cdp('Input.insertText', { text: t }); };
  const preguntar = async t => { await escribir(t); await pulsar('Preguntar'); };
  const libre = () => hasta('!TUTOR.pendiente && !document.querySelector(".tutor .espera")');
  const llamadas = fn => js('window.__llamadas.filter(function (x) { return x === "' + fn + '"; }).length');
  const quedan = () => js('(document.querySelector(".tutor .quedan") || {}).textContent');
  const refrescar = async () => { await pulsar('↻ Actualizar'); await esperar(150); };

  try {
    /* 1. Solo quien la tiene habilitada; cerrada, no pide nada */
    estado.quien = BEA; await abrirAula();
    comprobar('sin la función en pruebas no sale la tarjeta', !(await js('!!document.querySelector(".tutor")')));
    estado.quien = ANA; await abrirAula();
    let x = await texto();
    comprobar('con ella, sale con su aviso fijo', ['inteligencia artificial', 'puede equivocarse', 'No escribas datos personales', 'Tu profesor puede leer la conversación'].every(s => x.indexOf(s) >= 0), x);
    comprobar('hasta abrirla no pide datos', await llamadas('aulaTutorDatos') === 0);
    await foto('cerrada');
    await pulsar('Abrir'); await hasta('!!document.querySelector(".tutor select")');
    comprobar('al abrirla: 5 preguntas y conversación vacía', await quedan() === 'Te quedan 5 preguntas esta semana' && (await texto()).indexOf('aún no has preguntado nada') >= 0, await quedan());
    comprobar('el aviso sigue a la vista', (await texto()).indexOf('puede equivocarse') >= 0);

    /* 2. Selectores: solo los labs de sus sesiones abiertas, y los retos del lab elegido */
    const labs = await js('Array.prototype.map.call(document.querySelectorAll(\'.tutor select[aria-label="Lab"] option\'), function (o) { return o.textContent; })');
    comprobar('labs: los abiertos en sus dos grupos, con su materia, y ninguno cerrado', labs.length === 4 && /TIC I$/.test(labs[1]) && /CDyPC I$/.test(labs[2]) && !labs.some(l => /inario y/.test(l)), labs);
    const visible = () => js('document.querySelector(\'.tutor select[aria-label="Reto"]\').offsetParent !== null');
    comprobar('sin lab, no se pide reto', !(await visible()));
    await elegir('Lab', 'G774|python');
    comprobar('con Python, sus 26 retos por sesiones', await visible() && await js('document.querySelectorAll(\'.tutor select[aria-label="Reto"] option\').length') === 27 && await js('document.querySelectorAll(".tutor optgroup").length') === 3);
    await elegir('Reto', 'doble');

    /* 3. Preguntar: espera a la vista y respuesta hostil como texto, con su bloque de código */
    ia.sale = ia.bien(HOSTIL); estado.tarda = 1300;
    await escribir('¿Por qué sale 55?');
    await js('(function (a) { a.closest("details").open = true; a.focus(); })(document.querySelector(\'.tutor textarea[aria-label^="Tu código"]\'))');
    await cdp('Input.insertText', { text: 'n = input()\nprint(n * 2)' });
    await pulsar('Preguntar');
    await hasta('!!document.querySelector(".tutor .espera")');
    comprobar('mientras contesta: se ve la pregunta, la espera y el formulario parado', (await texto()).indexOf('Pensando la respuesta') >= 0 && await js('Array.prototype.every.call(document.querySelectorAll(".pregunta-tutor button, .pregunta-tutor textarea"), function (b) { return b.disabled; })'));
    await hasta('/ 1 s$/.test((document.querySelector(".tutor .espera") || {}).textContent)');
    comprobar('la espera cuenta los segundos', / 1 s$/.test(await js('(document.querySelector(".tutor .espera") || {}).textContent')));
    await foto('espera');
    /* La portada se repinta a media pregunta (como al empezar una defensa): no se pierde ni se repite */
    await js('srv("alumnoDatos").then(pintarAlumno)');
    await libre(); await hasta('document.querySelectorAll(".tutor .burbuja").length === 2'); estado.tarda = 10;
    comprobar('la IA ha recibido una sola llamada, con lo pegado', ia.vistas.length === 1 && ia.vistas[0].messages[0].content.indexOf('print(n * 2)') >= 0);
    comprobar('una pregunta y su respuesta, y quedan 4', await js('document.querySelectorAll(".tutor .burbuja").length') === 2 && await quedan() === 'Te quedan 4 preguntas esta semana', await quedan());
    comprobar('la respuesta no crea HTML de la IA', !(await js('!!window.__hackeado')) && await js('document.querySelectorAll(".tutor .hilo img, .tutor .hilo script, .tutor .hilo a").length') === 0 && (await texto()).indexOf('<img src=x onerror=') >= 0);
    comprobar('el código va en su bloque, tal cual; la negrita y `input()`, con su formato',
      await js('document.querySelector(".tutor .burbuja.otra pre").textContent') === 'edad = input("¿Edad? ")\nprint("<b>" + edad + "</b>", "x" * 80)' && await js('document.querySelector(".tutor .burbuja.otra strong").textContent + "|" + document.querySelector(".tutor .burbuja.otra code").textContent') === 'qué tipo|input()');
    comprobar('el cuadro queda vacío para la siguiente y se mantiene el reto', await js('TUTOR.pregunta + TUTOR.pegado + document.querySelector(\'.tutor textarea\').value') === '' && await js('document.querySelector(\'.tutor select[aria-label="Reto"]\').value') === 'doble');
    await foto('respuesta');

    /* 4. Conversación: la segunda lleva la primera; «Conversación nueva» no; al recargar, sigue ahí */
    ia.sale = ia.bien('Vale.');
    await preguntar('¿Y si pongo int?'); await esperar(100); await libre();
    comprobar('la segunda pregunta lleva la primera', ia.vistas[1].messages.length === 3);
    await pulsar('Conversación nueva');
    comprobar('«Conversación nueva» se ve en el hilo', (await texto()).indexOf('ya no tiene en cuenta lo de arriba') >= 0);
    await preguntar('Otra cosa'); await esperar(100); await libre();
    comprobar('y la siguiente va sola', ia.vistas[2].messages.length === 1);
    await abrirAula(); await pulsar('Abrir'); await hasta('document.querySelectorAll(".tutor .burbuja").length === 6');
    comprobar('al recargar, la conversación de la semana con su lab y su reto', await js('document.querySelectorAll(".tutor .burbuja").length') === 6 && (await texto()).indexOf('3. El doble') >= 0 && await quedan() === 'Te quedan 2 preguntas esta semana', await quedan());

    /* 5. «Mis notas» y «Mis retos»: sin IA ni cuota; la materia sin publicar lo dice */
    await pulsar('📊 Mis notas'); await hasta('!!document.querySelector(".consulta-tutor")');
    x = await js('document.querySelector(".consulta-tutor").textContent');
    comprobar('«Mis notas»: la materia publicada con su nota y la otra avisa', x.indexOf('Nota final') >= 0 && x.indexOf('TICO.1.1') >= 0 && x.indexOf('Las notas de «CDyPC I» todavía no están publicadas') >= 0, x);
    await foto('notas');
    await pulsar('🧩 Mis retos'); await hasta('document.querySelector(".consulta-tutor b").textContent.indexOf("Mis retos") >= 0');
    x = await js('document.querySelector(".consulta-tutor").textContent');
    comprobar('«Mis retos»: por materia, 2 de 26 en Python y cada reto con su estado', x.indexOf('2 de 26 retos') >= 0 && x.indexOf('✔ 1. Hola, mundo') >= 0 && x.indexOf('○ 3. El doble') >= 0 && x.indexOf('CDyPC I') >= 0, x.slice(0, 400));
    await js('document.querySelector(".consulta-tutor details").open = true');
    await foto('retos');
    comprobar('no gastan pregunta ni llaman a la IA', ia.vistas.length === 3 && await quedan() === 'Te quedan 2 preguntas esta semana');
    await pulsar('Cerrar');
    await preguntar('¿Qué notas tengo?'); await hasta('!!document.querySelector(".consulta-tutor")');
    comprobar('escribir «¿Qué notas tengo?» las enseña sin IA y ofrece preguntarlo', ia.vistas.length === 3 && await quedan() === 'Te quedan 2 preguntas esta semana' && await js('!!' + boton('No era eso: pregúntaselo a la IA')));
    await pulsar('Cerrar');

    /* 6. Error de la IA: se dice, no gasta y no se pierde lo escrito */
    ia.sale = { http: 529, cuerpo: { type: 'error', error: { type: 'overloaded_error', message: 'x' }, request_id: 'r' } };
    await preguntar('Mi duda larga'); await hasta('!!document.querySelector(".error-tutor")'); await esperar(200);
    comprobar('error: se queda a la vista, quedan las mismas y la pregunta sigue escrita', (await js('document.querySelector(".error-tutor").textContent')).indexOf('Hay demasiadas preguntas a la vez') >= 0 && await quedan() === 'Te quedan 2 preguntas esta semana' && await js('document.querySelector(\'.tutor textarea\').value') === 'Mi duda larga');
    await foto('error');
    await pulsar('Preguntar'); await esperar(300);
    comprobar('se puede reintentar sin volver a escribirla', ia.vistas.length === 5);
    await escribir(' '); await pulsar('Preguntar');
    comprobar('vacía, no se manda', (await js('document.querySelector(".error-tutor").textContent')).indexOf('Escribe tu pregunta') >= 0 && ia.vistas.length === 5);

    /* 7. Se corta la conexión con la respuesta ya guardada: aparece sin repetir la pregunta */
    ia.sale = ia.bien('Respuesta que se perdió.'); estado.cortar = true;
    await preguntar('Con corte'); await hasta('document.querySelector(".tutor .hilo").textContent.indexOf("Respuesta que se perdió.") >= 0'); estado.cortar = false; await esperar(100);
    comprobar('corte de conexión: la respuesta guardada aparece, sin error y sin gastar otra', !(await js('!!document.querySelector(".error-tutor")')) && await quedan() === 'Te queda 1 pregunta esta semana' && await js('document.querySelector(\'.tutor textarea\').value') === '', await quedan());

    /* 8. Tope semanal de todos: a punto de llegar (el error, en la tarjeta) y ya alcanzado (sin formulario) */
    const gastado = v => f('TUTOR_CUOTA', ['alu_id', 'semana'], [{ alu_id: 'TOTAL', semana: h.semanaTutor_(Date.now()), coste: String(v) }]), vistas = ia.vistas.length;
    gastado(1.9999);
    await preguntar('¿Cabe una más?'); await hasta('!!document.querySelector(".error-tutor")'); await esperar(200);
    comprobar('a punto del tope: se explica y no llama a la IA', (await js('document.querySelector(".error-tutor").textContent')).indexOf('límite de esta semana para toda la clase') >= 0 && ia.vistas.length === vistas);
    gastado(2); await refrescar(); await hasta('!!document.querySelector(".cierre-tutor")');
    comprobar('tope alcanzado: lo dice, sin formulario, con la conversación y las notas', (await js('document.querySelector(".cierre-tutor").textContent')).indexOf('límite de esta semana para toda la clase') >= 0 && !(await js('!!document.querySelector(".pregunta-tutor")')) && await js('document.querySelectorAll(".tutor .burbuja").length') === 8);
    await foto('tope');
    await pulsar('📊 Mis notas');
    comprobar('con el tope alcanzado, «Mis notas» sigue', await hasta('!!document.querySelector(".consulta-tutor")'));
    await pulsar('Cerrar');
    gastado(0.01); await refrescar(); await hasta('!!document.querySelector(".pregunta-tutor")');

    /* 9. Cuota agotada */
    ia.sale = ia.bien('La última.');
    await preguntar('La quinta'); await hasta('!!document.querySelector(".cierre-tutor")');
    comprobar('cuota agotada: 0 preguntas, cuándo vuelven y sin formulario', await quedan() === 'Te quedan 0 preguntas esta semana' && (await js('document.querySelector(".cierre-tutor").textContent')).indexOf('Ya has usado tus 5 preguntas de esta semana. El lunes tendrás más.') >= 0 && !(await js('!!document.querySelector(".pregunta-tutor")')) && (await texto()).indexOf('La última.') >= 0);
    await foto('cuota');
    await pulsar('🧩 Mis retos');
    comprobar('con la cuota agotada, «Mis retos» sigue', await hasta('!!document.querySelector(".consulta-tutor")'));
    await pulsar('Cerrar');

    /* 10. Apagado */
    h.guardarAjuste_('tutor_activo', 'no'); await refrescar(); await hasta('document.querySelector(".tutor").textContent.indexOf("está apagado") >= 0');
    comprobar('apagado: lo dice y deja ver notas y retos', (await texto()).indexOf('está apagado ahora mismo') >= 0 && await js('!!' + boton('📊 Mis notas')));
    h.guardarAjuste_('tutor_activo', 'sí'); h.guardarAjuste_('tutor_preguntas_semana', 20);

    /* 11. Defensa en curso en cualquiera de sus grupos: ni conversación ni preguntas; al terminar, vuelve */
    await refrescar(); await hasta('!!document.querySelector(".pregunta-tutor")');
    const hora = ms => new Date(Date.now() + ms).toISOString();
    f('DEFENSAS', ['def_id'], [{ def_id: 'D1', nombre: 'Defensa', grupos: 'G775', retos_lab: '{"linux":1}', duracion: '10', margen: '0', publicada: 'sí' }]);
    const cita = estado => f('DEF_CITAS', ['def_id', 'alu_id'], [{ def_id: 'D1', alu_id: alu('G775'), estado, inicio: hora(-60000), fin: hora(540000), empezada: hora(-60000) }]);
    cita('en_curso');
    const antes = ia.vistas.length;
    await preguntar('¿Me ayudas con la defensa?'); await hasta('document.querySelector(".tutor").textContent.indexOf("🔒") >= 0');
    x = await texto();
    comprobar('defensa: con la tarjeta ya abierta, al preguntar se cierra y la IA no recibe nada', x.indexOf('Tienes una defensa en curso') >= 0 && ia.vistas.length === antes);
    comprobar('defensa: no se ve la conversación, ni el formulario, ni las notas', !(await js('!!document.querySelector(".tutor .burbuja, .tutor textarea, .tutor select, .consulta-tutor")')) && !(await js('!!' + boton('📊 Mis notas'))));
    await foto('defensa');
    await abrirAula();
    comprobar('defensa: al entrar en el aula ya sale cerrada, sin pedir datos', (await texto()).indexOf('Tienes una defensa en curso') >= 0 && await llamadas('aulaTutorDatos') === 0);
    cita('hecha'); await refrescar();
    comprobar('al terminar la defensa, «↻ Actualizar» la devuelve con su conversación', await hasta('!!document.querySelector(".pregunta-tutor") && document.querySelectorAll(".tutor .burbuja").length === 10'));
    comprobar('sin errores de JavaScript en la página', !errores.length, errores);
  } finally { try { ws.close(); } catch (er) { /* nada */ } servidor.close(); }
}

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  if (CAPTURAS) fs.mkdirSync(CAPTURAS, { recursive: true });
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'tutor-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await json('http://127.0.0.1:' + PUERTO_CDP + '/json/list'); } catch (er) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    await Promise.all(TAMANOS.map(recorrido));
    const bien = todos.filter(Boolean).length;
    console.log('\n' + bien + '/' + todos.length + ' comprobaciones correctas');
    process.exitCode = bien === todos.length ? 0 : 1;
  } finally {
    nav.kill();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (er) { /* Chrome aún lo tiene abierto */ }
  }
}

main().then(() => process.exit(process.exitCode || 0), er => { console.error(er); process.exit(1); });
