#!/usr/bin/env node
/**
 * sesiones-chromium.js — Panel docente en Chrome/Chromium sin interfaz: «SdA y sesiones» con los labs de cada sesión como
 * fichas. Añade un lab con «+ Añadir lab», quita otro con ✕, cambia el título, recarga la página y comprueba que todo
 * sigue (guardado automático, sin botón «Guardar sesión»). Después, «+ Sesión» y «Quitar sesión» en una actividad, y que
 * una sesión ya abierta en un grupo no ofrece quitarse. Por último, «Copiar labs a…»: a la siguiente, a las elegidas
 * (también de otra actividad de la SdA) y a una sesión abierta, que pide «Copiar igualmente». Y el cuadro «Labs»: sesiones
 * de cada lab, «Asignar a sesiones…» (guardado solo y en lote, confirmar o deshacer en una abierta, cerrar con un cambio
 * pendiente) y que lo asignado llega a las filas de sesión y lo cambiado en una fila llega al cuadro.
 *
 *   node herramientas/sesiones-chromium.js [ruta de chrome.exe]
 *
 * No despliega ni toca el libro: google.script.run es falso y va a un servidor local con las sesiones en memoria
 * (guardarSesion como el de Sesiones.gs: solo labs del catálogo, en el orden recibido). El catálogo y las versiones son
 * los reales de src/. Mismo arnés DevTools que telemetria-chromium.js (node 22 o posterior). Sale con código 0 si todo cuadra.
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
const PUERTO_CDP = 9334;
const esperar = ms => new Promise(r => setTimeout(r, ms));

/* Código del servidor (solo para el catálogo y las versiones) */
const ctx = { console };
vm.createContext(ctx);
fs.readdirSync(path.join(RAIZ, 'src')).filter(f => f.endsWith('.gs')).forEach(f => vm.runInContext(fs.readFileSync(path.join(RAIZ, 'src', f), 'utf8'), ctx, { filename: f }));
const CATALOGO = vm.runInContext('CATALOGO', ctx);
const versionAula = vm.runInContext('versionDe_("aula")', ctx);

/* «Servidor» en memoria: una SdA con dos actividades; la primera ya tiene la sesión 1 con Linux */
const BD = {
  sdas: [{ sda_id: 'sda-p:1', titulo: 'SdA de prueba', curso: 'TIC I' }],
  actividades: [{ sda_id: 'sda-p:1', act: 'A1', titulo: 'Bits', sesiones: '2', criterios: 'C.1' }, { sda_id: 'sda-p:1', act: 'A2', titulo: 'Redes', sesiones: '1', criterios: '' }],
  sesiones: [{ ses_id: 'sda-p:1-A1-S1', sda_id: 'sda-p:1', act: 'A1', n: '1', titulo: 'Primera', recursos: ['linux'] }],
  aperturas: [],
  guardados: 0
};
/* Como sesionesVisibles_ de Sesiones.gs */
const visibles = (sda, act) => { const a = BD.actividades.find(x => x.sda_id === sda && x.act === act);
  return BD.sesiones.filter(s => s.sda_id === sda && s.act === act).reduce((m, s) => Math.max(m, Number(s.n)), Number(a.sesiones) || 1); };
