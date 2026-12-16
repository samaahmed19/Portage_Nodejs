# Chapter One | Introduction

## 1.1 Introduction and Background

Down syndrome is caused by an extra copy of chromosome 21, and it is the most common chromosomal cause of intellectual disability [16], [31]. Studies from Egypt place it among the most frequent reasons for early-intervention referral in the country [10], [11]. Children with Down syndrome usually need long-term, coordinated support in several areas at once: speech and language, cognition, motor skills, academic learning and the activities of daily living. Delayed motor development, low muscle tone and difficulties with balance are common, and they affect how independent the child becomes in daily life [34].

Much of this support happens at home, and much of it falls on mothers. Studies from Saudi Arabia and Kuwait describe how hard it is for families to reach specialized services, and how much of the daily training mothers take on [17], [18], [22]. Caring for a child with Down syndrome can raise stress and lower the family's quality of life [19]. In Arabic-speaking settings, the cost of therapy sessions and the distance to specialized centers make families depend even more on what they can do at home [20], [21], [22].

Centers that follow these children still work mostly on paper. The specialist prints a developmental checklist for each child, marks it by hand and writes the family's homework again on another sheet. Progress ends up scattered over papers, phone photos and chat messages, and the family is often unsure what to practise between sessions. Our own survey of 859 Arabic-speaking mothers (Section 3.1) shows the same picture from the family side: technology is already used at home, but mostly as general videos, and mothers ask for something more structured that is linked to their child's level and to the specialist [33].

Trisomy (the application of our graduation project, Smart Portage) is our answer to this situation. It is a mobile and web application, built around the Portage method, that connects the specialist at the center with the family at home. The specialist assesses the child in the order of the Portage guide, the application turns the results into a short weekly plan for the family, the family records what the child practised, and the specialist confirms progress in the next session. Generative AI helps the specialist prepare language games for the child and plain-language guides for each activity, and a specialist always reviews this content before a family sees it.

## 1.2 The Portage Method

The Portage Project started in 1969 at a cooperative educational service agency in Portage, Wisconsin, to serve young children with disabilities in a rural area through home visits [1]. Its central idea is that the parent is the child's main teacher and that a trained visitor helps the family teach small, observable skills in a planned order. The Portage guide that came out of the project organises developmental activities by domain and by age stage from birth to six years, and it has been translated and adapted in many countries, including Arabic adaptations used in Egyptian centers.

The checklist that Trisomy works with has six areas: infant stimulation (for the first months), social development, language, self-help, cognitive development and motor development. Each activity has a number inside its domain and an age stage written in words ("birth to one", "one to two", "under six weeks", "six weeks and above"). The specialist goes through the activities of a domain in order and marks whether the child can perform each one. In the version of the method followed by the team, a domain is stopped after ten consecutive activities the child cannot do, even if the total number of failures is higher, because further items are beyond the child's current level. The first failed activities become the teaching targets of the home plan.

Three properties of the method shape the application:

- **Order matters.** The answer to an activity is only meaningful in the sequence of the guide, so the application accepts answers in order and allows corrections without breaking the sequence.
- **Age bounds the assessment.** Only activities up to the child's current age are included; the first part of the guide ends at three years.
- **The result is a list, not a score.** What the family needs is the list of activities not achieved, grouped by domain, not a single number.

Because the Portage method already treats the parent as the child's teacher at home, it fits what families told us they need: an assessment that shows the child's level, a plan of small graded activities, and a way to follow progress with the specialist.

## 1.3 Key Features

TABLE: Main features of Trisomy
| Area | What the application offers |
|---|---|
| Centers and accounts | Each center manages its own specialists and children; every child has an account that the family uses at home; nothing is shared between centers |
| Portage assessment | The specialist assesses the child domain by domain in the order of the guide, up to the child's age; the stopping rule is applied automatically |
| Errors report and weekly plan | The activities the child could not do are listed by domain; the specialist picks a few for the week and they appear on the child's account with notes for the family |
| Follow-up at home and in the session | The family marks each activity as done or not done at home; the specialist re-tests it in the session and confirms what the child has mastered |
| Two-month cycle | An assessment on entry and every eight weeks, with one session a week scheduled in between and attendance recorded |
| Dashboard and notifications | Specialists and centers see the work of the day; families and specialists are notified of new plans, marks at home, mastered skills and moved sessions |
| Activities book | The platform owner imports and corrects the Portage activities from Excel or CSV and keeps earlier versions |
| Language games and activity guides | AI drafts language games (six types, for children aged 3 to 6) and how-to guides for each activity; a specialist or the center approves them before the family sees them |
| Arabic first | Arabic (right to left) is the default, with English as a second language; light and dark themes; the same application on phones, tablets, the web and Windows |
| Guest mode | A read-only showcase center with sample children for visitors |

