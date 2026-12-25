# Mapa del proyecto
Qué hay y dónde. Lo ponen al día las tareas que añaden, cambian o quitan algo de esta lista, en el mismo commit.

El repositorio tiene cuatro partes: la **web del GT** (páginas estáticas en GitHub Pages, raíz y `comun/`), la **app del GT** (`app/`, Apps Script), el **Aula interactiva** (`aula-interactiva/`, Apps Script, con sus propias reglas en `aula-interactiva/CLAUDE.md` y `LEEME.md`) y los **Labs** (`recursos/<lab>/`, páginas que el aula sirve dentro de su webapp), más dos versiones sueltas antiguas de los Labs con cuenta educaand (`linux-tic/`, `von-neumann-tic/`).

## Pantallas

### Web del GT (GitHub Pages, se incrusta en el Google Site; ver README)
- Inicio — portada del GT: el curso en cuatro fases y lista de sesiones — `index.html`
- Apunta al cielo — proyectos del profesorado publicados (lee la app PUBLICO) y botón para añadir el suyo — `cielo/index.html`
- Recursos — recursos del grupo publicados (lee la app PUBLICO) — `recursos/index.html`
- Participantes — tarjetas de participantes, «Sites del grupo» e «Invitadas» (lee la app PUBLICO) — `participantes/index.html`
- Sesión 1 — presentación de la sesión 1 (agenda del profe con Gemini, site personal, Apunta al cielo); lleva el acta en `<script id="datos-acta">` — `sesion01/index.html`
- Guía rápida — manual de la web del GT paso a paso — `manual/index.html`
- Marcadores para Séneca — cómo crear marcadores con la «Radiografía» y Gemini — `marcadores/index.html`, `marcadores/radiografia.js`, `marcadores/instrucciones-gem.txt`
- Séneca de práctica — imitación de una pantalla de evaluación de Séneca con alumnado inventado para probar marcadores — `marcadores/practica/index.html`, `marcadores/practica/cuerpo.html`
- Claustro TDE y STEAM 4.0 — presentación «Plan de Actuación Digital 2026-27» — `claustro/index.html`
- Común: estilo, botón claro/oscuro, lectura de la app (`GT.datos`, `GT.app`) e ideas «¡Necesito inspiración!» — `comun/gt.css`, `comun/gt.js`, `comun/ideas.js`, `comun/api.js`

### App del GT (`app/src/Interfaz.html`, despliegue APP, cuentas del centro)
- `?v=cielo` — añadir o editar mi proyecto de Apunta al cielo — `app/src/Interfaz.html`, `app/src/Panel.gs`
- `?v=recursos` — proponer un recurso (espera aprobación) — mismos ficheros
- `?v=pedir` — pedir acceso (manda correo al propietario); responde con texto plano — `app/src/Panel.gs`
- `?v=admin` → Personas / Proyectos / Recursos / Participantes / Acta de sesión — administración solo para la cuenta propietaria; «Acta de sesión» carga el acta de cada presentación para pasarla a Séneca — `app/src/Interfaz.html`
- Marcador «Rellenar acta GT» — rellena el acta del GT en Séneca (nunca guarda) — `app/marcador/marcador.js` (se incrusta con `app/herramientas/poner-marcador.js`)

