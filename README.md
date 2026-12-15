# log-sieve

Clean API keys, passwords, database links, and personal info out of logs and config files before sharing them.

Whenever you paste a stack trace into Discord, a GitHub issue, or an AI chat, you either spend five minutes hiding secrets by hand or replace everything with `***` and lose track of what actually broke. `log-sieve` replaces each secret with a numbered placeholder like `[DB_URI_1]`, `[JWT_1]`, or `[IP_1]`. If the same IP or token shows up five times, it gets the same tag every time so debugging still makes sense.

Everything runs offline on your machine. Nothing is uploaded anywhere.

---

## What it catches

- Private key blocks (`BEGIN PRIVATE KEY`, RSA, OpenSSH)
- Database connection strings (`postgres://`, `mysql://`, `mongodb+srv://`, `redis://`, `jdbc:...`)
- Login headers (`Authorization: Bearer ...`, `X-API-Key`, `Cookie`, and `.har` header objects)
- JWTs and provider API keys (AWS, GitHub, Stripe, Slack, Google, OpenAI, and more)
- Sensitive URL query parameters (`?token=`, `?code=`, `?X-Amz-Signature=`)
- Key-value secrets in `.env`, JSON, escaped JSON inside `.har` files, and log lines
- Email addresses and IPv4 / IPv6 addresses
- High-entropy random strings (while leaving Java/Node stack trace paths, UUIDs, and timestamps alone)

In the web app, you also get a **Review** sidebar where you can uncheck any false positive to restore its original value live before copying.

---

## Run it locally

You need **Node.js 20+** (tested on Node 22).

```bash
npm install
npm run build
```

### Open the web app

```bash
npm run dev
```

Or preview the production static build:

```bash
npm run preview
```

You can try the built-in samples (**Spring Boot**, **Node API**, **.env Config**, **HTTP Trace (HAR)**) or drop your own `.log`, `.txt`, `.json`, `.csv`, `.env`, or `.har` file into the editor.

---

## Use the CLI

After running `npm run build`, you can run the CLI directly or link it globally with `npm link`:

```bash
# Pipe logs from stdin (summary goes to stderr so stdout stays clean)
cat samples/spring-boot-crash.log | node dist/cli/cli/index.js --report

# Scrub a file and save the result
node dist/cli/cli/index.js samples/node-api-error.log --out clean.log --keep-localhost

# Ignore specific safe values
node dist/cli/cli/index.js app.log --ignore 10.0.0.1,staging-host

# Exit with code 2 if secrets are found (handy in CI or pre-commit checks)
node dist/cli/cli/index.js app.log --check --report
```

### Useful flags

| Flag | What it does |
| :--- | :--- |
| `-o, --out <file>` | Write cleaned text to a file instead of stdout |
| `-r, --report` | Print redaction counts and line numbers to stderr |
| `--strict` | Use a tighter entropy cutoff (`3.8` instead of `4.3`) |
| `--keep-ips` | Leave all IP addresses untouched |
| `--keep-localhost` | Keep `127.0.0.1` and `::1` |
| `--keep-emails` | Leave email addresses untouched |
| `--ignore <val,...>` | Comma-separated values to never redact |
| `--json` | Print `{ scrubbedText, report }` as JSON |
| `--check` | Exit with code `2` if any secret was redacted |

---

## Run tests

```bash
npm test
npm run typecheck
```

---

## Project structure

- `src/core/` — zero-dependency detection and redaction engine shared by the CLI and browser UI
- `src/cli/` — Node.js CLI wrapper
- `src/web/` — static React + Vite web playground
- `samples/` — sample logs, `.env`, and `.har` files for quick testing
- `tests/` — Vitest unit and CLI tests

---

## License

[MIT](LICENSE)
