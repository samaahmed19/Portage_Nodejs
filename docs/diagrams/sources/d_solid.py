"""Class-diagram fragments for each SOLID principle and for the design patterns used (round 1 of SOLID / patterns).
Every class, interface and method named here exists in the code (verify.py checks it)."""
from d_common import Diagram

ALL = []


def reg(fn):
    ALL.append(fn)
    return fn


def new(name, title, rankdir="TB"):
    return Diagram(name, title, rankdir=rankdir, nodesep=0.5, ranksep=0.65, splines="spline")


def C(d, i, label, stereo="", attrs=(), ops=(), grey=False):
    d.node(i, label, "class", stereo=stereo, lines=[list(attrs), list(ops)], fill="#EEF1F6" if grey else None)


@reg
def srp():
    d = new("SO01_srp_rules", "SOLID S: services coordinate, pure rule modules decide")
    C(d, "as", "AssessmentsService", "service", ops=["+ answer()", "+ finish()"])
    C(d, "wp", "WeeklyPlansService", "service", ops=["+ create()", "+ check()"])
    C(d, "cy", "CyclesService", "service", ops=["+ updateSession()"])
    C(d, "ar", "assessment-rules", "module", ops=["evaluateDomain(results, stopAfter)", "checkAnswer(results, index, value)"])
    C(d, "pr", "plan-rules", "module", ops=["checkPlanSelection(selected, failed)", "masteryChange(...)"])
    C(d, "cr", "cycle-rules", "module", ops=["cycleState(last, today)", "markedTooEarly(status, at, now)"])
    C(d, "db", "DbService", "infrastructure", ops=["one / many / exec / tx"], grey=True)
    for s, r in (("as", "ar"), ("wp", "pr"), ("cy", "cr")):
        d.edge(s, r, "dep", label="asks")
        d.edge(s, "db", "dep")
    d.node("n", "Rules have no database, clock or HTTP:\nthey are tested alone (69 unit tests).", "note")
    return d.layout().save()


@reg
def ocp_readers():
    d = new("SO02_ocp_table_readers", "SOLID O: a new import format is a new reader, readTable() stays closed")
    C(d, "rt", "readTable(buf, readers)", "function", ops=["pickReader(buf, readers)", "reader.read(buf)"])
    C(d, "tr", "TableReader", "interface", attrs=["format: string"], ops=["canRead(buf): bool", "read(buf): table"])
    C(d, "pdf", "pdfReader", "", attrs=["format = 'pdf'"])
    C(d, "x", "xlsxReader", "", attrs=["format = 'xlsx'"])
    C(d, "csv", "csvReader", "", attrs=["format = 'csv'"])
    C(d, "list", "TABLE_READERS", "registry", attrs=["[pdfReader, xlsxReader, csvReader]"])
    d.edge("rt", "list", "dep", label="default"); d.edge("list", "tr", "agg", tail="1", head="*")
    for r in ("pdf", "x", "csv"):
        d.edge(r, "tr", "real")
    d.node("n", "Order matters: CSV accepts almost any text,\nso it is tried last.", "note")
    return d.layout().save()


@reg
def ocp_games():
    d = new("SO03_ocp_game_kinds", "SOLID O: a new game type is one GameKind, gameSchema() and validateGame() stay closed")
    C(d, "gs", "gameSchema(type, kinds)", "function")
    C(d, "vg", "validateGame(type, content, kinds)", "function")
    C(d, "gk", "GameKind", "interface", attrs=["fields", "required: string[]"], ops=["validate(content, check)"])
    C(d, "gc", "GameCheck", "interface", ops=["need(ok, path, problem)", "choice(round, path)"])
    C(d, "reg", "GAME_KINDS", "registry", attrs=["picture_choice, story_questions,", "sequence, follow_steps, say_it, yes_no"])
    d.edge("gs", "reg", "dep"); d.edge("vg", "reg", "dep"); d.edge("reg", "gk", "agg", tail="1", head="6")
    d.edge("gk", "gc", "dep", label="uses"); d.edge("vg", "gc", "dep", label="provides")
    d.node("n", "Before: two switches here and one in the fake\nprovider; a new type touched three places.", "note")
    return d.layout().save()


@reg
def lsp():
    d = new("SO04_lsp_queryable", "SOLID L: the pool and a transaction client are interchangeable")
    C(d, "q", "Queryable", "interface", ops=["query(text, params)"])
    C(d, "pool", "Pool", "pg", grey=True)
    C(d, "cl", "PoolClient", "pg (inside tx)", grey=True)
    C(d, "db", "DbService", "service", attrs=["pool: Pool"], ops=["one(sql, params, db = pool)", "exec(sql, params, db = pool)", "tx(work(client))"])
    C(d, "svc", "WeeklyPlansService", "service", ops=["create(): exec(..., tx)"])
    d.edge("pool", "q", "real"); d.edge("cl", "q", "real")
    d.edge("db", "q", "dep", label="runs on any"); d.edge("svc", "db", "dep")
    d.node("n", "The same exec() works outside or inside a transaction:\nwhatever is passed keeps the Queryable promise.", "note")
    return d.layout().save()


