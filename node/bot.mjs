#!/usr/bin/env node
// Steady Crypto Momentum — paper-trading bot for predicted.gg.
//
// Strategy, deliberately boring: each round, fetch BTC / ETH / SOL
// quotes; if a market ticked up since the previous round lean long,
// if it ticked down lean short, if it did not move sit out. Clip size
// stays tiny (1 unit) so a bad streak is a bruise, not a blow-up.
//
// Config via environment:
//   CT_API_KEY  API key for https://api.predicted.gg (required)
//   COMMIT8     first 8 hex chars of the commit being raced (required)
// Flags:
//   --rounds N        rounds to run      (default 1)
//   --interval-ms MS  pause between them (default 5000)
//
// Every order is tagged client_order_id = mf1.<commit8>.<n> with n
// counting up from 1, so any fill traces back to this exact commit.

const BASE = "https://api.predicted.gg";
const USER_AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const MARKETS = ["BTC", "ETH", "SOL"];
const CLIP = 1;

const argv = process.argv.slice(2);
function flag(name, fallback) {
  const at = argv.indexOf(name);
  const value = at >= 0 ? Number(argv[at + 1]) : NaN;
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}
const rounds = Math.max(1, Math.floor(flag("--rounds", 1)));
const intervalMs = flag("--interval-ms", 5000);

const apiKey = process.env.CT_API_KEY;
const commit8 = (process.env.COMMIT8 || "").toLowerCase();
if (!apiKey) {
  console.error("CT_API_KEY is required");
  process.exit(1);
}
if (!/^[0-9a-f]{8}$/.test(commit8)) {
  console.error("COMMIT8 must be exactly 8 hex characters");
  process.exit(1);
}

async function api(path, options = {}) {
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      "User-Agent": USER_AGENT,
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  if (!res.ok) {
    throw new Error(`${path} -> HTTP ${res.status}: ${JSON.stringify(body).slice(0, 300)}`);
  }
  return body;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Last seen price per market; first sighting only warms the book.
const lastPrice = new Map();
function momentumSide(market, price) {
  const prev = lastPrice.get(market);
  lastPrice.set(market, price);
  if (prev === undefined || price === prev) return null;
  return price > prev ? "long" : "short";
}

function priceOf(quote) {
  const raw = quote?.price ?? quote?.last ?? quote?.mark ?? quote?.data?.price;
  const price = Number(raw);
  return Number.isFinite(price) && price > 0 ? price : null;
}

let orderSeq = 0;
async function tradeRound(roundNo) {
  for (const market of MARKETS) {
    try {
      const quote = await api(`/v1/markets/${market}/quote`);
      const price = priceOf(quote);
      if (price === null) {
        console.log(`[r${roundNo}] ${market}: no usable price, skipping`);
        continue;
      }
      const side = momentumSide(market, price);
      console.log(`[r${roundNo}] ${market} @ ${price} -> ${side ?? "hold"}`);
      if (!side) continue;

      orderSeq += 1;
      const clientOrderId = `mf1.${commit8}.${orderSeq}`;
      const order = await api("/v1/orders", {
        method: "POST",
        body: JSON.stringify({
          market,
          side,
          size: CLIP,
          type: "market",
          client_order_id: clientOrderId,
        }),
      });
      console.log(`  order ${clientOrderId}: ${JSON.stringify(order).slice(0, 200)}`);
    } catch (err) {
      // One bad market must not kill the round.
      console.error(`[r${roundNo}] ${market}: ${err.message || err}`);
    }
  }
}

for (let roundNo = 1; roundNo <= rounds; roundNo++) {
  await tradeRound(roundNo);
  if (roundNo < rounds) await sleep(intervalMs);
}
console.log(`done: ${rounds} round(s), ${orderSeq} order(s) placed`);
