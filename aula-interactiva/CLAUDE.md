# Aula interactiva

Proyecto dentro del repositorio `docentes40`: trabaja solo en `aula-interactiva/` (el resto del repo es de «Docentes 4.0»).
Reglas del código en [LEEME.md](LEEME.md); avisos del alumnado y versiones en [DUKAS.md](DUKAS.md).

## Regla fija: lecturas y guardados (Julio, 2026-12-14)
Vale para todo el aula y para **cualquier laboratorio nuevo**, siempre (con una clase entera a la vez, cada lectura de hoja y cada espera del bloqueo cuentan):
- Cada hoja se lee **una sola vez por petición**: siempre con `leer_` (nunca leyendo la hoja a mano); para unas pocas filas, `buscarFila_`/`buscarFilas_`.
- Datos pequeños que pide cada alumno en cada llamada: en CacheService con versión que cambia al guardar (`HOJAS_EN_CACHE_`). Datos personales (ALUMNADO), no.
- Dentro de `conBloqueo_`, solo `buscarFila(s)_` y `guardarFila(s)_`: ni `leer_` de hojas grandes, ni Classroom, Drive, IA o cálculos largos (todo eso, antes).
- Guardar **en lote** (`guardarFilas_`, un solo bloqueo para toda la clase); lo que recorre a todo el alumnado, en `conLecturaGuardada_` y que se pueda reanudar si se acerca al límite de tiempo.
- Columnas pesadas que no hacen falta al recorrer, en `COLUMNAS_SIN_LEER_`; quien escriba sin `guardarFilas_`, `olvidarHoja_(nombre, true)`.
- Un lab nuevo guarda por el puente del aula (`aulaRecurso`, `aulaGuardarLocal`, `aulaTelemetria`), sin su propio acceso a las hojas.
- Comprobarlo en `probar.js` con `est.lecturas` y `est.celdasLeidas` (como la prueba 61). Detalles en [LEEME.md](LEEME.md), «Lecturas y guardados».

Rutas de la sección siguiente: `docs/HISTORIA.md` es `aula-interactiva/docs/HISTORIA.md`; `docs/DIARIO.md` es el de la
raíz del repositorio (`docentes40/docs/DIARIO.md`), donde ya está el diario de este proyecto.

## Diario del proyecto (Dukas)
Este proyecto lo gestiona también Dukas, el orquestador de Julio, que solo sabe lo que queda en el repositorio.
- Al empezar, lee docs/HISTORIA.md y las últimas entradas de docs/DIARIO.md.
- Al terminar, añade una entrada al FINAL de docs/DIARIO.md en el mismo commit o PR (créalo con el título "# Diario del proyecto" si no existe):
  ## AAAA-MM-DD HH:MM · Título corto
  - Hecho por: <dónde: sesión a mano, hilo de Claude…>
  > Qué se hizo y cómo se comprobó.
  **Decisiones** (si las hubo): pregunta → elección (quién decidió)
  **Pendiente**: lo que queda o lo próximo previsto.
- No borres ni reescribas entradas anteriores. (Excepción: en las tareas que lanza Dukas, la entrada la escribe Dukas; no la añadas tú.)
