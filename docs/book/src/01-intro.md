# Chapter One | Introduction

## 1.1 Summary of the Project

Smart Portage is our graduation project, and Trisomy is the name of the application we built for it. It helps rehabilitation centers follow children with Down syndrome using the Portage method. Each center adds its own specialists. A specialist creates an account for every child he or she follows, and the family uses that account at home.

The specialist assesses the child against the activities of the Portage guide, one domain at a time. The system records every answer and applies the method's stopping rule, so nobody has to count failures by eye. When all domains are done, an errors report lists what the child could not do yet. The specialist picks a few of those activities for the week, and they appear on the child's account as a home plan. The family marks what the child did, and in the next session the specialist checks it and confirms what the child has mastered. Every eight weeks the child is assessed again. In between, the system schedules one session a week, keeps the next assessment locked until it is due, and gives each specialist and center a view of the day.

The system has two parts, kept in two repositories that move together. The server is written in TypeScript with NestJS and stores its data in PostgreSQL. The client is a single Flutter code base that runs on Android, iOS, the web and Windows, in Arabic (right to left, the default) and in English. At the time of writing the server has 97 routes and 24 tables, and the client has 16 feature modules and 806 interface texts in each language. Since phase 9, the server can also ask a language model to draft language games and how-to guides, which a specialist reviews before any family sees them.

## 1.2 Background and Motivation

Down syndrome is the most common chromosomal cause of intellectual disability. Studies from Egypt report an incidence between about one in 555 live births (Mansoura, 1984) and higher figures in other hospital series, which places the condition among the most frequent reasons for early-intervention referrals in the country [10], [11]. Early intervention, started in the first months of life and continued at home, is the accepted way to support the motor, language, cognitive, social and self-help development of these children.

The Portage method was designed in 1969 in Portage, Wisconsin, as a home-based early-education model in which a trained home visitor and the family work together on small, ordered developmental targets [1]. Its guide groups several hundred observable activities into developmental domains and age stages from birth to six years. The specialist checks which activities the child can already perform, and the first activities the child cannot perform become the next teaching targets.

The material the team collected for this project (a spreadsheet copy of the Portage checklist) reflects how this work is commonly done: on paper or in spreadsheets. The checklist is printed for every child, the specialist marks it by hand, and the progress of the child is scattered over sheets, phone galleries and messaging applications. The same rule ("stop the domain after ten failures in a row") is counted by eye, and reports for the family are written again from the paper. Smart Portage replaces these steps with one shared system.

## 1.3 Problem Statement

Centers that use the Portage method lack a system that (a) holds the Portage activities in a structured, editable form, (b) runs the assessment in the exact order of the guide and enforces its stopping rule, (c) keeps each child's data private to the center and to the child's specialist, and (d) gives the family a simple, bilingual, Arabic-first access to the child's account. General clinic-management products are built for billing and appointments, and the behaviour-analysis products that do collect developmental data are English-only, priced in US dollars and not built around the Portage guide.

## 1.4 Key Features

TABLE: Main features of Smart Portage
| Area | Feature |
|---|---|
| Accounts | Hidden platform owner; centers with a protected main admin and a hidden backup admin; specialists that can be granted or refused admin rights; child accounts used by the guardian |
| Child account | Username built from the child's first name plus three random letters, lower-case, unique and never changed; default password; credentials card that can be copied, captured, downloaded, sent and printed |
| Profile | Guardian completes the profile step by step (relation, birth date, gender, address, any number of phones, e-mails and social links, photo); sign-in by phone or e-mail once the profile is complete |
| Security | Server-side sessions per device (at most five), remote sign-out, lock after five wrong passwords, same error for every failed sign-in, append-only audit log, 404 for other centers' data |
| Activities catalog | Six Portage domains; import from Excel, CSV or PDF with a review screen; export; add, edit and delete one activity; include or exclude a domain |
| Assessment | Frozen copy of the activities up to the child's age (Part 1: up to 36 months); answers in the order of the guide; a domain stops after ten "cannot do" in a row; finish and lock; list of activities not achieved |
| Errors report and weekly plan | One section per domain with the activities the child could not do; the specialist ticks activities and sends them to the child's weekly home plan, which the guardian sees |
| Plan follow-up | The guardian marks each activity done or not done at home; the specialist re-tests it in the session; a mastered activity leaves the errors and shows a check on the assessment |
| Cycle and sessions | Assessment on entry and every two months for children from 2 to 36 months; eight weekly sessions created automatically; attendance, moving and notes; the next assessment locked until it is due |
| Dashboard | Numbers and lists of the day (sessions, assessments due, plans to re-test, children who need attention, trends) for a specialist, a center or every center; each account arranges its own cards |
| Notifications and log | A bell for new plans, marks at home, confirmed mastery and moved sessions; an activity log for admins and a history for each child; one search box |
| Book versions and verified skills | Every import of the activities book is kept as a version that can be restored; a mastery the specialist confirms is stored as a verified skill and carried into the next assessment |
| Generative AI | Language games (six types, ages 3 to 6) and how-to guides for every activity, written by Claude Sonnet 5.5 on the server, always reviewed and approved by a specialist or a center before a family sees them, with daily limits |
| Guest mode | A read-only showcase center with sample children for visitors who want to explore before registering |
| Interface | Arabic (right to left) and English, light and dark themes, the team's animated password bear, Enter and Esc shortcuts, form drafts, section tips, the same layout on phones, tablets and desktops |

