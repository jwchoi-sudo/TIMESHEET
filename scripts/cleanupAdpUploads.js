#!/usr/bin/env node
/**
 * Remove ADP upload files older than a retention window.
 * MVP uses in-memory uploads unless ADP_UPLOAD_DIR is configured; then point this script there.
 *
 * Usage:
 *   ADP_UPLOAD_DIR=/path/to/uploads node scripts/cleanupAdpUploads.js --dry-run
 *   ADP_UPLOAD_DIR=/path/to/uploads node scripts/cleanupAdpUploads.js --execute
 *
 * Options:
 *   --dry-run     List candidates only (default if --execute is omitted)
 *   --execute     Delete files past max age
 *   --max-age-days N   Retention in days (default: env ADP_UPLOAD_MAX_AGE_DAYS or 7)
 */

const fs = require('fs').promises;
const path = require('path');

function parseArgs(argv) {
  const execute = argv.includes('--execute');
  const dryRun = argv.includes('--dry-run') || !execute;
  let maxAgeDays = Number(process.env.ADP_UPLOAD_MAX_AGE_DAYS) || 7;
  const idx = argv.indexOf('--max-age-days');
  if (idx !== -1 && argv[idx + 1]) {
    maxAgeDays = Number(argv[idx + 1]);
  }
  if (!Number.isFinite(maxAgeDays) || maxAgeDays < 0) {
    maxAgeDays = 7;
  }
  return { execute, dryRun, maxAgeDays };
}

async function main() {
  const uploadDir = process.env.ADP_UPLOAD_DIR;
  const { execute, dryRun, maxAgeDays } = parseArgs(process.argv.slice(2));

  if (!uploadDir) {
    console.log(
      'ADP_UPLOAD_DIR is not set. Current MVP stores upload metadata only (no on-disk temp dir). Nothing to clean.'
    );
    process.exit(0);
  }

  const resolved = path.resolve(uploadDir);
  let stat;
  try {
    stat = await fs.stat(resolved);
  } catch (err) {
    console.error(`Cannot read ADP_UPLOAD_DIR: ${resolved}`, err.message);
    process.exit(1);
  }
  if (!stat.isDirectory()) {
    console.error(`ADP_UPLOAD_DIR is not a directory: ${resolved}`);
    process.exit(1);
  }

  const cutoff = Date.now() - maxAgeDays * 24 * 60 * 60 * 1000;
  const entries = await fs.readdir(resolved, { withFileTypes: true });
  const candidates = [];

  for (const ent of entries) {
    if (!ent.isFile()) continue;
    const full = path.join(resolved, ent.name);
    try {
      const s = await fs.stat(full);
      if (s.mtimeMs < cutoff) {
        candidates.push({ full, mtime: s.mtime });
      }
    } catch {
      // skip unreadable
    }
  }

  console.log(
    `ADP upload cleanup: dir=${resolved} maxAgeDays=${maxAgeDays} candidates=${candidates.length} mode=${dryRun ? 'dry-run' : 'execute'}`
  );

  for (const { full, mtime } of candidates) {
    if (dryRun) {
      console.log(`  would delete: ${full} (mtime=${mtime.toISOString()})`);
    } else {
      await fs.unlink(full);
      console.log(`  deleted: ${full}`);
    }
  }

  if (candidates.length === 0) {
    console.log('No files past retention window.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
