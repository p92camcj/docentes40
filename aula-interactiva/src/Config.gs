/**
 * Config.gs — Constantes del Aula interactiva.
 *
 * Una sola webapp (una sola URL). El docente (la cuenta que despliega) ve el panel:
 * grupos, SdA, sesiones y aperturas. El alumnado ve solo lo abierto en su grupo.
 * Los recursos (terminal Linux, Python, von Neumann, binario) se sirven dentro de la
 * misma webapp con ?r=<recurso>.
 */
var NOMBRE_APP = 'Aula interactiva';
/** Favicon de las pestañas (Apps Script solo admite la URL de un PNG/ICO): emojis de Twemoji en jsDelivr.
 *  Los labs (todos los de `paginaRecurso_`, también los futuros) llevan 🦄 y el panel/portada 🌈. */
var FAVICON_LABS = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/1f984.png';
var FAVICON_PANEL = 'https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/72x72/1f308.png';
var DOMINIO = 'g.educaand.es';
var ZONA = 'Europe/Madrid';
var CARPETA_DRIVE = '1iXZYHahZd7banR57wTarpnU_kbVPWMMD';
var CARPETA_GENERADOR = 'Generador de SdA - datos (no borrar)';
/** Curso «Taller» de Classroom (todo se prueba aquí antes de publicarlo a los grupos). */
var ID_TALLER = '551655425723';
var PROPIEDAD_LIBRO = 'ID_LIBRO';
var MAX_LOCAL = 45000;
/** Coste de la pista 2 si el docente no ha puesto otro (el reto vale 0,75 en vez de 1). Se cambia en la pestaña «Pistas». */
var COSTE_PISTA_INICIAL = 0.25;

/**
 * Recursos que la webapp sabe servir. archivo: HTML copiado por desplegar.js.
 * prefijo: claves de localStorage del recurso (se guardan en el servidor para seguir en otro dispositivo).
 * tipo de servidor: 'hechos' (lista de retos 0…n-1) o 'python' (retos por id + código).
 * telemetria: false si el lab no manda telemetría de sus retos (binario).
 * capturas: true si el alumnado puede subir capturas de lo que ya hizo (Entregas.gs); servidor 'reflexion', si es una reflexión
 * escrita (Reflexion.gs). Con cualquiera de las dos, el lab sale solo en «Capturas y reflexiones» del panel, sin tocar más código.
 * descripcion: frase breve que ve el docente al elegir el lab de una sesión («+ Añadir lab» en «SdA y sesiones»).
 * sesiones: cuántos retos tiene cada sesión del lab, en orden (la nota provisional va por sesión; RetosCriterios.gs).
 * Desde diciembre de 2026, cada sesión nueva tiene 10 retos. Los retos nuevos van siempre al final (las claves «lab:índice»
 * de criterios, costes, tareas y defensas no se mueven).
 * pedido: número (o lista) de la issue «lab a medida» con la que se pidió; con él, la sesión deja de enseñarlo como pedido (Github.gs).
 * Aquí solo están los labs del código; los que crea el docente (LABS_PROPIOS) se unen en catalogo_ y labDe_ (LabsPropios.gs).
 * Las claves, en minúsculas y sin guiones.
 */
