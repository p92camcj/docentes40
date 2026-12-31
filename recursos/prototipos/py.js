/* Python en el navegador (Pyodide) para los prototipos: carga, módulos propios y ejecución con límite.
   iniciarPy() → promesa · correrPy(codigo, vars) → { out, err, ops, usa } */
const VERSION_PY = '0.26.4';
let motorPy = null, cargaPy = null;
const BASE_PY = `
import sys, json, ast, traceback, types, math
class _Tarda(BaseException): pass
_OPS = []
_USA = {}
_TRAD = {
 'NameError': 'Usas un nombre que Python no conoce. ¿Está mal escrito o falta crearlo?',
 'TypeError': 'Un dato no es del tipo que toca, o a una función le faltan o le sobran datos',
 'AttributeError': 'Esa orden no existe. ¿Está bien escrita?',
 'IndentationError': 'La sangría no cuadra: revisa los espacios al principio de la línea',
 'SyntaxError': 'Error de escritura. ¿Falta un paréntesis, unas comillas o los dos puntos?',
 'ModuleNotFoundError': 'Ese módulo no está en el laboratorio',
 'ImportError': 'Eso no está en el módulo. ¿Está bien escrito?',
 'RecursionError': 'La función se llama a sí misma sin parar: falta la condición para terminar',
 'IndexError': 'Esa posición no existe',
}
def _punto(t): return t if t.endswith('?') else t + '.'
def _correr(codigo, vars_json, limite=600000):
    _OPS.clear(); _USA.clear()
    if 'turtle' in sys.modules: sys.modules['turtle']._nuevo()
    out, n, err = [], [0], ''
    class S:
        def write(s, t): out.append(t); return len(t)
        def flush(s): pass
    def traza(f, ev, a):
        if f.f_code.co_filename != '<tu programa>': return None
        n[0] += 1
        if n[0] > limite: raise _Tarda()
        return traza
    g = {'__name__': '__main__'}; g.update(json.loads(vars_json))
    viejo = sys.stdout; sys.stdout = S()
    info = {'for': 0, 'def': 0, 'recursiva': False, 'ordenes': 0}
    try:
        arbol = ast.parse(codigo, '<tu programa>')
        for x in ast.walk(arbol):
            if isinstance(x, (ast.For, ast.While)): info['for'] += 1
            if isinstance(x, ast.Call): info['ordenes'] += 1
            if isinstance(x, ast.FunctionDef):
                info['def'] += 1
                if any(isinstance(y, ast.Call) and isinstance(y.func, ast.Name) and y.func.id == x.name for y in ast.walk(x)): info['recursiva'] = True
        cod = compile(arbol, '<tu programa>', 'exec')
        sys.settrace(traza); exec(cod, g)
    except _Tarda: err = 'El programa tarda demasiado. ¿Hay un bucle que no termina?'
    except SyntaxError as e:
        k = type(e).__name__; err = 'Línea ' + str(e.lineno) + ': ' + _punto(_TRAD.get(k, k)) + '\\n(' + k + ': ' + str(e.msg) + ')'
    except BaseException as e:
        k = type(e).__name__; l = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == '<tu programa>']
        err = ('Línea ' + str(l[-1]) + ': ' if l else '') + _punto(_TRAD.get(k, k)) + '\\n(' + k + ': ' + str(e) + ')'
    finally:
        sys.settrace(None); sys.stdout = viejo
    return json.dumps({'out': ''.join(out), 'err': err, 'ops': _OPS, 'usa': dict(info, **_USA)})
`;
/* Tortuga propia: las mismas órdenes que turtle, pero apunta los trazos en _OPS y los dibuja la página */
const TORTUGA_PY = `
class _FinTortuga(BaseException): pass
def _crear_turtle():
    m = types.ModuleType('turtle')
    modo = [1.0]
    def col(c):
        if len(c) == 1: c = c[0]
        if isinstance(c, str): return c
        if len(c) != 3 or any(v < 0 or v > modo[0] for v in c): raise ValueError('un color son tres números de 0 a ' + str(int(modo[0])))
        return 'rgb(' + ','.join(str(round(v * 255 / modo[0])) for v in c) + ')'
    class Turtle:
        def __init__(s, *a, **k): s._ini()
        def _ini(s):
            s.x = s.y = s.h = 0.0; s.baja = True; s.g = 1; s.c = s.r = 'black'; s.rell = None
        def _ir(s, x, y):
            x, y = float(x), float(y)
            if s.baja: _OPS.append(['l', s.x, s.y, x, y, s.c, s.g])
            s.x, s.y = x, y
            if s.rell is not None: s.rell[1].append([x, y])
        def forward(s, d): a = math.radians(s.h); s._ir(s.x + d * math.cos(a), s.y + d * math.sin(a))
        def backward(s, d): s.forward(-d)
        def left(s, a): s.h = (s.h + a) % 360
        def right(s, a): s.h = (s.h - a) % 360
        def goto(s, x, y=None):
            if y is None: x, y = x
            s._ir(x, y)
        def setx(s, x): s._ir(x, s.y)
        def sety(s, y): s._ir(s.x, y)
        def setheading(s, a): s.h = a % 360
        def home(s): s._ir(0, 0); s.h = 0.0
        def circle(s, r, extent=None, steps=None):
            if extent is None: extent = 360
            if steps is None: steps = 1 + int(min(11 + abs(r) / 6.0, 59.0) * abs(extent) / 360.0)
            w = extent / steps; l = 2.0 * r * math.sin(math.radians(w / 2))
            if r < 0: l, w = -l, -w
            s.left(w / 2)
            for _ in range(steps): s.forward(l); s.left(w)
            s.left(-w / 2)
        def dot(s, size=None, *c): _OPS.append(['d', s.x, s.y, size or max(s.g + 4, 2 * s.g), col(c) if c else s.c])
        def penup(s): s.baja = False
        def pendown(s): s.baja = True
        def isdown(s): return s.baja
        def pensize(s, w=None):
            if w is None: return s.g
            s.g = w
        def pencolor(s, *c):
            if not c: return s.c
            s.c = col(c)
        def fillcolor(s, *c):
            if not c: return s.r
            s.r = col(c)
        def color(s, *c):
            if not c: return (s.c, s.r)
            if len(c) == 2: s.c, s.r = col(c[:1]), col(c[1:])
            else: s.c = s.r = col(c)
        def begin_fill(s):
            s.rell = ['f', [[s.x, s.y]], s.r]; _OPS.append(s.rell)
        def end_fill(s):
            if s.rell is not None: s.rell[2] = s.r
            s.rell = None
        def write(s, t, *a, **k): _OPS.append(['t', s.x, s.y, str(t), s.c, (k.get('font') or (a[2] if len(a) > 2 else ('', 12)))[1]])
        def position(s): return (s.x, s.y)
        def xcor(s): return s.x
        def ycor(s): return s.y
        def heading(s): return s.h
        def distance(s, x, y=None):
            if y is None: x, y = x
            return math.hypot(x - s.x, y - s.y)
        def towards(s, x, y=None):
            if y is None: x, y = x
            return math.degrees(math.atan2(y - s.y, x - s.x)) % 360
        def clear(s): _OPS.clear()
        def reset(s): _OPS.clear(); s._ini()
        def speed(s, *a): pass
        def hideturtle(s): pass
        def showturtle(s): pass
        def shape(s, *a): pass
        fd = forward; bk = back = backward; lt = left; rt = right; setpos = setposition = goto; seth = setheading
        pu = up = penup; pd = down = pendown; width = pensize; pos = position; ht = hideturtle; st = showturtle
    def bgcolor(*c): _OPS.append(['b', col(c)])
    def colormode(n=None):
        if n is None: return modo[0]
        modo[0] = float(n)
    nada = lambda *a, **k: None
    class Screen:
        pass
    for n, f in dict(bgcolor=bgcolor, colormode=colormode, setup=nada, title=nada, tracer=nada, update=nada, exitonclick=nada, mainloop=nada, done=nada, bye=nada).items():
        setattr(m, n, f); setattr(Screen, n, staticmethod(f))
    una = Turtle()
    for n in dir(Turtle):
        if not n.startswith('_'): setattr(m, n, getattr(una, n))
    m.Turtle = m.Pen = Turtle; m.Screen = Screen
    def nuevo(): una._ini(); modo[0] = 1.0
    m._nuevo = nuevo
    m.__all__ = [n for n in dir(m) if not n.startswith('_')]
    sys.modules['turtle'] = m
_crear_turtle()
`;
/* scikit-learn reducido: solo lo que se usa aquí y con los mismos nombres. El de verdad pesa unos 89 MB por alumno */
const SKLEARN_PY = `
def _crear_sklearn():
    import random
    from collections import Counter
    lista = lambda v: v.tolist() if hasattr(v, 'tolist') else list(v)
    def dist(a, b): return math.sqrt(sum((p - q) ** 2 for p, q in zip(a, b)))
    class KNeighborsClassifier:
        def __init__(s, n_neighbors=5): s.n_neighbors = n_neighbors
        def fit(s, X, y):
            s._X, s._y = lista(X), lista(y)
            if len(s._X) != len(s._y): raise ValueError('X e y tienen que tener los mismos elementos')
            if not s._X: raise ValueError('no hay ejemplos para entrenar')
            s.classes_ = sorted(set(s._y)); _USA['fit'] = 1; return s
        def _vecinos(s, x):
            if not hasattr(s, '_X'): raise ValueError('primero hay que entrenarla con fit')
            if s.n_neighbors > len(s._X): raise ValueError('pides más vecinos que ejemplos hay')
            return sorted((dist(x, q), i) for i, q in enumerate(s._X))[:s.n_neighbors]
        def predict(s, X):
            X = lista(X)
            if X and not hasattr(X[0], '__len__'): raise ValueError('predict espera una lista de dibujos: predict([nuevo])')
            _USA['predict'] = 1; r = []
            for x in X:
                c = Counter(s._y[i] for _, i in s._vecinos(x)); m = max(c.values()); r.append(min(k for k in c if c[k] == m))
            return r
        def score(s, X, y): r = accuracy_score(y, s.predict(X)); _USA['score'] = 1; return r
    def accuracy_score(a, b):
        a, b = lista(a), lista(b); _USA['score'] = 1; return sum(p == q for p, q in zip(a, b)) / len(a)
    def train_test_split(X, y, test_size=0.25, random_state=None):
        X, y = lista(X), lista(y); i = list(range(len(X))); random.Random(random_state).shuffle(i)
        n = math.ceil(len(X) * test_size) if isinstance(test_size, float) else test_size; p, e = i[:n], i[n:]
        return [X[k] for k in e], [X[k] for k in p], [y[k] for k in e], [y[k] for k in p]
    for n, d in {'sklearn': {}, 'sklearn.neighbors': dict(KNeighborsClassifier=KNeighborsClassifier), 'sklearn.model_selection': dict(train_test_split=train_test_split), 'sklearn.metrics': dict(accuracy_score=accuracy_score)}.items():
        m = types.ModuleType(n); m.__dict__.update(d); m.__path__ = []; sys.modules[n] = m
        if '.' in n: setattr(sys.modules['sklearn'], n.split('.')[1], m)
_crear_sklearn()
`;
/* Pillow: show() enseña la imagen en la página, y foto.png ya está creada */
const IMAGEN_PY = `
from PIL import Image as _I, ImageDraw as _D
import base64
def _ver(s, *a, **k):
    im = s.convert('RGB'); _OPS.append(['i', im.width, im.height, base64.b64encode(im.tobytes()).decode()])
_I.Image.show = _ver
_f = _I.new('RGB', (120, 90)); _d = _D.Draw(_f)
for _y in range(90): _d.line([(0, _y), (120, _y)], fill=(255 - _y, 150 + _y // 2, 90 + _y * 3 // 2))
_d.ellipse([78, 12, 100, 34], fill=(255, 244, 190))
_d.polygon([(0, 62), (28, 30), (52, 58), (74, 38), (120, 66), (120, 90), (0, 90)], fill=(70, 74, 120))
_d.rectangle([0, 66, 120, 90], fill=(28, 96, 128))
for _y in range(68, 90, 4): _d.line([(84 - (_y - 66), _y), (94 + (_y - 66), _y)], fill=(255, 214, 150))
_f.save('foto.png')
`;
function iniciarPy() {
  return cargaPy = cargaPy || (async () => { motorPy = await loadPyodide(); motorPy.runPython(BASE_PY + TORTUGA_PY + SKLEARN_PY); })();
}
let conImagen = null;
function iniciarImagen() { return conImagen = conImagen || iniciarPy().then(async () => { await motorPy.loadPackage('pillow'); motorPy.runPython(IMAGEN_PY); }); }
function correrPy(codigo, vars) {
  codigo = codigo.replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
  const f = motorPy.globals.get('_correr'), r = JSON.parse(f(codigo, JSON.stringify(vars || {}))); f.destroy(); return r;
}
/* Editor sencillo: Tab pone 4 espacios e Intro mantiene la sangría (Escape y luego Tab sale del editor) */
function editorPy(t) {
  let salir = false;
  t.addEventListener('keydown', e => {
    if (e.key === 'Escape') { salir = true; return; }
    if (e.key === 'Tab' && !salir && !e.shiftKey) { e.preventDefault(); t.setRangeText('    ', t.selectionStart, t.selectionEnd, 'end'); }
    else if (e.key === 'Enter' && !e.ctrlKey) {
      e.preventDefault(); const l = t.value.slice(0, t.selectionStart).split('\n').pop();
      t.setRangeText('\n' + l.match(/^ */)[0] + (/:\s*$/.test(l) ? '    ' : ''), t.selectionStart, t.selectionEnd, 'end');
    }
    salir = false;
  });
}
