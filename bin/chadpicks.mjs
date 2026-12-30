#!/usr/bin/env node
/**
 * Official ChadPicks CLI (https://chadpicks.com).
 * Zero runtime dependencies; uses Node.js built-in fetch.
 */
import { createHash, randomBytes } from "node:crypto";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";

const PKG = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const VERSION = typeof PKG.version === "string" ? PKG.version : "1.0.3";
const DEFAULT_ORIGIN = "https://chadpicks.com";
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_AUTO_RETRY_AFTER_MS = 5_000;

function resolveConfigPath() {
  const xdg = process.env.XDG_CONFIG_HOME?.trim();
  if (xdg && isAbsolute(xdg)) {
    return join(xdg, "chadpicks", "config.json");
  }
  try {
    const home = homedir()?.trim();
    return home ? join(home, ".config", "chadpicks", "config.json") : null;
  } catch {
    return null;
  }
}

function loadSavedKey() {
  const configPath = resolveConfigPath();
  if (!configPath || !existsSync(configPath)) return null;
  try {
    if (lstatSync(configPath).isSymbolicLink()) return null;
    const parsed = JSON.parse(readFileSync(configPath, "utf8"));
    return typeof parsed?.apiKey === "string" && parsed.apiKey.trim() ? parsed.apiKey.trim() : null;
  } catch {
    return null;
  }
}

function saveKey(apiKey) {
  const configPath = resolveConfigPath();
  if (!configPath) {
    throw new Error(
      "Cannot determine home config directory to save API key. Set HOME or an absolute XDG_CONFIG_HOME, or pass CHADPICKS_API_KEY / --key.",
    );
  }
  const dir = dirname(configPath);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  chmodSync(dir, 0o700);
  try {
    if (lstatSync(configPath).isSymbolicLink()) {
      throw new Error(`Refusing to write API key through symbolic link: ${configPath}`);
    }
  } catch (err) {
    if (err?.code !== "ENOENT") throw err;
  }
  const tmpPath = `${configPath}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`;
  try {
    writeFileSync(tmpPath, `${JSON.stringify({ apiKey }, null, 2)}\n`, {
      encoding: "utf8",
      mode: 0o600,
      flag: "wx",
    });
    chmodSync(tmpPath, 0o600);
    renameSync(tmpPath, configPath);
    return configPath;
  } catch (err) {
    try {
      unlinkSync(tmpPath);
    } catch {
      // Best-effort temp cleanup.
    }
    throw err;
  }
}

function resolveKey({ flagKey, origin, sandbox }) {
  if (flagKey !== null) {
    const cleaned = flagKey.trim().replace(/^Bearer\s+/iu, "").trim();
    if (!cleaned || /[\s\u0000-\u001f\u007f]/u.test(cleaned)) {
      return { ok: false, error: "Invalid --key: API key must not be empty or contain whitespace/control characters." };
    }
    if (sandbox && cleaned.startsWith("cp_live_")) {
      return {
        ok: false,
        error: 'Refusing to send a live cp_live_ key with --sandbox; mint a sandbox key via "chadpicks sandbox-key".',
      };
    }
    return { ok: true, apiKey: cleaned };
  }
  // Never attach ambient saved/env keys to a non-default origin unless --key was explicitly passed.
  if (origin !== DEFAULT_ORIGIN) {
    return { ok: true, apiKey: null };
  }
  const ambient = (process.env.CHADPICKS_API_KEY?.trim() || loadSavedKey() || "")
    .replace(/^Bearer\s+/iu, "")
    .trim();
  if (!ambient || /[\s\u0000-\u001f\u007f]/u.test(ambient)) {
    return { ok: true, apiKey: null };
  }
  if (sandbox && ambient.startsWith("cp_live_")) {
    return { ok: true, apiKey: null };
  }
  return { ok: true, apiKey: ambient };
}

