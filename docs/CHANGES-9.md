# CHANGES-9: interactive language games with generative AI (3 to 6 years)

Branch `phase-9-language-games` in both repos, built on `phase-8-roles-workflow`.
Books, study file, viva bank and slides were **not** updated (waiting for the team's go-ahead).

## Architecture
- **AI on the server only.** `src/ai/ai.provider.ts` calls the Claude Messages API with plain `fetch` (no SDK package) and
  structured outputs (a JSON schema per game type). `AI_PROVIDER` empty = feature hidden (`isConfigured`);
  `fake` = fixed games for development and tests (refused in production).
- **Tied to the Portage book.** Only language-domain items of three to six years (56-95 of the default book) get games,
  each with the game types that fit it (`LANGUAGE_GAME_ITEMS`). Items 58, 83, 84 (own name, address, phone) never go to the AI.
- **The AI writes words, not rules.** Pictures come from a fixed library of 64 keys that the app draws with its own icons;
  no images are generated. The server checks every answer again (limits, answer index, blocked words, phone numbers, links)
  and retries once.
- **Human in the loop.** A game is a draft until the child's specialist (or a center admin) approves it. Editing an approved
  game hides it again. The child account sees approved games only.
- **Privacy.** The prompt carries the item text, the game type and the child's age in months. Never the child's name,
  photo, guardian or center. The specialist's optional note is stripped of numbers, emails and links.
- **Plays are not mastery.** Attempts (total, correct, seconds) are stored on their own and shown to the specialist;
  the plan's home marks, the specialist's verification and the assessment are untouched.
- **Cost guard.** `AI_DAILY_LIMIT` games per center per day (default 40).

## Done
| Item | Status |
|---|---|
| Migration `0009_language_games` (games, attempts, `game_ready` notification kind) | Applied on PostgreSQL 16; queries prepared against it |
| `/weekly-plans/:id/games`, generate, get, edit, approve, remove, attempts | Built; typecheck clean |
| Rules, prompt, schema, checks (`common/portage/language-games.ts`) | Unit tests pass (48 pass, 0 fail) |
| e2e spec `test/e2e/language-games.e2e-spec.ts` (fake AI) | Written, **not run** here |
| Flutter: games card under the weekly plan, review page (preview, edit words, rewrite, approve, remove), player with 6 game types, read-aloud on web, notifications, activity log, error texts | Built; `check_dart.py` and `gen.py` pass; **not built or analyzed** (no Flutter SDK here) |

## Product decision needed (not changed)
Assessments today stop at **36 months** (`PORTAGE_MAX_MONTHS=36`, "Part 1"), so items 56-95 never reach a weekly plan and no
game can appear. Setting `PORTAGE_MAX_MONTHS=72` on the server extends the assessment to six years. That is a clinical scope
decision for the supervisor; the code works either way.

## How to try (local)
1. In `.env`: `AI_PROVIDER=fake` (no key needed) and `PORTAGE_MAX_MONTHS=72`.
2. Specialist: assess a child aged 3-6, send language items such as 66 or 76 to the weekly plan.
3. Weekly plan › "Interactive language games" › Make a game › Review › Try it › Approve.
4. Child account: the plan shows "Games for this week" › Play.
5. Real AI: `AI_PROVIDER=anthropic`, `AI_API_KEY=<key from the Claude Console>` (env var only, never in git).

## Known limits
- Speech on phones needs a text-to-speech package (`flutter_tts`), and hearing the child needs `speech_to_text`: not added
  without the team's approval. Web reads aloud with the browser; on phones the parent reads.
- Pictures are icons, not illustrations.
- The picture list exists twice (API and app); `test/language_games_test.dart` in the app checks they match.
