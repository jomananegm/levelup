/* LEVEL UP views: pure HTML builders plus small DOM updaters. All user text is escaped. */
(function () {
  'use strict';
  const App = window.App, S = App.S, LU = window.LU, icon = window.icon;
  const V = (window.V = {});
  const t = (k, v) => App.t(k, v);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (n) => App.fmtNum(n);
  const pct = (x) => Math.round(x * 100);
  const $ = (s) => document.querySelector(s);
  let uid = 0;

  /* -------------------------------------------------------------- helpers */
  const dayShort = (d) => App.fmtDate(LU.addDays('2024-01-07', d), { weekday: 'short' });
  const dayNarrow = (d) => App.fmtDate(LU.addDays('2024-01-07', d), { weekday: 'narrow' });
  const monthShort = (y, m) => App.fmtDate(LU.ymd(y, m, 1), { month: 'short' });
  const longDate = (d) => App.fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' });
  const shortDate = (d) => App.fmtDate(d, { weekday: 'short', month: 'short', day: 'numeric' });
  function fmtTime(raw) {
    const norm = LU.normalizeHabitTime(raw);
    if (!norm) return '';
    const hh = +norm.slice(0, 2), mm = +norm.slice(3, 5);
    return new Intl.DateTimeFormat(App.locale(), { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' }).format(new Date(Date.UTC(2026, 0, 1, hh, mm)));
  }
  const unitText = (h) => (h.tracking === 'duration' ? t('u.min') : h.unit || '');
  const valueText = (h, v) => (h.tracking === 'completion' ? num(v) + ' ' + t(v === 1 ? 'u.session' : 'u.sessions') : num(v) + ' ' + unitText(h));
  const goalText = (h) => (h.tracking === 'completion' ? '' : num(h.target) + ' ' + unitText(h));
  function freqText(h) {
    if (h.frequency === 'daily') return t('f.daily');
    if (h.frequency === 'weekly') return t('f.weekly', { n: h.weeklyTarget });
    if (h.frequency === 'monthly') {
      const days = LU.normalizeMonthDays(h.monthDays);
      if (!days.length) return t('f.f.monthly');
      if (days.length > 5) return t('f.monthlyCount', { n: num(days.length) });
      const sep = S.lang === 'ar' ? '، ' : ', ';
      return t('f.monthlyList', { d: days.map(num).join(sep) });
    }
    return [...(h.weekdays || [])].sort((a, b) => ((a - App.wsd() + 7) % 7) - ((b - App.wsd() + 7) % 7)).map(dayShort).join(' · ');
  }
  const unitWord = (u, n) => t(u === 'weeks' ? (n === 1 ? 'u.week' : 'u.weeks') : n === 1 ? 'u.day' : 'u.days');
  const wsdOrder = () => [0, 1, 2, 3, 4, 5, 6].map((i) => (App.wsd() + i) % 7);
  const greeting = () => {
    const hr = +new Intl.DateTimeFormat('en-GB', { timeZone: App.tz(), hour: '2-digit', hour12: false }).format(new Date());
    return t(hr < 5 ? 'g.night' : hr < 12 ? 'g.morning' : hr < 18 ? 'g.afternoon' : 'g.evening');
  };
  const tier = (L) => LU.tierOfLevel(L);
  function polyPts(cx, cy, n, r, rotDeg) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = ((rotDeg || 0) + (360 / n) * i) * Math.PI / 180;
      out.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return out.join(' ');
  }
  function starPts(cx, cy, n, rOut, rIn, rotDeg) {
    const out = [];
    for (let i = 0; i < n * 2; i++) {
      const a = ((rotDeg || 0) + (180 / n) * i) * Math.PI / 180;
      const r = i % 2 === 0 ? rOut : rIn;
      out.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1));
    }
    return out.join(' ');
  }

  /* -------------------------------------------------------------- visuals */
  function badgeCrest(kind, id) {
    const s = `url(#${id}s)`, f = `url(#${id}f)`, core = 'var(--bd-core, rgba(8,14,28,.84))';
    const bead = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${s}"/>`;
    switch (kind) {
      case 'shield':
        return `<g class="bd-spin">${`<path d="M80 18 A62 62 0 0 1 138 58" fill="none" stroke="${s}" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".7"/><path d="M80 142 A62 62 0 0 1 22 102" fill="none" stroke="${s}" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".7"/>`}${bead(80, 18, 2.8)}${bead(80, 142, 2.8)}</g>
          <path d="M80 26 L124 44 L120 92 Q115 118 80 135 Q45 118 40 92 L36 44 Z" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M80 34 L116 49 L112 90 Q108 111 80 126 Q52 111 48 90 L44 49 Z" fill="${f}" stroke="currentColor" stroke-opacity=".14" stroke-width="1.2"/>`;
      case 'compass':
        return `<g class="bd-spin"><circle cx="80" cy="80" r="61" fill="none" stroke="${s}" stroke-width="1.5" stroke-dasharray="3 6" stroke-opacity=".75"/>${bead(80, 19, 2.5)}${bead(80, 141, 2.5)}${bead(19, 80, 2.5)}${bead(141, 80, 2.5)}</g>
          <polygon points="${starPts(80, 80, 8, 56, 39, -90)}" fill="${core}" stroke="${s}" stroke-width="2.4" stroke-linejoin="round"/>
          <polygon points="${polyPts(80, 80, 8, 37, -67.5)}" fill="${f}" stroke="${s}" stroke-opacity=".45" stroke-width="1.2"/>`;
      case 'vanguard':
        return `<g class="bd-spin-slow"><circle cx="80" cy="80" r="61" fill="none" stroke="${s}" stroke-width="1.2" stroke-dasharray="14 8 3 8" stroke-opacity=".65"/></g>
          <path d="M31 53 L53 33 M129 53 L107 33 M36 105 L54 126 M124 105 L106 126" fill="none" stroke="${s}" stroke-width="2.4" stroke-linecap="round"/>
          <polygon points="80,23 125,60 112,113 80,137 48,113 35,60" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="80,33 115,63 104,107 80,127 56,107 45,63" fill="${f}" stroke="currentColor" stroke-opacity=".16" stroke-width="1.1"/>`;
      case 'nebula':
        return `<g class="bd-spin"><ellipse cx="80" cy="80" rx="63" ry="26" transform="rotate(-24 80 80)" fill="none" stroke="${s}" stroke-width="1.5" stroke-opacity=".75"/>${bead(23, 105, 3)}${bead(137, 55, 3)}</g>
          <g class="bd-spin-rev"><ellipse cx="80" cy="80" rx="63" ry="26" transform="rotate(24 80 80)" fill="none" stroke="${s}" stroke-width="1.2" stroke-dasharray="5 5" stroke-opacity=".55"/></g>
          <polygon points="${starPts(80, 80, 6, 56, 36, -90)}" fill="${core}" stroke="${s}" stroke-width="2.5" stroke-linejoin="round"/>
          <circle cx="80" cy="80" r="35" fill="${f}" stroke="${s}" stroke-opacity=".4" stroke-width="1.1"/>`;
      case 'crimson':
        return `<g class="bd-spin"><polygon points="${starPts(80, 80, 4, 62, 48, -45)}" fill="none" stroke="${s}" stroke-width="1.4" stroke-opacity=".6"/>${bead(80, 18, 2.8)}${bead(142, 80, 2.8)}${bead(80, 142, 2.8)}${bead(18, 80, 2.8)}</g>
          <polygon points="${starPts(80, 80, 8, 57, 42, -67.5)}" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="${polyPts(80, 80, 4, 41, 0)}" fill="${f}" stroke="${s}" stroke-opacity=".5" stroke-width="1.3"/>`;
      case 'solaris':
        return `<g class="bd-spin"><polygon points="${starPts(80, 80, 12, 62, 45, -90)}" fill="${f}" stroke="${s}" stroke-width="1.8" stroke-linejoin="round"/></g>
          <g class="bd-spin-rev"><circle cx="80" cy="80" r="64" fill="none" stroke="${s}" stroke-width="1.2" stroke-dasharray="2 8" stroke-opacity=".75"/></g>
          <polygon points="${polyPts(80, 80, 8, 43, -67.5)}" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="${polyPts(80, 80, 8, 35, -67.5)}" fill="${f}" stroke="currentColor" stroke-opacity=".16" stroke-width="1"/>`;
      case 'mandala':
        return `<g class="bd-spin"><polygon points="${polyPts(80, 80, 4, 58, 0)}" fill="none" stroke="${s}" stroke-width="1.6" stroke-opacity=".75"/><polygon points="${polyPts(80, 80, 4, 58, 45)}" fill="none" stroke="${s}" stroke-width="1.6" stroke-opacity=".75"/></g>
          <g class="bd-spin-rev"><circle cx="80" cy="80" r="63" fill="none" stroke="${s}" stroke-width="1.4" stroke-dasharray="7 5" stroke-opacity=".65"/>${bead(80, 17, 2.6)}${bead(125, 35, 2.2)}${bead(143, 80, 2.6)}${bead(125, 125, 2.2)}${bead(80, 143, 2.6)}${bead(35, 125, 2.2)}${bead(17, 80, 2.6)}${bead(35, 35, 2.2)}</g>
          <polygon points="${starPts(80, 80, 8, 48, 38, -90)}" fill="${core}" stroke="${s}" stroke-width="2.4" stroke-linejoin="round"/>
          <circle cx="80" cy="80" r="35" fill="${f}" stroke="${s}" stroke-opacity=".45" stroke-width="1.1"/>`;
      case 'imperial':
        return `<g class="bd-spin"><circle cx="80" cy="80" r="63" fill="none" stroke="${s}" stroke-width="1.6" stroke-dasharray="18 6 4 6" stroke-opacity=".8"/>${bead(80, 17, 3)}${bead(80, 143, 3)}</g>
          <g class="bd-spin-rev"><polygon points="${starPts(80, 80, 8, 59, 49, -90)}" fill="none" stroke="${s}" stroke-width="1.3" stroke-opacity=".55"/></g>
          <path d="M80 21 L98 37 L127 35 L118 67 L124 98 L80 137 L36 98 L42 67 L33 35 L62 37 Z" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <path d="M80 31 L95 43 L116 43 L109 68 L114 93 L80 125 L46 93 L51 68 L44 43 L65 43 Z" fill="${f}" stroke="${s}" stroke-opacity=".4" stroke-width="1.1"/>`;
      case 'sovereign':
        return `<g class="bd-spin"><polygon points="${starPts(80, 80, 10, 62, 48, -90)}" fill="none" stroke="${s}" stroke-width="1.6" stroke-opacity=".72"/>${bead(80, 18, 2.8)}${bead(139, 61, 2.5)}${bead(116, 130, 2.5)}${bead(44, 130, 2.5)}${bead(21, 61, 2.5)}</g>
          <g class="bd-spin-rev"><circle cx="80" cy="80" r="56" fill="none" stroke="${s}" stroke-width="1.3" stroke-dasharray="4 7" stroke-opacity=".75"/></g>
          <polygon points="${polyPts(80, 80, 10, 47, -90)}" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="${polyPts(80, 80, 10, 38, -72)}" fill="${f}" stroke="${s}" stroke-opacity=".45" stroke-width="1.1"/>`;
      case 'nova':
        return `<g class="bd-spin"><polygon points="${starPts(80, 80, 16, 64, 46, -90)}" fill="${f}" stroke="${s}" stroke-width="1.6" stroke-linejoin="round"/></g>
          <g class="bd-spin-rev"><ellipse cx="80" cy="80" rx="64" ry="24" transform="rotate(34 80 80)" fill="none" stroke="${s}" stroke-width="1.6" stroke-opacity=".85"/><ellipse cx="80" cy="80" rx="64" ry="24" transform="rotate(-34 80 80)" fill="none" stroke="${s}" stroke-width="1.6" stroke-opacity=".85"/>${bead(27, 44, 3)}${bead(133, 116, 3)}${bead(133, 44, 3)}${bead(27, 116, 3)}</g>
          <polygon points="${polyPts(80, 80, 8, 43, -67.5)}" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <circle cx="80" cy="80" r="35" fill="${f}" stroke="${s}" stroke-opacity=".5" stroke-width="1.2"/>`;
      case 'apex':
        return `<g class="bd-spin"><polygon points="${starPts(80, 80, 12, 65, 49, -90)}" fill="${f}" stroke="${s}" stroke-width="1.8" stroke-linejoin="round"/>${bead(80, 15, 3.2)}${bead(145, 80, 3.2)}${bead(80, 145, 3.2)}${bead(15, 80, 3.2)}</g>
          <g class="bd-spin-rev"><circle cx="80" cy="80" r="58" fill="none" stroke="${s}" stroke-width="1.6" stroke-dasharray="10 4 2 4" stroke-opacity=".9"/><polygon points="${starPts(80, 80, 6, 56, 42, 0)}" fill="none" stroke="${s}" stroke-width="1.3" stroke-opacity=".65"/></g>
          <polygon points="${polyPts(80, 80, 8, 44, -67.5)}" fill="${core}" stroke="${s}" stroke-width="2.8" stroke-linejoin="round"/>
          <polygon points="${polyPts(80, 80, 8, 36, -67.5)}" fill="${f}" stroke="${s}" stroke-opacity=".55" stroke-width="1.2"/>`;
      default: // hex (Lv 1)
        return `<g class="bd-spin-slow"><circle cx="80" cy="80" r="61" fill="none" stroke="${s}" stroke-width="1.2" stroke-dasharray="3 11" stroke-opacity=".55"/></g>
          <polygon points="80,26 126,53 126,107 80,134 34,107 34,53" fill="${core}" stroke="${s}" stroke-width="2.6" stroke-linejoin="round"/>
          <polygon points="80,36 117,57.5 117,102.5 80,124 43,102.5 43,57.5" fill="${f}" stroke="currentColor" stroke-opacity=".14" stroke-width="1.2" stroke-linejoin="round"/>`;
    }
  }
  function badge(L, p, size, animate) {
    const id = 'bd' + ++uid;
    const tr = tier(L);
    const cols = tr.colors || ['#34d399', '#a3e635', '#2dd4bf'];
    const c1 = cols[0], c2 = cols[1] || c1, c3 = cols[2] || c1, c4 = cols[3] || c2;
    const motionOk = !(App.reduced && App.reduced());
    const C = 2 * Math.PI * 72;
    const numFs = L >= 1000 ? 31 : L >= 100 ? 39 : L >= 10 ? 46 : 50;
    const stopAnim = (vals, dur) => motionOk ? `<animate attributeName="stop-color" values="${vals}" dur="${dur}s" repeatCount="indefinite"/>` : '';
    const gradSpin = motionOk ? `<animateTransform attributeName="gradientTransform" type="rotate" from="0 .5 .5" to="360 .5 .5" dur="26s" repeatCount="indefinite"/>` : '';
    return `<svg class="badge bd-tier-${tr.badge}${motionOk ? ' anim' : ''}" width="${size}" height="${size}" viewBox="0 0 160 160" role="img" aria-label="${esc(t('lv.level'))} ${L}">
      <defs>
        <linearGradient id="${id}s" x1="0" y1="0" x2="1" y2="1">${gradSpin}
          <stop offset="0" stop-color="${c1}">${stopAnim(`${c1};${c2};${c3};${c4};${c1}`, 16)}</stop>
          <stop offset=".5" stop-color="${c2}">${stopAnim(`${c2};${c3};${c4};${c1};${c2}`, 16)}</stop>
          <stop offset="1" stop-color="${c3}">${stopAnim(`${c3};${c4};${c1};${c2};${c3}`, 16)}</stop>
        </linearGradient>
        <radialGradient id="${id}f" cx=".5" cy=".38" r=".72">
          <stop offset="0" stop-color="${c1}" stop-opacity=".42">${stopAnim(`${c1};${c2};${c3};${c1}`, 18)}</stop>
          <stop offset="1" stop-color="${c2}" stop-opacity=".06">${stopAnim(`${c2};${c3};${c1};${c2}`, 18)}</stop>
        </radialGradient>
      </defs>
      <circle class="bd-aura" cx="80" cy="80" r="64" fill="url(#${id}f)"/>
      <circle cx="80" cy="80" r="72" fill="none" stroke="currentColor" stroke-opacity=".11" stroke-width="4.5"/>
      <circle class="${animate ? 'ring-arc' : ''}" cx="80" cy="80" r="72" fill="none" stroke="url(#${id}s)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, p))}" transform="rotate(-90 80 80)" style="--c:${C}"/>
      ${badgeCrest(tr.badge, id)}
      <text x="80" y="65" text-anchor="middle" class="bd-cap" fill="#eaf0ff" fill-opacity=".74">${esc(t('lv.level').toUpperCase())}</text>
      <text x="80" y="${L >= 100 ? 100 : 104}" text-anchor="middle" class="bd-num" style="font-size:${numFs}px" fill="url(#${id}s)">${L}</text>
    </svg>`;
  }
  function heroArt() {
    return '<div class="hero-orb o1"></div><div class="hero-orb o2"></div>';
  }
  function ring(p, size, stroke, color, inner) {
    const r = (size - stroke) / 2, C = 2 * Math.PI * r;
    return `<span class="ring" style="width:${size}px;height:${size}px"><svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="currentColor" stroke-opacity=".12" stroke-width="${stroke}"/><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, Math.max(0, p)))}" transform="rotate(-90 ${size / 2} ${size / 2})" class="ring-prog"/></svg><span class="ring-in">${inner || ''}</span></span>`;
  }
  const hbadge = (h, size) => `<span class="hb" style="--hc:${esc(h.color)};width:${size || 40}px;height:${size || 40}px">${icon(h.icon, Math.round((size || 40) * 0.5))}</span>`;

  /* -------------------------------------------------------------- heatmap */
  // cellFn(date) -> {cls:'l0..l4'|'u'|'f', tip}
  function heatmap(o) {
    const { year, color, cellFn, scope, recentWeeks } = o;
    const CELL = 12, GAP = 3, LEFT = 30, TOP = 20, STEP = CELL + GAP;
    const today = App.today();
    let colsCount, gridCols, monthMarks = [];
    if (recentWeeks && recentWeeks > 0) {
      colsCount = recentWeeks;
      const curWs = LU.weekStartOf(today, App.wsd());
      const start = LU.addDays(curWs, -7 * (recentWeeks - 1));
      gridCols = [];
      let prevMonth = -1;
      for (let c = 0; c < recentWeeks; c++) {
        const col = [];
        for (let r = 0; r < 7; r++) {
          const d = LU.addDays(start, c * 7 + r);
          col.push(d);
          const m = LU.monthOf(d);
          if (r === 0 && m !== prevMonth && (+d.slice(8, 10) <= 7 || c === 0)) {
            monthMarks.push({ col: c, month: m, year: LU.yearOf(d) });
            prevMonth = m;
          }
        }
        gridCols.push(col);
      }
    } else {
      const g = LU.yearGrid(year, App.wsd());
      colsCount = g.cols; gridCols = g.grid;
      monthMarks = g.monthStarts.map((m) => ({ col: m.col, month: m.month, year }));
    }
    const W = LEFT + colsCount * STEP, H = TOP + 7 * STEP;
    const minW = recentWeeks ? Math.min(W, 380) : Math.min(W, 760);
    let out = `<div class="hm${recentWeeks ? ' compact' : ''}" style="--hc:${esc(color)}"><div class="hm-scroll" dir="ltr"><svg class="hm-svg" viewBox="0 0 ${W} ${H}" style="${recentWeeks ? 'width:100%;max-width:100%' : 'min-width:' + minW + 'px'}" role="img" aria-label="${esc(o.label || '')}">`;
    monthMarks.forEach((m, i) => {
      const nextCol = i < monthMarks.length - 1 ? monthMarks[i + 1].col : colsCount + 4;
      if (nextCol - m.col >= (recentWeeks ? 2 : 3)) out += `<text x="${LEFT + m.col * STEP}" y="12" class="hm-lbl">${esc(monthShort(m.year || year, m.month))}</text>`;
    });
    wsdOrder().forEach((d, r) => { if (r % 2 === 1) out += `<text x="0" y="${TOP + r * STEP + 10}" class="hm-lbl">${esc(dayShort(d))}</text>`; });
    let todayX = null;
    gridCols.forEach((col, c) => col.forEach((d, r) => {
      if (!d) return;
      const cell = cellFn(d);
      if (d === today) todayX = LEFT + c * STEP;
      out += `<rect class="hm-c ${cell.cls}${d === today ? ' today' : ''}" x="${LEFT + c * STEP}" y="${TOP + r * STEP}" width="${CELL}" height="${CELL}" rx="3.2" data-act="${scope === '*' ? 'overall' : 'day'}" data-h="${esc(scope === '*' ? '' : scope)}" data-d="${d}" data-tip="${esc(cell.tip)}" role="button" aria-label="${esc(cell.tip)}"/>`;
    }));
    out += `</svg></div><div class="hm-legend"><span>${esc(t('hm.less'))}</span>${[0, 1, 2, 3, 4].map((l) => `<i class="hm-c l${l}"></i>`).join('')}<span>${esc(t('hm.more'))}</span><span class="sp"></span>${o.hasFrozen ? `<i class="hm-c frz"></i><span>${esc(t('hm.frozen'))}</span>` : ''}<i class="hm-c u"></i><span>${esc(t('hm.untracked'))}</span></div></div>`;
    V._todayX = todayX; V._hmW = W;
    return out.replace('class="hm-scroll"', `class="hm-scroll" data-today="${todayX == null ? '' : todayX / W}"`);
  }
  function habitCellFn(h) {
    const today = App.today(); const days = S.logs[h.id] || {}; const start = LU.trackedFrom(h, days);
    return (d) => {
      const lbl = shortDate(d) + ', ' + LU.yearOf(d);
      if (d > today) return { cls: 'f', tip: lbl + ' · ' + t('hm.upcoming') };
      if (!start || d < start || (h.archivedDate && d > h.archivedDate)) return { cls: 'u', tip: lbl + ' · ' + t('hm.notTracked') };
      const e = days[d]; const v = LU.dayValue(e);
      if (v <= 0) {
        if (LU.isFrozenOn(h, d)) return { cls: 'frz', tip: lbl + ' · ' + t('hm.frozen') };
        return { cls: 'l0', tip: lbl + ' · ' + t('hm.none') };
      }
      const done = LU.isDone(h, e);
      const tg = LU.targetOf(h, e);
      const txt = h.tracking === 'completion' ? valueText(h, v) : num(v) + (tg ? '/' + num(tg) : '') + ' ' + unitText(h);
      return { cls: 'l' + LU.intensity(h, e), tip: lbl + ' · ' + txt + (done ? ' · ' + t('hm.done') : ' · ' + t('hm.partial')) };
    };
  }
  function overallCellFn() {
    const today = App.today(); const all = S.habits;
    const starts = all.map((h) => LU.trackedFrom(h, S.logs[h.id])).filter(Boolean).sort();
    return (d) => {
      const lbl = shortDate(d) + ', ' + LU.yearOf(d);
      if (d > today) return { cls: 'f', tip: lbl + ' · ' + t('hm.upcoming') };
      if (!starts.length || d < starts[0]) return { cls: 'u', tip: lbl + ' · ' + t('hm.notTracked') };
      const r = LU.overallDay(all, S.logs, d);
      return { cls: 'l' + r.level, tip: lbl + ' · ' + (r.sched ? t('hm.ofHabits', { a: r.done, b: r.sched }) : t('hm.none')) };
    };
  }

  /* ------------------------------------------------------------- habit UI */
  function chk(h, date, e, big) {
    const v = LU.dayValue(e); const done = LU.isDone(h, e); const tg = LU.targetOf(h, e) || h.target || 1;
    const p = h.tracking === 'completion' ? (v > 0 ? 1 : 0) : Math.min(1, v / (tg || 1));
    return `<button class="chk${done ? ' on' : ''}${big ? ' big' : ''}" style="--hc:${esc(h.color)}" data-act="toggle" data-h="${esc(h.id)}" data-d="${date}" aria-pressed="${done}" aria-label="${esc(h.name)}: ${esc(t(done ? 'a.unmark' : 'a.complete'))}">${ring(p, big ? 46 : 40, 3.5, h.color, `<span class="tick">${icon('check', big ? 20 : 18)}</span>`)}</button>`;
  }
  function weekProgress(h, date) {
    const ws = LU.weekStartOf(date, App.wsd());
    return { done: LU.weekDoneCount(h, S.logs[h.id] || {}, ws), target: LU.weeklyTargetOf(h) };
  }
  function habitRow(h, date, opts) {
    const o = opts || {};
    const reordering = !!o.reorder;
    const e = App.entry(h.id, date); const v = LU.dayValue(e); const done = LU.isDone(h, e);
    const timeStr = fmtTime(h.reminder);
    let sub = '';
    if (h.tracking !== 'completion') sub = `<span class="num">${num(v)}</span> / ${num(h.target)} ${esc(unitText(h))}`;
    else if (h.frequency === 'weekly') { const w = weekProgress(h, date); sub = t('hb.weekProg', { a: w.done, b: w.target }); }
    else if (h.frequency === 'monthly') { const y = LU.yearOf(date), m = LU.monthOf(date); sub = t('hb.monthProg', { a: num(LU.monthDoneCount(h, S.logs[h.id] || {}, y, m)), b: num(LU.monthScheduledCount(h, y, m)) }); }
    else sub = esc(freqText(h));
    const hasRP = !done && window.TogetherStore && (window.TogetherStore.getRestPasses() || []).some((p) => p && p.date === date && (!p.habitId || p.habitId === 'all' || p.habitId === h.id));
    const rpTag = hasRP ? `<span class="hdot" aria-hidden="true">·</span><span class="hrow-rp">${icon('shield', 12)} <span>${esc(t('tg.rpProtected'))}</span></span>` : '';
    const meta = (timeStr ? `<span class="htime">${icon('clock', 12)} <span>${esc(timeStr)}</span></span><span class="hdot" aria-hidden="true">·</span>` : '') + `<span>${sub}</span>` + rpTag;
    const xpEarned = App.ledgerList().filter((x) => x.sourceId === h.id + '_' + date && x.source === 'habit_log').reduce((a, x) => a + x.amount, 0);
    const mvCtl = reordering
      ? `<span class="h-drag" title="${esc(t('h.drag'))}" aria-hidden="true">${icon('grip', 16)}</span>`
      : '';
    const arrows = reordering
      ? `<div class="h-mv-wrap"><button type="button" class="h-mv" data-act="h-move" data-h="${esc(h.id)}" data-d="-1" ${o.pos === 0 ? 'disabled' : ''} aria-label="${esc(h.name + ': ' + t('h.moveUp'))}">${icon('up', 14)}</button><button type="button" class="h-mv" data-act="h-move" data-h="${esc(h.id)}" data-d="1" ${o.pos >= (o.total || 1) - 1 ? 'disabled' : ''} aria-label="${esc(h.name + ': ' + t('h.moveDown'))}">${icon('down', 14)}</button></div>`
      : `<span class="xpchip${done ? ' got' : ''}">${done || xpEarned ? '+' + num(xpEarned || h.xp) : '+' + num(h.xp)}<small>XP</small></span>`;
    return `<div class="hrow${done ? ' done' : ''}${reordering ? ' reordering' : ''}" data-h="${esc(h.id)}" data-hrow="${esc(h.id)}" style="--hc:${esc(h.color)}">
      ${mvCtl}${chk(h, date, e)}
      <button class="hrow-body" data-act="day" data-h="${esc(h.id)}" data-d="${date}" ${reordering ? 'tabindex="-1"' : ''}>
        <span class="hrow-name">${esc(h.name)}</span><span class="hrow-sub">${meta}</span></button>
      ${arrows}</div>`;
  }

  /* ------------------------------------------------------------- dashboard */
  function projectsDashCard(size) {
    const all = App.projectsSorted();
    const active = [];
    const done = [];
    for (const pr of all) {
      const prog = LU.projectProgress(pr);
      if (prog.completed) done.push({ pr, prog });
      else active.push({ pr, prog });
    }
    const maxProjects = size === 'sm' ? 2 : size === 'md' ? 3 : 6;
    const maxTasks = size === 'sm' ? 1 : 2;
    const shown = active.slice(0, maxProjects);
    const allDone = !shown.length && done.length > 0;
    const hexCrest = `<svg class="dproj-art" width="68" height="68" viewBox="0 0 68 68" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="dpHexG" x1="16" y1="12" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop stop-color="var(--accent-1)"/><stop offset="1" stop-color="var(--accent-2)"/>
        </linearGradient>
      </defs>
      <circle cx="34" cy="34" r="30" fill="var(--accent-1)" fill-opacity=".08"/>
      <polygon points="34,9 55,21 55,47 34,59 13,47 13,21" stroke="var(--accent-1)" stroke-opacity=".28" stroke-width="1.5" fill="none"/>
      <polygon points="34,15 50,24 50,44 34,53 18,44 18,24" fill="url(#dpHexG)"/>
      <path d="M26.5 34.2 31.8 39.5 42 29" stroke="var(--acc-ink)" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M55 11l1.1 2.8L59 15l-2.9 1.1L55 19l-1.1-2.9L51 15l2.9-1.2L55 11z" fill="var(--accent-2)" opacity=".9"/>
      <circle cx="13" cy="18" r="2.2" fill="var(--accent-1)" opacity=".65"/>
      <circle cx="56" cy="51" r="1.8" fill="var(--accent-1)" opacity=".5"/>
    </svg>`;
    const emptyStack = `<svg class="dproj-art" width="64" height="64" viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="10" y="20" width="38" height="28" rx="9" transform="rotate(-7 29 34)" fill="var(--indigo)" fill-opacity=".16"/>
      <rect x="16" y="17" width="38" height="28" rx="9" transform="rotate(6 35 31)" fill="var(--accent-1)" fill-opacity=".16"/>
      <rect x="14" y="20" width="36" height="26" rx="9" fill="var(--w-bg2)"/>
      <path d="M24 30h16M24 36h10" stroke="var(--indigo)" stroke-width="2.6" stroke-linecap="round" opacity=".8"/>
      <circle cx="41" cy="36" r="2.5" fill="var(--accent-1)"/>
    </svg>`;
    let body;
    if (shown.length) {
      body = `<div class="dproj-grid${shown.length === 1 || size !== 'lg' ? ' single' : ''}">${shown.map(({ pr, prog }) => {
        const pending = pr.tasks.filter((tk) => !tk.done);
        const preview = (pending.length ? pending : pr.tasks.slice(-1)).slice(0, maxTasks);
        const extra = Math.max(0, pending.length - preview.length);
        return `<div class="dproj-item" style="--hc:${esc(pr.color)}">
          <div class="dproj-top">${hbadge(pr, size === 'sm' ? 28 : 32)}<button class="dproj-title grow" data-act="nav" data-v="projects"><b><bdi>${esc(pr.title)}</bdi></b><small class="muted">${esc(t('pr.doneCount', { a: num(prog.done), b: num(prog.total) }))}</small></button><span class="chip">${pct(prog.pct) + '%'}</span></div>
          <div class="proj-bar"><i style="--p:${prog.pct}"></i></div>
          <div class="dproj-tasks">${preview.map((tk) => `<div class="trow${tk.done ? ' done' : ''}" style="--hc:${esc(pr.color)}"><button class="tchk${tk.done ? ' on' : ''}" data-act="ptoggle" data-p="${esc(pr.id)}" data-t="${esc(tk.id)}" aria-pressed="${!!tk.done}" aria-label="${esc(tk.title)}">${tk.done ? icon('check', 15) : ''}</button><span class="trow-t"><bdi>${esc(tk.title)}</bdi></span><span class="xpchip${tk.done ? ' got' : ''}">+${num(pr.taskXP)}<small>XP</small></span></div>`).join('')}</div>
          ${extra > 0 ? `<button class="link sm" data-act="nav" data-v="projects">${esc(t('d.moreTasks', { n: num(extra) }))}</button>` : ''}
        </div>`;
      }).join('')}</div>`;
    } else if (allDone) {
      const totalTasksDone = done.reduce((s, d) => s + d.prog.done, 0);
      const latest = done[0];
      const latestXP = (latest.prog.done * (latest.pr.taskXP || 0)) + (latest.pr.completionBonus || 0);
      const latestPill = `<button type="button" class="dproj-last" data-act="nav" data-v="projects">
        <span class="dproj-last-ok" aria-hidden="true">${icon('check', 13)}</span>
        <span class="dproj-last-name"><bdi>${esc(latest.pr.title)}</bdi></span>
        <span class="dproj-last-meta" dir="ltr">${latestXP > 0 ? `+${num(latestXP)} XP` : esc(t('pr.tasksShort', { n: num(latest.prog.done) }))}</span>
      </button>`;
      body = `<div class="dproj-empty done">
        ${hexCrest}
        <b class="dproj-empty-t">${esc(t('pr.allDoneT'))}</b>
        <p class="dproj-empty-d">${esc(t('pr.allDoneMeta', { p: num(done.length), t: num(totalTasksDone) }))}</p>
        ${latestPill}
        <button class="btn primary sm dproj-cta" data-act="newproj">${icon('plus', 15)} ${esc(t('pr.new'))}</button>
      </div>`;
    } else {
      body = `<div class="dproj-empty">
        ${emptyStack}
        <b class="dproj-empty-t">${esc(t('pr.emptyT'))}</b>
        <p class="dproj-empty-d">${esc(t('pr.emptyD'))}</p>
        <button class="btn primary sm dproj-cta" data-act="newproj">${icon('plus', 15)} ${esc(t('pr.new'))}</button>
      </div>`;
    }
    const headerAct = all.length ? `<button class="link sm" data-act="nav" data-v="projects">${esc(t('d.allProjects'))} ${icon(S.lang === 'ar' ? 'left' : 'right', 16)}</button>` : '';
    return `<section class="panel dproj${allDone ? ' is-all-done' : ''}"><div class="panel-h"><h2>${esc(t('nav.projects'))}</h2>${headerAct}</div>${body}</section>`;
  }
  function dashWidget(id, size, span, inner, editing, pos, totalVisible) {
    const label = t('dw.' + id);
    const sizeBtns = ['sm', 'md', 'lg'].map((sz) => {
      const shortKey = sz === 'sm' ? 'dw.s' : sz === 'md' ? 'dw.m' : 'dw.l';
      const fullKey = sz === 'sm' ? 'dw.sizeSm' : sz === 'md' ? 'dw.sizeMd' : 'dw.sizeLg';
      return `<button type="button" class="w-sz${size === sz ? ' on' : ''}" data-act="dw-size" data-w="${id}" data-s="${sz}" aria-pressed="${size === sz}" aria-label="${esc(label + ': ' + t(fullKey))}">${esc(t(shortKey))}</button>`;
    }).join('');
    const prevIc = S.lang === 'ar' ? 'right' : 'left';
    const nextIc = S.lang === 'ar' ? 'left' : 'right';
    const ctl = editing ? `<div class="w-ctl">
      <span class="w-drag" data-wdrag="${id}" title="${esc(t('dw.drag'))}">${icon('grip', 14)}<span class="w-drag-lbl">${esc(label)}</span></span>
      <div class="w-ctl-acts">
        <button type="button" class="w-mv" data-act="dw-move" data-w="${id}" data-d="-1" ${pos === 0 ? 'disabled' : ''} aria-label="${esc(label + ': ' + t('dw.movePrev'))}">${icon(prevIc, 13)}</button>
        <button type="button" class="w-mv" data-act="dw-move" data-w="${id}" data-d="1" ${pos >= totalVisible - 1 ? 'disabled' : ''} aria-label="${esc(label + ': ' + t('dw.moveNext'))}">${icon(nextIc, 13)}</button>
        <div class="w-sizes" role="group" aria-label="${esc(label)}">${sizeBtns}</div>
      </div>
    </div>` : '';
    return `<div class="dash-w${editing ? ' editing' : ''}" data-wid="${id}" data-wsize="${size}" data-wspan="${span}">${ctl}${inner}</div>`;
  }
  function dashboard() {
    const habits = App.activeHabits(); const projects = App.projectsSorted(); const sum = App.summary(); const lv = LU.levelFromXP(sum.total);
    const today = App.today(); const name = S.profile.displayName ? ', ' + esc(S.profile.displayName) : '';
    const editing = !!S.dashEdit;
    const layout = App.dashLayout().filter((w) => w.id !== 'season');
    const activePreset = LU.activeDashPreset(layout);

    const tr = tier(lv.level);
    const cols = tr.colors || ['#34d399', '#a3e635', '#2dd4bf'];
    const motionOk = !(App.reduced && App.reduced());
    const buildHero = (sz, span) => {
      const mode = sz === 'sm' ? 'sm' : sz === 'md' ? 'md' : 'lg';
      const bSize = span <= 4 ? 78 : mode === 'sm' ? 72 : mode === 'md' ? 96 : 118;
      const cls = `hero hero-${mode}${motionOk ? ' anim' : ''}`;
      const meta = `<div class="hero-meta"><span class="hero-gain"><bdi dir="ltr">${sum.today >= 0 ? '+' : ''}${num(sum.today)} XP</bdi> ${esc(t('d.today'))}</span><span class="meta-sep" aria-hidden="true">·</span><span class="muted">${esc(t('lv.toNext', { n: num(lv.toNext), l: lv.level + 1 }))}</span><span class="meta-sep" aria-hidden="true">·</span><span class="muted">${esc(t('lv.lifetime', { n: num(lv.total) }))}</span></div>`;
      return `<section class="${cls}" data-htier="${esc(tr.badge)}" style="--hc1:${cols[0]};--hc2:${cols[1] || cols[0]};--hc3:${cols[2] || cols[0]}"><div class="hero-art" aria-hidden="true">${heroArt()}</div><div class="hero-badge">${badge(lv.level, lv.pct, bSize, true)}</div><div class="hero-info"><div class="hero-eyebrow"><span class="eyebrow">${esc(t('lv.level'))} <b class="num">${num(lv.level)}</b></span><span class="meta-sep" aria-hidden="true">·</span><span class="muted sm nowrap">${esc(t('rank.' + tr.title))}</span></div><div class="hero-head"><h1 class="hero-title">${esc(t('rank.' + tr.title))}</h1><div class="xp-line"><span class="big num">${num(lv.into)}</span><span class="of">/ ${num(lv.need)} XP</span></div></div><div class="xpbar" role="progressbar" aria-valuemin="0" aria-valuemax="${lv.need}" aria-valuenow="${lv.into}"><i style="--p:${lv.pct}"></i></div>${meta}</div></section>`;
    };
    const buildSeason = (sz, span) => {
      const mode = span >= 12 ? 'lg' : span >= 8 ? 'wide' : span >= 6 ? 'md' : 'sm';
      return `<section class="season-card season-${mode}" aria-label="${esc(t('dw.season'))}"><month-hero fill lang="${esc(S.lang)}"></month-hero></section>`;
    };

    const presetBtns = editing ? `<div class="dash-presets" role="group" aria-label="${esc(t('d.customize'))}">${[['balanced', 'dw.presetBalanced'], ['focus', 'dw.presetFocus'], ['compact', 'dw.presetCompact']].map(([k, lk]) => `<button type="button" class="dash-preset${activePreset === k ? ' on' : ''}" data-act="dw-preset" data-preset="${k}" aria-pressed="${activePreset === k}">${esc(t(lk))}</button>`).join('')}</div>` : '';
    const bar = editing
      ? `<div class="dash-editbar"><div class="dash-edit-left"><span class="dash-edit-hint">${icon('grid', 15)}<span>${esc(t('d.editHint'))}</span></span>${presetBtns}</div><div class="dash-edit-acts"><button type="button" class="btn ghost sm" data-act="dash-reset">${esc(t('d.editReset'))}</button><button type="button" class="btn primary sm" data-act="dash-done">${icon('check', 15)} ${esc(t('d.editDone'))}</button></div></div>`
      : `<div class="dash-bar"><button type="button" class="btn ghost sm dash-cust-btn" data-act="dash-edit">${icon('grid', 15)} ${esc(t('d.customize'))}</button></div>`;

    if (!habits.length) {
      const visible = layout.filter((w) => w.id === 'hero' || w.id === 'season' || (w.id === 'projects' && projects.length > 0));
      const spans = LU.computeDashSpans(visible);
      const widgetsHTML = visible.map((w, idx) => dashWidget(w.id, w.size, spans[idx], w.id === 'hero' ? buildHero(w.size, spans[idx]) : w.id === 'season' ? buildSeason(w.size, spans[idx]) : projectsDashCard(spans[idx] >= 12 ? 'lg' : spans[idx] >= 6 ? 'md' : 'sm'), editing, idx, visible.length)).join('');
      return `<div class="dash${editing ? ' editing' : ''}"><lu-raid id="lu-raid"></lu-raid>${bar}${widgetsHTML}${onboarding()}</div>`;
    }

    const sched = habits.filter((h) => !LU.isFrozenOn(h, today) && LU.isScheduled(h, today));
    const doneN = sched.filter((h) => LU.isDone(h, App.entry(h.id, today))).length;
    const weekly = habits.filter((h) => h.frequency === 'weekly');
    const rpList = window.TogetherStore ? window.TogetherStore.getRestPasses() : [];
    const streaks = habits.map((h) => ({ h, s: window.TOGETHER ? window.TOGETHER.streaksWithRestPasses(h, S.logs[h.id] || {}, rpList, today, App.wsd()) : LU.streaks(h, S.logs[h.id] || {}, today, App.wsd()) })).filter((x) => x.s.current > 0).sort((a, b) => b.s.current - a.s.current);
    const y = +today.slice(0, 4);

    const builders = {
      hero: (sz, span) => buildHero(sz, span),
      season: (sz, span) => buildSeason(sz, span),
      today: (sz, span) => {
        const limit = span <= 4 ? 4 : span <= 6 ? 5 : 10;
        return `<section class="panel today"><div class="panel-h"><h2>${esc(t('d.todayHabits'))}</h2><span class="panel-meta num">${num(doneN)} / ${num(sched.length)}</span></div>
          <div class="hlist">${sched.slice(0, limit).map((h) => habitRow(h, today)).join('') || `<p class="muted pad">${esc(t('d.restDay'))}</p>`}</div>
          <div class="panel-foot"><button class="link sm" data-act="nav" data-v="habits">${esc(t('d.allHabits'))} ${icon(S.lang === 'ar' ? 'left' : 'right', 15)}</button></div></section>`;
      },
      week: (sz, span) => {
        const wDays = LU.weekDays(today, App.wsd());
        const rSize = span <= 4 ? 34 : span >= 12 ? 48 : 42;
        let totDone = 0; let totSched = 0; let bestD = null; let bestScore = -1;
        const cells = wDays.map((d) => {
          const r = LU.overallDay(habits, S.logs, d);
          const fut = d > today;
          if (!fut) {
            totDone += r.done;
            totSched += r.sched;
            if (r.sched > 0) {
              const sc = r.done / r.sched;
              if (sc > bestScore || (sc === bestScore && r.done > 0)) { bestScore = sc; bestD = d; }
            }
          }
          const p = r.sched ? r.done / r.sched : 0;
          return `<button class="wk-d${d === today ? ' now' : ''}${fut ? ' fut' : ''}" data-act="overall" data-d="${d}" aria-label="${esc(shortDate(d))}">${ring(fut ? 0 : p, rSize, 4, 'var(--accent-1)', `<span class="num sm">${fut ? '' : r.sched ? num(r.done) : '·'}</span>`)}<span class="wk-l">${esc(dayShort(LU.dow(d)))}</span></button>`;
        }).join('');
        const wPct = totSched ? Math.round((totDone / totSched) * 100) : 0;
        const metaTxt = totSched ? `<span class="panel-meta num">${num(totDone)} / ${num(totSched)} · ${num(wPct)}%</span>` : '';
        const footMeta = totSched
          ? `<div class="wk-sum"><div class="wk-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${wPct}"><i style="--p:${totDone / totSched}"></i></div><div class="wk-meta"><span>${esc(t('dw.weekDone', { a: num(totDone), b: num(totSched) }))}</span>${bestD && bestScore > 0 ? `<span class="meta-sep" aria-hidden="true">·</span><span>${esc(t('dw.bestDay', { d: dayShort(LU.dow(bestD)) }))}</span>` : ''}</div></div>`
          : '';
        return `<section class="panel week"><div class="panel-h"><h2>${esc(t('d.thisWeek'))}</h2>${metaTxt}</div><div class="wk">${cells}</div>${footMeta}</section>`;
      },
      weekly: (sz, span) => {
        if (!weekly.length) return '';
        const limit = span <= 4 ? 3 : span <= 6 ? 5 : weekly.length;
        return `<section class="panel wtargets"><div class="panel-h"><h2>${esc(t('d.weeklyTargets'))}</h2><span class="panel-meta num">${num(weekly.length)}</span></div><div class="wt-list">${weekly.slice(0, limit).map((h) => {
          const w = weekProgress(h, today);
          return `<div class="wt" style="--hc:${esc(h.color)}"><div class="wt-top">${hbadge(h, span <= 4 ? 28 : 32)}<span class="wt-name">${esc(h.name)}</span><span class="num">${num(w.done)}/${num(w.target)}</span></div><div class="pips">${Array.from({ length: w.target }, (_, i) => `<i class="${i < w.done ? 'on' : ''}"></i>`).join('')}</div></div>`;
        }).join('')}</div></section>`;
      },
      streaks: (sz, span) => {
        const limit = span <= 4 ? 3 : span <= 6 ? 5 : 8;
        const shown = streaks.slice(0, limit);
        return `<section class="panel streaks"><div class="panel-h"><h2>${esc(t('d.streaks'))}</h2>${shown.length ? `<span class="panel-meta num">${num(streaks.length)}</span>` : ''}</div>${shown.length ? `<div class="streak-list">${shown.map((x) => `<div class="streak" style="--hc:${esc(x.h.color)}">${hbadge(x.h, span <= 4 ? 28 : 32)}<span class="grow">${esc(x.h.name)}</span><span class="flame">${icon('flame', 15)}<b class="num">${num(x.s.current)}</b> ${esc(unitWord(x.s.unit, x.s.current))}</span></div>`).join('')}</div>` : `<p class="muted pad">${esc(t('d.noStreaks'))}</p>`}</section>`;
      },
      projects: (sz, span) => projectsDashCard(span >= 12 ? 'lg' : span >= 6 ? 'md' : 'sm'),
      activity: (sz, span) => {
        const rw = span <= 4 ? 12 : span <= 6 ? 22 : span <= 8 ? 30 : 0;
        const subLbl = rw ? esc(t('hm.recentWeeks', { n: num(rw) })) : String(y);
        return `<section class="panel activity"><div class="panel-h"><h2>${esc(t('d.activity'))} <span class="meta-sep" aria-hidden="true">·</span> <span class="muted fw500">${subLbl}</span></h2><button class="link sm" data-act="nav" data-v="habits" data-after="year">${esc(t('d.yearView'))}</button></div>${heatmap({ year: y, color: App.accentHex(), cellFn: overallCellFn(), scope: '*', label: t('d.activity'), recentWeeks: rw })}</section>`;
      },
    };

    const present = layout.filter((w) => {
      if (w.id === 'weekly' && !weekly.length) return false;
      return !!builders[w.id];
    });
    const spans = LU.computeDashSpans(present);
    const activeWidgets = present.map((w, idx) => {
      const span = spans[idx];
      const html = builders[w.id](w.size, span);
      return html ? { id: w.id, size: w.size, span, html } : null;
    }).filter(Boolean);

    const widgetsHTML = activeWidgets.map((w, idx) => dashWidget(w.id, w.size, w.span, w.html, editing, idx, activeWidgets.length)).join('');
    return `<div class="dash${editing ? ' editing' : ''}">${editing ? '' : '<lu-raid id="lu-raid"></lu-raid>'}${bar}${widgetsHTML}</div>`;
  }
  function onboarding() {
    const ex = ['Gym 4 times a week', 'Read 20 pages every day', 'أذاكر FMVA ساعتين يوميًا'];
    return `<section class="panel start"><div class="panel-h"><h2>${esc(t('ob.title'))}</h2></div><p class="lead">${esc(t('ob.lead'))}</p>
      <ol class="steps"><li><span class="stp">${icon('check', 16)}</span><div><b>${esc(t('ob.s1'))}</b><small>${esc(t('ob.s1d'))}</small></div></li><li><span class="stp">${icon('bolt', 16)}</span><div><b>${esc(t('ob.s2'))}</b><small>${esc(t('ob.s2d'))}</small></div></li><li><span class="stp">${icon('hex', 16)}</span><div><b>${esc(t('ob.s3'))}</b><small>${esc(t('ob.s3d'))}</small></div></li></ol>
      <div class="qa-ex"><span class="muted sm">${esc(t('ob.try'))}</span>${ex.map((e) => `<button class="pill" data-act="qa" data-text="${esc(e)}" dir="auto">${esc(e)}</button>`).join('')}</div>
      <div class="start-foot"><button class="btn" data-act="qa">${icon('spark', 16)} ${esc(t('qa.open'))}</button></div></section>`;
  }

  /* ---------------------------------------------------------------- habits */
  function seg(items, cur, act) { return `<div class="seg" role="tablist">${items.map(([k, l]) => `<button role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" data-act="${act}" data-v="${k}">${esc(l)}</button>`).join('')}</div>`; }
  function navBar(label, act, canNext, todayAct) {
    return `<div class="navbar"><button class="icon-btn" data-act="${act}" data-n="-1" aria-label="${esc(t('a.prev'))}">${icon(S.lang === 'ar' ? 'right' : 'left', 18)}</button><span class="navlabel">${esc(label)}</span><button class="icon-btn" data-act="${act}" data-n="1" ${canNext ? '' : 'disabled'} aria-label="${esc(t('a.next'))}">${icon(S.lang === 'ar' ? 'left' : 'right', 18)}</button>${todayAct ? `<button class="link sm" data-act="vtoday">${esc(t('d.today'))}</button>` : ''}</div>`;
  }
  function cellState(h, d, today) {
    const e = App.entry(h.id, d), days = S.logs[h.id] || {}; const start = LU.trackedFrom(h, days);
    if (d > today) return 'f';
    if (LU.isDone(h, e)) return 'done';
    if (LU.dayValue(e) > 0) return 'part';
    if (!start || d < start || (h.archivedDate && d > h.archivedDate)) return 'u';
    if (LU.isFrozenOn(h, d)) return 'frz';
    if (!LU.isScheduled(h, d)) return 'rest';
    return 'open';
  }
  function matrixCell(h, d, today) {
    const st = cellState(h, d, today);
    const inner = st === 'done' ? icon('check', 15) : st === 'part' ? '<i class="dot"></i>' : st === 'frz' ? icon('snowflake', 13) : '';
    return `<button class="mc ${st}${d === today ? ' now' : ''}" style="--hc:${esc(h.color)}" ${st === 'f' ? 'disabled' : ''} data-act="${st === 'done' || h.tracking === 'completion' ? 'toggle' : 'day'}" data-h="${esc(h.id)}" data-d="${d}" aria-label="${esc(h.name + ' ' + shortDate(d))}${st === 'frz' ? ' (' + esc(t('hm.frozen')) + ')' : ''}">${inner}</button>`;
  }
  function habitsView() {
    const today = App.today(); const habits = App.activeHabits();
    if (S.detailId) return detail();
    const reordering = !!S.habitEdit && S.hv === 'today';
    const sortCtl = habits.length > 1 && S.hv === 'today'
      ? `<div class="h-toolbar"><button type="button" class="btn ${reordering ? 'primary' : 'ghost'} sm h-reorder-btn" data-act="h-edit" aria-pressed="${reordering}">${icon(reordering ? 'check' : 'sliders', 15)} ${esc(t(reordering ? 'h.reorderDone' : 'h.reorder'))}</button></div>`
      : '';
    const head = `<header class="vh"><div><h1>${esc(t('nav.habits'))}</h1><p class="muted">${esc(t('h.sub'))}</p></div><button class="btn primary" data-act="new">${icon('plus', 18)} ${esc(t('h.new'))}</button></header>
      <div class="h-top-controls">${seg([['today', t('hv.today')], ['week', t('hv.week')], ['month', t('hv.month')], ['year', t('hv.year')]], S.hv, 'hv')}${sortCtl}</div>`;
    if (!habits.length && !App.archivedHabits().length) return head + `<div class="empty"><div class="empty-art">${icon('habits', 34)}</div><h3>${esc(t('h.emptyT'))}</h3><p class="muted">${esc(t('h.emptyD'))}</p><button class="btn primary" data-act="qa">${icon('spark', 18)} ${esc(t('qa.open'))}</button></div>`;
    let body = '';
    if (S.hv === 'today') {
      const d = S.viewDate || today;
      const frozenList = habits.filter((h) => LU.isFrozenOn(h, d));
      const unfrozen = habits.filter((h) => !LU.isFrozenOn(h, d));
      const sched = unfrozen.filter((h) => LU.isScheduled(h, d));
      const rest = unfrozen.filter((h) => !LU.isScheduled(h, d));
      const hintBar = reordering ? `<div class="h-editbar">${icon('grip', 16)}<span>${esc(t('h.reorderHint'))}</span></div>` : '';
      const frozenRow = (h) => {
        const subTxt = h.frozen && h.frozenFrom ? t('h.frozenSince', { d: shortDate(h.frozenFrom) }) : t('a.frozen');
        const unfrzBtn = h.frozen ? `<button type="button" class="btn ghost sm frost-btn" data-act="unfreeze" data-h="${esc(h.id)}">${icon('snowflake', 14)} ${esc(t('a.unfreeze'))}</button>` : '';
        return `<div class="hrow frozen" data-h="${esc(h.id)}" style="--hc:${esc(h.color)}"><span class="hb frost-hb" style="width:40px;height:40px">${icon('snowflake', 18)}</span><button class="hrow-body" data-act="nav" data-v="habit-${esc(h.id)}"><span class="hrow-name">${esc(h.name)}</span><span class="hrow-sub">${esc(subTxt)}</span></button>${unfrzBtn}</div>`;
      };
      body = navBar(d === today ? t('d.today') + ' · ' + longDate(d) : longDate(d), 'vday', d < today, d !== today)
        + hintBar
        + `<div class="hlist cards">${sched.map((h, i) => habitRow(h, d, { reorder: reordering, pos: i, total: sched.length })).join('')}</div>`
        + (frozenList.length ? `<h4 class="sub frost-h">${icon('snowflake', 14)} <span>${esc(t('h.frozen'))}</span></h4><div class="hlist cards">${frozenList.map(frozenRow).join('')}</div>` : '')
        + (rest.length ? `<h4 class="sub">${esc(t('h.rest'))}</h4><div class="hlist cards dim">${rest.map((h, i) => habitRow(h, d, { reorder: reordering, pos: i, total: rest.length })).join('')}</div>` : '');
    } else if (S.hv === 'week') {
      const ws = S.weekAnchor || LU.weekStartOf(today, App.wsd()); const days = LU.weekDays(ws, App.wsd());
      body = navBar(shortDate(days[0]) + ' – ' + shortDate(days[6]), 'week', days[6] < today, ws !== LU.weekStartOf(today, App.wsd())) + `<div class="matrix wkm"><div class="mrow mh"><span></span>${days.map((d) => `<span class="mday${d === today ? ' now' : ''}">${esc(dayNarrow(LU.dow(d)))}<b>${+d.slice(8)}</b></span>`).join('')}<span class="mres"></span></div>${habits.map((h) => { const wTarget = h.frequency === 'monthly' ? LU.weekScheduledCount(h, ws) : LU.weeklyTargetOf(h); const wDone = LU.weekDoneCount(h, S.logs[h.id] || {}, ws); const wRes = wTarget > 0 ? `${num(wDone)}/${num(wTarget)}` : '–'; return `<div class="mrow"><button class="mname" data-act="nav" data-v="habit-${esc(h.id)}">${hbadge(h, 28)}<span>${esc(h.name)}</span></button>${days.map((d) => matrixCell(h, d, today)).join('')}<span class="mres num">${wRes}</span></div>`; }).join('')}</div>`;
    } else if (S.hv === 'month') {
      const cur = S.month || today.slice(0, 7); const y = +cur.slice(0, 4), m = +cur.slice(5, 7); const n = LU.daysInMonth(y, m);
      const days = Array.from({ length: n }, (_, i) => LU.ymd(y, m, i + 1));
      body = navBar(App.fmtDate(LU.ymd(y, m, 1), { month: 'long', year: 'numeric' }), 'month', cur < today.slice(0, 7), cur !== today.slice(0, 7)) + `<div class="mscroll"><div class="matrix monm" style="--n:${n}"><div class="mrow mh"><span></span>${days.map((d) => `<span class="mday${d === today ? ' now' : ''}"><b>${+d.slice(8)}</b></span>`).join('')}</div>${habits.map((h) => `<div class="mrow"><button class="mname" data-act="nav" data-v="habit-${esc(h.id)}">${hbadge(h, 24)}<span>${esc(h.name)}</span></button>${days.map((d) => matrixCell(h, d, today)).join('')}</div>`).join('')}</div></div>`;
    } else {
      const y = S.year || +today.slice(0, 4); const all = S.habits;
      body = navBar(String(y), 'year', y < +today.slice(0, 4), false) + `<section class="panel"><div class="panel-h"><h2>${esc(t('y.overall'))}</h2></div>${heatmap({ year: y, color: App.accentHex(), cellFn: overallCellFn(), scope: '*', label: t('y.overall') })}</section>` +
        habits.map((h) => { const st = LU.yearStats(h, S.logs[h.id] || {}, y, App.ctx()); const hasFrz = !!h.frozen || (Array.isArray(h.frozenRanges) && h.frozenRanges.length > 0); return `<section class="panel hcard" style="--hc:${esc(h.color)}"><div class="panel-h"><button class="mname lg" data-act="nav" data-v="habit-${esc(h.id)}">${hbadge(h, 36)}<span><b>${esc(h.name)}</b><small>${esc(freqText(h))}</small></span></button>${st.tracked ? `<span class="mini"><b class="num">${num(st.sessions)}</b> ${esc(t('s.sessions'))} · <b class="num">${num(st.activeDays)}</b> ${esc(t('s.activeDays'))}</span>` : `<span class="muted sm">${esc(t('s.noTrackingYear', { y }))}</span>`}</div>${heatmap({ year: y, color: h.color, cellFn: habitCellFn(h), scope: h.id, label: h.name, hasFrozen: hasFrz })}</section>`; }).join('');
    }
    const arch = App.archivedHabits();
    const archived = arch.length ? `<div class="archived"><button class="link" data-act="archived">${icon(S.showArchived ? 'down' : (S.lang === 'ar' ? 'left' : 'right'), 16)} ${esc(t('h.archived', { n: arch.length }))}</button>${S.showArchived ? arch.map((h) => `<div class="hrow arch" style="--hc:${esc(h.color)}">${hbadge(h, 36)}<button class="hrow-body" data-act="nav" data-v="habit-${esc(h.id)}"><span class="hrow-name">${esc(h.name)}</span><span class="hrow-sub">${esc(t('h.archivedOn', { d: h.archivedDate ? shortDate(h.archivedDate) : '' }))}</span></button><button class="btn ghost sm" data-act="restore" data-h="${esc(h.id)}">${esc(t('a.restore'))}</button><button class="icon-btn del-habit-btn" data-act="delete-habit" data-h="${esc(h.id)}" aria-label="${esc(t('a.delete'))}" title="${esc(t('a.delete'))}">${icon('trash', 15)}</button></div>`).join('') : ''}</div>` : '';
    return head + body + archived;
  }

  /* ---------------------------------------------------------- habit detail */
  function bars(a, b, color, colorB, labelFn) {
    const W = 640, H = 170, L = 8, B = 22, T = 10; const max = Math.max(1, ...a.map((x) => x.v), ...(b || []).map((x) => x.v));
    const bw = (W - L * 2) / 12; const two = !!b;
    let out = `<svg class="bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('s.monthly'))}"><line x1="${L}" x2="${W - L}" y1="${H - B}" y2="${H - B}" class="axis"/>`;
    for (let i = 0; i < 12; i++) {
      const x0 = L + i * bw; const mk = (v, k, c, tip, idx) => { const h = ((H - B - T) * v) / max; const w = two ? bw * 0.32 : bw * 0.52; const x = two ? x0 + bw * 0.14 + k * (w + 3) : x0 + (bw - w) / 2; return `<rect class="bar" x="${x}" y="${H - B - h}" width="${w}" height="${Math.max(h, v > 0 ? 2 : 0)}" rx="3" fill="${c}" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}" style="animation-delay:${i * 18}ms"/>`; };
      out += mk(a[i].v, 0, color, labelFn(i, a[i], 0));
      if (two) out += mk(b[i].v, 1, colorB, labelFn(i, b[i], 1));
      out += `<text x="${x0 + bw / 2}" y="${H - 6}" text-anchor="middle" class="hm-lbl">${esc(monthShort(2024, i + 1))}</text>`;
    }
    return out + '</svg>';
  }
  const delta = (d, pctv, unit) => { if (d === 0 && !pctv) return `<span class="dl flat">0</span>`; const up = d > 0; return `<span class="dl ${up ? 'up' : 'down'}">${up ? '▲' : '▼'} ${num(Math.abs(Math.round(d * 10) / 10))}${unit || ''}${pctv != null ? ` <small>(${up ? '+' : '−'}${pct(Math.abs(pctv))}%)</small>` : ''}</span>`; };
  function detail() {
    const h = App.habit(S.detailId); const today = App.today();
    if (!h) return `<div class="empty"><h3>${esc(t('h.notFound'))}</h3><button class="btn" data-act="nav" data-v="habits">${esc(t('a.back'))}</button></div>`;
    const days = S.logs[h.id] || {}; const ctx = App.ctx();
    const years = []; const start = LU.trackedFrom(h, days); const cy = +today.slice(0, 4);
    for (let y = start ? +start.slice(0, 4) : cy; y <= cy; y++) years.push(y);
    const y = Math.min(cy, Math.max(S.year || cy, years[0] || cy));
    const st = LU.yearStats(h, days, y, ctx); const all = LU.habitStats(h, days, ctx);
    const cmpY = S.compareYear && S.compareYear !== y ? S.compareYear : y - 1;
    const cmp = LU.compareYears(h, days, y, cmpY, ctx);
    const monthName = (m) => (m ? App.fmtDate(LU.ymd(y, m, 1), { month: 'long' }) : '—');
    const stat = (label, val, sub) => `<div class="stat"><span class="stat-l">${esc(label)}</span><b class="stat-v num">${val}</b>${sub ? `<span class="stat-s">${esc(sub)}</span>` : ''}</div>`;
    const missing = !st.tracked;
    const unitLbl = unitWord(st.streakUnit, 2);
    const stats = missing ? `<p class="note">${icon('info', 16)} ${esc(t('s.noTrackingYear', { y }))}${start ? ' ' + esc(t('s.startedOn', { d: shortDate(start) + ', ' + start.slice(0, 4) })) : ''}</p>` : `<div class="stats">${[
      stat(t('s.sessions'), num(st.sessions), h.tracking !== 'completion' ? num(Math.round(st.totalAmount * 10) / 10) + ' ' + unitText(h) : ''),
      stat(t('s.activeDays'), num(st.activeDays), t('s.of', { n: num(st.trackedDays) })),
      stat(t('s.consistency'), st.consistency == null ? '—' : pct(st.consistency) + '%', t('s.trackedOnly')),
      stat(t('s.longest'), num(st.longest) + ' <small>' + esc(unitLbl) + '</small>', t('s.allTime', { n: num(all.longestAllTime) })),
      stat(t('s.current'), num(all.current) + ' <small>' + esc(unitLbl) + '</small>', ''),
      stat(t('s.weeksHit'), num(st.weeksHit) + '/' + num(st.weeksTracked), t('s.weeklyConsistency')),
      stat(t('s.bestMonth'), esc(monthName(st.bestMonth)), st.bestMonth ? t('s.sessionsN', { n: num(st.monthly[st.bestMonth - 1].sessions) }) : t('s.needMore')),
      stat(t('s.worstMonth'), esc(monthName(st.worstMonth)), st.worstMonth ? pct(st.monthly[st.worstMonth - 1].consistency || 0) + '%' : t('s.needMore')),
    ].join('')}</div>`;
    const mdata = (s) => (s.tracked ? s.monthly.map((m) => ({ v: m.sessions, tracked: m.trackedDays })) : null);
    const barsA = st.tracked ? bars(st.monthly.map((m) => ({ v: m.sessions })), null, h.color, null, (i, d) => `${monthShort(y, i + 1)} ${y}: ${num(d.v)} ${t('s.sessions')}`) : '';
    const yearOpts = years.filter((x) => x !== y);
    let cmpHTML = '';
    if (!years.length || (years.length === 1 && years[0] === y && !yearOpts.length)) cmpHTML = `<p class="note">${icon('info', 16)} ${esc(t('c.onlyOne'))}</p>`;
    else {
      const sel = `<select class="sel" data-cmp="1" aria-label="${esc(t('c.with'))}">${[...new Set([cmpY, ...yearOpts])].map((x) => `<option value="${x}" ${x === cmpY ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
      if (!cmp.comparable) cmpHTML = `<div class="cmp-h"><span>${y} ${esc(t('c.vs'))}</span>${sel}</div><p class="note">${icon('info', 16)} ${esc(t('c.missing', { y: !cmp.a.tracked ? y : cmpY }))}</p>`;
      else cmpHTML = `<div class="cmp-h"><span>${y} ${esc(t('c.vs'))}</span>${sel}</div>
        ${bars(cmp.a.monthly.map((m) => ({ v: m.sessions })), cmp.b.monthly.map((m) => ({ v: m.sessions })), h.color, 'color-mix(in srgb,' + h.color + ' 38%, transparent)', (i, d, k) => `${monthShort(y, i + 1)} ${k ? cmpY : y}: ${num(d.v)} ${t('s.sessions')}`)}
        <div class="legend2"><i style="background:${esc(h.color)}"></i>${y}<i class="b" style="background:${esc(h.color)}"></i>${cmpY}</div>
        <table class="cmpt"><thead><tr><th></th><th>${y}</th><th>${cmpY}</th><th>${esc(t('c.change'))}</th></tr></thead><tbody>
          <tr><td>${esc(t('s.sessions'))}</td><td class="num">${num(cmp.a.sessions)}</td><td class="num">${num(cmp.b.sessions)}</td><td>${delta(cmp.delta.sessions, cmp.delta.sessionsPct)}</td></tr>
          <tr><td>${esc(t('s.activeDays'))}</td><td class="num">${num(cmp.a.activeDays)}</td><td class="num">${num(cmp.b.activeDays)}</td><td>${delta(cmp.delta.activeDays, cmp.delta.activeDaysPct)}</td></tr>
          <tr><td>${esc(t('s.consistency'))}</td><td class="num">${cmp.a.consistency == null ? '—' : pct(cmp.a.consistency) + '%'}</td><td class="num">${cmp.b.consistency == null ? '—' : pct(cmp.b.consistency) + '%'}</td><td>${cmp.delta.consistency == null ? '—' : delta(cmp.delta.consistency * 100, null, '%')}</td></tr>
          <tr><td>${esc(t('s.longest'))}</td><td class="num">${num(cmp.a.longest)}</td><td class="num">${num(cmp.b.longest)}</td><td>${delta(cmp.a.longest - cmp.b.longest, null)}</td></tr></tbody></table>
        ${cmp.a.to !== y + '-12-31' || cmp.b.to !== cmpY + '-12-31' ? `<p class="note sm">${esc(t('c.partial'))}</p>` : ''}`;
    }
    const recent = Object.keys(days).filter((d) => LU.dayValue(days[d]) > 0).sort().reverse().slice(0, 8);
    const earned = App.ledgerList().filter((e) => e.habitId === h.id).reduce((a, e) => a + e.amount, 0);
    const hasFrz = !!h.frozen || (Array.isArray(h.frozenRanges) && h.frozenRanges.length > 0);
    const frzBtn = h.archived ? '' : h.frozen
      ? `<button class="btn ghost frost-btn" data-act="unfreeze" data-h="${esc(h.id)}">${icon('snowflake', 16)} ${esc(t('a.unfreeze'))}</button>`
      : `<button class="btn ghost" data-act="freeze" data-h="${esc(h.id)}">${icon('snowflake', 16)} ${esc(t('a.freeze'))}</button>`;
    const frzNote = h.frozen ? `<p class="frost-note">${icon('snowflake', 15)} <span>${esc(t('h.frozenNote', { d: h.frozenFrom ? shortDate(h.frozenFrom) : shortDate(today) }))}</span></p>` : '';
    return `<div class="detail" style="--hc:${esc(h.color)}"><button class="link back" data-act="nav" data-v="habits">${icon(S.lang === 'ar' ? 'right' : 'left', 16)} ${esc(t('nav.habits'))}</button>
      <header class="dh">${hbadge(h, 56)}<div class="grow"><h1>${esc(h.name)}${h.frozen ? ` <span class="chip frost">${icon('snowflake', 12)} ${esc(t('a.frozen'))}</span>` : ''}${h.archived ? ` <span class="chip">${esc(t('a.archived'))}</span>` : ''}</h1><p class="muted">${esc(freqText(h))}${goalText(h) ? ' · ' + esc(goalText(h)) : ''} · +${num(h.xp)} XP${h.weeklyBonus ? ' · ' + esc(t('f.bonus', { n: num(h.weeklyBonus) })) : ''}</p></div>
        <div class="dh-act"><button class="btn ghost" data-act="edit" data-h="${esc(h.id)}">${icon('edit', 16)} ${esc(t('a.edit'))}</button>${frzBtn}${h.archived ? `<button class="btn ghost" data-act="restore" data-h="${esc(h.id)}">${esc(t('a.restore'))}</button>` : `<button class="btn ghost" data-act="archive" data-h="${esc(h.id)}">${icon('archive', 16)} ${esc(t('a.archive'))}</button>`}<button class="icon-btn del-habit-btn" data-act="delete-habit" data-h="${esc(h.id)}" aria-label="${esc(t('a.delete'))}" title="${esc(t('a.delete'))}">${icon('trash', 16)}</button></div></header>
      ${frzNote}
      <div class="kpis"><div><span>${esc(t('d.lifetimeXP'))}</span><b class="num">${num(earned)}</b></div><div><span>${esc(t('s.allSessions'))}</span><b class="num">${num(all.sessions)}</b></div><div><span>${esc(t('s.since'))}</span><b>${start ? esc(shortDate(start)) : '—'}</b></div></div>
      ${navBar(String(y), 'year', y < cy, false).replace('data-act="year" data-n="-1"', 'data-act="year" data-n="-1"' + (y <= (years[0] || cy) ? ' disabled' : ''))}
      <section class="panel">${heatmap({ year: y, color: h.color, cellFn: habitCellFn(h), scope: h.id, label: h.name, hasFrozen: hasFrz })}</section>
      <section class="panel"><div class="panel-h"><h2>${y}</h2></div>${stats}</section>
      ${st.tracked ? `<section class="panel"><div class="panel-h"><h2>${esc(t('s.monthly'))}</h2></div>${barsA}</section>` : ''}
      <section class="panel"><div class="panel-h"><h2>${esc(t('c.title'))}</h2></div>${cmpHTML}</section>
      ${recent.length ? `<section class="panel"><div class="panel-h"><h2>${esc(t('s.recent'))}</h2></div><div class="recent">${recent.map((d) => `<button class="rrow" data-act="day" data-h="${esc(h.id)}" data-d="${d}"><span>${esc(shortDate(d) + ', ' + d.slice(0, 4))}</span><b class="num">${esc(valueText(h, days[d].v))}</b></button>`).join('')}</div></section>` : ''}</div>`;
  }

  /* -------------------------------------------- projects / analytics / ach */
  function projectsView() {
    const list = App.projectsSorted();
    const head = `<header class="vh"><div><h1>${esc(t('nav.projects'))}</h1><p class="muted">${esc(t('pr.sub'))}</p></div><button class="btn primary" data-act="newproj">${icon('plus', 18)} ${esc(t('pr.new'))}</button></header>`;
    if (!list.length) {
      return head + `<div class="empty"><div class="empty-art">${icon('projects', 34)}</div><h3>${esc(t('pr.emptyT'))}</h3><p class="muted">${esc(t('pr.emptyD'))}</p><button class="btn primary" data-act="newproj">${icon('plus', 18)} ${esc(t('pr.new'))}</button></div>`;
    }
    const cards = list.map((pr) => {
      const prog = LU.projectProgress(pr);
      const tasksHTML = pr.tasks.map((tk) => `<div class="trow${tk.done ? ' done' : ''}" style="--hc:${esc(pr.color)}">
        <button class="tchk${tk.done ? ' on' : ''}" data-act="ptoggle" data-p="${esc(pr.id)}" data-t="${esc(tk.id)}" aria-pressed="${!!tk.done}" aria-label="${esc(tk.title)}">${tk.done ? icon('check', 15) : ''}</button>
        <span class="trow-t"><bdi>${esc(tk.title)}</bdi></span>
        <span class="xpchip${tk.done ? ' got' : ''}">+${num(pr.taskXP)}<small>XP</small></span>
        ${pr.tasks.length > 1 ? `<button class="trow-rm" data-act="premtask" data-p="${esc(pr.id)}" data-t="${esc(tk.id)}" aria-label="${esc(t('pr.delete'))}">${icon('x', 14)}</button>` : ''}
      </div>`).join('');
      return `<section class="panel proj-card" style="--hc:${esc(pr.color)}" data-p="${esc(pr.id)}">
        <div class="proj-head">${hbadge(pr, 42)}<div class="grow"><h3><bdi>${esc(pr.title)}</bdi></h3>
          <div class="proj-meta"><span>${esc(t('pr.doneCount', { a: num(prog.done), b: num(prog.total) }))}</span><span>·</span><span>+${num(pr.taskXP)} XP / ${esc(t('pr.perTask'))}</span><span>·</span><span class="chip ${prog.completed ? 'gain' : ''}">${prog.completed ? esc(t('pr.completed')) : '+' + num(pr.completionBonus) + ' XP ' + esc(t('pr.bonusShort'))}</span></div></div>
          <div class="proj-acts"><button class="btn ghost sm" data-act="editproj" data-p="${esc(pr.id)}">${icon('edit', 15)} ${esc(t('a.edit'))}</button><button class="icon-btn" data-act="delproj" data-p="${esc(pr.id)}" aria-label="${esc(t('pr.delete'))}">${icon('x', 16)}</button></div></div>
        <div class="proj-bar"><i style="--p:${prog.pct}"></i></div>
        <div class="proj-tasks">${tasksHTML}</div>
        <form class="tadd" data-addtask="${esc(pr.id)}"><input class="inp" maxlength="80" dir="auto" placeholder="${esc(t('pr.taskPh'))}" aria-label="${esc(t('pr.taskPh'))}"><button class="btn ghost sm" type="submit">${icon('plus', 15)} ${esc(t('pr.addTask'))}</button></form>
      </section>`;
    }).join('');
    return head + `<div class="proj-list">${cards}</div>`;
  }

  function linksView() {
    const list = App.linksSorted();
    const doneCount = list.filter((lk) => lk.done).length;
    const head = `<header class="vh"><div><h1>${esc(t('nav.links'))}</h1><p class="muted">${esc(t('lk.sub'))}</p></div>${list.length ? `<span class="chip ${doneCount === list.length ? 'gain' : ''}">${esc(t('lk.count', { a: num(doneCount), b: num(list.length) }))}</span>` : ''}</header>`;
    const addBox = `<section class="panel lk-add-panel"><form id="lk-add-form" class="lk-form" novalidate><div class="lk-inputs"><input id="lk-url" class="inp lk-url-in" type="url" dir="ltr" inputmode="url" maxlength="1000" placeholder="${esc(t('lk.urlPh'))}" aria-label="${esc(t('lk.url'))}"><input id="lk-title" class="inp lk-title-in" dir="auto" maxlength="120" placeholder="${esc(t('lk.titlePh'))}" aria-label="${esc(t('lk.title'))}"><button class="btn primary" type="submit">${icon('plus', 16)} ${esc(t('lk.save'))}</button></div><p class="form-err" id="lk-add-err" role="alert"></p></form></section>`;
    if (!list.length) {
      return head + addBox + `<section class="panel lk-list-panel"><div class="empty"><div class="empty-art">${icon('link', 34)}</div><h3>${esc(t('lk.emptyT'))}</h3><p class="muted">${esc(t('lk.emptyD'))}</p></div></section>`;
    }
    const rows = list.map((lk) => {
      const safeUrl = LU.normalizeLinkUrl(lk.url);
      const label = lk.title || lk.url;
      return `<div class="lk-row${lk.done ? ' done' : ''}" data-id="${esc(lk.id)}" style="--hc:var(--accent-1)">
        <button type="button" class="tchk${lk.done ? ' on' : ''}" role="checkbox" aria-checked="${!!lk.done}" data-act="link-toggle" data-id="${esc(lk.id)}" aria-label="${esc(label + ': ' + t(lk.done ? 'lk.undone' : 'lk.done'))}">${lk.done ? icon('check', 15) : ''}</button>
        <a class="lk-main" href="${esc(safeUrl || '#')}" ${safeUrl ? 'target="_blank" rel="noopener noreferrer"' : ''}>
          ${lk.title ? `<b class="lk-t"><bdi>${esc(lk.title)}</bdi></b><span class="lk-url" dir="ltr">${esc(lk.url)}</span>` : `<b class="lk-t lk-url-only" dir="ltr">${esc(lk.url)}</b>`}
        </a>
        <div class="lk-acts">
          ${safeUrl ? `<a class="icon-btn lk-act" href="${esc(safeUrl)}" target="_blank" rel="noopener noreferrer" aria-label="${esc(t('lk.open'))}" title="${esc(t('lk.open'))}">${icon('external', 16)}</a>` : ''}
          <button type="button" class="icon-btn lk-act" data-act="link-edit" data-id="${esc(lk.id)}" aria-label="${esc(t('lk.edit'))}" title="${esc(t('lk.edit'))}">${icon('edit', 16)}</button>
          <button type="button" class="icon-btn lk-act del" data-act="link-del" data-id="${esc(lk.id)}" aria-label="${esc(t('lk.delete'))}" title="${esc(t('lk.delete'))}">${icon('trash', 16)}</button>
        </div>
      </div>`;
    }).join('');
    return head + addBox + `<section class="panel lk-list-panel"><div class="lk-list">${rows}</div></section>`;
  }

  function xpBars(timeline, range) {
    const W = 640, H = 176, L = 8, B = 24, T = 10;
    const max = Math.max(10, ...timeline.map((x) => x.xp));
    const bw = (W - L * 2) / Math.max(1, timeline.length);
    let out = `<svg class="bars" data-bars="${esc(range)}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('an.timeline'))}"><line x1="${L}" x2="${W - L}" y1="${H - B}" y2="${H - B}" class="axis"/>`;
    timeline.forEach((b, i) => {
      const val = Math.max(0, b.xp || 0);
      const w = Math.max(4, bw * 0.58);
      const x = L + i * bw + (bw - w) / 2;
      let lbl = '';
      if (b.kind === 'day') lbl = dayShort(LU.dow(b.date));
      else if (b.kind === 'dom') lbl = (b.day === 1 || b.day % 5 === 0) ? String(b.day) : '';
      else lbl = monthShort(b.year, b.month);
      const tip = (b.kind === 'month' ? monthShort(b.year, b.month) : shortDate(b.date)) + ': ' + num(b.xp) + ' XP';
      if (val > 0) {
        const h = Math.max(4, ((H - B - T) * val) / max);
        out += `<rect class="bar" x="${x}" y="${H - B - h}" width="${w}" height="${h}" rx="3" fill="var(--accent-1)" data-tip="${esc(tip)}" tabindex="0" aria-label="${esc(tip)}"/>`;
      }
      if (lbl) out += `<text x="${L + i * bw + bw / 2}" y="${H - 6}" text-anchor="middle" class="hm-lbl">${esc(lbl)}</text>`;
    });
    return out + '</svg>';
  }

  function analyticsView() {
    const ctx = App.ctx();
    const range = S.anRange || 'month';
    const data = LU.analyticsData(S.habits, S.logs, S.projects, App.ledgerList(), range, ctx);
    const { cur, prev } = data;
    const head = `<header class="vh"><div><h1>${esc(t('nav.analytics'))}</h1><p class="muted">${esc(t('an.sub'))}</p></div></header>
      ${seg([['week', t('an.week')], ['month', t('an.month')], ['year', t('an.year')], ['all', t('an.all')]], range, 'anrange')}`;
    const kpis = `<div class="an-kpis">
      <div class="an-kpi"><span>${esc(t('an.xpEarned'))}</span><b class="num">${num(cur.xp)}</b>${prev ? delta(cur.xp - prev.xp, prev.xp > 0 ? (cur.xp - prev.xp) / prev.xp : null) : `<small class="muted">${esc(t('an.bestStreak'))}: ${num(data.bestStreak)}</small>`}</div>
      <div class="an-kpi"><span>${esc(t('an.sessions'))}</span><b class="num">${num(cur.sessions)}</b>${prev ? delta(cur.sessions - prev.sessions, prev.sessions > 0 ? (cur.sessions - prev.sessions) / prev.sessions : null) : `<small class="muted">${esc(t('an.projectsDone'))}: ${num(data.projectsDone)}</small>`}</div>
      <div class="an-kpi"><span>${esc(t('an.activeDays'))}</span><b class="num">${num(cur.activeDays)}</b>${prev ? delta(cur.activeDays - prev.activeDays, prev.activeDays > 0 ? (cur.activeDays - prev.activeDays) / prev.activeDays : null) : ''}</div>
      <div class="an-kpi"><span>${esc(t('an.consistency'))}</span><b class="num">${cur.consistency == null ? '—' : pct(cur.consistency) + '%'}</b>${prev && cur.consistency != null && prev.consistency != null ? delta((cur.consistency - prev.consistency) * 100, null, '%') : ''}</div>
    </div>`;
    const catsHTML = data.categories.map((c) => `<div class="cat-row" style="--hc:${c.color}">
      <div class="cat-top"><i class="cat-dot"></i><span class="grow">${esc(t('cat.' + c.category))}</span><span class="num">${num(c.xp)} XP</span><span class="muted sm">(${pct(c.pct)}%)</span></div>
      <div class="cat-track"><i style="--p:${c.pct}"></i></div>
    </div>`).join('');
    const hRows = data.habitRows.length
      ? `<table class="cmpt"><thead><tr><th>${esc(t('nav.habits'))}</th><th>${esc(t('an.sessions'))}</th><th>${esc(t('an.consistency'))}</th><th>XP</th></tr></thead><tbody>${data.habitRows.map((r) => `<tr><td><button class="link sm" data-act="nav" data-v="habit-${esc(r.id)}"><bdi>${esc(r.name)}</bdi></button></td><td class="num">${num(r.sessions)}</td><td class="num">${r.consistency == null ? '—' : pct(r.consistency) + '%'}</td><td class="num">+${num(r.xp)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="muted sm">${esc(t('an.noData'))}</p>`;
    const pRows = data.projectRows && data.projectRows.length
      ? `<section class="panel"><div class="panel-h"><h2>${esc(t('an.projectsBreak'))}</h2></div><table class="cmpt"><thead><tr><th>${esc(t('nav.projects'))}</th><th>${esc(t('an.tasksDone'))}</th><th>%</th><th>XP</th></tr></thead><tbody>${data.projectRows.map((p) => `<tr><td><button class="link sm" data-act="nav" data-v="projects"><bdi>${esc(p.title)}</bdi></button></td><td class="num">${num(p.done)} / ${num(p.total)}</td><td class="num">${pct(p.pct)}%</td><td class="num">+${num(p.xp)}</td></tr>`).join('')}</tbody></table></section>`
      : '';
    const y = +App.today().slice(0, 4);
    return head + kpis + `<div class="an-grid">
      <section class="panel"><div class="panel-h"><h2>${esc(t('an.timeline'))}</h2>${prev ? `<span class="muted sm">${esc(t('an.vsPrev'))}</span>` : ''}</div>${xpBars(data.timeline, range)}</section>
      <section class="panel"><div class="panel-h"><h2>${esc(t('an.categories'))}</h2></div><div class="cat-bars">${catsHTML}</div></section>
    </div>
    <section class="panel"><div class="panel-h"><h2>${esc(t('an.habitsBreak'))}</h2></div>${hRows}</section>
    ${pRows}
    <section class="panel"><div class="panel-h"><h2>${esc(t('d.activity'))} ${y}</h2></div>${heatmap({ year: y, color: App.accentHex(), cellFn: overallCellFn(), scope: '*', label: t('d.activity') })}</section>`;
  }

  function achievementsView() {
    const ledger = App.ledgerList();
    const lv = LU.levelFromXP(App.summary().total);
    const curTier = LU.tierOfLevel(lv.level);
    const attrs = LU.attributeStats(ledger);
    const achs = LU.evaluateAchievements(S.habits, S.logs, S.projects, ledger, App.ctx());
    const unlockedCount = achs.filter((a) => a.unlocked).length;
    const attrCards = attrs.map((a) => `<div class="attr-card" style="--hc:${a.color}">
      <div class="attr-top">${hbadge({ color: a.color, icon: a.icon }, 36)}<b>${esc(t('cat.' + a.category))}</b><span class="chip gain">${esc(t('ach.attrLv', { l: a.level }))}</span></div>
      <div class="xpbar sm"><i style="--p:${a.pct}"></i></div>
      <div class="muted sm">${num(a.total)} XP · ${num(a.into)} / ${num(a.need)}</div>
    </div>`).join('');
    const rankCards = LU.LEVEL_TIERS.map((tr) => {
      const unlocked = lv.level >= tr.level;
      const isCur = curTier.level === tr.level;
      const reqXP = LU.cumulativeXPFor(tr.level);
      const rName = t('rank.' + tr.title);
      return `<button type="button" class="rank-card${unlocked ? ' on' : ''}${isCur ? ' cur' : ''}" style="--rc1:${tr.colors[0]};--rc2:${tr.colors[1] || tr.colors[0]}" data-act="rank-preview" data-lv="${tr.level}" aria-label="${esc(t('lv.inspect', { name: rName }))}">
        <div class="rank-badge">${badge(tr.level, unlocked ? 1 : 0.35, 88, false)}</div>
        <b class="rank-name">${esc(rName)}</b>
        <span class="muted sm num">${esc(t('lv.fromLv', { l: num(tr.level) }))}</span>
        <span class="muted sm num">${esc(t('lv.totalAt', { n: num(reqXP) }))}</span>
        ${isCur ? `<span class="rank-st cur">${esc(t('lv.currentRank'))}</span>` : unlocked ? `<span class="rank-st">${esc(t('lv.unlocked'))}</span>` : `<span class="rank-st lock">${icon('lock', 12)}</span>`}
      </button>`;
    }).join('');
    const achCards = achs.map((a) => `<div class="ach-card${a.unlocked ? ' on' : ''}" style="--hc:${a.color}">
      ${hbadge({ color: a.color, icon: a.icon }, 42)}
      <div class="ach-body">
        <div class="ach-head"><b>${esc(t('ach.' + a.id + '.t'))}</b><span class="chip ${a.unlocked ? 'gain' : ''}">+${num(a.xp)} XP</span></div>
        <p class="muted sm">${esc(t('ach.' + a.id + '.d'))}</p>
        <div class="ach-prog"><i style="--p:${a.pct}"></i></div>
        <span class="muted sm">${a.unlocked ? esc(t('ach.unlocked')) : `${num(a.progress)} / ${num(a.target)}`}</span>
      </div>
    </div>`).join('');
    return `<header class="vh"><div><h1>${esc(t('nav.achievements'))}</h1><p class="muted">${esc(t('ach.sub'))}</p></div><span class="chip gain">${esc(t('ach.unlockedN', { a: num(unlockedCount), b: num(achs.length) }))}</span></header>
      <section class="panel"><div class="panel-h"><h2>${esc(t('lv.ranksTitle'))}</h2></div><p class="muted sm pad0">${esc(t('lv.ranksSub'))}</p><div class="rank-grid">${rankCards}</div></section>
      <section class="panel"><div class="panel-h"><h2>${esc(t('ach.attributes'))}</h2></div><div class="attr-grid">${attrCards}</div></section>
      <section class="panel"><div class="panel-h"><h2>${esc(t('ach.badges'))}</h2></div><div class="ach-grid">${achCards}</div></section>`;
  }

  function profile() {
    const lv = LU.levelFromXP(App.summary().total);
    const fbU = window.LUFirebase && window.LUFirebase.user;
    const rawName = (S.profile.displayName || '').trim();
    const displayName = rawName || (fbU && fbU.displayName) || t('p.guestName');
    const isUnnamed = !rawName && !(fbU && fbU.displayName);
    const zones = (Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : ['Africa/Cairo', 'UTC']); if (!zones.includes(App.tz())) zones.push(App.tz());
    const row = (l, ctl, hint) => `<div class="srow"><div class="srow-info"><b>${esc(l)}</b>${hint ? `<small>${esc(hint)}</small>` : ''}</div><div class="srow-ctl">${ctl}</div></div>`;
    const rw = (label, val) => row(label, `<span class="chip gain num">${esc(val)}</span>`);
    const rows = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((L) => `<tr><td>${L}</td><td class="num">${num(LU.xpToAdvance(L))}</td><td class="num">${num(LU.cumulativeXPFor(L + 1))}</td></tr>`).join('');
    const rankLbl = t('rank.' + LU.titleKey(lv.level));
    const idBlock = S.pfEditName
      ? `<form id="pf-name-form" class="pf-name-form" novalidate>
          <input id="pn-edit" class="inp pf-name-inp" maxlength="40" value="${esc(rawName || (fbU && fbU.displayName) || '')}" placeholder="${esc(t('p.namePh'))}" aria-label="${esc(t('p.name'))}">
          <div class="pf-name-acts">
            <button type="submit" class="btn primary sm">${esc(t('a.save'))}</button>
            <button type="button" class="btn ghost sm" data-act="pf-cancel-name">${esc(t('a.cancel'))}</button>
          </div>
        </form>`
      : `<div class="pf-name-row">
          <h2 class="pf-name${isUnnamed ? ' is-guest' : ''}"><bdi>${esc(displayName)}</bdi></h2>
          <button type="button" class="pf-edit-btn" data-act="pf-edit-name" aria-label="${esc(t('p.editName'))}" data-tip="${esc(t('p.editName'))}">${icon('edit', 15)}</button>
        </div>
        <div class="pf-sub">
          ${fbU && fbU.email ? `<span class="pf-email" dir="ltr">${esc(fbU.email)}</span><span class="meta-sep" aria-hidden="true">·</span>` : ''}
          <span>${esc(t('lv.level'))} ${num(lv.level)} · ${esc(rankLbl)}</span>
          <span class="meta-sep" aria-hidden="true">·</span>
          <span class="num">${esc(t('lv.lifetime', { n: num(lv.total) }))}</span>
        </div>`;
    const paletteCards = Object.entries(App.ACCENTS || {}).map(([k, col]) => {
      const on = S.accent === k;
      const lbl = t('acc.' + k);
      return `<button type="button" class="pf-pal${on ? ' on' : ''}" data-act="accent" data-v="${k}" aria-pressed="${on}" style="--sw1:${col.c1};--sw2:${col.c2}">
        <span class="pf-pal-dot" aria-hidden="true">${on ? icon('check', 13) : ''}</span>
        <span class="pf-pal-lbl">${esc(lbl)}</span>
      </button>`;
    }).join('');
    const storageCloud = window.Store.mode === 'cloud';
    return `<div class="pf-wrap">
      <header class="vh pf-vh"><div><h1>${esc(t('nav.profile'))}</h1></div></header>

      <section class="panel pf-hero">
        <div class="pf-hero-badge">${badge(lv.level, lv.pct, 82)}</div>
        <div class="pf-id">${idBlock}</div>
      </section>

      <div class="pf-sec">${esc(t('p.appearance'))}</div>
      <section class="panel pf-panel">
        <div class="pf-split">
          <div class="pf-field"><b>${esc(t('p.theme'))}</b>${seg([['dark', t('p.dark')], ['light', t('p.light')]], S.theme, 'theme')}</div>
          <div class="pf-field"><b>${esc(t('p.language'))}</b>${seg([['en', 'English'], ['ar', 'العربية']], S.lang, 'lang')}</div>
        </div>
        <div class="pf-divider"></div>
        <div class="pf-block">
          <div class="pf-block-h"><b>${esc(t('p.accent'))}</b><small>${esc(t('p.accentHint'))}</small></div>
          <div class="pf-palettes" role="group" aria-label="${esc(t('p.accent'))}">${paletteCards}</div>
        </div>
        <div class="pf-divider"></div>
        ${row(t('p.glow'), seg([['off', t('p.glowOff')], ['subtle', t('p.glowSubtle')], ['full', t('p.glowFull')]], S.glow, 'glow'), t('p.glowHint'))}
        <div class="pf-preview" aria-hidden="true">
          <span class="pf-prev-lbl">${esc(t('p.preview'))}</span>
          <div class="pf-prev-card">
            <span class="pf-prev-dot"></span>
            <div class="pf-prev-bar"><i></i></div>
            <span class="pf-prev-btn">${esc(t('p.previewBtn'))}</span>
          </div>
        </div>
      </section>

      <div class="pf-sec">${esc(t('p.time'))}</div>
      <section class="panel pf-panel">
        ${row(t('p.tz'), `<select class="sel" data-pf="timezone" aria-label="${esc(t('p.tz'))}">${zones.map((z) => `<option ${z === App.tz() ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select>`, t('p.tzHint', { d: App.today() }))}
        ${row(t('p.weekStart'), `<select class="sel" data-pf="weekStart">${[6, 0, 1].map((x) => `<option value="${x}" ${x === App.wsd() ? 'selected' : ''}>${esc(dayShort(x))}</option>`).join('')}</select>`)}
      </section>

      <div class="pf-sec">${esc(t('p.data'))}</div>
      <section class="panel pf-panel">
        <div class="srow"><div class="srow-info"><b>${esc(t('p.account'))}</b><small>${esc(fbU ? t('p.accountOn', { name: fbU.displayName || displayName }) : t('p.accountOff'))}</small></div><div class="srow-ctl">${fbU ? `<button class="btn ghost sm" data-act="tg-signout">${esc(t('p.signOut'))}</button>` : `<button class="btn primary sm" data-act="tg-signin">${esc(t('p.signIn'))}</button>`}</div></div>
        <div class="srow"><div class="srow-info"><b>${esc(t('p.storage'))}</b><small>${esc(t(storageCloud ? 'p.storageCloud' : 'p.storageMem'))}</small></div><div class="srow-ctl"><span class="chip ${storageCloud ? 'gain' : 'warn'}">${esc(t(storageCloud ? 'p.saved' : 'p.sessionOnly'))}</span></div></div>
        <div class="srow"><div class="srow-info"><b>${esc(t('p.export'))}</b><small>${esc(t('p.exportHint'))}</small></div><div class="srow-ctl data-acts"><button class="btn ghost sm" data-act="exportjson">${esc(t('p.exportJSON'))}</button><button class="btn ghost sm" data-act="exportcsv">${esc(t('p.exportCSV'))}</button><button class="btn ghost sm" data-act="importjson">${esc(t('p.importJSON'))}</button><input type="file" id="import-file" accept=".json,application/json" hidden></div></div>
        <div class="srow"><div class="srow-info"><b>${esc(t('p.schema'))}</b></div><div class="srow-ctl"><span class="num muted sm">v${LU.SCHEMA_VERSION}</span></div></div>
      </section>

      <div class="pf-sec">${esc(t('p.reference'))}</div>
      <section class="panel pf-panel pf-ref">
        <details class="pf-details">
          <summary><span>${esc(t('p.rewards'))}</span>${icon('down', 16)}</summary>
          <div class="pf-details-body">
            <p class="muted sm pad0">${esc(t('p.rewardsHint'))}</p>
            ${rw(t('p.xpFitness'), '25 XP')}${rw(t('p.xpKnowledge'), '15 XP')}${rw(t('p.xpOther'), '10 XP')}${rw(t('p.xpEffort'), t('p.xpEffortVal'))}${rw(t('p.xpWeekly'), t('p.xpWeeklyRange'))}
          </div>
        </details>
        <div class="pf-divider"></div>
        <details class="pf-details">
          <summary><span>${esc(t('p.curve'))}</span>${icon('down', 16)}</summary>
          <div class="pf-details-body">
            <p class="muted sm pad0">${esc(t('p.curveHint'))}</p>
            <table class="cmpt"><thead><tr><th>${esc(t('lv.level'))}</th><th>${esc(t('p.toAdvance'))}</th><th>${esc(t('p.cumulative'))}</th></tr></thead><tbody>${rows}</tbody></table>
          </div>
        </details>
      </section>
    </div>`;
  }

  /* ----------------------------------------------------------------- shell */
  const NAV_GROUPS = [
    [['dashboard', 'home'], ['habits', 'habits'], ['projects', 'projects'], ['links', 'link']],
    [['dhikr', 'tasbeeh'], ['together', 'users']],
    [['analytics', 'chart'], ['achievements', 'award'], ['profile', 'sliders']],
  ];
  const NAV = NAV_GROUPS.flat();
  function shell(viewHTML) {
    const cur = S.view;
    const compact = !!S.railCompact;
    const toggleLbl = t(compact ? 'nav.expand' : 'nav.collapse');
    const navBtn = ([k, ic]) => `<button class="nav${cur === k ? ' on' : ''}" data-act="nav" data-v="${k}" aria-current="${cur === k ? 'page' : 'false'}" aria-label="${esc(t('nav.' + k))}" data-tip="${esc(t('nav.' + k))}" data-tip-side="end">${icon(ic, 21)}<span class="nav-lbl">${esc(t('nav.' + k))}</span></button>`;
    const nav = NAV_GROUPS.map((grp, gi) => (gi ? '<div class="nav-sep" role="separator"></div>' : '') + grp.map(navBtn).join('')).join('');
    const tab = (k, ic) => `<button class="tab${cur === k ? ' on' : ''}" data-act="nav" data-v="${k}" aria-label="${esc(t('nav.' + k))}">${icon(ic, 22)}<span>${esc(t('nav.' + k + '.s'))}</span></button>`;
    const warn = window.Store.mode !== 'cloud' ? `<div class="banner warn compact" role="status">${icon('info', 15)}<span class="banner-txt">${esc(t('b.session'))}</span>${window.LUFirebase ? `<button class="btn ghost sm banner-cta" data-act="tg-signin">${esc(t('b.signIn'))}</button>` : ''}</div>` : window.Store.readOnly ? `<div class="banner warn compact" role="status">${icon('lock', 15)}<span class="banner-txt">${esc(t('err.readonly'))}</span></div>` : S.error ? `<div class="banner warn compact" role="alert">${icon('info', 15)}<span class="banner-txt">${esc(t('err.load'))}</span></div>` : '';
    return `<div class="app${compact ? ' rail-compact' : ''}"><aside class="rail"><button type="button" class="rail-toggle" data-act="rail-toggle" aria-expanded="${compact ? 'false' : 'true'}" aria-label="${esc(toggleLbl)}" data-tip="${esc(toggleLbl)}" data-tip-side="end">${icon('sidebar', 20)}<span class="rail-toggle-lbl">${esc(t('nav.collapse'))}</span></button><nav aria-label="${esc(t('nav.main'))}">${nav}</nav>
      <div class="rail-foot"><button class="qa-fab" data-act="qa" aria-label="${esc(t('qa.open'))}" data-tip="${esc(t('qa.open'))}" data-tip-side="end">${icon('plus', 24)}<span class="qa-lbl">${esc(t('qa.open'))}</span></button></div></aside>
      <main class="main" id="main">${warn}<div id="view" class="view">${viewHTML}</div></main>
      <nav class="tabbar" aria-label="${esc(t('nav.main'))}">${tab('dashboard', 'home')}${tab('habits', 'habits')}<button class="fab" data-act="qa" aria-label="${esc(t('qa.open'))}">${icon('plus', 26)}</button>${tab('projects', 'projects')}<button class="tab${['together', 'links', 'dhikr', 'analytics', 'achievements', 'profile'].includes(cur) ? ' on' : ''}" data-act="more" aria-label="${esc(t('nav.more'))}">${icon('more', 22)}<span>${esc(t('nav.more'))}</span></button></nav></div>`;
  }
  function loading() {
    return `<div class="skeleton" aria-busy="true"><i></i><i></i><i></i></div>${S.slow ? `<p class="note">${icon('info', 16)} ${esc(t('err.slow'))}</p>` : ''}`;
  }
  function nodeKey(n) {
    if (n.nodeType !== 1) return '';
    if (n.id) return '#' + n.id;
    const d = n.dataset;
    if (d && d.tid) return 't:' + d.tid;
    if (d && d.bars) return 'bars:' + d.bars;
    if (n.classList.contains('hrow') && d && d.h) return 'hr:' + d.h;
    if (n.classList.contains('proj-card') && d && d.p) return 'pr:' + d.p;
    if (n.classList.contains('lk-row') && d && d.id) return 'lk:' + d.id;
    if (n.classList.contains('dash-w') && d && d.wid) return 'w:' + d.wid;
    if (n.classList.contains('panel') && n.classList[1]) return 'p:' + n.classList[1];
    if (d && d.pf) return 'pf:' + d.pf;
    if (n.tagName === 'OPTION') return 'o:' + n.value;
    return '';
  }
  function morphNode(oldN, newN) {
    if (oldN.nodeType !== newN.nodeType || oldN.nodeName !== newN.nodeName) { oldN.replaceWith(newN); return; }
    if (oldN.nodeType !== 1) { if (oldN.nodeValue !== newN.nodeValue) oldN.nodeValue = newN.nodeValue; return; }
    const keepEntering = oldN.id === 'view' && oldN.classList.contains('entering');
    const oa = oldN.attributes;
    for (let i = oa.length - 1; i >= 0; i--) { const k = oa[i].name; if (!newN.hasAttribute(k)) oldN.removeAttribute(k); }
    const na = newN.attributes;
    for (let i = 0; i < na.length; i++) { const { name, value } = na[i]; if (oldN.getAttribute(name) !== value) oldN.setAttribute(name, value); }
    if (keepEntering) oldN.classList.add('entering');
    if (oldN.tagName === 'INPUT' || oldN.tagName === 'TEXTAREA') {
      if (oldN.type === 'checkbox' || oldN.type === 'radio') { if (oldN.checked !== newN.checked) oldN.checked = newN.checked; }
      else if (oldN !== document.activeElement && oldN.value !== newN.value) oldN.value = newN.value;
    } else if (oldN.tagName === 'OPTION') {
      if (oldN.selected !== newN.selected) oldN.selected = newN.selected;
    }
    morphChildren(oldN, newN);
    if (oldN.tagName === 'SELECT' && oldN !== document.activeElement && oldN.value !== newN.value) oldN.value = newN.value;
  }
  function isMotionOwned(n) {
    return n && n.nodeType === 1 && n.classList && (n.classList.contains('lu-portal') || n.classList.contains('lu-view-ghost') || n.classList.contains('lu-exit-clone'));
  }
  function morphChildren(oldParent, newParent) {
    const newKids = [...newParent.childNodes];
    let oi = 0;
    for (let i = 0; i < newKids.length; i++) {
      const nc = newKids[i];
      while (oi < oldParent.childNodes.length && isMotionOwned(oldParent.childNodes[oi])) oi++;
      const oc = oldParent.childNodes[oi];
      if (!oc) { oldParent.appendChild(nc); oi++; continue; }
      const nk = nodeKey(nc);
      if (oc.nodeType !== nc.nodeType || oc.nodeName !== nc.nodeName || (nk && nodeKey(oc) !== nk)) {
        let match = null;
        if (nk) {
          for (let j = oi + 1; j < oldParent.childNodes.length; j++) {
            const cand = oldParent.childNodes[j];
            if (isMotionOwned(cand)) continue;
            if (cand.nodeName === nc.nodeName && nodeKey(cand) === nk) { match = cand; break; }
          }
        }
        if (match) { oldParent.insertBefore(match, oc); morphNode(match, nc); }
        else { oldParent.insertBefore(nc, oc); }
      } else { morphNode(oc, nc); }
      oi++;
    }
    for (let k = oldParent.childNodes.length - 1; k >= oi; k--) {
      if (!isMotionOwned(oldParent.childNodes[k])) oldParent.removeChild(oldParent.childNodes[k]);
    }
  }
  V.render = function () {
    const root = $('#app'); if (!root) return;
    uid = 0;
    const ready = Object.values(S.loaded).every(Boolean);
    document.body.classList.toggle('dk-full', ready && S.view === 'dhikr' && !!S.dhikrSub);
    let html;
    if (!ready) html = loading();
    else if (S.view === 'dashboard') html = dashboard();
    else if (S.view === 'habits') html = habitsView();
    else if (S.view === 'projects') html = projectsView();
    else if (S.view === 'links') html = linksView();
    else if (S.view === 'dhikr') {
      if (S.dhikrSub === 'sabhah') html = window.DV.renderSabhah(S.dhikr, App.today(), S.dhikrUI);
      else if (S.dhikrSub) html = window.DV.renderReader(S.dhikr, S.dhikrSub, App.today(), S.dhikrUI);
      else html = window.DV.renderHub(S.dhikr, App.today());
    }
    else if (S.view === 'together') html = S.togetherCompId ? window.TV.renderCompetition(S.togetherCompId, S.togetherTab) : window.TV.renderHub();
    else if (S.view === 'analytics') html = analyticsView();
    else if (S.view === 'achievements') html = achievementsView();
    else html = profile();
    const full = shell(html);
    const routeKey = (!ready ? 'loading' : S.view) + ':' + (S.detailId || '') + ':' + (S.hv || '') + ':' + (S.dhikrSub || '') + ':' + (S.togetherCompId || '') + ':' + (S.togetherTab || '');
    const routeChanged = V._lastRoute !== routeKey;
    if (root._lastHtml === full && !routeChanged) return;
    const M = window.LUMotion;
    const prevView = V._lastView || null;
    const prevViewEl = $('#view');
    const isTabSwitch = !!(routeChanged && prevView && prevView !== S.view && ready);
    const prevSnapshot = (M && isTabSwitch && prevViewEl) ? M.prepareOutgoingSnapshot(prevViewEl) : null;
    const prevListRects = (M && !routeChanged && prevViewEl) ? M.captureListRects(prevViewEl) : new Map();
    const prevItemSnap = [];
    if (M && !routeChanged && prevViewEl && prevListRects.size > 0) {
      prevViewEl.querySelectorAll('.hrow[data-h], .proj-card[data-p], .lk-row[data-id], .trow[data-t]').forEach((node) => {
        const d = node.dataset;
        const k = node.classList.contains('hrow') && d.h ? 'hr:' + d.h
          : node.classList.contains('proj-card') && d.p ? 'pr:' + d.p
          : node.classList.contains('lk-row') && d.id ? 'lk:' + d.id
          : node.classList.contains('trow') && d.t ? 'tr:' + d.t : '';
        if (k && prevListRects.has(k)) {
          prevItemSnap.push({ k, clone: node.cloneNode(true), rect: prevListRects.get(k), parent: node.parentElement, parentRect: node.parentElement ? node.parentElement.getBoundingClientRect() : null });
        }
      });
    }
    root._lastHtml = full;
    if (!root.firstElementChild) {
      root.innerHTML = full;
    } else {
      const tmp = document.createElement('div'); tmp.innerHTML = full;
      morphChildren(root, tmp);
    }
    if (ready && S.view === 'dhikr' && S.dhikrSub && window.DV && window.DV.fitReaderLayout) {
      window.DV.fitReaderLayout();
    }
    const viewEl = $('#view');
    if (viewEl && routeChanged) {
      V._lastRoute = routeKey;
      V._lastView = ready ? S.view : null;
      if (M) {
        if (isTabSwitch) {
          M.markViewVisited(S.view);
          M.transitionView(prevSnapshot, prevView, S.view, viewEl);
        } else if (ready) {
          M.staggerFirstLoad(S.view, viewEl);
        }
      } else {
        viewEl.classList.remove('entering');
        void viewEl.offsetWidth;
        viewEl.classList.add('entering');
        if (!viewEl._animBound) {
          viewEl._animBound = true;
          viewEl.addEventListener('animationend', (e) => { if (e.target === viewEl) viewEl.classList.remove('entering'); });
        }
      }
    } else if (M && viewEl && !routeChanged) {
      const removedClones = [];
      if (prevItemSnap.length) {
        const curKeys = new Set();
        viewEl.querySelectorAll('.hrow[data-h], .proj-card[data-p], .lk-row[data-id], .trow[data-t]').forEach((node) => {
          const d = node.dataset;
          if (node.classList.contains('hrow') && d.h) curKeys.add('hr:' + d.h);
          else if (node.classList.contains('proj-card') && d.p) curKeys.add('pr:' + d.p);
          else if (node.classList.contains('lk-row') && d.id) curKeys.add('lk:' + d.id);
          else if (node.classList.contains('trow') && d.t) curKeys.add('tr:' + d.t);
        });
        prevItemSnap.forEach((it) => {
          if (!curKeys.has(it.k)) removedClones.push({ el: it.clone, rect: it.rect, parent: it.parent, parentRect: it.parentRect });
        });
      }
      M.animateListDiff(viewEl, prevListRects, removedClones);
    }
    if (M) {
      if (ready && viewEl) M.animateBarsAndNumbers(viewEl);
      M.syncIndicators(routeChanged);
    }
    root.querySelectorAll('.hm-scroll').forEach((el) => {
      if (!el._hmInit) {
        el._hmInit = true;
        const f = parseFloat(el.dataset.today);
        if (!isNaN(f)) el.scrollLeft = Math.max(0, f * el.scrollWidth - el.clientWidth / 2);
      }
    });
  };

  /* ---------------------------------------------------------------- sheets */
  function autoXPInner(d) {
    const r = LU.autoXP(d);
    return `<span class="chip gain">${icon('bolt', 14)} +${num(r.xp)} XP / ${esc(t('f.perDone'))}</span>${d.frequency === 'weekly' ? `<span class="chip gain">+${num(r.weeklyBonus)} XP ${esc(t('f.weeklyBonusShort'))}</span>` : ''}<small>${esc(t('f.autoHint'))}</small>`;
  }
  function formHTML(d) {
    const cats = Object.keys(LU.CATEGORIES);
    const order = wsdOrder();
    return `<div class="field"><label class="lbl" for="f-name">${esc(t('f.name'))}</label><input id="f-name" class="inp" maxlength="60" dir="auto" data-f="name" value="${esc(d.name)}" placeholder="${esc(t('f.namePh'))}"></div>
      <div class="field"><label class="lbl" for="f-time">${esc(t('f.time'))}</label><div class="time-inp-wrap"><input id="f-time" class="inp" type="time" data-f="reminder" value="${esc(LU.normalizeHabitTime(d.reminder))}">${LU.normalizeHabitTime(d.reminder) ? `<button type="button" class="icon-btn" data-act="df" data-k="reminder" data-v="" aria-label="${esc(t('f.clearTime'))}">${icon('x', 16)}</button>` : ''}</div><small class="muted">${esc(t('f.timeHint'))}</small></div>
      <div class="field"><span class="lbl">${esc(t('f.tracking'))}</span><div class="seg full">${[['completion', t('f.t.completion')], ['duration', t('f.t.duration')], ['quantity', t('f.t.quantity')]].map(([k, l]) => `<button type="button" class="${d.tracking === k ? 'on' : ''}" data-act="df" data-k="tracking" data-v="${k}">${esc(l)}</button>`).join('')}</div></div>
      ${d.tracking !== 'completion' ? `<div class="field two"><div><label class="lbl" for="f-target">${esc(t('f.dailyTarget'))}</label><input id="f-target" class="inp" type="number" min="1" step="any" data-f="target" value="${d.target}"></div><div><label class="lbl" for="f-unit">${esc(t('f.unit'))}</label>${d.tracking === 'duration' ? `<input id="f-unit" class="inp" disabled value="${esc(t('u.min'))}">` : `<input id="f-unit" class="inp" maxlength="16" data-f="unit" value="${esc(d.unit)}" placeholder="${esc(t('f.unitPh'))}">`}</div></div>` : ''}
      <div class="field"><span class="lbl">${esc(t('f.frequency'))}</span><div class="seg full freq-seg">${[['daily', t('f.daily')], ['weekdays', t('f.f.weekdays')], ['monthly', t('f.f.monthly')], ['weekly', t('f.f.weekly')]].map(([k, l]) => `<button type="button" class="${d.frequency === k ? 'on' : ''}" data-act="df" data-k="frequency" data-v="${k}">${esc(l)}</button>`).join('')}</div>
        ${d.frequency === 'weekdays' ? `<div class="chips">${order.map((x) => `<button type="button" class="pill${(d.weekdays || []).includes(x) ? ' on' : ''}" data-act="dday" data-v="${x}" aria-pressed="${(d.weekdays || []).includes(x)}">${esc(dayShort(x))}</button>`).join('')}</div>` : ''}
        ${d.frequency === 'monthly' ? (() => { const md = LU.normalizeMonthDays(d.monthDays); const hasHigh = md.some((x) => x >= 29); return `<div class="mday-pick"><div class="mday-presets"><button type="button" class="pill${md.length === 1 && md[0] === 1 ? ' on' : ''}" data-act="dmday-preset" data-v="1">${esc(t('f.monthStart'))}</button><button type="button" class="pill${md.length === 1 && md[0] === 15 ? ' on' : ''}" data-act="dmday-preset" data-v="15">${esc(t('f.monthMid'))}</button><button type="button" class="pill${md.length === 1 && md[0] === 31 ? ' on' : ''}" data-act="dmday-preset" data-v="31">${esc(t('f.monthEnd'))}</button>${md.length ? `<button type="button" class="btn ghost sm" style="margin-inline-start:auto;padding:4px 8px" data-act="dmday-preset" data-v="clear">${esc(t('f.clearDays'))}</button>` : ''}</div><div class="mday-grid">${Array.from({ length: 31 }, (_, i) => i + 1).map((x) => `<button type="button" class="mday-btn${md.includes(x) ? ' on' : ''}" data-act="dmday" data-v="${x}" aria-pressed="${md.includes(x)}">${num(x)}</button>`).join('')}</div>${hasHigh ? `<p class="mday-hint">${esc(t('f.monthShortHint'))}</p>` : ''}</div>`; })() : ''}
        ${d.frequency === 'weekly' ? `<div class="stepper"><button type="button" class="icon-btn" data-act="dstep" data-k="weeklyTarget" data-n="-1" aria-label="${esc(t('a.less'))}">${icon('minus', 16)}</button><span><b class="num">${d.weeklyTarget}</b> ${esc(t('f.perWeek'))}</span><button type="button" class="icon-btn" data-act="dstep" data-k="weeklyTarget" data-n="1" aria-label="${esc(t('a.more'))}">${icon('plus', 16)}</button></div>` : ''}</div>
      <div class="field"><span class="lbl">${esc(t('f.category'))}</span><div class="chips">${cats.map((c) => `<button type="button" class="pill cat${d.category === c ? ' on' : ''}" style="--hc:${LU.CATEGORIES[c].color}" data-act="df" data-k="category" data-v="${c}" aria-pressed="${d.category === c}"><i></i>${esc(t('cat.' + c))}</button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${esc(t('f.look'))}</span><div class="chips swatches">${LU.PALETTE.map((c) => `<button type="button" class="sw${d.color === c ? ' on' : ''}" style="--hc:${c}" data-act="df" data-k="color" data-v="${c}" aria-label="${c}"></button>`).join('')}</div>
        <div class="chips icons">${window.HABIT_ICONS.map((i) => `<button type="button" class="ib${d.icon === i ? ' on' : ''}" style="--hc:${esc(d.color)}" data-act="df" data-k="icon" data-v="${i}" aria-label="${i}" aria-pressed="${d.icon === i}">${icon(i, 18)}</button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${esc(t('f.autoReward'))}</span><div class="auto-xp" id="auto-xp-box">${autoXPInner(d)}</div></div>
      ${d.mode === 'new' ? `<div class="field"><label class="lbl" for="f-start">${esc(t('f.start'))}</label><input id="f-start" class="inp" type="date" max="${App.today()}" data-f="startDate" value="${d.startDate}"><small class="muted">${esc(t('f.startHint'))}</small></div>` : `<p class="note sm">${icon('info', 16)} ${esc(t('f.editHint'))}</p>`}
      <p class="form-err" id="form-err" role="alert"></p>`;
  }
  function autoProjXPInner(d) {
    const r = LU.autoProjectXP((d.tasks || []).length || 1, d.category);
    return `<span class="chip gain">${icon('bolt', 14)} +${num(r.taskXP)} XP / ${esc(t('pr.perTask'))}</span><span class="chip gain">+${num(r.completionBonus)} XP ${esc(t('pr.bonusShort'))}</span><small>${esc(t('f.autoHint'))}</small>`;
  }
  function projectFormHTML(d) {
    const cats = Object.keys(LU.CATEGORIES);
    const taskInputs = (d.tasks || []).map((tk, i) => `<div class="ptask-edit"><input class="inp" maxlength="80" dir="auto" data-ptask="${i}" value="${esc(tk.title)}" placeholder="${esc(t('pr.taskPh'))}">${d.tasks.length > 1 ? `<button type="button" class="icon-btn" data-act="pdraft-rem" data-i="${i}" aria-label="${esc(t('pr.delete'))}">${icon('x', 16)}</button>` : ''}</div>`).join('');
    return `<div class="field"><label class="lbl" for="pf-title">${esc(t('f.name'))}</label><input id="pf-title" class="inp" maxlength="80" dir="auto" data-prf="title" value="${esc(d.title)}" placeholder="${esc(t('pr.titlePh'))}"></div>
      <div class="field"><span class="lbl">${esc(t('f.category'))}</span><div class="chips">${cats.map((c) => `<button type="button" class="pill cat${d.category === c ? ' on' : ''}" style="--hc:${LU.CATEGORIES[c].color}" data-act="pf" data-k="category" data-v="${c}" aria-pressed="${d.category === c}"><i></i>${esc(t('cat.' + c))}</button>`).join('')}</div></div>
      <div class="field"><span class="lbl">${esc(t('pr.tasks'))} (${num((d.tasks || []).length)})</span>${taskInputs}<button type="button" class="btn ghost sm" style="margin-top:8px" data-act="pdraft-add">${icon('plus', 15)} ${esc(t('pr.addTask'))}</button></div>
      <div class="field"><span class="lbl">${esc(t('f.autoReward'))}</span><div class="auto-xp" id="auto-proj-xp-box">${autoProjXPInner(d)}</div></div>
      <p class="form-err" id="form-err" role="alert"></p>`;
  }
  function aiErrKey(code) {
    if (code === 'api_key_missing') return 'qa.aiErr.missingKey';
    if (code === 'api_key_invalid') return 'qa.aiErr.invalidKey';
    if (code === 'rate_limited') return 'qa.aiErr.rateLimit';
    return 'qa.aiErr.failed';
  }
  function aiCheckToggleHTML(it, idx) {
    return `<label class="qa-ai-chk" aria-label="${esc(t('qa.aiInclude'))}">
      <input type="checkbox" class="qa-ai-check" data-qai-chk="${idx}" ${it.enabled ? 'checked' : ''}>
      <span class="qa-ai-box" aria-hidden="true">${icon('check', 13)}</span>
    </label>`;
  }
  function aiHabitCardHTML(it, idx) {
    const cats = Object.keys(LU.CATEGORIES);
    const catKey = LU.CATEGORIES[it.category] ? it.category : 'discipline';
    const catMeta = LU.CATEGORIES[catKey];
    const reward = LU.autoXP(it);
    const order = wsdOrder();
    const wTarget = Math.max(1, Math.min(7, Math.round(Number(it.weeklyTarget) || 3)));
    const hasRem = !!(it.reminder && String(it.reminder).trim());
    return `<div class="qa-ai-card${it.enabled ? '' : ' off'}" data-qai="${idx}" style="--cc:${catMeta.color}">
      <div class="qa-ai-head">
        ${aiCheckToggleHTML(it, idx)}
        <span class="qa-ai-ico" aria-hidden="true">${icon(catMeta.icon, 17)}</span>
        <input class="qa-ai-title" dir="auto" maxlength="100" data-qai-f="title" data-i="${idx}" value="${esc(it.title)}" placeholder="${esc(t('f.namePh'))}" aria-label="${esc(t('f.name'))}">
        <span class="qa-ai-kind">${esc(t('kind.habit'))}</span>
      </div>
      <div class="qa-ai-fields">
        <div class="qa-ai-field">
          <span class="qa-ai-lbl">${esc(t('qa.lblCategory'))}</span>
          <div class="qa-ai-ctrl">
            <i class="qa-ai-dot" aria-hidden="true"></i>
            <select class="qa-ai-sel has-dot" data-qai-f="category" data-i="${idx}" aria-label="${esc(t('f.category'))}">${cats.map((c) => `<option value="${c}" ${catKey === c ? 'selected' : ''}>${esc(t('cat.' + c))}</option>`).join('')}</select>
            <span class="qa-ai-chev" aria-hidden="true">${icon('down', 14)}</span>
          </div>
        </div>
        <div class="qa-ai-field">
          <span class="qa-ai-lbl">${esc(t('qa.lblSchedule'))}</span>
          <div class="qa-ai-ctrl">
            <select class="qa-ai-sel" data-qai-f="frequency" data-i="${idx}" aria-label="${esc(t('f.frequency'))}">
              <option value="daily" ${it.frequency === 'daily' ? 'selected' : ''}>${esc(t('f.daily'))}</option>
              <option value="weekdays" ${it.frequency === 'weekdays' ? 'selected' : ''}>${esc(t('f.f.weekdays'))}</option>
              <option value="monthly" ${it.frequency === 'monthly' ? 'selected' : ''}>${esc(t('f.f.monthly'))}</option>
              <option value="weekly" ${it.frequency === 'weekly' ? 'selected' : ''}>${esc(t('f.f.weekly'))}</option>
            </select>
            <span class="qa-ai-chev" aria-hidden="true">${icon('down', 14)}</span>
          </div>
        </div>
        <div class="qa-ai-field">
          <span class="qa-ai-lbl">${esc(t('qa.lblTracking'))}</span>
          <div class="qa-ai-ctrl">
            <select class="qa-ai-sel" data-qai-f="tracking" data-i="${idx}" aria-label="${esc(t('f.tracking'))}">
              <option value="completion" ${it.tracking === 'completion' ? 'selected' : ''}>${esc(t('f.t.completion'))}</option>
              <option value="duration" ${it.tracking === 'duration' ? 'selected' : ''}>${esc(t('f.t.duration'))}</option>
              <option value="quantity" ${it.tracking === 'quantity' ? 'selected' : ''}>${esc(t('f.t.quantity'))}</option>
            </select>
            <span class="qa-ai-chev" aria-hidden="true">${icon('down', 14)}</span>
          </div>
        </div>
        <div class="qa-ai-field">
          <span class="qa-ai-lbl">${esc(t('qa.lblReminder'))}</span>
          <div class="qa-ai-ctrl qa-ai-time-ctrl${hasRem ? ' has-val' : ''}">
            <input class="qa-ai-inp qa-ai-time" type="time" data-qai-f="reminder" data-i="${idx}" value="${esc(it.reminder || '')}" aria-label="${esc(t('f.time'))}">
            ${hasRem ? `<button type="button" class="qa-ai-clear" data-act="qa-ai-rem-clear" data-i="${idx}" aria-label="${esc(t('qa.clearReminder'))}">${icon('x', 13)}</button>` : ''}
          </div>
        </div>
      </div>
      ${it.tracking !== 'completion' ? `<div class="qa-ai-sub">
        <div class="qa-ai-fields qa-ai-pair">
          <div class="qa-ai-field">
            <span class="qa-ai-lbl">${esc(t('qa.lblTarget'))}</span>
            <div class="qa-ai-ctrl"><input class="qa-ai-inp num" type="number" min="1" step="any" data-qai-f="target" data-i="${idx}" value="${esc(it.target)}" aria-label="${esc(t('f.dailyTarget'))}"></div>
          </div>
          <div class="qa-ai-field">
            <span class="qa-ai-lbl">${esc(t('qa.lblUnit'))}</span>
            <div class="qa-ai-ctrl"><input class="qa-ai-inp" dir="auto" maxlength="20" data-qai-f="unit" data-i="${idx}" value="${esc(it.tracking === 'duration' ? t('u.min') : (it.unit || ''))}" ${it.tracking === 'duration' ? 'disabled' : ''} placeholder="${esc(t('f.unitPh'))}" aria-label="${esc(t('f.unit'))}"></div>
          </div>
        </div>
      </div>` : ''}
      ${it.frequency === 'weekly' ? `<div class="qa-ai-sub">
        <div class="qa-ai-sub-head">
          <span class="qa-ai-lbl">${esc(t('qa.lblDaysPerWeek'))}</span>
          <span class="qa-ai-sub-val num">${esc(t('qa.timesWeek', { n: num(wTarget) }))}</span>
        </div>
        <div class="qa-ai-wstrip" role="group" aria-label="${esc(t('qa.lblDaysPerWeek'))}">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<button type="button" class="qa-ai-wbtn${wTarget === n ? ' on' : ''}" data-act="qa-ai-wtarget" data-i="${idx}" data-v="${n}" aria-pressed="${wTarget === n}">${num(n)}</button>`).join('')}</div>
      </div>` : ''}
      ${it.frequency === 'weekdays' ? `<div class="qa-ai-sub">
        <span class="qa-ai-lbl">${esc(t('qa.lblPickDays'))}</span>
        <div class="qa-ai-days">${order.map((x) => `<button type="button" class="qa-ai-day${(it.weekdays || []).includes(x) ? ' on' : ''}" data-act="qa-ai-day" data-i="${idx}" data-v="${x}" aria-pressed="${(it.weekdays || []).includes(x)}">${esc(dayShort(x))}</button>`).join('')}</div>
      </div>` : ''}
      ${it.frequency === 'monthly' ? (() => { const md = LU.normalizeMonthDays(it.monthDays); return `<div class="qa-ai-sub">
        <span class="qa-ai-lbl">${esc(t('qa.lblMonthDays'))}</span>
        <div class="mday-grid compact">${Array.from({ length: 31 }, (_, i) => i + 1).map((x) => `<button type="button" class="mday-btn${md.includes(x) ? ' on' : ''}" data-act="qa-ai-mday" data-i="${idx}" data-v="${x}" aria-pressed="${md.includes(x)}">${num(x)}</button>`).join('')}</div>
      </div>`; })() : ''}
      <div class="qa-ai-foot">
        <span class="qa-ai-xp">${icon('bolt', 14)}<b class="num" dir="ltr">+${num(reward.xp)} XP</b><span class="qa-ai-xp-note">${esc(t('qa.perSession'))}</span></span>
        ${it.frequency === 'weekly' && reward.weeklyBonus ? `<span class="qa-ai-xp-bonus"><span class="qa-ai-sep" aria-hidden="true">·</span><b class="num" dir="ltr">+${num(reward.weeklyBonus)} XP</b> ${esc(t('f.weeklyBonusShort'))}</span>` : ''}
      </div>
    </div>`;
  }
  function aiProjectCardHTML(it, idx) {
    const cats = Object.keys(LU.CATEGORIES);
    const catKey = LU.CATEGORIES[it.category] ? it.category : 'productivity';
    const catMeta = LU.CATEGORIES[catKey];
    const tasks = Array.isArray(it.tasks) ? it.tasks : [];
    const reward = LU.autoProjectXP(Math.max(1, tasks.length), catKey);
    return `<div class="qa-ai-card${it.enabled ? '' : ' off'}" data-qai="${idx}" style="--cc:${catMeta.color}">
      <div class="qa-ai-head">
        ${aiCheckToggleHTML(it, idx)}
        <span class="qa-ai-ico" aria-hidden="true">${icon('projects', 17)}</span>
        <input class="qa-ai-title" dir="auto" maxlength="120" data-qai-f="title" data-i="${idx}" value="${esc(it.title)}" placeholder="${esc(t('pr.titlePh'))}" aria-label="${esc(t('f.name'))}">
        <span class="qa-ai-kind">${esc(t('kind.project'))}</span>
      </div>
      <div class="qa-ai-fields qa-ai-single">
        <div class="qa-ai-field">
          <span class="qa-ai-lbl">${esc(t('qa.lblCategory'))}</span>
          <div class="qa-ai-ctrl">
            <i class="qa-ai-dot" aria-hidden="true"></i>
            <select class="qa-ai-sel has-dot" data-qai-f="category" data-i="${idx}" aria-label="${esc(t('f.category'))}">${cats.map((c) => `<option value="${c}" ${catKey === c ? 'selected' : ''}>${esc(t('cat.' + c))}</option>`).join('')}</select>
            <span class="qa-ai-chev" aria-hidden="true">${icon('down', 14)}</span>
          </div>
        </div>
      </div>
      <div class="qa-ai-sub">
        <div class="qa-ai-sub-head">
          <span class="qa-ai-lbl">${esc(t('qa.lblTasks'))}</span>
          <span class="qa-ai-sub-val num">${num(tasks.length)}</span>
        </div>
        <div class="qa-ai-tasks">${tasks.map((tk, ti) => `<div class="qa-ai-task"><span class="qa-ai-bullet" aria-hidden="true"></span><input class="qa-ai-task-inp" dir="auto" maxlength="120" data-qai-task="${ti}" data-i="${idx}" value="${esc(tk)}" placeholder="${esc(t('pr.taskPh'))}">${tasks.length > 1 ? `<button type="button" class="qa-ai-trem" data-act="qa-ai-trem" data-i="${idx}" data-ti="${ti}" aria-label="${esc(t('pr.delete'))}">${icon('x', 14)}</button>` : ''}</div>`).join('')}</div>
      </div>
      <div class="qa-ai-foot qa-ai-foot-split">
        <button type="button" class="qa-ai-addtask" data-act="qa-ai-tadd" data-i="${idx}">${icon('plus', 14)} ${esc(t('pr.addTask'))}</button>
        <div class="qa-ai-xp-group">
          <span class="qa-ai-xp">${icon('bolt', 14)}<b class="num" dir="ltr">+${num(reward.taskXP)} XP</b><span class="qa-ai-xp-note">/ ${esc(t('pr.perTask'))}</span></span>
          <span class="qa-ai-xp-bonus"><span class="qa-ai-sep" aria-hidden="true">·</span><b class="num" dir="ltr">+${num(reward.completionBonus)}</b> ${esc(t('pr.bonusShort'))}</span>
        </div>
      </div>
    </div>`;
  }
  function aiLinkCardHTML(it, idx) {
    return `<div class="qa-ai-card${it.enabled ? '' : ' off'}" data-qai="${idx}" style="--cc:var(--cyan)">
      <div class="qa-ai-head">
        ${aiCheckToggleHTML(it, idx)}
        <span class="qa-ai-ico" aria-hidden="true">${icon('link', 17)}</span>
        <input class="qa-ai-title" dir="auto" maxlength="120" data-qai-f="title" data-i="${idx}" value="${esc(it.title || '')}" placeholder="${esc(t('qa.aiTitlePh'))}" aria-label="${esc(t('qa.aiTitlePh'))}">
        <span class="qa-ai-kind">${esc(t('qa.aiLink'))}</span>
      </div>
      <div class="qa-ai-field">
        <span class="qa-ai-lbl">${esc(t('qa.lblUrl'))}</span>
        <div class="qa-ai-ctrl"><input class="qa-ai-inp" type="url" dir="ltr" maxlength="1000" data-qai-f="url" data-i="${idx}" value="${esc(it.url || '')}" placeholder="${esc(t('qa.aiUrlPh'))}" aria-label="${esc(t('qa.lblUrl'))}"></div>
      </div>
    </div>`;
  }
  function quickSelectedCount(sh) {
    if (!sh || !Array.isArray(sh.aiItems)) return 0;
    return sh.aiItems.filter((it) => it && it.enabled).length;
  }
  function quickPreview() {
    const sh = S.sheet;
    if (!sh) return '';
    if (sh.manual) return `<div id="form-region">${formHTML(S.draft)}</div>`;
    if (sh.aiStatus === 'loading') {
      return `<div class="qa-ai-state loading" role="status"><span class="qa-dot" aria-hidden="true"></span><span>${esc(t('qa.aiLoading'))}</span></div>`;
    }
    if (sh.aiStatus === 'error') {
      return `<div class="qa-ai-state error" role="alert"><b>${icon('info', 16)} ${esc(t(aiErrKey(sh.aiError)))}</b><div class="qa-ai-acts"><button type="button" class="btn primary sm" data-act="qa-ai-run">${icon('spark', 15)} ${esc(t('qa.aiRetry'))}</button><button type="button" class="btn ghost sm" data-act="manual">${esc(t('qa.manual'))}</button></div></div>`;
    }
    if (sh.aiStatus === 'done') {
      const items = Array.isArray(sh.aiItems) ? sh.aiItems : [];
      if (!items.length) {
        return `${sh.aiSummary ? `<div class="qa-ai-summary">${icon('spark', 16)}<span dir="auto">${esc(sh.aiSummary)}</span></div>` : ''}<p class="note">${icon('info', 16)} ${esc(t('qa.aiEmpty'))}</p><button type="button" class="btn ghost sm" data-act="manual">${esc(t('qa.manual'))}</button>`;
      }
      const cards = items.map((it, idx) => (it.kind === 'habit' ? aiHabitCardHTML(it, idx) : it.kind === 'project' ? aiProjectCardHTML(it, idx) : aiLinkCardHTML(it, idx))).join('');
      return `${sh.aiSummary ? `<div class="qa-ai-summary">${icon('spark', 16)}<span dir="auto">${esc(sh.aiSummary)}</span></div>` : ''}<div class="qa-ai-list">${cards}</div><div class="qa-ai-acts"><button type="button" class="btn ghost sm" data-act="manual">${esc(t('qa.manual'))}</button></div>`;
    }
    const examples = S.lang === 'ar'
      ? [
          'عايز أروح الجيم 4 مرات في الأسبوع وأذاكر FMVA ساعتين يوميًا',
          'امتحان Data Structures: Linked Lists و Stacks و Trees',
          'قراءة 20 صفحة كل يوم الساعة 10 مساءً',
          'عندي مادة محاسبة فيها 9 محاضرات',
        ]
      : [
          'Gym 4 times a week & study FMVA 2 hours daily',
          'Data Structures exam: Linked Lists, Stacks, Trees',
          'Read 20 pages daily at 10 pm & save roadmap.sh',
          'Accounting course with 9 lectures',
        ];
    return `<div class="qa-hint"><p class="muted">${esc(t('qa.hint'))}</p><p class="muted sm" style="margin-top:4px">${esc(t('qa.voiceHint'))}</p><div class="qa-ex">${examples.map((e) => `<button type="button" class="pill" dir="auto" data-act="qa-ex" data-text="${esc(e)}">${esc(e)}</button>`).join('')}</div><div style="margin-top:12px"><button type="button" class="btn ghost sm" data-act="manual">${esc(t('qa.manual'))}</button></div></div>`;
  }
  V.refreshQuickAddUI = function () {
    const sh = S.sheet;
    if (!sh || sh.type !== 'quickadd') return;
    const el = $('#qa-preview');
    if (el) el.innerHTML = quickPreview();
    const save = $('#sheet-save');
    if (save) {
      if (sh.manual) {
        save.disabled = false;
        save.innerHTML = `${icon('check', 16)} ${esc(t('a.create'))}`;
      } else {
        const n = quickSelectedCount(sh);
        save.disabled = n === 0 || sh.aiStatus === 'loading';
        save.innerHTML = `${icon('check', 16)} ${esc(n ? t('qa.aiCreateN', { n: num(n) }) : t('a.create'))}`;
      }
    }
    const aiBtn = document.querySelector('[data-act="qa-ai-run"]');
    if (aiBtn) aiBtn.disabled = sh.aiStatus === 'loading' || !(sh.text || '').trim();
  };
  function quickVoiceStatusHTML(v) {
    if (!v || v.status === 'idle') return '';
    if (v.status === 'listening') return `<span class="qa-dot" aria-hidden="true"></span><span>${esc(t(v.lang === 'mix' ? 'qa.listeningMix' : 'qa.listening'))}</span>`;
    if (v.status === 'recording') {
      const sec = Math.max(0, v.seconds || 0);
      const mm = Math.floor(sec / 60), ss = String(sec % 60).padStart(2, '0');
      return `<span class="qa-dot" aria-hidden="true"></span><span>${esc(t('qa.recording'))} (${mm}:${ss})</span>`;
    }
    if (v.status === 'transcribing') return `<span>${esc(t('qa.transcribing'))}</span>`;
    if (v.status === 'error' && v.error) return `${icon('info', 15)}<span>${esc(t(LU.voiceErrorKey(v.error)))}</span>`;
    return '';
  }
  V.renderQuickVoice = function () {
    const v = S.qaVoice || {};
    const isActive = v.status === 'listening' || v.status === 'recording';
    const isBusy = v.status === 'transcribing';
    const box = document.querySelector('#qa-form .qa-box');
    if (box) box.classList.toggle('listening', isActive);
    const micBtn = document.querySelector('#qa-form [data-act="qa-mic"]');
    if (micBtn) {
      micBtn.className = 'qa-mic' + (isActive ? ' on' : '') + (isBusy ? ' busy' : '');
      micBtn.setAttribute('aria-label', t(isActive ? 'qa.micStop' : 'qa.micStart'));
      micBtn.setAttribute('aria-pressed', String(isActive));
      micBtn.disabled = isBusy;
      micBtn.innerHTML = icon(isActive ? 'stop' : 'mic', 18);
    }
    const st = $('#qa-voice-status');
    if (st) {
      st.className = 'qa-vstat' + (isActive || isBusy ? ' live' : v.status === 'error' ? ' err' : '');
      st.innerHTML = quickVoiceStatusHTML(v);
    }
  };
  V.quickParse = function (text) {
    const sh = S.sheet; if (!sh || sh.type !== 'quickadd') return;
    sh.text = text;
    if (sh.aiStatus !== 'loading') {
      const btn = document.querySelector('[data-act="qa-ai-run"]');
      if (btn) btn.disabled = !text.trim();
    }
  };
  V.quickContinue = function () {
    const sh = S.sheet; if (!sh || sh.type !== 'quickadd') return;
    if (sh.manual) { App.saveDraft(); return; }
    if (sh.aiStatus === 'done' && quickSelectedCount(sh) > 0) { App.qaSaveAIItems(); return; }
    App.qaRunAI();
  };
  function renderForm() { const el = $('#form-region'); if (el) { const y = el.closest('.sheet-body'); const st = y ? y.scrollTop : 0; el.innerHTML = formHTML(S.draft); if (y) y.scrollTop = st; } }
  function renderProjectForm() { const el = $('#proj-form-region'); if (el) { const y = el.closest('.sheet-body'); const st = y ? y.scrollTop : 0; el.innerHTML = projectFormHTML(S.projectDraft); if (y) y.scrollTop = st; } }
  V.draftSet = function (k, v, rerender) {
    const d = S.draft; if (!d) return;
    if (['target', 'weeklyTarget'].includes(k)) d[k] = v === '' ? '' : Number(v);
    else if (!['xp', 'weeklyBonus'].includes(k)) d[k] = v;
    if (k === 'color') d.colorTouched = true; if (k === 'icon') d.iconTouched = true;
    if (k === 'category') { const c = LU.CATEGORIES[v]; if (!d.colorTouched) d.color = c.color; if (!d.iconTouched) d.icon = c.icon; }
    if (k === 'tracking') { if (v === 'completion') { d.target = 1; d.unit = ''; } else if (v === 'duration') { d.target = d.tracking === 'duration' ? d.target : 30; d.unit = 'min'; } else { d.target = d.target > 1 ? d.target : 10; if (d.unit === 'min') d.unit = ''; } }
    if (k === 'frequency') {
      if (v === 'weekly') { d.weeklyTarget = d.weeklyTarget || 3; }
      if (v === 'weekdays' && !(d.weekdays || []).length) d.weekdays = [1, 2, 3, 4, 5];
      if (v === 'monthly' && !LU.normalizeMonthDays(d.monthDays).length) d.monthDays = [1];
    }
    const reward = LU.autoXP(d); d.xp = reward.xp; d.weeklyBonus = reward.weeklyBonus;
    if (rerender) renderForm();
    else { const box = $('#auto-xp-box'); if (box) box.innerHTML = autoXPInner(d); }
  };
  V.draftToggleDay = function (x) { const d = S.draft; d.weekdays = (d.weekdays || []).includes(x) ? d.weekdays.filter((y) => y !== x) : [...(d.weekdays || []), x]; renderForm(); };
  V.draftToggleMonthDay = function (x) { const d = S.draft; const cur = LU.normalizeMonthDays(d.monthDays); d.monthDays = cur.includes(x) ? cur.filter((y) => y !== x) : [...cur, x].sort((a, b) => a - b); renderForm(); };
  V.draftSetMonthDays = function (list) { const d = S.draft; d.monthDays = LU.normalizeMonthDays(list); renderForm(); };
  V.draftStep = function (k, n) { const d = S.draft; d[k] = Math.min(7, Math.max(1, (d[k] || 1) + n)); const reward = LU.autoXP(d); d.xp = reward.xp; d.weeklyBonus = reward.weeklyBonus; renderForm(); };
  V.projectDraftSet = function (k, v, rerender) {
    const d = S.projectDraft; if (!d) return;
    d[k] = v;
    if (k === 'category') { const c = LU.CATEGORIES[v]; if (!d.colorTouched) d.color = c.color; if (!d.iconTouched) d.icon = c.icon; }
    const reward = LU.autoProjectXP((d.tasks || []).length || 1, d.category);
    d.taskXP = reward.taskXP; d.completionBonus = reward.completionBonus;
    if (rerender) renderProjectForm();
    else { const box = $('#auto-proj-xp-box'); if (box) box.innerHTML = autoProjXPInner(d); }
  };
  V.projectDraftTask = function (i, v) { const d = S.projectDraft; if (d && d.tasks[i]) d.tasks[i].title = v; };
  V.projectDraftAddTask = function () {
    const d = S.projectDraft; if (!d) return;
    d.tasks.push({ id: LU.newId('t'), title: '', done: false });
    const reward = LU.autoProjectXP(d.tasks.length, d.category);
    d.taskXP = reward.taskXP; d.completionBonus = reward.completionBonus;
    renderProjectForm();
  };
  V.projectDraftRemTask = function (i) {
    const d = S.projectDraft; if (!d || d.tasks.length <= 1) return;
    d.tasks.splice(i, 1);
    const reward = LU.autoProjectXP(d.tasks.length, d.category);
    d.taskXP = reward.taskXP; d.completionBonus = reward.completionBonus;
    renderProjectForm();
  };
  V.formErrors = function (errs) { const el = $('#form-err'); if (el) { el.textContent = errs.map((e) => t('ve.' + e)).join(' · '); el.scrollIntoView({ block: 'nearest' }); } };

  function sheetFrame(title, body, foot, cls, rtl) {
    const dirAttr = rtl ? ' dir="rtl" lang="ar"' : '';
    return `<div class="scrim" data-act="close"></div><div class="sheet ${cls || ''}"${dirAttr} role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="grab" aria-hidden="true"></div><div class="sheet-h"><h2>${esc(title)}</h2><button class="icon-btn" data-act="close" aria-label="${esc(t('a.close'))}">${icon('x', 18)}</button></div><div class="sheet-body">${body}</div>${foot ? `<div class="sheet-f">${foot}</div>` : ''}</div>`;
  }
  function daySheet(sh) {
    const h = App.habit(sh.hid); if (!h) return '';
    const e = App.entry(h.id, sh.date); const v = LU.dayValue(e); const done = LU.isDone(h, e); const past = sh.date < App.today();
    const earned = App.ledgerList().filter((x) => x.sourceId === h.id + '_' + sh.date && x.source === 'habit_log').reduce((a, x) => a + x.amount, 0);
    const steps = h.tracking === 'duration' ? [5, 15, 30] : h.target >= 50 ? [10, 50, 100] : [1, 5, 10];
    const ctl = h.tracking === 'completion'
      ? `<div class="stepper big"><button class="icon-btn" data-act="logstep" data-h="${esc(h.id)}" data-d="${sh.date}" data-sign="-" data-n="1" ${v <= 0 ? 'disabled' : ''} aria-label="${esc(t('a.less'))}">${icon('minus', 20)}</button><span><b class="num xl">${num(v)}</b><small>${esc(t('u.sessions'))}</small></span><button class="icon-btn" data-act="logstep" data-h="${esc(h.id)}" data-d="${sh.date}" data-sign="+" data-n="1" aria-label="${esc(t('a.more'))}">${icon('plus', 20)}</button></div>`
      : `<div class="amount"><label class="lbl" for="dv">${esc(t('a.logged'))} (${esc(unitText(h))})</label><input id="dv" class="inp big" type="number" min="0" step="any" value="${v || ''}" data-log="1" data-h="${esc(h.id)}" data-d="${sh.date}" placeholder="0"><div class="chips">${steps.map((n) => `<button class="pill" data-act="logstep" data-h="${esc(h.id)}" data-d="${sh.date}" data-sign="+" data-n="${n}">+${num(n)}</button>`).join('')}</div><p class="muted sm">${esc(t('a.target'))}: ${num(h.target)} ${esc(unitText(h))}</p></div>`;
    const body = `<div class="ds-head" style="--hc:${esc(h.color)}">${hbadge(h, 48)}<div><b>${esc(h.name)}</b><small>${esc(longDate(sh.date))}, ${LU.yearOf(sh.date)}</small></div><span class="chip ${done ? 'gain' : ''}">${esc(t(done ? 'hm.done' : v > 0 ? 'hm.partial' : 'hm.none'))}</span></div>${ctl}
      <div class="xpnote"><span>${icon('bolt', 16)} ${esc(earned ? t('a.earned', { n: num(earned) }) : t('a.earnsAt', { n: num(h.xp) }))}</span></div>${past ? `<p class="note sm">${icon('info', 16)} ${esc(t('a.backfill'))}</p>` : ''}`;
    const foot = `<button class="btn ghost" data-act="nav" data-v="habit-${esc(h.id)}">${esc(t('a.openHabit'))}</button><button class="btn primary" data-act="logfull" data-h="${esc(h.id)}" data-d="${sh.date}">${icon(done ? 'undo' : 'check', 16)} ${esc(t(done ? 'a.unmark' : 'a.complete'))}</button>`;
    return sheetFrame(t('a.dayLog'), body, foot);
  }
  function overallSheet(sh) {
    const hs = App.activeHabits().filter((h) => { const s = LU.trackedFrom(h, S.logs[h.id]); return s && sh.date >= s; }); const r = LU.overallDay(S.habits, S.logs, sh.date); const fut = sh.date > App.today();
    const body = `<p class="muted">${esc(longDate(sh.date))}, ${LU.yearOf(sh.date)} · ${esc(r.sched ? t('hm.ofHabits', { a: r.done, b: r.sched }) : t('hm.none'))}</p><div class="hlist cards">${hs.length ? hs.map((h) => habitRow(h, sh.date)).join('') : `<p class="muted pad">${esc(t('hm.notTracked'))}</p>`}</div>${fut ? `<p class="note sm">${esc(t('err.future'))}</p>` : ''}`;
    return sheetFrame(t('a.dayLog'), body, '');
  }
  function levelUpSheet(sh) {
    const tr = tier(sh.level);
    const cols = tr.colors || ['#34d399', '#a3e635'];
    const sparks = Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * (360 / 16)}deg;--d:${64 + (i % 3) * 24}px;--c:${cols[i % cols.length]}"></i>`).join('');
    return `<div class="scrim lu" data-act="close"></div><div class="sheet lvlup" data-htier="${esc(tr.badge)}" style="--hc1:${cols[0]};--hc2:${cols[1] || cols[0]};--hc3:${cols[2] || cols[0]}" role="dialog" aria-modal="true" aria-label="${esc(t('lv.up'))}"><div class="burst" aria-hidden="true">${sparks}</div><div class="eyebrow">${esc(t('lv.up'))}</div><level-badge>${badge(sh.level, 1, 196, false)}</level-badge><h2>${esc(t('rank.' + tr.title))}</h2><p class="muted">${esc(t('lv.reached', { l: sh.level, n: num(LU.cumulativeXPFor(sh.level)) }))}</p><p class="muted sm">${esc(t('lv.nextNeeds', { n: num(LU.xpToAdvance(sh.level)), l: sh.level + 1 }))}</p><button class="btn primary" data-act="close">${esc(t('a.continue'))}</button></div>`;
  }
  function rankPreviewSheet(sh) {
    const lvNow = LU.levelFromXP(App.summary().total);
    const tr = tier(sh.level);
    const reqXP = LU.cumulativeXPFor(tr.level);
    const unlocked = lvNow.level >= tr.level;
    const rem = Math.max(0, reqXP - lvNow.total);
    const cols = tr.colors || ['#34d399', '#a3e635'];
    const sparks = unlocked ? Array.from({ length: 14 }, (_, i) => `<i style="--a:${i * (360 / 14)}deg;--d:${62 + (i % 3) * 22}px;--c:${cols[i % cols.length]}"></i>`).join('') : '';
    const rName = t('rank.' + tr.title);
    return `<div class="scrim lu" data-act="close"></div><div class="sheet lvlup rank-prev" data-htier="${esc(tr.badge)}" style="--hc1:${cols[0]};--hc2:${cols[1] || cols[0]};--hc3:${cols[2] || cols[0]}" role="dialog" aria-modal="true" aria-label="${esc(rName)}">${sparks ? `<div class="burst" aria-hidden="true">${sparks}</div>` : ''}<div class="eyebrow">${esc(t('lv.fromLv', { l: num(tr.level) }))}</div><level-badge>${badge(tr.level, unlocked ? 1 : 0.45, 200, false)}</level-badge><h2>${esc(rName)}</h2><p class="muted num">${esc(t('lv.totalAt', { n: num(reqXP) }))}</p><p class="muted sm num">${unlocked ? esc(t('lv.unlocked')) : esc(t('lv.needsMore', { n: num(rem) }))}</p><button class="btn primary" data-act="close">${esc(t('a.close'))}</button></div>`;
  }
  V.renderSheet = function (refresh) {
    const host = $('#overlay'); const sh = S.sheet;
    if (!sh) { host.innerHTML = ''; host.className = ''; V._sheetType = null; document.body.classList.remove('noscroll'); if (V._lastFocus) try { V._lastFocus.focus(); } catch (e) { /* ignore */ } return; }
    uid = 1000;
    const keep = host.querySelector('.sheet-body'); const st = keep ? keep.scrollTop : 0;
    if (!V._lastFocus || !host.innerHTML) V._lastFocus = document.activeElement;
    let html = '';
    if (sh.type === 'quickadd') {
      sh.text = sh.text || '';
      if (!sh.aiStatus) sh.aiStatus = 'idle';
      if (!Array.isArray(sh.aiItems)) sh.aiItems = [];
      const v = S.qaVoice || {};
      const isActive = v.status === 'listening' || v.status === 'recording';
      const isBusy = v.status === 'transcribing';
      const stCls = isActive || isBusy ? ' live' : v.status === 'error' ? ' err' : '';
      const selCount = quickSelectedCount(sh);
      const saveLabel = sh.manual ? t('a.create') : (selCount ? t('qa.aiCreateN', { n: num(selCount) }) : t('a.create'));
      const saveDisabled = sh.manual ? false : (selCount === 0 || sh.aiStatus === 'loading');
      html = sheetFrame(
        t('qa.title'),
        `<form id="qa-form" autocomplete="off"><div class="qa-box${isActive ? ' listening' : ''}">${icon('spark', 20)}<textarea id="qa-text" class="qa-in" rows="2" dir="auto" maxlength="1000" placeholder="${esc(t('qa.ph'))}" aria-label="${esc(t('qa.title'))}">${esc(sh.text)}</textarea><div class="qa-tools"><button type="button" class="qa-mic${isActive ? ' on' : ''}${isBusy ? ' busy' : ''}" data-act="qa-mic" aria-label="${esc(t(isActive ? 'qa.micStop' : 'qa.micStart'))}" aria-pressed="${isActive}" ${isBusy ? 'disabled' : ''}>${icon(isActive ? 'stop' : 'mic', 18)}</button></div></div><div class="qa-bar"><div id="qa-voice-status" class="qa-vstat${stCls}" role="status" aria-live="polite" style="margin:0">${quickVoiceStatusHTML(v)}</div><button type="button" class="qa-ai-btn" data-act="qa-ai-run" ${(!sh.text.trim() || sh.aiStatus === 'loading') ? 'disabled' : ''}>${icon('spark', 16)} ${esc(t('qa.aiBtn'))}</button></div></form><div id="qa-preview">${quickPreview()}</div>`,
        `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" id="sheet-save" data-act="save" ${saveDisabled ? 'disabled' : ''}>${icon('check', 16)} ${esc(saveLabel)}</button>`,
        'tall qa-sheet',
      );
    } else if (sh.type === 'habitform') {
      html = sheetFrame(t(S.draft.mode === 'edit' ? 'f.editTitle' : 'f.newTitle'), `<form id="form-habit"><div id="form-region">${formHTML(S.draft)}</div></form>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="save">${icon('check', 16)} ${esc(t('a.save'))}</button>`, 'tall');
    } else if (sh.type === 'projectform') {
      html = sheetFrame(t(S.projectDraft.mode === 'edit' ? 'pr.edit' : 'pr.new'), `<form id="form-project"><div id="proj-form-region">${projectFormHTML(S.projectDraft)}</div></form>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="save">${icon('check', 16)} ${esc(t('a.save'))}</button>`, 'tall');
    } else if (sh.type === 'linkform') {
      html = sheetFrame(t('lk.edit'), `<form id="form-link" novalidate><div class="field"><label class="lbl" for="lf-url">${esc(t('lk.url'))}</label><input id="lf-url" class="inp" type="url" dir="ltr" inputmode="url" maxlength="1000" data-lkf="url" value="${esc(S.linkDraft.url)}" placeholder="${esc(t('lk.urlPh'))}"></div><div class="field"><label class="lbl" for="lf-title">${esc(t('lk.title'))}</label><input id="lf-title" class="inp" dir="auto" maxlength="120" data-lkf="title" value="${esc(S.linkDraft.title)}" placeholder="${esc(t('lk.titlePh'))}"></div><p class="form-err" id="form-err" role="alert"></p></form>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="save">${icon('check', 16)} ${esc(t('a.save'))}</button>`);
    } else if (sh.type === 'day') html = daySheet(sh);
    else if (sh.type === 'overall') html = overallSheet(sh);
    else if (sh.type === 'levelup') html = levelUpSheet(sh);
    else if (sh.type === 'rank-preview') html = rankPreviewSheet(sh);
    else if (sh.type === 'confirm') { const h = App.habit(sh.hid); html = sheetFrame(t('a.archiveQ', { name: h ? h.name : '' }), `<p class="muted">${esc(t('a.archiveD'))}</p>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn danger" data-act="confirm-archive">${icon('archive', 16)} ${esc(t('a.archive'))}</button>`); }
    else if (sh.type === 'confirm-freeze') { const h = App.habit(sh.hid); html = sheetFrame(t('a.freezeQ', { name: h ? h.name : '' }), `<p class="muted">${esc(t('a.freezeD'))}</p>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary frost-solid" data-act="confirm-freeze">${icon('snowflake', 16)} ${esc(t('a.freeze'))}</button>`); }
    else if (sh.type === 'confirm-delhabit') { const h = App.habit(sh.hid); html = sheetFrame(t('a.deleteQ', { name: h ? h.name : '' }), `<p class="muted">${esc(t('a.deleteD'))}</p>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn danger" data-act="confirm-delhabit">${icon('trash', 16)} ${esc(t('a.delete'))}</button>`); }
    else if (sh.type === 'confirm-delproj') { const pr = App.project(sh.pid); html = sheetFrame(t('pr.deleteQ', { name: pr ? pr.title : '' }), `<p class="muted">${esc(t('pr.deleteD'))}</p>`, `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn danger" data-act="confirm-delproj">${icon('x', 16)} ${esc(t('pr.delete'))}</button>`); }
    else if (sh.type === 'more') html = sheetFrame(t('nav.more'), `<div class="morelist">${[['links', 'link'], ['dhikr', 'tasbeeh'], ['together', 'users'], ['analytics', 'chart'], ['achievements', 'award'], ['profile', 'sliders']].map(([k, ic]) => `<button class="more-i" data-act="nav" data-v="${k}">${icon(ic, 20)}<span>${esc(t('nav.' + k))}</span>${icon(S.lang === 'ar' ? 'left' : 'right', 16)}</button>`).join('')}</div>`, '');
    else if (sh.type === 'sb-pick') html = sheetFrame('اختر الذكر', window.DV.renderPickSheet(S.dhikr), '', 'tall sb-rtl', true);
    else if (sh.type === 'sb-target') html = sheetFrame('تحديد هدف الذكر', window.DV.renderTargetSheet(S.dhikr), '', 'sb-rtl', true);
    else if (sh.type === 'sb-daily-target') html = sheetFrame('الهدف اليومي للتسبيح', window.DV.renderDailyTargetSheet(S.dhikr), '', 'sb-rtl', true);
    else if (sh.type === 'sb-reset') html = sheetFrame('تصفير العداد؟', '<p class="muted sb-sheet-rtl">سيتم تصفير العداد الحالي مع الاحتفاظ بالإجمالي اليومي.</p>', '<button class="btn ghost" data-act="close">إلغاء</button><button class="btn danger" data-act="sb-reset-confirm">تصفير</button>', 'sb-rtl', true);
    else if (sh.type === 'sb-history') html = sheetFrame('الإحصائيات', window.DV.renderHistorySheet(S.dhikr, App.today(), sh.resetItemId || null), '', 'tall sb-rtl', true);
    else if (sh.type === 'tg-create') html = sheetFrame(t('tg.createTitle'), window.TV.createSheetHTML(sh), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-create">${icon('check', 16)} ${esc(t('a.create'))}</button>`, 'tall');
    else if (sh.type === 'tg-join') html = sheetFrame(t('tg.joinTitle'), window.TV.joinSheetHTML(sh), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-join" ${sh.invitation ? '' : 'disabled'}>${icon('check', 16)} ${esc(t('tg.joinConfirm'))}</button>`);
    else if (sh.type === 'tg-restpass') html = sheetFrame(t('tg.rpTitle'), window.TV.restPassSheetHTML(), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-restpass">${icon('shield', 16)} ${esc(t('tg.rpUse'))}</button>`);
    else if (sh.type === 'tg-boss-edit') html = sheetFrame(t('tg.customBoss'), window.TV.bossEditSheetHTML(sh), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-boss-edit">${icon('check', 16)} ${esc(t('a.save'))}</button>`);
    else if (sh.type === 'tg-boss-celebrate') html = sheetFrame(t('tg.bossDefeated'), window.TV.bossCelebrateSheetHTML(sh), `<button class="btn primary" data-act="close">${esc(t('a.continue'))}</button>`);
    else if (sh.type === 'tg-privacy') html = sheetFrame(t('tg.privacyTitle'), window.TV.privacySheetHTML(), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-privacy">${icon('check', 16)} ${esc(t('a.save'))}</button>`);
    else if (sh.type === 'tg-cheer') html = sheetFrame(t('tg.lbCheer'), window.TV.cheerSheetHTML(sh), `<button class="btn ghost" data-act="close">${esc(t('a.close'))}</button>`);
    else if (sh.type === 'tg-pledge-edit') html = sheetFrame(t('tg.pledgeEdit'), window.TV.pledgeEditSheetHTML(sh), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-pledge-edit">${icon('check', 16)} ${esc(t('a.save'))}</button>`);
    else if (sh.type === 'tg-rematch') html = sheetFrame(t('tg.rematchBtn'), window.TV.rematchSheetHTML(sh), `<button class="btn ghost" data-act="close">${esc(t('a.cancel'))}</button><button class="btn primary" data-act="tg-submit-rematch">${icon('repeat', 16)} ${esc(t('tg.rematchBtn'))}</button>`);
    const isSameSheet = refresh && V._sheetType === sh.type && !!host.querySelector('.sheet');
    if (isSameSheet) {
      const tmp = document.createElement('div'); tmp.innerHTML = html;
      morphChildren(host, tmp);
    } else {
      host.innerHTML = html;
    }
    V._sheetType = sh.type;
    host.className = 'on' + (sh.type === 'levelup' || sh.type === 'rank-preview' ? ' lvl' : '');
    document.body.classList.add('noscroll');
    if (!isSameSheet && window.LUMotion) window.LUMotion.animateSheetOpen(host, sh.type);
    const nb = host.querySelector('.sheet-body'); if (nb && keep) nb.scrollTop = st;
    if (!keep || sh.type === 'quickadd' && !host.dataset.f) { const f = host.querySelector('#qa-text') || host.querySelector('input,button.btn'); if (f && (sh.type === 'quickadd' || sh.type === 'habitform')) f.focus({ preventScroll: true }); }
  };
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !S.sheet) return;
    const f = [...document.querySelectorAll('#overlay .sheet button:not([disabled]), #overlay .sheet input:not([disabled]), #overlay .sheet select')].filter((x) => x.offsetParent !== null); if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  V.renderToasts = function () {
    const el = $('#toasts'); if (!el) return;
    const prevIds = new Set([...el.querySelectorAll('.toast[data-tid]')].map((x) => x.dataset.tid));
    const tmp = document.createElement('div');
    tmp.innerHTML = S.toasts.map((x) => `<div class="toast ${x.kind}" data-tid="${esc(x.id)}" role="${x.kind === 'error' ? 'alert' : 'status'}">${x.kind === 'win' ? icon('bolt', 16) : x.kind === 'error' ? icon('info', 16) : icon('check', 16)}<span>${esc(x.msg)}</span></div>`).join('');
    morphChildren(el, tmp);
    if (window.LUMotion) window.LUMotion.animateToasts(el, prevIds);
  };
})();