@reg
def isp():
    d = new("SO05_isp_childref", "SOLID I: access checks need three fields, not the whole child")
    C(d, "u", "AuthUser", "interface", attrs=["id, centerId, role", "isAdmin, isGuest, ..."])
    C(d, "r", "ChildRef", "interface", attrs=["userId", "centerId", "specialistId"])
    C(d, "f", "auth-user", "module", ops=["canSeeChild(u, ref)", "canManageChild(u, ref)"])
    C(d, "p", "ProfileService", "service", ops=["childRef(childId)"])
    C(d, "g", "LanguageGamesService", "service")
    C(d, "w", "WeeklyPlansService", "service")
    d.edge("f", "u", "dep"); d.edge("f", "r", "dep"); d.edge("p", "r", "dep", label="builds")
    d.edge("g", "f", "dep"); d.edge("w", "f", "dep")
    d.node("n", "GameCheck (need, choice) follows the same idea:\na game kind sees two methods, not the validator.", "note")
    return d.layout().save()


@reg
def dip():
    d = new("SO06_dip_ai_backend", "SOLID D: AiProvider depends on an AiBackend, not on HTTP")
    C(d, "svc", "LanguageGamesService · ActivityGuidesService", "service", ops=["ai.json(request)"])
    C(d, "p", "AiProvider", "Nest provider", ops=["+ isConfigured", "+ json(req)"])
    C(d, "b", "AiBackend", "interface", attrs=["name"], ops=["json(req): JsonResult"])
    C(d, "f", "FakeAiBackend", "", ops=["json(req): fakeGame(req)"])
    C(d, "a", "AnthropicAiBackend", "", attrs=["cfg: AiBackendConfig", "deps: AiBackendDeps"])
    C(d, "dp", "AiBackendDeps", "interface", attrs=["fetch", "warn(message)"])
    C(d, "reg", "AI_BACKENDS", "registry", ops=["createAiBackend(provider, cfg, deps)"])
    d.edge("svc", "p", "dep"); d.edge("p", "b", "dep", label="uses"); d.edge("p", "reg", "dep", label="builds with")
    d.edge("f", "b", "real"); d.edge("a", "b", "real"); d.edge("a", "dp", "dep", label="injected")
    d.node("n", "Tests pass a stub fetch: no network,\nsame request, same error messages.", "note")
    return d.layout().save()


@reg
def pt_steps():
    d = new("PT04_game_steps_client", "Pattern: Strategy for the game screens on the client (Flutter)")
    C(d, "pp", "GamePlayerPage", "widget", ops=["_buildSteps(game)"])
    C(d, "map", "_stepsByType", "Map<String, builder>", attrs=["picture_choice, story_questions, sequence,", "follow_steps, yes_no, say_it"])
    C(d, "st", "_Step", "abstract", attrs=["scored: bool"], ops=["build(context, answered, next)"])
    for i, t in (("c", "_ChoiceStep"), ("s", "_SceneStep"), ("q", "_SequenceStep"), ("fo", "_FollowStep"), ("y", "_YesNoStep"), ("sa", "_SayItStep")):
        C(d, i, t)
        d.edge(i, "st", "real")
    d.edge("pp", "map", "dep"); d.edge("map", "st", "dep", label="creates")
    return d.layout().save()


@reg
def pt_state():
    d = new("PT05_load_cubit_state", "Pattern: State + Observer on the client (LoadCubit<T> and BlocBuilder)")
    C(d, "lc", "LoadCubit<T>", "Cubit", attrs=["- _load: () → Either<Failure, T>"], ops=["reload(quiet)"])
    C(d, "ls", "LoadState<T>", "sealed")
    C(d, "l1", "Loading<T>"); C(d, "l2", "Loaded<T>", attrs=["data: T"]); C(d, "l3", "LoadFailed<T>", attrs=["failure: Failure"])
    C(d, "w", "A page's BlocBuilder", "observer", ops=["switch (state) → spinner / data / error"])
    for i in ("l1", "l2", "l3"):
        d.edge(i, "ls", "gen")
    d.edge("lc", "ls", "dep", label="emits"); d.edge("w", "lc", "dep", label="listens")
    d.node("n", "Every screen gets the same loading, empty\nand error states from one generic class.", "note")
    return d.layout().save()


@reg
def pt_uow():
    d = new("PT06_transaction_unit_of_work", "Pattern: one transaction per use case (unit of work)")
    C(d, "s", "WeeklyPlansService.create()", "use case")
    C(d, "db", "DbService", ops=["tx(work)"])
    C(d, "c", "PoolClient", "transaction", grey=True)
    C(d, "steps", "work(client)", "inside one tx", ops=["SELECT assessment FOR UPDATE", "archive the old plan", "INSERT plan + items", "audit.log(…, tx)", "notifications.notify(…, tx)"])
    d.edge("s", "db", "dep"); d.edge("db", "c", "dep", label="BEGIN / COMMIT / ROLLBACK"); d.edge("steps", "c", "dep", label="runs on")
    d.edge("db", "steps", "dep", label="calls")
    d.node("n", "All or nothing: a failed step leaves no half plan,\nno audit row and no notification.", "note")
    return d.layout().save()


if __name__ == "__main__":
    for fn in ALL:
        fn()
