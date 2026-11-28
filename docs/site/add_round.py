#!/usr/bin/env python3
"""Append a round of new sections to an existing documentation page without touching anything already there.
usage: add_round.py page.html round-id sections.json
sections.json: [{"lang": "en"|"ar", "id": "new-feature", "title": "...", "html": "<p>...</p>"}]
Refuses if the round was already applied. Only inserts: a nav link and a <section data-round=...> per entry."""
import json, sys, html

page, round_id, spec = sys.argv[1:4]
doc = open(page, encoding="utf-8").read()
if f'data-round="{round_id}"' in doc:
    sys.exit(f"round {round_id} already applied to {page}; nothing changed")
before = len(doc)
for s in json.load(open(spec, encoding="utf-8")):
    lang = s["lang"]
    block_start = doc.find(f'data-lang="{lang}"') if 'class="tabs"' in doc else 0
    if block_start < 0:
        sys.exit(f"no {lang} block in {page}")
    nav_end = doc.find("</nav>", block_start)
    main_end = doc.find("</main>", block_start)
    sid = f"{lang}-{s['id']}"
    section = f'<section id="{sid}" data-round="{round_id}"><h2>{html.escape(s["title"])}</h2>{s["html"]}</section>'
    doc = doc[:main_end] + section + doc[main_end:]
    doc = doc[:nav_end] + f'<a href="#{sid}">{html.escape(s["title"])}</a>' + doc[nav_end:]
assert len(doc) > before
open(page, "w", encoding="utf-8").write(doc)
print(f"round {round_id} added to {page}")
