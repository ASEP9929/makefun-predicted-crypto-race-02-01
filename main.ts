// Steady Crypto Momentum — sandbox entrypoint for predicted-crypto-race-02.
//
// The make.fun sandbox runs this file offline with no secrets. Its only job
// is to hand the bind-by-receipt file to the grader: copy PREDICTED.json
// from the repository root (/bot in the sandbox) into /output, byte for
// byte, so the signed predicted.gg receipt can be verified exactly as
// committed. All live trading happens outside the sandbox in node/bot.mjs.

import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));

// In the sandbox the repo is mounted at /bot; locally the file sits beside
// this entrypoint. Prefer the sandbox mount, fall back to the local copy.
const candidates = ["/bot/PREDICTED.json", join(here, "PREDICTED.json")];
const source = candidates.find((path) => existsSync(path));
if (!source) {
  throw new Error("PREDICTED.json not found next to main.ts or at /bot");
}

const outputDir = process.env.OUTPUT_DIR ?? "/output";
mkdirSync(outputDir, { recursive: true });
copyFileSync(source, join(outputDir, "PREDICTED.json"));
console.log(`copied ${source} -> ${join(outputDir, "PREDICTED.json")}`);
