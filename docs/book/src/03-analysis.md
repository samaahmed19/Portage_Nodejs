# Chapter Three | Requirements Analysis and System Design

This chapter starts from the evidence: a survey of mothers of children with Down syndrome. It then sets out the requirements that follow from the survey, the Portage method and the supervisors' brief, and presents the system models and the design decisions.

## 3.1 Survey and Survey Analysis

### 3.1.1 Survey Introduction

Before designing the application, the team wanted to know how families already use technology to teach their children at home, how useful they find it, and what they would want from a dedicated application. The survey was planned to answer five questions [33]:

- How do mothers of children with Down syndrome currently use phones, applications and digital content for learning and training?
- How do they rate the benefit of technology for their child across developmental domains?
- How strongly do they want assessment, planning, tracking and reporting features in a dedicated application?
- Do perceived benefit and desired features differ by the child's age, sex, level of independence or amount of use?
- What practical challenges do mothers face, and how easily do they find Arabic content?

These questions follow directly from the problem stated in Section 1.4: the gap between what is practised at home and what the specialist assesses and plans.

### 3.1.2 Target Respondents

The survey targeted mothers of children with Down syndrome who read Arabic. It was an anonymous, cross-sectional online questionnaire written in Arabic with Google Forms, open for 14 days (6 to 19 October 2026). Participation was voluntary and no incentive was offered. Of 871 submissions, 12 mothers declined consent and were excluded, which left 859 responses for analysis. The form opened with an information and consent statement, and no names or contact details were collected. The study received ethical approval from the Research Ethics Committee of the Faculty of Information Systems and Computer Science, October 6 University (reference No. 6) [32].

### 3.1.3 Survey Structure

TABLE: Parts of the questionnaire
| Part | Content | Response type |
|---|---|---|
| A | Informed consent | Yes or no |
| B | Child's age and sex | Category or free text |
| C | Child's independence in daily activities and the therapy or education sessions received | Four levels; several choices |
| D | Use of phones and digital content for learning, daily learning time, tools used, formats the child responds to, helpful applications or channels | Five levels; several choices; free text |
| E | Eight statements on the benefit of technology (independence, simplified curricula, communication, speech, new academic skills, safe use of free time, thinking and attention, digital skills) | Scale from 1 (strongly disagree) to 5 (strongly agree) |
| F | Six statements on desired application features (initial assessment, individual plan, view of level and progress, graded home activities, mastered versus weak skills, reports shareable with the specialist) | Same 1 to 5 scale |
| G | Difficulty finding Arabic content, areas where support is most wanted, practical challenges, and two open questions | Levels; several choices; free text |

Parts E and F were shown only to mothers who used, or had tried, digital tools for learning (602 mothers). The analysis used frequencies, percentages, means and standard deviations; Cronbach's alpha for the two scales; Mann-Whitney U, Kruskal-Wallis and chi-square tests for comparisons; Spearman's rho for correlations; and an exploratory keyword-based reading of the open answers [33].

### 3.1.4 Survey Results and Analysis

**Sample.** Of the 859 children, 57.9% were boys and 42.1% girls. Most were of preschool or primary age: 26.8% were 3 to 5 years old, 30.3% were 6 to 8 and 24.0% were 9 to 12. About three quarters needed at least some help with daily activities. Nearly all received at least one therapy or education service; speech and language therapy was the most common (60.3%), and 13.5% received none of the four listed types.

**Use of technology.** Two thirds of mothers (573 of 859, 66.7%) used digital tools for learning regularly or sometimes; 22.7% did not use them, 7.2% had no experience and 3.4% had tried and stopped. Use was lowest for children under three (44.7%) and was associated with the child's age and independence, but not with sex.

