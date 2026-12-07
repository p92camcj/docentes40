/**
 * RetosCoste.gs — Puntos fuertes y débiles de cada alumno, reto a reto.
 *
 * Ordena los retos elegidos (por ejemplo, los de una defensa) de lo que más le costó al alumno a lo que menos,
 * con el motivo en texto («3 intentos y pista 2»). Usa:
 *   - PROGRESO.datos_json: si el reto está superado y qué pistas abrió (pistas[clave] = { n, pen }).
 *   - INTENTOS: los intentos de cada reto y sus puntos. El reto sale de rec_id «lab:índice» o, si rec_id es solo
 *     el lab, de respuesta (JSON con «reto»: índice o id de Python). Puntos de 0 a 1 o de 0 a 10.
 *   - ENTREGAS: en von Neumann y binario, los retos dados por hechos con capturas (sin más datos de lo que costó).
 *   - PROGRESO.nota del lab: solo para desempatar (peor nota del lab, antes).
 *
 * Coste de 0 (fácil) a 1 (no lo ha superado):
 *   sin superar → 1. Superado → 0,4 si abrió la pista 2 antes de superarlo, 0,15 si solo la 1,
 *   + 0,1 por cada intento de más (hasta 3) + 0,2 × (1 − media de puntos de sus intentos); como mucho 0,9.
 * Punto fuerte: superado con coste < 0,2. Punto débil: coste ≥ 0,5.
 */
var COSTE_FUERTE = 0.2, COSTE_DEBIL = 0.5;

/** Puntos de un intento en 0-1 (acepta coma y escala 0-10). null si no hay número. */
function puntosIntento_(v) {
  var t = String(v == null ? '' : v).trim().replace(',', '.');
  if (t === '' || isNaN(Number(t))) return null;
  var n = Number(t); if (n > 1) n = n / 10;
  return Math.max(0, Math.min(1, n));
}

/** «lab:índice» del reto de una fila de INTENTOS, o '' si no se sabe. */
function retoDeIntento_(f) {
  var p = String(f.rec_id || '').split(':'), rec = p[0], cfg = CATALOGO[rec];
  if (!cfg || !cfg.retos) return '';
  var id = p.length > 1 ? p[1] : (json_(f.respuesta, {}) || {}).reto;
  if (id == null || id === '') return '';
  var claves = clavesRetos_(rec), i = claves.indexOf(String(id));
  if (i < 0 && cfg.servidor === 'python' && /^\d+$/.test(String(id)) && Number(id) < claves.length) i = Number(id);
  return i < 0 ? '' : rec + ':' + i;
}

/** Une partes con comas y la última con «y»: ['3 intentos', 'pista 2'] → «3 intentos y pista 2». */
function unirMotivo_(l) {
  return l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1];
}

function coma2_(x) { return String(Math.round(x * 100) / 100).replace('.', ','); }

/**
 * Lo que le costó cada reto a un alumno, del más costoso al más fácil.
 * retos: lista «lab:índice»; si falta, todos los retos de los labs en los que el alumno tiene progreso.
 * Devuelve [{ reto, lab, n, titulo, superado, intentos, pista, coste, tipo ('debil' | 'fuerte' | ''), motivo }].
 * Un alumno sin datos no da error: sus retos salen «sin hacer».
 */
