import { describe, expect, it } from 'vitest';
import {
  calculateShannonEntropy,
  hasSecretCharacterDiversity,
  isFalsePositiveToken,
  scrubLog,
} from '../src/core/index.js';

describe('Shannon entropy and false-positive guardrails', () => {
  it('computes accurate Shannon entropy dynamically', () => {
    expect(calculateShannonEntropy('')).toBe(0);
    expect(calculateShannonEntropy('aaaaaaaaaaaaaaaaaaaa')).toBe(0);
    expect(calculateShannonEntropy('abababababababababab')).toBeCloseTo(1.0, 5);

    const highEntropySecret = '9fK2mP7xQ4zL8nR1vT5wY3cB';
    expect(calculateShannonEntropy(highEntropySecret)).toBeGreaterThan(4.3);
  });

  it('recognizes common developer false positives', () => {
    expect(isFalsePositiveToken('com.example.service.OrderController')).toBe(true);
    expect(
      isFalsePositiveToken('com.example.service.OrderController.dispatchWebhook(OrderController.java:142)'),
    ).toBe(true);
    expect(
      isFalsePositiveToken('org.springframework.web.servlet.DispatcherServlet'),
    ).toBe(true);
    expect(isFalsePositiveToken('HttpMessageNotReadableException')).toBe(true);
    expect(isFalsePositiveToken('/var/log/orders/application-error.log')).toBe(true);
    expect(isFalsePositiveToken('src/services/OrderController.ts:142')).toBe(true);
    expect(isFalsePositiveToken('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isFalsePositiveToken('2026-12-14T21:54:21.482Z')).toBe(true);
    expect(
      isFalsePositiveToken('https://api.example.com/v1/orders/history/summary'),
    ).toBe(true);
    expect(
      isFalsePositiveToken('sha256:e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'),
    ).toBe(true);
    expect(isFalsePositiveToken('application_context_initialized_ok')).toBe(true);
    expect(isFalsePositiveToken('[HIGH_ENTROPY_1]')).toBe(true);
  });

  it('flags high-entropy tokens while preserving Java stack traces, paths, UUIDs, and timestamps', () => {
    const unknownSecret = '9fK2mP7xQ4zL8nR1vT5wY3cB8z';
    const log = [
      '2026-12-14T21:54:21.482Z ERROR [http-nio-8080-exec-1] com.example.service.OrderController - Request 550e8400-e29b-41d4-a716-446655440000 failed',
      'Caused by: org.springframework.http.converter.HttpMessageNotReadableException: parse error in /app/src/orders/OrderController.ts:44',
      'Docs: https://docs.example.com/troubleshooting/order-pipeline-overview',
      `OpaqueHeader=${unknownSecret}`,
    ].join('\n');

    const result = scrubLog(log);
    expect(result.scrubbedText).toContain('com.example.service.OrderController');
    expect(result.scrubbedText).toContain('550e8400-e29b-41d4-a716-446655440000');
    expect(result.scrubbedText).toContain('2026-12-14T21:54:21.482Z');
    expect(result.scrubbedText).toContain(
      'https://docs.example.com/troubleshooting/order-pipeline-overview',
    );
    expect(result.scrubbedText).toContain('OpaqueHeader=[HIGH_ENTROPY_1]');
    expect(result.scrubbedText).not.toContain(unknownSecret);
    expect(result.report.byCategory.high_entropy).toBe(1);
  });

  it('respects strict mode lowered threshold while protecting normal identifiers', () => {
    const borderlineToken = 'a1b2c3d4e5f6g7h8a1b2c3d4';
    const entropy = calculateShannonEntropy(borderlineToken);
    expect(entropy).toBeGreaterThanOrEqual(3.8);
    expect(entropy).toBeLessThan(4.3);
    expect(hasSecretCharacterDiversity(borderlineToken)).toBe(true);

    const log = `custom_digest=${borderlineToken} step=application_startup_complete`;

    const normal = scrubLog(log, { strict: false });
    expect(normal.report.byCategory.high_entropy).toBe(0);

    const strict = scrubLog(log, { strict: true });
    expect(strict.report.byCategory.high_entropy).toBe(1);
    expect(strict.scrubbedText).toContain('custom_digest=[HIGH_ENTROPY_1]');
    expect(strict.scrubbedText).toContain('step=application_startup_complete');
  });

  it('does not split standalone base64 == padding as a key=value assignment', () => {
    const b64Secret = 'xK9mP2vQ7zL4nR8wT1yB6cF==';
    const result = scrubLog(`signature value ${b64Secret} rejected`);
    expect(result.scrubbedText).toBe('signature value [HIGH_ENTROPY_1] rejected');
  });
});
