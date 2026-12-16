/* ==========================================================================
   suntube — Course Spaced Repetition (SM-2), Flashcards & Export Engine
   ========================================================================== */

(() => {
  "use strict";

  const SRS_KEY = "suntube.courses.srs.v1";
  const COURSE_KEY = "suntube.courses.v1";
  const DAY_MS = 24 * 60 * 60 * 1000;
  const MIN_MS = 60 * 1000;

  function loadStore() {
    try {
      const raw = localStorage.getItem(SRS_KEY);
      if (!raw) return { cards: {}, customCards: {}, unlockedLessons: {} };
      const parsed = JSON.parse(raw);
      return {
        cards: parsed && typeof parsed.cards === "object" && parsed.cards ? parsed.cards : {},
        customCards: parsed && typeof parsed.customCards === "object" && parsed.customCards ? parsed.customCards : {},
        unlockedLessons:
          parsed && typeof parsed.unlockedLessons === "object" && parsed.unlockedLessons ? parsed.unlockedLessons : {},
      };
    } catch {
      return { cards: {}, customCards: {}, unlockedLessons: {} };
    }
  }

  let srsStore = loadStore();

  function saveStore() {
    try {
      localStorage.setItem(SRS_KEY, JSON.stringify(srsStore));
    } catch {
      // ignore quota errors
    }
  }

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCustomCards(courseId) {
    const list = srsStore.customCards[courseId];
    return Array.isArray(list) ? list : [];
  }

  function getAllCards(course) {
    if (!course) return [];
    const builtIn = Array.isArray(course.flashcards) ? course.flashcards : [];
    const custom = getCustomCards(course.id);
    const seen = new Set();
    const merged = [];
    for (const c of [...builtIn, ...custom]) {
      if (!c || !c.id || seen.has(c.id)) continue;
      seen.add(c.id);
      merged.push(c);
    }
    return merged;
  }

  function getCompletedSetFromCourseStore(courseId) {
    try {
      const raw = JSON.parse(localStorage.getItem(COURSE_KEY) || "{}");
      const list = raw?.[courseId]?.completedLessons;
      return new Set(Array.isArray(list) ? list : []);
    } catch {
      return new Set();
    }
  }

  function isLessonUnlocked(courseId, lessonId) {
    if (!lessonId) return true;
    if (srsStore.unlockedLessons?.[courseId]?.[lessonId]) return true;
    return getCompletedSetFromCourseStore(courseId).has(lessonId);
  }

  function unlockLessonCards(course, lessonId, delayHours = 24) {
    if (!course || !lessonId) return 0;
    if (!srsStore.unlockedLessons[course.id] || typeof srsStore.unlockedLessons[course.id] !== "object") {
      srsStore.unlockedLessons[course.id] = {};
    }
    const now = Date.now();
    if (!srsStore.unlockedLessons[course.id][lessonId]) {
      srsStore.unlockedLessons[course.id][lessonId] = now;
    }

    const dueAt = now + delayHours * 60 * 60 * 1000;
    let newlyScheduled = 0;
    for (const c of course.flashcards || []) {
      if (c.lessonId === lessonId && !srsStore.cards[c.id]) {
        srsStore.cards[c.id] = {
          interval: 0,
          ease: 2.5,
          reps: 0,
          lapses: 0,
          dueAt,
          lastGrade: 0,
          updatedAt: now,
        };
        newlyScheduled++;
      }
    }
    saveStore();
    updateSidebarDueBadge();
    return newlyScheduled;
  }

  function getUnlockedCards(course) {
    if (!course) return [];
    const builtIn = Array.isArray(course.flashcards) ? course.flashcards : [];
    const custom = getCustomCards(course.id);
    const seen = new Set();
    const merged = [];
    for (const c of builtIn) {
      if (!c || !c.id || seen.has(c.id)) continue;
      if (!isLessonUnlocked(course.id, c.lessonId)) continue;
      seen.add(c.id);
      merged.push(c);
    }
    for (const c of custom) {
      if (!c || !c.id || seen.has(c.id)) continue;
      seen.add(c.id);
      merged.push(c);
    }
    return merged;
  }

  function interleaveByModule(cards) {
    const buckets = new Map();
    for (const c of cards) {
      const key = c.moduleNumber || 0;
      if (!buckets.has(key)) buckets.set(key, []);
      buckets.get(key).push(c);
    }
    const queues = [...buckets.values()];
    const out = [];
    let added = true;
    while (added) {
      added = false;
      for (const q of queues) {
        if (q.length > 0) {
          out.push(q.shift());
          added = true;
        }
      }
    }
    return out;
  }

  function getCardState(cardId) {
    return srsStore.cards[cardId] || null;
  }

  function isCardDue(cardId, now = Date.now()) {
    const st = getCardState(cardId);
    if (!st) return true;
    return !st.dueAt || st.dueAt <= now;
  }

  function getDueCards(course, filter = {}) {
    const now = Date.now();
    const due = getUnlockedCards(course).filter((c) => {
      if (filter.lessonId && c.lessonId !== filter.lessonId) return false;
      if (filter.moduleNumber && Number(c.moduleNumber) !== Number(filter.moduleNumber)) return false;
      return isCardDue(c.id, now);
    });
    return interleaveByModule(due);
  }

  function getGlobalDueSummary(courses) {
    const list = Array.isArray(courses)
      ? courses
      : typeof window !== "undefined" && Array.isArray(window.SUNTUBE_COURSES)
      ? window.SUNTUBE_COURSES
      : [];
    let totalDue = 0;
    let totalUnlocked = 0;
    let firstDueCourse = null;
    for (const c of list) {
      const unlocked = getUnlockedCards(c).length;
      const due = getDueCards(c).length;
      totalUnlocked += unlocked;
      if (due > 0 && !firstDueCourse) firstDueCourse = c;
      totalDue += due;
    }
    return { totalDue, totalUnlocked, firstDueCourse };
  }

  function updateSidebarDueBadge() {
    if (typeof document === "undefined") return;
    const navEl = document.getElementById("nav-courses");
    if (!navEl) return;
    const { totalDue } = getGlobalDueSummary();
    let badge = navEl.querySelector(".course-nav-due-badge");
    if (totalDue > 0) {
      if (!badge) {
        badge = document.createElement("span");
        badge.className = "course-nav-due-badge";
        navEl.appendChild(badge);
      }
      badge.textContent = String(totalDue);
      badge.title = `${totalDue} flashcard${totalDue === 1 ? "" : "s"} due today`;
    } else if (badge) {
      badge.remove();
    }
  }

  function previewNextInterval(cardId, grade) {
    const prev = getCardState(cardId) || { interval: 0, ease: 2.5, reps: 0, lapses: 0 };
    if (grade === 1) return "10m";
    if (grade === 2) {
      const days = prev.reps === 0 ? 1 : Math.max(1, Math.round(prev.interval * 1.2));
      return `${days}d`;
    }
    if (grade === 3) {
      const days = prev.reps === 0 ? 1 : prev.reps === 1 ? 6 : Math.max(2, Math.round(prev.interval * prev.ease));
      return `${days}d`;
    }
    // grade === 4 (Easy)
    const days = prev.reps === 0 ? 4 : Math.max(4, Math.round(prev.interval * prev.ease * 1.3));
    return `${days}d`;
  }

  // SM-2 scheduling: 1=Again, 2=Hard, 3=Good, 4=Easy
  function gradeCard(cardId, grade) {
    const now = Date.now();
    const prev = getCardState(cardId) || { interval: 0, ease: 2.5, reps: 0, lapses: 0 };
    let ease = typeof prev.ease === "number" ? prev.ease : 2.5;
    let reps = prev.reps || 0;
    let lapses = prev.lapses || 0;
    let interval = prev.interval || 0;
    let dueAt = now;

    if (grade === 1) {
      reps = 0;
      lapses += 1;
      interval = 0;
      ease = Math.max(1.3, ease - 0.2);
      dueAt = now + 10 * MIN_MS;
    } else if (grade === 2) {
      interval = reps === 0 ? 1 : Math.max(1, Math.round(interval * 1.2));
      reps += 1;
      ease = Math.max(1.3, ease - 0.15);
      dueAt = now + interval * DAY_MS;
    } else if (grade === 3) {
      if (reps === 0) interval = 1;
      else if (reps === 1) interval = 6;
      else interval = Math.max(2, Math.round(interval * ease));
      reps += 1;
      dueAt = now + interval * DAY_MS;
    } else {
      if (reps === 0) interval = 4;
      else interval = Math.max(4, Math.round(interval * ease * 1.3));
      reps += 1;
      ease = Math.min(3.0, ease + 0.15);
      dueAt = now + interval * DAY_MS;
    }

    srsStore.cards[cardId] = {
      interval,
      ease: Number(ease.toFixed(2)),
      reps,
      lapses,
      dueAt,
      lastGrade: grade,
      updatedAt: now,
    };
    saveStore();
    updateSidebarDueBadge();
    return srsStore.cards[cardId];
  }

  function addCustomCard(courseId, { lessonId, front, back, tag }) {
    const cleanFront = String(front || "").trim();
    const cleanBack = String(back || "").trim();
    if (!cleanFront || !cleanBack) return null;

    if (!Array.isArray(srsStore.customCards[courseId])) {
      srsStore.customCards[courseId] = [];
    }
    const cleanLesson = lessonId ? String(lessonId).trim() : null;
    const modNum = cleanLesson ? parseInt(cleanLesson.split(".")[0], 10) || null : null;
    const card = {
      id: `custom-${courseId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      lessonId: cleanLesson,
      moduleNumber: modNum,
      tag: String(tag || "Custom").trim() || "Custom",
      front: cleanFront,
      back: cleanBack,
      isCustom: true,
    };
    srsStore.customCards[courseId].push(card);
    saveStore();
    return card;
  }

  function deleteCustomCard(courseId, cardId) {
    const list = getCustomCards(courseId);
    srsStore.customCards[courseId] = list.filter((c) => c.id !== cardId);
    delete srsStore.cards[cardId];
    saveStore();
  }

  function enrollQuizCard(courseId, lessonId, quiz, isMissedOrShaky) {
    if (!quiz || !quiz.id) return null;
    const cardId = `quiz-${courseId}-${lessonId}-${quiz.id}`;
    if (!Array.isArray(srsStore.customCards[courseId])) {
      srsStore.customCards[courseId] = [];
    }
    const existing = srsStore.customCards[courseId].find((c) => c.id === cardId);
    let front = quiz.promptMarkdown;
    if (quiz.type === "mcq" && Array.isArray(quiz.options) && quiz.options.length > 0) {
      front += "\n\n" + quiz.options.map((o) => `* ${o.letter}) ${o.textMarkdown}`).join("\n");
    }
    if (!existing) {
      const modNum = lessonId ? parseInt(String(lessonId).split(".")[0], 10) || null : null;
      srsStore.customCards[courseId].push({
        id: cardId,
        lessonId,
        moduleNumber: modNum,
        tag: `Quiz ${quiz.id} · ${quiz.tag}`,
        front,
        back: quiz.answerMarkdown,
        isCustom: true,
        isQuizRecall: true,
      });
    }
    if (isMissedOrShaky) {
      srsStore.cards[cardId] = {
        interval: 0,
        ease: 2.3,
        reps: 0,
        lapses: (srsStore.cards[cardId]?.lapses || 0) + 1,
        dueAt: Date.now(),
        lastGrade: 1,
        updatedAt: Date.now(),
      };
    }
    saveStore();
    updateSidebarDueBadge();
    return cardId;
  }

  function importCardsJson(courseId, jsonStr) {
    const parsed = JSON.parse(jsonStr);
    const list = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.cards) ? parsed.cards : null;
    if (!list) {
      throw new Error("Expected a JSON array of flashcards or { cards: [...] }.");
    }
    let added = 0;
    for (const item of list) {
      if (!item || !item.front || !item.back) continue;
      const tag =
        item.tag ||
        (item.archetype
          ? String(item.archetype)
              .split("_")
              .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
              .join(" ")
          : "Imported");
      addCustomCard(courseId, {
        lessonId: item.lessonId || null,
        tag,
        front: item.front,
        back: item.back,
      });
      added++;
    }
    return added;
  }

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportAnkiTsv(course) {
    const cards = getAllCards(course);
    const escapeField = (s) => String(s || "").replace(/\t/g, "  ").replace(/\r?\n/g, "<br>");
    const lines = cards.map((c) => {
      const tags = [course.id, c.lessonId ? `lesson-${c.lessonId}` : "", c.tag || ""]
        .filter(Boolean)
        .map((t) => t.replace(/\s+/g, "_"))
        .join(" ");
      return `${escapeField(c.front)}\t${escapeField(c.back)}\t${tags}`;
    });
    triggerDownload(`${course.id}-flashcards.tsv`, lines.join("\n"), "text/tab-separated-values;charset=utf-8");
  }

  function exportNotebookMarkdown(course, progress) {
    const parts = [
      `# ${course.title} — Study Notebook`,
      ``,
      `Exported: ${new Date().toISOString().slice(0, 10)}`,
      ``,
    ];

    const traps = Array.isArray(progress?.bookmarkedTraps) ? progress.bookmarkedTraps : [];
    if (traps.length > 0) {
      parts.push(`## Bookmarked Common Traps`, ``);
      for (const t of traps) {
        parts.push(`### Lesson ${t.lessonId}: ${t.lessonTitle}`, ``, t.markdown, ``);
      }
    }

    for (const mod of course.modules || []) {
      const modLines = [];
      for (const lesson of mod.lessons || []) {
        const pad = (progress?.scratchpads?.[lesson.id] || "").trim();
        const openAns = progress?.openAnswers?.[lesson.id] || {};
        const openKeys = Object.keys(openAns).filter((k) => String(openAns[k] || "").trim());
        if (!pad && openKeys.length === 0) continue;
        modLines.push(`### Lesson ${lesson.id}: ${lesson.title}`, ``);
        if (pad) {
          modLines.push(`**Scratchpad Notes**`, ``, pad, ``);
        }
        for (const qid of openKeys) {
          modLines.push(`**${qid} Working**`, ``, String(openAns[qid]).trim(), ``);
        }
      }
      if (modLines.length > 0) {
        parts.push(`## Module ${mod.number}: ${mod.title}`, ``, ...modLines);
      }
    }

    const custom = getCustomCards(course.id);
    if (custom.length > 0) {
      parts.push(`## Flashcards (${custom.length})`, ``);
      for (const c of custom) {
        parts.push(`- **${c.tag || "Card"}${c.lessonId ? ` (Lesson ${c.lessonId})` : ""}**`, `  - Q: ${c.front}`, `  - A: ${c.back}`);
      }
      parts.push(``);
    }

    triggerDownload(`${course.id}-notebook.md`, parts.join("\n"), "text/markdown;charset=utf-8");
  }

  function exportBackupJson() {
    let coursesRaw = {};
    try {
      coursesRaw = JSON.parse(localStorage.getItem(COURSE_KEY) || "{}");
    } catch {
      coursesRaw = {};
    }
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      progress: coursesRaw,
      srs: srsStore,
    };
    triggerDownload(`suntube-study-backup-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  }

  function importBackupJson(jsonStr) {
    const parsed = JSON.parse(jsonStr);
    if (!parsed || typeof parsed !== "object") {
      throw new Error("Invalid backup file.");
    }
    if (parsed.progress && typeof parsed.progress === "object") {
      localStorage.setItem(COURSE_KEY, JSON.stringify(parsed.progress));
    }
    if (parsed.srs && typeof parsed.srs === "object") {
      srsStore = {
        cards: parsed.srs.cards || {},
        customCards: parsed.srs.customCards || {},
      };
      saveStore();
    }
  }

  function renderFlashcardsView(container, course, helpers) {
    const renderMd = helpers?.renderMarkdown || ((s) => escHtml(s));
    const lessons = [];
    for (const mod of course.modules || []) {
      for (const l of mod.lessons || []) lessons.push(l);
    }

    let filterLesson = "";
    let showBack = false;
    let showHint = false;
    let sessionQueue = [];
    let sessionTotal = 0;
    let sessionDone = 0;
    let composerOpen = false;
    let deckOpen = false;

    function rebuildQueue() {
      const due = getDueCards(course, filterLesson ? { lessonId: filterLesson } : {});
      sessionQueue = due.slice();
      sessionTotal = due.length;
      sessionDone = 0;
      showBack = false;
      showHint = false;
    }

    rebuildQueue();

    function draw() {
      const allCards = getAllCards(course);
      const unlockedCards = getUnlockedCards(course);
      const dueCount = getDueCards(course).length;
      const masteredCount = unlockedCards.filter((c) => {
        const st = getCardState(c.id);
        return st && st.reps >= 2 && st.interval >= 6;
      }).length;
      const current = sessionQueue[0] || null;

      let nextDueHours = null;
      if (unlockedCards.length > 0 && dueCount === 0) {
        const now = Date.now();
        let soonest = Infinity;
        for (const c of unlockedCards) {
          const st = getCardState(c.id);
          if (st && st.dueAt && st.dueAt > now && st.dueAt < soonest) soonest = st.dueAt;
        }
        if (Number.isFinite(soonest)) {
          nextDueHours = Math.max(1, Math.round((soonest - now) / (60 * 60 * 1000)));
        }
      }

      container.innerHTML = `
        <div class="course-fc-wrap">
          <div class="course-fc-stats">
            <div class="course-fc-stat-group">
              <div class="course-fc-stat">
                <span class="course-fc-stat-val">${dueCount}</span>
                <span class="course-fc-stat-lbl">Due now</span>
              </div>
              <div class="course-fc-stat">
                <span class="course-fc-stat-val">${unlockedCards.length}<span class="course-fc-stat-sub">/${allCards.length}</span></span>
                <span class="course-fc-stat-lbl">Unlocked</span>
              </div>
              <div class="course-fc-stat">
                <span class="course-fc-stat-val">${masteredCount}</span>
                <span class="course-fc-stat-lbl">Mastered</span>
              </div>
            </div>

            <div class="course-fc-actions">
              <select id="course-fc-filter" class="course-fc-select" aria-label="Filter flashcards by lesson">
                <option value="">All lessons (${allCards.length})</option>
                ${lessons
                  .map(
                    (l) =>
                      `<option value="${escHtml(l.id)}"${filterLesson === l.id ? " selected" : ""}>Lesson ${escHtml(l.id)}: ${escHtml(l.title)}</option>`
                  )
                  .join("")}
              </select>
              <button type="button" class="course-btn-secondary" id="course-fc-toggle-composer">
                <span>${composerOpen ? "Close Card Form" : "Add Flashcard"}</span>
              </button>
              <label class="course-btn-secondary course-file-btn">
                <span>Import JSON</span>
                <input type="file" id="course-fc-import-file" accept=".json,application/json" hidden />
              </label>
              ${
                allCards.length > 0
                  ? `<button type="button" class="course-btn-secondary" id="course-fc-export-tsv"><span>Export Anki .tsv</span></button>`
                  : ""
              }
            </div>
          </div>

          ${
            composerOpen
              ? `
            <form class="course-fc-composer" id="course-fc-form">
              <div class="course-fc-composer-head">
                <h3>New Flashcard</h3>
                <span>Supports Markdown &amp; KaTeX (<code>$...$</code>, <code>$$...$$</code>)</span>
              </div>
              <div class="course-fc-form-row">
                <label>
                  <span>Lesson</span>
                  <select id="fc-new-lesson" class="course-fc-select">
                    <option value="">General Course</option>
                    ${lessons
                      .map((l) => `<option value="${escHtml(l.id)}"${filterLesson === l.id ? " selected" : ""}>${escHtml(l.id)} — ${escHtml(l.title)}</option>`)
                      .join("")}
                  </select>
                </label>
                <label>
                  <span>Tag</span>
                  <input type="text" id="fc-new-tag" class="course-fc-input" placeholder="e.g. Definition, Formula, Trap" value="Concept" />
                </label>
              </div>
              <div class="course-fc-form-grid">
                <label>
                  <span>Front (Prompt / Question)</span>
                  <textarea id="fc-new-front" class="course-open-textarea" rows="3" placeholder="What is the geometric meaning of $\\det(W) = 0$?" required></textarea>
                </label>
                <label>
                  <span>Back (Answer / Derivation)</span>
                  <textarea id="fc-new-back" class="course-open-textarea" rows="3" placeholder="The linear map collapses space onto a lower-dimensional subspace (line or point)." required></textarea>
                </label>
              </div>
              <div class="course-fc-form-foot">
                <button type="submit" class="course-btn-primary">Save Flashcard</button>
              </div>
            </form>`
              : ""
          }

          <div class="course-fc-stage">
            ${
              allCards.length === 0
                ? `
              <div class="course-fc-empty">
                <h3>Flashcard Deck Ready</h3>
                <p>No flashcards loaded yet. Add cards with the button above, import a JSON deck, or rate any Practice quiz question as <strong>Missed</strong> or <strong>Shaky</strong> to queue it for spaced repetition.</p>
                <div class="course-fc-empty-actions">
                  <button type="button" class="course-btn-primary" id="course-fc-empty-add">Create First Flashcard</button>
                </div>
              </div>`
                : unlockedCards.length === 0
                ? `
              <div class="course-fc-empty">
                <h3>Complete Lesson 1.1 to Unlock Your First Cards</h3>
                <p>Flashcards unlock automatically when you finish a lesson and are scheduled for <strong>+24 hours</strong> so you practice genuine recall instead of short-term memory.</p>
                <div class="course-fc-empty-actions">
                  <button type="button" class="course-btn-secondary" id="course-fc-cram-all">Preview All Cards Anyway (${allCards.length})</button>
                </div>
              </div>`
                : !current
                ? `
              <div class="course-fc-empty">
                <h3>All Caught Up</h3>
                <p>${
                  nextDueHours
                    ? `Your unlocked cards are scheduled for spaced recall (next review in ~${nextDueHours}h). `
                    : `You reviewed ${sessionDone} card${sessionDone === 1 ? "" : "s"} in this session. `
                }Every unlocked card in ${filterLesson ? `Lesson ${escHtml(filterLesson)}` : "this course"} is scheduled for future recall.</p>
                <div class="course-fc-empty-actions">
                  <button type="button" class="course-btn-secondary" id="course-fc-cram">Practice Unlocked Cards Now (${unlockedCards.length})</button>
                </div>
              </div>`
                : `
              <div class="course-fc-session-meta">
                <span>Card ${Math.min(sessionDone + 1, sessionTotal)} of ${sessionTotal}</span>
                <span>${current.lessonId ? `Lesson ${escHtml(current.lessonId)}` : "Course"}${current.tag ? ` · ${escHtml(current.tag)}` : ""}</span>
              </div>
              <div class="course-fc-card${showBack ? " is-flipped" : ""}">
                <div class="course-fc-face">
                  <div class="course-fc-face-label">Prompt</div>
                  <div class="course-prose">${renderMd(current.front)}</div>
                  ${
                    current.hint && !showBack
                      ? showHint
                        ? `<div class="course-fc-hint-box"><strong>Hint:</strong> ${renderMd(current.hint)}</div>`
                        : `<div class="course-fc-hint-row"><button type="button" class="course-fc-hint-btn" id="course-fc-show-hint">Show Hint <kbd class="course-kbd">H</kbd></button></div>`
                      : ""
                  }
                </div>
                ${
                  showBack
                    ? `
                  <div class="course-fc-divider"></div>
                  <div class="course-fc-face course-fc-face--back">
                    <div class="course-fc-face-label">Answer</div>
                    <div class="course-prose">${renderMd(current.back)}</div>
                    ${
                      current.reviewAnchor && current.lessonId
                        ? `<div class="course-fc-anchor-row"><a href="/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(current.lessonId)}?step=read" class="course-fc-anchor-link">Source: ${escHtml(current.reviewAnchor)}</a></div>`
                        : current.reviewAnchor
                        ? `<div class="course-fc-anchor-row"><span class="course-fc-anchor-text">Source: ${escHtml(current.reviewAnchor)}</span></div>`
                        : ""
                    }
                  </div>`
                    : ""
                }
              </div>

              <div class="course-fc-controls">
                ${
                  !showBack
                    ? `<button type="button" class="course-btn-primary" id="course-fc-reveal">Reveal Answer <kbd class="course-kbd">Space</kbd></button>`
                    : `
                  <div class="course-fc-grade-bar">
                    <button type="button" class="course-fc-grade-btn is-again" data-grade="1">
                      <span class="course-fc-grade-name">Again <kbd class="course-kbd">1</kbd></span>
                      <span class="course-fc-grade-int">${previewNextInterval(current.id, 1)}</span>
                    </button>
                    <button type="button" class="course-fc-grade-btn is-hard" data-grade="2">
                      <span class="course-fc-grade-name">Hard <kbd class="course-kbd">2</kbd></span>
                      <span class="course-fc-grade-int">${previewNextInterval(current.id, 2)}</span>
                    </button>
                    <button type="button" class="course-fc-grade-btn is-good" data-grade="3">
                      <span class="course-fc-grade-name">Good <kbd class="course-kbd">3</kbd></span>
                      <span class="course-fc-grade-int">${previewNextInterval(current.id, 3)}</span>
                    </button>
                    <button type="button" class="course-fc-grade-btn is-easy" data-grade="4">
                      <span class="course-fc-grade-name">Easy <kbd class="course-kbd">4</kbd></span>
                      <span class="course-fc-grade-int">${previewNextInterval(current.id, 4)}</span>
                    </button>
                  </div>`
                }
              </div>`
            }
          </div>

          ${
            allCards.length > 0
              ? `
            <details class="course-fc-deck-browser"${deckOpen ? " open" : ""}>
              <summary id="course-fc-deck-summary">Browse Deck (${allCards.length} cards)</summary>
              <div class="course-fc-deck-list">
                ${allCards
                  .filter((c) => !filterLesson || c.lessonId === filterLesson)
                  .map((c) => {
                    const unlocked = c.isCustom || isLessonUnlocked(course.id, c.lessonId);
                    const st = getCardState(c.id);
                    const dueTxt = !unlocked
                      ? "Locked (complete lesson)"
                      : !st || st.dueAt <= Date.now()
                      ? "Due now"
                      : `In ${Math.max(1, Math.round((st.dueAt - Date.now()) / (60 * 60 * 1000)))}h`;
                    return `
                      <div class="course-fc-deck-row">
                        <div class="course-fc-deck-main">
                          <div class="course-fc-deck-meta">
                            ${c.lessonId ? `<span>Lesson ${escHtml(c.lessonId)}</span>` : `<span>General</span>`}
                            <span>·</span>
                            <span>${escHtml(c.tag || "Concept")}</span>
                            <span>·</span>
                            <span>${dueTxt}</span>
                          </div>
                          <div class="course-fc-deck-front">${renderMd(c.front)}</div>
                        </div>
                        ${
                          c.isCustom
                            ? `<button type="button" class="course-btn-secondary course-fc-del-btn" data-del-id="${escHtml(c.id)}">Delete</button>`
                            : ""
                        }
                      </div>`;
                  })
                  .join("")}
              </div>
            </details>`
              : ""
          }
        </div>
      `;

      wireEvents();
    }

    function submitGrade(grade) {
      const current = sessionQueue[0];
      if (!current) return;
      gradeCard(current.id, grade);
      sessionQueue.shift();
      if (grade === 1) {
        sessionQueue.push(current);
      } else {
        sessionDone++;
      }
      showBack = false;
      showHint = false;
      draw();
    }

    function wireEvents() {
      const filterEl = document.getElementById("course-fc-filter");
      if (filterEl) {
        filterEl.addEventListener("change", () => {
          filterLesson = filterEl.value;
          rebuildQueue();
          draw();
        });
      }

      const toggleComp = document.getElementById("course-fc-toggle-composer");
      if (toggleComp) {
        toggleComp.addEventListener("click", () => {
          composerOpen = !composerOpen;
          draw();
        });
      }

      const emptyAdd = document.getElementById("course-fc-empty-add");
      if (emptyAdd) {
        emptyAdd.addEventListener("click", () => {
          composerOpen = true;
          draw();
        });
      }

      const form = document.getElementById("course-fc-form");
      if (form) {
        form.addEventListener("submit", (e) => {
          e.preventDefault();
          const lId = document.getElementById("fc-new-lesson")?.value || null;
          const tag = document.getElementById("fc-new-tag")?.value || "Concept";
          const front = document.getElementById("fc-new-front")?.value || "";
          const back = document.getElementById("fc-new-back")?.value || "";
          const added = addCustomCard(course.id, { lessonId: lId, tag, front, back });
          if (added) {
            composerOpen = false;
            rebuildQueue();
            draw();
          }
        });
      }

      const importFile = document.getElementById("course-fc-import-file");
      if (importFile) {
        importFile.addEventListener("change", () => {
          const file = importFile.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            try {
              importCardsJson(course.id, String(reader.result || "[]"));
              rebuildQueue();
              draw();
            } catch (err) {
              alert(`Import failed: ${err.message}`);
            }
          };
          reader.readAsText(file);
        });
      }

      const exportTsvBtn = document.getElementById("course-fc-export-tsv");
      if (exportTsvBtn) {
        exportTsvBtn.addEventListener("click", () => exportAnkiTsv(course));
      }

      const cramBtn = document.getElementById("course-fc-cram");
      if (cramBtn) {
        cramBtn.addEventListener("click", () => {
          const cards = getUnlockedCards(course).filter((c) => !filterLesson || c.lessonId === filterLesson);
          sessionQueue = interleaveByModule(cards);
          sessionTotal = sessionQueue.length;
          sessionDone = 0;
          showBack = false;
          showHint = false;
          draw();
        });
      }

      const cramAllBtn = document.getElementById("course-fc-cram-all");
      if (cramAllBtn) {
        cramAllBtn.addEventListener("click", () => {
          const cards = getAllCards(course).filter((c) => !filterLesson || c.lessonId === filterLesson);
          sessionQueue = interleaveByModule(cards);
          sessionTotal = sessionQueue.length;
          sessionDone = 0;
          showBack = false;
          showHint = false;
          draw();
        });
      }

      const hintBtn = document.getElementById("course-fc-show-hint");
      if (hintBtn) {
        hintBtn.addEventListener("click", () => {
          showHint = true;
          draw();
        });
      }

      const revealBtn = document.getElementById("course-fc-reveal");
      if (revealBtn) {
        revealBtn.addEventListener("click", () => {
          showBack = true;
          draw();
        });
      }

      container.querySelectorAll(".course-fc-grade-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const grade = parseInt(btn.getAttribute("data-grade") || "3", 10);
          submitGrade(grade);
        });
      });

      container.querySelectorAll(".course-fc-del-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-del-id");
          if (id) {
            deleteCustomCard(course.id, id);
            deckOpen = true;
            rebuildQueue();
            draw();
          }
        });
      });

      const deckSummary = document.getElementById("course-fc-deck-summary");
      if (deckSummary) {
        deckSummary.addEventListener("click", () => {
          deckOpen = !deckOpen;
        });
      }
    }

    // Keyboard handler for active flashcard session
    container._fcKeyHandler = (e) => {
      if (!document.body.contains(container)) return false;
      const current = sessionQueue[0];
      if (!current) return false;
      if ((e.key === "h" || e.key === "H") && !showBack && current.hint && !showHint) {
        e.preventDefault();
        showHint = true;
        draw();
        return true;
      }
      if (e.code === "Space" && !showBack) {
        e.preventDefault();
        showBack = true;
        draw();
        return true;
      }
      if (showBack && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        submitGrade(parseInt(e.key, 10));
        return true;
      }
      return false;
    };

    draw();
  }

  if (typeof window !== "undefined") {
    window.SuntubeCourseSRS = {
      getAllCards,
      getUnlockedCards,
      getDueCards,
      getGlobalDueSummary,
      updateSidebarDueBadge,
      unlockLessonCards,
      gradeCard,
      addCustomCard,
      deleteCustomCard,
      enrollQuizCard,
      importCardsJson,
      exportAnkiTsv,
      exportNotebookMarkdown,
      exportBackupJson,
      importBackupJson,
      renderFlashcardsView,
    };
  }
})();
