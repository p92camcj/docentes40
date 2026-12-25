# Historia del proyecto «Aula interactiva»

Reconstruida el 2026-12-04 a partir del repositorio `docentes40` (git log, `aula-interactiva/LEEME.md`,
`aula-interactiva/DUKAS.md`, `aula-interactiva/src/Versiones.gs`, el código y `docs/DIARIO.md` de la raíz).
Solo cuenta lo que se ve en el repositorio; lo que no está claro se dice.

## 1. Qué es

Una sola webapp de Google Apps Script (una sola URL) para el docente y el alumnado de un centro con cuentas
`g.educaand.es`:

- **Docente** (la cuenta que despliega): grupos y un grupo «Taller» desde Classroom, importación de SdA del
  «Generador», sesiones con sus recursos, abrir y cerrar sesiones por grupo, avance del alumnado, capturas de retos,
  validación oral con fórmulas de nota y panel de avisos del alumnado.
- **Alumnado**: entra con su cuenta educaand y ve solo las sesiones abiertas en su grupo (o grupos).
- **Laboratorios («Labs»)**: terminal Linux, simulador von Neumann, binario y ASCII y Python básico. Son las mismas
  páginas que las webapps sueltas (carpeta `recursos/` de la raíz), servidas con `?r=<recurso>`; un «puente» guarda
  el progreso en el servidor con el seudónimo del alumno (`A-XXXXX`).

Tecnología: Apps Script V8 (`src/*.gs` + `src/Interfaz.html`), servicio avanzado de Classroom, un libro de Sheets
«Aula interactiva (datos)» como base de datos (hojas en `src/Hojas.gs`), clasp para publicar, Node para pruebas y
despliegue. Python básico usa Pyodide en el navegador. Los avisos del alumnado se sincronizan con issues de GitHub
(`src/Github.gs`) para que los atienda Dukas, el orquestador de Julio.

## 2. Lo hecho, por fechas

### Antes del aula: los recursos sueltos (12 – 29 nov 2026)
Los Labs nacieron como webapps independientes en `recursos/` y después se integraron en el aula.
- **12–16 nov · Binario y ASCII** (TIC 1.º Bachillerato): versión original, método de los cajones, retos con
  6 niveles por racha pensados para el móvil, tema oscuro, QR a la página del Google Site, modo Escalera con
  medallas y progreso guardado en el navegador, ajustes para iPhone y para el Site (Lab binario 1.0.0.1 – 1.3.2.7).
- **16 nov · Von Neumann**: simulador con vista binaria y codificada, programas propios y retos (1.0.0.1).
- **29 nov · Terminal Linux** (TIC I, práctica libre y 16 retos) y **Python básico** (Creación Digital, práctica
  y 16 retos con nota, Python en el navegador, guion de 2 sesiones).
- **30 nov (mañana)**: versiones con cuenta educaand en Apps Script que guardan retos y nota en una hoja del
  profesor (Linux, von Neumann y Python, cada una en su carpeta); las versiones de GitHub Pages enlazaban a ellas.
  Retiradas del repositorio el 24 y 25 de diciembre de 2026: su código queda en el historial de git.

### 30 nov 2026 · Nace la webapp única (aula 1.0.0.1 – 1.5.1.8)
- 07:42 Esqueleto (commit `9b94931`): grupos y Taller desde Classroom, SdA del Generador, sesiones abiertas por
  grupo y los cuatro recursos en la misma URL con su progreso en el servidor. Ya con pruebas locales
  (`herramientas/probar.js`) y `desplegar.js`.
- Se inicializa sola al abrir el docente la URL, con aviso «Trabajando…»; dentro del Google Site los recursos se
  abren en otra pestaña y la URL siempre lleva `/a/macros/g.educaand.es/`.
- Disparador diario: el alumnado de cada grupo se actualiza solo cada mañana desde Classroom.
- Botón «Avisar al profesor» con captura automática, imágenes pegadas y últimos pasos del alumno.
- Capturas de retos ya hechos (von Neumann y binario) con nota del docente; validación oral con fórmulas a elegir;
  el alumnado en varios grupos ve las sesiones de todos.
- En paralelo, Python básico (1.3–1.5) y Linux (1.2–1.3): teoría en modo presentación, autocierre y autocompletar,
  números de línea, «Probar» vuelve a la misma diapositiva, reto 7 con la nota limitada a 10.

