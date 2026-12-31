# Defensas

## Recorrido completo de una defensa

Retos → escrito → exportar, corregir e importar → validar → oral → nota. Es el orden de cada alumno, con una salvedad:
**el oral se hace en clase**, en cuanto termina los retos, mientras que corregir y validar el escrito se hace después (al
final del día). Hasta entonces su nota es provisional.

**Antes**: en «Defensas», crear la defensa con «Nota:» en **«confirma»** (las creadas antes siguen con el cálculo antiguo,
en el que el escrito no cuenta), generar las propuestas y abrir las reservas o asignar las citas de oficio.

| Paso | Cuándo | Quién y dónde | Qué pasa |
|---|---|---|---|
| 1. Retos | En clase | El docente pulsa «▶ Iniciar» en «Defensas de hoy»; el alumno abre el lab desde «🎓 Defensa» | Resuelve sus retos (gemelos) en pantalla completa. Al terminarlos todos, la cita pasa a «retos terminados» |
| 2. Escrito | En clase, justo después | Alumno, en su tarjeta «🎓 Defensa» | 3 preguntas de teoría, sin apuntes. Se envía **una sola vez** |
| 3. Exportar | Al acabar el día | Docente: «Defensas» → «📝 Cuestionarios escritos: corrección» → «⬇ Exportar escritos sin corregir» | JSON anónimo (un código por escrito) |
| 4. Corregir | Después | Una sesión de Claude o tarea de Dukas, con [`corregir-escritos.md`](../herramientas/corregir-escritos.md) | Puntos y motivo por pregunta y nota propuesta |
| 5. Importar | Después | Docente, misma tarjeta → «⬆ Importar correcciones» | Se guarda como **propuesta**, que no cuenta |
| 6. Validar | Después | Docente: «Defensas de hoy» → «📝 Escritos por validar» → «✓ Validar» | Solo cuenta la nota validada |
| 7. Oral | En clase, a la vez que otros hacen retos o escrito | Docente: «Defensas de hoy» → «🎤 Cola del oral» | Solo **2 al azar por franja** (el número se puede cambiar) **más los marcados «🔎 Dudo»**; 2 preguntas con 0-5 estrellas |
| 8. Nota | Al cerrar la cita y al validar | El aula sola; se ve al pulsar «📣 Publicar resultados» | Práctica de los retos; la mitad si falla el oral o el escrito |

**Antes de cerrar una cita, comprueba que el alumno ha enviado el escrito.** Con la cita cerrada ya no puede enviarlo, y
en el cálculo «confirma» un escrito sin enviar deja la nota en la mitad. Cierran la cita «■ Terminar y guardar» (también
el de la ficha del oral), «■ Terminar», «■ Cerrar las … en curso» y el desplegable de estado. La ficha del oral no dice
si ya lo ha enviado: pregúntaselo o mira «📝 Escritos por validar» (↻ Actualizar). Además, el alumno solo ve su defensa
durante la duración más el margen desde que empezó: los retos y el escrito tienen que caber en ese tiempo.

