/* heaLTUBE — Authentic YouTube Interface & Recommender Engine */
(function () {
  "use strict";

  const DATA = window.KEPT_DATA || { videos: [], categories: [], areas: [] };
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
  const tabContentScratchpad = document.getElementById("tab-content-scratchpad");
  const tabContentRelated = document.getElementById("tab-content-related");
  const scratchpadEditorWrap = document.getElementById("scratchpad-editor-wrap");
  const scratchpadLiveCanvas = document.getElementById("scratchpad-live-canvas");
  const scratchpadSourceArea = document.getElementById("scratchpad-source-area");
  const btnSpToggleMode = document.getElementById("btn-sp-toggle-mode");
  const spModeLabel = document.getElementById("sp-mode-label");
  const scratchpadToolbar = document.getElementById("scratchpad-toolbar");
  const scratchpadSaveStatus = document.getElementById("scratchpad-save-status");
  const scratchpadWordCount = document.getElementById("scratchpad-word-count");
  const notesIndicator = document.getElementById("notes-indicator");

  const spTabLive = document.getElementById("sp-tab-live");
  const spTabSource = document.getElementById("sp-tab-source");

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
    signalMeta: {},
    algorithm: {
      diversity: 0.35,
      depth: 0.5,
      discovery: 0.4,
      boosts: {},
      mutes: {},
    },
    settings: { ...DEFAULT_SETTINGS },
  });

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
    st.signalMeta = st.signalMeta && typeof st.signalMeta === "object" ? st.signalMeta : {};
    st.algorithm = Object.assign({
      diversity: 0.35,
      depth: 0.5,
      discovery: 0.4,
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
      "gaming-challenges": "game-design-essays",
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
      entertainment: "comedy",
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

      const currentId = currentWatchVideo?.id || (window.location.hash.startsWith("#/v/") ? window.location.hash.slice(4).split("?")[0] : "");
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
    if (!n || isNaN(n)) return "1.2K views";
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

  // Check dataset readiness
  if (!DATA.videos || !DATA.videos.length) {
    appEl.innerHTML = `
      <div style="text-align:center; padding: 80px 20px;">
        <h2 style="font-size:24px; margin-bottom:12px;">Building curated channel catalog...</h2>
        <p style="color:var(--yt-text-secondary); max-width:500px; margin:0 auto;">
          The ingestion pipeline is currently pulling and scoring videos from your Google Sheets channel roster.
          Please wait a moment and refresh.
        </p>
      </div>`;
    return;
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

  // Initialize engine
  const engine = new window.Kept.Engine(DATA);
  const categories = DATA.categories || DATA.areas || [];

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

  // Sync categories dynamically from SQLite API if available
  async function syncCategories() {
    try {
      const res = await fetch("/api/categories");
      if (res.ok) {
        const data = await res.json();
        if (data.categories && data.categories.length) {
          categories.length = 0;
          categories.push(...data.categories);
          renderChips();
        }
      }
    } catch {}
  }
  syncCategories();

  // Active filter state
  let currentCategory = "";
  let currentRuntimeFilter = "";
  let searchQuery = "";
  let feedPage = 1;
  let isFetchingMore = false;

  const runtimeFilterEl = document.getElementById("runtime-filter");
  const mobileRuntimeBtn = document.getElementById("btn-mobile-runtime-filter");
  const mobileRuntimeDot = document.getElementById("mobile-runtime-dot");
  const runtimeSheet = document.getElementById("runtime-sheet");
  const runtimeSheetBackdrop = document.getElementById("runtime-sheet-backdrop");
  const closeRuntimeSheetBtn = document.getElementById("btn-close-runtime-sheet");

  function syncRuntimeFilterUI(val) {
    currentRuntimeFilter = val || "";
    if (runtimeFilterEl) runtimeFilterEl.value = currentRuntimeFilter;
    if (mobileRuntimeDot) mobileRuntimeDot.hidden = !currentRuntimeFilter;
    if (mobileRuntimeBtn) mobileRuntimeBtn.classList.toggle("has-filter", Boolean(currentRuntimeFilter));
    document.querySelectorAll(".runtime-sheet-opt").forEach((opt) => {
      opt.classList.toggle("active", (opt.getAttribute("data-runtime") || "") === currentRuntimeFilter);
    });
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

  if (runtimeFilterEl) {
    runtimeFilterEl.addEventListener("change", () => {
      syncRuntimeFilterUI(runtimeFilterEl.value);
      feedPage = 1;
      handleRoute();
    });
  }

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
      syncRuntimeFilterUI(val);
      closeRuntimeSheet();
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

  // Render Top Sticky Category Chips
  function renderChips() {
    if (!chipsBar) return;
    const items = [
      { id: "", label: "All" },
      ...categories.map((c) => ({ id: c.id, label: c.label, icon: c.icon })),
    ];

    chipsBar.innerHTML = items
      .map((item) => {
        const active = currentCategory === item.id ? "active" : "";
        return `<button class="chip-btn ${active}" data-cat="${esc(item.id)}">${esc(item.label)}</button>`;
      })
      .join("");

    chipsBar.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const cat = btn.getAttribute("data-cat");
        setCategory(cat);
      });
    });

    setTimeout(() => {
      updateChipScrollButtons();
      const activeBtn = chipsBar.querySelector(".chip-btn.active");
      if (activeBtn) {
        activeBtn.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    }, 50);
  }

  // Render Dedicated Categories Directory View
  function renderCategoriesPage() {
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (watchView) watchView.hidden = true;
    if (appEl) {
      appEl.hidden = false;
      appEl.innerHTML = `
        <div class="categories-directory-view">
          <div class="categories-dir-header">
            <h2>Explore Categories</h2>
            <p>Curated channels across 24 disciplines of craft, science, philosophy, and longform essays.</p>
          </div>
          <div class="categories-cards-grid">
            ${categories.map((c) => `
              <a href="#/?category=${encodeURIComponent(c.id)}" class="category-card" data-cat="${esc(c.id)}">
                <div class="cat-card-icon">
                  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path>
                    <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path>
                  </svg>
                </div>
                <div class="cat-card-body">
                  <h3>${esc(c.label)}</h3>
                  <p>Browse collection</p>
                </div>
              </a>
            `).join("")}
          </div>
        </div>
      `;
    }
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
  async function renderChannelsPage() {
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (watchView) watchView.hidden = true;
    if (!appEl) return;
    appEl.hidden = false;

    const allChannels = await getChannelsList();
    let currentSearch = "";
    let currentCat = "";
    let currentSort = "added";

    function getFilteredChannels() {
      let list = allChannels.slice();
      if (currentCat) {
        list = list.filter((ch) => ch.categorySlug === currentCat || ch.category === currentCat);
      }
      if (currentSearch) {
        const q = currentSearch.toLowerCase().trim();
        list = list.filter((ch) =>
          (ch.name && ch.name.toLowerCase().includes(q)) ||
          (ch.handle && ch.handle.toLowerCase().includes(q)) ||
          (ch.category && ch.category.toLowerCase().includes(q))
        );
      }
      if (currentSort === "added") {
        // Sort strictly by when the channel was added into FMHYTube (newest additions first)
        list.sort((a, b) => (b.addedOrder || b.firstRowid || 0) - (a.addedOrder || a.firstRowid || 0));
      } else if (currentSort === "oldest") {
        // Original roster additions first
        list.sort((a, b) => (a.addedOrder || a.firstRowid || 0) - (b.addedOrder || b.firstRowid || 0));
      } else if (currentSort === "videos") {
        list.sort((a, b) => (b.videoCount || 0) - (a.videoCount || 0));
      } else if (currentSort === "az") {
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
      } else if (currentSort === "za") {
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
        const addedBadgeHtml = ch.dateLabel
          ? `<span class="channel-card-added-badge ${isNewWave ? "recent-wave" : ""}" title="Added to FMHYTube on ${esc(ch.dateAdded)}">Added ${esc(ch.dateLabel)}</span>`
          : "";

        return `
          <a href="#/channel/${encodeURIComponent(ch.name)}" class="channel-card" data-action="channel" data-channel="${esc(ch.name)}">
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
            <option value="added">Recently Added to FMHYTube</option>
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

    renderCards();

    const searchInputEl = document.getElementById("channels-search-input");
    const catSelectEl = document.getElementById("channels-cat-select");
    const sortSelectEl = document.getElementById("channels-sort-select");

    if (searchInputEl) {
      searchInputEl.addEventListener("input", (e) => {
        currentSearch = e.target.value;
        renderCards();
      });
    }
    if (catSelectEl) {
      catSelectEl.addEventListener("change", (e) => {
        currentCat = e.target.value;
        renderCards();
      });
    }
    if (sortSelectEl) {
      sortSelectEl.addEventListener("change", (e) => {
        currentSort = e.target.value;
        renderCards();
      });
    }
  }

  // Dedicated Channel Page (Video Feed + Header)
  let channelFeedPage = 1;
  let channelFeedLoading = false;
  let channelFeedHasMore = false;
  let currentActiveChannel = "";

  async function renderChannelPage(channelName) {
    if (chipsWrapper) chipsWrapper.style.display = "none";
    if (watchView) watchView.hidden = true;
    if (!appEl) return;
    appEl.hidden = false;

    currentActiveChannel = channelName;
    channelFeedPage = 1;
    channelFeedLoading = false;
    channelFeedHasMore = false;

    const allChannels = await getChannelsList();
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
        if (lastBrowseHash && lastBrowseHash !== window.location.hash) {
          window.location.hash = lastBrowseHash;
        } else {
          window.location.hash = "#/channels";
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
    currentCategory = catId;
    const catObj = (categories || []).find((c) => c.id === catId);
    const catLabel = catObj ? catObj.label : "All";
    if (partyState && partyState.inParty && partyState.roomId) {
      window.location.hash = catId ? `#/party/${partyState.roomId}?category=${encodeURIComponent(catId)}` : `#/party/${partyState.roomId}`;
      sendParty({
        type: "party:feed_filter",
        roomId: partyState.roomId,
        category: catId,
        categoryLabel: catLabel,
      });
    } else {
      window.location.hash = catId ? `#/?category=${encodeURIComponent(catId)}` : `#/`;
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

  function renderVideoCard(v) {
    const liked = (state.likes || []).includes(v.id);
    const saved = (state.later || []).includes(v.id);
    const durationLabel = v.duration ? formatDuration(v.duration) : "";
    const pubYear = v.published ? new Date(v.published).getFullYear() : null;
    const yearStr = pubYear && pubYear >= 2005 && pubYear <= 2030 ? String(pubYear) : "";

    const resolvedAvatar = v.channelAvatar || v.channel_avatar || (window.CHANNEL_AVATARS && (window.CHANNEL_AVATARS[v.channel_id] || window.CHANNEL_AVATARS[v.channel] || window.CHANNEL_AVATARS[v.channel_handle]));
    const avatarHtml = resolvedAvatar
      ? `<img class="channel-avatar" src="${esc(resolvedAvatar)}" alt="" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';" />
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
              loading="lazy"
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
      .filter((p) => p && p.id && p.seconds > 10)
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
              <a href="#/later" class="shelf-view-all" title="View all Watch Later videos">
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
        (id) => !loadedVideosMap.get(id) && !engine.byId.get(id) && !(state.laterCache && state.laterCache[id])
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
            <a href="#/" class="btn-pill active" style="text-decoration:none;">Explore Videos</a>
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
            <a href="#/" class="btn-pill active" style="text-decoration:none;">Explore Videos</a>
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
            <a href="#/" class="btn-pill active" style="text-decoration:none;">Explore Videos</a>
          </div>`;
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
      shelvesContainerHtml = `<div id="feed-shelves-container">${buildFeedShelvesHtml()}</div>`;
    }

    appEl.innerHTML = `
      ${feedHeaderHtml}
      ${shelvesContainerHtml}
      <div class="video-grid" id="main-video-grid">
        ${videos.map(renderVideoCard).join("")}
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
        btn.addEventListener("click", () => {
          btn.innerHTML = `
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="spin-icon">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
            <span>Accessing Archives...</span>`;
          btn.disabled = true;
          onLoadMore();
        });
      }
    }

    hydrateDeArrowTitles(appEl);
  }

  // Track active state
  let currentWatchVideo = null;
  let lastBrowseHash = "#/";
  let videoPlaybackStartTime = null;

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
  }

  // Cinema Mode Helpers
  function applyCinemaMode() {
    const isMobile = window.innerWidth <= 768;
    const isCinema = Boolean(state.cinemaMode) && !isMobile;
    if (watchView) watchView.classList.toggle("cinema-mode", isCinema);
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
    if (tabBtnParty) tabBtnParty.classList.toggle("active", tabName === "party");
    if (tabContentScratchpad) tabContentScratchpad.hidden = tabName !== "scratchpad";
    if (tabContentRelated) tabContentRelated.hidden = tabName !== "related";
    if (tabContentParty) tabContentParty.hidden = tabName !== "party";
  }

  // ==========================================================================
  // In-App Miniplayer Engine
  // ==========================================================================
  function minimizeToMiniplayer() {
    if (!currentWatchVideo || !watchView) return;

    watchView.classList.remove("cinema-mode");
    watchView.classList.add("miniplayer-mode");
    watchView.style.removeProperty("left");
    watchView.style.removeProperty("top");
    watchView.style.removeProperty("bottom");
    watchView.style.removeProperty("right");
    watchView.style.removeProperty("width");
    watchView.hidden = false;

    document.body.classList.remove("watching-mode");
    document.documentElement.classList.remove("preload-watching");
    if (chipsBar) chipsBar.style.display = "";
    if (chipsWrapper) chipsWrapper.style.display = "";
    if (appEl) appEl.hidden = false;

    const miniTitle = document.getElementById("miniplayer-title");
    const miniChannel = document.getElementById("miniplayer-channel");
    if (miniTitle) miniTitle.textContent = currentWatchVideo.title || "Curated Video";
    if (miniChannel) miniChannel.textContent = currentWatchVideo.channel || "Curated Channel";

    if (window.location.pathname.startsWith("/v/") || window.location.hash.startsWith("#/v/")) {
      let fallback;
      if (partyState && partyState.inParty && partyState.roomId) {
        fallback = currentCategory
          ? `#/party/${partyState.roomId}?category=${encodeURIComponent(currentCategory)}`
          : `#/party/${partyState.roomId}`;
      } else {
        fallback = (lastBrowseHash && !lastBrowseHash.startsWith("#/v/"))
          ? lastBrowseHash
          : (currentCategory ? `#/?category=${encodeURIComponent(currentCategory)}` : "#/");
      }
      window.history.pushState(null, "", fallback.startsWith("#") ? fallback : `#${fallback}`);
    }

    if (watchBtnMini) watchBtnMini.classList.add("active");
    showToast("Miniplayer active (i to expand, Esc to close)");
  }

  function expandMiniplayer() {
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

    const cleanUrl = `/v/${encodeURIComponent(currentWatchVideo.id)}`;
    if (window.location.pathname !== cleanUrl) {
      window.history.pushState(null, "", cleanUrl);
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
      if (res.ok && state.settings.sponsorBlock) {
        const segments = await res.json();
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
              const dur = currentWatchVideo.duration || (data.info.duration ? Math.floor(data.info.duration) : 0);
              state.progress = state.progress || {};
              if (dur > 0 && playerCurrentSeconds / dur >= 0.95) {
                delete state.progress[currentWatchVideo.id];
              } else {
                state.progress[currentWatchVideo.id] = {
                  id: currentWatchVideo.id,
                  title: currentWatchVideo.title || "Curated Video",
                  channel: currentWatchVideo.channel || "Curated Channel",
                  thumb: currentWatchVideo.thumb || `https://i.ytimg.com/vi/${encodeURIComponent(currentWatchVideo.id)}/hqdefault.jpg`,
                  duration: dur,
                  seconds: playerCurrentSeconds,
                  updatedAt: now,
                };
              }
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

  // True Obsidian Markdown Renderer: transforms raw Markdown into clean, rich HTML
  function renderMarkdownToHtml(md) {
    if (!md || !md.trim()) {
      return '<div class="scratchpad-empty-hint"><p>No study notes yet.</p><p style="margin-top:6px; font-size:12px; opacity:0.8;">Click to start writing Markdown, or use <strong>+ Timestamp</strong> to mark moments.</p></div>';
    }

    const lines = md.split(/\r?\n/);
    const out = [];
    let inUl = false;
    let inOl = false;
    let inCode = false;
    let codeLines = [];
    let codeLang = "";

    function closeLists() {
      if (inUl) { out.push("</ul>"); inUl = false; }
      if (inOl) { out.push("</ol>"); inOl = false; }
    }

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.trim().startsWith("```")) {
        closeLists();
        if (!inCode) {
          inCode = true;
          codeLang = line.trim().slice(3).trim();
          codeLines = [];
        } else {
          inCode = false;
          out.push(`<pre class="scratch-code-block" data-lang="${esc(codeLang)}"><code>${esc(codeLines.join("\n"))}</code></pre>`);
        }
        continue;
      }

      if (inCode) {
        codeLines.push(line);
        continue;
      }

      if (/^(---|___|\*\*\*)\s*$/.test(line.trim())) {
        closeLists();
        out.push('<hr class="scratch-hr">');
        continue;
      }

      const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        closeLists();
        const level = hMatch[1].length;
        out.push(`<div class="obs-line obs-h${level}" data-line="${i}"><span class="obs-h-text">${parseInlines(hMatch[2])}</span></div>`);
        continue;
      }

      const bqMatch = line.match(/^>\s?(.*)$/);
      if (bqMatch) {
        closeLists();
        out.push(`<blockquote class="obs-line obs-quote" data-line="${i}"><span class="obs-quote-text">${parseInlines(bqMatch[1])}</span></blockquote>`);
        continue;
      }

      // Checklist item: - [ ] or - [x]
      const taskMatch = line.match(/^[-*]\s+\[([ xX])\]\s*(.*)$/);
      if (taskMatch) {
        closeLists();
        const checked = taskMatch[1].toLowerCase() === "x";
        const content = parseInlines(taskMatch[2]);
        out.push(
          `<div class="obs-line obs-task ${checked ? "obs-done" : ""}" data-line="${i}"><input type="checkbox" class="obs-checkbox-widget" data-line="${i}" ${checked ? "checked" : ""} title="${checked ? "Mark incomplete" : "Mark done"}"><span class="obs-task-text ${checked ? "completed" : ""}">${content}</span></div>`
        );
        continue;
      }

      const ulMatch = line.match(/^[-*]\s+(.+)$/);
      if (ulMatch) {
        if (inOl) { out.push("</ol>"); inOl = false; }
        if (!inUl) { out.push('<ul class="obs-ul">'); inUl = true; }
        out.push(`<li class="obs-li" data-line="${i}"><span class="obs-bullet-widget">•</span> <span class="obs-bullet-text">${parseInlines(ulMatch[1])}</span></li>`);
        continue;
      }

      const olMatch = line.match(/^(\d+)\.\s+(.+)$/);
      if (olMatch) {
        if (inUl) { out.push("</ul>"); inUl = false; }
        if (!inOl) { out.push('<ol class="obs-ol">'); inOl = true; }
        out.push(`<li class="obs-li" data-line="${i}"><span class="obs-num-widget">${olMatch[1]}.</span> ${parseInlines(olMatch[2])}</li>`);
        continue;
      }

      if (!line.trim()) {
        closeLists();
        out.push('<div class="obs-line obs-empty"><br></div>');
        continue;
      }

      closeLists();
      out.push(`<div class="obs-line obs-p" data-line="${i}">${parseInlines(line)}</div>`);
    }

    closeLists();
    if (inCode) {
      out.push(`<pre class="scratch-code-block" data-lang="${esc(codeLang)}"><code>${esc(codeLines.join("\n"))}</code></pre>`);
    }

    return out.join("\n");
  }

  function setObsidianMode(mode) {
    obsidianMode = mode;
    state.obsidianMode = mode;
    saveState();

    if (spTabLive && spTabSource) {
      spTabLive.classList.toggle("active", mode === "live");
      spTabSource.classList.toggle("active", mode === "source");
    }

    if (mode === "source") {
      // Preserve scroll position when switching to source
      if (scratchpadLiveCanvas && scratchpadSourceArea && scratchpadLiveCanvas.style.display !== "none") {
        const ratio = scratchpadLiveCanvas.scrollTop / Math.max(1, scratchpadLiveCanvas.scrollHeight - scratchpadLiveCanvas.clientHeight);
        scratchpadSourceArea.scrollTop = ratio * Math.max(1, scratchpadSourceArea.scrollHeight - scratchpadSourceArea.clientHeight);
      }
      if (scratchpadLiveCanvas) scratchpadLiveCanvas.style.display = "none";
      if (scratchpadSourceArea) {
        scratchpadSourceArea.style.display = "block";
        scratchpadSourceArea.value = currentNotesMarkdown;
        scratchpadSourceArea.focus();
      }
    } else {
      // Preserve latest markdown from source textarea
      if (scratchpadSourceArea && scratchpadSourceArea.style.display !== "none") {
        currentNotesMarkdown = scratchpadSourceArea.value;
      }
      // Preserve scroll position when switching to live preview
      if (scratchpadLiveCanvas && scratchpadSourceArea) {
        const ratio = scratchpadSourceArea.scrollTop / Math.max(1, scratchpadSourceArea.scrollHeight - scratchpadSourceArea.clientHeight);
        scratchpadLiveCanvas.scrollTop = ratio * Math.max(1, scratchpadLiveCanvas.scrollHeight - scratchpadLiveCanvas.clientHeight);
      }
      if (scratchpadSourceArea) scratchpadSourceArea.style.display = "none";
      if (scratchpadLiveCanvas) {
        scratchpadLiveCanvas.style.display = "block";
        scratchpadLiveCanvas.innerHTML = renderMarkdownToHtml(currentNotesMarkdown);
      }
    }
    updateWordCount(currentNotesMarkdown);
  }

  function toggleObsidianMode() {
    setObsidianMode(obsidianMode === "live" ? "source" : "live");
  }

  function applyObsidianFormatting(action) {
    if (obsidianMode === "live") {
      setObsidianMode("source");
    }

    if (!scratchpadSourceArea) return;
    const ta = scratchpadSourceArea;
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
      case "h1": {
        const prefix = start === 0 || val[start - 1] === "\n" ? "" : "\n";
        replacement = `${prefix}# ${selected || "Heading"}\n`;
        offset = prefix.length + 2;
        len = (selected || "Heading").length;
        break;
      }
      case "h2": {
        const prefix = start === 0 || val[start - 1] === "\n" ? "" : "\n";
        replacement = `${prefix}## ${selected || "Section"}\n`;
        offset = prefix.length + 3;
        len = (selected || "Section").length;
        break;
      }
      case "task": {
        const prefix = start === 0 || val[start - 1] === "\n" ? "" : "\n";
        replacement = `${prefix}- [ ] ${selected || "Task"}\n`;
        offset = prefix.length + 6;
        len = (selected || "Task").length;
        break;
      }
      case "bullet": {
        const prefix = start === 0 || val[start - 1] === "\n" ? "" : "\n";
        replacement = `${prefix}- ${selected || "Item"}\n`;
        offset = prefix.length + 2;
        len = (selected || "Item").length;
        break;
      }
      case "quote": {
        const prefix = start === 0 || val[start - 1] === "\n" ? "" : "\n";
        replacement = `${prefix}> ${selected || "Quote"}\n`;
        offset = prefix.length + 2;
        len = (selected || "Quote").length;
        break;
      }
      case "code":
        replacement = selected ? "\n```\n" + selected + "\n```\n" : "`code`";
        offset = 1;
        len = selected ? selected.length : 4;
        break;
    }

    if (replacement) {
      ta.focus();
      ta.setRangeText(replacement, start, end, "select");
      ta.setSelectionRange(start + offset, start + offset + len);
      currentNotesMarkdown = ta.value;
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

    if (obsidianMode === "source" && scratchpadSourceArea) {
      const pos = scratchpadSourceArea.selectionStart;
      scratchpadSourceArea.focus();
      scratchpadSourceArea.setRangeText(insertText, pos, scratchpadSourceArea.selectionEnd, "end");
      currentNotesMarkdown = scratchpadSourceArea.value;
      saveCurrentNotes();
      showToast(`Inserted timestamp ${timeStr}`);
      return;
    }

    const prefix = currentNotesMarkdown && !currentNotesMarkdown.endsWith("\n") ? "\n" : "";
    currentNotesMarkdown = (currentNotesMarkdown || "") + prefix + insertText;
    if (scratchpadSourceArea) scratchpadSourceArea.value = currentNotesMarkdown;
    if (scratchpadLiveCanvas) scratchpadLiveCanvas.innerHTML = renderMarkdownToHtml(currentNotesMarkdown);
    saveCurrentNotes();
    showToast(`Inserted timestamp ${timeStr}`);
  }

  function loadScratchpadForVideo(v) {
    playerCurrentSeconds = 0;
    const existing = state.notes && state.notes[v.id];
    currentNotesMarkdown = typeof existing === "string" ? existing : existing?.text || "";

    updateWordCount(currentNotesMarkdown);
    if (scratchpadSaveStatus) {
      scratchpadSaveStatus.textContent = currentNotesMarkdown.trim() ? "Saved" : "";
      scratchpadSaveStatus.classList.remove("saving");
    }
    if (notesIndicator) notesIndicator.hidden = !currentNotesMarkdown.trim();

    const mode = state.obsidianMode || "live";
    setObsidianMode(mode);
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
      if (scratchpadSourceArea) scratchpadSourceArea.value = "";
      if (scratchpadLiveCanvas) scratchpadLiveCanvas.innerHTML = renderMarkdownToHtml("");
      if (scratchpadSaveStatus) scratchpadSaveStatus.textContent = "";
      if (notesIndicator) notesIndicator.hidden = true;
      updateWordCount("");
      showToast("Notes cleared");
      if (window.location.hash.startsWith("#/studied")) {
        renderStudiedFeed();
      }
    }
  }

  function exportNotes() {
    if (!currentWatchVideo) return;
    if (scratchpadSourceArea && scratchpadSourceArea.style.display !== "none") {
      currentNotesMarkdown = scratchpadSourceArea.value;
    }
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

    const isFmhyHost = (window.location.hostname || "").includes("fmhy") || window.location.search.includes("brand=fmhy") || window.location.hash.includes("brand=fmhy");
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

    // Mode Switcher Tabs
    if (spTabLive) {
      spTabLive.addEventListener("click", () => setObsidianMode("live"));
    }
    if (spTabSource) {
      spTabSource.addEventListener("click", () => setObsidianMode("source"));
    }
    if (btnSpToggleMode) {
      btnSpToggleMode.addEventListener("click", () => toggleObsidianMode());
    }

    // Formatting Toolbar
    if (scratchpadToolbar) {
      scratchpadToolbar.addEventListener("click", (e) => {
        const btn = e.target.closest(".tb-btn[data-action]");
        if (btn) {
          const action = btn.getAttribute("data-action");
          if (action) applyObsidianFormatting(action);
        }
      });
    }

    // Live Canvas Interaction (Checkboxes, Timestamps, Double-click to write)
    if (scratchpadLiveCanvas) {
      scratchpadLiveCanvas.addEventListener("click", (e) => {
        // Timestamp badge click -> seek player
        const tsBtn = e.target.closest(".obs-ts-badge");
        if (tsBtn) {
          e.preventDefault();
          e.stopPropagation();
          const sec = Number(tsBtn.getAttribute("data-seek"));
          if (!isNaN(sec)) {
            seekPlayerTo(sec);
          }
          return;
        }

        // Interactive Checklist click -> toggle checkbox directly on markdown lines losslessly
        const checkWidget = e.target.closest(".obs-checkbox-widget");
        if (checkWidget) {
          e.stopPropagation();
          const lineIdx = Number(checkWidget.getAttribute("data-line"));
          if (!isNaN(lineIdx)) {
            const lines = currentNotesMarkdown.split(/\r?\n/);
            if (lineIdx >= 0 && lineIdx < lines.length) {
              if (checkWidget.checked) {
                lines[lineIdx] = lines[lineIdx].replace(/^([-*]\s+\[)\s*\]/, "$1x]");
              } else {
                lines[lineIdx] = lines[lineIdx].replace(/^([-*]\s+\[)[xX]\]/, "$1 ]");
              }
              currentNotesMarkdown = lines.join("\n");
              if (scratchpadSourceArea) scratchpadSourceArea.value = currentNotesMarkdown;
              saveCurrentNotes();
              scratchpadLiveCanvas.innerHTML = renderMarkdownToHtml(currentNotesMarkdown);
            }
          }
          return;
        }

        // Click empty hint to start writing
        if (e.target.closest(".scratchpad-empty-hint")) {
          setObsidianMode("source");
          return;
        }
      });

      // Double-click anywhere in live preview to switch into write mode
      scratchpadLiveCanvas.addEventListener("dblclick", () => {
        setObsidianMode("source");
      });

      // Hotkeys inside Live Canvas
      scratchpadLiveCanvas.addEventListener("keydown", (e) => {
        // Hotkey: Ctrl+E to toggle Live / Source
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
          e.preventDefault();
          toggleObsidianMode();
          return;
        }
      });
    }

    // Source Area Event Listeners
    if (scratchpadSourceArea) {
      scratchpadSourceArea.addEventListener("input", () => {
        if (scratchpadSaveStatus) {
          scratchpadSaveStatus.textContent = "Saving...";
          scratchpadSaveStatus.classList.add("saving");
        }
        currentNotesMarkdown = scratchpadSourceArea.value;
        updateWordCount(currentNotesMarkdown);
        clearTimeout(saveDebounceTimer);
        saveDebounceTimer = setTimeout(() => {
          saveCurrentNotes();
        }, 500);
      });

      scratchpadSourceArea.addEventListener("keydown", (e) => {
        // Hotkey: Ctrl+E to toggle Live Preview
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "e") {
          e.preventDefault();
          toggleObsidianMode();
          return;
        }

        // Hotkey: Ctrl+B Bold
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
          e.preventDefault();
          applyObsidianFormatting("bold");
          return;
        }

        // Hotkey: Ctrl+I Italic
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") {
          e.preventDefault();
          applyObsidianFormatting("italic");
          return;
        }

        // Tab: 2-space indentation
        if (e.key === "Tab") {
          e.preventDefault();
          const start = scratchpadSourceArea.selectionStart;
          const end = scratchpadSourceArea.selectionEnd;
          scratchpadSourceArea.setRangeText("  ", start, end, "end");
          currentNotesMarkdown = scratchpadSourceArea.value;
          saveCurrentNotes();
          return;
        }

        // Enter: continue checklist or list item
        if (e.key === "Enter") {
          const ta = scratchpadSourceArea;
          const pos = ta.selectionStart;
          const val = ta.value;
          const prevLineStart = val.lastIndexOf("\n", pos - 1) + 1;
          const currentLine = val.slice(prevLineStart, pos);

          // Checklist continuation: - [ ]
          if (/^[-*]\s+\[ \]\s*/.test(currentLine)) {
            if (currentLine.trim() === "- [ ]" || currentLine.trim() === "* [ ]") {
              e.preventDefault();
              ta.setRangeText("", prevLineStart, pos, "end");
              currentNotesMarkdown = ta.value;
              saveCurrentNotes();
              return;
            }
            e.preventDefault();
            ta.setRangeText("\n- [ ] ", pos, pos, "end");
            currentNotesMarkdown = ta.value;
            saveCurrentNotes();
            return;
          }

          // Bullet continuation: - or *
          if (/^[-*]\s+/.test(currentLine)) {
            if (currentLine.trim() === "-" || currentLine.trim() === "*") {
              e.preventDefault();
              ta.setRangeText("", prevLineStart, pos, "end");
              currentNotesMarkdown = ta.value;
              saveCurrentNotes();
              return;
            }
            e.preventDefault();
            ta.setRangeText("\n- ", pos, pos, "end");
            currentNotesMarkdown = ta.value;
            saveCurrentNotes();
            return;
          }
        }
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
    const isFmhyHost = (window.location.hostname || "").includes("fmhy") || window.location.search.includes("brand=fmhy") || window.location.hash.includes("brand=fmhy");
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

    // Pre-warm Pusher WebSocket connection in background while user types
    if (typeof Pusher !== "undefined" && !partyState.pusherClient) {
      try {
        partyState.pusherClient = new Pusher("26943621bd43b1a007c2", {
          cluster: "eu",
          forceTLS: true,
        });
      } catch (_) {}
    }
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
          document.body.classList.remove("watching-mode");
          const targetHash = currentCategory
            ? `#/party/${partyState.roomId}?category=${encodeURIComponent(currentCategory)}`
            : `#/party/${partyState.roomId}`;
          if (window.location.hash !== targetHash) {
            window.history.replaceState(null, "", targetHash);
          }
          showToast(`Watch Party room ${partyState.roomId.toUpperCase()} active! Home feed synchronized.`);
          handleRoute();
        }
      } else if (msg.type === "party:feed_filter") {
        if (msg.senderId !== partyState.userId) {
          currentCategory = msg.category || "";
          renderChips();
          const targetHash = currentCategory
            ? `#/party/${partyState.roomId}?category=${encodeURIComponent(currentCategory)}`
            : `#/party/${partyState.roomId}`;
          if (window.location.hash !== targetHash) {
            window.location.hash = targetHash;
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

    // 2. Real-time Pusher WebSockets (instant delivery on production & local)
    let pusherActive = false;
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
    if (window.location.hash.startsWith("#/party")) {
      window.location.hash = "#/";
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
        const url = `${window.location.origin}/#/party/${partyState.roomId}`;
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
          : `${window.location.origin}/#/party/${partyState.roomId}`;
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
              <div class="related-stats">${formatViews(r.views || 0)} • ${formatRelativeTime(r.published)}</div>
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
  async function openWatch(videoId, explicitStartTime = null) {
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

    let v = loadedVideosMap.get(videoId) || engine.byId.get(videoId);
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
            <a href="#/" class="btn-primary" style="display: inline-block; padding: 8px 18px; border-radius: 20px; background: var(--sun); color: #12100e; font-weight: 700; text-decoration: none;">Return to Home</a>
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

    const partyQuery = (partyState && partyState.inParty && partyState.roomId) ? `?party=${partyState.roomId}` : "";
    const cleanUrl = `/v/${v.id}${partyQuery}`;
    if (window.location.pathname + window.location.search !== cleanUrl) {
      window.history.replaceState(null, "", cleanUrl);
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
    if (typeof explicitStartTime === "number" && explicitStartTime > 0) {
      startSec = Math.floor(explicitStartTime);
    } else if (state.progress && state.progress[v.id] && state.progress[v.id].seconds > 10) {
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
      iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(v.id)}?autoplay=1&enablejsapi=1&playsinline=1${originParam}${startSec > 0 ? `&start=${startSec}` : ""}`;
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
    avatarEl.src =
      v.channelAvatar ||
      `https://ui-avatars.com/api/?name=${encodeURIComponent(v.channel)}&background=333&color=fff`;
    avatarEl.style.cursor = "pointer";
    avatarEl.onclick = () => {
      minimizeToMiniplayer();
      window.location.hash = `#/channel/${encodeURIComponent(v.channel)}`;
    };
    channelNameEl.textContent = v.channel;
    channelNameEl.style.cursor = "pointer";
    channelNameEl.onclick = () => {
      minimizeToMiniplayer();
      window.location.hash = `#/channel/${encodeURIComponent(v.channel)}`;
    };
    statsEl.textContent = `${formatViews(v.views || 0)}  •  ${formatRelativeTime(v.published)}`;
    descEl.textContent = cleanMojibake(v.description) || "Loading verified description from archives...";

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
        minimizeToMiniplayer();
        window.location.hash = v.categorySlug ? `#/?category=${encodeURIComponent(v.categorySlug)}` : "#/";
      };
    }
    if (crumbTitle) crumbTitle.textContent = cleanMojibake(v.title);
    if (watchChannelFilterBtn) {
      watchChannelFilterBtn.onclick = () => {
        minimizeToMiniplayer();
        window.location.hash = `#/channel/${encodeURIComponent(v.channel)}`;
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
        if (full.views && full.views !== 250000) {
          statsEl.textContent = `${formatViews(full.views)}  •  ${formatRelativeTime(full.published || v.published)}`;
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
      if (dur > 0 && playerCurrentSeconds / dur >= 0.95) {
        delete state.progress[currentWatchVideo.id];
      } else {
        state.progress[currentWatchVideo.id] = {
          id: currentWatchVideo.id,
          title: currentWatchVideo.title,
          channel: currentWatchVideo.channel,
          thumb: currentWatchVideo.thumb,
          duration: dur,
          seconds: playerCurrentSeconds,
          updatedAt: Date.now(),
        };
      }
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
    document.body.classList.remove("watching-mode");
    document.documentElement.classList.remove("preload-watching");
    if (watchBtnMini) watchBtnMini.classList.remove("active");

    const partyStageOverlay = document.getElementById("party-stage-overlay");
    if (partyStageOverlay) partyStageOverlay.hidden = true;
    currentWatchVideo = null;
    videoPlaybackStartTime = null;
    playerCurrentSeconds = 0;

    if (window.location.pathname.startsWith("/v/") || window.location.hash.startsWith("#/v/")) {
      const fallback = (lastBrowseHash && !lastBrowseHash.startsWith("#/v/"))
        ? lastBrowseHash
        : (currentCategory ? `#/?category=${encodeURIComponent(currentCategory)}` : "/");
      window.history.replaceState(null, "", fallback);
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
      if (window.location.hash.startsWith("#/liked")) {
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
      if (window.location.hash.startsWith("#/later")) {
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

  function dismissVideo(id) {
    if (!id) return;
    state.dismissed = (state.dismissed || []).filter(Boolean);
    if (!state.dismissed.includes(id)) {
      state.dismissed.push(id);
      saveState();
    }
    showToast("Video hidden");
    const safeId = typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(id) : id;
    document.querySelectorAll(`.video-card[data-id="${safeId}"]`).forEach((el) => el.remove());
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

    updateBadges();
  }

  // Global event delegation
  document.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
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
        if (watchView && !watchView.hidden) closeWatch();
        window.location.hash = `#/channel/${encodeURIComponent(ch)}`;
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
      minimizeToMiniplayer();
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
  function openAlgorithmModal(tab = "features") {
    if (window.innerWidth <= 768) {
      document.body.classList.remove("sidebar-open");
    }
    if (!algoModal) return;
    algoModal.hidden = false;
    algoModal.style.display = "flex";
    syncSettingsSwitches();
    showSettingsTab(tab);
    renderAlgorithmModalContent();
  }

  function closeAlgorithmModal() {
    if (!algoModal) return;
    algoModal.hidden = true;
    algoModal.style.display = "none";
    if (window.location.hash === "#/algorithm" || window.location.hash === "#/settings") {
      window.location.hash = "#/";
    }
  }

  function renderAlgorithmModalContent() {
    const algo = state.algorithm || { diversity: 0.35, depth: 0.5, discovery: 0.4, boosts: {}, mutes: {} };

    // Update Summary Stats
    const statsEl = document.getElementById("algo-summary-stats");
    if (statsEl) {
      const likesCount = (state.likes || []).length;
      const historyCount = (state.history || []).length;
      const notesCount = Object.keys(state.notes || {}).length;
      statsEl.innerHTML = `
        <div class="algo-stat-card">
          <div class="algo-stat-num">${likesCount}</div>
          <div class="algo-stat-lbl">Liked Signals</div>
        </div>
        <div class="algo-stat-card">
          <div class="algo-stat-num">${historyCount}</div>
          <div class="algo-stat-lbl">Watched Signals</div>
        </div>
        <div class="algo-stat-card">
          <div class="algo-stat-num">${notesCount}</div>
          <div class="algo-stat-lbl">Notes Studied</div>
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

    const affinityList = document.getElementById("algo-affinity-list");
    if (affinityList) {
      if (totalWeight <= 1 && (state.likes || []).length === 0 && (state.history || []).length === 0) {
        affinityList.innerHTML = `<div style="font-size:12px; color:var(--yt-text-tertiary); padding: 8px 0;">Your taste profile is currently pristine. Watch or like essays to see your topic distribution populate.</div>`;
      } else {
        affinityList.innerHTML = sortedCats
          .filter((c) => c.pct > 0 || c.weight > 0)
          .slice(0, 6)
          .map((c) => `
            <div class="algo-affinity-row">
              <div class="algo-affinity-header">
                <span>${esc(c.label)}</span>
                <span style="font-family:var(--mono-font); font-size:11.5px; color:var(--golden-hour);">${c.pct}%</span>
              </div>
              <div class="algo-affinity-bar-bg">
                <div class="algo-affinity-bar-fill" style="width: ${Math.max(6, c.pct)}%;"></div>
              </div>
            </div>
          `).join("");
      }
    }

    // Top Creators
    const creatorChips = document.getElementById("algo-creator-chips");
    if (creatorChips) {
      const topCreators = Object.entries(creatorTally)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8);
      if (!topCreators.length) {
        creatorChips.innerHTML = `<div style="font-size:12px; color:var(--yt-text-tertiary);">No creator affinities recorded yet.</div>`;
      } else {
        creatorChips.innerHTML = topCreators.map(([name, count]) => `
          <div class="algo-creator-badge">
            <span>${esc(name)}</span>
            <span class="creator-count">${Math.round(count * 10) / 10}</span>
          </div>
        `).join("");
      }
    }

    // Setup Sliders
    const sDiversity = document.getElementById("slider-algo-diversity");
    const sDepth = document.getElementById("slider-algo-depth");
    const sDiscovery = document.getElementById("slider-algo-discovery");
    const vDiversity = document.getElementById("val-algo-diversity");
    const vDepth = document.getElementById("val-algo-depth");
    const vDiscovery = document.getElementById("val-algo-discovery");

    if (sDiversity) sDiversity.value = algo.diversity ?? 0.35;
    if (sDepth) sDepth.value = algo.depth ?? 0.5;
    if (sDiscovery) sDiscovery.value = algo.discovery ?? 0.4;

    const updateSliderLabels = () => {
      if (vDiversity && sDiversity) {
        const d = Number(sDiversity.value);
        let lbl = `${d}`;
        if (d <= 0.2) lbl += " (Laser Focus)";
        else if (d >= 0.5) lbl += " (High Serendipity)";
        vDiversity.textContent = lbl;
      }
      if (vDepth && sDepth) {
        const dp = Number(sDepth.value);
        let lbl = "Balanced";
        if (dp >= 0.7) lbl = "Prefers 40m+ Monographs";
        else if (dp <= 0.3) lbl = "Prefers 15-20m Overviews";
        vDepth.textContent = lbl;
      }
      if (vDiscovery && sDiscovery) {
        const dc = Number(sDiscovery.value);
        let lbl = "Balanced";
        if (dc >= 0.7) lbl = "Prioritize Fresh Curators";
        else if (dc <= 0.3) lbl = "Prioritize Familiar Canon";
        vDiscovery.textContent = lbl;
      }
    };
    updateSliderLabels();

    if (sDiversity) sDiversity.oninput = updateSliderLabels;
    if (sDepth) sDepth.oninput = updateSliderLabels;
    if (sDiscovery) sDiscovery.oninput = updateSliderLabels;

    // Category Grid Boost / Mute
    const catGrid = document.getElementById("algo-category-grid");
    if (catGrid) {
      catGrid.innerHTML = categories.map((cat) => {
        const isBoosted = Boolean(algo.boosts && algo.boosts[cat.id]);
        const isMuted = Boolean(algo.mutes && algo.mutes[cat.id]);
        let cls = "";
        let status = "Normal";
        if (isBoosted) {
          cls = "boosted";
          status = "+30% Boost";
        } else if (isMuted) {
          cls = "muted";
          status = "Muted";
        }
        return `
          <div class="algo-cat-chip ${cls}" data-cat-id="${esc(cat.id)}">
            <span>${esc(cat.label)}</span>
            <span class="algo-cat-state-tag">${status}</span>
          </div>
        `;
      }).join("");

      catGrid.querySelectorAll(".algo-cat-chip").forEach((chip) => {
        chip.onclick = () => {
          const cid = chip.getAttribute("data-cat-id");
          algo.boosts = algo.boosts || {};
          algo.mutes = algo.mutes || {};

          if (algo.boosts[cid]) {
            delete algo.boosts[cid];
            algo.mutes[cid] = true;
          } else if (algo.mutes[cid]) {
            delete algo.mutes[cid];
          } else {
            algo.boosts[cid] = true;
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

      state.algorithm = state.algorithm || {};
      if (sDiversity) state.algorithm.diversity = Number(sDiversity.value);
      if (sDepth) state.algorithm.depth = Number(sDepth.value);
      if (sDiscovery) state.algorithm.discovery = Number(sDiscovery.value);

      saveState();
      closeAlgorithmModal();
      handleRoute();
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
        discovery: 0.4,
        boosts: {},
        mutes: {},
      };
      saveState();
      renderAlgorithmModalContent();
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
      state.seen = {};
      saveState();
      renderAlgorithmModalContent();
      showToast("Taste profile and viewing signals reset");
      handleRoute();
    });
  }

  const btnAlgoExport = document.getElementById("btn-algo-export");
  if (btnAlgoExport) {
    btnAlgoExport.addEventListener("click", () => {
      const profile = engine.buildProfile(state);
      const exportData = {
        settings: state.algorithm,
        interactions: {
          likesCount: (state.likes || []).length,
          historyCount: (state.history || []).length,
          notesCount: Object.keys(state.notes || {}).length,
        },
        topicAffinities: Object.fromEntries(profile.areas || []),
        topKeywords: Array.from(profile.terms ? profile.terms.entries() : []).slice(0, 20),
      };
      const json = JSON.stringify(exportData, null, 2);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(json);
        showToast("Taste vector JSON copied to clipboard!");
      } else {
        window.prompt("Taste Vector JSON:", json);
      }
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
        const knownKeys = ["likes", "later", "history", "notes", "progress", "algorithm", "settings", "dismissed", "theme"];
        if (!rawState || typeof rawState !== "object" || !knownKeys.some((k) => k in rawState)) {
          throw new Error("Invalid backup format");
        }
        Object.assign(state, normalizeState(rawState));
        saveState();
        if (parsed && parsed.dearrowTitles && typeof parsed.dearrowTitles === "object") {
          try {
            localStorage.setItem("dearrow_titles", JSON.stringify(parsed.dearrowTitles));
          } catch {}
        }
        document.documentElement.setAttribute("data-theme", state.theme === "light" ? "light" : "dark");
        syncSettingsSwitches();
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
      const fullWatch = watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode");
      hydrateDeArrowTitles(fullWatch ? document.getElementById("watch-related-list") : appEl);
    } else if (currentWatchVideo && currentWatchVideo.title) {
      const cleanedTitle = cleanMojibake(currentWatchVideo.title);
      const watchTitle = document.getElementById("watch-title");
      const miniTitle = document.getElementById("miniplayer-title");
      if (watchTitle) watchTitle.textContent = cleanedTitle;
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
        if (window.location.hash.includes("q=")) {
          window.location.hash = "#/";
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
      if (window.location.hash.includes("q=")) {
        window.location.hash = "#/";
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
        window.location.hash = `#/?q=${encodeURIComponent(val)}`;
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

  window.addEventListener("keydown", (e) => {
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
      if (algoModal && !algoModal.hidden && algoModal.style.display !== "none") {
        // Settings is open: close only it, not the video behind it.
        closeAlgorithmModal();
        return;
      }
      if (watchView && !watchView.hidden) {
        if (watchView.classList.contains("miniplayer-mode")) {
          closeWatch(true);
        } else {
          minimizeToMiniplayer();
        }
      }
      closeHelp();
      closeAbout();
      closeSuggest();
      closeAlgorithmModal();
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
    if (watchView) watchView.hidden = true;
    if (appEl) appEl.hidden = false;

    const notesObj = state.notes || {};
    const studiedList = Object.keys(notesObj)
      .map((id) => {
        const item = notesObj[id];
        const text = typeof item === "string" ? item : item?.text;
        const updatedAt = typeof item === "object" ? item?.updatedAt : null;
        if (!text || !text.trim()) return null;
        const video = engine.byId.get(id) || loadedVideosMap.get(id) || {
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
          <a href="#/" class="btn-pill active" style="text-decoration:none;">Browse Curated Catalog</a>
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
        const isFmhyHost = (window.location.hostname || "").includes("fmhy") || window.location.search.includes("brand=fmhy") || window.location.hash.includes("brand=fmhy");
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

    const missing = validIds.filter((id) => !loadedVideosMap.get(id) && !engine.byId.get(id));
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
          engine.byId.get(id) ||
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
  async function handleRoute() {
    // Universal Deep Link Parser: supports ?v=ID, /v/ID, /watch?v=ID, and #/v/ID with ?t= timestamp
    const searchParams = new URLSearchParams(window.location.search);
    const qV = searchParams.get("v");
    const path = window.location.pathname;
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
    const hashTimeMatch = window.location.hash.match(/[?&]t=([^&]+)/);
    if (hashTimeMatch) {
      targetTime = parseTimeParam(hashTimeMatch[1]);
    }

    let savedPartyRoom = null;
    try {
      savedPartyRoom = sessionStorage.getItem("party_room_id");
    } catch (_) {}

    const partyParam = searchParams.get("party") || (window.location.hash.match(/[?&]party=([^&]+)/)?.[1]) || (window.location.hash.match(/^#\/party\/([a-zA-Z0-9_-]+)/)?.[1]);
    const isPartyRoute = window.location.hash === "#/party" || window.location.hash.startsWith("#/party/") || window.location.hash.startsWith("#/party?");
    const cleanPartyCode = (partyParam ? partyParam.trim().toLowerCase() : (window.location.hash.match(/^#\/party\/([a-zA-Z0-9_-]+)/)?.[1]?.toLowerCase() || savedPartyRoom || "")).trim().toLowerCase();

    if (cleanPartyCode && (!partyState.inParty || partyState.roomId !== cleanPartyCode)) {
      connectPartySocket(cleanPartyCode, false);
    } else if (isPartyRoute && !partyState.inParty && !targetVid && !cleanPartyCode) {
      openPartyModal();
    }

    if (qV) {
      targetVid = qV.split("&")[0];
    } else if (path.startsWith("/v/")) {
      targetVid = path.replace(/^\/?v\//, "").split("/")[0].split("?")[0].split("&")[0];
    } else if (window.location.hash.startsWith("#/v/")) {
      targetVid = window.location.hash.replace(/^#\/?v\//, "").split("?")[0].split("&")[0];
    }

    if (targetVid) {
      const cleanVid = targetVid.trim();
      if (cleanVid) {
        if (currentWatchVideo && (currentWatchVideo.id === cleanVid || currentWatchVideo.id.endsWith(cleanVid)) && watchView && !watchView.hidden) {
          if (watchView.classList.contains("miniplayer-mode")) {
            expandMiniplayer();
          }
          if (targetTime !== null) seekPlayerTo(targetTime);
          return;
        }
        const cleanUrl = `/v/${cleanVid}${targetTime ? `?t=${targetTime}` : ""}`;
        if (window.location.pathname !== `/v/${cleanVid}` && window.location.hash !== `#/v/${cleanVid}`) {
          window.history.replaceState(null, "", cleanUrl);
        }
        openWatch(cleanVid, targetTime);
        return;
      }
    }

    const hash = window.location.hash || "#/";
    const dismissed = new Set(state.dismissed || []);

    if (hash === "#/algorithm") {
      openAlgorithmModal("visualize");
    } else if (hash === "#/settings") {
      openAlgorithmModal("features");
    }

    // Sync active sidebar links
    document.querySelectorAll(".sidebar-item").forEach((el) => {
      el.classList.toggle("active", el.getAttribute("href") === hash);
    });

    // Sync active mobile bottom nav links
    document.querySelectorAll(".bottom-nav-item").forEach((el) => {
      const nav = el.getAttribute("data-nav");
      if (!nav) return;
      if (nav === "home" && (hash === "" || hash === "#/" || hash.startsWith("#/?") || hash.startsWith("#/party"))) {
        el.classList.add("active");
      } else if (hash.startsWith(`#/${nav}`)) {
        el.classList.add("active");
      } else {
        el.classList.remove("active");
      }
    });

    // When leaving watch page to browse
    lastBrowseHash = hash;
    if (watchView && !watchView.hidden && !watchView.classList.contains("miniplayer-mode")) {
      if (currentWatchVideo) {
        minimizeToMiniplayer();
      } else {
        closeWatch(true);
      }
    }
    if (chipsWrapper) chipsWrapper.style.display = "flex";
    if (appEl) appEl.hidden = false;

    if (hash.startsWith("#/categories")) {
      currentCategory = "";
      renderCategoriesPage();
      return;
    }

    if (hash.startsWith("#/channels")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      renderChannelsPage();
      return;
    }

    if (hash.startsWith("#/channel/")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const channelIdentifier = decodeURIComponent(hash.slice(10));
      renderChannelPage(channelIdentifier);
      return;
    }

    if (hash.startsWith("#/studied")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      renderStudiedFeed();
      return;
    }

    if (hash.startsWith("#/later")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const vids = await resolveVideos(state.later);
      renderFeed(vids, "Watch Later", `${vids.length} videos`);
      return;
    }

    if (hash.startsWith("#/liked")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const vids = await resolveVideos(state.likes);
      renderFeed(vids, "Liked Videos", `${vids.length} videos`);
      return;
    }

    if (hash.startsWith("#/history")) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      const vids = await resolveVideos(state.history);
      renderFeed(vids, "Watch History", `${vids.length} videos`);
      return;
    }

    // Category, Search, or Channel filter from hash params
    const queryIdx = hash.indexOf("?");
    let catParam = "";
    let qParam = "";
    let channelParam = "";
    if (queryIdx >= 0) {
      const params = new URLSearchParams(hash.slice(queryIdx + 1));
      catParam = params.get("category") || "";
      qParam = params.get("q") || "";
      channelParam = params.get("channel") || "";
    }

    if (channelParam) {
      currentCategory = "";
      if (chipsWrapper) chipsWrapper.style.display = "none";
      renderChannelPage(channelParam);
      return;
    }

    currentCategory = catParam;
    renderChips();

    if (qParam && searchInput) {
      searchInput.value = qParam;
    }
    updateSearchClearVisibility();

    // Try SQLite Server API first
    feedPage = 1;
    isFetchingMore = false;

    function applyAlgorithmToVideos(videoList) {
      if (!videoList || !videoList.length) return [];
      const algo = state.algorithm || { diversity: 0.35, depth: 0.5, discovery: 0.4, boosts: {}, mutes: {} };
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
      const recentDismissed = (state.dismissed || []).slice(-30).reverse();
      const allSeen = Object.keys(state.seen || {}).slice(-30).reverse();
      const seenIds = Array.from(new Set([...recentDismissed, ...allSeen])).slice(0, 30).join(",");
      const algo = state.algorithm || {};
      const mutedSlugs = Object.keys(algo.mutes || {}).filter((k) => algo.mutes[k]);
      const taste = computeUserTaste();
      let url = `/api/feed?page=${feedPage}&limit=36`;
      if (!qParam) {
        const feedSeed = Math.floor(Math.random() * 1000);
        url += `&seed=${feedSeed}`;
      }

      // Feature 2: Duration / Runtime Filtering
      if (currentRuntimeFilter === "quick") {
        url += `&max_dur=1200`;
      } else if (currentRuntimeFilter === "medium") {
        url += `&min_dur=1200&max_dur=2700`;
      } else if (currentRuntimeFilter === "long") {
        url += `&min_dur=2700&max_dur=5400`;
      } else if (currentRuntimeFilter === "epic") {
        url += `&min_dur=5400`;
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
        }
        if (seenIds) url += `&seen=${encodeURIComponent(seenIds)}`;
      }

      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error("API not available");
        const data = await res.json();
        if (!data || !Array.isArray(data.items) || data.fallback) throw new Error("API fallback");
        data.items = data.items.filter((v) => v && !currentDismissed.has(v.id));
        if (currentCategory && data.items.length < 12) {
          // If server category query returned fewer than 12 items, fall back to rich client catalog
          throw new Error("Category fallback to local engine");
        }

        if (qParam && data.items.length === 0) {
          // If server returns 0, fallback to client-side engine with concept bridges!
          const localResults = engine.search(qParam).filter((v) => !dismissed.has(v.id));
          if (localResults.length > 0) {
            renderFeed(localResults, `Search results for "${qParam}"`, `${localResults.length} matches`);
            return true;
          }
        }

        if (currentRuntimeFilter === "quick") {
          data.items = data.items.filter((v) => !v.duration || v.duration < 1200);
        } else if (currentRuntimeFilter === "medium") {
          data.items = data.items.filter((v) => v.duration >= 1200 && v.duration < 2700);
        } else if (currentRuntimeFilter === "long") {
          data.items = data.items.filter((v) => v.duration >= 2700 && v.duration < 5400);
        } else if (currentRuntimeFilter === "epic") {
          data.items = data.items.filter((v) => v.duration >= 5400);
        }

        data.items.forEach((v) => loadedVideosMap.set(v.id, v));
        if (!qParam) {
          data.items = applyAlgorithmToVideos(data.items);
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
            grid.insertAdjacentHTML("beforeend", data.items.map(renderVideoCard).join(""));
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
      if (!currentRuntimeFilter) return list;
      if (currentRuntimeFilter === "quick") {
        return list.filter((v) => v.duration && v.duration < 1200);
      }
      if (currentRuntimeFilter === "medium") {
        return list.filter((v) => v.duration && v.duration >= 1200 && v.duration < 2700);
      }
      if (currentRuntimeFilter === "long") {
        return list.filter((v) => v.duration && v.duration >= 2700 && v.duration < 5400);
      }
      if (currentRuntimeFilter === "epic") {
        return list.filter((v) => v.duration && v.duration >= 5400);
      }
      return list;
    }

    // When in a Watch Party, render the synchronized room feed (exact same videos in exact same order for all participants)
    if (partyState && partyState.inParty && partyState.roomId && !qParam) {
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
          grid.insertAdjacentHTML("beforeend", nextSlice.map(renderVideoCard).join(""));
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

    const apiOk = await fetchApiFeed();
    if (apiOk) return;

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
    if (currentRuntimeFilter === "quick") feedSubtitle = `${tuned.length} quick essays (< 20m)`;
    else if (currentRuntimeFilter === "medium") feedSubtitle = `${tuned.length} essays (20–45m)`;
    else if (currentRuntimeFilter === "long") feedSubtitle = `${tuned.length} deep dives (45–90m)`;
    else if (currentRuntimeFilter === "epic") feedSubtitle = `${tuned.length} epic essays (90m+)`;

    renderFeed(tuned, "Curated For You", feedSubtitle);

    state.seen = state.seen || {};
    for (const v of tuned.slice(0, 36)) {
      state.seen[v.id] = (state.seen[v.id] || 0) + 1;
    }
    saveState();
  }

  initMiniplayerDragAndResize();

  // Initial render
  setupStudioScratchpad();
  setupWatchParty();
  updateBadges();
  renderChips();
  handleRoute();
  setupChangelog();
  window.addEventListener("hashchange", handleRoute);
  window.addEventListener("popstate", handleRoute);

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
              ${isUnseen ? `<span class="changelog-unseen-pill">NEW</span>` : ""}
            </div>
            <h3 class="changelog-entry-title">${esc(entry.title)}</h3>
            <ul class="changelog-items-list">${itemsHtml}</ul>
            ${channelsHtml}
          </article>
          ${idx === 0 ? discordBannerHtml : ""}`;
      }).join("");

      entriesEl.querySelectorAll("[data-changelog-channel]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const chName = btn.getAttribute("data-changelog-channel");
          closeChangelogModal();
          if (chName) {
            window.location.hash = `#/channel/${encodeURIComponent(chName)}`;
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
      qs.includes("v=") ||
      qs.includes("party=") ||
      hash.startsWith("#/v/") ||
      hash.startsWith("#/party");

    if (hasMajorUnseen && !isOptedOut && !isDeepLink) {
      setTimeout(openChangelogModal, 400);
    }
  }
})();
