// scripts/probe_shorts.mjs
//
// Probes YouTube /shorts/<id> for local DB candidates (0 D1 reads).
// Caches exact 200 -> "short", 302/303 to /watch -> "video".
// Never caches 429, consent redirects, or network errors; backs off cleanly.
//
// Usage: node scripts/probe_shorts.mjs [--phase 1|2] [--concurrency 6] [--limit N]

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const ROOT = path.resolve(import.meta.dirname, '..');
const DB_PATH = path.join(ROOT, 'data', 'healtube.db');
const KNOWN_PATH = path.join(ROOT, 'data', 'shorts_ids.json');
const CACHE_PATH = path.join(ROOT, 'data', 'shorts_probe_cache.json');

const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const PHASE = Number(opt('phase', '1'));
const CONCURRENCY = Number(opt('concurrency', '6'));
const LIMIT = Number(opt('limit', '0'));

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function loadKnownShorts() {
  const known = new Set();
  if (!fs.existsSync(KNOWN_PATH)) return known;
  const raw = JSON.parse(fs.readFileSync(KNOWN_PATH, 'utf8'));
  for (const ch of Object.values(raw.channels || {})) {
    if (Array.isArray(ch)) ch.forEach((id) => known.add(id));
    else if (ch && Array.isArray(ch.ids)) ch.ids.forEach((id) => known.add(id));
  }
  return known;
}

function loadCache() {
  if (!fs.existsSync(CACHE_PATH)) return {};
  return JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
}

function saveCache(cache) {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

async function probeId(id) {
  const url = `https://www.youtube.com/shorts/${id}`;
  const res = await fetch(url, {
    method: 'HEAD',
    redirect: 'manual',
    headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' },
  });
  if (res.status === 200) return { result: 'short', status: 200 };
  if (res.status === 302 || res.status === 303) {
    const loc = res.headers.get('location') || '';
    if (loc.includes('/watch')) return { result: 'video', status: res.status };
    return { result: 'backoff', status: res.status, loc };
  }
  return { result: 'backoff', status: res.status };
}

const known = loadKnownShorts();
const cache = loadCache();
const db = new DatabaseSync(DB_PATH, { open: true, readOnly: true });

const where =
  PHASE === 1
    ? '(duration IS NULL OR duration = 0)'
    : "(duration > 0 AND duration <= 180 AND published >= '2024-10-15')";

const rows = db.prepare(`SELECT id FROM videos WHERE ${where}`).all();
db.close();

let queue = rows.map((r) => r.id).filter((id) => !known.has(id) && !cache[id]);
if (LIMIT > 0) queue = queue.slice(0, LIMIT);

console.log(`Phase ${PHASE}: ${queue.length} candidates to probe (already cached: ${Object.keys(cache).length})`);

let idx = 0;
let shorts = 0;
let videos = 0;
let errors = 0;
let backoffMs = 0;
let processed = 0;

process.on('SIGINT', () => {
  saveCache(cache);
  console.log('\nSaved cache on interrupt.');
  process.exit(0);
});

async function worker() {
  while (true) {
    if (backoffMs > 0) await sleep(backoffMs);
    const i = idx++;
    if (i >= queue.length) break;
    const id = queue[i];
    try {
      const r = await probeId(id);
      if (r.result === 'short') {
        cache[id] = 'short';
        shorts++;
        backoffMs = Math.max(0, backoffMs - 200);
      } else if (r.result === 'video') {
        cache[id] = 'video';
        videos++;
        backoffMs = Math.max(0, backoffMs - 200);
      } else {
        errors++;
        backoffMs = backoffMs ? Math.min(backoffMs * 2, 15000) : 2000;
        if (errors <= 5 || errors % 20 === 0) {
          console.log(`[backoff ${backoffMs}ms] id=${id} status=${r.status} loc=${r.loc || ''}`);
        }
      }
    } catch (err) {
      errors++;
      backoffMs = backoffMs ? Math.min(backoffMs * 2, 15000) : 2000;
      if (errors <= 5 || errors % 20 === 0) {
        console.log(`[backoff ${backoffMs}ms] id=${id} err=${err.message}`);
      }
    }
    processed++;
    if (processed % 50 === 0) {
      saveCache(cache);
      console.log(`Progress: ${processed}/${queue.length} | shorts=${shorts} videos=${videos} errors=${errors}`);
    }
    await sleep(100);
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
saveCache(cache);
console.log(`Done! Probed=${processed} | shorts=${shorts} videos=${videos} errors=${errors}`);
