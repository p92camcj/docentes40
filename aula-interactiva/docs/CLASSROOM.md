# La API de Classroom desde Apps Script (prueba en el Taller)

Qué se puede hacer con las tareas de Classroom desde el Aula interactiva: crear una tarea, saber si el alumno la ha
entregado o anulado, ponerle nota y devolverla, y darle a cada alumno su propio enlace. Aquí no hay interfaz.

> **Estado (2026-12-11):** la prueba está **preparada y aún no se ha ejecutado contra Classroom**. Dukas no tiene
> acceso a Google, así que la columna «Según la documentación» recoge lo que dice la documentación de la API de
> Classroom v1, **sin confirmar**. Cuando Julio ejecute la prueba, se pega aquí la salida de `informe()` (abajo,
> «Resultados en el Taller») y se rellena la columna «En el Taller».

## Resumen

| Qué | Según la documentación | En el Taller |
|---|---|---|
| Permiso necesario | `https://www.googleapis.com/auth/classroom.coursework.students` para crear tareas, leer las entregas de todo el alumnado, poner notas y devolver. Para solo leer basta `classroom.coursework.students.readonly`. El aula de producción **no** lo tiene todavía. | pendiente |
| Crear tarea con fecha y enlace | ✅ `Courses.CourseWork.create`: `workType: 'ASSIGNMENT'`, `state: 'PUBLISHED'` (o `DRAFT`, o programada con `scheduledTime`), `maxPoints`, `materials: [{ link: { url } }]` (Classroom pone el título de la página), `dueDate` y `dueTime` **en UTC** (las dos o ninguna). Se puede asignar a todo el curso o a unos alumnos (`assigneeMode: 'INDIVIDUAL_STUDENTS'`). | pendiente |
| Leer el estado de la entrega | ✅ `StudentSubmissions.list`: `state` (`NEW`, `CREATED`, `TURNED_IN`, `RETURNED`, `RECLAIMED_BY_STUDENT`), `late`, adjuntos del alumno y `submissionHistory`: cada elemento es un `stateHistory` (estado, `stateTimestamp`, quién) o un `gradeHistory` (puntos, fecha, quién, tipo de cambio). Entregar y anular la entrega quedan en el historial (`TURNED_IN` → `RECLAIMED_BY_STUDENT` → `TURNED_IN`). Se puede filtrar por alumno (`userId`), por estado (`states`) y por retraso (`late`). | pendiente |
| Nota en borrador y nota asignada | ✅ `StudentSubmissions.patch` con `updateMask: 'draftGrade'` y/o `'assignedGrade'`. El borrador solo lo ve el profesor; la asignada la ve el alumno cuando se devuelve. Se puede pasar de `maxPoints`. | pendiente |
| Devolver (return) | ✅ `StudentSubmissions.return` (en Apps Script puede aparecer como `return_`): la entrega pasa a `RETURNED` y el alumno ve la nota asignada. No hace falta que el alumno haya entregado. | pendiente |
| Entregar o anular por el alumno | ❌ `turnIn` y `reclaim` solo los puede llamar el propio alumno: el profesor no puede entregar ni anular por él. | pendiente (paso 6) |
| Enlace propio en la entrega de cada alumno | Probable ✅: `StudentSubmissions.modifyAttachments` (con `addAttachments: [{ link: { url } }]`) admite el permiso del profesor (`coursework.students`); solo en tareas `ASSIGNMENT` creadas por el mismo proyecto. La documentación no deja claro si el profesor puede hacerlo en una entrega ya entregada o devuelta: la prueba lo hace antes de que el alumno entregue. | pendiente (paso 3) |
| Comentarios privados al alumno | ❌ La API no tiene comentarios (ni privados ni de clase). | — |
| Tareas creadas a mano en Classroom | Se leen, pero **no** se les puede poner nota, devolver, adjuntar ni borrar desde la API: error `@ProjectPermissionDenied`. | pendiente (paso 7) |

### La limitación importante: el «proyecto» que crea la tarea

