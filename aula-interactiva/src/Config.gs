/**
 * Config.gs — Constantes del Aula interactiva.
 *
 * Una sola webapp (una sola URL). El docente (la cuenta que despliega) ve el panel:
 * grupos, SdA, sesiones y aperturas. El alumnado ve solo lo abierto en su grupo.
 * Los recursos (terminal Linux, Python, von Neumann, binario) se sirven dentro de la
 * misma webapp con ?r=<recurso>.
 */
var NOMBRE_APP = 'Aula interactiva';
var DOMINIO = 'g.educaand.es';
var ZONA = 'Europe/Madrid';
var CARPETA_DRIVE = '1iXZYHahZd7banR57wTarpnU_kbVPWMMD';
var CARPETA_GENERADOR = 'Generador de SdA - datos (no borrar)';
/** Curso «Taller» de Classroom (todo se prueba aquí antes de publicarlo a los grupos). */
var ID_TALLER = '551655425723';
var PROPIEDAD_LIBRO = 'ID_LIBRO';
var MAX_LOCAL = 45000;
/** Lo que resta en un reto de Python haberlo superado con la pista 2 (vale 0,75 en vez de 1). */
var PENALIZACION_PISTA = 0.25;

/**
 * Recursos que la webapp sabe servir. archivo: HTML copiado por desplegar.js.
 * prefijo: claves de localStorage del recurso (se guardan en el servidor para seguir en otro dispositivo).
 * tipo de servidor: 'hechos' (lista de retos 0…n-1) o 'python' (retos por id + código).
 */
var CATALOGO = {
  linux: { titulo: 'Terminal Linux', archivo: 'R_linux', prefijo: 'linux-terminal-', servidor: 'hechos', retos: 16 },
  vonneumann: { titulo: 'Máquina de von Neumann', archivo: 'R_vonneumann', prefijo: 'von-neumann-', servidor: 'hechos', retos: 10 },
  binario: { titulo: 'Binario y ASCII', archivo: 'R_binario', prefijo: 'binario-ascii-', servidor: '', retos: 0 },
  python: { titulo: 'Python básico', archivo: 'R_python', prefijo: 'python-basico-', servidor: 'python',
    retos: 16, ids: ['hola', 'saludo', 'doble', 'rect', 'par', 'mayor', 'nota', 'cine',
      'contar', 'tabla', 'suma', 'despegue', 'media', 'vocales', 'triangulo', 'fizz'] }
};

/** Qué funciones del recurso llama la página y a qué acción del servidor van. */
var METODOS_RECURSO = {
  aulaEstado: 'estado', aulaGuardar: 'guardar',
  estadoPython: 'estadoPython', guardarAlumnoPython: 'alumnoPython', guardarRetoPython: 'retoPython', usarPistaPython: 'pistaPython'
};
