"use strict";
// LISAN C2, installed as an additive course module. No networking or speech scoring.
const c2Content = JSON.parse(document.querySelector("#c2-content").textContent);
const c2Audio = JSON.parse(document.querySelector("#c2-audio").textContent);
let c2UnitId = 1;
let c2LessonId = "";
let c2ListeningText = false;
let c2Run = null;
let c2Restart = false;
let c2Mic = null;
let c2MicURL = "";
let c2MicOwner = 0;
let c2MicTimer = null;
let c2RuleUnit = 1;
let c2RuleBack = "c2-unit";
let c2RulePick = null;
let c2RuleUnit = 1;
let c2RuleBack = "c2-unit";
let c2RulePick = null;
let c2RuleUnit = 1;
let c2RuleBack = "c2-unit";
let c2RulePick = null;
let c2RuleUnit = 1;
let c2RuleBack = "c2-unit";
let c2RulePick = null;
let c2RuleUnit = 1;
let c2RuleBack = "c2-unit";
let c2RulePick = null;

const c2Track = () => c2Content.tracks[target];
const c2Units = () => c2Track().units;
const c2Unit = () => c2Units()[c2UnitId - 1];
const c2Lesson = () => c2Unit().lessons.find((item) => item.id === c2LessonId);
const c2State = () => (a1state[target].c2StudyV1 ??= { lessons: {}, review: false });
const c2LessonState = (lesson = c2Lesson()) =>
  (c2State().lessons[lesson.id] ??= { complete: false, text: "", oral: false, turn: 0 });
const c2FinalId = () => c2Units().length + 1;
const c2Count = (u) => u.lessons.filter((l) => c2State().lessons[l.id]?.complete).length;
const c2Text = (text, cls = "") => `<p class="${cls}" dir="${studyDir()}" lang="${target}">${e(text)}</p>`;
const c2Button = (label, action, kind = "primary", disabled = false) =>
  officialAction(label, `c2-${action}`, "arrow", kind, disabled);
const c2Wrap = (html, extra = "") => `<section class="a1-page stack b1-page c2-page ${extra}">${c2Content.fixture?'<p class="c2-fixture-marker" dir="ltr">AUDIO QA BUILD. NOT A RELEASE.</p>':""}<p class="c2-local-notice" dir="${uiDir()}">${e(t("تقدّم C2 محفوظ في حسابك ويتزامن بين أجهزتك.", "Прогресс C2 сохраняется в вашем аккаунте и синхронизируется между устройствами."))}</p>${html}</section>`;
const c2Row = (title, detail, action, done = false, locked = false) =>
  `<button type="button" class="outline row path-row${done ? " complete" : ""}" data-action="c2-${e(action)}"${locked ? " disabled" : ""}><span class="path-node">${officialIcon(done ? "check" : locked ? "lock" : "book")}</span><span class="path-text fill">${e(title)}<small>${e(detail)}</small></span>${locked ? "" : officialArrow()}</button>`;
const c2Label = () => levelCaption("C2");
const c2FinalName = () => t("المراجعة والاختبار الختامي", "Повторение и итоговый экзамен");
const c2First = () => c2Units().flatMap((u) => u.lessons).find((l) => !c2State().lessons[l.id]?.complete);
const c2ObjectiveLabel = () => t("الأسئلة المصحَّحة تلقائيًّا", "Задания с автоматической проверкой");
const c2Draft = () => c2State().examDraft;
const c2SavedText = () => ({text:"",oral:false,turn:0});
const c2ExamPending = () => (c2State().examProduction ??= c2SavedText());
const c2NewAttempt = () => { delete c2State().examDraft; delete c2State().examProduction; };
// The existing shell clamps its local-study envelope at 64,000 UTF-16 code units.
// Leave headroom for scores and for existing course records. Never trim older levels.
const c2StudySize = () => JSON.stringify({study:a1state[target],mistakes:[...unitMistakes[target]]}).length;
const c2DeviceNote = () => t("يُحفَظ تقدّم C2 في حسابك ويتزامن بين أجهزتك.", "Прогресс C2 сохраняется в вашем аккаунте и синхронизируется между устройствами.");
const c2HasSound = (id) => typeof c2Audio[id] === "string";
const c2AudioView = (id, label, compact = false) => c2HasSound(id)
  ? compact ? `<button type="button" class="outline b1-audio" data-action="c2-word-${e(id)}" aria-label="${e(label)}" aria-pressed="false">${officialIcon("speaker")}${t("اسمع", "Слушать")}</button><audio class="c2-inline" hidden preload="metadata" src="${e(c2Audio[id])}" data-c2-id="${e(id)}"></audio>`
    : `<audio class="c2-audio" controls preload="metadata" src="${e(c2Audio[id])}" data-c2-id="${e(id)}" aria-label="${e(label)}"></audio>`
  : compact ? "" : `<p class="note" role="status">${t("التسجيل غير جاهز في هذه المعاينة.", "В этой рабочей версии запись ещё не готова.")}</p>`;
