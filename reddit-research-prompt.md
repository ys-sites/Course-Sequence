# Reddit difficulty research — copy-paste prompt

Mohamed: paste everything below to another AI (one with live web access, e.g. ChatGPT,
Claude, or Perplexity) to research how hard each Industrial Engineering course at
Concordia actually is, from what students say on Reddit. The results paste straight
back into this repo's data file — see "How to paste the results in" at the bottom.

---

## The prompt (copy from here)

I am a Concordia University Industrial Engineering student (started Fall 2026).
Research the workload difficulty of each course below from Reddit, mainly
r/Concordia. Use posts from the last 3 years where possible.

COURSES — use the course list in this repo's `data/catalog.json` if you can see it.
If you cannot see that file, use this list, plus any other IE core course from the
Concordia Industrial Engineering sequence (September-Entry Co-op Industrial):
MIAE 211, MIAE 313, ENGR 202, ENGR 251, ENGR 301, ENGR 311, ENGR 371, ENGR 391,
ENGR 392, ENGR 411, ENGR 412, ENCS 282, INDU 323, INDU 371, INDU 372, INDU 431,
INDU 441, MIAE 380, MIAE 383, ACCO 220, ENGR 201, ENGR 233, ENGR 245, PHYS 205.

For EACH course, find:

1. Difficulty: Easy, Medium, or Hard
2. Difficulty score: 1–5 (1 = easiest, 5 = hardest)
3. Hours per week: realistic total (lectures + labs + assignments + studying)
4. What makes it hard or easy: one sentence (e.g. heavy weekly labs, brutal
   midterms, light readings, easy assignments)
5. Best teacher mentioned on Reddit for this course (name, if students agree)
6. Worst teacher mentioned on Reddit for this course (name, if students agree)
7. Source thread link: one real, clickable Reddit thread link per course

STRICT RULES — do not break these:

- If you cannot find real Reddit discussion for a course, write exactly
  "No Reddit data found" for that row. Do NOT guess, do NOT extrapolate from a
  different course, and do NOT invent a thread link.
- Every source link must be a real thread you actually found. If you cannot give
  a real clickable link, write "No Reddit data found" instead.
- If students disagree, say so in one line (e.g. "mixed — some say easy, some
  say the labs are heavy") and give the score that matches the majority.
- A teacher counts as "best" or "worst" only if multiple students say so. One
  single comment is not enough — write "No Reddit data found" instead.

ALSO RESEARCH — elective course codes (do not guess these):

Concordia's real course codes for:
a. a project-management course
b. a case-competition course (a course built around case competitions)
c. an entrepreneurship / how-to-build-a-business course

For each one, give the real course code, the full course title, which department
offers it, and a link to the Concordia course page or calendar entry that proves
it. If you cannot confirm a code, write "not confirmed" and give your best lead
(a course page or calendar section to check) — do not invent a code.

## Output format

First, a Markdown table with one row per course:

| Course | Difficulty | Score 1–5 | Hours/week | What makes it hard/easy | Best teacher | Worst teacher | Source thread |

Then, a JSON block I can paste directly into my site's data file — one object per
course, exactly in this shape (copy the field names exactly, use null where you
have no data):

```json
"PHYS 205": {
  "level": "hard",
  "score": 4,
  "hoursPerWeek": 10,
  "why": "Hard problem sets, heavy assignments",
  "source": "reddit",
  "sourceUrl": "https://www.reddit.com/r/Concordia/comments/xxxxxx/...",
  "bestTeacher": "Name or null",
  "worstTeacher": "Name or null"
}
```

Rules for the JSON: "level" is only "easy", "medium" or "hard". "score" is 1–5.
"source" is "reddit" when you found a real thread, otherwise "first-pass estimate"
with "sourceUrl": null. "hoursPerWeek" is a number, or null if unknown — never
invent a number. "why" is one sentence. If a course has no Reddit data at all,
return it with "level" and "score" as your best first-pass estimate, "source":
"first-pass estimate", "sourceUrl": null, and say so in the table.

Then a short section with the three elective codes (a, b, c) and their proof links.

---

## How to paste the results in

1. Open `data/catalog.json` in this repo.
2. For each course, replace its whole `"difficulty"` object with the JSON object
   the AI returned for that course. (Field names must match exactly: `level`,
   `score`, `hoursPerWeek`, `why`, `source`, `sourceUrl`, `bestTeacher`,
   `worstTeacher`.)
3. If the AI confirmed a real code for the project-management, case-competition
   or entrepreneurship elective, add that course to the right semester in
   `data/catalog.json` (or tell the site builder and it will be added).
4. Regenerate the site's data file: `python3 scripts/build_data.py`
   (from the repo root — it rebuilds `data/catalog.js` and `data/teachers.js`
   from the JSON files).
5. Reload `index.html` — the new difficulty tags, scores and source links show
   on the class bubbles and in each class's section panel.

## Why this file exists

Scraping Reddit does not work from the environment this site was built in
(verified blocked Nov 19 and Nov 30, 2026 — 0 posts read, pages unreadable).
So the site's difficulty tags are first-pass estimates for now (Rate My
Professors difficulty + course reputation), marked `"source": "first-pass
estimate"`. This prompt is how the real Reddit data gets in later.

