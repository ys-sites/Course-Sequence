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

- Circular face photo with a rating badge on the top-left of the circle:
  **green** 3.5+, **yellow** 2.5–3.5, **red** below 2.5. No RMP page →
  "No RMP page" / a "–" badge.
- **In the builder's section cards, clicking the face selects the
  section — it does NOT open Rate My Professors.** (Before Nov 30 the
  face was a link inside the clickable card, so picking a teacher also
  opened a new RMP tab — the pop-up glitch.) RMP opens only from the
  small "RMP ↗" link on the card. In the **Teachers directory** on the
  overview page, the photo still opens the RMP page (no selection there).
- Placeholder faces ("Not yet known", "No fixed teacher") have no link.
- Every section's teacher is listed — all teachers per course, not just
  the best. If a course has only one teacher, the site says so plainly
  (sole-teacher rule, not a problem).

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

- The 31 teachers added in the Nov 30 teacher-list merge were re-scanned
  Nov 30 (RMP rescan): 9 more ratings found (MacMillan 4.9, Gopakumar
  4.3, Sabih 4.1, Haghighatmamaghani 3.0, Voiculescu 3.0, Kuzgunkaya 2.7,
  Tardy 2.6, Dzieciolowski 2.0, Gouw 1.8). Still missing RMP: Rachel Ann
  Morris, Filiz Ozek Gunyel, Tommaso Schettini, Madelaine Longman (no
  profile found); Yijing Jiang and Yassine Yaakoubi have RMP profiles
  with no ratings yet. Still missing photos: Morris, Herve Robert
  Horner, Michiko Aramaki, Michael Rembacz, Anton Kornetskiy.
- Across all 73 teachers: 67 have an RMP rating, 52 have a photo. The
  rest show "No RMP page" / initials placeholders — no RMP profile
  found for Longman, Morris, Ozek Gunyel, or Schettini; Jiang and
  Yaakoubi have RMP profiles with no ratings yet.
- **RMP duplicate profiles (Nov 30, 2026):** RMP has two profiles for
  three of these teachers; the one whose rated courses match was used:
  Sang Hyeok Han (used 2217464, 2.4 — a second "Sang Han" 2031095, 2.7,
  CIVI/BCEE courses, also exists), Nabil Esmail (used 1607488, 4.7 — a
  name-reversed "Esmail Nabil" 1332977, 4.4, also ENGR 311, exists),
  Herve Robert Horner (used Engineering profile 3012704, 5.0 — a second
  1-rating Economics profile also has an ENGR 392 rating). Peter
  Graham's RMP profile is filed under Political Science, but its ratings
  are ENGR 392 — identity confirmed by course match. Sam Eskandarian's
  full first name is Mojtaba (page slug `mojtaba-eskandarian.html`); the
  site uses "Sam Eskandarian" as teacher-list.md does.
- **Claudio Contardo verified Nov 30, 2026:** RMP profile 2985922 is
  genuinely Claudio Contardo (Engineering, Concordia), 2.0, 4 ratings,
  difficulty 3.8, 25% would take again.
- ENGR 245's teacher is not publicly named. ENGR 202 sections R/TT and
  ENGR 301 section R have no publicly confirmed teacher ("not yet
  known").
