/* Account-free browser-local persistence for Course Sequence, shared by
   index.html, builder.html, and progress.html.
   Architecture adapted from the Concordia portal's local progress store:
   - Everything stays in this browser only — no accounts, no server requests.
   - Fixed storage keys with internal schema version (v) and backups before
     upgrades or recovery from unreadable records, so deploys never wipe data.
   - Unknown fields are preserved; tabs running an older build never overwrite
     a newer record.
   - Every mutation replays onto the latest stored copy so open tabs merge
     instead of overwriting each other.
   - Guarded reads/writes fall back to in-memory state when storage is blocked. */
(function () {
  'use strict';

  var PROGRESS_KEY = 'course-sequence-progress-v1';
  var PROGRESS_BACKUP = 'course-sequence-progress-backup';
  var PLACEMENTS_KEY = 'course-sequence-placements-v1';
  var PLACEMENTS_BACKUP = 'course-sequence-placements-backup';
  var VERSION = 4;
  var WINTER_2027_ENROLLED = ['ACCO 220', 'ENGR 201', 'ENGR 233', 'ENGR 245'];

  /* Renamed section IDs keep saved schedules intact across catalog updates. */
  var SECTION_ALIASES = {
    'ENGR391-WUTHRICH': 'ENGR391-EC'
  };

  var STATUS_ORDER = ['completed', 'taking', 'waitlisted'];
  var LABELS = {
    completed: 'Completed',
    taking: 'In progress',
    waitlisted: 'Waitlisted'
  };

  var memory = {};
  var sessionOnly = false;
  var newerBuildDetected = false;
  var listeners = [];

  function isObj(x) {
    return !!x && typeof x === 'object' && !Array.isArray(x);
  }

  function uniqStrings(arr) {
    if (!Array.isArray(arr)) return [];
    var seen = {}, out = [];
    for (var i = 0; i < arr.length; i++) {
      var v = arr[i];
      if (typeof v === 'string' && v && !seen[v]) {
        seen[v] = true;
        out.push(v);
      }
    }
    return out;
  }

  function safeGet(key) {
    if (!sessionOnly) {
      try {
        var val = window.localStorage.getItem(key);
        if (val !== null) memory[key] = val;
        return val;
      } catch (e) {
        sessionOnly = true;
      }
    }
    return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
  }

  function safeSet(key, raw) {
    memory[key] = raw;
    if (!sessionOnly) {
      try {
        window.localStorage.setItem(key, raw);
        return true;
      } catch (e) {
        sessionOnly = true;
        return false;
      }
    }
    return false;
  }

  function seedProgress() {
    var seed = (window.PLAN_CATALOG && window.PLAN_CATALOG.graph && window.PLAN_CATALOG.graph.seed) || {};
    return {
      v: VERSION,
      updatedAt: 0,
      completed: uniqStrings(seed.completed),
      taking: uniqStrings(seed.taking),
      waitlisted: uniqStrings(seed.waitlisted)
    };
  }

  function loadProgressRaw() {
    var raw = safeGet(PROGRESS_KEY);
    if (!raw) return seedProgress();
    var parsed;
    try {
      parsed = JSON.parse(raw);
      if (!isObj(parsed)) throw new Error('invalid progress record');
    } catch (e) {
      safeSet(PROGRESS_BACKUP, raw);
      return seedProgress();
    }
    var v = (typeof parsed.v === 'number' && parsed.v >= 1) ? parsed.v : 1;
    if (v > VERSION) {
      newerBuildDetected = true;
    } else if (v < VERSION) {
      safeSet(PROGRESS_BACKUP, raw);
      if (v < 4) {
        /* v3 -> v4: restore Winter 2027 enrolled courses into In progress and drop planned state. */
        var oldTaking = uniqStrings(parsed.taking);
        var oldPlanned = uniqStrings(parsed.planned);
        var toRestore = WINTER_2027_ENROLLED.filter(function (code) {
          return oldPlanned.indexOf(code) !== -1;
        });
        if (toRestore.length) {
          parsed.taking = uniqStrings(oldTaking.concat(toRestore));
        }
        delete parsed.planned;
      }
      parsed.v = VERSION;
    }
    var out = Object.assign({}, parsed);
    out.v = Math.max(v, VERSION);
    STATUS_ORDER.forEach(function (k) {
      out[k] = uniqStrings(out[k]);
    });
    if (typeof out.updatedAt !== 'number') out.updatedAt = 0;
    return out;
  }

  function loadPlacementsRaw() {
    var raw = safeGet(PLACEMENTS_KEY);
    if (!raw) return { v: VERSION };
    var parsed;
    try {
      parsed = JSON.parse(raw);
      if (!isObj(parsed)) throw new Error('invalid placements record');
    } catch (e) {
      safeSet(PLACEMENTS_BACKUP, raw);
      return { v: VERSION };
    }
    var v = (typeof parsed.v === 'number' && parsed.v >= 1) ? parsed.v : 1;
    if (v > VERSION) {
      newerBuildDetected = true;
    } else if (v < VERSION) {
      safeSet(PLACEMENTS_BACKUP, raw);
      parsed.v = VERSION;
    }
    return parsed;
  }

  function notify() {
    listeners.slice().forEach(function (fn) {
      try { fn(); } catch (e) { /* listener error isolated */ }
    });
  }

  function progress() {
    var rec = loadProgressRaw();
    var copy = {};
    STATUS_ORDER.forEach(function (k) { copy[k] = rec[k].slice(); });
    copy.v = rec.v;
    copy.updatedAt = rec.updatedAt;
    return copy;
  }

  function resolveSection(course, sectionId) {
    var aliased = SECTION_ALIASES[sectionId] || sectionId;
    var secs = course.sections || [];
    for (var i = 0; i < secs.length; i++) {
      if (secs[i].id === aliased) return aliased;
    }
    return null;
  }

  var DEFAULT_SCHEDULES = {
    'winter-2027': [
      { course: 'ACCO 220', sectionId: 'ACCO220-W27' },
      { course: 'ENGR 201', sectionId: 'ENGR201-W27' },
      { course: 'ENGR 233', sectionId: 'ENGR233-V' },
      { course: 'ENGR 245', sectionId: 'ENGR245-W27' },
      { course: 'PHYS 205', sectionId: 'PHYS205-EC2' }
    ]
  };

  function schedules() {
    var saved = loadPlacementsRaw();
    var result = {};
    var semesters = (window.PLAN_CATALOG && window.PLAN_CATALOG.semesters) || [];
    semesters.forEach(function (sem) {
      var list = Array.isArray(saved[sem.id]) ? saved[sem.id] : DEFAULT_SCHEDULES[sem.id];
      if (!Array.isArray(list)) return;
      var seenCourse = {};
      var cleaned = [];
      list.forEach(function (p) {
        if (!p || typeof p.course !== 'string' || seenCourse[p.course]) return;
        var course = null;
        for (var i = 0; i < (sem.courses || []).length; i++) {
          if (sem.courses[i].code === p.course) { course = sem.courses[i]; break; }
        }
        if (!course) return;
        var resolvedId = resolveSection(course, p.sectionId);
        if (!resolvedId) return;
        seenCourse[p.course] = true;
        cleaned.push({ course: p.course, sectionId: resolvedId });
      });
      result[sem.id] = cleaned;
    });
    return result;
  }

  function writeProgress(mutator) {
    if (newerBuildDetected) return false;
    var latest = loadProgressRaw();
    mutator(latest);
    latest.v = VERSION;
    latest.updatedAt = Date.now();
    STATUS_ORDER.forEach(function (k) { latest[k] = uniqStrings(latest[k]); });
    safeSet(PROGRESS_KEY, JSON.stringify(latest));
    notify();
    return true;
  }

  function writePlacements(mutator) {
    if (newerBuildDetected) return false;
    var latest = loadPlacementsRaw();
    mutator(latest);
    latest.v = VERSION;
    latest.updatedAt = Date.now();
    safeSet(PLACEMENTS_KEY, JSON.stringify(latest));
    notify();
    return true;
  }

  function setSemester(id, items) {
    return writePlacements(function (saved) {
      saved[id] = Array.isArray(items) ? items.map(function (p) {
        return { course: p.course, sectionId: p.sectionId };
      }) : [];
    });
  }

  function setStatus(code, status) {
    if (!code) return false;
    var ok = writeProgress(function (record) {
      STATUS_ORDER.forEach(function (k) {
        record[k] = record[k].filter(function (c) { return c !== code; });
      });
      if (LABELS[status]) record[status].push(code);
    });
    if (ok && status === 'completed') {
      var saved = schedules();
      var dirty = false;
      Object.keys(saved).forEach(function (id) {
        if (saved[id].some(function (p) { return p.course === code; })) dirty = true;
      });
      if (dirty) {
        writePlacements(function (raw) {
          Object.keys(saved).forEach(function (id) {
            if (Array.isArray(raw[id])) {
              raw[id] = raw[id].filter(function (p) { return p && p.course !== code; });
            }
          });
        });
      }
    }
    return ok;
  }

  function scheduledTermsOf(code, saved) {
    var semesters = (window.PLAN_CATALOG && window.PLAN_CATALOG.semesters) || [];
    var out = [];
    semesters.forEach(function (sem) {
      var items = (saved && saved[sem.id]) || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].course === code) {
          out.push({ id: sem.id, label: sem.label, sectionId: items[i].sectionId });
          break;
        }
      }
    });
    return out;
  }

  function statusInfo(code, record, saved) {
    var explicit = '';
    for (var i = 0; i < STATUS_ORDER.length; i++) {
      var k = STATUS_ORDER[i];
      if (record && Array.isArray(record[k]) && record[k].indexOf(code) !== -1) {
        explicit = k;
        break;
      }
    }
    var terms = code ? scheduledTermsOf(code, saved) : [];
    return { status: explicit, explicit: explicit, inferred: false, terms: terms };
  }

  function statusOf(code, record, saved) {
    return statusInfo(code, record, saved).status;
  }

  function statusControl(code, record, saved, onChange) {
    var info = statusInfo(code, record, saved);
    var wrap = document.createElement('div');
    wrap.className = 'status-control';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Status for ' + code);

    var header = document.createElement('div');
    header.className = 'status-control-head';
    var title = document.createElement('span');
    title.className = 'status-control-label';
    title.textContent = 'Your status:';
    header.appendChild(title);

    var pill = document.createElement('span');
    pill.className = 'status-pill' + (info.status ? ' st-' + info.status : ' st-unmarked');
    if (info.status === 'planned' && info.inferred && info.terms.length) {
      pill.textContent = LABELS.planned + ' (' + info.terms[0].label + ')';
    } else {
      pill.textContent = info.status ? LABELS[info.status] : 'Not marked';
    }
    header.appendChild(pill);
    wrap.appendChild(header);

    var row = document.createElement('div');
    row.className = 'status-pills';
    STATUS_ORDER.forEach(function (k) {
      var b = document.createElement('button');
      b.type = 'button';
      var isExplicit = info.explicit === k;
      var isInferredPlanned = k === 'planned' && info.inferred;
      b.className = 'status-btn st-' + k + ((isExplicit || isInferredPlanned) ? ' active' : '');
      b.setAttribute('aria-pressed', String(isExplicit || isInferredPlanned));
      b.textContent = LABELS[k];
      b.title = isExplicit ? ('Clear "' + LABELS[k] + '" status') : ('Mark ' + code + ' as ' + LABELS[k]);
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        setStatus(code, isExplicit ? '' : k);
        if (typeof onChange === 'function') onChange();
      });
      row.appendChild(b);
    });
    if (info.explicit) {
      var clr = document.createElement('button');
      clr.type = 'button';
      clr.className = 'status-btn status-clear';
      clr.textContent = 'Clear';
      clr.title = 'Clear saved status for ' + code;
      clr.addEventListener('click', function (e) {
        e.stopPropagation();
        setStatus(code, '');
        if (typeof onChange === 'function') onChange();
      });
      row.appendChild(clr);
    }
    wrap.appendChild(row);
    return wrap;
  }

  function exportSnapshot() {
    return JSON.stringify({
      app: 'course-sequence',
      v: VERSION,
      exportedAt: new Date().toISOString(),
      progress: progress(),
      schedules: schedules()
    }, null, 2);
  }

  function importSnapshot(rawText) {
    var data;
    try {
      data = JSON.parse(rawText);
      if (!isObj(data)) return { ok: false, error: 'File is not a valid Course Sequence backup.' };
    } catch (e) {
      return { ok: false, error: 'Could not read JSON backup file.' };
    }
    var prog = isObj(data.progress) ? data.progress : (isObj(data) && Array.isArray(data.completed) ? data : null);
    var sched = isObj(data.schedules) ? data.schedules : null;
    if (!prog && !sched) return { ok: false, error: 'No course progress or schedules found in this file.' };
    if (prog) {
      writeProgress(function (record) {
        STATUS_ORDER.forEach(function (k) {
          record[k] = uniqStrings(prog[k]);
        });
      });
    }
    if (sched) {
      writePlacements(function (saved) {
        var semesters = (window.PLAN_CATALOG && window.PLAN_CATALOG.semesters) || [];
        semesters.forEach(function (sem) {
          if (Array.isArray(sched[sem.id])) {
            saved[sem.id] = sched[sem.id].filter(function (p) {
              return p && typeof p.course === 'string' && typeof p.sectionId === 'string';
            }).map(function (p) {
              return { course: p.course, sectionId: p.sectionId };
            });
          }
        });
      });
    }
    return { ok: true };
  }

  function resetToSeed() {
    var seed = seedProgress();
    writeProgress(function (record) {
      STATUS_ORDER.forEach(function (k) { record[k] = seed[k].slice(); });
    });
    writePlacements(function (saved) {
      var semesters = (window.PLAN_CATALOG && window.PLAN_CATALOG.semesters) || [];
      semesters.forEach(function (sem) { delete saved[sem.id]; });
    });
  }

  function clearAll() {
    writeProgress(function (record) {
      STATUS_ORDER.forEach(function (k) { record[k] = []; });
    });
    writePlacements(function (saved) {
      var semesters = (window.PLAN_CATALOG && window.PLAN_CATALOG.semesters) || [];
      semesters.forEach(function (sem) { saved[sem.id] = []; });
    });
  }

  function saveNow() {
    var okProg = writeProgress(function () {});
    var okSched = writePlacements(function () {});
    return okProg && okSched && !sessionOnly;
  }

  function subscribe(fn) {
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (x) { return x !== fn; });
    };
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', function (e) {
      if (e.key === null || e.key === PROGRESS_KEY || e.key === PLACEMENTS_KEY) notify();
    });
  }

  window.PlannerStore = {
    VERSION: VERSION,
    progress: progress,
    schedules: schedules,
    setSemester: setSemester,
    setStatus: setStatus,
    statusOf: statusOf,
    statusInfo: statusInfo,
    scheduledTermsOf: scheduledTermsOf,
    statusControl: statusControl,
    labels: LABELS,
    statusOrder: STATUS_ORDER,
    exportSnapshot: exportSnapshot,
    importSnapshot: importSnapshot,
    resetToSeed: resetToSeed,
    clearAll: clearAll,
    saveNow: saveNow,
    subscribe: subscribe,
    storageAvailable: function () { return !sessionOnly; },
    newerBuild: function () { return newerBuildDetected; },
    changed: function (key) { return key === null || key === PROGRESS_KEY || key === PLACEMENTS_KEY; }
  };
})();
