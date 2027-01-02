"use strict";
// LISAN C2, installed as an additive course module. No networking or speech scoring.
const c2Content = JSON.parse(document.querySelector("#c2-content").textContent);
const c2Audio = JSON.parse(document.querySelector("#c2-audio").textContent);
let c2UnitId = 1;
let c2LessonId = "";
let c2ListeningText = false;
let c2Run = null;
/* Why the submit refused, shown on the confirmation screen. */
let c2SubmitNote = "";
let c2Restart = false;
let c2Mic = null;
let c2MicURL = "";
let c2MicOwner = 0;
let c2MicTimer = null;
let c2RuleUnit = 1;
let c2RuleBack = "c2-unit";
let c2RulePick = null;

const c2Track = () => c2Content.tracks[target];
const c2Units = () => c2Track().units;
const c2Unit = () => c2Units()[c2UnitId - 1];
/* Dialect content is not shown while its MSA replacement is authored: the id
   stays, so saved progress and the lesson data are untouched. */
const C2_HIDDEN = new Set();
const c2Lessons = (u) => u.lessons.filter((l) => !C2_HIDDEN.has(l.id));
const c2Lesson = () => c2Lessons(c2Unit()).find((item) => item.id === c2LessonId);
const c2State = () => (a1state[target].c2StudyV1 ??= { lessons: {}, review: false });
const c2LessonState = (lesson = c2Lesson()) =>
  (c2State().lessons[lesson.id] ??= { complete: false, text: "", oral: false, turn: 0 });
const c2FinalId = () => c2Units().length + 1;
const c2Count = (u) => u.lessons.filter((l) => c2State().lessons[l.id]?.complete).length;
const c2Text = (text, cls = "") => `<p class="${cls}" dir="${studyDir()}" lang="${target}">${e(text)}</p>`;
const c2Button = (label, action, kind = "primary", disabled = false, reason = "") =>
  officialAction(label, `c2-${action}`, "arrow", kind, disabled, reason);
const c2Wrap = (html, extra = "") => `<section class="a1-page stack b1-page c2-page ${/exam/.test(String(stage)) || (typeof c2Run !== "undefined" && c2Run && c2Run.mode === "exam") ? "exam-page" : ""} ${extra}">${c2Content.fixture?'<p class="c2-fixture-marker" dir="ltr">AUDIO QA BUILD. NOT A RELEASE.</p>':""}<p class="c2-local-notice" dir="${uiDir()}">${e(t("تقدّم C2 محفوظ في حسابك ويتزامن بين أجهزتك.", "Прогресс C2 сохраняется в вашем аккаунте и синхронизируется между устройствами."))}</p>${html}</section>`;

/* Post-answer explanation card. `why` is the authored explanation and is never
   used as the pre-answer clue: that is `hint`. */
/* Authored post-answer explanations, keyed by lesson and question index. */
const C2_WHY = (() => {
  try {
    return JSON.parse(document.querySelector("#c2-why").textContent);
  } catch (err) {
    return {};
  }
})();
const c2WhyTextOf = (w) => (typeof w === "string" ? w : w && typeof w === "object" ? w[target] || w.ar || w.ru || "" : "");
/* An authored «ليش؟» text belongs to one audience. The learner's language here
   is Russian on the Arabic track and Arabic on the Russian track; a card written
   in the other language is withheld rather than shown wrong. */
const whyScriptOkC2 = (text) => {
  /* An explanation in one language often quotes the other, so only a text that
     is overwhelmingly the other language is withheld. */
  /* Quoted Russian or Arabic inside an explanation is a citation, not the
     language of the text, so quoted spans are left out of the count. */
  const bare = String(text).replace(/«[^»]*»/g, " ").replace(/"[^"]*"/g, " ");
  const a = (bare.match(/[\u0600-\u06FF]/g) || []).length,
    c = (bare.match(/[\u0400-\u04FF]/g) || []).length;
  if (!a && !c) return true;
  const want = target === "ar" ? c : a,
    other = target === "ar" ? a : c;
  return other <= want;
};
const c2WhyCardOf = (q) => {
  const authored = q && q.whyKey ? C2_WHY[q.whyKey] : "";
  const text = authored || c2WhyTextOf(q && q.why);
  if (!text || !whyScriptOkC2(text)) return "";
  return `<details class="a1-why"><summary class="a1-why-chip">${t("ليش؟", "Почему?")}</summary><div class="a1-why-card" role="note"><span class="a1-why-tag">${t("السبب", "Почему так")}</span><p>${a2BiText(text)}</p></div></details>`;
};
/* See c1RowText: <bdi> around a number survives, every other tag is escaped. */
const c2RowText = (s) =>
  e(String(s)).replace(/&lt;bdi&gt;/g, "<bdi>").replace(/&lt;\/bdi&gt;/g, "</bdi>");
const c2Row = (title, detail, action, done = false, locked = false) =>
  `<button type="button" class="outline row path-row${done ? " complete" : ""}" data-action="c2-${e(action)}"${locked ? " disabled" : ""}><span class="path-node">${officialIcon(done ? "check" : locked ? "lock" : "book")}</span><span class="path-text fill">${c2RowText(title)}<small>${c2RowText(detail)}</small></span>${locked ? "" : officialArrow()}</button>`;
const c2Label = () => levelCaption("C2");
/* The full rule book, reachable from the level page, exactly like A1/A2/B1/B2. */
const c2GrammarEntry = () => levelBookEntry("C2");
const c2FinalName = () => t("المراجعة والاختبار الختامي", "Повторение и итоговый экзамен");
const c2First = () => c2Units().flatMap((u) => u.lessons).find((l) => !c2State().lessons[l.id]?.complete);
const c2ObjectiveLabel = () => t("الأسئلة المصحَّحة تلقائيًّا", "Задания с автоматической проверкой");
const c2Draft = () => c2State().examDraft;
const c2SavedText = () => ({text:"",oral:false,turn:0});
const c2ExamPending = () => (c2State().examProduction ??= c2SavedText());
/* The writing section of the exam survives leaving it: the answers come back
   with their score, so «К заданиям» is not a delete. A new attempt clears them. */
const c2WriteResume = () => {
  const w = c2State().examWrite;
  return w && Array.isArray(w.values)
    ? { i: Math.max(0, Number(w.i) || 0), values: w.values.slice(), score: Number(w.score) || 0, said: "" }
    : { i: 0, values: [], score: 0, said: "" };
};
const c2NewAttempt = () => { delete c2State().examDraft; delete c2State().examProduction; delete c2State().examWrite; };
// The existing shell clamps its local-study envelope at 64,000 UTF-16 code units.
// Leave headroom for scores and for existing course records. Never trim older levels.
const c2StudySize = () => JSON.stringify({study:a1state[target],mistakes:[...unitMistakes[target]]}).length;
const c2DeviceNote = () => t("يُحفَظ تقدّم C2 في حسابك ويتزامن بين أجهزتك.", "Прогресс C2 сохраняется в вашем аккаунте и синхронизируется между устройствами.");
const c2HasSound = (id) => typeof c2Audio[id] === "string";

/* Listening is a property of the CLIP, not of the question: several exam
   items share one recording, and keyed by item index each demanded its own
   full replay before its check would enable. */
const c2HeardKey=(q,i)=>(q&&q.clip&&c2HasSound(q.clip))?"c:"+q.clip:"i:"+i;
const c2AudioView = (id, label, compact = false) => c2HasSound(id)
  /* One player, the app's own: the wide variant was a raw browser <audio controls>,
     which drew its own chrome and Latin digits in the middle of the Arabic page. */
  ? `<button type="button" class="outline b1-audio" data-action="c2-word-${e(id)}" aria-label="${e(label)}" aria-pressed="false">${officialIcon("speaker")}${t("اسمع", "Слушать")}</button><audio class="c2-inline" hidden preload="metadata" src="${e(c2Audio[id])}" data-c2-id="${e(id)}"></audio>`
  : compact ? "" : `<p class="note" role="status">${t("التسجيل غير جاهز في هذه المعاينة.", "В демонстрационной версии запись ещё не готова.")}</p>`;
const c2Badge = (k) => ({read:t("القراءة", "Чтение"), listen:t("الاستماع", "Аудирование"), use:t("اللغة", "Языковые средства")} [k]);
/* The C2 items are tagged read, listen, use and lang. The score has three
   buckets, so lang is scored as the language-in-context bucket; without this
   the total came out as NaN and the result screen printed "ليس رقمًا". */
const c2Bucket = (k) => (k === "listen" ? "listen" : k === "read" ? "read" : "use");
const c2Score = (n,d,out) => `<bdi dir="${uiDir()}">${t(`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} من ${intl(out||d)}`,`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} из ${intl(out||d)}`)}</bdi>`;

/* The exam's scored halves, the same shape as A1-C1: ten typed writing items
   and one graded speaking task, so the paper is 40 + 10 + 10 = 60 with the pass
   at half of it. The open production task (exam.w) stays as ungraded work. */
const c2WriteBank = () => {
  const node = document.querySelector("#c2-exam-writing");
  const d = node ? JSON.parse(node.textContent) : {};
  const list = Array.isArray(d[target]) ? d[target] : [];
  return list.map((q) => ({ ...q, p: q.p || q.prompt || "", answers: q.answers || [] }));
};
const c2SpeakingOn = () => true;
/* The task itself is in the target language, the instruction around it is in
   the learner's, and the moves are sentence stems the learner will actually
   say, so they follow the target language too. */
const C2_SPEAK = () => ({
  prompt: t(
    "اعرض إجراءً واحدًا يعالج ازدحام الطرق في مدينتك: ما هو، ولماذا هو أنسب من غيره، وما اعتراض من يعارضه، وكيف تردّ على اعتراضه.",
    "Предложите одну меру против перегруженных дорог в вашем городе: в чём она, почему она подходит лучше других, какое возражение у её противников и как вы на него ответите.",
  ),
  moves: t(
    ["Предлагаю…", "Это лучше, чем…", "Противники говорят, что…", "На это можно возразить, что…"],
    ["أقترح…", "وهو أنسب من…", "يعترض المعارضون بأنّ…", "ويمكن الردّ بأنّ…"],
  ),
  follow: t(
    "وما أوّل خطوة عملية لو بدأ التنفيذ غدًا؟",
    "А какой первый практический шаг, если начать завтра?",
  ),
});
const c2FullMax = (objective) =>
  (Number(objective) || 0) + (c2WriteBank().length ? 10 : 0) + (c2SpeakingOn() ? 10 : 0);
let c2WriteRun = null,
  c2SpeakRun = null;

