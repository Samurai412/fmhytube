import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const COURSES_DIR = path.join(ROOT, "data", "courses");
const FLASHCARDS_DIR = path.join(COURSES_DIR, "flashcards");
const QUIZZES_DIR = path.join(COURSES_DIR, "quizzes");
const OUT_JS = path.join(ROOT, "data", "courses.js");

const COURSE_METADATA = {
  "math-for-neural-networks": {
    title: "Math for Neural Networks & Machine Learning",
    shortTitle: "Math for Neural Nets",
    subtitle:
      "Watch curated human-narrated videos, read concise notation-bridging companion lessons, and cement intuition with anti-guess quizzes and worked exercises.",
    format: "Watch → Read → Practice",
    resources: [
      {
        title: "Introduction to Linear Algebra (MIT 18.06)",
        author: "Gilbert Strang",
        type: "Textbook & Lectures",
        url: "https://ocw.mit.edu/courses/18-06-linear-algebra-spring-2010/",
        note: "The canonical geometric & matrix-decomposition treatment behind Modules 1–2.",
      },
      {
        title: "Introduction to Applied Linear Algebra (VMLS)",
        author: "Stephen Boyd & Lieven Vandenberghe (Stanford)",
        type: "Open Textbook",
        url: "https://web.stanford.edu/~boyd/vmls/",
        note: "Stanford EE103/ENGR108 text; bridges vectors, norms, least squares, and ML.",
      },
      {
        title: "Stanford CS229 Lecture Notes",
        author: "Andrew Ng & Tengyu Ma",
        type: "Course Notes",
        url: "https://cs229.stanford.edu/main_notes.pdf",
        note: "Rigorous derivations of gradient descent, MLE, logistic regression, and generalized linear models.",
      },
      {
        title: "CS231n: Backpropagation & Matrix Calculus",
        author: "Stanford Vision Lab",
        type: "Course Notes",
        url: "https://cs231n.github.io/optimization-2/",
        note: "Intuitive computation-graph backpropagation used in Modules 3–4.",
      },
      {
        title: "micrograd",
        author: "Andrej Karpathy",
        type: "Reference Code (~150 LOC)",
        url: "https://github.com/karpathy/micrograd",
        note: "Minimal scalar autograd engine implementing Module 4's chain-rule graph.",
      },
      {
        title: "Attention Is All You Need",
        author: "Vaswani et al. (2017)",
        type: "Primary Paper",
        url: "https://arxiv.org/abs/1706.03762",
        note: "Section 3.2 defines the scaled dot-product attention derived in Lesson 6.3.",
      },
    ],
    capstone: {
      title: "End-to-End Scaled Dot-Product Attention & Autograd Check",
      summary:
        "Synthesize linear algebra, matrix calculus, softmax stability, and probability into a complete hand-verified forward and backward pass.",
      checklist: [
        "Verify tensor shapes across Q, K, V projections and multi-head splits (Module 1–2)",
        "Derive and check gradients through a 2-layer MLP computation graph (Module 3–4)",
        "Connect cross-entropy loss directly to Maximum Likelihood Estimation (Module 5–6)",
        "Trace QK^T / sqrt(d_k), causal masking, and numerically stable softmax end to end (Lesson 6.3)",
      ],
    },
  },
  "build-a-computer-from-scratch": {
    title: "Build a Computer from Scratch",
    shortTitle: "Computer from Scratch",
    subtitle:
      "From NMOS transistors and Boolean gates to an 8-bit Von Neumann CPU, assembly programs, and modern pipelines—with an always-present interactive logic lab.",
    format: "Watch → Read → Lab → Practice",
    labEngine: "digital-logic",
    coreJumpLabel: "Jump to Core Section",
    resources: [
      {
        title: "The Elements of Computing Systems (Nand2Tetris)",
        author: "Noam Nisan & Shimon Schocken",
        type: "Textbook & Projects",
        url: "https://www.nand2tetris.org/",
        note: "The canonical bottom-up journey from NAND gates to ALU, memory, CPU, and assembler.",
      },
      {
        title: "8-bit Breadboard Computer Schematics",
        author: "Ben Eater",
        type: "Hardware Reference",
        url: "https://eater.net/8bit",
        note: "Full schematics, control-word EEPROM tables, and bus architecture behind Modules 4–5.",
      },
      {
        title: "Digital Design and Computer Architecture",
        author: "David Money Harris & Sarah L. Harris",
        type: "Textbook",
        url: "https://www.elsevier.com/books/digital-design-and-computer-architecture/harris/978-0-12-394424-5",
        note: "Clear treatment of combinational logic, sequential timing, microarchitecture, and pipelining.",
      },
      {
        title: "Code: The Hidden Language of Computer Hardware and Software",
        author: "Charles Petzold",
        type: "Book (2nd ed.)",
        url: "https://www.charlespetzold.com/code/",
        note: "Intuitive build-up from relays and binary encoding to adders, flip-flops, and CPUs.",
      },
      {
        title: "Computer Systems: A Programmer's Perspective (CS:APP)",
        author: "Randal E. Bryant & David R. O'Hallaron",
        type: "Textbook",
        url: "https://csapp.cs.cmu.edu/",
        note: "Deep dive into IEEE 754 floats, assembly, stack frames, and cache locality (Modules 3 & 6).",
      },
    ],
    capstone: {
      title: "8-Bit Von Neumann CPU & Pipeline Analysis",
      summary:
        "Synthesize combinational gates, clocked registers, microcoded control, assembly loops, and pipeline hazard forwarding into a working computer.",
      checklist: [
        "Construct NOT, NAND, XOR, 4-bit Adder/Subtractor, and 8-bit ALU with Z/C/N flags (Modules 1–3)",
        "Build edge-triggered D flip-flops, 8-bit registers, 4-bit PC, and 16-byte static RAM (Module 4)",
        "Wire the shared tri-state bus, encode machine code, and program T0–T4 microcode ROM (Module 5)",
        "Write assembly loops with subroutines/MMIO and resolve RAW hazards via forwarding & cache locality (Module 6)",
      ],
    },
  },
};

