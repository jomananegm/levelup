/* LEVEL UP Together views + shareable Recap PNG card generator. All user strings escaped via esc(). */
(function () {
  'use strict';

  const LU = window.LU;
  const TG = window.TOGETHER;
  const icon = window.icon;

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const t = (k, v) => window.App.t(k, v);
  const num = (n) => window.App.fmtNum(n);

  const ASSETS = {
    studyBanner: 'src/assets/images/study_mode_banner_1796395735451.jpg',
    lockinBanner: 'src/assets/images/lockin_mode_banner_1796395735642.jpg',
    bossStudy: 'src/assets/images/boss_exam_dragon_1796395734573.jpg',
    bossLockin: 'src/assets/images/boss_lockin_titan_1796395734910.jpg',
  };

  function metricLabel(m) {
    return t('tg.m.' + (m || 'xp'));
  }

  function avatarHTML(name, photoURL, size) {
    const sz = size || 38;
    const initials = String(name || 'P').trim().split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase() || 'P';
    if (photoURL) {
      return `<span class="tg-ava" style="width:${sz}px;height:${sz}px"><img src="${esc(photoURL)}" alt="${esc(name || 'Member')}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'"><span class="tg-ava-fb" style="display:none">${esc(initials)}</span></span>`;
    }
    return `<span class="tg-ava" style="width:${sz}px;height:${sz}px"><span class="tg-ava-fb">${esc(initials)}</span></span>`;
  }

  function bannerImgHTML(src, alt, cls) {
    return `<div class="${cls}-imgwrap"><img class="${cls}-img" src="${esc(src)}" alt="${esc(alt)}" referrerpolicy="no-referrer" loading="lazy" onerror="this.style.display='none'"></div>`;
  }

  function fmtMMSS(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return mm + ':' + ss;
  }

  function inviteBarHTML(comp) {
    const url = TG.buildInviteUrl(location.origin, comp.inviteCode);
    const links = TG.buildShareLinks(url, comp.name, comp.mode, window.App.S.lang);
    return `<div class="panel tg-invite-bar">
      <div class="tg-invite-meta">
        <span class="eyebrow">${esc(t('tg.inviteTitle'))}</span>
        <div class="tg-invite-code-row">
          <code class="tg-code" dir="ltr">${esc(comp.inviteCode)}</code>
          <span class="tg-invite-url muted sm" dir="ltr">${esc(url)}</span>
        </div>
      </div>
      <div class="tg-invite-acts">
        <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-copy-invite" data-id="${esc(comp.id)}">${icon('copy', 15)} ${esc(t('tg.copyLink'))}</button>
        <a class="btn ghost sm tg-nowrap tg-wa-btn" href="${esc(links.whatsappUrl)}" target="_blank" rel="noopener noreferrer">${icon('share', 15)} ${esc(t('tg.whatsapp'))}</a>
        <a class="btn ghost sm tg-nowrap tg-tg-btn" href="${esc(links.telegramUrl)}" target="_blank" rel="noopener noreferrer">${icon('send', 15)} ${esc(t('tg.telegram'))}</a>
        <button type="button" class="btn primary sm tg-nowrap" data-act="tg-share-invite" data-id="${esc(comp.id)}">${icon('share', 15)} ${esc(t('tg.nativeShare'))}</button>
      </div>
    </div>`;
  }

  function renderRestPassCard() {
    const today = window.App.today();
    const passes = window.TogetherStore.getRestPasses();
    const rem = TG.remainingRestPasses(passes, today, window.App.wsd());
    const ws = LU.weekStartOf(today, window.App.wsd());
    const weekPasses = TG.passesInWeek(passes, ws);
    const slotIcons = [0, 1].map((i) => {
      const used = i < weekPasses.length;
      const p = weekPasses[i];
      return `<div class="tg-rp-slot${used ? ' used' : ' avail'}">
        ${icon('shield', 16)}
        <div class="grow">
          <b>${used ? esc(window.App.fmtDate(p.date, { weekday: 'short', month: 'short', day: 'numeric' })) : esc(t('tg.rpSlot', { n: num(i + 1) }))}</b>
          <small class="muted">${used ? (p.habitId === 'all' ? esc(t('tg.rpAllHabits')) : esc((window.App.habit(p.habitId) || {}).name || t('tg.rpProtected'))) : '0 XP'}</small>
        </div>
        <span class="tg-rp-st${used ? '' : ' ready'}">${used ? esc(t('tg.rpProtected')) : esc(t('tg.rpReady'))}</span>
      </div>`;
    }).join('');

    return `<section class="panel tg-rp-panel">
      <div class="panel-h">
        <div>
          <h2>${esc(t('tg.rpTitle'))} <span class="muted sm tg-rp-rem">· ${esc(t('tg.rpRemain', { n: num(rem) }))}</span></h2>
          <p class="muted sm">${esc(t('tg.rpDesc'))}</p>
        </div>
        <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-open-restpass" ${rem <= 0 ? 'disabled' : ''}>${icon('calendar', 15)} ${esc(t('tg.rpUse'))}</button>
      </div>
      <div class="tg-rp-slots">${slotIcons}</div>
    </section>`;
  }

  function renderHub() {
    const ts = window.TogetherStore;
    const actor = ts.actor();
    const bundles = ts.listBundles();
    const today = window.App.today();
    const active = bundles.filter((b) => (b.competition || {}).status !== 'ended');
    const past = bundles.filter((b) => (b.competition || {}).status === 'ended');

    const cloudCtrl = actor.isCloud
      ? `<div class="tg-auth-row"><span class="tg-sync-ok">${icon('check', 14)} ${esc(t('tg.cloudOn', { name: actor.displayName }))}</span><span class="meta-sep" aria-hidden="true">·</span><button type="button" class="link sm tg-nowrap" data-act="tg-signout">${esc(t('tg.signOut'))}</button></div>`
      : `<div class="tg-auth-row"><span class="muted sm">${esc(t('tg.cloudOff'))}</span>${window.Store.mode === 'cloud' ? '' : `<span class="meta-sep" aria-hidden="true">·</span><button type="button" class="link sm tg-nowrap" data-act="tg-signin">${esc(t('tg.syncBtn'))}</button>`}</div>`;

    const head = `<header class="vh tg-vh">
      <div>
        <h1>${esc(t('tg.title'))}</h1>
        <p class="muted tg-sub">${esc(t('tg.sub'))}</p>
        ${cloudCtrl}
      </div>
      <div class="tg-head-acts">
        <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-open-privacy">${icon('sliders', 15)} ${esc(t('tg.privacyBtn'))}</button>
        <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-open-join">${icon('link', 15)} ${esc(t('tg.joinBtn'))}</button>
        <button type="button" class="btn primary sm tg-nowrap" data-act="tg-open-create" data-mode="study">${icon('plus', 16)} ${esc(t('tg.create'))}</button>
      </div>
    </header>`;

    // Two explicit Competition Mode cards (preserving exact mandatory Lock-in branding & running emoji)
    const modeCards = `<div class="tg-modes">
      <article class="tg-mode-card study">
        ${bannerImgHTML(ASSETS.studyBanner, t('tg.studyMode'), 'tg-mode')}
        <div class="tg-mode-scrim" aria-hidden="true"></div>
        <div class="tg-mode-content">
          <div class="tg-mode-kicker">${icon('book', 15)} <span>LEVEL UP Together</span></div>
          <h2>${esc(t('tg.studyMode'))}</h2>
          <p class="tg-mode-desc">${esc(t('tg.studyTag'))}</p>
          <div class="tg-mode-foot">
            <button type="button" class="btn tg-mode-btn sm tg-nowrap" data-act="tg-open-create" data-mode="study">${icon('plus', 15)} ${esc(t('tg.studyCta'))}</button>
          </div>
        </div>
      </article>

      <article class="tg-mode-card lockin">
        ${bannerImgHTML(ASSETS.lockinBanner, TG.LOCKIN_BRANDING.headline, 'tg-mode')}
        <div class="tg-mode-scrim" aria-hidden="true"></div>
        <div class="tg-mode-content" dir="ltr">
          <div class="tg-mode-kicker">${icon('bolt', 15)} <span>${esc(TG.LOCKIN_BRANDING.headline)}</span></div>
          <h2 class="tg-lockin-callout">${esc(TG.LOCKIN_BRANDING.callout)}</h2>
          <p class="tg-lockin-tagline"><strong>${esc(TG.LOCKIN_BRANDING.tagline)}</strong></p>
          <p class="tg-mode-desc" dir="auto">${esc(t('tg.lockinDesc'))}</p>
          <div class="tg-mode-foot">
            <button type="button" class="btn tg-mode-btn sm tg-nowrap" data-act="tg-open-create" data-mode="lockin">${icon('plus', 15)} ${esc(t('tg.lockinCta'))}</button>
          </div>
        </div>
      </article>
    </div>`;

    const cardForBundle = (b) => {
      const c = b.competition || {};
      const boss = TG.computeBossState(b.bossFight, b.feeds || []);
      const ended = c.status === 'ended' || (c.endDate && c.endDate < today);
      const membersCount = Math.max((b.feeds || []).length, (c.memberUids || []).length, 1);
      return `<article class="panel tg-comp-card ${esc(c.mode || 'study')}">
        <div class="tg-comp-top">
          <div class="tg-comp-badge">${icon(c.mode === 'study' ? 'book' : 'bolt', 20)}</div>
          <div class="grow">
            <div class="tg-comp-meta">
              <span class="eyebrow">${esc(c.mode === 'study' ? t('tg.studyMode') : TG.LOCKIN_BRANDING.headline)} · ${esc(t('tg.seasonN', { n: num(c.seasonNumber || 1) }))}</span>
              <span class="chip ${ended ? '' : 'gain'}">${esc(t(ended ? 'tg.statusEnded' : 'tg.statusActive'))}</span>
            </div>
            <h3><bdi>${esc(c.name)}</bdi></h3>
            <p class="muted sm">${esc(c.startDate)} → ${esc(c.endDate)} · ${esc(t('tg.membersN', { n: num(membersCount) }))}</p>
          </div>
        </div>
        <div class="tg-mini-boss">
          <div class="tg-mini-boss-h">
            <span>🐉 <bdi>${esc(boss.name)}</bdi></span>
            <span class="num sm">${num(boss.remainingHP)} / ${num(boss.targetHP)} ${esc(metricLabel(boss.metric))}</span>
          </div>
          <div class="tg-hp-track sm"><i style="width:${boss.remainingPctInt}%"></i></div>
        </div>
        <div class="tg-comp-acts">
          <button type="button" class="btn primary sm tg-nowrap" data-act="tg-open" data-id="${esc(c.id)}">${esc(t('tg.openArena'))} ${icon(window.App.S.lang === 'ar' ? 'left' : 'right', 15)}</button>
          <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-copy-invite" data-id="${esc(c.id)}">${icon('copy', 14)} ${esc(c.inviteCode)}</button>
        </div>
      </article>`;
    };

    const seasonsSection = bundles.length
      ? `<section class="tg-seasons-wrap">
          ${active.length ? `<div class="panel-h"><h2>${esc(t('tg.activeSeasons'))}</h2><span class="chip gain num">${num(active.length)}</span></div><div class="tg-comp-grid">${active.map(cardForBundle).join('')}</div>` : ''}
          ${past.length ? `<div class="panel-h" style="margin-top:20px"><h2>${esc(t('tg.pastSeasons'))}</h2><span class="chip num">${num(past.length)}</span></div><div class="tg-comp-grid">${past.map(cardForBundle).join('')}</div>` : ''}
        </section>`
      : `<section class="panel empty tg-empty">
          <div class="empty-art">${icon('users', 30)}</div>
          <h3>${esc(t('tg.emptyT'))}</h3>
          <p class="muted tg-empty-d">${esc(t('tg.emptyD'))}</p>
          <div class="tg-head-acts" style="justify-content:center;margin-top:8px">
            <button type="button" class="btn sm" data-act="tg-open-create" data-mode="study">${icon('plus', 15)} ${esc(t('tg.create'))}</button>
            <button type="button" class="btn ghost sm" data-act="tg-open-join">${icon('link', 15)} ${esc(t('tg.joinBtn'))}</button>
          </div>
        </section>`;

    return head + modeCards + renderRestPassCard() + seasonsSection;
  }

  function renderBossTab(comp, bundle, actor) {
    const feeds = bundle.feeds || [];
    const boss = TG.computeBossState(bundle.bossFight, feeds);
    const today = window.App.today();
    const daysLeft = comp.endDate >= today ? LU.diffDays(today, comp.endDate) + 1 : 0;
    const isOwner = comp.ownerId === actor.uid;
    const bossImg = comp.mode === 'study' ? ASSETS.bossStudy : ASSETS.bossLockin;

    const milestoneMarkers = boss.milestones.map((m) => `
      <div class="tg-ms-tick${m.reached ? ' hit' : ''}" style="inset-inline-start:${m.pct}%">
        <span>${m.pct}%</span>
      </div>
    `).join('');

    const contribRows = boss.contributions.filter((c) => c.contribution > 0).length
      ? boss.contributions.map((c) => `
        <div class="tg-contrib-row">
          ${avatarHTML(c.displayName, c.photoURL, 34)}
          <div class="grow">
            <div class="tg-contrib-top">
              <b><bdi>${esc(c.displayName)}</bdi>${c.badgeEarned ? ' 🏅' : ''}</b>
              <span class="num sm">${num(c.contribution)} ${esc(metricLabel(boss.metric))} <small class="muted">(${c.pct}%)</small></span>
            </div>
            <div class="tg-contrib-bar"><i style="width:${c.pct}%"></i></div>
          </div>
        </div>
      `).join('')
      : `<p class="muted sm">${esc(t('tg.noDamageYet'))}</p>`;

    return `<section class="panel tg-boss-card ${esc(boss.reactionState)} ${esc(comp.mode)}" data-boss-state="${esc(boss.reactionState)}">
      <div class="tg-boss-hero">
        <div class="tg-boss-art">
          <img src="${esc(bossImg)}" alt="${esc(boss.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='grid'">
          <div class="tg-boss-art-fb" style="display:none">${icon('sword', 44)}</div>
          <span class="tg-boss-state-chip">${esc(t('tg.bossState.' + boss.reactionState))}</span>
        </div>
        <div class="tg-boss-main">
          <div class="tg-boss-kicker">
            <span class="eyebrow">🐉 ${esc(t('tg.bossSection'))}</span>
            <span class="chip ${boss.defeated ? 'gain' : 'warn'}">${daysLeft > 0 && comp.status !== 'ended' ? esc(t('tg.bossTimeLeft', { n: num(daysLeft) })) : esc(t('tg.bossEnded'))}</span>
          </div>
          <h2><bdi>${esc(boss.name)}</bdi></h2>
          <div class="tg-boss-stats">
            <div class="tg-bstat"><span>${esc(t('tg.bossHP'))}</span><b class="num">${num(boss.remainingHP)} / ${num(boss.targetHP)}</b><small class="muted">${esc(metricLabel(boss.metric))}</small></div>
            <div class="tg-bstat"><span>${esc(t('tg.bossTeamDmg'))}</span><b class="num">${num(boss.totalDamage)}</b><small class="muted">${boss.damagePctInt}% ${esc(t('tg.msAchieved').replace('!', ''))}</small></div>
          </div>
          <div class="tg-hp-wrap">
            <div class="tg-hp-track" role="progressbar" aria-valuemin="0" aria-valuemax="${boss.targetHP}" aria-valuenow="${boss.remainingHP}">
              <i style="width:${boss.remainingPctInt}%"></i>
              ${milestoneMarkers}
            </div>
          </div>
          <div class="tg-boss-milestones">
            ${boss.milestones.map((m) => `<span class="tg-bm-pill${m.reached ? ' hit' : ''}">${m.reached ? '✓ ' : ''}${m.pct}%</span>`).join('')}
          </div>
          <div class="tg-boss-actions">
            ${boss.defeated ? `<div class="tg-victory-inline"><span class="chip gain">${icon('trophy', 14)} ${esc(t('tg.bossDefeated'))}</span><span class="muted sm">${esc(t('tg.bossBadge'))}</span><button type="button" class="btn primary sm" data-act="tg-boss-celebrate" data-id="${esc(comp.id)}">${icon('award', 15)} ${esc(t('tg.bossCelebrate'))}</button></div>` : ''}
            ${isOwner && comp.status !== 'ended' ? `<button type="button" class="btn ghost sm" data-act="tg-open-boss-edit" data-id="${esc(comp.id)}">${icon('edit', 14)} ${esc(t('tg.customBoss'))}</button>` : ''}
          </div>
        </div>
      </div>
      <div class="tg-boss-contribs">
        <div class="panel-h"><h3>${esc(t('tg.bossContribs'))}</h3></div>
        <div class="tg-contrib-list">${contribRows}</div>
      </div>
    </section>`;
  }

  function renderLeaderboardTab(comp, bundle, actor) {
    const feeds = bundle.feeds || [];
    const today = window.App.today();
    const rows = TG.computeLeaderboard(comp, feeds, today);
    const comebacks = TG.computeComebackRecognitions(feeds);
    const isStudy = comp.mode === 'study';

    const tableRows = rows.map((r) => {
      const isMe = r.userId === actor.uid;
      const highlight = r.recognitions.includes('comeback')
        ? t('tg.comebackTitle')
        : r.recognitions.includes('sniper')
          ? 'Sniper'
          : r.recognitions.includes('early_bird')
            ? 'Early Bird'
            : '';
      const metricsHTML = isStudy
        ? `<div class="tg-lb-metrics"><span class="num">${num(r.studyHours)}h</span><small>${num(r.studySessions)} ${esc(t('u.sessions'))}</small><small>${num(r.xpEarned)} XP</small></div>`
        : `<div class="tg-lb-metrics"><span class="num">${num(r.xpEarned)} XP</span><small>${num(r.lifeActivities)} ${esc(t('tg.m.habits'))}</small><small>${num(r.pledgePct)}% pledges</small></div>`;

      return `<div class="tg-lb-row${isMe ? ' me' : ''}${r.rank === 1 ? ' top1' : ''}">
        <div class="tg-lb-rank num">${r.rank === 1 ? '🥇' : r.rank === 2 ? '🥈' : r.rank === 3 ? '🥉' : '#' + num(r.rank)}</div>
        ${avatarHTML(r.displayName, r.photoURL, 40)}
        <div class="grow">
          <div class="tg-lb-name">
            <b><bdi>${esc(r.displayName)}</bdi></b>
            <span class="muted sm">Lv ${num(r.level)}</span>
            ${highlight ? `<span class="tg-recog-tag">${esc(highlight)}</span>` : ''}
          </div>
          <div class="tg-lb-sub">
            <span>${esc(t('tg.lbProgress'))}: <b class="num">${r.seasonProgressPct}%</b></span>
            <span>·</span>
            <span>${esc(t('tg.lbScore'))}: <b class="num">${num(r.seasonScore)}</b></span>
          </div>
        </div>
        ${metricsHTML}
        ${!isMe ? `<button type="button" class="btn ghost sm tg-nowrap" data-act="tg-open-cheer" data-id="${esc(comp.id)}" data-uid="${esc(r.userId)}" data-name="${esc(r.displayName)}">${icon('send', 14)} ${esc(t('tg.lbCheer'))}</button>` : ''}
      </div>`;
    }).join('');

    // Recent lightweight cheers across members
    const cheers = [];
    for (const f of feeds) {
      for (const ch of f.cheersSent || []) cheers.push(ch);
    }
    cheers.sort((a, b) => String(b.ts || '').localeCompare(String(a.ts || '')));
    const cheerMeta = (cid) => TG.PREDEFINED_CHEERS.find((x) => x.id === cid) || TG.PREDEFINED_CHEERS[0];

    const comebackHTML = comebacks.length
      ? comebacks.map((cb) => `<div class="tg-cb-row">
          <b><bdi>${esc(cb.displayName)}</bdi></b>
          <span class="chip gain num">+${num(cb.delta)}</span>
          <span class="muted sm">${cb.habitsGain > 0 ? '+' + num(cb.habitsGain) + ' habits ' : ''}${cb.consistencyGain > 0 ? '+' + num(cb.consistencyGain) + ' active days' : ''}</span>
        </div>`).join('')
      : `<p class="muted sm">${esc(t('tg.comebackEmpty'))}</p>`;

    return `<section class="panel">
      <div class="panel-h"><h2>${icon('trophy', 18)} ${esc(t('tg.lbTitle'))}</h2><span class="chip num">${num(rows.length)}</span></div>
      <div class="tg-lb-list">${tableRows}</div>
    </section>
    <div class="tg-two-col">
      <section class="panel">
        <div class="panel-h"><h2>${icon('flame', 18)} ${esc(t('tg.comebackTitle'))}</h2></div>
        <p class="muted sm pad0">${esc(t('tg.comebackSub'))}</p>
        <div class="tg-cb-list">${comebackHTML}</div>
      </section>
      <section class="panel">
        <div class="panel-h"><h2>${icon('spark', 18)} ${esc(t('tg.lbCheer'))}</h2></div>
        ${cheers.length ? `<div class="tg-cheer-feed">${cheers.slice(0, 6).map((ch) => {
          const meta = cheerMeta(ch.cheerId);
          return `<div class="tg-cheer-item"><bdi>${esc(ch.fromName)}</bdi> → <bdi>${esc(ch.toName)}</bdi>: <strong>${esc(window.App.S.lang === 'ar' ? meta.ar : meta.en)}</strong></div>`;
        }).join('')}</div>` : `<p class="muted sm">${esc(t('tg.cheerSent', { msg: TG.PREDEFINED_CHEERS[0].en, name: '...' }).replace('Sent ', 'Send '))}</p>`}
      </section>
    </div>`;
  }

  function renderPledgesTab(comp, bundle, actor) {
    const today = window.App.today();
    const feeds = bundle.feeds || [];
    const myFeed = feeds.find((f) => f.userId === actor.uid) || { pledges: [] };
    const myPledges = Array.isArray(myFeed.pledges) ? myFeed.pledges : [];
    const todayPledge = myPledges.find((p) => p.date === today) || null;
    const templates = TG.PLEDGE_TEMPLATES[comp.mode] || TG.PLEDGE_TEMPLATES.study;
    const milestones = TG.computeSharedMilestones(comp, feeds);
    const isAr = window.App.S.lang === 'ar';

    let myPledgeHTML = '';
    if (!todayPledge) {
      myPledgeHTML = `<form id="tg-pledge-form" data-comp="${esc(comp.id)}">
        <div class="chips" style="margin-bottom:10px">
          ${templates.map((tp) => `<button type="button" class="pill" data-act="tg-pledge-tpl" data-title="${esc(isAr ? tp.ar : tp.en)}" data-metric="${esc(tp.metric)}" data-target="${tp.target}">${esc(isAr ? tp.ar : tp.en)}</button>`).join('')}
        </div>
        <div class="tg-pledge-inputs">
          <input id="tg-pl-title" class="inp" maxlength="120" dir="auto" placeholder="${esc(t('tg.pledgePh'))}" required>
          <select id="tg-pl-metric" class="sel" aria-label="${esc(t('tg.bossMetric'))}">
            <option value="study_hours">${esc(t('tg.m.study_hours'))}</option>
            <option value="lectures">${esc(t('tg.m.lectures'))}</option>
            <option value="workout">${esc(t('tg.m.workouts'))}</option>
            <option value="scheduled_habits">${esc(t('tg.m.scheduled_habits'))}</option>
            <option value="tasks">${esc(t('tg.m.tasks'))}</option>
          </select>
          <input id="tg-pl-target" class="inp num" type="number" min="0.5" step="0.5" value="2" style="max-width:100px" aria-label="${esc(t('tg.pledgeTarget'))}">
          <button type="submit" class="btn primary sm tg-nowrap">${icon('check', 15)} ${esc(t('tg.pledgeSet'))}</button>
        </div>
      </form>`;
    } else {
      const editable = TG.canEditPledge(todayPledge);
      const achieved = todayPledge.status === 'achieved' || todayPledge.progress >= todayPledge.target;
      const bonusAmt = comp.dailyPledgeBonusXP != null ? comp.dailyPledgeBonusXP : (todayPledge.bonusXP || 20);
      myPledgeHTML = `<div class="tg-my-pledge">
        <div class="tg-mp-head">
          <div>
            <b><bdi>${esc(todayPledge.title)}</bdi></b>
            <small class="muted">${num(todayPledge.progress)} / ${num(todayPledge.target)} · ${todayPledge.pct}%</small>
          </div>
          <span class="chip ${achieved ? 'gain' : ''}">${achieved ? '✓ 100%' : editable ? 'Open' : esc(t('tg.pledgeLocked'))}</span>
        </div>
        <div class="proj-bar"><i style="--p:${Math.min(1, todayPledge.pct / 100)}"></i></div>
        <div class="tg-mp-acts">
          ${editable ? `<button type="button" class="btn ghost sm" data-act="tg-open-pledge-edit" data-id="${esc(comp.id)}" data-pid="${esc(todayPledge.id)}">${icon('edit', 14)} ${esc(t('tg.pledgeEdit'))}</button>` : ''}
          ${achieved && !todayPledge.bonusClaimed && bonusAmt > 0 ? `<button type="button" class="btn primary sm" data-act="tg-claim-pledge" data-id="${esc(comp.id)}" data-pid="${esc(todayPledge.id)}">${icon('bolt', 15)} ${esc(t('tg.pledgeClaim', { n: num(bonusAmt) }))}</button>` : ''}
          ${todayPledge.bonusClaimed ? `<span class="chip gain">${icon('check', 14)} ${esc(t('tg.pledgeClaimed'))}</span>` : ''}
        </div>
      </div>`;
    }

    const squadToday = feeds.map((f) => {
      const p = (f.pledges || []).find((x) => x.date === today);
      if (!p) return '';
      return `<div class="tg-sq-pledge">
        ${avatarHTML(f.displayName, f.photoURL, 30)}
        <div class="grow">
          <b><bdi>${esc(f.displayName)}</bdi></b>
          <div class="muted sm"><bdi>${esc(p.title)}</bdi></div>
        </div>
        <span class="chip ${p.status === 'achieved' ? 'gain' : ''} num">${p.pct || 0}%</span>
      </div>`;
    }).filter(Boolean).join('') || `<p class="muted sm">${esc(t('tg.pledgeNoHistory'))}</p>`;

    const historyHTML = myPledges.slice().reverse().map((p) => `
      <div class="tg-ph-row">
        <span class="muted sm num">${esc(p.date)}</span>
        <span class="grow"><bdi>${esc(p.title)}</bdi></span>
        <span class="chip ${p.status === 'achieved' ? 'gain' : ''}">${esc(p.status)} · ${p.pct || 0}%</span>
      </div>
    `).join('') || `<p class="muted sm">${esc(t('tg.pledgeNoHistory'))}</p>`;

    const milestonesHTML = milestones.map((m) => `
      <div class="panel inner tg-ms-card${m.achieved ? ' hit' : ''}">
        <div class="tg-ms-head">
          <div>
            <b>${esc(isAr ? m.titleAr : m.titleEn)}</b>
            <small class="muted">${esc(t('tg.msCurrent'))}: <b class="num">${num(m.current)}</b> / ${num(m.target)} · ${esc(t('tg.msRemaining'))}: <b class="num">${num(m.remaining)}</b></small>
          </div>
          <span class="chip ${m.achieved ? 'gain' : ''} num">${m.achieved ? '🏅 ' + esc(t('tg.msAchieved')) : m.pct + '%'}</span>
        </div>
        <div class="proj-bar"><i style="--p:${m.pct / 100}"></i></div>
        <div class="tg-ms-contribs">
          ${m.contributors.filter((c) => c.value > 0).map((c) => `<span class="muted sm"><bdi>${esc(c.displayName)}</bdi>: <b class="num">${num(c.value)}</b></span>`).join(' · ')}
        </div>
      </div>
    `).join('');

    return `<section class="panel">
      <div class="panel-h"><h2>${icon('target', 18)} ${esc(t('tg.pledgeTitle'))}</h2></div>
      <p class="muted sm pad0">${esc(t('tg.pledgeSub'))}</p>
      ${myPledgeHTML}
      <div class="tg-two-col" style="margin-top:16px">
        <div><h4 class="sub" style="margin-top:0">${esc(t('tg.pledgeSquad'))}</h4>${squadToday}</div>
        <div><h4 class="sub" style="margin-top:0">${esc(t('tg.pledgeHistory'))}</h4>${historyHTML}</div>
      </div>
    </section>
    <section class="panel">
      <div class="panel-h"><h2>${icon('trophy', 18)} ${esc(t('tg.msTitle'))}</h2></div>
      <div class="tg-ms-grid">${milestonesHTML}</div>
    </section>`;
  }

  function renderStudyRoomTab(comp, bundle, actor) {
    const room = bundle.studyRoom || {
      id: 'main',
      name: comp.name + ' Room',
      phase: 'idle',
      focusMinutes: 25,
      breakMinutes: 5,
      running: false,
      phaseStartedAt: 0,
      phaseDurationSec: 25 * 60,
    };
    const st = TG.studyRoomStateAt(room, Date.now());
    const phaseLabel = t('tg.roomPhase.' + (st.phase === 'studying' || st.phase === 'break' ? st.phase : 'idle'));
    const feeds = bundle.feeds || [];
    const sessions = window.TogetherStore.getStudySessions().filter((s) => !s.competitionId || s.competitionId === comp.id);
    const C = 2 * Math.PI * 76;
    const offset = C * (1 - Math.min(1, Math.max(0, st.progressPct)));

    const roster = feeds.map((f) => {
      const sr = (f.studyRoom && f.studyRoom.status) || 'idle';
      const label = t('tg.roomPhase.' + (sr === 'studying' || sr === 'break' ? sr : 'idle'));
      return `<div class="tg-roster-row">
        ${avatarHTML(f.displayName, f.photoURL, 32)}
        <b class="grow"><bdi>${esc(f.displayName)}</bdi></b>
        <span class="chip ${sr === 'studying' ? 'gain' : sr === 'break' ? 'warn' : ''}">${esc(label)}</span>
      </div>`;
    }).join('');

    const sessRows = sessions.slice(-6).reverse().map((s) => `
      <div class="tg-sess-row">
        <span class="num sm">${esc(s.activityDate)}</span>
        <span class="grow num">${num(s.minutes)} ${esc(t('u.min'))}</span>
        <span class="chip gain num">+${num(s.xpEarned)} XP</span>
      </div>
    `).join('') || `<p class="muted sm">${esc(t('tg.noDamageYet'))}</p>`;

    return `<section class="panel tg-room-panel" data-room-comp="${esc(comp.id)}">
      <div class="panel-h">
        <div>
          <h2>${icon('clock', 18)} ${esc(t('tg.roomTitle'))}</h2>
          <p class="muted sm">${esc(t('tg.roomSub'))}</p>
        </div>
        <span class="chip ${st.phase === 'studying' ? 'gain' : st.phase === 'break' ? 'warn' : ''}">${esc(phaseLabel)}</span>
      </div>
      <div class="tg-room-grid">
        <div class="tg-timer-stage">
          <div class="tg-timer-ring-wrap">
            <svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true">
              <circle cx="88" cy="88" r="76" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="8"/>
              <circle id="tg-room-arc" cx="88" cy="88" r="76" fill="none" stroke="var(--emerald)" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${offset}" transform="rotate(-90 88 88)"/>
            </svg>
            <div class="tg-timer-inner">
              <span id="tg-room-phase" class="eyebrow">${esc(phaseLabel)}</span>
              <b id="tg-room-clock" class="num tg-clock" dir="ltr">${esc(fmtMMSS(st.remainingSec))}</b>
            </div>
          </div>
          <div class="tg-room-cfg">
            <label class="sm muted">${esc(t('tg.roomFocusMin'))} <input id="tg-rm-focus" class="inp num" type="number" min="5" max="180" value="${Number(room.focusMinutes) || 25}" style="width:78px"></label>
            <label class="sm muted">${esc(t('tg.roomBreakMin'))} <input id="tg-rm-break" class="inp num" type="number" min="1" max="60" value="${Number(room.breakMinutes) || 5}" style="width:78px"></label>
          </div>
          <div class="tg-room-btns">
            <button type="button" class="btn primary sm tg-nowrap" data-act="tg-room-act" data-id="${esc(comp.id)}" data-ra="start_focus">${icon('play', 14)} ${esc(t('tg.roomStartFocus'))}</button>
            <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-room-act" data-id="${esc(comp.id)}" data-ra="start_break">${icon('coffee', 14)} ${esc(t('tg.roomStartBreak'))}</button>
            <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-room-act" data-id="${esc(comp.id)}" data-ra="pause">${icon('pause', 14)} ${esc(t('tg.roomPause'))}</button>
            <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-room-act" data-id="${esc(comp.id)}" data-ra="reset">${icon('undo', 14)} ${esc(t('tg.roomReset'))}</button>
          </div>
          <button type="button" class="btn primary tg-nowrap" style="margin-top:10px" data-act="tg-room-save" data-id="${esc(comp.id)}">${icon('check', 16)} ${esc(t('tg.roomSaveSession'))}</button>
        </div>
        <div class="tg-room-side">
          <div class="panel inner">
            <h4 class="sub" style="margin-top:0">${esc(t('tg.roomRoster'))}</h4>
            <div class="tg-roster-list">${roster}</div>
          </div>
          <div class="panel inner">
            <h4 class="sub" style="margin-top:0">${esc(t('tg.roomSessions'))}</h4>
            <div class="tg-sess-list">${sessRows}</div>
          </div>
        </div>
      </div>
    </section>`;
  }

  function renderTitlesAndRecapTab(comp, bundle, actor) {
    const feeds = bundle.feeds || [];
    const boss = TG.computeBossState(bundle.bossFight, feeds);
    const milestones = TG.computeSharedMilestones(comp, feeds);
    const titles = TG.computeSeasonTitles(comp, feeds);
    const recap = bundle.recap || TG.buildSeasonRecap(comp, feeds, boss, milestones, titles, actor.uid);
    const isAr = window.App.S.lang === 'ar';
    const ended = comp.status === 'ended';

    const titleCards = titles.length
      ? titles.map((tl) => `
        <article class="panel inner tg-title-card">
          <div class="tg-title-badge">${icon(tl.badge || 'award', 22)}</div>
          <div class="grow">
            <b>${esc(isAr ? tl.nameAr : tl.nameEn)}</b>
            <p class="muted sm">${esc(isAr ? tl.descAr : tl.descEn)}</p>
            <div class="tg-title-winners">
              ${tl.winners.map((w) => `<span class="chip gain"><bdi>${esc(w.displayName)}</bdi> · <b class="num">${esc(String(w.value))}</b></span>`).join('')}
            </div>
          </div>
        </article>
      `).join('')
      : `<p class="muted sm">${esc(t('tg.noDamageYet'))}</p>`;

    const waUrl = 'https://wa.me/?text=' + encodeURIComponent(recap.shareText);

    return `<section class="panel">
      <div class="panel-h">
        <h2>${icon('award', 18)} ${esc(t('tg.titlesTitle'))}</h2>
        ${!ended ? `<button type="button" class="btn ghost sm tg-nowrap" data-act="tg-end-season" data-id="${esc(comp.id)}">${esc(t('tg.endSeasonBtn'))}</button>` : `<span class="chip gain">${esc(t('tg.statusEnded'))}</span>`}
      </div>
      <div class="tg-titles-grid">${titleCards}</div>
    </section>

    <section class="panel tg-recap-panel">
      <div class="panel-h">
        <div>
          <h2>${icon('camera', 18)} ${esc(t('tg.recapTitle'))}</h2>
          <p class="muted sm">${esc(t('tg.recapTagline'))}</p>
        </div>
        <button type="button" class="btn primary sm tg-nowrap" data-act="tg-open-rematch" data-id="${esc(comp.id)}">${icon('repeat', 15)} ${esc(t('tg.rematchBtn'))}</button>
      </div>
      <div class="tg-recap-layout">
        <div class="tg-recap-card-preview ${esc(comp.mode)}">
          <div class="eyebrow">LEVEL UP Together · ${esc(comp.mode === 'study' ? t('tg.studyMode') : TG.LOCKIN_BRANDING.headline)}</div>
          <h3><bdi>${esc(comp.name)}</bdi></h3>
          <p class="muted sm">${esc(comp.startDate)} → ${esc(comp.endDate)} · ${esc(t('tg.seasonN', { n: num(comp.seasonNumber || 1) }))}</p>
          <div class="tg-recap-metrics">
            ${comp.mode === 'study'
              ? `<div><span>${esc(t('tg.m.study_hours'))}</span><b class="num">${num(recap.teamTotals.totalHours)}h</b></div><div><span>${esc(t('tg.m.study_sessions'))}</span><b class="num">${num(recap.teamTotals.totalSessions)}</b></div>`
              : `<div><span>${esc(t('tg.m.xp'))}</span><b class="num">${num(recap.teamTotals.totalXP)} XP</b></div><div><span>${esc(t('tg.m.habits'))}</span><b class="num">${num(recap.teamTotals.totalHabits)}</b></div>`}
            <div><span>🐉 Boss</span><b>${recap.bossDefeated ? esc(t('tg.bossDefeated')) : num(boss.damagePctInt) + '%'}</b></div>
            <div><span>${esc(t('tg.msTitle'))}</span><b class="num">${num(recap.teamTotals.milestonesHit)}/${num(milestones.length)}</b></div>
          </div>
          ${recap.personal ? `<div class="tg-recap-personal"><b><bdi>${esc(recap.personal.displayName)}</bdi></b> · <span class="num">${num(recap.personal.xpEarned)} XP</span> · <span class="num">${num(recap.personal.studyHours)}h</span>${recap.myTitles.length ? ' · ' + recap.myTitles.map((x) => esc(isAr ? x.nameAr : x.nameEn)).join(', ') : ''}</div>` : ''}
          <p class="tg-rematch-tag">${esc(t('tg.rematchTagline'))}</p>
        </div>
        <div class="tg-recap-actions">
          <button type="button" class="btn primary sm tg-nowrap" data-act="tg-recap-download" data-id="${esc(comp.id)}">${icon('download', 15)} ${esc(t('tg.savePng'))}</button>
          <a class="btn ghost sm tg-nowrap tg-wa-btn" href="${esc(waUrl)}" target="_blank" rel="noopener noreferrer">${icon('share', 15)} ${esc(t('tg.whatsapp'))}</a>
          <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-recap-ig" data-id="${esc(comp.id)}">${icon('camera', 15)} ${esc(t('tg.shareIg'))}</button>
        </div>
      </div>
    </section>`;
  }

  function renderCompetition(compId, activeTab) {
    const bundle = window.TogetherStore.getBundle(compId);
    if (!bundle || !bundle.competition) {
      return `<div class="empty"><h3>${esc(t('tg.inviteBad'))}</h3><button type="button" class="btn primary" data-act="nav" data-v="together">${esc(t('tg.backHub'))}</button></div>`;
    }
    const comp = bundle.competition;
    const actor = window.TogetherStore.actor();
    const tab = activeTab || (comp.mode === 'study' ? 'boss' : 'boss');
    const safeTab = comp.mode !== 'study' && tab === 'room' ? 'boss' : tab;

    const tabs = [
      ['boss', t('tg.tabBoss')],
      ['board', t('tg.tabBoard')],
      ['pledges', t('tg.tabPledge')],
      ...(comp.mode === 'study' ? [['room', t('tg.tabRoom')]] : []),
      ['recap', t('tg.tabRecap')],
    ];

    let tabBody = '';
    if (safeTab === 'boss') tabBody = renderBossTab(comp, bundle, actor);
    else if (safeTab === 'board') tabBody = renderLeaderboardTab(comp, bundle, actor);
    else if (safeTab === 'pledges') tabBody = renderPledgesTab(comp, bundle, actor);
    else if (safeTab === 'room') tabBody = renderStudyRoomTab(comp, bundle, actor);
    else tabBody = renderTitlesAndRecapTab(comp, bundle, actor);

    const head = `<div class="tg-detail-top">
      <button type="button" class="link back" data-act="nav" data-v="together">${icon(window.App.S.lang === 'ar' ? 'right' : 'left', 16)} ${esc(t('tg.backHub'))}</button>
      <header class="vh tg-vh">
        <div>
          <div class="tg-comp-meta">
            <span class="eyebrow">${esc(comp.mode === 'study' ? t('tg.studyMode') : TG.LOCKIN_BRANDING.headline)} · ${esc(t('tg.seasonN', { n: num(comp.seasonNumber || 1) }))}</span>
            <span class="chip ${comp.status === 'ended' ? '' : 'gain'}">${esc(t(comp.status === 'ended' ? 'tg.statusEnded' : 'tg.statusActive'))}</span>
          </div>
          <h1><bdi>${esc(comp.name)}</bdi></h1>
          <p class="muted sm">${esc(comp.startDate)} → ${esc(comp.endDate)}</p>
        </div>
      </header>
      ${inviteBarHTML(comp)}
      <div class="seg tg-tabs" role="tablist">
        ${tabs.map(([k, lbl]) => `<button type="button" role="tab" aria-selected="${safeTab === k}" class="${safeTab === k ? 'on' : ''}" data-act="tg-tab" data-v="${k}">${esc(lbl)}</button>`).join('')}
      </div>
    </div>`;

    return head + tabBody;
  }

  /* ----------------------------------------------------------- Recap PNG */
  function buildRecapPngBlob(recap, comp) {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) { resolve(null); return; }

      const isStudy = comp.mode === 'study';
      const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
      if (isStudy) {
        grad.addColorStop(0, '#071124');
        grad.addColorStop(0.55, '#102447');
        grad.addColorStop(1, '#09162b');
      } else {
        grad.addColorStop(0, '#09100a');
        grad.addColorStop(0.55, '#142615');
        grad.addColorStop(1, '#0c121e');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Decorative ring
      ctx.strokeStyle = isStudy ? 'rgba(56,189,248,0.22)' : 'rgba(163,230,53,0.25)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(880, 220, 260, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isStudy ? '#38bdf8' : '#a3e635';
      ctx.font = '700 32px Manrope, sans-serif';
      ctx.fillText('LEVEL UP TOGETHER', 84, 120);

      ctx.fillStyle = '#eaf0ff';
      ctx.font = '800 62px Manrope, sans-serif';
      ctx.fillText(String(comp.name || 'Season').slice(0, 28), 84, 210);

      ctx.fillStyle = '#9db0d4';
      ctx.font = '600 30px Manrope, sans-serif';
      ctx.fillText(
        (isStudy ? 'Study Mode' : TG.LOCKIN_BRANDING.callout) + ' · Season ' + (comp.seasonNumber || 1) + ' · ' + comp.startDate + ' → ' + comp.endDate,
        84,
        270,
      );

      // Stat boxes
      const stats = isStudy
        ? [
            ['TEAM STUDY HOURS', recap.teamTotals.totalHours + 'h'],
            ['STUDY SESSIONS', String(recap.teamTotals.totalSessions)],
            ['BOSS FIGHT', recap.bossDefeated ? 'DEFEATED' : 'IN PROGRESS'],
            ['MILESTONES HIT', recap.teamTotals.milestonesHit + ' / ' + (recap.milestones || []).length],
          ]
        : [
            ['TEAM XP EARNED', recap.teamTotals.totalXP + ' XP'],
            ['COMPLETED HABITS', String(recap.teamTotals.totalHabits)],
            ['BOSS FIGHT', recap.bossDefeated ? 'DEFEATED' : 'IN PROGRESS'],
            ['MILESTONES HIT', recap.teamTotals.milestonesHit + ' / ' + (recap.milestones || []).length],
          ];

      stats.forEach((pair, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 84 + col * 470;
        const y = 340 + row * 220;
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x, y, 440, 185, 24);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#8e9bbb';
        ctx.font = '700 22px Manrope, sans-serif';
        ctx.fillText(pair[0], x + 32, y + 62);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 54px Manrope, sans-serif';
        ctx.fillText(pair[1], x + 32, y + 135);
      });

      // Top Titles
      ctx.fillStyle = '#34d399';
      ctx.font = '700 28px Manrope, sans-serif';
      ctx.fillText('SEASON TITLES & SQUAD', 84, 860);

      let ty = 920;
      (recap.titles || []).slice(0, 4).forEach((tl) => {
        ctx.fillStyle = '#eaf0ff';
        ctx.font = '700 30px Manrope, sans-serif';
        const winners = tl.winners.map((w) => w.displayName + ' (' + w.value + ')').join(', ');
        ctx.fillText(tl.nameEn + ': ' + winners.slice(0, 44), 84, ty);
        ty += 54;
      });

      ctx.fillStyle = isStudy ? '#38bdf8' : '#a3e635';
      ctx.font = '700 34px Manrope, sans-serif';
      ctx.fillText('Next Season. Stronger Together.', 84, 1265);

      canvas.toBlob((blob) => resolve(blob), 'image/png');
    });
  }

  /* --------------------------------------------------------------- Sheets */
  function createSheetHTML(sh) {
    const today = window.App.today();
    const mode = sh.mode || 'study';
    const defEnd = LU.addDays(today, 29);
    const defBoss = TG.defaultBossForMode(mode);
    return `<form id="tg-create-form">
      <div class="field">
        <span class="lbl">${esc(t('tg.mode'))}</span>
        <div class="seg full">
          <button type="button" class="${mode === 'study' ? 'on' : ''}" data-act="tg-create-mode" data-v="study">${esc(t('tg.studyMode'))}</button>
          <button type="button" class="${mode === 'lockin' ? 'on' : ''}" data-act="tg-create-mode" data-v="lockin">${esc(TG.LOCKIN_BRANDING.headline)}</button>
        </div>
      </div>
      <div class="field">
        <label class="lbl" for="tg-c-name">${esc(t('tg.compName'))}</label>
        <input id="tg-c-name" class="inp" maxlength="100" dir="auto" required placeholder="${esc(t('tg.compNamePh'))}" value="${esc(sh.name || '')}">
      </div>
      <div class="field two">
        <div><label class="lbl" for="tg-c-start">${esc(t('tg.startDate'))}</label><input id="tg-c-start" class="inp" type="date" value="${esc(sh.startDate || today)}" required></div>
        <div><label class="lbl" for="tg-c-end">${esc(t('tg.endDate'))}</label><input id="tg-c-end" class="inp" type="date" value="${esc(sh.endDate || defEnd)}" required></div>
      </div>
      <div class="field">
        <label class="lbl" for="tg-c-bname">${esc(t('tg.bossName'))}</label>
        <input id="tg-c-bname" class="inp" maxlength="100" dir="auto" value="${esc(sh.bossName || defBoss.name)}" required>
      </div>
      <div class="field two">
        <div>
          <label class="lbl" for="tg-c-bmetric">${esc(t('tg.bossMetric'))}</label>
          <select id="tg-c-bmetric" class="sel">
            ${mode === 'study'
              ? `<option value="study_hours">${esc(t('tg.m.study_hours'))}</option><option value="study_sessions">${esc(t('tg.m.study_sessions'))}</option><option value="xp">${esc(t('tg.m.xp'))}</option>`
              : `<option value="xp">${esc(t('tg.m.xp'))}</option><option value="habits">${esc(t('tg.m.habits'))}</option><option value="tasks">${esc(t('tg.m.tasks'))}</option>`}
          </select>
        </div>
        <div>
          <label class="lbl" for="tg-c-bhp">${esc(t('tg.bossTarget'))}</label>
          <input id="tg-c-bhp" class="inp num" type="number" min="1" max="1000000" value="${Number(sh.bossTargetHP) || defBoss.targetHP}" required>
        </div>
      </div>
      <div class="field">
        <label class="lbl" for="tg-c-pbonus">${esc(t('tg.pledgeBonus'))}</label>
        <input id="tg-c-pbonus" class="inp num" type="number" min="0" max="100" value="${Number(sh.dailyPledgeBonusXP != null ? sh.dailyPledgeBonusXP : 20)}">
      </div>
      <p class="form-err" id="tg-form-err" role="alert"></p>
    </form>`;
  }

  function joinSheetHTML(sh) {
    const inv = sh.invitation || null;
    return `<form id="tg-join-form">
      <div class="field">
        <label class="lbl" for="tg-j-code">${esc(t('tg.inviteCode'))}</label>
        <div class="tg-join-lookup">
          <input id="tg-j-code" class="inp" dir="ltr" maxlength="180" placeholder="${esc(t('tg.joinCodePh'))}" value="${esc(sh.code || '')}" required>
          <button type="button" class="btn ghost sm tg-nowrap" data-act="tg-lookup-invite">${esc(t('tg.joinLookup'))}</button>
        </div>
      </div>
      ${inv ? `<div class="panel inner">
        <span class="eyebrow">${esc(inv.mode === 'study' ? t('tg.studyMode') : TG.LOCKIN_BRANDING.headline)}</span>
        <h3><bdi>${esc(inv.competitionName)}</bdi></h3>
        <p class="muted sm">${esc(inv.startDate)} → ${esc(inv.endDate)}</p>
      </div>` : ''}
      <p class="form-err" id="tg-form-err" role="alert"></p>
    </form>`;
  }

  function restPassSheetHTML() {
    const today = window.App.today();
    const weekDays = LU.weekDays(today, window.App.wsd()).filter((d) => d >= today);
    const passes = window.TogetherStore.getRestPasses();
    const rem = TG.remainingRestPasses(passes, today, window.App.wsd());
    const recurringHabits = window.App.activeHabits().filter((h) => h.frequency !== 'weekly');

    return `<form id="tg-rp-form">
      <p class="muted sm">${esc(t('tg.rpDesc'))}</p>
      <div class="chip ${rem > 0 ? 'gain' : 'warn'} num" style="margin:10px 0">${esc(t('tg.rpRemain', { n: num(rem) }))}</div>
      <div class="field">
        <label class="lbl" for="tg-rp-date">${esc(t('tg.rpDate'))}</label>
        <select id="tg-rp-date" class="sel">
          ${weekDays.map((d) => `<option value="${esc(d)}">${esc(window.App.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' }))}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label class="lbl" for="tg-rp-habit">${esc(t('tg.rpHabit'))}</label>
        <select id="tg-rp-habit" class="sel">
          <option value="all">${esc(t('tg.rpAllHabits'))}</option>
          ${recurringHabits.map((h) => `<option value="${esc(h.id)}">${esc(h.name)}</option>`).join('')}
        </select>
      </div>
      <p class="form-err" id="tg-form-err" role="alert"></p>
    </form>`;
  }

  function bossEditSheetHTML(sh) {
    const b = sh.boss || { name: 'FINAL EXAMS BOSS', metric: 'study_hours', targetHP: 100 };
    const mode = sh.mode || 'study';
    return `<form id="tg-boss-edit-form" data-comp="${esc(sh.compId)}">
      <div class="field">
        <label class="lbl" for="tg-eb-name">${esc(t('tg.bossName'))}</label>
        <input id="tg-eb-name" class="inp" maxlength="100" dir="auto" value="${esc(b.name)}" required>
      </div>
      <div class="field two">
        <div>
          <label class="lbl" for="tg-eb-metric">${esc(t('tg.bossMetric'))}</label>
          <select id="tg-eb-metric" class="sel">
            ${mode === 'study'
              ? `<option value="study_hours" ${b.metric === 'study_hours' ? 'selected' : ''}>${esc(t('tg.m.study_hours'))}</option><option value="study_sessions" ${b.metric === 'study_sessions' ? 'selected' : ''}>${esc(t('tg.m.study_sessions'))}</option><option value="xp" ${b.metric === 'xp' ? 'selected' : ''}>${esc(t('tg.m.xp'))}</option>`
              : `<option value="xp" ${b.metric === 'xp' ? 'selected' : ''}>${esc(t('tg.m.xp'))}</option><option value="habits" ${b.metric === 'habits' ? 'selected' : ''}>${esc(t('tg.m.habits'))}</option><option value="tasks" ${b.metric === 'tasks' ? 'selected' : ''}>${esc(t('tg.m.tasks'))}</option>`}
          </select>
        </div>
        <div>
          <label class="lbl" for="tg-eb-hp">${esc(t('tg.bossTarget'))}</label>
          <input id="tg-eb-hp" class="inp num" type="number" min="1" max="1000000" value="${Number(b.targetHP) || 100}" required>
        </div>
      </div>
    </form>`;
  }

  function bossCelebrateSheetHTML(sh) {
    const b = window.TogetherStore.getBundle(sh.compId);
    if (!b) return '';
    const boss = TG.computeBossState(b.bossFight, b.feeds || []);
    const img = b.competition.mode === 'study' ? ASSETS.bossStudy : ASSETS.bossLockin;
    return `<div class="tg-celebrate-wrap">
      <img class="tg-celebrate-img" src="${esc(img)}" alt="${esc(boss.name)}" referrerpolicy="no-referrer" onerror="this.style.display='none'">
      <h3>🐉 <bdi>${esc(boss.name)}</bdi></h3>
      <span class="chip gain">${icon('trophy', 14)} ${esc(t('tg.bossBadge'))}</span>
      <div class="tg-contrib-list" style="margin-top:14px;width:100%">
        ${boss.contributions.map((c) => `<div class="tg-contrib-row">${avatarHTML(c.displayName, c.photoURL, 30)}<b class="grow"><bdi>${esc(c.displayName)}</bdi></b><span class="num">${num(c.contribution)} ${esc(metricLabel(boss.metric))} (${c.pct}%)</span></div>`).join('')}
      </div>
    </div>`;
  }

  function privacySheetHTML() {
    const prefs = window.TogetherStore.getSharePrefs();
    const keys = [
      ['habits', t('tg.shHabits')],
      ['study', t('tg.shStudy')],
      ['projects', t('tg.shProjects')],
      ['pledges', t('tg.shPledges')],
      ['streaks', t('tg.shStreaks')],
    ];
    return `<form id="tg-privacy-form">
      <p class="muted sm">${esc(t('tg.privacyDesc'))}</p>
      <div class="tg-priv-list">
        ${keys.map(([k, lbl]) => `<label class="tg-priv-row"><input type="checkbox" data-tg-priv="${k}" ${prefs[k] !== false ? 'checked' : ''}><span>${esc(lbl)}</span></label>`).join('')}
      </div>
    </form>`;
  }

  function cheerSheetHTML(sh) {
    const isAr = window.App.S.lang === 'ar';
    return `<p class="muted sm" style="margin-bottom:12px">${esc(sh.name || 'Friend')}</p>
      <div class="tg-cheer-grid">
        ${TG.PREDEFINED_CHEERS.map((c) => `<button type="button" class="btn ghost tg-cheer-btn" data-act="tg-send-cheer" data-id="${esc(sh.compId)}" data-uid="${esc(sh.uid)}" data-name="${esc(sh.name)}" data-cid="${esc(c.id)}">${icon(c.icon || 'spark', 16)} <span>${esc(isAr ? c.ar : c.en)}</span></button>`).join('')}
      </div>`;
  }

  function pledgeEditSheetHTML(sh) {
    const p = sh.pledge;
    return `<form id="tg-pledge-edit-form" data-comp="${esc(sh.compId)}" data-pid="${esc(p.id)}">
      <div class="field">
        <label class="lbl" for="tg-pe-title">${esc(t('tg.pledgeTitle'))}</label>
        <input id="tg-pe-title" class="inp" maxlength="120" dir="auto" value="${esc(p.title)}" required>
      </div>
      <div class="field">
        <label class="lbl" for="tg-pe-target">${esc(t('tg.pledgeTarget'))}</label>
        <input id="tg-pe-target" class="inp num" type="number" min="0.5" step="0.5" value="${Number(p.target) || 1}" required>
      </div>
      <p class="form-err" id="tg-form-err" role="alert"></p>
    </form>`;
  }

  function rematchSheetHTML(sh) {
    const b = window.TogetherStore.getBundle(sh.compId);
    if (!b) return '';
    const c = b.competition;
    const boss = b.bossFight || TG.defaultBossForMode(c.mode);
    const today = window.App.today();
    const span = Math.max(6, LU.diffDays(c.startDate, c.endDate));
    const end = LU.addDays(today, span);
    const nextSeason = (c.seasonNumber || 1) + 1;
    const baseName = String(c.name || 'Season').replace(/\s*·\s*Season\s*\d+$/i, '').trim();
    return `<form id="tg-rematch-form" data-comp="${esc(c.id)}">
      <div class="panel inner" style="text-align:center">
        <b>${esc(t('tg.rematchTagline'))}</b>
        <p class="muted sm">${esc(t('tg.membersN', { n: num(Math.max((c.memberUids || []).length, 1)) }))}</p>
      </div>
      <div class="field">
        <label class="lbl" for="tg-rm-name">${esc(t('tg.compName'))}</label>
        <input id="tg-rm-name" class="inp" maxlength="100" dir="auto" value="${esc(baseName + ' · Season ' + nextSeason)}" required>
      </div>
      <div class="field two">
        <div><label class="lbl" for="tg-rm-start">${esc(t('tg.startDate'))}</label><input id="tg-rm-start" class="inp" type="date" value="${esc(today)}" required></div>
        <div><label class="lbl" for="tg-rm-end">${esc(t('tg.endDate'))}</label><input id="tg-rm-end" class="inp" type="date" value="${esc(end)}" required></div>
      </div>
      <div class="field two">
        <div><label class="lbl" for="tg-rm-bname">${esc(t('tg.bossName'))}</label><input id="tg-rm-bname" class="inp" maxlength="100" dir="auto" value="${esc(boss.name)}" required></div>
        <div><label class="lbl" for="tg-rm-bhp">${esc(t('tg.bossTarget'))}</label><input id="tg-rm-bhp" class="inp num" type="number" min="1" max="1000000" value="${Number(boss.targetHP) || 100}" required></div>
      </div>
    </form>`;
  }

  window.TV = {
    renderHub,
    renderCompetition,
    buildRecapPngBlob,
    createSheetHTML,
    joinSheetHTML,
    restPassSheetHTML,
    bossEditSheetHTML,
    bossCelebrateSheetHTML,
    privacySheetHTML,
    cheerSheetHTML,
    pledgeEditSheetHTML,
    rematchSheetHTML,
  };
})();
