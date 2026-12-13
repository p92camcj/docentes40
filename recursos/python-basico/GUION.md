# Python básico · Creación Digital — guion de 3 sesiones (1 h cada una)

**Recurso (con cuenta educaand, guarda la nota en tu hoja):** la webapp de Apps Script (enlace en `apps-script/LEEME.md` y en el hilo).
**De reserva, sin registro:** https://p92camcj.github.io/docentes40/recursos/python-basico/
(Python funciona en el navegador; no hay que instalar nada. Sirve en el PC y en el móvil.)
Con la webapp, cada alumno entra con su cuenta @g.educaand.es y sus retos se guardan solos en la hoja «Python básico · retos (datos)» de la carpeta del proyecto (una fila por alumno: retos, nota, sesión 1 y 2, y su código de cada reto). Puede seguir desde cualquier ordenador.

**Teoría para proyectar:** pestaña **📖 Teoría** (32 diapositivas; flechas ← → y «Pantalla completa»). Cada diapositiva explica una instrucción y su código línea a línea; «Probar este código» lo ejecuta en Práctica libre.
- Sesión 1: diapositivas 1-13 (programa, el editor, print, variables, tipos, input, conversión, f-strings, operadores, if, elif/else, and/or, errores).
- Sesión 2: diapositivas 14-21 (bucle, range, anatomía del for, acumuladores, seguir un bucle a mano, for con texto, for + input, for + if).
- Sesión 3: diapositivas 22-32 (while, while para pedir datos, break y continue, listas, recorrer y cambiar listas, slicing, split y join, diccionarios, items(), listas de listas, errores con colecciones).

**Antes de clase (profesor)**
- Abre la página una vez en el PC del aula: la primera carga baja Python (unos 10 MB) y tarda unos segundos.
- Crea en Classroom una tarea «Retos de Python» para que suban la captura o el texto de **Mi nota** al final de la sesión 2.
- Los retos se guardan en el navegador de cada alumno: que usen siempre el mismo ordenador o su perfil de Chrome con la cuenta educaand.

**Nota:** 24 retos (8 por sesión). Nota = retos superados × 10 / 24. Medallas a los 4, 8, 12, 16, 20 y 24 retos.
Cada reto se corrige solo con varias pruebas fijas (datos distintos) y algunos exigen usar `if` o `for`.

---

## Sesión 1 · Entrada, salida y condicionales

| Min | Qué se hace |
|---|---|
| 0-5 | Abrir el enlace, escribir nombre y grupo. Qué es un programa: datos que entran → proceso → datos que salen. |
| 5-15 | **Teoría, diapositivas 1-7.** Explicar `print`, `input`, variables y que `input` siempre da **texto**: `int(...)` y `float(...)`. Provocar el error `"5" + 1` para que vean el mensaje. |
| 15-30 | **Retos 1-4** (Hola mundo, Saludo, Doble, Área). «Probar yo» para ejecutar con sus datos; «Comprobar (nota)» para corregir. |
| 30-38 | **Teoría, diapositivas 8-11.** Los dos puntos, la sangría (4 espacios, tecla Tab), `==` frente a `=`, el resto `%`. |
| 38-57 | **Retos 5-8** (Par o impar, Mayor de dos, Calificación, Cine). Quien termine, ayuda a un compañero o inventa un programa en Práctica libre. |
| 57-60 | Mirar «Mi nota». Cierre: ¿qué error os ha salido más? |

**Preguntas para la clase:** ¿Por qué `int(input())`? ¿En qué orden hay que poner las condiciones de la calificación? ¿Qué pasa con 18 años exactos en el cine?

## Sesión 2 · Bucles for

| Min | Qué se hace |
|---|---|
| 0-5 | Repaso rápido: un alumno resuelve en la pizarra el reto Par o impar. Quien no terminó la sesión 1, sigue esos retos al final. |
| 5-15 | **Teoría, diapositivas 12-15.** `range(1, 11)` no incluye el 11; `range(n, 0, -1)` cuenta hacia atrás. |
| 15-30 | **Retos 9-12** (Cuenta hasta 10, Tabla, Suma hasta n, Cuenta atrás). |
| 30-36 | **Teoría, diapositivas 16-19.** El `print` del resultado va **fuera** del bucle. |
| 36-55 | **Retos 13-16** (Media, Vocales, Triángulo, FizzBuzz). FizzBuzz es el reto final: pista, preguntar primero por el múltiplo de 15. |
| 55-60 | «Mi nota» → captura o «Copiar texto» → entregar en Classroom. |

**Para los rápidos:** cambiar el triángulo para que salga al revés, o la tabla para que pida hasta qué número.

## Sesión 3 · while, listas y diccionarios

| Min | Qué se hace |
|---|---|
| 0-5 | Repaso: ¿cuándo usamos `for`? Pregunta: ¿y si no sabemos cuántas vueltas habrá? |
| 5-15 | **Teoría, diapositivas 22-24.** `while` y el bucle infinito (provocarlo para que vean «El programa tarda demasiado»), pedir un dato hasta que sea válido, `while True` con `break` y `continue`. El `else` del bucle, solo como curiosidad. |
| 15-27 | **Retos 17-19** (Contraseña, Adivina el número, Suma los positivos). Adivina el número se juega por parejas. |
| 27-37 | **Teoría, diapositivas 25-31.** Listas (posición desde 0, `append`, `len`, `max`/`min`/`sum`, slicing), `split` y `join`, diccionarios y `items()`, listas de listas. |
| 37-57 | **Retos 20-24** (Lista de la compra, Mayor menor y media, Frase al revés, Cuenta palabras, Cuadrado mágico). El cuadrado mágico es el reto final: pista, guardar las 8 sumas en una lista. |
| 57-60 | «Mi nota». Cierre: ¿lista o diccionario? ¿Cuándo usarías cada uno? |

**Preguntas para la clase:** ¿Qué pasa si dentro del while no vuelves a pedir el dato? ¿En qué se diferencian break y continue? ¿Por qué `notas[3]` da error si la lista tiene 3 notas?
**Para los rápidos:** en Adivina el número, como mucho 7 intentos; en Cuenta palabras, que «Hola» y «hola» cuenten como la misma.
**Lo que viene después (sesión 4):** funciones, `return`, módulos e `import` (`random`, `math`). Las matrices con `numpy`, `matplotlib` y `fpdf` se dejan para cuando veamos modelos de IA.

---

## Corregir en Classroom
El texto de «Mi nota» trae nombre, grupo, retos, nota y un código (`PY12-XXXXX`). En **Mi nota → Para el profesor** se escribe nombre, grupo y código para comprobar que el número de retos no se ha retocado a mano. Es una comprobación sencilla (disuade, no es infalible).

## Protección de datos
No hay registro ni servidor: nombre, código y progreso solo quedan en el navegador del alumno. No se envía nada a ninguna IA.
