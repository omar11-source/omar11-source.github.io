"use strict";
// LISAN C1, installed as an additive course module. No networking or speech scoring.
const c1Content = JSON.parse(document.querySelector("#c1-content").textContent);
const c1Audio = JSON.parse(document.querySelector("#c1-audio").textContent);
let c1UnitId = 1;
let c1LessonId = "";
let c1ListeningText = false;
let c1Run = null;
/* Why the submit refused, shown on the confirmation screen. Empty means the last
   press was not refused. */
let c1SubmitNote = "";
let c1Restart = false;
let c1Mic = null;
let c1MicURL = "";
let c1MicOwner = 0;
let c1MicTimer = null;
let c1RuleUnit = 1;
let c1RuleBack = "c1-unit";
let c1RulePick = null;

const c1Track = () => c1Content.tracks[target];
const c1Units = () => c1Track().units;
const c1Unit = () => c1Units()[c1UnitId - 1];
const c1Lesson = () => c1Unit().lessons.find((item) => item.id === c1LessonId);
const c1State = () => (a1state[target].c1StudyV1 ??= { lessons: {}, review: false });
/* The exam's scored halves: ten typed writing items and one graded speaking
   task, so the paper is 40 + 10 + 10 = 60 with the pass at half of it. The open
   production task (exam.w) stays as ungraded production. */
const c1WriteBank = () => {
  const node = document.querySelector("#c1-exam-writing");
  const d = node ? JSON.parse(node.textContent) : {};
  const list = Array.isArray(d[target]) ? d[target] : [];
  return list.map((q) => ({ ...q, p: q.p || q.prompt || "", answers: q.answers || [] }));
};
const c1SpeakingOn = () => true;
const C1_SPEAK = () => ({
  prompt: t(
    "قارن بين نصّين عن الواقعة نفسها: تقرير رسميّ، ورسالة من الطرف الثاني. بيّن ما يقوله كلّ منهما، وأين يتعارضان، وعلى أيّهما يمكن الاستناد في القرار، ولماذا.",
    "Сравните два текста об одном и том же: официальный отчёт и письмо второй стороны. Скажите, что сказано в каждом, где они расходятся, на какое из них можно ссылаться при решении и почему.",
  ),
  /* The stems are what the learner will actually say, so they follow the
     language being spoken; the prompt and the follow-up are instructions and
     stay in the learner's language. */
  moves: t(
    ["В отчёте сказано…", "В письме сказано…", "Они расходятся в…", "Я опираюсь на…"],
    ["يَقُولُ التَّقْرِيرُ…", "وَتَقُولُ الرِّسَالَةُ…", "يَتَعَارَضَانِ فِي…", "أَعْتَمِدُ عَلَى…"],
  ),
  follow: t(
    "وأيّهما كنت ستطلب أوّلًا لو كان القرار بيدك؟",
    "А какой из двух вы запросили бы первым, если бы решение было за вами?",
  ),
});
const c1FullMax = (objective) =>
  (Number(objective) || 0) + (c1WriteBank().length ? 10 : 0) + (c1SpeakingOn() ? 10 : 0);
let c1WriteRun = null,
  c1SpeakRun = null;
const c1LessonState = (lesson = c1Lesson()) =>
  (c1State().lessons[lesson.id] ??= { complete: false, text: "", oral: false, turn: 0 });
const c1FinalId = () => c1Units().length + 1;
const c1Count = (u) => u.lessons.filter((l) => c1State().lessons[l.id]?.complete).length;
const c1Text = (text, cls = "") => `<p class="${cls}" dir="${studyDir()}" lang="${target}">${e(text)}</p>`;
const c1Button = (label, action, kind = "primary", disabled = false, reason = "") =>
  officialAction(label, `c1-${action}`, "arrow", kind, disabled, reason);
const c1Wrap = (html, extra = "") => `<section class="a1-page stack b1-page c1-page ${/exam/.test(String(stage)) || (typeof c1Run !== "undefined" && c1Run && c1Run.mode === "exam") ? "exam-page" : ""} ${extra}">${c1Content.fixture?'<p class="c1-fixture-marker" dir="ltr">AUDIO QA BUILD. NOT A RELEASE.</p>':""}<p class="c1-local-notice" dir="${uiDir()}">${e(t("تقدّم C1 محفوظ في حسابك ويتزامن بين أجهزتك.", "Прогресс C1 сохраняется в вашем аккаунте и синхронизируется между устройствами."))}</p>${html}</section>`;

/* Post-answer explanation card. `why` is the authored explanation and is never
   used as the pre-answer clue: that is `hint`. */
/* The pre-answer clue is `hint`; `why` is the post-answer explanation and is
   only used as a clue where no hint has been authored yet. */
/* Authored post-answer explanations, keyed by lesson and question index. */
const C1_WHY = (() => {
  try {
    return JSON.parse(document.querySelector("#c1-why").textContent);
  } catch (err) {
    return {};
  }
})();
const c1WhyTextOf = (w) => (typeof w === "string" ? w : w && typeof w === "object" ? w[target] || w.ar || w.ru || "" : "");
/* An authored «ليش؟» text belongs to one audience. The learner's language here
   is Russian on the Arabic track and Arabic on the Russian track; a card written
   in the other language is withheld rather than shown wrong. */
const whyScriptOkC1 = (text) => {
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
const c1WhyCardOf = (q) => {
  const authored = q && q.whyKey ? C1_WHY[q.whyKey] : "";
  const text = authored || c1WhyTextOf(q && q.why);
  if (!text || !whyScriptOkC1(text)) return "";
  return `<details class="a1-why"><summary class="a1-why-chip">${t("ليش؟", "Почему?")}</summary><div class="a1-why-card" role="note"><span class="a1-why-tag">${t("السبب", "Почему так")}</span><p>${a2BiText(text)}</p></div></details>`;
};
/* A row label may carry <bdi> around a number so the digits keep their order
   in the Arabic UI. Everything else is still escaped: only those two tags are
   let through, and the row used to print them as literal text. */
const c1RowText = (s) =>
  e(String(s)).replace(/&lt;bdi&gt;/g, "<bdi>").replace(/&lt;\/bdi&gt;/g, "</bdi>");
const c1Row = (title, detail, action, done = false, locked = false) =>
  `<button type="button" class="outline row path-row${done ? " complete" : ""}" data-action="c1-${e(action)}"${locked ? " disabled" : ""}><span class="path-node">${officialIcon(done ? "check" : locked ? "lock" : "book")}</span><span class="path-text fill">${c1RowText(title)}<small>${c1RowText(detail)}</small></span>${locked ? "" : officialArrow()}</button>`;
const c1Label = () => levelCaption("C1");
/* The full rule book, reachable from the level page, exactly like A1/A2/B1/B2. */
const c1GrammarEntry = () => levelBookEntry("C1");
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

/* Listening is a property of the CLIP, not of the question: several exam
   items share one recording, and keyed by item index each demanded its own
   full replay before its check would enable. */
const c1HeardKey=(q,i)=>(q&&q.clip&&c1HasSound(q.clip))?"c:"+q.clip:"i:"+i;
const c1AudioView = (id, label, compact = false) => c1HasSound(id)
  /* One player, the app's own: the wide variant was a raw browser <audio controls>,
     which drew its own chrome and Latin digits in the middle of the Arabic page. */
  ? `<button type="button" class="outline b1-audio" data-action="c1-word-${e(id)}" aria-label="${e(label)}" aria-pressed="false">${officialIcon("speaker")}${t("اسمع", "Слушать")}</button><audio class="c1-inline" hidden preload="metadata" src="${e(c1Audio[id])}" data-c1-id="${e(id)}"></audio>`
  : compact ? "" : `<p class="note" role="status">${t("التسجيل غير جاهز في هذه المعاينة.", "В демонстрационной версии запись ещё не готова.")}</p>`;
const c1Badge = (k) => ({read:t("القراءة", "Чтение"), listen:t("الاستماع", "Аудирование"), use:t("اللغة", "Языковые средства")} [k]);
const c1Score = (n,d,out) => `<bdi dir="${uiDir()}">${t(`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} من ${intl(out||d)}`,`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} из ${intl(out||d)}`)}</bdi>`;

