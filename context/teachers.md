# Teachers

**Dated:** Nov 30, 2026.

## Where teacher data lives

- **`teacher-list.md`** (repo root) — the researched teacher list, grouped
  by course, with sources and confidence notes. This is the authority for
  who teaches what. Compiled Nov 30, 2026 from Concordia public sources
  only (faculty pages, course outlines, syllabi, MIAE teaching tables).
  VSB guest mode hides instructor names, so it is not a source.
- **`data/teachers.json`** — the site's teacher records: RMP rating +
  profile URL, photo path, courses. RMP ratings checked Nov 30, 2026.
  Where a teacher has no RMP page, the record says so plainly.
- **`data/build_catalog.py`** — which teacher teaches which section of
  which course. Every section's teacher is a verified 2026-27 teacher
  used as the pattern, marked `*` (estimated) for future terms.
- **`images/`** — teacher face photos, local files only. No public photo
  found → clean initials placeholder. Never a wrong person's photo.
- **`reddit-research-prompt.md`** (repo root) — the copy-paste prompt for
  another AI to do the Reddit r/Concordia teacher research (course by
  course). Reddit is blocked from this environment, so the Reddit
  cross-check came back empty for every course as of Nov 30, 2026.

## How the site shows teachers

- Circular face photo; clicking it opens the teacher's Rate My Professors
  page in a new tab. Placeholder faces ("Not yet known", "No fixed
  teacher") have no link.
- Rating badge on the top-left of the circle: **green** 3.5+, **yellow**
  2.5–3.5, **red** below 2.5. No RMP page → "No RMP page" / a "–" badge.
- Every section's teacher is listed — all teachers per course, not just
  the best. If a course has only one teacher, the site says so plainly
  (sole-teacher rule, not a problem).
- **Best teacher over mosque:** if the best teacher's section clashes
  with mosque (Mon–Thu 5:30–8:00 PM), the site still offers it and flags
  the clash visibly.

## Known teacher-name cautions

- Student Centre reads give different first names for the same
  instructors (e.g. Ivan vs Andrew Kantor; Nhat Truong vs Hoa Nguyen;
  Ida vs Emad Karimfazli; Rebecca vs Adam Dziedzic). Last names agree.
  Verified: "Schmitt" = Ketra Schmitt, "Dziedzic" = Rebecca Dziedzic
  (Concordia directory).
- Nazemi is listed on RMP as "Ali Nazemi" (3.3, 28 ratings).
- Teachers with no RMP page (as of Nov 30, 2026): Haghighatmamaghani,
  Yijing Jiang, Amar Sabih, Madelaine Longman, and others marked
  "No RMP page" in `data/teachers.json`.

## Gaps (as of Nov 30, 2026)

- The 31 teachers added in the Nov 30 teacher-list merge now have RMP
  ratings (28 of 31) and photos (24 of 31) in `data/teachers.json` /
  `images/`, researched Nov 30, 2026. Still missing RMP: Rachel Ann
  Morris, Filiz Ozek Gunyel, Tommaso Schettini. Still missing photos:
  Morris, Herve Robert Horner, Michiko Aramaki, Emily Follett-Campbell,
  Michael Rembacz, Anton Kornetskiy.
- Across all 73 teachers: 58 have an RMP rating, 46 have a photo. The
  rest show "No RMP page" / initials placeholders, including
  Haghighatmamaghani, Yijing Jiang, Amar Sabih, and Madelaine Longman.
- ENGR 245's teacher is not publicly named. ENGR 202 sections R/TT and
  ENGR 301 section R have no publicly confirmed teacher ("not yet
  known").
