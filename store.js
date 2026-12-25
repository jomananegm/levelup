/* Persistence layer. The rest of the app never touches the database directly, so the backend can be swapped later. */
(function () {
  const withTimeout = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(() => r(null), ms))]);
  const queues = new Map();
  function enqueue(path, fn) { // one write at a time per document
    const prev = queues.get(path) || Promise.resolve();
    const next = prev.catch(() => {}).then(fn);
    queues.set(path, next);
    return next;
  }
  const DHIKR_LS_KEY = 'lu_dhikr_v1';
  const readLocalDhikr = () => {
    try { const raw = localStorage.getItem(DHIKR_LS_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  };
  const writeLocalDhikr = (data) => {
    try { localStorage.setItem(DHIKR_LS_KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  };

  function waitForFirebaseReady() {
    return new Promise((resolve) => {
      const fb = window.LUFirebase;
      if (!fb) { resolve(null); return; }
      if (fb.ready) { resolve(fb.user || null); return; }
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; resolve(fb.user || null); } }, 3500);
      const un = fb.onAuthChange((u) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        if (typeof un === 'function') un();
        resolve(u || null);
      });
    });
  }

  const Store = {
    mode: 'memory', uid: null, readOnly: false, db: null, root: null, cloudProvider: null,
    _unsub: null,
    _detach() {
      if (Store._unsub) {
        try { Store._unsub(); } catch (e) { /* ignore */ }
        Store._unsub = null;
      }
    },
    switchToFirebase(uid) {
      Store._detach();
      Store.mode = 'cloud';
      Store.uid = uid;
      Store.cloudProvider = 'firebase';
      Store.db = null;
      Store.root = null;
      Store.readOnly = false;
      return Store.mode;
    },
    async switchToMemory() {
      Store._detach();
      const db = window.createMemDb();
      Store.mode = 'memory';
      Store.uid = 'session';
      Store.cloudProvider = null;
      Store.readOnly = false;
      Store.db = db;
      Store.root = db.doc('data/users/session/profile');
      // Keep guest data on this device: restore it, then save after every change.
      try {
        const saved = JSON.parse(localStorage.getItem('lu_guest_v1') || '[]');
        for (const [path, doc] of saved) db._docs.set(path, doc);
      } catch (e) { /* storage blocked or corrupt: start empty */ }
      const persist = () => {
        try { localStorage.setItem('lu_guest_v1', JSON.stringify([...db._docs])); } catch (e) { /* quota */ }
      };
      db._onChange(persist);
      const cached = readLocalDhikr();
      if (cached && typeof cached === 'object') {
        await db.doc('data/users/session/profile/dhikr/state').set(cached).catch(() => {});
      }
      return Store.mode;
    },
    async migrateSnapshotToFirebase(uid, snapshot) {
      const fb = window.LUFirebase;
      if (!fb || !uid || !snapshot) return { migrated: false };
      const hasExisting = await fb.hasCloudData(uid).catch(() => true);
      if (hasExisting) return { migrated: false, reason: 'existing_cloud_account' };
      const tasks = [];
      const prof = Object.assign({}, snapshot.profile || {});
      if (fb.user) {
        if (!prof.displayName && fb.user.displayName) prof.displayName = fb.user.displayName;
        if (!prof.photoURL && fb.user.photoURL) prof.photoURL = fb.user.photoURL;
      }
      tasks.push(fb.saveAccountProfile(uid, prof).catch(() => {}));
      for (const h of snapshot.habits || []) {
        if (h && h.id) tasks.push(fb.saveHabit(uid, h).catch(() => {}));
      }
      for (const pr of snapshot.projects || []) {
        if (pr && pr.id) tasks.push(fb.saveProject(uid, pr).catch(() => {}));
      }
      for (const lk of snapshot.links || []) {
        if (lk && lk.id && lk.url) tasks.push(fb.saveLink(uid, lk).catch(() => {}));
      }
      const logs = snapshot.logs || {};
      for (const hid of Object.keys(logs)) {
        const byYear = {};
        const dayMap = logs[hid] || {};
        for (const date of Object.keys(dayMap)) {
          const y = +String(date).slice(0, 4);
          if (!y) continue;
          if (!byYear[y]) byYear[y] = {};
          byYear[y][date] = dayMap[date];
        }
        for (const y of Object.keys(byYear)) {
          tasks.push(fb.setDay(uid, hid, +y, byYear[y]).catch(() => {}));
        }
      }
      const ledgerList = Array.isArray(snapshot.ledger) ? snapshot.ledger : [];
      if (ledgerList.length) {
        const byMonth = {};
        for (const entry of ledgerList) {
          if (!entry || !entry.key) continue;
          const m = String(entry.activityDate || entry.txDate || new Date().toISOString().slice(0, 10)).slice(0, 7);
          if (!byMonth[m]) byMonth[m] = {};
          byMonth[m][entry.key] = entry;
        }
        for (const m of Object.keys(byMonth)) {
          tasks.push(fb.putLedgerMonth(uid, m, byMonth[m]).catch(() => {}));
        }
      }
      if (snapshot.dhikr && typeof snapshot.dhikr === 'object' && snapshot.dhikr.updatedAt) {
        tasks.push(fb.saveDhikr(uid, snapshot.dhikr).catch(() => {}));
      }
      await Promise.all(tasks);
      return { migrated: true };
    },
    async init() {
      const fbUser = await withTimeout(waitForFirebaseReady(), 3800);
      if (fbUser && fbUser.uid && window.LUFirebase) {
        return Store.switchToFirebase(fbUser.uid);
      }

      let db = null, uid = null;
      try {
        if (window.claude && window.claude.use) {
          db = await withTimeout(window.claude.use('db'), 5000);
          const user = db ? await withTimeout(window.claude.use('user'), 3000) : null;
          uid = user ? await user.id() : null;
        }
      } catch (e) { db = null; }
      if (db && uid) {
        Store.mode = 'cloud';
        Store.uid = uid;
        Store.cloudProvider = 'claude';
        Store.readOnly = false;
        Store.db = db;
        Store.root = db.doc('data/users/' + Store.uid + '/profile');
        return Store.mode;
      }
      return Store.switchToMemory();
    },
    subscribe(h) {
      if (Store._unsub) { try { Store._unsub(); } catch (e) { /* ignore */ } }
      if (Store.cloudProvider === 'firebase' && window.LUFirebase && Store.uid) {
        const un = window.LUFirebase.subscribePersonal(Store.uid, {
          profile: (d) => h.profile(d || null),
          habits: (list) => h.habits(Array.isArray(list) ? list : []),
          projects: (list) => h.projects && h.projects(Array.isArray(list) ? list : []),
          links: (list) => h.links && h.links(Array.isArray(list) ? list : []),
          logs: (docs) => h.logs(Array.isArray(docs) ? docs : []),
          xp: (docs) => h.xp(Array.isArray(docs) ? docs : []),
          dhikr: (d) => h.dhikr && h.dhikr(d || readLocalDhikr()),
          error: (e) => h.error && h.error(e),
        });
        Store._unsub = un;
        return un;
      }
      const un = [];
      const err = (e) => h.error && h.error(e);
      un.push(Store.root.onSnapshot((s) => h.profile(s.exists ? s.data() : null, s.metadata), err));
      un.push(Store.root.collection('habits').onSnapshot((s) => h.habits(s.docs.map((d) => d.data()), s.metadata), err));
      un.push(Store.root.collection('projects').onSnapshot((s) => h.projects && h.projects(s.docs.map((d) => d.data()), s.metadata), err));
      un.push(Store.root.collection('logs').onSnapshot((s) => h.logs(s.docs.map((d) => d.data()), s.metadata), err));
      un.push(Store.root.collection('xp').onSnapshot((s) => h.xp(s.docs.map((d) => d.data()), s.metadata), err));
      un.push(Store.root.collection('dhikr').doc('state').onSnapshot((s) => h.dhikr && h.dhikr(s.exists ? s.data() : readLocalDhikr(), s.metadata), err));
      un.push(Store.root.collection('links').onSnapshot((s) => h.links && h.links(s.docs.map((d) => d.data()), s.metadata), err));
      const fn = () => un.forEach((u) => u());
      Store._unsub = fn;
      return fn;
    },
    async _write(ref, create, patch) {
      const run = async () => {
        try { await ref.update(patch); }
        catch (e) { if (e && e.code === 'invalid_argument') await ref.set(create); else throw e; }
      };
      try { await run(); } catch (e) {
        if (e && e.code === 'unavailable') { await new Promise((r) => setTimeout(r, 400 + Math.random() * 400)); await run(); } else throw e;
      }
    },
    _guard(e) { if (e && (e.code === 'invalid_argument' || e.code === 'revoked')) Store.readOnly = true; throw e; },
    saveProfile(p) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:profile', () => window.LUFirebase.saveAccountProfile(Store.uid, p).catch(Store._guard));
      }
      const ref = Store.root;
      return enqueue(ref.path, () => Store._write(ref, p, p).catch(Store._guard));
    },
    saveHabit(h) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:habit:' + h.id, () => window.LUFirebase.saveHabit(Store.uid, h).catch(Store._guard));
      }
      const ref = Store.root.collection('habits').doc(h.id);
      return enqueue(ref.path, () => ref.set(h).catch(Store._guard));
    },
    deleteHabit(id, years) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:habit:' + id, () => window.LUFirebase.deleteHabit(Store.uid, id, years).catch(Store._guard));
      }
      const cleanYears = Array.isArray(years) ? [...new Set(years.map((y) => Math.trunc(Number(y))).filter((y) => y >= 1970 && y <= 2200))] : [];
      const ref = Store.root.collection('habits').doc(id);
      return enqueue(ref.path, async () => {
        await ref.delete().catch(Store._guard);
        for (const yr of cleanYears) {
          await Store.root.collection('logs').doc(id + '_' + yr).delete().catch(() => {});
        }
      });
    },
    saveProject(pr) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:proj:' + pr.id, () => window.LUFirebase.saveProject(Store.uid, pr).catch(Store._guard));
      }
      const ref = Store.root.collection('projects').doc(pr.id);
      return enqueue(ref.path, () => ref.set(pr).catch(Store._guard));
    },
    deleteProject(id) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:proj:' + id, () => window.LUFirebase.deleteProject(Store.uid, id).catch(Store._guard));
      }
      const ref = Store.root.collection('projects').doc(id);
      return enqueue(ref.path, () => ref.delete().catch(Store._guard));
    },
    saveLink(lk) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:link:' + lk.id, () => window.LUFirebase.saveLink(Store.uid, lk).catch(Store._guard));
      }
      const ref = Store.root.collection('links').doc(lk.id);
      return enqueue(ref.path, () => ref.set(lk).catch(Store._guard));
    },
    deleteLink(id) {
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:link:' + id, () => window.LUFirebase.deleteLink(Store.uid, id).catch(Store._guard));
      }
      const ref = Store.root.collection('links').doc(id);
      return enqueue(ref.path, () => ref.delete().catch(Store._guard));
    },
    saveDhikr(data) {
      writeLocalDhikr(data);
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:dhikr', () => window.LUFirebase.saveDhikr(Store.uid, data).catch(Store._guard));
      }
      const ref = Store.root.collection('dhikr').doc('state');
      return enqueue(ref.path, () => ref.set(data).catch(Store._guard));
    },
    setDay(habitId, date, entry) {
      const year = +date.slice(0, 4);
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:log:' + habitId + '_' + year, () => window.LUFirebase.setDay(Store.uid, habitId, year, { [date]: entry }).catch(Store._guard));
      }
      const ref = Store.root.collection('logs').doc(habitId + '_' + year);
      return enqueue(ref.path, () => Store._write(ref, { habitId, year, days: { [date]: entry } }, { days: { [date]: entry } }).catch(Store._guard));
    },
    putLedger(entry) {
      const month = String(entry.activityDate || entry.txDate || new Date().toISOString().slice(0, 10)).slice(0, 7);
      if (Store.cloudProvider === 'firebase' && window.LUFirebase) {
        return enqueue('fb:xp:' + month, () => window.LUFirebase.putLedgerMonth(Store.uid, month, { [entry.key]: entry }).catch(Store._guard));
      }
      const ref = Store.root.collection('xp').doc(month);
      return enqueue(ref.path, () => Store._write(ref, { month, entries: { [entry.key]: entry } }, { entries: { [entry.key]: entry } }).catch(Store._guard));
    },
  };
  window.Store = Store;
})();
