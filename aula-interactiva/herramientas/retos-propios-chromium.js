#!/usr/bin/env node
/**
 * retos-propios-chromium.js — Retos propios en el lab de Python, en Chrome/Chromium sin interfaz y con Python de verdad
 * (Pyodide; necesita red para cargarlo).
 *
 *   node herramientas/retos-propios-chromium.js [ruta de chrome.exe]
 *
 * Sirve recursos/python-basico/index.html como lo sirve el aula (puente y recolector de telemetría delante) con un
 * google.script.run falso: «retosPropiosPython» devuelve dos retos de práctica (los ejemplos del prompt, pasados por
 * validarRetoPropio_) y tres aprobados: en la sesión 2, uno evaluable que cuenta (comparación «exacta»); en la 1, uno
 * evaluable que a este alumno no le cuenta y otro ya hecho en otro equipo que sí. Comprueba que se ven como los demás
 * (enunciado, ejemplo, pistas con los errores típicos), que cada uno se supera con su solución y falla sin ella (con el
 * código inicial y con un error típico), que los de práctica no van al servidor y los aprobados sí, que en la nota de la
 * sesión solo entran los que cuentan (con el coste de su pista 2) y que la telemetría lleva su reto_id. No despliega ni toca el libro. Sale con código 0 si todo cuadra.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const vm = require('vm');
const { spawn } = require('child_process');

const RAIZ = path.join(__dirname, '..');
const LAB = path.join(RAIZ, '..', 'recursos', 'python-basico', 'index.html');
const CHROMES = [process.argv[2], process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/chromium', '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const PUERTO_CDP = 9334;

function gs() {
  const ctx = { console };
  vm.createContext(ctx);
  fs.readdirSync(path.join(RAIZ, 'src')).filter(f => f.endsWith('.gs')).forEach(f => vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8'), ctx, { filename: f }));
  return ctx;
}

/* Un reto aprobado con comparación «exacta» (no está en los ejemplos del prompt) */
const TABLA = { formato: 'aula-reto-1', id: 'py-tabla-del-tres', lab: 'python', titulo: 'Los tres primeros del 3',
  enunciado: 'Escribe con un bucle `for` los tres primeros múltiplos de 3, **uno en cada línea**.',
  pista: 'Recorre `range(1, 4)` y escribe `i * 3` en cada vuelta.', errores_tipicos: ['Escribirlos en una sola línea: cada uno va en la suya.'],
  req: ['for'], pruebas: [{ entradas: [], comparar: 'exacta', salida: '3\n6\n9' }] };

const SOLUCIONES = {
  'py-suma-pares': { buena: 'n = int(input("n: "))\nsuma = 0\nfor i in range(2, n + 1, 2):\n    suma = suma + i\nprint("Suma de pares:", suma)\n',
    mala: 'n = int(input("n: "))\nsuma = 0\nfor i in range(n):\n    if i % 2 == 0:\n        suma = suma + i\nprint("Suma de pares:", suma)\n' },
  'py-par-impar': { buena: 'n = int(input("Número: "))\nif n % 2 == 0:\n    print("par")\nelse:\n    print("impar")\n',
    mala: 'n = int(input("Número: "))\nif n > 0:\n    print("par")\n' },
  get 'py-exento'() { return this['py-tabla-del-tres']; },
  'py-tabla-del-tres': { buena: 'for i in range(1, 4):\n    print(i * 3)\n', mala: 'for i in range(1, 4):\n    print(i * 3, end=" ")\n' }
};

