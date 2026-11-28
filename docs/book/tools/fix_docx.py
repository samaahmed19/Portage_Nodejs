#!/usr/bin/env python3
"""Post-process the DOCX: LibreOffice ignores page borders that carry w:display="allPages" (Word's default anyway)."""
import sys, zipfile, shutil, os
src = sys.argv[1]; tmp = src + ".tmp"
with zipfile.ZipFile(src) as zin, zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as zout:
    for item in zin.infolist():
        if item.filename.endswith("/"):
            continue
        data = zin.read(item.filename)
        if item.filename == "word/document.xml":
            data = data.replace(b' w:display="allPages"', b"")
        zout.writestr(item, data)
shutil.move(tmp, src)
