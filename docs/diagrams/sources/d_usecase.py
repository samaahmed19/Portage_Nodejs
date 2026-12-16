"""Use case diagrams, one per role (routes and @Roles in src/*/*.controller.ts)."""
from d_common import Diagram, NOTE_FILL

SYS = "Trisomy"


def uc(d, i, text):
    return d.node(i, text, "usecase", cluster="sys")


def overview():
    d = Diagram("UC00_overview", "Use case 0: overview of actors and their goals", rankdir="LR", nodesep=0.28, ranksep=0.9, splines="spline")
    d.cluster("sys", SYS)
    for a, t in [("user", "Signed-in user"), ("owner", "Platform owner"), ("spec", "Specialist"), ("admin", "Center admin"),
                 ("guest", "Guest"), ("child", "Child and family")]:
        d.node(a, t, "actor")
    d.edge("owner", "user", "gen", constraint=False); d.edge("spec", "user", "gen", constraint=False); d.edge("child", "user", "gen", constraint=False)
    d.edge("admin", "spec", "gen", constraint=False); d.edge("guest", "spec", "gen", constraint=False)
    d.rank_same("user", "owner", "spec", "admin", "guest", "child")
    for i, t in [("signin", "Sign in and manage\nown profile"), ("notif", "Receive notifications"),
                 ("centers", "Manage centers\nand accounts"), ("book", "Manage the\nactivities book"),
                 ("staff", "Manage the\ncenter's staff"), ("children", "Manage children"), ("assess", "Assess a child"),
                 ("plan", "Plan and follow up\nweekly activities"), ("sessions", "Run the cycle\nand sessions"),
                 ("ai", "Review AI guides\nand games"), ("home", "Practise and mark\nat home"), ("play", "Play language games")]:
        uc(d, i, t)
    for a, us in [("user", ["signin", "notif"]), ("owner", ["centers", "book"]), ("admin", ["staff"]),
                  ("spec", ["children", "assess", "plan", "sessions", "ai"]), ("child", ["home", "play"])]:
        for u in us:
            d.edge(a, u)
    d.node("n1", "The owner never opens a child's\nassessments, plans or sessions.\nA guest reads the showcase center only.", "note")
    d.edge("n1", "owner", "anchor", color="#B45309", constraint=False)
    return d.layout().save()


def owner():
    d = Diagram("UC01_platform_owner", "Use case 1: platform owner", rankdir="LR", nodesep=0.3, ranksep=0.8, splines="spline")
    d.cluster("sys", SYS)
    d.node("owner", "Platform owner", "actor")
    items = [("ov", "View platform overview"), ("cen", "Create, suspend or\nactivate a center"), ("bk", "Reset a center's\nbackup admin"),
             ("acc", "Disable or enable\nan account"), ("rp", "Reset an account's\npassword"), ("addsp", "Add a specialist\nto an active center"),
             ("imp", "Import a new\nbook version"), ("prev", "Preview the\nimport file"), ("rest", "Restore a book version"),
             ("gen", "Start AI guide\ngeneration"), ("stop", "Stop the guide job"), ("team", "Edit the development\nteam page"),
             ("photo", "Upload a member photo"), ("log", "View the activity log")]
    for i, t in items:
        uc(d, i, t)
    for i, _ in items:
        if i not in ("prev", "photo", "stop"):
            d.edge("owner", i)
    d.edge("imp", "prev", "include", "«include»")
    d.edge("stop", "gen", "extend", "«extend»")
    d.edge("photo", "team", "extend", "«extend»")
    d.node("n1", "Owner log shows only center, account,\nbook and sign-in actions (OWNER_ACTIONS).", "note")
    d.edge("n1", "log", "anchor", color="#B45309", constraint=False)
    return d.layout().save()


def admin():
    d = Diagram("UC02_center_admin", "Use case 2: center admin (also does everything a specialist does)", rankdir="LR", nodesep=0.3, ranksep=0.8, splines="spline")
    d.cluster("sys", SYS)
    d.node("admin", "Center admin", "actor")
    d.node("spec", "Specialist", "actor")
    d.edge("admin", "spec", "gen", constraint=False)
    d.rank_same("admin", "spec")
    items = [("add", "Add a specialist"), ("del", "Delete a specialist"), ("grant", "Grant or revoke\nadmin rights"),
             ("rps", "Reset a staff password"), ("rev", "Sign a staff member\nout of all devices"), ("reas", "Reassign a child's\nspecialist"),
             ("start", "Start an assessment"), ("early", "Start early\nwith a reason"), ("dash", "View the center\ndashboard"), ("log", "View the center\nactivity log")]
    for i, t in items:
        uc(d, i, t)
    for i in ("add", "del", "grant", "rps", "rev", "reas", "early", "dash", "log"):
        d.edge("admin", i)
    d.edge("spec", "start")
    d.edge("early", "start", "extend", "«extend»\n[not due yet]")
    d.node("n1", "The main admin cannot be deleted\n(MAIN_ADMIN_PROTECTED); a specialist\nwith children cannot be deleted.", "note")
    d.edge("n1", "del", "anchor", color="#B45309", constraint=False)
    return d.layout().save()