TABLE: How mothers use technology for learning
| Item | Result |
|---|---|
| Use (N = 859) | Sometimes 50.1%; regularly 16.6%; tried and stopped 3.4%; do not use 22.7%; no experience 7.2% |
| Daily learning time (n = 602) | Under 30 minutes 49.2%; 30 to 60 minutes 28.1%; 1 to 2 hours 11.6%; over 2 hours 4.3%; other 6.8% |
| Most used tools (n = 602) | Educational YouTube videos 54.5%; educational videos and songs 42.4%; educational applications for children 41.0% |
| The child responds best to | Video 73.4%; interactive games 48.0%; imitation and role play 47.8%; sound and music 44.5% |

Of 379 mothers who named a helpful application, channel or site, the most cited was the Arabic application Kalimati (71 mentions, 18.7%), followed by Arabic YouTube channels and parent groups. Only three mothers mentioned an AI chatbot.

**Perceived benefit.** The eight benefit statements formed a consistent scale (alpha = .93, n = 602). The average was below the middle of the scale (M = 2.79, SD = 0.91): 57.3% of mothers scored below 3 and only 11.8% scored 4 or higher. Mothers saw most benefit in learning letters, numbers, colours and shapes (M = 3.01) and least in digital skills (2.63), thinking and attention (2.66) and independence (2.67). Benefit was higher for regular users (3.26) than for occasional users (2.65), for older children, for more independent children and for longer daily use. These are associations, not causes.

**Desired features.** Demand for the six features was very high and consistent (alpha = .97, M = 4.43, SD = 0.95). Between 85% and 88% of mothers agreed with each feature, and 77.2% agreed with all six. Demand did not differ by the child's age, independence, daily use or sex. On average, desired features were rated 1.6 points higher than the benefit of current tools; because the feature statements were positive and hypothetical, this difference should be read as a sign of unmet need rather than an exact measure of it [32].

FIG: Figure_3.01_survey_features | Desired application features (agree or strongly agree, n = 602)

**Priorities and challenges.** The areas where mothers most wanted support were language, communication and speech (77.8%), cognitive skills such as memory and attention (71.7%) and academic skills (65.3%), followed by daily living and independence (57.4%). The most common challenge was not knowing how to train the child at home (60.4%).

FIG: Figure_3.02_survey_challenges | Challenges faced by mothers (n = 854, several answers allowed)

**Arabic content.** Of 836 mothers who answered, 40.4% had great difficulty finding suitable Arabic applications or content and 31.1% had occasional difficulty. Among the 744 who had searched, 80.4% reported difficulty.

**Open answers.** About 500 mothers answered each of the two open questions. Other challenges they named included the lack of qualified specialists, centers or schools (about 17%), speech and language difficulties (14%), lack of time and fatigue (13%) and the child's short attention or refusal (13%). What they asked for most was individualized programmes based on an assessment of the child (about 20%) and guidance, follow-up and reports from specialists (17%). These proportions come from a keyword-based reading and are approximate.

### 3.1.5 Key Findings

- Technology is already part of home training for most families, but in a thin form: short sessions, general videos and a handful of Arabic sources.
- Mothers judge the benefit of current tools as modest, especially for independence, attention and digital skills, which need structured, goal-directed practice.
- Demand for a structured tool is nearly universal and does not depend on the child's characteristics.
- The most wanted features (reports shared with the specialist, a map of mastered and weak skills, graded home activities) match the most common challenges (not knowing how to train at home, choosing suitable activities, identifying the skills to develop).
- Finding suitable Arabic content is a major barrier.

The survey has limits that affect how far these findings can be generalised. The sample is a self-selected online sample, so mothers without internet access or with low digital skills are likely under-represented. All data are reported by mothers; the diagnosis and the child's functioning were not verified, and country, education and income were not collected. The benefit and feature statements were positively worded and not validated beforehand, and they were answered only by mothers who had used or tried technology [33].

### 3.1.6 Implications for the Project

