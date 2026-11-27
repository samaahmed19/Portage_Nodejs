# Portage: reference knowledge base (Phase 0)

This folder holds everything extracted from the team's earlier projects and the five master prompts before Portage is built. It is shared by both repos (`Portage_Nodejs` and `Portage_Flutter1`), and the copies are kept identical.

> **Status:** research and planning only. No Portage code has been written yet. The project description is still pending, so domain features are listed as **candidates** and get chosen once the description arrives.

## Files

| # | File | What's inside |
|---|---|---|
| 00 | `00-INDEX.md` | This page: sources studied, how to use the folder |
| 01 | `01-FEATURES-CATALOG.md` | Every feature found: core, complementary and helper features, with the project it comes from |
| 02 | `02-REQUIREMENTS.md` | Functional and non-functional requirements (security, performance, i18n, accessibility, privacy, ops) |
| 03 | `03-BACKEND-NODE-ARCHITECTURE.md` | The Node.js (NestJS + PostgreSQL) backend design, mapped from the .NET patterns |
| 04 | `04-FLUTTER-ARCHITECTURE.md` | The Flutter (mobile + web + desktop) structure, core widgets and packages |
| 05 | `05-DEPLOYMENT.md` | Hosting choices for Node, database, Flutter web, deploy scripts and checks |
| 06 | `06-LESSONS-LEARNED.md` | Bugs and costly mistakes from the earlier projects, and how to avoid them |
| 07 | `07-PHASE-PLAN.md` | Phase 0 and the generic phase skeleton, with git branch naming |
| 08 | `08-OPEN-DECISIONS.md` | Questions to settle once the project description arrives |
| — | `../../CLAUDE.md` | Working rules for anyone (human or AI) writing code in this repo |

## Sources studied

### Master prompts (attached by the team, 2026-11-27)
1. `Master-Prompt-RealEstate-Ardak.md` (ArdakPro, land marketplace, .NET 8 + SQL Server)
2. `MASTER_PROMPT_RealEstate_Platform.md` (CS Gawda methodology applied to real estate)
3. `RealEstate-Master-Prompt.md` (SalesERP methodology applied to real estate)
4. `PROMPT_Land_Marketplace.md` (Ordira methodology: Postgres, Dapper, SSE, channels)
5. `Master-Prompt-Addendum-CSGawda-Nov21.md` (latest CS Gawda lessons; wins on conflict)

### Code repositories (read-only, latest branches)
| Project | Repo / branch | Commit | Stack | What we take from it |
|---|---|---|---|---|
| **Ordira (Node)** | `Mohamed17Amer/ordira` `master` | `9361788` 2026-11-16 | **NestJS 11 + Drizzle + PostgreSQL**, React | **The backbone of the Portage backend**: multi-tenancy, error shapes, SSE, idempotency, channel queues, billing, OpenAPI parity, tests |
| Ordira (Flutter + .NET) | `Mohamed17Amer/ordira` `feature/flutter-dotnet` | `65baab8` 2026-11-18 | Flutter + .NET 8 + Postgres | Flutter `ApiClient`, live events, password mascot, deploy scripts (MonsterASP + Vercel) |
| SalesERP backend | `Mohamed17Amer/BackendSalesERP` `phase-25-26` | `47d92ce` 2026-11-19 | .NET 8 + SQL Server | SaaS, plans, modules, payments (Paymob/Fawry/Stripe), chatbot, Meta, notifications, reports, guide, 26 phases of CHANGES |
| SalesERP Flutter | `Mohamed17Amer/FluterSalesERP` `phase-25-26` | `08daa40` 2026-11-19 | Flutter | Core widget kit: FocusKeeper, PasswordMascot, AutoDirection, FloatingSave, steppers, BusinessPalette, font pairs, offline layer, tones |
| CS Gawda backend (latest) | `mennabahgat06/CSGawdaSystem-Backend` `update-2026-11-21` | `ea99dac` 2026-11-21 | .NET 8 + SQL Server | Face login (server side), sessions, platform assistants, dev teams, email settings, recovery codes, file insight, tools |
| CS Gawda backend SaaS | same repo, `saas-multitenant` | `db1d4a0` 2026-11-16 | .NET 8 | Tenancy, plans, test accounts, `[BlockTestAccounts]` |
| CS Gawda Flutter (rich) | `Mohamed17Amer/gawdatest` `master` (`cs_gawda_system-Flutter-code-oct29e`) | `9e73546` 2026-11-02 | Flutter | **Face login (ML Kit + MobileFaceNet)**, celebration, idle logout, offline login, drafts, Enter/Esc scopes, undo/redo, profile photo notifier, Drive, sounds, dhikr |
| MedRep Pro | `Mohamed17Amer/mandobitest` `main` | `44c043f` 2026-11-17 | .NET 8 + Flutter (Drift) | Offline-first sync (outbox, rowversion), FormStepper, "register your company", SaaS phase 16, HTML docs |
| Ardi (real-estate, newest) | `Mohamed17Amer/ardi` `feature/ardi-helpers-v3` | `744d683` 2026-11-24 | .NET 8 + Flutter | **Consolidated feature map** of all the above for a marketplace; pricing index, valuation, brokered contact, helper features |
| Sales test | `Mohamed17Amer/salestest` `master` | `4c5d315` 2026-11-02 | .NET + Flutter | Older SalesERP snapshot (cross-check only) |
| CS Gawda (old) | `mennabahgat06/CSGawdaSystem-Backend` `master`, `Mohamed17Amer/CS-Gawda-System` | Sep 2026 | .NET / Flutter | Historical baseline only |

**Not reachable:** `mennabahgat06/CSGawdaSystem-Flutter` (private, not shared with the linked account). Its October snapshot inside `gawdatest` was used instead.

## How to use this folder
- **Before building a feature:** find it in `01-FEATURES-CATALOG.md` and copy the pattern from the listed source. Never copy names that belong to another domain.
- **Before choosing a library:** check `03` and `04`. New packages need the team's approval (rule in `CLAUDE.md`).
- **Before deploying:** follow `05` and the checks in `06`.
- **After each phase:** add `docs/CHANGES-N.md` and update the docs that changed.
