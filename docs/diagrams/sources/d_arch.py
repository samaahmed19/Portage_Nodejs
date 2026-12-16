"""Architecture, data-flow and design-pattern diagrams, plus the service dependency matrix.

Sources: deploy/oracle/* (deployment), src/configure-app.ts + app.module.ts (pipeline), src/ai/ai.provider.ts and
src/config/env.ts (AI), lib/core/di/locator.dart and lib/core/network/api_client.dart (Flutter).
"""
import os
import re

from d_common import Diagram, Box, tw, BRAND, FILL, FILL2, INK

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, "../../../src"))
ALL = []


def reg(fn):
    ALL.append(fn)
    return fn


def new(name, title, rankdir="TB", nodesep=0.5, ranksep=0.6, splines="spline"):
    return Diagram(name, title, rankdir=rankdir, nodesep=nodesep, ranksep=ranksep, splines=splines)


# ------------------------------------------------------------------------------------------- architecture
@reg
def ar1():
    d = new("AR01_context", "Architecture 1: system context (who uses Trisomy and what it talks to)", rankdir="LR", ranksep=1.3)
    for a, t in (("own", "Platform owner"), ("adm", "Center admin"), ("spe", "Specialist"), ("fam", "Child and family"), ("gst", "Guest")):
        d.node(a, t, "actor")
    d.rank_same("own", "adm", "spe", "fam", "gst")
    d.node("sys", "Trisomy\n(Flutter app + NestJS API + PostgreSQL)", "component", stereo="software system", w=300, h=90)
    d.node("ai", "Anthropic Claude API\n(optional, AI_PROVIDER=anthropic)", "external", stereo="external system")
    d.edge("own", "sys", "nav", label="centers, accounts,\nactivities book")
    d.edge("adm", "sys", "nav", label="staff, children")
    d.edge("spe", "sys", "nav", label="assess, plan, sessions,\nreview AI drafts")
    d.edge("fam", "sys", "nav", label="home marks,\nlanguage games")
    d.edge("gst", "sys", "nav", label="read-only showcase")
    d.edge("sys", "ai", "nav", label="HTTPS JSON\n(Messages API)")
    return d.layout().save()


@reg
def ar2():
    d = new("AR02_backend_layers", "Architecture 2: layers of the NestJS API (one module per feature)", ranksep=0.5)
    d.node("cl", "Flutter app (HTTPS, Bearer token)", "external")
    d.cluster("nest", "NestJS API  (configureApp: /api prefix, helmet, CORS, ValidationPipe)", "boundary")
    d.node("g", "Global guards: ThrottlerGuard (300/min) → AuthGuard\n(@Public, @Roles, @CenterAdminOnly, guest read-only)", "rect", cluster="nest")
    d.node("c", "Controllers (15)\nroutes, DTO validation, @CurrentUser", "rect", cluster="nest", stereo="layer")
    d.node("s", "Services (20)\naccess checks, transactions, audit, notifications", "rect", cluster="nest", stereo="layer")
    d.node("r", "Pure rules: common/portage/*\n(assessment, plan, cycle, catalog, games, guides)", "rect", cluster="nest", stereo="layer")
    d.node("db", "DbService (pg pool, tx, one / many / exec)", "rect", cluster="nest", stereo="layer")
    d.node("f", "AllExceptionsFilter\n→ { statusCode, code, message, fields }", "rect", cluster="nest")
    d.node("ai", "AiProvider", "rect", cluster="nest")
    d.node("pg", "PostgreSQL 16\n24 tables, 10 migrations", "database")
    d.node("ext", "Claude API", "external")
    for a, b in (("cl", "g"), ("g", "c"), ("c", "s"), ("s", "r"), ("s", "db"), ("db", "pg"), ("s", "ai"), ("ai", "ext")):
        d.edge(a, b, "dep")
    d.edge("c", "f", "dep", label="errors", constraint=False)
    return d.layout().save()


