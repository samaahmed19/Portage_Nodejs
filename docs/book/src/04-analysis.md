# Chapter Four | System Analysis and Design

## 4.1 Requirements and Analysis

### 4.1.1 Software Process Model

The project follows an incremental model. Phase 0 studied the team's earlier projects and fixed the working rules; each later increment delivers one complete feature (server, client, tests and documents) on its own branch in both repositories, and the team reviews it before the next increment starts. Feedback from one review becomes input to the analysis of the next increment. Increment 1 delivered accounts; increment 2 delivered the Portage assessment, the activities catalog and guest mode; increment 3 delivered the errors report and the weekly home plan; increment 4 the follow-up of the plan (marks at home, re-test, mastery); increment 5 the two-month cycle with its weekly sessions, the start locks and the dashboard; increment 6 brought features proven in the team's other systems (notifications, activity log, search, keyboard and drafts, section tips, the password bear). Reminders, push and Part 2 of the guide are next.

FIG: Figure_4.01_incremental_process_model | Incremental process model of the project

### 4.1.2 Functional Requirements

TABLE: Functional requirements
| ID | Requirement |
|---|---|
| FR-01 | The platform owner account is created at first start from configuration and is hidden from every center. |
| FR-02 | The platform owner creates a center together with its main admin and a hidden backup admin whose password is shown once. |
| FR-03 | The platform owner suspends or activates a center; nobody in a suspended center can sign in. |
| FR-04 | The platform owner lists every account (hidden ones included), disables or enables it, resets its password and moves it to another center. |
| FR-05 | A center admin adds and deletes specialists; a specialist with children can only be deleted after the children are moved to another specialist. |
| FR-06 | A center admin grants or removes admin rights of a specialist; the main admin cannot lose them or be deleted by other admins. |
| FR-07 | A specialist creates a child account with the child's name and age (years required, extra months optional) and a phone (optional); an English spelling of the name is optional. |
| FR-08 | The child's username is the first name in Latin letters plus three random letters, lower-case, unique on the platform and never changed; the password is the configured default. |
| FR-09 | After creating a child, the credentials are shown in a card that can be copied, captured, downloaded, sent and printed, and the assessment can start at once. |
| FR-10 | The guardian completes the child's profile step by step: guardian name and relation, birth date, gender, address, notes, any number of contacts and a photo. |
| FR-11 | When the profile is complete, the child account can sign in with a phone or e-mail in addition to the username; a contact used for sign-in by another account is saved but not enabled. |
| FR-12 | The child's specialist or a center admin resets the child's password to the default or a new value, and the child's devices are signed out. |
| FR-13 | Every user sees the devices signed in to the account and can sign one or all other devices out; staff can do the same for the accounts they manage. |
| FR-14 | Every user changes his or her password, language (Arabic or English) and theme (system, light or dark). |
| FR-15 | The activities catalog has six domains; each domain can be included in or excluded from the assessment; infant stimulation is excluded by default. |
| FR-16 | The platform owner imports activities from Excel, CSV or PDF; the system shows every row with its errors and warnings before anything is saved. |
| FR-17 | On saving an import the platform owner chooses "replace all" or "add and update"; replacing asks for confirmation with the number of activities. |
| FR-18 | The platform owner exports the catalog to Excel or CSV in the import layout and downloads an empty template. |
| FR-19 | The platform owner adds, edits and deletes one activity; inserting an existing number shifts the following activities down. |
| FR-20 | Center staff read the catalog with search that ignores Arabic letter variants. |
| FR-21 | Starting an assessment takes a copy of every activity of the included domains from month 0 up to the child's age, capped at 36 months (Part 1). |
| FR-22 | A child has at most one assessment in progress; starting a second one opens the running one. |
| FR-23 | The specialist answers "can do" or "cannot do" for the next activity of a domain in the order of the guide; earlier answers can be changed; only the last answer can be cleared. |
| FR-24 | A domain stops after ten "cannot do" in a row; the system tells the specialist and leaves the domain page; domains are independent. |
| FR-25 | The assessment can be finished only when every domain is stopped or completed; after finishing it is locked. |
| FR-26 | An assessment in progress can be cancelled; cancelled assessments are hidden from the child's history. |
| FR-27 | After finishing, the system lists the activities the child could not do, grouped by domain, ready to copy, capture, download, send or print. |
| FR-28 | The child's page lists the child's assessments, newest first. |
| FR-29 | A visitor explores the application as a guest in a showcase center with sample children; every change is refused. |
| FR-30 | Every sign-in, failed sign-in and account change is written to an audit log that cannot be edited. |
| FR-31 | When a domain stops or is completed, the specialist is offered the next open domain directly; after the last domain, the system offers to finish the assessment and opens the errors report. |
| FR-32 | The errors report has one section per assessed domain, selected from steps at the top, listing the activities the child could not do. |
| FR-33 | The specialist ticks activities in any domains (1 to 20) and sends them to the child's weekly plan, with optional notes for the family. |
| FR-34 | A weekly plan is made from a finished assessment, keeps a copy of each activity, and archives the child's previous active plan. |
| FR-35 | The child's page lists the weekly plans; the guardian sees the active plan on the child's home; a plan can be copied, captured, downloaded, sent and printed. |
| FR-36 | The specialist and the guardian see the same plan with the same activities and its progress (marked at home, mastered, to re-test). |
| FR-37 | The guardian marks each activity of the active plan as done or not done at home during the week, and can change or clear the mark; an older plan cannot be marked. |
| FR-38 | In the next session the specialist re-tests each activity as mastered or not yet; activities marked done at home are highlighted. |
| FR-39 | A mastered activity leaves the errors: it is shown with a check on the assessment and in the errors report and cannot be chosen for a new plan; the original answer of the session is kept. |
| FR-40 | The assessment covers children from 2 to 36 months; younger or older children cannot be assessed. |
| FR-41 | Finishing an assessment opens a two-month cycle of eight weekly sessions; the eighth session is the day the next assessment is due. |
| FR-42 | The next assessment opens one week before its due day; a center admin may start it earlier with a reason that is recorded. |
| FR-43 | Staff record each session as attended, missed or cancelled (not before its day), move it (optionally with the following sessions) and add notes that the guardian does not see. |
| FR-44 | The child's page shows the cycle (week n of 8, next assessment, attendance), the sessions and the progress across assessments; the guardian sees the week, the next session and the next assessment. |
| FR-45 | A sessions page shows one week at a time with filters (to record, scheduled, attended, missed). |
| FR-46 | A dashboard shows the numbers and lists of the day for a specialist's children, a center (with a specialist filter) or every center; each account orders and hides its cards. |
| FR-47 | The guardian is notified of a new plan, a confirmed mastery and a moved or cancelled session; the specialist of marks at home; a bell shows the unread count. |
| FR-48 | Center admins and the platform owner read the activity log with filters; staff read the history of a child they manage. |
| FR-49 | Staff search children by name, username or phone (Arabic spelling variants match), and admins search specialists. |
| FR-50 | Enter moves to the next field of a dialog and confirms it; Esc goes back; create forms keep an unsaved draft; each section shows a one-line tip that can be hidden. |

