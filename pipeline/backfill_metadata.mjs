import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DB_PATH = path.join(ROOT, 'data', 'healtube.db');
const ENV_PATH = path.join(ROOT, '.env');
const BATCH_DIR = path.join(ROOT, 'batches_metadata');
const STATEMENTS_PER_FILE = 10000;
const BATCH_SIZE = 50;

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    sqlOnly: false,
    limit: null,
    concurrency: 8,
  };

  for (const arg of argv) {
    if (arg === '--dry-run') {
      opts.dryRun = true;
    } else if (arg === '--sql-only') {
      opts.sqlOnly = true;
    } else if (arg.startsWith('--limit=')) {
      const n = Number.parseInt(arg.slice('--limit='.length), 10);
      if (Number.isFinite(n) && n > 0) opts.limit = n;
    } else if (arg.startsWith('--concurrency=')) {
      const n = Number.parseInt(arg.slice('--concurrency='.length), 10);
      if (Number.isFinite(n)) opts.concurrency = Math.min(16, Math.max(1, n));
    }
  }
  return opts;
}

function loadApiKey() {
  if (process.env.YOUTUBE_API_KEY && process.env.YOUTUBE_API_KEY.trim()) {
    return process.env.YOUTUBE_API_KEY.trim();
  }
  if (fs.existsSync(ENV_PATH)) {
    const content = fs.readFileSync(ENV_PATH, 'utf-8');
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      if (key === 'YOUTUBE_API_KEY') {
        let val = line.slice(eqIdx + 1).trim();
        if (
          (val.startsWith('"') && val.endsWith('"')) ||
          (val.startsWith("'") && val.endsWith("'"))
        ) {
          val = val.slice(1, -1);
        }
        if (val.trim()) return val.trim();
      }
    }
  }
  return null;
}

