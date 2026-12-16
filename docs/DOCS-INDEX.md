# Trisomy (Smart Portage) documentation index

| What | Where (backend repo `Portage_Nodejs`) |
|---|---|
| Project truth (all numbers) | `docs/PROJECT-TRUTH.md` |
| Graduation book (DOCX + PDF, build) | `docs/book/Smart_Portage_Book.docx`, `.pdf`; sources `docs/book/src`, build `docs/book/tools/build.sh` |
| Diagrams: 62 UML (draw.io + SVG + PNG + sources), checked against the code | `docs/diagrams` (explained in `docs/diagrams/Trisomy_Diagrams_Explained.html`; rebuild `docs/diagrams/sources/build_all.sh`); book copies in `docs/book/diagrams/png` |
| HTML docs (7 + Arabic book explanation) | `docs/site/*.html`; regenerate `python3 docs/site/gen.py`; add a round `docs/site/add_round.py` |
| Viva Q&A (393) | `docs/site/Portage_Viva_QA.html` (source `docs/site/viva.py`) |
| Defense slides + Arabic presenting guide | `docs/defense/deck/`; source `docs/defense/content.js`; build `docs/defense/build.sh` |
| Read-only accounts SQL report | `docs/sql/accounts_report.sql` |
| Book study file (each English paragraph + Arabic explanation, one tab per chapter) | `docs/study/Portage_Book_Study_AR.html`; regenerate `python3 docs/study/gen_study.py` |
| Run locally (Windows + Ubuntu) | `docs/RUN-LOCAL.md` |
| SOLID and design patterns (Arabic + English, tabs: backend, frontend, all places, before/after, left on purpose) | `docs/solid/Trisomy_SOLID_Patterns_Explained.html` (source `docs/solid/content.py`, build `python3 docs/solid/make_page.py`); book section 5.7 |
| All diagrams in one draw.io file (one page per diagram) | `docs/diagrams/Trisomy_All_Diagrams.drawio` (build `python3 docs/diagrams/sources/combine.py`) |
| Changes per phase | `docs/CHANGES-1.md` … `docs/CHANGES-12.md` |
| API appendix data | `docs/book/src/api_routes.json`, regenerate `python3 docs/book/tools/api_routes.py` |