### 4.1.3 Non-Functional Requirements

TABLE: Non-functional requirements
| ID | Category | Requirement |
|---|---|---|
| NFR-01 | Security | Passwords are stored with bcrypt; five wrong passwords lock the account for ten minutes; every failed sign-in returns the same answer. |
| NFR-02 | Security | Tokens carry only the user id and session id; role and center are read from the database on every request; sessions can be revoked. |
| NFR-03 | Privacy | Data of another center, or of a child the caller may not see, answers 404 (never 403), so existence is not revealed. |
| NFR-04 | Integrity | Composite foreign keys keep every child, specialist and assessment inside one center; answers to one assessment are serialised with a row lock. |
| NFR-05 | Usability | Arabic is the default (right to left) and English is complete; every screen has loading, empty and error states. |
| NFR-06 | Portability | One client code base for Android, iOS, web and Windows; layouts checked at 360, 768, 1280 and 1920 pixels wide. |
| NFR-07 | Maintainability | Feature-first modules on both sides; numbered SQL migrations applied at start; one source for all interface texts. |
| NFR-08 | Reliability | The server waits for the database before migrating, refuses to start with an invalid configuration and returns stable error codes. |
| NFR-09 | Performance | Tenant indexes start with the center id; one domain table loads in one query; imports are limited to 10 MB and 5,000 rows. |
| NFR-10 | Licensing | The licensed activity file never enters the public repository; it is read from a git-ignored folder. |
| NFR-11 | Accessibility | Touch targets are at least 48 pixels; colours come from theme tokens with dark-mode contrast. |
| NFR-12 | Honesty of status | Every increment documents what was built, what was checked only for syntax, what was run and what was postponed. |
| NFR-13 | Consistency | A notification is written in the same transaction as its event, so it exists only if the event happened; repeated events are merged while unread. |
| NFR-14 | Integrity | Plan marks, re-tests and session changes take row locks; a mastery is undone only by the plan that set it. |

