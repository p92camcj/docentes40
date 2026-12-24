# Retos propios: formato JSON y validación

Un **reto propio** (o personalizado) es un reto que crea el docente, normalmente pidiéndoselo a una IA, para los labs de
**Python** o de **Linux**. Los retos de serie (`RETOS_BASE` en `recursos/python-basico/index.html` y
`recursos/linux-terminal/index.html`) llevan funciones de JavaScript (`ok: s => …`, `preparar`, `comprobar`); los
propios **no**: son **JSON declarativo, sin JS ni HTML** (decisión de Julio). El lab los interpreta con su propio código
y pinta los textos con `textContent`, así que un reto propio nunca puede ejecutar nada en el navegador del alumno.

- Validador: `validarRetoPropio_(entrada)` en `src/RetosPropios.gs` (solo servidor). Recibe el texto pegado o el
  objeto ya leído y devuelve `{ ok, errores, reto }`: con `ok`, `reto` es un **objeto nuevo** con solo los campos del
  formato, ya saneado; si no, `errores` trae **todos** los problemas a la vez (como mucho 30), cada uno
  `campo: motivo` en español para enseñárselo al docente. Nunca lanza ni ejecuta lo que llega.
- Prueba 70 de `herramientas/probar.js`: los dos ejemplos de abajo (los lee de este archivo) y una batería de JSON
  maliciosos o mal hechos.
- Prompt para la IA: «🧩 Crear un reto con IA» (abajo).
- Importar y guardar: «Pega aquí lo que te ha devuelto la IA», en la misma tarjeta (abajo).
- En los labs: «Resolverlos en el lab de Python» y «Resolverlos en el lab de Linux» (abajo).
- Revisarlos y aprobarlos: pestaña «Retos propios» del panel (abajo).
- En la nota: «Los evaluables en la nota de la sesión» (abajo).
- De principio a fin: «Recorrido completo» (abajo), con la lista para repetirlo en el Taller.
- Lo que aún no está: que los de Linux cuenten en la nota.

## Recorrido completo

Cómo pasa un reto de una idea a la nota de un compañero:

| Paso | Quién | Dónde | Qué queda |
|---|---|---|---|
| 1. Pide el reto | Alumno beta tester (o el docente) | Portada → «🧩 Crear un reto con IA» | Un texto para pegar en la IA que quiera |
| 2. Lo importa | El mismo | Misma tarjeta: pegar, «🔎 Comprobar», «💾 Guardar para practicar» | Fila en `RETOS_PROPIOS`, `práctica`; solo la ven él y el docente |
| 3. Lo resuelve | El mismo | Lab → «🧩 Mis retos» | Superado en la copia de su lab, sin nota |
| 4. Lo aprueba | Docente | «Retos propios» → «Ver», «▶ Probar», «Aprobar…» (grupos, sesión, «Evaluable») | `aprobado`, `cuenta_desde` y las notas del lab al día |
| 5. Lo hace otro | Alumnado del grupo | Lab → su sesión, «Propuesto por …» | Un reto más de esa sesión en su nota (solo Python) |

- **A quien ya había terminado la sesión o entregado una tarea con retos de ella** le sale «para practicar», lo haga o no: su nota no cambia.
- **A quien está a medias le baja un poco al aprobarlo** hasta que lo hace: con 4 de 8 (5) pasa a 4 de 9 (4,4) y, al resolverlo, a
  5 de 9 (5,6). Es lo esperado: es un reto más.
- **Al autor también le cuenta.** Si ya lo resolvió como práctica, le vale al volver a abrir el lab; hasta entonces figura sin hacer.

Se comprueba con la prueba 87 de `probar.js` (el servidor) y con `node herramientas/crear-reto-chromium.js --parte=recorrido`
(las páginas de verdad en Chrome, con Python, contra el servidor simulado; alumnado inventado).

**Para repetirlo en el Taller real tras desplegar** (con dos cuentas de alumno de prueba, A y B):

1. «Labs» → «🧪 Alumnado beta tester»: añade A. Abre en el Taller una sesión con Python básico.
2. Con B, haz algunos retos de la sesión 1, pero no todos. Con el docente, si quieres ver el otro caso, termina los 8 (en el
   Taller hace de alumno).