TABLE: From survey findings to requirements
| Survey finding | Implication for Trisomy | Requirements |
|---|---|---|
| Mothers want an initial assessment across developmental domains (84.9%) | The specialist runs the Portage assessment, domain by domain, and the family sees the result through the plan | FR-21 to FR-28 |
| Mothers want an individual plan from the assessment (85.7%) and graded home activities (87.5%) | The errors report becomes a weekly plan of a few activities chosen for the child | FR-32 to FR-35 |
| Mothers want to see mastered and weak skills (87.7%) and track progress (87.4%) | Home marks, re-tests in the session and verified skills carried into the next assessment | FR-36 to FR-39, FR-52 |
| Reports shareable with the specialist are the most wanted feature (87.0%) | Home and center share one plan, so the specialist sees the family's marks directly; a downloadable periodic report is not built yet | FR-36, FR-37, FR-44 |
| 60.4% do not know how to train the child at home | Notes on each plan activity and an approved how-to guide for each activity | FR-33, FR-55 |
| Language and communication are the first priority (77.8%); children respond best to video and interactive games | Language games for children aged 3 to 6, approved by the specialist | FR-54 |
| 80.4% of those who searched found suitable Arabic content hard to find | Arabic is the default language; games and guides are written in simple Arabic | FR-14, FR-54, FR-55 |
| Cost and lack of time are common challenges | One shared platform for many centers, short weekly plans and a daily limit on AI use; reminders are not built yet (Section 1.6) | FR-56 |

The survey therefore leads directly into the requirements below: the assessment, the plan and the follow-up between home and center are the core of the system, and AI is used where it helps the family understand and practise, not to replace the specialist.

## 3.2 Requirements and Analysis

### 3.2.1 Software Process Model

The project follows an incremental model. Phase 0 studied the team's earlier projects and fixed the working rules; each later increment delivers one complete feature (server, client, tests and documents) on its own branch in both repositories, and the team reviews it before the next increment starts. Feedback from one review becomes input to the analysis of the next increment. Increment 1 delivered accounts; increment 2 delivered the Portage assessment, the activities catalog and guest mode; increment 3 delivered the errors report and the weekly home plan; increment 4 the follow-up of the plan (marks at home, re-test, mastery); increment 5 the two-month cycle with its weekly sessions, the start locks and the dashboard; increment 6 brought features proven in the team's other systems (notifications, activity log, search, keyboard and drafts, section tips, the password bear). Reminders, push and Part 2 of the guide are next.

FIG: Figure_4.01_incremental_process_model | Incremental process model of the project

### 3.2.2 Functional Requirements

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
| FR-51 | The platform owner keeps versions of the activities book: the default book is version 1, every import is a new version and any version can be restored. The owner does not open children's clinical data. |
| FR-52 | A mastery confirmed by the specialist is stored as a verified skill; a reassessment carries the last passes and shows each item's previous result. |
| FR-53 | The platform owner edits the development team page (names, roles, photos). |
| FR-54 | For a plan item of a child aged 3 to 6, a specialist can ask the AI for a language game of one of six types; it stays a draft until the specialist reviews, edits and approves it, then the child can play it and each play is recorded. |
| FR-55 | The platform can generate a how-to guide for every activity in the background (with progress and a stop button); a center approves and may edit its own copy, and families see only the approved copy. |
| FR-56 | AI use is limited per day (games per center, guides for the platform) and is switched off when no provider is configured. |

### 3.2.3 Non-Functional Requirements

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

### 3.2.4 System Users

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

### 3.2.5 User Stories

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

## 3.3 System Models

The requirements above are the basis of the models below. The models were redrawn for this version (phases 1 to 9b, measured on 16 December 2026) straight from the code. Every name in them (tables, columns, classes, methods, routes, error codes) was checked against the source by a script (`docs/diagrams/sources/verify.py`: 62 diagrams, 584 names, none missing; the nine SOLID and pattern fragments are in Section 4.7), and the ERDs are generated from the migrations rather than drawn by hand. Each diagram also exists as an editable draw.io file in `docs/diagrams/drawio`.

### 3.3.1 Use-Case Diagrams

