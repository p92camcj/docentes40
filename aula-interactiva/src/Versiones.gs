/**
 * Versiones.gs — Versión de cada laboratorio (Lab) y del aula, con su historial de cambios.
 *
 * Formato X.Y.Z.C: mayor (cambio grande), menor (algo nuevo), corrección (arreglo) y compilación
 * (cuenta todas las versiones publicadas de ese recurso; nunca vuelve atrás).
 * Si una versión arregla avisos del alumnado, sus ids van en «avisos»: al publicarla, esos avisos
 * pasan solos a «Resuelto» y el alumno recibe la respuesta con la versión en que quedó arreglado.
 * La versión nueva va siempre al final de su lista.
 */
var VERSIONES = {
  aula: { titulo: 'Aula interactiva', historial: [
    { v: '1.0.0.1', fecha: '2026-11-30', cambios: 'Primera versión: grupos de Classroom, SdA, sesiones abiertas por grupo y los recursos en la misma URL.' },
    { v: '1.1.0.2', fecha: '2026-11-30', cambios: 'Se prepara sola al abrirla, con aviso de «Trabajando…».' },
    { v: '1.1.1.3', fecha: '2026-11-30', cambios: 'Dentro del Google Site, los recursos se abren en otra pestaña y siempre con la cuenta educaand.' },
    { v: '1.2.0.4', fecha: '2026-11-30', cambios: 'El alumnado de cada grupo se actualiza solo cada mañana.' },
    { v: '1.3.0.5', fecha: '2026-11-30', cambios: 'Botón «Avisar al profesor» con captura y últimos pasos.' },
    { v: '1.4.0.6', fecha: '2026-11-30', cambios: 'Capturas de los retos ya hechos (von Neumann y binario).' },
    { v: '1.5.0.7', fecha: '2026-11-30', cambios: 'Validación oral con fórmulas a elegir.' },
    { v: '1.5.1.8', fecha: '2026-11-30', cambios: 'Quien está en varios grupos ve las sesiones de todos.' },
    { v: '1.6.0.9', fecha: '2026-12-01', cambios: 'Avisos con respuestas y seguimiento, estados con colores y versión de cada recurso.' },
    { v: '1.6.1.10', fecha: '2026-12-01', cambios: 'Al enviar un aviso, ventana de «Estamos enviando tu mensaje al profesor».' },
    { v: '1.7.0.11', fecha: '2026-12-01', cambios: 'Ventana al alumno cuando se resuelve su aviso, anuncio a todos en las versiones grandes (mayor o cada 5 menores), historial de cambios pulsando la versión y las herramientas pasan a llamarse «Lab».' },
    { v: '1.8.0.12', fecha: '2026-12-01', cambios: 'Los avisos se siguen también en GitHub (sin nombres) y se actualizan solos cada hora; mensajes al alumno más cercanos, que agradecen el aviso y dicen la versión.' },
    { v: '1.8.1.13', fecha: '2026-12-01', cambios: 'Los avisos que se copian a GitHub se leen mejor: ya no se tapan palabras corrientes como «del» o «los».' },
    { v: '1.8.2.14', fecha: '2026-12-01', cambios: 'Las respuestas que escribe el asistente del profesor llegan firmadas como «Asistente IA del profesor (Claude)».' },
    { v: '1.9.0.15', fecha: '2026-12-04', cambios: 'Pestaña «Pistas» del panel: coste de la pista 2 para todos los laboratorios, para un lab o para retos concretos.' },
    { v: '1.10.0.16', fecha: '2026-12-07', cambios: 'Los labs se pueden abrir en modo defensa (con «&defensa=1»): salen los retos gemelos y no se guarda nada.' },
    { v: '1.11.0.17', fecha: '2026-12-07', cambios: 'Pestaña «Defensas» del panel: crear y editar defensas (grupos, retos, días y franjas con pausas, pesos y fórmula), propuesta de retos y preguntas de cada alumno y criterios de cada reto.' },
    { v: '1.12.0.18', fecha: '2026-12-07', cambios: 'Citas de la defensa oral: cada alumno elige su hora en el aula (y puede cambiarla o anularla); el profesor ve el calendario, mueve citas, pone de oficio a quien no ha elegido y proyecta la lista con seudónimo y hora.' },
    { v: '1.13.0.19', fecha: '2026-12-08', cambios: 'Apartado «Defensa»: cuando el profesor empieza tu cita ves tus retos y tus preguntas, y abres los labs con solo tus retos; lo que hagas ahí no cambia tu progreso.' },
    { v: '1.14.0.20', fecha: '2026-12-08', cambios: 'El profesor puntúa tu defensa en directo: ve cómo te van los retos y valora cada respuesta de 0 a 5 estrellas.' },
    { v: '1.15.0.21', fecha: '2026-12-08', cambios: 'Cuando tu profesor lo publica, ves el resultado de tu defensa: tu práctica en cada criterio, el factor de la defensa, la nota de cada criterio y su comentario.' },
    { v: '1.15.1.22', fecha: '2026-12-08', cambios: 'Defensas orales repasadas de principio a fin (reservar la cita, defender los retos, puntuar y ver el resultado). En el Taller, el profesor abre los labs de su defensa de prueba en otra pestaña.' },
    { v: '1.15.2.23', fecha: '2026-12-09', cambios: 'Guardar es más rápido y ya no salta el error de «tiempo de espera del bloqueo» al guardar las defensas: cada guardado retiene el aula mucho menos tiempo y, si aun así está muy ocupada, sale un aviso claro para volver a pulsar.' },
    { v: '1.16.0.24', fecha: '2026-12-09', cambios: 'Defensas con varios alumnos a la vez: el profesor elige cuántos defienden en cada hueco, y las reservas, las citas de oficio y el calendario lo tienen en cuenta.' },
    { v: '1.16.1.25', fecha: '2026-12-09', cambios: 'Las defensas no se ven fuera de clase: botón «Cerrar las en curso» en «Defensas de hoy», una cita olvidada en curso se cierra sola una hora después de su fin y el modo defensa libre de los labs queda solo para el profesor.' },
    { v: '1.17.0.26', fecha: '2026-12-09', cambios: 'Al puntuar una defensa, el profesor ve la solución de referencia de cada reto y, debajo de cada pregunta, lo que el alumno debería contestar.' },
    { v: '1.17.1.27', fecha: '2026-12-09', cambios: 'Al cambiar las franjas de una defensa, las citas ya reservadas pasan solas a las horas nuevas (y quien no cabe queda sin cita para elegir otra).' },
    { v: '1.17.2.28', fecha: '2026-12-10', cambios: 'Una defensa que empieza con retraso sigue viéndose: el cierre automático cuenta desde que el profesor la inicia.' },
    { v: '1.18.0.29', fecha: '2026-12-10', cambios: 'Botón «Iniciar todas a su hora» en «Defensas de hoy»: cada defensa empieza sola a su hora. El alumno la ve durante el tiempo de la cita (más el margen) desde que empieza, también si el profesor la inicia antes.' },
    { v: '1.19.0.30', fecha: '2026-12-10', cambios: 'Nuevo lab «Reflexión Talent Land 2026»: el profesor lee las reflexiones en «Capturas», con indicios de IA para revisar, y pone la nota.' },
    { v: '1.20.0.31', fecha: '2026-12-10', cambios: 'Todos los cuadros del panel del profesor se pueden plegar y desplegar (▾/▸), y el navegador recuerda cuáles quedaron plegados.' },
    { v: '1.20.1.32', fecha: '2026-12-11', cambios: 'Preparado, todavía sin usarse en pantalla, un banco de preguntas de Linux (orales y escritas, con sus respuestas) para las defensas.' },
    { v: '1.20.2.33', fecha: '2026-12-11', cambios: 'El aula se prepara para las tareas con fecha de entrega (aún no se ve nada nuevo).' },
    { v: '1.20.3.34', fecha: '2026-12-11', cambios: 'Preparado, todavía sin usarse en pantalla, un banco de preguntas de Python (orales y escritas, con sus respuestas) para las defensas.' },
    { v: '1.21.0.35', fecha: '2026-12-11', cambios: 'El profesor puede elegir qué criterios o saberes evalúa cada reto de los laboratorios.' },
    { v: '1.21.1.36', fecha: '2026-12-11', cambios: 'Preparado, todavía sin usarse en pantalla, un banco de preguntas de von Neumann (orales y escritas, con sus respuestas) para las defensas.' },
    { v: '1.22.0.37', fecha: '2026-12-11', cambios: 'El profesor crea desde el aula las tareas de Classroom de un lab: elige los retos, ve los criterios que evalúan y pone la fecha de entrega.' },
    { v: '1.22.1.38', fecha: '2026-12-12', cambios: 'Preparado, todavía sin verse en pantalla, el cálculo de la nota de cada criterio de un alumno con todo lo que la forma (laboratorios, capturas, validaciones y defensas).' },
    { v: '1.23.0.39', fecha: '2026-12-12', cambios: 'Defensas más ágiles: por defecto, 2 preguntas orales (una por reto) sacadas del banco, distintas entre compañeros que defienden el mismo reto.' },
    { v: '1.23.1.40', fecha: '2026-12-12', cambios: 'El aula anota sola cuándo entregas, anulas o vuelves a entregar una tarea de Classroom (aún no se ve en pantalla).' },
    { v: '1.24.0.41', fecha: '2026-12-12', cambios: 'Al entregar una tarea de Classroom, sus retos quedan entregados con la nota de ese momento; si anulas la entrega antes del plazo, puedes seguir con ellos.' },
    { v: '1.25.0.42', fecha: '2026-12-12', cambios: 'Profesorado: una sola pantalla para los criterios de cada reto (en «SdA y sesiones»), que sale ya marcada con los de las sesiones que usan el lab y se puede cambiar a mano.' },
    { v: '1.26.0.43', fecha: '2026-12-12', cambios: 'Profesorado: en «Progreso», la tabla de notas por criterio del grupo para pasar a Séneca (Apellidos, Nombre × criterios, con dos decimales, lista para copiar). Se quita la pestaña «Validar», que hacía lo mismo que las defensas; las fórmulas pasan a «Defensas».' },
    { v: '1.27.0.44', fecha: '2026-12-12', cambios: 'Las tareas de Classroom se cierran solas al acabar el plazo: quien no ha entregado queda con lo que tenía hecho y sus retos pasan a modo práctica. El profesorado puede dar prórrogas a un alumno desde «Tareas».' },
    { v: '1.28.0.45', fecha: '2026-12-12', cambios: 'Los labs con retos anotan cómo trabajas cada reto (tiempo, intentos, pistas, teoría, teclas y lo que pegas) para que tu profesor vea cómo te ha ido. Lo avisan el lab y el aula; el texto que pegues solo lo ve tu profesor.' },
    { v: '1.28.1.46', fecha: '2026-12-12', cambios: 'Las teclas y lo que pegas solo se anotan cuando escribes en un editor o casilla del lab (no al pasar las diapositivas de la teoría).' },
    { v: '1.29.0.47', fecha: '2026-12-12', cambios: 'Al entregar o cerrarse una tarea se calcula tu nota en cada criterio (en la tarea y en toda la situación de aprendizaje): cada reto pesa lo mismo y los que no hiciste cuentan 0.' },
    { v: '1.30.0.48', fecha: '2026-12-12', cambios: 'Al entregar una tarea, tu profesor ve cómo la has trabajado (tiempo, intentos, pistas, teoría y lo pegado). No cambia tu nota: como mucho, te puede pedir que expliques un reto en el oral.' },
    { v: '1.31.0.49', fecha: '2026-12-12', cambios: 'Tu profesor tiene un informe de cada tarea entregada para preparar el oral. No cambia tu nota.' },
    { v: '1.32.0.50', fecha: '2026-12-12', cambios: 'Cuando tu profesor revisa una tarea, ves en el aula tu informe: notas por criterio explicadas, lo que has hecho bien, qué te recomienda y tu evolución.' },
    { v: '1.33.0.51', fecha: '2026-12-12', cambios: 'Tu informe de cada tarea revisada también está en PDF: solo puedes abrirlo tú, con tu cuenta.' },
    { v: '1.34.0.52', fecha: '2026-12-12', cambios: 'Cuando tu profesor revisa una tarea, Classroom te la devuelve y te avisa con un anuncio: tu informe está en el aula.' },
    { v: '1.34.1.53', fecha: '2026-12-12', cambios: 'Las tareas nuevas de Classroom ya no tienen puntos: tu nota es la de los criterios, en el aula.' },
    { v: '1.34.2.54', fecha: '2026-12-12', cambios: 'Preparado, todavía sin verse en pantalla, el cálculo de la nota de cada competencia y de la nota final a partir de las notas de los criterios.' },
    { v: '1.35.0.55', fecha: '2026-12-12', cambios: 'Tu profesor ve tus notas por competencias y criterios, separadas por materia, y puede publicarlas para tu grupo; pronto las verás en tu portada del aula.' },
    { v: '1.36.0.56', fecha: '2026-12-12', cambios: 'Nueva tarjeta «📊 Mis notas por criterio» en tu portada (cuando tu profesor las publica): tu nota final, cada competencia y, al abrirla, tus criterios con de dónde sale cada nota y la cuenta de la media, separadas por materia.' },
    { v: '1.36.1.57', fecha: '2026-12-13', cambios: 'Profesorado: en «Capturas y reflexiones», «Marcar completado» guarda sin recargar la pestaña y salta a la siguiente pendiente.' },
    { v: '1.36.2.58', fecha: '2026-12-13', cambios: 'Las notas por criterio y por competencias de cada grupo ya no mezclan materias: en un grupo de TIC solo salen criterios de TIC (y en Creación Digital, los suyos), aunque los dos usen el mismo lab.' },
    { v: '1.36.3.59', fecha: '2026-12-13', cambios: 'Una actividad común a varias materias (como Talent Land) ya no mete criterios de la otra materia en las notas de un grupo.' },
    { v: '1.37.0.60', fecha: '2026-12-13', cambios: 'El lab de Python pasa a 24 retos: sesión 3 con while, break y continue, listas, diccionarios y tablas, con sus gemelos, preguntas de defensa y medallas nuevas.' },
    { v: '1.37.1.61', fecha: '2026-12-14', cambios: 'La ventana de novedades no vuelve a salir una y otra vez cuando el aula va muy cargada: lo visto se recuerda al momento y se guarda en cuanto se puede.' },
    { v: '1.37.2.62', fecha: '2026-12-14', cambios: '«Generar propuestas» de las defensas termina aunque la clase esté trabajando: lee los datos una vez para todo el alumnado y guarda todo de una vez.' },
    { v: '1.37.3.63', fecha: '2026-12-14', cambios: 'El aula va más ligera con toda la clase a la vez: cada hoja se lee una sola vez por acción, los grupos y las sesiones abiertas se recuerdan unos segundos y al guardar ya no se relee la hoja entera, así que la espera para guardar es mucho más corta.' },
    { v: '1.38.0.64', fecha: '2026-12-14', cambios: 'La nota de los labs va por sesiones: cada sesión de un lab tiene su propia nota con sus retos, y empezar una sesión nueva no cambia la de las anteriores. En tus notas por criterio, cada sesión del lab cuenta una vez, en cuanto tu grupo la empieza. Desde ahora, cada sesión nueva trae 10 retos.' },
    { v: '1.38.1.65', fecha: '2026-12-14', cambios: 'El panel de avance calcula la nota de cada lab por sesiones al abrirlo, con los retos ya guardados, sin esperar a que el alumno vuelva a entrar.' },
    { v: '1.38.1.66', fecha: '2026-12-14', cambios: 'Los avisos ya no se duplican en GitHub cuando el aula está muy ocupada al sincronizarlos.' },
    { v: '1.39.0.67', fecha: '2026-12-14', cambios: 'Nueva pestaña «Labs» para el profesor: lista todos los laboratorios y se abren en cualquier momento, sin sesión abierta ni «Ver como alumno». Lo que hagas queda como «Docente (prueba)» y no toca notas ni telemetría del alumnado; «Sin guardar» abre el lab en modo defensa, sin escribir nada.' },
    { v: '1.40.0.68', fecha: '2026-12-14', cambios: 'El lab de binario y ASCII ya admite tareas de Classroom: sus retos son los 6 niveles de la escalera. Con capturas, la nota sale de la medalla y en cada criterio cuenta la mejor entre capturas y retos del lab.' },
    { v: '1.40.1.69', fecha: '2026-12-14', cambios: 'La nota de binario por capturas (medalla) sale en «Progreso».' },
    { v: '1.40.2.70', fecha: '2026-12-14', cambios: 'En las tareas de binario, la nota por capturas cuenta: cada nivel de la tarea vale lo mejor entre lo hecho en el lab y la medalla, en la nota de la tarea, sus criterios y el informe.' },
    { v: '1.41.0.69', fecha: '2026-12-14', cambios: '«Generar propuestas» de las defensas solo las hace a quien ya terminó los retos de las sesiones empezadas, para valorar cuáles le salieron mejor y peor; a los demás se les hace al empezar su defensa. El aviso dice cuántas se generaron y cuántas quedan pendientes.' },
    { v: '1.41.1.70', fecha: '2026-12-14', cambios: '«Generar propuestas» se puede pulsar otra vez: con la defensa aún sin empezar, rehace la propuesta con lo que lleva hecho cada alumno o se la quita si aún no ha terminado sus retos. Las revisadas a mano se conservan.' },
    { v: '1.42.0.71', fecha: '2026-12-14', cambios: '«Capturas y reflexiones» del panel, ordenado: por grupo de Classroom (plegable, con sus pendientes) y, dentro, por tipo de tarea según su origen (capturas de von Neumann, de binario, reflexión de Talent Land). Se puede elegir un grupo y ver solo lo pendiente.' },
    { v: '1.43.0.72', fecha: '2026-12-14', cambios: 'En «Capturas y reflexiones», cada captura se ve en miniatura y, al pulsarla, se abre en grande en una ventana superpuesta dentro del panel (con anterior/siguiente, flechas del teclado y Esc), sin abrir otra pestaña.' },
    { v: '1.44.0.73', fecha: '2026-12-14', cambios: 'En «Capturas y reflexiones» también se pliega cada tipo de tarea dentro del grupo. Los labs con capturas o reflexión salen solos del catálogo: un lab nuevo de ese tipo aparece en el panel (y con su aviso para el alumnado) sin tocar más código.' },
    { v: '1.44.1.74', fecha: '2026-12-14', cambios: 'Al devolver una tarea, quien no la entregó en Classroom ya no sale como error («Precondition check failed»): Classroom no deja devolverla y el alumno ve su informe en el aula y el anuncio.' },
    { v: '1.44.2.75', fecha: '2026-12-14', cambios: 'Los PDF de los informes se generan aunque la carpeta herede un permiso de una cuenta que ya abre los datos del aula (otra cuenta del docente).' },
    { v: '1.44.3.76', fecha: '2026-12-14', cambios: 'El PDF del informe se genera también cuando el alumno ya puede abrirlo por la carpeta (cuenta de prueba del docente).' },
    { v: '1.44.4.77', fecha: '2026-12-14', cambios: 'En binario, la caja de subir capturas pregunta por la medalla más alta y la mejor racha.' },
    { v: '1.45.0.78', fecha: '2026-12-14', cambios: 'En Progreso, el profesor ordena las tablas pulsando cualquier cabecera (apellidos, nombre, notas de cada lab, competencias o criterios) y debajo del título de cada lab salen los criterios que evalúa.', avisos: [] },
    { v: '1.45.1.79', fecha: '2026-12-14', cambios: 'En Progreso, cada grupo solo ve los labs de sus sesiones y tareas (ya no se mezclan Python y TIC) y todos los labs, también las reflexiones, muestran sus criterios.', avisos: [] },
    { v: '1.46.0.80', fecha: '2026-12-18', cambios: 'En la defensa, cuando terminas todos tus retos te avisa de que solo te queda contestar las preguntas a tu profesor.' },
    { v: '1.46.1.81', fecha: '2026-12-18', cambios: 'Defensas: ya no hay tope de 10 alumnos a la vez; toda la clase puede defender en el mismo hueco.' },
    { v: '1.47.0.82', fecha: '2026-12-18', cambios: 'Panel del profesor: los labs de cada sesión se ven como fichas, se añaden con «+ Añadir lab» y se quitan con ✕, y todo se guarda solo.' },
    { v: '1.48.0.83', fecha: '2026-12-18', cambios: 'En la defensa, al terminar tus retos te sale un cuestionario escrito de teoría de 3 preguntas cortas, sin apuntes, que envías una sola vez.' },
    { v: '1.49.0.84', fecha: '2026-12-18', cambios: 'Panel del profesor: los cuestionarios escritos de las defensas se exportan sin nombres para corregirlos y se importan las propuestas de corrección.' },
    { v: '1.50.0.85', fecha: '2026-12-18', cambios: 'Panel del profesor: «+ Sesión» añade una sesión al final de una actividad y «Quitar sesión» quita la última añadida si nunca se ha abierto; volver a importar la SdA ya no las pierde.' },
    { v: '1.51.0.86', fecha: '2026-12-19', cambios: 'Panel del profesor: «Copiar labs a…» en cada sesión pone sus labs en la siguiente, en todas las de la actividad o en las que se elijan de la SdA, de una vez y avisando si alguna ya está abierta.' },
    { v: '1.52.0.87', fecha: '2026-12-19', cambios: 'Panel del profesor: en «Defensas de hoy», «Escritos por validar» enseña cada cuestionario escrito con sus respuestas, la propuesta de corrección y las salidas de la pestaña; el profesor valida la nota y solo cuenta la validada.' },
    { v: '1.53.0.88', fecha: '2026-12-19', cambios: 'Nuevo «🧩 Crear un reto con IA»: eliges Python o Linux, escribes qué reto quieres y el aula te prepara el texto exacto para pedírselo a una IA, con un botón para copiarlo.' },
    { v: '1.54.0.89', fecha: '2026-12-21', cambios: 'Panel del profesor: en «Defensas» → «Notas por criterio y publicación», «🔎 Detalle» en cada alumno enseña su defensa entera: notas, cada reto con su puntuación y lo que hizo en el lab, las preguntas con sus estrellas y el cuestionario escrito.' },
    { v: '1.55.0.90', fecha: '2026-12-21', cambios: 'Cada defensa lleva al final, entre paréntesis, los días en que se hace (por ejemplo «Defensa Linux (10 y 11 dic 2026)»), también las ya creadas.' },
    { v: '1.56.0.91', fecha: '2026-12-21', cambios: 'Alumnado beta tester: las funciones nuevas en pruebas, como «🧩 Crear un reto con IA», solo las ve el alumnado que el profesor habilita (pestaña «Labs» del panel).' },
    { v: '1.56.1.92', fecha: '2026-12-21', cambios: 'Defensas de hoy: el cuadro para puntuar una cita ya no desaparece después de «Cargando la defensa de…».' },
    { v: '1.57.0.93', fecha: '2026-12-22', cambios: 'Nuevo icono en la pestaña del navegador: 🦄 en todos los laboratorios y 🌈 en el aula.' },
    { v: '1.58.0.94', fecha: '2026-12-22', cambios: 'Defensas: el laboratorio de tu defensa se usa en pantalla completa, con un marco verde y arriba el tiempo que te queda; con menos de 30 segundos el marco parpadea en rojo. Si sales de la pantalla completa, tu profesor lo ve.' },
    { v: '1.59.0.95', fecha: '2026-12-22', cambios: 'Defensas de hoy: cola del oral con los alumnos marcados por el profesor y los que elija al azar por franja (dos si no cambia el número), por orden de llegada.' },
    { v: '1.60.0.96', fecha: '2026-12-22', cambios: 'SdA y sesiones: nuevo cuadro «Labs» con las sesiones en que se usa cada lab y si están abiertas, y «Asignar a sesiones…» para ponerlo o quitarlo de varias a la vez.' },
    { v: '1.61.0.97', fecha: '2026-12-22', cambios: '«🧩 Crear un reto con IA»: pega lo que te devuelve la IA, el aula te dice qué falla o te enseña cómo queda el reto, y lo guardas en «Mis retos propios» para practicar (solo lo ves tú).' },
    { v: '1.62.0.98', fecha: '2026-12-22', cambios: 'Defensas: tu nota es la de tus retos. El oral y el escrito solo la confirman; si falla alguno, se queda en la mitad. Mientras el escrito no esté validado, la nota es provisional.' },
    { v: '1.63.0.99', fecha: '2026-12-22', cambios: 'SdA y sesiones: antes de quitar un lab que ya se usa, el aula avisa de qué grupos dejan de verlo, cuánto alumnado tiene progreso (no se borra) y qué criterios dejan de heredar sus retos, y pide confirmar; al añadirlo dice los que heredará.' },
    { v: '1.63.1.100', fecha: '2026-12-22', cambios: 'Defensas: queda explicado el recorrido completo (retos, escrito, corrección, oral y nota). No cambia nada en tu pantalla.' },
    { v: '1.63.2.101', fecha: '2026-12-22', cambios: 'Preparado por dentro para que tu profesor pueda añadir labs sencillos (un enlace, una tarea escrita o un test). No cambia nada en tu pantalla.' },
    { v: '1.64.0.102', fecha: '2026-12-22', cambios: 'Labs de tu profesor: en los de enlace abres la página en otra pestaña y marcas «Hecho»; en las tareas escritas contestas a sus preguntas, con borrador guardado, y puedes mejorarlas hasta que las corrija.' },
    { v: '1.65.0.103', fecha: '2026-12-22', cambios: 'Test de tu profesor: contestas a las preguntas y al enviar ves cuántas aciertas. Puedes repetirlo las veces que él ponga y cuenta tu mejor intento. Cuando tu profesor lo autorice, ves cuáles tienes bien y cuáles mal.' },
    { v: '1.66.0.104', fecha: '2026-12-22', cambios: 'Panel del profesor: en «+ Añadir lab», «✚ Crear lab nuevo» crea un enlace, una tarea escrita o un test y lo deja puesto en esa sesión. En el cuadro «Labs» se editan y se borran.' },
    { v: '1.67.0.105', fecha: '2026-12-22', cambios: 'Panel del profesor: en «+ Añadir lab», «🛠 Pedir un lab a medida» encarga un lab nuevo y la sesión lo enseña como pedido hasta que exista.' },
    { v: '1.67.1.106', fecha: '2026-12-22', cambios: 'Repaso completo de las sesiones y sus labs, del panel del profesor a tu portada. No cambia nada en tu pantalla.' },
    { v: '1.68.0.107', fecha: '2026-12-22', cambios: 'Los retos propios de Python se pueden resolver en el lab de Python: los tuyos, para practicar, y los aprobados para tu grupo, en su sesión.' },
    { v: '1.69.0.108', fecha: '2026-12-24', cambios: 'Tu profesor puede revisar los retos que creas, probarlos y aprobarlos: entonces le salen a todo el grupo en la sesión del lab que elija, con «Propuesto por …» y sin tu nombre.' },
    { v: '1.70.0.109', fecha: '2026-12-24', cambios: 'Los retos propuestos que tu profesor marca como evaluables cuentan como un reto más en la nota de su sesión de Python. Si ya habías terminado esa sesión o entregado su tarea, tu nota no cambia: te salen para practicar.' },
    { v: '1.71.0.110', fecha: '2026-12-24', cambios: 'Los retos propios de Linux también se pueden resolver en su lab: los tuyos, para practicar, y los aprobados para tu grupo, en su sesión. De momento no cuentan para la nota.' },
    { v: '1.71.1.111', fecha: '2026-12-24', cambios: 'Repaso de los retos propios de principio a fin: crearlos con una IA, resolverlos, aprobarlos y su nota. No cambia nada en tu pantalla.' },
    { v: '1.71.2.112', fecha: '2026-12-24', cambios: 'El aula se prepara para «Mi profesor particular» (aún no se ve nada nuevo).' },
    { v: '1.71.3.113', fecha: '2026-12-24', cambios: 'Otro paso para «Mi profesor particular»: el aula ya sabe hablar con la IA (sigue apagado y no se ve nada nuevo).' },
    { v: '1.71.4.114', fecha: '2026-12-24', cambios: '«Mi profesor particular» ya puede consultar la teoría y los enunciados de los labs, sin las soluciones (sigue apagado y no se ve nada nuevo).' },
    { v: '1.71.5.115', fecha: '2026-12-24', cambios: '«Mi profesor particular» ya puede consultar tus retos y, si están publicadas, tus notas (aún no se ve nada nuevo).' },
    { v: '1.71.6.116', fecha: '2026-12-24', cambios: '«Mi profesor particular» ya sabe contestar dudas de los labs con las reglas de tu profesor: te guía sin darte la solución (sigue apagado y no se ve nada nuevo).' },
    { v: '1.72.0.117', fecha: '2026-12-24', cambios: 'Nueva tarjeta «Mi profesor particular» en tu portada, solo para quien la prueba: preguntas tus dudas de los labs a una IA, ves lo que has preguntado esta semana y cuántas preguntas te quedan, y consultas tus notas y tus retos sin gastar ninguna.' },
    { v: '1.72.1.118', fecha: '2026-12-31', cambios: 'Panel del profesor más cómodo en el móvil: barra con lo de cada día y «Más», botones más grandes y pantallas que ya no se salen; al importar una SdA se va directo a ella y los labs a medida se piden con los criterios de su actividad.' },
    { v: '1.73.0.119', fecha: '2026-12-31', cambios: 'El lab de Python pasa a 36 retos: sesión 4 con funciones y módulos (random, math y datetime), con sus gemelos, preguntas de defensa y medallas nuevas.' },
    { v: '1.74.0.120', fecha: '2027-01-01', cambios: 'Cada grupo llega solo hasta la sesión del lab que tiene abierta: con la sesión 1 ya no se puede entrar en los retos de la 2, la 3 ni la 4. En «Abrir sesiones» se ve y se cambia hasta qué sesión de Python o de Linux abre cada una.' },
    { v: '1.75.0.121', fecha: '2027-01-01', cambios: 'Si tu profesor cambia en Classroom el plazo de una tarea, el aula lo copia y no la cierra antes de tiempo. En el panel del profesor, estado de la sincronización con Classroom, «Sincronizar ahora» y tareas borradas allí.' }
  ] },
  linux: { historial: [
    { v: '1.0.0.1', fecha: '2026-11-29', cambios: 'Terminal Linux simulada con práctica libre y 16 retos.' },
    { v: '1.1.0.2', fecha: '2026-11-30', cambios: 'Guarda los retos con la cuenta educaand.' },
    { v: '1.1.1.3', fecha: '2026-11-30', cambios: 'La versión pública enlaza a la de la cuenta educaand.' },
    { v: '1.2.0.4', fecha: '2026-11-30', cambios: 'Teoría en modo presentación (39 diapositivas).' },
    { v: '1.3.0.5', fecha: '2026-11-30', cambios: 'La teoría explica todo lo que se usa y «Probar» vuelve a la misma diapositiva.' },
    { v: '1.3.1.6', fecha: '2026-12-02', cambios: 'En la teoría, el botón «Sesión 2» cambia a «Sesión 1» para volver al principio sin retroceder diapositiva a diapositiva.', avisos: ['AV-MX5XYUR7-53FA'] },
    { v: '1.4.0.7', fecha: '2026-12-04', cambios: 'Colores de la terminal a elegir (Matrix, Ubuntu, Ámbar retro y más) y «Práctica» con tilde.', avisos: ['AV-MX5YCXBJ-N5DB', 'AV-MX792LFH-QNWU', 'AV-MX793TR7-HLZG'] },
    { v: '1.5.0.8', fecha: '2026-12-04', cambios: 'Pistas en dos pasos: la 1 no resta y lleva a las diapositivas de la teoría; la 2 ayuda más y resta lo que diga el profesor.' },
    { v: '1.6.0.9', fecha: '2026-12-07', cambios: 'Modo defensa: cada reto tiene un gemelo con otros datos para demostrar ante el profesor que sabes hacerlo.' },
    { v: '1.7.0.10', fecha: '2026-12-08', cambios: 'En tu defensa, el lab solo enseña tus retos y tu profesor ve cuándo los superas.' },
    { v: '1.8.0.11', fecha: '2026-12-12', cambios: 'Aviso de las tareas de Classroom: entregada, sus retos pasan a modo práctica sin nota; con todos hechos, enlace «Entregar en Classroom».' },
    { v: '1.8.1.12', fecha: '2026-12-12', cambios: 'El aviso de las tareas de Classroom va arriba en su sitio y ya no tapa el menú del lab. Dentro del aula ya no sale «Zona del profesor» en «Mi nota».' },
    { v: '1.8.2.13', fecha: '2026-12-12', cambios: 'Fuera de «Mi nota» el código para entregar y la zona del profesor: tus retos ya se guardan solos en tu cuenta.' },
    { v: '1.9.0.14', fecha: '2026-12-12', cambios: 'Dentro del aula, la terminal anota cómo trabajas cada reto (tiempo, intentos, si miras la teoría o la chuleta, lo que escribes y pegas) para que tu profesor vea cómo te ha ido. Completar con Tab funciona igual y no cuenta como pegar.' },
    { v: '1.9.1.15', fecha: '2026-12-12', cambios: '«man orden»: «orden» es un hueco que cambias por el nombre de una orden (man ls, man cd…); ahora el lab te lo explica.', avisos: ['AV-MXKR791L-G8LS'] },
    { v: '1.9.2.16', fecha: '2026-12-14', cambios: '«Mi nota» enseña la nota de cada sesión por separado (cada una sobre 10 con sus 8 retos).' },
    { v: '1.10.0.17', fecha: '2026-12-24', cambios: 'Retos propios: los que crees con «🧩 Crear un reto con IA» salen en «🧩 Mis retos» para practicarlos, y los que apruebe tu profesor para tu grupo, en su sesión con «Propuesto por …». Se resuelven en la terminal igual que los demás y aún no cuentan para la nota.' },
    { v: '1.10.1.18', fecha: '2026-12-24', cambios: 'Arreglado: con muchos retos abiertos, el aula podía dejar de guardar cómo tenías la terminal. Ahora cabe siempre; de los retos superados se guarda que lo están, pero la terminal puede empezar de nuevo.' },
    { v: '1.10.2.19', fecha: '2027-01-01', cambios: 'La sesión 2 (teoría y retos) sale con un candado hasta que tu profesor la abre en tu grupo. Lo que ya tenías superado sigue ahí.' }
  ] },
  vonneumann: { historial: [
    { v: '1.0.0.1', fecha: '2026-11-16', cambios: 'Simulador con vista binaria y codificada, programas propios y retos.' },
    { v: '1.1.0.2', fecha: '2026-11-30', cambios: 'Guarda retos, nota y medalla con la cuenta educaand.' },
    { v: '1.1.1.3', fecha: '2026-11-30', cambios: 'La versión pública enlaza a la de la cuenta educaand.' },
    { v: '1.2.0.4', fecha: '2026-12-04', cambios: 'Pistas en dos pasos: la 1 no resta y lleva al apartado de la teoría; la 2 ayuda más y resta lo que diga el profesor.' },
    { v: '1.3.0.5', fecha: '2026-12-12', cambios: 'Aviso de las tareas de Classroom: entregada, sus retos pasan a modo práctica sin nota; con todos hechos, enlace «Entregar en Classroom».' },
    { v: '1.3.1.6', fecha: '2026-12-12', cambios: 'El aviso de las tareas de Classroom va arriba en su sitio y ya no tapa el menú del lab.' },
    { v: '1.4.0.7', fecha: '2026-12-12', cambios: 'Dentro del aula, el lab anota cómo trabajas cada reto (tiempo, intentos, si miras la teoría, lo que escribes y pegas) para que tu profesor vea cómo te ha ido.' },
    { v: '1.4.1.8', fecha: '2026-12-25', cambios: 'En «Retos» ya no sale el aviso «¿Tienes cuenta @g.educaand.es? Entra aquí»: dentro del aula ya estás con tu cuenta y tus retos se guardan solos.' }
  ] },
  binario: { historial: [
    { v: '1.0.0.1', fecha: '2026-11-12', cambios: 'Primera versión.' },
    { v: '1.1.0.2', fecha: '2026-11-12', cambios: 'De decimal a binario con el método de los cajones.' },
    { v: '1.2.0.3', fecha: '2026-11-12', cambios: 'Retos con 6 niveles por racha, pensados para el móvil.' },
    { v: '1.2.1.4', fecha: '2026-11-12', cambios: 'Cabe entero en la pizarra y tema oscuro.' },
    { v: '1.3.0.5', fecha: '2026-11-13', cambios: 'Modo Escalera con medallas y progreso guardado.' },
    { v: '1.3.1.6', fecha: '2026-11-13', cambios: 'En el móvil los retos caben sin scroll y el siguiente sale solo.' },
    { v: '1.3.2.7', fecha: '2026-11-16', cambios: 'En el iPhone y dentro del Site se ven los botones de abajo.' },
    { v: '1.4.0.8', fecha: '2026-12-14', cambios: 'Dentro del aula, cada nivel completo de la escalera cuenta como un reto y se guarda en tu cuenta (sirve para las tareas de Classroom).' }
  ] },
  python: { historial: [
    { v: '1.0.0.1', fecha: '2026-11-29', cambios: 'Práctica y 16 retos con nota, Python en el navegador.' },
    { v: '1.1.0.2', fecha: '2026-11-30', cambios: 'Guarda los retos con la cuenta educaand.' },
    { v: '1.2.0.3', fecha: '2026-11-30', cambios: 'Teoría en modo presentación.' },
    { v: '1.3.0.4', fecha: '2026-11-30', cambios: 'Cierre automático de paréntesis y comillas, y autocompletar con Tab.' },
    { v: '1.3.1.5', fecha: '2026-11-30', cambios: 'Mensaje de reto superado más claro y reintentos al guardar.' },
    { v: '1.3.2.6', fecha: '2026-11-30', cambios: 'El mensaje de reto superado dice el número de reto.' },
    { v: '1.4.0.7', fecha: '2026-11-30', cambios: 'Números de línea y línea del cursor resaltada.' },
    { v: '1.5.0.8', fecha: '2026-11-30', cambios: 'La teoría explica las f-strings y «Probar» vuelve a la misma diapositiva.' },
    { v: '1.5.1.9', fecha: '2026-11-30', cambios: 'El reto 7 (Calificación) limita la nota a 10.', avisos: ['AV-MX377HJ4-XG4T'] },
    { v: '1.6.0.10', fecha: '2026-12-01', cambios: 'Colores de sintaxis con 8 estilos a elegir.', avisos: ['AV-MX3Q2JTE-BWCH', 'AV-MX4DT4Y7-39M5'] },
    { v: '1.7.0.11', fecha: '2026-12-01', cambios: 'Fondo del editor a elegir y deshacer/rehacer con Ctrl+Z y Ctrl+Y.', avisos: ['AV-MX4EMGJ4-48YV', 'AV-MX4F5GDI-P4M5'] },
    { v: '1.7.1.12', fecha: '2026-12-01', cambios: 'En «¿Quién eres?» el grupo admite nombres largos, como «Creación Digital».', avisos: ['AV-MX4E74MN-JTHC'] },
    { v: '1.8.0.13', fecha: '2026-12-01', cambios: 'Avisa de los errores de escritura junto al número de línea al pasar a otra línea, colorea lo que va entre llaves en las f-strings y el reto 7 admite volver a pedir la nota si no es válida.', avisos: ['AV-MX4EJPFF-H53J', 'AV-MX4VY6NY-URPL', 'AV-MX4VZV3B-EYDS'] },
    { v: '1.8.1.14', fecha: '2026-12-02', cambios: 'El aviso de errores ya no mueve el editor: el número de la línea sale en rojo y el mensaje aparece al pasar el ratón por encima.', avisos: ['AV-MX5Y91ZW-F5RN'] },
    { v: '1.9.0.15', fecha: '2026-12-04', cambios: 'Pistas en dos pasos: la 1 no resta y te lleva a la teoría que debes repasar; la 2 ayuda más pero el reto vale 0,75.' },
    { v: '1.9.1.16', fecha: '2026-12-04', cambios: 'El reto 8 (Entrada de cine) pide escribir «Edad no válida» si la edad es negativa o mayor que 120.', avisos: ['AV-MX5T9435-W8GQ'] },
    { v: '1.9.2.17', fecha: '2026-12-04', cambios: 'El coste de la pista 2 lo decide el profesor (por defecto 0,25).' },
    { v: '1.10.0.18', fecha: '2026-12-07', cambios: 'Modo defensa: cada reto tiene un gemelo con otros datos para demostrar ante el profesor que sabes hacerlo.' },
    { v: '1.11.0.19', fecha: '2026-12-08', cambios: 'En tu defensa, el lab solo enseña tus retos, empiezas desde cero y tu profesor ve cuándo los superas.' },
    { v: '1.12.0.20', fecha: '2026-12-12', cambios: 'Aviso de las tareas de Classroom: entregada, sus retos pasan a modo práctica sin nota; con todos hechos, enlace «Entregar en Classroom».' },
    { v: '1.12.1.21', fecha: '2026-12-12', cambios: 'El aviso de las tareas de Classroom va arriba en su sitio y ya no tapa el menú del lab.' },
    { v: '1.12.2.22', fecha: '2026-12-12', cambios: 'Fuera de «Mi nota» el código y el cuadro para entregar: tus retos ya se guardan solos en tu cuenta.' },
    { v: '1.13.0.23', fecha: '2026-12-12', cambios: 'Dentro del aula, el lab anota cómo trabajas cada reto (tiempo, intentos, si miras la teoría, lo que escribes y pegas en el editor) para que tu profesor vea cómo te ha ido. Deshacer y autocompletar funcionan igual.' },
    { v: '1.14.0.24', fecha: '2026-12-13', cambios: 'Sesión 3: bucle while, break y continue, listas, split y join, diccionarios y listas de listas. 11 diapositivas de teoría, 8 retos nuevos (hasta el cuadrado mágico), sus gemelos para la defensa y dos medallas más.' },
    { v: '1.14.1.25', fecha: '2026-12-13', cambios: 'En Práctica libre, cada apartado de la chuleta se abre y se cierra con un toque (y recuerda cuáles dejaste abiertos), para no tener que bajar tanto.' },
    { v: '1.15.0.26', fecha: '2026-12-14', cambios: 'input() ya no abre una ventana: el dato se escribe en la propia salida, como en una terminal de Python, y se ve lo que el programa responde antes de pedir el siguiente (Intro para enviar, Esc para cancelar).', avisos: ['AV-MXMYWUB6-BY24'] },
    { v: '1.16.0.27', fecha: '2026-12-14', cambios: 'La sesión 3 sube a 10 retos: «Palíndromo» y el nuevo reto final, «Agenda de teléfonos». «Mi nota» enseña la nota de cada sesión por separado y hay una medalla nueva a los 26 retos.' },
    { v: '1.16.1.28', fecha: '2026-12-14', cambios: 'Shift+Tab quita la sangría de la línea (o de las líneas elegidas) y borrar al principio de una línea con sangría quita los 4 espacios de golpe.', avisos: ['AV-MXMZLSE6-J45U'] },
    { v: '1.16.2.29', fecha: '2026-12-15', cambios: 'Mientras escribes código salen debajo las sugerencias que empiezan igual (las de Python y tus variables, aunque empieces en mayúscula): Tab o un clic las completa.', avisos: ['AV-MX5YBXHX-JTYX'] },
    { v: '1.17.0.30', fecha: '2026-12-22', cambios: 'Retos propios: los que crees con «🧩 Crear un reto con IA» salen en «🧩 Mis retos» para practicarlos, y los que apruebe tu profesor para tu grupo, en su sesión con «Propuesto por …». Se resuelven igual que los demás y aún no cuentan para la nota.' },
    { v: '1.17.1.31', fecha: '2026-12-24', cambios: 'Cuando el profesor prueba un reto de práctica de un alumno, el lab dice de quién es. No cambia nada en tu pantalla.' },
    { v: '1.18.0.32', fecha: '2026-12-24', cambios: 'Los retos propuestos dicen si cuentan para la nota. Los que cuentan son un reto más de su sesión (y con la pista 2 valen menos, como los demás); si ya habías terminado la sesión o entregado su tarea, son solo para practicar y tu nota no cambia.' },
    { v: '1.19.0.33', fecha: '2026-12-31', cambios: 'Sesión 4: funciones (def, parámetros y return) y módulos (random, math y datetime). 13 diapositivas de teoría, 10 retos nuevos (hasta un piedra, papel o tijera contra la máquina), sus gemelos para la defensa y dos medallas más. En estos retos, al comprobar, el lab también llama a tu función con otros datos. Los errores de funciones y módulos se explican en español.' },
    { v: '1.19.1.34', fecha: '2027-01-01', cambios: 'Las sesiones que tu profesor aún no ha abierto en tu grupo salen con un candado. Lo que ya tenías superado sigue ahí.' }
  ] },
  talentland: { historial: [
    { v: '1.0.0.1', fecha: '2026-12-10', cambios: 'Primera versión en el aula: reflexión sobre la excursión a Talent Land (TIC o Creación Digital, fueras o no), con borrador guardado y nota del profesor.' },
    { v: '1.0.1.2', fecha: '2026-12-12', cambios: 'Si estás en TIC y en Creación Digital, cada reflexión guarda su propio borrador: al cambiar de materia ya no salen las respuestas de la otra.', avisos: ['AV-MXKJ367D-HTUE'] }
  ] }
};