## 1.4 Problem Statement

Rehabilitation centers that use the Portage method have no system that keeps the Portage activities in a structured form, runs the assessment in the exact order of the guide with its stopping rule, keeps each child's data private to the center, and gives the family simple Arabic access to the child's plan. As a result, assessments are counted by hand, the family's homework is rewritten from paper, and the link between what is practised at home and what the specialist sees in the session is weak.

Families face the other side of the same problem. Most of the digital content they use is general-purpose, rarely in Arabic, and not connected to any assessment of their child or to the child's specialist [32], [33]. The software that does record developmental data is built for another method, another language and another market (Section 2.2). A suitable solution has to start from the Portage guide the specialists already know, work in Arabic, and connect the specialist and the family around the same plan.

## 1.5 Project Objectives

- Give each center one place for its specialists, children and assessments, fully isolated from every other center.
- Run the Portage assessment exactly as the guide describes it, with the stopping rule applied by the server and impossible to bypass from the application.
- Turn every finished assessment into a weekly home plan of at most 20 activities that the family can read and mark from a phone, in Arabic.
- Close the loop between home and center: every activity marked at home can be re-tested and confirmed by the specialist in the next session, and confirmed skills are carried into the next assessment.
- Organise follow-up in two-month cycles, with eight weekly sessions created automatically after each assessment.
- Support the family with language games and activity guides drafted by AI, with every item reviewed and approved by a specialist or the center first.
- Keep personal and health-related data private by design: least privilege, no data in tokens, an audit trail and no real data in the source repository.

## 1.6 Scope and Limitations

The application is meant for three kinds of users: the platform owner who runs the service, center staff (administrators and specialists), and the families of the children, who use the child's account. The current version covers center and account management, the Portage assessment (Part 1, for children from 2 to 36 months), the errors report, the weekly home plan and its follow-up, the two-month cycle with weekly sessions, the dashboard, notifications, the activity log, versions of the activities book, and AI-drafted language games and activity guides. It runs on Android, iOS, the web and Windows, and the server is deployed on a cloud server.

The following limits apply to the current version:

- The assessment covers Part 1 of the guide (up to 36 months), while the language games target children aged 3 to 6; extending the age limit is a decision still open with the supervisors.
- Notifications are checked every minute while the application is open; nothing arrives while it is closed (no push service), and there are no session reminders yet.
- The cycle length (eight weeks) and one session a week are the same for every center.
- Reading PDF files needs an extra server package that has not been approved yet; Excel and CSV imports work. Picking files on Android, iOS and Windows needs another package that is also awaiting approval; importing works from the web version.
- Phones and e-mails are not verified by a code, and there is no self-service "forgot password"; the specialist or an administrator resets it.
- The AI features have been tried only with the built-in test provider; the quality of real generated content still has to be reviewed with specialists.
- The application has not yet been evaluated with real centers and families.

## 1.7 Problems and Solutions

TABLE: Problems and how Trisomy addresses them
| Area | Problem | Solution in Trisomy |
|---|---|---|
| Assessment | Paper checklists are lost, copied by hand and hard to share | Assessments are stored per child, per domain and per activity, and can be reopened at any time |
| Assessment | The stopping rule is counted by eye and applied inconsistently | The server applies "ten failures in a row" itself and stops the domain |
| Activities | The activities list changes between editions and centers | The platform owner imports and corrects the list; every import is kept as a version, and running assessments keep their own copy |
| Home practice | Families do not know what to practise or how | The weekly plan lists a few activities with notes from the specialist, and an approved guide explains each one |
| Follow-up | What happens at home is not visible to the specialist | Home marks reach the specialist, who re-tests the activity in the session and confirms mastery |
| Privacy | Data of different centers must never mix | Every record belongs to one center, and the application refuses any request for another center's data |
| Language | Suitable Arabic content is hard to find | Arabic is the default language, and games and guides are written in simple Arabic for the child's activities |
