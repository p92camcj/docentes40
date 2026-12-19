#!/usr/bin/env node
/**
 * prompt-reto.js — El prompt de «🧩 Crear un reto con IA» fuera del aula, y la comprobación de lo que devuelve la IA.
 *
 *   node herramientas/prompt-reto.js python "Un programa que pida tres notas y diga la media"   # escribe el prompt
 *   node herramientas/prompt-reto.js --validar respuesta.json                                  # ¿pasa validarRetoPropio_?
 *
 * Usa el código real de src/RetosPropios.gs (promptRetoPropio_ y validarRetoPropio_). Con --validar sale con código 0
 * si el JSON es un reto válido y, si no, escribe los errores tal como se los enseñaría el aula.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = { console };
vm.createContext(ctx);
const SRC = path.join(__dirname, '..', 'src');
fs.readdirSync(SRC).filter(f => f.endsWith('.gs')).forEach(f => vm.runInContext(fs.readFileSync(path.join(SRC, f), 'utf8'), ctx, { filename: f }));

const [a, b] = process.argv.slice(2);
if (a === '--validar' && b) {
  const r = ctx.validarRetoPropio_(fs.readFileSync(b, 'utf8'));
  if (r.ok) { console.log('✔ Reto válido: ' + r.reto.id + ' (' + r.reto.lab + ', ' + r.reto.pruebas.length + ' pruebas)'); process.exit(0); }
  console.log('✘ No pasa validarRetoPropio_:\n- ' + r.errores.join('\n- '));
  process.exit(1);
} else if ((a === 'python' || a === 'linux') && b) {
  process.stdout.write(ctx.promptRetoPropio_(a, b) + '\n');
} else {
  console.error('Uso: node herramientas/prompt-reto.js python|linux "petición"  ·  node herramientas/prompt-reto.js --validar archivo.json');
  process.exit(2);
}
