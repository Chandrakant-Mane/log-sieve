import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scrubLog } from '../src/core/index.js';

describe('Real-world security dataset samples', () => {
  it('scrubs AWS S3 HoneyBucket CSV IPs without mangling UUIDs or Request IDs', async () => {
    const raw = await readFile(
      resolve('samples/datasets/AWS_S3_HoneyBucketLogs.csv'),
      'utf8',
    );
    const result = scrubLog(raw);

    expect(result.report.byCategory.ip).toBe(302);
    expect(result.report.uniqueSecrets).toBe(225);
    expect(result.scrubbedText).toContain('283770f5-968d-448d-9328-0b010f4d3696');
    expect(result.scrubbedText).not.toContain('177.131.167.145');
  });

  it('scrubs AWS temporary keys, IPs, and NextToken strings in CloudTrail JSON', async () => {
    const raw = await readFile(
      resolve('samples/datasets/ec2_proxy_s3_exfiltration.json'),
      'utf8',
    );
    const result = scrubLog(raw);

    expect(result.report.totalRedactions).toBe(236);
    expect(result.report.byCategory.api_key).toBe(103);
    expect(result.report.byCategory.ip).toBe(98);
    expect(result.report.byCategory.high_entropy).toBe(35);
    const expectedAwsTempKey = ['ASIA', '5FLZVX4OI4ZDQJOL'].join('');
    expect(result.scrubbedText).not.toContain(expectedAwsTempKey);
  });

  it('scrubs Zeek HTTP, AIT-ADS AMiner, and Witfoo syslog samples cleanly', async () => {
    const zeek = await readFile(resolve('samples/datasets/zeek_http.log'), 'utf8');
    const zeekResult = scrubLog(zeek);
    expect(zeekResult.report.byCategory.ip).toBe(6);

    const aminer = await readFile(
      resolve('samples/datasets/ait_ads_shaw_aminer_100.json'),
      'utf8',
    );
    const aminerResult = scrubLog(aminer);
    expect(aminerResult.report.totalRedactions).toBe(178);
    expect(aminerResult.report.byCategory.ip).toBe(170);
    expect(aminerResult.report.byCategory.email).toBe(1);

    const syslog = await readFile(
      resolve('samples/datasets/witfoo_syslog_100.log'),
      'utf8',
    );
    const syslogResult = scrubLog(syslog);
    expect(syslogResult.report.byCategory.ip).toBe(300);
    expect(syslogResult.report.uniqueSecrets).toBe(206);
  });
});