Classroom solo deja modificar una tarea y sus entregas (notas, devolver, adjuntos, borrar) **al mismo proyecto de
Google Cloud que la creó** (`associatedWithDeveloper: true`). Cada proyecto de Apps Script tiene su propio proyecto de
Cloud por defecto, así que:

- Las tareas que cree el Aula interactiva solo las podrá calificar el Aula interactiva (no esta prueba, ni otro script,
  ni al revés).
- Las tareas creadas a mano en Classroom no se pueden calificar desde el aula. **El aula tendría que crear ella misma
  las tareas que luego quiera calificar.**
- Si algún día se cambia el proyecto de Cloud del script del aula, las tareas creadas antes dejarían de poder
  modificarse.

### Si no se puede adjuntar un enlace por alumno

1. **Un solo enlace para todos** a la URL del aula (o del lab): el aula ya sabe quién entra por su cuenta educaand, así
   que el enlace no necesita ser personal. Es lo más sencillo y no depende de `modifyAttachments`. *Recomendada.*
2. Una tarea por alumno (`INDIVIDUAL_STUDENTS` con un solo alumno) con su enlace en `materials`: funciona seguro, pero
   llena el tablón de Classroom (una tarea por alumno).
3. Complementos de Classroom (add-ons): enlaces y notas por alumno integrados, pero piden publicarlos en Workspace
   Marketplace y la licencia Education Plus. Descartado por coste y trabajo.

### Llevarlo al aula

**Hecho (2026-12-11): crear tareas.** Pestaña «Tareas» del panel (`src/TareasClassroom.gs`, ver `LEEME.md`): un
courseWork por tarea, a todo el curso, con un solo enlace al lab en el aula (opción 1 de arriba).

**Hecho (2026-12-12): leer entregas.** `src/EntregasClassroom.gs` (ver `LEEME.md`) guarda en HISTORIAL_ENTREGAS cada
cambio del `stateHistory` (entregas, anulaciones y devoluciones con su fecha, sin duplicados), cada 15 minutos y al
abrir el lab. Poner notas y devolver, todavía no.

**Hecho (2026-12-12): devolver sin nota y anuncio.** `src/DevolucionClassroom.gs` (ver `LEEME.md`): por decisión de
Julio no se pone `assignedGrade`; se llama a `return` (por su nombre o `return_`) con el cuerpo vacío para cada alumno
con informe, se publica un anuncio por tarea (`Courses.Announcements.create`, permiso `classroom.announcements`) con el
enlace al aula, a mano y de forma automática (viernes siguiente al cierre a la hora de informes). El PDF del informe no
se adjunta a la entrega: `modifyAttachments` está sin probar y el alumno lo abre desde el aula.

- `classroom.coursework.students` ya está en `oauthScopes` de `src/appsscript.json`. Al desplegar, Google pide otra vez
  permiso **solo al docente** (la webapp se ejecuta como quien la despliega; el alumnado no ve nada nuevo).
- Las fechas de entrega van en UTC: convertir desde `Europe/Madrid` (en invierno, 23:59 es 22:59 UTC).
- La nota que llega a Classroom sería la nota del aula; si va por criterios, cada criterio sigue siendo la media
  aritmética de sus notas (mismo peso siempre), y en Classroom solo se envía el resultado.

## Telemetría de los retos (formato común)

Para el informe de cada tarea hace falta saber **cómo** ha trabajado cada alumno cada reto, no solo si lo ha superado.
Todos los labs con retos (Linux, von Neumann y Python) usan el mismo formato. Código en `src/Telemetria.gs`; prueba 54.

### Qué se guarda (una fila de TELEMETRIA por alumno, lab y reto)

