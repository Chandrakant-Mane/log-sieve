# Benchmark & Dataset Samples

This directory holds a compact, repo-friendly subset of real security and cloud logs used to verify `log-sieve` against realistic formats (CSV, CloudTrail-style JSON, Zeek tab-separated logs, AMiner JSON alerts, and Cisco ASA syslog). Large multi-megabyte source files were sliced to 100 lines so the repository stays fast to clone and browser-testable.

## Included Files

| File | Origin | Format | Lines | Observed `log-sieve` Output |
| :--- | :--- | :--- | ---: | :--- |
| `AWS_S3_HoneyBucketLogs.csv` | OTRF Security Datasets | CSV | 302 | `302` redactions (`225` unique IPs; Request IDs, UUIDs, and timestamps preserved) |
| `ec2_proxy_s3_exfiltration.json` | OTRF Security Datasets | NDJSON | 103 | `236` redactions (`103` AWS `ASIA...` keys, `98` IPs, `35` `NextToken` strings) |
| `zeek_http.log` | OTRF Zeek Logs | TSV | 12 | `6` redactions (`2` unique IPs) |
| `ait_ads_shaw_aminer_100.json` | AIT Alert Data Set (100-line slice) | NDJSON | 100 | `178` redactions (`170` IPs, `1` email, `7` high-entropy strings) |
| `witfoo_syslog_100.log` | Witfoo Syslog (100-line slice) | Syslog | 100 | `300` redactions (`206` unique IPs) |

## Quick CLI Test

Run from the repository root after `npm run build`:

```bash
node dist/cli/cli/index.js samples/datasets/ec2_proxy_s3_exfiltration.json --report
node dist/cli/cli/index.js samples/datasets/AWS_S3_HoneyBucketLogs.csv --report
node dist/cli/cli/index.js samples/datasets/witfoo_syslog_100.log --report
```

You can also drag and drop any of these files into the web playground via **Open file**.
