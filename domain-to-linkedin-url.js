/**
 * Blitz: Domain -> Company LinkedIn URL
 *
 * Inputs:
 *  - single: node domain-to-linkedin-url.js --domain "https://www.blitz-agency.com"
 *  - csv:    node domain-to-linkedin-url.js --input "C:\path\file.csv" --column "domain"
 *  - txt:    node domain-to-linkedin-url.js --input "C:\path\domains.txt"
 *
 * Output folder:
 *  D:\apollo aify leads fixer\apollo aify leads fixer\blitz apis\Domain to Linkedin URL
 *
 * Node v18+
 */

const fs = require("fs");
const path = require("path");

const API_URL = "https://api.blitz-api.ai/v2/enrichment/domain-to-linkedin";

const OUTPUT_DIR = process.env.OUTPUT_DIR || 
  String.raw`D:\apollo aify leads fixer\apollo aify leads fixer\blitz apis\Domain to Linkedin URL`;

/* ============ Pretty Console (no deps) ============ */
const C = {
  reset: "\x1b[0m",
  dim: "\x1b[2m",
  bold: "\x1b[1m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  gray: "\x1b[90m",
};

function hr() {
  console.log(C.gray + "────────────────────────────────────────────────────────" + C.reset);
}
function banner() {
  console.clear?.();
  console.log(
    C.cyan + C.bold + "Blitz Domain → LinkedIn URL" + C.reset +
    " " + C.gray + "(domain → company_linkedin_url → CSV)" + C.reset
  );
  hr();
}
function fmtMs(ms) {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}
function pad(n, w = 3) {
  const s = String(n);
  return s.length >= w ? s : " ".repeat(w - s.length) + s;
}

/* ============ CLI args ============ */
function getArg(flag, fallback = null) {
  const idx = process.argv.indexOf(flag);
  if (idx === -1) return fallback;
  const val = process.argv[idx + 1];
  return val ?? fallback;
}

/* ============ Structured log (dim) ============ */
function nowISO() {
  return new Date().toISOString();
}
function slog(level, msg, meta = {}) {
  console.log(C.dim + JSON.stringify({ ts: nowISO(), level, msg, ...meta }) + C.reset);
}

/* ============ CSV helpers ============ */
function csvEscape(v) {
  const s = (v ?? "").toString();
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}
function toCSV(headers, rows, displayHeaders) {
  const lines = [];
  lines.push((displayHeaders || headers).map(csvEscape).join(","));
  for (const r of rows) lines.push(headers.map((h) => csvEscape(r[h])).join(","));
  return lines.join("\n");
}

/* ============ Input parsing ============ */
function readFileText(p) {
  return fs.readFileSync(p, "utf8");
}

function splitCSVLine(line) {
  const out = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }

    if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }

    cur += ch;
  }

  out.push(cur);
  return out.map((s) => s.trim());
}

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return { headers: [], rows: [] };

  const headers = splitCSVLine(lines[0]);
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const parts = splitCSVLine(lines[i]);
    const row = {};
    for (let c = 0; c < headers.length; c++) row[headers[c]] = parts[c] ?? "";
    rows.push(row);
  }

  return { headers, rows };
}

function extractLines(text) {
  return text
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
}

// Accepts "blitz-agency.com" or "https://blitz-agency.com"
function normalizeDomain(input) {
  if (!input) return "";
  let s = input.trim();
  if (!s) return "";

  // if it's a URL, parse it
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      return u.hostname; // keep just host
    } catch {
      // fall through
    }
  }

  // remove path if user pasted without scheme
  s = s.replace(/\/.*$/, "");
  // remove trailing slash
  s = s.replace(/\/$/, "");
  // remove leading www.
  s = s.replace(/^www\./i, "");
  return s;
}

function looksLikeDomainish(s) {
  const d = normalizeDomain(s);
  return d.includes(".") && !d.includes(" ");
}

/* ============ Network + retry ============ */
function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function blitzDomainToLinkedin(domainInput, apiKey, attempt = 1) {
  const t0 = Date.now();

  // API expects "domain" - you used a URL in example.
  // We'll send original if it's a URL, else send normalized domain.
  const payloadDomain = /^https?:\/\//i.test(domainInput)
    ? domainInput.trim()
    : normalizeDomain(domainInput);

  const res = await fetch(API_URL, {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ domain: payloadDomain }),
  });

  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { _raw: text };
  }

  const ms = Date.now() - t0;

  if (!res.ok) {
    const status = res.status;
    const shouldRetry = status === 429 || status >= 500;

    if (shouldRetry && attempt < 5) {
      const backoff = Math.min(15000, 750 * Math.pow(2, attempt));
      return { ok: "retry", status, duration_ms: ms, data, backoff };
    }

    return { ok: false, status, duration_ms: ms, data };
  }

  return { ok: true, status: res.status, duration_ms: ms, data };
}

/* ============ Flatten response ============ */
function flattenRow(raw_domain, result) {
  const row = {
    input_domain: raw_domain,
    normalized_domain: normalizeDomain(raw_domain),
    found: "",
    company_linkedin_url: "",
    error_status: "",
    error_message: "",
  };

  if (!result || result.ok === false) {
    row.found = "false";
    row.error_status = String(result?.status ?? "");
    row.error_message =
      result?.data?.message || result?.data?.error || "Request failed / non-OK response";
    return row;
  }

  const data = result.data || {};
  row.found = String(Boolean(data.found));
  row.company_linkedin_url = data.company_linkedin_url ?? "";

  return row;
}

