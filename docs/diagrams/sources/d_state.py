"""State machine diagrams. States are the CHECK lists in migrations/*.sql; transitions are the UPDATEs in the services."""
from d_common import Diagram

ST = []


def sm(fn):
    ST.append(fn)
    return fn


def new(name, title, rankdir="LR"):
    return Diagram(name, title, rankdir=rankdir, nodesep=0.55, ranksep=0.85, splines="spline")


def st(d, i, label, cluster=None):
    return d.node(i, label, "state", cluster=cluster, bold=True)


@sm
def assessment():
    d = new("ST01_assessment", "State 1: an assessment (assessments.status)")
    d.node("i", "", "initial"); d.node("f", "", "final")
    st(d, "ip", "in_progress"); st(d, "co", "completed"); st(d, "ca", "cancelled")
    d.edge("i", "ip", "flow", label="start() [no open assessment]")
    d.edge("ip", "ip", "flow", label="answer() / skipStage()")
    d.edge("ip", "co", "flow", label="finish() [every domain completed or stopped]\n/ create the cycle's 8 sessions")
    d.edge("ip", "ca", "flow", label="cancel()")
    d.edge("co", "f", "flow"); d.edge("ca", "f", "flow")
    d.node("n", "A closed assessment answers 409 ASSESSMENT_LOCKED\nto any further change.", "note")
    return d.layout().save()


@sm
def domain():
    d = new("ST02_assessment_domain", "State 2: one domain inside an assessment (evaluateDomain)")
    d.node("i", "", "initial")
    st(d, "pe", "pending"); st(d, "ip", "in_progress"); st(d, "sp", "stopped"); st(d, "co", "completed")
    d.edge("i", "pe", "flow")
    d.edge("pe", "ip", "flow", label="first answer")
    d.edge("ip", "sp", "flow", label="[N fails in a row]\n(stop_after_fails, default 10)")
    d.edge("ip", "co", "flow", label="[every item answered]")
    d.edge("pe", "co", "flow", label="skipStage() / no items")
    d.edge("sp", "ip", "flow", label="undo the last answer")
    d.edge("co", "ip", "flow", label="undo")
    return d.layout().save()


@sm
def plan():
    d = new("ST03_weekly_plan_item", "State 3: a weekly plan and its items (home mark and re-test)", rankdir="LR")
    d.cluster("p", "weekly_plans.status", "frame"); d.cluster("h", "item.home_status (family)", "frame"); d.cluster("c", "item.check_result (specialist)", "frame")
    d.node("pi", "", "initial", cluster="p"); st(d, "pa", "active", "p"); st(d, "par", "archived", "p")
    d.edge("pi", "pa", "flow", label="create()"); d.edge("pa", "par", "flow", label="a newer plan\nis created")
    d.node("hi", "", "initial", cluster="h"); st(d, "hn", "not marked", "h"); st(d, "hd", "done", "h"); st(d, "hx", "not_done", "h")
    d.edge("hi", "hn", "flow"); d.edge("hn", "hd", "flow", label="markHome"); d.edge("hn", "hx", "flow", label="markHome")
    d.edge("hd", "hx", "flow", label="change"); d.edge("hd", "hn", "flow", label="clear (null)")
    d.node("ci", "", "initial", cluster="c"); st(d, "cn", "not checked", "c"); st(d, "cm", "mastered", "c"); st(d, "cy", "not_yet", "c")
    d.edge("ci", "cn", "flow"); d.edge("cn", "cm", "flow", label="check / acquire skill"); d.edge("cn", "cy", "flow", label="check")
    d.edge("cm", "cn", "flow", label="clear / remove skill"); d.edge("cy", "cm", "flow", label="re-test")
    d.node("n", "Only an active plan accepts marks:\nan archived one answers 409 PLAN_ARCHIVED.", "note")
    return d.layout().save()