### 4.1.4 System Users

TABLE: Account kinds
| Account | Created by | Notes |
|---|---|---|
| Platform owner | Configuration, first start | Hidden; one per installation |
| Main admin | Platform owner, with the center | One per center; protected |
| Backup admin | Platform owner, with the center | Hidden from the center; emergency access; password shown once |
| Specialist | Center admin (or platform owner) | Can be granted admin rights |
| Child | Specialist (or admin, or platform owner) | Used by the guardian; default password until changed |
| Guest | System (showcase center) | Read-only; session of 24 hours |

TABLE: Permissions by role
| Action | Owner | Center admin | Specialist | Child | Guest |
|---|---|---|---|---|---|
| Manage centers | Yes | No | No | No | No |
| Manage specialists of a center | Yes | Yes | Only with admin rights | No | No |
| Create children | Yes | Yes | Yes | No | No |
| See and edit a child | Yes | Yes (own center) | Own children | Own profile | Sample data, read-only |
| Reset a child's password | Yes | Yes | Own children | No | No |
| Run assessments | Yes | Yes | Own children | No | Read-only |
| Make weekly plans | Yes | Yes | Own children | Reads own plans | Reads sample plans |
| Mark plan activities at home | No | No | No | Own active plan | No |
| Re-test plan activities (mastered / not yet) | Yes | Yes | Own children | No | No |
| Record and move sessions | Yes | Yes | Own children | Sees the next session | Reads sample sessions |
| Start an assessment before it is due | Yes | Yes, with a reason | No | No | No |
| Dashboard | All centers | Center | Own children | No | Sample center |
| Activity log | All centers | Center | Own children's history | No | No |
| Notifications | Own | Own | Own | Own | Own (read) |
| Manage the activities catalog | Yes | Read | Read | No | Read |
| Own profile, password, devices | Yes | Yes | Yes | Yes | No |

### 4.1.5 User Stories

The user stories follow the template "As a <role>, I want <goal> so that <benefit>", grouped by epic, and every story is linked to the functional requirements that implement it.