var CATALOGO = {
  linux: { titulo: 'Terminal Linux', descripcion: 'Terminal simulada: carpetas, archivos, grep, tuberías y permisos.',archivo: 'R_linux', prefijo: 'linux-terminal-', servidor: 'hechos', retos: 16, sesiones: [8, 8],
    nombres: ['¿Dónde estoy?', 'Mi primera carpeta', 'Escribe un archivo', 'Copia de seguridad', 'Mover y renombrar', 'Limpieza', 'Sin moverte de sitio', 'Estructura de una web',
      'El archivo oculto', 'Principio y final', 'Cuenta líneas', 'Busca con grep', 'Añadir sin borrar', 'Tubería', 'Permisos', 'Caza del tesoro'] },
  vonneumann: { titulo: 'Máquina de von Neumann', descripcion: 'Programa la máquina de von Neumann y mira cómo ejecuta cada instrucción.',archivo: 'R_vonneumann', prefijo: 'von-neumann-', servidor: 'hechos', retos: 10, sesiones: [10], capturas: true,
    nombres: ['Sumar', 'Restar', 'Multiplicar', 'Potencia', 'Tres sumandos', 'Con paréntesis', 'La máscara AND', 'Dos resultados', 'La de la pizarra', 'Suma por diferencia'] },
  /* Binario: cada reto es un nivel completo (A, B y C) de la escalera; el lab los deduce de su mejor racha */
  binario: { titulo: 'Binario y ASCII', descripcion: 'Escalera de niveles con binario, decimal y ASCII; se entrega con capturas.',archivo: 'R_binario', prefijo: 'binario-ascii-', servidor: 'hechos', retos: 6, sesiones: [6], telemetria: false, capturas: true,
    nombres: ['Nivel 1 de la escalera', 'Nivel 2 (Bronce)', 'Nivel 3 (Plata)', 'Nivel 4 (Oro)', 'Nivel 5 (Platino)', 'Nivel 6 (Diamante)'],
    /* Entrega con capturas (Entregas.gs): la nota sale de la medalla de los «retos de pizarra», como en el lab (decisión de Julio) */
    medallas: [{ nota: 0, texto: 'Sin medalla' }, { nota: 5, texto: '🥉 Bronce' }, { nota: 6, texto: '🥈 Plata' }, { nota: 7, texto: '🥇 Oro' },
      { nota: 8, texto: '💠 Platino' }, { nota: 9, texto: '💎 Diamante' }, { nota: 10, texto: '💎 Diamante y 4 aciertos más' }] },
  python: { titulo: 'Python básico', descripcion: 'Programas en Python en el navegador: print, input, condiciones, bucles, listas, funciones y módulos.',archivo: 'R_python', prefijo: 'python-basico-', servidor: 'python',
    retos: 36, sesiones: [8, 8, 10, 10], ids: ['hola', 'saludo', 'doble', 'rect', 'par', 'mayor', 'nota', 'cine',
      'contar', 'tabla', 'suma', 'despegue', 'media', 'vocales', 'triangulo', 'fizz',
      'clave', 'adivina', 'positivos', 'compra', 'maximo', 'reves', 'frecuencia', 'magico', 'palindromo', 'agenda',
      'fsaluda', 'fahrenheit', 'rectangulo', 'segura', 'codifica', 'dados', 'generador', 'distancia', 'vividos', 'ppt'],
    nombres: ['Hola, mundo', 'Saludo personal', 'El doble', 'Área del rectángulo', 'Par o impar', 'El mayor de dos', 'Calificación', 'Entrada de cine',
      'Cuenta hasta 10', 'Tabla de multiplicar', 'Suma hasta n', 'Cuenta atrás', 'Media de notas', 'Cuenta vocales', 'Triángulo de asteriscos', 'Reto final: FizzBuzz',
      'Contraseña', 'Adivina el número', 'Suma los positivos', 'Lista de la compra', 'Mayor, menor y media', 'Frase al revés', 'Cuenta palabras', 'Cuadrado mágico', 'Palíndromo', 'Reto final: agenda de teléfonos',
      'Tu primera función', 'De Celsius a Fahrenheit', 'Dibuja un rectángulo', '¿Es segura la contraseña?', 'Mensaje en clave', 'Tirar dados', 'Generador de contraseñas', 'Distancia entre dos puntos', 'Días vividos', 'Reto final: piedra, papel o tijera'] },
  /* Reflexión escrita: el docente la lee en «Capturas» y pone la nota (Reflexion.gs) */
  talentland: { titulo: 'Reflexión Talent Land 2026', descripcion: 'Reflexión escrita sobre Talent Land, sin retos: la corrige el docente.',archivo: 'R_talentland', prefijo: 'talent-land-', servidor: 'reflexion', retos: 0 }
};

/** Qué funciones del recurso llama la página y a qué acción del servidor van. */
var METODOS_RECURSO = {
  aulaEstado: 'estado', aulaGuardar: 'guardar',
  estadoPython: 'estadoPython', guardarAlumnoPython: 'alumnoPython', guardarRetoPython: 'retoPython', usarPistaPython: 'pista', aulaPista: 'pista',
  retosPropiosPython: 'retosPropios', aulaRetosPropios: 'retosPropios',
  estadoReflexion: 'estadoReflexion', guardarReflexion: 'guardarReflexion',
  /* Labs propios del docente: enlace, tarea escrita y test (accionLabPropio_, LabsPropios.gs) */
  hechoLab: 'hechoLab', guardarEscrita: 'guardarEscrita', guardarTest: 'guardarTest'
};
