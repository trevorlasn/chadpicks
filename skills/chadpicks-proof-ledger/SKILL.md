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
npx -y chadpicks ledger --limit 10
npx -y chadpicks verify 93
```

## Verification Formula

For an `opened` entry, compute `sha256(utf8(payload_canonical_json) || hex_decode(commitment_nonce))` without re-serializing `payload_canonical_json`, and compare the lowercase hex digest against `commitment_hash`. Running `npx -y chadpicks verify <pick_id>` computes this locally via Node's `node:crypto` and attaches `localVerification: { verified, expectedHash, computedHash }` (exiting non-zero on any mismatch). For a `sealed` (pending) entry, confirm the commitment hash is published and wait until settlement for the nonce to open.
