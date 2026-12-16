#!/usr/bin/env python3
"""Generates the Smart Portage HTML documentation set (docs/site/*.html) from the content modules next to it.
Each page: side index, English and simplified-Arabic tabs, light/dark, LTR code blocks with a copy button,
no horizontal scroll on phones. Sections carry data-round so later rounds can be added by an append script."""
import html, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROUND = "r4-2026-12-16"

def inline(t):
    t = html.escape(t)
    t = re.sub(r"`([^`]+)`", r'<code dir="ltr">\1</code>', t)
    t = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", t)
    return t

def md(text):
    """Tiny markdown: ## h3, - bullets, | tables, ``` code, paragraphs."""
    out, lines, i = [], text.strip("\n").split("\n"), 0
    while i < len(lines):
        l = lines[i]
        if not l.strip():
            i += 1; continue
        if l.startswith("```"):
            i += 1; code = []
            while i < len(lines) and not lines[i].startswith("```"):
                code.append(lines[i]); i += 1
            i += 1
            out.append('<div class="code"><button class="copy" type="button">Copy</button><pre dir="ltr"><code>'
                       + html.escape("\n".join(code)) + "</code></pre></div>")
            continue
        if l.startswith("## "):
            out.append(f"<h3>{inline(l[3:])}</h3>"); i += 1; continue
        if l.startswith("- "):
            items = []
            while i < len(lines) and lines[i].lstrip().startswith("- "):
                sub = lines[i].startswith("  ")
                items.append(f'<li{" class=sub" if sub else ""}>{inline(lines[i].lstrip()[2:])}</li>'); i += 1
            out.append("<ul>" + "".join(items) + "</ul>"); continue
        if l.startswith("|"):
            rows = []
            while i < len(lines) and lines[i].startswith("|"):
                cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
                if not all(re.fullmatch(r"-+", c) for c in cells):
                    rows.append(cells)
                i += 1
            head = "".join(f"<th>{inline(c)}</th>" for c in rows[0])
            body = "".join("<tr>" + "".join(f"<td>{inline(c)}</td>" for c in r) + "</tr>" for r in rows[1:])
            wide = ' wide' if len(rows[0]) >= 4 else ''
            out.append(f'<div class="tbl{wide}"><table><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table></div>')
            continue
        para = [l]; i += 1
        while i < len(lines) and lines[i].strip() and not re.match(r"(## |- |\||```)", lines[i]):
            para.append(lines[i]); i += 1
        out.append(f"<p>{inline(' '.join(para))}</p>")
    return "\n".join(out)

