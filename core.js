/* LEVEL UP core: pure business logic. No DOM, no network. Tested in Node (tests/core.test.js). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LU = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEFAULT_TZ = 'Africa/Cairo';
  const SCHEMA_VERSION = 1;

  /* ------------------------------------------------------------------ dates */
  const pad = (n) => String(n).padStart(2, '0');
  const fmtCache = {};

  // Local calendar date (YYYY-MM-DD) of an instant in a time zone. DST and midnight safe because Intl does the work.
  function localDate(input, tz) {
    const d = input instanceof Date ? input : new Date(input);
    const zone = tz || DEFAULT_TZ;
    let f = fmtCache[zone];
    if (!f) f = fmtCache[zone] = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
    const parts = f.formatToParts(d);
    const g = (t) => parts.find((x) => x.type === t).value;
    return g('year') + '-' + g('month') + '-' + g('day');
  }
  const parseYMD = (s) => ({ y: +s.slice(0, 4), m: +s.slice(5, 7), d: +s.slice(8, 10) });
  const utcMs = (s) => { const p = parseYMD(s); return Date.UTC(p.y, p.m - 1, p.d); };
  const fromMs = (ms) => new Date(ms).toISOString().slice(0, 10);
  const addDays = (s, n) => fromMs(utcMs(s) + n * 86400000); // UTC arithmetic: no DST drift
  const diffDays = (a, b) => Math.round((utcMs(b) - utcMs(a)) / 86400000);
  const dow = (s) => new Date(utcMs(s)).getUTCDay(); // 0 = Sunday
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const daysInYear = (y) => (isLeap(y) ? 366 : 365);
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m is 1..12
  const yearOf = (s) => +s.slice(0, 4);
  const monthOf = (s) => +s.slice(5, 7);
  const ymd = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
  function yearDays(y) {
    const out = [];
    for (let i = 0, n = daysInYear(y); i < n; i++) out.push(addDays(y + '-01-01', i));
    return out;
  }
  const weekStartOf = (s, wsd) => addDays(s, -((dow(s) - (wsd == null ? 1 : wsd) + 7) % 7));
  const weekDays = (s, wsd) => { const a = weekStartOf(s, wsd); return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(a, i)); };

  // Heatmap grid: columns of 7 rows (row 0 = week start day). Null = outside the year.
  function yearGrid(year, wsd) {
    const w = wsd == null ? 1 : wsd;
    const jan1 = year + '-01-01';
    const offset = (dow(jan1) - w + 7) % 7;
    const total = daysInYear(year);
    const cols = Math.ceil((offset + total) / 7);
    const grid = [];
    for (let c = 0; c < cols; c++) {
      const col = [];
      for (let r = 0; r < 7; r++) {
        const idx = c * 7 + r - offset;
        col.push(idx >= 0 && idx < total ? addDays(jan1, idx) : null);
      }
      grid.push(col);
    }
    const monthStarts = [];
    for (let m = 1; m <= 12; m++) {
      const idx = diffDays(jan1, ymd(year, m, 1));
      monthStarts.push({ month: m, col: Math.floor((idx + offset) / 7) });
    }
    return { cols, grid, monthStarts, offset, total };
  }

  /* --------------------------------------------------------------------- XP */
  const xpToAdvance = (L) => 100 + 25 * (L - 1) + 5 * (L - 1) * (L - 1);
  function levelFromXP(total) {
    let L = 1;
    let rem = Math.max(0, Math.floor(total || 0));
    while (rem >= xpToAdvance(L)) { rem -= xpToAdvance(L); L++; }
    const need = xpToAdvance(L);
    return { level: L, into: rem, need, pct: rem / need, total: Math.max(0, Math.floor(total || 0)), toNext: need - rem };
  }
  function cumulativeXPFor(L) { let s = 0; for (let i = 1; i < L; i++) s += xpToAdvance(i); return s; }
  const LEVEL_TIERS = [
    { level: 1, title: 'Initiate', badge: 'hex', colors: ['#34d399', '#a3e635', '#2dd4bf'], anim: 'breathe' },
    { level: 5, title: 'Apprentice', badge: 'shield', colors: ['#22d3ee', '#34d399', '#38bdf8'], anim: 'orbit' },
    { level: 10, title: 'Adept', badge: 'compass', colors: ['#818cf8', '#22d3ee', '#a78bfa'], anim: 'spin' },
    { level: 15, title: 'Vanguard', badge: 'vanguard', colors: ['#38bdf8', '#6366f1', '#34d399'], anim: 'sheen' },
    { level: 20, title: 'Ranger', badge: 'nebula', colors: ['#a78bfa', '#fb7185', '#22d3ee'], anim: 'orbit' },
    { level: 25, title: 'Champion', badge: 'crimson', colors: ['#fb7185', '#fb923c', '#f43f5e'], anim: 'pulse' },
    { level: 30, title: 'Master', badge: 'solaris', colors: ['#fb923c', '#fbbf24', '#fb7185'], anim: 'corona' },
    { level: 40, title: 'Sage', badge: 'mandala', colors: ['#2dd4bf', '#a78bfa', '#34d399'], anim: 'counter' },
    { level: 50, title: 'Paragon', badge: 'imperial', colors: ['#fbbf24', '#fde047', '#f59e0b'], anim: 'imperial' },
    { level: 60, title: 'Sovereign', badge: 'sovereign', colors: ['#22d3ee', '#a78bfa', '#fbbf24'], anim: 'aurora' },
    { level: 75, title: 'Mythic', badge: 'nova', colors: ['#f472b6', '#fbbf24', '#22d3ee'], anim: 'gyro' },
    { level: 100, title: 'Transcendent', badge: 'apex', colors: ['#34d399', '#22d3ee', '#f472b6', '#fbbf24'], anim: 'apex' },
  ];
  const TITLES = LEVEL_TIERS.map((x) => [x.level, x.title]);
  function tierOfLevel(level) {
    const lv = Math.max(1, Number(level) || 1);
    let cur = LEVEL_TIERS[0];
    for (const item of LEVEL_TIERS) if (lv >= item.level) cur = item;
    return cur;
  }
  function titleKey(level) { return tierOfLevel(level).title; }

  /* ------------------------------------------------------------- categories */
  const CATEGORIES = {
    fitness: { color: '#a3e635', icon: 'dumbbell' },
    knowledge: { color: '#818cf8', icon: 'book' },
    discipline: { color: '#34d399', icon: 'flame' },
    productivity: { color: '#22d3ee', icon: 'target' },
    growth: { color: '#fb923c', icon: 'leaf' },
    faith: { color: '#fbbf24', icon: 'moon' },
  };
  const PALETTE = ['#34d399', '#a3e635', '#818cf8', '#a78bfa', '#22d3ee', '#fb7185', '#fb923c', '#fbbf24'];

  /* ----------------------------------------------------------------- habits */
  const weeklyTargetOf = (h) => (h.frequency === 'daily' ? 7 : h.frequency === 'weekdays' ? (h.weekdays || []).length || 1 : h.frequency === 'monthly' ? (h.monthDays || []).length || 1 : h.weeklyTarget || 1);
  function normalizeMonthDays(list) {
    if (!Array.isArray(list)) return [];
    return [...new Set(list.map((n) => Number(n)).filter((n) => Number.isInteger(n) && n >= 1 && n <= 31))].sort((a, b) => a - b);
  }
  function isScheduled(h, date) {
    if (h.frequency === 'weekdays') return (h.weekdays || []).includes(dow(date));
    if (h.frequency === 'monthly') {
      const days = h.monthDays || [];
      if (!days.length) return false;
      const y = yearOf(date), m = monthOf(date), d = +date.slice(8, 10);
      const dim = daysInMonth(y, m);
      return days.some((x) => x === d || (x > dim && d === dim));
    }
    return true;
  }
  const dayValue = (e) => (e ? Number(e.v) || 0 : 0);
  // The target a day is judged against: the snapshot stored with the log, so editing a habit never rewrites history.
  function targetOf(h, e) {
    if (h.tracking === 'completion') return 1;
    const t = e && e.t != null ? e.t : h.target;
    return t > 0 ? t : 0;
  }
  function isDone(h, e) {
    const v = dayValue(e);
    if (v <= 0) return false;
    if (h.tracking === 'completion') return true;
    const t = targetOf(h, e);
    return t > 0 ? v >= t : true;
  }
  function intensity(h, e) {
    const v = dayValue(e);
    if (v <= 0) return 0;
    const t = h.tracking === 'completion' ? 1 : targetOf(h, e) || v;
    const r = v / t;
    return r < 0.5 ? 1 : r < 1 ? 2 : r < 1.5 ? 3 : 4;
  }
  function trackedFrom(h, days) {
    let s = h.startDate || null;
    let first = null;
    for (const k in days || {}) if (dayValue(days[k]) > 0 && (!first || k < first)) first = k;
    if (first && (!s || first < s)) s = first;
    return s;
  }
  const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
  function normalizeFrozenRanges(list) {
    if (!Array.isArray(list) || !list.length) return [];
    const valid = [];
    for (const r of list) {
      if (!r || typeof r !== 'object') continue;
      const from = String(r.from || '');
      const to = String(r.to || '');
      if (YMD_RE.test(from) && YMD_RE.test(to) && from <= to) valid.push({ from, to });
    }
    if (!valid.length) return [];
    valid.sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0));
    const merged = [valid[0]];
    for (let i = 1; i < valid.length; i++) {
      const prev = merged[merged.length - 1];
      const cur = valid[i];
      if (cur.from <= addDays(prev.to, 1)) {
        if (cur.to > prev.to) prev.to = cur.to;
      } else {
        merged.push(cur);
      }
    }
    return merged.slice(0, 100);
  }
  function isFrozenOn(h, date) {
    if (!h || !date) return false;
    if (h.frozen && h.frozenFrom && date >= h.frozenFrom) return true;
    const ranges = h.frozenRanges;
    if (Array.isArray(ranges) && ranges.length) {
      for (const r of ranges) {
        if (r && r.from && r.to && date >= r.from && date <= r.to) return true;
      }
    }
    return false;
  }
  function isWeekAllFrozen(h, ws) {
    for (let i = 0; i < 7; i++) if (!isFrozenOn(h, addDays(ws, i))) return false;
    return true;
  }
  function freezeHabit(h, today) {
    if (!h || h.frozen) return h;
    return Object.assign({}, h, {
      frozen: true,
      frozenFrom: today,
      frozenRanges: normalizeFrozenRanges(h.frozenRanges),
    });
  }
  function unfreezeHabit(h, today) {
    if (!h || !h.frozen) return h;
    const ranges = normalizeFrozenRanges(h.frozenRanges);
    if (h.frozenFrom && YMD_RE.test(h.frozenFrom) && today > h.frozenFrom) {
      ranges.push({ from: h.frozenFrom, to: addDays(today, -1) });
    }
    return Object.assign({}, h, {
      frozen: false,
      frozenFrom: null,
      frozenRanges: normalizeFrozenRanges(ranges),
    });
  }
  function expectedInRange(h, a, b) {
    if (b < a) return 0;
    const n = diffDays(a, b) + 1;
    if (h.frequency === 'daily') {
      if (!h.frozen && !(Array.isArray(h.frozenRanges) && h.frozenRanges.length)) return n;
      let c = 0;
      for (let i = 0; i < n; i++) if (!isFrozenOn(h, addDays(a, i))) c++;
      return c;
    }
    if (h.frequency === 'weekdays' || h.frequency === 'monthly') {
      let c = 0;
      for (let i = 0; i < n; i++) {
        const d = addDays(a, i);
        if (isScheduled(h, d) && !isFrozenOn(h, d)) c++;
      }
      return c;
    }
    if (!h.frozen && !(Array.isArray(h.frozenRanges) && h.frozenRanges.length)) {
      return (weeklyTargetOf(h) * n) / 7;
    }
    let open = 0;
    for (let i = 0; i < n; i++) if (!isFrozenOn(h, addDays(a, i))) open++;
    return (weeklyTargetOf(h) * open) / 7;
  }
  function weekDoneCount(h, days, weekStart) {
    let c = 0;
    for (let i = 0; i < 7; i++) if (isDone(h, days[addDays(weekStart, i)])) c++;
    return c;
  }
  function weekScheduledCount(h, weekStart) {
    let c = 0;
    for (let i = 0; i < 7; i++) if (isScheduled(h, addDays(weekStart, i))) c++;
    return c;
  }
  function monthScheduledCount(h, y, m) {
    const dim = daysInMonth(y, m);
    let c = 0;
    for (let d = 1; d <= dim; d++) if (isScheduled(h, ymd(y, m, d))) c++;
    return c;
  }
  function monthDoneCount(h, days, y, m) {
    const dim = daysInMonth(y, m);
    let c = 0;
    for (let d = 1; d <= dim; d++) if (isDone(h, (days || {})[ymd(y, m, d)])) c++;
    return c;
  }
  const weekHit = (h, days, ws) => weekDoneCount(h, days, ws) >= weeklyTargetOf(h);

  // Streaks. Weekly-target habits count weeks in a row that met the target; everything else counts scheduled days in a row.
  function streaks(h, days, today, wsd, rangeFrom, rangeTo) {
    const start = trackedFrom(h, days);
    if (!start) return { longest: 0, current: 0, unit: h.frequency === 'weekly' ? 'weeks' : 'days' };
    let from = rangeFrom && rangeFrom > start ? rangeFrom : start;
    let to = rangeTo && rangeTo < today ? rangeTo : today;
    if (h.archivedDate && h.archivedDate < to) to = h.archivedDate;
    if (to < from) return { longest: 0, current: 0, unit: h.frequency === 'weekly' ? 'weeks' : 'days' };
    let cur = 0, best = 0;
    if (h.frequency === 'weekly') {
      let ws = weekStartOf(from, wsd);
      const thisWeek = weekStartOf(today, wsd);
      for (; ws <= to; ws = addDays(ws, 7)) {
        if (weekHit(h, days, ws)) { cur++; if (cur > best) best = cur; }
        else if (ws === thisWeek || isWeekAllFrozen(h, ws)) { /* week still in progress or frozen: neither breaks nor extends */ }
        else cur = 0;
      }
      return { longest: best, current: cur, unit: 'weeks' };
    }
    for (let d = from; d <= to; d = addDays(d, 1)) {
      if (!isScheduled(h, d)) continue;
      if (isDone(h, days[d])) { cur++; if (cur > best) best = cur; }
      else if (isFrozenOn(h, d)) { /* frozen day protects streak without incrementing or granting XP */ }
      else if (d === today) { /* today still open */ }
      else cur = 0;
    }
    return { longest: best, current: cur, unit: 'days' };
  }

  // Statistics for a range (default: whole history). Zero activity is only reported for tracked days; untracked days are "missing".
  function habitStats(h, days, o) {
    const { today, wsd } = o;
    const rFrom = o.from || '0000-01-01';
    const rTo = o.to || '9999-12-31';
    days = days || {};
    const start = trackedFrom(h, days);
    const from = start && start > rFrom ? start : start ? rFrom : null;
    let to = rTo < today ? rTo : today;
    if (h.archivedDate && h.archivedDate < to) to = h.archivedDate;
    const empty = { tracked: false, from: null, to: null, trackedDays: 0, activeDays: 0, completedDays: 0, sessions: 0, totalAmount: 0, consistency: null, longest: 0, current: 0, streakUnit: 'days', weeksTracked: 0, weeksHit: 0, monthly: [], bestMonth: null, worstMonth: null };
    if (!start || from > to) return empty;
    let active = 0, completed = 0, sessions = 0, amount = 0;
    const monthly = [];
    for (let m = 0; m < 12; m++) monthly.push({ month: m + 1, trackedDays: 0, activeDays: 0, completedDays: 0, sessions: 0, amount: 0, expected: 0, consistency: null });
    const sameYear = yearOf(from) === yearOf(to);
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const e = days[d];
      const v = dayValue(e);
      const mo = monthly[monthOf(d) - 1];
      mo.trackedDays++;
      if (v > 0) { active++; mo.activeDays++; amount += v; mo.amount += v; const s = h.tracking === 'completion' ? v : 1; sessions += s; mo.sessions += s; }
      if (isDone(h, e)) { completed++; mo.completedDays++; }
    }
    for (const mo of monthly) {
      if (!mo.trackedDays) continue;
      const y = yearOf(to);
      const a = ymd(y, mo.month, 1) < from ? from : ymd(y, mo.month, 1);
      const bRaw = ymd(y, mo.month, daysInMonth(y, mo.month));
      const b = bRaw > to ? to : bRaw;
      mo.expected = expectedInRange(h, a, b);
      mo.consistency = mo.expected > 0 ? Math.min(1, mo.completedDays / mo.expected) : null;
    }
    const expected = expectedInRange(h, from, to);
    const st = streaks(h, days, today, wsd, from, to);
    const allTime = streaks(h, days, today, wsd);
    // weekly consistency: only weeks fully inside the tracked range (current week counts only once it is already hit)
    let weeksTracked = 0, weeksHit = 0;
    for (let ws = weekStartOf(from, wsd); ws <= to; ws = addDays(ws, 7)) {
      const we = addDays(ws, 6);
      if (ws < from) continue;
      const hit = weekHit(h, days, ws);
      if (we > to) { if (hit) { weeksTracked++; weeksHit++; } continue; }
      weeksTracked++; if (hit) weeksHit++;
    }
    let bestMonth = null, worstMonth = null;
    if (sameYear || yearOf(from) !== yearOf(to)) {
      const q = monthly.filter((m) => m.trackedDays >= 7 || (m.trackedDays > 0 && m.trackedDays === daysInMonth(yearOf(to), m.month)));
      if (q.length >= 2) {
        const bySess = [...q].sort((a, b) => b.sessions - a.sessions || (b.consistency || 0) - (a.consistency || 0));
        const byRate = [...q].sort((a, b) => (a.consistency || 0) - (b.consistency || 0) || a.sessions - b.sessions);
        if (bySess[0].sessions > 0) bestMonth = bySess[0].month;
        if (byRate[0].month !== bestMonth) worstMonth = byRate[0].month;
      } else if (q.length === 1 && q[0].sessions > 0) bestMonth = q[0].month;
    }
    return { tracked: true, from, to, trackedDays: diffDays(from, to) + 1, activeDays: active, completedDays: completed, sessions, totalAmount: amount, consistency: expected > 0 ? Math.min(1, completed / expected) : null, longest: st.longest, current: allTime.current, longestAllTime: allTime.longest, streakUnit: st.unit, weeksTracked, weeksHit, monthly, bestMonth, worstMonth };
  }
  function yearStats(h, days, year, ctx) {
    return habitStats(h, days, { from: year + '-01-01', to: year + '-12-31', today: ctx.today, wsd: ctx.wsd });
  }
  // Year-over-year. A year with no tracking is "missing" (null), never zero.
  function compareYears(h, days, yA, yB, ctx) {
    const a = yearStats(h, days, yA, ctx), b = yearStats(h, days, yB, ctx);
    const out = { a, b, yA, yB, comparable: a.tracked && b.tracked };
    if (out.comparable) {
      const pct = (x, y) => (y > 0 ? (x - y) / y : null);
      out.delta = { sessions: a.sessions - b.sessions, sessionsPct: pct(a.sessions, b.sessions), activeDays: a.activeDays - b.activeDays, activeDaysPct: pct(a.activeDays, b.activeDays), consistency: a.consistency != null && b.consistency != null ? a.consistency - b.consistency : null };
    }
    return out;
  }
  // Overall heat: share of habits done that day (among habits tracked that day).
  function overallDay(habits, logs, date) {
    let done = 0, sched = 0;
    for (const h of habits) {
      const days = logs[h.id] || {};
      const start = trackedFrom(h, days);
      const isDn = isDone(h, days[date]);
      if (isDn) done++;
      if (start && date >= start && (!h.archivedDate || date <= h.archivedDate) && !isFrozenOn(h, date) && isScheduled(h, date)) sched++;
    }
    const denom = Math.max(sched, done);
    const ratio = denom ? done / denom : 0;
    const level = done === 0 ? 0 : ratio < 0.34 ? 1 : ratio < 0.67 ? 2 : ratio < 1 ? 3 : 4;
    return { done, sched: denom, level };
  }

  /* ------------------------------------------------------------- XP ledger */
  // Idempotent planning. Award keys are `${base}:a${n}`, reversals `${base}:r${n}`. Re-running never duplicates.
  function planAward(baseKey, want, amount, get) {
    let g = -1;
    while (get(baseKey + '_a' + (g + 1))) g++;
    const active = g >= 0 && !get(baseKey + '_r' + g);
    if (want && !active) return { kind: 'award', key: baseKey + '_a' + (g + 1), amount };
    if (!want && active) return { kind: 'reversal', key: baseKey + '_r' + g, amount: -get(baseKey + '_a' + g).amount };
    return null;
  }
  function entryFrom(plan, meta) {
    return { key: plan.key, source: meta.source, sourceId: meta.sourceId, habitId: meta.habitId || null, projectId: meta.projectId || null, activityDate: meta.activityDate, amount: plan.amount, type: meta.source === 'weekly_bonus' ? (plan.kind === 'award' ? 'bonus' : 'bonus_reversal') : plan.kind, category: meta.category || null, ts: meta.now.toISOString(), txDate: localDate(meta.now, meta.tz), note: meta.note || '' };
  }
  const logBase = (hid, date) => 'hl_' + hid + '_' + date;
  const weekBase = (hid, ws) => 'wk_' + hid + '_' + ws;

  // All ledger entries that should exist for one habit on one date (daily award + weekly bonus for that week).
  function planForHabitDate(h, days, date, get, ctx) {
    const out = [];
    const base = { habitId: h.id, category: h.category, now: ctx.now, tz: ctx.tz };
    const p = planAward(logBase(h.id, date), isDone(h, days[date]) && h.xp > 0, h.xp || 0, get);
    if (p) out.push(entryFrom(p, { ...base, source: 'habit_log', sourceId: h.id + '_' + date, activityDate: date }));
    if (h.frequency === 'weekly' && h.weeklyBonus > 0) {
      const ws = weekStartOf(date, ctx.wsd);
      const wp = planAward(weekBase(h.id, ws), weekHit(h, days, ws), h.weeklyBonus, get);
      if (wp) out.push(entryFrom(wp, { ...base, source: 'weekly_bonus', sourceId: h.id + '_' + ws, activityDate: ws, note: 'weekly target' }));
    }
    return out;
  }
  // Repairs interrupted writes: compares logs with the ledger (both directions) and returns the missing entries.
  function reconcile(habits, logs, get, ctx, ledgerEntries, projects, achievements) {
    const out = [];
    const seen = new Set();
    const local = (k) => out.find((x) => x.key === k) || get(k);
    for (const h of habits) {
      const days = logs[h.id] || {};
      const dates = new Set(Object.keys(days));
      for (const e of ledgerEntries || []) if (e.habitId === h.id && e.activityDate) dates.add(e.activityDate);
      for (const d of dates) {
        for (const e of planForHabitDate(h, days, d, local, ctx)) if (!seen.has(e.key)) { seen.add(e.key); out.push(e); }
      }
    }
    for (const pr of projects || []) {
      for (const e of planForProject(pr, local, ctx)) if (!seen.has(e.key)) { seen.add(e.key); out.push(e); }
    }
    if (achievements) {
      for (const e of planForAchievements(achievements, local, ctx)) if (!seen.has(e.key)) { seen.add(e.key); out.push(e); }
    }
    return out;
  }
  function ledgerSummary(entries, today) {
    let total = 0, todayXP = 0;
    const byCategory = {};
    for (const e of entries) {
      total += e.amount;
      if (e.txDate === today) todayXP += e.amount;
      if (e.category) byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
    }
    return { total, today: todayXP, byCategory };
  }

  /* ------------------------------------------------------------ validation */
  function validateHabit(h) {
    const errs = [];
    if (!h.name || !String(h.name).trim()) errs.push('name');
    if (!['completion', 'duration', 'quantity'].includes(h.tracking)) errs.push('tracking');
    if (h.tracking !== 'completion' && !(h.target > 0)) errs.push('target');
    if (!['daily', 'weekdays', 'weekly', 'monthly'].includes(h.frequency)) errs.push('frequency');
    if (h.frequency === 'weekdays' && !(h.weekdays || []).length) errs.push('weekdays');
    if (h.frequency === 'monthly' && !normalizeMonthDays(h.monthDays).length) errs.push('monthDays');
    if (h.frequency === 'weekly' && !(h.weeklyTarget >= 1 && h.weeklyTarget <= 7)) errs.push('weeklyTarget');
    if (!(h.xp >= 0 && h.xp <= 1000)) errs.push('xp');
    if (h.weeklyBonus != null && !(h.weeklyBonus >= 0 && h.weeklyBonus <= 5000)) errs.push('weeklyBonus');
    return errs;
  }
  const BASE_XP = { fitness: 25, knowledge: 15, productivity: 15, discipline: 10, growth: 10, faith: 10 };
  function autoXP(p) {
    const cat = CATEGORIES[p && p.category] ? p.category : 'discipline';
    const tracking = (p && p.tracking) || 'completion';
    const frequency = (p && p.frequency) || 'daily';
    let xp = BASE_XP[cat] || 10;
    if (tracking === 'duration') {
      const mins = Math.max(0, Number(p && p.target) || 0);
      xp += Math.min(25, Math.floor(mins / 30) * 5);
    } else if (tracking === 'quantity') {
      if ((Number(p && p.target) || 0) > 0) xp += 5;
    }
    const wt = frequency === 'weekly' ? Math.min(7, Math.max(1, Math.round(Number(p && p.weeklyTarget) || 1))) : 0;
    const weeklyBonus = frequency === 'weekly' ? 20 + wt * 10 : 0;
    return { xp, weeklyBonus };
  }
  function newId(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function normalizeHabitTime(raw) {
    const s = String(raw == null ? '' : raw).trim();
    if (!s) return '';
    const normStr = s.replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    const m = normStr.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm|ص|م)?$/i);
    if (!m) return '';
    let hh = parseInt(m[1], 10);
    const mm = m[2] != null ? parseInt(m[2], 10) : 0;
    const ap = (m[3] || '').toLowerCase();
    if (isNaN(hh) || isNaN(mm) || mm < 0 || mm > 59) return '';
    if (ap === 'pm' || ap === 'م') {
      if (hh < 1 || hh > 12) return '';
      if (hh < 12) hh += 12;
    } else if (ap === 'am' || ap === 'ص') {
      if (hh < 1 || hh > 12) return '';
      if (hh === 12) hh = 0;
    } else if (hh < 0 || hh > 23) {
      return '';
    }
    return pad(hh) + ':' + pad(mm);
  }
  function sortHabits(habits) {
    return (habits || []).filter(Boolean).slice().sort((a, b) => {
      const oa = Number(a.order) || 0;
      const ob = Number(b.order) || 0;
      if (oa !== ob) return oa - ob;
      return String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.id || '').localeCompare(String(b.id || ''));
    });
  }
  function reorderHabits(habits, fromId, toId, baseOrderIds) {
    const list = (habits || []).slice();
    if (!fromId || !toId || fromId === toId) return { habits: list, changed: [] };
    const active = list.filter((h) => h && !h.archived);
    let orderedActive;
    if (Array.isArray(baseOrderIds) && baseOrderIds.length) {
      const rank = new Map(baseOrderIds.map((id, idx) => [id, idx]));
      orderedActive = active.slice().sort((a, b) => {
        const ra = rank.has(a.id) ? rank.get(a.id) : Number.MAX_SAFE_INTEGER;
        const rb = rank.has(b.id) ? rank.get(b.id) : Number.MAX_SAFE_INTEGER;
        if (ra !== rb) return ra - rb;
        return (Number(a.order) || 0) - (Number(b.order) || 0);
      });
    } else {
      orderedActive = sortHabits(active);
    }
    const fromIdx = orderedActive.findIndex((h) => h.id === fromId);
    const toIdx = orderedActive.findIndex((h) => h.id === toId);
    if (fromIdx < 0 || toIdx < 0) return { habits: list, changed: [] };
    const reordered = orderedActive.slice();
    const [moved] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, moved);
    const nextOrder = new Map();
    reordered.forEach((h, idx) => nextOrder.set(h.id, (idx + 1) * 1000));
    const changed = [];
    const nextHabits = list.map((h) => {
      if (!h || !nextOrder.has(h.id)) return h;
      const ord = nextOrder.get(h.id);
      if (h.order === ord) return h;
      const updated = Object.assign({}, h, { order: ord });
      changed.push(updated);
      return updated;
    });
    return { habits: nextHabits, changed };
  }
  function shiftHabit(habits, id, delta, visibleIds) {
    const d = Number(delta) < 0 ? -1 : Number(delta) > 0 ? 1 : 0;
    if (!d) return { habits: (habits || []).slice(), changed: [] };
    const active = sortHabits((habits || []).filter((h) => h && !h.archived));
    const vis = Array.isArray(visibleIds) && visibleIds.length
      ? visibleIds.filter((vid) => active.some((h) => h.id === vid))
      : active.map((h) => h.id);
    const pos = vis.indexOf(id);
    if (pos < 0) return { habits: (habits || []).slice(), changed: [] };
    const targetPos = pos + d;
    if (targetPos < 0 || targetPos >= vis.length) return { habits: (habits || []).slice(), changed: [] };
    return reorderHabits(habits, id, vis[targetPos], visibleIds && visibleIds.length ? visibleIds : vis);
  }
  function newHabit(p, now, tz) {
    const cat = CATEGORIES[p.category] ? p.category : 'discipline';
    const tracking = p.tracking || 'completion';
    const frequency = p.frequency || 'daily';
    const target = tracking === 'completion' ? 1 : Number(p.target) || 0;
    const weeklyTarget = frequency === 'weekly' ? Number(p.weeklyTarget) || 1 : 0;
    const reward = autoXP({ category: cat, tracking, target, frequency, weeklyTarget });
    return {
      id: p.id || newId('h'), name: String(p.name || '').trim(), description: p.description || '', icon: p.icon || CATEGORIES[cat].icon, category: cat, color: p.color || CATEGORIES[cat].color,
      tracking, unit: tracking === 'completion' ? '' : p.unit || (tracking === 'duration' ? 'min' : ''), target,
      frequency,
      weekdays: frequency === 'weekdays' ? p.weekdays || [] : [],
      monthDays: frequency === 'monthly' ? normalizeMonthDays(p.monthDays) : [],
      weeklyTarget,
      xp: reward.xp, weeklyBonus: reward.weeklyBonus, reminder: normalizeHabitTime(p.reminder || p.time || ''),
      startDate: p.startDate || localDate(now, tz), createdAt: p.createdAt || now.toISOString(), archived: !!p.archived, archivedAt: p.archivedAt || null, archivedDate: p.archivedDate || null,
      frozen: !!p.frozen, frozenFrom: p.frozen && p.frozenFrom && YMD_RE.test(String(p.frozenFrom)) ? String(p.frozenFrom) : null, frozenRanges: normalizeFrozenRanges(p.frozenRanges),
      order: p.order != null ? p.order : now.getTime(), schema: SCHEMA_VERSION,
    };
  }

  /* ------------------------------------------------------- Quick Add parser */
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  function norm(s) {
    return String(s || '')
      .replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d))
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[،,;؛!؟?]/g, ' ').replace(/\.(?!\d)/g, ' ')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  const W = (list) => list.map(norm).join('|');
  const CARDINALS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, واحد: 1, اتنين: 2, اثنين: 2, ثلاث: 3, ثلاثه: 3, تلات: 3, تلاته: 3, اربع: 4, اربعه: 4, خمس: 5, خمسه: 5, ست: 6, سته: 6, سبع: 7, سبعه: 7, ثمان: 8, ثمانيه: 8, تمن: 8, تمنيه: 8, تسع: 9, تسعه: 9, عشر: 10, عشره: 10, عشرين: 20, تلاتين: 30, ثلاثين: 30, خمسين: 50 };
  const NUMWORDS = Object.assign({ once: 1, twice: 2, thrice: 3, مره: 1, مرتين: 2 }, CARDINALS);
  const NUMW = Object.keys(NUMWORDS).sort((a, b) => b.length - a.length).join('|');
  const CARDW = Object.keys(CARDINALS).sort((a, b) => b.length - a.length).join('|');
  const num = (s) => (/^\d/.test(s) ? parseFloat(s) : NUMWORDS[s] != null ? NUMWORDS[s] : NaN);
  const DAYS = { sun: 0, sunday: 0, mon: 1, monday: 1, tue: 2, tues: 2, tuesday: 2, wed: 3, wednesday: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, fri: 5, friday: 5, sat: 6, saturday: 6, [norm('الاحد')]: 0, [norm('الاثنين')]: 1, [norm('الثلاثاء')]: 2, [norm('الاربعاء')]: 3, [norm('الخميس')]: 4, [norm('الجمعة')]: 5, [norm('السبت')]: 6 };
  const UNIT_DURATION = { h: 60, hr: 60, hrs: 60, hour: 60, hours: 60, [norm('ساعة')]: 60, [norm('ساعات')]: 60, min: 1, mins: 1, minute: 1, minutes: 1, [norm('دقيقة')]: 1, [norm('دقايق')]: 1, [norm('دقائق')]: 1 };
  const QTY_UNITS = ['pages', 'page', 'pgs', 'steps', 'step', 'exercises', 'exercise', 'reps', 'rep', 'sets', 'glasses', 'glass', 'cups', 'cup', 'liters', 'liter', 'litres', 'litre', 'ml', 'km', 'miles', 'mile', 'words', 'word', 'chapters', 'chapter', 'lessons', 'lesson', 'problems', 'صفحة', 'صفحات', 'خطوة', 'خطوات', 'تمرين', 'تمارين', 'كوب', 'اكواب', 'لتر', 'كيلو', 'كلمة', 'كلمات', 'فصل', 'فصول', 'درس', 'دروس', 'تكرار'];
  const QTY_LABEL = { [norm('صفحة')]: 'pages', [norm('صفحات')]: 'pages', page: 'pages', pgs: 'pages', pages: 'pages', step: 'steps', [norm('خطوة')]: 'steps', [norm('خطوات')]: 'steps', exercise: 'exercises', [norm('تمرين')]: 'exercises', [norm('تمارين')]: 'exercises', glass: 'glasses', [norm('كوب')]: 'glasses', [norm('اكواب')]: 'glasses', cup: 'cups', liter: 'L', litre: 'L', liters: 'L', litres: 'L', [norm('لتر')]: 'L', [norm('كيلو')]: 'km', word: 'words', [norm('كلمة')]: 'words', [norm('كلمات')]: 'words', chapter: 'chapters', [norm('فصل')]: 'chapters', [norm('فصول')]: 'chapters', lesson: 'lessons', [norm('درس')]: 'lessons', [norm('دروس')]: 'lessons', rep: 'reps', [norm('تكرار')]: 'reps', mile: 'miles', problems: 'problems' };
  const ITEM_NOUNS = { lecture: 'lecture', lectures: 'lecture', [norm('محاضرة')]: 'lecture', [norm('محاضرات')]: 'lecture', task: 'task', tasks: 'task', [norm('مهمة')]: 'task', [norm('مهام')]: 'task', module: 'module', modules: 'module', unit: 'unit', units: 'unit', [norm('وحدة')]: 'unit', [norm('وحدات')]: 'unit', session: 'session', sessions: 'session', video: 'video', videos: 'video', [norm('فيديو')]: 'video', [norm('فيديوهات')]: 'video', course: 'course', courses: 'course', [norm('كورسات')]: 'course', [norm('كورس')]: 'course', book: 'book', books: 'book', [norm('كتب')]: 'book' };
  const CAT_WORDS = {
    fitness: ['gym', 'workout', 'run', 'running', 'walk', 'walking', 'swim', 'exercise', 'exercises', 'cardio', 'yoga', 'lift', 'steps', 'جيم', 'تمرين', 'تمارين', 'رياضة', 'مشي', 'جري', 'سباحة', 'احمال', 'خطوة', 'خطوات'],
    knowledge: ['study', 'read', 'reading', 'learn', 'course', 'courses', 'lecture', 'lectures', 'fmva', 'coursera', 'book', 'pages', 'اذاكر', 'مذاكرة', 'اقرا', 'قراءة', 'اتعلم', 'كورس', 'محاضرات', 'كتاب', 'صفحة', 'صفحات'],
    faith: ['quran', 'pray', 'prayer', 'salah', 'dhikr', 'azkar', 'قران', 'صلاة', 'اذكار', 'ورد', 'صيام', 'قيام'],
    growth: ['meditate', 'meditation', 'journal', 'gratitude', 'reflect', 'تامل', 'يوميات', 'امتنان'],
    productivity: ['inbox', 'plan', 'planning', 'email', 'deep work', 'ship', 'تخطيط'],
    discipline: ['wake', 'sleep', 'cold', 'shower', 'no sugar', 'water', 'drink', 'water', 'ماء', 'مياه', 'نوم', 'استيقظ'],
  };
  const STOP_EN = 'a an the for per each every of in on at to x and or with before by until times time day days daily week weekly weekdays weekends session sessions graduation complete finish project projects have i my want need goal'.split(' ');
  const STOP_AR = ['يوميا', 'يوميه', 'كل', 'يوم', 'ايام', 'مرات', 'مره', 'مرتين', 'في', 'ف', 'الاسبوع', 'اسبوع', 'اسبوعيا', 'اليوم', 'باليوم', 'عندي', 'فيه', 'فيها', 'فيهم', 'مادة', 'اعمل', 'عايز', 'عاوز', 'اريد', 'ابغي', 'لازم', 'حاجة', 'من', 'الي', 'علي', 'مع', 'نص', 'نصف', 'و', 'قبل', 'حتي', 'التخرج', 'مشروع', 'ساعتين'].map(norm);
  const STOP = new Set([...STOP_EN, ...STOP_AR, ...Object.keys(NUMWORDS), ...Object.keys(DAYS)]);

  function parseQuickAdd(raw) {
    const text = String(raw || '').trim();
    const n = norm(text);
    const res = { kind: 'unknown', source: text, title: '', confidence: 'low', notes: [] };
    if (!n) return res;
    const used = new Set(); // normalized words consumed by a pattern

    // ---- frequency
    let frequency = null, weeklyTarget = null, weekdays = null, assumed = false;
    let m = n.match(new RegExp('(\\d+|' + NUMW + ')\\s*(?:x|times?|sessions?|days?|' + W(['مرات', 'مره', 'ايام', 'يوم', 'جلسات']) + ')?\\s*(?:a|per|each|every|/|' + W(['في', 'ف', 'كل', 'ب']) + ')?\\s*(?:week|' + W(['الاسبوع', 'اسبوع']) + ')'));
    if (m && !isNaN(num(m[1])) && num(m[1]) >= 1 && num(m[1]) <= 7) { frequency = 'weekly'; weeklyTarget = Math.round(num(m[1])); }
    else if (/\bweekly\b|اسبوعيا/.test(n)) { frequency = 'weekly'; weeklyTarget = 1; }
    if (!frequency) {
      const dayHits = [];
      for (const w of n.split(' ')) if (DAYS[w] != null && !dayHits.includes(DAYS[w])) dayHits.push(DAYS[w]);
      if (/\bweekdays\b/.test(n)) { frequency = 'weekdays'; weekdays = [1, 2, 3, 4, 5]; }
      else if (/\bweekends?\b/.test(n)) { frequency = 'weekdays'; weekdays = [5, 6]; }
      else if (dayHits.length) { frequency = 'weekdays'; weekdays = dayHits.sort(); }
    }
    if (!frequency && new RegExp('every ?day|daily|each day|per day|a day|' + W(['يوميا', 'يوميه', 'كل يوم', 'في اليوم', 'باليوم', 'كل يوم'])).test(n)) frequency = 'daily';

    // ---- duration
    let tracking = null, target = null, unit = '';
    const dur = n.match(new RegExp('(\\d+(?:\\.\\d+)?|' + CARDW + ')\\s*(hours?|hrs?|hr|h|' + W(['ساعات', 'ساعة']) + '|minutes?|mins?|' + W(['دقيقة', 'دقايق', 'دقائق']) + ')(?![a-z])'));
    if (dur && !isNaN(num(dur[1]))) { tracking = 'duration'; target = Math.round(num(dur[1]) * (UNIT_DURATION[dur[2]] || 1)); unit = 'min'; used.add(dur[2]); }
    else if (/ساعتين|\b2 hours\b/.test(n)) { tracking = 'duration'; target = 120; unit = 'min'; used.add('ساعتين'); }
    else if (new RegExp(W(['نص ساعة', 'نصف ساعة']) + '|half an? hour|half hour').test(n)) { tracking = 'duration'; target = 30; unit = 'min'; }
    else if (new RegExp(W(['ساعة ونص', 'ساعه ونص'])).test(n)) { tracking = 'duration'; target = 90; unit = 'min'; }
    else if (new RegExp('(?:^|\\s)(?:an hour|' + W(['ساعة']) + ')(?:\\s|$)').test(n)) { tracking = 'duration'; target = 60; unit = 'min'; }
    // ---- quantity
    let qty = null;
    if (!tracking) {
      const q = n.match(new RegExp('(\\d+(?:\\.\\d+)?|' + CARDW + ')\\s*(' + QTY_UNITS.map(norm).sort((a, b) => b.length - a.length).join('|') + ')(?![a-z])'));
      if (q && !isNaN(num(q[1]))) { qty = { amount: num(q[1]), word: q[2] }; used.add(q[2]); }
    }
    // ---- item counts (project signal)
    let items = null;
    const itm = n.match(new RegExp('(\\d+|' + CARDW + ')\\s*(?:[a-z\u0600-\u06ff]+\\s+){0,2}?(' + Object.keys(ITEM_NOUNS).sort((a, b) => b.length - a.length).join('|') + ')(?![a-z])'));
    if (itm && !isNaN(num(itm[1]))) items = { count: Math.round(num(itm[1])), noun: ITEM_NOUNS[itm[2]], word: itm[2] };

    // ---- scheduled time (optional)
    let reminder = '';
    let titleRaw = text;
    const extractTime = () => {
      const enAmp = text.match(/(?:^|\s)(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/i);
      if (enAmp) {
        const t = normalizeHabitTime(enAmp[1] + ':' + (enAmp[2] || '00') + ' ' + enAmp[3]);
        if (t) { titleRaw = text.replace(enAmp[0], ' '); return t; }
      }
      const en24 = text.match(/(?:^|\s)(?:at\s+)?(\d{1,2}):(\d{2})\b/i);
      if (en24) {
        const t = normalizeHabitTime(en24[1] + ':' + en24[2]);
        if (t) { titleRaw = text.replace(en24[0], ' '); return t; }
      }
      const arRaw = text.replace(/[٠-٩]/g, (d) => AR_DIGITS.indexOf(d));
      const arClock = arRaw.match(/(?:^|\s)(?:الساعة|الساعه)\s*(\d{1,2})(?::(\d{2}))?(?:\s*(?:و\s*(?:نص|نصف|ربع)))?(?:\s*(صباحًا|صباحا|صباح|مساءً|مساءا|مساء|الصباح|المساء|بالليل|العصر|الظهر|المغرب|الفجر|ص|م))?(?=\s|$)/i);
      if (arClock) {
        let hh = parseInt(arClock[1], 10);
        let mm = arClock[2] ? parseInt(arClock[2], 10) : 0;
        if (/ونص|و نص|ونصف|و نصف/.test(arClock[0]) && !arClock[2]) mm = 30;
        else if (/وربع|و ربع/.test(arClock[0]) && !arClock[2]) mm = 15;
        const per = arClock[3] || '';
        const isPM = /مساء|المساء|بالليل|العصر|المغرب|^م$/.test(per);
        const isAM = /صباح|الصباح|الفجر|^ص$/.test(per);
        if (isPM && hh >= 1 && hh < 12) hh += 12;
        else if (isAM && hh === 12) hh = 0;
        const t = normalizeHabitTime(hh + ':' + pad(mm));
        if (t) {
          titleRaw = text.replace(/(?:^|\s)(?:الساعة|الساعه)\s*[\d٠-٩]{1,2}(?::[\d٠-٩]{2})?(?:\s*(?:و\s*(?:نص|نصف|ربع)))?(?:\s*(?:صباحًا|صباحا|صباح|مساءً|مساءا|مساء|الصباح|المساء|بالليل|العصر|الظهر|المغرب|الفجر|ص|م))?(?=\s|$)/i, ' ');
          return t;
        }
      }
      const arSimple = arRaw.match(/(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*(صباحًا|صباحا|مساءً|مساءا|مساء|الفجر|العصر|المغرب)(?=\s|$)/i);
      if (arSimple) {
        let hh = parseInt(arSimple[1], 10);
        const mm = arSimple[2] ? parseInt(arSimple[2], 10) : 0;
        const per = arSimple[3] || '';
        if (/مساء|العصر|المغرب/.test(per) && hh >= 1 && hh < 12) hh += 12;
        else if (/صباح|الفجر/.test(per) && hh === 12) hh = 0;
        const t = normalizeHabitTime(hh + ':' + pad(mm));
        if (t) {
          titleRaw = text.replace(/(?:^|\s)[\d٠-٩]{1,2}(?::[\d٠-٩]{2})?\s*(?:صباحًا|صباحا|مساءً|مساءا|مساء|الفجر|العصر|المغرب)(?=\s|$)/i, ' ');
          return t;
        }
      }
      return '';
    };
    reminder = extractTime();
    const nForTitle = norm(titleRaw);

    // ---- decide kind
    const projectCue = new RegExp('(?:^| )(' + W(['عندي', 'فيه', 'فيها', 'مادة', 'كورس']) + '|have|with|project|course|subject|module)(?: |$)').test(n);
    const goalCue = /\b(complete|finish|before|by|until)\b/.test(n) || new RegExp(W(['قبل', 'حتى'])).test(n);
    if (items && !frequency && !tracking && items.count >= 2 && items.count <= 200) res.kind = goalCue && !projectCue ? 'goal' : 'project';
    else if (frequency || tracking || qty) res.kind = 'habit';
    else if (items) res.kind = 'goal';

    // ---- title (original tokens, minus consumed/stop words)
    const toks = titleRaw.replace(/[،,;؛!؟?]/g, ' ').replace(/\.(?!\d)/g, ' ').split(/\s+/).filter(Boolean);
    const unitWords = new Set([...Object.keys(UNIT_DURATION), ...QTY_UNITS.map(norm), ...Object.keys(ITEM_NOUNS)]);
    let kept = toks.filter((t) => { const nt = norm(t); return nt && !/^\d+(\.\d+)?$/.test(nt) && !/^\d+(\.\d+)?[a-z]+$/.test(nt) && !STOP.has(nt) && !(res.kind !== 'unknown' && unitWords.has(nt) && !CAT_WORDS.fitness.includes(nt)); });
    const VERBS = { [norm('اذاكر')]: 'مذاكرة', [norm('اقرا')]: 'قراءة', [norm('امارس')]: 'ممارسة', [norm('اتمرن')]: 'تمرين', [norm('امشي')]: 'مشي', [norm('اتعلم')]: 'تعلّم' };
    if (kept.length && VERBS[norm(kept[0])] && res.kind === 'habit') kept = [VERBS[norm(kept[0])], ...kept.slice(1)];
    res.title = kept.join(' ').trim();

    // ---- category
    const nt = new Set(nForTitle.split(' '));
    res.category = 'discipline';
    let best = 0;
    for (const [c, words] of Object.entries(CAT_WORDS)) { let sc = 0; for (const w of words) if (nt.has(norm(w))) sc++; if (sc > best) { best = sc; res.category = c; } }

    if (res.kind === 'habit') {
      if (!frequency) { frequency = 'daily'; assumed = true; res.notes.push('frequencyAssumed'); }
      res.tracking = tracking || (qty ? 'quantity' : 'completion');
      res.target = tracking ? target : qty ? qty.amount : 1;
      res.unit = tracking ? 'min' : qty ? QTY_LABEL[qty.word] || qty.word : '';
      res.frequency = frequency;
      res.weeklyTarget = frequency === 'weekly' ? weeklyTarget : 0;
      res.weekdays = frequency === 'weekdays' ? weekdays : [];
      res.reminder = reminder;
      const reward = autoXP(res);
      res.xp = reward.xp;
      res.weeklyBonus = reward.weeklyBonus;
      res.confidence = res.title ? (assumed ? 'medium' : 'high') : 'low';
      if (!res.title) res.notes.push('needsTitle');
    } else if (res.kind === 'project') {
      res.count = items.count; res.noun = items.noun;
      const isAr = /[\u0600-\u06ff]/.test(text);
      const labelEn = { lecture: 'Lecture', task: 'Task', module: 'Module', unit: 'Unit', session: 'Session', video: 'Video', course: 'Course', book: 'Book' };
      const labelAr = { lecture: 'محاضرة', task: 'مهمة', module: 'وحدة', unit: 'وحدة', session: 'جلسة', video: 'فيديو', course: 'كورس', book: 'كتاب' };
      const label = (isAr ? labelAr : labelEn)[items.noun] || (isAr ? 'خطوة' : 'Step');
      res.tasks = Array.from({ length: items.count }, (_, i) => ({ title: label + ' ' + (i + 1) }));
      res.confidence = res.title ? 'high' : 'medium';
      if (!res.title) res.notes.push('needsTitle');
    } else if (res.kind === 'goal') {
      res.count = items ? items.count : null; res.noun = items ? items.noun : null; res.confidence = 'medium';
    } else {
      res.confidence = 'low'; res.notes.push('unclear');
    }
    return res;
  }

  /* --------------------------------------------------- voice quick-add helpers */
  function normalizeVoiceTranscript(raw) {
    let s = String(raw || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    s = s.replace(/^["'`«»]+|["'`«»]+$/g, '').trim();
    s = s.replace(/^[.،,;؛!؟?]+|[.،,;؛!؟?]+$/g, '').trim();
    return s;
  }
  function mergeVoiceText(base, spoken) {
    const clean = normalizeVoiceTranscript(spoken);
    const prefix = String(base || '').trim();
    if (!prefix) return clean;
    if (!clean) return prefix;
    return prefix + ' ' + clean;
  }
  function nextVoiceLang(cur) {
    return cur === 'mix' ? 'ar' : cur === 'ar' ? 'en' : 'mix';
  }
  function pickVoiceEngine(caps) {
    const c = caps || {};
    if (c.voiceLang === 'mix' && c.cloudReady && c.hasMediaRecorder) return 'recorder';
    if (c.hasSpeechRecognition && !c.preferServer) return 'speech';
    if (c.hasMediaRecorder) return 'recorder';
    return 'none';
  }
  function voiceErrorKey(code) {
    switch (String(code || '')) {
      case 'not-allowed':
      case 'permission-denied':
        return 'qa.vErr.denied';
      case 'no-speech':
        return 'qa.vErr.noSpeech';
      case 'audio-capture':
        return 'qa.vErr.noMic';
      case 'network':
      case 'service-not-allowed':
        return 'qa.vErr.network';
      case 'api_key_missing':
        return 'qa.vErr.apiKey';
      case 'unsupported':
        return 'qa.vErr.unsupported';
      default:
        return 'qa.vErr.failed';
    }
  }

  /* --------------------------------------------------- projects & tasks */
  function autoProjectXP(taskCount, category) {
    const n = Math.max(1, Math.round(Number(taskCount) || 1));
    const cat = CATEGORIES[category] ? category : 'productivity';
    const taskXP = cat === 'fitness' ? 15 : 10;
    const completionBonus = Math.min(150, Math.max(20, n * 5));
    return { taskXP, completionBonus };
  }
  function newProject(p, now, tz) {
    const cat = CATEGORIES[p && p.category] ? p.category : 'productivity';
    const rawTasks = Array.isArray(p && p.tasks) ? p.tasks : [];
    const tasks = rawTasks
      .map((tk, i) => ({
        id: (tk && tk.id) || newId('t') + i,
        title: String((tk && tk.title) || '').trim(),
        done: !!(tk && tk.done),
        doneAt: tk && tk.done ? tk.doneAt || localDate(now, tz) : null,
      }))
      .filter((tk) => tk.title);
    const reward = autoProjectXP(tasks.length || 1, cat);
    return {
      id: (p && p.id) || newId('p'),
      title: String((p && p.title) || '').trim(),
      description: (p && p.description) || '',
      category: cat,
      color: (p && p.color) || CATEGORIES[cat].color,
      icon: (p && p.icon) || CATEGORIES[cat].icon,
      tasks,
      taskXP: reward.taskXP,
      completionBonus: reward.completionBonus,
      createdAt: (p && p.createdAt) || now.toISOString(),
      archived: !!(p && p.archived),
      archivedAt: (p && p.archivedAt) || null,
      order: p && p.order != null ? p.order : now.getTime(),
      schema: SCHEMA_VERSION,
    };
  }
  function validateProject(pr) {
    const errs = [];
    if (!pr || !String(pr.title || '').trim()) errs.push('name');
    const tasks = Array.isArray(pr && pr.tasks) ? pr.tasks.filter((tk) => String(tk && tk.title || '').trim()) : [];
    if (!tasks.length) errs.push('tasks');
    return errs;
  }
  function projectProgress(pr) {
    const tasks = (pr && pr.tasks) || [];
    const total = tasks.length;
    const done = tasks.filter((tk) => tk.done).length;
    return { total, done, pct: total ? done / total : 0, completed: total > 0 && done === total };
  }
  function planForProject(pr, get, ctx) {
    if (!pr) return [];
    const out = [];
    const today = ctx.today || localDate(ctx.now, ctx.tz);
    const base = { projectId: pr.id, category: pr.category, now: ctx.now, tz: ctx.tz };
    for (const tk of pr.tasks || []) {
      const p = planAward('pt_' + pr.id + '_' + tk.id, !!tk.done && pr.taskXP > 0, pr.taskXP || 10, get);
      if (p) out.push(entryFrom(p, { ...base, source: 'project_task', sourceId: pr.id + '_' + tk.id, activityDate: tk.doneAt || today, note: tk.title }));
    }
    const prog = projectProgress(pr);
    const cp = planAward('pc_' + pr.id, prog.completed && pr.completionBonus > 0, pr.completionBonus || 0, get);
    if (cp) out.push(entryFrom(cp, { ...base, source: 'project_bonus', sourceId: pr.id, activityDate: today, note: pr.title }));
    return out;
  }

  /* ---------------------------------------------------------- analytics */
  function analyticsRangeBounds(range, today, wsd) {
    if (range === 'week') {
      const from = weekStartOf(today, wsd);
      return { from, to: today, prevFrom: addDays(from, -7), prevTo: addDays(from, -1) };
    }
    if (range === 'month') {
      const y = yearOf(today), m = monthOf(today);
      const from = ymd(y, m, 1);
      const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
      const pDays = daysInMonth(py, pm);
      const prevFrom = ymd(py, pm, 1);
      const prevTo = ymd(py, pm, Math.min(pDays, +today.slice(8, 10)));
      return { from, to: today, prevFrom, prevTo };
    }
    if (range === 'year') {
      const y = yearOf(today);
      const from = y + '-01-01';
      return { from, to: today, prevFrom: (y - 1) + '-01-01', prevTo: (y - 1) + today.slice(4) };
    }
    return { from: null, to: today, prevFrom: null, prevTo: null };
  }
  function analyticsPeriodStats(habits, logs, ledgerEntries, from, to, today, wsd, projects) {
    const inRange = (d) => (!from || d >= from) && (!to || d <= to);
    let xp = 0;
    const byCategory = {};
    for (const e of ledgerEntries || []) {
      const d = e.activityDate || e.txDate;
      if (d && inRange(d)) {
        xp += e.amount;
        if (e.category) byCategory[e.category] = (byCategory[e.category] || 0) + e.amount;
      }
    }
    let sessions = 0, completed = 0, expected = 0;
    const activeDaySet = new Set();
    const habitRows = [];
    for (const h of habits || []) {
      const days = logs[h.id] || {};
      const start = trackedFrom(h, days);
      const hFrom = start && (!from || start > from) ? start : from || start;
      let hTo = to < today ? to : today;
      if (h.archivedDate && h.archivedDate < hTo) hTo = h.archivedDate;
      let hs = 0, hc = 0, hExp = 0;
      if (start && hFrom && hFrom <= hTo) {
        hExp = expectedInRange(h, hFrom, hTo);
        for (let d = hFrom; d <= hTo; d = addDays(d, 1)) {
          const e = days[d];
          const v = dayValue(e);
          if (v > 0) {
            activeDaySet.add(d);
            const s = h.tracking === 'completion' ? v : 1;
            sessions += s; hs += s;
          }
          if (isDone(h, e)) { completed++; hc++; }
        }
      }
      expected += hExp;
      const hXP = (ledgerEntries || []).filter((e) => e.habitId === h.id && inRange(e.activityDate || e.txDate)).reduce((a, e) => a + e.amount, 0);
      habitRows.push({
        id: h.id, name: h.name, color: h.color, icon: h.icon, category: h.category,
        sessions: hs, completed: hc, expected: hExp,
        consistency: hExp > 0 ? Math.min(1, hc / hExp) : null,
        xp: hXP,
      });
    }
    let tasksDone = 0;
    for (const pr of projects || []) {
      for (const tk of pr.tasks || []) {
        if (tk.done) {
          const d = tk.doneAt || '';
          if (!d || inRange(d)) {
            tasksDone++;
            if (d) activeDaySet.add(d);
          }
        }
      }
    }
    const consistency = expected > 0 ? Math.min(1, completed / expected) : null;
    return { xp, sessions, tasksDone, activeDays: activeDaySet.size, completed, expected, consistency, byCategory, habitRows };
  }
  function analyticsData(habits, logs, projects, ledgerEntries, range, ctx) {
    const today = ctx.today;
    const b = analyticsRangeBounds(range, today, ctx.wsd);
    const cur = analyticsPeriodStats(habits, logs, ledgerEntries, b.from, b.to, today, ctx.wsd, projects);
    const prev = b.prevFrom ? analyticsPeriodStats(habits, logs, ledgerEntries, b.prevFrom, b.prevTo, today, ctx.wsd, projects) : null;

    // Build timeline buckets
    const timeline = [];
    if (range === 'week') {
      for (const d of weekDays(today, ctx.wsd)) {
        const xp = (ledgerEntries || []).filter((e) => (e.activityDate || e.txDate) === d).reduce((a, e) => a + e.amount, 0);
        timeline.push({ key: d, kind: 'day', date: d, xp });
      }
    } else if (range === 'month') {
      const y = yearOf(today), m = monthOf(today), n = daysInMonth(y, m);
      for (let i = 1; i <= n; i++) {
        const d = ymd(y, m, i);
        const xp = (ledgerEntries || []).filter((e) => (e.activityDate || e.txDate) === d).reduce((a, e) => a + e.amount, 0);
        timeline.push({ key: d, kind: 'dom', day: i, date: d, xp });
      }
    } else {
      const y = yearOf(today);
      for (let m = 1; m <= 12; m++) {
        const ym = y + '-' + pad(m);
        const xp = (ledgerEntries || []).filter((e) => {
          const d = e.activityDate || e.txDate || '';
          return range === 'year' ? d.startsWith(ym) : +d.slice(5, 7) === m;
        }).reduce((a, e) => a + e.amount, 0);
        timeline.push({ key: ym, kind: 'month', month: m, year: y, xp });
      }
    }

    const totalCatXP = Object.values(cur.byCategory).reduce((a, v) => a + Math.max(0, v), 0);
    const categories = Object.keys(CATEGORIES).map((c) => {
      const xp = Math.max(0, cur.byCategory[c] || 0);
      return { category: c, color: CATEGORIES[c].color, icon: CATEGORIES[c].icon, xp, pct: totalCatXP > 0 ? xp / totalCatXP : 0 };
    }).sort((a, b2) => b2.xp - a.xp);

    let bestStreak = 0;
    for (const h of habits || []) {
      const st = streaks(h, logs[h.id] || {}, today, ctx.wsd);
      if (st.longest > bestStreak) bestStreak = st.longest;
    }
    const projectRows = (projects || []).map((pr) => {
      const prog = projectProgress(pr);
      const pXP = (ledgerEntries || []).filter((e) => e.projectId === pr.id && (!b.from || (e.activityDate || e.txDate) >= b.from) && (!b.to || (e.activityDate || e.txDate) <= b.to)).reduce((a, e) => a + e.amount, 0);
      return { id: pr.id, title: pr.title, done: prog.done, total: prog.total, pct: prog.pct, completed: prog.completed, xp: pXP };
    });
    const projectsDone = projectRows.filter((p) => p.completed).length;
    return {
      range, bounds: b, cur, prev, timeline, categories, bestStreak, projectsDone, projectRows,
      habitRows: cur.habitRows.sort((a, b2) => b2.xp - a.xp || b2.sessions - a.sessions),
    };
  }

  /* ------------------------------------------ attributes & achievements */
  function attributeStats(ledgerEntries) {
    const totals = {};
    for (const c of Object.keys(CATEGORIES)) totals[c] = 0;
    for (const e of ledgerEntries || []) {
      if (e.category && totals[e.category] != null) totals[e.category] += e.amount;
    }
    return Object.keys(CATEGORIES).map((c) => {
      const xp = Math.max(0, totals[c]);
      const lv = levelFromXP(xp);
      return { category: c, color: CATEGORIES[c].color, icon: CATEGORIES[c].icon, ...lv };
    });
  }

  const ACHIEVEMENTS = [
    { id: 'first_step', icon: 'check', color: '#34d399', target: 1, xp: 15 },
    { id: 'habit_builder', icon: 'habits', color: '#22d3ee', target: 3, xp: 20 },
    { id: 'streak_3', icon: 'flame', color: '#fb923c', target: 3, xp: 25 },
    { id: 'streak_7', icon: 'flame', color: '#fbbf24', target: 7, xp: 50 },
    { id: 'streak_30', icon: 'star', color: '#fb7185', target: 30, xp: 150 },
    { id: 'sessions_25', icon: 'bolt', color: '#a3e635', target: 25, xp: 40 },
    { id: 'xp_100', icon: 'hex', color: '#34d399', target: 100, xp: 20 },
    { id: 'xp_500', icon: 'hex', color: '#818cf8', target: 500, xp: 50 },
    { id: 'level_5', icon: 'award', color: '#a78bfa', target: 5, xp: 50 },
    { id: 'project_done', icon: 'projects', color: '#22d3ee', target: 1, xp: 40 },
    { id: 'all_rounder', icon: 'spark', color: '#fbbf24', target: 3, xp: 35 },
  ];

  function evaluateAchievements(habits, logs, projects, ledgerEntries, ctx) {
    const today = ctx.today;
    let totalSessions = 0, bestStreak = 0;
    for (const h of habits || []) {
      const days = logs[h.id] || {};
      const st = streaks(h, days, today, ctx.wsd);
      if (st.longest > bestStreak) bestStreak = st.longest;
      for (const d in days) {
        if (isDone(h, days[d])) totalSessions += h.tracking === 'completion' ? dayValue(days[d]) : 1;
      }
    }
    const tasksDone = (projects || []).reduce((a, pr) => a + projectProgress(pr).done, 0);
    const projectsDone = (projects || []).filter((pr) => projectProgress(pr).completed).length;
    const baseXP = (ledgerEntries || []).filter((e) => e.source !== 'achievement').reduce((a, e) => a + e.amount, 0);
    const lv = levelFromXP((ledgerEntries || []).reduce((a, e) => a + e.amount, 0));
    const catSet = new Set();
    for (const e of ledgerEntries || []) if (e.category && e.amount > 0) catSet.add(e.category);
    const metrics = {
      first_step: totalSessions + tasksDone,
      habit_builder: (habits || []).filter((h) => !h.archived).length,
      streak_3: bestStreak,
      streak_7: bestStreak,
      streak_30: bestStreak,
      sessions_25: totalSessions,
      xp_100: Math.max(0, baseXP),
      xp_500: Math.max(0, baseXP),
      level_5: lv.level,
      project_done: projectsDone,
      all_rounder: catSet.size,
    };
    return ACHIEVEMENTS.map((a) => {
      const progress = Math.min(a.target, metrics[a.id] || 0);
      return { ...a, progress, unlocked: (metrics[a.id] || 0) >= a.target, pct: Math.min(1, progress / a.target) };
    });
  }
  function planForAchievements(achievements, get, ctx) {
    const out = [];
    const today = ctx.today || localDate(ctx.now, ctx.tz);
    for (const a of achievements || []) {
      if (!a.unlocked) continue;
      const p = planAward('ach_' + a.id, true, a.xp, get);
      if (p) out.push(entryFrom(p, { source: 'achievement', sourceId: a.id, activityDate: today, now: ctx.now, tz: ctx.tz, note: a.id }));
    }
    return out;
  }

  /* --------------------------------------------------- export & restore */
  function buildBackupJSON(state, now) {
    return JSON.stringify({
      app: 'LEVEL UP',
      schema: SCHEMA_VERSION,
      exportedAt: (now || new Date()).toISOString(),
      profile: state.profile || {},
      habits: state.habits || [],
      projects: state.projects || [],
      logs: state.logs || {},
      ledger: state.ledger || [],
      dhikr: state.dhikr || null,
      links: state.links || [],
    }, null, 2);
  }
  function parseBackupJSON(raw) {
    const data = JSON.parse(String(raw || ''));
    if (!data || typeof data !== 'object' || !Array.isArray(data.habits)) throw new Error('invalid_backup');
    return {
      profile: data.profile && typeof data.profile === 'object' ? data.profile : {},
      habits: data.habits,
      projects: Array.isArray(data.projects) ? data.projects : [],
      logs: data.logs && typeof data.logs === 'object' ? data.logs : {},
      ledger: Array.isArray(data.ledger) ? data.ledger : [],
      dhikr: data.dhikr && typeof data.dhikr === 'object' ? data.dhikr : null,
      links: Array.isArray(data.links) ? data.links : [],
    };
  }

  /* --------------------------------------------------------- Saved Links */
  function normalizeLinkUrl(raw) {
    const s = String(raw || '').trim();
    if (!s || /\s/.test(s)) return null;
    if (/^(javascript|data|vbscript|file):/i.test(s)) return null;
    const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : (/^[a-z][a-z0-9+.-]*:/i.test(s) ? null : 'https://' + s);
    if (!withScheme) return null;
    try {
      const u = new URL(withScheme);
      if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
      if (!u.hostname || (!u.hostname.includes('.') && u.hostname !== 'localhost')) return null;
      return u.toString();
    } catch (e) {
      return null;
    }
  }
  function validateSavedLink(p) {
    const errs = [];
    if (!normalizeLinkUrl(p && p.url)) errs.push('url');
    return errs;
  }
  function newSavedLink(p, now) {
    const tNow = now || new Date();
    const cleanUrl = normalizeLinkUrl(p && p.url) || '';
    const title = String((p && p.title) || '').trim().slice(0, 120);
    const done = !!(p && p.done);
    return {
      id: (p && p.id) || newId('lk'),
      url: cleanUrl,
      title,
      done,
      doneAt: done ? (p && p.doneAt) || tNow.toISOString() : null,
      createdAt: (p && p.createdAt) || tNow.toISOString(),
      updatedAt: tNow.toISOString(),
      order: p && p.order != null ? p.order : tNow.getTime(),
      schema: SCHEMA_VERSION,
    };
  }
  /* --------------------------------------------------- Dashboard Widgets */
  const DASH_WIDGET_IDS = ['hero', 'season', 'today', 'week', 'weekly', 'streaks', 'projects', 'activity'];
  const DASH_WIDGET_SIZES = ['sm', 'md', 'lg'];
  const DASH_DEFAULT_SIZES = { hero: 'md', season: 'sm', today: 'md', week: 'md', weekly: 'md', streaks: 'md', projects: 'lg', activity: 'lg' };
  const DASH_PRESETS = {
    balanced: [
      { id: 'hero', size: 'md' },
      { id: 'season', size: 'sm' },
      { id: 'week', size: 'lg' },
      { id: 'today', size: 'md' },
      { id: 'streaks', size: 'md' },
      { id: 'weekly', size: 'md' },
      { id: 'projects', size: 'md' },
      { id: 'activity', size: 'lg' },
    ],
    focus: [
      { id: 'hero', size: 'md' },
      { id: 'season', size: 'sm' },
      { id: 'today', size: 'md' },
      { id: 'streaks', size: 'sm' },
      { id: 'projects', size: 'md' },
      { id: 'weekly', size: 'sm' },
      { id: 'week', size: 'lg' },
      { id: 'activity', size: 'lg' },
    ],
    compact: [
      { id: 'hero', size: 'md' },
      { id: 'season', size: 'sm' },
      { id: 'week', size: 'sm' },
      { id: 'streaks', size: 'sm' },
      { id: 'weekly', size: 'sm' },
      { id: 'today', size: 'md' },
      { id: 'projects', size: 'md' },
      { id: 'activity', size: 'lg' },
    ],
  };
  function defaultDashLayout() {
    return DASH_WIDGET_IDS.map((id) => ({ id, size: DASH_DEFAULT_SIZES[id] || 'md' }));
  }
  function presetDashLayout(key) {
    const preset = DASH_PRESETS[key];
    return normalizeDashLayout(preset ? preset.map((w) => ({ id: w.id, size: w.size })) : defaultDashLayout());
  }
  function activeDashPreset(rawLayout) {
    const cur = normalizeDashLayout(rawLayout);
    for (const key of Object.keys(DASH_PRESETS)) {
      const target = DASH_PRESETS[key];
      if (cur.length === target.length && cur.every((w, i) => w.id === target[i].id && w.size === target[i].size)) return key;
    }
    return null;
  }
  function computeDashSpans(items) {
    const list = Array.isArray(items) ? items : [];
    const baseOf = (sz) => (sz === 'lg' ? 12 : sz === 'sm' ? 4 : 6);
    const rows = [];
    let curRow = [];
    let curSum = 0;
    for (const item of list) {
      const w = baseOf(item && item.size);
      if (curRow.length && curSum + w > 12) {
        rows.push(curRow);
        curRow = [];
        curSum = 0;
      }
      curRow.push({ item, w, size: item && item.size ? item.size : 'md' });
      curSum += w;
    }
    if (curRow.length) rows.push(curRow);
    const spans = new Array(list.length);
    let idx = 0;
    for (const row of rows) {
      let rowSpans;
      if (row.length === 1) {
        rowSpans = [12];
      } else if (row.length === 2) {
        const a = row[0].size;
        const b = row[1].size;
        if (a === 'sm' && b === 'md') rowSpans = [4, 8];
        else if (a === 'md' && b === 'sm') rowSpans = [8, 4];
        else rowSpans = [6, 6];
      } else if (row.length === 3) {
        rowSpans = [4, 4, 4];
      } else {
        rowSpans = row.map((x) => x.w);
      }
      rowSpans.forEach((sp) => {
        spans[idx++] = sp;
      });
    }
    return spans;
  }
  function normalizeDashLayout(raw) {
    const validIds = new Set(DASH_WIDGET_IDS);
    const validSizes = new Set(DASH_WIDGET_SIZES);
    const seen = new Set();
    const out = [];
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        const id = String(item.id || '');
        if (!validIds.has(id) || seen.has(id)) continue;
        seen.add(id);
        const size = validSizes.has(item.size) ? item.size : (DASH_DEFAULT_SIZES[id] || 'md');
        out.push({ id, size });
      }
    }
    for (const id of DASH_WIDGET_IDS) {
      if (!seen.has(id)) out.push({ id, size: DASH_DEFAULT_SIZES[id] || 'md' });
    }
    return out;
  }
  function reorderDashWidget(rawLayout, fromId, toId) {
    const list = normalizeDashLayout(rawLayout);
    if (!fromId || !toId || fromId === toId) return list;
    const fromIdx = list.findIndex((w) => w.id === fromId);
    const toIdx = list.findIndex((w) => w.id === toId);
    if (fromIdx < 0 || toIdx < 0) return list;
    const next = list.slice();
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    return next;
  }
  function shiftDashWidget(rawLayout, id, delta, visibleIds) {
    const list = normalizeDashLayout(rawLayout);
    const d = Number(delta) < 0 ? -1 : Number(delta) > 0 ? 1 : 0;
    if (!d) return list;
    const vis = Array.isArray(visibleIds) && visibleIds.length
      ? list.map((w) => w.id).filter((wid) => visibleIds.includes(wid))
      : list.map((w) => w.id);
    const pos = vis.indexOf(id);
    if (pos < 0) return list;
    const targetPos = pos + d;
    if (targetPos < 0 || targetPos >= vis.length) return list;
    return reorderDashWidget(list, id, vis[targetPos]);
  }
  function resizeDashWidget(rawLayout, id, size) {
    const list = normalizeDashLayout(rawLayout);
    if (!DASH_WIDGET_SIZES.includes(size)) return list;
    return list.map((w) => (w.id === id ? { id: w.id, size } : w));
  }

  function buildCSV(habits, logs, projects, extraRows) {
    const escCSV = (v) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const rows = [['type', 'id', 'name', 'category', 'date', 'value', 'target', 'unit'].join(',')];
    for (const h of habits || []) {
      const days = logs[h.id] || {};
      const dates = Object.keys(days).sort();
      if (!dates.length) rows.push(['habit', h.id, h.name, h.category, '', 0, h.target, h.unit || ''].map(escCSV).join(','));
      for (const d of dates) rows.push(['habit', h.id, h.name, h.category, d, dayValue(days[d]), targetOf(h, days[d]), h.unit || ''].map(escCSV).join(','));
    }
    for (const pr of projects || []) {
      for (const tk of pr.tasks || []) rows.push(['project_task', pr.id, pr.title + ' / ' + tk.title, pr.category, tk.doneAt || '', tk.done ? 1 : 0, 1, 'task'].map(escCSV).join(','));
    }
    for (const r of extraRows || []) {
      rows.push(r.map(escCSV).join(','));
    }
    return rows.join('\n');
  }

  function mergeById(current, added, prepend) {
    const base = Array.isArray(current) ? current : [];
    const incoming = Array.isArray(added) ? added : [];
    const seen = new Set();
    const out = [];
    const pushUnique = (item) => {
      if (!item || !item.id || seen.has(item.id)) return;
      seen.add(item.id);
      out.push(item);
    };
    if (prepend) {
      incoming.forEach(pushUnique);
      base.forEach(pushUnique);
    } else {
      base.forEach(pushUnique);
      incoming.forEach(pushUnique);
    }
    return out;
  }

  return {
    DEFAULT_TZ, SCHEMA_VERSION, CATEGORIES, PALETTE, ACHIEVEMENTS, LEVEL_TIERS,
    DASH_WIDGET_IDS, DASH_WIDGET_SIZES, DASH_PRESETS,
    localDate, parseYMD, addDays, diffDays, dow, isLeap, daysInYear, daysInMonth, yearOf, monthOf, ymd, yearDays, weekStartOf, weekDays, yearGrid,
    xpToAdvance, levelFromXP, cumulativeXPFor, titleKey, tierOfLevel,
    weeklyTargetOf, isScheduled, normalizeMonthDays, normalizeFrozenRanges, isFrozenOn, freezeHabit, unfreezeHabit, weekScheduledCount, monthScheduledCount, monthDoneCount, dayValue, targetOf, isDone, intensity, trackedFrom, expectedInRange, weekDoneCount, weekHit, streaks, habitStats, yearStats, compareYears, overallDay,
    planAward, planForHabitDate, reconcile, ledgerSummary, logBase, weekBase,
    validateHabit, autoXP, newHabit, newId, mergeById, parseQuickAdd, norm,
    normalizeHabitTime, sortHabits, reorderHabits, shiftHabit,
    normalizeVoiceTranscript, mergeVoiceText, nextVoiceLang, pickVoiceEngine, voiceErrorKey,
    autoProjectXP, newProject, validateProject, projectProgress, planForProject,
    analyticsRangeBounds, analyticsData, attributeStats, evaluateAchievements, planForAchievements,
    buildBackupJSON, parseBackupJSON, buildCSV,
    normalizeLinkUrl, validateSavedLink, newSavedLink,
    defaultDashLayout, normalizeDashLayout, presetDashLayout, activeDashPreset, computeDashSpans, reorderDashWidget, shiftDashWidget, resizeDashWidget,
  };
});
