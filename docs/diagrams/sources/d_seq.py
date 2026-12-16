"""Sequence diagrams (custom layout: lifelines, activation bars, alt/opt/loop frames, autonumber).

Every message names a real method or route: Flutter repository methods in lib/features/*/data, HTTP routes from
the controllers, service methods in src/*/*.service.ts, and the SQL each step runs.
"""
from d_common import Diagram, Box, Frame, FreeLine, tw, FS, BRAND, INK, NOTE_FILL, NOTE_LINE, MUTED, _t, PAL, STEREO_ROLE

TOP = 100          # first y under the title
HEAD_H = 46
STEP = 34


class Seq:
    def __init__(self, name, title, parts):
        """parts: list of (id, label, stereo)."""
        self.d = Diagram(name, title)
        self.parts = parts
        self.steps = []

    # builders ------------------------------------------------------------------------------------
    def call(self, a, b, label): self.steps.append(("call", a, b, label)); return self
    def ret(self, a, b, label=""): self.steps.append(("ret", a, b, label)); return self
    def self_(self, a, label): self.steps.append(("self", a, a, label)); return self
    def frame(self, op, guard, a, b): self.steps.append(("frame", op, guard, (a, b))); return self
    def els(self, guard): self.steps.append(("else", guard, None, None)); return self
    def end(self): self.steps.append(("end", None, None, None)); return self
    def note(self, a, text): self.steps.append(("note", a, None, text)); return self

    # layout --------------------------------------------------------------------------------------
    def build(self):
        ids = [p[0] for p in self.parts]
        idx = {p: i for i, p in enumerate(ids)}
        stereo = {p[0]: p[2] for p in self.parts}
        heads = [max(120, tw(lab, FS, True) + 30, tw(f"«{st}»", 11) + 24) for _, lab, st in self.parts]
        n = len(ids)
        gap = [max(heads[i] / 2 + heads[i + 1] / 2 + 30, 150) for i in range(n - 1)]
        num = 0
        for k, a, b, lab in self.steps:
            if k in ("call", "ret"):
                num += k == "call"
                i, j = sorted((idx[a], idx[b]))
                need = tw((f"{num}. " if k == "call" else "") + lab, 12) + 40
                have = sum(gap[i:j])
                if have < need:
                    extra = (need - have) / (j - i)
                    for g in range(i, j):
                        gap[g] += extra
            if k == "self":
                i = idx[a]
                if i < n - 1:
                    gap[i] = max(gap[i], tw(lab, 12) + 70)
        xs = [40 + heads[0] / 2]
        for g in gap:
            xs.append(xs[-1] + g)
        X = dict(zip(ids, xs))
        y = TOP + HEAD_H + 30
        num = 0
        open_act = {p: [] for p in ids}
        acts, frames, stack, deco = [], [], [], []
        depth = {p: 0 for p in ids}
        for k, a, b, lab in self.steps:
            if k == "frame":
                lo, hi = b if False else lab
                stack.append({"op": a, "guard": b, "y": y - 6, "lo": lo, "hi": hi, "seps": [], "lvl": len(stack),
                              "snap": {p: list(v) for p, v in open_act.items()}})
                y += 38
                continue
            if k == "else":
                stack[-1]["seps"].append((y - 4, a))
                y += 8
                # a branch that returned early does not close the callers in the next branch
                for p, v in stack[-1]["snap"].items():
                    if len(open_act[p]) < len(v):
                        open_act[p] = open_act[p] + [y] * (len(v) - len(open_act[p]))
                y += 26
                continue
            if k == "end":
                f = stack.pop()
                pad = 16 + 8 * (len(stack))
                li, hi_ = idx[f["lo"]], idx[f["hi"]]
                x0 = (X[ids[li - 1]] + X[f["lo"]]) / 2 + 14 if li > 0 else X[f["lo"]] - heads[li] / 2
                x1 = (X[ids[hi_ + 1]] + X[f["hi"]]) / 2 - 14 if hi_ < n - 1 else X[f["hi"]] + heads[hi_] / 2
                inset = 8 * f["lvl"]
                frames.append(Frame(x0 + inset - 10, f["y"], x1 - x0 - 2 * inset + 20, y - f["y"] + 2, f["op"], f["guard"], f["seps"]))
                y += 24
                continue
            if k == "note":
                w = max(tw(l, 12) for l in lab.split("\n")) + 20
                h = 18 * len(lab.split("\n")) + 10
                deco.append(Box(X[a] + 14, y - 8, w, h, lab, "note", size=12))
                y += h + 8
                continue
            if k == "call":
                num += 1
                if stereo[a] == "actor":  # a new user action: the screen's previous activation has ended
                    while open_act[b]:
                        s0 = open_act[b].pop()
                        acts.append(Box(X[b] - 5 + 6 * len(open_act[b]), s0, 10, y - s0 - 14, style="act"))
                ax = X[a] + 5 * (len(open_act[a]) > 0) * (1 if X[b] > X[a] else -1)
                bx = X[b] + (-5 if X[b] > X[a] else 5) + 5 * len(open_act[b]) * (0)
                lvl_b = len(open_act[b])
                bx = X[b] - 5 + 6 * lvl_b if X[b] > X[a] else X[b] + 5 + 6 * lvl_b
                deco.append(FreeLine([(ax, y), (bx, y)], "msg", f"{num}. {lab}", ((ax + bx) / 2, y - 7)))
                if stereo[b] != "actor":
                    open_act[b].append(y)
                y += STEP
            elif k == "ret":
                start = open_act[a].pop() if open_act[a] else y - STEP
                lvl = len(open_act[a])
                acts.append(Box(X[a] - 5 + 6 * lvl, start, 10, y - start + 4, style="act"))
                ax = X[a] + (5 + 6 * lvl if X[b] > X[a] else -5 + 6 * lvl)
                bx = X[b] + (-5 if X[b] > X[a] else 5) + 6 * max(0, len(open_act[b]) - 1)
                deco.append(FreeLine([(ax, y), (bx, y)], "ret", lab, ((ax + bx) / 2, y - 7)))
                y += STEP
            elif k == "self":
                num += 1
                lvl = len(open_act[a])
                x0 = X[a] + 5 + 6 * max(0, lvl - 1)
                deco.append(FreeLine([(x0, y), (x0 + 34, y), (x0 + 34, y + 18), (x0 + 6, y + 18)], "msg", f"{num}. {lab}", (x0 + 42, y + 4), label_anchor="start"))
                acts.append(Box(x0 + 1 - 5 + 6, y + 14, 10, 14, style="act"))
                y += STEP + 12
        for p in ids:
            while open_act[p]:
                s = open_act[p].pop()
                acts.append(Box(X[p] - 5 + 6 * len(open_act[p]), s, 10, y - s - 10, style="act"))
        bottom = y + 10
        d = self.d
        for (pid, lab, st), w in zip(self.parts, heads):
            x = X[pid]
            d.extra.append(Box(x, TOP + HEAD_H, 0, bottom - TOP - HEAD_H, style="vline", behind=True))
            shape = "actor" if st == "actor" else "rect"
            if st == "actor":
                d.extra.append(Box(x - w / 2, TOP + HEAD_H - 92, w, 92, lab, "actor", bold=True, stroke=PAL["lilac"][0]))
            else:
                sk, fl = PAL[STEREO_ROLE.get(st, "blue")]
                d.extra.append(Box(x - w / 2, TOP, w, HEAD_H, lab, "rect", bold=True, stereo=st, fill=fl, stroke=sk))
        d.extra = d.extra + acts + frames + deco
        d.W = max(X.values()) + max(heads) / 2 + 60
        d.H = bottom + 30
        return d.save()


