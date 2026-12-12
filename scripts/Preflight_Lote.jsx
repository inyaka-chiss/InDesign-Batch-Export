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
    var files = sourceFolder.getFiles(function (item) {
        return item instanceof File && /\.indd$/i.test(item.name);
    });
    files.sort(function (a, b) {
        var left = a.name.toLowerCase();
        var right = b.name.toLowerCase();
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
                var completed = process.waitForProcess();

                if (!completed) {
                    processingErrors.push(files[i].name + ": el proceso de Preflight no terminó.");
                } else {
                    var results = process.aggregatedResults;
                    var hasFindings = false;
                    if (results && results.length > 0 && results[0].results) {
                        hasFindings = results[0].results.length > 0;
                    } else {
                        var resultText = String(process.processResults);
                        hasFindings = resultText !== "None" && resultText !== "";
                    }

                    if (hasFindings) {
                        var reportFile = new File(reportFolder.fsName + "/" + files[i].displayName.replace(/\.indd$/i, "") + "_Preflight.txt");
                        process.saveReport(reportFile, false);
                        failed.push(files[i].name + " -> " + reportFile.fsName);
                    }
                }
            } catch (fileError) {
                processingErrors.push(files[i].name + ": " + fileError.toString());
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

