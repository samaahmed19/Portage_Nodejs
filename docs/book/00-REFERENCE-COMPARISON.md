# Graduation book: template and reference books compared

Every file was opened (text extracted, fonts listed, pages rendered and looked at). The **college template has the highest
priority** for cover, fonts, margins, numbering and the order of the first pages; the earlier books set the depth, not the text.
Nothing (sentences or figures) is copied from them.

## Files
| # | File | Project | Pages | Paper |
|---|---|---|---|---|
| T | `templete_..Graduation_Project.....Zain_.docx` | **College template**, October 6 University, Faculty of Information Systems and Computer Science | 36 (rendered) | Letter |
| 1 | `CS_Gawda_Book_Latest.pdf` | CS Gawda System (our team's last book), 2026/2027 | 143 | Letter |
| 2 | `Book_Final.pdf` | Deaf Assistant, 2025 (LaTeX) | 126 | A4 |
| 3 | `Grd_2025.pdf` | ConstructEye, 2025/2026 | 182 | Letter |
| 4 | `V3_DOC.pdf` | Smile Analysis, Canadian International College (another college) | 67 | Letter |

## Comparison
| Item | Template (T) | CS Gawda (1) | Deaf Assistant (2) | ConstructEye (3) | CIC (4) |
|---|---|---|---|---|---|
| Cover | Two logos (university left, faculty right), "Graduation Project", title line, "Prepared by" names + department (CS/IS), Supervised by Dr., Co-Supervised by Eng., academic year; **double page border** | Same logos, university + faculty names, title + subtitle, team **table** (No., Name, ID, Department), supervisors, year | Same logos, title, subtitle, team table, supervisors, year | Same logos, year, title, team table, 4 supervisors | Different college |
| Front matter order | Acknowledgment → Table of Contents → Abstract → List of Abbreviations → List of Figures | Acknowledgment → ToC → Abstract → Abbreviations → Figures → **Tables** | Acknowledgment → Abstract → Abbreviations → Figures | Acknowledgement → ToC → Abstract → Abbreviations → Figures | adds List of Tables |
| Divider pages | **Yes**: a page with only the big title before each front-matter section and each chapter | No | No | Yes ("Chapter one / Introduction") | No |
| Page numbers | Roman (i, ii…) in front matter, Arabic from Chapter 1, centred footer | Arabic, centred; header "Graduation Project 2026 / 2027 \| CS Gawda System" | Header + footer lines | "Page \| n" footer | Plain |
| Page border | Double line, all pages | None | None | Single line | None |
| Font | **Times New Roman** (theme "majorBidi"); body 15–16 pt in the template text; headings bold, H2 20 pt | Times-like serif ~11–12 pt, justified | Computer Modern | Aptos/Arial body, Times headings | Times New Roman |
| Margins | **1 inch all sides**, Letter | ~1 inch, Letter | LaTeX A4 | ~1 inch | ~1 inch |
| Chapters | 1 Introduction (summary, key features, objectives, stakeholders, problems & solutions); 2 Literature Review; 3 Design and Methodology (requirements, process model, FR, users, user stories, system models); References | 7 chapters: Introduction, Literature Review, Market Research, System Analysis and Design, Implementation, Testing and Evaluation, Conclusion and Future Work; References; Appendix A API | 6 chapters + 6 appendices | 5 chapters + references | 7 chapters |
| Diagrams | DFD (context, L1, L2), use-case, sequence (login), class, activity, ERD, scheme, system design, incremental process model | **39 figures**: use-case per role, class ×3, sequence ×6, activity ×4, state ×3, DFD L0/L1/L2, ERD ×5, architecture, layers, client, deployment, SaaS | Use-case, class, activity, sequence, DFD L0/L1, EERD, screenshots | Design patterns ×8, use-case, sequence ×4, ERD, schema, class, activity ×5, DFD ×6, screenshots | Mostly model results |
| Figure numbering | "Fig. 3.1" per chapter | "Figure 4.1:" per chapter, caption below | "4.1" | "Figure 3.6.2.1" (by section) | "Table 1" |
| Tables | None in template | 36 tables, navy header row, numbered "Table 4.1:" above, test cases T-01… | Few | Few | Blue header |
| References | Section exists, no style | IEEE-like numbered [1]…, author. "title." URL | Numbered | IEEE | Numbered |
| Appendices | None | A: API catalogue | A–F | None | None |

## Decisions for the Smart Portage book (defaults; say if you want otherwise)
1. **Format = template:** Letter, 1-inch margins, Times New Roman, double page border, cover with the two logos taken from the
   template file, divider page before each front-matter section and chapter, Roman then Arabic page numbers, "Fig. n.m" captions.
   Body text 12 pt with 1.15 spacing (the template's 15–16 pt placeholder text would make a 300-page book); headings as the template.
2. **Content depth = CS Gawda + master prompt:** 7 chapters (Introduction, Literature Review, Market Research, System Analysis and
   Design, Implementation, Testing and Evaluation, Conclusion and Future Work), References (IEEE style), Appendices (API catalogue,
   default data, glossary). The template's chapter 3 "Design and Methodology" becomes chapters 4 (analysis and design) and keeps its
   sub-order: requirements and analysis → software process model → functional requirements → system users → user stories → system models.
3. **Front matter** = template order + List of Tables (CS Gawda), all with real page numbers (PAGEREF).
4. **Diagrams:** every type in the template plus state, deployment and architecture (CS Gawda level), PNG 2x + Mermaid sources.
5. Running header like CS Gawda ("Graduation Project 2026 / 2027 | Smart Portage") inside the border; **no brand footer** (team decision, 2026-11-28). Cover data: `COVER.md`.
