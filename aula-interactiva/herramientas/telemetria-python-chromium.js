#!/usr/bin/env node
/**
 * telemetria-python-chromium.js — Atajo de «node herramientas/telemetria-chromium.js python [ruta de chrome.exe]».
 * La sesión en Chrome de los tres labs con retos (Python, Linux, von Neumann) está en telemetria-chromium.js.
 */
'use strict';
process.argv.splice(2, 0, 'python');
require('./telemetria-chromium.js').main().catch(e => { console.error(e); process.exit(1); });
