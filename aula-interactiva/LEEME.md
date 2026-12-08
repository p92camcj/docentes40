# Aula interactiva

Una sola webapp de Apps Script (una sola URL) para el docente y el alumnado. El diseño completo está en el documento «Aula interactiva: diseño de la webapp».

- **Docente** (la cuenta que despliega): grupos y Taller desde Classroom, importar SdA del Generador, sesiones con sus recursos, abrir y cerrar sesiones por grupo, y avance del alumnado.
- **Alumnado**: entra con su cuenta educaand y ve solo las sesiones abiertas en su grupo. Quien no está en ningún grupo recibe un texto plano.
- **Recursos** (terminal Linux, von Neumann, binario-ASCII y Python básico): son las mismas páginas que las webapps sueltas, servidas con `?r=<recurso>`. Un «puente» guarda su progreso en el servidor (para seguir en otro dispositivo) y redirige sus llamadas al libro común, con el seudónimo del alumno.

## Comandos

```bash
node herramientas/probar.js            # pruebas en local (64/64: dos rondas de 32)
node desplegar.js                      # copia los recursos, push y despliegue (misma URL siempre)
node herramientas/generar-curriculo.js ../../programaciones-departamento/curriculo/curriculo-departamento.json
```

La primera vez, tras desplegar, el docente abre la URL: Google le pide los permisos (Classroom incluido) y la app crea sola el libro «Aula interactiva (datos)» en la carpeta del proyecto. No hay que ejecutar nada en el editor.

## Seguridad

- Lista blanca `FUNCIONES_GLOBALES` (`Panel.gs`); cada global empieza con `exigirDocente_()` o `exigirAlumno_()` (lo comprueba la prueba 1). La lógica interna acaba en `_`.
- Datos del alumnado (correo y nombre) solo en ALUMNADO; el resto de hojas usa el seudónimo `A-XXXXX`.
- En la interfaz, siempre `textContent`; nunca `innerHTML` ni «//» dentro de `<script>`.
- Escrituras dentro de `LockService` con `SpreadsheetApp.flush()`; todas idempotentes.

## Versiones de los laboratorios

Cada herramienta del aula se llama **Laboratorio** («Lab») en la interfaz (en el código sigue siendo «recurso»). Cada lab (y el aula) tiene su versión `X.Y.Z.C` en `src/Versiones.gs`: mayor, menor, corrección y compilación (cuenta todas las versiones de ese recurso y nunca vuelve atrás). **Cada cambio que se publique añade una línea al final de su historial.** Si arregla avisos del alumnado, sus ids (`AV-…`) van en `avisos: [...]`: al desplegar, esos avisos pasan solos a «Resuelto» y el alumno recibe «Arreglado en la versión …» en «Mis avisos».

Cualquiera ve el historial pulsando el número de versión. Las versiones mayores (cambia X) y cada 5 menores (Y) se anuncian con una ventana a todo el alumnado que usa ese lab (`Notificaciones.gs`); al alumno cuyo aviso se resuelve le sale otra ventana con cómo se resolvió y un botón para recargar.

## Defensas orales (pestaña «Defensas» del panel docente)

`src/Defensas.gs`, solo docente. En la pestaña «Defensas» se crea y edita cada defensa (nombre, grupos, labs y retos elegidos, cuántos fuertes/débiles y preguntas, duración, margen, días y franjas con pausas —con cuántas citas caben—, pesos y fórmula con un ejemplo calculado), se generan y editan las propuestas de cada alumno y se ajustan los criterios de cada reto. En el **Taller** entra el docente como **alumno ficticio** (`DOCENTE`, «Docente (prueba)») con lo que haya probado en los labs. Las franjas van en la columna `franjas` de DEFENSAS (`[{ fecha, inicio, fin, pausas: [{ inicio, fin }] }]`, hora local) y `huecosDefensa_` da los huecos para citas. Hojas DEFENSAS (grupos, retos que se defienden de cada lab, duración y margen de las citas en minutos, pesos retos 0,6 / preguntas 0,4, fórmula de `Validacion.gs`, «suave» por defecto), DEF_CITAS (una por alumno y defensa; no se solapan contando el margen) y DEF_ALUMNO (retos sorteados entre los que el alumno ya hizo, preguntas, estrellas 0-5, resultado 0-1 de cada reto, nota y nota de la defensa). Nota = práctica × (suelo + (1 − suelo) × validación), con práctica = media aritmética de las notas de los labs de la defensa y validación = peso_retos × media de los retos + peso_preguntas × media de estrellas / 5; la nota de la defensa (`nota_defensa`) es 10 × validación.

