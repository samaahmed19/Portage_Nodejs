"""Class diagrams.

Domain classes: every attribute is read from schema.json (built from the migrations) and the script fails if a
named column does not exist, so a renamed column breaks the build instead of drifting silently.
Service classes: constructor dependencies and public methods as found in src/*/*.service.ts.
"""
import json
import os
import re

from d_common import Diagram

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(HERE, "../../../src"))
S = json.load(open(os.path.join(HERE, "schema.json")))


def camel(s):
    return re.sub(r"_([a-z])", lambda m: m.group(1).upper(), s)


TS = {"uuid": "Id", "text": "string", "integer": "int", "boolean": "bool", "timestamptz": "DateTime", "date": "Date",
      "jsonb": "Json", "smallint": "int", "numeric": "number", "bigint": "int", "bigserial": "int", "bytea": "Bytes"}


def attrs(table, cols):
    have = {c["name"]: c for c in S[table]["cols"]}
    out = []
    for c in cols:
        assert c in have, f"{table}.{c} not in the migrations"
        t = TS.get(have[c]["type"], have[c]["type"])
        out.append((f"{'#' if have[c]['pk'] else '-'} {camel(c)}: {t}{'?' if have[c]['null'] else ''}", "u" if have[c]["pk"] else ""))
    return out


def ops(cls_file, names):
    src = open(os.path.join(SRC, cls_file)).read()
    for n in names:
        assert re.search(rf"\n  (async )?{n}\(", src), f"{cls_file}: {n}() not found"
    return [f"+ {n}()" for n in names]


def enum(d, nid, name, values):
    d.node(nid, name, "class", stereo="enumeration", lines=[[v for v in values]], fill="#FFFFFF")


def mult(d, a, b, kind, ta, hb, label=""):
    d.edge(a, b, kind, label=label, tail=ta, head=hb)


# ------------------------------------------------------------------------------------------------- 1 identity
def c1():
    d = Diagram("CL01_identity_centers", "Class 1: centers, accounts and children", rankdir="TB", nodesep=0.6, ranksep=0.8)
    d.accent = "blue"
    d.node("Center", "Center", "class", lines=[attrs("centers", ["id", "name", "code", "status", "phone"]), []])
    d.node("User", "User", "class", stereo="abstract", lines=[attrs("users", ["id", "role", "username", "display_name", "status", "locale", "failed_logins", "locked_until"]), []])
    d.node("Staff", "StaffMember", "class", lines=[attrs("users", ["is_admin", "is_main_admin", "is_guest"]), []])
    d.node("Owner", "PlatformOwner", "class", lines=[[("centerId = null", "i")], []])
    d.node("Child", "ChildProfile", "class", lines=[attrs("children", ["user_id", "full_name", "birth_date", "age_months_at_entry", "gender", "guardian_name"]), []])
    d.node("Contact", "UserContact", "class", lines=[attrs("user_contacts", ["kind", "value", "is_primary"]), []])
    d.node("Session", "UserSession", "class", lines=[attrs("user_sessions", ["id", "device_name", "platform", "expires_at", "revoked_at"]), []])
    enum(d, "Role", "Role", ["platform_owner", "center_admin", "specialist", "child"])
    d.edge("Staff", "User", "gen"); d.edge("Owner", "User", "gen")
    mult(d, "Center", "User", "comp", "1", "0..*", "employs")
    mult(d, "User", "Child", "comp", "1", "0..1", "child account")
    mult(d, "Staff", "Child", "assoc", "1 specialist", "0..*", "follows")
    mult(d, "User", "Contact", "comp", "1", "0..*")
    mult(d, "User", "Session", "comp", "1", "0..*")
    d.edge("User", "Role", "dep", label="role")
    d.node("n", "One specialist follows a child;\nthe child's account is a User with role = child.", "note")
    return d.layout().save()


def cols_of(t):
    return [c["name"] for c in S[t]["cols"]]


# ------------------------------------------------------------------------------------------------- 2 catalog
def c2():
    d = Diagram("CL02_catalog", "Class 2: the Portage activities book", rankdir="LR", nodesep=0.6, ranksep=0.9)
    d.accent = "sage"
    d.node("Domain", "PortageDomain", "class", lines=[attrs("portage_domains", ["id", "name_ar", "name_en", "sort_order"]), []])
    d.node("Act", "PortageActivity", "class", lines=[attrs("portage_activities", ["id", "item_no", "age_from_months", "age_to_months", "text_ar"]), []])
    d.node("Ver", "CatalogVersion", "class", lines=[attrs("catalog_versions", ["id", "label", "activity_count", "created_at"]), []])
    d.node("Svc", "CatalogService", "class", stereo="service", lines=[[], ops("catalog/catalog.service.ts", ["preview", "commit", "restore", "versions", "updateDomain"])])
    d.node("Rules", "catalog-rules", "class", stereo="utility", lines=[[], ["+ parse rows (xlsx / csv)", "+ validate age ranges"]])
    mult(d, "Domain", "Act", "comp", "1", "1..*", "contains")
    d.edge("Svc", "Ver", "dep", label="snapshots"); d.edge("Svc", "Act", "dep", label="replaces"); d.edge("Svc", "Rules", "dep")
    return d.layout().save()