---

# Part 2 — Teacher research prompt

Same idea as Part 1, but for TEACHERS instead of courses. Paste everything
below to another AI with live web access.

## The prompt (copy from here)

Research Concordia Industrial Engineering teachers on Reddit r/Concordia, course by course. I need an accurate map of which teacher teaches which course, and what students say about each teacher.

Work through these courses one by one: ENGR 201, ENGR 202, ENGR 213, ENGR 233, ENGR 245, ENGR 251, ENGR 301, ENGR 311, ENGR 371, ENGR 391, ENGR 392, ENGR 411, ENGR 412, ENCS 282, MIAE 211, MIAE 221, MIAE 215, MIAE 313, MIAE 311, MIAE 380, MIAE 383, INDU 211, INDU 320, INDU 321, INDU 323, INDU 324, INDU 371, INDU 372, INDU 441, ACCO 220, PHYS 205, BANA 478, BTM 480, MANA 300.

Teachers I already know about (use these as starting points and verify each one, and add any teacher you find who is missing):

- ENGR 201: Govind Gopakumar (confirmed)
- ENGR 202: Ivan Kantor, Jaehoon Hwang, Alireza Haghighatmamaghani, Radu Zmeureanu (confirmed); Rahim Tadayon, Maria Elektorowicz (past)
- ENGR 213: Alexey Kokotov, Rachel Ann Morris, Alexandre Paradis, Sam Eskandarian (confirmed)
- ENGR 233: Alireza (Ali) Nazemi, Alexandre Paradis (confirmed); Tristan Freiberg (past)
- ENGR 245: no publicly named teacher (Rajamohan Ganesan teaches the Winter 2027 section per the live class schedule, but no public source confirms him for this course)
- ENGR 251: Ida Karimfazli, Hoi Dick Ng, Lyes Kadem (confirmed); Zhibin Ye, Ibrahim Hassan (past)
- ENGR 301: Ketra Schmitt, Fuzhan Nasiri, Sang Hyeok Han, Adel M. Hanna, François Tardy (confirmed); Saleh Abu Dabous, Amar Sabih (past)
- ENGR 311: Pierre Gauthier, Alexandre Paradis, Nabil Esmail (confirmed); Chun-Yi Su, Wenfang Xie, Sam Eskandarian (past)
- ENGR 371: Ivan Kantor, Makbule Kandakoglu, Hassan Rivaz, Sam Eskandarian (confirmed)
- ENGR 391: Rolf Wuthrich, Ida Karimfazli, Ahmad Hemami (confirmed); Wenfang Xie (past)
- ENGR 392: Peter Graham, Herve Robert Horner, Michiko Aramaki (confirmed); Pierre Ouellet (past)
- ENGR 411 / ENGR 412: no fixed teacher — supervised individual projects (example ENGR 412 supervisor: Susan Liscouët-Hanke)
- ENCS 282: Stuart James MacMillan, Bruno Grenier, Bassel Atallah, Emily Follett-Campbell, Filiz Ozek Gunyel, Pakize Uludag, M. Silas, Madelaine Longman, Hany Gomaa (confirmed); Myra Bloom, Kamal W. Fox, Ken Grimes (past)
- MIAE 211: Wael Saleh, Amar Sabih (confirmed)
- MIAE 215: Brandon Gordon, Hamid Taghavifar, Ted Obuchowicz (confirmed)
- MIAE 221: Mamoun Medraj (only teacher found)
- MIAE 311: Rocco Portaro, Michael Rembacz, Muthukumaran Packirisamy (confirmed)
- MIAE 312: no publicly named teacher
- MIAE 313: Suraj Joshi, Sam Eskandarian, Wael Saleh, Hany Gomaa (confirmed)
- MIAE 380: Ashok Kaushal (confirmed); Gabriel Taraboulsi (past)
- MIAE 383: Yassine Yaakoubi (course designer, likely instructor — not 100% confirmed)
- INDU 311: Ali Akgunduz (confirmed); Fantahun M. Defersha (past); Kudret Demirli (unconfirmed lead, do not list as confirmed)
- INDU 320: Kudret Demirli (only teacher found)
- INDU 321: Kudret Demirli, Ali Akgunduz (confirmed)
- INDU 323: Claudio Contardo, Tommaso Schettini (confirmed); Ivan Contreras, Fantahun M. Defersha, Kudret Demirli (past)
- INDU 324: Masoumeh Kazemi-Zanjani (only current teacher found)
- INDU 330: François Tardy (only teacher found)
- INDU 372: Mingyuan Chen (confirmed); Kudret Demirli, Anjali Awasthi (past); Sam Eskandarian (possible, not confirmed)
- INDU 411: Amar Sabih, Ali Akgunduz (confirmed; course not offered in any 2026-27 term per the official table)
- INDU 421: Andrea Schiffauerova, Ali Akgunduz, Makbule Kandakoglu (confirmed)
- INDU 423: Onur Kuzgunkaya (only teacher found)
- INDU 431: Hossein Hashemi Doulabi (plausible, NOT directly confirmed publicly)
- INDU 441: Masoumeh Kazemi-Zanjani (confirmed)
- INDU 466: Makbule Kandakoglu, Onur Kuzgunkaya (confirmed)
- INDU 475: no named instructor found publicly (coordinator Akif Asil Bulgak is retired)
- INDU 480: Daria Terekhov (confirmed, currently on leave)
- INDU 490: no single teacher — supervised capstone (supervisor varies by team)
- ACCO 220: Jonathan Schacter (confirmed); Yijing Jiang (teaches the Winter 2027 section per the live class schedule, but no public source confirms her for this course)
- PHYS 205: Georges Abi-Nader (online section, confirmed); in-person section teacher not found publicly
- BSTA 478: Krzysztof Dzieciolowski (confirmed) — the code is BSTA 478, not BTM 478
- BTM 480: Celso Sawaia, Raul Valverde, Anton Kornetskiy (confirmed)
- MANA 300: Alexander Nejinski (teaches the Winter 2027 section per the live class schedule, but no public source confirms him for this course)
- BTM 200: Raul Valverde, Joe Abou Jaoude (confirmed, eConcordia); Raafat Saade (past)

