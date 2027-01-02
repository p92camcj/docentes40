/* Ejecuta un programa de Python anotando cada línea: qué toca, qué valen las variables y qué se ha escrito */
const TRAZADOR_PY = `
import sys, json, ast
class _Fin(BaseException): pass
class _NoVale(Exception): pass
_AYUDA = {'NameError': 'Usas un nombre que aún no existe. ¿Está mal escrito o falta crearlo?', 'TypeError': 'Un dato no es del tipo que toca. ¿Falta un int() o un str()?', 'ValueError': 'Ese dato no se puede convertir', 'IndexError': 'Esa posición no existe en la lista', 'KeyError': 'Esa clave no está en el diccionario', 'ZeroDivisionError': 'No se puede dividir entre cero', 'IndentationError': 'La sangría no cuadra: revisa los espacios del principio', 'SyntaxError': 'Está mal escrita. ¿Falta un paréntesis, unas comillas o los dos puntos?', 'AttributeError': 'Esa orden no existe. ¿Está bien escrita?', 'RecursionError': 'La función se llama a sí misma sin parar'}
def _rep(v, n=60):
    try: r = repr(v)
    except Exception: r = '(muy grande)'
    return r if len(r) <= n else r[:n] + '…'
def _val(v, n=0):
    t = type(v).__name__
    if n < 2 and isinstance(v, (list, tuple)): return {'t': t, 'e': [_val(x, n + 1) for x in v[:24]], 'n': len(v)}
    if n < 2 and isinstance(v, dict): return {'t': t, 'd': [[_rep(k, 20), _val(x, n + 1)] for k, x in list(v.items())[:16]]}
    return {'t': t, 'r': _rep(v)}
class _Pon(ast.NodeTransformer):
    def __init__(s, v): s.v = v
    def visit_Name(s, x):
        v = s.v.get(x.id)
        return ast.Constant(v) if isinstance(x.ctx, ast.Load) and isinstance(v, (bool, int, float, str)) and len(_rep(v)) < 25 else x
def _con(nodo, v):
    try: return ast.unparse(_Pon(v).visit(ast.parse(ast.unparse(nodo), mode='eval').body))
    except Exception: return ''
def _trazar(codigo, entradas, limite=600):
    datos = list(json.loads(entradas)); pasos = []; out = []; err = None; corte = False; lineas = {}; usa = []
    def escribe(t):
        if sum(map(len, out)) < 6000: out.append(str(t))
    class S:
        def write(s, t): escribe(t); return len(t)
        def flush(s): pass
    def pide(m=''):
        escribe(m)
        if not datos: raise _NoVale('el programa pide un dato más y no queda ninguno en «Datos de entrada»')
        d = datos.pop(0); escribe(d + '\\n'); return d
    def visibles(d): return {k: v for k, v in d.items() if not k.startswith('_') and isinstance(v, (bool, int, float, str, list, tuple, dict, set, type(None)))}
    def anota(f, linea, k):
        v = visibles(f.f_locals); x = lineas.get(linea); p = {'l': linea, 'k': k, 'o': sum(map(len, out)), 'v': {a: _val(b) for a, b in v.items()}}
        if f.f_code.co_name != '<module>': p['f'] = f.f_code.co_name; p['g'] = {a: _val(b) for a, b in visibles(f.f_globals).items()}
        if x is not None and k == 'line':
            p['k'] = type(x).__name__
            if isinstance(x, (ast.If, ast.While)): p['x'] = [ast.unparse(x.test), _con(x.test, v)]; p['b'] = x.body[0].lineno
            elif isinstance(x, ast.For): p['x'] = [ast.unparse(x.target), ast.unparse(x.iter)]; p['b'] = x.body[0].lineno
            elif isinstance(x, (ast.Assign, ast.AugAssign, ast.Return)) and x.value is not None:
                n = x if not isinstance(x, ast.AugAssign) else ast.BinOp(x.target, x.op, x.value)
                e = n.value if isinstance(n, (ast.Assign, ast.Return)) else n
                if isinstance(x, ast.AugAssign): e = ast.parse(ast.unparse(e), mode='eval').body
                p['x'] = [ast.unparse(x.targets[0] if isinstance(x, ast.Assign) else x.target) if not isinstance(x, ast.Return) else '', ast.unparse(e), _con(e, v)]
            elif isinstance(x, ast.FunctionDef): p['x'] = [x.name]
        pasos.append(p)
    def traza(f, ev, a):
        if f.f_code.co_filename != '<tu programa>' or (f.f_code.co_name[0] == '<' and f.f_code.co_name != '<module>'): return None
        if len(pasos) >= limite: raise _Fin()
        if ev == 'line': anota(f, f.f_lineno, 'line')
        return traza
    viejo = sys.stdout
    try:
        arbol = ast.parse(codigo, '<tu programa>')
        for x in ast.walk(arbol):
            if isinstance(x, ast.stmt): lineas.setdefault(x.lineno, x)
            if isinstance(x, (ast.Import, ast.ImportFrom)):
                for m in ([a.name for a in x.names] if isinstance(x, ast.Import) else [x.module or '']):
                    if m not in ('math', 'random', 'datetime'): raise _NoVale('aquí solo están los módulos math, random y datetime')
            if (isinstance(x, ast.Name) and x.id.startswith('__')) or (isinstance(x, ast.Attribute) and x.attr.startswith('_')): raise _NoVale('no se pueden usar nombres que empiezan por guion bajo')
            if isinstance(x, ast.Name) and x.id in ('eval', 'exec', 'open', 'compile', 'getattr', 'globals', 'locals', 'vars'): raise _NoVale('aquí no se puede usar ' + x.id)
            if isinstance(x, ast.FunctionDef): usa.append(x.name)
        import random; random.seed(7)
        g = {'__name__': '__main__', 'input': pide}; cod = compile(arbol, '<tu programa>', 'exec'); sys.stdout = S(); sys.settrace(traza); exec(cod, g); sys.settrace(None)
        pasos.append({'l': 0, 'k': 'fin', 'o': sum(map(len, out)), 'v': {a: _val(b) for a, b in visibles(g).items()}})
    except _Fin: corte = True
    except SyntaxError as e: err = 'Línea ' + str(e.lineno) + ': ' + _AYUDA.get(type(e).__name__, 'está mal escrita') + '.\\n(' + type(e).__name__ + ')'
    except _NoVale as e: err = str(e)[0].upper() + str(e)[1:] + '.'
    except BaseException as e:
        k = type(e).__name__; err = ('Línea ' + str(pasos[-1]['l']) + ': ' if pasos else '') + _AYUDA.get(k, k) + '.\\n(' + k + ': ' + str(e)[:150] + ')'
    finally: sys.settrace(None); sys.stdout = viejo
    return json.dumps({'pasos': pasos, 'out': ''.join(out), 'err': err, 'corte': corte, 'funciones': usa})
`;
/* Ejemplos del visor: [nombre, programa, datos de entrada]. Sus trazas ya vienen hechas (trazas.js), sin esperar a que cargue Python */
const EJEMPLOS_PY = {
  cuenta: ['Cuenta atrás (while)', 'n = 3\nwhile n > 0:\n    print(n)\n    n = n - 1\nprint("¡Despegue!")', []],
  suma: ['Sumar una lista (for)', 'notas = [7, 4, 9]\ntotal = 0\nfor nota in notas:\n    total = total + nota\nmedia = total / len(notas)\nprint("Media:", media)', []],
  mayor: ['Buscar el mayor', 'datos = [12, 30, 8, 41, 5]\nmayor = datos[0]\ni = 1\nwhile i < len(datos):\n    if datos[i] > mayor:\n        mayor = datos[i]\n    i = i + 1\nprint(mayor)', []],
  cesar: ['Cifrado César', 'letras = "abcdefghijklmnopqrstuvwxyz"\nmensaje = "sol"\nclave = 3\ncifrado = ""\nfor letra in mensaje:\n    lugar = letras.index(letra)\n    nuevo = (lugar + clave) % 26\n    cifrado = cifrado + letras[nuevo]\nprint(cifrado)', []],
  funcion: ['Una función', 'def precio(n):\n    if n >= 10:\n        return n * 2\n    return n * 3\n\na = precio(4)\nb = precio(12)\nprint(a + b)', []],
  ordena: ['Ordenar (burbuja)', 'v = [5, 2, 4, 1]\nfor vuelta in range(3):\n    for i in range(3):\n        j = i + 1\n        if v[i] > v[j]:\n            v[i], v[j] = v[j], v[i]\nprint(v)', []],
  binario: ['Pasar a binario', 'n = int(input("Número: "))\nbits = ""\nwhile n > 0:\n    resto = n % 2\n    bits = str(resto) + bits\n    n = n // 2\nprint(bits)', ['13']]
};
