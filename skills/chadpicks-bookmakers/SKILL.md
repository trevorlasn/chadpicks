---
name: chadpicks-bookmakers
description: Compare empirical frozen release-time odds across prediction markets and sportsbooks on ChadPicks (chadpicks.com) with no API key required.
---

# ChadPicks Bookmakers & Line Shopping

Use this skill to compare same-side frozen release prices recorded at pick publication across prediction markets and traditional sportsbooks (such as Polymarket, Kalshi, DraftKings, FanDuel, and BetMGM) on [ChadPicks](https://chadpicks.com). **No API key is required.**

## REST Endpoint

- `GET https://chadpicks.com/api/v1/bookmakers` — overall empirical comparison across settled multi-venue picks.
- `GET https://chadpicks.com/api/v1/bookmakers?league=<slug>` — restricted to one tracked league slug.

## MCP Tool (`https://chadpicks.com/mcp`)

- `get_bookmaker_stats` (optional `league`)

## CLI

```bash
npx -y github:trevorlasn/chadpicks bookmakers
npx -y github:trevorlasn/chadpicks bookmakers --league nhl
```

## Notes

- Comparisons reflect prices frozen on record at release time (not live post-release odds).
- Report `settledPicksTotal`, `multiVenuePicks`, and `extraUnitsVsWorst` verbatim without inventing quotes for venues missing from a pick's snapshot.