TABLE: User stories by epic
| ID | Story | FR |
|---|---|---|
| US-01 | As the platform owner, I want to create a center with its admins in one step so that the center can start working the same day. | FR-02 |
| US-02 | As the platform owner, I want a hidden backup admin for each center so that I can help a center that lost its admin. | FR-02, FR-04 |
| US-03 | As a center admin, I want to add specialists and give one of them admin rights so that work does not stop when I am away. | FR-05, FR-06 |
| US-04 | As a center admin, I want to move a specialist's children before deleting the specialist so that no child is left without a specialist. | FR-05 |
| US-05 | As a specialist, I want to create a child account with only the name and age so that I can start the assessment in the first session. | FR-07, FR-09 |
| US-06 | As a specialist, I want to print or send the credentials card so that the guardian can sign in at home. | FR-08, FR-09 |
| US-07 | As a guardian, I want to fill the child's profile step by step so that long forms are not overwhelming on a phone. | FR-10 |
| US-08 | As a guardian, I want to sign in with my phone number so that I do not need to remember the generated username. | FR-11 |
| US-09 | As a guardian, I want to sign out a lost phone so that nobody else can open the child's account. | FR-13 |
| US-10 | As a specialist, I want to reset a child's password so that a family that forgot it can sign in again. | FR-12 |
| US-11 | As the platform owner, I want to import the activities from the spreadsheet and see problems before saving so that the catalog is correct. | FR-16, FR-17 |
| US-12 | As the platform owner, I want to export the catalog so that the center can review it outside the application. | FR-18 |
| US-13 | As a specialist, I want the assessment to include only activities up to the child's age so that I do not scroll through irrelevant items. | FR-21 |
| US-14 | As a specialist, I want the system to stop a domain after ten failures in a row so that I do not count by hand. | FR-23, FR-24 |
| US-15 | As a specialist, I want to correct an earlier answer so that a mistake does not force a new assessment. | FR-23 |
| US-16 | As a specialist, I want to finish and lock the assessment so that the result cannot change by accident. | FR-25 |
| US-17 | As a specialist, I want the list of activities the child could not do so that I can plan the next sessions and the home plan. | FR-27 |
| US-18 | As a visitor, I want to explore the application without an account so that I can decide whether my center should use it. | FR-29 |
| US-19 | As the platform owner, I want every sign-in and change recorded so that I can investigate a complaint. | FR-30 |
| US-20 | As any user, I want the application in Arabic by default and in English on request. | FR-14 |
| US-21 | As a specialist, I want to go straight to the next domain when one stops so that the assessment flows without going back. | FR-31 |
| US-22 | As a specialist, I want to tick activities from the errors report of each domain and send them to the weekly plan so that the family knows what to practise. | FR-32, FR-33, FR-34 |
| US-23 | As a guardian, I want to see this week's plan on the child's home so that I practise the right activities. | FR-35 |
| US-24 | As a guardian, I want to tick what my child did at home this week so that the specialist knows before the session. | FR-36, FR-37 |
| US-25 | As a specialist, I want to confirm in the session which activities the child mastered so that they leave the errors and show a check on the assessment. | FR-38, FR-39 |
| US-26 | As a specialist, I want the eight weekly sessions created when I finish an assessment so that I do not schedule them by hand. | FR-41 |
| US-27 | As a center admin, I want the next assessment locked until it is due, with an exception I can explain, so that the cycle of the method is respected. | FR-40, FR-42 |
| US-28 | As a specialist, I want to record attendance and move a session with the following ones so that the cycle stays one session a week. | FR-43, FR-45 |
| US-29 | As a center admin, I want a dashboard of today's sessions, assessments due and children who need attention so that I can plan the day. | FR-46 |
| US-30 | As a guardian, I want to be told when a new plan arrives or a session moves so that I do not miss it. | FR-47 |
| US-31 | As a center admin, I want to read who did what and when so that I can answer a family's question. | FR-48 |
| US-32 | As a specialist, I want one search box for children so that I find a child by name or phone quickly. | FR-49 |

## 4.2 System Models

The models below are drawn from the code of the current version (branch `phase-2-assessment`). Use-case diagrams show what each role can do; class diagrams show the data and the main services; sequence, activity and state diagrams show behaviour; data flow diagrams show how information moves; the entity relationship diagrams and the data dictionary describe the database; and the last diagrams show the architecture and deployment.

### 4.2.1 Use-Case Diagrams

FIG: Figure_4.02_usecase_platform_owner | Use-case diagram: platform owner

FIG: Figure_4.03_usecase_center_admin | Use-case diagram: center admin

FIG: Figure_4.04_usecase_specialist | Use-case diagram: specialist

FIG: Figure_4.05_usecase_child_guest | Use-case diagram: guardian (child account) and guest

### 4.2.2 Class Diagrams (Structural Perspective)

The domain model mirrors the database tables. A user belongs to at most one center (the platform owner belongs to none). A child is a user with an extra profile row and exactly one specialist. An assessment belongs to one child and holds one row per domain and one row per activity copied at the start.

FIG: Figure_4.06_class_domain_model | Class diagram: domain model

FIG: Figure_4.07_class_server_services | Class diagram: main server services

FIG: Figure_4.08_class_client | Class diagram: client repositories, cubits and pages

### 4.2.3 Sequence Diagrams (Interaction Perspective)

FIG: Figure_4.09_sequence_sign_in | Sequence diagram: sign in

FIG: Figure_4.10_sequence_create_child | Sequence diagram: create a child account

FIG: Figure_4.11_sequence_answer_item | Sequence diagram: answer an assessment activity