3. Con A: prepara el texto, pégalo en una IA, trae su respuesta, comprueba y guarda. Ábrelo en «🧩 Mis retos» y resuélvelo.
4. Con el docente: «Retos propios» → «▶ Probar» y «Aprobar…» para el Taller, sesión 1, «Evaluable».
5. Con B: vuelve a abrir el lab. Sale en la sesión 1 con «Propuesto por un compañero o una compañera»; resuélvelo y mira en
   «Mi nota» que la sesión es sobre 9. En «Progreso», B tiene «🧩 1 de 1 propuesto».
6. Quien ya tenía la sesión terminada lo ve «para practicar», con la misma nota que antes.
7. «Retirar» lo deja todo como estaba.

## Revisar y aprobar (docente, pestaña «Retos propios»)

Junto a «Labs». Lista los retos de práctica (de quién son, por seudónimo, con sus grupos) y los aprobados, y debajo va la
tarjeta «🧩 Crear un reto con IA», con la que el docente importa los suyos. Los datos, de `retosPropiosPanel()` (sin el JSON).

- **«Ver»**: la vista previa (`aulaRetoPropio`). **«▶ Probar»**: abre el lab con `?r=<lab>&probar=<reto_id>`; el puente pasa
  el id al pedir los retos y `retosPropiosLab_` lo da el primero como práctica, sea de quien sea. Solo al docente: para el
  alumnado se ignora. `localParaProbar_` deja el lab abierto en ese reto.
- **«Aprobar…»** (`aprobarRetoPropio(reto_id, { grupos, sesion, evaluable, visto })`): uno o varios grupos (vienen marcados los
  del autor), **una** sesión del lab del reto y si es evaluable. Guarda `estado: aprobado`, `grupos`, `sesion`, `evaluable` y la
  fecha en `aprobado`; el autor ya está en `autor` y de ahí sale «Propuesto por …». Desde entonces le sale a todo el grupo.
- `visto` es el `actualizado` del reto que se ha abierto: si el autor lo sustituye mientras tanto, no se aprueba sin volver a
  verlo. El JSON pasa otra vez por `validarRetoPropio_`. Como mucho 40 aprobados por grupo y lab (los que enseña el lab).
- **«Cambiar…»**: lo mismo sobre uno aprobado, sin cambiar la fecha. **«Retirar»** (`retirarRetoPropio`): vuelve a práctica.
  Quien deja de verlo pierde lo que hubiera hecho en él (el lab olvida lo de los retos que ya no le salen), y el panel lo avisa.
- Si es **evaluable**, cuenta en la nota de la sesión (apartado siguiente). Al aprobar, cambiar o retirar uno evaluable se
  vuelven a guardar las notas del lab (`recalcularNotasPropios_`). Si su autor cambia uno que estuvo aprobado, tiene otro
  `reto_id`: lo hecho en el anterior no vale en el nuevo.
- Un lab que no está en `LAB_RETOS_PROPIOS` no enseña retos propios: se pueden aprobar, con un aviso, y no hay «▶ Probar».

Prueba 83 de `probar.js` y `node herramientas/crear-reto-chromium.js` (revisar, probar en el lab de verdad, aprobar y retirar).

## Los evaluables en la nota de la sesión

**De momento, solo en Python** (`LAB_PROPIOS_EN_NOTA`; decisión de Julio, 24-12-2026). Los de Linux salen en su sesión para
practicar: el panel lo avisa, no deja marcar «Evaluable» y el servidor los guarda como no evaluables. Para que cuenten, el
lab de Linux tendría que guardar en `PROGRESO` la fecha de cada reto superado y los propios (hoy guarda una lista sin fechas).

Un reto aprobado como evaluable es **un reto más de su sesión del lab**, con el mismo peso (1 superado, 1 − coste con la
pista 2, 0 sin hacer): con 8 retos del lab y uno propio, la nota de esa sesión es sobre 9.

- **No baja notas ya hechas** (decisión de Julio). No le cuenta a quien, cuando el reto empezó a contar en su grupo, ya tenía
  hechos todos los retos de esa sesión (los del lab y los propios que ya le contaran) o ya había entregado, o se le había
  cerrado por plazo, una tarea de Classroom con algún reto de ella. Le sale en su sesión como práctica y su nota no cambia, lo
  haga o no.
- **Desde cuándo cuenta**: `RETOS_PROPIOS.cuenta_desde`, JSON `{ grupo_id: fecha }`. Es la fecha de aprobación; si se marca
  «Evaluable», se cambia de sesión o se añade un grupo más tarde, ese día.
