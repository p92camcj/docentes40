#!/usr/bin/env node
/**
 * simular.js — Ejecuta PruebaClassroom.gs con un Classroom FALSO (sin Google) para comprobar que los pasos,
 * el informe y la limpieza funcionan antes de llevarlo al editor de Apps Script.
 *
 *   node aula-interactiva/pruebas-classroom/simular.js
 *
 * No dice nada de la API real: lo que permite Classroom solo se sabe ejecutando la prueba en el Taller.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, 'PruebaClassroom.gs'), 'utf8');
const P = { ALUMNO_PRUEBA: 'ficticio@ejemplo.es' };
const logs = [];
const sub = { id: 'S1', courseWorkId: null, state: 'NEW', assignmentSubmission: {},
  submissionHistory: [{ stateHistory: { state: 'CREATED', stateTimestamp: 't0', actorUserId: 'U1' } }] };
let creada = null;
const SS = {
  list: (c, w) => ({ studentSubmissions: [Object.assign(sub, { courseWorkId: w })] }),
  patch: (r) => Object.assign(sub, r),
  modifyAttachments: (r) => { sub.assignmentSubmission.attachments = r.addAttachments; return sub; },
  return: () => {
    sub.state = 'RETURNED';
    sub.submissionHistory.push({ stateHistory: { state: 'RETURNED', stateTimestamp: 't9', actorUserId: 'PROF' } },
      { gradeHistory: { gradeChangeType: 'ASSIGNED_GRADE_POINTS_EARNED_CHANGE', pointsEarned: 8, maxPoints: 10, gradeTimestamp: 't8', actorUserId: 'PROF' } });
  },
  turnIn: () => { throw new Error('PERMISSION_DENIED (simulado)'); },
  reclaim: () => { throw new Error('PERMISSION_DENIED (simulado)'); }
};
const ctx = {
  Logger: { log: s => logs.push(s) },
  PropertiesService: { getScriptProperties: () => ({
    getProperty: k => (P[k] == null ? null : P[k]), setProperty: (k, v) => { P[k] = String(v); }, deleteProperty: k => { delete P[k]; } }) },
  Utilities: { formatDate: (d, tz, f) => (f === 'XXX' ? '+01:00' : d.toISOString().slice(0, 10)) },
  Classroom: { Courses: {
    get: () => ({ name: 'Taller', courseState: 'ACTIVE' }),
    Students: { list: () => ({ students: [{ userId: 'U1', profile: { emailAddress: 'Ficticio@Ejemplo.es' } }] }) },
    CourseWork: {
      list: () => ({ courseWork: [{ associatedWithDeveloper: false }] }),
      create: (r) => { creada = r; return Object.assign({ id: 'CW1', associatedWithDeveloper: true, alternateLink: 'L' }, r); },
      remove: () => {},
      StudentSubmissions: SS
    }
  } }
};
vm.createContext(ctx);
vm.runInContext(src, ctx, { filename: 'PruebaClassroom.gs' });
['paso1_permisos', 'paso2_crearTarea', 'paso3_adjuntarEnlace', 'paso4_leerEntrega', 'paso5_calificarYDevolver',
  'paso6_entregarPorElAlumno', 'paso7_tareaManual', 'limpiar'].forEach(f => ctx[f]());
console.log(logs.join('\n'));
console.log(ctx.informe());

const fallos = [];
const res = JSON.parse(P.PRUEBA_RESULTADOS);
const ok = paso => (res.find(r => r.paso.indexOf(paso) === 0) || {}).ok;
['1 permisos: leer curso', '1 permisos: localizar', '2 crear', '3 adjuntar', '4 leer', '5a', '5b', '5c', 'limpiar']
  .forEach(p => { if (!ok(p)) fallos.push('debía ir bien: ' + p); });
['6a', '6b'].forEach(p => { if (ok(p)) fallos.push('debía fallar (simulado): ' + p); });
if (JSON.stringify(creada.dueTime) !== '{"hours":22,"minutes":59}') fallos.push('hora UTC mal: ' + JSON.stringify(creada.dueTime));
if (JSON.stringify(creada.individualStudentsOptions.studentIds) !== '["U1"]') fallos.push('no va solo al alumno ficticio');
if (P.TAREA_ID) fallos.push('limpiar no quitó TAREA_ID');
if (/ficticio@|U1/i.test(P.PRUEBA_RESULTADOS)) fallos.push('el informe lleva el correo o el userId');
console.log(fallos.length ? '\nFALLOS:\n- ' + fallos.join('\n- ') : '\nSimulación correcta (' + res.length + ' resultados).');
process.exit(fallos.length ? 1 : 0);
