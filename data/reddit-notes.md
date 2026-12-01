# Reddit data integration notes (Nov 30, 2026)

Source: `Concordia-IE-Reddit-Difficulty-and-Teachers.pdf` (r/Concordia
research done by another AI from `reddit-research-prompt.md`; compiled
Mon Nov 30, 2026). 20 of 50 courses have a Reddit-based rating; the rest
say "No Reddit data found".

## What "No Reddit data found" means

It means **not read**, not that no threads exist. Reddit rate-limited the
researchers (HTTP 429/403), so many thread pages never loaded. Courses with
no Reddit data keep their first-pass estimate — nothing was guessed.
Ratings from a single comment are low confidence; the PDF says so itself.

## Courses that got Reddit difficulty (12, in this builder)

| Course | Reddit level/score | Was (first-pass) | Best teacher (Reddit) | Worst teacher (Reddit) |
|---|---|---|---|---|
| ENCS 282 | Easy 1 | Medium 2 | Bassel Atallah | Paloma Holmes |
| ENGR 301 | Medium 3 | Medium 3 | Shahram Sharifi | Shahin Karimidorabati |
| ENGR 391 | Medium 3 | Medium 3 | Pierre Gauthier | Rolf Wuthrich |
| ENGR 392 | Easy 2 | Medium 3 | — | — |
| INDU 411 | Hard 4 | Medium 3 | Amar Sabih | — |
| INDU 412 | Hard 4 | Medium 3 | — | Gerard Gouw |
| MANA 300 | Easy 1 | Medium 3 | Douglas Pratt | — |
| MIAE 211 | Medium 3 | Hard 4 | — | — |
| MIAE 311 | Medium 3 | Medium 3 | — | — |
| MIAE 313 | Medium 3 | Hard 4 | — | — |
| MIAE 380 | Medium 3 | Medium 3 | — | — |
| PHYS 205 | Hard 4 | Hard 5 | Mario d'Amico | Georges Abi-Nader |

Each of these has `difficulty.source = "reddit"` and `sourceUrl` = the
best Reddit thread link (comment ID only — the slug is not needed for the
link to work). `hoursPerWeek` stays null: the PDF gives no hours-per-week
number for any course.

## Rated courses NOT in this builder (8, already completed)

ACCO 220 (Medium 3), ENGR 201 (Easy 1), ENGR 213 (Hard 4),
ENGR 233 (Medium 3), ENGR 245 (Hard 4), INDU 211 (Medium 3),
MIAE 215 (Medium 3), MIAE 221 (Hard 4). Their teacher verdicts are in
`data/teachers.json` (`reddit` field) where the teacher is in the catalog.

## Courses still on first-pass estimates (29 in the catalog)

ENGR 202, ENGR 311, ENGR 371, ENGR 411, ENGR 412, MIAE 312, MIAE 383,
INDU 311, INDU 320, INDU 321, INDU 323, INDU 324, INDU 330, INDU 342,
INDU 371, INDU 372, INDU 410, INDU 421, INDU 423, INDU 424, INDU 431,
INDU 441, INDU 466, INDU 475, INDU 480, INDU 490, INDU 498, BSTA 478,
BTM 480 (non-placeable entry).

## Teacher verdicts added to teachers.json (15 records)

Paradis (ENGR 213 + 233), Nazemi (233), Kokotov (233), Gauthier (391),
Wuthrich (391), Hemami (391), Schmitt (301 + 392), Graham (392),
Sabih (411 + MIAE 211), Gouw (412), Eskandarian (MIAE 221),
Joshi (313), Saleh (MIAE 211), Abi-Nader (PHYS 205), Atallah (ENCS 282).
Each entry has rating (Good/Mixed/Bad), a short note, and a thread URL.
Per-teacher thread URLs are the course's best thread — the PDF's per-row
links are hyperlinks, not extractable as text, and the teacher map was
compiled from the same threads as the difficulty table.

Mohamed's own note was also added to Paradis: "Best teacher for ENGR 213
— explains clearly, but grades harshly." It lines up with the Reddit PDF
(ENGR 213 best teacher: Paradis per commenters).

## Conflicts / flags — NOT silently resolved

1. **ENGR 301 teachers:** Reddit names Shahram Sharifi (best) and Shahin
   Karimidorabati (worst). The site's ENGR 301 sections list Schmitt,
   Nasiri, Han, Hanna, Tardy (2026-27 pattern). Sharifi/Shahin are NOT
   added as section teachers — no day/time data, and they need verifying
   against the timetable. The difficulty best/worst fields name them
   because that is what Reddit says.
2. **ENGR 233 worst teacher:** Reddit says Dmitry Korotkin ("do NOT take
   Dmitry"). Korotkin is NOT in the site's teacher data. Not added as a
   teacher record — single-thread evidence, needs a Concordia source.
3. **ENGR 245:** Reddit names "Ranesan" (possibly Rajamohan Ganesan) and
   calls him a bad teacher; the PDF itself says this is NOT verified.
   Not added. The site still lists ENGR 245's teacher as not yet known.
4. **MIAE 211 "Goma":** a 2019 thread compares Wael Saleh with "Goma"
   (likely Hany Gomaa, but not confirmed). Not added.
5. **PHYS 205 best teacher Mario d'Amico:** not in the site's teacher
   data (only the Abi-Nader online section + an unknown in-person
   teacher). Recorded in the difficulty bestTeacher field only.
6. **MANA 300 best teacher Douglas Pratt:** not in the site's teacher
   data (only the Nejinski evening section). Recorded in bestTeacher
   only.
7. **ENCS 282 worst teacher Paloma Holmes:** not in the site's teacher
   data. Recorded in worstTeacher only.
8. **MIAE 313 "only he teaches 313":** a student claims only Joshi
   teaches MIAE 313. Not verified — the site lists Joshi, Saleh,
   Eskandarian and Gomaa as confirmed MIAE 313 teachers.
9. **INDU 323 / 330 / 371:** Reddit names Shahram Sharifi for these
   courses too. Not in the site's section lists for them. Flagged, not
   added.
10. **Nataliya Laptyeva (ENGR 213/233):** praised on Reddit ("amazing",
    "prolly best choice" for 233). Not in the site's teacher data.
    Not added — needs a Concordia source.
11. **INDU 211 "M. Chen":** possibly Mingyuan Chen, explicitly
    unverified in the PDF. Not attributed to him.
12. **Section 3 of the PDF ("Unverified teacher leads")** was NOT used
    at all — those threads were never opened.
13. **INDU 321 final:** one post says the final "went very badly" but
    gives no difficulty rating. No rating recorded.
14. **ENGR 391 vs site:** Reddit says "easy with Gauthier, harsh with
    Wuthrich" — consistent with the site's section RMPs (Gauthier 4.0,
    Wuthrich no RMP shown). No conflict.

## How to add more later

Paste new entries into the `REDDIT` dict in `data/build_catalog.py`
(`level`, `score`, `why`, `url`, `best`, `worst`), run
`python3 data/build_catalog.py` (must print "All checks passed") and
`python3 scripts/build_data.py`, then re-run the jsdom verification.
