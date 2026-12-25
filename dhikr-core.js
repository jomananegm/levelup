/* Adhkar & Sabhah pure state machine and catalog helpers. Zero DOM, no XP side effects. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    const catalog = require('./dhikr-data.js');
    module.exports = factory(catalog);
  } else {
    root.DHIKR = factory(root.ADHKAR_CATALOG);
  }
})(typeof self !== 'undefined' ? self : this, function (CATALOG) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const DEFAULT_DAILY_TARGET = 1000;
  const SECTIONS = (CATALOG && CATALOG.sections) || [];

  const COUNT_MAP = {
    'مرة واحدة': 1,
    'مرة واحدة للذكر المركب': 1,
    'مرة واحدة لإتمام المائة': 1,
    'ثلاث مرات': 3,
    'أربع مرات': 4,
    'سبع مرات': 7,
    'عشر مرات': 10,
    'مائة مرة': 100,
    'ثلاث مرات بعد الفجر والمغرب، ومرة واحدة بعد الصلوات الأخرى': 3,
  };

  function parseTarget(countAsShown) {
    const s = String(countAsShown || '').trim();
    if (COUNT_MAP[s] != null) return COUNT_MAP[s];
    const m = s.match(/(\d+)/);
    if (m) return Math.max(1, parseInt(m[1], 10));
    if (s.includes('مائة')) return 100;
    if (s.includes('عشر')) return 10;
    if (s.includes('سبع')) return 7;
    if (s.includes('أربع')) return 4;
    if (s.includes('ثلاث')) return 3;
    return 1;
  }

  function getSection(key) {
    return SECTIONS.find((s) => s.key === key) || null;
  }

  function findItemById(id) {
    for (const sec of SECTIONS) {
      const item = sec.items.find((x) => x.id === id);
      if (item) return { section: sec, item };
    }
    return null;
  }

  function getSabhahPresets() {
    const ids = ['PR-04', 'PR-05', 'PR-06', 'AM-28', 'AM-29', 'AM-30', 'AM-21'];
    const out = [];
    for (const id of ids) {
      const hit = findItemById(id);
      if (hit) {
        out.push({
          id: hit.item.id,
          sectionKey: hit.section.key,
          sectionName: hit.section.section_name,
          text_ar: hit.item.text_ar,
          count_as_shown: hit.item.count_as_shown,
          defaultTarget: parseTarget(hit.item.count_as_shown),
          virtue_ar_as_shown: hit.item.virtue_ar_as_shown,
          source_as_shown: hit.item.source_as_shown,
        });
      }
    }
    return out;
  }

  function createEmptyState() {
    const first = getSabhahPresets()[0] || {
      id: 'PR-04',
      text_ar: 'سُبْحَانَ اللَّهِ.',
      defaultTarget: 33,
    };
    return {
      schema: SCHEMA_VERSION,
      prefs: {
        readerTheme: 'dark',
        sound: false,
        vibration: true,
      },
      days: {},
      lastPosition: {
        sectionKey: null,
        index: 0,
        date: null,
        updatedAt: null,
      },
      sabhah: {
        selectedId: first.id,
        text: first.text_ar,
        target: first.defaultTarget || 33,
        dailyTarget: DEFAULT_DAILY_TARGET,
        count: 0,
        totalCompletedCycles: 0,
        dailyTotals: {},
        dailyByItem: {},
        history: [],
        updatedAt: null,
      },
      updatedAt: null,
    };
  }

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function normalizeState(raw) {
    const base = createEmptyState();
    if (!raw || typeof raw !== 'object') return base;
    if (raw.prefs && typeof raw.prefs === 'object') {
      base.prefs.readerTheme = raw.prefs.readerTheme === 'light' ? 'light' : 'dark';
      base.prefs.sound = !!raw.prefs.sound;
      base.prefs.vibration = raw.prefs.vibration !== false;
    }
    if (raw.days && typeof raw.days === 'object') {
      base.days = clone(raw.days);
    }
    if (raw.lastPosition && typeof raw.lastPosition === 'object') {
      base.lastPosition = {
        sectionKey: getSection(raw.lastPosition.sectionKey) ? raw.lastPosition.sectionKey : null,
        index: Math.max(0, Number(raw.lastPosition.index) || 0),
        date: raw.lastPosition.date || null,
        updatedAt: raw.lastPosition.updatedAt || null,
      };
    }
    if (raw.sabhah && typeof raw.sabhah === 'object') {
      const s = raw.sabhah;
      const hit = findItemById(s.selectedId);
      const dailyByItem = {};
      if (s.dailyByItem && typeof s.dailyByItem === 'object') {
        for (const [d, byId] of Object.entries(s.dailyByItem)) {
          if (!byId || typeof byId !== 'object') continue;
          const cleanMap = {};
          for (const [id, val] of Object.entries(byId)) {
            const n = Math.max(0, Math.round(Number(val) || 0));
            if (n > 0) cleanMap[id] = n;
          }
          if (Object.keys(cleanMap).length) dailyByItem[d] = cleanMap;
        }
      }
      base.sabhah = {
        selectedId: hit ? hit.item.id : base.sabhah.selectedId,
        text: hit ? hit.item.text_ar : base.sabhah.text,
        target: Math.max(1, Math.min(10000, Math.round(Number(s.target) || base.sabhah.target))),
        dailyTarget: Math.max(1, Math.min(100000, Math.round(Number(s.dailyTarget) || base.sabhah.dailyTarget))),
        count: Math.max(0, Math.round(Number(s.count) || 0)),
        totalCompletedCycles: Math.max(0, Math.round(Number(s.totalCompletedCycles) || 0)),
        dailyTotals: s.dailyTotals && typeof s.dailyTotals === 'object' ? clone(s.dailyTotals) : {},
        dailyByItem,
        history: Array.isArray(s.history) ? clone(s.history).slice(0, 100) : [],
        updatedAt: s.updatedAt || null,
      };
    }
    base.updatedAt = raw.updatedAt || null;
    return base;
  }

  function getSectionProgress(state, sectionKey, date) {
    const sec = getSection(sectionKey);
    if (!sec) return { index: 0, completedSection: false, items: {}, doneCount: 0, total: 0 };
    const dayMap = (state && state.days && state.days[date]) || {};
    const rec = dayMap[sectionKey] || {};
    const items = rec.items || {};
    const maxIdx = Math.max(0, sec.items.length - 1);
    const index = Math.min(maxIdx, Math.max(0, Number(rec.index) || 0));
    let doneCount = 0;
    for (const item of sec.items) {
      const p = items[item.id];
      const target = parseTarget(item.count_as_shown);
      if (p && (p.done || (Number(p.count) || 0) >= target)) doneCount++;
    }
    return {
      index,
      completedSection: !!rec.completedSection,
      items,
      doneCount,
      total: sec.items.length,
    };
  }

  function getItemProgress(state, sectionKey, item, date) {
    const target = parseTarget(item.count_as_shown);
    const secProg = getSectionProgress(state, sectionKey, date);
    const rec = secProg.items[item.id];
    const count = Math.min(target, Math.max(0, Number(rec && rec.count) || 0));
    const done = !!(rec && rec.done) || count >= target;
    return {
      count,
      target,
      done,
      pct: target > 0 ? Math.min(1, count / target) : 0,
    };
  }

  function ensureDaySection(next, sectionKey, date) {
    if (!next.days[date]) next.days[date] = {};
    if (!next.days[date][sectionKey]) {
      next.days[date][sectionKey] = { index: 0, completedSection: false, items: {} };
    }
    if (!next.days[date][sectionKey].items) next.days[date][sectionKey].items = {};
    return next.days[date][sectionKey];
  }

  function openSection(state, sectionKey, date, nowIso) {
    const sec = getSection(sectionKey);
    if (!sec) return normalizeState(state);
    const next = normalizeState(state);
    const secRec = ensureDaySection(next, sectionKey, date);
    const maxIdx = Math.max(0, sec.items.length - 1);
    secRec.index = Math.min(maxIdx, Math.max(0, Number(secRec.index) || 0));
    next.lastPosition = {
      sectionKey,
      index: secRec.index,
      date,
      updatedAt: nowIso || new Date().toISOString(),
    };
    next.updatedAt = next.lastPosition.updatedAt;
    return next;
  }

  function tapDhikr(state, sectionKey, itemIndex, date, nowIso) {
    const sec = getSection(sectionKey);
    if (!sec || itemIndex < 0 || itemIndex >= sec.items.length) {
      return { state: normalizeState(state), count: 0, target: 1, done: false, justCompleted: false, isLastItem: false };
    }
    const ts = nowIso || new Date().toISOString();
    const item = sec.items[itemIndex];
    const target = parseTarget(item.count_as_shown);
    const next = normalizeState(state);
    const secRec = ensureDaySection(next, sectionKey, date);
    const prev = secRec.items[item.id] || { count: 0, target, done: false };
    const prevCount = Math.max(0, Number(prev.count) || 0);
    const wasDone = !!prev.done || prevCount >= target;
    const count = wasDone ? target : Math.min(target, prevCount + 1);
    const done = count >= target;
    secRec.items[item.id] = { count, target, done, updatedAt: ts };
    secRec.index = itemIndex;
    next.lastPosition = { sectionKey, index: itemIndex, date, updatedAt: ts };
    next.updatedAt = ts;
    return {
      state: next,
      count,
      target,
      done,
      justCompleted: !wasDone && done,
      isLastItem: itemIndex === sec.items.length - 1,
    };
  }

  function advanceAfterCompletion(state, sectionKey, completedIndex, date, nowIso) {
    const sec = getSection(sectionKey);
    if (!sec) return { state: normalizeState(state), completedSection: false, nextIndex: 0 };
    const ts = nowIso || new Date().toISOString();
    const next = normalizeState(state);
    const secRec = ensureDaySection(next, sectionKey, date);
    if (completedIndex + 1 < sec.items.length) {
      const nextIndex = completedIndex + 1;
      secRec.index = nextIndex;
      secRec.completedSection = false;
      next.lastPosition = { sectionKey, index: nextIndex, date, updatedAt: ts };
      next.updatedAt = ts;
      return { state: next, completedSection: false, nextIndex };
    }
    secRec.index = sec.items.length - 1;
    secRec.completedSection = true;
    next.lastPosition = { sectionKey, index: secRec.index, date, updatedAt: ts };
    next.updatedAt = ts;
    return { state: next, completedSection: true, nextIndex: secRec.index };
  }

  function navigateDhikr(state, sectionKey, delta, date, nowIso) {
    const sec = getSection(sectionKey);
    if (!sec) return normalizeState(state);
    const ts = nowIso || new Date().toISOString();
    const next = normalizeState(state);
    const secRec = ensureDaySection(next, sectionKey, date);
    const maxIdx = Math.max(0, sec.items.length - 1);
    const prevIdx = Math.min(maxIdx, Math.max(0, Number(secRec.index) || 0));
    const wasCompletedSection = !!secRec.completedSection;
    if (secRec.completedSection && delta < 0) {
      secRec.completedSection = false;
      secRec.index = maxIdx;
    } else if (!secRec.completedSection && prevIdx === maxIdx && delta > 0) {
      const lastItem = sec.items[maxIdx];
      const lastProg = getItemProgress(next, sectionKey, lastItem, date);
      if (lastProg.done) {
        secRec.completedSection = true;
      }
    } else {
      secRec.completedSection = false;
      secRec.index = Math.min(maxIdx, Math.max(0, prevIdx + delta));
    }
    if (!secRec.completedSection && (secRec.index !== prevIdx || wasCompletedSection)) {
      const destItem = sec.items[secRec.index];
      if (destItem) {
        secRec.items[destItem.id] = {
          count: 0,
          target: parseTarget(destItem.count_as_shown),
          done: false,
          updatedAt: ts,
        };
      }
    }
    next.lastPosition = { sectionKey, index: secRec.index, date, updatedAt: ts };
    next.updatedAt = ts;
    return next;
  }

  function resetSectionProgress(state, sectionKey, date, nowIso) {
    const sec = getSection(sectionKey);
    if (!sec) return normalizeState(state);
    const ts = nowIso || new Date().toISOString();
    const next = normalizeState(state);
    if (!next.days[date]) next.days[date] = {};
    next.days[date][sectionKey] = { index: 0, completedSection: false, items: {} };
    next.lastPosition = { sectionKey, index: 0, date, updatedAt: ts };
    next.updatedAt = ts;
    return next;
  }

  function setPref(state, key, value, nowIso) {
    const next = normalizeState(state);
    if (key === 'readerTheme') next.prefs.readerTheme = value === 'light' ? 'light' : 'dark';
    else if (key === 'sound') next.prefs.sound = !!value;
    else if (key === 'vibration') next.prefs.vibration = !!value;
    next.updatedAt = nowIso || new Date().toISOString();
    return next;
  }

  function setSabhahItem(state, itemId, targetOverride, nowIso) {
    const hit = findItemById(itemId);
    if (!hit) return normalizeState(state);
    const next = normalizeState(state);
    const target = targetOverride != null
      ? Math.max(1, Math.min(10000, Math.round(Number(targetOverride) || 33)))
      : parseTarget(hit.item.count_as_shown);
    next.sabhah.selectedId = hit.item.id;
    next.sabhah.text = hit.item.text_ar;
    next.sabhah.target = target;
    next.sabhah.count = 0;
    next.sabhah.updatedAt = nowIso || new Date().toISOString();
    next.updatedAt = next.sabhah.updatedAt;
    return next;
  }

  function setSabhahTarget(state, target, nowIso) {
    const next = normalizeState(state);
    next.sabhah.target = Math.max(1, Math.min(10000, Math.round(Number(target) || 33)));
    next.sabhah.updatedAt = nowIso || new Date().toISOString();
    next.updatedAt = next.sabhah.updatedAt;
    return next;
  }

  function setSabhahDailyTarget(state, dailyTarget, nowIso) {
    const next = normalizeState(state);
    next.sabhah.dailyTarget = Math.max(1, Math.min(100000, Math.round(Number(dailyTarget) || DEFAULT_DAILY_TARGET)));
    next.sabhah.updatedAt = nowIso || new Date().toISOString();
    next.updatedAt = next.sabhah.updatedAt;
    return next;
  }

  function tapSabhah(state, date, nowIso) {
    const ts = nowIso || new Date().toISOString();
    const next = normalizeState(state);
    const prevCount = next.sabhah.count;
    const nextCount = prevCount + 1;
    next.sabhah.count = nextCount;
    const prevTodayTotal = Math.max(0, Number(next.sabhah.dailyTotals[date]) || 0);
    const nextTodayTotal = prevTodayTotal + 1;
    next.sabhah.dailyTotals[date] = nextTodayTotal;
    const itemId = next.sabhah.selectedId || 'PR-04';
    if (!next.sabhah.dailyByItem[date]) next.sabhah.dailyByItem[date] = {};
    next.sabhah.dailyByItem[date][itemId] = Math.max(0, Number(next.sabhah.dailyByItem[date][itemId]) || 0) + 1;
    const dailyTarget = next.sabhah.dailyTarget;
    const reachedDailyTarget = prevTodayTotal < dailyTarget && nextTodayTotal >= dailyTarget;
    let reachedTarget = false;
    if (nextCount === next.sabhah.target) {
      reachedTarget = true;
      next.sabhah.totalCompletedCycles += 1;
      next.sabhah.history.unshift({
        id: 'sb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        itemId: next.sabhah.selectedId,
        text: next.sabhah.text,
        count: nextCount,
        target: next.sabhah.target,
        completed: true,
        date,
        ts,
      });
      next.sabhah.history = next.sabhah.history.slice(0, 100);
    }
    next.sabhah.updatedAt = ts;
    next.updatedAt = ts;
    return {
      state: next,
      count: nextCount,
      target: next.sabhah.target,
      reachedTarget,
      todayTotal: nextTodayTotal,
      dailyTarget,
      reachedDailyTarget,
    };
  }

  function undoSabhah(state, date, nowIso) {
    const ts = nowIso || new Date().toISOString();
    const next = normalizeState(state);
    if (next.sabhah.count <= 0) return next;
    next.sabhah.count -= 1;
    if (next.sabhah.dailyTotals[date] > 0) {
      next.sabhah.dailyTotals[date] -= 1;
    }
    const itemId = next.sabhah.selectedId || 'PR-04';
    if (next.sabhah.dailyByItem[date] && next.sabhah.dailyByItem[date][itemId] > 0) {
      next.sabhah.dailyByItem[date][itemId] -= 1;
      if (next.sabhah.dailyByItem[date][itemId] <= 0) delete next.sabhah.dailyByItem[date][itemId];
    }
    next.sabhah.updatedAt = ts;
    next.updatedAt = ts;
    return next;
  }

  function resetSabhah(state, date, nowIso, savePartial) {
    const ts = nowIso || new Date().toISOString();
    const next = normalizeState(state);
    const c = next.sabhah.count;
    if (savePartial && c > 0 && c < next.sabhah.target) {
      next.sabhah.history.unshift({
        id: 'sb_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        itemId: next.sabhah.selectedId,
        text: next.sabhah.text,
        count: c,
        target: next.sabhah.target,
        completed: false,
        date,
        ts,
      });
      next.sabhah.history = next.sabhah.history.slice(0, 100);
    }
    next.sabhah.count = 0;
    next.sabhah.updatedAt = ts;
    next.updatedAt = ts;
    return next;
  }

  function resetSabhahItemStats(state, itemId, scope, date, nowIso) {
    const next = normalizeState(state);
    if (!itemId || !['day', 'month', 'year', 'all'].includes(scope) || (scope !== 'all' && !date)) return next;
    const ts = nowIso || new Date().toISOString();
    const ym = String(date || '').slice(0, 7);
    const yr = String(date || '').slice(0, 4);
    const matches = (d) => (scope === 'all' ? true : scope === 'day' ? d === date : scope === 'month' ? d.startsWith(ym) : d.startsWith(yr));
    let touched = false;
    for (const d of Object.keys(next.sabhah.dailyByItem || {})) {
      if (!matches(d)) continue;
      const byId = next.sabhah.dailyByItem[d];
      const removed = Math.max(0, Number(byId && byId[itemId]) || 0);
      if (removed <= 0) continue;
      touched = true;
      delete byId[itemId];
      if (!Object.keys(byId).length) delete next.sabhah.dailyByItem[d];
      const curTotal = Math.max(0, Number(next.sabhah.dailyTotals[d]) || 0);
      const nextTotal = Math.max(0, curTotal - removed);
      if (nextTotal > 0) next.sabhah.dailyTotals[d] = nextTotal;
      else delete next.sabhah.dailyTotals[d];
    }
    if (itemId === next.sabhah.selectedId && next.sabhah.count > 0) {
      next.sabhah.count = 0;
      touched = true;
    }
    if (touched) {
      next.sabhah.updatedAt = ts;
      next.updatedAt = ts;
    }
    return next;
  }

  function sabhahStats(state, date) {
    const s = normalizeState(state).sabhah;
    const ym = String(date || '').slice(0, 7);
    const yr = String(date || '').slice(0, 4);
    let monthTotal = 0;
    let yearTotal = 0;
    let allTimeTotal = 0;
    for (const [d, val] of Object.entries(s.dailyTotals || {})) {
      const n = Math.max(0, Number(val) || 0);
      allTimeTotal += n;
      if (ym && d.startsWith(ym)) monthTotal += n;
      if (yr && d.startsWith(yr)) yearTotal += n;
    }
    const todayTotal = Math.max(0, Number((s.dailyTotals || {})[date]) || 0);
    const dailyTarget = s.dailyTarget || DEFAULT_DAILY_TARGET;
    const dailyRemaining = Math.max(0, dailyTarget - todayTotal);
    const dailyPct = dailyTarget > 0 ? Math.min(100, (todayTotal / dailyTarget) * 100) : 0;
    return {
      todayTotal,
      dailyTarget,
      dailyRemaining,
      dailyPct,
      dailyGoalReached: todayTotal >= dailyTarget,
      monthTotal,
      yearTotal,
      allTimeTotal,
      cycles: s.totalCompletedCycles,
    };
  }

  function sabhahItemStats(state, date) {
    const s = normalizeState(state).sabhah;
    const ym = String(date || '').slice(0, 7);
    const yr = String(date || '').slice(0, 4);
    const acc = {};
    const ensure = (id, textFallback) => {
      if (!acc[id]) {
        const hit = findItemById(id);
        acc[id] = {
          itemId: id,
          text: hit ? hit.item.text_ar : (textFallback || id),
          today: 0,
          month: 0,
          year: 0,
          lifetime: 0,
          isCurrent: id === s.selectedId,
        };
      }
      return acc[id];
    };
    for (const [d, byId] of Object.entries(s.dailyByItem || {})) {
      if (!byId || typeof byId !== 'object') continue;
      for (const [id, rawVal] of Object.entries(byId)) {
        const n = Math.max(0, Number(rawVal) || 0);
        if (!n) continue;
        const row = ensure(id);
        row.lifetime += n;
        if (d === date) row.today += n;
        if (ym && d.startsWith(ym)) row.month += n;
        if (yr && d.startsWith(yr)) row.year += n;
      }
    }
    if (s.selectedId) ensure(s.selectedId, s.text);
    return Object.values(acc).sort((a, b) => {
      if (a.isCurrent !== b.isCurrent) return a.isCurrent ? -1 : 1;
      if (b.lifetime !== a.lifetime) return b.lifetime - a.lifetime;
      return a.itemId.localeCompare(b.itemId);
    });
  }

  function buildDhikrCSVRows(state) {
    const norm = normalizeState(state);
    const rows = [];
    for (const date of Object.keys(norm.days).sort()) {
      for (const secKey of Object.keys(norm.days[date] || {})) {
        const sec = getSection(secKey);
        const rec = norm.days[date][secKey];
        if (!rec || !rec.items) continue;
        for (const [itemId, it] of Object.entries(rec.items)) {
          rows.push(['adhkar', itemId, sec ? sec.section_name : secKey, 'dhikr', date, Number(it.count) || 0, Number(it.target) || 1, 'count']);
        }
      }
    }
    for (const h of norm.sabhah.history || []) {
      rows.push(['sabhah', h.id || h.itemId, h.text, 'dhikr', h.date || '', Number(h.count) || 0, Number(h.target) || 33, 'tasbeeh']);
    }
    return rows;
  }

  function computeFitBounds(opts) {
    const o = opts || {};
    const textLen = Math.max(1, Number(o.textLen) || 1);
    const virtueLen = Math.max(0, Number(o.virtueLen) || 0);
    const lineCount = Math.max(1, Number(o.lineCount) || 1);
    const isQuran = !!o.isQuran;
    const vw = Math.max(320, Number(o.viewportW) || 390);
    const vh = Math.max(480, Number(o.viewportH) || 844);

    const tier = vw >= 1024 ? 'desktop' : vw >= 768 ? 'tablet' : 'mobile';
    const effectiveWeight = textLen + virtueLen * 0.75 + Math.max(0, lineCount - 3) * 26;

    let maxFs;
    let maxLh;
    let minFs;
    let minLh;
    let vGap;
    if (tier === 'desktop') {
      minFs = 14;
      minLh = 1.42;
      if (effectiveWeight <= 90) { maxFs = 42; maxLh = 1.92; vGap = 22; }
      else if (effectiveWeight <= 220) { maxFs = 36; maxLh = 1.85; vGap = 18; }
      else if (effectiveWeight <= 420) { maxFs = 32; maxLh = 1.76; vGap = 14; }
      else { maxFs = 29; maxLh = 1.68; vGap = 12; }
    } else if (tier === 'tablet') {
      minFs = 13;
      minLh = 1.38;
      if (effectiveWeight <= 90) { maxFs = 36; maxLh = 1.9; vGap = 18; }
      else if (effectiveWeight <= 220) { maxFs = 31; maxLh = 1.82; vGap = 15; }
      else if (effectiveWeight <= 420) { maxFs = 27.5; maxLh = 1.72; vGap = 12; }
      else { maxFs = 24.5; maxLh = 1.62; vGap = 10; }
    } else {
      minFs = 11.5;
      minLh = 1.32;
      if (effectiveWeight <= 90) { maxFs = 30; maxLh = 1.88; vGap = 16; }
      else if (effectiveWeight <= 220) { maxFs = 26.5; maxLh = 1.8; vGap = 14; }
      else if (effectiveWeight <= 420) { maxFs = 24; maxLh = 1.7; vGap = 11; }
      else { maxFs = 21.5; maxLh = 1.6; vGap = 8; }
    }

    if (isQuran && effectiveWeight <= 760) {
      maxFs = Math.round(maxFs * 1.08 * 10) / 10;
    }
    if (vh < 680) {
      maxFs = Math.max(minFs + 1, Math.round(maxFs * 0.88 * 10) / 10);
      vGap = Math.max(6, vGap - 3);
    }

    return { tier, maxFs, minFs, maxLh, minLh, vGap };
  }

  return {
    SCHEMA_VERSION,
    DEFAULT_DAILY_TARGET,
    CATALOG,
    SECTIONS,
    parseTarget,
    getSection,
    findItemById,
    getSabhahPresets,
    createEmptyState,
    normalizeState,
    getSectionProgress,
    getItemProgress,
    openSection,
    tapDhikr,
    advanceAfterCompletion,
    navigateDhikr,
    resetSectionProgress,
    setPref,
    setSabhahItem,
    setSabhahTarget,
    setSabhahDailyTarget,
    tapSabhah,
    undoSabhah,
    resetSabhah,
    resetSabhahItemStats,
    sabhahStats,
    sabhahItemStats,
    buildDhikrCSVRows,
    computeFitBounds,
  };
});