### Aula interactiva — panel del docente (`aula-interactiva/src/Interfaz.html`, `PESTANAS`)
- Grupos — grupos y Taller desde Classroom, sincronizar alumnado, horas de cierre y de informes (`ajustesTareas`) — `Grupos.gs`, `Tareas.gs`
- SdA y sesiones — importar SdA del Generador, sesiones con sus labs («+ Sesión» / «Quitar sesión» por actividad, «Copiar labs a…» otras sesiones de la SdA), el cuadro «Labs» (en qué sesiones se usa cada lab, si están abiertas, «Asignar a sesiones…» en lote, y «Editar» y «Borrar» en los propios), «+ Añadir lab» → «✚ Crear lab nuevo» (enlace, tarea escrita o test, ya asignado a la sesión: `formularioLab`, `LabsPropios.gs`) o «🛠 Pedir un lab a medida» (issue de GitHub; la sesión lo enseña como pedido: `formularioPedido`, `Github.gs`), aviso del impacto y confirmación al quitar un lab usado (grupos, alumnado con progreso, criterios heredados) y la única pantalla «Criterios o saberes de cada reto» — `Generador.gs`, `Sesiones.gs`, `Tareas.gs` (`criteriosFinalesLab_`), `RetosCriterios.gs`
- Abrir sesiones — abrir y cerrar sesiones por grupo — `Sesiones.gs`
- Tareas — crear tarea de Classroom sobre retos de un lab, prórrogas, informe técnico, pedir validación oral, devolver y publicar informes, rehacer PDF — `TareasClassroom.gs`, `TareasCierre.gs`, `Analisis.gs`, `Validacion.gs`, `DevolucionClassroom.gs`, `InformePdf.gs`
- Progreso — avance por lab y sesión (con los retos propuestos evaluables que le cuentan a cada uno), resultados por pregunta de cada test propio, con el botón para que el grupo vea cuáles tiene bien (`LabsPropios.gs`, `resultadosTest`, `autorizarAciertosTest`), «Notas por criterio (para Séneca)» y «🎓 Notas por competencias» con Publicar/Retirar — `Sesiones.gs` (`progresoGrupo`), `NotasCriterio.gs`
- Avisos — avisos del alumnado («Avisar al profesor») con estados y respuestas — `Avisos.gs`
- Capturas y reflexiones — entregas por grupo y tipo (capturas de von Neumann y binario, reflexión Talent Land, tareas escritas de los labs propios), miniaturas y visor, poner nota — `Entregas.gs`, `Reflexion.gs`, `LabsPropios.gs`
- Defensas de hoy — cola de citas de hoy, iniciar, «No presentado», marca «🔎 Dudo», «🎤 Cola del oral» (dudosos + los que elija el docente al azar por franja, 2 por defecto, por orden de llegada, ficha compacta), puntuar en directo con estrellas y guía, salidas de la pantalla completa en el lab de la defensa («⛶ salió N veces»), y «📝 Escritos por validar» (respuestas, propuesta, salidas, nota y «✓ Validar») — `DefensasHoy.gs`, `DefensasGuia.gs`, `DefensasEscrito.gs`
- Defensas — crear y editar defensas, fórmulas, propuestas, citas (calendario, de oficio, proyectar), «Notas por criterio y publicación» (con «🔎 Detalle» de cada alumno: retos, lo que hizo en el lab, preguntas con estrellas y escrito) y «📝 Cuestionarios escritos: corrección» (exportar anónimos e importar propuestas) — `Defensas.gs`, `DefensasPropuesta.gs`, `DefensasCitas.gs`, `DefensasNotas.gs`, `DefensasDetalle.gs`, `DefensasEscrito.gs`, `Validacion.gs`
- Pistas — coste de la pista 2 por lab — `Pistas.gs`
- Labs — abrir cualquier lab como «Docente (prueba)» o «Sin guardar» (modo defensa libre); «🧪 Alumnado beta tester»: quién prueba cada función en pruebas — `Interfaz.html` (`pintarLabs`, `tarjetaBeta`), `Recursos.gs`, `Beta.gs` (`betaDatos`, `guardarBeta`)
- Retos propios — revisar los retos de práctica del alumnado y los del docente: ver, probar en el lab (`?probar=`), aprobar para grupos y una sesión del lab (y si es evaluable: cuenta en la nota de esa sesión), cambiar y retirar; debajo, «🧩 Crear un reto con IA» (Python y Linux: prompt, pegar el JSON, comprobar y guardar) — `Interfaz.html` (`pintarRetosPropios`, `formularioAprobarReto`, `tarjetaCrearReto`), `RetosPropios.gs` (`retosPropiosPanel`, `aprobarRetoPropio`, `retirarRetoPropio`)
- Profesor particular — encender y apagar la IA, preguntas por alumno y semana, tope de gasto, gasto de la semana y del mes, uso por alumno con preguntas extra, y conversaciones con filtro por grupo y lab (los textos, solo al abrirlas); quién lo usa se elige en Labs → «Alumnado beta tester» — `Interfaz.html` (`pintarPanelTutor`), `TutorPanel.gs`
- Ver como alumno — la portada del alumnado vista por el docente (Taller) — `Interfaz.html`
- Proyección de citas en la pizarra (solo seudónimo y hora) — `DefensasCitas.gs` (`proyeccionDefensa`)

### Aula interactiva — portada del alumnado (`Interfaz.html`, datos de `alumnoDatos`)
- Sesiones abiertas de sus grupos con sus labs — `Sesiones.gs`, `Recursos.gs`
- Mis avisos al profesor y botón «Avisar al profesor» (con captura y últimos pasos) — `Avisos.gs`
- Ventanas de versiones nuevas y de aviso resuelto — `Notificaciones.gs`, `Versiones.gs`
- Reservar cita de defensa y «🎓 Defensa» en curso, con el cuestionario escrito de teoría al terminar los retos — `DefensasCitas.gs`, `DefensasEnCurso.gs`, `DefensasEscrito.gs`
- «📊 Resultado de tu defensa» (cuando se publica) — `DefensasNotas.gs`
- «📝 Mis informes de tareas» (informe formativo y PDF) — `InformeAlumno.gs`, `InformePdf.gs`
- «📊 Mis notas por criterio» (una por materia publicada) — `NotasCriterio.gs`
- Subir capturas / reflexión de un lab — `Entregas.gs`, `Reflexion.gs`
- «🎓 Mi profesor particular» (función en pruebas `tutor`): chat con una IA sobre un lab o reto abierto, conversación de la semana, preguntas que quedan, «Mis notas» y «Mis retos» sin IA; cerrada con una defensa en curso — `Interfaz.html` (`tarjetaTutor`), `Tutor.gs` (`aulaTutorDatos`, `aulaTutorPreguntar`, `aulaMisNotasYRetos`)
- «🧩 Crear un reto con IA» (función en pruebas: solo el alumnado beta tester que habilita el docente, `Beta.gs`): prepara el prompt para pedir un reto propio a una IA y lo copia (no llama a ninguna IA); caja para pegar su respuesta con errores en claro y vista previa, «Guardar para practicar» y «📚 Mis retos propios» (ver y borrar) — `Interfaz.html` (`tarjetaCrearReto`, `cajaImportarReto`, `vistaRetoPropio`), `RetosPropios.gs` (`aulaPromptReto`, `aulaComprobarRetoPropio`, `aulaGuardarRetoPropio`, `aulaMisRetosPropios`, `aulaRetoPropio`, `aulaBorrarRetoPropio`)