FIG: Figure_4.12_sequence_import_catalog | Sequence diagram: import the activities catalog

FIG: Figure_4.13_sequence_guest | Sequence diagram: guest sign-in and the read-only rule

### 4.2.4 Activity Diagrams (Behavioral Perspective)

FIG: Figure_4.14_activity_domain_assessment | Activity diagram: assessing one domain

FIG: Figure_4.15_activity_child_account | Activity diagram: life of a child account

FIG: Figure_4.16_activity_import | Activity diagram: importing activities

### 4.2.5 State Diagrams

FIG: Figure_4.17_state_assessment | State diagram: assessment

FIG: Figure_4.18_state_domain | State diagram: one domain of an assessment

FIG: Figure_4.19_state_account | State diagram: account

### 4.2.6 Data Flow Diagrams

The context diagram treats the whole system as one process. Level 1 splits it into five processes and six data stores; level 2 opens process 5.0 (assessments).

FIG: Figure_4.20_dfd_level0 | Data flow diagram, level 0 (context)

FIG: Figure_4.21_dfd_level1 | Data flow diagram, level 1

FIG: Figure_4.22_dfd_level2_assessment | Data flow diagram, level 2 (process 5.0, assessments)

### 4.2.7 Entity Relationship Diagrams and Data Dictionary

FIG: Figure_4.23_erd_accounts | ERD: centers, users, children, contacts, sessions and audit

FIG: Figure_4.24_erd_assessment | ERD: activities catalog and assessments

TABLE: Data dictionary (main tables)
| Table | Key columns | Rules |
|---|---|---|
| centers | id, name, code (unique), status | code 2–30 lower-case letters, digits or dashes; status active or suspended |
| users | id, center_id, role, is_admin, is_main_admin, is_hidden, is_guest, username (unique), password_hash, uses_default_password, status, locale, theme, failed_logins, locked_until | one main admin per center; a child cannot be admin; a guest cannot be admin; username 3–40 lower-case characters |
| children | user_id, center_id, specialist_id, full_name, age_months_at_entry, birth_date, gender, guardian_name, guardian_relation, profile_completed_at | (center_id, user_id) and (center_id, specialist_id) are composite foreign keys to users |
| user_contacts | id, user_id, kind, value, normalized, is_primary, login_enabled | kinds: phone, e-mail, WhatsApp, Facebook, Instagram, Telegram, website, other |
| user_sessions | id, user_id, device_id, device_name, platform, expires_at, revoked_at, revoked_reason | at most five active sessions per account |
| audit_logs | id, center_id, actor_id, action, entity, entity_id, meta, ip | append-only: a trigger blocks update and delete |
| portage_domains | id, name_ar, name_en, sort_order, in_assessment | six rows seeded by the migration |
| portage_activities | id, domain_id, item_no, age_label, age_from_months, age_to_months, text_ar, text_en, notes, deleted_at | unique (domain_id, item_no) among non-deleted rows; ages 0–216 months |
| assessments | id, center_id, child_id, started_by, status, child_age_months, max_age_months, stop_after_fails | one in_progress assessment per child (partial unique index) |
| assessment_domains | assessment_id, domain_id, status, total_items, passed, failed, consecutive_fails, stopped_at_position | status pending, in_progress, stopped or completed |
| assessment_items | id, assessment_id, domain_id, position, activity_id, item_no, text_ar, result, answered_at | result pass, fail or empty; a frozen copy of the activity |
| weekly_plans | id, center_id, child_id, assessment_id, created_by, week_start, notes, status, archived_at | one active plan per child (partial unique index); composite foreign keys to the child and the assessment |
| weekly_plan_items | id, plan_id, assessment_item_id, domain_id, position, item_no, age_label, text_ar, home_status, home_marked_at, check_result, checked_at | a copy of a failed assessment item; unique per plan; home_status done or not_done; check_result mastered or not_yet |
| assessment_items (phase 4 columns) | mastered_at, mastered_by, mastered_plan_id | set when a re-test confirms mastery; only on an item whose result is fail |
| therapy_sessions | id, center_id, child_id, assessment_id, specialist_id, session_no, scheduled_at, duration_min, status, notes, marked_at | eight per cycle, unique (assessment_id, session_no); status scheduled, done, missed or cancelled; composite foreign keys to the child, the specialist and the assessment |
| notifications | id, center_id, user_id, kind, entity, entity_id, child_id, data, count, read_at | one unread row per (recipient, kind, thing): repeated events add to count; composite foreign key to the recipient |
| users (phase 5 column) | dashboard_layout | the account's card order and hidden cards |

