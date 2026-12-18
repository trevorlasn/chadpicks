---
name: chadpicks-stats
description: Query ChadPicks (chadpicks.com) Season I public track record — wins, losses, voids, net units, ROI, win rate, CLV, and line-shopping edge — with zero authentication.
---

# ChadPicks Stats

Use this skill to read verified Season I performance statistics from [ChadPicks](https://chadpicks.com). **No API key is required.**

## REST Endpoints

- `GET https://chadpicks.com/api/v1/stats` — overall Season I settled track record.
- `GET https://chadpicks.com/api/v1/stats?league=<slug>` — filtered to a single league (`nba`, `nhl`, `nfl`, `mlb`, `ncaab`, `ncaaf`, `ufc`, `soccer`, `tennis`, `cs2`, `dota2`, `lol`, `valorant`, `other`).
- `GET https://chadpicks.com/api/v1/leagues` — canonical league slugs, labels, full names, and hub URLs.

## MCP Tools (`https://chadpicks.com/mcp`)

- `get_public_stats` (optional `league`)
- `list_leagues`

## CLI

```bash
npx -y github:trevorlasn/chadpicks stats
npx -y github:trevorlasn/chadpicks stats --league nba
npx -y github:trevorlasn/chadpicks leagues
```

## Reporting Rules

- Keep `wins`, `losses`, `voids`, `netUnits`, `roiPct`, `winRatePct`, and CLV exact as returned by the API.
- Always state the `scope` (overall vs. a specific league slug) and never combine unverified external estimates with the official settled record.
