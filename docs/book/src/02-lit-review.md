# Chapter Two | Literature Review

This chapter places Trisomy in the context of earlier work. It first reviews research papers on families of children with Down syndrome and on technology that supports them, then the applications that centers and families actually use, then the gaps that these two reviews reveal, and finally the position of Trisomy against them.

## 2.1 Research Papers

The papers below were collected and analysed in our research document, an exploratory needs assessment prepared with our supervisors [32]. They fall into three groups: reviews of technology for people with Down syndrome, studies of AI-based support, and studies of the needs of families in Arabic-speaking countries.

### 2.1.1 Reviews of Technology Support for Children with Down Syndrome

Shahid, Law and Verdezoto, "Technology-enhanced support for children with Down syndrome: a systematic literature review" (2021) [23], and Krasniqi, Zdravkova and Dalipi, "Impact of assistive technologies on inclusive education and independent life of Down syndrome persons: a systematic literature review and research agenda" (2022) [24], reviewed technological approaches to learning, inclusion and independent living for this population. Both reviews show that technology can support learning and development. Our research document notes that the studies they cover usually focus on one specific intervention or device, often with small samples and mostly outside Arabic-speaking settings [32].

For Trisomy, these reviews confirm that technology has a place in supporting children with Down syndrome. They also show that most of the existing work studies separate tools rather than a whole support process: assessment, planning, home practice and follow-up together.

### 2.1.2 Artificial Intelligence for Children with Down Syndrome

Zdravkova, Krasniqi, Dalipi and Ferati, "Cutting-edge communication and learning assistive technologies for disabled children: an artificial intelligence perspective" (2022) [25], and Almufareh, Tehsin, Humayun and Kausar, "Intellectual disability and technology: an artificial intelligence perspective and framework" (2023) [26], discuss how AI techniques such as speech recognition, natural language processing and computer vision could provide individualized support. The examples they discuss include communication aids that turn a user's choices or speech into text or voice, wearable devices for balance and mobility, smart-home support for self-care routines, and social robots used in therapy.

The literature also raises concerns that matter for our design: data privacy, bias in models trained mainly on Western data, and limited linguistic and cultural adaptation [20]. Trisomy uses AI only to draft content (games and activity guides) that a specialist reviews, sends no personal data about the child to the model, and writes the content in Arabic.

### 2.1.3 AI-Powered Assistive Tools in Saudi Arabia (Alanazi et al.)

