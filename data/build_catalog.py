#!/usr/bin/env python3
"""Build ~/workspace/lecture-timetable/graduation-plan/data/catalog.json

Concordia Industrial Engineering schedule-builder catalog, Fall 2027 - Winter 2031.
- Fall 2027 + Winter 2028: transcribed from
  ~/workspace/lecture-timetable/next-year-options/options.md +
  render_next_year.py (verified 2026-27 patterns).
- Fall 2028 - Winter 2031: built from the IE sequence PDF
  (September-Entry Co-op Industrial, 2026-27), detailed table p.2 for
  prerequisites + term offerings. Term offerings were verified from the
  PDF's column positions (SUM1 x~496, SUM2 x~519, FALL x~541, WIN x~563):
    Fall-only: MIAE 311, MIAE 312, INDU 311, INDU 320, INDU 321, INDU 324,
      INDU 330, INDU 410, INDU 412, INDU 421, INDU 423, INDU 475, INDU 490
    Winter-only: INDU 342, INDU 371, INDU 372, INDU 424,
      INDU 431, INDU 441, INDU 466, INDU 480, INDU 323 (Win + Sum1)
    (INDU 321 is Fall-only per the official 2026-27 table — the sequence PDF's
    Winter column for it was a misread; moved to Fall 2030 on 2026-11-30.)
    Both: ENGR 202/251/301/311/371/391/392/411/412, ENCS 282, MIAE 211/313/
      380/383, MANA 300, BANA 478
  NOTE: build_options.py had INDU 466 as Fall-only and INDU 475 as
  Winter-only - both are backwards per the PDF. INDU 441 is Winter-only
  (+Summer 2), NOT Fall+Winter. INDU 480 is Winter-only.
- All Fall 2027+ times/teachers are estimates (estimated:true everywhere).
- BTM 480 is a confirmed course (JMSB permission required) — listed once as a non-placeable entry (code null), never as a schedulable course.
- INDU 490 is a FULL-YEAR course (enrol Fall, final report/presentation
  at end of Winter) - it appears in Fall 2029 AND Winter 2030 recommended.
- IE electives: 12 credits minimum incl. >=3 INDU courses, at most one
  course from the 'Other Industrial Engineering Elective Courses' list
  (BANA 478, BTM 480, ENGR 411, ENGR 412, MANA 300) — current calendar
  section 71.40.2, checked 2026-12-01. The recommended path carries
  3 elective credits by Winter 2030 (INDU 441); the rest sit in overflow.
"""
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).resolve().parent / "catalog.json"
TEACHERS_PATH = Path(__file__).resolve().parent / "teachers.json"
# Official course descriptions from the current Concordia calendar
# (regenerated from the calendar pages; source URL per course).
DESCRIPTIONS_PATH = Path(__file__).resolve().parent / "course-descriptions.json"

DAYS = ("Mon", "Tue", "Wed", "Thu", "Fri")


def _norm_name(name):
    return re.sub(r"[^a-z]", "", (name or "").lower())


def _load_teacher_rmp():
    if not TEACHERS_PATH.is_file():
        return {}
    data = json.loads(TEACHERS_PATH.read_text(encoding="utf-8"))
    out = {}
    for t in data.get("teachers", []):
        if isinstance(t.get("rmp"), (int, float)):
            out[_norm_name(t.get("name"))] = t["rmp"]
    return out


TEACHER_RMP = _load_teacher_rmp()


def _load_about():
    if not DESCRIPTIONS_PATH.is_file():
        return {}
    data = json.loads(DESCRIPTIONS_PATH.read_text(encoding="utf-8"))
    return {code: {"description": d.get("description"), "components": d.get("components"),
                   "url": d.get("source"), "calendarTitle": d.get("title")}
            for code, d in data.get("courses", {}).items()}


ABOUT = _load_about()


def M(kind, days, s, e):
    return {"kind": kind, "days": list(days), "start": s, "end": e}


def SEC(code, letter, teacher, rmp, meetings, note="", online=False, estimated=True):
    # Sync RMP from teachers.json (single source of truth) when omitted here.
    resolved_rmp = rmp if isinstance(rmp, (int, float)) else TEACHER_RMP.get(_norm_name(teacher))
    return {"id": f"{code.replace(' ', '')}-{letter}", "section": letter,
            "teacher": teacher, "rmp": resolved_rmp, "online": online,
            "meetings": meetings, "estimated": estimated, "note": note}


# Difficulty scores (1=easiest, 5=hardest). First-pass estimates from RMP
# difficulty ratings where the teacher has an RMP page + course reputation
# from readable sources (options.md notes, Concordia course pages/outlines).
# hoursPerWeek is null everywhere: no readable source states total weekly
# weekly hours, and contact hours are not the same thing.
SCORES = {
    "ACCO 220": 3, "ENGR 201": 1, "ENGR 233": 3, "ENGR 245": 4,
    "ENGR 202": 1, "MIAE 211": 4, "ENGR 251": 3, "ENGR 301": 3,
    "ENGR 311": 3, "ENGR 371": 3, "ENGR 391": 3, "ENGR 392": 3,
    "ENGR 411": 2, "ENGR 412": 3, "ENCS 282": 2, "MIAE 311": 3,
    "MIAE 312": 1, "MIAE 313": 4, "MIAE 380": 3, "MIAE 383": 3,
    "INDU 311": 3, "INDU 320": 3, "INDU 321": 3, "INDU 323": 3,
    "INDU 324": 5, "INDU 330": 3, "INDU 342": 3, "INDU 371": 3,
    "INDU 372": 3, "INDU 410": 3, "INDU 412": 3, "INDU 421": 3,
    "INDU 423": 3, "INDU 424": 3, "INDU 431": 3, "INDU 441": 3,
    "INDU 466": 3, "INDU 475": 3, "INDU 480": 3, "INDU 490": 5, "INDU 411": 3, "INDU 498": 3,
    "PHYS 205": 5, "MANA 300": 3, "BANA 478": 3,
}


# Reddit-sourced difficulty (Nov 30, 2026) — from
# ~/workspace/user/files/Concordia-IE-Reddit-Difficulty-and-Teachers.pdf
# (r/Concordia research done by another AI; 20 of 50 courses rated).
# "No Reddit data found" in the PDF means NOT READ (Reddit rate-limited
# the researchers with HTTP 429/403) — never a rating, so those courses
# are NOT in this dict and keep their first-pass estimate.
# hoursPerWeek stays null: the PDF gives no hours-per-week number for
# any course. best/worst name Reddit's picks for the course; they are
# Reddit fields, NOT RMP ratings, and a named teacher is not necessarily
# a section teacher in this catalog (see data/reddit-notes.md for flags).
REDDIT = {
    "ENCS 282": {"level": "easy", "score": 1,
                 "why": "Light writing course ('nothing much to do') but attendance-heavy with compulsory tutorials and lots of take-home work; some students find it tedious. Grades vary a lot by section and TAs grade most assignments.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1hwr3nc/",
                 "best": "Bassel Atallah", "worst": "Paloma Holmes"},
    "ENGR 301": {"level": "medium", "score": 3,
                 "why": "Project management + engineering economics; math is mostly high-school level but time-value-of-money exam questions are tricky. Students say 3-4 full days of cramming for the whole course. Difficulty depends heavily on instructor.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1wd4xo6/",
                 "best": "Shahram Sharifi", "worst": "Shahin Karimidorabati"},
    "ENGR 391": {"level": "medium", "score": 3,
                 "why": "Online/prerecorded; assignments, midterm and final are answer-based (MCQ/short answer). Difficulty depends heavily on instructor: reported easy with Gauthier, harsh with Wuthrich; a recent Hemami section complained about final grading.",
                 "url": "https://www.reddit.com/r/Concordia/comments/fxezre/",
                 "best": "Pierre Gauthier", "worst": "Rolf Wuthrich"},
    "ENGR 392": {"level": "easy", "score": 2,
                 "why": "Mostly in-class discussion/group activities, a final project/presentation, easy midterm and final quiz. Students say it can be an A+ with modest effort.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1pg7bu6/",
                 "best": None, "worst": None},
    "INDU 411": {"level": "hard", "score": 4,
                 "why": "One student calls it a 'WAY HEAVIER 3.5 credit course' than an easy elective; content is CIM: G-code for CNC machines and lab software.",
                 "url": "https://www.reddit.com/r/Concordia/comments/k0ze4i/",
                 "best": "Amar Sabih", "worst": None},
    "INDU 412": {"level": "hard", "score": 4,
                 "why": "Students say assignments are hard, grading is inconsistent and the project is very long; lectures are hard to hear or understand; short due-date notice.",
                 "url": "https://www.reddit.com/r/Concordia/comments/15twbbv/",
                 "best": None, "worst": "Gerard Gouw"},
    "MANA 300": {"level": "easy", "score": 1,
                 "why": "Students call it 'chill' — chill midterm and final, project-based with team work (feasibility study + business plan). One 2026 commenter said fun but not low effort.",
                 "url": "https://www.reddit.com/r/Concordia/comments/gge14z/",
                 "best": "Douglas Pratt", "worst": None},
    "MIAE 211": {"level": "medium", "score": 3,
                 "why": "Exam is visual: views, point/line geometry, solid development and a mechanism sketch; fine if you are good at 3D visualization. Students recommend redoing assignments and past finals.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1ph23nk/",
                 "best": None, "worst": None},
    "MIAE 311": {"level": "medium", "score": 3,
                 "why": "Fall 2026 midterm: 'didn't expect so many calculations. 45 mins was not enough time but the questions were fair.' Final allows a one-sided handwritten cheat sheet.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1xs1vnp/",
                 "best": None, "worst": None},
    "MIAE 313": {"level": "medium", "score": 3,
                 "why": "Students split: 'Not easy with a lot of materials to study for but doable' vs 'Class is hard af'; older posts call it 'not that difficult' and simpler than 211. Covers fits, tolerances, GD&T and gears/belts/chains; labs are four-hour drawing sessions.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1hv8uop/",
                 "best": None, "worst": None},
    "MIAE 380": {"level": "medium", "score": 3,
                 "why": "Mostly theory on bringing a product to market, design requirements and manufacturing, with a heavy team project.",
                 "url": "https://www.reddit.com/r/Concordia/comments/g0hwyi/",
                 "best": None, "worst": None},
    "PHYS 205": {"level": "hard", "score": 4,
                 "why": "Students call it much harder/less intuitive than PHYS 204; exams unlike practice questions; Fall 2026 midterm averages around 54-68%; finals often curved.",
                 "url": "https://www.reddit.com/r/Concordia/comments/1pfzh8r/",
                 "best": "Mario d'Amico", "worst": "Georges Abi-Nader"},
}


