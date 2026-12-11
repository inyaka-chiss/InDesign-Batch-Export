#target "InDesign"

/************************************************************
 * EXPORTADOR MASIVO INDESIGN A JPG
 * Compatible con Adobe InDesign ExtendScript
 * Selector de carpetas de Windows y registro LOG.
 ************************************************************/


// ==========================================================
// 1. CONFIGURACION GENERAL
// ==========================================================

var CONFIG = {

    // CALIDAD JPG
    // JPEGOptionsQuality.MAXIMUM = Calidad maxima
    // JPEGOptionsQuality.HIGH    = Calidad alta
    // JPEGOptionsQuality.MEDIUM  = Calidad media
    // JPEGOptionsQuality.LOW     = Calidad baja
    calidad: JPEGOptionsQuality.MAXIMUM,

    // RESOLUCION DE EXPORTACION
    // 72  = Pantalla
    // 150 = Calidad intermedia
    // 300 = Impresion de alta calidad
    resolucion: 300,

    // NIVELES DE SUBCARPETAS
    // 0  = Solo carpeta principal
    // 1  = Un nivel de subcarpetas
    // 2  = Dos niveles de subcarpetas
    // 3  = Tres niveles de subcarpetas
    // -1 = Todos los niveles
    nivelesSubcarpetas: 1,

    // EXPORTACION DE PAGINAS
    // true  = Un JPG independiente por pagina
    // false = Un JPG del documento completo
    paginasIndividuales: true,

    // ANTIALIASING
    // true  = Suaviza bordes y elementos
    // false = Desactiva suavizado
    antialias: true,

    // USAR SANGRADO DEL DOCUMENTO
    // true  = Amplia el JPG usando los valores de sangrado
    //         definidos en las preferencias del documento INDD.
    // false = Exporta al limite de la pagina, sin sangrado.
    usarSangradoDocumento: true,

    // EXPORTAR PLIEGOS
    // false = Paginas individuales
    // true  = Paginas enfrentadas
    pliegos: false,

    // REEMPLAZAR ARCHIVOS EXISTENTES
    // true  = Reemplaza JPG existentes
    // false = No reemplaza
    reemplazarExistentes: true,

    // CERRAR DOCUMENTOS
    // true  = Cierra sin guardar cambios
    // false = Guarda antes de cerrar
    cerrarSinGuardar: true,

    // GENERAR ARCHIVO LOG
    // true  = Guarda un registro detallado en la carpeta temporal
    // false = No genera el LOG principal
    generarLog: true,

    // MOSTRAR INFORME FINAL
    mostrarInforme: true,

    // PAUSAR CADA CANTIDAD DE DOCUMENTOS PROCESADOS
    // Se pregunta si se desea continuar o detener el proceso.
    maxArchivosPorLote: 10

};


// ==========================================================
// 2. FUNCIONES GENERALES Y REGISTRO LOG
// ==========================================================

var logFile = null;
var logFolder = Folder(Folder.temp.fsName + "/InDesign_JPG_Export");

