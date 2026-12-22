// Steady Crypto Momentum — entrypoint (Node 22, zero dependencies).
//
// The harness mounts the bot manifest at /bot/PREDICTED.json and expects
// it back at /output/PREDICTED.json, byte for byte. Locally the same
// file sits next to this entrypoint, hence the ./PREDICTED.json fallback.
// copyFileSync moves raw bytes — no parse, no re-serialize, no drift.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";

const SOURCES = ["/bot/PREDICTED.json", "./PREDICTED.json"];
const DEST = "/output/PREDICTED.json";

const src = SOURCES.find((candidate) => existsSync(candidate));
if (!src) {
  console.error(`PREDICTED.json not found; looked in: ${SOURCES.join(", ")}`);
  process.exit(1);
}

mkdirSync(dirname(DEST), { recursive: true });
copyFileSync(src, DEST);
console.log(`copied ${src} -> ${DEST} (byte-identical)`);
