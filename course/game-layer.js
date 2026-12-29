/* LISAN game layer: hearts, gems and the streak flame.
   Rules (from the product owner):
     - 5 hearts. A wrong answer costs one. At zero, answering unlocks again after 5 minutes.
     - A win adds a heart back (up to 5) and adds gems.
     - The streak flame counts consecutive days with activity.
   Kept in its own storage key so it can never corrupt the study document.
   Presentation only: it observes the course page and never rewrites course state. */
(function () {
  var MAX_HEARTS = 5, LOCK_MS = 5 * 60 * 1000, KEY = 'lisan.game.v1';
  var WRONG = ['جرّب مرة ثانية', 'Попробуйте ещё', 'попробуйте ещё'];
  /* Drawn inline so the flame is the same on every device: an emoji would fall
     back to a missing-glyph box on some Android builds and in headless Chrome. */
  var FLAME = '<svg class="game-flame" viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">' +
    '<path d="M13.5.7c.5 2.2.8 3.6.8 5 0 2.1-1.4 3.7-3.4 3.7S7.3 7.8 7.3 5.7l.1-.5C5.2 7.6 4 10.7 4 14c0 4.4 3.6 8 8 8s8-3.6 8-8c0-5.4-2.6-10.2-6.5-13.3z" fill="#ff7a2f"/>' +
    '<path d="M12 19.7c-1.6 0-2.8-1.2-2.8-2.7 0-1.4 1-2.4 2.5-2.7 1.4-.3 2.7-1 3.5-2.1.3 1 .5 2.1.5 3.2 0 2.4-1.7 4.3-3.7 4.3z" fill="#ffd170"/>' +
    '</svg>';
  var RIGHT = ['إجابة صحيحة', 'Верный ответ', 'Правильно'];
  var HINT_COST = 5;
  var BULB = '<svg class="game-bulb" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false">' +
    '<path d="M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2zm-2 18a1 1 0 0 0 1 1h2a1 1 0 0 0 1-1v-1H10z" fill="currentColor"/></svg>';
  /* The clue belongs to the question, so the question renders it hidden and the
     bar offers it on demand. Reading it costs gems, once per question. */
  function hintEl() {
    return document.querySelector('#app [data-hint]');
  }
  function hintUsed(el) {
    return el.getAttribute('data-hint-paid') === '1';
  }
  function revealHint() {
    var el = hintEl();
    if (!el) return;
    if (!hintUsed(el)) {
      if (state.gems < HINT_COST) return;
      state.gems -= HINT_COST;
      save();
    }
    el.hidden = false;
    el.setAttribute('data-hint-paid', '1');
    paint();
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function load() {
    try {
      var s = JSON.parse(localStorage.getItem(KEY) || '{}');
      return {
        hearts: typeof s.hearts === 'number' ? s.hearts : MAX_HEARTS,
        gems: typeof s.gems === 'number' ? s.gems : 0,
        streak: s.streak && typeof s.streak.count === 'number' ? s.streak : { count: 0, lastDay: null },
        lockedUntil: typeof s.lockedUntil === 'number' ? s.lockedUntil : 0,
        days: s.days && typeof s.days === 'object' ? s.days : {},
        log: Array.isArray(s.log) ? s.log : [],
      };
    } catch (_) {
      return { hearts: MAX_HEARTS, gems: 0, streak: { count: 0, lastDay: null }, lockedUntil: 0, days: {}, log: [] };
    }
  }
  var state = load();
  function save() {
    state.log = state.log.slice(-200);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  }
  function locked() { return Date.now() < state.lockedUntil; }
  /* The approved rule: when the 5-minute lock runs out, the hearts refill to 5.
     Settled on load and on every repaint so it survives a closed tab. */
  function settle() {
    if (state.hearts > 0 || !state.lockedUntil) return;
    if (Date.now() < state.lockedUntil) return;
    state.hearts = MAX_HEARTS;
    state.lockedUntil = 0;
    save();
  }
  function lockLeft() { return Math.max(0, state.lockedUntil - Date.now()); }
  /* Numerals follow the interface language, exactly as the course text does:
     Arabic-Indic digits under the Arabic UI, Latin digits under the Russian one.
     documentElement.lang is what the course sets when the track changes. */
  var AR_DIGITS = ['\u0660','\u0661','\u0662','\u0663','\u0664','\u0665','\u0666','\u0667','\u0668','\u0669'];
  function dn(value) {
    var text = String(value);
    if (document.documentElement.lang !== 'ar') return text;
    return text.replace(/[0-9]/g, function (d) { return AR_DIGITS[+d]; });
  }
  function fmt(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000));
    return dn(Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
  }
  function markDay(ok) {
    var day = today();
    var d = state.days[day] || (state.days[day] = { answers: 0, correct: 0 });
    d.answers++; if (ok) d.correct++;
    if (state.streak.lastDay !== day) {
      var prev = state.streak.lastDay;
      var gap = 1;
      if (prev) {
        var a = new Date(prev + 'T00:00:00'), b = new Date(day + 'T00:00:00');
        gap = Math.round((b - a) / 86400000);
      }
      state.streak.count = gap === 1 && prev ? state.streak.count + 1 : 1;
      state.streak.lastDay = day;
    }
  }
  function onWrong() {
    state.hearts = Math.max(0, state.hearts - 1);
    if (state.hearts === 0) state.lockedUntil = Date.now() + LOCK_MS;
    markDay(false); save(); paint();
  }
  function onRight() {
    state.gems += 1;
    state.hearts = Math.min(MAX_HEARTS, state.hearts + 1);
    markDay(true); save(); paint();
  }

  var bar = null, lastHtml = null;
  /* At most one bar may exist at any time. A re-render can leave the old bar
     behind (or re-attach a cached page with the bar inside it), and the learner
     then sees the same row twice. Every paint enforces the invariant. */
  function dropStrays(keep) {
    var all = document.querySelectorAll('.game-bar');
    for (var i = 0; i < all.length; i++) if (all[i] !== keep) all[i].remove();
  }
  function ensureBar() {
    var page = document.querySelector('#app .a1-page');
    if (!page) { if (bar) { bar.remove(); bar = null; } return null; }
    /* Lesson screens swap actions as they advance: a1next on the model cards,
       a1check while answering, a1advance on the feedback card. The bar must
       survive all of them, or the learner never sees the heart leave or the
       gem land. .a1-top is the lesson header on every one of those cards. */
    /* A lesson screen is the only place the bar belongs. `.path-row` also appears
       on the unit map and the level list, and the bar must not be inserted there:
       the map is a flex column of path rows, and putting the bar at its top made
       the page re-lay-out against the observer without settling. */
    var isLesson = !!page.querySelector('.a1-top, [data-action="a1check"], [data-action="a1next"], [data-action="a1advance"], [data-action^="a1opt-"], [data-action^="a1card-"]');
    if (!isLesson) { if (bar) { bar.remove(); bar = null; } return null; }
    if (bar && bar.isConnected) { dropStrays(bar); return bar; }
    dropStrays(null);
    lastHtml = null;
    bar = document.createElement('div');
    bar.className = 'game-bar';
    bar.setAttribute('role', 'status');
    page.insertBefore(bar, page.firstChild);
    return bar;
  }
  document.addEventListener('click', function (event) {
    var target = event.target;
    var btn = target && target.closest ? target.closest('[data-game-hint]') : null;
    if (!btn) return;
    event.preventDefault();
    revealHint();
  }, true);

  function paint() {
    settle();
    var el = ensureBar();
    dropStrays(el);
    if (!el) return;
    var hearts = '';
    for (var i = 0; i < MAX_HEARTS; i++) {
      hearts += '<span class="game-heart' + (i < state.hearts ? ' on' : '') + '">♥</span>';
    }
    var lock = locked()
      ? '<span class="game-lock">' + fmt(lockLeft()) + '</span>'
      : '';
    var hint = hintEl();
    var hintBtn = hint
      ? '<button type="button" class="game-group game-hint' + (hintUsed(hint) ? ' used' : '') +
        '" data-game-hint="1" aria-label="' + (state.gems >= HINT_COST || hintUsed(hint)
          ? 'التلميح (٥ جواهر)'
          : 'التلميح غير متاح: تحتاج ٥ جواهر') + '"' +
        (state.gems < HINT_COST && !hintUsed(hint) ? ' disabled' : '') + '>' +
        BULB + '<span class="game-hint-cost">' + dn(HINT_COST) + '</span></button>'
      : '';
    /* Spread across the bar: hearts at one edge, the streak at the far edge,
       the hint and the gems between them. */
    var html =
      '<span class="game-group" aria-label="hearts">' + hearts + '</span>' +
      hintBtn +
      '<span class="game-group game-gems" aria-label="gems">◆ ' + dn(state.gems) + '</span>' +
      '<span class="game-group game-streak" aria-label="streak">' + FLAME + dn(state.streak.count) + '</span>' +
      lock;
    /* Compare against what we last wrote, not against innerHTML: the browser
       re-serialises the flame's <path/> as <path></path>, so an innerHTML
       comparison never matches and every repaint writes again, which feeds the
       observer and freezes the page. */
    if (lastHtml !== html) {
      el.innerHTML = html;
      lastHtml = html;
    }
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'game-toast';
    t.textContent = msg;
    document.querySelector('#app .a1-page').appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  function feedbackKind() {
    var text = document.querySelector('#app').innerText || '';
    for (var i = 0; i < RIGHT.length; i++) if (text.indexOf(RIGHT[i]) >= 0) return 'right';
    for (var j = 0; j < WRONG.length; j++) if (text.indexOf(WRONG[j]) >= 0) return 'wrong';
    return null;
  }

  var last = null;
  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('[data-action]');
    if (!btn) return;
    var action = btn.getAttribute('data-action');
    if (action === 'a1check' && locked()) {
      ev.preventDefault(); ev.stopPropagation();
      toast('انتهت القلوب · تعود بعد ' + fmt(lockLeft()));
      return;
    }
    if (action !== 'a1check') return;
    last = null;
    setTimeout(function () {
      var kind = feedbackKind();
      if (kind === last) return;
      last = kind;
      if (kind === 'wrong') onWrong();
      if (kind === 'right') onRight();
    }, 350);
  }, true);

  setInterval(function () { if (locked()) paint(); }, 1000);
  /* The course page tells the bar when a written answer was revealed or a
     question missed, so one heart economy runs the whole app. */
  window.LISANGame = {
    wrong: onWrong,
    right: onRight,
    hearts: function () { return state.hearts; },
  };
  /* The bar's own repaint must not trigger another pass, but any other change
     must: a stray bar can only be removed by a paint that runs after it appears. */
  var mo = new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var t = records[i].target;
      if (t === bar || (bar && bar.contains(t))) continue;
      paint();
      return;
    }
  });
  document.addEventListener('DOMContentLoaded', function () {
    mo.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
    paint();
  });
  if (document.readyState !== 'loading') {
    mo.observe(document.getElementById('app') || document.body, { childList: true, subtree: true });
    paint();
  }
})();