@reg
def ar3():
    d = new("AR03_flutter_layers", "Architecture 3: the Flutter app (feature-first, Cubit, get_it, dio, Either)", ranksep=0.55)
    d.cluster("app", "Flutter app (Android, iOS, Web, Windows)", "boundary")
    d.node("p", "Pages and widgets (16 features, 33 pages)\nlib/features/*/presentation", "rect", cluster="app", stereo="presentation")
    d.node("cu", "SessionCubit · LoadCubit\nlib/core/session, lib/core/state", "rect", cluster="app", stereo="state")
    d.node("rp", "13 repositories\nlib/features/*/data", "rect", cluster="app", stereo="data")
    d.node("api", "ApiClient (dio)\nEither<Failure, T>, onSessionExpired on 401", "rect", cluster="app", stereo="network")
    d.node("st", "SessionStore\n(secure storage: token; GetStorage: me, locale)", "rect", cluster="app", stereo="storage")
    d.node("di", "get_it locator\nlib/core/di/locator.dart", "rect", cluster="app")
    d.node("l10n", "l10n ARB (ar default RTL, en)\n806 keys", "rect", cluster="app")
    d.node("be", "NestJS API /api/*", "external")
    d.edge("p", "cu", "dep"); d.edge("p", "rp", "dep"); d.edge("cu", "api", "dep"); d.edge("rp", "api", "dep"); d.edge("cu", "st", "dep")
    d.edge("api", "be", "nav", label="HTTPS JSON")
    d.edge("di", "rp", "dep", label="registers", constraint=False); d.edge("p", "l10n", "dep", constraint=False)
    return d.layout().save()


@reg
def ar4():
    d = new("AR04_deployment", "Architecture 4: deployment on the Oracle Cloud VM (deploy/oracle)", rankdir="LR", ranksep=0.8)
    d.node("ph", "Phone / desktop app\n(Android, iOS, Windows)", "node")
    d.node("br", "Web browser", "node")
    d.cluster("vm", "Oracle Cloud VM (Ubuntu, ARM64) · Docker Compose", "boundary")
    d.node("cad", "ordira-caddy (shared edge)\nTLS, HSTS, 6 MB body limit", "component", cluster="vm", stereo="container")
    d.cluster("edge", "network: edge", "frame", parent="vm")
    d.node("web", "portage-web\ncaddy:2.10.2-alpine\nFlutter web build", "component", cluster="edge", stereo="container")
    d.node("apic", "portage-api\nnode:22-alpine, :5000", "component", cluster="edge", stereo="container")
    d.cluster("int", "network: internal", "frame", parent="vm")
    d.node("pg", "portage-db\npostgres:16-alpine", "database", cluster="int", stereo="container")
    d.node("v1", "volume portage_pg", "store", cluster="int"); d.node("v2", "volume portage_uploads", "store", cluster="vm")
    d.node("ai", "Claude API", "external")
    d.edge("ph", "cad", "nav", label="HTTPS :443"); d.edge("br", "cad", "nav", label="HTTPS :443")
    d.edge("cad", "apic", "nav", label="/api/*"); d.edge("cad", "web", "nav", label="everything else")
    d.edge("apic", "pg", "nav", label="SQL :5432"); d.edge("pg", "v1", "dep"); d.edge("apic", "v2", "dep", label="photos")
    d.edge("apic", "ai", "nav", label="optional")
    d.node("n", "Public address: portage.80-225-67-203.sslip.io\nSecrets live in deploy/oracle/.env (not in git).", "note")
    return d.layout().save()


@reg
def ar5():
    d = new("AR05_tenant_isolation", "Architecture 5: how one center can never see another center's data", ranksep=0.45)
    d.node("rq", "Request with Bearer token { sub, sid, iat }", "rounded")
    d.node("g1", "AuthGuard: reload user, session and center from the DB\n(role and center never come from the token)", "rect")
    d.node("q1", "session revoked / expired,\nuser disabled, token older than\nsessions_valid_after?", "choice", w=260, h=110)
    d.node("r401", "401", "rounded")
    d.node("q2", "center suspended?", "choice", w=180, h=70)
    d.node("r403", "403 CENTER_SUSPENDED", "rounded")
    d.node("sv", "Service: profile.childRef() + canManageChild(actor, ref)", "rect")
    d.node("q3", "same center (and the child's\nspecialist or an admin)?", "choice", w=240, h=100)
    d.node("r404", "404 NOT_FOUND\n(existence is not revealed)", "rounded")
    d.node("sql", "SQL filtered by center_id; composite FKs\n(center_id, x_id) → x(center_id, id)", "database", w=300, h=80)
    d.edge("rq", "g1", "flow"); d.edge("g1", "q1", "flow")
    d.edge("q1", "r401", "flow", label="[yes]"); d.edge("q1", "q2", "flow", label="[no]")
    d.edge("q2", "r403", "flow", label="[yes]"); d.edge("q2", "sv", "flow", label="[no]")
    d.edge("sv", "q3", "flow"); d.edge("q3", "r404", "flow", label="[no]"); d.edge("q3", "sql", "flow", label="[yes]")
    return d.layout().save()


