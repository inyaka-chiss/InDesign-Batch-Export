@echo off
setlocal
title Actualizar scripts de InDesign

set "DESTINO=%APPDATA%\Adobe\InDesign\Version 21.0\es_ES\Scripts\Scripts Panel"
set "URL=https://raw.githubusercontent.com/inyaka-chiss/InDesign-Batch-Export/main/scripts"
set "URL_ACTUALIZADOR=https://raw.githubusercontent.com/inyaka-chiss/InDesign-Batch-Export/desarrollo/preflight-y-mejoras/Actualizar_InDesign.bat"
set "TMP=%TEMP%\InDesign_Batch_Updates"
set "SUBCARPETA=%DESTINO%\scripts"

echo Actualizando scripts de InDesign desde GitHub...

if not exist "%DESTINO%" mkdir "%DESTINO%"
if errorlevel 1 goto error
if not exist "%TMP%" mkdir "%TMP%"
if errorlevel 1 goto error

curl.exe -fL "%URL%/Exportar_Masivo_JPG.jsx" -o "%TMP%\Exportar_Masivo_JPG.jsx"
if errorlevel 1 goto error

curl.exe -fL "%URL%/Exportar_Masivo_PDF.jsx" -o "%TMP%\Exportar_Masivo_PDF.jsx"
if errorlevel 1 goto error

curl.exe -fL "%URL%/Preflight_Lote.jsx" -o "%TMP%\Preflight_Lote.jsx"
if errorlevel 1 goto error

curl.exe -fL "%URL_ACTUALIZADOR%" -o "%TMP%\Actualizar_InDesign.bat"
if errorlevel 1 goto error

copy /Y "%TMP%\Exportar_Masivo_JPG.jsx" "%DESTINO%\Exportar_Masivo_JPG.jsx" >nul
if errorlevel 1 goto error
copy /Y "%TMP%\Exportar_Masivo_PDF.jsx" "%DESTINO%\Exportar_Masivo_PDF.jsx" >nul
if errorlevel 1 goto error
copy /Y "%TMP%\Preflight_Lote.jsx" "%DESTINO%\Preflight_Lote.jsx" >nul
if errorlevel 1 goto error

if exist "%SUBCARPETA%\" (
    copy /Y "%TMP%\Exportar_Masivo_JPG.jsx" "%SUBCARPETA%\Exportar_Masivo_JPG.jsx" >nul
    if errorlevel 1 goto error
    copy /Y "%TMP%\Exportar_Masivo_PDF.jsx" "%SUBCARPETA%\Exportar_Masivo_PDF.jsx" >nul
    if errorlevel 1 goto error
    copy /Y "%TMP%\Preflight_Lote.jsx" "%SUBCARPETA%\Preflight_Lote.jsx" >nul
    if errorlevel 1 goto error
)

copy /Y "%TMP%\Actualizar_InDesign.bat" "%DESTINO%\Actualizar_InDesign.bat" >nul
if errorlevel 1 goto error
if exist "%SUBCARPETA%\" (
    copy /Y "%TMP%\Actualizar_InDesign.bat" "%SUBCARPETA%\Actualizar_InDesign.bat" >nul
    if errorlevel 1 goto error
)

del "%TMP%\Exportar_Masivo_JPG.jsx" "%TMP%\Exportar_Masivo_PDF.jsx" "%TMP%\Preflight_Lote.jsx" "%TMP%\Actualizar_InDesign.bat" >nul 2>&1

echo.
echo Actualizacion completada.
echo Se actualizaron las copias en la raiz y en la subcarpeta scripts, si existe.
echo.
pause
exit /b 0

:error
echo.
echo ERROR: No se pudieron descargar o copiar todos los archivos desde GitHub.
echo Comprueba la conexion y vuelve a intentarlo.
echo.
pause
exit /b 1