function costeRetosAlumno_(aluId, retos) {
  var progreso = leer_('PROGRESO').filter(function (p) { return p.alu_id === aluId; });
  var intentos = leer_('INTENTOS').filter(function (x) { return x.alu_id === aluId; });
  var entregas = leer_('ENTREGAS').filter(function (x) { return x.alu_id === aluId; });
  if (!retos) {
    retos = [];
    progreso.forEach(function (p) { if (labsConPistas_().indexOf(p.rec_id) >= 0) retos = retos.concat(retosDeLab_(p.rec_id)); });
  }
  var porReto = {};
  intentos.forEach(function (f) { var k = retoDeIntento_(f); if (k) (porReto[k] = porReto[k] || []).push(f); });

  var lista = retos.map(function (k, orden) {
    k = retoSeguro_(k);
    var p = k.split(':'), rec = p[0], i = Number(p[1]), cfg = CATALOGO[rec], clave = clavesRetos_(rec)[i];
    var fila = progreso.filter(function (x) { return x.rec_id === rec; })[0];
    var d = json_(fila && fila.datos_json, {}) || {};
    var pista = d.pistas && d.pistas[clave] ? d.pistas[clave] : null;
    var ent = entregas.filter(function (x) { return x.rec_id === rec; })[0];
    var porEntrega = !!ent && ent.estado === 'completado' && i < (Number(ent.retos) || 0);
    var its = porReto[k] || [], pts = its.map(function (x) { return puntosIntento_(x.puntos); }).filter(function (x) { return x !== null; });
    var media = pts.length ? pts.reduce(function (s, x) { return s + x; }, 0) / pts.length : null;
    var superado = superado_(d, cfg, clave), partes = [], coste;

    if (!superado) {
      coste = 1;
      if (its.length) partes.push('sin superar tras ' + its.length + (its.length === 1 ? ' intento' : ' intentos'));
      else partes.push(pista ? 'sin superar' : 'sin hacer');
      if (pista) partes.push('pista ' + pista.n);
      if (ent && ent.estado !== 'completado') partes.push('capturas sin revisar');
    } else {
      coste = 0;
      if (pista && pista.pen) coste += 0.4; else if (pista && pista.n >= 1) coste += 0.15;
      if (its.length > 1) coste += 0.1 * Math.min(its.length - 1, 3);
      if (media !== null) coste += 0.2 * (1 - media);
      coste = Math.min(0.9, coste);
      if (its.length > 1) partes.push(its.length + ' intentos');
      else if (its.length === 1) partes.push('a la primera');
      /* La pista 1 nunca resta: «después de superarlo» solo tiene sentido con la 2 sin penalizar */
      if (pista) partes.push(pista.pen || pista.n < 2 ? 'pista ' + pista.n : 'pista ' + pista.n + ' después de superarlo');
      if (media !== null && media < 1) partes.push('puntos medios ' + coma2_(media));
      if (porEntrega && !its.length && !pista) partes.push('hecho fuera del aula (capturas)');
      if (!partes.length) partes.push('sin pistas');
    }
    coste = Math.round(coste * 100) / 100;
    return { reto: k, lab: rec, n: i + 1, titulo: (cfg.nombres || [])[i] || 'Reto ' + (i + 1), superado: superado,
      intentos: its.length, pista: pista ? pista.n : 0, coste: coste,
      tipo: coste >= COSTE_DEBIL ? 'debil' : superado && coste < COSTE_FUERTE ? 'fuerte' : '',
      motivo: unirMotivo_(partes), _nota: fila ? Number(String(fila.nota).replace(',', '.')) || 0 : 0, _orden: orden };
  });
  lista.sort(function (a, b) {
    return b.coste - a.coste || b.intentos - a.intentos || a._nota - b._nota || a._orden - b._orden;
  });
  return lista.map(function (x) { delete x._nota; delete x._orden; return x; });
}

/** Para el docente: los retos elegidos de un alumno, del que más le costó al que menos, con el motivo. */
function puntosFuertesDebiles(aluId, retos) {
  exigirDocente_();
  aluId = idSeguro_(aluId);
  if (aluId !== 'DOCENTE' && !leer_('ALUMNADO').some(function (a) { return a.alu_id === aluId; })) throw new Error('Alumno desconocido.');
  if (retos != null && !Array.isArray(retos)) retos = String(retos).split(',').filter(function (x) { return x.trim(); });
  var l = costeRetosAlumno_(aluId, retos || null);
  return { alu_id: aluId, retos: l,
    debiles: l.filter(function (x) { return x.tipo === 'debil'; }).map(function (x) { return x.reto; }),
    fuertes: l.filter(function (x) { return x.tipo === 'fuerte'; }).map(function (x) { return x.reto; }) };
}

/**
 * Para el docente: lo mismo para todo un grupo (solo seudónimos; en el Taller, también las pruebas del docente).
 * Cada alumno con todos los retos de los labs en los que tiene progreso.
 */
function puntosFuertesDebilesGrupo(grupoId) {
  exigirDocente_();
  grupoId = idSeguro_(grupoId);
  var g = leer_('GRUPOS').filter(function (x) { return x.grupo_id === grupoId; })[0];
  if (!g) throw new Error('Grupo desconocido.');
  var ids = leer_('ALUMNADO').filter(function (a) { return a.grupo_id === grupoId && a.activo !== 'no'; }).map(function (a) { return a.alu_id; });
  if (g.es_taller === 'sí') ids.push('DOCENTE');
  return ids.map(function (id) {
    var l = costeRetosAlumno_(id, null);
    return { alu_id: id, retos: l.length, debiles: l.filter(function (x) { return x.tipo === 'debil'; }).length,
      fuertes: l.filter(function (x) { return x.tipo === 'fuerte'; }).length,
      mas_costosos: l.filter(function (x) { return x.superado; }).slice(0, 3).map(function (x) { return { reto: x.reto, coste: x.coste, motivo: x.motivo }; }) };
  });
}
