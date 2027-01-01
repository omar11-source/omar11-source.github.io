/* LISAN game layer: hearts, gems and the streak flame.
   Rules (from the product owner):
     - 5 hearts. A wrong answer costs one. At zero, answering unlocks again after 5 minutes.
     - A win adds a heart back (up to 5) and adds gems.
     - The streak flame counts consecutive days with activity.
   Kept in its own storage key so it can never corrupt the study document.
   Presentation only: it observes the course page and never rewrites course state. */
(function () {
  var MAX_HEARTS = 5, LOCK_MS = 5 * 60 * 1000, KEY = 'lisan.game.v1';
  /* A learner arrives with enough gems for six clues, so the bulb in the bar is
     never a dead control on the first screens. The owner's rule (Dec 30): the
     clue keeps its 5-gem price, and the opening balance is 30. */
  var START_GEMS = 30;
  var WRONG = ['جرّب مرة ثانية', 'Попробуйте ещё', 'попробуйте ещё'];
  var HINT_COST = 5;

  /* Drawn inline so the flame is the same on every device: an emoji would fall
     back to a missing-glyph box on some Android builds and in headless Chrome. */
  /* The streak flame. Drawn rather than typed as an emoji character: a font
     emoji shows as a missing-glyph box on a device without an emoji font.
     The shape and colours are the standard fire emoji, from Twemoji
     (https://github.com/jdecked/twemoji, graphics CC-BY 4.0). Flat fills only:
     a gradient referenced by url(#id) does not paint reliably on a page with a
     <base> element, and it came out dark in the bar. */
  /* the faceted gem the home screen draws, so the bar and the home match */
  var GEM = '<svg class="game-gem" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false"><path d="M8.2 3h7.6l4.2 5.6L12 21 4 8.6z" fill="currentColor"/><path d="M4 8.6h16" stroke="rgba(6,42,40,.45)" stroke-width="1.1"/></svg>';
  var FLAME = '<svg class="game-flame" viewBox="0 0 36 36" width="15" height="15" aria-hidden="true" focusable="false">' +
    '<path fill="#f4900c" d="M35 19c0-2.062-.367-4.039-1.04-5.868-.46 5.389-3.333 8.157-6.335 6.868-2.812-1.208-.917-5.917-.777-8.164.236-3.809-.012-8.169-6.931-11.794 2.875 5.5.333 8.917-2.333 9.125-2.958.231-5.667-2.542-4.667-7.042-3.238 2.386-3.332 6.402-2.333 9 1.042 2.708-.042 4.958-2.583 5.208-2.84.28-4.418-3.041-2.963-8.333C2.52 10.965 1 14.805 1 19c0 9.389 7.611 17 17 17s17-7.611 17-17z"/>' +
    '<path fill="#ffcc4d" d="M28.394 23.999c.148 3.084-2.561 4.293-4.019 3.709-2.106-.843-1.541-2.291-2.083-5.291s-2.625-5.083-5.708-6c2.25 6.333-1.247 8.667-3.08 9.084-1.872.426-3.753-.001-3.968-4.007C7.352 23.668 6 26.676 6 30c0 .368.023.73.055 1.09C9.125 34.124 13.342 36 18 36s8.875-1.876 11.945-4.91c.032-.36.055-.722.055-1.09 0-2.187-.584-4.236-1.606-6.001z"/>' +
    '</svg>';
  var RIGHT = ['إجابة صحيحة', 'Верный ответ', 'Правильно'];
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
  /* Each reveal costs HINT_COST gems. Hints are unlimited: the button never
     runs out, it only needs enough gems for the reveal at hand. */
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
        gems: typeof s.gems === 'number' ? s.gems : START_GEMS,
        streak: s.streak && typeof s.streak.count === 'number' ? s.streak : { count: 0, lastDay: null },
        lockedUntil: typeof s.lockedUntil === 'number' ? s.lockedUntil : 0,
        deficitDay: typeof s.deficitDay === 'string' ? s.deficitDay : null,
        seeded: s.seeded === true,
        days: s.days && typeof s.days === 'object' ? s.days : {},
        log: Array.isArray(s.log) ? s.log : [],
      };
    } catch (_) {
      return { hearts: MAX_HEARTS, gems: START_GEMS, streak: { count: 0, lastDay: null }, lockedUntil: 0, deficitDay: null, seeded: true, days: {}, log: [] };
    }
  }
  var state = load();
  var syncedGems = state.gems;
  /* One-time seeding. A device that was already in use before the opening
     balance existed carries a saved state with 0 gems, so the rule is applied
     once per device (the `seeded` flag) rather than only to a brand-new one:
     the balance is topped up to the opening 30 and never again. */
  if (!state.seeded) {
    if (state.gems < START_GEMS) state.gems = START_GEMS;
    state.seeded = true;
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  }
  /* The course page writes this same record: lesson gems and the daily
     challenge buckets. Writing this page-load snapshot back erased them, so
     the stored record is the base and only this layer's own fields are applied
     on top of it, gems as a delta from what this layer last wrote. */
  function save() {
    state.log = state.log.slice(-200);
    var stored = load();
    var out = stored;
    out.gems = (typeof stored.gems === 'number' ? stored.gems : state.gems) + (state.gems - syncedGems);
    out.hearts = state.hearts;
    out.lockedUntil = state.lockedUntil;
    out.deficitDay = state.deficitDay;
    out.seeded = true;
    var sa = stored.streak || { count: 0, lastDay: null },
      sb = state.streak || { count: 0, lastDay: null };
    out.streak =
      (sb.lastDay || '') > (sa.lastDay || '') || ((sb.lastDay || '') === (sa.lastDay || '') && sb.count >= sa.count) ? sb : sa;
    var days = {};
    Object.keys(stored.days || {}).forEach(function (k) { days[k] = Object.assign({}, stored.days[k]); });
    Object.keys(state.days || {}).forEach(function (k) {
      var prev = days[k] || {}, mine = state.days[k] || {};
      /* The stored day wins for every key this layer does not own - the
         challenge buckets, the lesson count - and the counters are the larger
         of the two so neither side can walk the other back. */
      days[k] = Object.assign({}, mine, prev, {
        answers: Math.max(prev.answers || 0, mine.answers || 0),
        correct: Math.max(prev.correct || 0, mine.correct || 0),
      });
    });
    out.days = days;
    out.log = (stored.log || []).concat(state.log || []).slice(-200);
    state = out;
    syncedGems = out.gems;
    try { localStorage.setItem(KEY, JSON.stringify(out)); } catch (_) {}
  }
  /* The approved rule, corrected by Omar: a lost heart stays lost. Only when
     all five are gone does the five-minute timer start, and when it runs out
     all five come back together. Settled on load and on every repaint so it
     survives a closed tab. */
  function settle() {
    var changed = false;
    if (state.hearts === 0 && state.lockedUntil && Date.now() >= state.lockedUntil) {
      state.hearts = MAX_HEARTS;
      state.lockedUntil = 0;
      changed = true;
    }
    /* A partial deficit heals once a whole day has passed since the first heart
       was lost; the count itself does not creep back before that. */
    if (state.hearts > 0 && state.hearts < MAX_HEARTS && state.deficitDay && state.deficitDay !== today()) {
      state.hearts = MAX_HEARTS;
      changed = true;
    }
    if (state.hearts >= MAX_HEARTS && state.deficitDay) { state.deficitDay = null; changed = true; }
    if (changed) save();
  }
  function locked() { return Date.now() < state.lockedUntil; }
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
    /* An exam is a scored paper, not a game round: no heart moves and no gem is
       paid there, whoever calls this - the click handler, the course modules'
       buzz(), or anything added later. */
    if (examPage()) return;
    state.hearts = Math.max(0, state.hearts - 1);
    /* The timer starts only when the last heart is gone; the day of the first
       loss is what the daily refill counts from. */
    if (state.hearts === 0) state.lockedUntil = Date.now() + LOCK_MS;
    if (!state.deficitDay) state.deficitDay = today();
    markDay(false); save(); paint();
  }
  function onRight() {
    /* An exam is a scored paper, not a game round: no heart moves and no gem is
       paid there, whoever calls this - the click handler, the course modules'
       buzz(), or anything added later. */
    if (examPage()) return;
    state.gems += 1;
    state.hearts = Math.min(MAX_HEARTS, state.hearts + 1);
    if (state.hearts >= MAX_HEARTS) state.deficitDay = null;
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
    /* An assessment screen carries no game chrome at all. Hearts already left
       the tests, and the leftover gem-and-streak pill above a result read as an
       error rather than a reward. */
    if (examPage()) { if (bar) { bar.remove(); bar = null; } return null; }
    var page = document.querySelector('#app .a1-page') || document.querySelector('#app .u2-page') || document.querySelector('#app .practice-page');
    if (!page) { if (bar) { bar.remove(); bar = null; } return null; }
    /* Lesson screens swap actions as they advance: a1next on the model cards,
       a1check while answering, a1advance on the feedback card. The bar must
       survive all of them, or the learner never sees the heart leave or the
       gem land. .a1-top is the lesson header on every one of those cards. */
    /* A lesson screen is the only place the bar belongs. `.path-row` also appears
       on the unit map and the level list, and the bar must not be inserted there:
       the map is a flex column of path rows, and putting the bar at its top made
       the page re-lay-out against the observer without settling. */
    var isLesson = page.matches('.practice-page, .u2-page') || !!page.querySelector('.a1-top, [data-action="a1check"], [data-action="a1next"], [data-action="a1advance"], [data-action^="a1opt-"], [data-action^="a1card-"], [data-action="b1-task-check"], [data-action="b1-task-next"], [data-action^="b1-pick-"], .practice-page, .u2-page');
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
    /* The button stays tappable without enough gems so the learner is told why
       it does nothing, instead of tapping a dead control. */
    var hint = hintEl();
    if (state.gems < HINT_COST && hint && !hintUsed(hint)) {
      toast('لا يوجد لديك جواهر كافية');
      return;
    }
    revealHint();
  }, true);

  /* Exams are a scored paper, not a game round. On an exam page the bar keeps
     the gems and the streak but shows no hearts, a wrong answer costs nothing,
     and the check button never locks: the paper runs to the end and is scored
     as a whole. Lessons and games keep the economy exactly as it was. */
  function examPage() {
    /* Exams and every unit test run without hearts: no heart is spent, nothing
       freezes, and the pass mark alone decides - a test is where a learner has
       to be free to be wrong. The lesson checks keep them. stage is the course
       page's own screen name, and every test and exam screen carries test or
       exam in it on every level. */
    try {
      if (typeof stage === 'string' && /(^|-)(test|exam)/.test(stage)) return true;
    } catch (e) { /* fall back to the page class */ }
    /* B2, C1 and C2 play a unit test on their practice screen, with the paper
       in a run object and the mode saying which paper it is. The stage name says
       nothing there, so the mode decides. */
    /* The A1 unit test finishes on the shared result screen, which carries no
       test in its name: the run it belongs to says what it is. */
    try { if (typeof a1r !== 'undefined' && a1r && (a1r.mode === 'test' || a1r.mode === 'review47' || a1r.mode === 'final48')) return true; } catch (e) {}
    try { if (typeof b2Run !== 'undefined' && b2Run && b2Run.mode === 'test') return true; } catch (e) {}
    try { if (typeof c1Run !== 'undefined' && c1Run && c1Run.mode === 'test') return true; } catch (e) {}
    try { if (typeof c2Run !== 'undefined' && c2Run && c2Run.mode === 'test') return true; } catch (e) {}
    return !!document.querySelector('.a1-page.exam-page');
  }
  /* Whether the last paint drew an exam page. The bar is otherwise only redrawn
     on a lock timer, so leaving an exam used to keep the exam bar - no hearts -
     on the lesson that came next. The timer compares this and repaints. */
  var lastExamPaint = null;

  function paint() {
    /* The course page pays lesson gems and the daily challenge straight into
       the record, so the bar shows the stored balance rather than this layer's
       page-load snapshot; the delta baseline moves with it. */
    try {
      var live = load();
      state.gems = live.gems;
      state.hearts = live.hearts;
      state.streak = live.streak;
      state.lockedUntil = live.lockedUntil;
      state.deficitDay = live.deficitDay;
      syncedGems = live.gems;
    } catch (_) {}
    settle();
    var el = ensureBar();
    dropStrays(el);
    if (!el) return;
    var isExam = examPage();
    lastExamPaint = isExam;
    var hearts = '';
    if (!isExam) {
      for (var i = 0; i < MAX_HEARTS; i++) {
        hearts += '<span class="game-heart' + (i < state.hearts ? ' on' : '') + '">♥</span>';
      }
    }
    var lock = !isExam && locked()
      ? '<span class="game-lock" title="hearts refill">&#9203; ' + fmt(lockLeft()) + '</span>'
      : '';
    var hint = hintEl();
    var hintBtn = hint
      ? '<button type="button" class="game-group game-hint' + (hintUsed(hint) ? ' used' : '') +
        '" data-game-hint="1" aria-label="' + (typeof target === "string" && target === "ar" ? "Подсказка" : "التلميح") + '"' +
        (state.gems < HINT_COST && !hintUsed(hint) ? ' aria-disabled="true"' : '') + '>' +
        BULB + '</button>'
      : '';
    /* Spread across the bar: hearts at one edge, the streak at the far edge,
       the hint and the gems between them. */
    var html =
      (isExam ? '' : '<span class="game-group" aria-label="hearts">' + hearts + '</span>') +
      hintBtn +
      '<span class="game-group game-gems" aria-label="gems">' + GEM + dn(state.gems) + '</span>' +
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
    /* The check button greys out the moment the last heart goes, and a grey
       button explains nothing. Whenever the lock is on, the reason and the
       return time sit right under the bar in the learner's own language, and
       the one-second repaint keeps the countdown honest. */
    var lockNote = document.getElementById('game-lock-note');
    if (!isExam && locked() && bar && bar.isConnected) {
      if (!lockNote) {
        lockNote = document.createElement('p');
        lockNote.id = 'game-lock-note';
        lockNote.className = 'game-lock-note';
        lockNote.setAttribute('role', 'status');
        bar.parentNode.insertBefore(lockNote, bar.nextSibling);
      }
      var lockMsg =
        document.documentElement.lang === 'ar'
          ? 'نفدت القلوب. تعود كلها بعد ' + fmt(lockLeft()) + ' وتكمل من هنا.'
          : 'Сердца закончились. Они вернутся через ' + fmt(lockLeft()) + ' — и вы продолжите отсюда.';
      if (lockNote.textContent !== lockMsg) lockNote.textContent = lockMsg;
    } else if (lockNote) lockNote.remove();
  }

  function toast(msg) {
    var t = document.createElement('div');
    t.className = 'game-toast';
    t.textContent = msg;
    document.querySelector('#app .a1-page').appendChild(t);
    setTimeout(function () { t.remove(); }, 2700);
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
    /* Every level checks with its own action, so the heart lock has to know all
       of them: it used to fire on the literal 'a1check' only, which left the
       lock decorative on A2, B1, B2, C1 and C2 - a locked learner could keep
       answering there and even win a heart back mid-lock. */
    var CHECK_ACTIONS = {
      a1check: 1,
      check: 1,
      'a2check': 1,
      'b1-task-check': 1,
      'b2-task-check': 1,
      'c1-task-check': 1,
      'c2-task-check': 1,
    };
    var isCheck = !!CHECK_ACTIONS[action];
    if (isCheck && examPage()) return;
    if (isCheck && locked()) {
      ev.preventDefault(); ev.stopPropagation();
      /* Repaint first, so the pill in the bar and the line in the toast are the
         same reading. The pill is redrawn on a one-second timer, and a throttled
         or late tick left the two numbers a few seconds apart on screen. */
      paint();
      toast((document.documentElement.lang === 'ar' ? 'انتهت القلوب · تعود بعد ' : 'Сердца закончились · вернутся через ') + fmt(lockLeft()));
      return;
    }
    if (!isCheck) return;
    last = null;
    setTimeout(function () {
      var kind = feedbackKind();
      if (kind === last) return;
      last = kind;
      if (kind === 'wrong') onWrong();
      if (kind === 'right') onRight();
    }, 350);
  }, true);

  /* Repaint while a lock is pending, not only while it is still running: at
     the last second locked() turns false and the interval used to stop
     painting, so the bar froze on 0:01 and settle() never ran to give the
     five hearts back. Once the refill has happened lockedUntil is 0 and the
     interval goes quiet again. */
  setInterval(function () { if (locked() || state.lockedUntil || examPage() !== lastExamPaint) paint(); }, 1000);
  /* The course page tells the bar when a written answer was revealed or a
     question missed, so one heart economy runs the whole app. */
  window.LISANGame = {
    wrong: onWrong,
    right: onRight,
    hearts: function () { return state.hearts; },
    gems: function () { return state.gems; },
    refresh: function () { paint(); },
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
