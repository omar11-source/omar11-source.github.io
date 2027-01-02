"use strict";
// LISAN B2, installed as an additive course module. No networking or speech scoring.
const b2Content = JSON.parse(document.querySelector("#b2-content").textContent);
const b2Audio = JSON.parse(document.querySelector("#b2-audio").textContent);
let b2UnitId = 1;
let b2LessonId = "";
let b2ListeningText = false;
let b2Run = null;
let b2Restart = false;
let b2RulePick = {};
let b2Mic = null;
let b2MicURL = "";
let b2MicOwner = 0;
let b2MicTimer = null;

const b2Track = () => b2Content.tracks[target];
/* The unit-level goal was authored in the other track's language on both
   sides, so it is read from the other track here instead of being shown
   inverted. Lesson goals are authored correctly and are left alone. Cached per
   track so a unit object keeps its identity across renders. */
const b2UnitsCache = {};
const b2Units = () =>
  (b2UnitsCache[target] ||= (() => {
    const other = target === "ar" ? "ru" : "ar";
    const mine = b2Track().units || [],
      theirs = b2Content.tracks[other]?.units || [];
    return mine.map((u, i) => (theirs[i]?.goal ? { ...u, goal: theirs[i].goal } : u));
  })());
const b2Unit = () => b2Units()[b2UnitId - 1];
const b2Lesson = () => b2Unit().lessons.find((item) => item.id === b2LessonId);
const b2State = () => (a1state[target].b2StudyV1 ??= { lessons: {}, review: false });
/* The exam's scored halves: ten typed writing items and one graded speaking
   task, so the paper is 40 + 10 + 10 = 60 with the pass at half of it. The open
   production task (exam.w) stays as ungraded production. */
const b2WriteBank = () => {
  const node = document.querySelector("#b2-exam-writing");
  const d = node ? JSON.parse(node.textContent) : {};
  const list = Array.isArray(d[target]) ? d[target] : [];
  return list.map((q) => ({ ...q, p: q.p || q.prompt || "", answers: q.answers || [] }));
};
const b2SpeakingOn = () => true;
const B2_SPEAK = () => ({
  prompt: t(
    "القرار اتُّخذ فعلًا ولن يُلغى. اشرح موقفك: صُغ اعتراضك بدقّة، واقترح تعديلًا واحدًا، ثم قل ما ستفعله إن لم يُقبل.",
    "Есть уже принятое решение, и отменять его не будут. Объясните свою позицию: сформулируйте возражение точно, предложите одно изменение и скажите, что вы сделаете, если его не примут.",
  ),
  /* Stems follow the language being spoken, not the interface. */
  moves: t(
    ["Я возражаю против…", "Я предлагаю…", "Если не примут…"],
    ["أَعْتَرِضُ عَلَى…", "أَقْتَرِحُ…", "إِنْ لَمْ يُقْبَلْ…"],
  ),
});
const b2FullMax = (objective) =>
  (Number(objective) || 0) + (b2WriteBank().length ? 10 : 0) + (b2SpeakingOn() ? 10 : 0);
let b2WriteRun = null,
  b2SpeakRun = null,
  b2ExamObjective = null;
const b2LessonState = (lesson = b2Lesson()) =>
  (b2State().lessons[lesson.id] ??= { complete: false, text: "", oral: false, turn: 0 });
const b2FinalId = () => b2Units().length + 1;
const b2Count = (u) => u.lessons.filter((l) => b2State().lessons[l.id]?.complete).length;
const b2Text = (text, cls = "") => `<p class="${cls}" dir="${studyDir()}" lang="${target}">${e(text)}</p>`;
const b2Button = (label, action, kind = "primary", disabled = false, reason = "") =>
  officialAction(label, `b2-${action}`, "arrow", kind, disabled, reason);
const b2Wrap = (html, extra = "") => `<section class="a1-page stack b1-page b2-page ${/exam/.test(String(stage)) || (typeof b2Run !== "undefined" && b2Run && b2Run.mode === "exam") ? "exam-page" : ""} ${extra}">${b2Content.fixture?'<p class="b2-fixture-marker" dir="ltr">AUDIO QA BUILD. NOT A RELEASE.</p>':""}<p class="b2-local-notice" dir="${uiDir()}">${e(t("تقدّم B2 محفوظ في حسابك ويتزامن بين أجهزتك.", "Прогресс B2 сохраняется в вашем аккаунте и синхронизируется между устройствами."))}</p>${html}</section>`;
const b2Row = (title, detail, action, done = false, locked = false) =>
  `<button type="button" class="outline row path-row${done ? " complete" : ""}" data-action="b2-${e(action)}"${locked ? " disabled" : ""}><span class="path-node">${officialIcon(done ? "check" : locked ? "lock" : "book")}</span><span class="path-text fill">${e(title)}<small>${e(detail)}</small></span>${locked ? "" : officialArrow()}</button>`;
const b2Label = () => levelCaption("B2");
const b2FinalName = () => t("المراجعة والاختبار الختامي", "Повторение и итоговый экзамен");
const b2First = () => b2Units().flatMap((u) => u.lessons).find((l) => !b2State().lessons[l.id]?.complete);
const b2ObjectiveLabel = () => t("الأسئلة المصحَّحة تلقائيًّا", "Задания с автоматической проверкой");
const b2Draft = () => b2State().examDraft;
const b2SavedText = () => ({text:"",oral:false,turn:0});
const b2ExamPending = () => (b2State().examProduction ??= b2SavedText());
const b2NewAttempt = () => { delete b2State().examDraft; delete b2State().examProduction; };
// The existing shell clamps its local-study envelope at 64,000 UTF-16 code units.
// Leave headroom for scores and for existing course records. Never trim older levels.
const b2StudySize = () => JSON.stringify({study:a1state[target],mistakes:[...unitMistakes[target]]}).length;
const b2DeviceNote = () => t("تقدّم B2 محفوظ في حسابك ويتزامن بين أجهزتك.", "Прогресс B2 сохраняется в вашем аккаунте и синхронизируется между устройствами.");
const b2HasSound = (id) => typeof b2Audio[id] === "string";

/* Listening is a property of the CLIP, not of the question: several exam
   items share one recording, and keyed by item index each demanded its own
   full replay before its check would enable. */
const b2HeardKey=(q,i)=>(q&&q.clip&&b2HasSound(q.clip))?"c:"+q.clip:"i:"+i;
const b2AudioView = (id, label, compact = false) => b2HasSound(id)
  /* One player, the app's own: the wide variant was a raw browser <audio controls>,
     which drew its own chrome and Latin digits in the middle of the Arabic page. */
  ? `<button type="button" class="outline b1-audio" data-action="b2-word-${e(id)}" aria-label="${e(label)}" aria-pressed="false">${officialIcon("speaker")}${t("اسمع", "Слушать")}</button><audio class="b2-inline" hidden preload="none" src="${e(b2Audio[id])}" data-b2-id="${e(id)}"></audio>`
  : compact ? "" : `<p class="note" role="status">${t("التسجيل غير جاهز في هذه المعاينة.", "В демонстрационной версии запись ещё не готова.")}</p>`;
const b2Badge = (k) => ({read:t("القراءة", "Чтение"), listen:t("الاستماع", "Аудирование"), use:t("اللغة", "Языковые средства")} [k]);
const b2Score = (n,d,out) => `<bdi dir="${uiDir()}">${t(`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} من ${intl(out||d)}`,`${intl(out?window.LISAN_MARKS.markOf(n,d,out):n)} из ${intl(out||d)}`)}</bdi>`;

function b2LevelCard() {
  return b2Row(b2Label(), t("افتح وحدات B2", "Открыть модули B2"), "map", !!a1state[target].b2StudyV1?.best?.passed);
}
function b2Map() {
  const first = b2First();
  const preview = b2Content.complete || b2Content.fixture ? "" : `<p class="note b2-preview" role="status">${t("قيد البناء. هذه معاينة للتصميم والمحتوى وليست إصدارًا كاملًا.", "Рабочая версия: показ структуры и материалов, не готовый выпуск.")}</p>`;
  return b2Wrap(`${a2Top(b2Label(),t("وحدات التقدّم", `Модули уровня «${levelName("B2")}»`),t("تدرّب على شرح رأيك، ومقارنة الأدلة، والتصرّف باللغة في مواقف جديدة.", "Объясняйте свою позицию, сравнивайте аргументы и применяйте язык в новых ситуациях."))}${preview}<div class="b1-links level-tools">${button(t("دفتر القواعد", "Тетрадь правил"), levelBookAction("B2"), "outline")}${b2Button(t("مفردات المستوى", "Словарь уровня"),"vocab","outline")}${b2Button(t("التقدّم", "Прогресс"),"progress","outline")}</div>${first ? b2Button(t("تابع التعلّم", "Продолжить обучение"),"resume") : ""}<div class="unit-path b2-flat-units">${b2Units().map((u)=>b2Row(`${intl(u.id)} · ${u.title}`,u.lessons.length ? t(`أُنجِز ${intl(b2Count(u))} من ${intl(u.lessons.length)}`, `Завершено ${intl(b2Count(u))} из ${intl(u.lessons.length)}`) : t("قيد الإعداد", "В разработке"),`unit-${u.id}`,!!u.lessons.length&&b2Count(u)===u.lessons.length,!u.lessons.length)).join("")}${b2Row(`${intl(b2FinalId())} · ${b2FinalName()}`,b2Content.complete?t("مراجعة ثم أسئلة في مواقف جديدة", "Повторение и задания в новых ситуациях"):t("المراجعة متاحة؛ الاختبار قيد الإعداد", "Повторение доступно, экзамен в разработке"),"final",!!b2State().best?.passed)}</div>`);
}
/* Grammar for B2 lives in the shared rule book, homed by the lesson that
   teaches it, exactly like A1/A2/B1. */
