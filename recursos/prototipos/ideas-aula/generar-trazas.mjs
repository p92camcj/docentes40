/* Rehace trazas.js con los ejemplos de trazador.js. Uso: node generar-trazas.mjs <ruta de pyodide.mjs> (npm pyodide@0.26.4) */
import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { pathToFileURL } from 'node:url';
const aqui = import.meta.dirname, { loadPyodide } = await import(pathToFileURL(path.resolve(process.argv[2])).href), c = {}, r = {};
vm.runInNewContext(fs.readFileSync(path.join(aqui, 'trazador.js'), 'utf8') + ';this.T = TRAZADOR_PY; this.E = EJEMPLOS_PY', c);
const p = await loadPyodide(); p.runPython(c.T); const f = p.globals.get('_trazar');
for (const k in c.E) { r[k] = JSON.parse(f(c.E[k][1], JSON.stringify(c.E[k][2]))); if (r[k].err) throw new Error(k + ': ' + r[k].err); }
fs.writeFileSync(path.join(aqui, 'trazas.js'), '/* Generado por generar-trazas.mjs con EJEMPLOS_PY (trazador.js) */\nconst TRAZAS = ' + JSON.stringify(r) + ';\n');
