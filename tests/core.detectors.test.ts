import { describe, expect, it } from 'vitest';
import { scrubLog } from '../src/core/index.js';

function synthPemBlock(kind: string, bodyLines: string[]): string {
  return [
    `-----BEGIN ${kind}-----`,
    ...bodyLines,
    `-----END ${kind}-----`,
  ].join('\n');
}

function synthJwt(sub = 'usr_101'): string {
  const header = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString('base64url');
  const payload = Buffer.from(JSON.stringify({ sub, role: 'admin' })).toString('base64url');
  const signature = 'SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
  return `${header}.${payload}.${signature}`;
}

describe('Core detectors', () => {
  it('redacts multi-line PEM private key blocks as a single placeholder', () => {
    const pem = synthPemBlock('RSA PRIVATE KEY', [
      'MIIEowIBAAKCAQEA7V5xExampleLineOne9876543210',
      'AbCdEfGhIjKlMnOpQrStUvWxYz0123456789Example',
    ]);
    const input = `Loading TLS key:\n${pem}\nServer listening on port 8443`;

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe(
      'Loading TLS key:\n[PRIVATE_KEY_1]\nServer listening on port 8443',
    );
    expect(result.report.totalRedactions).toBe(1);
    expect(result.report.byCategory.private_key_block).toBe(1);
    expect(result.report.findings[0]).toMatchObject({
      category: 'private_key_block',
      placeholder: '[PRIVATE_KEY_1]',
      line: 2,
      column: 1,
    });
  });

  it('redacts DB URIs cleanly without half-mangling embedded IPs or passwords', () => {
    const uri = 'postgres://admin:S3cr3tPass!@10.24.18.9:5432/prod_db?sslmode=require';
    const input = `DATABASE_URL=${uri}`;

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe('DATABASE_URL=[DB_URI_1]');
    expect(result.report.totalRedactions).toBe(1);
    expect(result.report.byCategory.db_uri).toBe(1);
    expect(result.report.byCategory.ip).toBe(0);
    expect(result.report.byCategory.kv_secret).toBe(0);
  });

  it('captures Authorization, X-API-Key, and Cookie headers while preserving header names', () => {
    const jwt = synthJwt();
    const input = [
      `Authorization: Bearer ${jwt}`,
      'X-API-Key: internal_gateway_key_998877',
      'Cookie: session_id=abc123xyz987; csrftoken=qwe456rty',
      '{"Authorization": "Basic dXNlcjpwYXNzMTIzNA=="}',
    ].join('\n');

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe([
      'Authorization: [AUTH_HEADER_1]',
      'X-API-Key: [AUTH_HEADER_2]',
      'Cookie: [AUTH_HEADER_3]',
      '{"Authorization": "[AUTH_HEADER_4]"}',
    ].join('\n'));
    expect(result.report.byCategory.auth_header).toBe(4);
    expect(result.report.byCategory.jwt).toBe(0);
  });

  it('scrubs HAR header objects with name/value pairs', () => {
    const harSnippet = JSON.stringify(
      {
        headers: [
          { name: 'Accept', value: 'application/json' },
          { name: 'Cookie', value: 'sid=sess_889900; csrf=tok_4455' },
          { name: 'X-API-Key', value: 'gw_secret_har_112233' },
        ],
      },
      null,
      2,
    );

    const result = scrubLog(harSnippet);
    expect(result.scrubbedText).toContain('"value": "application/json"');
    expect(result.scrubbedText).toContain('"value": "[AUTH_HEADER_1]"');
    expect(result.scrubbedText).toContain('"value": "[AUTH_HEADER_2]"');
    expect(result.report.byCategory.auth_header).toBe(2);
  });

  it('does not bleed across newlines when a header or env assignment has an empty value', () => {
    const input = [
      'SECRET_KEY=',
      'NODE_ENV=production',
      'Authorization:',
      'GET /healthz',
    ].join('\n');

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe(input);
    expect(result.report.totalRedactions).toBe(0);
  });

  it('detects provider API keys across major prefixes', () => {
    const awsKey = 'AKIAIOSFODNN7EXAMPLE';
    const ghKey = ['ghp', 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4'].join('_');
    const stripeKey = ['sk', 'live', '51H9xExampleKey12345678'].join('_');
    const slackKey = ['xoxb', '1234567890', 'abcdefghij1234'].join('-');

    const input = `keys: ${awsKey} ${ghKey} ${stripeKey} ${slackKey}`;
    const result = scrubLog(input);

    expect(result.scrubbedText).toBe(
      'keys: [API_KEY_1] [API_KEY_2] [API_KEY_3] [API_KEY_4]',
    );
    expect(result.report.byCategory.api_key).toBe(4);
  });

  it('redacts sensitive URL query parameters while preserving benign params and URL structure', () => {
    const url =
      'https://oauth.example.com/callback?state=page_home&code=authcode_991122aabbcc&token=opaque_tok_445566&tab=billing';
    const result = scrubLog(`Redirected to ${url}`);

    expect(result.scrubbedText).toBe(
      'Redirected to https://oauth.example.com/callback?state=page_home&code=[URL_PARAM_1]&token=[URL_PARAM_2]&tab=billing',
    );
    expect(result.report.byCategory.url_param).toBe(2);
  });

  it('redacts key-value secrets in .env, JSON, escaped JSON (HAR), and logfmt while keeping keys and JSON validity', () => {
    const input = [
      'DB_PASSWORD=my_db_pass_99',
      '{"api_key": "secret_val_1", "token": null, "password": "password"}',
      '{"text": "{\\"userEmail\\":\\"dev@example.com\\",\\"clientSecret\\":\\"cs_har_991188\\"}"}',
      'clientSecret="cs_alpha_beta_gamma"',
    ].join('\n');

    const result = scrubLog(input);
    expect(result.scrubbedText).toBe([
      'DB_PASSWORD=[SECRET_1]',
      '{"api_key": "[SECRET_2]", "token": null, "password": "[SECRET_3]"}',
      '{"text": "{\\"userEmail\\":\\"[EMAIL_1]\\",\\"clientSecret\\":\\"[SECRET_4]\\"}"}',
      'clientSecret="[SECRET_5]"',
    ].join('\n'));
    expect(result.report.byCategory.kv_secret).toBe(5);
  });

  it('detects IPv4, IPv6, and emails with localhost and version-number guardrails', () => {
    const input = [
      'Client 10.24.18.9 and [2001:db8::42] reached v1.2.3.4 from 127.0.0.1 and ::1',
      'Alert sent to ops.team+prod@example.org at 12:34:56',
    ].join('\n');

    const defaultResult = scrubLog(input);
    expect(defaultResult.scrubbedText).toBe([
      'Client [IP_1] and [[IP_2]] reached v1.2.3.4 from [IP_3] and [IP_4]',
      'Alert sent to [EMAIL_1] at 12:34:56',
    ].join('\n'));

    const keepLocalhostResult = scrubLog(input, { keepLocalhost: true });
    expect(keepLocalhostResult.scrubbedText).toBe([
      'Client [IP_1] and [[IP_2]] reached v1.2.3.4 from 127.0.0.1 and ::1',
      'Alert sent to [EMAIL_1] at 12:34:56',
    ].join('\n'));
  });
});
