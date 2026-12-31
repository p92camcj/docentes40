/**
 * DefensasPropuesta.gs — Propuesta de retos y preguntas de cada alumno para su defensa (solo docente, sin interfaz).
 *
 * Entre los retos que elige el docente para la defensa (DEFENSAS.retos_elegidos; vacío = todos los de sus labs) y con
 * lo que le costó cada uno al alumno (RetosCoste.gs), propone:
 *   - n_fuertes retos fuertes: superados, del que menos le costó al que más (por defecto 1).
 *   - n_debiles retos débiles: con algo hecho (superado, intentos o pistas), del que más le costó al que menos (por defecto 1).
 *   Primero los que el análisis marca como fuerte o débil; si no llegan, los siguientes de cada lista. Nunca se repite
 *   un reto. Los retos sin hacer no se proponen: si no hay bastantes, la propuesta sale más corta y lo dice en «aviso».
 *   Los empates se deshacen con una mezcla fija de defensa + alumno + reto: misma entrada, misma propuesta.
 * Cada reto lleva su versión para la defensa (el gemelo si lo hay; si no, el original) y de 1 a 4 preguntas
 * (preguntas_reto, por defecto 1: 2 preguntas en total) sacadas del banco oral del lab (BancoPreguntas*.gs); si el
 * reto no tiene banco o no llegan sus variantes, se completa con las plantillas. El docente las revisa y edita con
 * guardarPropuestaDefensa.
 *   Variantes distintas entre alumnos: dentro de una defensa, cada alumno coge primero las variantes del reto que
 *   menos han salido en las propuestas ya guardadas de los demás; así solo se repiten cuando el banco se agota. Los
 *   empates se deshacen con mezclaFija_ (defensa + alumno + reto + variante): con los mismos datos, las mismas
 *   preguntas. Una propuesta guardada no cambia al proponer la de otro alumno.
 *
 * Se guarda en DEF_ALUMNO: «propuesta» (lista de retos con sus preguntas), «retos» (sus claves) y «preguntas» (todas
 * seguidas, en el mismo orden: las estrellas de guardarDefensaAlumno van una por pregunta).
 */
var PROPUESTA_POR_DEFECTO = { n_fuertes: 1, n_debiles: 1, preguntas_reto: 1 };
var PROPUESTA_MAX_RETOS = 5, PREGUNTAS_RETO_MIN = 1, PREGUNTAS_RETO_MAX = 4, PREGUNTAS_EDITADAS_MAX = 6;

/** Títulos de los retos gemelos (los mismos que el objeto GEMELOS de cada lab; la prueba 28 lo comprueba). */
var GEMELOS_DEFENSA = {
  linux: ['Explora Descargas', 'Carpeta de apuntes', 'Una frase en un archivo', 'Copia del horario', 'La foto de la sierra',
    'Limpieza del escritorio', 'Sin moverte: tres niveles', 'Estructura de un juego', 'La caja secreta', 'Tareas de casa',
    'Cuenta canciones', 'Busca los exámenes', 'Completa la agenda', 'Tubería de animales', 'Permisos de la copia', 'La llave perdida'],
  python: ['Python mola', 'Mi ciudad', 'El triple', 'Área del triángulo', '¿Múltiplo de 3?', 'El menor de dos', '¿Qué tiempo hace?',
    'Billete de autobús', 'Del 5 al 15', 'Tabla de sumar', 'Producto hasta n', 'Cuenta atrás hasta 0', 'Gasto medio',
    'Cuenta las aes', 'Triángulo al revés', 'Reto final: PingPong',
    'PIN del móvil', 'Adivina el año', 'Cuenta los pares', 'Lista de invitados', 'Temperaturas', 'Siglas', 'Recuento de votos', 'Tres en raya',
    'Capicúa', 'Reto final: precios de la tienda',
    'Función de despedida', 'De kilos a libras', 'Levanta una pared', '¿Vale el nombre de usuario?', 'Vocales ocultas', 'Lanzar monedas', 'Generador de PIN', 'Área del círculo', '¿Cuánto falta?', 'Reto final: cara o cruz']
};