### Labs (`recursos/`; el aula los copia a `src/R_*.html` al desplegar y los sirve con `?r=<lab>`)
- Terminal Linux (`linux`, 16 retos en 2 sesiones, gemelos para defensa; retos propios: los aprobados en su sesión y los de práctica en «🧩 Mis retos», sin nota) — `recursos/linux-terminal/index.html`
- Máquina de von Neumann (`vonneumann`, 10 retos, capturas) — `recursos/von-neumann/index.html`
- Binario y ASCII (`binario`, 6 niveles de la escalera, capturas por medalla, sin telemetría) — `recursos/binario-ascii/index.html`
- Python básico (`python`, 26 retos en 3 sesiones, Pyodide, gemelos; retos propios: los aprobados en su sesión (los evaluables, en su nota) y los de práctica en «🧩 Mis retos», sin nota) — `recursos/python-basico/index.html` (+ `GUION.md`)
- Reflexión Talent Land 2026 (`talentland`, sin retos, reflexión escrita) — `recursos/talent-land/index.html`
- Labs propios del docente (`?r=LP-…`): página única para enlace (instrucciones, abrir la web y «Hecho»), tarea escrita (preguntas, mínimo de palabras, borrador y envío) y test (opción única, varias correctas y verdadero/falso, con intentos; lo corrige el servidor) — `src/LabPropio.html`, `LabsPropios.gs` (`fichaLabPropio_`, `accionLabPropio_`)
- Puente del aula dentro de cada lab (`window.__aulaTareas`, `__aulaTel`, `__aulaDefensa`, aviso de tareas) — `Recursos.gs`, `TareasBloqueo.gs` (`tareasJs_`), `Telemetria.gs` (`telemetriaJs_`)
- Lab de una defensa en curso (`&defensa=<def_id>`): pantalla completa con velo, marco verde (rojo parpadeante con menos de 30 s) y temporizador «Quedan m:ss» — `DefensasPantalla.gs` (`defensaPantallaJs_`)

### Versiones sueltas antiguas de los Labs (Apps Script propio, hoja del profesor)
- Terminal Linux con cuenta educaand — `linux-tic/src/Codigo.gs` (sirve `Terminal.html` copiado por `linux-tic/desplegar.js`)
- Von Neumann con cuenta educaand — `von-neumann-tic/src/Codigo.gs` (sirve `Simulador.html`)

## Datos

### App del GT — libro «Docentes 4.0 (datos)» (`app/src/Hojas.gs`; en pruebas, copias con sufijo `_TEST`)
- PERSONAS — quién puede añadir proyectos y proponer recursos — escribe admin (`Datos.gs`); lee `rolDe_`
- SOLICITUDES — peticiones de acceso y su estado — escribe `?v=pedir` y admin; lee admin
- PROYECTOS — proyectos de Apunta al cielo (peldaño, enlace, visible) — escriben autores y admin; lee PUBLICO (`?que=cielo`)
- RECURSOS — recursos propuestos (pendiente/publicado/oculto) — escriben autores y admin; lee PUBLICO (`?que=recursos`)
- PARTICIPANTES — tarjetas de la página Participantes (con avatar como data URL) — escribe admin; lee PUBLICO
- REGISTRO — registro de acciones — escribe `Datos.gs`
- `app/src/Integrantes.gs` — nombres de los integrantes tal como salen en Séneca — no va a git (README)
- Acta de cada sesión — JSON dentro de `sesionNN/index.html` (`datos-acta`) — lo escribe quien hace la presentación; lo lee Administración › Acta