SQ = []


def seq(fn):
    SQ.append(fn)
    return fn


FL = ("ui", "Flutter screen", "boundary")


@seq
def s1():
    s = Seq("SQ01_sign_in", "Sequence 1: signing in, and what happens when a session ends",
            [("u", "User", "actor"), ("ui", "LoginPage", "boundary"), ("cu", "SessionCubit", "control"), ("api", "ApiClient (dio)", "gateway"),
             ("ctl", "AuthController", "controller"), ("svc", "AuthService", "service"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "identifier + password").call("ui", "cu", "login(identifier, password)").call("cu", "api", "post('/auth/login', deviceId…)")
    s.call("api", "ctl", "POST /api/auth/login").call("ctl", "svc", "login(dto, ip)").call("svc", "db", "SELECT user by username or contact")
    s.ret("db", "svc", "row")
    s.frame("alt", "wrong password / locked / disabled", "ctl", "db")
    s.call("svc", "db", "UPDATE users SET failed_logins (lock after the limit)").ret("db", "svc")
    s.ret("svc", "ctl", "401 INVALID_CREDENTIALS")
    s.els("valid")
    s.call("svc", "db", "tx: revoke same-device session, keep N devices, INSERT user_sessions").ret("db", "svc")
    s.ret("svc", "ctl", "{ token, user }")
    s.end()
    s.ret("ctl", "api", "200 / 401").ret("api", "cu", "Either<Failure, data>")
    s.self_("cu", "saveToken, saveMe, emit(signedIn)")
    s.ret("cu", "ui", "Right(me) or Left(failure)")
    s.frame("opt", "later call returns 401", "cu", "api")
    s.call("api", "cu", "onSessionExpired()").self_("cu", "_signOutLocally(expired: true)")
    s.end()
    return s.build()


@seq
def s2():
    s = Seq("SQ02_create_child", "Sequence 2: a specialist adds a child (the account is created with it)",
            [("u", "Specialist", "actor"), ("ui", "CreateChildPage", "boundary"), ("rp", "ChildrenRepository", "repository"),
             ("ctl", "ChildrenController", "controller"), ("svc", "ChildrenService", "service"), ("acc", "AccountsService", "service"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "full name, age, (specialist)").call("ui", "rp", "create(...)").call("rp", "ctl", "POST /api/children")
    s.call("ctl", "svc", "create(actor, dto, ip)")
    s.frame("alt", "age > 216 months or no specialist", "ctl", "svc").ret("svc", "ctl", "400 VALIDATION_FAILED / INVALID_SPECIALIST")
    s.els("valid")
    s.call("svc", "acc", "uniqueChildUsername(fullName, nameEn)").ret("acc", "svc", "username")
    s.call("svc", "acc", "createUser(role = child, default password)").call("acc", "db", "INSERT users").ret("db", "acc").ret("acc", "svc", "childId")
    s.call("svc", "db", "INSERT children (specialist_id), audit_logs").ret("db", "svc")
    s.ret("svc", "ctl", "{ child, username, password }")
    s.end()
    s.ret("ctl", "rp", "201").ret("rp", "ui", "Right(created)").call("ui", "u", "ChildCreatedPage: sign-in card to share")
    return s.build()


@seq
def s3():
    s = Seq("SQ03_answer_item", "Sequence 3: answering an assessment item and the stop rule",
            [("u", "Specialist", "actor"), ("ui", "DomainAssessmentPage", "boundary"), ("rp", "AssessmentRepository", "repository"),
             ("ctl", "AssessmentsController", "controller"), ("svc", "AssessmentsService", "service"), ("rl", "assessment-rules", "utility"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "tap pass / fail").call("ui", "rp", "answer(id, itemId, result)").call("rp", "ctl", "PUT /api/assessments/:id/items/:itemId")
    s.call("ctl", "svc", "answer(actor, id, itemId, value)").call("svc", "db", "tx: lock assessment, read domain items").ret("db", "svc", "rows")
    s.call("svc", "rl", "checkAnswer(rows, index, value, stopAfterFails)").ret("rl", "svc", "ok | after_stop | out_of_order")
    s.frame("alt", "after_stop or out_of_order", "ctl", "rl").ret("svc", "ctl", "409 DOMAIN_STOPPED / ANSWER_OUT_OF_ORDER")
    s.els("ok")
    s.call("svc", "db", "UPDATE assessment_items SET result").ret("db", "svc")
    s.call("svc", "rl", "evaluateDomain(results)").ret("rl", "svc", "status (stopped after N fails)")
    s.frame("opt", "domain just stopped", "svc", "db").call("svc", "db", "INSERT audit_logs 'assessment.domain_stopped'").ret("db", "svc").end()
    s.ret("svc", "ctl", "progress + justStopped")
    s.end()
    s.ret("ctl", "rp", "200 / 409").ret("rp", "ui", "Either").call("ui", "u", "next item, or the 'stopped' banner")
    return s.build()


@seq
def s4():
    s = Seq("SQ04_weekly_plan", "Sequence 4: building a weekly plan from the errors report",
            [("u", "Specialist", "actor"), ("ui", "ErrorsReportPage", "boundary"), ("rp", "WeeklyPlanRepository", "repository"),
             ("svc", "WeeklyPlansService", "service"), ("ns", "NotificationsService", "service"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "choose failed activities").call("ui", "rp", "create(assessmentId, items)")
    s.call("rp", "svc", "POST /api/assessments/:id/weekly-plans → create()")
    s.call("svc", "db", "tx: SELECT assessment FOR UPDATE").ret("db", "svc")
    s.frame("alt", "assessment not completed", "rp", "db").ret("svc", "rp", "409 ASSESSMENT_NOT_READY")
    s.els("items not failed in this assessment").ret("svc", "rp", "400 PLAN_ITEMS_INVALID")
    s.els("valid")
    s.call("svc", "db", "UPDATE weekly_plans SET status = 'archived' (old plan)").ret("db", "svc")
    s.frame("loop", "for each chosen item", "svc", "db").call("svc", "db", "INSERT weekly_plan_items").ret("db", "svc").end()
    s.call("svc", "ns", "notify(child, 'plan_created', tx)").call("ns", "db", "INSERT … ON CONFLICT count + 1").ret("db", "ns").ret("ns", "svc")
    s.ret("svc", "rp", "201 plan")
    s.end()
    s.ret("rp", "ui", "Either").call("ui", "u", "WeeklyPlanPage")
    return s.build()


@seq
def s5():
    s = Seq("SQ05_home_and_recheck", "Sequence 5: the family marks at home, the specialist re-tests",
            [("c", "Child / family", "actor"), ("s", "Specialist", "actor"), ("ui", "WeeklyPlanPage", "boundary"),
             ("svc", "WeeklyPlansService", "service"), ("ns", "NotificationsService", "service"), ("db", "PostgreSQL", "database")])
    s.call("c", "ui", "mark done / not done").call("ui", "svc", "PUT /api/weekly-plans/:id/items/:itemId/home → markHome()")
    s.frame("alt", "not this child's plan", "ui", "db").ret("svc", "ui", "404 NOT_FOUND")
    s.els("plan archived").ret("svc", "ui", "409 PLAN_ARCHIVED")
    s.els("ok")
    s.call("svc", "db", "UPDATE weekly_plan_items SET home_status").ret("db", "svc")
    s.call("svc", "ns", "notify(specialist, 'home_marked')").ret("ns", "svc")
    s.ret("svc", "ui", "200")
    s.end()
    s.call("s", "ui", "re-test: mastered / not yet").call("ui", "svc", "PUT /api/weekly-plans/:id/items/:itemId/check → check()")
    s.call("svc", "db", "UPDATE weekly_plan_items SET check_result").ret("db", "svc")
    s.frame("alt", "mastered", "svc", "db").call("svc", "db", "INSERT skill_acquisitions").ret("db", "svc").call("svc", "ns", "notify(child, 'item_mastered')").ret("ns", "svc")
    s.els("cleared").call("svc", "db", "DELETE skill_acquisitions").ret("db", "svc").end()
    s.ret("svc", "ui", "200")
    return s.build()


@seq
def s6():
    s = Seq("SQ06_import_book", "Sequence 6: the platform owner imports the activities book",
            [("u", "Platform owner", "actor"), ("ui", "ImportPreviewPage", "boundary"), ("rp", "CatalogRepository", "repository"),
             ("svc", "CatalogService", "service"), ("rl", "catalog-rules / xlsx", "utility"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "pick .xlsx / .csv").call("ui", "rp", "preview(bytes)").call("rp", "svc", "POST /api/catalog/import/preview → preview(file)")
    s.call("svc", "rl", "parse + validate rows").ret("rl", "svc", "rows, problems").ret("svc", "rp", "200 preview (nothing saved)").ret("rp", "ui", "Either")
    s.call("u", "ui", "confirm (mode: replace / merge)")
    s.call("ui", "rp", "commit(rows, mode)").call("rp", "svc", "POST /api/catalog/import/commit → commit()")
    s.self_("svc", "validateRows(rows)")
    s.call("svc", "db", "tx: apply rows (insert / update / soft delete)").ret("db", "svc")
    s.call("svc", "db", "snapshot → INSERT catalog_versions").ret("db", "svc")
    s.call("svc", "db", "INSERT audit_logs 'catalog.imported'").ret("db", "svc")
    s.ret("svc", "rp", "200 counts + domains").ret("rp", "ui", "Either")
    return s.build()


@seq
def s7():
    s = Seq("SQ07_generate_game", "Sequence 7: generating a language game with AI and approving it",
            [("u", "Specialist", "actor"), ("ui", "PlanGamesCard", "boundary"), ("svc", "LanguageGamesService", "service"),
             ("ai", "AiProvider", "gateway"), ("ext", "Claude API / fake", "external"), ("ns", "NotificationsService", "service"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "Generate (game type)").call("ui", "svc", "POST /api/weekly-plans/:id/items/:itemId/games → generate()")
    s.frame("alt", "AI off / plan archived / not eligible / daily limit", "ui", "db").ret("svc", "ui", "503 / 409 / 400 / 429")
    s.els("allowed")
    s.frame("loop", "up to 2 tries until validateGame() has no problems", "svc", "ext")
    s.call("svc", "ai", "json(prompt, schema)").call("ai", "ext", "Messages API (x-api-key)").ret("ext", "ai", "JSON").ret("ai", "svc", "data, model, tokens")
    s.end()
    s.call("svc", "db", "INSERT language_games status = 'draft'").ret("db", "svc")
    s.ret("svc", "ui", "201 draft (or 422 GAME_INVALID)")
    s.end()
    s.call("u", "ui", "review, edit, Approve").call("ui", "svc", "POST /api/language-games/:id/approve → approve()")
    s.call("svc", "db", "archive the old approved game, set this one 'approved'").ret("db", "svc")
    s.call("svc", "ns", "notify(child, 'game_ready')").ret("ns", "svc").ret("svc", "ui", "200")
    return s.build()


@seq
def s8():
    s = Seq("SQ08_guide_job", "Sequence 8: a background run that writes activity guides",
            [("u", "Owner / center admin", "actor"), ("ui", "GuideJobPanel", "boundary"), ("svc", "ActivityGuidesService", "service"),
             ("w", "run() worker ×2", "control"), ("ai", "AiProvider", "gateway"), ("db", "PostgreSQL", "database")])
    s.call("u", "ui", "Generate guides").call("ui", "svc", "POST /api/activity-guides/generate → startJob()")
    s.frame("alt", "AI off / a run is going / daily limit", "ui", "db").ret("svc", "ui", "503 / 409 GUIDE_JOB_RUNNING / 429")
    s.els("start")
    s.call("svc", "db", "INSERT guide_jobs status = 'running'").ret("db", "svc")
    s.call("svc", "w", "void run(jobId, batch)  (not awaited)")
    s.ret("svc", "ui", "202 job")
    s.end()
    s.frame("loop", "each activity while the job is still 'running'", "w", "db")
    s.call("w", "ai", "json(guide prompt)").ret("ai", "w", "guide")
    s.call("w", "db", "INSERT activity_guides; UPDATE guide_jobs done / failed").ret("db", "w")
    s.end()
    s.call("w", "db", "UPDATE guide_jobs status = done | failed").ret("db", "w")
    s.call("u", "ui", "Stop").call("ui", "svc", "POST /api/activity-guides/job/stop → stopJob()").call("svc", "db", "UPDATE guide_jobs SET status = 'stopped'").ret("db", "svc").ret("svc", "ui", "200")
    return s.build()


@seq
def s9():
    s = Seq("SQ09_notifications", "Sequence 9: how a notification reaches the family",
            [("svc", "Feature service", "service"), ("ns", "NotificationsService", "service"), ("db", "PostgreSQL", "database"),
             ("rp", "NotificationsRepository", "repository"), ("ui", "Bell / NotificationsPage", "boundary"), ("c", "Child / family", "actor")])
    s.call("svc", "ns", "notify({ userId, kind, entityId }, tx)")
    s.call("ns", "db", "INSERT notifications ON CONFLICT (user, kind, entity) unread → count + 1").ret("db", "ns").ret("ns", "svc")
    s.frame("loop", "every minute while signed in", "db", "ui")
    s.call("rp", "db", "GET /api/notifications?unread=true").ret("db", "rp", "unread count")
    s.call("rp", "ui", "unread.value = n (badge)")
    s.end()
    s.call("c", "ui", "open the bell").call("ui", "rp", "list()").call("rp", "db", "GET /api/notifications").ret("db", "rp", "items").ret("rp", "ui", "Either")
    s.call("c", "ui", "tap an item").call("ui", "rp", "markRead(id)").call("rp", "db", "POST /api/notifications/read { ids }").ret("db", "rp").ret("rp", "ui")
    return s.build()


if __name__ == "__main__":
    for f in SQ:
        f()