/** Plantillas de preguntas. {t}: título del reto que defiende (el gemelo si lo hay). */
var PLANTILLAS_PREGUNTAS = {
  explica: {
    linux: 'Explica qué hace cada orden que has escrito en «{t}».',
    python: 'Explica qué hace cada línea de tu programa de «{t}».',
    vonneumann: 'Explica qué hace cada instrucción de tu programa de «{t}».',
    otro: 'Explica qué has hecho en «{t}» y por qué.'
  },
  ysi: '¿Y si cambiaran los datos de «{t}»? ¿Qué tendrías que cambiar en tu solución?',
  costo: '¿Qué te costó de «{t}» y cómo lo resolviste?',
  extra: '¿En qué otra situación usarías lo que has aprendido en «{t}»?'
};

/** «¿Y si…?» de cada reto (por índice); valen para el original y para su gemelo. */
var PREGUNTAS_YSI = {
  linux: [
    '¿Y si te pierdes entre muchas carpetas? ¿Cómo vuelves a tu carpeta personal con una sola orden?',
    '¿Y si quisieras crear varias carpetas, una dentro de otra, de una vez? ¿Qué opción de mkdir usarías?',
    '¿Y si usaras >> en vez de >? ¿Qué cambiaría en el archivo?',
    '¿Y si en la carpeta de destino ya hubiera un archivo con ese nombre? ¿Qué pasaría al copiar?',
    '¿Y si solo quisieras cambiar el nombre sin moverlo de carpeta? ¿Qué orden escribirías?',
    '¿Y si intentas borrar una carpeta que no está vacía sin -r? ¿Qué pasa y por qué?',
    '¿Y si tuvieras que hacer lo mismo con una ruta absoluta? ¿Cómo la escribirías?',
    '¿Y si tuvieras que añadir otra subcarpeta dentro de una de ellas? ¿Cómo lo harías sin moverte de sitio?',
    '¿Y si no usaras ls -a? ¿Por qué no verías el archivo oculto?',
    '¿Y si quisieras ver solo unas líneas del centro del archivo? ¿Cómo combinarías head y tail?',
    '¿Y si quisieras contar palabras en vez de líneas? ¿Qué opción de wc usarías?',
    '¿Y si la palabra pudiera estar en mayúsculas o en minúsculas? ¿Qué opción de grep usarías?',
    '¿Y si hubieras usado > en vez de >>? ¿Qué habría pasado con lo que ya había?',
    '¿Y si quitaras la tubería |? ¿Qué haría cada orden por separado?',
    '¿Y si quisieras que nadie más que tú pudiera leer el archivo? ¿Qué permisos pondrías?',
    '¿Y si no supieras en qué carpeta empezar a buscar? ¿Desde dónde lanzarías find?'
  ],
  python: [
    '¿Y si quisieras escribir el mensaje en dos líneas? ¿Cómo lo harías?',
    '¿Y si el usuario no escribe nada y pulsa Intro? ¿Qué mostraría tu programa?',
    '¿Y si no usaras int() al leer el número? ¿Qué pasaría y por qué?',
    '¿Y si las medidas pudieran tener decimales? ¿Qué cambiarías en tu programa?',
    '¿Y si el número fuera negativo? ¿Seguiría funcionando tu programa?',
    '¿Y si los dos números fueran iguales? ¿Qué haría tu programa?',
    '¿Y si el valor estuviera justo en el límite entre dos tramos? ¿En cuál cae y por qué?',
    '¿Y si cambiaras el orden de los if y elif? ¿Seguiría saliendo lo mismo para todas las edades?',
    '¿Y si quisieras contar de 2 en 2? ¿Qué cambiarías en range?',
    '¿Y si quisieras llegar hasta 20 en vez de hasta 10? ¿Qué cambiarías?',
    '¿Y si el acumulador empezara con otro valor? ¿Qué saldría?',
    '¿Y si el bucle no parara nunca? ¿Qué parte de tu programa lo evita?',
    '¿Y si no hubiera ningún número? ¿Qué pasaría al dividir?',
    '¿Y si el texto tuviera mayúsculas o tildes? ¿Las contaría tu programa?',
    '¿Y si quisieras el triángulo alineado a la derecha? ¿Qué añadirías en cada fila?',
    '¿Y si cambiaras el orden de las condiciones? ¿Qué número saldría mal y por qué?',
    '¿Y si te olvidaras de volver a pedir el dato dentro del while? ¿Qué pasaría?',
    '¿Y si quisieras dar como mucho 5 intentos? ¿Qué cambiarías en tu bucle?',
    '¿Y si cambiaras continue por break? ¿Qué haría tu programa con el primer número que se salta?',
    '¿Y si quisieras quitar de la lista un elemento que el usuario escribe? ¿Qué método usarías y qué pasa si no está?',
    '¿Y si no pudieras usar max ni min? ¿Cómo buscarías el mayor recorriendo la lista?',
    '¿Y si las palabras vinieran separadas por comas en vez de por espacios? ¿Qué cambiarías?',
    '¿Y si escribes la misma palabra una vez en mayúscula y otra en minúscula? ¿Cuenta como la misma? ¿Cómo lo arreglarías?',
    '¿Y si el tablero fuera de 4 × 4? ¿Qué partes de tu programa tendrías que cambiar?',
    '¿Y si el usuario escribiera la palabra con alguna mayúscula, como «Radar»? ¿Qué diría tu programa y cómo lo arreglarías?',
    '¿Y si se escribe dos veces el mismo nombre con datos distintos? ¿Cuál se queda en el diccionario y por qué?',
    '¿Y si escribieras la llamada antes que el def? ¿Qué pasaría?',
    '¿Y si cambiaras return por print dentro de la función? ¿Qué se vería al escribir el resultado?',
    '¿Y si llamaras a la función con un solo dato? ¿Qué error sale y cómo lo evitarías?',
    '¿Y si quisieras exigir también que haya alguna letra mayúscula? ¿Qué añadirías a la función?',
    '¿Y si el mensaje llevara mayúsculas? ¿Qué haría tu función y cómo lo arreglarías?',
    '¿Y si llamaras a tu función una vez para escribir el resultado y otra para contarlo? ¿Qué fallaría?',
    '¿Y si quisieras que ningún carácter saliera dos veces? ¿Cómo lo harías?',
    '¿Y si la función redondeara el resultado antes de devolverlo? ¿Qué inconveniente tendría?',
    '¿Y si alguien escribe el 30 de febrero? ¿Qué pasa y por qué?',
    '¿Y si el usuario escribe una jugada que no existe? ¿Qué hace tu programa y cómo lo arreglarías?'
  ]
};

