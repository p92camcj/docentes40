# De dónde sale cada nota

Cómo se calculan las notas por criterio, por competencia y la final del alumno. Todo está en `src/NotasCriterio.gs` (y la nota de cada criterio de una defensa, en `src/DefensasNotas.gs`). Si cambia el código, cambia este documento.

Las notas **se calculan al pedirlas** (panel docente, tarjeta del alumno, tabla para Séneca): no hay copia guardada ni «foto» al publicar, así que siempre están al día.

## 1. Fuentes: qué aporta a un criterio

`notasCriteriosAlumno_(aluId)` junta cuatro fuentes. Cada **aportación** es una nota de 0 a 10 ligada a un criterio (o saber):

| Origen | De dónde sale | Nota |
|---|---|---|
| **Laboratorio** | PROGRESO: cada reto ligado al criterio, de los labs en los que el alumno tiene progreso | 10 × valor del reto (1 superado; 1 − coste si usó la pista 2; 0 sin hacer) |
| **Entrega** | ENTREGAS completadas, **solo de labs sin retos** (binarios, reflexión). En los labs con retos, `completarEntrega` ya da los retos por superados y cuentan como «Laboratorio» | la nota de la entrega |
| **Validación** | VALIDACIONES de una evaluación sobre un lab (las de práctica a mano no tienen lab y no se ligan a ningún criterio) | la nota de la validación |
| **Defensa** | NOTAS con `def_id`, de una defensa cerrada | la nota del criterio en la defensa (ver 2) |

**Reto → criterios**: los marcados a mano en «SdA y sesiones» si el reto tiene alguno; si no, los automáticos (los de la actividad, o de la SdA si la actividad no tiene, de las sesiones del lab, con sus excepciones). Un lab sin retos y una validación usan los criterios de las sesiones del lab.

**Retos propios evaluables** (los que el docente aprueba en «Retos propios»): son un reto más de su sesión del lab, también en sus criterios. No cuentan a quien ya había terminado esa sesión o entregado su tarea cuando empezaron a contar: su nota no cambia. En una defensa, solo los que ya contaban el día de la cita. Detalle en [RETOS-PROPIOS.md](RETOS-PROPIOS.md#los-evaluables-en-la-nota-de-la-sesión).

**Criterios que salen** para un alumno: los de las sesiones abiertas alguna vez en sus grupos, más los que tengan alguna aportación.

### Nota de un criterio en una defensa

`práctica × factor`, con `práctica` = 10 × media de los retos del criterio en los labs de la defensa (un reto sin hacer cuenta 0), `factor = suelo + (1 − suelo) × nota_defensa/10` (el suelo es el de la fórmula de la defensa; no presentado, defensa 0). Detalle en `DefensasNotas.gs` y [DEFENSAS.md](DEFENSAS.md).

## 2. Sustitución por la defensa (y la validación)

Para no contar dos veces la práctica, en cada criterio que cubren:

- la **defensa** sustituye a las aportaciones «Laboratorio» y «Entrega» de **todos los labs de la defensa**;
- la **validación** sustituye a las de **su lab**.

La defensa manda sobre la validación. Lo sustituido se sigue enseñando («sustituida por la defensa «…»» o «por la validación «…»») pero **no cuenta** en la media.

## 3. Criterio → competencia → final (medias aritméticas)

1. **Criterio** = media aritmética de sus aportaciones que cuentan, con un decimal. Todas pesan lo mismo: un reto, entrega, validación o defensa no pesa más en un criterio que en otro.
2. **Competencia** = media aritmética de las notas (las que se ven, con un decimal) de sus criterios con nota. La competencia de un criterio es el número anterior al último punto de su código (`1.5` → CE1; `CYR.1.2.1.` → CE2; se ignora el punto final de Séneca). Si el código no la da (`C.1`, saberes), vale la columna `ce` de CRITERIOS; si las dos discrepan, manda el código y se avisa al docente.
3. **Nota final** = media aritmética de las competencias con nota. Cada criterio pesa lo mismo en su competencia y cada competencia lo mismo en la final.

La media se enseña con su cuenta: «(10 + 6 + 5) / 3 = 7».

### Lo que no cuenta («sin nota»)

- Un **criterio sin ninguna aportación que cuente** sale «sin nota» y no entra en la media de su competencia.
- Una **competencia sin ningún criterio con nota** sale «sin nota» y no entra en la final.
- Si no hay ninguna competencia con nota, la final es «sin nota».
- Los códigos **sin competencia** (saberes y otros que no la dan ni por el código ni por CRITERIOS) se enseñan aparte y no cuentan en la final.

### Validada y previsible

Además de la nota, cada criterio calcula la «validada hasta ahora»: solo con lo que ya ha revisado el docente (defensa, validación, entrega corregida). Los retos de los labs quedan como pendientes. El alumno ve las dos cuando hay algo pendiente.

## 4. Materias: notas por grupo

Con un grupo, solo se consideran los criterios de ese grupo (`ambitoNotasGrupo_` / `criterioDelGrupo_`): los de las sesiones abiertas en él y los de los labs de esas sesiones; una defensa solo cuenta en los grupos que la incluyen. Así no se mezclan las materias de un alumno que esté en dos grupos.

## 5. Publicación por grupo, siempre al día

- El docente ve la tabla alumno × competencia con el desglose en Progreso → «🎓 Notas por competencias» y pulsa **📣 Publicar** o **Retirar**. Eso cambia `GRUPOS.alumnos_ven_notas` (`sí`/`no`) de ese grupo.
- El alumno ve la tarjeta «📊 Mis notas por criterio» (`notasAlumno_`) solo de los grupos publicados, una por materia, con la cuenta de cada media y el origen de cada nota. Siempre es el alumno de la sesión: nunca se pide por `alu_id`.
- Como se calcula al abrir, no hace falta «volver a publicar» tras un cambio: una defensa corregida, una entrega revisada o un criterio cambiado se ven en la siguiente carga. Retirar oculta la tarjeta.
- La tabla para Séneca (Progreso → «Notas por criterio (para Séneca)», `tablaNotasGrupo`) usa la nota del criterio con dos decimales (`nota2`); sin nota, vacío.

## 6. Notas por tarea (aparte)

Al entregar o cerrarse por plazo una tarea de Classroom se congela el valor de cada reto y se guardan en NOTAS las notas por criterio de la tarea y el acumulado por SdA (10 × media de todos los retos ligados, cada reto pesa lo mismo). La «nota orientativa» de la tarea es solo informativa y **no entra en ninguna media** de este documento.

## 7. Classroom queda para después

Las notas por criterio, competencia y finales **solo viven en el aula**. De momento no se envían a Classroom (`enviada_classroom` queda en `no`): Classroom va sin nota y las entregas se devuelven sin nota con un anuncio (ver [CLASSROOM.md](CLASSROOM.md)). Enviar notas a Classroom es trabajo para más adelante y requerirá decidirlo antes.
