/* LISAN game layer: hearts, gems and the streak flame.
   Rules (from the product owner):
     - 5 hearts. A wrong answer costs one. At zero, answering unlocks again after 5 minutes.
     - A win adds a heart back (up to 5) and adds gems.
     - The streak flame counts consecutive days with activity.
   Kept in its own storage key so it can never corrupt the study document.
   Presentation only: it observes the course page and never rewrites course state. */
(function () {
  var MAX_HEARTS = 5, LOCK_MS = 5 * 60 * 1000;
  /* The balance belongs to the signed-in account, not to the device. Only the
     user id is read out of the shell's session; no token is copied, stored or
     logged. With no session the guest record is used, so guest progress is
     never touched by an account. */
  function accountId() {
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k || !/auth-token|supabase|sb-[a-z0-9]+-auth/i.test(k)) continue;
        var v = JSON.parse(localStorage.getItem(k) || '{}');
        var id =
          (v && v.user && v.user.id) ||
          (v && v.currentSession && v.currentSession.user && v.currentSession.user.id) ||
          (v && v.session && v.session.user && v.session.user.id) ||
          null;
        if (id) return String(id);
      }
    } catch (_) {}
    return null;
  }
  var ACCOUNT = accountId();
  /* Omar: the whole bar is per track as well as per account - hearts, gems,
     points, streak and the refill lock. The record is keyed by the track the
     page is showing, which the course page publishes as window.LISAN_TRACK.
     A record from before this change (no track suffix) is moved to the first
     track opened after the update, and never overwrites an existing one. */
  function trackName() {
    var t = '';
    try { t = String(window.LISAN_TRACK || ''); } catch (_) {}
    return t === 'ar' || t === 'ru' ? t : null;
  }
  function keyName() {
    var base = ACCOUNT ? 'lisan.game.v1.' + ACCOUNT : 'lisan.game.v1';
    var tk = trackName();
    if (!tk) return base;
    var key = base + '.' + tk;
    try {
      if (localStorage.getItem(key) === null) {
        var legacy = localStorage.getItem(base);
        if (legacy !== null) {
          localStorage.setItem(key, legacy);
          localStorage.removeItem(base);
        }
      }
    } catch (_) {}
    return key;
  }
  var KEY = keyName();
  /* QA only: ?hearts=off on the URL, or lisan.hearts.off in storage, keeps the
     heart economy out of the way so a walker can reach a fail layer, a retake or
     a lock-free run without waiting out the five-minute refill. It defaults off,
     it changes nothing a learner sees unless they ask for it, and the bar says
     so in plain sight while it is on. */
  var QA_NO_HEARTS = /[?&]hearts=off(&|$)/.test(location.search) || (function () {
    try { return localStorage.getItem('lisan.hearts.off') === '1'; } catch (_) { return false; }
  })();
  /* A learner arrives with enough gems for six clues, so the bulb in the bar is
     never a dead control on the first screens. The owner's rule (Dec 30): the
     clue keeps its 5-gem price, and the opening balance is 30. */
  var START_GEMS = 30;
  /* Omar: a brand-new learner opens with 50 gems and 50 stars; an existing
     account keeps whatever balance it has, even under 50. The grant is applied
     only when there is no saved record at all. */
  var START_POINTS = 50;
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
  /* Omar: a level-exam pass pays points as well as gems, so the bar carries a
     points counter for them to land on. Same flat-fill rule as the gem. */
  var POINTS = '<svg class="game-point" viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" focusable="false"><path d="M12 2.6l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5-5.8-3.1-5.8 3.1 1.1-6.5L2.6 9.4l6.5-.9z" fill="currentColor"/></svg>';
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
    /* An exam and a unit test show nothing and spend nothing: the bulb was the
       one control that could still take gems on a scored paper, so it is not
       offered there at all. */
    if (examPage()) return null;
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

  /* The clue is opened from two places - the bulb in the bar and the card's own
     «أظهر التلميح» - and both must cost the same five gems. This is the one door
     they share; it returns false when the learner cannot pay, so the caller
     leaves the clue folded instead of giving it away. */
  function openHint() {
    var el = hintEl();
    if (!el) return true;
    if (hintUsed(el)) { el.hidden = false; return true; }
    if (state.gems < HINT_COST) {
      toast(say('لا يوجد لديك جواهر كافية', 'Недостаточно кристаллов'));
      return false;
    }
    revealHint();
    return true;
  }

  function today() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  /* The seeded numbers a capture paints. load() answers with them while the
     flag is set, so every paint - and paint() reloads the record each time -
     shows the poster state without the record ever being written. */
  var captureOverride = null;
  var hadRecord = false;
  function load() {
    var base;
    try {
      var rawRecord = localStorage.getItem(keyName());
      hadRecord = !!rawRecord;
      var s = JSON.parse(rawRecord || '{}');
      base = {
        hearts: typeof s.hearts === 'number' ? s.hearts : MAX_HEARTS,
        gems: typeof s.gems === 'number' ? s.gems : START_GEMS,
        points: typeof s.points === 'number' ? s.points : 0,
        streak: s.streak && typeof s.streak.count === 'number' ? s.streak : { count: 0, lastDay: null },
        lockedUntil: typeof s.lockedUntil === 'number' ? s.lockedUntil : 0,
        deficitDay: typeof s.deficitDay === 'string' ? s.deficitDay : null,
        examPaid: s.examPaid && typeof s.examPaid === 'object' && !Array.isArray(s.examPaid) ? s.examPaid : {},
        seeded: s.seeded === true,
        opening: s.opening === true,
        days: s.days && typeof s.days === 'object' ? s.days : {},
        log: Array.isArray(s.log) ? s.log : [],
      };
    } catch (_) {
      base = { hearts: MAX_HEARTS, gems: START_GEMS, points: 0, streak: { count: 0, lastDay: null }, lockedUntil: 0, deficitDay: null, seeded: true, days: {}, log: [] };
    }
    if (CAPTURE && captureOverride) {
      base.gems = captureOverride.gems;
      base.points = captureOverride.points;
      base.hearts = captureOverride.hearts;
      base.streak = { count: captureOverride.streak, lastDay: base.streak && base.streak.lastDay };
    }
    return base;
  }
  var state = load();
  var syncedGems = state.gems;
  var syncedPoints = state.points || 0;
  /* QA capture: a seeded screen for the store poster, reachable only through
     ?capture=celebrate. While it is set the layer never writes, so a capture
     leaves the profile exactly as it found it. */
  var CAPTURE = /[?&]capture=celebrate(?:&|$)/.test(location.search);
  /* One-time seeding. A device that was already in use before the opening
     balance existed carries a saved state with 0 gems, so the rule is applied
     once per device (the `seeded` flag) rather than only to a brand-new one:
     the balance is topped up to the opening 30 and never again. */
  if (!state.seeded) {
    /* The old rule topped an unseeded device up to the opening balance. Omar:
       an existing account keeps its balance untouched, so only the flag is set
       now and no gem moves. */
    state.seeded = true;
    if (!CAPTURE) try { localStorage.setItem(keyName(), JSON.stringify(state)); } catch (_) {}
  }
  /* A profile with no saved record is new: it opens with the opening balance.
     A profile that has a record keeps it exactly, whatever it holds. */
  if (!state.opening && !hadRecord) {
    state.gems = START_POINTS === 50 ? 50 : START_GEMS;
    state.points = START_POINTS;
    state.opening = true;
    if (!CAPTURE) try { localStorage.setItem(keyName(), JSON.stringify(state)); } catch (_) {}
  }
  /* The course page writes this same record: lesson gems and the daily
     challenge buckets. Writing this page-load snapshot back erased them, so
     the stored record is the base and only this layer's own fields are applied
     on top of it, gems as a delta from what this layer last wrote. */
  function save() {
    if (CAPTURE) return;
    state.log = state.log.slice(-200);
    var stored = load();
    var out = stored;
    out.gems = (typeof stored.gems === 'number' ? stored.gems : state.gems) + (state.gems - syncedGems);
    out.points = (typeof stored.points === 'number' ? stored.points : (state.points || 0)) + ((state.points || 0) - syncedPoints);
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
    syncedPoints = out.points || 0;
    try { localStorage.setItem(keyName(), JSON.stringify(out)); } catch (_) {}
  }
  /* The approved rule, corrected by Omar: a lost heart stays lost. Only when
     all five are gone does the five-minute timer start, and when it runs out
     all five come back together. Settled on load and on every repaint so it
     survives a closed tab. */
  var autoShown = false;
  function settle() {
    var changed = false;
    if (state.hearts > 0) autoShown = false;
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
  /* Every control that spends a heart. Shared: the lock handler swallows these
     clicks and the paint greys them out, and both must agree on the list. */
  var CHECK_ACTION_LIST = ['a1check', 'check', 'a2check', 'b1-task-check', 'b2-task-check', 'c1-task-check', 'c2-task-check'];
  function locked() { return !QA_NO_HEARTS && Date.now() < state.lockedUntil; }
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
    if (QA_NO_HEARTS) return;
    state.hearts = Math.max(0, state.hearts - 1);
    /* The timer starts only when the last heart is gone; the day of the first
       loss is what the daily refill counts from. */
    if (state.hearts === 0) state.lockedUntil = Date.now() + LOCK_MS;
    if (!state.deficitDay) state.deficitDay = today();
    markDay(false); save(); paint();
    /* Omar: the moment the last heart goes, the offer comes to the learner
       instead of waiting behind a link. Once per depletion - the flag clears as
       soon as a heart is back, so a second run out offers again. */
    if (state.hearts === 0 && !autoShown) {
      autoShown = true;
      setTimeout(openShop, 420);
    }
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

  /* Omar: points buy hearts. One price in one place - a level-exam pass refills
     the hearts for free, so this is the only way points turn back into a heart.
     The price is a single constant so it can move without hunting the code. */
  var HEART_PRICE = 20;
  function arUI() { return document.documentElement.lang === 'ar'; }
  function say(a, r) { return arUI() ? a : r; }
  function heartsRow() {
    var out = '';
    for (var i = 0; i < MAX_HEARTS; i++) {
      out += '<span class="game-heart' + (i < state.hearts ? ' on' : '') + '">♥</span>';
    }
    return out;
  }
  function canBuy() { return state.hearts < MAX_HEARTS && (state.points || 0) >= HEART_PRICE; }
  function closeShop() { var el = document.getElementById('game-shop'); if (el) el.remove(); }
  /* Both entries - the hearts in the bar and the locked note - open this one
     dialog, so there is a single place that shows the balance and the price. */
  function openShop() {
    /* Omar: the purchase exists only when the hearts are all gone. Tapping the
       hearts in the bar does nothing at any count, and there is no other door:
       the locked note is the sole way in. */
    if (state.hearts > 0) return;
    closeShop();
    var el = document.createElement('div');
    el.id = 'game-shop';
    el.className = 'game-shop';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML =
      '<div class="game-shop-card">' +
      '<h2 class="game-shop-title">' + say('اشترِ قلبًا', 'Купить сердце') + '</h2>' +
      '<p class="game-shop-hearts">' + heartsRow() + '</p>' +
      '<p class="game-shop-line">' + say('رصيدك', 'Ваш баланс') + ': <b>' + POINTS + dn(state.points || 0) + '</b></p>' +
      '<p class="game-shop-line">' + say('سعر القلب', 'Цена сердца') + ': <b>' + POINTS + dn(HEART_PRICE) + '</b></p>' +
      '<div class="game-shop-actions">' +
      '<button type="button" class="game-shop-buy" data-game-buy="1"' + (canBuy() ? '' : ' disabled') + '>' + say('اشترِ', 'Купить') + '</button>' +
      '<button type="button" class="game-shop-close" data-game-shop-close="1">' + say('إغلاق', 'Закрыть') + '</button>' +
      '</div></div>';
    el.addEventListener('click', function (ev) { if (ev.target === el) closeShop(); });
    document.body.appendChild(el);
  }
  function buyHeart() {
    /* Read the record again before spending: the course page writes the same
       one, and a stale snapshot would walk its points back. */
    var live = load();
    state.points = typeof live.points === 'number' ? live.points : 0;
    state.hearts = live.hearts;
    syncedGems = live.gems;
    syncedPoints = state.points;
    if (state.hearts >= MAX_HEARTS) { closeShop(); toast(say('قلوبك ممتلئة', 'Сердца уже полны')); return; }
    if (state.points < HEART_PRICE) { toast(say('لا يوجد لديك نقاط كافية', 'Недостаточно очков')); return; }
    state.points -= HEART_PRICE;
    state.hearts = Math.min(MAX_HEARTS, state.hearts + 1);
    /* A bought heart has to be usable: the lock is what stops a learner at zero,
       so one heart clears it. */
    if (state.hearts > 0) state.lockedUntil = 0;
    if (state.hearts >= MAX_HEARTS) state.deficitDay = null;
    save();
    paint();
    closeShop();
    toast(say('صار عندك قلب زيادة', 'Сердце куплено'));
  }

  var bar = null, lastHtml = null;
  /* Gems and points that have been paid but have not landed in the bar yet.
     paint() shows the balance minus this, so the counter goes up when the
     fly-in arrives instead of being right before anything moves. */
  var hold = { gems: 0, points: 0 };
  /* A level-exam pass pays once, ever. The layer's own Set lasts a page
     session, so the flag lives in the record: reopening the result, or
     reloading and opening it again, pays nothing and animates nothing. */
  function payExam(key, gems, points, refill) {
    var stored = load();
    var paid = stored.examPaid || {};
    if (paid[key]) return null;
    paid[key] = Date.now();
    stored.examPaid = paid;
    stored.gems = (stored.gems || 0) + gems;
    stored.points = (stored.points || 0) + points;
    /* Only the final exam puts the hearts back. A unit exam or the exercises
       test pays its purse and leaves the hearts exactly where they were. */
    if (refill) {
      stored.hearts = MAX_HEARTS;
      stored.lockedUntil = 0;
      stored.deficitDay = null;
    }
    stored.seeded = true;
    state = stored;
    syncedGems = stored.gems;
    syncedPoints = stored.points;
    try { localStorage.setItem(keyName(), JSON.stringify(stored)); } catch (_) {}
    return { gems: gems, points: points };
  }
  /* Omar: the reward lands in the bar, not on the tile. The course page pays
     first, then calls this with the amounts it paid; the dots leave the reward
     tile and arrive on the counter, and the counter ticks up as they land. */
  function flyReward(opts) {
    var gems = Math.max(0, Number(opts && opts.gems) || 0);
    var points = Math.max(0, Number(opts && opts.points) || 0);
    if (!gems && !points) return;
    var DUR = 820;
    var flyer = document.createElement('div');
    flyer.className = 'game-fly-layer';
    document.body.appendChild(flyer);
    var last = 0;
    /* Omar: no small dots. What travels is the value itself - one clear chip
       carrying the gem (or the star) and the +50, from the tile to its counter,
       and it is gone the instant it arrives. */
    function flyChip(src, cls, destSel, amount, icon) {
      var dest = bar && bar.querySelector(destSel);
      if (!src || !dest || !amount) return 0;
      var a = src.getBoundingClientRect(), b = dest.getBoundingClientRect();
      var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
      var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
      var chip = document.createElement('span');
      chip.className = 'game-fly-chip ' + cls;
      chip.innerHTML = icon + '<bdi>+' + dn(amount) + '</bdi>';
      chip.style.left = (a.left + a.width / 2) + 'px';
      chip.style.top = (a.top + a.height / 2) + 'px';
      chip.style.setProperty('--dx', dx + 'px');
      chip.style.setProperty('--dy', dy + 'px');
      chip.style.setProperty('--dur', DUR + 'ms');
      flyer.appendChild(chip);
      last = Math.max(last, DUR);
      return 1;
    }
    /* Nothing in the app ever marked a tile as the flight's origin, so every
       fly looked for [data-fly-gems], found nothing and returned without drawing
       - the animation had never run. The origin falls back to the reward tiles
       of the finish layer, which is where the numbers are shown. */
    var tiles = document.querySelectorAll('#cg-celebrate-layer .celebrate-tile');
    var srcG = document.querySelector('[data-fly-gems]') || tiles[0] || document.querySelector('#cg-celebrate-layer');
    var srcP = document.querySelector('[data-fly-points]') || tiles[1] || tiles[0] || document.querySelector('#cg-celebrate-layer');
    var any = flyChip(srcG, 'gem', '[data-game-gems]', gems, GEM) +
      flyChip(srcP, 'point', '[data-game-points]', points, POINTS);
    if (!any) { flyer.remove(); hold.gems = 0; hold.points = 0; paint(); return; }
    /* The layer holds nothing but the dots, and it goes the moment the last one
       lands - not after the counter finishes, which left them resting on the
       numbers for a third of a second. */
    setTimeout(function () { if (flyer.parentNode) flyer.remove(); }, last + 60);
    var t0 = 0, TICK = 340;
    function frame(now) {
      if (!t0) t0 = now;
      var k = Math.min(1, Math.max(0, (now - t0 - last) / TICK));
      var e = k * k * (3 - 2 * k);
      hold.gems = Math.round(gems * (1 - e));
      hold.points = Math.round(points * (1 - e));
      paint();
      if (k < 1) requestAnimationFrame(frame);
      else { hold.gems = 0; hold.points = 0; paint(); flyer.remove(); }
    }
    hold.gems = gems;
    hold.points = points;
    paint();
    /* A hidden tab - or a browser that never gives us a frame - stops
       requestAnimationFrame dead. The hold would then stay on, and the bar would
       show a balance the learner does not have for the rest of the session. This
       lands the real numbers on a timer whatever the frame loop does; when the
       loop is running it has already finished by then and this is a no-op. */
    setTimeout(function () {
      if (!hold.gems && !hold.points && !flyer.parentNode) return;
      hold.gems = 0;
      hold.points = 0;
      try { paint(); } catch (_) {}
      if (flyer.parentNode) flyer.remove();
    }, last + TICK + 450);
    requestAnimationFrame(frame);
  }
  /* At most one bar may exist at any time. A re-render can leave the old bar
     behind (or re-attach a cached page with the bar inside it), and the learner
     then sees the same row twice. Every paint enforces the invariant. */
  function dropStrays(keep) {
    var all = document.querySelectorAll('.game-bar');
    for (var i = 0; i < all.length; i++) if (all[i] !== keep) all[i].remove();
  }
  function ensureBar() {
    /* Omar: the full bar belongs on every page, exams included. A paper is a
       scored round, but the learner still has a balance, and hiding it made the
       result screens look like a different app. What stays out of a paper is
       the economy (no heart moves, no gem is paid) and the lock note - not the
       status row. */
    /* A finish layer is a full-screen screen of its own, painted over the page
       underneath: a bar put into the page would sit behind it and never be
       seen. The layer comes first when it is on screen. */
    /* The speaking step is a lesson stage too: it is the last screen of a lesson,
       and it carries no .a1-page of its own, so the bar used to vanish the moment
       the learner reached it. */
    var page = document.querySelector('#app #cg-celebrate-layer') || document.querySelector('#app .a1-page') || document.querySelector('#app .u2-page') || document.querySelector('#app .practice-page') || document.querySelector('#app .speak-step');
    if (!page) { if (bar) { bar.remove(); bar = null; } return null; }
    /* Lesson screens swap actions as they advance: a1next on the model cards,
       a1check while answering, a1advance on the feedback card. The bar must
       survive all of them, or the learner never sees the heart leave or the
       gem land. .a1-top is the lesson header on every one of those cards. */
    /* A lesson screen is the only place the bar belongs. `.path-row` also appears
       on the unit map and the level list, and the bar must not be inserted there:
       the map is a flex column of path rows, and putting the bar at its top made
       the page re-lay-out against the observer without settling. */
    var isLesson = page.matches('.practice-page, .u2-page, .celebrate-page, .speak-step') || examPage() || !!page.querySelector('.a1-top, [data-action="a1check"], [data-action="a1next"], [data-action="a1advance"], [data-action^="a1opt-"], [data-action^="a1card-"], [data-action="b1-task-check"], [data-action="b1-task-next"], [data-action^="b1-pick-"], .practice-page, .u2-page');
    /* Omar, 2:09 PM: the balance belongs on the map and the unit pages too, not
       only inside a lesson. Those pages are a flex column of path rows, and an
       earlier attempt to put the bar at their top made the page re-lay-out
       against the observer without settling - so it goes in as a sticky row that
       does not take part in that column's sizing. */
    var isMap = !isLesson && !!page.querySelector('.path-row');
    /* Omar: the home page kept its own older row of chips, so the balance there
       was a different component with a different shape - no points chip at all.
       The home page now carries the same bar as every other surface, and its old
       row is an empty placeholder so the header keeps its layout. */
    var isHome = !isLesson && !isMap && (page.matches('.home-page') || !!page.querySelector('[data-home-balance]'));
    /* Omar approved the pinned bar (Telegram 343646479) after reviewing the
       390px frames: the bar mounts on every page - lessons, unit tests and
       exams included - pinned to the top with the back row directly beneath it.
       The ?pinbar=1 preview flag is gone; this is the default. */
    var PIN = true;
    if (!PIN && !isLesson && !isMap && !isHome) { if (bar) { bar.remove(); bar = null; } return null; }
    if (bar && bar.isConnected) { dropStrays(bar); return bar; }
    dropStrays(null);
    lastHtml = null;
    bar = document.createElement('div');
    bar.className = PIN ? 'game-bar game-bar-pinned' : 'game-bar';
    bar.setAttribute('role', 'status');
    if (PIN) {
      /* Above the back row, so the bar is the first thing on the page and the
         back pill sits directly under it. Sticky takes its own space in the
         flow, so the content starts below it without extra padding. */
      var host = document.querySelector('#app main') || page;
      document.documentElement.classList.add('pinbar-on');
      host.insertBefore(bar, host.firstChild);
    } else page.insertBefore(bar, page.firstChild);
    /* A finish layer is a full-screen page whose content is centred: a bar left
       in that flow floats in the middle of the screen. Pinned to the top edge
       here, inline, because the layer is a stacking context of its own and a
       stylesheet rule kept losing to the page's own layout. */
    if (page.id === 'cg-celebrate-layer') {
      bar.style.position = 'fixed';
      bar.style.top = '0';
      bar.style.left = '0';
      bar.style.right = '0';
      bar.style.margin = '0';
      bar.style.zIndex = '70';
      bar.style.borderRadius = '0 0 18px 18px';
      bar.style.paddingTop = 'max(10px, env(safe-area-inset-top))';
    } else if (isMap || isHome) {
      bar.style.position = 'sticky';
      bar.style.top = '0';
      bar.style.zIndex = '30';
      bar.style.flex = '0 0 auto';
      bar.style.margin = '0 0 10px';
    } else if (bar.getAttribute('style')) {
      bar.removeAttribute('style');
    }
    return bar;
  }
  document.addEventListener('click', function (event) {
    var target = event.target;
    var pick = function (sel) { return target && target.closest ? target.closest(sel) : null; };
    if (pick('[data-game-buy-open]')) { event.preventDefault(); openShop(); return; }
    if (pick('[data-game-buy]')) { event.preventDefault(); buyHeart(); return; }
    if (pick('[data-game-shop-close]')) { event.preventDefault(); closeShop(); return; }
    var btn = pick('[data-game-hint]');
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
      state.points = typeof live.points === 'number' ? live.points : 0;
      /* The delta baseline has to move with the snapshot, exactly as the gems
         do. Without this the next save counted the whole balance as a fresh
         delta and paid it in again - a seeded 250 came back as 500 after one
         wrong answer. */
      syncedPoints = state.points;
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
    for (var i = 0; i < MAX_HEARTS; i++) {
      hearts += '<span class="game-heart' + (i < state.hearts ? ' on' : '') + '">♥</span>';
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
      '<span class="game-group" aria-label="' + say('القلوب', 'Сердца') + '">' + hearts + '</span>' +
      hintBtn +
      '<span class="game-group game-gems" aria-label="gems" data-game-gems>' + GEM + dn(state.gems - hold.gems) + '</span>' +
      '<span class="game-group game-points" aria-label="points" data-game-points>' + POINTS + dn((state.points || 0) - hold.points) + '</span>' +
      '<span class="game-group game-streak" aria-label="streak">' + FLAME + dn(state.streak.count) + '</span>' +
      lock +
      (QA_NO_HEARTS ? '<span class="game-group game-qa" aria-label="QA mode">QA</span>' : '');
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
    /* The check control greys out the moment the last heart goes. The comment
       below promised that, but nothing implemented it: the button stayed live
       and the click was swallowed by the lock handler, so a review with no
       hearts left looked frozen - the question never marked and nothing moved.
       Only the buttons this lock disabled are re-enabled when it lifts, so a
       check that is grey for its own reason stays grey. */
    try {
      var checkSel = CHECK_ACTION_LIST.map(function (k) { return '[data-action="' + k + '"]'; }).join(',');
      var checks = checkSel ? document.querySelectorAll('#app ' + checkSel) : [];
      for (var ci = 0; ci < checks.length; ci++) {
        var checkBtn = checks[ci];
        if (!isExam && locked()) {
          if (!checkBtn.disabled) { checkBtn.disabled = true; checkBtn.setAttribute('data-game-locked', '1'); }
        } else if (checkBtn.getAttribute('data-game-locked')) {
          checkBtn.removeAttribute('data-game-locked');
          checkBtn.disabled = false;
        }
      }
    } catch (_) {}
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
      /* The wait has a second way out now: points buy a heart. The button is
         rebuilt only when the message changes, or the countdown would replace
         it every second. */
      if (lockNote.dataset.msg !== lockMsg) {
        lockNote.dataset.msg = lockMsg;
        lockNote.innerHTML =
          '<span>' + lockMsg + '</span><button type="button" class="game-lock-buy" data-game-buy-open="1">' +
          say('اشترِ قلبًا', 'Купить сердце') + '</button>';
      }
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
    /* The same list the paint uses to grey a check control while the lock is
       on: it lives at the top of the module so both can read it. */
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
    /* The page's own code is the one place a heart moves: every level calls
       buzz('good'/'retry') and that pays or charges exactly once. Reading the
       verdict back off the page as well charged a miss twice (5 -> 3) and paid a
       correct answer twice (1 -> 3 hearts, two gems) whenever the feedback line
       happened to match. Kept out of the loop on purpose. */
    if (true) return;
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
    points: function () { return state.points || 0; },
    refresh: function () { paint(); },
    payExam: payExam,
    flyReward: flyReward,
    openHint: openHint,
    openShop: openShop,
    heartPrice: function () { return HEART_PRICE; },
    /* The course page sets the hold before it writes the reward, so the bar
       never paints the new balance for a frame before the dots leave. */
    hold: function (gems, points) {
      hold.gems = Math.max(0, Number(gems) || 0);
      hold.points = Math.max(0, Number(points) || 0);
    },
    /* QA only: seeds the balance for a capture. Refuses without the flag, so a
       real page cannot be handed a fake purse. */
    captureSeed: function (o) {
      if (!CAPTURE || !o) return false;
      captureOverride = {
        points: Number(o.points) || 0,
        gems: Number(o.gems) || 0,
        hearts: typeof o.hearts === 'number' ? o.hearts : MAX_HEARTS,
        streak: typeof o.streak === 'number' ? o.streak : 0,
      };
      state = load();
      syncedGems = state.gems;
      syncedPoints = state.points;
      paint();
      return true;
    },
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
