/* ==========================================================================
   suntube — Courses Module (Watch -> Read -> Practice + Autodidact Studio)
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "suntube.courses.v1";

  function loadCourseStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  let courseStore = loadCourseStore();

  function saveCourseStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(courseStore));
    } catch {
      // ignore quota errors
    }
  }

  function getCourseProgress(courseId) {
    if (!courseStore[courseId] || typeof courseStore[courseId] !== "object") {
      courseStore[courseId] = {};
    }
    const p = courseStore[courseId];
    p.lastLessonId = p.lastLessonId || null;
    p.completedLessons = Array.isArray(p.completedLessons) ? p.completedLessons : [];
    p.stepsDone = p.stepsDone && typeof p.stepsDone === "object" ? p.stepsDone : {};
    p.quizAnswers = p.quizAnswers && typeof p.quizAnswers === "object" ? p.quizAnswers : {};
    p.openAnswers = p.openAnswers && typeof p.openAnswers === "object" ? p.openAnswers : {};
    p.quizConfidence = p.quizConfidence && typeof p.quizConfidence === "object" ? p.quizConfidence : {};
    p.openRevealed = p.openRevealed && typeof p.openRevealed === "object" ? p.openRevealed : {};
    p.rubricChecks = p.rubricChecks && typeof p.rubricChecks === "object" ? p.rubricChecks : {};
    p.scratchpads = p.scratchpads && typeof p.scratchpads === "object" ? p.scratchpads : {};
    p.drawings = p.drawings && typeof p.drawings === "object" ? p.drawings : {};
    p.bookmarkedTraps = Array.isArray(p.bookmarkedTraps) ? p.bookmarkedTraps : [];
    p.testedOutModules = Array.isArray(p.testedOutModules) ? p.testedOutModules : [];
    p.capstoneChecks = p.capstoneChecks && typeof p.capstoneChecks === "object" ? p.capstoneChecks : {};
    return p;
  }

  function escHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function renderKatexExpr(expr, displayMode) {
    const clean = expr.replace(/\\\$/g, "$").trim();
    if (typeof window !== "undefined" && window.katex && typeof window.katex.renderToString === "function") {
      try {
        return window.katex.renderToString(clean, {
          displayMode: Boolean(displayMode),
          throwOnError: false,
          strict: false,
        });
      } catch {
        // fallback below
      }
    }
    return `<code class="course-math-fallback">${escHtml(clean)}</code>`;
  }

  function renderCourseMarkdown(md) {
    if (!md) return "";
    let text = String(md).replace(/\r\n/g, "\n");

    const tokens = [];
    const rawTokens = [];
    const addToken = (html, rawSrc) => {
      const idx = tokens.length;
      tokens.push(html);
      rawTokens.push(rawSrc ?? "");
      return `@@COURSE_TOK_${idx}@@`;
    };
    const restoreRawTokens = (str) =>
      String(str || "").replace(/@@COURSE_TOK_(\d+)@@/g, (_, idx) => rawTokens[Number(idx)] ?? "");

    // 1. Fenced code blocks
    text = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (full, lang, code) => {
      const cls = lang ? ` class="language-${escHtml(lang)}"` : "";
      return addToken(`<pre class="course-code-block"><code${cls}>${escHtml(code.replace(/\n$/, ""))}</code></pre>`, full);
    });

    // 2. Display math $$...$$
    text = text.replace(/\$\$([\s\S]+?)\$\$/g, (full, expr) => {
      return addToken(`<div class="course-math-block">${renderKatexExpr(expr, true)}</div>`, full);
    });

    // 3. Inline code `...`
    text = text.replace(/`([^`\n]+)`/g, (full, code) => {
      return addToken(`<code class="course-inline-code">${escHtml(code)}</code>`, full);
    });

    // 4. Inline math $...$
    text = text.replace(/\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/g, (full, expr) => {
      return addToken(`<span class="course-math-inline">${renderKatexExpr(expr, false)}</span>`, full);
    });

    function renderInline(raw) {
      let s = escHtml(raw);
      s = s.replace(/\*\*([^*\n]*?)\(\*\*(\s*@@COURSE_TOK_\d+@@\s*)\*\*\)([^*\n]*?)\*\*/g, "**$1($2)$3**");
      s = s.replace(/\*\*([^*\n]*?)\*\*(\s*@@COURSE_TOK_\d+@@\s*)\*\*([^*\n]*?)\*\*/g, "**$1$2$3**");
      s = s.replace(/(@@COURSE_TOK_\d+@@)\*\*:\*\*/g, "$1:");
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
        return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="course-link">${label}</a>`;
      });
      s = s.replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>");
      s = s.replace(/(^|[^\*])\*([^*\n]+?)\*(?!\*)/g, "$1<em>$2</em>");
      return s;
    }

    function isTableRow(line) {
      const t = line.trim();
      return t.startsWith("|") && t.endsWith("|") && t.length > 2;
    }

    function isTableSep(line) {
      const t = line.trim();
      if (!isTableRow(t)) return false;
      const cells = t.slice(1, -1).split("|").map((c) => c.trim());
      return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
    }

    function splitTableCells(line) {
      return line
        .trim()
        .slice(1, -1)
        .split("|")
        .map((c) => c.trim());
    }

    const lines = text.split("\n");
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      if (/^@@COURSE_TOK_\d+@@$/.test(trimmed)) {
        out.push(trimmed);
        i++;
        continue;
      }

      const hMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
      if (hMatch) {
        const level = hMatch[1].length;
        const tag = level === 2 ? "h3" : level === 3 ? "h4" : "h5";
        out.push(`<${tag} class="course-prose-${tag}">${renderInline(hMatch[2])}</${tag}>`);
        i++;
        continue;
      }

      if (trimmed.startsWith(">")) {
        const qLines = [];
        while (i < lines.length && lines[i].trim().startsWith(">")) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ""));
          i++;
        }
        const qBody = qLines.join(" ").trim();
        if (/^\*\*Bridge Note:\*\*/i.test(qBody)) {
          const cleanBody = qBody.replace(/^\*\*Bridge Note:\*\*\s*/i, "");
          out.push(
            `<aside class="course-callout course-callout--bridge"><div class="course-callout-label">Bridge Note</div><div class="course-callout-body">${renderInline(cleanBody)}</div></aside>`
          );
        } else if (/^\*\*Common Trap:\*\*/i.test(qBody)) {
          const cleanBody = qBody.replace(/^\*\*Common Trap:\*\*\s*/i, "");
          const rawTrap = restoreRawTokens(cleanBody);
          out.push(
            `<aside class="course-callout course-callout--trap" data-trap-enc="${encodeURIComponent(rawTrap)}"><div class="course-callout-head"><div class="course-callout-label">Common Trap</div><button type="button" class="course-trap-bookmark-btn" title="Save trap to Course Notebook">Save to Notebook</button></div><div class="course-callout-body">${renderInline(cleanBody)}</div></aside>`
          );
        } else {
          out.push(`<blockquote class="course-quote">${renderInline(qBody)}</blockquote>`);
        }
        continue;
      }

      if (i + 1 < lines.length && isTableRow(trimmed) && isTableSep(lines[i + 1])) {
        const headers = splitTableCells(trimmed);
        i += 2;
        const rows = [];
        while (i < lines.length && isTableRow(lines[i].trim())) {
          rows.push(splitTableCells(lines[i].trim()));
          i++;
        }
        const thead = `<thead><tr>${headers.map((h) => `<th>${renderInline(h)}</th>`).join("")}</tr></thead>`;
        const tbody = `<tbody>${rows
          .map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join("")}</tr>`)
          .join("")}</tbody>`;
        out.push(`<div class="course-table-wrap"><table class="course-table">${thead}${tbody}</table></div>`);
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          const olMatch = curTrim.match(/^\d+\.\s+(.*)$/);
          if (olMatch) {
            items.push({ text: olMatch[1], sub: [] });
            i++;
          } else if (/^\s{2,}[*-]\s+/.test(cur) && items.length > 0) {
            items[items.length - 1].sub.push(cur.replace(/^\s+[*-]\s+/, "").trim());
            i++;
          } else if (!curTrim) {
            let nextIdx = i + 1;
            while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
            if (nextIdx < lines.length && (/^\d+\.\s+/.test(lines[nextIdx].trim()) || /^\s{2,}[*-]\s+/.test(lines[nextIdx]))) {
              i = nextIdx;
            } else {
              break;
            }
          } else {
            break;
          }
        }
        const liHtml = items
          .map((item) => {
            const subHtml =
              item.sub.length > 0
                ? `<ul class="course-sublist">${item.sub.map((s) => `<li>${renderInline(s)}</li>`).join("")}</ul>`
                : "";
            return `<li>${item.text ? renderInline(item.text) : ""}${subHtml}</li>`;
          })
          .join("");
        out.push(`<ol class="course-ol">${liHtml}</ol>`);
        continue;
      }

      if (/^[*-]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length) {
          const cur = lines[i];
          const curTrim = cur.trim();
          if (/^\s{2,}[*-]\s+/.test(cur) && items.length > 0) {
            items[items.length - 1].sub.push(cur.replace(/^\s+[*-]\s+/, "").trim());
            i++;
          } else if (/^[*-]\s+/.test(curTrim)) {
            items.push({ text: curTrim.replace(/^[*-]\s+/, ""), sub: [] });
            i++;
          } else if (!curTrim) {
            let nextIdx = i + 1;
            while (nextIdx < lines.length && !lines[nextIdx].trim()) nextIdx++;
            if (nextIdx < lines.length && /^[*-]\s+/.test(lines[nextIdx].trim())) {
              i = nextIdx;
            } else {
              break;
            }
          } else {
            break;
          }
        }
        const liHtml = items
          .map((item) => {
            const subHtml =
              item.sub.length > 0
                ? `<ul class="course-sublist">${item.sub.map((s) => `<li>${renderInline(s)}</li>`).join("")}</ul>`
                : "";
            return `<li>${renderInline(item.text)}${subHtml}</li>`;
          })
          .join("");
        out.push(`<ul class="course-ul">${liHtml}</ul>`);
        continue;
      }

      const pLines = [];
      while (i < lines.length) {
        const curTrim = lines[i].trim();
        if (
          !curTrim ||
          /^@@COURSE_TOK_\d+@@$/.test(curTrim) ||
          /^(#{2,4})\s+/.test(curTrim) ||
          curTrim.startsWith(">") ||
          /^\d+\.\s+/.test(curTrim) ||
          /^[*-]\s+/.test(curTrim) ||
          (i + 1 < lines.length && isTableRow(curTrim) && isTableSep(lines[i + 1]))
        ) {
          break;
        }
        pLines.push(curTrim);
        i++;
      }
      if (pLines.length > 0) {
        out.push(`<p>${renderInline(pLines.join(" "))}</p>`);
      }
    }

    let html = out.join("\n");
    for (let t = tokens.length - 1; t >= 0; t--) {
      html = html.split(`@@COURSE_TOK_${t}@@`).join(tokens[t]);
    }
    return html;
  }

  // SVG Icons (zero emojis)
  const ICON_CHECK = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  const ICON_ARROW_RIGHT = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>`;
  const ICON_ARROW_LEFT = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"></line><polyline points="12 19 5 12 12 5"></polyline></svg>`;
  const ICON_PLAY = `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"></polygon></svg>`;
  const ICON_BOOK = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"></path><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"></path></svg>`;
  const ICON_PEN = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"></path><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path></svg>`;
  const ICON_FOCUS = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path></svg>`;
  const ICON_RAIL = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"></rect><line x1="9" y1="3" x2="9" y2="21"></line></svg>`;
  const ICON_EXTERNAL = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;
  const ICON_CARDS = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="16" height="14" rx="2"></rect><path d="M6 2h14a2 2 0 0 1 2 2v12"></path></svg>`;
  const ICON_CHIP = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"></rect><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"></path></svg>`;

  function getCourses() {
    return typeof window !== "undefined" && Array.isArray(window.SUNTUBE_COURSES) ? window.SUNTUBE_COURSES : [];
  }

  function flattenLessons(course) {
    const list = [];
    for (const mod of course.modules || []) {
      for (const lesson of mod.lessons || []) {
        list.push(lesson);
      }
    }
    return list;
  }

  function findLesson(course, lessonId) {
    const all = flattenLessons(course);
    const idx = all.findIndex((l) => l.id === lessonId);
    if (idx === -1) return null;
    return {
      lesson: all[idx],
      prevLesson: idx > 0 ? all[idx - 1] : null,
      nextLesson: idx + 1 < all.length ? all[idx + 1] : null,
      index: idx,
      total: all.length,
    };
  }

  function navigateCourse(path) {
    if (typeof window.SuntubeNavigate === "function") {
      window.SuntubeNavigate(path);
    } else {
      window.location.href = path;
    }
  }

  function parseRoute(routeStr) {
    const raw = String(routeStr || "/courses").replace(/^#/, "");
    const clean = raw.split("?")[0];
    const queryStr = raw.includes("?") ? raw.slice(raw.indexOf("?") + 1) : "";
    const params = new URLSearchParams(queryStr);
    const stepParam = params.get("step");
    const step = ["watch", "read", "lab", "practice"].includes(stepParam) ? stepParam : "watch";

    const parts = clean.replace(/^\/?courses\/?/, "").split("/").filter(Boolean);
    const courseId = parts[0] || null;
    const second = parts[1] || null;
    const third = parts[2] || null;

    if (second && ["flashcards", "notebook", "resources"].includes(second)) {
      return { courseId, overviewTab: second, lessonId: null, testOutMod: null, step };
    }
    if (second === "test-out" && third) {
      return { courseId, overviewTab: "test-out", lessonId: null, testOutMod: parseInt(third, 10), step };
    }
    return {
      courseId,
      overviewTab: "syllabus",
      lessonId: second,
      testOutMod: null,
      step,
    };
  }

  function getLessonQuizScore(lesson, progress) {
    const savedQuiz = progress.quizAnswers[lesson.id] || {};
    const savedOpen = progress.openRevealed[lesson.id] || {};
    let correctOrAttempted = 0;
    for (const q of lesson.quizzes || []) {
      if (q.type === "mcq") {
        if (savedQuiz[q.id] === q.correctLetter) correctOrAttempted++;
      } else if (savedOpen[q.id] || (progress.openAnswers[lesson.id]?.[q.id] || "").trim()) {
        correctOrAttempted++;
      }
    }
    return { done: correctOrAttempted, total: (lesson.quizzes || []).length };
  }

  // Active keyboard context
  let activeStudioCtx = null;
  let activeFlashcardHost = null;
  let railCollapsedDesktop = false;
  let railAutoCollapsed = false;
  let drawerOpen = false;
  let labSplitOpen = false;
  let activeDrawerMode = "write";
  let activeScratchpadMode = "write";
  let customDrawerWidth = null;
  let customLabWidth = null;
  let shortcutsRegistered = false;

  function registerGlobalShortcuts() {
    if (shortcutsRegistered || typeof document === "undefined") return;
    shortcutsRegistered = true;

    document.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const path = window.location.pathname || "";
      if (!path.startsWith("/courses")) return;

      if (e.key === "Escape") {
        const pop = document.getElementById("course-shortcut-popover");
        if (pop && !pop.hidden) {
          e.preventDefault();
          e.stopPropagation();
          pop.hidden = true;
          return;
        }
        const studioEl = document.getElementById("course-studio");
        if (studioEl && studioEl.classList.contains("rail-mobile-open")) {
          e.preventDefault();
          e.stopPropagation();
          studioEl.classList.remove("rail-mobile-open");
          return;
        }
        if (studioEl && studioEl.classList.contains("drawer-open")) {
          e.preventDefault();
          e.stopPropagation();
          const closeBtn = document.getElementById("course-close-drawer");
          if (closeBtn) closeBtn.click();
          return;
        }
        if (studioEl && studioEl.classList.contains("lab-split-open")) {
          e.preventDefault();
          e.stopPropagation();
          const closeLabBtn = document.getElementById("course-close-lab");
          if (closeLabBtn) closeLabBtn.click();
          return;
        }
      }

      const tag = (document.activeElement?.tagName || "").toUpperCase();
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || document.activeElement?.isContentEditable) {
        return;
      }

      if (activeFlashcardHost && typeof activeFlashcardHost._fcKeyHandler === "function") {
        if (activeFlashcardHost._fcKeyHandler(e)) return;
      }

      if (!activeStudioCtx) return;
      const { course, lesson, prevLesson, nextLesson } = activeStudioCtx;
      const hasDigitalLab = course.labEngine === "digital-logic";

      if (e.key === "1") {
        e.preventDefault();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(lesson.id)}?step=watch`);
      } else if (e.key === "2") {
        e.preventDefault();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(lesson.id)}?step=read`);
      } else if (e.key === "3") {
        e.preventDefault();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(lesson.id)}?step=${hasDigitalLab ? "lab" : "practice"}`);
      } else if (e.key === "4" && hasDigitalLab) {
        e.preventDefault();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(lesson.id)}?step=practice`);
      } else if ((e.key === "l" || e.key === "L") && hasDigitalLab) {
        e.preventDefault();
        const btn = document.getElementById("course-toggle-lab");
        if (btn) btn.click();
      } else if (e.key === "s" || e.key === "S") {
        e.preventDefault();
        const btn = document.getElementById("course-toggle-drawer");
        if (btn) btn.click();
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        const btn = document.getElementById("course-focus-toggle");
        if (btn) btn.click();
      } else if (e.key === "[" && prevLesson) {
        e.preventDefault();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(prevLesson.id)}?step=watch`);
      } else if (e.key === "]" && nextLesson) {
        e.preventDefault();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(nextLesson.id)}?step=watch`);
      } else if (e.key === "?") {
        e.preventDefault();
        const pop = document.getElementById("course-shortcut-popover");
        if (pop) pop.hidden = !pop.hidden;
      }
    });
  }

  // =========================================================================
  // View 0: Courses Index (Compact Thumbnail Grid + Daily Recall Banner)
  // =========================================================================
  function renderCoursesIndex(container, courses) {
    activeStudioCtx = null;
    activeFlashcardHost = null;
    document.body.classList.remove("course-focus-mode", "course-studio-mode");

    const srs = window.SuntubeCourseSRS;
    let totalDue = 0;
    let firstDueCourse = courses[0] || null;
    if (srs) {
      for (const c of courses) {
        const due = srs.getDueCards(c).length;
        if (due > 0 && totalDue === 0) firstDueCourse = c;
        totalDue += due;
      }
    }

    container.innerHTML = `
      <div class="courses-index">
        <div class="courses-index-head">
          <h1>Courses</h1>
          <span class="courses-index-sub">${courses.length} ${courses.length === 1 ? "course" : "courses"}</span>
        </div>

        ${
          totalDue > 0 && firstDueCourse
            ? `
          <div class="course-recall-banner">
            <div class="course-recall-banner-text">
              ${ICON_CARDS}
              <span><strong>Daily Recall:</strong> ${totalDue} flashcard${totalDue === 1 ? "" : "s"} due for review</span>
            </div>
            <a href="/courses/${encodeURIComponent(firstDueCourse.id)}/flashcards" class="course-btn-primary course-btn-sm">
              <span>Review Now</span>
              ${ICON_ARROW_RIGHT}
            </a>
          </div>`
            : ""
        }

        <div class="courses-thumb-grid">
          ${courses
            .map((course) => {
              const progress = getCourseProgress(course.id);
              const allLessons = flattenLessons(course);
              const completedSet = new Set(progress.completedLessons);
              const completedCount = allLessons.filter((l) => completedSet.has(l.id)).length;
              const pct = allLessons.length > 0 ? Math.round((completedCount / allLessons.length) * 100) : 0;
              const thumbVid = course.modules?.[0]?.lessons?.[1]?.video?.videoId || course.modules?.[0]?.lessons?.[0]?.video?.videoId || "kYB8IZa5AuE";
              const thumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(thumbVid)}/hqdefault.jpg`;
              const fallbackThumbUrl = `https://i.ytimg.com/vi/${encodeURIComponent(thumbVid)}/mqdefault.jpg`;

              return `
                <a href="/courses/${encodeURIComponent(course.id)}" class="course-thumb-card">
                  <div class="course-thumb-wrap">
                    <img src="${thumbUrl}" referrerpolicy="no-referrer" onerror="this.onerror=null;this.src='${fallbackThumbUrl}'" alt="${escHtml(course.title)}" class="course-thumb-img" loading="lazy" />
                    <span class="course-thumb-badge">${course.stats.lessons} lessons · ${escHtml(course.stats.totalDuration)}</span>
                    ${
                      completedCount > 0
                        ? `<div class="course-thumb-progress" aria-hidden="true"><div class="course-thumb-progress-fill" style="width: ${pct}%"></div></div>`
                        : ""
                    }
                  </div>
                  <div class="course-thumb-body">
                    <h2 class="course-thumb-title">${escHtml(course.shortTitle || course.title)}</h2>
                    <div class="course-thumb-meta">
                      <span>${course.stats.modules} modules</span>
                      <span class="course-dot">·</span>
                      <span>${escHtml(course.stats.studyDuration || course.stats.totalDuration)}</span>
                      ${
                        completedCount > 0
                          ? `<span class="course-dot">·</span><span class="course-thumb-done">${completedCount}/${allLessons.length} done</span>`
                          : ""
                      }
                    </div>
                  </div>
                </a>`;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  // =========================================================================
  // View A: Course Overview (Syllabus / Flashcards / Notebook / Resources / Test-Out)
  // =========================================================================
  function renderCourseOverview(container, course, activeTab = "syllabus", testOutMod = null) {
    activeStudioCtx = null;
    activeFlashcardHost = null;
    document.body.classList.remove("course-focus-mode", "course-studio-mode");

    const progress = getCourseProgress(course.id);
    const allLessons = flattenLessons(course);
    const completedSet = new Set(progress.completedLessons);
    const completedCount = allLessons.filter((l) => completedSet.has(l.id)).length;

    let resumeLessonId = progress.lastLessonId;
    if (!resumeLessonId || !allLessons.some((l) => l.id === resumeLessonId)) {
      const firstIncomplete = allLessons.find((l) => !completedSet.has(l.id));
      resumeLessonId = (firstIncomplete || allLessons[0]).id;
    }
    const ctaLabel = completedCount > 0 || progress.lastLessonId ? `Continue Lesson ${resumeLessonId}` : "Start Course";

    const srs = window.SuntubeCourseSRS;
    const dueCards = srs ? srs.getDueCards(course).length : 0;
    const totalCards = srs ? srs.getAllCards(course).length : 0;

    const baseHash = `/courses/${encodeURIComponent(course.id)}`;

    container.innerHTML = `
      <div class="course-overview">
        <header class="course-hero">
          <a href="/courses" class="course-back-link course-overview-back">
            ${ICON_ARROW_LEFT}
            <span>Courses</span>
          </a>
          <h1 class="course-hero-title">${escHtml(course.title)}</h1>

          <div class="course-hero-actions">
            <a href="${baseHash}/${encodeURIComponent(resumeLessonId)}" class="course-btn-primary">
              <span>${escHtml(ctaLabel)}</span>
              ${ICON_ARROW_RIGHT}
            </a>
            <span class="course-hero-quiet-meta">
              ${course.stats.modules} modules · ${allLessons.length} lessons · ${escHtml(course.stats.totalDuration)} video (${escHtml(course.stats.studyDuration || "~14h study")}) · ${completedCount}/${allLessons.length} completed
            </span>
          </div>

          <details class="course-ilos-disclosure">
            <summary>Learning outcomes (${course.ilos.length})</summary>
            <ol class="course-ilo-list">
              ${course.ilos
                .map(
                  (ilo, idx) => `
                <li class="course-ilo-item">
                  <span class="course-ilo-num">0${idx + 1}</span>
                  <div class="course-ilo-text">${renderCourseMarkdown(ilo)}</div>
                </li>`
                )
                .join("")}
            </ol>
          </details>
        </header>

        <nav class="course-overview-tabs" aria-label="Course sections">
          <a href="${baseHash}" class="course-overview-tab${activeTab === "syllabus" ? " is-active" : ""}">Syllabus</a>
          <a href="${baseHash}/flashcards" class="course-overview-tab${activeTab === "flashcards" ? " is-active" : ""}">
            <span>Flashcards</span>
            ${dueCards > 0 ? `<span class="course-tab-pill">${dueCards} due</span>` : totalCards > 0 ? `<span class="course-tab-pill is-muted">${totalCards}</span>` : ""}
          </a>
          <a href="${baseHash}/notebook" class="course-overview-tab${activeTab === "notebook" ? " is-active" : ""}">Notebook &amp; Export</a>
          <a href="${baseHash}/resources" class="course-overview-tab${activeTab === "resources" ? " is-active" : ""}">Resources &amp; Capstone</a>
        </nav>

        <div id="course-overview-body"></div>
      </div>
    `;

    const bodyEl = document.getElementById("course-overview-body");
    if (!bodyEl) return;

    if (activeTab === "flashcards") {
      if (srs) {
        activeFlashcardHost = bodyEl;
        srs.renderFlashcardsView(bodyEl, course, { renderMarkdown: renderCourseMarkdown });
      } else {
        bodyEl.innerHTML = `<p>Flashcard module unavailable.</p>`;
      }
      return;
    }

    if (activeTab === "notebook") {
      renderNotebookView(bodyEl, course, progress);
      return;
    }

    if (activeTab === "resources") {
      renderResourcesView(bodyEl, course, progress);
      return;
    }

    if (activeTab === "test-out" && testOutMod) {
      renderTestOutView(bodyEl, course, progress, testOutMod);
      return;
    }

    // Default: Syllabus
    bodyEl.innerHTML = `
      ${
        dueCards > 0
          ? `
        <div class="course-recall-banner">
          <div class="course-recall-banner-text">
            ${ICON_CARDS}
            <span><strong>Daily Recall:</strong> ${dueCards} card${dueCards === 1 ? "" : "s"} ready for spaced repetition</span>
          </div>
          <a href="${baseHash}/flashcards" class="course-btn-secondary">
            <span>Start Review</span>
            ${ICON_ARROW_RIGHT}
          </a>
        </div>`
          : ""
      }
      <section class="course-syllabus-section">
        <div class="course-modules-list">
          ${course.modules
            .map((mod) => {
              const modDone = mod.lessons.filter((l) => completedSet.has(l.id)).length;
              const isTestedOut = progress.testedOutModules.includes(mod.number);
              return `
                <div class="course-module-block">
                  <div class="course-module-head">
                    <div class="course-module-title-wrap">
                      <span class="course-module-num">Module ${String(mod.number).padStart(2, "0")}</span>
                      <h3>${escHtml(mod.title)}</h3>
                    </div>
                    <div class="course-module-head-right">
                      <a href="${baseHash}/test-out/${mod.number}" class="course-module-testout-btn${isTestedOut ? " is-passed" : ""}">
                        ${isTestedOut ? "Tested Out" : "Test Out"}
                      </a>
                      <span class="course-module-count">${modDone}/${mod.lessons.length}</span>
                    </div>
                  </div>
                  <div class="course-lesson-rows">
                    ${mod.lessons
                      .map((lesson) => {
                        const isDone = completedSet.has(lesson.id);
                        const qScore = getLessonQuizScore(lesson, progress);
                        const hasNotes = Boolean(
                          (progress.scratchpads[lesson.id] || "").trim() ||
                            (Array.isArray(progress.drawings[lesson.id]) && progress.drawings[lesson.id].length > 0)
                        );
                        return `
                          <a href="${baseHash}/${encodeURIComponent(lesson.id)}" class="course-lesson-row${isDone ? " is-done" : ""}">
                            <div class="course-lesson-status" aria-label="${isDone ? "Completed" : "Not completed"}">
                              ${isDone ? ICON_CHECK : `<span>${escHtml(lesson.id)}</span>`}
                            </div>
                            <div class="course-lesson-main">
                              <div class="course-lesson-title-line">
                                <span class="course-lesson-title">${escHtml(lesson.title)}</span>
                                ${lesson.isCapstone ? `<span class="course-capstone-badge">Capstone</span>` : ""}
                                ${qScore.done > 0 ? `<span class="course-lesson-pill">${qScore.done}/${qScore.total} quiz</span>` : ""}
                                ${hasNotes ? `<span class="course-lesson-pill">Notes</span>` : ""}
                              </div>
                              <div class="course-lesson-ilo">${renderCourseMarkdown(lesson.ilo)}</div>
                            </div>
                            <div class="course-lesson-meta">
                              <span class="course-lesson-creator">${escHtml(lesson.video.creator)}</span>
                              <span class="course-lesson-dur">${escHtml(lesson.video.duration)}</span>
                            </div>
                          </a>`;
                      })
                      .join("")}
                  </div>
                </div>`;
            })
            .join("")}
        </div>
      </section>
    `;
  }

  function renderNotebookView(container, course, progress) {
    const srs = window.SuntubeCourseSRS;
    const allLessons = flattenLessons(course);

    function draw(query = "") {
      const q = query.trim().toLowerCase();
      const traps = (progress.bookmarkedTraps || []).filter(
        (t) => !q || t.markdown.toLowerCase().includes(q) || t.lessonTitle.toLowerCase().includes(q)
      );

      const noteLessons = allLessons.filter((l) => {
        const pad = (progress.scratchpads[l.id] || "").trim();
        const strokes = Array.isArray(progress.drawings[l.id]) ? progress.drawings[l.id] : [];
        const openAns = progress.openAnswers[l.id] || {};
        const openTexts = Object.values(openAns).map((v) => String(v || "").trim()).filter(Boolean);
        if (!pad && strokes.length === 0 && openTexts.length === 0) return false;
        if (!q) return true;
        return (
          l.title.toLowerCase().includes(q) ||
          l.id.toLowerCase().includes(q) ||
          pad.toLowerCase().includes(q) ||
          openTexts.some((t) => t.toLowerCase().includes(q))
        );
      });

      container.innerHTML = `
        <div class="course-notebook-wrap">
          <div class="course-notebook-toolbar">
            <input type="search" id="course-nb-search" class="course-fc-input" placeholder="Search notes, derivations, and traps..." value="${escHtml(query)}" />
            <div class="course-notebook-actions">
              <button type="button" class="course-btn-secondary" id="course-nb-export-md">Export Markdown (.md)</button>
              <button type="button" class="course-btn-secondary" id="course-nb-backup-json">Backup JSON</button>
              <label class="course-btn-secondary course-file-btn">
                <span>Restore JSON</span>
                <input type="file" id="course-nb-restore-file" accept=".json,application/json" hidden />
              </label>
            </div>
          </div>

          ${
            traps.length > 0
              ? `
            <section class="course-nb-section">
              <h3 class="course-nb-section-title">Bookmarked Common Traps (${traps.length})</h3>
              <div class="course-nb-grid">
                ${traps
                  .map(
                    (t, idx) => `
                  <div class="course-nb-card">
                    <div class="course-nb-card-head">
                      <a href="/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(t.lessonId)}?step=read" class="course-nb-lesson-link">
                        Lesson ${escHtml(t.lessonId)}: ${escHtml(t.lessonTitle)}
                      </a>
                      <button type="button" class="course-nb-remove-trap" data-trap-idx="${idx}">Remove</button>
                    </div>
                    <div class="course-prose">${renderCourseMarkdown(t.markdown)}</div>
                  </div>`
                  )
                  .join("")}
              </div>
            </section>`
              : ""
          }

          <section class="course-nb-section">
            <h3 class="course-nb-section-title">Lesson Scratchpads &amp; Derivations (${noteLessons.length})</h3>
            ${
              noteLessons.length === 0
                ? `<div class="course-fc-empty"><h3>No Notes Yet</h3><p>Open the <strong>Notes</strong> drawer while watching or reading any lesson, or complete a Practice scratchpad exercise. All your LaTeX derivations appear here automatically.</p></div>`
                : `<div class="course-nb-grid">
                    ${noteLessons
                      .map((l) => {
                        const pad = (progress.scratchpads[l.id] || "").trim();
                        const strokes = Array.isArray(progress.drawings[l.id]) ? progress.drawings[l.id] : [];
                        const openAns = progress.openAnswers[l.id] || {};
                        const openKeys = Object.keys(openAns).filter((k) => String(openAns[k] || "").trim());
                        return `
                          <div class="course-nb-card">
                            <div class="course-nb-card-head">
                              <a href="/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(l.id)}?step=practice" class="course-nb-lesson-link">
                                Lesson ${escHtml(l.id)}: ${escHtml(l.title)}
                              </a>
                            </div>
                            ${pad ? `<div class="course-prose">${renderCourseMarkdown(pad)}</div>` : ""}
                            ${
                              strokes.length > 0
                                ? `
                              <div class="course-nb-sketch-wrap">
                                <div class="course-nb-sketch-head">
                                  <span class="course-nb-open-tag">Handwritten Notes (${strokes.length} strokes)</span>
                                  <button type="button" class="course-nb-remove-trap" data-dl-sketch="${escHtml(l.id)}">Download PNG</button>
                                </div>
                                <canvas class="course-nb-sketch-canvas" data-sketch-lid="${escHtml(l.id)}"></canvas>
                              </div>`
                                : ""
                            }
                            ${openKeys
                              .map(
                                (k) => `
                              <div class="course-nb-open-item">
                                <span class="course-nb-open-tag">${escHtml(k)} Working</span>
                                <div class="course-prose">${renderCourseMarkdown(openAns[k])}</div>
                              </div>`
                              )
                              .join("")}
                          </div>`;
                      })
                      .join("")}
                  </div>`
            }
          </section>
        </div>
      `;

      const searchEl = document.getElementById("course-nb-search");
      if (searchEl) {
        searchEl.addEventListener("input", () => {
          const pos = searchEl.selectionStart;
          draw(searchEl.value);
          const nextEl = document.getElementById("course-nb-search");
          if (nextEl) {
            nextEl.focus();
            nextEl.setSelectionRange(pos, pos);
          }
        });
      }

      document.getElementById("course-nb-export-md")?.addEventListener("click", () => {
        if (srs) srs.exportNotebookMarkdown(course, progress);
      });
      document.getElementById("course-nb-backup-json")?.addEventListener("click", () => {
        if (srs) srs.exportBackupJson();
      });
      document.getElementById("course-nb-restore-file")?.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file || !srs) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            srs.importBackupJson(String(reader.result || "{}"));
            courseStore = loadCourseStore();
            window.location.reload();
          } catch (err) {
            alert(`Restore failed: ${err.message}`);
          }
        };
        reader.readAsText(file);
      });

      container.querySelectorAll(".course-nb-remove-trap[data-trap-idx]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = parseInt(btn.getAttribute("data-trap-idx") || "-1", 10);
          if (idx >= 0) {
            progress.bookmarkedTraps.splice(idx, 1);
            saveCourseStore();
            draw(query);
          }
        });
      });

      if (window.SuntubeCourseSketch) {
        container.querySelectorAll(".course-nb-sketch-canvas[data-sketch-lid]").forEach((canvas) => {
          const lid = canvas.getAttribute("data-sketch-lid");
          const strokes = Array.isArray(progress.drawings[lid]) ? progress.drawings[lid] : [];
          window.SuntubeCourseSketch.renderStaticPreview(canvas, strokes);
        });
        container.querySelectorAll("[data-dl-sketch]").forEach((btn) => {
          btn.addEventListener("click", () => {
            const lid = btn.getAttribute("data-dl-sketch");
            const strokes = Array.isArray(progress.drawings[lid]) ? progress.drawings[lid] : [];
            window.SuntubeCourseSketch.downloadPng(strokes, `${course.id}-lesson-${lid}-notes.png`, true);
          });
        });
      }
    }

    draw();
  }

  function renderResourcesView(container, course, progress) {
    const resources = Array.isArray(course.resources) ? course.resources : [];
    const capstone = course.capstone;

    container.innerHTML = `
      <div class="course-resources-wrap">
        ${
          capstone
            ? `
          <section class="course-nb-section">
            <h3 class="course-nb-section-title">Capstone Deliverable</h3>
            <div class="course-nb-card">
              <h4 class="course-res-cap-title">${escHtml(capstone.title)}</h4>
              <p class="course-res-cap-desc">${escHtml(capstone.summary)}</p>
              <div class="course-rubric-list">
                ${(capstone.checklist || [])
                  .map((item, idx) => {
                    const checked = Boolean(progress.capstoneChecks[idx]);
                    return `
                      <label class="course-rubric-item${checked ? " is-checked" : ""}">
                        <input type="checkbox" class="course-cap-cb" data-cap-idx="${idx}" ${checked ? "checked" : ""} />
                        <span class="course-rubric-text">${escHtml(item)}</span>
                      </label>`;
                  })
                  .join("")}
              </div>
            </div>
          </section>`
            : ""
        }

        <section class="course-nb-section">
          <h3 class="course-nb-section-title">Primary Textbooks, Notes &amp; Reference Code</h3>
          ${
            resources.length === 0
              ? `<p class="course-scratchpad-empty">No external resources listed for this course.</p>`
              : `<div class="course-res-grid">
                  ${resources
                    .map(
                      (r) => `
                    <a href="${escHtml(r.url)}" target="_blank" rel="noopener noreferrer" class="course-res-card">
                      <div class="course-res-type">${escHtml(r.type)}</div>
                      <div class="course-res-title">${escHtml(r.title)} ${ICON_EXTERNAL}</div>
                      <div class="course-res-author">${escHtml(r.author)}</div>
                      <p class="course-res-note">${escHtml(r.note)}</p>
                    </a>`
                    )
                    .join("")}
                </div>`
          }
        </section>
      </div>
    `;

    container.querySelectorAll(".course-cap-cb").forEach((cb) => {
      cb.addEventListener("change", () => {
        const idx = cb.getAttribute("data-cap-idx");
        progress.capstoneChecks[idx] = cb.checked;
        saveCourseStore();
        cb.closest(".course-rubric-item")?.classList.toggle("is-checked", cb.checked);
      });
    });
  }

  function renderTestOutView(container, course, progress, modNum) {
    const mod = (course.modules || []).find((m) => m.number === modNum);
    if (!mod) {
      container.innerHTML = `<p>Module not found.</p>`;
      return;
    }

    const questions = [];
    for (const lesson of mod.lessons || []) {
      const mcq = (lesson.quizzes || []).find((q) => q.type === "mcq");
      if (mcq) questions.push({ lesson, quiz: mcq });
    }

    if (questions.length === 0) {
      container.innerHTML = `
        <div class="course-testout-wrap">
          <div class="course-testout-head">
            <div>
              <span class="course-module-num">Module ${String(mod.number).padStart(2, "0")} Diagnostic</span>
              <h2>Test Out: ${escHtml(mod.title)}</h2>
              <p>Diagnostic quiz questions for this module are coming soon.</p>
            </div>
            <a href="/courses/${encodeURIComponent(course.id)}" class="course-btn-secondary">Back to Syllabus</a>
          </div>
        </div>
      `;
      return;
    }

    const answers = {};
    let submitted = false;

    function draw() {
      const correctCount = questions.filter((item) => answers[item.lesson.id] === item.quiz.correctLetter).length;
      const allCorrect = submitted && questions.length > 0 && correctCount === questions.length;

      container.innerHTML = `
        <div class="course-testout-wrap">
          <div class="course-testout-head">
            <div>
              <span class="course-module-num">Module ${String(mod.number).padStart(2, "0")} Diagnostic</span>
              <h2>Test Out: ${escHtml(mod.title)}</h2>
              <p>Answer all ${questions.length} questions correctly to verify mastery and mark Module ${mod.number} complete.</p>
            </div>
            <a href="/courses/${encodeURIComponent(course.id)}" class="course-btn-secondary">Back to Syllabus</a>
          </div>

          <div class="course-quiz-list">
            ${questions
              .map(({ lesson, quiz }, idx) => {
                const chosen = answers[lesson.id] || null;
                return `
                  <div class="course-quiz-card">
                    <div class="course-quiz-badge-row">
                      <span class="course-quiz-id">Lesson ${escHtml(lesson.id)}</span>
                      <span class="course-quiz-tag">Question ${idx + 1} of ${questions.length}</span>
                    </div>
                    <div class="course-quiz-prompt course-prose">${renderCourseMarkdown(quiz.promptMarkdown)}</div>
                    <div class="course-mcq-options">
                      ${quiz.options
                        .map((opt) => {
                          let cls = "course-mcq-opt";
                          if (submitted) {
                            if (opt.letter === quiz.correctLetter) cls += " is-correct";
                            else if (opt.letter === chosen) cls += " is-wrong";
                          } else if (opt.letter === chosen) {
                            cls += " is-selected";
                          }
                          return `
                            <button type="button" class="${cls}" data-to-lid="${escHtml(lesson.id)}" data-to-letter="${escHtml(opt.letter)}">
                              <span class="course-mcq-letter">${escHtml(opt.letter)}</span>
                              <span class="course-mcq-text">${renderCourseMarkdown(opt.textMarkdown)}</span>
                            </button>`;
                        })
                        .join("")}
                    </div>
                  </div>`;
              })
              .join("")}
          </div>

          <div class="course-testout-foot">
            ${
              !submitted
                ? `<button type="button" class="course-btn-primary" id="course-to-submit">Check Diagnostic (${Object.keys(answers).length}/${questions.length} answered)</button>`
                : allCorrect
                ? `
                  <div class="course-to-result is-pass">
                    <strong>Passed (${correctCount}/${questions.length})!</strong> You demonstrated mastery of Module ${mod.number}.
                  </div>
                  <button type="button" class="course-btn-primary" id="course-to-unlock">Mark Module ${mod.number} Complete</button>`
                : `
                  <div class="course-to-result is-fail">
                    <strong>Score: ${correctCount}/${questions.length}.</strong> Review the highlighted gaps in the syllabus or retry.
                  </div>
                  <button type="button" class="course-btn-secondary" id="course-to-retry">Retry Diagnostic</button>`
            }
          </div>
        </div>
      `;

      container.querySelectorAll("[data-to-lid]").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (submitted) return;
          answers[btn.getAttribute("data-to-lid")] = btn.getAttribute("data-to-letter");
          draw();
        });
      });

      document.getElementById("course-to-submit")?.addEventListener("click", () => {
        submitted = true;
        draw();
      });

      document.getElementById("course-to-retry")?.addEventListener("click", () => {
        submitted = false;
        Object.keys(answers).forEach((k) => delete answers[k]);
        draw();
      });

      document.getElementById("course-to-unlock")?.addEventListener("click", () => {
        for (const l of mod.lessons || []) {
          if (!progress.completedLessons.includes(l.id)) {
            progress.completedLessons.push(l.id);
          }
          if (window.SuntubeCourseSRS) {
            window.SuntubeCourseSRS.unlockLessonCards(course, l.id, 24);
          }
        }
        if (!progress.testedOutModules.includes(mod.number)) {
          progress.testedOutModules.push(mod.number);
        }
        saveCourseStore();
        navigateCourse(`/courses/${encodeURIComponent(course.id)}`);
      });
    }

    draw();
  }

  // =========================================================================
  // View B: Focused Lesson Studio (with Persistent Scratchpad Drawer)
  // =========================================================================
  function renderLessonStudio(container, course, lessonId, activeStep) {
    activeFlashcardHost = null;
    const found = findLesson(course, lessonId);
    if (!found) {
      renderCourseOverview(container, course);
      return;
    }
    document.body.classList.add("course-studio-mode");

    const { lesson, prevLesson, nextLesson, total } = found;
    activeStudioCtx = { course, lesson, prevLesson, nextLesson };

    const progress = getCourseProgress(course.id);
    progress.lastLessonId = lesson.id;
    if (!progress.stepsDone[lesson.id]) {
      progress.stepsDone[lesson.id] = { watch: false, read: false, practice: false };
    }
    if (activeStep === "watch" || activeStep === "read") {
      progress.stepsDone[lesson.id][activeStep] = true;
    }
    saveCourseStore();

    const completedSet = new Set(progress.completedLessons);
    const isLessonDone = completedSet.has(lesson.id);
    const completedCount = flattenLessons(course).filter((l) => completedSet.has(l.id)).length;
    const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    const isDigitalLab = course.labEngine === "digital-logic";
    const resolvedStep = activeStep === "lab" && !isDigitalLab ? "read" : activeStep;
    const stepState = progress.stepsDone[lesson.id];
    const isFocus = document.body.classList.contains("course-focus-mode");
    const savedPad = progress.scratchpads[lesson.id] || "";
    const showLabDrawer = isDigitalLab && resolvedStep !== "lab" && labSplitOpen;

    const buildLessonHash = (targetLessonId, step) =>
      `/courses/${encodeURIComponent(course.id)}/${encodeURIComponent(targetLessonId)}?step=${step}`;

    const studioStyleParts = [];
    if (customDrawerWidth) studioStyleParts.push(`--course-drawer-w: ${customDrawerWidth}px`);
    if (customLabWidth) studioStyleParts.push(`--course-lab-w: ${customLabWidth}px`);
    const studioStyleAttr = studioStyleParts.length ? ` style="${studioStyleParts.join("; ")}"` : "";

    container.innerHTML = `
      <div class="course-studio${railCollapsedDesktop ? " rail-collapsed" : ""}${drawerOpen && !showLabDrawer ? " drawer-open" : ""}${showLabDrawer ? " lab-split-open" : ""}" id="course-studio"${studioStyleAttr}>
        <header class="course-studio-topbar">
          <div class="course-topbar-left">
            <button type="button" class="course-icon-btn" id="course-toggle-rail" title="Toggle curriculum sidebar" aria-label="Toggle curriculum sidebar">
              ${ICON_RAIL}
            </button>
            <a href="/courses/${encodeURIComponent(course.id)}" class="course-back-link">
              ${ICON_ARROW_LEFT}
              <span>Syllabus</span>
            </a>
            <span class="course-topbar-sep" aria-hidden="true">/</span>
            <span class="course-topbar-crumb">Module ${lesson.moduleNumber} · Lesson ${escHtml(lesson.id)}</span>
          </div>
          <div class="course-topbar-right">
            <button type="button" class="course-icon-btn" id="course-shortcuts-btn" title="Keyboard shortcuts (?)" aria-label="Keyboard shortcuts">?</button>
            ${
              isDigitalLab && resolvedStep !== "lab"
                ? `<button type="button" class="course-focus-btn${showLabDrawer ? " is-active" : ""}" id="course-toggle-lab" title="Toggle Always-Present Lab split pane (L)">
                    ${ICON_CHIP}
                    <span>Lab Split</span>
                  </button>`
                : ""
            }
            <button type="button" class="course-focus-btn${drawerOpen && !showLabDrawer ? " is-active" : ""}" id="course-toggle-drawer" title="Toggle persistent notes drawer (S)">
              ${ICON_PEN}
              <span>Notes</span>
            </button>
            <button type="button" class="course-focus-btn${isFocus ? " is-active" : ""}" id="course-focus-toggle" title="Toggle Focus Mode (F)">
              ${ICON_FOCUS}
              <span>${isFocus ? "Exit Focus" : "Focus"}</span>
            </button>
          </div>
        </header>

        <div class="course-shortcut-popover" id="course-shortcut-popover" hidden>
          <div class="course-shortcut-head">
            <span class="course-shortcut-title">Study Keyboard Shortcuts</span>
            <button type="button" class="course-panel-close-btn" id="course-close-shortcuts" aria-label="Close shortcuts">×</button>
          </div>
          <div class="course-shortcut-row">${isDigitalLab ? "<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd><span>Watch / Read / Lab / Practice</span>" : "<kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd><span>Watch / Read / Practice</span>"}</div>
          ${isDigitalLab ? `<div class="course-shortcut-row"><kbd>L</kbd><span>Toggle Always-Present Lab split</span></div>` : ""}
          <div class="course-shortcut-row"><kbd>S</kbd><span>Toggle Scratchpad Notes drawer</span></div>
          <div class="course-shortcut-row"><kbd>F</kbd><span>Toggle Focus Mode</span></div>
          <div class="course-shortcut-row"><kbd>[</kbd> <kbd>]</kbd><span>Previous / Next lesson</span></div>
          <div class="course-shortcut-row"><kbd>?</kbd><span>Toggle this help</span></div>
          <div class="course-shortcut-row"><kbd>Esc</kbd><span>Close open drawer or popover</span></div>
        </div>

        <div class="course-rail-backdrop" id="course-rail-backdrop"></div>

        <div class="course-studio-shell">
          <aside class="course-rail" id="course-rail" aria-label="Course curriculum">
            <div class="course-rail-header">
              <div class="course-rail-title-row">
                <div class="course-rail-title">${escHtml(course.shortTitle)}</div>
                <button type="button" class="course-panel-close-btn course-rail-close-btn" id="course-close-rail" aria-label="Close curriculum sidebar" title="Close sidebar">×</button>
              </div>
              <div class="course-rail-progress-row">
                <span>${completedCount}/${total} done</span>
                <span>${pct}%</span>
              </div>
              <div class="course-progress-track course-progress-track--sm">
                <div class="course-progress-fill" style="width: ${pct}%"></div>
              </div>
            </div>
            <nav class="course-rail-nav">
              ${course.modules
                .map(
                  (mod) => `
                <div class="course-rail-mod">
                  <div class="course-rail-mod-label">Module ${mod.number} · ${escHtml(mod.title)}</div>
                  ${mod.lessons
                    .map((l) => {
                      const active = l.id === lesson.id;
                      const done = completedSet.has(l.id);
                      return `
                        <a href="${buildLessonHash(l.id, active ? activeStep : "watch")}" class="course-rail-item${active ? " is-active" : ""}${done ? " is-done" : ""}">
                          <span class="course-rail-dot">${done ? ICON_CHECK : escHtml(l.id)}</span>
                          <span class="course-rail-item-title">${escHtml(l.title)}</span>
                        </a>`;
                    })
                    .join("")}
                </div>`
                )
                .join("")}
            </nav>
          </aside>

          <section class="course-stage" id="course-stage" aria-label="Lesson workspace">
            <div class="course-loop-bar" role="tablist" aria-label="Lesson stages">
              <a href="${buildLessonHash(lesson.id, "watch")}" role="tab" aria-selected="${resolvedStep === "watch"}" class="course-loop-tab${resolvedStep === "watch" ? " is-active" : ""}${stepState.watch ? " is-visited" : ""}">
                ${ICON_PLAY}
                <span class="course-loop-label">Watch</span>
                <span class="course-loop-sub">${escHtml(lesson.video.duration)}</span>
              </a>
              <a href="${buildLessonHash(lesson.id, "read")}" role="tab" aria-selected="${resolvedStep === "read"}" class="course-loop-tab${resolvedStep === "read" ? " is-active" : ""}${stepState.read ? " is-visited" : ""}">
                ${ICON_BOOK}
                <span class="course-loop-label">Read</span>
              </a>
              ${
                isDigitalLab
                  ? `<a href="${buildLessonHash(lesson.id, "lab")}" role="tab" aria-selected="${resolvedStep === "lab"}" class="course-loop-tab${resolvedStep === "lab" ? " is-active" : ""}${stepState.lab ? " is-visited" : ""}">
                      ${ICON_CHIP}
                      <span class="course-loop-label">Lab</span>
                    </a>`
                  : ""
              }
              <a href="${buildLessonHash(lesson.id, "practice")}" role="tab" aria-selected="${resolvedStep === "practice"}" class="course-loop-tab${resolvedStep === "practice" ? " is-active" : ""}${stepState.practice ? " is-visited" : ""}">
                ${ICON_PEN}
                <span class="course-loop-label">Practice</span>
              </a>
            </div>

            <div class="course-stage-body" id="course-stage-body">
              ${
                resolvedStep === "watch"
                  ? renderWatchStep(course, lesson, buildLessonHash)
                  : resolvedStep === "read"
                  ? renderReadStep(course, lesson, buildLessonHash)
                  : resolvedStep === "lab"
                  ? renderLabStep(course, lesson, buildLessonHash)
                  : renderPracticeStep(course, lesson, progress, isLessonDone, prevLesson, nextLesson, buildLessonHash)
              }
            </div>
          </section>

          ${
            isDigitalLab && resolvedStep !== "lab"
              ? `<aside class="course-lab-drawer" id="course-lab-drawer" aria-label="Always-present interactive lab">
                  <div class="course-resize-handle" id="course-lab-resizer" role="separator" aria-orientation="vertical" aria-label="Resize lab pane" title="Drag to resize"></div>
                  <div class="course-lab-drawer-head">
                    <div>
                      <div class="course-drawer-title">Always-Present Lab · ${escHtml(lesson.id)}</div>
                      <div class="course-drawer-sub">Persistent Chip Library · Auto-Graded</div>
                    </div>
                    <div class="course-panel-head-actions">
                      <a href="${buildLessonHash(lesson.id, "lab")}" class="course-btn-secondary course-btn-sm">Full View</a>
                      <button type="button" class="course-panel-close-btn" id="course-close-lab" aria-label="Close Lab Split" title="Close Lab (Esc)">×</button>
                    </div>
                  </div>
                  <div class="course-lab-drawer-body" id="course-lab-drawer-body">
                    ${window.SuntubeCourseLabs ? window.SuntubeCourseLabs.renderLabMarkup(course.id, lesson.id) : ""}
                  </div>
                </aside>`
              : ""
          }

          <aside class="course-drawer" id="course-drawer" aria-label="Persistent study scratchpad">
            <div class="course-resize-handle" id="course-drawer-resizer" role="separator" aria-orientation="vertical" aria-label="Resize notes drawer" title="Drag to resize"></div>
            <div class="course-drawer-head">
              <div>
                <div class="course-drawer-title">Lesson ${escHtml(lesson.id)} Notes</div>
                <div class="course-drawer-sub">Auto-saved · Synced with Practice</div>
              </div>
              <div class="course-panel-head-actions">
                <div class="course-scratchpad-tabs">
                  <button type="button" class="course-drawer-tab${activeDrawerMode === "write" ? " is-active" : ""}" data-drawer-mode="write">Write</button>
                  <button type="button" class="course-drawer-tab${activeDrawerMode === "draw" ? " is-active" : ""}" data-drawer-mode="draw">Draw</button>
                  <button type="button" class="course-drawer-tab${activeDrawerMode === "preview" ? " is-active" : ""}" data-drawer-mode="preview">Preview</button>
                </div>
                <button type="button" class="course-panel-close-btn" id="course-close-drawer" aria-label="Close Notes" title="Close Notes (Esc)">×</button>
              </div>
            </div>
            <div class="course-drawer-snippets" id="course-drawer-snippets"${activeDrawerMode !== "write" ? " hidden" : ""}>
              <button type="button" class="course-snippet-btn" data-snip="$  $">$…$</button>
              <button type="button" class="course-snippet-btn" data-snip="$$\n\n$$">$$…$$</button>
              <button type="button" class="course-snippet-btn" data-snip="\\frac{a}{b}">frac</button>
              <button type="button" class="course-snippet-btn" data-snip="\\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix}">matrix</button>
            </div>
            <textarea
              id="course-drawer-input"
              class="course-drawer-textarea"
              placeholder="Take notes while watching or reading. Supports Markdown and LaTeX $...$ / $$...$$..."${activeDrawerMode !== "write" ? " hidden" : ""}
            >${escHtml(savedPad)}</textarea>
            <div id="course-drawer-sketch" class="course-drawer-sketch"${activeDrawerMode !== "draw" ? " hidden" : ""}></div>
            <div id="course-drawer-preview" class="course-drawer-preview course-prose"${activeDrawerMode !== "preview" ? " hidden" : ""}></div>
          </aside>
        </div>
      </div>
    `;

    wireStudioEvents(container, course, lesson, resolvedStep, progress);

    const onLabPass = (lid) => {
      if (!progress.stepsDone[lid]) progress.stepsDone[lid] = { watch: false, read: false, lab: false, practice: false };
      progress.stepsDone[lid].lab = true;
      saveCourseStore();
    };

    if (window.SuntubeCourseLabs && window.SuntubeCourseLabs.hasLab(course.id, lesson.id)) {
      if (resolvedStep === "lab" || (resolvedStep === "read" && !isDigitalLab)) {
        window.SuntubeCourseLabs.mountLab(container, course.id, lesson.id, { onPass: onLabPass });
      }
      if (isDigitalLab && resolvedStep !== "lab") {
        const drawerHost = container.querySelector("#course-lab-drawer-body");
        if (drawerHost) window.SuntubeCourseLabs.mountLab(drawerHost, course.id, lesson.id, { onPass: onLabPass });
      }
    }
  }

  function renderWatchStep(course, lesson, buildLessonHash) {
    const embedUrl = `https://www.youtube.com/embed/${encodeURIComponent(lesson.video.videoId)}?rel=0&modestbranding=1&playsinline=1`;
    return `
      <div class="course-watch-pane">
        <div class="course-video-frame">
          <iframe
            id="course-video-iframe"
            src="${embedUrl}"
            title="${escHtml(lesson.video.title)}"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowfullscreen
            referrerpolicy="strict-origin-when-cross-origin"
          ></iframe>
        </div>

        <div class="course-lesson-header">
          <div class="course-lesson-kicker">
            <span>Lesson ${escHtml(lesson.id)}</span>
            ${lesson.isCapstone ? `<span class="course-capstone-badge">Capstone</span>` : ""}
          </div>
          <h1 class="course-lesson-h1">${escHtml(lesson.title)}</h1>
          <div class="course-video-meta-row">
            <span class="course-video-title-text">${escHtml(lesson.video.title)}</span>
            <span class="course-dot">·</span>
            <span>${escHtml(lesson.video.creator)}</span>
            <span class="course-dot">·</span>
            <span>${escHtml(lesson.video.duration)}</span>
            <a href="${escHtml(lesson.video.url)}" target="_blank" rel="noopener noreferrer" class="course-yt-ext">
              <span>Open on YouTube</span>
              ${ICON_EXTERNAL}
            </a>
          </div>
          ${
            lesson.video.coreRange
              ? `<div class="course-core-jump-row">
                  <button type="button" class="course-core-jump-btn" id="course-jump-core" data-start-sec="${lesson.video.coreStartSec}">
                    ${ICON_PLAY}
                    <span>${escHtml(course.coreJumpLabel || "Jump to Core Math")} (${escHtml(lesson.video.coreRange)})</span>
                  </button>
                </div>`
              : ""
          }
        </div>

        <div class="course-ilo-banner">
          <div class="course-ilo-banner-label">Learning outcome</div>
          <div class="course-ilo-banner-text">${renderCourseMarkdown(lesson.ilo)}</div>
        </div>

        <div class="course-step-footer">
          <div></div>
          <a href="${buildLessonHash(lesson.id, "read")}" class="course-btn-primary">
            <span>Continue to Text Lesson</span>
            ${ICON_ARROW_RIGHT}
          </a>
        </div>
      </div>
    `;
  }

  function renderReadStep(course, lesson, buildLessonHash) {
    const isDigitalLab = course.labEngine === "digital-logic";
    const labHtml =
      !isDigitalLab && window.SuntubeCourseLabs && window.SuntubeCourseLabs.hasLab(course.id, lesson.id)
        ? window.SuntubeCourseLabs.renderLabMarkup(course.id, lesson.id)
        : "";

    return `
      <article class="course-read-pane">
        <header class="course-lesson-header">
          <div class="course-lesson-kicker">
            <span>Lesson ${escHtml(lesson.id)} · Companion Text Lesson</span>
            ${lesson.isCapstone ? `<span class="course-capstone-badge">Capstone</span>` : ""}
          </div>
          <h1 class="course-lesson-h1">${escHtml(lesson.title)}</h1>
        </header>

        <div class="course-ilo-banner">
          <div class="course-ilo-banner-label">Learning outcome</div>
          <div class="course-ilo-banner-text">${renderCourseMarkdown(lesson.ilo)}</div>
        </div>

        <div class="course-prose">
          ${renderCourseMarkdown(lesson.readingMarkdown)}
        </div>

        ${labHtml}

        <div class="course-step-footer">
          <a href="${buildLessonHash(lesson.id, "watch")}" class="course-btn-secondary">
            ${ICON_ARROW_LEFT}
            <span>Back to Watch</span>
          </a>
          <a href="${buildLessonHash(lesson.id, isDigitalLab ? "lab" : "practice")}" class="course-btn-primary">
            <span>${isDigitalLab ? "Continue to Interactive Lab" : "Continue to Practice"}</span>
            ${ICON_ARROW_RIGHT}
          </a>
        </div>
      </article>
    `;
  }

  function renderLabStep(course, lesson, buildLessonHash) {
    const labHtml =
      window.SuntubeCourseLabs && window.SuntubeCourseLabs.hasLab(course.id, lesson.id)
        ? window.SuntubeCourseLabs.renderLabMarkup(course.id, lesson.id)
        : `<p>Interactive lab unavailable for this lesson.</p>`;

    return `
      <div class="course-lab-pane">
        <header class="course-lesson-header">
          <div class="course-lesson-kicker">
            <span>Lesson ${escHtml(lesson.id)} · Always-Present Hardware Lab</span>
            ${lesson.isCapstone ? `<span class="course-capstone-badge">Capstone</span>` : ""}
          </div>
          <h1 class="course-lesson-h1">${escHtml(lesson.title)}</h1>
        </header>

        ${labHtml}

        <div class="course-step-footer">
          <a href="${buildLessonHash(lesson.id, "read")}" class="course-btn-secondary">
            ${ICON_ARROW_LEFT}
            <span>Back to Read</span>
          </a>
          <a href="${buildLessonHash(lesson.id, "practice")}" class="course-btn-primary">
            <span>Continue to Practice</span>
            ${ICON_ARROW_RIGHT}
          </a>
        </div>
      </div>
    `;
  }

  function renderPracticeStep(course, lesson, progress, isLessonDone, prevLesson, nextLesson, buildLessonHash) {
    const savedQuiz = progress.quizAnswers[lesson.id] || {};
    const savedOpenAns = progress.openAnswers[lesson.id] || {};
    const savedConf = progress.quizConfidence[lesson.id] || {};
    const savedOpen = progress.openRevealed[lesson.id] || {};
    const savedRubric = progress.rubricChecks[lesson.id] || {};
    const savedPad = progress.scratchpads[lesson.id] || "";

    const hints = Array.isArray(lesson.exercise.hints) ? lesson.exercise.hints : [];
    const qScore = getLessonQuizScore(lesson, progress);
    const rubricDone = (lesson.exercise.rubricItems || []).filter((_, idx) => Boolean(savedRubric[idx])).length;
    const rubricTotal = (lesson.exercise.rubricItems || []).length;

    return `
      <div class="course-practice-pane">
        <header class="course-lesson-header">
          <div class="course-lesson-kicker">
            <span>Lesson ${escHtml(lesson.id)} · Practice &amp; Mastery Check</span>
            ${lesson.isCapstone ? `<span class="course-capstone-badge">Capstone</span>` : ""}
          </div>
          <h1 class="course-lesson-h1">${escHtml(lesson.title)}</h1>
        </header>

        <section class="course-practice-section">
          <div class="course-practice-section-head">
            <h2>Quick Check Quiz</h2>
            <p>Work through each problem before revealing the explanation. Rate your recall to feed Spaced Repetition.</p>
          </div>

          <div class="course-quiz-list">
            ${
              (lesson.quizzes || []).length === 0
                ? `<div class="course-quiz-card"><p class="course-scratchpad-empty">Quizzes coming soon for this lesson — use the Interactive Lab and Study Scratchpad below.</p></div>`
                : lesson.quizzes
                    .map((q) => {
                const chosen = savedQuiz[q.id] || null;
                const openVal = savedOpenAns[q.id] || "";
                const conf = savedConf[q.id] || null;
                const isOpenShown = q.type === "mcq" ? Boolean(chosen) : Boolean(savedOpen[q.id]);

                return `
                  <div class="course-quiz-card" data-qid="${escHtml(q.id)}">
                    <div class="course-quiz-badge-row">
                      <span class="course-quiz-id">${escHtml(q.id)}</span>
                      <span class="course-quiz-tag">${escHtml(q.tag)}</span>
                      ${
                        q.type === "mcq" && chosen
                          ? `<button type="button" class="course-quiz-reset-btn" data-reset-qid="${escHtml(q.id)}">Reset &amp; Retry</button>`
                          : ""
                      }
                    </div>
                    <div class="course-quiz-prompt course-prose">${renderCourseMarkdown(q.promptMarkdown)}</div>

                    ${
                      q.type === "mcq"
                        ? `<div class="course-mcq-options">
                            ${q.options
                              .map((opt) => {
                                let cls = "course-mcq-opt";
                                if (chosen) {
                                  if (opt.letter === q.correctLetter) cls += " is-correct";
                                  else if (opt.letter === chosen) cls += " is-wrong";
                                  if (opt.letter === chosen) cls += " is-selected";
                                }
                                return `
                                  <button type="button" class="${cls}" data-qid="${escHtml(q.id)}" data-letter="${escHtml(opt.letter)}">
                                    <span class="course-mcq-letter">${escHtml(opt.letter)}</span>
                                    <span class="course-mcq-text">${renderCourseMarkdown(opt.textMarkdown)}</span>
                                  </button>`;
                              })
                              .join("")}
                          </div>`
                        : `<div class="course-open-work">
                            <textarea class="course-open-textarea" data-open-qid="${escHtml(q.id)}" rows="2" placeholder="Jot down your calculation or answer before checking... (auto-saved)">${escHtml(openVal)}</textarea>
                            <button type="button" class="course-btn-secondary course-reveal-open-btn" data-qid="${escHtml(q.id)}">
                              <span>${isOpenShown ? "Hide Answer & Explanation" : "Reveal Answer & Explanation"}</span>
                            </button>
                          </div>`
                    }

                    <div class="course-quiz-explanation" id="course-expl-${escHtml(q.id)}"${isOpenShown ? "" : " hidden"}>
                      <div class="course-quiz-expl-label">Answer &amp; Explanation</div>
                      <div class="course-prose">${renderCourseMarkdown(q.answerMarkdown)}</div>

                      <div class="course-confidence-bar" data-conf-qid="${escHtml(q.id)}">
                        <span class="course-confidence-label">How did that feel?</span>
                        <div class="course-confidence-btns">
                          <button type="button" class="course-conf-btn is-missed${conf === "missed" ? " is-active" : ""}" data-conf="missed">Missed</button>
                          <button type="button" class="course-conf-btn is-shaky${conf === "shaky" ? " is-active" : ""}" data-conf="shaky">Shaky</button>
                          <button type="button" class="course-conf-btn is-solid${conf === "solid" ? " is-active" : ""}" data-conf="solid">Solid</button>
                        </div>
                        <span class="course-conf-status" id="course-conf-status-${escHtml(q.id)}">${
                          conf === "missed" || conf === "shaky" ? "Queued for Recall" : conf === "solid" ? "Marked Solid" : ""
                        }</span>
                      </div>
                    </div>
                  </div>`;
                    })
                    .join("")
            }
          </div>
        </section>

        <section class="course-practice-section">
          <div class="course-practice-section-head">
            <h2>${escHtml(lesson.exercise.heading)}</h2>
          </div>

          <div class="course-exercise-card">
            <div class="course-prose">${renderCourseMarkdown(lesson.exercise.promptMarkdown)}</div>

            <div class="course-scratchpad-box">
              <div class="course-scratchpad-bar">
                <span class="course-scratchpad-label">Your Study Scratchpad (supports LaTeX <code>$...$</code> and <code>$$...$$</code>)</span>
                <div class="course-scratchpad-tabs">
                  <button type="button" class="course-sp-tab${activeScratchpadMode === "write" ? " is-active" : ""}" data-sp-mode="write">Write</button>
                  <button type="button" class="course-sp-tab${activeScratchpadMode === "draw" ? " is-active" : ""}" data-sp-mode="draw">Draw</button>
                  <button type="button" class="course-sp-tab${activeScratchpadMode === "preview" ? " is-active" : ""}" data-sp-mode="preview">Preview LaTeX</button>
                </div>
              </div>
              <textarea
                id="course-scratchpad-input"
                class="course-scratchpad-textarea"
                rows="6"
                placeholder="Write your derivation, matrix shapes, or LaTeX notes here... Auto-saved locally."${activeScratchpadMode !== "write" ? " hidden" : ""}
              >${escHtml(savedPad)}</textarea>
              <div id="course-scratchpad-sketch" class="course-scratchpad-sketch"${activeScratchpadMode !== "draw" ? " hidden" : ""}></div>
              <div id="course-scratchpad-preview" class="course-scratchpad-preview course-prose"${activeScratchpadMode !== "preview" ? " hidden" : ""}></div>
            </div>

            <div class="course-rubric-box">
              <div class="course-rubric-title">Self-Check Rubric</div>
              <div class="course-rubric-list">
                ${lesson.exercise.rubricItems
                  .map((item, idx) => {
                    const checked = Boolean(savedRubric[idx]);
                    return `
                      <label class="course-rubric-item${checked ? " is-checked" : ""}">
                        <input type="checkbox" class="course-rubric-cb" data-rubric-idx="${idx}" ${checked ? "checked" : ""} />
                        <span class="course-rubric-text">${renderCourseMarkdown(item)}</span>
                      </label>`;
                  })
                  .join("")}
              </div>
            </div>

            <div class="course-solution-wrap">
              <div class="course-solution-actions">
                ${
                  hints.length > 0
                    ? `<button type="button" class="course-btn-secondary" id="course-next-hint" data-hint-idx="0">
                        <span>Reveal Hint (0/${hints.length})</span>
                      </button>`
                    : ""
                }
                <button type="button" class="course-btn-secondary" id="course-toggle-solution">
                  <span>Show Worked Model Solution</span>
                </button>
              </div>
              <div class="course-hints-box" id="course-hints-box" hidden></div>
              <div class="course-solution-body course-prose" id="course-solution-body" hidden>
                ${renderCourseMarkdown(lesson.exercise.solutionMarkdown)}
              </div>
            </div>
          </div>
        </section>

        ${
          isLessonDone && (course.flashcards || []).some((c) => c.lessonId === lesson.id)
            ? `<div class="course-unlock-note">
                <span>${(course.flashcards || []).filter((c) => c.lessonId === lesson.id).length} flashcards unlocked for tomorrow's Daily Recall.</span>
                <a href="/courses/${encodeURIComponent(course.id)}/flashcards" class="course-fc-anchor-link">Preview now</a>
              </div>`
            : ""
        }

        <div class="course-completion-footer">
          <div class="course-completion-left">
            <a href="${buildLessonHash(lesson.id, "read")}" class="course-btn-secondary">
              ${ICON_ARROW_LEFT}
              <span>Back to Read</span>
            </a>
          </div>
          <div class="course-completion-right">
            <span class="course-honest-status">${qScore.done}/${qScore.total} quiz · ${rubricDone}/${rubricTotal} rubric</span>
            <button type="button" class="course-btn-complete${isLessonDone ? " is-done" : ""}" id="course-mark-complete">
              ${ICON_CHECK}
              <span>${isLessonDone ? "Lesson Completed" : "Mark Lesson Complete"}</span>
            </button>
            ${
              nextLesson
                ? `<a href="${buildLessonHash(nextLesson.id, "watch")}" class="course-btn-primary" id="course-complete-next">
                    <span>${isLessonDone ? `Next Lesson: ${escHtml(nextLesson.id)}` : `Complete &amp; Next: ${escHtml(nextLesson.id)}`}</span>
                    ${ICON_ARROW_RIGHT}
                  </a>`
                : `<a href="/courses/${encodeURIComponent(course.id)}" class="course-btn-primary" id="course-complete-next">
                    <span>${isLessonDone ? "Finish &amp; View Syllabus" : "Complete &amp; View Syllabus"}</span>
                    ${ICON_ARROW_RIGHT}
                  </a>`
            }
          </div>
        </div>
      </div>
    `;
  }

  function wireStudioEvents(container, course, lesson, activeStep, progress) {
    const studioEl = document.getElementById("course-studio");
    const railToggleBtn = document.getElementById("course-toggle-rail");
    const railBackdrop = document.getElementById("course-rail-backdrop");
    const focusBtn = document.getElementById("course-focus-toggle");
    const drawerBtn = document.getElementById("course-toggle-drawer");
    const labToggleBtn = document.getElementById("course-toggle-lab");
    const shortcutsBtn = document.getElementById("course-shortcuts-btn");
    const shortcutPop = document.getElementById("course-shortcut-popover");

    const railCloseBtn = document.getElementById("course-close-rail");
    const drawerCloseBtn = document.getElementById("course-close-drawer");
    const labCloseBtn = document.getElementById("course-close-lab");
    const shortcutsCloseBtn = document.getElementById("course-close-shortcuts");

    function syncSmartRailForPanel(panelOpen) {
      if (!studioEl || window.innerWidth <= 960) return;
      if (panelOpen) {
        if (window.innerWidth < 1440 && !railCollapsedDesktop) {
          railCollapsedDesktop = true;
          railAutoCollapsed = true;
          studioEl.classList.add("rail-collapsed");
        }
      } else if (railAutoCollapsed) {
        railCollapsedDesktop = false;
        railAutoCollapsed = false;
        studioEl.classList.remove("rail-collapsed");
      }
    }

    if (railToggleBtn && studioEl) {
      railToggleBtn.addEventListener("click", () => {
        if (window.innerWidth <= 960) {
          studioEl.classList.toggle("rail-mobile-open");
        } else {
          railAutoCollapsed = false;
          railCollapsedDesktop = !railCollapsedDesktop;
          studioEl.classList.toggle("rail-collapsed", railCollapsedDesktop);
        }
      });
    }

    if (railCloseBtn && studioEl) {
      railCloseBtn.addEventListener("click", () => {
        studioEl.classList.remove("rail-mobile-open");
        if (window.innerWidth > 960) {
          railAutoCollapsed = false;
          railCollapsedDesktop = true;
          studioEl.classList.add("rail-collapsed");
        }
      });
    }

    if (railBackdrop && studioEl) {
      railBackdrop.addEventListener("click", () => {
        studioEl.classList.remove("rail-mobile-open");
      });
    }

    if (focusBtn) {
      focusBtn.addEventListener("click", () => {
        const nowFocus = document.body.classList.toggle("course-focus-mode");
        focusBtn.classList.toggle("is-active", nowFocus);
        const span = focusBtn.querySelector("span");
        if (span) span.textContent = nowFocus ? "Exit Focus" : "Focus";
      });
    }

    function setDrawerState(open) {
      if (!studioEl) return;
      if (open && studioEl.classList.contains("lab-split-open")) {
        labSplitOpen = false;
        studioEl.classList.remove("lab-split-open");
        if (labToggleBtn) labToggleBtn.classList.remove("is-active");
      }
      drawerOpen = Boolean(open);
      studioEl.classList.toggle("drawer-open", drawerOpen);
      if (drawerBtn) drawerBtn.classList.toggle("is-active", drawerOpen);
      syncSmartRailForPanel(drawerOpen || labSplitOpen);
      if (drawerOpen) {
        const inp = document.getElementById("course-drawer-input");
        if (inp && !inp.hidden) inp.focus();
      }
    }

    function setLabSplitState(open) {
      if (!studioEl) return;
      if (open && studioEl.classList.contains("drawer-open")) {
        drawerOpen = false;
        studioEl.classList.remove("drawer-open");
        if (drawerBtn) drawerBtn.classList.remove("is-active");
      }
      labSplitOpen = Boolean(open);
      studioEl.classList.toggle("lab-split-open", labSplitOpen);
      if (labToggleBtn) labToggleBtn.classList.toggle("is-active", labSplitOpen);
      syncSmartRailForPanel(drawerOpen || labSplitOpen);
    }

    if (drawerBtn && studioEl) {
      drawerBtn.addEventListener("click", () => setDrawerState(!drawerOpen));
    }
    if (drawerCloseBtn) {
      drawerCloseBtn.addEventListener("click", () => setDrawerState(false));
    }

    if (labToggleBtn && studioEl) {
      labToggleBtn.addEventListener("click", () => setLabSplitState(!labSplitOpen));
    }
    if (labCloseBtn) {
      labCloseBtn.addEventListener("click", () => setLabSplitState(false));
    }

    if (shortcutsBtn && shortcutPop) {
      shortcutsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        shortcutPop.hidden = !shortcutPop.hidden;
      });
    }
    if (shortcutsCloseBtn && shortcutPop) {
      shortcutsCloseBtn.addEventListener("click", () => {
        shortcutPop.hidden = true;
      });
    }

    // Drag-to-resize splitter for Notes drawer & Lab Split pane
    function bindPaneResizer(handleId, cssVar, onSaveWidth) {
      const handle = document.getElementById(handleId);
      if (!handle || !studioEl) return;
      handle.addEventListener("pointerdown", (e) => {
        if (window.innerWidth <= 1160) return;
        e.preventDefault();
        const startX = e.clientX;
        const pane = handle.parentElement;
        const startW = pane ? pane.getBoundingClientRect().width : 400;
        studioEl.classList.add("is-resizing");
        const onMove = (ev) => {
          const delta = startX - ev.clientX;
          const maxW = Math.round(window.innerWidth * 0.56);
          const nextW = Math.max(300, Math.min(maxW, Math.round(startW + delta)));
          studioEl.style.setProperty(cssVar, `${nextW}px`);
          onSaveWidth(nextW);
        };
        const onUp = () => {
          studioEl.classList.remove("is-resizing");
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onUp);
        };
        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onUp);
      });
    }
    bindPaneResizer("course-drawer-resizer", "--course-drawer-w", (w) => {
      customDrawerWidth = w;
    });
    bindPaneResizer("course-lab-resizer", "--course-lab-w", (w) => {
      customLabWidth = w;
    });

    // Persistent Scratchpad Drawer wiring (lives outside stage body so video never reloads)
    const drawerInput = document.getElementById("course-drawer-input");
    const drawerPreview = document.getElementById("course-drawer-preview");
    const drawerSketchEl = document.getElementById("course-drawer-sketch");
    const drawerSnippets = document.getElementById("course-drawer-snippets");
    const spInput = document.getElementById("course-scratchpad-input");
    const spPreview = document.getElementById("course-scratchpad-preview");
    const spSketchEl = document.getElementById("course-scratchpad-sketch");

    let drawerSketchHandle = null;
    let spSketchHandle = null;

    if (drawerInput) {
      drawerInput.addEventListener("input", () => {
        progress.scratchpads[lesson.id] = drawerInput.value;
        saveCourseStore();
        if (spInput && spInput.value !== drawerInput.value) {
          spInput.value = drawerInput.value;
        }
      });
    }

    container.querySelectorAll(".course-drawer-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const mode = tab.getAttribute("data-drawer-mode") || "write";
        activeDrawerMode = mode;
        container.querySelectorAll(".course-drawer-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
        if (drawerSnippets) drawerSnippets.hidden = mode !== "write";
        if (drawerInput) drawerInput.hidden = mode !== "write";
        if (drawerSketchEl) drawerSketchEl.hidden = mode !== "draw";
        if (drawerPreview) drawerPreview.hidden = mode !== "preview";

        if (mode === "preview" && drawerInput && drawerPreview) {
          const val = drawerInput.value.trim();
          drawerPreview.innerHTML = val
            ? renderCourseMarkdown(val)
            : `<p class="course-scratchpad-empty">Nothing written yet.</p>`;
        } else if (mode === "draw" && drawerSketchEl && window.SuntubeCourseSketch) {
          if (!drawerSketchHandle) {
            drawerSketchHandle = window.SuntubeCourseSketch.mount(drawerSketchEl, {
              initialStrokes: progress.drawings[lesson.id] || [],
              filename: `${course.id}-lesson-${lesson.id}-notes.png`,
              onChange: (nextStrokes) => {
                progress.drawings[lesson.id] = nextStrokes;
                saveCourseStore();
                if (spSketchHandle) spSketchHandle.setStrokes(nextStrokes);
              },
            });
          } else {
            drawerSketchHandle.setStrokes(progress.drawings[lesson.id] || []);
          }
        } else if (mode === "write" && drawerInput) {
          drawerInput.focus();
        }
      });
    });

    if (activeDrawerMode !== "write") {
      const activeTab = container.querySelector(`.course-drawer-tab[data-drawer-mode="${activeDrawerMode}"]`);
      if (activeTab) activeTab.click();
    }

    container.querySelectorAll(".course-snippet-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!drawerInput) return;
        const snip = btn.getAttribute("data-snip") || "";
        const start = drawerInput.selectionStart || 0;
        const end = drawerInput.selectionEnd || 0;
        const val = drawerInput.value;
        drawerInput.value = val.slice(0, start) + snip + val.slice(end);
        drawerInput.focus();
        drawerInput.selectionStart = drawerInput.selectionEnd = start + snip.length;
        progress.scratchpads[lesson.id] = drawerInput.value;
        saveCourseStore();
        if (spInput) spInput.value = drawerInput.value;
      });
    });

    if (activeStep === "watch") {
      const jumpBtn = document.getElementById("course-jump-core");
      const iframe = document.getElementById("course-video-iframe");
      if (jumpBtn && iframe) {
        jumpBtn.addEventListener("click", () => {
          const sec = parseInt(jumpBtn.getAttribute("data-start-sec") || "0", 10);
          iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(lesson.video.videoId)}?rel=0&modestbranding=1&playsinline=1&autoplay=1&start=${sec}`;
        });
      }
    }

    if (activeStep === "read") {
      container.querySelectorAll(".course-callout--trap").forEach((trapEl) => {
        const enc = trapEl.getAttribute("data-trap-enc") || "";
        let raw = trapEl.getAttribute("data-trap-raw") || "";
        if (enc) {
          try { raw = decodeURIComponent(enc); } catch { raw = enc; }
        }
        const btn = trapEl.querySelector(".course-trap-bookmark-btn");
        if (!btn) return;
        const already = progress.bookmarkedTraps.some((t) => t.lessonId === lesson.id && t.markdown === raw);
        if (already) {
          btn.textContent = "Saved in Notebook";
          btn.classList.add("is-saved");
        }
        btn.addEventListener("click", () => {
          const idx = progress.bookmarkedTraps.findIndex((t) => t.lessonId === lesson.id && t.markdown === raw);
          if (idx === -1) {
            progress.bookmarkedTraps.push({
              lessonId: lesson.id,
              lessonTitle: lesson.title,
              markdown: raw,
            });
            btn.textContent = "Saved in Notebook";
            btn.classList.add("is-saved");
          } else {
            progress.bookmarkedTraps.splice(idx, 1);
            btn.textContent = "Save to Notebook";
            btn.classList.remove("is-saved");
          }
          saveCourseStore();
        });
      });
    }

    if (activeStep === "practice") {
      const markPracticeActive = () => {
        if (!progress.stepsDone[lesson.id]) {
          progress.stepsDone[lesson.id] = { watch: false, read: false, practice: false };
        }
        progress.stepsDone[lesson.id].practice = true;
      };

      // MCQ clicks
      container.querySelectorAll(".course-mcq-opt").forEach((btn) => {
        btn.addEventListener("click", () => {
          const qid = btn.getAttribute("data-qid");
          const letter = btn.getAttribute("data-letter");
          const quizObj = lesson.quizzes.find((q) => q.id === qid);
          if (!quizObj) return;

          if (!progress.quizAnswers[lesson.id]) progress.quizAnswers[lesson.id] = {};
          progress.quizAnswers[lesson.id][qid] = letter;
          markPracticeActive();
          saveCourseStore();

          const card = btn.closest(".course-quiz-card");
          if (card) {
            card.querySelectorAll(".course-mcq-opt").forEach((optBtn) => {
              const l = optBtn.getAttribute("data-letter");
              optBtn.classList.remove("is-correct", "is-wrong", "is-selected");
              if (l === quizObj.correctLetter) optBtn.classList.add("is-correct");
              else if (l === letter) optBtn.classList.add("is-wrong");
              if (l === letter) optBtn.classList.add("is-selected");
            });
            const expl = document.getElementById(`course-expl-${qid}`);
            if (expl) expl.hidden = false;
          }
        });
      });

      // Reset & Retry MCQ
      container.querySelectorAll(".course-quiz-reset-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const qid = btn.getAttribute("data-reset-qid");
          if (progress.quizAnswers[lesson.id]) {
            delete progress.quizAnswers[lesson.id][qid];
            saveCourseStore();
          }
          renderLessonStudio(container, course, lesson.id, activeStep);
        });
      });

      // Open-ended textarea persistence
      container.querySelectorAll(".course-open-textarea[data-open-qid]").forEach((ta) => {
        ta.addEventListener("input", () => {
          const qid = ta.getAttribute("data-open-qid");
          if (!progress.openAnswers[lesson.id]) progress.openAnswers[lesson.id] = {};
          progress.openAnswers[lesson.id][qid] = ta.value;
          markPracticeActive();
          saveCourseStore();
        });
      });

      // Open-ended reveal
      container.querySelectorAll(".course-reveal-open-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const qid = btn.getAttribute("data-qid");
          const expl = document.getElementById(`course-expl-${qid}`);
          if (!expl) return;
          const willShow = expl.hidden;
          expl.hidden = !willShow;
          if (!progress.openRevealed[lesson.id]) progress.openRevealed[lesson.id] = {};
          progress.openRevealed[lesson.id][qid] = willShow;
          markPracticeActive();
          saveCourseStore();
          const span = btn.querySelector("span");
          if (span) span.textContent = willShow ? "Hide Answer & Explanation" : "Reveal Answer & Explanation";
        });
      });

      // Confidence rating -> enroll in SRS
      container.querySelectorAll(".course-confidence-bar").forEach((bar) => {
        const qid = bar.getAttribute("data-conf-qid");
        const statusEl = document.getElementById(`course-conf-status-${qid}`);
        bar.querySelectorAll(".course-conf-btn").forEach((cbtn) => {
          cbtn.addEventListener("click", () => {
            const conf = cbtn.getAttribute("data-conf");
            if (!progress.quizConfidence[lesson.id]) progress.quizConfidence[lesson.id] = {};
            progress.quizConfidence[lesson.id][qid] = conf;
            saveCourseStore();

            bar.querySelectorAll(".course-conf-btn").forEach((b) => b.classList.toggle("is-active", b === cbtn));
            const quizObj = lesson.quizzes.find((q) => q.id === qid);
            if (quizObj && window.SuntubeCourseSRS && (conf === "missed" || conf === "shaky")) {
              window.SuntubeCourseSRS.enrollQuizCard(course.id, lesson.id, quizObj, true);
              if (statusEl) statusEl.textContent = "Queued for Recall";
            } else if (statusEl) {
              statusEl.textContent = "Marked Solid";
            }
          });
        });
      });

      // Scratchpad autosave & sync with drawer
      if (spInput) {
        spInput.addEventListener("input", () => {
          progress.scratchpads[lesson.id] = spInput.value;
          markPracticeActive();
          saveCourseStore();
          if (drawerInput && drawerInput.value !== spInput.value) {
            drawerInput.value = spInput.value;
          }
        });
      }

      container.querySelectorAll(".course-sp-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
          const mode = tab.getAttribute("data-sp-mode") || "write";
          activeScratchpadMode = mode;
          container.querySelectorAll(".course-sp-tab").forEach((t) => t.classList.toggle("is-active", t === tab));
          if (spInput) spInput.hidden = mode !== "write";
          if (spSketchEl) spSketchEl.hidden = mode !== "draw";
          if (spPreview) spPreview.hidden = mode !== "preview";

          if (mode === "preview" && spInput && spPreview) {
            const val = spInput.value.trim();
            spPreview.innerHTML = val
              ? renderCourseMarkdown(val)
              : `<p class="course-scratchpad-empty">Nothing written yet. Switch to Write to add notes or LaTeX.</p>`;
          } else if (mode === "draw" && spSketchEl && window.SuntubeCourseSketch) {
            if (!spSketchHandle) {
              spSketchHandle = window.SuntubeCourseSketch.mount(spSketchEl, {
                initialStrokes: progress.drawings[lesson.id] || [],
                filename: `${course.id}-lesson-${lesson.id}-notes.png`,
                onChange: (nextStrokes) => {
                  progress.drawings[lesson.id] = nextStrokes;
                  markPracticeActive();
                  saveCourseStore();
                  if (drawerSketchHandle) drawerSketchHandle.setStrokes(nextStrokes);
                },
              });
            } else {
              spSketchHandle.setStrokes(progress.drawings[lesson.id] || []);
            }
          } else if (mode === "write" && spInput) {
            spInput.focus();
          }
        });
      });

      if (activeScratchpadMode !== "write") {
        const activeSpTab = container.querySelector(`.course-sp-tab[data-sp-mode="${activeScratchpadMode}"]`);
        if (activeSpTab) activeSpTab.click();
      }

      // Self-check rubric checkboxes
      container.querySelectorAll(".course-rubric-cb").forEach((cb) => {
        cb.addEventListener("change", () => {
          const idx = cb.getAttribute("data-rubric-idx");
          if (!progress.rubricChecks[lesson.id]) progress.rubricChecks[lesson.id] = {};
          progress.rubricChecks[lesson.id][idx] = cb.checked;
          markPracticeActive();
          saveCourseStore();
          const label = cb.closest(".course-rubric-item");
          if (label) label.classList.toggle("is-checked", cb.checked);
        });
      });

      // Progressive Hints
      const hintBtn = document.getElementById("course-next-hint");
      const hintsBox = document.getElementById("course-hints-box");
      const hints = Array.isArray(lesson.exercise.hints) ? lesson.exercise.hints : [];
      if (hintBtn && hintsBox && hints.length > 0) {
        hintBtn.addEventListener("click", () => {
          let shown = parseInt(hintBtn.getAttribute("data-hint-idx") || "0", 10);
          if (shown < hints.length) {
            shown++;
            hintBtn.setAttribute("data-hint-idx", String(shown));
            hintsBox.hidden = false;
            hintsBox.innerHTML = hints
              .slice(0, shown)
              .map((h, i) => `<div class="course-hint-item"><strong>Hint ${i + 1}:</strong> ${renderCourseMarkdown(h)}</div>`)
              .join("");
            const span = hintBtn.querySelector("span");
            if (span) {
              span.textContent = shown >= hints.length ? `All Hints Shown (${shown}/${hints.length})` : `Reveal Hint (${shown}/${hints.length})`;
            }
          }
        });
      }

      // Worked Model Solution toggle
      const solBtn = document.getElementById("course-toggle-solution");
      const solBody = document.getElementById("course-solution-body");
      if (solBtn && solBody) {
        solBtn.addEventListener("click", () => {
          const willShow = solBody.hidden;
          solBody.hidden = !willShow;
          const span = solBtn.querySelector("span");
          if (span) span.textContent = willShow ? "Hide Worked Model Solution" : "Show Worked Model Solution";
        });
      }

      // Mark Lesson Complete
      const completeBtn = document.getElementById("course-mark-complete");
      if (completeBtn) {
        completeBtn.addEventListener("click", () => {
          const idx = progress.completedLessons.indexOf(lesson.id);
          if (idx === -1) {
            progress.completedLessons.push(lesson.id);
            if (window.SuntubeCourseSRS) {
              window.SuntubeCourseSRS.unlockLessonCards(course, lesson.id, 24);
            }
          } else {
            progress.completedLessons.splice(idx, 1);
          }
          saveCourseStore();
          renderLessonStudio(container, course, lesson.id, activeStep);
        });
      }

      // Complete & Next (ensures learners who just click Next still unlock flashcards)
      const completeNextBtn = document.getElementById("course-complete-next");
      if (completeNextBtn) {
        completeNextBtn.addEventListener("click", () => {
          if (!progress.completedLessons.includes(lesson.id)) {
            progress.completedLessons.push(lesson.id);
            saveCourseStore();
            if (window.SuntubeCourseSRS) {
              window.SuntubeCourseSRS.unlockLessonCards(course, lesson.id, 24);
            }
          }
        });
      }
    }
  }

  function renderRoute(container, hash) {
    if (!container) return;
    registerGlobalShortcuts();

    const courses = getCourses();
    if (courses.length === 0) {
      container.innerHTML = `<div class="course-overview"><p>No courses loaded.</p></div>`;
      return;
    }
    const { courseId, overviewTab, lessonId, testOutMod, step } = parseRoute(hash);
    if (!courseId) {
      renderCoursesIndex(container, courses);
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    const course = courses.find((c) => c.id === courseId);
    if (!course) {
      activeStudioCtx = null;
      activeFlashcardHost = null;
      document.body.classList.remove("course-focus-mode", "course-studio-mode");
      container.innerHTML = `
        <div class="course-overview" style="max-width: 640px; margin: 48px auto; text-align: center;">
          <h1 style="font-size: 1.5rem; margin-bottom: 10px;">Course not found</h1>
          <p style="color: var(--text-secondary); margin-bottom: 20px;">No course matches <code>${escHtml(courseId)}</code>.</p>
          <a href="/courses" class="course-btn-primary">Back to Courses</a>
        </div>
      `;
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }

    if (!lessonId) {
      renderCourseOverview(container, course, overviewTab, testOutMod);
    } else {
      renderLessonStudio(container, course, lessonId, step);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  if (typeof window !== "undefined") {
    window.SuntubeCourses = {
      renderRoute,
      renderCourseMarkdown,
    };
  }
})();