const b2GrammarEntry = () => levelBookEntry("B2");
function b2UnitView() {
  const u=b2Unit();
  return b2Wrap(`${a2Top(`${b2Label()} · ${intl(u.id)}`,u.title)}${bar(b2Count(u),u.lessons.length)}<div class="unit-path">${u.lessons.map((l,i)=>b2Row(`${intl(i+1)} · ${l.title}`,l.goal,`lesson-${i}`,!!b2State().lessons[l.id]?.complete)).join("")}</div>${b2TestPanel(u)}${listNextUnitCard({level:"B2",units:b2Units(),id:u.id,tail:{id:b2FinalId(),title:b2FinalName(),desc:t("مراجعة ثم أسئلة في مواقف جديدة","Повторение и задания в новых ситуациях"),action:"b2-final"},nextLevel:"C1"})}`);
}
/* The unit test sits on the unit page: twenty questions drawn from this unit's
   own lessons, pass at half (ten of twenty), and the best score stays here. */
function b2TestPanel(u) {
  const done=u.lessons.every((l)=>b2State().lessons[l.id]?.complete),
    last=(b2State().tests??{})[u.id];
  const tn=b2TestItems(u).length, thalf=Math.ceil(tn/2);
  return `<section class="panel stack"><b>${t("اختبار الوحدة","Проверка модуля")}</b><p class="note muted">${t(`عدد الأسئلة: ${intl(tn)}. النجاح من نصف العلامة: ${intl(thalf)} من ${intl(tn)}، ولا تظهر النتيجة قبل السؤال الأخير.`,`Заданий: ${intl(tn)}. Для зачёта нужна половина: ${intl(thalf)} из ${intl(tn)}; результат виден только после последнего задания.`)}</p>${last?`<p class="note">${last.passed?t("أفضل نتيجة:","Лучший результат:"):t("آخر نتيجة:","Последний результат:")} ${t(`${intl(last.correct)} من ${intl(last.total)}`,`${intl(last.correct)} из ${intl(last.total)}`)}</p>`:""}${b2Button(unitTestOpen(done)?t("ابدأ اختبار الوحدة","Начать проверку модуля"):t("يتاح بعد دروس الوحدة","Откроется после уроков модуля"),"test","primary",!unitTestOpen(done))}</section>`;
}
function b2GlossaryRows(l) {
  return l.v.map(([term,gloss],i)=>`<li>${b2Text(term,"study-word")}<span class="note muted">${e(gloss)}</span>${b2AudioView(l.vAudio[i],t(`استمع إلى نطق: ${term}`, `Прослушать: ${term}`),true)}</li>`).join("");
}
function b2Vocab() {
  const sections=b2Units().filter((u)=>u.lessons.some((l)=>l.v.length)).map((u)=>`<details class="panel stack"><summary>${e(`${intl(u.id)} · ${u.title}`)}</summary><ul class="b1-vocab">${u.lessons.map(b2GlossaryRows).join("")}</ul></details>`);
  return b2Wrap(`${a2Top(b2Label(),t("مفردات المستوى", "Словарь уровня"),t("هنا الكلمات والعبارات الجديدة في B2.", "Здесь только новые слова и выражения B2."))}${sections.join("")}`);
}
function b2Book() {
  return b2Wrap(`${a2Top(b2Label(),t("دفتر القواعد", "Тетрадь правил"))}${b2Units().filter((u)=>u.lessons.length).map((u)=>`<article class="panel stack"><h2>${e(u.title)}</h2>${u.lessons.map((l,i)=>b2Row(l.title,l.goal,`book-${u.id}-${i}`)).join("")}</article>`).join("")}`);
}
function b2Progress() {
  const n=b2Units().reduce((a,u)=>a+b2Count(u),0);
  const max=b2Units().reduce((a,u)=>a+u.lessons.length,0);
  return b2Wrap(`${a2Top(b2Label(),t("تقدّمك", "Ваш прогресс"),b2DeviceNote())}<article class="panel stack"><h2>${t("الدروس التي أنهيتها", "Завершённые уроки")}</h2>${bar(n,max)}<p>${b2Score(n,max)}</p><p>${b2State().review?t("أنهيت المراجعة.", "Повторение завершено."):t("المراجعة لم تكتمل بعد.", "Повторение ещё не завершено.")}</p></article>${b2State().best?b2Button(t("نتيجة الاختبار", "Результат экзамена"),"last-score","outline"):""}`);
}
/* A unit's rules, each shown in the lesson that teaches it, in the same card B1
   uses: example, gloss, the rule in plain words, the trap, then one check. */
const b2RuleList = () => {
  const u=b2Unit();
  if(Array.isArray(u.rules))return u.rules;
  return u.rule?[{...u.rule,anchor:u.lessons[0]?.id}]:[];
};
function b2RuleCards(l) {
  return b2RuleList()
    .map((r,i)=>({r,i}))
    .filter(({r})=>String(r.anchor||"")===String(l.id))
    .map(({r,i})=>b2RuleCard(r,i))
    .join("");
}
function b2RuleCard(r,i) {
  if(!r||!r.example)return "";
  const u=b2Unit(),
    seed=u.id+i+1,
    opts=b1Options(r.check,seed),
    correct=b1Correct(r.check,seed),
    key=`${u.id}:${i}`,
    pick=(b2RulePick||{})[key];
  return `<details class="panel stack b1-rule-card"${pick==null?"":" open"}><summary>${e(r.title || t("لنفهم القاعدة", "Разберёмся с правилом"))}</summary><p class="note muted">${t("مثال وقاعدة قصيرة", "Пример и короткое правило")}</p><p class="note muted">${t("في الدرس الذي يحتاجها، لاحظ المثال ثم اقرأ القاعدة باختصار.", "В уроке, где это нужно, посмотрите пример и прочитайте короткое правило.")}</p><p class="b1-passage" dir="${studyDir()}" lang="${target}">${e(r.example)}</p><p>${e(r.gloss)}</p><h3>${t("القاعدة ببساطة", "Простое правило")}</h3><p>${e(r.rule)}</p><h3>${t("انتبه لهذا الخطأ", "Не попадитесь на эту ошибку")}</h3><p>${e(r.trap)}</p><h3>${t("جرّب الآن", "Попробуйте")}</h3><p>${e(r.check.prompt)}</p><div class="stack b1-choices">${opts.map((s,j)=>`<button type="button" class="outline b1-choice" data-action="b2-rulepick-${i}-${j}" aria-pressed="${pick===j}">${b1Phrase(s)}</button>`).join("")}</div>${pick==null?"":`<div class="panel a1-feedback ${pick===correct?"good":"retry"}" role="status"><span class="official-node">${officialIcon(pick===correct?"check":"review")}</span><div><b>${pick===correct?t("صحيح.", "Верно."):t("ليس تمامًا. اقرأ المثال ثم جرّب مرة أخرى.", "Не совсем. Перечитайте пример и попробуйте ещё раз.")}</b>${pick===correct?"":`<p class="note">${t("الإجابة الصحيحة:", "Правильный ответ:")} ${e(opts[correct])}</p>`}</div></div>`}</details>`;
}
function b2LessonView() {
  const l=b2Lesson();
  const rule=b2RuleCards(l);
  return b2Wrap(`${rule}${a1head(t("انظر واستمع", "Смотрите и слушайте"),l.title,l.goal)}<article class="panel a1-card stack"><h2>${t("شرح قصير", "Короткое объяснение")}</h2>${b2Text(l.explanation,"u2-phrase")}${b2AudioView(`${l.id}-e`,t("استمع إلى الشرح", "Послушайте объяснение"))}<details><summary>${t("توضيح اختياري", "Дополнительное пояснение")}</summary><p>${e(l.hint)}</p></details></article><article class="panel a1-card stack"><h2>${t("نموذج تطبيقي", "Образец")}</h2>${b2Text(l.model,"u2-phrase")}</article><details class="panel lesson-vocab" open><summary>${t("مفردات الدرس", "Слова урока")}</summary><ul class="b1-vocab">${b2GlossaryRows(l)}</ul></details>${grammarLessonLink("B2", b2UnitId, l.id)}${b2Button(t("انتقل إلى الاستماع", "К аудированию"),"dialogue")}`);
}
function b2Dialogue() {
  const l=b2Lesson();
  return b2Wrap(`${a1head(t("استمع واقرأ", "Слушайте и читайте"),l.title,t("استمع قبل إظهار النص، ثم اقرأ النصّ الآخر قبل التمارين.", "Сначала послушайте запись. Затем прочитайте отдельный текст и переходите к заданиям."))}<article class="panel stack"><h2>${b2Badge("listen")}</h2>${b2AudioView(`${l.id}-l`,b2Badge("listen"))}${b2ListeningText?b2Text(l.listening,"a2-spoken"):""}${b2Button(b2ListeningText?t("أخفِ النص", "Скрыть текст"):t("أظهر النص", "Показать текст"),"transcript","outline")}</article><article class="panel stack"><h2>${b2Badge("read")}</h2>${b2Text(l.reading,"u2-phrase")}</article>${b2Button(t("ابدأ التمارين", "Начать упражнения"),"practice")}`);
}
function b2Shuffled(q,index) {
  const orders = [[0,1,2],[1,2,0],[2,0,1],[0,2,1],[1,0,2],[2,1,0]];
  const offset = [...q.prompt].reduce((sum,c)=>(sum+c.codePointAt(0))%6,0);
  return orders[(offset+index)%6];
}
/* The unit test: twenty questions from the unit's own lessons, stepping through
   its forty items by a stride that shares no factor with forty, so a retake is
   not the same paper and every lesson is reached. Silent until the end. */