### Aula interactiva — libro «Aula interactiva (datos)» (`aula-interactiva/src/Hojas.gs`, `ESQUEMA`)
- GRUPOS — grupos de Classroom y Taller, `alumnos_ven_notas` — escribe `Grupos.gs`/`cambiarGrupo`; lee casi todo (en caché 2 min)
- ALUMNADO — seudónimo `A-XXXXX` ↔ correo y nombre (único sitio con datos personales) — escribe `Grupos.gs` (diario); lee identidad, tablas para Séneca
- SDA, ACTIVIDADES, CRITERIOS — SdA importadas del Generador, sus actividades y criterios — escribe `Generador.gs`; leen sesiones, criterios y notas
- SESIONES, APERTURAS — sesiones con sus labs, los labs a medida pedidos para cada una (`pedidos`) y su apertura por grupo — escriben `Sesiones.gs` y, los pedidos, `Github.gs`; lee todo (en caché 2 min)
- PROGRESO — progreso de cada alumno en cada lab (`datos_json`, `local_json`, retos, nota por sesión) — escribe `Recursos.gs` (puente); leen notas, defensas, coste
- INTENTOS — cada intento de un reto — escriben `Recursos.gs` y `Telemetria.gs`; leen `RetosCoste.gs`, `Analisis.gs`
- ENTREGAS — capturas y reflexiones «ya lo hice» con nota del docente — escriben `Entregas.gs`/`Reflexion.gs`; leen Capturas, Progreso, notas
- AVISOS — avisos del alumnado con respuestas y número de issue — escriben `Avisos.gs`, `Github.gs`; lee el panel
- FORMULAS, EVALUACIONES, VALIDACIONES — fórmulas de nota con suelo y validaciones orales antiguas («Validar») — escribe `Validacion.gs` (las fórmulas, desde Defensas); leen `NotasCriterio.gs` y defensas
- NOTAS — nota por alumno y criterio (de defensas `def_id`, de tareas `tarea_id` y acumulado por SdA) — escriben `DefensasNotas.gs`, `NotasCriterio.gs`, `DevolucionClassroom.gs` (`enviada_classroom`); leen informes y paneles
- TAREAS_CLASSROOM — prevista para tareas de Classroom — **sin uso**: solo se crea en `Hojas.gs`
- DEFENSAS, DEF_CITAS, DEF_ALUMNO — defensas (con `oral_por_franja`, cuántos al azar al oral, y `calculo`: «confirma» = nota de los retos que el oral y el escrito confirman o dejan en la mitad, vacío/«antigua» = práctica × factor), citas por alumno (con `salidas_pantalla`: salidas de la pantalla completa en el lab de la defensa; el sorteo del oral `oral` y la marca `dudo`) y propuesta/resultados/estrellas — escriben `Defensas*.gs`; leen los mismos y el aula del alumno
- DEF_ESCRITO — cuestionario escrito de cada alumno y defensa (preguntas, respuestas, salidas, propuesta de corrección importada, nota validada, código anónimo de exportación) — escribe `DefensasEscrito.gs` (la nota validada, desde «Escritos por validar»); leen el aula del alumno, la exportación y la validación
- RETOS_PROPIOS — retos propios de Python y Linux (autor por seudónimo o DOCENTE, rol, lab, id, título, estado práctica/aprobado, evaluable, grupos, sesión, fecha de aprobación, `cuenta_desde` (desde cuándo cuenta en la nota de cada grupo) y el JSON saneado al final; en caché sin el JSON) — escribe `RetosPropios.gs` (`aulaGuardarRetoPropio`, `aulaBorrarRetoPropio`, `aprobarRetoPropio`, `retirarRetoPropio`); leen la pestaña «Retos propios», «Mis retos propios» (práctica: su autor y el docente), los labs de Python y Linux (`retosPropiosLab_`, por `aulaRecurso`) y las notas y criterios, solo en Python (`propiosQueCuentan_`, `evaluablesLab_`, `LAB_PROPIOS_EN_NOTA`)
- LABS_PROPIOS — labs sencillos que crea el docente (id `LP-…`, tipo enlace/escrita/test, título, descripción, fechas, número de preguntas de los test (`retos`), grupos autorizados a ver cuáles tienen bien (`ver_aciertos`) y `config_json` al final; en caché sin `config_json`) — escribe `LabsPropios.gs` (`guardarLabPropio`, `borrarLabPropio`); leen `catalogo_` y `labDe_` (sesiones, listados, criterios)
- RETO_CRITERIOS — excepciones reto → criterio (ligado sí/no) del mapa automático — escribe `RetosCriterios.gs`; lee `criteriosFinalesLab_`
- RETOS_CRITERIOS — criterios marcados a mano por reto (manda sobre lo automático) — escribe `Tareas.gs`; lee `criteriosFinalesLab_`
- TAREAS — tareas de Classroom creadas desde el aula (retos, plazo, estado, devolución) — escriben `TareasClassroom.gs`, `TareasCierre.gs`, `DevolucionClassroom.gs`; leen bloqueo, análisis, informes
- HISTORIAL_ENTREGAS — cambios de cada entrega (solo se añaden filas), nota congelada, prórrogas — escriben `EntregasClassroom.gs`, `TareasBloqueo.gs`, `TareasCierre.gs`; leen bloqueo, notas, informes
- AJUSTES — `hora_cierre`, `hora_informe`, `umbrales_analisis` y los del profesor particular (`tutor_activo`, `tutor_preguntas_semana`, `tutor_tope_semana`, `tutor_modelo`, `tutor_euros_dolar`; los dos últimos, sin pantalla) — escriben `Tareas.gs`, `Analisis.gs`, `TutorPanel.gs`; leen `ajuste_`/`ajustes_`
- TUTOR_MENSAJES — conversaciones del profesor particular (seudónimo, lab, reto, fecha, semana, tokens, coste en euros, grupo del lab, pregunta (con lo pegado) y respuesta; `leer_` no trae los dos textos) — escribe `Tutor.gs`; leen `aulaTutorPreguntar` (lo anterior de la conversación) y la tarjeta del alumno (`aulaTutorDatos`: la suya de la semana) y la pestaña «Profesor particular» del docente (`TutorPanel.gs`)
- TUTOR_CUOTA — preguntas usadas, coste, reservas en marcha y preguntas extra (`extra`) por seudónimo y semana, y una fila `TOTAL` por semana (con las llamadas en marcha de todos) — escriben `Tutor.gs` y, las extra, `TutorPanel.gs`; leen los dos
- TELEMETRIA — cómo trabaja cada alumno cada reto (tiempo, pistas, teclas, pegado) — escribe `Telemetria.gs` (lotes de los labs); leen `Analisis.gs` y el docente
- ANALISIS — indicadores e indicios por alumno, tarea y reto, `oral_pedida` — escriben `Analisis.gs`, `Validacion.gs`; leen informe técnico e informe del alumno (sin indicios)
- INFORMES_PDF — PDF del informe de cada alumno y tarea y si está compartido — escribe `InformePdf.gs`
- Carpeta de Drive «Informes del alumnado (PDF)» — los PDF — escribe `InformePdf.gs`
- Propiedades del script — `ID_LIBRO`, `GITHUB_TOKEN`, `ANTHROPIC_API_KEY` (clave de la API de Claude, la pone Julio), `TUTOR_ULTIMO_FALLO` (último fallo de la API, solo códigos), `GH_ISSUE_<aviso>` y resultados `*_ULTIMA` de cada disparador — escriben los disparadores
- `src/R_material.html` (fuera de git, se genera al desplegar) — teoría y enunciados de Linux, von Neumann, binario y Python en JSON — escribe `desplegar.js` con `herramientas/material-labs.js`; lee `materialLab_` (`Tutor.gs`)
- Datos en código: `CATALOGO` de labs (`Config.gs`), versiones (`Versiones.gs`), currículo generado (`Curriculo.gs`, de `herramientas/generar-curriculo.js`), bancos de preguntas (`BancoPreguntasLinux/Python/VonNeumann.gs`)