function validateOrigin(raw) {
  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    return { ok: false, error: `Invalid --origin: "${raw}" is not a valid URL.` };
  }
  const protocol = parsed.protocol.toLowerCase();
  const isHttps = protocol === "https:" && parsed.hostname.length > 0;
  const isLoopbackHttp =
    protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]");
  if (!isHttps && !isLoopbackHttp) {
    return {
      ok: false,
      error: "Invalid --origin: must use https:// (or loopback http://localhost, 127.0.0.1, or [::1]).",
    };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Invalid --origin: URL credentials (username/password) are not allowed." };
  }
  if (parsed.search || parsed.hash) {
    return { ok: false, error: "Invalid --origin: query strings and fragments are not allowed." };
  }
  if (parsed.pathname !== "/" && parsed.pathname !== "") {
    return { ok: false, error: "Invalid --origin: path must be empty or '/'." };
  }
  return { ok: true, origin: parsed.origin };
}

const BOOLEAN_FLAGS = new Set(["sandbox", "compact", "help", "version", "upcoming", "save"]);
const VALUE_FLAGS = new Set([
  "league",
  "state",
  "limit",
  "cursor",
  "status",
  "date",
  "key",
  "origin",
  "timeout-ms",
  "interval",
  "email",
  "key-name",
  "idempotency-key",
  "claim-token",
]);

function parseBooleanValue(raw) {
  const normalized = String(raw).trim().toLowerCase();
  if (normalized === "false" || normalized === "0" || normalized === "no" || normalized === "off") return false;
  return true;
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  let error = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--") {
      positionals.push(...argv.slice(i + 1));
      break;
    }
    if (arg.startsWith("--")) {
      const eq = arg.indexOf("=");
      if (eq !== -1) {
        const name = arg.slice(2, eq);
        const rawVal = arg.slice(eq + 1);
        if (!name || (!BOOLEAN_FLAGS.has(name) && !VALUE_FLAGS.has(name))) {
          error = `Unknown option: ${arg.slice(0, eq) || arg}`;
          break;
        }
        if (VALUE_FLAGS.has(name) && rawVal.trim() === "") {
          error = `Missing value for --${name}`;
          break;
        }
        flags[name] = BOOLEAN_FLAGS.has(name) ? parseBooleanValue(rawVal) : rawVal;
      } else {
        const name = arg.slice(2);
        if (BOOLEAN_FLAGS.has(name)) {
          flags[name] = true;
        } else if (VALUE_FLAGS.has(name)) {
          const next = argv[i + 1];
          if (next === undefined || next.startsWith("-")) {
            error = `Missing value for --${name}`;
            break;
          }
          flags[name] = next;
          i += 1;
        } else {
          error = `Unknown option: --${name}`;
          break;
        }
      }
    } else if (arg === "-h") {
      flags.help = true;
    } else if (arg === "-v") {
      flags.version = true;
    } else if (arg.startsWith("-") && arg.length > 1) {
      error = `Unknown option: ${arg}`;
      break;
    } else {
      positionals.push(arg);
    }
  }
  return { positionals, flags, error };
}

function encodeSinglePathSegment(raw, label) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (
    !trimmed ||
    trimmed === "." ||
    trimmed === ".." ||
    trimmed.includes("/") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001f\u007f]/u.test(trimmed)
  ) {
    process.stderr.write(`Invalid ${label}: must be a non-empty single path segment.\n`);
    process.exitCode = 2;
    return null;
  }
  return encodeURIComponent(trimmed);
}

function verifyOpenedLedgerLocally(entry) {
  if (!entry || typeof entry !== "object" || entry.state !== "opened") return null;
  const canonical = typeof entry.payload_canonical_json === "string" ? entry.payload_canonical_json : null;
  const nonceHex = typeof entry.commitment_nonce === "string" ? entry.commitment_nonce : null;
  const expectedHash = typeof entry.commitment_hash === "string" ? entry.commitment_hash.toLowerCase() : null;
  if (!canonical || !nonceHex || !expectedHash || nonceHex.length % 2 !== 0 || !/^[0-9a-f]+$/iu.test(nonceHex)) {
    return { verified: false, expectedHash, computedHash: null, reason: "Missing or malformed opened proof fields" };
  }
  const computedHash = createHash("sha256")
    .update(Buffer.from(canonical, "utf8"))
    .update(Buffer.from(nonceHex, "hex"))
    .digest("hex");
  return {
    verified: computedHash === expectedHash,
    expectedHash,
    computedHash,
  };
}

