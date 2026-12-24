// THE TIDE-WRITER — submission entrypoint (Node 22, standard library only).
// The playable game is the plain static folder `game/` beside this file: an offline
// dusk-harbor open world drawn in Canvas 2D with synthesized WebAudio, no network,
// no build step and no external assets. This script copies `game/` and the four
// real-render screenshots in `screenshots/` into the output directory and writes
// `dossier.json` using the kit's unchanged vendored `buildDossier` library.
//
// Local preview: `node serve.ts` then http://localhost:8080
// Hand-in check: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const GAME_TITLE = 'THE TIDE-WRITER — A Dusk Harbor of Seven Letters';
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntries(destination) {
  mkdirSync(destination, { recursive: true });
  cpSync(join(HERE, 'game'), join(destination, 'game'), { recursive: true });
  mkdirSync(join(destination, 'screenshots'), { recursive: true });
  if (existsSync(join(HERE, 'screenshots'))) {
    cpSync(join(HERE, 'screenshots'), join(destination, 'screenshots'), { recursive: true });
  }
}

function summarize(dossierText) {
  const parsed = JSON.parse(Buffer.from(dossierText, 'utf8'));
  const sourceHeadings = parsed.text.match(/^### game\/\S+ \(\d+ lines, \d+ bytes\)$/gm) ?? [];
  return `${GAME_TITLE}: wrote dossier.json (${dossierText.length} bytes, ${parsed.images.length} screenshots, ${sourceHeadings.length} source files)`;
}

function main() {
  copyEntries(OUT_DIR);
  let dossierText;
  try {
    dossierText = buildDossier(OUT_DIR, CAPS);
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(`main.ts: buildDossier refused this entry: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  const dossierPath = join(OUT_DIR, 'dossier.json');
  writeFileSync(dossierPath, dossierText);
  console.log(summarize(dossierText));
}

main();
