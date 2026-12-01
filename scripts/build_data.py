#!/usr/bin/env python3
"""Regenerate the Course Sequence site's data files from the JSON sources.

The JSON files are the source of truth (same approach as the Master Video
Styles site: edit the data, re-run the build script, don't hand-edit the
generated files). The deployed site needs no build step: index.html loads the
generated .js wrappers directly.

Run `python3 scripts/build_data.py` from the repo root after editing
data/catalog.json or data/teachers.json. It writes:
  data/catalog.js  <- window.PLAN_CATALOG  (from data/catalog.json)
  data/teachers.js <- window.PLAN_TEACHERS (from data/teachers.json)

It also validates the difficulty field on every course: level must be
easy/medium/hard, score 1-5, source one of "first-pass estimate" / "rmp" /
"reddit", and sourceUrl must be set whenever source is "reddit".
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def load_json(name):
    return json.loads((ROOT / "data" / name).read_text(encoding="utf-8"))


def write_wrapper(name, var, data):
    text = "window.%s = %s;\n" % (var, json.dumps(data, indent=2, ensure_ascii=False))
    (ROOT / "data" / name).write_text(text, encoding="utf-8")


def validate_catalog(catalog):
    errors = []
    for sem in catalog.get("semesters", []):
        for course in sem.get("courses", []):
            d = course.get("difficulty")
            where = "%s / %s" % (sem.get("id"), course.get("code"))
            if not isinstance(d, dict):
                errors.append("%s: missing difficulty object" % where)
                continue
            if d.get("level") not in ("easy", "medium", "hard"):
                errors.append("%s: difficulty.level must be easy/medium/hard" % where)
            score = d.get("score")
            if not isinstance(score, (int, float)) or not 1 <= score <= 5:
                errors.append("%s: difficulty.score must be 1-5" % where)
            if d.get("source") not in ("first-pass estimate", "rmp", "reddit"):
                errors.append("%s: difficulty.source must be first-pass estimate/rmp/reddit" % where)
            if d.get("source") == "reddit" and not d.get("sourceUrl"):
                errors.append("%s: reddit-sourced difficulty needs sourceUrl" % where)
            for key in ("hoursPerWeek", "why", "sourceUrl", "bestTeacher", "worstTeacher"):
                if key not in d:
                    errors.append("%s: difficulty missing %s" % (where, key))
    return errors


def main():
    catalog_path = ROOT / "data" / "catalog.json"
    teachers_path = ROOT / "data" / "teachers.json"
    if not catalog_path.exists():
        print("data/catalog.json not found — nothing to build yet", file=sys.stderr)
        return 1
    catalog = load_json("catalog.json")
    errors = validate_catalog(catalog)
    if errors:
        print("catalog.json failed validation:", file=sys.stderr)
        for e in errors:
            print("  - " + e, file=sys.stderr)
        return 1
    write_wrapper("catalog.js", "PLAN_CATALOG", catalog)
    if teachers_path.exists():
        write_wrapper("teachers.js", "PLAN_TEACHERS", load_json("teachers.json"))
    n_courses = sum(len(s.get("courses", [])) for s in catalog.get("semesters", []))
    print("OK: %d semesters, %d courses, data/*.js regenerated" %
          (len(catalog.get("semesters", [])), n_courses))
    return 0


if __name__ == "__main__":
    sys.exit(main())
