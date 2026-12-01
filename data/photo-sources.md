# Teacher photo sources — LinkedIn / Concordia faculty-page job (Nov 30, 2026)

27 teachers had no photo in the site. Each was checked against LinkedIn and
their Concordia faculty page. Identity rule: a photo is used only when the
person is verified as the teacher AND working at Concordia (name + Concordia
+ matching department/role). A wrong person's photo is worse than a
placeholder. Photos are stored locally in `images/` (400x400 JPEG);
`teachers.json` records the `photo` path and `photoSource` profile URL.

## Added in this job (2 of 27)

- **Ida Karimfazli** (ENGR 251) — `images/karimfazli-e.jpg`
  Source: Concordia faculty page https://www.concordia.ca/faculty/ida-karimfazli.html
  — portrait downloaded from https://www.concordia.ca/services/profile/media.8061.512.jpg
  (HTTP 200, verified). Identity: page + Concordia directory list "Karimfazli,
  Dr. Ida — Associate Professor / Mechanical, Industrial and Aerospace
  Engineering"; page lists teaching ENGR 251 Thermodynamics I. No LinkedIn
  profile found. Photo visually checked: professional headshot.
- **Yijing Jiang** (ACCO 220) — `images/jiang-y.jpg`
  Source: Concordia faculty page https://www.concordia.ca/faculty/yijing-jiang.html
  — portrait downloaded from https://www.concordia.ca/services/profile/media.8965.512.jpg
  (HTTP 200, verified; page HTML shows the portrait in a
  `c-faculty-profile__headshot--circle` img). Identity: directory lists
  "Yijing Jiang, Assistant Professor / Accountancy"; bio confirms JMSB, PhD
  Management (Accounting), Boston University. No LinkedIn profile found.
  Photo visually checked: professional headshot.

## Still missing (25 of 27) — placeholders remain

All 25 had their identity at Concordia confirmed (faculty page, course
outline, directory, or RMP), but no usable verified photo exists on LinkedIn
or their Concordia faculty page. Do not use a photo for these without a new
verification.

- **Brandon Gordon** (MIAE 215) — faculty page exists (Associate Professor,
  MIAE) but contains no portrait; no LinkedIn profile found.
- **Alireza Haghighatmamaghani** (ENGR 202) — no Concordia faculty page
  (404); no LinkedIn profile found.
- **Ivan Kantor** (ENGR 202/213/371) — faculty page exists (Assistant
  Professor, Chemical and Materials Engineering) but contains no portrait;
  no LinkedIn profile found. First name confirmed Ivan, not Andrew.
- **Wael Saleh** (MIAE 211/313) — faculty page exists (Dr. Wael Fairouz
  Saleh, Lecturer, MIAE) but contains no portrait; no LinkedIn profile
  found. (An Instagram headshot exists via TRENDS Research & Advisory, but
  that is a different organisation and outside the allowed sources.)
- **Amar Sabih** (MIAE 211) — no Concordia faculty page (404); no LinkedIn
  profile found. Also Senior Academic Associate at McGill.
- **Makbule Kandakoglu** (ENGR 371/INDU 421/466) — faculty page exists but
  contains no portrait; no LinkedIn profile found.
- **Ahmad Hemami** (ENGR 391) — faculty page exists but contains no
  portrait; no LinkedIn profile found.
- **Rocco Portaro** (MIAE 311) — no Concordia faculty page (404); no
  LinkedIn profile found.
- **Ketra Schmitt** (ENGR 301) — faculty page exists (Associate Professor,
  Centre for Engineering in Society) but contains no portrait; no LinkedIn
  profile found.
- **Bruno Grenier** (ENCS 282) — no Concordia faculty page (404); no
  LinkedIn profile found (only an unrelated Quebec real-estate broker).
- **Kamal Fox** (ENCS 282) — no Concordia faculty page (404); no LinkedIn
  profile found.
- **Ken Grimes** (ENCS 282) — faculty page exists (Lecturer, Centre for
  Engineering in Society) but contains no portrait; no LinkedIn profile
  found (only "Ken Grime", a different person).
- **Madelaine Longman** (ENCS 282) — no Concordia faculty page (404); no
  LinkedIn profile found. Now sessional at Dalhousie English.
- **Stuart MacMillan** (ENCS 282) — faculty page exists (Lecturer, Centre
  for Engineering in Society) but contains no portrait; the only LinkedIn
  match is a different person (PM-International executive) — must not be
  used.
- **Emily Follett-Campbell** (ENCS 282) — no Concordia faculty page (404);
  no LinkedIn profile found.
- **Mary Silas** (ENCS 282) — faculty page exists (Lecturer, Education;
  taught technical writing in ENCS for 30+ years) but contains no portrait;
  no LinkedIn profile found.
- **Rachel Ann Morris** (ENGR 213) — no Concordia faculty page (404); no
  LinkedIn profile found. Confirmed via ENGR 213 Fall 2026 outline
  (Section X instructor) and Concordia Math & Stats postdoctoral listing.
- **Georges Abi-Nader** (PHYS 205) — faculty page exists (Part-time
  Faculty, Physics) but contains no portrait; no LinkedIn profile found.
- **Aria Azami** (INDU 424) — no Concordia faculty page (404); no LinkedIn
  profile found.
- **Herve Robert Horner** (ENGR 392) — no Concordia faculty page (404); no
  LinkedIn profile found.
- **Michiko Aramaki** (ENGR 392) — faculty page exists (Part-time
  Instructor, Sociology and Anthropology) but contains no portrait; no
  LinkedIn profile found.
- **Michael Rembacz** (MIAE 311) — no Concordia faculty page (404); no
  LinkedIn profile found. MIAE staff page lists him as Engineer in
  Residence (Mechanical).
- **Anton Kornetskiy** (BTM 480) — no Concordia faculty page (404); no
  LinkedIn profile found. His The Org page has no photo either.

## LinkedIn profiles found but photo not extractable (2)

LinkedIn blocks automated reads (HTTP 999 via curl; no image URL in page
output), so no direct photo URL could be captured for these. A logged-in
browser session could capture them — needs a browser task, not this job.

- **Sorin Voiculescu** (INDU 410) — LinkedIn https://ca.linkedin.com/in/sorinvoiculescu
  ("Dr. Sorin Voiculescu - Concordia University", PhD Reliability; Concordia
  experience linked). Concordia faculty page exists (Lecturer, MIAE) but has
  no portrait.
- **Alexander Nejinski** (MANA 300) — LinkedIn https://www.linkedin.com/in/alexander-nejinski/
  ("Alexander Nejinski - Concordia University", PhD Digital Transformation
  and Innovation). No Concordia faculty page (404).

## Method notes

- Concordia faculty portraits, when present, are served from
  `/services/profile/media.<id>.<size>.jpg` on the faculty page HTML
  (e.g. `https://www.concordia.ca/services/profile/media.8061.512.jpg`).
  Pages without that pattern have no Concordia portrait.
- LinkedIn profiles for academics are often not indexed by search engines:
  "no LinkedIn profile found" means none surfaced via web search, not proof
  none exists.
- The CES department faculty listing page carries no portraits either.
