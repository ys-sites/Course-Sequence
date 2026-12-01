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
  var colCount = 0;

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

  function deriveStates() {
    var completed = new Set(progress.completed);
    Object.keys(nodes).forEach(function (code) {
      var n = nodes[code];
      var explicit = store.statusOf(code, progress, schedules);
      if (explicit) { nodeState[code] = explicit; return; }
      if (n.status === 'not offered') { nodeState[code] = 'locked'; return; }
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
      var ps = (parents[code] || []).filter(function (p) { return nodes[p]; });
      var v = ps.length ? 1 + Math.max.apply(null, ps.map(function (p) { return d(p, seen); })) : 0;
      // Permission- / credit-gated courses (INDU 498, MANA 300, ...) have no
      // prereq courses but are not foundation courses: keep them right.
      v = Math.max(v, nodes[code].minDepth || 0);
      depth[code] = v;
      return v;
    }
    Object.keys(nodes).forEach(function (code) { d(code, {}); });
  }
  function layout() {
    var cols = {};
    Object.keys(nodes).forEach(function (code) {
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
        if (!pos[from] || !pos[to]) return;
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
    Object.keys(nodes).forEach(function (code) {
      var n = nodes[code];
      var p = pos[code];
      var st = nodeState[code];
      var d = document.createElement('button');
      d.type = 'button';
      d.className = 'tree-node ' + STATES[st].cls + (selected === code ? ' selected' : '');
      d.style.left = p.x + 'px';
      d.style.top = p.y + 'px';
      d.dataset.code = code;
      d.appendChild(el('span', 'tn-code', code));
      d.appendChild(el('span', 'tn-title', n.title));
      var termsTxt = store.scheduledTermsOf(code, schedules).map(function (t) { return t.label; }).join(', ') || (n.terms || []).slice(0, 2).join(', ');
      d.appendChild(el('span', 'tn-meta', n.credits + ' cr · ' + termsTxt));
      d.title = code + ' — ' + n.title + ' · ' + STATES[st].label;
      d.setAttribute('aria-label', d.title);
      d.addEventListener('click', function () { if (didPan) return; select(code, false); });
      d.addEventListener('mouseenter', function () { highlightChain(code); });
      d.addEventListener('mouseleave', clearHighlight);
      d.addEventListener('focus', function () { highlightChain(code); });
      d.addEventListener('blur', clearHighlight);
      host.appendChild(d);
    });
    applyFilter();
    renderSummary();
  }
  function renderSummary() {
    var counts = { completed: 0, taking: 0, waitlisted: 0, available: 0, locked: 0 };
    var doneCredits = 0;
    var allCodes = Object.keys(nodes);
    allCodes.forEach(function (code) {
      counts[nodeState[code]]++;
      if (nodeState[code] === 'completed') doneCredits += nodes[code].credits || 0;
    });
    var s = $('#progress-summary');
    if (s) {
      s.textContent = counts.completed + ' of ' + allCodes.length + ' courses completed (' + doneCredits + ' cr) · ' +
        counts.taking + ' in progress · ' + counts.waitlisted + ' waitlisted · ' +
        counts.available + ' available next · ' + counts.locked + ' not taken yet.';
    }
    var fill = $('#tree-progress-fill');
    if (fill && allCodes.length) {
      fill.style.width = Math.round((counts.completed / allCodes.length) * 100) + '%';
    }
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
    document.querySelectorAll('.tree-node').forEach(function (n) {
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
    document.querySelectorAll('.tree-node.dim, .tree-node.hl-chain, .tree-node.hl-unlock').forEach(function (n) {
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
    document.querySelectorAll('.tree-node').forEach(function (n) {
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
    document.querySelectorAll('.tree-node').forEach(function (n) {
      n.classList.toggle('selected', n.dataset.code === code);
    });
    renderDetail(code);
    if (shouldCenter) centerOn(code);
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
    host.appendChild(store.statusControl(code, progress, schedules, refreshLocal));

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

    if (n.difficulty) {
      var d = n.difficulty;
      host.appendChild(el('p', '', 'Difficulty: ' + d.level + ' (' + d.score + '/5)' +
        (d.source === 'reddit' ? ' · Reddit r/Concordia' : ' · first-pass estimate')));
      if (d.why) host.appendChild(el('p', 'muted small', d.why));
      if (d.source === 'reddit' && d.sourceUrl) {
        var rl = document.createElement('a');
        rl.href = d.sourceUrl; rl.target = '_blank'; rl.rel = 'noopener';
        rl.className = 'reddit-link';
        rl.textContent = 'Read student thread on Reddit →';
        host.appendChild(rl);
      }
    } else {
      host.appendChild(el('p', 'muted small', 'Difficulty: prior / foundation course.'));
    }

    host.appendChild(el('p', '', 'Offered: ' + (n.terms || []).join(', ')));
    host.appendChild(el('p', '', 'Prereq: ' + (n.prereqText || 'None')));
    if (n.placementNote) host.appendChild(el('p', 'muted small', n.placementNote));

    var teachers = teacherNamesFor(code).sort(function (a, b) {
      var ra = rmpFor(a), rb = rmpFor(b);
      return (typeof rb === 'number' ? rb : -1) - (typeof ra === 'number' ? ra : -1) || a.localeCompare(b);
    });
    if (teachers.length) {
      var t = el('div', 'detail-teachers', '');
      t.appendChild(el('strong', '', 'Teachers: '));
      teachers.forEach(function (tn, i) {
        var r = rmpFor(tn);
        var a = document.createElement('a');
        a.href = rmpUrlFor(tn); a.target = '_blank'; a.rel = 'noopener';
        a.className = 'rmp-inline';
        a.textContent = tn + (typeof r === 'number' ? ' (' + r.toFixed(1) + ')' : ' (unrated)');
        t.appendChild(a);
        if (i < teachers.length - 1) t.appendChild(document.createTextNode(' · '));
      });
      host.appendChild(t);
    } else {
      host.appendChild(el('p', 'muted small', 'Teachers: not listed in the builder data.'));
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
    var sav = $('#save-data');
    if (sav) sav.addEventListener('click', function () {
      var ok = store.saveNow();
      var now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      say(ok ? ('Saved locally in this browser at ' + now + '.') : 'Browser storage is blocked — changes stay active until you leave.');
    });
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