Diagram 0 gives the overview. A signed-in user is the parent actor: the platform owner, the specialist and the child account inherit from it, the center admin inherits from the specialist (an admin can do everything a specialist does), and the guest is a read-only specialist in the showcase center. The other diagrams take one role each, with «include» for steps that always happen and «extend» for optional ones.

FIG: Figure_4.02_UC00_overview | Use-case diagram 0: overview of actors and goals
FIG: Figure_4.03_UC01_platform_owner | Use-case diagram 1: platform owner
FIG: Figure_4.04_UC02_center_admin | Use-case diagram 2: center admin
FIG: Figure_4.05_UC03_specialist_children_assessment | Use-case diagram 3: specialist, children and assessment
FIG: Figure_4.06_UC04_specialist_plans_sessions_ai | Use-case diagram 4: specialist, plans, sessions and AI review
FIG: Figure_4.07_UC05_child_family | Use-case diagram 5: child and family

### 3.3.2 Class Diagrams (Structural Perspective)

The domain classes mirror the tables: every attribute shown is read from the migrations, so the diagram cannot drift from the database. Composition (filled diamond) is used where the part cannot live without the whole (an assessment's domains and items, a plan's items), association where both sides live on their own. The last diagram is a dependency matrix read from each service's constructor.

FIG: Figure_4.08_CL01_identity_centers | Class diagram 1: centers, accounts and children
FIG: Figure_4.09_CL02_catalog | Class diagram 2: the Portage activities book
FIG: Figure_4.10_CL03_assessment | Class diagram 3: assessment of a child
FIG: Figure_4.11_CL04_plans_sessions | Class diagram 4: weekly plans, follow-up and the cycle
FIG: Figure_4.12_CL05_notifications_audit_team | Class diagram 5: notifications, audit log and the team page
FIG: Figure_4.13_CL06_ai | Class diagram 6: generative AI (guides and language games)
FIG: Figure_4.14_CL07_service_dependencies | Class diagram 7: service dependencies (from the constructors)

### 3.3.3 Sequence Diagrams (Interaction Perspective)

Each sequence goes through the real layers: the Flutter screen, its repository or cubit, the API route, the service and PostgreSQL. Messages are numbered; «alt» frames show the error answers, «opt» an optional step and «loop» a repetition.

FIG: Figure_4.15_SQ01_sign_in | Sequence diagram 1: signing in and an expired session
FIG: Figure_4.16_SQ02_create_child | Sequence diagram 2: a specialist adds a child
FIG: Figure_4.17_SQ03_answer_item | Sequence diagram 3: answering an item and the stop rule
FIG: Figure_4.18_SQ06_import_book | Sequence diagram 4: importing the activities book

### 3.3.4 Activity Diagrams (Behavioral Perspective)

FIG: Figure_4.19_AC01_domain_assessment | Activity diagram 1: assessing one domain
FIG: Figure_4.20_AC04_account_creation | Activity diagram 2: who creates which account
FIG: Figure_4.21_AC05_import_book | Activity diagram 3: importing the activities book

### 3.3.5 State Diagrams

The states are the values allowed by the database CHECK constraints; the transitions are the updates the services make.

FIG: Figure_4.22_ST01_assessment | State diagram 1: an assessment
FIG: Figure_4.23_ST02_assessment_domain | State diagram 2: one domain inside an assessment
FIG: Figure_4.24_ST07_account_and_center | State diagram 3: an account and a center

### 3.3.6 Data Flow Diagrams

The context diagram treats the whole system as one process. Level 1 splits it into six processes and six data stores; level 2 opens process 4 (plan and follow up).

FIG: Figure_4.25_DFD0_context | Data flow diagram, level 0 (context)
FIG: Figure_4.26_DFD1_level1 | Data flow diagram, level 1
FIG: Figure_4.27_DFD2_plan_follow_up | Data flow diagram, level 2 (process 4)

### 3.3.7 Entity Relationship Diagrams and Data Dictionary

The six ERDs are generated by `schema_from_sql.py`, which reads the ten migrations; its result was compared with a database migrated from the same files (277 columns and 53 foreign keys, no difference). Grey boxes are tables drawn in another ERD.

