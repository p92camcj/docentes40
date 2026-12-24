module.exports = [
['aula-interactiva/herramientas/probar.js', [[`nota: '10', detalle: '{"0":1,"1":1}' }]);`, `nota: '10', detalle: JSON.stringify({ [ids[0]]: 1, [ids[1]]: 1 }) }]);`]]],
['aula-interactiva/herramientas/retos-propios-chromium.js', [
  [` * validarRetoPropio_) y uno aprobado para la sesión 2 con comparación «exacta». Comprueba que se ven como los demás`,
   ` * validarRetoPropio_) y tres aprobados: en la sesión 2, uno evaluable que cuenta (comparación «exacta»); en la 1, uno
 * evaluable que a este alumno no le cuenta y otro ya hecho en otro equipo que sí. Comprueba que se ven como los demás`],
  [` * código inicial y con un error típico), que no cambian la nota ni van a guardarRetoPython, y que la telemetría lleva su
 * reto_id.`, ` * código inicial y con un error típico), que los de práctica no van al servidor y los aprobados sí, que en la nota de la
 * sesión solo entran los que cuentan (con el coste de su pista 2) y que la telemetría lleva su reto_id.`],
  [`sesion: 2, propuesto: 'un compañero o una compañera', reto: v(TABLA) }
  ];`, `sesion: 2, propuesto: 'un compañero o una compañera', nota: 'cuenta', hecho: '', reto: v(TABLA) },
    { reto_id: 'RP-EXENT004', tipo: 'sesion', sesion: 1, propuesto: 'tu profesor', nota: 'practica', hecho: '', reto: v(Object.assign({}, TABLA, { id: 'py-exento', titulo: 'El exento' })) },
    { reto_id: 'RP-HECHO005', tipo: 'sesion', sesion: 1, propuesto: 'tu profesor', nota: 'cuenta', hecho: '2026-12-20T10:00:00.000Z', reto: v(Object.assign({}, TABLA, { id: 'py-hecho', titulo: 'El ya hecho' })) }
  ];`],
  [`PROPIOS.length === 3`, `PROPIOS.length === 5`],
  [`el subtítulo dice que el propuesto aún no cuenta', /1 reto propuesto, que aún no cuenta para la nota/`, `el subtítulo dice que el propuesto cuenta', /0 de 1 reto propuesto, que cuenta para la nota/`],
  [`  /* «Mis retos»: los dos de práctica */`, `  /* Sesión 1: uno que no le cuenta (para practicar) y uno que le cuenta, ya hecho en otro equipo */
  const nota = s => js('notaSesion(' + s + ')');
  await clic('nav button[data-vista="s1"]'); await esperar(200);
  const lista1 = await js('Array.from(document.querySelectorAll("#lista-retos .reto-b")).map(b => b.textContent)');
  comprobar('sesión 1: el exento, «para practicar»; el hecho en otro equipo, superado', lista1.length === 10 && /El exento.*para practicar/.test(lista1[8]) && /✓El ya hechoSuperado/.test(lista1[9]) && !/practicar/.test(lista1[9]), lista1.slice(8));
  comprobar('el subtítulo separa los que cuentan de los que no', /1 de 1 reto propuesto, que cuenta para la nota · 🧩 0 de 1 reto propuesto, que no cuenta para la nota/.test(await texto('#retos-sub')), await texto('#retos-sub'));
  comprobar('nota de la sesión 1: 1 de 9 (los 8 del lab y el que cuenta)', (await nota(1)) === 1.1, await nota(1));
  /* «Mis retos»: los dos de práctica */`],
  [`['Los tres primeros del 3', 'py-tabla-del-tres', 's2']];`, `['Los tres primeros del 3', 'py-tabla-del-tres', 's2'], ['El exento', 'py-exento', 's1']];`],
  [`    if (vista === 's2') { await clic('nav button[data-vista="s2"]'); await esperar(200); }`, `    if (/^s\\d$/.test(vista)) { await clic('nav button[data-vista="' + vista + '"]'); await esperar(200); }`],
  [`    if (id === 'py-tabla-del-tres') comprobar('el aprobado dice «Propuesto por …» en el enunciado', /Propuesto por un compañero o una compañera · aún no cuenta para la nota/.test(enun), enun.slice(0, 90));`,
   `    if (id === 'py-tabla-del-tres') {
      comprobar('el que cuenta lo dice en el enunciado', /Propuesto por un compañero o una compañera · cuenta para la nota de esta sesión/.test(enun), enun.slice(0, 120));
      await clic('#ver-pista'); await esperar(100);
      comprobar('su pista 1, con los errores típicos', /Pista 1 \\(no resta\\)/.test(await texto('#pista')) && /una sola línea/.test(await texto('#pista')));
      await clic('#pista .p2 button'); await esperar(100);
      comprobar('su pista 2 avisa de lo que resta antes de abrirla', /este reto valdrá 0,75 en vez de 1/.test(await texto('#pista')), await texto('#pista .p2'));
      await js('Array.from(document.querySelectorAll("#pista .p2 button")).find(b => /Sí, ver la pista 2/.test(b.textContent)).click()'); await esperar(100);
      comprobar('y al abrirla enseña su pista', /range\\(1, 4\\)/.test(await texto('#pista .p2')) && /vale 0,75/.test(await texto('#pista .p2')), await texto('#pista .p2'));
    }
    if (id === 'py-exento') comprobar('el exento dice por qué no cuenta', /para practicar: cuando se aprobó ya habías terminado esta sesión o entregado su tarea, así que tu nota no cambia/.test(enun), enun.slice(0, 180));`],
  [`  'py-tabla-del-tres': { buena:`, `  get 'py-exento'() { return this['py-tabla-del-tres']; },
  'py-tabla-del-tres': { buena:`],
  [`  comprobar('la nota y el recuento del lab no cambian',`, `  comprobar('nota: la sesión 2, 0,75 de 9 (con la pista 2); la 1 no cambia con el exento', (await nota(2)) === 0.8 && (await nota(1)) === 1.1, [await nota(1), await nota(2)]);
  await clic('nav button[data-vista="nota"]'); await esperar(200);
  comprobar('«Mi nota»: 1 de 9 retos en las sesiones 1 y 2, y los que cuentan en la tabla', /1 de 9 retos.*1 de 9 retos.*0 de 10 retos/.test(await texto('#nota-num')) && /🧩 Los tres primeros del 3/.test(await texto('#tabla-res')) && !/El exento/.test(await texto('#tabla-res')), await texto('#nota-num'));
  comprobar('el recuento «n / 26» del lab no cambia',`],
  [`  comprobar('ni guardarRetoPython ni usarPistaPython para los retos propios',
    !ll.some(l => l.fn === 'aulaRecurso' && /guardarRetoPython|usarPistaPython/.test(l.args[1]) && /^RP-/.test(String(l.args[2][0]))));`,
   `  const alServidor = m => ll.filter(l => l.fn === 'aulaRecurso' && l.args[1] === m && /^RP-/.test(String(l.args[2][0]))).map(l => l.args[2].join(':')).sort();
  comprobar('guardarRetoPython solo para los aprobados (sin el código)', JSON.stringify(alServidor('guardarRetoPython')) === '["RP-APROB003:","RP-EXENT004:"]', alServidor('guardarRetoPython'));
  comprobar('usarPistaPython solo para el que cuenta', JSON.stringify(alServidor('usarPistaPython')) === '["RP-APROB003:1","RP-APROB003:2"]', alServidor('usarPistaPython'));`]
]]
];