function tituloRecurso_(rec) {
  if (VERSIONES[rec] && VERSIONES[rec].titulo) return VERSIONES[rec].titulo;
  var cfg = labDe_(rec);
  return cfg ? cfg.titulo : esIdLabPropio_(rec) ? 'Lab borrado' : 'Aula interactiva';
}
/** Versión actual de un recurso ('' o desconocido = el aula). Los labs propios no tienen versiones: ''. */
function versionDe_(rec) {
  if (esIdLabPropio_(rec)) return '';
  var h = (VERSIONES[rec] || VERSIONES.aula).historial;
  return h[h.length - 1].v;
}
/** Historial de versiones del aula y de cada laboratorio: lo puede ver cualquiera con acceso. */
function aulaVersiones() {
  exigirAlumno_();
  return versionesLista_();
}
function versionesLista_() {
  return Object.keys(VERSIONES).map(function (k) {
    var h = VERSIONES[k].historial;
    return { id: k, titulo: tituloRecurso_(k), version: h[h.length - 1].v, historial: h.slice().reverse() };
  });
}

/**
 * Las versiones que dicen arreglar avisos los resuelven y responden al alumno (idempotente).
 * Solo trabaja si el historial ha cambiado desde la última vez.
 */
function aplicarVersiones_() {
  var pares = [];
  Object.keys(VERSIONES).forEach(function (k) {
    VERSIONES[k].historial.forEach(function (x) { (x.avisos || []).forEach(function (id) { pares.push([id, k, x.v]); }); });
  });
  var huella = pares.map(function (p) { return p.join(':'); }).join(',');
  var props = PropertiesService.getScriptProperties();
  if (!pares.length || props.getProperty('VERSIONES_APLICADAS') === huella) return 0;
  var n = 0;
  conBloqueo_(function () {
    var avisos = leer_('AVISOS');
    pares.forEach(function (p) {
      var a = avisos.filter(function (x) { return x.aviso_id === p[0]; })[0];
      if (!a || a.version === p[2]) return;
      guardarFila_('AVISOS', ['aviso_id'], cambioAviso_(a, 'resuelto', p[2], '', 'sistema'));
      n++;
    });
  });
  props.setProperty('VERSIONES_APLICADAS', huella);
  return n;
}