### Labs y versiones sueltas
- `localStorage` del navegador — progreso de cada lab (prefijo del `CATALOGO`, p. ej. `linux-terminal-`); dentro del aula, copia en `PROGRESO.local_json`
- Hojas del profesor de las versiones sueltas — correo, nombre, grupo, retos y nota — escriben `linux-tic` y `von-neumann-tic`; la de Python, «Python básico · retos (datos)», es de la versión archivada, cuyo código ya solo está en el historial de git

## Servidor y lógica

### App del GT (`app/`)
- `doGet` — PUBLICO devuelve JSON de lo publicado (`?que=cielo|recursos|participantes|todo`); APP abre la página según rol — `app/src/Panel.gs`
- `appInicio`, `appGuardarProyecto`, `appProponerRecurso` — lo del autor — `app/src/Panel.gs`, `Datos.gs`
- `adminDatos`, `adminAutorizar/Rechazar/QuitarPersona`, `adminGuardar/BorrarProyecto|Recurso|Participante` — administración — `app/src/Panel.gs`, `Datos.gs`
- `instalar` (idempotente) y `ejecutarPruebas` — en el editor — `app/src/Instalar.gs`, `Pruebas.gs`
- Configuración, utilidades y esquema — `app/src/Config.gs`, `Utiles.gs`, `Hojas.gs`
- Herramientas: pruebas locales (`simular-apps-script.js`), interfaz en Chromium (`probar-interfaz.js`), marcador (`poner-marcador.js`), despliegue de los dos despliegues y escritura de `comun/api.js` (`desplegar.js`) — `app/herramientas/`, `app/desplegar.js`

