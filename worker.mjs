/**
 * suntube Cloudflare Worker
 * Backed by Cloudflare D1 (suntube-db) and Cloudflare Workers Assets.
 */

import CHANNEL_AVATARS from "./data/channel_avatars.json" with { type: "json" };
import { PartyManager, getPusherConfig, processPartyJoin, processPartyEvent } from "./server/party.mjs";

const FEED_COLS = "id, title, channel, channel_id, channel_handle, channel_avatar, published, views, duration, category, category_slug, category_icon, quality, thumb";
const FEED_COLS_V = "v.id, v.title, v.channel, v.channel_id, v.channel_handle, v.channel_avatar, v.published, v.views, v.duration, v.category, v.category_slug, v.category_icon, v.quality, v.thumb";

const readDb = (env) => (typeof env.DB?.withSession === "function" ? env.DB.withSession("first-unconstrained") : env.DB);

const CATEGORY_MAP = {
  "coding-software-ai": ["coding-software-ai", "tech", "creator-tools"],
  "maths-engineering": ["maths-engineering", "engineering"],
  "physics-chemistry-space": ["physics-chemistry-space", "science"],
  "biology-medicine": ["biology-medicine", "health"],
  "history-mythology": ["history-mythology", "history"],
  "philosophy-psychology": ["philosophy-psychology"],
  "art-music-design": ["art-music-design", "music", "arts", "design", "fashion"],
  "video-essays": ["video-essays", "storytelling", "originals"],
  "game-design-essays": ["game-design-essays", "gaming"],
  "gaming-challenges": ["gaming-challenges"],
  "edutainment": ["edutainment", "entertainment"],
  "tech-news-hardware": ["tech-news-hardware"],
  "food-and-drink": ["food-and-drink", "food"],
  "craft-restore": ["craft-restore", "making-things"],
  "travel-socioculture": ["travel-socioculture", "culture", "urbanism", "travel"],
  "sports": ["sports"],
  "automobiles-aviation": ["automobiles-aviation"],
  "business-law": ["business-law", "money"],
  "world-news-geopolitics": ["world-news-geopolitics", "news"],
  "creepy-horror-weird": ["creepy-horror-weird", "true-crime"],
  "anime-movies-books": ["anime-movies-books", "film-tv", "animation", "fiction"],
  "comedy": ["comedy"],
  "stand-up-performance": ["stand-up-performance"],
  "misc": ["misc", "productivity"],
};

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
  "gaming-challenges": "1571851336302202971",
  "edutainment": "1571851397278732318",
  "creepy-horror-weird": "1571851397278732318",
  "comedy": "1571851397278732318",
  "stand-up-performance": "1571851397278732318",
  "sports": "1571851397278732318",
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
  if (/edu|comedy|stand-up|sport/i.test(rawCategory)) return "1571851397278732318";
  return null;
}