function buildQuery(entries) {
  const params = new URLSearchParams();
  for (const [k, v] of entries) {
    if (v !== undefined && v !== null && v !== "" && v !== false) params.set(k, String(v));
  }
  const q = params.toString();
  return q ? `?${q}` : "";
}

function parseRetryAfterSeconds(raw, nowMs = Date.now()) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d+$/u.test(trimmed)) {
    const secs = Number(trimmed);
    return Number.isFinite(secs) && secs >= 0 ? secs : null;
  }
  const dateMs = Date.parse(trimmed);
  if (!Number.isFinite(dateMs) || !Number.isFinite(nowMs)) return null;
  return Math.max(0, Math.ceil((dateMs - nowMs) / 1000));
}

async function apiFetch(
  origin,
  path,
  { method = "GET", apiKey = null, sandbox = false, timeoutMs = DEFAULT_TIMEOUT_MS, body = undefined, extraHeaders = {} } = {},
) {
  const base = sandbox ? `${origin}/sandbox` : origin;
  const headers = { accept: "application/json", "user-agent": `chadpicks-cli/${VERSION}`, ...extraHeaders };
  if (apiKey && !headers.authorization) headers.authorization = `Bearer ${apiKey}`;
  let serializedBody;
  if (body !== undefined) {
    headers["content-type"] = "application/json";
    serializedBody = JSON.stringify(body);
  }

  let res = await fetch(`${base}${path}`, {
    method,
    headers,
    body: serializedBody,
    signal: AbortSignal.timeout(timeoutMs),
  });
  let retryAfterSeconds = res.status === 429 ? parseRetryAfterSeconds(res.headers.get("retry-after")) : null;
  if (
    res.status === 429 &&
    (method === "GET" || method === "HEAD" || headers["idempotency-key"]) &&
    retryAfterSeconds !== null &&
    retryAfterSeconds * 1000 <= Math.min(MAX_AUTO_RETRY_AFTER_MS, Math.max(0, timeoutMs - 500))
  ) {
    const waitMs = Math.max(100, retryAfterSeconds * 1000);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    res = await fetch(`${base}${path}`, {
      method,
      headers,
      body: serializedBody,
      signal: AbortSignal.timeout(timeoutMs),
    });
    retryAfterSeconds = res.status === 429 ? parseRetryAfterSeconds(res.headers.get("retry-after")) : null;
  }

  const text = await res.text();
  const trimmed = text.trim();
  let data;
  if (trimmed === "") {
    data = res.ok
      ? { ok: true, status: res.status }
      : {
          error: {
            code: `HTTP_${res.status}`,
            status: res.status,
            message: res.statusText || `HTTP ${res.status}`,
          },
        };
  } else {
    try {
      data = JSON.parse(text);
    } catch {
      data = res.ok
        ? { status: res.status, raw: text.slice(0, 2000) }
        : {
            error: {
              code: `HTTP_${res.status}`,
              status: res.status,
              message: res.statusText || `HTTP ${res.status}`,
              raw: text.slice(0, 2000),
            },
          };
    }
  }
  if (!res.ok) {
    if (
      res.status === 429 &&
      retryAfterSeconds !== null &&
      data &&
      typeof data === "object" &&
      !Array.isArray(data) &&
      data.retryAfterSeconds === undefined
    ) {
      data = { ...data, retryAfterSeconds };
    }
    process.stderr.write(`${JSON.stringify(data, null, 2)}\n`);
    process.exitCode = 1;
    return null;
  }
  return data;
}

