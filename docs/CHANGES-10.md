# CHANGES-10: documents and diagrams synced with phases 7 to 9b (branch `phase-10-docs-diagrams`)

Docs-only phase: no application code, no migration, no new package.

## Done
| Item | Status |
|---|---|
| 53 UML diagrams redrawn from the code (use case 6, class 7, sequence 9, activity 6, state 7, ERD 6, architecture 6, DFD 3, design patterns 3) as draw.io + SVG + PNG, with Python sources | built, rendered and each image opened and reviewed |
| ERDs generated from `migrations/` by `schema_from_sql.py` | compared with a migrated PostgreSQL 16: 277 columns and 53 foreign keys, no difference (run) |
| Check of every diagram against the code (`verify.py`) | 494 names (tables, columns, classes, methods, routes, error codes), none missing (run) |
| `docs/diagrams/Trisomy_Diagrams_Explained.html`: each diagram in Arabic and English + status table | built; checked at 360 px and 1280 px (no horizontal scroll) |
| Graduation book (`docs/book`): new figures, sections 4.2.13, 5.2.14, 5.2.15, 5.3.12, FR-51 to FR-56, sizes, deployment, results, limits, Trisomy name | rebuilt: 113 pages, 54 figures, 27 tables, page numbers stable |
| Appendix A regenerated from the controllers (`docs/book/tools/api_routes.py`) | 97 routes |
| Chapters 2-3 file | rebuilt (content unchanged) |
| HTML docs (`docs/site`), viva Q&A (381), study file, defense deck | regenerated with the new numbers and sections (AI, phases 7-9b, diagrams) |
| `PROJECT-TRUTH.md`, `DOCS-INDEX.md` (both repos) | updated |

## Files
- New: `docs/diagrams/**`, `docs/book/tools/api_routes.py`, `docs/CHANGES-10.md`.
- Changed: `docs/book/src/*`, `docs/book/*.docx|pdf`, `docs/book/diagrams/png/*` (old phase-6 figures removed, new ones added), `docs/site/*`, `docs/study/*`, `docs/defense/*`, `docs/PROJECT-TRUTH.md`, `docs/DOCS-INDEX.md`.

## How to try
Open `docs/diagrams/Trisomy_Diagrams_Explained.html` in a browser; open any `docs/diagrams/drawio/*.drawio` in diagrams.net. Rebuild: `docs/diagrams/sources/build_all.sh`, then `docs/book/tools/build.sh`.

## Known limits
- The .drawio files were validated as XML here but not opened in the draw.io app.
- `Smart_Portage_Book_Revised_v4.docx` (the team's own edition, delivered outside Git as v5): diagrams with a direct equivalent were replaced and captioned; its class and SOLID figures were kept as the team wrote them. One of them names a `FileReaders` class that does not exist in the code (the readers are functions in `src/common/portage/csv.ts` and `xlsx.ts`): to be fixed by the team.
- Defense deck now 16 minutes of slides (one AI slide added).
- e2e tests and Flutter analyze/tests were still not run in this environment.
