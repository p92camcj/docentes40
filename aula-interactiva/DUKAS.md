# Aula interactiva: tareas periódicas de Dukas

Guía para Dukas (el orquestador de Julio). Es la referencia; si algo cambia, se cambia aquí.

## Cómo llegan los avisos

El alumnado envía avisos desde cualquier Lab (botón «⚑ Avisar»). La webapp, cada hora, publica cada aviso abierto
como **issue en `p92camcj/docentes40`** con la etiqueta `aviso` y sincroniza los cambios en los dos sentidos
(`aula-interactiva/src/Github.gs`). La issue lleva el id `AV-…` al principio del título, el seudónimo del alumno
(`A-XXXXX`), el Lab y su versión, el texto, los últimos pasos y el entorno. **Los nombres y correos van tapados y las
capturas no salen del Drive de Julio**: si una captura hace falta, pídesela a Julio.

El repositorio es público: no copies en GitHub nada que identifique a un alumno.

## Etiquetas (las usa la sincronización; no las renombres)

| Etiqueta | Significado |
|---|---|
| `aviso` | Issue que viene de un aviso del aula. Sin ella, la sincronización la ignora. |
| `tipo:error`, `tipo:sugerencia`, `tipo:otro` | Tipo de aviso. |
| `lab:aula`, `lab:linux`, `lab:python`, `lab:vonneumann`, `lab:binario` | Lab al que se refiere (clave de `VERSIONES`). |
| `en-revision` | El alumno ve «En revisión». |
| `planificado` | El alumno ve «Planificado» (se hará en una próxima versión). |
| `denegado` | Junto con cerrar como «not planned». |
| `respuesta-alumno` | El alumno ha contestado en el aula (comentario «💬 Respuesta del alumno»). Quítala cuando lo atiendas. |

Estado en el aula según la issue: abierta sin etiqueta de estado = Nuevo; `en-revision` = En revisión;
`planificado` = Planificado; cerrada como completada = Resuelto; cerrada como «not planned» = Denegado.
La sincronización tarda como mucho una hora en llevar cada cambio al aula, y al revés.

## Hablar con el alumno

- Un comentario que empiece por **`Al alumno:`** le llega al alumno como respuesta del profesor (el resto del comentario).
- Un comentario que empiece por **`Motivo:`** hace lo mismo; úsalo al denegar.
- Los demás comentarios son internos y no llegan al alumno.
- El aula ya manda sola un mensaje amable en cada cambio de estado (agradece el aviso y, al resolver, dice la versión).
  No hace falta repetirlo.
- Tono: cercano, en español, de tú, breve. Nunca nombres de alumnos.

## Revisión periódica (cada ~4 horas)

1. Issues abiertas con `aviso` y sin etiqueta de estado: léelas, comprueba que se entienden y ponles `en-revision`.
   Si falta información, comenta `Al alumno: …` con una pregunta concreta.
2. Issues con `respuesta-alumno`: lee la respuesta; si una cerrada «sigue fallando», reábrela con `en-revision`.
   Quita `respuesta-alumno`.
3. Decide qué entra ya y qué espera: lo que se hará más adelante, `planificado`. Lo que no se hará: comentario
   `Motivo: …` y cierra como «not planned».
4. Agrupa avisos del mismo Lab y resuélvelos juntos cuando te convenga (ver abajo).

## Resolver uno o varios avisos

1. Rama `orq/…` como siempre. Haz el cambio y pasa las pruebas: `node aula-interactiva/herramientas/probar.js`
   (todas correctas; se ejecutan dos rondas).
2. En `aula-interactiva/src/Versiones.gs`, añade **al final** del historial del Lab una versión nueva `X.Y.Z.C`:
   - X mayor (cambio grande; se anuncia a todo el alumnado del Lab), Y menor (algo nuevo), Z corrección (arreglo);
     al subir una, las de la derecha vuelven a 0. **C** cuenta todas las versiones de ese Lab y **siempre sube 1**.
   - `fecha: 'AAAA-MM-DD'`, `cambios:` una frase para el alumnado (sin jerga), y `avisos: ['AV-…', 'AV-…']`
     con los ids que arregla.
   - Si el cambio toca el aula (no un Lab), la versión va en `aula`.
3. Commit `orquestador: Aula interactiva <Lab> <versión> — <resumen> (AV-…, AV-…)` y entrada en `docs/DIARIO.md`.
   Fusiona en main como siempre.
4. **Despliega**: en el PC de Julio, `cd aula-interactiva && node desplegar.js` (clasp siempre con `--user educaand`;
   la URL no cambia). Los avisos de `avisos: [...]` pasan solos a Resuelto con esa versión y el alumno recibe el mensaje
   y una ventana al entrar.
5. No hace falta cerrar la issue: en la siguiente sincronización el aula la cierra como completada con un comentario
   «✅ Resuelto en el aula: versión …». Si la cierras tú, hazlo **después** de desplegar y pon la versión en el
   comentario de cierre (`Resuelto en 1.8.1.13`).

Desplegar solo cuando las pruebas pasen y el cambio esté en main. Mejor agrupar: un despliegue por tanda, fuera del
horario de clase si se puede (antes de las 8:15, en el recreo o por la tarde).

## Mantenimiento general del aula

- Antes de empezar: últimas entradas de `docs/DIARIO.md`, commits de main y ramas `orq/*`.
- Cualquier cambio publicado de un Lab o del aula lleva su versión en `Versiones.gs`, aunque no arregle avisos.
- Reglas del código en `aula-interactiva/LEEME.md` (lista blanca de funciones globales, `textContent`, sin `//`
  en el `<script>` de `Interfaz.html`, columnas nuevas al final, escrituras con bloqueo).
- Si la sincronización falla (por ejemplo, token caducado), Julio lo ve en la propiedad `GH_AVISOS_ULTIMA` del script
  y los avisos siguen llegando a su panel del aula. Avisa a Julio si llevas más de un día sin issues nuevas y él dice
  que hay avisos.
