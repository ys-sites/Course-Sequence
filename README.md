# Course Sequence — Mohamed's Concordia IE Plan

An interactive schedule builder for Concordia Industrial Engineering — build your own
timetable, semester by semester, from Fall 2027 to Winter 2031, on a 4-year path to
graduation (with Fall 2030 / Winter 2031 as overflow).

**Repo:** [ys-sites/Course-Sequence](https://github.com/ys-sites/Course-Sequence) (branch `main`).
**Live site:** coming — the repo will be linked to Vercel after the first push (see "Deploy to Vercel" below).

## Open it

No build step, no server needed. Just open `index.html` in a browser (double-click it),
or serve the folder locally:

```bash
cd graduation-plan
python3 -m http.server 8000
# then open http://localhost:8000
```

Your placements are saved in your browser's localStorage only. Nothing is enrolled,
saved, or sent anywhere — planning only.

## How it works

- **Pick a semester** (Fall 2027 → Winter 2031; the last two are overflow).
- **Click a class bubble** to see all its sections — teacher face, Rate My Professors
  rating badge, days/times, online tag.
- **Click a section** to place it on the weekly grid. Click a grid block to select it,
  or remove it.
- **Overlaps are allowed** — if two classes land on the same time, both stay visible
  side by side so you can see the clash.
- **Alternatives panel** (right side) shows the selected class's other sections that do
  NOT overlap anything on your grid — click one to swap it in.
- **Load recommended** fills the semester with the system's balanced path (max 5 classes,
  difficulty spread out). **Clear** empties the grid.
- **Counter** shows `n/5 classes` — a 6th class is refused with a warning.
- **Best teacher over mosque**: if the best teacher's section clashes with mosque time
  (Mon–Thu 5:30–8:00 PM), it is still offered and flagged with a red badge.
- **Workload colours**: green = lighter, yellow = medium, red = heavy. Each class has a
  `difficulty` field (`level` easy/medium/hard + score 1–5 + why + source). The tags
  are **first-pass estimates** for now (RMP difficulty + course reputation) — real
  Reddit data goes in later, see "Difficulty data — Reddit research" below.

## Data — play with it

All course/teacher data lives in readable JSON files, not minified code — the JSON
is the source of truth (same approach as the Master Video Styles site: edit the
data, re-run the build script, don't hand-edit the generated files):

- `data/catalog.json` — every semester, every eligible class, its sections
  (teachers, days/times, online), `difficulty` tags, prerequisites, and the
  recommended path per semester. Edit it in any text editor to change times,
  teachers or add a class. It was built by `data/build_catalog.py` (sequence PDF
  + Concordia course pages + RMP) — re-run that script to rebuild the catalog
  from its sources.
- `data/teachers.json` — teacher names, courses, RMP ratings, RMP profile links,
  and local photo paths.
- `data/catalog.js` and `data/teachers.js` — generated wrappers the site loads
  (`window.PLAN_CATALOG` / `window.PLAN_TEACHERS`). Regenerate them after editing
  the JSON: `python3 scripts/build_data.py` (from the repo root).
- `images/` — teacher photos (local files only, no hotlinks). Where no public photo
  exists, the site shows an initials circle instead — never a wrong person's photo.

## Difficulty data — Reddit research

Reddit scraping does **not** work from the environment this site was built in
(verified blocked Nov 19 and Nov 30, 2026 — 0 posts read, pages unreadable). So
every course's `difficulty` tag is a **first-pass estimate** for now
(`"source": "first-pass estimate"`, from RMP difficulty + course reputation).

To get the real Reddit data in:

1. Copy the prompt in `reddit-research-prompt.md` and paste it to another AI with
   live web access (ChatGPT, Claude, Perplexity). It asks for each course's
   difficulty (Easy/Medium/Hard + 1–5 score), hours per week, what makes it
   hard/easy, best/worst teacher mentioned, and a source thread link per row —
   with a strict rule to write "No Reddit data found" instead of guessing. It also
   asks for the real Concordia codes for the project-management, case-competition
   and entrepreneurship electives.
2. The AI returns one JSON object per course, shaped exactly like the
   `difficulty` field already in `data/catalog.json`:
   `level`, `score`, `hoursPerWeek`, `why`, `source`, `sourceUrl`, `bestTeacher`,
   `worstTeacher`. Paste each object over that course's `difficulty` object in
   `data/catalog.json` (field names must match exactly).
3. Regenerate the site data: `python3 scripts/build_data.py`.
4. Reload `index.html` — the new tags, scores and source links show on the class
   bubbles and in each class's section panel. Courses whose `source` is `"reddit"`
   show the thread link; courses still on `"first-pass estimate"` stay labelled
   as estimates.

## Honesty note

Fall 2027 and later timetables and teachers are **not published yet**. Every time and
teacher in the data is an estimate from the 2026–27 pattern, marked with `*`.
Where a teacher is not published yet, the data says `"Not yet known"`. Re-check
everything when each term's timetable opens.

## Deploy to Vercel

This folder is a plain static site — no framework, no build. It is the repo root of
[ys-sites/Course-Sequence](https://github.com/ys-sites/Course-Sequence).

1. Push this folder to `ys-sites/Course-Sequence` (branch `main`).
2. On Vercel: **Add New → Project → Import** the repo. Framework preset: **Other**.
   No build command, no output directory change (root is the site).
3. Deploy. Every push to `main` redeploys automatically.

## Structure

```
graduation-plan/
├── index.html               # landing + builder + teachers + rules
├── styles.css               # light theme
├── app.js                   # builder logic (grid, overlaps, alternatives, storage)
├── vercel.json              # security headers for the Vercel deploy
├── reddit-research-prompt.md # copy-paste prompt for the Reddit difficulty research
├── AGENTS.md                # agent instructions: data flow, rules, privacy
├── teacher-list.md          # researched teacher list (grouped by course, with sources)
├── context/                 # planning context (read before changing the plan)
│   ├── student-profile.md   # who he is, weekly blocks, advisor
│   ├── courses-completed.md # done + in progress
│   ├── winter-2027-status.md# Winter 2027 enrolment, waitlists, advisor thread
│   ├── ie-sequence.md       # term availability, recommended path, corrections
│   ├── teachers.md          # where teacher data lives, gaps
│   ├── rules.md             # his hard rules
│   └── goals.md             # degree, certifications, conferences
├── scripts/
│   └── build_data.py        # regenerates data/*.js from data/*.json
├── data/
│   ├── catalog.json         # generated from build_catalog.py — do not hand-edit
│   ├── catalog.js           # generated from catalog.json — do not hand-edit
│   ├── build_catalog.py     # source of truth + verifier that produced catalog.json
│   ├── course-table-2026-27.md # official course table (credits, prereqs, terms)
│   ├── teachers.json        # source of truth: teachers, RMP ratings/links, photos
│   └── teachers.js          # generated from teachers.json — do not hand-edit
├── images/                  # teacher photos (local)
└── README.md                # this file
```

## Sources

- IE sequence PDF (September-Entry Co-op Industrial, Concordia)
- Fall 2026 / Winter 2027 class data (public class search, VSB, Student Centre)
- Rate My Professors (ratings checked Nov 30, 2026)
- Reddit r/Concordia — research pending (see `reddit-research-prompt.md`); current
  difficulty tags are first-pass estimates from RMP difficulty + course reputation