- **Quien no pasa por el oral** se queda en «retos terminados» hasta que se cierra su cita; la nota se calcula entonces.
- **La nota** («confirma»): práctica de sus retos. El oral falla con menos de 2,5 estrellas de media y el escrito con
  menos de 5 o sin enviar; si falla alguno, × 0,5, una sola vez. Detalle en
  [«Nota por criterio y publicación»](#nota-por-criterio-y-publicación-de-los-resultados).

## Erratas de los bancos de preguntas

Las preguntas orales y escritas, sus respuestas de referencia y sus criterios se corrigen **en el código**, no en el
aula:

| Lab | Archivo | Prueba de `probar.js` |
|---|---|---|
| Terminal Linux | [`src/BancoPreguntasLinux.gs`](../src/BancoPreguntasLinux.gs) | 41 |
| Python básico | [`src/BancoPreguntasPython.gs`](../src/BancoPreguntasPython.gs) | 46 |
| Von Neumann | [`src/BancoPreguntasVonNeumann.gs`](../src/BancoPreguntasVonNeumann.gs) | 47 |

Las preguntas «¿Y si…?» de reserva están en `PREGUNTAS_YSI` (`src/DefensasPropuesta.gs`) y sus respuestas, en
`RESPUESTAS_YSI` (`src/DefensasGuia.gs`).

Después: añadir la versión en `Versiones.gs`, pasar `node herramientas/probar.js` y desplegar. Si la prueba 69 falla
porque el texto cambiado está en el ejemplo de `herramientas/ejemplo-escritos/`, sigue el final de
`corregir-escritos.md`.

- **Respuesta y criterios** se pueden cambiar cuando quieras: se leen al puntuar y al exportar.
- **El texto de una pregunta**, mejor cuando no haya defensas a medias. Las ya repartidas conservan el texto antiguo y
  dejan de encontrar el banco: la oral se queda sin guía y la escrita se exporta sin respuesta ni criterios. Antes de
  desplegar, exporta los escritos pendientes (pasos 3 a 5).

## Retos gemelos

Un **reto gemelo** pide lo mismo que el original (el mismo concepto y las mismas órdenes o estructuras), pero con
otros datos y otra salida esperada, y tiene su propia comprobación automática. Así, en la defensa, el alumno no puede
repetir de memoria la solución que ya entregó.

## Cómo se usan

- **Solo en el modo defensa.** En el aula: la URL del lab con `&defensa=1` (por ejemplo `…/exec?r=linux&defensa=1`,
  con `&g=<grupo>` si hace falta). En la versión suelta: `#defensa` al final de la URL.
- En el modo defensa el lab abre directamente en los retos, sin pistas ni «Mi nota», y **no guarda nada** (ni en el
  navegador ni en el servidor): no cambia el progreso ni la nota del alumno. Los retos que se superan se marcan solo
  mientras la página está abierta.
- Cada reto indica si es «Gemelo» u «Original (sin gemelo)»: si un reto no tiene gemelo, se pone el original.
- Los retos sorteados en la defensa (`sortearRetosDefensa`, «lab:índice» desde 0) se buscan por su número: el reto
  `linux:3` es el reto 4 del lab. El resultado (0-1) lo apunta el docente con `guardarDefensaAlumno`.
- **Autoprueba**: en el modo defensa, el botón «🧪 Probar los gemelos» comprueba que cada gemelo **no** se supera sin
  hacer nada (o con el código inicial) y **sí** con su solución. En Python hay que esperar a «Python listo ✓».
  Las pruebas del aula (`node herramientas/probar.js`, prueba 27) ejecutan además los gemelos de Linux en Node.

## Retos con gemelo

### Terminal Linux (16 de 16) — `recursos/linux-terminal/index.html`, objeto `GEMELOS`

| Reto | Original | Gemelo | Qué cambia |
|---|---|---|---|
| linux:0 | ¿Dónde estoy? | Explora Descargas | Entrar en `Descargas` en vez de `Documentos` |
| linux:1 | Mi primera carpeta | Carpeta de apuntes | `~/clase/apuntes` |
| linux:2 | Escribe un archivo | Una frase en un archivo | `~/clase/frase.txt` con «Me gusta la terminal» |
| linux:3 | Copia de seguridad | Copia del horario | `Documentos/horario.txt` → `~/copias` |
| linux:4 | Mover y renombrar | La foto de la sierra | `foto2.jpg` → `~/Escritorio/sierra.jpg` |
| linux:5 | Limpieza | Limpieza del escritorio | Borrar `~/Escritorio/temporal` (con subcarpeta) e `instalador.deb` |
| linux:6 | Sin moverte de sitio | Sin moverte: tres niveles | Desde `~/Documentos/clase/temas`, subir tres niveles |
| linux:7 | Estructura de una web | Estructura de un juego | `juego/` con `sonidos`, `niveles`, `sprites`, `main.py`, `niveles/nivel1.txt` |
| linux:8 | El archivo oculto | La caja secreta | Oculto en `~/caja`, contraseña a `~/clave.txt` (palabras distintas) |
| linux:9 | Principio y final | Tareas de casa | 4 primeras y 3 últimas líneas |
| linux:10 | Cuenta líneas | Cuenta canciones | `~/Música/canciones.txt` (31-55 líneas) → `~/total.txt` |
| linux:11 | Busca con grep | Busca los exámenes | Líneas con `examen` de `mensajes.txt` |
| linux:12 | Añadir sin borrar | Completa la agenda | Añadir «Revisar el correo» a `~/agenda.txt` |
| linux:13 | Tubería | Tubería de animales | Las 3 **últimas** en orden alfabético (`sort \| tail`; vale también `sort -r \| head`) |
| linux:14 | Permisos | Permisos de la copia | `copia.sh` ejecutable y quitar la lectura al **grupo** (`g-r`) |
| linux:15 | Caza del tesoro | La llave perdida | `find` en `~/edificio`, copiar `llave.txt` |

### Python básico (36 de 36) — `recursos/python-basico/index.html`, objeto `GEMELOS`

| Reto | Original | Gemelo | Qué cambia |
|---|---|---|---|
| python:0 (hola) | Hola, mundo | Python mola | Otro mensaje |
| python:1 (saludo) | Saludo personal | Mi ciudad | `Vivo en <ciudad>` |
| python:2 (doble) | El doble | El triple | `n * 3` |
| python:3 (rect) | Área del rectángulo | Área del triángulo | `base * altura / 2` |
| python:4 (par) | Par o impar | ¿Múltiplo de 3? | `Sí` / `No` con `% 3` |
| python:5 (mayor) | El mayor de dos | El menor de dos | El menor, o `iguales` |
| python:6 (nota) | Calificación | ¿Qué tiempo hace? | Tramos de temperatura y «Temperatura no válida» (> 50) |
| python:7 (cine) | Entrada de cine | Billete de autobús | Gratis < 6; Bonificado 6-25 o ≥ 60; General; «Edad no válida» |
| python:8 (contar) | Cuenta hasta 10 | Del 5 al 15 | Otro `range` |
| python:9 (tabla) | Tabla de multiplicar | Tabla de sumar | `4 + 1 = 5` |
| python:10 (suma) | Suma hasta n | Producto hasta n | Acumulador que multiplica (empieza en 1) |
| python:11 (despegue) | Cuenta atrás | Cuenta atrás hasta 0 | Incluye el 0 y termina con `¡Fin!` |
| python:12 (media) | Media de notas | Gasto medio | Importes de compras |
| python:13 (vocales) | Cuenta vocales | Cuenta las aes | Solo la letra `a` |
| python:14 (triangulo) | Triángulo de asteriscos | Triángulo al revés | Filas de más a menos |
| python:15 (fizz) | FizzBuzz | PingPong | Múltiplos de 2 y 7 (14 para los dos) |

De `python:16` a `python:35` (sesiones 3 y 4), los títulos de los gemelos están en `GEMELOS_DEFENSA` (`DefensasPropuesta.gs`). En la sesión 4 el gemelo pide otra función, con otro nombre y otros datos.

### Sin gemelo (por ahora)

- **Von Neumann** y **binario**: fuera de esta tarea; en la defensa usan sus retos originales.

## Propuesta de retos y preguntas de cada alumno

`src/DefensasPropuesta.gs` (solo docente; se usa desde la pestaña «Defensas», ver abajo). Sustituye al sorteo al azar (`sortearRetosDefensa`,
que sigue disponible: si se usa, borra la propuesta).

1. **Qué retos entran.** En la defensa, `retos_elegidos` (lista `lab:índice` de sus labs; vacío = todos) y cuántos
   se proponen: `n_fuertes` y `n_debiles` (por defecto 1 y 1; de 1 a 5 en total) con `preguntas_reto` preguntas cada
   uno (1-4, por defecto 1: 2 preguntas en total). Se pasan a `guardarDefensa`; `proponerRetosDefensa` admite cambiarlos para un alumno.
2. **Cómo se elige** (con el coste de `RetosCoste.gs`):
   - Fuertes: superados, del que menos le costó al que más. Débiles: con algo hecho (superado, intentos o pistas),
     del que más le costó al que menos. Primero los que el análisis marca como «fuerte» o «débil»; si no llegan, los
     siguientes de cada lista.
   - Nunca se repite un reto. Los retos sin hacer no se proponen: si no hay bastantes, la propuesta sale más corta y
     lo dice en `aviso`.
   - Los empates se deshacen con una mezcla fija de defensa + alumno + reto: con los mismos datos, la misma propuesta.
   - Orden de la cita: primero los fuertes, después los débiles.
3. **Versión**: el gemelo si existe (título en `GEMELOS_DEFENSA`, que la prueba 28 compara con los labs); si no, el
   original (von Neumann).
4. **Preguntas**: salen de las variantes orales del banco del lab (`BancoPreguntas*.gs`; se puntúan con estrellas,
   una por pregunta). Dentro de una defensa, cada alumno coge primero las variantes de su reto que menos han salido en
   las propuestas ya guardadas de los demás: si varios defienden el mismo reto, sus variantes son distintas y solo se
   repiten cuando el banco se agota. Los empates, con la mezcla fija (defensa + alumno + reto + variante). Proponer a
   un alumno no cambia la propuesta guardada de otro. En «Defensas de hoy», la guía de cada pregunta del banco es su
   respuesta y sus criterios. Si el reto no tiene banco (o va «sin pregunta») o se piden más preguntas que variantes,
   se completa con las plantillas de `PLANTILLAS_PREGUNTAS` y `PREGUNTAS_YSI`: «Explica qué hace cada orden / línea /
   instrucción…», un «¿Y si…?» propio de cada reto, «¿Qué te costó de … y cómo lo resolviste?» y «¿En qué otra
   situación usarías…?» (el débil pregunta antes qué le costó; el fuerte, el «¿Y si…?»).
5. **Dónde se guarda**: DEF_ALUMNO, columna `propuesta` (cada reto con rol, tipo, coste, motivo, versión y
   preguntas), y además `retos` y `preguntas` (todas seguidas: las estrellas de `guardarDefensaAlumno` van una por
   pregunta, y al puntuar sin reenviar las preguntas se conservan). `defensaDetalle` la devuelve.
6. **Revisar y editar**: `guardarPropuestaDefensa({ def_id, alu_id, retos: [{ reto, preguntas }] })` cambia
   preguntas, quita o añade retos (uno añadido a mano lleva rol «docente»; puede ser uno sin hacer, para completar
   una propuesta corta). `proponerRetosDefensaTodos(defId)` hace la
   propuesta de quien aún no la tiene. Ni se rehace ni se edita una propuesta si la defensa del alumno ya tiene nota.

## Pantalla «Defensas» del panel docente

**Nombre con los días** (aula 1.55.0.90): en todas las pantallas (panel, «Defensas de hoy», escritos, notas y lo que ve el
alumno) la defensa sale con los días de sus franjas entre paréntesis, «Defensa Linux (10 y 11 dic 2026)» o «(sin fecha)»:
`tituloDefensa_` en `Defensas.gs`, campo `titulo` de `defensaObjeto_`. Se calcula (no se guarda): vale para las ya creadas, sigue
si cambian las franjas y en la configuración se edita el nombre sin la fecha.

1. **Defensa**: elegir una o «＋ Nueva defensa».
2. **Configuración** (`guardarDefensa`): nombre; grupos (el Taller mete al docente como alumno ficticio); labs y,
   dentro de cada uno, los retos entre los que se elige (con la marca ♊ del gemelo); cuántos fuertes y débiles y
   cuántas preguntas por reto; duración de la cita y margen para cambiar de alumno; **días y franjas con pausas**
   (columna `franjas`; se valida que la fecha exista, que cada franja y pausa acabe después de empezar, que las pausas
   queden dentro y que nada se solape). Debajo dice cuántas citas caben (`huecosDefensa_`: una detrás de otra con el
   margen, saltando las pausas) frente al alumnado de los grupos. **Pesos** retos/preguntas en % (60/40 por defecto;
   las preguntas son el resto hasta 100) y **fórmula**, con un ejemplo calculado (práctica 8, 1 de 2 retos, 2 de 3
   estrellas).
3. **Propuesta de cada alumno**: «✨ Generar propuestas» (`proponerRetosDefensaTodos`) y, por alumno, sus retos con la
   marca gemelo/original, el rol (fuerte, débil o añadido a mano), el **motivo** y las **preguntas**, todo editable:
   cambiar textos, añadir o quitar preguntas (hasta 6), subir/bajar, quitar o añadir retos (hasta 5). «Guardar cambios»
   (`guardarPropuestaDefensa`, que ahora admite `motivo` por reto y marca `motivo_editado`), «Deshacer cambios» y
   «↻ Rehacer» (`proponerRetosDefensa` con `nuevo`). Con nota puesta se ve pero no se edita.
4. ~~**Criterios de evaluación de cada reto**~~ (desde 1.25.0.42 se editan en «SdA y sesiones»; antes, plegable con `retosCriteriosDatos` y `guardarRetoCriterio`): los de los labs
   de la defensa, cada uno con sus criterios. Pulsar uno lo quita del reto; uno quitado a mano sale tachado y se
   devuelve pulsándolo; «＋ criterio…» liga otro. Cada reto pesa lo mismo en la nota del criterio.

## Citas: reservas del alumnado, de oficio y pizarra

`src/DefensasCitas.gs`. No se ha partido de la hoja del Wordle (no estaba disponible): está hecho desde cero.

1. **Huecos**: los de `huecosDefensa_` (una cita detrás de otra con el margen, saltando las pausas), en la hora local
   del script (Europe/Madrid). Cada hueco se llama `AAAA-MM-DDTHH:MM`. La cita se guarda en DEF_CITAS en ISO (UTC),
   una fila por alumno y defensa: así «una cita por alumno» lo asegura la propia hoja.
2. **Alumnado** (si la defensa tiene marcado «Abrir las reservas al alumnado» y tiene franjas): en su pantalla del
   aula sale una tarjeta «🗣 Defensa oral» con las horas libres que aún no han empezado, por días. Elige una y pulsa
   «Reservar». Con cita: la ve con su seudónimo («En la pizarra saldrás como A-XXXXX»), y mientras no haya empezado
   puede «Cambiar de hora» o «Anular la cita» (pide confirmación). Nunca ve quién tiene las demás horas.
3. **A la vez**: reservar, cambiar y anular vuelven a leer DEF_CITAS dentro de `LockService`; si otro alumno se ha
   llevado el hueco un instante antes, sale «Ese hueco ya está ocupado: elige otro» y la tarjeta se refresca.
4. **Docente** (tarjeta «Citas» de la pestaña Defensas): calendario por días con cada hueco (libre, quién lo tiene o
   «ocupado» si lo pisa una cita puesta a mano a otra hora), «Mover a…» (a un hueco libre o intercambiando con quien
   lo tiene; las citas movidas quedan «de oficio»), «Poner a…» en un hueco libre, el estado de cada cita
   (reservada, hecha, ausente, anulada) y la lista de quién no tiene cita.
5. **Asignar de oficio**: quien no tiene cita (o la anuló), por orden alfabético (el docente ficticio del Taller, el
   último), a los huecos libres que aún no han empezado, del primero al último. Si no caben todos, dice cuántos se
   quedan sin hueco. Se puede pulsar varias veces: solo coloca a quien falte.
6. **📺 Proyectar**: a pantalla completa, por días, solo la hora y el seudónimo de cada cita (sin nombres); la que
   está en curso resaltada y las pasadas atenuadas. Se actualiza sola cada minuto.

## Defensa en curso: apartado «Defensa» del alumno y labs en modo defensa

`src/DefensasEnCurso.gs`.

1. **Empezar**: en la tarjeta «Citas», «▶ Empezar» pone la cita `en_curso` (también se elige en el desplegable de
   estado). Si el alumno no tenía propuesta, se genera en ese momento. «■ Terminar» la deja `hecha`.
2. **Alumno**: solo con la cita en curso ve arriba la tarjeta «🎓 Defensa · …» con cada reto (título de la versión de
   defensa, número del reto en el lab, cómo le va) y sus preguntas, y un botón «Abrir en el lab». Con una cita hoy, el
   aula mira cada 30 s si ha empezado o terminado. Con la cita sin empezar o terminada, el servidor no devuelve nada.
3. **Lab** (`?r=<lab>&defensa=<def_id>`): el servidor vuelve a comprobar la cita; si no está en curso, solo un texto.
   Si lo está: modo defensa con solo sus retos de ese lab (Linux: mapa y «Anterior/Siguiente» solo entre los suyos;
   Python: solo las pestañas de sesión con retos suyos), solo la pestaña de retos, sin pistas ni autoprueba, sin su
   localStorage ni su código guardado (empieza desde el código inicial) y sin capturas ni notificaciones. El puente no
   restaura ni sube el localStorage y corta toda llamada a `aulaRecurso`: PROGRESO no cambia.
4. **Resultado**: cada «Comprobar» (bien o mal) llama a `aulaDefensaResultado(def_id, lab, índice, { superado,
   respuesta })`, que lo guarda en `DEF_ALUMNO.resultado_lab` (`{ 'lab:n': { superado, intentos, superado_en, ultimo,
   respuesta } }`; un reto superado sigue superado). Respuesta: el código (Python) o las últimas 40 órdenes (Linux).
   El docente lo ve en la propuesta de cada alumno («✔ Superado en la defensa · 2 intentos», «Ver lo que escribió»;
   «↻ Actualizar» lo vuelve a leer). No rellena `resultado_retos`: la nota la sigue poniendo el docente.
   Con `{ entregado: true }` el reto queda entregado (`entregado`, `entregado_en`) aunque no esté superado (para un lab
   que se entregue sin corrección automática; hoy Linux y Python solo mandan `superado`).
5. **Retos terminados**: cuando todos los retos de su defensa están superados o entregados, la cita pasa de `en_curso`
   a `retos_hechos` y la hora queda en `DEF_CITAS.retos_hechos` (ISO; columna nueva al final). Cuenta como en curso: el
   alumno sigue viendo su defensa (con «Has terminado todos tus retos…»), puede seguir comprobando y el docente puntúa
   igual; en «Defensas de hoy» sale «● Retos terminados · falta el oral (HH:MM)». Al cerrar la cita («Terminar y
   guardar», «■ Terminar», «Cerrar las … en curso» o el desplegable de estado) pasa a `hecha`. Volver a empezar una cita
   borra la hora.
   **Pantalla completa, marco y temporizador** (`src/DefensasPantalla.gs`, aula 1.58.0.94; decisiones de Julio,
   22-12-2026): solo en este lab de la defensa con cita en curso, el puente añade `defensaPantallaJs_`:
   - Un velo pide «⛶ Pantalla completa» al abrir (el navegador solo la deja poner con un clic). Cada salida (Escape,
     cambiar de pestaña…) vuelve a poner el velo con «Llevas N salidas. Tu profesor lo ve en su panel» y llama a
     `aulaDefensaPantalla(def_id)`, que suma 1 en `DEF_CITAS.salidas_pantalla` (columna nueva al final; solo con la
     cita en curso y solo la suya) y en la caché del panel. Volver al aula con «← Aula» no cuenta. Si el navegador no
     deja (o no tiene) pantalla completa, sale «Seguir sin pantalla completa»: la defensa nunca se bloquea.
   - Marco verde de 10 px alrededor de la pantalla; con menos de 30 s (`AVISO_FINAL_SEG`), marco y reloj rojos
     parpadeando; a 0, rojo fijo y «⏰ Tiempo terminado». No pasa nada más: el alumno sigue hasta que el docente termina.
   - Temporizador «⏱ Quedan m:ss» arriba en el centro: fin = `DEF_CITAS.empezada` (o el inicio de la cita) + duración
     de la defensa, como el reloj de «Defensas de hoy», con la hora del servidor (`defensaDelLab_().pantalla`).
   - El marco y el reloj no reciben clics (`pointer-events: none`). Prueba 75 y, en Chrome sin interfaz con la página
     real del lab de Linux, `node herramientas/pantalla-defensa-chromium.js` (clic real, salida, vuelta, «← Aula»,
     menos de 30 s y tiempo acabado; deja capturas en la carpeta temporal).
6. El modo `&defensa=1` (sin cita) sigue igual: todos los retos con su gemelo y sin guardar nada (sin pantalla
   completa, marco ni temporizador).
7. **Cuestionario escrito de teoría** (`src/DefensasEscrito.gs`, hoja `DEF_ESCRITO`): con la cita en `retos_hechos`,
   la tarjeta de la defensa del alumno muestra «📝 Cuestionario escrito de teoría» con el aviso «🚫 Sin apuntes» y
   3 preguntas (`ESCRITO_N`) de la lista `escrita` del banco de sus retos (`BancoPreguntas*.gs`): repartidas entre sus
   retos (una de cada uno por vuelta), primero las que menos han salido a sus compañeros de la misma defensa (hasta
   agotar el banco; empates con `mezclaFija_`) y nunca una de sus preguntas orales. Se eligen y se guardan la primera
   vez que el aula pide su defensa con los retos terminados (`DEF_ESCRITO.preguntas`: `reto`, `n` = posición en el
   banco, `pregunta`, `apartado`); el alumno no ve la respuesta de referencia ni los criterios. Responde (borrador en
   `sessionStorage`, sobrevive al repintado de cada 30 s) y envía **una vez** (`aulaEscritoEnviar(def_id, { respuestas,
   salidas })`, con confirmación y solo con la cita en curso): `respuestas` (JSON, 1500 caracteres por respuesta como
   mucho) y `enviado` (ISO); después queda bloqueado. Mientras no lo envía, cada salida de la pestaña (la oculta o la
   ventana pierde el foco; una por salida aunque lleguen los dos eventos) llama a `aulaEscritoSalida(def_id)` y suma 1
   en `DEF_ESCRITO.salidas`; al enviar se guarda la mayor entre la del servidor y la del navegador. `propuesta` y
   `nota_validada` quedan para la corrección (aparte). Prueba 67 de `probar.js` y, en Chrome sin interfaz y contra el
   servidor simulado, `node herramientas/escrito-chromium.js`.
8. **Corregir los escritos fuera del aula** (pestaña «Defensas», tarjeta «📝 Cuestionarios escritos: corrección»):
   - «⬇ Exportar escritos sin corregir» (`exportarEscritosSinCorregir`): JSON con los escritos enviados que aún no
     tienen propuesta ni nota validada, de todas las defensas. Cada uno lleva solo un **código** `ESC-XXXXXX` (se da la
     primera vez y se guarda en `DEF_ESCRITO.codigo`) y sus preguntas con `n`, lab, reto, pregunta, `respuesta_alumno`,
     `respuesta_referencia`, `criterios` y `apartado`. **Sin** seudónimo, nombre, correo, grupo, defensa ni salidas.
     Trae `instrucciones`, `escala` y una `plantilla_correccion` vacía.
   - «⬆ Importar correcciones» (archivo `.json` o JSON pegado; `importarCorreccionesEscrito(texto)`):
     `{ "correcciones": [{ "codigo": "ESC-…", "preguntas": [{ "n": 1, "puntos": 0-10, "motivo": "…" }],
     "nota_propuesta": 0-10 }] }` (también la lista sola o el archivo exportado con la plantilla rellena; admite «7,5»).
     Hace falta una entrada por pregunta con puntos y motivo. Guarda en `DEF_ESCRITO.propuesta`
     `{ preguntas: [{ puntos, motivo }], nota, importado }`. Rechaza, cada una con su motivo y sin parar las demás:
     códigos desconocidos o repetidos en el archivo, escritos ya validados (`nota_validada`), número de preguntas
     distinto, puntos o nota fuera de 0-10 y motivos vacíos. Una propuesta anterior sin validar se sustituye. Prueba 68
     y el final de `escrito-chromium.js` (descarga y subida reales en Chrome).
   - **Quién corrige**: una sesión de Claude o una tarea de Dukas al final del día, con el procedimiento de
     [`herramientas/corregir-escritos.md`](../herramientas/corregir-escritos.md): cada criterio de la pregunta pesa lo
     mismo, puntos de medio en medio punto, un motivo de una frase y nota propuesta = media aritmética de las preguntas.
     Antes de importar, `node herramientas/validar-correcciones.js <exportado> <correcciones>`. Prueba 69 (3 escritos
     inventados en `herramientas/ejemplo-escritos/`).
9. **Validar la nota del escrito** (pestaña «Defensas de hoy», cuadro «📝 Escritos por validar», al final; aula
   1.52.0.87): `escritosPorValidar()` da los escritos enviados de todas las defensas, los pendientes del más antiguo al
   más reciente y los ya validados aparte (plegados en «✅ Ya validados»). De cada uno, el nombre y el seudónimo, la
   defensa, la hora de envío, las **salidas de la pestaña** (en rojo si hay alguna), cada pregunta con la respuesta del
   alumno («(en blanco)» si no contestó), la **propuesta** importada (puntos y motivo) y la respuesta de referencia
   plegada. La nota se puede editar (viene con la nota propuesta, o vacía si no hay; admite «7,5») y «✓ Validar»
   (`validarEscrito({ def_id, alu_id, nota })`, 0-10, solo escritos enviados) la guarda en `DEF_ESCRITO.nota_validada`;
   en los validados, «💾 Cambiar la nota». **Solo cuenta la nota validada**: `notaEscritoValidada_(fila)` devuelve
   esa nota o `null`, nunca la propuesta. Un escrito validado ya no se exporta ni admite propuestas. En las defensas
   «confirma», el escrito confirma la nota o la deja en la mitad (ver «Nota por criterio», abajo). Prueba 70 y el final de `escrito-chromium.js` (validar con el teclado y cambiar la nota).

## Panel «Defensas de hoy» (defensa en directo)

`src/DefensasHoy.gs`, pestaña «Defensas de hoy» del panel docente.

1. **Cola** (`defensasHoy`): las citas de hoy (hora de Madrid) de todas las defensas, por hora, sin las anuladas, con
   su estado y su nota de la defensa. Botones: «▶ Iniciar» (`estadoCitaDefensa … 'en_curso'`; apunta la hora real en
   `DEF_CITAS.empezada`), «Puntuar» / «Ver o corregir» y «No presentado» (con doble clic; `'ausente'`).
2. **No presentado**: la cita queda `ausente` y su defensa vale 0 (`nota_defensa` 0, validación 0, así que la nota es
   práctica × suelo; comentario «No se presentó.»). Si llega tarde, «▶ Iniciar» y se puntúa como siempre. Una cita
   `hecha` no puede pasar a `ausente`.
3. **Puntuar** (`defensaEnDirecto`): cada reto con lo que va haciendo en el lab y un desplegable de resultado («Según
   el lab»: superado 1, si no 0; o 1, 0,5 y 0 a mano), y cada pregunta con 0 a 5 estrellas y el descriptor de la
   rúbrica (`RUBRICA_ESTRELLAS` en `Defensas.gs`). Comentario y la nota calculada a la vista.
4. **En directo**: con la cita en curso, el panel pide `resultadosDefensaEnDirecto` cada 5 s. Sale de `CacheService`
   (`aulaDefensaResultado` guarda ahí cada «Comprobar»; si la caché caduca, se lee la hoja una vez): consultar no lee
   DEF_ALUMNO. Un reloj cuenta desde «Iniciar» y avisa si se pasa de la duración o de la hora de fin de la cita.
   Las **salidas de la pantalla completa** en el lab de la defensa salen en la cola («⛶ salió N veces») y en la tarjeta
   de puntuar, que se pone al día con el mismo sondeo (`salidas_pantalla`, de la caché; aula 1.58.0.94).
5. **Terminar** (`terminarDefensa`): exige un resultado por reto y estrellas en todas las preguntas, guarda y deja la
   cita `hecha` (el alumno deja de ver su defensa). Con la cita `hecha` se puede corregir.
6. **Solo con la cita iniciada**: `terminarDefensa` y `guardarDefensaAlumno` rechazan una cita reservada, anulada o
   ausente (o un alumno sin cita).
7. **Cola del oral** (aula 1.59.0.95; cuadro «🎤 Cola del oral», debajo de la lista de citas). No todos pasan por el
   oral: solo los marcados con «🔎 Dudo» y los que elija el docente al azar por franja (2 por defecto) entre los que
   terminan sus retos.
   - **Cuántos al azar** (decisión de Julio, 22-12-2026): el docente lo elige por defensa con «🎲 Al azar por franja:
     − n +» encima de la cola (`cambiarOralPorFranja(defId, n)`, de 0 a 30, columna nueva `DEFENSAS.oral_por_franja`;
     vacía = 2; guardar la defensa desde su editor no la toca). Se aplica al momento en cada franja sin tocar a quien
     ya hizo el oral: al subir entran los que esperan el oral y no habían salido, por su número al azar fijo (el menor
     primero; si no hay bastantes, las plazas se sortean entre los que vayan llegando); al bajar salen de la cola los
     sorteados que aún esperan (el mayor número primero). El sorteo no mira las marcas «Dudo»: si sale un marcado, ese
     oral vale para las dos cosas.
   - **Sorteo estable** (`decidirSorteoOral_`, `sortearOral_`): se decide una sola vez, al llegar cada alumno a
     «retos terminados» (en la primera llamada a `defensasHoy` después), y se guarda en la columna nueva
     `DEF_CITAS.oral` («sorteo» o «no»): ni recargar ni que lleguen otros lo cambia. Muestreo secuencial (Knuth,
     algoritmo S): por orden de llegada, cada uno entra con probabilidad k / n (k = plazas que quedan en su franja,
     n = alumnos de la franja aún sin decidir que pueden llegar, él incluido; no cuentan anuladas, ausentes ni cerradas
     sin terminar los retos). Si llegan todos, salen exactamente los elegidos (2 por defecto) y cada uno con la misma
     probabilidad; con alguno sin llegar puede quedar una plaza guardada para él. El número al azar es fijo (`mezclaFija_` de defensa + franja +
     alumno). La franja es la de `DEFENSAS.franjas` en la que cae la hora de la cita (`franjaDeCita_`).
   - **Dudosos** (`indiciosDuda_`, umbrales en `UMBRALES_DUDA`): el aula propone «🔎 Dudo» a quien terminó sus retos en
     menos de 1 minuto por reto (desde «Iniciar» hasta «retos terminados») o en ≤ 0,4 × la mediana por reto de al menos
     3 compañeros de la defensa, y a quien salió de la pestaña en el escrito (`DEF_ESCRITO.salidas`). El docente pone o
     quita la marca con el botón «🔎 Dudo» de cada cita (`marcarDudaDefensa(defId, aluId, true|false|null)`, columna
     nueva `DEF_CITAS.dudo`: «sí», «no» o vacío = lo propuesto). Los indicios solo proponen: no restan nota ni los ve el
     alumno.
   - **Orden**: por hora de llegada (`DEF_CITAS.retos_hechos`); los marcados que aún no han terminado, al final.
     `defensasHoy().cola` da la lista y cada cita trae `franja`, `llegada`, `sorteo`, `dudo`, `indicios`, `propuesto`,
     `dudoso` y `en_cola`.
   - **Ficha compacta** (`fichaOral` en `Interfaz.html`): el primero que espera tiene abierta su ficha con 2 preguntas
     (la primera de cada reto) con 0-5 estrellas y la guía para puntuar plegada (guía de la pregunta y solución de
     referencia del reto); los retos cuentan según el lab. «■ Terminar y guardar» llama a `terminarDefensa` (si la
     propuesta tenía más de 2 preguntas, se guardan solo las 2 hechas) y la ficha pasa al siguiente. La ficha se queda
     con el que se está examinando aunque entre otro delante; «🎤 Ahora» cambia a otro y «Ficha completa» abre debajo
     la tarjeta de siempre. Prueba 75 y `node herramientas/oral-chromium.js` (la página en Chrome contra el servidor
     simulado).

Nota de la defensa = 10 × (peso_retos × media de los retos + peso_preguntas × media de estrellas / 5), en
`DEF_ALUMNO.nota_defensa`. En las defensas con el cálculo antiguo, la nota final es práctica × (suelo + (1 − suelo) ×
validación), con esa misma validación; en las «confirma», las estrellas solo confirman (ver abajo).

## Nota por criterio y publicación de los resultados

`src/DefensasNotas.gs`, tarjeta «Notas por criterio y publicación» de la pestaña «Defensas».

**Dos cálculos** (aula 1.62.0.98), según `DEFENSAS.calculo` (columna nueva al final; en la configuración de la
defensa, «Nota:»):

- **«confirma»** (lo que sale al crear una defensa nueva): la nota de cada criterio es la **práctica** de sus retos
  (abajo). El oral (si lo hubo) y el escrito **no suman: solo confirman**.
  - El oral falla si la media de sus estrellas es menor que la mitad (< 2,5 de 5). Sin estrellas, no hubo oral.
  - El escrito falla si su nota validada (`notaEscritoValidada_`) es menor de 5, o si la cita se cerró sin enviarlo.
  - Si falla alguno, la nota es práctica × 0,5, **una sola vez** aunque fallen los dos. «No presentado»: × 0,5.
  - **Provisional** mientras el escrito está enviado y sin validar (y nada ha fallado): `provisional: true` en el
    `detalle` de NOTAS; en «Mis notas» cuenta en la previsible, no en la validada (`notaDefensaProvisional_`).
  - La defensa se cierra con la cita «hecha» aunque no tenga `nota_defensa` (quien no pasa por el oral). Se recalcula al
    cerrar la cita (a mano, «■ Terminar» o «Cerrar las … en curso»), al validar el escrito, al reabrirla (se vacía) y al
    publicar. Los pesos y la fórmula no se usan (se ocultan en la configuración).
- **«antigua»** (vacío: todas las ya creadas): como siempre, lo de abajo. Cambiar el cálculo en la configuración
  rehace las notas guardadas de la defensa (las de quien no tiene la defensa cerrada con ese cálculo quedan vacías).

Prueba 76 (todos los casos) y prueba 33 (defensa antigua, con la columna vacía).

Cálculo antiguo:

- **Cálculo**, para cada criterio de la defensa (los que tiene algún reto de sus labs):
  - práctica = 10 × media aritmética de sus retos ligados de esos labs (1 superado, 1 − coste con la pista 2, 0 sin
    hacer; cada reto pesa lo mismo);
  - factor de la defensa = suelo + (1 − suelo) × nota_defensa / 10 (suelo de la fórmula de la defensa; «No
    presentado» = defensa 0, así que el factor es el suelo);
  - nota = práctica × factor, con un decimal.
  Un criterio al que se le han quitado a mano todos los retos de esos labs sale «sin retos» y no da nota.
- **Dónde**: hoja NOTAS, una fila por alumno, defensa (`def_id`) y criterio; `calculada` «sí», `enviada_classroom` y
  `enviada_seneca` «no» (aquí no se envía nada) y `detalle` con práctica, retos, defensa, suelo y factor.
- **Cuándo**: al terminar o corregir una defensa (`terminarDefensa`, `guardarDefensaAlumno` con la cita hecha), al
  marcar «No presentado» y al publicar (recalcula todo el grupo con los datos del momento).
- **Publicar** (`publicarResultadosDefensa(defId, grupoId, publicar)`): por defensa y grupo, con doble clic; guarda
  la fecha en `DEFENSAS.resultados_publicados`. «Retirar» lo oculta de nuevo.
- **Alumnado** (`aulaResultadosDefensa`, también `alumnoDatos().resultados_defensa`): hasta que se publica para su
  grupo no recibe nada. Después, si su defensa está cerrada (hecha con nota o no presentado), ve la tarjeta «📊
  Resultado de tu defensa»: 1) su práctica en cada criterio, 2) el factor de la defensa con la cuenta, 3) la nota de
  cada criterio (práctica × factor) y el comentario del profesor.