function sqlEscape(str) {
  return String(str).replace(/'/g, "''");
}

function buildUpdateSql(id, published, views) {
  const sets = [];
  if (published && !String(published).startsWith('2026-11-02')) {
    sets.push(`published = '${sqlEscape(published)}'`);
  }
  if (Number.isFinite(views) && views >= 0) {
    sets.push(`views = ${Math.trunc(views)}`);
  }
  if (sets.length === 0) return null;
  return `UPDATE videos SET ${sets.join(', ')} WHERE id = '${sqlEscape(id)}';\n`;
}

class SqlBatchWriter {
  constructor(dir) {
    this.dir = dir;
    this.fileIndex = 0;
    this.stmtInFile = 0;
    this.totalStatements = 0;
    this.fd = null;
    this.files = [];
  }

  init({ append = false } = {}) {
    fs.mkdirSync(this.dir, { recursive: true });
    if (append) {
      const existing = fs
        .readdirSync(this.dir)
        .filter((f) => /^part_\d+\.sql$/.test(f))
        .sort();
      if (existing.length > 0) {
        const last = existing[existing.length - 1];
        const m = last.match(/^part_(\d+)\.sql$/);
        this.fileIndex = m ? Number.parseInt(m[1], 10) : existing.length;
        const lastPath = path.join(this.dir, last);
        const lines = fs.readFileSync(lastPath, 'utf-8').split('\n').filter(Boolean).length;
        if (lines < STATEMENTS_PER_FILE) {
          this.stmtInFile = lines;
          this.fd = fs.openSync(lastPath, 'a');
          this.files = existing;
          return;
        }
      }
    } else {
      for (const f of fs.readdirSync(this.dir)) {
        if (/^part_\d+\.sql$/.test(f)) {
          fs.unlinkSync(path.join(this.dir, f));
        }
      }
    }
  }

  _openNextFile() {
    if (this.fd !== null) {
      fs.closeSync(this.fd);
      this.fd = null;
    }
    this.fileIndex += 1;
    this.stmtInFile = 0;
    const filename = `part_${String(this.fileIndex).padStart(2, '0')}.sql`;
    const fullPath = path.join(this.dir, filename);
    this.fd = fs.openSync(fullPath, 'w');
    this.files.push(filename);
  }

  write(sql) {
    if (!sql) return;
    if (this.fd === null || this.stmtInFile >= STATEMENTS_PER_FILE) {
      this._openNextFile();
    }
    fs.writeSync(this.fd, sql);
    this.stmtInFile += 1;
    this.totalStatements += 1;
  }

  close() {
    if (this.fd !== null) {
      fs.closeSync(this.fd);
      this.fd = null;
    }
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchBatchWithRetry(ids, apiKey) {
  const url =
    `https://www.googleapis.com/youtube/v3/videos` +
    `?part=snippet,statistics` +
    `&fields=items(id,snippet/publishedAt,statistics/viewCount)` +
    `&id=${ids.map(encodeURIComponent).join(',')}` +
    `&key=${encodeURIComponent(apiKey)}`;

  const maxAttempts = 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        return { ok: true, items: Array.isArray(data.items) ? data.items : [] };
      }

      const bodyText = await res.text();
      let reason = '';
      try {
        const errJson = JSON.parse(bodyText);
        reason = errJson?.error?.errors?.[0]?.reason || errJson?.error?.message || '';
      } catch {
        reason = bodyText.slice(0, 200);
      }

      if (
        res.status === 400 &&
        (reason.includes('keyInvalid') || reason.toLowerCase().includes('api key not valid'))
      ) {
        return { ok: false, fatal: true, status: res.status, reason: `Invalid API key (${reason})` };
      }

      if (
        res.status === 403 &&
        (reason.includes('quotaExceeded') ||
          reason.includes('dailyLimitExceeded') ||
          reason.toLowerCase().includes('quota'))
      ) {
        return { ok: false, fatal: true, status: res.status, reason: `Quota exceeded (${reason})` };
      }

      if (res.status === 429 || res.status >= 500) {
        if (attempt < maxAttempts) {
          const delay = 500 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 250);
          await sleep(delay);
          continue;
        }
      }

      return { ok: false, fatal: false, status: res.status, reason };
    } catch (err) {
      if (attempt < maxAttempts) {
        const delay = 500 * Math.pow(2, attempt - 1);
        await sleep(delay);
        continue;
      }
      return { ok: false, fatal: false, status: 0, reason: err.message };
    }
  }
  return { ok: false, fatal: false, status: 0, reason: 'Max retries exceeded' };
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '0s';
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (m === 0) return `${rem}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  if (h === 0) return `${m}m ${rem}s`;
  return `${h}h ${remM}m ${rem}s`;
}

function printD1Instructions(writer) {
  if (writer.totalStatements === 0) return;
  console.log(`\nGenerated ${writer.totalStatements.toLocaleString()} SQL UPDATE statements in ${BATCH_DIR}`);
  console.log('To apply these updates to Cloudflare D1 (suntube-db), run in PowerShell:');
  console.log(
    '  Get-ChildItem batches_metadata\\part_*.sql | Sort-Object Name | ForEach-Object { npx wrangler d1 execute suntube-db --remote --file $_.FullName }'
  );
}

async function runSqlOnly(db) {
  console.log('Regenerating batches_metadata/part_*.sql from non-synthetic rows in SQLite...');
  const rows = db
    .prepare(
      `SELECT id, published, views FROM videos
       WHERE (published IS NOT NULL AND published != '' AND substr(published, 1, 10) != '2026-11-02')
          OR (views IS NOT NULL AND views NOT IN (0, 250000, 500000))`
    )
    .all();

  const writer = new SqlBatchWriter(BATCH_DIR);
  writer.init({ append: false });
  for (const row of rows) {
    const views =
      row.views != null && ![0, 250000, 500000].includes(Number(row.views))
        ? Number(row.views)
        : NaN;
    const sql = buildUpdateSql(row.id, row.published, views);
    writer.write(sql);
  }
  writer.close();
  console.log(`Exported ${writer.totalStatements.toLocaleString()} statements.`);
  printD1Instructions(writer);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(DB_PATH)) {
    console.error(`Database not found at ${DB_PATH}`);
    process.exit(1);
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');

  if (opts.sqlOnly) {
    await runSqlOnly(db);
    db.close();
    return;
  }

  const targetSql = `
    SELECT id FROM videos
    WHERE substr(published, 1, 10) = '2026-11-02'
       OR published IS NULL OR published = ''
       OR views IS NULL OR views IN (0, 250000, 500000)
  `;
  const allTargetRows = db.prepare(targetSql).all();
  const totalNeeding = allTargetRows.length;

  if (opts.dryRun) {
    console.log(`Videos needing metadata backfill: ${totalNeeding.toLocaleString()}`);
    console.log(`Estimated YouTube API v3 quota units (50 IDs/call): ${Math.ceil(totalNeeding / BATCH_SIZE).toLocaleString()}`);
    db.close();
    return;
  }

  const apiKey = loadApiKey();
  if (!apiKey) {
    console.error('Missing YOUTUBE_API_KEY.');
    console.error('Set it in your PowerShell session:');
    console.error('  $env:YOUTUBE_API_KEY = "your_api_key_here"');
    console.error(`Or add YOUTUBE_API_KEY=your_api_key_here to ${ENV_PATH}`);
    db.close();
    process.exit(1);
  }

  const targetIds = opts.limit ? allTargetRows.slice(0, opts.limit).map((r) => r.id) : allTargetRows.map((r) => r.id);
  if (targetIds.length === 0) {
    console.log('All videos already have non-synthetic metadata. Nothing to backfill.');
    db.close();
    return;
  }

  const batches = [];
  for (let i = 0; i < targetIds.length; i += BATCH_SIZE) {
    batches.push(targetIds.slice(i, i + BATCH_SIZE));
  }

  console.log(
    `Starting backfill for ${targetIds.length.toLocaleString()} videos (${batches.length.toLocaleString()} API batches, concurrency=${opts.concurrency})...`
  );

  const updateStmt = db.prepare(
    `UPDATE videos
     SET published = COALESCE(?, published),
         views = CASE WHEN ? IS NOT NULL THEN ? ELSE views END
     WHERE id = ?`
  );

  const writer = new SqlBatchWriter(BATCH_DIR);
  writer.init({ append: true });

  const startTime = Date.now();
  let nextBatchIdx = 0;
  let completedBatches = 0;
  let updatedCount = 0;
  let skippedUnavailable = 0;
  let errorBatches = 0;
  let fatalError = null;

  async function worker() {
    while (true) {
      if (fatalError) return;
      const myIdx = nextBatchIdx++;
      if (myIdx >= batches.length) return;

      const batchIds = batches[myIdx];
      const result = await fetchBatchWithRetry(batchIds, apiKey);

      if (!result.ok) {
        if (result.fatal) {
          fatalError = result;
          return;
        }
        errorBatches += 1;
        console.warn(`Batch ${myIdx + 1}/${batches.length} failed (${result.status}): ${result.reason}`);
        completedBatches += 1;
        continue;
      }

      const returnedMap = new Map();
      for (const item of result.items) {
        if (!item?.id) continue;
        const published = item.snippet?.publishedAt || null;
        const rawViewCount = item.statistics?.viewCount;
        const views = rawViewCount !== undefined && rawViewCount !== null ? Number(rawViewCount) : NaN;
        returnedMap.set(item.id, {
          published,
          views: Number.isFinite(views) && views >= 0 ? Math.trunc(views) : null,
        });
      }

      db.exec('BEGIN');
      try {
        for (const id of batchIds) {
          const meta = returnedMap.get(id);
          if (!meta) {
            skippedUnavailable += 1;
            continue;
          }
          updateStmt.run(meta.published, meta.views, meta.views, id);
          const sql = buildUpdateSql(id, meta.published, meta.views ?? NaN);
          writer.write(sql);
          updatedCount += 1;
        }
        db.exec('COMMIT');
      } catch (dbErr) {
        db.exec('ROLLBACK');
        throw dbErr;
      }

      completedBatches += 1;
      if (completedBatches % 20 === 0 || completedBatches === batches.length) {
        const elapsedSec = (Date.now() - startTime) / 1000;
        const rate = completedBatches / Math.max(0.1, elapsedSec);
        const etaSec = (batches.length - completedBatches) / Math.max(0.01, rate);
        console.log(
          `[${completedBatches}/${batches.length}] updated=${updatedCount.toLocaleString()} unavailable=${skippedUnavailable.toLocaleString()} elapsed=${formatDuration(elapsedSec)} eta=${formatDuration(etaSec)}`
        );
      }
    }
  }

  const workers = Array.from({ length: opts.concurrency }, () => worker());
  await Promise.all(workers);

  writer.close();
  const remaining = db.prepare(targetSql).all().length;
  db.close();

  console.log('\n=== Backfill Summary ===');
  console.log(`Updated:             ${updatedCount.toLocaleString()}`);
  console.log(`Unavailable/Private: ${skippedUnavailable.toLocaleString()}`);
  console.log(`Failed batches:      ${errorBatches.toLocaleString()}`);
  console.log(`Remaining synthetic: ${remaining.toLocaleString()}`);

  if (fatalError) {
    console.error(`\nStopped early due to API error (${fatalError.status}): ${fatalError.reason}`);
    console.error('Completed updates were saved. Re-run the script later to resume from remaining rows.');
    printD1Instructions(writer);
    process.exit(1);
  }

  printD1Instructions(writer);
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
