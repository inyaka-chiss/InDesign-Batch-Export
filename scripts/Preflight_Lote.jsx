#target "InDesign"

// Selector de carpetas de Windows, igual al que usan los exportadores PDF y JPG.
// Se abre desde un BAT temporal y devuelve la carpeta elegida en un archivo temporal.
function selectWindowsFolder(title) {
    var tempPath = Folder.temp.fsName;
    var stamp = (new Date()).getTime();
    var psFile = File(tempPath + "/InDesign_Preflight_Selector_" + stamp + ".ps1");
    var batFile = File(tempPath + "/InDesign_Preflight_Selector_" + stamp + ".bat");
    var resultFile = File(tempPath + "/InDesign_Preflight_Carpeta_" + stamp + ".txt");
    var selectorLog = File(tempPath + "/InDesign_Preflight_Selector_Error.log");

    function psQuote(value) {
        return "'" + value.replace(/'/g, "''") + "'";
    }

    function writeSelectorLog(message) {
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

        writeSelectorLog("Iniciando selector: " + title);
        writeSelectorLog("Archivo BAT: " + batFile.fsName);
        if (!batFile.execute()) throw new Error("Windows no pudo iniciar el archivo BAT.");

        var startTime = new Date().getTime();
        var timeout = 300000;
        while (!resultFile.exists && (new Date().getTime() - startTime) < timeout) {
            $.sleep(250);
        }
        if (!resultFile.exists) throw new Error("Tiempo agotado esperando la selección de carpeta.");

        resultFile.encoding = "UTF-8";
        if (!resultFile.open("r")) throw new Error("No se pudo leer el resultado del selector.");
        var selectedPath = resultFile.read();
        resultFile.close();
        selectedPath = selectedPath.replace(/^\uFEFF/, "").replace(/^\s+|\s+$/g, "");

        if (selectedPath === "CANCELLED" || !selectedPath) return null;
        var selectedFolder = Folder(selectedPath);
        if (!selectedFolder.exists) throw new Error("La carpeta seleccionada no existe: " + selectedPath);
        writeSelectorLog("Carpeta seleccionada: " + selectedFolder.fsName);
        return selectedFolder;
    } catch (e) {
        writeSelectorLog("ERROR en selector: " + e.message);
        alert("Error en el selector de carpetas de Windows:\n\n" + e.message +
            "\n\nRegistro del selector:\n" + selectorLog.fsName);
        return null;
    } finally {
        if (psFile.exists) psFile.remove();
        if (batFile.exists) batFile.remove();
    }
}

function collectInddFiles(folder, results, visitedFolders) {
    if (!visitedFolders) visitedFolders = {};
    var folderKey = folder.fsName.toLowerCase();
    if (visitedFolders[folderKey]) return;
    visitedFolders[folderKey] = true;

    var items = folder.getFiles();
    for (var i = 0; i < items.length; i++) {
        if (items[i] instanceof File && /\.indd$/i.test(items[i].name)) {
            results.push(items[i]);
        } else if (items[i] instanceof Folder) {
            collectInddFiles(items[i], results, visitedFolders);
        }
    }
}

function ensureFolderExists(folder) {
    if (folder.exists) return true;
    var parent = folder.parent;
    if (!parent || parent.fsName === folder.fsName) return false;
    if (!parent.exists && !ensureFolderExists(parent)) return false;
    return folder.create();
}

function removeEmptyReportFolders(folder, rootPath) {
    var items = folder.getFiles();
    for (var i = 0; i < items.length; i++) {
        if (items[i] instanceof Folder) {
            removeEmptyReportFolders(items[i], rootPath);
        }
    }

    if (folder.fsName !== rootPath && folder.getFiles().length === 0) {
        try { folder.remove(); } catch (e) {}
    }
}

function getRelativeFolderPath(rootFolder, childFolder) {
    var rootPath = rootFolder.fsName;
    if (rootPath.charAt(rootPath.length - 1) !== "/" &&
        rootPath.charAt(rootPath.length - 1) !== "\\") {
        rootPath += "/";
    }
    return childFolder.fsName.substring(rootPath.length).replace(/\\/g, "/");
}

function getReadableFileName(file) {
    try {
        return decodeURI(file.name);
    } catch (e) {
        return file.name;
    }
}

function processHasPreflightErrors(process) {
    var aggregated = process.aggregatedResults;
    var errorList = null;

    // ExtendScript expone aggregatedResults como [nombreDocumento, perfil, errores].
    if (aggregated && aggregated.length >= 3 && aggregated[2] instanceof Array) {
        errorList = aggregated[2];
    } else if (aggregated && aggregated.length > 0 &&
               aggregated[0] && aggregated[0].results instanceof Array) {
        // Compatibilidad con versiones que devuelven objetos por documento.
        errorList = aggregated[0].results;
    }

    if (errorList !== null) return errorList.length > 0;

    var resultText = String(process.processResults);
    resultText = resultText.replace(/^\uFEFF/, "").replace(/^\s+|\s+$/g, "");
    return resultText !== "" && !/^none$/i.test(resultText);
}

/*
    Preflight por lotes para Adobe InDesign.
    Analiza los archivos INDD de una carpeta, uno por uno, sin guardar cambios.
    Los informes individuales se crean solamente para los documentos con errores.
*/

(function () {
    var oldInteractionLevel = app.scriptPreferences.userInteractionLevel;
    var sourceFolder = selectWindowsFolder("Selecciona la carpeta con los archivos de InDesign");
    if (!sourceFolder) return;

    var profiles = app.preflightProfiles;
    if (profiles.length === 0) {
        alert("InDesign no tiene perfiles de Preflight disponibles.");
        return;
    }

    var profileNames = [];
    for (var p = 0; p < profiles.length; p++) {
        profileNames.push(profiles[p].name);
    }

    var profileDialog = new Window("dialog", "Perfil de Preflight");
    profileDialog.orientation = "column";
    profileDialog.alignChildren = ["fill", "top"];
    profileDialog.add("statictext", undefined, "Selecciona el perfil que se aplicará a cada documento:");
    var profileList = profileDialog.add("dropdownlist", undefined, profileNames);
    profileList.selection = 0;
    var buttonGroup = profileDialog.add("group");
    buttonGroup.alignment = "right";
    buttonGroup.add("button", undefined, "Cancelar", {name: "cancel"});
    buttonGroup.add("button", undefined, "Continuar", {name: "ok"});
    if (profileDialog.show() !== 1) return;

    var selectedProfile = profiles[profileList.selection.index];
    var files = [];
    collectInddFiles(sourceFolder, files);
    files.sort(function (a, b) {
        var left = a.fsName.toLowerCase();
        var right = b.fsName.toLowerCase();
        return left < right ? -1 : (left > right ? 1 : 0);
    });

    if (files.length === 0) {
        alert("No se encontraron archivos .indd en la carpeta seleccionada.");
        return;
    }

    var reportFolder = new Folder(sourceFolder.fsName + "/Informes_Preflight");
    if (!reportFolder.exists && !reportFolder.create()) {
        alert("No se pudo crear la carpeta de informes:\r" + reportFolder.fsName);
        return;
    }
    // Quitar carpetas vacías que quedaron de los falsos positivos anteriores.
    removeEmptyReportFolders(reportFolder, reportFolder.fsName);

    var failed = [];
    var processingErrors = [];
    var oldEnableRedraw = app.scriptPreferences.enableRedraw;
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;
    app.scriptPreferences.enableRedraw = false;

    try {
        for (var i = 0; i < files.length; i++) {
            var doc = null;
            var process = null;
            try {
                doc = app.open(files[i], false);
                process = app.preflightProcesses.add(doc, selectedProfile);

                // Adobe recomienda esperar y luego leer processResults. El valor
                // booleano de waitForProcess no se usa como indicador de errores.
                process.waitForProcess();
                var hasFindings = processHasPreflightErrors(process);

                if (hasFindings) {
                    var relativeFolder = getRelativeFolderPath(sourceFolder, files[i].parent);
                    var reportDir = new Folder(reportFolder.fsName + (relativeFolder ? "/" + relativeFolder : ""));
                    if (!ensureFolderExists(reportDir)) {
                        throw new Error("No se pudo crear la carpeta del informe: " + reportDir.fsName);
                    }
                    var reportFile = new File(reportDir.fsName + "/" + getReadableFileName(files[i]).replace(/\.indd$/i, "") + "_Preflight.txt");
                    process.saveReport(reportFile, false);
                    if (!reportFile.exists || reportFile.length <= 0) {
                        throw new Error("InDesign no creó el informe de Preflight: " + reportFile.fsName);
                    }
                    failed.push(files[i].fsName + " -> " + reportFile.fsName);
                }
            } catch (fileError) {
                processingErrors.push(getReadableFileName(files[i]) + ": " + fileError.toString());
            } finally {
                try { if (process && process.isValid) process.remove(); } catch (removeError) {}
                try { if (doc && doc.isValid) doc.close(SaveOptions.NO); } catch (closeError) {}
            }
        }
    } finally {
        app.scriptPreferences.enableRedraw = oldEnableRedraw;
        app.scriptPreferences.userInteractionLevel = oldInteractionLevel;
    }

    var summary = new File(reportFolder.fsName + "/Resumen_Preflight.txt");
    summary.encoding = "UTF-8";
    if (summary.open("w")) {
        summary.write("\uFEFF");
        summary.writeln("RESUMEN DE PREFLIGHT");
        summary.writeln("Perfil: " + selectedProfile.name);
        summary.writeln("Carpeta: " + sourceFolder.fsName);
        summary.writeln("Archivos revisados: " + files.length);
        summary.writeln("Archivos con errores: " + failed.length);
        summary.writeln("Errores de procesamiento: " + processingErrors.length);
        summary.writeln("");
        summary.writeln("DOCUMENTOS CON ERRORES");
        if (failed.length === 0) summary.writeln("Ninguno.");
        for (var f = 0; f < failed.length; f++) summary.writeln("- " + failed[f]);
        summary.writeln("");
        summary.writeln("ERRORES AL PROCESAR");
        if (processingErrors.length === 0) summary.writeln("Ninguno.");
        for (var e = 0; e < processingErrors.length; e++) summary.writeln("- " + processingErrors[e]);
        summary.close();
    }

    alert("Preflight terminado.\r\rArchivos revisados: " + files.length +
        "\rCon errores: " + failed.length +
        "\rErrores de procesamiento: " + processingErrors.length +
        "\r\rInformes: " + reportFolder.fsName);
})();

