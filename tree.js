/* Progress / prerequisite tree (progress.html).
   Data: data/catalog.js — window.PLAN_CATALOG.graph (nodes + edges + seed),
   built from the PREREQ table in data/build_catalog.py (the source of truth).
   Teachers: data/teachers.js — window.PLAN_TEACHERS.
   State: the same localStorage key as the builder (app.js):
   course-sequence-progress-v1 — {completed, taking, waitlisted}.
   Derived states (never stored): available next (all prereqs completed)
   and not taken yet (prereqs not done). */
(function () {
  'use strict';

  var CAT = (typeof window.PLAN_CATALOG !== 'undefined') ? window.PLAN_CATALOG : null;
  var TEACHERS = (typeof window.PLAN_TEACHERS !== 'undefined') ? window.PLAN_TEACHERS : null;
  var LS_PROGRESS = 'course-sequence-progress-v1';

  /* Colours (his confirmed scheme, Nov 30): green = completed,
     orange = pending (currently taking / in progress), blue = available
     next semester (prereqs done), grey = not taken yet (prereqs not done). */
  var STATES = {
    completed: { label: 'Completed', cls: 'st-completed' },
    taking: { label: 'Pending — currently taking / in progress', cls: 'st-taking' },
    available: { label: 'Available next semester — prereqs done', cls: 'st-available' },
    locked: { label: 'Not taken yet — prereqs not done', cls: 'st-locked' },
  };

  var NODE_W = 168, NODE_H = 54, COL_GAP = 44, ROW_GAP = 12;

  var nodes = {};     // code -> graph node
  var children = {};  // code -> [codes it unlocks]
  var parents = {};   // code -> [prereq codes]
  var depth = {};
  var pos = {};       // code -> {col, row, x, y}
  var nodeState = {}; // code -> 'completed' | 'taking' | 'available' | 'locked'
  var selected = null;
  var filter = 'all';
  var progress = { completed: [], taking: [], waitlisted: [] };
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

  /* ---------- progress state (same key as app.js) ---------- */
  function loadProgress() {
    try {
      var raw = window.localStorage.getItem(LS_PROGRESS);
      if (raw) {
        progress = JSON.parse(raw) || {};
      } else if (CAT && CAT.graph && CAT.graph.seed) {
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
  function progressStatus(code) {
    if (progress.completed.indexOf(code) !== -1) return 'completed';
    if (progress.taking.indexOf(code) !== -1) return 'taking';
    if (progress.waitlisted.indexOf(code) !== -1) return 'waitlisted';
    return null;
  }
  function setProgress(code, status) {
    ['completed', 'taking', 'waitlisted'].forEach(function (k) {
      progress[k] = progress[k].filter(function (c) { return c !== code; });
    });
    if (status) progress[status].push(code);
    saveProgress();
  }

  /* ---------- derived states ---------- */
  function deriveStates() {
    var completed = {};
    progress.completed.forEach(function (c) { completed[c] = true; });
    var inFlight = {};
    progress.taking.concat(progress.waitlisted).forEach(function (c) { inFlight[c] = true; });
    Object.keys(nodes).forEach(function (code) {
      var n = nodes[code];
      if (completed[code]) { nodeState[code] = 'completed'; return; }
      if (inFlight[code]) { nodeState[code] = 'taking'; return; }
      /* Not offered in 2026-27: never "available", whatever its prereqs say. */
      if (n.status === 'not offered') { nodeState[code] = 'locked'; return; }
      var prereqs = (n.prereqs || []).filter(function (p) { return nodes[p]; });
      nodeState[code] = prereqs.every(function (p) { return completed[p]; }) ? 'available' : 'locked';
    });
  }

  /* ---------- layout: columns by depth, barycenter to untangle ---------- */
  function computeDepths() {
    function d(code, seen) {
      if (depth[code] !== undefined) return depth[code];
      if (seen[code]) return 0; /* cycle guard — the graph is a DAG, so this never fires */
      seen[code] = true;
      var ps = (parents[code] || []).filter(function (p) { return nodes[p]; });
      var v = ps.length ? 1 + Math.max.apply(null, ps.map(function (p) { return d(p, seen); })) : 0;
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
          pos[code] = { col: +c, row: i, x: (+c) * (NODE_W + COL_GAP), y: i * (NODE_H + ROW_GAP) };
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
    contentW = (maxCol + 1) * NODE_W + maxCol * COL_GAP;
    contentH = maxRows * NODE_H + (maxRows - 1) * ROW_GAP;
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
    Object.keys(nodes).forEach(function (code) {
      var n = nodes[code];
      var p = pos[code];
      var d = document.createElement('div');
      d.className = 'tree-node ' + STATES[nodeState[code]].cls + (selected === code ? ' selected' : '');
      d.style.left = p.x + 'px';
      d.style.top = p.y + 'px';
      d.dataset.code = code;
      d.appendChild(el('span', 'tn-code', code));
      d.appendChild(el('span', 'tn-title', n.title));
      d.appendChild(el('span', 'tn-meta', n.credits + ' cr · ' + (n.terms || []).join(', ')));
      d.title = code + ' — ' + n.title;
      d.addEventListener('click', function () { if (didPan) return; select(code); });
      d.addEventListener('mouseenter', function () { highlightChain(code); });
      d.addEventListener('mouseleave', clearHighlight);
      host.appendChild(d);
    });
    applyFilter();
    renderSummary();
  }
  function renderSummary() {
    var counts = { completed: 0, taking: 0, available: 0, locked: 0 };
    var doneCredits = 0;
    Object.keys(nodes).forEach(function (code) {
      counts[nodeState[code]]++;
      if (nodeState[code] === 'completed') doneCredits += nodes[code].credits || 0;
    });
    var s = $('#progress-summary');
    if (s) s.textContent = counts.completed + ' of ' + Object.keys(nodes).length + ' courses completed (' + doneCredits + ' cr) · ' +
      counts.taking + ' in progress · ' + counts.available + ' available next · ' +
      counts.locked + ' not taken yet. Click a course to see its details and mark it completed as you go.';
  }

  /* ---------- hover: highlight the full prerequisite chain ---------- */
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

  /* ---------- filter ---------- */
  function applyFilter() {
    document.querySelectorAll('.tree-node').forEach(function (n) {
      var show = filter === 'all' || nodeState[n.dataset.code] === filter;
      n.classList.toggle('filtered-out', !show);
    });
    document.querySelectorAll('.tree-edge').forEach(function (e) {
      var show = filter === 'all' ||
        nodeState[e.getAttribute('data-from')] === filter ||
        nodeState[e.getAttribute('data-to')] === filter;
      e.classList.toggle('filtered-out', !show);
    });
  }

  /* ---------- details ---------- */
  function teacherNamesFor(code) {
    var n = nodes[code];
    if (n.teachers && n.teachers.length) return n.teachers;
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
    b.title = code + ' — ' + nodes[code].title;
    b.addEventListener('click', function () { select(code); });
    return b;
  }
  function select(code) {
    selected = code;
    document.querySelectorAll('.tree-node').forEach(function (n) {
      n.classList.toggle('selected', n.dataset.code === code);
    });
    renderDetail(code);
  }
  function renderDetail(code) {
    var n = nodes[code];
    var host = $('#tree-detail');
    host.innerHTML = '';
    var st = nodeState[code];
    host.appendChild(el('h3', '', code + ' — ' + n.title));
    host.appendChild(el('p', 'muted small', n.credits + ' cr · ' + STATES[st].label));
    if (progressStatus(code) === 'waitlisted') {
      host.appendChild(el('p', 'muted small', 'Waitlisted for Winter 2027 (position 50).'));
    }
    if (n.status === 'not offered') {
      host.appendChild(el('p', 'muted small', 'Not offered in 2026-27 — check before planning.'));
    }
    if (n.difficulty) {
      var d = n.difficulty;
      host.appendChild(el('p', '', 'Difficulty: ' + d.level + ' (' + d.score + '/5)' +
        (d.source === 'reddit' ? ' · Reddit r/Concordia' : ' · first-pass estimate')));
      if (d.why) host.appendChild(el('p', 'muted small', d.why));
    } else {
      host.appendChild(el('p', 'muted small', 'Difficulty: not in the builder data.'));
    }
    host.appendChild(el('p', '', 'Offered: ' + (n.terms || []).join(', ')));
    host.appendChild(el('p', '', 'Prereq: ' + (n.prereqText || 'None')));
    var teachers = teacherNamesFor(code);
    if (teachers.length) {
      var t = el('div', '', '');
      t.appendChild(el('strong', '', 'Teachers: '));
      teachers.forEach(function (tn, i) {
        var r = rmpFor(tn);
        t.appendChild(el('span', '', tn + (typeof r === 'number' ? ' (RMP ' + r.toFixed(1) + ')' : ' (no RMP page)')));
        if (i < teachers.length - 1) t.appendChild(document.createTextNode(' · '));
      });
      host.appendChild(t);
    } else {
      host.appendChild(el('p', 'muted small', 'Teachers: not in the builder data.'));
    }
    host.appendChild(el('p', '', 'Needs: ' + (((n.prereqs || []).length) ? '' : 'nothing — start here.')));
    (n.prereqs || []).forEach(function (p) { host.appendChild(chip(p)); });
    host.appendChild(el('p', '', 'Unlocks: ' + (((children[code] || []).length) ? '' : 'nothing yet — a leaf course.')));
    (children[code] || []).forEach(function (c) { host.appendChild(chip(c)); });
    var btns = el('div', 'detail-actions');
    [['completed', '✓ Mark completed'], ['taking', 'Mark in progress'],
     ['waitlisted', 'Mark waitlisted'], [null, 'Clear status']].forEach(function (pair) {
      var b = el('button', 'btn sm ghost', pair[1]);
      if (progressStatus(code) === pair[0] || (pair[0] === null && !progressStatus(code))) b.classList.add('active-status');
      b.addEventListener('click', function () {
        setProgress(code, pair[0]);
        render();
        renderDetail(code);
      });
      btns.appendChild(b);
    });
    host.appendChild(btns);
    host.appendChild(el('p', 'muted small', 'Marking a course completed removes it from the builder. The same state is shared with the builder page.'));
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
    if (!wrap.clientWidth || !wrap.clientHeight) return;
    var k = Math.min(wrap.clientWidth / contentW, wrap.clientHeight / contentH, 1);
    view.k = k;
    view.tx = (wrap.clientWidth - contentW * k) / 2;
    view.ty = (wrap.clientHeight - contentH * k) / 2;
    applyView();
  }
  function resetView() { view = { k: 1, tx: 0, ty: 0 }; applyView(); }

  /* ---------- init ---------- */
  document.addEventListener('DOMContentLoaded', function () {
    if (!CAT || !CAT.graph) {
      var host = $('#tree-nodes');
      if (host) host.innerHTML = '<p class="muted">Course data failed to load. Check that data/catalog.js exists next to progress.html.</p>';
      return;
    }
    loadProgress();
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
    render();
    fitView();

    document.querySelectorAll('.filter button').forEach(function (b) {
      b.addEventListener('click', function () {
        filter = b.dataset.filter;
        document.querySelectorAll('.filter button').forEach(function (x) { x.classList.toggle('active', x === b); });
        applyFilter();
      });
    });
    var zi = $('#zoom-in'), zo = $('#zoom-out'), zf = $('#zoom-fit'), zr = $('#zoom-reset');
    if (zi) zi.addEventListener('click', function () { zoomCenter(1.25); });
    if (zo) zo.addEventListener('click', function () { zoomCenter(1 / 1.25); });
    if (zf) zf.addEventListener('click', fitView);
    if (zr) zr.addEventListener('click', resetView);

    var wrap = $('#tree-wrap');
    var dragging = false, startX = 0, startY = 0, startTx = 0, startTy = 0, moved = 0;
    wrap.addEventListener('pointerdown', function (e) {
      dragging = true; moved = 0;
      startX = e.clientX; startY = e.clientY; startTx = view.tx; startTy = view.ty;
      try { wrap.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    });
    wrap.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var dx = e.clientX - startX, dy = e.clientY - startY;
      moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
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
