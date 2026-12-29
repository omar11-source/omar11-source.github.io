"use strict";
// LISAN C1, installed as an additive course module. No networking or speech scoring.
const c1Content = JSON.parse(document.querySelector("#c1-content").textContent);
const c1Audio = JSON.parse(document.querySelector("#c1-audio").textContent);
let c1UnitId = 1;
let c1LessonId = "";
let c1ListeningText = false;
let c1Run = null;
let c1Restart = false;
let c1Mic = null;
let c1MicURL = "";
let c1MicOwner = 0;
let c1MicTimer = null;
let c1RuleUnit = 1;
let c1RuleBack = "c1-unit";
let c1RulePick = null;
let c1RuleUnit = 1;
let c1RuleBack = "c1-unit";
let c1RulePick = null;
let c1RuleUnit = 1;
let c1RuleBack = "c1-unit";
let c1RulePick = null;
let c1RuleUnit = 1;
let c1RuleBack = "c1-unit";
let c1RulePick = null;
let c1RuleUnit = 1;
let c1RuleBack = "c1-unit";
let c1RulePick = null;

const c1Track = () => c1Content.tracks[target];
const c1Units = () => c1Track().units;
const c1Unit = () => c1Units()[c1UnitId - 1];
const c1Lesson = () => c1Unit().lessons.find((item) => item.id === c1LessonId);
const c1State = () => (a1state[target].c1StudyV1 ??= { lessons: {}, review: false });
const c1LessonState = (lesson = c1Lesson()) =>
  (c1State().lessons[lesson.id] ??= { complete: false, text: "", oral: false, turn: 0 });
const c1FinalId = () => c1Units().length + 1;
const c1Count = (u) => u.lessons.filter((l) => c1State().lessons[l.id]?.complete).length;
const c1Text = (text, cls = "") => `<p class="${cls}" dir="${studyDir()}" lang="${target}">${e(text)}</p>`;
const c1Button = (label, action, kind = "primary", disabled = false) =>
  officialAction(label, `c1-${action}`, "arrow", kind, disabled);
const c1Wrap = (html, extra = "") => `<section class="a1-page stack b1-page c1-page ${extra}">${c1Content.fixture?'<p class="c1-fixture-marker" dir="ltr">AUDIO QA BUILD. NOT A RELEASE.</p>':""}<p class="c1-local-notice" dir="${uiDir()}">${e(t("تقدّم C1 محفوظ في حسابك ويتزامن بين أجهزتك.", "Прогресс C1 сохраняется в вашем аккаунте и синхронизируется между устройствами."))}</p>${html}</section>`;
const c1Row = (title, detail, action, done = false, locked = false) =>
  `<button type="button" class="outline row path-row${done ? " complete" : ""}" data-action="c1-${e(action)}"${locked ? " disabled" : ""}><span class="path-node">${officialIcon(done ? "check" : locked ? "lock" : "book")}</span><span class="path-text fill">${e(title)}<small>${e(detail)}</small></span>${locked ? "" : officialArrow()}</button>`;
const c1Label = () => levelCaption("C1");
const c1FinalName = () => t("المراجعة والاختبار الختامي", "Повторение и итоговый экзамен");
const c1First = () => c1Units().flatMap((u) => u.lessons).find((l) => !c1State().lessons[l.id]?.complete);
const c1ObjectiveLabel = () => t("الأسئلة المصحَّحة تلقائيًّا", "Задания с автоматической проверкой");
const c1Draft = () => c1State().examDraft;
const c1SavedText = () => ({text:"",oral:false,turn:0});
const c1ExamPending = () => (c1State().examProduction ??= c1SavedText());
const c1NewAttempt = () => { delete c1State().examDraft; delete c1State().examProduction; };
// The existing shell clamps its local-study envelope at 64,000 UTF-16 code units.
// Leave headroom for scores and for existing course records. Never trim older levels.
const c1StudySize = () => JSON.stringify({study:a1state[target],mistakes:[...unitMistakes[target]]}).length;
const c1DeviceNote = () => t("يُحفَظ تقدّم C1 في حسابك ويتزامن بين أجهزتك.", "Прогресс C1 сохраняется в вашем аккаунте и синхронизируется между устройствами.");
const c1HasSound = (id) => typeof c1Audio[id] === "string";
const c1AudioView = (id, label, compact = false) => c1HasSound(id)
  ? compact ? `<button type="button" class="outline b1-audio" data-action="c1-word-${e(id)}" aria-label="${e(label)}" aria-pressed="false">${officialIcon("speaker")}${t("اسمع", "Слушать")}</button><audio class="c1-inline" hidden preload="metadata" src="${e(c1Audio[id])}" data-c1-id="${e(id)}"></audio>`
    : `<audio class="c1-audio" controls preload="metadata" src="${e(c1Audio[id])}" data-c1-id="${e(id)}" aria-label="${e(label)}"></audio>`
  : compact ? "" : `<p class="note" role="status">${t("التسجيل غير جاهز في هذه المعاينة.", "В этой рабочей версии запись ещё не готова.")}</p>`;
const c1Badge = (k) => ({read:t("القراءة", "Чтение"), listen:t("الاستماع", "Аудирование"), use:t("اللغة", "Языковые средства")} [k]);
const c1Score = (n,d,out) => `<bdi dir="${uiDir()}">${t(`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} من ${intl(out||d)}`,`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} из ${intl(out||d)}`)}</bdi>`;

