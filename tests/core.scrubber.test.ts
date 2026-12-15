import { describe, expect, it } from 'vitest';
import { scrubLog } from '../src/core/index.js';

function synthJwt(sub: string): string {
  const header = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub })).toString('base64url');
  return `${header}.${payload}.sig_${sub}_998877665544`;
}

describe('scrubLog determinism, priority, options, and report integrity', () => {
  it('assigns deterministic placeholders for repeated secrets across lines', () => {
    const jwtA = synthJwt('alice');
    const jwtB = synthJwt('bob');

    const input = [
      `line1 ip=10.24.18.9 jwt=${jwtA}`,
      `line2 ip=10.24.18.14 jwt=${jwtB}`,
      `line3 ip=10.24.18.9 jwt=${jwtA}`,
    ].join('\n');

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe([
      'line1 ip=[IP_1] jwt=[JWT_1]',
      'line2 ip=[IP_2] jwt=[JWT_2]',
      'line3 ip=[IP_1] jwt=[JWT_1]',
    ].join('\n'));

    expect(result.report.totalRedactions).toBe(6);
    expect(result.report.uniqueSecrets).toBe(4);
    expect(result.report.byCategory.ip).toBe(3);
    expect(result.report.byCategory.jwt).toBe(3);
  });

  it('never leaks raw secret values anywhere in the audit report or segments', () => {
    const rawSecret = 'super_confidential_secret_value_7788';
    const rawDb = 'postgresql://dbuser:RawDbPass123@10.0.5.12:5432/billing';
    const input = `DB=${rawDb}\npassword=${rawSecret}`;

    const result = scrubLog(input);
    const serializedReport = JSON.stringify(result.report);
    const serializedSegments = JSON.stringify(result.segments);

    expect(serializedReport).not.toContain(rawSecret);
    expect(serializedReport).not.toContain('RawDbPass123');
    expect(serializedSegments).not.toContain(rawSecret);
    expect(serializedSegments).not.toContain('RawDbPass123');
    expect(result.report.findings[0]?.line).toBe(1);
    expect(result.report.findings[1]?.line).toBe(2);
  });

  it('honors keepIps, keepEmails, detector toggles, and ignoreValues allowlist', () => {
    const input =
      'host=10.24.18.9 safe=10.24.18.1 email=dev@example.com password=allow_me_local';

    const result = scrubLog(input, {
      keepIps: false,
      keepEmails: true,
      ignoreValues: ['10.24.18.1', 'allow_me_local'],
    });

    expect(result.scrubbedText).toBe(
      'host=[IP_1] safe=10.24.18.1 email=dev@example.com password=allow_me_local',
    );
    expect(result.report.totalRedactions).toBe(1);

    const keepAllIps = scrubLog(input, { keepIps: true, keepEmails: true });
    expect(keepAllIps.scrubbedText).toBe(
      'host=10.24.18.9 safe=10.24.18.1 email=dev@example.com password=[SECRET_1]',
    );
  });

  it('gives JWT higher priority than URL_PARAM when query param holds a JWT', () => {
    const jwt = synthJwt('oauth_user');
    const result = scrubLog(`GET /cb?token=${jwt}&ok=1`);
    expect(result.scrubbedText).toBe('GET /cb?token=[JWT_1]&ok=1');
    expect(result.report.byCategory.jwt).toBe(1);
    expect(result.report.byCategory.url_param).toBe(0);
  });

  it('tracks accurate outputLine and outputColumn when multi-line blocks collapse', () => {
    const pem = [
      '-----BEGIN PRIVATE KEY-----',
      'LINE_TWO_KEY_DATA',
      'LINE_THREE_KEY_DATA',
      '-----END PRIVATE KEY-----',
    ].join('\n');
    const input = `start\n${pem}\nuser=10.1.2.3`;

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe('start\n[PRIVATE_KEY_1]\nuser=[IP_1]');
    expect(result.report.findings[0]).toMatchObject({
      line: 2,
      column: 1,
      outputLine: 2,
      outputColumn: 1,
    });
    expect(result.report.findings[1]).toMatchObject({
      line: 6,
      column: 6,
      outputLine: 3,
      outputColumn: 6,
    });
  });
});
