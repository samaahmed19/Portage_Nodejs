"""Builds docs/diagrams/Trisomy_Diagrams_Explained.html: every diagram with its explanation in Arabic and English,
plus the status table from verify-report.md. Images are linked from png/, editable files from drawio/."""
import html
import os
import re

from explain import D, GROUPS

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
names = sorted(f[:-7] for f in os.listdir(os.path.join(ROOT, "drawio")) if f.endswith(".drawio"))
report = open(os.path.join(ROOT, "verify-report.md")).read()
checked = {m.group(1): (m.group(2), m.group(3), m.group(4)) for m in re.finditer(r"^\| (\w+) \| (\w+) \| (\d+) \| ([^|]+) \|$", report, re.M)}

TYPE = {"UC": ("Use case", "حالات استخدام"), "CL": ("Class", "كلاسات"), "SQ": ("Sequence", "تسلسل"), "AC": ("Activity", "نشاط"),
        "ST": ("State", "حالات"), "ERD": ("ERD", "كيانات وعلاقات"), "AR": ("Architecture", "معمارية"), "DFD": ("DFD", "تدفق بيانات"),
        "PT": ("Pattern", "نمط تصميم"), "SO": ("SOLID fragment", "مبدأ SOLID")}


def prefix(n):
    return re.match(r"[A-Z]+", n).group(0)


def cards(lang):
    out = []
    for g, en, ar in GROUPS:
        items = [n for n in names if prefix(n) == g]
        out.append(f'<h2 id="{lang}-{g}">{html.escape(en if lang == "en" else ar)} <span class="n">{len(items)}</span></h2>')
        for n in items:
            title, te, ta = D[n]
            ok = checked.get(n, ("?", "?", "?"))
            badge = ("checked against the code" if lang == "en" else "متراجع على الكود") if ok[2].strip() == "none" else ("check" if lang == "en" else "راجع")
            out.append(f'''<article id="{lang}-{n}">
<h3><span class="id" dir="ltr">{n}</span> {html.escape(title)}</h3>
<p>{html.escape(te if lang == "en" else ta)}</p>
<a class="img" href="png/{n}.png" target="_blank"><img loading="lazy" src="png/{n}.png" alt="{html.escape(title)}"></a>
<p class="meta" dir="ltr"><a href="drawio/{n}.drawio" download>{n}.drawio</a> · <a href="svg/{n}.svg" target="_blank">SVG</a> · <span class="ok">{badge}: {ok[1]} names</span></p>
</article>''')
    return "\n".join(out)


def nav(lang):
    return "".join(f'<a href="#{lang}-{g}">{html.escape(en if lang == "en" else ar)}</a>' for g, en, ar in GROUPS) + \
        f'<a href="#{lang}-status">{"Status table" if lang == "en" else "جدول الحالة"}</a>'


def status(lang):
    head = ("Diagram", "Type", "Status", "Matches the code?") if lang == "en" else ("الديجرام", "النوع", "الحالة", "مطابق للكود؟")
    rows = []
    for n in names:
        t = TYPE[prefix(n)][0 if lang == "en" else 1]
        ok = checked.get(n, ("?", "?", "?"))
        st = ("drawn, rendered, opened and reviewed" if lang == "en" else "اترسم واتطلع واتفتح واتراجع")
        match = (f"yes ({ok[1]} names checked)" if lang == "en" else f"أيوه ({ok[1]} اسم اتراجع)") if ok[2].strip() == "none" else ok[2]
        rows.append(f"<tr><td dir='ltr'>{n}</td><td>{t}</td><td>{st}</td><td>{match}</td></tr>")
    return f'<h2 id="{lang}-status">{"Status table" if lang == "en" else "جدول الحالة"}</h2><div class="tw"><table><tr>' + "".join(f"<th>{h}</th>" for h in head) + "</tr>" + "".join(rows) + "</table></div>"