### 1 dic 2026 · Avisos con seguimiento, versiones y GitHub (aula 1.6.0.9 – 1.8.2.14)
- Avisos con respuestas y seguimiento, estados con colores y versión `X.Y.Z.C` de cada recurso (`Versiones.gs`);
  ventana «Estamos enviando tu mensaje al profesor».
- Ventanas de aviso resuelto y de versiones nuevas (`Notificaciones.gs`), historial pulsando la versión; las
  herramientas pasan a llamarse «Lab» en la interfaz.
- Python 1.6–1.7: colores de sintaxis con 8 estilos, fondo del editor y deshacer/rehacer propio (Ctrl+Z/Ctrl+Y).
- **Aula 1.8.0.12**: cada aviso abierto se publica cada hora como issue en `p92camcj/docentes40` (etiqueta `aviso`,
  sin nombres ni capturas) y se sincroniza en los dos sentidos; convenciones para Dukas en `DUKAS.md`. Nuevo permiso
  `script.external_request`. Pruebas 46/46.
- Primera revisión de avisos por Dukas (issues #31–#43). Aula 1.8.1.13 (no tapar partículas como «del») y 1.8.2.14
  (respuestas firmadas «— Asistente IA del profesor (Claude)»); Python 1.7.1.12 (grupo de 30 caracteres).
- **13:40, despliegue** desde main (`eb937c4` según el diario), despliegue @22 en la misma URL: aula 1.8.2.14,
  Python 1.7.1.12.
- 20:05 · Python 1.8.0.13: errores de escritura junto al número de línea (con `compile` de Pyodide), colores dentro
  de las llaves de las f-strings y reto 7 con bucle.

### 2 dic 2026 · Python 1.8.1.14 y Linux 1.3.1.6
- El aviso de errores ya no mueve el editor (número en rojo y mensaje al pasar el ratón).
- En la teoría de Linux, el botón «Sesión 2» pasa a «Sesión 1» para volver al principio.
- Avisos #52, #56 y #57 pasan a `planificado`; #53 queda a la espera de decisión de Julio.

### 4 dic 2026 · Python 1.9.0.15 – 1.9.1.16 y Linux 1.4.0.7
- Python 1.9.0.15 (commit `1c075a2`, de otro hilo): pistas en dos pasos (la 1 remite a la teoría y no resta; la 2
  resta 0,25 del reto).
- Python 1.9.1.16: el reto 8 (Entrada de cine) exige «Edad no válida» con edades negativas o mayores que 120
  (decisión de Julio sobre #53).
- Linux 1.4.0.7: 10 colores de terminal a elegir y «Práctica» con tilde. #59 sin entender: se pregunta al alumno.
- Nota: el mensaje del commit `c90ec07` dice «Python 1.8.2.15», pero en `Versiones.gs` y en el diario la versión
  publicada es 1.9.1.16 (se renumeró al fusionarse con la 1.9.0.15). La fuente válida es `Versiones.gs`.

### 4 – 8 dic 2026 · Defensas orales (aula 1.9.0.15 – 1.15.1.22)
Hito «Defensas de validación», para usarlas desde el 10 de diciembre. Detalle en `LEEME.md` y `docs/DEFENSAS.md`.
- 1.9.0.15: pestaña «Pistas» (coste de la pista 2). 1.10.0.16: labs en modo defensa con retos gemelos.
- 1.11.0.17: pestaña «Defensas» (configuración, propuesta de retos fuertes y débiles con preguntas, criterios de cada
  reto). 1.12.0.18: citas (reservas del alumnado, de oficio, mover, pizarra).
- 1.13.0.19: apartado «Defensa» del alumno con la cita en curso. 1.14.0.20: panel «Defensas de hoy» para puntuar en
  directo (0-5 estrellas). 1.15.0.21: nota por criterio y «Publicar resultados» por grupo.
- 1.15.1.22: recorrido completo en el Taller con el alumno ficticio como prueba 34 de `probar.js`; el docente abre los
  labs de su defensa de prueba en otra pestaña.
- Estas tareas se hicieron sin poder ejecutar `node` (pedía una aprobación que nadie daba): según el diario, al menos las
  pruebas 31 a 34 no se han ejecutado nunca. Antes de desplegar hay que pasar `probar.js` entero.

### 9 – 12 dic 2026 · Tareas de Classroom, notas por criterio, informes y devolución (aula 1.16.0.24 – 1.34.1.53)
Hitos «Integración con classroom» y «Publicar y actualizar las notas por criterios». Decisiones de Julio del 12-12
en `DUKAS.md`: Classroom **sin puntuación**, se devuelve sin nota con un anuncio y la nota es la de los criterios en
el aula. Detalle de cada pieza en `LEEME.md` y `docs/CLASSROOM.md`.
- Defensas más cómodas (1.16 – 1.18, 1.23.0.39) y bancos de preguntas de Linux, Python y von Neumann.
- Criterios de cada reto (1.21.0.35, 1.25.0.42) y crear tareas de Classroom desde «Tareas» (1.22.0.37).
- Entregas leídas de Classroom (1.23.1.40), retos bloqueados al entregar y nota congelada (1.24.0.41), cierre por
  plazo y prórrogas (1.27.0.44).
- Notas por criterio (1.22.1.38, 1.29.0.47) y tabla para Séneca; se quita «Validar» (1.26.0.43).
- Telemetría de los retos (1.28), indicadores e informe técnico para el docente (1.30, 1.31), informe formativo del
  alumno (1.32), PDF con permisos restringidos (1.33) y devolución en Classroom a mano y sola el viernes (1.34.0.52).
- 1.34.1.53: el circuito completo con el alumno ficticio pasa a ser la prueba 60 de `probar.js` (62 pruebas, 124/124);
  al recorrerlo salió que las tareas aún se creaban con 10 puntos y ahora se crean sin puntos. La lista de
  comprobación en el Taller real está en `docs/CLASSROOM.md`: pendiente de hacer tras desplegar y volver a autorizar.
- 1.36.0.56: el alumno ve en su portada «📊 Mis notas por criterio» de cada materia publicada (nota final, competencias
  y, al desplegarlas, criterios con sus aportaciones, la cuenta de cada media y la nota validada frente a la
  previsible). Prueba 63, con los permisos.

### 19 – 24 dic 2026 · Retos personalizados (aula 1.53.0.88 – 1.71.1.111, Python 1.17.0.30 – 1.18.0.32, Linux 1.10.0.17 – 1.10.1.18)
Hito «Creación de retos personalizados»: el alumnado y el docente crean retos de Python y Linux con la IA que quieran, sin que
el aula llame a ninguna. Detalle en `docs/RETOS-PROPIOS.md`. (Lo demás hecho entre el 13 y el 22 de diciembre está en `docs/DIARIO.md`
de la raíz y en `Versiones.gs`.)
- **Formato y prompt** (1.53.0.88): JSON declarativo sin JS ni HTML, con validador en el servidor, y el texto fijo para pedirlo a una
  IA. Primero solo para el alumnado beta tester que elige el docente (1.56.0.91).
- **Importar y guardar** (1.57.0.93): hoja `RETOS_PROPIOS`; de práctica, solo lo ven su autor y el docente.
- **Resolverlos en los labs**: Python (1.68.0.107) y Linux (1.71.0.110), en «🧩 Mis retos» o en su sesión con «Propuesto por …».
  De paso se arregló que la copia del lab de Linux a veces no cabía en el aula (Linux 1.10.1.18).
- **Revisar y aprobar** (1.69.0.108): pestaña «Retos propios», para uno o varios grupos y una sesión del lab.
- **En la nota** (1.70.0.109): los evaluables son un reto más de su sesión, sin bajar notas a quien ya la había terminado o había
  entregado su tarea. Solo en Python; los de Linux, de momento, no cuentan (decisión de Julio, 24-12-2026).
- **Repaso final** (1.71.1.111): el recorrido completo pasa a ser la prueba 87 de `probar.js` y
  `crear-reto-chromium.js --parte=recorrido`. **Pendiente de desplegar** y de repetir en el Taller real.

## 3. Estado actual (a 2026-12-04)

> Esta sección es una foto del 4 de diciembre. A 2026-12-24 el código va por: **aula 1.71.6.116**, **Linux 1.10.1.18** y
> **Python 1.18.0.32** (las versiones al día, siempre en `src/Versiones.gs`).

Versiones en `src/Versiones.gs`: **aula 1.8.2.14**, **Linux 1.4.0.7**, **von Neumann 1.1.1.3**,
**binario 1.3.2.7**, **Python 1.9.1.16**.

**Funciona** (según el código, las pruebas y el diario): entrada por rol (docente/alumno/sin rol), grupos y alumnado
desde Classroom con actualización diaria, SdA del Generador, sesiones y aperturas por grupo, los cuatro Labs con
progreso en el servidor, capturas de retos con nota, validación oral con fórmulas, avisos con estados y respuestas,
notificaciones de versiones y sincronización con issues de GitHub.

**A medias o sin uso visible**:
- Las hojas `NOTAS` (con columnas `enviada_classroom` y `enviada_seneca`) y `TAREAS_CLASSROOM` se crean en
  `Hojas.gs`, pero ningún otro fichero de `src/` las usa: el envío de notas a Classroom o Séneca no está hecho.
- `LEEME.md` cita un documento externo «Aula interactiva: diseño de la webapp» que no está en el repositorio; no se
  puede saber qué más prevé ese diseño.
- `LEEME.md` dice «28/28: dos rondas de 14», pero `probar.js` tiene ya 23 pruebas (46/46 según el diario): el dato
  del LEEME está desactualizado.

**Fallos o dudas conocidos**:
- Último despliegue registrado: 2026-12-01 13:40 (aula 1.8.2.14, Python 1.7.1.12). Python 1.8.0.13 a 1.9.1.16 y
  Linux 1.3.1.6 y 1.4.0.7 constan como «pendiente de desplegar» en el diario; el repositorio no dice si ya se hizo.
- La sincronización con GitHub depende del token `GITHUB_TOKEN` en las propiedades del script; si caduca, solo se ve
  en la propiedad `GH_AVISOS_ULTIMA`.

## 4. Pendiente

- Desplegar los cambios posteriores al 1 dic (ver arriba), fuera del horario de clase.
- Aviso #59 («solo 300»): esperando la respuesta del alumno.
- Respuestas del alumnado a las preguntas de #32, #33, #35, #39, #40 y #43 (anotadas el 1 dic; el diario no dice
  si llegaron).
- Planificados: #38 y #56 (lista o cajita de sugerencias al autocompletar), #52 (modo oscuro del aula); #57 (temas
  de la terminal) parece cubierto por Linux 1.4.0.7, aunque `Versiones.gs` no lo cita entre sus avisos.