@reg
def ar6():
    d = new("AR06_ai_architecture", "Architecture 6: generative AI with limits and a person in the loop", rankdir="LR", ranksep=0.7)
    d.node("ls", "LanguageGamesService", "rect", stereo="service"); d.node("gs", "ActivityGuidesService", "rect", stereo="service")
    d.node("chk", "Before calling:\nisConfigured · plan active ·\nAI_DAILY_LIMIT (40/center/day)\nAI_GUIDES_DAILY_LIMIT (300/day)", "rect")
    d.node("prov", "AiProvider.json()", "rect", stereo="gateway")
    d.node("fake", "fakeGame()\n(dev and tests only)", "rect")
    d.node("ant", "Claude Messages API\nmodel AI_MODEL (claude-sonnet-5-5)", "external")
    d.node("val", "validateGame() / validateGuide()\n(one retry for games)", "rect")
    d.node("st", "language_games 'draft' /\nactivity_guides 'current'\n+ source_model, prompt_version", "database", w=230, h=90)
    d.node("hum", "Specialist or admin reviews,\nedits, approves", "actor")
    d.edge("ls", "chk", "dep"); d.edge("gs", "chk", "dep"); d.edge("chk", "prov", "dep")
    d.edge("prov", "fake", "dep", label="[AI_PROVIDER=fake]"); d.edge("prov", "ant", "nav", label="[anthropic]")
    d.edge("prov", "val", "flow"); d.edge("val", "st", "flow"); d.edge("hum", "st", "nav", label="approve")
    return d.layout().save()


# ------------------------------------------------------------------------------------------- DFD
def ext(d, i, t): d.node(i, t, "external")
def proc(d, i, t): d.node(i, t, "process")
def store(d, i, t): d.node(i, t, "store")


@reg
def dfd0():
    d = new("DFD0_context", "DFD level 0: Trisomy as one process", rankdir="LR", ranksep=1.4)
    ext(d, "own", "Platform owner"); ext(d, "stf", "Center staff\n(admin, specialist)"); ext(d, "fam", "Child and family"); ext(d, "ai", "AI provider")
    proc(d, "p0", "0\nTrisomy")
    d.edge("own", "p0", "data", label="centers, accounts,\nactivities book file")
    d.edge("p0", "own", "data", label="overview, accounts list")
    d.edge("stf", "p0", "data", label="children, answers,\nplans, re-test results")
    d.edge("p0", "stf", "data", label="progress, errors report,\nschedule, AI drafts")
    d.edge("fam", "p0", "data", label="home marks,\ngame attempts")
    d.edge("p0", "fam", "data", label="plan, games,\nnotifications")
    d.edge("p0", "ai", "data", label="prompt + JSON schema")
    d.edge("ai", "p0", "data", label="generated JSON")
    return d.layout().save()


@reg
def dfd1():
    d = new("DFD1_level1", "DFD level 1: the main processes and data stores", rankdir="TB", nodesep=0.35, ranksep=0.7)
    ext(d, "own", "Platform owner"); ext(d, "stf", "Center staff"); ext(d, "fam", "Child and family"); ext(d, "ai", "AI provider")
    proc(d, "p1", "1\nSign in and\naccounts"); proc(d, "p2", "2\nActivities\nbook"); proc(d, "p3", "3\nAssess"); proc(d, "p4", "4\nPlan and\nfollow up")
    proc(d, "p5", "5\nAI content"); proc(d, "p6", "6\nNotify")
    store(d, "d1", "D1 Accounts\n(centers, users, sessions)"); store(d, "d2", "D2 Book\n(domains, activities)"); store(d, "d3", "D3 Assessments")
    store(d, "d4", "D4 Plans, skills,\nsessions"); store(d, "d5", "D5 Games, guides"); store(d, "d6", "D6 Notifications")
    d.edge("own", "p1", "data", label="credentials, centers"); d.edge("stf", "p1", "data", label="staff, children")
    d.edge("p1", "d1", "data"); d.edge("own", "p2", "data", label="book file"); d.edge("p2", "d2", "data")
    d.edge("stf", "p3", "data", label="answers"); d.edge("d2", "p3", "data", label="items by age"); d.edge("p3", "d3", "data")
    d.edge("d3", "p4", "data", label="failed items"); d.edge("stf", "p4", "data", label="plan, re-test"); d.edge("fam", "p4", "data", label="home marks")
    d.edge("p4", "d4", "data"); d.edge("d4", "p5", "data", label="plan item"); d.edge("p5", "ai", "data", label="prompt"); d.edge("ai", "p5", "data", label="JSON")
    d.edge("p5", "d5", "data"); d.edge("d5", "fam", "data", label="approved games")
    d.edge("p4", "p6", "data", label="events"); d.edge("p6", "d6", "data"); d.edge("d6", "fam", "data", label="bell")
    return d.layout().save()