- Una sola función decide: `propiosQueCuentan_(alu_id, lab, datos, ctx, hasta)` (`src/RetosPropios.gs`), con los datos comunes
  de `contextoPropios_` (una vez por petición; sin ningún evaluable no lee más hojas; se calcula antes del bloqueo). La usan la
  nota por sesión (`notasSesionesDatos_`), Progreso, los criterios y las defensas.
- **Criterios**: heredan los del lab como los demás y se cambian en la misma pantalla («SdA y sesiones» → «Criterios o saberes de
  cada reto»), donde salen detrás de los del lab con 🧩. Su clave es `python:RP-…`.
- **Progreso**: «7 de 26 · 🧩 1 de 2 propuestos · nota S1 7,8». El recuento de 26 y las medallas son solo de los retos del lab.
- **Tareas de Classroom**: no entran en ellas ni cambian su nota; al crear una, la pestaña «Tareas» lo avisa.
- **Defensas**: no se sortean, pero cuentan en la práctica si ya contaban el día de la cita (`hasta` = fin de la cita): una
  defensa ya hecha no cambia al aprobar uno después.

Prueba 84 de `probar.js`.

## Resolverlos en el lab de Python

Al abrirse, el lab pide sus retos por el puente: `retosPropiosPython` → `aulaRecurso` → `retosPropiosLab_(yo, rec)`
(`src/RetosPropios.gs`), que devuelve como mucho 40 `{ reto_id, tipo, sesion, propuesto, reto, nota, hecho }` (`nota`: `cuenta`, `practica` si es
evaluable pero ya había terminado o entregado, o `no`; `hecho`: la fecha en que lo superó, si es de una sesión):

- **`sesion`**: los aprobados cuyo `grupos` incluye el grupo con el que se abrió el lab (el docente, todos los aprobados),
  sean o no beta tester. Salen detrás de los retos de su sesión con «Propuesto por …»: «ti», «tu profesor» o «un
  compañero o una compañera» (nunca el nombre ni el seudónimo; solo el docente ve el seudónimo). La columna
  **`RETOS_PROPIOS.sesion` es el número de sesión del lab** (`2` o `S2`); vacía o no válida, la última.
- **`practica`**: los suyos que no salgan en una sesión, en la pestaña «🧩 Mis retos» (solo con `crear-retos`).

El JSON vuelve a pasar por `validarRetoPropio_` antes de salir. En la página, `retoPropio` y `pruebaPropia` lo convierten
en un reto como los de `RETOS_BASE` (`pr: [{ e, esp, ok }]`), pero va en `PROPIOS`, aparte de `RETOS`: ninguno cambia las
medallas ni los índices. Pista 1 = errores típicos; pista 2 = `pista`, que solo resta en los que cuentan para la nota. El
código (hasta 1500 caracteres) va en `python-basico-propios` del navegador, que el puente copia en `PROGRESO.local_json`. Lo
superado en los de una sesión se guarda además en `PROGRESO.datos_json.hechos` con su `reto_id` (`guardarRetoPython`, que solo
admite los que le salen a ese alumno), y la pista 2 de los que cuentan, en `pistas`. En defensa no salen.

Telemetría: la misma `aulaTelemetria`, con el `reto_id` como clave (TELEMETRIA.reto `RP-…`, INTENTOS.rec_id
`python:RP-…`); solo se admite la de retos que le salen a ese alumno. Qué pistas abre no se anota.

`recursos/python-basico/index.html` y `apps-script/Index.html` tienen que ser iguales (prueba 27). Prueba 76 de `probar.js`
(quién recibe qué, telemetría y conversión) y `node herramientas/retos-propios-chromium.js` (Chrome con Python de verdad:
cada reto se supera con su solución y falla sin ella).

## Resolverlos en el lab de Linux

Ninguno cuenta para la nota (arriba) y lo superado se queda en el navegador y en su copia. Por lo demás, lo mismo que en Python (quién recibe qué, «Propuesto por …», pestaña «🧩 Mis retos», pistas que no restan, telemetría con el
`reto_id`, nada en defensa, «▶ Probar» del docente), con `aulaRetosPropios` como nombre en el puente. En `recursos/linux-terminal/index.html`:

- `retoPropio(x)` lo convierte en un reto como los de `RETOS_BASE`, con `preparar(st)` y `comprobar(st)`. Va en `PROPIOS`,
  aparte de `RETOS`, con su `reto_id` como clave en vez del índice.
