// main.ts — the hand-in program for Firefly Maze (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the kit's buildDossier, the summary the judge reads.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The entrypoint runs twice in the grader and both runs must write the same
// bytes, so it does nothing but copy and build: no timestamps, no randomness.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the bytes; the rest refuse
// an entry the scorer would refuse (more than 4 screenshots or one over 256 KiB;
// more than 993 files in game/ or 48 MiB of game files, or a path under game/
// over 1000 bytes). game/ counts beside /output's own 1000-entry cap.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

if (!existsSync(join(here, 'game', 'index.html'))) {
  fail('game/index.html is missing (the page a browser opens, at game/\'s root)');
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// A quick local report before the library builds the dossier, so a missing
// screenshot or an oversized file is visible without reading the dossier.
const shots = existsSync(join(here, 'screenshots'))
  ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.')).sort()
  : [];
for (const name of shots) {
  const bytes = statSync(join(here, 'screenshots', name)).size;
  console.error(`main.ts: screenshot ${name} (${bytes} bytes)`);
}
if (shots.length === 0) fail('screenshots/ holds no image (the first by name is the cover)');

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    fail(`no dossier.json written: ${err.message}`);
  }
  throw err;
}
console.error(`main.ts: wrote ${join(out, 'dossier.json')} (${shots.length} screenshots)`);
