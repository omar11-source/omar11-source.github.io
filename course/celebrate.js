/* ---------- celebration: the screen a learner sees after finishing a lesson ----------
   The numbers live in the same store the game layer uses ("lisan.game.v1"), so hearts,
   gems and the streak are one set of facts across the whole course. A finished lesson
   pays 10 gems and counts the day for the streak. */
const CHEER_SRC = "cheer.ogg";
const CG_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 20.6 4.7 13.4A4.9 4.9 0 0 1 12 6.5a4.9 4.9 0 0 1 7.3 6.9z" fill="currentColor"/></svg>';
const CG_GEM = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.2 3h7.6l4.2 5.6L12 21 4 8.6z" fill="currentColor"/><path d="M4 8.6h16" stroke="rgba(6,42,40,.45)" stroke-width="1.1"/></svg>';
const CG_STAR = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.6l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.5 6.1 20.6l1.2-6.5L2.5 9.5l6.6-.9z" fill="currentColor"/></svg>';
const CG_FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2.5c3.4 3.6 5.5 6.2 5.5 9.2a5.5 5.5 0 1 1-11 0c0-2 .9-3.6 2.2-5.1.4 1 .9 1.7 1.6 2.2.6-2.2 1-4.1 1.7-6.3z" fill="currentColor"/></svg>';

const cgDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const cgNum = (v) => new Intl.NumberFormat(ar() ? "ar-EG" : "ru-RU").format(v);
function cgStore() {
  try {
    const s = JSON.parse(localStorage.getItem("lisan.game.v1") || "{}");
    return {
      hearts: typeof s.hearts === "number" ? s.hearts : 5,
      gems: typeof s.gems === "number" ? s.gems : 0,
      streak: s.streak && typeof s.streak.count === "number" ? s.streak : { count: 0, lastDay: null },
      lockedUntil: typeof s.lockedUntil === "number" ? s.lockedUntil : 0,
      days: s.days && typeof s.days === "object" ? s.days : {},
      log: Array.isArray(s.log) ? s.log : [],
    };
  } catch (_) {
    return { hearts: 5, gems: 0, streak: { count: 0, lastDay: null }, lockedUntil: 0, days: {}, log: [] };
  }
}
/* A finished lesson: pay the gems, count the day for the streak, remember the lesson. */
function cgAward() {
  const s = cgStore(),
    day = cgDay(),
    st = s.streak;
  if (st.lastDay !== day) {
    let gap = 1;
    if (st.lastDay) {
      const a = new Date(`${st.lastDay}T00:00:00`),
        b = new Date(`${day}T00:00:00`);
      gap = Math.round((b - a) / 86400000);
    }
    st.count = gap === 1 && st.lastDay ? st.count + 1 : 1;
    st.lastDay = day;
  }
  const today = s.days[day] || { answers: 0, correct: 0 };
  today.lessons = (today.lessons || 0) + 1;
  s.days[day] = today;
  s.gems += 10;
  s.log = [...s.log, { at: Date.now(), kind: "lesson" }].slice(-200);
  try {
    localStorage.setItem("lisan.game.v1", JSON.stringify(s));
  } catch (_) {}
  return s;
}
/* The cheer plays on the tap that opens this screen, so no browser blocks it.
   The sound preference is one switch the learner owns ("lisan.sound" = "off"). */
function cgCheer() {
  try {
    if (localStorage.getItem("lisan.sound") === "off") return;
    let el = document.getElementById("lisan-cheer");
    if (!el) {
      el = document.createElement("audio");
      el.id = "lisan-cheer";
      el.preload = "auto";
      el.src = CHEER_SRC;
      el.setAttribute("playsinline", "");
      document.body.appendChild(el);
    }
    el.currentTime = 0;
    const played = el.play();
    if (played && played.catch) played.catch(() => {});
  } catch (_) {}
}
function a1Celebrate() {
  const l = a1lesson(),
    r = a1r || {},
    ls = a1track(a1u)?.lessons || [],
    i = ls.findIndex((x) => x.id === l.id),
    next = i >= 0 ? ls[i + 1] : null,
    s = cgAward(),
    score = typeof r.score === "number" ? r.score : 0,
    total = Array.isArray(r.list) ? r.list.length : 0,
    tile = (icon, value, label) =>
      `<div class="celebrate-tile"><span class="celebrate-icon">${icon}</span><bdi class="celebrate-value">${cgNum(value)}</bdi><span class="celebrate-label">${e(label)}</span></div>`;
  return `<section class="a1-page celebrate-page">
 <p class="celebrate-kicker">${t("أحسنت!", "Отлично!")}</p>
 <h1 class="celebrate-title">${t("خلصت الدرس!", "Урок пройден!")}</h1>
 <p class="celebrate-sub">${e(l.title)}${total ? ` · <bdi>${cgNum(score)} / ${cgNum(total)}</bdi> ${t("من أول محاولة", "с первой попытки")}` : ""}</p>
 <div class="celebrate-stage"><img class="celebrate-mascot" src="mascot-blob.png" alt="" width="481" height="486" decoding="async"></div>
 <div class="celebrate-tiles">${tile(CG_HEART, s.hearts, t("قلوب", "Сердца"))}${tile(CG_GEM, s.gems, t("جواهر", "Кристаллы"))}${tile(CG_STAR, score * 10, t("نقاط", "Очки"))}</div>
 <p class="celebrate-streak">${CG_FLAME}${s.streak.count === 1 ? t("أول يوم في السلسلة", "Первый день серии") : t(`${cgNum(s.streak.count)} أيام متتالية`, `${cgNum(s.streak.count)} дней подряд`)}</p>
 <div class="celebrate-actions">${next ? button(t("الدرس التالي", "Следующий урок"), "a1next-lesson") : button(t("العودة إلى المسار", "К маршруту"), "a1unitback")}${next ? button(t("العودة إلى المسار", "К маршруту"), "a1unitback", "text") : ""}</div>
</section>`;
}
