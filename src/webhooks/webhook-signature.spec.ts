import { describe, expect, it } from 'vitest';
import {
  signWebhookPayload,
  verifyWebhookSignature,
} from './webhook-signature.js';

describe('webhook signature', () => {
  const secret = 'test-secret-key';
  const body = Buffer.from('{"event_id":"evt-1"}', 'utf8');

  it('accepts a valid hex signature', () => {
    const sig = signWebhookPayload(body, secret);
    expect(verifyWebhookSignature(body, sig, secret)).toBe(true);
  });

  it('accepts sha256= prefix', () => {
    const sig = signWebhookPayload(body, secret);
    expect(verifyWebhookSignature(body, `sha256=${sig}`, secret)).toBe(true);
  });

  it('rejects wrong secret or body', () => {
    const sig = signWebhookPayload(body, secret);
    expect(verifyWebhookSignature(body, sig, 'other-secret')).toBe(false);
    expect(
      verifyWebhookSignature(
        Buffer.from('{"event_id":"evt-2"}'),
        sig,
        secret,
      ),
    ).toBe(false);
  });
});