@reg
def dfd2():
    d = new("DFD2_plan_follow_up", "DFD level 2: process 4, plan and follow up", rankdir="LR", nodesep=0.5, ranksep=0.9)
    ext(d, "spe", "Specialist"); ext(d, "fam", "Child and family")
    proc(d, "a", "4.1\nBuild the\nweekly plan"); proc(d, "b", "4.2\nMark at home"); proc(d, "c", "4.3\nRe-test and\nrecord skill"); proc(d, "s", "4.4\nSchedule and\nmark sessions")
    store(d, "d3", "D3 assessment_items"); store(d, "wp", "D4a weekly_plans + items"); store(d, "sa", "D4b skill_acquisitions")
    store(d, "ts", "D4c therapy_sessions"); store(d, "d6", "D6 notifications")
    d.edge("spe", "a", "data", label="chosen failed items"); d.edge("d3", "a", "data", label="results"); d.edge("a", "wp", "data", label="new plan, old archived")
    d.edge("fam", "b", "data", label="done / not done"); d.edge("b", "wp", "data", label="home_status")
    d.edge("spe", "c", "data", label="mastered / not yet"); d.edge("c", "wp", "data", label="check_result"); d.edge("c", "sa", "data", label="acquired skill")
    d.edge("spe", "s", "data", label="date, status"); d.edge("s", "ts", "data")
    d.edge("a", "d6", "data", label="plan_created"); d.edge("b", "d6", "data", label="home_marked"); d.edge("c", "d6", "data", label="item_mastered")
    d.edge("s", "d6", "data", label="moved / cancelled")
    return d.layout().save()


# ------------------------------------------------------------------------------------------- patterns
@reg
def pt1():
    d = new("PT01_ai_provider_strategy", "Pattern 1: Strategy for the AI provider, chosen by configuration", ranksep=0.7)
    d.node("svc", "LanguageGamesService · ActivityGuidesService", "class", stereo="client", lines=[[], ["ai.isConfigured", "ai.json(request)"]])
    d.node("prov", "AiProvider", "class", stereo="context", lines=[["- backend: AiBackend | null"], ["+ isConfigured: bool", "+ json(req): JsonResult"]])
    d.node("b", "AiBackend", "class", stereo="interface", lines=[["name"], ["json(req): JsonResult"]])
    d.node("fake", "FakeAiBackend", "class", lines=[[], ["json(req) → fakeGame(req)"]])
    d.node("ant", "AnthropicAiBackend", "class", lines=[[], ["json(req) → POST /v1/messages"]])
    d.node("reg", "AI_BACKENDS", "class", stereo="registry", lines=[["fake, anthropic"], ["createAiBackend(provider, cfg, deps)"]])
    d.edge("svc", "prov", "dep", label="injected"); d.edge("prov", "b", "dep", label="delegates"); d.edge("prov", "reg", "dep", label="AI_PROVIDER")
    d.edge("fake", "b", "real"); d.edge("ant", "b", "real")
    d.node("n", "Unset AI_PROVIDER → no backend → 503 AI_UNAVAILABLE.\nA new provider = one class + one registry entry.", "note")
    return d.layout().save()