function c2LevelCard() {
  return c2Row(c2Label(), t("افتح وحدات C2", "Открыть модули C2"), "map", !!a1state[target].c2StudyV1?.best?.passed);
}
function c2Map() {
  const first = c2First();
  const preview = c2Content.complete || c2Content.fixture ? "" : `<p class="note c2-preview" role="status">${t("قيد البناء. هذه معاينة للتصميم والمحتوى وليست إصدارًا كاملًا.", "Рабочая версия: показ структуры и материалов, не готовый выпуск.")}</p>`;
  return c2Wrap(`${a2Top(c2Label(),t("وحدات التقدّم", `Модули уровня «${levelName("C2")}»`),t("تدرّب على الفهم الدقيق للنصوص المعقّدة، والتعبير المتقن، وإعادة صياغة الأفكار بأسلوبك.", "Учитесь точно понимать сложные тексты, выражать мысль отточенно и пересказывать идеи своими словами."))}${preview}<div class="b1-links level-tools">${button(t("دفتر القواعد", "Тетрадь правил"), levelBookAction("C2"), "outline")}${c2Button(t("مفردات المستوى", "Словарь уровня"),"vocab","outline")}${c2Button(t("التقدّم", "Прогресс"),"progress","outline")}</div>${first ? c2Button(t("تابع التعلّم", "Продолжить обучение"),"resume") : ""}<div class="unit-path c2-flat-units">${c2Units().map((u)=>c2Row(`${intl(u.id)} · ${c2DotTrim(u.title)}`,u.lessons.length ? t(`أُنجِز <bdi>${intl(c2Count(u))}</bdi> من <bdi>${intl(u.lessons.length)}</bdi>`, `Завершено ${intl(c2Count(u))} из ${intl(u.lessons.length)}`) : t("قيد الإعداد", "В разработке"),`unit-${u.id}`,!!u.lessons.length&&c2Count(u)===u.lessons.length,!u.lessons.length)).join("")}${c2Row(`${intl(c2FinalId())} · ${c2FinalName()}`,c2Content.complete?t("مراجعة ثم أسئلة في مواقف جديدة", "Повторение и задания в новых ситуациях"):t("المراجعة متاحة؛ الاختبار قيد الإعداد", "Повторение доступно, экзамен в разработке"),"final",!!c2State().best?.passed)}</div>`);
}
function c2UnitView() {
  const u=c2Unit();
  const last=(c2State().tests??{})[u.id];
  return c2Wrap(`${a2Top(`${c2Label()} · ${intl(u.id)}`,u.title)}${bar(c2Count(u),u.lessons.length)}${u.rule?ruleNotice(t("هذه الوحدة فيها قاعدة", "В этом модуле есть правило"),u.rule.title,`c2-rule-${u.id}`):""}<div class="unit-path">${c2Lessons(u).map((l,i)=>c2Row(`${intl(i+1)} · ${c2DotTrim(l.title)}`,l.goal,`lesson-${i}`,!!c2State().lessons[l.id]?.complete)).join("")}</div><section class="panel stack"><b>${t("اختبار الوحدة","Проверка модуля")}</b><p class="note muted">${t(`${intl(c2TestItems(u).length)} سؤالًا، والنجاح من نصفها: ${intl(window.LISAN_MARKS.markHalf(c2TestItems(u).length))} من ${intl(c2TestItems(u).length)}، ثم مهمة تطبيقية قصيرة. لا حدّ زمنيّ.`, `${intl(c2TestItems(u).length)} заданий, для зачёта половина: ${intl(window.LISAN_MARKS.markHalf(c2TestItems(u).length))} из ${intl(c2TestItems(u).length)}, затем короткое практическое задание. Без таймера.`)}</p>${last?`<p class="note">${last.passed?t("أفضل نتيجة:","Лучший результат:"):t("آخر نتيجة:","Последний результат:")} ${t(`${intl(last.total)} من ${intl(last.max)}`,`${intl(last.total)} из ${intl(last.max)}`)}</p>`:""}${c2Button(unitTestOpen(c2Count(u)===u.lessons.length)?t("ابدأ اختبار الوحدة","Начать проверку модуля"):t("يتاح بعد دروس الوحدة","Откроется после уроков модуля"),"test","primary",!unitTestOpen(c2Count(u)===u.lessons.length))}${listNextUnitCard({level:"C2",units:c2Units(),id:u.id,end:{tag:t("أنهيت المسار كله","ВЕСЬ КУРС ПРОЙДЕН"),title:t("وصلت إلى نهاية C2","Вы дошли до конца C2"),desc:t("راجع ما تعلّمته ثم افتح الاختبار الختامي لتحصل على نتيجتك.","Повторите изученное и откройте итоговый экзамен, чтобы получить результат."),action:"c2-final",cta:t("افتح المراجعة والاختبار","Открыть повторение и экзамен")}})}</section>`);
}
const c2RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c2RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c2RuleChoices(q, seed) {
  const opts = c2RuleOptions(q, seed), correct = c2RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c2-rulepick-${i}" aria-pressed="${c2RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c2RulePick === null ? "" : `<div class="panel a1-feedback ${c2RulePick === correct ? "good" : "retry"}" role="status"><span class="official-node">${officialIcon(c2RulePick === correct ? "check" : "review")}</span><div><b>${c2RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</b>${c2RulePick === correct ? "" : `<p class="note">${t("الإجابة الصحيحة:", "Правильный ответ:")} ${e(opts[correct])}</p>`}</div></div>`}`;
}
function c2RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<details class="panel stack b1-rule-card c2-rule-card"><summary>${e(r.title || t("لنفهم القاعدة", "Разберёмся с правилом"))}</summary><p class="note muted">${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</p><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p>${c2Text(r.example,"b1-passage")}<p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${dirPrompt(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</details>`;
}
function c2RuleView() {
  const u = c2Units()[c2RuleUnit - 1], r = u.rule;
  if (!r) return c2Map();
  return c2Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2>${c2Text(r.example,"b1-passage")}<p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${dirPrompt(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`);
}
function c2GlossaryRows(l) {
  return l.v.map(([term,gloss],i)=>`<li>${c2Text(term,"study-word")}<span class="note muted">${e(gloss)}</span>${c2AudioView(l.vAudio[i],t(`استمع إلى نطق: ${term}`, `Прослушать: ${term}`),true)}</li>`).join("");
}
function c2Vocab() {
  const sections=c2Units().filter((u)=>u.lessons.some((l)=>l.v.length)).map((u)=>`<details class="panel stack"><summary>${e(`${intl(u.id)} · ${u.title}`)}</summary><ul class="b1-vocab">${c2Lessons(u).map(c2GlossaryRows).join("")}</ul></details>`);
  return c2Wrap(`${a2Top(c2Label(),t("مفردات المستوى", "Словарь уровня"),t("هنا الكلمات والعبارات الجديدة في C2.", "Здесь только новые слова и выражения C2."))}${sections.join("")}`);
}
function c2Book() {
  return c2Wrap(`${a2Top(c2Label(),t("دفتر القواعد", "Тетрадь правил"))}${c2Units().filter((u)=>u.lessons.length).map((u)=>`<article class="panel stack"><h2>${e(u.title)}</h2>${u.rule?c2Row(t("لنفهم القاعدة", "Разберёмся с правилом"),u.rule.title,`c2-rule-${u.id}`,!!c2State().rules?.[u.id]):""}${c2Lessons(u).map((l,i)=>c2Row(l.title,l.goal,`book-${u.id}-${i}`)).join("")}</article>`).join("")}`);
}
function c2Progress() {
  const n=c2Units().reduce((a,u)=>a+c2Count(u),0);
  const max=c2Units().reduce((a,u)=>a+u.lessons.length,0);
  return c2Wrap(`${a2Top(c2Label(),t("تقدّمك", "Ваш прогресс"),c2DeviceNote())}<article class="panel stack"><h2>${t("الدروس التي أنهيتها", "Завершённые уроки")}</h2>${bar(n,max)}<p>${c2Score(n,max)}</p><p>${c2State().review?t("أنهيت المراجعة.", "Повторение завершено."):t("المراجعة لم تكتمل بعد.", "Повторение ещё не завершено.")}</p></article>${c2State().best?c2Button(t("نتيجة الاختبار", "Результат экзамена"),"last-score","outline"):""}`);
}
function c2LessonView() {
  const l=c2Lesson();
  const u=c2Unit();
  const firstLesson=u.lessons[0]?.id===l.id;
  if(firstLesson&&u.rule&&!c2State().rules?.[u.id]){c2State().rules={...(c2State().rules||{}),[u.id]:1};a1save();}
  return c2Wrap(`${firstLesson?c2RuleCard(u):""}${a1head(t("انظر واستمع", "Смотрите и слушайте"),l.title,l.goal)}<article class="panel a1-card stack"><h2>${l.unit === 12 ? t("خطة النموذج", "Структура варианта") : t("شرح قصير", "Короткое объяснение")}</h2>${c2Text(l.explanation,"u2-phrase")}${c2AudioView(`${l.id}-e`,t("استمع إلى الشرح", "Послушайте объяснение"),true)}<details><summary>${t("توضيح اختياري", "Дополнительное пояснение")}</summary><p>${e(l.hint)}</p></details></article>${l.model?`<article class="panel a1-card stack"><h2>${t("نموذج تطبيقي", "Образец")}</h2><p class="u2-phrase" dir="${uiDir()}">${c1BiModel(l.model)}</p></article>`:""}<details class="panel lesson-vocab" open><summary>${t("مفردات الدرس", "Слова урока")}</summary><ul class="b1-vocab">${c2GlossaryRows(l)}</ul></details>${c2Button(t("انتقل إلى الاستماع", "К аудированию"),"dialogue")}`);
}
/* Sequencing task. The lesson's reading is printed in a fixed shuffled order -
   the seed is the lesson id, so the same text always arrives in the same order
   and the task is the ordering, not the shuffle. The signals that give the
   answer away appear only after the learner has checked. */
let c2OrderState = null;
function c2OrderSeed(id) {
  let h = 0;
  for (const ch of String(id || "")) h = (h * 31 + ch.charCodeAt(0)) % 997;
  return h;
}
function c2OrderStart(l) {
  const o = l.ordering || {},
    labels = (o.parts || []).slice(),
    seed = c2OrderSeed(l.id);
  const out = labels.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = (seed + i * 7) % (i + 1);
    const t = out[i];
    out[i] = out[j];
    out[j] = t;
  }
  if (out.join() === (o.correct_order || []).join()) out.reverse();
  return out;
}
function c2OrderView(l) {
  const o = l.ordering,
    texts = o.texts || {},
    st = c2OrderState && c2OrderState.id === l.id
      ? c2OrderState
      : (c2OrderState = { id: l.id, order: c2OrderStart(l), checked: false });
  const right = (o.correct_order || []).join(),
    rows = st.order
      .map((lab, i) => {
        const ok = st.checked ? (o.correct_order || [])[i] === lab : null;
        return `<li class="c2-order-row${ok === null ? "" : ok ? " right" : " wrong"}"><div class="c2-order-head"><span class="c2-order-label">${e(lab)}</span><span class="c2-order-move">${
          i > 0 && !st.checked
            ? c2Button("▲", `order-up-${i}`, "outline")
            : ""
        }${
          i < st.order.length - 1 && !st.checked
            ? c2Button("▼", `order-down-${i}`, "outline")
            : ""
        }</span></div>${c2Text(texts[lab] || "", "u2-phrase")}</li>`;
      })
      .join("");
  const done = st.checked && st.order.join() === right;
  return `<article class="panel stack"><h2>${t("رتّب أجزاء النصّ", "Расставьте части текста")}</h2><p class="note">${t("اقرأ الأجزاء كما هي، ثم رتّبها بحيث يصير النصّ متماسكًا. لا تظهر الإشارات إلا بعد التحقّق.", "Прочитайте части в том виде, в каком они даны, и расставьте их так, чтобы текст стал связным. Подсказки-сигналы появятся только после проверки.")}</p><ol class="c2-order-list">${rows}</ol>${
    st.checked
      ? `<div class="panel a1-feedback ${done ? "good" : "retry"}" role="status"><span class="official-node">${officialIcon(done ? "check" : "review")}</span><div><b>${done ? t("الترتيب صحيح.", "Порядок верный.") : t("ليس بعد. راجع الإشارات أدناه ثم أعد المحاولة.", "Пока нет. Посмотрите сигналы ниже и попробуйте снова.")}</b><ul class="c2-order-signals">${(o.signals || []).map((x) => `<li>${e(x)}</li>`).join("")}</ul></div></div>${
          done ? "" : c2Button(t("أعد المحاولة", "Ещё раз"), "order-reset", "outline")
        }`
      : c2Button(t("تحقّق من الترتيب", "Проверить порядок"), "order-check", "primary")
  }</article>`;
}
function c2Dialogue() {
  const l=c2Lesson();
  return c2Wrap(`${a1head(t("استمع واقرأ", "Слушайте и читайте"),l.title,t("استمع قبل إظهار النص، ثم اقرأ النصّ الآخر قبل التمارين.", "Сначала послушайте запись. Затем прочитайте отдельный текст и переходите к заданиям."))}<article class="panel stack"><h2>${c2Badge("listen")}</h2>${c2AudioView(`${l.id}-l`,c2Badge("listen"))}${c2ListeningText?c2Text(l.listening,"a2-spoken"):""}${c2Button(c2ListeningText?t("أخفِ النص", "Скрыть текст"):t("أظهر النص", "Показать текст"),"transcript","outline")}</article>${l.ordering && l.ordering.parts ? c2OrderView(l) : `<article class="panel stack"><h2>${c2Badge("read")}</h2>${c2Text(l.reading,"u2-phrase")}</article>`}${c2Button(t("ابدأ التمارين", "Начать упражнения"),"practice")}`);
}
function c2Shuffled(q,index) {
  const orders = [[0,1,2],[1,2,0],[2,0,1],[0,2,1],[1,0,2],[2,1,0]];
  const offset = [...q.prompt].reduce((sum,c)=>(sum+c.codePointAt(0))%6,0);
  return orders[(offset+index)%6];
}
/* The unit test takes twenty of the unit's own questions in an order fixed per
   unit, so a retake is not the same paper and no item appears twice. Silent
   like the final exam: no feedback until the end. */
function c2PoolOrder(size, seed) {
  const order = [...Array(size).keys()];
  let s = ((seed * 2654435761) % 2147483647) || 7;
  for (let i = size - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    const swap = order[i]; order[i] = order[j]; order[j] = swap;
  }
  return order;
}
function c2TestItems(u) {
  /* A module with four short lessons could not fill the paper from its own
     questions alone, so the authored tasks join the pool: twenty items when the
     module has them, and never the same item twice. */
  const pool = u.lessons.flatMap((l) => [
    ...l.q.map((q) => ({ ...q, reading: l.reading, clip: `${l.id}-l` })),
    ...(l.tasks || []).map((x, i) => ({
      kind: "choice",
      prompt: x.prompt,
      options: x.options,
      answerIndex: x.correct,
      why: x.why,
      beat: x.beat,
      reading: l.reading,
      clip: `${l.id}-l`,
      whyKey: `${l.id}|t${i}`,
    })),
  ]).filter((q) => q.prompt && Array.isArray(q.options) && q.options.length > 1);
  return c2PoolOrder(pool.length, u.id).slice(0, Math.min(20, pool.length)).map((i) => pool[i]);
}
function c2RunQuestions(mode) {
  if (mode === "test") return c2TestItems(c2Unit());
  /* The lesson's own beats come first: the guided item is the one where the
     rule is the point, and the fresh ones hand the same move to the learner. */
  if(mode==="lesson") {
    const l=c2Lesson();
    const pilot=(l.tasks||[]).map((x,i)=>({...x,i})).filter((x)=>x.beat!=="transfer"&&!x.retired).map((x)=>({kind:"choice",prompt:x.prompt,options:x.options,answerIndex:x.correct,why:x.why,beat:x.beat,whyKey:`${l.id}|t${x.i}`,reading:l.reading}));
    const out=[...pilot, ...l.q.map((q,i)=>({...q,reading:l.reading,clip:`${c2LessonId}-l`,whyKey:`${l.id}|q${i}`}))].filter((q)=>!q.retired);
    /* The authored transfer item takes the last slot: the same rule, a new
       situation, and the lesson keeps its count. */
    const tr=(l.tasks||[]).find((x)=>x.beat==="transfer");
    /* The transfer item replaces the last question, so it needs that question's
       own why key as well: without it the authored card never resolves and the
       item would render with no explanation at all. */
    if(tr&&out.length){
      const ti=(l.tasks||[]).findIndex((x)=>x===tr);
      out[out.length-1]={kind:"choice",prompt:tr.prompt,options:tr.options,answerIndex:tr.correct,why:tr.why,beat:"transfer",reading:l.reading,whyKey:`${l.id}|t${ti}`};
    }
    /* The lesson's own sentence, written by the learner: it counts like any
       other question, so the lesson's writing is marked, not just collected. */
    if(l.writeSentence&&l.writeSentence.prompt) out.push({kind:"write",prompt:l.writeSentence.prompt,answers:l.writeSentence.answers||[l.writeSentence.answer]});
    /* The same question sits in both the lesson's own tasks and its question
       list in six lessons, so the learner used to answer it twice in one run.
       The first occurrence stays, the repeat goes - the paper is shorter by
       exactly the duplicates, not by a fixed number. */
    const seen = new Set();
    return out.filter((q) => {
      const key = String(q.prompt || "").trim();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  /* Review: one item per unit, taken from that unit's rule, so the review asks
     for the rule itself instead of repeating a lesson question. */
  if(mode==="review") return c2Units().map((u,i)=>{if(u.rule?.review)return {...u.rule.review,kind:"use"};const l=u.lessons[u.lessons.length-1];return {...l.q[(i*2)%l.q.length],reading:l.reading,clip:`${l.id}-l`};});
  return c2Track().exam?.items ?? [];
}
function c2Fresh(mode, restore=false) {
  const questions=c2RunQuestions(mode);
  const draft=restore ? (mode==="exam"?c2Draft():c2LessonState().quiz) : null;
  const usable=draft?.size===questions.length&&Array.isArray(draft.records);
  c2Run={mode,questions,i:usable?Math.min(Math.max(0,Number(draft.i)||0),questions.length-1):0,
    records:usable?draft.records.slice(0,questions.length):[], heard:new Set(usable&&Array.isArray(draft.heard)?draft.heard:[]), result:null};
}
function c2RunSave() {
  const r=c2Run;
  if(!r||r.mode==="review"||r.mode==="test")return;
  const val={size:r.questions.length,i:r.i,records:r.records,heard:[...r.heard]};
  if(r.mode==="exam") c2State().examDraft=val;
  else c2LessonState().quiz=val;
  a1save();
}

/* The lesson's own sentence, translated and written by the learner. It is the
   last question of the lesson and it counts like the others: three tries, the
   first correct answer scores, and a spent third try scores zero. */
function c2WriteView(){
  const r=c2Run,q=r.questions[r.i],old=r.records[r.i]??{};
  const tries=old.tries||0,left=Math.max(0,3-tries),done=!!old.checked,ok=!!old.ok;
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="test"?t("اختبار الوحدة", "Проверка модуля"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Попрактикуйте то, что выучили");
  const feedback=done
    ?ok
      ?`<div class="panel a1-feedback good" role="status"><span class="official-node">${officialIcon("check")}</span><div><b>${t("إجابة صحيحة.", "Верно.")}</b></div></div>`
      :`<div class="panel a1-feedback retry" role="status"><span class="official-node">${officialIcon("review")}</span><div><b>${t("انتهت المحاولات، فتُحسب خاطئة.", "Попытки закончились, задание считается неверным.")}</b><p class="note">${t("الصواب:", "Верно:")} <bdi dir="${studyDir()}" lang="${target}">${e(q.answers[0])}</bdi></p></div></div>`
    :tries>0
      ?`<div class="panel a1-feedback retry" role="status"><span class="official-node">${officialIcon("review")}</span><div><b>${t("ليست بعد. راجع الكتابة وحاول مرة أخرى.", "Пока нет. Проверьте, что написали, и попробуйте ещё раз.")}</b></div></div>`
      :"";
  return c2Wrap(`${a1head(title,t("الكتابة", "Письмо"))}${bar(r.i+1,r.questions.length)}<p class="note muted">${c2Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task"><h2>${bidiPrompt(q.prompt)}</h2><div class="panel stack a1-write-task"><label class="note muted" for="c2-write-input">${t("جملة كاملة", "Целое предложение")}</label><input id="c2-write-input" class="a1-write-input" type="text" dir="${studyDir()}" lang="${target}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${e(old.text||"")}"${done?" disabled":""}></div>${done?"":`<p class="note muted">${t(`بقيت ${intl(left)} محاولة من ٣. بعدها تُحسب خاطئة.`, `Осталось попыток: ${intl(left)} из 3. После них задание считается неверным.`)}</p>`}${feedback}</article>${done?c2Button(t("تابع", "Далее"),"task-next"):c2Button(t("تحقّق", "Проверить"),"write-check","primary")}`);
}
function c2PracticeView() {
  const r=c2Run;
  if(r.questions[r.i]?.kind==="write")return c2WriteView();
  const q=r.questions[r.i],old=r.records[r.i] ?? {};
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="test"?t("اختبار الوحدة", "Проверка модуля"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Попрактикуйте то, что выучили");
  const verified=old.checked;
  /* A listening item with no recording yet must not stop the lesson: it blocks
     only while a clip exists and has not been heard. */
  /* Once the item is checked or skipped the note is moot: it used to stay
     printed under a question that was already answered. */
  const blocked=q.kind==="listen"&&c2HasSound(q.clip)&&!r.heard.has(c2HeardKey(q,r.i))&&!old.checked;
  const choices=c2Shuffled(q,r.i).map((o)=>`<button type="button" class="outline b1-choice${verified&&r.mode!=="exam"&&r.mode!=="test"?(o===(q.answerIndex??0)?" right":old.pick===o?" wrong":""):old.pick===o?" picked":""}" data-action="c2-pick-${o}" aria-pressed="${old.pick===o}"${verified?" disabled":""}>${b1Phrase(q.options[o])}</button>`).join("");
  const feedback=verified&&r.mode!=="exam"&&r.mode!=="test"?`<p class="note" role="status">${old.pick===(q.answerIndex??0)?t("إجابة صحيحة", "Верно"):t("الإجابة الصحيحة:", "Правильный ответ:")+" "+e(q.options[q.answerIndex??0])}</p>`:"";
  return c2Wrap(`${a1head(title,c2Badge(q.kind))}${q.beat==="transfer" ? `<p class="transfer-tag">${t("انقل القاعدة إلى مثال جديد", "Примените правило на новом примере")}</p>` : ""}${bar(r.i+1,r.questions.length)}<p class="note muted">${c2Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task">${(q.hint&&r.mode!=="exam"&&r.mode!=="test")?`<div class="panel a1-guide c2-clue" data-hint hidden><small class="a1-tag">${q.beat==="guided"?t("الخطوة الأولى", "Первый шаг"):t("تلميح", "Подсказка")}</small><p dir="auto">${e(typeof q.hint==="string"?q.hint:(q.hint[target]||q.hint.ar||q.hint.ru||""))}</p></div>`:""}<h2>${bidiPrompt(q.prompt)}</h2>${q.kind==="read"?c2Text(q.reading,"u2-phrase"):q.kind==="listen"?(c2HasSound(q.clip)?c2AudioView(q.clip,c2Badge("listen")):c2Text(q.listening||q.reading||"","a2-spoken")):""}<div class="stack b1-choices">${choices}</div>${feedback}${verified?c2WhyCardOf(q):""}<p class="note" id="c2-task-status" role="status">${blocked?t("استمع حتى نهاية التسجيل أولًا.", "Сначала прослушайте запись до конца."):""}</p></article>${verified?c2Button(t("تابع", "Далее"),"task-next"):c2Button((r.mode==="exam"||r.mode==="test")?t("تابع", "Далее"):t("تحقّق", "Проверить"),"task-check","primary",blocked||!Number.isInteger(old.pick))}${(r.mode==="exam"||r.mode==="test")?c2Button(t("رجوع", "Назад"),"task-prev","outline",r.i===0?"disabled":""):""}${blocked&&!verified?c2Button(r.mode==="test"||r.mode==="exam"?t("تخطَّ (تُحسب خاطئة)", "Пропустить (считается ошибкой)"):t("لا يعمل الصوت؟ تخطَّ", "Звук не работает? Пропустить"),"task-skip","outline"):""}`);
}
function c2Production(mode) {
  const l = mode==="lesson" ? c2Lesson() : c2Track().exam;
  const exam=mode==="exam";
  const prior=mode==="exam-readback";
  const p=exam ? c2ExamPending() : prior ? c2State().lastProduction : c2LessonState();
  const question=p.turn ? l.s[p.turn] : "";
  /* The forward button stays disabled until the written answer exists and the
     learner confirms the spoken part. It says which of the two is missing, so a
     grey button is never a dead end. */
  const missing=prior?"":!p.text.trim()?t("اكتب جوابك أولًا.", "Сначала напишите ответ."):!p.oral?t("تذكير: أجب شفهيًّا ثم علّم المربّع أدناه. الزرّ يعمل بمجرّد وجود الكتابة.", "Напоминание: ответьте вслух и отметьте пункт ниже. Кнопка работает, как только есть текст."):"";
  return c2Wrap(`${a1head(t("طبّق بكلامك", "Примените своими словами"),t("الكتابة والمحادثة", "Письмо и устная речь"),t("الإجابات المفتوحة للتدريب والمراجعة. لا تدخل في العلامة التلقائيّة.", "Открытые ответы предназначены для практики и самопроверки. Они не входят в автоматический балл."))}<article class="panel stack"><h2>${t("مهمّة كتابة", "Письменное задание")}</h2><label for="c2-writing">${e((l.w&&l.w[0])||"")}</label><textarea id="c2-writing" dir="${studyDir()}" lang="${target}" maxlength="2200"${prior?" readonly":""}>${e(p.text)}</textarea><p id="c2-storage-note" class="note" role="status">${c2DeviceNote()}</p><details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary>${Array.isArray(l.w_rubric)&&l.w_rubric.length?`<ul class="c2-rubric">${l.w_rubric.map((r)=>`<li><span>${e(r.criterion)}</span><b>${intl(r.points)}</b></li>`).join("")}</ul>`:`<p>${e(((l.w&&l.w[1])||"").replace(/\s*\|\s*/g," · "))}</p>`}</details>${l.w_model?`<details><summary>${t("أظهر النموذج بعد الكتابة", "Показать образец после письма")}</summary><p class="u2-phrase" dir="${uiDir()}">${c1BiModel(l.w_model)}</p></details>`:""}</article><article class="panel stack"><h2>${t("مهمّة محادثة", "Устное задание")}</h2><p>${e((l.s&&l.s[0])||"")}</p>${Array.isArray(l.s_drills&&l.s_drills.objections)&&l.s_drills.objections.length?`<div class="panel stack c2-drills"><b>${t("اعترض في عشر ثوانٍ", "Возразите за десять секунд")}</b><ul>${l.s_drills.objections.map((o)=>`<li><p dir="auto">${e(o.cue)}</p><p class="note">${intl(o.seconds)} ${t("ثانية", "сек")} · ${e(o.require||"")}</p></li>`).join("")}</ul></div>`:""}${question?`<p class="note">${t("سؤال متابعة", "Дополнительный вопрос")}</p><p dir="auto">${e(question)}</p>`:prior?"":c2Button(t("أظهر سؤال المتابعة بعد جوابك", "Открыть дополнительный вопрос после ответа"),"follow-up","outline")}<details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(((l.c)||"").replace(/\s*\|\s*/g," · "))}</p></details><div class="a1-nav">${c2Button(t("سجّل", "Записать"),"record","outline")}${c2Button(t("أوقف", "Остановить"),"stop","outline",!c2Mic||c2Mic.state!=="recording")}</div><p id="c2-mic-note" class="note" role="status">${t("اختياري: التسجيل يبقى في هذه الصفحة ولا يُرسل أو يُحفظ بعد مغادرتها.", "Необязательно: запись остаётся на этой странице, не отправляется и не сохраняется после выхода.")}</p>${c2MicURL?`<span class="mic-play"><button type="button" class="outline b1-audio" data-mic-play="1" aria-pressed="false">${officialIcon("speaker")}${t("اسمع تسجيلك", "Слушать свою запись")}</button><audio hidden preload="none" src="${e(c2MicURL)}"></audio></span>`:""}<label><input type="checkbox" id="c2-oral-check"${p.oral?" checked":""}> ${t("أجبت شفهيًّا وراجعت المعايير", "Я ответил(а) вслух и сверился(-лась) с критериями")}</label>${missing?`<p class="note muted" role="status">${missing}</p>`:""}</article>${c2Button(prior?t("ارجع إلى النتيجة", "К результатам"):exam?t("راجع الإجابات", "К проверке ответов"):t("أنه الدرس", "Завершить урок"),prior?"score":exam?"exam-open-done":"finish","primary",!prior&&(!p.text.trim()||!p.oral))}`);
}
function c2LessonResult() {
  const l=c2Lesson(), p=c2LessonState(l);
  const next=c2Unit().lessons.findIndex((x)=>x.id===l.id)+1;
  return c2Wrap(`${a2Top(c2Label(),t("أكملت الدرس", "Урок завершён"),l.title)}${cgCelebrateLayer("C2", p.score??0, (p.max??10), l.title, `lesson-${next-1}`)}<article class="panel stack"><h2>${c2ObjectiveLabel()}</h2><p>${c2Score(p.score??0,p.max??10)}</p><p>${t("الجملة المترجمة تُحتسب في العلامة. المهمّة الكتابية المفتوحة والمحادثة للتدريب، بلا علامة آلية.", "Переведённое предложение входит в балл. Открытое письменное задание и устная часть — для практики, без автоматической оценки.")}</p></article>${(p.score??0) * 2 < (p.max??10) ? c2Button(t("إعادة الدرس", "Пройти урок заново"), `lesson-${next-1}`) : c2Button(next<c2Unit().lessons.length?t("الدرس التالي", "Следующий урок"):t("العودة إلى الوحدة", "К модулю"),next<c2Unit().lessons.length?`lesson-${next}`:`unit-${c2UnitId}`)}`);
}
function c2Final() {
  const ready=c2Units().every((u)=>u.lessons.length>0);
  return c2Wrap(`${a2Top(c2Label(),c2FinalName())}<article class="panel stack"><h2>${t("راجع ما تعلّمته", "Повторите изученное")}</h2><p>${t("تتدرّب على سؤال من كل وحدة قبل الاختبار.", "Перед экзаменом выполните по заданию из каждого модуля.")}</p>${c2Button(t("ابدأ المراجعة", "Начать повторение"),"review","primary",!ready,t("المراجعة غير متاحة بعد.", "Повторение пока недоступно."))}</article><article class="panel stack"><h2>${t("الاختبار الختامي", "Итоговый экзамен")}</h2><p>${t("مواد جديدة، مع نتيجة منفصلة للقراءة والاستماع واللغة.", "Новые материалы и отдельные баллы за чтение, аудирование и языковые средства.")}</p>${c2Button(t("افتح الاختبار", "Открыть экзамен"),"exam","primary",!(c2State().review||examUnlocked())||!c2Track().exam,!c2Track().exam?t("لا يوجد اختبار جاهز لهذا المستوى بعد.", "Экзамен для этого уровня ещё не готов."):t("أكمل المراجعة أولًا ليُفتح الاختبار.", "Сначала пройдите повторение, чтобы открыть экзамен."))}${c2State().best?c2Button(t("نتيجتي السابقة", "Мой предыдущий результат"),"last-score","outline"):""}</article>`);
}
function c2Exam() {
  const missing=!c2Track().exam || c2Track().exam.items.some((q)=>q.kind==="listen"&&q.clip&&!c2HasSound(q.clip));
  const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_EXAM), full=window.LISAN_MARKS.MARK_EXAM;
  return c2Wrap(`${a2Top(c2Label(),t("الاختبار الختامي", "Итоговый экзамен"),t("أجب عن الأسئلة كلّها قبل الإرسال.", "Ответьте на все задания перед отправкой."))}<article class="panel stack"><h2>${t("النماذج الكاملة بصيغة الامتحان", "Полные варианты в формате экзамена")}</h2><p>${t("نماذج على صيغها الحقيقية، بالوقت والحدّ لكل قسم.", "Варианты в их настоящих форматах, со временем и порогом для каждой части.")}</p><a class="c2x-open" href="c2-exams.html?ui=${target === "ru" ? "ar" : "ru"}">${t("افتح النماذج", "Открыть варианты")}</a></article>${examSectionList(c2Track().exam, c2Bucket, c2WriteBank().length ? 10 : 0, c2SpeakingOn() ? 10 : 0, c2FullMax((c2Track().exam?.items || []).length))}<article class="panel stack">${missing?`<p class="note">${t("الاختبار غير متاح قبل اكتمال تسجيلاته.", "Экзамен недоступен до добавления записей.")}</p>`:""}${c2Button(c2Draft()?t("تابع الاختبار", "Продолжить экзамен"):t("ابدأ الاختبار", "Начать экзамен"),"exam-start","primary",missing)}${c2Draft()?(c2Restart?c2Button(t("ابدأ من جديد واحذف المسوّدة", "Начать заново и удалить черновик"),"exam-clear","outline")+c2Button(t("إلغاء", "Отмена"),"exam-cancel","outline"):c2Button(t("ابدأ محاولة جديدة", "Начать новую попытку"),"exam-restart","outline")):""}</article>`);
}
function c2Confirm() {
  const r=c2Run;
  const missing=(()=>{
    if(!r)return "";
    const open=r.questions.map((q,i)=>i).filter((i)=>!r.records[i]?.checked);
    const parts=[];
    if(open.length)parts.push(t(`بقي ${intl(open.length)} من ${intl(r.questions.length)} بلا إجابة. ابدأ بالسؤال ${intl(open[0]+1)}.`,`Без ответа: ${intl(open.length)} из ${intl(r.questions.length)}. Начните с задания ${intl(open[0]+1)}.`));
    if(!c2ExamPending().text.trim())parts.push(t("لم تكتب الإجابة المفتوحة بعد.","Открытый ответ ещё не написан."));
    if(!c2ExamPending().oral)parts.push(t("لم تُكمل المحادثة بعد.","Устная часть ещё не завершена."));
    return parts.join(" ");
  })();
  const whyNote=c2SubmitNote||missing;
  return c2Wrap(`${a2Top(c2Label(),t("أرسل الإجابات", "Отправка ответов"),t("راجع إجاباتك أو عدّلها قبل الإرسال.", "Проверьте или измените ответы перед отправкой."))}${whyNote?`<p class="note" role="status">${e(whyNote)}</p>`:""}<div class="b1-links">${r.questions.map((q,i)=>c2Button(String(intl(i+1)),`edit-${i}`,"outline")).join("")}</div>${c2Button(t("راجع الكتابة والمحادثة", "К письму и устной части"),"exam-open-edit","outline")}${c2Button(t("سلّم وكمّل للكتابة", "Сдать и продолжить к письму"),"submit","primary",r.questions.some((_,i)=>!r.records[i]?.checked)||!c2ExamPending().text.trim()||!c2ExamPending().oral)}`);
}
/* The reasons behind this run's items, as plain text for the review list. */
function c2ReviewBlock(){
  /* A graded writing section joins the post-submit walk: each miss shows what
     the learner wrote and the accepted answer. */
  const w=c2Run?.mode==="exam"?writeReviewItems(c2WriteBank(), c2WriteRun?.values):{items:[],recs:[]};
  return runReviewBlock([...(c2Run?.questions||[]),...w.items], [...(c2Run?.records||[]),...w.recs], (q)=>((q&&q.whyKey&&C2_WHY[q.whyKey])||c2WhyTextOf(q&&q.why)));
}
function c2ScoreView() {
  if(c2Run?.mode==="test"){
    const x=c2Run.result, u=c2Unit();
    return c2Wrap(`${a2Top(c2Label(),t("نتيجة اختبار الوحدة","Результат проверки модуля"),u.title)}${cgExamLayer("C2", x.passed, x.total, x.max, u.title, false, { gems: 30, points: 30, key: `C2:unit:${u.id}` })}<article class="panel stack"><h2>${x.passed?t("اجتزت اختبار الوحدة","Проверка модуля пройдена"):t("لم تجتز هذه المرّة","В этот раз не сдано")}</h2><p>${t(`أجبت إجابة صحيحة عن ${intl(x.total)} من ${intl(x.max)}.`,`Верных ответов: ${intl(x.total)} из ${intl(x.max)}.`)}</p><p class="note muted">${t(`النجاح من نصف العلامة: ${intl(window.LISAN_MARKS.markHalf(x.max))} من ${intl(x.max)}.`,`Для зачёта нужна половина: ${intl(window.LISAN_MARKS.markHalf(x.max))} из ${intl(x.max)}.`)}</p></article>${c2ReviewBlock()}<div class="b1-links">${c2Button(t("أعد المحاولة","Попробовать снова"),"test-retry")}${c2Button(t("العودة إلى الوحدة","К модулю"),"test-back","outline")}</div>${listNextUnitCard({level:"C2",units:c2Units(),id:u.id,end:{tag:t("أنهيت المسار كله","ВЕСЬ КУРС ПРОЙДЕН"),title:t("وصلت إلى نهاية C2","Вы дошли до конца C2"),desc:t("راجع ما تعلّمته ثم افتح الاختبار الختامي لتحصل على نتيجتك.","Повторите изученное и откройте итоговый экзамен, чтобы получить результат."),action:"c2-final",cta:t("افتح المراجعة والاختبار","Открыть повторение и экзамен")}})}`,"b1-test");
  }
  const result=c2Run?.result??c2State().best;
  const review=c2Run?.mode==="review";
  const exam=result?.mode==="exam";
  const maxima=c2Run?.questions?.reduce((m,q)=>{const k=c2Bucket(q.kind);m[k]=(m[k]??0)+1;return m;},{})??{read:0,listen:0,use:result.max};
  const halfNote=review?"":`<p class="note muted">${t(`النجاح من نصف العلامة: ${intl(window.LISAN_MARKS.markHalf(result.max))} من ${intl(result.max)}.`, `Для зачёта нужна половина: ${intl(window.LISAN_MARKS.markHalf(result.max))} из ${intl(result.max)}.`)}</p>`;
  const verdict=review?"":`<p>${exam?(result.speakingUnscored?speakUnscoredNote():(result.passed?t("اجتزت الاختبار.", "Экзамен сдан."):t("لم تجتز الاختبار هذه المرة.", "В этот раз экзамен не сдан."))):(result.passed?t("استوفيت شروط الجزء الموضوعي.", "Условия автоматической части выполнены."):t("لم تستوفِ شروط الجزء الموضوعي بعد.", "Условия автоматической части пока не выполнены."))}</p><ul>${Object.entries(result.scores).filter(([k])=>maxima[k]).map(([k,v])=>`<li>${c2Badge(k)}: ${c2Score(v,maxima[k])}</li>`).join("")}${exam?`<li>${e(t("الكتابة", "Письмо"))}: ${c2Score(result.writing||0,10)}</li><li>${e(t("المحادثة", "Говорение"))}: ${result.speakingUnscored ? t("— لم تُقيَّم", "— не проверено") : c2Score(result.speaking||0,10)}</li>`:""}</ul>${exam&&result.note?`<p class="note exam-teacher">${dirPrompt(result.note)}</p>`:""}${exam&&result.strengths&&result.strengths.length?`<div class="exam-fb"><h4>${e(t("نقاط قوية", "Сильные стороны"))}</h4><ul>${result.strengths.map((v)=>`<li>${dirPrompt(String(v))}</li>`).join("")}</ul></div>`:""}${exam&&result.improvements&&result.improvements.length?`<div class="exam-fb"><h4>${e(t("ما تحسّنه", "Что улучшить"))}</h4><ul>${result.improvements.map((v)=>`<li>${dirPrompt(String(v))}</li>`).join("")}</ul></div>`:""}`;
  return c2Wrap(`${a2Top(c2Label(),review?t("أنهيت المراجعة", "Повторение завершено"):t("نتيجة الاختبار", "Результат экзамена"))}${(result.mode==="exam"||c2Run?.mode==="exam") ? cgExamLayer("C2", result.passed, result.total, result.max, c2Label(), false, true) : ""}<article class="panel stack"><h2>${review?t("نتيجة المراجعة", "Результат повторения"):exam?t("نتيجتك في الاختبار", "Результат экзамена"):c2ObjectiveLabel()}</h2><p>${review?c2Score(result.total,result.max):c2Score(result.total,result.max,result.max)}</p>${halfNote}${verdict}<p class="note c2-device-note">${c2DeviceNote()}</p></article>${review?"":c2ReviewBlock()}${exam&&result.speakingUnscored&&c2Run?c2Button(t("أعد المحادثة", "Повторить устную часть"),"exam-retry-speak"):""}${review?c2Button(t("افتح الاختبار", "Открыть экзамен"),"exam"):(c2State().lastProduction&&String(c2State().lastProduction.text||"").trim())?c2Button(t("راجع آخر إجابة مفتوحة", "Последний открытый ответ"),"exam-readback"):""}${c2Button(t("العودة إلى المراجعة والاختبار", "К повторению и экзамену"),"final","outline")}`);
}
function c2ExamWriteView() {
  const bank = c2WriteBank();
  const run = c2WriteRun || { i: 0, values: [], score: 0, said: "" };
  const q = bank[Math.min(run.i, bank.length - 1)] || { p: "", answers: [] };
  return c2Wrap(
    `${a2Top(c2Label(), t("قسم الكتابة", "Раздел «Письмо»"), t(`السؤال ${intl(40 + run.i + 1)} من ${intl(c2FullMax(40))}`, `Задание ${40 + run.i + 1} из ${c2FullMax(40)}`))}<article class="panel stack"><p class="a2-target-copy">${dirPrompt(q.p)}</p><input id="c2write-input" class="a1-write-input" type="text" dir="${studyDir()}" lang="${target}" autocomplete="off" autocapitalize="none" spellcheck="false">${run.said && run.saidFor === run.i ? `<p class="note" role="status">${e(run.said)}</p>` : ""}${c2Button(t("تحقّق", "Проверить"), "exam-write-check", "primary")}</article>`,
    "exam",
  );
}
function c2ExamSpeakView() {
  const s = c2SpeakRun || { state: "idle" };
  /* A submit that never answers must not leave the record button dead: a
     grading state older than 45 s is treated as finished so the learner can
     record again. */
  const busy =
    s.state === "pending" ||
    s.state === "recording" ||
    (s.state === "grading" && (!s.at || Date.now() - s.at < 45000));
  const ready = s.state === "ready" || s.state === "graded" || s.state === "failed";
  return c2Wrap(
    `${a2Top(c2Label(), t("قسم المحادثة", "Раздел «Устная часть»"), t("المهمة الشفوية", "Устное задание"))}<article class="panel stack"><p class="a2-target-copy">${dirPrompt(C2_SPEAK().prompt)}</p><ul class="exam-moves">${C2_SPEAK()
      .moves.map((m) => `<li dir="${promptDir(m)}"><bdi dir="${promptDir(m)}" style="unicode-bidi:isolate;direction:${promptDir(m)}">${e(m)}</bdi></li>`)
      .join("")}</ul><p class="note">${dirPrompt(C2_SPEAK().follow)}</p>${s.url ? `<audio controls src="${s.url}" class="a1-speak-play"></audio>` : ""}<div class="rehearsal-actions">${
      s.state === "recording"
        ? c2Button(t("أوقف التسجيل", "Остановить запись"), "exam-speak-stop", "outline")
        : c2Button(t("سجّل صوتك", "Записать голос"), "exam-speak-record", "outline", busy)
    }${ready ? c2Button(t("أرسل الإجابة", "Отправить ответ"), "exam-speak-submit", "primary") : ""}${(["idle","failed","error","pending"].includes(s.state))?c2Button(t("أكمل بلا علامة المحادثة", "Завершить без оценки устной части"), "exam-speak-skip", "outline"):""}</div>${
      busy && s.state === "grading" ? `<p class="note" role="status">${t("جارٍ التصحيح…", "Проверяем…")}</p>` : ""
    }${s.state === "failed" ? `<p class="note" role="status">${speakFailNote(s.why)}</p>` : ""}${
      s.state === "pending" ? `<p class="note" role="status">${t("بانتظار إذن الميكروفون…", "Ждём разрешения на микрофон…")}</p>` : s.state === "error" ? `<p class="note" role="status">${s.why === "denied" ? t("لم تسمح باستخدام الميكروفون. اسمح به ثم أعد المحاولة، أو أكمل بلا علامة للمحادثة.", "Вы не разрешили микрофон. Разрешите и попробуйте снова или завершите без оценки устной части.") : s.why === "timeout" ? t("لم يصل ردّ من الميكروفون. أعد المحاولة، أو أكمل بلا علامة للمحادثة.", "Микрофон не ответил. Попробуйте снова или завершите без оценки устной части.") : t("لا يمكن الوصول إلى الميكروفون.", "Нет доступа к микрофону.")}</p>` : ""
    }</article>`,
    "exam",
  );
}
function c2ExamWriteCheck() {
  const bank = c2WriteBank();
  const run = c2WriteRun || { i: 0, values: [], score: 0, said: "" };
  const q = bank[run.i] || bank[bank.length - 1];
  const input = document.querySelector("#c2write-input");
  const value = input ? input.value : "";
  if (!value.trim()) return;
  const ok = writeAnswerOk(q.answers, value);
  run.values[run.i] = value;
  if (ok) run.score += 1;
  /* The note belongs to the item that was just recorded: without the index it
     rode along to the next, empty item and read as if that one were saved. */
  run.said = t("تم التسجيل.", "Записано.");
  run.saidFor = run.i;
  run.i += 1;
  /* The paper keeps its written answers: going back to the questions and
     returning used to start the writing section from zero. */
  c2State().examWrite = { i: run.i, values: run.values.slice(), score: run.score };
  a1save();
  c2WriteRun = run;
  if (run.i >= bank.length) {
    c2SpeakRun = null;
    stage = "c2-exam-speak";
  }
  render({ move: true });
}
function c2ExamSpeakRecord() {
  speakSet = (v) => {
    c2SpeakRun = v;
    render({ move: true });
  };
  a1SpeakRecord(120000);
}
async function c2ExamSpeakSubmit() {
  const s = c2SpeakRun;
  if (!s || !s.url || s.state === "grading") return;
  const audio = speakAudioB64(s);
  if (speakAudioTooSmall(audio)) {
    c2SpeakRun = { ...s, state: "failed", why: "empty" };
    render({ move: true });
    return;
  }
  c2SpeakRun = { ...s, state: "grading", at: Date.now() };
  render({ move: true });
  try {
    const res = await lisanGradeFetch({
        learner_id: a1LearnerId(),
        level: "C2",
        track: target,
        audio,
        mime: s.mime || "audio/webm",
        duration_ms: 120000,
      });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.score !== "number") {
      /* Only a 5xx is the service's own failure. A 4xx carries a reason we can act
      on: an unusable recording means record again, anything else means send
      again. Treating every error body as "server" is what put a dead-end line
      in front of a learner whose recording had simply come out empty. */
      const code = String((data && data.error) || "");
      const why =
        res.status === 429 || code === "quota_exhausted"
          ? "quota"
          : /no_audio|bad_audio|too_short|empty/.test(code)
            ? "empty"
            : res.status >= 500
              ? "server"
              : "retry";
      c2SpeakRun = { ...s, state: "failed", why };
      render({ move: true });
      return;
    }
    c2SpeakRun = {
      ...s,
      state: "graded",
      score: Math.max(0, Math.min(10, Math.round(data.score))),
      note: String(data.teacher_note || ""),
      strengths: Array.isArray(data.strengths) ? data.strengths : [],
      improvements: Array.isArray(data.improvements) ? data.improvements : [],
    };
    c2FinishRun();
  } catch (err) {
    c2SpeakRun = { ...s, state: "failed", why: "network" };
    render({ move: true });
  }
}
function c2FinishRun() {
  /* The fanfare the A1-B1 result screens play. It was never wired on this
     level, so finishing a run here was silent. */
  /* A failed paper must not open with the completion buzz and then the loss
     sound: the buzz belongs to a pass. The verdict is decided below, so the buzz
     waits for it. */
  const r=c2Run;
  if(r.questions.some((_,i)=>!r.records[i]?.checked))return;
  const scores={read:0,listen:0,use:0};
  r.questions.forEach((q,i)=>{if(r.records[i].pick===(q.answerIndex??0))scores[c2Bucket(q.kind)]++;});
  const objective=Object.values(scores).reduce((a,b)=>a+b,0);
  const writing=c2WriteRun?c2WriteRun.score:0;
  /* Omar: an ungraded speaking answer scores zero and the paper is decided on
     its total. It used to block the verdict, which read as neither pass nor
     fail while the screen still showed a score. */
  const speakingGraded=!!(c2SpeakRun&&c2SpeakRun.state==="graded");
  const speaking=speakingGraded?c2SpeakRun.score:0;
  const scored=r.mode==="exam";
  const total=objective+(scored?writing+speaking:0);
  const max=scored?c2FullMax(r.questions.length):r.questions.length;
  r.result={speakingUnscored:scored&&!speakingGraded,scores,total,max,objective,writing,speaking,mode:r.mode,passed:scored?(window.LISAN_MARKS.markPassed(total,max)):r.mode==="test"&&window.LISAN_MARKS.markPassed(total,max),
    note:scored?((c2SpeakRun&&c2SpeakRun.note)||""):"",
    strengths:scored?cgStrengths(c2SpeakRun&&c2SpeakRun.strengths):[],
    improvements:scored&&c2SpeakRun&&Array.isArray(c2SpeakRun.improvements)?c2SpeakRun.improvements:[]};
  /* The completion buzz belongs to a run that ended well: on a failed paper it
     used to land right before the loss sound. */
  if (r.mode === "review" || (r.result.passed && r.mode !== "exam")) { try { buzz("complete"); } catch (_) {} }
  if(r.mode==="review")c2State().review=true;
  else if(r.mode==="test"){
    const all=c2State().tests??{};
    const old=all[c2Unit().id];
    if(!old||(r.result.passed&&!old.passed)||(old.passed===r.result.passed&&r.result.total>=old.total))
      c2State().tests={...all,[c2Unit().id]:{total:r.result.total,max:r.result.max,passed:r.result.passed,date:new Date().toISOString().slice(0,10)}};
    a1save(); return c2Go("score");
  }
  else {
    const prior=c2State().best;
    /* An ungraded speaking run is not a finished attempt: it must never
       become the stored best, and a scored run replaces one that is. */
    const unscored=!!r.result.speakingUnscored;
    if(!unscored&&(!prior||prior.speakingUnscored||(r.result.passed&&!prior.passed)||(r.result.passed===prior.passed&&r.result.total>=prior.total)))c2State().best=r.result;
    /* The exam no longer collects the open production, so an empty one must
       not be stored and then offered back as «your last answer». */
    if(String(c2ExamPending().text||"").trim())c2State().lastProduction={...c2ExamPending()};
    c2State().attempts=(c2State().attempts??0)+1;
    c2NewAttempt();
  }
  a1save(); c2Go("score");
}
function c2StopMedia() {
  c2MicOwner++;
  clearTimeout(c2MicTimer);
  if(c2Mic&&c2Mic.state!=="inactive")c2Mic.stop();
  c2Mic?.stream.getTracks().forEach((tr)=>tr.stop());
  c2Mic=null;
  if(c2MicURL)URL.revokeObjectURL(c2MicURL);
  c2MicURL="";
}
function c2StopPlayback() {
  mount.querySelectorAll('.c2-page audio').forEach((a)=>{ if(!a.paused)a.pause(); });
}
function c2Go(next, move=true) {
  if(move)c2StopPlayback();
  const dest=`c2-${next}`;
  if(stage!==dest && ["c2-write","c2-exam-production","c2-exam-readback"].includes(stage))c2StopMedia();
  if(stage==="c2-exam-speak"&&dest!=="c2-exam-speak")try{a1SpeakStop();}catch(_){}
  a1stop(); stage=dest; render({move});
}
async function c2Record() {
  if(c2Mic?.state==="recording")return;
  /* A dismissed permission prompt never rejects, it simply never answers: the
     record button then looks alive and does nothing. The wait is bounded and
     the card says what happened, so both ways out stay reachable. */
  const speaking=stage==="c2-exam-speak";
  let wait=0;
  if(speaking){
    c2SpeakRun={...(c2SpeakRun||{}),state:"pending",at:Date.now()};
    render();
    wait=setTimeout(()=>{if((c2SpeakRun||{}).state==="pending"){c2SpeakRun={...(c2SpeakRun||{}),state:"error",why:"timeout"};render();}},8000);
  }
  c2StopMedia();
  const owner=c2MicOwner;
  const startStage=stage;
  let stream;
  try {
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw Error("unsupported");
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    clearTimeout(wait);
    if(owner!==c2MicOwner||stage!==startStage){stream.getTracks().forEach((tr)=>tr.stop());return;}
    const rec=new MediaRecorder(stream), buffers=[];
    rec.addEventListener("dataavailable",(evt)=>{if(evt.data.size)buffers.push(evt.data);});
    rec.addEventListener("stop",()=>{
      stream.getTracks().forEach((tr)=>tr.stop());
      clearTimeout(c2MicTimer);
      if(owner!==c2MicOwner||stage!==startStage)return;
      c2Mic=null;
      if(buffers.length)c2MicURL=URL.createObjectURL(new Blob(buffers,{type:rec.mimeType}));
      render();
    });
    rec.addEventListener("error",()=>{if(owner===c2MicOwner){c2StopMedia();render();}});
    c2Mic=rec;rec.start();c2MicTimer=setTimeout(()=>{if(rec.state==="recording")rec.stop();},90000);
    render();
    document.querySelector("#c2-mic-note").textContent=t("التسجيل جارٍ. الحدّ الأقصى ٩٠ ثانية.", "Идёт запись. Не более 90 секунд.");
  } catch (err) {
    clearTimeout(wait);
    stream?.getTracks().forEach((tr)=>tr.stop());
    if(speaking&&owner===c2MicOwner&&stage===startStage){
      c2SpeakRun={...(c2SpeakRun||{}),state:"error",why:err&&err.name==="NotAllowedError"?"denied":"failed"};
      render();
    }
    if(owner===c2MicOwner&&stage===startStage) {
      c2Mic=null;
      document.querySelector("#c2-mic-note").textContent=t("لم يُفتح الميكروفون. يمكنك الإجابة بصوتك دون تسجيل.", "Микрофон недоступен. Можно ответить вслух без записи.");
    }
  }
}
function c2OpenLesson(l) {
  c2UnitId=l.unit;
  c2LessonId=l.id;
  c2ListeningText=false;
  c2RuleUnit=l.unit;
  c2RulePick=null;
  c2Run=null;
  c2Go("lesson");
}
function c2DotTrim(v) {
  /* Titles in the content already carry their own "·" separators; adding one
     more in front of the number produced "· ·". */
  return String(v == null ? "" : v).replace(/^[\s·]+|[\s·]+$/g, "");
}
function c2Up() {
  return ({"c2-map":"course-levels","c2-unit":"c2-map","c2-vocab":"c2-map","c2-book":"c2-map","c2-progress":"c2-map","c2-lesson":"c2-unit","c2-dialogue":"c2-lesson","c2-practice":c2Run?.mode==="exam"||c2Run?.mode==="test"?"c2-unit":c2Run?.mode==="review"?"c2-final":"c2-dialogue","c2-write":"c2-practice","c2-result":"c2-unit","c2-final":"c2-map","c2-exam":"c2-final","c2-confirm":"c2-unit","c2-score":"c2-final","c2-exam-production":"c2-practice","c2-exam-readback":"c2-score","c2-exam-write":"c2-practice","c2-exam-speak":"c2-practice","c2-rule":c2RuleBack})[stage]??null;
}
function c2UpLabel(dest) {
  if(dest==="c2-map")return t("العودة إلى وحدات C2", "К модулям C2");
  if(dest==="c2-dialogue")return t("العودة إلى الاستماع والقراءة", "К аудированию и чтению");
  if(dest==="c2-lesson")return t("العودة إلى الدرس", "К уроку");
  if(dest==="c2-practice")return t("العودة إلى الأسئلة", "К заданиям");
  if(dest==="c2-exam")return t("العودة إلى الاختبار", "К экзамену");
  if(dest==="c2-final")return t("العودة إلى المراجعة والاختبار", "К повторению и экзамену");
  if(dest==="c2-score")return t("العودة إلى النتيجة", "К результатам");
  if(dest==="c2-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c2-unit")return t("العودة إلى الوحدة", "К модулю");
  return null;
}
function c2Back() {
  /* The draft has to be saved before the destination is chosen. The up map sends
     an exam paper back to the confirmation screen when a draft exists, and saving
     after the lookup meant that branch could never be taken: backing out of a C2
     exam paper always landed on the exam home, and the confirm screen - with its
     submit button and its reason note - could not be reached at all. */
  if(stage==="c2-practice"||stage==="c2-confirm")c2RunSave();
  const dest=c2Up();
  if(!dest)return;
  c2StopPlayback();
  if(["c2-write","c2-exam-production","c2-exam-readback"].includes(stage))c2StopMedia();
  if(stage==="c2-exam-speak")try{a1SpeakStop();}catch(_){}
  if(stage==="c2-practice"||stage==="c2-confirm")c2RunSave();
  if(stage==="c2-exam")c2Restart=false;
  a1stop();stage=dest;render({move:true});
}
function c2Action(action) {
  /* An ungraded speaking section is not a fail: the learner can record it again
     and the paper is judged again with the writing score it already earned. */
  if (action === "c2-exam-retry-speak") {
    c2SpeakRun = null;
    stage = "c2-exam-speak";
    render({ move: true });
    return;
  }
  /* The router passes the prefixed data-action, so these compare the full
     name. */
  if (stage === "c2-exam-write" && action === "c2-exam-write-check") return c2ExamWriteCheck();
  if (stage === "c2-exam-speak" && action === "c2-exam-speak-record") return c2ExamSpeakRecord();
  if (stage === "c2-exam-speak" && action === "c2-exam-speak-stop") return a1SpeakStop();
  if (stage === "c2-exam-speak" && action === "c2-exam-speak-submit") return c2ExamSpeakSubmit();
  if (stage === "c2-exam-speak" && action === "c2-exam-speak-skip") {
    c2SpeakRun = { state: "skipped", score: 0 };
    c2FinishRun();
    return;
  }
  const a=action.slice(3),r=c2Run;
  if(a==="map"&&stage==="course-levels")return c2Go("map");
  if(stage==="course-levels")return;
  /* Every stage that draws a speaker button must answer it. The exam listening
     items reuse this player, and the old stage whitelist left them silent: the
     tap never called play(), so the gate blocked «احفظ الإجابة» and the item
     could only be skipped. */
  if(a.startsWith("word-")){
    const id=a.slice(5);
    if(!c2HasSound(id))return;
    /* The clip map is the only source of truth: the player element used to be
       expected in the page and never rendered, so every speaker button on this
       level was silent. It is created on first tap from the clip for this id. */
    let audio=mount.querySelector(`audio[data-c2-id="${id}"]`);
    if(!audio){
      audio=document.createElement("audio");
      audio.dataset.c2Id=id;
      audio.className="c2-inline";
      audio.preload="auto";
      audio.setAttribute("playsinline","");
      audio.src=c2Audio[id];
      mount.appendChild(audio);
    }
    if(!audio.paused){audio.pause();return;}
    audio.currentTime=0;
    if(window.LISAN_AUDIO_RING)window.LISAN_AUDIO_RING(mount.querySelector(`button[data-action="c2-word-${id}"]`),true);
    return audio.play().catch(()=>{
      const live=mount.querySelector(`button[data-action="c2-word-${id}"]`);
      if(live)live.setAttribute("aria-pressed","false");
      if(live&&window.LISAN_AUDIO_RING)window.LISAN_AUDIO_RING(live,false);
      announcer.textContent=t("تعذّر تشغيل التسجيل.", "Не удалось воспроизвести запись.");
    });
  }
  const rl=/^rule-(\d+)$/.exec(a);
  if(rl&&["c2-unit","c2-book"].includes(stage)){
    const u=c2Units()[Number(rl[1])-1];
    if(!u?.rule)return;
    if(stage==="c2-unit"&&u.id!==c2UnitId)return;
    if(!c2State().rules?.[u.id]){c2State().rules={...(c2State().rules||{}),[u.id]:1};a1save();}
    c2RuleUnit=u.id;c2RuleBack=stage;c2RulePick=null;return c2Go("rule");
  }
  const rp=/^rulepick-([0-2])$/.exec(a);
  if(rp&&["c2-rule","c2-lesson"].includes(stage)){
    const u=c2Units()[c2RuleUnit-1];
    if(!u?.rule)return;
    c2RulePick=Number(rp[1]);
    if(c2RulePick===c2RuleCorrect(u.rule.check,u.id+1)){c2State().rules={...(c2State().rules||{}),[u.id]:1};a1save();}
    return render({focus:a});
  }
  const m=/^(unit|lesson|book|pick|edit)-(\d+)(?:-(\d+))?$/.exec(a);
  if(m){
    const i=Number(m[2]);
    if(m[1]==="unit"&&c2Units()[i-1]?.lessons.length){c2UnitId=i;return c2Go("unit");}
    if(m[1]==="lesson"&&c2Unit().lessons[i])return c2OpenLesson(c2Unit().lessons[i]);
    if(m[1]==="book"&&c2Units()[i-1]?.lessons[Number(m[3])])return c2OpenLesson(c2Units()[i-1].lessons[Number(m[3])]);
    if(m[1]==="pick"&&stage==="c2-practice"&&i<3&&!r.records[r.i]?.checked){r.records[r.i]={pick:i,checked:false};c2RunSave();
      mount.querySelectorAll('[data-action^="c2-pick-"]').forEach((el)=>el.setAttribute("aria-pressed", String(el.dataset.action===action)));
      const go=mount.querySelector('[data-action="c2-task-check"]');
      if(go)go.disabled=r.questions[r.i].kind==="listen"&&c2HasSound(r.questions[r.i].clip)&&!r.heard.has(c2HeardKey(r.questions[r.i],r.i));
      return;}
    if(m[1]==="edit"&&stage==="c2-confirm"&&r.mode==="exam"&&r.questions[i]){r.i=i;r.returnConfirm=true;r.records[i]={pick:r.records[i]?.pick,checked:false};c2RunSave();return c2Go("practice");}
    return;
  }
  if(a==="resume"&&c2First())return c2OpenLesson(c2First());
  if(["vocab","book","progress","final"].includes(a))return c2Go(a);
  if(a==="dialogue"&&stage==="c2-lesson")return c2Go("dialogue");
  if(a==="transcript"&&stage==="c2-dialogue"){c2ListeningText=!c2ListeningText;return render();}
  if(a==="practice"&&stage==="c2-dialogue"){c2Fresh("lesson",true);return c2Go("practice");}
  if(a==="test"&&stage==="c2-unit"){c2Fresh("test");return c2Go("practice");}
  if(a==="test-retry"&&stage==="c2-score"){c2Fresh("test");return c2Go("practice");}
  if(a==="test-back"&&stage==="c2-score")return c2Go("unit");
  if(a==="review"&&c2RunQuestions("review").length>0){c2Fresh("review");return c2Go("practice");}
  if(a==="exam"&&(c2State().review||examUnlocked())&&c2Track().exam){c2Restart=false;return c2Go("exam");}
  if(a==="exam-start"&&stage==="c2-exam"&&c2Track().exam){c2Fresh("exam",true);return c2Go("practice");}
  if(stage==="c2-exam"&&["exam-restart","exam-cancel","exam-clear"].includes(a)){
    if(a==="exam-clear"&&c2Restart){c2NewAttempt(); a1save();}
    c2Restart=a==="exam-restart";return render();
  }
  if(a==="task-check"&&stage==="c2-practice"){
    const q=r.questions[r.i], item=r.records[r.i];
    if(!item||!Number.isInteger(item.pick)||item.checked||(q.kind==="listen"&&!r.heard.has(c2HeardKey(q,r.i))))return;
    /* One sound rule for the whole app: the marimba for a hit, the low pair
       for a miss. */
    buzz(item.pick===(q.answerIndex??0)?"good":"retry");
    item.checked=true;c2RunSave();
    /* Omar: in an exam the pick is the answer. One press of تابع saves it and
       moves on, so there is no separate save step. */
    if(r.mode==="exam"||r.mode==="test"){
      if(r.i<r.questions.length-1){r.i++;c2RunSave();return c2Go("practice");}
      if(r.mode==="test")return c2FinishRun();
      /* The paper is not over at the last question: an exam goes on into
         its writing and speaking sections, which is what the old next
         handler did before this button took over the commit. */
      c2WriteRun=c2WriteResume();c2SpeakRun=null;return c2Go("exam-write");
    }
    /* Lesson and review: the answer is marked here, so the screen has to
       repaint with the feedback and «تابع». It used to fall through with no
       render, and the question froze on its answered state - the review run
       could not be finished at all. */
    return render({ focus: "c2-task-next" });
  }
  /* A recording that will not play must not trap the learner on one question:
     skipping leaves it unanswered and moves on. */
  if(stage==="c2-dialogue"&&c2Lesson().ordering){
    const m=a.match(/^order-(up|down)-(\d+)$/);
    if(m){
      const st=c2OrderState&&c2OrderState.id===c2Lesson().id?c2OrderState:null;
      if(!st||st.checked)return;
      const i=Number(m[2]), j=m[1]==="up"?i-1:i+1;
      if(j<0||j>=st.order.length)return;
      const t2=st.order[i];st.order[i]=st.order[j];st.order[j]=t2;
      return render();
    }
    if(a==="order-check"){
      const st=c2OrderState&&c2OrderState.id===c2Lesson().id?c2OrderState:null;
      if(!st||st.checked)return;
      st.checked=true;return render();
    }
    if(a==="order-reset"){
      const st=c2OrderState&&c2OrderState.id===c2Lesson().id?c2OrderState:null;
      if(!st)return;
      st.checked=false;return render();
    }
  }
  if(a==="task-skip"&&stage==="c2-practice"){
    const q=r.questions[r.i],item=(r.records[r.i]??={});
    if(!q||item.checked)return;
    item.pick=-1;item.checked=true;c2RunSave();return render({focus:"c2-task-next"});
  }
  if(a==="write-check"&&stage==="c2-practice"){
    const q=r.questions[r.i],item=(r.records[r.i]??={});
    if(!q||q.kind!=="write"||item.checked)return;
    const val=(mount.querySelector("#c2-write-input")?.value||"").trim();
    if(!val)return;
    item.tries=(item.tries||0)+1;item.text=val;
    const good=writeAnswerOk(q.answers,val);
    buzz(good?"good":"retry");
    if(good){item.ok=true;item.checked=true;item.pick=0;}
    else if(item.tries>=3){item.ok=false;item.checked=true;item.pick=-1;}
    c2RunSave();return render({focus:item.checked?"c2-task-next":"c2-write-input"});
  }
  if(a==="task-prev"&&stage==="c2-practice"&&(r.mode==="exam"||r.mode==="test")&&r.i>0){
    /* Back to the previous question with its saved pick, editable, saving the
       same way. Nothing about correctness is shown. */
    r.i--;
    const prevRec=r.records[r.i];
    if(prevRec)prevRec.checked=false;
    c2RunSave();return c2Go("practice");
  }
  if(a==="task-next"&&stage==="c2-practice"&&r.records[r.i]?.checked){
    if(r.mode==="exam"&&r.returnConfirm){r.returnConfirm=false;return c2Go("confirm");}
    if(r.i<r.questions.length-1){r.i++;c2RunSave();return c2Go("practice");}
    /* One continuous exam: the last question opens the writing section, and the
       paper is graded once, after the speaking task. */
    if(r.mode==="exam"){
      c2WriteRun=c2WriteResume();
      c2SpeakRun=null;
      return c2Go("exam-write");
    }
    if(r.mode==="review"||r.mode==="test")return c2FinishRun();
    return c2Go("write");
  }
  if(a==="submit"&&stage==="c2-confirm"&&r?.mode==="exam"&&!(c2ExamPending().text.trim()&&c2ExamPending().oral)){
    const open=r.questions.map((q,i)=>i).filter((i)=>!r.records[i]?.checked);
    const parts=[];
    if(open.length)parts.push(t(`بقي ${intl(open.length)} من ${intl(r.questions.length)} بلا إجابة. ابدأ بالسؤال ${intl(open[0]+1)}.`,`Без ответа: ${intl(open.length)} из ${intl(r.questions.length)}. Начните с задания ${intl(open[0]+1)}.`));
    if(!c2ExamPending().text.trim())parts.push(t("لم تكتب الإجابة المفتوحة بعد.","Открытый ответ ещё не написан."));
    if(!c2ExamPending().oral)parts.push(t("لم تُكمل المحادثة بعد.","Устная часть ещё не завершена."));
    c2SubmitNote=parts.join(" ");
    return render({move:false});
  }
  if(a==="submit"&&stage==="c2-confirm"&&r?.mode==="exam"&&c2ExamPending().text.trim()&&c2ExamPending().oral){
    c2SubmitNote="";
    c2WriteRun=c2WriteResume();
    c2SpeakRun=null;
    stage="c2-exam-write";
    return render({move:true});
  }
  if(a==="last-score"&&c2State().best){c2Run=null;return c2Go("score");}
  if(a==="exam-readback"&&stage==="c2-score"&&c2State().lastProduction)return c2Go("exam-readback");
  if(a==="score"&&stage==="c2-exam-readback")return c2Go("score");
  if(a==="exam-open-edit"&&stage==="c2-confirm")return c2Go("exam-production");
  if(["c2-write","c2-exam-production","c2-exam-readback"].includes(stage)){
    const exam=stage==="c2-exam-production";
    const p=exam?c2ExamPending():c2LessonState();
    if(a==="exam-open-done"&&exam&&p.text.trim())return c2Go("confirm");
    if(a==="follow-up"&&!p.turn){const i=exam?(c2State().attempts??0):Number(c2LessonId.match(/\d$/)?.[0])||1;p.turn=1+(i%2);a1save();return render();}
    if(a==="record")return c2Record();
    if(a==="stop"&&c2Mic?.state==="recording")return c2Mic.stop();
    if(a==="finish"&&!exam&&p.text.trim()&&r?.mode==="lesson"&&r.questions.every((_,i)=>r.records[i]?.checked)){
      p.score=r.records.filter((x,i)=>x.pick===(r.questions[i].answerIndex??0)).length;p.max=r.questions.length;p.complete=true;delete p.quiz;a1save();cgLessonDone("C2",p.score===r.questions.length);return c2Go("result");
    }
  }
}
function c2Events() {
  mount.addEventListener("play",(event)=>{
    const current=event.target;
    if(!current.closest(".c2-page"))return;
    mount.querySelectorAll('.c2-page audio').forEach((a)=>{if(a!==current&&!a.paused)a.pause();});
    if(current.classList.contains("c2-inline"))mount.querySelector(`button[data-action="c2-word-${current.dataset.c2Id}"]`)?.setAttribute("aria-pressed","true");
  },true);
  /* The ring turns until the sound actually starts. «play» fires the moment
     playback is requested, which for a clip still downloading is at once; the
     first bytes arrive with «playing». */
  mount.addEventListener("playing",(event)=>{
    const current=event.target;
    if(!current.classList.contains("c2-inline")||!window.LISAN_AUDIO_RING)return;
    window.LISAN_AUDIO_RING(mount.querySelector(`button[data-action="c2-word-${current.dataset.c2Id}"]`),false);
  },true);
  function clearWord(event){
    if(event.target.classList.contains("c2-inline"))mount.querySelector(`button[data-action="c2-word-${event.target.dataset.c2Id}"]`)?.setAttribute("aria-pressed","false");
  }
  mount.addEventListener("pause",clearWord,true);
  mount.addEventListener("ended",(event)=>{
    clearWord(event);
    if(stage!=="c2-practice"||!c2Run||event.target.dataset.c2Id!==c2Run.questions[c2Run.i]?.clip)return;
    c2Run.heard.add(c2HeardKey(c2Run.questions[c2Run.i],c2Run.i));c2RunSave();
    const status=document.querySelector("#c2-task-status"); if(status)status.textContent="";
    const go=document.querySelector('[data-action="c2-task-check"]');if(go)go.disabled=!Number.isInteger(c2Run.records[c2Run.i]?.pick);
  },true);
  mount.addEventListener("input",(event)=>{
    if(!["c2-write","c2-exam-production"].includes(stage))return;
    const p=stage==="c2-write"?c2LessonState():c2ExamPending();
    if(event.target.id==="c2-writing"){
      const previous=p.text;
      p.text=event.target.value.slice(0,2200);
      const status=mount.querySelector("#c2-storage-note");
      if(p.text.length>previous.length&&c2StudySize()>56000){
        p.text=previous;event.target.value=previous;
        status.textContent=t("مساحة حفظ الإجابات ممتلئة. يمكنك تفريغ جواب كتابيّ سابق لتوفير مساحة.", "Место для ответов закончилось. Чтобы освободить место, можно удалить один из прежних письменных ответов.");
      } else status.textContent=c2DeviceNote();
    }
    else if(event.target.id==="c2-oral-check")p.oral=!!event.target.checked;
    else return;
    const finish=document.querySelector('[data-action="c2-finish"], [data-action="c2-exam-open-done"]');/* The written answer is the gate. The spoken step is a confirmation the learner
     ticks, never a lock: a disabled tick box used to leave the finish button dead
     with no way forward. */
    if(finish)finish.disabled=!p.text.trim();
    a1save();
  });
  window.addEventListener("pagehide",c2StopMedia);
}
const c2Views={"c2-map":c2Map,"c2-unit":c2UnitView,"c2-vocab":c2Vocab,"c2-book":c2Book,"c2-progress":c2Progress,"c2-lesson":c2LessonView,"c2-dialogue":c2Dialogue,"c2-practice":c2PracticeView,"c2-write":()=>c2Production("lesson"),"c2-result":c2LessonResult,"c2-final":c2Final,"c2-exam":c2Exam,"c2-confirm":c2Confirm,"c2-score":c2ScoreView,"c2-exam-production":()=>c2Production("exam"),"c2-exam-readback":()=>c2Production("exam-readback"),"c2-exam-write":c2ExamWriteView,"c2-exam-speak":c2ExamSpeakView,"c2-rule":c2RuleView};