function textoPlantilla_(p, titulo) { return p.replace('{t}', titulo); }

/** Preguntas de un reto: «débil» pregunta antes qué le costó; «fuerte», antes el «¿Y si…?». */
function preguntasReto_(lab, i, titulo, rol, n) {
  var explica = textoPlantilla_(PLANTILLAS_PREGUNTAS.explica[lab] || PLANTILLAS_PREGUNTAS.explica.otro, titulo);
  var ysi = PREGUNTAS_YSI[lab] && PREGUNTAS_YSI[lab][i] ? PREGUNTAS_YSI[lab][i] : textoPlantilla_(PLANTILLAS_PREGUNTAS.ysi, titulo);
  var costo = textoPlantilla_(PLANTILLAS_PREGUNTAS.costo, titulo), extra = textoPlantilla_(PLANTILLAS_PREGUNTAS.extra, titulo);
  return (rol === 'debil' ? [explica, costo, ysi, extra] : [explica, ysi, costo, extra]).slice(0, n);
}

/** Elemento del banco de preguntas del reto i de un lab (con sus listas «oral» y «escrita»), o null si no lo hay. */
function bancoPreguntasReto_(lab, i) {
  var bancos = {
    linux: typeof BANCO_PREGUNTAS_LINUX !== 'undefined' ? BANCO_PREGUNTAS_LINUX : null,
    python: typeof BANCO_PREGUNTAS_PYTHON !== 'undefined' ? BANCO_PREGUNTAS_PYTHON : null,
    vonneumann: typeof BANCO_PREGUNTAS_VONNEUMANN !== 'undefined' ? BANCO_PREGUNTAS_VONNEUMANN : null
  };
  var b = bancos[lab] && bancos[lab][i];
  return b && b.reto === i ? b : null;
}
/** Variantes orales del banco del reto i de un lab ([] si el lab no tiene banco o el reto va «sin pregunta»). */
function oralesBanco_(lab, i) {
  var b = bancoPreguntasReto_(lab, i);
  return b && Array.isArray(b.oral) ? b.oral : [];
}