function printHelp() {
  process.stdout.write(`chadpicks v${VERSION} — CLI for ChadPicks (https://chadpicks.com)

Usage:
  chadpicks <command> [options]

Commands (public, no key required):
  stats [--league <slug>]                              Season I track record (W-L, ROI, CLV)
  bookmakers [--league <slug>]                         Frozen multi-venue release-price comparison
  leagues                                              List tracked sports and esports categories
  ledger [--league <slug>] [--state sealed|opened]     List SHA-256 proof ledger entries
         [--limit <1-100>] [--cursor <token>]
  verify <pick_id>                                     Inspect and locally verify one pick's SHA-256 commitment
  sandbox-key                                          Mint a free stateless cp_test_ sandbox key
  mcp-url                                              Print remote MCP URL and client commands

Commands (Agent Stripe Checkout — USD fiat, automatic API key claim):
  checkout [--interval month|year] [--email <addr>]    Create a Stripe Checkout session + one-time cp_chk_ claim token
           [--key-name <label>] [--idempotency-key <k>]
  checkout-status <session_id> --claim-token <tok>     Poll checkout payment status (or set CHADPICKS_CLAIM_TOKEN)
  checkout-claim <session_id> --claim-token <tok>      Claim live All Access API key after payment (--save stores it)
                 [--idempotency-key <k>] [--save]

Pay-per-call (Stripe MPP HTTP 402 via Shared Payment Tokens, USD fiat):
  GET /api/v1/mpp/picks/today ($2.00) · GET /api/v1/mpp/picks/{id} ($1.00)
  Commerce discovery: /.well-known/ucp · /.well-known/acp.json · /.well-known/agent-card.json (AP2)

Commands (All Access API key required on production; use --sandbox for fixtures):
  today [--league <slug>] [--upcoming]                 Today's slate (plus upcoming days with --upcoming)
  free [--league <slug>] [--upcoming]                  Today's designated free pick
  picks [--league <slug>] [--status settled|open|all]  Paginated pick archive
        [--date YYYY-MM-DD] [--limit <1-100>] [--cursor <token>]
  pick <pick_id>                                       Single pick by ID
  me                                                   Authenticated key and plan status
  tails                                                Signed-in member's tailed picks

Authentication:
  login <api_key>                                      Save cp_live_... key to ~/.config/chadpicks/config.json
  logout                                               Remove saved API key
  (Or set CHADPICKS_API_KEY in your environment, or pass --key <api_key>.)

Global flags:
  --sandbox                                            Target /sandbox/api/v1/* synthetic fixtures
  --key <api_key>                                      Override API key for this command
  --origin <url>                                       Override origin (default: ${DEFAULT_ORIGIN})
  --timeout-ms <ms>                                    Request timeout in milliseconds (default: ${DEFAULT_TIMEOUT_MS})
  --compact                                            Print compact single-line JSON
  -v, --version                                        Print version
  -h, --help                                           Show this help
`);
}

function rejectExtraPositionals(positionals, maxCount, cmd, usage) {
  if (positionals.length <= maxCount) return false;
  process.stderr.write(`Unexpected positional argument "${positionals[maxCount]}" for "${cmd}".\nUsage: ${usage}\n`);
  process.exitCode = 2;
  return true;
}

function printJson(value, compact) {
  if (value === null || value === undefined) return;
  process.stdout.write(`${JSON.stringify(value, null, compact ? 0 : 2)}\n`);
}