- Envío de notas a Classroom/Séneca (hojas `NOTAS` y `TAREAS_CLASSROOM` preparadas sin usar).
- No hay comentarios `TODO`/`FIXME` en el código de `aula-interactiva/`.
- El estado real de las issues de GitHub no se ha consultado para esta historia (solo lo que dice el diario).

## 5. Cómo se publica y se prueba

- **Pruebas**: `node aula-interactiva/herramientas/probar.js` (simula Apps Script en Node; 107 pruebas en dos rondas,
  214/214 a 2026-12-24; la 34 es el recorrido completo de una defensa en el Taller, la 60 el de una tarea de
  Classroom, de crearla a devolverla, y la 87 el de un reto propio, de pedirlo a que cuente en la nota). Para Labs con interfaz, el diario cita además pruebas a mano en Chromium.
- **Publicar**: solo Julio, en su PC: `cd aula-interactiva && node desplegar.js`. Copia las páginas de los Labs de
  `recursos/` a `src/R_*.html`, saca de ellas la teoría y los enunciados (`src/R_material.html`), hace `clasp --user educaand push --force` y despliega siempre sobre el mismo ID
  (guardado en `despliegue.local.json`, que no está en el repositorio), así que la URL no cambia.
- Cada cambio publicado añade una versión al final de su historial en `src/Versiones.gs`; los `avisos: [...]` de esa
  versión pasan solos a «Resuelto» tras desplegar y la issue se cierra en la siguiente sincronización.
- La primera vez, el docente abre la URL, acepta los permisos y la app crea sola su libro de datos.
- Reglas del código en `aula-interactiva/LEEME.md`; flujo de avisos en `aula-interactiva/DUKAS.md`.