- Las comprobaciones van en orden y la primera que falla da su `mensaje` (o uno por defecto); después, `req`. Una orden o un
  operador de `req` cuenta si se ha escrito como tal: `echo "grep | x"` no vale por `grep` ni por `|`.
- `salida` se ejecuta en una copia del estado. Vale tal como se ve en la terminal o como sale por una tubería (`ls` enseña
  los nombres en una fila o uno por línea), y `tree` funciona aunque el alumno no lo haya instalado.
- `exacta` y `contiene` distinguen mayúsculas y tildes; no cuentan los espacios al final de cada línea ni los de los extremos.
- **Autoprueba**: `window.__retosPropios.probar(x, órdenes)` usa la misma función que «🧪 Probar los gemelos»
  (`autoprueba`): el reto no se supera sin hacer nada y sí con su solución. El formato no lleva campo de solución: sin
  `órdenes`, usa las del `ejemplo` (lo que va entre `{{` y `}}`). Si el ejemplo no resuelve el reto entero, dirá que no pasa.
- Se guarda en `linux-terminal-propios`: superado, pista abierta y las órdenes escritas (no el disco simulado, que ocupa
  mucho para `PROGRESO.local_json`). Al volver, se prepara el reto y se repiten; con más de 1500 caracteres de órdenes, se
  empieza de nuevo. Todo junto, hasta 6000 caracteres: antes se olvidan las órdenes de los más antiguos.
- **La copia cabe siempre** en `MAX_LOCAL` (45000; si no, el aula la rechaza entera). Solo abrir los 16 retos del lab ya la
  llenaba, así que cada parte tiene su tope (`TOPE`): `progresoQueCabe` quita los discos de retos superados o sin tocar y
  luego los más antiguos, `practicaQueCabe` recorta el historial y `propiosQueCaben`, las órdenes. Lo superado no se quita.

Pruebas 82, 85 y 86 de `probar.js` y `node herramientas/retos-propios-chromium.js --lab=linux` (en Chrome, sin red).

## Importar el JSON y guardarlo en la hoja `RETOS_PROPIOS`

Debajo del prompt, la tarjeta «🧩 Crear un reto con IA» tiene una caja para pegar la respuesta de la IA tal cual.
`limpiarRespuestaIA_` quita el BOM, el bloque ```` ```json … ``` ```` si lo trae y el texto de antes de la primera `{` o
de después de la última `}` (y lo dice en un aviso). **«🔎 Comprobar»** (`aulaComprobarRetoPropio(texto)`, no guarda)
pasa `validarRetoPropio_` y devuelve los errores **en claro** (`errorEnClaroRP_`: «Prueba 3 › salida: …», «Título: …»,
más un consejo para pedir a la IA que lo corrija) o el reto saneado, que la tarjeta pinta como **vista previa**
(`vistaRetoPropio`: enunciado y pista con el markdown limitado, ejemplo con lo que escribe el usuario en negrita, código
inicial o preparación, lo que tiene que usar y cada prueba explicada). **«💾 Guardar para practicar»**
(`aulaGuardarRetoPropio(texto)`) vuelve a comprobarlo en el servidor y guarda el reto **saneado** (nunca el texto
pegado) como reto de **práctica**.

Hoja `RETOS_PROPIOS` (una fila por autor, lab e `id` del JSON): `reto_id` (`RP-XXXXXXXX`), `autor` (seudónimo `A-XXXXX`
o `DOCENTE`; nunca correo ni nombre), `rol` (alumno/docente), `lab`, `id_json`, `titulo`, `estado` (`práctica` o
`aprobado`), `evaluable` (`no` al crear), `grupos` (JSON, `[]` al crear), `sesion`, `aprobado` (fecha), `creado`,
`actualizado`, `cuenta_desde` (arriba) y `json` (al final). Volver a guardar un reto con el mismo lab e `id` **sustituye** al de práctica; si ya
está aprobado, hay que cambiar el `id`. Como mucho 30 retos por alumno (300 el docente).

- **Quién ve qué** (`retoPropioVisible_`): del alumnado, un reto de práctica lo ve **solo su autor** (con cualquiera de
  sus seudónimos) y uno aprobado, también el alumnado de sus `grupos`. **El docente los ve todos**, también los de
  práctica del alumnado, con el seudónimo del autor (decisión de Julio, 22-12-2026); los puede ver y aprobar, pero no
  borrar los ajenos.
