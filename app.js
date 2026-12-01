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
  var MOSQUE_START = 17 * 60 + 30, MOSQUE_END = 20 * 60;
  var PALETTE = ['#2e6fb7', '#7d3c98', '#148f77', '#b9770e', '#c0392b', '#1a5276', '#6c3483', '#117a65', '#935116', '#2c3e50'];
  var LS_KEY = 'course-sequence-placements-v1';

  var state = { semesterId: null, selectedCourse: null, selectedPlacement: null };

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
    // Highest RMP wins (best teacher over mosque, per his rule); tie-break: no mosque clash.
    var secs = (course.sections || []).slice();
    secs.sort(function (a, b) {
      var ra = (typeof a.rmp === 'number') ? a.rmp : -1;
      var rb = (typeof b.rmp === 'number') ? b.rmp : -1;
      if (rb !== ra) return rb - ra;
      return (a.mosqueClash ? 1 : 0) - (b.mosqueClash ? 1 : 0);
    });
    return secs[0] || null;
  }
  function loadRecommended() {
    var sem = currentSemester();
    placements[sem.id] = [];
    (sem.recommended || []).slice(0, 5).forEach(function (code) {
      var course = findCourse(sem, code);
      if (!course) return;
      var sec = bestSection(course);
      if (sec) placements[sem.id].push({ course: code, sectionId: sec.id });
    });
    savePlacements();
    renderAll();
  }

  /* ---------- landing ---------- */
  function renderLanding() {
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
      'The semesters below carry the rest of the degree — pick a semester in the builder and start placing classes.';
  }

  /* ---------- builder: pickers ---------- */
  function renderSemesterPicker() {
    var p = $('#semester-picker'); p.innerHTML = '';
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
    var n = placedCourses(sem.id).length;
    var c = $('#class-counter');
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
  }

  /* ---------- builder: bubbles + sections ---------- */
  function renderBubbles() {
    var sem = currentSemester();
    var wall = $('#bubble-wall'); wall.innerHTML = '';
    var placed = placedCourses(sem.id);
    (sem.courses || []).forEach(function (course) {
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
  function teacherFaceHtml(name) {
    var rec = teacherRecord(name);
    var wrap = el('div', 'teacher-face');
    var badgeCls = 'none', badgeTxt = '–';
    var rmp = rec ? rec.rmp : null;
    if (typeof rmp === 'number') { badgeCls = rmpClass(rmp); badgeTxt = rmp.toFixed(1); }
    var badge = el('span', 'rmp-badge ' + badgeCls, badgeTxt);
    wrap.appendChild(badge);
    var url = rmpUrlFor(name);
    var linkable = (name !== 'Not yet known' && name !== 'No fixed teacher');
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
    var placed = placedFor(sem.id).filter(function (p) { return p.course === course.code; })[0];
    (course.sections || []).forEach(function (sec) {
      var card = el('div', 'section-card' + ((placed && placed.sectionId === sec.id) ? ' selected' : ''));
      var head = el('div', 'section-head');
      head.appendChild(teacherFaceHtml(sec.teacher || 'Not yet known'));
      var nameBox = el('div', '');
      nameBox.appendChild(el('div', 'teacher-name', (sec.teacher || 'Not yet known') + (sec.estimated ? ' *' : '')));
      var r = sectionRmp(sec);
      var rmpTxt = (typeof r === 'number') ? ('RMP ' + r.toFixed(1) + '/5') : 'No RMP page';
      nameBox.appendChild(el('div', 'teacher-sub', 'Section ' + (sec.section || sec.id) + ' · ' + rmpTxt));
      head.appendChild(nameBox);
      card.appendChild(head);
      card.appendChild(el('div', 'section-meta', sectionTimeText(sec)));
      var tags = el('div', '');
      if (sec.online) tags.appendChild(el('span', 'badge badge-online', 'Online'));
      if (sec.estimated) tags.appendChild(el('span', 'badge badge-est', 'estimated *'));
      if (sec.mosqueClash) tags.appendChild(el('span', 'badge badge-clash', 'clashes with mosque'));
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
      if (day !== 'Fri') {
        var band = el('div', 'mosque-band', 'Mosque');
        band.style.top = ((MOSQUE_START - DAY_START) / (DAY_END - DAY_START) * 100) + '%';
        band.style.height = ((MOSQUE_END - MOSQUE_START) / (DAY_END - DAY_START) * 100) + '%';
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
        if (g.section.mosqueClash) b.appendChild(el('span', 'badge badge-clash', 'clashes with mosque'));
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
      if (o.section.mosqueClash) bar.appendChild(el('span', 'badge badge-clash', 'clashes with mosque'));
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
    var panel = $('#alternatives-panel'); panel.innerHTML = '';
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
      head.appendChild(teacherFaceHtml(sec.teacher || 'Not yet known'));
      var nb = el('div', '');
      nb.appendChild(el('div', 'teacher-name', (sec.teacher || 'Not yet known') + (sec.estimated ? ' *' : '')));
      nb.appendChild(el('div', 'teacher-sub', 'Section ' + (sec.section || sec.id) + ' · ' +
        ((function () { var r2 = sectionRmp(sec); return (typeof r2 === 'number') ? ('RMP ' + r2.toFixed(1) + '/5') : 'No RMP page'; })())));
      head.appendChild(nb);
      card.appendChild(head);
      card.appendChild(el('div', 'section-meta', sectionTimeText(sec)));
      if (sec.mosqueClash) card.appendChild(el('span', 'badge badge-clash', 'clashes with mosque'));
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
    var g = $('#teacher-grid'); g.innerHTML = '';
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
    renderBubbles();
    renderGrid();
    renderAlternatives();
    renderTeachers();
  }

  document.addEventListener('DOMContentLoaded', function () {
    loadPlacements();
    var reduceMotion = (typeof window.matchMedia === 'function') &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById('start-builder').addEventListener('click', function () {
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
    document.getElementById('load-recommended').addEventListener('click', loadRecommended);
    document.getElementById('clear-semester').addEventListener('click', function () {
      placements[currentSemester().id] = [];
      state.selectedPlacement = null;
      savePlacements();
      renderAll();
    });
    renderAll();
  });
})();
