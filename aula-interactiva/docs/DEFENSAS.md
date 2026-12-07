# Defensas: retos gemelos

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

### Python básico (16 de 16) — `recursos/python-basico/apps-script/Index.html` (y su copia `index.html`), objeto `GEMELOS`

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

### Sin gemelo (por ahora)

- **Von Neumann** y **binario**: fuera de esta tarea; en la defensa usan sus retos originales.

## Añadir un gemelo

Añade una entrada a `GEMELOS` del lab con la misma clave que el reto (índice en Linux, id en Python): título, texto,
datos (`preparar` en Linux; `pr` en Python), comprobación (`comprobar` / `pr[].ok`) y `sol` (la solución que usa la
autoprueba). En Linux el gemelo no hereda el `preparar` del original. Después pulsa «🧪 Probar los gemelos» y añádelo
a la tabla de arriba.
