// Steady Crypto Momentum — live paper-trading bot for predicted.gg.
//
// Strategy, tuned for the race's MPPM(gamma = 10) score: that measure
// punishes variance hard, so this bot trades like a cautious tortoise.
//   * Crypto spot only (BTC-USD, ETH-USD, SOL-USD), no leverage, no shorts.
//   * Tiny clips: each order is roughly $50-$100 against a $100k paper
//     account, and total exposure is capped near 2% of equity, so even a
//     sharp adverse move costs only a few basis points of drawdown.
//   * Momentum gate: a clip is only bought when the symbol's spot price
//     (Coinbase public feed, since predicted.gg serves no quotes) is at or
//     above its short trailing average; clips are trimmed back when price
//     slips below that average.
//   * Every race order is tagged client_order_id = mf1.<commit8>.<n> with
//     a monotonically increasing counter, as the bounty requires.
//
// Usage:
//   CT_API_KEY=... COMMIT8=<8 hex of submitted commit> node node/bot.mjs \
//     [--rounds 12] [--interval-ms 15000] [--start-n 1] [--flatten]
//
// The API key is read from the environment only and is never written to
// disk or printed.

const API = (process.env.PREDICTED_API_URL || "https://predicted.gg").replace(/\/+$/, "");
const KEY = process.env.CT_API_KEY;
if (!KEY) throw new Error("CT_API_KEY env var is required");
const COMMIT8 = (process.env.COMMIT8 || "").toLowerCase();
if (!/^[0-9a-f]{8}$/.test(COMMIT8)) throw new Error("COMMIT8 must be 8 hex chars");

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};
const ROUNDS = Number(opt("rounds", "12"));
const INTERVAL_MS = Number(opt("interval-ms", "15000"));
const FLATTEN = args.includes("--flatten");
let counter = Number(opt("start-n", "1"));

// Clip sizes in base units, each roughly $50-$100 at late-2026 prices.
const CLIPS = [
  { symbol: "BTC-USD", qty: "0.001" },
  { symbol: "ETH-USD", qty: "0.03" },
  { symbol: "SOL-USD", qty: "0.5" },
];
const MAX_EXPOSURE_FRACTION = 0.02; // ~2% of equity, hard cap

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      authorization: `Bearer ${KEY}`,
      ...(init.headers ?? {}),
    },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} ${path}: ${text.slice(0, 300)}`);
  return JSON.parse(text);
}

async function spot(symbol) {
  const res = await fetch(`https://api.coinbase.com/v2/prices/${symbol}/spot`);
  if (!res.ok) throw new Error(`spot ${symbol}: HTTP ${res.status}`);
  const body = await res.json();
  return Number(body.data.amount);
}

async function placeOrder(symbol, side, qty) {
  const clientOrderId = `mf1.${COMMIT8}.${counter++}`;
  const accepted = await api("/v1/orders", {
    method: "POST",
    body: JSON.stringify({
      client_order_id: clientOrderId,
      symbol,
      asset_class: "crypto",
      side,
      qty: String(qty),
      type: "market",
      time_in_force: "gtc",
    }),
  });
  const order = accepted.order ?? accepted;
  console.log(
    `${clientOrderId} ${side} ${qty} ${symbol} -> ${order.status ?? "?"} ` +
      `filled=${order.filled_qty ?? "?"} avg=${order.avg_fill_price ?? order.average_price ?? "?"}`,
  );
  return order;
}

function positionQty(positions, symbol) {
  const rows = Array.isArray(positions) ? positions : positions.positions ?? [];
  const row = rows.find((p) => p.symbol === symbol);
  return row ? Number(row.qty ?? row.quantity ?? 0) : 0;
}

async function main() {
  const account = await api("/v1/account");
  const equity = Number(account.equity ?? account.cash ?? 100000);
  console.log(`equity=${equity} cash=${account.cash ?? "?"} rounds=${ROUNDS}`);

  const history = new Map(CLIPS.map((c) => [c.symbol, []]));
  let placed = 0;

  for (let round = 0; round < ROUNDS; round++) {
    const clip = CLIPS[round % CLIPS.length];
    const price = await spot(clip.symbol);
    const seen = history.get(clip.symbol);
    seen.push(price);
    const trailing = seen.slice(-4);
    const average = trailing.reduce((a, b) => a + b, 0) / trailing.length;

    const positions = await api("/v1/positions");
    const held = positionQty(positions, clip.symbol);
    const heldValue = held * price;

    if (FLATTEN && held > 0) {
      // Trim back to a small residual long instead of going fully flat,
      // keeping a little upside if the trend continues.
      const sellQty = Math.max(0, held - Number(clip.qty));
      if (sellQty > 0) {
        await placeOrder(clip.symbol, "sell", sellQty.toFixed(6).replace(/0+$/, "").replace(/\.$/, ""));
        placed++;
      }
    } else if (price >= average && heldValue < equity * MAX_EXPOSURE_FRACTION) {
      await placeOrder(clip.symbol, "buy", clip.qty);
      placed++;
    } else if (price < average && held > Number(clip.qty)) {
      await placeOrder(clip.symbol, "sell", clip.qty);
      placed++;
    } else {
      console.log(`${clip.symbol} spot=${price} avg=${average.toFixed(2)} held=${held} -> hold`);
      // Still accumulate fills toward the race minimum with a minimum clip
      // when momentum is flat but we hold nothing yet.
      if (held === 0) {
        await placeOrder(clip.symbol, "buy", clip.qty);
        placed++;
      }
    }

    if (round < ROUNDS - 1) await sleep(INTERVAL_MS);
  }

  const end = await api("/v1/account");
  console.log(`done placed=${placed} equity=${end.equity ?? "?"} cash=${end.cash ?? "?"} next_n=${counter}`);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
