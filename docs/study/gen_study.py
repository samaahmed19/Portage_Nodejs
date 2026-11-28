#!/usr/bin/env python3
"""Builds docs/study/Portage_Book_Study_AR.html: one tab per chapter, every English block of the book
followed by its simplified Arabic explanation. Sources: docs/book/src (English), explain_ar.py (Arabic)."""
import base64, html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import blocks, explain_ar

BOOK = os.path.join(HERE, "..", "book")
PNG = os.path.join(BOOK, "diagrams", "png")
FRONT = json.load(open(os.path.join(BOOK, "src", "front.json"), encoding="utf-8"))
ROUTES = json.load(open(os.path.join(BOOK, "src", "api_routes.json"), encoding="utf-8"))

def inline(t):
    t = html.escape(t)
    t = re.sub(r"`([^`]+)`", r"<code>\1</code>", t)
    return re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)

def table(rows):
    head = "".join(f"<th>{inline(c)}</th>" for c in rows[0])
    body = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows[1:])
    return f'<div class="tbl"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>'

# merge consecutive reference paragraphs into one block
raw = blocks.blocks()
bs = []
for b in raw:
    if b["t"] == "para" and b["text"].startswith("[1]"):
        bs.append({"t": "refs", "items": [b["text"]], "text": "references"}); continue
    if b["t"] == "para" and b["text"].startswith("[") and bs and bs[-1]["t"] == "refs":
        bs[-1]["items"].append(b["text"]); continue
    bs.append(b)

expl = list(explain_ar.EXPL)
problems = []
tabs = []  # (title, html)
cur_title, cur = None, []
chap_fig = {}
fig_no = tab_no = 0
chap_no = 0
ORD = {"One": 1, "Two": 2, "Three": 3, "Four": 4, "Five": 5, "Six": 6, "Seven": 7}

def ar(text):
    return f'<div class="ar" dir="rtl" lang="ar"><span class="tag">الشرح</span>{inline(text)}</div>'

def next_expl(b):
    if not expl:
        problems.append(f"no Arabic for: {blocks.key(b)}"); return ""
    k, a = expl.pop(0)
    if not blocks.key(b).startswith(k[:40]):
        problems.append(f"order mismatch: book '{blocks.key(b)}' vs explanation '{k}'")
    return ar(a)

# abstract tab
abs_html = '<h2 dir="ltr">Abstract</h2>' + "".join(f'<div class="en" dir="ltr"><p>{inline(p)}</p></div>{ar(a)}' for p, a in zip(FRONT["abstract"], explain_ar.ABSTRACT))
tabs.append(("الملخص", abs_html))

for b in bs:
    t = b["t"]
    if t == "chapter":
        left, _, right = b["text"].partition("|")
        left, right = left.strip(), right.strip()
        m = re.match(r"Chapter (\w+)", left)
        chap_no = ORD.get(m.group(1)) if m else (left.split(" ")[1] if left.startswith("Appendix") else "R")
        fig_no = tab_no = 0
        title = {1: "1 المقدمة", 2: "2 الدراسات السابقة", 3: "3 دراسة السوق", 4: "4 التحليل والتصميم", 5: "5 التنفيذ", 6: "6 الاختبار", 7: "7 الخاتمة"}.get(chap_no, "المراجع والملاحق")
        if title != cur_title:
            if cur_title: tabs.append((cur_title, "".join(cur)))
            cur_title, cur = title, []
        cur.append(f'<h2 dir="ltr">{inline(left + (": " + right if right else ""))}</h2>')
        continue
    if t in ("h2", "h3"):
        cur.append(f'<{"h3" if t == "h2" else "h4"} dir="ltr">{inline(b["text"])}</{"h3" if t == "h2" else "h4"}>'); continue
    if t == "para":
        cur.append(f'<div class="en" dir="ltr"><p>{inline(b["text"])}</p></div>' + next_expl(b)); continue
    if t == "list":
        cur.append('<div class="en" dir="ltr"><ul>' + "".join(f"<li>{inline(i)}</li>" for i in b["items"]) + "</ul></div>" + next_expl(b)); continue
    if t == "code":
        cur.append(f'<div class="en" dir="ltr"><pre>{html.escape(b["text"])}</pre></div>' + next_expl(b)); continue
    if t == "refs":
        cur.append('<div class="en" dir="ltr">' + "".join(f"<p class=ref>{inline(r)}</p>" for r in b["items"]) + "</div>" + next_expl(b)); continue
    if t == "table":
        tab_no += 1
        rows = b["rows"] or [["Method", "Path", "Access"]] + [[m, f"`{p}`", a] for m, p, a in ROUTES]
        cur.append(f'<div class="en" dir="ltr"><p class="cap">Table {chap_no}.{tab_no}: {inline(b["text"])}</p>{table(rows)}</div>' + next_expl(b)); continue
    if t == "fig":
        fig_no += 1
        data = base64.b64encode(open(os.path.join(PNG, b["name"] + ".png"), "rb").read()).decode()
        cur.append(f'<div class="en fig" dir="ltr"><img loading="lazy" src="data:image/png;base64,{data}" alt="{html.escape(b["text"])}"><p class="cap">Fig. {chap_no}.{fig_no}: {inline(b["text"])}</p></div>' + next_expl(b)); continue
