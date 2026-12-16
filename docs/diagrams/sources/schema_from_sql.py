"""Read every numbered migration and build the schema (tables, columns, PK, FK, nullability) as JSON.

The ERD and class diagrams are drawn from this file, never by hand, so names match the database exactly.
Usage: python3 schema_from_sql.py ../../../migrations > schema.json
"""
import glob
import json
import os
import re
import sys


def split_top(body):
    parts, depth, cur = [], 0, ""
    for ch in body:
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        if ch == "," and depth == 0:
            parts.append(cur)
            cur = ""
        else:
            cur += ch
    if cur.strip():
        parts.append(cur)
    return [re.sub(r"--[^\n]*", "", p).strip() for p in parts if re.sub(r"--[^\n]*", "", p).strip()]


KW = ("CONSTRAINT", "PRIMARY", "FOREIGN", "UNIQUE", "CHECK", "EXCLUDE")


def column(tab, text):
    m = re.match(r"([a-z_][a-z0-9_]*)\s+([a-zA-Z0-9_\[\]]+(?:\s*\([^)]*\))?)(.*)$", text, re.S)
    if not m:
        return
    name, typ, rest = m.group(1), m.group(2), m.group(3)
    col = {"name": name, "type": typ.lower(), "null": "NOT NULL" not in rest.upper() and "PRIMARY KEY" not in rest.upper(),
           "pk": "PRIMARY KEY" in rest.upper(), "fk": None, "unique": " UNIQUE" in " " + rest.upper()}
    r = re.search(r"REFERENCES\s+([a-z_]+)\s*\(\s*([a-z_]+)\s*\)", rest)
    if r:
        col["fk"] = {"table": r.group(1), "cols": [r.group(2)]}
        tab["fks"].append({"cols": [name], "table": r.group(1), "ref": [r.group(2)]})
    tab["cols"][name] = col
    if col["pk"]:
        tab["pk"] = [name]


def constraint(tab, text):
    u = text.upper()
    m = re.search(r"PRIMARY KEY\s*\(([^)]*)\)", text, re.I)
    if m and "FOREIGN" not in u:
        tab["pk"] = [c.strip() for c in m.group(1).split(",")]
    m = re.search(r"FOREIGN KEY\s*\(([^)]*)\)\s*REFERENCES\s+([a-z_]+)\s*\(([^)]*)\)", text, re.I)
    if m:
        tab["fks"].append({"cols": [c.strip() for c in m.group(1).split(",")], "table": m.group(2), "ref": [c.strip() for c in m.group(3).split(",")]})


def parse(mig_dir):
    tables = {}
    for f in sorted(glob.glob(os.path.join(mig_dir, "*.sql"))):
        sql = re.sub(r"--[^\n]*", "", open(f).read())
        src = os.path.basename(f)[:4]
        for m in re.finditer(r"CREATE TABLE (?:IF NOT EXISTS )?([a-z_]+)\s*\((.*?)\n\);", sql, re.S):
            tab = {"name": m.group(1), "cols": {}, "pk": [], "fks": [], "migration": src}
            for part in split_top(m.group(2)):
                (constraint if part.split()[0].upper() in KW else column)(tab, part)
            tables[tab["name"]] = tab
        for m in re.finditer(r"ALTER TABLE ([a-z_]+)\s+(.*?);", sql, re.S):
            t = tables.get(m.group(1))
            if not t:
                continue
            for part in split_top(m.group(2)):
                p = re.sub(r"\s+", " ", part.strip())
                if p.upper().startswith("ADD COLUMN"):
                    column(t, re.sub(r"^ADD COLUMN (IF NOT EXISTS )?", "", p, flags=re.I))
                elif p.upper().startswith("ADD CONSTRAINT") or p.upper().startswith("ADD FOREIGN"):
                    constraint(t, p)
                elif p.upper().startswith("DROP COLUMN"):
                    t["cols"].pop(p.split()[2], None)
    for t in tables.values():
        for fk in t["fks"]:
            for c in fk["cols"]:
                if c in t["cols"]:
                    t["cols"][c]["is_fk"] = True
        for c in t["pk"]:
            if c in t["cols"]:
                t["cols"][c]["pk"] = True
                t["cols"][c]["null"] = False
        t["cols"] = list(t["cols"].values())
    return tables


if __name__ == "__main__":
    json.dump(parse(sys.argv[1] if len(sys.argv) > 1 else "../../../migrations"), sys.stdout, indent=1)
