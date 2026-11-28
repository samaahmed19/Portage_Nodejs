#!/usr/bin/env bash
# Two-pass build: DOCX -> PDF -> page numbers -> DOCX -> PDF.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
rm -f out/pages.json
node build_book.js
python3 fix_docx.py out/Smart_Portage_Book.docx
(cd out && soffice --headless --convert-to pdf Smart_Portage_Book.docx >/dev/null 2>&1)
python3 locate_pages.py out/Smart_Portage_Book.pdf out/locate.json out/pages.json
node build_book.js out/pages.json
python3 fix_docx.py out/Smart_Portage_Book.docx
(cd out && soffice --headless --convert-to pdf Smart_Portage_Book.docx >/dev/null 2>&1)
python3 locate_pages.py out/Smart_Portage_Book.pdf out/locate.json out/pages_check.json
cmp -s <(python3 -c "import json;print(sorted(json.load(open('out/pages.json')).items()))") <(python3 -c "import json;print(sorted(json.load(open('out/pages_check.json')).items()))") && echo "page numbers stable" || echo "WARNING: page numbers moved, run again"
