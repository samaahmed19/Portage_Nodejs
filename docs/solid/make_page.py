"""Builds docs/solid/Trisomy_SOLID_Patterns_Explained.html (Arabic + English) from content.py."""
import html, os
from content import CARDS, LEFT, BEFORE_AFTER

HERE = os.path.dirname(os.path.abspath(__file__))
e = html.escape
L = {"en": dict(idea="The idea", where="Where in the code", why="Why it fits here", effect="Effect", viva="Say it in the viva",
                tabs=["Backend", "Frontend", "All places", "Before / after", "Left on purpose"], place="Place", principle="Principle / pattern", layer="Layer",
                before="Before", after="After", intro="Where Trisomy uses SOLID and design patterns, why each one fits, and what it changed. Every file name is real; the server changes are covered by 15 new unit tests (69 in total, all passing)."),
     "ar": dict(idea="الفكرة", where="فين في الكود", why="ليه مناسب هنا", effect="التأثير", viva="جملة للمناقشة",
                tabs=["الباك إند", "الفرونت", "كل الأماكن", "قبل وبعد", "اللي سبناه عمدا"], place="المكان", principle="المبدأ أو النمط", layer="الطبقة",
                before="قبل", after="بعد", intro="فين Trisomy بيستخدم SOLID والأنماط، وليه كل واحد مناسب، وغيّر إيه. كل أسماء الملفات حقيقية، وتغييرات السيرفر عليها 15 تيست جديد (69 كلهم بيعدوا).")}

def card(c, lang):
    cid, layer, title, fig, where, en, ar = c
    idea, why, effect, viva = en if lang == "en" else ar
    t = L[lang]
    return f'''<article><h3>{e(title)}</h3>
<p><b>{t["idea"]}:</b> {e(idea)}</p>
<p><b>{t["where"]}:</b> <code dir="ltr">{e(where)}</code></p>
<p><b>{t["why"]}:</b> {e(why)}</p>
<p><b>{t["effect"]}:</b> {e(effect)}</p>
<p class="viva"><b>{t["viva"]}:</b> {e(viva)}</p>
<a href="../diagrams/png/{fig}.png" target="_blank"><img loading="lazy" src="../diagrams/png/{fig}.png" alt="{e(title)}"></a></article>'''

def section(lang):
    t = L[lang]
    back = "".join(card(c, lang) for c in CARDS if c[1] == "backend")
    front = "".join(card(c, lang) for c in CARDS if c[1] == "frontend")
    rows = "".join(f"<tr><td dir='ltr'><code>{e(c[4].split(' · ')[0])}</code></td><td>{e(c[2])}</td><td>{e(t['tabs'][0] if c[1]=='backend' else t['tabs'][1])}</td></tr>" for c in CARDS)
    allp = f"<div class='tw'><table><tr><th>{t['place']}</th><th>{t['principle']}</th><th>{t['layer']}</th></tr>{rows}</table></div>"
    f, b, a = BEFORE_AFTER
    ba = f"<p dir='ltr'><code>{e(f)}</code></p><h3>{t['before']}</h3><pre dir='ltr'>{e(b)}</pre><h3>{t['after']}</h3><pre dir='ltr'>{e(a)}</pre>" + card(CARDS[1], lang)
    left = "".join(f"<article><h3>{e(x[0] if lang=='en' else x[1])}</h3><p>{e(x[2] if lang=='en' else x[3])}</p></article>" for x in LEFT)
    panes = [back, front, allp, ba, left]
    tabs = "".join(f'<button role="tab" data-p="{lang}{i}" aria-selected="{str(i==0).lower()}">{e(n)}</button>' for i, n in enumerate(t["tabs"]))
    body = "".join(f'<div class="pane" id="{lang}{i}"{"" if i==0 else " hidden"}>{p}</div>' for i, p in enumerate(panes))
    return f'<section data-lang="{lang}" dir="{"rtl" if lang=="ar" else "ltr"}" lang="{lang}"{" hidden" if lang=="en" else ""}><p>{e(t["intro"])}</p><div class="tabs sub" role="tablist">{tabs}</div>{body}</section>'

CSS = open(os.path.join(HERE, "..", "diagrams", "sources", "make_page.py")).read().split('CSS = """')[1].split('"""')[0]
CSS += "pre{overflow-x:auto;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:10px;font-size:13px}.viva{border-inline-start:3px solid var(--brand);padding-inline-start:10px}main{max-width:980px;margin:0 auto;padding:16px}article img{max-width:100%;height:auto;border:1px solid var(--line);border-radius:6px;background:#fff}.sub{flex-wrap:wrap;margin:12px 0}"
page = f"""<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Trisomy: SOLID and design patterns</title><style>{CSS}</style></head><body>
<header><h1>Trisomy: SOLID and design patterns · الـ SOLID والأنماط</h1>
<div class="tabs" role="tablist"><button data-l="ar" aria-selected="true">العربي</button><button data-l="en" aria-selected="false">English</button></div></header>
<main>{section("ar")}{section("en")}</main>
<script>
document.querySelectorAll('header .tabs button').forEach(b=>b.onclick=()=>{{document.querySelectorAll('header .tabs button').forEach(x=>x.setAttribute('aria-selected',x===b));
document.querySelectorAll('section[data-lang]').forEach(s=>s.hidden=s.dataset.lang!==b.dataset.l);document.documentElement.dir=b.dataset.l==='ar'?'rtl':'ltr';document.documentElement.lang=b.dataset.l;}});
document.querySelectorAll('.sub button').forEach(b=>b.onclick=()=>{{const s=b.closest('section');s.querySelectorAll('.sub button').forEach(x=>x.setAttribute('aria-selected',x===b));
s.querySelectorAll('.pane').forEach(p=>p.hidden=p.id!==b.dataset.p);}});
</script></body></html>"""
open(os.path.join(HERE, "Trisomy_SOLID_Patterns_Explained.html"), "w", encoding="utf-8").write(page)
print("ok")