const c2Badge = (k) => ({read:t("القراءة", "Чтение"), listen:t("الاستماع", "Аудирование"), use:t("اللغة", "Языковые средства")} [k]);
/* The C2 items are tagged read, listen, use and lang. The score has three
   buckets, so lang is scored as the language-in-context bucket; without this
   the total came out as NaN and the result screen printed "ليس رقمًا". */
const c2Bucket = (k) => (k === "listen" ? "listen" : k === "read" ? "read" : "use");
const c2Score = (n,d,out) => `<bdi dir="${uiDir()}">${t(`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} من ${intl(out||d)}`,`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} из ${intl(out||d)}`)}</bdi>`;

function c2LevelCard() {
  return c2Row(c2Label(), t("افتح وحدات C2", "Открыть модули C2"), "map", !!a1state[target].c2StudyV1?.best?.passed);
}
function c2Map() {
  const first = c2First();
  const preview = c2Content.complete || c2Content.fixture ? "" : `<p class="note c2-preview" role="status">${t("قيد البناء. هذه معاينة للتصميم والمحتوى وليست إصدارًا كاملًا.", "Рабочая версия: показ структуры и материалов, не готовый выпуск.")}</p>`;
  return c2Wrap(`${a2Top(c2Label(),t("وحدات التقدّم", "Модули уровня «Уверенное общение»"),t("تدرّب على شرح رأيك، ومقارنة الأدلة، والتصرّف باللغة في مواقف جديدة.", "Объясняйте свою позицию, сравнивайте аргументы и применяйте язык в новых ситуациях."))}${preview}<div class="b1-links">${c2Button(t("مفردات المستوى", "Словарь уровня"),"vocab","outline")}${c2Button(t("دفتر الشرح", "Книга объяснений"),"book","outline")}${c2Button(t("التقدّم", "Прогресс"),"progress","outline")}</div>${first ? c2Button(t("تابع التعلّم", "Продолжить обучение"),"resume") : ""}<div class="unit-path c2-flat-units">${c2Units().map((u)=>c2Row(`${intl(u.id)} · ${u.title}`,u.lessons.length ? t(`أُنجِز ${intl(c2Count(u))} من ${intl(u.lessons.length)}`, `Завершено ${intl(c2Count(u))} из ${intl(u.lessons.length)}`) : t("قيد الإعداد", "В разработке"),`unit-${u.id}`,!!u.lessons.length&&c2Count(u)===u.lessons.length,!u.lessons.length)).join("")}${c2Row(`${intl(c2FinalId())} · ${c2FinalName()}`,c2Content.complete?t("مراجعة ثم أسئلة في مواقف جديدة", "Повторение и задания в новых ситуациях"):t("المراجعة متاحة؛ الاختبار قيد الإعداد", "Повторение доступно, экзамен в разработке"),"final",!!c2State().best?.passed)}</div>`);
}
function c2UnitView() {
  const u=c2Unit();
  const last=(c2State().tests??{})[u.id];
  return c2Wrap(`${a2Top(`${c2Label()} · ${intl(u.id)}`,u.title)}${bar(c2Count(u),u.lessons.length)}<div class="unit-path">${u.lessons.map((l,i)=>c2Row(`${intl(i+1)} · ${l.title}`,l.goal,`lesson-${i}`,!!c2State().lessons[l.id]?.complete)).join("")}${u.rule?c2Row(t("لنفهم القاعدة", "Разберёмся с правилом"),u.rule.title,`rule-${u.id}`,!!c2State().rules?.[u.id]):""}</div><section class="panel stack"><b>${t("اختبار الوحدة","Проверка модуля")}</b><p class="note muted">${t(`عشرون سؤالًا من دروس الوحدة. النجاح من نصف العلامة: ${intl(window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST))} من ${intl(window.LISAN_MARKS.MARK_TEST)}.`,`Двадцать заданий по урокам модуля. Для зачёта нужна половина: ${intl(window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST))} из ${intl(window.LISAN_MARKS.MARK_TEST)}.`)}</p>${last?`<p class="note">${last.passed?t("أفضل نتيجة:","Лучший результат:"):t("آخر نتيجة:","Последний результат:")} ${t(`${intl(last.total)} من ${intl(last.max)}`,`${intl(last.total)} из ${intl(last.max)}`)}</p>`:""}${c2Button(t("ابدأ اختبار الوحدة","Начать проверку модуля"),"test")}</section>`);
}
const c2RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c2RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c2RuleChoices(q, seed) {
  const opts = c2RuleOptions(q, seed), correct = c2RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c2-rulepick-${i}" aria-pressed="${c2RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c2RulePick === null ? "" : `<p class="note" role="status">${c2RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c2RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c2-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`;
}
function c2RuleView() {
  const u = c2Units()[c2RuleUnit - 1], r = u.rule;
  if (!r) return c2Map();
  return c2Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`);
}
const c2RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c2RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c2RuleChoices(q, seed) {
  const opts = c2RuleOptions(q, seed), correct = c2RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c2-rulepick-${i}" aria-pressed="${c2RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c2RulePick === null ? "" : `<p class="note" role="status">${c2RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c2RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c2-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`;
}
function c2RuleView() {
  const u = c2Units()[c2RuleUnit - 1], r = u.rule;
  if (!r) return c2Map();
  return c2Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`);
}
const c2RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c2RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c2RuleChoices(q, seed) {
  const opts = c2RuleOptions(q, seed), correct = c2RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c2-rulepick-${i}" aria-pressed="${c2RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c2RulePick === null ? "" : `<p class="note" role="status">${c2RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c2RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c2-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`;
}
function c2RuleView() {
  const u = c2Units()[c2RuleUnit - 1], r = u.rule;
  if (!r) return c2Map();
  return c2Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`);
}
const c2RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c2RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c2RuleChoices(q, seed) {
  const opts = c2RuleOptions(q, seed), correct = c2RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c2-rulepick-${i}" aria-pressed="${c2RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c2RulePick === null ? "" : `<p class="note" role="status">${c2RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c2RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c2-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`;
}
function c2RuleView() {
  const u = c2Units()[c2RuleUnit - 1], r = u.rule;
  if (!r) return c2Map();
  return c2Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`);
}
const c2RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c2RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c2RuleChoices(q, seed) {
  const opts = c2RuleOptions(q, seed), correct = c2RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c2-rulepick-${i}" aria-pressed="${c2RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c2RulePick === null ? "" : `<p class="note" role="status">${c2RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c2RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c2-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`;
}
function c2RuleView() {
  const u = c2Units()[c2RuleUnit - 1], r = u.rule;
  if (!r) return c2Map();
  return c2Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c2Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c2RuleChoices(r.check, u.id + 1)}</article>`);
}
function c2GlossaryRows(l) {
  return l.v.map(([term,gloss],i)=>`<li>${c2Text(term,"study-word")}<span class="note muted">${e(gloss)}</span>${c2AudioView(l.vAudio[i],t(`استمع إلى نطق: ${term}`, `Прослушать: ${term}`),true)}</li>`).join("");
}
function c2Vocab() {
  const sections=c2Units().filter((u)=>u.lessons.some((l)=>l.v.length)).map((u)=>`<details class="panel stack"><summary>${e(`${intl(u.id)} · ${u.title}`)}</summary><ul class="b1-vocab">${u.lessons.map(c2GlossaryRows).join("")}</ul></details>`);
  return c2Wrap(`${a2Top(c2Label(),t("مفردات المستوى", "Словарь уровня"),t("هنا الكلمات والعبارات الجديدة في C2.", "Здесь только новые слова и выражения C2."))}${sections.join("")}`);
}
function c2Book() {
  return c2Wrap(`${a2Top(c2Label(),t("دفتر الشرح", "Книга объяснений"))}${c2Units().filter((u)=>u.lessons.length).map((u)=>`<article class="panel stack"><h2>${e(u.title)}</h2>${u.rule?c2Row(t("لنفهم القاعدة", "Разберёмся с правилом"),u.rule.title,`rule-${u.id}`,!!c2State().rules?.[u.id]):""}${u.lessons.map((l,i)=>c2Row(l.title,l.goal,`book-${u.id}-${i}`)).join("")}</article>`).join("")}`);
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
  return c2Wrap(`${firstLesson?c2RuleCard(u):""}${a1head(t("انظر واستمع", "Смотрите и слушайте"),l.title,l.goal)}<article class="panel a1-card stack"><h2>${l.unit === 12 ? t("خطة النموذج", "Структура варианта") : t("شرح قصير", "Короткое объяснение")}</h2>${c2Text(l.explanation,"u2-phrase")}${c2AudioView(`${l.id}-e`,t("استمع إلى الشرح", "Послушайте объяснение"))}<details><summary>${t("توضيح اختياري", "Дополнительное пояснение")}</summary><p>${e(l.hint)}</p></details></article><article class="panel a1-card stack"><h2>${t("نموذج تطبيقي", "Образец")}</h2>${c2Text(l.model,"u2-phrase")}</article><details class="panel lesson-vocab"><summary>${t("مفردات الدرس", "Слова урока")}</summary><ul class="b1-vocab">${c2GlossaryRows(l)}</ul></details>${c2Button(t("انتقل إلى الاستماع", "К аудированию"),"dialogue")}`);
}
function c2Dialogue() {
  const l=c2Lesson();
  return c2Wrap(`${a1head(t("استمع واقرأ", "Слушайте и читайте"),l.title,t("استمع قبل إظهار النص، ثم اقرأ النصّ الآخر قبل التمارين.", "Сначала послушайте запись. Затем прочитайте отдельный текст и переходите к заданиям."))}<article class="panel stack"><h2>${c2Badge("listen")}</h2>${c2AudioView(`${l.id}-l`,c2Badge("listen"))}${c2ListeningText?c2Text(l.listening,"a2-spoken"):""}${c2Button(c2ListeningText?t("أخفِ النص", "Скрыть текст"):t("أظهر النص", "Показать текст"),"transcript","outline")}</article><article class="panel stack"><h2>${c2Badge("read")}</h2>${c2Text(l.reading,"u2-phrase")}</article>${c2Button(t("ابدأ التمارين", "Начать упражнения"),"practice")}`);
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
  const pool = u.lessons.flatMap((l) => l.q.map((q) => ({ ...q, reading: l.reading, clip: `${l.id}-l` })));
  return c2PoolOrder(pool.length, u.id).slice(0, Math.min(20, pool.length)).map((i) => pool[i]);
}
function c2RunQuestions(mode) {
  if (mode === "test") return c2TestItems(c2Unit());
  /* The lesson's own beats come first: the guided item is the one where the
     rule is the point, and the fresh ones hand the same move to the learner. */
  if(mode==="lesson") {
    const l=c2Lesson();
    const pilot=(l.tasks||[]).map((x)=>({kind:"choice",prompt:x.prompt,options:x.options,answerIndex:x.correct,why:x.why,beat:x.beat,reading:l.reading}));
    return [...pilot, ...l.q.map((q)=>({...q,reading:l.reading,clip:`${c2LessonId}-l`}))];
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
function c2PracticeView() {
  const r=c2Run,q=r.questions[r.i],old=r.records[r.i] ?? {};
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Примените изученное");
  const verified=old.checked;
  const blocked=q.kind==="listen"&&(!c2HasSound(q.clip)||!r.heard.has(r.i));
  const choices=c2Shuffled(q,r.i).map((o)=>`<button type="button" class="outline b1-choice" data-action="c2-pick-${o}" aria-pressed="${old.pick===o}"${verified?" disabled":""}>${b1Phrase(q.options[o])}</button>`).join("");
  const feedback=verified&&r.mode!=="exam"&&r.mode!=="test"?`<p class="note" role="status">${old.pick===(q.answerIndex??0)?t("إجابة صحيحة", "Верно"):t("الإجابة الصحيحة:", "Правильный ответ:")+" "+e(q.options[q.answerIndex??0])}</p>`:"";
  return c2Wrap(`${a1head(title,c2Badge(q.kind))}${bar(r.i+1,r.questions.length)}<p class="note muted">${c2Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task">${q.why?`<div class="panel a1-guide c2-clue" data-hint hidden><small class="a1-tag">${q.beat==="guided"?t("الخطوة الأولى", "Первый шаг"):t("تلميح", "Подсказка")}</small><p dir="auto">${e(q.why[target]||"")}</p></div>`:""}<h2>${e(q.prompt)}</h2>${q.kind==="read"?c2Text(q.reading,"u2-phrase"):q.kind==="listen"?(c2HasSound(q.clip)?c2AudioView(q.clip,c2Badge("listen")):c2Text(q.listening||q.reading||"","a2-spoken")):""}<div class="stack b1-choices">${choices}</div>${feedback}<p class="note" id="c2-task-status" role="status">${blocked?t("استمع حتى نهاية التسجيل أولًا.", "Сначала прослушайте запись до конца."):""}</p></article>${verified?c2Button(t("تابع", "Далее"),"task-next"):c2Button(r.mode==="exam"?t("احفظ الإجابة", "Сохранить ответ"):t("تحقّق", "Проверить"),"task-check","primary",blocked||!Number.isInteger(old.pick))}`);
}
function c2Production(mode) {
  const l = mode==="lesson" ? c2Lesson() : c2Track().exam;
  const exam=mode==="exam";
  const prior=mode==="exam-readback";
  const p=exam ? c2ExamPending() : prior ? c2State().lastProduction : c2LessonState();
  const question=p.turn ? l.s[p.turn] : "";
  return c2Wrap(`${a1head(t("طبّق بكلامك", "Примените своими словами"),t("الكتابة والمحادثة", "Письмо и устная речь"),t("الإجابات المفتوحة للتدريب والمراجعة. لا تدخل في العلامة التلقائيّة.", "Открытые ответы предназначены для практики и самопроверки. Они не входят в автоматический балл."))}<article class="panel stack"><h2>${t("مهمّة كتابة", "Письменное задание")}</h2><label for="c2-writing">${e(l.w[0])}</label><textarea id="c2-writing" dir="${studyDir()}" lang="${target}" maxlength="2200"${prior?" readonly":""}>${e(p.text)}</textarea><p id="c2-storage-note" class="note" role="status">${c2DeviceNote()}</p><details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(l.w[1])}</p></details></article><article class="panel stack"><h2>${t("مهمّة محادثة", "Устное задание")}</h2><p>${e(l.s[0])}</p>${question?`<p class="note">${t("سؤال متابعة", "Дополнительный вопрос")}</p>${c2Text(question,"u2-phrase")}`:prior?"":c2Button(t("أظهر سؤال المتابعة بعد جوابك", "Открыть дополнительный вопрос после ответа"),"follow-up","outline")}<details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(l.c)}</p></details><div class="a1-nav">${c2Button(t("سجّل صوتك على هذا الجهاز", "Записать свой ответ на этом устройстве"),"record","outline")}${c2Button(t("أوقف التسجيل", "Остановить запись"),"stop","outline",!c2Mic||c2Mic.state!=="recording")}</div><p id="c2-mic-note" class="note" role="status">${t("اختياري: التسجيل يبقى في هذه الصفحة ولا يُرسل أو يُحفظ بعد مغادرتها.", "Необязательно: запись остаётся на этой странице, не отправляется и не сохраняется после выхода.")}</p>${c2MicURL?`<audio class="c2-audio" controls src="${e(c2MicURL)}" aria-label="${e(t("استمع إلى تسجيلك","Прослушать свой ответ"))}"></audio>`:""}<label><input type="checkbox" id="c2-oral-check"${p.oral?" checked":""}${(!question||prior)?" disabled":""}> ${t("أجبت شفهيًّا وراجعت المعايير", "Я ответил(а) вслух и сверился(-лась) с критериями")}</label></article>${c2Button(prior?t("ارجع إلى النتيجة", "К результатам"):exam?t("راجع الإجابات", "К проверке ответов"):t("أنه الدرس", "Завершить урок"),prior?"score":exam?"exam-open-done":"finish","primary",!prior&&(!p.text.trim()||!p.oral))}`);
}
function c2LessonResult() {
  const l=c2Lesson(), p=c2LessonState(l);
  const next=c2Unit().lessons.findIndex((x)=>x.id===l.id)+1;
  return c2Wrap(`${a2Top(c2Label(),t("أكملت الدرس", "Урок завершён"),l.title)}<article class="panel stack"><h2>${c2ObjectiveLabel()}</h2><p>${c2Score(p.score??0,p.max??10)}</p><p>${t("الكتابة والمحادثة: ممارسة راجعتها بنفسك، بلا علامة آلية.", "Письмо и устная речь: самопроверка без автоматической оценки.")}</p></article>${c2Button(next<c2Unit().lessons.length?t("الدرس التالي", "Следующий урок"):t("العودة إلى الوحدة", "К модулю"),next<c2Unit().lessons.length?`lesson-${next}`:`unit-${c2UnitId}`)}`);
}
function c2Final() {
  const ready=c2Units().every((u)=>u.lessons.length>0);
  return c2Wrap(`${a2Top(c2Label(),c2FinalName())}<article class="panel stack"><h2>${t("راجع ما تعلّمته", "Повторите изученное")}</h2><p>${t("تتدرّب على سؤال من كل وحدة قبل الاختبار.", "Перед экзаменом выполните по заданию из каждого модуля.")}</p>${c2Button(t("ابدأ المراجعة", "Начать повторение"),"review","primary",!ready)}</article><article class="panel stack"><h2>${t("الاختبار الختامي", "Итоговый экзамен")}</h2><p>${t("مواد جديدة، مع نتيجة منفصلة للقراءة والاستماع واللغة.", "Новые материалы и отдельные баллы за чтение, аудирование и языковые средства.")}</p>${c2Button(t("افتح الاختبار", "Открыть экзамен"),"exam","primary",!c2State().review||!c2Track().exam)}${c2State().best?c2Button(t("نتيجتي السابقة", "Мой предыдущий результат"),"last-score","outline"):""}</article>`);
}
function c2Exam() {
  const missing=!c2Track().exam || c2Track().exam.items.some((q)=>q.kind==="listen"&&q.clip&&!c2HasSound(q.clip));
  const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_EXAM), full=window.LISAN_MARKS.MARK_EXAM;
  return c2Wrap(`${a2Top(c2Label(),t("الاختبار الختامي", "Итоговый экзамен"),t("أجب عن الأسئلة كلّها قبل الإرسال.", "Ответьте на все задания перед отправкой."))}<article class="panel stack"><p>${t(`في الجزء المصحَّح تلقائيًّا، الحدّ الأدنى ${intl(half)} من ${intl(full)}. الكتابة والمحادثة للمراجعة الذاتية ولا تدخُلان في العلامة.`, `Для выполнения автоматической части нужно не менее ${intl(half)} из ${intl(full)}. Письмо и устная речь предназначены для самопроверки и не входят в этот балл.`)}</p>${missing?`<p class="note">${t("الاختبار غير متاح قبل اكتمال تسجيلاته.", "Экзамен недоступен до добавления записей.")}</p>`:""}${c2Button(c2Draft()?t("تابع الاختبار", "Продолжить экзамен"):t("ابدأ الاختبار", "Начать экзамен"),"exam-start","primary",missing)}${c2Draft()?(c2Restart?c2Button(t("احذف مسوّدة هذه المحاولة فقط", "Удалить только черновик этой попытки"),"exam-clear","outline")+c2Button(t("إلغاء", "Отмена"),"exam-cancel","outline"):c2Button(t("ابدأ محاولة جديدة", "Начать новую попытку"),"exam-restart","outline")):""}</article>`);
}
function c2Confirm() {
  const r=c2Run;
  return c2Wrap(`${a2Top(c2Label(),t("أرسل الإجابات", "Отправка ответов"),t("راجع إجاباتك أو عدّلها قبل الإرسال.", "Проверьте или измените ответы перед отправкой."))}<div class="b1-links">${r.questions.map((q,i)=>c2Button(String(intl(i+1)),`edit-${i}`,"outline")).join("")}</div>${c2Button(t("راجع الكتابة والمحادثة", "К письму и устной части"),"exam-open-edit","outline")}${c2Button(t("أرسل الاختبار", "Отправить ответы"),"submit","primary",r.questions.some((_,i)=>!r.records[i]?.checked)||!c2ExamPending().text.trim()||!c2ExamPending().oral)}`);
}
function c2ScoreView() {
  if(c2Run?.mode==="test"){
    const x=c2Run.result, u=c2Unit();
    return c2Wrap(`${a2Top(c2Label(),t("نتيجة اختبار الوحدة","Результат проверки модуля"),u.title)}<article class="panel stack"><h2>${x.passed?t("اجتزت اختبار الوحدة","Проверка модуля пройдена"):t("لم تجتز هذه المرّة","В этот раз не сдано")}</h2><p>${t(`أجبت إجابة صحيحة عن ${intl(x.total)} من ${intl(x.max)}.`,`Верных ответов: ${intl(x.total)} из ${intl(x.max)}.`)}</p><p class="note muted">${t(`النجاح من نصف العلامة: ${intl(window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST))} من ${intl(window.LISAN_MARKS.MARK_TEST)}.`,`Для зачёта нужна половина: ${intl(window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST))} из ${intl(window.LISAN_MARKS.MARK_TEST)}.`)}</p></article><div class="b1-links">${c2Button(t("أعد المحاولة","Попробовать снова"),"test-retry")}${c2Button(t("العودة إلى الوحدة","К модулю"),"test-back","outline")}</div>`,"b1-test");
  }
  const result=c2Run?.result??c2State().best;
  const review=c2Run?.mode==="review";
  const maxima=c2Run?.questions?.reduce((m,q)=>{const k=c2Bucket(q.kind);m[k]=(m[k]??0)+1;return m;},{})??{read:0,listen:0,use:result.max};
  const maxima=c2Run?.questions?.reduce((m,q)=>{const k=c2Bucket(q.kind);m[k]=(m[k]??0)+1;return m;},{})??{read:0,listen:0,use:result.max};
  const maxima=c2Run?.questions?.reduce((m,q)=>{const k=c2Bucket(q.kind);m[k]=(m[k]??0)+1;return m;},{})??{read:0,listen:0,use:result.max};
  const maxima=c2Run?.questions?.reduce((m,q)=>{const k=c2Bucket(q.kind);m[k]=(m[k]??0)+1;return m;},{})??{read:0,listen:0,use:result.max};
  const maxima=c2Run?.questions?.reduce((m,q)=>{const k=c2Bucket(q.kind);m[k]=(m[k]??0)+1;return m;},{})??{read:0,listen:0,use:result.max};
  return c2Wrap(`${a2Top(c2Label(),review?t("أنهيت المراجعة", "Повторение завершено"):t("نتيجة الاختبار", "Результат экзамена"))}<article class="panel stack"><h2>${review?t("نتيجة المراجعة", "Результат повторения"):c2ObjectiveLabel()}</h2><p>${c2Score(result.total,result.max,result.mode==="exam"?window.LISAN_MARKS.MARK_EXAM:window.LISAN_MARKS.MARK_TEST)}</p>${review?"":`<p>${result.passed?t("استوفيت شروط الجزء الموضوعي.", "Условия автоматической части выполнены."):t("لم تستوفِ شروط الجزء الموضوعي بعد.", "Условия автоматической части пока не выполнены.")}</p><ul>${Object.entries(result.scores).filter(([k])=>maxima[k]).map(([k,v])=>`<li>${c2Badge(k)}: ${c2Score(v,maxima[k])}</li>`).join("")}</ul>`}<p class="note c2-device-note">${c2DeviceNote()}</p></article>${review?c2Button(t("افتح الاختبار", "Открыть экзамен"),"exam"):c2State().lastProduction?c2Button(t("راجع آخر إجابة مفتوحة", "Последний открытый ответ"),"exam-readback"):""}${c2Button(t("العودة إلى المراجعة والاختبار", "К повторению и экзамену"),"final","outline")}`);
}
function c2FinishRun() {
  const r=c2Run;
  if(r.questions.some((_,i)=>!r.records[i]?.checked))return;
  const scores={read:0,listen:0,use:0};
  r.questions.forEach((q,i)=>{if(r.records[i].pick===(q.answerIndex??0))scores[c2Bucket(q.kind)]++;});
  const total=Object.values(scores).reduce((a,b)=>a+b,0);
  r.result={scores,total,max:r.questions.length,mode:r.mode,passed:r.mode==="exam"||r.mode==="test"?window.LISAN_MARKS.markPassed(total,r.max):false};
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
    if(!prior||(r.result.passed&&!prior.passed)||(r.result.passed===prior.passed&&r.result.total>=prior.total))c2State().best=r.result;
    c2State().lastProduction={...c2ExamPending()};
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
  a1stop(); stage=dest; render({move});
}
async function c2Record() {
  if(c2Mic?.state==="recording")return;
  c2StopMedia();
  const owner=c2MicOwner;
  const startStage=stage;
  let stream;
  try {
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw Error("unsupported");
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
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
  } catch {
    stream?.getTracks().forEach((tr)=>tr.stop());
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
function c2Up() {
  return ({"c2-map":"course-levels","c2-unit":"c2-map","c2-vocab":"c2-map","c2-book":"c2-map","c2-progress":"c2-map","c2-lesson":"c2-unit","c2-dialogue":"c2-lesson","c2-practice":c2Run?.mode==="exam"?"c2-exam":c2Run?.mode==="review"?"c2-final":"c2-dialogue","c2-write":"c2-practice","c2-result":"c2-unit","c2-final":"c2-map","c2-exam":"c2-final","c2-confirm":"c2-practice","c2-score":"c2-final","c2-exam-production":"c2-practice","c2-exam-readback":"c2-score","c2-rule":c2RuleBack})[stage]??null;
}
function c2UpLabel(dest) {
  if(dest==="c2-map")return t("العودة إلى قائمة الوحدات", "Ко всем модулям");
  if(dest==="c2-dialogue")return t("العودة إلى الاستماع والقراءة", "К аудированию и чтению");
  if(dest==="c2-lesson")return t("العودة إلى الدرس", "К уроку");
  if(dest==="c2-practice")return t("العودة إلى الأسئلة", "К заданиям");
  if(dest==="c2-exam")return t("العودة إلى الاختبار", "К экзамену");
  if(dest==="c2-final")return t("العودة إلى المراجعة والاختبار", "К повторению и экзамену");
  if(dest==="c2-score")return t("العودة إلى النتيجة", "К результатам");
  if(dest==="c2-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c2-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c2-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c2-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c2-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c2-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c2-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c2-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c2-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c2-unit")return t("العودة إلى الوحدة", "К модулю");
  return null;
}
function c2Back() {
  const dest=c2Up();
  if(!dest)return;
  c2StopPlayback();
  if(["c2-write","c2-exam-production","c2-exam-readback"].includes(stage))c2StopMedia();
  if(stage==="c2-practice"||stage==="c2-confirm")c2RunSave();
  if(stage==="c2-exam")c2Restart=false;
  a1stop();stage=dest;render({move:true});
}
function c2Action(action) {
  const a=action.slice(3),r=c2Run;
  if(a==="map"&&stage==="course-levels")return c2Go("map");
  if(stage==="course-levels")return;
  if(a.startsWith("word-")&&["c2-lesson","c2-vocab"].includes(stage)){
    const id=a.slice(5);
    if(!/^(ru|ar)-c2-\d{2}-[1-4]-v[1-4]$/.test(id)||!c2HasSound(id))return;
    const audio=mount.querySelector(`audio[data-c2-id="${id}"]`);
    if(!audio)return;
    if(!audio.paused){audio.pause();return;}
    audio.currentTime=0;
    return audio.play().catch(()=>{
      const live=mount.querySelector(`button[data-action="c2-word-${id}"]`);
      if(live)live.setAttribute("aria-pressed","false");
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
      if(go)go.disabled=r.questions[r.i].kind==="listen"&&(!c2HasSound(r.questions[r.i].clip)||!r.heard.has(r.i));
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
  if(a==="exam"&&c2State().review&&c2Track().exam){c2Restart=false;return c2Go("exam");}
  if(a==="exam-start"&&stage==="c2-exam"&&c2Track().exam){c2Fresh("exam",true);return c2Go("practice");}
  if(stage==="c2-exam"&&["exam-restart","exam-cancel","exam-clear"].includes(a)){
    if(a==="exam-clear"&&c2Restart){c2NewAttempt(); a1save();}
    c2Restart=a==="exam-restart";return render();
  }
  if(a==="task-check"&&stage==="c2-practice"){
    const q=r.questions[r.i], item=r.records[r.i];
    if(!item||!Number.isInteger(item.pick)||item.checked||(q.kind==="listen"&&!r.heard.has(r.i)))return;
    item.checked=true;c2RunSave();return render({focus:"c2-task-next"});
  }
  if(a==="task-next"&&stage==="c2-practice"&&r.records[r.i]?.checked){
    if(r.mode==="exam"&&r.returnConfirm){r.returnConfirm=false;return c2Go("confirm");}
    if(r.i<r.questions.length-1){r.i++;c2RunSave();return c2Go("practice");}
    if(r.mode==="exam")return c2Go("exam-production");
    if(r.mode==="review"||r.mode==="test")return c2FinishRun();
    return c2Go("write");
  }
  if(a==="submit"&&stage==="c2-confirm"&&r?.mode==="exam"&&c2ExamPending().text.trim()&&c2ExamPending().oral)return c2FinishRun();
  if(a==="last-score"&&c2State().best){c2Run=null;return c2Go("score");}
  if(a==="exam-readback"&&stage==="c2-score"&&c2State().lastProduction)return c2Go("exam-readback");
  if(a==="score"&&stage==="c2-exam-readback")return c2Go("score");
  if(a==="exam-open-edit"&&stage==="c2-confirm")return c2Go("exam-production");
  if(["c2-write","c2-exam-production","c2-exam-readback"].includes(stage)){
    const exam=stage==="c2-exam-production";
    const p=exam?c2ExamPending():c2LessonState();
    if(a==="exam-open-done"&&exam&&p.text.trim()&&p.oral)return c2Go("confirm");
    if(a==="follow-up"&&!p.turn){const i=exam?(c2State().attempts??0):Number(c2LessonId.match(/\d$/)?.[0])||1;p.turn=1+(i%2);a1save();return render();}
    if(a==="record")return c2Record();
    if(a==="stop"&&c2Mic?.state==="recording")return c2Mic.stop();
    if(a==="finish"&&!exam&&p.text.trim()&&p.oral&&r?.mode==="lesson"&&r.questions.every((_,i)=>r.records[i]?.checked)){
      p.score=r.records.filter((x,i)=>x.pick===(r.questions[i].answerIndex??0)).length;p.max=r.questions.length;p.complete=true;delete p.quiz;a1save();return c2Go("result");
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
  function clearWord(event){
    if(event.target.classList.contains("c2-inline"))mount.querySelector(`button[data-action="c2-word-${event.target.dataset.c2Id}"]`)?.setAttribute("aria-pressed","false");
  }
  mount.addEventListener("pause",clearWord,true);
  mount.addEventListener("ended",(event)=>{
    clearWord(event);
    if(stage!=="c2-practice"||!c2Run||event.target.dataset.c2Id!==c2Run.questions[c2Run.i]?.clip)return;
    c2Run.heard.add(c2Run.i);c2RunSave();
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
        status.textContent=t("مساحة حفظ الإجابات ممتلئة. يمكنك تفريغ جواب كتابيّ سابق لتوفير مساحة.", "Память ответов заполнена. Чтобы освободить место, можно удалить один из прежних письменных ответов.");
      } else status.textContent=c2DeviceNote();
    }
    else if(event.target.id==="c2-oral-check")p.oral=!!event.target.checked;
    else return;
    const finish=document.querySelector('[data-action="c2-finish"], [data-action="c2-exam-open-done"]');if(finish)finish.disabled=!p.text.trim()||!p.oral;
    a1save();
  });
  window.addEventListener("pagehide",c2StopMedia);
}
const c2Views={"c2-map":c2Map,"c2-unit":c2UnitView,"c2-vocab":c2Vocab,"c2-book":c2Book,"c2-progress":c2Progress,"c2-lesson":c2LessonView,"c2-dialogue":c2Dialogue,"c2-practice":c2PracticeView,"c2-write":()=>c2Production("lesson"),"c2-result":c2LessonResult,"c2-final":c2Final,"c2-exam":c2Exam,"c2-confirm":c2Confirm,"c2-score":c2ScoreView,"c2-exam-production":()=>c2Production("exam"),"c2-exam-readback":()=>c2Production("exam-readback"),"c2-rule":c2RuleView};
