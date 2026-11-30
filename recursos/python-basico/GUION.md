# Python básico · Creación Digital — guion de 2 sesiones (1 h cada una)

**Recurso (con cuenta educaand, guarda la nota en tu hoja):** la webapp de Apps Script (enlace en `apps-script/LEEME.md` y en el hilo).
**De reserva, sin registro:** https://p92camcj.github.io/docentes40/recursos/python-basico/
(Python funciona en el navegador; no hay que instalar nada. Sirve en el PC y en el móvil.)
Con la webapp, cada alumno entra con su cuenta @g.educaand.es y sus retos se guardan solos en la hoja «Python básico · retos (datos)» de la carpeta del proyecto (una fila por alumno: retos, nota, sesión 1 y 2, y su código de cada reto). Puede seguir desde cualquier ordenador.

**Antes de clase (profesor)**
- Abre la página una vez en el PC del aula: la primera carga baja Python (unos 10 MB) y tarda unos segundos.
- Crea en Classroom una tarea «Retos de Python» para que suban la captura o el texto de **Mi nota** al final de la sesión 2.
- Los retos se guardan en el navegador de cada alumno: que usen siempre el mismo ordenador o su perfil de Chrome con la cuenta educaand.

**Nota:** 16 retos (8 por sesión). Nota = retos superados × 10 / 16. Medallas a los 4, 8, 12 y 16 retos.
Cada reto se corrige solo con varias pruebas fijas (datos distintos) y algunos exigen usar `if` o `for`.

---

## Sesión 1 · Entrada, salida y condicionales

| Min | Qué se hace |
|---|---|
| 0-5 | Abrir el enlace, escribir nombre y grupo. Qué es un programa: datos que entran → proceso → datos que salen. |
| 5-15 | **Demostración en la pizarra** (Práctica libre → ejemplos «Salida con print» y «Entrada con input»). Explicar `print`, `input`, variables y que `input` siempre da **texto**: `int(...)` y `float(...)`. Provocar el error `"5" + 1` para que vean el mensaje. |
| 15-30 | **Retos 1-4** (Hola mundo, Saludo, Doble, Área). «Probar yo» para ejecutar con sus datos; «Comprobar (nota)» para corregir. |
| 30-38 | **Demostración:** ejemplo «Condicional if/elif/else». Los dos puntos, la sangría (4 espacios, tecla Tab), `==` frente a `=`, el resto `%`. |
| 38-57 | **Retos 5-8** (Par o impar, Mayor de dos, Calificación, Cine). Quien termine, ayuda a un compañero o inventa un programa en Práctica libre. |
| 57-60 | Mirar «Mi nota». Cierre: ¿qué error os ha salido más? |

**Preguntas para la clase:** ¿Por qué `int(input())`? ¿En qué orden hay que poner las condiciones de la calificación? ¿Qué pasa con 18 años exactos en el cine?

## Sesión 2 · Bucles for

| Min | Qué se hace |
|---|---|
| 0-5 | Repaso rápido: un alumno resuelve en la pizarra el reto Par o impar. Quien no terminó la sesión 1, sigue esos retos al final. |
| 5-15 | **Demostración:** ejemplos «Bucle for con range» y «Bucle for con texto». `range(1, 11)` no incluye el 11; `range(n, 0, -1)` cuenta hacia atrás. |
| 15-30 | **Retos 9-12** (Cuenta hasta 10, Tabla, Suma hasta n, Cuenta atrás). |
| 30-36 | **Demostración:** ejemplo «Acumulador» (`total = total + ...`) y `for` + `if` juntos. El `print` del resultado va **fuera** del bucle. |
| 36-55 | **Retos 13-16** (Media, Vocales, Triángulo, FizzBuzz). FizzBuzz es el reto final: pista, preguntar primero por el múltiplo de 15. |
| 55-60 | «Mi nota» → captura o «Copiar texto» → entregar en Classroom. |

**Para los rápidos:** cambiar el triángulo para que salga al revés, o la tabla para que pida hasta qué número.

---

## Corregir en Classroom
El texto de «Mi nota» trae nombre, grupo, retos, nota y un código (`PY12-XXXXX`). En **Mi nota → Para el profesor** se escribe nombre, grupo y código para comprobar que el número de retos no se ha retocado a mano. Es una comprobación sencilla (disuade, no es infalible).

## Protección de datos
No hay registro ni servidor: nombre, código y progreso solo quedan en el navegador del alumno. No se envía nada a ninguna IA.
