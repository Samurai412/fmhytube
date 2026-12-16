import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_PATH = path.join(ROOT, 'data', 'healtube.db');

let _db = null;

export function getDb() {
  if (_db) return _db;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  _db = new DatabaseSync(DB_PATH);

  // Set performance PRAGMAs
  _db.exec('PRAGMA journal_mode = WAL;');
  _db.exec('PRAGMA synchronous = NORMAL;');

  // Create tables
  _db.exec(`
    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      channel TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      channel_handle TEXT,
      channel_avatar TEXT,
      published TEXT,
      views INTEGER DEFAULT 0,
      duration REAL DEFAULT 0,
      description TEXT,
      category TEXT,
      category_slug TEXT,
      category_icon TEXT,
      quality REAL DEFAULT 0,
      thumb TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_v_cat ON videos(category_slug);
    CREATE INDEX IF NOT EXISTS idx_v_cat_qual ON videos(category_slug, quality DESC);
    CREATE INDEX IF NOT EXISTS idx_v_channel ON videos(channel_id);
    CREATE INDEX IF NOT EXISTS idx_v_pub ON videos(published DESC);
    CREATE INDEX IF NOT EXISTS idx_v_qual ON videos(quality DESC);

    CREATE VIRTUAL TABLE IF NOT EXISTS videos_fts USING fts5(
      id UNINDEXED,
      title,
      channel,
      description,
      tokenize = 'porter unicode61'
    );

    CREATE TRIGGER IF NOT EXISTS trg_videos_ai AFTER INSERT ON videos BEGIN
      INSERT INTO videos_fts(id, title, channel, description)
      VALUES (new.id, new.title, new.channel, new.description);
    END;

    CREATE TRIGGER IF NOT EXISTS trg_videos_ad AFTER DELETE ON videos BEGIN
      DELETE FROM videos_fts WHERE id = old.id;
    END;

    CREATE TRIGGER IF NOT EXISTS trg_videos_au AFTER UPDATE OF title, channel, description ON videos BEGIN
      DELETE FROM videos_fts WHERE id = old.id;
      INSERT INTO videos_fts(id, title, channel, description)
      VALUES (new.id, new.title, new.channel, new.description);
    END;
  `);

  return _db;
}

