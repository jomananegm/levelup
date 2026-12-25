/* Dual real-time sync store for LEVEL UP Together:
   - Real Express REST API + WebSocket (/ws/together) for zero-friction live multiplayer sync across devices/browsers
   - Optional Google Auth + Cloud Firestore sync when signed in via window.LUFirebase */
(function () {
  'use strict';

  const UID_KEY = 'lu_together_uid_v1';
  const PREFS_KEY = 'lu_together_share_v1';

  function getOrCreateLocalUid() {
    try {
      const existing = localStorage.getItem(UID_KEY);
      if (existing && /^[a-zA-Z0-9_-]{4,64}$/.test(existing)) return existing;
      const fresh = 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
      localStorage.setItem(UID_KEY, fresh);
      return fresh;
    } catch (e) {
      return 'u_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }
  }

  function readSharePrefs() {
    const def = (window.TOGETHER && window.TOGETHER.DEFAULT_SHARE_PREFS) || {
      habits: true, study: true, projects: true, pledges: true, streaks: true,
    };
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (!raw) return Object.assign({}, def);
      return Object.assign({}, def, JSON.parse(raw));
    } catch (e) {
      return Object.assign({}, def);
    }
  }

  function writeSharePrefs(prefs) {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (e) { /* ignore */ }
  }

  async function api(path, opts) {
    const res = await fetch(path, Object.assign({
      headers: { 'Content-Type': 'application/json' },
    }, opts || {}));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || ('http_' + res.status));
      err.code = data.error || ('http_' + res.status);
      throw err;
    }
    return data;
  }

  const bundles = new Map();
  let restPasses = [];
  let studySessions = [];
  let ws = null;
  let wsTimer = null;
  let wsFails = 0;
  let backoff = 800;
  let listeners = new Set();
  const fbCompUnsubs = new Map();
  let fbUserUnsubs = null;

  function emit(event, extra) {
    listeners.forEach((fn) => {
      try { fn({ event, extra }); } catch (e) { console.error(e); }
    });
  }

  function upsertBundle(b) {
    if (!b || !b.competition || !b.competition.id) return null;
    const id = b.competition.id;
    const prev = bundles.get(id) || {};
    const merged = {
      competition: b.competition || prev.competition,
      bossFight: b.bossFight || prev.bossFight || null,
      studyRoom: b.studyRoom || prev.studyRoom || null,
      recap: b.recap || prev.recap || null,
      feeds: Array.isArray(b.feeds) ? b.feeds : (prev.feeds || []),
    };
    bundles.set(id, merged);
    return merged;
  }

  function sendWsSubscribe() {
    if (!ws || ws.readyState !== 1) return;
    try {
      ws.send(JSON.stringify({
        type: 'subscribe',
        userId: TogetherStore.actor().uid,
        compIds: ['*', ...bundles.keys()],
      }));
    } catch (e) { /* ignore */ }
  }

  function connectWs() {
    if (ws && (ws.readyState === 0 || ws.readyState === 1)) return;
    try {
      const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
      ws = new WebSocket(proto + location.host + '/ws/together');
      ws.onopen = () => {
        backoff = 800;
        wsFails = 0;
        sendWsSubscribe();
        emit('ws:open');
      };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data || '{}');
          if (msg.type === 'together:update' && msg.bundle) {
            upsertBundle(msg.bundle);
            emit(msg.event || 'bundle:updated', msg.extra);
          }
        } catch (e) { /* ignore */ }
      };
      ws.onclose = () => {
        ws = null;
        if (wsTimer) clearTimeout(wsTimer);
        // No realtime backend here (static hosting): stop after a few tries instead of retrying forever.
        if (++wsFails > 4) return;
        wsTimer = setTimeout(() => {
          backoff = Math.min(8000, backoff * 1.5);
          connectWs();
          TogetherStore.loadAll().catch(() => {});
        }, backoff);
      };
      ws.onerror = () => {
        try { ws.close(); } catch (e) { /* ignore */ }
      };
    } catch (e) { /* ignore */ }
  }

  function watchFirestoreCompetition(compId) {
    const fb = window.LUFirebase;
    if (!fb || !fb.user || !fb.user.emailVerified || fbCompUnsubs.has(compId)) return;
    const un = fb.subscribeCompetition(compId, {
      competition: (c) => {
        if (!c) return;
        const cur = bundles.get(compId) || {};
        upsertBundle(Object.assign({}, cur, { competition: c }));
        emit('fb:comp', { compId });
      },
      boss: (b) => {
        if (!b) return;
        const cur = bundles.get(compId) || { competition: { id: compId } };
        upsertBundle(Object.assign({}, cur, { bossFight: b }));
        emit('fb:boss', { compId });
      },
      room: (r) => {
        if (!r) return;
        const cur = bundles.get(compId) || { competition: { id: compId } };
        upsertBundle(Object.assign({}, cur, { studyRoom: r }));
        emit('fb:room', { compId });
      },
      recap: (rc) => {
        if (!rc) return;
        const cur = bundles.get(compId) || { competition: { id: compId } };
        upsertBundle(Object.assign({}, cur, { recap: rc }));
        emit('fb:recap', { compId });
      },
      feeds: (feeds) => {
        const cur = bundles.get(compId) || { competition: { id: compId } };
        upsertBundle(Object.assign({}, cur, { feeds }));
        emit('fb:feeds', { compId });
      },
      error: () => { /* handled cleanly by fallback REST/WS */ },
    });
    fbCompUnsubs.set(compId, un);
  }

  function syncFirebaseSubscriptions() {
    const fb = window.LUFirebase;
    if (fbUserUnsubs) { try { fbUserUnsubs(); } catch (e) { /* ignore */ } fbUserUnsubs = null; }
    fbCompUnsubs.forEach((u) => { try { u(); } catch (e) { /* ignore */ } });
    fbCompUnsubs.clear();
    if (!fb || !fb.user || !fb.user.emailVerified) return;

    const uid = fb.user.uid;
    fbUserUnsubs = fb.subscribeUserSocial(uid, {
      memberships: (list) => {
        for (const m of list || []) {
          if (m && m.competitionId) watchFirestoreCompetition(m.competitionId);
        }
      },
      restPasses: (list) => {
        if (Array.isArray(list)) {
          const map = new Map();
          restPasses.forEach((p) => map.set(p.id, p));
          list.forEach((p) => map.set(p.id, p));
          restPasses = [...map.values()];
          emit('fb:restPasses');
        }
      },
      studySessions: (list) => {
        if (Array.isArray(list)) {
          const map = new Map();
          studySessions.forEach((s) => map.set(s.id, s));
          list.forEach((s) => map.set(s.id, s));
          studySessions = [...map.values()];
          emit('fb:studySessions');
        }
      },
      error: () => {},
    });
  }

  const TogetherStore = {
    localUid: getOrCreateLocalUid(),

    actor() {
      const fb = window.LUFirebase;
      const appS = window.App && window.App.S;
      const profile = (appS && appS.profile) || {};
      const fbUser = fb && fb.user;
      const uid = (fbUser && fbUser.uid) || TogetherStore.localUid;
      const fallbackName = (profile.displayName || '').trim() || (fbUser && fbUser.displayName) || 'Player';
      const photoURL = (fbUser && fbUser.photoURL) || profile.photoURL || '';
      const sum = window.App && window.App.summary ? window.App.summary() : { total: 0 };
      const lv = window.LU && window.LU.levelFromXP ? window.LU.levelFromXP(sum.total || 0) : { level: 1 };
      return {
        uid,
        displayName: fallbackName,
        photoURL,
        level: lv.level || 1,
        isCloud: !!(fbUser && fbUser.emailVerified),
        sharePrefs: TogetherStore.getSharePrefs(),
      };
    },

    getSharePrefs() {
      const appS = window.App && window.App.S;
      if (appS && appS.profile && appS.profile.privacyPrefs) {
        return Object.assign({}, readSharePrefs(), appS.profile.privacyPrefs);
      }
      return readSharePrefs();
    },

    async saveSharePrefs(next) {
      const merged = Object.assign({}, TogetherStore.getSharePrefs(), next || {});
      writeSharePrefs(merged);
      if (window.App && window.App.saveProfile) {
        await window.App.saveProfile({ privacyPrefs: merged }).catch(() => {});
      }
      return merged;
    },

    listBundles() {
      return [...bundles.values()].sort((a, b) => {
        const ca = a.competition || {};
        const cb = b.competition || {};
        if (ca.status !== cb.status) return ca.status === 'active' ? -1 : 1;
        return String(cb.createdAt || '').localeCompare(String(ca.createdAt || ''));
      });
    },

    getBundle(compId) {
      return bundles.get(compId) || null;
    },

    getRestPasses() {
      return [...restPasses];
    },

    getStudySessions() {
      return [...studySessions];
    },

    subscribe(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },

    async init() {
      connectWs();
      if (window.LUFirebase && typeof window.LUFirebase.onAuthChange === 'function') {
        window.LUFirebase.onAuthChange(() => {
          syncFirebaseSubscriptions();
          TogetherStore.loadAll().catch(() => {});
        });
      }
      await TogetherStore.loadAll().catch(() => {});
    },

    async loadAll() {
      const uid = TogetherStore.actor().uid;
      const data = await api('/api/together/state?userId=' + encodeURIComponent(uid));
      bundles.clear();
      for (const b of data.bundles || []) upsertBundle(b);
      if (Array.isArray(data.restPasses)) restPasses = data.restPasses;
      if (Array.isArray(data.studySessions)) studySessions = data.studySessions;
      sendWsSubscribe();
      emit('loaded');
      return data;
    },

    async refreshCompetition(compId) {
      const b = await api('/api/together/competitions/' + encodeURIComponent(compId));
      upsertBundle(b);
      sendWsSubscribe();
      emit('refreshed', { compId });
      return b;
    },

    async createCompetition(createdObj, creatorFeed) {
      const payload = {
        competition: createdObj.competition,
        invitation: createdObj.invitation,
        bossFight: createdObj.bossFight,
        creatorFeed,
      };
      const bundle = await api('/api/together/competitions', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      upsertBundle(bundle);
      sendWsSubscribe();

      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified) {
        const uid = fb.user.uid;
        await fb.createCompetitionBundle({
          competition: createdObj.competition,
          invitation: createdObj.invitation,
          bossFight: createdObj.bossFight,
          creatorFeed,
          membership: {
            competitionId: createdObj.competition.id,
            userId: uid,
            name: createdObj.competition.name,
            mode: createdObj.competition.mode,
            role: 'owner',
            status: 'active',
          },
        }).catch(() => {});
        watchFirestoreCompetition(createdObj.competition.id);
      }

      emit('competition:created', { compId: createdObj.competition.id });
      return bundle;
    },

    async resolveInvite(inviteCode) {
      const code = String(inviteCode || '').trim();
      if (!code) return null;
      try {
        return await api('/api/together/invitations/' + encodeURIComponent(code));
      } catch (e) {
        const fb = window.LUFirebase;
        if (fb && fb.user && fb.user.emailVerified) {
          const inv = await fb.resolveInvitation(code).catch(() => null);
          if (inv) return { invitation: inv, memberCount: 1 };
        }
        throw e;
      }
    },

    async joinCompetition(competitionId, inviteCode, memberFeed, invitationMeta) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(competitionId) + '/join', {
        method: 'POST',
        body: JSON.stringify({ inviteCode, memberFeed }),
      });
      upsertBundle(bundle);
      sendWsSubscribe();

      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified) {
        await fb.joinCompetitionBundle({
          competitionId,
          inviteCode,
          memberFeed,
          membership: {
            competitionId,
            userId: fb.user.uid,
            name: (invitationMeta && invitationMeta.competitionName) || (bundle.competition && bundle.competition.name) || 'Competition',
            mode: (invitationMeta && invitationMeta.mode) || (bundle.competition && bundle.competition.mode) || 'study',
            role: 'member',
            status: 'active',
          },
        }).catch(() => {});
        watchFirestoreCompetition(competitionId);
      }

      emit('member:joined', { compId: competitionId });
      return bundle;
    },

    async syncMemberFeed(compId, feed) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(compId) + '/feed', {
        method: 'POST',
        body: JSON.stringify(feed),
      });
      upsertBundle(bundle);

      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified && feed.userId === fb.user.uid) {
        fb.updateMemberFeed(compId, feed.userId, feed).catch(() => {});
      }
      emit('feed:synced', { compId });
      return bundle;
    },

    async updateBoss(compId, patch) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(compId) + '/boss', {
        method: 'POST',
        body: JSON.stringify(patch),
      });
      upsertBundle(bundle);

      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified) {
        fb.updateBossFight(compId, 'main', patch).catch(() => {});
      }
      emit('boss:updated', { compId });
      return bundle;
    },

    async sendCheer(compId, payload) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(compId) + '/cheer', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      upsertBundle(bundle);
      emit('cheer:sent', { compId });
      return bundle;
    },

    async roomAction(compId, payload) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(compId) + '/room', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      upsertBundle(bundle);
      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified && bundle && bundle.studyRoom) {
        fb.saveStudyRoom(compId, 'main', bundle.studyRoom).catch(() => {});
      }
      emit('room:updated', { compId });
      return bundle;
    },

    async saveRestPass(pass, today) {
      const uid = TogetherStore.actor().uid;
      const data = await api('/api/together/users/' + encodeURIComponent(uid) + '/rest-passes', {
        method: 'POST',
        body: JSON.stringify(Object.assign({}, pass, { today })),
      });
      if (Array.isArray(data.restPasses)) restPasses = data.restPasses;
      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified && data.pass) {
        fb.saveRestPass(fb.user.uid, data.pass).catch(() => {});
      }
      emit('restPasses:updated');
      return data;
    },

    async recordStudySession(session) {
      const uid = TogetherStore.actor().uid;
      const data = await api('/api/together/users/' + encodeURIComponent(uid) + '/study-sessions', {
        method: 'POST',
        body: JSON.stringify(session),
      });
      if (Array.isArray(data.studySessions)) studySessions = data.studySessions;
      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified && data.session) {
        fb.saveStudySession(fb.user.uid, data.session).catch(() => {});
      }
      emit('studySessions:updated');
      return data;
    },

    async endSeason(compId, recap) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(compId) + '/end', {
        method: 'POST',
        body: JSON.stringify(recap),
      });
      upsertBundle(bundle);
      const fb = window.LUFirebase;
      if (fb && fb.user && fb.user.emailVerified) {
        fb.endSeasonWithRecap(compId, recap).catch(() => {});
      }
      emit('season:ended', { compId });
      return bundle;
    },

    async rematch(prevCompId, nextCreated) {
      const bundle = await api('/api/together/competitions/' + encodeURIComponent(prevCompId) + '/rematch', {
        method: 'POST',
        body: JSON.stringify({
          competition: nextCreated.competition,
          invitation: nextCreated.invitation,
          bossFight: nextCreated.bossFight,
        }),
      });
      upsertBundle(bundle);
      sendWsSubscribe();
      emit('season:rematch', { compId: nextCreated.competition.id });
      return bundle;
    },

    _authBusy: false,

    async signInWithGoogle() {
      if (!window.LUFirebase) throw new Error('firebase_unavailable');
      TogetherStore._authBusy = true;
      try {
        const prevWasMemory = !window.Store || window.Store.cloudProvider !== 'firebase';
        const localSnapshot = prevWasMemory && window.App && window.App.S ? {
          profile: Object.assign({}, window.App.S.profile || {}),
          habits: [...(window.App.S.habits || [])],
          projects: [...(window.App.S.projects || [])],
          links: [...(window.App.S.links || [])],
          logs: JSON.parse(JSON.stringify(window.App.S.logs || {})),
          ledger: window.App.ledgerList ? window.App.ledgerList() : [],
          dhikr: window.App.S.dhikr ? JSON.parse(JSON.stringify(window.App.S.dhikr)) : null,
        } : null;

        const user = await window.LUFirebase.signIn();
        if (user && user.uid && window.Store && prevWasMemory) {
          const hasAnyLocal = localSnapshot && (
            localSnapshot.habits.length > 0 ||
            localSnapshot.projects.length > 0 ||
            localSnapshot.links.length > 0 ||
            localSnapshot.ledger.length > 0 ||
            !!(localSnapshot.dhikr && localSnapshot.dhikr.updatedAt)
          );
          if (hasAnyLocal && typeof window.Store.migrateSnapshotToFirebase === 'function') {
            await window.Store.migrateSnapshotToFirebase(user.uid, localSnapshot).catch(() => {});
          }
        }
        if (window.App && typeof window.App.rebindStore === 'function') {
          await window.App.rebindStore(user || null);
        }
        syncFirebaseSubscriptions();
        await TogetherStore.loadAll().catch(() => {});
        emit('auth:changed');
        return user;
      } finally {
        TogetherStore._authBusy = false;
      }
    },

    async signOutGoogle() {
      if (!window.LUFirebase) return;
      TogetherStore._authBusy = true;
      try {
        await window.LUFirebase.signOut();
        if (window.App && typeof window.App.rebindStore === 'function') {
          await window.App.rebindStore(null);
        }
        syncFirebaseSubscriptions();
        await TogetherStore.loadAll().catch(() => {});
        emit('auth:changed');
      } finally {
        TogetherStore._authBusy = false;
      }
    },
  };

  window.TogetherStore = TogetherStore;
})();
