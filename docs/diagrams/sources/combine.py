"""Puts every diagram into one draw.io file, one page (tab) per diagram, in book order: Trisomy_All_Diagrams.drawio."""
import glob, os, re
import xml.etree.ElementTree as ET
HERE = os.path.dirname(os.path.abspath(__file__))
ORDER = ["UC", "CL", "SQ", "AC", "ST", "ERD", "DFD", "AR", "SO", "PT"]
files = sorted(glob.glob(os.path.join(HERE, "../drawio/*.drawio")), key=lambda f: (ORDER.index(re.match(r"[A-Z]+", os.path.basename(f)).group(0)), os.path.basename(f)))
pages = []
for f in files:
    d = ET.parse(f).getroot().find("diagram")
    code = os.path.basename(f)[:-7]
    d.set("id", code)
    d.set("name", f"{code.split('_')[0]} {d.get('name')}"[:120])
    pages.append(ET.tostring(d, encoding="unicode"))
out = os.path.join(HERE, "../Trisomy_All_Diagrams.drawio")
open(out, "w", encoding="utf-8").write('<mxfile host="Trisomy docs" type="device">' + "".join(pages) + "</mxfile>")
ET.parse(out)
print(len(pages), "pages")
