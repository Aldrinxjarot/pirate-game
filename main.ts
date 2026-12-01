// Saltwake — the hand-in. Copies game/ and screenshots/ into the output
// directory and writes the dossier the gate expects, built with the
// kit's own library from the files as they land.
//
// The output directory is never removed: on the grader it is a mount
// whose parent cannot be written, so only its contents are cleared.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  chmodSync,
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoDir: string = dirname(fileURLToPath(import.meta.url));
const outputDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// A copied tree can carry read-only modes; make a path writable so it
// can be cleared or replaced on the next run.
function makeWritable(path: string): void {
  let stat;
  try {
    stat = statSync(path);
  } catch {
    return;
  }
  try {
    chmodSync(path, stat.isDirectory() ? 0o755 : 0o644);
  } catch {
    // Best effort: the removal below reports any real failure.
  }
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) makeWritable(join(path, name));
  }
}

function clearContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    try {
      rmSync(path, { recursive: true, force: true });
    } catch {
      makeWritable(path);
      rmSync(path, { recursive: true, force: true });
    }
  }
}

function copyTree(from: string, to: string): void {
  cpSync(from, to, { recursive: true });
  makeWritable(to);
}

clearContents(outputDir);
copyTree(join(repoDir, 'game'), join(outputDir, 'game'));
copyTree(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'));

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

// A one-line summary for whoever reads the run log: what was handed in,
// and the dossier's size beside its 1.5 MiB cap.
function countFiles(dir: string): number {
  let count = 0;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    count += statSync(path).isDirectory() ? countFiles(path) : 1;
  }
  return count;
}
const gameFiles = countFiles(join(outputDir, 'game'));
const shotFiles = countFiles(join(outputDir, 'screenshots'));
console.log(
  'saltwake: handed in ' + gameFiles + ' game files and ' + shotFiles +
  ' screenshots; dossier.json is ' + dossier.length + ' bytes',
);