const CANONICAL_CATEGORIES = [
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

const REVERSE_CATEGORY_MAP = {};
for (const [canonical, aliases] of Object.entries(CATEGORY_MAP)) {
  for (const alias of aliases) {
    REVERSE_CATEGORY_MAP[alias] = canonical;
  }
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

function normalizeVideoRow(v) {
  if (!v) return v;
  let slug = v.category_slug || v.categorySlug || "";
  let cat = v.category || "";

  if (v.channel && /real engineering/i.test(v.channel)) {
    slug = "maths-engineering";
    cat = "Maths / Engineering";
  } else if (REVERSE_CATEGORY_MAP[slug]) {
    slug = REVERSE_CATEGORY_MAP[slug];
    const found = CANONICAL_CATEGORIES.find((c) => c.slug === slug);
    if (found) cat = found.label;
  }

  const avatar = (v.channel_id && CHANNEL_AVATARS[v.channel_id]) ||
                 (v.channel && CHANNEL_AVATARS[v.channel]) ||
                 (v.channel_handle && CHANNEL_AVATARS[v.channel_handle]) ||
                 v.channel_avatar ||
                 v.channelAvatar ||
                 "";

  return {
    ...v,
    title: v.title ? cleanMojibake(v.title) : v.title,
    description: v.description ? cleanMojibake(v.description) : v.description,
    category: cat,
    category_slug: slug,
    categorySlug: slug,
    channel_avatar: avatar,
    channelAvatar: avatar,
  };
}

function jsonResponse(data, status = 200, maxAge = 0, ctx = null, cacheKey = null) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET, POST, HEAD, OPTIONS",
    "access-control-allow-headers": "Content-Type",
  };
  if (maxAge > 0) {
    headers["cache-control"] = `public, max-age=${maxAge}, s-maxage=${maxAge * 2}`;
  }
  const response = new Response(JSON.stringify(data), {
    status,
    headers,
  });
  if (ctx && cacheKey && status === 200 && maxAge > 0 && typeof caches !== "undefined") {
    try {
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
    } catch {}
  }
  return response;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// In-Memory Rate Limiter per Cloudflare edge isolate (Zero cost, no external KV needed)
const rateLimitBuckets = new Map();

function checkRateLimit(ip, endpoint, maxRequests, windowSeconds) {
  if (!ip || ip === "unknown") return true;
  const now = Date.now();
  const key = `${endpoint}:${ip}`;
  let record = rateLimitBuckets.get(key);

  if (!record || now > record.resetAt) {
    record = { count: 1, resetAt: now + windowSeconds * 1000 };
    rateLimitBuckets.set(key, record);
    return true;
  }

  record.count++;
  if (record.count > maxRequests) {
    return false;
  }

  // Periodic pruning of expired entries
  if (rateLimitBuckets.size > 2000) {
    for (const [k, v] of rateLimitBuckets.entries()) {
      if (now > v.resetAt) rateLimitBuckets.delete(k);
    }
  }

  return true;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, HEAD, OPTIONS",
          "access-control-allow-headers": "Content-Type",
        },
      });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    // Edge Cache Match for API GET requests (zero Worker CPU & zero D1 reads on hits)
    // Cache /api/channels, /api/categories, /api/stats, /api/video, and /api/feed when no per-user `seen` param is sent
    const isSearchFeed = pathname === "/api/feed" && (url.searchParams.has("q") || url.searchParams.has("channel"));
    const isFeedCacheable = pathname === "/api/feed" && !url.searchParams.has("seen");
    const isApiGet = request.method === "GET" &&
      pathname.startsWith("/api/") &&
      !pathname.startsWith("/api/party/") &&
      (pathname !== "/api/feed" || isFeedCacheable);
    let cacheKey = null;
    if (isApiGet && typeof caches !== "undefined") {
      try {
        const cacheUrl = new URL(url.toString());
        if (isSearchFeed) {
          cacheUrl.searchParams.delete("seed");
        }
        cacheKey = new Request(cacheUrl.toString(), {
          method: "GET",
          headers: { "accept": "application/json" },
        });
        const cached = await caches.default.match(cacheKey);
        if (cached) return cached;
      } catch {}
    }

    // API: Channels Directory (Served from ASSETS JSON to keep Worker bundle small)
    if (pathname === "/api/channels") {
      try {
        const assetRes = await env.ASSETS.fetch(new Request(new URL("/data/channels.json", request.url)));
        if (!assetRes.ok) {
          return jsonResponse({ error: "Failed to load channels directory" }, 500);
        }
        const channels = await assetRes.json();
        return jsonResponse(
          {
            channels,
            total: Array.isArray(channels) ? channels.length : 0,
          },
          200,
          300,
          ctx,
          cacheKey
        );
      } catch (err) {
        return jsonResponse({ error: err.message }, 500);
      }
    }

    // API: Categories (Cached for 1 day)
    if (pathname === "/api/categories") {
      return jsonResponse(
        {
          categories: CANONICAL_CATEGORIES,
        },
        200,
        86400,
        ctx,
        cacheKey
      );
    }

    // API: Suggest Channel (Dispatches rich Discord embed with multi-layer abuse protection)
    if (pathname === "/api/suggest-channel") {
      if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405);
      }

      // 1. Origin & Referer Verification (Blocks automated cross-site POSTs)
      const origin = request.headers.get("origin") || "";
      const referer = request.headers.get("referer") || "";
      const isAllowedOrigin = (
        !origin ||
        origin.includes("suntown.town") ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        referer.includes("suntown.town") ||
        referer.includes("localhost") ||
        referer.includes("127.0.0.1")
      );
      if (!isAllowedOrigin) {
        return jsonResponse({ error: "Forbidden: Invalid request origin." }, 403);
      }

      // 2. IP Rate Limiting: Max 3 suggestions per 10 minutes per IP
      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
      if (!checkRateLimit(clientIp, "suggest", 3, 600)) {
        return jsonResponse({
          error: "You have submitted multiple suggestions recently. Please wait a few minutes before submitting another."
        }, 429);
      }

      try {
        const body = await request.json();

        // 3. Bot Honeypot Trap: If hidden bot-fields are populated, silently return 200 without calling Discord
        if (body.hp || body.website_verification_code || body.website || body.email_confirm) {
          return jsonResponse({
            success: true,
            message: "Channel suggestion submitted successfully! Thank you for helping curate fmhytube.",
          });
        }

        const channel = (body.channel || "").trim();
        const category = (body.category || "").trim();
        const reason = (body.reason || "").trim();
        const submitter = (body.submitter || "").trim();

        // 4. Strict input length bounds
        if (!channel || channel.length < 2 || channel.length > 250) {
          return jsonResponse({ error: "Please enter a valid channel link or @handle (2–250 characters)." }, 400);
        }

        const cleanReason = reason ? (reason.length > 1000 ? reason.slice(0, 1000) + "..." : reason) : "*No notes provided*";
        const cleanSubmitter = submitter ? (submitter.length > 100 ? submitter.slice(0, 100) : submitter) : "Anonymous Learner";
        const cleanCategory = category ? (category.length > 100 ? category.slice(0, 100) : category) : "General / Unspecified";

        const isFmhyReq = true;
        const curatorName = isFmhyReq ? "fmhytube Curator" : "suntube Curator";
        const footerText = isFmhyReq ? "fmhytube • fmhytube.suntown.town" : "suntube • tube.suntown.town";

        const threadTitle = `[${cleanCategory.slice(0, 20)}] ${channel}`.slice(0, 95);
        const forumTagId = resolveForumTagId(cleanCategory);
        const discordPayload = {
          thread_name: threadTitle,
          applied_tags: forumTagId ? [forumTagId] : [],
          username: curatorName,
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
                  value: cleanCategory,
                  inline: true,
                },
                {
                  name: "Submitted By",
                  value: cleanSubmitter,
                  inline: true,
                },
                {
                  name: "Notes / Best Video",
                  value: cleanReason,
                  inline: false,
                },
              ],
              footer: {
                text: footerText,
              },
              timestamp: new Date().toISOString(),
            },
          ],
        };

        const targetWebhook = env.DISCORD_WEBHOOK_URL;
        if (!targetWebhook) {
          return jsonResponse({ error: "Channel suggestions are not configured." }, 503);
        }
        const webhookRes = await fetch(targetWebhook, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(discordPayload),
        });

        if (!webhookRes.ok) {
          const errText = await webhookRes.text();
          return jsonResponse({ error: "Discord webhook failed", details: errText }, 502);
        }

        return jsonResponse({
          success: true,
          message: "Channel suggestion submitted successfully! Thank you for helping curate fmhytube.",
        });
      } catch (err) {
        return jsonResponse({ error: err.message, fallback: true, items: [] }, 200);
      }
    }

    // API: Report Video or Channel (Posts to Discord Report Webhook)
    if (pathname === "/api/report") {
      if (request.method !== "POST") {
        return jsonResponse({ error: "Method not allowed" }, 405);
      }

      const origin = request.headers.get("origin") || "";
      const referer = request.headers.get("referer") || "";
      const isAllowedOrigin = (
        !origin ||
        origin.includes("suntown.town") ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        referer.includes("suntown.town") ||
        referer.includes("localhost") ||
        referer.includes("127.0.0.1")
      );
      if (!isAllowedOrigin) {
        return jsonResponse({ error: "Forbidden: Invalid request origin." }, 403);
      }

      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
      if (!checkRateLimit(clientIp, "report", 5, 600)) {
        return jsonResponse({
          error: "You have submitted multiple reports recently. Please wait a few minutes before submitting another."
        }, 429);
      }

      try {
        const body = await request.json();

        if (body.hp || body.website_verification_code || body.website || body.email_confirm) {
          return jsonResponse({
            success: true,
            message: "Report submitted. Thank you for helping keep the directory clean."
          });
        }

        const type = body.type === "channel" ? "channel" : "video";
        const targetTitle = String(body.targetTitle || "").trim().slice(0, 200);
        const targetId = String(body.targetId || "").trim().slice(0, 120);
        const targetUrl = String(body.targetUrl || "").trim().slice(0, 300);
        const channel = String(body.channel || "").trim().slice(0, 120);
        const reason = String(body.reason || "").trim().slice(0, 120);
        const details = String(body.details || "").trim().slice(0, 1000);
        const submitter = String(body.submitter || "").trim().slice(0, 100);

        if (!targetTitle || !reason) {
          return jsonResponse({ error: "Please select a reason for this report." }, 400);
        }

        const isFmhyReq = true;
        const curatorName = isFmhyReq ? "fmhytube Moderation" : "suntube Moderation";
        const footerText = isFmhyReq ? "fmhytube • fmhytube.suntown.town" : "suntube • tube.suntown.town";

        const fields = [
          {
            name: type === "channel" ? "Channel" : "Video",
            value: targetUrl ? `[${targetTitle}](${targetUrl})` : targetTitle,
            inline: false,
          },
          {
            name: "Reason",
            value: reason,
            inline: true,
          },
          {
            name: "Reported By",
            value: submitter || "Anonymous",
            inline: true,
          },
        ];

        if (type === "video" && channel) {
          fields.push({ name: "Channel", value: channel, inline: true });
        }
        if (targetId) {
          fields.push({ name: "ID / Handle", value: `\`${targetId}\``, inline: true });
        }
        if (details) {
          fields.push({ name: "Details", value: details, inline: false });
        }

        const discordPayload = {
          username: curatorName,
          embeds: [
            {
              title: type === "channel" ? "Channel Report" : "Video Report",
              color: 0xe53935,
              fields,
              footer: { text: footerText },
              timestamp: new Date().toISOString(),
            },
          ],
        };

        const targetWebhook = env.DISCORD_REPORT_WEBHOOK_URL;
        if (!targetWebhook) {
          return jsonResponse({ error: "Moderation reports are not configured." }, 503);
        }
        const webhookRes = await fetch(targetWebhook, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(discordPayload),
        });

        if (!webhookRes.ok) {
          const errText = await webhookRes.text();
          return jsonResponse({ error: "Discord webhook failed", details: errText }, 502);
        }

        return jsonResponse({
          success: true,
          message: "Report submitted. Thank you for helping keep the directory clean.",
        });
      } catch (err) {
        return jsonResponse({ error: err.message }, 500);
      }
    }

    // API: Stats (Catalog totals - Zero D1 reads, cached for 1 day)
    if (pathname === "/api/stats") {
      return jsonResponse(
        {
          videoCount: 184803,
          channelCount: 770,
        },
        200,
        86400,
        ctx,
        cacheKey
      );
    }

    // API: Single Video (Indexed primary key lookup)
    if (pathname === "/api/video") {
      try {
        const id = url.searchParams.get("id");
        if (!id) return jsonResponse({ error: "Missing video id" }, 400);
        const row = await readDb(env).prepare("SELECT * FROM videos WHERE id = ?").bind(id).first();
        if (!row) return jsonResponse({ error: "Video not found" }, 404);
        return jsonResponse(normalizeVideoRow(row), 200, 3600, ctx, cacheKey);
      } catch (err) {
        return jsonResponse({ error: err.message, fallback: true, items: [] }, 200);
      }
    }

