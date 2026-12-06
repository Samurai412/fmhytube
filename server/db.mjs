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

export function updateVideoMetadata(id, { description, views, quality }) {
  const db = getDb();
  const v = getVideo(id);
  if (!v) return null;

  const newDesc = description != null ? description : v.description;
  const newViews = views != null ? views : v.views;
  const newQuality = quality != null ? quality : v.quality;

  db.prepare('UPDATE videos SET description = ?, views = ?, quality = ? WHERE id = ?').run(
    newDesc,
    newViews,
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

export function getFeed({ area = '', q = '', channel = '', page = 1, limit = 36, seen = [], mutes = [], boosts = [], diversity = 0.35, depth = 0.5, minDur = NaN, maxDur = NaN } = {}) {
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

    const rows = db.prepare(`
      SELECT v.*
      FROM videos_fts f
      JOIN videos v ON f.id = v.id
      WHERE videos_fts MATCH ?
      ${area ? 'AND v.category_slug = ?' : ''}
      ORDER BY bm25(videos_fts, 5.0, 3.0, 1.0), v.quality DESC
      LIMIT ? OFFSET ?
    `).all(...(area ? [cleanQ, area, limit, offset] : [cleanQ, limit, offset]));

    const countRow = db.prepare(`
      SELECT COUNT(*) as total
      FROM videos_fts f
      JOIN videos v ON f.id = v.id
      WHERE videos_fts MATCH ?
      ${area ? 'AND v.category_slug = ?' : ''}
    `).get(...(area ? [cleanQ, area] : [cleanQ]));

    return {
      items: rows,
      total: countRow.total,
      page,
      limit,
      hasMore: offset + rows.length < countRow.total,
    };
  }

  // Category or Home Feed with channel diversity & dynamic discovery
  const maxPerChannel = area ? 6 : 2;
  const whereClauses = [];
  const params = [];

  if (area) {
    whereClauses.push('category_slug = ?');
    params.push(area);
  } else if (mutes && mutes.length > 0) {
    const safeMutes = mutes.slice(0, 30);
    whereClauses.push(`category_slug NOT IN (${safeMutes.map(() => '?').join(',')})`);
    params.push(...safeMutes);
  }

  const effectiveMinDur = (!isNaN(minDur) && minDur > 0)
    ? minDur
    : (depth >= 0.7 ? Math.round(1500 + (depth - 0.7) * 4000) : NaN);
  const effectiveMaxDur = (!isNaN(maxDur) && maxDur > 0)
    ? maxDur
    : (depth <= 0.3 ? Math.round(1800 - (0.3 - depth) * 2000) : NaN);

  if (!isNaN(effectiveMinDur) && effectiveMinDur > 0) {
    whereClauses.push('duration >= ?');
    params.push(effectiveMinDur);
  }
  if (!isNaN(effectiveMaxDur) && effectiveMaxDur > 0) {
    whereClauses.push('duration <= ?');
    params.push(effectiveMaxDur);
  }

  if (seen && seen.length > 0) {
    const safeSeen = seen.slice(0, 120);
    whereClauses.push(`id NOT IN (${safeSeen.map(() => '?').join(',')})`);
    params.push(...safeSeen);
  }

  const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(' AND ')}` : '';

  const safeBoosts = (!area && boosts && boosts.length > 0) ? boosts.slice(0, 12) : [];
  const safeDiv = Number.isFinite(diversity) ? Math.min(0.7, Math.max(0.1, diversity)) : 0.35;
  const boostFactor = safeBoosts.length > 0 ? (1.0 + (0.8 - safeDiv) * 0.6) : 1.0;
  let orderExpr = '(quality * 0.65 + ((ABS(RANDOM()) % 1000) / 1000.0 * 0.35))';
  params.push(maxPerChannel);
  if (safeBoosts.length > 0) {
    orderExpr = `(CASE WHEN category_slug IN (${safeBoosts.map(() => '?').join(',')}) THEN ${boostFactor.toFixed(3)} ELSE 1.0 END) * ${orderExpr}`;
    params.push(...safeBoosts);
  }

  params.push(limit, offset);

  const sql = `
    WITH ranked_videos AS (
      SELECT *,
             ROW_NUMBER() OVER (
               PARTITION BY channel_id
               ORDER BY quality DESC, published DESC
             ) as ch_rank
      FROM videos
      ${whereSql}
    )
    SELECT * FROM ranked_videos
    WHERE ch_rank <= ?
    ORDER BY ${orderExpr} DESC
    LIMIT ? OFFSET ?
  `;

  const rows = db.prepare(sql).all(...params);

  // Total count
  const countParams = area ? [area] : [];
  const totalRow = db.prepare(`
    SELECT COUNT(*) as total FROM videos
    ${area ? 'WHERE category_slug = ?' : ''}
  `).get(...countParams);

  return {
    items: rows,
    total: totalRow.total,
    page,
    limit,
    hasMore: offset + rows.length < totalRow.total,
  };
}