| Columna | Qué es | Quién lo anota |
|---|---|---|
| `alu_id`, `rec_id`, `reto` | Seudónimo, lab e índice del reto (desde 0, como en TAREAS y RETOS_CRITERIOS; en Python, la posición de su id). | — |
| `inicio` | Primera vez que trabajó el reto (ISO). Se queda con la más antigua. | navegador |
| `intentos` | Cuántas veces pulsó «Comprobar». Cada intento va además en **INTENTOS** (se reutiliza la hoja): `intento_id` `T-<sesión>.<n>`, `rec_id` `lab:índice`, `fecha`, `respuesta` (500 caracteres como mucho), `puntos` (1 bien, 0 mal, o de 0 a 1 si el lab lo da), `corregido_por` `lab`. RetosCoste.gs ya los lee. | navegador |
| `pista1`, `pista2` | Cuándo abrió por primera vez cada pista (ISO). | **servidor**, al dar la pista (`aulaRecurso`) |
| `teoria_veces`, `teoria_seg` | Cuántas veces abrió la teoría con el reto abierto y cuántos segundos activos la tuvo abierta. | navegador |
| `teclas` | Teclas de escritura pulsadas (una letra, cifra o signo, o Intro; sin Ctrl, Alt ni Cmd) en un campo donde se escribe (input, textarea o editable). | navegador |
| `pegados`, `pegado_car` | Veces que pegó en un campo donde se escribe y caracteres pegados en total (todos, aunque el texto se recorte). | navegador |
| `texto_pegado` | JSON `[{ f, t, recortado? }]`: lo pegado, **300 caracteres por trozo y 2000 por alumno y reto** como mucho; lo que no cabe se recorta (`recortado: true`) y deja de guardarse, pero se sigue contando en `pegado_car`. **Solo lo ve el docente.** | navegador |
| `activo_seg` | Segundos con la página a la vista y algo hecho (tecla, clic, rueda, toque) en el último minuto, de 5 en 5. | navegador |
| `dias` | JSON con los días distintos (`AAAA-MM-DD`, hora local) en que trabajó el reto; como mucho 60. | navegador y servidor |
| `lotes` | Los últimos 40 ids de lote sumados a esta fila (para no contar dos veces). | servidor |
| `actualizado` | Última suma (ISO). | servidor |

### Cómo llega: se agrupa en el navegador y se envía por lotes

- El puente de cada lab (`telemetriaJs_`, no en modo defensa) ofrece `window.__aulaTel`:
  `reto(clave)` al abrir un reto (`null` al salir), `intento(clave, ok, respuesta, puntos?)` en cada «Comprobar» y
  `teoria(true | false)` al abrir o cerrar la teoría. `clave` es el número del reto (Linux, von Neumann) o su id (Python).
  Teclas, pegados, tiempo activo y días los cuenta solo para el reto abierto. **Cada lab tiene que llamar a estas tres
  funciones**. Python ya lo hace (1.13.0.23): el reto abierto es el de la pestaña de retos y sigue abierto si desde ahí
  se va a la teoría (que cuenta como consultada); en la práctica libre y en «Mi nota» no hay reto abierto. Cada
  «Comprobar» es un intento con `puntos` = parte de las pruebas que pasa (0 si falta una instrucción obligatoria).
  Linux (1.9.0.14): el reto abierto es el de la pestaña «Retos» y sigue abierto si desde ahí se va a la teoría o a la
  chuleta (las dos cuentan como teoría consultada); en la práctica libre y en «Mi nota» no hay reto abierto. Cada
  «Comprobar» es un intento con `puntos` 1 o 0 y, como respuesta, las últimas 40 órdenes del reto. Completar con Tab
  cambia el campo sin pegar nada: no cuenta como pegado ni como tecla (Intro sí).
  von Neumann (1.4.0.7): el reto abierto es el elegido en «Retos» (enunciado y pistas) y el que se resuelve en el
  simulador; sigue abierto si desde ahí se va a la teoría; en el simulador libre (tras «Salir del reto») no hay reto.
  Cuenta lo que se escribe en las celdas y en «✎ Texto». Cada «Comprobar» es un intento con `puntos` = parte de los
  juegos de datos con los que funciona y, como respuesta, el programa en texto.
- Cada minuto, y al ocultar o cerrar la página, si hay algo nuevo, el navegador cierra un lote
  `{ id: '<sesión>-<n>', retos: { <clave>: { inicio, dias, activo, teoria_veces, teoria_seg, teclas, pegados, pegado_car, textos } }, intentos: [{ n, reto, ok, puntos, respuesta, fecha }] }`,
  lo guarda en el localStorage (`aula-tel-<lab>-…`) y lo manda con `aulaTelemetria(lab, lote, grupo)`. Si no llega la
  respuesta, lo reenvía con **el mismo id** (también al volver a abrir el lab otro día); al décimo fallo lo descarta.