# ------------------------------------------------------------------------------------------------- 3 assessment
def c3():
    d = Diagram("CL03_assessment", "Class 3: assessment of a child", rankdir="TB", nodesep=0.6, ranksep=0.8)
    d.accent = "lilac"
    d.node("A", "Assessment", "class", lines=[attrs("assessments", ["id", "status", "child_age_months", "max_age_months", "stop_after_fails", "early_reason"]),
                                              ops("assessments/assessments.service.ts", ["start", "answer", "skipStage", "finish", "cancel"])])
    d.node("AD", "AssessmentDomain", "class", lines=[attrs("assessment_domains", ["status", "passed", "failed", "consecutive_fails", "stopped_at_position"]), []])
    d.node("AI", "AssessmentItem", "class", lines=[attrs("assessment_items", ["id", "position", "item_no", "age_from_months", "result"]), []])
    d.node("SA", "SkillAcquisition", "class", lines=[attrs("skill_acquisitions", ["item_no", "acquired_at"]), []])
    d.node("Child", "ChildProfile", "class", lines=[], fill="#EEF1F6")
    d.node("Dom", "PortageDomain", "class", lines=[], fill="#EEF1F6")
    enum(d, "St", "AssessmentStatus", ["in_progress", "completed", "cancelled"])
    enum(d, "DSt", "DomainStatus", ["pending", "in_progress", "stopped", "completed"])
    mult(d, "Child", "A", "assoc", "1", "0..*")
    mult(d, "A", "AD", "comp", "1", "1..*")
    mult(d, "A", "AI", "comp", "1", "0..*")
    mult(d, "AD", "Dom", "assoc", "0..*", "1")
    mult(d, "AI", "SA", "assoc", "1", "0..1", "verified")
    d.edge("A", "St", "dep"); d.edge("AD", "DSt", "dep")
    return d.layout().save()


# ------------------------------------------------------------------------------------------------- 4 plans
def c4():
    d = Diagram("CL04_plans_sessions", "Class 4: weekly plans, follow-up and the cycle", rankdir="TB", nodesep=0.6, ranksep=0.8)
    d.accent = "sea"
    d.node("P", "WeeklyPlan", "class", lines=[attrs("weekly_plans", ["id", "status", "week_start", "notes"]),
                                              ops("weekly-plans/weekly-plans.service.ts", ["create", "markHome", "check"])])
    d.node("I", "WeeklyPlanItem", "class", lines=[attrs("weekly_plan_items", ["id", "item_no", "home_status", "check_result", "checked_at"]), []])
    d.node("TS", "TherapySession", "class", lines=[attrs("therapy_sessions", ["id", "session_no", "scheduled_at", "duration_min", "status"]),
                                                  ops("cycles/cycles.service.ts", ["generate", "updateSession"])])
    d.node("A", "Assessment", "class", lines=[], fill="#EEF1F6")
    d.node("AI", "AssessmentItem", "class", lines=[], fill="#EEF1F6")
    enum(d, "PS", "PlanStatus", ["active", "archived"])
    enum(d, "SS", "SessionStatus", ["scheduled", "done", "missed", "cancelled"])
    mult(d, "A", "P", "assoc", "1", "0..*", "based on")
    mult(d, "P", "I", "comp", "1", "1..*")
    mult(d, "I", "AI", "assoc", "0..*", "1", "targets failed item")
    mult(d, "A", "TS", "comp", "1", "8", "cycle")
    d.edge("P", "PS", "dep"); d.edge("TS", "SS", "dep")
    return d.layout().save()