**Retos gemelos**: con `?r=<lab>&defensa=1` (el puente pone `window.__aulaDefensa`; suelto, `#defensa`) Linux y Python abren en modo defensa: cada reto con gemelo (mismo concepto, otros datos y otra salida) sustituye al original, sin pistas ni nota y sin guardar nada. Lista y uso en [docs/DEFENSAS.md](docs/DEFENSAS.md).

**Propuesta de retos y preguntas** (`src/DefensasPropuesta.gs`): en DEFENSAS, `retos_elegidos` (los retos entre los que se elige; vacío = todos los de sus labs), `n_fuertes` y `n_debiles` (1 y 1 por defecto, de 1 a 5 en total) y `preguntas_reto` (2-4, por defecto 3). `proponerRetosDefensa(defId, aluId, opciones?)` elige con el análisis de `RetosCoste.gs` los fuertes (superados, del que menos le costó) y los débiles (con algo hecho, del que más), sin repetir y sin proponer retos sin hacer (si no llegan, la propuesta sale más corta con un `aviso`); los empates se deshacen con una mezcla fija de defensa + alumno + reto, así que es reproducible. Cada reto lleva su versión (gemelo si lo hay, original si no; títulos en `GEMELOS_DEFENSA`) y sus preguntas de plantilla («Explica qué hace…», «¿Y si…?» propia de cada reto, «¿Qué te costó…?»). Se guarda en DEF_ALUMNO (`propuesta`, `retos` y `preguntas` seguidas para las estrellas); no se rehace si ya hay nota. `proponerRetosDefensaTodos(defId)` la hace a quien no la tenga y `guardarPropuestaDefensa` guarda lo que el docente revise y edite. Más en [docs/DEFENSAS.md](docs/DEFENSAS.md).

**Citas** (`src/DefensasCitas.gs`): los huecos salen de `huecosDefensa_` (duración, margen y franjas, hora de `Session.getScriptTimeZone()`) y cada uno se identifica por `AAAA-MM-DDTHH:MM`; la cita sigue en DEF_CITAS (inicio y fin en ISO, una fila por alumno). Con «Abrir las reservas al alumnado» (`publicada`) el alumno ve en el aula los huecos libres que aún no han empezado y su cita (nunca las de otros, ni nombres) y puede reservar, cambiar y anular hasta que empiece (`aulaDefensas`, `aulaReservarCita`, `aulaAnularCita`; también en `alumnoDatos().defensas`). Cada reserva vuelve a leer DEF_CITAS dentro del bloqueo: ningún hueco con dos alumnos. El docente, en la tarjeta «Citas»: calendario por días (`citasDefensa`), «Mover a…» un hueco libre o intercambiar con otro alumno (`moverCitaDefensa`), estado reservada/hecha/ausente/anulada (`estadoCitaDefensa`), «Asignar de oficio» (`asignarCitasDeOficio`: quien no tiene cita, por orden alfabético, a los huecos libres futuros) y «📺 Proyectar» (`proyeccionDefensa`: solo seudónimo y hora, se refresca cada minuto). Más en [docs/DEFENSAS.md](docs/DEFENSAS.md).