FIG: Figure_4.28_ERD01_identity_centers | ERD 1: centers, accounts and children
FIG: Figure_4.29_ERD02_catalog | ERD 2: the activities book
FIG: Figure_4.30_ERD03_assessment | ERD 3: assessment and verified skills
FIG: Figure_4.31_ERD04_plans_cycle | ERD 4: weekly plans and sessions
FIG: Figure_4.32_ERD05_notifications_audit_team | ERD 5: notifications, audit log and the team page
FIG: Figure_4.33_ERD06_ai | ERD 6: generative AI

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
| dev_team, dev_team_photos | id, members (jsonb), version; member_id, photo_path | the editable team page; only the platform owner writes |
| catalog_versions | id, kind, label, rows, activity_count, is_default | version 1 is the default book; every import is kept and can be restored |
| skill_acquisitions | assessment_item_id, center_id, child_id, domain_id, item_no, plan_id, acquired_by, acquired_at | one row per skill the specialist verified; removed if the re-test is cleared |
| language_games, language_game_attempts | id, child_id, plan_id, plan_item_id, game_type, content, status, source_model, prompt_version; total, correct, duration_sec | status draft, approved or archived; one approved game per plan item; attempts are not mastery |
| activity_guides, center_guides, guide_jobs | guide_key, item_no, content, status (current, replaced), source_model; a center's approved copy; status running, done, stopped or failed | families see only a center's approved copy |

### 3.3.8 System Design

FIG: Figure_4.34_AR01_context | System context
FIG: Figure_4.35_AR02_backend_layers | Layers of the server
FIG: Figure_4.36_AR03_flutter_layers | Client architecture
FIG: Figure_4.37_AR04_deployment | Deployment on the Oracle Cloud server
FIG: Figure_4.38_AR05_tenant_isolation | Multi-center isolation of every request
FIG: Figure_4.39_PT03_request_pipeline | Design pattern: the request pipeline
FIG: Figure_4.40_PT02_repository_either | Design pattern: Repository and Either on the client

### 3.3.9 Errors Report and Weekly Plan

When a domain stops, the specialist continues with the next domain; after the last one the assessment is finished and the errors report opens. Since phase 8 the report shows each item's previous result, ticks the open items in advance and carries an editable explanation per item (taken from the approved how-to guide when one exists). The chosen items become the child's weekly plan; the previous plan is archived in the same transaction.

FIG: Figure_4.41_SQ04_weekly_plan | Sequence diagram 5: from the errors report to the weekly plan
FIG: Figure_4.42_AC03_errors_to_plan | Activity diagram 4: from the errors report to a weekly plan

### 3.3.10 Following the Weekly Plan

During the week the guardian marks each activity as done or not done at home. In the next session the specialist re-tests the activities and records mastered or not yet; since phase 8 a mastery is stored as a verified skill (`skill_acquisitions`) and the guardian is told.

FIG: Figure_4.43_SQ05_home_and_recheck | Sequence diagram 6: marking at home and re-testing
FIG: Figure_4.44_ST03_weekly_plan_item | State diagram 4: a weekly plan and its items

### 3.3.11 The Assessment Cycle and Weekly Sessions

A child is assessed on entry and then every eight weeks; between two assessments there is one session a week. Finishing an assessment creates the eight sessions in the same transaction.

FIG: Figure_4.45_AC02_full_cycle | Activity diagram 5: the full two-month cycle
FIG: Figure_4.46_ST04_therapy_session | State diagram 5: a weekly session

### 3.3.12 Notifications and the Activity Log

A notification is written by the service that performs the event, inside the same transaction, and merged with an unread one about the same thing. The application checks the unread count every minute while it is open.

FIG: Figure_4.47_SQ09_notifications | Sequence diagram 7: a notification from the event to the reader

### 3.3.13 Generative AI: Language Games and How-to Guides