/* ============ Main ============ */
async function main() {
  banner();

  const apiKey = process.env.BLITZ_API_KEY || getArg("--apiKey");
  const single = getArg("--domain");
  const inputPath = getArg("--input");
  const columnName = getArg("--column", "domain");
  const concurrency = Math.max(1, parseInt(getArg("--concurrency", "6"), 10));

  if (!apiKey) {
    console.log(C.red + C.bold + "Missing API key." + C.reset);
    console.log(C.yellow + 'PowerShell:  $env:BLITZ_API_KEY="YOUR_KEY"' + C.reset);
    console.log(C.gray + 'Or pass:     --apiKey "YOUR_KEY"' + C.reset);
    process.exit(1);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  let domains = [];

  if (single) {
    domains = [single.trim()];
  } else if (inputPath) {
    const ext = path.extname(inputPath).toLowerCase();
    const raw = readFileText(inputPath);

    if (ext === ".csv") {
      const parsed = parseCSV(raw);
      if (!parsed.headers.includes(columnName)) {
        console.log(C.red + `CSV missing column "${columnName}".` + C.reset);
        console.log(C.gray + `Found: ${parsed.headers.join(", ")}` + C.reset);
        process.exit(1);
      }
      domains = parsed.rows.map((r) => (r[columnName] || "").trim()).filter(Boolean);
    } else {
      domains = extractLines(raw);
    }
  } else {
    console.log(
      C.red +
        'Provide either --domain "blitz-agency.com" OR --input "file.csv/.txt"' +
        C.reset
    );
    process.exit(1);
  }

  domains = Array.from(new Set(domains.map((d) => d.trim()).filter(Boolean)));
  const invalid = domains.filter((d) => !looksLikeDomainish(d));
  domains = domains.filter((d) => looksLikeDomainish(d));

  if (invalid.length) {
    console.log(
      C.yellow +
        `⚠ Skipping ${invalid.length} invalid-looking domains (kept ${domains.length}).` +
        C.reset
    );
  }

  console.log(
    C.green +
      `✔ Loaded ${domains.length} domains/urls` +
      C.reset +
      C.gray +
      `  | concurrency: ${concurrency}` +
      C.reset
  );
  console.log(C.gray + `Output: ${OUTPUT_DIR}` + C.reset);
  hr();

  const headers = [
    "input_domain",
    "normalized_domain",
    "found",
    "company_linkedin_url",
    "error_status",
    "error_message",
  ];
  const displayHeaders = [
    "Input Domain",
    "Normalized Domain",
    "Found",
    "Company LinkedIn URL",
    "Error Status",
    "Error Message",
  ];

  const results = new Array(domains.length);
  let cursor = 0;

  async function worker(workerId) {
    while (true) {
      const i = cursor++;
      if (i >= domains.length) return;

      const d = domains[i];
      const label = `${C.cyan}W${workerId}${C.reset}`;

      process.stdout.write(
        `${label} ${C.gray}[${pad(i + 1)}/${pad(domains.length)}]${C.reset} ${d} ... `
      );

      try {
        let res = await blitzDomainToLinkedin(d, apiKey, 1);

        let attempts = 1;
        while (res.ok === "retry") {
          process.stdout.write(`${C.yellow}retry(${res.status})${C.reset} `);
          await sleep(res.backoff);
          attempts++;
          res = await blitzDomainToLinkedin(d, apiKey, attempts);
        }

        results[i] = flattenRow(d, res);

        const ok = res.ok === true;
        const found = results[i].found === "true";
        const statusTxt = ok
          ? found
            ? C.green + "FOUND" + C.reset
            : C.yellow + "NOT FOUND" + C.reset
          : C.red + "FAIL" + C.reset;

        console.log(`${statusTxt} ${C.gray}(${fmtMs(res.duration_ms)})${C.reset}`);

        slog("info", "processed", {
          workerId,
          i: i + 1,
          total: domains.length,
          input_domain: d,
          normalized_domain: normalizeDomain(d),
          ok,
          status: res.status,
          found,
          duration_ms: res.duration_ms,
        });
      } catch (e) {
        results[i] = flattenRow(d, {
          ok: false,
          status: "",
          data: { message: e?.message || String(e) },
        });
        console.log(C.red + "ERROR" + C.reset);
        slog("error", "exception", { workerId, d, error: e?.message || String(e) });
      }
    }
  }

  const pool = [];
  for (let w = 1; w <= concurrency; w++) pool.push(worker(w));
  await Promise.all(pool);

  hr();

  const stamp = new Date()
    .toISOString()
    .replace(/[:.]/g, "-")
    .replace("T", "_")
    .replace("Z", "");
  const outPath = path.join(OUTPUT_DIR, `domain_to_linkedin_${stamp}.csv`);

  fs.writeFileSync(outPath, toCSV(headers, results, displayHeaders), "utf8");

  const foundTrue = results.filter((r) => r.found === "true").length;
  const failed = results.filter((r) => r.error_message).length;

  console.log(C.green + C.bold + "DONE ✅" + C.reset);
  console.log(`${C.gray}Saved:${C.reset} ${C.bold}${outPath}${C.reset}`);
  console.log(
    `${C.gray}Summary:${C.reset} found=${C.green}${foundTrue}${C.reset}, not_found=${C.yellow}${
      domains.length - foundTrue - failed
    }${C.reset}, failed=${C.red}${failed}${C.reset}`
  );
  hr();
}

main().catch((e) => {
  console.error("Fatal:", e);
  process.exit(1);
});
