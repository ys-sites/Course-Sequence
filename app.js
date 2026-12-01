/* Course Sequence — interactive schedule builder.
   Data: data/catalog.js (window.PLAN_CATALOG), data/teachers.js (window.PLAN_TEACHERS).
   Open index.html directly (file://) — no server needed. Placements are saved
   in this browser's localStorage only, per semester. Nothing is enrolled anywhere. */
(function () {
  'use strict';

  var CAT = (typeof window.PLAN_CATALOG !== 'undefined') ? window.PLAN_CATALOG : null;
  var TEACHERS = (typeof window.PLAN_TEACHERS !== 'undefined') ? window.PLAN_TEACHERS : null;

  var DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  var DAY_NAMES = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' };
  var DAY_START = 8 * 60, DAY_END = 20 * 60, GRID_H = 600; // 8:00–20:00
  /* Personal unavailable block, Mon–Thu 5:00–8:00 PM (his own time — the
     grid shows it as a neutral "Unavailable" band, nothing else). */
  var UNAVAIL_START = 17 * 60, UNAVAIL_END = 20 * 60;
  var PALETTE = ['#2e6fb7', '#7d3c98', '#148f77', '#b9770e', '#c0392b', '#1a5276', '#6c3483', '#117a65', '#935116', '#2c3e50'];
  var LS_KEY = 'course-sequence-placements-v1';
  /* Shared progress state with the tree page (progress.html): the same key,
     the same shape. completed = done; taking = in progress this term;
     waitlisted = planned (e.g. PHYS 205, Winter 2027 waitlist). */
  var LS_PROGRESS = 'course-sequence-progress-v1';

  var state = { semesterId: null, selectedCourse: null, selectedPlacement: null,
                sectionSort: 'best', sectionFilter: 'all' };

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
    var last = String(name || '').trim().split(/\s+/).pop();
    for (var j = 0; j < TEACHERS.teachers.length; j++) {
      if (normName(TEACHERS.teachers[j].name).indexOf(normName(last)) !== -1) return TEACHERS.teachers[j];
    }
    return null;
  }
  function sectionRmp(sec) {
    /* A section's own rating wins; otherwise fall back to the teacher's
       record in teachers.json (the single source of truth for RMP). */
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

  /* ---------- placements (localStorage) ---------- */
  var placements = {};
  function loadPlacements() {
    try {
      var raw = window.localStorage.getItem(LS_KEY);
      if (raw) placements = JSON.parse(raw) || {};
    } catch (e) { placements = {}; }
  }
  function savePlacements() {
    try { window.localStorage.setItem(LS_KEY, JSON.stringify(placements)); } catch (e) { /* private mode */ }
  }
  function placedFor(semId) { return placements[semId] || []; }
  function placedCourses(semId) { return placedFor(semId).map(function (p) { return p.course; }); }

  /* ---------- progress / completed tracking (shared with tree.js) ---------- */
  var progress = { completed: [], taking: [], waitlisted: [] };
  function loadProgress() {
    try {
      var raw = window.localStorage.getItem(LS_PROGRESS);
      if (raw) {
        progress = JSON.parse(raw) || {};
      } else if (CAT && CAT.graph && CAT.graph.seed) {
        /* First run: seed from his verified record. After that the stored
           state wins — he updates it himself as he progresses. */
        var seed = CAT.graph.seed;
        progress = { completed: (seed.completed || []).slice(),
                     taking: (seed.taking || []).slice(),
                     waitlisted: (seed.waitlisted || []).slice() };
        saveProgress();
      }
    } catch (e) { progress = { completed: [], taking: [], waitlisted: [] }; }
    progress.completed = progress.completed || [];
    progress.taking = progress.taking || [];
    progress.waitlisted = progress.waitlisted || [];
  }
  function saveProgress() {
    try { window.localStorage.setItem(LS_PROGRESS, JSON.stringify(progress)); } catch (e) { /* private mode */ }
  }
  function isCompleted(code) { return progress.completed.indexOf(code) !== -1; }
  function progressStatus(code) {
    if (progress.completed.indexOf(code) !== -1) return 'completed';
    if (progress.taking.indexOf(code) !== -1) return 'taking';
    if (progress.waitlisted.indexOf(code) !== -1) return 'waitlisted';
    return null;
  }
  function setProgress(code, status) {
    /* status: 'completed' | 'taking' | 'waitlisted' | null (clear). */
    ['completed', 'taking', 'waitlisted'].forEach(function (k) {
      progress[k] = progress[k].filter(function (c) { return c !== code; });
    });
    if (status) progress[status].push(code);
    saveProgress();
  }
  function allTrackedCodes() {
    if (CAT && CAT.graph && CAT.graph.nodes) return CAT.graph.nodes.map(function (n) { return n.code; });
    var seen = {};
    CAT.semesters.forEach(function (s) { (s.courses || []).forEach(function (c) { if (c.code) seen[c.code] = true; }); });
    return Object.keys(seen);
  }
  function removePlacementsEverywhere(code) {
    Object.keys(placements).forEach(function (semId) {
      placements[semId] = placedFor(semId).filter(function (p) { return p.course !== code; });
    });
    savePlacements();
  }
  /* A course's key: its code, or a synthetic key for "not confirmed" entries
     (e.g. project management) that have no Concordia code. */
  function courseKey(course) { return course.code || ('nc:' + course.title); }
  function findCourse(sem, code) {
    return (sem.courses || []).filter(function (c) { return courseKey(c) === code || c.code === code; })[0] || null;
  }
  function findSection(course, sectionId) {
    return (course.sections || []).filter(function (s) { return s.id === sectionId; })[0] || null;
  }
  function currentSemester() {
    if (!CAT) return null;
    return CAT.semesters.filter(function (s) { return s.id === state.semesterId; })[0] || CAT.semesters[0];
  }
  /* Semester in the URL (?sem=winter-2028) so the builder page is linkable
     and a refresh keeps the semester. */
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
    (section.meetings || []).forEach(function (m) {
      (m.days || []).forEach(function (d) {
        out.push({ day: d, start: m.start, end: m.end, kind: m.kind || 'LEC' });
      });
    });
    return out;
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
    var list = placedFor(semId);
    var existing = list.filter(function (p) { return p.course === courseCode; })[0];
    if (!existing && placedCourses(semId).length >= 5) {
      var w = $('#max-warning'); w.hidden = false;
      setTimeout(function () { w.hidden = true; }, 6000);
      return false;
    }
    if (existing) existing.sectionId = sectionId;
    else list.push({ course: courseCode, sectionId: sectionId });
    placements[semId] = list;
    state.selectedCourse = courseCode;
    state.selectedPlacement = courseCode + '|' + sectionId;
    savePlacements();
    renderAll();
    return true;
  }
  function removePlacement(courseCode) {
    var semId = currentSemester().id;
    placements[semId] = placedFor(semId).filter(function (p) { return p.course !== courseCode; });
    if (state.selectedPlacement && state.selectedPlacement.indexOf(courseCode + '|') === 0) state.selectedPlacement = null;
    savePlacements();
    renderAll();
  }
  function bestSection(course) {
    // Highest RMP wins; tie-break: no overlap with the 5–8 PM block.
    var secs = (course.sections || []).slice();
    secs.sort(function (a, b) {
      var ra = (typeof a.rmp === 'number') ? a.rmp : -1;
      var rb = (typeof b.rmp === 'number') ? b.rmp : -1;
      if (rb !== ra) return rb - ra;
      return (a.barrierOverlap ? 1 : 0) - (b.barrierOverlap ? 1 : 0);
    });
    return secs[0] || null;
  }
  /* ---------- suggested schedules: 3 options per semester ---------- */
  function bestRmp(course) {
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
    var items = [];
    codes.forEach(function (code) {
      var course = findCourse(sem, code);
      if (!course) return;
      var sec = bestSection(course);
      if (sec) items.push({ course: code, sectionId: sec.id });
    });
    return items;
  }
  function suggestedPlans(sem) {
    /* Three ways to fill the semester — same eligible pool, different
       priorities. Completed courses are never suggested. */
    var avail = (sem.courses || []).filter(function (c) {
      return c.code && (c.sections || []).length && !isCompleted(c.code) &&
        c.status !== 'not offered' && c.status !== 'not confirmed';
    });
    var balancedCodes = (sem.recommended || []).filter(function (code) { return !isCompleted(code); }).slice(0, 5);
    var byTeacher = avail.slice().sort(function (a, b) { return bestRmp(b) - bestRmp(a); })
      .slice(0, 5).map(function (c) { return c.code; });
    var byLoad = avail.slice().sort(function (a, b) {
      var s = difficultyScore(a) - difficultyScore(b);
      if (s !== 0) return s;
      return bestRmp(b) - bestRmp(a);
    }).slice(0, 5).map(function (c) { return c.code; });
    return [
      { id: 'balanced', label: 'Balanced', blurb: 'The recommended path — difficulty spread out.',
        items: planItems(sem, balancedCodes) },
      { id: 'teachers', label: 'Best teachers', blurb: 'The 5 classes with the highest-rated teachers.',
        items: planItems(sem, byTeacher) },
      { id: 'lightest', label: 'Lightest load', blurb: 'The 5 easiest classes on offer this term.',
        items: planItems(sem, byLoad) },
    ];
  }
  function loadPlan(plan) {
    var sem = currentSemester();
    placements[sem.id] = plan.items.slice();
    if (plan.items.length) {
      state.selectedCourse = plan.items[0].course;
      state.selectedPlacement = plan.items[0].course + '|' + plan.items[0].sectionId;
    }
    savePlacements();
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
      var credits = 0;
      var lines = plan.items.map(function (it) {
        var course = findCourse(sem, it.course);
        var sec = course ? findSection(course, it.sectionId) : null;
        credits += course ? (course.credits || 0) : 0;
        return (course ? course.code : it.course) + ' · ' + (sec ? sec.teacher : '');
      });
      card.appendChild(el('p', 'plan-courses', lines.join(' — ')));
      card.appendChild(el('p', 'plan-meta', plan.items.length + ' classes · ' + credits + ' cr' +
        (credits < 12 ? ' — below the 12-credit full-time floor' : '')));
      var use = el('button', 'btn sm brand use-plan', 'Use this plan');
      use.setAttribute('data-plan', plan.id);
      use.addEventListener('click', function () { loadPlan(plan); });
      card.appendChild(use);
      host.appendChild(card);
    });
  }

  /* ---------- landing ---------- */
  function renderLanding() {
    if (!$('#hero-stats')) return; /* index.html only — the builder and tree pages skip this */
    var stats = $('#hero-stats'); stats.innerHTML = '';
    var seen = {};
    CAT.semesters.forEach(function (s) { (s.courses || []).forEach(function (c) { if (c.code) seen[c.code] = true; }); });
    var totalCourses = Object.keys(seen).length;
    var teacherCount = TEACHERS && TEACHERS.teachers ? TEACHERS.teachers.length : 0;
    [['8', 'semesters to graduation'], [String(CAT.semesters.length ? totalCourses : 0), 'classes to choose from'],
     [String(teacherCount), 'teachers with ratings'], ['4 yrs', 'goal to graduation']].forEach(function (pair) {
      var d = el('div', '');
      d.appendChild(el('b', '', pair[0]));
      d.appendChild(el('span', '', pair[1]));
      stats.appendChild(d);
    });
    var tl = $('#timeline'); tl.innerHTML = '';
    tl.appendChild(el('li', 'done', 'Fall 2026 ✓ done'));
    tl.appendChild(el('li', 'done', 'Winter 2027 · in progress'));
    CAT.semesters.forEach(function (s) {
      tl.appendChild(el('li', s.overflow ? 'overflow' : '', s.label + (s.overflow ? ' (overflow)' : '')));
    });
    (CAT.milestones || []).forEach(function (m) {
      var li = el('li', 'work', m.label + ' · ' + m.when);
      if (m.detail) li.title = m.detail;
      tl.appendChild(li);
    });
    $('#progress-line').textContent = 'Done + in progress: Fall 2026 and Winter 2027 (including the PHYS 205 waitlist, position 50), plus earlier MATH / CHEM / PHYS credits. ' +
      'The semesters below carry the rest of the degree — pick a semester in the builder and start placing classes. ' +
      progress.completed.length + ' of ' + allTrackedCodes().length + ' courses completed so far.';
  }

  /* ---------- builder: pickers ---------- */
  function renderSemesterPicker() {
    var p = $('#semester-picker');
    if (!p) return;
    p.innerHTML = '';
    var buttons = [];
    CAT.semesters.forEach(function (s, i) {
      var b = el('button', '', s.label);
      if (s.overflow) b.appendChild(el('span', 'ov', ' overflow'));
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
      /* Arrow-key tab navigation, like the video repo's tablist pattern. */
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
      buttons.push(b);
      p.appendChild(b);
    });
  }
  function renderToolbar() {
    var sem = currentSemester();
    var c = $('#class-counter');
    if (!c) return;
    var n = placedCourses(sem.id).length;
    c.textContent = n + '/5 classes';
    c.classList.toggle('over', n >= 5);
    var dots = $('#load-dots'); dots.innerHTML = '';
    placedFor(sem.id).forEach(function (p) {
      var course = findCourse(sem, p.course);
      if (course) dots.appendChild(el('span', 'dot ' + difficultyDotClass(course), ''));
    });
    var note = $('#semester-note');
    var recCodes = sem.recommended || [];
    var recCredits = recCodes.reduce(function (sum, code) {
      var c = findCourse(sem, code);
      return sum + (c ? (c.credits || 0) : 0);
    }, 0);
    var rec = recCodes.join(', ');
    var text = sem.label + ' — ' + (sem.courses || []).length + ' classes available. Recommended path: ' + (rec || 'none yet') +
      (recCodes.length ? ' (' + recCredits + ' cr)' : '') + '.';
    if (recCodes.length && recCredits < 12) text += ' Below the 12-credit full-time floor — an overflow term finishing remaining electives.';
    note.textContent = text;
    var doneLine = $('#completed-line');
    if (doneLine) {
      doneLine.innerHTML = '';
      doneLine.appendChild(document.createTextNode(progress.completed.length + ' of ' + allTrackedCodes().length + ' courses completed — '));
      var pa = document.createElement('a');
      pa.href = 'progress.html'; pa.textContent = 'see your progress';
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
    (sem.courses || []).filter(function (course) {
      /* Completed courses leave the builder — done is done. */
      return !(course.code && isCompleted(course.code));
    }).forEach(function (course) {
      var key = courseKey(course);
      var b = el('button', 'bubble' + (placed.indexOf(course.code) !== -1 ? ' placed' : '') + (!course.code ? ' not-confirmed' : '') + (course.status === 'not offered' ? ' not-confirmed' : ''));
      b.setAttribute('aria-pressed', state.selectedCourse === key ? 'true' : 'false');
      b.setAttribute('data-search', ((course.code || '') + ' ' + (course.title || '') + ' ' + (course.status || '')).toLowerCase());
      b.appendChild(el('span', 'dot ' + difficultyDotClass(course), ''));
      b.appendChild(document.createTextNode(course.code ? (course.code + ' · ' + course.credits + ' cr') : course.title));
      b.title = course.title + ' — ' + difficultyText(course) + (course.status === 'not confirmed' ? ' — not confirmed, see the lead' : '') + (course.status === 'not offered' ? ' — not offered in 2026-27' : '');
      b.addEventListener('click', function () {
        state.selectedCourse = (state.selectedCourse === key) ? null : key;
        renderAll();
      });
      wall.appendChild(b);
    });
    renderSectionsPanel();
  }
  function rmpLinkEl(name) {
    /* Small explicit RMP link for a section card. stopPropagation so the
       click never reaches the card's select handler — RMP opens only from
       this link, never from clicking the card or the photo to select. */
    var a = document.createElement('a');
    a.href = rmpUrlFor(name); a.target = '_blank'; a.rel = 'noopener';
    a.className = 'rmp-link';
    a.textContent = 'RMP ↗';
    a.title = name + ' — open Rate My Professors (new tab)';
    a.addEventListener('click', function (e) { e.stopPropagation(); });
    return a;
  }
  function teacherFaceHtml(name, allowLink) {
    /* allowLink === false: the face is NOT a link. Used inside selectable
       section cards — clicking the face must select the section, never open
       a tab. That was the pop-up glitch: the RMP link wrapped the photo
       inside the card, so a click meant to select the section also opened
       a new tab (and every switch to another teacher opened another one).
       The Teachers directory still links the face (no selection there). */
    var rec = teacherRecord(name);
    var wrap = el('div', 'teacher-face');
    var badgeCls = 'none', badgeTxt = '–';
    var rmp = rec ? rec.rmp : null;
    if (typeof rmp === 'number') { badgeCls = rmpClass(rmp); badgeTxt = rmp.toFixed(1); }
    var badge = el('span', 'rmp-badge ' + badgeCls, badgeTxt);
    wrap.appendChild(badge);
    var url = rmpUrlFor(name);
    var linkable = allowLink !== false && (name !== 'Not yet known' && name !== 'No fixed teacher');
    if (!linkable) {
      /* Placeholder faces are not people — no RMP link. */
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
    if (rec && rec.photo) {
      var a = el('a', '');
      a.href = url; a.target = '_blank'; a.rel = 'noopener';
      a.title = name + ' — open Rate My Professors (new tab)';
      var img = document.createElement('img');
      img.src = rec.photo; img.alt = name;
      img.onerror = function () { img.replaceWith(el('div', 'face-initials', initials(name))); };
      a.appendChild(img);
      wrap.appendChild(a);
    } else {
      var a2 = el('a', '');
      a2.href = url; a2.target = '_blank'; a2.rel = 'noopener';
      a2.title = name + ' — open Rate My Professors (new tab)';
      a2.appendChild(el('div', 'face-initials', initials(name)));
      wrap.appendChild(a2);
    }
    return wrap;
  }
  function sectionTimeText(section) {
    if (section.online) return 'Online · no scheduled times';
    var ms = section.meetings || [];
    if (!ms.length) return 'Day/time not verified *';
    return ms.map(function (m) {
      return m.kind + ' ' + (m.days || []).join('/') + ' ' + fmtTime(m.start) + '–' + fmtTime(m.end);
    }).join(' · ');
  }
  function renderSectionsPanel() {
    var panel = $('#sections-panel'); panel.innerHTML = '';
    var sem = currentSemester();
    if (!state.selectedCourse) {
      panel.appendChild(el('p', 'muted small', 'Pick a class above to see all its sections.'));
      return;
    }
    var course = findCourse(sem, state.selectedCourse);
    if (!course) { panel.appendChild(el('p', 'muted small', 'Class not found.')); return; }
    var h = el('h3', '', course.code ? (course.code + ' — ' + (course.title || '')) : course.title);
    panel.appendChild(h);
    var subTxt = course.credits + ' cr · ' + difficultyText(course) + ' · Prereq: ' + (course.prereq || 'none');
    if (course.coreq) subTxt += ' · Co-req: ' + course.coreq;
    panel.appendChild(el('p', 'muted small', subTxt));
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
      panel.appendChild(el('p', 'muted small', 'Closest in-program options are listed in the panel: check INDU 330 and ENGR 301. Nothing to place here.'));
      return;
    }
    if (!(course.sections || []).length) {
      panel.appendChild(el('p', 'muted small', 'No sections listed for this class yet.'));
      return;
    }
    /* Sort + filter by RMP rating. No-RMP sections sort last in both
       directions; a rating filter hides them (they meet no threshold). */
    var controls = el('div', 'section-controls');
    var sortSel = document.createElement('select');
    sortSel.setAttribute('aria-label', 'Sort sections by teacher rating');
    [['best', 'Best rating first'], ['worst', 'Lowest rating first']].forEach(function (opt) {
      var o = document.createElement('option');
      o.value = opt[0]; o.textContent = opt[1];
      sortSel.appendChild(o);
    });
    sortSel.value = state.sectionSort;
    sortSel.addEventListener('change', function () { state.sectionSort = sortSel.value; renderSectionsPanel(); });
    var filterSel = document.createElement('select');
    filterSel.setAttribute('aria-label', 'Filter sections by teacher rating');
    [['all', 'All teachers'], ['3.5', 'Rated 3.5+'], ['2.5', 'Rated 2.5+']].forEach(function (opt) {
      var o = document.createElement('option');
      o.value = opt[0]; o.textContent = opt[1];
      filterSel.appendChild(o);
    });
    filterSel.value = state.sectionFilter;
    filterSel.addEventListener('change', function () { state.sectionFilter = filterSel.value; renderSectionsPanel(); });
    controls.appendChild(sortSel);
    controls.appendChild(filterSel);
    panel.appendChild(controls);
    /* Mark completed — removes the course from every semester's builder
       and counts it in progress (shared with the tree page). */
    var doneBtn = el('button', 'btn sm ghost mark-done', '✓ Mark as completed');
    doneBtn.addEventListener('click', function () {
      setProgress(course.code, 'completed');
      removePlacementsEverywhere(course.code);
      state.selectedCourse = null;
      state.selectedPlacement = null;
      renderAll();
    });
    panel.appendChild(doneBtn);
    var secs = (course.sections || []).slice();
    if (state.sectionFilter !== 'all') {
      var minR = parseFloat(state.sectionFilter);
      secs = secs.filter(function (sec) {
        var r = sectionRmp(sec);
        return (typeof r === 'number') && r >= minR;
      });
    }
    secs.sort(function (a, b) {
      var ra = sectionRmp(a), rb = sectionRmp(b);
      var aRated = typeof ra === 'number', bRated = typeof rb === 'number';
      if (aRated !== bRated) return aRated ? -1 : 1; /* unrated always last, either direction */
      if (!aRated) return 0;
      return state.sectionSort === 'worst' ? ra - rb : rb - ra;
    });
    if (secs.length !== (course.sections || []).length) {
      panel.appendChild(el('p', 'muted small', 'Showing ' + secs.length + ' of ' + (course.sections || []).length + ' sections.'));
    }
    if (!secs.length) {
      panel.appendChild(el('p', 'muted small', 'No sections match this filter — try "All teachers".'));
      return;
    }
    var placed = placedFor(sem.id).filter(function (p) { return p.course === course.code; })[0];
    secs.forEach(function (sec) {
      var card = el('div', 'section-card' + ((placed && placed.sectionId === sec.id) ? ' selected' : ''));
      var head = el('div', 'section-head');
      head.appendChild(teacherFaceHtml(sec.teacher || 'Not yet known', false));
      var nameBox = el('div', '');
      nameBox.appendChild(el('div', 'teacher-name', (sec.teacher || 'Not yet known') + (sec.estimated ? ' *' : '')));
      var r = sectionRmp(sec);
      var rmpTxt = (typeof r === 'number') ? ('RMP ' + r.toFixed(1) + '/5') : 'No RMP page';
      nameBox.appendChild(el('div', 'teacher-sub', 'Section ' + (sec.section || sec.id) + ' · ' + rmpTxt));
      if (sec.teacher && sec.teacher !== 'Not yet known' && sec.teacher !== 'No fixed teacher') {
        nameBox.appendChild(rmpLinkEl(sec.teacher));
      }
      head.appendChild(nameBox);
      card.appendChild(head);
      card.appendChild(el('div', 'section-meta', sectionTimeText(sec)));
      var tags = el('div', '');
      if (sec.online) tags.appendChild(el('span', 'badge badge-online', 'Online'));
      if (sec.estimated) tags.appendChild(el('span', 'badge badge-est', 'estimated *'));
      if (sec.barrierOverlap) tags.appendChild(el('span', 'badge badge-barrier', 'evening — overlaps your 5–8 PM block'));
      if (placed && placed.sectionId === sec.id) tags.appendChild(el('span', 'badge rmp-good', 'on your grid ✓'));
      card.appendChild(tags);
      if (sec.note) card.appendChild(el('div', 'section-note', sec.note));
      card.addEventListener('click', function () {
        if (placed && placed.sectionId === sec.id) removePlacement(course.code);
        else placeSection(course.code, sec.id);
      });
      panel.appendChild(card);
    });
  }

  /* ---------- builder: grid ---------- */
  function renderGrid() {
    var sem = currentSemester();
    if (!$('#timetable')) return; /* builder page only */
    $('#grid-title').textContent = 'Weekly timetable — ' + sem.label;
    var tt = $('#timetable'); tt.innerHTML = '';
    var head = el('div', 'tt-head');
    head.appendChild(el('div', '', ''));
    DAYS.forEach(function (d) { head.appendChild(el('div', '', DAY_NAMES[d])); });
    tt.appendChild(head);

    var body = el('div', 'tt-body');
    var times = el('div', 'tt-times');
    [8, 10, 12, 14, 16, 18, 20].forEach(function (h) {
      var s = el('span', '', (h % 12 === 0 ? 12 : h % 12) + (h < 12 ? ' AM' : ' PM'));
      s.style.top = ((h * 60 - DAY_START) / (DAY_END - DAY_START) * 100) + '%';
      times.appendChild(s);
    });
    body.appendChild(times);

    var placed = gridMeetings(sem.id);
    DAYS.forEach(function (day) {
      var col = el('div', 'tt-day');
      for (var h = 8; h < 20; h++) {
        var line = el('div', 'hour-line');
        line.style.top = ((h * 60 - DAY_START) / (DAY_END - DAY_START) * 100) + '%';
        col.appendChild(line);
      }
      /* Personal unavailable block, Mon–Thu 5:00–8:00 PM. A neutral band,
         labelled only "Unavailable" — no classes are put here, just the note. */
      if (day !== 'Fri') {
        var band = el('div', 'unavail-band', 'Unavailable');
        band.style.top = ((UNAVAIL_START - DAY_START) / (DAY_END - DAY_START) * 100) + '%';
        band.style.height = ((UNAVAIL_END - UNAVAIL_START) / (DAY_END - DAY_START) * 100) + '%';
        col.appendChild(band);
      }
      // blocks for this day, with overlap lanes
      var blocks = placed.filter(function (g) { return g.meeting.day === day; });
      blocks.sort(function (a, b) { return toMin(a.meeting.start) - toMin(b.meeting.start) || toMin(a.meeting.end) - toMin(b.meeting.end); });
      var lanes = [], laneOf = new Map(), maxLane = 0;
      blocks.forEach(function (g, i) {
        var used = {};
        blocks.forEach(function (o, j) {
          if (j === i) return;
          if (meetingsOverlap(g.meeting, o.meeting)) {
            if (laneOf.has(j)) used[laneOf.get(j)] = true;
          }
        });
        var lane = 0; while (used[lane]) lane++;
        laneOf.set(i, lane);
        if (lane > maxLane) maxLane = lane;
      });
      var totalLanes = maxLane + 1;
      blocks.forEach(function (g, i) {
        var m = g.meeting;
        var top = (toMin(m.start) - DAY_START) / (DAY_END - DAY_START) * 100;
        var height = (toMin(m.end) - toMin(m.start)) / (DAY_END - DAY_START) * 100;
        var lane = laneOf.get(i);
        var b = el('div', 'tt-block' + (totalLanes > 1 ? ' overlap' : '') + ((state.selectedPlacement === g.course + '|' + g.sectionId) ? ' selected' : ''));
        b.style.top = top + '%';
        b.style.height = Math.max(height, 4) + '%';
        b.style.left = 'calc(' + (lane * (100 / totalLanes)) + '% + 2px)';
        b.style.width = 'calc(' + (100 / totalLanes) + '% - 4px)';
        b.style.background = colorFor(g.course);
        b.appendChild(el('span', 't', g.course + (m.kind !== 'LEC' ? ' ' + m.kind : '')));
        b.appendChild(el('span', 'm', g.section.teacher + ' · ' + fmtTime(m.start) + '–' + fmtTime(m.end)));
        b.title = g.course + ' — ' + g.section.teacher + ', ' + fmtTime(m.start) + '–' + fmtTime(m.end) + '. Click to select, click Remove to take it off.';
        b.addEventListener('click', function () {
          state.selectedCourse = g.course;
          state.selectedPlacement = g.course + '|' + g.sectionId;
          renderAll();
        });
        col.appendChild(b);
      });
      body.appendChild(col);
    });
    tt.appendChild(body);

    var online = placedFor(sem.id).map(function (p) {
      var course = findCourse(sem, p.course);
      if (!course) return null;
      var sec = findSection(course, p.sectionId);
      return (sec && sec.online) ? { course: course, section: sec } : null;
    }).filter(Boolean);
    var ob = $('#online-bar'); ob.innerHTML = '';
    online.forEach(function (o) {
      var bar = el('div', 'online-bar');
      bar.appendChild(el('strong', '', o.course.code + ' · ' + o.section.teacher + ' '));
      bar.appendChild(el('span', 'badge badge-online', 'Online'));
      bar.appendChild(document.createTextNode(' — no scheduled times'));
      ob.appendChild(bar);
    });
    /* Placed sections with no verified meeting times (incl. the capstone
       Winter continuation) — listed under the grid, not hidden. */
    var unscheduled = placedFor(sem.id).map(function (p) {
      var course = findCourse(sem, p.course);
      if (!course) return null;
      var sec = findSection(course, p.sectionId);
      if (!sec || sec.online || (sec.meetings || []).length) return null;
      return { course: course, section: sec };
    }).filter(Boolean);
    unscheduled.forEach(function (o) {
      var bar = el('div', 'online-bar');
      bar.appendChild(el('strong', '', o.course.code + ' · ' + (o.section.section || o.section.id) + ' '));
      bar.appendChild(el('span', 'badge badge-est', 'no scheduled times *'));
      bar.appendChild(document.createTextNode(' — ' + (o.section.note || 'Day/time not verified — check when the timetable publishes.')));
      ob.appendChild(bar);
    });
    if (!placed.length) {
      var empty = el('p', 'grid-empty', 'Your grid is empty for ' + sem.label + '. Click a class on the left, then a section to place it here.');
      tt.appendChild(empty);
    }
  }

  /* ---------- builder: alternatives + detail ---------- */
  function renderAlternatives() {
    var panel = $('#alternatives-panel');
    if (!panel) return; /* builder page only */
    panel.innerHTML = '';
    var sem = currentSemester();
    var detail = $('#placement-detail'); detail.innerHTML = '';
    if (!state.selectedCourse) {
      panel.appendChild(el('p', 'muted', 'Select a class to see its non-overlapping sections here.'));
      return;
    }
    var course = findCourse(sem, state.selectedCourse);
    if (!course) { panel.appendChild(el('p', 'muted', 'Class not found.')); return; }
    if (course.status === 'not confirmed') {
      panel.appendChild(el('p', 'muted', 'No sections to swap — this class is not confirmed. ' + (course.lead || '')));
      return;
    }
    if (course.status === 'not offered') {
      panel.appendChild(el('p', 'muted', 'No sections to swap — this class is not offered in 2026-27. ' + (course.note || '')));
      return;
    }
    var placed = placedFor(sem.id).filter(function (p) { return p.course === course.code; })[0];
    var alts = (course.sections || []).filter(function (sec) {
      if (placed && placed.sectionId === sec.id) return false;
      return !sectionOverlapsGrid(sec, sem.id, course.code);
    });
    if (!alts.length) {
      panel.appendChild(el('p', 'muted', 'No non-overlapping sections for ' + course.code + ' right now — every other section clashes with something on your grid.'));
    }
    alts.forEach(function (sec) {
      var card = el('div', 'alt-card');
      var head = el('div', 'section-head');
      head.appendChild(teacherFaceHtml(sec.teacher || 'Not yet known', false));
      var nb = el('div', '');
      nb.appendChild(el('div', 'teacher-name', (sec.teacher || 'Not yet known') + (sec.estimated ? ' *' : '')));
      nb.appendChild(el('div', 'teacher-sub', 'Section ' + (sec.section || sec.id) + ' · ' +
        ((function () { var r2 = sectionRmp(sec); return (typeof r2 === 'number') ? ('RMP ' + r2.toFixed(1) + '/5') : 'No RMP page'; })())));
      if (sec.teacher && sec.teacher !== 'Not yet known' && sec.teacher !== 'No fixed teacher') {
        nb.appendChild(rmpLinkEl(sec.teacher));
      }
      head.appendChild(nb);
      card.appendChild(head);
      card.appendChild(el('div', 'section-meta', sectionTimeText(sec)));
      if (sec.barrierOverlap) card.appendChild(el('span', 'badge badge-barrier', 'evening — overlaps your 5–8 PM block'));
      card.addEventListener('click', function () { placeSection(course.code, sec.id); });
      panel.appendChild(card);
    });

    if (placed) {
      var sec = findSection(course, placed.sectionId);
      var d = el('div', 'detail-card');
      d.appendChild(el('h4', '', course.code + ' — on your grid'));
      d.appendChild(el('div', '', 'Section ' + (sec.section || sec.id) + ' · ' + (sec.teacher || 'Not yet known')));
      d.appendChild(el('div', 'muted small', sectionTimeText(sec)));
      var rm = el('button', 'link-btn', 'Remove from grid');
      rm.addEventListener('click', function () { removePlacement(course.code); });
      d.appendChild(rm);
      detail.appendChild(d);
    }
  }

  /* ---------- teachers ---------- */
  function renderTeachers() {
    var g = $('#teacher-grid');
    if (!g) return;
    g.innerHTML = '';
    if (!TEACHERS || !TEACHERS.teachers) return;
    TEACHERS.teachers.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).forEach(function (t) {
      var card = el('div', 'teacher-card');
      var face = el('div', 'teacher-face');
      var rmp = t.rmp;
      var badgeCls = 'none', badgeTxt = '–';
      if (typeof rmp === 'number') { badgeCls = rmpClass(rmp); badgeTxt = rmp.toFixed(1); }
      face.appendChild(el('span', 'rmp-badge ' + badgeCls, badgeTxt));
      var url = t.rmpUrl || ('https://www.ratemyprofessors.com/search/professors?q=' + encodeURIComponent(t.name + ' Concordia'));
      if (t.photo) {
        var a = el('a', '');
        a.href = url; a.target = '_blank'; a.rel = 'noopener';
        a.title = t.name + ' — open Rate My Professors (new tab)';
        var img = document.createElement('img');
        img.src = t.photo; img.alt = t.name;
        img.onerror = function () { img.replaceWith(el('div', 'face-initials', initials(t.name))); };
        a.appendChild(img);
        face.appendChild(a);
      } else {
        var a2 = el('a', '');
        a2.href = url; a2.target = '_blank'; a2.rel = 'noopener';
        a2.title = t.name + ' — open Rate My Professors (new tab)';
        a2.appendChild(el('div', 'face-initials', initials(t.name)));
        face.appendChild(a2);
      }
      card.appendChild(face);
      var body = el('div', '');
      body.appendChild(el('div', 'tname', t.name));
      body.appendChild(el('div', 'tcourses', (t.courses || []).join(' · ')));
      var r = el('div', 'trmp', '');
      if (typeof rmp === 'number') {
        r.textContent = 'RMP ' + rmp.toFixed(1) + '/5';
        if (t.rmpNote) r.textContent += ' — ' + t.rmpNote;
      } else {
        r.textContent = 'No RMP page';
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

  /* ---------- main ---------- */
  function renderAll() {
    if (!CAT) {
      $('#bubble-wall').innerHTML = '<p class="muted">Course data failed to load. Check that data/catalog.js exists next to index.html.</p>';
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
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadPlacements();
    loadProgress();
    /* Semester from the URL (?sem=...) so builder links keep the term. */
    var fromUrl = semesterFromUrl();
    if (fromUrl) state.semesterId = fromUrl;
    var reduceMotion = (typeof window.matchMedia === 'function') &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sb = document.getElementById('start-builder');
    if (sb) sb.addEventListener('click', function () {
      document.getElementById('builder').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    /* Live search over the class bubbles (video repo data-filter pattern).
       The bubbles re-render, so the item list is queried fresh on each keystroke. */
    document.querySelectorAll('[data-filter]').forEach(function (input) {
      input.addEventListener('input', function () {
        var q = input.value.trim().toLowerCase();
        document.querySelectorAll(input.dataset.filter).forEach(function (el) {
          var text = (el.getAttribute('data-search') || el.textContent).toLowerCase();
          el.style.display = (!q || text.indexOf(q) !== -1) ? '' : 'none';
        });
      });
    });
    var clr = document.getElementById('clear-semester');
    if (clr) clr.addEventListener('click', function () {
      placements[currentSemester().id] = [];
      state.selectedPlacement = null;
      savePlacements();
      renderAll();
    });
    renderAll();
  });
})();
