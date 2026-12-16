"""Activity diagrams (decisions, fork/join, swimlanes), following the service code paths."""
from d_common import Diagram, swimlanes

AC = []


def act(fn):
    AC.append(fn)
    return fn


def new(name, title, rankdir="TB", nodesep=0.5, ranksep=0.42):
    return Diagram(name, title, rankdir=rankdir, nodesep=nodesep, ranksep=ranksep, splines="spline")


def a(d, i, t, lane=None):
    return d.node(i, t, "rounded", cluster=lane)


def q(d, i, t, lane=None):
    return d.node(i, t, "choice", cluster=lane)


def f(d, *chain, label=""):
    for x, y in zip(chain, chain[1:]):
        d.edge(x, y, "flow", label=label)


@act
def ac1():
    d = new("AC01_domain_assessment", "Activity 1: assessing one domain (assessments.service + assessment-rules)")
    d.node("i", "", "initial")
    a(d, "open", "Open the domain\n(items from the child's age, in order)")
    q(d, "prev", "carried\nfrom last time?")
    a(d, "carry", "Passes are carried over;\nfailures are asked again")
    a(d, "show", "Show the next item")
    q(d, "ans", "pass or fail?")
    a(d, "pass", "Record pass\n(fail run = 0)")
    a(d, "fail", "Record fail\n(fail run + 1)")
    q(d, "stop", "fail run ≥\nstop_after_fails?")
    q(d, "more", "items left?")
    a(d, "stopped", "Domain = stopped")
    a(d, "done", "Domain = completed")
    d.node("e", "", "final")
    f(d, "i", "open", "prev")
    d.edge("prev", "carry", "flow", label="[yes]"); d.edge("prev", "show", "flow", label="[no]"); f(d, "carry", "show")
    f(d, "show", "ans")
    d.edge("ans", "pass", "flow", label="[pass]"); d.edge("ans", "fail", "flow", label="[fail]")
    f(d, "pass", "more"); f(d, "fail", "stop")
    d.edge("stop", "stopped", "flow", label="[yes]"); d.edge("stop", "more", "flow", label="[no]")
    d.edge("more", "show", "flow", label="[yes]", constraint=False); d.edge("more", "done", "flow", label="[no]")
    f(d, "stopped", "e"); f(d, "done", "e")
    d.node("n", "skipStage() marks the rest of a stage as pass\nand jumps to the next stage.", "note")
    return d.layout().save()


@act
def ac2():
    d = new("AC02_full_cycle", "Activity 2: the full two-month cycle, by who does what")
    lanes = [("sp", "Specialist"), ("sys", "Trisomy (server)"), ("fam", "Child and family")]
    d.node("i", "", "initial")
    a(d, "add", "Add the child")
    a(d, "acc", "Create the child's\naccount + sign-in card")
    a(d, "asm", "Assess all domains")
    a(d, "fin", "Finish: create the\n8 weekly sessions")
    a(d, "plan", "Choose failed items\n→ weekly plan")
    d.node("fk", "", "bar", w=330, h=7)
    a(d, "game", "Optional: AI game,\nreviewed and approved")
    a(d, "ntf", "Notify the family\n'plan_created'")
    a(d, "home", "Practise at home,\nmark done / not done")
    d.node("jn", "", "bar", w=330, h=7)
    a(d, "ses", "Weekly session:\nre-test the items")
    q(d, "m", "mastered?")
    a(d, "skill", "Record the skill,\nnotify 'item_mastered'")
    q(d, "due", "8 weeks\npassed?")
    place = {"i": ("sp", 0), "add": ("sp", 1), "acc": ("sys", 2), "asm": ("sp", 3), "fin": ("sys", 4), "plan": ("sp", 5),
             "fk": ("sys", 6), "game": ("sp", 7), "ntf": ("sys", 7), "home": ("fam", 8), "jn": ("sys", 9), "ses": ("sp", 10),
             "m": ("sp", 11), "skill": ("sys", 12), "due": ("sp", 13)}
    f(d, "i", "add", "acc", "asm", "fin", "plan", "fk")
    f(d, "fk", "ntf", "home", "jn"); f(d, "fk", "game"); f(d, "game", "jn")
    f(d, "jn", "ses", "m")
    d.edge("m", "skill", "flow", label="[yes]"); d.edge("m", "due", "flow", label="[not yet]"); f(d, "skill", "due")
    d.edge("due", "ses", "flow", label="[no] next week")
    d.edge("due", "asm", "flow", label="[yes] re-assess")
    return swimlanes(d, lanes, place, pad_x=100).save()


@act
def ac3():
    d = new("AC03_errors_to_plan", "Activity 3: from the errors report to a weekly plan (WeeklyPlansService.create)")
    d.node("i", "", "initial")
    a(d, "rep", "Open the errors report\n(failed items by domain)")
    a(d, "pick", "Choose items, write notes")
    a(d, "send", "Send create()")
    q(d, "c1", "assessment\ncompleted?")
    q(d, "c2", "every item failed\nin this assessment?")
    a(d, "arc", "Archive the child's\nactive plan")
    a(d, "ins", "Insert the plan and items\n(explanation from the book)")
    a(d, "ntf", "Notify the family")
    a(d, "e409", "409 ASSESSMENT_NOT_READY")
    a(d, "e400", "400 PLAN_ITEMS_INVALID")
    d.node("e", "", "final")
    f(d, "i", "rep", "pick", "send", "c1")
    d.edge("c1", "c2", "flow", label="[yes]"); d.edge("c1", "e409", "flow", label="[no]")
    d.edge("c2", "arc", "flow", label="[yes]"); d.edge("c2", "e400", "flow", label="[no]")
    f(d, "arc", "ins", "ntf", "e"); f(d, "e409", "e"); f(d, "e400", "e")
    d.node("n", "All steps after send() run in one\ndatabase transaction.", "note")
    return d.layout().save()


