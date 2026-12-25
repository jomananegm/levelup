/* LEVEL UP Together core: pure competition, Boss Fight, pledges, Rest Pass, Live Study Room, titles & recap logic. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./core.js'));
  } else {
    root.TOGETHER = factory(root.LU);
  }
})(typeof self !== 'undefined' ? self : this, function (LU) {
  'use strict';

  const MODES = ['study', 'lockin'];
  const LOCKIN_BRANDING = {
    headline: 'LOCK-IN MODE',
    callout: 'HUSS HUSS HUSS 🏃',
    tagline: 'While everyone is out partying...',
  };
  const REMATCH_TAGLINE = 'Next Season. Stronger Together.';
  const REST_PASSES_PER_WEEK = 2;

  const PREDEFINED_CHEERS = [
    { id: 'keep_going', en: 'Keep Going!', ar: 'استمر! لا تتوقف', icon: 'flame' },
    { id: 'nice_work', en: 'Nice Work!', ar: 'أداء ممتاز!', icon: 'check' },
    { id: 'lets_lock_in', en: "Let's Lock In!", ar: 'يلا نركز وننجز!', icon: 'bolt' },
    { id: 'getting_closer', en: "You're Getting Closer!", ar: 'أنت تقترب من الهدف!', icon: 'target' },
    { id: 'great_comeback', en: 'Great Comeback!', ar: 'عودة قوية!', icon: 'star' },
    { id: 'huss', en: 'HUSS HUSS HUSS 🏃', ar: 'HUSS HUSS HUSS 🏃', icon: 'bolt' },
  ];

  const DEFAULT_SHARE_PREFS = {
    habits: true,
    study: true,
    projects: true,
    pledges: true,
    streaks: true,
  };

  const PLEDGE_TEMPLATES = {
    study: [
      { id: 'study_4h', metric: 'study_hours', target: 4, en: "I'll study for 4 hours today.", ar: 'سأذاكر 4 ساعات اليوم.' },
      { id: 'lectures_3', metric: 'lectures', target: 3, en: "I'll complete 3 lectures.", ar: 'سأنهي 3 محاضرات اليوم.' },
      { id: 'study_2h', metric: 'study_hours', target: 2, en: "I'll focus for 2 hours today.", ar: 'سأركز ساعتين في المذاكرة اليوم.' },
    ],
    lockin: [
      { id: 'workout_1', metric: 'workout', target: 1, en: "I'll finish today's workout.", ar: 'سأنهي تمرين اليوم.' },
      { id: 'all_habits', metric: 'scheduled_habits', target: 0, en: "I'll complete all my scheduled habits.", ar: 'سأنهي كل عاداتي المجدولة اليوم.' },
      { id: 'tasks_3', metric: 'tasks', target: 3, en: "I'll complete 3 project tasks today.", ar: 'سأنهي 3 مهام من مشاريعي اليوم.' },
    ],
  };

  function defaultMilestonesForMode(mode) {
    if (mode === 'study') {
      return [
        { id: 'ms_25h', metric: 'study_hours', target: 25, titleEn: '25 Study Hours', titleAr: '25 ساعة مذاكرة', badgeId: 'group_study_25h' },
        { id: 'ms_50h', metric: 'study_hours', target: 50, titleEn: '50 Study Hours', titleAr: '50 ساعة مذاكرة', badgeId: 'group_study_50h' },
        { id: 'ms_100h', metric: 'study_hours', target: 100, titleEn: '100 Study Hours', titleAr: '100 ساعة مذاكرة', badgeId: 'group_study_100h' },
        { id: 'ms_50lec', metric: 'tasks', target: 50, titleEn: '50 Completed Lectures / Tasks', titleAr: '50 محاضرة / مهمة مكتملة', badgeId: 'group_lectures_50' },
        { id: 'ms_100sess', metric: 'study_sessions', target: 100, titleEn: '100 Focus Sessions', titleAr: '100 جلسة تركيز', badgeId: 'group_sessions_100' },
      ];
    }
    return [
      { id: 'ml_500xp', metric: 'xp', target: 500, titleEn: '500 Combined XP', titleAr: '500 نقطة XP جماعية', badgeId: 'group_xp_500' },
      { id: 'ml_100hab', metric: 'habits', target: 100, titleEn: '100 Completed Habits', titleAr: '100 عادة مكتملة', badgeId: 'group_habits_100' },
      { id: 'ml_20wrk', metric: 'workouts', target: 20, titleEn: '20 Completed Workouts', titleAr: '20 تمرينًا مكتملًا', badgeId: 'group_workouts_20' },
      { id: 'ml_30tsk', metric: 'tasks', target: 30, titleEn: '30 Completed Tasks', titleAr: '30 مهمة مكتملة', badgeId: 'group_tasks_30' },
    ];
  }

  function defaultBossForMode(mode) {
    if (mode === 'study') {
      return { name: 'FINAL EXAMS BOSS', metric: 'study_hours', targetHP: 100 };
    }
    return { name: 'DISCIPLINE TITAN', metric: 'xp', targetHP: 500 };
  }

  function cleanId(raw, fallbackPrefix) {
    const s = String(raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120);
    return s || (LU.newId(fallbackPrefix || 'id'));
  }

  function generateInviteCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'LU';
    for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
    return code;
  }

  function buildInviteUrl(origin, inviteCode) {
    const cleanOrigin = String(origin || '').replace(/\/+$/, '');
    const code = encodeURIComponent(String(inviteCode || '').trim());
    return cleanOrigin + '/?invite=' + code + '#together-join-' + code;
  }

  function parseInviteCode(search, hash) {
    const s = String(search || '');
    const h = String(hash || '');
    const qMatch = s.match(/(?:^\?|&)invite=([a-zA-Z0-9_-]{4,64})/);
    if (qMatch) return qMatch[1];
    const hMatch = h.match(/^#?together-join-([a-zA-Z0-9_-]{4,64})$/);
    if (hMatch) return hMatch[1];
    return null;
  }

  function buildShareLinks(inviteUrl, compName, mode, lang) {
    const modeLabel = mode === 'study'
      ? (lang === 'ar' ? 'وضع المذاكرة' : 'Study Mode')
      : LOCKIN_BRANDING.headline + ' · ' + LOCKIN_BRANDING.callout;
    const text = lang === 'ar'
      ? `انضم معي إلى تحدي "${compName}" في LEVEL UP Together (${modeLabel}): ${inviteUrl}`
      : `Join me in "${compName}" on LEVEL UP Together (${modeLabel}): ${inviteUrl}`;
    return {
      text,
      whatsappUrl: 'https://wa.me/?text=' + encodeURIComponent(text),
      telegramUrl: 'https://t.me/share/url?url=' + encodeURIComponent(inviteUrl) + '&text=' + encodeURIComponent(text),
    };
  }

  function validateCompetition(p) {
    const errs = [];
    const name = String((p && p.name) || '').trim();
    if (!name || name.length > 100) errs.push('name');
    if (!MODES.includes(p && p.mode)) errs.push('mode');
    const sd = String((p && p.startDate) || '');
    const ed = String((p && p.endDate) || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sd) || !/^\d{4}-\d{2}-\d{2}$/.test(ed) || ed < sd) errs.push('dates');
    const bossHP = Number(p && p.bossTargetHP);
    if (!(bossHP >= 1 && bossHP <= 1000000)) errs.push('bossTarget');
    const validMetrics = (p && p.mode) === 'study'
      ? ['study_hours', 'study_sessions', 'xp']
      : ['xp', 'habits', 'tasks'];
    if (p && p.bossMetric && !validMetrics.includes(p.bossMetric)) errs.push('bossMetric');
    return errs;
  }

  function newCompetition(p, ownerUid, now, tz) {
    const tNow = now || new Date();
    const today = LU.localDate(tNow, tz || LU.DEFAULT_TZ);
    const mode = MODES.includes(p && p.mode) ? p.mode : 'study';
    const defBoss = defaultBossForMode(mode);
    const compId = cleanId(p && p.id, 'cmp');
    const inviteCode = cleanId(p && p.inviteCode, 'LU') || generateInviteCode();
    const startDate = (p && p.startDate) || today;
    const endDate = (p && p.endDate) || LU.addDays(startDate, 29);
    const bossMetric = p && p.bossMetric ? p.bossMetric : defBoss.metric;
    const bossTargetHP = Math.max(1, Math.round(Number(p && p.bossTargetHP) || defBoss.targetHP));
    const bossName = String((p && p.bossName) || defBoss.name).trim().slice(0, 100) || defBoss.name;
    const milestones = Array.isArray(p && p.milestones) && p.milestones.length
      ? p.milestones.slice(0, 20)
      : defaultMilestonesForMode(mode);
    const createdIso = tNow.toISOString();

    const competition = {
      id: compId,
      name: String((p && p.name) || '').trim().slice(0, 100),
      mode,
      ownerId: cleanId(ownerUid, 'u'),
      inviteCode,
      startDate,
      endDate,
      status: 'active',
      seasonNumber: Math.max(1, Number(p && p.seasonNumber) || 1),
      previousCompetitionId: (p && p.previousCompetitionId) || '',
      memberUids: [cleanId(ownerUid, 'u')],
      dailyPledgeBonusXP: Math.min(100, Math.max(0, Number(p && p.dailyPledgeBonusXP != null ? p.dailyPledgeBonusXP : 20))),
      milestones,
      createdAt: createdIso,
      updatedAt: createdIso,
    };

    const invitation = {
      inviteCode,
      competitionId: compId,
      competitionName: competition.name,
      mode,
      ownerId: competition.ownerId,
      startDate,
      endDate,
      active: true,
      createdAt: createdIso,
    };

    const bossFight = {
      id: 'main',
      competitionId: compId,
      ownerId: competition.ownerId,
      name: bossName,
      metric: bossMetric,
      targetHP: bossTargetHP,
      defeatedAt: '',
      createdAt: createdIso,
      updatedAt: createdIso,
    };

    return { competition, invitation, bossFight };
  }

  /* --------------------------------------------------- Verified Activity Sync */
  function localHourOf(iso, tz) {
    if (!iso) return 12;
    const d = new Date(iso);
    if (isNaN(d.getTime())) return 12;
    try {
      const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || LU.DEFAULT_TZ, hour: '2-digit', hour12: false });
      const parts = f.formatToParts(d);
      const h = Number((parts.find((x) => x.type === 'hour') || {}).value);
      return isNaN(h) ? 12 : (h === 24 ? 0 : h);
    } catch (e) {
      return d.getUTCHours();
    }
  }

  function isStudyHabit(h) {
    if (!h) return false;
    if (h.category === 'knowledge' && h.tracking === 'duration') return true;
    const name = String(h.name || '').toLowerCase();
    return /\b(study|lecture|exam|course|revision|deep work)\b|مذاكر|مذاكرة|دراسة|محاضرة|كورس/.test(name);
  }

  function extractWindowStats(params, winStart, winEnd) {
    const { habits, logs, projects, ledger, studySessions, sharePrefs, tz } = params;
    const prefs = Object.assign({}, DEFAULT_SHARE_PREFS, sharePrefs || {});
    const seenKeys = new Set();
    const inWin = (d) => !!d && (!winStart || d >= winStart) && (!winEnd || d <= winEnd);

    let studyMinutes = 0;
    let studySessionsCount = 0;
    let earlyBirdSessions = 0;
    let habitsCompleted = 0;
    let workoutsCompleted = 0;
    let tasksCompleted = 0;
    let projectsCompleted = 0;
    let xpEarned = 0;
    const activeDaySet = new Set();

    // 1. Live Study Room verified sessions
    if (prefs.study !== false) {
      for (const s of studySessions || []) {
        if (!s || !s.verified || !inWin(s.activityDate)) continue;
        const key = 'ss_' + s.id;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        const mins = Math.max(0, Number(s.minutes) || 0);
        studyMinutes += mins;
        studySessionsCount += 1;
        if (Number(s.localHour) < 12) earlyBirdSessions += 1;
        activeDaySet.add(s.activityDate);
      }
    }

    // 2. Verified habit logs
    if (prefs.habits !== false) {
      for (const h of habits || []) {
        const days = (logs && logs[h.id]) || {};
        const studyH = isStudyHabit(h);
        for (const d of Object.keys(days)) {
          if (!inWin(d)) continue;
          const entry = days[d];
          const val = LU.dayValue(entry);
          if (studyH && prefs.study !== false && h.tracking === 'duration' && val > 0) {
            const sKey = 'hs_' + h.id + '_' + d;
            if (!seenKeys.has(sKey)) {
              seenKeys.add(sKey);
              studyMinutes += val;
              if (LU.isDone(h, entry)) {
                studySessionsCount += 1;
                if (localHourOf(entry && entry.u, tz) < 12) earlyBirdSessions += 1;
              }
              activeDaySet.add(d);
            }
          }
          if (LU.isDone(h, entry)) {
            const hKey = 'hd_' + h.id + '_' + d;
            if (!seenKeys.has(hKey)) {
              seenKeys.add(hKey);
              habitsCompleted += 1;
              if (h.category === 'fitness') workoutsCompleted += 1;
              activeDaySet.add(d);
            }
          }
        }
      }
    }

    // 3. Verified project tasks
    if (prefs.projects !== false) {
      for (const pr of projects || []) {
        if (!pr) continue;
        let allDoneInWin = (pr.tasks || []).length > 0;
        let hasWinTask = false;
        for (const tk of pr.tasks || []) {
          if (!tk || !tk.done) { allDoneInWin = false; continue; }
          if (inWin(tk.doneAt)) {
            const tKey = 'pt_' + pr.id + '_' + tk.id;
            if (!seenKeys.has(tKey)) {
              seenKeys.add(tKey);
              tasksCompleted += 1;
              hasWinTask = true;
              if (tk.doneAt) activeDaySet.add(tk.doneAt);
            }
          }
        }
        if (allDoneInWin && hasWinTask) projectsCompleted += 1;
      }
    }

    // 4. Verified real LEVEL UP XP ledger entries (no separate economy)
    for (const e of ledger || []) {
      if (!e || !e.key) continue;
      const d = e.activityDate || e.txDate;
      if (!inWin(d)) continue;
      if (prefs.habits === false && (e.source === 'habit_log' || e.source === 'weekly_bonus')) continue;
      if (prefs.projects === false && (e.source === 'project_task' || e.source === 'project_bonus')) continue;
      if (prefs.study === false && e.source === 'study_room') continue;
      if (prefs.pledges === false && e.source === 'daily_pledge') continue;
      if (seenKeys.has('xp_' + e.key)) continue;
      seenKeys.add('xp_' + e.key);
      xpEarned += Number(e.amount) || 0;
    }

    return {
      studyMinutes: Math.round(studyMinutes),
      studyHours: Math.round((studyMinutes / 60) * 100) / 100,
      studySessions: studySessionsCount,
      earlyBirdSessions,
      habitsCompleted,
      workoutsCompleted,
      tasksCompleted,
      projectsCompleted,
      xpEarned: Math.max(0, Math.round(xpEarned)),
      activeDays: activeDaySet.size,
      lifeActivities: habitsCompleted + tasksCompleted + studySessionsCount,
    };
  }

  function extractVerifiedStats(params) {
    const tz = params.tz || LU.DEFAULT_TZ;
    const today = params.today || LU.localDate(params.now || new Date(), tz);
    const start = params.startDate || today;
    const end = params.endDate || today;
    const effEnd = end < today ? end : today;
    const cur = extractWindowStats(params, start, end);

    // Equivalent-period comeback comparison:
    // If season spans >= 14 days, compare latest 7 days vs prior 7 days; otherwise compare elapsed season vs equal preceding span.
    const elapsedDays = Math.max(1, LU.diffDays(start, effEnd) + 1);
    const compLen = elapsedDays >= 14 ? 7 : Math.max(7, elapsedDays);
    const curWinEnd = effEnd;
    const curWinStart = LU.addDays(curWinEnd, -(compLen - 1));
    const prevWinEnd = LU.addDays(curWinStart, -1);
    const prevWinStart = LU.addDays(prevWinEnd, -(compLen - 1));

    const curWindow = extractWindowStats(params, curWinStart, curWinEnd);
    const prevWindow = extractWindowStats(params, prevWinStart, prevWinEnd);
    const mode = params.mode || 'lockin';

    const curScore = mode === 'study'
      ? Math.round((curWindow.studyHours * 100) + curWindow.studySessions * 20)
      : curWindow.xpEarned + curWindow.habitsCompleted * 10;
    const prevScore = mode === 'study'
      ? Math.round((prevWindow.studyHours * 100) + prevWindow.studySessions * 20)
      : prevWindow.xpEarned + prevWindow.habitsCompleted * 10;

    const delta = curScore - prevScore;
    const returnedAfterLull = prevWindow.activeDays <= 1 && curWindow.activeDays >= 3;
    const habitsGain = curWindow.habitsCompleted - prevWindow.habitsCompleted;
    const consistencyGain = curWindow.activeDays - prevWindow.activeDays;
    const comebackEligible = delta > 0 || returnedAfterLull || habitsGain > 0 || consistencyGain > 0;

    return Object.assign({}, cur, {
      comebackDelta: Math.max(0, delta),
      prevWindowScore: prevScore,
      curWindowScore: curScore,
      returnedAfterLull,
      habitsGain,
      consistencyGain,
      comebackEligible,
      lastSyncedAt: (params.now || new Date()).toISOString(),
    });
  }

  /* ------------------------------------------------------------- Boss Fight */
  function metricValueFromStats(stats, metric) {
    const s = stats || {};
    switch (metric) {
      case 'study_hours': return Math.round(((Number(s.studyMinutes) || 0) / 60) * 100) / 100;
      case 'study_sessions': return Number(s.studySessions) || 0;
      case 'xp': return Number(s.xpEarned) || 0;
      case 'habits': return Number(s.habitsCompleted) || 0;
      case 'workouts': return Number(s.workoutsCompleted) || 0;
      case 'tasks': return Number(s.tasksCompleted) || 0;
      default: return Number(s.xpEarned) || 0;
    }
  }

  function computeBossState(boss, memberFeeds) {
    const b = boss || { id: 'main', name: 'FINAL EXAMS BOSS', metric: 'study_hours', targetHP: 100 };
    const targetHP = Math.max(1, Number(b.targetHP) || 100);
    const contributors = [];
    let totalDamage = 0;

    for (const m of memberFeeds || []) {
      if (!m) continue;
      const contrib = Math.max(0, metricValueFromStats(m.verifiedStats, b.metric));
      totalDamage += contrib;
      contributors.push({
        userId: m.userId,
        displayName: m.displayName || 'Player',
        photoURL: m.photoURL || '',
        contribution: Math.round(contrib * 100) / 100,
      });
    }
    totalDamage = Math.round(totalDamage * 100) / 100;
    const remainingHP = Math.max(0, Math.round((targetHP - totalDamage) * 100) / 100);
    const damagePct = Math.min(1, totalDamage / targetHP);
    const damagePctInt = Math.min(100, Math.round(damagePct * 100));

    const thresholds = [25, 50, 75, 100];
    const milestones = thresholds.map((pct) => ({ pct, reached: damagePctInt >= pct }));
    const reactionState = damagePctInt >= 100
      ? 'defeated'
      : damagePctInt >= 75
        ? 'critical'
        : damagePctInt >= 50
          ? 'enraged'
          : damagePctInt >= 25
            ? 'wounded'
            : 'intact';

    const defeated = remainingHP <= 0;
    const sortedContribs = contributors
      .map((c) => Object.assign({}, c, {
        pct: totalDamage > 0 ? Math.round((c.contribution / totalDamage) * 100) : 0,
        badgeEarned: defeated && c.contribution > 0,
      }))
      .sort((a, z) => z.contribution - a.contribution);

    return {
      bossId: b.id || 'main',
      name: b.name,
      metric: b.metric,
      targetHP,
      totalDamage,
      remainingHP,
      damagePct,
      damagePctInt,
      remainingPctInt: Math.max(0, 100 - damagePctInt),
      milestones,
      reactionState,
      defeated,
      defeatedAt: b.defeatedAt || '',
      sharedBadgeId: defeated ? 'boss_slayer' : null,
      contributions: sortedContribs,
    };
  }

  /* ------------------------------------------------------------ Leaderboard */
  function pledgeCompletionStats(pledges) {
    const list = Array.isArray(pledges) ? pledges : [];
    const total = list.length;
    const completed = list.filter((p) => p && (p.status === 'achieved' || (Number(p.progress) || 0) >= Math.max(1, Number(p.target) || 1))).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, pct };
  }

  function computeLeaderboard(competition, memberFeeds, today) {
    const mode = (competition && competition.mode) || 'study';
    const start = (competition && competition.startDate) || today;
    const end = (competition && competition.endDate) || today;
    const totalDays = Math.max(1, LU.diffDays(start, end) + 1);

    const rows = (memberFeeds || []).map((m) => {
      const s = m.verifiedStats || {};
      const pl = pledgeCompletionStats(m.pledges);
      const studyHours = Number(s.studyHours) || 0;
      const studySessions = Number(s.studySessions) || 0;
      const xpEarned = Number(s.xpEarned) || 0;
      const lifeActivities = Number(s.lifeActivities) || ((Number(s.habitsCompleted) || 0) + (Number(s.tasksCompleted) || 0) + studySessions);
      const seasonScore = mode === 'study'
        ? Math.round(studyHours * 10 + studySessions * 5 + xpEarned * 0.1)
        : Math.round(xpEarned + lifeActivities * 10);
      const seasonProgressPct = Math.min(100, Math.round(((Number(s.activeDays) || 0) / totalDays) * 100));
      const recognitions = [];
      if (s.comebackEligible) recognitions.push('comeback');
      if (pl.completed >= 1 && pl.pct >= 75) recognitions.push('sniper');
      if ((Number(s.earlyBirdSessions) || 0) >= 2 && mode === 'study') recognitions.push('early_bird');
      if ((Number(s.activeDays) || 0) >= 3) recognitions.push('consistent');

      return {
        userId: m.userId,
        displayName: m.displayName || 'Player',
        photoURL: m.photoURL || '',
        level: Number(m.level) || 1,
        role: m.role || 'member',
        studyHours,
        studySessions,
        earlyBirdSessions: Number(s.earlyBirdSessions) || 0,
        xpEarned,
        habitsCompleted: Number(s.habitsCompleted) || 0,
        tasksCompleted: Number(s.tasksCompleted) || 0,
        workoutsCompleted: Number(s.workoutsCompleted) || 0,
        lifeActivities,
        activeDays: Number(s.activeDays) || 0,
        pledgesCompleted: pl.completed,
        pledgesTotal: pl.total,
        pledgePct: pl.pct,
        comebackDelta: Number(s.comebackDelta) || 0,
        comebackEligible: !!s.comebackEligible,
        seasonScore,
        seasonProgressPct,
        recognitions,
      };
    });

    rows.sort((a, b) => {
      if (mode === 'study') {
        return b.studyHours - a.studyHours || b.studySessions - a.studySessions || b.xpEarned - a.xpEarned || a.displayName.localeCompare(b.displayName);
      }
      return b.xpEarned - a.xpEarned || b.lifeActivities - a.lifeActivities || b.habitsCompleted - a.habitsCompleted || a.displayName.localeCompare(b.displayName);
    });

    return rows.map((r, i) => Object.assign({}, r, { rank: i + 1 }));
  }

  /* ----------------------------------------------------------- Daily Pledge */
  function createPledge(input, date, now) {
    const title = String((input && input.title) || '').trim().slice(0, 120);
    const metric = (input && input.metric) || 'study_hours';
    const target = Math.max(0.5, Number(input && input.target) || 1);
    if (!title) throw new Error('pledge_title_required');
    const tIso = (now || new Date()).toISOString();
    return {
      id: cleanId(input && input.id, 'plg'),
      date: date,
      title,
      metric,
      target,
      progress: 0,
      pct: 0,
      status: 'active', // active | achieved | missed
      lockedAt: '',
      bonusXP: Math.min(100, Math.max(5, Number(input && input.bonusXP != null ? input.bonusXP : 20))),
      bonusClaimed: false,
      createdAt: tIso,
      updatedAt: tIso,
    };
  }

  function canEditPledge(pledge) {
    if (!pledge) return false;
    return !pledge.lockedAt && !pledge.bonusClaimed && (Number(pledge.progress) || 0) <= 0;
  }

  function editPledge(pledge, patch, now) {
    if (!canEditPledge(pledge)) throw new Error('pledge_locked');
    const nextTitle = patch.title != null ? String(patch.title).trim().slice(0, 120) : pledge.title;
    if (!nextTitle) throw new Error('pledge_title_required');
    const nextMetric = patch.metric || pledge.metric;
    const nextTarget = patch.target != null ? Math.max(0.5, Number(patch.target) || 1) : pledge.target;
    return Object.assign({}, pledge, {
      title: nextTitle,
      metric: nextMetric,
      target: nextTarget,
      updatedAt: (now || new Date()).toISOString(),
    });
  }

  function measurePledgeProgressForDate(pledge, userData) {
    if (!pledge) return 0;
    const d = pledge.date;
    const stats = extractWindowStats(userData || {}, d, d);
    switch (pledge.metric) {
      case 'study_hours': return Math.round((stats.studyMinutes / 60) * 100) / 100;
      case 'lectures':
      case 'tasks': return stats.tasksCompleted;
      case 'workout': return stats.workoutsCompleted;
      case 'scheduled_habits': {
        const habits = (userData && userData.habits) || [];
        const logs = (userData && userData.logs) || {};
        let done = 0;
        for (const h of habits) {
          if (h && !h.archived && LU.isScheduled(h, d) && LU.isDone(h, (logs[h.id] || {})[d])) done++;
        }
        return done;
      }
      default: return stats.habitsCompleted;
    }
  }

  function evaluatePledge(pledge, actualProgress, today, now) {
    const progress = Math.max(0, Math.round((Number(actualProgress) || 0) * 100) / 100);
    const target = Math.max(0.5, Number(pledge.target) || 1);
    const pct = Math.min(100, Math.round((progress / target) * 100));
    const achieved = progress >= target;
    const pastDay = today && pledge.date < today;
    const status = achieved ? 'achieved' : pastDay ? 'missed' : 'active';
    const lockedAt = pledge.lockedAt || (progress > 0 ? (now || new Date()).toISOString() : '');
    return Object.assign({}, pledge, {
      progress,
      pct,
      status,
      lockedAt,
      updatedAt: (now || new Date()).toISOString(),
    });
  }

  function planPledgeBonusXP(pledge, competition, getLedger, ctx) {
    if (!pledge || !competition) return null;
    const achieved = pledge.status === 'achieved' || (Number(pledge.progress) || 0) >= Math.max(0.5, Number(pledge.target) || 1);
    const bonusAmount = Math.min(100, Math.max(0, Number(competition.dailyPledgeBonusXP != null ? competition.dailyPledgeBonusXP : pledge.bonusXP) || 20));
    if (!achieved || bonusAmount <= 0 || pledge.bonusClaimed) return null;
    const baseKey = 'plg_' + competition.id + '_' + pledge.id;
    const p = LU.planAward(baseKey, true, bonusAmount, getLedger);
    if (!p) return null;
    const now = (ctx && ctx.now) || new Date();
    const tz = (ctx && ctx.tz) || LU.DEFAULT_TZ;
    return {
      key: p.key,
      source: 'daily_pledge',
      sourceId: pledge.id,
      habitId: null,
      projectId: null,
      activityDate: pledge.date,
      amount: p.amount,
      type: 'bonus',
      category: 'discipline',
      ts: now.toISOString(),
      txDate: LU.localDate(now, tz),
      note: pledge.title,
    };
  }

  /* -------------------------------------------------------------- Rest Pass */
  function passesInWeek(restPasses, weekStart) {
    return (restPasses || []).filter((p) => p && p.weekStart === weekStart);
  }

  function remainingRestPasses(restPasses, today, wsd) {
    const ws = LU.weekStartOf(today, wsd);
    const used = passesInWeek(restPasses, ws).length;
    return Math.max(0, REST_PASSES_PER_WEEK - used);
  }

  function canUseRestPass(opts) {
    const o = opts || {};
    const date = String(o.date || '');
    const today = String(o.today || '');
    const wsd = o.wsd != null ? o.wsd : 1;
    const habit = o.habit || null;
    const restPasses = o.restPasses || [];

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{4}-\d{2}-\d{2}$/.test(today)) {
      return { ok: false, reason: 'invalid_date' };
    }
    if (date < today) return { ok: false, reason: 'retroactive' };
    if (LU.weekStartOf(date, wsd) !== LU.weekStartOf(today, wsd)) {
      return { ok: false, reason: 'different_week' };
    }
    const ws = LU.weekStartOf(date, wsd);
    const inWeek = passesInWeek(restPasses, ws);
    if (inWeek.length >= REST_PASSES_PER_WEEK) return { ok: false, reason: 'weekly_limit' };
    if (habit && habit.archived) return { ok: false, reason: 'archived_habit' };
    if (habit && habit.frequency === 'weekly') return { ok: false, reason: 'weekly_habit_not_needed' };
    if (habit && !LU.isScheduled(habit, date)) return { ok: false, reason: 'already_rest_day' };
    const targetHid = habit ? habit.id : 'all';
    if (inWeek.some((p) => p.date === date && (p.habitId === 'all' || p.habitId === targetHid))) {
      return { ok: false, reason: 'already_used' };
    }
    return { ok: true, weekStart: ws };
  }

  function createRestPass(opts, now) {
    const check = canUseRestPass(opts);
    if (!check.ok) throw new Error(check.reason);
    const tIso = (now || new Date()).toISOString();
    return {
      id: LU.newId('rp'),
      userId: opts.userId || 'local',
      date: opts.date,
      weekStart: check.weekStart,
      habitId: opts.habit ? opts.habit.id : 'all',
      createdAt: tIso,
    };
  }

  // Protects recurring habit streaks on planned Rest Pass dates without awarding XP or marking done
  function streaksWithRestPasses(h, days, restPasses, today, wsd, rangeFrom, rangeTo) {
    if (!restPasses || !restPasses.length || (h && h.frequency === 'weekly')) {
      return LU.streaks(h, days, today, wsd, rangeFrom, rangeTo);
    }
    const start = LU.trackedFrom(h, days);
    if (!start) return { longest: 0, current: 0, unit: 'days' };
    const from = rangeFrom && rangeFrom > start ? rangeFrom : start;
    let to = rangeTo && rangeTo < today ? rangeTo : today;
    if (h.archivedDate && h.archivedDate < to) to = h.archivedDate;
    if (to < from) return { longest: 0, current: 0, unit: 'days' };

    const passSet = new Set(
      (restPasses || [])
        .filter((p) => p && (!p.habitId || p.habitId === 'all' || p.habitId === h.id))
        .map((p) => p.date)
    );

    let cur = 0, best = 0;
    for (let d = from; d <= to; d = LU.addDays(d, 1)) {
      if (!LU.isScheduled(h, d)) continue;
      if (LU.isDone(h, (days || {})[d])) {
        cur++;
        if (cur > best) best = cur;
      } else if (passSet.has(d) || (LU.isFrozenOn && LU.isFrozenOn(h, d))) {
        // Rest Pass or Habit Freeze protects the streak without incrementing streak length or granting XP
      } else if (d === today) {
        // today open
      } else {
        cur = 0;
      }
    }
    return { longest: best, current: cur, unit: 'days' };
  }

  /* -------------------------------------------------------- Live Study Room */
  function studyRoomStateAt(room, nowMs) {
    if (!room) {
      return { phase: 'idle', running: false, remainingSec: 0, totalSec: 0, elapsedSec: 0, finished: false, progressPct: 0 };
    }
    const totalSec = Math.max(0, Number(room.phaseDurationSec) || ((Number(room.focusMinutes) || 25) * 60));
    if (!room.running || !room.phaseStartedAt) {
      return {
        phase: room.phase || 'idle',
        running: false,
        remainingSec: totalSec,
        totalSec,
        elapsedSec: 0,
        finished: false,
        progressPct: 0,
      };
    }
    const now = typeof nowMs === 'number' ? nowMs : Date.now();
    const elapsedSec = Math.max(0, Math.floor((now - Number(room.phaseStartedAt)) / 1000));
    const remainingSec = Math.max(0, totalSec - elapsedSec);
    const finished = totalSec > 0 && remainingSec === 0;
    const progressPct = totalSec > 0 ? Math.min(1, elapsedSec / totalSec) : 0;
    return {
      phase: room.phase || 'studying',
      running: !finished,
      remainingSec,
      totalSec,
      elapsedSec: Math.min(totalSec, elapsedSec),
      finished,
      progressPct,
    };
  }

  function canRecordStudyInterval(existingSessions, startedAtMs, endedAtMs) {
    if (!(endedAtMs > startedAtMs)) return { ok: false, reason: 'invalid_range' };
    const minutes = Math.floor((endedAtMs - startedAtMs) / 60000);
    if (minutes < 1) return { ok: false, reason: 'too_short' };
    if (minutes > 720) return { ok: false, reason: 'too_long' };
    for (const s of existingSessions || []) {
      if (!s || !s.startedAt || !s.endedAt) continue;
      const sStart = new Date(s.startedAt).getTime();
      const sEnd = new Date(s.endedAt).getTime();
      if (isNaN(sStart) || isNaN(sEnd)) continue;
      if (startedAtMs < sEnd && endedAtMs > sStart) {
        return { ok: false, reason: 'overlap' };
      }
    }
    return { ok: true, minutes };
  }

  function recordStudyInterval(opts) {
    const check = canRecordStudyInterval(opts.existingSessions, opts.startedAtMs, opts.endedAtMs);
    if (!check.ok) throw new Error(check.reason);
    const minutes = check.minutes;
    const tz = opts.tz || LU.DEFAULT_TZ;
    const startDateObj = new Date(opts.startedAtMs);
    const endDateObj = new Date(opts.endedAtMs);
    const activityDate = LU.localDate(endDateObj, tz);
    const localHour = localHourOf(startDateObj.toISOString(), tz);
    const xpAmount = Math.min(80, Math.max(5, Math.round(minutes / 25 * 15)));
    const sessionId = cleanId(opts.sessionId || ('ss_' + opts.startedAtMs + '_' + opts.endedAtMs), 'ss');

    const session = {
      id: sessionId,
      userId: cleanId(opts.userId || 'local', 'u'),
      competitionId: opts.competitionId || '',
      roomId: opts.roomId || 'main',
      startedAt: startDateObj.toISOString(),
      endedAt: endDateObj.toISOString(),
      minutes,
      activityDate,
      localHour,
      xpEarned: xpAmount,
      verified: true,
      createdAt: (opts.now || new Date()).toISOString(),
    };

    let ledgerEntry = null;
    if (typeof opts.getLedger === 'function') {
      const p = LU.planAward('sr_' + sessionId, true, xpAmount, opts.getLedger);
      if (p) {
        const now = opts.now || new Date();
        ledgerEntry = {
          key: p.key,
          source: 'study_room',
          sourceId: sessionId,
          habitId: null,
          projectId: null,
          activityDate,
          amount: p.amount,
          type: 'award',
          category: 'knowledge',
          ts: now.toISOString(),
          txDate: LU.localDate(now, tz),
          note: minutes + ' min study session',
        };
      }
    }
    return { session, ledgerEntry };
  }

  /* ------------------------------------- Shared Milestones & Season Titles */
  function computeSharedMilestones(competition, memberFeeds) {
    const defs = (competition && Array.isArray(competition.milestones) && competition.milestones.length)
      ? competition.milestones
      : defaultMilestonesForMode((competition && competition.mode) || 'study');

    return defs.map((ms) => {
      let current = 0;
      const contributors = [];
      for (const m of memberFeeds || []) {
        const val = Math.max(0, metricValueFromStats(m.verifiedStats, ms.metric));
        current += val;
        contributors.push({ userId: m.userId, displayName: m.displayName || 'Player', value: Math.round(val * 100) / 100 });
      }
      current = Math.round(current * 100) / 100;
      const target = Math.max(1, Number(ms.target) || 1);
      const remaining = Math.max(0, Math.round((target - current) * 100) / 100);
      const achieved = current >= target;
      return {
        id: ms.id,
        metric: ms.metric,
        titleEn: ms.titleEn || ms.label || ms.id,
        titleAr: ms.titleAr || ms.label || ms.id,
        badgeId: ms.badgeId || ('ms_' + ms.id),
        target,
        current,
        remaining,
        pct: Math.min(100, Math.round((current / target) * 100)),
        achieved,
        contributors: contributors.sort((a, b) => b.value - a.value),
      };
    });
  }

  function computeComebackRecognitions(memberFeeds) {
    return (memberFeeds || [])
      .filter((m) => m && m.verifiedStats && m.verifiedStats.comebackEligible)
      .map((m) => ({
        userId: m.userId,
        displayName: m.displayName || 'Player',
        delta: Number(m.verifiedStats.comebackDelta) || 0,
        returnedAfterLull: !!m.verifiedStats.returnedAfterLull,
        habitsGain: Number(m.verifiedStats.habitsGain) || 0,
        consistencyGain: Number(m.verifiedStats.consistencyGain) || 0,
      }))
      .sort((a, b) => b.delta - a.delta);
  }

  function computeSeasonTitles(competition, memberFeeds) {
    const mode = (competition && competition.mode) || 'study';
    const rows = computeLeaderboard(competition, memberFeeds, '');
    if (!rows.length) return [];

    const titles = [];
    const pickMaxWinners = (metricFn) => {
      let best = 0;
      for (const r of rows) {
        const v = metricFn(r);
        if (v > best) best = v;
      }
      if (best <= 0) return [];
      return rows.filter((r) => metricFn(r) === best).map((r) => ({
        userId: r.userId,
        displayName: r.displayName,
        value: best,
      }));
    };

    // Marathoner (Study Mode only)
    if (mode === 'study') {
      const winners = pickMaxWinners((r) => r.studyHours);
      if (winners.length) {
        titles.push({
          id: 'marathoner',
          badge: 'clock',
          nameEn: 'Marathoner',
          nameAr: 'الماراثوني',
          descEn: 'Highest total verified study hours in the season.',
          descAr: 'أعلى إجمالي ساعات مذاكرة موثّقة خلال الموسم.',
          winners,
        });
      }
    }

    // Sniper (Both modes - highest % of completed daily pledges)
    const sniperCandidates = rows.filter((r) => r.pledgesTotal >= 1 && r.pledgesCompleted >= 1);
    if (sniperCandidates.length) {
      const bestPct = Math.max(...sniperCandidates.map((r) => r.pledgePct));
      if (bestPct > 0) {
        titles.push({
          id: 'sniper',
          badge: 'target',
          nameEn: 'Sniper',
          nameAr: 'القناص',
          descEn: 'Highest percentage of completed daily pledges.',
          descAr: 'أعلى نسبة التزام وإنجاز للتعهدات اليومية.',
          winners: sniperCandidates.filter((r) => r.pledgePct === bestPct).map((r) => ({
            userId: r.userId,
            displayName: r.displayName,
            value: bestPct + '%',
          })),
        });
      }
    }

    // Comeback King (Both modes - largest verified positive improvement vs previous equivalent period)
    const comebackWinners = pickMaxWinners((r) => r.comebackDelta);
    if (comebackWinners.length) {
      titles.push({
        id: 'comeback_king',
        badge: 'flame',
        nameEn: 'Comeback King',
        nameAr: 'ملك العودة',
        descEn: 'Largest verified improvement vs the previous equivalent period.',
        descAr: 'أكبر تحسن موثق مقارنة بالفترة المماثلة السابقة.',
        winners: comebackWinners,
      });
    }

    // Early Bird (Study Mode only - highest study sessions completed before noon)
    if (mode === 'study') {
      const earlyWinners = pickMaxWinners((r) => r.earlyBirdSessions);
      if (earlyWinners.length) {
        titles.push({
          id: 'early_bird',
          badge: 'sunrise',
          nameEn: 'Early Bird',
          nameAr: 'المبكر',
          descEn: 'Most study sessions completed before noon.',
          descAr: 'أكثر جلسات مذاكرة منجزة قبل الظهر.',
          winners: earlyWinners,
        });
      }
    }

    return titles;
  }

  /* --------------------------------------------------- Rematch & Season Recap */
  function buildSeasonRecap(competition, memberFeeds, bossState, milestones, titles, currentUserId) {
    const leaderboard = computeLeaderboard(competition, memberFeeds, (competition && competition.endDate) || '');
    const teamTotals = {
      participants: leaderboard.length,
      totalHours: Math.round(leaderboard.reduce((a, r) => a + r.studyHours, 0) * 100) / 100,
      totalSessions: leaderboard.reduce((a, r) => a + r.studySessions, 0),
      totalXP: leaderboard.reduce((a, r) => a + r.xpEarned, 0),
      totalHabits: leaderboard.reduce((a, r) => a + r.habitsCompleted, 0),
      totalTasks: leaderboard.reduce((a, r) => a + r.tasksCompleted, 0),
      milestonesHit: (milestones || []).filter((m) => m.achieved).length,
      bossDefeated: !!(bossState && bossState.defeated),
    };
    const me = leaderboard.find((r) => r.userId === currentUserId) || leaderboard[0] || null;
    const myTitles = (titles || []).filter((tl) => tl.winners.some((w) => w.userId === (me && me.userId)));
    const shareText = competition.mode === 'study'
      ? `LEVEL UP Together — ${competition.name} (Season ${competition.seasonNumber}): ${teamTotals.totalHours}h studied together${teamTotals.bossDefeated ? ' · Boss Defeated 🐉' : ''}!`
      : `LEVEL UP Together — ${competition.name} (${LOCKIN_BRANDING.callout}): ${teamTotals.totalXP} XP earned together${teamTotals.bossDefeated ? ' · Boss Defeated 🐉' : ''}!`;

    return {
      competitionId: competition.id,
      competitionName: competition.name,
      mode: competition.mode,
      seasonNumber: competition.seasonNumber || 1,
      startDate: competition.startDate,
      endDate: competition.endDate,
      teamTotals,
      personal: me,
      myTitles,
      titles: titles || [],
      milestones: milestones || [],
      bossDefeated: teamTotals.bossDefeated,
      leaderboard,
      shareText,
    };
  }

  function createRematchCompetition(prevCompetition, prevBoss, ownerUid, opts, now, tz) {
    const tNow = now || new Date();
    const today = LU.localDate(tNow, tz || LU.DEFAULT_TZ);
    const span = prevCompetition
      ? Math.max(6, LU.diffDays(prevCompetition.startDate, prevCompetition.endDate))
      : 29;
    const startDate = (opts && opts.startDate) || today;
    const endDate = (opts && opts.endDate) || LU.addDays(startDate, span);
    const nextSeason = ((prevCompetition && prevCompetition.seasonNumber) || 1) + 1;
    const baseName = String((prevCompetition && prevCompetition.name) || 'Season').replace(/\s*·\s*Season\s*\d+$/i, '').trim();
    const nextName = String((opts && opts.name) || (baseName + ' · Season ' + nextSeason)).slice(0, 100);
    const created = newCompetition({
      name: nextName,
      mode: (opts && opts.mode) || (prevCompetition && prevCompetition.mode) || 'study',
      startDate,
      endDate,
      seasonNumber: nextSeason,
      previousCompetitionId: prevCompetition ? prevCompetition.id : '',
      bossName: (opts && opts.bossName) || (prevBoss && prevBoss.name),
      bossMetric: (opts && opts.bossMetric) || (prevBoss && prevBoss.metric),
      bossTargetHP: (opts && opts.bossTargetHP) || (prevBoss && prevBoss.targetHP),
      milestones: (opts && opts.milestones) || (prevCompetition && prevCompetition.milestones),
      dailyPledgeBonusXP: prevCompetition ? prevCompetition.dailyPledgeBonusXP : 20,
    }, ownerUid || (prevCompetition && prevCompetition.ownerId), tNow, tz);

    // Carry over member roster from previous season while keeping fresh season progress
    const prevMembers = Array.isArray(prevCompetition && prevCompetition.memberUids) ? prevCompetition.memberUids : [];
    const uidSet = new Set([created.competition.ownerId, ...prevMembers]);
    created.competition.memberUids = [...uidSet].slice(0, 50);
    created.rematchTagline = REMATCH_TAGLINE;
    return created;
  }

  return {
    MODES,
    LOCKIN_BRANDING,
    REMATCH_TAGLINE,
    REST_PASSES_PER_WEEK,
    PREDEFINED_CHEERS,
    DEFAULT_SHARE_PREFS,
    PLEDGE_TEMPLATES,
    defaultMilestonesForMode,
    defaultBossForMode,
    generateInviteCode,
    buildInviteUrl,
    parseInviteCode,
    buildShareLinks,
    validateCompetition,
    newCompetition,
    extractVerifiedStats,
    computeBossState,
    pledgeCompletionStats,
    computeLeaderboard,
    createPledge,
    canEditPledge,
    editPledge,
    measurePledgeProgressForDate,
    evaluatePledge,
    planPledgeBonusXP,
    passesInWeek,
    remainingRestPasses,
    canUseRestPass,
    createRestPass,
    streaksWithRestPasses,
    studyRoomStateAt,
    canRecordStudyInterval,
    recordStudyInterval,
    computeSharedMilestones,
    computeComebackRecognitions,
    computeSeasonTitles,
    buildSeasonRecap,
    createRematchCompetition,
  };
});