@reg
def pt2():
    d = new("PT02_repository_either", "Pattern 2: Repository + Either on the Flutter side", ranksep=0.65)
    d.node("pg", "WeeklyPlanPage", "class", stereo="page", lines=[[], ["res.fold(showError, render)"]])
    d.node("rp", "WeeklyPlanRepository", "class", stereo="repository", lines=[["- api: ApiClient"], ["+ create() / forChild() / get()", "+ markHome() / check()"]])
    d.node("oth", "12 more repositories", "class", lines=[[], []], fill="#EEF1F6")
    d.node("api", "ApiClient", "class", stereo="network", lines=[["- dio: Dio", "+ onSessionExpired"], ["+ get / post / put / patch / delete", "- _toFailure(DioException)"]])
    d.node("ei", "Either<Failure, T>", "class", stereo="dartz", lines=[["Left(Failure: code, message, fields)", "Right(T)"], []])
    d.node("sl", "get_it (sl)", "class", lines=[[], ["registerLazySingleton(...)"]])
    d.edge("pg", "rp", "dep"); d.edge("rp", "api", "dep"); d.edge("oth", "api", "dep"); d.edge("api", "ei", "dep", label="returns")
    d.edge("sl", "rp", "dep", label="creates once", constraint=False)
    return d.layout().save()


@reg
def pt3():
    d = new("PT03_request_pipeline", "Pattern 3: the request pipeline (guards, pipe, filter = chain of responsibility)", rankdir="LR", ranksep=0.45)
    chain = [("t", "ThrottlerGuard\n300 req / min"), ("a", "AuthGuard\ntoken → user from DB"), ("r", "@Roles /\n@CenterAdminOnly"),
             ("v", "ValidationPipe\nwhitelist, transform"), ("c", "Controller\n+ @CurrentUser"), ("s", "Service")]
    d.node("in", "HTTP request", "rounded")
    prev = "in"
    for i, t in chain:
        d.node(i, t, "rect")
        d.edge(prev, i, "flow")
        prev = i
    d.node("f", "AllExceptionsFilter\nAppError → stable JSON", "rect")
    d.node("out", "HTTP response", "rounded")
    d.edge("s", "out", "flow", label="ok")
    for i in ("t", "a", "r", "v", "s"):
        d.edge(i, "f", "dep", constraint=False)
    d.edge("f", "out", "flow", label="error")
    return d.layout().save()


# ------------------------------------------------------------------------------------------- dependency matrix
def ctor_deps(f):
    src = open(os.path.join(SRC, f)).read()
    m = re.search(r"constructor\((.*?)\)\s*\{", src, re.S)
    return re.findall(r"(?:private|readonly)\s+(?:readonly\s+)?\w+:\s*(\w+)", m.group(1)) if m else []


@reg
def cl7():
    """Replaces a tangled class diagram: who depends on whom, read from each constructor."""
    rows = {"AuthService": "auth/auth.service.ts", "ChildrenService": "children/children.service.ts", "StaffService": "staff/staff.service.ts",
            "PlatformService": "platform/platform.service.ts", "CatalogService": "catalog/catalog.service.ts",
            "AssessmentsService": "assessments/assessments.service.ts", "WeeklyPlansService": "weekly-plans/weekly-plans.service.ts",
            "CyclesService": "cycles/cycles.service.ts", "LanguageGamesService": "language-games/language-games.service.ts",
            "ActivityGuidesService": "activity-guides/activity-guides.service.ts", "ProfileService": "profile/profile.service.ts"}
    cols = ["DbService", "AuditService", "AccountsService", "SessionsService", "ProfileService", "NotificationsService",
            "AssessmentsService", "AiProvider", "AppEnv"]
    d = Diagram("CL07_service_dependencies", "Class 7: which service depends on which (read from each constructor)")
    x0, y0, rw, cw, rh = 24, 70, 190, 92, 30
    ink = '#1B2140'
    d.extra.append(Box(x0, y0, rw, 60, "service \\ uses", "rect", fill=FILL, bold=True, size=12))
    for j, c in enumerate(cols):
        d.extra.append(Box(x0 + rw + j * cw, y0, cw, 60, re.sub(r"(Service|Provider)$", r"\n\1", c), "rect", fill=FILL, bold=True, size=11))
    for i, (r, f) in enumerate(rows.items()):
        deps = set(ctor_deps(f))
        y = y0 + 60 + i * rh
        d.extra.append(Box(x0, y, rw, rh, r, "rect", fill=FILL2, size=12))
        for j, c in enumerate(cols):
            d.extra.append(Box(x0 + rw + j * cw, y, cw, rh, "●" if c in deps else "", "rect", fill="#FFFFFF" if c not in deps else "#DCE4FF", size=13))
    d.W = x0 + rw + len(cols) * cw + 30
    d.H = y0 + 60 + len(rows) * rh + 40
    return d.save()


if __name__ == "__main__":
    for fn in ALL:
        fn()
