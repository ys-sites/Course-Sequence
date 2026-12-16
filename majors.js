// All-majors course sequence page. Data: data/majors-data.js (window.MAJORS_DATA).
// Standalone: does not read or write Industrial Engineering state (index/builder/progress).
(function () {
  'use strict';
  var LS_KEY = 'majors-sequence-v2';
  // Mohamed's already-completed foundation courses, seeded as completed in every major.
  var SEEDED_DONE = ['MATH 203', 'MATH 204', 'MATH 205', 'CHEM 205', 'PHYS 204'];
  var IE_DONE = SEEDED_DONE.concat(['INDU 211', 'MIAE 215', 'MIAE 221', 'ENGR 213']);
  var IE_PROG = ['ENGR 201', 'ENGR 202', 'ENGR 233', 'ENGR 245', 'PHYS 205'];
  var state = load();
  var variantWrap = document.getElementById('variant-wrap');
  var variantSel = document.getElementById('variant-select');
  var mapEl = document.getElementById('map');
  var nextEl = document.getElementById('next-list');

  function load() {
    try { return JSON.parse(localStorage.getItem(LS_KEY)) || {}; } catch (e) { return {}; }
  }
  function save() { localStorage.setItem(LS_KEY, JSON.stringify(state)); }
  function major() { return window.MAJORS_DATA.filter(function (m) { return m.id === state.major; })[0] || window.MAJORS_DATA[0]; }
  function variant(m) {
    var v = m.variants[state.variant || 0] || m.variants[0];
    return v.aliasOf != null ? m.variants[v.aliasOf] : v;
  }
  function statusKey(m) { return m.id + ':' + (state.variant || 0); }
  function statuses(m) {
    state.status = state.status || {};
    var k = statusKey(m);
    if (!state.status[k]) {
      state.status[k] = {};
      (m.id === 'industrial' ? IE_DONE : SEEDED_DONE).forEach(function (c) { state.status[k][c] = 'done'; });
      if (m.id === 'industrial') IE_PROG.forEach(function (c) { state.status[k][c] = 'prog'; });
    }
    return state.status[k];
  }

  // course tuple: [code, title, credits, step, prereqGroups, coreqGroups]
  function isAvailable(course, inProgram, st) {
    if (st[course[0]]) return false;
    return course[4].every(function (group) {
      return group.some(function (code) {
        return st[code] === 'done' || !inProgram[code]; // foundation/external prereqs don't block
      });
    });
  }

  function render() {
    var m = major(), v = variant(m), st = statuses(m);
    var inProgram = {};
    v.courses.forEach(function (c) { inProgram[c[0]] = c; });
    var counts = { done: 0, prog: 0, avail: 0, notyet: 0 };
    var doneCredits = 0, progCredits = 0;
    var availList = [], progList = [];

    // columns by step
    var steps = {};
    v.courses.forEach(function (c) { (steps[c[3]] = steps[c[3]] || []).push(c); });
    mapEl.innerHTML = '';
    var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'lines');
    mapEl.appendChild(svg);
    var cardEls = {};

    Object.keys(steps).sort().forEach(function (step) {
      var col = document.createElement('div');
      col.className = 'col';
      var h = document.createElement('h3');
      h.textContent = step === '1' ? 'START' : 'STEP ' + step;
      col.appendChild(h);
      steps[step].forEach(function (c) {
        var s = st[c[0]];
        var avail = isAvailable(c, inProgram, st);
        var cls = s === 'done' ? 'done' : s === 'prog' ? 'prog' : avail ? 'avail' : 'notyet';
        if (c[6] !== 'admission') {
          counts[cls]++;
          if (cls === 'done') doneCredits += c[2] || 0;
          if (cls === 'prog') { progCredits += c[2] || 0; progList.push(c); }
          if (cls === 'avail') availList.push(c);
        }
        var b = document.createElement('button');
        b.className = 'course ' + cls;
        b.title = c[0] + ' — ' + c[1] + (c[2] ? ' (' + c[2] + ' credits)' : '');
        b.innerHTML = '';
        var bold = document.createElement('b');
        bold.textContent = (cls === 'done' ? '✓ ' : cls === 'prog' ? '◐ ' : cls === 'notyet' ? '🔒 ' : '') + c[0];
        var span = document.createElement('span');
        span.textContent = c[1];
        b.appendChild(bold); b.appendChild(span);
        b.addEventListener('click', function () {
          var cur = st[c[0]];
          if (!cur) st[c[0]] = 'prog';
          else if (cur === 'prog') st[c[0]] = 'done';
          else delete st[c[0]];
          save(); render();
        });
        cardEls[c[0]] = b;
        col.appendChild(b);
      });
      mapEl.appendChild(col);
    });

    // electives panel
    var panel = document.createElement('div');
    panel.className = 'col electives';
    var ph = document.createElement('h3');
    ph.textContent = 'ELECTIVES · CHOOSE LATER';
    panel.appendChild(ph);
    v.electives.forEach(function (g) {
      var gh = document.createElement('h4');
      gh.textContent = g.group;
      panel.appendChild(gh);
      if (!g.courses.length) {
        var note = document.createElement('p');
        note.className = 'note';
        note.textContent = g.note || 'Course list not published in the source document.';
        panel.appendChild(note);
        return;
      }
      var grid = document.createElement('div');
      grid.className = 'grid';
      g.courses.forEach(function (c) {
        var b = document.createElement('button');
        var s = st[c[0]];
        b.className = 'course ' + (s === 'done' ? 'done' : s === 'prog' ? 'prog' : 'avail');
        b.title = c[0] + ' — ' + c[1] + (c[2] ? ' (' + c[2] + ' credits)' : '');
        var bold = document.createElement('b'); bold.textContent = c[0];
        var span = document.createElement('span'); span.textContent = c[1];
        b.appendChild(bold); b.appendChild(span);
        b.addEventListener('click', function () {
          var cur = st[c[0]];
          if (!cur) st[c[0]] = 'prog';
          else if (cur === 'prog') st[c[0]] = 'done';
          else delete st[c[0]];
          save(); render();
        });
        grid.appendChild(b);
      });
      panel.appendChild(grid);
      if (g.note) {
        var n = document.createElement('p');
        n.className = 'note'; n.textContent = g.note;
        panel.appendChild(n);
      }
    });
    mapEl.appendChild(panel);

    // connector lines from prerequisites
    requestAnimationFrame(function () {
      var mapRect = mapEl.getBoundingClientRect();
      svg.setAttribute('width', mapEl.scrollWidth);
      svg.setAttribute('height', mapEl.scrollHeight);
      v.courses.forEach(function (c) {
        var to = cardEls[c[0]];
        if (!to) return;
        var tr = to.getBoundingClientRect();
        c[4].forEach(function (group) {
          group.forEach(function (code) {
            var from = cardEls[code];
            if (!from) return;
            var fr = from.getBoundingClientRect();
            var x1 = fr.right - mapRect.left, y1 = fr.top + fr.height / 2 - mapRect.top;
            var x2 = tr.left - mapRect.left, y2 = tr.top + tr.height / 2 - mapRect.top;
            var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', 'M' + x1 + ' ' + y1 + ' C ' + (x1 + 24) + ' ' + y1 + ', ' + (x2 - 24) + ' ' + y2 + ', ' + x2 + ' ' + y2);
            path.setAttribute('fill', 'none');
            path.setAttribute('stroke', '#c9c2e8');
            path.setAttribute('stroke-width', '1.2');
            svg.appendChild(path);
          });
        });
      });
    });

    // header stats + bars (bars show category totals; fill = overall completed share)
    document.getElementById('credit-done').textContent = trim(doneCredits);
    document.getElementById('credit-inprog').textContent = progCredits ? '+' + trim(progCredits) + ' in progress' : '';
    var pctEl = document.getElementById('pct');
    var pctVal = Math.round(doneCredits / m.total * 100);
    pctEl.textContent = pctVal + '%';
    pctEl.style.background = 'conic-gradient(#7c3aed ' + (pctVal * 3.6) + 'deg, #ede9fe 0deg)';
    document.getElementById('n-done').textContent = counts.done;
    document.getElementById('n-prog').textContent = counts.prog;
    document.getElementById('n-avail').textContent = counts.avail;
    document.getElementById('n-notyet').textContent = counts.notyet;
    var bars = document.getElementById('bars');
    bars.innerHTML = '';
    m.bars.forEach(function (bar) {
      var row = document.createElement('div');
      row.className = 'bar-row';
      row.innerHTML = '<span></span><div class="bar-track"><div class="bar-fill"></div></div><span class="bar-num"></span>';
      row.children[0].textContent = bar[0];
      var barDone = bar[2] ? bar[2].reduce(function (sum, code) {
        return sum + (st[code] === 'done' && inProgram[code] ? inProgram[code][2] || 0 : 0);
      }, 0) : null;
      row.querySelector('.bar-fill').style.width = Math.min(100, (barDone == null ? doneCredits / m.total : barDone / bar[1]) * 100) + '%';
      row.children[2].textContent = barDone == null ? trim(bar[1]) + ' cr' : trim(barDone) + '/' + trim(bar[1]);
      bars.appendChild(row);
    });
    document.getElementById('foot-note').textContent =
      'Planning aid from the 2026-27 ' + m.name + ' course table. Confirm your plan with your program advisor before registering.';

    // what to take next
    nextEl.innerHTML = '';
    function list(title, items) {
      var h = document.createElement('h3'); h.textContent = title; nextEl.appendChild(h);
      var ul = document.createElement('ul');
      if (!items.length) { ul.innerHTML = '<li>Nothing here yet.</li>'; }
      items.forEach(function (c) {
        var li = document.createElement('li');
        li.textContent = c[0] + ' — ' + c[1] + (c[2] ? ' (' + c[2] + ' credits)' : '');
        ul.appendChild(li);
      });
      nextEl.appendChild(ul);
    }
    list('Available next term', availList);
    list('In progress', progList);
  }
  function trim(n) { return (Math.round(n * 100) / 100).toString(); }

  // Major dropdown: all eight majors selectable, checkmark on current. No "Soon" labels.
  var majorBtn = document.getElementById('major-btn');
  var majorMenu = document.getElementById('major-menu');
  if (!state.major) state.major = 'industrial';
  function syncMajorBtn() {
    majorBtn.innerHTML = '';
    majorBtn.appendChild(document.createTextNode(major().name + ' '));
    var car = document.createElement('span'); car.textContent = '\u25be'; majorBtn.appendChild(car);
    majorMenu.innerHTML = '';
    window.MAJORS_DATA.forEach(function (m) {
      var b = document.createElement('button');
      b.className = 'major-item' + (m.id === state.major ? ' current' : '');
      b.innerHTML = '<span></span>' + (m.id === state.major ? '<span class="check">\u2713</span>' : '');
      b.children[0].textContent = m.name;
      b.addEventListener('click', function () {
        state.major = m.id; state.variant = 0; save();
        majorMenu.hidden = true; majorBtn.setAttribute('aria-expanded', 'false');
        syncMajorBtn(); syncVariants(); render();
      });
      majorMenu.appendChild(b);
    });
  }
  majorBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    majorMenu.hidden = !majorMenu.hidden;
    majorBtn.setAttribute('aria-expanded', String(!majorMenu.hidden));
  });
  document.addEventListener('click', function (e) {
    if (!majorMenu.hidden && !majorMenu.contains(e.target)) {
      majorMenu.hidden = true; majorBtn.setAttribute('aria-expanded', 'false');
    }
  });
  function syncVariants() {
    var m = major();
    variantSel.innerHTML = '';
    m.variants.forEach(function (v, i) {
      var o = document.createElement('option');
      o.value = i; o.textContent = v.name;
      variantSel.appendChild(o);
    });
    variantWrap.hidden = m.variants.length < 2;
    variantSel.value = state.variant || 0;
  }
  variantSel.addEventListener('change', function () {
    state.variant = Number(variantSel.value);
    save(); render();
  });

  var tabMap = document.getElementById('tab-map');
  var tabNext = document.getElementById('tab-next');
  tabMap.addEventListener('click', function () {
    tabMap.setAttribute('aria-selected', 'true');
    tabNext.setAttribute('aria-selected', 'false');
    document.getElementById('map-scroll').hidden = false;
    nextEl.hidden = true;
  });
  tabNext.addEventListener('click', function () {
    tabNext.setAttribute('aria-selected', 'true');
    tabMap.setAttribute('aria-selected', 'false');
    document.getElementById('map-scroll').hidden = true;
    nextEl.hidden = false;
  });

  // Courses dropdown: grouped by major; click switches to that major and highlights the course.
  var coursesBtn = document.getElementById('courses-btn');
  var coursesDrop = document.getElementById('courses-dropdown');
  function buildCoursesMenu() {
    coursesDrop.innerHTML = '';
    window.MAJORS_DATA.forEach(function (m) {
      var h = document.createElement('h4');
      h.textContent = m.name;
      coursesDrop.appendChild(h);
      var list = document.createElement('div');
      list.className = 'course-links';
      var seen = {};
      m.variants.forEach(function (v) {
        var vv = v.aliasOf != null ? m.variants[v.aliasOf] : v;
        (vv.courses || []).forEach(function (c) {
          if (seen[c[0]]) return;
          seen[c[0]] = true;
          var b = document.createElement('button');
          b.textContent = c[0];
          b.title = c[0] + ' — ' + c[1];
          b.addEventListener('click', function () {
            state.major = m.id;
            state.variant = 0;
            save();
            syncMajorBtn();
            syncVariants();
            render();
            coursesDrop.hidden = true;
            coursesBtn.setAttribute('aria-expanded', 'false');
            var cards = mapEl.querySelectorAll('.course');
            for (var i = 0; i < cards.length; i++) {
              if (cards[i].title.indexOf(c[0] + ' —') === 0) {
                cards[i].classList.add('highlight');
                if (cards[i].scrollIntoView) cards[i].scrollIntoView({ block: 'center', inline: 'center' });
                break;
              }
            }
          });
          list.appendChild(b);
        });
      });
      coursesDrop.appendChild(list);
    });
  }
  coursesBtn.addEventListener('click', function (e) {
    e.stopPropagation();
    coursesDrop.hidden = !coursesDrop.hidden;
    coursesBtn.setAttribute('aria-expanded', String(!coursesDrop.hidden));
  });
  document.addEventListener('click', function (e) {
    if (!coursesDrop.hidden && !coursesDrop.contains(e.target)) {
      coursesDrop.hidden = true;
      coursesBtn.setAttribute('aria-expanded', 'false');
    }
  });
  buildCoursesMenu();

  var zoom = 1;
  function applyZoom() {
    mapEl.style.transform = 'scale(' + zoom + ')';
    mapEl.style.transformOrigin = 'top left';
    document.getElementById('zoom-pct').textContent = Math.round(zoom * 100) + '%';
  }
  document.getElementById('zoom-in').addEventListener('click', function () { zoom = Math.min(1.6, zoom + 0.1); applyZoom(); });
  document.getElementById('zoom-out').addEventListener('click', function () { zoom = Math.max(0.5, zoom - 0.1); applyZoom(); });
  document.getElementById('zoom-reset').addEventListener('click', function () { zoom = 1; applyZoom(); });
  document.getElementById('zoom-fit').addEventListener('click', function () {
    var sc = document.getElementById('map-scroll');
    zoom = Math.max(0.4, Math.min(1, sc.clientWidth / mapEl.scrollWidth));
    applyZoom();
  });
  syncMajorBtn();
  syncVariants();
  render();
})();
