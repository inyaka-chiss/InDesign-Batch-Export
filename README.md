# InDesign Batch Export

Scripts de Adobe InDesign para exportar por lotes documentos `.indd` a JPG o PDF en Windows.

## Contenido

- `scripts/Exportar_Masivo_JPG.jsx`: exporta páginas de documentos INDD a archivos JPG.
- `scripts/Exportar_Masivo_PDF.jsx`: exporta un PDF completo por cada documento INDD.

## Características

### Exportador JPG
- Calidad JPEG configurable (por defecto, máxima).
- Resolución configurable (por defecto, 300 DPI).
- Exportación de páginas individuales o pliegos, según la configuración.
- Búsqueda de documentos en la carpeta elegida y sus subcarpetas, con profundidad configurable.
- Todos los JPG se guardan directamente en la carpeta de destino seleccionada.
- Verificación básica del archivo exportado.
- Comprobación preliminar con el perfil Preflight asignado al documento en InDesign.
- Si Preflight detecta errores o no puede completar la comprobación, omite ese documento y lo deja abierto para corregirlo y exportarlo manualmente.
- LOG detallado con documentos, páginas, tamaños, resultados de Preflight e incidencias.

### Exportador PDF
- Un único PDF con todas las páginas de cada documento INDD.
- Resolución y compresión JPEG configurables.
- Opciones de optimización, miniaturas, perfiles ICC, pliegos y datos de edición.
- Exportación primero a una carpeta temporal local y copia verificada al destino. Este flujo ayuda cuando el destino está en una unidad de red.
- Todos los PDF se guardan directamente en la carpeta de destino, sin crear subcarpetas.
- LOG detallado y conservación de temporales cuando una copia falla.

### Selector de carpetas de Windows
Ambos scripts utilizan un cuadro de selección basado en `OpenFileDialog` de Windows para facilitar la navegación y el acceso rápido. El script crea temporalmente un archivo PowerShell (`.ps1`) y un archivo por lotes (`.bat`), inicia el BAT mediante `File.execute()` y elimina esos archivos auxiliares al terminar.

## Requisitos

- Windows.
- Adobe InDesign con soporte para ExtendScript y los objetos de exportación utilizados por el script.
- Windows PowerShell y Windows Forms disponibles.
- Permiso para ejecutar archivos `.bat` y PowerShell en el equipo. Las políticas de la organización pueden impedirlo.

Los scripts se desarrollaron y probaron en un entorno concreto de Windows e InDesign. No se garantiza compatibilidad con todas las versiones. Se recomienda probar primero con copias de unos pocos documentos.

## Instalación

1. Abre Adobe InDesign.
2. Ve a **Ventana > Utilidades > Scripts** (el nombre puede variar según el idioma o versión).
3. En el panel Scripts, haz clic derecho sobre **Usuario** y elige **Mostrar en el Explorador** o la opción equivalente.
4. Copia los archivos `.jsx` de la carpeta `scripts` en esa carpeta.
5. Vuelve a InDesign. Si no aparecen, actualiza el panel o reinicia InDesign.
6. Haz doble clic en el script que quieras ejecutar.

## Configuración

Las opciones se encuentran al inicio de cada archivo, dentro del objeto `CONFIG`. Edita los valores antes de ejecutar.

### Profundidad de búsqueda

- `0`: solo la carpeta principal.
- `1`: un nivel de subcarpetas.
- `2`: dos niveles.
- `3`: tres niveles.
- `-1`: todos los niveles.

### JPG

- `calidad`: `JPEGOptionsQuality.MAXIMUM`, `HIGH`, `MEDIUM` o `LOW`.
- `resolucion`: resolución de exportación en DPI.
- `paginasIndividuales`: `true` para un JPG por página; `false` para exportar el documento como una imagen.
- `pliegos`: controla la exportación como pliegos.
- `reemplazarExistentes`: decide si reemplaza archivos que ya existen.

La comprobación Preflight utiliza el perfil que InDesign tiene asignado al documento. Puedes configurar los perfiles y las opciones desde **Ventana > Salida > Preflight > Opciones de Preflight**. Los documentos con errores, o cuya comprobación no pueda completarse, quedan abiertos para revisión manual; los demás continúan con la exportación automática.

### PDF

- `resolucionDPI`: resolución objetivo para imágenes rasterizadas.
- `calidadJPEG`: `CompressionQuality.MAXIMUM`, `HIGH`, `MEDIUM`, `LOW` o `MINIMUM`.
- `conservarEdicion`: conserva o elimina los datos de edición de InDesign.
- `optimizarPDF`, `generarMiniaturas`, `comprimirTexto`, `pliegos`, `recortarImagenes` e `incluirPerfilesICC`: opciones de exportación PDF.
- `eliminarTemporal`: elimina el PDF local después de verificar la copia al destino.

## Carpetas de registro y temporales

### JPG
- LOG principal: `%TEMP%\InDesign_JPG_Export\`
- LOG de errores del selector: `%TEMP%\InDesign_JPG_Selector_Error.log`

### PDF
- LOG principal y PDF temporales: `%TEMP%\InDesign_PDF_Export\`
- LOG de errores del selector: `%TEMP%\InDesign_PDF_Selector_Error.log`

Para abrir `%TEMP%`, pega esa ruta en la barra de direcciones del Explorador de archivos de Windows.

## Precauciones

- Trabaja con copias de seguridad de los documentos originales.
- Comprueba que tienes espacio suficiente en el disco temporal, especialmente al exportar PDF.
- Si el destino es una unidad de red, asegúrate de que esté conectada y tengas permisos de escritura.
- Los nombres de archivo repetidos pueden colisionar en el exportador JPG si los documentos de origen tienen el mismo nombre y están en distintas subcarpetas. Organiza las carpetas o revisa los nombres antes de exportar.
- La resolución de remuestreo PDF afecta a imágenes rasterizadas; no implica que todos los PDF tengan un tamaño final determinado.
- Los scripts cierran los documentos según el valor configurado en `cerrarSinGuardar`.

## Solución de problemas

1. Revisa primero el LOG principal correspondiente.
2. Si no se abre el selector de carpetas, revisa el LOG de errores del selector en `%TEMP%`.
3. Adjunta el LOG al informar un problema. Evita enviar documentos de clientes o imágenes privadas si no son necesarios para diagnosticarlo.

## Licencia

Este proyecto se distribuye bajo la licencia MIT. Consulta el archivo `LICENSE`.

## Marcas

Adobe e InDesign son marcas de Adobe Inc. Este proyecto es independiente y no está afiliado, patrocinado ni respaldado por Adobe.