function b2TestItems(u) {
  const pool=u.lessons.flatMap((l)=>[
    ...(l.tasks||[]).map((q)=>({...q,kind:q.kind||"choice",clip:null})),
    ...l.q.map((q)=>({...q,reading:l.reading,clip:`${l.id}-l`})),
  ]).filter((q)=>q.kind!=="listen"||b2HasSound(q.clip));
  const n=pool.length,
    start=n?(u.id*7)%n:0,
    out=[];
  /* The stride has to be coprime with the pool size or the walk revisits the
     same few questions: unit 12 has a pool of 7 and a step of 7, so its paper
     served one question seven times, and unit 11 (pool 27, step 3) served nine
     distinct questions twenty times over. Take the intended stride when it is
     coprime and the next coprime one when it is not. */
  const gcd=(a,b)=>(b?gcd(b,a%b):a);
  let step=u.id%2?3:7;
  if(n){step%=n;while(step&&gcd(step,n)!==1)step++;}
  if(!step||!n)step=1;
  for(let k=0;k<20&&k<n;k++)out.push(pool[(start+k*step)%n]);
  return out;
}
/* The three reported bands of the level, so a unit test scores like the exam. */
const b2Bucket = (kind) => (kind==="read"||kind==="listen"||kind==="use"?kind:"use");
/* Authored post-answer explanations, keyed by lesson and question index. The
   key is the lesson without its track prefix ("01.1|q0"). */
const B2_WHY = (() => {
  try {
    return JSON.parse(document.querySelector("#b2-why").textContent);
  } catch (err) {
    return {};
  }
})();
const b2ShortLesson = (id) => String(id || "").replace(/^[a-z]{2}-b2-/, "").replace(/-/g, ".");
const b2WhyFor = (q) => {
  if (!q || !q.whyKey) return undefined;
  const table = B2_WHY[target === "ar" ? "ar" : "ru"] || {};
  return table[q.whyKey];
};
/* An authored «ليش؟» text belongs to one audience. The learner's language here
   is Russian on the Arabic track and Arabic on the Russian track; a card written
   in the other language is withheld rather than shown wrong. */
