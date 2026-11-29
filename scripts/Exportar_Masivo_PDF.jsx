
#target "InDesign"

/************************************************************
 * EXPORTADOR MASIVO INDESIGN A PDF
 *
 * CARACTERISTICAS:
 * - Un PDF completo por cada documento INDD.
 * - Todas las paginas en un unico PDF.
 * - Resolucion configurable.
 * - Compresion JPEG configurable.
 * - Busqueda recursiva de subcarpetas.
 * - Sin crear subcarpetas en el destino.
 * - Exportacion temporal en disco local.
 * - Copia posterior a la carpeta definitiva.
 * - Verificacion de archivos.
 * - Registro detallado en archivo LOG.
 * - Restauracion de preferencias originales.
 ************************************************************/


// ==========================================================
// 1. CONFIGURACION GENERAL
// ==========================================================

var CONFIG = {

    // ------------------------------------------------------
    // PROFUNDIDAD DE BUSQUEDA
    // ------------------------------------------------------
    // 0  = Solo carpeta principal
    // 1  = Un nivel de subcarpetas
    // 2  = Dos niveles de subcarpetas
    // 3  = Tres niveles de subcarpetas
    // -1 = Todos los niveles
    nivelesSubcarpetas: 2,


    // ------------------------------------------------------
    // RESOLUCION PDF
    // ------------------------------------------------------
    // 72  = WhatsApp y visualizacion en pantalla
    // 96  = Visualizacion de buena calidad
    // 120 = Mejor detalle
    // 150 = Presentaciones
    // 300 = Impresion de alta calidad
    resolucionDPI: 72,


    // ------------------------------------------------------
    // CALIDAD DE COMPRESION JPEG
    // ------------------------------------------------------
    // CompressionQuality.MAXIMUM = Calidad maxima
    // CompressionQuality.HIGH    = Calidad alta
    // CompressionQuality.MEDIUM  = Calidad media
    // CompressionQuality.LOW     = Calidad baja
    // CompressionQuality.MINIMUM = Calidad minima
    calidadJPEG: CompressionQuality.LOW,

    // Nombre descriptivo para el informe y LOG
    calidadJPEGNombre: "LOW",


    // ------------------------------------------------------
    // CONSERVAR DATOS DE EDICION DE INDESIGN
    // ------------------------------------------------------
    // true  = Permite reabrir el PDF para editarlo en InDesign
    // false = Elimina informacion de edicion innecesaria
    conservarEdicion: false,


    // ------------------------------------------------------
    // OPTIMIZAR PDF PARA VISUALIZACION DIGITAL
    // ------------------------------------------------------
    // true  = Optimiza para visualizacion web
    // false = Desactiva optimizacion web
    optimizarPDF: true,


    // ------------------------------------------------------
    // GENERAR MINIATURAS
    // ------------------------------------------------------
    // true  = Incluye miniaturas de las paginas
    // false = No incluye miniaturas
    generarMiniaturas: false,


    // ------------------------------------------------------
    // COMPRIMIR TEXTO Y ELEMENTOS VECTORIALES
    // ------------------------------------------------------
    // true = Activa compresion ZIP de texto y vectores
    // false = Desactiva compresion
    comprimirTexto: true,


    // ------------------------------------------------------
    // EXPORTAR PAGINAS ENFRENTADAS
    // ------------------------------------------------------
    // false = Paginas individuales dentro del mismo PDF
    // true  = Pliegos dentro del mismo PDF
    pliegos: false,


    // ------------------------------------------------------
    // RECORTAR IMAGENES A SUS MARCOS
    // ------------------------------------------------------
    // true  = Excluye partes ocultas fuera de los marcos
    // false = Conserva la imagen completa
    recortarImagenes: true,


    // ------------------------------------------------------
    // INCLUIR PERFILES ICC
    // ------------------------------------------------------
    // true  = Conserva perfiles de color
    // false = No incorpora perfiles ICC
    incluirPerfilesICC: false,


    // ------------------------------------------------------
    // REEMPLAZAR PDF EXISTENTES
    // ------------------------------------------------------
    // true  = Reemplaza los PDF existentes
    // false = Omite los PDF existentes
    reemplazarExistentes: true,


    // ------------------------------------------------------
    // CERRAR DOCUMENTOS SIN GUARDAR
    // ------------------------------------------------------
    // true  = Cierra sin guardar modificaciones
    // false = Guarda antes de cerrar
    cerrarSinGuardar: true,


    // ------------------------------------------------------
    // ELIMINAR TEMPORAL DESPUES DE COPIAR
    // ------------------------------------------------------
    // true  = Elimina el PDF local si la copia fue verificada
    // false = Conserva todos los PDF temporales
    eliminarTemporal: true,


    // ------------------------------------------------------
    // GENERAR ARCHIVO LOG
    // ------------------------------------------------------
    // true  = Genera registro detallado
    // false = No genera registro
    generarLog: true,


    // ------------------------------------------------------
    // MOSTRAR INFORME FINAL
    // ------------------------------------------------------
    // true  = Muestra el resumen del proceso
    // false = No muestra el resumen
    mostrarInforme: true

};


