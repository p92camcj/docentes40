#!/usr/bin/env node
/**
 * crear-reto-chromium.js — «🧩 Crear un reto con IA» en Chrome/Chromium sin interfaz: en la pestaña «Retos propios» del docente
 * (Python y Linux) y en la portada del alumno (solo si el docente le habilita la función en pruebas, Beta.gs). Elige el lab, escribe la petición,
 * «Preparar el texto para la IA» y «📋 Copiar»; comprueba que el texto es el de promptRetoPropio_ y que se copia.
 * Después pega la respuesta de la IA (con errores y con ```): errores en claro, vista previa, «Guardar», «Ver» y «Borrar»,
 * con las globales reales de retos propios sobre el libro simulado de probar.js (docente y alumna beta). Al final, el docente
 * revisa el reto de la alumna, lo prueba en el lab de Python de verdad (?probar=), lo aprueba para su grupo y lo retira.
 *
 *   node herramientas/crear-reto-chromium.js [ruta de chrome.exe] [--capturas=carpeta] [--parte=recorrido]
 *
 * --parte=recorrido: en vez de lo anterior, el recorrido completo en un Taller con cuatro alumnos inventados, con las páginas
 * que da doGet (portada, panel y lab de Python con Pyodide: necesita red) y todas las llamadas al código real del servidor:
 * la autora pide el reto, lo importa y lo resuelve; el docente lo aprueba como evaluable; otra alumna lo ve con «Propuesto
 * por …», lo hace y le cuenta; a quien ya había terminado la sesión o entregado su tarea no le cambia la nota.
 *
 * No despliega ni toca el libro: google.script.run va a un servidor local que usa el código real de src/RetosPropios.gs.
 * Mismo arnés DevTools que sesiones-chromium.js (node 22 o posterior). Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const CHROMES = [process.argv[2], process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PARTE = (process.argv.find(a => a.indexOf('--parte=') === 0) || '').slice(8); /* recorrido | vacío: las tarjetas */
if (PARTE && PARTE !== 'recorrido') throw new Error('--parte=recorrido');
const PUERTO_CDP = PARTE ? 9344 : 9343; /* distintos de los otros guiones: se pueden pasar a la vez */
const CAPTURAS = (process.argv.find(a => a.indexOf('--capturas=') === 0) || '').slice(11);
let alumnoBeta = false;
const esperar = ms => new Promise(r => setTimeout(r, ms));

