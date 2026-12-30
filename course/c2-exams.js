(function () {
  "use strict";
  const PAPERS = [
    { id: "trki4", file: "exams/c2-trki4.json" },
    { id: "prep", file: "exams/c2-prep.json" },
    { id: "alarabiyya", file: "exams/c2-alarabiyya.json" },
  ];
  const root = document.getElementById("c2x");
  let papers = null;
  let ui = "ar";
  let view = { name: "home" };
  let run = null;
  let timer = null;
  const t = (ar, ru) => (ui === "ar" ? ar : ru);
  const normWord = (v) => String(v == null ? "" : v).trim().toLowerCase().replace(/\u0451/g, "\u0435").replace(/\s+/g, " ");
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* One shape for three papers: ТРКИ-4 and the preparatory-year paper carry
     subtests[], the AL-ARABIYYA paper carries sections[]. The player only ever
     sees {title, time, pass, choices, parts, tasks}. */
  function norm(d) {
    const isSections = Array.isArray(d.sections);
    const units = (isSections ? d.sections : d.subtests).map((s, i) => {
      const sec = s.section || s;
      return {
        key: s.key || s.skill,
        n: s.n || i + 1,
        titleRu: sec.title_ru || s.title_ru || s.key || s.skill,
        titleAr: sec.title_ar || s.title_ar || s.skill,
        time: s.time_min || sec.time_min || 0,
        points: s.points || 0,
        pass: s.pass || null,
        items: (sec.items || s.items || []).map((x) => ({ ...x, kind: Array.isArray(x.options) ? "choice" : "typed" })),
        choices: (sec.items || s.items || []).filter((x) => Array.isArray(x.options)),
        parts: sec.parts || s.parts || [],
        tasks: [sec.tasks, sec.tasks_detail, s.tasks].find((x) => Array.isArray(x))?.filter((x) => x && (x.prompt || x.prompt_ar)) || [],
        note: sec.note_ru ? { ru: sec.note_ru, ar: sec.note_ar } : null,
        scored: sec.scored || "",
      };
    });
    return {
      titleRu: d.title_ru,
      titleAr: d.title_ar,
      levelLabel: d.level_label || null,
      learner: d.learner_language || "ar",
      passRule: d.pass_rule || "",
      limits: d.limits || null,
      scoring: d.scoring || null,
      units,
    };
  }

  const title = (p) => (ui === "ar" ? p.titleAr : p.titleRu);
  const unitTitle = (u) => (ui === "ar" ? u.titleAr : u.titleRu);
  const taskPrompt = (task) => (ui === "ar" ? task.prompt_learner || task.prompt_ar || task.prompt : task.prompt_ru || task.prompt || task.prompt_learner);
  const partInstr = (part) => (ui === "ar" ? part.instruction_learner || part.instruction : part.instruction);

  function header(backTo, heading, sub) {
    return `<div class="top">${backTo ? `<button class="back" data-act="back" aria-label="${esc(t("رجوع", "Назад"))}">${ui === "ar" ? "→" : "←"}</button>` : ""}<h1>${esc(heading)}${sub ? `<small>${esc(sub)}</small>` : ""}</h1></div>`;
  }

  function home() {
    const cards = papers
      .map((p, i) => {
        const label = p.levelLabel ? (ui === "ar" ? p.levelLabel.ar : p.levelLabel.ru) : "";
        return `<div class="card"><h2>${esc(title(p))}</h2>${label ? `<span class="label">${esc(label)}</span>` : ""}<p>${esc(
          p.units.map((u) => unitTitle(u)).join(" · "),
        )}</p><div class="nav"><button class="pill" data-act="paper" data-i="${i}">${esc(t("افتح النموذج", "Открыть вариант"))}</button></div></div>`;
      })
      .join("");
    return `${header(false, t("اختبارات C2", "Экзамены C2"), t("ثلاثة نماذج على صيغها الحقيقية", "Три варианта в их настоящих форматах"))}<div class="nav" style="margin:0 0 12px"><button class="pill ghost" data-act="exit">${esc(t("رجوع إلى الدورة", "Назад к курсу"))}</button></div>${cards}<p class="note">${esc(
      t("تدريب على صيغة الاختبار، وليس شهادة رسميّة.", "Тренировка в формате экзамена, не официальный сертификат."),
    )}</p>`;
  }

  function paperScreen(p) {
    const rows = p.units
      .map(
        (u, i) =>
          `<div class="row"><div><b>${esc(unitTitle(u))}</b><small>${esc(
            [u.time ? t(`${u.time} دقيقة`, `${u.time} мин`) : "", (u.items || u.choices).length ? t(`${(u.items || u.choices).length} سؤالًا`, `${(u.items || u.choices).length} заданий`) : "", u.tasks.length ? t(`${u.tasks.length} مهام`, `${u.tasks.length} задания`) : "", u.points ? `${u.points}` : ""]
              .filter(Boolean)
              .join(" · "),
          )}</small></div><button class="pill ghost" data-act="unit" data-i="${i}">${esc(t("ابدأ", "Начать"))}</button></div>`,
      )
      .join("");
    const label = p.levelLabel ? `<span class="label">${esc(ui === "ar" ? p.levelLabel.ar : p.levelLabel.ru)}</span>` : "";
    const rule = p.passRule ? `<p class="note">${esc(p.passRule)}</p>` : p.scoring && p.scoring.note_ru ? `<p class="note">${esc(ui === "ar" ? p.scoring.note_ar : p.scoring.note_ru)}</p>` : "";
    return `${header(true, title(p), t("اختر القسم", "Выберите часть"))}${label ? `<div class="card">${label}${rule}</div>` : ""}<div class="card">${rows}</div>`;
  }

  function unitScreen(p, ui2, unit, i) {
    const u = unit;
    const answers = run.answers;
    const blocks = [];
    const all = u.items || u.choices;
    u.parts.forEach((part) => {
      const items = all.filter((c) => Number(c.part) === Number(part.part));
      blocks.push(
        `<div class="card">${partInstr(part) ? `<p>${esc(partInstr(part))}</p>` : ""}${(part.texts || [])
          .map((x) => `<div class="texts" dir="auto">${x.title ? `<b>${esc(x.title)}</b><br>` : ""}${esc(x.body || x.text || "")}</div>`)
          .join("")}${(part.tasks || []).map((task) => `<div class="texts" dir="auto">${esc(taskPrompt(task))}</div>`).join("")}</div>`,
      );
      items.forEach((q) => blocks.push(itemBlock(q, answers)));
    });
    const orphans = all.filter((c) => !u.parts.some((p2) => Number(p2.part) === Number(c.part)));
    orphans.forEach((q) => blocks.push(itemBlock(q, answers)));
    u.tasks.forEach((task) => {
      const key = `${u.key}:task:${task.n}`;
      blocks.push(
        `<div class="card"><p dir="auto">${esc(taskPrompt(task))}</p>${task.words ? `<p class="note">${esc(t(`الكلمات: ${task.words}`, `Слов: ${task.words}`))}</p>` : ""}${
          task.time_min ? `<p class="note">${esc(t(`الزمن: ${task.time_min} دقيقة`, `Время: ${task.time_min} мин`))}</p>` : ""
        }<textarea dir="auto" data-act="write" data-key="${esc(key)}">${esc(answers.get(key) || "")}</textarea>${(task.criteria || [])
          .map((c) => `<p class="note">• ${esc(c)}</p>`)
          .join("")}</div>`,
      );
    });
    return `${header(true, unitTitle(u), t(`القسم ${u.n} · ${u.time} دقيقة`, `Часть ${u.n} · ${u.time} мин`))}<div class="card row"><div><b>${esc(
      t("الوقت المتبقّي", "Осталось"),
    )}</b><small>${esc(t("يتوقّف القسم عند الصفر", "Часть закрывается на нуле"))}</small></div><span class="clock" id="c2x-clock">--:--</span></div>${blocks.join(
      "",
    )}<div class="nav"><button class="pill ghost" data-act="back">${esc(t("رجوع", "Назад"))}</button><button class="pill" data-act="submit">${esc(
      t("أنهِ القسم", "Завершить часть"),
    )}</button></div>`;
  }

  function itemBlock(q, answers) {
    if (q.kind === "typed") {
      const v = answers.get(q.n);
      return `<div class="card"><div class="q" dir="auto">${q.n}. ${esc(q.prompt)}</div><input class="typed" dir="auto" data-act="type" data-q="${q.n}" value="${esc(v == null ? "" : v)}" placeholder="${esc(t("اكتب الكلمة", "Впишите слово"))}" autocomplete="off"></div>`;
    }
    const key = q.n;
    const picked = answers.get(key);
    const opts = q.options
      .map((o, k) => {
        const letter = ["А", "Б", "В", "Г", "Д"][k] || String(k + 1);
        return `<button class="opt${picked === k ? " on" : ""}" data-act="pick" data-q="${q.n}" data-k="${k}"><span class="k">${letter}</span><span dir="auto">${esc(o)}</span></button>`;
      })
      .join("");
    return `<div class="card"><div class="q" dir="auto">${q.n}. ${esc(q.prompt)}</div><div class="opts">${opts}</div></div>`;
  }

  function resultScreen() {
    const u = run.unit;
    const all = u.items || u.choices;
    const total = all.length;
    let right = 0;
    all.forEach((q) => {
      if (q.kind === "typed") {
        if (normWord(run.answers.get(q.n)) && normWord(run.answers.get(q.n)) === normWord(q.answer)) right += 1;
      } else if (run.answers.get(q.n) === Number(q.answer)) right += 1;
    });
    const pct = total ? Math.round((right / total) * 100) : 0;
    const passed = total ? pct >= 66 : null;
    const review = all
      .map((q) => {
        if (q.kind === "typed") {
          const given = normWord(run.answers.get(q.n));
          const ok = !!given && given === normWord(q.answer);
          return `<div class="rev"><span class="mark ${ok ? "pass" : "fail"}">${ok ? "✓" : "✗"}</span><b dir="auto">${q.n}. ${esc(q.prompt)}</b><small dir="auto">${esc(t(`إجابتك: ${given || "—"}`, `Ваш ответ: ${given || "—"}`))}${ok ? "" : ` · ${esc(t("الصحيح: ", "Верно: "))}${esc(q.answer)}`}</small></div>`;
        }
        const picked = run.answers.get(q.n);
        const ok = picked === Number(q.answer);
        return `<div class="rev"><span class="mark ${ok ? "pass" : "fail"}">${ok ? "✓" : "✗"}</span><b dir="auto">${q.n}. ${esc(q.prompt)}</b><small dir="auto">${esc(
          t(`إجابتك: ${picked == null ? "—" : q.options[picked]}`, `Ваш ответ: ${picked == null ? "—" : q.options[picked]}`),
        )}${ok ? "" : ` · ${esc(t("الصحيح: ", "Верно: "))}${esc(q.options[Number(q.answer)])}`}</small></div>`;
      })
      .join("");
    return `${header(true, t("نتيجة القسم", "Результат части"), unitTitle(u))}<div class="card"><div class="big ${passed === null ? "" : passed ? "pass" : "fail"}"><span dir="ltr">${right} / ${total} · ${pct}%</span></div><p>${
      passed === null ? esc(t("هذا القسم لا يدخل في علامة آليّة.", "Эта часть не входит в автоматический балл.")) : passed ? esc(t("فوق حدّ 66% لهذا القسم.", "Выше порога 66% для этой части.")) : esc(t("تحت حدّ 66% لهذا القسم.", "Ниже порога 66% для этой части."))
    }</p>${u.tasks.length ? `<p class="note">${esc(t("الكتابة والمحادثة: تصحيح ذاتي بمعايير الورقة.", "Письмо и говорение: самопроверка по критериям варианта."))}</p>` : ""}</div><div class="card">${review}</div><div class="nav"><button class="pill" data-act="back">${esc(t("رجوع", "Назад"))}</button></div>`;
  }

  function paint() {
    const p = view.paper;
    if (view.name === "home") root.innerHTML = home();
    else if (view.name === "paper") root.innerHTML = paperScreen(p);
    else if (view.name === "unit") root.innerHTML = unitScreen(p, null, view.unit, view.unitIndex);
    else if (view.name === "result") root.innerHTML = resultScreen();
    document.documentElement.dir = ui === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = ui;
    tick();
  }

  function tick() {
    const el = document.getElementById("c2x-clock");
    if (!el || !run) return;
    const left = Math.max(0, run.endsAt - Date.now());
    const s = Math.floor(left / 1000);
    el.textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    el.classList.toggle("low", s <= 60);
    if (left <= 0) {
      clearInterval(timer);
      timer = null;
      submit();
    }
  }

  function startUnit(p, i) {
    const u = p.units[i];
    run = { unit: u, answers: new Map(), endsAt: Date.now() + (u.time || 0) * 60000 };
    view = { name: "unit", paper: p, unit: u, unitIndex: i };
    paint();
    if (timer) clearInterval(timer);
    timer = u.time ? setInterval(tick, 1000) : null;
  }

  function submit() {
    if (!run) return;
    if (timer) clearInterval(timer);
    timer = null;
    view = { name: "result", paper: view.paper };
    paint();
  }

  root.addEventListener("click", (ev) => {
    const el = ev.target.closest("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    if (act === "paper") {
      const p = papers[Number(el.dataset.i)];
      ui = p.learner === "ru" ? "ru" : "ar";
      view = { name: "paper", paper: p };
      paint();
    } else if (act === "unit") {
      startUnit(view.paper, Number(el.dataset.i));
    } else if (act === "pick") {
      run.answers.set(Number(el.dataset.q), Number(el.dataset.k));
      paint();
    } else if (act === "write") {
      run.answers.set(el.dataset.key, el.value);
    } else if (act === "submit") {
      submit();
    } else if (act === "exit") {
      if (history.length > 1) history.back();
      else location.href = "a1.html";
    } else if (act === "back") {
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
  });

  Promise.all(
    PAPERS.map((p) =>
      fetch(p.file, { cache: "no-cache" })
        .then((r) => r.json())
        .then((d) => norm(d))
        .catch(() => null),
    ),
  ).then((list) => {
    papers = list.filter(Boolean);
    if (!papers.length) {
      root.innerHTML = `<div class="card">${esc(t("تعذّر تحميل النماذج.", "Не удалось загрузить варианты."))}</div>`;
      return;
    }
    ui = papers[0].learner === "ru" ? "ru" : "ar";
    paint();
  });
})();