@act
def ac4():
    d = new("AC04_account_creation", "Activity 4: who creates which account")
    lanes = [("ow", "Platform owner"), ("ad", "Center admin"), ("sp", "Specialist"), ("sys", "Trisomy (server)")]
    for k in ("i1", "i2", "i3"):
        d.node(k, "", "initial")
    a(d, "cc", "Create a center\n+ its main admin"); a(d, "cs", "Create a specialist\n(optionally admin)"); a(d, "ch", "Add a child")
    a(d, "val", "Validate username,\npassword, contacts")
    q(d, "ok", "valid and\nunique?")
    a(d, "err", "Form shows 400 / 409\nfield errors")
    a(d, "ins", "Insert user (+ center or\nchildren row), audit")
    a(d, "card", "Return the sign-in card\n(shareable)")
    d.node("e", "", "final"); d.node("e2", "", "final")
    place = {"i1": ("ow", 0), "i2": ("ad", 0), "i3": ("sp", 0), "cc": ("ow", 1), "cs": ("ad", 1), "ch": ("sp", 1),
             "val": ("sys", 2), "ok": ("sys", 3), "err": ("sp", 3), "e2": ("sp", 4), "ins": ("sys", 4), "card": ("sys", 5), "e": ("sys", 6)}
    f(d, "i1", "cc", "val"); f(d, "i2", "cs", "val"); f(d, "i3", "ch", "val"); f(d, "val", "ok")
    d.edge("ok", "ins", "flow", label="[yes]"); d.edge("ok", "err", "flow", label="[no]")
    f(d, "ins", "card", "e"); f(d, "err", "e2")
    return swimlanes(d, lanes, place).save()


@act
def ac5():
    d = new("AC05_import_book", "Activity 5: importing the activities book (CatalogService)")
    d.node("i", "", "initial")
    a(d, "pick", "Owner picks .xlsx or .csv")
    a(d, "parse", "preview(): parse and check rows")
    q(d, "pr", "problems?")
    a(d, "fix", "Show problems per row\n(nothing saved)")
    a(d, "show", "Show the preview\n(counts per domain)")
    q(d, "mode", "replace or\nmerge?")
    a(d, "rep", "Replace: soft-delete\nmissing activities")
    a(d, "mer", "Merge: insert new,\nupdate changed")
    a(d, "snap", "Snapshot to catalog_versions,\naudit 'catalog.imported'")
    d.node("e", "", "final")
    f(d, "i", "pick", "parse", "pr")
    d.edge("pr", "fix", "flow", label="[yes]"); d.edge("pr", "show", "flow", label="[no]")
    f(d, "fix", "e"); f(d, "show", "mode")
    d.edge("mode", "rep", "flow", label="[replace]"); d.edge("mode", "mer", "flow", label="[merge]")
    f(d, "rep", "snap"); f(d, "mer", "snap"); f(d, "snap", "e")
    d.node("n", "Any version can be restored later\n(versions/:id/restore).", "note")
    return d.layout().save()


@act
def ac6():
    d = new("AC06_ai_review", "Activity 6: AI content is a draft until a person approves it")
    lanes = [("sp", "Specialist"), ("sys", "Trisomy (server)"), ("ai", "AI provider")]
    d.node("i", "", "initial")
    a(d, "req", "Ask for a game\nfor a plan item")
    q(d, "pre", "AI on, plan active,\nunder daily limit?")
    a(d, "rej", "Sees 503 / 409 / 429")
    d.node("e1", "", "final")
    a(d, "call", "Answer as JSON\nfor the schema")
    q(d, "val", "validateGame()\nproblems?")
    q(d, "try", "second try\nused?")
    a(d, "draft", "Save as draft")
    a(d, "e422", "422 GAME_INVALID")
    d.node("e2", "", "final")
    q(d, "rev", "review")
    a(d, "edit", "Edit the content")
    a(d, "appr", "Approve: child sees it,\nnotify 'game_ready'")
    a(d, "del", "Delete: archived")
    d.node("e", "", "final")
    place = {"i": ("sp", 0), "req": ("sp", 1), "pre": ("sys", 2), "rej": ("sp", 2), "e1": ("sp", 3), "call": ("ai", 3),
             "val": ("sys", 4, -110), "try": ("sys", 5, 110), "draft": ("sys", 5, -110), "e422": ("sys", 6, 110), "e2": ("sys", 6, 270),
             "rev": ("sp", 7), "edit": ("sp", 9), "appr": ("sys", 8, -110), "del": ("sys", 8, 110), "e": ("sys", 9)}
    f(d, "i", "req", "pre")
    d.edge("pre", "call", "flow", label="[yes]"); d.edge("pre", "rej", "flow", label="[no]"); f(d, "rej", "e1")
    f(d, "call", "val")
    d.edge("val", "draft", "flow", label="[none]"); d.edge("val", "try", "flow", label="[some]")
    d.edge("try", "call", "flow", label="[no] retry"); d.edge("try", "e422", "flow", label="[yes]"); f(d, "e422", "e2")
    f(d, "draft", "rev")
    d.edge("rev", "edit", "flow", label="[change]"); d.edge("edit", "rev", "flow")
    d.edge("rev", "appr", "flow", label="[ok]"); d.edge("rev", "del", "flow", label="[bad]")
    f(d, "appr", "e"); f(d, "del", "e")
    return swimlanes(d, lanes, place).save()


if __name__ == "__main__":
    for fn in AC:
        fn()
