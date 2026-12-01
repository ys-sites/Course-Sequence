# Teacher photo sources — LinkedIn / Concordia faculty-page job (Nov 30, 2026)
# + Google Images follow-up job (Dec 1, 2026)

27 teachers had no photo in the site. Each was checked against LinkedIn and
their Concordia faculty page. Identity rule: a photo is used only when the
person is verified as the teacher AND working at Concordia (name + Concordia
+ matching department/role). A wrong person's photo is worse than a
placeholder. Photos are stored locally in `images/` (400x400 JPEG);
`teachers.json` records the `photo` path and `photoSource` profile URL.

## Added in the first job (2 of 27)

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

## Added in the Google Images follow-up job (4 of 25) — Dec 1, 2026

- **Ivan Kantor** (ENGR 202/213/371) — `images/kantor-i.jpg`
  Source: Concordia CME "Faculty & research" page
  https://www.concordia.ca/ginacody/chemical-materials-eng/research.html
  — Kantor card ("Ivan Kantor, Associate Professor and Assistant Chair",
  links to his faculty page) with portrait at
  `.../card_498089450/adaptiveimage.img.620.medium.jpg/1786996982438.jpg`
  (HTTP 200, downloaded, visually checked: professional headshot, glasses,
  maroon shirt, grey blazer, blue background). Identity: CME department page
  + Concordia directory ("Kantor, Ivan — Assistant Professor / Chemical and
  Materials Engineering", ivan.kantor@concordia.ca). Note: his faculty page
  (concordia.ca/faculty/ivan-kantor.html) and the CME faculty-members list
  currently show a placeholder headshot — the portrait lives on the CME
  research page card, not the faculty page.
- **Ketra Schmitt** (ENGR 301) — `images/schmitt-k.jpg`
  Source: Concordia Centre for Clinical Research in Health (CCRH) people page
  https://www.concordia.ca/research/clinical-research-health/people.html
  — card image with `title="Ketra Schmitt" alt="Ketra Schmitt"` and text
  "Associate Professor, Centre for Engineering in Society" (HTTP 200,
  downloaded, visually checked: professional headshot, glasses, pink
  turtleneck, dark blazer). Identity: CCRH page + Concordia directory
  ("Schmitt, Dr. Ketra — Assistant Professor / Centre for Engineering in
  Society"). Note: her faculty page exists but contains no portrait — the
  portrait lives on the CCRH people page.
- **Madelaine Longman** (ENCS 282) — `images/longman-m.jpg`
  Source: Periodicity journal blog post
  http://periodicityjournal.blogspot.com/2025/11/madelaine-caritas-longman-three-poems.html
  — headshot (red hair, glasses, brick wall) labelled Madelaine Caritas
  Longman. Cross-checked against her Vallum Magazine author photo
  (vallummag.com, blue hair, same face/freckles/blue eyes, same striped
  bee shirt as her Publication Coach photo) — same person. Identity: Concordia
  Spectrum — MA English 2017 ("Ordinary Disturbances", supervisor Mary di
  Michele) and PhD Humanities 2023 ("Living Things", oral exam Aug 2023);
  poet, first book The Danger Model (McGill-Queen's UP, 2019); own site
  madelainelongman.com. CAVEAT: her ENCS 282 link rests on a CourseHero
  syllabus snippet (class Jan 13, 2026) — weaker evidence per teacher-list.md.
  No other Madelaine Longman exists at Concordia, so the photo is used with
  this caveat recorded. Now sessional at Dalhousie English.
- **Emily Follett-Campbell** (ENCS 282) — `images/follett-campbell-e.jpg`
  Source: her own professional portfolio dossier (Journo Portfolio PDF,
  https://media.journoportfolio.com/users/86659/uploads/2bd70e28-aafd-44f0-b1e2-2ceb45e33e1c.pdf)
  — B&W headshot on p. 3 of her own 16-page dossier (bio / teaching
  statement). Identity: Concordia Spectrum — MA Digital Innovation in
  Journalism Studies 2022 (thesis "Mitigating Distrust in Digital News
  Media"); ENCS 282 course outline Summer 2024 names her Course Instructor;
  her portfolio bio: "Adjunct Professor of Composition and Argumentation for
  Engineers at Concordia", TA 2019–2022; RMP profile 3024276. Photo visually
  checked: B&W headshot, broad smile, knit sweater. NEAR-MISS REJECTED: the
  Concordia news image for the Nov 2022 climate-newsletter story is
  **Amélie Daoust-Boisvert**, NOT Follett-Campbell — do not use it.

## Still missing (21 of 73) — placeholders remain

All 21 had their identity at Concordia confirmed (faculty page, course
outline, directory, or RMP), but no usable verified photo exists on LinkedIn,
their Concordia faculty page, or Google Images. Do not use a photo for these
without a new verification.

- **Brandon Gordon** (MIAE 215) — faculty page exists (Associate Professor,
  MIAE) but contains no portrait; no LinkedIn profile found. Google Images:
  only other Brandon Gordons (brain-injury blogger, U Michigan, Guelph-Humber,
  Memphis) — none the Concordia professor.
- **Alireza Haghighatmamaghani** (ENGR 202) — no Concordia faculty page
  (404); no LinkedIn profile found. Google Images: S&P Global "Alireza
  Haghighat" and ANS "Haghighat, Alireza" are a different surname; ASHRAE
  Concordia "Ali" is a student; Concordia 3MT photo is a student winner —
  none the professor.
- **Wael Saleh** (MIAE 211/313) — faculty page exists (Dr. Wael Fairouz
  Saleh, Lecturer, MIAE) but contains no portrait; no LinkedIn profile
  found. Google Images: every hit is the TRENDS Research & Advisory /
  UCLy political-Islam scholar of the same name — explicitly NOT the
  Concordia MIAE lecturer. Must not be used.
- **Amar Sabih** (MIAE 211) — no Concordia faculty page (404); no LinkedIn
  profile found. Also Senior Academic Associate at McGill. Google Images:
  unidentified McGill / MIT namesakes only.
- **Makbule Kandakoglu** (ENGR 371/INDU 421/466) — faculty page exists but
  contains no portrait; no LinkedIn profile found. Google Images: a Concordia
  50-under-50 card photo is unnamed (cannot confirm it is her); other hits
  are unrelated Turkish namesakes.
- **Ahmad Hemami** (ENGR 391) — faculty page exists but contains no
  portrait; no LinkedIn profile found. Google Images: Concordia Public
  Scholars 2020 cards are unnamed students; the ENCS ~hammad supervision-page
  men are supervisees, not Hemami.
- **Rocco Portaro** (MIAE 311) — no Concordia faculty page (404); no
  LinkedIn profile found. Google Images: Italian soccer players named Rocco;
  unnamed Concordia public-scholar photos.
- **Bruno Grenier** (ENCS 282) — no Concordia faculty page (404); no
  LinkedIn profile found (only an unrelated Quebec real-estate broker).
  Google Images: nothing verifiable.
- **Kamal Fox** (ENCS 282) — no Concordia faculty page (404); no LinkedIn
  profile found. Google Images: Concordia Irvine headshot, wealth advisor,
  real-estate grad — none the Concordia lecturer.
- **Ken Grimes** (ENCS 282) — faculty page exists (Lecturer, Centre for
  Engineering in Society) but contains no portrait; no LinkedIn profile
  found (only "Ken Grime", a different person). Google Images: a realtor, the
  NADA outsider artist Ken Grimes, and a GeoEngineers Ken — all different
  people.
- **Stuart MacMillan** (ENCS 282) — faculty page exists (Lecturer, Centre
  for Engineering in Society) but contains no portrait; the only LinkedIn
  match is a different person (PM-International executive) — must not be
  used. Google Images: Stanford's Stuart Macmillan (died 2020, different
  person/spelling) and unnamed Concordia news photos of other people.
- **Mary Silas** (ENCS 282) — faculty page exists (Lecturer, Education;
  taught technical writing in ENCS for 30+ years) but contains no portrait;
  no LinkedIn profile found. Google Images: Colorado college leader, NYU,
  NCCS student, ILTA — all different Marys.
- **Rachel Ann Morris** (ENGR 213) — no Concordia faculty page (404); no
  LinkedIn profile found. Confirmed via ENGR 213 Fall 2026 outline
  (Section X instructor) and Concordia Math & Stats postdoctoral listing.
  Google Images: September Publishing author, Art of Mathematics student,
  Shopify store owner — none the Concordia lecturer.
- **Georges Abi-Nader** (PHYS 205) — faculty page exists (Part-time
  Faculty, Physics) but contains no portrait; no LinkedIn profile found.
  Google Images: Concordia news photos are other people (Order of Canada
  appointee, Royal Society honoree); no photo of him found.
- **Aria Azami** (INDU 424) — no Concordia faculty page (404); no LinkedIn
  profile found. Google Images: Ismaili TV "Aria Fancy", an unnamed Concordia
  exchange ambassador, Concordia.net "Aria Bendix" — none Azami.
- **Herve Robert Horner** (ENGR 392) — no Concordia faculty page (404); no
  LinkedIn profile found. Google Images: MindDay "Hervé", an Ornex.fr
  councillor, a Cégep de l'Outaouais Hervé — none confirmed as him.
- **Michiko Aramaki** (ENGR 392) — faculty page exists (Part-time
  Instructor, Sociology and Anthropology) but contains no portrait; no
  LinkedIn profile found. Google Images: the Concordia IRMS page image that
  surfaced is **Momoka Watanabe**, not Aramaki; a 2014 Concordia news headshot
  is unnamed; a Keio researcher is a different person.
- **Michael Rembacz** (MIAE 311) — no Concordia faculty page (404); no
  LinkedIn profile found. MIAE staff page lists him as Engineer in
  Residence (Mechanical). Google Images: conzia.com "Michael J" is unrelated;
  Concordia award-winner photos are unnamed; a Studocu CAD drawing confirms
  him as MIAE 312 designer ("M. Rembacz") but carries no photo.
- **Anton Kornetskiy** (BTM 480) — no Concordia faculty page (404); no
  LinkedIn profile found. His The Org page has no photo either. Google Images:
  fussball.de soccer players in "Concordia" jerseys (a German club, not the
  university), a Webflow "member_anton", Russian/Ukrainian namesakes — none him.

## LinkedIn profiles found but photo not extractable (2) — NEEDS SCREENSHOT

LinkedIn blocks automated reads (HTTP 999 via curl; no image URL in page
output), and Google Images found no usable photo of either (see rejections
below), so no direct photo URL could be captured for these. A logged-in
browser session could capture them — needs a browser task, not this job.

- **Sorin Voiculescu** (INDU 410) — LinkedIn https://ca.linkedin.com/in/sorinvoiculescu
  ("Dr. Sorin Voiculescu - Concordia University", PhD Reliability; Concordia
  experience linked). Concordia faculty page exists (Lecturer, MIAE) but has
  no portrait. Google Images rejections: IGSA "Sorin.png" is a gaming-industry
  Sorin (International Gaming Standards Association summit); horaromania.org
  "Concordia.jpg" is from the Romanian employers' confederation Concordia,
  not Concordia University — no Voiculescu on that page at all.
- **Alexander Nejinski** (MANA 300) — LinkedIn https://www.linkedin.com/in/alexander-nejinski/
  ("Alexander Nejinski - Concordia University", PhD Digital Transformation
  and Innovation). No Concordia faculty page (404). Google Images: only other
  Alexanders (US Concordia University "Alexander N", UK digitalboost, Danish
  globalconnect) — none the JMSB lecturer.

## Method notes

- Concordia faculty portraits, when present, are served from
  `/services/profile/media.<id>.<size>.jpg` on the faculty page HTML
  (e.g. `https://www.concordia.ca/services/profile/media.8061.512.jpg`).
  Pages without that pattern have no Concordia portrait.
- Department / centre people pages can carry portraits that the faculty
  page lacks: Kantor's portrait is on the CME "Faculty & research" card deck
  (card image under `.../chemical-materials-eng/research/_jcr_content/...`),
  Schmitt's on the CCRH people page card deck. Always check the card deck
  HTML of the department page, not just the faculty page.
- LinkedIn profiles for academics are often not indexed by search engines:
  "no LinkedIn profile found" means none surfaced via web search, not proof
  none exists.
- The CES department faculty listing page carries no portraits either.
- Google Images (Dec 1 job): every candidate was cross-checked by name +
  Concordia + department/role before use. Rejected near-misses are recorded
  above per teacher so they are not re-tried as if new. When a Concordia news
  image is unnamed, it is NOT usable — the subject must be named on the page
  or in the image metadata (as with the Schmitt CCRH card and the Kantor CME
  card). "Concordia" in a filename or page title does not mean Concordia
  University — it can be the Romanian employers' confederation or a German
  football club of the same name.
