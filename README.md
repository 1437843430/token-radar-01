# token-radar-01

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/1437843430/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/1437843430/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar (radar-2): which pre-token protocol is worth farming next, and what to do about it. It reads the sealed DefiLlama snapshot, ranks all 198 rankable pre-token protocols — the 40-protocol watchlist plus 158 early ones below the floor — by an implied value worked out from the snapshot's own figures, and hands in a dark, sortable, filterable dashboard with a detail view and a six-step farm plan for every protocol. Live-token protocols are listed apart at their market cap and never ranked.

The model, stated in the dashboard so a reader can argue with it: implied = TVL × category multiple × growth × maturity × chains × early. Category is a sector FDV/TVL prior (Dexs 0.34, Lending 0.32, curators and Yield 0.30, down to stablecoin wrappers 0.15). Growth clamps the 7-day TVL change to −50%…+150% at 0.45 weight. Maturity runs 0.55–1.00 over three years of tracking. Chains add 4% per extra chain to 20%. Early adds ×1.08 under 180 days old, ×1.04 under a year: a young protocol already holding TVL is the early signal this radar exists to catch. No protocol name is ever special-cased. Implied value is a model, not a promise, and never a prediction of whether or when a token launches.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input <snapshot.json>
```

`main.ts` (Node 22, standard library only) reads the snapshot, writes `board.json` (198 rows, every watchlist slug covered, farm steps of 20–600 characters each), writes the dashboard data as `data.js`, copies `dashboard/` and `screenshots/`, and writes `dossier.json` with the kit's `vendor/makefun-board.ts`. Open `out/dashboard/index.html` in a browser: search, filter by category or chain, watchlist-only, sort by implied value / TVL / growth / age, click any row for its model breakdown and farm plan.

---

<sub>Entered on [make.fun](https://make.fun/?ref=6yj4kajf&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
