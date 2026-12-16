/** suntube — Curated Video Directory. node serve.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { getFeed, getCategories, getStats, getVideo, updateVideoMetadata, getRecommendationsForVideo, getDb } from "./server/db.mjs";
import { computeQuality } from "./pipeline/rescore_quality.mjs";
import { attachPartyServer, PartyManager, getPusherConfig, processPartyJoin, processPartyEvent } from "./server/party.mjs";

const execFileAsync = promisify(execFile);
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 4173;
const HOST = "127.0.0.1";
const TRANSCRIPTS_DIR = path.join(ROOT, "data", "transcripts");

if (!fs.existsSync(TRANSCRIPTS_DIR)) {
  fs.mkdirSync(TRANSCRIPTS_DIR, { recursive: true });
}

const partyManager = new PartyManager(
  async (id) => Boolean(getVideo(id)),
  async (videoId, historyIds) => getRecommendationsForVideo({ videoId, limit: 24, excludeIds: historyIds })
);

const localDb = getDb();
partyManager.loadRoomFromDb = async (roomId) => {
  try {
    const row = localDb.prepare("SELECT * FROM party_rooms WHERE room_id = ?").get(roomId.toLowerCase().trim());
    if (!row) return null;
    const extra = JSON.parse(row.state_json || "{}");
    const participants = new Map();
    (extra.participants || []).forEach((p) => participants.set(p.userId, p));
    return {
      roomId: row.room_id,
      hostUserId: row.host_user_id,
      hostSocket: null,
      currentVideoId: row.current_video_id || null,
      isPlaying: Boolean(row.is_playing),
      lastKnownTime: row.last_known_time || 0,
      lastUpdatedAt: row.last_updated_at || Date.now(),
      participants,
      queue: extra.queue || [],
      history: extra.history || (row.current_video_id ? [row.current_video_id] : []),
      recommendations: extra.recommendations || [],
      votes: extra.votes || {},
      createdAt: row.updated_at || Date.now(),
    };
  } catch {
    return null;
  }
};

partyManager.saveRoomToDb = async (room) => {
  if (!room || !room.roomId) return;
  try {
    const extra = JSON.stringify({
      participants: Array.from(room.participants.values()),
      queue: room.queue || [],
      history: room.history || [],
      votes: room.votes || {},
      recommendations: room.recommendations || [],
    });
    localDb.prepare(`
      INSERT INTO party_rooms (room_id, host_user_id, current_video_id, is_playing, last_known_time, last_updated_at, state_json, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(room_id) DO UPDATE SET
        host_user_id = excluded.host_user_id,
        current_video_id = excluded.current_video_id,
        is_playing = excluded.is_playing,
        last_known_time = excluded.last_known_time,
        last_updated_at = excluded.last_updated_at,
        state_json = excluded.state_json,
        updated_at = excluded.updated_at
    `).run(
      room.roomId,
      room.hostUserId,
      room.currentVideoId || null,
      room.isPlaying ? 1 : 0,
      room.lastKnownTime || 0,
      room.lastUpdatedAt || Date.now(),
      extra,
      Date.now()
    );
  } catch {}
};

partyManager.deleteRoomFromDb = async (roomId) => {
  try {
    localDb.prepare("DELETE FROM party_rooms WHERE room_id = ?").run(roomId.toLowerCase().trim());
  } catch {}
};

async function getOrFetchTranscript(videoId) {
  if (!videoId || typeof videoId !== "string" || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return null;
  }
  const cacheFile = path.join(TRANSCRIPTS_DIR, `${videoId}.json`);
  if (fs.existsSync(cacheFile)) {
    try {
      return JSON.parse(fs.readFileSync(cacheFile, "utf8"));
    } catch {
      // Corrupt cache file, re-fetch
    }
  }

  const outPattern = path.join(TRANSCRIPTS_DIR, `${videoId}.temp.%(ext)s`);
  try {
    await execFileAsync("yt-dlp", [
      "--skip-download",
      "--write-auto-subs",
      "--sub-langs", "en.*",
      "--sub-format", "json3",
      "--no-warnings",
      "-o", outPattern,
      `https://www.youtube.com/watch?v=${videoId}`,
    ], { timeout: 22000 });

    const files = fs.readdirSync(TRANSCRIPTS_DIR);
    const subFile = files.find((f) => f.startsWith(`${videoId}.temp.`) && f.endsWith(".json3"));
    if (subFile) {
      const fullPath = path.join(TRANSCRIPTS_DIR, subFile);
      const raw = JSON.parse(fs.readFileSync(fullPath, "utf8"));
      try { fs.unlinkSync(fullPath); } catch {}

      const events = (raw.events || [])
        .filter((e) => e.segs && e.segs.length > 0)
        .map((e) => ({
          start: Math.round((e.tStartMs || 0) / 1000),
          duration: Math.round((e.dDurationMs || 0) / 1000),
          text: e.segs.map((s) => s.utf8 || "").join(" ").replace(/\s+/g, " ").trim(),
        }))
        .filter((e) => e.text.length > 0);

      const parsed = {
        id: videoId,
        events,
        fullText: events.map((e) => e.text).join(" "),
      };

      fs.writeFileSync(cacheFile, JSON.stringify(parsed), "utf8");
      return parsed;
    }
  } catch (err) {
    console.error("Transcript fetch failed for", videoId, err.message);
  }

  const empty = { id: videoId, events: [], fullText: "", unavailable: true };
  try {
    fs.writeFileSync(cacheFile, JSON.stringify(empty), "utf8");
  } catch {}
  return empty;
}

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host || HOST}`);
    const pathname = urlObj.pathname;

    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, POST, OPTIONS",
        "access-control-allow-headers": "Content-Type, Authorization",
      });
      res.end();
      return;
    }

    // API Routes
    if (pathname === "/api/video") {
      try {
        const id = urlObj.searchParams.get("id");
        if (!id) {
          res.writeHead(400, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "Missing video id" }));
          return;
        }

        let video = getVideo(id);
        if (!video) {
          res.writeHead(404, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: "Video not found" }));
          return;
        }

        // Live JIT fetch if description or real publish date is missing
        const needsDate = !video.published || String(video.published).startsWith("2026-11-02");
        if (!video.description || video.description.length < 15 || needsDate) {
          try {
            const ytRes = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(id)}`, {
              headers: {
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
                "Accept-Language": "en-US,en;q=0.9",
              },
            });
            const html = await ytRes.text();
            const idx = html.indexOf("var ytInitialPlayerResponse =");
            if (idx !== -1) {
              const endIdx = html.indexOf("};", idx);
              const jsonStr = html.slice(idx + "var ytInitialPlayerResponse =".length, endIdx + 1);
              const data = JSON.parse(jsonStr);
              const desc = data.videoDetails?.shortDescription || "";
              const realViews = Number(data.videoDetails?.viewCount) || video.views;
              const realPublished =
                data.microformat?.playerMicroformatRenderer?.publishDate ||
                data.microformat?.playerMicroformatRenderer?.uploadDate ||
                null;

              if (desc || realPublished || (realViews && realViews !== video.views)) {
                const finalDesc = desc || video.description;
                const newQ = computeQuality({ ...video, description: finalDesc });
                video = updateVideoMetadata(id, {
                  description: finalDesc,
                  views: realViews,
                  published: realPublished || video.published,
                  quality: newQ,
                });
              }
            }
          } catch (fetchErr) {
            console.error("Live metadata fetch failed for", id, fetchErr.message);
          }
        }

        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify(video));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (pathname === "/api/party/validate") {
      try {
        const id = urlObj.searchParams.get("id");
        const video = id ? getVideo(id) : null;
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify({ valid: Boolean(video), id }));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ valid: false, error: err.message }));
      }
      return;
    }

    if (pathname === "/api/party/config") {
      const pusher = getPusherConfig();
      res.writeHead(200, {
        "content-type": "application/json; charset=utf-8",
        "access-control-allow-origin": "*",
      });
      res.end(JSON.stringify({
        key: pusher.key,
        cluster: pusher.cluster,
      }));
      return;
    }

    if (pathname === "/api/party/join" && req.method === "POST") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const payload = JSON.parse(body || "{}");
          const syncState = await processPartyJoin(partyManager, payload);
          res.writeHead(syncState.error ? 400 : 200, {
            "content-type": "application/json; charset=utf-8",
            "access-control-allow-origin": "*",
          });
          res.end(JSON.stringify(syncState));
        } catch (err) {
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    if (pathname === "/api/party/event") {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "POST, OPTIONS",
          "access-control-allow-headers": "content-type",
        }).end();
        return;
      }
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const payload = JSON.parse(body || "{}");
          const result = await processPartyEvent(partyManager, payload);
          res.writeHead(result.error ? 400 : 200, {
            "content-type": "application/json; charset=utf-8",
            "access-control-allow-origin": "*",
          });
          res.end(JSON.stringify(result));
        } catch (err) {
          res.writeHead(500, { "content-type": "application/json" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    // API Routes
    if (pathname === "/api/feed") {
      try {
        const area = urlObj.searchParams.get("area") || "";
        const q = urlObj.searchParams.get("q") || "";
        const channel = urlObj.searchParams.get("channel") || "";
        const page = parseInt(urlObj.searchParams.get("page") || "1", 10);
        const limit = parseInt(urlObj.searchParams.get("limit") || "36", 10);
        const seenParam = urlObj.searchParams.get("seen") || "";
        const seen = seenParam ? seenParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
        const mutesParam = urlObj.searchParams.get("mutes") || "";
        const mutes = mutesParam ? mutesParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
        const boostsParam = urlObj.searchParams.get("boosts") || "";
        const boosts = boostsParam ? boostsParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
        const rawDiversity = parseFloat(urlObj.searchParams.get("diversity"));
        const diversity = Number.isFinite(rawDiversity) ? rawDiversity : 0.35;
        const rawDiscovery = parseFloat(urlObj.searchParams.get("discovery"));
        const discovery = Number.isFinite(rawDiscovery) ? rawDiscovery : 0.5;
        const creatorsParam = urlObj.searchParams.get("creators") || "";
        const creators = creatorsParam ? creatorsParam.split("|").map((s) => s.trim()).filter(Boolean).slice(0, 10) : [];
        const rawDepth = parseFloat(urlObj.searchParams.get("depth"));
        const depth = Number.isFinite(rawDepth) ? rawDepth : 0.5;
        const minDur = parseInt(urlObj.searchParams.get("min_dur"), 10);
        const maxDur = parseInt(urlObj.searchParams.get("max_dur"), 10);
        const durParam = urlObj.searchParams.get("dur") || "";
        const durBuckets = durParam ? durParam.split(",").map((s) => s.trim()).filter(Boolean) : [];

        const result = getFeed({ area, q, channel, page, limit, seen, mutes, boosts, diversity, discovery, creators, depth, minDur, maxDur, durBuckets });
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (pathname === "/api/channels") {
      try {
        const channelsData = JSON.parse(fs.readFileSync(path.join(ROOT, "data", "channels.json"), "utf-8"));
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify({ channels: channelsData, total: channelsData.length }));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (pathname === "/api/categories") {
      try {
        const categories = getCategories();
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify({ categories }));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    if (pathname === "/api/stats") {
      try {
        const stats = getStats();
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify(stats));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    // Channel Suggestion -> Discord Webhook
    if (pathname === "/api/suggest-channel" && req.method === "POST") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const payload = JSON.parse(body || "{}");
          const channel = (payload.channel || "").trim();
          const category = (payload.category || "").trim();
          const reason = (payload.reason || "").trim();
          const submitter = (payload.submitter || "").trim();

          if (!channel) {
            res.writeHead(400, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: "Please enter a channel link or @handle." }));
            return;
          }

const FORUM_TAG_MAP = {
  "coding-software-ai": "1571850760902287391",
  "tech-news-hardware": "1571850760902287391",
  "maths-engineering": "1571850811468943400",
  "physics-chemistry-space": "1571850811468943400",
  "biology-medicine": "1571850811468943400",
  "video-essays": "1571850906474123385",
  "history-mythology": "1571850977655660605",
  "world-news-geopolitics": "1571850977655660605",
  "business-law": "1571850977655660605",
  "travel-socioculture": "1571850977655660605",
  "art-music-design": "1571851026296872970",
  "anime-movies-books": "1571851026296872970",
  "craft-restore": "1571851208321138739",
  "automobiles-aviation": "1571851208321138739",
  "food-and-drink": "1571851208321138739",
  "philosophy-psychology": "1571851277254664314",
  "game-design-essays": "1571851336302202971",
  "edutainment": "1571851397278732318",
  "creepy-horror-weird": "1571851397278732318",
  "comedy": "1571851397278732318",
  "stand-up-performance": "1571851397278732318",
  "misc": "1571851397278732318",
};

function resolveForumTagId(rawCategory) {
  if (!rawCategory) return null;
  const normalized = rawCategory.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-");
  for (const [key, tagId] of Object.entries(FORUM_TAG_MAP)) {
    if (normalized.includes(key) || key.includes(normalized)) return tagId;
  }
  if (/code|coding|software|dev|tech|hardware/i.test(rawCategory)) return "1571850760902287391";
  if (/math|science|physics|chem|space|bio|med/i.test(rawCategory)) return "1571850811468943400";
  if (/essay|story/i.test(rawCategory)) return "1571850906474123385";
  if (/history|myth|news|law|crime|travel|culture/i.test(rawCategory)) return "1571850977655660605";
  if (/art|music|design|movie|book|anime/i.test(rawCategory)) return "1571851026296872970";
  if (/craft|restore|car|auto|food|drink|cook/i.test(rawCategory)) return "1571851208321138739";
  if (/phil|psych/i.test(rawCategory)) return "1571851277254664314";
  if (/game/i.test(rawCategory)) return "1571851336302202971";
  if (/edu|comedy|stand-up/i.test(rawCategory)) return "1571851397278732318";
  return null;
}

          const threadTitle = `[${(category || "General").slice(0, 20)}] ${channel}`.slice(0, 95);
          const forumTagId = resolveForumTagId(category);
          const discordPayload = {
            thread_name: threadTitle,
            applied_tags: forumTagId ? [forumTagId] : [],
            username: "fmhytube Curator",
            embeds: [
              {
                title: "Channel Suggestion",
                color: 0xf06d3f,
                fields: [
                  {
                    name: "Channel",
                    value: channel,
                    inline: false,
                  },
                  {
                    name: "Category",
                    value: category || "General / Unspecified",
                    inline: true,
                  },
                  {
                    name: "Submitted By",
                    value: submitter || "Anonymous Learner",
                    inline: true,
                  },
                  {
                    name: "Notes / Best Video",
                    value: reason ? (reason.length > 1000 ? reason.slice(0, 1000) + "..." : reason) : "*No notes provided*",
                    inline: false,
                  },
                ],
                footer: {
                  text: "fmhytube",
                },
                timestamp: new Date().toISOString(),
              },
            ],
          };

          const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
          if (!webhookUrl) {
            res.writeHead(503, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: "Channel suggestions are not configured." }));
            return;
          }
          const discordRes = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(discordPayload),
          });

          if (!discordRes.ok) {
            const errText = await discordRes.text();
            res.writeHead(502, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: "Discord webhook failed", details: errText }));
            return;
          }

          res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
          res.end(JSON.stringify({ success: true, message: "Channel suggestion submitted successfully! Thank you for helping curate suntube." }));
        } catch (err) {
          res.writeHead(500, { "content-type": "application/json", "access-control-allow-origin": "*" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    // Report Video or Channel Endpoint
    if (pathname === "/api/report" && req.method === "POST") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const payload = JSON.parse(body || "{}");
          if (payload.hp || payload.website_verification_code || payload.website || payload.email_confirm) {
            res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ success: true, message: "Report submitted. Thank you for helping keep the directory clean." }));
            return;
          }

          const type = payload.type === "channel" ? "channel" : "video";
          const targetTitle = String(payload.targetTitle || "").trim().slice(0, 200);
          const targetId = String(payload.targetId || "").trim().slice(0, 120);
          const targetUrl = String(payload.targetUrl || "").trim().slice(0, 300);
          const channel = String(payload.channel || "").trim().slice(0, 120);
          const reason = String(payload.reason || "").trim().slice(0, 120);
          const details = String(payload.details || "").trim().slice(0, 1000);
          const submitter = String(payload.submitter || "").trim().slice(0, 100);

          if (!targetTitle || !reason) {
            res.writeHead(400, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: "Please select a reason for this report." }));
            return;
          }

          const fields = [
            {
              name: type === "channel" ? "Channel" : "Video",
              value: targetUrl ? `[${targetTitle}](${targetUrl})` : targetTitle,
              inline: false,
            },
            { name: "Reason", value: reason, inline: true },
            { name: "Reported By", value: submitter || "Anonymous", inline: true },
          ];
          if (type === "video" && channel) fields.push({ name: "Channel", value: channel, inline: true });
          if (targetId) fields.push({ name: "ID / Handle", value: `\`${targetId}\``, inline: true });
          if (details) fields.push({ name: "Details", value: details, inline: false });

          const discordPayload = {
            username: "fmhytube Moderation",
            embeds: [
              {
                title: type === "channel" ? "Channel Report" : "Video Report",
                color: 0xe53935,
                fields,
                footer: { text: "fmhytube" },
                timestamp: new Date().toISOString(),
              },
            ],
          };

          const webhookUrl = process.env.DISCORD_REPORT_WEBHOOK_URL;
          if (!webhookUrl) {
            res.writeHead(503, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: "Moderation reports are not configured." }));
            return;
          }
          const discordRes = await fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(discordPayload),
          });

          if (!discordRes.ok) {
            const errText = await discordRes.text();
            res.writeHead(502, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: "Discord webhook failed", details: errText }));
            return;
          }

          res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
          res.end(JSON.stringify({ success: true, message: "Report submitted. Thank you for helping keep the directory clean." }));
        } catch (err) {
          res.writeHead(500, { "content-type": "application/json", "access-control-allow-origin": "*" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    // Transcript Endpoint
    if (pathname === "/api/transcript") {
      try {
        const id = urlObj.searchParams.get("id");
        if (!id) {
          res.writeHead(400, { "content-type": "application/json", "access-control-allow-origin": "*" });
          res.end(JSON.stringify({ error: "Missing video id" }));
          return;
        }
        const transcript = await getOrFetchTranscript(id);
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "access-control-allow-origin": "*",
        });
        res.end(JSON.stringify(transcript || { error: "Unavailable" }));
      } catch (err) {
        res.writeHead(500, { "content-type": "application/json", "access-control-allow-origin": "*" });
        res.end(JSON.stringify({ error: err.message }));
      }
      return;
    }

    // AI Study Assistant Proxy (Groq & OpenRouter)
    if (pathname === "/api/ai" && req.method === "POST") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", async () => {
        try {
          const payload = JSON.parse(body || "{}");
          const provider = payload.provider || "groq";
          const query = (payload.query || "").trim();
          const video = payload.video || {};
          const model = payload.model || (provider === "groq" ? "llama-3.3-70b-versatile" : "meta-llama/llama-3.3-70b-instruct");
          
          const groqKey = payload.apiKey || process.env.GROQ_API_KEY || "";
          const openrouterKey = payload.apiKey || process.env.OPENROUTER_API_KEY || "";
          const activeKey = provider === "groq" ? groqKey : openrouterKey;

          if (!activeKey) {
            res.writeHead(400, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: `Missing ${provider === "groq" ? "Groq" : "OpenRouter"} API Key. Configure it in AI Keys or environment variable.` }));
            return;
          }

          // Fetch Transcript Context
          let transcriptContext = "";
          try {
            const transcriptData = await getOrFetchTranscript(video.id);
            if (transcriptData && transcriptData.fullText) {
              if (provider === "groq") {
                // Partial Context for Groq to stay safely below 6k TPM limit
                const targetTime = Number(video.currentTime) || 0;
                let sliceText = "";
                if (transcriptData.events && transcriptData.events.length > 0 && targetTime > 0) {
                  const windowEvents = transcriptData.events.filter(
                    (e) => e.start >= Math.max(0, targetTime - 180) && e.start <= targetTime + 180
                  );
                  sliceText = windowEvents.map((e) => e.text).join(" ");
                }
                if (!sliceText || sliceText.length < 150) {
                  sliceText = transcriptData.fullText.slice(0, 3200);
                } else {
                  sliceText = sliceText.slice(0, 3500);
                }
                transcriptContext = `\nSpoken Transcript Segment (Around Current Playback):\n"${sliceText}"\n`;
              } else {
                // Full Context for OpenRouter (Gemini, Llama 3.3, etc.)
                const fullText = transcriptData.fullText.slice(0, 80000);
                transcriptContext = `\nFull Spoken Transcript of Video:\n"${fullText}"\n`;
              }
            }
          } catch (tErr) {
            console.error("Transcript context error:", tErr.message);
          }

          const systemPrompt = `You are a study assistant for heaLTUBE.
Output pure plain text ONLY. Absolutely DO NOT use markdown formatting (no asterisks, no hashes, no bullet points, no bold/italic markers, no backticks). Keep responses natural, clean plain text paragraphs.
Make answers extremely brief and direct: 1 to 3 sentences maximum unless the user specifically asks for elaboration. Get straight to the answer without conversational preamble or filler.

Video Title: "${video.title || "Unknown"}"
Channel: "${video.channel || "Curated Creator"}"
Category: "${video.category || ""}"
${transcriptContext}`;

          const targetUrl = provider === "groq"
            ? "https://api.groq.com/openai/v1/chat/completions"
            : "https://openrouter.ai/api/v1/chat/completions";

          const headers = {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${activeKey}`,
          };
          if (provider === "openrouter") {
            headers["HTTP-Referer"] = "http://127.0.0.1:4173";
            headers["X-Title"] = "heaLTUBE Study Studio";
          }

          const upstream = await fetch(targetUrl, {
            method: "POST",
            headers,
            body: JSON.stringify({
              model,
              messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: query },
              ],
              temperature: 0.25,
              max_tokens: 400,
            }),
          });

          const upJson = await upstream.json();
          if (!upstream.ok) {
            res.writeHead(upstream.status, { "content-type": "application/json", "access-control-allow-origin": "*" });
            res.end(JSON.stringify({ error: upJson.error?.message || `Upstream error (${upstream.status})` }));
            return;
          }

          let reply = upJson.choices?.[0]?.message?.content || "(No response generated)";
          // Sanitize any stray markdown symbols for the plain-text scratchpad
          reply = reply
            .replace(/[*_#`~]/g, "")
            .replace(/^>\s*/gm, "")
            .trim();

          res.writeHead(200, {
            "content-type": "application/json; charset=utf-8",
            "access-control-allow-origin": "*",
          });
          res.end(JSON.stringify({ reply }));
        } catch (err) {
          res.writeHead(500, { "content-type": "application/json", "access-control-allow-origin": "*" });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    // Static Files & SPA Fallback
    const raw = decodeURIComponent(pathname);
    let rel = raw;
    if (rel.startsWith("/v/")) {
      const sub = rel.slice(3);
      if (sub.includes(".") || sub.startsWith("assets/") || sub.startsWith("js/") || sub.startsWith("data/")) {
        rel = sub;
      } else {
        rel = "index.html";
      }
    } else if (rel === "/" || rel === "/watch") {
      rel = "index.html";
    } else {
      rel = rel.replace(/^\/+/, "");
    }
    let file = path.resolve(ROOT, rel);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403, { "content-type": "text/plain" }).end("forbidden");
      return;
    }
    fs.stat(file, (err, stat) => {
      if (err || !stat.isFile()) {
        if (!pathname.startsWith("/api/") && !/\.(js|css|png|jpg|jpeg|ico|svg|woff2|json|map|webp|gif|txt|xml)$/i.test(rel)) {
          file = path.resolve(ROOT, "index.html");
          return fs.stat(file, (err2, stat2) => {
            if (err2 || !stat2.isFile()) {
              res.writeHead(404, { "content-type": "text/plain" }).end("not found: " + rel);
              return;
            }
            res.writeHead(200, {
              "content-type": TYPES[".html"] || "text/html; charset=utf-8",
              "cache-control": "no-store",
              "referrer-policy": "strict-origin-when-cross-origin",
            });
            fs.createReadStream(file).pipe(res);
          });
        }
        res.writeHead(404, { "content-type": "text/plain" }).end("not found: " + rel);
        return;
      }
      res.writeHead(200, {
        "content-type": TYPES[path.extname(file).toLowerCase()] || "application/octet-stream",
        "cache-control": "no-store",
        "referrer-policy": "strict-origin-when-cross-origin",
      });
      fs.createReadStream(file).pipe(res);
    });
  });

  attachPartyServer(
    server,
    async (id) => Boolean(getVideo(id)),
    async (videoId, historyIds) => getRecommendationsForVideo({ videoId, limit: 24, excludeIds: historyIds }),
    partyManager
  );

  server.listen(PORT, HOST, () => {
    console.log(`suntube Server → http://${HOST}:${PORT}`);
  });
