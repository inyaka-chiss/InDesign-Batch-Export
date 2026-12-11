@echo off
setlocal

set "DESTINO=%APPDATA%\Adobe\InDesign\Version 21.0\es_ES\Scripts\Scripts Panel"
set "URL=https://raw.githubusercontent.com/inyaka-chiss/InDesign-Batch-Export/main/scripts"

echo Actualizando scripts de InDesign...

if not exist "%DESTINO%" mkdir "%DESTINO%"

curl -fL "%URL%/Exportar_Masivo_JPG.jsx" -o "%DESTINO%\Exportar_Masivo_JPG.jsx"
if errorlevel 1 goto error

curl -fL "%URL%/Exportar_Masivo_PDF.jsx" -o "%DESTINO%\Exportar_Masivo_PDF.jsx"
if errorlevel 1 goto error

echo.
echo Actualizacion completada.
pause
exit /b 0

:error
echo.
echo ERROR: No se pudo descargar uno de los scripts.
pause
exit /b 1
