"""Split the book sources (docs/book/src/*.md) into blocks: chapter, heading, para, list, table, fig, code."""
import os, re, json
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "book", "src")

def blocks():
    out = []
    for f in sorted(x for x in os.listdir(SRC) if x.endswith(".md")):
        lines = open(os.path.join(SRC, f), encoding="utf-8").read().split("\n")
        i = 0
        while i < len(lines):
            l = lines[i]
            if not l.strip(): i += 1; continue
            if l.startswith("# "):
                out.append({"t": "chapter", "text": l[2:].strip()}); i += 1; continue
            if l.startswith("## ") or l.startswith("### "):
                out.append({"t": "h2" if l.startswith("## ") else "h3", "text": l.split(" ", 1)[1].strip()}); i += 1; continue
            if l.startswith("FIG: "):
                n, c = [x.strip() for x in l[5:].split("|")]
                out.append({"t": "fig", "name": n, "text": c}); i += 1; continue
            if l.startswith("TABLE: "):
                cap = l[7:].strip(); i += 1; rows = []
                while i < len(lines) and lines[i].startswith("|"):
                    cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                    if not all(re.fullmatch(r"-+", c) for c in cells): rows.append(cells)
                    i += 1
                out.append({"t": "table", "text": cap, "rows": rows}); continue
            if l.strip() == "APPENDIX_API":
                out.append({"t": "table", "text": f"API routes ({len(json.load(open(os.path.join(SRC, "api_routes.json"), encoding="utf-8")))})", "rows": None}); i += 1; continue
            if l.startswith("```"):
                i += 1; code = []
                while i < len(lines) and not lines[i].startswith("```"): code.append(lines[i]); i += 1
                i += 1; out.append({"t": "code", "text": "\n".join(code)}); continue
            if l.startswith("- "):
                items = []
                while i < len(lines) and lines[i].startswith("- "): items.append(lines[i][2:]); i += 1
                out.append({"t": "list", "items": items, "text": items[0]}); continue
            out.append({"t": "para", "text": l.strip()}); i += 1
    return out

def key(b):
    return re.sub(r"[^a-z0-9]+", " ", b["text"].lower())[:48].strip()

if __name__ == "__main__":
    bs = blocks()
    from collections import Counter
    print(len(bs), Counter(b["t"] for b in bs))
    for b in bs:
        if b["t"] not in ("h2","h3"): print(b["t"], "|", key(b))
