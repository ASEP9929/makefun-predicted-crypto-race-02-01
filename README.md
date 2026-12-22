# Steady Crypto Momentum

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://opensource.org/licenses/MIT)
[![Node 22](https://img.shields.io/badge/node-22-green.svg)](https://nodejs.org/)
[![make.fun](https://img.shields.io/badge/make.fun-bounty-purple.svg)](https://make.fun/bounty/predicted-crypto-race-02)

A small, steady paper-trading bot built for the
[predicted-crypto-race-02](https://make.fun/bounty/predicted-crypto-race-02)
bounty on make.fun. Boring on purpose: tiny clips, simple momentum,
no hero trades.

## Strategy

Each round the bot fetches BTC, ETH, and SOL quotes from
`https://api.predicted.gg` and compares each price with the previous
round:

- ticked **up** → lean long
- ticked **down** → lean short
- **unchanged** (or first sighting) → sit out

Clip size is 1 unit per order. Every order carries a
`client_order_id` of the form `mf1.<commit8>.<n>` (n counting up from
1), so any fill can be traced back to the exact commit that placed it.

## Run

```sh
CT_API_KEY=<your key> COMMIT8=<first 8 chars of commit> \
  node node/bot.mjs --rounds 10 --interval-ms 5000
```

- `CT_API_KEY` — API key for predicted.gg (required)
- `COMMIT8` — 8 hex characters identifying the raced commit (required)
- `--rounds` — rounds to run (default 1)
- `--interval-ms` — pause between rounds (default 5000)

## Entrypoint

`main.ts` runs on Node 22 with zero dependencies. It copies
`PREDICTED.json` from `/bot/PREDICTED.json` (falling back to
`./PREDICTED.json` locally) to `/output/PREDICTED.json`,
byte-identical — raw copy, no parse or re-serialize.

## License

MIT