/** Cuántas veces ha salido cada pregunta de cada reto en las propuestas guardadas de los demás alumnos de la defensa. */
function usosPreguntasDefensa_(defId, aluId) {
  var usos = {};
  leer_('DEF_ALUMNO').forEach(function (f) {
    if (f.def_id !== defId || f.alu_id === aluId) return;
    var p = json_(f.propuesta, null);
    ((p && p.retos) || []).forEach(function (r) {
      var u = usos[r.reto] = usos[r.reto] || {};
      (r.preguntas || []).forEach(function (t) { u[t] = (u[t] || 0) + 1; });
    });
  });
  return usos;
}

/**
 * n preguntas de un reto: primero las variantes del banco oral que menos han salido (usos: { texto: veces }), con los
 * empates deshechos por la semilla; si faltan, las plantillas que no estén ya.
 */
function preguntasPropuesta_(lab, i, titulo, rol, n, usos, semilla) {
  var veces = function (q) { return usos[q.pregunta] || 0; };
  var orden = oralesBanco_(lab, i).map(function (q, k) { return { pregunta: q.pregunta, azar: mezclaFija_(semilla + '|' + k) }; })
    .sort(function (a, b) { return veces(a) - veces(b) || a.azar - b.azar; });
  var l = orden.slice(0, n).map(function (q) { return q.pregunta; });
  preguntasReto_(lab, i, titulo, rol, PREGUNTAS_RETO_MAX).forEach(function (t) { if (l.length < n && l.indexOf(t) < 0) l.push(t); });
  return l;
}

/** Versión del reto para la defensa: el gemelo si lo hay; si no, el original. */
function versionDefensa_(reto) {
  var p = reto.split(':'), lab = p[0], i = Number(p[1]);
  var original = (CATALOGO[lab].nombres || [])[i] || 'Reto ' + (i + 1);
  var gemelo = GEMELOS_DEFENSA[lab] && GEMELOS_DEFENSA[lab][i];
  return { titulo: original, version: gemelo ? 'gemelo' : 'original', titulo_defensa: gemelo || original };
}

