/* LEVEL UP application: state, actions, events, boot. Rendering lives in views.js. */
(function () {
  'use strict';
  const LU = window.LU;
  const DHIKR = window.DHIKR;
  const App = (window.App = {});
  const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem('lu_' + k); localStorage.setItem('lu_' + k, v); } catch (e) { return null; } };
  const ACCENTS = {
    iris: { c1: '#4c5be0', c2: '#7182f4', text: '#8fa0ff' },
    mauve: { c1: '#7135c4', c2: '#9a5ee0', text: '#b794f4' },
    cobalt: { c1: '#14306e', c2: '#1e479e', text: '#5285e8' },
    ocean: { c1: '#2b6cb0', c2: '#4d92d6', text: '#73b4f0' },
    sage: { c1: '#287a66', c2: '#439c85', text: '#6cc2ac' },
    terracotta: { c1: '#ad4f54', c2: '#cf7460', text: '#e5958a' },
    graphite: { c1: '#94a3b8', c2: '#cbd5e1', text: '#e2e8f0' },
    emerald: { c1: '#34d399', c2: '#a3e635', text: '#34d399' },
  };
  const ACCENT_ALIASES = { violet: 'mauve', coral: 'terracotta', amber: 'terracotta', slate: 'graphite' };
  const validAccent = (v) => {
    if (ACCENTS[v]) return v;
    if (ACCENT_ALIASES[v]) return ACCENT_ALIASES[v];
    return 'iris';
  };
  const validGlow = (v) => {
    if (v === 'off') return 'off';
    if (v === 'full' || v === 'on') return 'full';
    return 'subtle';
  };
  const S = (App.S = {
    lang: pref('lang') || (/^ar/i.test(navigator.language || '') ? 'ar' : 'en'),
    theme: pref('theme') || 'dark',
    accent: validAccent(pref('accent')),
    glow: validGlow(pref('glow')),
    railCompact: pref('railCompact') !== '0',
    pfEditName: false,
    view: 'dashboard', hv: 'today', anRange: 'month', viewDate: null, year: null, month: null, weekAnchor: null, detailId: null, compareYear: null,
    dhikrSub: null, dhikr: DHIKR.createEmptyState(), dhikrUI: { slideDir: null },
    togetherCompId: null, togetherTab: 'boss',
    profile: {}, habits: [], projects: [], links: [], logs: {}, ledger: new Map(),
    loaded: { profile: false, habits: false, projects: false, links: false, logs: false, xp: false, dhikr: false }, slow: false, error: null, sheet: null, draft: null, projectDraft: null, linkDraft: null, showArchived: false, dashEdit: false, habitEdit: false, toasts: [],
    qaVoice: { status: 'idle', lang: 'mix', error: null, seconds: 0, cloudReady: false },
  });

  /* ------------------------------------------------------------- helpers */
  App.t = (k, v) => {
    const d = (window.I18N[S.lang] || {})[k] ?? window.I18N.en[k] ?? k;
    return v ? d.replace(/\{(\w+)\}/g, (_, n) => (v[n] != null ? v[n] : '')) : d;
  };
  App.tz = () => S.profile.timezone || LU.DEFAULT_TZ;
  App.wsd = () => (S.profile.weekStart != null ? S.profile.weekStart : 1);
  App.today = () => LU.localDate(new Date(), App.tz());
  App.ctx = () => ({ now: new Date(), tz: App.tz(), wsd: App.wsd(), today: App.today() });
  App.locale = () => (S.lang === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US');
  App.fmtNum = (n) => new Intl.NumberFormat(App.locale()).format(n);
  App.fmtDate = (d, o) => new Intl.DateTimeFormat(App.locale(), Object.assign({ timeZone: 'UTC' }, o)).format(new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10))));
  App.activeHabits = () => LU.sortHabits(S.habits.filter((h) => !h.archived));
  App.archivedHabits = () => S.habits.filter((h) => h.archived).sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || ''));
  App.habit = (id) => S.habits.find((h) => h.id === id);
  App.projectsSorted = () => [...S.projects].sort((a, b) => (b.order || 0) - (a.order || 0));
  App.project = (id) => S.projects.find((p) => p.id === id);
  App.linksSorted = () => [...S.links].sort((a, b) => (b.order || 0) - (a.order || 0));
  App.linkById = (id) => S.links.find((l) => l.id === id);
  App.ledgerList = () => [...S.ledger.values()];
  App.summary = () => LU.ledgerSummary(App.ledgerList(), App.today());
  App.defaults = () => Object.assign({ fitness: 25, knowledge: 15, other: 10, weeklyBonus: 50 }, S.profile.defaults || {});
  App.dashLayout = () => LU.normalizeDashLayout(S.profile && S.profile.dashLayout);
  App.entry = (hid, date) => (S.logs[hid] || {})[date];

  /* --------------------------------------------------------------- render */
  let raf = 0;
  App.render = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; window.V.render(); }); };
  App.ACCENTS = ACCENTS;
  App.accentHex = () => (ACCENTS[validAccent(S.accent)] || ACCENTS.iris).text;
  function applyPrefs() {
    const r = document.documentElement;
    S.accent = validAccent(S.accent);
    S.glow = validGlow(S.glow);
    r.lang = S.lang; r.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    r.dataset.theme = S.theme;
    r.dataset.accent = S.accent;
    r.dataset.glow = S.glow;
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = S.theme === 'light' ? '#edf2f8' : '#070b14';
    pref('lang', S.lang); pref('theme', S.theme); pref('accent', S.accent); pref('glow', S.glow);
  }
  App.applyPrefs = applyPrefs;

  /* ---------------------------------------------------------- navigation */
  const VIEWS = ['dashboard', 'habits', 'projects', 'links', 'dhikr', 'together', 'analytics', 'achievements', 'profile'];
  function route() {
    const h = (location.hash || '').replace(/^#/, '');
    if (h.startsWith('habit-')) { S.view = 'habits'; S.detailId = h.slice(6); S.dhikrSub = null; S.togetherCompId = null; S.year = S.year || +App.today().slice(0, 4); }
    else if (h === 'dhikr' || h.startsWith('dhikr-')) {
      S.view = 'dhikr'; S.detailId = null; S.togetherCompId = null;
      const sub = h.startsWith('dhikr-') ? h.slice(6) : null;
      S.dhikrSub = sub && (sub === 'sabhah' || DHIKR.getSection(sub)) ? sub : null;
    } else if (h.startsWith('together-join-')) {
      S.view = 'together'; S.detailId = null; S.dhikrSub = null; S.togetherCompId = null;
      const joinCode = decodeURIComponent(h.slice('together-join-'.length));
      if (joinCode && App.togetherOpenJoinModal) App.togetherOpenJoinModal(joinCode);
    } else if (h.startsWith('together-')) {
      const cid = decodeURIComponent(h.slice(9));
      S.view = 'together'; S.detailId = null; S.dhikrSub = null; S.togetherCompId = cid || null; S.togetherTab = 'boss';
      if (cid && window.TogetherStore) {
        window.TogetherStore.refreshCompetition(cid).then(() => App.render()).catch(() => {});
      }
    } else {
      S.detailId = null; S.dhikrSub = null; S.togetherCompId = null;
      S.pfEditName = false;
      S.view = VIEWS.includes(h) ? h : 'dashboard';
    }
    if (S.view !== 'dashboard') S.dashEdit = false;
    if (S.view !== 'habits') S.habitEdit = false;
    window.scrollTo(0, 0);
    if (window.V && typeof window.V.render === 'function') window.V.render();
    else App.render();
  }
  App.go = (v) => { if (location.hash.replace('#', '') === v) route(); else location.hash = v; };

  /* --------------------------------------------------------- sheets/toasts */
  App.openSheet = (type, props) => { abortQuickAI(); if (App.qaStopVoice) App.qaStopVoice(true); S.sheet = Object.assign({ type }, props || {}); window.V.renderSheet(); };
  App.closeSheetNow = () => { abortQuickAI(); if (App.qaStopVoice) App.qaStopVoice(true); S.sheet = null; S.draft = null; S.projectDraft = null; S.linkDraft = null; window.V.renderSheet(); };
  App.closeSheet = () => {
    abortQuickAI();
    if (App.qaStopVoice) App.qaStopVoice(true);
    const host = document.getElementById('overlay');
    if (window.LUMotion && host && host.firstElementChild && S.sheet) {
      window.LUMotion.animateSheetExit(host, App.closeSheetNow);
      return;
    }
    App.closeSheetNow();
  };
  App.refreshSheet = () => { if (S.sheet && ['day', 'overall'].includes(S.sheet.type)) window.V.renderSheet(true); };
  App.toast = (msg, kind) => {
    const id = Math.random().toString(36).slice(2);
    S.toasts.push({ id, msg, kind: kind || 'ok' }); window.V.renderToasts();
    setTimeout(() => { S.toasts = S.toasts.filter((x) => x.id !== id); window.V.renderToasts(); }, kind === 'error' ? 6000 : 3200);
  };
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  App.reduced = reduced;
  function floatXP(el, amount) {
    if (!el || reduced() || !amount) return;
    const r = el.getBoundingClientRect();
    const n = document.createElement('div');
    n.className = 'xp-float' + (amount < 0 ? ' neg' : '');
    n.textContent = (amount > 0 ? '+' : '') + App.fmtNum(amount) + ' XP';
    n.style.left = r.left + r.width / 2 + 'px'; n.style.top = r.top + 'px';
    document.body.appendChild(n); setTimeout(() => n.remove(), 1200);
  }
  App.floatXP = floatXP;

  /* ----------------------------------------------------------- core actions */
  // Every habit change is: write the day, then plan + write the idempotent ledger entries for it.
  App.setLog = async function (hid, date, value, sourceEl) {
    const h = App.habit(hid); if (!h) return;
    if (date > App.today()) { App.toast(App.t('err.future'), 'error'); return; }
    value = Math.max(0, Math.round(value * 100) / 100);
    const before = LU.levelFromXP(App.summary().total);
    const entry = value > 0 ? { v: value, t: h.tracking === 'completion' ? 1 : h.target, u: new Date().toISOString() } : { v: 0, u: new Date().toISOString() };
    S.logs[hid] = Object.assign({}, S.logs[hid]); S.logs[hid][date] = entry;
    const plan = LU.planForHabitDate(h, S.logs[hid], date, (k) => S.ledger.get(k), App.ctx());
    plan.forEach((e) => S.ledger.set(e.key, e));
    const gained = plan.reduce((a, e) => a + e.amount, 0);
    const after = LU.levelFromXP(App.summary().total);
    const achEntries = App.syncAchievements(false);
    const afterAch = LU.levelFromXP(App.summary().total);
    App.render(); App.refreshSheet();
    if (value > 0 && sourceEl && window.LUMotion) window.LUMotion.pulseComplete(sourceEl);
    if (gained && sourceEl) floatXP(sourceEl, gained);
    if (navigator.vibrate && value > 0 && !reduced()) try { navigator.vibrate(12); } catch (e) { /* ignore */ }
    const bonus = plan.find((e) => e.type === 'bonus');
    if (bonus) App.toast(App.t('toast.weekly', { name: h.name, xp: bonus.amount }), 'win');
    if (afterAch.level > before.level) setTimeout(() => App.openSheet('levelup', { level: afterAch.level, total: afterAch.total }), reduced() ? 0 : 450);
    try { await Promise.all([window.Store.setDay(hid, date, entry), ...plan.map((e) => window.Store.putLedger(e)), ...achEntries.map((e) => window.Store.putLedger(e))]); }
    catch (e) { App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error'); }
    if (App.togetherSyncAll) App.togetherSyncAll().catch(() => {});
  };
  App.toggleDay = (hid, date, el) => {
    const h = App.habit(hid); const e = App.entry(hid, date);
    const done = LU.isDone(h, e);
    if (h.tracking === 'completion') return App.setLog(hid, date, done ? 0 : 1, el);
    return App.setLog(hid, date, done ? 0 : h.target || 1, el);
  };

  App.newDraft = (base) => {
    const draft = Object.assign({ mode: 'new', name: '', description: '', reminder: '', tracking: 'completion', target: 1, unit: '', frequency: 'daily', weekdays: [1, 2, 3, 4, 5], monthDays: [1], weeklyTarget: 3, category: 'discipline', color: LU.CATEGORIES.discipline.color, icon: 'flame', startDate: App.today(), colorTouched: false, iconTouched: false }, base || {});
    const reward = LU.autoXP(draft);
    draft.xp = reward.xp; draft.weeklyBonus = reward.weeklyBonus;
    return draft;
  };
  App.draftFromParse = (p) => {
    return App.newDraft({ name: p.title, reminder: p.reminder || '', tracking: p.tracking, target: p.target, unit: p.unit, frequency: p.frequency, weekdays: p.weekdays && p.weekdays.length ? p.weekdays : [1, 2, 3, 4, 5], weeklyTarget: p.weeklyTarget || 3, category: p.category, color: LU.CATEGORIES[p.category].color, icon: LU.CATEGORIES[p.category].icon });
  };
  let draftSaving = false;
  App.saveDraft = async function () {
    if (draftSaving) return;
    const d = S.draft; if (!d) return;
    const now = new Date();
    const base = d.mode === 'edit' ? App.habit(d.id) : null;
    const h = LU.newHabit(Object.assign({}, base || {}, d, { startDate: base ? base.startDate : d.startDate, createdAt: base ? base.createdAt : undefined, order: base ? base.order : undefined, archived: base ? base.archived : false, archivedAt: base ? base.archivedAt : null }), now, App.tz());
    const errs = LU.validateHabit(h);
    if (errs.length) { window.V.formErrors(errs); return; }
    draftSaving = true;
    const prevHabits = S.habits;
    const prevLedger = new Map(S.ledger);
    const i = S.habits.findIndex((x) => x.id === h.id);
    S.habits = i >= 0 ? S.habits.map((x, idx) => (idx === i ? h : x)) : LU.mergeById(S.habits, [h]);
    const achEntries = App.syncAchievements(true);
    try {
      await Promise.all([window.Store.saveHabit(h), ...achEntries.map((e) => window.Store.putLedger(e))]);
      achEntries.forEach((e) => App.toast(App.t('ach.toast', { name: App.t('ach.' + e.sourceId + '.t'), xp: e.amount }), 'win'));
      App.closeSheet(); App.render();
      App.toast(App.t(base ? 'toast.updated' : 'toast.created', { name: h.name }), 'win');
    } catch (e) {
      S.habits = prevHabits;
      S.ledger = prevLedger;
      App.render();
      App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error');
    } finally {
      draftSaving = false;
    }
  };
  App.syncAchievements = function (silent) {
    const achs = LU.evaluateAchievements(S.habits, S.logs, S.projects, App.ledgerList(), App.ctx());
    const entries = LU.planForAchievements(achs, (k) => S.ledger.get(k), App.ctx());
    entries.forEach((e) => {
      S.ledger.set(e.key, e);
      if (!silent) App.toast(App.t('ach.toast', { name: App.t('ach.' + e.sourceId + '.t'), xp: e.amount }), 'win');
    });
    return entries;
  };
  App.newProjectDraft = (base) => {
    const d = Object.assign({ mode: 'new', title: '', description: '', category: 'productivity', color: LU.CATEGORIES.productivity.color, icon: 'projects', tasks: [{ id: LU.newId('t'), title: '', done: false }], colorTouched: false, iconTouched: false }, base || {});
    const reward = LU.autoProjectXP(d.tasks.length || 1, d.category);
    d.taskXP = reward.taskXP; d.completionBonus = reward.completionBonus;
    return d;
  };
  App.projectDraftFromParse = (p) => {
    const cat = LU.CATEGORIES[p.category] ? p.category : 'productivity';
    const tasks = p.tasks && p.tasks.length ? p.tasks.map((tk, i) => ({ id: LU.newId('t') + i, title: tk.title, done: false })) : Array.from({ length: Math.min(30, Math.max(1, p.count || 1)) }, (_, i) => ({ id: LU.newId('t') + i, title: (p.noun || 'Step') + ' ' + (i + 1), done: false }));
    return App.newProjectDraft({ title: p.title || '', category: cat, color: LU.CATEGORIES[cat].color, icon: LU.CATEGORIES[cat].icon, tasks });
  };
  let projDraftSaving = false;
  App.saveProjectDraft = async function () {
    if (projDraftSaving) return;
    const d = S.projectDraft; if (!d) return;
    const now = new Date();
    const base = d.mode === 'edit' ? App.project(d.id) : null;
    const pr = LU.newProject(Object.assign({}, base || {}, d, { createdAt: base ? base.createdAt : undefined, order: base ? base.order : undefined }), now, App.tz());
    const errs = LU.validateProject(pr);
    if (errs.length) { window.V.formErrors(errs); return; }
    projDraftSaving = true;
    const prevProjects = S.projects;
    const prevLedger = new Map(S.ledger);
    const i = S.projects.findIndex((x) => x.id === pr.id);
    S.projects = i >= 0 ? S.projects.map((x, idx) => (idx === i ? pr : x)) : LU.mergeById(S.projects, [pr]);
    const achEntries = App.syncAchievements(true);
    try {
      await Promise.all([window.Store.saveProject(pr), ...achEntries.map((e) => window.Store.putLedger(e))]);
      achEntries.forEach((e) => App.toast(App.t('ach.toast', { name: App.t('ach.' + e.sourceId + '.t'), xp: e.amount }), 'win'));
      App.closeSheet();
      if (S.view !== 'projects') App.go('projects'); else App.render();
      App.toast(App.t(base ? 'pr.toastUpdated' : 'pr.toastCreated', { name: pr.title }), 'win');
    } catch (e) {
      S.projects = prevProjects;
      S.ledger = prevLedger;
      App.render();
      App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error');
    } finally {
      projDraftSaving = false;
    }
  };
  App.toggleProjectTask = async function (pid, tid, sourceEl) {
    const pr = App.project(pid); if (!pr) return;
    const before = LU.levelFromXP(App.summary().total);
    const today = App.today();
    const tasks = pr.tasks.map((tk) => tk.id === tid ? Object.assign({}, tk, { done: !tk.done, doneAt: !tk.done ? today : null }) : tk);
    const npr = Object.assign({}, pr, { tasks });
    S.projects = S.projects.map((x) => (x.id === pid ? npr : x));
    const plan = LU.planForProject(npr, (k) => S.ledger.get(k), App.ctx());
    plan.forEach((e) => S.ledger.set(e.key, e));
    const gained = plan.reduce((a, e) => a + e.amount, 0);
    const achEntries = App.syncAchievements(false);
    const after = LU.levelFromXP(App.summary().total);
    App.render();
    if (gained > 0 && sourceEl && window.LUMotion) window.LUMotion.pulseComplete(sourceEl);
    if (gained && sourceEl) floatXP(sourceEl, gained);
    const cp = plan.find((e) => e.source === 'project_bonus');
    if (cp) App.toast(App.t('pr.toastCompleted', { name: npr.title, xp: cp.amount }), 'win');
    if (after.level > before.level) setTimeout(() => App.openSheet('levelup', { level: after.level, total: after.total }), reduced() ? 0 : 450);
    try { await Promise.all([window.Store.saveProject(npr), ...plan.map((e) => window.Store.putLedger(e)), ...achEntries.map((e) => window.Store.putLedger(e))]); }
    catch (e) { App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error'); }
    if (App.togetherSyncAll) App.togetherSyncAll().catch(() => {});
  };
  App.addProjectTask = async function (pid, title) {
    const pr = App.project(pid); const clean = String(title || '').trim(); if (!pr || !clean) return;
    const tasks = [...pr.tasks, { id: LU.newId('t'), title: clean, done: false, doneAt: null }];
    const reward = LU.autoProjectXP(tasks.length, pr.category);
    const npr = Object.assign({}, pr, { tasks, taskXP: reward.taskXP, completionBonus: reward.completionBonus });
    S.projects = S.projects.map((x) => (x.id === pid ? npr : x));
    const plan = LU.planForProject(npr, (k) => S.ledger.get(k), App.ctx());
    plan.forEach((e) => S.ledger.set(e.key, e));
    App.render();
    try { await Promise.all([window.Store.saveProject(npr), ...plan.map((e) => window.Store.putLedger(e))]); }
    catch (e) { App.toast(App.t('err.save'), 'error'); }
  };
  App.removeProjectTask = async function (pid, tid) {
    const pr = App.project(pid); if (!pr || pr.tasks.length <= 1) return;
    const tasks = pr.tasks.filter((tk) => tk.id !== tid);
    const reward = LU.autoProjectXP(tasks.length, pr.category);
    const npr = Object.assign({}, pr, { tasks, taskXP: reward.taskXP, completionBonus: reward.completionBonus });
    S.projects = S.projects.map((x) => (x.id === pid ? npr : x));
    const plan = LU.planForProject(npr, (k) => S.ledger.get(k), App.ctx());
    plan.forEach((e) => S.ledger.set(e.key, e));
    App.render();
    try { await Promise.all([window.Store.saveProject(npr), ...plan.map((e) => window.Store.putLedger(e))]); }
    catch (e) { App.toast(App.t('err.save'), 'error'); }
  };
  App.deleteProject = async function (pid) {
    S.projects = S.projects.filter((x) => x.id !== pid);
    App.closeSheet(); App.render();
    try { await window.Store.deleteProject(pid); } catch (e) { App.toast(App.t('err.save'), 'error'); }
  };
  App.addSavedLink = async function (urlRaw, titleRaw) {
    const errs = LU.validateSavedLink({ url: urlRaw });
    const errEl = document.getElementById('lk-add-err');
    if (errs.length) {
      if (errEl) errEl.textContent = App.t('lk.errUrl');
      return false;
    }
    if (errEl) errEl.textContent = '';
    const lk = LU.newSavedLink({ url: urlRaw, title: titleRaw }, new Date());
    S.links = [lk, ...S.links];
    const urlInp = document.getElementById('lk-url');
    const titleInp = document.getElementById('lk-title');
    if (urlInp) urlInp.value = '';
    if (titleInp) titleInp.value = '';
    App.render();
    App.toast(App.t('lk.toastSaved'), 'win');
    try { await window.Store.saveLink(lk); }
    catch (e) { App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error'); }
    return true;
  };
  App.toggleSavedLink = async function (id) {
    const cur = App.linkById(id); if (!cur) return;
    const now = new Date();
    const done = !cur.done;
    const next = Object.assign({}, cur, { done, doneAt: done ? now.toISOString() : null, updatedAt: now.toISOString() });
    S.links = S.links.map((x) => (x.id === id ? next : x));
    App.render();
    try { await window.Store.saveLink(next); }
    catch (e) { App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error'); }
  };
  App.openEditLink = function (id) {
    const cur = App.linkById(id); if (!cur) return;
    S.linkDraft = { id: cur.id, url: cur.url || '', title: cur.title || '' };
    App.openSheet('linkform');
  };
  let linkDraftSaving = false;
  App.saveLinkDraft = async function () {
    if (linkDraftSaving) return;
    const d = S.linkDraft; if (!d) return;
    const errs = LU.validateSavedLink(d);
    if (errs.length) { window.V.formErrors(errs); return; }
    const cur = App.linkById(d.id); if (!cur) return;
    linkDraftSaving = true;
    const next = LU.newSavedLink(Object.assign({}, cur, { url: d.url, title: d.title }), new Date());
    S.links = S.links.map((x) => (x.id === next.id ? next : x));
    App.closeSheet();
    App.render();
    App.toast(App.t('lk.toastUpdated'), 'win');
    try { await window.Store.saveLink(next); }
    catch (e) { App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error'); }
    finally { linkDraftSaving = false; }
  };
  App.deleteSavedLink = async function (id) {
    S.links = S.links.filter((x) => x.id !== id);
    App.render();
    App.toast(App.t('lk.toastDeleted'));
    try { await window.Store.deleteLink(id); }
    catch (e) { App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error'); }
  };
  function downloadFile(name, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  App.exportJSON = function () {
    const json = LU.buildBackupJSON({ profile: S.profile, habits: S.habits, projects: S.projects, links: S.links, logs: S.logs, ledger: App.ledgerList(), dhikr: S.dhikr });
    downloadFile('level-up-backup-' + App.today() + '.json', json, 'application/json');
    App.toast(App.t('p.exported'), 'win');
  };
  App.exportCSV = function () {
    const csv = LU.buildCSV(S.habits, S.logs, S.projects, DHIKR.buildDhikrCSVRows(S.dhikr));
    downloadFile('level-up-export-' + App.today() + '.csv', csv, 'text/csv;charset=utf-8');
    App.toast(App.t('p.exported'), 'win');
  };
  App.importJSON = async function (file) {
    if (!file) return;
    try {
      const text = await file.text();
      const data = LU.parseBackupJSON(text);
      S.profile = Object.assign({}, S.profile, data.profile);
      if (data.profile.lang) S.lang = data.profile.lang;
      if (data.profile.theme) S.theme = data.profile.theme;
      if (data.profile.accent) S.accent = validAccent(data.profile.accent);
      if (data.profile.glow) S.glow = validGlow(data.profile.glow);
      applyPrefs();
      S.habits = data.habits;
      S.projects = data.projects;
      S.links = (data.links || []).filter((lk) => lk && LU.normalizeLinkUrl(lk.url)).map((lk) => LU.newSavedLink(lk, new Date()));
      S.logs = data.logs;
      if (data.dhikr) S.dhikr = DHIKR.normalizeState(data.dhikr);
      const m = new Map(); for (const e of data.ledger) if (e && e.key) m.set(e.key, e); S.ledger = m;
      const writes = [window.Store.saveProfile(S.profile), ...S.habits.map((h) => window.Store.saveHabit(h)), ...S.projects.map((pr) => window.Store.saveProject(pr)), ...S.links.map((lk) => window.Store.saveLink(lk))];
      if (data.dhikr) writes.push(persistDhikr(S.dhikr));
      for (const hid in S.logs) for (const d in S.logs[hid]) writes.push(window.Store.setDay(hid, d, S.logs[hid][d]));
      for (const e of App.ledgerList()) writes.push(window.Store.putLedger(e));
      App.render();
      App.toast(App.t('p.importOk'), 'win');
      await Promise.all(writes);
    } catch (e) { App.toast(App.t('p.importErr'), 'error'); }
  };
  App.setArchived = async function (id, flag) {
    const h = App.habit(id); if (!h) return;
    const nh = Object.assign({}, h, { archived: flag, archivedAt: flag ? new Date().toISOString() : null, archivedDate: flag ? App.today() : null });
    S.habits = S.habits.map((x) => (x.id === id ? nh : x)); App.closeSheet(); App.render();
    if (flag && S.detailId === id) App.go('habits');
    App.toast(App.t(flag ? 'toast.archived' : 'toast.restored', { name: h.name }));
    try { await window.Store.saveHabit(nh); } catch (e) { App.toast(App.t('err.save'), 'error'); }
  };
  App.deleteHabit = async function (id) {
    const h = App.habit(id); if (!h) { App.closeSheet(); return; }
    const prevHabits = S.habits;
    const prevLog = S.logs[id];
    const years = [...new Set(Object.keys(prevLog || {}).map((d) => +d.slice(0, 4)).filter((y) => Number.isInteger(y) && y >= 1970 && y <= 2200))];
    S.habits = S.habits.filter((x) => x.id !== id);
    delete S.logs[id];
    App.closeSheet();
    if (S.detailId === id) { S.detailId = null; App.go('habits'); } else { App.render(); }
    App.toast(App.t('toast.deleted', { name: h.name }));
    try {
      await window.Store.deleteHabit(id, years);
    } catch (e) {
      S.habits = prevHabits;
      if (prevLog !== undefined) S.logs[id] = prevLog;
      App.render();
      App.toast(App.t('err.save'), 'error');
    }
  };
  App.setFrozen = async function (id, flag) {
    const h = App.habit(id); if (!h || h.archived) return;
    const nh = flag ? LU.freezeHabit(h, App.today()) : LU.unfreezeHabit(h, App.today());
    if (nh === h) { App.closeSheet(); return; }
    S.habits = S.habits.map((x) => (x.id === id ? nh : x)); App.closeSheet(); App.render();
    App.toast(App.t(flag ? 'toast.frozen' : 'toast.unfrozen', { name: h.name }));
    try {
      await window.Store.saveHabit(nh);
    } catch (e) {
      S.habits = S.habits.map((x) => (x.id === id ? h : x));
      App.render();
      App.toast(App.t('err.save'), 'error');
    }
  };
  App.saveProfile = async function (patch) {
    S.profile = Object.assign({}, S.profile, patch);
    if (patch.lang) S.lang = patch.lang;
    if (patch.theme) S.theme = patch.theme;
    if (patch.accent) S.accent = validAccent(patch.accent);
    if (patch.glow) S.glow = validGlow(patch.glow);
    applyPrefs(); App.render();
    try { await window.Store.saveProfile(patch); } catch (e) { App.toast(App.t('err.save'), 'error'); }
    if (patch && patch.displayName != null && App.togetherSyncAll) App.togetherSyncAll().catch(() => {});
  };
  function snapshotDashRects() {
    const map = new Map();
    document.querySelectorAll('.dash-w[data-wid]').forEach((el) => {
      map.set(el.dataset.wid, el.getBoundingClientRect());
    });
    return map;
  }
  function playDashFLIP(prev) {
    if (reduced() || !prev || !prev.size) return;
    requestAnimationFrame(() => {
      document.querySelectorAll('.dash-w[data-wid]').forEach((el) => {
        const oldR = prev.get(el.dataset.wid);
        if (!oldR) return;
        const newR = el.getBoundingClientRect();
        const dx = oldR.left - newR.left;
        const dy = oldR.top - newR.top;
        const sx = newR.width ? oldR.width / newR.width : 1;
        const sy = newR.height ? oldR.height / newR.height : 1;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02) return;
        el.style.transition = 'none';
        el.style.transformOrigin = 'top left';
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`;
        void el.offsetWidth;
        el.style.transition = 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = '';
        setTimeout(() => {
          el.style.transition = '';
          el.style.transformOrigin = '';
        }, 320);
      });
    });
  }
  async function commitDashLayout(next) {
    const prev = snapshotDashRects();
    const res = App.saveProfile({ dashLayout: next });
    playDashFLIP(prev);
    return res;
  }
  App.setDashEdit = function (flag) {
    const prev = snapshotDashRects();
    S.dashEdit = !!flag;
    App.render();
    playDashFLIP(prev);
  };
  App.resizeDashWidget = function (id, size) {
    const next = LU.resizeDashWidget(App.dashLayout(), id, size);
    return commitDashLayout(next);
  };
  App.moveDashWidget = function (id, delta) {
    const vis = [...document.querySelectorAll('.dash-w[data-wid]')].map((el) => el.dataset.wid);
    const next = LU.shiftDashWidget(App.dashLayout(), id, delta, vis);
    return commitDashLayout(next);
  };
  App.reorderDashWidget = function (fromId, toId) {
    if (!fromId || !toId || fromId === toId) return Promise.resolve();
    const next = LU.reorderDashWidget(App.dashLayout(), fromId, toId);
    return commitDashLayout(next);
  };
  App.applyDashPreset = function (key) {
    return commitDashLayout(LU.presetDashLayout(key));
  };
  App.resetDashLayout = function () {
    App.toast(App.t('d.toastLayoutReset'));
    return commitDashLayout(LU.defaultDashLayout());
  };
  App.setHabitEdit = function (flag) {
    S.habitEdit = !!flag;
    App.render();
  };
  async function commitHabitOrder(res) {
    if (!res || !res.changed.length) return;
    S.habits = res.habits;
    App.render();
    try {
      await Promise.all(res.changed.map((h) => window.Store.saveHabit(h)));
    } catch (e) {
      App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error');
    }
  }
  function fullHabitBaseOrder(scopeIds) {
    const allIds = App.activeHabits().map((h) => h.id);
    if (!Array.isArray(scopeIds) || !scopeIds.length) return allIds;
    const seen = new Set(scopeIds);
    return [...scopeIds, ...allIds.filter((id) => !seen.has(id))];
  }
  App.reorderHabit = function (fromId, toId, scopeIds) {
    if (!fromId || !toId || fromId === toId) return Promise.resolve();
    const res = LU.reorderHabits(S.habits, fromId, toId, fullHabitBaseOrder(scopeIds));
    return commitHabitOrder(res);
  };
  App.moveHabit = function (id, delta, listEl) {
    const scope = listEl
      ? [...listEl.querySelectorAll('.hrow[data-hrow]')].map((el) => el.dataset.hrow)
      : App.activeHabits().map((h) => h.id);
    const pos = scope.indexOf(id);
    const d = Number(delta) < 0 ? -1 : Number(delta) > 0 ? 1 : 0;
    if (pos < 0 || !d) return Promise.resolve();
    const targetId = scope[pos + d];
    if (!targetId) return Promise.resolve();
    const res = LU.reorderHabits(S.habits, id, targetId, fullHabitBaseOrder(scope));
    return commitHabitOrder(res);
  };

  /* ------------------------------------------------------------ data load */
  let firstReconcile = false;
  function maybeReconcile() {
    if (firstReconcile || !Object.values(S.loaded).every(Boolean) || window.Store.readOnly) return;
    firstReconcile = true;
    const achs = LU.evaluateAchievements(S.habits, S.logs, S.projects, App.ledgerList(), App.ctx());
    const fix = LU.reconcile(S.habits, S.logs, (k) => S.ledger.get(k), App.ctx(), App.ledgerList(), S.projects, achs);
    if (!fix.length) return;
    fix.forEach((e) => S.ledger.set(e.key, e)); App.render();
    Promise.all(fix.map((e) => window.Store.putLedger(e))).catch(() => {});
  }
  function onLoaded(name) {
    S.loaded[name] = true;
    if (Object.values(S.loaded).every(Boolean)) {
      S.slow = false;
      if (App.togetherSyncAll) App.togetherSyncAll().catch(() => {});
    }
    maybeReconcile();
    App.render();
  }
  let slowTimer = 0;
  function resetSlowTimer() {
    if (slowTimer) clearTimeout(slowTimer);
    slowTimer = setTimeout(() => { if (!Object.values(S.loaded).every(Boolean)) { S.slow = true; App.render(); } }, 10000);
  }
  function subscribePersonalStore() {
    resetSlowTimer();
    window.Store.subscribe({
      profile(d) {
        S.profile = d || {};
        if (d) { if (d.lang) S.lang = d.lang; if (d.theme) S.theme = d.theme; if (d.accent) S.accent = validAccent(d.accent); if (d.glow) S.glow = validGlow(d.glow); applyPrefs(); }
        else if (!S.loaded.profile && !window.Store.readOnly) {
          const init = { schema: LU.SCHEMA_VERSION, createdAt: new Date().toISOString(), timezone: LU.DEFAULT_TZ, weekStart: 1, lang: S.lang, theme: S.theme, accent: S.accent, glow: S.glow };
          S.profile = init; window.Store.saveProfile(init).catch(() => {});
        }
        onLoaded('profile');
      },
      habits(list) { S.habits = LU.mergeById([], list); onLoaded('habits'); },
      projects(list) { S.projects = LU.mergeById([], list); onLoaded('projects'); },
      links(list) { S.links = LU.mergeById([], Array.isArray(list) ? list : []); onLoaded('links'); },
      logs(docs) { const m = {}; for (const d of docs) { m[d.habitId] = Object.assign(m[d.habitId] || {}, d.days || {}); } S.logs = m; onLoaded('logs'); App.refreshSheet(); },
      xp(docs) { const m = new Map(); for (const d of docs) for (const k in d.entries || {}) m.set(k, d.entries[k]); S.ledger = m; onLoaded('xp'); App.refreshSheet(); },
      dhikr(d) {
        if (S.loaded.dhikr) {
          if (dhikrPendingWrites > 0) return;
          if (d && d.updatedAt && S.dhikr && S.dhikr.updatedAt && d.updatedAt < S.dhikr.updatedAt) return;
        }
        S.dhikr = DHIKR.normalizeState(d);
        onLoaded('dhikr');
      },
      error(e) { S.error = e; App.render(); },
    });
  }
  App.rebindStore = async function (fbUser) {
    const targetUid = fbUser && fbUser.uid ? fbUser.uid : null;
    const curUid = window.Store.cloudProvider === 'firebase' ? window.Store.uid : null;
    if (targetUid && curUid === targetUid) return;
    if (!targetUid && window.Store.mode === 'memory') return;
    firstReconcile = false;
    S.error = null;
    S.slow = false;
    S.loaded = { profile: false, habits: false, projects: false, links: false, logs: false, xp: false, dhikr: false };
    S.profile = {};
    S.habits = [];
    S.projects = [];
    S.links = [];
    S.logs = {};
    S.ledger = new Map();
    S.dhikr = DHIKR.createEmptyState();
    if (targetUid) {
      S.mode = window.Store.switchToFirebase(targetUid);
    } else {
      S.mode = await window.Store.switchToMemory();
    }
    subscribePersonalStore();
    App.render();
  };
  async function boot() {
    applyPrefs();
    const bootInvite = window.TOGETHER ? window.TOGETHER.parseInviteCode(location.search, location.hash) : null;
    if (bootInvite && location.search && history.replaceState) {
      try { history.replaceState(null, '', location.pathname + (location.hash || '#together')); } catch (e) { /* ignore */ }
    }
    fetch('api/transcribe/status').then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && S.qaVoice) S.qaVoice.cloudReady = !!d.cloudReady; }).catch(() => {});
    const mode = await window.Store.init();
    S.mode = mode;
    subscribePersonalStore();
    if (window.LUFirebase && typeof window.LUFirebase.onAuthChange === 'function') {
      let skipInitialAuth = true;
      window.LUFirebase.onAuthChange((u) => {
        if (skipInitialAuth) { skipInitialAuth = false; return; }
        if (window.TogetherStore && window.TogetherStore._authBusy) return;
        const curUid = window.Store.cloudProvider === 'firebase' ? window.Store.uid : null;
        const nextUid = u && u.uid ? u.uid : null;
        if (nextUid !== curUid) {
          App.rebindStore(u || null).catch(() => {});
        }
      });
    }
    if (window.TogetherStore) {
      await window.TogetherStore.init();
      window.TogetherStore.subscribe((ev) => {
        if (ev && ev.event === 'cheer:sent' && ev.extra && ev.extra.toUid === window.TogetherStore.actor().uid) {
          const cid = ev.extra.cheerId;
          const meta = (window.TOGETHER && window.TOGETHER.PREDEFINED_CHEERS || []).find((x) => x.id === cid);
          const msg = meta ? (S.lang === 'ar' ? meta.ar : meta.en) : cid;
          const b = ev.extra.compId ? window.TogetherStore.getBundle(ev.extra.compId) : null;
          const sender = b && (b.feeds || []).find((f) => f.userId === ev.extra.fromUid);
          App.toast(App.t('tg.cheerFrom', { from: (sender && sender.displayName) || 'Friend', msg }), 'win');
        }
        if (S.view === 'together' || S.view === 'dashboard' || S.view === 'habits') App.render();
      });
    }
    window.addEventListener('hashchange', route);
    route();
    if (bootInvite && App.togetherOpenJoinModal) {
      App.go('together');
      App.togetherOpenJoinModal(bootInvite);
    }
    let last = App.today();
    setInterval(() => { const t = App.today(); if (t !== last) { last = t; S.viewDate = null; App.render(); } }, 30000);
    setInterval(() => {
      if (S.view !== 'together' || !S.togetherCompId || S.togetherTab !== 'room' || !window.TogetherStore || !window.TOGETHER) return;
      const b = window.TogetherStore.getBundle(S.togetherCompId);
      if (!b || !b.studyRoom) return;
      const st = window.TOGETHER.studyRoomStateAt(b.studyRoom, Date.now());
      const cl = document.getElementById('tg-room-clock');
      const ph = document.getElementById('tg-room-phase');
      const arc = document.getElementById('tg-room-arc');
      if (cl) {
        const s = Math.max(0, Math.floor(st.remainingSec || 0));
        cl.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      }
      if (ph) {
        const pKey = st.phase === 'studying' || st.phase === 'break' ? st.phase : 'idle';
        ph.textContent = App.t('tg.roomPhase.' + pKey);
      }
      if (arc) {
        const C = 2 * Math.PI * 76;
        arc.setAttribute('stroke-dashoffset', String(C * (1 - Math.min(1, Math.max(0, st.progressPct)))));
      }
    }, 1000);
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (S.sheet) App.closeSheet();
        else if (S.dashEdit) App.setDashEdit(false);
        else if (S.habitEdit) App.setHabitEdit(false);
      }
    });
  }

  /* --------------------------------------------------------- global events */
  let tipEl;
  function hideTip() { if (tipEl) tipEl.classList.remove('on'); }
  function showTip(el, x, y) {
    const side = el.getAttribute('data-tip-side');
    if (side === 'end' && !el.closest('.app.rail-compact')) return;
    const text = el.getAttribute('data-tip'); if (!text) return;
    if (!tipEl) { tipEl = document.getElementById('tip'); }
    tipEl.textContent = text; tipEl.classList.add('on');
    const r = tipEl.getBoundingClientRect();
    if (side === 'end') {
      const er = el.getBoundingClientRect();
      const rtl = document.documentElement.dir === 'rtl';
      const left = rtl ? Math.max(8, er.left - r.width - 20) : Math.min(window.innerWidth - r.width - 8, er.right + 20);
      const top = Math.min(window.innerHeight - r.height - 8, Math.max(8, er.top + (er.height - r.height) / 2));
      tipEl.style.left = left + 'px'; tipEl.style.top = top + 'px';
      return;
    }
    const left = Math.min(window.innerWidth - r.width - 8, Math.max(8, x - r.width / 2));
    tipEl.style.left = left + 'px'; tipEl.style.top = Math.max(8, y - r.height - 12) + 'px';
  }
  document.addEventListener('pointerover', (e) => { const el = e.target.closest && e.target.closest('[data-tip]'); if (el && e.pointerType !== 'touch') { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } });
  document.addEventListener('pointerout', (e) => { if (tipEl && e.target.closest && e.target.closest('[data-tip]')) hideTip(); });
  document.addEventListener('focusin', (e) => { const el = e.target.closest && e.target.closest('[data-tip-side="end"]'); if (el && el.matches(':focus-visible')) { const r = el.getBoundingClientRect(); showTip(el, r.left + r.width / 2, r.top); } });
  document.addEventListener('focusout', (e) => { if (tipEl && e.target.closest && e.target.closest('[data-tip-side="end"]')) hideTip(); });
  document.addEventListener('click', (e) => { if (tipEl && e.target.closest && e.target.closest('[data-tip-side="end"]')) hideTip(); }, true);
  document.addEventListener('scroll', hideTip, true);

  /* --------------------------------------- Dashboard widget drag & hold */
  let dashDrag = null;
  let dashHoldTimer = 0;
  let dashSuppressClickUntil = 0;
  function clearDashHold() { if (dashHoldTimer) { clearTimeout(dashHoldTimer); dashHoldTimer = 0; } }
  function cleanupDashDrag() {
    clearDashHold();
    if (!dashDrag) return;
    document.querySelectorAll('.dash-w.dragging, .dash-w.drop-over').forEach((n) => n.classList.remove('dragging', 'drop-over'));
    if (dashDrag.ghost) dashDrag.ghost.remove();
    dashDrag = null;
  }
  document.addEventListener('pointerdown', (e) => {
    if (S.view !== 'dashboard' || S.sheet) return;
    if (e.button && e.button !== 0) return;
    const widget = e.target.closest && e.target.closest('.dash-w[data-wid]');
    if (!widget) return;
    const id = widget.dataset.wid;
    if (S.dashEdit) {
      if (e.target.closest('button, a, input, select, textarea')) return;
      if (e.pointerType === 'touch' && !e.target.closest('.w-drag')) return;
      dashDrag = { id, startX: e.clientX, startY: e.clientY, active: false, overId: null, srcEl: widget, ghost: null };
      return;
    }
    if (e.target.closest('button, a, input, select, textarea, [data-act]')) return;
    const sx = e.clientX, sy = e.clientY;
    dashDrag = { id, startX: sx, startY: sy, holdOnly: true };
    clearDashHold();
    dashHoldTimer = setTimeout(() => {
      dashHoldTimer = 0;
      dashDrag = null;
      dashSuppressClickUntil = Date.now() + 450;
      if (navigator.vibrate) try { navigator.vibrate(12); } catch (err) { /* ignore */ }
      App.setDashEdit(true);
    }, 520);
  });
  window.addEventListener('pointermove', (e) => {
    if (!dashDrag) return;
    const dx = e.clientX - dashDrag.startX;
    const dy = e.clientY - dashDrag.startY;
    if (dashDrag.holdOnly) {
      if (Math.hypot(dx, dy) > 8) { clearDashHold(); dashDrag = null; }
      return;
    }
    if (!dashDrag.active) {
      if (Math.hypot(dx, dy) < 6) return;
      dashDrag.active = true;
      dashDrag.srcEl.classList.add('dragging');
      const r = dashDrag.srcEl.getBoundingClientRect();
      const g = dashDrag.srcEl.cloneNode(true);
      g.classList.add('w-drag-ghost');
      g.classList.remove('dragging');
      g.style.width = r.width + 'px';
      g.style.height = Math.min(r.height, 260) + 'px';
      g.style.left = r.left + 'px';
      g.style.top = r.top + 'px';
      dashDrag.offX = dashDrag.startX - r.left;
      dashDrag.offY = dashDrag.startY - r.top;
      document.body.appendChild(g);
      dashDrag.ghost = g;
    }
    if (dashDrag.ghost) {
      dashDrag.ghost.style.left = (e.clientX - dashDrag.offX) + 'px';
      dashDrag.ghost.style.top = (e.clientY - dashDrag.offY) + 'px';
    }
    const els = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : [];
    let over = null;
    for (const node of els) {
      if (dashDrag.ghost && (node === dashDrag.ghost || dashDrag.ghost.contains(node))) continue;
      const w = node.closest && node.closest('.dash-w[data-wid]');
      if (w) { over = w; break; }
    }
    const overId = over ? over.dataset.wid : null;
    if (overId !== dashDrag.overId) {
      document.querySelectorAll('.dash-w.drop-over').forEach((n) => n.classList.remove('drop-over'));
      if (over && overId !== dashDrag.id) over.classList.add('drop-over');
      dashDrag.overId = overId;
    }
  });
  window.addEventListener('pointerup', () => {
    if (!dashDrag) { clearDashHold(); return; }
    const d = dashDrag;
    cleanupDashDrag();
    if (d.active) {
      dashSuppressClickUntil = Date.now() + 250;
      if (d.overId && d.overId !== d.id) App.reorderDashWidget(d.id, d.overId);
    }
  });
  window.addEventListener('pointercancel', cleanupDashDrag);

  /* --------------------------------------- Habit row drag & drop reorder */
  let habitDrag = null;
  function cleanupHabitDrag() {
    if (!habitDrag) return;
    document.querySelectorAll('.hrow.dragging, .hrow.drop-over').forEach((n) => n.classList.remove('dragging', 'drop-over'));
    if (habitDrag.ghost) habitDrag.ghost.remove();
    habitDrag = null;
  }
  document.addEventListener('pointerdown', (e) => {
    if (S.view !== 'habits' || S.hv !== 'today' || !S.habitEdit || S.sheet) return;
    if (e.button && e.button !== 0) return;
    const row = e.target.closest && e.target.closest('.hrow[data-hrow]');
    if (!row) return;
    if (e.target.closest('button, a, input, select, textarea')) return;
    if (e.pointerType === 'touch' && !e.target.closest('.h-drag')) return;
    habitDrag = { id: row.dataset.hrow, listEl: row.closest('.hlist'), startX: e.clientX, startY: e.clientY, active: false, overId: null, srcEl: row, ghost: null };
  });
  window.addEventListener('pointermove', (e) => {
    if (!habitDrag) return;
    const dx = e.clientX - habitDrag.startX;
    const dy = e.clientY - habitDrag.startY;
    if (!habitDrag.active) {
      if (Math.hypot(dx, dy) < 6) return;
      habitDrag.active = true;
      habitDrag.srcEl.classList.add('dragging');
      const r = habitDrag.srcEl.getBoundingClientRect();
      const g = habitDrag.srcEl.cloneNode(true);
      g.classList.add('h-drag-ghost');
      g.classList.remove('dragging');
      g.style.width = r.width + 'px';
      g.style.left = r.left + 'px';
      g.style.top = r.top + 'px';
      habitDrag.offX = habitDrag.startX - r.left;
      habitDrag.offY = habitDrag.startY - r.top;
      document.body.appendChild(g);
      habitDrag.ghost = g;
    }
    if (habitDrag.ghost) {
      habitDrag.ghost.style.left = (e.clientX - habitDrag.offX) + 'px';
      habitDrag.ghost.style.top = (e.clientY - habitDrag.offY) + 'px';
    }
    const els = document.elementsFromPoint ? document.elementsFromPoint(e.clientX, e.clientY) : [];
    let over = null;
    for (const node of els) {
      if (habitDrag.ghost && (node === habitDrag.ghost || habitDrag.ghost.contains(node))) continue;
      const r = node.closest && node.closest('.hrow[data-hrow]');
      if (r && (!habitDrag.listEl || r.closest('.hlist') === habitDrag.listEl)) { over = r; break; }
    }
    const overId = over ? over.dataset.hrow : null;
    if (overId !== habitDrag.overId) {
      document.querySelectorAll('.hrow.drop-over').forEach((n) => n.classList.remove('drop-over'));
      if (over && overId !== habitDrag.id) over.classList.add('drop-over');
      habitDrag.overId = overId;
    }
  });
  window.addEventListener('pointerup', () => {
    if (!habitDrag) return;
    const d = habitDrag;
    cleanupHabitDrag();
    if (d.active) {
      dashSuppressClickUntil = Date.now() + 250;
      if (d.overId && d.overId !== d.id) {
        const scope = d.listEl ? [...d.listEl.querySelectorAll('.hrow[data-hrow]')].map((el) => el.dataset.hrow) : null;
        App.reorderHabit(d.id, d.overId, scope);
      }
    }
  });
  window.addEventListener('pointercancel', cleanupHabitDrag);

  document.addEventListener('click', (e) => {
    if (Date.now() < dashSuppressClickUntil) { e.preventDefault(); e.stopPropagation(); return; }
    const el = e.target.closest('[data-act]'); if (!el) { if (e.target.classList && e.target.classList.contains('scrim')) App.closeSheet(); return; }
    const a = el.dataset.act; const D = el.dataset;
    if (S.view === 'dashboard' && S.dashEdit && el.closest('.dash-w') && !['dw-size', 'dw-move'].includes(a)) {
      e.preventDefault();
      return;
    }
    if (S.view === 'habits' && S.habitEdit && el.closest('.hrow') && !['h-move'].includes(a)) {
      e.preventDefault();
      return;
    }
    switch (a) {
      case 'dash-edit': App.setDashEdit(true); break;
      case 'dash-done': App.setDashEdit(false); break;
      case 'dash-reset': App.resetDashLayout(); break;
      case 'dw-size': App.resizeDashWidget(D.w, D.s); break;
      case 'dw-move': App.moveDashWidget(D.w, +D.d); break;
      case 'dw-preset': App.applyDashPreset(D.preset); break;
      case 'h-edit': App.setHabitEdit(!S.habitEdit); break;
      case 'h-move': App.moveHabit(D.h, +D.d, el.closest('.hlist')); break;
      case 'nav': App.go(D.v); if (S.sheet) App.closeSheet(); break;
      case 'close': App.closeSheet(); break;
      case 'qa': App.qaStopVoice(true); App.openSheet('quickadd', { text: D.text || '', aiStatus: 'idle', aiItems: [], aiSummary: '', aiError: null, manual: false }); break;
      case 'qa-ai-run': App.qaRunAI(); break;
      case 'qa-ex': {
        if (S.sheet && S.sheet.type === 'quickadd') {
          const val = D.text || '';
          S.sheet.text = val;
          const inp = document.getElementById('qa-text');
          if (inp) { inp.value = val; autoResizeQa(inp); }
          App.qaRunAI();
        }
        break;
      }
      case 'qa-ai-day': {
        const it = S.sheet && S.sheet.aiItems && S.sheet.aiItems[+D.i];
        if (it && it.kind === 'habit') {
          const day = +D.v;
          const cur = new Set(Array.isArray(it.weekdays) ? it.weekdays : []);
          if (cur.has(day)) cur.delete(day); else cur.add(day);
          it.weekdays = [...cur].sort((a, b) => a - b);
          window.V.refreshQuickAddUI();
        }
        break;
      }
      case 'qa-ai-wtarget': {
        const it = S.sheet && S.sheet.aiItems && S.sheet.aiItems[+D.i];
        if (it && it.kind === 'habit') {
          it.weeklyTarget = Math.max(1, Math.min(7, Math.round(Number(D.v) || 3)));
          window.V.refreshQuickAddUI();
        }
        break;
      }
      case 'qa-ai-rem-clear': {
        const it = S.sheet && S.sheet.aiItems && S.sheet.aiItems[+D.i];
        if (it && it.kind === 'habit') {
          it.reminder = '';
          window.V.refreshQuickAddUI();
        }
        break;
      }
      case 'qa-ai-mday': {
        const it = S.sheet && S.sheet.aiItems && S.sheet.aiItems[+D.i];
        if (it && it.kind === 'habit') {
          const day = +D.v;
          const cur = new Set(LU.normalizeMonthDays(it.monthDays));
          if (cur.has(day)) cur.delete(day); else cur.add(day);
          it.monthDays = [...cur].sort((a, b) => a - b);
          window.V.refreshQuickAddUI();
        }
        break;
      }
      case 'qa-ai-tadd': {
        const it = S.sheet && S.sheet.aiItems && S.sheet.aiItems[+D.i];
        if (it && it.kind === 'project') {
          if (!Array.isArray(it.tasks)) it.tasks = [];
          if (it.tasks.length < 60) it.tasks.push('');
          window.V.refreshQuickAddUI();
        }
        break;
      }
      case 'qa-ai-trem': {
        const it = S.sheet && S.sheet.aiItems && S.sheet.aiItems[+D.i];
        if (it && it.kind === 'project' && Array.isArray(it.tasks) && it.tasks.length > 1) {
          it.tasks.splice(+D.ti, 1);
          window.V.refreshQuickAddUI();
        }
        break;
      }
      case 'qa-mic': App.qaToggleVoice(); break;
      case 'toggle': App.toggleDay(D.h, D.d, el); break;
      case 'day': App.openSheet('day', { hid: D.h, date: D.d }); break;
      case 'overall': App.openSheet('overall', { date: D.d }); break;
      case 'hv': S.hv = D.v; S.viewDate = null; if (D.v === 'year' && !S.year) S.year = +App.today().slice(0, 4); App.render(); break;
      case 'year': S.year = (S.year || +App.today().slice(0, 4)) + (+D.n); S.compareYear = null; App.render(); break;
      case 'week': S.weekAnchor = LU.addDays(S.weekAnchor || LU.weekStartOf(App.today(), App.wsd()), 7 * +D.n); App.render(); break;
      case 'month': { const cur = S.month || App.today().slice(0, 7); const y = +cur.slice(0, 4), m = +cur.slice(5, 7) + +D.n; const dt = new Date(Date.UTC(y, m - 1, 1)); S.month = dt.toISOString().slice(0, 7); App.render(); break; }
      case 'vday': { const nd = LU.addDays(S.viewDate || App.today(), +D.n); if (nd <= App.today()) { S.viewDate = nd; App.render(); } break; }
      case 'vtoday': S.viewDate = null; S.weekAnchor = null; S.month = null; App.render(); break;
      case 'new': S.draft = App.newDraft(); App.openSheet('habitform'); break;
      case 'edit': { const h = App.habit(D.h); S.draft = Object.assign(App.newDraft(), h, { mode: 'edit', colorTouched: true, iconTouched: true }); App.openSheet('habitform'); break; }
      case 'archive': App.openSheet('confirm', { kind: 'archive', hid: D.h }); break;
      case 'confirm-archive': App.setArchived(S.sheet.hid, true); break;
      case 'restore': App.setArchived(D.h, false); break;
      case 'delete-habit': App.openSheet('confirm-delhabit', { hid: D.h }); break;
      case 'confirm-delhabit': App.deleteHabit(S.sheet.hid); break;
      case 'freeze': App.openSheet('confirm-freeze', { hid: D.h }); break;
      case 'confirm-freeze': App.setFrozen(S.sheet.hid, true); break;
      case 'unfreeze': App.setFrozen(D.h, false); break;
      case 'save':
        if (S.sheet && S.sheet.type === 'quickadd' && !S.sheet.manual) App.qaSaveAIItems();
        else if (S.linkDraft) App.saveLinkDraft();
        else if (S.projectDraft) App.saveProjectDraft();
        else App.saveDraft();
        break;
      case 'link-toggle': App.toggleSavedLink(D.id); if (window.LUMotion) window.LUMotion.pulseComplete(el); break;
      case 'link-edit': App.openEditLink(D.id); break;
      case 'link-del': App.deleteSavedLink(D.id); break;
      case 'df': window.V.draftSet(D.k, D.v, true); break;
      case 'dday': window.V.draftToggleDay(+D.v); break;
      case 'dmday': window.V.draftToggleMonthDay(+D.v); break;
      case 'dmday-preset':
        window.V.draftSetMonthDays(D.v === 'clear' ? [] : [+D.v]);
        break;
      case 'dstep': window.V.draftStep(D.k, +D.n); break;
      case 'manual':
        abortQuickAI();
        App.qaStopVoice(true);
        S.projectDraft = null;
        if (S.sheet) {
          S.sheet.aiStatus = 'idle';
          S.sheet.aiItems = [];
          S.sheet.aiSummary = '';
          S.sheet.aiError = null;
          S.sheet.manual = true;
        }
        S.draft = App.newDraft({ name: (S.sheet && S.sheet.text) || '' });
        window.V.renderSheet();
        break;
      case 'newproj': S.projectDraft = App.newProjectDraft(); App.openSheet('projectform'); break;
      case 'editproj': { const pr = App.project(D.p); if (pr) { S.projectDraft = Object.assign(App.newProjectDraft(), JSON.parse(JSON.stringify(pr)), { mode: 'edit', colorTouched: true, iconTouched: true }); App.openSheet('projectform'); } break; }
      case 'delproj': App.openSheet('confirm-delproj', { pid: D.p }); break;
      case 'confirm-delproj': App.deleteProject(S.sheet.pid); break;
      case 'ptoggle': App.toggleProjectTask(D.p, D.t, el); break;
      case 'premtask': App.removeProjectTask(D.p, D.t); break;
      case 'pf': window.V.projectDraftSet(D.k, D.v, true); break;
      case 'pdraft-add': window.V.projectDraftAddTask(); break;
      case 'pdraft-rem': window.V.projectDraftRemTask(+D.i); break;
      case 'anrange': S.anRange = D.v; App.render(); break;
      case 'exportjson': App.exportJSON(); break;
      case 'exportcsv': App.exportCSV(); break;
      case 'importjson': { const inp = document.getElementById('import-file'); if (inp) inp.click(); break; }
      case 'lang': App.saveProfile({ lang: D.v }); break;
      case 'theme': App.saveProfile({ theme: D.v }); break;
      case 'accent': App.saveProfile({ accent: D.v }); break;
      case 'glow': App.saveProfile({ glow: D.v }); break;
      case 'pf-edit-name': {
        S.pfEditName = true;
        App.render();
        requestAnimationFrame(() => {
          const inp = document.getElementById('pn-edit');
          if (inp) { inp.focus(); inp.select(); }
        });
        break;
      }
      case 'pf-cancel-name': S.pfEditName = false; App.render(); break;
      case 'logstep': { const h = App.habit(D.h); const cur = LU.dayValue(App.entry(D.h, D.d)); const step = h.tracking === 'completion' ? 1 : +D.n; App.setLog(D.h, D.d, Math.max(0, cur + step * (D.sign === '-' ? -1 : 1)), el); break; }
      case 'logfull': App.toggleDay(D.h, D.d, el); break;
      case 'archived': S.showArchived = !S.showArchived; App.render(); break;
      case 'cmpyear': S.compareYear = +D.v; App.render(); break;
      case 'more': App.openSheet('more'); break;
      case 'rail-toggle': {
        S.railCompact = !S.railCompact;
        pref('railCompact', S.railCompact ? '1' : '0');
        hideTip();
        const appEl = document.querySelector('.app');
        if (appEl) appEl.classList.toggle('rail-compact', S.railCompact);
        const tLbl = App.t(S.railCompact ? 'nav.expand' : 'nav.collapse');
        el.setAttribute('aria-expanded', S.railCompact ? 'false' : 'true');
        el.setAttribute('aria-label', tLbl);
        el.setAttribute('data-tip', tLbl);
        if (window.LUMotion) {
          window.LUMotion.syncIndicators();
          setTimeout(() => window.LUMotion && window.LUMotion.syncIndicators(), 260);
        }
        break;
      }
      case 'dk-open': App.dhikrOpen(D.sec); break;
      case 'dk-back': App.go('dhikr'); break;
      case 'dk-theme': App.dhikrToggleTheme(); break;
      case 'dk-next': App.dhikrNav(1); break;
      case 'dk-prev': App.dhikrNav(-1); break;
      case 'dk-reset-sec': App.dhikrResetSection(D.sec); break;
      case 'sb-pick': App.openSheet('sb-pick'); break;
      case 'sb-select-item': App.sabhahPickItem(D.id); break;
      case 'sb-target': App.openSheet('sb-target'); break;
      case 'sb-set-target': App.sabhahSetTarget(+D.n); break;
      case 'sb-daily-target': App.openSheet('sb-daily-target'); break;
      case 'sb-set-daily-target': App.sabhahSetDailyTarget(+D.n); break;
      case 'sb-undo': App.sabhahUndo(); break;
      case 'sb-reset-ask': App.openSheet('sb-reset'); break;
      case 'sb-reset-confirm': App.sabhahReset(); break;
      case 'sb-sound': App.dhikrTogglePref('sound'); break;
      case 'sb-vib': App.dhikrTogglePref('vibration'); break;
      case 'sb-history': App.openSheet('sb-history'); break;
      case 'sb-item-reset-ask':
        if (S.sheet && S.sheet.type === 'sb-history') {
          S.sheet.resetItemId = S.sheet.resetItemId === D.id ? null : D.id;
          window.V.renderSheet(true);
        }
        break;
      case 'sb-item-reset-cancel':
        if (S.sheet && S.sheet.type === 'sb-history') {
          S.sheet.resetItemId = null;
          window.V.renderSheet(true);
        }
        break;
      case 'sb-item-reset': App.sabhahResetItem(D.id, D.scope); break;
      case 'ach': break;
      case 'rank-preview': App.openSheet('rank-preview', { level: Math.max(1, +D.lv || 1) }); break;
      case 'tg-open': App.go('together-' + encodeURIComponent(D.id)); break;
      case 'tg-tab': S.togetherTab = D.v || 'boss'; App.render(); break;
      case 'tg-open-create': App.openSheet('tg-create', { mode: D.mode || 'study' }); break;
      case 'tg-create-mode': {
        if (S.sheet && S.sheet.type === 'tg-create') {
          const defB = window.TOGETHER.defaultBossForMode(D.v || 'study');
          const nInp = document.getElementById('tg-c-name');
          const sInp = document.getElementById('tg-c-start');
          const eInp = document.getElementById('tg-c-end');
          const pbInp = document.getElementById('tg-c-pbonus');
          S.sheet.mode = D.v || 'study';
          if (nInp) S.sheet.name = nInp.value;
          if (sInp) S.sheet.startDate = sInp.value;
          if (eInp) S.sheet.endDate = eInp.value;
          if (pbInp) S.sheet.dailyPledgeBonusXP = Number(pbInp.value);
          S.sheet.bossName = defB.name;
          S.sheet.bossMetric = defB.metric;
          S.sheet.bossTargetHP = defB.targetHP;
          window.V.renderSheet(true);
        }
        break;
      }
      case 'tg-submit-create': App.togetherCreateSubmit(); break;
      case 'tg-open-join': App.openSheet('tg-join', { code: D.code || '' }); break;
      case 'tg-lookup-invite': App.togetherLookupInvite(); break;
      case 'tg-submit-join': App.togetherJoinSubmit(); break;
      case 'tg-copy-invite': App.togetherCopyInvite(D.id); break;
      case 'tg-share-invite': App.togetherShareInvite(D.id); break;
      case 'tg-open-restpass': App.openSheet('tg-restpass'); break;
      case 'tg-submit-restpass': App.togetherRestPassSubmit(); break;
      case 'tg-open-boss-edit': {
        const b = window.TogetherStore && window.TogetherStore.getBundle(D.id);
        if (b) App.openSheet('tg-boss-edit', { compId: D.id, boss: b.bossFight, mode: b.competition.mode });
        break;
      }
      case 'tg-submit-boss-edit': App.togetherBossEditSubmit(); break;
      case 'tg-boss-celebrate': App.openSheet('tg-boss-celebrate', { compId: D.id }); break;
      case 'tg-open-privacy': App.openSheet('tg-privacy'); break;
      case 'tg-submit-privacy': App.togetherPrivacySubmit(); break;
      case 'tg-open-cheer': App.openSheet('tg-cheer', { compId: D.id, uid: D.uid, name: D.name }); break;
      case 'tg-send-cheer': App.togetherSendCheer(D.id, D.uid, D.name, D.cid); break;
      case 'tg-pledge-tpl': {
        const ti = document.getElementById('tg-pl-title');
        const me = document.getElementById('tg-pl-metric');
        const ta = document.getElementById('tg-pl-target');
        if (ti) ti.value = D.title || '';
        if (me && D.metric) me.value = D.metric;
        if (ta) {
          let tv = Number(D.target);
          if (D.metric === 'scheduled_habits' && (!tv || tv <= 0)) {
            const today = App.today();
            tv = Math.max(1, App.activeHabits().filter((h) => LU.isScheduled(h, today)).length);
          }
          ta.value = String(tv || 1);
        }
        break;
      }
      case 'tg-open-pledge-edit': {
        const b = window.TogetherStore && window.TogetherStore.getBundle(D.id);
        const actor = window.TogetherStore && window.TogetherStore.actor();
        const myF = b && (b.feeds || []).find((f) => f.userId === actor.uid);
        const pl = myF && (myF.pledges || []).find((p) => p.id === D.pid);
        if (pl && window.TOGETHER.canEditPledge(pl)) App.openSheet('tg-pledge-edit', { compId: D.id, pledge: pl });
        break;
      }
      case 'tg-submit-pledge-edit': App.togetherPledgeEditSubmit(); break;
      case 'tg-claim-pledge': App.togetherClaimPledgeBonus(D.id, D.pid); break;
      case 'tg-room-act': App.togetherRoomAction(D.id, D.ra); break;
      case 'tg-room-save': App.togetherRoomSaveSession(D.id); break;
      case 'tg-end-season': App.togetherEndSeason(D.id); break;
      case 'tg-recap-download': App.togetherDownloadRecap(D.id); break;
      case 'tg-recap-ig': App.togetherShareRecapText(D.id); break;
      case 'tg-open-rematch': App.openSheet('tg-rematch', { compId: D.id }); break;
      case 'tg-submit-rematch': App.togetherRematchSubmit(); break;
      case 'tg-signin':
        if (window.TogetherStore) {
          window.TogetherStore.signInWithGoogle()
            .then(() => { App.render(); })
            .catch((err) => {
              const code = (err && err.code) || '';
              if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return;
              App.toast(App.t('err.save'), 'error');
            });
        }
        break;
      case 'tg-signout':
        if (window.TogetherStore) {
          window.TogetherStore.signOutGoogle().then(() => { App.render(); }).catch(() => App.toast(App.t('err.save'), 'error'));
        }
        break;
      default: break;
    }
  });

  /* ------------------------------------------------- Adhkar & Sabhah logic */
  let dhikrTransitionLockUntil = 0;
  let dhikrAdvanceTimer = null;
  let dhikrPendingWrites = 0;
  let audioCtx = null;
  function persistDhikr(next) {
    dhikrPendingWrites += 1;
    return window.Store.saveDhikr(next).catch(() => {}).finally(() => {
      dhikrPendingWrites = Math.max(0, dhikrPendingWrites - 1);
    });
  }
  function dhikrFeedback(isDone) {
    const prefs = S.dhikr.prefs || {};
    if (prefs.vibration && navigator.vibrate && !reduced()) {
      try { navigator.vibrate(isDone ? [18, 30, 18] : 10); } catch (e) { /* ignore */ }
    }
    if (prefs.sound) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
          if (!audioCtx) audioCtx = new AC();
          if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
          const osc = audioCtx.createOscillator();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.value = isDone ? 740 : 520;
          gain.gain.setValueAtTime(0.05, audioCtx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (isDone ? 0.14 : 0.06));
          osc.connect(gain); gain.connect(audioCtx.destination);
          osc.start(); osc.stop(audioCtx.currentTime + (isDone ? 0.15 : 0.07));
        }
      } catch (e) { /* ignore */ }
    }
  }
  function saveDhikr(next) {
    S.dhikr = next;
    App.render();
    persistDhikr(S.dhikr);
  }
  App.dhikrOpen = function (secKey) {
    if (secKey === 'sabhah') { App.go('dhikr-sabhah'); return; }
    if (!DHIKR.getSection(secKey)) return;
    S.dhikr = DHIKR.openSection(S.dhikr, secKey, App.today(), new Date().toISOString());
    S.dhikrUI = { slideDir: null };
    persistDhikr(S.dhikr);
    App.go('dhikr-' + secKey);
  };
  App.dhikrToggleTheme = function () {
    const cur = (S.dhikr.prefs && S.dhikr.prefs.readerTheme) || 'dark';
    saveDhikr(DHIKR.setPref(S.dhikr, 'readerTheme', cur === 'dark' ? 'light' : 'dark'));
  };
  App.dhikrTogglePref = function (key) {
    const cur = !!(S.dhikr.prefs && S.dhikr.prefs[key]);
    saveDhikr(DHIKR.setPref(S.dhikr, key, !cur));
  };
  App.dhikrTap = function () {
    if (performance.now() < dhikrTransitionLockUntil) return;
    const secKey = S.dhikrSub;
    if (!secKey || secKey === 'sabhah') return;
    const today = App.today();
    const prog = DHIKR.getSectionProgress(S.dhikr, secKey, today);
    if (prog.completedSection) return;
    const res = DHIKR.tapDhikr(S.dhikr, secKey, prog.index, today, new Date().toISOString());
    S.dhikr = res.state;
    S.dhikrUI = { slideDir: null };
    dhikrFeedback(res.justCompleted);
    App.render();
    persistDhikr(S.dhikr);
    if (res.justCompleted) {
      dhikrTransitionLockUntil = performance.now() + (reduced() ? 160 : 540);
      if (dhikrAdvanceTimer) clearTimeout(dhikrAdvanceTimer);
      const completedIdx = prog.index;
      dhikrAdvanceTimer = setTimeout(() => {
        dhikrAdvanceTimer = null;
        if (S.view !== 'dhikr' || S.dhikrSub !== secKey) return;
        const adv = DHIKR.advanceAfterCompletion(S.dhikr, secKey, completedIdx, App.today(), new Date().toISOString());
        S.dhikr = adv.state;
        S.dhikrUI = { slideDir: 'next' };
        App.render();
        persistDhikr(S.dhikr);
        setTimeout(() => { S.dhikrUI = { slideDir: null }; }, 280);
      }, reduced() ? 40 : 420);
    }
  };
  App.dhikrNav = function (delta) {
    dhikrTransitionLockUntil = 0;
    const secKey = S.dhikrSub;
    if (!secKey || secKey === 'sabhah') return;
    if (dhikrAdvanceTimer) { clearTimeout(dhikrAdvanceTimer); dhikrAdvanceTimer = null; }
    S.dhikr = DHIKR.navigateDhikr(S.dhikr, secKey, delta, App.today(), new Date().toISOString());
    S.dhikrUI = { slideDir: delta > 0 ? 'next' : 'prev' };
    App.render();
    persistDhikr(S.dhikr);
    setTimeout(() => { S.dhikrUI = { slideDir: null }; }, 280);
  };
  App.dhikrResetSection = function (secKey) {
    const key = secKey || S.dhikrSub;
    if (!key || key === 'sabhah') return;
    saveDhikr(DHIKR.resetSectionProgress(S.dhikr, key, App.today(), new Date().toISOString()));
  };
  App.sabhahTap = function () {
    const res = DHIKR.tapSabhah(S.dhikr, App.today(), new Date().toISOString());
    S.dhikr = res.state;
    S.dhikrUI = { slideDir: null };
    dhikrFeedback(res.reachedTarget || res.reachedDailyTarget);
    if (res.reachedDailyTarget) {
      App.toast(`أتممت هدف التسبيح اليومي (${new Intl.NumberFormat('ar-EG-u-nu-latn').format(res.dailyTarget)})`, 'win');
    } else if (res.reachedTarget) {
      App.toast('أتممت الهدف المطلوب', 'win');
    }
    App.render();
    persistDhikr(S.dhikr);
  };
  App.sabhahUndo = function () { saveDhikr(DHIKR.undoSabhah(S.dhikr, App.today(), new Date().toISOString())); };
  App.sabhahReset = function () { App.closeSheet(); saveDhikr(DHIKR.resetSabhah(S.dhikr, App.today(), new Date().toISOString(), true)); };
  App.sabhahResetItem = function (itemId, scope) {
    if (!itemId || !['day', 'month', 'year', 'all'].includes(scope)) return;
    if (S.sheet && S.sheet.type === 'sb-history') S.sheet.resetItemId = null;
    saveDhikr(DHIKR.resetSabhahItemStats(S.dhikr, itemId, scope, App.today(), new Date().toISOString()));
    if (S.sheet && S.sheet.type === 'sb-history') window.V.renderSheet(true);
    const labels = { day: 'اليوم', month: 'الشهر', year: 'السنة', all: 'الإجمالي' };
    App.toast(`تم تصفير إحصائيات ${labels[scope]}`);
  };
  App.sabhahPickItem = function (id) { App.closeSheet(); saveDhikr(DHIKR.setSabhahItem(S.dhikr, id, null, new Date().toISOString())); };
  App.sabhahSetTarget = function (n) { App.closeSheet(); saveDhikr(DHIKR.setSabhahTarget(S.dhikr, n, new Date().toISOString())); };
  App.sabhahSetDailyTarget = function (n) { App.closeSheet(); saveDhikr(DHIKR.setSabhahDailyTarget(S.dhikr, n, new Date().toISOString())); };

  /* Pointer & touch gesture recognizer (Tap vs Swipe Left/Right) */
  let dkPtr = null;
  let dkSuppressClickUntil = 0;
  document.addEventListener('pointerdown', (e) => {
    if (S.view !== 'dhikr' || !S.dhikrSub || S.sheet) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const stage = e.target.closest && e.target.closest('[data-dk-stage]');
    if (!stage) return;
    if (e.target.closest('[data-no-tap]')) return;
    dkPtr = {
      id: e.pointerId,
      stageKind: stage.dataset.dkStage,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      moved: false,
    };
  }, true);
  document.addEventListener('pointermove', (e) => {
    if (!dkPtr || e.pointerId !== dkPtr.id) return;
    const dx = e.clientX - dkPtr.startX;
    const dy = e.clientY - dkPtr.startY;
    if (Math.hypot(dx, dy) > 10) dkPtr.moved = true;
  }, true);
  document.addEventListener('pointercancel', (e) => {
    if (dkPtr && e.pointerId === dkPtr.id) dkPtr = null;
  }, true);
  document.addEventListener('pointerup', (e) => {
    if (!dkPtr || e.pointerId !== dkPtr.id) return;
    const p = dkPtr; dkPtr = null;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    const dt = performance.now() - p.startTime;
    if (p.stageKind === '1' && Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.35 && dt < 750) {
      dkSuppressClickUntil = performance.now() + 340;
      if (dx < 0) App.dhikrNav(1); else App.dhikrNav(-1);
      return;
    }
    if (!p.moved && Math.abs(dx) < 10 && Math.abs(dy) < 10 && dt < 450 && !e.target.closest('[data-no-tap]')) {
      dkSuppressClickUntil = performance.now() + 340;
      if (p.stageKind === 'sabhah') App.sabhahTap();
      else if (p.stageKind === '1') App.dhikrTap();
    }
  }, true);
  document.addEventListener('click', (e) => {
    const countBtn = e.target.closest && e.target.closest('[data-dk-count]');
    if (!countBtn) return;
    if (e.target.closest('[data-no-tap]')) return;
    if (e.detail !== 0 && performance.now() < dkSuppressClickUntil) return;
    if (e.detail !== 0) return;
    if (S.dhikrSub === 'sabhah') App.sabhahTap();
    else if (S.dhikrSub) App.dhikrTap();
  }, true);
  let dkFitRaf = 0;
  function scheduleDkFit() {
    if (S.view !== 'dhikr' || !S.dhikrSub) return;
    if (dkFitRaf) cancelAnimationFrame(dkFitRaf);
    dkFitRaf = requestAnimationFrame(() => {
      dkFitRaf = 0;
      if (window.DV && window.DV.fitReaderLayout) window.DV.fitReaderLayout();
    });
  }
  window.addEventListener('resize', scheduleDkFit);
  window.addEventListener('orientationchange', scheduleDkFit);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleDkFit).catch(() => {});
  }
  document.addEventListener('input', (e) => {
    const t = e.target;
    const f = t.dataset && t.dataset.f;
    if (f) window.V.draftSet(f, t.value, false);
    const pf = t.dataset && t.dataset.prf;
    if (pf) window.V.projectDraftSet(pf, t.value, false);
    if (t.dataset && t.dataset.ptask != null) window.V.projectDraftTask(+t.dataset.ptask, t.value);
    if (t.dataset && t.dataset.lkf && S.linkDraft) S.linkDraft[t.dataset.lkf] = t.value;
    if (t.dataset && t.dataset.qaiF && S.sheet && Array.isArray(S.sheet.aiItems)) {
      const it = S.sheet.aiItems[+t.dataset.i];
      const qf = t.dataset.qaiF;
      if (it && !['category', 'tracking', 'frequency'].includes(qf)) {
        if (qf === 'target' || qf === 'weeklyTarget') {
          const n = Number(t.value);
          if (!Number.isNaN(n)) it[qf] = n;
        } else {
          it[qf] = t.value;
        }
      }
    }
    if (t.dataset && t.dataset.qaiTask != null && S.sheet && Array.isArray(S.sheet.aiItems)) {
      const it = S.sheet.aiItems[+t.dataset.i];
      if (it && Array.isArray(it.tasks)) it.tasks[+t.dataset.qaiTask] = t.value;
    }
    if (t.id === 'lk-url') { const errEl = document.getElementById('lk-add-err'); if (errEl && errEl.textContent) errEl.textContent = ''; }
    if (t.id === 'qa-text') {
      autoResizeQa(t);
      if (S.qaVoice && S.qaVoice.status === 'error') { S.qaVoice.status = 'idle'; S.qaVoice.error = null; window.V.renderQuickVoice(); }
      window.V.quickParse(t.value);
    }
  });
  document.addEventListener('change', (e) => {
    const t = e.target; if (!t.dataset) return;
    if (t.id === 'import-file' && t.files && t.files[0]) { App.importJSON(t.files[0]); t.value = ''; return; }
    if (t.dataset.qaiChk != null && S.sheet && Array.isArray(S.sheet.aiItems)) {
      const it = S.sheet.aiItems[+t.dataset.qaiChk];
      if (it) { it.enabled = !!t.checked; window.V.refreshQuickAddUI(); }
      return;
    }
    if (t.dataset.qaiF && S.sheet && Array.isArray(S.sheet.aiItems)) {
      const it = S.sheet.aiItems[+t.dataset.i];
      const qf = t.dataset.qaiF;
      if (it) {
        if (qf === 'tracking') {
          it.tracking = t.value;
          if (it.tracking === 'completion') { it.target = 1; it.unit = ''; }
          else if (it.tracking === 'duration') { it.target = Math.max(1, Number(it.target) || 30); it.unit = 'min'; }
          else { it.target = Math.max(1, Number(it.target) || 10); if (it.unit === 'min') it.unit = ''; }
          window.V.refreshQuickAddUI();
        } else if (qf === 'frequency') {
          it.frequency = t.value;
          if (it.frequency === 'weekdays' && (!Array.isArray(it.weekdays) || !it.weekdays.length)) it.weekdays = [1, 2, 3, 4, 5];
          if (it.frequency === 'monthly' && !LU.normalizeMonthDays(it.monthDays).length) it.monthDays = [1];
          if (it.frequency === 'weekly') it.weeklyTarget = Math.max(1, Math.min(7, Number(it.weeklyTarget) || 3));
          window.V.refreshQuickAddUI();
        } else if (qf === 'category' || qf === 'reminder') {
          it[qf] = t.value;
          window.V.refreshQuickAddUI();
        } else if (qf === 'target') {
          it.target = Math.max(1, Number(t.value) || 1);
          window.V.refreshQuickAddUI();
        } else if (qf === 'weeklyTarget') {
          it.weeklyTarget = Math.max(1, Math.min(7, Math.round(Number(t.value) || 3)));
          window.V.refreshQuickAddUI();
        }
      }
      return;
    }
    if (t.dataset.log) { const v = parseFloat(t.value); if (!isNaN(v)) App.setLog(t.dataset.h, t.dataset.d, v, t); }
    if (t.dataset.pf) {
      const k = t.dataset.pf; let v = t.value;
      if (k === 'weekStart') v = +v;
      App.saveProfile({ [k]: v });
    }
    if (t.dataset.cmp) { S.compareYear = +t.value; App.render(); }
  });
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (t && t.id === 'qa-text' && e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      App.qaRunAI();
    }
    if (t && t.id === 'pn-edit' && e.key === 'Escape') {
      e.preventDefault();
      S.pfEditName = false;
      App.render();
    }
  });
  document.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'pf-name-form') {
      const inp = document.getElementById('pn-edit');
      const val = inp ? inp.value.trim().slice(0, 40) : '';
      S.pfEditName = false;
      App.saveProfile({ displayName: val });
      App.toast(App.t('p.nameSaved'), 'win');
      return;
    }
    if (f.id === 'qa-form') window.V.quickContinue();
    if (f.id === 'form-habit') App.saveDraft();
    if (f.id === 'form-project') App.saveProjectDraft();
    if (f.id === 'form-link') App.saveLinkDraft();
    if (f.id === 'lk-add-form') {
      const urlInp = document.getElementById('lk-url');
      const titleInp = document.getElementById('lk-title');
      App.addSavedLink(urlInp ? urlInp.value : '', titleInp ? titleInp.value : '');
    }
    if (f.id === 'sb-target-form') {
      const inp = document.getElementById('sb-custom-target');
      const v = inp ? parseInt(inp.value, 10) : NaN;
      if (v >= 1 && v <= 10000) App.sabhahSetTarget(v);
    }
    if (f.id === 'sb-daily-target-form') {
      const inp = document.getElementById('sb-custom-daily-target');
      const v = inp ? parseInt(inp.value, 10) : NaN;
      if (v >= 1 && v <= 100000) App.sabhahSetDailyTarget(v);
    }
    if (f.id === 'tg-create-form') App.togetherCreateSubmit();
    if (f.id === 'tg-join-form') App.togetherJoinSubmit();
    if (f.id === 'tg-rp-form') App.togetherRestPassSubmit();
    if (f.id === 'tg-boss-edit-form') App.togetherBossEditSubmit();
    if (f.id === 'tg-pledge-form') App.togetherPledgeCreateSubmit(f.dataset.comp);
    if (f.id === 'tg-pledge-edit-form') App.togetherPledgeEditSubmit();
    if (f.id === 'tg-privacy-form') App.togetherPrivacySubmit();
    if (f.id === 'tg-rematch-form') App.togetherRematchSubmit();
    if (f.dataset && f.dataset.addtask) {
      const inp = f.querySelector('input');
      if (inp && inp.value.trim()) { App.addProjectTask(f.dataset.addtask, inp.value); inp.value = ''; }
    }
  });

  /* ------------------------------------------------- LEVEL UP Together actions */
  async function copyToClipboard(txt) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(txt);
        return true;
      }
    } catch (e) { /* fallback */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = txt;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function setTgFormErr(msg) {
    const el = document.getElementById('tg-form-err');
    if (el) { el.textContent = msg || ''; if (msg) el.scrollIntoView({ block: 'nearest' }); }
  }

  function metricValFromStats(stats, metric) {
    const s = stats || {};
    if (metric === 'study_hours') return Number(s.studyHours) || 0;
    if (metric === 'study_sessions') return Number(s.studySessions) || 0;
    if (metric === 'habits') return Number(s.habitsCompleted) || 0;
    if (metric === 'tasks') return Number(s.tasksCompleted) || 0;
    return Number(s.xpEarned) || 0;
  }

  App.togetherBuildMyFeed = function (compId, overridePledges, overrideRoomStatus) {
    if (!window.TogetherStore || !window.TOGETHER) return null;
    const bundle = window.TogetherStore.getBundle(compId);
    if (!bundle || !bundle.competition) return null;
    const comp = bundle.competition;
    const actor = window.TogetherStore.actor();
    const existing = (bundle.feeds || []).find((f) => f.userId === actor.uid) || {};
    const now = new Date();
    const today = App.today();
    const studySessions = window.TogetherStore.getStudySessions();

    const verifiedStats = window.TOGETHER.extractVerifiedStats({
      habits: S.habits,
      logs: S.logs,
      projects: S.projects,
      ledger: App.ledgerList(),
      studySessions,
      sharePrefs: actor.sharePrefs,
      startDate: comp.startDate,
      endDate: comp.endDate,
      mode: comp.mode,
      tz: App.tz(),
      today,
      now,
    });

    const userDataForPledge = {
      habits: S.habits,
      logs: S.logs,
      projects: S.projects,
      ledger: App.ledgerList(),
      studySessions,
      sharePrefs: actor.sharePrefs,
      tz: App.tz(),
    };
    const rawPledges = Array.isArray(overridePledges)
      ? overridePledges
      : (Array.isArray(existing.pledges) ? existing.pledges : []);
    const pledges = rawPledges.map((p) => {
      const actual = window.TOGETHER.measurePledgeProgressForDate(p, userDataForPledge);
      return window.TOGETHER.evaluatePledge(p, actual, today, now);
    });

    const bossMetric = (bundle.bossFight && bundle.bossFight.metric) || (comp.mode === 'study' ? 'study_hours' : 'xp');
    const bossDamage = metricValFromStats(verifiedStats, bossMetric);

    return {
      userId: actor.uid,
      competitionId: comp.id,
      displayName: actor.displayName,
      photoURL: actor.photoURL,
      level: actor.level,
      role: existing.role || (comp.ownerId === actor.uid ? 'owner' : 'member'),
      sharePrefs: actor.sharePrefs,
      verifiedStats,
      pledges,
      bossDamage,
      studyRoom: overrideRoomStatus !== undefined
        ? Object.assign({}, existing.studyRoom || {}, { status: overrideRoomStatus, updatedAt: now.toISOString() })
        : (existing.studyRoom || {}),
      cheersSent: Array.isArray(existing.cheersSent) ? existing.cheersSent : [],
      joinedAt: existing.joinedAt || now.toISOString(),
      updatedAt: now.toISOString(),
    };
  };

  App.togetherSyncAll = async function () {
    if (!window.TogetherStore || !window.TOGETHER) return;
    const actor = window.TogetherStore.actor();
    const bundles = window.TogetherStore.listBundles();
    for (const b of bundles) {
      const c = b && b.competition;
      if (!c || c.status === 'ended') continue;
      const isMember = c.ownerId === actor.uid
        || (Array.isArray(c.memberUids) && c.memberUids.includes(actor.uid))
        || (Array.isArray(b.feeds) && b.feeds.some((f) => f && f.userId === actor.uid));
      if (!isMember) continue;
      const feed = App.togetherBuildMyFeed(c.id);
      if (!feed) continue;
      try {
        const updated = await window.TogetherStore.syncMemberFeed(c.id, feed);
        if (updated && updated.bossFight && !updated.bossFight.defeatedAt) {
          const bossState = window.TOGETHER.computeBossState(updated.bossFight, updated.feeds || []);
          if (bossState.defeated) {
            await window.TogetherStore.updateBoss(c.id, { defeatedAt: new Date().toISOString() }).catch(() => {});
            App.toast(App.t('tg.bossDefeated'), 'win');
          }
        }
      } catch (e) { /* ignore background sync error */ }
    }
  };

  App.togetherOpenJoinModal = async function (rawCode) {
    const code = (window.TOGETHER && window.TOGETHER.parseInviteCode(rawCode, rawCode)) || String(rawCode || '').trim();
    App.openSheet('tg-join', { code });
    if (!code || !window.TogetherStore) return;
    try {
      const res = await window.TogetherStore.resolveInvite(code);
      if (res && res.invitation && S.sheet && S.sheet.type === 'tg-join') {
        S.sheet.invitation = res.invitation;
        S.sheet.code = res.invitation.inviteCode || code;
        window.V.renderSheet(true);
      }
    } catch (e) {
      setTgFormErr(App.t('tg.inviteBad'));
    }
  };

  App.togetherCreateSubmit = async function () {
    if (!window.TOGETHER || !window.TogetherStore || !S.sheet || S.sheet.type !== 'tg-create') return;
    const mode = S.sheet.mode || 'study';
    const name = (document.getElementById('tg-c-name') || {}).value || '';
    const startDate = (document.getElementById('tg-c-start') || {}).value || '';
    const endDate = (document.getElementById('tg-c-end') || {}).value || '';
    const bossName = (document.getElementById('tg-c-bname') || {}).value || '';
    const bossMetric = (document.getElementById('tg-c-bmetric') || {}).value || '';
    const bossTargetHP = Number((document.getElementById('tg-c-bhp') || {}).value);
    const dailyPledgeBonusXP = Number((document.getElementById('tg-c-pbonus') || {}).value);
    const errs = window.TOGETHER.validateCompetition({ name, mode, startDate, endDate, bossTargetHP, bossMetric });
    if (errs.length) {
      setTgFormErr(errs.map((k) => App.t('ve.' + (k === 'dates' ? 'target' : k === 'bossTarget' ? 'target' : k))).join(' · '));
      return;
    }
    const actor = window.TogetherStore.actor();
    const now = new Date();
    const created = window.TOGETHER.newCompetition({
      name, mode, startDate, endDate, bossName, bossMetric, bossTargetHP, dailyPledgeBonusXP,
    }, actor.uid, now, App.tz());
    const stats = window.TOGETHER.extractVerifiedStats({
      habits: S.habits, logs: S.logs, projects: S.projects, ledger: App.ledgerList(),
      studySessions: window.TogetherStore.getStudySessions(), sharePrefs: actor.sharePrefs,
      startDate, endDate, mode, tz: App.tz(), today: App.today(), now,
    });
    const creatorFeed = {
      userId: actor.uid,
      competitionId: created.competition.id,
      displayName: actor.displayName,
      photoURL: actor.photoURL,
      level: actor.level,
      role: 'owner',
      sharePrefs: actor.sharePrefs,
      verifiedStats: stats,
      pledges: [],
      bossDamage: metricValFromStats(stats, created.bossFight.metric),
      studyRoom: {},
      cheersSent: [],
      joinedAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    try {
      await window.TogetherStore.createCompetition(created, creatorFeed);
      App.closeSheet();
      App.toast(App.t('toast.created', { name: created.competition.name }), 'win');
      App.go('together-' + encodeURIComponent(created.competition.id));
    } catch (e) {
      setTgFormErr(App.t('err.save'));
    }
  };

  App.togetherLookupInvite = async function () {
    const raw = ((document.getElementById('tg-j-code') || {}).value || '').trim();
    const parsed = (window.TOGETHER && window.TOGETHER.parseInviteCode(raw, raw)) || raw.split(/[/=-]/).pop().trim();
    if (!parsed) { setTgFormErr(App.t('tg.inviteBad')); return; }
    setTgFormErr('');
    try {
      const res = await window.TogetherStore.resolveInvite(parsed);
      if (S.sheet && S.sheet.type === 'tg-join') {
        S.sheet.code = parsed;
        S.sheet.invitation = res && res.invitation ? res.invitation : null;
        window.V.renderSheet(true);
      }
    } catch (e) {
      if (S.sheet && S.sheet.type === 'tg-join') { S.sheet.invitation = null; window.V.renderSheet(true); }
      setTgFormErr(App.t('tg.inviteBad'));
    }
  };

  App.togetherJoinSubmit = async function () {
    if (!S.sheet || S.sheet.type !== 'tg-join') return;
    if (!S.sheet.invitation) {
      await App.togetherLookupInvite();
      if (!S.sheet || !S.sheet.invitation) return;
    }
    const inv = S.sheet.invitation;
    const actor = window.TogetherStore.actor();
    const now = new Date();
    const stats = window.TOGETHER.extractVerifiedStats({
      habits: S.habits, logs: S.logs, projects: S.projects, ledger: App.ledgerList(),
      studySessions: window.TogetherStore.getStudySessions(), sharePrefs: actor.sharePrefs,
      startDate: inv.startDate, endDate: inv.endDate, mode: inv.mode, tz: App.tz(), today: App.today(), now,
    });
    const memberFeed = {
      userId: actor.uid,
      competitionId: inv.competitionId,
      displayName: actor.displayName,
      photoURL: actor.photoURL,
      level: actor.level,
      role: 'member',
      sharePrefs: actor.sharePrefs,
      verifiedStats: stats,
      pledges: [],
      bossDamage: metricValFromStats(stats, inv.mode === 'study' ? 'study_hours' : 'xp'),
      studyRoom: {},
      cheersSent: [],
      joinedAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };
    try {
      await window.TogetherStore.joinCompetition(inv.competitionId, inv.inviteCode, memberFeed, inv);
      App.closeSheet();
      App.toast(App.t('tg.joinedToast', { name: inv.competitionName }), 'win');
      App.go('together-' + encodeURIComponent(inv.competitionId));
    } catch (e) {
      setTgFormErr(App.t('tg.inviteBad'));
    }
  };

  App.togetherCopyInvite = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b || !b.competition) return;
    const url = window.TOGETHER.buildInviteUrl(location.origin, b.competition.inviteCode);
    await copyToClipboard(url);
    App.toast(App.t('tg.copied'), 'win');
  };

  App.togetherShareInvite = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b || !b.competition) return;
    const comp = b.competition;
    const url = window.TOGETHER.buildInviteUrl(location.origin, comp.inviteCode);
    const links = window.TOGETHER.buildShareLinks(url, comp.name, comp.mode, S.lang);
    if (navigator.share) {
      try { await navigator.share({ title: comp.name, text: links.text, url }); return; } catch (e) { /* fallback */ }
    }
    await copyToClipboard(url);
    App.toast(App.t('tg.copied'), 'win');
  };

  App.togetherRestPassSubmit = async function () {
    const date = (document.getElementById('tg-rp-date') || {}).value || '';
    const habitId = (document.getElementById('tg-rp-habit') || {}).value || 'all';
    const habit = habitId === 'all' ? null : App.habit(habitId);
    const actor = window.TogetherStore.actor();
    try {
      const pass = window.TOGETHER.createRestPass({
        date,
        today: App.today(),
        wsd: App.wsd(),
        habit,
        restPasses: window.TogetherStore.getRestPasses(),
        userId: actor.uid,
      }, new Date());
      await window.TogetherStore.saveRestPass(pass, App.today());
      App.closeSheet();
      App.render();
      App.toast(App.t('tg.rpUsedToast', { d: pass.date }), 'win');
    } catch (e) {
      const code = (e && (e.code || e.message)) || '';
      const msg = code === 'retroactive' ? App.t('tg.rpErrPast')
        : code === 'different_week' ? App.t('tg.rpErrWeek')
          : code === 'weekly_limit' ? App.t('tg.rpErrLimit')
            : code === 'already_rest_day' ? App.t('tg.rpErrRest')
              : App.t('err.save');
      setTgFormErr(msg);
    }
  };

  App.togetherBossEditSubmit = async function () {
    const form = document.getElementById('tg-boss-edit-form');
    if (!form) return;
    const compId = form.dataset.comp;
    const name = ((document.getElementById('tg-eb-name') || {}).value || '').trim();
    const metric = (document.getElementById('tg-eb-metric') || {}).value || 'study_hours';
    const targetHP = Math.max(1, Math.round(Number((document.getElementById('tg-eb-hp') || {}).value) || 1));
    if (!name) return;
    try {
      await window.TogetherStore.updateBoss(compId, { name, metric, targetHP, defeatedAt: '' });
      await App.togetherSyncAll();
      App.closeSheet();
      App.render();
    } catch (e) {
      App.toast(App.t('err.save'), 'error');
    }
  };

  App.togetherPrivacySubmit = async function () {
    const next = {};
    document.querySelectorAll('input[data-tg-priv]').forEach((cb) => {
      next[cb.dataset.tgPriv] = !!cb.checked;
    });
    await window.TogetherStore.saveSharePrefs(next);
    await App.togetherSyncAll();
    App.closeSheet();
    App.render();
    App.toast(App.t('tg.privacySaved'), 'win');
  };

  App.togetherSendCheer = async function (compId, toUid, toName, cheerId) {
    const actor = window.TogetherStore.actor();
    const meta = (window.TOGETHER.PREDEFINED_CHEERS || []).find((c) => c.id === cheerId);
    const msg = meta ? (S.lang === 'ar' ? meta.ar : meta.en) : cheerId;
    try {
      await window.TogetherStore.sendCheer(compId, {
        fromUid: actor.uid,
        fromName: actor.displayName,
        toUid,
        toName,
        cheerId,
      });
      App.closeSheet();
      App.render();
      App.toast(App.t('tg.cheerSent', { msg, name: toName }), 'win');
    } catch (e) {
      App.toast(App.t('err.save'), 'error');
    }
  };

  App.togetherPledgeCreateSubmit = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b) return;
    const title = ((document.getElementById('tg-pl-title') || {}).value || '').trim();
    const metric = (document.getElementById('tg-pl-metric') || {}).value || 'study_hours';
    const target = Number((document.getElementById('tg-pl-target') || {}).value) || 1;
    if (!title) return;
    const actor = window.TogetherStore.actor();
    const today = App.today();
    const now = new Date();
    const pledge = window.TOGETHER.createPledge({
      title, metric, target, bonusXP: b.competition.dailyPledgeBonusXP,
    }, today, now);
    const existingFeed = (b.feeds || []).find((f) => f.userId === actor.uid) || {};
    const prevPledges = Array.isArray(existingFeed.pledges) ? existingFeed.pledges.filter((p) => p.date !== today) : [];
    const feed = App.togetherBuildMyFeed(compId, [...prevPledges, pledge]);
    try {
      await window.TogetherStore.syncMemberFeed(compId, feed);
      App.render();
      App.toast(App.t('tg.pledgeSaved'), 'win');
    } catch (e) {
      App.toast(App.t('err.save'), 'error');
    }
  };

  App.togetherPledgeEditSubmit = async function () {
    const form = document.getElementById('tg-pledge-edit-form');
    if (!form) return;
    const compId = form.dataset.comp;
    const pid = form.dataset.pid;
    const b = window.TogetherStore.getBundle(compId);
    const actor = window.TogetherStore.actor();
    const myF = b && (b.feeds || []).find((f) => f.userId === actor.uid);
    const cur = myF && (myF.pledges || []).find((p) => p.id === pid);
    if (!cur) return;
    const title = ((document.getElementById('tg-pe-title') || {}).value || '').trim();
    const target = Number((document.getElementById('tg-pe-target') || {}).value) || 1;
    try {
      const edited = window.TOGETHER.editPledge(cur, { title, target }, new Date());
      const nextPledges = myF.pledges.map((p) => (p.id === pid ? edited : p));
      const feed = App.togetherBuildMyFeed(compId, nextPledges);
      await window.TogetherStore.syncMemberFeed(compId, feed);
      App.closeSheet();
      App.render();
      App.toast(App.t('tg.pledgeSaved'), 'win');
    } catch (e) {
      setTgFormErr(App.t('tg.pledgeLocked'));
    }
  };

  App.togetherClaimPledgeBonus = async function (compId, pid) {
    const b = window.TogetherStore.getBundle(compId);
    const actor = window.TogetherStore.actor();
    const myF = b && (b.feeds || []).find((f) => f.userId === actor.uid);
    const cur = myF && (myF.pledges || []).find((p) => p.id === pid);
    if (!cur) return;
    const entry = window.TOGETHER.planPledgeBonusXP(cur, b.competition, (k) => S.ledger.get(k), App.ctx());
    if (!entry) return;
    S.ledger.set(entry.key, entry);
    const ach = App.syncAchievements(false);
    const nextPledges = myF.pledges.map((p) => (p.id === pid ? Object.assign({}, p, { bonusClaimed: true }) : p));
    const feed = App.togetherBuildMyFeed(compId, nextPledges);
    App.render();
    App.toast(App.t('tg.pledgeBonusToast', { xp: entry.amount }), 'win');
    try {
      await Promise.all([
        window.Store.putLedger(entry),
        ...ach.map((e) => window.Store.putLedger(e)),
        window.TogetherStore.syncMemberFeed(compId, feed),
      ]);
    } catch (e) { /* ignore */ }
  };

  App.togetherRoomAction = async function (compId, action) {
    const actor = window.TogetherStore.actor();
    const focusMinutes = Math.min(180, Math.max(5, Math.round(Number((document.getElementById('tg-rm-focus') || {}).value) || 25)));
    const breakMinutes = Math.min(60, Math.max(1, Math.round(Number((document.getElementById('tg-rm-break') || {}).value) || 5)));
    try {
      await window.TogetherStore.roomAction(compId, {
        action,
        userId: actor.uid,
        focusMinutes,
        breakMinutes,
      });
      App.render();
    } catch (e) {
      App.toast(App.t('err.save'), 'error');
    }
  };

  App.togetherRoomSaveSession = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b || !b.studyRoom) return;
    const room = b.studyRoom;
    const actor = window.TogetherStore.actor();
    if (room.phase !== 'studying' || !room.phaseStartedAt) {
      App.toast(App.t('tg.roomErrShort'), 'error');
      return;
    }
    const maxMs = (Number(room.phaseDurationSec) || ((Number(room.focusMinutes) || 25) * 60)) * 1000;
    const elapsedMs = Math.min(maxMs, Math.max(0, Date.now() - Number(room.phaseStartedAt)));
    const mins = Math.floor(elapsedMs / 60000);
    if (mins < 1) {
      App.toast(App.t('tg.roomErrShort'), 'error');
      return;
    }
    const startedAtMs = Number(room.phaseStartedAt);
    const endedAtMs = startedAtMs + mins * 60000;
    try {
      const res = window.TOGETHER.recordStudyInterval({
        existingSessions: window.TogetherStore.getStudySessions(),
        startedAtMs,
        endedAtMs,
        userId: actor.uid,
        competitionId: compId,
        roomId: room.id || 'main',
        tz: App.tz(),
        now: new Date(),
        getLedger: (k) => S.ledger.get(k),
      });
      await window.TogetherStore.recordStudySession(res.session);
      if (res.ledgerEntry) {
        S.ledger.set(res.ledgerEntry.key, res.ledgerEntry);
        await window.Store.putLedger(res.ledgerEntry).catch(() => {});
      }
      const ach = App.syncAchievements(false);
      await Promise.all(ach.map((e) => window.Store.putLedger(e))).catch(() => {});
      await window.TogetherStore.roomAction(compId, {
        action: 'reset',
        userId: actor.uid,
        focusMinutes: room.focusMinutes,
        breakMinutes: room.breakMinutes,
      }).catch(() => {});
      await App.togetherSyncAll();
      App.render();
      App.toast(App.t('tg.roomSavedToast', { m: res.session.minutes, xp: res.session.xpEarned }), 'win');
    } catch (e) {
      const code = (e && (e.code || e.message)) || '';
      if (code === 'overlap') App.toast(App.t('tg.roomErrOverlap'), 'error');
      else if (code === 'too_short') App.toast(App.t('tg.roomErrShort'), 'error');
      else App.toast(App.t('err.save'), 'error');
    }
  };

  App.togetherEndSeason = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b || !b.competition) return;
    const comp = b.competition;
    const feeds = b.feeds || [];
    const boss = window.TOGETHER.computeBossState(b.bossFight, feeds);
    const milestones = window.TOGETHER.computeSharedMilestones(comp, feeds);
    const titles = window.TOGETHER.computeSeasonTitles(comp, feeds);
    const recap = window.TOGETHER.buildSeasonRecap(comp, feeds, boss, milestones, titles, window.TogetherStore.actor().uid);
    try {
      await window.TogetherStore.endSeason(compId, recap);
      App.render();
      App.toast(App.t('tg.seasonEndedToast'), 'win');
    } catch (e) {
      App.toast(App.t('err.save'), 'error');
    }
  };

  App.togetherDownloadRecap = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b || !b.competition || !window.TV) return;
    const comp = b.competition;
    const feeds = b.feeds || [];
    const boss = window.TOGETHER.computeBossState(b.bossFight, feeds);
    const milestones = window.TOGETHER.computeSharedMilestones(comp, feeds);
    const titles = window.TOGETHER.computeSeasonTitles(comp, feeds);
    const recap = b.recap || window.TOGETHER.buildSeasonRecap(comp, feeds, boss, milestones, titles, window.TogetherStore.actor().uid);
    const blob = await window.TV.buildRecapPngBlob(recap, comp);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'level-up-together-s' + (comp.seasonNumber || 1) + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  App.togetherShareRecapText = async function (compId) {
    const b = window.TogetherStore && window.TogetherStore.getBundle(compId);
    if (!b || !b.competition) return;
    const comp = b.competition;
    const feeds = b.feeds || [];
    const boss = window.TOGETHER.computeBossState(b.bossFight, feeds);
    const milestones = window.TOGETHER.computeSharedMilestones(comp, feeds);
    const titles = window.TOGETHER.computeSeasonTitles(comp, feeds);
    const recap = b.recap || window.TOGETHER.buildSeasonRecap(comp, feeds, boss, milestones, titles, window.TogetherStore.actor().uid);
    await copyToClipboard(recap.shareText);
    App.toast(App.t('tg.copied'), 'win');
  };

  App.togetherRematchSubmit = async function () {
    const form = document.getElementById('tg-rematch-form');
    if (!form) return;
    const prevId = form.dataset.comp;
    const b = window.TogetherStore.getBundle(prevId);
    if (!b || !b.competition) return;
    const name = ((document.getElementById('tg-rm-name') || {}).value || '').trim();
    const startDate = (document.getElementById('tg-rm-start') || {}).value || App.today();
    const endDate = (document.getElementById('tg-rm-end') || {}).value || startDate;
    const bossName = ((document.getElementById('tg-rm-bname') || {}).value || '').trim();
    const bossTargetHP = Math.max(1, Math.round(Number((document.getElementById('tg-rm-bhp') || {}).value) || 100));
    if (!name || endDate < startDate) return;
    const actor = window.TogetherStore.actor();
    const created = window.TOGETHER.createRematchCompetition(b.competition, b.bossFight, actor.uid, {
      name, startDate, endDate, bossName, bossTargetHP,
    }, new Date(), App.tz());
    try {
      await window.TogetherStore.rematch(prevId, created);
      App.closeSheet();
      App.toast(App.t('tg.rematchStarted'), 'win');
      App.go('together-' + encodeURIComponent(created.competition.id));
    } catch (e) {
      App.toast(App.t('err.save'), 'error');
    }
  };

  /* --------------------------------------------------- AI Quick Add engine */
  let qaAbortCtrl = null;
  function abortQuickAI() {
    if (qaAbortCtrl) {
      try { qaAbortCtrl.abort(); } catch (e) { /* ignore */ }
      qaAbortCtrl = null;
    }
  }
  function autoResizeQa(el) {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(160, el.scrollHeight) + 'px';
  }
  App.qaRunAI = async function () {
    const sh = S.sheet;
    if (!sh || sh.type !== 'quickadd' || sh.manual) return;
    const inp = document.getElementById('qa-text');
    const text = (inp ? inp.value : (sh.text || '')).trim();
    if (!text) return;
    sh.text = text;
    abortQuickAI();
    const ctrl = new AbortController();
    qaAbortCtrl = ctrl;
    sh.aiStatus = 'loading';
    sh.aiError = null;
    sh.aiSummary = '';
    sh.aiItems = [];
    if (window.V && window.V.refreshQuickAddUI) window.V.refreshQuickAddUI();
    try {
      const resp = await fetch('api/ai/quick-add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({
          text,
          lang: S.lang,
          today: App.today(),
          tz: App.tz(),
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (ctrl.signal.aborted || S.sheet !== sh) return;
      if (!resp.ok) {
        sh.aiStatus = 'error';
        sh.aiError = data && data.error ? data.error : 'ai_failed';
        window.V.refreshQuickAddUI();
        return;
      }
      const items = Array.isArray(data.items) ? data.items.map((it) => Object.assign({}, it, { enabled: true })) : [];
      sh.aiStatus = 'done';
      sh.aiSummary = typeof data.summary === 'string' ? data.summary : '';
      sh.aiItems = items;
      sh.aiError = null;
      window.V.refreshQuickAddUI();
    } catch (err) {
      if (ctrl.signal.aborted || S.sheet !== sh || (err && err.name === 'AbortError')) return;
      sh.aiStatus = 'error';
      sh.aiError = 'ai_failed';
      window.V.refreshQuickAddUI();
    } finally {
      if (qaAbortCtrl === ctrl) qaAbortCtrl = null;
    }
  };
  let qaSaving = false;
  App.qaSaveAIItems = async function () {
    if (qaSaving) return;
    const sh = S.sheet;
    if (!sh || sh.type !== 'quickadd' || !Array.isArray(sh.aiItems)) return;
    const chosen = sh.aiItems.filter((it) => it && it.enabled);
    if (!chosen.length) return;
    const now = new Date();
    const tz = App.tz();
    const built = [];
    const seenHabitSig = new Set();
    for (const it of chosen) {
      if (it.kind === 'habit') {
        const cat = LU.CATEGORIES[it.category] ? it.category : 'discipline';
        const tracking = ['completion', 'duration', 'quantity'].includes(it.tracking) ? it.tracking : 'completion';
        const freq = ['daily', 'weekdays', 'weekly', 'monthly'].includes(it.frequency) ? it.frequency : 'daily';
        const weekdays = freq === 'weekdays' && Array.isArray(it.weekdays) && it.weekdays.length ? [...it.weekdays] : [1, 2, 3, 4, 5];
        const monthDays = freq === 'monthly' ? LU.normalizeMonthDays(it.monthDays) : [];
        const weeklyTarget = freq === 'weekly' ? Math.max(1, Math.min(7, Math.round(Number(it.weeklyTarget) || 3))) : 3;
        const base = {
          name: String(it.title || '').trim(),
          category: cat,
          color: LU.CATEGORIES[cat].color,
          icon: LU.CATEGORIES[cat].icon,
          tracking,
          target: tracking === 'completion' ? 1 : Math.max(1, Number(it.target) || (tracking === 'duration' ? 30 : 1)),
          unit: tracking === 'duration' ? 'min' : tracking === 'quantity' ? String(it.unit || '').trim() : '',
          frequency: freq,
          weekdays,
          monthDays,
          weeklyTarget,
          reminder: String(it.reminder || '').trim(),
          startDate: App.today(),
        };
        const sig = JSON.stringify([
          LU.norm(base.name), base.category, base.tracking, base.target, base.unit,
          base.frequency, base.frequency === 'weekdays' ? [...base.weekdays].sort((a, b) => a - b) : [],
          base.frequency === 'monthly' ? base.monthDays : [], base.frequency === 'weekly' ? base.weeklyTarget : 0, base.reminder,
        ]);
        if (seenHabitSig.has(sig)) continue;
        seenHabitSig.add(sig);
        const reward = LU.autoXP(base);
        const h = LU.newHabit(Object.assign(base, reward), now, tz);
        if (!LU.validateHabit(h).length) built.push({ kind: 'habit', doc: h });
      } else if (it.kind === 'project') {
        const cat = LU.CATEGORIES[it.category] ? it.category : 'productivity';
        const title = String(it.title || '').trim();
        const rawTasks = Array.isArray(it.tasks) ? it.tasks.map((tk) => String(tk || '').trim()).filter(Boolean) : [];
        if (!title) continue;
        const taskList = (rawTasks.length ? rawTasks : [title]).map((tk, idx) => ({ id: LU.newId('t') + idx, title: tk, done: false, doneAt: null }));
        const reward = LU.autoProjectXP(taskList.length, cat);
        const pr = LU.newProject({
          title,
          category: cat,
          color: LU.CATEGORIES[cat].color,
          icon: LU.CATEGORIES[cat].icon,
          tasks: taskList,
          taskXP: reward.taskXP,
          completionBonus: reward.completionBonus,
        }, now, tz);
        if (!LU.validateProject(pr).length) built.push({ kind: 'project', doc: pr });
      } else if (it.kind === 'link') {
        if (!LU.validateSavedLink({ url: it.url }).length) {
          built.push({ kind: 'link', doc: LU.newSavedLink({ url: it.url, title: it.title || '' }, now) });
        }
      }
    }
    if (!built.length) {
      App.toast(App.t('qa.aiEmpty'), 'error');
      return;
    }
    qaSaving = true;
    const saveBtn = document.getElementById('sheet-save');
    if (saveBtn) saveBtn.disabled = true;
    try {
      let savedCount = 0;
      let failedCount = 0;
      const savedKinds = new Set();
      const savedHabits = [];
      const savedProjects = [];
      const savedLinks = [];
      for (const entry of built) {
        try {
          if (entry.kind === 'habit') {
            await window.Store.saveHabit(entry.doc);
            savedHabits.push(entry.doc);
          } else if (entry.kind === 'project') {
            await window.Store.saveProject(entry.doc);
            savedProjects.push(entry.doc);
          } else {
            await window.Store.saveLink(entry.doc);
            savedLinks.push(entry.doc);
          }
          savedKinds.add(entry.kind);
          savedCount += 1;
        } catch (e) {
          failedCount += 1;
        }
      }
      if (!savedCount) {
        if (saveBtn) saveBtn.disabled = false;
        App.toast(window.Store.readOnly ? App.t('err.readonly') : App.t('err.save'), 'error');
        return;
      }
      if (savedHabits.length) S.habits = LU.mergeById(S.habits, savedHabits);
      if (savedProjects.length) S.projects = LU.mergeById(S.projects, savedProjects);
      if (savedLinks.length) S.links = LU.mergeById(S.links, savedLinks, true);
      const achEntries = App.syncAchievements(false);
      await Promise.all(achEntries.map((e) => window.Store.putLedger(e))).catch(() => {});
      App.closeSheet();
      if (savedKinds.size === 1 && savedKinds.has('project')) App.go('projects');
      else if (savedKinds.size === 1 && savedKinds.has('link')) App.go('links');
      else App.render();
      App.toast(App.t('qa.aiCreatedToast', { n: App.fmtNum(savedCount) }), 'win');
      if (failedCount) App.toast(App.t('err.save'), 'error');
    } finally {
      qaSaving = false;
    }
  };

  /* ------------------------------------------------- Voice Quick Add engine */
  let qaRec = null;
  let qaMediaRec = null;
  let qaMediaStream = null;
  let qaRecTimer = null;
  let qaVoiceSession = 0;

  function setQaVoice(patch) {
    Object.assign(S.qaVoice, patch);
    if (window.V && window.V.renderQuickVoice) window.V.renderQuickVoice();
  }
  function applyVoiceInput(text) {
    const inp = document.getElementById('qa-text');
    if (inp) { inp.value = text; autoResizeQa(inp); }
    if (window.V && window.V.quickParse) window.V.quickParse(text);
  }
  function cleanupStreams() {
    if (qaRecTimer) { clearInterval(qaRecTimer); qaRecTimer = null; }
    if (qaMediaStream) {
      try { qaMediaStream.getTracks().forEach((tr) => tr.stop()); } catch (e) { /* ignore */ }
      qaMediaStream = null;
    }
  }
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => {
        const res = String(fr.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      fr.onerror = () => reject(fr.error || new Error('read_failed'));
      fr.readAsDataURL(blob);
    });
  }
  async function startRecorderFallback(sessionId, baseText) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof window.MediaRecorder !== 'function') {
      setQaVoice({ status: 'error', error: 'unsupported', seconds: 0 });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (sessionId !== qaVoiceSession || !S.sheet || S.sheet.type !== 'quickadd') {
        stream.getTracks().forEach((tr) => tr.stop());
        return;
      }
      qaMediaStream = stream;
      const mimes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
      const chosen = typeof MediaRecorder.isTypeSupported === 'function' ? mimes.find((m) => MediaRecorder.isTypeSupported(m)) : '';
      const rec = chosen ? new MediaRecorder(stream, { mimeType: chosen }) : new MediaRecorder(stream);
      qaMediaRec = rec;
      const chunks = [];
      rec.ondataavailable = (ev) => { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      rec.onerror = () => {
        cleanupStreams();
        qaMediaRec = null;
        if (sessionId === qaVoiceSession) setQaVoice({ status: 'error', error: 'audio-capture', seconds: 0 });
      };
      rec.onstop = async () => {
        cleanupStreams();
        qaMediaRec = null;
        if (sessionId !== qaVoiceSession || !S.sheet || S.sheet.type !== 'quickadd') return;
        const blob = new Blob(chunks, { type: rec.mimeType || chosen || 'audio/webm' });
        if (!blob.size) {
          setQaVoice({ status: 'error', error: 'no-speech', seconds: 0 });
          return;
        }
        setQaVoice({ status: 'transcribing', error: null });
        try {
          const audioBase64 = await blobToBase64(blob);
          const resp = await fetch('api/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ audioBase64, mimeType: blob.type || 'audio/webm', lang: S.qaVoice.lang }),
          });
          const data = await resp.json().catch(() => ({}));
          if (sessionId !== qaVoiceSession || !S.sheet || S.sheet.type !== 'quickadd') return;
          if (!resp.ok || !data.text) {
            setQaVoice({ status: 'error', error: data.error || 'transcribe_failed', seconds: 0 });
            return;
          }
          const merged = LU.mergeVoiceText(baseText, data.text);
          applyVoiceInput(merged);
          setQaVoice({ status: 'idle', error: null, seconds: 0 });
          if (merged.trim()) App.qaRunAI();
        } catch (err) {
          if (sessionId === qaVoiceSession) setQaVoice({ status: 'error', error: 'transcribe_failed', seconds: 0 });
        }
      };
      rec.start();
      setQaVoice({ status: 'recording', error: null, seconds: 0 });
      qaRecTimer = setInterval(() => {
        if (sessionId !== qaVoiceSession || S.qaVoice.status !== 'recording') return;
        const nextSec = (S.qaVoice.seconds || 0) + 1;
        setQaVoice({ seconds: nextSec });
        if (nextSec >= 30 && qaMediaRec && qaMediaRec.state === 'recording') qaMediaRec.stop();
      }, 1000);
    } catch (err) {
      cleanupStreams();
      const name = err && err.name;
      const code = name === 'NotAllowedError' || name === 'PermissionDeniedError' ? 'not-allowed' : name === 'NotFoundError' ? 'audio-capture' : 'transcribe_failed';
      if (sessionId === qaVoiceSession) setQaVoice({ status: 'error', error: code, seconds: 0 });
    }
  }
  App.qaStopVoice = function (silent) {
    if (silent) qaVoiceSession += 1;
    if (qaRec) {
      const r = qaRec; qaRec = null;
      try { if (silent) r.abort(); else r.stop(); } catch (e) { /* ignore */ }
    }
    if (qaMediaRec) {
      const mr = qaMediaRec;
      if (silent) qaMediaRec = null;
      try { if (mr.state !== 'inactive') mr.stop(); } catch (e) { /* ignore */ }
    }
    if (silent) {
      cleanupStreams();
      if (S.qaVoice && S.qaVoice.status !== 'idle') setQaVoice({ status: 'idle', error: null, seconds: 0 });
    }
  };
  App.qaToggleVoice = function () {
    if (!S.sheet || S.sheet.type !== 'quickadd') return;
    if (S.qaVoice.status === 'transcribing') return;
    if (S.qaVoice.status === 'listening' || S.qaVoice.status === 'recording') {
      App.qaStopVoice(false);
      return;
    }
    const sessionId = ++qaVoiceSession;
    const inp = document.getElementById('qa-text');
    const baseText = inp ? inp.value.trim() : (S.sheet.text || '').trim();
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const hasRecorder = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && typeof window.MediaRecorder === 'function');
    const engine = LU.pickVoiceEngine({ hasSpeechRecognition: !!SR, hasMediaRecorder: hasRecorder, voiceLang: S.qaVoice.lang, cloudReady: S.qaVoice.cloudReady });

    if (engine === 'none') {
      setQaVoice({ status: 'error', error: 'unsupported', seconds: 0 });
      return;
    }
    if (engine === 'recorder') {
      startRecorderFallback(sessionId, baseText);
      return;
    }

    let gotResult = false;
    let fellBack = false;
    const rec = new SR();
    qaRec = rec;
    rec.lang = S.qaVoice.lang === 'en' ? 'en-US' : 'ar-EG';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    setQaVoice({ status: 'listening', error: null, seconds: 0 });

    rec.onresult = (ev) => {
      if (sessionId !== qaVoiceSession || !S.sheet || S.sheet.type !== 'quickadd') return;
      gotResult = true;
      let transcript = '';
      for (let i = 0; i < ev.results.length; i++) transcript += ev.results[i][0].transcript + ' ';
      const merged = LU.mergeVoiceText(baseText, transcript);
      applyVoiceInput(merged);
    };
    rec.onerror = (ev) => {
      if (sessionId !== qaVoiceSession) return;
      const code = (ev && ev.error) || 'transcribe_failed';
      qaRec = null;
      if (!gotResult && (code === 'service-not-allowed' || code === 'network' || code === 'language-not-supported') && hasRecorder) {
        fellBack = true;
        startRecorderFallback(sessionId, baseText);
        return;
      }
      setQaVoice({ status: 'error', error: code, seconds: 0 });
    };
    rec.onend = () => {
      if (qaRec === rec) qaRec = null;
      if (sessionId !== qaVoiceSession || fellBack) return;
      if (S.qaVoice.status === 'listening') {
        if (!gotResult) setQaVoice({ status: 'error', error: 'no-speech', seconds: 0 });
        else {
          setQaVoice({ status: 'idle', error: null, seconds: 0 });
          if (S.sheet && S.sheet.type === 'quickadd' && (S.sheet.text || '').trim()) App.qaRunAI();
        }
      }
    };
    try {
      rec.start();
    } catch (err) {
      qaRec = null;
      if (hasRecorder) startRecorderFallback(sessionId, baseText);
      else setQaVoice({ status: 'error', error: 'unsupported', seconds: 0 });
    }
  };

  window.addEventListener('DOMContentLoaded', boot);
})();