### 4.2.8 System Design

FIG: Figure_4.25_architecture | System architecture

FIG: Figure_4.26_server_layers | Layers of the server

FIG: Figure_4.27_client_architecture | Client architecture (feature-first, Cubit and repositories)

FIG: Figure_4.28_deployment | Deployment: current developer setup and planned production

FIG: Figure_4.29_multi_center_isolation | Multi-center isolation of every request

### 4.2.9 Errors Report and Weekly Plan

When a domain stops, the specialist continues with the next domain; after the last one the assessment is finished and the errors report opens. The report shows one section per domain; the specialist ticks the activities for this week and sends them to the weekly plan, which the guardian then sees at home.

FIG: Figure_4.30_sequence_weekly_plan | Sequence diagram: from the errors report to the weekly plan

FIG: Figure_4.31_activity_errors_report | Activity diagram: assessment to errors report to weekly plan

### 4.2.10 Following the Weekly Plan

During the week the guardian marks each activity of the active plan as done or not done at home. In the next session the specialist re-tests the activities, starting with the ones marked done, and records mastered or not yet. A mastered activity leaves the errors and is shown with a check on the assessment; the original answer of the session is kept.

FIG: Figure_4.32_sequence_plan_follow_up | Sequence diagram: marking at home and confirming mastery

FIG: Figure_4.33_state_plan_activity | State diagram: one activity of a weekly plan

### 4.2.11 The Assessment Cycle and Weekly Sessions

The agreed scenario covers children from 2 months to 3 years. A child is assessed on entry and then every two months; between two assessments there is one session a week, so a cycle is eight weeks and eight sessions, and the eighth session is the day the next assessment is due. The server refuses an assessment outside the ages or before its window opens, except for a center admin who gives a reason.

FIG: Figure_4.34_activity_cycle | Activity diagram: the two-month cycle

FIG: Figure_4.35_state_session | State diagram: a weekly session

FIG: Figure_4.36_erd_cycle_notifications | ERD: sessions, notifications and the dashboard layout

### 4.2.12 Notifications and the Activity Log

A notification is written by the service that performs the event, inside the same transaction, and merged with an unread one about the same thing. The application checks the unread count every minute while it is open. The activity log reads the append-only audit table.

FIG: Figure_4.37_sequence_notifications | Sequence diagram: a notification from the event to the reader

## 4.3 Requirements Traceability

TABLE: Requirements and where they are implemented
| Requirement | Server | Client |
|---|---|---|
| FR-01 to FR-04 | platform module, seed service | platform feature |
| FR-05, FR-06 | staff module | staff feature |
| FR-07 to FR-12 | children, profile and accounts modules | children and profile features |
| FR-13, FR-14 | auth module (sessions), profile module | profile feature (devices, preferences) |
| FR-15 to FR-20 | catalog module, catalog rules, CSV and XLSX readers | catalog feature (list, dialog, import review) |
| FR-21 to FR-28 | assessments module, assessment rules | assessment feature (entry, overview, domain table, history) |
| FR-29 | showcase service, guest login, auth guard | guest button, guest banner, edit actions hidden |
| FR-30 | audit service, append-only trigger | not applicable |
| FR-31 to FR-35 | weekly-plans module, plan rules, assessments (errors) | domain page flow, errors report, weekly plan feature, child home |
| FR-36 to FR-39 | weekly-plans module (home, check), plan rules (progress, mastery change), assessments (mastered) | weekly plan follow-up, plan badges, errors report, domain page |
| FR-40 to FR-46 | cycles module, cycle rules, session schedule, assessments (start lock) | cycles feature (cycle card, sessions page, dashboard), assessment entry |
| FR-47 to FR-50 | notifications and activity-log modules | notifications, activity log and search features; keyboard scope, drafts, section tips |