/** Número fijo 0-1 a partir de un texto (FNV-1a): sirve para deshacer empates igual cada vez. */
function mezclaFija_(t) {
  var h = 2166136261;
  for (var i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h / 4294967296;
}

/** Retos entre los que se elige: los que marcó el docente o, si no marcó ninguno, todos los de los labs de la defensa. */
function retosElegiblesDefensa_(d) {
  if (d.retos_elegidos.length) return d.retos_elegidos.slice();
  var l = [];
  Object.keys(d.retos_lab).forEach(function (lab) { l = l.concat(retosDeLab_(lab)); });
  return l;
}

/** Lista de retos elegidos por el docente: válidos, de los labs de la defensa y sin repetir. */
function retosElegidosSeguros_(v, retosLab) {
  var l = Array.isArray(v) ? v : String(v == null ? '' : v).split(',');
  var r = [];
  l.filter(function (x) { return String(x).trim(); }).forEach(function (x) {
    var k = retoSeguro_(x);
    if (!retosLab[k.split(':')[0]]) throw new Error('El reto ' + k + ' no es de un laboratorio de la defensa.');
    if (r.indexOf(k) < 0) r.push(k);
  });
  return r;
}

/** Cuántos retos fuertes y débiles y cuántas preguntas por reto (valida los límites). */
function repartoPropuesta_(nf, nd, np) {
  var f = enteroEn_(nf, 0, PROPUESTA_MAX_RETOS), dd = enteroEn_(nd, 0, PROPUESTA_MAX_RETOS);
  if (f + dd < 1 || f + dd > PROPUESTA_MAX_RETOS) throw new Error('La propuesta tiene que llevar de 1 a ' + PROPUESTA_MAX_RETOS + ' retos.');
  var p;
  try { p = enteroEn_(np, PREGUNTAS_RETO_MIN, PREGUNTAS_RETO_MAX); } catch (e) { throw new Error('Las preguntas por reto tienen que ir de ' + PREGUNTAS_RETO_MIN + ' a ' + PREGUNTAS_RETO_MAX + '.'); }
  return { n_fuertes: f, n_debiles: dd, preguntas_reto: p };
}

/**
 * Calcula (sin guardar) la propuesta de un alumno. reparto: { n_fuertes, n_debiles, preguntas_reto }.
 * Devuelve { retos: [{ reto, lab, n, titulo, version, titulo_defensa, rol, tipo, coste, motivo, preguntas }], aviso }.
 */
function calcularPropuesta_(d, aluId, reparto, usosDados, costesDados) {
  var costes = costesDados || costeRetosAlumno_(aluId, retosElegiblesDefensa_(d));
  var azar = function (x) { return mezclaFija_(d.def_id + '|' + aluId + '|' + x.reto); };
  var hecho = function (x) { return x.superado || x.intentos > 0 || x.pista > 0; };
  var fuertes = costes.filter(function (x) { return x.superado; }).sort(function (a, b) { return a.coste - b.coste || azar(a) - azar(b); });
  var debiles = costes.filter(hecho).sort(function (a, b) { return b.coste - a.coste || azar(a) - azar(b); });
  var usados = {}, elegidos = { fuerte: [], debil: [] };
  var coger = function (lista, rol, n, soloTipo) {
    lista.forEach(function (x) {
      if (elegidos[rol].length >= n || usados[x.reto] || (soloTipo && x.tipo !== rol)) return;
      usados[x.reto] = true; elegidos[rol].push(x);
    });
  };
  /* Primero los fuertes y débiles «de verdad»; después se completa con lo más parecido */
  coger(fuertes, 'fuerte', reparto.n_fuertes, true);
  coger(debiles, 'debil', reparto.n_debiles, true);
  coger(fuertes, 'fuerte', reparto.n_fuertes, false);
  coger(debiles, 'debil', reparto.n_debiles, false);
  var retos = [], usos = usosDados || usosPreguntasDefensa_(d.def_id, aluId);
  /* Primero los fuertes (empezar por lo que domina), después los débiles */
  ['fuerte', 'debil'].forEach(function (rol) {
    elegidos[rol].forEach(function (x) {
      var v = versionDefensa_(x.reto);
      retos.push({ reto: x.reto, lab: x.lab, n: x.n, titulo: v.titulo, version: v.version, titulo_defensa: v.titulo_defensa,
        rol: rol, tipo: x.tipo, coste: x.coste, motivo: x.motivo,
        preguntas: preguntasPropuesta_(x.lab, x.n - 1, v.titulo_defensa, rol, reparto.preguntas_reto, usos[x.reto] || {},
          d.def_id + '|' + aluId + '|' + x.reto) });
    });
  });
  var pedidos = reparto.n_fuertes + reparto.n_debiles, aviso = '';
  if (retos.length < pedidos) {
    aviso = retos.length ? 'Solo hay ' + retos.length + (retos.length === 1 ? ' reto hecho' : ' retos hechos') + ' de los ' + pedidos + ' pedidos.'
      : 'No tiene ningún reto hecho de los elegidos para esta defensa.';
  }
  return { retos: retos, aviso: aviso };
}

function preguntasSeguidas_(retos) {
  return retos.reduce(function (l, r) { return l.concat(r.preguntas); }, []);
}

/**
 * Para el docente: propone los retos y preguntas de un alumno y los guarda en DEF_ALUMNO.
 * opciones: { nuevo (rehacerla aunque ya haya una), n_fuertes, n_debiles, preguntas_reto } (por defecto, los de la defensa).
 * Si ya hay propuesta y no se pide nueva, devuelve la guardada. No se rehace si la defensa ya tiene nota.
 */
function proponerRetosDefensa(defId, aluId, opciones) {
  exigirDocente_();
  var o = opciones || {}, d = defensa_(defId), a = alumnoDeDefensa_(d, aluId);
  var dato = function (k) { return o[k] === undefined || o[k] === null || String(o[k]).trim() === '' ? d[k] : o[k]; };
  var reparto = repartoPropuesta_(dato('n_fuertes'), dato('n_debiles'), dato('preguntas_reto'));
  var fila = function () { return buscarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id }); };
  var comprobar = function (previa) {
    var ya = previa ? json_(previa.propuesta, null) : null;
    if (ya && o.nuevo !== true) return ya;
    if (previa && previa.nota !== '') throw new Error('La defensa de este alumno ya tiene nota: no se rehace la propuesta.');
    return null;
  };
  /* Primero sin bloqueo: si ya la tiene, nada que hacer; el cálculo (lento) va fuera del bloqueo */
  var ya = comprobar(fila());
  if (ya) return ya;
  var p = calcularPropuesta_(d, a.alu_id, reparto);
  return conBloqueo_(function () {
    var ya2 = comprobar(fila());
    if (ya2) return ya2;
    var guardada = { retos: p.retos, aviso: p.aviso, reparto: reparto, creada: ahora_() };
    guardarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, propuesta: JSON.stringify(guardada),
      retos: JSON.stringify(p.retos.map(function (r) { return r.reto; })), preguntas: JSON.stringify(preguntasSeguidas_(p.retos)),
      estrellas: '[]', resultado_retos: JSON.stringify(p.retos.map(function () { return ''; })), actualizado: ahora_() });
    return guardada;
  });
}

