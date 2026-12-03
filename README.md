# SplitCTRL

Versión 0.2.0 · by OmT Finance

App web (PWA) para dividir un PDF en varios archivos y poner nombre a cada uno. Mismo estilo que las
demás apps de OmT Finance, en rojo carmín.

Desde la 0.2.0, como UnderCTRL 2.0 y el resto: **estilo Apple por defecto** (fondo liso, listas
agrupadas, colores del sistema; bloque `:root[data-ui="apple"]` al final de `styles.css`) y el
**estilo OmT** como opción en ⋯ › Opciones de visualización, con fondos más vivos. Icono nuevo (hoja
blanca partida por una línea de corte sobre degradado carmín), con su animación de entrada, entrada
el doble de rápida e **Instrucciones de uso** en el menú ⋯.

## Funciones

- Abre un PDF (botón o arrastrándolo a la ventana) y muestra todas sus páginas en miniatura.
- Corta entre dos páginas con las tijeras, o de golpe: **una página por archivo** o **cada N páginas**.
- Cada parte tiene su nombre (por defecto «archivo - págs. 1-3»), se puede unir con la anterior o
  dejar fuera.
- Vista grande de cada página.
- **Crear archivos:** en móvil, «Guardar o compartir» (Archivos, correo, WhatsApp…); en ordenador,
  descarga por separado; o todo en un .zip.
- PDF con contraseña: la pide para abrirlo.

## Cómo funciona

- `pdfsplit.js` divide sin librerías: lee la tabla de objetos (clásica o comprimida, con
  actualizaciones incrementales; si está rota, la reconstruye buscando los objetos) y copia tal cual
  cada página con todo lo que usa. No se vuelve a comprimir ni a dibujar nada: misma calidad y texto
  seleccionable. Las páginas heredan recursos, tamaño y giro de sus padres.
- Si el PDF está cifrado, se conservan los números de objeto y el diccionario de cifrado (el archivo
  nuevo sigue protegido igual). Si además usa objetos comprimidos, o el PDF no se puede leer, las
  páginas se copian como imagen (JPEG, ≈150 ppp) y la app lo avisa.
- `vendor/pdf.js` (pdf.js 3.11.174, Apache 2.0, el mismo que DocCTRL y PayCTRL) solo dibuja las
  miniaturas y la vista grande, y hace la copia como imagen.
- `app.js`: interfaz. El zip va sin compresión (los PDF ya van comprimidos), con nombres en UTF-8.
- Sin `api/`: solo necesita hosting estático y activar Web Analytics en Vercel.

## Seguridad

- El PDF no sale del dispositivo: se lee y se divide en el navegador. La app no guarda ninguna copia.
- Política de seguridad (CSP) y cabeceras en `vercel.json`: solo se ejecuta código de la propia app
  (nada en línea: lo de `index.html` está en `boot.js`), no se conecta a nada más que a su servidor,
  no se puede incrustar en otra web, `nosniff` y `no-referrer`.
- Analítica (Vercel Web Analytics, sin cookies): solo qué funciones se usan, nunca nombres de archivo.
