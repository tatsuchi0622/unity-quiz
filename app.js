/* Unity Quiz - ランダム試験アプリ
 * QUESTIONS は questions.js、多言語UIは i18n.js (t / CURRENT_LANG / I18N) から供給される。
 * 問題文・選択肢は原文(英語)のまま。UIラベルのみ言語切替する。
 */
(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  // ---- 状態 ----
  let quiz = [];          // 今回出題する問題（シャッフル済み）
  let current = 0;        // 現在の問題インデックス
  let answers = [];       // ユーザーの回答 { pickedText, correct }
  let locked = false;     // 回答確定後の再クリック防止
  let mode = "instant";   // instant | end (採点タイミング)

  // ---- ユーティリティ ----
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // **bold** と `code` を軽くマークダウン変換
  function md(s) {
    return escapeHtml(s)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  // ---- 画面切替 ----
  function show(id) {
    document.querySelectorAll(".screen").forEach((el) => el.classList.remove("active"));
    $("#" + id).classList.add("active");
  }

  // ---- 言語適用 ----
  function applyStatic() {
    document.documentElement.lang = CURRENT_LANG;
    document.title = t("appTitle");

    // data-i18n を持つ静的要素
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      el.textContent = t(el.getAttribute("data-i18n"));
    });

    // パラメータ付きの静的要素
    $("#app-title").textContent = t("appTitle");
    $("#subtitle").textContent = t("subtitle", { n: QUESTIONS.length });
    $("#count-hint").textContent = t("countHint", { n: QUESTIONS.length });

    // プリセットボタン
    document.querySelectorAll(".preset").forEach((b) => {
      b.textContent = t("presetUnit", { n: b.dataset.n });
    });

    // 言語ボタンのアクティブ表示
    document.querySelectorAll(".lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === CURRENT_LANG);
    });
  }

  function setLang(lang) {
    if (!I18N[lang]) return;
    CURRENT_LANG = lang;
    localStorage.setItem("quizLang", lang);
    applyStatic();
    // 動的画面を再描画
    const active = document.querySelector(".screen.active");
    if (active && active.id === "quiz-screen") renderQuestion();
    else if (active && active.id === "result-screen") finish();
  }

  // ---- 開始 ----
  function startQuiz() {
    const total = QUESTIONS.length;
    let count = parseInt($("#question-count").value, 10);
    if (isNaN(count) || count < 1) count = 10;
    count = Math.min(count, total);
    mode = document.querySelector('input[name="mode"]:checked').value;

    // 問題をランダムに count 問選ぶ
    const picked = shuffle(QUESTIONS).slice(0, count);

    // 各問の選択肢もシャッフルして、正解テキストを追跡
    quiz = picked.map((q) => {
      const entries = Object.entries(q.options); // [key, text]
      const shuffled = shuffle(entries);
      const correctText = q.options[q.correct];
      return {
        id: q.id,
        question: q.question,
        choices: shuffled.map(([key, text]) => ({ key, text })),
        correctText,
        explanation: q.explanation,
      };
    });

    current = 0;
    answers = new Array(quiz.length).fill(null);
    show("quiz-screen");
    renderQuestion();
  }

  // ---- 問題描画 ----
  function renderQuestion() {
    locked = false;
    const q = quiz[current];
    const num = current + 1;
    const total = quiz.length;

    $("#progress-text").textContent = t("progress", { num, total });
    $("#progress-bar-fill").style.width = `${(num / total) * 100}%`;

    const answeredCount = answers.filter((a) => a && a.correct).length;
    $("#score-live").textContent = t("scoreLive", { n: answeredCount });

    $("#question-text").innerHTML = md(q.question);

    const list = $("#choices");
    list.innerHTML = "";
    q.choices.forEach((c, i) => {
      const btn = document.createElement("button");
      btn.className = "choice";
      btn.type = "button";
      btn.innerHTML =
        `<span class="choice-label">${String.fromCharCode(65 + i)}</span>` +
        `<span class="choice-text">${md(c.text)}</span>`;
      btn.addEventListener("click", () => pick(btn, c));
      list.appendChild(btn);
    });

    // すでに回答済みの問題に戻ってきた場合は状態を復元
    const prev = answers[current];
    if (prev) {
      if (mode === "instant") {
        locked = true;
        revealAnswer(prev.pickedText);
      } else {
        // まとめて採点：選択のハイライトのみ復元
        q.choices.forEach((c, i) => {
          if (c.text === prev.pickedText) list.children[i].classList.add("selected");
        });
        $("#feedback").className = "feedback";
        $("#feedback").innerHTML = "";
      }
    } else {
      $("#feedback").className = "feedback";
      $("#feedback").innerHTML = "";
    }

    $("#next-btn").textContent = current === total - 1 ? t("resultBtn") : t("nextBtn");
    $("#next-btn").disabled = !prev; // 未回答なら進めない
    $("#prev-btn").disabled = current === 0;
  }

  function pick(btn, choice) {
    if (locked && mode === "instant") return;
    const q = quiz[current];
    const isCorrect = choice.text === q.correctText;
    answers[current] = {
      pickedText: choice.text,
      correct: isCorrect,
    };

    if (mode === "instant") {
      locked = true;
      revealAnswer(choice.text);
    } else {
      // 採点は最後 → 選択中のハイライトのみ
      document.querySelectorAll(".choice").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
    }
    $("#next-btn").disabled = false;
    const answeredCount = answers.filter((a) => a && a.correct).length;
    $("#score-live").textContent = t("scoreLive", { n: answeredCount });
  }

  function revealAnswer(pickedText) {
    const q = quiz[current];
    const btns = document.querySelectorAll(".choice");
    q.choices.forEach((c, i) => {
      const b = btns[i];
      if (c.text === q.correctText) b.classList.add("correct");
      if (c.text === pickedText && c.text !== q.correctText) b.classList.add("wrong");
    });

    const isCorrect = pickedText === q.correctText;
    const fb = $("#feedback");
    fb.className = "feedback " + (isCorrect ? "ok" : "ng");
    fb.innerHTML =
      `<div class="fb-head">${isCorrect ? t("feedbackCorrect") : t("feedbackWrong")}</div>` +
      (isCorrect
        ? ""
        : `<div class="fb-line">${escapeHtml(t("correctLabel"))}<strong>${md(q.correctText)}</strong></div>`) +
      (q.explanation ? `<div class="fb-expl">${md(q.explanation)}</div>` : "");
  }

  function next() {
    if (!answers[current]) return;
    if (current < quiz.length - 1) {
      current++;
      renderQuestion();
    } else {
      finish();
    }
  }

  function prev() {
    if (current > 0) {
      current--;
      renderQuestion();
    }
  }

  // ---- 結果 ----
  function finish() {
    const total = quiz.length;
    const correct = answers.filter((a) => a && a.correct).length;
    const pct = Math.round((correct / total) * 100);

    $("#result-score").textContent = `${correct} / ${total}`;
    $("#result-pct").textContent = `${pct}%`;

    let msg = "";
    if (pct === 100) msg = t("msgPerfect");
    else if (pct >= 80) msg = t("msgGreat");
    else if (pct >= 60) msg = t("msgPass");
    else msg = t("msgLow");
    $("#result-msg").textContent = msg;

    const ring = $("#result-ring");
    ring.style.background =
      `conic-gradient(var(--accent) ${pct * 3.6}deg, var(--track) 0deg)`;

    // 回答の一覧
    const review = $("#review-list");
    review.innerHTML = "";
    quiz.forEach((q, i) => {
      const a = answers[i];
      const ok = a && a.correct;
      const item = document.createElement("div");
      item.className = "review-item " + (ok ? "ok" : "ng");
      item.innerHTML =
        `<div class="rv-q"><span class="rv-mark">${ok ? "✓" : "✗"}</span>${md(q.question)}</div>` +
        `<div class="rv-a">${escapeHtml(t("correctLabel"))}<strong>${md(q.correctText)}</strong>` +
        (a ? ` / ${escapeHtml(t("yourLabel"))}${md(a.pickedText)}` : ` / ${escapeHtml(t("unanswered"))}`) +
        `</div>` +
        (q.explanation ? `<div class="rv-e">${md(q.explanation)}</div>` : "");
      review.appendChild(item);
    });

    show("result-screen");
  }

  // ---- 初期化 ----
  function init() {
    $("#question-count").max = QUESTIONS.length;

    applyStatic(); // 保存された言語を反映

    $("#start-btn").addEventListener("click", startQuiz);
    $("#next-btn").addEventListener("click", next);
    $("#prev-btn").addEventListener("click", prev);
    $("#retry-btn").addEventListener("click", () => show("start-screen"));
    $("#quit-btn").addEventListener("click", () => show("start-screen"));

    document.querySelectorAll(".preset").forEach((b) => {
      b.addEventListener("click", () => {
        $("#question-count").value = b.dataset.n;
      });
    });

    document.querySelectorAll(".lang-btn").forEach((b) => {
      b.addEventListener("click", () => setLang(b.dataset.lang));
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