const FUNCIONES = {
  panelDatos: () => ({ avisos_nuevos: 0, entregas_pendientes: 0, ultima_sincronizacion: '', versiones: [{ id: 'aula', titulo: 'Aula', version: versionAula, historial: [] }],
    grupos: [], aperturas: BD.aperturas, sdas: BD.sdas, actividades: BD.actividades, sesiones: JSON.parse(JSON.stringify(BD.sesiones)),
    catalogo: Object.keys(CATALOGO).map(k => ({ id: k, titulo: CATALOGO[k].titulo, retos: CATALOGO[k].retos, descripcion: CATALOGO[k].descripcion || '', version: '1', entrega: null })) }),
  guardarSesion: s => {
    BD.guardados++;
    const id = s.sda_id + '-' + s.act + '-S' + s.n;
    const f = { ses_id: id, sda_id: s.sda_id, act: s.act, n: String(s.n), titulo: s.titulo || s.act + ' · sesión ' + s.n, recursos: (s.recursos || []).filter(r => CATALOGO[r]) };
    const i = BD.sesiones.findIndex(x => x.ses_id === id);
    if (i >= 0) BD.sesiones[i] = f; else BD.sesiones.push(f);
    return id;
  },
  anadirSesion: (sda, act) => { const n = visibles(sda, act) + 1, f = { ses_id: sda + '-' + act + '-S' + n, sda_id: sda, act, n: String(n), titulo: act + ' · sesión ' + n, recursos: [] };
    BD.sesiones.push(f); return { ses_id: f.ses_id, n, titulo: f.titulo }; },
  quitarSesion: id => { const s = BD.sesiones.find(x => x.ses_id === id), a = BD.actividades.find(x => x.sda_id === s.sda_id && x.act === s.act);
    if (BD.aperturas.some(x => x.ses_id === id)) throw new Error('Esta sesión ya se ha abierto en algún grupo: no se puede quitar.');
    if (Number(s.n) <= Number(a.sesiones) || Number(s.n) < visibles(s.sda_id, s.act)) throw new Error('No se puede quitar.');
    BD.sesiones = BD.sesiones.filter(x => x !== s); return true; },
  /* Como copiarLabsSesion / guardarLabsSesiones_ de Sesiones.gs: sustituye los labs, no toca el título y pide confirmar si hay destinos abiertos */
  copiarLabsSesion: o => {
    BD.copias = (BD.copias || 0) + 1;
    const origen = BD.sesiones.find(s => s.sda_id === o.sda_id && s.act === o.act && Number(s.n) === o.n);
    if (!origen) throw new Error('La sesión de origen aún no tiene labs guardados.');
    const salida = [], abiertas = [], filas = [];
    o.destinos.filter(d => !(d.act === o.act && d.n === o.n)).forEach(d => {
      if (d.n > visibles(o.sda_id, d.act)) throw new Error(d.act + ' no tiene sesión ' + d.n + '.');
      const id = o.sda_id + '-' + d.act + '-S' + d.n, s = BD.sesiones.find(x => x.ses_id === id), antes = s ? s.recursos : [];
      const titulo = s ? s.titulo : d.act + ' · sesión ' + d.n;
      salida.push({ ses_id: id, act: d.act, n: String(d.n), titulo, recursos: origen.recursos.slice() });
      if (s && antes.join() === origen.recursos.join()) return;
      filas.push({ id, s, d, titulo });
      if (BD.aperturas.some(a => a.ses_id === id && a.estado === 'abierta')) abiertas.push({ ses_id: id, titulo, grupos: ['TIC I A'],
        quita: antes.filter(r => origen.recursos.indexOf(r) < 0), anade: origen.recursos.filter(r => antes.indexOf(r) < 0) });
    });
    if (abiertas.length && !o.confirmar) return { confirmar: true, abiertas };
    filas.forEach(f => { if (f.s) f.s.recursos = origen.recursos.slice();
      else BD.sesiones.push({ ses_id: f.id, sda_id: o.sda_id, act: f.d.act, n: String(f.d.n), titulo: f.titulo, recursos: origen.recursos.slice() }); });
    return { copiadas: filas.length, sin_cambios: salida.length - filas.length, sesiones: salida };
  },
  /* Como labsSesiones / resumenLabs_ de Sesiones.gs: por lab, las sesiones que lo usan (en orden) y dónde están abiertas */
  labsSesiones: () => {
    BD.resumenes = (BD.resumenes || 0) + 1;
    const orden = s => BD.actividades.findIndex(a => a.sda_id === s.sda_id && a.act === s.act) * 100 + Number(s.n);
    const ses = BD.sesiones.slice().sort((x, y) => orden(x) - orden(y));
    return { labs: Object.keys(CATALOGO).map(id => { const usos = ses.filter(s => s.recursos.indexOf(id) >= 0).map(s => {
      const act = BD.actividades.find(a => a.sda_id === s.sda_id && a.act === s.act);
      return { ses_id: s.ses_id, sda_id: s.sda_id, sda: 'SdA de prueba', act: s.act, act_titulo: act.titulo, n: s.n, titulo: s.titulo,
        abierta_en: BD.aperturas.some(a => a.ses_id === s.ses_id && a.estado === 'abierta') ? ['TIC I A'] : [] }; });
      return { id, titulo: CATALOGO[id].titulo, retos: CATALOGO[id].retos, usos, abierto: usos.some(u => u.abierta_en.length) }; }) };
  },
  /* Como asignarLabSesiones de Sesiones.gs: el lab queda justo en las marcadas (al final), pide confirmar si cambia una abierta */
  asignarLabSesiones: o => {
    BD.asignaciones = (BD.asignaciones || 0) + 1;
    const cambios = [], vistas = {};
    o.sesiones.forEach(d => { const id = d.sda_id + '-' + d.act + '-S' + d.n; if (vistas[id]) return; vistas[id] = true;
      const s = BD.sesiones.find(x => x.ses_id === id), labs = s ? s.recursos : [];
      if (labs.indexOf(o.lab) < 0) cambios.push({ id, s, d, recursos: labs.concat([o.lab]) }); });
    BD.sesiones.forEach(s => { if (!vistas[s.ses_id] && s.recursos.indexOf(o.lab) >= 0) cambios.push({ id: s.ses_id, s, d: s, recursos: s.recursos.filter(r => r !== o.lab) }); });
    const abiertas = cambios.filter(c => BD.aperturas.some(a => a.ses_id === c.id && a.estado === 'abierta')).map(c => ({ ses_id: c.id, titulo: c.s.titulo, grupos: ['TIC I A'],
      quita: c.s.recursos.filter(r => c.recursos.indexOf(r) < 0), anade: c.recursos.filter(r => c.s.recursos.indexOf(r) < 0) }));
    if (abiertas.length && !o.confirmar) return { confirmar: true, abiertas };
    const salida = cambios.map(c => { const titulo = c.s ? c.s.titulo : c.d.act + ' · sesión ' + c.d.n;
      if (c.s) c.s.recursos = c.recursos; else BD.sesiones.push({ ses_id: c.id, sda_id: c.d.sda_id, act: c.d.act, n: String(c.d.n), titulo, recursos: c.recursos });
      return { ses_id: c.id, sda_id: c.d.sda_id, act: c.d.act, n: String(c.d.n), titulo, recursos: c.recursos.slice() }; });
    return { cambiadas: salida.length, sesiones: salida, labs: FUNCIONES.labsSesiones().labs };
  },
  /* Como impactoLabsSesiones de Sesiones.gs, simplificado: el criterio de la actividad se pierde o se gana al quitar o añadir */
  impactoLabsSesiones: o => {
    BD.impactos = (BD.impactos || 0) + 1;
    const sesiones = [], labs = [];
    o.sesiones.forEach(d => {
      const id = d.sda_id + '-' + d.act + '-S' + d.n, s = BD.sesiones.find(x => x.ses_id === id), antes = s ? s.recursos : [];
      const despues = d.recursos.filter(r => CATALOGO[r]);
      if (s && antes.join() === despues.join()) return;
      const abierta = BD.aperturas.some(a => a.ses_id === id && a.estado === 'abierta'), titulo = s ? s.titulo : d.act + ' · sesión ' + d.n;
      const quita = antes.filter(r => despues.indexOf(r) < 0), anade = despues.filter(r => antes.indexOf(r) < 0);
      sesiones.push({ ses_id: id, titulo, abierta_en: abierta ? ['TIC I A'] : [], quita, anade });
      const act = BD.actividades.find(a => a.sda_id === d.sda_id && a.act === d.act);
      const crit = r => act.criterios ? [{ codigo: act.criterios, texto: 'Criterio de prueba', retos: CATALOGO[r].retos }] : [];
      quita.forEach(r => labs.push({ lab: r, titulo: CATALOGO[r].titulo, quita_de: [titulo], anade_a: [], deja_de_verlo: abierta ? ['TIC I A'] : [], empieza_a_verlo: [],
        alumnos_con_progreso: (BD.progreso || {})[r] || 0, pierde: crit(r), gana: [] }));
      anade.forEach(r => labs.push({ lab: r, titulo: CATALOGO[r].titulo, quita_de: [], anade_a: [titulo], deja_de_verlo: [], empieza_a_verlo: abierta ? ['TIC I A'] : [],
        alumnos_con_progreso: null, pierde: [], gana: crit(r) }));
    });
    return { sesiones, labs, confirmar: sesiones.some(s => s.abierta_en.length) || labs.some(l => l.quita_de.length && l.alumnos_con_progreso > 0) };
  },
  retosCriteriosTareas: () => ({ lab: 'linux', labs: [], retos: [], opciones: [] }),
  ajustesTareas: () => ({ hora_cierre: '23:59', hora_informe: '15:00', por_defecto: { hora_cierre: '23:59', hora_informe: '15:00' } })
};

