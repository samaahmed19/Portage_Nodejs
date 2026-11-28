# Chapter Two | Literature Review

## 2.1 Introduction

This chapter reviews three areas that shaped the design of Smart Portage: the Portage method itself, the software that clinics already use for developmental data, and the technologies chosen for the platform. The aim is not to describe every product on the market but to show which ideas were adopted, which were rejected and why.

## 2.2 The Portage Method

The Portage Project started in 1969 at a cooperative educational service agency in Portage, Wisconsin, to serve young children with disabilities in a rural area through home visits [1]. Its central idea is that the parent is the child's main teacher and that a trained visitor helps the family teach small, observable skills in a planned order. The Portage guide that came out of the project organises developmental activities by domain and by age stage from birth to six years, and it has been translated and adapted in many countries, including Arabic adaptations used in Egyptian centers.

The checklist that Smart Portage works with has six areas: infant stimulation (for the first months), social development, language, self-help, cognitive development and motor development. Each activity has a number inside its domain and an age stage written in words ("birth to one", "one to two", "under six weeks", "six weeks and above"). The specialist goes through the activities of a domain in order and marks whether the child can perform each one. In the version of the method followed by the team, a domain is stopped after ten consecutive activities the child cannot do, even if the total number of failures is higher, because further items are beyond the child's current level. The first failed activities become the teaching targets of the home plan.

Three properties of the method drive the software design:

- **Order matters.** The answer to an activity is only meaningful in the sequence of the guide, so the system accepts answers in order and allows corrections without breaking the sequence.
- **Age bounds the assessment.** Only activities up to the child's current age are included; the first part of the guide ends at three years.
- **The result is a list, not a score.** What the family needs is the list of activities not achieved, grouped by domain, not a single number.

## 2.3 Related Systems

TABLE: Related systems at a glance
| System | Type | What it does well | Gap for Portage centers |
|---|---|---|---|
| Paper Portage checklist | Printed booklet | Familiar to every specialist, no device needed | No history, rule counted by eye, hard to share with families |
| Spreadsheets (Excel or Google Sheets) | General tool | Flexible, can hold the whole activity list | No roles, no privacy between children, no enforcement of order or stopping rule |
| CentralReach | Cloud practice management for behaviour analysis | Data collection, scheduling, billing, reporting, mobile access [12] | English-only, built around applied behaviour analysis and US insurance billing, custom pricing |
| Catalyst (behaviour-analysis data collection) | Data collection application | Many data types (frequency, duration, antecedents) [13] | Not a Portage checklist, no Arabic interface, no guardian account |
| General clinic systems (appointments and billing) | Practice management | Appointments, invoices, patient files | No developmental assessment at all |
| Messaging applications | Communication | Fast contact with families | No structure, no record, privacy depends on each phone |

## 2.4 Web-Based and Multi-Tenant Platforms

A platform that serves several clinics from one installation is a multi-tenant system. Three classic designs exist: a separate database per tenant, a separate schema per tenant, or one shared schema where every row carries a tenant identifier. Smart Portage uses the shared-schema design because the expected number of centers is small, a single database is cheaper to host and back up, and PostgreSQL can enforce isolation with composite foreign keys: a child row refers to its specialist by the pair (center, specialist), so the database itself rejects a link to another center's specialist. The application adds a second barrier by answering "not found" for any record outside the caller's center, which avoids revealing that the record exists.

## 2.5 Concepts and Technologies Used

**Flutter and Cubit.** Flutter compiles one Dart code base to native mobile applications, the web and desktop [6]. The bloc library's Cubit gives each screen a small, testable state object [7]. Smart Portage combines Cubit with a repository layer and `Either<Failure, T>` results so that every screen handles loading, data and error states the same way.

**NestJS.** NestJS is a TypeScript framework for Node.js that organises an API into modules, controllers and injectable services, with guards for authentication and pipes for validation [2]. The project brief asked for a Node.js server; NestJS was chosen over a plain Express application because its modules, guards and validation pipes give the same structure the team used in its earlier .NET projects, with static types from TypeScript.

**PostgreSQL.** PostgreSQL provides transactions, row-level locks (`SELECT … FOR UPDATE`), partial unique indexes and check constraints [3]. Smart Portage relies on all four: a partial unique index allows only one open assessment per child, and a row lock serialises answers to the same assessment.