### Aula interactiva (`aula-interactiva/src/`; globales en `FUNCIONES_GLOBALES` de `Panel.gs`)
- `doGet` — entrada única por rol; `?r=<lab>` sirve un lab, `&defensa=` modo defensa; crea los disparadores al abrir el docente — `Panel.gs`
- Identidad, roles, `conBloqueo_`, saneado — `Utiles.gs`; lecturas y guardados (`leer_`, `buscarFila(s)_`, `guardarFilas_`, caché) — `Hojas.gs`
- Grupos y alumnado de Classroom (`cursosClassroom`, `anadirGrupo`, `sincronizarAlumnado`, `cambiarGrupo`) — `Grupos.gs`
- SdA del Generador (`listarSdA`, `importarSdA`) — `Generador.gs`
- Sesiones y aperturas (`guardarSesion`, `anadirSesion`, `quitarSesion`, `copiarLabsSesion` y el guardado en lote `guardarLabsSesiones_`, impacto de cambiar labs `impactoLabsSesiones`/`impactoLabs_` (solo lee), vista por lab `labsSesiones`/`resumenLabs_` y `asignarLabSesiones`, `abrirSesion`, `cerrarSesion`, `progresoGrupo`, `labsDelGrupo`) — `Sesiones.gs`
- Puente de los labs (`aulaRecurso`, `aulaGuardarLocal`, `aulaTareasLab`, `alumnoDatos`) — `Recursos.gs`
- Catálogo completo (labs del código + propios: `catalogo_`, `labDe_`) y labs propios del docente (`labPropio`, `guardarLabPropio`, que al crear puede dejarlo ya en una sesión, `borrarLabPropio`, validador por tipo `validarConfigLab_`) y lo que hace el alumnado en ellos (`hechoLab`, `guardarEscrita`, `guardarTest`, por `aulaRecurso`); corrección de los test y sus resultados (`resultadosTest`); cada pregunta es un reto en criterios y notas (`labsConRetos_`, `RetosCriterios.gs`) — `LabsPropios.gs`
- Pistas y valor de cada reto (`pistasDatos`, `guardarCostesPistas`, `valorRetoDatos_`) — `Pistas.gs`
- Avisos (`aulaEnviarAviso`, `aulaMisAvisos`, `avisosLista`, `cambiarAviso`, `responderAviso`) — `Avisos.gs`
- Avisos ↔ issues de GitHub para Dukas (`sincronizarAvisos`) — `Github.gs` (convenciones en `aula-interactiva/DUKAS.md`)
- Pedir un lab a medida (`pedirLabAMedida`, `quitarPedidoLab`, solo docente): issue con la etiqueta `lab a medida` y pedido anotado en su sesión — `Github.gs`
- Notificaciones y versiones (`aulaNotificaciones`, `aulaVersiones`) — `Notificaciones.gs`, `Versiones.gs`
- Capturas y reflexiones (`aulaEnviarEntrega`, `entregasLista`, `entregaCaptura`, `completarEntrega`, `reabrirEntrega`) — `Entregas.gs`, `Reflexion.gs`
- Criterios de cada reto: automático + excepciones (`retosCriteriosDatos`, `guardarRetoCriterio`, `practicaCriterio`) — `RetosCriterios.gs`; a mano y fuente única `criteriosFinalesLab_` (`retosCriteriosTareas`, `guardarRetosCriteriosTareas`; también los retos propios evaluables, clave `python:RP-…`) — `Tareas.gs`
- Puntos fuertes y débiles por reto (`puntosFuertesDebiles`, `puntosFuertesDebilesGrupo`) — `RetosCoste.gs`
- Retos propios de Python y Linux: formato JSON declarativo `aula-reto-1` y su validador con saneado (`validarRetoPropio_`), el prompt fijo para pedir un reto a una IA (`aulaPromptReto`, `promptRetoPropio_`, ejemplos en `EJEMPLOS_RETO_PROPIO`) e importar la respuesta pegada y guardarla en RETOS_PROPIOS (`limpiarRespuestaIA_`, `errorEnClaroRP_`, `aulaComprobarRetoPropio`, `aulaGuardarRetoPropio`, `aulaMisRetosPropios`, `aulaRetoPropio`, `aulaBorrarRetoPropio`, visibilidad `retoPropioVisible_`), revisarlos y aprobarlos (`retosPropiosPanel`, `aprobarRetoPropio`, `retirarRetoPropio`) y qué evaluables cuentan en la nota de cada alumno (`propiosQueCuentan_`: no a quien ya había terminado la sesión o entregado su tarea) — `RetosPropios.gs` (formato en `aula-interactiva/docs/RETOS-PROPIOS.md`)
- Defensas: configuración y puntuación (`defensasDatos`, `guardarDefensa`, `defensaDetalle`, `guardarCitaDefensa`, `sortearRetosDefensa`, `guardarDefensaAlumno`) — `Defensas.gs`
- Propuesta de retos y preguntas (`proponerRetosDefensa`, `proponerRetosDefensaTodos`, `guardarPropuestaDefensa`) — `DefensasPropuesta.gs`
- Citas (`citasDefensa`, `moverCitaDefensa`, `estadoCitaDefensa`, `asignarCitasDeOficio`, `proyeccionDefensa`, `aulaDefensas`, `aulaReservarCita`, `aulaAnularCita`) — `DefensasCitas.gs`
- Defensa en curso (`aulaDefensaEnCurso`, `aulaDefensaResultado`, `iniciarCitasASuHora`, `cerrarDefensasEnCurso`) — `DefensasEnCurso.gs`
- Pantalla completa y temporizador del lab de la defensa (`aulaDefensaPantalla` cuenta cada salida, `defensaPantallaJs_`) — `DefensasPantalla.gs`
- Cuestionario escrito (`aulaEscritoSalida`, `aulaEscritoEnviar`) y su corrección fuera del aula (`exportarEscritosSinCorregir`, `importarCorreccionesEscrito`) y validación de la nota (`escritosPorValidar`, `validarEscrito`; solo cuenta `notaEscritoValidada_`) — `DefensasEscrito.gs`
- Defensas de hoy (`defensasHoy`, `defensaEnDirecto`, `resultadosDefensaEnDirecto`, `terminarDefensa`) y cola del oral (`decidirSorteoOral_`, `indiciosDuda_`, `marcarDudaDefensa`, `cambiarOralPorFranja`) — `DefensasHoy.gs`; guía de respuestas — `DefensasGuia.gs`
- Nota por criterio de la defensa y publicación (`resultadosDefensa`, `publicarResultadosDefensa`, `aulaResultadosDefensa`) — `DefensasNotas.gs`; detalle de un alumno (`detalleDefensaAlumno`, solo lectura) — `DefensasDetalle.gs`
- Fórmulas y validación oral (`guardarFormula`, `pedirValidacionOral`) — `Validacion.gs`
- Notas por criterio, competencia y final (`tablaNotasGrupo`, `notasCompetenciasGrupo`, `notasCriteriosAlumno_`, `notaFinalAlumno_`, `recalcularNotasTareas_`) — `NotasCriterio.gs` (explicación en `docs/NOTAS.md`)
- Tareas con plazo y ajustes (`ajustesTareas`, `guardarAjustesTareas`, `plazoPorDefecto_`) — `Tareas.gs`
- Crear tareas de Classroom (`tareasPanel`, `crearTareaClassroom`) — `TareasClassroom.gs`
- Retos bloqueados por tarea entregada — `TareasBloqueo.gs`; cierre por plazo y prórrogas (`prorrogaTarea`) — `TareasCierre.gs`
- Telemetría (`aulaTelemetria`, `telemetriaAlumno`) — `Telemetria.gs`
- Profesor particular: cuota semanal por persona, tope de gasto y conversaciones (`conPreguntaTutor_` envuelve la llamada a la IA; `cuotaTutor_`) y llamada a la API de Claude con su coste en euros (`preguntarClaudeTutor_`, `claudeTutor_`), teoría y enunciados de un lab o reto para la IA, sin soluciones (`materialLab_`), y, sin IA ni cuota, los retos de quien entra y sus notas si están publicadas, por materia (global `aulaMisNotasYRetos`; reutiliza los cálculos de `NotasCriterio.gs` y `Pistas.gs`), y la pregunta del alumno con las reglas del profesor (global `aulaTutorPreguntar`: instrucciones, conversación, lo que pega, bloqueo con una defensa en curso y, si pregunta por sus notas, esa consulta sin IA), y lo que pide la tarjeta al abrirse (global `aulaTutorDatos`), función en pruebas `tutor` — `Tutor.gs`
- Profesor particular, panel docente (`tutorPanel`, `guardarAjustesTutor`, `guardarExtraTutor`, `tutorConversaciones`, `tutorConversacion`; gasto del mes `gastoMesTutor_`) — `TutorPanel.gs`
- Indicadores e informe técnico (`analisisTarea`, `umbralesAnalisis`, `guardarUmbralesAnalisis`) — `Analisis.gs`
- Informe formativo del alumno (`aulaInformesTareas`, `publicarInformesTarea`) — `InformeAlumno.gs`; PDF (`pdfsInformesTarea`) — `InformePdf.gs`
- Devolución en Classroom sin nota y anuncio — `DevolucionClassroom.gs`
- Disparadores: `actualizarAlumnadoDiario` (diario, 7 h, `Grupos.gs`), `sincronizarAvisos` (cada hora, `Github.gs`), `sincronizarEntregas` (cada 15 min, `EntregasClassroom.gs`), `cerrarTareasVencidas` (cada hora, `TareasCierre.gs`), `devolverInformesPendientes` (cada hora, `DevolucionClassroom.gs`); se crean solos al abrir el docente la URL
- Herramientas: pruebas locales que simulan Apps Script (`herramientas/probar.js`), telemetría en Chromium (`telemetria-chromium.js`, `telemetria-python-chromium.js`), labs propios y recorrido completo de sesiones y labs, docente y alumno, en Chromium (`labs-propios-chromium.js`), retos propios y su recorrido completo, de pedirlos a que cuenten en la nota (`crear-reto-chromium.js`, `retos-propios-chromium.js`), profesor particular, tarjeta del alumno (`tutor-chromium.js`) y pestaña del docente (`tutor-panel-chromium.js`), currículo (`generar-curriculo.js`), material de los labs para el profesor particular (`material-labs.js`), despliegue a la misma URL (`desplegar.js`) — `aula-interactiva/`
- Corrección de los cuestionarios escritos fuera del aula por una sesión de Claude o Dukas: procedimiento y validador del JSON de importación (ejemplo con 3 escritos inventados en `ejemplo-escritos/`) — `aula-interactiva/herramientas/corregir-escritos.md`, `validar-correcciones.js`
- Prueba aparte de la API de Classroom en el Taller (no se despliega con el aula) — `aula-interactiva/pruebas-classroom/`
- Documentación: reglas y detalle de cada pieza (`LEEME.md`), avisos y decisiones (`DUKAS.md`), historia (`docs/HISTORIA.md`), defensas (`docs/DEFENSAS.md`), Classroom y telemetría (`docs/CLASSROOM.md`), notas (`docs/NOTAS.md`)

