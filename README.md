# ChadPicks CLI & Agent Skills

Official zero-dependency CLI and agent skills for [ChadPicks](https://chadpicks.com) — pre-game sports and esports analytics, verified Season I track record, frozen multi-venue odds comparisons, and SHA-256 Proof Ledger.

## Links

- Website: https://chadpicks.com
- REST API Docs: https://chadpicks.com/api (OpenAPI 3.1: https://chadpicks.com/openapi.json)
- MCP Server Docs: https://chadpicks.com/mcp
- Developer Portal: https://chadpicks.com/developers
- Commerce Discovery: https://chadpicks.com/.well-known/ucp (UCP) · https://chadpicks.com/.well-known/acp.json (ACP) · https://chadpicks.com/.well-known/agent-card.json (AP2)
- npm Package: https://www.npmjs.com/package/chadpicks
- Official MCP Registry: https://registry.modelcontextprotocol.io/v0.1/servers/com.chadpicks%2Fmcp/versions/latest

## CLI (Node.js 20+)

Install globally with `npm install -g chadpicks`, or run directly with `npx`:

```bash
# Public endpoints (no API key required)
npx -y chadpicks stats
npx -y chadpicks stats --league nba
npx -y chadpicks bookmakers
npx -y chadpicks leagues
npx -y chadpicks ledger --limit 10
npx -y chadpicks verify 93

# Instant stateless sandbox key (no signup)
npx -y chadpicks sandbox-key

# Agent Stripe Checkout (USD fiat) + automatic live API key claim
npx -y chadpicks checkout --interval month
npx -y chadpicks checkout-status cs_live_... --claim-token cp_chk_...
npx -y chadpicks checkout-claim cs_live_... --claim-token cp_chk_... --save
```

Pay-per-call without a subscription (Stripe Machine Payments Protocol, HTTP 402 via Shared Payment Tokens, USD fiat):
- `GET https://chadpicks.com/api/v1/mpp/picks/today` ($2.00)
- `GET https://chadpicks.com/api/v1/mpp/picks/{id}` ($1.00)

Live pick endpoints require an active **All Access** API key (`cp_live_...`) from https://chadpicks.com/account#api-keys:

```bash
export CHADPICKS_API_KEY="cp_live_YOUR_API_KEY"
# Or save with chmod 0600 to ~/.config/chadpicks/config.json:
# npx -y chadpicks login cp_live_YOUR_API_KEY

npx -y chadpicks today
npx -y chadpicks today --upcoming
npx -y chadpicks free
npx -y chadpicks picks --status settled --limit 25
npx -y chadpicks pick 93
npx -y chadpicks me
```

## Agent Skills (`skills.sh`)

Install all 5 official skills:

```bash
npx skills add trevorlasn/chadpicks
```

Included skills:
- `chadpicks-picks` — today's slate, free pick, single pick, and cursor-paginated archive
- `chadpicks-stats` — Season I public track record, ROI, win rate, CLV, and leagues
- `chadpicks-bookmakers` — frozen release-time odds comparisons across venues
- `chadpicks-proof-ledger` — SHA-256 pre-game commitment verification
- `chadpicks-mcp-api` — MCP client setup, REST API v1, sandbox keys, and CLI usage

## MCP Quick Connect

```bash
# Claude Code
claude mcp add --transport http chadpicks https://chadpicks.com/mcp \
  --header 'Authorization: Bearer ${CHADPICKS_API_KEY}' --scope user

# Codex
codex mcp add chadpicks --url https://chadpicks.com/mcp --bearer-token-env-var CHADPICKS_API_KEY

# Antigravity CLI (flags before server name)
agy mcp add --header "Authorization: Bearer cp_live_YOUR_API_KEY" chadpicks https://chadpicks.com/mcp
```

See https://chadpicks.com/mcp for Claude, Cursor, VS Code, Windsurf, and Zed.

## License

MIT
