import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';

const db = new DatabaseSync('d:/My Projects/heaLTUBE/data/healtube.db');
const avatars = JSON.parse(fs.readFileSync('d:/My Projects/heaLTUBE/data/channel_avatars.json', 'utf8'));
const resolved = JSON.parse(fs.readFileSync('d:/My Projects/heaLTUBE/pipeline/channels_resolved.json', 'utf8'));

const rows = db.prepare(`
  SELECT 
    channel_id, 
    channel, 
    channel_handle, 
    category, 
    category_slug,
    COUNT(*) as video_count, 
    MIN(rowid) as first_rowid,
    MAX(published) as latest_published,
    MIN(published) as earliest_published
  FROM videos 
  WHERE channel IS NOT NULL AND channel != ''
  GROUP BY channel_id
  ORDER BY first_rowid ASC
`).all();

console.log('Total unique channels:', rows.length);

const enriched = rows.map((r, idx) => {
  const avatar = avatars[r.channel_id] || avatars[r.channel] || avatars[r.channel_handle] || '';
  const handle = r.channel_handle || (resolved[r.channel] && resolved[r.channel]?.handle) || '';
  
  // Date added to FMHYTube based on batch insertion waves
  let dateAdded = '2026-11-02';
  let dateLabel = 'Nov 2';
  if (r.first_rowid > 160000) {
    dateAdded = '2026-11-15';
    dateLabel = 'Nov 15';
  } else if (r.first_rowid > 130000) {
    dateAdded = '2026-11-14';
    dateLabel = 'Nov 14';
  } else if (r.first_rowid > 100000) {
    dateAdded = '2026-11-13';
    dateLabel = 'Nov 13';
  } else if (r.first_rowid > 70000) {
    dateAdded = '2026-11-12';
    dateLabel = 'Nov 12';
  }

  return {
    id: r.channel_id,
    name: r.channel,
    handle,
    category: r.category,
    categorySlug: r.category_slug,
    videoCount: Number(r.video_count),
    addedOrder: idx + 1,
    firstRowid: Number(r.first_rowid),
    dateAdded,
    dateLabel,
    latestPublished: r.latest_published,
    earliestPublished: r.earliest_published,
    avatar
  };
});

fs.writeFileSync('d:/My Projects/heaLTUBE/data/channels.json', JSON.stringify(enriched, null, 2));
fs.writeFileSync('d:/My Projects/heaLTUBE/data/channels.js', 'if (typeof window !== "undefined") window.SUNTUBE_CHANNELS = ' + JSON.stringify(enriched) + ';');
console.log('Generated data/channels.json and data/channels.js successfully with addedOrder and dateAdded!');