CSS = """
:root{--bg:#f7f9f9;--fg:#1f2a2a;--muted:#5f6b6b;--card:#fff;--line:#d9e2e1;--pri:#2F7D7A;--code:#f1f4f4;--th:#eef5f4}
@media (prefers-color-scheme:dark){:root{--bg:#111716;--fg:#e4ecea;--muted:#9fb0ad;--card:#18201f;--line:#2b3735;--pri:#6cc3bd;--code:#0d1312;--th:#1e2a28}}
html[data-theme=light]{--bg:#f7f9f9;--fg:#1f2a2a;--muted:#5f6b6b;--card:#fff;--line:#d9e2e1;--pri:#2F7D7A;--code:#f1f4f4;--th:#eef5f4}
html[data-theme=dark]{--bg:#111716;--fg:#e4ecea;--muted:#9fb0ad;--card:#18201f;--line:#2b3735;--pri:#6cc3bd;--code:#0d1312;--th:#1e2a28}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 "Segoe UI",Tahoma,"Noto Sans Arabic",Arial,sans-serif}
header{position:sticky;top:0;z-index:5;background:var(--card);border-bottom:1px solid var(--line);display:flex;gap:12px;align-items:center;padding:10px 16px;flex-wrap:wrap}
header h1{font-size:18px;margin:0;color:var(--pri);flex:1;min-width:200px}
.tabs button,.theme{min-height:40px;padding:6px 14px;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:8px;cursor:pointer;font:inherit}
.tabs button[aria-selected=true]{background:var(--pri);color:#fff;border-color:var(--pri)}
.wrap{display:grid;grid-template-columns:260px minmax(0,1fr);gap:24px;max-width:1200px;margin:0 auto;padding:20px 16px}
nav{position:sticky;top:76px;align-self:start;max-height:calc(100vh - 96px);overflow:auto;border:1px solid var(--line);border-radius:12px;background:var(--card);padding:12px}
nav a{display:block;color:var(--fg);text-decoration:none;padding:6px 8px;border-radius:6px;font-size:14px}nav a:hover{background:var(--th)}
main section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px 20px;margin-bottom:16px}
h2{margin:0 0 8px;color:var(--pri);font-size:21px}h3{font-size:17px;margin:18px 0 6px}
code{background:var(--code);padding:1px 5px;border-radius:5px;font-family:ui-monospace,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}
.code{position:relative;margin:10px 0}.code pre{background:var(--code);border:1px solid var(--line);border-radius:8px;padding:12px;overflow:auto;margin:0;text-align:left}
.code pre code{background:none;padding:0}.copy{position:absolute;top:6px;right:6px;min-height:32px;padding:2px 10px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--fg);cursor:pointer}
.tbl{overflow-x:auto;max-width:100%}table{border-collapse:collapse;width:100%;font-size:14px}td code{white-space:nowrap;overflow-wrap:normal}.tbl.wide table{min-width:720px}main{min-width:0}th,td{border:1px solid var(--line);padding:7px 9px;text-align:start;vertical-align:top}th{background:var(--th)}
.lang[hidden]{display:none}li.sub{margin-inline-start:22px;list-style:circle}.note{color:var(--muted);font-size:14px}
[dir=rtl] .copy{right:auto;left:6px}
@media (max-width:820px){.wrap{grid-template-columns:minmax(0,1fr)}nav{position:static;max-height:none}}
@media print{header,nav,.copy{display:none}.wrap{display:block}section{break-inside:avoid}}
"""

JS = """
const root=document.documentElement;
try{const t=localStorage.getItem('portage-doc-theme');if(t)root.dataset.theme=t}catch(e){}
document.querySelector('.theme')?.addEventListener('click',()=>{const n=root.dataset.theme==='dark'?'light':'dark';root.dataset.theme=n;try{localStorage.setItem('portage-doc-theme',n)}catch(e){}});
function show(lang){document.querySelectorAll('.lang').forEach(d=>d.hidden=d.dataset.lang!==lang);
 document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.lang===lang));
 try{localStorage.setItem('portage-doc-lang',lang)}catch(e){}}
document.querySelectorAll('.tabs button').forEach(b=>b.addEventListener('click',()=>show(b.dataset.lang)));
let l='en';try{l=localStorage.getItem('portage-doc-lang')||'en'}catch(e){}; if(document.querySelector('.tabs'))show(l);
document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',()=>{const t=b.nextElementSibling.innerText;
 navigator.clipboard.writeText(t).then(()=>{const o=b.textContent;b.textContent='OK';setTimeout(()=>b.textContent=o,1200)})}));
"""

