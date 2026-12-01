# IE sequence — courses, terms, recommended path

**Dated:** Nov 30, 2026.

**Sources:** the IE sequence PDF (September-Entry Co-op Industrial,
2026-27) and the official "Detailed Course Information, Industrial
Engineering 2026-27" table (transcribed in
`data/course-table-2026-27.md`). Where they conflict, the table wins.
The site's data file is the live version of all of this:
`data/build_catalog.py` (source) → `data/catalog.json` (generated).
Do not duplicate the data file here — this page is the summary and the
corrections log.

## Term availability (from the table)

- **Fall-only:** MIAE 311, MIAE 312, INDU 311, INDU 320, INDU 321,
  INDU 324, INDU 330, INDU 410, INDU 412, INDU 421, INDU 423, INDU 475,
  INDU 490.
- **Winter-only:** INDU 342, INDU 371, INDU 372, INDU 424, INDU 431,
  INDU 441, INDU 466, INDU 480, INDU 323 (Winter + Summer 1).
- **Not offered in any 2026-27 term:** INDU 411, INDU 498 (in the table,
  all term cells n/a). They are in the site as "not offered" entries with
  no sections — check before planning.
- **Dropped (do not re-add):** INDU 445 and INDU 476 do not exist in the
  2026-27 sequence.
- **200-level before 400-level** (calendar 71.10.4, and rule #1 of the
  IE 2025-26 curriculum letter): all 200-level courses required for the
  program must be completed before registering in ANY 400-level course —
  every INDU elective, BANA 478, BTM 480, ENGR 411/412, and the 400-level
  core (INDU 412, 421, 423, 490). 200-level prereqs need C- or better.
- **BANA 478 replaces BSTA 478** (current calendar §71.40.2, checked
  Dec 1, 2026). BSTA 478 no longer has a calendar entry; BANA 478 "Data
  Mining for Business Analytics" excludes students with BSTA 478 credit.
  Its JMSB prereq is "BANA 450 or equivalent" and IE students need JMSB
  permission — confirm with Sabrina that ENGR 371 counts as equivalent.
- **INDU 321 is Fall-only** per the table. An earlier read of the sequence
  PDF placed it in Winter — that was a misread. It moved to Fall 2030
  (recommended).
- The builder is Fall/Winter only. Summer terms exist in the table but are
  not scheduled in the plan.

## Recommended path (from `data/catalog.json`)

| Semester | Recommended | Credits |
|---|---|---|
| Fall 2027 | MIAE 211, ENGR 202, ENGR 311, ENGR 371, PHYS 205 | 14 |
| Winter 2028 | INDU 323, MIAE 313, ENGR 251, ENGR 301, ENCS 282 | 16 |
| Fall 2028 | MIAE 311, MIAE 312, INDU 311, INDU 320, INDU 412 | 14 |
| Winter 2029 | INDU 371, INDU 372, MIAE 380, ENGR 391 | 12 |
| Fall 2029 | INDU 324, INDU 330, INDU 421, INDU 423, INDU 490 | 19.5 |
| Winter 2030 | INDU 490 (continuation), INDU 342, INDU 441, MIAE 383, ENGR 392 | 12.5 new |
| Fall 2030 (overflow) | INDU 410, INDU 475, INDU 321 | 9 |
| Winter 2031 (overflow) | INDU 480, INDU 466, INDU 431 | 9 |

**The degree does NOT finish in Winter 2030 on this path.** The
IE electives rule (calendar §71.40.2: minimum 12 cr of electives,
including at least 3 INDU elective courses, at most one course from the
Other IE Elective list — BANA 478, BTM 480, ENGR 411, ENGR 412, MANA 300) leaves only
3 elective credits (INDU 441) done by Winter 2030; the rest spills to the
overflow terms unless a term is overloaded or a summer elective is added.
The overflow terms are 9 cr each — under the 12-credit bursary floor —
because only 6 courses remain after Winter 2030. That is a consequence of
the path, not a data error; flag it if the plan changes.

## Hard constraints

- **200-before-400 rule:** all 200-level required courses (ENGR 202,
  MIAE 211, ENCS 282) must be completed before any 400-level course.
- **INDU 490 capstone:** 6 cr, full-year. Enrol Fall 2029, finish Winter
  2030 (the Winter 2030 entry is a continuation, not a new registration).
  Needs ENGR 301 + MIAE 380 + 75 program credits, with INDU 421 as
  co-requisite. No single teacher — students work under individual faculty
  supervisors (Kaushal chairs the Capstone Design Committee).
