# log-sieve

**Local-first secret and PII scrubber for debug logs, stack traces, and config dumps.**

Live Web Playground: [https://chandrakant-mane.github.io/log-sieve/](https://chandrakant-mane.github.io/log-sieve/)

---

## The Problem

Developers paste application logs, crash traces, HTTP captures, `.env` snippets, and JSON payloads into GitHub issues, Discord help channels, Slack threads, and AI assistants every day. Doing this safely by hand creates three recurring headaches:

1. **Accidental credential leaks:** Raw debug traces often carry Bearer JWTs, `Authorization` headers, cookies, database URLs with embedded passwords (`postgres://user:pass@host/db`), cloud API keys, private key blocks, internal IPs, and user emails.
2. **Slow, error-prone manual editing:** Scanning hundreds of lines of stack traces or JSON payloads by eye before opening a bug report is tedious and easy to mess up under deadline pressure.
3. **Broken debugging context when masking with `***`:** Replacing every sensitive field with generic asterisks destroys correlation. If three failed requests came from the same internal IP or reused the same expired token, replacing all of them with `***` hides the root cause from anyone helping you debug.

---

## Our Solution & How It Works

`log-sieve` solves both safety and readability with a single **zero-dependency TypeScript scrubbing engine** shared identically by the browser playground and the Node.js CLI. Everything runs **100% locally** on your machine—nothing is ever uploaded to an external server.

### 1. Priority-Ordered Multi-Layer Detection
Detectors run in strict priority order so broader or nested credentials are captured as a single clean unit instead of getting half-mangled by narrower rules:

1. **Private key blocks** — Multi-line PEM, RSA, EC, OpenSSH, and PGP private key blocks
2. **Database & broker URIs** — `postgres://`, `postgresql://`, `mysql://`, `mongodb://`, `mongodb+srv://`, `redis://`, `amqp://`, `mssql://`, and `jdbc:` connection strings with embedded credentials
3. **Auth headers & `.har` pairs** — `Authorization` (`Bearer`, `Basic`, `Token`, `Digest`), `X-API-Key`, `X-Auth-Token`, `Cookie` / `Set-Cookie`, including `{ "name", "value" }` header arrays inside browser `.har` captures
4. **JSON Web Tokens (`jwt`)** — Base64url `header.payload.signature` tokens
5. **Provider API keys (`api_key`)** — AWS (`AKIA...`, `ASIA...`), GitHub (`ghp_...`, `github_pat_...`), GitLab, Stripe, OpenAI/Anthropic, Slack (`xoxb-...`), Google (`AIza...`), Hugging Face, npm, PyPI, and SendGrid
6. **URL query secrets (`url_param`)** — Sensitive query parameters (`?token=`, `?code=`, `?api_key=`, `?X-Amz-Signature=`) while keeping benign query flags and URL paths readable
7. **Key-value secrets (`kv_secret`)** — Key-preserving masking across `.env`, JSON, YAML, logfmt, and escaped JSON (`\"clientSecret\":\"...\"`), leaving the key name intact (`DB_PASSWORD=[SECRET_1]`)
8. **Email addresses (`email`)** — User and service email addresses
9. **IP addresses (`ip`)** — IPv4 and validated IPv6 addresses (with optional `--keep-localhost` and `--keep-ips`)
10. **Shannon entropy scanner (`high_entropy`)** — Flags unnamed high-randomness tokens (`>= 4.3` bits/char by default, or `>= 3.8` with `--strict`)

### 2. False-Positive Guardrails
Aggressive secret scanners often ruin stack traces by redacting harmless developer text. `log-sieve` explicitly protects:
- Java/JVM dotted package names and stack frames (such as `com.example.service.OrderController.dispatchWebhook(OrderController.java:142)`)
- File paths, exception class names, UUIDs, ISO-8601 timestamps, credential-free URLs, lowercase snake/kebab identifiers, and SHA digests

### 3. Deterministic Placeholders Instead of `***`
Each unique secret within a run maps to a consistent numbered tag (`[DB_URI_1]`, `[JWT_1]`, `[IP_1]`, `[SECRET_1]`). If `10.24.18.9` appears on lines 3, 5, and 14, all three become `[IP_1]`, while `10.24.18.14` becomes `[IP_2]`.

### 4. Interactive Browser Studio & Zero-Leak Reporting
- **Browser Playground (`src/web/`):** Paste logs or drop `.log`, `.txt`, `.json`, `.csv`, `.env`, or `.har` files, toggle rules, and inspect every flagged item in the **Review** sidebar. You can **uncheck any false positive** to restore its original text live before copying, toggle **Peek** locally, or click **Copy Markdown** for formatted GitHub/Discord bug reports.
- **Pipe-Safe CLI (`src/cli/`):** Reads files or `stdin`, writes audit summaries to `stderr` so `stdout` stays pipe-safe, supports `--json`, `--ignore`, and `--check` (exits with code `2` when secrets are detected for CI/pre-commit use). Audit reports never store or print raw secret values.

---

## Quick Start

Requires **Node.js 20+** (tested on Node 22).

```bash
npm install
npm run build
npm test
```

### Run the Web Playground Locally

```bash
npm run dev       # Development server (hot reload)
npm run preview   # Production static build preview (dist/web)
```

---

## CLI Usage

Run directly from `dist/cli/cli/index.js` or link globally with `npm link`:

```bash
# Pipe logs from stdin (audit summary prints to stderr)
cat samples/spring-boot-crash.log | node dist/cli/cli/index.js --report

# Scrub a file to an output file while keeping localhost IPs
node dist/cli/cli/index.js samples/node-api-error.log --out clean.log --keep-localhost

# Strict entropy scan with JSON output
node dist/cli/cli/index.js samples/production.env.example --strict --json

# Allowlist known safe tokens or IPs
node dist/cli/cli/index.js app.log --ignore 10.0.0.1,staging-host

# CI / pre-commit check (exits with code 2 if secrets are found)
node dist/cli/cli/index.js app.log --check --report
```

### CLI Options

| Flag | Description |
| :--- | :--- |
| `-o, --out <file>` | Write cleaned output to a file instead of `stdout` |
| `-r, --report` | Print redaction counts and line numbers to `stderr` |
| `--json` | Output `{ scrubbedText, report }` JSON |
| `--json-report` | Print the JSON audit report to `stderr` |
| `--strict` | Lower Shannon entropy threshold from `4.3` to `3.8` bits/char |
| `--threshold <num>` | Explicit Shannon entropy cutoff (`0 < num <= 8`) |
| `--keep-ips` | Leave all IPv4 and IPv6 addresses untouched |
| `--keep-localhost` | Keep `127.0.0.1` and `::1` while redacting other IPs |
| `--keep-emails` | Leave email addresses untouched |
| `--ignore <val,...>` | Comma-separated or repeated exact values to skip |
| `--disable <cat,...>` | Disable specific detector categories |
| `--only <cat,...>` | Run only the specified detector categories |
| `--check` | Exit with code `2` if any secret was redacted |

---

## Real-World Dataset Samples (`samples/datasets/`)

To test beyond synthetic logs, [samples/datasets/](samples/datasets/README.md) includes five real-world security and cloud log samples (full small files plus 100-line slices from larger Kaggle/public security datasets so the repo stays lightweight):

| Sample File | Format | Lines | Verified Redactions | What It Tests |
| :--- | :--- | ---: | :--- | :--- |
| [AWS_S3_HoneyBucketLogs.csv](samples/datasets/AWS_S3_HoneyBucketLogs.csv) | CSV | 302 | `302` (`225` unique) | S3 access IPs scrubbed while preserving Request IDs, UUIDs, timestamps, and Boto3 user agents |
| [ec2_proxy_s3_exfiltration.json](samples/datasets/ec2_proxy_s3_exfiltration.json) | NDJSON | 103 | `236` (`20` unique) | `103` AWS `ASIA...` temporary access keys, `98` IPs, and `35` `NextToken` strings |
| [zeek_http.log](samples/datasets/zeek_http.log) | TSV | 12 | `6` (`2` unique) | Tab-separated Zeek network/HTTP logs |
| [ait_ads_shaw_aminer_100.json](samples/datasets/ait_ads_shaw_aminer_100.json) | NDJSON | 100 | `178` (`24` unique) | Nested JSON alert logs (`170` IPs, `1` email, `7` high-entropy strings) |
| [witfoo_syslog_100.log](samples/datasets/witfoo_syslog_100.log) | Syslog | 100 | `300` (`206` unique) | Cisco ASA firewall syslog (`src:ip/port dst:ip/port`) |

You can test any of them immediately in the CLI or drag-and-drop them into the live web playground:

```bash
node dist/cli/cli/index.js samples/datasets/ec2_proxy_s3_exfiltration.json --report
node dist/cli/cli/index.js samples/datasets/AWS_S3_HoneyBucketLogs.csv --report
node dist/cli/cli/index.js samples/datasets/ait_ads_shaw_aminer_100.json --report
```

---

## Project Structure & Tests

```text
src/
├── core/        # Zero-dependency detectors, Shannon entropy, mapper, scrubber
├── cli/         # Pipe-friendly Node.js CLI
└── web/         # Static React + Vite playground with Review sidebar and themes
samples/         # Synthetic crash logs, .env, .har, and real security dataset samples
tests/           # Vitest unit, dataset, and CLI tests
```

Run the full check suite:

```bash
npm run typecheck
npm test
npm run build
```

## License

[MIT](LICENSE)
