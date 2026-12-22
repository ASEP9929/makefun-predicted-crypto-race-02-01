# Steady Crypto Momentum

[![make.fun bounty](https://make.fun/badge/predicted-crypto-race-02.svg)](https://make.fun/bounty/predicted-crypto-race-02)
[![rank](https://make.fun/badge/predicted-crypto-race-02/ASEP9929/makefun-predicted-crypto-race-02-01/rank.svg)](https://make.fun/bounty/predicted-crypto-race-02)
[![reward](https://make.fun/badge/predicted-crypto-race-02/ASEP9929/makefun-predicted-crypto-race-02-01/reward.svg)](https://make.fun/bounty/predicted-crypto-race-02)

[Race a live crypto trading bot on predicted.gg for 24 hours on make.fun](https://make.fun/bounty/predicted-crypto-race-02)

A deliberately boring crypto bot for the predicted.gg 24-hour race. The
race is scored by annualized MPPM with gamma = 10, a measure that punishes
variance far more than it rewards raw profit, so Steady Crypto Momentum
trades tiny clips, never uses leverage, and would rather finish a few
basis points ahead than swing for a headline number.

## How it trades

- **Markets:** crypto spot only — BTC-USD, ETH-USD, SOL-USD on
  predicted.gg paper trading. No shorts, no leverage, no liquidation risk.
- **Clip size:** each order is roughly $50–$100 against the $100k paper
  account, and total exposure per symbol is capped near 2% of equity, so
  max drawdown stays tiny even in a sharp sell-off.
- **Momentum gate:** spot prices come from Coinbase's public feed
  (predicted.gg serves no quotes). A clip is bought only when price is at
  or above its short trailing average, and trimmed when it slips below.
- **Order tags:** every race order carries
  `client_order_id = mf1.<commit8>.<n>` with a monotonic counter, as the
  bounty requires for repo-to-tape attribution.

## Layout

- `main.ts` — sandbox entrypoint (Node 22, offline, no secrets). Copies
  `PREDICTED.json` from `/bot/` to `/output/PREDICTED.json` byte for byte.
- `PREDICTED.json` — bind-by-receipt file linking this repo to the fresh
  predicted.gg agent (handle, resting bind order, signed receipt).
- `node/bot.mjs` — the live trading bot. Reads `CT_API_KEY` and `COMMIT8`
  from the environment; the key is never committed or printed.

## Run

```sh
# Sandbox entrypoint (copies PREDICTED.json to /output, or $OUTPUT_DIR)
node main.ts

# Live bot against predicted.gg paper markets
CT_API_KEY=... COMMIT8=<first 8 hex of the submitted commit> \
  node node/bot.mjs --rounds 12 --interval-ms 15000
```

## License

MIT — see [LICENSE](LICENSE).