# ------------------------------------------------------------------------------------------------- 5 notifications, audit, team
def c5():
    d = Diagram("CL05_notifications_audit_team", "Class 5: notifications, audit log and the team page", rankdir="LR", nodesep=0.5, ranksep=0.9)
    d.accent = "sun"
    d.node("U", "User", "class", lines=[], fill="#EEF1F6")
    d.node("N", "Notification", "class", lines=[attrs("notifications", ["id", "kind", "entity", "count", "read_at"]),
                                               ops("notifications/notifications.service.ts", ["notify", "mine", "markRead"])])
    d.node("L", "AuditLog", "class", lines=[attrs("audit_logs", ["id", "action", "entity", "entity_id", "created_at"]), ops("audit/audit.service.ts", ["log"])])
    d.node("T", "DevTeamMember", "class", lines=[attrs("dev_team", ["id", "members", "version"]), ops("dev-team/dev-team.service.ts", ["save", "setPhoto", "removePhoto"])])
    d.node("Ph", "DevTeamPhoto", "class", lines=[attrs("dev_team_photos", ["member_id", "photo_path", "version"]), []])
    enum(d, "K", "NotificationKind", ["plan_created", "home_marked", "item_mastered", "session_moved", "session_cancelled", "game_ready"])
    mult(d, "U", "N", "comp", "1", "0..*", "receives")
    mult(d, "U", "L", "assoc", "0..1 actor", "0..*")
    mult(d, "T", "Ph", "comp", "1", "0..1")
    d.edge("N", "K", "dep")
    return d.layout().save()


# ------------------------------------------------------------------------------------------------- 6 AI
def c6():
    d = Diagram("CL06_ai", "Class 6: generative AI: activity guides and language games", rankdir="TB", nodesep=0.55, ranksep=0.8)
    d.accent = "coral"
    d.node("Prov", "AiProvider", "class", lines=[[("- backend: AiBackend", "")], ["+ isConfigured: bool", "+ json(req): JsonResult"]])
    d.node("G", "ActivityGuide", "class", lines=[attrs("activity_guides", ["id", "guide_key", "item_no", "status", "source_model", "prompt_version"]), []])
    d.node("CG", "CenterGuide", "class", lines=[attrs("center_guides", ["guide_key", "edited", "approved_at"]), []])
    d.node("J", "GuideJob", "class", lines=[attrs("guide_jobs", ["id", "status", "total", "done", "failed"]), []])
    d.node("LG", "LanguageGame", "class", lines=[attrs("language_games", ["id", "game_type", "status", "item_no"]), []])
    d.node("At", "GameAttempt", "class", lines=[attrs("language_game_attempts", ["total", "correct", "duration_sec"]), []])
    d.node("I", "WeeklyPlanItem", "class", lines=[], fill="#EEF1F6")
    d.node("GS", "ActivityGuidesService", "class", stereo="service", lines=[[], ops("activity-guides/activity-guides.service.ts", ["startJob", "stopJob", "approve", "withdraw", "regenerate"])])
    d.node("LS", "LanguageGamesService", "class", stereo="service", lines=[[], ops("language-games/language-games.service.ts", ["generate", "update", "approve", "archive", "attempt"])])
    mult(d, "G", "CG", "assoc", "1", "0..*", "approved copy per center")
    d.edge("J", "G", "dep", label="writes")
    mult(d, "I", "LG", "assoc", "1", "0..*")
    mult(d, "LG", "At", "comp", "1", "0..*")
    d.edge("GS", "Prov", "dep", label="uses"); d.edge("LS", "Prov", "dep", label="uses")
    d.edge("GS", "J", "dep"); d.edge("LS", "LG", "dep")
    return d.layout().save()


# ------------------------------------------------------------------------------------------------- 7 service layer
def ctor_deps(f):
    src = open(os.path.join(SRC, f)).read()
    m = re.search(r"constructor\((.*?)\)\s*\{", src, re.S)
    return re.findall(r"(?:private|readonly)\s+(?:readonly\s+)?\w+:\s*(\w+)", m.group(1)) if m else []


def c7():
    d = Diagram("CL07_service_layer", "Class 7: clinical services and what each one depends on", rankdir="LR", nodesep=0.3, ranksep=2.2, splines="spline")
    files = {"AssessmentsService": "assessments/assessments.service.ts", "WeeklyPlansService": "weekly-plans/weekly-plans.service.ts",
             "CyclesService": "cycles/cycles.service.ts", "LanguageGamesService": "language-games/language-games.service.ts",
             "ActivityGuidesService": "activity-guides/activity-guides.service.ts", "ChildrenService": "children/children.service.ts"}
    shared = ["ProfileService", "NotificationsService", "AuditService", "AccountsService", "AiProvider", "DbService"]
    d.cluster("top", "Feature services", "package"); d.cluster("low", "Shared services", "package")
    for s in files:
        d.node(s, s, "class", cluster="top", stereo="service", lines=[])
    for s in shared:
        d.node(s, s, "class", cluster="low", lines=[])
    for s, f in files.items():
        for dep in ctor_deps(f):
            if dep in shared and dep != "DbService":
                d.edge(s, dep, "dep")
            if dep == "AssessmentsService":
                d.edge(s, dep, "dep")
    d.edge("ProfileService", "AccountsService", "dep")
    d.node("n", "Every service also receives DbService\n(not drawn, to keep the picture readable).", "note")
    return d.layout().save()


if __name__ == "__main__":
    for f in (c1, c2, c3, c4, c5, c6):
        f()
