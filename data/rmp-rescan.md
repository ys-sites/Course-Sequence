# RMP rescan + other rating sites — Nov 30, 2026

Rescan of the 15 teachers who had no Rate My Professors rating on the
Course-Sequence site, plus a search of other professor-rating sites for
student opinions on their teaching. Branch: `rmp-rescan`. Checked
Nov 30, 2026 (RMP pages crawled live Dec 1, 2026 ~00:55–01:00 UTC).

## Result summary

- **RMP ratings found: 9 of 15** (was 58 of 73 teachers with RMP ratings site-wide; now **67 of 73**).
- **RMP profile exists but 0 ratings: 2** (Jiang, Yaakoubi).
- **Confirmed no RMP profile: 4** (Longman, Morris, Ozek Gunyel, Schettini).
- **`reviews` field added for 5 teachers** (genuine teaching evidence only;
  see "Other rating sites" below). Course-level aggregates that cannot be
  attributed to one teacher were NOT recorded as reviews.

## Method

- At least 5 independent passes per teacher (6–8 for the confirmed-none).
- Concordia's RMP school ID is **18443**. RMP search URL:
  `https://www.ratemyprofessors.com/search/professors/18443?q=<name>`.
- RMP quirk: the search page often says "No professors with X at Concordia
  University" yet lists a Concordia-labelled card under "other schools" —
  that card DOES count. Quality numbers come from the search cards (profile
  pages omit the big overall-quality number); profile pages were opened to
  confirm identity/courses and get the profile URL.
- RMP ratings are per-TEACHER, not per-course: a rating from any course the
  teacher teaches counts.
- Other sites checked: RateMyTeachers (full 268-teacher Concordia listing),
  Uloop, Koofers, StudentsReview, Niche, Reddit r/Concordia, Concordia
  forums, CourseHero/StuDocu, CollegeClassReviews, GradNova. Research pages
  (Google Scholar, CVs, publications) were skipped, except where a CV
  summarised official course evaluations (Yaakoubi — labelled as such).

## RMP — found (9)

| Teacher | RMP | Ratings | Would take again | Difficulty | Profile |
|---|---|---|---|---|---|
| Alireza Haghighatmamaghani | 3.0 | 12 | 54% | 3.4 | https://www.ratemyprofessors.com/professor/3051790 |
| Amar Sabih | 4.1 | 70 | 71% | 2.9 | https://www.ratemyprofessors.com/professor/793896 |
| Stuart MacMillan | 4.9 | 23 | 100% | 2.1 | https://www.ratemyprofessors.com/professor/2219119 |
| Govind Gopakumar | 4.3 | 23 | 94% | 1.8 | https://www.ratemyprofessors.com/professor/1417670 |
| Krzysztof Dzieciolowski | 2.0 | 30 | 32% | 4.0 | https://www.ratemyprofessors.com/professor/858262 |
| François Tardy | 2.6 | 62 | 38% | 3.5 | https://www.ratemyprofessors.com/professor/2092484 |
| Sorin Voiculescu | 3.0 | 54 | 51% | 4.2 | https://www.ratemyprofessors.com/professor/2310999 |
| Gerard Gouw | 1.8 | 47 | 15% | 3.7 | https://www.ratemyprofessors.com/professor/237798 |
| Onur Kuzgunkaya | 2.7 | 28 | 34% | 4.3 | https://www.ratemyprofessors.com/professor/1270382 |

Notes per teacher:

- **Haghighatmamaghani** — RMP lists him as "Alireza Haghighat Mamaghani"
  (spaced surname; why the first pass missed him). Courses on profile:
  ENGR202, BCEE231, BLDG 6611. Two smaller duplicate profiles exist
  (2.5/2 ratings "mamagahni" typo; 1.8/4 ratings "Alireza Mamaghani") —
  the 12-rating profile is canonical.
- **Sabih** — McGill profile (Engineering, McGill University). Same person:
  teaches at both Concordia MIAE and McGill Mech Eng; profile includes a
  Concordia MIAE211 rating dated Nov 19, 2025. Reviews are polarised
  (several 5.0s praising his design teaching, several 1.0s calling exams
  much harder than classwork, tough grader, lecture heavy).
- **MacMillan** — Lecturer, Centre for Engineering in Society. Courses:
  ENCS282, ENCS5721, ENCS6201, ENCS6721. Reviews uniformly 5.0 quality:
  "best professor you can ever ask for", "one of the best experiences",
  clear grading criteria, good feedback, caring. Also holds a Gina Cody
  Award for Teaching Excellence (Sustained Excellence in Teaching).