@sm
def session():
    d = new("ST04_therapy_session", "State 4: a therapy session in the cycle (therapy_sessions.status)")
    d.node("i", "", "initial")
    st(d, "sc", "scheduled"); st(d, "do", "done"); st(d, "mi", "missed"); st(d, "ca", "cancelled")
    d.edge("i", "sc", "flow", label="finish() or generate()\n8 sessions")
    d.edge("sc", "sc", "flow", label="move date / notify 'session_moved'")
    d.edge("sc", "do", "flow", label="[on its day or after]")
    d.edge("sc", "mi", "flow", label="[on its day or after]")
    d.edge("sc", "ca", "flow", label="/ notify 'session_cancelled'")
    d.edge("do", "sc", "flow", label="reset"); d.edge("mi", "sc", "flow", label="reset")
    d.node("n", "Marking done or missed more than 12 hours\nahead answers 409 SESSION_IN_FUTURE.", "note")
    return d.layout().save()


@sm
def game():
    d = new("ST05_language_game", "State 5: a language game (language_games.status)")
    d.node("i", "", "initial"); d.node("f", "", "final")
    st(d, "dr", "draft"); st(d, "ap", "approved"); st(d, "ar", "archived")
    d.edge("i", "dr", "flow", label="generate() [AI answer passed validateGame]")
    d.edge("dr", "dr", "flow", label="update() edits")
    d.edge("dr", "ap", "flow", label="approve() / notify 'game_ready'")
    d.edge("ap", "dr", "flow", label="update() (edited again)")
    d.edge("ap", "ar", "flow", label="another game approved\nfor the same item")
    d.edge("dr", "ar", "flow", label="delete"); d.edge("ap", "ar", "flow", label="delete")
    d.edge("ar", "f", "flow")
    d.node("n", "The child sees and plays only approved games.", "note")
    return d.layout().save()


@sm
def guide_job():
    d = new("ST06_guide_job_and_guide", "State 6: a guide run (guide_jobs) and a guide (activity_guides)")
    d.cluster("j", "guide_jobs.status", "frame"); d.cluster("g", "activity_guides.status", "frame")
    d.node("ji", "", "initial", cluster="j"); st(d, "ru", "running", "j"); st(d, "dn", "done", "j"); st(d, "fa", "failed", "j"); st(d, "so", "stopped", "j")
    d.edge("ji", "ru", "flow", label="startJob()"); d.edge("ru", "dn", "flow", label="[queue empty]")
    d.edge("ru", "fa", "flow", label="[nothing written, errors]"); d.edge("ru", "so", "flow", label="stopJob()")
    d.node("gi", "", "initial", cluster="g"); st(d, "cu", "current", "g"); st(d, "rp", "replaced", "g")
    d.edge("gi", "cu", "flow", label="written by the run"); d.edge("cu", "rp", "flow", label="regenerate()")
    d.node("n", "A center sees a guide only after its admin\nor specialist approves it (center_guides).", "note")
    return d.layout().save()


@sm
def account():
    d = new("ST07_account_and_center", "State 7: an account (users.status) and a center (centers.status)")
    d.cluster("u", "users.status", "frame"); d.cluster("c", "centers.status", "frame")
    d.node("ui", "", "initial", cluster="u"); st(d, "ua", "active", "u"); st(d, "ul", "locked (until locked_until)", "u"); st(d, "ud", "disabled", "u")
    d.edge("ui", "ua", "flow", label="createUser()")
    d.edge("ua", "ul", "flow", label="[failed logins reach the limit]"); d.edge("ul", "ua", "flow", label="[time passes]")
    d.edge("ua", "ud", "flow", label="setStatus(disabled) / staff removed\n/ revokeAll sessions"); d.edge("ud", "ua", "flow", label="setStatus(active)")
    d.node("ci", "", "initial", cluster="c"); st(d, "ca", "active", "c"); st(d, "cs", "suspended", "c")
    d.edge("ci", "ca", "flow", label="createCenter()"); d.edge("ca", "cs", "flow", label="updateCenter(suspended)\n/ members can't sign in"); d.edge("cs", "ca", "flow", label="updateCenter(active)")
    d.node("n", "'locked' is not a column value: it is active\nwith locked_until in the future.\nA suspended center answers 403 CENTER_SUSPENDED.", "note")
    return d.layout().save()


if __name__ == "__main__":
    for f in ST:
        f()
