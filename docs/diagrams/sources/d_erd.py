"""ERD per domain, generated from schema.json (which schema_from_sql.py builds from the migrations)."""
import json
import os

from d_common import Diagram

HERE = os.path.dirname(os.path.abspath(__file__))
S = json.load(open(os.path.join(HERE, "schema.json")))
AUDIT_FK = ("created_by", "updated_by", "approved_by", "marked_by", "home_marked_by", "checked_by", "started_by",
            "requested_by", "acquired_by", "mastered_by")
SKIP = ("created_at", "updated_at", "deleted_at")
MAXROWS = 12

GROUPS = [
    ("ERD01_identity_centers", "ERD 1: centers, accounts and children", ["centers", "users", "children", "user_contacts", "user_sessions"], []),
    ("ERD02_catalog", "ERD 2: the Portage activities book", ["portage_domains", "portage_activities", "catalog_versions"], []),
    ("ERD03_assessment", "ERD 3: assessment and verified skills", ["assessments", "assessment_domains", "assessment_items", "skill_acquisitions"],
     ["users", "portage_domains", "portage_activities", "weekly_plans"]),
    ("ERD04_plans_cycle", "ERD 4: weekly plans and the cycle's sessions", ["weekly_plans", "weekly_plan_items", "therapy_sessions"],
     ["users", "assessments", "assessment_items", "portage_domains"]),
    ("ERD05_notifications_audit_team", "ERD 5: notifications, audit log and the team page", ["notifications", "audit_logs", "dev_team", "dev_team_photos"], ["users"]),
    ("ERD06_ai", "ERD 6: generative AI: guides and language games", ["activity_guides", "center_guides", "guide_jobs", "language_games", "language_game_attempts"],
     ["centers", "users", "portage_domains", "weekly_plans", "weekly_plan_items"]),
]


def rows(t):
    fkcols = {c for fk in t["fks"] for c in fk["cols"]}
    out, rest = [], []
    for c in t["cols"]:
        if c["name"] in SKIP:
            continue
        key = "PK" if c["pk"] and c["name"] in fkcols else "PK" if c["pk"] else "FK" if c["name"] in fkcols else ""
        if c["pk"] and c["name"] in fkcols:
            key = "PK,FK"
        txt = f"{key:<6}{c['name']} : {c['type']}" + ("  NULL" if c["null"] else "")
        st = "bu" if c["pk"] else ("b" if key == "FK" else "")
        (out if key else rest).append((txt.strip() if not key else txt, st))
    allr = out + [("      " + r[0], r[1]) if not r[0].startswith(" ") else r for r in rest]
    if len(allr) > MAXROWS:
        n = len(allr) - (MAXROWS - 1)
        allr = allr[: MAXROWS - 1] + [(f"      … {n} more columns", "i")]
    return allr


ACCENT = {"ERD01": "blue", "ERD02": "sage", "ERD03": "lilac", "ERD04": "sea", "ERD05": "sun", "ERD06": "coral"}


def draw(name, title, tables, stubs):
    d = Diagram(name, title, rankdir="TB", nodesep=0.55, ranksep=0.75, splines="spline")
    d.accent = ACCENT[name[:5]]
    for t in tables:
        d.node(t, t, "entity", lines=[rows(S[t])])
    for s in stubs:
        d.node(s, s, "entity", lines=[], fill="#EEF1F6", stroke="#94A3B8")
    shown = set(tables) | set(stubs)
    for t in tables:
        tab = S[t]
        for fk in tab["fks"]:
            if fk["table"] not in shown:
                continue
            cols = [c for c in fk["cols"] if c != "center_id"] or fk["cols"]
            if any(c in AUDIT_FK for c in cols):
                continue
            one_to_one = set(fk["cols"]) <= set(tab["pk"]) and len(tab["pk"]) == len(fk["cols"]) or (cols and set(cols) == set(tab["pk"]))
            d.edge(fk["table"], t, "er11" if one_to_one else "er", label=", ".join(cols))
    d.node("legend", "PK primary key · FK foreign key · NULL = optional\nGrey boxes are tables drawn in another ERD.\n*_by columns reference users (not drawn).\nEvery clinical table also carries center_id.", "note")
    return d.layout().save()


if __name__ == "__main__":
    for g in GROUPS:
        draw(*g)