**Defensa en curso** (`src/DefensasEnCurso.gs`): el docente pulsa «▶ Empezar» en la cita (estado `en_curso` de DEF_CITAS; «■ Terminar» la deja `hecha`). Solo entonces el alumno ve el apartado «🎓 Defensa» del aula con sus retos y preguntas (`aulaDefensaEnCurso`, también `alumnoDatos().defensa_en_curso`; si la cita no está en curso devuelve `null`) y abre cada lab con `?r=<lab>&defensa=<def_id>`: solo sus retos de ese lab (gemelo si lo hay), sin pistas, sin su localStorage ni su código, y el puente no deja llegar ninguna llamada a `aulaRecurso`. Cada «Comprobar» va a `aulaDefensaResultado`, que lo guarda en `DEF_ALUMNO.resultado_lab` (superado, intentos, respuesta) y nunca en PROGRESO; el docente lo ve en la propuesta de cada alumno. Al empezar una cita sin propuesta, se genera.

**Defensas de hoy** (`src/DefensasHoy.gs`, pestaña propia del panel docente): cola de las citas de hoy con «▶ Iniciar», «No presentado» (cita `ausente`, defensa 0) y la tarjeta para puntuar en directo: resultados de los labs cada 5 s desde `CacheService` (`resultadosDefensaEnDirecto`; `aulaDefensaResultado` la rellena), 0-5 estrellas por pregunta con la rúbrica `RUBRICA_ESTRELLAS`, comentario, nota de la defensa a la vista y aviso si se pasa del tiempo (desde `DEF_CITAS.empezada`). «Terminar» (`terminarDefensa`) guarda y deja la cita `hecha`. Solo se puntúa una cita iniciada (`en_curso`, o `hecha` para corregir), también con `guardarDefensaAlumno`. Más en [docs/DEFENSAS.md](docs/DEFENSAS.md).

## Retos y criterios de evaluación (se editan en «Defensas» → «Criterios de evaluación de cada reto»)

`src/RetosCriterios.gs`, solo docente. Cada reto (`lab:índice`, desde 0) hereda los criterios de las actividades en cuyas sesiones se usa su lab (`SESIONES.recursos` → `ACTIVIDADES.criterios`; si la actividad no tiene, los de su SdA). La hoja RETO_CRITERIOS guarda las excepciones reto a reto (`ligado` «sí» añade, «no» quita, vacío vuelve a lo automático); la excepción siempre manda. Práctica de un alumno en un criterio = 10 × media aritmética de los retos ligados (1 superado, 1 − coste si usó la pista 2, 0 sin hacer); cada reto pesa lo mismo y un criterio sin retos no da nota. Globales: `retosCriteriosDatos`, `guardarRetoCriterio`, `practicaCriterio`.

## Puntos fuertes y débiles por reto (sin interfaz todavía)

`src/RetosCoste.gs`, solo docente. Ordena los retos elegidos de un alumno (`lab:índice`) del que más le costó al que menos, con el motivo en texto («3 intentos y pista 2»). Usa PROGRESO (superado y pistas; la nota del lab solo desempata), INTENTOS (número y puntos; el reto va en `rec_id` «lab:índice» o en `respuesta` como JSON `{"reto": …}`) y ENTREGAS (retos hechos con capturas). Coste 0-1: sin superar = 1; superado = 0,4 con la pista 2 (0,15 solo la 1) + 0,1 por intento de más (hasta 3) + 0,2 × (1 − media de puntos), como mucho 0,9. Fuerte: superado con coste < 0,2; débil: coste ≥ 0,5. Globales: `puntosFuertesDebiles(aluId, retos?)` (sin retos, todos los de sus labs con progreso) y `puntosFuertesDebilesGrupo(grupoId)` (resumen por seudónimo; en el Taller incluye las pruebas del docente). Un alumno sin datos no da error: sus retos salen «sin hacer».

## Avisos en GitHub (Dukas)

`src/Github.gs`: cada hora (disparador `sincronizarAvisos`, se crea solo al abrir el docente la URL) cada aviso abierto se publica como issue en `p92camcj/docentes40` con la etiqueta `aviso`, con el seudónimo, los nombres y correos tapados y sin capturas, y los cambios van y vienen entre la issue y el aula. Necesita la propiedad del script `GITHUB_TOKEN` (token de grano fino solo para este repositorio, permiso Issues: lectura y escritura); sin ella no hace nada. El resultado de la última vuelta queda en la propiedad `GH_AVISOS_ULTIMA`. Convenciones para Dukas en [DUKAS.md](DUKAS.md).
