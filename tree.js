/* Progress / prerequisite tree (progress.html).
   Data: data/catalog.js — window.PLAN_CATALOG.graph (nodes + edges + seed),
   built from the PREREQ table in data/build_catalog.py (source of truth).
   Teachers: data/teachers.js — window.PLAN_TEACHERS.
   State: shared browser-local store via planner-store.js (no account needed). */
(function () {
  'use strict';

  var CAT = (typeof window.PLAN_CATALOG !== 'undefined') ? window.PLAN_CATALOG : null;
  var TEACHERS = (typeof window.PLAN_TEACHERS !== 'undefined') ? window.PLAN_TEACHERS : null;
  var store = window.PlannerStore;
  var schedules = {};

  var STATES = {
    completed: { label: 'Completed', cls: 'st-completed' },
    taking: { label: 'In progress / enrolled', cls: 'st-taking' },
    waitlisted: { label: 'Waitlisted', cls: 'st-waitlisted' },
    available: { label: 'Available next — prereqs done', cls: 'st-available' },
    locked: { label: 'Not taken yet — prereqs not done', cls: 'st-locked' }
  };

  var NODE_W = 172, NODE_H = 56, COL_GAP = 44, ROW_GAP = 12, HEADER_H = 30;
  var ZONE_GAP = 84, ZONE_PAD = 14, GROUP_H = 72;
  var colCount = 0;
  var zone = null;  // electives zone box, right of the required-course tree

  var nodes = {};
  var children = {};
  var parents = {};
  var depth = {};
  var pos = {};
  var nodeState = {};
  var selected = null;
  var filter = 'all';
  var searchQuery = '';
  var progress = { completed: [], taking: [], planned: [], waitlisted: [] };
  var didPan = false;
  var view = { k: 1, tx: 0, ty: 0 };
  var contentW = 0, contentH = 0;

  function $(s) { return document.querySelector(s); }
  // Electives live in their own "pick from a list" section, not in the tree.
  function inTree(code) { return !!nodes[code] && !nodes[code].electiveGroup; }
  function treeCodes() { return Object.keys(nodes).filter(inTree); }
  var CARD_SEL = '.tree-node';
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function normName(n) { return String(n || '').toLowerCase().replace(/[^a-z]/g, ''); }
  function teacherRecord(name) {
    if (!TEACHERS || !TEACHERS.teachers) return null;
    var n = normName(name);
    for (var i = 0; i < TEACHERS.teachers.length; i++) {
      if (normName(TEACHERS.teachers[i].name) === n) return TEACHERS.teachers[i];
    }
    return null;
  }
  function rmpFor(name) {
    var rec = teacherRecord(name);
    return (rec && typeof rec.rmp === 'number') ? rec.rmp : null;
  }
  function rmpUrlFor(name) {
    var rec = teacherRecord(name);
    if (rec && rec.rmpUrl) return rec.rmpUrl;
    return 'https://www.ratemyprofessors.com/search/professors?q=' + encodeURIComponent(name + ' Concordia');
  }

  /* ---------- progress state (shared via PlannerStore) ---------- */
  function refreshLocal() {
    progress = store.progress();
    schedules = store.schedules();
    render();
    if (selected && nodes[selected]) renderDetail(selected);
    var notice = $('.storage-notice');
    if (notice) notice.hidden = store.storageAvailable();
  }

  /* Calendar 71.10.4: all 200-level courses required for the program must be
     completed before registering in ANY 400-level course (electives too). */
  function courseLevel(code) {
    var m = /\s(\d)\d\d$/.exec(code);
    return m ? +m[1] : 0;
  }
  function missing200(completed) {
    return treeCodes().filter(function (c) { return courseLevel(c) === 2 && !completed.has(c); });
  }
  function deriveStates() {
    var completed = new Set(progress.completed);
    var left200 = missing200(completed).length;
    Object.keys(nodes).forEach(function (code) {
      var n = nodes[code];
      var explicit = store.statusOf(code, progress, schedules);
      if (explicit) { nodeState[code] = explicit; return; }
      if (n.status === 'not offered') { nodeState[code] = 'locked'; return; }
      if (courseLevel(code) === 4 && left200) { nodeState[code] = 'locked'; return; }
      var prereqs = (n.prereqs || []).filter(function (p) { return nodes[p]; });
      nodeState[code] = prereqs.every(function (p) { return completed.has(p); }) ? 'available' : 'locked';
    });
  }

  /* ---------- layout: columns by depth, barycenter to untangle ---------- */
  function computeDepths() {
    function d(code, seen) {
      if (depth[code] !== undefined) return depth[code];
      if (seen[code]) return 0;
      seen[code] = true;
      var ps = (parents[code] || []).filter(inTree);
      var v = ps.length ? 1 + Math.max.apply(null, ps.map(function (p) { return d(p, seen); })) : 0;
      depth[code] = v;
      return v;
    }
    treeCodes().forEach(function (code) { d(code, {}); });
  }
  function layout() {
    var cols = {};
    treeCodes().forEach(function (code) {
      var c = depth[code];
      (cols[c] = cols[c] || []).push(code);
    });
    var order = {};
    Object.keys(cols).forEach(function (c) { order[c] = cols[c].slice(); });
    function place() {
      Object.keys(order).forEach(function (c) {
        order[c].forEach(function (code, i) {
          pos[code] = { col: +c, row: i, x: (+c) * (NODE_W + COL_GAP), y: HEADER_H + i * (NODE_H + ROW_GAP) };
        });
      });
    }
    function relatedAvg(code, getRelated) {
      var rel = getRelated(code).filter(function (p) { return pos[p]; });
      if (!rel.length) return 0;
      var sum = 0;
      rel.forEach(function (p) { sum += pos[p].row; });
      return sum / rel.length;
    }
    function barycenter(colKeys, getRelated) {
      colKeys.forEach(function (c) {
        order[c].sort(function (a, b) { return relatedAvg(a, getRelated) - relatedAvg(b, getRelated); });
      });
    }
    place();
    var colKeys = Object.keys(order).map(Number).sort(function (a, b) { return a - b; });
    barycenter(colKeys, function (code) { return parents[code] || []; });
    place();
    barycenter(colKeys.slice().reverse(), function (code) { return children[code] || []; });
    place();
    var maxCol = Math.max.apply(null, colKeys);
    var maxRows = 0;
    colKeys.forEach(function (c) { maxRows = Math.max(maxRows, order[c].length); });
    colCount = maxCol + 1;
    contentW = (maxCol + 1) * NODE_W + maxCol * COL_GAP;
    contentH = HEADER_H + maxRows * NODE_H + (maxRows - 1) * ROW_GAP;

    // Electives: apart from the sequence, one column per group, far right.
    var groups = ((CAT.graph && CAT.graph.electives) || {}).groups || [];
    if (groups.length) {
      var zx = contentW + ZONE_GAP;
      var zh = 0;
      groups.forEach(function (g, gi) {
        var gx = zx + ZONE_PAD + gi * (NODE_W + COL_GAP);
        var row = 0;
        g.courses.forEach(function (code) {
          if (!nodes[code]) return;
          pos[code] = { col: -1, row: row, x: gx, y: HEADER_H + GROUP_H + row * (NODE_H + ROW_GAP) };
          row++;
        });
        zh = Math.max(zh, GROUP_H + row * (NODE_H + ROW_GAP) - ROW_GAP);
      });
      var zw = ZONE_PAD * 2 + groups.length * NODE_W + (groups.length - 1) * COL_GAP;
      zone = { x: zx, y: HEADER_H - 8, w: zw, h: zh + ZONE_PAD + 8, groups: groups };
      contentW = zx + zw;
      contentH = Math.max(contentH, zone.y + zone.h);
    }
  }
  function colLabel(c) {
    if (c === 0) return 'Start here · no prerequisites';
    return 'Step ' + (c + 1) + ' · after step ' + c;
  }

  /* ---------- render ---------- */
  function render() {
    deriveStates();
    var svg = $('#tree-edges');
    var host = $('#tree-nodes');
    svg.setAttribute('width', contentW);
    svg.setAttribute('height', contentH);
    svg.setAttribute('viewBox', '0 0 ' + contentW + ' ' + contentH);
    var svgNS = 'http://www.w3.org/2000/svg';
    svg.innerHTML = '';
    Object.keys(children).forEach(function (from) {
      (children[from] || []).forEach(function (to) {
        if (!pos[from] || !pos[to] || !inTree(from) || !inTree(to)) return;
        var x1 = pos[from].x + NODE_W, y1 = pos[from].y + NODE_H / 2;
        var x2 = pos[to].x, y2 = pos[to].y + NODE_H / 2;
        var mx = (x1 + x2) / 2;
        var path = document.createElementNS(svgNS, 'path');
        path.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' C ' + mx + ' ' + y1 + ', ' + mx + ' ' + y2 + ', ' + x2 + ' ' + y2);
        path.setAttribute('class', 'tree-edge');
        path.setAttribute('data-from', from);
        path.setAttribute('data-to', to);
        svg.appendChild(path);
      });
    });
    host.innerHTML = '';
    for (var c = 0; c < colCount; c++) {
      var lab = el('div', 'tree-col-label', colLabel(c));
      lab.style.left = (c * (NODE_W + COL_GAP)) + 'px';
      host.appendChild(lab);
    }
    treeCodes().forEach(function (code) { host.appendChild(nodeButton(code, false)); });
    renderElectiveZone(host);
    renderElectiveSummary();
    applyFilter();
    renderSummary();
  }

  function nodeButton(code, isElective) {
    var n = nodes[code];
    var p = pos[code];
    var st = nodeState[code];
    var d = document.createElement('button');
    d.type = 'button';
    d.className = 'tree-node ' + STATES[st].cls + (isElective ? ' elective-card' : '') +
      (isElective && isPicked(code) ? ' picked' : '') + (selected === code ? ' selected' : '');
    d.style.left = p.x + 'px';
    d.style.top = p.y + 'px';
    d.dataset.code = code;
    d.appendChild(el('span', 'tn-code', code));
    d.appendChild(el('span', 'tn-title', n.title));
    var termsTxt = store.scheduledTermsOf(code, schedules).map(function (t) { return t.label; }).join(', ') || (n.terms || []).slice(0, 2).join(', ');
    var meta;
    if (isElective) {
      var needs = (n.prereqs || []).filter(function (p) { return nodes[p]; });
      var bits = [n.credits + ' cr'];
      if (n.status === 'not offered') bits.push('not offered 26-27');
      else if (needs.length) bits.push('needs ' + needs.join(', '));
      else if (n.gateNote) bits.push('permission');
      meta = bits.join(' · ');
    } else {
      meta = n.credits + ' cr · ' + termsTxt;
    }
    d.appendChild(el('span', 'tn-meta', meta));
    d.title = code + ' — ' + n.title + ' · ' + STATES[st].label;
    d.setAttribute('aria-label', d.title);
    d.addEventListener('click', function () { if (didPan) return; select(code, false); });
    d.addEventListener('mouseenter', function () { highlightChain(code); });
    d.addEventListener('mouseleave', clearHighlight);
    d.addEventListener('focus', function () { highlightChain(code); });
    d.addEventListener('blur', clearHighlight);
    return d;
  }

  /* ---------- electives: separate "pick from a list" zone ---------- */
  function isPicked(code) {
    var st = nodeState[code];
    return st === 'completed' || st === 'taking' || st === 'waitlisted' ||
      store.scheduledTermsOf(code, schedules).length > 0;
  }
  function electiveTally() {
    var E = (CAT.graph && CAT.graph.electives) || { minCredits: 0, groups: [] };
    var credits = 0;
    var groups = E.groups.map(function (g) {
      var picked = g.courses.filter(function (c) { return nodes[c] && isPicked(c); });
      var counted = g.max ? picked.slice(0, g.max) : picked;
      counted.forEach(function (c) { credits += nodes[c].credits || 0; });
      return { g: g, picked: picked };
    });
    return { minCredits: E.minCredits, credits: credits, groups: groups };
  }
  function renderElectiveZone(host) {
    if (!zone) return;
    var T = electiveTally();
    var box = el('div', 'elective-zone');
    box.style.left = zone.x + 'px';
    box.style.top = zone.y + 'px';
    box.style.width = zone.w + 'px';
    box.style.height = zone.h + 'px';
    host.appendChild(box);
    var title = el('div', 'tree-col-label elective-zone-title', 'Electives · choose later · ' + T.credits + ' / ' + T.minCredits + ' cr');
    title.style.left = zone.x + 'px';
    title.style.width = zone.w + 'px';
    host.appendChild(title);
    T.groups.forEach(function (row, gi) {
      var g = row.g, n = row.picked.length;
      var lab = el('div', 'eg-label');
      lab.style.left = (zone.x + ZONE_PAD + gi * (NODE_W + COL_GAP)) + 'px';
      lab.style.top = (HEADER_H + 2) + 'px';
      var head = el('div', 'eg-head');
      head.appendChild(el('strong', '', g.title));
      var badge, cls;
      if (g.max) {
        badge = n + ' / max ' + g.max;
        cls = n > g.max ? 'over' : (n ? 'ok' : '');
      } else {
        badge = Math.min(n, g.min) + ' / ' + g.min;
        cls = n >= g.min ? 'ok' : '';
      }
      head.appendChild(el('span', 'eg-badge ' + cls, badge));
      lab.appendChild(head);
      lab.appendChild(el('span', 'eg-rule', (g.max && n > g.max) ? ('Only ' + g.max + ' counts — you picked ' + n) : g.rule));
      host.appendChild(lab);
      g.courses.forEach(function (code) {
        if (!nodes[code] || !pos[code]) return;
        host.appendChild(nodeButton(code, true));
      });
    });
  }
  function renderElectiveSummary() {
    var T = electiveTally();
    var sum = $('#electives-summary');
    if (!sum) return;
    var left = missing200(new Set(progress.completed));
    sum.textContent = 'Electives (right side of the tree, apart from the sequence): ' + T.credits + ' of ' + T.minCredits +
      ' cr picked — at least 3 INDU electives, at most 1 from the Other list. 3 INDU electives add up to about 9–9.5 cr, so a 4th elective ' +
      '(INDU or Other) is needed for ' + T.minCredits + ' cr. 400-level courses unlock only after every required 200-level course is completed' +
      (left.length ? (' (' + left.length + ' still to finish).') : ' (all done).');
  }

  function renderSummary() {
    var counts = { completed: 0, taking: 0, waitlisted: 0, available: 0, locked: 0 };
    var doneCredits = 0;
    var allCodes = treeCodes();
    allCodes.forEach(function (code) {
      counts[nodeState[code]]++;
      if (nodeState[code] === 'completed') doneCredits += nodes[code].credits || 0;
    });
    var s = $('#progress-summary');
    if (s) {
      var T = electiveTally();
      s.textContent = counts.completed + ' of ' + allCodes.length + ' required courses completed (' + doneCredits + ' cr) · ' +
        counts.taking + ' in progress · ' + counts.waitlisted + ' waitlisted · ' +
        counts.available + ' available next · ' + counts.locked + ' not taken yet · electives: ' +
        T.credits + ' of ' + T.minCredits + ' cr picked.';
    }
    renderCredits();
  }

  /* ---------- credit tracker: 120-credit BEng, updates as courses complete ---------- */
  function fmt(n) { return (Math.round(n * 10) / 10).toString(); }
  function creditTally() {
    var C = (CAT.graph && CAT.graph.credits) || null;
    if (!C) return null;
    function sumBy(codes, states) {
      return codes.reduce(function (s, c) {
        return s + (nodes[c] && states.indexOf(nodeState[c]) !== -1 ? (nodes[c].credits || 0) : 0);
      }, 0);
    }
    var rows = C.blocks.map(function (b) {
      return { title: b.title, need: b.credits,
               done: sumBy(b.courses, ['completed']), now: sumBy(b.courses, ['taking']) };
    });
    // Electives: only completed/in-progress count, and only 1 from a max-1 list.
    var E = (CAT.graph.electives) || { minCredits: 0, groups: [] };
    var eDone = 0, eNow = 0;
    E.groups.forEach(function (g) {
      var done = g.courses.filter(function (c) { return nodes[c] && nodeState[c] === 'completed'; });
      var now = g.courses.filter(function (c) { return nodes[c] && nodeState[c] === 'taking'; });
      if (g.max) { done = done.slice(0, g.max); now = now.slice(0, Math.max(0, g.max - done.length)); }
      done.forEach(function (c) { eDone += nodes[c].credits || 0; });
      now.forEach(function (c) { eNow += nodes[c].credits || 0; });
    });
    rows.push({ title: 'Electives', need: E.minCredits, done: eDone, now: eNow });
    var done = 0, now = 0;
    rows.forEach(function (r) {
      var d = Math.min(r.done, r.need);
      done += d;
      now += Math.min(r.now, r.need - d);
    });
    var adm = C.admission.filter(function (c) { return nodes[c]; });
    return { program: C.program, rows: rows, done: done, now: now, milestones: C.milestones || [],
             admNeed: adm.reduce(function (s, c) { return s + nodes[c].credits; }, 0),
             admDone: sumBy(adm, ['completed']), admList: adm };
  }
  function bar(done, now, need, ticks) {
    var track = el('div', 'cr-track');
    var a = el('div', 'cr-done'); a.style.width = Math.min(100, done / need * 100) + '%';
    var b = el('div', 'cr-now'); b.style.width = Math.max(0, Math.min(100 - done / need * 100, now / need * 100)) + '%';
    track.appendChild(a); track.appendChild(b);
    (ticks || []).forEach(function (m) {
      var t = el('div', 'cr-tick' + (done >= m.credits ? ' reached' : ''));
      t.style.left = (m.credits / need * 100) + '%';
      t.title = m.label;
      track.appendChild(t);
    });
    return track;
  }
  function renderCredits() {
    var host = $('#credit-tracker');
    var T = creditTally();
    if (!host || !T) return;
    host.innerHTML = '';
    var head = el('div', 'cr-head');
    var big = el('div', 'cr-big');
    big.appendChild(el('strong', '', fmt(T.done)));
    big.appendChild(document.createTextNode(' / ' + T.program + ' program credits completed'));
    head.appendChild(big);
    var side = [];
    if (T.now) side.push('+' + fmt(T.now) + ' cr in progress');
    side.push(fmt(Math.max(0, T.program - T.done)) + ' cr to go');
    head.appendChild(el('span', 'muted small', side.join(' · ')));
    host.appendChild(head);
    host.appendChild(bar(T.done, T.now, T.program, T.milestones));
    T.milestones.forEach(function (m) {
      host.appendChild(el('p', 'cr-milestone small' + (T.done >= m.credits ? ' reached' : ''),
        (T.done >= m.credits ? '✓ ' : '▸ ') + m.label + (T.done >= m.credits ? '' : ' — ' + fmt(m.credits - T.done) + ' cr away')));
    });
    var grid = el('div', 'cr-blocks');
    T.rows.forEach(function (r) {
      var cell = el('div', 'cr-block');
      var top = el('div', 'cr-block-top');
      top.appendChild(el('span', '', r.title));
      top.appendChild(el('strong', '', fmt(Math.min(r.done, r.need)) + ' / ' + r.need + ' cr'));
      cell.appendChild(top);
      cell.appendChild(bar(Math.min(r.done, r.need), r.now, r.need));
      if (r.now) cell.appendChild(el('span', 'muted small', '+' + fmt(r.now) + ' in progress'));
      grid.appendChild(cell);
    });
    host.appendChild(grid);
    host.appendChild(el('p', 'muted small cr-adm', 'Admission prerequisites (' + T.admList.join(', ') + '): ' +
      fmt(T.admDone) + ' / ' + fmt(T.admNeed) + ' cr completed — required, but not counted in the ' + T.program + '.'));
  }

  /* ---------- hover / focus: highlight the full prerequisite chain ---------- */
  function chainSets(code) {
    var chain = {}, unlocks = {};
    (function walkUp(c) {
      (parents[c] || []).forEach(function (p) {
        if (!chain[p] && nodes[p]) { chain[p] = true; walkUp(p); }
      });
    })(code);
    (function walkDown(c) {
      (children[c] || []).forEach(function (ch) {
        if (!unlocks[ch] && nodes[ch]) { unlocks[ch] = true; walkDown(ch); }
      });
    })(code);
    return { chain: chain, unlocks: unlocks };
  }
  function highlightChain(code) {
    var sets = chainSets(code);
    document.querySelectorAll(CARD_SEL).forEach(function (n) {
      var c = n.dataset.code;
      n.classList.toggle('hl-chain', !!sets.chain[c]);
      n.classList.toggle('hl-unlock', !!sets.unlocks[c]);
      n.classList.toggle('dim', c !== code && !sets.chain[c] && !sets.unlocks[c]);
    });
    document.querySelectorAll('.tree-edge').forEach(function (e) {
      var f = e.getAttribute('data-from'), t = e.getAttribute('data-to');
      var on = (f === code || sets.chain[f] || sets.unlocks[f]) && (t === code || sets.chain[t] || sets.unlocks[t]);
      e.classList.toggle('dim', !on);
      e.classList.toggle('hl', !!on);
    });
  }
  function clearHighlight() {
    document.querySelectorAll('.dim[data-code], .hl-chain, .hl-unlock').forEach(function (n) {
      n.classList.remove('dim', 'hl-chain', 'hl-unlock');
    });
    document.querySelectorAll('.tree-edge.dim, .tree-edge.hl').forEach(function (e) {
      e.classList.remove('dim', 'hl');
    });
  }

  /* ---------- filter + search ---------- */
  function nodeMatchesSearch(code) {
    if (!searchQuery) return true;
    var n = nodes[code];
    var blob = (code + ' ' + n.title + ' ' + teacherNamesFor(code).join(' ')).toLowerCase();
    return blob.indexOf(searchQuery) !== -1;
  }
  function applyFilter() {
    var firstMatch = null;
    document.querySelectorAll(CARD_SEL).forEach(function (n) {
      var code = n.dataset.code;
      var showState = filter === 'all' || nodeState[code] === filter;
      var showSearch = nodeMatchesSearch(code);
      var show = showState && showSearch;
      n.classList.toggle('filtered-out', !show);
      if (show && searchQuery && !firstMatch) firstMatch = code;
    });
    document.querySelectorAll('.tree-edge').forEach(function (e) {
      var f = e.getAttribute('data-from'), t = e.getAttribute('data-to');
      var showState = filter === 'all' || nodeState[f] === filter || nodeState[t] === filter;
      var showSearch = !searchQuery || nodeMatchesSearch(f) || nodeMatchesSearch(t);
      e.classList.toggle('filtered-out', !(showState && showSearch));
    });
    return firstMatch;
  }

  /* ---------- details ---------- */
  function teacherNamesFor(code) {
    var n = nodes[code];
    if (n && n.teachers && n.teachers.length) return n.teachers.slice();
    var out = [];
    if (TEACHERS && TEACHERS.teachers) {
      TEACHERS.teachers.forEach(function (t) {
        if ((t.courses || []).indexOf(code) !== -1) out.push(t.name);
      });
    }
    return out;
  }
  function chip(code) {
    var b = el('button', 'chip-link ' + STATES[nodeState[code]].cls, code);
    b.type = 'button';
    b.title = code + ' — ' + nodes[code].title + ' (' + STATES[nodeState[code]].label + ')';
    b.addEventListener('click', function () { select(code, true); });
    return b;
  }
  function centerOn(code) {
    var wrap = $('#tree-wrap');
    var p = pos[code];
    if (!wrap || !p || !wrap.clientWidth || !wrap.clientHeight) return;
    view.k = Math.max(view.k, 0.9);
    view.tx = wrap.clientWidth / 2 - (p.x + NODE_W / 2) * view.k;
    view.ty = wrap.clientHeight / 2 - (p.y + NODE_H / 2) * view.k;
    applyView();
  }
  function select(code, shouldCenter) {
    selected = code;
    document.querySelectorAll(CARD_SEL).forEach(function (n) {
      n.classList.toggle('selected', n.dataset.code === code);
    });
    renderDetail(code);
    if (shouldCenter) centerOn(code);
  }
  /* ---------- detail sections: about (calendar), teachers, Reddit ---------- */
  function initials(name) {
    return String(name || '?').split(/\s+/).map(function (w) { return w[0] || ''; }).join('').slice(0, 2).toUpperCase();
  }
  function rmpCls(r) {
    if (typeof r !== 'number') return 'none';
    return r >= 3.5 ? 'good' : (r >= 2.5 ? 'mid' : 'bad');
  }
  function aboutSection(n) {
    var box = el('div', 'td-section');
    box.appendChild(el('h4', '', 'What this course is about'));
    var a = n.about;
    if (!a || !a.description) {
      box.appendChild(el('p', 'muted small', 'No calendar description available.'));
      return box;
    }
    var p = el('p', 'td-about' + (a.description.length > 320 ? ' clamped' : ''), a.description);
    box.appendChild(p);
    if (a.description.length > 320) {
      var more = el('button', 'link-btn td-more', 'Read more');
      more.type = 'button';
      more.addEventListener('click', function () {
        var open = p.classList.toggle('clamped');
        more.textContent = open ? 'Read more' : 'Show less';
      });
      box.appendChild(more);
    }
    if (a.components) box.appendChild(el('p', 'muted small', 'Format: ' + a.components));
    if (a.url) {
      var l = el('a', 'td-src', 'Concordia calendar ↗');
      l.href = a.url; l.target = '_blank'; l.rel = 'noopener';
      box.appendChild(l);
    }
    return box;
  }
  function teacherSection(code, n) {
    var box = el('div', 'td-section');
    var names = teacherNamesFor(code).sort(function (a, b) {
      var ra = rmpFor(a), rb = rmpFor(b);
      return (typeof rb === 'number' ? rb : -1) - (typeof ra === 'number' ? ra : -1) || a.localeCompare(b);
    });
    box.appendChild(el('h4', '', 'Teachers' + (names.length ? ' (' + names.length + ')' : '')));
    if (!names.length) {
      box.appendChild(el('p', 'muted small', 'Not yet known — no teacher is published for this course.'));
      return box;
    }
    if (names.length === 1) box.appendChild(el('p', 'muted small', 'Only one teacher is listed for this course.'));
    var d = n.difficulty || {};
    var list = el('div', 'td-teachers');
    names.forEach(function (tn) {
      var rec = teacherRecord(tn);
      var r = rmpFor(tn);
      var row = el('div', 'td-teacher');
      var face = el('div', 'td-face');
      if (rec && rec.photo) {
        var img = document.createElement('img');
        img.src = rec.photo; img.alt = ''; img.loading = 'lazy';
        img.onerror = function () { img.replaceWith(el('span', 'td-initials', initials(tn))); };
        face.appendChild(img);
      } else {
        face.appendChild(el('span', 'td-initials', initials(tn)));
      }
      row.appendChild(face);
      var info = el('div', 'td-info');
      info.appendChild(el('span', 'td-name', tn));
      var sub = el('span', 'td-sub');
      sub.appendChild(el('span', 'td-rmp ' + rmpCls(r), typeof r === 'number' ? r.toFixed(1) + ' / 5' : 'Unrated'));
      if (rec && rec.rmpNote) sub.appendChild(el('span', 'td-note', rec.rmpNote));
      info.appendChild(sub);
      var tags = el('span', 'td-tags');
      if (d.source === 'reddit' && d.bestTeacher && normName(d.bestTeacher) === normName(tn)) tags.appendChild(el('span', 'td-tag good', 'Reddit: recommended'));
      if (d.source === 'reddit' && d.worstTeacher && normName(d.worstTeacher) === normName(tn)) tags.appendChild(el('span', 'td-tag bad', 'Reddit: students warn'));
      if (tags.childNodes.length) info.appendChild(tags);
      row.appendChild(info);
      var link = el('a', 'td-link', 'RMP ↗');
      link.href = rmpUrlFor(tn); link.target = '_blank'; link.rel = 'noopener';
      link.title = 'Open ' + tn + ' on Rate My Professors';
      row.appendChild(link);
      list.appendChild(row);
    });
    box.appendChild(list);
    return box;
  }
  function opinionSection(n) {
    var d = n.difficulty;
    var box = el('div', 'td-section');
    if (!d) {
      box.appendChild(el('h4', '', 'Difficulty'));
      box.appendChild(el('p', 'muted small', 'Prior / foundation course — no rating.'));
      return box;
    }
    var reddit = d.source === 'reddit';
    box.appendChild(el('h4', '', reddit ? 'What students say (Reddit r/Concordia)' : 'Difficulty'));
    var lvl = el('p', 'td-level');
    lvl.appendChild(el('span', 'td-diff ' + (d.score >= 4 ? 'bad' : d.score <= 2 ? 'good' : 'mid'), d.level + ' · ' + d.score + '/5'));
    lvl.appendChild(document.createTextNode(reddit ? ' from Reddit threads' : ' first-pass estimate (no Reddit data found)'));
    box.appendChild(lvl);
    if (d.why) box.appendChild(el('p', 'muted small', d.why));
    if (reddit && (d.bestTeacher || d.worstTeacher)) {
      var picks = [];
      if (d.bestTeacher) picks.push('recommended: ' + d.bestTeacher);
      if (d.worstTeacher) picks.push('students warn about: ' + d.worstTeacher);
      box.appendChild(el('p', 'muted small', 'Reddit picks — ' + picks.join(' · ')));
    }
    if (reddit && d.sourceUrl) {
      var rl = el('a', 'reddit-link', 'Read the student thread on Reddit →');
      rl.href = d.sourceUrl; rl.target = '_blank'; rl.rel = 'noopener';
      box.appendChild(rl);
    }
    return box;
  }

  function renderDetail(code) {
    var n = nodes[code];
    var host = $('#tree-detail');
    if (!n || !host) return;
    host.innerHTML = '';
    var st = nodeState[code];
    host.appendChild(el('h3', '', code + ' — ' + n.title));
    host.appendChild(el('p', 'muted small', n.credits + ' cr · ' + STATES[st].label));
    if (n.scheduleNote) {
      host.appendChild(el('p', 'detail-schedule-note', n.scheduleNote));
    }
    if (n.electiveGroup) {
      var grp = ((CAT.graph.electives || {}).groups || []).filter(function (g) { return g.id === n.electiveGroup; })[0];
      if (grp) host.appendChild(el('p', 'detail-elective-note', grp.title + ' — ' + grp.rule));
    }
    host.appendChild(store.statusControl(code, progress, schedules, refreshLocal));
    host.appendChild(aboutSection(n));
    host.appendChild(teacherSection(code, n));
    var opinion = opinionSection(n);
    if (opinion) host.appendChild(opinion);

    var terms = store.scheduledTermsOf(code, schedules);
    if (terms.length) {
      var termBox = el('div', 'detail-terms');
      termBox.appendChild(el('span', 'muted small', 'Scheduled in: '));
      terms.forEach(function (t) {
        var a = el('a', 'chip-link', t.label + ' →');
        a.href = 'builder.html?sem=' + encodeURIComponent(t.id);
        termBox.appendChild(a);
      });
      host.appendChild(termBox);
    }

    if (n.status === 'not offered') {
      host.appendChild(el('p', 'muted small', 'Not offered in 2026-27 — confirm before planning.'));
    }

    var prereqCodes = (n.prereqs || []).filter(function (p) { return nodes[p]; });
    if (prereqCodes.length) {
      var doneP = prereqCodes.filter(function (p) { return nodeState[p] === 'completed'; });
      var takingP = prereqCodes.filter(function (p) { return nodeState[p] === 'taking' || nodeState[p] === 'waitlisted'; });
      var plannedP = prereqCodes.filter(function (p) { return nodeState[p] === 'planned'; });
      var missingP = prereqCodes.filter(function (p) {
        return ['completed', 'taking', 'waitlisted', 'planned'].indexOf(nodeState[p]) === -1;
      });
      var bits = [];
      if (doneP.length) bits.push(doneP.length + ' completed');
      if (takingP.length) bits.push(takingP.length + ' in progress');
      if (plannedP.length) bits.push(plannedP.length + ' going to take');
      if (missingP.length) bits.push(missingP.length + ' remaining');
      host.appendChild(el('p', 'muted small', 'Prereq readiness: ' + bits.join(' · ') + '.'));
    }

    host.appendChild(el('p', '', 'Offered: ' + ((n.terms || []).join(', ') || '—')));
    host.appendChild(el('p', '', 'Prereq: ' + (n.prereqText || 'None')));
    if (n.gateNote) host.appendChild(el('p', 'muted small', n.gateNote));
    if (courseLevel(code) === 4) {
      var left = missing200(new Set(progress.completed));
      host.appendChild(el('p', 'muted small', '400-level rule (calendar 71.10.4): every required 200-level course must be completed before you can register. ' +
        (left.length ? ('Still to finish: ' + left.join(', ') + '.') : 'All done ✓')));
    }

    var needsP = el('p', '', 'Needs: ' + (prereqCodes.length ? '' : 'nothing — start here.'));
    host.appendChild(needsP);
    prereqCodes.forEach(function (p) { host.appendChild(chip(p)); });

    var unlocksP = el('p', '', 'Unlocks: ' + (((children[code] || []).length) ? '' : 'nothing yet — a final-level course.'));
    host.appendChild(unlocksP);
    (children[code] || []).forEach(function (c) { host.appendChild(chip(c)); });

    host.appendChild(el('p', 'muted small', 'Updates save locally in your browser and stay in sync with the Schedule Builder.'));
  }

  /* ---------- zoom / pan ---------- */
  function applyView() {
    var vp = $('#tree-viewport');
    vp.style.transform = 'translate(' + view.tx + 'px,' + view.ty + 'px) scale(' + view.k + ')';
    var zl = $('#zoom-label');
    if (zl) zl.textContent = Math.round(view.k * 100) + '%';
  }
  function zoomAt(cx, cy, factor) {
    var wrap = $('#tree-wrap');
    var rect = wrap.getBoundingClientRect();
    var px = cx - rect.left, py = cy - rect.top;
    var k2 = Math.min(2, Math.max(0.35, view.k * factor));
    view.tx = px - (px - view.tx) * (k2 / view.k);
    view.ty = py - (py - view.ty) * (k2 / view.k);
    view.k = k2;
    applyView();
  }
  function zoomCenter(factor) {
    var wrap = $('#tree-wrap');
    var r = wrap.getBoundingClientRect();
    zoomAt(r.left + wrap.clientWidth / 2, r.top + wrap.clientHeight / 2, factor);
  }
  function fitView() {
    var wrap = $('#tree-wrap');
    if (!wrap || !wrap.clientWidth || !wrap.clientHeight) return;
    var k = Math.min(wrap.clientWidth / contentW, wrap.clientHeight / contentH, 1);
    view.k = k;
    view.tx = (wrap.clientWidth - contentW * k) / 2;
    view.ty = (wrap.clientHeight - contentH * k) / 2;
    applyView();
  }
  function resetView() { view = { k: 1, tx: 0, ty: 0 }; applyView(); }

  /* ---------- local data save / clear / export / import / reset ---------- */
  function bindLocalDataControls() {
    var feedback = $('#data-feedback');
    function say(msg) { if (feedback) feedback.textContent = msg; }
    var clrAll = $('#clear-all-courses');
    if (clrAll) clrAll.addEventListener('click', function () {
      if (!window.confirm('Clear all course statuses and saved schedules so you can start fresh from 0?')) return;
      store.clearAll();
      refreshLocal();
      say('All courses cleared — click any course to mark your own progress.');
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
      refreshLocal();
      say('Saved schedules cleared and default progress restored.');
    });
  }

  /* ---------- init ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    if (!CAT || !CAT.graph) {
      var host = $('#tree-nodes');
      if (host) host.innerHTML = '<p class="muted">Course data failed to load. Check that data/catalog.js exists next to progress.html.</p>';
      return;
    }

    CAT.graph.nodes.forEach(function (n) { nodes[n.code] = n; });
    (CAT.graph.edges || []).forEach(function (e) {
      (children[e[0]] = children[e[0]] || []).push(e[1]);
      (parents[e[1]] = parents[e[1]] || []).push(e[0]);
    });
    Object.keys(nodes).forEach(function (code) {
      parents[code] = parents[code] || [];
      children[code] = children[code] || [];
    });
    computeDepths();
    layout();
    refreshLocal();
    window.addEventListener('storage', function (e) { if (store.changed(e.key)) refreshLocal(); });
    window.addEventListener('pageshow', function (e) { if (e.persisted) refreshLocal(); });
    fitView();

    document.querySelectorAll('.filter button').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.dataset.filter;
        document.querySelectorAll('.filter button').forEach(function (x) { x.classList.toggle('active', x === b); });
        applyFilter();
      });
    });
    var tSearch = $('#tree-search');
    if (tSearch) {
      tSearch.addEventListener('input', function () {
        searchQuery = tSearch.value.trim().toLowerCase();
        var match = applyFilter();
        if (match && searchQuery.length >= 3) centerOn(match);
      });
      tSearch.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          var match = applyFilter();
          if (match) select(match, true);
        }
      });
    }

    var zi = $('#zoom-in'), zo = $('#zoom-out'), zf = $('#zoom-fit'), zr = $('#zoom-reset');
    if (zi) zi.addEventListener('click', function () { zoomCenter(1.25); });
    if (zo) zo.addEventListener('click', function () { zoomCenter(1 / 1.25); });
    if (zf) zf.addEventListener('click', fitView);
    if (zr) zr.addEventListener('click', resetView);

    bindLocalDataControls();

    var wrap = $('#tree-wrap');
    var dragging = false, startX = 0, startY = 0, startTx = 0, startTy = 0, moved = 0;
    wrap.addEventListener('pointerdown', function (e) {
      dragging = true; moved = 0;
      startX = e.clientX; startY = e.clientY; startTx = view.tx; startTy = view.ty;
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
      if (moved <= 4) return;
      try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* pointer ended */ }
      view.tx = startTx + dx; view.ty = startTy + dy;
      applyView();
    });
    function endPan() {
      if (!dragging) return;
      dragging = false;
      didPan = moved > 4;
      if (didPan) setTimeout(function () { didPan = false; }, 0);
    }
    wrap.addEventListener('pointerup', endPan);
    wrap.addEventListener('pointercancel', endPan);
    wrap.addEventListener('wheel', function (e) {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, e.deltaY < 0 ? 1.12 : 1 / 1.12);
    }, { passive: false });
  });
})();
