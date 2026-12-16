# Trisomy diagrams

62 UML diagrams drawn from the code (phases 1 to 9b plus the SOLID round of phase 11), measured 2026-12-16.

| Folder | What |
|---|---|
| `drawio/` | Native draw.io files: open in diagrams.net (or the draw.io desktop app) to edit |
| `svg/`, `png/` | The same diagrams as images (PNG at 2x, used by the book) |
| `sources/` | Python models of every diagram, the engine (`d_common.py`), the schema reader, the code check and the page builder |
| `Trisomy_Diagrams_Explained.html` | Every diagram explained in Arabic and English, with the status table |
| `verify-report.md` | Result of the last check against the code |

Sets: use case (6), class (7, the last one a dependency matrix), sequence (9), activity (6, three with swimlanes), state (7), ERD (6, generated from `migrations/`), architecture (6), DFD (3), SOLID class fragments (6), design patterns (6).

## Rules followed
- The code is the only reference: ERDs come from `schema_from_sql.py` (checked against a migrated PostgreSQL 16: 277 columns, 53 foreign keys, no difference); class attributes are read from the same schema and the build fails on an unknown column; `verify.py` looks up every table, column, class, method, route and error code shown (584 names, none missing).
- One colour per kind of element, from the app palette, the same in every diagram: blue = services, controllers, actions; sea = screens, use cases, modules; sage = interfaces and data stores; sun = registries, decisions, databases; coral = external systems and error results; lilac = states, entities, actors, gateways. Each ERD and domain class diagram has its own accent colour; grey boxes are drawn in another diagram. Notes in amber, Arial; at most about 15 elements per diagram.

## Rebuild
Ubuntu:
```bash
sudo apt install graphviz librsvg2-bin python3-pil
FLUTTER_DIR=~/Downloads/Portage_Flutter1 bash ~/Downloads/Portage_Nodejs/docs/diagrams/sources/build_all.sh
```
Windows: run the same script from Git Bash or WSL (Graphviz and rsvg-convert must be on the PATH).