## 1.5 Project Objectives

- Give each center one place for its specialists, children and assessments, isolated from every other center.
- Turn the Portage activities into structured data that the platform owner can import, review, correct and export without a developer.
- Run the Portage assessment exactly as the guide describes it, and make the stopping rule automatic and impossible to bypass from the client.
- Let guardians use the child's account from a phone, in Arabic, with a password and contacts they control.
- Keep personal and health-related data private by design: least privilege, no data in tokens, audit trail, and no real data in the source repository.
- Build the system in small increments, each one documented, tested where possible and reviewed by the team before the next starts.

## 1.6 Scope and Limitations

The current version covers accounts, the Portage assessment Part 1 for children from 2 to 36 months, the errors report, the weekly home plan and its follow-up, the two-month cycle with weekly sessions, the dashboard, notifications and the activity log. The following are outside this version and are stated as limits:

- Part 2 of the guide (above three years) and any AI-assisted suggestions are planned, not built.
- Notifications are checked every minute while the application is open; nothing arrives while it is closed (no push service), and there are no session reminders yet.
- The cycle length (eight weeks) and one session a week are fixed for every center.
- Reading PDF files needs an extra server package (`pdfjs-dist`) that has not been approved yet; Excel and CSV work without it.
- Picking files on Android, iOS and Windows needs the `file_selector` package (awaiting approval); importing works from the web version.
- Phones and e-mails are not verified by a code (no SMS or e-mail provider yet), and there is no self-service "forgot password"; the specialist or an admin resets it.
- Hosting is not chosen yet; the system has been run on a developer machine only.

## 1.7 Stakeholders

TABLE: Stakeholders and their interest
| Stakeholder | Interest in the system |
|---|---|
| Children with Down syndrome | Better follow-up and continuity between the center and home |
| Guardians | One account for the child, in Arabic, with control over contacts and password |
| Specialists | Faster assessments, no counting by hand, a clear list of targets |
| Center administrators | Control of their own staff and children, nothing visible to other centers |
| Platform owner | Creating centers, supporting accounts, keeping the activities catalog correct |
| Supervisors and the faculty | A complete, documented and testable graduation project |

## 1.8 Problems and Solutions

TABLE: Problems and how Smart Portage addresses them
| Problem | Solution in Smart Portage |
|---|---|
| Paper checklists are lost, copied by hand and hard to share | Assessments are stored per child, per domain and per activity, and can be reopened at any time |
| The stopping rule is counted by eye and applied inconsistently | The server applies "ten failures in a row" itself and stops the domain; the client cannot skip it |
| The activities list changes between editions and centers | The platform owner imports, reviews and corrects the list in the application; running assessments keep their own copy |
| Families receive information through scattered channels | The guardian signs in to the child's account; credentials can be printed or sent from one card |
| Data of different clinics must never mix | Every row carries its center, composite foreign keys reject cross-center links, and the API answers 404 for other centers |
| Arabic interfaces are often an afterthought | Arabic is the default language and every text exists in both languages from one source |

## 1.9 Tools and Technologies

TABLE: Technology stack
| Layer | Technology | Use |
|---|---|---|
| Client | Flutter 3, Dart 3 | One code base for Android, iOS, web and Windows |
| Client state | flutter_bloc (Cubit), get_it, dartz | Screen state, dependency injection, `Either<Failure, T>` results |
| Client network | dio | HTTP with a Bearer token and stable error codes |
| Server | Node.js 22, NestJS 11, TypeScript | REST API, guards, validation, modules |
| Database | PostgreSQL 16, `pg` driver | Relational data, constraints, transactions, row locks |
| Security | JSON Web Tokens, bcrypt (cost 10), helmet, request throttling | Sign-in, sessions, headers, rate limits |
| Documents | Native CSV and XLSX readers and writers | Importing and exporting the activities without extra packages |
| Tools | Git and GitHub, Docker (local database), Mermaid (diagrams) | Versioning, local environment, documentation |

## 1.10 Organisation of this Book

Chapter Two reviews the Portage method, related systems and the technologies used. Chapter Three summarises the market research. Chapter Four presents the analysis and design: requirements, users, user stories and all system models. Chapter Five describes the implementation of the server and the client, and ends with where and why we apply the SOLID principles and design patterns (section 5.7). Chapter Six lists the test cases and states which ones were executed. Chapter Seven concludes and lists future work. The appendices give the API catalogue, the default data and a glossary.