const whyScriptOkB2 = (text) => {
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
/* An item may carry its explanation inline instead of a table key (the
   authored transfer item does), so the card falls back to it. */
const b2WhyTextOf = (w) =>
  typeof w === "string" ? w : w && typeof w === "object" ? w[target] || w.ar || w.ru || "" : "";
const b2WhyCard = (q) => {
  const text = b2WhyFor(q) || b2WhyTextOf(q && q.why);
  if (!text || !whyScriptOkB2(text)) return "";
  return `<details class="a1-why"><summary class="a1-why-chip">${t("ليش؟", "Почему?")}</summary><div class="a1-why-card" role="note"><span class="a1-why-tag">${t("السبب", "Почему так")}</span><p>${a2BiText(text)}</p></div></details>`;
};
function b2RunQuestions(mode) {
  if(mode==="test") return b2TestItems(b2Unit());
  if(mode==="lesson") {
    const l=b2Lesson();
    /* The pilot beats are lesson data, not generator picks: the guided items
       walk the reasoning through once, the fresh ones hand the same move to
       the learner with no scaffolding. */
    const short=b2ShortLesson(l.id);
    const pilot=(l.tasks||[]).map((q,i)=>({...q,i})).filter((q)=>q.beat!=="transfer").map((q)=>({...q,kind:q.kind||"choice",clip:null,whyKey:`${short}|t${q.i}`}));
    const out=[...pilot, ...l.q.map((q,i)=>({...q,reading:l.reading,clip:`${l.id}-l`,whyKey:`${short}|q${i}`}))];
    /* The authored transfer item takes the last slot: the same rule, a new situation. */
    const tr=(l.tasks||[]).find((q)=>q.beat==="transfer");
    if(tr) out.push({...tr,kind:tr.kind||"choice",clip:null});
    /* The lesson's own sentence, written by the learner: it counts like any
       other question, so the lesson's writing is marked, not just collected. */
    if(l.writeSentence&&l.writeSentence.prompt) out.push({kind:"write",prompt:l.writeSentence.prompt,answers:l.writeSentence.answers||[l.writeSentence.answer]});
    return out;
  }
  if(mode==="review") return b2Units().map((u,i)=>{const l=u.lessons[u.lessons.length-1];return {...l.q[(i*2)%l.q.length],reading:l.reading,clip:`${l.id}-l`};});
  return b2Track().exam?.items ?? [];
}
function b2Fresh(mode, restore=false) {
  const questions=b2RunQuestions(mode);
  const draft=restore ? (mode==="exam"?b2Draft():b2LessonState().quiz) : null;
  const usable=draft?.size===questions.length&&Array.isArray(draft.records);
  b2Run={mode,questions,i:usable?Math.min(Math.max(0,Number(draft.i)||0),questions.length-1):0,
    records:usable?draft.records.slice(0,questions.length):[], heard:new Set(usable&&Array.isArray(draft.heard)?draft.heard:[]), result:null};
}
function b2RunSave() {
  const r=b2Run;
  if(!r||r.mode==="review"||r.mode==="test")return;
  const val={size:r.questions.length,i:r.i,records:r.records,heard:[...r.heard]};
  if(r.mode==="exam") b2State().examDraft=val;
  else b2LessonState().quiz=val;
  a1save();
}

/* The lesson's own sentence, translated and written by the learner. It is the
   last question of the lesson and it counts like the others: three tries, the
   first correct answer scores, and a spent third try scores zero. */
function b2WriteView(){
  const r=b2Run,q=r.questions[r.i],old=r.records[r.i]??{};
  const tries=old.tries||0,left=Math.max(0,3-tries),done=!!old.checked,ok=!!old.ok;
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="test"?t("اختبار الوحدة", "Проверка модуля"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Попрактикуйте то, что выучили");
  const feedback=done
    ?ok
      ?`<div class="panel a1-feedback good" role="status"><span class="official-node">${officialIcon("check")}</span><div><b>${t("إجابة صحيحة.", "Верно.")}</b></div></div>`
      :`<div class="panel a1-feedback retry" role="status"><span class="official-node">${officialIcon("review")}</span><div><b>${t("انتهت المحاولات، فتُحسب خاطئة.", "Попытки закончились, задание считается неверным.")}</b><p class="note">${t("الصواب:", "Верно:")} <bdi dir="${studyDir()}" lang="${target}">${e(q.answers[0])}</bdi></p></div></div>`
    :tries>0
      ?`<div class="panel a1-feedback retry" role="status"><span class="official-node">${officialIcon("review")}</span><div><b>${t("ليست بعد. راجع الكتابة وحاول مرة أخرى.", "Пока нет. Проверьте, что написали, и попробуйте ещё раз.")}</b></div></div>`
      :"";
  return b2Wrap(`${a1head(title,t("الكتابة", "Письмо"))}${bar(r.i+1,r.questions.length)}<p class="note muted">${b2Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task"><h2>${e(q.prompt)}</h2><div class="panel stack a1-write-task"><label class="note muted" for="b2-write-input">${t("جملة كاملة", "Целое предложение")}</label><input id="b2-write-input" class="a1-write-input" type="text" dir="${studyDir()}" lang="${target}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${e(old.text||"")}"${done?" disabled":""}></div>${done?"":`<p class="note muted">${t(`بقيت ${intl(left)} محاولة من ٣. بعدها تُحسب خاطئة.`, `Осталось попыток: ${intl(left)} из 3. После них задание считается неверным.`)}</p>`}${feedback}</article>${done?b2Button(t("تابع", "Далее"),"task-next"):b2Button(t("تحقّق", "Проверить"),"write-check","primary")}`);
}
function b2PracticeView() {
  const r=b2Run;
  if(r.questions[r.i]?.kind==="write")return b2WriteView();
  const q=r.questions[r.i],old=r.records[r.i] ?? {};
  const silent=r.mode==="exam"||r.mode==="test";
  const title=r.mode==="exam"?t("الاختبار الختامي", "Итоговый экзамен"):r.mode==="test"?t("اختبار الوحدة", "Проверка модуля"):r.mode==="review"?t("المراجعة", "Повторение"):t("تدرّب على ما تعلّمته", "Попрактикуйте то, что выучили");
  const verified=old.checked;
  /* A listening item with no recording yet must not stop the lesson. */
  const blocked=q.kind==="listen"&&b2HasSound(q.clip)&&!r.heard.has(b2HeardKey(q,r.i))&&!old.checked;
  const choices=b2Shuffled(q,r.i).map((o)=>`<button type="button" class="outline b1-choice${verified&&!silent?(o===(q.answerIndex??0)?" right":old.pick===o?" wrong":""):old.pick===o?" picked":""}" data-action="b2-pick-${o}" aria-pressed="${old.pick===o}"${verified?" disabled":""}>${b1Phrase(q.options[o])}</button>`).join("");
  /* The clue belongs to the question and the gem bar offers it on demand. It is
     the guided beat's scaffold at the one item where the rule is the point, and
     a plain hint everywhere else. Tests and the exam stay silent. */
  const clue=!silent&&q.why?`<div class="panel a1-guide" data-hint hidden><small class="a1-tag">${q.beat==="guided"?t("الخطوة الأولى", "Первый шаг"):t("تلميح", "Подсказка")}</small><p>${a2BiText(q.why)}</p></div>`:"";
  const feedback=verified&&!silent?`<p class="note" role="status">${old.pick===(q.answerIndex??0)?t("إجابة صحيحة", "Верно"):t("الإجابة الصحيحة:", "Правильный ответ:")+" "+e(q.options[q.answerIndex??0])}</p>`:"";
  return b2Wrap(`${a1head(title,b2Badge(q.kind))}${q.beat === "transfer" ? `<p class="transfer-tag">${t("انقل القاعدة إلى مثال جديد", "Примените правило на новом примере")}</p>` : ""}${bar(r.i+1,r.questions.length)}<p class="note muted">${b2Score(r.i+1,r.questions.length)}</p><article class="panel stack b1-task"><h2>${e(q.prompt)}</h2>${clue}${q.kind==="read"?b2Text(q.reading,"u2-phrase"):q.kind==="listen"?b2AudioView(q.clip,b2Badge("listen")):""}<div class="stack b1-choices">${choices}</div>${feedback}${verified&&!silent?b2WhyCard(q):""}<p class="note" id="b2-task-status" role="status">${blocked?t("استمع حتى نهاية التسجيل أولًا.", "Сначала прослушайте запись до конца."):""}</p></article>${verified?b2Button(t("تابع", "Далее"),"task-next"):b2Button(silent?t("تابع", "Далее"):t("تحقّق", "Проверить"),"task-check","primary",blocked||!Number.isInteger(old.pick))}${silent?b2Button(t("رجوع", "Назад"),"task-prev","outline",r.i===0?"disabled":""):""}${blocked&&!verified?b2Button(t("لا يعمل الصوت؟ تخطَّ", "Звук не работает? Пропустить"),"task-skip","outline"):""}`);
}
function b2Production(mode) {
  const l = mode==="lesson" ? b2Lesson() : b2Track().exam;
  const exam=mode==="exam";
  const prior=mode==="exam-readback";
  const p=exam ? b2ExamPending() : prior ? b2State().lastProduction : b2LessonState();
  const question=p.turn ? l.s[p.turn] : "";
  /* The forward button stays disabled until the written answer exists and the
     learner confirms the spoken part. It says which of the two is missing, so a
     grey button is never a dead end. */
  const missing=prior?"":!p.text.trim()?t("اكتب جوابك أولًا.", "Сначала напишите ответ."):!p.oral?t("أجب شفهيًّا ثم علّم المربّع أدناه.", "Ответьте вслух и отметьте пункт ниже."):"";
  return b2Wrap(`${a1head(t("طبّق بكلامك", "Примените своими словами"),t("الكتابة والمحادثة", "Письмо и устная речь"),t("الإجابات المفتوحة للتدريب والمراجعة. لا تدخل في العلامة التلقائيّة.", "Открытые ответы предназначены для практики и самопроверки. Они не входят в автоматический балл."))}<article class="panel stack"><h2>${t("مهمّة كتابة", "Письменное задание")}</h2><label for="b2-writing">${e(l.w[0])}</label><textarea id="b2-writing" dir="${studyDir()}" lang="${target}" maxlength="2200"${prior?" readonly":""}>${e(p.text)}</textarea><p id="b2-storage-note" class="note" role="status">${b2DeviceNote()}</p><details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(l.w[1])}</p></details></article><article class="panel stack"><h2>${t("مهمّة محادثة", "Устное задание")}</h2><p>${e(l.s[0])}</p>${question?`<p class="note">${t("سؤال متابعة", "Дополнительный вопрос")}</p>${b2Text(question,"u2-phrase")}`:prior?"":b2Button(t("أظهر سؤال المتابعة بعد جوابك", "Открыть дополнительный вопрос после ответа"),"follow-up","outline")}<details><summary>${t("معايير المراجعة", "Критерии самопроверки")}</summary><p>${e(l.c)}</p></details><div class="a1-nav">${b2Button(t("سجّل", "Записать"),"record","outline")}${b2Button(t("أوقف", "Остановить"),"stop","outline",!b2Mic||b2Mic.state!=="recording")}</div><p id="b2-mic-note" class="note" role="status">${t("اختياري: التسجيل يبقى في هذه الصفحة ولا يُرسل أو يُحفظ بعد مغادرتها.", "Необязательно: запись остаётся на этой странице, не отправляется и не сохраняется после выхода.")}</p>${b2MicURL?`<span class="mic-play"><button type="button" class="outline b1-audio" data-mic-play="1" aria-pressed="false">${officialIcon("speaker")}${t("اسمع تسجيلك", "Слушать свою запись")}</button><audio hidden preload="none" src="${e(b2MicURL)}"></audio></span>`:""}<label><input type="checkbox" id="b2-oral-check"${p.oral?" checked":""}${prior?" disabled":""}> ${t("أجبت شفهيًّا وراجعت المعايير", "Я ответил(а) вслух и сверился(-лась) с критериями")}</label>${missing?`<p class="note muted" role="status">${missing}</p>`:""}</article>${b2Button(prior?t("ارجع إلى النتيجة", "К результатам"):exam?t("راجع الإجابات", "К проверке ответов"):t("أنه الدرس", "Завершить урок"),prior?"score":exam?"exam-open-done":"finish","primary",!prior&&(!p.text.trim()||!p.oral))}`);
}
function b2LessonResult() {
  const l=b2Lesson(), p=b2LessonState(l);
  const next=b2Unit().lessons.findIndex((x)=>x.id===l.id)+1;
  return b2Wrap(`${a2Top(b2Label(),t("أكملت الدرس", "Урок завершён"),l.title)}${cgCelebrateLayer("B2", p.score??0, b2RunQuestions("lesson").length, l.title, `lesson-${next-1}`)}<article class="panel stack"><h2>${b2ObjectiveLabel()}</h2><p>${b2Score(p.score??0,b2RunQuestions("lesson").length)}</p><p>${t("الجملة المترجمة تُحتسب في العلامة. المهمّة الكتابية المفتوحة والمحادثة للتدريب، بلا علامة آلية.", "Переведённое предложение входит в балл. Открытое письменное задание и устная часть — для практики, без автоматической оценки.")}</p></article>${(p.score??0) * 2 < b2RunQuestions("lesson").length ? b2Button(t("إعادة الدرس", "Пройти урок заново"), `lesson-${next-1}`) : b2Button(next<b2Unit().lessons.length?t("الدرس التالي", "Следующий урок"):t("العودة إلى الوحدة", "К модулю"),next<b2Unit().lessons.length?`lesson-${next}`:`unit-${b2UnitId}`)}`);
}
function b2Final() {
  /* Every unit that has lessons can be reviewed. The old count only accepted
     units with exactly four lessons, so with twelve units the review button
     stayed blocked forever and the final exam could never be opened. */
  const n=b2Units().filter((u)=>u.lessons.length>0).length;
  return b2Wrap(`${a2Top(b2Label(),b2FinalName())}<article class="panel stack"><h2>${t("راجع ما تعلّمته", "Повторите изученное")}</h2><p>${t("تتدرّب على سؤال من كل وحدة قبل الاختبار.", "Перед экзаменом выполните по заданию из каждого модуля.")}</p>${b2Button(t("ابدأ المراجعة", "Начать повторение"),"review","primary",n!==b2Units().length,t("المراجعة غير متاحة بعد.", "Повторение пока недоступно."))}</article><article class="panel stack"><h2>${t("الاختبار الختامي", "Итоговый экзамен")}</h2><p>${t("مواد جديدة، مع نتيجة منفصلة للقراءة والاستماع واللغة.", "Новые материалы и отдельные баллы за чтение, аудирование и языковые средства.")}</p>${b2Button(t("افتح الاختبار", "Открыть экзамен"),"exam","primary",!(b2State().review||examUnlocked())||!b2Track().exam,!b2Track().exam?t("لا يوجد اختبار جاهز لهذا المستوى بعد.", "Экзамен для этого уровня ещё не готов."):t("أكمل المراجعة أولًا ليُفتح الاختبار.", "Сначала пройдите повторение, чтобы открыть экзамен."))}${b2State().best?b2Button(t("نتيجتي السابقة", "Мой предыдущий результат"),"last-score","outline"):""}</article>`);
}
function b2Exam() {
  const missing=!b2Track().exam || b2Track().exam.items.some((q)=>q.kind==="listen"&&!b2HasSound(q.clip));
  return b2Wrap(`${a2Top(b2Label(),t("الاختبار الختامي", "Итоговый экзамен"),t("أجب عن الأسئلة كلّها قبل الإرسال.", "Ответьте на все задания перед отправкой."))}${examSectionList(b2Track().exam, b2Bucket, b2WriteBank().length ? 10 : 0, b2SpeakingOn() ? 10 : 0, b2FullMax((b2Track().exam?.items || []).length))}${missing?`<p class="note">${t("الاختبار غير متاح قبل اكتمال تسجيلاته.", "Экзамен недоступен до добавления записей.")}</p>`:""}<article class="panel stack">${b2Button(b2Draft()?t("تابع الاختبار", "Продолжить экзамен"):t("ابدأ الاختبار", "Начать экзамен"),"exam-start","primary",missing)}${b2Draft()?(b2Restart?b2Button(t("احذف مسوّدة هذه المحاولة فقط", "Удалить только черновик этой попытки"),"exam-clear","outline")+b2Button(t("إلغاء", "Отмена"),"exam-cancel","outline"):b2Button(t("ابدأ محاولة جديدة", "Начать новую попытку"),"exam-restart","outline")):""}</article>`);
}
function b2Confirm() {
  const r=b2Run;
  return b2Wrap(`${a2Top(b2Label(),t("أرسل الإجابات", "Отправка ответов"),t("راجع إجاباتك أو عدّلها قبل الإرسال.", "Проверьте или измените ответы перед отправкой."))}<div class="b1-links">${r.questions.map((q,i)=>b2Button(String(intl(i+1)),`edit-${i}`,"outline")).join("")}</div>${b2Button(t("راجع الكتابة والمحادثة", "К письму и устной части"),"exam-open-edit","outline")}${b2Button(t("سلّم وكمّل للكتابة", "Сдать и продолжить к письму"),"submit","primary",r.questions.some((_,i)=>!r.records[i]?.checked)||!b2ExamPending().text.trim()||!b2ExamPending().oral)}`);
}
/* The reasons behind this run's items, as plain text for the review list. */
function b2ReviewBlock(){
  /* A graded writing section joins the post-submit walk: each miss shows what
     the learner wrote and the accepted answer. */
  const w=b2Run?.mode==="exam"?writeReviewItems(b2WriteBank(), b2WriteRun?.values):{items:[],recs:[]};
  return runReviewBlock([...(b2Run?.questions||[]),...w.items], [...(b2Run?.records||[]),...w.recs], (q)=>b2WhyFor(q)||b2WhyTextOf(q&&q.why));
}
function b2ScoreView() {
  if(b2Run?.mode==="test"){
    const x=b2Run.result,u=b2Unit();
    return b2Wrap(`${a2Top(b2Label(),t("نتيجة اختبار الوحدة","Результат проверки модуля"),u.title)}${cgExamLayer("B2", x.passed, x.total, x.max, u.title, false, { gems: 30, points: 30, key: `B2:unit:${u.id}` })}<article class="panel stack"><h2>${x.passed?t("اجتزت اختبار الوحدة","Проверка модуля пройдена"):t("لم تجتز هذه المرّة","В этот раз не сдано")}</h2><p>${t(`أجبت إجابة صحيحة عن ${intl(x.total)} من ${intl(x.max)}.`,`Верных ответов: ${intl(x.total)} из ${intl(x.max)}.`)}</p><p class="note muted">${t(`النجاح من نصف العلامة: ${intl(Math.ceil(x.max/2))} من ${intl(x.max)}.`,`Для зачёта нужна половина: ${intl(Math.ceil(x.max/2))} из ${intl(x.max)}.`)}</p></article>${b2ReviewBlock()}<div class="b1-links">${b2Button(t("أعد المحاولة","Попробовать снова"),"test-retry")}${b2Button(t("العودة إلى الوحدة","К модулю"),"test-back","outline")}</div>${listNextUnitCard({level:"B2",units:b2Units(),id:u.id,tail:{id:b2FinalId(),title:b2FinalName(),desc:t("مراجعة ثم أسئلة في مواقف جديدة","Повторение и задания в новых ситуациях"),action:"b2-final"},nextLevel:"C1"})}`,"b1-test");
  }
  const result=b2Run?.result??b2State().best;
  const review=b2Run?.mode==="review";
  return b2Wrap(`${a2Top(b2Label(),review?t("أنهيت المراجعة", "Повторение завершено"):t("نتيجة الاختبار", "Результат экзамена"))}${(result.mode==="exam"||b2Run?.mode==="exam") ? cgExamLayer("B2", result.passed, result.total, result.max, b2Label(), false, true) : ""}<article class="panel stack"><h2>${review?t("نتيجة المراجعة", "Результат повторения"):result.mode==="exam"?t("نتيجتك في الاختبار", "Результат экзамена"):b2ObjectiveLabel()}</h2><p>${review?b2Score(result.total,result.max):b2Score(result.total,result.max,result.max)}</p>${review?"":`<p class="note muted">${t(`النجاح من نصف العلامة: ${intl(window.LISAN_MARKS.markHalf(result.max))} من ${intl(result.max)}.`, `Для зачёта нужна половина: ${intl(window.LISAN_MARKS.markHalf(result.max))} из ${intl(result.max)}.`)}</p>`}${review?"":`<p>${result.mode==="exam"?(result.speakingUnscored?speakUnscoredNote():(result.passed?t("اجتزت الاختبار.", "Экзамен сдан."):t("لم تجتز الاختبار هذه المرة.", "В этот раз экзамен не сдан."))):(result.passed?t("استوفيت شروط الجزء الموضوعي.", "Условия автоматической части выполнены."):t("لم تستوفِ شروط الجزء الموضوعي بعد.", "Условия автоматической части пока не выполнены."))}</p><ul>${Object.entries(result.scores).map(([k,v])=>`<li>${b2Badge(k)}: ${b2Score(v,result.maxes?.[k]??v)}</li>`).join("")}${result.mode==="exam"?`<li>${e(t("الكتابة", "Письмо"))}: ${b2Score(result.writing||0,10)}</li><li>${e(t("المحادثة", "Говорение"))}: ${result.speakingUnscored ? t("— لم تُقيَّم", "— не проверено") : b2Score(result.speaking||0,10)}</li>`:""}</ul>${result.mode==="exam"&&result.note?`<p class="note exam-teacher">${dirPrompt(result.note)}</p>`:""}${result.mode==="exam"&&result.strengths&&result.strengths.length?`<div class="exam-fb"><h4>${e(t("نقاط قوية", "Сильные стороны"))}</h4><ul>${result.strengths.map((v)=>`<li>${dirPrompt(String(v))}</li>`).join("")}</ul></div>`:""}${result.mode==="exam"&&result.improvements&&result.improvements.length?`<div class="exam-fb"><h4>${e(t("ما تحسّنه", "Что улучшить"))}</h4><ul>${result.improvements.map((v)=>`<li>${dirPrompt(String(v))}</li>`).join("")}</ul></div>`:""}`}<p class="note b2-device-note">${b2DeviceNote()}</p></article>${review?"":b2ReviewBlock()}${result.mode==="exam"&&result.speakingUnscored&&b2Run?b2Button(t("أعد المحادثة", "Повторить устную часть"),"exam-retry-speak"):""}${review?b2Button(t("افتح الاختبار", "Открыть экзамен"),"exam"):(b2State().lastProduction&&String(b2State().lastProduction.text||"").trim())?b2Button(t("راجع آخر إجابة مفتوحة", "Последний открытый ответ"),"exam-readback"):""}${b2Button(t("العودة إلى المراجعة والاختبار", "К повторению и экзамену"),"final","outline")}`);
}
/* Writing and speaking run after the objective paper and before it is graded. */
function b2ExamWriteView() {
  const bank = b2WriteBank();
  const run = b2WriteRun || { i: 0, values: [], score: 0, said: "" };
  const q = bank[Math.min(run.i, bank.length - 1)] || { p: "", answers: [] };
  return b2Wrap(
    `${a2Top(b2Label(), t("قسم الكتابة", "Раздел «Письмо»"), t(`السؤال ${intl(40 + run.i + 1)} من ${intl(b2FullMax(40))}`, `Задание ${40 + run.i + 1} из ${b2FullMax(40)}`))}<article class="panel stack"><p class="a2-target-copy">${dirPrompt(q.p)}</p><input id="b2write-input" class="a1-write-input" type="text" dir="${studyDir()}" lang="${target}" autocomplete="off" autocapitalize="none" spellcheck="false">${run.said ? `<p class="note" role="status">${e(run.said)}</p>` : ""}${b2Button(t("تحقّق", "Проверить"), "exam-write-check", "primary")}</article>`,
    "exam",
  );
}
function b2ExamSpeakView() {
  const s = b2SpeakRun || { state: "idle" };
  /* A submit that never answers must not leave the record button dead:
     a grading state older than 45 s is treated as finished so the learner can
     record again. */
  const busy =
    s.state === "pending" ||
    s.state === "recording" ||
    (s.state === "grading" && (!s.at || Date.now() - s.at < 45000));
  const ready = s.state === "ready" || s.state === "graded" || s.state === "failed";
  return b2Wrap(
    `${a2Top(b2Label(), t("قسم المحادثة", "Раздел «Устная часть»"), t(`السؤال ٥١ من ${intl(b2FullMax(40))}`, `Задание 51 из ${b2FullMax(40)}`))}<article class="panel stack"><p class="a2-target-copy">${dirPrompt(B2_SPEAK().prompt)}</p><ul class="exam-moves">${B2_SPEAK()
      .moves.map((m) => `<li><bdi dir="${studyDir()}">${e(m)}</bdi></li>`)
      .join("")}</ul>${s.url ? `<audio controls src="${s.url}" class="a1-speak-play"></audio>` : ""}<div class="rehearsal-actions">${
      s.state === "recording"
        ? b2Button(t("أوقف التسجيل", "Остановить запись"), "exam-speak-stop", "outline")
        : b2Button(t("سجّل صوتك", "Записать голос"), "exam-speak-record", "outline", busy)
    }${ready ? b2Button(t("أرسل الإجابة", "Отправить ответ"), "exam-speak-submit", "primary") : ""}${(["idle","failed","error","pending"].includes(s.state))?b2Button(t("أكمل بلا علامة المحادثة", "Завершить без оценки устной части"), "exam-speak-skip", "outline"):""}</div>${
      busy && s.state === "grading" ? `<p class="note" role="status">${t("جارٍ التصحيح…", "Проверяем…")}</p>` : ""
    }${s.state === "failed" ? `<p class="note" role="status">${speakFailNote(s.why)}</p>` : ""}${
      s.state === "pending" ? `<p class="note" role="status">${t("بانتظار إذن الميكروفون…", "Ждём разрешения на микрофон…")}</p>` : s.state === "error" ? `<p class="note" role="status">${s.why === "denied" ? t("لم تسمح باستخدام الميكروفون. اسمح به ثم أعد المحاولة، أو أكمل بلا علامة للمحادثة.", "Вы не разрешили микрофон. Разрешите и попробуйте снова или завершите без оценки устной части.") : s.why === "timeout" ? t("لم يصل ردّ من الميكروفون. أعد المحاولة، أو أكمل بلا علامة للمحادثة.", "Микрофон не ответил. Попробуйте снова или завершите без оценки устной части.") : t("لا يمكن الوصول إلى الميكروفون.", "Нет доступа к микрофону.")}</p>` : ""
    }</article>`,
    "exam",
  );
}
function b2ExamWriteCheck() {
  const bank = b2WriteBank();
  const run = b2WriteRun || { i: 0, values: [], score: 0, said: "" };
  const q = bank[run.i] || bank[bank.length - 1];
  const input = document.querySelector("#b2write-input");
  const value = input ? input.value : "";
  if (!value.trim()) return;
  const ok = writeAnswerOk(q.answers, value);
  run.values[run.i] = value;
  if (ok) run.score += 1;
  run.said = t("تم التسجيل.", "Записано.");
  run.i += 1;
  b2WriteRun = run;
  if (run.i >= bank.length) {
    b2SpeakRun = null;
    stage = "b2-exam-speak";
  }
  render({ move: true });
}
function b2ExamSpeakRecord() {
  speakSet = (v) => {
    b2SpeakRun = v;
    render({ move: true });
  };
  a1SpeakRecord(120000);
}
async function b2ExamSpeakSubmit() {
  const s = b2SpeakRun;
  if (!s || !s.url || s.state === "grading") return;
  const audio = speakAudioB64(s);
  if (speakAudioTooSmall(audio)) {
    b2SpeakRun = { ...s, state: "failed", why: "empty" };
    render({ move: true });
    return;
  }
  b2SpeakRun = { ...s, state: "grading", at: Date.now() };
  render({ move: true });
  try {
    const res = await lisanGradeFetch({
        learner_id: a1LearnerId(),
        level: "B2",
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
      b2SpeakRun = { ...s, state: "failed", why };
      render({ move: true });
      return;
    }
    b2SpeakRun = {
      ...s,
      state: "graded",
      score: Math.max(0, Math.min(10, Math.round(data.score))),
      note: String(data.teacher_note || ""),
      strengths: Array.isArray(data.strengths) ? data.strengths : [],
      improvements: Array.isArray(data.improvements) ? data.improvements : [],
    };
    b2FinishRun();
  } catch (err) {
    b2SpeakRun = { ...s, state: "failed", why: "network" };
    render({ move: true });
  }
}
function b2FinishRun() {
  /* The fanfare the A1-B1 result screens play. It was never wired on this
     level, so finishing a run here was silent. */
  /* A failed paper must not open with the completion buzz and then the loss
     sound: the buzz belongs to a pass. The verdict is decided below, so the buzz
     waits for it. */
  const r=b2Run;
  if(r.questions.some((_,i)=>!r.records[i]?.checked))return;
  const scores={read:0,listen:0,use:0},maxes={read:0,listen:0,use:0};
  r.questions.forEach((q,i)=>{maxes[b2Bucket(q.kind)]++;if(r.records[i].pick===(q.answerIndex??0))scores[b2Bucket(q.kind)]++;});
  const objective=Object.values(scores).reduce((a,b)=>a+b,0);
  /* Exam mode adds the two scored halves; a test or a review does not. */
  const writing=b2WriteRun?b2WriteRun.score:0;
  const speakingGraded=!!(b2SpeakRun&&b2SpeakRun.state==="graded");
  const speaking=speakingGraded?b2SpeakRun.score:0;
  const scored=r.mode==="exam";
  const total=objective+(scored?writing+speaking:0);
  /* Each band is scored out of its own number of questions. The result screen
     printed every band "out of 6", so a 12-point reading section read as
     «٨ من ٦» - impossible on its face. */
  const max=scored?b2FullMax(r.questions.length):r.questions.length;
  r.result={speakingUnscored:scored&&!speakingGraded,scores,maxes,total,max,objective,writing,speaking,mode:r.mode,passed:scored?(window.LISAN_MARKS.markPassed(total,max)):r.mode==="test"&&window.LISAN_MARKS.markPassed(total,max),
    note:scored?((b2SpeakRun&&b2SpeakRun.note)||""):"",
    strengths:scored?cgStrengths(b2SpeakRun&&b2SpeakRun.strengths):[],
    improvements:scored&&b2SpeakRun&&Array.isArray(b2SpeakRun.improvements)?b2SpeakRun.improvements:[]};
  /* The completion buzz belongs to a run that ended well: on a failed paper it
     used to land right before the loss sound. */
  if (r.mode === "review" || (r.result.passed && r.mode !== "exam")) { try { buzz("complete"); } catch (_) {} }
  if(r.mode==="review")b2State().review=true;
  else if(r.mode==="test"){
    const all=b2State().tests??{},
      old=all[b2Unit().id],
      now={correct:total,total:r.questions.length,passed:r.result.passed,date:new Date().toISOString().slice(0,10)};
    if(!old||(now.passed&&!old.passed)||(old.passed===now.passed&&now.correct>=old.correct))b2State().tests={...all,[b2Unit().id]:now};
    a1save(); return b2Go("score");
  }
  else {
    const prior=b2State().best;
    /* An ungraded speaking run is not a finished attempt: it must never
       become the stored best, and a scored run replaces one that is. */
    const unscored=!!r.result.speakingUnscored;
    if(!unscored&&(!prior||prior.speakingUnscored||(r.result.passed&&!prior.passed)||(r.result.passed===prior.passed&&r.result.total>=prior.total)))b2State().best=r.result;
    /* The exam no longer collects the open production, so an empty one must
       not be stored and then offered back as «your last answer». */
    if(String(b2ExamPending().text||"").trim()) b2State().lastProduction={...b2ExamPending()};
    b2State().attempts=(b2State().attempts??0)+1;
    b2NewAttempt();
  }
  a1save(); b2Go("score");
}
function b2StopMedia() {
  b2MicOwner++;
  clearTimeout(b2MicTimer);
  if(b2Mic&&b2Mic.state!=="inactive")b2Mic.stop();
  b2Mic?.stream.getTracks().forEach((tr)=>tr.stop());
  b2Mic=null;
  if(b2MicURL)URL.revokeObjectURL(b2MicURL);
  b2MicURL="";
}
function b2StopPlayback() {
  mount.querySelectorAll('.b2-page audio').forEach((a)=>{ if(!a.paused)a.pause(); });
}
function b2Go(next, move=true) {
  if(move)b2StopPlayback();
  const dest=`b2-${next}`;
  if(stage!==dest && ["b2-write","b2-exam-production","b2-exam-readback"].includes(stage))b2StopMedia();
  a1stop(); stage=dest; render({move});
}
async function b2Record() {
  if(b2Mic?.state==="recording")return;
  /* A dismissed permission prompt never rejects, it simply never answers: the
     record button then looks alive and does nothing. The wait is bounded and
     the card says what happened, so both ways out stay reachable. */
  const speaking=stage==="b2-exam-speak";
  let wait=0;
  if(speaking){
    b2SpeakRun={...(b2SpeakRun||{}),state:"pending",at:Date.now()};
    render();
    wait=setTimeout(()=>{if((b2SpeakRun||{}).state==="pending"){b2SpeakRun={...(b2SpeakRun||{}),state:"error",why:"timeout"};render();}},8000);
  }
  b2StopMedia();
  const owner=b2MicOwner;
  const startStage=stage;
  let stream;
  try {
    if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==="undefined")throw Error("unsupported");
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    clearTimeout(wait);
    if(owner!==b2MicOwner||stage!==startStage){stream.getTracks().forEach((tr)=>tr.stop());return;}
    const rec=new MediaRecorder(stream), buffers=[];
    rec.addEventListener("dataavailable",(evt)=>{if(evt.data.size)buffers.push(evt.data);});
    rec.addEventListener("stop",()=>{
      stream.getTracks().forEach((tr)=>tr.stop());
      clearTimeout(b2MicTimer);
      if(owner!==b2MicOwner||stage!==startStage)return;
      b2Mic=null;
      if(buffers.length)b2MicURL=URL.createObjectURL(new Blob(buffers,{type:rec.mimeType}));
      render();
    });
    rec.addEventListener("error",()=>{if(owner===b2MicOwner){b2StopMedia();render();}});
    b2Mic=rec;rec.start();b2MicTimer=setTimeout(()=>{if(rec.state==="recording")rec.stop();},90000);
    render();
    document.querySelector("#b2-mic-note").textContent=t("التسجيل جارٍ. الحدّ الأقصى ٩٠ ثانية.", "Идёт запись. Не более 90 секунд.");
  } catch (err) {
    clearTimeout(wait);
    stream?.getTracks().forEach((tr)=>tr.stop());
    if(speaking&&owner===b2MicOwner&&stage===startStage){
      b2SpeakRun={...(b2SpeakRun||{}),state:"error",why:err&&err.name==="NotAllowedError"?"denied":"failed"};
      render();
    }
    if(owner===b2MicOwner&&stage===startStage) {
      b2Mic=null;
      document.querySelector("#b2-mic-note").textContent=t("لم يُفتح الميكروفون. يمكنك الإجابة بصوتك دون تسجيل.", "Микрофон недоступен. Можно ответить вслух без записи.");
    }
  }
}
function b2OpenLesson(l) {
  b2UnitId=l.unit;
  b2LessonId=l.id;
  b2ListeningText=false;
  b2RulePick={};
  b2Run=null;
  b2Go("lesson");
}
function b2Up() {
  return ({"b2-map":"course-levels","b2-unit":"b2-map","b2-vocab":"b2-map","b2-book":"b2-map","b2-progress":"b2-map","b2-lesson":"b2-unit","b2-dialogue":"b2-lesson",/* Mid-paper, the way back is the review-and-send screen, not the exam intro:
       landing on the intro parks the learner one tap from «ابدأ محاولة جديدة». */
"b2-practice":b2Run?.mode==="exam"||b2Run?.mode==="test"?"b2-unit":b2Run?.mode==="review"?"b2-final":"b2-dialogue","b2-write":"b2-practice","b2-result":"b2-unit","b2-final":"b2-map","b2-exam":"b2-final","b2-confirm":"b2-unit","b2-score":"b2-final","b2-exam-production":"b2-practice","b2-exam-readback":"b2-score","b2-exam-write":"b2-practice","b2-exam-speak":"b2-practice"})[stage]??null;
}
function b2UpLabel(dest) {
  if(dest==="b2-map")return t("العودة إلى وحدات B2", "К модулям B2");
  if(dest==="b2-dialogue")return t("العودة إلى الاستماع والقراءة", "К аудированию и чтению");
  if(dest==="b2-unit")return t("العودة إلى الوحدة", "К модулю");
  if(dest==="b2-lesson")return t("العودة إلى الدرس", "К уроку");
  if(dest==="b2-practice")return t("العودة إلى الأسئلة", "К заданиям");
  if(dest==="b2-exam")return t("العودة إلى الاختبار", "К экзамену");
  if(dest==="b2-confirm")return t("العودة إلى الإرسال", "К отправке");
  if(dest==="b2-final")return t("العودة إلى المراجعة والاختبار", "К повторению и экзамену");
  if(dest==="b2-score")return t("العودة إلى النتيجة", "К результатам");
  return null;
}
function b2Back() {
  const dest=b2Up();
  if(!dest)return;
  b2StopPlayback();
  if(["b2-write","b2-exam-production","b2-exam-readback"].includes(stage))b2StopMedia();
  if(stage==="b2-practice"||stage==="b2-confirm")b2RunSave();
  if(stage==="b2-exam")b2Restart=false;
  a1stop();stage=dest;render({move:true});
}
function b2Action(action) {
  /* An ungraded speaking section is not a fail: the learner can record it again
     and the paper is judged again with the writing score it already earned. */
  if (action === "b2-exam-retry-speak") {
    b2SpeakRun = null;
    stage = "b2-exam-speak";
    render({ move: true });
    return;
  }
  const a=action.slice(3),r=b2Run;
  if(a==="map"&&stage==="course-levels")return b2Go("map");
  if(stage==="course-levels")return;
  /* Every stage that renders a speaker button must answer it. The exam
     listening items reuse this button, and the old stage whitelist left them
     silent: the tap set nothing and play() was never called, so the listening
     gate never opened and the item could only be skipped. */
  if(a.startsWith("word-")){
    const id=a.slice(5);
    if(!b2HasSound(id))return;
    /* The clip map is the only source of truth: the player element used to be
       expected in the page and never rendered, so every speaker button on this
       level was silent. It is created on first tap from the clip for this id. */
    let audio=mount.querySelector(`audio[data-b2-id="${id}"]`);
    if(!audio){
      audio=document.createElement("audio");
      audio.dataset.b2Id=id;
      audio.className="b2-inline";
      audio.preload="auto";
      audio.setAttribute("playsinline","");
      audio.src=b2Audio[id];
      mount.appendChild(audio);
    }
    if(!audio.paused){audio.pause();return;}
    audio.currentTime=0;
    if(window.LISAN_AUDIO_RING)window.LISAN_AUDIO_RING(mount.querySelector(`button[data-action="b2-word-${id}"]`),true);
    return audio.play().catch(()=>{
      const live=mount.querySelector(`button[data-action="b2-word-${id}"]`);
      if(live)live.setAttribute("aria-pressed","false");
      if(live&&window.LISAN_AUDIO_RING)window.LISAN_AUDIO_RING(live,false);
      announcer.textContent=t("تعذّر تشغيل التسجيل.", "Не удалось воспроизвести запись.");
    });
  }
  const m=/^(unit|lesson|book|pick|edit|rulepick)-(\d+)(?:-(\d+))?$/.exec(a);
  if(m){
    const i=Number(m[2]);
    if(m[1]==="unit"&&b2Units()[i-1]?.lessons.length){b2UnitId=i;return b2Go("unit");}
    if(m[1]==="rulepick"&&stage==="b2-lesson"&&m[3]!=null){b2RulePick={...(b2RulePick||{}),[`${b2UnitId}:${i}`]:Number(m[3])};return render();}
    if(m[1]==="lesson"&&b2Unit().lessons[i])return b2OpenLesson(b2Unit().lessons[i]);
    if(m[1]==="book"&&b2Units()[i-1]?.lessons[Number(m[3])])return b2OpenLesson(b2Units()[i-1].lessons[Number(m[3])]);
    if(m[1]==="pick"&&stage==="b2-practice"&&i<3&&!r.records[r.i]?.checked){r.records[r.i]={pick:i,checked:false};b2RunSave();
      mount.querySelectorAll('[data-action^="b2-pick-"]').forEach((el)=>el.setAttribute("aria-pressed", String(el.dataset.action===action)));
      const go=mount.querySelector('[data-action="b2-task-check"]');
      if(go)go.disabled=r.questions[r.i].kind==="listen"&&b2HasSound(r.questions[r.i].clip)&&!r.heard.has(b2HeardKey(r.questions[r.i],r.i));
      return;}
    if(m[1]==="edit"&&stage==="b2-confirm"&&r.mode==="exam"&&r.questions[i]){r.i=i;r.returnConfirm=true;r.records[i]={pick:r.records[i]?.pick,checked:false};b2RunSave();return b2Go("practice");}
    return;
  }
  if(a==="resume"&&b2First())return b2OpenLesson(b2First());
  if(["vocab","book","progress","final"].includes(a))return b2Go(a);
  if(a==="dialogue"&&stage==="b2-lesson")return b2Go("dialogue");
  if(a==="transcript"&&stage==="b2-dialogue"){b2ListeningText=!b2ListeningText;return render();}
  if(a==="practice"&&stage==="b2-dialogue"){b2Fresh("lesson",true);return b2Go("practice");}
  if(a==="test"&&stage==="b2-unit"&&unitTestOpen(b2Unit().lessons.every((l)=>b2State().lessons[l.id]?.complete))){b2Fresh("test");return b2Go("practice");}
  if(a==="test-retry"&&b2Run?.mode==="test"){b2Fresh("test");return b2Go("practice");}
  if(a==="test-back"&&stage==="b2-score"){b2Run=null;return b2Go("unit");}
  if(a==="review"&&b2RunQuestions("review").length>0){b2Fresh("review");return b2Go("practice");}
  if(a==="exam"&&(b2State().review||examUnlocked())&&b2Track().exam){b2Restart=false;return b2Go("exam");}
  if(a==="exam-start"&&stage==="b2-exam"&&b2Track().exam&&!b2Track().exam.items.some((q)=>q.kind==="listen"&&!b2HasSound(q.clip))){b2Fresh("exam",true);return b2Go("practice");}
  if(stage==="b2-exam"&&["exam-restart","exam-cancel","exam-clear"].includes(a)){
    if(a==="exam-clear"&&b2Restart){b2NewAttempt(); a1save();}
    b2Restart=a==="exam-restart";return render();
  }
  if(a==="task-check"&&stage==="b2-practice"){
    const q=r.questions[r.i], item=r.records[r.i];
    if(!item||!Number.isInteger(item.pick)||item.checked||(q.kind==="listen"&&!r.heard.has(b2HeardKey(q,r.i))))return;
    /* One sound rule for the whole app: the marimba for a hit, the low pair
       for a miss. */
    buzz(item.pick===(q.answerIndex??0)?"good":"retry");
    item.checked=true;b2RunSave();
    /* Omar: in an exam the pick is the answer. One press of تابع saves it and
       moves on, so there is no separate save step. */
    if(r.mode==="exam"||r.mode==="test"){
      if(r.i<r.questions.length-1){r.i++;b2RunSave();return b2Go("practice");}
      if(r.mode==="test")return b2FinishRun();
      /* The paper is not over at the last question: an exam goes on into
         its writing and speaking sections, which is what the old next
         handler did before this button took over the commit. */
      b2WriteRun={i:0,values:[],score:0,said:""};b2SpeakRun=null;return b2Go("exam-write");
    }
    /* Lesson and review: the answer is marked here, so the screen has to
       repaint with the feedback and «تابع». It used to fall through with no
       render, and the question froze on its answered state - the review run
       could not be finished at all. */
    return render({ focus: "b2-task-next" });
  }
  /* A recording that will not play must not trap the learner on one question:
     skipping leaves it unanswered and moves on. */
  if(a==="task-skip"&&stage==="b2-practice"){
    const q=r.questions[r.i],item=(r.records[r.i]??={});
    if(!q||item.checked)return;
    item.pick=-1;item.checked=true;b2RunSave();return render({focus:"b2-task-next"});
  }
  if(a==="write-check"&&stage==="b2-practice"){
    const q=r.questions[r.i],item=(r.records[r.i]??={});
    if(!q||q.kind!=="write"||item.checked)return;
    const val=(mount.querySelector("#b2-write-input")?.value||"").trim();
    if(!val)return;
    item.tries=(item.tries||0)+1;item.text=val;
    const good=writeAnswerOk(q.answers,val);
    buzz(good?"good":"retry");
    if(good){item.ok=true;item.checked=true;item.pick=0;}
    else if(item.tries>=3){item.ok=false;item.checked=true;item.pick=-1;}
    b2RunSave();return render({focus:item.checked?"b2-task-next":"b2-write-input"});
  }
  if(a==="task-prev"&&stage==="b2-practice"&&(r.mode==="exam"||r.mode==="test")&&r.i>0){
    /* Back to the previous question with its saved pick, editable, saving the
       same way. Nothing about correctness is shown. */
    r.i--;
    const prevRec=r.records[r.i];
    if(prevRec)prevRec.checked=false;
    b2RunSave();return b2Go("practice");
  }
  if(a==="task-next"&&stage==="b2-practice"&&r.records[r.i]?.checked){
    if(r.mode==="exam"&&r.returnConfirm){r.returnConfirm=false;return b2Go("confirm");}
    if(r.i<r.questions.length-1){r.i++;b2RunSave();return b2Go("practice");}
    if(r.mode==="exam"){
      /* One continuous exam: the last question opens the writing section, and
         the paper is graded once, after the speaking task. */
      b2WriteRun={i:0,values:[],score:0,said:""};
      b2SpeakRun=null;
      return b2Go("exam-write");
    }
    if(r.mode==="review"||r.mode==="test")return b2FinishRun();
    return b2Go("write");
  }
  if(a==="submit"&&stage==="b2-confirm"&&r?.mode==="exam"&&b2ExamPending().text.trim()&&b2ExamPending().oral){
    b2WriteRun={i:0,values:[],score:0,said:""};
    b2SpeakRun=null;
    stage="b2-exam-write";
    return render({move:true});
  }
  if(stage==="b2-exam-write"&&a==="exam-write-check")return b2ExamWriteCheck();
  if(stage==="b2-exam-speak"&&a==="exam-speak-record")return b2ExamSpeakRecord();
  if(stage==="b2-exam-speak"&&a==="exam-speak-stop")return a1SpeakStop();
  if(stage==="b2-exam-speak"&&a==="exam-speak-submit")return b2ExamSpeakSubmit();
  if(stage==="b2-exam-speak"&&a==="exam-speak-skip"){
    b2SpeakRun={state:"skipped",score:0};
    b2FinishRun();
    return;
  }
  if(a==="last-score"&&b2State().best){b2Run=null;return b2Go("score");}
  if(a==="exam-readback"&&stage==="b2-score"&&b2State().lastProduction)return b2Go("exam-readback");
  if(a==="score"&&stage==="b2-exam-readback")return b2Go("score");
  if(a==="exam-open-edit"&&stage==="b2-confirm")return b2Go("exam-production");
  if(["b2-write","b2-exam-production","b2-exam-readback"].includes(stage)){
    const exam=stage==="b2-exam-production";
    const p=exam?b2ExamPending():b2LessonState();
    if(a==="exam-open-done"&&exam&&p.text.trim()&&p.oral)return b2Go("confirm");
    if(a==="follow-up"&&!p.turn){const i=exam?(b2State().attempts??0):Number(b2LessonId.match(/\d$/)?.[0])||1;p.turn=1+(i%2);a1save();return render();}
    if(a==="record")return b2Record();
    if(a==="stop"&&b2Mic?.state==="recording")return b2Mic.stop();
    if(a==="finish"&&!exam&&p.text.trim()&&p.oral&&r?.mode==="lesson"&&r.questions.every((_,i)=>r.records[i]?.checked)){
      p.score=r.records.filter((x,i)=>x.pick===(r.questions[i].answerIndex??0)).length;p.complete=true;delete p.quiz;a1save();cgLessonDone("B2",p.score===r.questions.length);return b2Go("result");
    }
  }
}
function b2Events() {
  mount.addEventListener("play",(event)=>{
    const current=event.target;
    if(!current.closest(".b2-page"))return;
    mount.querySelectorAll('.b2-page audio').forEach((a)=>{if(a!==current&&!a.paused)a.pause();});
    if(current.classList.contains("b2-inline"))mount.querySelector(`button[data-action="b2-word-${current.dataset.b2Id}"]`)?.setAttribute("aria-pressed","true");
  },true);
  /* The ring turns until the sound actually starts. «play» fires the moment
     playback is requested, which for a clip still downloading is at once; the
     first bytes arrive with «playing». */
  mount.addEventListener("playing",(event)=>{
    const current=event.target;
    if(!current.classList.contains("b2-inline")||!window.LISAN_AUDIO_RING)return;
    window.LISAN_AUDIO_RING(mount.querySelector(`button[data-action="b2-word-${current.dataset.b2Id}"]`),false);
  },true);
  function clearWord(event){
    if(event.target.classList.contains("b2-inline"))mount.querySelector(`button[data-action="b2-word-${event.target.dataset.b2Id}"]`)?.setAttribute("aria-pressed","false");
  }
  mount.addEventListener("pause",clearWord,true);
  mount.addEventListener("ended",(event)=>{
    clearWord(event);
    if(stage!=="b2-practice"||!b2Run||event.target.dataset.b2Id!==b2Run.questions[b2Run.i]?.clip)return;
    b2Run.heard.add(b2HeardKey(b2Run.questions[b2Run.i],b2Run.i));b2RunSave();
    const status=document.querySelector("#b2-task-status"); if(status)status.textContent="";
    const go=document.querySelector('[data-action="b2-task-check"]');if(go)go.disabled=!Number.isInteger(b2Run.records[b2Run.i]?.pick);
  },true);
  mount.addEventListener("input",(event)=>{
    if(!["b2-write","b2-exam-production"].includes(stage))return;
    const p=stage==="b2-write"?b2LessonState():b2ExamPending();
    if(event.target.id==="b2-writing"){
      const previous=p.text;
      p.text=event.target.value.slice(0,2200);
      const status=mount.querySelector("#b2-storage-note");
      if(p.text.length>previous.length&&b2StudySize()>56000){
        p.text=previous;event.target.value=previous;
        status.textContent=t("مساحة حفظ الإجابات ممتلئة. يمكنك تفريغ جواب كتابيّ سابق لتوفير مساحة.", "Место для ответов закончилось. Чтобы освободить место, можно удалить один из прежних письменных ответов.");
      } else status.textContent=b2DeviceNote();
    }
    else if(event.target.id==="b2-oral-check")p.oral=!!event.target.checked;
    else return;
    const finish=document.querySelector('[data-action="b2-finish"], [data-action="b2-exam-open-done"]');if(finish)finish.disabled=!p.text.trim()||!p.oral;
    a1save();
  });
  window.addEventListener("pagehide",b2StopMedia);
}
const b2Views={"b2-map":b2Map,"b2-unit":b2UnitView,"b2-vocab":b2Vocab,"b2-book":b2Book,"b2-progress":b2Progress,"b2-lesson":b2LessonView,"b2-dialogue":b2Dialogue,"b2-practice":b2PracticeView,"b2-write":()=>b2Production("lesson"),"b2-result":b2LessonResult,"b2-final":b2Final,"b2-exam":b2Exam,"b2-confirm":b2Confirm,"b2-score":b2ScoreView,"b2-exam-production":()=>b2Production("exam"),"b2-exam-readback":()=>b2Production("exam-readback"),"b2-exam-write":b2ExamWriteView,"b2-exam-speak":b2ExamSpeakView};
