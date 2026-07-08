/* Unity Quiz - ランダム試験アプリ
 * QUESTIONS はページ内(index.html)で先に読み込まれる questions.js から供給される。
 */
(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  // ---- 状態 ----
  let quiz = [];          // 今回出題する問題（シャッフル済み）
  let current = 0;        // 現在の問題インデックス
  let answers = [];       // ユーザーの回答 { picked, correct }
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

  // ---- 開始 ----
  function startQuiz() {
    const total = QUESTIONS.length;
    let count = parseInt($("#question-count").value, 10);
    if (isNaN(count) || count < 1) count = 10;
    count = Math.min(count, total);
    mode = document.querySelector('input[name="mode"]:checked').value;

    // 問題をランダムに count 問選ぶ
    const picked = shuffle(QUESTIONS).slice(0, count);

    // 各問の選択肢もシャッフルして、正解キーを追跡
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

    $("#progress-text").textContent = `問題 ${num} / ${total}`;
    $("#progress-bar-fill").style.width = `${(num / total) * 100}%`;

    const answeredCount = answers.filter((a) => a && a.correct).length;
    $("#score-live").textContent = `正解 ${answeredCount}`;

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
      locked = true;
      revealAnswer(prev.pickedText);
    } else {
      $("#feedback").className = "feedback";
      $("#feedback").innerHTML = "";
    }

    $("#next-btn").textContent = current === total - 1 ? "結果を見る" : "次の問題 →";
    $("#next-btn").disabled = mode === "instant" && !prev;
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
      $("#next-btn").disabled = false;
    } else {
      // 採点は最後 → 選択中のハイライトのみ
      document.querySelectorAll(".choice").forEach((b) => b.classList.remove("selected"));
      btn.classList.add("selected");
      $("#next-btn").disabled = false;
    }
    const answeredCount = answers.filter((a) => a && a.correct).length;
    $("#score-live").textContent = `正解 ${answeredCount}`;
  }

  function revealAnswer(pickedText) {
    const q = quiz[current];
    const btns = document.querySelectorAll(".choice");
    btns.forEach((b) => {
      const text = b.querySelector(".choice-text").textContent;
      // choice-text は md() 済みなので比較用に元テキストを data 属性で持たせるより、
      // q.choices と突き合わせる
    });
    q.choices.forEach((c, i) => {
      const b = btns[i];
      if (c.text === q.correctText) b.classList.add("correct");
      if (c.text === pickedText && c.text !== q.correctText) b.classList.add("wrong");
    });

    const isCorrect = pickedText === q.correctText;
    const fb = $("#feedback");
    fb.className = "feedback " + (isCorrect ? "ok" : "ng");
    fb.innerHTML =
      `<div class="fb-head">${isCorrect ? "✓ 正解" : "✗ 不正解"}</div>` +
      (isCorrect
        ? ""
        : `<div class="fb-line">正解: <strong>${md(q.correctText)}</strong></div>`) +
      (q.explanation ? `<div class="fb-expl">${md(q.explanation)}</div>` : "");
  }

  function next() {
    if (mode === "end" && !answers[current]) return;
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
    if (pct === 100) msg = "満点！お見事です 🎉";
    else if (pct >= 80) msg = "素晴らしい成績です 👏";
    else if (pct >= 60) msg = "合格ライン。あと少し！";
    else msg = "復習して再挑戦しましょう 💪";
    $("#result-msg").textContent = msg;

    const ring = $("#result-ring");
    ring.style.background =
      `conic-gradient(var(--accent) ${pct * 3.6}deg, var(--track) 0deg)`;

    // 間違えた問題の一覧
    const review = $("#review-list");
    review.innerHTML = "";
    quiz.forEach((q, i) => {
      const a = answers[i];
      const ok = a && a.correct;
      const item = document.createElement("div");
      item.className = "review-item " + (ok ? "ok" : "ng");
      item.innerHTML =
        `<div class="rv-q"><span class="rv-mark">${ok ? "✓" : "✗"}</span>${md(q.question)}</div>` +
        `<div class="rv-a">正解: <strong>${md(q.correctText)}</strong>` +
        (a ? ` / あなた: ${md(a.pickedText)}` : " / 未回答") +
        `</div>` +
        (q.explanation ? `<div class="rv-e">${md(q.explanation)}</div>` : "");
      review.appendChild(item);
    });

    show("result-screen");
  }

  // ---- 初期化 ----
  function init() {
    $("#total-questions").textContent = QUESTIONS.length;
    $("#question-count").max = QUESTIONS.length;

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
  }

  document.addEventListener("DOMContentLoaded", init);
})();