**JSON Web Tokens with server sessions.** A JWT is a signed token defined by RFC 7519 [5]. Smart Portage keeps the token small (the user id and a session id only) and stores sessions in the database, so a device can be signed out remotely and the user's role and center are always read from the database, never trusted from the token.

**Security guidance.** The OWASP Application Security Verification Standard [8] was used as a checklist for authentication, session management, access control and error handling.

## 2.6 Scalability and Performance

The workload of a rehabilitation platform is modest: a center has tens of specialists and hundreds of children, and an assessment has at most a few hundred activities. The design therefore favours correctness and simplicity over caching. All tenant indexes start with the center identifier so that each center's queries stay small, the assessment table of one domain is loaded in a single query, and file imports are limited to 10 MB and 5,000 rows. The stateless API can run as several instances behind a load balancer because sessions live in PostgreSQL, not in memory.

## 2.7 Conclusion

The review shows that the Portage method is well defined but poorly supported by software in Arabic-speaking clinics, while the products that do collect developmental data are built for another method, another language and another market. Smart Portage takes the structure of the Portage guide as its data model, enforces its rules on the server, and uses a multi-tenant design so that one installation can serve many centers safely.

# Chapter Three | Market Research

## 3.1 Purpose and Method

The market research asked three questions: who would use a Portage platform, what they use today, and what would make them change. The team used public product pages and reviews for the international products, the activity spreadsheet collected for the project, and the requirements given by the supervisors. No paid market reports were used, and prices are listed only where they were public at the time of writing.

## 3.2 Market Landscape

Developmental-support software falls into three groups. Behaviour-analysis platforms (such as CentralReach and Catalyst) serve large US practices and are priced on request [12], [13]. General clinic-management systems sell appointments and billing to medical clinics. The third group is no software at all: printed checklists, spreadsheets and messaging applications, which is still the common practice in small Egyptian centers.

## 3.3 Target Customers and Segments

TABLE: Target segments
| Segment | Size of an organisation | Main need |
|---|---|---|
| Private rehabilitation centers | 3 to 30 specialists | Structured assessments, privacy between centers, Arabic interface |
| NGO and charity programs | Several branches | One platform for many branches, low cost |
| Hospital early-intervention units | One department | Records that can be audited, staff turnover without data loss |
| Families | One child | Simple access from a phone, in Arabic |

## 3.4 Competing Approaches

TABLE: Comparison of approaches
| Criterion | Paper or spreadsheet | International ABA platform | Smart Portage |
|---|---|---|---|
| Portage domains and age stages | Manual | No | Yes |
| Order and stopping rule enforced | No | Not applicable | Yes, on the server |
| Arabic interface, right to left | Depends | No | Default |
| Guardian account | No | Varies | Yes |
| Isolation between centers | No | Yes | Yes (database and API) |
| Import and export of the activity list | Manual | No | Excel, CSV, PDF (with review) |
| Cost model | Free | Custom, in US dollars | To be decided |

## 3.5 Gaps and Opportunity

The gap is a Portage-specific, Arabic-first platform that a small center can adopt without changing its method. The opportunity is strengthened by the high prevalence of Down syndrome reported in Egyptian studies [10], [11] and by the fact that the Portage activities are already familiar to the specialists, so no retraining in a new method is needed.

## 3.6 Positioning and SWOT

TABLE: SWOT analysis
| Strengths | Weaknesses |
|---|---|
| Built around the Portage guide; rule enforced on the server; errors report linked to a weekly home plan followed by the family and confirmed by the specialist; the two-month cycle and weekly sessions built in; Arabic first; one code base for all devices | No reminders or push notifications yet; not yet tested with real users; hosting not chosen |
| **Opportunities** | **Threats** |
| Many small centers without software; NGOs with several branches; later AI support for Part 2 | Licensing of the Portage material; privacy regulations for health data; families with limited internet access |

## 3.7 Deployment Model

The planned model is software as a service: one installation hosts many centers, the platform owner creates each center, and the center pays per active specialist or a flat fee (not decided). The guest mode lets a center see the product with sample data before it signs up.

## 3.8 Conclusion

The research supports a focused product: one method, one region and one language first, with the architecture ready for more centers and, later, more methods.