function createPartyManager(env) {
  const manager = new PartyManager(
    async (videoId) => {
      if (!videoId) return false;
      try {
        const row = await readDb(env).prepare("SELECT id FROM videos WHERE id = ?").bind(videoId).first();
        return Boolean(row);
      } catch {
        return false;
      }
    },
    async (videoId, historyIds) => {
      if (!videoId) return [];
      try {
        const db = readDb(env);
        let cat = "";
        if (videoId) {
          const v = await db.prepare("SELECT category_slug FROM videos WHERE id = ?").bind(videoId).first();
          if (v) cat = v.category_slug;
        }
        const cleanEx = (historyIds || []).filter(Boolean);
        const exClause = cleanEx.length > 0 ? `AND id NOT IN (${cleanEx.map(() => "?").join(",")})` : "";
        if (cat && videoId) {
          const sql = `SELECT id, title, channel, channel_avatar, duration, thumb, category, category_slug FROM videos WHERE category_slug = ? AND id != ? ${exClause} ORDER BY quality DESC LIMIT 24`;
          const { results } = await db.prepare(sql).bind(cat, videoId, ...cleanEx).all();
          if (results && results.length >= 4) return results;
        }
        const fallbackSql = `SELECT id, title, channel, channel_avatar, duration, thumb, category, category_slug FROM videos WHERE 1=1 ${exClause} ORDER BY quality DESC LIMIT 24`;
        const stmt = db.prepare(fallbackSql);
        const { results } = cleanEx.length > 0 ? await stmt.bind(...cleanEx).all() : await stmt.all();
        return results || [];
      } catch (err) {
        console.error("fetchRecommendations D1 error:", err);
        return [];
      }
    },
    getPusherConfig(env)
  );

  manager.loadRoomFromDb = async (roomId) => {
    if (!roomId || !env.DB) return null;
    const cleanId = roomId.toLowerCase().trim();
    const cached = manager.rooms.get(cleanId);
    if (cached) return cached;

    try {
      const row = await env.DB.prepare("SELECT * FROM party_rooms WHERE room_id = ?").bind(cleanId).first();
      if (row) {
        const extra = JSON.parse(row.state_json || "{}");
        const participants = new Map();
        (extra.participants || []).forEach((p) => participants.set(p.userId, p));
        const roomObj = {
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
          category: extra.category || "",
          roomBoosts: extra.roomBoosts || {},
          createdAt: row.updated_at || Date.now(),
        };
        manager.rooms.set(cleanId, roomObj);
        return roomObj;
      }
    } catch (err) {
      console.error("D1 loadRoom error:", err);
    }
    return null;
  };

  manager.saveRoomToDb = async (room) => {
    if (!room || !room.roomId) return;
    const cleanId = room.roomId.toLowerCase().trim();
    manager.rooms.set(cleanId, room);

    if (env.DB) {
      try {
        const extra = JSON.stringify({
          participants: Array.from(room.participants.values()),
          queue: room.queue || [],
          history: room.history || [],
          votes: room.votes || {},
          recommendations: room.recommendations || [],
          category: room.category || "",
          roomBoosts: room.roomBoosts || {},
        });
        await env.DB.prepare(
          "INSERT INTO party_rooms (room_id, host_user_id, current_video_id, is_playing, last_known_time, last_updated_at, state_json, updated_at) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?) " +
          "ON CONFLICT(room_id) DO UPDATE SET " +
          "host_user_id = excluded.host_user_id, " +
          "current_video_id = excluded.current_video_id, " +
          "is_playing = excluded.is_playing, " +
          "last_known_time = excluded.last_known_time, " +
          "last_updated_at = excluded.last_updated_at, " +
          "state_json = excluded.state_json, " +
          "updated_at = excluded.updated_at"
        ).bind(
          room.roomId,
          room.hostUserId,
          room.currentVideoId || null,
          room.isPlaying ? 1 : 0,
          room.lastKnownTime || 0,
          room.lastUpdatedAt || Date.now(),
          extra,
          Date.now()
        ).run();
      } catch (err) {
        console.error("D1 saveRoom error:", err);
      }
    }
  };

  manager.deleteRoomFromDb = async (roomId) => {
    if (!roomId) return;
    const cleanId = roomId.toLowerCase().trim();
    manager.rooms.delete(cleanId);
    if (env.DB) {
      try {
        await env.DB.prepare("DELETE FROM party_rooms WHERE room_id = ?").bind(cleanId).run();
      } catch (err) {
        console.error("D1 deleteRoom error:", err);
      }
    }
  };

  return manager;
}

    // API: Watch Party Curated Video Validator (Single indexed primary-key row read: 1 row)
    if (pathname === "/api/party/validate") {
      try {
        const id = (url.searchParams.get("id") || "").trim();
        if (!id) return jsonResponse({ valid: false, error: "Missing video id" }, 400);
        const row = await readDb(env).prepare("SELECT id FROM videos WHERE id = ?").bind(id).first();
        return jsonResponse({ valid: Boolean(row), id }, 200);
      } catch (err) {
        return jsonResponse({ valid: false, error: err.message }, 500);
      }
    }

    if (pathname === "/api/party/config") {
      const pusher = getPusherConfig(env);
      return jsonResponse({
        key: pusher.key,
        cluster: pusher.cluster,
      }, 200);
    }

    if (pathname === "/api/party/join" && request.method === "POST") {
      try {
        const payload = await request.json();
        const manager = createPartyManager(env, url.origin);
        const syncState = await processPartyJoin(manager, payload);
        return jsonResponse(syncState, syncState.error ? 400 : 200);
      } catch (err) {
        return jsonResponse({ error: err.message }, 500);
      }
    }

    if (pathname === "/api/party/event") {
      if (request.method === "OPTIONS") {
        return new Response(null, {
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
          },
        });
      }
      if (request.method === "POST") {
        try {
          const payload = await request.json();
          const manager = createPartyManager(env, url.origin);
          const result = await processPartyEvent(manager, payload);
          return jsonResponse(result, result.error ? 400 : 200);
        } catch (err) {
          return jsonResponse({ error: err.message }, 500);
        }
      }
    }

    // API: Watch Party Native WebSocket Connection
    if (pathname === "/api/party/ws") {
      return jsonResponse({ message: "In production, real-time messaging is handled via Pusher Channels." }, 200);
    }

    // API: Feed (High-efficiency B-tree indexed read — strictly reads requested limit, zero whole-table scans)
    if (pathname === "/api/feed") {
      const DUR_BUCKET_SQL = {
        under10: (col) => `(${col} > 0 AND ${col} < 600)`,
        "10_20": (col) => `(${col} >= 600 AND ${col} < 1200)`,
        "20_45": (col) => `(${col} >= 1200 AND ${col} < 2700)`,
        "45_90": (col) => `(${col} >= 2700 AND ${col} < 5400)`,
        "90plus": (col) => `(${col} >= 5400)`,
      };
      const buildDurationSql = (durParam, col = "duration") => {
        if (!durParam) return "";
        const keys = durParam.split(",").map((s) => s.trim()).filter(Boolean);
        const parts = [];
        const seen = new Set();
        for (const key of keys) {
          if (seen.has(key)) continue;
          const fn = DUR_BUCKET_SQL[key];
          if (fn) {
            seen.add(key);
            parts.push(fn(col));
          }
        }
        return parts.length > 0 ? `(${parts.join(" OR ")})` : "";
      };
      // Rate Limiting on Feed API: Max 60 requests per minute per IP to protect daily worker quota
      const clientIp = request.headers.get("cf-connecting-ip") || request.headers.get("x-forwarded-for") || "unknown";
      if (!checkRateLimit(clientIp, "feed", 60, 60)) {
        return jsonResponse({
          error: "Rate limit exceeded. Please wait a moment before refreshing again.",
          items: [],
          hasMore: false,
        }, 429);
      }

      try {
        const db = readDb(env);
        const area = url.searchParams.get("area") || "";
        const canonicalArea = area ? (REVERSE_CATEGORY_MAP[area] || area) : "";
        const q = (url.searchParams.get("q") || "").trim();
        const channel = (url.searchParams.get("channel") || "").trim();
        const page = Math.max(1, parseInt(url.searchParams.get("page"), 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get("limit"), 10) || 36));
        const offset = (page - 1) * limit;

        // Direct Channel Page Query via B-tree indexes (idx_v_channel_pub / idx_v_channel_name_pub)
        if (channel) {
          const isChannelId = /^UC[\w-]{20,}$/.test(channel);
          const primarySql = isChannelId
            ? `SELECT ${FEED_COLS} FROM videos WHERE channel_id = ? ORDER BY published DESC LIMIT ? OFFSET ?`
            : `SELECT ${FEED_COLS} FROM videos WHERE channel = ? ORDER BY published DESC LIMIT ? OFFSET ?`;
          const { results: primaryRaw } = await db.prepare(primarySql).bind(channel, limit + 1, offset).all();
          if (primaryRaw && primaryRaw.length > 0) {
            const items = primaryRaw.map(normalizeVideoRow);
            const hasMore = items.length > limit;
            if (hasMore) items.pop();
            return jsonResponse({ items, page, limit, hasMore }, 200, 3600, ctx, cacheKey);
          }

          if (!isChannelId) {
            const idSql = `SELECT ${FEED_COLS} FROM videos WHERE channel_id = ? ORDER BY published DESC LIMIT ? OFFSET ?`;
            const { results: idRaw } = await db.prepare(idSql).bind(channel, limit + 1, offset).all();
            if (idRaw && idRaw.length > 0) {
              const items = idRaw.map(normalizeVideoRow);
              const hasMore = items.length > limit;
              if (hasMore) items.pop();
              return jsonResponse({ items, page, limit, hasMore }, 200, 3600, ctx, cacheKey);
            }
          }

          return jsonResponse({ items: [], page, limit, hasMore: false }, 200, 300, ctx, cacheKey);
        }

        if (q) {
          const ftsTerms = q
            .split(/\s+/)
            .map((t) => t.replace(/[^\p{L}\p{N}]/gu, ""))
            .filter(Boolean)
            .slice(0, 5)
            .map((t) => `${t}*`);

          if (ftsTerms.length === 0) {
            return jsonResponse({ items: [], page: 1, limit, hasMore: false }, 200, 60, ctx, cacheKey);
          }

          const mutesSearchParam = url.searchParams.get("mutes");
          const searchMinDur = parseInt(url.searchParams.get("min_dur"), 10);
          const searchMaxDur = parseInt(url.searchParams.get("max_dur"), 10);

          const ftsQueryStr = ftsTerms.join(" AND ");
          const ftsParams = [ftsQueryStr];
          let ftsWhere = "WHERE videos_fts MATCH ?";

          if (canonicalArea) {
            ftsWhere += " AND v.category_slug = ?";
            ftsParams.push(canonicalArea);
          }
          if (mutesSearchParam && !canonicalArea) {
            const mutesList = mutesSearchParam.split(",").map((s) => s.trim()).filter(Boolean);
            const excludedSlugs = [...new Set(mutesList.map((m) => REVERSE_CATEGORY_MAP[m] || m))];
            if (excludedSlugs.length > 0) {
              ftsWhere += ` AND v.category_slug NOT IN (${excludedSlugs.map(() => "?").join(",")})`;
              ftsParams.push(...excludedSlugs);
            }
          }
          const searchDurSql = buildDurationSql(url.searchParams.get("dur"), "v.duration");
          if (searchDurSql) {
            ftsWhere += ` AND ${searchDurSql}`;
          } else {
            if (!isNaN(searchMinDur) && searchMinDur > 0) {
              ftsWhere += " AND v.duration >= ?";
              ftsParams.push(searchMinDur);
            }
            if (!isNaN(searchMaxDur) && searchMaxDur > 0) {
              ftsWhere += " AND v.duration > 0 AND v.duration <= ?";
              ftsParams.push(searchMaxDur);
            }
          }

          const ftsSql = `
            SELECT ${FEED_COLS_V} FROM videos_fts f
            JOIN videos v ON f.rowid = v.rowid
            ${ftsWhere}
            ORDER BY f.rank ASC, v.quality DESC
            LIMIT ? OFFSET ?
          `;
          ftsParams.push(limit + 1, offset);

          const { results: ftsRaw } = await db.prepare(ftsSql).bind(...ftsParams).all();
          const items = (ftsRaw || []).map(normalizeVideoRow);
          const hasMore = items.length > limit;
          if (hasMore) items.pop();

          return jsonResponse({
            items,
            page,
            limit,
            hasMore,
          }, 200, 86400, ctx, cacheKey);
        }

        // Home Discovery Feed (Category-diverse round-robin using covering index idx_v_cat_qual_dur_id)
        if (!canonicalArea) {
          const seed = parseInt(url.searchParams.get("seed") || "0", 10) || 0;
          const seenParam = url.searchParams.get("seen");
          const seenIds = seenParam ? seenParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30) : [];

          const mutesParam = url.searchParams.get("mutes");
          const mutesList = mutesParam ? mutesParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
          const excludedSlugs = new Set(mutesList.map((m) => REVERSE_CATEGORY_MAP[m] || m));

          const durSql = buildDurationSql(url.searchParams.get("dur"), "duration");
          const minDur = parseInt(url.searchParams.get("min_dur"), 10);
          const maxDur = parseInt(url.searchParams.get("max_dur"), 10);
          const rawDepth = parseFloat(url.searchParams.get("depth"));
          const depth = Number.isFinite(rawDepth) ? Math.min(1.0, Math.max(0.0, rawDepth)) : 0.5;
          const effectiveMinDur = durSql
            ? NaN
            : ((!isNaN(minDur) && minDur > 0)
              ? minDur
              : (depth >= 0.7 ? Math.round(1500 + (depth - 0.7) * 4000) : NaN));
          const effectiveMaxDur = durSql
            ? NaN
            : ((!isNaN(maxDur) && maxDur > 0)
              ? maxDur
              : (depth <= 0.3 ? Math.round(1800 - (0.3 - depth) * 2000) : NaN));

          const boostsParam = url.searchParams.get("boosts");
          const boostsList = boostsParam ? boostsParam.split(",").map((s) => s.trim()).filter(Boolean) : [];
          const boostedSet = new Set(boostsList.map((b) => REVERSE_CATEGORY_MAP[b] || b).filter((b) => !excludedSlugs.has(b)));

          const rawDiversity = parseFloat(url.searchParams.get("diversity"));
          const diversity = Number.isFinite(rawDiversity) ? Math.min(0.7, Math.max(0.1, rawDiversity)) : 0.35;

          const rawDiscovery = parseFloat(url.searchParams.get("discovery"));
          const discovery = Number.isFinite(rawDiscovery) ? Math.min(1.0, Math.max(0.0, rawDiscovery)) : 0.5;
          const creatorsParam = url.searchParams.get("creators");
          const creatorsList = creatorsParam ? creatorsParam.split("|").map((s) => s.trim()).filter(Boolean).slice(0, 10) : [];

          // Rotate category selection deterministically by seed
          const eligibleCats = CANONICAL_CATEGORIES.filter((c) => !excludedSlugs.has(c.slug));
          if (seed > 0 && eligibleCats.length > 0) {
            const rot = seed % eligibleCats.length;
            eligibleCats.push(...eligibleCats.splice(0, rot));
          }

          const preferredCats = eligibleCats.filter((c) => boostedSet.has(c.slug));
          const otherCats = eligibleCats.filter((c) => !boostedSet.has(c.slug));
          const allocations = [];
          if (preferredCats.length > 0) {
            const perPreferred = diversity <= 0.25 ? 5 : diversity <= 0.5 ? 4 : 3;
            const pickedPreferred = preferredCats.slice(0, 6);
            let usedSlots = 0;
            for (const c of pickedPreferred) {
              allocations.push({ cat: c, count: perPreferred });
              usedSlots += perPreferred;
            }
            const remainingSlots = Math.max(0, 36 - usedSlots);
            const otherLimit = Math.min(otherCats.length, Math.max(0, 18 - pickedPreferred.length), Math.ceil(remainingSlots / 2));
            for (let i = 0; i < otherLimit; i++) {
              allocations.push({ cat: otherCats[i], count: 2 });
            }
          } else {
            for (const c of eligibleCats.slice(0, 18)) {
              allocations.push({ cat: c, count: 2 });
            }
          }

          const statements = allocations.map(({ cat: c, count: perCat }) => {
            const catOffset = (page - 1) * perCat + (seed % 6);
            let catSql = `SELECT ${FEED_COLS} FROM videos WHERE category_slug = ?`;
            const catParams = [c.slug];
            if (seenIds.length > 0) {
              catSql += ` AND id NOT IN (${seenIds.map(() => "?").join(",")})`;
              catParams.push(...seenIds);
            }
            if (discovery > 0.6 && creatorsList.length > 0) {
              catSql += ` AND channel NOT IN (${creatorsList.map(() => "?").join(",")})`;
              catParams.push(...creatorsList);
            }
            if (durSql) {
              catSql += ` AND ${durSql}`;
            } else {
              if (!isNaN(effectiveMinDur) && effectiveMinDur > 0) {
                catSql += ` AND duration >= ?`;
                catParams.push(effectiveMinDur);
              }
              if (!isNaN(effectiveMaxDur) && effectiveMaxDur > 0) {
                catSql += ` AND duration > 0 AND duration <= ?`;
                catParams.push(effectiveMaxDur);
              }
            }
            catSql += ` ORDER BY quality DESC LIMIT ? OFFSET ?`;
            catParams.push(perCat, catOffset);
            return db.prepare(catSql).bind(...catParams);
          });

          if (discovery < 0.4 && creatorsList.length > 0) {
            const famWhere = [`channel IN (${creatorsList.map(() => "?").join(",")})`];
            const famParams = [...creatorsList];
            if (excludedSlugs.size > 0) {
              const ex = Array.from(excludedSlugs).slice(0, 30);
              famWhere.push(`category_slug NOT IN (${ex.map(() => "?").join(",")})`);
              famParams.push(...ex);
            }
            if (seenIds.length > 0) {
              famWhere.push(`id NOT IN (${seenIds.map(() => "?").join(",")})`);
              famParams.push(...seenIds);
            }
            if (durSql) {
              famWhere.push(durSql);
            } else {
              if (!isNaN(effectiveMinDur) && effectiveMinDur > 0) {
                famWhere.push(`duration >= ?`);
                famParams.push(effectiveMinDur);
              }
              if (!isNaN(effectiveMaxDur) && effectiveMaxDur > 0) {
                famWhere.push(`duration > 0 AND duration <= ?`);
                famParams.push(effectiveMaxDur);
              }
            }
            const famOffset = (page - 1) * 8 + (seed % 4);
            famParams.push(8, famOffset);
            statements.unshift(
              db.prepare(`SELECT ${FEED_COLS} FROM videos WHERE ${famWhere.join(" AND ")} ORDER BY quality DESC LIMIT ? OFFSET ?`).bind(...famParams)
            );
          }

          const batchResults = await db.batch(statements);
          const items = [];
          const seenRowIds = new Set();
          for (const res of batchResults) {
            for (const row of res.results || []) {
              if (!row || !row.id || seenRowIds.has(row.id)) continue;
              seenRowIds.add(row.id);
              items.push(normalizeVideoRow(row));
            }
          }

          const hasMore = items.length >= 18;
          const homeCacheAge = seenIds.length === 0 ? 300 : 0;
          return jsonResponse(
            {
              items,
              page,
              limit: items.length,
              hasMore,
            },
            200,
            homeCacheAge,
            homeCacheAge > 0 ? ctx : null,
            homeCacheAge > 0 ? cacheKey : null
          );
        }

        // Category Filtered Feed (Single canonical slug equality using idx_v_cat_qual_dur_id)
        const fetchLimit = Math.min(100, limit * 2);

        const whereClauses = ["category_slug = ?"];
        const params = [canonicalArea];

        const seenParam = url.searchParams.get("seen");
        if (seenParam) {
          const seenIds = seenParam.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 30);
          if (seenIds.length > 0) {
            whereClauses.push(`id NOT IN (${seenIds.map(() => "?").join(",")})`);
            params.push(...seenIds);
          }
        }

        const durSql = buildDurationSql(url.searchParams.get("dur"), "duration");
        if (durSql) {
          whereClauses.push(durSql);
        } else {
          const minDur = parseInt(url.searchParams.get("min_dur"), 10);
          const maxDur = parseInt(url.searchParams.get("max_dur"), 10);
          const rawDepth = parseFloat(url.searchParams.get("depth"));
          const depth = Number.isFinite(rawDepth) ? Math.min(1.0, Math.max(0.0, rawDepth)) : 0.5;
          const effectiveMinDur = (!isNaN(minDur) && minDur > 0)
            ? minDur
            : (depth >= 0.7 ? Math.round(1500 + (depth - 0.7) * 4000) : NaN);
          const effectiveMaxDur = (!isNaN(maxDur) && maxDur > 0)
            ? maxDur
            : (depth <= 0.3 ? Math.round(1800 - (0.3 - depth) * 2000) : NaN);
          if (!isNaN(effectiveMinDur) && effectiveMinDur > 0) {
            whereClauses.push("duration >= ?");
            params.push(effectiveMinDur);
          }
          if (!isNaN(effectiveMaxDur) && effectiveMaxDur > 0) {
            whereClauses.push("duration > 0 AND duration <= ?");
            params.push(effectiveMaxDur);
          }
        }

        const whereSql = `WHERE ${whereClauses.join(" AND ")}`;
        params.push(fetchLimit, offset);

        const sql = `
          SELECT ${FEED_COLS} FROM videos
          ${whereSql}
          ORDER BY quality DESC
          LIMIT ? OFFSET ?
        `;

        const { results: rawItems } = await db.prepare(sql).bind(...params).all();
        const maxPerChannel = 6;
        const chCounts = new Map();
        const items = [];
        let hasMore = false;

        for (const row of rawItems || []) {
          const ch = row.channel_id || row.channel;
          const count = chCounts.get(ch) || 0;
          if (count < maxPerChannel) {
            chCounts.set(ch, count + 1);
            if (items.length < limit) {
              items.push(normalizeVideoRow(row));
            } else {
              hasMore = true;
              break;
            }
          }
        }

        const catCacheAge = !seenParam ? 300 : 0;
        return jsonResponse(
          {
            items,
            page,
            limit,
            hasMore,
          },
          200,
          catCacheAge,
          catCacheAge > 0 ? ctx : null,
          catCacheAge > 0 ? cacheKey : null
        );
      } catch (err) {
        return jsonResponse({ error: err.message, fallback: true, items: [] }, 200);
      }
    }

    // Static Asset Delivery bypass: images, styles, scripts, fonts, icons
    // Gracefully normalize any accidental /v/ prefix from static asset requests
    let cleanPathname = pathname;
    if (cleanPathname.startsWith("/v/")) {
      const sub = cleanPathname.slice(3);
      if (sub.includes(".") || sub.startsWith("assets/") || sub.startsWith("js/") || sub.startsWith("data/")) {
        cleanPathname = "/" + sub;
      }
    }

    // Favicon delivery: FMHY ICO binary
    if (cleanPathname === "/favicon.ico") {
      const targetIco = "/favicon-fmhy.ico";
      const icoRes = await env.ASSETS.fetch(new Request(new URL(targetIco, request.url), request));
      return new Response(icoRes.body, {
        status: icoRes.status,
        headers: {
          "content-type": "image/x-icon",
          "cache-control": "public, max-age=86400",
        },
      });
    }

    const isStatic = cleanPathname.startsWith("/assets/") ||
                     cleanPathname.endsWith(".js") ||
                     cleanPathname.endsWith(".css") ||
                     cleanPathname.endsWith(".png") ||
                     cleanPathname.endsWith(".jpg") ||
                     cleanPathname.endsWith(".jpeg") ||
                     cleanPathname.endsWith(".ico") ||
                     cleanPathname.endsWith(".svg") ||
                     cleanPathname.endsWith(".woff2") ||
                     cleanPathname.endsWith(".json");
    if (isStatic) {
      if (cleanPathname !== pathname) {
        const cleanUrl = new URL(cleanPathname, request.url);
        return env.ASSETS.fetch(new Request(cleanUrl, request));
      }
      return env.ASSETS.fetch(request);
    }

    // HTML Page Serving & Rich Social Share Metadata (Discord / Twitter / iMessage / Telegram)
    const isFmhy = true;
    const brandName = "fmhytube";

    let videoId = "";
    if (pathname.startsWith("/v/")) {
      videoId = pathname.slice(3).split("/")[0].split("?")[0].trim();
    } else if (pathname === "/watch" && url.searchParams.has("v")) {
      videoId = (url.searchParams.get("v") || "").trim();
    }

    const isValidVideoPage = Boolean(videoId && /^[a-zA-Z0-9_-]{11}$/.test(videoId));
    let htmlCacheKey = null;
    if (isValidVideoPage && request.method === "GET" && typeof caches !== "undefined") {
      try {
        htmlCacheKey = new Request(`${url.origin}/v/${videoId}`, {
          method: "GET",
          headers: { accept: "text/html" },
        });
        const cachedHtml = await caches.default.match(htmlCacheKey);
        if (cachedHtml) return cachedHtml;
      } catch {}
    }

    let pageTitle = isFmhy ? "fmhytube — Curated Video Directory" : "suntube — Curated Video Directory";
    let metaDesc = isFmhy
      ? "An ad-free, distraction-free directory of long-form video essays, documentaries, and deep dives across curated creators."
      : "A distraction-free directory of long-form video essays, documentaries, and deep dives across curated creators.";
    let metaImg = isFmhy ? `${url.origin}/assets/icons/logo-fmhy.png` : `${url.origin}/assets/icons/logo-sun.png`;
    let ogType = "website";
    let twitterCard = "summary";
    let canonicalUrl = `${url.origin}${pathname}`;

    if (isValidVideoPage) {
      try {
        const vRow = await readDb(env).prepare("SELECT title, channel, description, thumb FROM videos WHERE id = ?").bind(videoId).first();
        if (vRow) {
          const cleanTitle = cleanMojibake(vRow.title);
          pageTitle = `${cleanTitle} — ${brandName}`;
          const cleanDesc = cleanMojibake(vRow.description || "").replace(/[\r\n\t]+/g, " ").trim();
          metaDesc = `${vRow.channel} • ${cleanDesc.length > 200 ? cleanDesc.slice(0, 197) + "..." : cleanDesc || `Watch on ${brandName}.`}`;
          metaImg = vRow.thumb || metaImg;
          ogType = "video.other";
          twitterCard = "summary_large_image";
          canonicalUrl = `${url.origin}/v/${videoId}`;
        }
      } catch {}
    }

    // Fetch the base index.html from ASSETS
    const indexReq = new Request(new URL("/", request.url), request);
    const indexRes = await env.ASSETS.fetch(indexReq);

    const rewriter = new HTMLRewriter()
      .on("title", {
        element(e) {
          e.setInnerContent(pageTitle);
        },
      })
      .on("meta[name='description']", {
        element(e) {
          e.setAttribute("content", metaDesc);
        },
      })
      .on("html", {
        element(e) {
          e.setAttribute("class", isFmhy ? "brand-fmhy" : "brand-suntube");
        },
      })
      .on("head", {
        element(e) {
          e.append(
            `\n    <!-- Dynamic Social Share Metadata (${escapeHtml(brandName)}) -->\n` +
            `    <meta property="og:site_name" content="${escapeHtml(brandName)}" />\n` +
            `    <meta property="og:title" content="${escapeHtml(pageTitle)}" />\n` +
            `    <meta property="og:description" content="${escapeHtml(metaDesc)}" />\n` +
            `    <meta property="og:image" content="${escapeHtml(metaImg)}" />\n` +
            `    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />\n` +
            `    <meta property="og:type" content="${escapeHtml(ogType)}" />\n` +
            `    <meta name="twitter:card" content="${escapeHtml(twitterCard)}" />\n` +
            `    <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />\n` +
            `    <meta name="twitter:description" content="${escapeHtml(metaDesc)}" />\n` +
            `    <meta name="twitter:image" content="${escapeHtml(metaImg)}" />\n`,
            { html: true }
          );
        },
      });

    const transformedRes = rewriter.transform(indexRes);
    const resp = new Response(transformedRes.body, transformedRes);
    resp.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    if (isValidVideoPage) {
      resp.headers.set("cache-control", "public, max-age=3600, s-maxage=86400");
      if (htmlCacheKey && resp.status === 200 && typeof caches !== "undefined") {
        try {
          ctx.waitUntil(caches.default.put(htmlCacheKey, resp.clone()));
        } catch {}
      }
    }
    return resp;
  },
};