TABLE: Summary of Alanazi et al. [20]
| Item | Content |
|---|---|
| Title and authors | "Assessing the impact of AI tools on mobility and daily assistance for children with Down syndrome in Saudi Arabia", R. Alanazi, A. S. Alanazi, S. Alqazlan and H. Benlaria, Scientific Reports, 2025 |
| Objective | To investigate AI-powered assistive tools for mobility, communication and daily living among children with Down syndrome |
| Method | Mixed methods: an Arabic questionnaire reviewed by five experts, piloted with 15 caregivers (Cronbach's alpha 0.83), answered by 123 caregivers (47 users and 76 non-users of AI tools), plus seven semi-structured interviews |
| Main findings | Caregivers of children using AI tools reported less severe daily challenges in all six domains (Cohen's d 0.49 to 0.83). Cost (74.46% of users), limited technical support and difficulty adapting to technology were the main barriers |
| Relevance to Trisomy | The study calls for caregiver training, better accessibility and Arabic, culturally adapted tools, which are central aims of Trisomy |
| Limitations | Self-selected participants, socioeconomic differences between groups, caregiver-reported outcomes and a cross-sectional design limit causal conclusions |

This is the study closest to our subject. It compares users and non-users of AI tools for mobility and daily assistance, while Trisomy targets home-based learning linked to a structured developmental method and to the child's specialist.

### 2.1.4 Effects and Patterns of Technology Use

White, Han, Britton and Hendrix, "A feasibility study demonstrating that independence, quality of life, and adaptive behavioural skills can improve in children with Down syndrome after using assistive technology" (2023) [27], suggested possible improvements in independence, quality of life and adaptive behaviour after children used assistive technology. Morris, Farran and Gilligan-Lee, "Examining the prevalence and type of technology use in people with Down syndrome: perspectives from parents and carers" (2024) [28], surveyed parents and carers about how people with Down syndrome use technology. In an Arabic-speaking setting, Alwhaibi et al. (2022) [30] studied technology use and physical activity among children with Down syndrome in Riyadh with a sample of 49 mothers.

These studies support the idea that technology can help, and they show that parents are a reliable source of information about everyday use. They also show how small the evidence base still is in Arabic-speaking countries.

### 2.1.5 Needs of Families and Barriers to Access

Studies from Saudi Arabia describe difficult access to specialized services, social stigma and limited public awareness, together with recent early-intervention and maternal support initiatives [17], [18]. In Kuwait, a survey of 82 mothers described the support needs of mothers of children with Down syndrome [22]. Santoro et al. [19] report that caregivers may experience more stress and a lower quality of life, and Shaban and Amin [21] describe the cost of developmental therapies from the service providers' point of view. Across studies of assistive technology for people with intellectual disabilities, cost, limited awareness and poor assessment of individual needs are among the main barriers to adoption [29].

For Trisomy, these studies explain why home practice matters so much in our setting, and why a tool for families must be low-cost, in Arabic and connected to an assessment of the individual child.

### 2.1.6 Our Needs Assessment

Our research document [32] is an exploratory cross-sectional needs assessment based on an Arabic online questionnaire answered by 859 caregivers. It examined current use of digital tools, their perceived benefits, preferred support features and practical barriers. It found that digital tools are commonly used, but mainly as short sessions of general-purpose videos with few suitable Arabic resources, that their perceived benefit is modest, and that caregivers strongly prefer structured features: progress reports to share with specialists, identification of mastered and weak skills, and graded home activities. The full analysis of this survey is given in Section 3.1, where it leads into the requirements.

TABLE: Research papers reviewed and their relevance to Trisomy
| Study | Focus | Design | Main contribution | Relevance to Trisomy |
|---|---|---|---|---|
| Shahid et al. [23] | Technology support for children with Down syndrome | Systematic review | Technology can support learning and development | Confirms the role of technology; most work studies single tools |
| Krasniqi et al. [24] | Assistive technology, inclusive education, independent life | Systematic review | Research agenda for assistive technology | Same as above |
| Zdravkova et al. [25]; Almufareh et al. [26] | AI for children with disabilities | Perspective and framework | AI can individualize support | Supports the use of AI, with privacy and language concerns |
| Alanazi et al. [20] | AI tools for mobility and daily assistance, Saudi Arabia | Mixed methods, 123 caregivers | Fewer daily challenges among AI-tool users; cost and Arabic adaptation are barriers | Closest study; Trisomy targets home learning tied to the Portage method |
| White et al. [27] | Assistive technology and independence | Feasibility study | Possible gains in independence and adaptive behaviour | Supports technology at home |
| Morris et al. [28] | Technology use reported by parents and carers | Survey | Patterns of technology use | Parents as a source of evidence |
| Alwhaibi et al. [30] | Technology use and physical activity, Riyadh | Study of 49 mothers | Evidence from an Arabic setting | Shows the small evidence base in the region |
| Our needs assessment [32] | Home use, benefits, preferences, barriers | Online survey, 859 caregivers | Modest benefit of current tools; strong demand for structured, specialist-connected features | Direct basis for the requirements (Section 3.1) |

## 2.2 Market Research and Existing Applications

### 2.2.1 Purpose and Method

The market research asked three questions: who would use a Portage platform, what they use today, and what would make them change. We used public product pages and reviews for the international products, the activity spreadsheet collected for the project, the requirements given by the supervisors, and the applications that mothers named in our survey. No paid market reports were used. Information that our sources do not give is marked as such in the tables rather than assumed.

### 2.2.2 Market Landscape and Target Users

Developmental-support software falls into three groups. Behaviour-analysis platforms such as CentralReach and Catalyst serve large practices in the United States and are priced on request [12], [13]. General clinic-management systems sell appointments and billing to medical clinics. The third group is no dedicated software at all: printed checklists, spreadsheets and messaging applications, which is still the common practice in small Egyptian centers. On the family side, mothers in our survey mostly use educational YouTube videos, a few Arabic educational applications and parent groups (Section 3.1).

TABLE: Target segments
| Segment | Size of an organisation | Main need |
|---|---|---|
| Private rehabilitation centers | 3 to 30 specialists | Structured assessments, privacy between centers, Arabic interface |
| NGO and charity programs | Several branches | One platform for many branches, low cost |
| Hospital early-intervention units | One department | Records that can be audited, staff turnover without data loss |
| Families | One child | Simple access from a phone, in Arabic |

### 2.2.3 Existing Applications and Tools

TABLE: Existing applications: purpose, features and tracking
| Application or tool | Main purpose and users | Key features | Personalization | Use of AI | Progress tracking |
|---|---|---|---|---|---|
| Paper Portage checklist | Specialists in Portage centers | Printed list of activities by domain and age | By hand, per child | No | On paper only |
| Spreadsheets (Excel, Google Sheets) | Centers and individual specialists | Flexible table that can hold the whole activity list | By hand | No | Manual |
| CentralReach [12] | Practice management for behaviour analysis, mainly in the United States | Data collection, scheduling, billing, reporting, mobile access | Not stated in our sources | Not stated in our sources | Reporting |
| Catalyst [13] | Behaviour-analysis data collection | Many data types (frequency, duration, antecedents) | Not stated in our sources | Not stated in our sources | Data collection per target |
| General clinic systems | Medical clinics | Appointments, invoices, patient files | No developmental content | Not stated in our sources | No developmental tracking |
| Messaging applications (WhatsApp, Telegram groups) | Families and specialists | Fast contact, parent groups | No | No | No |
| Kalimati and Arabic YouTube channels (named by mothers in our survey) | Families at home | Arabic educational content and videos | Not verified | Not verified | Not verified |

TABLE: Existing applications: strengths, limitations and difference from Trisomy
| Application or tool | Strengths | Limitations | Difference from Trisomy |
|---|---|---|---|
| Paper Portage checklist | Familiar to every specialist, no device needed | No history, stopping rule counted by eye, hard to share with families | Trisomy keeps the same checklist and applies its rules automatically |
| Spreadsheets | Flexible, can hold the whole activity list | No roles, no privacy between children, no enforcement of order or stopping rule | Trisomy has roles, centers and the assessment order built in |
| CentralReach | Complete practice management | English only, built around behaviour analysis and US insurance billing, custom pricing | Trisomy is built around the Portage guide and is Arabic first |
| Catalyst | Detailed data collection | Not a Portage checklist, no Arabic interface, no guardian account | Trisomy gives the family its own account |
| General clinic systems | Appointments and billing | No developmental assessment | Trisomy is built around assessment and home plans |
| Messaging applications | Fast and familiar | No structure, no record, privacy depends on each phone | Trisomy keeps a structured, private record |
| Kalimati and Arabic YouTube channels | Arabic content that mothers already use | General content, not linked to an assessment of the child or to the specialist (based on mothers' answers; not verified further) | Trisomy links home activities to the child's assessment and specialist |

TABLE: Comparison against the Portage workflow
| Criterion | Paper or spreadsheet | International behaviour-analysis platform | Trisomy |
|---|---|---|---|
| Portage domains and age stages | Manual | No | Yes |
| Order and stopping rule enforced | No | Not applicable | Yes, on the server |
| Arabic interface, right to left | Depends | No | Default |
| Guardian account | No | Varies | Yes |
| Isolation between centers | No | Yes | Yes |
| Import and export of the activity list | Manual | No | Excel and CSV (PDF pending) |
| Cost model | Free | Custom, in US dollars | To be decided |

### 2.2.4 Main Findings

Three findings stand out. First, the products that collect developmental data in depth are built for another method (behaviour analysis), another language and another market. Second, the tools Egyptian centers actually use (paper, spreadsheets and messaging) are familiar and cheap but keep no structured history and protect no privacy. Third, the content families use at home is general and is not connected to an assessment of the child or to the specialist. No tool in our comparison combines a Portage assessment, a home plan for the family and follow-up by the specialist in Arabic.

## 2.3 Research Gaps and Opportunities

The research papers and the comparison of applications point to the gaps below. Each one is linked to the objective or feature of Trisomy that responds to it (Sections 1.3 and 1.5).

TABLE: Gaps and how Trisomy responds
| Gap | Evidence | Response in Trisomy |
|---|---|---|
| Research and tools focus on single interventions or devices, with small samples and few studies in Arabic-speaking settings | [23], [24], [30], [32] | One process that links assessment, planning, home practice and follow-up |
| Little support for parents in choosing activities that match the child's level and in knowing how to train at home | Our survey: 60.4% do not know how to train at home, 49.2% struggle to choose suitable activities (Section 3.1) | The weekly plan is built from the child's own assessment, with notes and an approved guide for each activity |
| Weak connection between home practice and the specialist | Reports shareable with the specialist were the most wanted feature (87.0% agreement, Section 3.1) | Home marks reach the specialist, who re-tests and confirms mastery in the session |
| Limited Arabic and culturally adapted content and tools | [20]; 80.4% of mothers who searched found it difficult (Section 3.1) | Arabic-first interface; games and guides written in simple Arabic |
| The software that records developmental data is built for another method and market | [12], [13] | Portage activities and rules form the data model |
| Cost is a barrier for families and centers | [20], [21]; 51.3% cite the cost of sessions (Section 3.1) | One shared platform for many centers; the cost model is still to be decided |

The opportunity is strengthened by the high prevalence of Down syndrome reported in Egyptian studies [10], [11], and by the fact that the Portage activities are already familiar to the specialists, so no retraining in a new method is needed.

## 2.4 Project Positioning and SWOT Analysis

Trisomy is positioned as a Portage-specific, Arabic-first platform that a small center can adopt without changing its method, and that brings the family into the same plan. It does not try to replace the international practice-management products or to become a general content library for children. The planned model is software as a service: one installation hosts many centers, the platform owner creates each center, and the center pays per active specialist or a flat fee (not decided yet). A guest mode lets a center explore the product with sample data before it signs up.

TABLE: SWOT analysis
| Category | Points |
|---|---|
| Strengths | Built around the Portage guide; stopping rule enforced on the server; errors report linked to a weekly home plan that the family follows and the specialist confirms; two-month cycle and weekly sessions built in; Arabic first; one code base for phones, tablets, the web and Windows; AI drafts always reviewed by a person |
| Weaknesses | Not yet evaluated with real centers and families; no push notifications or reminders; assessment limited to Part 1 of the guide (up to 36 months); AI content tested only with the built-in test provider; PDF import awaiting an extra package |
| Opportunities | Many small centers with no dedicated software; NGOs with several branches; strong demand from mothers for assessment-based, specialist-connected tools (Section 3.1); shortage of suitable Arabic content; extension to Part 2 of the guide |
| Threats | Licensing of the Portage material; privacy regulations for health data; families with limited internet access or digital skills; cost of the AI service and dependence on an external provider |

The SWOT analysis suggests two priorities. The first is a pilot with a real center, which addresses the largest weakness (no real-world evaluation) and tests the strongest opportunity (the demand shown by the survey). The second is to keep the platform cheap and light enough for small centers and families with limited internet access, which means sharing one installation and using AI only where a person reviews the result.