function pagina(ctx) {
  const v = r => { const x = ctx.validarRetoPropio_(r); if (!x.ok) throw new Error('reto de prueba no válido: ' + x.errores.join('; ')); return x.reto; };
  const retos = [
    { reto_id: 'RP-PRACT001', tipo: 'practica', sesion: null, propuesto: 'ti', reto: v(ctx.EJEMPLOS_RETO_PROPIO.python[0]) },
    { reto_id: 'RP-PRACT002', tipo: 'practica', sesion: null, propuesto: 'ti', reto: v(ctx.EJEMPLOS_RETO_PROPIO.python[1]) },
    { reto_id: 'RP-APROB003', tipo: 'sesion', sesion: 2, propuesto: 'un compañero o una compañera', nota: 'cuenta', hecho: '', reto: v(TABLA) },
    { reto_id: 'RP-EXENT004', tipo: 'sesion', sesion: 1, propuesto: 'tu profesor', nota: 'practica', hecho: '', reto: v(Object.assign({}, TABLA, { id: 'py-exento', titulo: 'El exento' })) },
    { reto_id: 'RP-HECHO005', tipo: 'sesion', sesion: 1, propuesto: 'tu profesor', nota: 'cuenta', hecho: '2026-12-20T10:00:00.000Z', reto: v(Object.assign({}, TABLA, { id: 'py-hecho', titulo: 'El ya hecho' })) }
  ];
  const respuestas = { estadoPython: { correo: 'prueba@x', alumno: { nombre: 'Prueba', grupo: 'Taller' }, codigos: {}, pistas: {}, hechos: {} },
    retosPropiosPython: { retos } };
  const puente = ctx.puenteJs_({ rec: 'python', prefijo: 'python-basico-', url: 'http://localhost/aula', local: {}, grupo: 'GPRUEBA',
    version: 'Python básico · v' + ctx.versionDe_('python'), entrega: null, costes: {}, defensa: false, cita: null, tareas: null });
  const falso = [
    'window.__llamadas = [];',
    'var RESPUESTAS = ' + JSON.stringify(respuestas) + ';',
    'function corredorFalso(ok, ko) { return new Proxy({}, { get: function (_, p) {',
    '  if (p === "withSuccessHandler") return function (f) { return corredorFalso(f, ko); };',
    '  if (p === "withFailureHandler") return function (f) { return corredorFalso(ok, f); };',
    '  if (p === "withUserObject") return function () { return corredorFalso(ok, ko); };',
    '  return function () { var args = JSON.parse(JSON.stringify(Array.prototype.slice.call(arguments))); window.__llamadas.push({ fn: p, args: args });',
    '    var q = p === "aulaRecurso" ? args[1] : p;',
    '    setTimeout(function () { if (ok) ok(RESPUESTAS[q] === undefined ? { ok: true } : JSON.parse(JSON.stringify(RESPUESTAS[q]))); }, 20); }; } }); }',
    'window.google = { script: { run: corredorFalso() } };'
  ].join('\n');
  const html = fs.readFileSync(LAB, 'utf8');
  const m = html.match(/<head[^>]*>/i);
  const extra = '<script>' + falso + '\n' + puente + '\n' + ctx.telemetriaJs_() + '</script>';
  return { html: m ? html.replace(m[0], m[0] + extra) : extra + html, retos };
}

function esperar(ms) { return new Promise(r => setTimeout(r, ms)); }

