/* LEVEL UP — "Daily Op" game layer.
   Purely visual: XP, streaks and storage are still handled by app.js. Everything here is derived from
   the habit logs, so it syncs wherever the logs sync. */
(function () {
  'use strict';
  const App = window.App, S = App.S, LU = window.LU;
  if (!App || !LU) return;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;

  const STR = {
    ar: {
      today: 'عملية اليوم', hp: 'دروع الهدف', hit: 'اختر مهمة لإطلاق النار', dead: 'تم تدمير الهدف', rest: 'لا توجد عمليات اليوم',
      egg: 'لا يوجد سلاح بعد', eggSub: 'أضف أول عادة لتجهيز ترسانتك', add: 'إضافة عادة', album: 'السجل', chest: 'افتح صندوق الإنزال', board: 'المتصدرين',
      streak: 'سلسلة الانتصارات', bonus: 'إضافي', close: 'إغلاق', beaten: 'أهداف مدمّرة', escaped: 'أفلت', styles: 'نوع الطلقات',
      need: 'دمّر {n}', s0: 'قياسي', s1: 'نيون', s2: 'بلازما', s3: 'ذهبي', sound: 'الصوت', install: 'تثبيت',
      iosHint: 'من زر المشاركة اختر «إضافة إلى الشاشة الرئيسية»', andHint: 'من قائمة المتصفح اختر «إضافة إلى الشاشة الرئيسية»',
      got: 'أضيف إلى السجل', r: ['عادي', 'نادر', 'ملحمي', 'أسطوري'], history: 'آخر 42 يوم', open: 'اضغط على الصندوق', done: 'اكتملت المهمة',
      squad: 'الفريق', mine: 'أرقامي', name: 'اسمك في اللعبة', share: 'انسخ رابط التحدي', copied: 'تم النسخ. أرسله لأصحابك', paste: 'الصق رابط أو كود صديق', addf: 'إضافة', bad: 'الكود غير صحيح',
      week: 'نقاط آخر 7 أيام', kills: 'أهداف', old: 'قديم', you: 'أنت', how: 'كل صديق يرسل لك رابطه، ويتحدث ترتيبه كلما أرسل رابطًا جديدًا.', remove: 'حذف', best: 'أفضل أيامك', none: 'لا توجد نقاط بعد',
    },
    en: {
      today: 'Daily op', hp: 'Target armor', hit: 'Pick a task to open fire', dead: 'Target destroyed', rest: 'No operations today',
      egg: 'No weapon yet', eggSub: 'Add your first habit to build your arsenal', add: 'Add habit', album: 'Log', chest: 'Open the supply drop', board: 'Leaderboard',
      streak: 'Win streak', bonus: 'bonus', close: 'Close', beaten: 'targets destroyed', escaped: 'Escaped', styles: 'Ammo type',
      need: 'Destroy {n}', s0: 'Standard', s1: 'Neon', s2: 'Plasma', s3: 'Gold', sound: 'Sound', install: 'Install',
      iosHint: 'Use Share, then “Add to Home Screen”', andHint: 'Open the browser menu and choose “Add to Home screen”',
      got: 'added to your log', r: ['Common', 'Rare', 'Epic', 'Legendary'], history: 'Last 42 days', open: 'Tap the crate', done: 'Mission complete',
      squad: 'Squad', mine: 'My records', name: 'Your callsign', share: 'Copy challenge link', copied: 'Copied. Send it to your friends', paste: 'Paste a friend\'s link or code', addf: 'Add', bad: 'That code is not valid',
      week: 'XP, last 7 days', kills: 'targets', old: 'stale', you: 'You', how: 'Each friend sends you their link; their rank updates whenever they send a new one.', remove: 'Remove', best: 'Your best days', none: 'No XP yet',
    },
  };
  const L = () => STR[S.lang === 'ar' ? 'ar' : 'en'];

  /* ----------------------------------------------------------------- targets */
  function rng(seed) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const CODES = ['VIPER', 'HYDRA', 'REAPER', 'COBRA', 'PHANTOM', 'RAVEN', 'TITAN', 'NOVA', 'ONYX', 'MAMBA'];
  const ACC = ['#ff2e88', '#ff8a1f', '#22e4ff', '#b6ff3b', '#a86bff'];
  function dna(date) {
    const r = rng('lu-target-' + date);
    const pick = (n) => Math.floor(r() * n);
    const d = { kind: pick(3), acc: ACC[pick(ACC.length)], code: CODES[pick(CODES.length)], num: 1 + pick(99), seed: r() * 10 };
    d.name = () => `${d.code}-${String(d.num).padStart(2, '0')}`;
    return d;
  }
  const poly = (g, pts, fill, stroke) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
  /* An armored war machine: 0 gunship, 1 quad drone, 2 walker. o: {hurt, flash, wreck, silhouette} */
  function drawTarget(g, d, cx, cy, R, t, o) {
    o = o || {};
    const hurt = o.hurt || 0, sil = o.silhouette;
    const acc = sil ? '#3a4056' : o.wreck ? '#555b6e' : d.acc;
    const dark = sil ? '#2a3044' : '#141826', mid = sil ? '#2f364b' : o.wreck ? '#252a37' : '#2b3349', hi = sil ? '#39405a' : '#48536f';
    g.save(); g.translate(cx, cy); g.lineJoin = 'round'; g.lineWidth = Math.max(1, R * 0.025);
    if (o.wreck) g.rotate(0.18);
    const glow = (x, y, rr) => { g.save(); if (!sil && !o.wreck) { g.shadowColor = acc; g.shadowBlur = rr * 4; } g.fillStyle = acc; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.restore(); };
    const rotor = (x, y, len) => { const k = o.wreck || sil ? 0.8 : Math.abs(Math.cos(t * 34 + x)); g.strokeStyle = 'rgba(190,205,240,.55)'; g.lineWidth = R * 0.045; g.beginPath(); g.moveTo(x - len * k, y); g.lineTo(x + len * k, y); g.stroke(); g.lineWidth = Math.max(1, R * 0.025); g.fillStyle = hi; g.fillRect(x - R * 0.035, y, R * 0.07, R * 0.13); };
    if (d.kind === 0) {
      rotor(0, -R * 0.66, R * 1.5);
      poly(g, [[R * 0.45, -R * 0.2], [R * 1.5, -R * 0.32], [R * 1.66, -R * 0.66], [R * 1.78, -R * 0.64], [R * 1.66, -R * 0.08], [R * 0.45, R * 0.16]], mid, hi);
      poly(g, [[-R * 1.15, R * 0.1], [-R * 0.62, -R * 0.42], [R * 0.3, -R * 0.52], [R * 0.72, -R * 0.14], [R * 0.45, R * 0.36], [-R * 0.62, R * 0.44]], mid, hi);
      poly(g, [[-R * 1.02, R * 0.05], [-R * 0.66, -R * 0.29], [-R * 0.26, -R * 0.32], [-R * 0.34, R * 0.05]], acc);
      poly(g, [[-R * 0.1, R * 0.12], [R * 0.66, R * 0.3], [R * 0.56, R * 0.48], [-R * 0.16, R * 0.34]], dark, hi);
      g.strokeStyle = hi; g.beginPath(); g.moveTo(-R * 0.8, R * 0.66); g.lineTo(R * 0.4, R * 0.66); g.moveTo(-R * 0.45, R * 0.4); g.lineTo(-R * 0.55, R * 0.66); g.moveTo(R * 0.15, R * 0.4); g.lineTo(R * 0.24, R * 0.66); g.stroke();
      g.fillStyle = dark; g.fillRect(-R * 1.45, R * 0.24, R * 0.62, R * 0.09); glow(-R * 0.82, R * 0.28, R * 0.09);
      rotor(R * 1.72, -R * 0.66, R * 0.26);
    } else if (d.kind === 1) {
      for (const sx of [-1, 1]) {
        poly(g, [[sx * R * 0.4, -R * 0.14], [sx * R * 1.34, -R * 0.42], [sx * R * 1.38, -R * 0.24], [sx * R * 0.42, R * 0.14]], dark, hi);
        rotor(sx * R * 1.36, -R * 0.56, R * 0.55);
        poly(g, [[sx * R * 1.22, -R * 0.42], [sx * R * 1.5, -R * 0.42], [sx * R * 1.46, -R * 0.16], [sx * R * 1.26, -R * 0.16]], mid, hi);
        g.fillStyle = dark; g.fillRect(sx * R * 0.52 - R * 0.07, R * 0.2, R * 0.14, R * 0.5);
      }
      poly(g, [[-R * 0.72, -R * 0.1], [-R * 0.38, -R * 0.55], [R * 0.38, -R * 0.55], [R * 0.72, -R * 0.1], [R * 0.4, R * 0.44], [-R * 0.4, R * 0.44]], mid, hi);
      poly(g, [[-R * 0.5, -R * 0.2], [R * 0.5, -R * 0.2], [R * 0.36, R * 0.02], [-R * 0.36, R * 0.02]], dark, acc);
      glow(Math.sin(t * 1.7) * R * 0.2, -R * 0.09, R * 0.085);
      g.fillStyle = hi; g.fillRect(-R * 0.1, R * 0.44, R * 0.2, R * 0.2);
    } else {
      const step = o.wreck || sil ? 0 : Math.sin(t * 2) * R * 0.05;
      for (const sx of [-1, 1]) {
        g.strokeStyle = hi; g.lineWidth = R * 0.17; g.beginPath(); g.moveTo(sx * R * 0.42, R * 0.18); g.lineTo(sx * R * 0.95, R * 0.45 + sx * step); g.lineTo(sx * R * 0.72, R * 1.02); g.stroke(); g.lineWidth = Math.max(1, R * 0.025);
        poly(g, [[sx * R * 0.52, R * 0.98], [sx * R * 0.96, R * 0.98], [sx * R * 1.06, R * 1.14], [sx * R * 0.46, R * 1.14]], mid, hi);
        poly(g, [[sx * R * 0.72, -R * 0.42], [sx * R * 1.18, -R * 0.34], [sx * R * 1.18, R * 0.1], [sx * R * 0.72, R * 0.14]], dark, hi);
        g.fillStyle = hi; for (let i = 0; i < 2; i++) g.fillRect(sx > 0 ? R * 1.18 : -R * 1.46, -R * 0.26 + i * R * 0.2, R * 0.28, R * 0.08);
      }
      poly(g, [[-R * 0.74, -R * 0.42], [-R * 0.36, -R * 0.74], [R * 0.36, -R * 0.74], [R * 0.74, -R * 0.42], [R * 0.56, R * 0.3], [-R * 0.56, R * 0.3]], mid, hi);
      poly(g, [[-R * 0.44, -R * 0.46], [R * 0.44, -R * 0.46], [R * 0.3, -R * 0.26], [-R * 0.3, -R * 0.26]], acc);
      glow(0, R * 0.02, R * 0.12);
    }
    if (!sil) {
      // armor damage
      const cr = rng('dmg' + d.seed);
      for (let i = 0; i < Math.round(hurt * 7); i++) {
        const x = (cr() - 0.5) * R * 1.1, y = (cr() - 0.5) * R * 0.6;
        g.fillStyle = 'rgba(5,6,10,.75)'; g.beginPath(); g.arc(x, y, R * 0.075, 0, TAU); g.fill();
        g.strokeStyle = '#ff8a1f'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (cr() - 0.5) * R * 0.5, y + (cr() - 0.5) * R * 0.4); g.stroke();
      }
      if (o.flash > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = o.flash * 0.6; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 0, R * 0.8, R * 0.45, 0, 0, TAU); g.fill(); }
    }
    g.restore();
  }
  /* Night city, painted once per size */
  function paintCity(w, h, dpr) {
    const c = document.createElement('canvas'); c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#070818'); sky.addColorStop(0.45, '#2a0f4a'); sky.addColorStop(0.72, '#8c1d68'); sky.addColorStop(0.9, '#ff6a3d'); sky.addColorStop(1, '#ffb057');
    g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const r = rng('city');
    g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 50; i++) g.fillRect(r() * w, r() * h * 0.4, 1, 1);
    for (const [col, base, tall, lit] of [['#3b1650', 0.9, 0.32, 0.1], ['#140a24', 1, 0.26, 0.22]]) {
      for (let x = -10; x < w;) {
        const bw = 18 + r() * 38, bh = h * (0.08 + r() * tall), top = h * base - bh;
        g.fillStyle = col; g.fillRect(x, top, bw, h - top);
        if (r() < 0.3) g.fillRect(x + bw / 2 - 1, top - 14, 2, 14);
        for (let yy = top + 6; yy < h - 8; yy += 9) for (let xx = x + 4; xx < x + bw - 4; xx += 8) if (r() < lit) { g.fillStyle = r() < 0.5 ? '#ffd166' : '#22e4ff'; g.globalAlpha = 0.65; g.fillRect(xx, yy, 3, 4); g.globalAlpha = 1; }
        x += bw + 2;
      }
    }
    // palm silhouettes
    g.strokeStyle = g.fillStyle = '#07040f'; g.lineCap = 'round';
    for (const [px, ph, lean] of [[w * 0.07, h * 0.48, 10], [w * 0.93, h * 0.38, -12]]) {
      g.lineWidth = 6; g.beginPath(); g.moveTo(px, h); g.quadraticCurveTo(px + lean * 0.2, h - ph * 0.5, px + lean, h - ph); g.stroke();
      for (let i = 0; i < 7; i++) { const a = -Math.PI + (i / 6) * Math.PI, ex = px + lean + Math.cos(a) * 38, ey = h - ph + Math.sin(a) * 18 + 14; g.lineWidth = 4; g.beginPath(); g.moveTo(px + lean, h - ph); g.quadraticCurveTo(px + lean + Math.cos(a) * 24, h - ph + Math.sin(a) * 30, ex, ey); g.stroke(); }
    }
    return c;
  }
  /* Generic weapon silhouettes, one per habit category */
  const GUNS = {
    rifle: '<path d="M2 9h6l2-1h18v2h10v2H28v2h-5l-2 6h-4l1-6h-4l-2 4H8l1-4-7 2z"/>',
    sniper: '<path d="M1 11l9-2h6V5h10v4h2v1h12v1.6H28V13H18l-1 6h-4l1-6H9l-8 4zM18 6.5V9h6V6.5z"/>',
    launcher: '<path d="M2 8h5v1h24l6-2v10l-6-2H24l-1 6h-4v-6h-5v4h-4v-4H7v1H2z"/>',
    smg: '<path d="M7 8h22v2h5v3h-9v2h-4v7h-4v-7h-3l-2 5H8l2-6H7z"/>',
    pistol: '<path d="M9 7h23v6H21l-1 2h-4l-2 7H8l3-9H9z"/>',
    shotgun: '<path d="M2 10h24v-1h13v2H28v1h8v3H24l-3 1-2 4h-5l2-5-5 1-9 3z"/>',
  };
  const CAT_GUN = { fitness: 'shotgun', knowledge: 'sniper', discipline: 'rifle', productivity: 'smg', growth: 'launcher', faith: 'pistol' };
  const gunOf = (h) => CAT_GUN[h.category] || 'rifle';
  const gunSVG = (k) => `<svg class="gun" viewBox="0 0 40 28" aria-hidden="true" fill="currentColor">${GUNS[k]}</svg>`;
  const SV = (p) => `<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${p}</svg>`;
  const UI = {
    on: SV('<path d="M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>'),
    off: SV('<path d="M4 9v6h4l5 4V5L8 9zM16 9l5 6M21 9l-5 6"/>'),
    board: SV('<path d="M5 21v-8h4v8M10 21V4h4v17M15 21v-11h4v11"/>'),
    log: SV('<circle cx="12" cy="12" r="8"/><path d="M12 1v6M12 17v6M1 12h6M17 12h6"/>'),
    install: SV('<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'),
    crate: SV('<path d="M3 8h18v12H3zM3 8l3-4h12l3 4M9 8v12M15 8v12"/>'),
  };

  /* ------------------------------------------------------------- game state */
  function dayPlan(date) {
    const list = App.activeHabits().filter((h) => (!h.startDate || h.startDate <= date || App.entry(h.id, date)) && !LU.isFrozenOn(h, date) && LU.isScheduled(h, date));
    const fixed = list.filter((h) => h.frequency !== 'weekly');
    const required = fixed.length ? fixed : list;
    const bonus = fixed.length ? list.filter((h) => h.frequency === 'weekly') : [];
    const done = (h) => LU.isDone(h, App.entry(h.id, date));
    const n = required.filter(done).length;
    // with only weekly habits, one hit is enough to win the day
    const cleared = fixed.length ? required.length > 0 && n === required.length : n > 0;
    return { required, bonus, done, n, cleared, total: fixed.length ? required.length : Math.min(1, required.length) };
  }
  function history(days) {
    const out = []; const today = App.today();
    for (let i = 0; i < days; i++) {
      const date = LU.addDays(today, -i);
      const p = dayPlan(date);
      out.push({ date, cleared: p.cleared, rest: !p.required.length });
    }
    return out;
  }
  function winStreak() {
    let s = 0;
    const h = history(120);
    for (let i = 0; i < h.length; i++) {
      if (h[i].cleared) s++;
      else if (h[i].rest || i === 0) continue;
      else break;
    }
    return s;
  }
  const beatenCount = () => history(120).filter((x) => x.cleared).length;
  const rarity = (date) => { const r = rng('rare' + date)() + Math.min(winStreak(), 14) * 0.02; return r > 1.05 ? 3 : r > 0.86 ? 2 : r > 0.55 ? 1 : 0; };
  const RCOL = ['#94a3b8', '#38bdf8', '#a78bfa', '#fbbf24'];

  /* ------------------------------------------------------------------ sound */
  let ac = null;
  const soundOn = () => ls('lu_sfx') !== '0';
  function tone(freq, dur, type, vol, slide, delay) {
    if (!soundOn()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      const t0 = ac.currentTime + (delay || 0);
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
      g.gain.setValueAtTime(vol || 0.08, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur);
    } catch (e) { /* audio unavailable */ }
  }
  function noise(dur, vol, cutoff) {
    if (!soundOn()) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const len = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, len, ac.sampleRate), data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
      const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol; src.buffer = buf; src.connect(f); f.connect(g); g.connect(ac.destination); src.start();
    } catch (e) { /* audio unavailable */ }
  }
  const sfxShot = () => { noise(0.18, 0.22, 2600); tone(150, 0.12, 'sawtooth', 0.07, 45); };
  const sfxHit = (combo) => { const k = Math.pow(2, Math.min(combo - 1, 8) / 12); tone(220 * k, 0.16, 'square', 0.05, 70); tone(660 * k, 0.14, 'triangle', 0.07, 1320 * k, 0.02); };
  const sfxWin = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, null, i * 0.1));
  const buzz = (p) => { if (navigator.vibrate && !reduced()) try { navigator.vibrate(p); } catch (e) { /* ignore */ } };

  /* --------------------------------------------------------------- full fx */
  const fx = document.createElement('canvas');
  fx.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999';
  fx.setAttribute('aria-hidden', 'true');
  const fg = fx.getContext('2d');
  let parts = [], shots = [], floats = [], fxRaf = 0;
  function fxStart() {
    if (!fx.isConnected) document.body.appendChild(fx);
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (fx.width !== Math.round(innerWidth * dpr)) { fx.width = Math.round(innerWidth * dpr); fx.height = Math.round(innerHeight * dpr); }
    fg.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!fxRaf) fxRaf = requestAnimationFrame(fxTick);
  }
  function burst(x, y, color, n, power) {
    if (reduced()) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = (0.25 + Math.random()) * (power || 6);
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, r: 2 + Math.random() * 4, c: color || `hsl(${Math.random() * 360},90%,65%)`, shape: i % 3, rot: a });
    }
    fxStart();
  }
  function floatText(x, y, text, color, size) { if (reduced()) return; floats.push({ x, y, text, color, size: size || 26, life: 1 }); fxStart(); }
  const STYLES = [{ id: 's0', at: 0, c: '#ffd166' }, { id: 's1', at: 3, c: '#ff2e88' }, { id: 's2', at: 10, c: '#22e4ff' }, { id: 's3', at: 25, c: '#ffc21a' }];
  const style = () => { const s = STYLES.find((x) => x.id === ls('lu_ammo')); return s && beatenCount() >= s.at ? s : STYLES[0]; };
  function shoot(from, to, color, done) {
    if (reduced()) { done(); return; }
    shots.push({ from, to, color: style().id === 's0' ? color : style().c, t: 0, done, ammo: style().id });
    sfxShot(); burst(from.x, from.y, '#ffd166', 8, 4);
    fxStart();
  }
  function fxTick() {
    fg.clearRect(0, 0, innerWidth, innerHeight);
    shots = shots.filter((s) => {
      s.t += 0.07;
      const dx = s.to.x - s.from.x, dy = s.to.y - s.from.y;
      fg.strokeStyle = s.color; fg.shadowColor = s.color; fg.shadowBlur = 14; fg.lineCap = 'round';
      // three-round tracer burst
      for (let i = 0; i < 3; i++) {
        const k = Math.min(1, s.t - i * 0.14), k0 = Math.max(0, k - 0.16);
        if (k <= 0 || s.t - i * 0.14 > 1) continue;
        fg.lineWidth = s.ammo === 's2' ? 8 : 4; fg.beginPath(); fg.moveTo(s.from.x + dx * k0, s.from.y + dy * k0); fg.lineTo(s.from.x + dx * k, s.from.y + dy * k); fg.stroke();
      }
      fg.shadowBlur = 0;
      if (s.t >= 1 && !s.landed) { s.landed = true; s.done(); }
      return s.t < 1.3;
    });
    parts = parts.filter((p) => {
      p.x += p.vx; p.y += p.vy; p.vy += 0.22; p.vx *= 0.98; p.life -= 0.022; p.rot += 0.2;
      if (p.life <= 0) return false;
      fg.globalAlpha = Math.min(1, p.life * 1.6); fg.fillStyle = p.c;
      fg.save(); fg.translate(p.x, p.y); fg.rotate(p.rot); fg.beginPath();
      if (p.shape === 1) fg.rect(-p.r, -p.r / 2, p.r * 2, p.r);
      else if (p.shape === 2) { fg.moveTo(0, -p.r * 1.4); fg.lineTo(p.r, p.r); fg.lineTo(-p.r, p.r); }
      else fg.arc(0, 0, p.r * p.life, 0, TAU);
      fg.fill(); fg.restore();
      return true;
    });
    floats = floats.filter((f) => {
      f.life -= 0.016; f.y -= 0.9;
      if (f.life <= 0) return false;
      fg.globalAlpha = Math.min(1, f.life * 2); fg.font = `800 ${f.size * (1 + Math.max(0, f.life - 0.85) * 3)}px "Chakra Petch","Tajawal",sans-serif`;
      fg.textAlign = 'center'; fg.lineWidth = 5; fg.strokeStyle = 'rgba(8,10,24,.8)'; fg.direction = 'ltr';
      fg.strokeText(f.text, f.x, f.y); fg.fillStyle = f.color; fg.fillText(f.text, f.x, f.y);
      return true;
    });
    fg.globalAlpha = 1;
    fxRaf = parts.length || shots.length || floats.length ? requestAnimationFrame(fxTick) : 0;
    if (!fxRaf) fg.clearRect(0, 0, innerWidth, innerHeight);
  }

  /* ------------------------------------------------------------- the arena */
  let combo = 0, comboAt = 0, arena = null;
  const CSS = `
    :host{display:block;grid-column:1/-1;min-width:0;font-family:"Chakra Petch","Tajawal",system-ui,sans-serif}
    *{box-sizing:border-box}
    .card{position:relative;overflow:hidden;color:#f5f6ff;background:#0b0c16;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);
      clip-path:polygon(22px 0,100% 0,100% calc(100% - 22px),calc(100% - 22px) 100%,0 100%,0 22px);box-shadow:inset 0 0 0 1px #2b2f4a}
    .stage{position:relative;min-height:340px;direction:ltr}
    canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:pan-y;cursor:crosshair}
    .tag{position:absolute;top:12px;left:14px;pointer-events:none;text-shadow:0 2px 8px #000}
    .tag b{display:block;font-size:1.5rem;letter-spacing:.08em;line-height:1.1}.tag small{font-size:.68rem;opacity:.8;letter-spacing:.22em}
    .feed{position:absolute;bottom:10px;right:12px;display:grid;justify-items:end;gap:4px;pointer-events:none;font-size:.72rem;max-width:60%}
    .feed div{display:flex;align-items:center;gap:6px;background:rgba(5,6,12,.72);padding:3px 8px;border-right:3px solid #ff2e88;animation:feed .3s ease}
    .feed svg{width:24px;height:16px}
    @keyframes feed{from{transform:translateX(40px);opacity:0}}
    .side{padding:18px;display:flex;flex-direction:column;gap:12px;min-width:0}
    .top{display:flex;align-items:center;gap:8px}
    .eyebrow{font-size:.74rem;letter-spacing:.16em;color:#ff8a1f;font-weight:700;flex:1}
    h2{margin:0;font-size:1.35rem;line-height:1.35}
    button{font:inherit;color:inherit;cursor:pointer;border:0;background:#171a2b;min-height:40px;padding:7px 12px;display:inline-flex;align-items:center;justify-content:center;gap:7px;transition:transform .12s,background .15s;
      clip-path:polygon(8px 0,100% 0,100% calc(100% - 8px),calc(100% - 8px) 100%,0 100%,0 8px)}
    button:hover{background:#232741} button:active{transform:scale(.94)}
    button:focus-visible{outline:2px solid #22e4ff;outline-offset:-3px}
    .hp{display:flex;gap:3px;height:12px;direction:ltr} .hp i{flex:1;transform:skewX(-20deg);background:linear-gradient(90deg,#ff2e88,#ff8a1f);transition:background .35s}
    .hp i.lost{background:#22263a}
    .meta{display:flex;justify-content:space-between;font-size:.75rem;color:#9aa0c0;margin-bottom:4px}
    .moves{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(190px,100%),1fr));gap:7px;max-height:165px;overflow:auto}
    .move{display:grid;grid-template-columns:40px minmax(0,1fr);grid-template-rows:auto auto;column-gap:8px;row-gap:0;text-align:start;justify-content:stretch;box-shadow:inset 0 -2px 0 var(--c);padding:6px 10px}
    .move .gun{grid-row:1/3;width:40px;height:28px;color:var(--c);align-self:center}
    .move span{font-weight:700;font-size:.84rem;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
    .move small{color:#9aa0c0;font-size:.68rem}
    .move.done{opacity:.4;cursor:default}.move.done span{text-decoration:line-through}
    .move.busy{background:#3a2340}
    .cta{background:linear-gradient(90deg,#ff2e88,#ff8a1f);color:#0b0612;font-weight:800;align-self:stretch}.cta:hover{background:linear-gradient(90deg,#ff4d9b,#ffa04a)}
    .foot{display:flex;gap:6px;flex-wrap:wrap;margin-top:auto;font-size:.8rem;align-items:center}
    .streak{flex:1 0 100%;color:#9aa0c0}.foot button[data-board],.foot button[data-album]{flex:1}.streak b{color:#b6ff3b;font-size:1.25rem;margin-inline-start:6px}
    .hint{font-size:.78rem;background:#171a2b;padding:8px 10px}
    @media (max-width:760px){.card{grid-template-columns:1fr}.stage{min-height:0;height:230px}.side{padding:14px}.moves{max-height:215px}}
    @media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
  `;

  class Raid extends HTMLElement {
    connectedCallback() {
      arena = this;
      if (!this.shadowRoot) {
        this.attachShadow({ mode: 'open' }).innerHTML = `<style>${CSS}</style><section class="card"><div class="stage"><canvas aria-hidden="true"></canvas><div class="tag"></div><div class="feed" aria-live="polite"></div></div><div class="side"></div></section>`;
        this.cv = this.shadowRoot.querySelector('canvas');
        this.card = this.shadowRoot.querySelector('.card');
        this.side = this.shadowRoot.querySelector('.side');
        this.hurtShown = 0; this.flash = 0; this.shake = 0; this.look = { x: 0, y: 0 }; this.pending = new Set();
        this.shadowRoot.addEventListener('click', (e) => this.onClick(e));
        this.shadowRoot.addEventListener('keydown', (e) => e.stopPropagation());
      }
      this.onMove = (e) => {
        const r = this.cv.getBoundingClientRect();
        const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), m = Math.hypot(dx, dy) || 1;
        this.look = { x: dx / m, y: dy / m }; this.lookAt = performance.now();
      };
      addEventListener('pointermove', this.onMove, { passive: true });
      addEventListener('pointerdown', this.onMove, { passive: true });
      this.update();
      this.visible = true;
      this.io = new IntersectionObserver(([en]) => { this.visible = en.isIntersecting; });
      this.io.observe(this);
      const loop = (ms) => { this.raf = requestAnimationFrame(loop); if (this.visible && !document.hidden) this.draw(ms / 1000); };
      this.raf = requestAnimationFrame(loop);
    }
    disconnectedCallback() {
      cancelAnimationFrame(this.raf); if (this.io) this.io.disconnect();
      removeEventListener('pointermove', this.onMove); removeEventListener('pointerdown', this.onMove);
    }
    draw(t) {
      const cv = this.cv, dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight;
      if (!w || !h || !this.dna) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr) || !this.city) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); this.city = paintCity(w, h, dpr); }
      const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced()) t = 1;
      const d = this.dna, st = this.state;
      this.flash = Math.max(0, this.flash - 0.06); this.shake *= 0.88;
      g.drawImage(this.city, 0, 0, w, h);
      // searchlights
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [x, ph] of [[w * 0.24, 0], [w * 0.78, 2.4]]) { const a = -Math.PI / 2 + Math.sin(t * 0.5 + ph) * 0.5; poly(g, [[x, h], [x + Math.cos(a - 0.07) * h * 1.3, h + Math.sin(a - 0.07) * h * 1.3], [x + Math.cos(a + 0.07) * h * 1.3, h + Math.sin(a + 0.07) * h * 1.3]], 'rgba(120,200,255,.07)'); }
      g.restore();
      const R = Math.min(w / 4.2, h * 0.24), sx = Math.sin(t * 70) * this.shake;
      const cx = w / 2 + (st === 'fight' ? Math.sin(t * 0.7) * w * 0.07 : 0);
      const cy = st === 'dead' ? h - R * 0.75 : h * 0.48 + (d.kind === 2 ? 0 : Math.sin(t * 2) * 7);
      this.center = { x: cx, y: cy };
      if (st === 'egg' || st === 'sleep') { drawTarget(g, d, cx, cy, R, 0, { silhouette: true }); return; }
      drawTarget(g, d, cx + sx, cy, R, t, { hurt: this.hurtShown, flash: this.flash, wreck: st === 'dead' });
      // smoke and fire grow with damage
      const smoke = st === 'dead' ? 12 : Math.round(this.hurtShown * 9);
      for (let i = 0; i < smoke; i++) { const k = (t * 0.45 + i / smoke) % 1; g.fillStyle = `rgba(20,18,30,${0.55 * (1 - k)})`; g.beginPath(); g.arc(cx + Math.sin(i * 2.4) * R * 0.6 + k * 24, cy - k * R * 2, 5 + k * R * 0.34, 0, TAU); g.fill(); }
      if (st === 'dead') { for (let i = 0; i < 9; i++) { const x = cx + (i - 4) * R * 0.22, f = R * (0.25 + 0.2 * Math.abs(Math.sin(t * 9 + i * 1.7))); poly(g, [[x - 6, cy + R * 0.45], [x, cy + R * 0.45 - f], [x + 6, cy + R * 0.45]], i % 2 ? '#ff8a1f' : '#ffd166'); } return; }
      // lock-on reticle
      const s1 = R * (1.75 + Math.sin(t * 3) * 0.04), arm = R * 0.3;
      g.strokeStyle = this.flash > 0.2 ? '#fff' : '#ff2e88'; g.lineWidth = 2;
      for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(cx + ax * s1, cy + ay * (s1 * 0.62 - arm)); g.lineTo(cx + ax * s1, cy + ay * s1 * 0.62); g.lineTo(cx + ax * (s1 - arm), cy + ay * s1 * 0.62); g.stroke(); }
      if (this.flash > 0.5) { g.strokeStyle = '#fff'; g.lineWidth = 3; for (const [ax, ay] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.beginPath(); g.moveTo(cx + ax * 9, cy + ay * 9); g.lineTo(cx + ax * 19, cy + ay * 19); g.stroke(); } }
    }
    screenCenter() { const r = this.cv.getBoundingClientRect(), c = this.center || { x: r.width / 2, y: r.height / 2 }; return { x: r.left + c.x, y: r.top + c.y }; }
    hurt() { this.flash = 1; this.shake = 14; }
    kill(h) {
      const feed = this.shadowRoot.querySelector('.feed'), row = document.createElement('div');
      row.innerHTML = `<b>${esc(callsign())}</b>${gunSVG(gunOf(h))}<bdi>${esc(h.name)}</bdi>`;
      feed.prepend(row); while (feed.children.length > 3) feed.lastChild.remove();
      setTimeout(() => row.remove(), 4500);
    }
    update() {
      if (!this.side || !S.loaded.habits || !S.loaded.logs) return;
      const s = L(), date = App.today(), p = dayPlan(date), any = App.activeHabits().length > 0;
      this.dna = dna(date);
      this.state = !any ? 'egg' : !p.required.length ? 'sleep' : p.cleared ? 'dead' : 'fight';
      this.hurtShown = p.total ? p.n / p.total * 0.85 : 0;
      this.card.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
      this.shadowRoot.querySelector('.tag').innerHTML = `<small>TARGET</small><b>${this.state === 'egg' ? '???' : this.dna.name()}</b>`;
      const sub = { egg: s.eggSub, sleep: s.rest, dead: s.dead, fight: s.hit }[this.state];
      const title = this.state === 'egg' ? s.egg : sub;
      const moves = [...p.required.map((h) => [h, false]), ...p.bonus.map((h) => [h, true])].map(([h, isBonus]) => {
        const done = p.done(h);
        return `<button class="move${done ? ' done' : ''}${this.pending.has(h.id) ? ' busy' : ''}" data-hit="${esc(h.id)}" style="--c:${esc(h.color)}" ${done ? 'disabled' : ''}>${gunSVG(gunOf(h))}<span><bdi>${esc(h.name)}</bdi></span><small>${isBonus ? esc(s.bonus) + ' · ' : ''}+${App.fmtNum(Number(h.xp) || 0)} XP</small></button>`;
      }).join('');
      const streak = any ? winStreak() : 0;
      const chest = this.state === 'dead' && ls('lu_chest') !== date;
      const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
      const html = `<div class="top"><span class="eyebrow">${esc(s.today)}</span><button data-sound aria-pressed="${soundOn()}" aria-label="${esc(s.sound)}">${soundOn() ? UI.on : UI.off}</button></div>
        <h2>${esc(title)}</h2>
        ${p.total && any ? `<div><div class="meta"><span>${esc(s.hp)}</span><bdi dir="ltr">${App.fmtNum(p.total - Math.min(p.n, p.total))} / ${App.fmtNum(p.total)}</bdi></div><div class="hp">${Array.from({ length: p.total }, (_, i) => `<i class="${i >= p.total - p.n ? 'lost' : ''}"></i>`).join('')}</div></div>` : `<div class="meta">${esc(this.state === 'egg' ? s.eggSub : '')}</div>`}
        ${chest ? `<button class="cta" data-chest>${UI.crate} ${esc(s.chest)}</button>` : ''}
        ${this.state === 'egg' ? `<button class="cta" data-add>+ ${esc(s.add)}</button>` : `<div class="moves">${moves}</div>`}
        <div class="foot"><span class="streak">${esc(s.streak)}<b>${App.fmtNum(streak)}</b></span><button data-board>${UI.board} ${esc(s.board)}</button><button data-album>${UI.log} ${esc(s.album)}</button>${standalone ? '' : `<button data-install aria-label="${esc(s.install)}">${UI.install}</button>`}</div>
        ${this.hint ? `<div class="hint">${esc(this.hint)}</div>` : ''}`;
      if (html !== this.last) {
        const list = this.side.querySelector('.moves'), top = list ? list.scrollTop : 0;
        this.side.innerHTML = this.last = html;
        const nl = this.side.querySelector('.moves'); if (nl) nl.scrollTop = top;
      }
    }
    onClick(e) {
      const b = e.target.closest('button');
      if (!b) { if (e.target === this.cv) { sfxShot(); burst(e.clientX, e.clientY, '#ffd166', 10, 4); buzz(8); } return; }
      e.stopPropagation();
      const date = App.today();
      if (b.dataset.hit != null) {
        const id = b.dataset.hit, h = App.habit(id);
        if (!h || this.pending.has(id) || LU.isDone(h, App.entry(id, date))) return;
        this.pending.add(id); b.classList.add('busy');
        const r = b.getBoundingClientRect();
        shoot({ x: r.left + r.width / 2, y: r.top + r.height / 2 }, this.screenCenter(), h.color, () => {
          this.pending.delete(id);
          if (!LU.isDone(h, App.entry(id, date))) App.toggleDay(h.id, date, null);
        });
      } else if (b.hasAttribute('data-sound')) { ls('lu_sfx', soundOn() ? '0' : '1'); this.update(); tone(880, 0.1, 'triangle', 0.08); }
      else if (b.hasAttribute('data-add')) { S.draft = App.newDraft(); App.openSheet('habitform'); }
      else if (b.hasAttribute('data-album')) openAlbum();
      else if (b.hasAttribute('data-board')) openBoard();
      else if (b.hasAttribute('data-chest')) openChest();
      else if (b.hasAttribute('data-install')) install(this);
    }
  }

  /* ---------------------------------------------------------------- dialogs */
  function dialog(inner, onMount) {
    const prev = document.activeElement;
    const el = document.createElement('div');
    el.className = 'lug-modal'; el.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    el.innerHTML = `<div class="lug-box" role="dialog" aria-modal="true">${inner}<button type="button" class="lug-x" aria-label="${esc(L().close)}">✕</button></div>`;
    const close = () => { el.remove(); document.removeEventListener('keydown', key, true); if (arena) { arena.last = ''; arena.update(); } if (prev && prev.focus) prev.focus(); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('.lug-x')) close(); });
    document.addEventListener('keydown', key, true);
    document.body.appendChild(el);
    el.querySelector('.lug-x').focus();
    if (onMount) onMount(el, close);
    return el;
  }
  function paint(cv, d, opts) {
    const g = cv.getContext('2d'); g.clearRect(0, 0, cv.width, cv.height);
    drawTarget(g, d, cv.width / 2, cv.height * 0.5, cv.width * 0.25, (opts && opts.t) || 1, opts);
  }
  const CRATE = '<svg viewBox="0 0 120 130" width="150" aria-hidden="true"><path d="M10 34Q60-22 110 34Q92 24 85 34Q72 22 60 34Q48 22 35 34Q28 24 10 34z" fill="#ff8a1f"/><path d="M12 34l34 46M108 34L74 80M45 32l8 48M75 32l-8 48" stroke="#aab" stroke-width="1.5" fill="none"/><path d="M30 80h60v42H30z" fill="#23402f" stroke="#b6ff3b" stroke-width="2"/><path d="M30 94h60M45 80v42M75 80v42" stroke="#b6ff3b" stroke-width="2"/></svg>';
  function openChest() {
    const s = L(), date = App.today(), d = dna(date), r = rarity(date);
    dialog(`<div class="lug-reveal" style="--rc:${RCOL[r]}"><button type="button" class="lug-chest" aria-label="${esc(s.chest)}">${CRATE}</button><p>${esc(s.open)}</p></div>`, (el) => {
      el.querySelector('.lug-chest').addEventListener('click', () => {
        ls('lu_chest', date);
        const box = el.querySelector('.lug-reveal');
        box.innerHTML = `<div class="lug-rays"></div><h2 class="lug-win">${esc(s.done)}</h2><div class="lug-card"><canvas width="260" height="180"></canvas><b dir="ltr">${d.name()}</b><i>${esc(s.r[r])}</i></div><p>${esc(s.got)}</p>`;
        paint(box.querySelector('canvas'), d, {});
        const rc = box.getBoundingClientRect();
        burst(rc.left + rc.width / 2, rc.top + rc.height / 2, null, 90, 9);
        noise(0.7, 0.3, 700); sfxWin(); buzz([20, 40, 60]);
      });
    });
  }
  function openAlbum() {
    const s = L(), hist = history(42), total = beatenCount(), cur = style().id;
    const cells = hist.filter((x) => !x.rest).map((x) => {
      const day = App.fmtDate(x.date, { month: 'short', day: 'numeric' });
      const name = x.cleared ? dna(x.date).name() : x.date === App.today() ? '…' : s.escaped;
      return `<figure class="${x.cleared ? '' : 'miss'}" style="--rc:${x.cleared ? RCOL[rarity(x.date)] : 'transparent'}"><canvas width="160" height="112" data-d="${x.date}" data-c="${x.cleared ? 1 : 0}"></canvas><figcaption><b>${esc(name)}</b><small>${esc(day)}</small></figcaption></figure>`;
    }).join('');
    const styles = STYLES.map((x) => `<button type="button" data-style="${x.id}" class="${cur === x.id ? 'on' : ''}" style="box-shadow:inset 0 -3px 0 ${x.c}" ${total >= x.at ? '' : 'disabled'}>${esc(s[x.id])}${total >= x.at ? '' : ' · ' + esc(s.need.replace('{n}', App.fmtNum(x.at)))}</button>`).join('');
    dialog(`<h2>${esc(s.album)}</h2><p><b>${App.fmtNum(total)}</b> ${esc(s.beaten)}</p><h3>${esc(s.styles)}</h3><div class="lug-styles">${styles}</div><h3>${esc(s.history)}</h3><div class="lug-grid">${cells || `<p>${esc(s.eggSub)}</p>`}</div>`, (el) => {
      el.querySelectorAll('canvas[data-d]').forEach((cv) => paint(cv, dna(cv.dataset.d), cv.dataset.c === '1' ? {} : { silhouette: true }));
      el.querySelectorAll('[data-style]').forEach((b) => b.addEventListener('click', () => {
        ls('lu_ammo', b.dataset.style);
        el.querySelectorAll('[data-style]').forEach((o) => o.classList.toggle('on', o === b));
        const r = b.getBoundingClientRect();
        shoot({ x: innerWidth / 2, y: innerHeight - 40 }, { x: r.left + r.width / 2, y: r.top }, '#ffd166', () => burst(r.left + r.width / 2, r.top, null, 20, 5));
      }));
    });
  }

  /* ------------------------------------------------------------ leaderboard */
  // No server: friends swap a link carrying their own weekly score.
  const callsign = () => (ls('lu_callsign') || S.profile.displayName || 'PLAYER').slice(0, 18);
  const myId = () => { let id = ls('lu_pid'); if (!id) { id = LU.newId('p'); ls('lu_pid', id); } return id; };
  const squad = () => { try { const a = JSON.parse(ls('lu_squad') || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const me = () => {
    const from = LU.addDays(App.today(), -6);
    const x = App.ledgerList().filter((e) => e.txDate >= from).reduce((a, e) => a + e.amount, 0);
    return { id: myId(), n: callsign(), x: Math.max(0, x), k: history(7).filter((h) => h.cleared).length, d: App.today() };
  };
  const encode = (o) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function decode(text) {
    try {
      const raw = String(text).trim().split('squad=').pop().replace(/-/g, '+').replace(/_/g, '/');
      const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))));
      const num = (v, max) => Math.min(max, Math.max(0, Math.round(Number(v) || 0)));
      if (!o || typeof o.id !== 'string' || typeof o.n !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(o.d)) return null;
      return { id: o.id.slice(0, 40), n: o.n.slice(0, 18), x: num(o.x, 100000), k: num(o.k, 7), d: o.d };
    } catch (e) { return null; }
  }
  function addFriend(f) {
    if (!f || f.id === myId()) return false;
    const old = squad().find((a) => a.id === f.id);
    if (!old || old.d <= f.d) ls('lu_squad', JSON.stringify([...squad().filter((a) => a.id !== f.id), f].slice(-30)));
    return true;
  }
  function openBoard(tab) {
    const s = L();
    const rows = [Object.assign(me(), { self: true }), ...squad()].sort((a, b) => b.x - a.x || b.k - a.k);
    const list = rows.map((r, i) => `<li class="${r.self ? 'self' : ''}"><em>${i + 1}</em><b><bdi>${esc(r.n)}</bdi>${r.self ? ` <small>${esc(s.you)}</small>` : r.d < LU.addDays(App.today(), -6) ? ` <small>${esc(s.old)}</small>` : ''}</b><span>${App.fmtNum(r.k)} ${esc(s.kills)}</span><strong>${App.fmtNum(r.x)}</strong>${r.self ? '<i></i>' : `<button type="button" data-rm="${esc(r.id)}" aria-label="${esc(s.remove)}">✕</button>`}</li>`).join('');
    const days = {}; App.ledgerList().forEach((e) => { days[e.txDate] = (days[e.txDate] || 0) + e.amount; });
    const best = Object.entries(days).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([d, v], i) => `<li class="${d === App.today() ? 'self' : ''}"><em>${i + 1}</em><b>${esc(App.fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' }))}</b><span></span><strong>${App.fmtNum(v)}</strong><i></i></li>`).join('');
    const mine = tab === 'mine';
    dialog(`<h2>${esc(s.board)}</h2><div class="lug-styles lug-tabs"><button type="button" data-tab="squad" class="${mine ? '' : 'on'}">${esc(s.squad)}</button><button type="button" data-tab="mine" class="${mine ? 'on' : ''}">${esc(s.mine)}</button></div>
      ${mine ? `<h3>${esc(s.best)}</h3>${best ? `<ol class="lug-rank">${best}</ol>` : `<p>${esc(s.none)}</p>`}` : `<h3>${esc(s.week)}</h3><ol class="lug-rank">${list}</ol>
      <label class="lug-field">${esc(s.name)}<input id="lug-name" maxlength="18" value="${esc(callsign())}"></label>
      <button type="button" class="lug-main" data-share>${esc(s.share)}</button>
      <div class="lug-row"><input id="lug-code" placeholder="${esc(s.paste)}" aria-label="${esc(s.paste)}"><button type="button" data-add>${esc(s.addf)}</button></div>
      <p class="lug-msg" aria-live="polite">${esc(s.how)}</p>`}`, (el, close) => {
      const again = (t) => { close(); openBoard(t); };
      el.addEventListener('click', (e) => {
        const b = e.target.closest('button'); if (!b) return;
        const msg = el.querySelector('.lug-msg');
        if (b.dataset.tab) again(b.dataset.tab);
        else if (b.dataset.rm) { ls('lu_squad', JSON.stringify(squad().filter((a) => a.id !== b.dataset.rm))); again(); }
        else if (b.hasAttribute('data-add')) { if (addFriend(decode(el.querySelector('#lug-code').value))) again(); else msg.textContent = s.bad; }
        else if (b.hasAttribute('data-share')) {
          const url = location.origin + location.pathname + '#squad=' + encode(me());
          const show = () => { const i = el.querySelector('#lug-code'); i.value = url; i.select(); };
          if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { msg.textContent = s.copied; }, show); else show();
        }
      });
      const n = el.querySelector('#lug-name');
      if (n) n.addEventListener('change', () => { ls('lu_callsign', n.value.trim()); again(); });
    });
  }
  // a friend's challenge link: store it, then clean the address before the app routes on it
  const invited = location.hash.startsWith('#squad=') ? decode(location.hash) : null;
  if (location.hash.startsWith('#squad=')) window.history.replaceState(null, '', location.pathname);
  let showInvite = !!invited && addFriend(invited);

  /* ---------------------------------------------------------------- install */
  let deferred = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  function install(el) {
    if (deferred) { deferred.prompt(); deferred = null; return; }
    el.hint = /iphone|ipad|ipod/i.test(navigator.userAgent) ? L().iosHint : L().andHint;
    el.update();
  }
  if ('serviceWorker' in navigator && !window.claude && /^https?:$/.test(location.protocol)) {
    addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
  }

  /* ------------------------------------------------------------------ wiring */
  customElements.define('lu-raid', Raid);

  // every completion, from anywhere in the app, becomes a hit
  const setLog = App.setLog;
  App.setLog = function (hid, date, value, sourceEl) {
    const h = App.habit(hid);
    if (!h || date > App.today()) return setLog.apply(this, arguments);
    const was = LU.isDone(h, App.entry(hid, date));
    const wasCleared = date === App.today() && dayPlan(date).cleared;
    const rect = sourceEl && sourceEl.isConnected ? sourceEl.getBoundingClientRect() : null;
    const out = setLog.apply(this, arguments); // state is updated synchronously
    if (!was && LU.isDone(h, App.entry(hid, date))) {
      const now = Date.now();
      combo = now - comboAt < 30000 ? combo + 1 : 1; comboAt = now;
      const onStage = arena && arena.isConnected && date === App.today();
      const c = onStage ? arena.screenCenter() : rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : { x: innerWidth / 2, y: innerHeight / 2 };
      if (onStage) { arena.hurt(); arena.kill(h); }
      burst(c.x, c.y, '#ff8a1f', 26, 7); noise(0.25, 0.18, 1200);
      if (combo > 1) floatText(c.x, c.y - 60, `COMBO ×${combo}`, '#ff2e88', 24 + Math.min(combo, 6) * 3);
      else if (onStage) floatText(c.x, c.y - 60, `+${Number(h.xp) || ''} XP`, '#b6ff3b');
      sfxHit(combo); buzz(combo > 1 ? [15, 30, 25] : 15);
      if (date === App.today() && !wasCleared && dayPlan(date).cleared) {
        setTimeout(() => { burst(c.x, c.y, null, 130, 11); noise(0.9, 0.35, 600); floatText(c.x, c.y - 30, 'DESTROYED', '#ff8a1f', 36); sfxWin(); buzz([30, 50, 30, 50, 80]); }, 260);
      }
    }
    return out;
  };

  const render = window.V.render;
  window.V.render = function () {
    const r = render.apply(this, arguments);
    if (arena && arena.isConnected) arena.update();
    const splash = document.getElementById('lu-splash');
    if (splash && Object.values(S.loaded).every(Boolean)) { splash.classList.add('out'); setTimeout(() => splash.remove(), 600); }
    if (showInvite && Object.values(S.loaded).every(Boolean)) { showInvite = false; setTimeout(openBoard, 700); }
    return r;
  };
  setTimeout(() => { const s = document.getElementById('lu-splash'); if (s) s.remove(); }, 6000);
})();
