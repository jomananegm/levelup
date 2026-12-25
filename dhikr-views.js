/* Arabic-only RTL views for Adhkar Categories Hub, Dhikr Reader, and Standalone Sabhah. */
(function () {
  'use strict';

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtAr = (n) => new Intl.NumberFormat('ar-EG-u-nu-latn').format(Number(n) || 0);
  const isQuranic = (txt) => /۝/.test(String(txt || ''));
  const isQuranIntro = (line) => !/۝/.test(line) && /^(?:أَعُوذُ\s+بِاللَّهِ|بِسْمِ\s+اللَّهِ)/.test(line.trim());
  function formatDhikrText(txt) {
    const raw = String(txt || '');
    if (!isQuranic(raw)) return raw.split('\n').map((line) => esc(line)).join('<br>');
    const lines = raw.split('\n');
    let out = '';
    let verseBuf = [];
    const flushVerses = () => {
      if (verseBuf.length) {
        if (out && !out.endsWith('</span>\n')) out += '<br>';
        out += esc(verseBuf.join(' '));
        verseBuf = [];
      }
    };
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        flushVerses();
        out += '<span class="dk-q-gap" aria-hidden="true"></span>\n';
      } else if (isQuranIntro(trimmed)) {
        flushVerses();
        out += `<span class="dk-q-intro">${esc(trimmed)}</span>\n`;
      } else {
        verseBuf.push(trimmed);
      }
    }
    flushVerses();
    return out;
  }

  function counterRingSVG(count, target, size, key) {
    const stroke = 7;
    const r = (size - stroke) / 2 - 2.5;
    const C = 2 * Math.PI * r;
    const pct = target > 0 ? Math.min(1, Math.max(0, count / target)) : 0;
    const idAttr = key ? ` id="dk-ring-svg-${esc(key)}"` : '';
    return `<svg${idAttr} class="dk-ring-svg" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="dk-ring-track" stroke-width="${stroke}"/>
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" class="dk-ring-prog" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>
    </svg>`;
  }

  function renderHub(dhikrState, today) {
    const D = window.DHIKR;
    const icon = window.icon;
    const stats = D.sabhahStats(dhikrState, today);
    const lp = dhikrState.lastPosition;
    let resumeHTML = '';
    if (lp && lp.sectionKey && lp.date === today) {
      const sec = D.getSection(lp.sectionKey);
      const prog = sec ? D.getSectionProgress(dhikrState, lp.sectionKey, today) : null;
      if (sec && prog && !prog.completedSection && prog.doneCount < prog.total) {
        resumeHTML = `<button class="dk-resume" data-act="dk-open" data-sec="${esc(sec.key)}" aria-label="استكمال ${esc(sec.section_name)}">
          <span class="dk-resume-ic">${icon(sec.icon, 20)}</span>
          <span class="dk-resume-txt"><b>متابعة من حيث توقفت: ${esc(sec.section_name)}</b><small>الموضع ${fmtAr(prog.index + 1)} من ${fmtAr(prog.total)}</small></span>
          <span class="dk-resume-go">${icon('left', 18)}</span>
        </button>`;
      }
    }

    const HUB_ORDER = ['morning', 'evening', 'wake', 'sleep', 'after_prayer'];
    const orderedSections = [...D.SECTIONS].sort((a, b) => {
      const ia = HUB_ORDER.indexOf(a.key);
      const ib = HUB_ORDER.indexOf(b.key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
    const sectionCards = orderedSections.map((sec) => {
      const prog = D.getSectionProgress(dhikrState, sec.key, today);
      const pct = prog.total > 0 ? Math.round((prog.doneCount / prog.total) * 100) : 0;
      const done = prog.completedSection || (prog.total > 0 && prog.doneCount >= prog.total);
      const badge = done
        ? `<span class="dk-card-badge done">${icon('check', 13)} مكتمل</span>`
        : prog.doneCount > 0
          ? `<span class="dk-card-badge">${fmtAr(prog.doneCount)}/${fmtAr(prog.total)}</span>`
          : `<span class="dk-card-badge">${fmtAr(sec.items_count)}</span>`;
      return `<button class="dk-card" style="--dkc:${esc(sec.color)}" data-act="dk-open" data-sec="${esc(sec.key)}">
        <div class="dk-card-top"><span class="dk-card-ic">${icon(sec.icon, 26)}</span>${badge}</div>
        <div class="dk-card-body"><h2>${esc(sec.section_name)}</h2><small>${fmtAr(sec.items_count)} ${sec.items_count >= 3 && sec.items_count <= 10 ? 'أذكار' : 'ذكرًا'}</small></div>
        <div class="dk-card-bar"><i style="width:${pct}%"></i></div>
      </button>`;
    }).join('');

    const sbBadge = stats.dailyGoalReached
      ? `<span class="dk-card-badge done" dir="ltr">${icon('check', 13)} ${fmtAr(stats.todayTotal)}/${fmtAr(stats.dailyTarget)}</span>`
      : `<span class="dk-card-badge" dir="ltr">${fmtAr(stats.todayTotal)}/${fmtAr(stats.dailyTarget)}</span>`;
    const sbSub = stats.dailyGoalReached
      ? `تم الهدف اليومي (${fmtAr(stats.dailyTarget)})`
      : `الهدف اليومي: ${fmtAr(stats.dailyTarget)} تسبيحة`;
    const sabhahCard = `<button class="dk-card sabhah" style="--dkc:#438000" data-act="dk-open" data-sec="sabhah">
      <div class="dk-card-top"><span class="dk-card-ic">${icon('tasbeeh', 26)}</span>${sbBadge}</div>
      <div class="dk-card-body"><h2>السبحة الإلكترونية</h2><small>${sbSub}</small></div>
      <div class="dk-card-bar"><i style="width:${stats.dailyPct.toFixed(1)}%"></i></div>
    </button>`;

    return `<div class="dk-root dk-hub" dir="rtl" lang="ar">
      <header class="dk-hub-head">
        <div><h1>السبحة والأذكار</h1><p>اختر قسم الأذكار أو افتح السبحة الإلكترونية</p></div>
      </header>
      ${resumeHTML}
      <section class="dk-grid" aria-label="أقسام الأذكار">${sectionCards}${sabhahCard}</section>
    </div>`;
  }

  function applyFitVars(box, fs, bounds) {
    const t = bounds.maxFs > bounds.minFs ? Math.max(0, Math.min(1, (fs - bounds.minFs) / (bounds.maxFs - bounds.minFs))) : 1;
    const lh = bounds.minLh + t * (bounds.maxLh - bounds.minLh);
    const vfs = Math.max(11, Math.min(20, fs * 0.76));
    const vmt = Math.max(5, Math.round(bounds.vGap * (0.45 + 0.55 * t)));
    box.style.setProperty('--dk-fs', fs.toFixed(2) + 'px');
    box.style.setProperty('--dk-lh', lh.toFixed(3));
    box.style.setProperty('--dk-vfs', vfs.toFixed(2) + 'px');
    box.style.setProperty('--dk-vmt', vmt + 'px');
  }

  function fitReaderLayout() {
    const reader = document.querySelector('.dk-reader');
    const box = document.getElementById('dk-text-box');
    const inner = document.getElementById('dk-text-inner');
    const textEl = inner ? inner.querySelector('.dk-text') : null;
    if (!reader || !box || !inner || !textEl) return;

    const availH = box.clientHeight;
    const availW = box.clientWidth;
    if (availH <= 0 || availW <= 0) return;

    const virtueEl = inner.querySelector('.dk-virtue');
    const rawText = (textEl.textContent || '').trim();
    const rawVirtue = virtueEl ? (virtueEl.textContent || '').trim() : '';
    const lineCount = textEl.innerHTML.split(/<br\s*\/?>|dk-q-intro|dk-q-gap/i).length;
    const isQuran = textEl.classList.contains('quran');

    reader.removeAttribute('data-compact');
    const bounds = window.DHIKR.computeFitBounds({
      textLen: rawText.length,
      virtueLen: rawVirtue.length,
      lineCount,
      isQuran,
      viewportW: window.innerWidth,
      viewportH: window.innerHeight,
    });

    const fits = () => inner.scrollHeight <= box.clientHeight - 2 && inner.scrollWidth <= box.clientWidth + 2;

    applyFitVars(box, bounds.maxFs, bounds);
    if (fits()) return;

    let lo = bounds.minFs;
    let hi = bounds.maxFs;
    let best = lo;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) / 2;
      applyFitVars(box, mid, bounds);
      if (fits()) { best = mid; lo = mid; }
      else { hi = mid; }
    }
    applyFitVars(box, best, bounds);
    if (fits()) return;

    reader.setAttribute('data-compact', '1');
    const emergencyBounds = {
      maxFs: best,
      minFs: 9.5,
      maxLh: bounds.minLh,
      minLh: 1.22,
      vGap: 5,
    };
    let eLo = emergencyBounds.minFs;
    let eHi = emergencyBounds.maxFs;
    let eBest = eLo;
    for (let i = 0; i < 10; i++) {
      const mid = (eLo + eHi) / 2;
      applyFitVars(box, mid, emergencyBounds);
      if (fits()) { eBest = mid; eLo = mid; }
      else { eHi = mid; }
    }
    applyFitVars(box, eBest, emergencyBounds);
  }

  function renderReader(dhikrState, sectionKey, today, uiState) {
    const D = window.DHIKR;
    const icon = window.icon;
    const sec = D.getSection(sectionKey);
    if (!sec) return renderHub(dhikrState, today);

    const prog = D.getSectionProgress(dhikrState, sectionKey, today);
    const total = sec.items.length;
    const idx = prog.index;
    const item = sec.items[idx] || sec.items[0];
    const theme = (dhikrState.prefs && dhikrState.prefs.readerTheme) || 'dark';
    const soundOn = !!(dhikrState.prefs && dhikrState.prefs.sound);
    const vibOn = !!(dhikrState.prefs && dhikrState.prefs.vibration);
    const currentPos = prog.completedSection ? total : idx + 1;
    const barPct = total > 0 ? Math.min(100, (currentPos / total) * 100) : 0;
    const themeIcon = theme === 'dark' ? 'sun' : 'moon';

    const headerHTML = `<header class="dk-header">
      <h1 class="dk-title">${esc(sec.section_name)}</h1>
      <div class="dk-h-acts">
        <button type="button" class="dk-h-btn${soundOn ? ' active' : ''}" data-act="sb-sound" data-no-tap="1" aria-pressed="${soundOn}" aria-label="${soundOn ? 'كتم الصوت' : 'تفعيل الصوت'}">${icon(soundOn ? 'volume' : 'volumeOff', 19)}</button>
        <button type="button" class="dk-h-btn${vibOn ? ' active' : ''}" data-act="sb-vib" data-no-tap="1" aria-pressed="${vibOn}" aria-label="${vibOn ? 'إيقاف الاهتزاز' : 'تفعيل الاهتزاز'}">${icon('vibrate', 19)}</button>
        <button type="button" class="dk-h-btn" data-act="dk-theme" data-no-tap="1" aria-label="تغيير المظهر">${icon(themeIcon, 19)}</button>
        <button type="button" class="dk-h-btn" data-act="dk-back" data-no-tap="1" aria-label="الرجوع إلى الأقسام">${icon('left', 21)}</button>
      </div>
    </header>
    <div class="dk-prog-wrap" aria-label="التقدم في القسم">
      <div class="dk-prog-track"><div class="dk-prog-fill" style="width:${barPct}%"></div></div>
      <span class="dk-prog-num" dir="ltr">${fmtAr(total)}/${fmtAr(currentPos)}</span>
    </div>`;

    if (prog.completedSection) {
      return `<div class="dk-root dk-reader" dir="rtl" lang="ar" data-dk-theme="${esc(theme)}" data-sec="${esc(sectionKey)}">
        ${headerHTML}
        <div class="dk-complete" data-dk-stage="1">
          <div class="dk-complete-badge">${icon('check', 42)}</div>
          <h2>تقبّل الله ذكرك</h2>
          <p>أتممت ${esc(sec.section_name)} (${fmtAr(total)}/${fmtAr(total)})</p>
          <div class="dk-complete-acts">
            <button type="button" class="dk-complete-cta" data-act="dk-back" data-no-tap="1">العودة إلى الأقسام</button>
            <button type="button" class="dk-ghost-btn" data-act="dk-reset-sec" data-sec="${esc(sectionKey)}" data-no-tap="1">إعادة قراءة القسم</button>
          </div>
        </div>
      </div>`;
    }

    const itemProg = D.getItemProgress(dhikrState, sectionKey, item, today);
    const hasVirtue = !!(item.virtue_ar_as_shown && String(item.virtue_ar_as_shown).trim());
    const textClass = isQuranic(item.text_ar) ? 'dk-text quran' : 'dk-text';
    const slideClass = uiState && uiState.slideDir ? ' slide-' + uiState.slideDir : '';

    return `<div class="dk-root dk-reader" dir="rtl" lang="ar" data-dk-theme="${esc(theme)}" data-sec="${esc(sectionKey)}" data-idx="${idx}">
      ${headerHTML}
      <div class="dk-stage${slideClass}" data-dk-stage="1" data-testid="dk-reader-stage">
        <div class="dk-main-col">
          <div class="dk-text-box" id="dk-text-box">
            <div class="dk-text-inner" id="dk-text-inner">
              <div class="${textClass}" data-testid="dk-text">${formatDhikrText(item.text_ar)}</div>
              ${hasVirtue ? `<div class="dk-virtue" data-testid="dk-virtue">${esc(item.virtue_ar_as_shown)}</div>` : ''}
            </div>
          </div>
        </div>
        <div class="dk-foot">
          <div class="dk-counter-row">
            <span class="dk-count-lbl" data-testid="dk-target-label">${esc(item.count_as_shown)}</span>
            <div class="dk-counter-center">
              <button type="button" class="dk-circle-btn${itemProg.done ? ' done' : ''}" data-dk-count="1" data-testid="dk-circle-counter" aria-label="عداد الذكر ${fmtAr(itemProg.count)} من ${fmtAr(itemProg.target)}">
                ${counterRingSVG(itemProg.count, itemProg.target, 128, item.id)}
                <span class="dk-circle-val">${fmtAr(itemProg.count)}</span>
              </button>
            </div>
            <span class="dk-counter-spacer" aria-hidden="true"></span>
          </div>
          <div class="dk-nav-row" data-no-tap="1">
            <button type="button" class="dk-nav-btn" data-act="dk-prev" data-no-tap="1" ${idx === 0 ? 'disabled' : ''} aria-label="الذكر السابق">${icon('right', 16)} السابق</button>
            <button type="button" class="dk-nav-btn" data-act="dk-next" data-no-tap="1" aria-label="الذكر التالي">${idx === total - 1 ? 'إنهاء القسم' : 'التالي'} ${icon('left', 16)}</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderSabhah(dhikrState, today, uiState) {
    const D = window.DHIKR;
    const icon = window.icon;
    const sb = dhikrState.sabhah;
    const stats = D.sabhahStats(dhikrState, today);
    const theme = (dhikrState.prefs && dhikrState.prefs.readerTheme) || 'dark';
    const soundOn = !!(dhikrState.prefs && dhikrState.prefs.sound);
    const vibOn = !!(dhikrState.prefs && dhikrState.prefs.vibration);
    const themeIcon = theme === 'dark' ? 'sun' : 'moon';
    const pct = sb.target > 0 ? Math.min(100, (sb.count / sb.target) * 100) : 0;
    const reached = sb.count >= sb.target;

    return `<div class="dk-root dk-reader dk-sabhah" dir="rtl" lang="ar" data-dk-theme="${esc(theme)}">
      <header class="dk-header">
        <h1 class="dk-title">السبحة الإلكترونية</h1>
        <div class="dk-h-acts">
          <button type="button" class="dk-h-btn" data-act="sb-history" data-no-tap="1" aria-label="إحصائيات التسبيح">${icon('clock', 19)}</button>
          <button type="button" class="dk-h-btn${soundOn ? ' active' : ''}" data-act="sb-sound" data-no-tap="1" aria-pressed="${soundOn}" aria-label="${soundOn ? 'كتم الصوت' : 'تفعيل الصوت'}">${icon(soundOn ? 'volume' : 'volumeOff', 19)}</button>
          <button type="button" class="dk-h-btn${vibOn ? ' active' : ''}" data-act="sb-vib" data-no-tap="1" aria-pressed="${vibOn}" aria-label="${vibOn ? 'إيقاف الاهتزاز' : 'تفعيل الاهتزاز'}">${icon('vibrate', 19)}</button>
          <button type="button" class="dk-h-btn" data-act="dk-theme" data-no-tap="1" aria-label="تغيير المظهر">${icon(themeIcon, 19)}</button>
          <button type="button" class="dk-h-btn" data-act="dk-back" data-no-tap="1" aria-label="الرجوع إلى الأقسام">${icon('left', 21)}</button>
        </div>
      </header>
      <div class="dk-prog-wrap sb-daily-wrap${stats.dailyGoalReached ? ' done' : ''}" data-no-tap="1" aria-label="تقدم الهدف اليومي للتسبيح">
        <button type="button" class="sb-daily-lbl" data-act="sb-daily-target" data-no-tap="1" aria-label="تعديل الهدف اليومي (${fmtAr(stats.dailyTarget)})">
          ${icon(stats.dailyGoalReached ? 'check' : 'target', 14)}
          <span>الهدف اليومي</span>
        </button>
        <div class="dk-prog-track"><div class="dk-prog-fill" style="width:${stats.dailyPct.toFixed(2)}%"></div></div>
        <span class="dk-prog-num sb-daily-num" dir="ltr" data-testid="sb-daily-num">${fmtAr(stats.todayTotal)} / ${fmtAr(stats.dailyTarget)}</span>
      </div>
      <div class="dk-stage" data-dk-stage="sabhah" data-testid="sb-stage">
        <div class="dk-main-col">
          <div class="sb-top-bar" data-no-tap="1">
            <button type="button" class="sb-chip" data-act="sb-pick" data-no-tap="1">${icon('book', 15)} تغيير الذكر</button>
            <button type="button" class="sb-chip" data-act="sb-target" data-no-tap="1">${icon('target', 15)} هدف الذكر: ${fmtAr(sb.target)}</button>
          </div>
          <div class="dk-text-box sb-text-box" id="dk-text-box">
            <div class="dk-text-inner" id="dk-text-inner">
              <div class="dk-text sb-text" data-testid="sb-text">${formatDhikrText(sb.text)}</div>
            </div>
          </div>
          <div class="sb-totals" data-no-tap="1">
            <span>${stats.dailyGoalReached ? '<b class="sb-goal-ok">تم الهدف اليومي</b>' : `المتبقي اليوم: <b>${fmtAr(stats.dailyRemaining)}</b>`}</span>
          </div>
        </div>
        <div class="dk-foot">
          <div class="dk-counter-center sb-ring-box">
            <button type="button" class="dk-circle-btn lg${reached ? ' done' : ''}" data-dk-count="1" data-testid="sb-circle-counter" aria-label="عداد السبحة ${fmtAr(sb.count)} من ${fmtAr(sb.target)}">
              ${counterRingSVG(sb.count, sb.target, 148, 'sb-' + (sb.selectedId || 'free'))}
              <span class="dk-circle-val lg">${fmtAr(sb.count)}</span>
            </button>
          </div>
          <div class="dk-nav-row" data-no-tap="1">
            <button type="button" class="dk-nav-btn" data-act="sb-undo" data-no-tap="1" ${sb.count === 0 ? 'disabled' : ''}>${icon('undo', 16)} تراجع</button>
            <button type="button" class="dk-nav-btn danger" data-act="sb-reset-ask" data-no-tap="1" ${sb.count === 0 ? 'disabled' : ''}>${icon('x', 16)} تصفير</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  function renderPickSheet(dhikrState) {
    const D = window.DHIKR;
    const presets = D.getSabhahPresets();
    const curId = dhikrState.sabhah.selectedId;
    const presetHTML = presets.map((p) => `<button type="button" class="sb-pick-item${curId === p.id ? ' on' : ''}" data-act="sb-select-item" data-id="${esc(p.id)}">
      <div class="sb-pick-txt">${esc(p.text_ar)}</div>
      <span class="dk-card-badge">${esc(p.count_as_shown)}</span>
    </button>`).join('');
    const groupsHTML = D.SECTIONS.map((sec) => `<details class="sb-group">
      <summary>${esc(sec.section_name)} (${fmtAr(sec.items.length)})</summary>
      <div class="sb-group-list">${sec.items.map((it) => `<button type="button" class="sb-pick-item${curId === it.id ? ' on' : ''}" data-act="sb-select-item" data-id="${esc(it.id)}">
        <div class="sb-pick-txt">${esc(it.text_ar)}</div>
        <span class="dk-card-badge">${esc(it.count_as_shown)}</span>
      </button>`).join('')}</div>
    </details>`).join('');
    return `<div dir="rtl" lang="ar" class="sb-sheet-rtl">
      <p class="muted sm" style="margin-bottom:10px">أذكار التسبيح الشائعة من قاعدة الأذكار</p>
      <div class="sb-pick-list">${presetHTML}</div>
      <p class="muted sm" style="margin:14px 0 8px">أو اختر من جميع أقسام الأذكار</p>
      ${groupsHTML}
    </div>`;
  }

  function renderTargetSheet(dhikrState) {
    const cur = dhikrState.sabhah.target;
    const opts = [7, 10, 33, 34, 100, 300, 1000];
    return `<div dir="rtl" lang="ar" class="sb-sheet-rtl">
      <div class="chips" style="margin-bottom:16px">${opts.map((n) => `<button type="button" class="pill${cur === n ? ' on' : ''}" data-act="sb-set-target" data-n="${n}">${fmtAr(n)}</button>`).join('')}</div>
      <form id="sb-target-form">
        <label class="lbl" for="sb-custom-target">هدف مخصص</label>
        <div style="display:flex;gap:8px">
          <input id="sb-custom-target" class="inp" type="number" min="1" max="10000" value="${cur}" required>
          <button class="btn primary" type="submit">حفظ</button>
        </div>
      </form>
    </div>`;
  }

  function renderDailyTargetSheet(dhikrState) {
    const cur = dhikrState.sabhah.dailyTarget || 1000;
    const opts = [100, 300, 500, 1000, 1500, 2000, 3000];
    return `<div dir="rtl" lang="ar" class="sb-sheet-rtl">
      <p class="muted sm" style="margin-bottom:12px">يحسب جميع تسبيحاتك اليومية مهما تغيّر الذكر ويتجدد كل يوم تلقائيًا.</p>
      <div class="chips" style="margin-bottom:16px">${opts.map((n) => `<button type="button" class="pill${cur === n ? ' on' : ''}" data-act="sb-set-daily-target" data-n="${n}">${fmtAr(n)}</button>`).join('')}</div>
      <form id="sb-daily-target-form">
        <label class="lbl" for="sb-custom-daily-target">هدف يومي مخصص</label>
        <div style="display:flex;gap:8px">
          <input id="sb-custom-daily-target" class="inp" type="number" min="1" max="100000" value="${cur}" required>
          <button class="btn primary" type="submit">حفظ</button>
        </div>
      </form>
    </div>`;
  }

  function renderHistorySheet(dhikrState, today, resetItemId) {
    const D = window.DHIKR;
    const icon = window.icon;
    const stats = D.sabhahStats(dhikrState, today);
    const items = D.sabhahItemStats(dhikrState, today);

    const itemCards = items.map((it) => {
      const canReset = it.today > 0 || it.month > 0 || it.year > 0 || it.lifetime > 0;
      const isPicking = resetItemId === it.itemId;
      const resetBar = isPicking ? `<div class="sb-item-reset-bar" data-testid="sb-item-reset-bar">
        <div class="sb-item-reset-top">
          <span class="sb-item-reset-lbl">اختر مدة التصفير</span>
          <button type="button" class="sb-reset-cancel" data-act="sb-item-reset-cancel">إلغاء</button>
        </div>
        <div class="sb-item-reset-opts">
          <button type="button" class="sb-reset-opt" data-act="sb-item-reset" data-id="${esc(it.itemId)}" data-scope="day" ${it.today <= 0 ? 'disabled' : ''}><span>اليوم</span><b>${fmtAr(it.today)}</b></button>
          <button type="button" class="sb-reset-opt" data-act="sb-item-reset" data-id="${esc(it.itemId)}" data-scope="month" ${it.month <= 0 ? 'disabled' : ''}><span>الشهر</span><b>${fmtAr(it.month)}</b></button>
          <button type="button" class="sb-reset-opt" data-act="sb-item-reset" data-id="${esc(it.itemId)}" data-scope="year" ${it.year <= 0 ? 'disabled' : ''}><span>السنة</span><b>${fmtAr(it.year)}</b></button>
          <button type="button" class="sb-reset-opt all" data-act="sb-item-reset" data-id="${esc(it.itemId)}" data-scope="all" ${it.lifetime <= 0 ? 'disabled' : ''}><span>الإجمالي</span><b>${fmtAr(it.lifetime)}</b></button>
        </div>
      </div>` : '';
      return `<div class="sb-item-stat${it.isCurrent ? ' on' : ''}" data-testid="sb-item-stat" data-item-id="${esc(it.itemId)}">
        <div class="sb-item-stat-head">
          <div class="sb-item-stat-txt">${esc(it.text)}</div>
          <div class="sb-item-head-acts">
            ${it.isCurrent ? '<span class="dk-card-badge done">الحالي</span>' : ''}
            <button type="button" class="sb-item-reset${isPicking ? ' on' : ''}" data-act="sb-item-reset-ask" data-id="${esc(it.itemId)}" ${canReset ? '' : 'disabled'} aria-expanded="${isPicking}" aria-label="تصفير إحصائيات ${esc(it.text)}">${icon('undo', 13)} <span>تصفير</span></button>
          </div>
        </div>
        <div class="sb-item-stat-metrics four">
          <div><small>اليوم</small><b>${fmtAr(it.today)}</b></div>
          <div><small>الشهر</small><b>${fmtAr(it.month)}</b></div>
          <div><small>السنة</small><b>${fmtAr(it.year)}</b></div>
          <div><small>الإجمالي</small><b>${fmtAr(it.lifetime)}</b></div>
        </div>
        ${resetBar}
      </div>`;
    }).join('');

    const statsPanel = `<div data-testid="sb-stats-panel">
      <div class="sb-stats-grid four">
        <div class="sb-stat"><small>اليوم</small><b>${fmtAr(stats.todayTotal)}</b></div>
        <div class="sb-stat"><small>الشهر</small><b>${fmtAr(stats.monthTotal)}</b></div>
        <div class="sb-stat"><small>السنة</small><b>${fmtAr(stats.yearTotal)}</b></div>
        <div class="sb-stat hi"><small>الإجمالي</small><b>${fmtAr(stats.allTimeTotal)}</b></div>
      </div>
      <div class="sb-sec-head"><p class="sb-sec-lbl">إحصائيات كل ذكر</p><span class="sb-sec-cnt">${fmtAr(items.length)}</span></div>
      <div class="sb-item-stats-list">${itemCards}</div>
    </div>`;

    return `<div dir="rtl" lang="ar" class="sb-sheet-rtl">
      <div class="sb-daily-card${stats.dailyGoalReached ? ' done' : ''}">
        <div class="sb-daily-card-head">
          <span class="sb-daily-title">${icon(stats.dailyGoalReached ? 'check' : 'target', 15)}<span>الهدف اليومي</span></span>
          <b dir="ltr">${fmtAr(stats.todayTotal)} / ${fmtAr(stats.dailyTarget)}</b>
        </div>
        <div class="dk-prog-track"><div class="dk-prog-fill" style="width:${stats.dailyPct.toFixed(1)}%"></div></div>
      </div>
      ${statsPanel}
    </div>`;
  }

  window.DV = {
    renderHub,
    renderReader,
    renderSabhah,
    renderPickSheet,
    renderTargetSheet,
    renderDailyTargetSheet,
    renderHistorySheet,
    fitReaderLayout,
  };
})();