### Raíz
- QR de un recurso hacia su página del site — `herramientas/qr.py`
- Diario del proyecto — `docs/DIARIO.md`
- Comprobación temporal de captura de un informe — `.chk-informe/` (su propio comentario dice «no se commitea», pero está en git)

## Cosas que se parecen
- RETO_CRITERIOS y RETOS_CRITERIOS: hojas distintas; la primera guarda excepciones del mapa automático (sí/no), la segunda la lista marcada a mano. Desde aula 1.25.0.42 hay **una sola pantalla** («SdA y sesiones» → criterios de cada reto) y una sola función que decide (`criteriosFinalesLab_`); `retosCriteriosDatos`/`guardarRetoCriterio` siguen en el servidor sin pantalla. Hubo dos pantallas duplicadas: no volver a crear otra.
- «Validar» (FORMULAS/EVALUACIONES/VALIDACIONES) y Defensas: hacían lo mismo; la pestaña «Validar» se quitó (1.26.0.43). Las validaciones guardadas siguen contando y las fórmulas se gestionan en «Defensas».
- `pedirValidacionOral` (Tareas → informe técnico, columna `ANALISIS.oral_pedida`) y las defensas: los dos llevan al oral; `peticionesValidacionOral_()` (`Validacion.gs`) daría la cola del oral, pero hoy no la llama ningún otro fichero: lo pedido no llega todavía a las defensas.
- `sortearRetosDefensa` (azar, `Defensas.gs`) y `proponerRetosDefensa` (fuertes y débiles, `DefensasPropuesta.gs`): dos formas de elegir los retos de una defensa; la propuesta es la que usa la interfaz actual; el sorteo sigue como global, sin llamada desde `Interfaz.html`.
- TAREAS_CLASSROOM y TAREAS: TAREAS_CLASSROOM es la hoja prevista al principio y **no se usa**; las tareas reales van en TAREAS.
- ENTREGAS y HISTORIAL_ENTREGAS: ENTREGAS = capturas/reflexiones subidas en el aula con nota del docente; HISTORIAL_ENTREGAS = estado de las entregas de Classroom (entregar, anular, cierre, prórroga).
- INTENTOS, TELEMETRIA y ANALISIS: INTENTOS = cada intento suelto; TELEMETRIA = lo acumulado por alumno y reto; ANALISIS = indicadores e indicios calculados al entregar.
- Informe técnico (docente, con indicios y pegados, `Analisis.gs`), informe formativo (alumno, sin indicios, `InformeAlumno.gs`) y PDF (misma plantilla que el formativo, `InformePdf.gs`).
- Notas por criterio: «Notas por criterio (para Séneca)» (`tablaNotasGrupo`), «Notas por competencias» del panel (`notasCompetenciasGrupo`) y «Mis notas por criterio» del alumno usan el mismo cálculo (`NotasCriterio.gs`); además NOTAS guarda las de defensas y tareas. La columna `NOTAS.enviada_seneca` no la pone a «sí» nada: a Séneca se pasa copiando la tabla.
- `PROGRESO.nota` (texto por sesión del lab) y las notas por criterio: la primera es la nota provisional del lab; la que cuenta para la evaluación es la de los criterios.
- LABS_PROPIOS (`LabsPropios.gs`) y RETOS_PROPIOS (`RetosPropios.gs`): los primeros son labs enteros que crea el docente y se asignan a sesiones; los segundos, retos sueltos de Python o Linux que se hacen dentro de esos labs.
- «Recursos» en la app del GT (hoja RECURSOS: recursos que comparte el profesorado) y «recursos» en el aula (`Recursos.gs`, `rec_id`: los Labs). Mismo nombre, cosas distintas.
- Labs del aula (`recursos/<lab>/`) y versiones sueltas (`linux-tic/`, `von-neumann-tic/`; la de Python se archivó el 2026-12-24): las sueltas son anteriores al aula y guardan en su propia hoja; según el diario el alumnado entra siempre por el aula. No está claro en el repositorio si las sueltas siguen desplegadas.
- Avisos del aula (hoja AVISOS) e issues de GitHub con etiqueta `aviso`: la misma cosa sincronizada en los dos sentidos cada hora (`Github.gs`). Las issues `lab a medida` son otra cosa: encargos del docente, sin sincronización.
- Pruebas locales: `app/herramientas/simular-apps-script.js` y `aula-interactiva/herramientas/probar.js` simulan Apps Script cada una para su app; no se comparten.
- Despliegue: `app/desplegar.js`, `aula-interactiva/desplegar.js`, `linux-tic/desplegar.js`, `von-neumann-tic/desplegar.js`, uno por proyecto de Apps Script.
- Marcadores de Séneca: «Rellenar acta GT» (`app/marcador/marcador.js`, rellena el acta) y «Radiografía» (`marcadores/radiografia.js`, describe una pantalla para que Gemini escriba marcadores nuevos).
- Acta: el JSON va en cada presentación (`sesionNN/index.html`); Administración › Acta lo lee y el marcador lo pasa a Séneca.
- Dudas: `LEEME.md` dice que los bancos de preguntas «aún no los usa ninguna pantalla», pero `DefensasPropuesta.gs` (preguntas de la defensa) e `InformeAlumno.gs` (apartado de teoría de las recomendaciones) los usan; y la cabecera de `Tareas.gs` dice «sin interfaz todavía», aunque ya la tiene. `comun/iconos/conserjeria-vega.png` no lo cita ningún fichero.