async function abrir(url) {
  const t = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let id = 0; const pend = {}; const avisos = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') avisos.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
  const cdp = (method, params) => new Promise((ok, ko) => { const n = ++id; pend[n] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Page.navigate', { url });
  for (let i = 0; i < 50 && !(await js('!!(window.__aulaTel && document.readyState === "complete")').catch(() => false)); i++) await esperar(200);
  return { ws, js, avisos };
}

async function escena(p, comprobar) {
  const { js } = p;
  const clic = sel => js('document.querySelector(' + JSON.stringify(sel) + ').click()');
  const texto = sel => js('(document.querySelector(' + JSON.stringify(sel) + ') || {}).textContent || ""');
  /* Los retos llegan por el puente (aulaRecurso «retosPropiosPython») */
  for (let i = 0; i < 50 && !(await js('PROPIOS.length === 5')); i++) await esperar(100);
  const ll0 = await js('window.__llamadas');
  comprobar('pide los retos por el puente: aulaRecurso("python", "retosPropiosPython", …, "GPRUEBA")',
    ll0.some(l => l.fn === 'aulaRecurso' && l.args[0] === 'python' && l.args[1] === 'retosPropiosPython' && l.args[3] === 'GPRUEBA'));
  comprobar('pestaña «🧩 Mis retos» a la vista (hay retos de práctica)', await js('!document.getElementById("tab-propios").hidden'));
  /* Esperar a Python */
  let pyOk = false;
  for (let i = 0; i < 300 && !pyOk; i++) { pyOk = await js('!document.getElementById("comprobar-reto").disabled'); if (!pyOk) await esperar(200); }
  if (!pyOk) { comprobar('Pyodide carga (hace falta red)', false); return; }

  /* Sesión 2: el aprobado va detrás de los del lab, con «Propuesto por …» */
  await clic('nav button[data-vista="s2"]'); await esperar(200);
  const lista2 = await js('Array.from(document.querySelectorAll("#lista-retos .reto-b")).map(b => b.textContent)');
  comprobar('sesión 2: 8 retos del lab y el aprobado al final, con «Propuesto por un compañero o una compañera»',
    lista2.length === 9 && /Los tres primeros del 3/.test(lista2[8]) && /Propuesto por un compañero o una compañera/.test(lista2[8]), lista2.slice(7));
  comprobar('el subtítulo dice que el propuesto cuenta', /0 de 1 reto propuesto, que cuenta para la nota/.test(await texto('#retos-sub')), await texto('#retos-sub'));
  /* Sesión 1: uno que no le cuenta (para practicar) y uno que le cuenta, ya hecho en otro equipo */
  const nota = s => js('notaSesion(' + s + ')');
  await clic('nav button[data-vista="s1"]'); await esperar(200);
  const lista1 = await js('Array.from(document.querySelectorAll("#lista-retos .reto-b")).map(b => b.textContent)');
  comprobar('sesión 1: el exento, «para practicar»; el hecho en otro equipo, superado', lista1.length === 10 && /El exento.*para practicar/.test(lista1[8]) && /✓El ya hechoSuperado/.test(lista1[9]) && !/practicar/.test(lista1[9]), lista1.slice(8));
  comprobar('el subtítulo separa los que cuentan de los que no', /1 de 1 reto propuesto, que cuenta para la nota · 🧩 0 de 1 reto propuesto, que no cuenta para la nota/.test(await texto('#retos-sub')), await texto('#retos-sub'));
  comprobar('nota de la sesión 1: 1 de 9 (los 8 del lab y el que cuenta)', (await nota(1)) === 1.1, await nota(1));
  /* «Mis retos»: los dos de práctica */
  await clic('#tab-propios'); await esperar(200);
  const listaP = await js('Array.from(document.querySelectorAll("#lista-retos .reto-b")).map(b => b.textContent)');
  comprobar('«Mis retos»: los dos de práctica', listaP.length === 2 && /Suma de los pares/.test(listaP[0]) && /Par o impar/.test(listaP[1]), listaP);

  const notaAntes = await texto('#nota-cab');
  async function abrirReto(id) { await js('(() => { const b = Array.from(document.querySelectorAll("#lista-retos .reto-b")).find(x => x.textContent.indexOf(' + JSON.stringify(id) + ') >= 0); b.click(); })()'); await esperar(150); }
  async function probar(cod) {
    await js('(() => { const t = document.getElementById("ed-reto"); t.value = ' + JSON.stringify(cod) + '; t.dispatchEvent(new Event("input")); })()');
    await clic('#comprobar-reto'); await esperar(300);
    return js('(() => { const r = document.querySelector("#res-reto .resultado"); return r ? r.className.split(" ").pop() + " " + r.textContent : ""; })()');
  }
  const RETOS_P = [['Suma de los pares', 'py-suma-pares', 's'], ['Par o impar', 'py-par-impar', 'p'], ['Los tres primeros del 3', 'py-tabla-del-tres', 's2'], ['El exento', 'py-exento', 's1']];
  for (const [titulo, id, vista] of RETOS_P) {
    if (/^s\d$/.test(vista)) { await clic('nav button[data-vista="' + vista + '"]'); await esperar(200); }
    await abrirReto(titulo);
    const enun = await texto('#enunciado');
    if (id === 'py-suma-pares') {
      comprobar('enunciado con su markdown en nodos: `código` → <code>, **negrita** → <b>, lista → <ul>',
        await js('(() => { const e = document.getElementById("enunciado"); return !!(e.querySelector(".md-reto code") && e.querySelector(".md-reto b") && e.querySelector(".md-reto ul li")); })()'));
      comprobar('ejemplo con lo que escribe el usuario en negrita', await js('(() => { const b = document.querySelector("#enunciado .ejemplo b"); return b ? b.textContent : ""; })()') === '6');
      comprobar('«Reto de práctica creado por ti: no cuenta para la nota»', /Reto de práctica creado por ti: no cuenta para la nota/.test(enun), enun.slice(0, 80));
      comprobar('el editor empieza con el código inicial del JSON', (await js('document.getElementById("ed-reto").value')) === 'n = int(input("n: "))\nsuma = 0\n');
      /* Pistas: la 1 son los errores típicos; la 2, su pista; ninguna va al servidor */
      await clic('#ver-pista'); await esperar(100);
      const p1 = await texto('#pista');
      comprobar('pista 1 con los errores típicos', /Pista 1/.test(p1) && /range\(n\)/.test(p1), p1.slice(0, 120));
      await clic('#pista .p2 button'); await esperar(100);
      comprobar('pista 2 con su pista y sin restar', /Pista 2 \(tampoco resta\)/.test(await texto('#pista')) && /range\(2, n \+ 1, 2\)/.test(await texto('#pista')));
    }
    if (id === 'py-tabla-del-tres') {
      comprobar('el que cuenta lo dice en el enunciado', /Propuesto por un compañero o una compañera · cuenta para la nota de esta sesión/.test(enun), enun.slice(0, 120));
      await clic('#ver-pista'); await esperar(100);
      comprobar('su pista 1, con los errores típicos', /Pista 1 \(no resta\)/.test(await texto('#pista')) && /una sola línea/.test(await texto('#pista')));
      await clic('#pista .p2 button'); await esperar(100);
      comprobar('su pista 2 avisa de lo que resta antes de abrirla', /este reto valdrá 0,75 en vez de 1/.test(await texto('#pista')), await texto('#pista .p2'));
      await js('Array.from(document.querySelectorAll("#pista .p2 button")).find(b => /Sí, ver la pista 2/.test(b.textContent)).click()'); await esperar(100);
      comprobar('y al abrirla enseña su pista', /range\(1, 4\)/.test(await texto('#pista .p2')) && /vale 0,75/.test(await texto('#pista .p2')), await texto('#pista .p2'));
    }
    if (id === 'py-exento') comprobar('el exento dice por qué no cuenta', /para practicar: cuando se aprobó ya habías terminado esta sesión o entregado su tarea, así que tu nota no cambia/.test(enun), enun.slice(0, 180));
    const ini = await js('document.getElementById("ed-reto").value');
    const r0 = await probar(ini);
    comprobar(titulo + ': falla sin la solución (código inicial)', /^mal /.test(r0) || /^aviso /.test(r0), r0.slice(0, 90));
    const r1 = await probar(SOLUCIONES[id].mala);
    comprobar(titulo + ': falla con un error típico', /^mal /.test(r1), r1.slice(0, 120));
    const r2 = await probar(SOLUCIONES[id].buena);
    comprobar(titulo + ': se supera con su solución', /^ok .*Reto superado/.test(r2), r2.slice(0, 120));
    comprobar(titulo + ': sale ✓ en la lista', await js('(() => { const b = document.querySelector("#lista-retos .reto-b[aria-current=\\"true\\"]"); return !!b && b.classList.contains("hecho"); })()'));
  }
  comprobar('nota: la sesión 2, 0,75 de 9 (con la pista 2); la 1 no cambia con el exento', (await nota(2)) === 0.8 && (await nota(1)) === 1.1, [await nota(1), await nota(2)]);
  await clic('nav button[data-vista="nota"]'); await esperar(200);
  comprobar('«Mi nota»: 1 de 9 retos en las sesiones 1 y 2, y los que cuentan en la tabla', /1 de 9 retos.*1 de 9 retos.*0 de 10 retos/.test(await texto('#nota-num')) && /🧩 Los tres primeros del 3/.test(await texto('#tabla-res')) && !/El exento/.test(await texto('#tabla-res')), await texto('#nota-num'));
  comprobar('el recuento «n / 26» del lab no cambia', (await texto('#nota-cab')) === notaAntes, [notaAntes, await texto('#nota-cab')]);
  comprobar('lo superado y el código se guardan en «python-basico-propios»', await js('(() => { const o = JSON.parse(localStorage.getItem("python-basico-propios")); return !!(o["RP-PRACT001"].h && o["RP-PRACT002"].h && o["RP-APROB003"].h && /range\\(2, n \\+ 1, 2\\)/.test(o["RP-PRACT001"].c) && o["RP-PRACT001"].p === 2); })()'));
  /* Telemetría: intentos con el reto_id y nada de guardarRetoPython / usarPistaPython para ellos */
  await js('window.__aulaTel.enviar()'); await esperar(500);
  await js('window.__aulaTel.enviar()'); await esperar(3500);
  const ll = await js('window.__llamadas');
  const intentos = [].concat(...ll.filter(l => l.fn === 'aulaTelemetria').map(l => l.args[1].intentos));
  const de = id => intentos.filter(x => x.reto === id).map(x => x.ok);
  comprobar('telemetría (aulaTelemetria): 3 intentos por reto con su reto_id, el último superado',
    ['RP-PRACT001', 'RP-PRACT002', 'RP-APROB003'].every(id => JSON.stringify(de(id)) === '[false,false,true]'), ['RP-PRACT001', 'RP-PRACT002', 'RP-APROB003'].map(de));
  comprobar('el tiempo de cada reto va con su reto_id', ll.filter(l => l.fn === 'aulaTelemetria').some(l => Object.keys(l.args[1].retos).some(k => /^RP-/.test(k))));
  const alServidor = m => ll.filter(l => l.fn === 'aulaRecurso' && l.args[1] === m && /^RP-/.test(String(l.args[2][0]))).map(l => l.args[2].join(':')).sort();
  comprobar('guardarRetoPython solo para los aprobados (sin el código)', JSON.stringify(alServidor('guardarRetoPython')) === '["RP-APROB003:","RP-EXENT004:"]', alServidor('guardarRetoPython'));
  comprobar('usarPistaPython solo para el que cuenta', JSON.stringify(alServidor('usarPistaPython')) === '["RP-APROB003:1","RP-APROB003:2"]', alServidor('usarPistaPython'));
  comprobar('la copia del aula (aulaGuardarLocal) lleva «python-basico-propios»',
    ll.some(l => l.fn === 'aulaGuardarLocal' && l.args[1] && typeof l.args[1]['python-basico-propios'] === 'string'));
}

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  const { html } = pagina(gs());
  const servidor = http.createServer((req, res) => { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(req.url === '/python' ? html : ''); });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'retos-propios-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/list')).json(); } catch (e) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    const p = await abrir('http://127.0.0.1:' + servidor.address().port + '/python');
    const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
    try { await escena(p, comprobar); } catch (e) { comprobar('la sesión llega al final', false, String(e && e.message || e)); }
    comprobar('sin errores de JavaScript en la página', !p.avisos.length, p.avisos);
    try { p.ws.close(); } catch (e) { /* nada */ }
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
module.exports = { main, pagina, SOLUCIONES };