function safeName(name) {
    return name.replace(/[\\\/:*?"<>|]/g, "_");
}

function pad(number) {
    return ("000" + number).slice(-3);
}

function twoDigits(number) {
    return ("0" + number).slice(-2);
}

function getTimestamp() {
    var d = new Date();
    return d.getFullYear() +
        twoDigits(d.getMonth() + 1) +
        twoDigits(d.getDate()) + "_" +
        twoDigits(d.getHours()) +
        twoDigits(d.getMinutes()) +
        twoDigits(d.getSeconds());
}

function getDateTime() {
    return new Date().toString();
}

function getErrorDetails(e) {
    var message = e.message || String(e);
    if (e.number !== undefined) message += " | Codigo: " + e.number;
    if (e.line !== undefined) message += " | Linea: " + e.line;
    return message;
}

function formatMB(bytes) {
    return (bytes / 1048576).toFixed(2) + " MB";
}

function askContinue(processed, remaining) {

    var previousLevel = app.scriptPreferences.userInteractionLevel;
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.INTERACT_WITH_ALL;

    try {
        var dialog = new Window("dialog", "Exportacion JPG");
        dialog.orientation = "column";
        dialog.alignChildren = ["fill", "top"];

        dialog.add("statictext", undefined,
            "Se procesaron " + processed + " documentos.");

        dialog.add("statictext", undefined,
            "Quedan " + remaining + " documentos pendientes.");

        dialog.add("statictext", undefined,
            "¿Deseas continuar con el siguiente grupo de archivos?");

        var buttons = dialog.add("group");
        buttons.alignment = "center";

        var continueButton = buttons.add("button", undefined, "Continuar", {name: "ok"});
        var stopButton = buttons.add("button", undefined, "Detener", {name: "cancel"});

        var answer = false;
        continueButton.onClick = function () {
            answer = true;
            dialog.close();
        };
        stopButton.onClick = function () {
            answer = false;
            dialog.close();
        };

        dialog.show();
        return answer;

    } finally {
        app.scriptPreferences.userInteractionLevel = previousLevel;
    }
}

function createLog() {
    if (!CONFIG.generarLog) return;

    if (!logFolder.exists && !logFolder.create()) {
        throw new Error("No se pudo crear la carpeta LOG: " + logFolder.fsName);
    }

    logFile = File(logFolder.fsName + "/Exportacion_JPG_" + getTimestamp() + ".log");
    logFile.encoding = "UTF-8";

    if (!logFile.open("w")) {
        throw new Error("No se pudo crear el archivo LOG.");
    }

    logFile.writeln("========================================");
    logFile.writeln("REGISTRO DE EXPORTACION INDESIGN JPG");
    logFile.writeln("========================================");
    logFile.writeln("Inicio: " + getDateTime());
    logFile.writeln("Resolucion: " + CONFIG.resolucion + " DPI");
    logFile.writeln("Calidad: " + String(CONFIG.calidad));
    logFile.writeln("Usar sangrado del documento: " + CONFIG.usarSangradoDocumento);
    logFile.writeln("Niveles de busqueda: " + CONFIG.nivelesSubcarpetas);
    logFile.writeln("");
    logFile.close();
}

function writeLog(message) {
    if (!CONFIG.generarLog || !logFile) return;
    if (logFile.open("a")) {
        logFile.writeln("[" + getDateTime() + "] " + message);
        logFile.close();
    }
}

function writeError(title, error) {
    writeLog("ERROR: " + title);
    writeLog("DETALLE: " + getErrorDetails(error));
}


// ==========================================================
// 2.1. COMPROBACION PREFLIGHT DEL DOCUMENTO
// ==========================================================

function getPreflightProfileByName(profileName) {

    if (!profileName) return null;

    var profiles = app.preflightProfiles;

    for (var i = 0; i < profiles.length; i++) {
        var profile = profiles.item(i);
        if (profile.isValid && profile.name === profileName) return profile;
    }

    return null;
}


function getDocumentPreflightProfile(doc) {

    var docOptions = doc.preflightOptions;
    var appOptions = app.preflightOptions;

    // InDesign permite desactivar Preflight por documento o globalmente.
    // Si cualquiera de los dos interruptores está apagado, no se ejecuta
    // ninguna comprobación Preflight para este documento.
    if (docOptions.preflightOff === true || appOptions.preflightOff === true) {
        return {
            disabled: true,
            profile: null
        };
    }

    var profileSetting = docOptions.preflightWorkingProfile;
    var profile = null;
    var profileName = "";

    // Si InDesign devuelve directamente el objeto PreflightProfile.
    try {
        if (profileSetting && profileSetting.isValid === true) {
            profile = profileSetting;
        }
    } catch (profileObjectError) {}

    // Si devuelve el nombre del perfil, buscarlo en los perfiles disponibles.
    if (!profile && typeof profileSetting === "string") {
        profileName = profileSetting.replace(/^\\s+|\\s+$/g, "");
        profile = getPreflightProfileByName(profileName);
    }

    // Respetar la política de perfil de trabajo de InDesign.
    // Cuando la política es USE_WORKING_PROFILE, tomar el perfil global
    // seleccionado en las preferencias de Preflight de la aplicación.
    try {
        var policy = String(docOptions.preflightProfilePolicy);
        if (policy.indexOf("USE_WORKING_PROFILE") >= 0) {
            var appProfileSetting = appOptions.preflightWorkingProfile;

            if (appProfileSetting && appProfileSetting.isValid === true) {
                profile = appProfileSetting;
            } else if (typeof appProfileSetting === "string") {
                profile = getPreflightProfileByName(
                    appProfileSetting.replace(/^\\s+|\\s+$/g, "")
                );
            }
        }
    } catch (policyError) {
        writeLog("AVISO: no se pudo leer la politica de perfil: " + getErrorDetails(policyError));
    }

    // Último recurso: usar el perfil de trabajo global de InDesign.
    if (!profile) {
        var globalSetting = appOptions.preflightWorkingProfile;

        try {
            if (globalSetting && globalSetting.isValid === true) {
                profile = globalSetting;
            } else if (typeof globalSetting === "string") {
                profile = getPreflightProfileByName(
                    globalSetting.replace(/^\\s+|\\s+$/g, "")
                );
            }
        } catch (globalProfileError) {}
    }

    if (!profile || !profile.isValid) return null;

    return {
        disabled: false,
        profile: profile
    };
}


// Ejecuta el perfil configurado en las opciones de Preflight de InDesign.
// Solo bloquea cuando el proceso devuelve hallazgos reales.
// Las advertencias o mensajes no se consideran errores por sí solos.

function runDocumentPreflight(doc) {

    var process = null;
    var result = {
        passed: false,
        profileName: "No disponible",
        details: []
    };

    try {

        var profileSelection = getDocumentPreflightProfile(doc);

        if (profileSelection && profileSelection.disabled) {
            result.passed = true;
            result.profileName = "Preflight desactivado en el documento";
            writeLog("PREFLIGHT: desactivado en las opciones del documento; se continúa sin bloquear.");
            return result;
        }

        if (!profileSelection || !profileSelection.profile) {
            result.details.push("No se pudo identificar el perfil Preflight configurado en InDesign (documento o preferencias de la aplicación).");
            return result;
        }

        var profile = profileSelection.profile;
        result.profileName = profile.name;
        writeLog("PREFLIGHT: ejecutando perfil configurado \"" + result.profileName + "\".");

        process = app.preflightProcesses.add(doc, profile);

        if (process.waitForProcess() !== true) {
            result.details.push("La comprobacion Preflight no finalizo correctamente.");
            return result;
        }

        // InDesign devuelve processResults como texto. Limpiar espacios y
        // saltos de línea antes de comparar para evitar falsos positivos.
        var processResults = String(process.processResults)
            .replace(/^\\s+|\\s+$/g, "");

        writeLog("PREFLIGHT RESULTADO BRUTO: " + processResults);

        var aggregated = process.aggregatedResults;
        var findings = aggregated && aggregated.length > 2 ? aggregated[2] : null;
        var findingCount = findings && findings.length ? findings.length : 0;

        // "None" o una lista agregada existente y vacía significa que no hay hallazgos.
        if (processResults.toLowerCase() === "none" ||
            (findings !== null && findings.length === 0)) {
            result.passed = true;
            writeLog("PREFLIGHT: sin hallazgos. Se permite exportar.");
            return result;
        }

        // Si InDesign informa un resultado distinto de "None" pero no entrega
        // la lista agregada, no se debe asumir que el documento está correcto.
        if (findings === null) {
            result.details.push("Preflight devolvio un resultado sin lista de hallazgos: " + processResults);
            return result;
        }

        for (var j = 0; j < findings.length; j++) {
            var finding = findings[j];
            var detail = "";

            var errorName = finding.errorName || finding[1];
            var pageNumber = finding.pageNumber || finding[2];
            var errorInfo = finding.errorInfo || finding[3];
            var errorDetail = finding.errorDetail || finding[4];

            if (errorName) detail += errorName;
            if (pageNumber) detail += " | Pagina: " + pageNumber;
            if (errorInfo) detail += " | " + errorInfo;

            if (errorDetail && errorDetail.length) {
                for (var k = 0; k < errorDetail.length; k++) {
                    var item = errorDetail[k];
                    var itemLabel = item.label || item[0];
                    var itemDescription = item.description || item[1];
                    if (itemLabel) detail += " | " + itemLabel;
                    if (itemDescription) detail += ": " + itemDescription;
                }
            }

            result.details.push(detail || String(finding));
        }

        if (result.details.length === 0) {
            result.details.push(processResults || "Preflight devolvio hallazgos sin descripcion.");
        }

        return result;

    } catch (preflightError) {
        result.details.push("Error al ejecutar Preflight: " + getErrorDetails(preflightError));
        return result;

    } finally {
        if (process && process.isValid) {
            try {
                process.remove();
            } catch (removeError) {
                writeLog("AVISO: no se pudo liberar el proceso Preflight: " + getErrorDetails(removeError));
            }
        }
    }
}


// ==========================================================
// 3. SELECTOR DE CARPETAS DE WINDOWS
// ==========================================================

// Abre el cuadro de Windows con acceso rapido y navegacion.
// Se inicia PowerShell mediante un archivo BAT usando File.execute(),
// metodo que fue probado desde el entorno ExtendScript del usuario.
// El LOG independiente del selector se guarda directamente en %TEMP%.

function selectWindowsFolder(title) {

    var tempPath = Folder.temp.fsName;
    var stamp = (new Date()).getTime();

    var psFile = File(tempPath + "/InDesign_JPG_Selector_" + stamp + ".ps1");
    var batFile = File(tempPath + "/InDesign_JPG_Selector_" + stamp + ".bat");
    var resultFile = File(tempPath + "/InDesign_JPG_Carpeta_" + stamp + ".txt");
    var selectorLog = File(tempPath + "/InDesign_JPG_Selector_Error.log");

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
        if (!psFile.open("w")) throw new Error("No se pudo crear el archivo PowerShell.");
        psFile.write(psScript);
        psFile.close();

        var batScript =
            '@echo off\r\n' +
            'powershell.exe -NoProfile -STA -ExecutionPolicy Bypass -WindowStyle Normal -File "' +
            psFile.fsName + '"\r\n';

        batFile.encoding = "UTF-8";
        if (!batFile.open("w")) throw new Error("No se pudo crear el archivo BAT.");
        batFile.write(batScript);
        batFile.close();

        selectorWriteLog("Iniciando selector: " + title);
        selectorWriteLog("Archivo BAT: " + batFile.fsName);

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

        selectorWriteLog("ERROR en selector: " + getErrorDetails(e));
        alert(
            "Error en el selector de carpetas de Windows:\n\n" +
            getErrorDetails(e) +
            "\n\nRegistro del selector:\n" + selectorLog.fsName
        );
        return null;

    } finally {

        if (psFile.exists) psFile.remove();
        if (batFile.exists) batFile.remove();

    }
}


// ==========================================================
// 4. BUSQUEDA RECURSIVA DE DOCUMENTOS INDD
// ==========================================================

function findIndd(folder, currentLevel, maxLevel, results) {

    var items = folder.getFiles();

    for (var i = 0; i < items.length; i++) {

        var item = items[i];

        if (item instanceof File && /\.indd$/i.test(item.name)) {
            results.push(item);

        } else if (item instanceof Folder) {

            if (maxLevel === -1 || currentLevel < maxLevel) {
                findIndd(item, currentLevel + 1, maxLevel, results);
            }
        }
    }
}


// ==========================================================
// 5. SELECCION DE CARPETAS Y PREPARACION DEL LOG
// ==========================================================

var source = selectWindowsFolder(
    "Selecciona la carpeta principal con archivos INDD"
);

if (!source) exit();

var destination = selectWindowsFolder(
    "Selecciona la carpeta de destino JPG"
);

if (!destination) exit();

try {
    createLog();
} catch (logError) {
    alert("No se pudo iniciar el archivo LOG:\n\n" + getErrorDetails(logError));
    exit();
}

writeLog("CARPETA ORIGEN: " + source.fsName);
writeLog("CARPETA DESTINO: " + destination.fsName);
writeLog("CARPETA LOG: " + logFolder.fsName);
writeLog("Configuracion: resolucion=" + CONFIG.resolucion +
    ", niveles=" + CONFIG.nivelesSubcarpetas +
    ", paginasIndividuales=" + CONFIG.paginasIndividuales +
    ", pliegos=" + CONFIG.pliegos +
    ", usarSangradoDocumento=" + CONFIG.usarSangradoDocumento +
    ", reemplazarExistentes=" + CONFIG.reemplazarExistentes);


// ==========================================================
// 6. VALIDACION Y BUSQUEDA DE DOCUMENTOS
// ==========================================================

if (CONFIG.nivelesSubcarpetas < -1 ||
    CONFIG.nivelesSubcarpetas !== Math.floor(CONFIG.nivelesSubcarpetas)) {
    var depthError = new Error("El nivel de busqueda no es valido.");
    writeError("CONFIGURACION DE PROFUNDIDAD", depthError);
    alert(depthError.message + "\n\nLOG:\n" + (logFile ? logFile.fsName : "No disponible"));
    exit();
}

if (CONFIG.resolucion < 9 || CONFIG.resolucion > 2400) {
    var dpiError = new Error("La resolucion debe estar entre 9 y 2400 DPI.");
    writeError("CONFIGURACION DE RESOLUCION", dpiError);
    alert(dpiError.message + "\n\nLOG:\n" + (logFile ? logFile.fsName : "No disponible"));
    exit();
}

var files = [];

try {
    findIndd(source, 0, CONFIG.nivelesSubcarpetas, files);
} catch (searchError) {
    writeError("ERROR DURANTE LA BUSQUEDA", searchError);
    alert("Error durante la busqueda:\n\n" + getErrorDetails(searchError) +
        "\n\nLOG:\n" + logFile.fsName);
    exit();
}

files.sort(function (a, b) {
    var x = a.fsName.toLowerCase();
    var y = b.fsName.toLowerCase();
    return x < y ? -1 : (x > y ? 1 : 0);
});

writeLog("DOCUMENTOS ENCONTRADOS: " + files.length);

if (files.length === 0) {
    writeLog("No se encontraron archivos INDD.");
    alert("NO SE ENCONTRARON ARCHIVOS INDD.\n\nLOG:\n" + logFile.fsName);
    exit();
}


// ==========================================================
// 7. VARIABLES DE CONTROL Y PREFERENCIAS
// ==========================================================

var completed = 0;
var exportedPages = 0;
var skippedPages = 0;
var failedPages = 0;
var failedDocuments = 0;
var preflightCheckedDocuments = 0;
var preflightBlockedDocuments = 0;
var totalBytes = 0;
var errors = [];

var oldInteraction = app.scriptPreferences.userInteractionLevel;
var oldPreferences = app.jpegExportPreferences.properties;


// ==========================================================
// 8. PROCESAMIENTO DE DOCUMENTOS
// ==========================================================

try {

    app.scriptPreferences.userInteractionLevel =
        UserInteractionLevels.NEVER_INTERACT;

    app.jpegExportPreferences.jpegQuality = CONFIG.calidad;
    app.jpegExportPreferences.exportResolution = CONFIG.resolucion;
    app.jpegExportPreferences.antiAlias = CONFIG.antialias;

    // Aplicar los valores de sangrado definidos en cada documento INDD.
    app.jpegExportPreferences.useDocumentBleeds =
        CONFIG.usarSangradoDocumento;

    app.jpegExportPreferences.exportingSpread = CONFIG.pliegos;
    app.jpegExportPreferences.jpegExportRange = ExportRangeOrAllPages.EXPORT_RANGE;

    writeLog("========================================");
    writeLog("INICIO DEL PROCESAMIENTO JPG");
    writeLog("========================================");

    var processedInBatch = 0;
    var stoppedByUser = false;

    for (var i = 0; i < files.length; i++) {

        var doc = null;
        var keepDocumentOpen = false;
        var pageErrors = 0;
        var documentPagesBefore = exportedPages;
        var documentName = files[i].name;
        var startTime = new Date().getTime();

        writeLog("");
        writeLog("----------------------------------------");
        writeLog("DOCUMENTO " + (i + 1) + " DE " + files.length);
        writeLog("INDD: " + files[i].fsName);

        try {

            writeLog("Abriendo documento...");
            doc = app.open(files[i]);

            var name = safeName(files[i].name.replace(/\.indd$/i, ""));
            writeLog("Paginas detectadas: " + doc.pages.length);

            // Comprobacion preliminar usando el perfil Preflight de InDesign.
            preflightCheckedDocuments++;
            var preflightResult = runDocumentPreflight(doc);

            writeLog("PREFLIGHT PERFIL: " + preflightResult.profileName);

            if (!preflightResult.passed) {
                keepDocumentOpen = true;
                preflightBlockedDocuments++;
                failedDocuments++;

                writeLog("PREFLIGHT: DOCUMENTO BLOQUEADO. No se exportaran JPG.");
                writeLog("ACCION: documento dejado abierto para correccion y exportacion manual.");

                for (var pf = 0; pf < preflightResult.details.length; pf++) {
                    var preflightMessage = preflightResult.details[pf];
                    errors.push(files[i].fsName + " - PREFLIGHT: " + preflightMessage);
                    writeLog("PREFLIGHT ERROR: " + preflightMessage);
                }

                continue;
            }

            writeLog("PREFLIGHT: sin errores. Se inicia la exportacion JPG.");

            for (var p = 0; p < doc.pages.length; p++) {

                try {

                    var page = doc.pages[p];
                    var pageName = CONFIG.paginasIndividuales ? pad(p + 1) : "COMPLETO";
                    var outputFile = File(
                        destination.fsName + "/" + name + "_" + pageName + ".jpg"
                    );

                    app.jpegExportPreferences.pageString =
                        CONFIG.paginasIndividuales ? page.name : "";

                    if (outputFile.exists) {
                        if (CONFIG.reemplazarExistentes) {
                            if (!outputFile.remove()) {
                                throw new Error("No se pudo reemplazar el JPG existente.");
                            }
                        } else {
                            skippedPages++;
                            writeLog("OMITIDO: ya existe " + outputFile.fsName);
                            if (!CONFIG.paginasIndividuales) break;
                            continue;
                        }
                    }

                    doc.exportFile(ExportFormat.JPG, outputFile, false);

                    if (!outputFile.exists || outputFile.length <= 0) {
                        throw new Error("El JPG no se genero correctamente o esta vacio.");
                    }

                    exportedPages++;
                    totalBytes += outputFile.length;
                    writeLog("JPG EXPORTADO: " + outputFile.fsName);
                    writeLog("TAMAÑO: " + formatMB(outputFile.length));

                    if (!CONFIG.paginasIndividuales) break;

                } catch (pageError) {

                    pageErrors++;
                    failedPages++;
                    keepDocumentOpen = true;
                    errors.push(files[i].fsName + " - Pagina " + (p + 1) + ": " + getErrorDetails(pageError));
                    writeError("FALLO EN " + documentName + " - PAGINA " + (p + 1), pageError);

                }
            }

            if (pageErrors === 0) {
                completed++;
                writeLog("RESULTADO DEL DOCUMENTO: COMPLETADO");
            } else {
                failedDocuments++;
                writeLog("RESULTADO DEL DOCUMENTO: CON INCIDENCIAS (" + pageErrors + ")");
            }

            writeLog("TIEMPO DEL DOCUMENTO: " +
                ((new Date().getTime() - startTime) / 1000).toFixed(1) + " segundos");

        } catch (docError) {

            if (doc && doc.isValid) keepDocumentOpen = true;
            failedDocuments++;
            errors.push(files[i].fsName + ": " + getErrorDetails(docError));
            writeError("FALLO AL PROCESAR DOCUMENTO " + documentName, docError);

        } finally {

            if (doc && doc.isValid && !keepDocumentOpen) {
                try {
                    doc.close(CONFIG.cerrarSinGuardar ? SaveOptions.NO : SaveOptions.YES);
                    writeLog("Documento cerrado.");
                } catch (closeError) {
                    failedDocuments++;
                    errors.push("Error al cerrar " + documentName + ": " + getErrorDetails(closeError));
                    writeError("ERROR AL CERRAR " + documentName, closeError);
                }
            } else if (doc && doc.isValid && keepDocumentOpen) {
                writeLog("Documento permanece abierto por incidencias para correccion manual.");
            }
        }

        // Cada documento se procesa individualmente. Los correctos se cierran
        // en el finally; los que presentan errores permanecen abiertos.
        processedInBatch++;

        if (processedInBatch >= CONFIG.maxArchivosPorLote && (i + 1) < files.length) {
            var remainingFiles = files.length - (i + 1);
            writeLog("PAUSA: se procesaron " + processedInBatch + " documentos del lote.");

            if (askContinue(processedInBatch, remainingFiles)) {
                writeLog("El usuario eligio CONTINUAR.");
                processedInBatch = 0;
            } else {
                writeLog("El usuario eligio DETENER el proceso.");
                stoppedByUser = true;
                break;
            }
        }
    }

} catch (generalError) {

    writeError("ERROR GENERAL DEL PROCESO", generalError);
    errors.push("ERROR GENERAL: " + getErrorDetails(generalError));

} finally {

    try {
        app.jpegExportPreferences.properties = oldPreferences;
        writeLog("Preferencias JPG originales restauradas.");
    } catch (restoreError) {
        writeError("ERROR AL RESTAURAR PREFERENCIAS JPG", restoreError);
    }

    app.scriptPreferences.userInteractionLevel = oldInteraction;
}


// ==========================================================
// 9. INFORME FINAL
// ==========================================================

var nivelesTexto = CONFIG.nivelesSubcarpetas === -1
    ? "Todos los niveles"
    : CONFIG.nivelesSubcarpetas;

var averageSize = exportedPages > 0 ? totalBytes / exportedPages : 0;

var report =
    "PROCESO FINALIZADO\n\n" +
    "Documentos encontrados: " + files.length + "\n" +
    "Proceso detenido por el usuario: " + stoppedByUser + "\n" +
    "Documentos completados: " + completed + "\n" +
    "Documentos con incidencias: " + failedDocuments + "\n" +
    "Documentos comprobados con Preflight: " + preflightCheckedDocuments + "\n" +
    "Documentos bloqueados por Preflight: " + preflightBlockedDocuments + "\n" +
    "JPG exportados: " + exportedPages + "\n" +
    "Paginas omitidas: " + skippedPages + "\n" +
    "Paginas fallidas: " + failedPages + "\n\n" +
    "CONFIGURACION UTILIZADA\n\n" +
    "Formato: JPG\n" +
    "Resolucion: " + CONFIG.resolucion + " DPI\n" +
    "Calidad: MAXIMUM\n" +
    "Niveles de busqueda: " + nivelesTexto + "\n" +
    "Paginas individuales: " + CONFIG.paginasIndividuales + "\n" +
    "Pliegos: " + CONFIG.pliegos + "\n" +
    "Usar sangrado del documento: " + CONFIG.usarSangradoDocumento + "\n\n" +
    "TAMAÑO TOTAL: " + formatMB(totalBytes) + "\n" +
    "PROMEDIO POR JPG: " + formatMB(averageSize) + "\n\n" +
    "CARPETA DE DESTINO:\n" + destination.fsName + "\n\n" +
    "CARPETA LOG:\n" + logFolder.fsName;

if (errors.length > 0) {
    report += "\n\nDETALLE DE INCIDENCIAS:\n\n" + errors.join("\n\n");
}

writeLog("");
writeLog("========================================");
writeLog("RESUMEN FINAL");
writeLog("========================================");
writeLog("Documentos encontrados: " + files.length);
writeLog("Proceso detenido por el usuario: " + stoppedByUser);
writeLog("Documentos completados: " + completed);
writeLog("Documentos con incidencias: " + failedDocuments);
writeLog("Documentos comprobados con Preflight: " + preflightCheckedDocuments);
writeLog("Documentos bloqueados por Preflight: " + preflightBlockedDocuments);
writeLog("JPG exportados: " + exportedPages);
writeLog("Paginas omitidas: " + skippedPages);
writeLog("Paginas fallidas: " + failedPages);
writeLog("Tamaño total: " + formatMB(totalBytes));
writeLog("Promedio por JPG: " + formatMB(averageSize));
writeLog("Finalizacion: " + getDateTime());
writeLog("LOG: " + (logFile ? logFile.fsName : "No disponible"));

if (CONFIG.mostrarInforme) {
    alert(report + "\n\nARCHIVO LOG:\n" + (logFile ? logFile.fsName : "No disponible"));
}
