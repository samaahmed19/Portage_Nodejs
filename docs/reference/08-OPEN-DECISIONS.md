# 08. Open decisions (to settle with the team)

| # | Question | Options | Default if nobody decides |
|---|---|---|---|
| 1 | **What is Portage?** (idea, problem, users, main flows, supervisor requirements) | — | Blocks domain phases |
| 2 | Node framework | **NestJS 11** (proven in Ordira) · Express/Fastify plain | NestJS 11 |
| 3 | Database / ORM | **PostgreSQL + Drizzle** · PostgreSQL + Prisma · MongoDB + Mongoose | PostgreSQL + Drizzle |
| 4 | API hosting | Render/Railway + Neon · VPS Docker · MonsterASP Node | Render/Railway + Neon for the demo |
| 5 | Web hosting | Vercel · served by the API | Vercel |
| 6 | Multi-tenant? | SaaS with tenants · single organisation · marketplace + optional tenants | Decide from the description |
| 7 | Roles list | — | From the description |
| 8 | SMTP available now? | Gmail app password · Brevo/Mailgun · none (codes logged in dev) | None in dev |
| 9 | Offline sign-in on mobile? | on · off | On for mobile/desktop, off on web |
| 10 | Face login? | yes (needs camera, ML Kit, tflite packages) · no | Ask |
| 11 | Push notifications? | FCM (needs Firebase project) · in-app only | In-app + SSE first |
| 12 | Maps? | flutter_map + OSM (free) · Google Maps (key + billing) | OSM if needed |
| 13 | Payments? | Paymob · Fawry · Stripe · none | None until needed |
| 14 | PDF in Node (Arabic RTL) | pdfmake + reshaping · headless Chromium | Try pdfmake; fall back to Chromium |
| 15 | File storage | local disk behind `FileStore` · S3-compatible (R2/Supabase Storage) | Local now, S3 later (free hosts have ephemeral disks, so S3 sooner if on PaaS) |
| 16 | SMS / WhatsApp OTP provider | — | Dev console fallback |
| 17 | Brand | "Amer And Mannona Apps · +201011245647" footer as in earlier projects? Team names on the book cover? | Ask |
| 18 | Graduation deliverables | Book (docx ~140 pages), presentation, viva Q&A, HTML guides | Planned at the end, updated each phase |
