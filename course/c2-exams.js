(function () {
  "use strict";
  const PAPERS = [
    { id: "trki4", file: "exams/c2-trki4.json" },
    /* The Arabic track's own ТРКИ-4 paper, section by section while it is
       authored: today its Чтение subtest, wired as a one-section paper so the
       reviewer can drive it live. It becomes one subtest of the full paper
       when the other four sections arrive. */
    { id: "trki4ar", file: "exams/c2-trki4-ar.json" },
    { id: "prep", file: "exams/c2-prep.json" },
    { id: "alarabiyya", file: "exams/c2-alarabiyya.json" },
  ];
  const root = document.getElementById("c2x");
  const qs = new URLSearchParams(location.search);
  let papers = null;
  /* The player speaks the learner's language. It comes from the entry link
     (?ui=ar|ru) and stays put; it never follows whichever paper was opened last.
     Opened straight from a link or a bookmark there is no parameter, so the last
     track the learner used is remembered instead of falling back to Arabic. */
  const uiParam = qs.get("ui");
  let ui =
    uiParam === "ru" || uiParam === "ar"
      ? uiParam
      : (() => {
          try {
            return localStorage.getItem("lisan.c2.ui") === "ru" ? "ru" : "ar";
          } catch (e) {
            return "ar";
          }
        })();
  if (uiParam === "ru" || uiParam === "ar") {
    try {
      localStorage.setItem("lisan.c2.ui", ui);
    } catch (e) {}
  }
  /* A paper belongs to the track that studies its language: the Russian-exam
     papers (ТРКИ, подготовительное отделение) are for the Russian track, the
     Arabic-exam papers (الكفاءة العربية) for the Arabic track. The interface
     language is the learner's, which is the other one. */
  const examLang = ui === "ar" ? "ru" : "ar";
  let view = { name: "home" };
  let run = null;
  let timer = null;
  const CLIPS = {};
  const t = (ar, ru) => (ui === "ar" ? ar : ru);
  /* Every count on this page printed Latin digits beside Arabic words. The
     course pages put their numbers through a formatter; this page has its own. */
  const num = (n) => (ui === "ar" ? String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d]) : String(n));
  const normWord = (v) => String(v == null ? "" : v).trim().toLowerCase().replace(/\u0451/g, "\u0435").replace(/\s+/g, " ");
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* Answers and the section clock live on this device, so leaving a section or
     reloading the page does not throw the work away. */
  const STORE = "lisan.c2x.v1:";
  const storeOK = (() => {
    try {
      localStorage.setItem(STORE + "probe", "1");
      localStorage.removeItem(STORE + "probe");
      return true;
    } catch (err) {
      return false;
    }
  })();
  const storeKey = (p, u) => `${STORE}${p.id}:${u.key}`;
  const storeRead = (p, u) => {
    if (!storeOK) return null;
    try {
      return JSON.parse(localStorage.getItem(storeKey(p, u)) || "null");
    } catch (err) {
      return null;
    }
  };
  const storeWrite = (p, u, state) => {
    if (!storeOK) return;
    try {
      localStorage.setItem(storeKey(p, u), JSON.stringify(state));
    } catch (err) {}
  };
  const storeDrop = (p, u) => {
    if (!storeOK) return;
    try {
      localStorage.removeItem(storeKey(p, u));
    } catch (err) {}
  };

  function score(unit, answers) {
    const all = unit.items || unit.choices;
    let right = 0;
    all.forEach((q) => {
      if (q.kind === "typed") {
        const given = normWord(answers.get(q.n));
        if (given && given === normWord(q.answer)) right += 1;
      } else if (answers.get(q.n) === Number(q.answer)) right += 1;
    });
    return { right, total: all.length };
  }

  /* Three subtests of the preparatory-year paper carry their name only in `key`,
     with no title in the JSON, so the name is kept here. */
  const KEY_TITLES = {
    reading: { ru: "Чтение", ar: "القراءة" },
    writing: { ru: "Письмо", ar: "الكتابة" },
    grammar_lexis: { ru: "Грамматика и лексика", ar: "القواعد والمفردات" },
    listening: { ru: "Аудирование", ar: "الاستماع" },
    speaking: { ru: "Говорение", ar: "المحادثة" },
    language_of_speciality: { ru: "Язык специальности", ar: "لغة التخصّص" },
  };

  /* One shape for three papers: ТРКИ-4 and the preparatory-year paper carry
     subtests[], the AL-ARABIYYA paper carries sections[]. The player only ever
     sees {title, time, pass, choices, parts, tasks, texts}. */
  const textsOf = (o, pid) =>
    (o.texts || o.audio || []).map((x) => ({
      id: x.id || "",
      title: x.title || "",
      mode: x.mode || "",
      body: x.body || x.text || x.script || "",
      paras: x.paragraphs && typeof x.paragraphs === "object" ? Object.keys(x.paragraphs).map((k) => ({ label: k, body: x.paragraphs[k] })) : [],
      note: { ru: x.note_ru || "", ar: x.note_ar || "" },
      clip: (CLIPS[pid] || {})[x.id] || "",
    }));

  function norm(d, pid) {
    const isSections = Array.isArray(d.sections);
    const units = (isSections ? d.sections : d.subtests).map((s, i) => {
      const sec = s.section || s;
      const key = s.key || s.skill || sec.subtest || "";
      const named = KEY_TITLES[key] || { ru: "", ar: "" };
      const noteRu = sec.note_ru || s.note_ru || "";
      const noteAr = sec.note_ar || s.note_ar || "";
      const items = (sec.items || s.items || []).map((x) => ({ ...x, kind: Array.isArray(x.options) ? "choice" : "typed" }));
      const own = textsOf(sec, pid);
      return {
        key,
        n: s.n || i + 1,
        titleRu: sec.title_ru || s.title_ru || named.ru || key,
        titleAr: sec.title_ar || s.title_ar || named.ar || named.ru || key,
        time: s.time_min || sec.time_min || 0,
        points: s.points || 0,
        pass: s.pass || null,
        items,
        choices: items.filter((x) => x.kind === "choice"),
        parts: (sec.parts || s.parts || []).map((pt) => ({ ...pt, texts: textsOf(pt, pid) })),
        texts: own.length ? own : textsOf(s, pid),
        tasks: [sec.tasks, sec.tasks_detail, s.tasks].find((x) => Array.isArray(x))?.filter((x) => x && (x.prompt || x.prompt_ar)) || [],
        note: noteRu || noteAr ? { ru: noteRu, ar: noteAr } : null,
        scored: sec.scored || "",
      };
    });
    return {
      id: pid,
      /* A paper states its own version; a saved paper from another version is
         carried over through the item mapping instead of being read blindly. */
      paperVersion: Number(d.paperVersion) || 1,
      titleRu: d.title_ru,
      titleAr: d.title_ar,
      /* The language the paper examines. A paper that predates the field is
         read from its own Russian title. */
      language:
        d.language || (/[\u0400-\u04FF]/.test(String(d.title_ru || "")) ? "ru" : "ar"),
      levelLabel: d.level_label || null,
      learner: d.learner_language || "ar",
      passRule: { ru: d.pass_rule || "", ar: d.pass_rule_ar || "" },
      audience: d.audience_note ? { ru: d.audience_note.ru || "", ar: d.audience_note.ar || "" } : null,
      limits: d.limits || null,
      scoring: d.scoring || null,
      units,
    };
  }

  const title = (p) => (ui === "ar" ? p.titleAr : p.titleRu);
  const unitTitle = (u) => (ui === "ar" ? u.titleAr : u.titleRu);
  /* A speaking task carries its brief in its own fields rather than a single
     prompt string, so the row has to fall back to them or it prints nothing. */
  const taskBrief = (task) =>
    task.intentions || task.situation || task.cue || task.card || task.topic || "";
  const taskPrompt = (task) =>
    (ui === "ar"
      ? task.prompt_learner || task.prompt_ar || task.prompt || taskBrief(task)
      : task.prompt_ru || task.prompt || task.prompt_learner || taskBrief(task));
  /* The paper stores its instructions twice, once per learner language. Each
     track shows only its own: the Arabic interface (ru track) reads the Arabic
     instruction, the Russian interface (ar track) reads the Russian one. */
  const partInstr = (part) =>
    ui === "ar"
      ? part.instruction_ar || part.instruction_learner || part.instruction_ru || ""
      : part.instruction_ru || part.instruction_learner || part.instruction_ar || "";

  /* A recorded text plays; a text with no recording yet is shown as its transcript,
     which is what the papers themselves say while the recordings are missing. */
  function textHTML(x, n) {
    const label = [x.title, x.mode].filter(Boolean).join(" · ") || (n ? t(`المقطع ${n}`, `Запись ${n}`) : "");
    if (x.clip) {
      /* The app's own player, not the browser's: a native <audio controls> drew
         Latin digits and English chrome inside the Arabic exam page. */
      const clipId = String(x.id || n || "");
      const heard = !!(run && run.heard && run.heard.has(clipId));
      return `<div class="clip"><span class="mic-play"><button type="button" class="outline b1-audio" data-mic-play="1" data-clip-id="${esc(clipId)}" aria-pressed="false"${heard ? " disabled" : ""}>${heard ? t("استُمع إليه مرّة واحدة", "Запись уже прослушана") : t("اسمع المقطع", "Слушать запись")}</button><audio hidden preload="metadata" src="${esc(x.clip)}" aria-label="${esc(label || t("مقطع", "الзапись"))}"></audio></span>${
        label ? `<p class="note">${esc(label)}</p>` : ""
      }</div>`;
    }
    const note = ui === "ar" ? x.note.ar || x.note.ru : x.note.ru;
    const paras = x.paras.map((y) => `<div class="para"><span class="plabel">${esc(y.label)}</span><div dir="auto">${esc(y.body)}</div></div>`).join("");
    return `<div class="texts" dir="auto"><p class="note">${esc(t(`النصّ ${num(n)}`, `текст ${n}`))}</p>${x.title ? `<b>${esc(x.title)}</b>${x.mode ? ` <small>${esc(x.mode)}</small>` : ""}<br>` : ""}${note ? `<p class="note">${esc(note)}</p>` : ""}${paras || esc(x.body)}</div>`;
  }

  function header(backTo, heading, sub) {
    return `<div class="top">${backTo ? `<button class="back" data-act="back" aria-label="${esc(t("رجوع", "Назад"))}">${ui === "ar" ? "→" : "←"}</button>` : ""}<h1>${esc(heading)}${sub ? `<small>${esc(sub)}</small>` : ""}</h1></div>`;
  }

  function home() {
    const cards = papers
      .map((p, i) => {
        const label = p.levelLabel ? (ui === "ar" ? p.levelLabel.ar : p.levelLabel.ru) : "";
        const who = p.audience ? `<p class="note">${esc(ui === "ar" ? p.audience.ar || p.audience.ru : p.audience.ru)}</p>` : "";
        return `<div class="card"><h2>${esc(title(p))}</h2>${label ? `<span class="label">${esc(label)}</span>` : ""}<p>${esc(
          p.units.map((u) => unitTitle(u)).join(" · "),
        )}</p>${who}<div class="nav"><button class="pill" data-act="paper" data-i="${i}">${esc(t("افتح النموذج", "Открыть вариант"))}</button></div></div>`;
      })
      .join("");
    return `${header(false, t("اختبارات C2", "Экзамены C2"), t("نماذج على صيغها الحقيقية", "Варианты в их настоящих форматах"))}<div class="nav" style="margin:0 0 12px"><button class="pill ghost" data-act="exit">${esc(t("رجوع إلى الدورة", "Назад к курсу"))}</button></div>${cards}<p class="note">${esc(
      t("تدريب على صيغة الاختبار، وليس شهادة رسميّة.", "Тренировка в формате экзамена, не официальный сертификат."),
    )}</p>`;
  }

  /* The certificate's rule, not a flat threshold: 66% in every subtest, with ONE
     subtest allowed down to 60% provided the other four clear 66%. A paper is
     only judged once every section has been finished. */
  function paperVerdict(p) {
    const rows = p.units.map((u) => {
      const st = storeRead(p, u);
      const total = st && st.total ? st.total : 0;
      return { u, total, done: !!(st && st.done), pct: total ? Math.round((st.right / total) * 100) : null };
    });
    if (!rows.length || rows.some((r) => !r.done || r.pct === null)) return null;
    const weak = rows.filter((r) => r.pct < 66);
    const under60 = weak.filter((r) => r.pct < 60);
    if (under60.length) return { pass: false, rows, allowed: null, reason: "under60" };
    if (!weak.length) return { pass: true, rows, allowed: null };
    if (weak.length === 1) return { pass: true, rows, allowed: weak[0] };
    return { pass: false, rows, allowed: null, reason: "many" };
  }

  function paperScreen(p) {
    /* Omar's rule is that the grade is seen only when the whole paper is done.
       A finished section therefore reads as done, without its numbers, until
       every section of that paper is finished. */
    const paperDone = p.units.every((u) => !!storeRead(p, u)?.done);
    const rows = p.units
      .map((u, i) => {
        const st = storeRead(p, u);
        const state = st
          ? st.done
            ? paperDone
              ? `${num(st.right)} / ${num(st.total)}`
              : t("مكتمل", "выполнено")
            : t("قيد التقدّم", "в работе")
          : "";
        return `<div class="row"><div><b>${esc(unitTitle(u))}</b><small>${esc(
          [u.time ? t(`${num(u.time)} دقيقة`, `${u.time} мин`) : "", (u.items || u.choices).length ? t(`${num((u.items || u.choices).length)} سؤالًا`, `${(u.items || u.choices).length} заданий`) : "", u.tasks.length ? t(`${num(u.tasks.length)} مهام`, `${u.tasks.length} задания`) : "", u.points ? `${num(u.points)}` : "", state]
            .filter(Boolean)
            .join(" · "),
        )}</small></div><button class="pill ghost" data-act="unit" data-i="${i}">${esc(st ? (st.done ? t("النتيجة", "Результат") : t("تابع", "Продолжить")) : t("ابدأ", "Начать"))}</button></div>`;
      })
      .join("");
    const label = p.levelLabel ? `<span class="label">${esc(ui === "ar" ? p.levelLabel.ar : p.levelLabel.ru)}</span>` : "";
    const rule = p.passRule.ru
      ? `<p class="note">${esc(ui === "ar" ? p.passRule.ar || p.passRule.ru : p.passRule.ru)}</p>`
      : p.scoring && p.scoring.note_ru
        ? `<p class="note">${esc(ui === "ar" ? p.scoring.note_ar : p.scoring.note_ru)}</p>`
        : "";
    const who = p.audience ? `<p class="note">${esc(ui === "ar" ? p.audience.ar || p.audience.ru : p.audience.ru)}</p>` : "";
    const v = paperVerdict(p);
    const allowedName = v && v.allowed ? unitTitle(v.allowed.u) : "";
    const verdict = !v
      ? ""
      : `<div class="card"><b>${esc(
          v.pass ? t("النموذج ناجح", "Вариант сдан") : t("النموذج غير ناجح", "Вариант не сдан"),
        )}</b><p class="note">${esc(
          v.pass
            ? v.allowed
              ? t(
                  `سُمح بقسم واحد بين ٦٠٪ و٦٦٪: «${allowedName}»، والأربعة الأخرى ٦٦٪ أو أعلى.`,
                  `Допуск использован одной частью: «${allowedName}» на 60-66%, остальные четыре не ниже 66%.`,
                )
              : t("كلّ الأجزاء ٦٦٪ أو أعلى.", "Все части не ниже 66%.")
            : v.reason === "under60"
              ? t("قسم واحد تحت ٦٠٪: الدخول غير ممكن.", "Одна из частей ниже 60%: допуск не применяется.")
              : t("أكثر من قسم واحد تحت ٦٦٪: الدخول غير ممكن.", "Больше одной части ниже 66%: допуск не применяется."),
        )}</p></div>`;
    return `${header(true, title(p), t("اختر القسم", "Выберите часть"))}${label || rule || who ? `<div class="card">${label}${who}${rule}</div>` : ""}<div class="card">${rows}</div>${verdict}`;
  }

  /* The speaking part of the paper has no typed answers: each task is spoken.
     It used to render as prompt cards with no control at all, so a learner
     without a microphone silently lost the whole section. The control is always
     drawn; a browser that cannot record says so and the task can be skipped, and
     «Завершить часть» stays the way out of the section. */
  let recStream = null;
  let recObj = null;
  let recChunks = [];
  let recKey = null;
  let recStarted = 0;
  function recState(key) {
    run.rec = run.rec || {};
    return (run.rec[key] = run.rec[key] || { state: "idle" });
  }
  function recBlock(key) {
    const st = recState(key);
    const label =
      st.state === "recording"
        ? t("أوقف التسجيل", "Остановить запись")
        : st.state === "done"
          ? t("أعد التسجيل", "Записать снова")
          : t("سجّل صوتك", "Записать голос");
    const act = st.state === "recording" ? "rec-stop" : "rec-start";
    const note =
      st.state === "error"
        ? `<p class="note" role="status">${esc(st.why || t("لا يمكن الوصول إلى الميكروفون.", "Нет доступа к микрофону."))}</p>`
        : st.state === "done"
          ? `<p class="note" role="status">${esc(t(`سُجّل ${st.sec || 0} ثانية.`, `Записано ${st.sec || 0} с.`))}</p>`
          : st.state === "skipped"
            ? `<p class="note" role="status">${esc(t("تُخطّي هذا السؤال.", "Задание пропущено."))}</p>`
            : "";
    return `<div class="rec"><button class="pill${st.state === "recording" ? "" : " ghost"}" data-act="${act}" data-key="${esc(key)}">${esc(label)}</button><button class="pill ghost" data-act="rec-skip" data-key="${esc(key)}">${esc(t("تخطَّ هذا السؤال", "Пропустить задание"))}</button></div>${note}`;
  }
  async function recStart(key) {
    const st = recState(key);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === "undefined") {
      st.state = "error";
      st.why = t("هذا المتصفح لا يدعم التسجيل.", "Этот браузер не поддерживает запись.");
      save();
      paint();
      return;
    }
    try {
      recStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recChunks = [];
      recKey = key;
      recStarted = Date.now();
      const rec2 = new MediaRecorder(recStream);
      recObj = rec2;
      rec2.addEventListener("dataavailable", (e) => {
        if (e.data && e.data.size) recChunks.push(e.data);
      });
      rec2.addEventListener("stop", () => {
        if (recStream) recStream.getTracks().forEach((x) => x.stop());
        recStream = null;
        const done = recState(recKey || key);
        done.state = "done";
        done.sec = Math.max(1, Math.round((Date.now() - recStarted) / 1000));
        save();
        paint();
      });
      rec2.start();
      st.state = "recording";
      st.why = "";
      paint();
    } catch (err) {
      st.state = "error";
      st.why =
        err && err.name === "NotAllowedError"
          ? t("لم يُسمح باستخدام الميكروفون.", "Доступ к микрофону запрещён.")
          : t("تعذّر تشغيل الميكروفون.", "Не удалось включить микрофон.");
      save();
      paint();
    }
  }


  function unitScreen(p, ui2, unit, i) {
    const u = unit;
    const answers = run.answers;
    /* The speaking subtest keeps its tasks inside the parts, not in u.tasks, and
       a spoken task has no field of its own: without this it drew as a bare
       prompt card. */
    const speakingUnit = /speak/i.test(String(u.key || ""));
    const blocks = [];
    const all = u.items || u.choices;
    if (u.note) blocks.push(`<div class="card"><p class="note" dir="auto">${esc(ui === "ar" ? u.note.ar || u.note.ru : u.note.ru)}</p></div>`);
    /* Texts are numbered across the whole section, not per part: the paper's own
       instructions say «текст 1», «тексты 2 и 3», «текст 4», «текст 5», and a
       per-part counter printed 1, 1, 2, 1, 1 against them. */
    let textNo = 0;
    if (u.texts.length) blocks.push(`<div class="card">${u.texts.map((x) => textHTML(x, ++textNo)).join("")}</div>`);
    u.parts.forEach((part) => {
      const items = all.filter((c) => Number(c.part) === Number(part.part));
      blocks.push(
        `<div class="card">${partInstr(part) ? `<p>${esc(partInstr(part))}</p>` : ""}${(part.texts || [])
          .map((x) => textHTML(x, ++textNo))
          .join("")}${(part.tasks || [])
          .map(
            (task) =>
              `<div class="texts" dir="auto">${esc(taskPrompt(task))}</div>${speakingUnit ? recBlock(`${u.key}:task:${task.n}`) : ""}`,
          )
          .join("")}</div>`,
      );
      items.forEach((q) => blocks.push(itemBlock(q, answers)));
    });
    const orphans = all.filter((c) => !u.parts.some((p2) => Number(p2.part) === Number(c.part)));
    orphans.forEach((q) => blocks.push(itemBlock(q, answers)));
    u.tasks.forEach((task) => {
      const key = `${u.key}:task:${task.n}`;
      const field = speakingUnit
        ? recBlock(key)
        : `<textarea dir="auto" data-act="write" data-key="${esc(key)}">${esc(answers.get(key) || "")}</textarea>`;
      blocks.push(
        `<div class="card"><p dir="auto">${esc(taskPrompt(task))}</p>${task.words ? `<p class="note">${esc(t(`الكلمات: ${task.words}`, `Слов: ${task.words}`))}</p>` : ""}${
          task.time_min ? `<p class="note">${esc(t(`الزمن: ${num(task.time_min)} دقيقة`, `Время: ${task.time_min} мин`))}</p>` : ""
        }${field}${criteriaList(task.criteria)
          .map((c) => `<p class="note">• ${esc(c)}</p>`)
          .join("")}</div>`,
      );
    });
    const head = u.time ? t(`القسم ${num(u.n)} · ${num(u.time)} دقيقة`, `Часть ${u.n} · ${u.time} мин`) : t(`القسم ${num(u.n)}`, `Часть ${u.n}`);
    return `${header(true, unitTitle(u), head)}<div class="card row"><div><b>${esc(
      t("الوقت المتبقّي", "Осталось"),
    )}</b><small>${esc(u.time ? t("يتوقّف القسم عند الصفر", "Часть закрывается на нуле") : t("بلا وقت محدَّد", "Без ограничения времени"))}</small></div><span class="clock" id="c2x-clock">--:--</span></div><p class="note">${esc(
      storeOK
        ? t("إجاباتك والوقت محفوظان على هذا الجهاز إن خرجت من القسم.", "Ответы и время сохраняются на этом устройстве, если выйти из части.")
        : t("الحفظ التلقائي غير متاح في هذا المتصفح.", "Автосохранение в этом браузере недоступно."),
    )}</p>${blocks.join(
      "",
    )}<div class="nav"><button class="pill ghost" data-act="back">${esc(t("رجوع", "Назад"))}</button><button class="pill" data-act="submit">${esc(
      t("أنهِ القسم", "Завершить часть"),
    )}</button></div>`;
  }

  /* The app's own convention: a question can be passed over, and the pass is
     counted as an error. Same words as the graded runs, so the mock does not
     invent a second way of saying it. The pass is reversible. */
  function skipBtn(q, skipped) {
    return `<button type="button" class="skip${skipped ? " on" : ""}" data-act="skip" data-q="${q.n}">${esc(
      skipped ? t("أعِد المحاولة", "Вернуться к вопросу") : t("تخطَّ (تُحسب خاطئة)", "Пропустить (считается ошибкой)"),
    )}</button>`;
  }

  /* The ТРКИ paper writes its criteria as one semicolon-separated line, the
     Arabic paper as a list. Read both, or the writing section throws and the
     section never opens. */
  function criteriaList(v) {
    if (Array.isArray(v)) return v.filter(Boolean);
    /* Russian criteria use «;», Arabic uses «؛»: both separate the points. */
    if (typeof v === "string" && v.trim()) return v.split(/\s*[;؛]\s*/).map((x) => x.trim()).filter(Boolean);
    return [];
  }

  function itemBlock(q, answers) {
    const skipped = run.skipped.has(q.n);
    if (q.kind === "typed") {
      const v = answers.get(q.n);
      if (skipped)
        return `<div class="card"><div class="q" dir="auto">${num(q.n)}. ${esc(q.prompt)}</div><p class="note">${esc(t("تُحسب خاطئة.", "Считается ошибкой."))}</p>${skipBtn(q, true)}</div>`;
      return `<div class="card"><div class="q" dir="auto">${num(q.n)}. ${esc(q.prompt)}</div><input class="typed" dir="auto" data-act="type" data-q="${q.n}" value="${esc(v == null ? "" : v)}" placeholder="${esc(t("اكتب الكلمة", "Впишите слово"))}" autocomplete="off">${skipBtn(q, false)}</div>`;
    }
    if (skipped)
      return `<div class="card"><div class="q" dir="auto">${num(q.n)}. ${esc(q.prompt)}</div><p class="note">${esc(t("تُحسب خاطئة.", "Считается ошибкой."))}</p>${skipBtn(q, true)}</div>`;
    const key = q.n;
    const picked = answers.get(key);
    /* Options are rotated per item so the answer is not always the first one.
       data-k keeps the original index, so scoring against q.answer is unchanged. */
    const order = q.options.map((_, k) => k);
    const off = (q.n * 3 + 1) % order.length;
    const view = order.slice(off).concat(order.slice(0, off));
    const opts = view
      .map((k, pos) => {
        const letter = ["А", "Б", "В", "Г", "Д"][pos] || String(pos + 1);
        return `<button class="opt${picked === k ? " on" : ""}" data-act="pick" data-q="${q.n}" data-k="${k}"><span class="k">${letter}</span><span dir="auto">${esc(q.options[k])}</span></button>`;
      })
      .join("");
    return `<div class="card"><div class="q" dir="auto">${num(q.n)}. ${esc(q.prompt)}</div><div class="opts">${opts}</div>${skipBtn(q, false)}</div>`;
  }

  function resultScreen() {
    const u = run.unit;
    const all = u.items || u.choices;
    const tally = score(u, run.answers);
    const right = tally.right;
    const total = tally.total;
    const pct = total ? Math.round((right / total) * 100) : 0;
    const passed = total ? pct >= 66 : null;
    const clips = [...u.texts, ...u.parts.flatMap((pt) => pt.texts || [])].filter((x) => x.clip);
    const script = clips.length
      ? `<details class="scripts"><summary>${esc(t("النصّ", "Транскрипт"))}</summary>${clips
          .map(
            (x, k) =>
              `<div class="texts" dir="auto"><b>${esc(x.title || x.mode || t(`المقطع ${num(k + 1)}`, `Запись ${k + 1}`))}</b><br>${esc(x.body)}</div>`,
          )
          .join("")}</details>`
      : "";
    const review = all
      .map((q) => {
        if (q.kind === "typed") {
          const given = normWord(run.answers.get(q.n));
          const ok = !!given && given === normWord(q.answer);
          return `<div class="rev"><span class="mark ${ok ? "pass" : "fail"}">${ok ? "✓" : "✗"}</span><b dir="auto">${num(q.n)}. ${esc(q.prompt)}</b><small dir="auto">${esc(t(`إجابتك: ${given || "—"}`, `Ваш ответ: ${given || "—"}`))}${ok ? "" : ` · ${esc(t("الصحيح: ", "Верно: "))}${esc(q.answer)}`}</small></div>`;
        }
        const picked = run.answers.get(q.n);
        const ok = picked === Number(q.answer);
        return `<div class="rev"><span class="mark ${ok ? "pass" : "fail"}">${ok ? "✓" : "✗"}</span><b dir="auto">${num(q.n)}. ${esc(q.prompt)}</b><small dir="auto">${esc(
          t(`إجابتك: ${picked == null ? "—" : q.options[picked]}`, `Ваш ответ: ${picked == null ? "—" : q.options[picked]}`),
        )}${ok ? "" : ` · ${esc(t("الصحيح: ", "Верно: "))}${esc(q.options[Number(q.answer)])}`}</small></div>`;
      })
      .join("");
    /* A writing unit has no auto-gradable questions: its three tasks live in
       u.tasks and their text under answers["...:task:N"]. Without this the card
       below rendered empty and the criteria the section promises were never
       drawn anywhere. */
    const writing = (u.tasks || [])
      .map((task) => {
        const key = `${u.key}:task:${task.n}`;
        const given = String(run.answers.get(key) || "").trim();
        const crit = criteriaList(task.criteria).map((c) => `<small class="note" dir="auto">• ${esc(c)}</small>`).join("");
        return `<div class="rev"><b dir="auto">${esc(String(task.n))}. ${esc(taskPrompt(task))}</b><small dir="auto">${
          given ? esc(t(`إجابتك: ${given}`, `Ваш ответ: ${given}`)) : esc(t("لم تكتب إجابة.", "Ответа нет."))
        }</small>${crit}</div>`;
      })
      .join("");
    const body = `${script}${review}${writing}`;
    return `${header(true, t("نتيجة القسم", "Результат части"), unitTitle(u))}<div class="card"><div class="big ${passed === null ? "" : passed ? "pass" : "fail"}"><span dir="ltr">${right} / ${total} · ${pct}%</span></div><p>${
      passed === null ? esc(t("هذا القسم لا يدخل في علامة آليّة.", "Эта часть не входит в автоматический балл.")) : passed ? esc(t("فوق حدّ 66% لهذا القسم.", "Выше порога 66% для этой части.")) : esc(t("تحت حدّ 66% لهذا القسم.", "Ниже порога 66% для этой части."))
    }</p>${u.tasks.length ? `<p class="note">${esc(t("الكتابة والمحادثة: تصحيح ذاتي بمعايير الورقة.", "Письмо и говорение: самопроверка по критериям варианта."))}</p>` : ""}</div>${body ? `<div class="card">${body}</div>` : ""}<div class="nav"><button class="pill" data-act="back">${esc(t("رجوع", "Назад"))}</button><button class="pill ghost" data-act="restart" data-i="${view.unitIndex}">${esc(
      t("ابدأ القسم من جديد", "Начать часть заново"),
    )}</button></div>`;
  }

  function paint() {
    const p = view.paper;
    if (view.name === "home") root.innerHTML = home();
    else if (view.name === "paper") root.innerHTML = paperScreen(p);
    else if (view.name === "unit") root.innerHTML = unitScreen(p, null, view.unit, view.unitIndex);
    else if (view.name === "result") root.innerHTML = resultScreen();
    else if (view.name === "confirm") root.innerHTML = confirmScreen();
    document.documentElement.dir = ui === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = ui;
    tick();
  }

  function tick() {
    const el = document.getElementById("c2x-clock");
    if (!el || !run) return;
    if (!run.endsAt) {
      el.textContent = "—";
      el.classList.remove("low");
      return;
    }
    const left = Math.max(0, run.endsAt - Date.now());
    const s = Math.floor(left / 1000);
    /* The clock is a count like any other on an Arabic screen. */
    el.textContent = num(`${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`);
    el.classList.toggle("low", s <= 60);
    if (left <= 0) {
      clearInterval(timer);
      timer = null;
      submit(true);
    }
  }

  /* A paper can be restructured between versions. Answers are stored by the
     question's number, so a saved paper is carried over only through the
     mapping the paper itself declares (`old_n` on a moved question). A saved
     answer with no mapping is never guessed into a new slot: it is kept, as it
     was, under orphanAnswers. An old result stays tied to the version it was
     earned on and does not count as a result on the new paper. */
  function migratePaper(p, u, saved) {
    if (!saved) return saved;
    const from = Number(saved.paperVersion || 1),
      to = Number(p.paperVersion || 1);
    if (from === to) return saved;
    const map = new Map();
    (u.items || u.choices || []).forEach((q) => {
      if (q && q.old_n != null && q.n != null) map.set(Number(q.old_n), Number(q.n));
    });
    const answers = {},
      orphans = {};
    Object.keys(saved.answers || {}).forEach((k) => {
      const v = saved.answers[k],
        n = Number(k);
      if (k !== "" && Number.isFinite(n) && map.has(n)) answers[map.get(n)] = v;
      else orphans[k] = v;
    });
    const out = Object.assign({}, saved, { answers, paperVersion: to });
    if (Object.keys(orphans).length)
      out.orphanAnswers = Object.assign({}, saved.orphanAnswers || {}, orphans);
    if (saved.done)
      out.legacyResult = { right: saved.right, total: saved.total, paperVersion: from };
    delete out.done;
    delete out.right;
    delete out.total;
    delete out.endsAt;
    return out;
  }

  function startUnit(p, i, fresh) {
    const u = p.units[i];
    if (fresh) storeDrop(p, u);
    const rawSaved = fresh ? null : storeRead(p, u);
    const saved = migratePaper(p, u, rawSaved);
    if (saved && saved !== rawSaved) storeWrite(p, u, saved);
    const answers = new Map();
    if (saved && saved.answers) {
      Object.keys(saved.answers).forEach((k) => answers.set(/^\d+$/.test(k) ? Number(k) : k, saved.answers[k]));
    }
    const endsAt = saved && saved.endsAt ? saved.endsAt : u.time ? Date.now() + u.time * 60000 : 0;
    const skipped = new Set();
    if (saved && Array.isArray(saved.skipped)) saved.skipped.forEach((n) => skipped.add(Number(n)));
    /* A recording is played ONCE, as on the real paper. Which ones were heard
       belongs to the saved section, so leaving and coming back does not hand the
       learner a second hearing. */
    const heard = new Set(saved && Array.isArray(saved.heard) ? saved.heard : []);
    run = { unit: u, answers, skipped, endsAt, heard, rec: (saved && saved.rec) || {} };
    view = { name: saved && saved.done ? "result" : "unit", paper: p, unit: u, unitIndex: i };
    if (timer) clearInterval(timer);
    timer = null;
    paint();
    if (view.name === "unit" && u.time) timer = setInterval(tick, 1000);
    save();
  }

  function save() {
    if (!run || !view.paper) return;
    const a = {};
    run.answers.forEach((v, k) => {
      a[k] = v;
    });
    const tally = score(run.unit, run.answers);
    const kept = storeRead(view.paper, run.unit) || {};
    storeWrite(view.paper, run.unit, {
      rec: run.rec || {},
      answers: a,
      skipped: [...run.skipped],
      heard: [...(run.heard || [])],
      endsAt: run.endsAt || 0,
      done: view.name === "result",
      right: tally.right,
      total: tally.total,
      at: Date.now(),
      paperVersion: view.paper.paperVersion || 1,
      ...(kept.orphanAnswers ? { orphanAnswers: kept.orphanAnswers } : {}),
      ...(kept.legacyResult ? { legacyResult: kept.legacyResult } : {}),
    });
  }

  /* What the section still has empty. A paper is handed in once, so the learner
     sees what is missing before it goes; the time running out submits without
     asking, because there is nothing left to answer. */
  function missingCounts(u) {
    const all = u.items || u.choices || [];
    const answers = run.answers;
    const unanswered = all.filter((q) => (q.kind === "typed" ? !normWord(answers.get(q.n)) : answers.get(q.n) == null)).length;
    const tasks = u.tasks || [];
    const emptyTasks = tasks.filter((task) => !String(answers.get(`${u.key}:task:${task.n}`) || "").trim()).length;
    return { unanswered, total: all.length, emptyTasks, tasks: tasks.length };
  }
  function confirmScreen() {
    const u = run.unit;
    const c = missingCounts(u);
    const lines = [];
    if (c.unanswered) lines.push(t(`بلا إجابة: ${c.unanswered} من ${c.total}.`, `Без ответа: ${c.unanswered} из ${c.total}.`));
    if (c.emptyTasks) lines.push(t(`مهام كتابة فارغة: ${c.emptyTasks} من ${c.tasks}.`, `Пустых письменных заданий: ${c.emptyTasks} из ${c.tasks}.`));
    return `${header(false, t("قبل الإرسال", "Перед отправкой"), unitTitle(u))}<div class="card"><p>${esc(
      t("بعد الإرسال لا يمكن تعديل الإجابات.", "После отправки ответы изменить нельзя."),
    )}</p>${lines.map((x) => `<p class="note" dir="auto">• ${esc(x)}</p>`).join("")}</div><div class="nav"><button class="pill ghost" data-act="confirm-back">${esc(
      t("عُد إلى القسم", "Вернуться к части"),
    )}</button><button class="pill" data-act="submit-anyway">${esc(t("أرسل على أي حال", "Всё равно отправить"))}</button></div>`;
  }
  function submit(force = false) {
    if (!run) return;
    if (!force) {
      const c = missingCounts(run.unit);
      if (c.unanswered || c.emptyTasks) {
        if (timer) clearInterval(timer);
        timer = null;
        view = { name: "confirm", paper: view.paper, unit: run.unit, unitIndex: view.unitIndex };
        paint();
        return;
      }
    }
    if (timer) clearInterval(timer);
    timer = null;
    view = { name: "result", paper: view.paper, unit: run.unit, unitIndex: view.unitIndex };
    paint();
    save();
  }

  /* A recording plays once, as on the real paper. This page loads only this
     script, so the play control had no handler at all before: the button did
     nothing. It now plays, and then stays disabled for the rest of the section,
     including after leaving and coming back, because the fact is saved. */
  root.addEventListener(
    "click",
    (ev) => {
      const btn = ev.target.closest("[data-mic-play]");
      if (!btn || btn.disabled) return;
      const box = btn.parentElement;
      const audio = box && box.querySelector("audio");
      if (!audio) return;
      ev.preventDefault();
      ev.stopPropagation();
      const id = btn.getAttribute("data-clip-id") || "";
      if (run && run.heard && run.heard.has(id)) return;
      audio.play().catch(() => {});
      if (run && run.heard) {
        run.heard.add(id);
        save();
      }
      btn.disabled = true;
      btn.setAttribute("aria-pressed", "true");
      btn.textContent = t("استُمع إليه مرّة واحدة", "Запись уже прослушана");
    },
    true,
  );

  root.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    if (act === "paper") {
      const i = Number(el.dataset.i);
      const p = papers[i];
      if (p && p.lite) {
        if (el.disabled) return;
        el.disabled = true;
        const was = el.textContent;
        el.textContent = t("جارٍ الفتح…", "Открываем…");
        fetch(p.file, { cache: "no-cache" })
          .then((r) => r.json())
          .then((d) => {
            papers[i] = norm(d, p.id);
            view = { name: "paper", paper: papers[i] };
            paint();
          })
          .catch(() => {
            el.disabled = false;
            el.textContent = was;
          });
        return;
      }
      view = { name: "paper", paper: p };
      paint();
    } else if (act === "unit") {
      startUnit(view.paper, Number(el.dataset.i));
    } else if (act === "restart") {
      startUnit(view.paper, Number(el.dataset.i), true);
    } else if (act === "pick") {
      run.answers.set(Number(el.dataset.q), Number(el.dataset.k));
      save();
      paint();
    } else if (act === "skip") {
      const n = Number(el.dataset.q);
      if (run.skipped.has(n)) run.skipped.delete(n);
      else {
        run.skipped.add(n);
        run.answers.delete(n);
      }
      save();
      paint();
    } else if (act === "write") {
      run.answers.set(el.dataset.key, el.value);
      save();
    } else if (act === "rec-start") {
      recStart(el.dataset.key || "");
    } else if (act === "rec-stop") {
      if (recObj) recObj.stop();
    } else if (act === "rec-skip") {
      const st = recState(el.dataset.key || "");
      st.state = "skipped";
      save();
      paint();
    } else if (act === "submit") {
      submit();
    } else if (act === "submit-anyway") {
      submit(true);
    } else if (act === "confirm-back") {
      view = { name: "unit", paper: view.paper, unit: run.unit, unitIndex: view.unitIndex };
      paint();
      if (run.endsAt) timer = setInterval(tick, 1000);
    } else if (act === "exit") {
      /* Leaving must always land on the course, and it must not reload the app
         shell: that shell comes up with its loading spinner and waits for a
         handshake this page never sends, which is the stuck «جار التحميل» both
         on his phone and on the laptop.
         Inside the app this page runs in the shell's frame, so the frame is
         handed back to the course. Opened top-level (the app pushed it as its
         own view) there is no frame to hand back: go back if the app is behind
         us, otherwise show the course on its own, which always renders. */
      let framed = true;
      try {
        framed = window.top !== window.self;
      } catch (_) {
        framed = true;
      }
      if (framed) {
        /* The course frame is rebuilt on the way back and the shell sends it no
           second init, so the course has to know which page to come back to.
           The models are opened from the C2 exam page, so that is the page. */
        try {
          sessionStorage.setItem("lisan.course.return", "c2-exam");
        } catch (_) {}
        /* In the app the course is the previous entry in the frame's own
           history, so going back restores it with its state intact. If the
           frame is still on this page a moment later, the entry was not there
           and the frame is handed the course page instead. */
        let went = false;
        try {
          if (history.length > 1) {
            history.back();
            went = true;
          }
        } catch (_) {}
        if (went) {
          setTimeout(() => {
            try {
              if (document.querySelector("[data-act='exit']")) location.href = "a1.html";
            } catch (_) {}
          }, 1200);
          return;
        }
        location.href = "a1.html";
        return;
      }
      try {
        if (history.length > 1) {
          history.back();
          return;
        }
      } catch (_) {}
      /* A bare a1.html would bounce straight back to the app root, so go there
         directly instead of through it. */
      location.replace("/");
    } else if (act === "back") {
      save();
      if (timer) clearInterval(timer);
      timer = null;
      if (view.name === "result") view = { name: "paper", paper: view.paper };
      else if (view.name === "unit") view = { name: "paper", paper: view.paper };
      else view = { name: "home" };
      paint();
    }
  });

  root.addEventListener("input", (ev) => {
    const el = ev.target;
    if (!el || !el.dataset || !run) return;
    if (el.dataset.act === "write") run.answers.set(el.dataset.key, el.value);
    if (el.dataset.act === "type") run.answers.set(Number(el.dataset.q), el.value);
    save();
  });

  /* The list is drawn from a small index (titles, labels, section names). A
     paper's own JSON, which is the heavy file, is fetched only when the learner
     opens it. Fetching all four up front made the page feel dead on a phone. */
  fetch("exams/c2-index.json", { cache: "no-cache" })
    .then((r) => (r.ok ? r.json() : null))
    .then((index) => {
      if (!Array.isArray(index)) throw new Error("index");
      /* Only this track's own exam models are listed. The other track's cards
         are hidden, not translated: a Russian-track learner never sees the
         Arabic-exam models and the reverse. */
      const own = index.filter((p) => p.language === examLang);
      papers = (own.length ? own : index).map((p) => ({
        id: p.id,
        file: p.file,
        language: p.language,
        titleAr: p.titleAr,
        titleRu: p.titleRu,
        levelLabel: p.levelLabel || null,
        audience: p.audience || null,
        units: (p.units || []).map((u) => ({ titleAr: u.titleAr, titleRu: u.titleRu, items: [], tasks: [] })),
        lite: true,
      }));
      if (!papers.length) {
        root.innerHTML = `<div class="card">${esc(t("تعذّر تحميل النماذج.", "Не удалось загрузить варианты."))}</div>`;
        return;
      }
      paint();
    })
    .catch(() => {
      root.innerHTML = `<div class="card">${esc(t("تعذّر تحميل النماذج.", "Не удалось загрузить варианты."))}</div>`;
    })
    /* The audio clip map is small and every paper needs it, so it can load
       alongside the list instead of blocking it. */
    .then(() =>
      fetch("exams/c2-audio.json", { cache: "no-cache" })
        .then((r) => (r.ok ? r.json() : {}))
        .then((m) => Object.assign(CLIPS, m || {}))
        .catch(() => {}),
    );
})();