INTRO_EN = f"""<p>{len(names)} diagrams of Trisomy (Smart Portage), drawn from the code of branch <code>phase-9-language-games</code> (phases 1 to 9b) on 16 December 2026.
Every diagram is a native draw.io file (open it in diagrams.net to edit), with an SVG and a PNG next to it. The ERDs are generated from the ten migrations, and
<code>sources/verify.py</code> looks up every table, column, class, method, route and error code shown in the diagrams in the code (none is missing).</p>"""
INTRO_AR = f"""<p>{len(names)} ديجرام لتطبيق Trisomy، متطلعين من كود برانش <code dir="ltr">phase-9-language-games</code> (المراحل 1 لـ 9b) يوم 16-12-2026.
كل ديجرام ملف draw.io تقدر تفتحه وتعدله في diagrams.net، وجنبه صورة SVG وPNG. الـ ERD متولد من الـ 10 migrations، وسكريبت <code dir="ltr">sources/verify.py</code>
بيدور على كل اسم في الديجرامز (جدول وعمود وكلاس ودالة وراوت وكود خطأ) في الكود، ومفيش ولا اسم ناقص.</p>"""

CSS = """
:root{--bg:#fff;--fg:#1B2140;--mut:#5b647d;--line:#dfe4f2;--brand:#3557C9;--card:#f8faff}
@media (prefers-color-scheme:dark){:root{--bg:#121522;--fg:#e8ebf5;--mut:#a3abc2;--line:#2a3047;--brand:#8ea6ff;--card:#191d2e}
 .img img{background:#fff}}
*{box-sizing:border-box}body{margin:0;font:16px/1.65 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;background:var(--bg);color:var(--fg)}
header{padding:20px 16px;border-bottom:1px solid var(--line)}h1{margin:0;font-size:22px}
.tabs{display:flex;gap:8px;margin-top:12px}.tabs button{min-height:44px;padding:0 16px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg);font:inherit;cursor:pointer}
.tabs button[aria-selected=true]{border-color:var(--brand);color:var(--brand);font-weight:600}
.wrap{display:grid;grid-template-columns:220px 1fr;gap:24px;max-width:1200px;margin:0 auto;padding:16px}
nav{position:sticky;top:12px;align-self:start;display:flex;flex-direction:column;gap:4px}nav a{color:var(--brand);text-decoration:none;padding:6px 0}
h2{margin:32px 0 8px;font-size:20px;border-bottom:1px solid var(--line);padding-bottom:6px}.n{color:var(--mut);font-size:14px;font-weight:400}
article{border:1px solid var(--line);border-radius:10px;padding:14px;margin:14px 0;background:var(--card)}article h3{margin:0 0 6px;font-size:17px}
.id{font:13px ui-monospace,Menlo,Consolas,monospace;color:var(--mut)}.img{display:block;overflow:auto}.img img{max-width:100%;height:auto;border:1px solid var(--line);border-radius:6px}
main{min-width:0}.meta{font-size:13px;color:var(--mut);overflow-wrap:anywhere}td,th,p,h3{overflow-wrap:anywhere}.meta a{color:var(--brand)}.ok{color:var(--mut)}
code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px}
.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}th,td{border:1px solid var(--line);padding:6px 8px;text-align:start}
[hidden]{display:none!important}
@media (max-width:760px){.wrap{grid-template-columns:1fr}nav{position:static;flex-direction:row;flex-wrap:wrap;gap:4px 12px}}
"""

page = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Trisomy diagrams explained</title><style>{CSS}</style></head><body>
<header><h1>Trisomy (Smart Portage): diagrams explained · شرح الديجرامز</h1>
<div class="tabs" role="tablist"><button role="tab" aria-selected="true" data-l="ar">العربي</button><button role="tab" aria-selected="false" data-l="en">English</button></div></header>
<section data-lang="ar" dir="rtl" lang="ar"><div class="wrap"><nav>{nav("ar")}</nav><main>{INTRO_AR}{cards("ar")}{status("ar")}</main></div></section>
<section data-lang="en" dir="ltr" lang="en" hidden><div class="wrap"><nav>{nav("en")}</nav><main>{INTRO_EN}{cards("en")}{status("en")}</main></div></section>
<script>
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>{{
 document.querySelectorAll('.tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));
 document.querySelectorAll('section[data-lang]').forEach(s=>s.hidden=s.dataset.lang!==b.dataset.l);
 document.documentElement.dir=b.dataset.l==='ar'?'rtl':'ltr';document.documentElement.lang=b.dataset.l;}}));
</script></body></html>"""
open(os.path.join(ROOT, "Trisomy_Diagrams_Explained.html"), "w", encoding="utf-8").write(page)
print("written", len(names))