def page(fname, title, en, ar=None, rtl_only=False):
    def block(lang, sections, dirn):
        nav = "".join(f'<a href="#{lang}-{sid}">{html.escape(t)}</a>' for sid, t, _ in sections)
        secs = "".join(f'<section id="{lang}-{sid}" data-round="{ROUND}"><h2>{html.escape(t)}</h2>{md(body)}</section>' for sid, t, body in sections)
        return f'<div class="lang" data-lang="{lang}" dir="{dirn}"><div class="wrap"><nav aria-label="Index">{nav}</nav><main>{secs}</main></div></div>'
    tabs = "" if rtl_only or not ar else '<div class="tabs" role="tablist"><button type="button" data-lang="en">English</button><button type="button" data-lang="ar">عربي مبسّط</button></div>'
    body = block("ar", ar, "rtl") if rtl_only else block("en", en, "ltr") + (block("ar", ar, "rtl") if ar else "")
    doc = f"""<!DOCTYPE html>
<html lang="{'ar' if rtl_only else 'en'}" dir="{'rtl' if rtl_only else 'ltr'}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title><style>{CSS}</style></head>
<body><header><h1>{html.escape(title)}</h1>{tabs}<button class="theme" type="button">Light / Dark</button></header>
{body}
<p class="note" style="text-align:center">Smart Portage · generated from the code on branch phase-9-language-games (phases 1 to 9b) · {ROUND}</p>
<script>{JS}</script></body></html>"""
    with open(os.path.join(HERE, fname), "w", encoding="utf-8") as f:
        f.write(doc)
    print("written", fname)

def viva_page():
    import viva
    total = viva.count()
    nav = "".join(f'<a href="#t{i}">{html.escape(t)} ({len(q)})</a>' for i, (t, q) in enumerate(viva.TOPICS))
    secs = []
    n = 0
    for i, (t, qs) in enumerate(viva.TOPICS):
        items = []
        for q, a in qs:
            n += 1
            items.append(f'<details class="qa"><summary><span class="n">{n}</span> {inline(q)}</summary><p>{inline(a)}</p></details>')
        secs.append(f'<section id="t{i}" data-round="{ROUND}"><h2>{html.escape(t)}</h2>{"".join(items)}</section>')
    extra_css = ".qa{border-bottom:1px solid var(--line);padding:8px 0}.qa summary{cursor:pointer;font-weight:600}.qa p{margin:8px 0 4px;color:var(--fg)}.n{display:inline-block;min-width:34px;color:var(--muted);font-weight:400}#q{width:100%;min-height:44px;padding:8px 12px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--fg);font:inherit;margin-bottom:12px}"
    search_js = "document.getElementById('q').addEventListener('input',e=>{const v=e.target.value.trim();document.querySelectorAll('.qa').forEach(d=>{const m=!v||d.innerText.includes(v);d.style.display=m?'':'none';if(v&&m)d.open=true})});document.getElementById('openall').addEventListener('click',()=>document.querySelectorAll('.qa').forEach(d=>d.open=!d.open));"
    doc = f"""<!DOCTYPE html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Smart Portage · أسئلة المناقشة</title><style>{CSS}{extra_css}</style></head>
<body><header><h1>Smart Portage · أسئلة المناقشة ({total} سؤال)</h1><button class="theme" type="button" id="openall">فتح / قفل الكل</button><button class="theme" type="button">فاتح / غامق</button></header>
<div class="wrap" dir="rtl"><nav aria-label="الموضوعات">{nav}</nav><main><input id="q" type="search" placeholder="دوّر في الأسئلة والإجابات">{"".join(secs)}</main></div>
<p class="note" style="text-align:center">الإجابات مبنية على كود برانش phase-9-language-games · {ROUND}. اللي مكتوب عليه "لسه ما اتشغلش" قوله بصراحة.</p>
<script>{JS}{search_js}</script></body></html>"""
    # the theme toggle is the second .theme button
    doc = doc.replace("document.querySelector('.theme')", "document.querySelectorAll('.theme')[1]")
    open(os.path.join(HERE, "Portage_Viva_QA.html"), "w", encoding="utf-8").write(doc)
    json.dump([{"topic": t, "q": q, "a": a} for t, qs in viva.TOPICS for q, a in qs],
              open(os.path.join(HERE, "viva.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=0)
    print("written Portage_Viva_QA.html", total)

if __name__ == "__main__":
    sys.path.insert(0, HERE)
    import content
    for spec in content.PAGES:
        page(**spec)
    viva_page()
