module.exports = [
['aula-interactiva/docs/RETOS-PROPIOS.md', [
  [`- Lo que aún no está (otras tareas del hito «Creación de retos personalizados»): cargarlos en el lab de Linux y contarlos en
  la nota.`, `- En la nota: «Los evaluables en la nota de la sesión» (abajo).
- Lo que aún no está (otra tarea del hito «Creación de retos personalizados»): cargarlos en el lab de Linux.`],
  [`- \`evaluable\` solo se guarda: ninguna nota lo usa todavía.\n`, `- Si es **evaluable**, cuenta en la nota de la sesión (apartado siguiente). Al aprobar, cambiar o retirar uno evaluable se
  vuelven a guardar las notas del lab (\`recalcularNotasPropios_\`). Si su autor cambia uno que estuvo aprobado, tiene otro
  \`reto_id\`: lo hecho en el anterior no vale en el nuevo.\n`],
  [`## Resolverlos en el lab de Python\n`, `## Los evaluables en la nota de la sesión

Un reto aprobado como evaluable es **un reto más de su sesión del lab**, con el mismo peso (1 superado, 1 − coste con la
pista 2, 0 sin hacer): con 8 retos del lab y uno propio, la nota de esa sesión es sobre 9.

- **No baja notas ya hechas** (decisión de Julio). No le cuenta a quien, cuando el reto empezó a contar en su grupo, ya tenía
  hechos todos los retos de esa sesión (los del lab y los propios que ya le contaran) o ya había entregado, o se le había
  cerrado por plazo, una tarea de Classroom con algún reto de ella. Le sale en su sesión como práctica y su nota no cambia, lo
  haga o no.
- **Desde cuándo cuenta**: \`RETOS_PROPIOS.cuenta_desde\`, JSON \`{ grupo_id: fecha }\`. Es la fecha de aprobación; si se marca
  «Evaluable», se cambia de sesión o se añade un grupo más tarde, ese día.
- Una sola función decide: \`propiosQueCuentan_(alu_id, lab, datos, ctx, hasta)\` (\`src/RetosPropios.gs\`), con los datos comunes
  de \`contextoPropios_\` (una vez por petición; sin ningún evaluable no lee más hojas; se calcula antes del bloqueo). La usan la
  nota por sesión (\`notasSesionesDatos_\`), Progreso, los criterios y las defensas.
- **Criterios**: heredan los del lab como los demás y se cambian en la misma pantalla («SdA y sesiones» → «Criterios o saberes de
  cada reto»), donde salen detrás de los del lab con 🧩. Su clave es \`python:RP-…\`.
- **Progreso**: «7 de 26 · 🧩 1 de 2 propuestos · nota S1 7,8». El recuento de 26 y las medallas son solo de los retos del lab.
- **Tareas de Classroom**: no entran en ellas ni cambian su nota; al crear una, la pestaña «Tareas» lo avisa.
- **Defensas**: no se sortean, pero cuentan en la práctica si ya contaban el día de la cita (\`hasta\` = fin de la cita): una
  defensa ya hecha no cambia al aprobar uno después.

Prueba 84 de \`probar.js\`.

## Resolverlos en el lab de Python\n`],
  [`devuelve como mucho 40 \`{ reto_id, tipo, sesion, propuesto, reto }\`:`, `devuelve como mucho 40 \`{ reto_id, tipo, sesion, propuesto, reto, nota, hecho }\` (\`nota\`: \`cuenta\`, \`practica\` si es
evaluable pero ya había terminado o entregado, o \`no\`; \`hecho\`: la fecha en que lo superó, si es de una sesión):`],
  [`pero va en \`PROPIOS\`, aparte de \`RETOS\`: ninguno cambia la
nota, las medallas ni los índices. Pista 1 = errores típicos; pista 2 = \`pista\`; ninguna resta. Lo superado, el código
(hasta 1500 caracteres) y las pistas abiertas van en \`python-basico-propios\` del navegador, que el puente copia en
\`PROGRESO.local_json\`; no hay registro aparte en el servidor (lo necesitará la tarea de la nota). En defensa no salen.`,
   `pero va en \`PROPIOS\`, aparte de \`RETOS\`: ninguno cambia las
medallas ni los índices. Pista 1 = errores típicos; pista 2 = \`pista\`, que solo resta en los que cuentan para la nota. El
código (hasta 1500 caracteres) va en \`python-basico-propios\` del navegador, que el puente copia en \`PROGRESO.local_json\`. Lo
superado en los de una sesión se guarda además en \`PROGRESO.datos_json.hechos\` con su \`reto_id\` (\`guardarRetoPython\`, que solo
admite los que le salen a ese alumno), y la pista 2 de los que cuentan, en \`pistas\`. En defensa no salen.`],
  [`\`actualizado\` y \`json\` (al final).`, `\`actualizado\`, \`cuenta_desde\` (arriba) y \`json\` (al final).`]
]],
['aula-interactiva/LEEME.md', [
  [`\`evaluable\` solo se guarda: aún no cambia ninguna nota. Detalles`, `Detalles`],
  [`y los suyos de práctica en la pestaña «🧩 Mis retos»; ninguno cuenta para la nota.`, `y los suyos de práctica en la pestaña «🧩 Mis retos», que no cuentan para la nota.`],
  [`**Resolverlos en el lab de Python** (Python 1.17.0.30`, `**Los evaluables en la nota** (aula 1.70.0.109, Python 1.18.0.32): cuentan como un reto más de su sesión del lab (nota por sesión, Progreso, criterios y práctica de las defensas), salvo a quien ya había terminado esa sesión o entregado una tarea con retos de ella cuando el reto empezó a contar (\`cuenta_desde\`): le salen como práctica y su nota no cambia. Lo decide \`propiosQueCuentan_\` (\`RetosPropios.gs\`). Sus criterios, en la pantalla de los demás retos. Detalles en [docs/RETOS-PROPIOS.md](docs/RETOS-PROPIOS.md#los-evaluables-en-la-nota-de-la-sesión). Prueba 84.

**Resolverlos en el lab de Python** (Python 1.17.0.30`],
  [`\`actualizado\`, \`json\` al final): del alumnado`, `\`actualizado\`, \`cuenta_desde\`, \`json\` al final): del alumnado`]
]],
['docs/MAPA.md', [
  [`(y si es evaluable), cambiar y retirar;`, `(y si es evaluable: cuenta en la nota de esa sesión), cambiar y retirar;`],
  [`y los de práctica en «🧩 Mis retos», sin nota)`, `(los evaluables, en su nota) y los de práctica en «🧩 Mis retos», sin nota)`],
  [`grupos, sesión, fecha de aprobación y el JSON saneado al final;`, `grupos, sesión, fecha de aprobación, \`cuenta_desde\` (desde cuándo cuenta en la nota de cada grupo) y el JSON saneado al final;`],
  [`y el lab de Python (\`retosPropiosLab_\`, por \`aulaRecurso\`)`, `el lab de Python (\`retosPropiosLab_\`, por \`aulaRecurso\`) y las notas y criterios (\`propiosQueCuentan_\`, \`evaluablesLab_\`)`],
  [`(\`retosCriteriosTareas\`, \`guardarRetosCriteriosTareas\`) — \`Tareas.gs\``, `(\`retosCriteriosTareas\`, \`guardarRetosCriteriosTareas\`; también los retos propios evaluables, clave \`python:RP-…\`) — \`Tareas.gs\``],
  [`y revisarlos y aprobarlos (\`retosPropiosPanel\`, \`aprobarRetoPropio\`, \`retirarRetoPropio\`) —`, `revisarlos y aprobarlos (\`retosPropiosPanel\`, \`aprobarRetoPropio\`, \`retirarRetoPropio\`) y qué evaluables cuentan en la nota de cada alumno (\`propiosQueCuentan_\`: no a quien ya había terminado la sesión o entregado su tarea) —`]
]]
];