export function insertVideosBatch(videos) {
  const db = getDb();
  const insertStmt = db.prepare(`
    INSERT OR REPLACE INTO videos (
      id, title, channel, channel_id, channel_handle, channel_avatar,
      published, views, duration, description, category, category_slug,
      category_icon, quality, thumb
    ) VALUES (
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?, ?, ?, ?,
      ?, ?, ?
    )
  `);

  db.exec('BEGIN TRANSACTION');
  try {
    for (const v of videos) {
      insertStmt.run(
        v.id,
        v.title,
        v.channel || '',
        v.channelId || v.channel_id || '',
        v.channelHandle || v.channel_handle || '',
        v.channelAvatar || v.channel_avatar || '',
        v.published || new Date().toISOString(),
        v.views || 0,
        v.duration || 0,
        v.description || '',
        v.category || '',
        v.categorySlug || v.category_slug || '',
        v.categoryIcon || v.category_icon || '📺',
        v.quality || 0,
        v.thumb || `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function getVideo(id) {
  const db = getDb();
  return db.prepare('SELECT * FROM videos WHERE id = ?').get(id);
}

export function getRecommendationsForVideo({ videoId = null, limit = 24, excludeIds = [] } = {}) {
  const db = getDb();
  const v = videoId ? getVideo(videoId) : null;
  const cleanExcludes = (excludeIds || []).filter(Boolean);
  const excludeClause = cleanExcludes.length > 0 ? `AND id NOT IN (${cleanExcludes.map(() => '?').join(',')})` : '';

  if (v && v.category_slug) {
    try {
      const sql = `
        SELECT id, title, channel, channel_avatar, duration, thumb, category, category_slug
        FROM videos
        WHERE category_slug = ? AND id != ? ${excludeClause}
        ORDER BY quality DESC, views DESC
        LIMIT ?
      `;
      const rows = db.prepare(sql).all(v.category_slug, v.id, ...cleanExcludes, limit);
      if (rows && rows.length >= 4) return rows;
    } catch {}
  }

  try {
    const fallbackSql = `
      SELECT id, title, channel, channel_avatar, duration, thumb, category, category_slug
      FROM videos
      WHERE 1=1 ${excludeClause}
      ORDER BY quality DESC, views DESC
      LIMIT ?
    `;
    const rows = db.prepare(fallbackSql).all(...cleanExcludes, limit);
    return rows || [];
  } catch {
    return [];
  }
}

export function updateVideoMetadata(id, { description, views, published, quality }) {
  const db = getDb();
  const v = getVideo(id);
  if (!v) return null;

  const newDesc = description != null ? description : v.description;
  const newViews = views != null ? views : v.views;
  const newPublished = published != null ? published : v.published;
  const newQuality = quality != null ? quality : v.quality;

  db.prepare('UPDATE videos SET description = ?, views = ?, published = ?, quality = ? WHERE id = ?').run(
    newDesc,
    newViews,
    newPublished,
    newQuality,
    id
  );
  return getVideo(id);
}

export function getStats() {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) as total FROM videos').get();
  const channelRow = db.prepare('SELECT COUNT(DISTINCT channel_id) as channels FROM videos').get();
  return {
    videoCount: countRow.total,
    channelCount: channelRow.channels,
  };
}

export function getCategories() {
  const db = getDb();
  const rows = db.prepare(`
    SELECT category_slug as slug, category as label, category_icon as icon, COUNT(*) as count
    FROM videos
    WHERE category_slug IS NOT NULL AND category_slug != ''
    GROUP BY category_slug
    ORDER BY count DESC
  `).all();
  return rows.map(r => ({
    id: r.slug,
    slug: r.slug,
    label: r.label,
    icon: r.icon,
    count: r.count,
  }));
}

const DUR_BUCKET_SQL = {
  under10: (col) => `(${col} > 0 AND ${col} < 600)`,
  '10_20': (col) => `(${col} >= 600 AND ${col} < 1200)`,
  '20_45': (col) => `(${col} >= 1200 AND ${col} < 2700)`,
  '45_90': (col) => `(${col} >= 2700 AND ${col} < 5400)`,
  '90plus': (col) => `(${col} >= 5400)`,
};

export function buildDurationSql(durBuckets, col = 'duration') {
  if (!Array.isArray(durBuckets) || durBuckets.length === 0) return '';
  const parts = [];
  const seen = new Set();
  for (const key of durBuckets) {
    if (seen.has(key)) continue;
    const fn = DUR_BUCKET_SQL[key];
    if (fn) {
      seen.add(key);
      parts.push(fn(col));
    }
  }
  return parts.length > 0 ? `(${parts.join(' OR ')})` : '';
}

export function getFeed({ area = '', q = '', channel = '', page = 1, limit = 36, seen = [], mutes = [], boosts = [], diversity = 0.35, discovery = 0.5, creators = [], depth = 0.5, minDur = NaN, maxDur = NaN, durBuckets = [] } = {}) {
  const db = getDb();
  const offset = (Math.max(1, page) - 1) * limit;

  // Direct Channel lookup via FTS5
  if (channel && channel.trim()) {
    const clean = channel.trim().replace(/[^\p{L}\p{N}\s]/gu, " ").trim();
    const cleanQ = clean.split(/\s+/).filter(Boolean).map(w => `"${w}"`).join(" ");
    if (cleanQ) {
      const matchArg = `channel: ${cleanQ}`;
      const rows = db.prepare(`
        SELECT v.*
        FROM videos_fts f
        JOIN videos v ON f.id = v.id
        WHERE videos_fts MATCH ?
        ORDER BY v.published DESC
        LIMIT ? OFFSET ?
      `).all(matchArg, limit + 1, offset);
      const hasMore = rows.length > limit;
      if (hasMore) rows.pop();
      return {
        items: rows,
        page,
        limit,
        hasMore
      };
    }
  }

  // Search query via FTS5
  if (q && q.trim()) {
    const terms = q.trim().replace(/[^\w\s-]/g, " ").split(/\s+/).filter(Boolean);
    const cleanQ = terms.length ? terms.map((t) => `${t}*`).join(" AND ") : "";
    if (!cleanQ) return { items: [], total: 0, page, limit, hasMore: false };

    const durFtsSql = buildDurationSql(durBuckets, 'v.duration');
    const ftsWhereClauses = ['videos_fts MATCH ?'];
    const ftsParams = [cleanQ];
    if (area) {
      ftsWhereClauses.push('v.category_slug = ?');
      ftsParams.push(area);
    }
    if (durFtsSql) {
      ftsWhereClauses.push(durFtsSql);
    } else {
      if (!isNaN(minDur) && minDur > 0) {
        ftsWhereClauses.push('v.duration >= ?');
        ftsParams.push(minDur);
      }
      if (!isNaN(maxDur) && maxDur > 0) {
        ftsWhereClauses.push('v.duration > 0 AND v.duration <= ?');
        ftsParams.push(maxDur);
      }
    }
    const ftsWhereSql = ftsWhereClauses.join(' AND ');

    const rows = db.prepare(`
      SELECT v.*
      FROM videos_fts f
      JOIN videos v ON f.id = v.id
      WHERE ${ftsWhereSql}
      ORDER BY bm25(videos_fts, 5.0, 3.0, 1.0), v.quality DESC
      LIMIT ? OFFSET ?
    `).all(...ftsParams, limit, offset);

    const countRow = db.prepare(`
      SELECT COUNT(*) as total
      FROM videos_fts f
      JOIN videos v ON f.id = v.id
      WHERE ${ftsWhereSql}
    `).get(...ftsParams);

    return {
      items: rows,
      total: countRow.total,
      page,
      limit,
      hasMore: offset + rows.length < countRow.total,
    };
  }

  // Category or Home Feed using B-tree index (idx_v_cat_qual) — zero full-table window/RANDOM() scans
  const maxPerChannel = area ? 6 : 2;
  const seenSet = new Set((seen || []).slice(0, 120));
  const safeMutes = (!area && Array.isArray(mutes)) ? new Set(mutes.slice(0, 30)) : new Set();

  const durClauses = [];
  const durParams = [];
  const durSql = buildDurationSql(durBuckets, 'duration');
  if (durSql) {
    durClauses.push(durSql);
  } else {
    const effectiveMinDur = (!isNaN(minDur) && minDur > 0)
      ? minDur
      : (depth >= 0.7 ? Math.round(1500 + (depth - 0.7) * 4000) : NaN);
    const effectiveMaxDur = (!isNaN(maxDur) && maxDur > 0)
      ? maxDur
      : (depth <= 0.3 ? Math.round(1800 - (0.3 - depth) * 2000) : NaN);

    if (!isNaN(effectiveMinDur) && effectiveMinDur > 0) {
      durClauses.push('duration >= ?');
      durParams.push(effectiveMinDur);
    }
    if (!isNaN(effectiveMaxDur) && effectiveMaxDur > 0) {
      durClauses.push('duration > 0 AND duration <= ?');
      durParams.push(effectiveMaxDur);
    }
  }

  const safeCreators = (!area && Array.isArray(creators) && creators.length > 0) ? creators.slice(0, 10) : [];
  const safeDisc = Number.isFinite(discovery) ? Math.min(1.0, Math.max(0.0, discovery)) : 0.5;
  const creatorExcludeSet = (safeDisc > 0.6 && safeCreators.length > 0) ? new Set(safeCreators) : new Set();

  const items = [];
  const seenRowIds = new Set();
  const chCounts = new Map();

  if (area) {
    const fetchLimit = Math.min(120, limit * 2);
    const whereParts = ['category_slug = ?', ...durClauses];
    const params = [area, ...durParams, fetchLimit + 1, offset];
    const rows = db.prepare(`
      SELECT * FROM videos
      WHERE ${whereParts.join(' AND ')}
      ORDER BY quality DESC
      LIMIT ? OFFSET ?
    `).all(...params);

    let hasMore = false;
    for (const row of rows) {
      if (seenSet.has(row.id) || seenRowIds.has(row.id)) continue;
      const ch = row.channel_id || row.channel;
      const count = chCounts.get(ch) || 0;
      if (count < maxPerChannel) {
        chCounts.set(ch, count + 1);
        if (items.length < limit) {
          seenRowIds.add(row.id);
          items.push(row);
        } else {
          hasMore = true;
          break;
        }
      }
    }
    if (!hasMore && rows.length > fetchLimit) hasMore = true;

    return {
      items,
      total: items.length,
      page,
      limit,
      hasMore,
    };
  }

  // Home Discovery Feed: indexed per-category round-robin using idx_v_cat_qual
  const allCats = getCategories().map(c => c.slug).filter(slug => slug && !safeMutes.has(slug));
  const safeBoosts = (Array.isArray(boosts) && boosts.length > 0) ? boosts.slice(0, 12) : [];
  const boostedSet = new Set(safeBoosts.filter(b => !safeMutes.has(b)));
  const safeDiv = Number.isFinite(diversity) ? Math.min(0.7, Math.max(0.1, diversity)) : 0.35;

  const preferredCats = allCats.filter(s => boostedSet.has(s));
  const otherCats = allCats.filter(s => !boostedSet.has(s));
  const allocations = [];
  if (preferredCats.length > 0) {
    const perPreferred = safeDiv <= 0.25 ? 5 : safeDiv <= 0.5 ? 4 : 3;
    const pickedPref = preferredCats.slice(0, 6);
    let used = 0;
    for (const slug of pickedPref) {
      allocations.push({ slug, count: perPreferred });
      used += perPreferred;
    }
    const rem = Math.max(0, limit - used);
    const otherLim = Math.min(otherCats.length, Math.max(0, 18 - pickedPref.length), Math.ceil(rem / 2));
    for (let i = 0; i < otherLim; i++) {
      allocations.push({ slug: otherCats[i], count: 2 });
    }
  } else {
    for (const slug of allCats.slice(0, 18)) {
      allocations.push({ slug, count: 2 });
    }
  }

  for (const { slug, count } of allocations) {
    const catOffset = (page - 1) * count;
    const whereParts = ['category_slug = ?', ...durClauses];
    const catParams = [slug, ...durParams, count * 3, catOffset];
    const rows = db.prepare(`
      SELECT * FROM videos
      WHERE ${whereParts.join(' AND ')}
      ORDER BY quality DESC
      LIMIT ? OFFSET ?
    `).all(...catParams);

    let addedForCat = 0;
    for (const row of rows) {
      if (addedForCat >= count || items.length >= limit) break;
      if (seenSet.has(row.id) || seenRowIds.has(row.id)) continue;
      if (creatorExcludeSet.has(row.channel)) continue;
      const ch = row.channel_id || row.channel;
      const c = chCounts.get(ch) || 0;
      if (c >= maxPerChannel) continue;
      chCounts.set(ch, c + 1);
      seenRowIds.add(row.id);
      items.push(row);
      addedForCat++;
    }
  }

  return {
    items,
    total: 184803,
    page,
    limit,
    hasMore: items.length >= 18,
  };
}