if cur_title: tabs.append((cur_title, "".join(cur)))
if expl: problems.append(f"{len(expl)} unused explanations, first: {expl[0][0]}")
if problems:
    print("\n".join(problems)); sys.exit(1)

nav = "".join(f'<button type="button" role="tab" data-i="{i}">{html.escape(t)}</button>' for i, (t, _) in enumerate(tabs))
panes = "".join(f'<section class="pane" data-i="{i}" hidden>{h}</section>' for i, (_, h) in enumerate(tabs))
doc = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>مذاكرة كتاب Smart Portage: كل فقرة وشرحها</title>
<style>
:root{{--bg:#f7f9f9;--fg:#1f2a2a;--muted:#5f6b6b;--card:#fff;--line:#d9e2e1;--pri:#2F7D7A;--ar:#eef6f5;--en:#fff}}
@media (prefers-color-scheme:dark){{:root{{--bg:#111716;--fg:#e4ecea;--muted:#9fb0ad;--card:#18201f;--line:#2b3735;--pri:#6cc3bd;--ar:#162624;--en:#18201f}}}}
*{{box-sizing:border-box}}body{{margin:0;background:var(--bg);color:var(--fg);font:16px/1.75 "Segoe UI",Tahoma,"Noto Sans Arabic",Arial,sans-serif}}
header{{position:sticky;top:0;z-index:3;background:var(--card);border-bottom:1px solid var(--line);padding:10px 12px}}
header h1{{margin:0 0 8px;font-size:18px;color:var(--pri)}}
.tabs{{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px}}.tabs button{{flex:0 0 auto;min-height:40px;padding:6px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg);font:inherit;cursor:pointer}}
.tabs button[aria-selected=true]{{background:var(--pri);color:#fff;border-color:var(--pri)}}
main{{max-width:960px;margin:0 auto;padding:16px 12px 60px}}
h2{{color:var(--pri);font-family:Georgia,"Times New Roman",serif;font-size:24px;text-align:left}}h3,h4{{text-align:left;font-family:Georgia,"Times New Roman",serif;margin:22px 0 8px}}h4{{font-size:16px;color:var(--muted)}}
.en{{background:var(--en);border:1px solid var(--line);border-radius:10px 10px 0 0;padding:10px 14px;text-align:left;font-family:Georgia,"Times New Roman",serif;line-height:1.6}}
.en p{{margin:4px 0}}.en ul{{margin:4px 0;padding-left:22px}}
.ar{{background:var(--ar);border:1px solid var(--line);border-top:0;border-radius:0 0 10px 10px;padding:10px 14px;margin-bottom:14px}}
.tag{{display:inline-block;background:var(--pri);color:#fff;border-radius:6px;padding:0 8px;margin-left:8px;font-size:13px}}
.cap{{font-style:italic;color:var(--muted);text-align:center}}.fig img{{display:block;max-width:100%;margin:0 auto;background:#fff;border-radius:6px}}
.tbl{{overflow-x:auto}}table{{border-collapse:collapse;width:100%;font-size:14px;font-family:Arial,sans-serif}}th,td{{border:1px solid var(--line);padding:6px 8px;vertical-align:top;text-align:left}}th{{background:var(--ar)}}
code{{font-family:ui-monospace,Consolas,monospace;font-size:.9em;background:var(--ar);padding:0 4px;border-radius:4px}}pre{{white-space:pre-wrap;font-size:14px;margin:0}}
.ref{{font-size:14px}}.pager{{display:flex;justify-content:space-between;margin-top:18px}}.pager button{{min-height:44px;padding:8px 16px;border-radius:8px;border:1px solid var(--pri);background:transparent;color:var(--pri);font:inherit;cursor:pointer}}
@media print{{header,.pager{{display:none}}.pane{{display:block!important}}}}
</style></head><body>
<header><h1>مذاكرة كتاب Smart Portage: كل فقرة إنجليزي وتحتها شرحها</h1><nav class="tabs" role="tablist">{nav}</nav></header>
<main>{panes}<div class="pager"><button type="button" id="prev">السابق</button><button type="button" id="next">التالي</button></div></main>
<script>
const P=[...document.querySelectorAll('.pane')],B=[...document.querySelectorAll('.tabs button')];let cur=0;
function show(i){{cur=Math.max(0,Math.min(P.length-1,i));P.forEach((p,k)=>p.hidden=k!==cur);B.forEach((b,k)=>b.setAttribute('aria-selected',k===cur));B[cur].scrollIntoView({{inline:'center',block:'nearest'}});scrollTo(0,0);try{{localStorage.setItem('portage-study-tab',cur)}}catch(e){{}}}}
B.forEach((b,k)=>b.addEventListener('click',()=>show(k)));document.getElementById('prev').onclick=()=>show(cur-1);document.getElementById('next').onclick=()=>show(cur+1);
let s=0;try{{s=+localStorage.getItem('portage-study-tab')||0}}catch(e){{}};show(s);
</script></body></html>"""
out = os.path.join(HERE, "Portage_Book_Study_AR.html")
open(out, "w", encoding="utf-8").write(doc)
print(f"written {out}: {len(tabs)} tabs")