// ==========================================================
// 2. FUNCIONES AUXILIARES
// ==========================================================


// Limpiar caracteres no permitidos en nombres de archivos
function safeName(name) {

    return name.replace(/[\\\/:*?"<>|]/g, "_");

}


// Obtener fecha y hora
function getTimestamp() {

    var d = new Date();

    function pad(n) {
        return ("0" + n).slice(-2);
    }

    return d.getFullYear() +
        pad(d.getMonth() + 1) +
        pad(d.getDate()) + "_" +
        pad(d.getHours()) +
        pad(d.getMinutes()) +
        pad(d.getSeconds());

}


// Obtener fecha legible
function getDateTime() {

    var d = new Date();

    return d.toString();

}


// Convertir bytes a MB
function formatMB(bytes) {

    return (bytes / 1048576).toFixed(2) + " MB";

}


// Obtener informacion detallada de errores
function getErrorDetails(e) {

    var message = e.message || String(e);

    if (e.number !== undefined) {
        message += " | Codigo: " + e.number;
    }

    if (e.line !== undefined) {
        message += " | Linea: " + e.line;
    }

    return message;

}


// Verificar archivo y comprobar que se pueda leer
function verifyFile(file) {

    if (!file.exists) {
        return false;
    }

    if (file.length <= 0) {
        return false;
    }

    if (!file.open("r")) {
        return false;
    }

    file.close();

    return true;

}


// Buscar documentos INDD
function findIndd(folder, currentLevel, maxLevel, results) {

    var items = folder.getFiles();

    for (var i = 0; i < items.length; i++) {

        var item = items[i];

        if (item instanceof File &&
            /\.indd$/i.test(item.name)) {

            results.push(item);

        } else if (item instanceof Folder) {

            // Continuar buscando mientras no se alcance
            // la profundidad maxima configurada.
            if (maxLevel === -1 || currentLevel < maxLevel) {

                findIndd(
                    item,
                    currentLevel + 1,
                    maxLevel,
                    results
                );

            }

        }

    }

}


// Obtener nombre de salida
// Si existen documentos con nombres iguales,
// añade la ruta relativa para diferenciarlos.
function getOutputName(file, source, files) {

    var originalName =
        file.name.replace(/\.indd$/i, "");

    var name = safeName(originalName);

    var duplicates = 0;

    for (var i = 0; i < files.length; i++) {

        var otherName =
            files[i].name.replace(/\.indd$/i, "");

        if (otherName.toLowerCase() ===
            originalName.toLowerCase()) {

            duplicates++;

        }

    }

    if (duplicates > 1) {

        var relativePath =
            file.parent.fsName.substring(source.fsName.length);

        if (relativePath === "") {
            relativePath = "RAIZ";
        }

        name += "__" + safeName(relativePath);

    }

    return name;

}


// ==========================================================
// 3. FUNCIONES DE REGISTRO LOG
// ==========================================================

var logFile = null;


// Crear archivo LOG
function createLog(folder) {

    if (!CONFIG.generarLog) return;

    logFile = File(
        folder.fsName +
        "/Exportacion_" + getTimestamp() + ".log"
    );

    logFile.encoding = "UTF-8";

    if (!logFile.open("w")) {

        throw new Error(
            "No se pudo crear el archivo LOG."
        );

    }

    logFile.writeln("========================================");
    logFile.writeln("REGISTRO DE EXPORTACION INDESIGN PDF");
    logFile.writeln("========================================");
    logFile.writeln("Inicio: " + getDateTime());
    logFile.writeln("Resolucion: " + CONFIG.resolucionDPI + " DPI");
    logFile.writeln("Calidad JPEG: " + CONFIG.calidadJPEGNombre);
    logFile.writeln("Niveles de busqueda: " + CONFIG.nivelesSubcarpetas);
    logFile.writeln("");

    logFile.close();

}


// Escribir una linea en el LOG
function writeLog(message) {

    if (!CONFIG.generarLog || !logFile) return;

    if (logFile.open("a")) {

        logFile.writeln(
            "[" + getDateTime() + "] " + message
        );

        logFile.close();

    }

}


// Registrar errores
function writeError(title, error) {

    writeLog("ERROR: " + title);

    writeLog("DETALLE: " + getErrorDetails(error));

}


// ==========================================================
// 4. SELECTOR DE CARPETAS DE WINDOWS
// ==========================================================

// Esta funcion utiliza el selector de Windows mediante un archivo
// BAT que inicia PowerShell. Permite navegar con el panel de acceso
// rapido y las vistas habituales del Explorador de archivos.
// El registro del selector se guarda directamente en %TEMP%.

function selectWindowsFolder(title) {

    var tempPath = Folder.temp.fsName;
    var stamp = (new Date()).getTime();

    var psFile = File(tempPath + "/InDesign_PDF_Selector_" + stamp + ".ps1");
    var batFile = File(tempPath + "/InDesign_PDF_Selector_" + stamp + ".bat");
    var resultFile = File(tempPath + "/InDesign_PDF_Carpeta_" + stamp + ".txt");
    var selectorLog = File(tempPath + "/InDesign_PDF_Selector_Error.log");

    function psQuote(value) {
        return "'" + value.replace(/'/g, "''") + "'";
    }

    function selectorWriteLog(message) {
        selectorLog.encoding = "UTF-8";
        if (selectorLog.open("a")) {
            selectorLog.writeln("[" + new Date().toString() + "] " + message);
            selectorLog.close();
        }
    }

    try {

        if (resultFile.exists) resultFile.remove();

        var psScript = [
            "Add-Type -AssemblyName System.Windows.Forms",
            "$dialog = New-Object System.Windows.Forms.OpenFileDialog",
            "$dialog.Title = " + psQuote(title),
            "$dialog.Filter = 'Todos los archivos (*.*)|*.*'",
            "$dialog.CheckFileExists = $false",
            "$dialog.CheckPathExists = $true",
            "$dialog.ValidateNames = $false",
            "$dialog.Multiselect = $false",
            "$dialog.FileName = 'SELECCIONAR ESTA CARPETA'",
            "if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {",
            "  $folder = [System.IO.Path]::GetDirectoryName($dialog.FileName)",
            "  [System.IO.File]::WriteAllText(" + psQuote(resultFile.fsName) + ", $folder, [System.Text.Encoding]::UTF8)",
            "} else {",
            "  [System.IO.File]::WriteAllText(" + psQuote(resultFile.fsName) + ", 'CANCELLED')",
            "}"
        ].join("\r\n");

        psFile.encoding = "UTF-8";
        if (!psFile.open("w")) {
            throw new Error("No se pudo crear el archivo PowerShell.");
        }
        psFile.write(psScript);
        psFile.close();

        var batScript =
            '@echo off\r\n' +
            'powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Normal -File "' +
            psFile.fsName + '"\r\n';

        batFile.encoding = "UTF-8";
        if (!batFile.open("w")) {
            throw new Error("No se pudo crear el archivo BAT.");
        }
        batFile.write(batScript);
        batFile.close();

        selectorWriteLog("Iniciando selector: " + title);
        selectorWriteLog("Archivo BAT: " + batFile.fsName);

        // Ejecutar el BAT mediante File.execute(), metodo que ya fue probado.
        if (!batFile.execute()) {
            throw new Error("Windows no pudo iniciar el archivo BAT.");
        }

        // Esperar hasta cinco minutos a que el usuario seleccione una carpeta.
        var startTime = new Date().getTime();
        var timeout = 300000;

        while (!resultFile.exists &&
               (new Date().getTime() - startTime) < timeout) {
            $.sleep(250);
        }

        if (!resultFile.exists) {
            throw new Error("Tiempo agotado esperando la seleccion de carpeta.");
        }

        resultFile.encoding = "UTF-8";
        if (!resultFile.open("r")) {
            throw new Error("No se pudo leer el resultado del selector.");
        }

        var selectedPath = resultFile.read();
        resultFile.close();

        selectedPath = selectedPath.replace(/^\uFEFF/, "");
        selectedPath = selectedPath.replace(/^\s+|\s+$/g, "");

        if (selectedPath === "CANCELLED" || !selectedPath) {
            selectorWriteLog("El usuario cancelo la seleccion: " + title);
            return null;
        }

        var selectedFolder = Folder(selectedPath);

        if (!selectedFolder.exists) {
            throw new Error("La carpeta seleccionada no existe: " + selectedPath);
        }

        selectorWriteLog("Carpeta seleccionada: " + selectedFolder.fsName);

        return selectedFolder;

    } catch (e) {

        selectorWriteLog("ERROR en selector: " + e.message);

        alert(
            "Error en el selector de carpetas de Windows:\n\n" +
            e.message +
            "\n\nRegistro del selector:\n" + selectorLog.fsName
        );

        return null;

    } finally {

        if (psFile.exists) psFile.remove();
        if (batFile.exists) batFile.remove();

    }
}


// Seleccionar carpeta de origen mediante el Explorador de Windows.
var source = selectWindowsFolder(
    "Selecciona la carpeta principal con archivos INDD"
);

if (!source) exit();


// Seleccionar carpeta de destino mediante el Explorador de Windows.
var destination = selectWindowsFolder(
    "Selecciona la carpeta donde guardar todos los PDF"
);

if (!destination) exit();


// ==========================================================
// 5. CREAR CARPETA TEMPORAL LOCAL
// ==========================================================


// Utilizar la carpeta temporal de Windows
var tempFolder = Folder(
    Folder.temp.fsName + "/InDesign_PDF_Export"
);


// Crear carpeta temporal si no existe
if (!tempFolder.exists) {

    if (!tempFolder.create()) {

        alert(
            "No se pudo crear la carpeta temporal:\n" +
            tempFolder.fsName
        );

        exit();

    }

}


// Crear LOG
try {

    createLog(tempFolder);

} catch (logError) {

    alert(
        "No se pudo iniciar el archivo LOG:\n" +
        getErrorDetails(logError)
    );

    exit();

}


// ==========================================================
// 6. VALIDAR CONFIGURACION
// ==========================================================


// Validar profundidad
if (CONFIG.nivelesSubcarpetas < -1 ||
    CONFIG.nivelesSubcarpetas !==
    Math.floor(CONFIG.nivelesSubcarpetas)) {

    alert("El nivel de busqueda no es valido.");
    exit();

}


// Validar resolucion
// InDesign admite valores entre 9 y 2400 DPI.
if (CONFIG.resolucionDPI < 9 ||
    CONFIG.resolucionDPI > 2400) {

    alert("La resolucion debe estar entre 9 y 2400 DPI.");
    exit();

}


// Registrar carpetas
writeLog("CARPETA ORIGEN: " + source.fsName);
writeLog("CARPETA DESTINO: " + destination.fsName);
writeLog("CARPETA TEMPORAL: " + tempFolder.fsName);


// ==========================================================
// 7. BUSQUEDA DE DOCUMENTOS INDD
// ==========================================================

var files = [];

try {

    findIndd(
        source,
        0,
        CONFIG.nivelesSubcarpetas,
        files
    );

} catch (searchError) {

    writeError("ERROR DURANTE LA BUSQUEDA", searchError);

    alert(
        "Error durante la busqueda.\n\n" +
        getErrorDetails(searchError)
    );

    exit();

}


// Ordenar documentos alfabeticamente
files.sort(function (a, b) {

    var x = a.fsName.toLowerCase();
    var y = b.fsName.toLowerCase();

    return x < y ? -1 : (x > y ? 1 : 0);

});


// Registrar cantidad encontrada
writeLog("DOCUMENTOS ENCONTRADOS: " + files.length);


// Comprobar resultados
if (files.length === 0) {

    writeLog("No se encontraron archivos INDD.");

    alert(
        "NO SE ENCONTRARON ARCHIVOS INDD.\n\n" +
        "Consulta el LOG:\n" + logFile.fsName
    );

    exit();

}


// ==========================================================
// 8. VARIABLES DE CONTROL
// ==========================================================

var completed = 0;
var skipped = 0;
var failed = 0;

var totalBytes = 0;

var errors = [];
var retainedFiles = [];


// Guardar preferencias originales
var oldInteraction =
    app.scriptPreferences.userInteractionLevel;

var oldPDFPreferences =
    app.pdfExportPreferences.properties;


// ==========================================================
// 9. PROCESAMIENTO DE DOCUMENTOS
// ==========================================================

try {

    // Evitar ventanas de dialogo durante el proceso
    app.scriptPreferences.userInteractionLevel =
        UserInteractionLevels.NEVER_INTERACT;


    // ======================================================
    // 9.1 CONFIGURACION GENERAL PDF
    // ======================================================

    // Exportar todas las paginas en un unico PDF
    app.pdfExportPreferences.pageRange =
        PageRange.ALL_PAGES;

    // No generar un archivo PDF independiente por pagina
    app.pdfExportPreferences.exportAsSinglePages =
        false;

    // Exportar paginas individuales o pliegos
    app.pdfExportPreferences.exportReaderSpreads =
        CONFIG.pliegos;


    // ======================================================
    // 9.2 OPTIMIZACION GENERAL
    // ======================================================

    // Optimizar PDF para visualizacion digital
    app.pdfExportPreferences.optimizePDF =
        CONFIG.optimizarPDF;

    // Comprimir texto y elementos vectoriales
    app.pdfExportPreferences.compressTextAndLineArt =
        CONFIG.comprimirTexto;

    // No conservar datos de edicion de InDesign
    app.pdfExportPreferences.preserveInDesignEditingCapabilities =
        CONFIG.conservarEdicion;

    // Controlar miniaturas
    app.pdfExportPreferences.generateThumbnails =
        CONFIG.generarMiniaturas;

    // Recortar imagenes a sus marcos
    app.pdfExportPreferences.cropImagesToFrames =
        CONFIG.recortarImagenes;

    // Controlar perfiles ICC
    app.pdfExportPreferences.includeICCProfiles =
        CONFIG.incluirPerfilesICC;


    // ======================================================
    // 9.3 IMAGENES A COLOR
    // ======================================================

    // Tipo de compresion JPEG
    app.pdfExportPreferences.colorBitmapCompression =
        BitmapCompression.JPEG;

    // Calidad de compresion
    app.pdfExportPreferences.colorBitmapQuality =
        CONFIG.calidadJPEG;

    // Metodo de remuestreo bicubico
    app.pdfExportPreferences.colorBitmapSampling =
        Sampling.BICUBIC_DOWNSAMPLE;

    // Resolucion objetivo
    app.pdfExportPreferences.colorBitmapSamplingDPI =
        CONFIG.resolucionDPI;

    // Aplicar remuestreo desde la resolucion objetivo
    app.pdfExportPreferences.thresholdToCompressColor =
        CONFIG.resolucionDPI;


    // ======================================================
    // 9.4 IMAGENES EN ESCALA DE GRISES
    // ======================================================

    // Tipo de compresion JPEG
    app.pdfExportPreferences.grayscaleBitmapCompression =
        BitmapCompression.JPEG;

    // Calidad de compresion
    app.pdfExportPreferences.grayscaleBitmapQuality =
        CONFIG.calidadJPEG;

    // Metodo de remuestreo bicubico
    app.pdfExportPreferences.grayscaleBitmapSampling =
        Sampling.BICUBIC_DOWNSAMPLE;

    // Resolucion objetivo
    app.pdfExportPreferences.grayscaleBitmapSamplingDPI =
        CONFIG.resolucionDPI;

    // Aplicar remuestreo desde la resolucion objetivo
    app.pdfExportPreferences.thresholdToCompressGray =
        CONFIG.resolucionDPI;


    // Registrar configuracion
    writeLog("========================================");
    writeLog("INICIO DEL PROCESAMIENTO");
    writeLog("Calidad JPEG: " + CONFIG.calidadJPEGNombre);
    writeLog("Resolucion: " + CONFIG.resolucionDPI + " DPI");
    writeLog("Conservar edicion: " + CONFIG.conservarEdicion);
    writeLog("Optimizar PDF: " + CONFIG.optimizarPDF);
    writeLog("========================================");


    // ======================================================
    // 9.5 PROCESAR CADA DOCUMENTO
    // ======================================================

    for (var i = 0; i < files.length; i++) {

        var doc = null;

        var localPDF = null;
        var destinationPDF = null;
        var stagedPDF = null;

        var startTime = new Date().getTime();

        var exportOK = false;
        var copyOK = false;

        var documentName = files[i].name;

        writeLog("");
        writeLog("----------------------------------------");
        writeLog("DOCUMENTO " + (i + 1) + " DE " + files.length);
        writeLog("INDD: " + files[i].fsName);


        try {

            // Abrir documento INDD
            writeLog("Abriendo documento...");

            doc = app.open(files[i]);


            // Obtener nombre de salida
            var name = getOutputName(
                files[i],
                source,
                files
            );


            // Archivo temporal local
            localPDF = File(
                tempFolder.fsName + "/" +
                name + ".pdf"
            );


            // Archivo definitivo en destino
            destinationPDF = File(
                destination.fsName + "/" +
                name + ".pdf"
            );


            // Archivo provisional dentro del destino
            // Permite verificar la copia antes de reemplazar
            // el archivo definitivo.
            stagedPDF = File(
                destination.fsName +
                "/.__COPIA_TEMP_" + (i + 1) + ".pdf"
            );


            // ==================================================
            // COMPROBAR PDF EXISTENTE
            // ==================================================

            if (destinationPDF.exists &&
                !CONFIG.reemplazarExistentes) {

                skipped++;

                writeLog("OMITIDO: El PDF ya existe.");

                continue;

            }


            // Eliminar temporal local anterior
            if (localPDF.exists) {

                if (!localPDF.remove()) {
                    throw new Error(
                        "No se pudo eliminar el temporal anterior."
                    );
                }

            }


            // Eliminar copia provisional anterior
            if (stagedPDF.exists) {

                if (!stagedPDF.remove()) {
                    throw new Error(
                        "No se pudo eliminar la copia provisional anterior."
                    );
                }

            }


            // ==================================================
            // EXPORTAR PDF EN DISCO LOCAL
            // ==================================================

            writeLog("Exportando PDF en disco local...");
            writeLog("Destino temporal: " + localPDF.fsName);


            doc.exportFile(
                ExportFormat.PDF_TYPE,
                localPDF,
                false
            );


            // Verificar exportacion local
            if (!verifyFile(localPDF)) {

                throw new Error(
                    "FALLO EN EXPORTACION LOCAL. " +
                    "El PDF no existe, esta vacio o no se puede leer."
                );

            }

            exportOK = true;

            writeLog("EXPORTACION LOCAL: CORRECTA");
            writeLog("Tamaño local: " + formatMB(localPDF.length));


            // ==================================================
            // COPIAR PDF A LA CARPETA DEFINITIVA
            // ==================================================

            writeLog("Copiando PDF a carpeta de destino...");
            writeLog("Destino: " + destinationPDF.fsName);


            // Copiar con nombre provisional
            if (!localPDF.copy(stagedPDF.fsName)) {

                throw new Error(
                    "FALLO AL COPIAR A LA CARPETA DESTINO."
                );

            }


            // Verificar copia provisional
            if (!verifyFile(stagedPDF)) {

                throw new Error(
                    "La copia provisional no pudo verificarse."
                );

            }

            copyOK = true;

            writeLog("COPIA PROVISIONAL: CORRECTA");
            writeLog("Tamaño copiado: " + formatMB(stagedPDF.length));


            // Verificar tamaño de origen y copia
            if (localPDF.length !== stagedPDF.length) {

                throw new Error(
                    "El tamaño de la copia no coincide con el original."
                );

            }


            // ==================================================
            // REEMPLAZAR PDF DEFINITIVO
            // ==================================================

            if (destinationPDF.exists) {

                if (!CONFIG.reemplazarExistentes) {

                    skipped++;

                    writeLog("OMITIDO: PDF definitivo existente.");

                    continue;

                }

                if (!destinationPDF.remove()) {

                    throw new Error(
                        "No se pudo eliminar el PDF anterior."
                    );

                }

            }


            // Renombrar copia provisional
            if (!stagedPDF.rename(destinationPDF.name)) {

                throw new Error(
                    "No se pudo asignar el nombre definitivo al PDF."
                );

            }


            // Verificar archivo definitivo
            if (!verifyFile(destinationPDF)) {

                throw new Error(
                    "El PDF definitivo no pudo verificarse."
                );

            }


            // Verificar tamaño final
            if (destinationPDF.length !== localPDF.length) {

                throw new Error(
                    "El tamaño del PDF definitivo no coincide."
                );

            }


            // ==================================================
            // EXPORTACION COMPLETADA
            // ==================================================

            var finalSize = destinationPDF.length;

            totalBytes += finalSize;

            completed++;

            var elapsed =
                (new Date().getTime() - startTime) / 1000;

            writeLog("COPIA DEFINITIVA: CORRECTA");
            writeLog("PDF GUARDADO: " + destinationPDF.fsName);
            writeLog("TAMAÑO FINAL: " + formatMB(finalSize));
            writeLog("TIEMPO: " + elapsed.toFixed(1) + " segundos");
            writeLog("RESULTADO: COMPLETADO");


            // Eliminar temporal solamente despues de verificar
            if (CONFIG.eliminarTemporal) {

                if (localPDF.exists) {

                    if (localPDF.remove()) {

                        writeLog("TEMPORAL LOCAL ELIMINADO.");

                    } else {

                        writeLog(
                            "ADVERTENCIA: No se pudo eliminar el temporal."
                        );

                        retainedFiles.push(localPDF.fsName);

                    }

                }

            } else {

                retainedFiles.push(localPDF.fsName);

                writeLog("TEMPORAL LOCAL CONSERVADO.");

            }


        } catch (docError) {

            failed++;

            writeError(
                "FALLO EN " + documentName,
                docError
            );


            // Conservar el PDF local si se exporto correctamente
            if (exportOK && localPDF && localPDF.exists) {

                retainedFiles.push(localPDF.fsName);

                writeLog(
                    "PDF LOCAL CONSERVADO PARA RECUPERACION: " +
                    localPDF.fsName
                );

            }


            // Conservar copia provisional si existe
            if (copyOK && stagedPDF && stagedPDF.exists) {

                writeLog(
                    "COPIA PROVISIONAL CONSERVADA: " +
                    stagedPDF.fsName
                );

            }


            errors.push(
                files[i].fsName +
                "\n" + getErrorDetails(docError)
            );


        } finally {

            // Cerrar documento sin guardar modificaciones
            if (doc && doc.isValid) {

                try {

                    doc.close(
                        CONFIG.cerrarSinGuardar
                        ? SaveOptions.NO
                        : SaveOptions.YES
                    );

                    writeLog("Documento cerrado.");

                } catch (closeError) {

                    failed++;

                    writeError(
                        "ERROR AL CERRAR " + documentName,
                        closeError
                    );

                }

            }

        }

    }


} catch (generalError) {

    failed++;

    writeError(
        "ERROR GENERAL DEL PROCESO",
        generalError
    );


} finally {


    // ======================================================
    // 10. RESTAURAR PREFERENCIAS ORIGINALES
    // ======================================================

    try {

        app.pdfExportPreferences.properties =
            oldPDFPreferences;

        writeLog("Preferencias PDF originales restauradas.");

    } catch (restoreError) {

        writeError(
            "ERROR AL RESTAURAR PREFERENCIAS",
            restoreError
        );

    }


    // Restaurar nivel de interaccion
    app.scriptPreferences.userInteractionLevel =
        oldInteraction;

}


// ==========================================================
// 11. INFORME FINAL
// ==========================================================

var nivelesTexto =
    CONFIG.nivelesSubcarpetas === -1
    ? "Todos los niveles"
    : CONFIG.nivelesSubcarpetas;


// Calcular tamaño promedio
var averageSize = 0;

if (completed > 0) {
    averageSize = totalBytes / completed;
}


// Resumen del proceso
var report =

    "PROCESO FINALIZADO\n\n" +

    "Documentos encontrados: " + files.length + "\n" +
    "PDF guardados: " + completed + "\n" +
    "Omitidos: " + skipped + "\n" +
    "Fallidos: " + failed + "\n\n" +

    "CONFIGURACION UTILIZADA\n\n" +

    "Formato: PDF\n" +
    "Un PDF por documento: SI\n" +
    "Todas las paginas: SI\n" +
    "Resolucion: " + CONFIG.resolucionDPI + " DPI\n" +
    "Calidad JPEG: " + CONFIG.calidadJPEGNombre + "\n" +
    "Conservar edicion: " + CONFIG.conservarEdicion + "\n" +
    "Optimizar PDF: " + CONFIG.optimizarPDF + "\n" +
    "Niveles de busqueda: " + nivelesTexto + "\n" +
    "Pliegos: " + CONFIG.pliegos + "\n\n" +

    "TAMAÑO TOTAL: " + formatMB(totalBytes) + "\n" +
    "PROMEDIO POR PDF: " + formatMB(averageSize) + "\n\n" +

    "CARPETA TEMPORAL:\n" +
    tempFolder.fsName + "\n\n" +

    "CARPETA DE DESTINO:\n" +
    destination.fsName;


// Añadir temporales conservados
if (retainedFiles.length > 0) {

    report +=
        "\n\nTEMPORALES CONSERVADOS:\n\n" +
        retainedFiles.join("\n");

}


// Añadir errores
if (errors.length > 0) {

    report +=
        "\n\nDETALLE DE ERRORES:\n\n" +
        errors.join("\n\n");

}


// Registrar resumen final
writeLog("");
writeLog("========================================");
writeLog("RESUMEN FINAL");
writeLog("========================================");
writeLog("Documentos encontrados: " + files.length);
writeLog("PDF guardados: " + completed);
writeLog("Omitidos: " + skipped);
writeLog("Fallidos: " + failed);
writeLog("Tamaño total: " + formatMB(totalBytes));
writeLog("Promedio: " + formatMB(averageSize));
writeLog("Finalizacion: " + getDateTime());
writeLog("LOG: " + (logFile ? logFile.fsName : "No disponible"));


// Mostrar informe
if (CONFIG.mostrarInforme) {

    alert(
        report +
        "\n\nARCHIVO LOG:\n" +
        (logFile ? logFile.fsName : "No disponible")
    );

}
