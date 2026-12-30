---
name: chadpicks-mcp-api
description: Connect Claude Code, Claude, Codex, Antigravity CLI, Cursor, VS Code, Windsurf, or Zed to the ChadPicks (chadpicks.com) Streamable HTTP MCP server, sandbox API, and CLI.
---

# ChadPicks MCP, REST API & CLI Setup

Connect AI agents and scripts to [ChadPicks](https://chadpicks.com/developers) over Streamable HTTP MCP or plain JSON REST API v1.

## Endpoints & Discovery

- **REST API v1:** `https://chadpicks.com/api/v1` (docs: `https://chadpicks.com/api`, OpenAPI 3.1: `https://chadpicks.com/openapi.json`)
- **Sandbox API:** `https://chadpicks.com/sandbox/api/v1` (mint a free stateless `cp_test_...` key with `POST https://chadpicks.com/sandbox/api/v1/keys`)
- **Product MCP Server:** `https://chadpicks.com/mcp` (server card: `https://chadpicks.com/.well-known/mcp/server-card.json`)
- **Docs MCP Server (public, zero auth):** `https://chadpicks.com/docs/mcp`
- **Official MCP Registry:** `https://registry.modelcontextprotocol.io/v0.1/servers/com.chadpicks%2Fmcp/versions/latest` (`com.chadpicks/mcp`)
- **Auth Guide:** `https://chadpicks.com/auth.md` · **API Keys:** `https://chadpicks.com/account#api-keys`
- **Agent Stripe Checkout:** `POST https://chadpicks.com/api/v1/checkout` (returns `checkout_url` + one-time `cp_chk_` claim token), poll `GET /api/v1/checkout/{session_id}`, then `POST /api/v1/checkout/{session_id}/claim` for a live All Access key (also available via MCP tool `create_checkout_session`)
- **Stripe MPP Pay-Per-Call (HTTP 402, USD fiat):** `GET https://chadpicks.com/api/v1/mpp/picks/today` ($2.00) and `GET https://chadpicks.com/api/v1/mpp/picks/{id}` ($1.00) via Stripe Shared Payment Tokens
- **Commerce Discovery:** `https://chadpicks.com/.well-known/ucp` (UCP) · `https://chadpicks.com/.well-known/acp.json` (ACP) · `https://chadpicks.com/.well-known/agent-card.json` (AP2)

## Connect an MCP Client

### Claude Code
```bash
export CHADPICKS_API_KEY="cp_live_YOUR_API_KEY"
claude mcp add --transport http chadpicks https://chadpicks.com/mcp \
  --header 'Authorization: Bearer ${CHADPICKS_API_KEY}' --scope user
```
Keep single quotes so `${CHADPICKS_API_KEY}` is stored unexpanded in `~/.claude.json`. Use `--scope project` for a shared `.mcp.json`, or `--web` for a claude.ai connector.

### OpenAI Codex
```bash
export CHADPICKS_API_KEY="cp_live_YOUR_API_KEY"
codex mcp add chadpicks \
  --url https://chadpicks.com/mcp \
  --bearer-token-env-var CHADPICKS_API_KEY
```
Writes `bearer_token_env_var` into `~/.codex/config.toml` (for static TOML headers, use `http_headers`, not `headers`).

### Antigravity CLI
```bash
agy mcp add --header "Authorization: Bearer cp_live_YOUR_API_KEY" \
  chadpicks https://chadpicks.com/mcp
```
Flags must precede the server name; HTTP is auto-detected. Writes `~/.gemini/config/mcp_config.json` (shared with Antigravity IDE, using `serverUrl`).

### Claude (web and Desktop)
Open **Customize -> Connectors -> Add custom connector**, paste `https://chadpicks.com/mcp`, and select **API key** / **Request headers** (or **No sign in** for public stats/proofs).

### Cursor (`.cursor/mcp.json`), VS Code (`.vscode/mcp.json`), Windsurf, Zed
- **Cursor:** `mcpServers.chadpicks` with `url` and `headers.Authorization: "Bearer ${env:CHADPICKS_API_KEY}"`.
- **VS Code:** `servers.chadpicks` (not `mcpServers`) with `type: "http"`, `url`, and `inputs` (`promptString`, `password: true`).
- **Windsurf:** `mcpServers.chadpicks` with `serverUrl` and `headers.Authorization: "Bearer ${env:CHADPICKS_API_KEY}"`.
- **Zed:** `context_servers.chadpicks` with `url` and `headers` (omit `source` for remote HTTP; values are sent verbatim).

## Instant Sandbox Test

```bash
KEY=$(curl -s -X POST https://chadpicks.com/sandbox/api/v1/keys | jq -r .apiKey)
curl -s -H "Authorization: Bearer $KEY" https://chadpicks.com/sandbox/api/v1/picks/today | jq
```

## CLI

```bash
npx -y chadpicks stats
npx -y chadpicks mcp-url
npx -y chadpicks checkout --interval month
npx -y chadpicks checkout-claim cs_live_... --claim-token cp_chk_... --save
```