def C(code, title, credits, type_, prereq, level, why, sections, coreq=None, **extra):
    d = {"code": code, "title": title, "credits": credits, "type": type_,
         "prereq": prereq,
         "difficulty": {"level": level, "score": SCORES[code],
                        "hoursPerWeek": None, "why": why,
                        "source": "first-pass estimate", "sourceUrl": None,
                        "bestTeacher": None, "worstTeacher": None},
         "sections": sections, "coreq": coreq}
    if code in REDDIT:
        # Reddit-sourced difficulty overwrites the first-pass estimate
        # (level, score and why); the source is recorded, never hidden.
        r = REDDIT[code]
        d["difficulty"].update({"level": r["level"], "score": r["score"],
                               "why": r["why"], "source": "reddit",
                               "sourceUrl": r["url"],
                               "bestTeacher": r["best"], "worstTeacher": r["worst"]})
    d.update(extra)
    return d


NYK = "Not yet known"
EST = "Estimated slot — teacher not published yet; verify when the timetable publishes."
NV = "Section exists in the 2026-27 pattern; day/time not verified — check when the timetable publishes."

# ---------------------------------------------------------------- catalog
CAT = {
 "ACCO 220": C("ACCO 220", "Financial and Managerial Accounting", 3, "core",
   "None", "medium", "General Education elective for IE; accounting fundamentals", [
     SEC("ACCO 220", "W27", "Yijing Jiang", None,
         [M("LEC", ["Wed"], "17:45", "20:15")],
         "Winter 2027 enrolled · Room MB 3.210.", estimated=False)]),
 "ENGR 201": C("ENGR 201", "Professional Practice and Responsibility", 1.5, "core",
   "None", "easy", "Light 1.5-credit ethics/professionalism course", [
     SEC("ENGR 201", "W27", "Govind Gopakumar", 4.3,
         [M("TUT", ["Wed"], "16:15", "17:05")],
         "Winter 2027 enrolled · Lecture online (TBA) + tutorial Wed 4:15-5:05 PM, Room MB 5.255.", estimated=False)]),
 "ENGR 233": C("ENGR 233", "Applied Advanced Calculus", 3, "core",
   "MATH 204 + MATH 205", "medium", "Multivariable/vector calculus problem sets and exams", [
     SEC("ENGR 233", "V", "Alireza Nazemi", 3.3,
         [M("LEC", ["Tue", "Thu"], "08:45", "10:00"),
          M("TUT", ["Mon"], "08:20", "10:00")],
         "Winter 2027 enrolled · Room H 110. Keep Alireza Nazemi.", estimated=False)]),
 "ENGR 245": C("ENGR 245", "Mechanical Analysis", 3, "core",
   "PHYS 204 (co-req ENGR 213)", "hard", "Statics and dynamics problem sets", [
     SEC("ENGR 245", "W27", "Rajamohan Ganesan", 2.1,
         [M("LEC", ["Tue", "Thu"], "13:15", "14:30"),
          M("TUT", ["Tue"], "11:45", "12:35")],
         "Winter 2027 enrolled · Room H 435.", estimated=False)],
   coreq="ENGR 213"),
 "ENGR 202": C("ENGR 202", "Sustainable Development and Environmental Stewardship", 1.5, "core",
   "None", "easy", "Light 1.5-credit course, mostly readings", [
     SEC("ENGR 202", "Q", "Ivan Kantor", 3.8, [M("LEC", ["Thu"], "16:15", "17:30")],
         "Ends 5:30 PM."),
     SEC("ENGR 202", "SS", "Ivan Kantor", 3.8, [M("LEC", ["Wed"], "17:45", "19:00")],
         "Evening section."),
     SEC("ENGR 202", "R", NYK, None, [], NV),
     SEC("ENGR 202", "TT", NYK, None, [], NV)],
   note="Other confirmed ENGR 202 teachers: Jaehoon Hwang, Alireza Haghighatmamaghani, Radu Zmeureanu — section assignments unknown; sections R and TT are the real 2026-27 sections whose teachers are not published."),
 "MIAE 211": C("MIAE 211", "Mechanical Engineering Drawing", 3.5, "core",
   "None", "hard", "Heavy drawings + weekly labs; Saleh: 'heavy course load and many assignments'", [
     SEC("MIAE 211", "W", "Wael Saleh", 3.7,
         [M("LEC", ["Tue", "Thu"], "08:45", "10:00"),
          M("LAB", ["Wed"], "10:45", "13:45"),
          M("TUT", ["Mon"], "14:45", "16:25")],
         "Lab time is the 2026-27 pattern (Wed 10:45 AM-1:45 PM) — verify when the timetable publishes."),
     SEC("MIAE 211", "M", "Amar Sabih", None, [], "Sabih taught section M in Winter 2027; day/time not verified — check when the timetable publishes.")]),
 "ENGR 251": C("ENGR 251", "Thermodynamics I", 3, "core",
   "MATH 203", "medium", "Thermodynamics problem sets", [
     SEC("ENGR 251", "V", "Hoi Dick Ng", 4.8, [M("LEC", ["Tue", "Thu"], "10:15", "11:30")],
         "Section V per the Winter 2027 pattern. The schedule named this section's teacher 'Nguyen' — almost certainly a confusion with Hoi Dick Ng; his own RMP page (4.8, 23 ratings, ENGR 251 reviews) was found Nov 30, 2026 — the old Nguyen profile (2.5) was NOT transferred."),
     SEC("ENGR 251", "W", "Ida Karimfazli", 2.1, [], NV),
     SEC("ENGR 251", "XX", NYK, None, [], NV),
     SEC("ENGR 251", "KADEM", "Lyes Kadem", None, [], "Kadem is a confirmed ENGR 251 teacher (Concordia faculty page; Fall 2020 Module III); section letter and day/time not verified — check when the timetable publishes.")]),
 "ENGR 301": C("ENGR 301", "Engineering Management Principles and Economics", 3, "core",
   "None", "medium", "Reports + group work", [
     SEC("ENGR 301", "SS", "Ketra Schmitt", 2.6, [M("LEC", ["Wed"], "14:45", "17:30")],
         "In Winter 2027 every tutorial was a Tue/Thu evening — check tutorial times when the timetable opens."),
     SEC("ENGR 301", "R", NYK, None, [M("LEC", ["Tue", "Thu"], "16:15", "17:30")],
         "Winter 2027 section R teacher was reported as Dziedzic, but no public source confirms it — do not treat as fact."),
     SEC("ENGR 301", "NASIRI", "Fuzhan Nasiri", None, [], "Nasiri is a confirmed ENGR 301 teacher (syllabus Fall 2015; faculty page/CV lists ENGR 301, 2014–present); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 301", "HAN", "Sang Hyeok Han", None, [], "Han is a confirmed ENGR 301 teacher (Concordia faculty page; Winter 2022 outline); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 301", "HANNA", "Adel M. Hanna", None, [], "Hanna is a confirmed ENGR 301 teacher (Concordia faculty page); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 301", "TARDY", "François Tardy", None, [], "Tardy is a confirmed ENGR 301 teacher (Concordia faculty page); section letter and day/time not verified — check when the timetable publishes.")]),
 "ENGR 311": C("ENGR 311", "Transform Calculus and Partial Differential Equations", 3, "core",
   "ENGR 213 + ENGR 233", "medium", "Weekly problem sets; exams follow class problems (Gauthier RMP difficulty 2.9)", [
     SEC("ENGR 311", "X", "Pierre Gauthier", 4.0, [M("LEC", ["Tue", "Thu"], "13:15", "14:30")], ""),
     SEC("ENGR 311", "ESMAIL", "Nabil Esmail", None, [], "Esmail is a confirmed ENGR 311 teacher (Concordia faculty page; AITS coordinator Fall 2022); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 311", "PARADIS", "Alexandre Paradis", 4.0, [], "Paradis is a confirmed ENGR 311 teacher (Concordia faculty page); section letter and day/time not verified — check when the timetable publishes.")]),
 "ENGR 371": C("ENGR 371", "Probability and Statistics in Engineering", 3, "core",
   "ENGR 213 + ENGR 233", "medium", "Problem sets (Kandakoglu RMP difficulty 2.3)", [
     SEC("ENGR 371", "A", "Makbule Kandakoglu", 4.0, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")],
         "Section letter not published yet — estimated slot; Rivaz has also taught ENGR 371."),
     SEC("ENGR 371", "B", "Ivan Kantor", 3.8, [], "Kantor's Concordia faculty page lists ENGR 371 among his current courses; section and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 371", "RIVAZ", "Hassan Rivaz", 4.2, [], "Rivaz is a confirmed ENGR 371 teacher (outlines Winter 2024, Winter 2022, Fall 2021 and earlier); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 371", "ESKANDARIAN", "Sam Eskandarian", None, [], "Eskandarian is a confirmed ENGR 371 teacher (outline Fall 2024, Section S); section letter and day/time not verified — check when the timetable publishes.")]),
 "ENGR 391": C("ENGR 391", "Numerical Methods in Engineering", 3, "core",
   "ENGR 213 + ENGR 233 + (COMP 248 or COEN 243 or MECH 215 or MIAE 215 or BCEE 231)", "medium", "Programming assignments + problem sets", [
     SEC("ENGR 391", "EC", "Rolf Wuthrich", None, [],
         "Online (eConcordia) lectures confirmed from Fall 2026 outline (Rolf Wuthrich) + mandatory 1-hour weekly tutorial — check tutorial slot when the timetable publishes.",
         online=True),
     SEC("ENGR 391", "F", "Ahmad Hemami", 1.1, [], "Taught section F in 2026-27; day/time not verified for 2027-28."),
     SEC("ENGR 391", "KARIMFAZLI", "Ida Karimfazli", 2.1, [], "Karimfazli is a confirmed ENGR 391 teacher (outline Fall 2018; faculty page); section letter and day/time not verified — check when the timetable publishes.")]),
 "ENGR 392": C("ENGR 392", "Impact of Technology on Society", 3, "core",
   "ENCS 282 + ENGR 201 + ENGR 202", "medium", "Readings and essays on technology and society", [
     SEC("ENGR 392", "GRAHAM", "Peter Graham", None, [], "Graham is a confirmed ENGR 392 teacher (Concordia faculty page: Winter 2021–Winter 2023; CV 2022–2025); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 392", "HORNER", "Herve Robert Horner", None, [], "Horner is a confirmed ENGR 392 teacher (outline Winter 2024, Section RR); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 392", "ARAMAKI", "Michiko Aramaki", None, [], "Aramaki is a confirmed ENGR 392 teacher (outline Fall 2021); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENGR 392", "C", NYK, None, [M("LEC", ["Mon", "Wed"], "16:15", "17:30")], EST)],
   note="Past ENGR 392 teachers include Pamela Tudge (Fall 2025) and Govind Gopakumar (developed the course, taught 2010-2011)."),
 "ENGR 411": C("ENGR 411", "Special Technical Report", 1, "elective",
   "ENCS 282 + department permission", "medium", "1-credit technical report", [
     SEC("ENGR 411", "A", "No fixed teacher", None, [M("LEC", ["Fri"], "11:45", "13:00")], "No fixed teacher — a 1-credit unsupervised technical report under a faculty supervisor; needs department permission."),
     SEC("ENGR 411", "B", "No fixed teacher", None, [M("LEC", ["Fri"], "08:45", "10:00")], "No fixed teacher — a 1-credit unsupervised technical report under a faculty supervisor; needs department permission.")]),
 "ENGR 412": C("ENGR 412", "Honours Research Project", 1, "elective",
   "ENCS 282 + 75 program credits + CGPA 3.00 + department permission", "medium", "Honours research project", [
     SEC("ENGR 412", "A", "No fixed teacher", None, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")], "No fixed teacher — research under a faculty supervisor (example: Susan Liscouët-Hanke). Needs 75 credits, CGPA 3.00+ and department permission."),
     SEC("ENGR 412", "B", "No fixed teacher", None, [M("LEC", ["Mon", "Wed"], "14:45", "16:00")], "No fixed teacher — research under a faculty supervisor. Needs 75 credits, CGPA 3.00+ and department permission.")],
   note="Credits conflict: the official 2026-27 table says 1.00 cr; the calendar (per teacher-list.md) says 3 cr — confirm with Sabrina before counting it."),
 "ENCS 282": C("ENCS 282", "Technical Writing and Communication", 3, "core",
   "Engineering Writing Test passed, or ENCS 272 with C- or higher", "medium", "Weekly writing assignments", [
     SEC("ENCS 282", "A", "Madelaine Longman", None, [M("LEC", ["Mon", "Wed"], "10:15", "11:30")],
         "Longman taught ENCS 282 in Winter 2026 (Jan 2026 slides). Teacher rotates every term; confirm EWT status before counting on it."),
     SEC("ENCS 282", "B", "Stuart MacMillan", None, [M("LEC", ["Tue", "Thu"], "11:45", "13:00")],
         "MacMillan is a Centre for Engineering in Society lecturer whose teaching list includes ENCS 282. Teacher rotates every term; confirm EWT status before counting on it."),
     SEC("ENCS 282", "ATALLAH", "Bassel Atallah", None, [], "Atallah is a confirmed ENCS 282 teacher (outline Summer 2023; assignment sheets 2024); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENCS 282", "FOLLETT-CAMPBELL", "Emily Follett-Campbell", None, [], "Follett-Campbell is a confirmed ENCS 282 teacher (outline Summer 2024); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENCS 282", "OZEK-GUNYEL", "Filiz Ozek Gunyel", None, [], "Ozek Gunyel is a confirmed ENCS 282 teacher (outline Fall 2025); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENCS 282", "ULUDAG", "Pakize Uludag", None, [], "Uludag is a confirmed ENCS 282 teacher (outline, Section Z); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENCS 282", "SILAS", "Mary Silas", 2.6, [], "Silas is a confirmed ENCS 282 teacher (outline 2022; ENCS 282 coursepack author; Teaching Excellence Award winner); section letter and day/time not verified — check when the timetable publishes."),
     SEC("ENCS 282", "GOMAA", "Hany Gomaa", None, [], "Gomaa is a confirmed ENCS 282 teacher (Concordia faculty page); section letter and day/time not verified — check when the timetable publishes.")]),
 "MIAE 311": C("MIAE 311", "Manufacturing Processes", 3, "core",
   "MIAE 313", "medium", "Lectures + tutorials + labs + manufacturing project (Fall 2023 course outline)", [
     SEC("MIAE 311", "A", "Rocco Portaro", 2.4, [M("LEC", ["Tue", "Thu"], "08:45", "10:00")],
         "Portaro taught MIAE 311 in Fall 2023 (Fri 2:45-5:30 PM lecture) and Fall 2025 (RMP rating Jan 2026); section times are estimated — verify when the timetable publishes."),
     SEC("MIAE 311", "B", "Rocco Portaro", 2.4, [M("LEC", ["Mon", "Wed"], "08:45", "10:00")],
         "Portaro taught MIAE 311 in Fall 2023 and Fall 2025; section times are estimated — verify when the timetable publishes."),
     SEC("MIAE 311", "REMBACZ", "Michael Rembacz", None, [], "Rembacz is a confirmed MIAE 311 teacher (outline Summer 2022); section letter and day/time not verified — check when the timetable publishes."),
     SEC("MIAE 311", "PACKIRISAMY", "Muthukumaran Packirisamy", None, [], "Packirisamy is a confirmed MIAE 311 teacher (outline Fall 2022, section TT); section letter and day/time not verified — check when the timetable publishes.")]),
 "MIAE 312": C("MIAE 312", "Engineering Design and Manufacturing Processes Lab", 1, "core",
   "None", "easy", "1-credit lab accompanying MIAE 311", [
     SEC("MIAE 312", "A", NYK, None, [M("LAB", ["Fri"], "11:45", "13:00")], "Estimated slot — take with MIAE 311. No publicly named lab instructor found."),
     SEC("MIAE 312", "B", NYK, None, [M("LAB", ["Fri"], "13:15", "14:30")], "Estimated slot — take with MIAE 311. No publicly named lab instructor found.")],
   coreq="MIAE 311"),
 "MIAE 313": C("MIAE 313", "Machine Drawing and Design", 3.5, "core",
   "MECH 211 or MIAE 211", "hard", "Heavy machine drawings + labs; Saleh: 'for 313 it is more material and longer exams, labs more tedious'", [
     SEC("MIAE 313", "A", "Wael Saleh", 3.7,
         [M("LEC", ["Tue", "Thu"], "08:45", "10:00"), M("LAB", ["Fri"], "11:45", "13:00")],
         "Section letter not published yet — estimated slots."),
     SEC("MIAE 313", "JOSHI", "Suraj Joshi", None, [], "Joshi is a confirmed MIAE 313 teacher (outlines Winter 2022; course coordinator); section letter and day/time not verified — check when the timetable publishes."),
     SEC("MIAE 313", "ESKANDARIAN", "Sam Eskandarian", None, [], "Eskandarian is a confirmed MIAE 313 teacher (outline Winter 2023, section X); section letter and day/time not verified — check when the timetable publishes."),
     SEC("MIAE 313", "GOMAA", "Hany Gomaa", None, [], "Gomaa is a confirmed MIAE 313 teacher (Concordia faculty page; course notes name him instructor); section letter and day/time not verified — check when the timetable publishes.")]),
 "MIAE 380": C("MIAE 380", "Product Design and Development", 3, "core",
   "ENCS 282 + (MECH 211 or MIAE 211)", "medium", "Team product-design project", [
     SEC("MIAE 380", "A", "Ashok Kaushal", 3.4, [M("LEC", ["Tue", "Thu"], "11:45", "13:00")],
         "Only teacher for this course — Kaushal taught MIAE 380 in 2022-23 and 2023-24 (course outlines); section times are estimated — verify when the timetable publishes."),
     SEC("MIAE 380", "B", "Ashok Kaushal", 3.4, [M("LEC", ["Mon", "Wed"], "08:45", "10:00")],
         "Only teacher for this course — Kaushal taught MIAE 380 in 2022-23 and 2023-24; section times are estimated — verify when the timetable publishes.")]),
 "MIAE 383": C("MIAE 383", "Machine Learning for MIAE", 3.5, "core",
   "ENGR 371 + (MIAE 215 or COEN 243)", "medium", "Machine learning: programming + math", [
     SEC("MIAE 383", "A", "Yassine Yaakoubi", None, [M("LEC", ["Mon", "Wed"], "11:45", "13:00")],
         "Yaakoubi designed MIAE 383 and launched it Fall 2026 (likely the instructor — not 100% confirmed as instructor of record) (his CV, updated Sep 2026); section times are estimated — verify when the timetable publishes."),
     SEC("MIAE 383", "B", "Yassine Yaakoubi", None, [M("LEC", ["Tue", "Thu"], "08:45", "10:00")],
         "Yaakoubi designed MIAE 383 and launched it Fall 2026 (likely the instructor — not 100% confirmed as instructor of record); section times are estimated — verify when the timetable publishes.")]),
 "INDU 311": C("INDU 311", "Simulation of Industrial Systems", 3.5, "core",
   "ENGR 371", "medium", "Among the easiest IE courses per student ratings (75/100 difficulty) — simulation with Arena, labs + project", [
     SEC("INDU 311", "A", "Ali Akgunduz", 2.9, [M("LEC", ["Mon", "Wed"], "10:15", "11:30")],
         "Only teacher for this course — Akgunduz's Concordia page lists INDU 311 as a current course (Fall, Mon-Wed 1:15-2:30 PM); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 311", "B", "Ali Akgunduz", 2.9, [M("LEC", ["Mon", "Wed"], "13:15", "14:30")],
         "Only teacher for this course — Akgunduz's Concordia page lists INDU 311 as a current course; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 311", "C", "Ali Akgunduz", 2.9, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")],
         "Only teacher for this course — Akgunduz's Concordia page lists INDU 311 as a current course; section times are estimated — verify when the timetable publishes.")]),
 "INDU 320": C("INDU 320", "Production Engineering", 3, "core",
   "INDU 323", "medium", "Among the easiest IE courses per student ratings (74/100 difficulty) — production engineering, problem sets", [
     SEC("INDU 320", "A", "Kudret Demirli", 2.2, [M("LEC", ["Tue", "Thu"], "10:15", "11:30")],
         "Only teacher for this course — Demirli's faculty page lists INDU 320 Production Engineering (Fall 2022 outline, Tue-Thu 11:45 AM-1:00 PM); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 320", "B", "Kudret Demirli", 2.2, [M("LEC", ["Mon", "Wed"], "08:45", "10:00")],
         "Only teacher for this course — Demirli's faculty page lists INDU 320; section times are estimated — verify when the timetable publishes.")]),
 "INDU 321": C("INDU 321", "Lean Manufacturing", 3, "core",
   "INDU 320", "medium", "Lean manufacturing: concepts + cases", [
     SEC("INDU 321", "A", "Kudret Demirli", 2.2, [M("LEC", ["Mon", "Wed"], "10:15", "11:30")],
         "Demirli's faculty page lists INDU 321 Lean Manufacturing; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 321", "B", "Kudret Demirli", 2.2, [M("LEC", ["Tue", "Thu"], "10:15", "11:30")],
         "Demirli's faculty page lists INDU 321; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 321", "AKGUNDUZ", "Ali Akgunduz", 2.9, [M("LEC", ["Tue", "Thu"], "08:45", "10:00")],
         "Akgunduz is a confirmed INDU 321 teacher (his ENCS 'Courses Taught Before' list cites Tue/Thu 8:45-10:00 AM); section letter and future times are estimated — verify when the timetable publishes.")]),
 "INDU 323": C("INDU 323", "Operations Research I", 3.5, "core",
   "ENGR 213 + ENGR 233 + INDU 211 + MIAE 215", "medium", "Math-heavy Operations Research I; weekly problem sets", [
     SEC("INDU 323", "T", "Claudio Contardo", 2.0, [M("LEC", ["Tue", "Thu"], "11:45", "13:00")],
         "RMP page found Nov 30, 2026 (2.0, 4 ratings). Winter + Summer 1 only."),
     SEC("INDU 323", "SCHETTINI", "Tommaso Schettini", None, [], "Schettini is a confirmed INDU 323 teacher (his CV lists Winter INDU 323; course slides Feb–Mar 2025); section letter and day/time not verified — check when the timetable publishes.")]),
 "INDU 324": C("INDU 324", "Operations Research II", 3.5, "core",
   "INDU 323", "hard", "Most challenging IE course per student ratings (81/100 difficulty); CPLEX labs; RMP difficulty 4.3", [
     SEC("INDU 324", "F", "Masoumeh Kazemi Zanjani", 2.3,
         [M("LEC", ["Tue", "Thu"], "16:15", "17:30"),
          M("LAB", ["Thu"], "18:45", "20:35"),
          M("TUT", ["Thu"], "17:45", "18:35")],
         "Lecture ends 5:30 PM; the lab (6:45-8:35 PM) and tutorial (5:45-6:35 PM) are evenings. Times from the Fall 2022 pattern — verify.")]),
 "INDU 330": C("INDU 330", "Engineering Management", 3, "core",
   "ENCS 282", "medium", "Management reports + group work", [
     SEC("INDU 330", "A", "François Tardy", None, [M("LEC", ["Mon", "Wed"], "13:15", "14:30")],
         "Only teacher for this course — Tardy's Concordia teaching list includes INDU 330 Engineering Management; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 330", "B", "François Tardy", None, [M("LEC", ["Tue", "Thu"], "13:15", "14:30")],
         "Only teacher for this course — Tardy's Concordia teaching list includes INDU 330; section times are estimated — verify when the timetable publishes.")],
   coreq="ENGR 301"),
 "INDU 342": C("INDU 342", "Logistics Network Models", 3, "core",
   "INDU 324", "medium", "Logistics network modelling; problem sets", [
     SEC("INDU 342", "A", "Claudio Contardo", 2.0, [M("LEC", ["Tue", "Thu"], "11:45", "13:00")],
         "Only teacher for this course — Contardo's INDU 342 lecture slides (Logistics Network Models); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 342", "B", "Claudio Contardo", 2.0, [M("LEC", ["Mon", "Wed"], "11:45", "13:00")],
         "Only teacher for this course — Contardo's INDU 342 lecture slides; section times are estimated — verify when the timetable publishes.")]),
 "INDU 371": C("INDU 371", "Stochastic Models in Industrial Engineering", 3, "core",
   "ENGR 371", "medium", "Stochastic models; math-heavy problem sets", [
     SEC("INDU 371", "A", "Mingyuan Chen", 3.1, [M("LEC", ["Tue", "Thu"], "08:45", "10:00")],
         "Only teacher for this course — Chen's RMP page carries INDU 371 ratings (Jan 2022); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 371", "B", "Mingyuan Chen", 3.1, [M("LEC", ["Mon", "Wed"], "08:45", "10:00")],
         "Only teacher for this course — Chen's RMP page carries INDU 371 ratings; section times are estimated — verify when the timetable publishes.")]),
 "INDU 372": C("INDU 372", "Quality Control and Reliability", 3, "core",
   "ENGR 371", "medium", "Quality control + reliability; problem sets", [
     SEC("INDU 372", "A", "Mingyuan Chen", 3.1, [M("LEC", ["Tue", "Thu"], "10:15", "11:30")],
         "Only teacher for this course — Chen's RMP page carries INDU 372 ratings (2022-2023); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 372", "B", "Mingyuan Chen", 3.1, [M("LEC", ["Mon", "Wed"], "10:15", "11:30")],
         "Only teacher for this course — Chen's RMP page carries INDU 372 ratings; section times are estimated — verify when the timetable publishes.")]),
 "INDU 410": C("INDU 410", "Safety Engineering", 3, "elective",
   "MECH 311 or MIAE 311", "medium", "Safety engineering; case studies", [
     SEC("INDU 410", "A", "Sorin Voiculescu", None, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")],
         "Only teacher for this course — Voiculescu named as professor on a Fall 2024 INDU 410 assignment; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 410", "B", "Sorin Voiculescu", None, [M("LEC", ["Mon", "Wed"], "14:45", "16:00")],
         "Only teacher for this course — Voiculescu named as professor on a Fall 2024 INDU 410 assignment; section times are estimated — verify when the timetable publishes.")],
   coreq="MIAE 312"),
 "INDU 412": C("INDU 412", "Human Factors Engineering", 3.5, "core",
   "ENGR 371", "medium", "Human factors; project + reports", [
     SEC("INDU 412", "A", "Gerard Gouw", None, [M("LEC", ["Mon", "Wed"], "08:45", "10:00")],
         "Only teacher for this course — Gouw's teaching page: INDU 412 Fall 2025-26, Tue-Thu 2:45-4:00 PM; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 412", "B", "Gerard Gouw", None, [M("LEC", ["Tue", "Thu"], "08:45", "10:00")],
         "Only teacher for this course — Gouw's teaching page: INDU 412 Fall 2025-26, Tue-Thu 2:45-4:00 PM; section times are estimated — verify when the timetable publishes.")]),
 "INDU 421": C("INDU 421", "Facilities Design and Material Handling Systems", 3.5, "core",
   "INDU 320", "medium", "Facilities design project with CAD", [
     SEC("INDU 421", "KANDAKOGLU", "Makbule Kandakoglu", 4.0, [M("LEC", ["Wed", "Fri"], "08:45", "10:00")],
         "Kandakoglu's lecture slides are the INDU 421 course slides; Concordia AITS pattern is Wed/Fri 8:45-10:00 AM with labs (some Mon/Tue evenings 5:45-7:45 PM) — estimated, verify when the timetable publishes."),
     SEC("INDU 421", "SCHIFFAUEROVA", "Andrea Schiffauerova", None, [M("LEC", ["Wed", "Fri"], "08:45", "10:00")],
         "Schiffauerova is a confirmed INDU 421 teacher (Fall 2013 outline, Wed/Fri 8:45-10:00 AM); section letter and future times are estimated — verify when the timetable publishes."),
     SEC("INDU 421", "AKGUNDUZ", "Ali Akgunduz", 2.9, [M("LEC", ["Wed", "Fri"], "08:45", "10:00")],
         "Akgunduz is a confirmed INDU 421 teacher (his ENCS 'Courses Taught Before' list cites Wed/Fri 8:45-10:00 AM); section letter and future times are estimated — verify when the timetable publishes.")],
   coreq="INDU 311"),
 "INDU 423": C("INDU 423", "Inventory Control", 3.5, "core",
   "INDU 320", "medium", "Inventory control; Excel/Access models", [
     SEC("INDU 423", "A", "Onur Kuzgunkaya", None, [M("LEC", ["Mon", "Wed"], "11:45", "13:00")],
         "Only teacher for this course — Kuzgunkaya's Concordia teaching list includes INDU 423 Inventory Control (Fall 2021 outline, Wed-Fri 10:15-11:30 AM); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 423", "B", "Onur Kuzgunkaya", None, [M("LEC", ["Tue", "Thu"], "11:45", "13:00")],
         "Only teacher for this course — Kuzgunkaya's Concordia teaching list includes INDU 423; section times are estimated — verify when the timetable publishes.")]),
 "INDU 424": C("INDU 424", "Introduction to Enterprise Resource Planning", 3, "elective",
   "INDU 320", "medium", "ERP systems; software + reports", [
     SEC("INDU 424", "A", "Aria Azami", 2.9, [M("LEC", ["Mon", "Wed"], "13:15", "14:30")],
         "Only teacher for this course — Azami's RMP page carries INDU 424 ratings (2024-2025, both 5.0); section times are estimated — verify when the timetable publishes."),
     SEC("INDU 424", "B", "Aria Azami", 2.9, [M("LEC", ["Mon", "Wed"], "14:45", "16:00")],
         "Only teacher for this course — Azami's RMP page carries INDU 424 ratings; section times are estimated — verify when the timetable publishes.")]),
 "INDU 431": C("INDU 431", "Quantitative Methods in Health-care Systems", 3, "elective",
   "INDU 324 (per Concordia calendar check Nov 29, 2026; the sequence PDF lists no prerequisite — confirm)", "medium",
   "Quantitative methods in healthcare systems", [
     SEC("INDU 431", "A", "Hossein Hashemi Doulabi", 2.7, [M("LEC", ["Wed"], "14:45", "17:30")],
         "Doulabi is the Winter 2027 pattern teacher (Wed 2:45-5:30 PM) and the only teacher found publicly, but no public page, outline, or schedule names him as the INDU 431 instructor — plausible, not directly confirmed. RMP 2.7 per the Nov 29, 2026 check — profile URL not re-verified Nov 30.")]),
 "INDU 441": C("INDU 441", "Introduction to Six Sigma", 3, "elective",
   "INDU 372", "medium", "Six Sigma: statistics + a Six Sigma project; preps for the ASQ Yellow Belt exam", [
     SEC("INDU 441", "A", "Masoumeh Kazemi Zanjani", 2.3, [M("LEC", ["Mon", "Wed"], "14:45", "16:00")],
         "Only teacher for this course — Kazemi Zanjani's teaching page lists INDU 441 Introduction to Six Sigma (Winter); Winter 2024 outline confirms; section times are estimated — verify when the timetable publishes."),
     SEC("INDU 441", "B", "Masoumeh Kazemi Zanjani", 2.3, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")],
         "Only teacher for this course — Kazemi Zanjani's teaching page lists INDU 441; section times are estimated — verify when the timetable publishes.")]),
 "INDU 466": C("INDU 466", "Decision Models in Service Sector", 3, "elective",
   "ENGR 371 + INDU 320", "medium", "Decision models; problem sets", [
     SEC("INDU 466", "A", "Onur Kuzgunkaya", None, [M("LEC", ["Mon", "Wed"], "14:45", "16:00")],
         "Kuzgunkaya's Concordia teaching list includes INDU 466 / INDU 6151 Decision Models in Service Sector; section assignment estimated — verify when the timetable publishes."),
     SEC("INDU 466", "B", "Makbule Kandakoglu", 4.0, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")],
         "Kandakoglu taught INDU 466 in Winter 2023 (course slides); section assignment estimated — verify when the timetable publishes.")]),
 "INDU 475": C("INDU 475", "Advanced Concepts in Quality Improvement", 3, "elective",
   "INDU 372", "medium", "Advanced quality improvement; Minitab labs", [
     SEC("INDU 475", "X", NYK, None, [M("LEC", ["Tue"], "17:45", "20:15")],
         "Evening section per the AITS Fall 2021-22 and Fall 2022-23 pattern (Tue 5:45-8:15 PM). No named instructor found publicly; the listed coordinator, Akif Asil Bulgak, is retired — verify when the timetable publishes.")]),
 "INDU 480": C("INDU 480", "Cases in Industrial Engineering", 3, "elective",
   "INDU 311 + INDU 324", "medium", "Case-method course — the closest thing to a case-competition class in the IE program; case discussions + reports", [
     SEC("INDU 480", "A", "Daria Terekhov", 3.8, [M("LEC", ["Mon", "Wed"], "14:45", "16:00")],
         "Only teacher for this course — Terekhov developed INDU 480 and regularly teaches it; her Concordia page notes she is currently on leave — verify she is teaching it when the timetable publishes. Section times are estimated."),
     SEC("INDU 480", "B", "Daria Terekhov", 3.8, [M("LEC", ["Tue", "Thu"], "14:45", "16:00")],
         "Only teacher for this course — Terekhov developed INDU 480 and regularly teaches it; her Concordia page notes she is currently on leave — verify she is teaching it when the timetable publishes. Section times are estimated.")]),
 "INDU 490": C("INDU 490", "Capstone Industrial Engineering Design Project", 6, "core",
   "ENGR 301 + MIAE 380 + 75 program credits", "hard",
   "Full-year 6-credit team design project: proposal + technical reports + final presentation", [
     SEC("INDU 490", "A", "No fixed teacher", None, [],
         "No fixed teacher — students work under individual faculty supervisors (Kaushal is Chair of the Capstone Design Committee, listed as coordinator contact; confirm supervisor when enrolling). No fixed lecture time — project work. Fall enrolment; continuation through Winter 2030; final report + presentation at end of Winter 2030."),
     SEC("INDU 490", "A-W", "No fixed teacher", None, [],
         "Winter continuation of the Fall enrolment — no new registration; project/lab time continues; final report + presentation at end of Winter 2030. Capstone coordinator: Kaushal (Chair, Capstone Design Committee).")],
   coreq="INDU 421"),
 "PHYS 205": C("PHYS 205", "Electricity and Magnetism", 3, "core",
   "MATH 203 + PHYS 204", "hard", "Heavy assignments; Abi-Nader RMP difficulty 4.7", [
     SEC("PHYS 205", "EC2", "Georges Abi-Nader", 1.2, [], "Online (eConcordia) section — no scheduled times. Winter 2027 waitlisted at position 50.", online=True, estimated=False),
     SEC("PHYS 205", "02", NYK, None, [M("LEC", ["Mon", "Wed"], "13:15", "14:30")],
         "In person, Loyola campus; waitlist was full 30/30 in Winter 2027. Teacher not found publicly.", estimated=False)]),
 "MANA 300": C("MANA 300", "Entrepreneurship: Launching Your Business", 3, "elective",
   "Permission of the Department is required. (official 2026-27 IE table)", "medium",
   "Entrepreneurship: business-plan project", [
     SEC("MANA 300", "A", "Alexander Nejinski", 4.1, [M("LEC", ["Thu"], "17:45", "20:15")],
         "Evening section per the Winter 2027 pattern. IE students need department permission (official 2026-27 IE table; the JMSB calendar's 60-credit / ADMI rule is for business students). Counts as an 'Other Industrial Engineering Elective' — at most one course from that list (BANA 478, BTM 480, ENGR 411, ENGR 412, MANA 300) in the degree. RMP 4.1 per the Nov 29, 2026 check — profile URL not re-verified Nov 30."),
     SEC("MANA 300", "B", NYK, None, [M("LEC", ["Mon", "Wed"], "16:15", "17:30")],
         "Estimated daytime slot — verify; the Winter 2027 section was a Thursday evening. IE students need department permission (official 2026-27 IE table; the JMSB calendar's 60-credit / ADMI rule is for business students). Counts as an 'Other Industrial Engineering Elective' — at most one course from that list (BANA 478, BTM 480, ENGR 411, ENGR 412, MANA 300) in the degree.")]),
 "BANA 478": C("BANA 478", "Data Mining for Business Analytics", 3, "elective",
   "Permission from JMSB (JMSB calendar: BANA 450 or equivalent)", "medium", "Data mining: software + assignments", [
     SEC("BANA 478", "A", "Krzysztof Dzieciolowski", None, [M("LEC", ["Tue", "Thu"], "16:15", "17:30")],
         "Dzieciolowski's Concordia teaching list includes Data Mining Techniques (listed there under the old code BSTA 478/678; renumbered BANA 478 in the current calendar); section assignment estimated — verify when the timetable publishes. Needs JMSB permission. Counts as an 'Other Industrial Engineering Elective' — at most one course from that list (BANA 478, BTM 480, ENGR 411, ENGR 412, MANA 300) in the degree.")]),
 "INDU 411": C("INDU 411", "Computer Integrated Manufacturing", 3.5, "elective",
   "MECH 311 or MIAE 311", "medium", "Computer integrated manufacturing; labs + project", [],
   coreq="MIAE 312", status="not offered",
   note="Not offered in any 2026-27 term per the official 'Detailed Course Information, Industrial Engineering 2026-27' table (all term cells n/a) — check before planning. Confirmed teachers (when offered): Amar Sabih, Ali Akgunduz."),
 "INDU 498": C("INDU 498", "Topics in Industrial Engineering", 3, "elective",
   "Permission of the Department is required.", "medium", "Topics course — content varies by term", [],
   status="not offered",
   note="Not offered in any 2026-27 term per the official 'Detailed Course Information, Industrial Engineering 2026-27' table (all term cells n/a) — check before planning."),
}

PM_NULL = {"code": None, "title": "BTM 480 Project Management — needs JMSB permission", "credits": 3,
           "type": "elective",
           "prereq": "Permission from JMSB (plus the 200-before-400-level rule for IE students)",
           "difficulty": {"level": "medium", "score": 3, "hoursPerWeek": None,
                          "why": "BTM 480 is the real project-management course (confirmed in the official 2026-27 table), but IE students need JMSB permission to take it; closest in-program options are INDU 330 and ENGR 301.",
                          "source": "first-pass estimate", "sourceUrl": None,
                          "bestTeacher": None, "worstTeacher": None},
           "status": "not confirmed",
           "lead": "Ask Sabrina whether JMSB permission for BTM 480 is ever granted to IE students. Confirmed BTM 480 teachers: Celso Sawaia, Raul Valverde, Anton Kornetskiy.",
           "sections": []}

# ------------------------------------------------------- semester structure
# recommended lists + the full eligible course list per semester.
# Eligibility is verified by verify() below against PREREQ + OFFERING.
SEMESTERS = [
    ("winter-2027", "Winter 2027", 1, False,
     ["ACCO 220", "ENGR 201", "ENGR 233", "ENGR 245", "PHYS 205"],
     ["ACCO 220", "ENGR 201", "ENGR 233", "ENGR 245", "PHYS 205"]),
    ("fall-2027", "Fall 2027", 2, False,
     ["MIAE 211", "ENGR 202", "ENGR 251", "ENGR 311", "ENGR 371"],
     ["MIAE 211", "ENGR 202", "ENGR 251", "ENGR 301", "ENGR 311", "ENGR 371",
      "ENGR 391", "ENCS 282", "BANA 478"]),
    ("winter-2028", "Winter 2028", 2, False,
     ["INDU 323", "MIAE 313", "ENGR 301", "ENCS 282", "INDU 372"],
     ["INDU 323", "MIAE 313", "ENGR 301", "ENGR 391", "ENCS 282",
      "MIAE 383", "INDU 371", "INDU 372", "BANA 478"]),
    ("fall-2028", "Fall 2028", 3, False,
     ["MIAE 311", "MIAE 312", "INDU 311", "INDU 320", "INDU 412"],
     ["MIAE 311", "MIAE 312", "MIAE 380", "MIAE 383", "ENGR 391", "ENGR 392",
      "INDU 311", "INDU 320", "INDU 324", "INDU 330", "INDU 412", "INDU 475",
      "MANA 300", "BANA 478", "ENGR 411"]),
    ("winter-2029", "Winter 2029", 3, False,
     ["INDU 371", "MIAE 380", "ENGR 391", "ENGR 392", "INDU 441"],
     ["INDU 371", "INDU 321", "MIAE 380", "MIAE 383", "ENGR 391", "ENGR 392",
      "INDU 424", "INDU 441", "INDU 466", "MANA 300", "BANA 478",
      "ENGR 411", "ENGR 412"]),
    ("fall-2029", "Fall 2029", 4, False,
     ["INDU 324", "INDU 330", "INDU 421", "INDU 423", "INDU 490"],
     ["INDU 324", "INDU 330", "INDU 421", "INDU 423", "INDU 490", "INDU 410",
      "INDU 475", "MIAE 383", "MANA 300", "BANA 478",
      "ENGR 411", "ENGR 412"]),
    ("winter-2030", "Winter 2030", 4, False,
     ["INDU 490", "INDU 342", "INDU 321", "MIAE 383", "INDU 480"],
     ["INDU 490", "INDU 342", "INDU 321", "INDU 424", "INDU 466", "INDU 480",
      "INDU 431", "MIAE 383", "MANA 300", "BANA 478",
      "ENGR 411", "ENGR 412"]),
    ("fall-2030", "Fall 2030", 5, True,
     ["INDU 410", "INDU 475", "MANA 300", "BANA 478"],
     ["INDU 410", "INDU 475", "MANA 300", "BANA 478", "ENGR 411",
      "ENGR 412"]),
    ("winter-2031", "Winter 2031", 5, True,
     ["INDU 466", "INDU 424", "INDU 431"],
     ["INDU 466", "INDU 424", "INDU 431",
      "ENGR 411", "ENGR 412", "INDU 411", "INDU 498"]),
]

# Courses before Fall 2027, for the progress tree (progress.html) and the
# completed-course tracker. Titles/credits from the official 2026-27
# course table (data/course-table-2026-27.md); prereqs from the same table.
# code -> (title, credits, term taken, prereq codes)
PRIOR = {
    "MATH 203": ("Differential and Integral Calculus I", 3, "Before Concordia", []),
    "MATH 204": ("Vectors and Matrices", 3, "Before Concordia", []),
    "MATH 205": ("Differential and Integral Calculus II", 3, "Before Concordia", []),
    "CHEM 205": ("General Chemistry I", 3, "Before Concordia", []),
    "PHYS 204": ("Mechanics", 3, "Before Concordia", []),
    "MIAE 215": ("Programming for Mechanical, Industrial and Aerospace Engineers", 3.5, "Fall 2026", ["MATH 204"]),
    "MIAE 221": ("Materials Science", 3, "Fall 2026", ["CHEM 205"]),
    "ENGR 213": ("Applied Ordinary Differential Equations", 3, "Fall 2026", ["MATH 205"]),
    "INDU 211": ("Introduction to Production and Manufacturing Systems", 3, "Fall 2026", []),
    "ACCO 220": ("Financial and Managerial Accounting", 3, "Winter 2027", []),
    "ENGR 201": ("Professional Practice and Responsibility", 1.5, "Winter 2027", []),
    "ENGR 233": ("Applied Advanced Calculus", 3, "Winter 2027", ["MATH 204", "MATH 205"]),
    "ENGR 245": ("Mechanical Analysis", 3, "Winter 2027", ["PHYS 204", "ENGR 213"]),
    "PHYS 205": ("Electricity and Magnetism", 3, "Winter 2027", ["MATH 203", "PHYS 204"]),
}

# Starting progress state (verified Nov 30, 2026). The site seeds
# localStorage from this on first run; he updates it himself as he
# progresses (tree page or builder). Same state drives both pages.
PROGRESS_SEED = {
    "completed": ["MATH 203", "MATH 204", "MATH 205", "CHEM 205", "PHYS 204"],
    "taking": ["MIAE 215", "MIAE 221", "ENGR 213", "INDU 211",
               "ACCO 220", "ENGR 201", "ENGR 233", "ENGR 245"],
    "waitlisted": ["PHYS 205"],
}

# Verified Winter 2027 enrolled/waitlisted meeting & room details shown on the
# Progress tree when clicking one of those courses.
WINTER_2027_DETAILS = {
    "ACCO 220": "Enrolled (Winter 2027): Wed 5:45–8:15 PM, MB 3.210 · Yijing Jiang",
    "ENGR 201": "Enrolled (Winter 2027): Online lecture + TUT Wed 4:15–5:05 PM, MB 5.255",
    "ENGR 233": "Enrolled (Winter 2027): LEC Tue/Thu 8:45–10:00 AM, H 110 (Alireza Nazemi) + TUT Mon 8:20–10:00 AM",
    "ENGR 245": "Enrolled (Winter 2027): LEC Tue/Thu 1:15–2:30 PM, H 435 (Rajamohan Ganesan) + TUT Tue 11:45 AM–12:35 PM",
    "PHYS 205": "Waitlisted (Winter 2027): Online (eConcordia), waitlist position 50",
}

# prereq: code -> ([must-be-done-before], [before-or-same-term])
PREREQ = {
    "ENGR 233": (["MATH 204", "MATH 205"], []),
    "ENGR 245": (["PHYS 204"], ["ENGR 213"]),
    "ENGR 251": (["MATH 203"], []),
    "ENGR 311": (["ENGR 213", "ENGR 233"], []),
    "ENGR 371": (["ENGR 213", "ENGR 233"], []),
    "ENGR 391": (["ENGR 213", "ENGR 233", "MIAE 215"], []),
    "ENGR 392": (["ENCS 282", "ENGR 201", "ENGR 202"], []),
    "ENGR 411": (["ENCS 282"], []),
    "ENGR 412": (["ENCS 282"], []),
    "MIAE 311": (["MIAE 313"], []),
    "MIAE 312": ([], ["MIAE 311"]),
    "MIAE 313": (["MIAE 211"], []),
    "MIAE 380": (["ENCS 282", "MIAE 211"], []),
    "MIAE 383": (["ENGR 371", "MIAE 215"], []),
    "INDU 311": (["ENGR 371"], []),
    "INDU 320": (["INDU 323"], []),
    "INDU 321": (["INDU 320"], []),
    "INDU 323": (["ENGR 213", "ENGR 233", "INDU 211", "MIAE 215"], []),
    "INDU 324": (["INDU 323"], []),
    "INDU 330": (["ENCS 282"], ["ENGR 301"]),
    "INDU 342": (["INDU 324"], []),
    "INDU 371": (["ENGR 371"], []),
    "INDU 372": (["ENGR 371"], []),
    "INDU 410": (["MIAE 311"], ["MIAE 312"]),
    "INDU 411": (["MIAE 311"], ["MIAE 312"]),
    "INDU 412": (["ENGR 371"], []),
    "INDU 421": (["INDU 320"], ["INDU 311"]),
    "INDU 423": (["INDU 320"], []),
    "INDU 424": (["INDU 320"], []),
    "INDU 431": (["INDU 324"], []),
    "INDU 441": (["INDU 372"], []),
    "INDU 466": (["ENGR 371", "INDU 320"], []),
    "INDU 475": (["INDU 372"], []),
    "INDU 480": (["INDU 311", "INDU 324"], []),
    "INDU 490": (["ENGR 301", "MIAE 380"], ["INDU 421"]),
    "PHYS 205": (["MATH 203", "PHYS 204"], []),
}
# courses done before Fall 2027. PHYS 205 is in here now: he takes it in
# Winter 2027 (waitlist, position 50), so by Fall 2027 it is done — it no
# longer sits in the Fall 2027 recommended list (removed Nov 30, 2026).
DONE_BEFORE = {"MATH 203", "MATH 204", "MATH 205", "CHEM 205", "PHYS 204",
               "MIAE 215", "MIAE 221", "ENGR 213", "INDU 211", "ACCO 220",
               "ENGR 201", "ENGR 233", "ENGR 245", "PHYS 205"}
DONE_CREDITS = 41  # 15 (MATH/CHEM/PHYS) + 12.5 (Fall 2026) + 13.5 (Winter 2027 incl. PHYS 205)

FALL_ONLY = {"MIAE 311", "MIAE 312", "INDU 311", "INDU 320",
             "INDU 324", "INDU 330", "INDU 410", "INDU 412", "INDU 421",
             "INDU 423", "INDU 475", "INDU 490"}
WINTER_ONLY = {"INDU 321", "INDU 342", "INDU 371", "INDU 372", "INDU 424",
               "INDU 431", "INDU 441", "INDU 466", "INDU 480", "INDU 323"}

NOT_OFFERED = {"INDU 411", "INDU 498"}  # in the official table but n/a in every 2026-27 term

# Requirement notes for courses gated by permission or a credit count
# instead of prerequisite courses. The progress tree places courses by
# prerequisite COURSES only (his rule: left = no prerequisite courses), so
# these stay where their course prereqs put them and show the gate as a
# note instead. Checked against the current Concordia calendar and the
# official 2026-27 IE table on 2026-12-01.
GATE_NOTE = {
    "INDU 498": "No prerequisite courses — needs Department Chair permission (calendar). Not offered in any 2026-27 term.",
    "BANA 478": "No prerequisite courses for IE students — needs JMSB permission (official IE table). Other IE Elective: at most one from that list.",
    "MANA 300": "No prerequisite courses for IE students — needs department permission (official IE table). Other IE Elective: at most one from that list.",
    "ENGR 411": "Needs ENCS 282 + department permission. Other IE Elective: at most one from that list.",
    "ENGR 412": "Needs ENCS 282, 75 program credits, a 3.00 CGPA and department permission. Other IE Elective: at most one from that list.",
}


# Elective groups (current calendar 71.40.2, checked 2026-12-01). The
# progress page shows these as their own "pick from a list" section, not as
# boxes in the required-course tree. Rule: 12 elective credits minimum, at
# least 3 INDU courses, at most 1 course from the Other list.
ELECTIVE_CREDITS_MIN = 12
# Degree credit blocks (calendar 71.40.2): 27 Engineering Core (ACCO 220 is
# the General Education course for IE) + 81 IE Core + 12 electives = 120.
# MATH 203/204/205, CHEM 205, PHYS 204/205 are admission prerequisites —
# tracked on the page but NOT counted toward the 120.
PROGRAM_CREDITS = 120
CREDIT_BLOCKS = [
    {"id": "eng", "title": "Engineering Core", "credits": 27,
     "courses": ["ENGR 201", "ENGR 202", "ENGR 213", "ENGR 233", "ENGR 301",
                 "ENGR 371", "ENGR 391", "ENGR 392", "ENCS 282", "ACCO 220"]},
    {"id": "ie", "title": "IE Core", "credits": 81,
     "courses": ["ENGR 245", "ENGR 251", "ENGR 311", "INDU 211", "INDU 311",
                 "INDU 320", "INDU 321", "INDU 323", "INDU 324", "INDU 330",
                 "INDU 342", "INDU 371", "INDU 372", "INDU 412", "INDU 421",
                 "INDU 423", "INDU 490", "MIAE 211", "MIAE 215", "MIAE 221",
                 "MIAE 311", "MIAE 312", "MIAE 313", "MIAE 380", "MIAE 383"]},
]
ADMISSION_COURSES = ["MATH 203", "MATH 204", "MATH 205", "CHEM 205", "PHYS 204", "PHYS 205"]
CREDIT_MILESTONES = [
    {"credits": 75, "label": "75 cr — capstone (INDU 490) and ENGR 412 open"},
]
ELECTIVE_GROUPS = [
    {"id": "indu", "title": "INDU electives", "min": 3, "max": None,
     "rule": "Take at least 3 from this list.",
     "courses": ["INDU 410", "INDU 411", "INDU 424", "INDU 431", "INDU 441",
                 "INDU 466", "INDU 475", "INDU 480", "INDU 498"]},
    {"id": "other", "title": "Other IE electives", "min": 0, "max": 1,
     "rule": "Optional — at most 1 from this list counts.",
     "courses": ["BANA 478", "BTM 480", "ENGR 411", "ENGR 412", "MANA 300"]},
]
# BTM 480 has no sections (needs JMSB permission; non-placeable in the
# builder), but it is a real Other-list choice, so the progress page tracks it.
BTM_480_NODE = {"code": "BTM 480", "title": "Project Management", "credits": 3,
                "difficulty": None, "terms": [], "prereqs": [], "teachers": [],
                "prereqBefore": [], "prereqSame": [], "offered": ["fall", "winter"],
                "prior": False, "status": None,
                "prereqText": "Permission from JMSB (official 2026-27 IE table)",
                "gateNote": "No prerequisite courses for IE students — needs JMSB permission. Not placeable in the builder (no published sections). Other IE Elective: at most one from that list."}

def build_graph(semesters):
    """Prerequisite graph for the progress tree page (progress.html).

    Nodes: every course in CAT plus the prior courses (done / in progress /
    Winter 2027). Edges: prereq -> course, from PREREQ (before +
    before-or-same) and the PRIOR table. The tree page derives each node's
    state (completed / pending / available next / not taken yet) from the
    seed + the edges, so the data here stays dumb.
    """
    nodes = {}
    for code, c in CAT.items():
        terms = sorted({s["label"] for s in semesters
                        for x in s["courses"] if x["code"] == code})
        before, same = PREREQ.get(code, ([], []))
        teachers = sorted({s["teacher"] for s in c["sections"]
                           if s["teacher"] and s["teacher"] != NYK
                           and s["teacher"] != "No fixed teacher"})
        nodes[code] = {"code": code, "title": c["title"], "credits": c["credits"],
                       "difficulty": c["difficulty"], "terms": terms,
                       "prereqs": sorted(set(before + same)),
                       "prereqBefore": sorted(before), "prereqSame": sorted(same),
                       "offered": ([] if code in NOT_OFFERED else ["fall"] if code in FALL_ONLY
                                   else ["winter"] if code in WINTER_ONLY else ["fall", "winter"]),
                       "teachers": teachers, "prior": False,
                       "status": c.get("status"),
                       "prereqText": c.get("prereq") or "None"}
    for code, (title, credits, term, prereqs) in PRIOR.items():
        if code in nodes:
            # PHYS 205: keep the CAT entry (sections + difficulty) and just
            # mark where it was taken.
            nodes[code]["terms"] = [term]
            nodes[code]["prior"] = True
            if code in WINTER_2027_DETAILS:
                nodes[code]["scheduleNote"] = WINTER_2027_DETAILS[code]
            continue
        nodes[code] = {"code": code, "title": title, "credits": credits,
                       "difficulty": None, "terms": [term],
                       "prereqs": sorted(prereqs), "teachers": [],
                       "prereqBefore": sorted(prereqs), "prereqSame": [],
                       "prior": True, "status": None,
                       "scheduleNote": WINTER_2027_DETAILS.get(code),
                       "prereqText": ", ".join(sorted(prereqs)) or "None"}
    nodes["BTM 480"] = dict(BTM_480_NODE)
    for code, n in nodes.items():
        if code in ABOUT:
            n["about"] = ABOUT[code]
    for b in CREDIT_BLOCKS:
        got = sum(nodes[c]["credits"] for c in b["courses"])
        assert got == b["credits"], f"{b['title']} sums to {got}, calendar says {b['credits']}"
    every = {c for b in CREDIT_BLOCKS for c in b["courses"]} | set(ADMISSION_COURSES)
    every |= {c for g in ELECTIVE_GROUPS for c in g["courses"]}
    assert every == set(nodes), f"credit blocks do not cover every node: {sorted(set(nodes) ^ every)}"
    for g in ELECTIVE_GROUPS:
        for code in g["courses"]:
            assert code in nodes, f"elective {code} is not a tree node"
            nodes[code]["electiveGroup"] = g["id"]
    for code, why in GATE_NOTE.items():
        assert code in nodes, f"GATE_NOTE names {code}, which is not a tree node"
        nodes[code]["gateNote"] = why
    edges = sorted({(p, code) for code, n in nodes.items()
                    for p in n["prereqs"] if p in nodes})
    return {"nodes": [nodes[k] for k in sorted(nodes)],
            "edges": [list(e) for e in edges],
            "seed": PROGRESS_SEED,
            "credits": {"program": PROGRAM_CREDITS, "blocks": CREDIT_BLOCKS,
                        "admission": ADMISSION_COURSES,
                        "milestones": CREDIT_MILESTONES},
            "electives": {"minCredits": ELECTIVE_CREDITS_MIN,
                          "groups": ELECTIVE_GROUPS}}


def build():
    semesters = []
    for sem_id, label, year, overflow, recommended, course_codes in SEMESTERS:
        courses = []
        for code in course_codes:
            c = dict(CAT[code])
            if code in ABOUT:
                c["about"] = ABOUT[code]
            if code == "INDU 490":
                c["sections"] = [
                    s for s in c["sections"]
                    if (s["id"].endswith("-W") if sem_id.startswith("winter") else not s["id"].endswith("-W"))
                ]
            courses.append(c)
        if sem_id == "winter-2031":
            courses.append(dict(PM_NULL))
        semesters.append({"id": sem_id, "label": label, "year": year,
                          "overflow": overflow, "recommended": list(recommended),
                          "courses": courses})
    return {
        "meta": {
            "student": "Mohamed",
            "program": "Industrial Engineering, Concordia (September Entry)",
            "goal": "Finish in 4 years (through Winter 2030), overflow Fall 2030 / Winter 2031",
            "built": "2026-11-30",
            "note": ("All Fall 2027+ times and teachers are estimates from 2026-27 patterns, marked with *. "
                     "Nothing is enrolled or saved — planning only. "
                     "PHYS 205 is taken in Winter 2027 (waitlist, position 50), so it is "
                     "not in the Fall 2027 plan; it is tracked as a prior course. "
                     "ACCO 220 (Winter 2027) is the General Education elective for IE students — no separate Gen Ed course is needed. "
                     "INDU 490 is a full-year course: enrol in Fall 2029, final report and presentation at the end of Winter 2030. "
                     "BTM 480 is listed once as a non-placeable entry (confirmed course, needs JMSB permission).")},
        "graph": build_graph(semesters),
        "milestones": [
            {"label": "200-level-before-400-level rule cleared", "when": "End of Winter 2028",
             "detail": "All 200-level required courses (ENGR 202, MIAE 211, ENCS 282) complete by end of Winter 2028 on the recommended path, before any 400-level course."},
            {"label": "75-credit checkpoint for the capstone", "when": "Before Fall 2029",
             "detail": "INDU 490 needs 75 program credits plus ENGR 301, MIAE 380 and INDU 421 (previously or concurrently) — met before Fall 2029 on the recommended path."},
            {"label": "Capstone is a full-year course", "when": "Fall 2029 – Winter 2030",
             "detail": "INDU 490 (6 cr) is a full-year course: enrol in Fall 2029, final report and presentation at the end of Winter 2030."},
            {"label": "IE electives: 12 credits minimum", "when": "By graduation",
             "detail": "IE needs at least 12 elective credits including at least 3 INDU elective courses, and at most one course from the Other IE Elective list (BANA 478, BTM 480, ENGR 411, ENGR 412, MANA 300) — calendar section 71.40.2."},
        ],
        "semesters": semesters}


def mins(t):
    h, m = t.split(":")
    return int(h) * 60 + int(m)


def verify(d):
    errs, warns = [], []
    assert len(d["semesters"]) == 9, "need 9 semesters (Winter 2027 + Fall 2027 - Winter 2031)"
    done = set(DONE_BEFORE)
    credits = DONE_CREDITS
    seen_rec = set()
    for sem in d["semesters"]:
        sid = sem["id"]
        if sid == "winter-2027":
            # Current upcoming enrolled term (real published schedule); verified separately.
            for c in sem["courses"]:
                for s in c["sections"]:
                    for mt in s["meetings"]:
                        if mt["kind"] not in ("LEC", "LAB", "TUT"):
                            errs.append(f"{sid}: {c['code']} {s['id']} bad kind {mt['kind']}")
                        for day in mt["days"]:
                            if day not in DAYS:
                                errs.append(f"{sid}: {c['code']} {s['id']} bad day {day}")
                        if not (mins(mt["start"]) < mins(mt["end"])):
                            errs.append(f"{sid}: {c['code']} {s['id']} bad time range")
            continue
        is_fall = sid.startswith("fall")
        rec = sem["recommended"]
        codes = [c["code"] for c in sem["courses"] if c["code"] is not None]
        if len(rec) > 5:
            errs.append(f"{sid}: recommended has {len(rec)} codes (>5)")
        for code in rec:
            if code not in codes:
                errs.append(f"{sid}: recommended {code} not in courses")
        # difficulty: <=2 hard in recommended
        hards = [c for c in sem["courses"] if c["code"] in rec and c["difficulty"]["level"] == "hard"]
        if len(hards) > 2:
            errs.append(f"{sid}: {len(hards)} hard in recommended: {[c['code'] for c in hards]}")
        for c in sem["courses"]:
            if c["code"] is None:
                continue
            if c["code"] == "BTM 480":
                errs.append(f"{sid}: BTM 480 must not appear")
            d = c["difficulty"]
            if d["level"] not in ("easy", "medium", "hard"):
                errs.append(f"{sid}: {c['code']} bad difficulty level {d['level']}")
            if not isinstance(d["score"], int) or not 1 <= d["score"] <= 5:
                errs.append(f"{sid}: {c['code']} bad difficulty score {d['score']}")
            if d["source"] not in ("first-pass estimate", "reddit"):
                errs.append(f"{sid}: {c['code']} bad difficulty source {d['source']}")
            if d["source"] == "reddit" and not d["sourceUrl"]:
                errs.append(f"{sid}: {c['code']} reddit-sourced difficulty needs sourceUrl")
            if d["source"] == "first-pass estimate" and d["sourceUrl"] is not None:
                errs.append(f"{sid}: {c['code']} first-pass difficulty must have null sourceUrl")
            if "workload" in c:
                errs.append(f"{sid}: {c['code']} still has a workload field")
            if c["code"] in FALL_ONLY and not is_fall and not (c["code"] == "INDU 490" and sid == "winter-2030"):
                errs.append(f"{sid}: {c['code']} is Fall-only but listed in Winter")
            if c["code"] in WINTER_ONLY and is_fall:
                errs.append(f"{sid}: {c['code']} is Winter-only but listed in Fall")
            for s in c["sections"]:
                if not s["estimated"]:
                    errs.append(f"{sid}: {c['code']} {s['id']} estimated flag missing")
                for mt in s["meetings"]:
                    if mt["kind"] not in ("LEC", "LAB", "TUT"):
                        errs.append(f"{sid}: {c['code']} {s['id']} bad kind {mt['kind']}")
                    for day in mt["days"]:
                        if day not in DAYS:
                            errs.append(f"{sid}: {c['code']} {s['id']} bad day {day}")
                    if not (mins(mt["start"]) < mins(mt["end"])):
                        errs.append(f"{sid}: {c['code']} {s['id']} bad time range")
                if not s["meetings"] and not s["online"]:
                    if "not verified" not in s["note"] and "continuation" not in s["note"].lower():
                        errs.append(f"{sid}: {c['code']} {s['id']} in-person section with no meetings and no explanation")
                if s["online"] and s["meetings"]:
                    errs.append(f"{sid}: {c['code']} {s['id']} online but has meetings")
        # prereq check for recommended (before-or-same uses this semester's rec)
        for code in rec:
            before, same = PREREQ.get(code, ([], []))
            for req in before:
                if req not in done:
                    errs.append(f"{sid}: recommended {code} needs {req} before (not done)")
            for req in same:
                if req not in done and req not in rec:
                    errs.append(f"{sid}: recommended {code} needs {req} before-or-same")
            if code == "MANA 300" and credits < 60:
                errs.append(f"{sid}: recommended MANA 300 needs 60 credits (have {credits})")
            if code == "ENGR 412" and credits < 75:
                errs.append(f"{sid}: recommended ENGR 412 needs 75 credits (have {credits})")
            if code != "INDU 490" and code in seen_rec:
                errs.append(f"{sid}: {code} recommended twice")
            seen_rec.add(code)
        # eligibility + completeness for the whole courses list
        for code in codes:
            if code == "INDU 490" and code in seen_rec and sem["id"] == "winter-2030":
                continue  # full-year continuation, not a new enrolment
            before, same = PREREQ.get(code, ([], []))
            for req in before:
                if req not in done:
                    errs.append(f"{sid}: listed {code} needs {req} before (not done)")
            for req in same:
                if req not in done and req not in rec:
                    errs.append(f"{sid}: listed {code} needs {req} before-or-same")
            if code == "MANA 300" and credits < 60:
                errs.append(f"{sid}: listed MANA 300 needs 60 credits (have {credits})")
            if code == "ENGR 412" and credits < 75:
                errs.append(f"{sid}: listed ENGR 412 needs 75 credits (have {credits})")
        # completeness: every eligible course must be listed
        for code in CAT:
            if code in codes or code in seen_rec:
                continue
            if code in done:
                continue  # already done (e.g. PHYS 205, taken Winter 2027)
            if code in NOT_OFFERED:
                continue  # in the official table but n/a in every 2026-27 term
            if code in FALL_ONLY and not is_fall:
                continue
            if code in WINTER_ONLY and is_fall:
                continue
            before, same = PREREQ.get(code, ([], []))
            if all(r in done for r in before) and all(r in done or r in rec for r in same):
                if code == "MANA 300" and credits < 60:
                    continue
                if code == "ENGR 412" and credits < 75:
                    continue
                errs.append(f"{sid}: eligible {code} is missing from courses")
        # advance: recommended courses become done
        for code in rec:
            done.add(code)
            if code != "INDU 490" or sem["id"] == "fall-2029":
                credits += CAT[code]["credits"]
    return errs, warns


if __name__ == "__main__":
    data = build()
    errs, warns = verify(data)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
    print("wrote", OUT)
    for sem in data["semesters"]:
        rec = sem["recommended"]
        cr = sum(CAT[c]["credits"] for c in rec if c != "INDU 490" or sem["id"] == "fall-2029")
        print(f"{sem['label']:>13}: {len(sem['courses'])} courses, recommended {rec} ({cr} cr)")
    if warns:
        print(f"\n{len(warns)} KNOWN EXCEPTION(S):")
        for w in warns:
            print(" -", w)
    if errs:
        print(f"\n{len(errs)} VERIFICATION ERROR(S):")
        for e in errs:
            print(" -", e)
        raise SystemExit(1)
    print("\nAll checks passed.")
