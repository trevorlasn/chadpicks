---
name: chadpicks-picks
description: Fetch today's sports and esports picks, daily free picks, single pick details, and cursor-paginated pick archives from ChadPicks (chadpicks.com) via REST API, MCP, or CLI.
---

# ChadPicks Picks

Use this skill when reading live or settled sports and esports picks from [ChadPicks](https://chadpicks.com).

## Authentication

- **Production pick endpoints and MCP pick tools** require an active **All Access** personal API key (`cp_live_...`) created at `https://chadpicks.com/account#api-keys`, or provisioned automatically via Agent Stripe Checkout (`POST https://chadpicks.com/api/v1/checkout`, MCP `create_checkout_session`, or `npx -y chadpicks checkout`). Send `Authorization: Bearer cp_live_...` or `X-API-Key: cp_live_...`.
- **Single-call Stripe MPP (HTTP 402, no subscription):** `GET https://chadpicks.com/api/v1/mpp/picks/today` ($2.00 USD) and `GET https://chadpicks.com/api/v1/mpp/picks/{id}` ($1.00 USD) accept Stripe Shared Payment Tokens via `Authorization: Payment <credential>` and return a `Payment-Receipt` header.
- Missing key returns `401 Unauthorized`; Free or lapsed accounts return `403 SUBSCRIPTION_REQUIRED`.
- **Sandbox (no signup):** mint a synthetic `cp_test_...` key via `POST https://chadpicks.com/sandbox/api/v1/keys` and call `/sandbox/api/v1/picks*`.
- Free website reading: today's free pick is visible at `https://chadpicks.com/free-picks` and settled picks at `https://chadpicks.com/archive`.

## REST Endpoints (Cursor-Paginated)

- `GET https://chadpicks.com/api/v1/picks/today` — today's slate (US Eastern product day), plus `upcomingCount` for future-dated released picks. Optional `?league=<slug>`, `?include_upcoming=1` (include future-dated picks), and `?free=1` (filter to designated free picks).
- `GET https://chadpicks.com/api/v1/picks?status=settled|open|all&league=<slug>&date=YYYY-MM-DD&limit=25&cursor=<token>` — returns `picks`, `count`, `total`, `limit`, `hasMore`, and `nextCursor`. Pass `nextCursor` as `cursor` on the next call until `hasMore` is `false`.
- `GET https://chadpicks.com/api/v1/picks/{id}` — single pick by numeric ID.

## MCP Tools (`https://chadpicks.com/mcp`)

- `get_picks_today` (optional `league`, `free`, `include_upcoming`)
- `get_free_pick_today`
- `get_pick` (`pick_id`)
- `list_settled_picks` (`league`, `date`, `limit`, `cursor`)

## CLI

```bash
export CHADPICKS_API_KEY="cp_live_..."
npx -y chadpicks today
npx -y chadpicks today --upcoming
npx -y chadpicks free
npx -y chadpicks picks --status settled --limit 25
npx -y chadpicks pick 93
```

## Notes

- Stakes follow four public tiers: Sharp (1u), Epic (1.5u), Legendary (3.5u), Mythic (10u).
- Never extrapolate or fabricate locked pick fields that are not returned for the caller's tier.
