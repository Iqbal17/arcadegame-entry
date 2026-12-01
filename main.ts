// Ember Harvest — hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ next to /output (or
// $MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from vendor/makefun-game.ts, the kit's library, copied
// unchanged. Caps mirror the scorer's own limits so a local run refuses
// exactly what the gate would refuse, before anything is submitted.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { closeSync, lstatSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first problem it meets; list every problem we
  // can find ourselves so one run shows them all, then exit non-zero.
  for (const line of listDossierProblems(outputDir, caps)) console.error(line);
  console.error(`main.ts: buildDossier refused: ${err.message}`);
  process.exitCode = 1;
}

// ---- refusal reporting (own implementation) ----

// Walk a directory tree the way the dossier builder does and return one
// plain-English problem per line for everything over a cap or malformed.
function listDossierProblems(dir: string, limits: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (n: number) => n.toLocaleString('en-US');

  problems.push(...checkGameTree(join(dir, 'game'), limits, fmt));
  problems.push(...checkShots(join(dir, 'screenshots'), limits, fmt));
  return problems;
}

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

function readDir(path: string, label: string, problems: string[]) {
  try {
    return readdirSync(path, { withFileTypes: true });
  } catch {
    problems.push(`dossier: cannot read ${label}`);
    return [];
  }
}

function checkGameTree(gameDir: string, limits: DossierCaps, fmt: (n: number) => string): string[] {
  const problems: string[] = [];
  if (!isDir(gameDir)) {
    problems.push('dossier: game/ is missing or not a directory');
    return problems;
  }
  const maxEntries = limits.game_max_files ?? Infinity;
  const maxBytes = limits.game_max_bytes ?? Infinity;
  const maxPath = limits.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;

  let entries = 0;
  let totalBytes = 0;
  let indexBytes: number | null = null;
  const oversizedPaths: string[] = [];
  const queue: string[] = [''];
  while (queue.length > 0) {
    const rel = queue.pop()!;
    const abs = rel === '' ? gameDir : join(gameDir, rel);
    for (const entry of readDir(abs, `game/${rel}`, problems)) {
      const relPath = rel === '' ? entry.name : `${rel}/${entry.name}`;
      if (Buffer.byteLength(relPath) > maxPath) oversizedPaths.push(relPath);
      entries += 1;
      const st = lstatSync(join(gameDir, relPath));
      if (st.isDirectory()) queue.push(relPath);
      else if (st.isFile()) {
        totalBytes += st.size;
        if (relPath === 'index.html') indexBytes = st.size;
      } else {
        problems.push(`dossier: game/${relPath} is a link or special file, not a plain file`);
      }
    }
  }
  for (const p of oversizedPaths.slice(0, 5)) {
    problems.push(`dossier cap: game/${p} path is over ${fmt(maxPath)} bytes`);
  }
  if (oversizedPaths.length > 5) {
    problems.push(`dossier cap: ... and ${fmt(oversizedPaths.length - 5)} more over-long paths under game/`);
  }
  if (entries > maxEntries) {
    problems.push(`dossier cap: game/ holds ${fmt(entries)} entries (max ${fmt(maxEntries)})`);
  }
  if (totalBytes > maxBytes) {
    problems.push(`dossier cap: game/ files total ${fmt(totalBytes)} bytes (max ${fmt(maxBytes)})`);
  }
  if (indexBytes === null) problems.push('dossier: game/index.html is missing');
  else if (indexBytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`dossier cap: game/index.html is ${fmt(indexBytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
  }
  return problems;
}

function checkShots(shotsDir: string, limits: DossierCaps, fmt: (n: number) => string): string[] {
  const problems: string[] = [];
  if (!isDir(shotsDir)) {
    problems.push('dossier: screenshots/ is missing or not a directory');
    return problems;
  }
  const maxCount = Math.min(limits.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxBytes = Math.min(limits.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  const names = readDir(shotsDir, 'screenshots/', problems)
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (names.length === 0) problems.push('dossier: screenshots/ holds no image');
  if (names.length > maxCount) {
    problems.push(`dossier cap: screenshots/ holds ${fmt(names.length)} files (max ${fmt(maxCount)})`);
  }
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of names) {
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`dossier: screenshots/${name} has an invalid file name`);
    }
    const path = join(shotsDir, name);
    if (lstatSync(path).size > maxBytes) {
      problems.push(`dossier cap: screenshots/${name} is over ${fmt(maxBytes)} bytes`);
    }
    const head = Buffer.alloc(8);
    const fd = openSync(path, 'r');
    try {
      readSync(fd, head, 0, 8, 0);
    } finally {
      closeSync(fd);
    }
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) {
      problems.push(`dossier: screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return problems;
}