function c1LevelCard() {
  return c1Row(c1Label(), t("افتح وحدات C1", "Открыть модули C1"), "map", !!a1state[target].c1StudyV1?.best?.passed);
}
function c1Map() {
  const first = c1First();
  const preview = c1Content.complete || c1Content.fixture ? "" : `<p class="note c1-preview" role="status">${t("قيد البناء. هذه معاينة للتصميم والمحتوى وليست إصدارًا كاملًا.", "Рабочая версия: показ структуры и материалов, не готовый выпуск.")}</p>`;
  return c1Wrap(`${a2Top(c1Label(),t("وحدات التقدّم", `Модули уровня «${levelName("C1")}»`),t("تدرّب على شرح رأيك، ومقارنة الأدلة، والتصرّف باللغة في مواقف جديدة.", "Объясняйте свою позицию, сравнивайте аргументы и применяйте язык в новых ситуациях."))}${preview}<div class="b1-links level-tools">${button(t("دفتر القواعد", "Тетрадь правил"), levelBookAction("C1"), "outline")}${c1Button(t("مفردات المستوى", "Словарь уровня"),"vocab","outline")}${c1Button(t("التقدّم", "Прогресс"),"progress","outline")}</div>${first ? c1Button(t("تابع التعلّم", "Продолжить обучение"),"resume") : ""}<div class="unit-path c1-flat-units">${c1Units().map((u)=>c1Row(`${intl(u.id)} · ${u.title}`,u.lessons.length ? t(`أُنجِز <bdi>${intl(c1Count(u))}</bdi> من <bdi>${intl(u.lessons.length)}</bdi>`, `Завершено ${intl(c1Count(u))} из ${intl(u.lessons.length)}`) : t("قيد الإعداد", "В разработке"),`unit-${u.id}`,!!u.lessons.length&&c1Count(u)===u.lessons.length,!u.lessons.length)).join("")}${c1Row(`${intl(c1FinalId())} · ${c1FinalName()}`,c1Content.complete?t("مراجعة ثم أسئلة في مواقف جديدة", "Повторение и задания в новых ситуациях"):t("المراجعة متاحة؛ الاختبار قيد الإعداد", "Повторение доступно, экзамен в разработке"),"final",!!c1State().best?.passed)}</div>`);
}
function c1UnitView() {
  const u=c1Unit();
  const last=(c1State().tests??{})[u.id];
  const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST);
  return c1Wrap(`${a2Top(`${c1Label()} · ${intl(u.id)}`,u.title)}${bar(c1Count(u),u.lessons.length)}${u.rule?ruleNotice(t("هذه الوحدة فيها قاعدة", "В этом модуле есть правило"),u.rule.title,`c1-rule-${u.id}`):""}<div class="unit-path">${u.lessons.map((l,i)=>c1Row(`${intl(i+1)} · ${l.title}`,l.goal,`lesson-${i}`,!!c1State().lessons[l.id]?.complete)).join("")}</div><section class="panel stack"><b>${t("اختبار الوحدة","Проверка модуля")}</b><p class="note muted">${t(`عشرون سؤالًا، والنجاح من نصفها: ${intl(half)} من ${intl(window.LISAN_MARKS.MARK_TEST)}، ثم مهمة تطبيقية قصيرة. لا حدّ زمنيّ.`,`Двадцать заданий, для зачёта половина: ${intl(half)} из ${intl(window.LISAN_MARKS.MARK_TEST)}, затем короткое практическое задание. Без таймера.`)}</p>${last?`<p class="note">${last.passed?t("أفضل نتيجة:","Лучший результат:"):t("آخر نتيجة:","Последний результат:")} ${t(`${intl(last.total)} من ${intl(last.max)}`,`${intl(last.total)} из ${intl(last.max)}`)}</p>`:""}${c1Button(unitTestOpen(c1Count(u)===u.lessons.length)?t("ابدأ اختبار الوحدة","Начать проверку модуля"):t("يتاح بعد دروس الوحدة","Откроется после уроков модуля"),"test","primary",!unitTestOpen(c1Count(u)===u.lessons.length))}${listNextUnitCard({level:"C1",units:c1Units(),id:u.id,tail:{id:c1FinalId(),title:c1FinalName(),desc:t("مراجعة ثم أسئلة في مواقف جديدة","Повторение и задания в новых ситуациях"),action:"c1-final"},nextLevel:"C2"})}</section>`);
}
const c1RuleOptions = (q, seed) => {
  const n = seed % q.options.length;
  return q.options.slice(n).concat(q.options.slice(0, n));
};
const c1RuleCorrect = (q, seed) => (q.options.length + (q.answerIndex ?? 0) - (seed % q.options.length)) % q.options.length;
function c1RuleChoices(q, seed) {
  const opts = c1RuleOptions(q, seed), correct = c1RuleCorrect(q, seed);
  return `<div class="stack b1-choices">${opts.map((s, i) => `<button type="button" class="outline b1-choice" data-action="c1-rulepick-${i}" aria-pressed="${c1RulePick === i}">${b1Phrase(s)}</button>`).join("")}</div>${c1RulePick === null ? "" : `<div class="panel a1-feedback ${c1RulePick === correct ? "good" : "retry"}" role="status"><span class="official-node">${officialIcon(c1RulePick === correct ? "check" : "review")}</span><div><b>${c1RulePick === correct ? t("صحيح.", "Верно.") : t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</b>${c1RulePick === correct ? "" : `<p class="note">${t("الإجابة الصحيحة:", "Правильный ответ:")} ${e(opts[correct])}</p>`}</div></div>`}`;
}
function c1RuleCard(u) {
  const r = u.rule;
  if (!r) return "";
  return `<details class="panel stack b1-rule-card c1-rule-card"><summary>${e(r.title || t("لنفهم القاعدة", "Разберёмся с правилом"))}</summary><p class="note muted">${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</p><p class="note muted">${t("في بداية الدرس، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В начале урока посмотрите пример и прочитайте короткое правило.")}</p>${c1Text(r.example,"b1-passage")}<p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${dirPrompt(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</details>`;
}
function c1RuleView() {
  const u = c1Units()[c1RuleUnit - 1], r = u.rule;
  if (!r) return c1Map();
  return c1Wrap(`${a2Top(t("القاعدة", "Правило"), r.title, u.title)}<article class="panel stack"><h2>${t("لاحظ المثال", "Посмотрите на пример")}</h2>${c1Text(r.example,"b1-passage")}<p>${e(r.gloss)}</p></article><article class="panel stack"><h2>${t("القاعدة ببساطة", "Простое правило")}</h2><p>${e(r.rule)}</p></article><article class="panel stack"><h2>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h2><p>${e(r.trap)}</p></article><article class="panel stack"><h2>${t("جرّب الآن", "Попробуйте")}</h2><p>${dirPrompt(r.check.prompt)}</p>${c1RuleChoices(r.check, u.id + 1)}</article>`);
}
function c1GlossaryRows(l) {
  return l.v.map(([term,gloss],i)=>`<li>${c1Text(term,"study-word")}<span class="note muted">${e(gloss)}</span>${c1AudioView(l.vAudio[i],t(`استمع إلى نطق: ${term}`, `Прослушать: ${term}`),true)}</li>`).join("");
}
function c1Vocab() {
  const sections=c1Units().filter((u)=>u.lessons.some((l)=>l.v.length)).map((u)=>`<details class="panel stack"><summary>${e(`${intl(u.id)} · ${u.title}`)}</summary><ul class="b1-vocab">${u.lessons.map(c1GlossaryRows).join("")}</ul></details>`);
  return c1Wrap(`${a2Top(c1Label(),t("مفردات المستوى", "Словарь уровня"),t("هنا الكلمات والعبارات الجديدة في C1.", "Здесь только новые слова и выражения C1."))}${sections.join("")}`);
}
function c1Book() {
  return c1Wrap(`${a2Top(c1Label(),t("دفتر القواعد", "Тетрадь правил"))}${c1Units().filter((u)=>u.lessons.length).map((u)=>`<article class="panel stack"><h2>${e(u.title)}</h2>${u.rule?c1Row(t("لنفهم القاعدة", "Разберёмся с правилом"),u.rule.title,`c1-rule-${u.id}`,!!c1State().rules?.[u.id]):""}${u.lessons.map((l,i)=>c1Row(l.title,l.goal,`book-${u.id}-${i}`)).join("")}</article>`).join("")}`);
}
function c1Progress() {
  const n=c1Units().reduce((a,u)=>a+c1Count(u),0);
  const max=c1Units().reduce((a,u)=>a+u.lessons.length,0);
  return c1Wrap(`${a2Top(c1Label(),t("تقدّمك", "Ваш прогресс"),c1DeviceNote())}<article class="panel stack"><h2>${t("الدروس التي أنهيتها", "Завершённые уроки")}</h2>${bar(n,max)}<p>${c1Score(n,max)}</p><p>${c1State().review?t("أنهيت المراجعة.", "Повторение завершено."):t("المراجعة لم تكتمل بعد.", "Повторение ещё не завершено.")}</p></article>${c1State().best?c1Button(t("نتيجة الاختبار", "Результат экзамена"),"last-score","outline"):""}`);
}
/* The model mixes Russian sentences with short Arabic glosses. a2BiText
   isolates the quoted runs; the bare runs are isolated here as well, each in
   its own direction, or the punctuation between them lands on the wrong side
   inside a single paragraph. */
function c1BiRuns(s) {
  const AR = /(?:\s*[\u2014\u2013]\s*)?[\u0600-\u06ff][\u0600-\u06ff\s\u060c\u061b\u061f\u0640.,!?]*[\u0600-\u06ff\u060c\u061b\u061f.,!?]?/g;
  const RU = /(?:\s*[\u2014\u2013]\s*)?[\u0400-\u04ff][\u0400-\u04ff\s\u0301.,;:!?\u2014\u2013-]*[\u0400-\u04ff.,;:!?\u2014\u2013-]?/g;
  return a2BiText(s)
    .split(/(<bdi[^>]*>[\s\S]*?<\/bdi>)/)
    .map((part, i) => {
      if (i % 2) return part;
      return part
        .replace(AR, (m) => `<bdi dir="rtl" lang="ar">${m}</bdi>`)
        .replace(RU, (m) => `<bdi dir="ltr" lang="ru">${m}</bdi>`);
    })
    .join("");
}
/* A quote and the Arabic gloss that explains it are one reading unit. Left in
   the flowing paragraph they break across lines and the gloss ends up hanging
   off the next quote, so each pair gets its own line. */
function c1BiModel(s) {
  const PAIR = /(?:\u0648)?«[^«»]+»\s*[\u2014\u2013-]\s*[\u0600-\u06ff][^«»]*?(?:[.\u061f!]|$)(?=\s|$)/g;
  const parts = [];
  let last = 0,
    m;
  while ((m = PAIR.exec(s))) {
    if (m.index > last) parts.push({ t: s.slice(last, m.index), pair: false });
    parts.push({ t: m[0], pair: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) parts.push({ t: s.slice(last), pair: false });
  return parts
    .map((p) => {
      if (!p.pair) return c1BiRuns(p.t);
      /* Keep the dash and its gloss on one line: the quote above them may wrap,
         the gloss never leaves its dash. */
      const cut = p.t.search(/[\u2014\u2013-]\s*[\u0600-\u06ff]/);
      if (cut < 0) return `<span class="bi-pair">${c1BiRuns(p.t)}</span>`;
      return `<span class="bi-pair">${c1BiRuns(p.t.slice(0, cut))}<span class="bi-gloss">${c1BiRuns(p.t.slice(cut))}</span></span>`;
    })
    .join("");
}
function c1LessonView() {
  const l=c1Lesson();
  const u=c1Unit();
  const firstLesson=u.lessons[0]?.id===l.id;
  if(firstLesson&&u.rule&&!c1State().rules?.[u.id]){c1State().rules={...(c1State().rules||{}),[u.id]:1};a1save();}
  return c1Wrap(`${firstLesson?c1RuleCard(u):""}${a1head(t("انظر واستمع", "Смотрите и слушайте"),l.title,l.goal)}<article class="panel a1-card stack"><h2>${l.unit === 12 ? t("خطة النموذج", "Структура варианта") : t("شرح قصير", "Короткое объяснение")}</h2>${c1Text(l.explanation,"u2-phrase")}${c1AudioView(`${l.id}-e`,t("استمع إلى الشرح", "Послушайте объяснение"))}<details><summary>${t("توضيح اختياري", "Дополнительное пояснение")}</summary><p>${e(l.hint)}</p></details></article><article class="panel a1-card stack"><h2>${t("نموذج تطبيقي", "Образец")}</h2><p class="u2-phrase" dir="${uiDir()}">${c1BiModel(l.model)}</p></article>${(l.v || []).length ? `<details class="panel lesson-vocab" open><summary>${t("مفردات الدرس", "Слова урока")}</summary><ul class="b1-vocab">${c1GlossaryRows(l)}</ul></details>` : ""}${c1Button(t("انتقل إلى الاستماع", "К аудированию"),"dialogue")}`);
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
  if(mode==="lesson") {
    /* An authored transfer item takes the last slot: a new situation for the
       lesson's rule, in place of the final generated question, so the lesson
       still carries ten marks. */
    const l=c1Lesson();
    /* The authored key is the question's own index in the lesson, so it is
       fixed before the transfer item takes the last slot. */
    const keyed=(l.q||[]).map((q,i)=>({...q,reading:l.reading,clip:`${c1LessonId}-l`,whyKey:`${l.id}|c${i}`})).filter((q)=>!q.retired);
    const base=keyed.filter((q)=>q.beat!=="transfer");
    const tr=keyed.find((q)=>q.beat==="transfer");
    if(tr&&base.length){
      /* The transfer item takes the last slot. It keeps only the clue written
         for it: the displaced question's clue was being carried over, and a
         hint written for a different question pointed at the wrong option. */
      base[base.length-1]={...tr,reading:l.reading,clip:`${c1LessonId}-l`,hint:tr.hint};
    }
    /* The lesson's own sentence, written by the learner: it counts like any
       other question, so the lesson's writing is marked, not just collected. */
    if(l.writeSentence&&l.writeSentence.prompt) base.push({kind:"write",prompt:l.writeSentence.prompt,answers:l.writeSentence.answers||[l.writeSentence.answer]});
    /* Six lessons list the same question twice - once authored, once in the
       question list - so the learner answered it twice in one run. The first
       occurrence stays. */
    const seen = new Set();
    return base.filter((q) => {
      const key = String(q.prompt || "").trim();
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  /* Review: one item per unit, taken from that unit's rule, so the review asks
     for the rule itself instead of repeating a lesson question. */
  if(mode==="review") return c1Units().map((u,i)=>{if(u.rule?.review)return {...u.rule.review,kind:"use",whyKey:`${target}-c1-${u.id}-rule|review`};const l=u.lessons[u.lessons.length-1];return {...l.q[(i*2)%l.q.length],reading:l.reading,clip:`${l.id}-l`};});
  return c1Track().exam?.items ?? [];
}
function c1Fresh(mode, restore=false) {
  const questions=c1RunQuestions(mode);
  const draft=restore ? (mode==="exam"?c1Draft():mode==="review"?c1State().reviewDraft:c1LessonState().quiz) : null;
  const usable=draft?.size===questions.length&&Array.isArray(draft.records);
  c1Run={mode,questions,i:usable?Math.min(Math.max(0,Number(draft.i)||0),questions.length-1):0,
    records:usable?draft.records.slice(0,questions.length):[], heard:new Set(usable&&Array.isArray(draft.heard)?draft.heard:[]), result:null};
}
function c1RunSave() {
  const r=c1Run;
  if(!r||r.mode==="test")return;
  /* The drill keeps its place like a lesson does: the lock note under the bar
     promises the learner carries on from here, and restarting at item one broke
     that promise on every re-entry. */
  const val={size:r.questions.length,i:r.i,records:r.records,heard:[...r.heard]};
  if(r.mode==="exam") c1State().examDraft=val;
  else if(r.mode==="review") c1State().reviewDraft=val;
  else c1LessonState().quiz=val;
  a1save();
}

/* The lesson's own sentence, translated and written by the learner. It is the
   last question of the lesson and it counts like the others: three tries, the
   first correct answer scores, and a spent third try scores zero. */
function c1WriteView(){
  const r=c1Run,q=r.questions[r.i],old=r.records[r.i]??{};
  const tries=old.tries||0,left=Math.max(0,3-tries),done=!!old.checked,ok=!!old.ok;
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="test"?t("اختبار الوحدة", "Проверка модуля"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Попрактикуйте то, что выучили");
  const feedback=done
    ?ok
      ?`<div class="panel a1-feedback good" role="status"><span class="official-node">${officialIcon("check")}</span><div><b>${t("إجابة صحيحة.", "Верно.")}</b></div></div>`
      :`<div class="panel a1-feedback retry" role="status"><span class="official-node">${officialIcon("review")}</span><div><b>${t("انتهت المحاولات، فتُحسب خاطئة.", "Попытки закончились, задание считается неверным.")}</b><p class="note">${t("الصواب:", "Верно:")} <bdi dir="${studyDir()}" lang="${target}">${e(q.answers[0])}</bdi></p></div></div>`
    :tries>0
      ?`<div class="panel a1-feedback retry" role="status"><span class="official-node">${officialIcon("review")}</span><div><b>${t("ليست بعد. راجع الكتابة وحاول مرة أخرى.", "Пока нет. Проверьте, что написали, и попробуйте ещё раз.")}</b></div></div>`
      :"";
  return c1Wrap(`${a1head(title,t("الكتابة", "Письмо"))}${bar(r.i+1,r.questions.length)}<p class="note muted">${c1Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task"><h2>${bidiPrompt(q.prompt)}</h2><div class="panel stack a1-write-task"><label class="note muted" for="c1-write-input">${t("جملة كاملة", "Целое предложение")}</label><input id="c1-write-input" class="a1-write-input" type="text" dir="${studyDir()}" lang="${target}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${e(old.text||"")}"${done?" disabled":""}></div>${done?"":`<p class="note muted">${t(`بقيت ${intl(left)} محاولة من ٣. بعدها تُحسب خاطئة.`, `Осталось попыток: ${intl(left)} из 3. После них задание считается неверным.`)}</p>`}${feedback}</article>${done?c1Button(t("تابع", "Далее"),"task-next"):c1Button(t("تحقّق", "Проверить"),"write-check","primary")}`);
}
function c1PracticeView() {
  const r=c1Run;
  if(r.questions[r.i]?.kind==="write")return c1WriteView();
  const q=r.questions[r.i],old=r.records[r.i] ?? {};
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="test"?t("اختبار الوحدة", "Проверка модуля"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Попрактикуйте то, что выучили");
  const verified=old.checked;
  const blocked=q.kind==="listen"&&c1HasSound(q.clip)&&!r.heard.has(c1HeardKey(q,r.i))&&!old.checked;
  const choices=c1Shuffled(q,r.i).map((o)=>`<button type="button" class="outline b1-choice${verified&&r.mode!=="exam"&&r.mode!=="test"?(o===(q.answerIndex??0)?" right":old.pick===o?" wrong":""):old.pick===o?" picked":""}" data-action="c1-pick-${o}" aria-pressed="${old.pick===o}"${verified?" disabled":""}>${b1Phrase(q.options[o])}</button>`).join("");
  const feedback=verified&&r.mode!=="exam"&&r.mode!=="test"?`<p class="note" role="status">${old.pick===(q.answerIndex??0)?t("إجابة صحيحة", "Верно"):t("الإجابة الصحيحة:", "Правильный ответ:")+" "+e(q.options[q.answerIndex??0])}</p>`:"";
  /* The clue is the learner's to ask for: it stays folded under its badge until
     the tap that opens it, and the reveal is charged by the bar's hint button.
     The one guided beat per lesson is still labelled as the first step. */
  /* The scaffolding hint only, and never inside a graded paper: q.why is the
     answer explanation and stays in the post-answer card. */
  const clueText=(r.mode!=="exam"&&r.mode!=="test"&&q.hint)?(typeof q.hint==="string"?q.hint:(q.hint[target]||q.hint.ar||q.hint.ru||"")):"";
  const clue=clueText?`<div class="panel a1-guide c1-clue" data-hint hidden><small class="a1-tag">${q.beat==="guided"?t("الخطوة الأولى", "Первый шаг"):t("تلميح", "Подсказка")}</small><p dir="auto">${e(clueText)}</p></div>`:"";
  /* A grammar item points at a numbered blank in the memo, so it needs the memo
     on screen exactly like a reading item does. */
  const stimulus=(q.kind==="read"||q.kind==="lang")?c1Text(q.reading,"u2-phrase"):q.kind==="listen"?(c1HasSound(q.clip)?c1AudioView(q.clip,c1Badge("listen")):c1Text(q.listening||q.reading||"","a2-spoken")):"";
  return c1Wrap(`${a1head(title,c1Badge(q.kind))}${q.beat==="transfer" ? `<p class="transfer-tag">${t("انقل القاعدة إلى مثال جديد", "Примените правило на новом примере")}</p>` : ""}${bar(r.i+1,r.questions.length)}<p class="note muted">${c1Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task">${clue}<h2>${bidiPrompt(q.prompt)}</h2>${stimulus}<div class="stack b1-choices">${choices}</div>${feedback}${verified?c1WhyCardOf(q):""}<p class="note" id="c1-task-status" role="status">${blocked?t("استمع حتى نهاية التسجيل أولًا.", "Сначала прослушайте запись до конца."):""}</p></article>${verified?c1Button(t("تابع", "Далее"),"task-next"):c1Button((r.mode==="exam"||r.mode==="test")?t("تابع", "Далее"):t("تحقّق", "Проверить"),"task-check","primary",blocked||!Number.isInteger(old.pick))}${(r.mode==="exam"||r.mode==="test")?c1Button(t("رجوع", "Назад"),"task-prev","outline",r.i===0?"disabled":""):""}${blocked&&!verified?c1Button(t("لا يعمل الصوت؟ تخطَّ", "Звук не работает? Пропустить"),"task-skip","outline"):""}`);
}
function c1Production(mode) {
  const l = mode==="lesson" ? c1Lesson() : c1Track().exam;
  const exam=mode==="exam";
  const prior=mode==="exam-readback";
  const p=exam ? c1ExamPending() : prior ? c1State().lastProduction : c1LessonState();
  const question=p.turn ? l.s[p.turn] : "";
  /* The forward button stays disabled until the written answer exists and the
     learner confirms the spoken part. It says which of the two is missing, so a
     grey button is never a dead end. */
  const missing=prior?"":!p.text.trim()?t("اكتب جوابك أولًا.", "Сначала напишите ответ."):!p.oral?t("أجب شفهيًّا ثم علّم المربّع أدناه.", "Ответьте вслух и отметьте пункт ниже."):"";
  return c1Wrap(`${a1head(t("طبّق بكلامك", "Примените своими словами"),t("الكتابة والمحادثة", "Письмо и устная речь"),t("الإجابات المفتوحة للتدريب والمراجعة. لا تدخل في العلامة التلقائيّة.", "Открытые ответы предназначены для практики и самопроверки. Они не входят в автоматический балл."))}<article class="panel stack"><h2>${t("مهمّة كتابة", "Письменное задание")}</h2><label for="c1-writing">${e((l.w&&l.w[0])||"")}</label><textarea id="c1-writing" dir="${studyDir()}" lang="${target}" maxlength="2200"${prior?" readonly":""}>${e(p.text)}</textarea><p id="c1-storage-note" class="note" role="status">${c1DeviceNote()}</p><details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(((l.w&&l.w[1])||"").replace(/\s*\|\s*/g," · "))}</p></details></article><article class="panel stack"><h2>${t("مهمّة محادثة", "Устное задание")}</h2><p>${e((l.s&&l.s[0])||"")}</p>${question?`<p class="note">${t("سؤال متابعة", "Дополнительный вопрос")}</p><p dir="auto">${e(question)}</p>`:prior?"":c1Button(t("أظهر سؤال المتابعة بعد جوابك", "Открыть дополнительный вопрос после ответа"),"follow-up","outline")}<details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(((l.c)||"").replace(/\s*\|\s*/g," · "))}</p></details><div class="a1-nav">${c1Button(t("سجّل", "Записать"),"record","outline")}${c1Button(t("أوقف", "Остановить"),"stop","outline",!c1Mic||c1Mic.state!=="recording")}</div><p id="c1-mic-note" class="note" role="status">${t("اختياري: التسجيل يبقى في هذه الصفحة ولا يُرسل أو يُحفظ بعد مغادرتها.", "Необязательно: запись остаётся на этой странице, не отправляется и не сохраняется после выхода.")}</p>${c1MicURL?`<span class="mic-play"><button type="button" class="outline b1-audio" data-mic-play="1" aria-pressed="false">${officialIcon("speaker")}${t("اسمع تسجيلك", "Слушать свою запись")}</button><audio hidden preload="none" src="${e(c1MicURL)}"></audio></span>`:""}<label><input type="checkbox" id="c1-oral-check"${p.oral?" checked":""}${prior?" disabled":""}> ${t("أجبت شفهيًّا وراجعت المعايير", "Я ответил(а) вслух и сверился(-лась) с критериями")}</label>${missing?`<p class="note muted" role="status">${missing}</p>`:""}</article>${c1Button(prior?t("ارجع إلى النتيجة", "К результатам"):exam?t("راجع الإجابات", "К проверке ответов"):t("أنه الدرس", "Завершить урок"),prior?"score":exam?"exam-open-done":"finish","primary",!prior&&(!p.text.trim()||!p.oral))}`);
}
function c1LessonResult() {
  const l=c1Lesson(), p=c1LessonState(l);
  const next=c1Unit().lessons.findIndex((x)=>x.id===l.id)+1;
  return c1Wrap(`${a2Top(c1Label(),t("أكملت الدرس", "Урок завершён"),l.title)}${cgCelebrateLayer("C1", p.score??0, (p.max??10), l.title, `lesson-${next-1}`)}<article class="panel stack"><h2>${c1ObjectiveLabel()}</h2><p>${c1Score(p.score??0,p.max??10)}</p><p>${t("الجملة المترجمة تُحتسب في العلامة. المهمّة الكتابية المفتوحة والمحادثة للتدريب، بلا علامة آلية.", "Переведённое предложение входит в балл. Открытое письменное задание и устная часть — для практики, без автоматической оценки.")}</p></article>${(p.score??0) * 2 < (p.max??10) ? c1Button(t("إعادة الدرس", "Пройти урок заново"), `lesson-${next-1}`) : c1Button(next<c1Unit().lessons.length?t("الدرس التالي", "Следующий урок"):t("العودة إلى الوحدة", "К модулю"),next<c1Unit().lessons.length?`lesson-${next}`:`unit-${c1UnitId}`)}`);
}
function c1Final() {
  const ready=c1Units().every((u)=>u.lessons.length>0);
  return c1Wrap(`${a2Top(c1Label(),c1FinalName())}<article class="panel stack"><h2>${t("راجع ما تعلّمته", "Повторите изученное")}</h2><p>${t("تتدرّب على سؤال من كل وحدة قبل الاختبار.", "Перед экзаменом выполните по заданию из каждого модуля.")}</p>${c1Button(t("ابدأ المراجعة", "Начать повторение"),"review","primary",!ready,t("المراجعة غير متاحة بعد.", "Повторение пока недоступно."))}</article><article class="panel stack"><h2>${t("الاختبار الختامي", "Итоговый экзамен")}</h2><p>${t("مواد جديدة، مع نتيجة منفصلة للقراءة والاستماع واللغة.", "Новые материалы и отдельные баллы за чтение, аудирование и языковые средства.")}</p>${c1Button(t("افتح الاختبار", "Открыть экзамен"),"exam","primary",!(c1State().review||examUnlocked())||!c1Track().exam,!c1Track().exam?t("لا يوجد اختبار جاهز لهذا المستوى بعد.", "Экзамен для этого уровня ещё не готов."):t("أكمل المراجعة أولًا ليُفتح الاختبار.", "Сначала пройдите повторение, чтобы открыть экзамен."))}${c1State().best?c1Button(t("نتيجتي السابقة", "Мой предыдущий результат"),"last-score","outline"):""}</article>`);
}
function c1Exam() {
  const missing=!c1Track().exam;
  const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_EXAM), full=window.LISAN_MARKS.MARK_EXAM;
  return c1Wrap(`${a2Top(c1Label(),t("الاختبار الختامي", "Итоговый экзамен"),t("أجب عن الأسئلة كلّها قبل الإرسال.", "Ответьте на все задания перед отправкой."))}${examSectionList(c1Track().exam, (k) => (k === "listen" ? "listen" : k === "read" ? "read" : "use"), c1WriteBank().length ? 10 : 0, c1SpeakingOn() ? 10 : 0, c1FullMax((c1Track().exam?.items || []).length))}<article class="panel stack">${missing?`<p class="note">${t("الاختبار غير متاح قبل اكتمال تسجيلاته.", "Экзамен недоступен до добавления записей.")}</p>`:""}${c1Button(c1Draft()?t("تابع الاختبار", "Продолжить экзамен"):t("ابدأ الاختبار", "Начать экзамен"),"exam-start","primary",missing)}${c1Draft()?(c1Restart?c1Button(t("احذف مسوّدة هذه المحاولة فقط", "Удалить только черновик этой попытки"),"exam-clear","outline")+c1Button(t("إلغاء", "Отмена"),"exam-cancel","outline"):c1Button(t("ابدأ محاولة جديدة", "Начать новую попытку"),"exam-restart","outline")):""}</article>`);
}
function c1Confirm() {
  const r=c1Run;
  /* The submit button is disabled until the paper can be sent, and a disabled
     button with no reason beside it is the learner asking «لماذا؟» with nothing
     to read. The same sentence the refusal would print is shown here, always,
     while anything is still missing. */
  const missing=(()=>{
    if(!r)return "";
    const open=r.questions.map((q,i)=>i).filter((i)=>!r.records[i]?.checked);
    const parts=[];
    if(open.length)parts.push(t(`بقي ${intl(open.length)} من ${intl(r.questions.length)} بلا إجابة. ابدأ بالسؤال ${intl(open[0]+1)}.`,`Без ответа: ${intl(open.length)} из ${intl(r.questions.length)}. Начните с задания ${intl(open[0]+1)}.`));
    if(!c1ExamPending().text.trim())parts.push(t("لم تكتب الإجابة المفتوحة بعد.","Открытый ответ ещё не написан."));
    if(!c1ExamPending().oral)parts.push(t("لم تُكمل المحادثة بعد.","Устная часть ещё не завершена."));
    return parts.join(" ");
  })();
  const whyNote=c1SubmitNote||missing;
  return c1Wrap(`${a2Top(c1Label(),t("أرسل الإجابات", "Отправка ответов"),t("راجع إجاباتك أو عدّلها قبل الإرسال.", "Проверьте или измените ответы перед отправкой."))}${whyNote?`<p class="note" role="status">${e(whyNote)}</p>`:""}<div class="b1-links">${r.questions.map((q,i)=>c1Button(String(intl(i+1)),`edit-${i}`,"outline")).join("")}</div>${c1Button(t("راجع الكتابة والمحادثة", "К письму и устной части"),"exam-open-edit","outline")}${c1Button(t("سلّم وكمّل للكتابة", "Сдать и продолжить к письму"),"submit","primary",r.questions.some((_,i)=>!r.records[i]?.checked)||!c1ExamPending().text.trim()||!c1ExamPending().oral)}`);
}
/* The reasons behind this run's items, as plain text for the review list. */
function c1ReviewBlock(){
  /* A graded writing section joins the post-submit walk: each miss shows what
     the learner wrote and the accepted answer. */
  const w=c1Run?.mode==="exam"?writeReviewItems(c1WriteBank(), c1WriteRun?.values):{items:[],recs:[]};
  return runReviewBlock([...(c1Run?.questions||[]),...w.items], [...(c1Run?.records||[]),...w.recs], (q)=>((q&&q.whyKey&&C1_WHY[q.whyKey])||c1WhyTextOf(q&&q.why)));
}
function c1ScoreView() {
  if(c1Run?.mode==="test"){
    const x=c1Run.result, u=c1Unit();
    const half=window.LISAN_MARKS.markHalf(window.LISAN_MARKS.MARK_TEST), full=window.LISAN_MARKS.MARK_TEST;
    return c1Wrap(`${a2Top(c1Label(),t("نتيجة اختبار الوحدة","Результат проверки модуля"),u.title)}${cgExamLayer("C1", x.passed, x.total, x.max, u.title, false, { gems: 30, points: 30, key: `C1:unit:${u.id}` })}<article class="panel stack"><h2>${x.passed?t("اجتزت اختبار الوحدة","Проверка модуля пройдена"):t("لم تجتز هذه المرّة","В этот раз не сдано")}</h2><p>${t(`أجبت إجابة صحيحة عن ${intl(x.total)} من ${intl(x.max)}.`,`Верных ответов: ${intl(x.total)} из ${intl(x.max)}.`)}</p><p class="note muted">${t(`النجاح من نصف العلامة: ${intl(half)} من ${intl(full)}.`,`Для зачёта нужна половина: ${intl(half)} из ${intl(full)}.`)}</p></article>${c1ReviewBlock()}<div class="b1-links">${c1Button(t("أعد المحاولة","Попробовать снова"),"test-retry")}${c1Button(t("العودة إلى الوحدة","К модулю"),"test-back","outline")}</div>${listNextUnitCard({level:"C1",units:c1Units(),id:u.id,tail:{id:c1FinalId(),title:c1FinalName(),desc:t("مراجعة ثم أسئلة في مواقف جديدة","Повторение и задания в новых ситуациях"),action:"c1-final"},nextLevel:"C2"})}`,"b1-test");
  }
  const result=c1Run?.result??c1State().best;
  const review=c1Run?.mode==="review";
  const maxima=c1Run?.questions?.reduce((m,q)=>{const k=q.kind==="listen"?"listen":q.kind==="read"?"read":"use";m[k]=(m[k]??0)+1;return m;},{})??{read:result.max,listen:0,use:0};
  return c1Wrap(`${a2Top(c1Label(),review?t("أنهيت المراجعة", "Повторение завершено"):t("نتيجة الاختبار", "Результат экзамена"))}${(result.mode==="exam"||c1Run?.mode==="exam") ? cgExamLayer("C1", result.passed, result.total, result.max, c1Label(), false, true) : ""}<article class="panel stack"><h2>${review?t("نتيجة المراجعة", "Результат повторения"):result.mode==="exam"?t("نتيجتك في الاختبار", "Результат экзамена"):c1ObjectiveLabel()}</h2><p>${review?c1Score(result.total,result.max):c1Score(result.total,result.max,result.max)}</p>${review?"":`<p class="note muted">${t(`النجاح من نصف العلامة: ${intl(window.LISAN_MARKS.markHalf(result.max))} من ${intl(result.max)}.`, `Для зачёта нужна половина: ${intl(window.LISAN_MARKS.markHalf(result.max))} из ${intl(result.max)}.`)}</p>`}${review?"":`<p>${result.mode==="exam"?(result.speakingUnscored?speakUnscoredNote():(result.passed?t("اجتزت الاختبار.", "Экзамен сдан."):t("لم تجتز الاختبار هذه المرة.", "В этот раз экзамен не сдан."))):(result.passed?t("استوفيت شروط الجزء الموضوعي.", "Условия автоматической части выполнены."):t("لم تستوفِ شروط الجزء الموضوعي بعد.", "Условия автоматической части пока не выполнены."))}</p><ul>${Object.entries(result.scores).filter(([k])=>maxima[k]).map(([k,v])=>`<li>${c1Badge(k)}: ${c1Score(v,maxima[k])}</li>`).join("")}${result.mode==="exam"?`<li>${e(t("الكتابة", "Письмо"))}: ${c1Score(result.writing||0,10)}</li><li>${e(t("المحادثة", "Говорение"))}: ${result.speakingUnscored ? t("— لم تُقيَّم", "— не проверено") : c1Score(result.speaking||0,10)}</li>`:""}</ul>${result.mode==="exam"&&result.note?`<p class="note exam-teacher">${dirPrompt(result.note)}</p>`:""}${result.mode==="exam"&&result.strengths&&result.strengths.length?`<div class="exam-fb"><h4>${e(t("نقاط قوية", "Сильные стороны"))}</h4><ul>${result.strengths.map((v)=>`<li>${dirPrompt(String(v))}</li>`).join("")}</ul></div>`:""}${result.mode==="exam"&&result.improvements&&result.improvements.length?`<div class="exam-fb"><h4>${e(t("ما تحسّنه", "Что улучшить"))}</h4><ul>${result.improvements.map((v)=>`<li>${dirPrompt(String(v))}</li>`).join("")}</ul></div>`:""}`}<p class="note c1-device-note">${c1DeviceNote()}</p></article>${review?"":c1ReviewBlock()}${result.mode==="exam"&&result.speakingUnscored&&c1Run?c1Button(t("أعد المحادثة", "Повторить устную часть"),"exam-retry-speak"):""}${review?c1Button(t("افتح الاختبار", "Открыть экзамен"),"exam"):(c1State().lastProduction&&String(c1State().lastProduction.text||"").trim())?c1Button(t("راجع آخر إجابة مفتوحة", "Последний открытый ответ"),"exam-readback"):""}${c1Button(t("العودة إلى المراجعة والاختبار", "К повторению и экзамену"),"final","outline")}`);
}
function c1ExamWriteView() {
  const bank = c1WriteBank();
  const run = c1WriteRun || { i: 0, values: [], score: 0, said: "" };
  const q = bank[Math.min(run.i, bank.length - 1)] || { p: "", answers: [] };
  return c1Wrap(
    `${a2Top(c1Label(), t("قسم الكتابة", "Раздел «Письмо»"), t(`السؤال ${intl(40 + run.i + 1)} من ${intl(c1FullMax(40))}`, `Задание ${40 + run.i + 1} из ${c1FullMax(40)}`))}<article class="panel stack"><p class="a2-target-copy">${dirPrompt(q.p)}</p><input id="c1write-input" class="a1-write-input" type="text" dir="${studyDir()}" lang="${target}" autocomplete="off" autocapitalize="none" spellcheck="false">${run.said && run.saidFor === run.i ? `<p class="note" role="status">${e(run.said)}</p>` : ""}${c1Button(t("تحقّق", "Проверить"), "exam-write-check", "primary")}</article>`,
    "exam",
  );
}
function c1ExamSpeakView() {
  const s = c1SpeakRun || { state: "idle" };
  /* A submit that never answers must not leave the record button dead:
     a grading state older than 45 s is treated as finished so the learner can
     record again. */
  const busy =
    s.state === "pending" ||
    s.state === "recording" ||
    (s.state === "grading" && (!s.at || Date.now() - s.at < 45000));
  const ready = s.state === "ready" || s.state === "graded" || s.state === "failed";
  return c1Wrap(
    `${a2Top(c1Label(), t("قسم المحادثة", "Раздел «Устная часть»"), t("المهمة الشفوية", "Устное задание"))}<article class="panel stack"><p class="a2-target-copy">${dirPrompt(C1_SPEAK().prompt)}</p><ul class="exam-moves">${C1_SPEAK()
      .moves.map((m) => `<li dir="${promptDir(m)}"><bdi dir="${promptDir(m)}" style="unicode-bidi:isolate;direction:${promptDir(m)}">${e(m)}</bdi></li>`)
      .join("")}</ul><p class="note">${dirPrompt(C1_SPEAK().follow)}</p>${s.url ? `<audio controls src="${s.url}" class="a1-speak-play"></audio>` : ""}<div class="rehearsal-actions">${
      s.state === "recording"
        ? c1Button(t("أوقف التسجيل", "Остановить запись"), "exam-speak-stop", "outline")
        : c1Button(t("سجّل صوتك", "Записать голос"), "exam-speak-record", "outline", busy)
    }${ready ? c1Button(t("أرسل الإجابة", "Отправить ответ"), "exam-speak-submit", "primary") : ""}${(["idle","failed","error","pending"].includes(s.state))?c1Button(t("أكمل بلا علامة المحادثة", "Завершить без оценки устной части"), "exam-speak-skip", "outline"):""}</div>${
      busy && s.state === "grading" ? `<p class="note" role="status">${t("جارٍ التصحيح…", "Проверяем…")}</p>` : ""
    }${s.state === "failed" ? `<p class="note" role="status">${speakFailNote(s.why)}</p>` : ""}${
      s.state === "pending" ? `<p class="note" role="status">${t("بانتظار إذن الميكروفون…", "Ждём разрешения на микрофон…")}</p>` : s.state === "error" ? `<p class="note" role="status">${s.why === "denied" ? t("لم تسمح باستخدام الميكروفون. اسمح به ثم أعد المحاولة، أو أكمل بلا علامة للمحادثة.", "Вы не разрешили микрофон. Разрешите и попробуйте снова или завершите без оценки устной части.") : s.why === "timeout" ? t("لم يصل ردّ من الميكروفون. أعد المحاولة، أو أكمل بلا علامة للمحادثة.", "Микрофон не ответил. Попробуйте снова или завершите без оценки устной части.") : t("لا يمكن الوصول إلى الميكروفون.", "Нет доступа к микрофону.")}</p>` : ""
    }</article>`,
    "exam",
  );
}
function c1ExamWriteCheck() {
  const bank = c1WriteBank();
  const run = c1WriteRun || { i: 0, values: [], score: 0, said: "" };
  const q = bank[run.i] || bank[bank.length - 1];
  const input = document.querySelector("#c1write-input");
  const value = input ? input.value : "";
  if (!value.trim()) return;
  const ok = writeAnswerOk(q.answers, value);
  run.values[run.i] = value;
  if (ok) run.score += 1;
  /* The confirmation belongs to the item that was just submitted. It used to
     ride along into the next item and show under an empty input. */
  run.said = "";
  run.saidFor = run.i;
  run.i += 1;
  c1WriteRun = run;
  if (run.i >= bank.length) {
    c1SpeakRun = null;
    stage = "c1-exam-speak";
  }
  render({ move: true });
}
function c1ExamSpeakRecord() {
  speakSet = (v) => {
    c1SpeakRun = v;
    render({ move: true });
  };
  a1SpeakRecord(120000);
}
async function c1ExamSpeakSubmit() {
  const s = c1SpeakRun;
  if (!s || !s.url || s.state === "grading") return;
  const audio = speakAudioB64(s);
  if (speakAudioTooSmall(audio)) {
    c1SpeakRun = { ...s, state: "failed", why: "empty" };
    render({ move: true });
    return;
  }
  c1SpeakRun = { ...s, state: "grading", at: Date.now() };
  render({ move: true });
  try {
    const res = await lisanGradeFetch({
        learner_id: a1LearnerId(),
        level: "C1",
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
      c1SpeakRun = { ...s, state: "failed", why };
      render({ move: true });
      return;
    }
    c1SpeakRun = {
      ...s,
      state: "graded",
      score: Math.max(0, Math.min(10, Math.round(data.score))),
      note: String(data.teacher_note || ""),
      strengths: Array.isArray(data.strengths) ? data.strengths : [],
      improvements: Array.isArray(data.improvements) ? data.improvements : [],
    };
    c1FinishRun();
  } catch (err) {
    c1SpeakRun = { ...s, state: "failed", why: "network" };
    render({ move: true });
  }
}
function c1FinishRun() {
  /* The fanfare the A1-B1 result screens play. It was never wired on this
     level, so finishing a run here was silent. */
  /* A failed paper must not open with the completion buzz and then the loss
     sound: the buzz belongs to a pass. The verdict is decided below, so the buzz
     waits for it. */
  const r=c1Run;
  if(r.questions.some((_,i)=>!r.records[i]?.checked))return;
  const scores={read:0,listen:0,use:0};
  /* C1 items are tagged read, listen, use and lang; the score has three
     buckets, so lang is scored with the language bucket. Counting it as its
     own key made the total NaN and the result screen print "ليس رقمًا". */
  const c1Bucket = (k) => (k === "listen" ? "listen" : k === "read" ? "read" : "use");
  r.questions.forEach((q,i)=>{if(r.records[i].pick===(q.answerIndex??0))scores[c1Bucket(q.kind)]++;});
  const objective=Object.values(scores).reduce((a,b)=>a+b,0);
  const writing=c1WriteRun?c1WriteRun.score:0;
  const speakingGraded=!!(c1SpeakRun&&c1SpeakRun.state==="graded");
  const speaking=speakingGraded?c1SpeakRun.score:0;
  const scored=r.mode==="exam";
  const total=objective+(scored?writing+speaking:0);
  const max=scored?c1FullMax(r.questions.length):r.questions.length;
  r.result={speakingUnscored:scored&&!speakingGraded,scores,total,max,objective,writing,speaking,mode:r.mode,passed:scored?(window.LISAN_MARKS.markPassed(total,max)):r.mode==="test"&&window.LISAN_MARKS.markPassed(total,max),
    note:scored?((c1SpeakRun&&c1SpeakRun.note)||""):"",
    strengths:scored?cgStrengths(c1SpeakRun&&c1SpeakRun.strengths):[],
    improvements:scored&&c1SpeakRun&&Array.isArray(c1SpeakRun.improvements)?c1SpeakRun.improvements:[]};
  /* The completion buzz belongs to a run that ended well: on a failed paper it
     used to land right before the loss sound. */
  if (r.mode === "review" || (r.result.passed && r.mode !== "exam")) { try { buzz("complete"); } catch (_) {} }
  if(r.mode==="review"){c1State().review=true;delete c1State().reviewDraft;}
  else if(r.mode==="test"){
    const all=c1State().tests??{};
    const old=all[c1Unit().id];
    if(!old||(r.result.passed&&!old.passed)||(old.passed===r.result.passed&&r.result.total>=old.total))
      c1State().tests={...all,[c1Unit().id]:{total:r.result.total,max:r.result.max,passed:r.result.passed,date:new Date().toISOString().slice(0,10)}};
    a1save(); return c1Go("score");
  }
  else {
    const prior=c1State().best;
    /* An ungraded speaking run is not a finished attempt: it must never
       become the stored best, and a scored run replaces one that is. */
    const unscored=!!r.result.speakingUnscored;
    if(!unscored&&(!prior||prior.speakingUnscored||(r.result.passed&&!prior.passed)||(r.result.passed===prior.passed&&r.result.total>=prior.total)))c1State().best=r.result;
    /* The exam no longer collects the open production, so an empty one must
       not be stored and then offered back as «your last answer». */
    if(String(c1ExamPending().text||"").trim()) c1State().lastProduction={...c1ExamPending()};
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
  /* A dismissed permission prompt never rejects, it simply never answers: the
     record button then looks alive and does nothing. The wait is bounded and
     the card says what happened, so both ways out stay reachable. */
  const speaking=stage==="c1-exam-speak";
  let wait=0;
  if(speaking){
    c1SpeakRun={...(c1SpeakRun||{}),state:"pending",at:Date.now()};
    render();
    wait=setTimeout(()=>{if((c1SpeakRun||{}).state==="pending"){c1SpeakRun={...(c1SpeakRun||{}),state:"error",why:"timeout"};render();}},8000);
  }
  c1StopMedia();
  const owner=c1MicOwner;
  const startStage=stage;
  let stream;
  try {
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw Error("unsupported");
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    clearTimeout(wait);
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
  } catch (err) {
    clearTimeout(wait);
    stream?.getTracks().forEach((tr)=>tr.stop());
    if(speaking&&owner===c1MicOwner&&stage===startStage){
      c1SpeakRun={...(c1SpeakRun||{}),state:"error",why:err&&err.name==="NotAllowedError"?"denied":"failed"};
      render();
    }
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
  return ({"c1-map":"course-levels","c1-unit":"c1-map","c1-vocab":"c1-map","c1-book":"c1-map","c1-progress":"c1-map","c1-lesson":"c1-unit","c1-dialogue":"c1-lesson",/* Same as B2: mid-paper the way back is the review-and-send screen. */
/* Omar: inside a paper the back pill must leave the paper. It used to point
     at the send screen, so the learner ping-ponged between the questions and
     «أرسل الإجابات» and never reached the module page. The run is saved on the
     way out, so the paper resumes where it was. */
"c1-practice":c1Run?.mode==="exam"||c1Run?.mode==="test"?"c1-unit":c1Run?.mode==="review"?"c1-final":"c1-dialogue","c1-write":"c1-practice","c1-result":"c1-unit","c1-final":"c1-map","c1-exam":"c1-final","c1-confirm":"c1-unit","c1-score":c1Run?.mode==="test"?"c1-unit":"c1-final","c1-exam-production":"c1-practice","c1-exam-readback":"c1-score","c1-rule":c1RuleBack,"c1-exam-write":"c1-practice","c1-exam-speak":"c1-practice"})[stage]??null;
}
function c1UpLabel(dest) {
  if(dest==="c1-map")return t("العودة إلى وحدات C1", "К модулям C1");
  if(dest==="c1-dialogue")return t("العودة إلى الاستماع والقراءة", "К аудированию и чтению");
  if(dest==="c1-lesson")return t("العودة إلى الدرس", "К уроку");
  if(dest==="c1-practice")return t("العودة إلى الأسئلة", "К заданиям");
  if(dest==="c1-exam")return t("العودة إلى الاختبار", "К экзамену");
  if(dest==="c1-confirm")return t("العودة إلى الإرسال", "К отправке");
  if(dest==="c1-final")return t("العودة إلى المراجعة والاختبار", "К повторению и экзамену");
  if(dest==="c1-score")return t("العودة إلى النتيجة", "К результатам");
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
  /* An ungraded speaking section is not a fail: the learner can record it again
     and the paper is judged again with the writing score it already earned. */
  if (action === "c1-exam-retry-speak") {
    c1SpeakRun = null;
    stage = "c1-exam-speak";
    render({ move: true });
    return;
  }
  /* The router passes the prefixed data-action, so these four compare the full
     name. They used to compare the bare names and every writing and speaking
     button on the C1 exam did nothing. */
  if (stage === "c1-exam-write" && action === "c1-exam-write-check") return c1ExamWriteCheck();
  if (stage === "c1-exam-speak" && action === "c1-exam-speak-record") return c1ExamSpeakRecord();
  if (stage === "c1-exam-speak" && action === "c1-exam-speak-stop") return a1SpeakStop();
  if (stage === "c1-exam-speak" && action === "c1-exam-speak-submit") return c1ExamSpeakSubmit();
  if (stage === "c1-exam-speak" && action === "c1-exam-speak-skip") {
    /* QA only: ?speaking=N gives the paper a real speaking mark when the browser
       has no microphone, exactly as it does on the A1 paper, so a store capture
       can show a passed C1 exam. Without the flag a skip scores zero and the
       paper cannot pass without it. */
    c1SpeakRun =
      typeof QA_SPEAK_MARK !== "undefined" && QA_SPEAK_MARK !== null
        ? { state: "graded", score: QA_SPEAK_MARK }
        : { state: "skipped", score: 0 };
    c1FinishRun();
    return;
  }
  const a=action.slice(3),r=c1Run;
  if(a==="map"&&stage==="course-levels")return c1Go("map");
  if(stage==="course-levels")return;
  /* Every stage that draws a speaker button must answer it. The exam listening
     items reuse this player, and the old stage whitelist left them silent: the
     tap never called play(), so the gate blocked «احفظ الإجابة» and the item
     could only be skipped. */
  if(a.startsWith("word-")){
    const id=a.slice(5);
    if(!c1HasSound(id))return;
    /* The clip map is the only source of truth: the player element used to be
       expected in the page and never rendered, so every speaker button on this
       level was silent. It is created on first tap from the clip for this id. */
    let audio=mount.querySelector(`audio[data-c1-id="${id}"]`);
    if(!audio){
      audio=document.createElement("audio");
      audio.dataset.c1Id=id;
      audio.className="c1-inline";
      audio.preload="auto";
      audio.setAttribute("playsinline","");
      audio.src=c1Audio[id];
      mount.appendChild(audio);
    }
    if(!audio.paused){audio.pause();return;}
    audio.currentTime=0;
    if(window.LISAN_AUDIO_RING)window.LISAN_AUDIO_RING(mount.querySelector(`button[data-action="c1-word-${id}"]`),true);
    return audio.play().catch(()=>{
      const live=mount.querySelector(`button[data-action="c1-word-${id}"]`);
      if(live)live.setAttribute("aria-pressed","false");
      if(live&&window.LISAN_AUDIO_RING)window.LISAN_AUDIO_RING(live,false);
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
  const m=/^(unit|lesson|book|pick|edit)-(\d+)(?:-(\d+))?$/.exec(a);
  if(m){
    const i=Number(m[2]);
    if(m[1]==="unit"&&c1Units()[i-1]?.lessons.length){c1UnitId=i;return c1Go("unit");}
    if(m[1]==="lesson"&&c1Unit().lessons[i])return c1OpenLesson(c1Unit().lessons[i]);
    if(m[1]==="book"&&c1Units()[i-1]?.lessons[Number(m[3])])return c1OpenLesson(c1Units()[i-1].lessons[Number(m[3])]);
    if(m[1]==="pick"&&stage==="c1-practice"&&i<3&&!r.records[r.i]?.checked){r.records[r.i]={pick:i,checked:false};c1RunSave();
      mount.querySelectorAll('[data-action^="c1-pick-"]').forEach((el)=>el.setAttribute("aria-pressed", String(el.dataset.action===action)));
      const go=mount.querySelector('[data-action="c1-task-check"]');
      if(go)go.disabled=r.questions[r.i].kind==="listen"&&c1HasSound(r.questions[r.i].clip)&&!r.heard.has(c1HeardKey(r.questions[r.i],r.i));
      return;}
    if(m[1]==="edit"&&stage==="c1-confirm"&&r.mode==="exam"&&r.questions[i]){r.i=i;r.returnConfirm=true;r.records[i]={pick:r.records[i]?.pick,checked:false};c1RunSave();return c1Go("practice");}
    return;
  }
  if(a==="test"&&stage==="c1-unit"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-retry"&&stage==="c1-score"){c1Fresh("test");return c1Go("practice");}
  if(a==="test-back"&&stage==="c1-score")return c1Go("unit");
  if(a==="resume"&&c1First())return c1OpenLesson(c1First());
  if(["vocab","book","progress","final"].includes(a))return c1Go(a);
  if(a==="dialogue"&&stage==="c1-lesson")return c1Go("dialogue");
  if(a==="transcript"&&stage==="c1-dialogue"){c1ListeningText=!c1ListeningText;return render();}
  if(a==="practice"&&stage==="c1-dialogue"){c1Fresh("lesson",true);return c1Go("practice");}
  if(a==="review"&&c1RunQuestions("review").length>0){c1Fresh("review",true);return c1Go("practice");}
  if(a==="exam"&&(c1State().review||examUnlocked())&&c1Track().exam){c1Restart=false;return c1Go("exam");}
  if(a==="exam-start"&&stage==="c1-exam"&&c1Track().exam){c1Fresh("exam",true);return c1Go("practice");}
  if(stage==="c1-exam"&&["exam-restart","exam-cancel","exam-clear"].includes(a)){
    if(a==="exam-clear"&&c1Restart){c1NewAttempt(); a1save();}
    c1Restart=a==="exam-restart";return render();
  }
  if(a==="task-check"&&stage==="c1-practice"){
    const q=r.questions[r.i], item=r.records[r.i];
    if(!item||!Number.isInteger(item.pick)||item.checked||(q.kind==="listen"&&c1HasSound(q.clip)&&!r.heard.has(c1HeardKey(q,r.i))))return;
    /* One sound rule for the whole app: the marimba for a hit, the low pair
       for a miss. */
    buzz(item.pick===(q.answerIndex??0)?"good":"retry");
    item.checked=true;c1RunSave();
    /* Omar: in an exam the pick is the answer. One press of تابع saves it and
       moves on, so there is no separate save step. */
    if(r.mode==="exam"||r.mode==="test"){
      if(r.i<r.questions.length-1){r.i++;c1RunSave();return c1Go("practice");}
      if(r.mode==="test")return c1FinishRun();
      /* The paper is not over at the last question: an exam goes on into
         its writing and speaking sections, which is what the old next
         handler did before this button took over the commit. */
      c1WriteRun={i:0,values:[],score:0,said:""};c1SpeakRun=null;return c1Go("exam-write");
    }
    /* Lesson and review: the answer is marked here, so the screen has to
       repaint with the feedback and «تابع». It used to fall through with no
       render, and the question froze on its answered state - the review run
       could not be finished at all. */
    return render({ focus: "c1-task-next" });
  }
  /* A recording that will not play must not trap the learner on one question:
     skipping leaves it unanswered and moves on. */
  if(a==="task-skip"&&stage==="c1-practice"){
    const q=r.questions[r.i],item=(r.records[r.i]??={});
    if(!q||item.checked)return;
    item.pick=-1;item.checked=true;c1RunSave();return render({focus:"c1-task-next"});
  }
  if(a==="write-check"&&stage==="c1-practice"){
    const q=r.questions[r.i],item=(r.records[r.i]??={});
    if(!q||q.kind!=="write"||item.checked)return;
    const val=(mount.querySelector("#c1-write-input")?.value||"").trim();
    if(!val)return;
    item.tries=(item.tries||0)+1;item.text=val;
    const good=writeAnswerOk(q.answers,val);
    buzz(good?"good":"retry");
    if(good){item.ok=true;item.checked=true;item.pick=0;}
    else if(item.tries>=3){item.ok=false;item.checked=true;item.pick=-1;}
    c1RunSave();return render({focus:item.checked?"c1-task-next":"c1-write-input"});
  }
  if(a==="task-prev"&&stage==="c1-practice"&&(r.mode==="exam"||r.mode==="test")&&r.i>0){
    /* Back to the previous question with its saved pick, editable, saving the
       same way. Nothing about correctness is shown. */
    r.i--;
    const prevRec=r.records[r.i];
    if(prevRec)prevRec.checked=false;
    c1RunSave();return c1Go("practice");
  }
  if(a==="task-next"&&stage==="c1-practice"&&r.records[r.i]?.checked){
    if(r.mode==="exam"&&r.returnConfirm){r.returnConfirm=false;return c1Go("confirm");}
    if(r.i<r.questions.length-1){r.i++;c1RunSave();return c1Go("practice");}
    if(r.mode==="exam"){
      /* One continuous exam: the last question opens the writing section, and
         the paper is graded once, after the speaking task. */
      c1WriteRun={i:0,values:[],score:0,said:""};
      c1SpeakRun=null;
      return c1Go("exam-write");
    }
    if(r.mode==="review"||r.mode==="test")return c1FinishRun();
    return c1Go("write");
  }
  /* A refused submit used to say nothing at all. Say what is missing, and which
     question to open first, so the learner is not left pressing a dead button. */
  if(a==="submit"&&stage==="c1-confirm"&&r?.mode==="exam"&&!(c1ExamPending().text.trim()&&c1ExamPending().oral)){
    const open=r.questions.map((q,i)=>i).filter((i)=>!r.records[i]?.checked);
    const parts=[];
    if(open.length)parts.push(t(`بقي ${intl(open.length)} من ${intl(r.questions.length)} بلا إجابة. ابدأ بالسؤال ${intl(open[0]+1)}.`,`Без ответа: ${intl(open.length)} из ${intl(r.questions.length)}. Начните с задания ${intl(open[0]+1)}.`));
    if(!c1ExamPending().text.trim())parts.push(t("لم تكتب الإجابة المفتوحة بعد.","Открытый ответ ещё не написан."));
    if(!c1ExamPending().oral)parts.push(t("لم تُكمل المحادثة بعد.","Устная часть ещё не завершена."));
    c1SubmitNote=parts.join(" ");
    return render({move:false});
  }
  if(a==="submit"&&stage==="c1-confirm"&&r?.mode==="exam"&&c1ExamPending().text.trim()&&c1ExamPending().oral){
    c1SubmitNote="";
    c1WriteRun={i:0,values:[],score:0,said:""};
    c1SpeakRun=null;
    stage="c1-exam-write";
    return render({move:true});
  }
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
      p.score=r.records.filter((x,i)=>x.pick===(r.questions[i].answerIndex??0)).length;p.max=r.questions.length;p.complete=true;delete p.quiz;a1save();cgLessonDone("C1",p.score===r.questions.length);return c1Go("result");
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
  /* The ring turns until the sound actually starts. «play» fires the moment
     playback is requested, which for a clip still downloading is at once; the
     first bytes arrive with «playing». */
  mount.addEventListener("playing",(event)=>{
    const current=event.target;
    if(!current.classList.contains("c1-inline")||!window.LISAN_AUDIO_RING)return;
    window.LISAN_AUDIO_RING(mount.querySelector(`button[data-action="c1-word-${current.dataset.c1Id}"]`),false);
  },true);
  function clearWord(event){
    if(event.target.classList.contains("c1-inline"))mount.querySelector(`button[data-action="c1-word-${event.target.dataset.c1Id}"]`)?.setAttribute("aria-pressed","false");
  }
  mount.addEventListener("pause",clearWord,true);
  mount.addEventListener("ended",(event)=>{
    clearWord(event);
    if(stage!=="c1-practice"||!c1Run||event.target.dataset.c1Id!==c1Run.questions[c1Run.i]?.clip)return;
    c1Run.heard.add(c1HeardKey(c1Run.questions[c1Run.i],c1Run.i));c1RunSave();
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
        status.textContent=t("مساحة حفظ الإجابات ممتلئة. يمكنك تفريغ جواب كتابيّ سابق لتوفير مساحة.", "Место для ответов закончилось. Чтобы освободить место, можно удалить один из прежних письменных ответов.");
      } else status.textContent=c1DeviceNote();
    }
    else if(event.target.id==="c1-oral-check")p.oral=!!event.target.checked;
    else return;
    const finish=document.querySelector('[data-action="c1-finish"], [data-action="c1-exam-open-done"]');if(finish)finish.disabled=!p.text.trim()||!p.oral;
    a1save();
  });
  window.addEventListener("pagehide",c1StopMedia);
}
const c1Views={"c1-map":c1Map,"c1-unit":c1UnitView,"c1-vocab":c1Vocab,"c1-book":c1Book,"c1-progress":c1Progress,"c1-lesson":c1LessonView,"c1-dialogue":c1Dialogue,"c1-practice":c1PracticeView,"c1-write":()=>c1Production("lesson"),"c1-result":c1LessonResult,"c1-final":c1Final,"c1-exam":c1Exam,"c1-confirm":c1Confirm,"c1-score":c1ScoreView,"c1-exam-production":()=>c1Production("exam"),"c1-exam-readback":()=>c1Production("exam-readback"),"c1-rule":c1RuleView,"c1-exam-write":c1ExamWriteView,"c1-exam-speak":c1ExamSpeakView};