- **Sin contar dos veces**: el servidor suma el lote dentro del bloqueo y apunta su id en cada fila; un id ya apuntado
  no suma nada (`duplicado: true`). Los intentos van a INTENTOS con un id fijo, así que repetirlos tampoco duplica.
- El servidor acota lo que llega (como mucho 3600 s activos, 50 000 teclas y 200 000 caracteres pegados por lote y reto)
  y descarta retos que no existen. Los retos en modo práctica (tarea entregada o cerrada) **no suman** (`ignorados`).
- `aulaTelemetria` nunca devuelve lo guardado. El docente lo lee con `telemetriaAlumno(alu_id, lab)` (con el texto
  pegado). Los indicadores de cada entrega salen de aquí (`src/Analisis.gs`, hoja ANALISIS; ver `LEEME.md`); el
  informe del docente lo hará otra tarea del hito.

### Aviso al alumnado

- En el lab, arriba: «📊 Este lab anota cómo trabajas cada reto: …. El texto que pegues solo lo ve tu profesor.» La
  primera vez sale completo; con «Entendido» queda en una línea («📊 Este lab anota cómo trabajas los retos · ver qué»)
  que se puede volver a abrir.
- En el aula, en cada sesión (de la SdA) con un lab de retos, una línea con lo mismo bajo sus labs.

## Circuito completo en el Taller (aula desplegada): lista de comprobación

Lo mismo que la prueba 60 de `probar.js` (que lo recorre con Classroom simulado), pero con Google de verdad. Se hace
**fuera de clase, tras desplegar** (`cd aula-interactiva && node desplegar.js`) y **volver a autorizar** la app al
abrirla como docente (permisos `classroom.coursework.students` y `classroom.announcements`). Hace falta la cuenta de
alumno ficticio matriculada en el Taller (ver abajo). Marca cada punto y anota la fecha y la versión en
«Resultados en el Taller».

1. [ ] **Crear la tarea**: «Tareas» → Taller, Linux, tres retos, plazo por defecto → «📣 Publicar en Classroom». En
   Classroom: la tarea sale **sin puntos** («Sin calificar»), con la fecha bien (hora de Madrid) y el enlace al aula.
2. [ ] **Hacer los retos**: con el alumno ficticio, abrir el enlace de la tarea (entra por el aula). Hacer un reto
   mirando la teoría y otro **pegando texto** en la terminal y pidiendo **las dos pistas**. Arriba sale el aviso de la
   telemetría. Dejar un reto sin hacer.
3. [ ] **Entregar** en Classroom y volver al lab → «↻ Comprobar»: «Tarea entregada», retos de la tarea en modo práctica
   (se comprueban sin guardar).
4. [ ] **Anular** la entrega en Classroom → «↻ Comprobar»: se desbloquean. Hacer el reto que faltaba: sale «Entregar en
   Classroom».
5. [ ] **Volver a entregar** → «↻ Comprobar»: bloqueada otra vez. En «Tareas de este grupo», «📊 Informe técnico»: la
   entrega, la nota orientativa nueva, el historial (entregada, anulada, entregada), el indicio de **pegado** con su
   texto y «🎤 Pedir validación oral».
6. [ ] **Cierre por plazo**: otra tarea del Taller (otros retos) con plazo de pocos minutos; hacer un reto sin
   entregar. Al pasar el plazo, «↻ Comprobar»: «Plazo terminado». Ejecutar `cerrarTareasVencidas` en el editor (o
   esperar a la hora siguiente): la tarea sale `cerrada` y «1 cerradas por plazo».
7. [ ] **Informes**: antes de devolver, el alumno ficticio no ve ningún informe en la portada del aula.
8. [ ] **Devolver a mano** la primera tarea: «📣 Devolver y publicar informes». En Classroom la entrega sale
   **devuelta sin nota** y hay **un anuncio** en la clase con el enlace al aula. En el aula, el alumno ve «📝 Mis
   informes de tareas» (criterios explicados, lo que hizo bien, recomendaciones, nota orientativa) **sin** indicios
   ni texto pegado, y «📄 Abrir el informe en PDF» se abre con su cuenta y **pide acceso** con otra cuenta del centro.