async function main() {
  const { positionals, flags, error } = parseArgs(process.argv.slice(2));
  if (error) {
    process.stderr.write(`${error}\n`);
    process.exitCode = 2;
    return;
  }
  if (flags.version) {
    process.stdout.write(`${VERSION}\n`);
    return;
  }
  const cmd = positionals[0];
  if (!cmd || cmd === "help" || flags.help) {
    printHelp();
    return;
  }

  let origin = DEFAULT_ORIGIN;
  if (typeof flags.origin === "string") {
    const validatedOrigin = validateOrigin(flags.origin.trim());
    if (!validatedOrigin.ok) {
      process.stderr.write(`${validatedOrigin.error}\n`);
      process.exitCode = 2;
      return;
    }
    origin = validatedOrigin.origin;
  }

  let timeoutMs = DEFAULT_TIMEOUT_MS;
  if (flags["timeout-ms"] !== undefined) {
    const rawTimeout = String(flags["timeout-ms"]).trim();
    const parsedTimeout = /^\d+$/u.test(rawTimeout) ? Number(rawTimeout) : Number.NaN;
    if (!Number.isSafeInteger(parsedTimeout) || parsedTimeout < 1 || parsedTimeout > 300_000) {
      process.stderr.write("Invalid --timeout-ms: must be an integer between 1 and 300000.\n");
      process.exitCode = 2;
      return;
    }
    timeoutMs = parsedTimeout;
  }

  const sandbox = Boolean(flags.sandbox);
  const compact = Boolean(flags.compact);

  if (cmd === "login") {
    if (positionals.length !== 2 || !positionals[1]?.trim()) {
      process.stderr.write("Usage: chadpicks login <cp_live_...>\n");
      process.exitCode = 2;
      return;
    }
    const key = positionals[1].trim().replace(/^Bearer\s+/iu, "").trim();
    if (!key.startsWith("cp_live_") || key.length < 16 || key.length > 256 || /[\s\u0000-\u001f\u007f]/u.test(key)) {
      process.stderr.write("Invalid API key: expected a single cp_live_... personal API key with no whitespace.\n");
      process.exitCode = 2;
      return;
    }
    let savedPath;
    try {
      savedPath = saveKey(key);
    } catch (err) {
      process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
      process.exitCode = 1;
      return;
    }
    process.stdout.write(`Saved API key to ${savedPath} (mode 0600).\n`);
    return;
  }

  const keyResult = resolveKey({
    flagKey: typeof flags.key === "string" ? flags.key : null,
    origin,
    sandbox,
  });
  if (!keyResult.ok) {
    process.stderr.write(`${keyResult.error}\n`);
    process.exitCode = 2;
    return;
  }
  const apiKey = keyResult.apiKey;

  if (cmd === "logout") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks logout")) return;
    const configPath = resolveConfigPath();
    if (configPath && existsSync(configPath)) rmSync(configPath);
    process.stdout.write("Removed saved API key.\n");
    return;
  }

  if (cmd === "mcp-url") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks mcp-url")) return;
    const mcpUrl = `${origin}/mcp`;
    process.stdout.write(`MCP endpoint: ${mcpUrl}
Docs:         ${mcpUrl}
Server card:  ${origin}/.well-known/mcp/server-card.json
Registry:     https://registry.modelcontextprotocol.io/v0.1/servers/com.chadpicks%2Fmcp/versions/latest

Claude Code:
  claude mcp add --transport http chadpicks ${mcpUrl} --header 'Authorization: Bearer \${CHADPICKS_API_KEY}' --scope user

Codex:
  codex mcp add chadpicks --url ${mcpUrl} --bearer-token-env-var CHADPICKS_API_KEY

Antigravity CLI (flags before server name):
  agy mcp add --header "Authorization: Bearer cp_live_YOUR_API_KEY" chadpicks ${mcpUrl}
`);
    return;
  }

  if (cmd === "sandbox-key") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks sandbox-key")) return;
    const data = await apiFetch(origin, "/sandbox/api/v1/keys", { method: "POST", timeoutMs });
    printJson(data, compact);
    return;
  }

  if (cmd === "checkout") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks checkout [--interval month|year] [--email <addr>] [--key-name <label>] [--idempotency-key <key>]")) return;
    if (sandbox) {
      process.stderr.write('Refusing to run "checkout" with --sandbox; Stripe Checkout runs against production or an explicit --origin.\n');
      process.exitCode = 2;
      return;
    }
    const payload = {};
    if (flags.interval !== undefined) {
      const interval = String(flags.interval).trim().toLowerCase();
      if (interval !== "month" && interval !== "year") {
        process.stderr.write('Invalid --interval: expected "month" or "year".\n');
        process.exitCode = 2;
        return;
      }
      payload.interval = interval;
    }
    if (flags.email !== undefined) payload.email = String(flags.email).trim();
    if (flags["key-name"] !== undefined) payload.key_name = String(flags["key-name"]).trim();
    const extraHeaders = {};
    if (flags["idempotency-key"] !== undefined) {
      const idemKey = String(flags["idempotency-key"]).trim();
      if (!idemKey || /[\s\u0000-\u001f\u007f]/u.test(idemKey) || idemKey.length > 255) {
        process.stderr.write("Invalid --idempotency-key: expected 1-255 visible ASCII characters.\n");
        process.exitCode = 2;
        return;
      }
      extraHeaders["idempotency-key"] = idemKey;
    }
    const data = await apiFetch(origin, "/api/v1/checkout", {
      method: "POST",
      body: payload,
      extraHeaders,
      timeoutMs,
    });
    printJson(data, compact);
    return;
  }

  if (cmd === "checkout-status" || cmd === "checkout-claim") {
    const rawSessionId = positionals[1];
    const usage =
      cmd === "checkout-status"
        ? "chadpicks checkout-status <session_id> --claim-token <cp_chk_...>"
        : "chadpicks checkout-claim <session_id> --claim-token <cp_chk_...> [--idempotency-key <key>] [--save]";
    if (!rawSessionId) {
      process.stderr.write(`Usage: ${usage}\n`);
      process.exitCode = 2;
      return;
    }
    if (rejectExtraPositionals(positionals, 2, cmd, usage)) return;
    if (sandbox) {
      process.stderr.write(`Refusing to run "${cmd}" with --sandbox.\n`);
      process.exitCode = 2;
      return;
    }
    const encodedSessionId = encodeSinglePathSegment(rawSessionId, "session_id");
    if (!encodedSessionId) return;
    const rawToken =
      typeof flags["claim-token"] === "string"
        ? flags["claim-token"]
        : origin === DEFAULT_ORIGIN
          ? process.env.CHADPICKS_CLAIM_TOKEN ?? ""
          : "";
    const claimToken = rawToken.trim().replace(/^Bearer\s+/iu, "").trim();
    if (!claimToken || !claimToken.startsWith("cp_chk_") || /[\s\u0000-\u001f\u007f]/u.test(claimToken)) {
      process.stderr.write("Missing or invalid claim token: pass --claim-token cp_chk_... (or set CHADPICKS_CLAIM_TOKEN).\n");
      process.exitCode = 2;
      return;
    }
    const extraHeaders = { authorization: `Bearer ${claimToken}` };
    if (cmd === "checkout-claim" && flags["idempotency-key"] !== undefined) {
      const idemKey = String(flags["idempotency-key"]).trim();
      if (!idemKey || /[\s\u0000-\u001f\u007f]/u.test(idemKey) || idemKey.length > 255) {
        process.stderr.write("Invalid --idempotency-key: expected 1-255 visible ASCII characters.\n");
        process.exitCode = 2;
        return;
      }
      extraHeaders["idempotency-key"] = idemKey;
    }
    const endpoint =
      cmd === "checkout-status"
        ? `/api/v1/checkout/${encodedSessionId}`
        : `/api/v1/checkout/${encodedSessionId}/claim`;
    const data = await apiFetch(origin, endpoint, {
      method: cmd === "checkout-status" ? "GET" : "POST",
      extraHeaders,
      timeoutMs,
    });
    if (cmd === "checkout-claim" && data && flags.save) {
      const claimedKey = typeof data.api_key === "string" ? data.api_key.trim() : "";
      if (
        (claimedKey.startsWith("cp_live_") || claimedKey.startsWith("cp_at_")) &&
        !/[\s\u0000-\u001f\u007f]/u.test(claimedKey)
      ) {
        const savedPath = saveKey(claimedKey);
        process.stderr.write(`Saved claimed API key to ${savedPath} (mode 0600).\n`);
      }
    }
    printJson(data, compact);
    return;
  }

  if (cmd === "stats") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks stats [--league <slug>]")) return;
    const q = buildQuery([["league", flags.league]]);
    printJson(await apiFetch(origin, `/api/v1/stats${q}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "bookmakers") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks bookmakers [--league <slug>]")) return;
    const q = buildQuery([["league", flags.league]]);
    printJson(await apiFetch(origin, `/api/v1/bookmakers${q}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "leagues") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks leagues")) return;
    printJson(await apiFetch(origin, "/api/v1/leagues", { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "ledger") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks ledger [--league <slug>] [--state sealed|opened] [--limit <1-100>] [--cursor <token>]")) return;
    const q = buildQuery([
      ["league", flags.league],
      ["state", flags.state],
      ["limit", flags.limit],
      ["cursor", flags.cursor],
    ]);
    printJson(await apiFetch(origin, `/api/v1/ledger${q}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "verify") {
    const rawId = positionals[1];
    if (!rawId) {
      process.stderr.write("Usage: chadpicks verify <pick_id>\n");
      process.exitCode = 2;
      return;
    }
    if (rejectExtraPositionals(positionals, 2, cmd, "chadpicks verify <pick_id>")) return;
    const encodedId = encodeSinglePathSegment(rawId, "pick_id");
    if (!encodedId) return;
    const resp = await apiFetch(origin, `/api/v1/ledger/${encodedId}`, { apiKey, sandbox, timeoutMs });
    if (!resp) return;
    const ledgerEntry = resp && typeof resp === "object" && resp.entry && typeof resp.entry === "object" ? resp.entry : resp;
    const localVerification = verifyOpenedLedgerLocally(ledgerEntry);
    if (localVerification) {
      resp.localVerification = localVerification;
      if (!localVerification.verified) process.exitCode = 1;
    }
    printJson(resp, compact);
    return;
  }

  if (cmd === "today") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks today [--league <slug>] [--upcoming]")) return;
    const q = buildQuery([
      ["league", flags.league],
      ["include_upcoming", flags.upcoming ? "1" : undefined],
    ]);
    printJson(await apiFetch(origin, `/api/v1/picks/today${q}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "free") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks free [--league <slug>] [--upcoming]")) return;
    const q = buildQuery([
      ["free", "1"],
      ["league", flags.league],
      ["include_upcoming", flags.upcoming ? "1" : undefined],
    ]);
    printJson(await apiFetch(origin, `/api/v1/picks/today${q}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "picks") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks picks [--league <slug>] [--status settled|open|all] [--date YYYY-MM-DD] [--limit <1-100>] [--cursor <token>]")) return;
    const q = buildQuery([
      ["league", flags.league],
      ["status", flags.status],
      ["date", flags.date],
      ["limit", flags.limit],
      ["cursor", flags.cursor],
    ]);
    printJson(await apiFetch(origin, `/api/v1/picks${q}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "pick") {
    const rawId = positionals[1];
    if (!rawId) {
      process.stderr.write("Usage: chadpicks pick <pick_id>\n");
      process.exitCode = 2;
      return;
    }
    if (rejectExtraPositionals(positionals, 2, cmd, "chadpicks pick <pick_id>")) return;
    const encodedId = encodeSinglePathSegment(rawId, "pick_id");
    if (!encodedId) return;
    printJson(await apiFetch(origin, `/api/v1/picks/${encodedId}`, { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "me") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks me")) return;
    printJson(await apiFetch(origin, "/api/v1/me", { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  if (cmd === "tails") {
    if (rejectExtraPositionals(positionals, 1, cmd, "chadpicks tails")) return;
    printJson(await apiFetch(origin, "/api/v1/tails", { apiKey, sandbox, timeoutMs }), compact);
    return;
  }

  process.stderr.write(`Unknown command: ${cmd}\nRun "chadpicks --help" for usage.\n`);
  process.exitCode = 2;
}

main().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
  process.exitCode = 1;
});
