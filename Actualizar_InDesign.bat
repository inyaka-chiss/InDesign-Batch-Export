@echo off
setlocal
title Actualizar scripts de InDesign

set "DESTINO=%APPDATA%\Adobe\InDesign\Version 21.0\es_ES\Scripts\Scripts Panel"
set "URL=https://raw.githubusercontent.com/inyaka-chiss/InDesign-Batch-Export/main/scripts"
set "URL_ACTUALIZADOR=https://raw.githubusercontent.com/inyaka-chiss/InDesign-Batch-Export/desarrollo/preflight-y-mejoras/Actualizar_InDesign.bat"
set "ACTUALIZADOR_TEMP=%TEMP%\Actualizar_InDesign_nuevo.bat"

echo Actualizando scripts de InDesign desde GitHub...

if not exist "%DESTINO%" mkdir "%DESTINO%"
if errorlevel 1 goto error

curl.exe -fL "%URL%/Exportar_Masivo_JPG.jsx" -o "%DESTINO%\Exportar_Masivo_JPG.jsx"
if errorlevel 1 goto error

curl.exe -fL "%URL%/Exportar_Masivo_PDF.jsx" -o "%DESTINO%\Exportar_Masivo_PDF.jsx"
if errorlevel 1 goto error

curl.exe -fL "%URL%/Preflight_Lote.jsx" -o "%DESTINO%\Preflight_Lote.jsx"
if errorlevel 1 goto error

curl.exe -fL "%URL_ACTUALIZADOR%" -o "%ACTUALIZADOR_TEMP%"
if errorlevel 1 goto error

copy /Y "%ACTUALIZADOR_TEMP%" "%DESTINO%\Actualizar_InDesign.bat" >nul
if errorlevel 1 goto error

del "%ACTUALIZADOR_TEMP%" >nul 2>&1

echo.
echo Actualizacion completada.
echo Se actualizaron PDF, JPG y Preflight.
echo.
pause
exit /b 0

:error
echo.
echo ERROR: No se pudieron descargar todos los archivos desde GitHub.
echo Comprueba la conexion y vuelve a intentarlo.
echo.
pause
exit /b 1