- «📚 Mis retos propios» (`aulaMisRetosPropios`), «Ver» (`aulaRetoPropio(reto_id)`, solo esa fila) y «Borrar»
  (`aulaBorrarRetoPropio(reto_id)`, solo los suyos de práctica).
- Lecturas: `leer_('RETOS_PROPIOS')` no trae `json` (`COLUMNAS_SIN_LEER_`) y va a CacheService con versión
  (`HOJAS_EN_CACHE_`); el JSON se lee con `buscarFila_`. Dentro del bloqueo, solo `buscarFila_`, `guardarFila_` y
  `borrarFila_`. Todas son de la función en pruebas `crear-retos` (`exigirBeta_`).
- Prueba 75 de `probar.js` (limpieza, errores, guardar y sustituir, visibilidad, aprobado, límite, permisos y
  `est.lecturas`) y `node herramientas/crear-reto-chromium.js` (la caja en Chrome, docente y alumna beta).

## «🧩 Crear un reto con IA»: el prompt

Tarjeta del aula para el alumnado (en su portada, con los labs de Python o Linux que tenga en sesiones abiertas) y para el
docente (pestaña «Retos propios», los dos). Se elige el lab, se escribe qué reto se quiere (hasta 600 caracteres) y «Preparar el
texto para la IA» pide a `aulaPromptReto(lab, petición)` el prompt, que se ve en una caja con «📋 Copiar». **El aula no
llama a ninguna IA**: el usuario lo pega en la que quiera y guarda el JSON que le devuelva.

