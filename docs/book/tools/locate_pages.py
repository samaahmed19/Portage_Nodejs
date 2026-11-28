#!/usr/bin/env python3
"""Find the printed page number of every heading, figure and table in the rendered PDF.
usage: locate_pages.py out/Smart_Portage_Book.pdf out/locate.json out/pages.json
Front matter uses lower-case Roman numbers (from the page after the cover); the body starts at 1 on the
divider page of Chapter One."""
import json, re, subprocess, sys

pdf, locate_file, out_file = sys.argv[1:4]
n = int(re.search(r"Pages:\s+(\d+)", subprocess.check_output(["pdfinfo", pdf], text=True)).group(1))
pages = []
for p in range(1, n + 1):
    t = subprocess.check_output(["pdftotext", "-f", str(p), "-l", str(p), "-layout", pdf, "-"], text=True)
    pages.append(t)

def norm(s):
    s = s.replace("“", '"').replace("”", '"').replace("’", "'")
    return re.sub(r"\s+", " ", s).strip()

def content(t):
    lines = [l for l in t.splitlines() if l.strip()]
    lines = [l for l in lines if "Graduation Project 2026 / 2027" not in l]
    lines = [l for l in lines if not re.fullmatch(r"\s*([ivxlc]+|\d+)\s*", l)]
    return norm(" ".join(lines))

# The book starts its front matter at "Acknowledgment" and its body at Chapter One; the separate file of
# Chapters Two and Three starts at "Table of Contents" and Chapter Two.
cover_pages = next(i for i, t in enumerate(pages) if content(t) in ("Acknowledgment", "Table of Contents"))  # first divider
body_start = next(i for i, t in enumerate(pages) if content(t) in (norm('Chapter One "Introduction"'), norm('Chapter Two "Literature Review"')))

def roman(k):
    vals = [(1000, "m"), (900, "cm"), (500, "d"), (400, "cd"), (100, "c"), (90, "xc"), (50, "l"), (40, "xl"), (10, "x"), (9, "ix"), (5, "v"), (4, "iv"), (1, "i")]
    out = ""
    for v, r in vals:
        while k >= v:
            out += r; k -= v
    return out

def label(i):
    return str(i - body_start + 1) if i >= body_start else roman(i - cover_pages + 1)

result, missing = {}, []
for item in json.load(open(locate_file)):
    find = norm(item["find"])
    hit = None
    for i, t in enumerate(pages):
        if item["mode"] == "divider":
            if content(t) == find:
                hit = i; break
        else:
            if find in norm(t):
                hit = i
                if i > cover_pages: break
    # line mode: skip matches that are inside the TOC/lists (they appear before the body or in list pages)
    if item["mode"] == "line":
        hits = [i for i, t in enumerate(pages) if find in norm(t)]
        lists = {i for i, t in enumerate(pages) if i < body_start}
        real = [i for i in hits if i not in lists]
        hit = real[0] if real else None
    if hit is None:
        missing.append(item["find"])
    else:
        result[item["key"]] = label(hit)
json.dump(result, open(out_file, "w"), indent=1)
print(f"pages: {n}, cover: {cover_pages}, body starts at pdf page {body_start + 1}, located {len(result)}, missing {len(missing)}")
for m in missing[:20]:
    print("  missing:", m)
