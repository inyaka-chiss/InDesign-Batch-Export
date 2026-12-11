# Changelog

## Unreleased

- Added Preflight validation before JPG export using the profile assigned to each InDesign document.
- Documents with Preflight errors or failed checks are skipped and left open for manual correction.
- JPG documents are processed sequentially; successfully exported documents are closed immediately, while documents with page, Preflight, or processing errors remain open for review.
- Added a Continue/Stop prompt after each batch of 10 processed documents.
- Corrected JPG Preflight profile resolution to respect document/application working-profile settings and the document's Preflight policy; trims process output and checks aggregated findings to avoid treating a non-empty status string alone as an error.

## 1.0.0 - 2026-11-29

- First packaged release of the JPG and PDF batch-export scripts.
- Added Windows folder selection using PowerShell, BAT, and ExtendScript `File.execute()`.
- Added detailed export logs and selector error logs.
- Documented installation, configuration, requirements, and troubleshooting in Spanish and English.
