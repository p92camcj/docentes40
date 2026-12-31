/**
 * DefensasGuia.gs — Ayuda para el docente al puntuar las preguntas de la defensa (solo docente: nunca va al alumnado).
 *
 * Por cada reto de la defensa: la solución de referencia de la versión que defiende (el gemelo si lo hay) y, por cada
 * pregunta, lo que el alumno debería contestar. Las preguntas se reconocen por su texto (las de las plantillas de
 * DefensasPropuesta.gs); una pregunta escrita o cambiada a mano no lleva guía, pero el reto sigue con su solución.
 * Las soluciones son las de los retos gemelos de cada lab (GEMELOS.sol) y, en von Neumann (sin gemelos), las del original.
 */

var SOLUCIONES_DEFENSA = {
  linux: [
    'pwd\nls\ncd Descargas\nls',
    'mkdir -p clase/apuntes   (o mkdir clase y mkdir clase/apuntes)',
    'echo "Me gusta la terminal" > ~/clase/frase.txt\ncat ~/clase/frase.txt',
    'cp ~/Documentos/horario.txt ~/copias/',
    'mv ~/Descargas/foto2.jpg ~/Escritorio/sierra.jpg',
    'rm -r ~/Escritorio/temporal\nrm ~/Descargas/instalador.deb',
    'touch ../../../Escritorio/tareas.txt   (tres .. suben de temas a clase, a Documentos y a ~)',
    'mkdir -p juego/sonidos juego/niveles juego/sprites\ntouch juego/main.py juego/niveles/nivel1.txt',
    'ls -a ~/caja\ncat ~/caja/.<el oculto>.txt\necho <contraseña> > ~/clave.txt',
    'head -n 4 ~/Documentos/tareas.txt > ~/inicio.txt\ntail -n 3 ~/Documentos/tareas.txt > ~/fin.txt',
    'wc -l ~/Música/canciones.txt   y   echo <número> > ~/total.txt\n(o de una vez: wc -l < ~/Música/canciones.txt > ~/total.txt)',
    'grep examen ~/Documentos/mensajes.txt > ~/examenes.txt',
    'echo "Revisar el correo" >> ~/agenda.txt',
    'sort ~/Documentos/animales.txt | tail -n 3 > ~/ultimos.txt',
    'chmod u+x ~/copia.sh\ncd ~\n./copia.sh\nchmod g-r ~/notas.txt',
    'find ~/edificio -name llave.txt\ncp ~/edificio/<planta>/<sitio>/<mueble>/llave.txt ~/'
  ],
  python: [
    'print("Python mola")',
    'ciudad = input("¿Dónde vives? ")\nprint("Vivo en", ciudad)',
    'n = int(input("Dime un número: "))\nprint("El triple es", n * 3)',
    'base = float(input("Base: "))\naltura = float(input("Altura: "))\nprint("Área:", base * altura / 2)',
    'n = int(input("Número: "))\nif n % 3 == 0:\n    print("Sí")\nelse:\n    print("No")',
    'a = int(input("Primero: "))\nb = int(input("Segundo: "))\nif a < b:\n    print("El menor es", a)\nelif b < a:\n    print("El menor es", b)\nelse:\n    print("iguales")',
    't = float(input("Temperatura: "))\nif t > 50:\n    print("Temperatura no válida")\nelif t < 0:\n    print("Helada")\nelif t < 15:\n    print("Frío")\nelif t < 25:\n    print("Templado")\nelif t < 35:\n    print("Caluroso")\nelse:\n    print("Tórrido")',
    'edad = int(input("Edad: "))\nif edad < 0 or edad > 120:\n    print("Edad no válida")\nelif edad < 6:\n    print("Gratis")\nelif edad <= 25 or edad >= 60:\n    print("Bonificado")\nelse:\n    print("General")',
    'for i in range(5, 16):\n    print(i)',
    'n = int(input("Tabla del: "))\nfor i in range(1, 11):\n    print(n, "+", i, "=", n + i)',
    'n = int(input("n: "))\nproducto = 1\nfor i in range(1, n + 1):\n    producto = producto * i\nprint("El producto es", producto)',
    'n = int(input("Desde: "))\nfor i in range(n, -1, -1):\n    print(i)\nprint("¡Fin!")',
    'compras = int(input("¿Cuántas compras? "))\ntotal = 0\nfor i in range(compras):\n    importe = float(input("Importe: "))\n    total = total + importe\nprint("Gasto medio:", total / compras)',
    'texto = input("Texto: ")\ncuenta = 0\nfor letra in texto.lower():\n    if letra == "a":\n        cuenta = cuenta + 1\nprint("Letras a:", cuenta)',
    'filas = int(input("Filas: "))\nfor i in range(filas, 0, -1):\n    print("*" * i)',
    'n = int(input("n: "))\nfor i in range(1, n + 1):\n    if i % 14 == 0:\n        print("PingPong")\n    elif i % 2 == 0:\n        print("Ping")\n    elif i % 7 == 0:\n        print("Pong")\n    else:\n        print(i)',
    'pin = int(input("PIN: "))\nwhile pin != 1234:\n    print("PIN incorrecto")\n    pin = int(input("PIN: "))\nprint("Móvil desbloqueado")',
    'secreto = int(input("Año secreto: "))\nintentos = 0\nwhile True:\n    intento = int(input("Año: "))\n    intentos += 1\n    if intento == secreto:\n        print("¡Correcto!", intentos, "intentos")\n        break\n    elif intento < secreto:\n        print("Después")\n    else:\n        print("Antes")',
    'pares = 0\nwhile True:\n    n = int(input("Número: "))\n    if n == 0:\n        break\n    if n % 2 != 0:\n        continue\n    pares += 1\nprint("Pares:", pares)',
    'invitados = []\nwhile True:\n    n = input("Invitado: ")\n    if n == "ya":\n        break\n    invitados.append(n)\nprint("Vienen", len(invitados), "invitados:")\nfor n in invitados:\n    print(n)',
    'cuantas = int(input("¿Cuántas? "))\ntemps = []\nfor _ in range(cuantas):\n    temps.append(float(input("Temperatura: ")))\nprint("Máxima:", max(temps))\nprint("Mínima:", min(temps))\nprint("Amplitud:", max(temps) - min(temps))',
    'frase = input("Frase: ")\niniciales = []\nfor p in frase.split():\n    iniciales.append(p[0].upper())\nprint(".".join(iniciales))',
    'votos = {}\nwhile True:\n    v = input("Voto: ")\n    if v == "fin":\n        break\n    if v in votos:\n        votos[v] += 1\n    else:\n        votos[v] = 1\nfor nombre, n in votos.items():\n    print(f"{nombre}: {n}")',
    'tablero = []\nfor f in range(3):\n    tablero.append(input(f"Fila {f + 1}: ").split())\nlineas = []\nfor f in range(3):\n    lineas.append(tablero[f])\nfor c in range(3):\n    lineas.append([tablero[0][c], tablero[1][c], tablero[2][c]])\nlineas.append([tablero[0][0], tablero[1][1], tablero[2][2]])\nlineas.append([tablero[0][2], tablero[1][1], tablero[2][0]])\nganador = "Nadie"\nfor l in lineas:\n    if l == ["X", "X", "X"]:\n        ganador = "X"\n    if l == ["O", "O", "O"]:\n        ganador = "O"\nif ganador == "Nadie":\n    print("Nadie gana")\nelse:\n    print("Gana", ganador)',
    'numero = input("Número: ")\nif numero == numero[::-1]:\n    print("Es capicúa")\nelse:\n    print("No es capicúa")',
    'precios = {}\nwhile True:\n    linea = input("Producto: ")\n    if linea == "fin":\n        break\n    partes = linea.split()\n    precios[partes[0]] = float(partes[1])\np = input("Buscar: ")\nif p in precios:\n    print(precios[p])\nelse:\n    print("No lo tenemos")',
    'def despide(nombre):\n    print(f"Adiós, {nombre}. ¡Hasta pronto!")\n\nn = input("Nombre: ")\ndespide(n)',
    'def a_libras(kilos):\n    return kilos * 2.2\n\nk = float(input("Kilos: "))\nprint("Son", a_libras(k), "libras")',
    'def pared(filas, largo, ladrillo="="):\n    for i in range(filas):\n        print(ladrillo * largo)\n\nf = int(input("Filas: "))\nl = int(input("Largo: "))\npared(f, l)',
    'def es_valido(usuario):\n    if len(usuario) > 12:\n        return False\n    for letra in usuario:\n        if letra == " ":\n            return False\n    return True\n\nu = input("Usuario: ")\nif es_valido(u):\n    print("Disponible")\nelse:\n    print("No vale")',
    'def oculta(texto):\n    resultado = ""\n    for letra in texto:\n        if letra in "aeiou":\n            resultado = resultado + "_"\n        else:\n            resultado = resultado + letra\n    return resultado\n\nf = input("Frase: ")\nprint(oculta(f))',
    'import random\n\ndef moneda():\n    return random.choice(["cara", "cruz"])\n\nn = int(input("¿Cuántos lanzamientos? "))\ntotal = 0\nfor i in range(n):\n    m = moneda()\n    print(m)\n    if m == "cara":\n        total += 1\nprint("Total:", total)',
    'import random\n\nCIFRAS = "0123456789"\n\ndef nuevo_pin(n):\n    pin = ""\n    for i in range(n):\n        pin = pin + random.choice(CIFRAS)\n    return pin\n\nn = int(input("Cifras: "))\nprint(nuevo_pin(n))',
    'import math\n\ndef area_circulo(radio):\n    return math.pi * radio ** 2\n\nr = float(input("Radio: "))\nprint("Área:", round(area_circulo(r), 2))',
    'from datetime import date\n\ndef dias_para(dia, mes, anio):\n    fecha = date(anio, mes, dia)\n    return (fecha - date.today()).days\n\nd = int(input("Día: "))\nm = int(input("Mes: "))\na = int(input("Año: "))\nprint("Faltan", dias_para(d, m, a), "días")',
    'import random\n\ndef resultado(tu, moneda):\n    if tu == moneda:\n        return "Aciertas"\n    return "Fallas"\n\ntotal = 0\nwhile True:\n    tu = input("¿Cara o cruz? ")\n    if tu == "fin":\n        break\n    moneda = random.choice(["cara", "cruz"])\n    r = resultado(tu, moneda)\n    print("Moneda:", moneda)\n    print(r)\n    if r == "Aciertas":\n        total += 1\nprint("Total:", total)'
  ],
  vonneumann: [
    '+ @12\n+ @13\nM @14\nfin',
    '+ @12\n− @13\nM @14\nfin',
    '+ @12\n* @13\nM @14\nfin',
    '+ @12\n^ @13\nM @14\nfin',
    '+ @11\n+ @12\n+ @13\nM @14\nfin',
    '+ @11\n+ @12\n* @13\nM @14\nfin',
    '+ @12\n& @13\nM @14\nfin',
    '+ @11\n+ @12\nM @13\n− @13   (deja el acumulador a 0)\n+ @11\n− @12\nM @14\nfin',
    '+ @24\n− @25\nM @29   (a − b en una celda libre)\n− @29   (acumulador a 0)\n+ @26\n− @27\nM @30   (c − d)\n− @30\n+ @29\n^ @30\nM @28\nfin',
    '+ @12\n− @13\nM @14   (a − b)\n− @14   (acumulador a 0)\n+ @12\n+ @13\n* @14\nM @15\nfin'
  ]
};