Do NOT list these (corrections to older lists): Rebecca Dziedzic for ENGR 301 (unverified — she exists at Concordia but no public source links her to ENGR 301); "Nguyen" for ENGR 251 (almost certainly a confusion with Hoi Dick Ng); Ali Akgunduz for ENGR 213 (not verified); Alireza Haghighatmamaghani for ENGR 213 or ENGR 233 (he teaches ENGR 202); John Hadjinicolaou (aggregator listing only, no Concordia source).

For each course, search r/Concordia and Google with site:reddit.com/r/Concordia plus the course code and the teacher name together, for example "ENGR 251 Nguyen reddit". For every teacher you confirm for a course, record: teacher name, course code, program and department they teach in, what students say about their teaching in two short points, rating from students (Good, Mixed, or Bad), and the best Reddit thread link.

Return one table, grouped by course, with these columns: Course code, Teacher name, Program / department, What students say (two short points), Rating (Good, Mixed, or Bad), Reddit thread link.

Rules: only list a teacher under a course if you found a real post that connects that teacher to that course, and include the link. If you cannot confirm a teacher for a course, write Not confirmed instead of guessing. If you cannot find anything for a teacher, write No Reddit data found. Do not invent teachers, courses, or quotes.

## How to paste the results in

1. Open `data/teachers.json` in this repo.
2. For each teacher the AI confirmed: if they are already in the file, add any NEW
   course codes to their `"courses"` list (do not remove existing ones). If they
   are NOT in the file, add a full entry: `"name"`, `"courses"` (from the AI),
   `"rmp": null`, `"rmpNote": null`, `"rmpUrl": null`, `"photo": null` — RMP and
   photo stay null until they are verified from Rate My Professors / a public
   Concordia page, never from Reddit alone.
3. Keep the AI's "what students say" text with the teacher's entry as a research
   note (for now, in the entry's notes — the site does not display Reddit quotes
   yet; if you want them shown on teacher cards, that needs a small site change).
4. Regenerate the site data: `python3 scripts/build_data.py`.
5. Reload `index.html` — new teachers and new course assignments show in the
   builder's section panels and on the teachers page.