9. [ ] **Devolución sola** de la tarea cerrada por plazo: poner la hora de informes («Grupos») para dentro de poco un
   viernes, o ejecutar `devolverInformesPendientes` en el editor tras esa hora del viernes siguiente al cierre: segundo
   anuncio y su informe en el aula. En el panel, «devuelta» con origen automático.
10. [ ] **Sin duplicados**: volver a pulsar el botón (sale «↻ Completar la devolución» solo si quedó algo) o ejecutar
    `devolverInformesPendientes` otra vez no repite devoluciones ni anuncios.
11. [ ] **Limpiar**: borrar en Classroom las dos tareas y el anuncio de prueba (en el aula, las tareas del Taller no
    cuentan para ningún grupo real).

## La prueba (`aula-interactiva/pruebas-classroom/`)

Proyecto de Apps Script **aparte** (no se despliega con `desplegar.js` ni lo lee `probar.js`): no toca el libro ni la
webapp de producción. Todo lo que crea va asignado **solo al alumno ficticio** del Taller y se borra con `limpiar()`.

- `PruebaClassroom.gs` y `appsscript.json` (servicio avanzado Classroom y los permisos de arriba).
- `simular.js`: lo ejecuta en Node con un Classroom falso, para revisar el guion sin Google
  (`node aula-interactiva/pruebas-classroom/simular.js`). No dice nada de la API real.

Hace falta una **cuenta de alumno ficticio matriculada como alumno en el Taller** (el docente no puede ser alumno de
su propia clase en Classroom; el «alumno ficticio» `DOCENTE` del aula no sirve aquí). Una segunda cuenta educaand o
de prueba invitada al Taller como alumno.

### Pasos (Julio, en su PC)

1. Crear el proyecto aparte y subirlo (no es el del aula):
   ```bash
   cd aula-interactiva/pruebas-classroom
   clasp --user educaand create --type standalone --title "Prueba API Classroom (Taller)" --rootDir .
   git checkout appsscript.json        # clasp create lo sobrescribe
   clasp --user educaand push --force
   clasp --user educaand open
   ```
   (O, a mano: script.google.com → proyecto nuevo, pegar los dos archivos y activar el servicio avanzado Classroom.)
2. En el editor: Configuración del proyecto → Propiedades del script → `ALUMNO_PRUEBA` = correo del alumno ficticio.
   Opcional: `ENLACE_PRUEBA` (por defecto `https://example.com/…`) y `TAREA_MANUAL` (id de una tarea del Taller creada
   a mano, para el paso 7).
3. Ejecutar `paso1_permisos` (pide los permisos), `paso2_crearTarea` y `paso3_adjuntarEnlace`.
4. Con la cuenta del alumno ficticio, en Classroom: abrir la tarea (comprobar fecha, enlace de la tarea y enlace de su
   entrega), **Entregar**, **Anular la entrega** y **Entregar** otra vez.
5. Ejecutar `paso4_leerEntrega`, `paso5_calificarYDevolver` y `paso6_entregarPorElAlumno` (debería fallar).
   Con el alumno ficticio: ver la nota devuelta (y que el borrador no se veía antes de devolver).
6. Opcional: `paso7_tareaManual`.
7. `informe()` → copiar la tabla del registro en «Resultados en el Taller» y rellenar la columna «En el Taller».
8. `limpiar()` borra la tarea de prueba.

Los resultados no llevan nombres, correos ni ids de usuario (el autor de cada cambio sale como «alumno» u «otro»).

## Resultados en el Taller

- Prueba de la API (`pruebas-classroom/`): pendiente de ejecutar.
- Circuito completo del aula (lista de arriba): pendiente; en local, la prueba 60 de `probar.js` pasa (aula 1.34.1.53,
  12-12-2026). Lo hace Julio tras desplegar y volver a autorizar.