- **Detalle de un alumno** (aula 1.54.0.89, `src/DefensasDetalle.gs`): en la tabla, «🔎 Detalle» bajo cada nombre despliega
  `detalleDefensaAlumno(defId, aluId)` (solo docente, solo lectura, sirve para cualquier defensa pasada): la cita, la nota de
  la defensa con las medias que la forman (retos × peso, estrellas × peso), práctica, factor, nota y comentario; cada reto
  (versión gemelo/original, rol, motivo, la puntuación puesta 1/0,5/0 y lo que hizo en el lab: superado, intentos, hora y
  «Ver lo que escribió»); cada pregunta con sus estrellas y el descriptor de la rúbrica; el cuestionario escrito
  (respuestas, propuesta y nota validada) y la nota por criterio guardada.

## Añadir un gemelo

Añade una entrada a `GEMELOS` del lab con la misma clave que el reto (índice en Linux, id en Python): título, texto,
datos (`preparar` en Linux; `pr` en Python), comprobación (`comprobar` / `pr[].ok`) y `sol` (la solución que usa la
autoprueba). En Linux el gemelo no hereda el `preparar` del original. Después pulsa «🧪 Probar los gemelos», añádelo
a la tabla de arriba y pon su título en `GEMELOS_DEFENSA` (`src/DefensasPropuesta.gs`).
