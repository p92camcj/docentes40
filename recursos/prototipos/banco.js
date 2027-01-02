/* Banco de peces: la simulación corre en Python (Pyodide) con las funciones del alumnado y la página solo la dibuja.
   Necesita py.js: usa su revisión del código (_revisa) y su lista de lo que no se puede usar.
   iniciarBanco() → promesa · Acuario({ … }) → un acuario en pantalla · pyBanco.prueba / medidas / ensaya → para corregir */
const BANCO_PY = `
import random
_PERMITIDOS = ('math', 'random')
_TRAD['ZeroDivisionError'] = 'Divides entre cero. ¿Qué pasa si el pez no tiene vecinos?'
_TRAD['AttributeError'] = 'Ese dato no existe. Un pez tiene x, y, vx, vy, color, numero y dato'
_TRAD['UnboundLocalError'] = 'Usas una variable antes de darle un valor'
_ANCHO, _ALTO, _LIMITE = 600, 400, 120000
_REGLAS = {'separar': 1, 'alinear': 1, 'acercar': 1, 'mi_regla': 1, 'huir': 2, 'avanzar': 0}

class _Pez:
    __slots__ = ('x', 'y', 'vx', 'vy', 'color', 'numero', 'dato')
    def __init__(s, x, y, vx, vy, color='gold', numero=0, dato=0):
        s.x, s.y, s.vx, s.vy, s.color, s.numero, s.dato = x, y, vx, vy, color, numero, dato
    def __repr__(s): return 'pez ' + str(s.numero) + ' en (' + str(round(s.x)) + ', ' + str(round(s.y)) + ')'
def _copia(p): return _Pez(p.x, p.y, p.vx, p.vy, p.color, p.numero, p.dato)
def _distancia(a, b): return math.hypot(a.x - b.x, a.y - b.y)

# Las reglas de serie: las que usa un reto cuando no las escribe el alumnado
def _separar(pez, vecinos):
    for o in vecinos:
        if _distancia(pez, o) < 20:
            pez.vx += (pez.x - o.x) * 0.05; pez.vy += (pez.y - o.y) * 0.05
def _alinear(pez, vecinos):
    n = len(vecinos)
    if n:
        pez.vx += (sum(o.vx for o in vecinos) / n - pez.vx) * 0.1; pez.vy += (sum(o.vy for o in vecinos) / n - pez.vy) * 0.1
def _acercar(pez, vecinos):
    n = len(vecinos)
    if n:
        pez.vx += (sum(o.x for o in vecinos) / n - pez.x) * 0.005; pez.vy += (sum(o.y for o in vecinos) / n - pez.y) * 0.005
def _huir(pez, t):
    d = _distancia(pez, t)
    if 0 < d < 100: pez.vx += (pez.x - t.x) / d; pez.vy += (pez.y - t.y) / d
def _avanzar(pez): pez.x += pez.vx; pez.y += pez.vy
_SERIE = {'separar': _separar, 'alinear': _alinear, 'acercar': _acercar, 'huir': _huir, 'avanzar': _avanzar}

class _Banco: pass
_VIVO = [None]
_vueltas = [0]
def _vuelta():
    _vueltas[0] += 1
    if _vueltas[0] > _LIMITE: raise _Tarda()
class _Contador(ast.NodeTransformer):
    def _pon(s, n):
        s.generic_visit(n); n.body.insert(0, ast.copy_location(ast.Expr(ast.Call(ast.Name('_vuelta', ast.Load()), [], [])), n.body[0])); return n
    visit_For = visit_While = visit_FunctionDef = _pon
def _rango(*a):
    r = range(*a)
    if len(r) > 100000: raise ValueError('demasiadas vueltas')
    return r
def _dice(e):
    if isinstance(e, _Tarda): return 'El programa tarda demasiado. ¿Hay un bucle que no termina?'
    if isinstance(e, _NoVale):
        m = e.args[1]
        if 'no está en el laboratorio' in m: m = m.split(' no está')[0] + ' no está en el laboratorio. Hay: math y random'
        return 'Línea ' + str(e.args[0]) + ': ' + _punto(m)
    k = type(e).__name__
    if isinstance(e, SyntaxError): return 'Línea ' + str(e.lineno) + ': ' + _punto(_TRAD.get(k, _TRAD['SyntaxError'])) + '\\n(' + k + ': ' + str(e.msg) + ')'
    l = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == '<tu programa>']
    return ('Línea ' + str(l[-1]) + ': ' if l else '') + _punto(_TRAD.get(k, k)) + '\\n(' + k + ': ' + str(e) + ')'
def _numero(v): return isinstance(v, (int, float)) and not isinstance(v, bool) and math.isfinite(v)

def _carga(codigo, hechas):
    """Ejecuta el programa y se queda con sus variables y funciones"""
    b = _Banco(); b.out, b.medidas, b.f = [], [], {}; _vueltas[0] = 0
    def escribe(*a, sep=' ', end='\\n', **k):
        if len(b.out) < 200: b.out.append((sep.join(str(v) for v in a) + end)[:500])
    def medir_orden(vista):
        if not _numero(vista) or not 0 <= vista <= 300: raise ValueError('la vista va de 0 a 300')
        if len(b.medidas) >= 20: raise ValueError('como mucho 20 medidas por programa')
        r = _orden(float(vista)); b.medidas.append([vista, r]); return r
    arbol = ast.parse(codigo, '<tu programa>'); _revisa(arbol)
    b.nombres = [n.name for n in arbol.body if isinstance(n, ast.FunctionDef)]
    b.for_ = any(isinstance(n, ast.For) for n in ast.walk(arbol))
    arbol = ast.fix_missing_locations(_Contador().visit(arbol))
    g = {'__name__': '__main__', '_vuelta': _vuelta, 'range': _rango, 'print': escribe, 'distancia': _distancia, 'medir_orden': medir_orden, 'PECES': 40, 'VISTA': 60, 'VELOCIDAD': 3, 'ANCHO': _ANCHO, 'ALTO': _ALTO}
    exec(compile(arbol, '<tu programa>', 'exec'), g)
    for n, a, z in (('PECES', 1, 80), ('VISTA', 0, 300), ('VELOCIDAD', 0.5, 8)):
        if not _numero(g[n]) or not a <= g[n] <= z: raise ValueError(n + ' tiene que ser un número de ' + str(a) + ' a ' + str(z))
    b.n, b.vista, b.vel = int(g['PECES']), g['VISTA'], g['VELOCIDAD']
    for n in _REGLAS:
        if n in b.nombres and callable(g.get(n)): b.f[n] = g[n]
        elif n in hechas and n in _SERIE: b.f[n] = _SERIE[n]
    return b
def _nace(i, v, az):
    a = az.random() * 2 * math.pi; return _Pez(az.uniform(40, _ANCHO - 40), az.uniform(40, _ALTO - 40), math.cos(a) * v, math.sin(a) * v, numero=i)
def _mira(p):
    for c in ('x', 'y', 'vx', 'vy'):
        if not _numero(getattr(p, c)): raise ValueError('pez.' + c + ' ha dejado de ser un número')
def _paso(b, tib):
    """Un paso de la simulación. Cada regla ve a los vecinos como estaban al empezar el paso"""
    _vueltas[0] = 0; fotos = [_copia(p) for p in b.peces]; f, v2, az = b.f, b.vista ** 2, b.az
    grupo = [(n, f[n]) for n in ('separar', 'alinear', 'acercar', 'mi_regla') if n in f]
    for i, p in enumerate(b.peces):
        if grupo:
            x, y = p.x, p.y; cerca = [o for j, o in enumerate(fotos) if j != i and (o.x - x) ** 2 + (o.y - y) ** 2 <= v2]
            for n, r in grupo:
                if n == 'mi_regla':
                    a = (p.x, p.y, p.vx, p.vy, p.color, p.dato); r(p, cerca)
                    if a != (p.x, p.y, p.vx, p.vy, p.color, p.dato): b.propia += 1
                else: r(p, cerca)
        if tib is not None and 'huir' in f: f['huir'](p, tib)
        _mira(p)
        if p.x < 45: p.vx += 0.35
        elif p.x > _ANCHO - 45: p.vx -= 0.35
        if p.y < 45: p.vy += 0.35
        elif p.y > _ALTO - 45: p.vy -= 0.35
        g = az.uniform(-0.12, 0.12); p.vx, p.vy = p.vx - p.vy * g, p.vy + p.vx * g
        s = math.hypot(p.vx, p.vy) or 0.001
        k = b.vel / s if s > b.vel else b.vel * 0.5 / s if s < b.vel * 0.5 else 1
        p.vx *= k; p.vy *= k
        if 'avanzar' in f: f['avanzar'](p); _mira(p)
        p.x = min(_ANCHO - 6, max(6, p.x)); p.y = min(_ALTO - 6, max(6, p.y)); p.color = str(p.color)[:20]

def _medidas(ps):
    """Lo que se ve, en números: orden (0 a 100), hueco al más cercano y peces en el grupo más grande"""
    n = len(ps); o = math.hypot(sum(p.vx / (math.hypot(p.vx, p.vy) or 1) for p in ps), sum(p.vy / (math.hypot(p.vx, p.vy) or 1) for p in ps)) / n * 100
    h = sum(min((_distancia(p, q) for q in ps if q is not p), default=0) for p in ps) / n
    quedan, mayor = set(range(n)), 0
    while quedan:
        cola, t = [quedan.pop()], 0
        while cola:
            a = cola.pop(); t += 1; c = [j for j in quedan if _distancia(ps[a], ps[j]) < 45]; quedan.difference_update(c); cola += c
        mayor = max(mayor, t)
    return [o, h, mayor / n * 100]
def _corre_solo(b, pasos, semilla, cada=10):
    b.az = random.Random(semilla); b.peces = [_nace(i, b.vel, b.az) for i in range(b.n)]; b.propia = 0; m = []
    for t in range(pasos):
        _paso(b, _Pez(300 + 200 * math.cos(t / 40), 200 + 120 * math.sin(t / 27), 0, 0))
        if t >= pasos / 2 and t % cada == 0: m.append(_medidas(b.peces))
    return [round(sum(c) / len(c), 1) for c in zip(*m)]
def _orden(vista):
    """Banco de 30 peces con las tres reglas de serie: media de tres simulaciones. Los bordes se tocan, para que no molesten las paredes"""
    W, H, V, N, tot, v2 = 400, 400, 3, 30, 0, vista * vista
    for sem in (1, 2, 3):
        az = random.Random(sem); P = [[az.random() * W, az.random() * H, math.cos(a) * V, math.sin(a) * V] for a in [az.random() * 6.2832 for _ in range(N)]]; suma = k = 0
        for t in range(220):
            A = [[0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0] for _ in P]
            for i in range(N):
                p, a = P[i], A[i]
                for j in range(i + 1, N):
                    q = P[j]; dx = q[0] - p[0]; dy = q[1] - p[1]
                    if dx > 200: dx -= W
                    elif dx < -200: dx += W
                    if dy > 200: dy -= H
                    elif dy < -200: dy += H
                    d = dx * dx + dy * dy
                    if d > v2: continue
                    b = A[j]; a[0] += 1; b[0] += 1; a[1] += q[2]; a[2] += q[3]; b[1] += p[2]; b[2] += p[3]; a[3] += dx; a[4] += dy; b[3] -= dx; b[4] -= dy
                    if d < 400: a[5] -= dx * 0.05; a[6] -= dy * 0.05; b[5] += dx * 0.05; b[6] += dy * 0.05
            sx = sy = 0
            for p, a in zip(P, A):
                x, y, n = p[2], p[3], a[0]
                if n: x += (a[1] / n - x) * 0.1 + a[3] / n * 0.005 + a[5]; y += (a[2] / n - y) * 0.1 + a[4] / n * 0.005 + a[6]
                g = az.uniform(-0.3, 0.3); x, y = x - y * g, y + x * g; s = math.hypot(x, y) or 1; p[2], p[3] = x / s * V, y / s * V
                p[0] = (p[0] + p[2]) % W; p[1] = (p[1] + p[3]) % H; sx += x / s; sy += y / s
            if t >= 160: suma += math.hypot(sx, sy) / N; k += 1
        tot += suma / k
    return round(tot / 3 * 100)

def _foto_banco(b, extra=None):
    r = {'p': [[round(p.x, 1), round(p.y, 1), round(p.vx, 2), round(p.vy, 2), p.color] for p in b.peces]}
    if extra: r.update(extra)
    return json.dumps(r)
def _bp_carga(codigo, hechas, conserva, semilla):
    try:
        b = _carga(codigo, json.loads(hechas)); b.propia = 0; v = _VIVO[0]; b.az = random.Random(semilla); b.peces = []
        if conserva and v is not None:
            b.peces = v.peces[:b.n]; b.az = v.az
        while len(b.peces) < b.n: b.peces.append(_nace(len(b.peces), b.vel, b.az))
        _VIVO[0] = b; return _foto_banco(b, {'out': ''.join(b.out), 'med': b.medidas, 'n': b.n, 'vista': b.vista, 'vel': b.vel})
    except BaseException as e: return json.dumps({'err': _dice(e)})
def _bp_paso(tx, ty):
    b = _VIVO[0]; n = len(b.out)
    try: _paso(b, None if tx < -900 else _Pez(tx, ty, 0, 0))
    except BaseException as e: return json.dumps({'err': _dice(e)})
    return _foto_banco(b, {'out': ''.join(b.out)} if len(b.out) != n else None)
def _bp_prueba(codigo, solucion, hechas, pruebas):
    """Compara lo que hace cada función con lo que hace la de la solución, caso a caso"""
    try: b = _carga(codigo, [])
    except BaseException as e: return json.dumps({'err': _dice(e)})
    s = _carga(solucion, []); r = []
    def una(f, c):
        p = _Pez(*c['pez'], numero=c.get('numero', 0)); otros = [_Pez(*o, numero=i + 1) for i, o in enumerate(c.get('otros', []))]; _vueltas[0] = 0; t = _REGLAS[c['f']]
        f(*([p] if t == 0 else [p, otros] if t == 1 else [p, otros[0]])); _mira(p); return [p.x, p.y, p.vx, p.vy, str(p.color)]
    for c in json.loads(pruebas):
        x = {}
        if c['f'] not in b.f: x['falta'] = c['f']
        else:
            try: x['a'] = una(b.f[c['f']], c)
            except BaseException as e: x['err'] = _dice(e)
        x['b'] = una(s.f[c['f']], c) if c['f'] in s.f else None; r.append(x)
    return json.dumps({'r': r, 'n': b.n, 'vista': b.vista, 'vel': b.vel, 'sn': s.n, 'svista': s.vista, 'svel': s.vel, 'med': b.medidas, 'for': b.for_, 'nombres': b.nombres, 'out': ''.join(b.out)})
def _bp_ensaya(codigo, hechas, pasos, semilla):
    try: b = _carga(codigo, json.loads(hechas)); m = _corre_solo(b, pasos, semilla); return json.dumps({'m': m, 'propia': b.propia})
    except BaseException as e: return json.dumps({'err': _dice(e)})
`;
let cargaBanco = null;
const pyBanco = (f, ...a) => { const g = motorPy.globals.get(f), r = JSON.parse(g(...a)); g.destroy(); return r; };
const limpiaPy = c => String(c).replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
function iniciarBanco() { return cargaBanco = cargaBanco || iniciarPy().then(() => { motorPy.runPython(BANCO_PY); }).catch(e => { cargaBanco = null; throw e; }); }

