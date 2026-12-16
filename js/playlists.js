/* heaLTUBE / Suntube — Playlists Engine & Editorial UI */
(function () {
  "use strict";

  const PLAYLIST_ICON_SVG =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="17" y2="18"></line><path d="M3 6h.01"></path><path d="M3 12h.01"></path><path d="M3 18h.01"></path></svg>';

  const SAVE_BADGE_SVG =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="14" y2="6"></line><line x1="4" y1="12" x2="14" y2="12"></line><line x1="4" y1="18" x2="10" y2="18"></line><line x1="18" y1="14" x2="18" y2="20"></line><line x1="15" y1="17" x2="21" y2="17"></line></svg>';

  const SAVE_CHECK_SVG =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="6" x2="14" y2="6"></line><line x1="4" y1="12" x2="14" y2="12"></line><line x1="4" y1="18" x2="10" y2="18"></line><polyline points="15 17 17 19 21 15"></polyline></svg>';

  let ctx = null;
  let activeContext = {
    playlistId: null,
    sharedPlaylist: null,
    order: null, // array of video IDs when playing
    isShuffled: false,
  };

  let detailViewState = {
    playlistId: null,
    query: "",
    filter: "all", // all | unwatched | notes
    sort: "custom", // custom | shortest | longest | recent
    density: "comfortable", // comfortable | compact
    editingMeta: false,
  };

  let activePopover = null;
  let activePopoverVideoId = null;
  let activePopoverAnchor = null;
  let popoverCleanup = null;
  let hydratingIds = new Set();
  let failedHydrateIds = new Set();
  let lastRenderedRoute = null; // { container, type: "index"|"detail", target }

  function uid(prefix = "pl") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function normalizePlaylistObject(raw) {
    if (!raw || typeof raw !== "object") return null;
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id.trim() : uid("pl");
    const title = typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "Untitled Playlist";
    const description = typeof raw.description === "string" ? raw.description : "";
    const now = Date.now();
    const items = [];
    const seenVideoIds = new Set();
    if (Array.isArray(raw.items)) {
      for (const it of raw.items) {
        if (!it) continue;
        if (typeof it === "string") {
          if (it.trim() && !seenVideoIds.has(it.trim())) {
            seenVideoIds.add(it.trim());
            items.push({ type: "video", id: it.trim(), addedAt: now });
          }
        } else if (it.type === "section") {
          const secTitle = typeof it.title === "string" ? it.title.trim() : "Section";
          items.push({
            type: "section",
            id: typeof it.id === "string" && it.id ? it.id : uid("sec"),
            title: secTitle || "Section",
          });
        } else if ((it.type === "video" || !it.type) && typeof it.id === "string" && it.id.trim()) {
          const vid = it.id.trim();
          if (!seenVideoIds.has(vid)) {
            seenVideoIds.add(vid);
            items.push({
              type: "video",
              id: vid,
              addedAt: Number.isFinite(it.addedAt) ? it.addedAt : now,
            });
          }
        }
      }
    }
    return {
      id,
      title,
      description,
      items,
      createdAt: Number.isFinite(raw.createdAt) ? raw.createdAt : now,
      updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
    };
  }

  function ensurePlaylistsArray() {
    if (!ctx || !ctx.state) return [];
    if (!Array.isArray(ctx.state.playlists)) {
      ctx.state.playlists = [];
    }
    return ctx.state.playlists;
  }

  function getPlaylistById(id) {
    if (!id) return null;
    if (activeContext.sharedPlaylist && id === "__shared__") {
      return activeContext.sharedPlaylist;
    }
    return ensurePlaylistsArray().find((p) => p && p.id === id) || null;
  }

  function getVideoMeta(videoId) {
    if (!ctx || !videoId) return null;
    return ctx.getVideo(videoId) || null;
  }

  function getVideoDuration(videoId) {
    const v = getVideoMeta(videoId);
    if (v && Number.isFinite(Number(v.duration)) && Number(v.duration) > 0) {
      return Number(v.duration);
    }
    const prog = ctx && ctx.state && ctx.state.progress && ctx.state.progress[videoId];
    if (prog && Number.isFinite(Number(prog.duration)) && Number(prog.duration) > 0) {
      return Number(prog.duration);
    }
    return 0;
  }

  function getVideoNoteText(videoId) {
    if (!ctx || !ctx.state || !ctx.state.notes) return "";
    const n = ctx.state.notes[videoId];
    if (!n) return "";
    if (typeof n === "string") return n.trim();
    if (typeof n.text === "string") return n.text.trim();
    if (typeof n.content === "string") return n.content.trim();
    return "";
  }

  function hasVideoNotes(videoId) {
    return getVideoNoteText(videoId).length > 0;
  }

  function isVideoWatched(videoId, durationOverride) {
    if (!ctx || !ctx.state || !videoId) return false;
    const dur = durationOverride || getVideoDuration(videoId);
    const prog = ctx.state.progress && ctx.state.progress[videoId];
    if (!prog) return false;
    if (prog.completed === true) return true;
    if (dur > 0 && prog.seconds / dur >= 0.85) return true;
    return false;
  }

  function toggleVideoWatched(videoId) {
    if (!ctx || !ctx.state || !videoId) return false;
    if (!ctx.state.progress) ctx.state.progress = {};
    const dur = getVideoDuration(videoId);
    const cur = ctx.state.progress[videoId];
    const v = getVideoMeta(videoId);
    const nowWatched = !isVideoWatched(videoId, dur);
    const prevSec = cur && Number.isFinite(cur.seconds) ? cur.seconds : 0;
    const nextSec = nowWatched
      ? 0
      : (dur > 0 && prevSec / dur >= 0.85) || (!dur && prevSec > 0)
        ? 0
        : prevSec;

    ctx.state.progress[videoId] = {
      ...(cur || {}),
      id: videoId,
      title: (cur && cur.title) || (v && v.title) || "Curated Video",
      channel: (cur && cur.channel) || (v && v.channel) || "Curated Channel",
      thumb: (cur && cur.thumb) || (v && v.thumb) || `https://i.ytimg.com/vi/${encodeURIComponent(videoId)}/hqdefault.jpg`,
      seconds: nextSec,
      duration: (cur && cur.duration) || dur || 0,
      completed: nowWatched,
      updatedAt: Date.now(),
    };
    ctx.saveState();
    renderSidebarPlaylists();
    return nowWatched;
  }

  function getPlaylistVideoItems(pl) {
    if (!pl || !Array.isArray(pl.items)) return [];
    return pl.items.filter((it) => it && it.type === "video" && it.id);
  }

  function getPlaylistStats(pl) {
    const videoItems = getPlaylistVideoItems(pl);
    let watched = 0;
    let remainingSeconds = 0;
    let totalSeconds = 0;
    let notesCount = 0;
    let resumeItem = null;
    let resumeIndex = 0;
    let resumeSeconds = 0;

    videoItems.forEach((it, idx) => {
      const dur = getVideoDuration(it.id);
      totalSeconds += dur;
      const isDone = isVideoWatched(it.id, dur);
      if (isDone) {
        watched += 1;
      } else {
        const prog = ctx && ctx.state && ctx.state.progress && ctx.state.progress[it.id];
        const sec = prog && prog.seconds > 10 ? Math.floor(prog.seconds) : 0;
        if (dur > 0) {
          remainingSeconds += Math.max(0, dur - sec);
        }
        if (!resumeItem) {
          resumeItem = it;
          resumeIndex = idx;
          resumeSeconds = sec;
        }
      }
      if (hasVideoNotes(it.id)) notesCount += 1;
    });

    if (!resumeItem && videoItems.length > 0) {
      resumeItem = videoItems[0];
      resumeIndex = 0;
      const prog = ctx && ctx.state && ctx.state.progress && ctx.state.progress[resumeItem.id];
      resumeSeconds = prog && prog.seconds > 10 ? Math.floor(prog.seconds) : 0;
    }

    return {
      total: videoItems.length,
      watched,
      remainingSeconds,
      totalSeconds,
      notesCount,
      resumeItem,
      resumeIndex,
      resumeSeconds,
    };
  }

  function formatRemainingTime(sec) {
    if (!sec || sec <= 0) return "0m";
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
    return `${Math.max(1, m)}m`;
  }

  function formatMmSs(sec) {
    if (!sec || sec <= 0) return "0:00";
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = Math.floor(sec % 60);
    if (h > 0) {
      return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  // =========================================================================
  // CRUD Operations
  // =========================================================================
  function createPlaylist(title, description = "") {
    const cleanTitle = String(title || "").trim() || "Untitled Playlist";
    const now = Date.now();
    const pl = {
      id: uid("pl"),
      title: cleanTitle,
      description: String(description || "").trim(),
      items: [],
      createdAt: now,
      updatedAt: now,
    };
    const list = ensurePlaylistsArray();
    list.unshift(pl);
    ctx.state.lastPlaylistId = pl.id;
    ctx.saveState();
    renderSidebarPlaylists();
    return pl;
  }

  function updatePlaylistMeta(plId, title, description) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared) return false;
    const cleanTitle = String(title || "").trim();
    if (cleanTitle) pl.title = cleanTitle;
    pl.description = String(description || "").trim();
    pl.updatedAt = Date.now();
    ctx.saveState();
    renderSidebarPlaylists();
    return true;
  }

  function deletePlaylist(plId) {
    const list = ensurePlaylistsArray();
    const idx = list.findIndex((p) => p && p.id === plId);
    if (idx < 0) return false;
    list.splice(idx, 1);
    if (ctx.state.lastPlaylistId === plId) {
      ctx.state.lastPlaylistId = list[0]?.id || "";
    }
    if (activeContext.playlistId === plId) {
      clearContext();
    }
    ctx.saveState();
    ctx.updateUIButtons();
    renderSidebarPlaylists();
    return true;
  }

  function syncActiveContextAfterMutation(pl) {
    if (!pl || activeContext.playlistId !== pl.id) return;
    const ids = getPlaylistVideoItems(pl).map((it) => it.id);
    if (!ids.length) {
      clearContext();
      return;
    }
    if (!activeContext.isShuffled) {
      activeContext.order = ids;
    } else {
      const idSet = new Set(ids);
      const curOrder = Array.isArray(activeContext.order) ? activeContext.order.filter((id) => idSet.has(id)) : [];
      const curSet = new Set(curOrder);
      for (const id of ids) {
        if (!curSet.has(id)) curOrder.push(id);
      }
      activeContext.order = curOrder;
    }
    const cur = ctx.getCurrentWatchVideo && ctx.getCurrentWatchVideo();
    if (cur) syncWatchUI(cur.id);
  }

  function toggleVideoInPlaylist(plId, videoId) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared || !videoId) return { added: false };
    const existingIdx = pl.items.findIndex((it) => it && it.type === "video" && it.id === videoId);
    let added = false;
    if (existingIdx >= 0) {
      pl.items.splice(existingIdx, 1);
    } else {
      pl.items.push({ type: "video", id: videoId, addedAt: Date.now() });
      const v = getVideoMeta(videoId);
      if (v && ctx.cacheVideo) ctx.cacheVideo(v);
      added = true;
    }
    pl.updatedAt = Date.now();
    ctx.state.lastPlaylistId = pl.id;
    ctx.saveState();

    // Keep active playback order in sync if watching this playlist
    syncActiveContextAfterMutation(pl);

    ctx.updateUIButtons();
    renderSidebarPlaylists();
    return { added, playlist: pl };
  }

  function addSection(plId, title) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared) return null;
    const sec = {
      type: "section",
      id: uid("sec"),
      title: String(title || "").trim() || "New Section",
    };
    pl.items.push(sec);
    pl.updatedAt = Date.now();
    ctx.saveState();
    return sec;
  }

  function updateSectionTitle(plId, secId, title) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared) return false;
    const sec = pl.items.find((it) => it && it.type === "section" && it.id === secId);
    if (!sec) return false;
    sec.title = String(title || "").trim() || "Section";
    pl.updatedAt = Date.now();
    ctx.saveState();
    return true;
  }

  function removeItemAt(plId, index) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared) return false;
    if (index < 0 || index >= pl.items.length) return false;
    pl.items.splice(index, 1);
    pl.updatedAt = Date.now();
    ctx.saveState();
    syncActiveContextAfterMutation(pl);
    ctx.updateUIButtons();
    renderSidebarPlaylists();
    return true;
  }

  function moveItem(plId, fromIdx, toIdx) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared) return false;
    if (fromIdx < 0 || fromIdx >= pl.items.length || toIdx < 0 || toIdx >= pl.items.length || fromIdx === toIdx) {
      return false;
    }
    const [moved] = pl.items.splice(fromIdx, 1);
    pl.items.splice(toIdx, 0, moved);
    pl.updatedAt = Date.now();
    ctx.saveState();
    syncActiveContextAfterMutation(pl);
    return true;
  }

  function clearWatched(plId) {
    const pl = getPlaylistById(plId);
    if (!pl || pl.isShared) return 0;
    const before = pl.items.length;
    pl.items = pl.items.filter((it) => {
      if (!it || it.type !== "video") return true;
      return !isVideoWatched(it.id);
    });
    const removed = before - pl.items.length;
    if (removed > 0) {
      pl.updatedAt = Date.now();
      ctx.saveState();
      syncActiveContextAfterMutation(pl);
      ctx.updateUIButtons();
      renderSidebarPlaylists();
    }
    return removed;
  }

  function isVideoInAnyPlaylist(videoId) {
    if (!videoId) return false;
    return ensurePlaylistsArray().some((pl) =>
      pl && Array.isArray(pl.items) && pl.items.some((it) => it && it.type === "video" && it.id === videoId)
    );
  }

  function getPlaylistsForVideo(videoId) {
    if (!videoId) return [];
    return ensurePlaylistsArray().filter((pl) =>
      pl && Array.isArray(pl.items) && pl.items.some((it) => it && it.type === "video" && it.id === videoId)
    );
  }

  // =========================================================================
  // Zero-Backend Share Links & Forking
  // =========================================================================
  function encodeUtf8Base64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function decodeUtf8Base64Url(b64) {
    let norm = String(b64 || "").replace(/-/g, "+").replace(/_/g, "/");
    while (norm.length % 4) norm += "=";
    const bin = atob(norm);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function encodeSharePayload(pl) {
    if (!pl) return "";
    const compact = {
      t: pl.title || "Shared Playlist",
      d: pl.description || "",
      i: (pl.items || []).map((it) => (it.type === "section" ? ["s", it.title] : it.id)),
    };
    const encoded = encodeUtf8Base64Url(JSON.stringify(compact));
    const origin = typeof window !== "undefined" && window.location ? window.location.origin : "";
    return `${origin}/playlist#share=${encoded}`;
  }

  function decodeSharePayload(hashStr) {
    const rawHash = String(hashStr || "");
    const match = rawHash.match(/share=([A-Za-z0-9\-_]+)/);
    if (!match) return null;
    try {
      const json = JSON.parse(decodeUtf8Base64Url(match[1]));
      if (!json || typeof json !== "object") return null;
      const items = [];
      const seen = new Set();
      if (Array.isArray(json.i)) {
        for (const entry of json.i) {
          if (Array.isArray(entry) && entry[0] === "s") {
            items.push({ type: "section", id: uid("sec"), title: String(entry[1] || "Section") });
          } else if (typeof entry === "string" && entry.trim() && !seen.has(entry.trim())) {
            seen.add(entry.trim());
            items.push({ type: "video", id: entry.trim(), addedAt: Date.now() });
          }
        }
      }
      return {
        id: "__shared__",
        isShared: true,
        title: typeof json.t === "string" && json.t.trim() ? json.t.trim() : "Shared Playlist",
        description: typeof json.d === "string" ? json.d : "",
        items,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    } catch {
      return null;
    }
  }

  function forkSharedPlaylist(sharedPl) {
    if (!sharedPl) return null;
    const now = Date.now();
    const copy = {
      id: uid("pl"),
      title: sharedPl.title || "Saved Playlist",
      description: sharedPl.description || "",
      items: (sharedPl.items || []).map((it) =>
        it.type === "section"
          ? { type: "section", id: uid("sec"), title: it.title }
          : { type: "video", id: it.id, addedAt: now }
      ),
      createdAt: now,
      updatedAt: now,
    };
    ensurePlaylistsArray().unshift(copy);
    ctx.state.lastPlaylistId = copy.id;
    ctx.saveState();
    ctx.updateUIButtons();
    renderSidebarPlaylists();
    ctx.showToast(`Saved "${copy.title}" to your library`);
    ctx.navigateToPath(`/playlist/${encodeURIComponent(copy.id)}`);
    return copy;
  }

  // =========================================================================
  // Markdown Note Export
  // =========================================================================
  function exportPlaylistNotes(pl) {
    if (!pl) return;
    const lines = [`# ${pl.title}`];
    if (pl.description) lines.push("", `> ${pl.description}`);
    lines.push("");

    let currentSection = null;
    let exportedCount = 0;

    for (const it of pl.items || []) {
      if (it.type === "section") {
        currentSection = it.title;
        continue;
      }
      if (it.type === "video") {
        const noteText = getVideoNoteText(it.id);
        if (!noteText) continue;
        if (currentSection) {
          lines.push(`## ${currentSection}`, "");
          currentSection = null;
        }
        const v = getVideoMeta(it.id);
        const title = v ? v.title : it.id;
        const channel = v && v.channel ? ` — ${v.channel}` : "";
        const url = `${window.location.origin}/v/${encodeURIComponent(it.id)}`;
        lines.push(`### [${title}](${url})${channel}`, "", noteText, "");
        exportedCount += 1;
      }
    }

    if (exportedCount === 0) {
      ctx.showToast("No study notes found in this playlist yet.");
      return;
    }

    const slug = (pl.title || "playlist").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "playlist";
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}-notes.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    ctx.showToast(`Exported notes from ${exportedCount} ${exportedCount === 1 ? "video" : "videos"}`);
  }

  // =========================================================================
  // Lazy Video Hydration
  // =========================================================================
  async function hydrateMissingVideos(pl) {
    if (!pl || !ctx || !ctx.fetchVideoById) return;
    const missing = getPlaylistVideoItems(pl)
      .map((it) => it.id)
      .filter((id) => !getVideoMeta(id) && !hydratingIds.has(id) && !failedHydrateIds.has(id))
      .slice(0, 12);
    if (!missing.length) return;

    missing.forEach((id) => hydratingIds.add(id));
    try {
      const results = await Promise.all(
        missing.map((id) => ctx.fetchVideoById(id).catch(() => null))
      );
      const loadedIds = new Set();
      results.forEach((v) => {
        if (v && v.id) {
          if (ctx.cacheVideo) ctx.cacheVideo(v);
          loadedIds.add(v.id);
        }
      });
      missing.forEach((id) => {
        if (!loadedIds.has(id)) failedHydrateIds.add(id);
      });
      const anyLoaded = loadedIds.size > 0;
      if (anyLoaded && lastRenderedRoute && lastRenderedRoute.container && lastRenderedRoute.container.isConnected) {
        if (lastRenderedRoute.type === "detail" && lastRenderedRoute.target) {
          const refreshed = lastRenderedRoute.target === "__shared__"
            ? activeContext.sharedPlaylist
            : getPlaylistById(lastRenderedRoute.target);
          if (refreshed) renderPlaylistDetail(lastRenderedRoute.container, refreshed, { skipHydrate: true });
        } else if (lastRenderedRoute.type === "index") {
          renderPlaylistsIndex(lastRenderedRoute.container, { skipHydrate: true });
        }
      }
      const hasMoreRemaining = getPlaylistVideoItems(pl).some(
        (it) => !getVideoMeta(it.id) && !hydratingIds.has(it.id) && !failedHydrateIds.has(it.id)
      );
      if (hasMoreRemaining && lastRenderedRoute && lastRenderedRoute.container && lastRenderedRoute.container.isConnected) {
        setTimeout(() => hydrateMissingVideos(pl), 120);
      }
    } finally {
      missing.forEach((id) => hydratingIds.delete(id));
    }
  }

  // =========================================================================
  // Cover Mosaic Helper
  // =========================================================================
  function renderMosaicHtml(pl, sizeClass = "") {
    const vids = getPlaylistVideoItems(pl).slice(0, 4);
    if (!vids.length) {
      return `<div class="pl-mosaic pl-mosaic--empty ${sizeClass}">${PLAYLIST_ICON_SVG}</div>`;
    }
    const thumbs = vids.map((it) => {
      const v = getVideoMeta(it.id);
      const src = ctx.thumbSrc(it.id, (v && v.thumb) || `https://i.ytimg.com/vi/${encodeURIComponent(it.id)}/hqdefault.jpg`);
      return `<img src="${ctx.esc(src)}" alt="" loading="lazy" decoding="async" />`;
    });
    if (thumbs.length < 4) {
      return `<div class="pl-mosaic pl-mosaic--single ${sizeClass}">${thumbs[0]}</div>`;
    }
    return `<div class="pl-mosaic pl-mosaic--quad ${sizeClass}">${thumbs.join("")}</div>`;
  }

  // =========================================================================
  // Sidebar Playlists List
  // =========================================================================
  function renderSidebarPlaylists() {
    if (!ctx) return;
    const list = ensurePlaylistsArray();
    const badge = document.getElementById("playlists-count");
    if (badge) {
      if (list.length > 0) {
        badge.textContent = list.length;
        badge.hidden = false;
      } else {
        badge.hidden = true;
      }
    }

    const container = document.getElementById("sidebar-playlists-list");
    if (!container) return;

    const sorted = [...list].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 6);
    const currentPath = typeof window !== "undefined" ? window.location.pathname : "";

    if (!sorted.length) {
      container.innerHTML = "";
      return;
    }

    container.innerHTML = sorted
      .map((pl) => {
        const stats = getPlaylistStats(pl);
        const unwatched = Math.max(0, stats.total - stats.watched);
        const href = `/playlist/${encodeURIComponent(pl.id)}`;
        const isActive = currentPath === href;
        return `
          <a href="${href}" class="sidebar-playlist-link ${isActive ? "active" : ""}" title="${ctx.esc(pl.title)}">
            <span class="sidebar-playlist-dot"></span>
            <span class="sidebar-playlist-title">${ctx.esc(pl.title)}</span>
            <span class="sidebar-playlist-count">${unwatched > 0 ? unwatched : stats.total}</span>
          </a>`;
      })
      .join("");
  }

  // =========================================================================
  // Anchored Quick-Save Popover
  // =========================================================================
  function closeSavePopover() {
    if (popoverCleanup) {
      popoverCleanup();
      popoverCleanup = null;
    }
    if (activePopover) {
      activePopover.remove();
      activePopover = null;
    }
    activePopoverVideoId = null;
    activePopoverAnchor = null;
  }

  function isSavePopoverOpen() {
    return Boolean(activePopover && activePopover.isConnected);
  }

  function openSavePopover(videoId, anchorEl) {
    if (!videoId || !ctx) return;
    if (isSavePopoverOpen() && activePopoverVideoId === videoId && activePopoverAnchor === anchorEl) {
      closeSavePopover();
      return;
    }
    closeSavePopover();

    activePopoverVideoId = videoId;
    activePopoverAnchor = anchorEl;

    const pop = document.createElement("div");
    pop.id = "playlist-save-popover";
    pop.className = "pl-save-popover";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-label", "Save to playlist");

    pop.innerHTML = `
      <div class="pl-pop-header">
        <span class="pl-pop-title">Save to playlist</span>
        <button type="button" class="pl-pop-close" aria-label="Close">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
        </button>
      </div>
      <div class="pl-pop-search-wrap">
        <input type="text" class="pl-pop-input" id="pl-pop-input" placeholder="Search or press Enter to create..." autocomplete="off" />
      </div>
      <div class="pl-pop-list" id="pl-pop-list"></div>
      <div class="pl-pop-footer" id="pl-pop-footer" hidden></div>
    `;

    document.body.appendChild(pop);
    activePopover = pop;

    const inputEl = pop.querySelector("#pl-pop-input");
    const listEl = pop.querySelector("#pl-pop-list");
    const footerEl = pop.querySelector("#pl-pop-footer");
    const closeBtn = pop.querySelector(".pl-pop-close");
    if (closeBtn) closeBtn.addEventListener("click", closeSavePopover);

    function positionPopover() {
      if (!anchorEl || window.innerWidth <= 600) {
        pop.style.left = "";
        pop.style.top = "";
        return;
      }
      const rect = anchorEl.getBoundingClientRect();
      const popW = pop.offsetWidth || 288;
      const popH = pop.offsetHeight || 300;
      let left = rect.left;
      if (left + popW > window.innerWidth - 12) {
        left = Math.max(12, rect.right - popW);
      }
      let top = rect.bottom + 8;
      if (top + popH > window.innerHeight - 12) {
        top = Math.max(12, rect.top - popH - 8);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }

    function renderPopoverList() {
      const q = (inputEl ? inputEl.value : "").trim();
      const qLower = q.toLowerCase();
      const all = ensurePlaylistsArray();
      const lastId = ctx.state.lastPlaylistId || "";

      const sorted = [...all].sort((a, b) => {
        if (a.id === lastId && b.id !== lastId) return -1;
        if (b.id === lastId && a.id !== lastId) return 1;
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      });

      const filtered = qLower
        ? sorted.filter((p) => (p.title || "").toLowerCase().includes(qLower))
        : sorted;

      if (!filtered.length && !q) {
        listEl.innerHTML = `<div class="pl-pop-empty">No playlists yet. Type a name above and press Enter.</div>`;
      } else if (!filtered.length) {
        listEl.innerHTML = `<div class="pl-pop-empty">No matching playlists</div>`;
      } else {
        listEl.innerHTML = filtered
          .map((pl) => {
            const hasVideo = pl.items.some((it) => it && it.type === "video" && it.id === videoId);
            const count = getPlaylistVideoItems(pl).length;
            const isRecent = pl.id === lastId;
            return `
              <button type="button" class="pl-pop-row ${hasVideo ? "is-checked" : ""}" data-pl-id="${ctx.esc(pl.id)}">
                <span class="pl-pop-check">
                  ${hasVideo ? '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>' : ""}
                </span>
                <span class="pl-pop-row-title">${ctx.esc(pl.title)}</span>
                ${isRecent ? '<span class="pl-pop-recent">Recent</span>' : ""}
                <span class="pl-pop-row-count">${count}</span>
              </button>`;
          })
          .join("");
      }

      const exactMatch = q && all.some((p) => (p.title || "").trim().toLowerCase() === qLower);
      if (q && !exactMatch) {
        footerEl.hidden = false;
        footerEl.innerHTML = `
          <button type="button" class="pl-pop-create-btn" id="pl-pop-create-btn">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
            <span>Create "<strong>${ctx.esc(q)}</strong>"</span>
          </button>`;
        const createBtn = footerEl.querySelector("#pl-pop-create-btn");
        if (createBtn) {
          createBtn.addEventListener("click", () => createAndToggle(q));
        }
      } else {
        footerEl.hidden = true;
        footerEl.innerHTML = "";
      }

      positionPopover();
    }

    function createAndToggle(title) {
      const pl = createPlaylist(title);
      toggleVideoInPlaylist(pl.id, videoId);
      if (inputEl) inputEl.value = "";
      renderPopoverList();
      ctx.showToast(`Created "${pl.title}" and saved video`);
    }

    listEl.addEventListener("click", (e) => {
      const row = e.target.closest("[data-pl-id]");
      if (!row) return;
      const plId = row.getAttribute("data-pl-id");
      const res = toggleVideoInPlaylist(plId, videoId);
      renderPopoverList();
      if (res.playlist) {
        ctx.showToast(res.added ? `Saved to "${res.playlist.title}"` : `Removed from "${res.playlist.title}"`);
      }
    });

    if (inputEl) {
      inputEl.addEventListener("input", renderPopoverList);
      inputEl.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          const q = inputEl.value.trim();
          if (!q) return;
          const exact = ensurePlaylistsArray().find((p) => (p.title || "").trim().toLowerCase() === q.toLowerCase());
          if (exact) {
            const res = toggleVideoInPlaylist(exact.id, videoId);
            renderPopoverList();
            ctx.showToast(res.added ? `Saved to "${exact.title}"` : `Removed from "${exact.title}"`);
          } else {
            createAndToggle(q);
          }
        } else if (e.key === "Escape") {
          e.preventDefault();
          closeSavePopover();
        }
      });
    }

    renderPopoverList();
    const onViewportChange = () => {
      if (!isSavePopoverOpen()) return;
      if (!anchorEl || !anchorEl.isConnected) {
        closeSavePopover();
        return;
      }
      positionPopover();
    };
    window.addEventListener("scroll", onViewportChange, true);
    window.addEventListener("resize", onViewportChange);
    popoverCleanup = () => {
      window.removeEventListener("scroll", onViewportChange, true);
      window.removeEventListener("resize", onViewportChange);
    };

    setTimeout(() => {
      if (inputEl && window.innerWidth > 600) inputEl.focus();
    }, 20);
  }

  // Global outside-click handler for popover
  document.addEventListener("click", (e) => {
    if (!isSavePopoverOpen()) return;
    if (activePopover.contains(e.target)) return;
    if (activePopoverAnchor && activePopoverAnchor.contains(e.target)) return;
    closeSavePopover();
  });

  // =========================================================================
  // Playlists Index Page (/playlists)
  // =========================================================================
  function renderPlaylistsIndex(container, { skipHydrate = false } = {}) {
    if (!container || !ctx) return;
    lastRenderedRoute = { container, type: "index", target: null };
    const list = ensurePlaylistsArray();
    const sorted = [...list].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));

    if (!skipHydrate) {
      sorted.slice(0, 6).forEach((pl) => hydrateMissingVideos(pl));
    }

    container.innerHTML = `
      <section class="pl-page">
        <header class="pl-index-header">
          <div>
            <h1 class="pl-index-title">Playlists</h1>
            <p class="pl-index-subtitle">${sorted.length} ${sorted.length === 1 ? "playlist" : "playlists"} · local-first &amp; shareable</p>
          </div>
          <div class="pl-index-actions">
            <button type="button" class="pl-btn pl-btn-primary" id="pl-new-btn">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>
              <span>New Playlist</span>
            </button>
          </div>
        </header>

        <form class="pl-inline-create" id="pl-inline-create" hidden>
          <input type="text" id="pl-create-title" class="pl-input" placeholder="Playlist title (e.g., Systems & Compilers)" required />
          <input type="text" id="pl-create-desc" class="pl-input pl-input-desc" placeholder="Optional 1-line description..." />
          <div class="pl-inline-create-btns">
            <button type="submit" class="pl-btn pl-btn-primary">Create</button>
            <button type="button" class="pl-btn pl-btn-ghost" id="pl-create-cancel">Cancel</button>
          </div>
        </form>

        ${
          sorted.length === 0
            ? `<div class="pl-empty-state">
                <div class="pl-empty-icon">${PLAYLIST_ICON_SVG}</div>
                <h2>No playlists yet</h2>
                <p>Create a playlist here or click the playlist icon on any video card to build a study queue.</p>
               </div>`
            : `<div class="pl-index-grid">
                ${sorted
                  .map((pl) => {
                    const stats = getPlaylistStats(pl);
                    const pct = stats.total > 0 ? Math.round((stats.watched / stats.total) * 100) : 0;
                    const remLabel =
                      stats.watched >= stats.total
                        ? "All caught up"
                        : stats.remainingSeconds > 0
                          ? `${formatRemainingTime(stats.remainingSeconds)} left`
                          : `${stats.total - stats.watched} unwatched`;
                    return `
                      <article class="pl-card" data-pl-id="${ctx.esc(pl.id)}">
                        <div class="pl-card-cover-wrap">
                          <a href="/playlist/${encodeURIComponent(pl.id)}" class="pl-card-cover">
                            ${renderMosaicHtml(pl)}
                            <span class="pl-card-count-pill">${stats.total} ${stats.total === 1 ? "video" : "videos"}</span>
                          </a>
                          ${
                            stats.resumeItem
                              ? `<button type="button" class="pl-card-resume-fab" data-pl-resume="${ctx.esc(pl.id)}" title="Resume playlist">
                                  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                                  <span>${stats.watched > 0 && stats.watched < stats.total ? `Resume #${stats.resumeIndex + 1}` : "Play"}</span>
                                </button>`
                              : ""
                          }
                        </div>
                        <div class="pl-card-body">
                          <div class="pl-card-top">
                            <a href="/playlist/${encodeURIComponent(pl.id)}" class="pl-card-title">${ctx.esc(pl.title)}</a>
                            <div class="pl-card-tools">
                              <button type="button" class="pl-icon-btn" data-pl-share="${ctx.esc(pl.id)}" title="Copy share link" aria-label="Copy share link">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                              </button>
                              <button type="button" class="pl-icon-btn pl-icon-btn--danger" data-pl-delete="${ctx.esc(pl.id)}" title="Delete playlist" aria-label="Delete playlist">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
                              </button>
                            </div>
                          </div>
                          ${pl.description ? `<p class="pl-card-desc">${ctx.esc(pl.description)}</p>` : ""}
                          <div class="pl-card-meta">
                            <span>${stats.watched}/${stats.total} watched</span>
                            ${stats.total > 0 ? `<span class="pl-dot">·</span><span>${remLabel}</span>` : ""}
                          </div>
                          <div class="pl-progress-track"><div class="pl-progress-fill" style="width:${pct}%"></div></div>
                        </div>
                      </article>`;
                  })
                  .join("")}
              </div>`
        }
      </section>
    `;

    const newBtn = container.querySelector("#pl-new-btn");
    const createForm = container.querySelector("#pl-inline-create");
    const createTitle = container.querySelector("#pl-create-title");
    const createDesc = container.querySelector("#pl-create-desc");
    const createCancel = container.querySelector("#pl-create-cancel");

    if (newBtn && createForm) {
      newBtn.addEventListener("click", () => {
        createForm.hidden = !createForm.hidden;
        if (!createForm.hidden && createTitle) createTitle.focus();
      });
    }
    if (createCancel && createForm) {
      createCancel.addEventListener("click", () => {
        createForm.hidden = true;
      });
    }
    if (createForm) {
      createForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const t = createTitle ? createTitle.value.trim() : "";
        if (!t) return;
        const d = createDesc ? createDesc.value.trim() : "";
        const pl = createPlaylist(t, d);
        ctx.showToast(`Created "${pl.title}"`);
        ctx.navigateToPath(`/playlist/${encodeURIComponent(pl.id)}`);
      });
    }

    container.querySelectorAll("[data-pl-resume]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pl = getPlaylistById(btn.getAttribute("data-pl-resume"));
        if (pl) startPlaylistPlayback(pl);
      });
    });

    container.querySelectorAll("[data-pl-share]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const pl = getPlaylistById(btn.getAttribute("data-pl-share"));
        if (pl) copyShareLink(pl);
      });
    });

    container.querySelectorAll("[data-pl-delete]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const plId = btn.getAttribute("data-pl-delete");
        const pl = getPlaylistById(plId);
        if (!pl) return;
        if (window.confirm(`Delete "${pl.title}"?`)) {
          deletePlaylist(plId);
          ctx.showToast(`Deleted "${pl.title}"`);
          renderPlaylistsIndex(container, { skipHydrate: true });
        }
      });
    });
  }

  function copyShareLink(pl) {
    const url = encodeSharePayload(pl);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(
        () => ctx.showToast("Shareable playlist link copied"),
        () => window.prompt("Copy shareable playlist link:", url)
      );
    } else {
      window.prompt("Copy shareable playlist link:", url);
    }
  }

  // =========================================================================
  // Single Playlist Detail Page (/playlist/:id or /playlist#share=...)
  // =========================================================================
  function renderDetailItemsList(container, pl) {
    const listEl = container.querySelector("#pl-items-list");
    if (!listEl) return;

    const stats = getPlaylistStats(pl);
    const isCustomOrder = detailViewState.sort === "custom" && !detailViewState.query && detailViewState.filter === "all";
    const canEditOrder = !pl.isShared && isCustomOrder;

    let rows = pl.items.map((it, origIdx) => ({ it, origIdx }));
    if (!isCustomOrder) {
      rows = rows.filter((r) => r.it && r.it.type === "video");
      const q = detailViewState.query.trim().toLowerCase();
      if (q) {
        rows = rows.filter(({ it }) => {
          const v = getVideoMeta(it.id);
          const hay = `${v ? v.title : it.id} ${v ? v.channel : ""}`.toLowerCase();
          return hay.includes(q);
        });
      }
      if (detailViewState.filter === "unwatched") {
        rows = rows.filter(({ it }) => !isVideoWatched(it.id));
      } else if (detailViewState.filter === "notes") {
        rows = rows.filter(({ it }) => hasVideoNotes(it.id));
      }
      if (detailViewState.sort === "shortest") {
        rows.sort((a, b) => (getVideoDuration(a.it.id) || 9e9) - (getVideoDuration(b.it.id) || 9e9));
      } else if (detailViewState.sort === "longest") {
        rows.sort((a, b) => getVideoDuration(b.it.id) - getVideoDuration(a.it.id));
      } else if (detailViewState.sort === "recent") {
        rows.sort((a, b) => (b.it.addedAt || 0) - (a.it.addedAt || 0));
      }
    }

    let videoDisplayNum = 0;
    listEl.classList.toggle("is-compact", detailViewState.density === "compact");
    listEl.innerHTML =
      rows.length === 0
        ? `<div class="pl-empty-state pl-empty-state--inline">
            <p>${stats.total === 0 ? "This playlist is empty. Save videos from any feed or watch page." : "No videos match your current filter."}</p>
          </div>`
        : rows
            .map(({ it, origIdx }) => {
              if (it.type === "section") {
                return `
                  <div class="pl-section-row" data-orig-idx="${origIdx}" ${canEditOrder ? 'draggable="true"' : ""}>
                    ${canEditOrder ? `<span class="pl-drag-handle" title="Drag to reorder">⋮⋮</span>` : ""}
                    <span class="pl-section-label">${ctx.esc(it.title)}</span>
                    <span class="pl-section-line"></span>
                    ${
                      !pl.isShared
                        ? `<button type="button" class="pl-icon-btn" data-sec-rename="${ctx.esc(it.id)}" title="Rename section">
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                          </button>
                          <button type="button" class="pl-icon-btn pl-icon-btn--danger" data-remove-idx="${origIdx}" title="Remove section">
                            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                          </button>`
                        : ""
                    }
                  </div>`;
              }

              videoDisplayNum += 1;
              const v = getVideoMeta(it.id);
              const title = v ? v.title : it.id;
              const channel = v ? v.channel : "Loading channel...";
              const dur = getVideoDuration(it.id);
              const durLabel = dur > 0 ? ctx.formatDuration(dur) : "";
              const watched = isVideoWatched(it.id, dur);
              const prog = ctx.state.progress && ctx.state.progress[it.id];
              const progPct = prog && dur > 0 && prog.seconds > 10 ? Math.min(100, Math.round((prog.seconds / dur) * 100)) : 0;
              const hasNotes = hasVideoNotes(it.id);
              const thumb = ctx.thumbSrc(it.id, (v && v.thumb) || `https://i.ytimg.com/vi/${encodeURIComponent(it.id)}/hqdefault.jpg`);

              return `
                <div class="pl-video-row ${watched ? "is-watched" : ""}" data-orig-idx="${origIdx}" data-video-id="${ctx.esc(it.id)}" ${canEditOrder ? 'draggable="true"' : ""}>
                  ${canEditOrder ? `<span class="pl-drag-handle" title="Drag to reorder">⋮⋮</span>` : ""}
                  <button type="button" class="pl-row-index" data-toggle-watched="${ctx.esc(it.id)}" title="${watched ? "Mark as unwatched" : "Mark as watched"}" aria-label="${watched ? "Mark as unwatched" : "Mark as watched"}">
                    ${
                      watched
                        ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6"><polyline points="20 6 9 17 4 12"></polyline></svg>'
                        : videoDisplayNum
                    }
                  </button>
                  <a href="${ctx.videoHref(it.id)}" class="pl-row-thumb" data-pl-play-id="${ctx.esc(it.id)}">
                    <img src="${ctx.esc(thumb)}" alt="" loading="lazy" decoding="async" />
                    ${durLabel ? `<span class="pl-row-dur">${ctx.esc(durLabel)}</span>` : ""}
                    ${progPct > 0 ? `<div class="pl-row-prog"><div style="width:${progPct}%"></div></div>` : ""}
                  </a>
                  <div class="pl-row-meta">
                    <a href="${ctx.videoHref(it.id)}" class="pl-row-title" data-pl-play-id="${ctx.esc(it.id)}">${ctx.esc(title)}</a>
                    <div class="pl-row-sub">
                      <span>${ctx.esc(channel)}</span>
                      ${hasNotes ? '<span class="pl-notes-pill">Notes</span>' : ""}
                    </div>
                  </div>
                  <div class="pl-row-actions">
                    ${
                      canEditOrder
                        ? `<button type="button" class="pl-icon-btn" data-move-top="${origIdx}" title="Move to top" aria-label="Move to top">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 11 12 6 7 11"></polyline><line x1="12" y1="6" x2="12" y2="18"></line></svg>
                          </button>`
                        : ""
                    }
                    ${
                      !pl.isShared
                        ? `<button type="button" class="pl-icon-btn pl-icon-btn--danger" data-remove-idx="${origIdx}" title="Remove from playlist" aria-label="Remove">
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
                          </button>`
                        : ""
                    }
                  </div>
                </div>`;
            })
            .join("");

    listEl.querySelectorAll("[data-toggle-watched]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const vid = btn.getAttribute("data-toggle-watched");
        if (!vid) return;
        const isNow = toggleVideoWatched(vid);
        ctx.showToast(isNow ? "Marked as watched" : "Marked as unwatched");
        renderPlaylistDetail(container, pl, { skipHydrate: true });
      });
    });

    listEl.querySelectorAll("[data-pl-play-id]").forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        const vid = el.getAttribute("data-pl-play-id");
        startPlaylistPlayback(pl, { videoId: vid });
      });
    });

    listEl.querySelectorAll("[data-sec-rename]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const secId = btn.getAttribute("data-sec-rename");
        const sec = pl.items.find((it) => it.id === secId);
        const next = window.prompt("Rename section:", sec ? sec.title : "");
        if (next && next.trim()) {
          updateSectionTitle(pl.id, secId, next.trim());
          renderPlaylistDetail(container, pl, { skipHydrate: true });
        }
      });
    });

    listEl.querySelectorAll("[data-move-top]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-move-top"));
        if (moveItem(pl.id, idx, 0)) {
          renderPlaylistDetail(container, pl, { skipHydrate: true });
        }
      });
    });

    listEl.querySelectorAll("[data-remove-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.getAttribute("data-remove-idx"));
        if (removeItemAt(pl.id, idx)) {
          renderPlaylistDetail(container, pl, { skipHydrate: true });
        }
      });
    });

    if (canEditOrder) {
      let dragFromIdx = null;
      listEl.querySelectorAll("[draggable='true']").forEach((row) => {
        row.addEventListener("dragstart", (e) => {
          dragFromIdx = Number(row.getAttribute("data-orig-idx"));
          row.classList.add("is-dragging");
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(dragFromIdx));
          }
        });
        row.addEventListener("dragend", () => {
          row.classList.remove("is-dragging");
          listEl.querySelectorAll(".drop-before, .drop-after").forEach((x) => {
            x.classList.remove("drop-before", "drop-after");
          });
          dragFromIdx = null;
        });
        row.addEventListener("dragover", (e) => {
          e.preventDefault();
          if (dragFromIdx === null) return;
          const rect = row.getBoundingClientRect();
          const isTop = e.clientY - rect.top < rect.height / 2;
          listEl.querySelectorAll(".drop-before, .drop-after").forEach((x) => {
            x.classList.remove("drop-before", "drop-after");
          });
          row.classList.add(isTop ? "drop-before" : "drop-after");
        });
        row.addEventListener("drop", (e) => {
          e.preventDefault();
          if (dragFromIdx === null) return;
          const targetIdx = Number(row.getAttribute("data-orig-idx"));
          const rect = row.getBoundingClientRect();
          const isTop = e.clientY - rect.top < rect.height / 2;
          let toIdx = isTop ? targetIdx : targetIdx + 1;
          if (dragFromIdx < toIdx) toIdx -= 1;
          if (moveItem(pl.id, dragFromIdx, Math.max(0, Math.min(pl.items.length - 1, toIdx)))) {
            renderPlaylistDetail(container, pl, { skipHydrate: true });
          }
        });
      });
    }
  }

  function renderPlaylistDetail(container, plOrId, { skipHydrate = false } = {}) {
    if (!container || !ctx) return;
    const pl = typeof plOrId === "string" ? getPlaylistById(plOrId) : plOrId;

    if (!pl) {
      lastRenderedRoute = null;
      container.innerHTML = `
        <div class="pl-empty-state" style="margin-top:48px;">
          <h2>Playlist not found</h2>
          <p>This playlist may have been deleted or the share link is invalid.</p>
          <a href="/playlists" class="pl-btn pl-btn-primary" style="margin-top:12px;">Back to Playlists</a>
        </div>`;
      return;
    }

    if (pl.isShared) {
      activeContext.sharedPlaylist = pl;
    }
    if (detailViewState.playlistId !== pl.id) {
      detailViewState.playlistId = pl.id;
      detailViewState.query = "";
      detailViewState.filter = "all";
      detailViewState.sort = "custom";
      detailViewState.editingMeta = false;
    }

    lastRenderedRoute = { container, type: "detail", target: pl.isShared ? "__shared__" : pl.id };
    if (!skipHydrate) hydrateMissingVideos(pl);

    const stats = getPlaylistStats(pl);
    const pct = stats.total > 0 ? Math.round((stats.watched / stats.total) * 100) : 0;

    const resumeBtnLabel =
      stats.resumeItem && stats.watched > 0 && stats.watched < stats.total
        ? `Resume #${stats.resumeIndex + 1}${stats.resumeSeconds > 10 ? ` (${formatMmSs(stats.resumeSeconds)})` : ""}`
        : "Play All";

    container.innerHTML = `
      <section class="pl-page pl-detail-page">
        <div class="pl-breadcrumb">
          <a href="/playlists" class="pl-crumb-link">Playlists</a>
          <span class="pl-crumb-sep">/</span>
          <span>${ctx.esc(pl.title)}</span>
        </div>

        ${
          pl.isShared
            ? `<div class="pl-shared-banner">
                <span>Viewing a shared playlist (read-only)</span>
                <button type="button" class="pl-btn pl-btn-primary pl-btn-sm" id="pl-fork-btn">Save Copy to My Library</button>
              </div>`
            : ""
        }

        <header class="pl-detail-header">
          <div class="pl-detail-cover">
            ${renderMosaicHtml(pl, "pl-mosaic--lg")}
          </div>

          <div class="pl-detail-info">
            ${
              detailViewState.editingMeta && !pl.isShared
                ? `<form class="pl-meta-edit-form" id="pl-meta-edit-form">
                    <input type="text" id="pl-edit-title" class="pl-input pl-input-title" value="${ctx.esc(pl.title)}" required />
                    <input type="text" id="pl-edit-desc" class="pl-input" value="${ctx.esc(pl.description || "")}" placeholder="Add a short description..." />
                    <div class="pl-meta-edit-btns">
                      <button type="submit" class="pl-btn pl-btn-primary pl-btn-sm">Save</button>
                      <button type="button" class="pl-btn pl-btn-ghost pl-btn-sm" id="pl-edit-cancel">Cancel</button>
                    </div>
                  </form>`
                : `<div class="pl-detail-title-row">
                    <h1 class="pl-detail-title">${ctx.esc(pl.title)}</h1>
                    ${
                      !pl.isShared
                        ? `<button type="button" class="pl-icon-btn" id="pl-edit-meta-btn" title="Edit title &amp; description" aria-label="Edit playlist">
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                          </button>`
                        : ""
                    }
                  </div>
                  ${pl.description ? `<p class="pl-detail-desc">${ctx.esc(pl.description)}</p>` : ""}`
            }

            <div class="pl-telemetry">
              <span><strong>${stats.watched}</strong> / ${stats.total} watched</span>
              ${stats.remainingSeconds > 0 ? `<span class="pl-dot">·</span><span>${formatRemainingTime(stats.remainingSeconds)} remaining</span>` : ""}
              ${stats.notesCount > 0 ? `<span class="pl-dot">·</span><span>${stats.notesCount} with notes</span>` : ""}
            </div>

            <div class="pl-progress-track pl-progress-track--lg"><div class="pl-progress-fill" style="width:${pct}%"></div></div>

            <div class="pl-detail-actions">
              <button type="button" class="pl-btn pl-btn-primary" id="pl-resume-btn" ${stats.total === 0 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                <span>${resumeBtnLabel}</span>
              </button>
              <button type="button" class="pl-btn pl-btn-secondary" id="pl-shuffle-btn" ${stats.total < 2 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>
                <span>Shuffle</span>
              </button>
              <button type="button" class="pl-btn pl-btn-secondary" id="pl-share-btn" ${stats.total === 0 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
                <span>Share</span>
              </button>
              ${
                stats.notesCount > 0
                  ? `<button type="button" class="pl-btn pl-btn-secondary" id="pl-export-notes-btn">Export Notes (.md)</button>`
                  : ""
              }
              ${
                !pl.isShared
                  ? `<button type="button" class="pl-btn pl-btn-ghost" id="pl-add-section-btn">+ Section</button>`
                  : ""
              }
              ${
                !pl.isShared && stats.watched > 0
                  ? `<button type="button" class="pl-btn pl-btn-ghost" id="pl-clear-watched-btn">Clear Watched</button>`
                  : ""
              }
              ${
                !pl.isShared
                  ? `<button type="button" class="pl-btn pl-btn-ghost pl-btn-danger" id="pl-delete-btn">Delete</button>`
                  : ""
              }
            </div>
          </div>
        </header>

        <div class="pl-toolbar">
          <div class="pl-toolbar-search">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            <input type="text" id="pl-filter-query" placeholder="Search inside playlist..." value="${ctx.esc(detailViewState.query)}" />
          </div>

          <div class="pl-toolbar-pills" role="group" aria-label="Filter playlist">
            <button type="button" class="pl-pill ${detailViewState.filter === "all" ? "active" : ""}" data-pl-filter="all">All</button>
            <button type="button" class="pl-pill ${detailViewState.filter === "unwatched" ? "active" : ""}" data-pl-filter="unwatched">Unwatched</button>
            <button type="button" class="pl-pill ${detailViewState.filter === "notes" ? "active" : ""}" data-pl-filter="notes">Has Notes</button>
          </div>

          <div class="pl-toolbar-right">
            <select id="pl-sort-select" class="pl-select" aria-label="Sort playlist">
              <option value="custom" ${detailViewState.sort === "custom" ? "selected" : ""}>Custom Order</option>
              <option value="shortest" ${detailViewState.sort === "shortest" ? "selected" : ""}>Shortest First</option>
              <option value="longest" ${detailViewState.sort === "longest" ? "selected" : ""}>Longest First</option>
              <option value="recent" ${detailViewState.sort === "recent" ? "selected" : ""}>Recently Added</option>
            </select>
            <button type="button" class="pl-btn pl-btn-ghost pl-btn-sm" id="pl-density-btn" title="Toggle row density">
              ${detailViewState.density === "compact" ? "Comfortable" : "Compact"}
            </button>
          </div>
        </div>

        <div class="pl-items-list ${detailViewState.density === "compact" ? "is-compact" : ""}" id="pl-items-list"></div>
      </section>
    `;

    renderDetailItemsList(container, pl);

    // Wire events
    const forkBtn = container.querySelector("#pl-fork-btn");
    if (forkBtn) forkBtn.addEventListener("click", () => forkSharedPlaylist(pl));

    const editMetaBtn = container.querySelector("#pl-edit-meta-btn");
    if (editMetaBtn) {
      editMetaBtn.addEventListener("click", () => {
        detailViewState.editingMeta = true;
        renderPlaylistDetail(container, pl, { skipHydrate: true });
      });
    }
    const metaForm = container.querySelector("#pl-meta-edit-form");
    const editCancel = container.querySelector("#pl-edit-cancel");
    if (editCancel) {
      editCancel.addEventListener("click", () => {
        detailViewState.editingMeta = false;
        renderPlaylistDetail(container, pl, { skipHydrate: true });
      });
    }
    if (metaForm) {
      metaForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const t = container.querySelector("#pl-edit-title")?.value || "";
        const d = container.querySelector("#pl-edit-desc")?.value || "";
        updatePlaylistMeta(pl.id, t, d);
        detailViewState.editingMeta = false;
        renderPlaylistDetail(container, pl, { skipHydrate: true });
        ctx.showToast("Playlist updated");
      });
    }

    const resumeBtn = container.querySelector("#pl-resume-btn");
    if (resumeBtn) resumeBtn.addEventListener("click", () => startPlaylistPlayback(pl));

    const shuffleBtn = container.querySelector("#pl-shuffle-btn");
    if (shuffleBtn) shuffleBtn.addEventListener("click", () => startPlaylistPlayback(pl, { shuffle: true }));

    const shareBtn = container.querySelector("#pl-share-btn");
    if (shareBtn) shareBtn.addEventListener("click", () => copyShareLink(pl));

    const exportNotesBtn = container.querySelector("#pl-export-notes-btn");
    if (exportNotesBtn) exportNotesBtn.addEventListener("click", () => exportPlaylistNotes(pl));

    const addSectionBtn = container.querySelector("#pl-add-section-btn");
    if (addSectionBtn) {
      addSectionBtn.addEventListener("click", () => {
        const title = window.prompt("Section title (e.g., Fundamentals, Deep Dives):");
        if (title && title.trim()) {
          addSection(pl.id, title.trim());
          renderPlaylistDetail(container, pl, { skipHydrate: true });
        }
      });
    }

    const clearWatchedBtn = container.querySelector("#pl-clear-watched-btn");
    if (clearWatchedBtn) {
      clearWatchedBtn.addEventListener("click", () => {
        const n = clearWatched(pl.id);
        ctx.showToast(n > 0 ? `Cleared ${n} watched ${n === 1 ? "video" : "videos"}` : "No watched videos to clear");
        renderPlaylistDetail(container, pl, { skipHydrate: true });
      });
    }

    const deleteBtn = container.querySelector("#pl-delete-btn");
    if (deleteBtn) {
      deleteBtn.addEventListener("click", () => {
        if (window.confirm(`Delete "${pl.title}"?`)) {
          deletePlaylist(pl.id);
          ctx.showToast(`Deleted "${pl.title}"`);
          ctx.navigateToPath("/playlists");
        }
      });
    }

    const queryInput = container.querySelector("#pl-filter-query");
    if (queryInput) {
      queryInput.addEventListener("input", () => {
        detailViewState.query = queryInput.value;
        renderDetailItemsList(container, pl);
      });
    }

    const filterBtns = container.querySelectorAll("[data-pl-filter]");
    filterBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        detailViewState.filter = btn.getAttribute("data-pl-filter") || "all";
        filterBtns.forEach((b) => b.classList.toggle("active", b === btn));
        renderDetailItemsList(container, pl);
      });
    });

    const sortSel = container.querySelector("#pl-sort-select");
    if (sortSel) {
      sortSel.addEventListener("change", () => {
        detailViewState.sort = sortSel.value || "custom";
        renderDetailItemsList(container, pl);
      });
    }

    const densityBtn = container.querySelector("#pl-density-btn");
    if (densityBtn) {
      densityBtn.addEventListener("click", () => {
        detailViewState.density = detailViewState.density === "compact" ? "comfortable" : "compact";
        densityBtn.textContent = detailViewState.density === "compact" ? "Comfortable" : "Compact";
        renderDetailItemsList(container, pl);
      });
    }
  }

  function renderPlaylistRoute(container, path, hash) {
    if (hash && hash.includes("share=")) {
      const shared = decodeSharePayload(hash);
      renderPlaylistDetail(container, shared);
      return;
    }
    const id = decodeURIComponent(path.replace(/^\/playlist\/?/, "").split("/")[0] || "");
    if (!id) {
      renderPlaylistsIndex(container);
      return;
    }
    renderPlaylistDetail(container, id);
  }

  // =========================================================================
  // Watch Page Playlist Context & Pinned Strip
  // =========================================================================
  function buildOrder(pl, shuffle = false) {
    const ids = getPlaylistVideoItems(pl).map((it) => it.id);
    if (!shuffle || ids.length < 2) return ids;
    const arr = [...ids];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function startPlaylistPlayback(pl, { videoId = null, startTime = null, shuffle = false } = {}) {
    if (!pl || !ctx) return;
    const stats = getPlaylistStats(pl);
    if (stats.total === 0) {
      ctx.showToast("Playlist is empty");
      return;
    }

    const order = buildOrder(pl, shuffle);
    let targetId = videoId || (shuffle ? order[0] : stats.resumeItem?.id || order[0]);
    let targetStart = startTime;
    if (targetStart === null && !videoId && !shuffle && stats.resumeSeconds > 10) {
      targetStart = stats.resumeSeconds;
    }

    activeContext.playlistId = pl.id;
    activeContext.sharedPlaylist = pl.isShared ? pl : null;
    activeContext.order = order;
    activeContext.isShuffled = Boolean(shuffle);

    ctx.openWatch(targetId, targetStart, { listId: pl.id });
  }

  function clearContext() {
    activeContext.playlistId = null;
    activeContext.sharedPlaylist = null;
    activeContext.order = null;
    activeContext.isShuffled = false;
    const strip = document.getElementById("watch-playlist-strip");
    const tabBtn = document.getElementById("tab-btn-playlist");
    const tabContent = document.getElementById("tab-content-playlist");
    if (strip) strip.hidden = true;
    if (tabBtn) tabBtn.hidden = true;
    if (tabContent) tabContent.hidden = true;
  }

  function getActiveListId() {
    return activeContext.playlistId || null;
  }

  function getActivePlaylist() {
    if (!activeContext.playlistId) return null;
    return getPlaylistById(activeContext.playlistId);
  }

  function playStepInContext(delta) {
    if (!activeContext.playlistId || !Array.isArray(activeContext.order) || !activeContext.order.length) {
      return false;
    }
    const cur = ctx.getCurrentWatchVideo && ctx.getCurrentWatchVideo();
    const curIdx = cur ? activeContext.order.indexOf(cur.id) : -1;
    const nextIdx = curIdx >= 0 ? curIdx + delta : 0;
    if (nextIdx < 0 || nextIdx >= activeContext.order.length) {
      return false;
    }
    const nextId = activeContext.order[nextIdx];
    ctx.openWatch(nextId, 0, { listId: activeContext.playlistId });
    return true;
  }

  function playNextInContext() {
    return playStepInContext(1);
  }

  function playPrevInContext() {
    return playStepInContext(-1);
  }

  function syncWatchUI(videoId, explicitListId = null) {
    if (!ctx) return;
    if (explicitListId && activeContext.playlistId !== explicitListId) {
      const pl = getPlaylistById(explicitListId);
      if (pl) {
        activeContext.playlistId = pl.id;
        activeContext.sharedPlaylist = pl.isShared ? pl : null;
        activeContext.order = buildOrder(pl, false);
        activeContext.isShuffled = false;
      }
    }

    const pl = getActivePlaylist();
    const strip = document.getElementById("watch-playlist-strip");
    const tabBtn = document.getElementById("tab-btn-playlist");
    const tabContent = document.getElementById("tab-content-playlist");

    if (!pl || !Array.isArray(activeContext.order) || !activeContext.order.includes(videoId)) {
      clearContext();
      if (ctx.state.activeStudioTab === "playlist") {
        ctx.switchStudioTab("related");
      }
      return;
    }

    const idx = activeContext.order.indexOf(videoId);
    const total = activeContext.order.length;
    const hasPrev = idx > 0;
    const hasNext = idx >= 0 && idx < total - 1;
    const plHref = pl.isShared ? encodeSharePayload(pl) : `/playlist/${encodeURIComponent(pl.id)}`;

    if (strip) {
      strip.hidden = false;
      strip.innerHTML = `
        <a href="${plHref}" class="wps-title" title="${ctx.esc(pl.title)}">${PLAYLIST_ICON_SVG}<span>${ctx.esc(pl.title)}</span></a>
        <span class="wps-counter">${idx + 1}/${total}</span>
        <div class="wps-controls">
          <button type="button" class="wps-btn" id="wps-prev" ${hasPrev ? "" : "disabled"} title="Previous in playlist" aria-label="Previous video">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/></svg>
          </button>
          <button type="button" class="wps-btn" id="wps-next" ${hasNext ? "" : "disabled"} title="Next in playlist" aria-label="Next video">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>
          </button>
          <button type="button" class="wps-btn ${activeContext.isShuffled ? "active" : ""}" id="wps-shuffle" title="Shuffle queue" aria-label="Shuffle queue">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"></polyline><line x1="4" y1="20" x2="21" y2="3"></line><polyline points="21 16 21 21 16 21"></polyline><line x1="15" y1="15" x2="21" y2="21"></line><line x1="4" y1="4" x2="9" y2="9"></line></svg>
          </button>
          <button type="button" class="wps-btn" id="wps-close" title="Exit playlist queue" aria-label="Exit playlist queue">
            <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>
          </button>
        </div>
      `;
      strip.querySelector("#wps-prev")?.addEventListener("click", () => playPrevInContext());
      strip.querySelector("#wps-next")?.addEventListener("click", () => playNextInContext());
      strip.querySelector("#wps-shuffle")?.addEventListener("click", () => {
        activeContext.isShuffled = !activeContext.isShuffled;
        const base = buildOrder(pl, activeContext.isShuffled);
        // Keep current video at index 0 when toggling shuffle on
        if (activeContext.isShuffled) {
          const pos = base.indexOf(videoId);
          if (pos > 0) {
            base.splice(pos, 1);
            base.unshift(videoId);
          }
        }
        activeContext.order = base;
        syncWatchUI(videoId);
      });
      strip.querySelector("#wps-close")?.addEventListener("click", () => {
        clearContext();
        if (ctx.state.activeStudioTab === "playlist") ctx.switchStudioTab("related");
      });
    }

    if (tabBtn) tabBtn.hidden = false;
    if (tabContent) {
      tabContent.innerHTML = `
        <div class="pl-watch-queue">
          ${activeContext.order
            .map((id, i) => {
              const v = getVideoMeta(id);
              const isCurrent = id === videoId;
              const dur = getVideoDuration(id);
              const thumb = ctx.thumbSrc(id, (v && v.thumb) || `https://i.ytimg.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`);
              return `
                <button type="button" class="pl-queue-item ${isCurrent ? "is-active" : ""}" data-queue-id="${ctx.esc(id)}">
                  <span class="pl-queue-idx">${isCurrent ? "▶" : i + 1}</span>
                  <img class="pl-queue-thumb" src="${ctx.esc(thumb)}" alt="" loading="lazy" />
                  <span class="pl-queue-meta">
                    <span class="pl-queue-title">${ctx.esc(v ? v.title : id)}</span>
                    <span class="pl-queue-sub">${ctx.esc(v ? v.channel : "")}${dur > 0 ? ` · ${ctx.formatDuration(dur)}` : ""}</span>
                  </span>
                </button>`;
            })
            .join("")}
        </div>
      `;
      tabContent.querySelectorAll("[data-queue-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetId = btn.getAttribute("data-queue-id");
          if (targetId) ctx.openWatch(targetId, null, { listId: pl.id });
        });
      });
      const activeRow = tabContent.querySelector(".pl-queue-item.is-active");
      if (activeRow) {
        activeRow.scrollIntoView({ block: "nearest" });
      }
    }
  }

  window.SuntubePlaylists = {
    init(context) {
      ctx = context;
      renderSidebarPlaylists();
    },
    normalizePlaylistObject,
    getPlaylistStats,
    moveItem,
    encodeSharePayload,
    decodeSharePayload,
    isVideoInAnyPlaylist,
    getPlaylistsForVideo,
    openSavePopover,
    closeSavePopover,
    isSavePopoverOpen,
    renderSidebarPlaylists,
    renderPlaylistsIndex,
    renderPlaylistDetail,
    renderPlaylistRoute,
    syncWatchUI,
    playNextInContext,
    playPrevInContext,
    clearContext,
    getActiveListId,
    isVideoInActiveContext(videoId) {
      return Boolean(videoId && Array.isArray(activeContext.order) && activeContext.order.includes(videoId));
    },
    SAVE_BADGE_SVG,
    SAVE_CHECK_SVG,
  };
})();
