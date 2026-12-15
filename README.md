# log-sieve

**Scrub secrets out of debug logs, stack traces, and configs—without blinding the clues you need to fix the bug.**

Live Web Playground: [https://chandrakant-mane.github.io/log-sieve/](https://chandrakant-mane.github.io/log-sieve/)

---

## 11:40 p.m., a Broken Build, and One Dangerous `Ctrl+V`

Picture this: it's 11:40 p.m., your API just threw a `502` in production, and the teammate helping you in Discord says, *"Paste the stack trace here."*

You copy 300 lines of logs and hover over `Ctrl+V`. Halfway down sits a PostgreSQL password, a Bearer JWT, a session cookie, and two internal server IPs. So you open a scratch editor and start hunting line by line—squinting at dense monospace text, worrying you missed a token on line 184.

Eventually you lose patience and run Find-and-Replace with `***`. Seconds later your teammate replies: *"Wait—did all three failed requests hit the same host, or three different ones?"*

By replacing everything with `***`, you hid the secrets—and wiped out the exact correlation needed to solve the bug.

---

## Enter `log-sieve`

`log-sieve` closes that gap. Instead of forcing you to redact logs by hand or scrub them blind with `***`, it replaces every unique secret with a **consistent, numbered placeholder**:

```text
# Raw log
2026-12-14T21:14:09Z WARN  AuthFilter - Failed request from 10.24.18.14
Authorization: Bearer eyJhbGciOiJIUzI1NiIs...
2026-12-14T21:14:10Z ERROR OrderController - Host 10.24.18.9 failed (retry from 10.24.18.14)

# Scrubbed with log-sieve
2026-12-14T21:14:09Z WARN  AuthFilter - Failed request from [IP_1]
Authorization: [AUTH_HEADER_1]
2026-12-14T21:14:10Z ERROR OrderController - Host [IP_2] failed (retry from [IP_1])
```

`10.24.18.14` becomes `[IP_1]` everywhere it appears; `10.24.18.9` becomes `[IP_2]`. Anyone reading the log still sees which calls shared a host or token, while zero raw credentials ever leave your machine.

Both the **browser playground** and the **CLI** run the exact same zero-dependency TypeScript engine offline—nothing is uploaded to any server.

---

## How It Protects Logs Without Breaking Stack Traces

Real crash dumps are messy. A database URL contains an IP and a password inside the same string; a Java stack trace looks suspiciously random to naive token scanners. `log-sieve` handles this in four deliberate layers:

### 1. Order Matters (No Half-Mangled Secrets)
Rules run in strict priority order so broader containers are captured cleanly before inner patterns fire:
1. **Private key blocks** — Multi-line PEM, RSA, EC, OpenSSH, and PGP key blocks
2. **Database & broker URIs** — `postgres://`, `postgresql://`, `mysql://`, `mongodb://`, `mongodb+srv://`, `redis://`, `amqp://`, `mssql://`, and `jdbc:` links with embedded credentials
3. **Auth headers & `.har` pairs** — `Authorization` (`Bearer`, `Basic`, `Token`, `Digest`), `X-API-Key`, `X-Auth-Token`, `Cookie` / `Set-Cookie`, including `{ "name", "value" }` header objects inside browser `.har` captures
4. **JSON Web Tokens (`jwt`)** — Base64url `header.payload.signature` tokens
5. **Provider API keys (`api_key`)** — AWS (`AKIA...`, `ASIA...`), GitHub (`ghp_...`, `github_pat_...`), GitLab, Stripe, OpenAI/Anthropic, Slack (`xoxb-...`), Google (`AIza...`), Hugging Face, npm, PyPI, and SendGrid
6. **URL query secrets (`url_param`)** — Sensitive query values (`?token=`, `?code=`, `?api_key=`, `?X-Amz-Signature=`) while keeping benign query parameters intact
7. **Key-value secrets (`kv_secret`)** — Key-preserving masking across `.env`, JSON, YAML, logfmt, and escaped JSON (`\"clientSecret\":\"...\"`), keeping the key readable (`DB_PASSWORD=[SECRET_1]`)
8. **Email addresses (`email`)** — User and service email addresses
9. **IP addresses (`ip`)** — IPv4 and validated IPv6 addresses (with `--keep-localhost` and `--keep-ips` options)
10. **Shannon entropy scanner (`high_entropy`)** — Catches unnamed random strings (`>= 4.3` bits/char default, or `>= 3.8` with `--strict`)

### 2. Guardrails That Respect Developer Code
To keep crash traces useful, the scanner explicitly ignores Java/JVM dotted package names and stack frames (like `com.example.service.OrderController.dispatchWebhook(OrderController.java:142)`), file paths, exception classes, UUIDs, ISO-8601 timestamps, credential-free URLs, lowercase snake/kebab identifiers, and SHA digests.

### 3. Live Review Before You Copy
In the browser app, every caught value appears in the **Review** sidebar—masked by default, with a local **Peek** toggle to inspect safely. Spot a false positive? Uncheck it once and the cleaned output restores it immediately. Ready to share? Click **Copy Markdown** to wrap the scrubbed log in a fenced block with a short summary footer for GitHub issues or Discord.

### 4. Pipe-Safe Audit Reports
Whether in the browser or terminal, audit summaries record only counts, categories, and line numbers—never the raw secret values themselves.

---

## Try It Locally

Requires **Node.js 20+** (tested on Node 22).

```bash
npm install
npm run build
npm test
```

### Launch the Web Playground

```bash
npm run dev       # Local dev server with hot reload
npm run preview   # Production static build preview (dist/web)
```

Try the built-in samples (**Spring Boot**, **Node API**, **.env Config**, **HTTP Trace (HAR)**) or drag and drop your own `.log`, `.txt`, `.json`, `.csv`, `.env`, or `.har` file.

---

## Use It From the Terminal

Run directly from `dist/cli/cli/index.js` or link globally with `npm link`:

```bash
# Pipe from stdin (audit summary goes to stderr so stdout stays clean)
cat samples/spring-boot-crash.log | node dist/cli/cli/index.js --report

# Scrub a file while preserving localhost addresses
node dist/cli/cli/index.js samples/node-api-error.log --out clean.log --keep-localhost

# Tighter entropy scan with JSON output
node dist/cli/cli/index.js samples/production.env.example --strict --json

# Skip known safe values
node dist/cli/cli/index.js app.log --ignore 10.0.0.1,staging-host

# CI or pre-commit gate (exits with code 2 if secrets are detected)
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

## Battle-Tested on Real Security Logs (`samples/datasets/`)

Clean synthetic samples are easy. Real cloud, firewall, and S3 logs throw UUIDs, Boto3 user agents, Request IDs, nested JSON, and temporary AWS credentials at the scanner all at once.

[samples/datasets/](samples/datasets/README.md) includes five real-world log samples (small full files plus 100-line slices from larger Kaggle/public security datasets):

| Sample File | Format | Lines | Observed Output | What It Verifies |
| :--- | :--- | ---: | :--- | :--- |
| [AWS_S3_HoneyBucketLogs.csv](samples/datasets/AWS_S3_HoneyBucketLogs.csv) | CSV | 302 | `302` redactions (`225` unique) | Scrubs S3 caller IPs while keeping Request IDs, UUIDs, timestamps, and Boto3 strings intact |
| [ec2_proxy_s3_exfiltration.json](samples/datasets/ec2_proxy_s3_exfiltration.json) | NDJSON | 103 | `236` redactions (`20` unique) | Catches `103` AWS `ASIA...` temporary access keys, `98` IPs, and `35` `NextToken` strings |
| [zeek_http.log](samples/datasets/zeek_http.log) | TSV | 12 | `6` redactions (`2` unique) | Handles tab-separated Zeek HTTP connection logs |
| [ait_ads_shaw_aminer_100.json](samples/datasets/ait_ads_shaw_aminer_100.json) | NDJSON | 100 | `178` redactions (`24` unique) | Scans nested JSON alert records (`170` IPs, `1` email, `7` high-entropy tokens) |
| [witfoo_syslog_100.log](samples/datasets/witfoo_syslog_100.log) | Syslog | 100 | `300` redactions (`206` unique) | Parses Cisco ASA `src:ip/port dst:ip/port` firewall lines |

Run them yourself in one command:

```bash
node dist/cli/cli/index.js samples/datasets/ec2_proxy_s3_exfiltration.json --report
node dist/cli/cli/index.js samples/datasets/AWS_S3_HoneyBucketLogs.csv --report
node dist/cli/cli/index.js samples/datasets/ait_ads_shaw_aminer_100.json --report
```

---

## Project Structure & Verification

```text
src/
├── core/        # Zero-dependency detectors, Shannon entropy, mapper, scrubber
├── cli/         # Pipe-friendly Node.js CLI
└── web/         # Static React + Vite playground with Review sidebar and themes
samples/         # Synthetic crash logs, .env, .har, and real security dataset samples
tests/           # Vitest unit, dataset, and CLI tests
```

Run the full verification suite:

```bash
npm run typecheck
npm test
npm run build
```

## License

[MIT](LICENSE)
