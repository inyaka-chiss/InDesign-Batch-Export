#target "InDesign"

// Selector de carpetas de Windows, igual al que usan los exportadores PDF y JPG.
// Se abre desde un BAT temporal y devuelve la carpeta elegida en un archivo temporal.
function selectWindowsFolder(title) {
    var tempPath = Folder.temp.fsName;
    var stamp = (new Date()).getTime();
    var psFile = File(tempPath + "/InDesign_Preflight_Selector_" + stamp + ".ps1");
    var batFile = File(tempPath + "/InDesign_Preflight_Selector_" + stamp + ".bat");
    var resultFile = File(tempPath + "/InDesign_Preflight_Carpeta_" + stamp + ".txt");

    function psQuote(value) {
        return "'" + value.replace(/'/g, "''") + "'";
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
        return selectedFolder;
    } catch (e) {
        alert("Error en el selector de carpetas de Windows:\n\n" + e.message);
        return null;
    } finally {
        if (psFile.exists) psFile.remove();
        if (batFile.exists) batFile.remove();
        if (resultFile.exists) resultFile.remove();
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

function showPreflightSummary(totalFiles, failedFiles, processingErrors) {
    var lines = [];
    if (failedFiles.length === 0) {
        lines.push("Ningún archivo presentó errores de Preflight.");
    } else {
        lines.push("ARCHIVOS AFECTADOS:");
        for (var i = 0; i < failedFiles.length; i++) {
            lines.push("- " + failedFiles[i].fsName);
        }
    }

    if (processingErrors.length > 0) {
        lines.push("");
        lines.push("ERRORES DE PROCESAMIENTO:");
        for (var e = 0; e < processingErrors.length; e++) {
            lines.push("- " + processingErrors[e]);
        }
    }

    var dialog = new Window("dialog", "Resultado del Preflight");
    dialog.orientation = "column";
    dialog.alignChildren = ["fill", "top"];
    dialog.add("statictext", undefined,
        "Archivos revisados: " + totalFiles +
        "\rArchivos con errores de Preflight: " + failedFiles.length +
        "\rErrores de procesamiento: " + processingErrors.length);

    var details = dialog.add("edittext", undefined, lines.join("\r"), {
        multiline: true,
        readonly: true,
        scrolling: true
    });
    details.preferredSize = [700, 330];

    var buttons = dialog.add("group");
    buttons.alignment = "right";
    var closeButton = buttons.add("button", undefined, "Cerrar");
    var fixButton = buttons.add("button", undefined, "Arreglar Errores");
    fixButton.enabled = failedFiles.length > 0;
    closeButton.onClick = function () { dialog.close(0); };
    fixButton.onClick = function () { dialog.close(1); };
    closeButton.active = true;

    return dialog.show() === 1;
}

function openAffectedFiles(files) {
    var openErrors = [];
    for (var i = 0; i < files.length; i++) {
        try {
            app.open(files[i], true);
        } catch (e) {
            openErrors.push(files[i].fsName + ": " + e.toString());
        }
    }

    if (openErrors.length > 0) {
        alert("No se pudieron abrir algunos archivos:\r\r" + openErrors.join("\r"));
    }
}

/*
    Preflight por lotes para Adobe InDesign.
    Analiza los archivos INDD de una carpeta, uno por uno, sin guardar cambios.
    No crea informes ni archivos de salida.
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
                    failed.push(files[i]);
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

    if (showPreflightSummary(files.length, failed, processingErrors)) {
        openAffectedFiles(failed);
    }
})();

