/* heaLTUBE — Authentic YouTube Interface & Recommender Engine */
(function () {
  "use strict";

  let DATA = window.KEPT_DATA || { videos: [], categories: [], areas: [] };

  // Dynamic on-demand asset loaders (keeps initial boot under ~150 KB)
  const _scriptPromises = new Map();
  const _styleLoaded = new Set();
  function loadScriptOnce(src, attrs = {}) {
    if (_scriptPromises.has(src)) return _scriptPromises.get(src);
    const p = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.async = true;
      if (attrs.crossOrigin) s.crossOrigin = attrs.crossOrigin;
      s.onload = () => resolve();
      s.onerror = () => {
        _scriptPromises.delete(src);
        reject(new Error(`Failed to load ${src}`));
      };
      document.head.appendChild(s);
    });
    _scriptPromises.set(src, p);
    return p;
  }

  function loadStyleOnce(href, attrs = {}) {
    if (_styleLoaded.has(href)) return;
    _styleLoaded.add(href);
    const l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    if (attrs.crossOrigin) l.crossOrigin = attrs.crossOrigin;
    document.head.appendChild(l);
  }

  let _enginePromise = null;
  function ensureLocalEngine() {
    if (engine) return Promise.resolve(engine);
    if (_enginePromise) return _enginePromise;
    _enginePromise = (async () => {
      if (!window.KEPT_DATA || !Array.isArray(window.KEPT_DATA.videos) || !window.KEPT_DATA.videos.length) {
        await loadScriptOnce("/data/videos.js");
      }
      if (!window.Kept || !window.Kept.Engine) {
        await loadScriptOnce("/js/engine.js");
      }
      DATA = window.KEPT_DATA || DATA;
      DATA.videos = (DATA.videos || []).filter((v) => !isShort(v));
      DATA.videos.forEach((v) => {
        if (!loadedVideosMap.has(v.id)) loadedVideosMap.set(v.id, v);
      });
      if (!engine && window.Kept && window.Kept.Engine) {
        engine = new window.Kept.Engine(DATA);
      }
      return engine;
    })().catch((err) => {
      _enginePromise = null;
      throw err;
    });
    return _enginePromise;
  }

  let _coursesPromise = null;
  function ensureCoursesLoaded() {
    if (window.SuntubeCourses && typeof window.SuntubeCourses.renderRoute === "function") {
      return Promise.resolve();
    }
    if (_coursesPromise) return _coursesPromise;
    _coursesPromise = (async () => {
      loadStyleOnce("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css", { crossOrigin: "anonymous" });
      loadStyleOnce("/css/courses.css");
      await Promise.all([
        loadScriptOnce("https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js", { crossOrigin: "anonymous" }).catch(() => {}),
        loadScriptOnce("/data/courses.js"),
        loadScriptOnce("/js/course-srs.js"),
      ]);
      await Promise.all([
        loadScriptOnce("/js/course-labs.js"),
        loadScriptOnce("/js/course-labs-cpu.js"),
        loadScriptOnce("/js/course-sketch.js"),
      ]);
      await loadScriptOnce("/js/courses.js");
    })().catch((err) => {
      _coursesPromise = null;
      throw err;
    });
    return _coursesPromise;
  }

  function ensurePusherLoaded() {
    if (typeof Pusher !== "undefined") return Promise.resolve();
    return loadScriptOnce("https://js.pusher.com/8.2.0/pusher.min.js");
  }

  function ensureAvatarsLoaded() {
    if (window.CHANNEL_AVATARS) return Promise.resolve();
    return loadScriptOnce("/data/channel_avatars.js").catch(() => {});
  }
  const appEl = document.getElementById("app");
  const searchInput = document.getElementById("q");
  const searchForm = document.getElementById("search-form");
  const chipsBar = document.getElementById("category-chips");
  const sidebarCats = document.getElementById("sidebar-categories");
  const watchView = document.getElementById("watch-view");
  const studiedBadge = document.getElementById("studied-count");
  const crumbCat = document.getElementById("watch-crumb-cat");
  const crumbTitle = document.getElementById("watch-crumb-title");
  const watchChannelFilterBtn = document.getElementById("watch-channel-filter-btn");

  // Scratchpad & Studio Panel Elements
  const tabBtnScratchpad = document.getElementById("tab-btn-scratchpad");
  const tabBtnRelated = document.getElementById("tab-btn-related");
  const tabBtnPlaylist = document.getElementById("tab-btn-playlist");
  const tabContentScratchpad = document.getElementById("tab-content-scratchpad");
  const tabContentRelated = document.getElementById("tab-content-related");
  const tabContentPlaylist = document.getElementById("tab-content-playlist");
  const scratchpadEditorWrap = document.getElementById("scratchpad-editor-wrap");
  const scratchpadLiveCanvas = document.getElementById("scratchpad-live-canvas");
  const scratchpadToolbar = document.getElementById("scratchpad-toolbar");
  const scratchpadSaveStatus = document.getElementById("scratchpad-save-status");
  const scratchpadWordCount = document.getElementById("scratchpad-word-count");
  const notesIndicator = document.getElementById("notes-indicator");

  // Cinema & Miniplayer Elements
  const watchBtnCinema = document.getElementById("watch-btn-cinema");
  const cinemaBtnLabel = document.getElementById("cinema-btn-label");
  const watchBtnMini = document.getElementById("watch-btn-mini");

  // Scratchpad Action Buttons
  const btnInsertTimestamp = document.getElementById("btn-insert-timestamp");
  const btnExportNotes = document.getElementById("btn-export-notes");
  const btnDeleteNotes = document.getElementById("btn-delete-notes");
  const toast = document.getElementById("toast");
  const toastText = document.getElementById("toast-text");

  // Watch Party Elements
  const tabBtnParty = document.getElementById("tab-btn-party");
  const tabContentParty = document.getElementById("tab-content-party");
  const watchBtnParty = document.getElementById("watch-btn-party");
  const partyBtnDot = document.getElementById("party-btn-dot");
  const partyTabBadge = document.getElementById("party-tab-badge");
  const partyGuestShield = document.getElementById("party-guest-shield");
  const partyAutoplayGate = document.getElementById("party-autoplay-gate");
  const btnPartyUnlock = document.getElementById("btn-party-unlock");
  const partyIdleBox = document.getElementById("party-idle-box");
  const partyActiveBox = document.getElementById("party-active-box");
  const partyUsernameInput = document.getElementById("party-username-input");
  const partyCodeInput = document.getElementById("party-code-input");
  const btnPartyCreate = document.getElementById("btn-party-create");
  const btnPartyJoin = document.getElementById("btn-party-join");
  const partyRoomCodeDisplay = document.getElementById("party-room-code-display");
  const partyRoleBadge = document.getElementById("party-role-badge");
  const btnCopyPartyLink = document.getElementById("btn-copy-party-link");
  const partyParticipantsCount = document.getElementById("party-participants-count");
  const partyParticipantsList = document.getElementById("party-participants-list");
  const partyHostTools = document.getElementById("party-host-tools");
  const partyGuestTools = document.getElementById("party-guest-tools");
  const btnPartyResync = document.getElementById("btn-party-resync");
  const partyChatMessages = document.getElementById("party-chat-messages");
  const partyChatForm = document.getElementById("party-chat-form");
  const partyChatInput = document.getElementById("party-chat-input");
  const btnLeaveParty = document.getElementById("btn-leave-party");
  const btnMastheadParty = document.getElementById("btn-masthead-party");
  const mastheadPartyDot = document.getElementById("masthead-party-dot");
  const sidebarPartyDot = document.getElementById("sidebar-party-dot");
  const navParty = document.getElementById("nav-party");
  const partyHomeBar = document.getElementById("party-home-bar");
  const phbRoomCode = document.getElementById("phb-room-code");
  const phbViewers = document.getElementById("phb-viewers");
  const phbBtnChat = document.getElementById("phb-btn-chat");
  const phbBtnInvite = document.getElementById("phb-btn-invite");
  const phbBtnLeave = document.getElementById("phb-btn-leave");
  const phbChatDot = document.getElementById("phb-chat-dot");
  const phbBtnVotes = document.getElementById("phb-btn-votes");
  const phbVotesLabel = document.getElementById("phb-votes-label");
  const partyShelf = document.getElementById("party-shelf");
  const partyShelfGrid = document.getElementById("party-shelf-grid");
  const partyFloatingChat = document.getElementById("party-floating-chat");
  const pfcRoomCode = document.getElementById("pfc-room-code");
  const pfcClose = document.getElementById("pfc-close");
  const pfcMessages = document.getElementById("pfc-messages");
  const pfcForm = document.getElementById("pfc-form");
  const pfcInput = document.getElementById("pfc-input");
  const partyModal = document.getElementById("party-modal");
  const partySetupUsername = document.getElementById("party-setup-username");
  const partySetupCode = document.getElementById("party-setup-code");
  const btnPartyModalCreate = document.getElementById("btn-party-modal-create");
  const btnPartyModalJoin = document.getElementById("btn-party-modal-join");
  const btnClosePartyModal = document.getElementById("btn-close-party-modal");
  const btnPartyToHome = document.getElementById("btn-party-to-home");

  // State management (localStorage)
  const KEY = "suntube.state.v1";
  const OLD_KEY = "healtube.state.v2";
  // Feature switches shown in Settings > Features.
  const DEFAULT_SETTINGS = { sponsorBlock: true, deArrow: false, returnDislike: true };
  const blankState = () => ({
    likes: [],
    later: [],
    history: [],
    dismissed: [],
    seen: {},
    theme: "dark",
    notes: {},
    progress: {},
    cinemaMode: false,
    activeStudioTab: "related",
    obsidianMode: "live",
    collapsedShelves: {
      continue: false,
      later: true,
    },
    laterCache: {},
    playlists: [],
    lastPlaylistId: "",
    savedRuntimeRanges: [],
    signalMeta: {},
    algorithm: {
      diversity: 0.35,
      depth: 0.5,
      discovery: 0.5,
      boosts: {},
      mutes: {},
    },
    settings: { ...DEFAULT_SETTINGS },
  });

  const MAX_SAVED_RUNTIME_RANGES = 8;
  const RUNTIME_SLIDER_MAX_SEC = 180 * 60;

  function normalizeSavedRuntimeRanges(list) {
    if (!Array.isArray(list)) return [];
    const out = [];
    const seen = new Set();
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const rawMin = item.min === null || item.min === undefined ? null : Math.round(Number(item.min));
      const rawMax = item.max === null || item.max === undefined ? null : Math.round(Number(item.max));
      const min = rawMin !== null && Number.isFinite(rawMin) && rawMin > 0 && rawMin < RUNTIME_SLIDER_MAX_SEC ? rawMin : null;
      const max = rawMax !== null && Number.isFinite(rawMax) && rawMax > 0 && rawMax <= RUNTIME_SLIDER_MAX_SEC ? rawMax : null;
      if (min === null && max === null) continue;
      if (min !== null && max !== null && min >= max) continue;
      const id = `custom_${min || 0}_${max || 0}`;
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ id, min, max });
      if (out.length >= MAX_SAVED_RUNTIME_RANGES) break;
    }
    return out;
  }

  function normalizeState(parsed) {
    if (!parsed || typeof parsed !== "object") return blankState();
    const st = Object.assign(blankState(), parsed);
    st.likes = Array.isArray(st.likes) ? st.likes.filter(Boolean) : [];
    st.later = Array.isArray(st.later) ? st.later.filter(Boolean) : [];
    st.history = Array.isArray(st.history) ? st.history.filter(Boolean) : [];
    st.dismissed = Array.isArray(st.dismissed) ? st.dismissed.filter(Boolean) : [];
    st.seen = st.seen && typeof st.seen === "object" ? st.seen : {};
    st.notes = st.notes && typeof st.notes === "object" ? st.notes : {};
    st.progress = st.progress && typeof st.progress === "object" ? st.progress : {};
    st.theme = st.theme === "light" ? "light" : "dark";
    st.collapsedShelves = Object.assign({
      continue: false,
      later: true,
    }, st.collapsedShelves || {});
    st.laterCache = st.laterCache && typeof st.laterCache === "object" ? st.laterCache : {};
    st.playlists = Array.isArray(st.playlists)
      ? st.playlists
          .map((p) =>
            window.SuntubePlaylists && typeof window.SuntubePlaylists.normalizePlaylistObject === "function"
              ? window.SuntubePlaylists.normalizePlaylistObject(p)
              : p
          )
          .filter(Boolean)
      : [];
    st.lastPlaylistId = typeof st.lastPlaylistId === "string" ? st.lastPlaylistId : "";
    st.savedRuntimeRanges = normalizeSavedRuntimeRanges(st.savedRuntimeRanges);
    st.signalMeta = st.signalMeta && typeof st.signalMeta === "object" ? st.signalMeta : {};
    st.algorithm = Object.assign({
      diversity: 0.35,
      depth: 0.5,
      discovery: 0.5,
      boosts: {},
      mutes: {},
    }, st.algorithm || {});
    const savedSettings = st.settings && typeof st.settings === "object" ? st.settings : {};
    st.settings = { ...DEFAULT_SETTINGS };
    for (const k of Object.keys(DEFAULT_SETTINGS)) {
      if (typeof savedSettings[k] === "boolean") st.settings[k] = savedSettings[k];
    }
    return st;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(KEY) || localStorage.getItem(OLD_KEY);
      if (!raw) return blankState();
      return normalizeState(JSON.parse(raw));
    } catch {
      return blankState();
    }
  }

  const state = loadState();
  const saveState = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {}
  };

  function getCanonicalSlug(v) {
    if (!v) return "";
    if (v.channel && /real engineering/i.test(v.channel)) {
      return "maths-engineering";
    }
    const s = v.categorySlug || v.category_slug || v.area || "";
    const aliasMap = {
      originals: "video-essays",
      storytelling: "video-essays",
      engineering: "maths-engineering",
      tech: "coding-software-ai",
      "creator-tools": "coding-software-ai",
      science: "physics-chemistry-space",
      health: "biology-medicine",
      history: "history-mythology",
      music: "art-music-design",
      arts: "art-music-design",
      design: "art-music-design",
      fashion: "art-music-design",
      gaming: "game-design-essays",
      food: "food-and-drink",
      "making-things": "craft-restore",
      culture: "travel-socioculture",
      urbanism: "travel-socioculture",
      travel: "travel-socioculture",
      money: "business-law",
      news: "world-news-geopolitics",
      "true-crime": "creepy-horror-weird",
      "film-tv": "anime-movies-books",
      animation: "anime-movies-books",
      fiction: "anime-movies-books",
      entertainment: "edutainment",
      productivity: "misc",
    };
    return aliasMap[s] || s;
  }

  function rememberSignalMeta(id, videoObj = null) {
    if (!id) return;
    const v = videoObj || loadedVideosMap.get(id) || (typeof engine !== "undefined" && engine && engine.byId && engine.byId.get(id));
    if (!v) return;
    const slug = getCanonicalSlug(v);
    const ch = v.channel || "";
    if (!slug && !ch) return;
    state.signalMeta = state.signalMeta || {};
    state.signalMeta[id] = { c: ch, s: slug };
    const keys = Object.keys(state.signalMeta);
    if (keys.length > 400) {
      for (const oldKey of keys.slice(0, keys.length - 400)) {
        delete state.signalMeta[oldKey];
      }
    }
  }

  function getSignalMeta(id) {
    if (!id) return null;
    const v = loadedVideosMap.get(id) || (typeof engine !== "undefined" && engine && engine.byId && engine.byId.get(id));
    if (v) {
      return { channel: v.channel || "", categorySlug: getCanonicalSlug(v) };
    }
    const m = state.signalMeta && state.signalMeta[id];
    if (m && (m.c || m.s)) {
      return { channel: m.c || "", categorySlug: m.s || "" };
    }
    const lc = state.laterCache && state.laterCache[id];
    if (lc && (lc.channel || lc.categorySlug || lc.category_slug || lc.area)) {
      return { channel: lc.channel || "", categorySlug: getCanonicalSlug(lc) };
    }
    const prog = state.progress && state.progress[id];
    if (prog && prog.channel) {
      return { channel: prog.channel, categorySlug: "" };
    }
    const note = state.notes && state.notes[id];
    if (note && (note.channel || note.category)) {
      return { channel: note.channel || "", categorySlug: "" };
    }
    return null;
  }

  function computeUserTaste() {
    const catTally = {};
    const creatorTally = {};
    const seenCreators = new Set();
    if (typeof categories !== "undefined" && Array.isArray(categories)) {
      categories.forEach((c) => { catTally[c.id] = 0; });
    }

    const addSignal = (id, weight, markSeen = false) => {
      const meta = getSignalMeta(id);
      if (!meta) return;
      if (meta.categorySlug) {
        catTally[meta.categorySlug] = (catTally[meta.categorySlug] || 0) + weight;
      }
      if (meta.channel) {
        creatorTally[meta.channel] = (creatorTally[meta.channel] || 0) + weight;
        if (markSeen) seenCreators.add(meta.channel);
      }
    };

    (state.likes || []).forEach((id) => addSignal(id, 1.0, true));
    (state.later || []).forEach((id) => addSignal(id, 0.6, false));
    (state.history || []).slice(0, 100).forEach((id) => addSignal(id, 0.4, true));
    Object.keys(state.notes || {}).forEach((id) => addSignal(id, 1.2, false));

    const algo = state.algorithm || {};
    const mutes = algo.mutes || {};
    const topCategories = Object.entries(catTally)
      .filter(([slug, w]) => w > 0 && !mutes[slug])
      .sort((a, b) => b[1] - a[1])
      .map(([slug]) => slug);
    const maxCatWeight = topCategories.length > 0 ? catTally[topCategories[0]] : 0;

    return { catTally, creatorTally, seenCreators, topCategories, maxCatWeight };
  }

  // Theme handling
  if (state.theme === "light") {
    document.documentElement.setAttribute("data-theme", "light");
  } else {
    document.documentElement.setAttribute("data-theme", "dark");
  }

  const btnTheme = document.getElementById("btn-theme");
  if (btnTheme) {
    btnTheme.addEventListener("click", () => {
      const isLight = document.documentElement.getAttribute("data-theme") === "light";
      const next = isLight ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      state.theme = next;
      saveState();
      showToast(next === "dark" ? "Dark mode enabled" : "Light mode enabled");
    });
  }

  // Feature 5: Serendipity / Roll the Dice button (Instant 0ms, Zero-D1 read)
  const btnSerendipity = document.getElementById("btn-serendipity");
  if (btnSerendipity) {
    btnSerendipity.addEventListener("click", () => {
      btnSerendipity.classList.add("btn-rolling");
      setTimeout(() => btnSerendipity.classList.remove("btn-rolling"), 800);

      const currentId = currentWatchVideo?.id || (window.location.pathname.startsWith("/v/") ? window.location.pathname.slice(3).split("/")[0] : "");
      const algo = state.algorithm || {};
      const mutedSlugs = Object.keys(algo.mutes || {}).filter((k) => algo.mutes[k]);

      function isEligible(v) {
        if (!v || !v.id || v.id === currentId) return false;
        const cat = v.categorySlug || v.category_slug || v.area || "";
        if (cat && mutedSlugs.includes(cat)) return false;
        return true;
      }

      // 1. Try picking from high-quality loaded videos
      let pool = Array.from(loadedVideosMap.values()).filter((v) => isEligible(v) && (v.quality || 0) >= 3.5);

      // 2. Fall back to any eligible loaded videos
      if (pool.length === 0) {
        pool = Array.from(loadedVideosMap.values()).filter(isEligible);
      }

      // 3. Fall back to global curated dataset (high quality tier >= 3.8)
      if (pool.length === 0 && Array.isArray(DATA.videos)) {
        pool = DATA.videos.filter((v) => isEligible(v) && (v.quality || 0) >= 3.8);
      }

      // 4. Fall back to any eligible video in global dataset
      if (pool.length === 0 && Array.isArray(DATA.videos)) {
        pool = DATA.videos.filter(isEligible);
      }

      if (pool.length > 0) {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        showToast(`🎲 Serendipity: Exploring "${pick.title}"!`);
        openWatch(pick.id);
        return;
      }

      showToast("No unwatched or unmuted videos found.");
    });
  }

  // Sidebar toggle & Mobile Backdrop
  const btnToggleSidebar = document.getElementById("btn-toggle-sidebar");
  const sidebarBackdrop = document.getElementById("sidebar-backdrop");

  if (btnToggleSidebar) {
    btnToggleSidebar.addEventListener("click", () => {
      if (window.innerWidth <= 768) {
        document.body.classList.toggle("sidebar-open");
      } else {
        document.body.classList.toggle("sidebar-collapsed");
      }
    });
  }

  if (sidebarBackdrop) {
    sidebarBackdrop.addEventListener("click", () => {
      document.body.classList.remove("sidebar-open");
    });
  }

  const sidebarEl = document.getElementById("sidebar");
  if (sidebarEl) {
    sidebarEl.addEventListener("click", (e) => {
      if (window.innerWidth <= 768 && e.target.closest("a, button")) {
        document.body.classList.remove("sidebar-open");
      }
    });
  }

  // Formatters
  function formatViews(n) {
    if (!n || isNaN(n) || Number(n) <= 0) return "";
    const num = Number(n);
    if (num >= 1_000_000) return (num / 1_000_000).toFixed(1).replace(/\.0$/, "") + "M views";
    if (num >= 1_000) return (num / 1_000).toFixed(1).replace(/\.0$/, "") + "K views";
    return num.toLocaleString() + " views";
  }

  // Compact like/dislike counts: 999 -> "999", 1049 -> "1K", 999999 -> "1M", 1.2M
  function formatCount(n) {
    const num = Number(n);
    if (!Number.isFinite(num) || num < 0) return "";
    if (num < 999.5) return String(Math.round(num));
    const suffixes = ["K", "M", "B", "T"];
    let scaled = num / 1_000;
    let i = 0;
    // Round first, then promote: 999,999 becomes 1M, not 1000K
    while (Math.round(scaled * 10) / 10 >= 1000 && i < suffixes.length - 1) {
      scaled /= 1_000;
      i++;
    }
    return (Math.round(scaled * 10) / 10).toFixed(1).replace(/\.0$/, "") + suffixes[i];
  }

  function formatRelativeTime(dateStr) {
    if (!dateStr) return "recently";
    const then = new Date(dateStr).getTime();
    const now = Date.now();
    const sec = Math.max(0, Math.floor((now - then) / 1000));
    const min = Math.floor(sec / 60);
    const hr = Math.floor(min / 60);
    const days = Math.floor(hr / 24);
    const months = Math.floor(days / 30);
    const years = Math.floor(days / 365);

    if (years >= 1) return years === 1 ? "1 year ago" : `${years} years ago`;
    if (months >= 1) return months === 1 ? "1 month ago" : `${months} months ago`;
    if (days >= 1) return days === 1 ? "1 day ago" : `${days} days ago`;
    if (hr >= 1) return hr === 1 ? "1 hour ago" : `${hr} hours ago`;
    return "just now";
  }

  function isSyntheticVideoDate(dateStr) {
    return !!dateStr && String(dateStr).startsWith("2026-11-02");
  }

  function formatVideoStats(v, sep = " • ") {
    if (!v) return "";
    const syntheticDate = isSyntheticVideoDate(v.published);
    const rawViews = Number(v.views);
    const isPlaceholderViews = syntheticDate && (rawViews === 250000 || rawViews === 500000);
    const viewsStr = !isPlaceholderViews && rawViews > 0 ? formatViews(rawViews) : "";
    const dateStr = v.published && !syntheticDate ? formatRelativeTime(v.published) : "";
    return [viewsStr, dateStr].filter(Boolean).join(sep);
  }

  function formatDuration(sec) {
    if (!sec || isNaN(sec)) return "";
    const s = Math.round(Number(sec));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const remS = s % 60;
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, "0")}:${remS.toString().padStart(2, "0")}`;
    }
    return `${m}:${remS.toString().padStart(2, "0")}`;
  }

  function formatRuntimeDesc(sec) {
    if (!sec || isNaN(sec)) return "Long-form study";
    const m = Math.round(Number(sec) / 60);
    if (m >= 60) {
      const h = Math.floor(m / 60);
      const remM = m % 60;
      return remM > 0 ? `${h}h ${remM}m documentary` : `${h}h lecture`;
    }
    return `${m} min essay`;
  }

  function cleanMojibake(str) {
    const s = String(str == null ? "" : str);
    if (!s.includes("\uFFFD")) return s;
    return s
      .replace(/ \uFFFD /g, " — ")
      .replace(/([a-zA-Z])\uFFFD([stmd]|ve|re|ll)\b/gi, "$1'$2")
      .replace(/(^|[\s(\[])\uFFFD([^\uFFFD]+?)\uFFFD(?=$|[\s.,!?;:)\]])/g, '$1"$2"')
      .replace(/([a-zA-Z]s)\uFFFD(?=$|[\s.,!?;:)\]])/gi, "$1'")
      .replace(/(\d)\uFFFD(\d)/g, "$1–$2")
      .replace(/(^|\s)\uFFFD(\d{2}s?\b)/g, "$1'$2")
      .replace(/([a-z])\uFFFD([A-Z])/g, "$1… $2")
      .replace(/--\uFFFD/g, "-- ")
      .replace(/([a-zA-Z0-9])\uFFFD(?=\s)/g, "$1…")
      .replace(/\uFFFD+$/g, "…")
      .replace(/\uFFFD{2,}/g, " ");
  }

  function esc(str) {
    return cleanMojibake(str).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])
    );
  }

  function showToast(msg, actionOpt = null) {
    if (!toast || !toastText) return;
    toastText.textContent = msg;
    const toastActionBtn = document.getElementById("toast-action");
    if (toastActionBtn) {
      if (actionOpt && actionOpt.label && typeof actionOpt.onClick === "function") {
        toastActionBtn.textContent = actionOpt.label;
        toastActionBtn.hidden = false;
        toastActionBtn.onclick = () => {
          actionOpt.onClick();
          toast.hidden = true;
        };
      } else {
        toastActionBtn.hidden = true;
        toastActionBtn.onclick = null;
      }
    }
    toast.hidden = false;
    clearTimeout(toast._tid);
    toast._tid = setTimeout(() => {
      toast.hidden = true;
    }, actionOpt ? 4500 : 2800);
  }

  // Filter out any YouTube Shorts
  function isShort(v) {
    const t = (v.title || "").toLowerCase();
    const d = (v.description || "").toLowerCase();
    if (t.includes("short film") || t.includes("short story")) return false;
    return (
      t.includes("#shorts") ||
      t.includes("#short") ||
      /\b#?shorts\b/i.test(t) ||
      d.includes("#shorts") ||
      d.includes("#short")
    );
  }
  DATA.videos = (DATA.videos || []).filter((v) => !isShort(v));

  // Map of loaded video objects for instant watch modal lookup
  const loadedVideosMap = new Map();
  (DATA.videos || []).forEach((v) => loadedVideosMap.set(v.id, v));

  // Engine is lazily initialized only if offline/API fallback or Watch Party room feed needs it
  let engine = (window.Kept && window.Kept.Engine && DATA.videos.length > 0) ? new window.Kept.Engine(DATA) : null;
  const DEFAULT_CATEGORIES = [
    { id: "coding-software-ai", slug: "coding-software-ai", label: "Coding / Software / AI", icon: "" },
    { id: "maths-engineering", slug: "maths-engineering", label: "Maths / Engineering", icon: "" },
    { id: "physics-chemistry-space", slug: "physics-chemistry-space", label: "Physics / Chemistry / Space", icon: "" },
    { id: "video-essays", slug: "video-essays", label: "Video Essays", icon: "" },
    { id: "history-mythology", slug: "history-mythology", label: "History / Mythology", icon: "" },
    { id: "edutainment", slug: "edutainment", label: "Edutainment", icon: "" },
    { id: "art-music-design", slug: "art-music-design", label: "Art / Music / Design", icon: "" },
    { id: "philosophy-psychology", slug: "philosophy-psychology", label: "Philosophy / Psychology", icon: "" },
    { id: "game-design-essays", slug: "game-design-essays", label: "Game Design / Essays", icon: "" },
    { id: "gaming-challenges", slug: "gaming-challenges", label: "Gaming / Challenges", icon: "" },
    { id: "tech-news-hardware", slug: "tech-news-hardware", label: "Tech News / Hardware", icon: "" },
    { id: "biology-medicine", slug: "biology-medicine", label: "Biology / Medicine", icon: "" },
    { id: "food-and-drink", slug: "food-and-drink", label: "Food & Drink", icon: "" },
    { id: "craft-restore", slug: "craft-restore", label: "Craft / Restore", icon: "" },
    { id: "travel-socioculture", slug: "travel-socioculture", label: "Travel / Socioculture", icon: "" },
    { id: "world-news-geopolitics", slug: "world-news-geopolitics", label: "World News / Geopolitics", icon: "" },
    { id: "business-law", slug: "business-law", label: "Business / Law", icon: "" },
    { id: "sports", slug: "sports", label: "Sports", icon: "" },
    { id: "automobiles-aviation", slug: "automobiles-aviation", label: "Automobiles / Aviation", icon: "" },
    { id: "creepy-horror-weird", slug: "creepy-horror-weird", label: "Creepy / Horror / Weird", icon: "" },
    { id: "anime-movies-books", slug: "anime-movies-books", label: "Anime / Movies / Books", icon: "" },
    { id: "comedy", slug: "comedy", label: "Comedy", icon: "" },
    { id: "stand-up-performance", slug: "stand-up-performance", label: "Stand Up / Performance", icon: "" },
    { id: "misc", slug: "misc", label: "Misc & Curiosities", icon: "" },
  ];
  const categories = (DATA.categories && DATA.categories.length) ? DATA.categories : (DATA.areas && DATA.areas.length ? DATA.areas : DEFAULT_CATEGORIES.slice());

  function cacheLaterVideo(v) {
    if (!v || !v.id) return;
    state.laterCache = state.laterCache || {};
    state.laterCache[v.id] = {
      id: v.id,
      title: v.title || "Saved Video",
      channel: v.channel || "Curated Channel",
      thumb: v.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg`,
      duration: v.duration || 0,
      category: v.category || (categories.find((c) => c.id === v.area)?.label || ""),
    };
  }

  // Pre-seed cache from initially loaded videos
  (state.later || []).forEach((id) => {
    const v = loadedVideosMap.get(id) || (engine && engine.byId && engine.byId.get(id));
    if (v) cacheLaterVideo(v);
  });

  // Sync categories dynamically from SQLite API if available (preserving existing order to avoid chip jumping)
  async function syncCategories() {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) {
        const data = await res.json();
        if (data.categories && data.categories.length) {
          if (categories.length === 0) {
            categories.push(...data.categories);
          } else {
            const byId = new Map(data.categories.map((c) => [c.id, c]));
            for (let i = 0; i < categories.length; i++) {
              const updated = byId.get(categories[i].id);
              if (updated) {
                categories[i] = updated;
                byId.delete(categories[i].id);
              }
            }
            for (const extra of byId.values()) {
              categories.push(extra);
            }
          }
          renderChips();
        }
      }
    } catch {}
  }
  syncCategories();

  const RUNTIME_BUCKETS = [
    { id: "under10", label: "< 10m", match: (d) => d > 0 && d < 600 },
    { id: "10_20", label: "10–20m", match: (d) => d >= 600 && d < 1200 },
    { id: "20_45", label: "20–45m", match: (d) => d >= 1200 && d < 2700 },
    { id: "45_90", label: "45–90m", match: (d) => d >= 2700 && d < 5400 },
    { id: "90plus", label: "90m+", match: (d) => d >= 5400 },
  ];

  const RUNTIME_SLIDER_MIN = 0;
  const RUNTIME_SLIDER_MAX = 180;
  const RUNTIME_SLIDER_STEP = 5;

  // Active filter state
  let currentCategory = "";
  const currentRuntimeFilters = new Set();
  let customRuntimeMin = null; // seconds (> 0) or null
  let customRuntimeMax = null; // seconds (> 0) or null
  let searchQuery = "";
  let feedPage = 1;
  let isFetchingMore = false;

  const runtimeFilterBtn = document.getElementById("runtime-filter-btn");
  const runtimeFilterLabel = document.getElementById("runtime-filter-label");
  const runtimePopover = document.getElementById("runtime-popover");
  const runtimeClearBtn = document.getElementById("btn-runtime-clear");
  const mobileRuntimeBtn = document.getElementById("btn-mobile-runtime-filter");
  const mobileRuntimeDot = document.getElementById("mobile-runtime-dot");
  const runtimeSheet = document.getElementById("runtime-sheet");
  const runtimeSheetBackdrop = document.getElementById("runtime-sheet-backdrop");
  const closeRuntimeSheetBtn = document.getElementById("btn-close-runtime-sheet");
  const runtimeSliderMin = document.getElementById("runtime-slider-min");
  const runtimeSliderMax = document.getElementById("runtime-slider-max");
  const runtimeSliderFill = document.getElementById("runtime-slider-fill");
  const runtimeRangeReadout = document.getElementById("runtime-range-readout");
  const mobileRuntimeSliderMin = document.getElementById("mobile-runtime-slider-min");
  const mobileRuntimeSliderMax = document.getElementById("mobile-runtime-slider-max");
  const mobileRuntimeSliderFill = document.getElementById("mobile-runtime-slider-fill");
  const mobileRuntimeRangeReadout = document.getElementById("mobile-runtime-range-readout");
  const runtimeChipGrid = document.getElementById("runtime-chip-grid");
  const runtimeSheetOptions = document.getElementById("runtime-sheet-options");
  const runtimeSaveRow = document.getElementById("runtime-save-row");
  const runtimeSaveBtn = document.getElementById("btn-runtime-save");
  const mobileRuntimeSaveRow = document.getElementById("mobile-runtime-save-row");
  const mobileRuntimeSaveBtn = document.getElementById("btn-mobile-runtime-save");

  function hasCustomRuntimeRange() {
    return customRuntimeMin !== null || customRuntimeMax !== null;
  }

  function hasRuntimeFilter() {
    return currentRuntimeFilters.size > 0 || hasCustomRuntimeRange();
  }

  function formatRuntimeMinutes(min, isMaxCap = false) {
    if (min <= 0) return "0m";
    if (isMaxCap && min >= RUNTIME_SLIDER_MAX) return "3h+";
    if (min < 60) return `${min}m`;
    const hrs = Math.floor(min / 60);
    const rem = min % 60;
    return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
  }

  function formatCustomRuntimeLabel(minSec = customRuntimeMin, maxSec = customRuntimeMax) {
    const minM = minSec !== null ? Math.round(minSec / 60) : 0;
    const maxM = maxSec !== null ? Math.round(maxSec / 60) : RUNTIME_SLIDER_MAX;


    if (minM > 0 && maxM < RUNTIME_SLIDER_MAX) {
      return `${formatRuntimeMinutes(minM)}–${formatRuntimeMinutes(maxM)}`;
    }
    if (minM > 0) return `${formatRuntimeMinutes(minM)}+`;
    if (maxM < RUNTIME_SLIDER_MAX) return `≤ ${formatRuntimeMinutes(maxM)}`;
    return "Any";
  }

  function getOrderedRuntimeBuckets() {
    return RUNTIME_BUCKETS.filter((b) => currentRuntimeFilters.has(b.id));
  }

  function matchesRuntimeFilter(durationSec) {
    if (hasCustomRuntimeRange()) {
      const d = durationSec || 0;
      if (d <= 0) return false;
      if (customRuntimeMin !== null && d < customRuntimeMin) return false;
      if (customRuntimeMax !== null && d > customRuntimeMax) return false;
      return true;
    }
    if (currentRuntimeFilters.size === 0) return true;
    const d = durationSec || 0;
    return RUNTIME_BUCKETS.some((b) => currentRuntimeFilters.has(b.id) && b.match(d));
  }

  function formatRuntimePillLabel() {
    if (hasCustomRuntimeRange()) return formatCustomRuntimeLabel();
    const selected = getOrderedRuntimeBuckets();
    if (selected.length === 0) return "Any Length";
    if (selected.length <= 2) return selected.map((b) => b.label).join(", ");
    return `${selected.length} lengths`;
  }

  function syncRuntimeSliderPair(minEl, maxEl, fillEl, readoutEl) {
    const isCustom = hasCustomRuntimeRange();
    const minM = customRuntimeMin !== null
      ? Math.min(RUNTIME_SLIDER_MAX - RUNTIME_SLIDER_STEP, Math.max(0, Math.round(customRuntimeMin / 60)))
      : RUNTIME_SLIDER_MIN;
    const maxM = customRuntimeMax !== null
      ? Math.min(RUNTIME_SLIDER_MAX, Math.max(RUNTIME_SLIDER_STEP, Math.round(customRuntimeMax / 60)))
      : RUNTIME_SLIDER_MAX;
    if (minEl) {
      minEl.value = String(minM);
      minEl.classList.toggle("is-top", minM >= RUNTIME_SLIDER_MAX - RUNTIME_SLIDER_STEP * 2);
    }
    if (maxEl) {
      maxEl.value = String(maxM);
    }
    if (fillEl) {
      fillEl.style.setProperty("--range-min", `${(minM / RUNTIME_SLIDER_MAX) * 100}%`);
      fillEl.style.setProperty("--range-max", `${(maxM / RUNTIME_SLIDER_MAX) * 100}%`);
    }
    if (readoutEl) {
      readoutEl.textContent = isCustom ? formatCustomRuntimeLabel() : "Any";
    }
    const section = minEl ? minEl.closest(".runtime-range-section") : null;
    if (section) section.classList.toggle("is-active", isCustom);
  }

  const SAVED_PLUS_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>`;
  const SAVED_CHECK_ICON = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>`;

  function makeSavedRuntimeId(minSec, maxSec) {
    return `custom_${minSec || 0}_${maxSec || 0}`;
  }

  function isCurrentCustomRangeSaved() {
    if (!hasCustomRuntimeRange()) return false;
    const id = makeSavedRuntimeId(customRuntimeMin, customRuntimeMax);
    return Array.isArray(state.savedRuntimeRanges) && state.savedRuntimeRanges.some((r) => r.id === id);
  }

  function isSavedRangeActive(range) {
    return currentRuntimeFilters.size === 0 && customRuntimeMin === range.min && customRuntimeMax === range.max;
  }

  function toggleSavedRuntimeRange(range) {
    if (isSavedRangeActive(range)) {
      customRuntimeMin = null;
      customRuntimeMax = null;
    } else {
      currentRuntimeFilters.clear();
      customRuntimeMin = range.min;
      customRuntimeMax = range.max;
    }
    syncRuntimeFilterUI();
  }

  function saveCurrentCustomRuntimeRange() {
    if (!hasCustomRuntimeRange() || isCurrentCustomRangeSaved()) return;
    if (!Array.isArray(state.savedRuntimeRanges)) state.savedRuntimeRanges = [];
    if (state.savedRuntimeRanges.length >= MAX_SAVED_RUNTIME_RANGES) {
      showToast(`You can save up to ${MAX_SAVED_RUNTIME_RANGES} custom ranges.`);
      return;
    }
    const label = formatCustomRuntimeLabel();
    state.savedRuntimeRanges.push({
      id: makeSavedRuntimeId(customRuntimeMin, customRuntimeMax),
      min: customRuntimeMin,
      max: customRuntimeMax,
    });
    saveState();
    renderSavedRuntimePills();
    syncRuntimeFilterUI();
    showToast(`Saved "${label}" pill`);
  }

  function removeSavedRuntimeRange(id) {
    if (!Array.isArray(state.savedRuntimeRanges)) return;
    state.savedRuntimeRanges = state.savedRuntimeRanges.filter((r) => r.id !== id);
    saveState();
    renderSavedRuntimePills();
    syncRuntimeFilterUI();
  }

  function renderSavedRuntimePills() {
    const saved = Array.isArray(state.savedRuntimeRanges) ? state.savedRuntimeRanges : [];
    if (runtimeChipGrid) {
      runtimeChipGrid.querySelectorAll("[data-saved-runtime-item]").forEach((el) => el.remove());
      for (const range of saved) {
        const label = formatCustomRuntimeLabel(range.min, range.max);
        const pill = document.createElement("span");
        pill.className = "runtime-chip runtime-chip--saved";
        pill.setAttribute("data-saved-runtime-item", "1");
        pill.setAttribute("data-saved-runtime-id", range.id);

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "runtime-chip-saved-btn";
        btn.setAttribute("aria-pressed", "false");
        btn.textContent = label;
        btn.addEventListener("click", () => {
          toggleSavedRuntimeRange(range);
          closeRuntimePopover();
          syncRuntimeUrl();
          feedPage = 1;
          handleRoute();
        });

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "runtime-chip-remove";
        removeBtn.setAttribute("aria-label", `Remove saved range ${label}`);
        removeBtn.title = "Remove saved range";
        removeBtn.innerHTML = `<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
        removeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          removeSavedRuntimeRange(range.id);
        });

        pill.appendChild(btn);
        pill.appendChild(removeBtn);
        runtimeChipGrid.appendChild(pill);
      }
    }

    if (runtimeSheetOptions) {
      runtimeSheetOptions.querySelectorAll("[data-saved-runtime-item]").forEach((el) => el.remove());
      for (const range of saved) {
        const label = formatCustomRuntimeLabel(range.min, range.max);
        const row = document.createElement("div");
        row.className = "runtime-sheet-saved-row";
        row.setAttribute("data-saved-runtime-item", "1");
        row.setAttribute("data-saved-runtime-id", range.id);

        const optBtn = document.createElement("button");
        optBtn.type = "button";
        optBtn.className = "runtime-sheet-opt runtime-sheet-opt--saved";
        optBtn.setAttribute("aria-pressed", "false");
        optBtn.textContent = label;
        optBtn.addEventListener("click", () => {
          toggleSavedRuntimeRange(range);
          closeRuntimeSheet();
          syncRuntimeUrl();
          feedPage = 1;
          handleRoute();
        });

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "runtime-sheet-saved-remove";
        removeBtn.setAttribute("aria-label", `Remove saved range ${label}`);
        removeBtn.title = "Remove saved range";
        removeBtn.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
        removeBtn.addEventListener("click", (e) => {
          e.stopPropagation();
          removeSavedRuntimeRange(range.id);
        });

        row.appendChild(optBtn);
        row.appendChild(removeBtn);
        runtimeSheetOptions.appendChild(row);
      }
    }
  }

  function syncSaveButton(rowEl, btnEl) {
    if (!rowEl || !btnEl) return;
    const isCustom = hasCustomRuntimeRange();
    rowEl.hidden = !isCustom;
    if (!isCustom) return;
    const alreadySaved = isCurrentCustomRangeSaved();
    btnEl.disabled = alreadySaved;
    btnEl.classList.toggle("is-saved", alreadySaved);
    btnEl.innerHTML = `${alreadySaved ? SAVED_CHECK_ICON : SAVED_PLUS_ICON}<span class="runtime-save-label">${alreadySaved ? "Saved as pill" : "Save as pill"}</span>`;
  }

  function syncRuntimeFilterUI() {
    const hasFilter = hasRuntimeFilter();
    if (runtimeFilterLabel) runtimeFilterLabel.textContent = formatRuntimePillLabel();
    if (runtimeFilterBtn) runtimeFilterBtn.classList.toggle("has-filter", hasFilter);
    if (runtimeClearBtn) runtimeClearBtn.hidden = !hasFilter;
    if (mobileRuntimeDot) mobileRuntimeDot.hidden = !hasFilter;
    if (mobileRuntimeBtn) mobileRuntimeBtn.classList.toggle("has-filter", hasFilter);

    document.querySelectorAll(".runtime-chip[data-runtime]").forEach((chip) => {
      const id = chip.getAttribute("data-runtime") || "";
      const active = currentRuntimeFilters.has(id);
      chip.classList.toggle("active", active);
      chip.setAttribute("aria-pressed", active ? "true" : "false");
    });

    document.querySelectorAll(".runtime-sheet-opt[data-runtime]").forEach((opt) => {
      const id = opt.getAttribute("data-runtime") || "";
      const active = id ? currentRuntimeFilters.has(id) : !hasFilter;
      opt.classList.toggle("active", active);
      opt.setAttribute("aria-pressed", active ? "true" : "false");
    });

    syncRuntimeSliderPair(runtimeSliderMin, runtimeSliderMax, runtimeSliderFill, runtimeRangeReadout);
    syncRuntimeSliderPair(mobileRuntimeSliderMin, mobileRuntimeSliderMax, mobileRuntimeSliderFill, mobileRuntimeRangeReadout);

    const saved = Array.isArray(state.savedRuntimeRanges) ? state.savedRuntimeRanges : [];
    const savedById = new Map(saved.map((r) => [r.id, r]));
    document.querySelectorAll("[data-saved-runtime-id]").forEach((el) => {
      const id = el.getAttribute("data-saved-runtime-id") || "";
      const range = savedById.get(id);
      const active = !!(range && isSavedRangeActive(range));
      const desktopBtn = el.querySelector(".runtime-chip-saved-btn");
      if (desktopBtn) {
        el.classList.toggle("active", active);
        desktopBtn.setAttribute("aria-pressed", active ? "true" : "false");
      }
      const mobileBtn = el.querySelector(".runtime-sheet-opt--saved");
      if (mobileBtn) {
        mobileBtn.classList.toggle("active", active);
        mobileBtn.setAttribute("aria-pressed", active ? "true" : "false");
      }
    });

    syncSaveButton(runtimeSaveRow, runtimeSaveBtn);
    syncSaveButton(mobileRuntimeSaveRow, mobileRuntimeSaveBtn);
  }

  function toggleRuntimeBucket(val) {
    customRuntimeMin = null;
    customRuntimeMax = null;
    if (!val) {
      currentRuntimeFilters.clear();
    } else if (currentRuntimeFilters.has(val)) {
      currentRuntimeFilters.delete(val);
    } else if (RUNTIME_BUCKETS.some((b) => b.id === val)) {
      currentRuntimeFilters.add(val);
      if (currentRuntimeFilters.size === RUNTIME_BUCKETS.length) {
        currentRuntimeFilters.clear();
      }
    }
    syncRuntimeFilterUI();
  }

  const topicDockBtn = document.getElementById("topic-dock-btn");
  const topicDockLabel = document.getElementById("topic-dock-label");
  const topicPopover = document.getElementById("topic-popover");
  const topicClearBtn = document.getElementById("btn-topic-clear");
  const dockShuffleBtn = document.getElementById("btn-dock-shuffle");

  function closeTopicPopover() {
    if (topicPopover) topicPopover.hidden = true;
    if (topicDockBtn) topicDockBtn.setAttribute("aria-expanded", "false");
  }

  function openTopicPopover() {
    closeRuntimePopover();
    if (chipsBar) {
      chipsBar.style.display = "";
      if (!chipsBar.children.length) renderChips();
    }
    if (topicPopover) topicPopover.hidden = false;
    if (topicDockBtn) topicDockBtn.setAttribute("aria-expanded", "true");
  }

  function closeRuntimePopover() {
    if (runtimePopover) runtimePopover.hidden = true;
    if (runtimeFilterBtn) runtimeFilterBtn.setAttribute("aria-expanded", "false");
  }

  function openRuntimePopover() {
    closeTopicPopover();
    if (runtimePopover) runtimePopover.hidden = false;
    if (runtimeFilterBtn) runtimeFilterBtn.setAttribute("aria-expanded", "true");
  }

  function closeRuntimeSheet() {
    if (runtimeSheet) runtimeSheet.hidden = true;
    if (runtimeSheetBackdrop) runtimeSheetBackdrop.hidden = true;
    if (mobileRuntimeBtn) mobileRuntimeBtn.setAttribute("aria-expanded", "false");
  }

  function openRuntimeSheet() {
    if (runtimeSheet) runtimeSheet.hidden = false;
    if (runtimeSheetBackdrop) runtimeSheetBackdrop.hidden = false;
    if (mobileRuntimeBtn) mobileRuntimeBtn.setAttribute("aria-expanded", "true");
  }

  if (topicDockBtn) {
    topicDockBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (topicPopover && !topicPopover.hidden) closeTopicPopover();
      else openTopicPopover();
    });
  }

  if (topicClearBtn) {
    topicClearBtn.addEventListener("click", () => {
      closeTopicPopover();
      setCategory("");
    });
  }

  if (dockShuffleBtn) {
    dockShuffleBtn.addEventListener("click", () => {
      dockShuffleBtn.classList.add("is-spinning");
      setTimeout(() => dockShuffleBtn.classList.remove("is-spinning"), 350);
      window.scrollTo({ top: 0, behavior: "smooth" });
      feedPage = 1;
      handleRoute();
    });
  }

  if (runtimeFilterBtn) {
    runtimeFilterBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (runtimePopover && !runtimePopover.hidden) closeRuntimePopover();
      else openRuntimePopover();
    });
  }

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (runtimePopover && !runtimePopover.hidden) {
      if (!runtimePopover.contains(target) && (!runtimeFilterBtn || !runtimeFilterBtn.contains(target))) {
        closeRuntimePopover();
      }
    }
    if (topicPopover && !topicPopover.hidden) {
      if (!topicPopover.contains(target) && (!topicDockBtn || !topicDockBtn.contains(target))) {
        closeTopicPopover();
      }
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (runtimePopover && !runtimePopover.hidden) closeRuntimePopover();
      if (topicPopover && !topicPopover.hidden) closeTopicPopover();
      if (runtimeSheet && !runtimeSheet.hidden) closeRuntimeSheet();
    }
  });

  function syncRuntimeUrl() {
    const url = new URL(window.location.href);
    const ordered = getOrderedRuntimeBuckets().map((b) => b.id);
    if (hasCustomRuntimeRange()) {
      url.searchParams.delete("dur");
      if (customRuntimeMin !== null) url.searchParams.set("min_dur", String(customRuntimeMin));
      else url.searchParams.delete("min_dur");
      if (customRuntimeMax !== null) url.searchParams.set("max_dur", String(customRuntimeMax));
      else url.searchParams.delete("max_dur");
    } else if (ordered.length > 0) {
      url.searchParams.set("dur", ordered.join(","));
      url.searchParams.delete("min_dur");
      url.searchParams.delete("max_dur");
    } else {
      url.searchParams.delete("dur");
      url.searchParams.delete("min_dur");
      url.searchParams.delete("max_dur");
    }
    const nextPath = `${url.pathname}${url.search}`;
    if (nextPath !== `${window.location.pathname}${window.location.search}`) {
      replaceAppState(nextPath);
    }
  }

  function buildFeedPath(basePath, catId) {
    const params = new URLSearchParams();
    if (catId) params.set("category", catId);
    if (hasCustomRuntimeRange()) {
      if (customRuntimeMin !== null) params.set("min_dur", String(customRuntimeMin));
      if (customRuntimeMax !== null) params.set("max_dur", String(customRuntimeMax));
    } else {
      const ordered = getOrderedRuntimeBuckets().map((b) => b.id);
      if (ordered.length > 0) params.set("dur", ordered.join(","));
    }
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  }

  function bindRuntimeSliderPair(minEl, maxEl) {
    if (!minEl || !maxEl) return;
    const onInput = (movedMin) => {
      let minV = parseInt(minEl.value, 10) || 0;
      let maxV = parseInt(maxEl.value, 10) || RUNTIME_SLIDER_MAX;
      if (minV > maxV - RUNTIME_SLIDER_STEP) {
        if (movedMin) {
          minV = Math.max(RUNTIME_SLIDER_MIN, maxV - RUNTIME_SLIDER_STEP);
          minEl.value = String(minV);
        } else {
          maxV = Math.min(RUNTIME_SLIDER_MAX, minV + RUNTIME_SLIDER_STEP);
          maxEl.value = String(maxV);
        }
      }
      currentRuntimeFilters.clear();
      customRuntimeMin = minV > RUNTIME_SLIDER_MIN ? minV * 60 : null;
      customRuntimeMax = maxV < RUNTIME_SLIDER_MAX ? maxV * 60 : null;
      syncRuntimeFilterUI();
    };
    const onChange = () => {
      syncRuntimeUrl();
      feedPage = 1;
      handleRoute();
    };
    minEl.addEventListener("input", () => onInput(true));
    maxEl.addEventListener("input", () => onInput(false));
    minEl.addEventListener("change", onChange);
    maxEl.addEventListener("change", onChange);
  }

  bindRuntimeSliderPair(runtimeSliderMin, runtimeSliderMax);
  bindRuntimeSliderPair(mobileRuntimeSliderMin, mobileRuntimeSliderMax);

  if (runtimeSaveBtn) {
    runtimeSaveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      saveCurrentCustomRuntimeRange();
    });
  }

  if (mobileRuntimeSaveBtn) {
    mobileRuntimeSaveBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      saveCurrentCustomRuntimeRange();
    });
  }

  renderSavedRuntimePills();

  if (runtimeClearBtn) {
    runtimeClearBtn.addEventListener("click", () => {
      toggleRuntimeBucket("");
      closeRuntimePopover();
      syncRuntimeUrl();
      feedPage = 1;
      handleRoute();
    });
  }

  document.querySelectorAll(".runtime-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      const val = chip.getAttribute("data-runtime") || "";
      toggleRuntimeBucket(val);
      closeRuntimePopover();
      syncRuntimeUrl();
      feedPage = 1;
      handleRoute();
    });
  });

  if (mobileRuntimeBtn) {
    mobileRuntimeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (runtimeSheet && !runtimeSheet.hidden) closeRuntimeSheet();
      else openRuntimeSheet();
    });
  }

  if (runtimeSheetBackdrop) runtimeSheetBackdrop.addEventListener("click", closeRuntimeSheet);
  if (closeRuntimeSheetBtn) closeRuntimeSheetBtn.addEventListener("click", closeRuntimeSheet);

  document.querySelectorAll(".runtime-sheet-opt").forEach((opt) => {
    opt.addEventListener("click", () => {
      const val = opt.getAttribute("data-runtime") || "";
      toggleRuntimeBucket(val);
      if (!val) closeRuntimeSheet();
      feedPage = 1;
      handleRoute();
    });
  });

  const btnDrawerTheme = document.getElementById("btn-drawer-theme");
  if (btnDrawerTheme && btnTheme) {
    btnDrawerTheme.addEventListener("click", () => {
      btnTheme.click();
    });
  }

  const chipScrollLeft = document.getElementById("chip-scroll-left");
  const chipScrollRight = document.getElementById("chip-scroll-right");
  const chipsWrapper = document.getElementById("chips-wrapper");

  function updateChipScrollButtons() {
    if (!chipsBar || !chipScrollLeft || !chipScrollRight) return;
    const scrollLeft = chipsBar.scrollLeft;
    const maxScroll = chipsBar.scrollWidth - chipsBar.clientWidth - 4;
    chipScrollLeft.style.display = scrollLeft > 10 ? "flex" : "none";
    chipScrollRight.style.display = scrollLeft < maxScroll ? "flex" : "none";
  }

  if (chipScrollLeft && chipScrollRight && chipsBar) {
    chipScrollLeft.addEventListener("click", () => {
      chipsBar.scrollBy({ left: -260, behavior: "smooth" });
    });
    chipScrollRight.addEventListener("click", () => {
      chipsBar.scrollBy({ left: 260, behavior: "smooth" });
    });
    chipsBar.addEventListener("scroll", updateChipScrollButtons);
    window.addEventListener("resize", updateChipScrollButtons);
  }

  // Render Topic Grid in Discovery Dock
  function renderChips() {
    const items = [
      { id: "", label: "All Topics" },
      ...categories.map((c) => ({ id: c.id, label: c.label, icon: c.icon })),
    ];

    const activeItem = items.find((item) => item.id === currentCategory);
    if (topicDockLabel) {
      topicDockLabel.textContent = activeItem ? activeItem.label : "All Topics";
    }
    if (topicDockBtn) {
      topicDockBtn.classList.toggle("has-filter", Boolean(currentCategory));
    }
    if (topicClearBtn) {
      topicClearBtn.hidden = !currentCategory;
    }

    if (!chipsBar) return;

    chipsBar.innerHTML = items
      .map((item) => {
        const active = currentCategory === item.id ? "active" : "";
        return `<button class="chip-btn ${active}" data-cat="${esc(item.id)}">${esc(item.label)}</button>`;
      })
      .join("");

    chipsBar.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.getAttribute("data-cat");
        closeTopicPopover();
        setCategory(cat);
      });
    });
  }

  // Render Dedicated Categories Directory View
  function renderCategoriesPage() {
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (watchView && !watchView.classList.contains("miniplayer-mode")) watchView.hidden = true;
    if (!appEl) return;
    appEl.hidden = false;

    const DOMAIN_GROUPS = [
      {
        title: "Sciences & Systems",
        slugs: ["coding-software-ai", "maths-engineering", "physics-chemistry-space", "biology-medicine", "tech-news-hardware", "automobiles-aviation"],
      },
      {
        title: "Humanities & World",
        slugs: ["video-essays", "history-mythology", "philosophy-psychology", "world-news-geopolitics", "business-law", "edutainment"],
      },
      {
        title: "Arts, Stories & Play",
        slugs: ["art-music-design", "anime-movies-books", "game-design-essays", "gaming-challenges", "comedy", "stand-up-performance", "creepy-horror-weird"],
      },
      {
        title: "Craft, Life & Curiosities",
        slugs: ["craft-restore", "food-and-drink", "travel-socioculture", "sports", "misc"],
      },
    ];

    const statsBySlug = new Map();
    const ensureStat = (slug) => {
      if (!statsBySlug.has(slug)) {
        statsBySlug.set(slug, {
          channelCount: 0,
          videoCount: 0,
          localVideoCount: 0,
          channels: [],
          thumbs: [],
          thumbChannels: new Set(),
        });
      }
      return statsBySlug.get(slug);
    };

    const allChannels = (cachedChannels && cachedChannels.length > 0)
      ? cachedChannels
      : ((typeof window !== "undefined" && Array.isArray(window.SUNTUBE_CHANNELS) && window.SUNTUBE_CHANNELS) || []);

    for (const ch of allChannels) {
      const slug = getCanonicalSlug(ch) || ch.categorySlug || "misc";
      const st = ensureStat(slug);
      st.channelCount += 1;
      const vCount = Number(ch.videoCount || 0);
      st.videoCount += vCount;
      const avatar = ch.avatar || (window.CHANNEL_AVATARS && (window.CHANNEL_AVATARS[ch.name] || window.CHANNEL_AVATARS[ch.id])) || "";
      if (ch.name) {
        st.channels.push({ name: ch.name, avatar, videoCount: vCount });
      }
    }

    for (const st of statsBySlug.values()) {
      st.channels.sort((a, b) => {
        const avDiff = (b.avatar ? 1 : 0) - (a.avatar ? 1 : 0);
        if (avDiff !== 0) return avDiff;
        return b.videoCount - a.videoCount;
      });
    }

    const videosList = (DATA && Array.isArray(DATA.videos)) ? DATA.videos : [];
    const fallbackThumbsBySlug = new Map();
    for (const v of videosList) {
      const slug = getCanonicalSlug(v) || "misc";
      const st = ensureStat(slug);
      st.localVideoCount += 1;
      const thumb = v.thumb || (v.id ? `https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/hqdefault.jpg` : "");
      if (!thumb) continue;
      if (st.thumbs.length < 3) {
        const chKey = (v.channel || "").toLowerCase().trim();
        if (!chKey || !st.thumbChannels.has(chKey)) {
          st.thumbs.push(thumb);
          if (chKey) st.thumbChannels.add(chKey);
        } else {
          if (!fallbackThumbsBySlug.has(slug)) fallbackThumbsBySlug.set(slug, []);
          if (fallbackThumbsBySlug.get(slug).length < 3) fallbackThumbsBySlug.get(slug).push(thumb);
        }
      }
    }
    for (const [slug, extras] of fallbackThumbsBySlug.entries()) {
      const st = ensureStat(slug);
      for (const thumb of extras) {
        if (st.thumbs.length >= 3) break;
        if (!st.thumbs.includes(thumb)) st.thumbs.push(thumb);
      }
    }

    const catById = new Map(categories.map((c) => [c.id, c]));
    const assigned = new Set();
    const groupsToRender = DOMAIN_GROUPS.map((g) => {
      const items = [];
      for (const slug of g.slugs) {
        if (catById.has(slug) && !assigned.has(slug)) {
          items.push(catById.get(slug));
          assigned.add(slug);
        }
      }
      return { title: g.title, items };
    });
    const unmapped = categories.filter((c) => !assigned.has(c.id));
    if (unmapped.length > 0) {
      groupsToRender[groupsToRender.length - 1].items.push(...unmapped);
    }

    const taste = computeUserTaste();
    const algo = state.algorithm || {};
    const boosts = algo.boosts || {};
    const mutes = algo.mutes || {};

    const FLAGSHIP_SLUGS = ["video-essays", "physics-chemistry-space", "history-mythology"];
    const scoredCats = categories
      .filter((c) => !mutes[c.id])
      .map((c) => ({
        cat: c,
        score: (taste.catTally[c.id] || 0) + (boosts[c.id] ? 3 : 0),
      }))
      .sort((a, b) => b.score - a.score);

    const hasPersonalTaste = scoredCats.some((x) => x.score > 0);
    const spotlightCats = [];
    const spotlightIds = new Set();

    if (hasPersonalTaste) {
      for (const x of scoredCats) {
        if (x.score <= 0 || spotlightCats.length >= 3) break;
        spotlightCats.push(x.cat);
        spotlightIds.add(x.cat.id);
      }
    }
    for (const slug of FLAGSHIP_SLUGS) {
      if (spotlightCats.length >= 3) break;
      const c = catById.get(slug);
      if (c && !spotlightIds.has(c.id) && !mutes[c.id]) {
        spotlightCats.push(c);
        spotlightIds.add(c.id);
      }
    }
    for (const c of categories) {
      if (spotlightCats.length >= 3) break;
      if (!spotlightIds.has(c.id)) {
        spotlightCats.push(c);
        spotlightIds.add(c.id);
      }
    }

    const renderAvatarRow = (channels, maxAvatars = 4, maxNames = 2) => {
      if (!channels || channels.length === 0) return "";
      const withAvatars = channels.filter((ch) => ch.avatar).slice(0, maxAvatars);
      const names = channels.slice(0, maxNames).map((ch) => esc(ch.name)).join(", ");
      const avatarsHtml = withAvatars.length
        ? `<div class="cat-avatar-stack">${withAvatars.map((ch) => `<img src="${esc(ch.avatar)}" alt="${esc(ch.name)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none'" />`).join("")}</div>`
        : "";
      return `
        <div class="cat-avatar-row">
          ${avatarsHtml}
          <span class="cat-creator-names">${names}</span>
        </div>
      `;
    };

    const totalChannels = allChannels.length;

    const spotlightHtml = spotlightCats.length ? `
      <section class="cat-spotlight-section">
        <div class="cat-section-heading">
          <div>
            <span class="cat-section-eyebrow">${hasPersonalTaste ? "Personalized" : "Featured"}</span>
            <h3>${hasPersonalTaste ? "Your Top Disciplines" : "Editorial Spotlight"}</h3>
          </div>
          <p class="cat-section-sub">${hasPersonalTaste ? "Based on your watch history, likes, notes, and boosts" : "Flagship disciplines to start exploring"}</p>
        </div>
        <div class="cat-spotlight-bento">
          ${spotlightCats.map((c, idx) => {
            const st = statsBySlug.get(c.id) || { channelCount: 0, videoCount: 0, localVideoCount: 0, channels: [], thumbs: [] };
            const vidCount = st.videoCount || st.localVideoCount;
            const heroThumb = st.thumbs[0] || "";
            const badgeText = boosts[c.id] ? "Boosted" : (hasPersonalTaste && (taste.catTally[c.id] || 0) > 0 ? "Top Pick" : "Spotlight");
            return `
              <a href="/?category=${encodeURIComponent(c.id)}" class="cat-spotlight-card${idx === 0 ? " cat-spotlight-card--lead" : ""}" data-cat="${esc(c.id)}">
                <div class="cat-spotlight-bg">
                  ${heroThumb ? `<img src="${esc(heroThumb)}" alt="" loading="lazy" referrerpolicy="no-referrer" />` : ""}
                  <div class="cat-spotlight-scrim"></div>
                </div>
                <div class="cat-spotlight-content">
                  <div class="cat-spotlight-top">
                    <span class="cat-spotlight-badge">${badgeText}</span>
                    <span class="cat-spotlight-arrow" aria-hidden="true">→</span>
                  </div>
                  <div class="cat-spotlight-bottom">
                    <h4>${esc(c.label)}</h4>
                    <div class="cat-spotlight-meta">${st.channelCount} channels · ${vidCount.toLocaleString()} videos</div>
                    ${renderAvatarRow(st.channels, 4, 2)}
                  </div>
                </div>
              </a>
            `;
          }).join("")}
        </div>
      </section>
    ` : "";

    const domainsHtml = groupsToRender
      .filter((g) => g.items.length > 0)
      .map((g) => `
        <section class="cat-domain-section">
          <div class="cat-domain-header">
            <h3>${esc(g.title)}</h3>
            <div class="cat-domain-rule"></div>
            <span class="cat-domain-count">${g.items.length}</span>
          </div>
          <div class="categories-cards-grid">
            ${g.items.map((c) => {
              const st = statsBySlug.get(c.id) || { channelCount: 0, videoCount: 0, localVideoCount: 0, channels: [], thumbs: [] };
              const vidCount = st.videoCount || st.localVideoCount;
              const isBoosted = Boolean(boosts[c.id]);
              const isMuted = Boolean(mutes[c.id]);
              const thumbs = st.thumbs;
              const mosaicCls = thumbs.length >= 3 ? "cat-mosaic" : (thumbs.length === 2 ? "cat-mosaic cat-mosaic--two" : "cat-mosaic cat-mosaic--single");
              const statusPill = isBoosted
                ? `<span class="cat-status-pill is-boosted">Boosted</span>`
                : (isMuted ? `<span class="cat-status-pill is-muted">Muted</span>` : "");
              return `
                <a href="/?category=${encodeURIComponent(c.id)}" class="category-card${isBoosted ? " is-boosted" : ""}${isMuted ? " is-muted" : ""}" data-cat="${esc(c.id)}">
                  <div class="cat-card-visual">
                    <div class="${mosaicCls}">
                      ${thumbs.slice(0, 3).map((t) => `<img src="${esc(t)}" alt="" loading="lazy" referrerpolicy="no-referrer" />`).join("")}
                    </div>
                    <div class="cat-card-visual-scrim"></div>
                    ${statusPill}
                  </div>
                  <div class="cat-card-body">
                    <h3>${esc(c.label)}</h3>
                    <div class="cat-card-meta">${st.channelCount} channels · ${vidCount.toLocaleString()} videos</div>
                    ${renderAvatarRow(st.channels, 4, 2)}
                  </div>
                </a>
              `;
            }).join("")}
          </div>
        </section>
      `).join("");

    appEl.innerHTML = `
      <div class="categories-directory-view">
        <div class="categories-dir-header">
          <h2>Explore Categories</h2>
          <p>${categories.length} disciplines${totalChannels ? ` · ${totalChannels.toLocaleString()} curated channels` : ""} across science, cinema, philosophy, and craft.</p>
        </div>
        ${spotlightHtml}
        ${domainsHtml}
      </div>
    `;
  }

  // Channels Directory State & Helpers
  let cachedChannels = (typeof window !== "undefined" && window.SUNTUBE_CHANNELS) || null;
  async function getChannelsList() {
    if (cachedChannels && cachedChannels.length > 0) return cachedChannels;
    if (typeof window !== "undefined" && window.SUNTUBE_CHANNELS && window.SUNTUBE_CHANNELS.length > 0) {
      cachedChannels = window.SUNTUBE_CHANNELS;
      return cachedChannels;
    }
    try {
      const res = await fetch("/api/channels");
      if (res.ok) {
        const data = await res.json();
        cachedChannels = data.channels || [];
        return cachedChannels;
      }
    } catch (err) {}
    return [];
  }

  // Render Dedicated Channels Directory View
  const channelsDirState = { search: "", cat: "", sort: "added" };

  async function renderChannelsPage() {
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (watchView && !watchView.classList.contains("miniplayer-mode")) watchView.hidden = true;
    if (!appEl) return;
    appEl.hidden = false;

    const allChannels = (await Promise.all([getChannelsList(), ensureAvatarsLoaded()]))[0];

    function getFilteredChannels() {
      let list = allChannels.slice();
      if (channelsDirState.cat) {
        list = list.filter((ch) => getCanonicalSlug(ch) === channelsDirState.cat || ch.categorySlug === channelsDirState.cat || ch.category === channelsDirState.cat);
      }
      if (channelsDirState.search) {
        const q = channelsDirState.search.toLowerCase().trim();
        list = list.filter((ch) =>
          (ch.name && ch.name.toLowerCase().includes(q)) ||
          (ch.handle && ch.handle.toLowerCase().includes(q)) ||
          (ch.category && ch.category.toLowerCase().includes(q))
        );
      }
      if (channelsDirState.sort === "added") {
        // Sort strictly by when the channel was added into FMHYTube (newest additions first)
        list.sort((a, b) => (b.addedOrder || b.firstRowid || 0) - (a.addedOrder || a.firstRowid || 0));
      } else if (channelsDirState.sort === "oldest") {
        // Original roster additions first
        list.sort((a, b) => (a.addedOrder || a.firstRowid || 0) - (b.addedOrder || b.firstRowid || 0));
      } else if (channelsDirState.sort === "videos") {
        list.sort((a, b) => (b.videoCount || 0) - (a.videoCount || 0));
      } else if (channelsDirState.sort === "az") {
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      } else if (channelsDirState.sort === "za") {
        list.sort((a, b) => (b.name || "").localeCompare(a.name || ""));
      }
      return list;
    }

    function renderCards() {
      const container = document.getElementById("channels-cards-grid");
      const countEl = document.getElementById("channels-count-display");
      if (!container) return;

      const filtered = getFilteredChannels();
      if (countEl) countEl.textContent = `${filtered.length} ${filtered.length === 1 ? "channel" : "channels"}`;

      if (filtered.length === 0) {
        container.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--yt-text-secondary);">
            <p style="font-size: 16px; margin-bottom: 8px;">No channels found matching your filters.</p>
            <p style="font-size: 13px;">Try clearing your search term or selecting a different discipline.</p>
          </div>
        `;
        return;
      }

      container.innerHTML = filtered.map((ch) => {
        const avatar = ch.avatar;
        const initial = (ch.name || "C").charAt(0).toUpperCase();
        const avatarHtml = avatar
          ? `<img class="channel-card-avatar" src="${esc(avatar)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
             <div class="channel-card-avatar-fallback" style="display:none;">${esc(initial)}</div>`
          : `<div class="channel-card-avatar-fallback">${esc(initial)}</div>`;

        const isNewWave = ch.dateAdded && ch.dateAdded >= "2026-11-13";
        const isFmhyBrand = document.documentElement.classList.contains("brand-fmhy");
        const activeBrandName = isFmhyBrand ? "fmhytube" : "suntube";
        const addedBadgeHtml = ch.dateLabel
          ? `<span class="channel-card-added-badge ${isNewWave ? "recent-wave" : ""}" title="Added to ${activeBrandName} on ${esc(ch.dateAdded)}">Added ${esc(ch.dateLabel)}</span>`
          : "";

        return `
          <a href="/channel/${encodeURIComponent(ch.name)}" class="channel-card" data-action="channel" data-channel="${esc(ch.name)}">
            ${avatarHtml}
            <div class="channel-card-body">
              <div class="channel-card-name-row">
                <span class="channel-card-name" title="${esc(ch.name)}">${esc(ch.name)}</span>
                <svg class="verified-icon" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"></path></svg>
              </div>
              ${ch.handle ? `<div class="channel-card-handle">${esc(ch.handle)}</div>` : ""}
              <div class="channel-card-meta-row">
                ${ch.category ? `<span class="channel-card-category">${esc(ch.category)}</span>` : ""}
                <span class="channel-card-count">${Number(ch.videoCount || 0).toLocaleString()} videos</span>
                ${addedBadgeHtml}
              </div>
            </div>
          </a>
        `;
      }).join("");
    }

    // Render Shell
    appEl.innerHTML = `
      <div class="channels-directory-view">
        <div class="channels-dir-header">
          <h2>Curated Channels Directory</h2>
          <p>Browse 760+ vetted educational, craft, and cultural creators across 24 disciplines.</p>
        </div>
        <div class="channels-toolbar">
          <div class="channels-search-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="text" id="channels-search-input" class="channels-search-input" placeholder="Search channels by name, handle (@...)..." />
          </div>
          <select id="channels-cat-select" class="channels-select" aria-label="Filter by discipline">
            <option value="">All Disciplines</option>
            ${categories.map((c) => `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join("")}
          </select>
          <select id="channels-sort-select" class="channels-select" aria-label="Sort channels">
            <option value="added">Recently Added</option>
            <option value="oldest">Original Roster First</option>
            <option value="videos">Most Videos</option>
            <option value="az">Name (A → Z)</option>
            <option value="za">Name (Z → A)</option>
          </select>
          <span id="channels-count-display" class="channels-count-badge">${allChannels.length} channels</span>
        </div>
        <div id="channels-cards-grid" class="channels-cards-grid"></div>
      </div>
    `;

    const searchInputEl = document.getElementById("channels-search-input");
    const catSelectEl = document.getElementById("channels-cat-select");
    const sortSelectEl = document.getElementById("channels-sort-select");

    if (searchInputEl) {
      searchInputEl.value = channelsDirState.search;
      searchInputEl.addEventListener("input", (e) => {
        channelsDirState.search = e.target.value;
        renderCards();
      });
    }
    if (catSelectEl) {
      catSelectEl.value = channelsDirState.cat;
      catSelectEl.addEventListener("change", (e) => {
        channelsDirState.cat = e.target.value;
        renderCards();
      });
    }
    if (sortSelectEl) {
      sortSelectEl.value = channelsDirState.sort;
      sortSelectEl.addEventListener("change", (e) => {
        channelsDirState.sort = e.target.value;
        renderCards();
      });
    }

    renderCards();
  }

  // Dedicated Channel Page (Video Feed + Header)
  let channelFeedPage = 1;
  let channelFeedLoading = false;
  let channelFeedHasMore = false;
  let currentActiveChannel = "";

  async function renderChannelPage(channelName) {
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (watchView && !watchView.classList.contains("miniplayer-mode")) watchView.hidden = true;
    if (!appEl) return;
    appEl.hidden = false;

    currentActiveChannel = channelName;
    channelFeedPage = 1;
    channelFeedLoading = false;
    channelFeedHasMore = false;

    const allChannels = (await Promise.all([getChannelsList(), ensureAvatarsLoaded()]))[0];
    const cleanTarget = channelName.toLowerCase().trim();
    const chMeta = allChannels.find((c) =>
      (c.name && c.name.toLowerCase() === cleanTarget) ||
      (c.handle && c.handle.toLowerCase() === cleanTarget) ||
      (c.id && c.id === channelName)
    ) || {
      name: channelName,
      handle: channelName.startsWith("@") ? channelName : "",
      category: "",
      videoCount: 0,
      avatar: (window.CHANNEL_AVATARS && (window.CHANNEL_AVATARS[channelName] || window.CHANNEL_AVATARS[cleanTarget])) || ""
    };

    const displayName = chMeta.name || channelName;
    const initial = displayName.charAt(0).toUpperCase();
    const avatar = chMeta.avatar || (window.CHANNEL_AVATARS && window.CHANNEL_AVATARS[displayName]) || "";
    const avatarHtml = avatar
      ? `<img class="channel-hero-avatar" src="${esc(avatar)}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
         <div class="channel-hero-avatar-fallback" style="display:none;">${esc(initial)}</div>`
      : `<div class="channel-hero-avatar-fallback">${esc(initial)}</div>`;

    const ytUrl = chMeta.handle
      ? `https://www.youtube.com/${encodeURIComponent(chMeta.handle)}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(displayName)}`;

    appEl.innerHTML = `
      <div class="channel-page-view">
        <div class="channel-hero-banner">
          <div class="channel-hero-left">
            ${avatarHtml}
            <div class="channel-hero-info">
              <h1>
                <span>${esc(displayName)}</span>
                <svg class="verified-icon" viewBox="0 0 24 24"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"></path></svg>
              </h1>
              ${chMeta.handle ? `<div class="channel-hero-handle">${esc(chMeta.handle)}</div>` : ""}
              <div class="channel-hero-tags">
                ${chMeta.category ? `<span class="channel-card-category">${esc(chMeta.category)}</span>` : ""}
                ${chMeta.videoCount ? `<span>• ${Number(chMeta.videoCount).toLocaleString()} curated videos</span>` : ""}
              </div>
            </div>
          </div>
          <div class="channel-hero-actions">
            <button type="button" class="channel-back-btn" id="channel-back-btn">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>
              <span>Back</span>
            </button>
            <a href="${esc(ytUrl)}" target="_blank" rel="noopener noreferrer" class="channel-yt-link-btn" title="View channel on YouTube">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
              <span>YouTube</span>
            </a>
            <button type="button" class="channel-report-btn" id="channel-report-btn" title="Report this channel">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path>
                <line x1="4" y1="22" x2="4" y2="15"></line>
              </svg>
              <span>Report</span>
            </button>
          </div>
        </div>

        <div id="channel-videos-grid" class="video-grid">
          <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--yt-text-secondary);">
            Loading videos from ${esc(displayName)}...
          </div>
        </div>
        <div id="channel-load-more" style="text-align: center; padding: 24px 0; display: none;">
          <button type="button" class="btn-secondary" id="btn-channel-load-more">Load More Videos</button>
        </div>
      </div>
    `;

    const backBtn = document.getElementById("channel-back-btn");
    if (backBtn) {
      backBtn.onclick = () => {
        if (currentHistoryIdx > 0) {
          window.history.back();
        } else {
          navigateToPath(lastPreChannelPath || "/channels");
        }
      };
    }

    const chReportBtn = document.getElementById("channel-report-btn");
    if (chReportBtn) {
      chReportBtn.onclick = () => {
        openReportModal({
          type: "channel",
          targetTitle: displayName,
          targetId: chMeta.handle || chMeta.id || displayName,
          targetUrl: ytUrl,
          channel: displayName,
        });
      };
    }

    await loadChannelVideos(displayName, 1);
  }

  async function loadChannelVideos(channelName, page = 1) {
    if (channelFeedLoading) return;
    channelFeedLoading = true;
    const grid = document.getElementById("channel-videos-grid");
    const loadMoreContainer = document.getElementById("channel-load-more");
    const loadMoreBtn = document.getElementById("btn-channel-load-more");

    try {
      const res = await fetch(`/api/feed?channel=${encodeURIComponent(channelName)}&page=${page}&limit=36`);
      if (!res.ok) throw new Error("Failed to load channel videos");
      const data = await res.json();
      const dismissedSet = new Set(state.dismissed || []);
      const items = (data.items || []).filter((v) => v && !dismissedSet.has(v.id));
      channelFeedHasMore = Boolean(data.hasMore);

      if (page === 1) {
        if (items.length === 0) {
          if (grid) {
            grid.innerHTML = `
              <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--yt-text-secondary);">
                <p style="font-size: 16px; margin-bottom: 8px;">No videos found for this channel in the current index.</p>
              </div>
            `;
          }
          if (loadMoreContainer) loadMoreContainer.style.display = "none";
          return;
        }
        if (grid) grid.innerHTML = items.map(renderVideoCard).join("");
      } else {
        if (grid) grid.insertAdjacentHTML("beforeend", items.map(renderVideoCard).join(""));
      }

      // Cache videos into loadedVideosMap for immediate modal opening
      for (const v of items) {
        if (v && v.id) loadedVideosMap.set(v.id, v);
      }

      if (loadMoreContainer) {
        loadMoreContainer.style.display = channelFeedHasMore ? "block" : "none";
      }
      if (loadMoreBtn) {
        loadMoreBtn.onclick = () => {
          channelFeedPage++;
          loadChannelVideos(channelName, channelFeedPage);
        };
      }
    } catch (err) {
      if (page === 1 && grid) {
        grid.innerHTML = `
          <div style="grid-column: 1 / -1; text-align: center; padding: 60px 20px; color: var(--yt-text-secondary);">
            <p style="font-size: 16px; color: var(--sun); margin-bottom: 8px;">Error loading channel videos</p>
            <p style="font-size: 13px;">${esc(err.message)}</p>
          </div>
        `;
      }
    } finally {
      channelFeedLoading = false;
    }
  }

  function setCategory(catId) {
    window.scrollTo({ top: 0, behavior: "smooth" });
    currentCategory = catId;
    const catObj = (categories || []).find((c) => c.id === catId);
    const catLabel = catObj ? catObj.label : "All";
    if (partyState && partyState.inParty && partyState.roomId) {
      navigateToPath(buildFeedPath(`/party/${partyState.roomId}`, catId));
      sendParty({
        type: "party:feed_filter",
        roomId: partyState.roomId,
        category: catId,
        categoryLabel: catLabel,
      });
    } else {
      navigateToPath(buildFeedPath("/", catId));
    }
    renderChips();
    if (partyState && partyState.inParty) renderPartyShelf();
  }

  // Persistent DeArrow title cache
  const dearrowTitleCache = new Map();
  try {
    const savedTitles = JSON.parse(localStorage.getItem("dearrow_titles") || "{}");
    for (const [k, val] of Object.entries(savedTitles)) {
      dearrowTitleCache.set(k, val);
    }
  } catch (_) {}

  // DeArrow is opt-in (Settings > Features); when off, no DeArrow request is made.
  function thumbSrc(id, fallback) {
    return state.settings.deArrow
      ? `https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=${id}`
      : fallback;
  }
  function cachedDeArrowTitle(id) {
    return state.settings.deArrow ? dearrowTitleCache.get(id) : null;
  }

  // Return YouTube Dislike: community estimate of the dislike count YouTube hides.
  // Opt-out in Settings > Features; when off, no request is made.
  function setReturnDislikeVisible(show) {
    const box = document.getElementById("watch-ryd");
    if (box) box.hidden = !show;
  }

  // Session cache: toggling the switch or re-opening a video does not refetch.
  const rydCache = new Map();
  const isCount = (x) => typeof x === "number" && Number.isFinite(x) && x >= 0;

  async function loadReturnDislike(v) {
    setReturnDislikeVisible(false);
    if (!state.settings.returnDislike || !v || !v.id) return;
    let counts = rydCache.get(v.id);
    if (!counts) {
      try {
        const res = await fetch(`https://returnyoutubedislikeapi.com/votes?videoId=${encodeURIComponent(v.id)}`);
        if (!res.ok) return;
        const data = await res.json();
        const likes = data ? data.likes : undefined;
        const dislikes = data ? data.dislikes : undefined;
        if (!isCount(likes) || !isCount(dislikes) || likes + dislikes <= 0) return;
        counts = { likes: Math.round(likes), dislikes: Math.round(dislikes) };
        rydCache.set(v.id, counts);
      } catch (_) {
        return;
      }
    }
    if (!state.settings.returnDislike || !currentWatchVideo || currentWatchVideo.id !== v.id) return;
    const box = document.getElementById("watch-ryd");
    const likesEl = document.getElementById("watch-ryd-likes");
    const dislikesEl = document.getElementById("watch-ryd-dislikes");
    if (!box || !likesEl || !dislikesEl) return;
    likesEl.textContent = formatCount(counts.likes);
    dislikesEl.textContent = formatCount(counts.dislikes);
    box.setAttribute("aria-label", `${counts.likes.toLocaleString()} estimated likes and ${counts.dislikes.toLocaleString()} estimated dislikes`);
    setReturnDislikeVisible(true);
  }

  // DeArrow title for the video on the watch page (no-op when DeArrow is off).
  function loadDeArrowWatchTitle(v) {
    if (!state.settings.deArrow || !v || !v.id) return;
    fetch(`https://sponsor.ajay.app/api/branding?videoID=${encodeURIComponent(v.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((branding) => {
        if (!state.settings.deArrow || !currentWatchVideo || currentWatchVideo.id !== v.id) return;
        if (!branding || !Array.isArray(branding.titles) || branding.titles.length === 0) return;
        const topTitle = branding.titles.find((t) => t.votes >= 0 && !t.original) || branding.titles[0];
        if (topTitle && topTitle.title && topTitle.title !== v.title) {
          const titleEl = document.getElementById("watch-title");
          const miniTitle = document.getElementById("miniplayer-title");
          if (titleEl) {
            titleEl.textContent = topTitle.title;
            titleEl.setAttribute("title", `DeArrow: "${topTitle.title}" (Original: "${v.title}")`);
          }
          if (miniTitle) miniTitle.textContent = topTitle.title;
          if (crumbTitle) crumbTitle.textContent = topTitle.title;
        }
      })
      .catch(() => {});
  }

  function hydrateDeArrowTitles(container = document) {
    if (!container || !state.settings.deArrow) return;
    const cards = container.querySelectorAll(".video-card[data-id], .related-card[data-id]");
    const toFetch = [];
    cards.forEach((card) => {
      const id = card.getAttribute("data-id");
      if (!id || dearrowTitleCache.has(id)) {
        if (id && dearrowTitleCache.get(id)) {
          const titleEl = card.querySelector(".card-title, .related-title");
          if (titleEl && titleEl.textContent !== dearrowTitleCache.get(id)) {
            const orig = titleEl.getAttribute("data-orig-title") || titleEl.textContent;
            titleEl.setAttribute("data-orig-title", orig);
            titleEl.textContent = dearrowTitleCache.get(id);
            titleEl.setAttribute("title", `DeArrow: "${dearrowTitleCache.get(id)}" (Original: "${orig}")`);
          }
        }
        return;
      }
      toFetch.push({ id, card });
    });

    if (!toFetch.length) return;

    let idx = 0;
    function processBatch() {
      const batch = toFetch.slice(idx, idx + 6);
      idx += 6;
      if (!batch.length || !state.settings.deArrow) return;

      Promise.all(
        batch.map(({ id, card }) => {
          return fetch(`https://sponsor.ajay.app/api/branding?videoID=${encodeURIComponent(id)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((data) => {
              if (!state.settings.deArrow) return;
              if (!data || !Array.isArray(data.titles) || !data.titles.length) {
                dearrowTitleCache.set(id, null);
                return;
              }
              const top = data.titles.find((t) => t.votes >= 0 && !t.original) || data.titles[0];
              if (top && top.title) {
                dearrowTitleCache.set(id, top.title);
                const titleEl = card.querySelector(".card-title, .related-title");
                if (titleEl) {
                  const orig = titleEl.getAttribute("data-orig-title") || titleEl.textContent;
                  titleEl.setAttribute("data-orig-title", orig);
                  titleEl.textContent = top.title;
                  titleEl.setAttribute("title", `DeArrow: "${top.title}" (Original: "${orig}")`);
                }
              } else {
                dearrowTitleCache.set(id, null);
              }
            })
            .catch(() => {});
        })
      ).then(() => {
        try {
          const exportObj = {};
          let count = 0;
          for (const [k, val] of dearrowTitleCache.entries()) {
            if (val && count++ < 400) exportObj[k] = val;
          }
          localStorage.setItem("dearrow_titles", JSON.stringify(exportObj));
        } catch (_) {}

        if (idx < toFetch.length) {
          setTimeout(processBatch, 120);
        }
      });
    }

    processBatch();
  }

  // Build authentic YouTube Video Card
  function videoHref(id, startSec) {
    const base = `/v/${encodeURIComponent(id)}`;
    return startSec && startSec > 0 ? `${base}?t=${Math.floor(startSec)}` : base;
  }

  function renderVideoCard(v, idx = 99) {
    const liked = (state.likes || []).includes(v.id);
    const saved = (state.later || []).includes(v.id);
    const inPlaylist = window.SuntubePlaylists ? window.SuntubePlaylists.isVideoInAnyPlaylist(v.id) : false;
    const durationLabel = v.duration ? formatDuration(v.duration) : "";
    const rawPub = v.published ? String(v.published) : "";
    const isSyntheticBulkDate = rawPub.startsWith("2026-11-02");
    const pubYear = !isSyntheticBulkDate && rawPub ? new Date(rawPub).getFullYear() : null;
    const yearStr = pubYear && pubYear >= 2005 && pubYear <= 2030 ? String(pubYear) : "";

    const resolvedAvatar = v.channelAvatar || v.channel_avatar || (window.CHANNEL_AVATARS && (window.CHANNEL_AVATARS[v.channel_id] || window.CHANNEL_AVATARS[v.channel] || window.CHANNEL_AVATARS[v.channel_handle]));
    const avatarHtml = resolvedAvatar
      ? `<img class="channel-avatar" src="${esc(resolvedAvatar)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
         <div class="channel-avatar-fallback" style="display:none;">${esc(v.channel.charAt(0))}</div>`
      : `<div class="channel-avatar-fallback">${esc(v.channel.charAt(0))}</div>`;

    const prog = state.progress && state.progress[v.id];
    let progressBarHtml = "";
    if (prog && prog.seconds > 10) {
      const dur = v.duration || prog.duration || 0;
      if (dur > 0) {
        const pct = Math.min(100, Math.max(2, Math.round((prog.seconds / dur) * 100)));
        progressBarHtml = `<div class="card-progress-bar"><div class="card-progress-fill" style="width: ${pct}%;"></div></div>`;
      }
    }

    const inParty = typeof partyState !== "undefined" && partyState && partyState.inParty;
    const vVotes = (inParty && partyState.votes && partyState.votes[v.id]?.votes) || [];
    const voteCount = vVotes.length;
    const hasVoted = inParty && vVotes.includes(partyState.userId);

    const votePillHtml = (inParty && voteCount > 0)
      ? `<div class="card-party-vote-pill ${hasVoted ? "is-me" : ""}" data-action="party-vote" data-id="${esc(v.id)}" data-title="${esc(v.title)}" title="${voteCount} vote${voteCount > 1 ? "s" : ""}">
          <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
          <span>${voteCount}</span>
        </div>`
      : "";

    const partyQuickBtnHtml = inParty
      ? `<button class="quick-btn card-party-vote-btn ${hasVoted ? "active" : ""}" data-action="party-vote" data-id="${esc(v.id)}" data-title="${esc(v.title)}" title="${hasVoted ? "Remove vote" : "Suggest / Vote for Party"}">
          <svg viewBox="0 0 24 24" width="13" height="13" fill="${hasVoted ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
          </svg>
        </button>`
      : "";

    return `
      <article class="video-card" data-id="${esc(v.id)}">
        <div class="card-thumb-wrap">
          <a class="card-thumb-link" href="${videoHref(v.id)}" data-action="watch" data-id="${esc(v.id)}" aria-label="${esc(v.title)}">
            <img
              class="card-thumb"
              src="${esc(thumbSrc(v.id, v.thumb || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`))}"
              alt="${esc(v.title)}"
              loading="${idx < 4 ? "eager" : "lazy"}"
              ${idx < 4 ? "fetchpriority=\"high\"" : ""}
              decoding="async"
              onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(v.thumb || `https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg`)}';}else{this.onerror=null;this.src='https://i.ytimg.com/vi/${esc(v.id)}/hqdefault.jpg';}"
            />
            ${durationLabel ? `<span class="card-duration-badge">${esc(durationLabel)}</span>` : ""}
            ${progressBarHtml}
            ${votePillHtml}
          </a>
          
          <div class="card-quick-actions">
            ${partyQuickBtnHtml}
            <button class="quick-btn ${liked ? "active" : ""}" data-action="like" data-id="${esc(
      v.id
    )}" title="Like video">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
            </button>
            <button class="quick-btn ${saved ? "active" : ""}" data-action="later" data-id="${esc(
      v.id
    )}" title="${saved ? "In Watch Later" : "Watch later"}">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor">
                ${saved
                  ? `<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/>`
                  : `<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>`}
              </svg>
            </button>
            <button class="quick-btn ${inPlaylist ? "active" : ""}" data-action="playlist-popover" data-id="${esc(
      v.id
    )}" title="${inPlaylist ? "Saved in playlist" : "Save to playlist"}">
              ${window.SuntubePlaylists
                ? (inPlaylist ? window.SuntubePlaylists.SAVE_CHECK_SVG : window.SuntubePlaylists.SAVE_BADGE_SVG)
                : ""}
            </button>
            <button class="quick-btn" data-action="copy-link" data-id="${esc(v.id)}" title="Copy video link" aria-label="Copy video link">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            </button>
            <button class="quick-btn" data-action="dismiss" data-id="${esc(v.id)}" title="Not interested">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
            </button>
          </div>
        </div>

        <div class="card-info">
          <div class="card-avatar-wrap" data-action="channel" data-channel="${esc(v.channel)}" title="${esc(v.channel)}">
            ${avatarHtml}
          </div>
          <div class="card-meta">
            <a class="card-title" href="${videoHref(v.id)}" data-action="watch" data-id="${esc(v.id)}" data-orig-title="${esc(v.title)}" title="${cachedDeArrowTitle(v.id) ? `DeArrow: "${esc(cachedDeArrowTitle(v.id))}" (Original: "${esc(v.title)}")` : esc(v.title)}">
              ${esc(cachedDeArrowTitle(v.id) || v.title)}
            </a>
            <div class="card-channel-name" data-action="channel" data-channel="${esc(v.channel)}" title="${esc(v.channel)}">
              <span>${esc(v.channel)}</span>${yearStr ? `<span class="card-meta-sep">·</span><span class="card-upload-year">${esc(yearStr)}</span>` : ""}
            </div>
          </div>
        </div>
      </article>`;
  }

  function buildFeedShelvesHtml() {
    const isContinueCollapsed = !!(state.collapsedShelves && state.collapsedShelves.continue);
    const isLaterCollapsed = !!(state.collapsedShelves && state.collapsedShelves.later);

    // 1. Continue Watching shelf
    let continueShelfHtml = "";
    const progList = Object.values(state.progress || {})
      .filter((p) => p && p.id && !p.completed && p.seconds > 10)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    if (progList.length > 0) {
      continueShelfHtml = `
        <section class="feed-shelf-section continue-watching-section ${isContinueCollapsed ? "is-collapsed" : ""}" id="shelf-continue">
          <div class="feed-shelf-header continue-watching-header">
            <button type="button" class="feed-shelf-title-btn" data-toggle-shelf="continue" title="${isContinueCollapsed ? "Expand Continue Watching" : "Collapse Continue Watching"}">
              <span class="shelf-chevron">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </span>
              <svg class="shelf-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              <span class="shelf-heading">Continue Watching</span>
              <span class="shelf-count-badge">${progList.length}</span>
            </button>
            <div class="feed-shelf-actions">
              <button type="button" class="btn-micro" id="btn-clear-continue" title="Clear continue watching history">Clear</button>
            </div>
          </div>
          <div class="feed-shelf-body">
            <div class="continue-watching-grid">
              ${progList.slice(0, 5).map((item) => {
                const dur = item.duration || 0;
                const pct = dur > 0 ? Math.min(100, Math.max(3, Math.round((item.seconds / dur) * 100))) : 50;
                return `
                  <article class="continue-card">
                    <button type="button" class="continue-card-dismiss" data-action="dismiss-continue" data-id="${esc(item.id)}" title="Remove from Continue Watching">
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                    </button>
                    <a class="continue-card-link" href="${videoHref(item.id, item.seconds)}" data-action="watch" data-id="${esc(item.id)}" data-start="${Math.floor(item.seconds)}">
                      <div class="continue-card-thumb-wrap">
                        <img class="continue-card-thumb" src="${esc(item.thumb || `https://i.ytimg.com/vi/${esc(item.id)}/hqdefault.jpg`)}" alt="${esc(item.title)}" loading="lazy" />
                        <div class="card-progress-bar"><div class="card-progress-fill" style="width: ${pct}%;"></div></div>
                      </div>
                      <div class="continue-card-info">
                        <div class="continue-card-title" title="${esc(item.title)}">${esc(item.title)}</div>
                        <div class="continue-card-meta">
                          <span>${esc(item.channel || "Curated Channel")}</span>
                          <span class="continue-resume-time">Resume from ${formatTimestamp(item.seconds)}</span>
                        </div>
                      </div>
                    </a>
                  </article>
                `;
              }).join("")}
            </div>
          </div>
        </section>
      `;
    }

    // 2. Watch Later shelf
    let laterShelfHtml = "";
    const laterIds = (state.later || []).filter(Boolean);
    if (laterIds.length > 0) {
      const reversedIds = laterIds.slice().reverse();
      const laterItems = reversedIds.slice(0, 4).map((id) => {
        const v = loadedVideosMap.get(id) || (engine && engine.byId && engine.byId.get(id)) || (state.laterCache && state.laterCache[id]);
        if (v) return v;
        return {
          id,
          title: "Saved Video",
          channel: "Curated Channel",
          thumb: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
          duration: 0,
        };
      });

      laterShelfHtml = `
        <section class="feed-shelf-section watch-later-shelf-section ${isLaterCollapsed ? "is-collapsed" : ""}" id="shelf-later">
          <div class="feed-shelf-header continue-watching-header">
            <button type="button" class="feed-shelf-title-btn" data-toggle-shelf="later" title="${isLaterCollapsed ? "Expand Watch Later" : "Collapse Watch Later"}">
              <span class="shelf-chevron">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </span>
              <svg class="shelf-icon" viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm4.2 14.2L11 13V7h1.5v5.2l4.5 2.7-.8 1.3z"></path>
              </svg>
              <span class="shelf-heading">Watch Later</span>
              <span class="shelf-count-badge shelf-badge">${laterIds.length}</span>
            </button>
            <div class="feed-shelf-actions">
              <a href="/later" class="shelf-view-all" title="View all Watch Later videos">
                <span>View all (${laterIds.length})</span>
              </a>
            </div>
          </div>
          <div class="feed-shelf-body">
            <div class="continue-watching-grid">
              ${laterItems.map((item) => {
                const prog = state.progress && state.progress[item.id];
                const dur = item.duration || (prog && prog.duration) || 0;
                let progressHtml = "";
                if (prog && prog.seconds > 10 && dur > 0) {
                  const pct = Math.min(100, Math.max(3, Math.round((prog.seconds / dur) * 100)));
                  progressHtml = `<div class="card-progress-bar"><div class="card-progress-fill" style="width: ${pct}%;"></div></div>`;
                }
                const startSec = prog && prog.seconds > 10 ? Math.floor(prog.seconds) : 0;
                return `
                  <article class="continue-card">
                    <button type="button" class="continue-card-dismiss" data-action="dismiss-shelf-later" data-id="${esc(item.id)}" title="Remove from Watch Later">
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                    </button>
                    <a class="continue-card-link" href="${videoHref(item.id, startSec)}" data-action="watch" data-id="${esc(item.id)}" ${startSec ? `data-start="${startSec}"` : ""}>
                      <div class="continue-card-thumb-wrap">
                        <img class="continue-card-thumb" src="${esc(item.thumb || `https://i.ytimg.com/vi/${esc(item.id)}/hqdefault.jpg`)}" alt="${esc(item.title)}" loading="lazy" />
                        ${progressHtml}
                        ${dur ? `<span class="shelf-card-duration">${formatDuration(dur)}</span>` : ""}
                      </div>
                      <div class="continue-card-info">
                        <div class="continue-card-title" title="${esc(item.title)}">${esc(item.title)}</div>
                        <div class="continue-card-meta">
                          <span>${esc(item.channel || "Curated Channel")}</span>
                          ${item.category ? `<span class="shelf-card-cat">${esc(item.category)}</span>` : ""}
                        </div>
                      </div>
                    </a>
                  </article>
                `;
              }).join("")}
            </div>
          </div>
        </section>
      `;

      // Background resolve missing metadata if any
      const missingLater = laterIds.filter(
        (id) => !loadedVideosMap.get(id) && !(engine && engine.byId && engine.byId.get(id)) && !(state.laterCache && state.laterCache[id])
      );
      if (missingLater.length > 0) {
        resolveVideos(missingLater.slice(0, 4)).then((resolved) => {
          if (resolved && resolved.length > 0) {
            resolved.forEach((v) => {
              if (v) cacheLaterVideo(v);
            });
            updateFeedShelves();
          }
        });
      }
    }

    return `${continueShelfHtml}${laterShelfHtml}`;
  }

  function updateFeedShelves() {
    const container = document.getElementById("feed-shelves-container");
    if (!container) return;
    container.innerHTML = buildFeedShelvesHtml();
    attachShelvesEvents();
  }

  function attachShelvesEvents() {
    const clearContinueBtn = document.getElementById("btn-clear-continue");
    if (clearContinueBtn) {
      clearContinueBtn.addEventListener("click", () => {
        const prevProgress = { ...(state.progress || {}) };
        state.progress = {};
        saveState();
        updateFeedShelves();
        showToast("Cleared continue watching history", {
          label: "Undo",
          onClick: () => {
            state.progress = prevProgress;
            saveState();
            updateFeedShelves();
          },
        });
      });
    }

    document.querySelectorAll("[data-toggle-shelf]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        const shelfType = btn.getAttribute("data-toggle-shelf");
        const shelfSection = document.getElementById(`shelf-${shelfType}`);
        if (!shelfSection) return;
        state.collapsedShelves = state.collapsedShelves || {};
        const isNowCollapsed = !shelfSection.classList.contains("is-collapsed");
        shelfSection.classList.toggle("is-collapsed", isNowCollapsed);
        state.collapsedShelves[shelfType] = isNowCollapsed;
        saveState();
        btn.setAttribute(
          "title",
          isNowCollapsed
            ? `Expand ${shelfType === "later" ? "Watch Later" : "Continue Watching"}`
            : `Collapse ${shelfType === "later" ? "Watch Later" : "Continue Watching"}`
        );
      });
    });
  }

  function buildHomeDueCardsBannerHtml() {
    if (!window.SuntubeCourseSRS || typeof window.SuntubeCourseSRS.getGlobalDueSummary !== "function") {
      return "";
    }
    const { totalDue, firstDueCourse } = window.SuntubeCourseSRS.getGlobalDueSummary(window.SUNTUBE_COURSES);
    if (!totalDue || !firstDueCourse) return "";
    return `
      <div class="course-recall-banner course-home-recall-banner">
        <div class="course-recall-banner-text">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="16" height="14" rx="2"></rect><path d="M6 2h14a2 2 0 0 1 2 2v12"></path></svg>
          <span><strong>Daily Recall:</strong> ${totalDue} flashcard${totalDue === 1 ? "" : "s"} due today · ${esc(firstDueCourse.shortTitle || firstDueCourse.title)}</span>
        </div>
        <a href="/courses/${encodeURIComponent(firstDueCourse.id)}/flashcards" class="course-btn-primary course-btn-sm">
          <span>Review Now</span>
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"></line><polyline points="12 5 19 12 12 19"></polyline></svg>
        </a>
      </div>
    `;
  }

  // Render Grid View with pagination support
  function renderFeed(videos, title = "Recommended", count = "", hasMore = false, onLoadMore = null) {
    selectedCardIndex = -1;
    if (!videos || !videos.length) {
      if (title === "Watch Later") {
        appEl.innerHTML = `
          <div class="feed-empty-state" style="text-align:center; padding: 70px 20px;">
            <div style="display:inline-flex; align-items:center; justify-content:center; width:64px; height:64px; border-radius:50%; background:var(--yt-surface-hover); border:1px solid var(--yt-border); margin-bottom:16px;">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="var(--sun)"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm4.2 14.2L11 13V7h1.5v5.2l4.5 2.7-.8 1.3z"></path></svg>
            </div>
            <h2 style="font-size:22px; font-weight:700; margin-bottom:10px;">Your Watch Later queue is empty</h2>
            <p style="color:var(--yt-text-secondary); max-width:440px; margin:0 auto 20px; line-height:1.6;">
              Save videos to watch later by clicking the <svg style="vertical-align:middle; display:inline;" viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg> button on any card or pressing <kbd style="background:var(--yt-surface-hover); border:1px solid var(--yt-border); padding:2px 6px; border-radius:4px; font-size:12px;">S</kbd> while watching.
            </p>
            <a href="/" class="btn-pill active" style="text-decoration:none;">Explore Videos</a>
          </div>`;
        return;
      }
      if (title === "Liked Videos") {
        appEl.innerHTML = `
          <div class="feed-empty-state" style="text-align:center; padding: 70px 20px;">
            <div style="display:inline-flex; align-items:center; justify-content:center; width:64px; height:64px; border-radius:50%; background:var(--yt-surface-hover); border:1px solid var(--yt-border); margin-bottom:16px;">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="var(--sun)"><path d="M1 21h4V9H1v12zm22-11c0-1.1-.9-2-2-2h-6.31l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L14.17 1 7.59 7.59C7.22 7.95 7 8.45 7 9v10c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"></path></svg>
            </div>
            <h2 style="font-size:22px; font-weight:700; margin-bottom:10px;">No liked videos yet</h2>
            <p style="color:var(--yt-text-secondary); max-width:440px; margin:0 auto 20px; line-height:1.6;">
              Videos you like will appear here to help shape your recommendations.
            </p>
            <a href="/" class="btn-pill active" style="text-decoration:none;">Explore Videos</a>
          </div>`;
        return;
      }
      if (title === "Watch History") {
        appEl.innerHTML = `
          <div class="feed-empty-state" style="text-align:center; padding: 70px 20px;">
            <div style="display:inline-flex; align-items:center; justify-content:center; width:64px; height:64px; border-radius:50%; background:var(--yt-surface-hover); border:1px solid var(--yt-border); margin-bottom:16px;">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="var(--sun)"><path d="M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14L9 12H6c0-3.87 3.13-7 7-7s7 3.13 7 7-3.13 7-7 7c-1.93 0-3.68-.79-4.94-2.06l-1.42 1.42A8.954 8.954 0 0 0 13 21a9 9 0 0 0 0-18zm-1 5v5l4.28 2.54.72-1.21-3.5-2.08V8H12z"></path></svg>
            </div>
            <h2 style="font-size:22px; font-weight:700; margin-bottom:10px;">No watch history yet</h2>
            <p style="color:var(--yt-text-secondary); max-width:440px; margin:0 auto 20px; line-height:1.6;">
              Videos you watch will show up here so you can easily revisit them.
            </p>
            <a href="/" class="btn-pill active" style="text-decoration:none;">Explore Videos</a>
          </div>`;
        return;
      }
      if (
        currentCategory &&
        state.algorithm &&
        state.algorithm.mutes &&
        state.algorithm.mutes[currentCategory] &&
        !new URLSearchParams(window.location.search).get("q")
      ) {
        const catObj = (categories || []).find((c) => c.id === currentCategory);
        const catLabel = catObj ? catObj.label : currentCategory;
        appEl.innerHTML = `
          <div class="feed-empty-state" style="text-align:center; padding: 70px 20px;">
            <div style="display:inline-flex; align-items:center; justify-content:center; width:64px; height:64px; border-radius:50%; background:var(--yt-surface-hover); border:1px solid var(--yt-border); margin-bottom:16px;">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="var(--sun)"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"></path></svg>
            </div>
            <h2 style="font-size:22px; font-weight:700; margin-bottom:10px;">${esc(catLabel)} is muted</h2>
            <p style="color:var(--yt-text-secondary); max-width:440px; margin:0 auto 20px; line-height:1.6;">
              You muted this category in your algorithm settings, so its videos are hidden from your feed.
            </p>
            <button type="button" id="btn-unmute-category" class="btn-pill active" style="cursor:pointer;">Unmute ${esc(catLabel)}</button>
          </div>`;
        const unmuteBtn = document.getElementById("btn-unmute-category");
        if (unmuteBtn) {
          unmuteBtn.addEventListener("click", () => {
            if (state.algorithm && state.algorithm.mutes) {
              delete state.algorithm.mutes[currentCategory];
              saveState();
            }
            showToast(`Unmuted ${catLabel}`);
            handleRoute();
          });
        }
        return;
      }
      appEl.innerHTML = `
        <div style="text-align:center; padding: 60px 20px;">
          <h2 style="font-size:20px; margin-bottom:8px;">No videos found</h2>
          <p style="color:var(--yt-text-secondary);">Try picking another category or clearing your search.</p>
        </div>`;
      return;
    }

    let feedHeaderHtml = "";
    if (title === "Watch Later") {
      feedHeaderHtml = `
        <div class="feed-header" style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h2 style="font-size: 20px; font-weight: 700; color: var(--yt-text-primary); margin: 0 0 4px 0;">Watch Later</h2>
            <p id="feed-count-subtitle" style="font-size: 13px; color: var(--yt-text-secondary); margin: 0;">${videos.length} ${videos.length === 1 ? "video" : "videos"} saved</p>
          </div>
          <button id="btn-clear-later" class="btn-micro" style="display:inline-flex; align-items:center; gap:6px; padding: 6px 12px; background: var(--yt-surface-hover); border: 1px solid var(--yt-border); border-radius: 6px; color: var(--yt-text-secondary); cursor: pointer; font-size: 12px; font-weight: 500;">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
            <span>Clear All</span>
          </button>
        </div>
      `;
    } else if (title === "Liked Videos") {
      feedHeaderHtml = `
        <div class="feed-header" style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h2 style="font-size: 20px; font-weight: 700; color: var(--yt-text-primary); margin: 0 0 4px 0;">Liked Videos</h2>
            <p id="feed-count-subtitle" style="font-size: 13px; color: var(--yt-text-secondary); margin: 0;">${videos.length} ${videos.length === 1 ? "video" : "videos"}</p>
          </div>
        </div>
      `;
    } else if (title === "Watch History") {
      feedHeaderHtml = `
        <div class="feed-header" style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
          <div>
            <h2 style="font-size: 20px; font-weight: 700; color: var(--yt-text-primary); margin: 0 0 4px 0;">Watch History</h2>
            <p id="feed-count-subtitle" style="font-size: 13px; color: var(--yt-text-secondary); margin: 0;">${videos.length} ${videos.length === 1 ? "video" : "videos"}</p>
          </div>
          <button id="btn-clear-history" class="btn-micro" style="display:inline-flex; align-items:center; gap:6px; padding: 6px 12px; background: var(--yt-surface-hover); border: 1px solid var(--yt-border); border-radius: 6px; color: var(--yt-text-secondary); cursor: pointer; font-size: 12px; font-weight: 500;">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
            <span>Clear History</span>
          </button>
        </div>
      `;
    } else if (title && title.startsWith("Search results")) {
      feedHeaderHtml = `
        <div class="feed-header" style="margin-bottom: 20px;">
          <h2 style="font-size: 20px; font-weight: 700; color: var(--yt-text-primary); margin: 0 0 4px 0;">${esc(title)}</h2>
          ${count ? `<p style="font-size: 13px; color: var(--yt-text-secondary); margin: 0;">${esc(count)}</p>` : ""}
        </div>
      `;
    }

    let shelvesContainerHtml = "";
    if (title === "Curated For You" && feedPage === 1 && !currentCategory) {
      shelvesContainerHtml = `${buildHomeDueCardsBannerHtml()}<div id="feed-shelves-container">${buildFeedShelvesHtml()}</div>`;
    }

    appEl.innerHTML = `
      ${feedHeaderHtml}
      ${shelvesContainerHtml}
      <div class="video-grid" id="main-video-grid">
        ${videos.map((v, i) => renderVideoCard(v, i)).join("")}
      </div>
      ${hasMore ? `
        <div class="load-more-wrap">
          <button id="btn-load-more" class="load-more-btn">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 5v14M19 12l-7 7-7-7"/>
            </svg>
            <span>Browse Next 36 Records</span>
          </button>
        </div>` : ""}
    `;

    if (title === "Curated For You" && feedPage === 1 && !currentCategory) {
      attachShelvesEvents();
    }

    const clearLaterBtn = document.getElementById("btn-clear-later");
    if (clearLaterBtn) {
      clearLaterBtn.addEventListener("click", () => {
        if (!confirm("Clear all videos from Watch Later?")) return;
        state.later = [];
        saveState();
        updateUIButtons();
        renderFeed([], "Watch Later");
        showToast("Cleared Watch Later");
      });
    }

    const clearHistoryBtn = document.getElementById("btn-clear-history");
    if (clearHistoryBtn) {
      clearHistoryBtn.addEventListener("click", () => {
        if (!confirm("Clear your entire watch history?")) return;
        state.history = [];
        saveState();
        renderFeed([], "Watch History");
        showToast("Cleared watch history");
      });
    }



    if (hasMore && onLoadMore) {
      const btn = document.getElementById("btn-load-more");
      if (btn) {
        const triggerLoadMore = () => {
          if (btn.disabled) return;
          btn.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="spin-icon">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
            <span>Accessing Archives...</span>`;
          btn.disabled = true;
          onLoadMore();
        };
        btn.addEventListener("click", triggerLoadMore);
        if ("IntersectionObserver" in window) {
          const io = new IntersectionObserver(
            (entries) => {
              if (entries.some((entry) => entry.isIntersecting)) {
                io.disconnect();
                triggerLoadMore();
              }
            },
            { rootMargin: "420px 0px" }
          );
          io.observe(btn);
        }
      }
    }

    hydrateDeArrowTitles(appEl);
  }

  // Track active state
  let currentWatchVideo = null;
  let lastBrowsePath = "/";
  let lastPreChannelPath = "/channels";
  let videoPlaybackStartTime = null;
  let hasRenderedBrowseView = false;
  let prevRouteWasBrowse = false;
  let lastEventRouteUrl = null;
  let activeRouteSeq = 0;
  let currentHistoryIdx =
    window.history.state && typeof window.history.state.appIdx === "number"
      ? window.history.state.appIdx
      : 0;

  if (!(window.history.state && typeof window.history.state.appIdx === "number")) {
    window.history.replaceState({ appIdx: 0 }, "", window.location.href);
  }

  function currentRouteKey() {
    const shareHash = window.location.hash && window.location.hash.startsWith("#share=") ? window.location.hash : "";
    return window.location.pathname + window.location.search + shareHash;
  }

  function normalizePathUrl(path) {
    let p = String(path || "/").trim();
    if (p.startsWith("#")) p = p.slice(1);
    if (!p.startsWith("/")) p = `/${p}`;
    return p;
  }

  function pushAppState(url) {
    currentHistoryIdx += 1;
    window.history.pushState({ appIdx: currentHistoryIdx }, "", url);
    lastEventRouteUrl = currentRouteKey();
  }

  function replaceAppState(url) {
    window.history.replaceState({ appIdx: currentHistoryIdx }, "", url);
    lastEventRouteUrl = currentRouteKey();
  }

  function navigateToPath(path, { replace = false, silent = false } = {}) {
    const targetUrl = normalizePathUrl(path);
    const hasNonShareHash = Boolean(window.location.hash && !window.location.hash.startsWith("#share="));
    if (currentRouteKey() !== targetUrl || hasNonShareHash) {
      if (replace) replaceAppState(targetUrl);
      else pushAppState(targetUrl);
    }
    if (!silent) handleRoute();
  }
  window.SuntubeNavigate = navigateToPath;

  function countWords(str) {
    if (!str) return 0;
    const clean = str.trim();
    return clean ? clean.split(/\s+/).length : 0;
  }

  function updateWordCount(text) {
    if (scratchpadWordCount) {
      const words = countWords(text);
      scratchpadWordCount.textContent = `${words} word${words === 1 ? "" : "s"}`;
    }
  }

  function updateStudiedBadge() {
    const notesObj = state.notes || {};
    const count = Object.keys(notesObj).filter((id) => {
      const note = notesObj[id];
      if (!note) return false;
      const txt = typeof note === "string" ? note : note.text;
      return txt && txt.trim().length > 0;
    }).length;

    if (studiedBadge) {
      if (count > 0) {
        studiedBadge.textContent = count;
        studiedBadge.hidden = false;
      } else {
        studiedBadge.hidden = true;
      }
    }

    const bottomBadge = document.getElementById("bottom-studied-count");
    if (bottomBadge) {
      if (count > 0) {
        bottomBadge.textContent = count;
        bottomBadge.hidden = false;
      } else {
        bottomBadge.hidden = true;
      }
    }
  }

  function updateBadges() {
    updateStudiedBadge();
    const laterCount = (state.later || []).filter(Boolean).length;
    const laterBadge = document.getElementById("later-count");
    if (laterBadge) {
      if (laterCount > 0) {
        laterBadge.textContent = laterCount;
        laterBadge.hidden = false;
      } else {
        laterBadge.hidden = true;
      }
    }
    const bottomLaterBadge = document.getElementById("bottom-later-count");
    if (bottomLaterBadge) {
      if (laterCount > 0) {
        bottomLaterBadge.textContent = laterCount;
        bottomLaterBadge.hidden = false;
      } else {
        bottomLaterBadge.hidden = true;
      }
    }
    if (window.SuntubePlaylists) {
      window.SuntubePlaylists.renderSidebarPlaylists();
    }
  }

  // Cinema Mode Helpers
  function applyCinemaMode() {
    const isMobile = window.innerWidth <= 768;
    const isCinema = Boolean(state.cinemaMode) && !isMobile;
    const isWatching = Boolean(watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode"));
    if (watchView) watchView.classList.toggle("cinema-mode", isCinema);
    document.body.classList.toggle("cinema-mode", isCinema && isWatching);
    if (watchBtnCinema) {
      watchBtnCinema.classList.toggle("active", isCinema);
      watchBtnCinema.style.display = isMobile ? "none" : "";
    }
    if (cinemaBtnLabel) cinemaBtnLabel.textContent = isCinema ? "Default View" : "Cinema Mode";
  }

  function toggleCinemaMode() {
    if (window.innerWidth <= 768) return;
    state.cinemaMode = !state.cinemaMode;
    saveState();
    applyCinemaMode();
    showToast(state.cinemaMode ? "Cinema mode enabled (t)" : "Default view restored (t)");
  }

  function switchStudioTab(tabName) {
    if (!tabBtnScratchpad || !tabBtnRelated) return;
    state.activeStudioTab = tabName;
    saveState();
    tabBtnScratchpad.classList.toggle("active", tabName === "scratchpad");
    tabBtnRelated.classList.toggle("active", tabName === "related");
    if (tabBtnPlaylist) tabBtnPlaylist.classList.toggle("active", tabName === "playlist");
    if (tabBtnParty) tabBtnParty.classList.toggle("active", tabName === "party");
    if (tabContentScratchpad) tabContentScratchpad.hidden = tabName !== "scratchpad";
    if (tabContentRelated) tabContentRelated.hidden = tabName !== "related";
    if (tabContentPlaylist) tabContentPlaylist.hidden = tabName !== "playlist";
    if (tabContentParty) tabContentParty.hidden = tabName !== "party";
  }

  // ==========================================================================
  // In-App Miniplayer Engine
  // ==========================================================================
  function minimizeToMiniplayer({ skipHistory = false, goBack = false } = {}) {
    if (!currentWatchVideo || !watchView) return;

    if (goBack && !skipHistory && prevRouteWasBrowse && currentHistoryIdx > 0) {
      window.history.back();
      return;
    }

    watchView.classList.remove("cinema-mode");
    watchView.classList.add("miniplayer-mode");
    watchView.style.removeProperty("left");
    watchView.style.removeProperty("top");
    watchView.style.removeProperty("bottom");
    watchView.style.removeProperty("right");
    watchView.style.removeProperty("width");
    watchView.hidden = false;

    document.body.classList.remove("watching-mode", "cinema-mode");
    document.documentElement.classList.remove("preload-watching");
    if (chipsBar) chipsBar.style.display = "";
    if (chipsWrapper) chipsWrapper.style.display = "";
    if (appEl) appEl.hidden = false;

    const miniTitle = document.getElementById("miniplayer-title");
    const miniChannel = document.getElementById("miniplayer-channel");
    if (miniTitle) miniTitle.textContent = currentWatchVideo.title || "Curated Video";
    if (miniChannel) miniChannel.textContent = currentWatchVideo.channel || "Curated Channel";

    if (!skipHistory && window.location.pathname.startsWith("/v/")) {
      let fallback;
      if (partyState && partyState.inParty && partyState.roomId) {
        fallback = buildFeedPath(`/party/${partyState.roomId}`, currentCategory);
      } else {
        fallback = (lastBrowsePath && !lastBrowsePath.startsWith("/v/"))
          ? lastBrowsePath
          : buildFeedPath("/", currentCategory);
      }
      if (!hasRenderedBrowseView) {
        navigateToPath(fallback);
      } else {
        pushAppState(normalizePathUrl(fallback));
      }
    }

    if (watchBtnMini) watchBtnMini.classList.add("active");
    showToast("Miniplayer active (i to expand, Esc to close)");
  }

  function expandMiniplayer({ fromRoute = false } = {}) {
    if (!currentWatchVideo || !watchView) return;

    watchView.classList.remove("miniplayer-mode");
    watchView.classList.remove("is-dragging");
    watchView.classList.remove("is-resizing");
    watchView.style.removeProperty("left");
    watchView.style.removeProperty("top");
    watchView.style.removeProperty("bottom");
    watchView.style.removeProperty("right");
    watchView.style.removeProperty("width");
    watchView.hidden = false;

    document.body.classList.add("watching-mode");
    if (chipsBar) chipsBar.style.display = "none";
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (appEl) appEl.hidden = true;

    if (watchBtnMini) watchBtnMini.classList.remove("active");

    const partyStageOverlay = document.getElementById("party-stage-overlay");
    if (partyStageOverlay) partyStageOverlay.hidden = true;
    applyCinemaMode();
    updateUIButtons();

    if (!fromRoute) {
      const partyQuery = (partyState && partyState.inParty && partyState.roomId) ? `?party=${partyState.roomId}` : "";
      const cleanUrl = `/v/${encodeURIComponent(currentWatchVideo.id)}${partyQuery}`;
      if (window.location.pathname + window.location.search !== cleanUrl) {
        prevRouteWasBrowse = true;
        pushAppState(cleanUrl);
      }
    }
  }

  function toggleMiniplayer() {
    if (!currentWatchVideo) return;
    if (watchView && watchView.classList.contains("miniplayer-mode")) {
      expandMiniplayer();
    } else if (watchView && !watchView.hidden) {
      minimizeToMiniplayer();
    }
  }

  // ==========================================================================
  // Miniplayer Drag & Resize Engine
  // ==========================================================================
  function initMiniplayerDragAndResize() {
    const miniplayerBarEl = document.getElementById("miniplayer-bar");
    const dragHandle = document.getElementById("miniplayer-drag-handle");
    const infoHandle = document.getElementById("miniplayer-info");
    const resizeTl = document.getElementById("miniplayer-resize-tl");
    const resizeBr = document.getElementById("miniplayer-resize-br");

    if (!watchView) return;

    // --- Dragging ---
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let initialLeft = 0;
    let initialTop = 0;
    let dragWidth = 0;
    let dragHeight = 0;
    let dragRafId = null;
    let latestDragEvent = null;

    function applyDrag() {
      dragRafId = null;
      if (!isDragging || !latestDragEvent) return;
      const dx = latestDragEvent.clientX - dragStartX;
      const dy = latestDragEvent.clientY - dragStartY;

      const maxLeft = Math.max(8, window.innerWidth - dragWidth - 8);
      const maxTop = Math.max(8, window.innerHeight - dragHeight - 8);

      const newLeft = Math.min(Math.max(8, initialLeft + dx), maxLeft);
      const newTop = Math.min(Math.max(8, initialTop + dy), maxTop);

      watchView.style.setProperty("left", `${newLeft}px`, "important");
      watchView.style.setProperty("top", `${newTop}px`, "important");
    }

    function onDragStart(e) {
      if (!watchView.classList.contains("miniplayer-mode")) return;
      if (window.innerWidth <= 768) {
        if (!e.target.closest("button") && !e.target.closest(".miniplayer-btn")) {
          expandMiniplayer();
        }
        return;
      }
      if (e.target.closest("button") || e.target.closest(".miniplayer-btn") || e.target.closest(".miniplayer-resize-handle")) return;

      isDragging = true;
      dragStartX = e.clientX;
      dragStartY = e.clientY;

      const rect = watchView.getBoundingClientRect();
      initialLeft = rect.left;
      initialTop = rect.top;
      dragWidth = rect.width;
      dragHeight = rect.height;

      watchView.style.setProperty("width", `${rect.width}px`, "important");
      watchView.style.setProperty("left", `${initialLeft}px`, "important");
      watchView.style.setProperty("top", `${initialTop}px`, "important");
      watchView.style.setProperty("right", "auto", "important");
      watchView.style.setProperty("bottom", "auto", "important");
      watchView.classList.add("is-dragging");

      window.addEventListener("pointermove", onDragMove, { passive: false });
      window.addEventListener("pointerup", onDragEnd);
      window.addEventListener("pointercancel", onDragEnd);
    }

    function onDragMove(e) {
      if (!isDragging) return;
      e.preventDefault();
      latestDragEvent = e;
      if (!dragRafId) {
        dragRafId = requestAnimationFrame(applyDrag);
      }
    }

    function onDragEnd(e) {
      if (!isDragging) return;
      isDragging = false;
      if (dragRafId) {
        cancelAnimationFrame(dragRafId);
        dragRafId = null;
      }
      watchView.classList.remove("is-dragging");
      window.removeEventListener("pointermove", onDragMove);
      window.removeEventListener("pointerup", onDragEnd);
      window.removeEventListener("pointercancel", onDragEnd);

      const totalDist = Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY);
      if (totalDist < 6 && e.target && e.target.closest("#miniplayer-info")) {
        expandMiniplayer();
      }
    }

    if (miniplayerBarEl) {
      miniplayerBarEl.addEventListener("pointerdown", onDragStart);
    }

    // --- Resizing ---
    let isResizing = false;
    let resizeType = null;
    let resizeStartX = 0;
    let resizeStartWidth = 0;
    let resizePinnedRight = 0;
    let resizePinnedBottom = 0;
    let resizePinnedLeft = 0;
    let resizePinnedTop = 0;
    let resizeBarH = 32;
    let resizeRafId = null;
    let latestResizeEvent = null;

    function applyResize() {
      resizeRafId = null;
      if (!isResizing || !latestResizeEvent) return;
      const minW = 240;
      const maxW = Math.min(840, window.innerWidth - 32);

      if (resizeType === "tl") {
        const deltaX = resizeStartX - latestResizeEvent.clientX;
        const newWidth = Math.min(Math.max(minW, resizeStartWidth + deltaX), maxW);
        const newLeft = resizePinnedRight - newWidth;
        const totalHeight = newWidth * (9 / 16) + resizeBarH;
        const newTop = resizePinnedBottom - totalHeight;

        if (newLeft >= 8 && newTop >= 8) {
          watchView.style.setProperty("width", `${newWidth}px`, "important");
          watchView.style.setProperty("left", `${newLeft}px`, "important");
          watchView.style.setProperty("top", `${newTop}px`, "important");
        }
      } else if (resizeType === "br") {
        const deltaX = latestResizeEvent.clientX - resizeStartX;
        const newWidth = Math.min(Math.max(minW, resizeStartWidth + deltaX), maxW);
        const totalHeight = newWidth * (9 / 16) + resizeBarH;

        if (resizePinnedLeft + newWidth <= window.innerWidth - 8 && resizePinnedTop + totalHeight <= window.innerHeight - 8) {
          watchView.style.setProperty("width", `${newWidth}px`, "important");
          watchView.style.setProperty("left", `${resizePinnedLeft}px`, "important");
          watchView.style.setProperty("top", `${resizePinnedTop}px`, "important");
        }
      }
    }

    function onResizeStart(e, type) {
      if (window.innerWidth <= 768) return;
      e.preventDefault();
      e.stopPropagation();
      if (!watchView.classList.contains("miniplayer-mode")) return;

      isResizing = true;
      resizeType = type;
      resizeStartX = e.clientX;

      const rect = watchView.getBoundingClientRect();
      resizeStartWidth = rect.width;
      resizePinnedRight = rect.right;
      resizePinnedBottom = rect.bottom;
      resizePinnedLeft = rect.left;
      resizePinnedTop = rect.top;
      resizeBarH = miniplayerBarEl ? miniplayerBarEl.offsetHeight : 32;

      watchView.style.setProperty("width", `${rect.width}px`, "important");
      watchView.style.setProperty("left", `${rect.left}px`, "important");
      watchView.style.setProperty("top", `${rect.top}px`, "important");
      watchView.style.setProperty("right", "auto", "important");
      watchView.style.setProperty("bottom", "auto", "important");
      watchView.classList.add("is-resizing");

      window.addEventListener("pointermove", onResizeMove, { passive: false });
      window.addEventListener("pointerup", onResizeEnd);
      window.addEventListener("pointercancel", onResizeEnd);
    }

    function onResizeMove(e) {
      if (!isResizing) return;
      e.preventDefault();
      latestResizeEvent = e;
      if (!resizeRafId) {
        resizeRafId = requestAnimationFrame(applyResize);
      }
    }

    function onResizeEnd() {
      if (!isResizing) return;
      isResizing = false;
      if (resizeRafId) {
        cancelAnimationFrame(resizeRafId);
        resizeRafId = null;
      }
      watchView.classList.remove("is-resizing");
      window.removeEventListener("pointermove", onResizeMove);
      window.removeEventListener("pointerup", onResizeEnd);
      window.removeEventListener("pointercancel", onResizeEnd);
    }

    if (resizeTl) {
      resizeTl.addEventListener("pointerdown", (e) => onResizeStart(e, "tl"));
    }
    if (resizeBr) {
      resizeBr.addEventListener("pointerdown", (e) => onResizeStart(e, "br"));
    }
  }

  // ==========================================================================
  // Markdown & Live Preview Engine (Obsidian Style WYSIWYG & Tracking)
  // ==========================================================================
  let playerCurrentSeconds = 0;
  let ytIframeReady = false;
  let lastProgressSaveTime = 0;
  let saveDebounceTimer = null;
  let currentNotesMarkdown = "";
  let obsidianMode = "live"; // "live" | "source"

  function registerIframeListeners() {
    const iframe = document.getElementById("player-iframe");
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(JSON.stringify({ event: "listening" }), "*");
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "addEventListener",
          args: ["onStateChange"],
        }),
        "*"
      );
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "addEventListener",
          args: ["infoDelivery"],
        }),
        "*"
      );
    } catch (_) {}
  }

  // SponsorBlock & DeArrow Integration
  let activeSponsorSegments = [];
  let lastSkippedSegmentId = null;

  async function loadSponsorBlock(videoId) {
    activeSponsorSegments = [];
    lastSkippedSegmentId = null;
    if (!videoId || !state.settings.sponsorBlock) return;
    try {
      const res = await fetch(`https://sponsor.ajay.app/api/skipSegments?videoID=${encodeURIComponent(videoId)}&categories=["sponsor","selfpromo","interaction","intro","outro"]`);
      if (!currentWatchVideo || currentWatchVideo.id !== videoId) return;
      if (res.ok && state.settings.sponsorBlock) {
        const segments = await res.json();
        if (!currentWatchVideo || currentWatchVideo.id !== videoId) return;
        if (Array.isArray(segments)) {
          activeSponsorSegments = segments.filter(s => Array.isArray(s.segment) && s.segment.length === 2);
        }
      }
    } catch (_) {}
  }

  window.addEventListener("message", (event) => {
    try {
      const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
      if (!data) return;

      // When YouTube player signals readiness, register listeners
      if (data.event === "onReady" || data.event === "initialDelivery") {
        ytIframeReady = true;
        registerIframeListeners();
      }

      if (data.event === "infoDelivery" && data.info) {
        ytIframeReady = true;
        const msgVid = data.info.videoData && data.info.videoData.video_id;
        if (msgVid && currentWatchVideo && msgVid !== currentWatchVideo.id) return;

        if (typeof data.info.duration === "number" && data.info.duration > 0 && currentWatchVideo && currentWatchVideo.id) {
          const liveDur = Math.floor(data.info.duration);
          if (liveDur > 0 && Math.abs((currentWatchVideo.duration || 0) - liveDur) >= 3) {
            currentWatchVideo.duration = liveDur;
            const cached = loadedVideosMap.get(currentWatchVideo.id);
            if (cached) cached.duration = liveDur;
            if (typeof engine !== "undefined" && engine && engine.byId) {
              const engItem = engine.byId.get(currentWatchVideo.id);
              if (engItem) engItem.duration = liveDur;
            }
            if (state.laterCache && state.laterCache[currentWatchVideo.id]) {
              state.laterCache[currentWatchVideo.id].duration = liveDur;
              saveState();
            }
            if (window.SuntubePlaylists && window.SuntubePlaylists.getActiveListId()) {
              window.SuntubePlaylists.syncWatchUI(currentWatchVideo.id);
            }
          }
        }

        if (typeof data.info.currentTime === "number") {
          playerCurrentSeconds = Math.floor(data.info.currentTime);

          // SponsorBlock: Skip sponsored / promo / intro segments seamlessly
          if (activeSponsorSegments.length > 0) {
            const t = data.info.currentTime;
            for (const seg of activeSponsorSegments) {
              const [start, end] = seg.segment;
              if (t >= start && t < end - 0.5 && lastSkippedSegmentId !== seg.UUID) {
                lastSkippedSegmentId = seg.UUID;
                seekPlayerTo(end);
                const catMap = { sponsor: "Sponsor", selfpromo: "Self-Promo", intro: "Intro", outro: "Outro", interaction: "Interaction" };
                const catName = catMap[seg.category] || "Segment";
                showToast(`⏩ Skipped ${catName} (${Math.round(end - start)}s) via SponsorBlock`);
                break;
              }
            }
          }

          // Continuously track video progress
          if (currentWatchVideo && currentWatchVideo.id && playerCurrentSeconds >= 5) {
            const now = Date.now();
            if (now - lastProgressSaveTime > 4000) {
              lastProgressSaveTime = now;
              const dur = (typeof data.info.duration === "number" && data.info.duration > 0 ? Math.floor(data.info.duration) : 0) || currentWatchVideo.duration || 0;
              state.progress = state.progress || {};
              const isDone = dur > 0 && playerCurrentSeconds / dur >= 0.95;
              state.progress[currentWatchVideo.id] = {
                id: currentWatchVideo.id,
                title: currentWatchVideo.title || "Curated Video",
                channel: currentWatchVideo.channel || "Curated Channel",
                thumb: currentWatchVideo.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(currentWatchVideo.id)}/hqdefault.jpg`,
                duration: dur,
                seconds: isDone ? 0 : playerCurrentSeconds,
                completed: isDone,
                updatedAt: now,
              };
              saveState();
            }
          }
        }

        if (typeof data.info.playerState === "number") {
          handleYouTubePlayerState(data.info.playerState);
        }
      } else if (data.event === "onStateChange") {
        const stateCode = typeof data.info === "number" ? data.info : (typeof data.data === "number" ? data.data : null);
        if (stateCode !== null) {
          handleYouTubePlayerState(stateCode);
        }
      }
    } catch {}
  });

  let lastReportedPlayerState = null;

  function handleYouTubePlayerState(stateCode) {
    if (typeof stateCode !== "number") return;
    // Deduplicate: ignore continuous 250ms infoDelivery ticks with identical state
    if (lastReportedPlayerState === stateCode) return;
    lastReportedPlayerState = stateCode;

    if (stateCode === 1 && typeof partyState !== "undefined" && partyState) {
      partyState.lastPlayerState = "play";
    } else if (stateCode === 2 && typeof partyState !== "undefined" && partyState) {
      partyState.lastPlayerState = "pause";
    }

    // Golden Rule 5: Prevent Infinite Event Loops from programmatic updates
    if (typeof partyState !== "undefined" && partyState && partyState.isRemoteUpdate) return;

    // Collaborative Room: Any participant in the room can play or pause
    if (typeof partyState !== "undefined" && partyState && partyState.inParty) {
      if (stateCode === 1) {
        sendParty({
          type: "party:action",
          roomId: partyState.roomId,
          action: "play",
          currentTime: playerCurrentSeconds,
        });
      } else if (stateCode === 2) {
        sendParty({
          type: "party:action",
          roomId: partyState.roomId,
          action: "pause",
          currentTime: playerCurrentSeconds,
        });
      }
    }

    // Golden Rule 7: End-Screen Prevention on state 0 (ENDED)
    if (stateCode === 0) {
      if (videoPlaybackStartTime && Date.now() - videoPlaybackStartTime < 1500) return;
      if (currentWatchVideo && currentWatchVideo.id) {
        state.progress = state.progress || {};
        state.progress[currentWatchVideo.id] = {
          id: currentWatchVideo.id,
          title: currentWatchVideo.title || "Curated Video",
          channel: currentWatchVideo.channel || "Curated Channel",
          thumb: currentWatchVideo.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(currentWatchVideo.id)}/hqdefault.jpg`,
          duration: currentWatchVideo.duration || 0,
          seconds: 0,
          completed: true,
          updatedAt: Date.now(),
        };
        saveState();
        if (window.SuntubePlaylists) window.SuntubePlaylists.renderSidebarPlaylists();
      }
      advanceToNextCuratedVideo();
    }
  }

  function advanceToNextCuratedVideo() {
    if (typeof partyState !== "undefined" && partyState && partyState.inParty) {
      const voteEntries = Object.values(partyState.votes || {}).filter(
        (e) => e && e.votes && e.votes.length > 0
      );
      if (voteEntries.length > 0) {
        voteEntries.sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0));
        const topPick = voteEntries[0];
        if (topPick && topPick.videoId) {
          showToast(`Playing next voted pick: ${topPick.title}`);
          sendParty({
            type: "party:change_video",
            roomId: partyState.roomId,
            videoId: topPick.videoId,
          });
          openWatch(topPick.videoId, 0);
          return;
        }
      }

      const recs = partyState.recommendations || [];
      if (recs.length > 0) {
        // Sort highest votes first
        const sorted = [...recs].sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0));
        const topPick = sorted[0];
        if (topPick && topPick.id) {
          showToast(`Playing top-voted pick: ${topPick.title}`);
          sendParty({
            type: "party:change_video",
            roomId: partyState.roomId,
            videoId: topPick.id,
          });
          openWatch(topPick.id, 0);
          return;
        }
      }
    }

    if (!currentWatchVideo) return;
    if (window.SuntubePlaylists && window.SuntubePlaylists.getActiveListId()) {
      if (!window.SuntubePlaylists.playNextInContext()) {
        showToast("Playlist finished");
      }
      return;
    }
    const relatedCards = document.querySelectorAll("#watch-related-list .related-video-card[data-id]");
    let nextId = null;
    for (const card of relatedCards) {
      const cid = card.getAttribute("data-id");
      if (cid && cid !== currentWatchVideo.id) {
        nextId = cid;
        break;
      }
    }
    if (!nextId && DATA.videos && DATA.videos.length > 0) {
      const nextCandidate = DATA.videos.find((x) => x.id !== currentWatchVideo.id);
      if (nextCandidate) nextId = nextCandidate.id;
    }
    if (nextId) {
      showToast("Playing next curated video...");
      openWatch(nextId);
    }
  }

  function parseTimestampToSeconds(ts) {
    if (!ts) return null;
    const parts = ts.trim().split(":").map(Number);
    if (parts.some(isNaN)) return null;
    if (parts.length === 2) return parts[0] * 60 + parts[1];
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }

  function formatTimestamp(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const remSec = s % 60;
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(remSec).padStart(2, "0")}`;
    }
    return `${String(m).padStart(2, "0")}:${String(remSec).padStart(2, "0")}`;
  }

  function playPlayer() {
    const iframe = document.getElementById("player-iframe");
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "playVideo",
          args: [],
        }),
        "*"
      );
    } catch {}
  }

  function pausePlayer() {
    const iframe = document.getElementById("player-iframe");
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "pauseVideo",
          args: [],
        }),
        "*"
      );
    } catch {}
  }

  function seekPlayerTo(seconds) {
    const iframe = document.getElementById("player-iframe");
    if (!iframe || !iframe.contentWindow) return;
    try {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "seekTo",
          args: [seconds, true],
        }),
        "*"
      );
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "playVideo",
          args: [],
        }),
        "*"
      );
      showToast(`Jumped to ${formatTimestamp(seconds)}`);

      if (partyState && partyState.inParty && !partyState.isRemoteUpdate) {
        sendParty({
          type: "party:action",
          roomId: partyState.roomId,
          action: "seek",
          currentTime: seconds,
        });
      }
    } catch {}
  }

  function parseInlines(str) {
    let s = esc(str);

    // Timestamps [mm:ss] or @mm:ss -> Clickable seek button
    s = s.replace(/(?:\[|@)(\d{1,2}:\d{2}(?::\d{2})?)(?:\])?/g, (match, ts) => {
      const sec = parseTimestampToSeconds(ts);
      if (sec !== null) {
        return `<button type="button" class="obs-ts-badge" data-seek="${sec}" title="Seek video to ${ts}"><svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg> <span>${ts}</span></button>`;
      }
      return match;
    });

    // Inline code: `code`
    s = s.replace(/`([^`]+)`/g, '<code class="obs-code">$1</code>');

    // Bold + Italic: ***text***
    s = s.replace(/\*\*\*([^\*]+)\*\*\*/g, '<strong class="obs-bold"><em class="obs-italic">$1</em></strong>');

    // Bold: **text** or __text__
    s = s.replace(/\*\*([^\*]+)\*\*/g, '<strong class="obs-bold">$1</strong>');
    s = s.replace(/__([^_]+)__/g, '<strong class="obs-bold">$1</strong>');

    // Italic: *text* or _text_
    s = s.replace(/(^|[^\*])\*([^\*]+)\*/g, '$1<em class="obs-italic">$2</em>');
    s = s.replace(/(^|[^_])_([^_]+)_/g, '$1<em class="obs-italic">$2</em>');

    // Strikethrough: ~~text~~
    s = s.replace(/~~([^~]+)~~/g, '<del class="obs-del">$1</del>');

    // Links: [title](url)
    s = s.replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s\)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer" class="obs-link">$1 ↗</a>'
    );

    return s;
  }

  let activeNoteLine = -1;

  function getNoteLines() {
    const raw = typeof currentNotesMarkdown === "string" ? currentNotesMarkdown : "";
    const arr = raw.split(/\r?\n/);
    return arr.length ? arr : [""];
  }

  function getActiveInputClass(line, inCodeBlock) {
    if (inCodeBlock || line.trim().startsWith("```")) return "obs-input-code";
    const hMatch = line.match(/^(#{1,4})\s+/);
    if (hMatch) return `obs-input-h${hMatch[1].length}`;
    if (/^>\s?/.test(line)) return "obs-input-quote";
    return "";
  }

  function autoSizeActiveInput(ta) {
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${ta.scrollHeight}px`;
  }

  function renderSingleLineHtml(line, i, inCodeBlock) {
    if (line.trim().startsWith("```")) {
      return `<div class="obs-line obs-code-fence" data-line="${i}">${esc(line)}</div>`;
    }
    if (inCodeBlock) {
      return `<div class="obs-line obs-code-line" data-line="${i}"><code>${esc(line) || "&nbsp;"}</code></div>`;
    }
    if (/^(---|___|\*\*\*)\s*$/.test(line.trim())) {
      return `<div class="obs-line obs-hr-wrap" data-line="${i}"><hr class="scratch-hr"></div>`;
    }
    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      return `<div class="obs-line obs-h${level}" data-line="${i}"><span class="obs-h-text">${parseInlines(hMatch[2])}</span></div>`;
    }
    const bqMatch = line.match(/^>\s?(.*)$/);
    if (bqMatch) {
      return `<blockquote class="obs-line obs-quote" data-line="${i}"><span class="obs-quote-text">${parseInlines(bqMatch[1])}</span></blockquote>`;
    }
    const taskMatch = line.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (taskMatch) {
      const checked = taskMatch[1].toLowerCase() === "x";
      const content = parseInlines(taskMatch[2]);
      return `<div class="obs-line obs-task ${checked ? "obs-done" : ""}" data-line="${i}"><input type="checkbox" class="obs-checkbox-widget" data-line="${i}" ${checked ? "checked" : ""} title="${checked ? "Mark incomplete" : "Mark done"}"><span class="obs-task-text ${checked ? "completed" : ""}">${content || "&nbsp;"}</span></div>`;
    }
    const ulMatch = line.match(/^[-*]\s+(.+)$/);
    if (ulMatch) {
      return `<div class="obs-line obs-li obs-ul-item" data-line="${i}"><span class="obs-bullet-widget">•</span><span class="obs-bullet-text">${parseInlines(ulMatch[1])}</span></div>`;
    }
    const olMatch = line.match(/^(\d+)\.\s+(.+)$/);
    if (olMatch) {
      return `<div class="obs-line obs-li obs-ol-item" data-line="${i}"><span class="obs-num-widget">${olMatch[1]}.</span><span>${parseInlines(olMatch[2])}</span></div>`;
    }
    if (!line.trim()) {
      return `<div class="obs-line obs-empty" data-line="${i}"><br></div>`;
    }
    return `<div class="obs-line obs-p" data-line="${i}">${parseInlines(line)}</div>`;
  }

  // True Obsidian Real-Time Live Preview: every inactive line renders live Markdown; active line edits inline
  function renderLiveScratchpad({ focusActive = false, caretPos = null } = {}) {
    if (!scratchpadLiveCanvas) return;
    const lines = getNoteLines();
    if (activeNoteLine >= lines.length) activeNoteLine = lines.length - 1;

    const out = [];
    let inCode = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const isFence = line.trim().startsWith("```");

      if (i === activeNoteLine) {
        const cls = getActiveInputClass(line, inCode);
        const placeholder = i === 0 && lines.length === 1 && !line ? "Write notes, # heading, - [ ] task, **bold**, or + Timestamp..." : "";
        out.push(
          `<textarea class="obs-active-input ${cls}" data-line="${i}" rows="1" placeholder="${esc(placeholder)}">${esc(line)}</textarea>`
        );
      } else {
        out.push(renderSingleLineHtml(line, i, inCode));
      }

      if (isFence) inCode = !inCode;
    }

    scratchpadLiveCanvas.innerHTML = out.join("");
    updateWordCount(currentNotesMarkdown);

    const activeTa = scratchpadLiveCanvas.querySelector(".obs-active-input");
    if (activeTa) {
      autoSizeActiveInput(activeTa);
      if (focusActive) {
        activeTa.focus();
        const len = activeTa.value.length;
        const pos = caretPos === "end" || caretPos === null ? len : Math.max(0, Math.min(len, caretPos));
        activeTa.setSelectionRange(pos, pos);
      }
    }
  }

  function applyObsidianFormatting(action) {
    if (!scratchpadLiveCanvas) return;
    const lines = getNoteLines();
    if (activeNoteLine < 0 || activeNoteLine >= lines.length) {
      activeNoteLine = lines.length - 1;
      renderLiveScratchpad({ focusActive: true, caretPos: "end" });
    }
    const ta = scratchpadLiveCanvas.querySelector(".obs-active-input");
    if (!ta) return;

    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const val = ta.value;
    const selected = val.slice(start, end);
    let replacement = "";
    let offset = 0;
    let len = 0;

    switch (action) {
      case "bold":
        replacement = selected ? `**${selected}**` : "**bold**";
        offset = 2;
        len = selected ? selected.length : 4;
        break;
      case "italic":
        replacement = selected ? `*${selected}*` : "*italic*";
        offset = 1;
        len = selected ? selected.length : 6;
        break;
      case "h1":
        ta.value = val.startsWith("# ") ? val.slice(2) : `# ${val.replace(/^#{1,4}\s+/, "")}`;
        lines[activeNoteLine] = ta.value;
        currentNotesMarkdown = lines.join("\n");
        saveCurrentNotes();
        renderLiveScratchpad({ focusActive: true, caretPos: "end" });
        return;
      case "h2":
        ta.value = val.startsWith("## ") ? val.slice(3) : `## ${val.replace(/^#{1,4}\s+/, "")}`;
        lines[activeNoteLine] = ta.value;
        currentNotesMarkdown = lines.join("\n");
        saveCurrentNotes();
        renderLiveScratchpad({ focusActive: true, caretPos: "end" });
        return;
      case "task":
        ta.value = /^[-*]\s+\[[ xX]\]\s*/.test(val) ? val.replace(/^[-*]\s+\[[ xX]\]\s*/, "") : `- [ ] ${val.replace(/^[-*]\s+/, "")}`;
        lines[activeNoteLine] = ta.value;
        currentNotesMarkdown = lines.join("\n");
        saveCurrentNotes();
        renderLiveScratchpad({ focusActive: true, caretPos: "end" });
        return;
      case "bullet":
        ta.value = /^[-*]\s+/.test(val) ? val.replace(/^[-*]\s+/, "") : `- ${val}`;
        lines[activeNoteLine] = ta.value;
        currentNotesMarkdown = lines.join("\n");
        saveCurrentNotes();
        renderLiveScratchpad({ focusActive: true, caretPos: "end" });
        return;
      case "quote":
        ta.value = /^>\s?/.test(val) ? val.replace(/^>\s?/, "") : `> ${val}`;
        lines[activeNoteLine] = ta.value;
        currentNotesMarkdown = lines.join("\n");
        saveCurrentNotes();
        renderLiveScratchpad({ focusActive: true, caretPos: "end" });
        return;
      case "code":
        replacement = selected ? `\`${selected}\`` : "`code`";
        offset = 1;
        len = selected ? selected.length : 4;
        break;
    }

    if (replacement) {
      ta.focus();
      ta.setRangeText(replacement, start, end, "select");
      ta.setSelectionRange(start + offset, start + offset + len);
      lines[activeNoteLine] = ta.value;
      currentNotesMarkdown = lines.join("\n");
      autoSizeActiveInput(ta);
      saveCurrentNotes();
    }
  }

  function insertTimestampAtCursor() {
    let timeSec = playerCurrentSeconds;
    if (!timeSec && videoPlaybackStartTime) {
      timeSec = Math.floor((Date.now() - videoPlaybackStartTime) / 1000);
    }
    const timeStr = formatTimestamp(timeSec);
    const insertText = `[${timeStr}] `;
    const lines = getNoteLines();

    if (activeNoteLine >= 0 && scratchpadLiveCanvas) {
      const ta = scratchpadLiveCanvas.querySelector(".obs-active-input");
      if (ta) {
        const pos = ta.selectionStart ?? ta.value.length;
        ta.focus();
        ta.setRangeText(insertText, pos, ta.selectionEnd ?? pos, "end");
        lines[activeNoteLine] = ta.value;
        currentNotesMarkdown = lines.join("\n");
        autoSizeActiveInput(ta);
        saveCurrentNotes();
        showToast(`Inserted timestamp ${timeStr}`);
        return;
      }
    }

    if (lines.length === 1 && !lines[0].trim()) {
      lines[0] = insertText;
      activeNoteLine = 0;
    } else {
      lines.push(insertText);
      activeNoteLine = lines.length - 1;
    }
    currentNotesMarkdown = lines.join("\n");
    saveCurrentNotes();
    renderLiveScratchpad({ focusActive: true, caretPos: "end" });
    showToast(`Inserted timestamp ${timeStr}`);
  }

  function loadScratchpadForVideo(v) {
    playerCurrentSeconds = 0;
    const existing = state.notes && state.notes[v.id];
    currentNotesMarkdown = typeof existing === "string" ? existing : existing?.text || "";
    activeNoteLine = currentNotesMarkdown.trim() ? -1 : 0;

    updateWordCount(currentNotesMarkdown);
    if (scratchpadSaveStatus) {
      scratchpadSaveStatus.textContent = currentNotesMarkdown.trim() ? "Saved" : "";
      scratchpadSaveStatus.classList.remove("saving");
    }
    if (notesIndicator) notesIndicator.hidden = !currentNotesMarkdown.trim();

    renderLiveScratchpad();
  }

  function saveCurrentNotes() {
    if (!currentWatchVideo) return;
    if (!state.notes) state.notes = {};

    const text = currentNotesMarkdown;
    if (text.trim().length > 0) {
      state.notes[currentWatchVideo.id] = {
        text,
        updatedAt: Date.now(),
        title: currentWatchVideo.title,
        channel: currentWatchVideo.channel,
        thumb: currentWatchVideo.thumb,
        category: currentWatchVideo.category,
      };
    } else {
      delete state.notes[currentWatchVideo.id];
    }

    saveState();
    if (scratchpadSaveStatus) {
      scratchpadSaveStatus.textContent = "Saved";
      scratchpadSaveStatus.classList.remove("saving");
    }
    if (notesIndicator) notesIndicator.hidden = !text.trim();
    updateWordCount(text);
    updateStudiedBadge();
  }

  function deleteNote(id) {
    if (!confirm("Are you sure you want to clear your study notes for this video?")) return;
    if (state.notes && state.notes[id]) {
      delete state.notes[id];
      saveState();
      updateStudiedBadge();
      currentNotesMarkdown = "";
      activeNoteLine = 0;
      renderLiveScratchpad();
      if (scratchpadSaveStatus) scratchpadSaveStatus.textContent = "";
      if (notesIndicator) notesIndicator.hidden = true;
      updateWordCount("");
      showToast("Notes cleared");
      if (window.location.pathname.startsWith("/studied")) {
        renderStudiedFeed();
      }
    }
  }

  function exportNotes() {
    if (!currentWatchVideo) return;
    const content = currentNotesMarkdown.trim();
    if (!content) {
      showToast("No notes to export yet.");
      return;
    }
    const safeTitle = (currentWatchVideo.title || "study-notes")
      .replace(/[\\/:*?"<>|]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const filename = `${safeTitle}.md`;
    const md = `# Study Notes: ${currentWatchVideo.title}
- **Channel**: ${currentWatchVideo.channel}
- **Category**: ${currentWatchVideo.category || "General"}
- **URL**: ${window.location.origin || "https://fmhytube.suntown.town"}/v/${currentWatchVideo.id}
- **Date**: ${new Date().toLocaleDateString()}

---

${content}
`;
    // 1. Copy to clipboard
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(md).catch(() => {});
    }

    // 2. Download as .md file for Obsidian vaults
    try {
      const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Downloaded .md note & copied to clipboard!");
    } catch {
      showToast("Notes copied to clipboard as Markdown!");
    }
  }

  // Feature 3: Share video with current timestamp deep link
  async function shareCurrentVideo() {
    if (!currentWatchVideo) return;
    const v = currentWatchVideo;
    let shareUrl = `${window.location.origin}/v/${encodeURIComponent(v.id)}`;
    let toastMsg = "Video link copied to clipboard!";

    if (playerCurrentSeconds >= 10) {
      shareUrl += `?t=${Math.floor(playerCurrentSeconds)}`;
      toastMsg = `Video link copied at ${formatTimestamp(playerCurrentSeconds)}!`;
    }

    const isFmhyHost = document.documentElement.classList.contains("brand-fmhy");
    const brandName = isFmhyHost ? "fmhytube" : "suntube";
    const shareData = {
      title: v.title ? `${v.title} — ${brandName}` : brandName,
      text: `Watch "${v.title}" on ${brandName}`,
      url: shareUrl,
    };

    // 1. Native Web Share API
    if (navigator.share) {
      try {
        await navigator.share(shareData);
        showToast("Shared successfully!");
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }

    // 2. Clipboard API
    if (navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        showToast(toastMsg);
        return;
      } catch {}
    }

    // 3. Fallback textarea copy
    try {
      const ta = document.createElement("textarea");
      ta.value = shareUrl;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      if (ok) {
        showToast(toastMsg);
        return;
      }
    } catch {}

    window.prompt("Copy video link:", shareUrl);
  }

  function setupStudioScratchpad() {
    if (!tabBtnScratchpad || !tabBtnRelated) return;

    tabBtnScratchpad.addEventListener("click", () => switchStudioTab("scratchpad"));
    tabBtnRelated.addEventListener("click", () => switchStudioTab("related"));
    if (tabBtnPlaylist) tabBtnPlaylist.addEventListener("click", () => switchStudioTab("playlist"));

    // Formatting Toolbar (prevent mousedown from stealing focus/selection from active line)
    if (scratchpadToolbar) {
      scratchpadToolbar.addEventListener("mousedown", (e) => {
        if (e.target.closest(".tb-btn")) e.preventDefault();
      });
      scratchpadToolbar.addEventListener("click", (e) => {
        const btn = e.target.closest(".tb-btn[data-action]");
        if (btn) {
          const action = btn.getAttribute("data-action");
          if (action) applyObsidianFormatting(action);
        }
      });
    }

    // Unified Live Preview Canvas
    if (scratchpadLiveCanvas) {
      let switchingNoteLine = false;

      scratchpadLiveCanvas.addEventListener("mousedown", (e) => {
        if (e.button !== 0) return;
        if (
          e.target.closest(".obs-active-input") ||
          e.target.closest(".obs-ts-badge") ||
          e.target.closest(".obs-checkbox-widget") ||
          e.target.closest("a.obs-link")
        ) {
          return;
        }
        e.preventDefault();
        switchingNoteLine = true;

        const lineEl = e.target.closest("[data-line]");
        if (lineEl) {
          const idx = Number(lineEl.getAttribute("data-line"));
          if (!isNaN(idx)) {
            activeNoteLine = idx;
            renderLiveScratchpad({ focusActive: true, caretPos: "end" });
            switchingNoteLine = false;
            return;
          }
        }

        const lines = getNoteLines();
        if (lines[lines.length - 1].trim() !== "") {
          lines.push("");
          currentNotesMarkdown = lines.join("\n");
        }
        activeNoteLine = lines.length - 1;
        renderLiveScratchpad({ focusActive: true, caretPos: "end" });
        switchingNoteLine = false;
      });

      scratchpadLiveCanvas.addEventListener("click", (e) => {
        const tsBtn = e.target.closest(".obs-ts-badge");
        if (tsBtn) {
          e.preventDefault();
          e.stopPropagation();
          const sec = Number(tsBtn.getAttribute("data-seek"));
          if (!isNaN(sec)) seekPlayerTo(sec);
          return;
        }

        const checkWidget = e.target.closest(".obs-checkbox-widget");
        if (checkWidget) {
          e.stopPropagation();
          const lineIdx = Number(checkWidget.getAttribute("data-line"));
          const lines = getNoteLines();
          if (!isNaN(lineIdx) && lineIdx >= 0 && lineIdx < lines.length) {
            if (checkWidget.checked) {
              lines[lineIdx] = lines[lineIdx].replace(/^([-*]\s+\[)\s*\]/, "$1x]");
            } else {
              lines[lineIdx] = lines[lineIdx].replace(/^([-*]\s+\[)[xX]\]/, "$1 ]");
            }
            currentNotesMarkdown = lines.join("\n");
            saveCurrentNotes();
            renderLiveScratchpad();
          }
          return;
        }
      });

      scratchpadLiveCanvas.addEventListener("input", (e) => {
        const ta = e.target.closest(".obs-active-input");
        if (!ta) return;
        const lines = getNoteLines();
        const idx = Number(ta.getAttribute("data-line"));
        if (isNaN(idx) || idx < 0 || idx >= lines.length) return;

        lines[idx] = ta.value;
        currentNotesMarkdown = lines.join("\n");

        // Update live heading/quote styling while typing
        const cls = getActiveInputClass(ta.value, false);
        ta.className = `obs-active-input ${cls}`.trim();
        autoSizeActiveInput(ta);
        updateWordCount(currentNotesMarkdown);

        if (scratchpadSaveStatus) {
          scratchpadSaveStatus.textContent = "Saving...";
          scratchpadSaveStatus.classList.add("saving");
        }
        clearTimeout(saveDebounceTimer);
        saveDebounceTimer = setTimeout(() => {
          saveCurrentNotes();
        }, 450);
      });

      scratchpadLiveCanvas.addEventListener("paste", (e) => {
        const ta = e.target.closest(".obs-active-input");
        if (!ta) return;
        const text = (e.clipboardData || window.clipboardData)?.getData("text");
        if (!text || !text.includes("\n")) return;

        e.preventDefault();
        const lines = getNoteLines();
        const idx = Number(ta.getAttribute("data-line"));
        const before = ta.value.slice(0, ta.selectionStart);
        const after = ta.value.slice(ta.selectionEnd);
        const pastedLines = text.split(/\r?\n/);
        pastedLines[0] = before + pastedLines[0];
        const lastIdx = pastedLines.length - 1;
        const endCaret = pastedLines[lastIdx].length;
        pastedLines[lastIdx] = pastedLines[lastIdx] + after;

        lines.splice(idx, 1, ...pastedLines);
        currentNotesMarkdown = lines.join("\n");
        activeNoteLine = idx + lastIdx;
        saveCurrentNotes();
        renderLiveScratchpad({ focusActive: true, caretPos: endCaret });
      });

      scratchpadLiveCanvas.addEventListener("keydown", (e) => {
        const ta = e.target.closest(".obs-active-input");
        if (!ta) return;
        const lines = getNoteLines();
        const idx = Number(ta.getAttribute("data-line"));
        if (isNaN(idx)) return;

        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
          e.preventDefault();
          applyObsidianFormatting("bold");
          return;
        }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
          e.preventDefault();
          applyObsidianFormatting("italic");
          return;
        }
        if (e.key === "Tab") {
          e.preventDefault();
          const start = ta.selectionStart;
          const end = ta.selectionEnd;
          ta.setRangeText("  ", start, end, "end");
          lines[idx] = ta.value;
          currentNotesMarkdown = lines.join("\n");
          saveCurrentNotes();
          return;
        }
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          const pos = ta.selectionStart;
          const val = ta.value;
          const left = val.slice(0, pos);
          const right = val.slice(pos);

          // Auto-continue or exit checklist / bullet list
          if (/^[-*]\s+\[[ xX]\]\s*/.test(left) && left.replace(/^[-*]\s+\[[ xX]\]\s*/, "") === "" && right === "") {
            lines[idx] = "";
            currentNotesMarkdown = lines.join("\n");
            saveCurrentNotes();
            renderLiveScratchpad({ focusActive: true, caretPos: 0 });
            return;
          }
          if (/^[-*]\s+/.test(left) && !/^[-*]\s+\[[ xX]\]/.test(left) && left.replace(/^[-*]\s+/, "") === "" && right === "") {
            lines[idx] = "";
            currentNotesMarkdown = lines.join("\n");
            saveCurrentNotes();
            renderLiveScratchpad({ focusActive: true, caretPos: 0 });
            return;
          }

          let nextPrefix = "";
          if (/^[-*]\s+\[[ xX]\]\s+/.test(left)) nextPrefix = "- [ ] ";
          else if (/^[-*]\s+/.test(left)) nextPrefix = "- ";

          lines[idx] = left;
          lines.splice(idx + 1, 0, nextPrefix + right);
          currentNotesMarkdown = lines.join("\n");
          activeNoteLine = idx + 1;
          saveCurrentNotes();
          renderLiveScratchpad({ focusActive: true, caretPos: nextPrefix.length });
          return;
        }
        if (e.key === "Backspace" && ta.selectionStart === 0 && ta.selectionEnd === 0 && idx > 0) {
          e.preventDefault();
          const joinPos = lines[idx - 1].length;
          lines[idx - 1] = lines[idx - 1] + lines[idx];
          lines.splice(idx, 1);
          currentNotesMarkdown = lines.join("\n");
          activeNoteLine = idx - 1;
          saveCurrentNotes();
          renderLiveScratchpad({ focusActive: true, caretPos: joinPos });
          return;
        }
        if (e.key === "ArrowUp" && ta.selectionStart === 0 && idx > 0) {
          e.preventDefault();
          activeNoteLine = idx - 1;
          renderLiveScratchpad({ focusActive: true, caretPos: "end" });
          return;
        }
        if (e.key === "ArrowDown" && ta.selectionEnd === ta.value.length && idx < lines.length - 1) {
          e.preventDefault();
          activeNoteLine = idx + 1;
          renderLiveScratchpad({ focusActive: true, caretPos: 0 });
          return;
        }
      });

      scratchpadLiveCanvas.addEventListener("focusout", (e) => {
        if (switchingNoteLine) return;
        const ta = e.target.closest(".obs-active-input");
        if (!ta) return;
        setTimeout(() => {
          if (switchingNoteLine || !scratchpadLiveCanvas) return;
          const activeEl = document.activeElement;
          if (activeEl && (scratchpadLiveCanvas.contains(activeEl) || (scratchpadToolbar && scratchpadToolbar.contains(activeEl)))) {
            return;
          }
          if (currentNotesMarkdown.trim().length > 0 && activeNoteLine !== -1) {
            activeNoteLine = -1;
            renderLiveScratchpad();
          }
        }, 0);
      });
    }

    if (btnInsertTimestamp) {
      btnInsertTimestamp.addEventListener("click", () => insertTimestampAtCursor());
    }

    if (btnExportNotes) {
      btnExportNotes.addEventListener("click", () => exportNotes());
    }

    if (btnDeleteNotes) {
      btnDeleteNotes.addEventListener("click", () => {
        if (currentWatchVideo) deleteNote(currentWatchVideo.id);
      });
    }
  }

  // ==========================================================================
  // Curated Watch Party Engine
  // ==========================================================================
  const PARTY_DRIFT_THRESHOLD = 1.5;

  const partyState = {
    ws: null,
    pusherClient: null,
    pusherChannel: null,
    inParty: false,
    roomId: null,
    isHost: false,
    userId: sessionStorage.getItem("party_user_id") || `u_${Math.random().toString(36).slice(2, 9)}`,
    username: localStorage.getItem("party_username") || "",
    isRemoteUpdate: false,
    remoteTimer: null,
    targetPlaybackTime: 0,
    lastPlayerState: "play",
    hasInteracted: false,
    participants: [],
    recommendations: [],
    votes: {},
    roomBoosts: {},
    activeSubtab: "recs",
  };
  sessionStorage.setItem("party_user_id", partyState.userId);

  // Deterministic Mulberry32 PRNG for synchronized room feeds
  function createSeededRandom(seedStr) {
    let h = 0x811c9dc5;
    for (let i = 0; i < seedStr.length; i++) {
      h ^= seedStr.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return function() {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }

  function rankPartyRoomVideos(candidates, categorySlug, roomId, votes = {}, roomBoosts = {}) {
    if (!candidates || !candidates.length) return [];
    const rng = createSeededRandom(`${roomId}_${categorySlug || "all"}`);

    let list = candidates;
    if (categorySlug) {
      list = candidates.filter(
        (v) => (v.categorySlug === categorySlug || v.category_slug === categorySlug || v.area === categorySlug)
      );
    }

    const scored = list.map((v) => {
      const vVotes = (votes[v.id]?.votes) || [];
      const voteScore = vVotes.length * 1000; // room-voted picks instantly jump to top

      // Combine room algorithm boosts across all participants
      const slug = (v.categorySlug || v.category_slug || v.area || "").toLowerCase();
      const boostCount = roomBoosts[slug] || 0;
      const boostMultiplier = 1.0 + (boostCount * 0.25);

      const qualityScore = Number(v.quality || 5);
      const roomJitter = 0.85 + 0.3 * rng();

      return {
        v,
        score: (voteScore + (qualityScore * boostMultiplier)) * roomJitter,
      };
    });

    scored.sort((a, b) => b.score - a.score);

    // Apply creator diversity so single channels don't cluster
    const picked = [];
    const channelCounts = new Map();
    const remaining = [];

    for (const item of scored) {
      const ch = item.v.channel || "YouTube";
      const c = channelCounts.get(ch) || 0;
      if (c < 3) {
        channelCounts.set(ch, c + 1);
        picked.push(item.v);
      } else {
        remaining.push(item.v);
      }
    }

    return [...picked, ...remaining];
  }

  function setRemoteUpdate(ms = 800) {
    partyState.isRemoteUpdate = true;
    if (partyState.remoteTimer) clearTimeout(partyState.remoteTimer);
    partyState.remoteTimer = setTimeout(() => {
      partyState.isRemoteUpdate = false;
    }, ms);
  }

  function sendParty(data) {
    if (!data.roomId && partyState.roomId) data.roomId = partyState.roomId;
    if (!data.userId && partyState.userId) data.userId = partyState.userId;
    if (!data.username && partyState.username) data.username = partyState.username;
    if (!data.id) data.id = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    // Use a single authoritative transport: Pusher/REST when active, WS only as offline fallback
    if (partyState.pusherChannel || typeof Pusher !== "undefined") {
      fetch("/api/party/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      }).catch(() => {});
    } else if (partyState.ws && partyState.ws.readyState === WebSocket.OPEN) {
      partyState.ws.send(JSON.stringify(data));
    }
  }

  function openPartyModal() {
    const isFmhyHost = document.documentElement.classList.contains("brand-fmhy");
    const heroTitle = document.getElementById("party-modal-hero-title");
    const createText = document.getElementById("party-modal-create-text");
    if (heroTitle) {
      heroTitle.textContent = isFmhyHost ? "Watch Together on FMHYTube" : "Watch Together on Suntube";
    }
    if (createText) {
      createText.textContent = isFmhyHost ? "Create Study Room" : "Create Watch Party";
    }
    if (partySetupUsername) partySetupUsername.value = partyState.username || "";
    if (partySetupCode) partySetupCode.value = "";
    if (partyModal) partyModal.hidden = false;
  }

  function closePartyModal() {
    if (partyModal) partyModal.hidden = true;
  }

  function syncPlayerToPartyState(targetTime, shouldPlay) {
    const iframe = document.getElementById("player-iframe");
    if (!iframe || !iframe.contentWindow) return;

    setRemoteUpdate();
    partyState.targetPlaybackTime = targetTime;

    const drift = Math.abs(playerCurrentSeconds - targetTime);
    if (drift > PARTY_DRIFT_THRESHOLD) {
      try {
        iframe.contentWindow.postMessage(
          JSON.stringify({
            event: "command",
            func: "seekTo",
            args: [targetTime, true],
          }),
          "*"
        );
      } catch {}
    }

    if (shouldPlay) {
      playPlayer();
    } else {
      pausePlayer();
    }
  }

  function renderPartyParticipants() {
    if (!partyParticipantsList || !partyParticipantsCount) return;
    const list = partyState.participants || [];
    partyParticipantsCount.textContent = `Viewers (${list.length})`;
    partyParticipantsList.innerHTML = list
      .map((p) => {
        const isCurrent = p.userId === partyState.userId;
        const initial = (p.username || "C").charAt(0).toUpperCase();
        return `
          <div class="party-participant-chip ${p.isHost ? "is-host" : ""}" title="${esc(p.username)}${p.isHost ? " (Host)" : ""}">
            <span class="party-chip-avatar">${initial}</span>
            <span class="party-chip-name">${esc(p.username)}${isCurrent ? " (You)" : ""}</span>
            ${p.isHost ? '<span class="party-chip-crown">👑</span>' : ""}
          </div>
        `;
      })
      .join("");
  }

  function renderPartyChatMessage(msg) {
    const isMe = msg.senderId === partyState.userId;
    const timeStr = new Date(msg.timestamp || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    function appendToContainer(container) {
      if (!container) return;
      const item = document.createElement("div");
      if (msg.isSystem) {
        item.className = "party-chat-msg party-chat-system";
        item.innerHTML = `<span>${esc(msg.text)}</span>`;
      } else {
        item.className = "party-chat-msg";
        item.innerHTML = `
          <div class="party-chat-meta">
            <strong class="party-chat-sender ${msg.isHost ? "is-host" : ""}">${esc(msg.sender || "Curator")}${msg.isHost ? " 👑" : ""}</strong>
            <span class="party-chat-time">${timeStr}</span>
          </div>
          <div class="party-chat-text ${isMe ? "is-me" : ""}">${esc(msg.text)}</div>
        `;
      }
      container.appendChild(item);
      container.scrollTop = container.scrollHeight;
    }

    appendToContainer(partyChatMessages);
    appendToContainer(pfcMessages);

    if (partyFloatingChat && partyFloatingChat.hidden && phbChatDot && !isMe) {
      phbChatDot.hidden = false;
    }
  }

  function syncCardVoteDOM(videoId, cardEl = null) {
    const card = cardEl || document.querySelector(`.video-card[data-id="${videoId}"]`);
    if (!card) return;

    const inParty = partyState.inParty;
    const vVotes = (inParty && partyState.votes && partyState.votes[videoId]?.votes) || [];
    const voteCount = vVotes.length;
    const hasVoted = inParty && vVotes.includes(partyState.userId);

    const quickActions = card.querySelector(".card-quick-actions");
    let voteBtn = card.querySelector(".card-party-vote-btn");

    if (inParty) {
      if (!voteBtn && quickActions) {
        voteBtn = document.createElement("button");
        voteBtn.className = `quick-btn card-party-vote-btn ${hasVoted ? "active" : ""}`;
        voteBtn.setAttribute("data-action", "party-vote");
        voteBtn.setAttribute("data-id", videoId);
        const cardTitle = card.querySelector(".card-title")?.getAttribute("title") || "";
        voteBtn.setAttribute("data-title", cardTitle);
        voteBtn.title = hasVoted ? "Remove vote" : "Suggest / Vote for Party";
        voteBtn.innerHTML = `
          <svg viewBox="0 0 24 24" width="13" height="13" fill="${hasVoted ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
          </svg>
        `;
        quickActions.prepend(voteBtn);
      } else if (voteBtn) {
        voteBtn.classList.toggle("active", hasVoted);
        voteBtn.title = hasVoted ? "Remove vote" : "Suggest / Vote for Party";
        const svg = voteBtn.querySelector("svg");
        if (svg) svg.setAttribute("fill", hasVoted ? "currentColor" : "none");
      }
    } else if (voteBtn) {
      voteBtn.remove();
    }

    const thumbWrap = card.querySelector(".card-thumb-wrap");
    if (!thumbWrap) return;
    let pill = thumbWrap.querySelector(".card-party-vote-pill");

    if (inParty && voteCount > 0) {
      if (!pill) {
        pill = document.createElement("div");
        pill.className = `card-party-vote-pill ${hasVoted ? "is-me" : ""}`;
        pill.setAttribute("data-action", "party-vote");
        pill.setAttribute("data-id", videoId);
        const cardTitle = card.querySelector(".card-title")?.getAttribute("title") || "";
        pill.setAttribute("data-title", cardTitle);
        pill.title = `${voteCount} vote${voteCount > 1 ? "s" : ""}`;
        pill.innerHTML = `
          <svg viewBox="0 0 24 24" width="10" height="10" fill="currentColor"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
          <span>${voteCount}</span>
        `;
        thumbWrap.appendChild(pill);
      } else {
        pill.className = `card-party-vote-pill ${hasVoted ? "is-me" : ""}`;
        pill.title = `${voteCount} vote${voteCount > 1 ? "s" : ""}`;
        const span = pill.querySelector("span");
        if (span) span.textContent = voteCount;
      }
    } else if (pill) {
      pill.remove();
    }
  }

  function updatePartyVotesUI(voteUpdate = null) {
    const votes = partyState.votes || {};
    const voteEntries = Object.values(votes).filter((e) => e && e.votes && e.votes.length > 0);
    const inParty = partyState.inParty;

    // 1. Update Homepage Party Bar suggestion button
    if (phbBtnVotes && phbVotesLabel) {
      if (inParty && voteEntries.length > 0) {
        phbBtnVotes.hidden = false;
        phbVotesLabel.textContent = `${voteEntries.length} Suggested`;
        const sorted = [...voteEntries].sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0));
        const top = sorted[0];
        phbBtnVotes.title = `Top suggestion: "${top.title}" (${top.votes.length} vote${top.votes.length > 1 ? "s" : ""}) - Click to play for room`;
      } else {
        phbBtnVotes.hidden = true;
      }
    }

    // 2. Toast notification to room members when someone votes
    if (voteUpdate && voteUpdate.senderId !== partyState.userId) {
      if (voteUpdate.action === "voted") {
        showToast(`🗳️ ${voteUpdate.senderName || "Curator"} voted for "${voteUpdate.title}"`);
      }
    }

    // 3. Real-time DOM update of video cards
    if (voteUpdate && voteUpdate.videoId) {
      syncCardVoteDOM(voteUpdate.videoId);
    } else {
      const cards = document.querySelectorAll(".video-card[data-id]");
      cards.forEach((card) => {
        const id = card.getAttribute("data-id");
        if (id) syncCardVoteDOM(id, card);
      });
    }
  }

  function togglePartyVote(targetId, title) {
    if (!partyState.inParty || !partyState.roomId) {
      showToast("Join or start a Watch Party to vote on videos");
      openPartyModal();
      return;
    }
    if (targetId) {
      sendParty({
        type: "party:vote_next",
        roomId: partyState.roomId,
        videoId: targetId,
        title: title || "",
      });
    }
  }

  function renderPartyShelf() {
    if (partyShelf) partyShelf.hidden = true;
  }

  function updatePartyUI() {
    const inParty = partyState.inParty;
    const codeDisplay = (partyState.roomId || "").toUpperCase();

    if (partyBtnDot) partyBtnDot.hidden = !inParty;
    if (partyTabBadge) partyTabBadge.hidden = !inParty;
    if (mastheadPartyDot) mastheadPartyDot.hidden = !inParty;
    if (sidebarPartyDot) sidebarPartyDot.hidden = !inParty;
    if (btnMastheadParty) btnMastheadParty.classList.toggle("in-party", inParty);
    if (partyGuestShield) partyGuestShield.hidden = true; // Open collaborative control

    // Homepage persistent bar & shelf
    if (partyHomeBar) {
      partyHomeBar.hidden = !inParty;
      if (inParty) {
        if (phbRoomCode) phbRoomCode.textContent = codeDisplay;
        if (phbViewers) {
          const count = partyState.participants.length || 1;
          phbViewers.textContent = `${count} viewer${count > 1 ? "s" : ""}`;
        }
      }
    }
    renderPartyShelf();

    if (pfcRoomCode && inParty) pfcRoomCode.textContent = codeDisplay;
    if (!inParty && partyFloatingChat) partyFloatingChat.hidden = true;

    // Watch studio drawer box
    if (partyIdleBox) partyIdleBox.hidden = inParty;
    if (partyActiveBox) partyActiveBox.hidden = !inParty;

    if (inParty) {
      if (partyRoomCodeDisplay) partyRoomCodeDisplay.textContent = codeDisplay;
      if (partyRoleBadge) {
        partyRoleBadge.textContent = partyState.isHost ? "Host" : "Member";
        partyRoleBadge.className = `party-role-badge ${partyState.isHost ? "is-host" : "is-guest"}`;
      }
      if (partyHostTools) partyHostTools.hidden = false;
      if (partyGuestTools) partyGuestTools.hidden = true;
      renderPartyParticipants();
    }
  }

  const seenPartyMsgIds = new Set();

  async function handlePartyMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.id && msg.type === "party:chat") {
      if (seenPartyMsgIds.has(msg.id)) return;
      seenPartyMsgIds.add(msg.id);
      if (seenPartyMsgIds.size > 200) {
        const first = seenPartyMsgIds.values().next().value;
        seenPartyMsgIds.delete(first);
      }
    }
    try {
      if (msg.type === "party:sync_state") {
        partyState.inParty = true;
        partyState.roomId = msg.roomId;
        partyState.isHost = Boolean(msg.isHost);
        partyState.participants = msg.participants || [];
        partyState.votes = msg.votes || {};
        partyState.recommendations = msg.recommendations || [];
        partyState.roomBoosts = msg.roomBoosts || {};

        sessionStorage.setItem("party_room_id", partyState.roomId);
        if (partyState.username) sessionStorage.setItem("party_username", partyState.username);

        updatePartyUI();
        updatePartyVotesUI();

        if (msg.category && msg.category !== currentCategory) {
          currentCategory = msg.category;
          renderChips();
        }

        if (msg.videoId) {
          if (!currentWatchVideo || currentWatchVideo.id !== msg.videoId) {
            setRemoteUpdate(2500);
            await openWatch(msg.videoId, msg.playbackTime);
            if (!partyState.isHost && msg.isPlaying) {
              if (partyAutoplayGate) partyAutoplayGate.hidden = false;
            }
          } else {
            syncPlayerToPartyState(msg.playbackTime, msg.isPlaying);
          }
        } else {
          // Stay on the full homepage feed together with the synchronized room feed
          if (watchView && !watchView.classList.contains("miniplayer-mode")) {
            watchView.hidden = true;
          }
          if (appEl) appEl.hidden = false;
          if (chipsBar) chipsBar.style.display = "";
          if (chipsWrapper) chipsWrapper.style.display = "";
          document.body.classList.remove("watching-mode", "cinema-mode");
          const targetPath = buildFeedPath(`/party/${partyState.roomId}`, currentCategory);
          if (currentRouteKey() !== targetPath) {
            replaceAppState(targetPath);
          }
          showToast(`Watch Party room ${partyState.roomId.toUpperCase()} active! Home feed synchronized.`);
          handleRoute();
        }
      } else if (msg.type === "party:feed_filter") {
        if (msg.senderId !== partyState.userId) {
          currentCategory = msg.category || "";
          renderChips();
          const targetPath = buildFeedPath(`/party/${partyState.roomId}`, currentCategory);
          if (currentRouteKey() !== targetPath) {
            navigateToPath(targetPath);
          } else {
            handleRoute();
          }
          showToast(`${msg.sender || "Room"} switched feed to ${msg.categoryLabel || "All"}`);
        }
      } else if (msg.type === "party:playback_action") {
        if (msg.senderId !== partyState.userId) {
          syncPlayerToPartyState(msg.playbackTime, msg.action === "play");
          if (msg.sender) {
            showToast(`${msg.sender} ${msg.action === "play" ? "resumed" : "paused"} playback`);
          }
        }
      } else if (msg.type === "party:heartbeat") {
        if (msg.isPlaying) {
          const drift = Math.abs(playerCurrentSeconds - msg.playbackTime);
          if (drift > PARTY_DRIFT_THRESHOLD) {
            syncPlayerToPartyState(msg.playbackTime, msg.isPlaying);
          }
        }
      } else if (msg.type === "party:video_changed") {
        if (msg.recommendations) {
          partyState.recommendations = msg.recommendations;
        }
        if (msg.videoId && (!currentWatchVideo || currentWatchVideo.id !== msg.videoId)) {
          setRemoteUpdate(2500);
          await openWatch(msg.videoId, 0);
          showToast(`${msg.sender || "Someone"} launched a video for the room`);
        }
      } else if (msg.type === "party:promoted_to_host") {
        partyState.isHost = true;
        updatePartyUI();
        showToast("👑 You are now the Watch Party host!");
      } else if (msg.type === "party:participants") {
        partyState.participants = msg.participants || [];
        const prevBoosts = JSON.stringify(partyState.roomBoosts || {});
        if (msg.roomBoosts) partyState.roomBoosts = msg.roomBoosts;
        renderPartyParticipants();
        if (phbViewers) {
          const count = partyState.participants.length || 1;
          phbViewers.textContent = `${count} viewer${count > 1 ? "s" : ""}`;
        }
        if (msg.roomBoosts && JSON.stringify(msg.roomBoosts) !== prevBoosts && (!currentWatchVideo || (watchView && watchView.hidden))) {
          handleRoute();
        }
      } else if (msg.type === "party:chat") {
        renderPartyChatMessage(msg);
      } else if (msg.type === "party:votes") {
        partyState.votes = msg.votes || {};
        updatePartyVotesUI(msg.voteUpdate);
        if (!currentWatchVideo || (watchView && watchView.hidden)) {
          handleRoute();
        }
      } else if (msg.type === "party:error") {
        showToast(msg.message || "Watch party error");
      }
    } catch (_) {}
  }

  async function connectPartySocket(roomId, isCreating = false) {
    const username = partyState.username || "Curator";
    const currentVid = currentWatchVideo ? currentWatchVideo.id : null;

    // 1. Authoritative Join via HTTP REST
    let syncMsg = null;
    try {
      const res = await fetch("/api/party/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomId: roomId || null,
          userId: partyState.userId,
          username,
          initialVideoId: currentVid,
          algorithm: state.algorithm || null,
        }),
      });
      if (res.ok) {
        syncMsg = await res.json();
      } else {
        const err = await res.json().catch(() => ({}));
        showToast(err.error || "Room not found. Check code or start a party.");
        return false;
      }
    } catch (e) {
      showToast("Network error joining party.");
      return false;
    }

    if (!syncMsg) return false;
    closePartyModal();
    await handlePartyMessage(syncMsg);

    // 2. Real-time Pusher WebSockets (instant delivery on production & local; lazy-loaded on demand)
    let pusherActive = false;
    if (partyState.roomId) {
      await ensurePusherLoaded().catch(() => {});
    }
    if (typeof Pusher !== "undefined" && partyState.roomId) {
      try {
        if (partyState.pusherChannel) {
          try { partyState.pusherChannel.unbind_all(); } catch (_) {}
        }
        if (partyState.pusherChannel && partyState.pusherClient) {
          try { partyState.pusherClient.unsubscribe(`party-${partyState.roomId}`); } catch (_) {}
        }
        if (!partyState.pusherClient) {
          partyState.pusherClient = new Pusher("26943621bd43b1a007c2", {
            cluster: "eu",
            forceTLS: true,
          });
        }
        const channelName = `party-${partyState.roomId}`;
        const channel = partyState.pusherClient.subscribe(channelName);
        partyState.pusherChannel = channel;
        channel.unbind_all();

        channel.bind_global((eventName, data) => {
          if (!data) return;
          const msg = typeof data === "string" ? JSON.parse(data) : data;
          if (!msg.type) msg.type = eventName;
          handlePartyMessage(msg);
        });
        pusherActive = true;
      } catch (e) {
        console.error("Pusher setup error:", e);
      }
    }

    // 3. Native WebSocket fallback (only when Pusher is unavailable)
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
    if (!pusherActive && isLocalhost) {
      const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${proto}//${window.location.host}/api/party/ws`;
      try {
        if (partyState.ws) {
          try { partyState.ws.close(); } catch (_) {}
          partyState.ws = null;
        }
        const ws = new WebSocket(wsUrl);
        partyState.ws = ws;

        ws.onopen = () => {
          ws.send(JSON.stringify({
            type: "party:join",
            roomId: partyState.roomId || roomId || null,
            userId: partyState.userId,
            username,
            initialVideoId: currentVid,
          algorithm: state.algorithm || null,
          }));
        };

        ws.onmessage = async (event) => {
          try {
            const msg = JSON.parse(event.data);
            await handlePartyMessage(msg);
          } catch (_) {}
        };
      } catch (_) {}
    }

    return true;
  }

  function leaveCurrentParty() {
    if (partyState.roomId) {
      sendParty({
        type: "party:leave",
        roomId: partyState.roomId,
        userId: partyState.userId,
        username: partyState.username,
      });
    }
    if (partyState.pusherChannel && partyState.pusherClient) {
      try {
        partyState.pusherClient.unsubscribe(`party-${partyState.roomId}`);
      } catch (_) {}
      partyState.pusherChannel = null;
    }
    if (partyState.ws) {
      try { partyState.ws.close(); } catch (_) {}
      partyState.ws = null;
    }
    try {
      sessionStorage.removeItem("party_room_id");
    } catch (_) {}
    if (partyShelf) partyShelf.hidden = true;
    partyState.inParty = false;
    partyState.roomId = null;
    partyState.isHost = false;
    partyState.participants = [];
    partyState.votes = {};
    partyState.recommendations = [];
    if (window.location.pathname.startsWith("/party")) {
      navigateToPath("/");
    }
    updatePartyUI();
    updatePartyVotesUI();
    if (partyAutoplayGate) partyAutoplayGate.hidden = true;
    showToast("Left watch party");
  }

  function setupWatchParty() {
    if (tabBtnParty) {
      tabBtnParty.addEventListener("click", () => switchStudioTab("party"));
    }
    if (watchBtnParty) {
      watchBtnParty.addEventListener("click", () => switchStudioTab("party"));
    }

    // Topbar and Sidebar Party Triggers
    if (btnMastheadParty) {
      btnMastheadParty.addEventListener("click", () => {
        if (partyState.inParty) {
          if (partyFloatingChat) {
            partyFloatingChat.hidden = !partyFloatingChat.hidden;
            if (!partyFloatingChat.hidden && pfcInput) pfcInput.focus();
            if (!partyFloatingChat.hidden && phbChatDot) phbChatDot.hidden = true;
          }
        } else {
          openPartyModal();
        }
      });
    }

    if (navParty) {
      navParty.addEventListener("click", (e) => {
        e.preventDefault();
        if (partyState.inParty) {
          if (partyFloatingChat) {
            partyFloatingChat.hidden = false;
            if (pfcInput) pfcInput.focus();
            if (phbChatDot) phbChatDot.hidden = true;
          }
        } else {
          openPartyModal();
        }
      });
    }

    // Homepage Party Bar Controls
    if (phbBtnVotes) {
      phbBtnVotes.addEventListener("click", () => {
        if (!partyState.inParty || !partyState.roomId) return;
        const voteEntries = Object.values(partyState.votes || {}).filter(
          (e) => e && e.votes && e.votes.length > 0
        );
        if (voteEntries.length === 0) {
          showToast("No suggested videos yet. Vote on any video card to suggest one!");
          return;
        }
        voteEntries.sort((a, b) => (b.votes?.length || 0) - (a.votes?.length || 0));
        const topPick = voteEntries[0];
        if (topPick && topPick.videoId) {
          showToast(`Playing top suggestion: ${topPick.title}`);
          sendParty({
            type: "party:change_video",
            roomId: partyState.roomId,
            videoId: topPick.videoId,
          });
          openWatch(topPick.videoId, 0);
        }
      });
    }

    if (phbBtnChat) {
      phbBtnChat.addEventListener("click", () => {
        if (!partyFloatingChat) return;
        partyFloatingChat.hidden = !partyFloatingChat.hidden;
        if (!partyFloatingChat.hidden) {
          if (pfcInput) pfcInput.focus();
          if (phbChatDot) phbChatDot.hidden = true;
        }
      });
    }

    if (pfcClose) {
      pfcClose.addEventListener("click", () => {
        if (partyFloatingChat) partyFloatingChat.hidden = true;
      });
    }

    if (pfcForm) {
      pfcForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = (pfcInput?.value || "").trim();
        if (!text || !partyState.roomId) return;
        sendParty({
          type: "party:chat",
          roomId: partyState.roomId,
          text,
        });
        if (pfcInput) pfcInput.value = "";
      });
    }

    if (phbBtnInvite) {
      phbBtnInvite.addEventListener("click", () => {
        if (!partyState.roomId) return;
        const url = `${window.location.origin}/party/${partyState.roomId}`;
        navigator.clipboard.writeText(url).then(
          () => showToast("Party invite link copied!"),
          () => prompt("Copy this party link:", url)
        );
      });
    }

    if (phbBtnLeave) {
      phbBtnLeave.addEventListener("click", leaveCurrentParty);
    }

    if (btnPartyToHome) {
      btnPartyToHome.addEventListener("click", () => {
        minimizeToMiniplayer();
      });
    }

    // Homepage Setup Modal
    if (btnPartyModalCreate) {
      btnPartyModalCreate.addEventListener("click", async () => {
        const nameVal = (partySetupUsername?.value || "").trim() || "Curator";
        partyState.username = nameVal;
        localStorage.setItem("party_username", nameVal);

        const labelSpan = btnPartyModalCreate.querySelector("span");
        const origText = labelSpan ? labelSpan.textContent : "Start Party";
        btnPartyModalCreate.disabled = true;
        if (labelSpan) labelSpan.textContent = "Creating Room...";

        const ok = await connectPartySocket(null, true);

        btnPartyModalCreate.disabled = false;
        if (labelSpan) labelSpan.textContent = origText;

        if (ok) {
          closePartyModal();
          showToast(`Room ${partyState.roomId.toUpperCase()} active! Browse and click any video to watch together.`);
          if (partyFloatingChat) {
            partyFloatingChat.hidden = false;
          }
          if (partyHomeBar) {
            partyHomeBar.classList.add("party-bar-active");
            partyHomeBar.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        }
      });
    }

    if (btnPartyModalJoin) {
      btnPartyModalJoin.addEventListener("click", async () => {
        const codeVal = (partySetupCode?.value || "").trim().toLowerCase();
        if (!codeVal) {
          showToast("Please enter a room code");
          if (partySetupCode) partySetupCode.focus();
          return;
        }
        const nameVal = (partySetupUsername?.value || "").trim() || "Curator";
        partyState.username = nameVal;
        localStorage.setItem("party_username", nameVal);

        const origText = btnPartyModalJoin.textContent;
        btnPartyModalJoin.disabled = true;
        btnPartyModalJoin.textContent = "Joining...";

        const ok = await connectPartySocket(codeVal, false);

        btnPartyModalJoin.disabled = false;
        btnPartyModalJoin.textContent = origText;

        if (ok) {
          closePartyModal();
          showToast(`Joined Watch Party: ${partyState.roomId.toUpperCase()}`);
          if (partyFloatingChat) {
            partyFloatingChat.hidden = false;
          }
          if (partyHomeBar) {
            partyHomeBar.classList.add("party-bar-active");
            partyHomeBar.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        }
      });
    }

    if (btnClosePartyModal) {
      btnClosePartyModal.addEventListener("click", closePartyModal);
    }

    if (partyModal) {
      partyModal.addEventListener("click", (e) => {
        if (e.target === partyModal) closePartyModal();
      });
    }

    // Watch Studio Drawer Controls
    if (btnPartyCreate) {
      btnPartyCreate.addEventListener("click", async () => {
        const nameVal = (partyUsernameInput?.value || "").trim() || "Curator";
        partyState.username = nameVal;
        localStorage.setItem("party_username", nameVal);
        btnPartyCreate.disabled = true;
        const ok = await connectPartySocket(null, true);
        btnPartyCreate.disabled = false;
        if (ok) {
          switchStudioTab("party");
          showToast(`Watch Party room ${partyState.roomId.toUpperCase()} active!`);
        }
      });
    }

    if (btnPartyJoin) {
      btnPartyJoin.addEventListener("click", async () => {
        const codeVal = (partyCodeInput?.value || "").trim().toLowerCase();
        if (!codeVal) {
          showToast("Please enter a room code");
          if (partyCodeInput) partyCodeInput.focus();
          return;
        }
        const nameVal = (partyUsernameInput?.value || "").trim() || "Curator";
        partyState.username = nameVal;
        localStorage.setItem("party_username", nameVal);
        btnPartyJoin.disabled = true;
        const ok = await connectPartySocket(codeVal, false);
        btnPartyJoin.disabled = false;
        if (ok) {
          switchStudioTab("party");
          showToast(`Joined Watch Party: ${partyState.roomId.toUpperCase()}`);
        }
      });
    }

    if (btnCopyPartyLink) {
      btnCopyPartyLink.addEventListener("click", () => {
        if (!partyState.roomId) return;
        const vid = currentWatchVideo ? currentWatchVideo.id : "";
        const url = vid
          ? `${window.location.origin}/v/${vid}?party=${partyState.roomId}`
          : `${window.location.origin}/party/${partyState.roomId}`;
        navigator.clipboard.writeText(url).then(
          () => showToast("Party invite link copied!"),
          () => prompt("Copy this party link:", url)
        );
      });
    }

    if (btnPartyResync) {
      btnPartyResync.addEventListener("click", () => {
        if (partyState.isHost && partyState.roomId) {
          sendParty({
            type: "party:action",
            roomId: partyState.roomId,
            action: partyState.lastPlayerState || "play",
            currentTime: playerCurrentSeconds,
          });
          showToast(`Re-synced all viewers to ${formatTimestamp(playerCurrentSeconds)}`);
        }
      });
    }

    if (partyChatForm) {
      partyChatForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = (partyChatInput?.value || "").trim();
        if (!text || !partyState.roomId) return;
        sendParty({
          type: "party:chat",
          roomId: partyState.roomId,
          text,
        });
        if (partyChatInput) partyChatInput.value = "";
      });
    }

    if (btnLeaveParty) {
      btnLeaveParty.addEventListener("click", leaveCurrentParty);
    }

    if (btnPartyUnlock) {
      btnPartyUnlock.addEventListener("click", () => {
        partyState.hasInteracted = true;
        if (partyAutoplayGate) partyAutoplayGate.hidden = true;
        playPlayer();
        if (partyState.targetPlaybackTime > 0) {
          seekPlayerTo(partyState.targetPlaybackTime);
        }
      });
    }

    if (partyUsernameInput && partyState.username) {
      partyUsernameInput.value = partyState.username;
    }
  }
  // Related & Recommended Videos Engine for Watch Studio (Optimized for fast O(K) lookup)
  function renderRelatedVideos(v) {
    const relatedList = document.getElementById("watch-related-list");
    if (!relatedList) return;

    const currentId = v.id;
    const catSlug = (v.categorySlug || v.category_slug || v.area || "").toLowerCase().trim();
    const catName = (v.category || "").toLowerCase().trim();
    const all = DATA.videos || [];
    const matches = [];
    const seen = new Set([currentId]);

    // 1. Same category matches (cap at 18 to avoid scanning all 11,000 items)
    for (let i = 0; i < all.length && matches.length < 18; i++) {
      const x = all[i];
      if (seen.has(x.id)) continue;
      const xSlug = (x.categorySlug || x.category_slug || x.area || "").toLowerCase().trim();
      const xCat = (x.category || "").toLowerCase().trim();
      if ((catSlug && xSlug === catSlug) || (catName && xCat === catName)) {
        matches.push(x);
        seen.add(x.id);
      }
    }

    // 2. Same channel fallback
    if (matches.length < 24) {
      for (let i = 0; i < all.length && matches.length < 24; i++) {
        const x = all[i];
        if (seen.has(x.id)) continue;
        if (x.channel === v.channel) {
          matches.push(x);
          seen.add(x.id);
        }
      }
    }

    // 3. Top curated fallback
    if (matches.length < 24) {
      for (let i = 0; i < all.length && matches.length < 24; i++) {
        const x = all[i];
        if (seen.has(x.id)) continue;
        matches.push(x);
        seen.add(x.id);
      }
    }

    const renderItems = (items) => {
      if (!items || items.length === 0) {
        relatedList.innerHTML = `<div style="padding: 24px 16px; text-align: center; color: var(--yt-text-secondary); font-size: 13px;">No recommendations found in this category.</div>`;
        return;
      }
      items.forEach((item) => {
        item.categorySlug = item.categorySlug || item.category_slug || item.area || "";
        item.category_slug = item.category_slug || item.categorySlug;
        item.area = item.area || item.categorySlug;
        loadedVideosMap.set(item.id, item);
      });
      relatedList.innerHTML = items
        .slice(0, 24)
        .map((r) => {
          const dur = r.duration ? formatDuration(r.duration) : "";
          const thumbUrl = r.thumb || `https://i.ytimg.com/vi/${r.id}/hqdefault.jpg`;
          return `
          <a class="related-card" href="${videoHref(r.id)}" data-action="watch" data-id="${esc(r.id)}">
            <div class="related-thumb-wrap">
              <img class="related-thumb" src="${esc(thumbSrc(r.id, thumbUrl))}" alt="" loading="lazy" decoding="async" onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${esc(thumbUrl)}';}else{this.onerror=null;this.src='https://i.ytimg.com/vi/${esc(r.id)}/hqdefault.jpg';}" />
              ${dur ? `<span class="related-duration">${esc(dur)}</span>` : ""}
            </div>
            <div class="related-meta">
              <h4 class="related-title" data-orig-title="${esc(r.title)}" title="${cachedDeArrowTitle(r.id) ? `DeArrow: "${esc(cachedDeArrowTitle(r.id))}" (Original: "${esc(r.title)}")` : esc(r.title)}">${esc(cachedDeArrowTitle(r.id) || r.title)}</h4>
              <div class="related-channel">${esc(r.channel)}</div>
              ${formatVideoStats(r) ? `<div class="related-stats">${formatVideoStats(r)}</div>` : ""}
            </div>
          </a>`;
        })
        .join("");
      hydrateDeArrowTitles(relatedList);
    };

    renderItems(matches);

    // Enrich from live API only when client engine has fewer than 6 matches (saves D1 queries)
    if (catSlug && matches.length < 6) {
      fetch(`/api/feed?area=${encodeURIComponent(catSlug)}&limit=24&seen=${encodeURIComponent(currentId)}`)
        .then((r) => r.json())
        .then((data) => {
          if (data && Array.isArray(data.items) && data.items.length > 0) {
            const dismissedSet = new Set(state.dismissed || []);
            const fresh = data.items.filter((x) => x && x.id !== currentId && !dismissedSet.has(x.id));
            if (fresh.length > 0) renderItems(fresh);
          }
        })
        .catch(() => {});
    }
  }

  // Watch Full-Page Studio Player
  async function openWatch(videoId, explicitStartTime = null, { fromRoute = false, listId = null } = {}) {
    if (!videoId) return;
    lastReportedPlayerState = null;

    if (watchView) {
      watchView.classList.remove("miniplayer-mode");
      watchView.classList.remove("is-dragging");
      watchView.classList.remove("is-resizing");
      watchView.style.left = "";
      watchView.style.top = "";
      watchView.style.bottom = "";
      watchView.style.right = "";
      watchView.style.width = "";
    }
    if (watchBtnMini) watchBtnMini.classList.remove("active");

    const partyStageOverlay = document.getElementById("party-stage-overlay");
    if (partyStageOverlay) partyStageOverlay.hidden = true;

    // Immediately switch view to watch mode to eliminate layout flicker / desktop flash
    if (chipsBar) chipsBar.style.display = "none";
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (appEl) appEl.hidden = true;
    if (watchView) watchView.hidden = false;
    document.body.classList.add("watching-mode");
    document.documentElement.classList.remove("preload-watching");
    window.scrollTo({ top: 0, behavior: "instant" });
    applyCinemaMode();

    let v = loadedVideosMap.get(videoId) || (engine && engine.byId && engine.byId.get(videoId));
    if (!v) {
      try {
        const res = await fetch(`/api/video?id=${encodeURIComponent(videoId)}`);
        if (res.ok) {
          const row = await res.json();
          v = {
            id: row.id || videoId,
            title: row.title || "YouTube Video",
            channel: row.channel || "Curated Channel",
            channelId: row.channel_id || row.channelId || "",
            channelAvatar: row.channel_avatar || row.channelAvatar || "",
            category: row.category || "",
            categorySlug: row.category_slug || row.categorySlug || row.area || "",
            thumb: row.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
            published: row.published || new Date().toISOString(),
            views: row.views || 0,
            duration: row.duration || 0,
            description: row.description || "",
            quality: row.quality || 0,
          };
          loadedVideosMap.set(v.id, v);
        }
      } catch {}
    }
    if (!v) {
      v = (DATA.videos || []).find((x) => x.id === videoId || x.id.endsWith(videoId) || x.id.includes(videoId));
      if (v) loadedVideosMap.set(v.id, v);
    }
    // Shared Video Fallback: Allows ANY video ID to play immediately (no artificial 11-char block)
    if (!v && videoId && videoId.length >= 3) {
      v = {
        id: videoId,
        title: "YouTube Video",
        channel: "YouTube",
        channelAvatar: "",
        category: "Shared Video",
        categorySlug: "misc",
        thumb: `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
        published: new Date().toISOString(),
        views: 0,
        duration: 0,
        description: "",
      };
      loadedVideosMap.set(v.id, v);
    }
    if (!v) {
      showToast("Could not find the requested video.");
      if (chipsBar) chipsBar.style.display = "";
      if (chipsWrapper) chipsWrapper.style.display = "";
      if (appEl) {
        appEl.hidden = false;
        appEl.innerHTML = `
          <div class="empty-state" style="padding: 60px 20px; text-align: center;">
            <p style="font-size: 20px; font-weight: 700; margin-bottom: 8px;">Video not found</p>
            <p style="color: var(--yt-text-muted); margin-bottom: 20px;">The video link could not be loaded or is invalid.</p>
            <a href="/" class="btn-primary" style="display: inline-block; padding: 8px 18px; border-radius: 20px; background: var(--sun); color: #12100e; font-weight: 700; text-decoration: none;">Return to Home</a>
          </div>`;
      }
      return;
    }

    v.channelAvatar = v.channelAvatar || v.channel_avatar || "";
    v.categorySlug = v.categorySlug || v.category_slug || v.area || "";
    v.category_slug = v.categorySlug;
    v.area = v.categorySlug;

    currentWatchVideo = v;
    videoPlaybackStartTime = Date.now();

    // Record in history
    rememberSignalMeta(v.id, v);
    if (!state.history.includes(videoId)) {
      state.history.unshift(videoId);
      if (state.history.length > 200) state.history.pop();
    }
    saveState();

    if (!fromRoute) {
      const wasOnBrowse = !window.location.pathname.startsWith("/v/");
      prevRouteWasBrowse = wasOnBrowse;
      if (!listId && window.SuntubePlaylists && window.SuntubePlaylists.getActiveListId()) {
        if (!window.SuntubePlaylists.isVideoInActiveContext(v.id)) {
          window.SuntubePlaylists.clearContext();
        }
      }
      const effectiveListId = listId || (window.SuntubePlaylists && window.SuntubePlaylists.getActiveListId()) || "";
      const qParts = [];
      if (partyState && partyState.inParty && partyState.roomId) qParts.push(`party=${encodeURIComponent(partyState.roomId)}`);
      if (effectiveListId && effectiveListId !== "__shared__") qParts.push(`list=${encodeURIComponent(effectiveListId)}`);
      const cleanUrl = `/v/${encodeURIComponent(v.id)}${qParts.length ? `?${qParts.join("&")}` : ""}`;
      if (window.location.pathname + window.location.search !== cleanUrl) {
        pushAppState(cleanUrl);
      }
    }

    const iframe = document.getElementById("player-iframe");
    const titleEl = document.getElementById("watch-title");
    const avatarEl = document.getElementById("watch-avatar");
    const channelNameEl = document.getElementById("watch-channel-name");
    const statsEl = document.getElementById("watch-stats");
    const descEl = document.getElementById("watch-desc-text");
    lastReportedPlayerState = null;
    const likeBtn = document.getElementById("watch-btn-like");
    const laterBtn = document.getElementById("watch-btn-later");

    // Resolve resume/start timestamp (Feature 1 & Feature 3)
    let startSec = 0;
    if (typeof explicitStartTime === "number" && explicitStartTime >= 0) {
      startSec = Math.floor(explicitStartTime);
    } else if (state.progress && state.progress[v.id] && !state.progress[v.id].completed && state.progress[v.id].seconds > 10) {
      startSec = Math.floor(state.progress[v.id].seconds);
      showToast(`Resuming from ${formatTimestamp(startSec)}`);
    }

    playerCurrentSeconds = startSec;
    if (ytIframeReady && iframe.src && iframe.src.includes("youtube.com/embed/") && iframe.contentWindow) {
      iframe.contentWindow.postMessage(
        JSON.stringify({
          event: "command",
          func: "loadVideoById",
          args: [{ videoId: v.id, startSeconds: startSec }],
        }),
        "*"
      );
      registerIframeListeners();
    } else {
      ytIframeReady = false;
      const originParam = `&origin=${encodeURIComponent(window.location.origin)}`;
      iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(v.id)}?autoplay=1&enablejsapi=1&playsinline=1&rel=0&iv_load_policy=3${originParam}${startSec > 0 ? `&start=${startSec}` : ""}`;
      iframe.onload = () => {
        registerIframeListeners();
        setTimeout(registerIframeListeners, 500);
        setTimeout(registerIframeListeners, 1500);
      };
    }

    const ytOutBtn = document.getElementById("watch-btn-youtube");
    if (ytOutBtn) {
      const baseYtUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
      ytOutBtn.href = startSec > 0 ? `${baseYtUrl}&t=${startSec}s` : baseYtUrl;
      ytOutBtn.onclick = () => {
        const cur = playerCurrentSeconds >= 10 ? Math.floor(playerCurrentSeconds) : startSec;
        ytOutBtn.href = cur > 0 ? `${baseYtUrl}&t=${cur}s` : baseYtUrl;
      };
    }

    if (partyState && partyState.inParty && !partyState.isRemoteUpdate) {
      sendParty({
        type: "party:change_video",
        roomId: partyState.roomId,
        videoId: v.id,
      });
    }
    titleEl.textContent = cleanMojibake(v.title);
    const fallbackAvatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(v.channel || "C")}&background=333&color=fff`;
    avatarEl.referrerPolicy = "no-referrer";
    avatarEl.onerror = () => {
      if (avatarEl.dataset.fallbackApplied) {
        avatarEl.style.display = "none";
        return;
      }
      avatarEl.dataset.fallbackApplied = "1";
      avatarEl.src = fallbackAvatarUrl;
    };
    delete avatarEl.dataset.fallbackApplied;
    avatarEl.style.display = "";
    avatarEl.src = v.channelAvatar || fallbackAvatarUrl;
    avatarEl.style.cursor = "pointer";
    avatarEl.onclick = () => {
      minimizeToMiniplayer({ skipHistory: true });
      navigateToPath(`/channel/${encodeURIComponent(v.channel)}`);
    };
    channelNameEl.textContent = v.channel;
    channelNameEl.style.cursor = "pointer";
    channelNameEl.onclick = () => {
      minimizeToMiniplayer({ skipHistory: true });
      navigateToPath(`/channel/${encodeURIComponent(v.channel)}`);
    };
    statsEl.textContent = formatVideoStats(v, "  •  ");
    descEl.textContent = cleanMojibake(v.description) || "Loading verified description from archives...";
    const descBox = document.getElementById("watch-desc-box");
    if (descBox) {
      descBox.classList.remove("is-expanded");
      descBox.onclick = (e) => {
        if (e.target.closest("a") || window.getSelection()?.toString()) return;
        descBox.classList.toggle("is-expanded");
      };
    }

    // Miniplayer Metadata Sync
    const miniTitle = document.getElementById("miniplayer-title");
    const miniChannel = document.getElementById("miniplayer-channel");
    if (miniTitle) miniTitle.textContent = cleanMojibake(v.title);
    if (miniChannel) miniChannel.textContent = v.channel;

    // Breadcrumb and links
    if (crumbCat) {
      crumbCat.textContent = v.category || "Curated";
      crumbCat.style.cursor = "pointer";
      crumbCat.onclick = () => {
        minimizeToMiniplayer({ skipHistory: true });
        navigateToPath(buildFeedPath("/", v.categorySlug || ""));
      };
    }
    if (crumbTitle) crumbTitle.textContent = cleanMojibake(v.title);
    if (watchChannelFilterBtn) {
      watchChannelFilterBtn.onclick = () => {
        minimizeToMiniplayer({ skipHistory: true });
        navigateToPath(`/channel/${encodeURIComponent(v.channel)}`);
      };
    }

    // SponsorBlock & DeArrow Integration
    loadSponsorBlock(v.id);
    loadDeArrowWatchTitle(v);
    loadReturnDislike(v);

    // Load Scratchpad & Recommendations
    loadScratchpadForVideo(v);
    renderRelatedVideos(v);

    // Default to Recommended tab (or user's saved tab)
    switchStudioTab(state.activeStudioTab || "related");

    // JIT Description & Metadata Enrichment
    fetch(`/api/video?id=${encodeURIComponent(v.id)}`)
      .then((r) => r.json())
      .then((full) => {
        if (!full || full.error) return;
        full.categorySlug = full.categorySlug || full.category_slug || full.area || "";
        full.category_slug = full.category_slug || full.categorySlug;
        full.area = full.area || full.categorySlug;
        loadedVideosMap.set(full.id, full);
        if (full.description) {
          descEl.textContent = cleanMojibake(full.description);
        } else {
          descEl.textContent = "No description provided by creator.";
        }
        const enrichedStats = formatVideoStats(full, "  •  ");
        if (enrichedStats) {
          statsEl.textContent = enrichedStats;
        }
      })
      .catch(() => {
        if (!v.description) descEl.textContent = "No description provided by creator.";
      });

    if (likeBtn) {
      likeBtn.setAttribute("data-id", v.id);
      likeBtn.onclick = null;
    }
    if (laterBtn) {
      laterBtn.setAttribute("data-id", v.id);
      laterBtn.onclick = null;
    }
    const playlistWatchBtn = document.getElementById("watch-btn-playlist");
    if (playlistWatchBtn) {
      playlistWatchBtn.setAttribute("data-id", v.id);
      playlistWatchBtn.onclick = null;
    }
    if (window.SuntubePlaylists) {
      const urlListId = listId || new URLSearchParams(window.location.search).get("list") || null;
      window.SuntubePlaylists.syncWatchUI(v.id, urlListId);
    }
    updateUIButtons();
  }

  function closeWatch(forceStop = false) {
    if (!forceStop && currentWatchVideo && watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode")) {
      minimizeToMiniplayer();
      return;
    }



    lastReportedPlayerState = null;
    const likeBtn = document.getElementById("watch-btn-like");
    const laterBtn = document.getElementById("watch-btn-later");
    if (likeBtn) likeBtn.removeAttribute("data-id");
    if (laterBtn) laterBtn.removeAttribute("data-id");

    // Feature 1: Persist progress on close
    if (currentWatchVideo && currentWatchVideo.id && playerCurrentSeconds >= 10) {
      const dur = currentWatchVideo.duration || 0;
      state.progress = state.progress || {};
      const isDone = dur > 0 && playerCurrentSeconds / dur >= 0.95;
      state.progress[currentWatchVideo.id] = {
        id: currentWatchVideo.id,
        title: currentWatchVideo.title,
        channel: currentWatchVideo.channel,
        thumb: currentWatchVideo.thumb,
        duration: dur,
        seconds: isDone ? 0 : playerCurrentSeconds,
        completed: isDone,
        updatedAt: Date.now(),
      };
      saveState();
    }

    const iframe = document.getElementById("player-iframe");
    ytIframeReady = false;
    if (iframe) iframe.src = "";
    if (watchView) {
      watchView.classList.remove("miniplayer-mode");
      watchView.classList.remove("is-dragging");
      watchView.classList.remove("is-resizing");
      watchView.style.left = "";
      watchView.style.top = "";
      watchView.style.bottom = "";
      watchView.style.right = "";
      watchView.style.width = "";
      watchView.hidden = true;
    }
    if (chipsBar) chipsBar.style.display = "";
    if (chipsWrapper) chipsWrapper.style.display = "";
    if (appEl) appEl.hidden = false;
    document.body.classList.remove("watching-mode", "cinema-mode");
    document.documentElement.classList.remove("preload-watching");
    if (watchBtnMini) watchBtnMini.classList.remove("active");

    const partyStageOverlay = document.getElementById("party-stage-overlay");
    if (partyStageOverlay) partyStageOverlay.hidden = true;
    currentWatchVideo = null;
    videoPlaybackStartTime = null;
    playerCurrentSeconds = 0;

    if (window.location.pathname.startsWith("/v/")) {
      let fallback;
      if (partyState && partyState.inParty && partyState.roomId) {
        fallback = buildFeedPath(`/party/${partyState.roomId}`, currentCategory);
      } else {
        fallback = (lastBrowsePath && !lastBrowsePath.startsWith("/v/"))
          ? lastBrowsePath
          : buildFeedPath("/", currentCategory);
      }
      replaceAppState(normalizePathUrl(fallback));
      if (!hasRenderedBrowseView) handleRoute();
    }
  }

  // Actions
  function toggleLike(id) {
    if (!id) return;
    state.likes = (state.likes || []).filter(Boolean);
    const idx = state.likes.indexOf(id);
    if (idx >= 0) {
      state.likes.splice(idx, 1);
      showToast("Removed from Liked Videos");
      if (window.location.pathname.startsWith("/liked")) {
        const cardEl = document.querySelector(`.video-card[data-id="${id}"]`);
        if (cardEl) {
          cardEl.style.transition = "opacity 0.2s ease, transform 0.2s ease";
          cardEl.style.opacity = "0";
          cardEl.style.transform = "scale(0.95)";
          setTimeout(() => {
            cardEl.remove();
            const remaining = document.querySelectorAll("#main-video-grid .video-card");
            const countSubtitle = document.getElementById("feed-count-subtitle");
            if (countSubtitle) {
              countSubtitle.textContent = `${remaining.length} ${remaining.length === 1 ? "video" : "videos"}`;
            }
            if (remaining.length === 0) {
              renderFeed([], "Liked Videos");
            }
          }, 200);
        }
      }
    } else {
      state.likes.push(id);
      rememberSignalMeta(id);
      showToast("Saved to Liked Videos");
    }
    saveState();
    updateUIButtons();
  }

  function toggleStudied(id) {
    if (!id) return;
    state.notes = state.notes || {};
    const existing = state.notes[id];
    const hasNote = Boolean(
      existing && (typeof existing === "string" ? existing.trim() : existing.text && existing.text.trim())
    );
    if (hasNote) {
      const prevNote = existing;
      delete state.notes[id];
      saveState();
      updateStudiedBadge();
      showToast("Removed from Studied", {
        label: "Undo",
        onClick: () => {
          state.notes[id] = prevNote;
          saveState();
          updateStudiedBadge();
          document.querySelectorAll(`[data-action="toggle-studied"][data-id="${id}"]`).forEach((btn) => {
            btn.classList.add("active");
            btn.setAttribute("title", "Marked as Studied");
          });
        },
      });
    } else {
      const v = loadedVideosMap.get(id) || (engine && engine.byId && engine.byId.get(id));
      rememberSignalMeta(id, v);
      state.notes[id] = {
        text: "Marked as studied.",
        updatedAt: Date.now(),
        title: v?.title || "",
        channel: v?.channel || "",
        thumb: v?.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
        category: v?.category || "",
      };
      saveState();
      updateStudiedBadge();
      showToast("Marked as Studied");
    }
    const isNowStudied = Boolean(state.notes[id]);
    document.querySelectorAll(`[data-action="toggle-studied"][data-id="${id}"]`).forEach((btn) => {
      btn.classList.toggle("active", isNowStudied);
      btn.setAttribute("title", isNowStudied ? "Marked as Studied" : "Mark as Studied");
    });
  }

  function toggleLater(id) {
    if (!id) return;
    state.later = (state.later || []).filter(Boolean);
    const idx = state.later.indexOf(id);
    if (idx >= 0) {
      state.later.splice(idx, 1);
      showToast("Removed from Watch Later");
      if (window.location.pathname.startsWith("/later")) {
        const cardEl = document.querySelector(`.video-card[data-id="${id}"]`);
        if (cardEl) {
          cardEl.style.transition = "opacity 0.2s ease, transform 0.2s ease";
          cardEl.style.opacity = "0";
          cardEl.style.transform = "scale(0.95)";
          setTimeout(() => {
            cardEl.remove();
            const remaining = document.querySelectorAll("#main-video-grid .video-card");
            const countSubtitle = document.getElementById("feed-count-subtitle");
            if (countSubtitle) {
              countSubtitle.textContent = `${remaining.length} ${remaining.length === 1 ? "video" : "videos"} saved`;
            }
            if (remaining.length === 0) {
              renderFeed([], "Watch Later");
            }
          }, 200);
        }
      }
    } else {
      state.later.push(id);
      const v = loadedVideosMap.get(id) || (engine && engine.byId && engine.byId.get(id));
      if (v) cacheLaterVideo(v);
      rememberSignalMeta(id, v);
      showToast("Saved to Watch Later");
    }
    saveState();
    updateUIButtons();
    updateBadges();
    updateFeedShelves();
  }

  function pickDismissReplacement() {
    const path = window.location.pathname || "/";
    const sp = new URLSearchParams(window.location.search);
    if (
      path.startsWith("/history") ||
      path.startsWith("/liked") ||
      path.startsWith("/later") ||
      path.startsWith("/studied") ||
      path.startsWith("/channel/") ||
      sp.has("q")
    ) {
      return null;
    }

    const dismissedSet = new Set(state.dismissed || []);
    const onScreen = new Set();
    document.querySelectorAll(".video-card[data-id]").forEach((card) => {
      const cid = card.getAttribute("data-id");
      if (cid) onScreen.add(cid);
    });
    const mutes = (state.algorithm && state.algorithm.mutes) || {};

    const pool = (DATA.videos || []).filter((v) => {
      if (!v || !v.id || dismissedSet.has(v.id) || onScreen.has(v.id)) return false;
      const slug = getCanonicalSlug(v);
      if (mutes[slug]) return false;
      if (currentCategory && slug !== currentCategory) return false;
      if (hasRuntimeFilter() && !matchesRuntimeFilter(v.duration)) return false;
      return true;
    });

    if (!pool.length) return null;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function dismissVideo(id) {
    if (!id) return;
    state.dismissed = (state.dismissed || []).filter(Boolean);
    if (!state.dismissed.includes(id)) {
      state.dismissed.push(id);
      saveState();
    }
    const safeId = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(id) : id;
    const swapped = [];
    let tickId = null;
    let doneId = null;

    function undoDismiss() {
      if (tickId) clearInterval(tickId);
      if (doneId) clearTimeout(doneId);
      state.dismissed = (state.dismissed || []).filter((x) => x !== id);
      saveState();
      swapped.forEach(({ el, placeholder }) => {
        if (placeholder.isConnected) {
          placeholder.replaceWith(el);
        }
      });
    }

    const canReplace = Boolean(pickDismissReplacement());
    const actionWord = canReplace ? "Replacing" : "Removing";

    document.querySelectorAll(`.video-card[data-id="${safeId}"]`).forEach((el) => {
      const placeholder = document.createElement("div");
      placeholder.className = "video-card-dismissed";
      placeholder.innerHTML = `
        <span class="video-card-dismissed-text">Video hidden</span>
        <span class="video-card-dismissed-timer">${actionWord} in 5s</span>
        <button type="button" class="video-card-undo-btn">Undo</button>
        <div class="video-card-dismissed-bar"><div class="video-card-dismissed-bar-fill"></div></div>
      `;
      const undoBtn = placeholder.querySelector(".video-card-undo-btn");
      if (undoBtn) undoBtn.addEventListener("click", undoDismiss);
      swapped.push({ el, placeholder });
      el.replaceWith(placeholder);
    });

    if (!swapped.length) {
      showToast("Video hidden", {
        label: "Undo",
        onClick: undoDismiss,
      });
      return;
    }

    let remaining = 5;
    tickId = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(tickId);
        tickId = null;
        return;
      }
      swapped.forEach(({ placeholder }) => {
        if (!placeholder.isConnected) return;
        const timerEl = placeholder.querySelector(".video-card-dismissed-timer");
        if (timerEl) timerEl.textContent = `${actionWord} in ${remaining}s`;
      });
    }, 1000);

    doneId = setTimeout(() => {
      if (tickId) {
        clearInterval(tickId);
        tickId = null;
      }
      swapped.forEach(({ placeholder }) => {
        if (!placeholder.isConnected) return;
        const grid = placeholder.closest("#main-video-grid");
        const rep = grid ? pickDismissReplacement() : null;
        if (rep) {
          const tmp = document.createElement("div");
          tmp.innerHTML = renderVideoCard(rep);
          const newCard = tmp.firstElementChild;
          if (newCard) {
            const parent = placeholder.parentNode;
            placeholder.replaceWith(newCard);
            updateUIButtons();
            if (parent) hydrateDeArrowTitles(parent);
            return;
          }
        }
        placeholder.remove();
      });
    }, 5000);
  }

  function updateUIButtons() {
    const likesSet = new Set((state.likes || []).filter(Boolean));
    const laterSet = new Set((state.later || []).filter(Boolean));

    document.querySelectorAll('[data-action="like"]').forEach((btn) => {
      const id = btn.getAttribute("data-id");
      if (id) {
        const isLiked = likesSet.has(id);
        btn.classList.toggle("active", isLiked);
        if (btn.id === "watch-btn-like") {
          const span = btn.querySelector("span");
          if (span) span.textContent = isLiked ? "Liked" : "Like";
        }
      }
    });

    document.querySelectorAll('[data-action="later"]').forEach((btn) => {
      const id = btn.getAttribute("data-id");
      if (id) {
        const isSaved = laterSet.has(id);
        btn.classList.toggle("active", isSaved);
        btn.setAttribute("title", isSaved ? "In Watch Later" : "Watch later");
        if (btn.id === "watch-btn-later") {
          const span = btn.querySelector("span");
          if (span) span.textContent = isSaved ? "Saved" : "Watch Later";
          const svg = btn.querySelector("svg");
          if (svg) {
            svg.innerHTML = isSaved
              ? '<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/>'
              : '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>';
          }
        } else if (btn.classList.contains("quick-btn")) {
          const svg = btn.querySelector("svg");
          if (svg) {
            svg.innerHTML = isSaved
              ? '<path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2z"/>'
              : '<path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/>';
          }
        }
      }
    });

    if (window.SuntubePlaylists) {
      document.querySelectorAll('[data-action="playlist-popover"]').forEach((btn) => {
        const id = btn.getAttribute("data-id");
        if (!id) return;
        const inPl = window.SuntubePlaylists.isVideoInAnyPlaylist(id);
        btn.classList.toggle("active", inPl);
        btn.setAttribute("title", inPl ? "Saved in playlist" : "Save to playlist");
        if (btn.id === "watch-btn-playlist") {
          const span = btn.querySelector("span");
          if (span) span.textContent = inPl ? "In Playlist" : "Save";
        } else if (btn.classList.contains("quick-btn")) {
          btn.innerHTML = inPl ? window.SuntubePlaylists.SAVE_CHECK_SVG : window.SuntubePlaylists.SAVE_BADGE_SVG;
        }
      });
    }

    updateBadges();
  }

  // Global event delegation
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) {
      const link = e.target.closest("a[href]");
      if (
        !link ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        e.button !== 0 ||
        link.target === "_blank" ||
        link.hasAttribute("download")
      ) {
        return;
      }
      const rawHref = (link.getAttribute("href") || "").trim();
      if (!rawHref || /^(javascript|mailto|tel):/i.test(rawHref)) return;
      try {
        const url = new URL(link.href, window.location.origin);
        if (
          url.origin === window.location.origin &&
          !url.pathname.startsWith("/api/") &&
          !/\.(pdf|zip|png|jpg|jpeg|svg|ico|json|css|js|woff2)$/i.test(url.pathname)
        ) {
          e.preventDefault();
          const target = url.hash && url.hash.startsWith("#/")
            ? url.hash.slice(1)
            : url.pathname + url.search + (url.hash && url.hash.startsWith("#share=") ? url.hash : "");
          navigateToPath(target);
        }
      } catch (_) {}
      return;
    }
    const action = btn.getAttribute("data-action");
    const id = btn.getAttribute("data-id");

    if (action === "watch") {
      if ((e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) && (btn.tagName === "A" || btn.closest("a[href]"))) {
        return;
      }
      e.preventDefault();
      const startSec = btn.getAttribute("data-start") ? Number(btn.getAttribute("data-start")) : null;
      openWatch(id, startSec);
    } else if (action === "channel") {
      if ((e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) && btn.tagName === "A") {
        e.stopPropagation();
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      const ch = btn.getAttribute("data-channel");
      if (ch) {
        if (watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode")) {
          minimizeToMiniplayer({ skipHistory: true });
        }
        navigateToPath(`/channel/${encodeURIComponent(ch)}`);
      }
    } else if (action === "dismiss-continue") {
      e.preventDefault();
      e.stopPropagation();
      if (state.progress && state.progress[id]) {
        delete state.progress[id];
        saveState();
        const card = btn.closest(".continue-card");
        if (card) {
          card.style.transition = "opacity 0.2s ease, transform 0.2s ease";
          card.style.opacity = "0";
          card.style.transform = "scale(0.95)";
          setTimeout(() => {
            card.remove();
            const shelf = document.getElementById("shelf-continue");
            if (shelf) {
              const remaining = shelf.querySelectorAll(".continue-card");
              if (remaining.length === 0) {
                shelf.remove();
              } else {
                const badge = shelf.querySelector(".shelf-count-badge");
                if (badge) badge.textContent = `${remaining.length}`;
              }
            }
          }, 200);
        }
        showToast("Removed from Continue Watching");
      }
    } else if (action === "dismiss-shelf-later") {
      e.preventDefault();
      e.stopPropagation();
      state.later = (state.later || []).filter(Boolean);
      const idx = state.later.indexOf(id);
      if (idx >= 0) {
        state.later.splice(idx, 1);
        saveState();
        updateUIButtons();
        updateBadges();
        const card = btn.closest(".continue-card");
        if (card) {
          card.style.transition = "opacity 0.2s ease, transform 0.2s ease";
          card.style.opacity = "0";
          card.style.transform = "scale(0.95)";
          setTimeout(() => {
            card.remove();
            const shelf = document.getElementById("shelf-later");
            if (shelf) {
              const remaining = shelf.querySelectorAll(".continue-card");
              if (remaining.length === 0) {
                shelf.remove();
              } else {
                const badge = shelf.querySelector(".shelf-count-badge");
                if (badge) badge.textContent = `${(state.later || []).length}`;
                const viewAll = shelf.querySelector(".shelf-view-all span");
                if (viewAll) viewAll.textContent = `View all (${(state.later || []).length})`;
              }
            }
          }, 200);
        }
        showToast("Removed from Watch Later");
      }
    } else if (action === "close-watch") {
      minimizeToMiniplayer({ goBack: true });
    } else if (action === "toggle-miniplayer") {
      e.stopPropagation();
      toggleMiniplayer();
    } else if (action === "expand-miniplayer") {
      e.stopPropagation();
      expandMiniplayer();
    } else if (action === "close-miniplayer") {
      e.stopPropagation();
      closeWatch(true);
    } else if (action === "delete-note") {
      e.stopPropagation();
      deleteNote(id);
    } else if (action === "like") {
      e.stopPropagation();
      const targetId = id || (currentWatchVideo && currentWatchVideo.id);
      if (targetId) toggleLike(targetId);
    } else if (action === "later") {
      e.stopPropagation();
      const targetId = id || (currentWatchVideo && currentWatchVideo.id);
      if (targetId) toggleLater(targetId);
    } else if (action === "playlist-popover") {
      e.preventDefault();
      e.stopPropagation();
      const targetId = id || (currentWatchVideo && currentWatchVideo.id);
      if (targetId && window.SuntubePlaylists) {
        window.SuntubePlaylists.openSavePopover(targetId, btn);
      }
    } else if (action === "toggle-studied") {
      e.stopPropagation();
      if (id) toggleStudied(id);
    } else if (action === "dismiss") {
      e.stopPropagation();
      dismissVideo(id);
    } else if (action === "toggle-cinema") {
      e.stopPropagation();
      toggleCinemaMode();
    } else if (action === "report-video") {
      e.stopPropagation();
      if (currentWatchVideo) {
        openReportModal({
          type: "video",
          targetTitle: currentWatchVideo.title,
          targetId: currentWatchVideo.id,
          targetUrl: `https://www.youtube.com/watch?v=${encodeURIComponent(currentWatchVideo.id)}`,
          channel: currentWatchVideo.channel || "",
        });
      }
    } else if (action === "toggle-party") {
      e.stopPropagation();
      switchStudioTab("party");
      if (partyUsernameInput && (!partyState || !partyState.inParty)) {
        setTimeout(() => partyUsernameInput.focus(), 100);
      }
    } else if (action === "party-vote") {
      e.preventDefault();
      e.stopPropagation();
      if (!partyState.inParty || !partyState.roomId) {
        showToast("Join or start a Watch Party to suggest videos");
        openPartyModal();
        return;
      }
      const targetId = id || btn.getAttribute("data-id");
      const title = btn.getAttribute("data-title") || "";
      if (targetId) {
        sendParty({
          type: "party:vote_next",
          roomId: partyState.roomId,
          videoId: targetId,
          title,
        });
      }
    } else if (action === "copy-link") {
      e.preventDefault();
      e.stopPropagation();
      if (!id) return;
      const url = `${window.location.origin}${videoHref(id)}`;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(() => {
          showToast("Video link copied!");
        }).catch(() => {
          window.prompt("Copy video link:", url);
        });
      } else {
        window.prompt("Copy video link:", url);
      }
    } else if (action === "share") {
      shareCurrentVideo();
    } else if (action === "close-help") {
      if (btn.classList.contains("modal-close") || btn.id === "btn-close-help") closeHelp();
    } else if (action === "close-about") {
      if (btn.classList.contains("modal-close") || btn.id === "btn-close-about") closeAbout();
    } else if (action === "close-suggest") {
      if (btn.classList.contains("modal-close") || btn.id === "btn-close-suggest") closeSuggest();
    } else if (action === "close-algorithm") {
      if (btn.classList.contains("modal-close") || btn.id === "btn-close-algorithm") closeAlgorithmModal();
    }
  });

  function closeHelp() {
    const help = document.getElementById("help");
    if (help) {
      help.hidden = true;
      help.style.display = "none";
    }
  }

  function openHelp() {
    const help = document.getElementById("help");
    if (help) {
      help.hidden = false;
      help.style.display = "flex";
    }
  }

  function closeAbout() {
    const about = document.getElementById("about-modal");
    if (about) {
      about.hidden = true;
      about.style.display = "none";
    }
  }

  function openAbout() {
    const about = document.getElementById("about-modal");
    if (about) {
      about.hidden = false;
      about.style.display = "flex";
    }
  }

  // Personal Algorithm Inspection & Tuning
  const algoModal = document.getElementById("algorithm-modal");
  const btnAlgoTop = document.getElementById("btn-algorithm-top");
  const navAlgo = document.getElementById("nav-algorithm");

  // The My Algorithm modal doubles as the Settings modal: "features" is the
  // switches tab, "visualize" / "tune" / "categories" are the algorithm tabs.
  let algoDraft = null;
  function cloneAlgorithmState() {
    const a = state.algorithm || {};
    return {
      diversity: typeof a.diversity === "number" ? a.diversity : 0.35,
      depth: typeof a.depth === "number" ? a.depth : 0.5,
      discovery: typeof a.discovery === "number" ? a.discovery : 0.5,
      boosts: { ...(a.boosts || {}) },
      mutes: { ...(a.mutes || {}) },
    };
  }

  function openAlgorithmModal(tab = "features") {
    if (window.innerWidth <= 768) {
      document.body.classList.remove("sidebar-open");
    }
    if (!algoModal) return;
    algoDraft = cloneAlgorithmState();
    algoModal.hidden = false;
    algoModal.style.display = "flex";
    syncSettingsSwitches();
    showSettingsTab(tab);
    renderAlgorithmModalContent();
  }

  function closeAlgorithmModal() {
    if (!algoModal || algoModal.hidden) return false;
    algoModal.hidden = true;
    algoModal.style.display = "none";
    algoDraft = null;
    const path = window.location.pathname || "/";
    if (path === "/algorithm" || path === "/settings") {
      if (currentHistoryIdx > 0) {
        window.history.back();
      } else {
        navigateToPath("/", { replace: true });
      }
      return true;
    }
    return false;
  }

  function renderAlgorithmModalContent() {
    const algo = algoDraft || (algoDraft = cloneAlgorithmState());

    // Update Summary Stats
    const statsEl = document.getElementById("algo-summary-stats");
    if (statsEl) {
      const likesCount = (state.likes || []).length;
      const historyCount = (state.history || []).length;
      const notesCount = Object.keys(state.notes || {}).length;
      statsEl.innerHTML = `
        <div class="algo-stat-card">
          <div class="algo-stat-num">${historyCount}</div>
          <div class="algo-stat-lbl">Watched</div>
        </div>
        <div class="algo-stat-card">
          <div class="algo-stat-num">${likesCount}</div>
          <div class="algo-stat-lbl">Liked</div>
        </div>
        <div class="algo-stat-card">
          <div class="algo-stat-num">${notesCount}</div>
          <div class="algo-stat-lbl">Notes</div>
        </div>
      `;
    }

    // Compute Category Affinities
    const { catTally, creatorTally } = computeUserTaste();

    const totalWeight = Object.values(catTally).reduce((a, b) => a + b, 0) || 1;
    const sortedCats = Object.entries(catTally)
      .map(([id, w]) => {
        const catObj = categories.find((c) => c.id === id);
        return {
          id,
          label: catObj ? catObj.label : id,
          weight: w,
          pct: Math.round((w / totalWeight) * 100),
        };
      })
      .sort((a, b) => b.weight - a.weight);

    const activeTopics = sortedCats.filter((c) => c.weight > 0);
    const tasteSummaryEl = document.getElementById("algo-taste-summary");
    if (tasteSummaryEl) {
      if (activeTopics.length >= 2) {
        tasteSummaryEl.innerHTML = `You lean most toward <strong>${esc(activeTopics[0].label)}</strong> and <strong>${esc(activeTopics[1].label)}</strong> · computed locally in this browser.`;
      } else if (activeTopics.length === 1) {
        tasteSummaryEl.innerHTML = `You lean most toward <strong>${esc(activeTopics[0].label)}</strong> · computed locally in this browser.`;
      } else {
        tasteSummaryEl.textContent = "Watch, like, or take notes on a few videos to see your taste take shape — everything stays in this browser.";
      }
    }

    const affinityList = document.getElementById("algo-affinity-list");
    if (affinityList) {
      if (!activeTopics.length) {
        affinityList.innerHTML = `<div class="algo-empty-note">Nothing here yet — start watching or liking videos to see your top topics.</div>`;
      } else {
        affinityList.innerHTML = activeTopics
          .slice(0, 6)
          .map((c) => {
            const isBoosted = Boolean(algo.boosts && algo.boosts[c.id]);
            return `
              <a href="/?category=${encodeURIComponent(c.id)}" class="algo-affinity-row" data-taste-cat="${esc(c.id)}">
                <div class="algo-affinity-header">
                  <span class="algo-affinity-label-wrap">
                    <span>${esc(c.label)}</span>
                    ${isBoosted ? `<span class="algo-affinity-boost">Boosted</span>` : ""}
                  </span>
                  <span class="algo-affinity-pct">${c.pct}%</span>
                </div>
                <div class="algo-affinity-bar-bg">
                  <div class="algo-affinity-bar-fill" style="width: ${Math.max(6, c.pct)}%;"></div>
                </div>
              </a>
            `;
          }).join("");

        affinityList.querySelectorAll(".algo-affinity-row").forEach((link) => {
          link.onclick = (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            const cid = link.getAttribute("data-taste-cat");
            closeAlgorithmModal();
            navigateToPath(buildFeedPath("/", cid));
          };
        });
      }
    }

    // Favorite Creators (with avatars, clickable)
    const creatorChips = document.getElementById("algo-creator-chips");
    if (creatorChips) {
      const topCreators = Object.entries(creatorTally)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);
      if (!topCreators.length) {
        creatorChips.innerHTML = `<div class="algo-empty-note">Creators you watch or like will show up here.</div>`;
      } else {
        const channelsPool = (cachedChannels && cachedChannels.length > 0)
          ? cachedChannels
          : ((typeof window !== "undefined" && Array.isArray(window.SUNTUBE_CHANNELS) && window.SUNTUBE_CHANNELS) || []);
        const avatarByLowerName = new Map();
        for (const ch of channelsPool) {
          if (ch.name && ch.avatar) avatarByLowerName.set(ch.name.toLowerCase().trim(), ch.avatar);
        }

        creatorChips.innerHTML = topCreators.map(([name]) => {
          const av = avatarByLowerName.get(name.toLowerCase().trim()) || (window.CHANNEL_AVATARS && window.CHANNEL_AVATARS[name]) || "";
          const initial = (name || "C").charAt(0).toUpperCase();
          const avatarHtml = av
            ? `<img class="algo-creator-avatar" src="${esc(av)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" /><span class="algo-creator-avatar-fallback" style="display:none;">${esc(initial)}</span>`
            : `<span class="algo-creator-avatar-fallback">${esc(initial)}</span>`;
          return `
            <a href="/channel/${encodeURIComponent(name)}" class="algo-creator-card" data-taste-channel="${esc(name)}">
              ${avatarHtml}
              <span class="algo-creator-name">${esc(name)}</span>
            </a>
          `;
        }).join("");

        creatorChips.querySelectorAll(".algo-creator-card").forEach((link) => {
          link.onclick = (e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
            e.preventDefault();
            const chName = link.getAttribute("data-taste-channel");
            closeAlgorithmModal();
            navigateToPath(`/channel/${encodeURIComponent(chName)}`);
          };
        });
      }
    }

    // Setup Feed Vibe Segmented Controls & Presets
    const sDiversity = document.getElementById("slider-algo-diversity");
    const sDepth = document.getElementById("slider-algo-depth");
    const sDiscovery = document.getElementById("slider-algo-discovery");

    const ALGO_PRESETS = {
      focus: { diversity: 0.15, depth: 0.85, discovery: 0.2 },
      balanced: { diversity: 0.35, depth: 0.5, discovery: 0.5 },
      explore: { diversity: 0.65, depth: 0.2, discovery: 0.85 },
    };

    const snapBucket = (target, rawVal) => {
      const n = Number(rawVal);
      if (target === "diversity") {
        if (n <= 0.25) return "0.15";
        if (n <= 0.5) return "0.35";
        return "0.65";
      }
      if (n <= 0.3) return "0.2";
      if (n >= 0.7) return "0.85";
      return "0.5";
    };

    if (sDiversity) sDiversity.value = snapBucket("diversity", algo.diversity ?? 0.35);
    if (sDepth) sDepth.value = snapBucket("depth", algo.depth ?? 0.5);
    if (sDiscovery) sDiscovery.value = snapBucket("discovery", algo.discovery ?? 0.5);

    const syncFeedVibeUI = () => {
      const valMap = {
        diversity: sDiversity ? sDiversity.value : "0.35",
        depth: sDepth ? sDepth.value : "0.5",
        discovery: sDiscovery ? sDiscovery.value : "0.5",
      };

      document.querySelectorAll(".algo-seg-group").forEach((group) => {
        const target = group.getAttribute("data-seg-target");
        const activeVal = valMap[target];
        group.querySelectorAll(".algo-seg-btn").forEach((btn) => {
          const isMatch = btn.getAttribute("data-val") === activeVal;
          btn.classList.toggle("active", isMatch);
          btn.setAttribute("aria-checked", isMatch ? "true" : "false");
        });
      });

      const d = Number(valMap.diversity);
      const dp = Number(valMap.depth);
      const dc = Number(valMap.discovery);
      document.querySelectorAll(".algo-preset-card").forEach((btn) => {
        const p = ALGO_PRESETS[btn.getAttribute("data-preset")];
        const match = Boolean(p && d === p.diversity && dp === p.depth && dc === p.discovery);
        btn.classList.toggle("active", match);
      });
    };
    syncFeedVibeUI();

    document.querySelectorAll(".algo-seg-group").forEach((group) => {
      const target = group.getAttribute("data-seg-target");
      const inputEl = target === "diversity" ? sDiversity : (target === "depth" ? sDepth : sDiscovery);
      group.querySelectorAll(".algo-seg-btn").forEach((btn) => {
        btn.onclick = () => {
          const v = btn.getAttribute("data-val");
          if (inputEl) inputEl.value = v;
          if (target) algo[target] = Number(v);
          syncFeedVibeUI();
        };
      });
    });

    document.querySelectorAll(".algo-preset-card").forEach((btn) => {
      btn.onclick = () => {
        const p = ALGO_PRESETS[btn.getAttribute("data-preset")];
        if (!p) return;
        if (sDiversity) sDiversity.value = String(p.diversity);
        if (sDepth) sDepth.value = String(p.depth);
        if (sDiscovery) sDiscovery.value = String(p.discovery);
        algo.diversity = p.diversity;
        algo.depth = p.depth;
        algo.discovery = p.discovery;
        syncFeedVibeUI();
      };
    });

    // Category Grid Boost / Mute (grouped by 4 macro-domains)
    const catSummaryEl = document.getElementById("algo-cat-summary");
    if (catSummaryEl) {
      const bCount = Object.keys(algo.boosts || {}).filter((k) => algo.boosts[k]).length;
      const mCount = Object.keys(algo.mutes || {}).filter((k) => algo.mutes[k]).length;
      const parts = [];
      if (bCount) parts.push(`${bCount} boosted`);
      if (mCount) parts.push(`${mCount} muted`);
      catSummaryEl.textContent = parts.length ? parts.join(" · ") : "All default";
    }

    const catGrid = document.getElementById("algo-category-grid");
    if (catGrid) {
      const ALGO_DOMAIN_GROUPS = [
        {
          title: "Sciences & Systems",
          slugs: ["coding-software-ai", "maths-engineering", "physics-chemistry-space", "biology-medicine", "tech-news-hardware", "automobiles-aviation"],
        },
        {
          title: "Humanities & World",
          slugs: ["video-essays", "history-mythology", "philosophy-psychology", "world-news-geopolitics", "business-law", "edutainment"],
        },
        {
          title: "Arts, Stories & Play",
          slugs: ["art-music-design", "anime-movies-books", "game-design-essays", "gaming-challenges", "comedy", "stand-up-performance", "creepy-horror-weird"],
        },
        {
          title: "Craft, Life & Curiosities",
          slugs: ["craft-restore", "food-and-drink", "travel-socioculture", "sports", "misc"],
        },
      ];

      const catById = new Map(categories.map((c) => [c.id, c]));
      const assigned = new Set();
      const grouped = ALGO_DOMAIN_GROUPS.map((g) => {
        const items = [];
        for (const slug of g.slugs) {
          if (catById.has(slug) && !assigned.has(slug)) {
            items.push(catById.get(slug));
            assigned.add(slug);
          }
        }
        return { title: g.title, items };
      });
      const unmapped = categories.filter((c) => !assigned.has(c.id));
      if (unmapped.length > 0) grouped[grouped.length - 1].items.push(...unmapped);

      const renderChip = (cat) => {
        const isBoosted = Boolean(algo.boosts && algo.boosts[cat.id]);
        const isMuted = Boolean(algo.mutes && algo.mutes[cat.id]);
        const cls = isBoosted ? "boosted" : (isMuted ? "muted" : "");
        return `
          <div class="algo-cat-chip ${cls}" data-cat-id="${esc(cat.id)}">
            <span class="algo-cat-name" title="${esc(cat.label)}">${esc(cat.label)}</span>
            <div class="algo-cat-actions">
              <button type="button" class="algo-cat-act-btn algo-cat-act-boost${isBoosted ? " active" : ""}" data-cat-id="${esc(cat.id)}" data-act="boost" aria-pressed="${isBoosted}" title="Boost ${esc(cat.label)}">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
              </button>
              <button type="button" class="algo-cat-act-btn algo-cat-act-mute${isMuted ? " active" : ""}" data-cat-id="${esc(cat.id)}" data-act="mute" aria-pressed="${isMuted}" title="Mute ${esc(cat.label)}">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>
              </button>
            </div>
          </div>
        `;
      };

      catGrid.innerHTML = grouped
        .filter((g) => g.items.length > 0)
        .map((g) => `
          <div class="algo-domain-group">
            <div class="algo-domain-header">${esc(g.title)}</div>
            <div class="algo-domain-chips">
              ${g.items.map(renderChip).join("")}
            </div>
          </div>
        `).join("");

      catGrid.querySelectorAll(".algo-cat-act-btn").forEach((btn) => {
        btn.onclick = () => {
          const cid = btn.getAttribute("data-cat-id");
          const act = btn.getAttribute("data-act");
          algo.boosts = algo.boosts || {};
          algo.mutes = algo.mutes || {};

          if (act === "boost") {
            if (algo.boosts[cid]) delete algo.boosts[cid];
            else {
              algo.boosts[cid] = true;
              delete algo.mutes[cid];
            }
          } else if (act === "mute") {
            if (algo.mutes[cid]) delete algo.mutes[cid];
            else {
              algo.mutes[cid] = true;
              delete algo.boosts[cid];
            }
          }
          renderAlgorithmModalContent();
        };
      });
    }
  }

  if (btnAlgoTop) btnAlgoTop.addEventListener("click", () => openAlgorithmModal("features"));
  if (navAlgo) navAlgo.addEventListener("click", () => openAlgorithmModal("features"));

  const btnAlgoApply = document.getElementById("btn-algo-apply");
  if (btnAlgoApply) {
    btnAlgoApply.addEventListener("click", () => {
      const sDiversity = document.getElementById("slider-algo-diversity");
      const sDepth = document.getElementById("slider-algo-depth");
      const sDiscovery = document.getElementById("slider-algo-discovery");

      const next = algoDraft ? {
        diversity: sDiversity ? Number(sDiversity.value) : algoDraft.diversity,
        depth: sDepth ? Number(sDepth.value) : algoDraft.depth,
        discovery: sDiscovery ? Number(sDiscovery.value) : algoDraft.discovery,
        boosts: { ...(algoDraft.boosts || {}) },
        mutes: { ...(algoDraft.mutes || {}) },
      } : {
        ...(state.algorithm || {}),
        diversity: sDiversity ? Number(sDiversity.value) : 0.35,
        depth: sDepth ? Number(sDepth.value) : 0.5,
        discovery: sDiscovery ? Number(sDiscovery.value) : 0.5,
      };
      state.algorithm = next;

      saveState();
      const navigated = closeAlgorithmModal();
      if (!navigated) handleRoute();
      showToast("Algorithm tuned • Feed reranked");
    });
  }

  const btnAlgoReset = document.getElementById("btn-algo-reset");
  if (btnAlgoReset) {
    btnAlgoReset.addEventListener("click", () => {
      if (!confirm("Reset your algorithm settings and category preferences back to calm defaults?")) return;
      state.algorithm = {
        diversity: 0.35,
        depth: 0.5,
        discovery: 0.5,
        boosts: {},
        mutes: {},
      };
      algoDraft = cloneAlgorithmState();
      saveState();
      renderAlgorithmModalContent();
      handleRoute({ keepSettingsOpen: true });
      showToast("Algorithm reset to defaults");
    });
  }

  const btnAlgoClearSignals = document.getElementById("btn-algo-clear-signals");
  if (btnAlgoClearSignals) {
    btnAlgoClearSignals.addEventListener("click", () => {
      if (!confirm("Clear your viewing signals (likes, history, watch later) to reset your Topic Affinities and Creator Resonance back to a clean slate?")) return;
      state.likes = [];
      state.history = [];
      state.later = [];
      state.laterCache = {};
      state.signalMeta = {};
      state.seen = {};
      saveState();
      updateUIButtons();
      renderAlgorithmModalContent();
      showToast("Taste profile and viewing signals reset");
      handleRoute({ keepSettingsOpen: true });
    });
  }

  const btnSettingsClearHistory = document.getElementById("btn-settings-clear-history");
  if (btnSettingsClearHistory) {
    btnSettingsClearHistory.addEventListener("click", () => {
      if (!confirm("Clear your entire watch history?")) return;
      state.history = [];
      saveState();
      updateUIButtons();
      updateFeedShelves();
      renderAlgorithmModalContent();
      if ((window.location.pathname || "").startsWith("/history")) {
        renderFeed([], "Watch History");
      }
      showToast("Cleared watch history");
    });
  }

  const btnSettingsClearContinue = document.getElementById("btn-settings-clear-continue");
  if (btnSettingsClearContinue) {
    btnSettingsClearContinue.addEventListener("click", () => {
      const prevProgress = { ...(state.progress || {}) };
      state.progress = {};
      saveState();
      updateFeedShelves();
      showToast("Cleared continue watching history", {
        label: "Undo",
        onClick: () => {
          state.progress = prevProgress;
          saveState();
          updateFeedShelves();
        },
      });
    });
  }

  const btnDataExport = document.getElementById("btn-data-export");
  if (btnDataExport) {
    btnDataExport.addEventListener("click", () => {
      let dearrowTitles = null;
      try {
        const rawDeArrow = localStorage.getItem("dearrow_titles");
        if (rawDeArrow) dearrowTitles = JSON.parse(rawDeArrow);
      } catch {}
      const payload = {
        version: 1,
        app: "suntube",
        exportedAt: new Date().toISOString(),
        state,
        ...(dearrowTitles ? { dearrowTitles } : {}),
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `healtube-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("All data exported!");
    });
  }

  const btnDataImport = document.getElementById("btn-data-import");
  const inputDataImport = document.getElementById("input-data-import");
  if (btnDataImport && inputDataImport) {
    btnDataImport.addEventListener("click", () => inputDataImport.click());
    inputDataImport.addEventListener("change", async () => {
      const file = inputDataImport.files && inputDataImport.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const rawState = parsed && typeof parsed === "object" && parsed.state && typeof parsed.state === "object"
          ? parsed.state
          : parsed;
        const knownKeys = ["likes", "later", "history", "notes", "progress", "playlists", "algorithm", "settings", "dismissed", "theme"];
        if (!rawState || typeof rawState !== "object" || !knownKeys.some((k) => k in rawState)) {
          throw new Error("Invalid backup format");
        }
        Object.assign(state, normalizeState(rawState));
        saveState();
        if (window.SuntubePlaylists) {
          window.SuntubePlaylists.clearContext();
          window.SuntubePlaylists.renderSidebarPlaylists();
        }
        if (parsed && parsed.dearrowTitles && typeof parsed.dearrowTitles === "object") {
          dearrowTitleCache.clear();
          for (const [k, val] of Object.entries(parsed.dearrowTitles)) {
            if (typeof val === "string") dearrowTitleCache.set(k, val);
          }
          try {
            localStorage.setItem("dearrow_titles", JSON.stringify(parsed.dearrowTitles));
          } catch {}
        }
        document.documentElement.setAttribute("data-theme", state.theme === "light" ? "light" : "dark");
        syncSettingsSwitches();
        applySettingChange("sponsorBlock");
        applySettingChange("deArrow");
        applySettingChange("returnDislike");
        renderSavedRuntimePills();
        syncRuntimeFilterUI();
        algoDraft = cloneAlgorithmState();
        renderAlgorithmModalContent();
        updateUIButtons();
        handleRoute();
        showToast("Data imported successfully!");
      } catch {
        showToast("Could not import: invalid backup JSON file.");
      } finally {
        inputDataImport.value = "";
      }
    });
  }

  const algoTabBtns = document.querySelectorAll(".algo-tab-btn");
  function showSettingsTab(tab) {
    algoTabBtns.forEach((b) => b.classList.toggle("active", b.getAttribute("data-tab") === tab));
    document.querySelectorAll(".algo-tab-pane").forEach((p) => {
      p.hidden = p.id !== `pane-algo-${tab}`;
    });
    const card = algoModal && algoModal.querySelector(".modal-card--algorithm");
    if (card) card.classList.toggle("settings-on-features", tab === "features");
  }
  algoTabBtns.forEach((btn) => {
    btn.addEventListener("click", () => showSettingsTab(btn.getAttribute("data-tab")));
  });

  // Settings > Features switches
  const settingSwitches = [
    { id: "setting-sponsorblock", key: "sponsorBlock", label: "SponsorBlock" },
    { id: "setting-dearrow", key: "deArrow", label: "DeArrow" },
    { id: "setting-returndislike", key: "returnDislike", label: "Return YouTube Dislike" },
  ];
  function syncSettingsSwitches() {
    settingSwitches.forEach(({ id, key }) => {
      const el = document.getElementById(id);
      if (el) el.checked = Boolean(state.settings[key]);
    });
  }
  function refreshDeArrowOnScreen() {
    const on = state.settings.deArrow;
    document.querySelectorAll(".video-card[data-id], .related-card[data-id]").forEach((card) => {
      const id = card.getAttribute("data-id");
      const img = card.querySelector(".card-thumb, .related-thumb");
      if (img && id) {
        const known = loadedVideosMap.get(id);
        delete img.dataset.fb;
        img.src = thumbSrc(id, (known && known.thumb) || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`);
      }
      const titleEl = card.querySelector(".card-title, .related-title");
      const orig = titleEl && titleEl.getAttribute("data-orig-title");
      if (!on && orig) {
        const cleanedOrig = cleanMojibake(orig);
        titleEl.textContent = cleanedOrig;
        titleEl.setAttribute("title", cleanedOrig);
      }
    });
    if (on) {
      loadDeArrowWatchTitle(currentWatchVideo);
      hydrateDeArrowTitles(document);
    } else if (currentWatchVideo && currentWatchVideo.title) {
      const cleanedTitle = cleanMojibake(currentWatchVideo.title);
      const watchTitle = document.getElementById("watch-title");
      const miniTitle = document.getElementById("miniplayer-title");
      if (watchTitle) {
        watchTitle.textContent = cleanedTitle;
        watchTitle.setAttribute("title", cleanedTitle);
      }
      if (miniTitle) miniTitle.textContent = cleanedTitle;
      if (crumbTitle) crumbTitle.textContent = cleanedTitle;
    }
  }
  function applySettingChange(key) {
    if (key === "sponsorBlock") {
      if (!state.settings.sponsorBlock) {
        activeSponsorSegments = [];
      } else if (currentWatchVideo && currentWatchVideo.id) {
        loadSponsorBlock(currentWatchVideo.id);
      }
    } else if (key === "deArrow") {
      refreshDeArrowOnScreen();
    } else if (key === "returnDislike") {
      loadReturnDislike(state.settings.returnDislike ? currentWatchVideo : null);
    }
  }
  settingSwitches.forEach(({ id, key, label }) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener("change", () => {
      state.settings[key] = el.checked;
      saveState();
      applySettingChange(key);
      showToast(`${label} ${el.checked ? "on" : "off"}`);
    });
  });

  function populateSuggestCategories() {
    const select = document.getElementById("suggest-category-select");
    if (!select || select.children.length > 1) return;
    categories.forEach((cat) => {
      const opt = document.createElement("option");
      const label = cat.label || cat.name || cat.id;
      opt.value = label;
      opt.textContent = label;
      select.appendChild(opt);
    });
  }

  function openSuggest() {
    const modal = document.getElementById("suggest-modal");
    if (modal) {
      populateSuggestCategories();
      modal.hidden = false;
      modal.style.display = "flex";
      const input = document.getElementById("suggest-channel-input");
      if (input) input.focus();
    }
  }

  function closeSuggest() {
    const modal = document.getElementById("suggest-modal");
    if (modal) {
      modal.hidden = true;
      modal.style.display = "none";
    }
  }

  const btnCloseSuggest = document.getElementById("btn-close-suggest");
  if (btnCloseSuggest) {
    btnCloseSuggest.addEventListener("click", (e) => {
      e.preventDefault();
      closeSuggest();
    });
  }

  const btnCancelSuggest = document.getElementById("btn-cancel-suggest");
  if (btnCancelSuggest) {
    btnCancelSuggest.addEventListener("click", (e) => {
      e.preventDefault();
      closeSuggest();
    });
  }

  const suggestModal = document.getElementById("suggest-modal");
  if (suggestModal) {
    suggestModal.addEventListener("click", (e) => {
      if (e.target === suggestModal) {
        closeSuggest();
      }
    });
  }

  const btnCloseHelp = document.getElementById("btn-close-help");
  if (btnCloseHelp) {
    btnCloseHelp.addEventListener("click", (e) => {
      e.preventDefault();
      closeHelp();
    });
  }
  const helpModal = document.getElementById("help");
  if (helpModal) {
    helpModal.addEventListener("click", (e) => {
      if (e.target === helpModal) closeHelp();
    });
  }

  const btnCloseAbout = document.getElementById("btn-close-about");
  if (btnCloseAbout) {
    btnCloseAbout.addEventListener("click", (e) => {
      e.preventDefault();
      closeAbout();
    });
  }
  const aboutModal = document.getElementById("about-modal");
  if (aboutModal) {
    aboutModal.addEventListener("click", (e) => {
      if (e.target === aboutModal) closeAbout();
    });
  }

  const btnCloseAlgo = document.getElementById("btn-close-algorithm");
  if (btnCloseAlgo) {
    btnCloseAlgo.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      closeAlgorithmModal();
    });
  }
  if (algoModal) {
    algoModal.addEventListener("click", (e) => {
      if (e.target === algoModal) closeAlgorithmModal();
    });
    // The global shortcut handler ignores keys typed in inputs, so catch Escape here
    // (the Features switches and the sliders are inputs).
    algoModal.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeAlgorithmModal();
      }
    });
  }

  // Prevent internal modal card interactions (sliders, tabs, chips) from bubbling to modal backdrop
  document.querySelectorAll(".modal-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".modal-close")) return;
      e.stopPropagation();
    });
  });

  const btnShowHelp = document.getElementById("btn-show-help");
  if (btnShowHelp) {
    btnShowHelp.addEventListener("click", openHelp);
  }

  const btnShowAbout = document.getElementById("btn-show-about");
  if (btnShowAbout) {
    btnShowAbout.addEventListener("click", openAbout);
  }

  const btnSuggest = document.getElementById("btn-suggest-channel");
  if (btnSuggest) {
    btnSuggest.addEventListener("click", openSuggest);
  }

  const btnSuggestTop = document.getElementById("btn-suggest-channel-top");
  if (btnSuggestTop) {
    btnSuggestTop.addEventListener("click", openSuggest);
  }

  const navSuggest = document.getElementById("nav-suggest");
  if (navSuggest) {
    navSuggest.addEventListener("click", openSuggest);
  }

  const suggestForm = document.getElementById("suggest-form");
  if (suggestForm) {
    suggestForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const channelInput = document.getElementById("suggest-channel-input");
      const categorySelect = document.getElementById("suggest-category-select");
      const reasonInput = document.getElementById("suggest-reason-input");
      const submitterInput = document.getElementById("suggest-submitter-input");
      const submitBtn = document.getElementById("suggest-submit-btn");

      const channel = channelInput ? channelInput.value.trim() : "";
      if (!channel) {
        showToast("Please enter a channel URL or handle.");
        if (channelInput) channelInput.focus();
        return;
      }

      const hpInput = document.getElementById("suggest-hp-website");
      const hp = hpInput ? hpInput.value.trim() : "";

      const payload = {
        channel,
        category: categorySelect ? categorySelect.value : "",
        reason: reasonInput ? reasonInput.value.trim() : "",
        submitter: submitterInput ? submitterInput.value.trim() : "",
        hp,
      };

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting...";
      }

      try {
        const res = await fetch("/api/suggest-channel", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showToast("Suggestion submitted! Thank you for curating.");
          suggestForm.reset();
          closeSuggest();
        } else {
          showToast(data.error || "Failed to submit suggestion.");
        }
      } catch (err) {
        showToast("Network error submitting suggestion.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = "<span>Submit Suggestion</span>";
        }
      }
    });
  }

  // Report Video / Channel Modal
  let activeReportTarget = null;

  function openReportModal(target) {
    activeReportTarget = target;
    const modal = document.getElementById("report-modal");
    const titleEl = document.getElementById("report-modal-title");
    const previewEl = document.getElementById("report-target-preview");
    const reasonEl = document.getElementById("report-reason-select");
    const detailsEl = document.getElementById("report-details-input");
    if (titleEl) {
      titleEl.textContent = target.type === "channel" ? "Report Channel" : "Report Video";
    }
    if (previewEl) {
      previewEl.textContent = target.type === "video" && target.channel
        ? `${target.targetTitle} — ${target.channel}`
        : target.targetTitle;
    }
    if (reasonEl) reasonEl.value = "";
    if (detailsEl) detailsEl.value = "";
    if (modal) {
      modal.hidden = false;
      modal.style.display = "flex";
      if (reasonEl) reasonEl.focus();
    }
  }

  function closeReportModal() {
    const modal = document.getElementById("report-modal");
    if (modal) {
      modal.hidden = true;
      modal.style.display = "none";
    }
    activeReportTarget = null;
  }

  const btnCloseReport = document.getElementById("btn-close-report");
  if (btnCloseReport) btnCloseReport.addEventListener("click", (e) => { e.preventDefault(); closeReportModal(); });
  const btnCancelReport = document.getElementById("btn-cancel-report");
  if (btnCancelReport) btnCancelReport.addEventListener("click", (e) => { e.preventDefault(); closeReportModal(); });
  const reportModalEl = document.getElementById("report-modal");
  if (reportModalEl) {
    reportModalEl.addEventListener("click", (e) => {
      if (e.target === reportModalEl) closeReportModal();
    });
  }

  const reportForm = document.getElementById("report-form");
  if (reportForm) {
    reportForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!activeReportTarget) return;
      const reasonEl = document.getElementById("report-reason-select");
      const detailsEl = document.getElementById("report-details-input");
      const submitterEl = document.getElementById("report-submitter-input");
      const hpEl = document.getElementById("report-hp-website");
      const submitBtn = document.getElementById("report-submit-btn");

      const reason = reasonEl ? reasonEl.value.trim() : "";
      if (!reason) {
        showToast("Please select a reason for your report.");
        if (reasonEl) reasonEl.focus();
        return;
      }

      const payload = {
        type: activeReportTarget.type,
        targetTitle: activeReportTarget.targetTitle,
        targetId: activeReportTarget.targetId,
        targetUrl: activeReportTarget.targetUrl,
        channel: activeReportTarget.channel || "",
        reason,
        details: detailsEl ? detailsEl.value.trim() : "",
        submitter: submitterEl ? submitterEl.value.trim() : "",
        hp: hpEl ? hpEl.value.trim() : "",
      };

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = "<span>Submitting...</span>";
      }

      try {
        const res = await fetch("/api/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (res.ok && data.success) {
          showToast("Report submitted. Thank you!");
          reportForm.reset();
          closeReportModal();
        } else {
          showToast(data.error || "Failed to submit report. Please try again.");
        }
      } catch (err) {
        console.error("Report submission error:", err);
        showToast("Network error while submitting report.");
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = "<span>Submit Report</span>";
        }
      }
    });
  }

  // Search Handler & Clear Button
  const searchClearBtn = document.getElementById("search-clear-btn");
  const searchKbd = document.querySelector(".search-kbd");

  function updateSearchClearVisibility() {
    const hasText = Boolean(searchInput && searchInput.value.length > 0);
    if (searchClearBtn) searchClearBtn.hidden = !hasText;
    if (searchKbd) searchKbd.hidden = hasText;
  }

  if (searchInput) {
    searchInput.addEventListener("input", updateSearchClearVisibility);
    searchInput.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        searchInput.value = "";
        updateSearchClearVisibility();
        searchInput.blur();
        if (new URLSearchParams(window.location.search).has("q")) {
          navigateToPath("/");
        }
      }
    });
  }

  if (searchClearBtn) {
    searchClearBtn.addEventListener("click", () => {
      if (searchInput) {
        searchInput.value = "";
        updateSearchClearVisibility();
        searchInput.focus();
      }
      if (new URLSearchParams(window.location.search).has("q")) {
        navigateToPath("/");
      }
    });
  }

  if (searchForm) {
    searchForm.addEventListener("submit", (e) => {
      e.preventDefault();
      document.body.classList.remove("mobile-search-active");
      const val = searchInput ? searchInput.value.trim() : "";
      if (val) {
        // Universal YouTube URL parser (handles watch?v=, youtu.be/, embed/, #/v/)
        const ytMatch = val.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=)|#\/v\/)([\w-]{3,})/);
        if (ytMatch && ytMatch[1]) {
          openWatch(ytMatch[1]);
          return;
        }
        currentCategory = "";
        navigateToPath(`/?q=${encodeURIComponent(val)}`);
      } else if (new URLSearchParams(window.location.search).has("q") || window.location.pathname !== "/") {
        currentCategory = "";
        navigateToPath("/");
      }
    });
  }

  // Mobile Search Header Toggle
  const btnMobileSearchToggle = document.getElementById("btn-mobile-search-toggle");
  const btnMobileSearchClose = document.getElementById("btn-mobile-search-close");

  if (btnMobileSearchToggle) {
    btnMobileSearchToggle.addEventListener("click", () => {
      document.body.classList.add("mobile-search-active");
      if (searchInput) {
        searchInput.focus();
        updateSearchClearVisibility();
      }
    });
  }

  if (btnMobileSearchClose) {
    btnMobileSearchClose.addEventListener("click", () => {
      document.body.classList.remove("mobile-search-active");
    });
  }

  // Mobile Bottom Navigation Suggest button
  const bottomNavSuggest = document.getElementById("bottom-nav-suggest");
  if (bottomNavSuggest) {
    bottomNavSuggest.addEventListener("click", openSuggest);
  }

  // Keyboard navigation & Shortcuts
  let selectedCardIndex = -1;

  function getCards() {
    return Array.from(document.querySelectorAll("#main-video-grid .video-card"));
  }

  function updateCardSelection(newIndex) {
    const cards = getCards();
    if (!cards.length) return;
    cards.forEach((c) => c.classList.remove("selected-card"));
    selectedCardIndex = Math.max(0, Math.min(cards.length - 1, newIndex));
    const card = cards[selectedCardIndex];
    if (card) {
      card.classList.add("selected-card");
      card.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function getSelectedCardId() {
    const cards = getCards();
    if (selectedCardIndex >= 0 && selectedCardIndex < cards.length) {
      return cards[selectedCardIndex].getAttribute("data-id");
    }
    return null;
  }

  function closeTopmostOpenModal() {
    if (window.SuntubePlaylists && window.SuntubePlaylists.isSavePopoverOpen()) {
      window.SuntubePlaylists.closeSavePopover();
      return true;
    }
    const isVisible = (el) => Boolean(el && !el.hidden && el.style.display !== "none");
    const reportModal = document.getElementById("report-modal");
    if (isVisible(reportModal)) {
      closeReportModal();
      return true;
    }
    if (isVisible(partyModal)) {
      closePartyModal();
      return true;
    }
    const suggestModal = document.getElementById("suggest-modal");
    if (isVisible(suggestModal)) {
      closeSuggest();
      return true;
    }
    const helpModal = document.getElementById("help");
    if (isVisible(helpModal)) {
      closeHelp();
      return true;
    }
    const aboutModal = document.getElementById("about-modal");
    if (isVisible(aboutModal)) {
      closeAbout();
      return true;
    }
    if (isVisible(algoModal)) {
      closeAlgorithmModal();
      return true;
    }
    const changelogModal = document.getElementById("changelog-modal");
    if (isVisible(changelogModal)) {
      changelogModal.hidden = true;
      changelogModal.style.display = "none";
      return true;
    }
    return false;
  }

  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && closeTopmostOpenModal()) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA" || e.target.isContentEditable) return;

    const key = e.key;

    if (key === "/") {
      if (searchInput) {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
    } else if (key === "?" || (e.shiftKey && key === "/")) {
      e.preventDefault();
      const help = document.getElementById("help");
      if (help && !help.hidden && help.style.display !== "none") {
        closeHelp();
      } else {
        openHelp();
      }
    } else if (key === "Escape") {
      if (closeTopmostOpenModal()) return;
      if (watchView && !watchView.hidden) {
        if (watchView.classList.contains("miniplayer-mode")) {
          closeWatch(true);
        } else {
          minimizeToMiniplayer();
        }
      }
    } else if (key === "a" || key === "A") {
      e.preventDefault();
      if (algoModal && !algoModal.hidden && algoModal.style.display !== "none") {
        closeAlgorithmModal();
      } else {
        openAlgorithmModal("visualize");
      }
    } else if (key === "t" || key === "T") {
      if (watchView && !watchView.hidden) {
        e.preventDefault();
        toggleCinemaMode();
      }
    } else if (key === "i" || key === "I") {
      if (currentWatchVideo) {
        e.preventDefault();
        toggleMiniplayer();
      }
    } else if (key === "j" || key === "J") {
      if (!watchView || watchView.hidden) {
        e.preventDefault();
        updateCardSelection(selectedCardIndex + 1);
      }
    } else if (key === "k" || key === "K") {
      if (!watchView || watchView.hidden) {
        e.preventDefault();
        updateCardSelection(selectedCardIndex - 1);
      }
    } else if (key === "Enter") {
      if (!watchView || watchView.hidden) {
        const id = getSelectedCardId();
        if (id) {
          e.preventDefault();
          openWatch(id);
        }
      }
    } else if (key === "l" || key === "L") {
      if (watchView && !watchView.hidden && currentWatchVideo) {
        e.preventDefault();
        toggleLike(currentWatchVideo.id);
      } else {
        const id = getSelectedCardId();
        if (id) {
          e.preventDefault();
          toggleLike(id);
        }
      }
    } else if (key === "s" || key === "S") {
      if (watchView && !watchView.hidden && currentWatchVideo) {
        e.preventDefault();
        toggleLater(currentWatchVideo.id);
      } else {
        const id = getSelectedCardId();
        if (id) {
          e.preventDefault();
          toggleLater(id);
        }
      }
    } else if (key === "x" || key === "X") {
      if (!watchView || watchView.hidden) {
        const id = getSelectedCardId();
        if (id) {
          e.preventDefault();
          dismissVideo(id);
        }
      }
    }
  });

  // Render Studied Videos Feed
  function renderStudiedFeed() {
    if (chipsBar) chipsBar.style.display = "none";
    if (watchView && !watchView.classList.contains("miniplayer-mode")) watchView.hidden = true;
    if (appEl) appEl.hidden = false;

    const notesObj = state.notes || {};
    const studiedList = Object.keys(notesObj)
      .map((id) => {
        const item = notesObj[id];
        const text = typeof item === "string" ? item : item?.text;
        const updatedAt = typeof item === "object" ? item?.updatedAt : null;
        if (!text || !text.trim()) return null;
        const video = (engine && engine.byId && engine.byId.get(id)) || loadedVideosMap.get(id) || {
          id,
          title: item.title || "Studied Video",
          channel: item.channel || "Curated Channel",
          thumb: item.thumb || `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
          category: item.category || "Studied",
        };
        return { video, text, updatedAt };
      })
      .filter(Boolean)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    if (!studiedList.length) {
      appEl.innerHTML = `
        <div style="text-align:center; padding: 70px 20px;">
          <div style="display:inline-flex; align-items:center; justify-content:center; width:64px; height:64px; border-radius:50%; background:var(--yt-surface-hover); border:1px solid var(--yt-border); margin-bottom:16px;">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="var(--golden-hour)"><path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-5 14H7v-2h7v2zm3-4H7v-2h10v2zm0-4H7V7h10v2z"/></svg>
          </div>
          <h2 style="font-size:22px; font-weight:700; margin-bottom:10px;">No study notes yet</h2>
          <p style="color:var(--yt-text-secondary); max-width:480px; margin:0 auto 20px; line-height:1.6;">
            Open any educational video to enter the Study Studio. Take notes and insert timestamps to mark key moments. Your studied videos will be saved here.
          </p>
          <a href="/" class="btn-pill active" style="text-decoration:none;">Browse Curated Catalog</a>
        </div>`;
      return;
    }

    const totalWords = studiedList.reduce((acc, cur) => acc + countWords(cur.text), 0);
    appEl.innerHTML = `
      <div class="feed-header" style="display:flex; justify-content:space-between; align-items:flex-end; margin-bottom: 20px; flex-wrap: wrap; gap: 12px;">
        <div>
          <h2 style="font-size: 20px; font-weight: 700; color: var(--yt-text-primary); margin: 0 0 4px 0;">Studied Library</h2>
          <p style="font-size: 13px; color: var(--yt-text-secondary); margin: 0;">${studiedList.length} long-form essays annotated • ${totalWords} total study words</p>
        </div>
        <button id="btn-export-vault" class="btn-micro" style="display:inline-flex; align-items:center; gap:6px; padding: 6px 12px; background: var(--yt-surface-hover); border: 1px solid var(--yt-border); border-radius: 6px; color: var(--golden-hour); cursor: pointer; font-weight: 600;">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>Export Vault (.md)</span>
        </button>
      </div>
      <div class="video-grid" id="studied-video-grid">
        ${studiedList.map(({ video: v, text, updatedAt }) => {
          const words = countWords(text);
          const dateStr = updatedAt ? new Date(updatedAt).toLocaleDateString() : "";
          const notePreview = text.replace(/^[#>\s*-]+/gm, " ").trim().slice(0, 160);

          return `
            <article class="video-card studied-card" data-id="${esc(v.id)}">
              <a class="card-thumb-wrap" href="${videoHref(v.id)}" data-action="watch" data-id="${esc(v.id)}">
                <img class="card-thumb" src="${esc(v.thumb)}" alt="${esc(v.title)}" loading="lazy" />
                <span class="card-cat-badge">Studied</span>
              </a>
              <div class="card-info">
                <div class="card-meta">
                  <a class="card-title" href="${videoHref(v.id)}" data-action="watch" data-id="${esc(v.id)}" title="${esc(v.title)}">
                    ${esc(v.title)}
                  </a>
                  <div class="card-channel-name">
                    <span>${esc(v.channel)}</span>
                  </div>
                  <div class="card-note-snippet" data-action="watch" data-id="${esc(v.id)}">
                    ${esc(notePreview)}
                  </div>
                  <div class="card-note-meta">
                    <span>${words} words ${dateStr ? `• ${dateStr}` : ""}</span>
                    <button class="card-note-del-btn" data-action="delete-note" data-id="${esc(v.id)}" title="Delete notes">Delete Notes</button>
                  </div>
                </div>
              </div>
            </article>`;
        }).join("")}
      </div>`;

    const btnExportVault = document.getElementById("btn-export-vault");
    if (btnExportVault) {
      btnExportVault.onclick = () => {
        const isFmhyHost = document.documentElement.classList.contains("brand-fmhy");
        const vaultHeader = isFmhyHost ? "# fmhytube Study Vault" : "# Suntube Study Vault";
        const vaultFilename = isFmhyHost ? "fmhytube-Study-Vault.md" : "Suntube-Study-Vault.md";

        let vaultMd = `${vaultHeader}\nExported on ${new Date().toLocaleDateString()}\nTotal Studied Essays: ${studiedList.length}\n\n---\n\n`;
        studiedList.forEach(({ video: v, text, updatedAt }, i) => {
          vaultMd += `## ${i + 1}. ${v.title}\n`;
          vaultMd += `- **Channel**: ${v.channel}\n`;
          vaultMd += `- **Category**: ${v.category || "General"}\n`;
          vaultMd += `- **Watch**: ${window.location.origin || "https://fmhytube.suntown.town"}/v/${v.id}\n`;
          if (updatedAt) vaultMd += `- **Studied**: ${new Date(updatedAt).toLocaleDateString()}\n`;
          vaultMd += `\n${text.trim()}\n\n---\n\n`;
        });

        try {
          const blob = new Blob([vaultMd], { type: "text/markdown;charset=utf-8" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = vaultFilename;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(vaultMd).catch(() => {});
          }
          showToast(`Exported ${studiedList.length} study notes to Vault (.md)`);
        } catch {
          showToast("Failed to export notes");
        }
      };
    }
  }

  async function resolveVideos(ids) {
    const validIds = (ids || []).filter(Boolean);
    if (!validIds.length) return [];

    const missing = validIds.filter((id) => !loadedVideosMap.get(id) && !(engine && engine.byId && engine.byId.get(id)));
    if (missing.length > 0) {
      await Promise.all(
        missing.map(async (id) => {
          try {
            const res = await fetch(`/api/video?id=${encodeURIComponent(id)}`);
            if (res.ok) {
              const row = await res.json();
              if (row && row.id && !row.error) {
                const v = {
                  id: row.id,
                  title: row.title || "YouTube Video",
                  channel: row.channel || "Curated Channel",
                  channelId: row.channel_id || row.channelId || "",
                  channelAvatar: row.channel_avatar || row.channelAvatar || "",
                  category: row.category || "",
                  categorySlug: row.category_slug || row.categorySlug || row.area || "",
                  thumb: row.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(row.id)}/hqdefault.jpg`,
                  published: row.published || new Date().toISOString(),
                  views: row.views || 0,
                  duration: row.duration || 0,
                  description: row.description || "",
                  quality: row.quality || 0,
                };
                loadedVideosMap.set(v.id, v);
                if (engine && engine.byId) engine.byId.set(v.id, v);
                cacheLaterVideo(v);
              }
            }
          } catch {}
        })
      );
    }

    return validIds
      .map((id) => {
        return (
          loadedVideosMap.get(id) ||
          (engine && engine.byId && engine.byId.get(id)) ||
          (state.laterCache && state.laterCache[id]) || {
            id,
            title: "Saved Video",
            channel: "Curated Channel",
            thumb: `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
            category: "Curated",
          }
        );
      })
      .filter(Boolean);
  }

  // Router
  async function handleRoute(opts = {}) {
    const keepSettingsOpen = Boolean(opts && !(opts instanceof Event) && opts.keepSettingsOpen);
    const routeSeq = ++activeRouteSeq;
    if (window.SuntubePlaylists && window.SuntubePlaylists.isSavePopoverOpen()) {
      window.SuntubePlaylists.closeSavePopover();
    }
    if (window.location.hash && window.location.hash.startsWith("#/")) {
      replaceAppState(normalizePathUrl(window.location.hash));
    }
    lastEventRouteUrl = currentRouteKey();
    // Universal Deep Link Parser: supports ?v=ID, /v/ID, /watch?v=ID with ?t= timestamp
    const searchParams = new URLSearchParams(window.location.search);
    const qV = searchParams.get("v");
    const path = window.location.pathname || "/";
    let targetVid = null;
    let targetTime = null;

    function parseTimeParam(paramStr) {
      if (!paramStr) return null;
      paramStr = String(paramStr).trim().toLowerCase();
      if (/^\d+$/.test(paramStr)) return parseInt(paramStr, 10);
      let total = 0;
      const h = paramStr.match(/(\d+)h/);
      const m = paramStr.match(/(\d+)m/);
      const s = paramStr.match(/(\d+)s/);
      if (h) total += parseInt(h[1], 10) * 3600;
      if (m) total += parseInt(m[1], 10) * 60;
      if (s) total += parseInt(s[1], 10);
      return total > 0 ? total : null;
    }

    if (searchParams.get("t")) {
      targetTime = parseTimeParam(searchParams.get("t"));
    }

    let savedPartyRoom = null;
    try {
      savedPartyRoom = sessionStorage.getItem("party_room_id");
    } catch (_) {}

    const pathPartyMatch = path.match(/^\/party\/([a-zA-Z0-9_-]+)/);
    const partyParam = searchParams.get("party") || pathPartyMatch?.[1];
    const isPartyRoute = path === "/party" || path.startsWith("/party/");
    const cleanPartyCode = (partyParam ? partyParam.trim().toLowerCase() : (savedPartyRoom || "")).trim().toLowerCase();

    if (cleanPartyCode && (!partyState.inParty || partyState.roomId !== cleanPartyCode)) {
      connectPartySocket(cleanPartyCode, false);
    } else if (isPartyRoute && !partyState.inParty && !targetVid && !cleanPartyCode) {
      openPartyModal();
    }

    if (qV) {
      targetVid = qV.split("&")[0];
    } else if (path.startsWith("/v/")) {
      targetVid = path.replace(/^\/?v\//, "").split("/")[0].split("?")[0].split("&")[0];
    }

    if (targetVid) {
      const cleanVid = targetVid.trim();
      if (cleanVid) {
        if (currentWatchVideo && (currentWatchVideo.id === cleanVid || currentWatchVideo.id.endsWith(cleanVid)) && watchView && !watchView.hidden) {
          if (watchView.classList.contains("miniplayer-mode")) {
            expandMiniplayer({ fromRoute: true });
          }
          if (targetTime !== null) seekPlayerTo(targetTime);
          return;
        }
        const listParam = searchParams.get("list") || null;
        const urlParams = [];
        if (targetTime) urlParams.push(`t=${targetTime}`);
        if (partyParam) urlParams.push(`party=${encodeURIComponent(partyParam.trim().toLowerCase())}`);
        if (listParam) urlParams.push(`list=${encodeURIComponent(listParam)}`);
        const cleanUrl = `/v/${encodeURIComponent(cleanVid)}${urlParams.length ? `?${urlParams.join("&")}` : ""}`;
        if (currentRouteKey() !== cleanUrl || window.location.hash) {
          replaceAppState(cleanUrl);
        }
        openWatch(cleanVid, targetTime, { fromRoute: true, listId: listParam });
        return;
      }
    }

    const dismissed = new Set(state.dismissed || []);

    if (path === "/algorithm") {
      openAlgorithmModal("visualize");
    } else if (path === "/settings") {
      openAlgorithmModal("features");
    } else if (!keepSettingsOpen && algoModal && !algoModal.hidden && algoModal.style.display !== "none") {
      algoModal.hidden = true;
      algoModal.style.display = "none";
      algoDraft = null;
    }

    // Sync active sidebar links
    document.querySelectorAll(".sidebar-item").forEach((el) => {
      const href = el.getAttribute("href");
      const isActive =
        href === path ||
        (href === "/courses" && path.startsWith("/courses")) ||
        (href === "/playlists" && (path === "/playlists" || path.startsWith("/playlist")));
      el.classList.toggle("active", isActive);
    });
    if (window.SuntubePlaylists) {
      window.SuntubePlaylists.renderSidebarPlaylists();
    }

    // Sync active mobile bottom nav links
    document.querySelectorAll(".bottom-nav-item").forEach((el) => {
      const nav = el.getAttribute("data-nav");
      if (!nav) return;
      if (nav === "home" && (path === "/" || path.startsWith("/party"))) {
        el.classList.add("active");
      } else if (path.startsWith(`/${nav}`)) {
        el.classList.add("active");
      } else {
        el.classList.remove("active");
      }
    });

    // When leaving watch page to browse
    hasRenderedBrowseView = true;
    prevRouteWasBrowse = false;
    lastBrowsePath = path + window.location.search;
    if (!path.startsWith("/channel/") && !path.startsWith("/v/") && !searchParams.has("channel")) {
      lastPreChannelPath = path + window.location.search;
    }
    if (watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode")) {
      if (currentWatchVideo) {
        minimizeToMiniplayer({ skipHistory: true });
      } else {
        closeWatch(true);
      }
    }
    if (chipsWrapper) chipsWrapper.style.display = "flex";
    if (chipsBar) chipsBar.style.display = "";
    if (appEl) appEl.hidden = false;

    if (window.SuntubeCourseSRS && typeof window.SuntubeCourseSRS.updateSidebarDueBadge === "function") {
      window.SuntubeCourseSRS.updateSidebarDueBadge();
    }

    if (!path.startsWith("/courses")) {
      document.body.classList.remove("course-focus-mode", "course-studio-mode");
    }

    if (path.startsWith("/courses")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      if (!window.SuntubeCourses || typeof window.SuntubeCourses.renderRoute !== "function") {
        if (appEl) {
          appEl.innerHTML = `<div style="text-align:center; padding: 72px 20px; color: var(--yt-text-secondary);">Loading interactive courses...</div>`;
        }
        try {
          await ensureCoursesLoaded();
        } catch (err) {
          if (appEl && routeSeq === activeRouteSeq) {
            appEl.innerHTML = `<div style="text-align:center; padding: 72px 20px;"><h2>Failed to load courses</h2><p style="color:var(--yt-text-secondary);">Please refresh and try again.</p></div>`;
          }
          return;
        }
        if (routeSeq !== activeRouteSeq) return;
      }
      if (window.SuntubeCourseSRS && typeof window.SuntubeCourseSRS.updateSidebarDueBadge === "function") {
        window.SuntubeCourseSRS.updateSidebarDueBadge();
      }
      if (window.SuntubeCourses && typeof window.SuntubeCourses.renderRoute === "function") {
        window.SuntubeCourses.renderRoute(appEl, path + window.location.search);
      }
      return;
    }

    if (path.startsWith("/categories")) {
      currentCategory = "";
      renderCategoriesPage();
      return;
    }

    if (path.startsWith("/channels")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      renderChannelsPage();
      return;
    }

    if (path.startsWith("/channel/")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const channelIdentifier = decodeURIComponent(path.slice(9));
      renderChannelPage(channelIdentifier);
      return;
    }

    if (path.startsWith("/studied")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      renderStudiedFeed();
      return;
    }

    if (path.startsWith("/later")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const vids = await resolveVideos(state.later);
      if (routeSeq !== activeRouteSeq) return;
      renderFeed(vids, "Watch Later", `${vids.length} videos`);
      return;
    }

    if (path === "/playlists") {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      if (window.SuntubePlaylists) {
        window.SuntubePlaylists.renderPlaylistsIndex(appEl);
      }
      return;
    }

    if (path === "/playlist" || path.startsWith("/playlist/")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      if (window.SuntubePlaylists) {
        window.SuntubePlaylists.renderPlaylistRoute(appEl, path, window.location.hash);
      }
      return;
    }

    if (path.startsWith("/liked")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const vids = await resolveVideos(state.likes);
      if (routeSeq !== activeRouteSeq) return;
      renderFeed(vids, "Liked Videos", `${vids.length} videos`);
      return;
    }

    if (path.startsWith("/history")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const vids = await resolveVideos(state.history);
      if (routeSeq !== activeRouteSeq) return;
      renderFeed(vids, "Watch History", `${vids.length} videos`);
      return;
    }

    // Category, Search, Duration, or Channel filter from URL query params
    const catParam = searchParams.get("category") || "";
    const qParam = searchParams.get("q") || "";
    const channelParam = searchParams.get("channel") || "";
    const durParam = searchParams.get("dur") || "";
    const minDurParam = parseInt(searchParams.get("min_dur"), 10);
    const maxDurParam = parseInt(searchParams.get("max_dur"), 10);

    currentRuntimeFilters.clear();
    customRuntimeMin = null;
    customRuntimeMax = null;
    if (durParam) {
      durParam.split(",").forEach((id) => {
        const clean = id.trim();
        if (RUNTIME_BUCKETS.some((b) => b.id === clean)) {
          currentRuntimeFilters.add(clean);
        }
      });
    } else {
      const parsedMin = Number.isFinite(minDurParam) && minDurParam > 0 ? minDurParam : null;
      const parsedMax = Number.isFinite(maxDurParam) && maxDurParam > 0 ? maxDurParam : null;
      if (parsedMin === null || parsedMax === null || parsedMin < parsedMax) {
        customRuntimeMin = parsedMin;
        customRuntimeMax = parsedMax;
      }
    }
    syncRuntimeFilterUI();

    if (channelParam) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      renderChannelPage(channelParam);
      return;
    }

    if (currentCategory !== catParam) window.scrollTo({ top: 0, behavior: "smooth" });
    currentCategory = catParam;
    renderChips();

    if (searchInput) {
      searchInput.value = qParam || "";
    }
    updateSearchClearVisibility();

    if (
      !qParam &&
      currentCategory &&
      state.algorithm &&
      state.algorithm.mutes &&
      state.algorithm.mutes[currentCategory]
    ) {
      const catObj = categories.find((c) => c.id === currentCategory);
      renderFeed([], catObj ? catObj.label : "Category Feed");
      return;
    }

    // Try SQLite Server API first
    feedPage = 1;
    isFetchingMore = false;

    function applyAlgorithmToVideos(videoList) {
      if (!videoList || !videoList.length) return [];
      const algo = state.algorithm || { diversity: 0.35, depth: 0.5, discovery: 0.5, boosts: {}, mutes: {} };
      const taste = computeUserTaste();
      const seenCreators = taste.seenCreators;
      const diversity = typeof algo.diversity === "number" ? algo.diversity : 0.35;
      const focusWeight = Math.max(0.15, (0.75 - diversity) / 0.65);

      const filtered = videoList.filter((v) => {
        const slug = getCanonicalSlug(v);
        return !algo.mutes || !algo.mutes[slug];
      });

      const scored = filtered.map((v) => {
        let multiplier = 1.0;
        const slug = getCanonicalSlug(v);

        if (taste.maxCatWeight > 0 && taste.catTally[slug] > 0) {
          multiplier *= 1.0 + (taste.catTally[slug] / taste.maxCatWeight) * 0.45 * focusWeight;
        }

        if (algo.boosts && algo.boosts[slug]) {
          multiplier *= 1.0 + 0.45 * (0.6 + focusWeight * 0.4);
        }

        const dur = v.duration || 0;
        if (algo.depth > 0.5) {
          if (dur >= 2700) multiplier *= 1.0 + (algo.depth - 0.5) * 0.8;
          else if (dur < 900) multiplier *= 1.0 - (algo.depth - 0.5) * 0.4;
        } else if (algo.depth < 0.5) {
          if (dur > 0 && dur <= 1500) multiplier *= 1.0 + (0.5 - algo.depth) * 0.6;
          else if (dur >= 3000) multiplier *= 1.0 - (0.5 - algo.depth) * 0.4;
        }

        const isUnseen = !seenCreators.has(v.channel);
        if (algo.discovery > 0.5) {
          if (isUnseen) multiplier *= 1.0 + (algo.discovery - 0.5) * 0.7;
        } else if (algo.discovery < 0.5) {
          if (!isUnseen) multiplier *= 1.0 + (0.5 - algo.discovery) * 0.7;
        }

        // Exploration jitter scales with diversity (tighter focus at 0.10, more serendipity at 0.70)
        const jitterAmp = 0.06 + diversity * 0.28;
        const jitter = (1 - jitterAmp / 2) + jitterAmp * Math.random();
        return { video: v, score: (v.quality || 50) * multiplier * jitter };
      });

      scored.sort((a, b) => b.score - a.score);
      return enforceCreatorSpacing(scored.map((x) => x.video), 4);
    }

    function enforceCreatorSpacing(videos, minGap = 4) {
      if (!videos || videos.length <= 1) return videos || [];
      const pool = videos.slice();
      const result = [];
      const lastSeenIndex = new Map();

      while (pool.length > 0) {
        const pos = result.length;
        let pickedIdx = -1;

        for (let i = 0; i < pool.length; i++) {
          const ch = (pool[i].channel || pool[i].channel_id || "").toLowerCase().trim();
          const prevPos = lastSeenIndex.get(ch);
          if (prevPos === undefined || pos - prevPos > minGap) {
            pickedIdx = i;
            break;
          }
        }

        // If all remaining items violate minGap, pick the one furthest from its last appearance
        if (pickedIdx === -1) {
          let bestDist = -1;
          for (let i = 0; i < pool.length; i++) {
            const ch = (pool[i].channel || pool[i].channel_id || "").toLowerCase().trim();
            const prevPos = lastSeenIndex.get(ch);
            const dist = prevPos === undefined ? Infinity : pos - prevPos;
            if (dist > bestDist) {
              bestDist = dist;
              pickedIdx = i;
            }
          }
          if (pickedIdx === -1) pickedIdx = 0;
        }

        const [chosen] = pool.splice(pickedIdx, 1);
        const chosenCh = (chosen.channel || chosen.channel_id || "").toLowerCase().trim();
        if (chosenCh) lastSeenIndex.set(chosenCh, pos);
        result.push(chosen);
      }

      return result;
    }

    async function fetchApiFeed(isNext = false) {
      const currentDismissed = new Set(state.dismissed || []);
      const seenSet = new Set(Object.keys(state.seen || {}));
      const algo = state.algorithm || {};
      const mutedSlugs = Object.keys(algo.mutes || {}).filter((k) => algo.mutes[k]);
      const taste = computeUserTaste();
      const fetchLimit = qParam ? 36 : 48;
      let url = `/api/feed?page=${feedPage}&limit=${fetchLimit}`;
      if (!qParam) {
        const early = (!isNext && feedPage === 1 && !currentCategory && window.__EARLY_FEED__) ? window.__EARLY_FEED__ : null;
        const feedSeed = early ? early.seed : Math.floor(Math.random() * 16);
        url += `&seed=${feedSeed}`;
      }

      // Feature 2: Duration / Runtime Filtering
      if (hasCustomRuntimeRange()) {
        if (customRuntimeMin !== null) url += `&min_dur=${encodeURIComponent(customRuntimeMin)}`;
        if (customRuntimeMax !== null) url += `&max_dur=${encodeURIComponent(customRuntimeMax)}`;
      } else if (currentRuntimeFilters.size > 0) {
        const durIds = getOrderedRuntimeBuckets().map((b) => b.id).join(",");
        url += `&dur=${encodeURIComponent(durIds)}`;
      } else if (!qParam && typeof algo.depth === "number" && algo.depth !== 0.5) {
        url += `&depth=${encodeURIComponent(algo.depth)}`;
      }

      if (qParam) {
        url += `&q=${encodeURIComponent(qParam)}`;
        if (mutedSlugs.length > 0) url += `&mutes=${encodeURIComponent(mutedSlugs.join(","))}`;
      } else {
        if (currentCategory) {
          url += `&area=${encodeURIComponent(currentCategory)}`;
        } else {
          if (mutedSlugs.length > 0) url += `&mutes=${encodeURIComponent(mutedSlugs.join(","))}`;
          const explicitBoosts = Object.keys(algo.boosts || {}).filter((k) => algo.boosts[k] && !(algo.mutes && algo.mutes[k]));
          const boostSlugs = Array.from(new Set([...explicitBoosts, ...taste.topCategories])).slice(0, 6);
          if (boostSlugs.length > 0) url += `&boosts=${encodeURIComponent(boostSlugs.join(","))}`;
          url += `&diversity=${encodeURIComponent(typeof algo.diversity === "number" ? algo.diversity : 0.35)}`;
          const disc = typeof algo.discovery === "number" ? algo.discovery : 0.5;
          if (disc !== 0.5) {
            url += `&discovery=${encodeURIComponent(disc)}`;
            const topCreators = Object.entries(taste.creatorTally || {})
              .sort((a, b) => b[1] - a[1])
              .slice(0, 10)
              .map(([name]) => name);
            if (topCreators.length > 0) {
              url += `&creators=${encodeURIComponent(topCreators.join("|"))}`;
            }
          }
        }
      }

      try {
        let data = null;
        if (!isNext && feedPage === 1 && !qParam && !currentCategory && window.__EARLY_FEED__) {
          const early = window.__EARLY_FEED__;
          window.__EARLY_FEED__ = null;
          if (early && early.url === url && early.promise) {
            data = await early.promise;
          }
        }
        if (!data) {
          const res = await fetch(url);
          if (routeSeq !== activeRouteSeq) return true;
          if (!res.ok) throw new Error("API not available");
          data = await res.json();
        }
        if (routeSeq !== activeRouteSeq) return true;
        if (!data || !Array.isArray(data.items) || data.fallback) throw new Error("API fallback");
        data.items = data.items.filter((v) => v && !currentDismissed.has(v.id));
        if (!qParam && data.items.length > 36) {
          const unseenItems = data.items.filter((v) => !seenSet.has(v.id));
          if (unseenItems.length >= 24) {
            data.items = unseenItems.slice(0, 36);
          } else {
            const seenFallback = data.items.filter((v) => seenSet.has(v.id));
            data.items = unseenItems.concat(seenFallback).slice(0, 36);
          }
        }
        if (currentCategory && data.items.length < 12) {
          // If server category query returned fewer than 12 items, fall back to rich client catalog
          throw new Error("Category fallback to local engine");
        }

        if (qParam && data.items.length === 0) {
          // If server returns 0, fallback to client-side engine with concept bridges!
          const eng = await ensureLocalEngine();
          if (routeSeq !== activeRouteSeq) return true;
          const localResults = eng ? eng.search(qParam).filter((v) => !dismissed.has(v.id)) : [];
          if (localResults.length > 0) {
            renderFeed(localResults, `Search results for "${qParam}"`, `${localResults.length} matches`);
            return true;
          }
        }

        if (hasRuntimeFilter()) {
          data.items = data.items.filter((v) => matchesRuntimeFilter(v.duration));
        }

        data.items.forEach((v) => loadedVideosMap.set(v.id, v));
        if (!qParam) {
          data.items = applyAlgorithmToVideos(data.items);
        }
        if (!isNext && !qParam && data.items.length === 0) {
          throw new Error("Empty home API feed fallback");
        }

        let feedTitle = "Curated For You";
        if (qParam) {
          feedTitle = `Search results for "${qParam}"`;
        } else if (currentCategory) {
          const catObj = categories.find((c) => c.id === currentCategory);
          feedTitle = catObj ? catObj.label : "Category Feed";
        }

        if (isNext) {
          const grid = document.getElementById("main-video-grid");
          if (grid) {
            grid.insertAdjacentHTML("beforeend", data.items.map((v) => renderVideoCard(v, 99)).join(""));
          }
          const loadWrap = document.querySelector(".load-more-wrap");
          if (loadWrap) {
            if (data.hasMore) {
              const btn = document.getElementById("btn-load-more");
              if (btn) {
                btn.innerHTML = `
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M12 5v14M19 12l-7 7-7-7"/>
                  </svg>
                  <span>Browse Next 36 Records</span>`;
                btn.disabled = false;
              }
            } else {
              loadWrap.remove();
            }
          }
        } else {
          let countSub = `${(data.total || data.items.length).toLocaleString()} videos in catalog`;
          if (qParam) {
            countSub = data.hasMore ? `${data.items.length}+ matches` : `${data.items.length} matches`;
          }
          renderFeed(
            data.items,
            feedTitle,
            countSub,
            data.hasMore,
            () => {
              if (isFetchingMore) return;
              isFetchingMore = true;
              feedPage++;
              fetchApiFeed(true).finally(() => {
                isFetchingMore = false;
              });
            }
          );
        }

        // Track seen exposure (keep recent 150 keys to prevent localStorage bloat)
        state.seen = state.seen || {};
        for (const v of data.items.slice(0, 24)) {
          state.seen[v.id] = (state.seen[v.id] || 0) + 1;
        }
        const seenKeys = Object.keys(state.seen);
        if (seenKeys.length > 200) {
          const trimmed = {};
          for (const k of seenKeys.slice(-150)) {
            trimmed[k] = state.seen[k];
          }
          state.seen = trimmed;
        }
        saveState();
        return true;
      } catch (err) {
        return false;
      }
    }

    // Fallback: Client-side Engine
    function filterByDuration(list) {
      if (!hasRuntimeFilter()) return list;
      return list.filter((v) => matchesRuntimeFilter(v.duration));
    }

    // When in a Watch Party, render the synchronized room feed (exact same videos in exact same order for all participants)
    if (partyState && partyState.inParty && partyState.roomId && !qParam) {
      await ensureLocalEngine();
      if (routeSeq !== activeRouteSeq) return;
      const candidates = filterByDuration(DATA.videos.filter((v) => !dismissed.has(v.id)));
      const roomVideos = enforceCreatorSpacing(
        rankPartyRoomVideos(
          candidates,
          currentCategory,
          partyState.roomId,
          partyState.votes,
          partyState.roomBoosts
        ),
        4
      );

      const catObj = categories.find((c) => c.id === currentCategory);
      const feedTitle = catObj
        ? `${catObj.icon || ""} ${catObj.label}`
        : `Room Feed (${partyState.roomId.toUpperCase()})`;
      const feedSubtitle = `Synchronized Room Catalog • Both of you see the exact same videos in this order`;

      const PAGE_SIZE = 48;
      let shownCount = PAGE_SIZE;
      const initialSlice = roomVideos.slice(0, shownCount);

      const onLoadMoreRoom = () => {
        const nextSlice = roomVideos.slice(shownCount, shownCount + PAGE_SIZE);
        shownCount += nextSlice.length;
        const grid = document.getElementById("main-video-grid");
        if (grid && nextSlice.length > 0) {
          grid.insertAdjacentHTML("beforeend", nextSlice.map((v) => renderVideoCard(v, 99)).join(""));
        }
        const loadWrap = document.querySelector(".load-more-wrap");
        if (loadWrap && shownCount >= roomVideos.length) {
          loadWrap.remove();
        } else {
          const btn = document.getElementById("btn-load-more-feed");
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = `<span>Load More Essays</span>`;
          }
        }
      };

      renderFeed(initialSlice, feedTitle, feedSubtitle, roomVideos.length > shownCount, onLoadMoreRoom);

      state.seen = state.seen || {};
      for (const v of initialSlice.slice(0, 36)) {
        state.seen[v.id] = (state.seen[v.id] || 0) + 1;
      }
      saveState();
      return;
    }

    if (appEl && (!appEl.children.length || !appEl.querySelector("#main-video-grid"))) {
      const skelCards = Array.from({ length: 12 }, () => `
        <div class="video-card skeleton-card" aria-hidden="true">
          <div class="thumb-wrap skeleton-box"></div>
          <div class="video-info">
            <div class="skeleton-avatar skeleton-box"></div>
            <div class="video-meta" style="flex:1;">
              <div class="skeleton-line skeleton-box" style="width:92%;height:14px;margin-bottom:8px;"></div>
              <div class="skeleton-line skeleton-box" style="width:62%;height:12px;"></div>
            </div>
          </div>
        </div>`).join("");
      appEl.innerHTML = `<div class="video-grid skeleton-grid" aria-busy="true">${skelCards}</div>`;
    }

    const apiOk = await fetchApiFeed();
    if (apiOk || routeSeq !== activeRouteSeq) return;

    try {
      await ensureLocalEngine();
    } catch (_) {}
    if (routeSeq !== activeRouteSeq || !engine) return;

    if (qParam) {
      let results = engine.search(qParam).filter((v) => !dismissed.has(v.id));
      results = filterByDuration(results);
      renderFeed(results, `Search results for "${qParam}"`, `${results.length} videos`);
      return;
    }

    const seenMap = new Map(Object.entries(state.seen || {}));

    if (currentCategory) {
      const catObj = categories.find((c) => c.id === currentCategory);
      const title = catObj ? `${catObj.icon || ""} ${catObj.label}` : "Category Feed";
      let catVids = DATA.videos.filter(
        (v) => (v.categorySlug === currentCategory || v.area === currentCategory) && !dismissed.has(v.id)
      );
      catVids = filterByDuration(catVids);
      const profile = engine.buildProfile(state);
      const rankedCat = engine.rank(catVids, {
        count: 120,
        seen: seenMap,
        dismissed,
        diversity: state.algorithm?.diversity ?? 0.25,
      });
      const tunedCat = applyAlgorithmToVideos(rankedCat);
      renderFeed(tunedCat, title, `${tunedCat.length} videos`);

      state.seen = state.seen || {};
      for (const v of tunedCat.slice(0, 24)) {
        state.seen[v.id] = (state.seen[v.id] || 0) + 1;
      }
      saveState();
      return;
    }

    // Default Home Feed (Ranked using Engine + diversity + rotation)
    const baseCandidates = filterByDuration(DATA.videos.filter((v) => !dismissed.has(v.id)));
    const profile = engine.buildProfile(state);
    const ranked = engine.rank(baseCandidates, {
      count: 120,
      seen: seenMap,
      dismissed,
      diversity: state.algorithm?.diversity ?? 0.35,
      profile,
    });
    const tuned = applyAlgorithmToVideos(ranked);

    let feedSubtitle = `${DATA.videos.length} videos in catalog`;
    if (hasRuntimeFilter()) {
      feedSubtitle = `${tuned.length} essays (${formatRuntimePillLabel()})`;
    }

    renderFeed(tuned, "Curated For You", feedSubtitle);

    state.seen = state.seen || {};
    for (const v of tuned.slice(0, 36)) {
      state.seen[v.id] = (state.seen[v.id] || 0) + 1;
    }
    saveState();
  }

  initMiniplayerDragAndResize();

  // Initial render
  if (window.SuntubePlaylists) {
    window.SuntubePlaylists.init({
      state,
      saveState,
      getVideo: (id) =>
        loadedVideosMap.get(id) ||
        (typeof engine !== "undefined" && engine && engine.byId && engine.byId.get(id)) ||
        (state.laterCache && state.laterCache[id]) ||
        null,
      cacheVideo: cacheLaterVideo,
      fetchVideoById: async (id) => {
        const res = await fetch(`/api/video?id=${encodeURIComponent(id)}`);
        if (!res.ok) return null;
        const row = await res.json();
        if (!row || row.error) return null;
        const v = {
          id: row.id || id,
          title: row.title || "YouTube Video",
          channel: row.channel || "Curated Channel",
          channelId: row.channel_id || row.channelId || "",
          channelAvatar: row.channel_avatar || row.channelAvatar || "",
          category: row.category || "",
          categorySlug: row.category_slug || row.categorySlug || row.area || "",
          thumb: row.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`,
          published: row.published || "",
          views: row.views || 0,
          duration: row.duration || 0,
          description: row.description || "",
          quality: row.quality || 0,
        };
        loadedVideosMap.set(v.id, v);
        return v;
      },
      openWatch,
      navigateToPath,
      showToast,
      updateUIButtons,
      formatDuration,
      esc,
      thumbSrc,
      videoHref,
      getCurrentWatchVideo: () => currentWatchVideo,
      switchStudioTab,
    });
  }
  setupStudioScratchpad();
  setupWatchParty();
  updateBadges();
  renderChips();
  handleRoute();
  setupChangelog();
  try {
    if (localStorage.getItem("suntube.courses.srs.v1") || localStorage.getItem("suntube.courses.v1")) {
      const loadSrsBadge = () => {
        Promise.all([
          loadScriptOnce("/data/courses.js"),
          loadScriptOnce("/js/course-srs.js"),
        ]).then(() => {
          if (window.SuntubeCourseSRS && typeof window.SuntubeCourseSRS.updateSidebarDueBadge === "function") {
            window.SuntubeCourseSRS.updateSidebarDueBadge();
          }
        }).catch(() => {});
      };
      if (typeof requestIdleCallback === "function") {
        requestIdleCallback(loadSrsBadge, { timeout: 2500 });
      } else {
        setTimeout(loadSrsBadge, 1500);
      }
    }
  } catch (_) {}
  function onBrowserRouteEvent() {
    const key = currentRouteKey();
    const hasLegacyHash = window.location.hash && window.location.hash.startsWith("#/");
    if (!hasLegacyHash && key === lastEventRouteUrl) return;
    if (window.history.state && typeof window.history.state.appIdx === "number") {
      currentHistoryIdx = window.history.state.appIdx;
    } else {
      currentHistoryIdx += 1;
      window.history.replaceState({ appIdx: currentHistoryIdx }, "", window.location.href);
    }
    lastEventRouteUrl = key;
    handleRoute();
  }
  window.addEventListener("hashchange", onBrowserRouteEvent);
  window.addEventListener("popstate", onBrowserRouteEvent);

  function setupChangelog() {
    const entries = Array.isArray(window.FMHY_CHANGELOG) ? window.FMHY_CHANGELOG : [];
    if (!entries.length) return;

    const LAST_SEEN_KEY = "fmhy_changelog_last_seen_id";
    const OPT_OUT_KEY = "fmhy_changelog_opt_out";

    const modalEl = document.getElementById("changelog-modal");
    const cardEl = document.getElementById("changelog-modal-card");
    const entriesEl = document.getElementById("changelog-entries");
    const headerMetaEl = document.getElementById("changelog-header-meta");
    const closeBtn = document.getElementById("btn-close-changelog");
    const dismissBtn = document.getElementById("btn-dismiss-changelog");
    const optOutCheckbox = document.getElementById("changelog-optout-checkbox");
    const footerTrigger = document.getElementById("btn-whats-new");
    const drawerTrigger = document.getElementById("btn-drawer-whats-new");
    const footerDot = document.getElementById("footer-changelog-dot");
    const drawerDot = document.getElementById("drawer-changelog-dot");

    const latestId = entries[0].id;
    let lastSeenId = null;
    let isOptedOut = false;
    let hasExistingAppData = false;
    try {
      lastSeenId = localStorage.getItem(LAST_SEEN_KEY);
      isOptedOut = localStorage.getItem(OPT_OUT_KEY) === "true";
      hasExistingAppData = Boolean(
        localStorage.getItem("suntube.state.v1") ||
        localStorage.getItem("healtube.state.v2") ||
        localStorage.getItem("dearrow_titles") ||
        localStorage.getItem("party_username")
      );
    } catch (_) {}

    // Rule 1: Only treat as brand-new visitor if BOTH last_seen_id is missing AND no existing app data exists
    if (!lastSeenId && !hasExistingAppData) {
      try { localStorage.setItem(LAST_SEEN_KEY, latestId); } catch (_) {}
      lastSeenId = latestId;
    }

    // Determine unseen entries (newest-first up to lastSeenId; if lastSeenId is null with existing data, all entries are unseen)
    const unseenIds = new Set();
    for (const entry of entries) {
      if (lastSeenId && entry.id === lastSeenId) break;
      unseenIds.add(entry.id);
    }

    const hasUnseen = unseenIds.size > 0;
    const hasMajorUnseen = entries.some((e) => unseenIds.has(e.id) && e.major === true);

    function setDotsVisible(visible) {
      if (footerDot) footerDot.hidden = !visible;
      if (drawerDot) drawerDot.hidden = !visible;
    }

    function markAllRead() {
      try { localStorage.setItem(LAST_SEEN_KEY, latestId); } catch (_) {}
      setDotsVisible(false);
    }

    setDotsVisible(hasUnseen);

    if (optOutCheckbox) {
      optOutCheckbox.checked = isOptedOut;
      optOutCheckbox.addEventListener("change", () => {
        try {
          localStorage.setItem(OPT_OUT_KEY, optOutCheckbox.checked ? "true" : "false");
        } catch (_) {}
      });
    }

    function renderChangelogEntries() {
      if (!entriesEl) return;
      const typeLabelMap = { feature: "NEW", polish: "POLISH", fix: "FIX" };
      const discordBannerHtml = `
        <div class="changelog-discord-banner">
          <div class="changelog-discord-banner-info">
            <div class="changelog-discord-icon">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
                <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.929 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.894.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
              </svg>
            </div>
            <div>
              <div class="changelog-discord-title">Join the Community</div>
              <div class="changelog-discord-sub">Suggest channels, vote on updates &amp; join Watch Parties</div>
            </div>
          </div>
          <a href="https://discord.gg/tv5jw36RXF" target="_blank" rel="noopener noreferrer" class="changelog-discord-btn">
            <span>Join Discord Server</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>`;

      entriesEl.innerHTML = entries.map((entry, idx) => {
        const isUnseen = unseenIds.has(entry.id);
        const itemsHtml = (entry.items || []).map((it) => {
          const t = it.type || "feature";
          const lbl = typeLabelMap[t] || "NEW";
          return `
            <li class="changelog-item-row">
              <span class="changelog-type-pill changelog-type-pill--${esc(t)}">${esc(lbl)}</span>
              <span>${esc(it.text)}</span>
            </li>`;
        }).join("");

        const channelsHtml = (entry.channelsAdded && entry.channelsAdded.length)
          ? `<div class="changelog-channels-block">
              <div class="changelog-channels-label">Channels Added</div>
              <div class="changelog-channels-chips">
                ${entry.channelsAdded.map((ch) => `
                  <button type="button" class="changelog-channel-chip" data-changelog-channel="${esc(ch.name)}">
                    <span>${esc(ch.displayName || ch.name)}</span>
                    <span aria-hidden="true">→</span>
                  </button>`).join("")}
              </div>
            </div>`
          : "";

        return `
          <article class="changelog-entry">
            <div class="changelog-entry-top">
              <span class="changelog-entry-date">${esc(entry.date)}</span>
              ${entry.version ? `<span class="changelog-version-pill">${esc(entry.version)}</span>` : ""}
              ${isUnseen ? `<span class="changelog-unseen-pill">${idx === 0 ? "LATEST" : "UNREAD"}</span>` : ""}
            </div>
            <h3 class="changelog-entry-title">${esc(entry.title)}</h3>
            <ul class="changelog-items-list">${itemsHtml}</ul>
            ${channelsHtml}
          </article>`;
      }).join("") + discordBannerHtml;

      entriesEl.querySelectorAll("[data-changelog-channel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const chName = btn.getAttribute("data-changelog-channel");
          closeChangelogModal();
          if (chName) {
            navigateToPath(`/channel/${encodeURIComponent(chName)}`);
          }
        });
      });
    }

    let prevBodyOverflow = "";
    let prevBodyPaddingRight = "";

    function openChangelogModal() {
      if (!modalEl) return;
      renderChangelogEntries();
      const scrollbarW = window.innerWidth - document.documentElement.clientWidth;
      prevBodyOverflow = document.body.style.overflow;
      prevBodyPaddingRight = document.body.style.paddingRight;
      document.body.style.overflow = "hidden";
      if (scrollbarW > 0) document.body.style.paddingRight = `${scrollbarW}px`;
      modalEl.hidden = false;
      markAllRead();
      if (cardEl) cardEl.focus();
    }

    function closeChangelogModal() {
      if (!modalEl || modalEl.hidden) return;
      modalEl.hidden = true;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.paddingRight = prevBodyPaddingRight;
      if (cardEl) cardEl.style.transform = "";
      markAllRead();
    }

    if (footerTrigger) {
      footerTrigger.addEventListener("click", (e) => {
        e.preventDefault();
        openChangelogModal();
      });
    }

    if (drawerTrigger) {
      drawerTrigger.addEventListener("click", () => {
        if (typeof closeMobileSidebar === "function") closeMobileSidebar();
        document.body.classList.remove("sidebar-open");
        openChangelogModal();
      });
    }

    if (closeBtn) closeBtn.addEventListener("click", closeChangelogModal);
    if (dismissBtn) dismissBtn.addEventListener("click", closeChangelogModal);
    if (modalEl) {
      modalEl.addEventListener("click", (e) => {
        if (e.target === modalEl) closeChangelogModal();
      });
    }

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modalEl && !modalEl.hidden) {
        closeChangelogModal();
      }
    });

    // Mobile swipe-down-to-dismiss on bottom sheet
    if (cardEl) {
      let touchStartY = 0;
      let touchDeltaY = 0;
      const bodyEl = document.getElementById("changelog-body");
      cardEl.addEventListener("touchstart", (e) => {
        if (window.innerWidth > 768) return;
        if (bodyEl && bodyEl.scrollTop > 0 && e.target.closest("#changelog-body")) return;
        touchStartY = e.touches[0].clientY;
        touchDeltaY = 0;
      }, { passive: true });

      cardEl.addEventListener("touchmove", (e) => {
        if (!touchStartY || window.innerWidth > 768) return;
        const dy = e.touches[0].clientY - touchStartY;
        if (dy > 0) {
          touchDeltaY = dy;
          cardEl.style.transform = `translateY(${dy}px)`;
        }
      }, { passive: true });

      cardEl.addEventListener("touchend", () => {
        if (!touchStartY) return;
        if (touchDeltaY > 90) {
          closeChangelogModal();
        } else {
          cardEl.style.transform = "";
        }
        touchStartY = 0;
        touchDeltaY = 0;
      });
    }

    // Rule 2 & 3: Auto-open only for returning visitors with major unseen updates on browse routes
    const path = window.location.pathname || "/";
    const hash = window.location.hash || "";
    const qs = window.location.search || "";
    const isDeepLink =
      path.startsWith("/v/") ||
      path.startsWith("/party") ||
      qs.includes("v=") ||
      qs.includes("party=") ||
      hash.startsWith("#/v/") ||
      hash.startsWith("#/party");

    if (hasMajorUnseen && !isOptedOut && !isDeepLink) {
      setTimeout(openChangelogModal, 400);
    }
  }

  // Keep state synchronized across open tabs (History, Continue Watching, Liked, Watch Later, Settings)
  window.addEventListener("storage", (e) => {
    if (e.key === "party_username") {
      if (typeof partyState === "object" && partyState) {
        partyState.username = e.newValue || "";
      }
      return;
    }
    if (e.key !== null && e.key !== KEY) return;
    const fresh = loadState();
    Object.assign(state, fresh);
    document.documentElement.setAttribute("data-theme", state.theme === "light" ? "light" : "dark");
    updateBadges();
    updateUIButtons();
    updateFeedShelves();
    syncSettingsSwitches();
    if (algoModal && !algoModal.hidden) {
      renderAlgorithmModalContent();
    }
    const path = window.location.pathname || "/";
    const inFullWatch = watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode");
    if (
      !inFullWatch &&
      (path.startsWith("/history") ||
        path.startsWith("/liked") ||
        path.startsWith("/later") ||
        path.startsWith("/studied"))
    ) {
      handleRoute();
    }
  });
})();
