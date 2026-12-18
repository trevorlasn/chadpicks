---
name: chadpicks-proof-ledger
description: Inspect and independently verify pre-game SHA-256 commitment hashes and opened settlement payloads on the ChadPicks (chadpicks.com) Proof Ledger.
---

# ChadPicks Proof Ledger

Every pick on [ChadPicks](https://chadpicks.com/ledger) is sealed with a SHA-256 commitment hash before kickoff. Once settled, the canonical payload and nonce open publicly so anyone can verify the line, odds, and timestamp were never altered. **No API key is required.**

## REST Endpoints

- `GET https://chadpicks.com/api/v1/ledger?league=<slug>&state=sealed|opened&limit=50&cursor=<token>` — cursor-paginated ledger entries newest-first (`hasMore`, `nextCursor`, `summary`, `entries`).
- `GET https://chadpicks.com/api/v1/ledger/{pick_id}` — single commitment entry by numeric pick ID.

## MCP Tool (`https://chadpicks.com/mcp`)

- `verify_pick_commitment` (`pick_id`)

## CLI

```bash
npx -y github:trevorlasn/chadpicks ledger --limit 10
npx -y github:trevorlasn/chadpicks verify 93
```

## Verification Formula

For an `opened` entry, compute `sha256(utf8(canonical_json) || nonce)` and compare against `commitment_hash`. For a `sealed` (pending) entry, confirm the commitment hash is published and wait until settlement for the nonce to open.