function parseTimestampSec(ts) {
  if (!ts) return 0;
  const parts = ts.trim().split(":").map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

function formatApproxDuration(totalSeconds) {
  const totalMin = Math.round(totalSeconds / 60);
  const hours = Math.floor(totalMin / 60);
  const mins = Math.round((totalMin % 60) / 5) * 5;
  if (mins === 60) {
    return `~${hours + 1}h 0m`;
  }
  if (hours === 0) return `~${Math.max(5, mins)}m`;
  return mins > 0 ? `~${hours}h ${mins}m` : `~${hours}h`;
}

function formatStudyDuration(totalSeconds) {
  // Self-didact study time (video + companion reading + quizzes + derivations) ~ 3x video runtime
  const studyHours = Math.max(1, Math.round((totalSeconds * 3) / 3600));
  return `~${studyHours}h study`;
}

function extractYouTubeId(rawUrl) {
  let decoded = rawUrl.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw if malformed
  }
  const qMatch = decoded.match(/[?&]q=(https?:\/\/[^&\s]+)/i);
  if (qMatch) {
    try {
      decoded = decodeURIComponent(qMatch[1]);
    } catch {
      decoded = qMatch[1];
    }
  }
  const vMatch =
    decoded.match(/[?&]v=([a-zA-Z0-9_-]{11})/) ||
    decoded.match(/youtu\.be\/([a-zA-Z0-9_-]{11})/) ||
    decoded.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/);
  if (!vMatch) {
    throw new Error(`Could not extract 11-char YouTube ID from URL: ${rawUrl}`);
  }
  return vMatch[1];
}