- **Gopakumar** — Professor and Chair, Centre for Engineering in Society.
  All visible ratings are for ENGR 201 (online): "easy class but so
  boring, he just reads the slides word for word"; several note they never
  interacted with him because the course is online — ratings are largely
  of the course/material. A different Govind Gopakumar (Environmental
  Studies, Cal State Sacramento, 1 rating) was excluded.
- **Dzieciolowski** — Statistics, Concordia (JMSB Supply Chain & Business
  Technology Management, part-time; PhD Statistics Queen's 1992). Courses:
  BSTA 450/455/445, MBA 643. Recent reviews uniformly 1.0 quality /
  5.0 difficulty, citing harsh grading. Also holds a 2025 SAS Educator
  Award (see reviews field).
- **Tardy** — Engineering, Concordia. Courses: MIAE211, MECH211. A duplicate
  1-rating profile exists (2.0, ENGR301, Dec 21 2023,
  https://www.ratemyprofessors.com/professor/2972651) — the 62-rating
  profile is canonical.
- **Voiculescu** — Industrial Engineering, Concordia (Lecturer, MIAE).
  Courses: ENGR368, MECH368, INDU410, INDU6391. NOT Sorin P. Voinigescu
  (U of T ECE) — different person, never used. Ioana Voiculescu (Contra
  Costa College / CCNY math) also excluded.
- **Gouw** — Engineering, Concordia (Professor Emeritus, MIAE; reviews say
  he headed the MEng in Industrial Engineering). Courses: INDU412,
  INDU6411 (plus one review filed under free-text label "HUMANMECH").
- **Kuzgunkaya** — Industrial Engineering, Concordia (joined 2008, PhD
  Windsor 2007). Courses: INDU423, INDU6211 — matches his Concordia bio
  exactly. Also holds a 2025-26 Gina Cody Award for Teaching Excellence
  (Leadership and Innovation in Teaching).

## RMP — profile exists, 0 ratings (2)

- **Yijing Jiang** — https://www.ratemyprofessors.com/professor/2932934
  ("Yijing Jiang at Concordia University - JMSB", Management). 0 ratings,
  so `rmp` stays null; `rmpUrl` is set so her photo links to the profile.
  Assistant Professor, Accountancy (JMSB). Note: her Concordia faculty
  profile lists MBA 649; her ACCO 220 Winter 2027 assignment comes from
  the live Student Centre check, not her faculty page.
- **Yassine Yaakoubi** — https://www.ratemyprofessors.com/professor/3159700
  (Engineering, Concordia). 0 ratings; `rmp` stays null, `rmpUrl` set.
  Other schools checked (McGill postdoc, Polytechnique Montréal PhD) — no
  RMP profile there either.

## RMP — confirmed none (4)

- **Madelaine Longman** — 8 passes. No profile at Concordia, Dalhousie
  (English sessional, ENGL 3311 Fall 2026) or McGill; "Madeleine" variant
  checked; surname-only "Longman" search (24 site-wide) shows none of
  hers. Flag-page IDs 166183 (Jennifer Myers, UNC Wilmington) and 3159489
  (Lauren Shipp, UC San Diego) are other people — rejected.
- **Rachel Ann Morris** — 6 passes. No profile at Concordia or NC State
  (PhD summer 2025). Rejected lookalikes: 2457611 Rachel Morris,
  Champlain College (CEGEP) Humanities 4.3/8 ratings; 2284059 Rachel
  Morris, Michigan State 19 ratings (courses BLD 204/456, MGI 365);
  2257453 is Rebecca Morris (wrong first name); 1863583 Rachel Morrison
  (different surname). Concordia Math & Stats postdoc since Sep 2025;
  only began teaching Fall 2026 (ENGR 213 X), so the absence is
  unsurprising.
- **Filiz Ozek Gunyel** — 6 passes. No profile under any name variant;
  surname "Gunyel" has zero RMP professors site-wide. Full-Time Faculty
  (LTA), Centre for Engineering in Society; first taught Concordia
  Fall 2025 (ENCS 282).
- **Tommaso Schettini** — 6 passes. Only 3 Schettinis exist on all of RMP
  (Nicholas CUNY, Glauco Fordham, Ruth Pepperdine) — no Tommaso. No RMP
  profile at Politecnico di Milano either (minimal Italian coverage).
  "Vincenzo Schettini" (Italian physics YouTuber) is a different person
  — never used.

## Other rating sites — `reviews` field (5 teachers)

Only sources with real teaching evidence are recorded in
`data/teachers.json` (`reviews`: [{source, summary, url}]). Each summary
states honestly whether the source is student opinion or institutional
recognition.

- **Yassine Yaakoubi** — Concordia course evaluations (via his CV):
  self-reported summary of official 2025-26 evaluations (5 sections,
  91 respondents, means ~1.83–2.21 where 1 is best); students praised
  clarity, engagement, detailed feedback, real-world application. Not
  verbatim student comments.
  https://yaakoubi.github.io/files/CV/Yaakoubi_CV.pdf
- **Amar Sabih** — (1) McGill Reporter teaching profile (2011): short
  cell-phone videos explaining lab equipment before labs, spoken audio
  feedback instead of written comments; "more human interaction".
  https://reporter.mcgill.ca/new-technology-brings-human-touch-to-teaching/
  (2) Wighton Fellowship 2015: national award for exceptional, innovative
  instruction of lab-based undergraduate engineering courses.
  https://uwaterloo.ca/sandford-fleming-foundation/wighton-fellowship
  His RateMyTeachers McGill page exists with 0 reviews (not recorded as
  a review).
- **Onur Kuzgunkaya** — Gina Cody Award for Teaching Excellence,
  Leadership and Innovation in Teaching.
  http://www.concordia.ca/ginacody/about/awards/teaching-excellence.html
- **Stuart MacMillan** — Gina Cody Award for Teaching Excellence,
  Sustained Excellence in Teaching. Same awards page as above.
- **Krzysztof Dzieciolowski** — SAS Educator Award 2025, for dedication
  to students and leadership in SAS/AI/data education.
  https://www.sas.com/en_us/news/press-releases/2025/april/2025-global-educators.html
  His RateMyTeachers Concordia page exists with 0 reviews
  (https://ratemyteachers.com/ca/quebec/montreal/concordia-university/krzysztof-dzieciolowski
  — "Be the first to leave a review!"; not recorded as a review).

## Other rating sites — checked, nothing attributable

- **RateMyTeachers**: full Concordia listing (268 teachers) read end to
  end. None of the 15 appears except Dzieciolowski (0 reviews). Sabih
  appears on the McGill listing (0 reviews). Uloop's "Concordia" is
  Concordia College (Moorhead, MN) — no Montreal pages. Koofers appears
  defunct as a live ratings source; StudentsReview has no per-professor
  Concordia pages; Niche publishes only an aggregate "Professors" grade.
- **Reddit r/Concordia**: no threads naming any of the 15 (site: searches
  + per-course searches). (Reddit course-level data was already integrated
  separately — see data/reddit-notes.md.)
- **CollegeClassReviews**: publishes course-level aggregates only, with no
  per-teacher breakdown — its numbers CANNOT be attributed to an individual
  teacher, so none were recorded as reviews. For context only: MECH343
  2.1/5 (27 ratings, Tardy one of 5 teachers), BCEE464 3.1/5 (9 ratings,
  Tardy one of 4), ENGR391 3.3/5 (80 ratings, Gouw one of 18),
  McGill MECH262 3.4/5 (54 ratings, Sabih one of 8), MECH360 (Sabih one
  of several), ENGR202 2.2/5 (96 ratings — Haghighatmamaghani not even
  among the listed teachers).
- **CourseHero / StuDocu / GradNova**: only syllabi, outlines and lecture
  slides naming teachers (e.g. Schettini INDU 323 slides, Gunyel ENCS 282
  Fall 2025 syllabus, Sabih ENGR 301/371 outlines); GradNova pages are
  bare profiles with no ratings. No teaching opinions.
- **CULPA (culpa.info)**: Columbia University's review site, not Concordia
  — disregarded wherever it surfaced.
- **Nothing found at all** (no reviews, no award, no listing) for:
  Haghighatmamaghani, Jiang, Longman, Voiculescu, Gopakumar, Morris,
  Ozek Gunyel, Schettini. Gopakumar, Morris, Ozek Gunyel and Schettini
  only began teaching at Concordia recently (Fall 2025 / Fall 2026 /
  Aug 2024), which likely explains the silence.

## Data changes

- `data/teachers.json` only: `rmp` / `rmpNote` / `rmpUrl` updated for all
  15; `reviews` array added for Yaakoubi, Sabih, Kuzgunkaya, MacMillan,
  Dzieciolowski. `data/teachers.js` regenerated via
  `python3 scripts/build_data.py`. Verified: `python3 data/build_catalog.py`
  ("All checks passed") and `python3 scripts/build_data.py` (OK).
- No other files touched. NOT pushed.
