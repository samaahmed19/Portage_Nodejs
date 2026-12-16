# Chapter Six | Testing and Evaluation

## 6.1 Test Strategy

Testing has three levels. Unit tests check the pure rules (assessment rule, age parsing, CSV and XLSX handling, usernames, phones, identifiers) with Node's built-in test runner. End-to-end tests start the real application with the same `configureApp` function against a dedicated test database whose name must end in `_test`, and call the HTTP API as each role would. Manual tests run the full system (database, API and the Flutter web build) on a developer machine.

Each test case below states its status honestly: **Run** means it was executed and passed; **Written** means the test exists in the repository but has not been executed yet (it needs the project's packages installed and a PostgreSQL test database); **Manual** means it was checked by hand on the running system; **Planned** means it is described here but not yet automated or performed.

## 6.2 Test Cases

TABLE: Test cases: assessment rule and catalog parsing (unit)
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-01 | Ten failures in a row after some passes | Domain stops at the tenth failure; total failures may exceed ten | FR-24 | Run |
| T-02 | Activity 40 passes, then 41 to 50 fail | Domain stops at activity 50 | FR-24 | Run |
| T-03 | Every activity answered without ten failures in a row; empty domain | Domain completed | FR-24, FR-25 | Run |
| T-04 | Answer out of order; change an earlier answer; clear the last answer; clear an older answer | Out of order refused; change allowed; undo of the last allowed; older clear refused | FR-23 | Run |
| T-05 | Age filter for Part 1 | Only activities that start before 36 months and not after the child's age | FR-21 | Run |
| T-06 | CSV with quotes, escaped quotes, CRLF, byte-order mark and semicolons | Parsed into the right cells | FR-16 | Run |
| T-07 | Domain names in Arabic and English with letter variants | Matched to the six domain ids | FR-16 | Run |
| T-08 | Age stages written in words | Converted to month ranges | FR-16 | Run |
| T-09 | Age written once per stage; repeated numbers | Age inherited; duplicate reported | FR-16 | Run |
| T-10 | PDF lines to a table | Best-effort table | FR-16 | Run |
| T-11 | The real 570-row activity file | No header errors; expected counts per domain | FR-16 | Run |
| T-12 | Write an XLSX file and read it back (Arabic, numbers, empty cells, special characters) | Same values | FR-18 | Run |
| T-13 | CRC-32 of a known value | Matches the reference value | FR-18 | Run |

TABLE: Test cases: accounts and identifiers (unit)
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-14 | Common Arabic first names | Usual Latin spelling | FR-08 | Run |
| T-15 | Generated username | First name + three random letters, lower-case, valid | FR-08 | Run |
| T-16 | English spelling typed by the specialist | Used instead of the transliteration | FR-08 | Run |
| T-17 | Name with nothing usable | Falls back to a safe default | FR-08 | Run |
| T-18 | Random suffix | Only readable letters | FR-08 | Run |
| T-19 | Generated passwords | Mix of lower-case, upper-case and digits | FR-02 | Run |
| T-20 | Egyptian phone written in different forms | One normalised form | FR-11 | Run |
| T-21 | Sign-in identifier | Classified as username, phone or e-mail | FR-11 | Run |
| T-22 | Contacts of each kind | Normalised by kind | FR-10 | Run |
| T-23 | UUID version 7 | Valid and time-ordered | NFR-07 | Run |

TABLE: Test cases: weekly plan selection (unit)
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-46 | Two activities from one domain and one from another | Accepted, ordered by domain then position | FR-33 | Run |
| T-47 | Duplicate and upper-case ids | Counted once | FR-33 | Run |
| T-48 | Empty selection | Refused | FR-33 | Run |
| T-49 | An activity the child did not fail | Refused, with its id | FR-33 | Run |
| T-50 | More than 20 activities | Refused | FR-33 | Run |
| T-51 | Activities from three domains | Accepted (the week is flexible) | FR-33 | Run |

TABLE: Test cases: plan follow-up and cycle rules (unit)
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-54 | Plan progress over done, not done, unmarked, mastered and not-yet items | Counts of each and one activity to re-test | FR-36, FR-38 | Run |
| T-55 | Home status and re-test values, including invalid ones | Only done / not done / null and mastered / not yet / null accepted | FR-37, FR-38 | Run |
| T-56 | Mastery change for set, clear and corrections across plans | Set once; cleared only by the plan that set it | FR-39 | Run |
| T-57 | Eight weekly sessions from the first one; due day of the next assessment | The eighth session falls on the due day (8 weeks) | FR-41 | Run |
| T-58 | Cycle state on several days | Week number, days left, running, due in the last week, overdue after | FR-41, FR-44 | Run |
| T-59 | Start check by age (1, 2, 36 and 37 months) | Too young, allowed, allowed, too old | FR-40 | Run |
| T-60 | Start check in the cycle, with and without an admin override | Refused before the window; allowed in the last week and after; early start only for an admin | FR-42 | Run |
| T-61 | Attendance rate, session status values and dashboard layout cleaning | Rate or none; only the four statuses; unknown cards dropped, missing ones appended | FR-43, FR-46 | Run |

TABLE: Test cases: SOLID round 1 (unit, test/unit/solid.test.ts)
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-68 | Game schemas, 31 validation cases and fake games compared with outputs recorded from the code before the refactor | Identical | FR-54 | Run |
| T-69 | Each game kind checks its own rule; a "colours" kind is added inside the test | Its schema and checks work; gameSchema and validateGame unchanged | FR-54 | Run |
| T-70 | CSV and XLSX readers, reader order, unknown bytes; a TSV reader added inside the test | Right reader picked; none for unknown bytes; the TSV reader works without changing readTable | FR-15 | Run |
| T-71 | Claude backend with a stub fetch: request, answer, busy, refused, cut off, not JSON, no answer; a new provider added in the registry | Same request and same status, code and message as before; the new provider is used | FR-54, FR-56 | Run |
| T-72 | Session marked done or missed 11 and 13 hours before its time, with the time passed in | Refused only beyond 12 hours, only for done or missed | FR-43 | Run |

TABLE: Test cases: API end-to-end
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-24 | Health route without a token | 200 | NFR-08 | Written |
| T-25 | Protected route without a token | 401 with a stable code | NFR-02 | Written |
| T-26 | Unknown user and wrong password | Same error | NFR-01 | Written |
| T-27 | Center admin lists staff | Hidden backup admin not listed | FR-02 | Written |
| T-28 | Admin adds a specialist, grants and revokes admin | Rights change | FR-05, FR-06 | Written |
| T-29 | Specialist creates a child | Username = name + 3 letters, default password, next step = assessment | FR-07, FR-08 | Written |
| T-30 | Specialist opens another specialist's child | 404 | NFR-03 | Written |
| T-31 | Another center opens this center's data | 404 | NFR-03 | Written |
| T-32 | Delete a specialist who has children | Refused until the children are moved | FR-05 | Written |
| T-33 | Change or delete the main admin | Refused | FR-06 | Written |
| T-34 | Revoke a session | That device is signed out | FR-13 | Written |
| T-35 | Start an assessment with an empty catalog | `CATALOG_EMPTY` | FR-21 | Written |
| T-36 | Staff tries to import activities | Refused; staff can read | FR-16, FR-20 | Written |
| T-37 | 14-month-old child; ten failures in a row in motor | Only first-year motor activities; domain stops | FR-21, FR-24 | Written |
| T-38 | Guest reads and tries to change | Reads allowed, changes refused | FR-29 | Written |
| T-52 | Plan from the errors report; child reads it; child cannot create; a second plan archives the first | 201, readable by the child, 403, active then archived | FR-33 to FR-35 | Written |
| T-62 | Guardian marks at home; staff cannot mark; specialist confirms mastery; the activity leaves the errors; a mastered activity cannot be planned again; marking an archived plan | 200 with progress, 403, mastered count up, 400 PLAN_ITEMS_INVALID, 409 PLAN_ARCHIVED | FR-36 to FR-39 | Written |
| T-63 | Finish opens 8 sessions; early start refused for a specialist; a future session cannot be marked; moving with the following sessions; the child does not see notes; dashboard and layout | 8 sessions, 409 ASSESSMENT_NOT_DUE, 409 SESSION_IN_FUTURE, all moved by one day, notes null, counts and saved order | FR-40 to FR-46 | Written |
| T-64 | The guardian is notified of the plan, the specialist of marks at home; reading clears the count; only admins read the center log; staff read a child's history | Notifications present and merged, unread 0 after reading, 403 for a specialist, 200 for the admin, history has the finished assessment | FR-47, FR-48 | Written |

TABLE: Test cases: system (manual)
| ID | Scenario | Expected result | Requirement | Status |
|---|---|---|---|---|
| T-39 | Build the server and start it on a clean machine with Docker PostgreSQL | Migrations applied, "listening on :5000" | NFR-08 | Manual (passed) |
| T-40 | `GET /api/health` on the running server | `{"status":"ok","db":"ok"}` | NFR-08 | Manual (passed) |
| T-41 | Start with a database that refuses the password | Clear error naming the target without the password | NFR-08 | Manual (found a port clash; fixed) |
| T-42 | Open the web client | Sign-in screen in Arabic with the animated bear | NFR-05 | Manual (passed) |
| T-43 | Sign in, create a child, assess one domain to the stop | Stop dialog, back to the domains | FR-07, FR-24 | Planned |
| T-44 | Import the activity file from the application | Review screen, save, counts | FR-16 | Planned |
| T-45 | Layout at 360, 768, 1280 and 1920 pixels, light and dark | No overflow, readable contrast | NFR-06, NFR-11 | Planned |
| T-53 | Assess until every domain stops, finish, tick activities in the report, send, open the plan as the guardian | Next-domain prompts, report opens, plan on the child's home | FR-31 to FR-35 | Planned |
| T-65 | Guardian marks the week; specialist re-tests; the assessment shows the check; a session is moved and the guardian receives the notification | Same plan on both accounts; check on the assessment; bell count on the child account | FR-36 to FR-47 | Planned |
| T-66 | Dashboard and Sessions pages at 360, 768, 1280 and 1920 pixels; arrange the dashboard and sign in on another device | No overflow; the same card order on both devices | FR-45, FR-46, NFR-06 | Planned |
| T-67 | Migrations 0004 to 0006 on PostgreSQL 16 and the new SQL prepared against the schema; two home marks merge into one notification | Applied; prepared; one row with count 2, a new row after reading | NFR-07, NFR-13 | Manual |

## 6.3 Results

The 69 unit tests run and pass (16 December 2026), 15 of them added with the SOLID round of section 5.7. All ten migrations were applied in order to PostgreSQL 16 in the development environment, and the schema that results was compared, column by column and key by key, with the one the diagrams are generated from (277 columns, 53 foreign keys, no difference). Every one of the 62 diagrams in this book was checked against the code by a script (584 names: tables, columns, classes, methods, routes and error codes; none missing). The server was built, migrated and started on a team member's Ubuntu machine, and the system was deployed in phase 8 on the Oracle Cloud server, where it answers at `https://portage.80-225-67-203.sslip.io`. The AI features were exercised with the `fake` provider; the real Claude API has not been called yet. The end-to-end specifications are written but were not run in this environment (the packages could not be installed), and the Flutter analyser and tests were not run here (no Flutter SDK); both are run on the team's machines.

## 6.4 Known Limitations

- End-to-end tests and the Flutter analyser and tests were not run in the documentation environment; their results will be added in the next revision of this book.
- The AI features have been tried only with the fake provider; the quality of real generated games and guides must be reviewed with specialists before a pilot.
- The language games target ages 3 to 6, while the assessment covers Part 1 of the guide (up to 36 months); extending the limit (`PORTAGE_MAX_MONTHS`) is a decision for the supervisors.
- The full user journeys (T-43 to T-45, T-53, T-65 and T-66) have not been performed on a device yet, and the client code of increments 4 to 6 has not been analysed by the Flutter tools yet.
- Notifications arrive while the application is open (checked every minute); there is no push service and no session reminder yet.
- Days (today, weeks of the dashboard) are counted in UTC on the server; Egypt is two hours ahead.
- PDF import needs an extra package; file picking outside the web needs another package; both await approval.
- The default child password is the same for every child until the guardian changes it; the application warns until it is changed.
- Phones and e-mails are not verified by a code, and there is no self-service password recovery.

# Chapter Seven | Conclusion and Future Work

## 7.1 Project Summary

We started from a printed checklist and a spreadsheet, and we ended with a platform that several centers can share without seeing each other's children. Specialists assess children in the order of the Portage guide, and the server applies the rule of ten failures in a row for them. The errors report becomes a weekly plan, the family follows it at home, and the specialist confirms progress in the weekly session. Around this loop sit the two-month cycle, a dashboard, notifications, an activity log, and AI drafts that a person always approves.

## 7.2 Key Achievements

- A complete account model with a hidden platform owner, protected and backup admins, specialists with optional admin rights and child accounts with generated, permanent usernames.
- Server sessions per device with remote sign-out, lockout and an append-only audit log.
- Isolation between centers enforced twice: by composite foreign keys in the database and by 404 answers in the API.
- An activities catalog that the platform owner imports, reviews, corrects and exports in Excel or CSV without any external package.
- An assessment engine with a frozen snapshot, in-order answers, corrections, undo, automatic stopping and locking.
- An errors report that leads, domain by domain, to a weekly home plan the guardian sees on the child's account.
- A follow-up loop: marks at home, re-test in the session, and mastery shown on the assessment without changing its record.
- The two-month cycle with eight sessions created automatically, attendance, and an assessment lock with an audited exception.
- A dashboard for a specialist, a center or the platform, arranged by each account; notifications, an activity log and search.
- A guest mode that lets visitors explore real screens with sample data and no risk.
- Versions of the activities book, verified skills that carry into the next assessment, and an owner who manages the platform without seeing children's clinical data.
- Generative AI that writes language games and how-to guides under daily limits, with every output reviewed and approved by a person.
- Deployment on a cloud server behind HTTPS with Docker Compose.

## 7.3 Technical Contributions

The stopping rule is implemented as two pure functions that are independent of the database and fully unit-tested, which makes the core of the method verifiable. The XLSX reader and writer are built on Node's own compression library. The localisation pipeline generates both languages from one source and fails the build on missing, unused or wrongly called texts. The follow-up and the cycle are also pure, tested functions (mastery change, plan progress, cycle state, start check), and notifications are merged by the database itself with a partial unique index.

## 7.4 Challenges

- Turning age stages written in words, in Arabic, into month ranges, and inheriting a stage written once over the rows below it.
- Keeping the order of answers correct when two devices answer at the same time (solved with a row lock).
- Running the system next to other projects on the same machine (port clashes found in the first real run).
- Respecting the rule of no new packages without approval, which led to native CSV and XLSX handling, and kept WhatsApp buttons, sounds and push out of increment 6.
- Recording mastery without rewriting the assessment, so that the stop rule and the session's record stay true.

## 7.5 Future Work

- **Reminders and push:** session reminders and notifications while the application is closed (needs a push service, after approval).
- **Per-center cycle settings:** cycle length and sessions per week chosen by each center, and day boundaries in the center's time zone.
- **Part 2 of the guide** (above three years), building on the language games that already target ages 3 to 6.
- PDF import and native file picking after the two packages are approved.
- Phone and e-mail verification and self-service password recovery.
- Automatic backups of the production database and monitoring, followed by a pilot with a real center.
- Running the end-to-end tests in continuous integration.

## 7.6 Final Remarks

The Portage method was designed for home visits in 1969, and we did not try to change it. The software follows the guide, keeps its rules consistent, and leaves every clinical decision to the specialist. That was the line we kept to, from the first assessment screen to the AI features.

# References

[1] CESA 5. "What is the Portage Project?" Portage Project, Portage, Wisconsin. https://www.cesa5.org/projects/portage-project.cfm
[2] NestJS. "Documentation." https://docs.nestjs.com
[3] The PostgreSQL Global Development Group. "PostgreSQL 16 Documentation." https://www.postgresql.org/docs/16/
[4] Node.js. "Documentation." https://nodejs.org/docs/latest-v22.x/api/
[5] M. Jones, J. Bradley and N. Sakimura. "JSON Web Token (JWT)." RFC 7519, Internet Engineering Task Force, 2015.
[6] Google. "Flutter documentation." https://docs.flutter.dev
[7] F. Angelov. "bloc and flutter_bloc library documentation." https://bloclibrary.dev
[8] OWASP Foundation. "Application Security Verification Standard (ASVS)." https://owasp.org/www-project-application-security-verification-standard/
[9] R. C. Martin. Clean Architecture: A Craftsman's Guide to Software Structure and Design. Prentice Hall, 2017.
[10] M. Hafez, M. El-Tahan, M. Zedan and M. Eisa. "Demographic Trends of Down's Syndrome in Egypt." Human Biology, vol. 56, no. 4, 1984.
[11] R. E. Amin et al. "Clinical Profiles, Congenital Heart Disease, and Other Comorbidities Among Egyptian Children with Down Syndrome: A Tertiary Center Study." Journal of Child Science, vol. 11, no. 1, 2021. doi:10.1055/s-0041-1735537
[12] Capterra. "CentralReach Software Pricing, Alternatives and More." https://www.capterra.com/p/140743/CentralReach/
[13] SourceForge. "Catalyst ABA Data Collection." https://sourceforge.net/software/product/Catalyst/
[14] ECMA International. "Office Open XML File Formats (ECMA-376)." https://ecma-international.org/publications-and-standards/standards/ecma-376/
[15] Y. Shafranovich. "Common Format and MIME Type for Comma-Separated Values (CSV) Files." RFC 4180, Internet Engineering Task Force, 2005.

# Appendix A | API Catalogue

APPENDIX_API

# Appendix B | Default Data and Settings

TABLE: Seeded data
| Data | When | Notes |
|---|---|---|
| Six Portage domains | Migration 0002 | Infant stimulation excluded from the assessment by default |
| Platform owner | First start, from configuration | Hidden account |
| Activities catalog | First start, if empty and the file exists | From the git-ignored folder; 570 rows in the center's file |
| Showcase center and guest | Start, when guest mode is on | Three sample children with random passwords; the finished sample child has a weekly plan (one activity mastered, one waiting for the re-test, one not done) and a cycle moved three weeks back (sessions 1 and 2 attended, 3 missed) |
| Demo center | Development only, when demo seeding is on | Refused in production |

TABLE: Settings (environment variables)
| Name | Default | Meaning |
|---|---|---|
| DATABASE_URL | none | PostgreSQL connection |
| JWT_SECRET | none | At least 32 characters |
| CLIENT_URL | http://localhost:8090 | Allowed web origins (comma-separated) |
| CHILD_DEFAULT_PASSWORD | 123@portage | Default password of new child accounts |
| STAFF_TOKEN_HOURS / CHILD_TOKEN_DAYS | 12 / 90 | Session length |
| MAX_DEVICES_PER_USER | 5 | Active sessions per account |
| PLATFORM_OWNER_USERNAME / PASSWORD | none | Creates the owner on first start |
| PORTAGE_MAX_MONTHS | 36 | Upper age of the assessment (Part 1) |
| ASSESSMENT_STOP_AFTER | 10 | Failures in a row that stop a domain |
| CATALOG_SEED_FILE | seed-private/portage_activities.csv | Activity file imported when the catalog is empty |
| GUEST_ENABLED | true | Showcase center and guest sign-in |
| SEED_DEMO | false | Development demo center (refused in production) |

# Appendix C | Glossary

TABLE: Glossary
| Term | Meaning |
|---|---|
| Portage guide | A developmental checklist and teaching method for young children, organised by domain and age |
| Domain | One area of development: infant stimulation, social, language, self-help, cognitive or motor |
| Center (tenant) | A clinic using the platform; its data is isolated from other centers |
| Snapshot | The copy of the activities taken when an assessment starts |
| Stop rule | A domain ends after ten "cannot do" answers in a row |
| Session (device) | A signed-in device, stored on the server and revocable |
| Session (therapy) | One weekly meeting of the child with the specialist; eight in a cycle |
| Cycle | The eight weeks between two assessments |
| Mastered | A failed activity that the specialist later confirmed the child can do; it leaves the errors |
| Re-test | The specialist checking a plan activity again in the next session |
| Notification | An in-app message about a plan, a mark at home, a mastery or a session change |
| Guest | A read-only visitor account in the showcase center |
| Migration | A numbered SQL file that changes the database schema |
| Cubit | A small state object of the bloc library used by each screen |
