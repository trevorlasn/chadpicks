# ChadPicks Agent Instructions

[ChadPicks](https://chadpicks.com) provides pre-game sports and esports analytics, a verified Season I track record, frozen multi-venue release-price comparisons, and a pre-game SHA-256 Proof Ledger.

## Core Rules

1. **Read-only analytics:** ChadPicks exposes data and proofs only; it never places wagers or executes trades.
2. **Preserve exact numbers:** Keep wins, losses, voids, net units, ROI, win rate, CLV, and odds verbatim from API/MCP responses. State the `scope` (overall vs. league slug) and note that bookmaker comparisons use frozen release-time prices.
3. **Never fabricate locked picks:** If a pick is locked for the caller's tier, report it as locked. Do not invent sides, lines, or odds.
4. **Keep credentials out of source files and URLs:** Pass keys only in `Authorization: Bearer ...` or `X-API-Key` headers (or via OAuth 2.1 `cp_at_...` tokens).
5. **Use cursor pagination:** Pass `nextCursor` as `cursor` on `/api/v1/picks`, `/api/v1/ledger`, and MCP `list_settled_picks` until `hasMore` is `false`.

## Endpoints & Auth

- **REST API v1:** `https://chadpicks.com/api/v1` (docs: `https://chadpicks.com/api`, OpenAPI 3.1: `https://chadpicks.com/openapi.json`)
- **Public (no key):** `/api/v1/stats`, `/api/v1/bookmakers`, `/api/v1/leagues`, `/api/v1/ledger`, `/api/v1/ledger/{id}`, `/api/v1/health`, and `https://chadpicks.com/docs/mcp`
- **All Access required (`cp_live_...` or user OAuth 2.1 token):** `/api/v1/picks/today`, `/api/v1/picks`, `/api/v1/picks/{id}`, `/api/v1/me`, `/api/v1/tails`
- **Agent Stripe Checkout (USD fiat, automatic key claim):** `POST /api/v1/checkout` (or MCP `create_checkout_session` / `chadpicks checkout`), poll `GET /api/v1/checkout/{session_id}`, then `POST /api/v1/checkout/{session_id}/claim` with the one-time `cp_chk_` claim token
- **Stripe MPP pay-per-call (HTTP 402, USD fiat via Shared Payment Tokens):** `GET /api/v1/mpp/picks/today` ($2.00) and `GET /api/v1/mpp/picks/{id}` ($1.00)
- **Commerce discovery:** `/.well-known/ucp` (UCP), `/.well-known/acp.json` (ACP), AP2 merchant extension on `/.well-known/agent-card.json`, and `x-payment-info` on `/openapi.json`
- **OAuth 2.1 + `agent_auth`:** `https://chadpicks.com/.well-known/oauth-authorization-server` (PKCE S256, RFC 7591 DCR at `/oauth/register`, anonymous `agent_auth` at `/oauth/agent/identity` restricted to `stats:read bookmakers:read ledger:read`)
- **Sandbox (no signup):** `POST https://chadpicks.com/sandbox/api/v1/keys` returns a stateless `cp_test_...` key for `/sandbox/api/v1/*`
- **Product MCP Server:** `https://chadpicks.com/mcp` (registry: `com.chadpicks/mcp`)
- **CLI:** `npx -y chadpicks <command>`

## Skills

Five focused skills live under `skills/`: `chadpicks-picks`, `chadpicks-stats`, `chadpicks-bookmakers`, `chadpicks-proof-ledger`, and `chadpicks-mcp-api`.