function c1LevelCard() {
  return c1Row(c1Label(), t("افتح وحدات C1", "Открыть модули C1"), "map", !!a1state[target].c1StudyV1?.best?.passed);
}
function c1Map() {
  const first = c1First();
  const preview = c1Content.complete || c1Content.fixture ? "" : `<p class="note c1-preview" role="status">${t("قيد البناء. هذه معاينة للتصميم والمحتوى وليست إصدارًا كاملًا.", "Рабочая версия: показ структуры и материалов, не готовый выпуск.")}</p>`;
  return c1Wrap(`${a2Top(c1Label(),t("وحدات التقدّم", "Модули уровня «Уверенное общение»"),t("تدرّب على شرح رأيك، ومقارنة الأدلة، والتصرّف باللغة في مواقف جديدة.", "Объясняйте свою позицию, сравнивайте аргументы и применяйте язык в новых ситуациях."))}${preview}<div class="b1-links">${c1Button(t("مفردات المستوى", "Словарь уровня"),"vocab","outline")}${c1Button(t("دفتر الشرح", "Книга объяснений"),"book","outline")}${c1Button(t("التقدّم", "Прогресс"),"progress","outline")}</div>${first ? c1Button(t("تابع التعلّم", "Продолжить обучение"),"resume") : ""}<div class="unit-path c1-flat-units">${c1Units().map((u)=>c1Row(`${intl(u.id)} · ${u.title}`,u.lessons.length ? t(`أُنجِز ${intl(c1Count(u))} من ${intl(u.lessons.length)}`, `Завершено ${intl(c1Count(u))} из ${intl(u.lessons.length)}`) : t("قيد الإعداد", "В разработке"),`unit-${u.id}`,!!u.lessons.length&&c1Count(u)===u.lessons.length,!u.lessons.length)).join("")}${c1Row(`${intl(c1FinalId())} · ${c1FinalName()}`,c1Content.complete?t("مراجعة ثم أسئلة في مواقف جديدة", "Повторение и задания в новых ситуациях"):t("المراجعة متاحة؛ الاختبار قيد الإعداد", "Повторение доступно, экзамен в разработке"),"final",!!c1State().best?.passed)}</div>`);
}
function c1UnitView() {
  const u=c1Unit();
  const last=(c1State().tests??{})[u.id];
  const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST);
  return c1Wrap(`${a2Top(`${c1Label()} · ${intl(u.id)}`,u.title)}${bar(c1Count(u),u.lessons.length)}<div class="unit-path">${u.lessons.map((l,i)=>c1Row(`${intl(i+1)} · ${l.title}`,l.goal,`lesson-${i}`,!!c1State().lessons[l.id]?.complete)).join("")}${u.rule?c1Row(t("لنفهم القاعدة", "Разберёмся с правилом"),u.rule.title,`rule-${u.id}`,!!c1State().rules?.[u.id]):""}</div><section class="panel stack"><b>${t("اختبار الوحدة","Проверка модуля")}</b><p class="note muted">${t(`عشرون سؤالًا من دروس الوحدة. النجاح من نصف العلامة: ${intl(half)} من ${intl(window.LISAN_MARKS.MARK_TEST)}.`,`Двадцать заданий по урокам модуля. Для зачёта нужна половина: ${intl(half)} из ${intl(window.LISAN_MARKS.MARK_TEST)}.`)}</p>${last?`<p class="note">${last.passed?t("أفضل نتيجة:","Лучший результат:"):t("آخر نتيجة:","Последний результат:")} ${t(`${intl(last.total)} من ${intl(last.max)}`,`${intl(last.total)} из ${intl(last.max)}`)}</p>`:""}${c1Button(t("ابدأ اختبار الوحدة","Начать проверку модуля"),"test")}</section>`);
}
const c1RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c1RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c1RuleChoices(q, seed) {
  const opts = c1RuleOptions(q, seed), correct = c1RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c1-rulepick-${i}" aria-pressed="${c1RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c1RulePick === null ? "" : `<p class="note" role="status">${c1RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c1RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c1-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`;
}
function c1RuleView() {
  const u = c1Units()[c1RuleUnit - 1], r = u.rule;
  if (!r) return c1Map();
  return c1Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`);
}
const c1RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c1RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c1RuleChoices(q, seed) {
  const opts = c1RuleOptions(q, seed), correct = c1RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c1-rulepick-${i}" aria-pressed="${c1RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c1RulePick === null ? "" : `<p class="note" role="status">${c1RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c1RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c1-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`;
}
function c1RuleView() {
  const u = c1Units()[c1RuleUnit - 1], r = u.rule;
  if (!r) return c1Map();
  return c1Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`);
}
const c1RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c1RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c1RuleChoices(q, seed) {
  const opts = c1RuleOptions(q, seed), correct = c1RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c1-rulepick-${i}" aria-pressed="${c1RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c1RulePick === null ? "" : `<p class="note" role="status">${c1RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c1RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c1-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`;
}
function c1RuleView() {
  const u = c1Units()[c1RuleUnit - 1], r = u.rule;
  if (!r) return c1Map();
  return c1Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`);
}
const c1RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c1RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c1RuleChoices(q, seed) {
  const opts = c1RuleOptions(q, seed), correct = c1RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c1-rulepick-${i}" aria-pressed="${c1RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c1RulePick === null ? "" : `<p class="note" role="status">${c1RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c1RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c1-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`;
}
function c1RuleView() {
  const u = c1Units()[c1RuleUnit - 1], r = u.rule;
  if (!r) return c1Map();
  return c1Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`);
}
const c1RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c1RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c1RuleChoices(q, seed) {
  const opts = c1RuleOptions(q, seed), correct = c1RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c1-rulepick-${i}" aria-pressed="${c1RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c1RulePick === null ? "" : `<p class="note" role="status">${c1RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</p>`}`;
}
function c1RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<article class="panel stack b1-rule-card c1-rule-card"><h2>${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</h2><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`;
}
function c1RuleView() {
  const u = c1Units()[c1RuleUnit - 1], r = u.rule;
  if (!r) return c1Map();
  return c1Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2><p class="b1-passage">${c1Text(r.example)}</p><p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${e(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`);
}
function c1GlossaryRows(l) {
  return l.v.map(([term,gloss],i)=>`<li>${c1Text(term,"study-word")}<span class="note muted">${e(gloss)}</span>${c1AudioView(l.vAudio[i],t(`استمع إلى نطق: ${term}`, `Прослушать: ${term}`),true)}</li>`).join("");
}
function c1Vocab() {
  const sections=c1Units().filter((u)=>u.lessons.some((l)=>l.v.length)).map((u)=>`<details class="panel stack"><summary>${e(`${intl(u.id)} · ${u.title}`)}</summary><ul class="b1-vocab">${u.lessons.map(c1GlossaryRows).join("")}</ul></details>`);
  return c1Wrap(`${a2Top(c1Label(),t("مفردات المستوى", "Словарь уровня"),t("هنا الكلمات والعبارات الجديدة في C1.", "Здесь только новые слова и выражения C1."))}${sections.join("")}`);
}
function c1Book() {
  return c1Wrap(`${a2Top(c1Label(),t("دفتر الشرح", "Книга объяснений"))}${c1Units().filter((u)=>u.lessons.length).map((u)=>`<article class="panel stack"><h2>${e(u.title)}</h2>${u.rule?c1Row(t("لنفهم القاعدة", "Разберёмся с правилом"),u.rule.title,`rule-${u.id}`,!!c1State().rules?.[u.id]):""}${u.lessons.map((l,i)=>c1Row(l.title,l.goal,`book-${u.id}-${i}`)).join("")}</article>`).join("")}`);
}
function c1Progress() {
  const n=c1Units().reduce((a,u)=>a+c1Count(u),0);
  const max=c1Units().reduce((a,u)=>a+u.lessons.length,0);
  return c1Wrap(`${a2Top(c1Label(),t("تقدّمك", "Ваш прогресс"),c1DeviceNote())}<article class="panel stack"><h2>${t("الدروس التي أنهيتها", "Завершённые уроки")}</h2>${bar(n,max)}<p>${c1Score(n,max)}</p><p>${c1State().review?t("أنهيت المراجعة.", "Повторение завершено."):t("المراجعة لم تكتمل بعد.", "Повторение ещё не завершено.")}</p></article>${c1State().best?c1Button(t("نتيجة الاختبار", "Результат экзамена"),"last-score","outline"):""}`);
}
function c1LessonView() {
  const l=c1Lesson();
  const u=c1Unit();
  const firstLesson=u.lessons[0]?.id===l.id;
  if(firstLesson&&u.rule&&!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
  return c1Wrap(`${firstLesson?c1RuleCard(u):""}${a1head(t("انظر واستمع", "Смотрите и слушайте"),l.title,l.goal)}<article class="panel a1-card stack"><h2>${l.unit === 12 ? t("خطة النموذج", "Структура варианта") : t("شرح قصير", "Короткое объяснение")}</h2>${c1Text(l.explanation,"u2-phrase")}${c1AudioView(`${l.id}-e`,t("استمع إلى الشرح", "Послушайте объяснение"))}<details><summary>${t("توضيح اختياري", "Дополнительное пояснение")}</summary><p>${e(l.hint)}</p></details></article><article class="panel a1-card stack"><h2>${t("نموذج تطبيقي", "Образец")}</h2>${c1Text(l.model,"u2-phrase")}</article><details class="panel lesson-vocab"><summary>${t("مفردات الدرس", "Слова урока")}</summary><ul class="b1-vocab">${c1GlossaryRows(l)}</ul></details>${c1Button(t("انتقل إلى الاستماع", "К аудированию"),"dialogue")}`);
}
function c1Dialogue() {
  const l=c1Lesson();
  return c1Wrap(`${a1head(t("استمع واقرأ", "Слушайте и читайте"),l.title,t("استمع قبل إظهار النص، ثم اقرأ النصّ الآخر قبل التمارين.", "Сначала послушайте запись. Затем прочитайте отдельный текст и переходите к заданиям."))}<article class="panel stack"><h2>${c1Badge("listen")}</h2>${c1AudioView(`${l.id}-l`,c1Badge("listen"))}${c1ListeningText?c1Text(l.listening,"a2-spoken"):""}${c1Button(c1ListeningText?t("أخفِ النص", "Скрыть текст"):t("أظهر النص", "Показать текст"),"transcript","outline")}</article><article class="panel stack"><h2>${c1Badge("read")}</h2>${c1Text(l.reading,"u2-phrase")}</article>${c1Button(t("ابدأ التمارين", "Начать упражнения"),"practice")}`);
}
function c1Shuffled(q,index) {
  const orders = [[0,1,2],[1,2,0],[2,0,1],[0,2,1],[1,0,2],[2,1,0]];
  const offset = [...q.prompt].reduce((sum,c)=>(sum+c.codePointAt(0))%6,0);
  return orders[(offset+index)%6];
}
/* The unit test draws twenty of the unit's own questions in an order fixed per
   unit, so a retake is not the same paper and no item appears twice. Silent,
   like the final exam: no feedback until the end. */
function c1PoolOrder(size, seed) {
  const order = [...Array(size).keys()];
  let s = ((seed * 2654435761) % 2147483647) || 7;
  for (let i = size - 1; i > 0; i--) {
    s = (s * 1103515245 + 12345) % 2147483648;
    const j = s % (i + 1);
    const swap = order[i]; order[i] = order[j]; order[j] = swap;
  }
  return order;
}
function c1TestItems(u) {
  const pool = u.lessons.flatMap((l) => l.q.map((q) => ({ ...q, reading: l.reading, clip: `${l.id}-l` })));
  return c1PoolOrder(pool.length, u.id).slice(0, Math.min(20, pool.length)).map((i) => pool[i]);
}
function c1RunQuestions(mode) {
  if(mode==="test") return c1TestItems(c1Unit());
  if(mode==="lesson") return c1Lesson().q.map((q)=>({...q,reading:c1Lesson().reading,clip:`${c1LessonId}-l`}));
  /* Review: one item per unit, taken from that unit's rule, so the review asks
     for the rule itself instead of repeating a lesson question. */
  if(mode==="review") return c1Units().map((u,i)=>{if(u.rule?.review)return {...u.rule.review,kind:"use"};const l=u.lessons[u.lessons.length-1];return {...l.q[(i*2)%l.q.length],reading:l.reading,clip:`${l.id}-l`};});
  return c1Track().exam?.items ?? [];
}
function c1Fresh(mode, restore=false) {
  const questions=c1RunQuestions(mode);
  const draft=restore ? (mode==="exam"?c1Draft():c1LessonState().quiz) : null;
  const usable=draft?.size===questions.length&&Array.isArray(draft.records);
  c1Run={mode,questions,i:usable?Math.min(Math.max(0,Number(draft.i)||0),questions.length-1):0,
    records:usable?draft.records.slice(0,questions.length):[], heard:new Set(usable&&Array.isArray(draft.heard)?draft.heard:[]), result:null};
}
function c1RunSave() {
  const r=c1Run;
  if(!r||r.mode==="review"||r.mode==="test")return;
  const val={size:r.questions.length,i:r.i,records:r.records,heard:[...r.heard]};
  if(r.mode==="exam") c1State().examDraft=val;
  else c1LessonState().quiz=val;
  a1save();
}
function c1PracticeView() {
  const r=c1Run,q=r.questions[r.i],old=r.records[r.i] ?? {};
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Примените изученное");
  const verified=old.checked;
  const blocked=q.kind==="listen"&&c1HasSound(q.clip)&&!r.heard.has(r.i);
  const choices=c1Shuffled(q,r.i).map((o)=>`<button type="button" class="outline b1-choice" data-action="c1-pick-${o}" aria-pressed="${old.pick===o}"${verified?" disabled":""}>${b1Phrase(q.options[o])}</button>`).join("");
  const feedback=verified&&r.mode!=="exam"&&r.mode!=="test"?`<p class="note" role="status">${old.pick===(q.answerIndex??0)?t("إجابة صحيحة", "Верно"):t("الإجابة الصحيحة:", "Правильный ответ:")+" "+e(q.options[q.answerIndex??0])}</p>`:"";
  /* The clue is shown, not hidden: every question carries one in the learner's
     language, and the one guided beat per lesson is labelled as the first step. */
  const clue=q.why?`<div class="panel a1-guide c1-clue" data-hint hidden><small class="a1-tag">${q.beat==="guided"?t("الخطوة الأولى", "Первый шаг"):t("تلميح", "Подсказка")}</small><p dir="auto">${e(q.why[target]||"")}</p></div>`:"";
  const stimulus=q.kind==="read"?c1Text(q.reading,"u2-phrase"):q.kind==="listen"?(c1HasSound(q.clip)?c1AudioView(q.clip,c1Badge("listen")):c1Text(q.listening||q.reading||"","a2-spoken")):"";
  return c1Wrap(`${a1head(title,c1Badge(q.kind))}${bar(r.i+1,r.questions.length)}<p class="note muted">${c1Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task">${clue}<h2>${e(q.prompt)}</h2>${stimulus}<div class="stack b1-choices">${choices}</div>${feedback}<p class="note" id="c1-task-status" role="status">${blocked?t("استمع حتى نهاية التسجيل أولًا.", "Сначала прослушайте запись до конца."):""}</p></article>${verified?c1Button(t("تابع", "Далее"),"task-next"):c1Button(r.mode==="exam"?t("احفظ الإجابة", "Сохранить ответ"):t("تحقّق", "Проверить"),"task-check","primary",blocked||!Number.isInteger(old.pick))}`);
}
function c1Production(mode) {
  const l = mode==="lesson" ? c1Lesson() : c1Track().exam;
  const exam=mode==="exam";
  const prior=mode==="exam-readback";
  const p=exam ? c1ExamPending() : prior ? c1State().lastProduction : c1LessonState();
  const question=p.turn ? l.s[p.turn] : "";
  return c1Wrap(`${a1head(t("طبّق بكلامك", "Примените своими словами"),t("الكتابة والمحادثة", "Письмо и устная речь"),t("الإجابات المفتوحة للتدريب والمراجعة. لا تدخل في العلامة التلقائيّة.", "Открытые ответы предназначены для практики и самопроверки. Они не входят в автоматический балл."))}<article class="panel stack"><h2>${t("مهمّة كتابة", "Письменное задание")}</h2><label for="c1-writing">${e(l.w[0])}</label><textarea id="c1-writing" dir="${studyDir()}" lang="${target}" maxlength="2200"${prior?" readonly":""}>${e(p.text)}</textarea><p id="c1-storage-note" class="note" role="status">${c1DeviceNote()}</p><details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(l.w[1])}</p></details></article><article class="panel stack"><h2>${t("مهمّة محادثة", "Устное задание")}</h2><p>${e(l.s[0])}</p>${question?`<p class="note">${t("سؤال متابعة", "Дополнительный вопрос")}</p>${c1Text(question,"u2-phrase")}`:prior?"":c1Button(t("أظهر سؤال المتابعة بعد جوابك", "Открыть дополнительный вопрос после ответа"),"follow-up","outline")}<details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(l.c)}</p></details><div class="a1-nav">${c1Button(t("سجّل صوتك على هذا الجهاز", "Записать свой ответ на этом устройстве"),"record","outline")}${c1Button(t("أوقف التسجيل", "Остановить запись"),"stop","outline",!c1Mic||c1Mic.state!=="recording")}</div><p id="c1-mic-note" class="note" role="status">${t("اختياري: التسجيل يبقى في هذه الصفحة ولا يُرسل أو يُحفظ بعد مغادرتها.", "Необязательно: запись остаётся на этой странице, не отправляется и не сохраняется после выхода.")}</p>${c1MicURL?`<audio class="c1-audio" controls src="${e(c1MicURL)}" aria-label="${e(t("استمع إلى تسجيلك","Прослушать свой ответ"))}"></audio>`:""}<label><input type="checkbox" id="c1-oral-check"${p.oral?" checked":""}${(!question||prior)?" disabled":""}> ${t("أجبت شفهيًّا وراجعت المعايير", "Я ответил(а) вслух и сверился(-лась) с критериями")}</label></article>${c1Button(prior?t("ارجع إلى النتيجة", "К результатам"):exam?t("راجع الإجابات", "К проверке ответов"):t("أنه الدرس", "Завершить урок"),prior?"score":exam?"exam-open-done":"finish","primary",!prior&&(!p.text.trim()||!p.oral))}`);
}
function c1LessonResult() {
  const l=c1Lesson(), p=c1LessonState(l);
  const next=c1Unit().lessons.findIndex((x)=>x.id===l.id)+1;
  return c1Wrap(`${a2Top(c1Label(),t("أكملت الدرس", "Урок завершён"),l.title)}<article class="panel stack"><h2>${c1ObjectiveLabel()}</h2><p>${c1Score(p.score??0,p.max??10)}</p><p>${t("الكتابة والمحادثة: ممارسة راجعتها بنفسك، بلا علامة آلية.", "Письмо и устная речь: самопроверка без автоматической оценки.")}</p></article>${c1Button(next<c1Unit().lessons.length?t("الدرس التالي", "Следующий урок"):t("العودة إلى الوحدة", "К модулю"),next<c1Unit().lessons.length?`lesson-${next}`:`unit-${c1UnitId}`)}`);
}
function c1Final() {
  const ready=c1Units().every((u)=>u.lessons.length>0);
  return c1Wrap(`${a2Top(c1Label(),c1FinalName())}<article class="panel stack"><h2>${t("راجع ما تعلّمته", "Повторите изученное")}</h2><p>${t("تتدرّب على سؤال من كل وحدة قبل الاختبار.", "Перед экзаменом выполните по заданию из каждого модуля.")}</p>${c1Button(t("ابدأ المراجعة", "Начать повторение"),"review","primary",!ready)}</article><article class="panel stack"><h2>${t("الاختبار الختامي", "Итоговый экзамен")}</h2><p>${t("مواد جديدة، مع نتيجة منفصلة للقراءة والاستماع واللغة.", "Новые материалы и отдельные баллы за чтение, аудирование и языковые средства.")}</p>${c1Button(t("افتح الاختبار", "Открыть экзамен"),"exam","primary",!c1State().review||!c1Track().exam)}${c1State().best?c1Button(t("نتيجتي السابقة", "Мой предыдущий результат"),"last-score","outline"):""}</article>`);
}
function c1Exam() {
  const missing=!c1Track().exam;
  const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_EXAM), full=window.LISAN_MARKS.MARK_EXAM;
  return c1Wrap(`${a2Top(c1Label(),t("الاختبار الختامي", "Итоговый экзамен"),t("أجب عن الأسئلة كلّها قبل الإرسال.", "Ответьте на все задания перед отправкой."))}<article class="panel stack"><p>${t(`في الجزء المصحَّح تلقائيًّا، الحدّ الأدنى ${intl(half)} من ${intl(full)}. الكتابة والمحادثة للمراجعة الذاتية ولا تدخُلان في العلامة.`, `Для выполнения автоматической части нужно не менее ${intl(half)} из ${intl(full)}. Письмо и устная речь предназначены для самопроверки и не входят в этот балл.`)}</p>${missing?`<p class="note">${t("الاختبار غير متاح قبل اكتمال تسجيلاته.", "Экзамен недоступен до добавления записей.")}</p>`:""}${c1Button(c1Draft()?t("تابع الاختبار", "Продолжить экзамен"):t("ابدأ الاختبار", "Начать экзамен"),"exam-start","primary",missing)}${c1Draft()?(c1Restart?c1Button(t("احذف مسوّدة هذه المحاولة فقط", "Удалить только черновик этой попытки"),"exam-clear","outline")+c1Button(t("إلغاء", "Отмена"),"exam-cancel","outline"):c1Button(t("ابدأ محاولة جديدة", "Начать новую попытку"),"exam-restart","outline")):""}</article>`);
}
function c1Confirm() {
  const r=c1Run;
  return c1Wrap(`${a2Top(c1Label(),t("أرسل الإجابات", "Отправка ответов"),t("راجع إجاباتك أو عدّلها قبل الإرسال.", "Проверьте или измените ответы перед отправкой."))}<div class="b1-links">${r.questions.map((q,i)=>c1Button(String(intl(i+1)),`edit-${i}`,"outline")).join("")}</div>${c1Button(t("راجع الكتابة والمحادثة", "К письму и устной части"),"exam-open-edit","outline")}${c1Button(t("أرسل الاختبار", "Отправить ответы"),"submit","primary",r.questions.some((_,i)=>!r.records[i]?.checked)||!c1ExamPending().text.trim()||!c1ExamPending().oral)}`);
}
function c1ScoreView() {
  if(c1Run?.mode==="test"){
    const x=c1Run.result, u=c1Unit();
    const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST), full=window.LISAN_MARKS.MARK_TEST;
    return c1Wrap(`${a2Top(c1Label(),t("نتيجة اختبار الوحدة","Результат проверки модуля"),u.title)}<article class="panel stack"><h2>${x.passed?t("اجتزت اختبار الوحدة","Проверка модуля пройдена"):t("لم تجتز هذه المرّة","В этот раз не сдано")}</h2><p>${t(`أجبت إجابة صحيحة عن ${intl(x.total)} من ${intl(x.max)}.`,`Верных ответов: ${intl(x.total)} из ${intl(x.max)}.`)}</p><p class="note muted">${t(`النجاح من نصف العلامة: ${intl(half)} من ${intl(full)}.`,`Для зачёта нужна половина: ${intl(half)} из ${intl(full)}.`)}</p></article><div class="b1-links">${c1Button(t("أعد المحاولة","Попробовать снова"),"test-retry")}${c1Button(t("العودة إلى الوحدة","К модулю"),"test-back","outline")}</div>`,"b1-test");
  }
  const result=c1Run?.result??c1State().best;
  const review=c1Run?.mode==="review";
  const maxima=c1Run?.questions?.reduce((m,q)=>{const k=q.kind==="listen"?"listen":q.kind==="read"?"read":"use";m[k]=(m[k]??0)+1;return m;},{})??{read:result.max,listen:0,use:0};
  return c1Wrap(`${a2Top(c1Label(),review?t("أنهيت المراجعة", "Повторение завершено"):t("نتيجة الاختبار", "Результат экзамена"))}<article class="panel stack"><h2>${review?t("نتيجة المراجعة", "Результат повторения"):c1ObjectiveLabel()}</h2><p>${c1Score(result.total,result.max,result.mode==="exam"?window.LISAN_MARKS.MARK_EXAM:window.LISAN_MARKS.MARK_TEST)}</p>${review?"":`<p>${result.passed?t("استوفيت شروط الجزء الموضوعي.", "Условия автоматической части выполнены."):t("لم تستوفِ شروط الجزء الموضوعي بعد.", "Условия автоматической части пока не выполнены.")}</p><ul>${Object.entries(result.scores).filter(([k])=>maxima[k]).map(([k,v])=>`<li>${c1Badge(k)}: ${c1Score(v,maxima[k])}</li>`).join("")}</ul>`}<p class="note c1-device-note">${c1DeviceNote()}</p></article>${review?c1Button(t("افتح الاختبار", "Открыть экзамен"),"exam"):c1State().lastProduction?c1Button(t("راجع آخر إجابة مفتوحة", "Последний открытый ответ"),"exam-readback"):""}${c1Button(t("العودة إلى المراجعة والاختبار", "К повторению и экзамену"),"final","outline")}`);
}
function c1FinishRun() {
  const r=c1Run;
  if(r.questions.some((_,i)=>!r.records[i]?.checked))return;
  const scores={read:0,listen:0,use:0};
  /* C1 items are tagged read, listen, use and lang; the score has three
     buckets, so lang is scored with the language bucket. Counting it as its
     own key made the total NaN and the result screen print "ليس رقمًا". */
  const c1Bucket = (k) => (k === "listen" ? "listen" : k === "read" ? "read" : "use");
  r.questions.forEach((q,i)=>{if(r.records[i].pick===(q.answerIndex??0))scores[c1Bucket(q.kind)]++;});
  const total=Object.values(scores).reduce((a,b)=>a+b,0);
  r.result={scores,total,max:r.questions.length,mode:r.mode,passed:(r.mode==="exam"||r.mode==="test")&&window.LISAN_MARKS.markPassed(total,r.questions.length)};
  if(r.mode==="review")c1State().review=true;
  else if(r.mode==="test"){
    const all=c1State().tests??{};
    const old=all[c1Unit().id];
    if(!old||(r.result.passed&&!old.passed)||(old.passed===r.result.passed&&r.result.total>=old.total))
      c1State().tests={...all,[c1Unit().id]:{total:r.result.total,max:r.result.max,passed:r.result.passed,date:new Date().toISOString().slice(0,10)}};
    a1save(); return c1Go("score");
  }
  else {
    const prior=c1State().best;
    if(!prior||(r.result.passed&&!prior.passed)||(r.result.passed===prior.passed&&r.result.total>=prior.total))c1State().best=r.result;
    c1State().lastProduction={...c1ExamPending()};
    c1State().attempts=(c1State().attempts??0)+1;
    c1NewAttempt();
  }
  a1save(); c1Go("score");
}
function c1StopMedia() {
  c1MicOwner++;
  clearTimeout(c1MicTimer);
  if(c1Mic&&c1Mic.state!=="inactive")c1Mic.stop();
  c1Mic?.stream.getTracks().forEach((tr)=>tr.stop());
  c1Mic=null;
  if(c1MicURL)URL.revokeObjectURL(c1MicURL);
  c1MicURL="";
}
function c1StopPlayback() {
  mount.querySelectorAll('.c1-page audio').forEach((a)=>{ if(!a.paused)a.pause(); });
}
function c1Go(next, move=true) {
  if(move)c1StopPlayback();
  const dest=`c1-${next}`;
  if(stage!==dest && ["c1-write","c1-exam-production","c1-exam-readback"].includes(stage))c1StopMedia();
  a1stop(); stage=dest; render({move});
}
async function c1Record() {
  if(c1Mic?.state==="recording")return;
  c1StopMedia();
  const owner=c1MicOwner;
  const startStage=stage;
  let stream;
  try {
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw Error("unsupported");
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(owner!==c1MicOwner||stage!==startStage){stream.getTracks().forEach((tr)=>tr.stop());return;}
    const rec=new MediaRecorder(stream), buffers=[];
    rec.addEventListener("dataavailable",(evt)=>{if(evt.data.size)buffers.push(evt.data);});
    rec.addEventListener("stop",()=>{
      stream.getTracks().forEach((tr)=>tr.stop());
      clearTimeout(c1MicTimer);
      if(owner!==c1MicOwner||stage!==startStage)return;
      c1Mic=null;
      if(buffers.length)c1MicURL=URL.createObjectURL(new Blob(buffers,{type:rec.mimeType}));
      render();
    });
    rec.addEventListener("error",()=>{if(owner===c1MicOwner){c1StopMedia();render();}});
    c1Mic=rec;rec.start();c1MicTimer=setTimeout(()=>{if(rec.state==="recording")rec.stop();},90000);
    render();
    document.querySelector("#c1-mic-note").textContent=t("التسجيل جارٍ. الحدّ الأقصى ٩٠ ثانية.", "Идёт запись. Не более 90 секунд.");
  } catch {
    stream?.getTracks().forEach((tr)=>tr.stop());
    if(owner===c1MicOwner&&stage===startStage) {
      c1Mic=null;
      document.querySelector("#c1-mic-note").textContent=t("لم يُفتح الميكروفون. يمكنك الإجابة بصوتك دون تسجيل.", "Микрофон недоступен. Можно ответить вслух без записи.");
    }
  }
}
function c1OpenLesson(l) {
  c1UnitId=l.unit;
  c1LessonId=l.id;
  c1ListeningText=false;
  c1RuleUnit=l.unit;
  c1RulePick=null;
  c1Run=null;
  c1Go("lesson");
}
function c1Up() {
  return ({"c1-map":"course-levels","c1-unit":"c1-map","c1-vocab":"c1-map","c1-book":"c1-map","c1-progress":"c1-map","c1-lesson":"c1-unit","c1-dialogue":"c1-lesson","c1-practice":c1Run?.mode==="exam"?"c1-exam":c1Run?.mode==="review"?"c1-final":c1Run?.mode==="test"?"c1-unit":"c1-dialogue","c1-write":"c1-practice","c1-result":"c1-unit","c1-final":"c1-map","c1-exam":"c1-final","c1-confirm":"c1-practice","c1-score":c1Run?.mode==="test"?"c1-unit":"c1-final","c1-exam-production":"c1-practice","c1-exam-readback":"c1-score","c1-rule":c1RuleBack})[stage]??null;
}
function c1UpLabel(dest) {
  if(dest==="c1-map")return t("العودة إلى قائمة الوحدات", "Ко всем модулям");
  if(dest==="c1-dialogue")return t("العودة إلى الاستماع والقراءة", "К аудированию и чтению");
  if(dest==="c1-lesson")return t("العودة إلى الدرس", "К уроку");
  if(dest==="c1-practice")return t("العودة إلى الأسئلة", "К заданиям");
  if(dest==="c1-exam")return t("العودة إلى الاختبار", "К экзамену");
  if(dest==="c1-final")return t("العودة إلى المراجعة والاختبار", "К повторению и экзамену");
  if(dest==="c1-score")return t("العودة إلى النتيجة", "К результатам");
  if(dest==="c1-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c1-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c1-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c1-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c1-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c1-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c1-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c1-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="c1-rule")return t("العودة إلى القاعدة", "К правилу");
  if(dest==="c1-unit")return t("العودة إلى الوحدة", "К модулю");
  return null;
}
function c1Back() {
  const dest=c1Up();
  if(!dest)return;
  c1StopPlayback();
  if(["c1-write","c1-exam-production","c1-exam-readback"].includes(stage))c1StopMedia();
  if(stage==="c1-practice"||stage==="c1-confirm")c1RunSave();
  if(stage==="c1-exam")c1Restart=false;
  a1stop();stage=dest;render({move:true});
}
function c1Action(action) {
  const a=action.slice(3),r=c1Run;
  if(a==="map"&&stage==="course-levels")return c1Go("map");
  if(stage==="course-levels")return;
  if(a.startsWith("word-")&&["c1-lesson","c1-vocab"].includes(stage)){
    const id=a.slice(5);
    if(!/^(ru|ar)-c1-\d{2}-[1-4]-v[1-4]$/.test(id)||!c1HasSound(id))return;
    const audio=mount.querySelector(`audio[data-c1-id="${id}"]`);
    if(!audio)return;
    if(!audio.paused){audio.pause();return;}
    audio.currentTime=0;
    return audio.play().catch(()=>{
      const live=mount.querySelector(`button[data-action="c1-word-${id}"]`);
      if(live)live.setAttribute("aria-pressed","false");
      announcer.textContent=t("تعذّر تشغيل التسجيل.", "Не удалось воспроизвести запись.");
    });
  }
  const rl=/^rule-(\d+)$/.exec(a);
  if(rl&&["c1-unit","c1-book"].includes(stage)){
    const u=c1Units()[Number(rl[1])-1];
    if(!u?.rule)return;
    if(stage==="c1-unit"&&u.id!==c1UnitId)return;
    if(!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    c1RuleUnit=u.id;c1RuleBack=stage;c1RulePick=null;return c1Go("rule");
  }
  const rp=/^rulepick-([0-2])$/.exec(a);
  if(rp&&["c1-rule","c1-lesson"].includes(stage)){
    const u=c1Units()[c1RuleUnit-1];
    if(!u?.rule)return;
    c1RulePick=Number(rp[1]);
    if(c1RulePick===c1RuleCorrect(u.rule.check,u.id+1)){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    return render({focus:a});
  }
  const rl=/^rule-(\d+)$/.exec(a);
  if(rl&&["c1-unit","c1-book"].includes(stage)){
    const u=c1Units()[Number(rl[1])-1];
    if(!u?.rule)return;
    if(stage==="c1-unit"&&u.id!==c1UnitId)return;
    if(!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    c1RuleUnit=u.id;c1RuleBack=stage;c1RulePick=null;return c1Go("rule");
  }
  const rp=/^rulepick-([0-2])$/.exec(a);
  if(rp&&["c1-rule","c1-lesson"].includes(stage)){
    const u=c1Units()[c1RuleUnit-1];
    if(!u?.rule)return;
    c1RulePick=Number(rp[1]);
    if(c1RulePick===c1RuleCorrect(u.rule.check,u.id+1)){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    return render({focus:a});
  }
  const rl=/^rule-(\d+)$/.exec(a);
  if(rl&&["c1-unit","c1-book"].includes(stage)){
    const u=c1Units()[Number(rl[1])-1];
    if(!u?.rule)return;
    if(stage==="c1-unit"&&u.id!==c1UnitId)return;
    if(!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    c1RuleUnit=u.id;c1RuleBack=stage;c1RulePick=null;return c1Go("rule");
  }
  const rp=/^rulepick-([0-2])$/.exec(a);
  if(rp&&["c1-rule","c1-lesson"].includes(stage)){
    const u=c1Units()[c1RuleUnit-1];
    if(!u?.rule)return;
    c1RulePick=Number(rp[1]);
    if(c1RulePick===c1RuleCorrect(u.rule.check,u.id+1)){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    return render({focus:a});
  }
  const rl=/^rule-(\d+)$/.exec(a);
  if(rl&&["c1-unit","c1-book"].includes(stage)){
    const u=c1Units()[Number(rl[1])-1];
    if(!u?.rule)return;
    if(stage==="c1-unit"&&u.id!==c1UnitId)return;
    if(!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    c1RuleUnit=u.id;c1RuleBack=stage;c1RulePick=null;return c1Go("rule");
  }
  const rp=/^rulepick-([0-2])$/.exec(a);
  if(rp&&["c1-rule","c1-lesson"].includes(stage)){
    const u=c1Units()[c1RuleUnit-1];
    if(!u?.rule)return;
    c1RulePick=Number(rp[1]);
    if(c1RulePick===c1RuleCorrect(u.rule.check,u.id+1)){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    return render({focus:a});
  }
  const rl=/^rule-(\d+)$/.exec(a);
  if(rl&&["c1-unit","c1-book"].includes(stage)){
    const u=c1Units()[Number(rl[1])-1];
    if(!u?.rule)return;
    if(stage==="c1-unit"&&u.id!==c1UnitId)return;
    if(!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    c1RuleUnit=u.id;c1RuleBack=stage;c1RulePick=null;return c1Go("rule");
  }
  const rp=/^rulepick-([0-2])$/.exec(a);
  if(rp&&["c1-rule","c1-lesson"].includes(stage)){
    const u=c1Units()[c1RuleUnit-1];
    if(!u?.rule)return;
    c1RulePick=Number(rp[1]);
    if(c1RulePick===c1RuleCorrect(u.rule.check,u.id+1)){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
    return render({focus:a});
  }
  const m=/^(unit|lesson|book|pick|edit)-(\d+)(?:-(\d+))?$/.exec(a);
  if(m){
    const i=Number(m[2]);
    if(m[1]==="unit"&&c1Units()[i-1]?.lessons.length){c1UnitId=i;return c1Go("unit");}
    if(m[1]==="lesson"&&c1Unit().lessons[i])return c1OpenLesson(c1Unit().lessons[i]);
    if(m[1]==="book"&&c1Units()[i-1]?.lessons[Number(m[3])])return c1OpenLesson(c1Units()[i-1].lessons[Number(m[3])]);
    if(m[1]==="pick"&&stage==="c1-practice"&&i<3&&!r.records[r.i]?.checked){r.records[r.i]={pick:i,checked:false};c1RunSave();
      mount.querySelectorAll('[data-action^="c1-pick-"]').forEach((el)=>el.setAttribute("aria-pressed", String(el.dataset.action===action)));
      const go=mount.querySelector('[data-action="c1-task-check"]');
      if(go)go.disabled=r.questions[r.i].kind==="listen"&&c1HasSound(r.questions[r.i].clip)&&!r.heard.has(r.i);
      return;}
    if(m[1]==="edit"&&stage==="c1-confirm"&&r.mode==="exam"&&r.questions[i]){r.i=i;r.returnConfirm=true;r.records[i]={pick:r.records[i]?.pick,checked:false};c1RunSave();return c1Go("practice");}
    return;
  }
  if(a==="test"&&stage==="c1-unit"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-retry"&&stage==="c1-score"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-back"&&stage==="c1-score")return c1Go("unit");
  if(a==="test"&&stage==="c1-unit"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-retry"&&stage==="c1-score"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-back"&&stage==="c1-score")return c1Go("unit");
  if(a==="test"&&stage==="c1-unit"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-retry"&&stage==="c1-score"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-back"&&stage==="c1-score")return c1Go("unit");
  if(a==="test"&&stage==="c1-unit"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-retry"&&stage==="c1-score"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-back"&&stage==="c1-score")return c1Go("unit");
  if(a==="test"&&stage==="c1-unit"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-retry"&&stage==="c1-score"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-back"&&stage==="c1-score")return c1Go("unit");
  if(a==="resume"&&c1First())return c1OpenLesson(c1First());
  if(["vocab","book","progress","final"].includes(a))return c1Go(a);
  if(a==="dialogue"&&stage==="c1-lesson")return c1Go("dialogue");
  if(a==="transcript"&&stage==="c1-dialogue"){c1ListeningText=!c1ListeningText;return render();}
  if(a==="practice"&&stage==="c1-dialogue"){c1Fresh("lesson",true);return c1Go("practice");}
  if(a==="review"&&c1RunQuestions("review").length>0){c1Fresh("review");return c1Go("practice");}
  if(a==="exam"&&c1State().review&&c1Track().exam){c1Restart=false;return c1Go("exam");}
  if(a==="exam-start"&&stage==="c1-exam"&&c1Track().exam){c1Fresh("exam",true);return c1Go("practice");}
  if(stage==="c1-exam"&&["exam-restart","exam-cancel","exam-clear"].includes(a)){
    if(a==="exam-clear"&&c1Restart){c1NewAttempt(); a1save();}
    c1Restart=a==="exam-restart";return render();
  }
  if(a==="task-check"&&stage==="c1-practice"){
    const q=r.questions[r.i], item=r.records[r.i];
    if(!item||!Number.isInteger(item.pick)||item.checked||(q.kind==="listen"&&c1HasSound(q.clip)&&!r.heard.has(r.i)))return;
    item.checked=true;c1RunSave();return render({focus:"c1-task-next"});
  }
  if(a==="task-next"&&stage==="c1-practice"&&r.records[r.i]?.checked){
    if(r.mode==="exam"&&r.returnConfirm){r.returnConfirm=false;return c1Go("confirm");}
    if(r.i<r.questions.length-1){r.i++;c1RunSave();return c1Go("practice");}
    if(r.mode==="exam")return c1Go("exam-production");
    if(r.mode==="review"||r.mode==="test")return c1FinishRun();
    return c1Go("write");
  }
  if(a==="submit"&&stage==="c1-confirm"&&r?.mode==="exam"&&c1ExamPending().text.trim()&&c1ExamPending().oral)return c1FinishRun();
  if(a==="last-score"&&c1State().best){c1Run=null;return c1Go("score");}
  if(a==="exam-readback"&&stage==="c1-score"&&c1State().lastProduction)return c1Go("exam-readback");
  if(a==="score"&&stage==="c1-exam-readback")return c1Go("score");
  if(a==="exam-open-edit"&&stage==="c1-confirm")return c1Go("exam-production");
  if(["c1-write","c1-exam-production","c1-exam-readback"].includes(stage)){
    const exam=stage==="c1-exam-production";
    const p=exam?c1ExamPending():c1LessonState();
    if(a==="exam-open-done"&&exam&&p.text.trim()&&p.oral)return c1Go("confirm");
    if(a==="follow-up"&&!p.turn){const i=exam?(c1State().attempts??0):Number(c1LessonId.match(/\d$/)?.[0])||1;p.turn=1+(i%2);a1save();return render();}
    if(a==="record")return c1Record();
    if(a==="stop"&&c1Mic?.state==="recording")return c1Mic.stop();
    if(a==="finish"&&!exam&&p.text.trim()&&p.oral&&r?.mode==="lesson"&&r.questions.every((_,i)=>r.records[i]?.checked)){
      p.score=r.records.filter((x,i)=>x.pick===(r.questions[i].answerIndex??0)).length;p.max=r.questions.length;p.complete=true;delete p.quiz;a1save();return c1Go("result");
    }
  }
}
function c1Events() {
  mount.addEventListener("play",(event)=>{
    const current=event.target;
    if(!current.closest(".c1-page"))return;
    mount.querySelectorAll('.c1-page audio').forEach((a)=>{if(a!==current&&!a.paused)a.pause();});
    if(current.classList.contains("c1-inline"))mount.querySelector(`button[data-action="c1-word-${current.dataset.c1Id}"]`)?.setAttribute("aria-pressed","true");
  },true);
  function clearWord(event){
    if(event.target.classList.contains("c1-inline"))mount.querySelector(`button[data-action="c1-word-${event.target.dataset.c1Id}"]`)?.setAttribute("aria-pressed","false");
  }
  mount.addEventListener("pause",clearWord,true);
  mount.addEventListener("ended",(event)=>{
    clearWord(event);
    if(stage!=="c1-practice"||!c1Run||event.target.dataset.c1Id!==c1Run.questions[c1Run.i]?.clip)return;
    c1Run.heard.add(c1Run.i);c1RunSave();
    const status=document.querySelector("#c1-task-status"); if(status)status.textContent="";
    const go=document.querySelector('[data-action="c1-task-check"]');if(go)go.disabled=!Number.isInteger(c1Run.records[c1Run.i]?.pick);
  },true);
  mount.addEventListener("input",(event)=>{
    if(!["c1-write","c1-exam-production"].includes(stage))return;
    const p=stage==="c1-write"?c1LessonState():c1ExamPending();
    if(event.target.id==="c1-writing"){
      const previous=p.text;
      p.text=event.target.value.slice(0,2200);
      const status=mount.querySelector("#c1-storage-note");
      if(p.text.length>previous.length&&c1StudySize()>56000){
        p.text=previous;event.target.value=previous;
        status.textContent=t("مساحة حفظ الإجابات ممتلئة. يمكنك تفريغ جواب كتابيّ سابق لتوفير مساحة.", "Память ответов заполнена. Чтобы освободить место, можно удалить один из прежних письменных ответов.");
      } else status.textContent=c1DeviceNote();
    }
    else if(event.target.id==="c1-oral-check")p.oral=!!event.target.checked;
    else return;
    const finish=document.querySelector('[data-action="c1-finish"], [data-action="c1-exam-open-done"]');if(finish)finish.disabled=!p.text.trim()||!p.oral;
    a1save();
  });
  window.addEventListener("pagehide",c1StopMedia);
}
const c1Views={"c1-map":c1Map,"c1-unit":c1UnitView,"c1-vocab":c1Vocab,"c1-book":c1Book,"c1-progress":c1Progress,"c1-lesson":c1LessonView,"c1-dialogue":c1Dialogue,"c1-practice":c1PracticeView,"c1-write":()=>c1Production("lesson"),"c1-result":c1LessonResult,"c1-final":c1Final,"c1-exam":c1Exam,"c1-confirm":c1Confirm,"c1-score":c1ScoreView,"c1-exam-production":()=>c1Production("exam"),"c1-exam-readback":()=>c1Production("exam-readback"),"c1-rule":c1RuleView};