/**
 * ¿Ha terminado los retos que defiende? Cuentan los retos elegibles de las sesiones ya empezadas por él o por su grupo
 * (sesionesEmpezadas_, como la nota por sesión): tiene que haberlos superado todos, y al menos uno. Así se puede valorar
 * qué le salió mejor y qué peor; a quien no ha terminado se le hace la propuesta al empezar su cita (estadoCitaDefensa).
 */
function retosTerminadosDefensa_(costes, empezadas) {
  var cuentan = costes.filter(function (x) {
    var s = -1;
    sesionesDeLab_(x.lab).forEach(function (l, i) { if (l.indexOf(x.reto) >= 0) s = i; });
    return !!(empezadas[x.lab] && empezadas[x.lab][s]);
  });
  return cuentan.length > 0 && cuentan.every(function (x) { return x.superado; });
}

/**
 * Para el docente: «Generar propuestas». Resuelve de nuevo la propuesta de cada alumno cuya defensa aún no ha empezado
 * (sin nota y sin cita, o con la cita por llegar y sin iniciar): si ha terminado sus retos (retosTerminadosDefensa_), se
 * le calcula con lo que ha hecho hasta ahora (y solo se guarda si cambia); si no, se le quita la que tuviera y se le hará
 * al empezar su cita. Las que el docente revisó a mano se conservan. Se puede pulsar cuantas veces se quiera.
 * Con la clase trabajando, las hojas grandes (INTENTOS, PROGRESO…) se leen una sola vez para todos, se guarda todo
 * con un solo bloqueo y, si se acerca el límite de tiempo, se guarda lo calculado (al pulsar otra vez, sigue con el resto).
 * Devuelve { generadas: [{ alu_id, retos, aviso }] (nuevas), actualizadas, borradas, sin_terminar (cuántos no han
 * terminado), sin_tiempo (los que quedan por el límite de tiempo), sin_propuesta (cuántos siguen sin ella), revisadas,
 * empezadas (defensas ya empezadas o con nota, que no se tocan) }.
 */