/* ---------- El acuario en pantalla ----------
   o: { codigo(): texto, hechas: [reglas de serie], tiburon: bool, alError(texto), alSalir(texto) } */
let ACUARIO_ACTIVO = null;
function Acuario(o) {
  const W = 600, H = 400, PASO = 1000 / 30, cv = el('canvas', 'acuario'), c = cv.getContext('2d'), quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cv.width = W * 2; cv.height = H * 2; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Acuario con el banco de peces');
  const btn = boton('Pausa', () => { nada ? para() : sigue(); }), cuenta = el('span', 'peq suave'); let nada = false, an = 0, antes = null, ahora = null, t0 = 0, media = 0, tib = { x: -60, y: 200, dx: 1, dy: 0, meta: null }, tpaso = 0, tam = 1, listo = false, cod = null;
  const burbujas = Array.from({ length: 16 }, (_, i) => ({ x: (i * 137) % W, y: (i * 89) % H, r: 1 + i % 3, v: .25 + (i % 5) * .09 }));
  function carga(conserva) {
    cod = o.codigo(); const r = pyBanco('_bp_carga', limpiaPy(cod), JSON.stringify(o.hechas || ['avanzar']), !!conserva && ACUARIO_ACTIVO === yo, 7); ACUARIO_ACTIVO = yo;
    if (r.err) { falla(r.err); return r; } if (!conserva) { tib.x = -60; tib.y = 200; tib.meta = null; tpaso = 0; } listo = true; antes = ahora = r; o.alError && o.alError(''); o.alSalir && o.alSalir(r.out, r.med); cuenta.textContent = r.n + (r.n === 1 ? ' pez' : ' peces'); pinta(0); return r;
  }
  function falla(t) { listo = false; para(); o.alError && o.alError(t); }
  function para() { nada = false; btn.textContent = 'Nadar'; cancelAnimationFrame(an); }
  function sigue() { if (ACUARIO_ACTIVO !== yo || !listo) { if (carga().err) return; } nada = true; btn.textContent = 'Pausa'; t0 = performance.now(); cancelAnimationFrame(an); an = requestAnimationFrame(cuadro); }
  function mueveTiburon() {
    if (!o.tiburon) return; tpaso++; const m = tib.meta || { x: 300 + 250 * Math.cos(tpaso / 70), y: 200 + 140 * Math.sin(tpaso / 43) }, dx = m.x - tib.x, dy = m.y - tib.y, d = Math.hypot(dx, dy) || 1, v = Math.min(3.4, d * .12); tib.px = tib.x; tib.py = tib.y; tib.x += dx / d * v; tib.y += dy / d * v; if (v > .3) { tib.dx += (dx / d - tib.dx) * .15; tib.dy += (dy / d - tib.dy) * .15; }
  }
  function cuadro(t) {
    if (!nada) return; if (!cv.isConnected) { para(); return; } an = requestAnimationFrame(cuadro); if (!cv.offsetParent) { t0 = t; return; }
    if (ACUARIO_ACTIVO !== yo) { if (carga().err) return; }
    let n = 0; while (t - t0 >= PASO && n < 2) { const a = performance.now(); mueveTiburon(); const r = pyBanco('_bp_paso', o.tiburon ? tib.x : -999, tib.y); if (r.err) { falla(r.err); return; } antes = ahora; ahora = r; if (r.out && o.alSalir) o.alSalir(r.out); t0 += PASO; n++; media = media * .9 + (performance.now() - a) * .1; } if (t - t0 > PASO * 2) t0 = t; pinta(Math.min(1, (t - t0) / PASO), t);
  }
  function agua(t) {
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c86a8'); g.addColorStop(.45, '#0d4f78'); g.addColorStop(1, '#06233f'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) { const x = 60 + i * 125 + Math.sin(t / 2600 + i * 2) * 22, a = .05 + .025 * Math.sin(t / 1700 + i), h = c.createLinearGradient(0, 0, 0, H * .85); h.addColorStop(0, 'rgba(190,240,255,' + a * 2 + ')'); h.addColorStop(1, 'rgba(190,240,255,0)'); c.fillStyle = h; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 34, 0); c.lineTo(x - 40, H); c.lineTo(x - 130, H); c.fill(); }
    c.strokeStyle = 'rgba(220,245,255,.35)'; c.lineWidth = .8; for (const b of burbujas) { const y = ((b.y - t * b.v / 16) % H + H) % H; c.beginPath(); c.arc(b.x + Math.sin(t / 900 + b.y) * 4, y, b.r, 0, 7); c.stroke(); }
  }
  /* Un pez mirando a la derecha; la cola se mueve más cuanto más rápido va */
  function pez(x, y, vx, vy, color, t, i) {
    const s = tam * (.9 + (i * 7 % 5) * .05), co = Math.sin(t / (70 + 90 / (1 + Math.hypot(vx, vy))) + i * 1.7) * 2.6; c.save(); c.translate(x, y); c.rotate(Math.atan2(vy, vx)); c.scale(s, vx < 0 ? -s : s); c.fillStyle = 'gold'; c.fillStyle = color;
    c.beginPath(); c.moveTo(-6, 0); c.quadraticCurveTo(-9, co * .5, -13, -4 + co); c.quadraticCurveTo(-10.5, co * .7, -13, 4 + co); c.quadraticCurveTo(-9, co * .5, -6, 0); c.fill();
    c.beginPath(); c.moveTo(9, 0); c.quadraticCurveTo(3, -5.2, -8, co * .3 - .6); c.quadraticCurveTo(-8.6, co * .3, -8, co * .3 + .6); c.quadraticCurveTo(3, 5.2, 9, 0); c.fill();
    c.globalAlpha = .28; c.fillStyle = '#04182c'; c.beginPath(); c.moveTo(9, 0); c.quadraticCurveTo(3, -5.2, -8, co * .3 - .6); c.quadraticCurveTo(2, -1.5, 9, 0); c.fill(); c.globalAlpha = 1; c.fillStyle = '#071a2b'; c.beginPath(); c.arc(5.4, -.9, .95, 0, 7); c.fill(); c.restore();
  }
  function tiburon(t, q) {
    const x = (tib.px ?? tib.x) + (tib.x - (tib.px ?? tib.x)) * q, y = (tib.py ?? tib.y) + (tib.y - (tib.py ?? tib.y)) * q, co = Math.sin(t / 210) * 5; c.save(); c.translate(x, y); c.rotate(Math.atan2(tib.dy, tib.dx)); c.scale(1.25, tib.dx < 0 ? -1.25 : 1.25); c.fillStyle = '#a9bccb';
    c.beginPath(); c.moveTo(34, 0); c.quadraticCurveTo(14, -13, -24, co * .3 - 2); c.lineTo(-40, -12 + co); c.quadraticCurveTo(-34, co, -37, 9 + co); c.lineTo(-24, co * .3 + 2); c.quadraticCurveTo(12, 12, 34, 0); c.fill(); c.beginPath(); c.moveTo(6, -8); c.lineTo(-4, -20); c.lineTo(-8, -7); c.fill(); c.beginPath(); c.moveTo(8, 6); c.lineTo(-6, 17); c.lineTo(-3, 6); c.fill();
    c.fillStyle = '#e9f1f6'; c.beginPath(); c.moveTo(34, 0); c.quadraticCurveTo(12, 12, -20, co * .3 + 2); c.quadraticCurveTo(10, 4, 34, 0); c.fill(); c.fillStyle = '#071a2b'; c.beginPath(); c.arc(23, -2.5, 1.5, 0, 7); c.fill(); c.strokeStyle = '#4b6274'; c.lineWidth = .9; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(13 - i * 3, -3); c.lineTo(12 - i * 3, 3); c.stroke(); } c.restore();
  }
  function pinta(q, t) {
    if (!ahora || !ahora.p) return; t = t || performance.now(); const e = cv.width / W; c.setTransform(e, 0, 0, e, 0, 0); agua(t); tam = cv.clientWidth && cv.clientWidth < 480 ? 1.25 : 1;
    ahora.p.forEach((p, i) => { const a = antes.p[i] || p; pez(a[0] + (p[0] - a[0]) * q, a[1] + (p[1] - a[1]) * q, p[2], p[3], p[4], t, i); }); if (o.tiburon) tiburon(t, q);
  }
  const punto = e => { const r = cv.getBoundingClientRect(); tib.meta = { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; };
  cv.addEventListener('pointerdown', e => { if (o.tiburon) punto(e); }); cv.addEventListener('pointermove', e => { if (o.tiburon && e.pointerType === 'mouse') punto(e); }); cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') tib.meta = null; });
  const yo = { caja: el('div', 'acuario-caja', cv, el('div', 'fila', btn, boton('Empezar otra vez', () => { if (!carga().err) sigue(); }), cuenta)), carga, sigue, para, o, pon: conserva => { const r = carga(conserva); if (!r.err && !quieto && !nada) sigue(); else if (r.err === undefined && nada) { cancelAnimationFrame(an); an = requestAnimationFrame(cuadro); } return r; }, quita: () => { para(); listo = false; }, ms: () => media, estado: () => ahora };
  btn.textContent = 'Nadar'; return yo;
}