El prompt es fijo (`promptRetoPropio_` en `src/RetosPropios.gs`): la petición entre `<<<PETICIÓN` y `PETICIÓN>>>`, la
orden de responder **solo con el JSON** (sin texto ni bloques ```), cómo funciona el lab (en Python, solo cuenta lo que
escribe `print`; en Linux, las órdenes que existen en el simulador y que todo se crea con `preparacion`), el formato de
esta página con los límites sacados de `LIMITES_RETO_PROPIO`, el markdown limitado, dos ejemplos del lab
(`EJEMPLOS_RETO_PROPIO`: el de esta página y uno de serie pasado al formato) y una lista de comprobación final.

- Para verlo o probarlo fuera del aula: `node herramientas/prompt-reto.js python "petición"` escribe el prompt y
  `node herramientas/prompt-reto.js --validar respuesta.json` dice si lo que devolvió la IA pasa el validador.
- Probado con una IA (un modelo pequeño, sin más contexto que el prompt): sus respuestas, sin retocar, están en
  `herramientas/ejemplo-retos/` y pasan el validador (prueba 71).
- La tarjeta, en Chrome sin interfaz: `node herramientas/crear-reto-chromium.js`.
- Si se cambia el formato o un ejemplo de esta página, la prueba 71 avisa: el primer ejemplo de cada lab del prompt
  tiene que ser el de aquí.

## Campos comunes

| Campo | Obligatorio | Qué es | Límite |
|---|---|---|---|
| `formato` | sí | Siempre `"aula-reto-1"` (si el formato cambia, cambia el número). | — |
| `id` | sí | Identificador: minúsculas sin tildes, cifras y guiones; empieza por letra o cifra. | 3-40 |
| `lab` | sí | `"python"` o `"linux"`. | — |
| `titulo` | sí | Una línea, texto sin formato. | 3-80 |
| `enunciado` | sí | Markdown limitado (abajo). | 10-1500 |
| `ejemplo` | no | Ejemplo de ejecución tal cual se ve en la consola; lo que escribe el usuario va entre `{{` y `}}` (el lab lo pone en negrita). | 600 |
| `pista` | sí | La pista que cuesta (la «🔑 Pista 2» de los labs). Markdown limitado. | 3-400 |
| `errores_tipicos` | no | Lista de errores frecuentes y cómo evitarlos. Markdown limitado. | 0-5, de 3-200 cada uno |
| `req` | no | Lo que el código tiene que usar. Python: palabras (`"for"`, `"append"`). Linux: órdenes (`"grep"`) o `"\|"`, `">"`, `">>"`. | 0-6 |
| `pruebas` | sí | En Python, ejecuciones; en Linux, comprobaciones (abajo). | 1-10 |

Todo el JSON, como mucho **20 000 caracteres**. **Cualquier campo que no sea del formato se rechaza** (por ejemplo
`ok`, `comprobar`, `preparar` o `html`): así no cuela nada que el lab pudiera tomar por código.

### Markdown limitado y saneado

- Se admite: `` `código` `` y `**negrita**` en línea, párrafos (línea en blanco) y listas con `- `. Un `*` suelto es un
  asterisco (`n * 2`), no cursiva. El título no admite ninguna marca.
- Se rechaza: etiquetas HTML (`<b>`, `<script>`, `<img …>`, comentarios `<!--`), entidades (`&lt;`), enlaces e
  imágenes (`[…](…)`, `![…]`), `javascript:`/`data:`/`vbscript:`, bloques de código con ` ``` ` o `~~~`, y `` ` `` o
  `**` sin cerrar. Una comparación sí vale si lleva un espacio después del `<` (`n < 5`).
- Saneado de todos los textos: `\r\n` pasa a `\n`; se quitan los caracteres de control (salvo salto de línea y
  tabulador), los invisibles y los de cambio de dirección del texto (U+200B-U+200F, U+202A-U+202E, U+2066-U+2069,
  BOM); se recortan los espacios de los extremos (salvo en el código inicial, las entradas y los contenidos de archivo, que
  se dejan tal cual).
- El código (`codigo_inicial`), las entradas, las salidas esperadas y los contenidos de archivo son texto literal:
  pueden llevar `<` o `*` porque nunca se pintan como HTML.

## Python: entradas → salida esperada

Campo propio: `codigo_inicial` (opcional, hasta 1500 caracteres): lo que sale escrito en el editor al empezar.

Cada prueba ejecuta el programa del alumno dando sus `entradas` a los `input()` en orden y compara lo que escribe:

| Campo | Qué es |
|---|---|
| `entradas` | Lista de 0-20 textos de una línea (hasta 200 caracteres); un número se pasa a texto. |
| `comparar` | `"contiene"`: la salida, sin tildes, en minúsculas y con los espacios juntos, contiene `salida` normalizada igual. `"exacta"`: las líneas de la salida, sin espacios al final ni líneas en blanco al final, son exactamente las de `salida`. `"numero"`: el último número que escribe el programa es `salida`. |
| `salida` | Texto (hasta 1000) con `contiene`/`exacta`; con `numero`, un número sin comillas. |
| `tolerancia` | Solo con `numero` (0-1000). Por defecto 0,011, como `cerca` en el lab. |
| `no_contiene` | Opcional, 1-5 textos de una línea (hasta 100): la prueba falla si la salida normalizada contiene alguno (para «no escribas *iguales* si no lo son»). |

```json
{
  "formato": "aula-reto-1",
  "id": "py-suma-pares",
  "lab": "python",
  "titulo": "Suma de los pares",
  "enunciado": "Pide un número entero `n` y muestra la suma de los números **pares** desde 1 hasta `n` (incluido).\n\n- Usa un bucle `for`.\n- Si n < 2, la suma es 0.",
  "ejemplo": "n: {{6}}\nSuma de pares: 12",
  "pista": "Recorre `range(2, n + 1, 2)` y ve sumando cada número a una variable que empiece en 0.",
  "errores_tipicos": ["Usar `range(n)`: se queda en n - 1 y no suma el propio n.", "Escribir el `print` dentro del bucle: sale una suma en cada vuelta."],
  "req": ["for"],
  "codigo_inicial": "n = int(input(\"n: \"))\nsuma = 0\n",
  "pruebas": [
    { "entradas": ["6"], "comparar": "numero", "salida": 12 },
    { "entradas": ["1"], "comparar": "numero", "salida": 0 },
    { "entradas": ["11"], "comparar": "numero", "salida": 30, "tolerancia": 0 },
    { "entradas": ["4"], "comparar": "contiene", "salida": "suma de pares: 6", "no_contiene": ["error"] }
  ]
}
```

## Linux: preparación y comprobaciones

Todas las rutas van **dentro de la carpeta personal**: `"~"` o `"~/…"`, hasta 8 carpetas de profundidad y 120
caracteres; cada nombre, de letras (con tildes y ñ), cifras, punto, guion, guion bajo y espacio, sin `..` ni `.`
sueltos, sin empezar por espacio o guion.

| Campo | Qué es |
|---|---|
| `preparacion` | Opcional, 0-30 pasos que el lab hace antes del reto sobre el sistema de archivos de partida: `{ "tipo": "carpeta", "ruta" }` (con las de en medio) o `{ "tipo": "archivo", "ruta", "contenido" }` (hasta 2000 caracteres; todos los archivos, hasta 10 000). |
| `empezar_en` | Opcional: carpeta en la que empieza el alumno (por defecto `"~"`). |
| `pruebas` | 1-10 comprobaciones sobre cómo queda todo al pulsar «Comprobar»; pasan si se cumplen todas, en orden, y la primera que falla da su `mensaje`. |

Comprobaciones (cada una puede llevar `mensaje`: una línea de 3-200 caracteres para el alumno si falla):

| `tipo` | Campos | Pasa si… |
|---|---|---|
| `existe` | `ruta`, `clase` opcional (`"archivo"` o `"carpeta"`) | existe (y es de esa clase). |
| `no_existe` | `ruta`, `clase` opcional | no existe (o no es de esa clase). |
| `contenido` | `ruta`, `comparar` (`"exacta"`/`"contiene"`), `texto` (hasta 1000; con `exacta` puede ser `""`, archivo vacío) | el archivo existe y su contenido es ese (líneas sin espacios al final, sin líneas en blanco al final) o lo contiene. |
| `salida` | `orden`, `comparar`, `texto` | el lab ejecuta `orden` en el estado final, **sin guardarla en el historial**, y su salida cumple la comparación. |

La `orden` de una comprobación `salida` es una línea de hasta 200 caracteres con **solo órdenes que leen**
(`pwd`, `ls`, `ll`, `cat`, `head`, `tail`, `wc`, `grep`, `sort`, `uniq`, `find`, `tree`, `echo`) unidas con `|`;
sin `;`, `&`, `<`, `>`, `` ` `` ni `$(`. Así la comprobación nunca cambia lo que ha hecho el alumno.

En Linux, `req` son las órdenes que el alumno tiene que haber usado (en su historial), como `usado(st, /\|/)` en
los retos de serie.

```json
{
  "formato": "aula-reto-1",
  "id": "lx-ordena-notas",
  "lab": "linux",
  "titulo": "Ordena las notas",
  "enunciado": "En `~/clase/notas.txt` hay una nota por línea.\n\nGuarda en `~/clase/ordenadas.txt` las mismas notas ordenadas de menor a mayor **con una sola orden** que use una tubería o `sort` con `>`.",
  "ejemplo": "$ {{sort -n ~/clase/notas.txt > ~/clase/ordenadas.txt}}\n$ {{cat ~/clase/ordenadas.txt}}\n3\n5\n8",
  "pista": "`sort -n` ordena números; con `>` guardas el resultado en un archivo nuevo.",
  "errores_tipicos": ["Olvidar `-n`: entonces 10 va antes que 9.", "Redirigir al mismo archivo (`> notas.txt`): lo dejas vacío."],
  "req": ["sort"],
  "preparacion": [
    { "tipo": "carpeta", "ruta": "~/clase" },
    { "tipo": "archivo", "ruta": "~/clase/notas.txt", "contenido": "8\n3\n10\n5\n" }
  ],
  "empezar_en": "~/clase",
  "pruebas": [
    { "tipo": "existe", "ruta": "~/clase/ordenadas.txt", "clase": "archivo", "mensaje": "No encuentro ~/clase/ordenadas.txt." },
    { "tipo": "contenido", "ruta": "~/clase/ordenadas.txt", "comparar": "exacta", "texto": "3\n5\n8\n10", "mensaje": "Las notas no están ordenadas de menor a mayor (¿falta -n?)." },
    { "tipo": "contenido", "ruta": "~/clase/notas.txt", "comparar": "contiene", "texto": "8", "mensaje": "¡Has cambiado notas.txt! Pulsa «Repetir»." },
    { "tipo": "salida", "orden": "wc -l ~/clase/ordenadas.txt", "comparar": "contiene", "texto": "4" }
  ]
}
```

## Qué se comprueba (resumen para quien escriba el prompt de la IA)

1. JSON válido de hasta 20 000 caracteres, un objeto con `formato: "aula-reto-1"`.
2. Solo los campos de esta página (los de Python no valen en Linux y al revés).
3. Cada texto con su tipo, su largo y, donde toca, una sola línea; markdown limitado y sin HTML.
4. Listas con su número de elementos; `comparar`, `tipo` y `clase` de entre los valores de las tablas.
5. Rutas dentro de `~` y órdenes de `salida` que solo leen.