var TIEMPO_PROPUESTAS_MS = 200000;
var ESTADOS_CITA_EMPEZADA_ = ['en_curso', 'hecha', 'ausente'];
function proponerRetosDefensaTodos(defId) {
  exigirDocente_();
  var inicio = Date.now();
  return conLecturaGuardada_(function () {
    var d = defensa_(defId), ahora = ahoraMs_();
    var reparto = repartoPropuesta_(d.n_fuertes, d.n_debiles, d.preguntas_reto);
    var filaDe = {};
    leer_('DEF_ALUMNO').forEach(function (r) { if (r.def_id === d.def_id) filaDe[r.alu_id] = r; });
    var empezada = {};
    citasActivas_(d).forEach(function (c) {
      if (ESTADOS_CITA_EMPEZADA_.indexOf(c.estado) >= 0 || new Date(c.inicio).getTime() <= ahora) empezada[c.alu_id] = true;
    });
    var revisada = function (r) { var p = r && json_(r.propuesta, null); return !!(p && p.revisada); };
    var fija = function (aluId) { var r = filaDe[aluId]; return empezada[aluId] || (r && r.nota !== '') || revisada(r); };
    var alumnado = alumnadoDefensa_(d), ids = [], nRev = 0, nEmp = 0;
    alumnado.forEach(function (a) {
      if (!fija(a.alu_id)) ids.push(a.alu_id);
      else if (empezada[a.alu_id] || filaDe[a.alu_id] && filaDe[a.alu_id].nota !== '') nEmp++;
      else nRev++;
    });
    /* Usos de cada pregunta en las propuestas que se quedan como están; se van sumando las nuevas para repartir variantes */
    var usos = {};
    Object.keys(filaDe).forEach(function (k) {
      if (ids.indexOf(k) >= 0) return;
      var p = json_(filaDe[k].propuesta, null);
      ((p && p.retos) || []).forEach(function (r) {
        var u = usos[r.reto] = usos[r.reto] || {};
        (r.preguntas || []).forEach(function (t) { u[t] = (u[t] || 0) + 1; });
      });
    });
    var calculadas = [], borrar = [], elegibles = retosElegiblesDefensa_(d), base = baseEmpezadas_(), sinTerminar = 0, i;
    var huella = function (retos) { return JSON.stringify(retos.map(function (r) { return [r.reto, r.rol, r.preguntas]; })); };
    for (i = 0; i < ids.length && Date.now() - inicio < TIEMPO_PROPUESTAS_MS; i++) {
      var previa = filaDe[ids[i]], antes = previa ? json_(previa.propuesta, null) : null;
      var costes = costeRetosAlumno_(ids[i], elegibles);
      if (!retosTerminadosDefensa_(costes, sesionesEmpezadas_(ids[i], null, base))) {
        sinTerminar++;
        if (antes) borrar.push(ids[i]);
        continue;
      }
      var p = calcularPropuesta_(d, ids[i], reparto, usos, costes);
      p.retos.forEach(function (r) {
        var u = usos[r.reto] = usos[r.reto] || {};
        r.preguntas.forEach(function (t) { u[t] = (u[t] || 0) + 1; });
      });
      /* Si sale la misma que tenía, no se escribe */
      if (antes && huella(antes.retos || []) === huella(p.retos)) continue;
      calculadas.push({ alu_id: ids[i], p: p, nueva: !antes });
    }
    var sinTiempo = ids.length - i;
    var resumen = function (g, b) {
      var nuevas = g.filter(function (x) { return x.nueva; });
      var conPropuesta = alumnado.filter(function (a) {
        var r = filaDe[a.alu_id];
        return g.some(function (x) { return x.alu_id === a.alu_id; }) || (r && r.propuesta && b.indexOf(a.alu_id) < 0);
      }).length;
      return { generadas: nuevas.map(function (x) { return { alu_id: x.alu_id, retos: x.p.retos.map(function (r) { return r.reto; }), aviso: x.p.aviso }; }),
        actualizadas: g.length - nuevas.length, borradas: b.length, sin_terminar: sinTerminar, sin_tiempo: sinTiempo,
        sin_propuesta: alumnado.length - conPropuesta, revisadas: nRev, empezadas: nEmp };
    };
    if (!calculadas.length && !borrar.length) return resumen([], []);
    return conBloqueo_(function () {
      /* Dentro del bloqueo, DEF_ALUMNO otra vez de la hoja: no tocar a quien entretanto tiene nota o la propuesta revisada */
      delete LECTURAS_GUARDADAS_.DEF_ALUMNO;
      var cambio = {};
      leer_('DEF_ALUMNO').forEach(function (r) { if (r.def_id === d.def_id) cambio[r.alu_id] = r; });
      var sigue = function (aluId) {
        var r = cambio[aluId], antes = filaDe[aluId];
        if (!r) return !antes;
        return r.nota === '' && !revisada(r) && (r.propuesta || '') === ((antes && antes.propuesta) || '');
      };
      var guardar = calculadas.filter(function (x) { return sigue(x.alu_id); }), quitar = borrar.filter(sigue), creada = ahora_();
      guardarFilas_('DEF_ALUMNO', ['def_id', 'alu_id'], guardar.map(function (x) {
        var g = { retos: x.p.retos, aviso: x.p.aviso, reparto: reparto, creada: creada };
        return { def_id: d.def_id, alu_id: x.alu_id, propuesta: JSON.stringify(g),
          retos: JSON.stringify(x.p.retos.map(function (r) { return r.reto; })), preguntas: JSON.stringify(preguntasSeguidas_(x.p.retos)),
          estrellas: '[]', resultado_retos: JSON.stringify(x.p.retos.map(function () { return ''; })), actualizado: creada };
      }).concat(quitar.map(function (aluId) {
        return { def_id: d.def_id, alu_id: aluId, propuesta: '', retos: '[]', preguntas: '[]', estrellas: '[]', resultado_retos: '[]', actualizado: creada };
      })));
      return resumen(guardar, quitar);
    });
  });
}

