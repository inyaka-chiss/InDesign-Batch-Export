# InDesign Batch Export

Adobe InDesign ExtendScript tools for batch-exporting `.indd` documents to JPG or PDF on Windows.

## Contents

- `scripts/Exportar_Masivo_JPG.jsx`: exports INDD pages as JPG files.
- `scripts/Exportar_Masivo_PDF.jsx`: exports one complete PDF per INDD document.

## Features

### JPG exporter
- Configurable JPEG quality (maximum by default).
- Configurable resolution (300 DPI by default).
- Individual pages or spreads, depending on configuration.
- Configurable recursive search depth.
- All JPG files are placed directly in the selected destination folder.
- Basic output-file verification.
- Preliminary check using the Preflight profile assigned to each document in InDesign.
- If Preflight finds errors or the check cannot be completed, that document is skipped and left open for manual correction and export.
- Detailed log with documents, pages, file sizes, Preflight results, and errors.

### PDF exporter
- One PDF containing all pages of each INDD document.
- Configurable resolution and JPEG compression.
- Options for optimization, thumbnails, ICC profiles, spreads, and InDesign editing data.
- Exports to a local temporary folder first, then copies and verifies the file at the selected destination. This can help when the destination is a network drive.
- All PDFs are placed directly in the selected destination folder.
- Detailed log and retention of temporary files when a copy fails.

### Windows folder picker
Both scripts use a Windows `OpenFileDialog`-based picker for Explorer navigation and Quick Access. The script temporarily creates a PowerShell (`.ps1`) file and a batch (`.bat`) file, starts the BAT through `File.execute()`, and removes the helper files afterward.

## Requirements

- Windows.
- Adobe InDesign with support for ExtendScript and the export objects used by the scripts.
- Windows PowerShell and Windows Forms.
- Permission to run BAT and PowerShell files. Organization policies may block them.

The scripts were developed and tested in a specific Windows/InDesign environment. Compatibility with every version is not guaranteed. Test with copies of a small number of documents first.

## Installation

1. Open Adobe InDesign.
2. Open **Window > Utilities > Scripts** (menu names may differ by language/version).
3. In the Scripts panel, right-click **User** and choose **Reveal in Explorer** or the equivalent command.
4. Copy the `.jsx` files from `scripts` into that folder.
5. Return to InDesign. Refresh the panel or restart InDesign if needed.
6. Double-click the script you want to run.

## Configuration

Options are at the beginning of each script in the `CONFIG` object.

### Search depth

- `0`: root folder only.
- `1`: one subfolder level.
- `2`: two levels.
- `3`: three levels.
- `-1`: all levels.

### JPG

- `calidad`: `JPEGOptionsQuality.MAXIMUM`, `HIGH`, `MEDIUM`, or `LOW`.
- `resolucion`: export resolution in DPI.
- `paginasIndividuales`: `true` for one JPG per page; `false` for a document image.
- `pliegos`: controls spread export.
- `reemplazarExistentes`: whether existing output files are replaced.

Preflight uses the profile assigned to the document in InDesign. Configure profiles and options in **Window > Output > Preflight > Preflight Options**. Documents with errors, or documents whose check cannot be completed, are left open for manual review; other documents continue through automatic export.

### PDF

- `resolucionDPI`: target resolution for raster images.
- `calidadJPEG`: `CompressionQuality.MAXIMUM`, `HIGH`, `MEDIUM`, `LOW`, or `MINIMUM`.
- `conservarEdicion`: preserve or remove InDesign editing data.
- `optimizarPDF`, `generarMiniaturas`, `comprimirTexto`, `pliegos`, `recortarImagenes`, and `incluirPerfilesICC`: PDF export options.
- `eliminarTemporal`: remove the local PDF after the destination copy is verified.

## Logs and temporary folders

### JPG
- Main log: `%TEMP%\InDesign_JPG_Export\`
- Folder-picker error log: `%TEMP%\InDesign_JPG_Selector_Error.log`

### PDF
- Main log and temporary PDFs: `%TEMP%\InDesign_PDF_Export\`
- Folder-picker error log: `%TEMP%\InDesign_PDF_Selector_Error.log`

Paste `%TEMP%` into the Windows File Explorer address bar to open the temporary directory.

## Precautions

- Keep backups of original documents.
- Ensure enough free disk space in the temporary directory, especially for PDF exports.
- For network destinations, make sure the drive is connected and writable.
- The JPG exporter may produce filename collisions if different source subfolders contain INDD files with the same base filename. Organize the source or review filenames before exporting.
- PDF downsampling applies to raster images and does not guarantee a specific final PDF size.
- Documents are closed according to the `cerrarSinGuardar` setting.

## Troubleshooting

1. Check the relevant main log first.
2. If the folder picker does not open, check its error log in `%TEMP%`.
3. Attach the log when reporting an issue. Do not share client documents or private images unless needed for diagnosis.

## License

This project is distributed under the MIT License. See `LICENSE`.

## Trademarks

Adobe and InDesign are trademarks of Adobe Inc. This project is independent and is not affiliated with, sponsored, or endorsed by Adobe.
