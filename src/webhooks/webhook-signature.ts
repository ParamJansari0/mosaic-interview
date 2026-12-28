import { createHmac, timingSafeEqual } from 'node:crypto';

/** HMAC-SHA256 over the raw request bytes, encoded as lowercase hex. */
export function signWebhookPayload(
  rawBody: Buffer,
  secret: string,
): string {
  return createHmac('sha256', secret).update(rawBody).digest('hex');
}

export function verifyWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  secret: string,
): boolean {
  if (!rawBody?.length || !signatureHeader?.trim()) return false;

  const expected = signWebhookPayload(rawBody, secret);
  const provided = signatureHeader.trim().replace(/^sha256=/i, '');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(provided, 'utf8');
  if (expectedBuf.length !== providedBuf.length) return false;

  return timingSafeEqual(expectedBuf, providedBuf);
}