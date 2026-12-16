# CHANGES-11: SOLID and design patterns, round 1 (branch `phase-11-solid-patterns-round1`)

Small, controlled refactor where the code expects growth, plus the documentation of every principle and pattern in use. No migration, no new package, no route, no message or status changed.

## Done
| Place | Principle / pattern | Tests | Status |
|---|---|---|---|
| `src/common/portage/table-readers.ts` (new), `src/catalog/file-readers.ts` | O, S · Strategy + registry: `TableReader`, `pdfReader`, `xlsxReader`, `csvReader`, `TABLE_READERS`, `pickReader` | each reader, order, unknown bytes, a TSV reader added inside the test | run: pass |
| `src/common/portage/language-games.ts`, `language-games-fake.ts` | O · Strategy + registry: `GameKind`, `GameCheck`, `GAME_KINDS`; fake samples as a table | 6 schemas, 31 validation cases and fake games compared with outputs recorded from the old code (`test/unit/fixtures/language-games-before.json`); a "colours" kind added inside the test | run: pass |
| `src/ai/ai-backends.ts` (new), `src/ai/ai.provider.ts` | D, O · Strategy: `AiBackend`, `FakeAiBackend`, `AnthropicAiBackend`, `AiBackendDeps` (fetch and logger injected), `AI_BACKENDS`, `createAiBackend` | request shape, answer, busy/refused/cut off/not JSON/no answer, provider selection, a new provider in the registry | run: pass (stub fetch, no network) |
| `src/common/portage/cycle-rules.ts` (`markedTooEarly`), `src/cycles/cycles.service.ts` | S · time as a parameter | 11 h / 13 h, statuses | run: pass |
| `lib/features/games/presentation/game_player_page.dart` (Flutter repo) | O · Strategy: `_stepsByType` table instead of a switch | none (private API) | syntax only: no Flutter SDK here |

Unit tests: 69/69 pass (54 before + 15 new, `test/unit/solid.test.ts`). The edited NestJS files were type-checked with stub Nest types (the Nest packages are not installed here); e2e not run.

## Documentation
- Book: new section 5.7 "SOLID Principles and Design Patterns" (purpose and map, S/O/L/I/D each with problem, before, fragment, after with file names, what and why, effect, why it fits; other patterns; what the structure makes easy; where the principles are not fully followed; conclusion). Test cases T-68 to T-72. The running title moved from the header to the footer, next to the page number. Chapter 1 and 7 summaries rewritten in plainer language. Book: 127 pages, 63 figures, 30 tables.
- Team edition (Revised v5, outside Git): its SOLID section corrected to the code (`TableReader` readers, `AiBackend` for dependency inversion, `TokenReader` kept, client repositories described as concrete), figures 3.12, 3.14, 3.16 and 3.19 replaced.
- Diagrams: 9 new (SO01-SO06, PT04-PT06), PT01 and CL06 updated; 62 diagrams, 584 names checked against the code, none missing.
- `docs/solid/Trisomy_SOLID_Patterns_Explained.html` (Arabic + English); viva: 12 new questions (393); defense deck: 3 new slides.

## Known limits
- `CyclesService` is still large, the clock is still read directly in the guard, sign-in lock and AI daily limits, and the Flutter repositories have no interfaces: kept on purpose, explained in section 5.7.9.