def spec_assess():
    d = Diagram("UC03_specialist_children_assessment", "Use case 3: specialist, children and assessment", rankdir="LR", nodesep=0.28, ranksep=0.75, splines="spline")
    d.cluster("sys", SYS)
    d.node("spec", "Specialist", "actor")
    items = [("create", "Create a child account"), ("cred", "Generate username\nand password"), ("prof", "Edit the child's profile,\ncontacts and photo"),
             ("rpc", "Reset the child's password"), ("start", "Start an assessment"), ("ans", "Answer items\nin book order"), ("stop", "Stop a domain after\nten 'cannot do'"),
             ("skip", "Skip an age stage"), ("fin", "Finish the assessment"), ("sess", "Create the cycle's\n8 sessions"), ("prog", "View progress by domain")]
    for i, t in items:
        uc(d, i, t)
    for i in ("create", "prof", "rpc", "start", "ans", "fin", "prog"):
        d.edge("spec", i)
    d.edge("create", "cred", "include", "«include»")
    d.edge("ans", "stop", "include", "«include»")
    d.edge("skip", "ans", "extend", "«extend»")
    d.edge("fin", "sess", "include", "«include»")
    d.node("n1", "One open assessment per child.\nA new assessment is due 8 weeks\nafter the last (ASSESSMENT_NOT_DUE).", "note")
    d.edge("n1", "start", "anchor", color="#B45309", constraint=False)
    return d.layout().save()


def spec_plan():
    d = Diagram("UC04_specialist_plans_sessions_ai", "Use case 4: specialist, weekly plans, sessions and AI review", rankdir="LR", nodesep=0.28, ranksep=0.75, splines="spline")
    d.cluster("sys", SYS)
    d.node("spec", "Specialist", "actor")
    items = [("err", "View the errors report"), ("plan", "Send a weekly plan"), ("expl", "Write an explanation\nper activity"), ("notify", "Notify the family"),
             ("check", "Verify a plan activity"), ("mast", "Record a mastered skill"), ("ses", "Mark or move a session"), ("dash", "View the dashboard"),
             ("guide", "Review a how-to guide"), ("gedit", "Edit before approving"), ("game", "Generate a language game"), ("gappr", "Approve or remove a game")]
    for i, t in items:
        uc(d, i, t)
    for i in ("err", "plan", "check", "ses", "dash", "guide", "game", "gappr"):
        d.edge("spec", i)
    d.edge("plan", "expl", "include", "«include»")
    d.edge("plan", "notify", "include", "«include»")
    d.edge("mast", "check", "extend", "«extend»\n[mastered]")
    d.edge("gedit", "guide", "extend", "«extend»")
    d.node("n1", "Families see a guide or a game only\nafter the specialist approves it.", "note")
    d.edge("n1", "gappr", "anchor", color="#B45309", constraint=False)
    return d.layout().save()


def child():
    d = Diagram("UC05_child_family", "Use case 5: child account (used by the family)", rankdir="LR", nodesep=0.3, ranksep=0.8, splines="spline")
    d.cluster("sys", SYS)
    d.node("child", "Child and family", "actor")
    items = [("sign", "Sign in with the\nchild's username"), ("plan", "See this week's plan"), ("guide", "Read the approved\nhow-to guide"),
             ("mark", "Mark an activity\ndone or not done"), ("play", "Play a language game"), ("att", "Record the attempt"),
             ("cycle", "See the cycle and\nnext session"), ("prof", "Edit the child's profile,\ncontacts and photo"), ("pwd", "Change the password"), ("notif", "Read notifications")]
    for i, t in items:
        uc(d, i, t)
    for i in ("sign", "plan", "mark", "play", "cycle", "prof", "pwd", "notif"):
        d.edge("child", i)
    d.edge("guide", "plan", "extend", "«extend»\n[guide approved]")
    d.edge("play", "att", "include", "«include»")
    d.node("n1", "Home marks are not mastery:\nonly the specialist confirms a skill.", "note")
    d.edge("n1", "mark", "anchor", color="#B45309", constraint=False)
    return d.layout().save()


if __name__ == "__main__":
    for f in (overview, owner, admin, spec_assess, spec_plan, child):
        f()