function parseWatchLine(line) {
  const m = line.match(/^\*\*Watch:\*\*\s*\[([^\]]+)\]\(([^)]+)\)\s*—\s*\*(.+)\*\s*$/);
  if (!m) {
    throw new Error(`Failed to parse Watch line: ${line}`);
  }
  const title = m[1].trim();
  const rawUrl = m[2].trim();
  const meta = m[3].trim();
  const videoId = extractYouTubeId(rawUrl);

  const parenMatch = meta.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (!parenMatch) {
    throw new Error(`Failed to parse creator/duration in Watch line: ${meta}`);
  }
  const creator = parenMatch[1].trim();
  const durInfo = parenMatch[2].trim();

  const durParts = durInfo.split(";");
  const duration = durParts[0].trim();
  const durationSec = parseTimestampSec(duration);
  let coreRange = null;
  let coreStartSec = 0;

  if (durParts.length > 1) {
    const rest = durParts.slice(1).join(";");
    const rangeMatch = rest.match(/`([^`]+)`/) || rest.match(/(\d+:\d+(?:[–-]\d+:\d+)?)/);
    if (rangeMatch) {
      coreRange = rangeMatch[1].trim();
      const startPart = coreRange.split(/[–-]/)[0];
      coreStartSec = parseTimestampSec(startPart);
    }
  }

  return {
    title,
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    creator,
    duration,
    durationSec,
    coreRange,
    coreStartSec,
  };
}

function parseQuizzes(quizBlock) {
  const cleaned = quizBlock.replace(/<!--[\s\S]*?-->/g, "").trim();
  if (!cleaned) {
    return [];
  }
  const qRegex = /(?:^|\n)\*\*Q(\d+)\s*\(([^)]+)\):\*\*\s*/g;
  const matches = [...quizBlock.matchAll(qRegex)];
  if (matches.length === 0) {
    throw new Error("No quiz questions found in Quick Check Quiz block");
  }

  const quizzes = [];
  for (let i = 0; i < matches.length; i++) {
    const start = matches[i].index + matches[i][0].length;
    const end = i + 1 < matches.length ? matches[i + 1].index : quizBlock.length;
    const body = quizBlock.slice(start, end).trim();

    const detailsMatch = body.match(/<details>\s*<summary>\s*Answer\s*&\s*Explanation\s*<\/summary>([\s\S]*?)<\/details>/i);
    if (!detailsMatch) {
      throw new Error(`Missing <details> Answer & Explanation for Q${matches[i][1]}`);
    }
    const answerMarkdown = detailsMatch[1].trim();
    const beforeDetails = body.slice(0, detailsMatch.index).trim();

    const lines = beforeDetails.split(/\r?\n/);
    const optionLines = [];
    const promptLines = [];

    for (const ln of lines) {
      const optMatch = ln.match(/^\*\s+([A-D])\)\s+(.+)$/);
      if (optMatch) {
        optionLines.push({ letter: optMatch[1], textMarkdown: optMatch[2].trim() });
      } else {
        promptLines.push(ln);
      }
    }

    const promptMarkdown = promptLines.join("\n").trim();
    const isMcq = optionLines.length >= 2;
    let correctLetter = null;

    if (isMcq) {
      const corrMatch = answerMarkdown.match(/^\*\*Correct:\s*([A-D])\b/i);
      if (!corrMatch) {
        throw new Error(`MCQ Q${matches[i][1]} missing **Correct: X** in answer: ${answerMarkdown.slice(0, 80)}`);
      }
      correctLetter = corrMatch[1].toUpperCase();
    }

    quizzes.push({
      id: `Q${matches[i][1]}`,
      tag: matches[i][2].trim(),
      promptMarkdown,
      type: isMcq ? "mcq" : "open",
      options: isMcq ? optionLines : [],
      correctLetter,
      answerMarkdown,
    });
  }
  return quizzes;
}

function deriveHintsFromRubric(rubricItems) {
  return rubricItems.map((item, idx) => {
    const clean = item.replace(/\.$/, "");
    if (idx === 0) return `Start by checking: ${clean}.`;
    if (idx === rubricItems.length - 1) return `Final sanity check: ${clean}.`;
    return `Next step: ${clean}.`;
  });
}

function parseExercise(exBlock, headingSuffix) {
  const detailsMatch = exBlock.match(/<details>\s*<summary>\s*Worked Model Solution\s*<\/summary>([\s\S]*?)<\/details>/i);
  if (!detailsMatch) {
    throw new Error("Missing <details> Worked Model Solution in exercise block");
  }
  const solutionMarkdown = detailsMatch[1].trim();
  let beforeSolution = exBlock.slice(0, detailsMatch.index).trim();

  // Optional **Hints:** section before Worked Model Solution
  let hints = [];
  const hintsSplit = beforeSolution.split(/\*\*Hints:\*\*/i);
  if (hintsSplit.length >= 2) {
    beforeSolution = hintsSplit[0].trim();
    const hintsRaw = hintsSplit.slice(1).join("\n").trim();
    hints = hintsRaw
      .split(/\r?\n/)
      .map((ln) => ln.trim())
      .filter((ln) => /^(?:[*-]|\d+\.)\s+/.test(ln))
      .map((ln) => ln.replace(/^(?:[*-]|\d+\.)\s+/, "").trim())
      .filter(Boolean);
  }

  const rubricSplit = beforeSolution.split(/\*\*Self-Check Rubric:\*\*/i);
  if (rubricSplit.length < 2) {
    throw new Error("Missing **Self-Check Rubric:** in exercise block");
  }

  const promptMarkdown = rubricSplit[0].trim();
  const rubricRaw = rubricSplit[1].trim();

  const rubricItems = rubricRaw
    .split(/\r?\n/)
    .map((ln) => ln.trim())
    .filter((ln) => /^\*\s*(?:\\?\[[\sx]?\\?\])/.test(ln))
    .map((ln) => ln.replace(/^\*\s*\\?\[[\sx]?\\?\]\s*/, "").trim())
    .filter(Boolean);

  if (hints.length === 0 && rubricItems.length > 0) {
    hints = deriveHintsFromRubric(rubricItems);
  }

  return {
    heading: `Study Scratchpad Exercise${headingSuffix ? ` ${headingSuffix.trim()}` : ""}`,
    promptMarkdown,
    rubricItems,
    hints,
    solutionMarkdown,
  };
}

function parseFlashcardsMarkdown(mdText, courseId) {
  const cards = [];
  const blocks = mdText.replace(/\r\n/g, "\n").split(/^###\s+/m).slice(1);
  blocks.forEach((blk, idx) => {
    const lines = blk.split("\n");
    const header = (lines[0] || "").trim();
    const lessonMatch = header.match(/Lesson\s+(\d+\.\d+)/i);
    const tagMatch = header.match(/\[([^\]]+)\]/);
    const body = lines.slice(1).join("\n").trim();
    const qaMatch = body.match(/^(?:\*\*Q:\*\*|Q:)\s*([\s\S]*?)\n(?:\*\*A:\*\*|A:)\s*([\s\S]*)$/i);
    if (!qaMatch) return;
    const lessonId = lessonMatch ? lessonMatch[1] : null;
    const moduleNumber = lessonId ? parseInt(lessonId.split(".")[0], 10) : null;
    cards.push({
      id: `${courseId}-fc-${idx + 1}`,
      lessonId,
      moduleNumber,
      tag: tagMatch ? tagMatch[1].trim() : "Concept",
      front: qaMatch[1].trim(),
      back: qaMatch[2].trim(),
    });
  });
  return cards;
}

function formatCardTag(c) {
  if (c.tag) return String(c.tag).trim();
  if (c.archetype) {
    return String(c.archetype)
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  }
  if (Array.isArray(c.tags) && c.tags.length > 0) return String(c.tags[0]);
  return "Concept";
}

function formatQuizTag(rawType) {
  const t = String(rawType || "").trim().toLowerCase();
  if (t === "exact_computation") return "Exact Computation";
  if (t === "bug_triage") return "Bug Triage";
  if (t === "mcq") return "Concept Check";
  if (!t) return "Concept Check";
  return t
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function loadCourseQuizzesByLesson(courseId) {
  const jsonPath = path.join(QUIZZES_DIR, `${courseId}.json`);
  if (!fs.existsSync(jsonPath)) return {};
  const raw = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.questions) ? raw.questions : null;
  if (!list) {
    throw new Error(`Quizzes JSON must be an array or { questions: [...] }: ${jsonPath}`);
  }

  const byLesson = {};
  for (const q of list) {
    const lessonId = String(q.lessonId || "").trim();
    if (!lessonId) continue;
    if (!byLesson[lessonId]) byLesson[lessonId] = [];
    const idx = byLesson[lessonId].length;
    const isMcq = q.type === "mcq" && Array.isArray(q.options) && q.options.length >= 2;
    const promptMarkdown = String(q.prompt || "").trim();
    const expl = String(q.explanation || "").trim();
    const trap = q.distractorTrap ? `\n\n*Common trap:* ${String(q.distractorTrap).trim()}` : "";

    let options = [];
    let correctLetter = null;
    let answerMarkdown = "";

    if (isMcq) {
      options = q.options.map((opt, i) => ({
        letter: String.fromCharCode(65 + i),
        textMarkdown: String(opt).trim(),
      }));
      if (typeof q.correctIndex !== "number" || q.correctIndex < 0 || q.correctIndex >= options.length) {
        throw new Error(`Invalid correctIndex for ${courseId} lesson ${lessonId} question ${q.id || idx + 1}`);
      }
      correctLetter = String.fromCharCode(65 + q.correctIndex);
      answerMarkdown = `**Correct: ${correctLetter}.** ${expl}${trap}`;
    } else {
      const ans = String(q.answer || "").trim();
      answerMarkdown = `**Answer:** ${ans}${expl ? `\n\n${expl}` : ""}${trap}`;
    }

    byLesson[lessonId].push({
      id: `Q${idx + 1}`,
      tag: formatQuizTag(q.type),
      promptMarkdown,
      type: isMcq ? "mcq" : "open",
      options,
      correctLetter,
      answerMarkdown,
    });
  }
  return byLesson;
}

function loadCourseFlashcards(courseId) {
  const jsonPath = path.join(FLASHCARDS_DIR, `${courseId}.json`);
  if (fs.existsSync(jsonPath)) {
    const raw = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    const list = Array.isArray(raw) ? raw : raw && Array.isArray(raw.cards) ? raw.cards : null;
    if (!list) {
      throw new Error(`Flashcards JSON must be an array or { cards: [...] }: ${jsonPath}`);
    }
    return list
      .map((c, idx) => {
        const lessonId = c.lessonId ? String(c.lessonId) : null;
        const moduleNumber =
          typeof c.moduleNumber === "number"
            ? c.moduleNumber
            : lessonId
            ? parseInt(lessonId.split(".")[0], 10)
            : null;
        return {
          id: c.id || `${courseId}-fc-${idx + 1}`,
          lessonId,
          lessonTitle: c.lessonTitle || null,
          moduleNumber,
          archetype: c.archetype || null,
          tag: formatCardTag(c),
          tags: Array.isArray(c.tags) ? c.tags : [],
          hint: c.hint ? String(c.hint).trim() : null,
          reviewAnchor: c.reviewAnchor ? String(c.reviewAnchor).trim() : null,
          front: String(c.front || "").trim(),
          back: String(c.back || "").trim(),
        };
      })
      .filter((c) => c.front && c.back);
  }

  const mdPath = path.join(FLASHCARDS_DIR, `${courseId}.md`);
  if (fs.existsSync(mdPath)) {
    return parseFlashcardsMarkdown(fs.readFileSync(mdPath, "utf8"), courseId);
  }

  return [];
}

function parseCourse(markdown, courseId) {
  const text = markdown.replace(/\r\n/g, "\n");
  const meta = COURSE_METADATA[courseId] || {};

  const h1Match = text.match(/^#\s+(.+)$/m);
  const rawH1 = h1Match ? h1Match[1].trim() : courseId;
  const fallbackTitle = rawH1.replace(/\s*—\s*Companion Course Pack$/i, "").trim();

  const targetMatch = text.match(/\*\*Target Learner:\*\*\s*(.+)/);
  const targetLearner = targetMatch ? targetMatch[1].trim() : "";

  const formatMatch = text.match(/\*\*Format:\*\*\s*(.+)/);
  const format = meta.format || (formatMatch ? formatMatch[1].trim() : "Watch → Read → Practice");

  // Course-level ILOs
  const iloSectionMatch = text.match(/## Course-Level Intended Learning Outcomes \(ILOs\)\n([\s\S]*?)\n# Module 1:/);
  if (!iloSectionMatch) {
    throw new Error(`Could not locate Course-Level ILOs section in ${courseId}`);
  }
  const ilos = [];
  for (const ln of iloSectionMatch[1].split("\n")) {
    const m = ln.match(/^\d+\.\s+(.+)$/);
    if (m) ilos.push(m[1].trim());
  }

  // Split modules
  const modRegex = /^# Module (\d+):\s*(.+)$/gm;
  const modMatches = [...text.matchAll(modRegex)];
  if (modMatches.length === 0) {
    throw new Error(`No modules found in ${courseId}`);
  }

  const externalQuizzes = loadCourseQuizzesByLesson(courseId);
  const modules = [];
  const creatorSet = new Set();
  let totalSeconds = 0;

  for (let mIdx = 0; mIdx < modMatches.length; mIdx++) {
    const modNum = parseInt(modMatches[mIdx][1], 10);
    const modTitle = modMatches[mIdx][2].trim();
    const modStart = modMatches[mIdx].index + modMatches[mIdx][0].length;
    const modEnd = mIdx + 1 < modMatches.length ? modMatches[mIdx + 1].index : text.length;
    const modBody = text.slice(modStart, modEnd);

    const lessonRegex = /^## Lesson (\d+\.\d+)(\s*\(Capstone\))?:\s*(.+)$/gm;
    const lessonMatches = [...modBody.matchAll(lessonRegex)];
    const lessons = [];

    for (let lIdx = 0; lIdx < lessonMatches.length; lIdx++) {
      const lessonId = lessonMatches[lIdx][1].trim();
      const isCapstone = Boolean(lessonMatches[lIdx][2]);
      const lessonTitle = lessonMatches[lIdx][3].trim();
      const lStart = lessonMatches[lIdx].index + lessonMatches[lIdx][0].length;
      const lEnd = lIdx + 1 < lessonMatches.length ? lessonMatches[lIdx + 1].index : modBody.length;
      const lessonBody = modBody.slice(lStart, lEnd).trim();

      const watchLineMatch = lessonBody.match(/^\*\*Watch:\*\*.+$/m);
      if (!watchLineMatch) throw new Error(`Missing **Watch:** in Lesson ${lessonId}`);
      const video = parseWatchLine(watchLineMatch[0]);
      creatorSet.add(video.creator);
      totalSeconds += video.durationSec || 0;

      const iloLineMatch = lessonBody.match(/^\*\*ILO:\*\*\s*(.+)$/m);
      if (!iloLineMatch) throw new Error(`Missing **ILO:** in Lesson ${lessonId}`);
      const ilo = iloLineMatch[1].trim();

      const readHeader = lessonBody.match(/^### Companion Text Lesson$/m);
      const quizHeader = lessonBody.match(/^### Quick Check Quiz$/m);
      const exHeader = lessonBody.match(/^### Study Scratchpad Exercise(.*)$/m);

      if (!readHeader || !quizHeader || !exHeader) {
        throw new Error(`Missing section headers in Lesson ${lessonId}`);
      }

      const readingMarkdown = lessonBody
        .slice(readHeader.index + readHeader[0].length, quizHeader.index)
        .trim();

      const quizMarkdown = lessonBody
        .slice(quizHeader.index + quizHeader[0].length, exHeader.index)
        .trim();

      const exerciseMarkdown = lessonBody
        .slice(exHeader.index + exHeader[0].length)
        .trim();

      const parsedQuizzes = parseQuizzes(quizMarkdown);
      const quizzes = parsedQuizzes.length > 0 ? parsedQuizzes : externalQuizzes[lessonId] || [];
      const exercise = parseExercise(exerciseMarkdown, exHeader[1] || "");

      lessons.push({
        id: lessonId,
        moduleNumber: modNum,
        title: lessonTitle,
        isCapstone,
        video,
        ilo,
        readingMarkdown,
        quizzes,
        exercise,
      });
    }

    modules.push({
      number: modNum,
      title: modTitle,
      lessons,
    });
  }

  const flashcards = loadCourseFlashcards(courseId);

  return {
    id: courseId,
    title: meta.title || fallbackTitle,
    shortTitle: meta.shortTitle || fallbackTitle,
    subtitle: meta.subtitle || targetLearner,
    format,
    labEngine: meta.labEngine || "math-micro",
    coreJumpLabel: meta.coreJumpLabel || "Jump to Core Math",
    targetLearner,
    stats: {
      modules: modules.length,
      lessons: modules.reduce((acc, m) => acc + m.lessons.length, 0),
      creators: creatorSet.size,
      totalDuration: formatApproxDuration(totalSeconds),
      studyDuration: formatStudyDuration(totalSeconds),
      flashcards: flashcards.length,
    },
    ilos,
    resources: meta.resources || [],
    capstone: meta.capstone || null,
    flashcards,
    modules,
  };
}

function validateCourse(course) {
  if (!Array.isArray(course.ilos) || course.ilos.length === 0) {
    throw new Error(`Expected >=1 course ILO in ${course.id}`);
  }
  if (!Array.isArray(course.modules) || course.modules.length === 0) {
    throw new Error(`Expected >=1 module in ${course.id}`);
  }
  let lessonCount = 0;
  let quizCount = 0;

  for (const mod of course.modules) {
    if (!Array.isArray(mod.lessons) || mod.lessons.length === 0) {
      throw new Error(`Module ${mod.number} in ${course.id} has no lessons`);
    }
    for (const lesson of mod.lessons) {
      lessonCount++;
      if (!/^[a-zA-Z0-9_-]{11}$/.test(lesson.video.videoId)) {
        throw new Error(`Invalid videoId in lesson ${lesson.id}: ${lesson.video.videoId}`);
      }
      if (!lesson.readingMarkdown) {
        throw new Error(`Empty readingMarkdown in lesson ${lesson.id}`);
      }
      if (!Array.isArray(lesson.quizzes)) {
        throw new Error(`Invalid quizzes array in lesson ${lesson.id}`);
      }
      for (const q of lesson.quizzes) {
        quizCount++;
        if (q.type === "mcq") {
          if (q.options.length < 2) {
            throw new Error(`Expected >=2 options for ${lesson.id} ${q.id}, got ${q.options.length}`);
          }
          if (!["A", "B", "C", "D"].includes(q.correctLetter)) {
            throw new Error(`Invalid correctLetter for ${lesson.id} ${q.id}: ${q.correctLetter}`);
          }
        }
      }
      if (!lesson.exercise.promptMarkdown || lesson.exercise.rubricItems.length < 1 || !lesson.exercise.solutionMarkdown) {
        throw new Error(`Incomplete exercise in lesson ${lesson.id}`);
      }
    }
  }

  return { lessonCount, quizCount, flashcardCount: course.flashcards.length };
}

const mdFiles = fs
  .readdirSync(COURSES_DIR)
  .filter((f) => f.endsWith(".md"))
  .sort((a, b) => {
    if (a === "math-for-neural-networks.md") return -1;
    if (b === "math-for-neural-networks.md") return 1;
    return a.localeCompare(b);
  });

if (mdFiles.length === 0) {
  throw new Error(`No course markdown files found in ${COURSES_DIR}`);
}

const courses = [];
for (const file of mdFiles) {
  const courseId = file.replace(/\.md$/, "");
  const rawMd = fs.readFileSync(path.join(COURSES_DIR, file), "utf8");
  const course = parseCourse(rawMd, courseId);
  const { lessonCount, quizCount, flashcardCount } = validateCourse(course);
  courses.push(course);
  console.log(
    `Parsed ${courseId}: ${course.modules.length} modules, ${lessonCount} lessons, ${quizCount} quiz questions, ${flashcardCount} flashcards, ${course.stats.creators} unique creators (${course.stats.totalDuration}, ${course.stats.studyDuration}).`
  );
}

const output = `// Auto-generated by scripts/build_courses_data.mjs — do not edit by hand.\nwindow.SUNTUBE_COURSES = ${JSON.stringify(courses, null, 2)};\n`;
fs.writeFileSync(OUT_JS, output, "utf8");
console.log(`Wrote ${path.relative(ROOT, OUT_JS)} (${courses.length} course(s)).`);