/** Lo que se espera en cada «¿Y si…?» de PREGUNTAS_YSI (mismo orden). */
var RESPUESTAS_YSI = {
  linux: [
    'cd sin nada (o cd ~) lleva a la carpeta personal desde cualquier sitio.',
    'mkdir -p a/b/c: la opción -p crea de una vez las carpetas intermedias que falten.',
    '>> añade al final y conserva lo que había; > borra el contenido y escribe solo lo nuevo.',
    'cp lo sobrescribe sin avisar (cp -i preguntaría antes).',
    'mv nombre_viejo nombre_nuevo dentro de la misma carpeta: mv también sirve para renombrar.',
    'Da error («es un directorio»): rm sin -r no borra carpetas; -r borra la carpeta con todo lo que tiene dentro (rmdir solo borra carpetas vacías).',
    'Empezando por / o por ~ (p. ej. touch ~/Escritorio/tareas.txt): una ruta absoluta vale desde cualquier carpeta.',
    'mkdir con la ruta desde donde está, p. ej. mkdir juego/niveles/extra (o con -p si faltan carpetas).',
    'Los archivos que empiezan por punto son ocultos: ls sin -a no los enseña.',
    'Encadenando con una tubería, p. ej. head -n 7 archivo | tail -n 3 (las líneas 5 a 7).',
    'wc -w cuenta palabras (wc -l cuenta líneas y wc -c, caracteres).',
    'grep -i: no distingue mayúsculas de minúsculas.',
    'Se habría borrado la agenda: solo quedaría la línea nueva.',
    'Sin |, sort solo enseñaría la lista ordenada en pantalla y tail no recibiría nada; la tubería pasa la salida de una orden como entrada de la siguiente.',
    'chmod go-r archivo (quita la lectura al grupo y a los demás) o chmod 600 archivo.',
    'Desde la carpeta personal (find ~ -name …) o desde la raíz (find / -name …), que busca en todo el sistema.'
  ],
  python: [
    'Con dos print (uno por línea) o con \\n dentro del texto.',
    'input devuelve un texto vacío: saldría «Vivo en» sin ciudad, pero no da error.',
    'Sin int(), n es texto: n * 3 repetiría el texto («555») en vez de multiplicar.',
    'Usar float(input(…)) en vez de int(…); con int, un número con decimales daría error.',
    'Sí: n % 3 == 0 también vale para negativos (-6 % 3 da 0).',
    'Entraría en el else y escribiría «iguales».',
    'Con < el valor justo del límite cae en el tramo de arriba (15 → Templado), porque t < 15 ya es falso.',
    'No: gana el primer if que se cumple. Si una condición amplia va antes (p. ej. edad <= 25 antes que edad < 6), un niño de 3 saldría «Bonificado».',
    'El tercer número de range es el paso: range(5, 16, 2).',
    'range(5, 21): el final de range no se incluye.',
    'El producto empieza en 1; si empezara en 0 saldría siempre 0 y con otro número saldría multiplicado por él.',
    'El for con range tiene un final fijo: termina cuando se acaban los números. Un while sin cambiar su condición no pararía.',
    'Con 0 compras dividiría entre 0 y daría error (ZeroDivisionError); habría que comprobar antes que compras > 0.',
    'lower() resuelve las mayúsculas; la «á» con tilde no es «a», habría que contarla aparte.',
    'Espacios delante en cada fila: print(" " * (filas - i) + "*" * i).',
    'Si el % 2 fuera antes que el % 14, el 14 y el 28 saldrían «Ping» en vez de «PingPong»: hay que preguntar primero por los dos a la vez.',
    'La condición no cambiaría nunca: el bucle no terminaría (bucle infinito, «El programa tarda demasiado»).',
    'Un contador de intentos y salir también cuando llegue a 5: while intentos < 5 (o if intentos == 5: break), avisando de que ha perdido.',
    'break sale del bucle: en vez de saltarse ese número, el programa terminaría ahí y escribiría el resultado sin pedir más.',
    'lista.remove(x); si x no está da ValueError, así que antes se comprueba con if x in lista.',
    'Guardando el primero como mayor y recorriendo la lista con un for: si un elemento es mayor, pasa a ser el mayor.',
    'split(",") en vez de split() (y quitar espacios sobrantes si los hay).',
    'No: «Hola» y «hola» son claves distintas. Se arregla pasando cada palabra a minúsculas con lower() antes de contarla.',
    'Los range(3) pasarían a range(4), cada fila y columna tendría 4 casillas y las diagonales también; mejor recorrerlas con bucles que escribir las casillas a mano.',
    'Diría que no lo es, porque «R» y «r» son letras distintas. Se arregla pasando la palabra a minúsculas con lower() antes de compararla con su vuelta.',
    'Se queda el último: asignar a una clave que ya existe cambia su valor, porque en un diccionario cada clave está una sola vez.',
    'NameError: Python lee de arriba abajo y al llegar a la llamada aún no conoce la función.',
    'La función escribiría el número y devolvería None, así que además saldría «None» donde iba el resultado.',
    'TypeError, porque falta un argumento. Se evita dándole los dos datos o poniendo también un valor por defecto a ese parámetro.',
    'Otra comprobación dentro de la función: recorrer las letras y ver si alguna está en "ABCDEFGHIJKLMNOPQRSTUVWXYZ"; si no hay ninguna, devolver False. El programa principal no cambia.',
    'Las vocales mayúsculas no se cambiarían, porque «A» y «a» son distintas. Se arregla recorriendo texto.lower() (o añadiendo también las mayúsculas).',
    'Serían dos resultados distintos, porque cada llamada es nueva: el total no coincidiría con lo escrito. Hay que guardarlo en una variable.',
    'Comprobar antes de unirlo que no está ya (if c in clave: continue, con un while hasta llegar a n) o desordenar una lista de caracteres con shuffle y coger los n primeros.',
    'Se perderían decimales: si después se usa en otra cuenta, el error crece. Mejor devolver el valor exacto y redondear al escribir.',
    'ValueError: esa fecha no existe y date no la puede crear.',
    'La función la trata como una jugada que no gana (Pierdes o Fallas). Se arregla en el programa principal: si no está en la lista de jugadas, avisar y continue.'
  ]
};