- **ENGR 412 credit conflict:** the official 2026-27 table says 1.00 cr;
  the current calendar (§71.40.2, checked Dec 1, 2026) says 3.00 cr. The site uses 1 cr and
  flags the conflict on the course. Confirm with Sabrina before counting it.
- **ENCS 282 needs the Engineering Writing Test passed**, or ENCS 272
  with C- or higher. If he has not passed the EWT, take ENCS 272 first and
  move ENCS 282 a term later.
- **Co-op work terms are left out of the plan** (his call, Nov 30 –
  Dec 1, 2026): the builder, overview and progress tree show classes only.

## Electives he cares about

- **Six Sigma:** INDU 441 Intro to Six Sigma (Winter + Summer 2, prereq
  INDU 372, teacher Masoumeh Kazemi-Zanjani). Preps for the ASQ Yellow
  Belt but is NOT a certificate — the belt needs the separate ASQ exam.
- **Case competition:** INDU 480 (Winter-only, prereq INDU 311 + INDU 324,
  teacher Daria Terekhov, currently on leave).
- **Project management:** BTM 480 (Summer 2 / Fall / Winter). Real course,
  confirmed in the table — but IE students need JMSB permission (plus the
  200-before-400 rule). In the site it is a non-placeable entry (code
  null) with the lead "Ask Sabrina whether JMSB permission is ever granted
  to IE students." Confirmed teachers: Celso Sawaia, Raul Valverde, Anton
  Kornetskiy.
- **Entrepreneurship / how to build a business:** MANA 300 (Fall +
  Winter). Needs 60 credits + ADMI 201/202 or MANA 201 or instructor
  permission, and its Thu 5:45–8:15 PM section clashes with mosque.
  Teacher: Alexander Nejinski (per the live Winter 2027 schedule).
- **Data mining:** BANA 478 (formerly BSTA 478). Needs JMSB permission.
  Teacher: Krzysztof Dzieciolowski. Counts as an Other IE Elective — at
  most one course from that list in the degree.

## Corrections that supersede earlier notes (do not reintroduce)

These were fixed in the Nov 30, 2026 merge of `teacher-list.md` + the
course table into the site data. The 5 next-year options file
(`~/workspace/lecture-timetable/next-year-options/options.md`, built
Nov 30) still carries the old versions in its teacher guide — the site
data is newer and wins.

- ENGR 251 "Nguyen" is almost certainly **Hoi Dick Ng**. Do not transfer
  the old Nguyen RMP 2.5 / profile to him. His own RMP page was found
  Nov 30, 2026: **4.8, 23 ratings, 100% would take again** (profile
  1879208, ENGR 251 reviews) — the best-rated ENGR 251 teacher. A second
  ENGR 251 teacher, Lyes Kadem, rates 4.9 (96 ratings).
- ENGR 301 "Dziedzic" is **unverified** — do not list Rebecca Dziedzic
  for ENGR 301. The section's teacher is "not yet known".
- **Haghighatmamaghani teaches ENGR 202**, not ENGR 213/233.
- **Paradis and Akgunduz do not teach ENGR 391.** Confirmed ENGR 391
  teachers: Rolf Wuthrich, Ida Karimfazli, Ahmad Hemami.
- **Gopakumar teaches ENGR 201**, not ENGR 392. (He developed ENGR 392
  and taught it 2010–2011 — past only.)
- **Tardy teaches ENGR 301 and INDU 330**, not ENGR 251.
- **ENGR 202 has no Friday section.** All 4 sections are Thu 4:15–5:30 PM
  ×2 and Wed 5:45–7:00 PM ×2, full with full waitlists (Winter 2027).
- ENGR 245 has no publicly named teacher (the live Winter 2027 schedule
  names Rajamohan Ganesan — a live-schedule fact only).
- MIAE 383's teacher is Yaakoubi (course designer, launched Fall 2026) —
  likely the instructor, not 100% confirmed as instructor of record.
- INDU 431's teacher Doulabi is plausible but **not directly confirmed**
  by any public page, outline, or schedule.
- INDU 475 has no named instructor publicly (coordinator Bulgak retired).
- ENGR 411 / ENGR 412 / INDU 490 have **no fixed teacher** (supervised
  projects / reports).
