# Course Sequence — Mohamed's Concordia IE Plan

An interactive schedule builder for Concordia Industrial Engineering — build your own
timetable, semester by semester, from Fall 2027 to Winter 2031, on a 4-year path to
graduation (with Fall 2030 / Winter 2031 as overflow).

**Repo:** [ys-sites/Course-Sequence](https://github.com/ys-sites/Course-Sequence) (branch `main`).
**Live site:** https://coursesequence.vercel.app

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

- **The builder is its own page** (`builder.html`, semester in the URL as
  `?sem=fall-2027`). `index.html` is the overview — course table, 4-year
  path, teachers, rules — with a link into the builder.
- **Pick a semester** (Fall 2027 → Winter 2031; the last two are overflow).
- **Click a class bubble** to see all its sections — teacher face, Rate My Professors
  rating badge, days/times, online tag.
- **Click a section** to place it on the weekly grid. Click a grid block to select it,
  or remove it. Clicking a teacher's face in a section card selects the
  section — it does NOT open Rate My Professors. RMP opens only from the
  small "RMP ↗" link on the card.
- **Sort and filter by professor rating** in both the Builder (by class and by section) and the Overview Teachers directory (rating threshold, sort order, course filter, and live search). Teachers with no RMP page sort last.
- **Overlaps are allowed** — if two classes land on the same time, both stay visible side by side so you can see the clash, and the roster flags the overlap.
- **Alternatives panel** (right side) shows the selected class's other sections that do NOT overlap anything on your grid — click one to swap it in.
- **Three suggested schedules** per semester (Balanced, Best teachers, Lightest load) — conflict-minimizing and always prioritizing schedulable sections (online or timed, including evening/night sections with no unavailable block). Online/project courses appear in a dedicated Flexible/Online dock inside the timetable so every selected class is always visible.
- **Counter** shows `n/5 classes` plus a credit pill (`12+ cr` full-time floor indicator) — a 6th class is refused with a warning.
- **Account-free browser-local progress (`planner-store.js`)**: click any course in the Builder or Progress tree to mark it **Completed**, **In progress**, **Going to take**, or **Waitlisted** in one click. Saved schedules automatically show as **Going to take** on the Progress tree. Schema-versioned local storage with automatic upgrade backups, multi-tab sync, and portable JSON export/import.
- **Progress tree** (`progress.html`): the whole degree as a left-to-right prerequisite tree — no-prereq courses on the left, each branching right to what it unlocks. Green = completed, orange = in progress, purple = going to take, amber = waitlisted, blue = available next semester (prereqs done), grey = not taken yet (prereqs not done). Click a node for its details and prereq readiness, search by course/professor, hover or focus to highlight its full prerequisite chain, drag to pan, scroll to zoom, filter by state.
- **Graphify knowledge graph**: run `python scripts/build_graph.py` (with `graphifyy` installed) to regenerate `graphify-out/graph.json`, `graphify-out/graph.html`, and `graphify-out/GRAPH_REPORT.md` (gitignored and excluded from Vercel deploys).
- **Workload colours**: green = lighter, yellow = medium, red = heavy. Each class has a
  `difficulty` field (`level` easy/medium/hard + score 1–5 + why + source). 12 courses
  now carry Reddit-sourced difficulty (Nov 30, 2026 research — each links to its
  Reddit thread); the rest are **first-pass estimates** (RMP difficulty + course
  reputation), see "Difficulty data — Reddit research" below.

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
the Reddit research was done by another AI from the prompt in
`reddit-research-prompt.md`, and its results (Nov 30, 2026,
`Concordia-IE-Reddit-Difficulty-and-Teachers.pdf`) are integrated here:
**12 of the 40 catalog courses carry Reddit-sourced difficulty**
(`"source": "reddit"`, with the thread link in `sourceUrl` and Reddit's
best/worst teacher in `bestTeacher` / `worstTeacher`). The other 29 courses
are still **first-pass estimates** (`"source": "first-pass estimate"`, from
RMP difficulty + course reputation). 8 more courses were Reddit-rated but
are already completed (ACCO 220, ENGR 201/213/233/245, INDU 211, MIAE 215/221)
so they are not in this builder; their teacher verdicts are in
`data/teachers.json` (`reddit` field) where the teacher is in the catalog.

"**No Reddit data found**" in the research means the thread could not be
read (Reddit rate-limited the researchers with HTTP 429/403) — never a
rating. Courses with no Reddit data keep their first-pass estimate; nothing
was guessed. Full mapping notes, including every conflict the Reddit data
raised against the existing site data, are in `data/reddit-notes.md`.

To add more Reddit data later: paste each new object over that course's
`difficulty` object in `data/build_catalog.py` (the `REDDIT` dict — field
names must match exactly: `level`, `score`, `why`, `url`, `best`, `worst`),
then run `python3 data/build_catalog.py` and `python3 scripts/build_data.py`.
Reload `index.html` — the new tags, scores and source links show on the class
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
├── index.html               # landing: overview, 4-year path, teachers, rules
├── builder.html             # the schedule builder (its own page)
├── progress.html            # prerequisite / progress tree
├── styles.css               # light theme
├── app.js                   # builder logic (grid, overlaps, alternatives, storage)
├── tree.js                  # progress-tree logic (layout, zoom/pan, filter, details)
├── vercel.json              # security headers for the Vercel deploy (no build settings)
├── .gitignore               # OS/editor/Python/Vercel noise — nothing the site needs
├── fonts/                   # self-hosted Geist font (woff2, OFL) — no CDN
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
│   ├── teachers.js          # generated from teachers.json — do not hand-edit
│   └── reddit-notes.md      # Reddit integration record: what mapped, what is no-data, conflicts
├── images/                  # teacher photos (local)
└── README.md                # this file
```

## Sources

- IE sequence PDF (September-Entry Co-op Industrial, Concordia)
- Fall 2026 / Winter 2027 class data (public class search, VSB, Student Centre)
- Rate My Professors (ratings checked Nov 30, 2026)
- Reddit r/Concordia — research done Nov 30, 2026 (`Concordia-IE-Reddit-Difficulty-and-Teachers.pdf`);
  12 courses carry Reddit-sourced difficulty, the rest are first-pass estimates from
  RMP difficulty + course reputation (see `data/reddit-notes.md`)