/**
 * Para el docente: revisa y edita la propuesta antes de la cita.
 * p: { def_id, alu_id, retos: [{ reto: 'lab:índice', preguntas: [textos], motivo? }] } (en el orden en que se defenderán).
 * Los retos que ya estaban conservan sus datos (rol, motivo…); uno nuevo se marca con rol «docente».
 */
function guardarPropuestaDefensa(p) {
  exigirDocente_();
  p = p || {};
  var d = defensa_(p.def_id), a = alumnoDeDefensa_(d, p.alu_id);
  if (!Array.isArray(p.retos) || !p.retos.length) throw new Error('La propuesta tiene que llevar al menos un reto.');
  if (p.retos.length > PROPUESTA_MAX_RETOS) throw new Error('La propuesta lleva como mucho ' + PROPUESTA_MAX_RETOS + ' retos.');
  var vistos = {};
  var entrada = p.retos.map(function (x) {
    var k = retoSeguro_(x && x.reto);
    if (!d.retos_lab[k.split(':')[0]]) throw new Error('El reto ' + k + ' no es de un laboratorio de la defensa.');
    if (vistos[k]) throw new Error('El reto ' + k + ' está repetido.');
    vistos[k] = true;
    var pr = (Array.isArray(x.preguntas) ? x.preguntas : []).map(function (t) { return textoSeguro_(t, 200); }).filter(String);
    if (!pr.length) throw new Error('Cada reto necesita al menos una pregunta (' + k + ').');
    if (pr.length > PREGUNTAS_EDITADAS_MAX) throw new Error('Como mucho ' + PREGUNTAS_EDITADAS_MAX + ' preguntas por reto (' + k + ').');
    /* El motivo también se puede reescribir (si no llega, se conserva el calculado) */
    return { reto: k, preguntas: pr, motivo: typeof x.motivo === 'string' ? textoSeguro_(x.motivo, 120) : null };
  });
  if (preguntasSeguidas_(entrada).length > 20) throw new Error('Como mucho 20 preguntas en total.');
  /* Los costes (PROGRESO, INTENTOS y ENTREGAS) se leen antes del bloqueo: dentro, solo lo justo */
  var costes = {};
  costeRetosAlumno_(a.alu_id, entrada.map(function (x) { return x.reto; })).forEach(function (c) { costes[c.reto] = c; });
  return conBloqueo_(function () {
    var previa = leer_('DEF_ALUMNO').filter(function (r) { return r.def_id === d.def_id && r.alu_id === a.alu_id; })[0];
    if (previa && previa.nota !== '') throw new Error('La defensa de este alumno ya tiene nota: no se cambia la propuesta.');
    var antes = previa ? json_(previa.propuesta, null) : null;
    var porReto = {};
    (antes ? antes.retos : []).forEach(function (r) { porReto[r.reto] = r; });
    var retos = entrada.map(function (x) {
      var b = porReto[x.reto];
      if (!b) {
        var c = costes[x.reto], v = versionDefensa_(x.reto);
        b = { reto: x.reto, lab: c.lab, n: c.n, titulo: v.titulo, version: v.version, titulo_defensa: v.titulo_defensa,
          rol: 'docente', tipo: c.tipo, coste: c.coste, motivo: c.motivo };
      }
      var r = JSON.parse(JSON.stringify(b)); r.preguntas = x.preguntas;
      if (x.motivo !== null && x.motivo !== r.motivo) { r.motivo = x.motivo; r.motivo_editado = true; }
      return r;
    });
    var guardada = { retos: retos, aviso: '', reparto: antes ? antes.reparto : null, creada: antes ? antes.creada : ahora_(), revisada: ahora_() };
    guardarFila_('DEF_ALUMNO', ['def_id', 'alu_id'], { def_id: d.def_id, alu_id: a.alu_id, propuesta: JSON.stringify(guardada),
      retos: JSON.stringify(retos.map(function (r) { return r.reto; })), preguntas: JSON.stringify(preguntasSeguidas_(retos)),
      estrellas: '[]', resultado_retos: JSON.stringify(retos.map(function () { return ''; })), actualizado: ahora_() });
    return guardada;
  });
}
