"""Regenerate docs/book/src/api_routes.json (method, path, who may call) from the controllers' decorators."""
import glob, json, os, re
ROOT = os.path.normpath(os.path.join(os.path.dirname(__file__), "../../.."))
NAME = {"platform_owner": "owner", "center_admin": "center admin", "specialist": "specialist", "child": "child"}
def access(decos):
    if "@Public()" in decos: return "public"
    m = re.findall(r"@Roles\(([^)]*)\)", decos)
    if "@CenterAdminOnly()" in decos: return "owner, center admin"
    if m:
        roles = re.findall(r"'(\w+)'", m[-1])
        return ", ".join(NAME[r] for r in roles)
    return "signed in"
rows = []
for f in sorted(glob.glob(f"{ROOT}/src/**/*.controller.ts", recursive=True)):
    s = open(f).read()
    head, body = s.split("export class", 1)
    cls = head[head.rfind("@Controller"):] if "@Controller" in head else ""
    cls_decos = head[head.find("@"):] if "@" in head else ""
    base = (re.search(r"@Controller\('([^']*)'\)", head) or [None, ""])[1]
    for m in re.finditer(r"((?:\s*@\w+\([^\n]*\)\s*\n)+)\s*(?:async\s+)?\w+\(", body):
        decos = m.group(1)
        r = re.search(r"@(Get|Post|Put|Patch|Delete)\((?:'([^']*)')?\)", decos)
        if not r: continue
        path = "/api/" + "/".join(p for p in (base, r.group(2) or "") if p)
        a = access(decos) if re.search(r"@(Public|Roles|CenterAdminOnly)\(", decos) else access(cls_decos)
        rows.append([r.group(1).upper(), path.rstrip("/"), a])
rows.sort(key=lambda x: (x[1], x[0]))
json.dump(rows, open(f"{ROOT}/docs/book/src/api_routes.json", "w"), indent=1, ensure_ascii=False)
print(len(rows))
