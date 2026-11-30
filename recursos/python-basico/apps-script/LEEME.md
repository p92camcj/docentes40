# Webapp de Apps Script (registro con la cuenta educaand)

`Index.html` es una copia de `../index.html`: tras cambiar la página, cópiala otra vez antes de `clasp push`.
Dentro de Apps Script la página guarda los retos en la hoja «Python básico · retos (datos)» (carpeta del proyecto en Drive); fuera (GitHub Pages), solo en el navegador.

```bash
cp ../index.html Index.html
clasp --user educaand create --type webapp --title "Python básico · Creación Digital" --parentId 1iXZYHahZd7banR57wTarpnU_kbVPWMMD   # solo la primera vez
clasp --user educaand push -f
clasp --user educaand deploy -d "Python básico"            # la primera vez; luego: deploy -i <id> para mantener la URL
```
Ejecutar `instalar()` una vez desde el editor (permisos y hoja). Despliegue: como el propietario, acceso «cualquiera de g.educaand.es».