Phase 9 added two uses of a large language model (Claude Sonnet 5.5 through the Anthropic Messages API), both on the server only and both behind a person: a language game stays a draft until the child's specialist approves it, and a how-to guide reaches families only after a center approves its copy. The provider is chosen by configuration (`AI_PROVIDER`); when it is not set the features are hidden. Daily limits protect the cost, every answer is checked against a JSON schema and by a validator before it is saved, and nothing that identifies a child is sent.

FIG: Figure_4.48_AR06_ai_architecture | Generative AI with limits and a person in the loop
FIG: Figure_4.49_PT01_ai_provider_strategy | Design pattern: one gateway for AI
FIG: Figure_4.50_SQ07_generate_game | Sequence diagram 8: generating and approving a language game
FIG: Figure_4.51_SQ08_guide_job | Sequence diagram 9: the background run that writes guides
FIG: Figure_4.52_AC06_ai_review | Activity diagram 6: AI content is a draft until a person approves it
FIG: Figure_4.53_ST05_language_game | State diagram 6: a language game
FIG: Figure_4.54_ST06_guide_job_and_guide | State diagram 7: a guide run and a guide

## 3.4 Requirements Traceability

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
| FR-51 to FR-53 | catalog versions, weekly-plans (skill acquisitions), platform overview, dev-team module | book versions sheet, errors report, child home, owner overview, team page |
| FR-54 to FR-56 | language-games and activity-guides modules, AiProvider | games feature (review, player), guides feature (job panel, guide view) |

## 3.5 Design Decisions

The design decisions below explain why the system is built the way the models show.

### 3.5.1 Multi-Center Design

A platform that serves several clinics from one installation is a multi-tenant system. Three classic designs exist: a separate database per tenant, a separate schema per tenant, or one shared schema where every row carries a tenant identifier. Trisomy uses the shared-schema design because the expected number of centers is small, a single database is cheaper to host and back up, and PostgreSQL can enforce isolation with composite foreign keys: a child row refers to its specialist by the pair (center, specialist), so the database itself rejects a link to another center's specialist. The application adds a second barrier by answering "not found" for any record outside the caller's center, which avoids revealing that the record exists.

### 3.5.2 Concepts and Technologies Used

**Flutter and Cubit.** Flutter compiles one Dart code base to native mobile applications, the web and desktop [6]. The bloc library's Cubit gives each screen a small, testable state object [7]. Trisomy combines Cubit with a repository layer and `Either<Failure, T>` results so that every screen handles loading, data and error states the same way.

**NestJS.** NestJS is a TypeScript framework for Node.js that organises an API into modules, controllers and injectable services, with guards for authentication and pipes for validation [2]. The project brief asked for a Node.js server; NestJS was chosen over a plain Express application because its modules, guards and validation pipes give the same structure the team used in its earlier .NET projects, with static types from TypeScript.

**PostgreSQL.** PostgreSQL provides transactions, row-level locks (`SELECT … FOR UPDATE`), partial unique indexes and check constraints [3]. Trisomy relies on all four: a partial unique index allows only one open assessment per child, and a row lock serialises answers to the same assessment.

**JSON Web Tokens with server sessions.** A JWT is a signed token defined by RFC 7519 [5]. Trisomy keeps the token small (the user id and a session id only) and stores sessions in the database, so a device can be signed out remotely and the user's role and center are always read from the database, never trusted from the token.

**Security guidance.** The OWASP Application Security Verification Standard [8] was used as a checklist for authentication, session management, access control and error handling.

### 3.5.3 Scalability and Performance

The workload of a rehabilitation platform is modest: a center has tens of specialists and hundreds of children, and an assessment has at most a few hundred activities. The design therefore favours correctness and simplicity over caching. All tenant indexes start with the center identifier so that each center's queries stay small, the assessment table of one domain is loaded in a single query, and file imports are limited to 10 MB and 5,000 rows. The stateless API can run as several instances behind a load balancer because sessions live in PostgreSQL, not in memory.