var GUIA_GENERICA = {
  explica: 'Debe decir para qué sirve cada paso, no solo leerlo. Compáralo con la solución de referencia: vale otra solución si funciona y la sabe explicar.',
  costo: 'Una dificultad concreta (una orden, una condición, un error que le salió) y cómo la superó (la pista, probar, la teoría). Respuesta vaga («nada», «todo») = pocas estrellas.',
  extra: 'Un ejemplo real y concreto donde serviría lo mismo (no repetir el enunciado).',
  ysi: 'Debe darse cuenta de que el programa lee los datos de sus celdas o variables y no lleva números fijos: con otros datos sigue valiendo sin cambiarlo.'
};

/** Solución de referencia del reto 'lab:índice' (o '' si no hay). */
function solucionDefensa_(reto) {
  var p = String(reto).split(':'), l = SOLUCIONES_DEFENSA[p[0]];
  return l && l[Number(p[1])] ? l[Number(p[1])] : '';
}

/** Lo que se espera en una pregunta de un reto: la respuesta y los criterios del banco oral, la guía de la plantilla o ''. */
function guiaPregunta_(reto, titulo, texto) {
  var p = String(reto).split(':'), lab = p[0], i = Number(p[1]), t = String(texto || '').trim();
  var explica = textoPlantilla_(PLANTILLAS_PREGUNTAS.explica[lab] || PLANTILLAS_PREGUNTAS.explica.otro, titulo);
  var banco = oralesBanco_(lab, i).filter(function (q) { return q.pregunta === t; })[0];
  if (banco) return banco.respuesta + ' Para darla por buena: ' + banco.criterios.join(' ');
  if (t === explica) return GUIA_GENERICA.explica;
  if (t === textoPlantilla_(PLANTILLAS_PREGUNTAS.costo, titulo)) return GUIA_GENERICA.costo;
  if (t === textoPlantilla_(PLANTILLAS_PREGUNTAS.extra, titulo)) return GUIA_GENERICA.extra;
  if (PREGUNTAS_YSI[lab] && PREGUNTAS_YSI[lab][i] === t) return (RESPUESTAS_YSI[lab] || [])[i] || '';
  if (t === textoPlantilla_(PLANTILLAS_PREGUNTAS.ysi, titulo)) return GUIA_GENERICA.ysi;
  return '';
}