function pagina() {
  const falso = [
    'window.google = { script: { run: (function corredor(ok, ko) { return new Proxy({}, { get: function (_, p) {',
    '  if (p === "withSuccessHandler") return function (f) { return corredor(f, ko); };',
    '  if (p === "withFailureHandler") return function (f) { return corredor(ok, f); };',
    '  return function () { var args = Array.prototype.slice.call(arguments);',
    '    fetch("/srv", { method: "POST", body: JSON.stringify({ fn: p, args: args }) }).then(function (r) { return r.json(); })',
    '      .then(function (x) { if (x.error) { if (ko) ko(new Error(x.error)); } else if (ok) ok(x.valor); }); }; } }); })() } };'
  ].join('\n');
  const html = fs.readFileSync(path.join(RAIZ, 'src', 'Interfaz.html'), 'utf8')
    .replace('<?!= datos ?>', JSON.stringify({ docente: true, url: 'http://localhost/aula' })).replace('<?!= avisos ?>', '');
  return html.replace('<script>', '<script>' + falso + '</script>\n<script>');
}

async function abrir(url) {
  const t = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/new?about:blank', { method: 'PUT' })).json();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
  let id = 0; const pend = {}; const errores = [];
  ws.onmessage = ev => { const m = JSON.parse(ev.data); if (m.id && pend[m.id]) { pend[m.id](m); delete pend[m.id]; }
    if (m.method === 'Runtime.exceptionThrown') errores.push(m.params.exceptionDetails.exception ? m.params.exceptionDetails.exception.description : m.params.exceptionDetails.text); };
  const cdp = (method, params) => new Promise((ok, ko) => { const n = ++id; pend[n] = m => m.error ? ko(new Error(method + ': ' + m.error.message)) : ok(m.result); ws.send(JSON.stringify({ id: n, method, params: params || {} })); });
  const js = async expr => { const r = await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Page.navigate', { url });
  return { ws, cdp, js, errores };
}

async function main() {
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('No encuentro Chrome/Chromium: pásalo como argumento');
  const servidor = http.createServer((req, res) => {
    if (req.url === '/srv') {
      let cuerpo = '';
      req.on('data', d => { cuerpo += d; });
      req.on('end', () => { const q = JSON.parse(cuerpo); let r;
        try { r = { valor: FUNCIONES[q.fn] ? FUNCIONES[q.fn].apply(null, q.args) : null }; } catch (e) { r = { error: e.message }; }
        res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(r)); });
      return;
    }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(pagina());
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + servidor.address().port + '/';
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'ses-panel-'));
  const nav = spawn(chrome, ['--headless=new', '--remote-debugging-port=' + PUERTO_CDP, '--user-data-dir=' + perfil, '--no-first-run',
    '--no-default-browser-check', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  const todos = [];
  const comprobar = (nombre, ok, detalle) => { todos.push(!!ok); console.log((ok ? '✔ ' : '✘ ') + nombre + (detalle !== undefined ? ' → ' + JSON.stringify(detalle) : '')); };
  try {
    let lista = null;
    for (let i = 0; i < 50 && !lista; i++) { try { lista = await (await fetch('http://127.0.0.1:' + PUERTO_CDP + '/json/list')).json(); } catch (e) { await esperar(200); } }
    if (!lista) throw new Error('Chrome no responde en el puerto ' + PUERTO_CDP);
    const p = await abrir(base);
    const { js } = p;
    const hasta = async (expr, ms) => { for (let i = 0; i < (ms || 5000) / 100; i++) { if (await js(expr).catch(() => false)) return true; await esperar(100); } return false; };
    const irASdA = async () => {
      await hasta('!!document.querySelector("#menu button")');
      await js('[].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "SdA y sesiones")[0].click()');
      return hasta('document.querySelectorAll(".sesion").length === 3');
    };
    const fichas = i => js('[].slice.call(document.querySelectorAll(".sesion")[' + i + '].querySelectorAll(".ficha")).map(f => f.dataset.lab)');
    const esperaGuardado = n => hasta('document.querySelectorAll(".sesion")[' + n + '].textContent.indexOf("✓ Guardado") >= 0');

    comprobar('se ven las 3 sesiones (A1 × 2 y A2 × 1)', await irASdA());
    comprobar('la sesión 1 sale con su lab como ficha', JSON.stringify(await fichas(0)) === '["linux"]', await fichas(0));
    comprobar('sin casillas ni botón «Guardar sesión»', await js('!document.querySelector(".sesion input[type=checkbox]") && ![].slice.call(document.querySelectorAll("button")).some(b => /Guardar sesión/.test(b.textContent))'));

    /* Añadir Python a la sesión 1 */
    await js('document.querySelectorAll(".sesion")[0].querySelector(".anadir-lab").click()');
    comprobar('«+ Añadir lab» abre el selector', await hasta('!!document.querySelector(".modal-fondo .opcion-lab")'));
    const opciones = await js('[].slice.call(document.querySelectorAll(".opcion-lab")).map(o => ({ id: o.dataset.lab, texto: o.textContent }))');
    comprobar('el selector no ofrece el lab que ya está y trae todos los demás', opciones.length === Object.keys(CATALOGO).length - 1 && !opciones.some(o => o.id === 'linux'), opciones.map(o => o.id));
    const py = opciones.filter(o => o.id === 'python')[0] || { texto: '' };
    comprobar('cada opción con título, nº de retos y descripción', py.texto.indexOf('Python básico') >= 0 && py.texto.indexOf(CATALOGO.python.retos + ' retos') >= 0 && py.texto.indexOf(CATALOGO.python.descripcion) >= 0, py.texto);
    comprobar('un lab sin retos lo dice', (opciones.filter(o => o.id === 'talentland')[0] || { texto: '' }).texto.indexOf('sin retos') >= 0);
    await js('document.querySelector(".opcion-lab[data-lab=python] button").click()');
    comprobar('al añadir se cierra el selector', !(await js('!!document.querySelector(".modal-fondo")')));
    comprobar('al añadir se guarda solo y avisa «Guardado»', await esperaGuardado(0) && (await js('document.getElementById("aviso").textContent')) === 'Guardado');
    comprobar('el servidor tiene linux y python, en ese orden', JSON.stringify(BD.sesiones[0].recursos) === '["linux","python"]', BD.sesiones[0].recursos);
    comprobar('al añadir dice qué criterios heredan sus retos', (await js('document.querySelectorAll(".sesion")[0].textContent')).indexOf(CATALOGO.python.titulo + ' hereda C.1') >= 0 && BD.impactos === 1);

    /* Quitar Linux con ✕ (sesión cerrada y sin progreso: no pide confirmar) */
    await js('document.querySelector(".sesion .ficha[data-lab=linux] .quitar:not(.subir):not(.bajar)").click()');
    comprobar('al quitar desaparece la ficha', await hasta('document.querySelectorAll(".sesion")[0].querySelectorAll(".ficha").length === 1') && JSON.stringify(await fichas(0)) === '["python"]', await fichas(0));
    comprobar('sin nada que confirmar no sale el aviso', !(await js('!!document.querySelector(".aviso-quitar")')));
    await hasta('document.querySelectorAll(".sesion")[0].textContent.indexOf("✓ Guardado") >= 0');
    await hasta('false', 400);
    comprobar('al quitar se guarda solo', JSON.stringify(BD.sesiones[0].recursos) === '["python"]', BD.sesiones[0].recursos);

    /* Título: se guarda al salir del campo */
    const antes = BD.guardados;
    await js('(() => { const t = document.querySelectorAll(".sesion")[0].querySelector("input[type=text]"); t.focus(); t.select(); })()');
    await p.cdp('Input.insertText', { text: 'Primera sesión de Python' });
    await hasta('false', 300);
    comprobar('escribir el título no guarda mientras se escribe', BD.guardados === antes);
    await js('document.querySelectorAll(".sesion")[0].querySelector("input[type=text]").blur()');
    await hasta('false', 400);
    comprobar('al salir del campo se guarda el título', BD.sesiones[0].titulo === 'Primera sesión de Python' && BD.guardados === antes + 1, BD.sesiones[0].titulo);

    /* Sesión que aún no existía: Escape cierra el selector; luego se añade von Neumann */
    await js('document.querySelectorAll(".sesion")[1].querySelector(".anadir-lab").click()');
    await hasta('!!document.querySelector(".modal-fondo")');
    await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    comprobar('Escape cierra el selector sin guardar', !(await js('!!document.querySelector(".modal-fondo")')) && BD.sesiones.length === 1);
    await js('document.querySelectorAll(".sesion")[1].querySelector(".anadir-lab").click()');
    await hasta('!!document.querySelector(".modal-fondo")');
    await js('document.querySelector(".opcion-lab[data-lab=vonneumann] button").click()');
    await esperaGuardado(1);
    comprobar('una sesión nueva se crea al añadir su primer lab', BD.sesiones.length === 2 && BD.sesiones[1].ses_id === 'sda-p:1-A1-S2' && JSON.stringify(BD.sesiones[1].recursos) === '["vonneumann"]', BD.sesiones[1]);

    /* Recargar la página: todo sigue */
    await p.cdp('Page.reload');
    await esperar(300);
    comprobar('tras recargar vuelve a pintar las sesiones', await irASdA());
    comprobar('tras recargar, la sesión 1 sigue con Python y su título', JSON.stringify(await fichas(0)) === '["python"]' &&
      (await js('document.querySelectorAll(".sesion")[0].querySelector("input[type=text]").value')) === 'Primera sesión de Python', await fichas(0));
    comprobar('tras recargar, la sesión 2 sigue con von Neumann', JSON.stringify(await fichas(1)) === '["vonneumann"]', await fichas(1));
    comprobar('la sesión sin labs dice «Sin labs»', await js('document.querySelectorAll(".sesion")[2].textContent.indexOf("Sin labs") >= 0'));
    comprobar('sin labs, «Copiar labs a…» está desactivado', await js('document.querySelectorAll(".sesion")[2].querySelector(".copiar-labs").disabled'));

    /* «+ Sesión» y «Quitar sesión» (A1 trae 2 sesiones del Generador) */
    const botonesA1 = () => js('[].slice.call(document.querySelector(".sesiones-act[data-act=A1]").querySelectorAll("button.anadir-sesion, button.quitar-sesion")).map(b => b.textContent)');
    comprobar('A1 tiene «+ Sesión» y no «Quitar sesión» (sus 2 sesiones son del Generador)', JSON.stringify(await botonesA1()) === '["+ Sesión"]', await botonesA1());
    await js('document.querySelector(".sesiones-act[data-act=A1] .anadir-sesion").click()');
    comprobar('«+ Sesión» añade la fila 3 al final de A1', await hasta('document.querySelectorAll(".sesiones-act[data-act=A1] .sesion").length === 3') &&
      (await js('document.querySelectorAll(".sesiones-act[data-act=A1] .sesion")[2].querySelector("input[type=text]").value')) === 'A1 · sesión 3' && BD.sesiones.some(s => s.ses_id === 'sda-p:1-A1-S3'));
    comprobar('la sesión añadida se puede quitar', JSON.stringify(await botonesA1()) === '["+ Sesión","Quitar sesión 3"]', await botonesA1());
    await js('document.querySelector(".sesiones-act[data-act=A1] .quitar-sesion").click()');
    comprobar('«Quitar sesión» la borra del servidor y de la pantalla', await hasta('document.querySelectorAll(".sesiones-act[data-act=A1] .sesion").length === 2') &&
      !BD.sesiones.some(s => s.ses_id === 'sda-p:1-A1-S3') && JSON.stringify(await botonesA1()) === '["+ Sesión"]', await botonesA1());
    await js('document.querySelector(".sesiones-act[data-act=A1] .anadir-sesion").click()');
    await hasta('document.querySelectorAll(".sesiones-act[data-act=A1] .sesion").length === 3');
    BD.aperturas.push({ grupo_id: 'G1', ses_id: 'sda-p:1-A1-S3', estado: 'cerrada' });
    await p.cdp('Page.reload');
    await esperar(300);
    await hasta('!!document.querySelector("#menu button")');
    await js('[].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "SdA y sesiones")[0].click()');
    await hasta('document.querySelectorAll(".sesion").length === 4');
    comprobar('tras recargar, la sesión añadida sigue y, ya abierta en un grupo, no se puede quitar', (await js('document.querySelectorAll(".sesiones-act[data-act=A1] .sesion").length')) === 3 &&
      JSON.stringify(await botonesA1()) === '["+ Sesión"]', await botonesA1());

    /* «Copiar labs a…»: filas 0-2 = A1 sesiones 1-3, fila 3 = A2 sesión 1 */
    const abrirCopia = async i => { await js('document.querySelectorAll(".sesion")[' + i + '].querySelector(".copiar-labs").click()'); return hasta('!!document.querySelector(".modal-fondo .copiar-elegidas")'); };
    const modalAbierto = () => js('!!document.querySelector(".modal-fondo")');
    comprobar('«Copiar labs a…» abre el selector', await abrirCopia(0));
    const rapidos = await js('[].slice.call(document.querySelectorAll(".modal .copiar-siguiente, .modal .copiar-actividad")).map(b => b.textContent)');
    comprobar('ofrece la siguiente y todas las de la actividad', JSON.stringify(rapidos) === '["A la siguiente (sesión 2)","A todas las de A1 (2)"]', rapidos);
    comprobar('para elegir salen las demás sesiones de la SdA (no la de origen)', (await js('document.querySelectorAll(".modal .destino-copia").length')) === 3);
    await js('document.querySelector(".modal .copiar-siguiente").click()');
    await hasta('!document.querySelector(".modal-fondo")');
    comprobar('«A la siguiente» copia y cierra', !(await modalAbierto()) && JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos) === '["python"]' &&
      (await js('document.getElementById("aviso").textContent')) === 'Labs copiados a 1 sesión');
    comprobar('la fila de destino se actualiza sin recargar', JSON.stringify(await fichas(1)) === '["python"]', await fichas(1));
    /* Elegir: la sesión 3 de A1 y la 1 de A2 (que aún no tenía fila) */
    await abrirCopia(0);
    await js('document.querySelector(".modal details.elegir-destinos").open = true');
    await js('document.querySelector(".modal input[data-act=A1][data-n=\'3\']").click(); document.querySelector(".modal input[data-act=A2][data-n=\'1\']").click();');
    comprobar('el botón cuenta las elegidas', (await js('document.querySelector(".modal .copiar-elegidas").textContent')) === 'Copiar a las elegidas (2)');
    const copiasAntes = BD.copias;
    await js('document.querySelector(".modal .copiar-elegidas").click()');
    await hasta('!document.querySelector(".modal-fondo")');
    comprobar('copia a las elegidas en una sola llamada', BD.copias === copiasAntes + 1 && JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A2-S1').recursos) === '["python"]' &&
      JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S3').recursos) === '["python"]');
    comprobar('las dos filas de destino se actualizan', JSON.stringify([await fichas(2), await fichas(3)]) === '[["python"],["python"]]', [await fichas(2), await fichas(3)]);
    comprobar('el título del destino no cambia', (await js('document.querySelectorAll(".sesion")[2].querySelector("input[type=text]").value')) === 'A1 · sesión 3');
    /* Destino abierto: se avisa en el selector y solo se copia con «Copiar igualmente» */
    BD.aperturas.push({ grupo_id: 'G1', ses_id: 'sda-p:1-A1-S2', estado: 'abierta' });
    await js('document.querySelectorAll(".sesion")[0].querySelector(".anadir-lab").click()');
    await hasta('!!document.querySelector(".modal-fondo .opcion-lab")');
    await js('document.querySelector(".opcion-lab[data-lab=linux] button").click()');
    await esperaGuardado(0);
    await abrirCopia(0);
    await js('document.querySelector(".modal .copiar-siguiente").click()');
    comprobar('con un destino abierto avisa en el selector', await hasta('!!document.querySelector(".modal .aviso-abiertas")'));
    const textoAviso = await js('document.querySelector(".modal .aviso-abiertas").textContent');
    comprobar('el aviso dice qué sesión, en qué grupo y qué lab se añade', textoAviso.indexOf('Primera') < 0 && textoAviso.indexOf('TIC I A') >= 0 && textoAviso.indexOf('se añade ' + CATALOGO.linux.titulo) >= 0, textoAviso);
    comprobar('sin confirmar no se copia', JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos) === '["python"]');
    await js('document.querySelector(".modal .copiar-igualmente").click()');
    await hasta('!document.querySelector(".modal-fondo")');
    comprobar('«Copiar igualmente» copia', JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos) === '["python","linux"]' &&
      JSON.stringify(await fichas(1)) === '["python","linux"]', await fichas(1));
    await abrirCopia(0);
    await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    comprobar('Escape cierra el selector de copia', !(await modalAbierto()));
    await p.cdp('Page.reload');
    await esperar(300);
    await hasta('!!document.querySelector("#menu button")');
    await js('[].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "SdA y sesiones")[0].click()');
    await hasta('document.querySelectorAll(".sesion").length === 4');
    comprobar('tras recargar, las copias siguen', JSON.stringify([await fichas(1), await fichas(2), await fichas(3)]) === '[["python","linux"],["python"],["python"]]');

    /* Cuadro «Labs»: un bloque por lab con sus sesiones; «Asignar a sesiones…» guarda solo y en lote y llega a las filas */
    const usos = id => js('[].slice.call(document.querySelectorAll(".tarjeta-labs .lab-usos[data-lab=' + id + '] .uso-lab")).map(u => u.dataset.ses)');
    comprobar('el cuadro «Labs» tiene un bloque por lab del catálogo', await hasta('document.querySelectorAll(".tarjeta-labs .lab-usos").length === ' + Object.keys(CATALOGO).length));
    comprobar('Python se usa en las 4 sesiones, en orden', JSON.stringify(await usos('python')) === JSON.stringify(['sda-p:1-A1-S1', 'sda-p:1-A1-S2', 'sda-p:1-A1-S3', 'sda-p:1-A2-S1']), await usos('python'));
    const textoUso = await js('document.querySelector(".tarjeta-labs .lab-usos[data-lab=python] .uso-lab[data-ses=\'sda-p:1-A1-S2\']").textContent');
    comprobar('cada uso dice SdA, actividad, sesión, título y si está abierta', textoUso.indexOf('SdA de prueba · A1 Bits · sesión 2') >= 0 && textoUso.indexOf('abierta en TIC I A') >= 0, textoUso);
    comprobar('un lab sin sesiones lo dice', (await usos('vonneumann')).length === 0 && await js('document.querySelector(".tarjeta-labs .lab-usos[data-lab=vonneumann]").textContent.indexOf("Ninguna sesión usa este lab") >= 0'));
    comprobar('el cuadro «Labs» se puede plegar', await js('!!document.querySelector(".tarjeta-labs .plegar, .tarjeta-labs [aria-expanded]")'));
    const abrirAsignar = async id => { await js('document.querySelector(".tarjeta-labs .lab-usos[data-lab=' + id + '] .asignar-lab").click()'); return hasta('!!document.querySelector(".modal .destino-lab")'); };
    const casilla = (act, n) => 'document.querySelector(".modal input[data-act=' + act + '][data-n=\'' + n + '\']")';
    comprobar('«Asignar a sesiones…» abre las casillas de todas las sesiones, por actividad', await abrirAsignar('vonneumann') &&
      (await js('document.querySelectorAll(".modal .destino-lab input[type=checkbox]").length')) === 4 && (await js('document.querySelectorAll(".modal .destino-lab input:checked").length')) === 0 &&
      (await js('document.querySelector(".modal").textContent.indexOf("A2 · Redes") >= 0')));
    const asignacionesAntes = BD.asignaciones || 0;
    await js(casilla('A1', 3) + '.click(); ' + casilla('A2', 1) + '.click();');
    comprobar('al marcar se guarda solo, en una sola llamada', await hasta('document.querySelector(".modal .estado-asignar").textContent === "✓ Guardado"') && BD.asignaciones === asignacionesAntes + 1 &&
      JSON.stringify([BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S3').recursos, BD.sesiones.find(s => s.ses_id === 'sda-p:1-A2-S1').recursos]) === '[["python","vonneumann"],["python","vonneumann"]]');
    comprobar('las filas de esas sesiones lo muestran sin recargar', JSON.stringify([await fichas(2), await fichas(3)]) === '[["python","vonneumann"],["python","vonneumann"]]', [await fichas(2), await fichas(3)]);
    comprobar('el cuadro «Labs» se pone al día', JSON.stringify(await usos('vonneumann')) === JSON.stringify(['sda-p:1-A1-S3', 'sda-p:1-A2-S1']), await usos('vonneumann'));
    /* Quitar de una y poner en otra abierta: avisa y solo guarda con «Cambiar igualmente» */
    await js(casilla('A1', 3) + '.click(); ' + casilla('A1', 2) + '.click();');
    comprobar('si cambia una sesión abierta, avisa antes', await hasta('!!document.querySelector(".modal .aviso-abiertas")') &&
      (await js('document.querySelector(".modal .aviso-abiertas").textContent')).indexOf('se añade ' + CATALOGO.vonneumann.titulo) >= 0);
    comprobar('sin confirmar no se guarda', JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S3').recursos) === '["python","vonneumann"]');
    await js('document.querySelector(".modal .cambiar-igualmente").click()');
    comprobar('«Cambiar igualmente» guarda las dos', await hasta('document.querySelector(".modal .estado-asignar").textContent === "✓ Guardado"') &&
      JSON.stringify([BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos, BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S3').recursos]) === '[["python","linux","vonneumann"],["python"]]');
    comprobar('y las filas lo muestran', JSON.stringify([await fichas(1), await fichas(2)]) === '[["python","linux","vonneumann"],["python"]]', [await fichas(1), await fichas(2)]);
    await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    comprobar('Escape cierra el selector', !(await modalAbierto()));
    /* «Deshacer»: quitar Linux de la sesión abierta y deshacer no guarda nada */
    await abrirAsignar('linux');
    const asig = BD.asignaciones;
    await js(casilla('A1', 2) + '.click()');
    await hasta('!!document.querySelector(".modal .aviso-abiertas")');
    await js('document.querySelector(".modal .deshacer-asignar").click()');
    comprobar('«Deshacer» vuelve a marcar la casilla y no guarda', (await js(casilla('A1', 2) + '.checked')) && BD.asignaciones === asig + 1 &&
      JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos) === '["python","linux","vonneumann"]');
    /* Cerrar con un cambio aún sin enviar: se guarda antes de cerrar */
    await js(casilla('A2', 1) + '.click()');
    await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }))');
    comprobar('cerrar con un cambio pendiente lo guarda y luego cierra', await hasta('!document.querySelector(".modal-fondo")') &&
      JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A2-S1').recursos) === '["python","vonneumann","linux"]' && JSON.stringify(await fichas(3)) === '["python","vonneumann","linux"]');
    /* Desde la fila: quitar von Neumann de A2 S1 con ✕ y el cuadro «Labs» se pone al día */
    await js('document.querySelectorAll(".sesion")[3].querySelector(".ficha[data-lab=vonneumann] .quitar:not(.subir):not(.bajar)").click()');
    comprobar('lo que se cambia en una fila llega al cuadro «Labs»', await hasta('JSON.stringify([].slice.call(document.querySelectorAll(".tarjeta-labs .lab-usos[data-lab=vonneumann] .uso-lab")).map(u => u.dataset.ses)) === \'["sda-p:1-A1-S2"]\''), await usos('vonneumann'));
    await p.cdp('Page.reload');
    await esperar(300);
    await hasta('!!document.querySelector("#menu button")');
    await js('[].slice.call(document.querySelectorAll("#menu button")).filter(b => b.textContent === "SdA y sesiones")[0].click()');
    await hasta('document.querySelectorAll(".sesion").length === 4');
    comprobar('tras recargar, las filas siguen con lo asignado', JSON.stringify([await fichas(0), await fichas(1), await fichas(2), await fichas(3)]) === '[["python","linux"],["python","linux","vonneumann"],["python"],["python","linux"]]',
      [await fichas(0), await fichas(1), await fichas(2), await fichas(3)]);
    /* ✕ en una sesión abierta con alumnado con progreso: explica el impacto y solo quita con «Quitar igualmente» */
    BD.progreso = { python: 2 };
    const quitarPy = 'document.querySelectorAll(".sesion")[1].querySelector(".ficha[data-lab=python] .quitar:not(.subir):not(.bajar)").click()';
    const guardadosAntes = BD.guardados;
    await js(quitarPy);
    comprobar('quitar un lab usado pide confirmar en la fila', await hasta('!!document.querySelectorAll(".sesion")[1].querySelector(".aviso-quitar")'));
    const textoQuitar = await js('document.querySelector(".aviso-quitar").textContent');
    comprobar('el aviso dice grupos que dejan de verlo, alumnado con progreso (no se borra) y criterios que se pierden',
      textoQuitar.indexOf('Deja de verlo el alumnado de TIC I A') >= 0 && textoQuitar.indexOf('2 alumnos tienen progreso en este lab: no se borra') >= 0 &&
      textoQuitar.indexOf('dejan de heredar C.1 (' + CATALOGO.python.retos + ' retos)') >= 0, textoQuitar);
    comprobar('sin confirmar no se guarda ni desaparece la ficha', BD.guardados === guardadosAntes && JSON.stringify(await fichas(1)) === '["python","linux","vonneumann"]');
    await js('document.querySelector(".aviso-quitar .no-quitar").click()');
    comprobar('«No quitar» cierra el aviso sin cambios', !(await js('!!document.querySelector(".aviso-quitar")')) && BD.guardados === guardadosAntes &&
      JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos) === '["python","linux","vonneumann"]');
    await js(quitarPy);
    await hasta('!!document.querySelector(".aviso-quitar .quitar-igualmente")');
    await js('document.querySelector(".aviso-quitar .quitar-igualmente").click()');
    comprobar('«Quitar igualmente» lo quita y guarda', await esperaGuardado(1) && JSON.stringify(BD.sesiones.find(s => s.ses_id === 'sda-p:1-A1-S2').recursos) === '["linux","vonneumann"]' &&
      JSON.stringify(await fichas(1)) === '["linux","vonneumann"]' && !(await js('!!document.querySelector(".aviso-quitar")')), await fichas(1));
    comprobar('sin errores de JavaScript en la página', !p.errores.length, p.errores);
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
