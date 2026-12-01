/* Course Sequence — interactive schedule builder & overview directory.
   Data: data/catalog.js (window.PLAN_CATALOG), data/teachers.js (window.PLAN_TEACHERS).
   Persistence: planner-store.js (window.PlannerStore — account-free localStorage).
   Open index.html directly (file://) — no server or account needed. */
(function () {
  'use strict';

  var CAT = (typeof window.PLAN_CATALOG !== 'undefined') ? window.PLAN_CATALOG : null;
  var TEACHERS = (typeof window.PLAN_TEACHERS !== 'undefined') ? window.PLAN_TEACHERS : null;

  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  var DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };
  var PALETTE = ['#2e6fb7', '#7d3c98', '#148f77', '#b9770e', '#c0392b', '#1a5276', '#6c3483', '#117a65', '#935116', '#2c3e50'];
  var store = window.PlannerStore;
  var state = {
    semesterId: null,
    selectedCourse: null,
    selectedPlacement: null,
    sectionSort: 'best',
    sectionFilter: 'all',
    bubbleRatingFilter: 'all',
    showCompletedInTerm: false
  };

  function $(s) { return document.querySelector(s); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function normName(n) { return String(n || '').toLowerCase().replace(/[^a-z]/g, ''); }
  function toMin(t) { var p = String(t).split(':'); return (+p[0]) * 60 + (+p[1] || 0); }
  function fmtTime(t) {
    if (!t) return '';
    var p = String(t).split(':'), h = +p[0], m = p[1] || '00';
    var ap = h >= 12 ? 'PM' : 'AM', h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + m + ' ' + ap;
  }
  function fmtCredits(cr) {
    return Number.isInteger(cr) ? String(cr) : cr.toFixed(1);
  }
  function colorFor(code) {
    var h = 0; for (var i = 0; i < code.length; i++) h = (h * 31 + code.charCodeAt(i)) >>> 0;
    return PALETTE[h % PALETTE.length];
  }
  function initials(name) {
    return String(name || '?').split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase();
  }
  function teacherRecord(name) {
    if (!TEACHERS || !TEACHERS.teachers) return null;
    var n = normName(name);
    for (var i = 0; i < TEACHERS.teachers.length; i++) {
      if (normName(TEACHERS.teachers[i].name) === n) return TEACHERS.teachers[i];
    }
    return null;
  }
  function sectionRmp(sec) {
    if (!sec) return null;
    if (typeof sec.rmp === 'number') return sec.rmp;
    var rec = teacherRecord(sec.teacher || '');
    return (rec && typeof rec.rmp === 'number') ? rec.rmp : null;
  }
  function rmpClass(rmp) {
    if (typeof rmp !== 'number') return 'none';
    if (rmp >= 3.5) return 'good';
    if (rmp >= 2.5) return 'mid';
    return 'bad';
  }
  function rmpUrlFor(name) {
    var rec = teacherRecord(name);
    if (rec && rec.rmpUrl) return rec.rmpUrl;
    return 'https://www.ratemyprofessors.com/search/professors?q=' + encodeURIComponent(name + ' Concordia');
  }
  function isSchedulable(sec) {
    return Boolean(sec && (sec.online || (sec.meetings && sec.meetings.length > 0)));
  }
  function isEveningSection(sec) {
    if (!sec || sec.online || !sec.meetings || !sec.meetings.length) return false;
    return sec.meetings.some(function (m) { return toMin(m.start) >= 17 * 60 || toMin(m.end) >= 18 * 60; });
  }
  function makeInteractiveCard(card, onActivate) {
    card.setAttribute('role', 'button');
    card.tabIndex = 0;
    card.addEventListener('click', onActivate);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onActivate();
      }
    });
  }

  /* ---------- difficulty (new schema, legacy workload fallback) ---------- */
  function difficultyLevel(course) {
    if (course.difficulty && course.difficulty.level) return course.difficulty.level;
    var w = course.workload || 'yellow';
    return w === 'green' ? 'easy' : (w === 'red' ? 'hard' : 'medium');
  }
  function difficultyDotClass(course) {
    var l = difficultyLevel(course);
    return l === 'easy' ? 'green' : (l === 'hard' ? 'red' : 'yellow');
  }
  function difficultyText(course) {
    var d = course.difficulty;
    if (d) {
      var t = 'workload: ' + d.level + (typeof d.score === 'number' ? ' (' + d.score + '/5)' : '');
      if (d.why) t += ' — ' + d.why;
      if (typeof d.hoursPerWeek === 'number') t += ' · ~' + d.hoursPerWeek + ' hrs/week';
      if (d.source === 'first-pass estimate') t += ' · first-pass estimate';
      if (d.source === 'reddit') {
        t += ' · Reddit r/Concordia';
        if (d.bestTeacher) t += ' · Reddit best: ' + d.bestTeacher;
        if (d.worstTeacher) t += ' · Reddit worst: ' + d.worstTeacher;
      }
      return t;
    }
    return 'workload: ' + (course.workload || 'medium') + (course.workloadNote ? ' — ' + course.workloadNote : '');
  }

  /* ---------- placements & progress (shared via PlannerStore) ---------- */
  var placements = {};
  var progress = { completed: [], taking: [], planned: [], waitlisted: [] };

  function placedFor(semId) {
    return (placements[semId] || []).filter(function (p) { return !isCompleted(p.course); });
  }
  function saveSemester(items) {
    store.setSemester(currentSemester().id, items);
    placements = store.schedules();
  }
  function placedCourses(semId) { return placedFor(semId).map(function (p) { return p.course; }); }
  function refreshLocal() {
    progress = store.progress();
    placements = store.schedules();
    ensureInjected();
    if (state.selectedCourse && isCompleted(state.selectedCourse) && !state.showCompletedInTerm) {
      state.selectedCourse = null;
      state.selectedPlacement = null;
    }
    renderAll();
  }
  function isCompleted(code) { return progress.completed.indexOf(code) !== -1; }
  function progressStatus(code) { return store.statusOf(code, progress, placements); }
  function allTrackedCodes() {
    // Required courses only — electives are tracked in their own zone/credits.
    if (CAT && CAT.graph && CAT.graph.nodes) return CAT.graph.nodes.filter(function (n) { return !n.electiveGroup; }).map(function (n) { return n.code; });
    var seen = {};
    CAT.semesters.forEach(function (s) { (s.courses || []).forEach(function (c) { if (c.code) seen[c.code] = true; }); });
    return Object.keys(seen);
  }
  function courseKey(course) { return course.code || ('nc:' + course.title); }
  function findCourse(sem, code) {
    return (sem.courses || []).filter(function (c) { return courseKey(c) === code || c.code === code; })[0] || null;
  }
  function findSection(course, sectionId) {
    if (!course) return null;
    return (course.sections || []).filter(function (s) { return s.id === sectionId; })[0] || null;
  }
  function currentSemester() {
    if (!CAT) return null;
    return CAT.semesters.filter(function (s) { return s.id === state.semesterId; })[0] || CAT.semesters[0];
  }
  function semesterFromUrl() {
    try {
      var q = new URLSearchParams(window.location.search);
      var id = q.get('sem');
      if (id && CAT && CAT.semesters.some(function (s) { return s.id === id; })) return id;
    } catch (e) { /* old browser: ignore */ }
    return null;
  }
  function syncUrlSemester() {
    try {
      var u = new URL(window.location.href);
      u.searchParams.set('sem', state.semesterId);
      window.history.replaceState(null, '', u.toString());
    } catch (e) { /* file:// or old browser: ignore */ }
  }

  /* ---------- overlap helpers ---------- */
  function meetingsOverlap(a, b) {
    if (a.day !== b.day) return false;
    return toMin(a.start) < toMin(b.end) && toMin(b.start) < toMin(a.end);
  }
  function sectionMeetings(section) {
    var out = [];
    if (!section) return out;
    (section.meetings || []).forEach(function (m) {
      (m.days || []).forEach(function (d) {
        out.push({ day: d, start: m.start, end: m.end, kind: m.kind || 'LEC' });
      });
    });
    return out;
  }
  function sectionsClash(secA, secB) {
    var ma = sectionMeetings(secA), mb = sectionMeetings(secB);
    for (var i = 0; i < ma.length; i++) {
      for (var j = 0; j < mb.length; j++) {
        if (meetingsOverlap(ma[i], mb[j])) return true;
      }
    }
    return false;
  }
  function gridMeetings(semId) {
    var sem = currentSemester(), out = [];
    placedFor(semId).forEach(function (p) {
      var course = findCourse(sem, p.course);
      if (!course) return;
      var sec = findSection(course, p.sectionId);
      if (!sec) return;
      sectionMeetings(sec).forEach(function (m) {
        out.push({ course: p.course, sectionId: p.sectionId, section: sec, meeting: m });
      });
    });
    return out;
  }
  function clashingCoursesIn(semId) {
    var sem = currentSemester();
    var list = placedFor(semId);
    var map = {};
    var pairCount = 0;
    for (var i = 0; i < list.length; i++) {
      var ca = findCourse(sem, list[i].course);
      var sa = findSection(ca, list[i].sectionId);
      for (var j = i + 1; j < list.length; j++) {
        var cb = findCourse(sem, list[j].course);
        var sb = findSection(cb, list[j].sectionId);
        if (sa && sb && sectionsClash(sa, sb)) {
          pairCount++;
          (map[list[i].course] = map[list[i].course] || []).push(list[j].course);
          (map[list[j].course] = map[list[j].course] || []).push(list[i].course);
        }
      }
    }
    return { byCourse: map, pairCount: pairCount };
  }
  function sectionOverlapsGrid(section, semId, ignoreCourse) {
    var mine = sectionMeetings(section);
    var others = gridMeetings(semId).filter(function (g) { return g.course !== ignoreCourse; });
    for (var i = 0; i < mine.length; i++) {
      for (var j = 0; j < others.length; j++) {
        if (meetingsOverlap(mine[i], others[j].meeting)) return true;
      }
    }
    return false;
  }

  /* ---------- actions ---------- */
  function placeSection(courseCode, sectionId) {
    var sem = currentSemester(), semId = sem.id;
    var list = placedFor(semId).map(function (p) { return { course: p.course, sectionId: p.sectionId }; });
    var existing = list.filter(function (p) { return p.course === courseCode; })[0];
    if (!existing && placedCourses(semId).length >= 5) {
      var w = $('#max-warning');
      if (w) {
        w.hidden = false;
        setTimeout(function () { w.hidden = true; }, 6000);
      }
      return false;
    }
    if (existing) existing.sectionId = sectionId;
    else list.push({ course: courseCode, sectionId: sectionId });
    saveSemester(list);
    state.selectedCourse = courseCode;
    state.selectedPlacement = courseCode + '|' + sectionId;
    renderAll();
    return true;
  }
  function removePlacement(courseCode) {
    var semId = currentSemester().id;
    saveSemester(placedFor(semId).filter(function (p) { return p.course !== courseCode; }));
    if (state.selectedPlacement && state.selectedPlacement.indexOf(courseCode + '|') === 0) state.selectedPlacement = null;
    renderAll();
  }

  /* ---------- eligibility: what THIS student can take in a given term ----------
     A prereq counts as done for term T when it is completed, planned in an
     earlier term of the builder, or in progress/waitlisted in a term before T.
     Same-term co-reqs may also sit on T's schedule. 400-level courses also
     need every required 200-level course done (calendar 71.10.4). */
  var NODE = {};
  var COURSE_INDEX = {};
  function seasonOf(sem) { return /^fall/i.test(sem.id) ? 'fall' : 'winter'; }
  function termOrd(label) {
    var m = /(Fall|Winter|Summer)\s+(\d{4})/i.exec(label || '');
    if (!m) return -Infinity;
    var s = m[1].toLowerCase();
    return (+m[2]) * 3 + (s === 'winter' ? 0 : s === 'summer' ? 1 : 2);
  }
  function buildIndexes() {
    NODE = {}; COURSE_INDEX = {};
    ((CAT.graph && CAT.graph.nodes) || []).forEach(function (n) { NODE[n.code] = n; });
    CAT.semesters.forEach(function (sem) {
      var season = seasonOf(sem);
      (sem.courses || []).forEach(function (c) {
        if (!c.code || c.addedBySearch) return;
        var slot = COURSE_INDEX[c.code] = COURSE_INDEX[c.code] || {};
        if (!slot[season]) slot[season] = c;
      });
    });
  }
  function courseFor(code, season) {
    var slot = COURSE_INDEX[code];
    if (!slot) return null;
    if (slot[season]) return slot[season];
    var n = NODE[code];
    if (n && n.offered && n.offered.indexOf(season) !== -1) return slot.fall || slot.winter || null;
    return null;
  }
  function currentOrd() { return termOrd(CAT.semesters[0].label); }
  function placedOrd(code) {
    var best = null;
    CAT.semesters.forEach(function (s) {
      if ((placements[s.id] || []).some(function (p) { return p.course === code; })) {
        var o = termOrd(s.label);
        if (best === null || o < best) best = o;
      }
    });
    return best;
  }
  function doneBy(code, ord) {
    if (isCompleted(code)) return true;
    var po = placedOrd(code);
    if (po !== null && po < ord) return true;
    var st = progressStatus(code);
    if (st === 'taking' || st === 'waitlisted') {
      var n = NODE[code];
      var o = (n && n.prior) ? termOrd((n.terms || [])[0]) : currentOrd();
      return (o === -Infinity ? currentOrd() : o) < ord;
    }
    return false;
  }
  function required200() {
    return Object.keys(NODE).filter(function (c) {
      return !NODE[c].electiveGroup && /\s2\d\d$/.test(c);
    });
  }
  /* Why the student cannot take `code` in `sem` yet — null when ready. */
  function blockers(code, sem) {
    var n = NODE[code];
    if (!n) return null;
    var season = seasonOf(sem), ord = termOrd(sem.label);
    if (n.status === 'not offered') return { kind: 'notoffered', why: 'Not offered in 2026-27' };
    if (!courseFor(code, season)) {
      if (!COURSE_INDEX[code]) return { kind: 'notoffered', why: n.gateNote ? 'No sections listed — needs permission' : 'No sections listed' };
      var off = (n.offered || []);
      return { kind: 'notoffered', why: off.length === 1 ? (off[0] === 'fall' ? 'Fall only' : 'Winter only') : ('Not offered in ' + (season === 'fall' ? 'Fall' : 'Winter')) };
    }
    var onTerm = placedCourses(sem.id);
    var missing = (n.prereqBefore || []).filter(function (p) { return NODE[p] && !doneBy(p, ord); });
    var missingSame = (n.prereqSame || []).filter(function (p) {
      return NODE[p] && !doneBy(p, ord) && onTerm.indexOf(p) === -1 && !(placedOrd(p) === ord);
    });
    if (missing.length) return { kind: 'locked', why: 'Needs ' + missing.join(', ') + ' first' };
    if (missingSame.length) return { kind: 'locked', why: 'Take with ' + missingSame.join(', ') + ' (same term or earlier)' };
    if (/\s4\d\d$/.test(code)) {
      var left = required200().filter(function (c) { return !doneBy(c, ord); });
      if (left.length) return { kind: 'locked', why: '400-level rule: finish ' + left.slice(0, 3).join(', ') + (left.length > 3 ? ' +' + (left.length - 3) + ' more' : '') + ' first' };
    }
    return null;
  }
  function eligibility(code, sem) {
    var n = NODE[code];
    if (isCompleted(code)) return { kind: 'completed', why: 'Completed' };
    if (placedCourses(sem.id).indexOf(code) !== -1) return { kind: 'placed', why: 'On this term' };
    var st = progressStatus(code);
    if (st === 'taking') return { kind: 'taking', why: 'In progress' };
    if (st === 'waitlisted') return { kind: 'taking', why: 'Waitlisted' };
    var po = placedOrd(code);
    if (po !== null) {
      var where = CAT.semesters.filter(function (s) { return (placements[s.id] || []).some(function (p) { return p.course === code; }); })[0];
      return { kind: 'elsewhere', why: 'Planned in ' + (where ? where.label : 'another term') };
    }
    var b = blockers(code, sem);
    if (b) return b;
    return { kind: 'eligible', why: 'Ready to add' + (n && n.gateNote ? ' · permission needed' : '') };
  }
  /* Courses placed from search live outside the term's catalog list:
     re-attach them (runtime only) so the grid and panels can find them. */
  function ensureInjected() {
    CAT.semesters.forEach(function (sem) {
      (placements[sem.id] || []).forEach(function (p) {
        if (findCourse(sem, p.course)) return;
        var c = courseFor(p.course, seasonOf(sem));
        if (c) { var copy = JSON.parse(JSON.stringify(c)); copy.addedBySearch = true; sem.courses.push(copy); }
      });
    });
  }
  function addFromSearch(code) {
    var sem = currentSemester();
    if (!findCourse(sem, code)) {
      var c = courseFor(code, seasonOf(sem));
      if (!c) return;
      var copy = JSON.parse(JSON.stringify(c)); copy.addedBySearch = true;
      sem.courses.push(copy);
    }
    var course = findCourse(sem, code);
    var fits = sortCandidateSections((course.sections || []).filter(isSchedulable))
      .filter(function (s) { return !sectionOverlapsGrid(s, sem.id, code); });
    if (fits.length) {
      placeSection(code, fits[0].id);
    } else {
      state.selectedCourse = code;
      renderAll();
    }
  }

  /* ---------- smart search dropdown (builder) ---------- */
  var KIND_ORDER = { eligible: 0, placed: 1, taking: 2, elsewhere: 3, locked: 4, notoffered: 5, completed: 6 };
  var searchActive = -1;
  function searchResults(q) {
    var sem = currentSemester();
    var toks = q.toLowerCase().split(/\s+/).filter(Boolean);
    return Object.keys(NODE).map(function (code) {
      var n = NODE[code];
      var c = courseFor(code, seasonOf(sem)) || (COURSE_INDEX[code] && (COURSE_INDEX[code].fall || COURSE_INDEX[code].winter));
      var teachers = (n.teachers || []).concat(((c && c.sections) || []).map(function (s) { return s.teacher || ''; }));
      var blob = (code + ' ' + code.replace(' ', '') + ' ' + n.title + ' ' + teachers.join(' ')).toLowerCase();
      if (!toks.every(function (t) { return blob.indexOf(t) !== -1; })) return null;
      return { code: code, n: n, e: eligibility(code, sem) };
    }).filter(Boolean).sort(function (a, b) {
      return (KIND_ORDER[a.e.kind] - KIND_ORDER[b.e.kind]) || a.code.localeCompare(b.code);
    });
  }
  function renderSearchResults() {
    var input = $('#course-search'), box = $('#course-search-results');
    if (!input || !box) return;
    var sem = currentSemester();
    var res = searchResults(input.value.trim());
    box.innerHTML = '';
    var head = el('div', 'sr-head');
    var ready = res.filter(function (r) { return r.e.kind === 'eligible'; }).length;
    head.appendChild(el('span', '', res.length + ' course' + (res.length === 1 ? '' : 's') + ' · ' + ready + ' ready for ' + sem.label));
    var key = el('span', 'sr-key');
    key.appendChild(el('i', 'sr-sw eligible')); key.appendChild(document.createTextNode('ready '));
    key.appendChild(el('i', 'sr-sw locked')); key.appendChild(document.createTextNode('not yet'));
    head.appendChild(key);
    box.appendChild(head);
    if (!res.length) box.appendChild(el('p', 'sr-empty', 'No course matches "' + input.value.trim() + '".'));
    res.forEach(function (r, i) {
      var row = el('button', 'sr-row k-' + r.e.kind + (i === searchActive ? ' active' : ''));
      row.type = 'button';
      row.setAttribute('role', 'option');
      row.dataset.code = r.code;
      var main = el('span', 'sr-main');
      main.appendChild(el('span', 'sr-code', r.code));
      main.appendChild(el('span', 'sr-title', r.n.title));
      row.appendChild(main);
      var side = el('span', 'sr-side');
      side.appendChild(el('span', 'sr-why', r.e.why));
      side.appendChild(el('span', 'sr-cr', fmtCredits(r.n.credits) + ' cr'));
      row.appendChild(side);
      var addable = r.e.kind === 'eligible';
      var viewable = addable || r.e.kind === 'placed';
      if (!viewable) row.setAttribute('aria-disabled', 'true');
      row.title = r.code + ' — ' + r.n.title + ' · ' + r.e.why + (addable ? ' — click to add to ' + sem.label : '');
      row.addEventListener('mousedown', function (e) { e.preventDefault(); });
      row.addEventListener('click', function () {
        if (addable) { closeSearch(true); addFromSearch(r.code); }
        else if (r.e.kind === 'placed') { closeSearch(true); state.selectedCourse = r.code; renderAll(); }
      });
      box.appendChild(row);
    });
    box.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }
  function closeSearch(clear) {
    var input = $('#course-search'), box = $('#course-search-results');
    if (box) box.hidden = true;
    if (input) { input.setAttribute('aria-expanded', 'false'); if (clear) input.value = ''; }
    searchActive = -1;
  }
  function bindSmartSearch() {
    var input = $('#course-search'), box = $('#course-search-results');
    if (!input || !box) return;
    input.addEventListener('focus', function () { searchActive = -1; renderSearchResults(); });
    input.addEventListener('input', function () { searchActive = -1; renderSearchResults(); });
    input.addEventListener('blur', function () { setTimeout(function () { closeSearch(false); }, 120); });
    input.addEventListener('keydown', function (e) {
      var rows = box.querySelectorAll('.sr-row');
      if (e.key === 'Escape') { closeSearch(false); input.blur(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!rows.length) return;
        searchActive = (searchActive + (e.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
        rows.forEach(function (r, i) { r.classList.toggle('active', i === searchActive); });
        rows[searchActive].scrollIntoView({ block: 'nearest' });
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        var pick = rows[searchActive >= 0 ? searchActive : 0];
        if (pick) pick.click();
      }
    });
  }

  /* ---------- smart section ranking & conflict-aware suggested plans ---------- */
  function sortCandidateSections(secs) {
    /* Online first, then highest RMP (including evening/night classes without
       penalty), then sections with verified/estimated meeting times before TBA. */
    return (secs || []).slice().sort(function (a, b) {
      if (Boolean(a.online) !== Boolean(b.online)) return a.online ? -1 : 1;
      var ra = sectionRmp(a), rb = sectionRmp(b);
      var aRated = typeof ra === 'number', bRated = typeof rb === 'number';
      if (aRated !== bRated) return aRated ? -1 : 1;
      if (aRated && rb !== ra) return rb - ra;
      var ma = (a.meetings && a.meetings.length) ? 1 : 0;
      var mb = (b.meetings && b.meetings.length) ? 1 : 0;
      return mb - ma;
    });
  }
  function schedulableCandidates(course) {
    /* When building a timetable plan, always prefer sections that can actually
       be scheduled (have weekly meeting times or are online) so every class
       appears cleanly on the schedule instead of disappearing into TBA. */
    var all = course.sections || [];
    var sched = all.filter(isSchedulable);
    return sortCandidateSections(sched.length ? sched : all);
  }
  function bestSchedulableRmp(course) {
    var best = -1;
    schedulableCandidates(course).forEach(function (sec) {
      var r = sectionRmp(sec);
      if (typeof r === 'number' && r > best) best = r;
    });
    return best;
  }
  function bestOverallRmp(course) {
    var best = -1;
    (course.sections || []).forEach(function (sec) {
      var r = sectionRmp(sec);
      if (typeof r === 'number' && r > best) best = r;
    });
    return best;
  }
  function difficultyScore(course) {
    var d = course.difficulty;
    if (d && typeof d.score === 'number') return d.score;
    if (d) return d.level === 'easy' ? 1 : (d.level === 'hard' ? 4 : 3);
    return 3;
  }
  function planItems(sem, codes) {
    /* Exact clash-minimizing section assignment across up to 5 courses.
       Minimizes time overlaps first; among equally clash-free schedules,
       maximizes total professor RMP (with a slight tie-break bonus for online). */
    var entries = [];
    codes.forEach(function (code) {
      var course = findCourse(sem, code);
      if (!course || !(course.sections || []).length) return;
      var cands = schedulableCandidates(course);
      if (cands.length) entries.push({ code: code, cands: cands.slice(0, 6) });
    });
    if (!entries.length) return [];

    var bestChoice = null;
    var bestClashes = Infinity;
    var bestScore = -Infinity;
    var chosen = new Array(entries.length);

    function secScore(sec) {
      var r = sectionRmp(sec);
      var base = (typeof r === 'number') ? r : 2.0;
      return base + (sec.online ? 0.5 : 0);
    }

    function search(idx, clashesSoFar, scoreSoFar) {
      if (clashesSoFar > bestClashes) return;
      if (idx === entries.length) {
        if (clashesSoFar < bestClashes || (clashesSoFar === bestClashes && scoreSoFar > bestScore)) {
          bestClashes = clashesSoFar;
          bestScore = scoreSoFar;
          bestChoice = chosen.slice();
        }
        return;
      }
      var cands = entries[idx].cands;
      for (var i = 0; i < cands.length; i++) {
        var sec = cands[i];
        var addedClashes = 0;
        for (var j = 0; j < idx; j++) {
          if (sectionsClash(sec, chosen[j])) addedClashes++;
        }
        chosen[idx] = sec;
        search(idx + 1, clashesSoFar + addedClashes, scoreSoFar + secScore(sec));
      }
    }

    search(0, 0, 0);
    return entries.map(function (e, idx) {
      var picked = (bestChoice && bestChoice[idx]) || e.cands[0];
      return { course: e.code, sectionId: picked.id };
    });
  }
  function suggestedPlans(sem) {
    var avail = (sem.courses || []).filter(function (c) {
      return c.code && (c.sections || []).length && !isCompleted(c.code) &&
        c.status !== 'not offered' && c.status !== 'not confirmed';
    });
    function ensureCreditFloor(rankedCourses) {
      var pick = rankedCourses.slice(0, 5);
      var rest = rankedCourses.slice(5);
      function sumCr(list) {
        return list.reduce(function (s, c) {
          var cr = (c.code === 'INDU 490' && sem.id === 'winter-2030') ? 0 : (c.credits || 0);
          return s + cr;
        }, 0);
      }
      while (sumCr(pick) < 12 && rest.length) {
        var lowIdx = -1;
        for (var i = pick.length - 1; i >= 0; i--) {
          if ((pick[i].credits || 0) < 3) { lowIdx = i; break; }
        }
        var nextIdx = rest.findIndex(function (c) { return (c.credits || 0) >= 3; });
        if (lowIdx === -1 || nextIdx === -1) break;
        pick.splice(lowIdx, 1, rest[nextIdx]);
        rest.splice(nextIdx, 1);
      }
      return pick.map(function (c) { return c.code; });
    }
    var balancedCodes = (sem.recommended || []).filter(function (code) { return !isCompleted(code); }).slice(0, 5);
    var byTeacher = ensureCreditFloor(avail.slice().sort(function (a, b) {
      return (bestSchedulableRmp(b) - bestSchedulableRmp(a)) || (bestOverallRmp(b) - bestOverallRmp(a));
    }));
    var byLoad = ensureCreditFloor(avail.slice().sort(function (a, b) {
      var s = difficultyScore(a) - difficultyScore(b);
      if (s !== 0) return s;
      return bestSchedulableRmp(b) - bestSchedulableRmp(a);
    }));
    return [
      { id: 'balanced', label: 'Balanced', blurb: 'The recommended degree path — workload spread out.',
        items: planItems(sem, balancedCodes) },
      { id: 'teachers', label: 'Best teachers', blurb: 'Top-rated schedulable professors (day, evening & online).',
        items: planItems(sem, byTeacher) },
      { id: 'lightest', label: 'Lightest load', blurb: 'Easiest eligible courses this term with best available profs.',
        items: planItems(sem, byLoad) }
    ];
  }
  function loadPlan(plan) {
    saveSemester(plan.items.slice());
    state.selectedCourse = null;
    state.selectedPlacement = null;
    if (plan.items.length) {
      state.selectedCourse = plan.items[0].course;
      state.selectedPlacement = plan.items[0].course + '|' + plan.items[0].sectionId;
    }
    renderAll();
  }
  function renderSuggested() {
    var host = $('#suggested-plans');
    if (!host) return;
    host.innerHTML = '';
    var sem = currentSemester();
    var plans = suggestedPlans(sem);
    plans.forEach(function (plan) {
      var card = el('div', 'plan-card');
      card.appendChild(el('h4', '', plan.label));
      card.appendChild(el('p', 'muted small', plan.blurb));
      var credits = 0, timedCount = 0, flexCount = 0;
      var ul = el('ul', 'plan-list');
      plan.items.forEach(function (it) {
        var course = findCourse(sem, it.course);
        var sec = course ? findSection(course, it.sectionId) : null;
        credits += course ? (course.credits || 0) : 0;
        var hasMeetings = sec && sec.meetings && sec.meetings.length > 0;
        if (hasMeetings) timedCount++;
        else flexCount++;
        var li = el('li', '');
        li.appendChild(el('strong', '', course ? course.code : it.course));
        var r = sectionRmp(sec);
        var label = ' · ' + (sec ? sec.teacher : 'TBD');
        if (typeof r === 'number') label += ' (' + r.toFixed(1) + ')';
        if (sec && sec.online) label += ' · Online';
        else if (!hasMeetings) label += ' · Flexible';
        li.appendChild(document.createTextNode(label));
        ul.appendChild(li);
      });
      card.appendChild(ul);
      var metaParts = [plan.items.length + ' classes', fmtCredits(credits) + ' cr'];
      if (flexCount) metaParts.push(timedCount + ' on grid + ' + flexCount + ' flexible/online');
      else metaParts.push('all ' + timedCount + ' on grid');
      card.appendChild(el('p', 'plan-meta', metaParts.join(' · ')));
      if (credits > 0 && credits < 12) {
        card.appendChild(el('p', 'plan-warn', 'Below the 12-credit full-time floor — add another class to stay full-time.'));
      }
      var use = el('button', 'btn sm brand use-plan', 'Use this plan');
      use.type = 'button';
      use.setAttribute('data-plan', plan.id);
      use.addEventListener('click', function () {
        loadPlan(plan);
        var gt = $('#grid-title');
        if (gt) {
          gt.focus({ preventScroll: true });
          gt.scrollIntoView({ block: 'start' });
        }
      });
      card.appendChild(use);
      host.appendChild(card);
    });
  }

  /* ---------- landing (index.html) ---------- */
  function renderLanding() {
    if (!$('#hero-stats')) return;
    var stats = $('#hero-stats'); stats.innerHTML = '';
    var seen = {};
    CAT.semesters.forEach(function (s) { (s.courses || []).forEach(function (c) { if (c.code) seen[c.code] = true; }); });
    var totalCourses = Object.keys(seen).length;
    var teacherCount = TEACHERS ? TEACHERS.teachers.filter(function (t) { return typeof t.rmp === 'number'; }).length : 0;
    [['9', 'semesters to plan'], [String(CAT.semesters.length ? totalCourses : 0), 'classes to choose from'],
     [String(teacherCount), 'teachers with ratings'], ['4 yrs', 'goal to graduation']].forEach(function (pair) {
      var d = el('div', '');
      d.appendChild(el('b', '', pair[0]));
      d.appendChild(el('span', '', pair[1]));
      stats.appendChild(d);
    });

    var tl = $('#timeline'); tl.innerHTML = '';
    tl.appendChild(el('li', 'done', 'Before Concordia ✓ 5 done'));
    tl.appendChild(el('li', 'work', 'Fall 2026 · in progress (4)'));
    CAT.semesters.forEach(function (s) {
      var li = el('li', s.id === 'winter-2027' ? 'work' : (s.overflow ? 'overflow' : ''));
      var a = el('a', 'tl-link', s.label + (s.id === 'winter-2027' ? ' (enrolled)' : (s.overflow ? ' (overflow)' : '')));
      a.href = 'builder.html?sem=' + encodeURIComponent(s.id);
      var placedN = placedCourses(s.id).length;
      if (placedN) {
        a.appendChild(el('span', 'tl-badge', placedN + ' placed'));
      }
      li.appendChild(a);
      tl.appendChild(li);
    });
    (CAT.milestones || []).forEach(function (m) {
      var li = el('li', 'work', m.label + ' · ' + m.when);
      if (m.detail) li.title = m.detail;
      tl.appendChild(li);
    });

    var tracked = allTrackedCodes();
    var counts = { completed: 0, taking: 0, planned: 0, waitlisted: 0 };
    tracked.forEach(function (code) {
      var st = progressStatus(code);
      if (counts[st] !== undefined) counts[st]++;
    });
    var pl = $('#progress-line');
    if (pl) {
      pl.textContent = counts.completed + ' of ' + tracked.length + ' required courses completed · ' +
        counts.taking + ' in progress · ' + counts.waitlisted + ' waitlisted.';
    }
    var bar = $('#progress-bar-fill');
    if (bar && tracked.length) {
      bar.style.width = Math.round((counts.completed / tracked.length) * 100) + '%';
    }
  }

  /* ---------- builder: pickers & toolbar ---------- */
  function renderSemesterPicker() {
    var p = $('#semester-picker');
    if (!p) return;
    p.innerHTML = '';
    CAT.semesters.forEach(function (s, i) {
      var b = el('button', '', s.label);
      b.type = 'button';
      if (s.overflow) b.appendChild(el('span', 'ov', ' overflow'));
      var cnt = placedCourses(s.id).length;
      if (cnt) b.appendChild(el('span', 'sem-count', String(cnt)));
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', s.id === state.semesterId ? 'true' : 'false');
      b.tabIndex = (s.id === state.semesterId) ? 0 : -1;
      b.addEventListener('click', function () {
        state.semesterId = s.id;
        state.selectedCourse = null;
        state.selectedPlacement = null;
        syncUrlSemester();
        renderAll();
      });
      b.addEventListener('keydown', function (e) {
        var d = (e.key === 'ArrowRight' || e.key === 'ArrowDown') ? 1 : (e.key === 'ArrowLeft' || e.key === 'ArrowUp') ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = (i + d + CAT.semesters.length) % CAT.semesters.length;
        state.semesterId = CAT.semesters[n].id;
        state.selectedCourse = null;
        state.selectedPlacement = null;
        syncUrlSemester();
        renderAll();
        var fresh = p.querySelectorAll('button');
        if (fresh[n]) fresh[n].focus();
      });
      p.appendChild(b);
    });
  }
  function renderToolbar() {
    var sem = currentSemester();
    var c = $('#class-counter');
    if (!c) return;
    var placed = placedFor(sem.id);
    var n = placed.length;
    c.textContent = n + '/5 classes';
    c.classList.toggle('over', n >= 5);

    var placedCr = placed.reduce(function (sum, p) {
      var course = findCourse(sem, p.course);
      return sum + (course ? (course.credits || 0) : 0);
    }, 0);
    var crEl = $('#credit-counter');
    if (crEl) {
      crEl.textContent = fmtCredits(placedCr) + ' cr' +
        (placedCr > 0 && placedCr < 12 ? ' · below 12 cr floor' : (placedCr >= 12 ? ' · full-time ✓' : ''));
      crEl.className = 'credit-pill' + (placedCr >= 12 ? ' ok' : (placedCr > 0 ? ' low' : ''));
    }

    var dots = $('#load-dots'); dots.innerHTML = '';
    placed.forEach(function (p) {
      var course = findCourse(sem, p.course);
      if (course) dots.appendChild(el('span', 'dot ' + difficultyDotClass(course), ''));
    });

    var note = $('#semester-note');
    var recCodes = sem.recommended || [];
    var recCredits = recCodes.reduce(function (sum, code) {
      var course = findCourse(sem, code);
      return sum + (course ? (course.credits || 0) : 0);
    }, 0);
    var rec = recCodes.join(', ');
    var text = sem.label + ' — ' + (sem.courses || []).length + ' classes available. Recommended path: ' + (rec || 'none yet') +
      (recCodes.length ? ' (' + fmtCredits(recCredits) + ' cr)' : '') + '.';
    if (recCodes.length && recCredits < 12) text += ' Below the 12-credit full-time floor — add an eligible course if you need full-time status.';
    note.textContent = text;

    var doneLine = $('#completed-line');
    if (doneLine) {
      doneLine.innerHTML = '';
      var tracked = allTrackedCodes();
      doneLine.appendChild(document.createTextNode(
        tracked.filter(function (c) { return progress.completed.indexOf(c) !== -1; }).length + ' of ' + tracked.length + ' required courses completed · ' +
        tracked.filter(function (c) { return progress.taking.indexOf(c) !== -1; }).length + ' in progress — '
      ));
      var pa = document.createElement('a');
      pa.href = 'progress.html'; pa.textContent = 'open progress tree →';
      doneLine.appendChild(pa);
    }
  }

  /* ---------- builder: bubbles + sections ---------- */
  function renderBubbles() {
    var sem = currentSemester();
    var wall = $('#bubble-wall');
    if (!wall) return;
    wall.innerHTML = '';
    var placed = placedCourses(sem.id);
    var activeCourses = (sem.courses || []).filter(function (course) {
      return !(course.code && isCompleted(course.code));
    });
    var completedCourses = (sem.courses || []).filter(function (course) {
      return Boolean(course.code && isCompleted(course.code));
    });

    var shownCount = 0;
    activeCourses.forEach(function (course) {
      var topRmp = bestOverallRmp(course);
      var rmpVal = topRmp >= 0 ? topRmp : null;
      if (!matchesRating(rmpVal, state.bubbleRatingFilter)) return;
      shownCount++;
      var key = courseKey(course);
      var teacherNames = (course.sections || []).map(function (s) { return s.teacher || ''; }).join(' ');
      var block = course.code ? blockers(course.code, sem) : null;
      var b = el('button', 'bubble' + (placed.indexOf(course.code) !== -1 ? ' placed' : '') + (!course.code ? ' not-confirmed' : '') + (course.status === 'not offered' ? ' not-confirmed' : '') + (block ? ' ineligible' : '') + (!block && course.code && placed.indexOf(course.code) === -1 && !progressStatus(course.code) ? ' ready' : '') + (course.addedBySearch ? ' searched' : ''));
      b.type = 'button';
      b.setAttribute('aria-pressed', state.selectedCourse === key ? 'true' : 'false');
      b.setAttribute('data-search', ((course.code || '') + ' ' + (course.title || '') + ' ' + (course.status || '') + ' ' + teacherNames).toLowerCase());
      b.appendChild(el('span', 'dot ' + difficultyDotClass(course), ''));
      b.appendChild(document.createTextNode(course.code ? (course.code + ' · ' + fmtCredits(course.credits) + ' cr') : course.title));
      if (typeof rmpVal === 'number') {
        b.appendChild(el('span', 'bubble-rmp ' + rmpClass(rmpVal), rmpVal.toFixed(1)));
      }
      var status = progressStatus(course.code);
      if (status) b.appendChild(el('span', 'bubble-status st-' + status, store.labels[status]));
      if (block && !status) b.appendChild(el('span', 'bubble-why', block.why));
      b.title = (block ? 'Not ready for ' + sem.label + ': ' + block.why + ' — ' : '') + course.title + ' — ' + difficultyText(course) +
        (typeof rmpVal === 'number' ? ' · Top prof RMP ' + rmpVal.toFixed(1) : '') +
        (course.status === 'not confirmed' ? ' — not confirmed, see the lead' : '') +
        (course.status === 'not offered' ? ' — not offered in 2026-27' : '');
      b.addEventListener('click', function () {
        state.selectedCourse = (state.selectedCourse === key) ? null : key;
        renderAll();
      });
      wall.appendChild(b);
    });

    if (!shownCount) {
      wall.appendChild(el('p', 'muted small', 'No classes in this term match the selected professor rating filter.'));
    }

    var compHost = $('#completed-in-term');
    if (compHost) {
      compHost.innerHTML = '';
      if (completedCourses.length) {
        var toggle = el('button', 'link-subtle', (state.showCompletedInTerm ? 'Hide ' : 'Show ') + completedCourses.length + ' completed in this term');
        toggle.type = 'button';
        toggle.addEventListener('click', function () {
          state.showCompletedInTerm = !state.showCompletedInTerm;
          renderBubbles();
        });
        compHost.appendChild(toggle);
        if (state.showCompletedInTerm) {
          var cw = el('div', 'bubble-wall completed-wall');
          completedCourses.forEach(function (course) {
            var key = courseKey(course);
            var b = el('button', 'bubble bubble-done');
            b.type = 'button';
            b.setAttribute('aria-pressed', state.selectedCourse === key ? 'true' : 'false');
            b.appendChild(document.createTextNode('✓ ' + course.code));
            b.title = course.title + ' — Marked completed. Click to change status.';
            b.addEventListener('click', function () {
              state.selectedCourse = (state.selectedCourse === key) ? null : key;
              renderAll();
            });
            cw.appendChild(b);
          });
          compHost.appendChild(cw);
        }
      }
    }
    renderSectionsPanel();
  }

  function rmpLinkEl(name) {
    var a = document.createElement('a');
    a.href = rmpUrlFor(name); a.target = '_blank'; a.rel = 'noopener';
    a.className = 'rmp-link';
    a.textContent = 'RMP ↗';
    a.title = name + ' — open Rate My Professors (new tab)';
    a.addEventListener('click', function (e) { e.stopPropagation(); });
    a.addEventListener('keydown', function (e) { e.stopPropagation(); });
    return a;
  }
  function teacherFaceHtml(name, allowLink) {
    var rec = teacherRecord(name);
    var wrap = el('div', 'teacher-face');
    var badgeCls = 'none', badgeTxt = '–';
    var rmp = rec ? rec.rmp : null;
    if (typeof rmp === 'number') { badgeCls = rmpClass(rmp); badgeTxt = rmp.toFixed(1); }
    wrap.appendChild(el('span', 'rmp-badge ' + badgeCls, badgeTxt));
    var url = rmpUrlFor(name);
    var linkable = allowLink !== false && (name !== 'Not yet known' && name !== 'No fixed teacher');
    if (!linkable) {
      if (rec && rec.photo) {
        var img = document.createElement('img');
        img.src = rec.photo; img.alt = name;
        img.onerror = function () { img.replaceWith(el('div', 'face-initials', initials(name))); };
        wrap.appendChild(img);
      } else {
        wrap.appendChild(el('div', 'face-initials', initials(name)));
      }
      return wrap;
    }
    var a = el('a', '');
    a.href = url; a.target = '_blank'; a.rel = 'noopener';
    a.title = name + ' — open Rate My Professors (new tab)';
    if (rec && rec.photo) {
      var img2 = document.createElement('img');
      img2.src = rec.photo; img2.alt = name;
      img2.onerror = function () { img2.replaceWith(el('div', 'face-initials', initials(name))); };
      a.appendChild(img2);
    } else {
      a.appendChild(el('div', 'face-initials', initials(name)));
    }
    wrap.appendChild(a);
    return wrap;
  }
  function sectionTimeText(section) {
    if (!section) return '';
    var ms = section.meetings || [];
    if (section.online && !ms.length) return 'Online (eConcordia) · flexible lecture hours';
    if (section.teacher === 'No fixed teacher' && !ms.length && section.id.indexOf('INDU490-') === 0) {
      return 'Capstone project · supervised team work (no fixed lecture)';
    }
    if (!ms.length) return 'Day/time not yet published *';
    return ms.map(function (m) {
      return m.kind + ' ' + (m.days || []).join('/') + ' ' + fmtTime(m.start) + '–' + fmtTime(m.end);
    }).join(' · ');
  }
  function renderSectionsPanel() {
    var panel = $('#sections-panel');
    if (!panel) return;
    panel.innerHTML = '';
    var sem = currentSemester();
    if (!state.selectedCourse) {
      panel.appendChild(el('p', 'muted small', 'Pick a class above to see its status, teachers, and sections.'));
      return;
    }
    var course = findCourse(sem, state.selectedCourse);
    if (!course) { panel.appendChild(el('p', 'muted small', 'Class not found.')); return; }

    var h = el('h3', '', course.code ? (course.code + ' — ' + (course.title || '')) : course.title);
    panel.appendChild(h);
    var blk = course.code ? blockers(course.code, sem) : null;
    if (blk && !isCompleted(course.code)) {
      panel.appendChild(el('p', 'not-ready', 'Not ready for ' + sem.label + ': ' + blk.why + '.'));
    }
    if (course.code) panel.appendChild(store.statusControl(course.code, progress, placements, refreshLocal));

    var subTxt = fmtCredits(course.credits) + ' cr · ' + difficultyText(course) + ' · Prereq: ' + (course.prereq || 'none');
    if (course.coreq) subTxt += ' · Co-req: ' + course.coreq;
    panel.appendChild(el('p', 'muted small', subTxt));
    if (course.about && course.about.description) {
      var ab = el('details', 'course-about');
      ab.appendChild(el('summary', '', 'What this course is about'));
      ab.appendChild(el('p', '', course.about.description));
      if (course.about.components) ab.appendChild(el('p', 'muted small', 'Format: ' + course.about.components));
      if (course.difficulty && course.difficulty.source === 'reddit' && course.difficulty.why) {
        ab.appendChild(el('p', 'muted small', 'Students on Reddit: ' + course.difficulty.why));
      }
      if (course.about.url) {
        var cl = el('a', 'td-src', 'Concordia calendar ↗');
        cl.href = course.about.url; cl.target = '_blank'; cl.rel = 'noopener';
        var cp = el('p', ''); cp.appendChild(cl); ab.appendChild(cp);
      }
      panel.appendChild(ab);
    }

    if (course.difficulty && course.difficulty.source === 'reddit' && course.difficulty.sourceUrl) {
      var rl = document.createElement('a');
      rl.href = course.difficulty.sourceUrl; rl.target = '_blank'; rl.rel = 'noopener';
      rl.className = 'reddit-link';
      rl.textContent = 'What students say on Reddit →';
      panel.appendChild(rl);
    }
    if (course.note) panel.appendChild(el('p', 'muted small', course.note));
    if (course.status === 'not offered') {
      panel.appendChild(el('p', 'muted small', 'Status: not offered in 2026-27 — no sections to place. Check before planning.'));
      return;
    }
    if (course.status === 'not confirmed') {
      panel.appendChild(el('p', 'muted small', 'Status: not confirmed — no usable Concordia course. ' + (course.lead || '')));
      panel.appendChild(el('p', 'muted small', 'Closest in-program options are INDU 330 and ENGR 301. Nothing to place here.'));
      return;
    }
    if (!(course.sections || []).length) {
      panel.appendChild(el('p', 'muted small', 'No sections listed for this class yet.'));
      return;
    }

    var controls = el('div', 'section-controls');
    var sortSel = document.createElement('select');
    sortSel.setAttribute('aria-label', 'Sort sections by teacher rating');
    [['best', 'Best rating first'], ['worst', 'Lowest rating first']].forEach(function (opt) {
      sortSel.add(new Option(opt[1], opt[0]));
    });
    sortSel.value = state.sectionSort;
    sortSel.addEventListener('change', function () { state.sectionSort = sortSel.value; renderSectionsPanel(); });

    var filterSel = document.createElement('select');
    filterSel.setAttribute('aria-label', 'Filter sections by teacher rating');
    addRatings(filterSel);
    filterSel.value = state.sectionFilter;
    filterSel.addEventListener('change', function () { state.sectionFilter = filterSel.value; renderSectionsPanel(); });

    controls.appendChild(sortSel);
    controls.appendChild(filterSel);
    panel.appendChild(controls);

    var named = new Set(course.sections.map(function (s) { return s.teacher; }));
    if (named.size === 1 && !named.has('Not yet known') && !named.has('No fixed teacher')) {
      panel.appendChild(el('p', 'muted small', 'One professor is listed for this course.'));
    }

    var secs = (course.sections || []).slice();
    secs = secs.filter(function (sec) { return matchesRating(sectionRmp(sec), state.sectionFilter); });
    secs.sort(function (a, b) {
      var ra = sectionRmp(a), rb = sectionRmp(b);
      var aRated = typeof ra === 'number', bRated = typeof rb === 'number';
      if (Boolean(a.online) !== Boolean(b.online)) return a.online ? -1 : 1;
      if (aRated !== bRated) return aRated ? -1 : 1;
      if (aRated && ra !== rb) return state.sectionSort === 'worst' ? ra - rb : rb - ra;
      return Number(Boolean(b.meetings && b.meetings.length)) - Number(Boolean(a.meetings && a.meetings.length));
    });

    if (secs.length !== (course.sections || []).length) {
      panel.appendChild(el('p', 'muted small', 'Showing ' + secs.length + ' of ' + (course.sections || []).length + ' sections.'));
    }
    if (!secs.length) {
      panel.appendChild(el('p', 'muted small', 'No sections match this filter — try "All ratings".'));
      return;
    }

    var placed = placedFor(sem.id).filter(function (p) { return p.course === course.code; })[0];
    secs.forEach(function (sec) {
      var isSelected = Boolean(placed && placed.sectionId === sec.id);
      var card = el('div', 'section-card' + (isSelected ? ' selected' : ''));
      var head = el('div', 'section-head');
      head.appendChild(teacherFaceHtml(sec.teacher || 'Not yet known', false));
      var nameBox = el('div', '');
      nameBox.appendChild(el('div', 'teacher-name', (sec.teacher || 'Not yet known') + (sec.estimated ? ' *' : '')));
      var r = sectionRmp(sec);
      var rmpTxt = (typeof r === 'number') ? ('RMP ' + r.toFixed(1) + '/5') : 'Unrated';
      nameBox.appendChild(el('div', 'teacher-sub', 'Section ' + (sec.section || sec.id) + ' · ' + rmpTxt));
      if (sec.teacher && sec.teacher !== 'Not yet known' && sec.teacher !== 'No fixed teacher') {
        nameBox.appendChild(rmpLinkEl(sec.teacher));
      }
      head.appendChild(nameBox);
      card.appendChild(head);
      card.appendChild(el('div', 'section-meta', sectionTimeText(sec)));

      var tags = el('div', 'tag-row');
      if (sec.online) tags.appendChild(el('span', 'badge badge-online', 'Online'));
      if (isEveningSection(sec)) tags.appendChild(el('span', 'badge badge-evening', 'Evening'));
      if (!sec.online && !(sec.meetings && sec.meetings.length)) {
        var isCap = sec.id.indexOf('INDU490-') === 0;
        tags.appendChild(el('span', 'badge badge-est', isCap ? 'Project · flexible' : 'Time TBA *'));
      }
      if (sec.estimated) tags.appendChild(el('span', 'badge badge-est', 'estimated *'));
      if (isSelected) tags.appendChild(el('span', 'badge rmp-good', 'On schedule ✓'));
      card.appendChild(tags);
      if (sec.note) card.appendChild(el('div', 'section-note', sec.note));

      makeInteractiveCard(card, function () {
        if (isSelected) removePlacement(course.code);
        else placeSection(course.code, sec.id);
      });
      panel.appendChild(card);
    });
  }

  /* ---------- builder: weekly timetable grid + flexible dock + roster ---------- */
  function renderGrid() {
    var sem = currentSemester();
    if (!$('#timetable')) return;
    $('#grid-title').textContent = 'Weekly timetable — ' + sem.label;
    var tt = $('#timetable'); tt.innerHTML = '';

    var list = placedFor(sem.id);
    var placed = gridMeetings(sem.id);
    var clashes = clashingCoursesIn(sem.id);

    /* Integrated Flexible / Online / Project / Time-TBA dock inside the timetable
       frame so 100% of placed classes are visibly part of the schedule view. */
    var flexibleItems = list.filter(function (p) {
      var course = findCourse(sem, p.course);
      var sec = findSection(course, p.sectionId);
      return course && sec && !(sec.meetings && sec.meetings.length);
    });

    if (flexibleItems.length) {
      var dock = el('div', 'tt-flexible');
      dock.appendChild(el('div', 'tt-flex-label', 'Flexible / Online / No fixed weekly slot (' + flexibleItems.length + ')'));
      var dockList = el('div', 'tt-flex-list');
      flexibleItems.forEach(function (p) {
        var course = findCourse(sem, p.course);
        var sec = findSection(course, p.sectionId);
        if (!course || !sec) return;
        var isActive = state.selectedPlacement === p.course + '|' + sec.id;
        var chip = el('button', 'tt-flex-card' + (isActive ? ' selected' : ''));
        chip.type = 'button';
        chip.dataset.course = p.course;
        chip.style.background = colorFor(p.course);
        var kindLabel = sec.online ? 'Online · eConcordia' : (sec.id.indexOf('INDU490-') === 0 ? 'Capstone · flexible' : 'Day/time TBA *');
        chip.appendChild(el('span', 't', p.course + (sec.estimated ? ' *' : '') + ' · ' + kindLabel));
        var r = sectionRmp(sec);
        chip.appendChild(el('span', 'm', sec.teacher + (typeof r === 'number' ? ' (RMP ' + r.toFixed(1) + ')' : '')));
        chip.addEventListener('click', function () {
          state.selectedCourse = p.course;
          state.selectedPlacement = p.course + '|' + sec.id;
          renderAll();
        });
        dockList.appendChild(chip);
      });
      dock.appendChild(dockList);
      tt.appendChild(dock);
    }

    var head = el('div', 'tt-head');
    head.appendChild(el('div', '', ''));
    DAYS.forEach(function (d) { head.appendChild(el('div', '', DAY_NAMES[d])); });
    tt.appendChild(head);

    var body = el('div', 'tt-body');
    var times = el('div', 'tt-times');
    var starts = placed.map(function (g) { return Math.floor(toMin(g.meeting.start) / 60) * 60; });
    var ends = placed.map(function (g) { return Math.ceil(toMin(g.meeting.end) / 60) * 60; });
    var dayStart = starts.length ? Math.min.apply(null, [8 * 60].concat(starts)) : 8 * 60;
    var dayEnd = ends.length ? Math.max.apply(null, [21 * 60].concat(ends)) : 21 * 60;

    for (var h = dayStart / 60; h <= dayEnd / 60; h++) {
      var s = el('span', '', (h % 12 === 0 ? 12 : h % 12) + (h < 12 ? ' AM' : ' PM'));
      s.style.top = ((h * 60 - dayStart) / (dayEnd - dayStart) * 100) + '%';
      times.appendChild(s);
    }
    body.appendChild(times);

    DAYS.forEach(function (day) {
      var col = el('div', 'tt-day');
      for (var hr = dayStart / 60; hr < dayEnd / 60; hr++) {
        var line = el('div', 'hour-line');
        line.style.top = ((hr * 60 - dayStart) / (dayEnd - dayStart) * 100) + '%';
        col.appendChild(line);
      }
      var blocks = placed.filter(function (g) { return g.meeting.day === day; });
      blocks.sort(function (a, b) {
        return toMin(a.meeting.start) - toMin(b.meeting.start) || toMin(a.meeting.end) - toMin(b.meeting.end);
      });
      var groups = [], end = -1, group;
      blocks.forEach(function (g) {
        var start = toMin(g.meeting.start), stop = toMin(g.meeting.end);
        if (start >= end) { group = { blocks: [], ends: [] }; groups.push(group); }
        var lane = group.ends.findIndex(function (t) { return t <= start; });
        if (lane < 0) lane = group.ends.length;
        group.ends[lane] = stop;
        group.blocks.push({ entry: g, lane: lane });
        end = Math.max(end, stop);
      });
      groups.forEach(function (grp) {
        var totalLanes = grp.ends.length;
        grp.blocks.forEach(function (item) {
          var g = item.entry;
          var m = g.meeting;
          var top = (toMin(m.start) - dayStart) / (dayEnd - dayStart) * 100;
          var height = (toMin(m.end) - toMin(m.start)) / (dayEnd - dayStart) * 100;
          var lane = item.lane;
          var b = el('button', 'tt-block' + (totalLanes > 1 ? ' overlap' : '') + ((state.selectedPlacement === g.course + '|' + g.sectionId) ? ' selected' : ''));
          b.type = 'button';
          b.dataset.course = g.course;
          b.style.top = top + '%';
          b.style.height = height + '%';
          b.style.left = 'calc(' + (lane * (100 / totalLanes)) + '% + 2px)';
          b.style.width = 'calc(' + (100 / totalLanes) + '% - 4px)';
          b.style.background = colorFor(g.course);
          b.appendChild(el('span', 't', g.course + (g.section.estimated ? ' *' : '') + (m.kind !== 'LEC' ? ' ' + m.kind : '')));
          b.appendChild(el('span', 'm', g.section.teacher + ' · ' + fmtTime(m.start) + '–' + fmtTime(m.end)));
          b.title = g.course + ' — ' + g.section.teacher + ', ' + fmtTime(m.start) + '–' + fmtTime(m.end) + '. Click to inspect or swap.';
          b.addEventListener('click', function () {
            state.selectedCourse = g.course;
            state.selectedPlacement = g.course + '|' + g.sectionId;
            renderAll();
          });
          col.appendChild(b);
        });
      });
      body.appendChild(col);
    });
    tt.appendChild(body);

    /* Roster above timetable — shows every single selected class cleanly. */
    var roster = $('#schedule-roster');
    roster.replaceChildren();
    var timedCount = new Set(placed.map(function (g) { return g.course; })).size;
    var flexCount = list.length - timedCount;
    var countEl = $('#schedule-count');
    if (countEl) {
      if (!list.length) {
        countEl.textContent = 'Choose a section on the left or load one of the suggested plans above.';
      } else {
        var parts = [list.length + ' of ' + list.length + ' classes shown'];
        if (timedCount) parts.push(timedCount + ' on weekly grid');
        if (flexCount) parts.push(flexCount + ' online / flexible');
        if (clashes.pairCount) parts.push('⚠ ' + clashes.pairCount + ' time overlap' + (clashes.pairCount > 1 ? 's' : '') + ' — click a class to swap');
        else parts.push('no time overlaps');
        countEl.textContent = parts.join(' · ');
      }
    }

    list.forEach(function (p) {
      var course = findCourse(sem, p.course);
      var sec = findSection(course, p.sectionId);
      if (!course || !sec) return;
      var row = el('div', 'roster-row' + (clashes.byCourse[p.course] ? ' has-clash' : ''));
      row.style.borderLeftColor = colorFor(p.course);
      var pick = el('button', 'roster-course');
      pick.type = 'button';
      pick.dataset.course = p.course;
      var active = state.selectedPlacement === p.course + '|' + sec.id && state.selectedCourse === p.course;
      pick.setAttribute('aria-expanded', String(active));

      var topLine = el('span', 'roster-head');
      topLine.appendChild(el('strong', '', p.course + ' · ' + course.title));
      var st = progressStatus(p.course);
      if (st && store.labels[st]) {
        topLine.appendChild(el('span', 'status-pill sm st-' + st, store.labels[st]));
      }
      if (clashes.byCourse[p.course]) {
        topLine.appendChild(el('span', 'badge rmp-bad', 'Overlaps ' + clashes.byCourse[p.course].join(', ')));
      }
      pick.appendChild(topLine);

      var r = sectionRmp(sec);
      pick.appendChild(el('span', 'roster-sub',
        sec.teacher + (sec.estimated ? ' *' : '') +
        (typeof r === 'number' ? ' · RMP ' + r.toFixed(1) : ' · Unrated') +
        ' · ' + fmtCredits(course.credits) + ' cr'));
      pick.appendChild(el('span', 'meeting-text', sectionTimeText(sec)));

      pick.addEventListener('click', function () {
        state.selectedCourse = p.course;
        state.selectedPlacement = active ? null : p.course + '|' + sec.id;
        renderAll();
        var ref = $('#schedule-roster [data-course="' + p.course + '"]');
        if (ref) ref.focus({ preventScroll: true });
      });
      row.appendChild(pick);

      if (active) {
        var actions = el('div', 'roster-actions');
        actions.appendChild(store.statusControl(p.course, progress, placements, refreshLocal));
        var remove = el('button', 'link-btn', 'Remove from plan');
        remove.type = 'button';
        remove.addEventListener('click', function () { removePlacement(p.course); });
        actions.appendChild(remove);
        row.appendChild(actions);
      }
      roster.appendChild(row);
    });
  }

  /* ---------- builder: alternatives + detail ---------- */
  function altCard(course, sec) {
    var card = el('div', 'alt-card');
    var head = el('div', 'section-head');
    head.appendChild(teacherFaceHtml(sec.teacher || 'Not yet known', false));
    var nb = el('div', '');
    nb.appendChild(el('div', 'teacher-name', (sec.teacher || 'Not yet known') + (sec.estimated ? ' *' : '')));
    var r2 = sectionRmp(sec);
    nb.appendChild(el('div', 'teacher-sub', 'Section ' + (sec.section || sec.id) + ' · ' + (typeof r2 === 'number' ? ('RMP ' + r2.toFixed(1) + '/5') : 'Unrated')));
    if (sec.teacher && sec.teacher !== 'Not yet known' && sec.teacher !== 'No fixed teacher') {
      nb.appendChild(rmpLinkEl(sec.teacher));
    }
    head.appendChild(nb);
    card.appendChild(head);
    card.appendChild(el('div', 'section-meta', sectionTimeText(sec)));
    var tags = el('div', 'tag-row');
    if (sec.online) tags.appendChild(el('span', 'badge badge-online', 'Online'));
    if (isEveningSection(sec)) tags.appendChild(el('span', 'badge badge-evening', 'Evening'));
    if (!sec.online && !(sec.meetings && sec.meetings.length)) tags.appendChild(el('span', 'badge badge-est', 'Time TBA *'));
    if (tags.childNodes.length) card.appendChild(tags);
    makeInteractiveCard(card, function () { placeSection(course.code, sec.id); });
    return card;
  }

  /* Right column: alternative teachers/sections for EVERY class on the
     schedule (selected class first), not only the selected one. */
  function renderAlternatives() {
    var panel = $('#alternatives-panel');
    if (!panel) return;
    panel.innerHTML = '';
    var sem = currentSemester();
    var detail = $('#placement-detail');
    if (detail) detail.innerHTML = '';
    var placedList = placedFor(sem.id);
    var codes = placedList.map(function (p) { return p.course; });
    if (state.selectedCourse) {
      codes = codes.filter(function (c) { return c !== state.selectedCourse; });
      codes.unshift(state.selectedCourse);
    }
    if (!codes.length) {
      panel.appendChild(el('p', 'muted', 'Add classes to see the alternative teachers for each one.'));
      return;
    }
    codes.forEach(function (code) {
      var course = findCourse(sem, code);
      if (!course) return;
      var placed = placedList.filter(function (p) { return p.course === code; })[0];
      var current = placed ? findSection(course, placed.sectionId) : null;
      var box = el('details', 'alt-group' + (code === state.selectedCourse ? ' active' : ''));
      box.open = true;
      box.dataset.course = code;
      var sum = el('summary', '');
      var top = el('div', 'alt-group-top');
      top.appendChild(el('strong', '', code + ' · ' + course.title));
      var countEl = el('span', 'alt-count', '');
      top.appendChild(countEl);
      sum.appendChild(top);
      if (current) {
        var cr = sectionRmp(current);
        sum.appendChild(el('span', 'alt-current', 'Now: ' + (current.teacher || 'Not yet known') +
          (typeof cr === 'number' ? ' (RMP ' + cr.toFixed(1) + ')' : '') + ' · ' + sectionTimeText(current)));
      } else {
        sum.appendChild(el('span', 'alt-current', 'Not on your schedule yet — pick a section below.'));
      }
      box.appendChild(sum);
      var body = el('div', 'alt-group-body');
      box.appendChild(body);
      panel.appendChild(box);

      if (course.status === 'not confirmed') {
        countEl.textContent = '—';
        body.appendChild(el('p', 'alt-note', 'No sections — this class is not confirmed. ' + (course.lead || '')));
        return;
      }
      if (course.status === 'not offered') {
        countEl.textContent = '—';
        body.appendChild(el('p', 'alt-note', 'No sections — not offered in 2026-27. ' + (course.note || '')));
        return;
      }
      if (current && /nazemi/i.test(current.teacher || '') && code === 'ENGR 233') {
        body.appendChild(el('p', 'alt-keep', 'You are keeping Alireza Nazemi for ENGR 233 — other sections are shown for reference only.'));
      }
      var others = (course.sections || []).filter(function (sec) { return !(placed && placed.sectionId === sec.id); });
      var alts = sortCandidateSections(others.filter(function (sec) { return !sectionOverlapsGrid(sec, sem.id, course.code); }));
      var clash = others.length - alts.length;
      countEl.textContent = alts.length + (alts.length === 1 ? ' option' : ' options');
      if (!(course.sections || []).length) {
        body.appendChild(el('p', 'alt-note', 'No sections listed for this class.'));
      } else if (!others.length) {
        body.appendChild(el('p', 'alt-note', 'Only one section is listed — no other teacher to switch to.'));
      } else if (!alts.length) {
        body.appendChild(el('p', 'alt-note', 'Every other section overlaps your schedule.'));
      }
      alts.forEach(function (sec) { body.appendChild(altCard(course, sec)); });
      if (alts.length && clash) {
        body.appendChild(el('p', 'alt-note', clash + ' more section' + (clash === 1 ? '' : 's') + ' hidden — they overlap your schedule.'));
      }
      if (placed) {
        var rm = el('button', 'link-btn', 'Remove ' + code + ' from schedule');
        rm.type = 'button';
        rm.addEventListener('click', function () { removePlacement(course.code); });
        body.appendChild(rm);
      }
    });
  }

  /* ---------- rating filter helpers & teacher directory (index.html) ---------- */
  function addRatings(select, allLabel) {
    [
      ['all', allLabel || 'All ratings'],
      ['4.5', '4.5+ (top rated)'],
      ['4', '4.0 and up'],
      ['3.5', '3.5 and up'],
      ['3', '3.0 and up'],
      ['2.5', '2.5 and up'],
      ['under2.5', 'Below 2.5'],
      ['unrated', 'Unrated only']
    ].forEach(function (pair) {
      select.add(new Option(pair[1], pair[0]));
    });
  }
  function matchesRating(rating, filter) {
    if (!filter || filter === 'all') return true;
    if (filter === 'unrated') return typeof rating !== 'number';
    if (filter === 'under2.5') return typeof rating === 'number' && rating < 2.5;
    return typeof rating === 'number' && rating >= Number(filter);
  }
  function populateDirectoryControls() {
    var dirRating = $('#directory-rating');
    if (dirRating && !dirRating.options.length) {
      addRatings(dirRating, 'All ratings');
      dirRating.addEventListener('change', renderTeachers);
    }
    var dirSort = $('#directory-sort');
    if (dirSort && !dirSort.options.length) {
      [['best', 'Highest rated first'], ['worst', 'Lowest rated first'], ['name', 'Name (A–Z)']].forEach(function (opt) {
        dirSort.add(new Option(opt[1], opt[0]));
      });
      dirSort.addEventListener('change', renderTeachers);
    }
    var dirCourse = $('#directory-course');
    if (dirCourse && !dirCourse.options.length && TEACHERS && TEACHERS.teachers) {
      dirCourse.add(new Option('All courses', 'all'));
      var courseSet = {};
      TEACHERS.teachers.forEach(function (t) {
        (t.courses || []).forEach(function (c) { courseSet[c] = true; });
      });
      Object.keys(courseSet).sort().forEach(function (code) {
        dirCourse.add(new Option(code, code));
      });
      dirCourse.addEventListener('change', renderTeachers);
    }
    var dirSearch = $('#directory-search');
    if (dirSearch && !dirSearch.dataset.bound) {
      dirSearch.dataset.bound = '1';
      dirSearch.addEventListener('input', renderTeachers);
    }
    var dirReset = $('#directory-reset');
    if (dirReset && !dirReset.dataset.bound) {
      dirReset.dataset.bound = '1';
      dirReset.addEventListener('click', function () {
        if (dirRating) dirRating.value = 'all';
        if (dirSort) dirSort.value = 'best';
        if (dirCourse) dirCourse.value = 'all';
        if (dirSearch) dirSearch.value = '';
        renderTeachers();
      });
    }
  }
  function renderTeachers() {
    var g = $('#teacher-grid');
    if (!g) return;
    g.innerHTML = '';
    if (!TEACHERS || !TEACHERS.teachers) return;

    var ratingEl = $('#directory-rating');
    var sortEl = $('#directory-sort');
    var courseEl = $('#directory-course');
    var searchEl = $('#directory-search');
    var resetBtn = $('#directory-reset');

    var filter = ratingEl ? ratingEl.value : 'all';
    var sortBy = sortEl ? sortEl.value : 'best';
    var courseFilter = courseEl ? courseEl.value : 'all';
    var query = searchEl ? searchEl.value.trim().toLowerCase() : '';

    var matches = TEACHERS.teachers.filter(function (t) {
      if (!matchesRating(t.rmp, filter)) return false;
      if (courseFilter !== 'all' && (t.courses || []).indexOf(courseFilter) === -1) return false;
      if (query) {
        var blob = (t.name + ' ' + (t.courses || []).join(' ') + ' ' + (t.rmpNote || '') + ' ' + (t.note || '')).toLowerCase();
        if (blob.indexOf(query) === -1) return false;
      }
      return true;
    });

    if (resetBtn) {
      resetBtn.hidden = (filter === 'all' && courseFilter === 'all' && !query && sortBy === 'best');
    }
    var tc = $('#teacher-count');
    if (tc) tc.textContent = 'Showing ' + matches.length + ' of ' + TEACHERS.teachers.length + ' professors';

    matches.sort(function (a, b) {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      var aRated = typeof a.rmp === 'number', bRated = typeof b.rmp === 'number';
      if (aRated !== bRated) return aRated ? -1 : 1;
      if (aRated && a.rmp !== b.rmp) return sortBy === 'worst' ? a.rmp - b.rmp : b.rmp - a.rmp;
      return a.name.localeCompare(b.name);
    });

    if (!matches.length) {
      g.appendChild(el('p', 'muted', 'No professors match those filters. Try lowering the rating threshold or clearing the search.'));
      return;
    }

    matches.forEach(function (t) {
      var card = el('div', 'teacher-card');
      card.appendChild(teacherFaceHtml(t.name, true));
      var body = el('div', '');
      body.appendChild(el('div', 'tname', t.name));
      body.appendChild(el('div', 'tcourses', (t.courses || []).join(' · ')));
      var r = el('div', 'trmp', '');
      if (typeof t.rmp === 'number') {
        r.textContent = 'RMP ' + t.rmp.toFixed(1) + '/5';
        if (t.rmpNote) r.textContent += ' — ' + t.rmpNote;
      } else {
        r.textContent = 'Unrated' + (t.rmpNote ? ' — ' + t.rmpNote : '');
      }
      body.appendChild(r);
      if (t.note) body.appendChild(el('div', 'tnote', t.note));
      if (t.reddit) Object.keys(t.reddit).forEach(function (code) {
        var rd = t.reddit[code];
        var line = el('div', 'treddit', '');
        var a = document.createElement('a');
        a.href = rd.url || ('https://www.reddit.com/r/Concordia/search/?q=' + encodeURIComponent(code));
        a.target = '_blank'; a.rel = 'noopener';
        a.textContent = 'Reddit · ' + code + ': ' + (rd.rating || 'Mixed');
        line.appendChild(a);
        if (rd.note) line.appendChild(document.createTextNode(' — ' + rd.note));
        body.appendChild(line);
      });
      card.appendChild(body);
      g.appendChild(card);
    });
  }

  /* ---------- local data save / clear / export / import / reset ---------- */
  function bindLocalDataControls() {
    var feedback = $('#data-feedback');
    function say(msg) { if (feedback) feedback.textContent = msg; }
    var clrAll = $('#clear-all-courses');
    if (clrAll) clrAll.addEventListener('click', function () {
      if (!window.confirm('Clear all course statuses and saved schedules so you can start fresh from 0?')) return;
      store.clearAll();
      state.selectedCourse = null;
      state.selectedPlacement = null;
      refreshLocal();
      say('All courses cleared — start fresh and click courses to track your own sequence.');
    });
    var exp = $('#export-data');
    if (exp) exp.addEventListener('click', function () {
      var blob = new Blob([store.exportSnapshot()], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'course-sequence-backup.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      say('Backup downloaded to your device.');
    });
    var imp = $('#import-data');
    if (imp) imp.addEventListener('change', function () {
      var file = imp.files && imp.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        var res = store.importSnapshot(String(reader.result || ''));
        if (res.ok) {
          refreshLocal();
          say('Backup restored locally.');
        } else {
          say(res.error || 'Could not import backup.');
        }
        imp.value = '';
      };
      reader.readAsText(file);
    });
    var rst = $('#reset-data');
    if (rst) rst.addEventListener('click', function () {
      if (!window.confirm('Reset your saved schedules and restore the default course progress in this browser?')) return;
      store.resetToSeed();
      state.selectedCourse = null;
      state.selectedPlacement = null;
      refreshLocal();
      say('Saved schedules cleared and default progress restored.');
    });
  }

  /* ---------- main ---------- */
  function renderAll() {
    if (!CAT) {
      var target = $('#bubble-wall') || $('#progress-line');
      if (target) target.innerHTML = '<p class="muted">Course data failed to load. Check that data/catalog.js exists next to index.html.</p>';
      return;
    }
    if (!state.semesterId) state.semesterId = CAT.semesters[0].id;
    renderLanding();
    renderSemesterPicker();
    renderToolbar();
    renderSuggested();
    renderBubbles();
    renderGrid();
    renderAlternatives();
    renderTeachers();
    var notice = $('.storage-notice');
    if (notice) notice.hidden = store.storageAvailable();
    var search = $('[data-filter]');
    if (search && search.value) search.dispatchEvent(new Event('input'));
  }

  document.addEventListener('DOMContentLoaded', function () {
    if (!CAT) { renderAll(); return; }
    populateDirectoryControls();
    var bubbleFilter = $('#bubble-rating-filter');
    if (bubbleFilter) {
      addRatings(bubbleFilter, 'All professor ratings');
      bubbleFilter.value = state.bubbleRatingFilter;
      bubbleFilter.addEventListener('change', function () {
        state.bubbleRatingFilter = bubbleFilter.value;
        renderBubbles();
      });
    }
    var fromUrl = semesterFromUrl();
    if (fromUrl) state.semesterId = fromUrl;
    var reduceMotion = (typeof window.matchMedia === 'function') &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sb = document.getElementById('start-builder');
    if (sb) sb.addEventListener('click', function () {
      document.getElementById('builder').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    document.querySelectorAll('[data-filter]').forEach(function (input) {
      input.addEventListener('input', function () {
        var q = input.value.trim().toLowerCase();
        document.querySelectorAll(input.dataset.filter).forEach(function (item) {
          var text = (item.getAttribute('data-search') || item.textContent).toLowerCase();
          item.style.display = (!q || text.indexOf(q) !== -1) ? '' : 'none';
        });
      });
    });
    var clr = document.getElementById('clear-semester');
    if (clr) clr.addEventListener('click', function () {
      saveSemester([]);
      state.selectedPlacement = null;
      renderAll();
    });
    bindLocalDataControls();
    buildIndexes();
    bindSmartSearch();
    refreshLocal();
    window.addEventListener('storage', function (e) { if (store.changed(e.key)) refreshLocal(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) refreshLocal(); });
  });
})();