const ctx = { console };
vm.createContext(ctx);
fs.readdirSync(path.join(RAIZ, 'src')).filter(f => f.endsWith('.gs')).forEach(f => vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8'), ctx, { filename: f }));
const CATALOGO = vm.runInContext('CATALOGO', ctx);
const versionAula = vm.runInContext('versionDe_("aula")', ctx);
const prompt = (lab, p) => ctx.promptRetoPropio_(lab, p);

/* Retos propios (pegar, comprobar, guardar, listar, ver, borrar): las globales reales sobre el libro simulado de probar.js */
const { entorno } = require('./probar.js');
const { ctx: S, est: E } = entorno();
const DOC = E.activo;
S.doGet({ parameter: {} });
E.alumnos['777'] = ['ana@g.educaand.es'];
S.anadirGrupo('777', 'TIC I');
S.guardarBeta('crear-retos', 'ana@g.educaand.es', true);
S.anadirGrupo('551655425723', 'TIC I');
const GRUPO = S.leer_('ALUMNADO').filter(a => a.correo === 'ana@g.educaand.es')[0].grupo_id;
const NOMBRE_GRUPO = S.leer_('GRUPOS').filter(g => g.grupo_id === GRUPO)[0].nombre;
S.conBloqueo_(() => {
  S.guardarFila_('SESIONES', ['ses_id'], { ses_id: 'X-A1-S1', sda_id: 'X', act: 'A1', n: '1', titulo: 'Python', recursos: 'python' });
  S.guardarFila_('APERTURAS', ['grupo_id', 'ses_id'], { grupo_id: GRUPO, ses_id: 'X-A1-S1', estado: 'abierta' });
});
let quien = DOC;
const filasRP = () => { S.olvidarLecturas_(); return S.leer_('RETOS_PROPIOS'); };
const real = n => function () { E.activo = quien; try { return S[n].apply(null, arguments); } finally { E.activo = DOC; } };

const llamadas = [];
const FUNCIONES = {
  aulaComprobarRetoPropio: real('aulaComprobarRetoPropio'), aulaGuardarRetoPropio: real('aulaGuardarRetoPropio'),
  retosPropiosPanel: real('retosPropiosPanel'), aprobarRetoPropio: real('aprobarRetoPropio'), retirarRetoPropio: real('retirarRetoPropio'),
  aulaRecurso: real('aulaRecurso'), aulaMisRetosPropios: real('aulaMisRetosPropios'), aulaRetoPropio: real('aulaRetoPropio'), aulaBorrarRetoPropio: real('aulaBorrarRetoPropio'),
  panelDatos: () => ({ avisos_nuevos: 0, entregas_pendientes: 0, ultima_sincronizacion: '', versiones: [{ id: 'aula', titulo: 'Aula', version: versionAula, historial: [] }],
    grupos: [], aperturas: [], sdas: [], actividades: [], sesiones: [],
    catalogo: Object.keys(CATALOGO).map(k => ({ id: k, titulo: CATALOGO[k].titulo, retos: CATALOGO[k].retos, descripcion: CATALOGO[k].descripcion || '', version: '1', entrega: null })) }),
  /* Alumno con una sesión abierta que solo tiene Linux y von Neumann */
  alumnoDatos: () => ({ nombre: 'Alumno', grupo: 'TIC I', version_aula: versionAula, docente: false, beta: alumnoBeta ? ['crear-retos'] : [], sesiones: [
    { titulo: 'Sesión 1', grupo_id: 'G1', recursos: [{ id: 'linux', titulo: 'Terminal Linux', version: '1', retos: 0, total: 16 }, { id: 'vonneumann', titulo: 'von Neumann', version: '1', retos: 0, total: 10 }] }] }),
  ajustesTareas: () => ({ hora_cierre: '23:59', hora_informe: '15:00', por_defecto: { hora_cierre: '23:59', hora_informe: '15:00' } }),
  betaDatos: () => ({ funciones: [{ clave: 'crear-retos', titulo: '🧩 Crear un reto con IA', descripcion: 'En pruebas.', alumnos: [{ correo: 'ana@x', nombre: 'Ana A.', grupos: 'TIC I' }] }],
    alumnado: [{ correo: 'ana@x', nombre: 'Ana A.', grupos: 'TIC I' }, { correo: 'bea@x', nombre: 'Bea B.', grupos: 'TIC I' }] }),
  aulaPromptReto: (lab, p) => { llamadas.push([lab, p]); return { lab, prompt: prompt(lab, p) }; }
};

const falso = [
    'window.google = { script: { run: (function corredor(ok, ko) { return new Proxy({}, { get: function (_, p) {',
    '  if (p === "withSuccessHandler") return function (f) { return corredor(f, ko); };',
    '  if (p === "withFailureHandler") return function (f) { return corredor(ok, f); };',
    '  return function () { var args = Array.prototype.slice.call(arguments);',
    '    fetch("/srv", { method: "POST", body: JSON.stringify({ fn: p, args: args }) }).then(function (r) { return r.json(); })',
    '      .then(function (x) { if (x.error) { if (ko) ko(new Error(x.error)); } else if (ok) ok(x.valor); }); }; } }); })() } };'
  ].join('\n');
/* El lab de Python abierto por el docente con ?probar=: la página de verdad con el puente que arma el servidor */
function paginaLab(probar) {
  const id = S.retoAProbar_('python', true, probar);
  const puente = S.puenteJs_({ rec: 'python', prefijo: 'python-basico-', url: 'http://localhost/aula', local: S.localParaProbar_('python', 'python-basico-', {}, id), probar: id, grupo: '',
    version: 'Python básico', entrega: null, costes: {}, defensa: false, cita: null, tareas: null });
  return fs.readFileSync(path.join(RAIZ, '..', 'recursos', 'python-basico', 'index.html'), 'utf8').replace(/<head[^>]*>/i, m => m + '<script>' + falso + '\n' + puente + '</script>');
}
function pagina(docente) {
  const html = fs.readFileSync(path.join(RAIZ, 'src', 'Interfaz.html'), 'utf8')
    .replace('<?!= datos ?>', JSON.stringify({ docente, url: 'http://localhost/aula' })).replace('<?!= avisos ?>', '');
  return html.replace('<meta charset="utf-8">', '<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">').replace('<script>', '<script>' + falso + '</script>\n<script>');
}

async function abrir(url) {
  const t = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let id = 0; const pend = {}; const errores = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
  const cdp = (method, params) => new Promise((ok, ko) => { const n = ++id; pend[n] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Browser.grantPermissions', { permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] }).catch(() => {});
  await cdp('Page.navigate', { url });
  return { ws, cdp, js, errores };
}

/* ---------- --parte=recorrido ---------- */

const RETO_IA = fs.readFileSync(path.join(__dirname, 'ejemplo-retos', 'respuesta-ia-python.json'), 'utf8');
const LEE_NOTAS = 'a = float(input("Nota 1: "))\nb = float(input("Nota 2: "))\nc = float(input("Nota 3: "))\nmedia = (a + b + c) / 3\nprint("Media:", media)\n';
const BUENA = LEE_NOTAS + 'if media >= 5:\n    print("Aprueba")\nelse:\n    print("Suspende")\n';
const MALA = LEE_NOTAS + 'if media > 5:\n    print("Aprueba")\nelse:\n    print("Suspende")\n';

/* Un Taller nuevo con cuatro alumnos inventados: cada uno entra por su propio host (así no comparten localStorage) */
function prepararTaller() {
  const { ctx: h, est: e } = entorno(), docente = e.activo, TALLER = 'G551655425723';
  const correo = u => u === 'docente' ? docente : u + '@g.educaand.es';
  const como = (u, fn) => { const antes = e.activo; e.activo = correo(u); try { return fn(); } finally { e.activo = antes; } };
  h.doGet({ parameter: {} });
  e.alumnos['551655425723'] = ['autora', 'nueva', 'terminada', 'entregada'].map(correo);
  h.anadirGrupo('551655425723', 'TIC I');
  h.conBloqueo_(() => {
    h.guardarFila_('SDA', ['sda_id'], { sda_id: 'S', titulo: 'SdA Python', criterios: 'C.1' });
    h.guardarFila_('CRITERIOS', ['codigo'], { codigo: 'C.1', texto: 'Programa' });
    h.guardarFila_('SESIONES', ['ses_id'], { ses_id: 'S-A1-S1', sda_id: 'S', act: 'A1', n: '1', titulo: 'Python', recursos: 'python' });
  });
  h.abrirSesion(TALLER, 'S-A1-S1');
  h.guardarBeta('crear-retos', correo('autora'), true);
  /* Lo hecho antes de aprobar el reto, por la misma llamada que hace el lab; «entregada» ha entregado su tarea en Classroom */
  const ids = h.CATALOGO.python.ids;
  [['nueva', 4], ['terminada', 8], ['entregada', 4]].forEach(x => como(x[0], () => ids.slice(0, x[1]).forEach(id => h.aulaRecurso('python', 'guardarRetoPython', [id, 'print(1)'], TALLER))));
  h.crearTareaClassroom({ grupo_id: TALLER, rec_id: 'python', retos: [0, 1], vencimiento: new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10) + 'T23:59' });
  e.entregas[e.coursework[0].id] = [{ userId: 'U-entregada', state: 'TURNED_IN', submissionHistory: [{ stateHistory: { state: 'TURNED_IN', stateTimestamp: new Date().toISOString() } }] }];
  const antes = h.HtmlService.createHtmlOutputFromFile;
  h.HtmlService.createHtmlOutputFromFile = n => n !== 'R_python' ? antes(n)
    : h.HtmlService.createHtmlOutput(fs.readFileSync(path.join(RAIZ, '..', 'recursos', 'python-basico', 'apps-script', 'Index.html'), 'utf8'));
  const llamar = (u, fn, args) => { if (h.FUNCIONES_GLOBALES.indexOf(fn) < 0) throw new Error('No es una función global: ' + fn); return como(u, () => h[fn].apply(null, args)); };
  const fila = u => { h.olvidarLecturas_(); return h.leer_('ALUMNADO').filter(a => a.correo === correo(u))[0]; };
  const nota = u => { const p = h.progresoDe_(fila(u).alu_id, 'python'); return p ? p.nota : ''; };
  const retos = () => { h.olvidarLecturas_(); return h.leer_('RETOS_PROPIOS'); };
  const criterio = u => h.notasCriteriosAlumno_(fila(u).alu_id).criterios.filter(x => x.criterio === 'C.1').map(x => x.nota)[0];
  return { h, TALLER, como, llamar, fila, nota, retos, criterio };
}

async function recorrido(chrome) {
  const T = prepararTaller();
  const servidor = http.createServer((req, res) => {
    const u = String(req.headers.host).split('.')[0];
    if (req.url === '/srv') {
      let cuerpo = '';
      req.on('data', d => { cuerpo += d; });
      req.on('end', () => { const q = JSON.parse(cuerpo); let r;
        try { r = { valor: T.llamar(u, q.fn, q.args) }; } catch (e) { r = { error: e.message }; }
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r)); });
      return;
    }
    if (req.url !== '/' && req.url.indexOf('/?') !== 0) { res.writeHead(404); res.end(); return; }
    const parameter = Object.fromEntries(new URL(req.url, 'http://x').searchParams), o = T.como(u, () => T.h.doGet({ parameter }));
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(o.texto || o.getContent().replace(/<head[^>]*>/i, m => m + '<script>' + falso + '</script>'));
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = (u, q) => 'http://' + u + '.localhost:' + servidor.address().port + '/' + (q || '');
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'recorrido-retos-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined && !ok ? ' → ' + JSON.stringify(detalle) : '')); };
  const esperarA = async (fn, ms) => { for (let i = 0; i < (ms || 8000) / 100; i++) { if (await fn()) return true; await esperar(100); } return false; };
  const hasta = (p, expr, ms) => esperarA(() => p.js(expr).catch(() => false), ms);
  const boton = (p, re, donde) => p.js('[].slice.call(document.querySelectorAll("' + donde + ' button")).filter(function (b) { return ' + re + '.test(b.textContent); })[0].click()');
  const cerrar = async (p, quien) => { comprobar(quien + ': sin errores de JavaScript', !p.errores.length, p.errores); p.cdp('Page.close').catch(() => {}); await esperar(200); };
  const foto = async (p, nombre) => { if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, nombre + '.png'), Buffer.from((await p.cdp('Page.captureScreenshot', {})).data, 'base64')); };
  /* El lab de un alumno, con sus retos propios y Python ya cargados, en la vista pedida */
  const lab = async (u, vista) => {
    const p = await abrir(url(u, '?r=python&g=' + T.TALLER));
    if (!(await hasta(p, 'PROPIOS.length === 1 && !document.getElementById("comprobar-reto").disabled', 60000))) throw new Error('el lab de ' + u + ' no carga (Pyodide necesita red)');
    await p.js('document.querySelector("nav button[data-vista=' + vista + ']").click()');
    p.lista = () => p.js('[].slice.call(document.querySelectorAll("#lista-retos .reto-b")).map(function (b) { return b.textContent; }).filter(function (t) { return /Media de tres notas/.test(t); }).join("|")');
    p.enunciado = () => p.js('document.getElementById("enunciado").textContent');
    p.notaLab = () => p.js('notaSesion(1)');
    p.elegir = () => boton(p, '/Media de tres notas/', '#lista-retos');
    p.resolver = async cod => {
      await p.js('(function () { document.getElementById("res-reto").textContent = ""; var t = document.getElementById("ed-reto"); t.value = ' + JSON.stringify(cod) + '; t.dispatchEvent(new Event("input")); document.getElementById("comprobar-reto").click(); })()');
      await hasta(p, '!!document.querySelector("#res-reto .resultado")', 20000);
      return p.js('(function () { var r = document.querySelector("#res-reto .resultado"); return r ? r.className.split(" ").pop() + " " + r.textContent : ""; })()');
    };
    return p;
  };
  const enLab = u => T.llamar(u, 'aulaRecurso', ['python', 'retosPropiosPython', [], T.TALLER]).retos;
  try {
    let listo = null;
    for (let i = 0; i < 50 && !listo; i++) { try { listo = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/list')).json(); } catch (e) { await esperar(200); } }
    if (!listo) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    const notas0 = ['nueva', 'terminada', 'entregada'].map(T.nota);
    comprobar('antes: 4 de 8, 8 de 8, y 4 de 8 con la tarea entregada', notas0.join() === 'S1 5,S1 10,S1 5', notas0);

    /* 1. La autora pide el reto, pega la respuesta de la IA (con ```) y la guarda */
    const a = await abrir(url('autora'));
    comprobar('1. autora: «🧩 Crear un reto con IA» en su portada', await hasta(a, '!!document.querySelector(".crear-reto textarea")'));
    await a.js('document.querySelector(".crear-reto textarea").focus()');
    await a.cdp('Input.insertText', { text: 'La media de tres notas y si aprueba' });
    await a.js('document.querySelector(".crear-reto button.principal").click()');
    comprobar('1. le prepara el texto para la IA, con su petición', await hasta(a, '/La media de tres notas y si aprueba/.test((document.querySelector(".crear-reto textarea[readonly]") || {}).value || "")'));
    await a.js('document.querySelector(".importar-reto textarea").focus()');
    await a.cdp('Input.insertText', { text: '```json\n' + RETO_IA + '\n```' });
    await boton(a, '/Comprobar/', '.crear-reto');
    comprobar('1. la respuesta de la IA pasa la comprobación', await hasta(a, '/Media de tres notas/.test((document.querySelector(".importar-reto .vista-reto") || {}).textContent || "")'));
    await boton(a, '/Guardar/', '.crear-reto');
    comprobar('1. queda en «Mis retos propios»', await hasta(a, '/Mis retos propios · 1/.test(document.querySelector(".crear-reto").textContent)') && T.retos().length === 1);
    await cerrar(a, '1. portada de la autora');

    /* 2. Lo resuelve en el lab, como práctica */
    const id = T.retos()[0].reto_id, l = await lab('autora', 'propios');
    comprobar('2. autora: le sale en «🧩 Mis retos»', /Media de tres notas/.test(await l.lista()), await l.lista());
    await l.elegir();
    let r = await l.resolver(MALA);
    comprobar('2. con un error típico (> 5) no lo supera', /^mal /.test(r), r);
    r = await l.resolver(BUENA);
    comprobar('2. con su solución, sí; no cuenta para la nota', /^ok .*no cuenta para la nota/.test(r), r);
    comprobar('2. la copia con lo superado llega al aula', await esperarA(() => { T.h.olvidarLecturas_(); const p = T.h.progresoDe_(T.fila('autora').alu_id, 'python');
      const c = p && p.local_json ? JSON.parse(JSON.parse(p.local_json)['python-basico-propios'] || '{}') : {}; return !!(c[id] && c[id].h); }));
    await cerrar(l, '2. lab de la autora');
    comprobar('2. nadie más lo ve todavía', !enLab('nueva').length);

    /* 3. El docente lo aprueba para el Taller, sesión 1, evaluable */
    const d = await abrir(url('docente')), F = '[data-reto=\\"' + id + '\\"]', fila = expr => 'document.querySelector("' + F + '")' + expr;
    await hasta(d, '!!document.querySelector("#menu button")');
    await boton(d, '/^Retos propios$/', '#menu');
    await hasta(d, '!!' + fila(''));
    await boton(d, '/^Aprobar…$/', F);
    comprobar('3. docente: «Aprobar…» trae marcado el Taller', await hasta(d, '!!' + fila('.querySelector(".aprobar-reto label.recurso input:checked")')));
    await d.js(fila('.querySelector(".aprobar-reto select").value = "1"'));
    await d.js(fila('.querySelector("input[aria-label=Evaluable]").click()'));
    await boton(d, '/✔ Aprobar/', F);
    comprobar('3. aprobado: sesión 1, Taller, evaluable', await hasta(d, '/Retos aprobados · 1.*sesión 1 · Taller.* · evaluable/.test((document.querySelector(".retos-aprobados") || {}).textContent || "")'), T.retos());
    comprobar('3. a «nueva» ya le cuenta (4 de 9) y a «terminada» no', ['nueva', 'terminada'].map(T.nota).join() === 'S1 4,4,S1 10', ['nueva', 'terminada'].map(T.nota));

    /* 4. Otra alumna lo ve en su sesión, lo hace y le cuenta */
    const n = await lab('nueva', 's1');
    comprobar('4. nueva: en la sesión 1, «Propuesto por un compañero o una compañera», sin el seudónimo', /Propuesto por un compañero o una compañera/.test(await n.lista()) && !/practicar/.test(await n.lista()) &&
      (await n.js('document.documentElement.outerHTML')).indexOf(T.fila('autora').alu_id) < 0, await n.lista());
    await n.elegir();
    comprobar('4. el enunciado dice que cuenta', /cuenta para la nota de esta sesión/.test(await n.enunciado()), await n.enunciado());
    r = await n.resolver(BUENA);
    comprobar('4. lo supera', /^ok .*cuenta para la nota de esta sesión/.test(r), r);
    comprobar('4. y le cuenta en la sesión: 5 de 9 (5,6), en el aula y en el lab', await esperarA(() => T.nota('nueva') === 'S1 5,6') && (await n.notaLab()) === 5.6, [T.nota('nueva'), await n.notaLab()]);
    await foto(n, 'recorrido-nueva');
    await cerrar(n, '4. lab de «nueva»');

    /* 5. A quien ya había terminado la sesión o entregado la tarea no le baja, lo haga o no */
    for (const [u, nota, sobre] of [['terminada', 'S1 10', 10], ['entregada', 'S1 5', 5]]) {
      const p = await lab(u, 's1');
      comprobar('5. ' + u + ': le sale «para practicar» y su nota sigue en ' + sobre, /para practicar/.test(await p.lista()) && T.nota(u) === nota && (await p.notaLab()) === sobre, [await p.lista(), T.nota(u), await p.notaLab()]);
      await p.elegir();
      comprobar('5. ' + u + ': el enunciado dice por qué', /ya habías terminado esta sesión o entregado su tarea/.test(await p.enunciado()), await p.enunciado());
      r = await p.resolver(BUENA);
      const llega = await esperarA(() => !!enLab(u)[0].hecho);
      comprobar('5. ' + u + ': lo hace, queda guardado y la nota no cambia', llega && /^ok .*no cambia tu nota/.test(r) && T.nota(u) === nota && (await p.notaLab()) === sobre, [r, llega, T.nota(u), await p.notaLab()]);
      await cerrar(p, '5. lab de «' + u + '»');
    }

    /* 6. A la autora, lo que resolvió como práctica le vale al volver a abrir el lab */
    const l2 = await lab('autora', 's1');
    comprobar('6. autora: ahora le sale en la sesión 1, «Propuesto por ti», ya superado', /^✓.*Superado · Propuesto por ti/.test(await l2.lista()), await l2.lista());
    comprobar('6. y le cuenta: 1 de 9 (1,1)', await esperarA(() => T.nota('autora') === 'S1 1,1') && (await l2.notaLab()) === 1.1, [T.nota('autora'), await l2.notaLab()]);
    await cerrar(l2, '6. lab de la autora');

    /* 7. El docente lo ve en Progreso, y los criterios salen con esas notas */
    await boton(d, '/^Progreso$/', '#menu');
    comprobar('7. Progreso: «🧩 1 de 1 propuesto» solo en «nueva» y en la autora', await hasta(d, '(document.getElementById("vista").textContent.match(/🧩 1 de 1 propuesto/g) || []).length === 2'), await d.js('document.getElementById("vista").textContent.slice(0, 900)'));
    await foto(d, 'recorrido-progreso');
    const crit = ['nueva', 'terminada', 'entregada', 'autora'].map(T.criterio);
    comprobar('7. criterio C.1: 5,6 · 10 · 5 · 1,1', JSON.stringify(crit) === '[5.6,10,5,1.1]', crit);
    await cerrar(d, '7. panel del docente');
  } catch (e) { comprobar('el recorrido llega al final', false, String(e && e.stack || e)); } finally {
    const bien = todos.filter(Boolean).length;
    console.log('\n' + bien + '/' + todos.length + ' comprobaciones correctas');
    process.exitCode = bien === todos.length ? 0 : 1;
    nav.kill(); servidor.close(); servidor.closeAllConnections();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) { /* Chrome aún lo tiene abierto */ }
  }
}

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  if (PARTE) return recorrido(chrome);
  const servidor = http.createServer((req, res) => {
    if (req.url === '/srv') {
      let cuerpo = '';
      req.on('data', d => { cuerpo += d; });
      req.on('end', () => { const q = JSON.parse(cuerpo); let r;
        try { r = { valor: FUNCIONES[q.fn] ? FUNCIONES[q.fn].apply(null, q.args) : null }; } catch (e) { r = { error: e.message }; }
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r)); });
      return;
    }
    /* Quien abre la página (no el favicon ni otras peticiones del navegador) */
    if (req.url.indexOf('/lab?probar=') === 0) { quien = DOC; res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(paginaLab(req.url.split('=')[1])); return; }
    if (req.url === '/' || req.url === '/alumno') quien = req.url === '/' ? DOC : 'ana@g.educaand.es';
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(pagina(req.url.indexOf('alumno') < 0));
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port + '/';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'crear-reto-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined && !ok ? ' → ' + JSON.stringify(detalle) : '')); };
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/list')).json(); } catch (e) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);

    /* Docente, pestaña «Retos propios» */
    const d = await abrir(base);
    const hasta = async (p, expr, ms) => { for (let i = 0; i < (ms || 5000) / 100; i++) { if (await p.js(expr).catch(() => false)) return true; await esperar(100); } return false; };
    await hasta(d, '!!document.querySelector("#menu button")');
    await d.js('[].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "Retos propios")[0].click()');
    comprobar('docente: la tarjeta sale en «Retos propios»', await hasta(d, '!!document.querySelector(".crear-reto")'));
    const chips = await d.js('[].slice.call(document.querySelectorAll(".crear-reto .chip")).map(b => b.textContent)');
    comprobar('docente: puede elegir Python y Linux', JSON.stringify(chips) === '["🧪 Python","🧪 Linux"]', chips);
    await d.js('document.querySelector(".crear-reto button.principal").click()');
    await esperar(200);
    comprobar('sin petición no llama al servidor y avisa', !llamadas.length && /Escribe qué reto/.test(await d.js('document.getElementById("aviso").textContent')));
    await d.js('[].slice.call(document.querySelectorAll(".crear-reto .chip"))[1].click()');
    comprobar('al elegir Linux cambia el ejemplo de la petición', /grep/.test(await d.js('document.querySelector(".crear-reto textarea").placeholder')));
    await d.js('document.querySelector(".crear-reto textarea").focus()');
    await d.cdp('Input.insertText', { text: 'Contar con wc las líneas de un archivo de alumnos' });
    await d.js('document.querySelector(".crear-reto button.principal").click()');
    comprobar('«Preparar» enseña el texto', await hasta(d, '!!document.querySelector(".crear-reto textarea[readonly]")'));
    const esperado = prompt('linux', 'Contar con wc las líneas de un archivo de alumnos');
    comprobar('el texto es el prompt de Linux del servidor', (await d.js('document.querySelector(".crear-reto textarea[readonly]").value')) === esperado);
    await d.js('[].slice.call(document.querySelectorAll(".crear-reto button")).filter(b => /Copiar/.test(b.textContent))[0].click()');
    comprobar('«📋 Copiar» lo copia', await hasta(d, '/Copiado/.test(document.querySelector(".crear-reto").textContent)'));
    const copiado = await d.js('navigator.clipboard.readText().catch(() => null)');
    /* Windows guarda los saltos de línea del portapapeles como \r\n */
    comprobar('en el portapapeles está el prompt entero', copiado === null || copiado.replace(/\r\n/g, '\n') === esperado, copiado && [copiado.length, esperado.length]);
    /* Pegar la respuesta de la IA: errores en claro, vista previa, guardar, ver y borrar */
    const pegar = async (p, texto) => { await p.js('(function () { var t = document.querySelector(".importar-reto textarea"); t.value = ""; t.focus(); })()'); await p.cdp('Input.insertText', { text: texto }); };
    const boton = (p, re, donde) => p.js('[].slice.call(document.querySelectorAll("' + (donde || '.crear-reto') + ' button")).filter(function (b) { return ' + re + '.test(b.textContent); })[0].click()');
    const enPractica = re => re + '.test((document.querySelector(".retos-practica") || {}).textContent || "")';
    comprobar('docente: sin retos de práctica al empezar, y sin repetir la lista en la tarjeta', await hasta(d, enPractica('/No hay ninguno sin aprobar/')) && !/Mis retos propios/.test(await d.js('document.querySelector(".crear-reto").textContent')));
    const malo = Object.assign(JSON.parse(JSON.stringify(ctx.EJEMPLOS_RETO_PROPIO.python[0])), { titulo: '<b>Hola</b>' });
    await pegar(d, JSON.stringify(malo));
    await boton(d, '/Comprobar/');
    comprobar('JSON con errores: lista de errores en claro y sin «Guardar»', await hasta(d, '!!document.querySelector(".errores-reto li")') &&
      /^Título: sin HTML/.test(await d.js('document.querySelector(".errores-reto li").textContent')) &&
      (await d.js('[].slice.call(document.querySelectorAll(".crear-reto button")).filter(function (b) { return /Guardar/.test(b.textContent); })[0].style.display')) === 'none');
    await pegar(d, 'Aquí tienes:\n```json\n' + JSON.stringify(ctx.EJEMPLOS_RETO_PROPIO.python[0], null, 2) + '\n```');
    await boton(d, '/Comprobar/');
    comprobar('con ```: vista previa con título, enunciado con código y negrita, ejemplo y pruebas', await hasta(d, '!!document.querySelector(".importar-reto .vista-reto")') &&
      (await d.js('(function () { var v = document.querySelector(".importar-reto .vista-reto"); return /Suma de los pares/.test(v.textContent) && !!v.querySelector(".md-reto code") && !!v.querySelector(".md-reto strong") && v.querySelectorAll("ol li").length === 4 && /quitado las marcas/.test(document.querySelector(".importar-reto").textContent); })()')));
    await boton(d, '/Guardar/');
    comprobar('«Guardar»: sale en «Retos de práctica» y vacía la caja', await hasta(d, enPractica('/Retos de práctica · 1.*De ti/')) &&
      (await d.js('document.querySelector(".importar-reto textarea").value')) === '' && filasRP().length === 1);
    await boton(d, '/^Ver$/', '.retos-practica');
    comprobar('«Ver» abre el reto guardado', await hasta(d, 'document.querySelectorAll(".retos-practica .vista-reto").length === 1'));
    await d.js('window.confirm = function () { return true; }');
    await boton(d, '/^Borrar$/', '.retos-practica');
    comprobar('«Borrar» lo quita', await hasta(d, enPractica('/No hay ninguno sin aprobar/')) && filasRP().length === 0);
    await d.js('[].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "Labs")[0].click()');
    await hasta(d, '/Bea B\\./.test(document.body.textContent)');
    comprobar('docente: tarjeta «Alumnado beta tester» con quien la prueba y el resto para elegir', /Ana A\./.test(await d.js('document.body.textContent')) &&
      (await d.js('Array.prototype.some.call(document.querySelectorAll("option"), function (o) { return o.value === "bea@x"; })')));
    comprobar('docente: sin errores de JavaScript', !d.errores.length, d.errores);
    try { d.ws.close(); } catch (e) { /* nada */ }

    /* Alumno sin habilitar (Beta.gs): no ve la tarjeta */
    const n = await abrir(base + 'alumno');
    comprobar('alumno sin beta: portada cargada', await hasta(n, '/Sesión 1/.test(document.body.textContent)'));
    comprobar('alumno sin beta: no ve la tarjeta', !(await n.js('!!document.querySelector(".crear-reto")')));
    try { n.ws.close(); } catch (e) { /* nada */ }

    /* Alumno beta tester: los dos labs para elegir */
    alumnoBeta = true;
    const a = await abrir(base + 'alumno');
    comprobar('alumno beta: la tarjeta sale en su portada', await hasta(a, '!!document.querySelector(".crear-reto")'));
    comprobar('alumno beta: Python y Linux para elegir', (await a.js('document.querySelectorAll(".crear-reto .chip").length')) === 2);
    await a.js('document.querySelectorAll(".crear-reto .chip")[1].click()');
    await a.js('document.querySelector(".crear-reto textarea").focus()');
    await a.cdp('Input.insertText', { text: 'buscar palabras con grep' });
    await a.js('document.querySelector(".crear-reto button.principal").click()');
    comprobar('alumno beta: pide el prompt de Linux', await hasta(a, '!!document.querySelector(".crear-reto textarea[readonly]")') &&
      JSON.stringify(llamadas[llamadas.length - 1]) === '["linux","buscar palabras con grep"]', llamadas);
    await pegar(a, JSON.stringify(ctx.EJEMPLOS_RETO_PROPIO.linux[0]));
    await boton(a, '/Comprobar/');
    comprobar('alumno beta: vista previa de Linux con la preparación', await hasta(a, '/notas\\.txt/.test((document.querySelector(".importar-reto .vista-reto") || {}).textContent || "")'));
    await boton(a, '/Guardar/');
    const suyas = () => filasRP().filter(f => f.autor !== 'DOCENTE');
    comprobar('alumno beta: guarda su reto de práctica con su seudónimo', await hasta(a, '/Mis retos propios · 1/.test(document.querySelector(".crear-reto").textContent)') &&
      suyas().length === 1 && /^A-/.test(suyas()[0].autor) && suyas()[0].estado === 'práctica', filasRP());
    await pegar(a, JSON.stringify(ctx.EJEMPLOS_RETO_PROPIO.python[0]));
    await boton(a, '/Comprobar/');
    await hasta(a, '/Suma de los pares/.test((document.querySelector(".importar-reto .vista-reto") || {}).textContent || "")');
    await boton(a, '/Guardar/');
    await hasta(a, '/Mis retos propios · 2/.test(document.querySelector(".crear-reto").textContent)');
    comprobar('alumno: sin errores de JavaScript', !a.errores.length, a.errores);
    try { a.ws.close(); } catch (e) { /* nada */ }

    /* El docente revisa el de Python de la alumna */
    const suyo = () => filasRP().filter(f => f.autor !== 'DOCENTE' && f.lab === 'python')[0], id = suyo().reto_id;
    const enLab = () => { E.activo = 'ana@g.educaand.es'; try { return S.aulaRecurso('python', 'retosPropiosPython', [], GRUPO).retos.map(x => x.tipo + ':' + x.sesion); } finally { E.activo = DOC; } };
    const w = await abrir(base);
    await hasta(w, '!!document.querySelector("#menu button")');
    await w.js('window.confirm = function () { return true; }; [].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "Retos propios")[0].click()');
    const F = '[data-reto=\\"' + id + '\\"]', fila = expr => 'document.querySelector("' + F + '")' + expr;
    comprobar('revisar: salen los 2 de la alumna, con su seudónimo y su grupo', await hasta(w, '/Retos de práctica · 2/.test((document.querySelector(".retos-practica") || {}).textContent || "")') &&
      (await w.js(fila('.textContent'))).indexOf('De ' + suyo().autor + ' (' + NOMBRE_GRUPO + ')') >= 0, await w.js('document.querySelector(".retos-propios").textContent'));
    const enlace = await w.js(fila('.querySelector("a").getAttribute("href")'));
    comprobar('«▶ Probar» lleva al lab con el reto', /\?r=python/.test(enlace) && enlace.indexOf('&probar=' + id) > 0, enlace);
    const l = await abrir(base + 'lab?probar=' + id);
    comprobar('el lab se abre en ese reto y dice de quién es', await hasta(l, '/Suma de los pares/.test(document.getElementById("enunciado").textContent)', 15000) &&
      (await l.js('document.getElementById("enunciado").textContent')).indexOf('Reto de práctica creado por ' + suyo().autor) >= 0, await l.js('document.getElementById("enunciado").textContent'));
    comprobar('el lab: sin errores de JavaScript', !l.errores.length, l.errores);
    try { l.ws.close(); } catch (e) { /* nada */ }
    quien = DOC;
    await boton(w, '/^Aprobar…$/', F);
    comprobar('«Aprobar…»: vista previa, su grupo ya marcado, el otro no, y «lab sin abrir» donde toca', await hasta(w, '!!' + fila('.querySelector(".aprobar-reto")')) &&
      await w.js('(function () { var z = ' + fila('') + ', c = [].slice.call(z.querySelectorAll("label.recurso")).map(function (l) { return [l.textContent, l.querySelector("input").checked]; }); return !!z.querySelector(".vista-reto") && c.some(function (x) { return x[0] === "' + NOMBRE_GRUPO + '" && x[1]; }) && c.some(function (x) { return /^Taller.* · lab sin abrir$/.test(x[0]) && !x[1]; }); })()'));
    await boton(w, '/✔ Aprobar/', F);
    comprobar('sin elegir sesión, avisa y no aprueba', await hasta(w, '/Elige la sesión/.test(document.getElementById("aviso").textContent)') && suyo().estado === 'práctica');
    await w.js(fila('.querySelector(".aprobar-reto select").value = "2"'));
    await w.js(fila('.querySelector("input[aria-label=Evaluable]").click()'));
    if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, 'aprobar.png'), Buffer.from((await w.cdp('Page.captureScreenshot', { captureBeyondViewport: true })).data, 'base64'));
    await boton(w, '/✔ Aprobar/', F);
    comprobar('aprobado: pasa a «Retos aprobados» con autor, sesión, grupo y evaluable', await hasta(w, '/Retos aprobados · 1.*Propuesto por A-.*sesión 2 · ' + NOMBRE_GRUPO + ' · evaluable/.test((document.querySelector(".retos-aprobados") || {}).textContent || "")') &&
      suyo().evaluable === 'sí' && !!suyo().aprobado && enLab().join() === 'sesion:2', [suyo(), enLab()]);
    await boton(w, '/^Cambiar…$/', F);
    comprobar('«Cambiar…» trae lo guardado', await hasta(w, '!!' + fila('.querySelector(".aprobar-reto")')) && (await w.js(fila('.querySelector("select").value'))) === '2');
    await w.cdp('Emulation.setDeviceMetricsOverride', { width: 360, height: 740, deviceScaleFactor: 1, mobile: true });
    comprobar('a 360 px no se sale de la pantalla', await w.js('document.documentElement.scrollWidth <= 360'), await w.js('document.documentElement.scrollWidth'));
    if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, 'movil.png'), Buffer.from((await w.cdp('Page.captureScreenshot', { captureBeyondViewport: true })).data, 'base64'));
    await boton(w, '/^Retirar$/', F);
    comprobar('«Retirar»: vuelve a práctica y a la alumna le sale solo en «Mis retos»', await hasta(w, '/Retos de práctica · 2/.test(document.querySelector(".retos-practica").textContent)') && enLab().join() === 'practica:null', enLab());
    /* El de Linux: se aprueba igual, pero avisa de que no cuenta y no deja marcar «Evaluable» */
    const deLinux = () => filasRP().filter(f => f.autor !== 'DOCENTE' && f.lab === 'linux')[0], FL = '[data-reto=\\"' + deLinux().reto_id + '\\"]';
    const filaL = expr => 'document.querySelector("' + FL + '")' + expr;
    await boton(w, '/^Aprobar…$/', FL);
    comprobar('Linux: avisa de que no cuenta para la nota y «Evaluable» está desactivada', await hasta(w, '!!' + filaL('.querySelector(".aprobar-reto")')) &&
      await w.js('(function () { var z = ' + filaL('') + ', c = z.querySelector("input[aria-label=Evaluable]"); return c.disabled && !c.checked && /no cuentan para la nota/.test(z.textContent); })()'), await w.js(filaL('.textContent')));
    if (CAPTURAS) fs.writeFileSync(path.join(CAPTURAS, 'aprobar-linux.png'), Buffer.from((await w.cdp('Page.captureScreenshot', { captureBeyondViewport: true })).data, 'base64'));
    await w.js(filaL('.querySelector(".aprobar-reto select").value = "2"'));
    await boton(w, '/✔ Aprobar/', FL);
    comprobar('Linux: aprobado en su sesión, «no cuenta para la nota»', await hasta(w, '/Retos aprobados · 1.*sesión 2 · .*no cuenta para la nota/.test((document.querySelector(".retos-aprobados") || {}).textContent || "")') &&
      deLinux().evaluable === 'no', deLinux());
    comprobar('revisar: sin errores de JavaScript', !w.errores.length, w.errores);
    try { w.ws.close(); } catch (e) { /* nada */ }
    const bien = todos.filter(Boolean).length;
    console.log('\n' + bien + '/' + todos.length + ' comprobaciones correctas');
    process.exitCode = bien === todos.length ? 0 : 1;
  } finally {
    nav.kill(); servidor.close();
    await esperar(300);
    try { fs.rmSync(perfil, { recursive: true, force: true }); } catch (e) { /* Chrome aún lo tiene abierto */ }
  }
}

if (require.main === module) main().catch(e => { console.error(e); process.exit(1); });
