#!/usr/bin/env bash
# The separate file of Chapters Two and Three (Literature Review, Market Research), from the same sources as the book.
# Two-pass build like build.sh: DOCX -> PDF -> page numbers -> DOCX -> PDF.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
rm -f out/pages_ch23.json
BOOK_PART=ch23 node build_book.js
python3 fix_docx.py out/Smart_Portage_Ch2_Ch3.docx
(cd out && soffice --headless --convert-to pdf Smart_Portage_Ch2_Ch3.docx >/dev/null 2>&1)
python3 locate_pages.py out/Smart_Portage_Ch2_Ch3.pdf out/locate_ch23.json out/pages_ch23.json
BOOK_PART=ch23 node build_book.js out/pages_ch23.json
python3 fix_docx.py out/Smart_Portage_Ch2_Ch3.docx
(cd out && soffice --headless --convert-to pdf Smart_Portage_Ch2_Ch3.docx >/dev/null 2>&1)
python3 locate_pages.py out/Smart_Portage_Ch2_Ch3.pdf out/locate_ch23.json out/pages_ch23_check.json
cmp -s <(python3 -c "import json;print(sorted(json.load(open('out/pages_ch23.json')).items()))") <(python3 -c "import json;print(sorted(json.load(open('out/pages_ch23_check.json')).items()))") && echo "page numbers stable" || echo "WARNING: page numbers moved, run again"
